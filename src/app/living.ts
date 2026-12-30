/** Copies the simulation into GPU instances every frame: vehicles, their lights, traffic signals and what people carry. */
import type { EnvState } from '../shared/env.ts';
import { CALM } from './director.ts';
import { DOOR } from '../shared/cab.ts';
import { isPurrari, washed } from '../sim/rare.ts';
import { ACT, LIGHT, PFLAG, VFLAG, VT, type VehicleState, type PedState } from '../sim/types.ts';
import { Geo, type PartDef } from '../core/geo.ts';
import { defineMaterial, M } from '../core/materials.ts';
import { formerly, isOwn, looksOf } from '../sim/own.ts';
import { still } from '../sim/util.ts';
import type { Crowd } from '../world/crowd.ts';
import type { Objects } from '../world/objects.ts';
import { MODELS_END } from '../world/fartraffic.ts';
import type { PackedVehicle } from '../workers/build.ts';

const lin = (c: number) => Math.pow(c, 2.2);
const MAX_LIGHTS = 96; /** The lamp in the roof of a cabin: height, metres behind the middle. */ const DOME: Partial<Record<number, readonly [number, number]>> = { [VT.Taxi]: [1.28, 0.25], [VT.Van]: [1.93, -1.15], [VT.BoxTruck]: [2.08, -2.95] };
/** Tells the object shader that the beacon is a siren light, switched by bit 5. */
export const VEHICLE_BIT = 0x40000000;

/** Seconds a cargo door takes from shut to open. */
const CARGO = 1.7;
/** Metres from which on the simulation lets parked cars, traffic and streetcars come and go in plain view (src/sim/parked.ts, flow.ts, trams.ts); they come up over the metres before, and whoever turns up nearer takes a moment (seconds). Trains, boats and planes are there or not. */
const PARKED = 266, MOVING = 426, RAILS = 500, RISE = 50, MOMENT = 0.4;
/** Width scale of whatever has no point of light that takes over from its lamps in the distance (world/fartraffic.ts): a hair above 1, 4 mm on a whole railway car, by which the shader tells it (`lens` in uber.wgsl). */
const LONE = 1 + 2 ** -12;
/** Trains, boats and planes: drawn here at any distance, because nobody else takes over. */
export const alone = (type: number): boolean => (type >= VT.Loco && type <= VT.Airliner) || (type >= VT.CabCar && type <= VT.AirportMid);
/** A door gathers speed and slows down again. */
const eased = (t: number): number => t * t * (3 - 2 * t);

/** Dip (nose up) and lean (to the right) of a vehicle in radians, as `sprung` in inst.wgsl unpacks them. `whole`: the wheels lean too. */
export function posture(rock: number, roll: number, whole: boolean): number {
  const a = Math.max(-128, Math.min(127, Math.round(rock * 2800))), b = Math.max(-256, Math.min(255, Math.round(roll * (whole ? 700 : 5600))));
  return ((a & 255) << 12) | ((b & 511) << 20) | (whole ? 0x20000000 : 0);
}
export class Fleet {
  /** 12 floats per light, see Renderer.setDynamicLights. */
  readonly lights = new Float32Array(MAX_LIGHTS * 12); lightCount = 0;
  /** 16 floats per vehicle near the camera, see Renderer.setBoxes. */ readonly boxes: Float32Array; boxCount = 0; /** First and last axle, half track and radius of the tyres of every model. */ private readonly tyres: number[][];
  private readonly prev = new Map<number, number>(); private readonly old: Float32Array; private readonly order: Int32Array; private frame = 0;
  /** How far cargo doors are open, 0..1, now and in the last frame, and the time of that frame. */ private ajar: Float32Array; private wasAjar: Float32Array; private clock = 0; /** Seconds a vehicle has been here. */ private age: Float32Array; private wasAge: Float32Array;
  /** The same for the doors of the cabin, below 0 on the left. */ private door: Float32Array; private wasDoor: Float32Array;
  /** 64 colours per type, picked by VehicleState.tint. */ readonly palettes: Uint32Array[]; /** Somebody else draws who is farther away (world/fartraffic.ts): vehicles that come from there or go there are simply there. */ beyond = false;

  constructor(private readonly obj: Objects, private readonly first: number, private readonly max: number, private readonly models: { model: number; v: PackedVehicle }[]) {
    this.purrari = models.findIndex(({ v }) => v.id === 'purrari');
    this.clad = models.findIndex(({ v }) => v.id === 'tallhatch_clad');
    this.boxes = new Float32Array(max * 16); this.old = new Float32Array(max * 4); this.order = new Int32Array(max); this.ajar = new Float32Array(max); this.wasAjar = new Float32Array(max); this.door = new Float32Array(max); this.wasDoor = new Float32Array(max); this.age = new Float32Array(max); this.wasAge = new Float32Array(max);
    this.tyres = models.map(({ v }) => { const w = v.lods[0]!.parts.filter((p) => p.kind === 'wheel' || p.kind === 'steer'), z = w.map((p) => p.pivot[2]); return w.length ? [Math.min(...z), Math.max(...z), Math.max(...w.map((p) => Math.abs(p.pivot[0]))), w[0]!.radius ?? 0.33] : [0, 0, 0, 0]; });
    this.palettes = models.map(({ v }) => { // weighted palette flattened to 64 picks
      const sum = v.tints.reduce((s, t) => s + t.w, 0) || 1, out = new Uint32Array(64); let k = 0, acc = 0;
      v.tints.forEach((t) => { acc += t.w / sum; const c = (Math.round(t.rgb[0] * 255) | (Math.round(t.rgb[1] * 255) << 8) | (Math.round(t.rgb[2] * 255) << 16)) >>> 0; while (k < Math.min(64, Math.round(acc * 64))) out[k++] = c; }); while (k < 64) out[k++] = out[0] ?? 0xffffff; return out;
    });
  }

  /** Vehicles that are drawn as something else than their kind, by the number that their looks go by: which model (app/damage.ts). */ readonly broken = new Map<number, number>(); /** Which of these models have one lamp left of two. */ private readonly odd = new Set<number>();
  /** One more model at the end, without a shape so far. */
  spare(model: number): number { const k = this.models.push({ model, v: this.models[0]!.v }) - 1; this.palettes.push(this.palettes[0]!); this.tyres.push(this.tyres[0]!); return k; }
  /** It looks like the kind `as` now, with lamps and wheels of its own. */
  recast(kind: number, as: number, v: PackedVehicle, parts: readonly PartDef[]): void { this.models[kind]!.v = v; this.palettes[kind] = this.palettes[as]!; const w = parts.filter((p) => p.kind === 'wheel' || p.kind === 'steer'), z = w.map((p) => p.pivot[2]), was = this.tyres[as]!; this.tyres[kind] = w.length ? [Math.min(...z), Math.max(...z), was[2]!, was[3]!] : was; if (v.taillights.length < this.models[as]!.v.taillights.length) this.odd.add(kind); else this.odd.delete(kind); }

  private readonly clad: number;
  private readonly purrari: number;
  /** Which model a vehicle is drawn with. */
  readonly kindOf = (type: number, id: number, tint: number): number => {
    if (isPurrari(type, tint) && this.purrari >= 0) return this.purrari;
    return type === VT.TallHatch && this.clad > 0 && id % 5 < 2 ? this.clad : type;
  };
  /** The instance of a vehicle by its number, -1 if it is not there. */ readonly find = (id: number): number => { const i = this.prev.get(id); return i === undefined ? -1 : this.slot(i); };
  /** The instance of a vehicle, by its place in the state of the simulation. */ readonly slot = (i: number): number => this.first + this.order[i]!;
  /** Instance bits: 0-6 lamps (LIGHT), 7 and 8 the cabin door on the right and on the left is not shut, 9 and 10 one passenger behind on the right, on the left, 11 nobody inside (see cabin.wgsl), 12-19 dip and 20-28 lean of the body, 29 leans as a whole (bikes; see `sprung` in inst.wgsl), 30 vehicle. The byte above the tint says how far the cargo door is open, or the cabin door while there is one of bits 7 and 8; the height scale less 1 says how far it was in the last frame (a vehicle has one size), and the width scale is 1 or `LONE`. */
  /** `riders`: which bikes are drawn without their built-in rider (the models behind the vehicles, see BIKE_IDS), and how far wheels have turned. */
  /** `real`: seconds for the visitor, however slowly time goes in the city. */
  update(s: VehicleState, cam: { x: number; y: number; z: number }, env: EnvState, riders: { alone: Uint8Array; dist: Float32Array } | null = null, real?: number): void {
    const bikes = this.models.findIndex(({ v }) => v.id === 'bicycle') - 1, kind = (i: number): number => { if (riders && riders.alone[i]) return bikes + riders.alone[i]!; const like = looksOf(s.id[i]!); return (this.broken.size ? this.broken.get(like) : undefined) ?? this.kindOf(s.type[i]!, like, s.tint[i]!); };
    const n = Math.min(s.count, this.max), f = this.obj.floats, u = this.obj.uints, start = new Int32Array(this.models.length + 1);
    for (let i = 0; i < n; i++) start[kind(i) + 1]!++; for (let t = 0; t < this.models.length; t++) start[t + 1]! += start[t]!;
    this.models.forEach((m, t) => this.obj.setDynamic(m.model, this.first + start[t]!, start[t + 1]! - start[t]!));
    const next = start.slice(); this.lightCount = this.boxCount = 0; this.frame++;
    const near: [number, number][] = [], calls: number[] = [], holds: [number, number][] = [], dt = Math.max(0, Math.min(0.1, env.time - this.clock)), step = dt / CARGO, turn = dt / DOOR, mine = Math.min(0.1, real ?? dt); this.clock = env.time;
    for (let i = 0; i < n; i++) this.order[i] = next[kind(i)]!++;
    // last frame's positions are keyed by vehicle id, since indices move around
    let fresh = 0; for (let i = 0; i < n; i++) if (!this.prev.has(s.id[i]!)) fresh++; const jump = fresh > n * 0.4; // (after a jump to another place all of them are simply there)
    for (let i = 0; i < n; i++) {
      const o = (this.first + this.order[i]!) * 16, id = s.id[i]!, k = this.prev.get(id) ?? this.prev.get(formerly(id)), t = kind(i), x = s.x[i]!, y = s.y[i]!, z = s.z[i]!, yaw = s.yaw[i]!;
      const want = s.flags[i]! & VFLAG.Open ? 1 : 0, had = k === undefined ? want : this.wasAjar[k]!, a = (this.ajar[i] = had + Math.max(-step, Math.min(step, want - had))); // one that comes into view stands as it is
      const pull = s.flags[i]! & VFLAG.DoorR ? 1 : s.flags[i]! & VFLAG.DoorL ? -1 : 0, was = k === undefined ? pull : this.wasDoor[k]!, by = isOwn(id) && still(dt) ? mine / DOOR : turn, d = (this.door[i] = was + Math.max(-by, Math.min(by, pull - was))), wide = d ? Math.abs(d) : a;
      f[o] = x; f[o + 1] = y; f[o + 2] = z; f[o + 3] = yaw;
      if (k !== undefined && Math.hypot(this.old[k * 4]! - x, this.old[k * 4 + 2]! - z) < 4) { f[o + 4] = this.old[k * 4]!; f[o + 5] = this.old[k * 4 + 1]!; f[o + 6] = this.old[k * 4 + 2]!; let py = this.old[k * 4 + 3]!; if (py - yaw > Math.PI) py -= Math.PI * 2; else if (yaw - py > Math.PI) py += Math.PI * 2; f[o + 7] = py; }
      else { const back = k === undefined && s.lights[i]! & LIGHT.Known ? s.speed[i]! * dt : 0; f[o + 4] = x + Math.sin(yaw) * back; f[o + 5] = y; f[o + 6] = z + Math.cos(yaw) * back; f[o + 7] = yaw; }
      { // where the simulation may take them off the road in plain view they are gone already, and whoever turns up nearer takes a moment. Trains, the ferry and aeroplanes are there at any distance
        const far = Math.hypot(x - cam.x, y - cam.y, z - cam.z), v = s.type[i]!, end = id >= 0x80000000 ? PARKED : v >= VT.TramFront && v <= VT.TramRear ? RAILS : alone(v) ? Infinity : MOVING, known = this.beyond && (end === MOVING || end === RAILS) && v !== VT.Cyclist, age = (this.age[i] = k === undefined ? (jump || isOwn(id) || (known && s.lights[i]! & LIGHT.Known) ? MOMENT : 0) : s.flags[i]! & VFLAG.Leaves ? Math.max(0, this.wasAge[k]! - mine) : Math.min(MOMENT, this.wasAge[k]! + mine)); this.obj.setThere(this.first + this.order[i]!, (known ? (far < MODELS_END ? 1 : 0) : Math.max(0, Math.min(1, (end - far) / RISE))) * (age / MOMENT)); f[o + 8] = end === Infinity ? LONE : 1;
      }
      f[o + 9] = 1 + eased(d ? Math.abs(was) : had); f[o + 10] = s.pitch[i]!; f[o + 11] = riders ? riders.dist[i]! : s.dist[i]!; u[o + 12] = (this.palettes[t]![Math.min(63, Math.floor(s.tint[i]! * 64))]! | (Math.round(eased(wide) * 255) << 24)) >>> 0; u[o + 13] = (s.lights[i]! & 127) | (d > 0 ? 0x80 : d < 0 ? 0x100 : s.speed[i]! < -0.05 ? 0x180 : 0) | ((s.flags[i]! & (VFLAG.FareR | VFLAG.FareL)) << 4) | VEHICLE_BIT | (id >= 0x80000000 || s.flags[i]! & VFLAG.Empty ? 0x800 : 0) | posture(s.rock[i]!, s.roll[i]!, s.type[i] === VT.Cyclist); f[o + 14] = (washed(s.type[i]!, looksOf(id)) * 0.61803) % 1; f[o + 15] = s.steer[i]!;
      if (Math.abs(x - cam.x) < 140 && Math.abs(z - cam.z) < 140) { // cyclists are too thin for a box
        const m = this.models[t]!.v; if (m.width > 1 && m.height < 6) this.boxes.set([x, y + (m.height > 2.4 ? 0.34 : 0.21), z, y + m.height - 0.05, Math.cos(yaw), Math.sin(yaw), m.width / 2 - 0.06, m.length / 2 - 0.08, ...this.tyres[t]!, (u[o + 12]! & 255) / 255, ((u[o + 12]! >> 8) & 255) / 255, ((u[o + 12]! >> 16) & 255) / 255, s.lights[i]! & 127], this.boxCount++ * 16);
      }
      if (env.night > 0.05 && s.lights[i]! & 32 && Math.hypot(x - cam.x, z - cam.z) < 170) calls.push(i); if (env.night > 0.05 && wide > 0.05 && Math.hypot(x - cam.x, z - cam.z) < 80) holds.push([i, eased(wide)]);
      if (env.night > 0.05 && s.lights[i]! & 1) { const d = Math.hypot(x - cam.x, y - cam.y, z - cam.z); if (d < 95) near.push([d, i]); }
    }
    const ages = this.age; this.age = this.wasAge; this.wasAge = ages; const open = this.ajar, doors = this.door; this.ajar = this.wasAjar; this.wasAjar = open; this.door = this.wasDoor; this.wasDoor = doors;
    this.prev.clear(); for (let i = 0; i < n; i++) { this.prev.set(s.id[i]!, i); this.old[i * 4] = s.x[i]!; this.old[i * 4 + 1] = s.y[i]!; this.old[i * 4 + 2] = s.z[i]!; this.old[i * 4 + 3] = s.yaw[i]!; }
    // Beacons colour the whole street, in the beat of channel 13 in uber.wgsl: red, answered by blue on patrol cars. The lamps burst, but the light on
    // the street swells and fades, below three pulses a second: large areas that flash faster can bring on seizures.
    for (const i of calls) {
      const v = this.models[s.type[i]!]!.v, yaw = s.yaw[i]!, seed = (looksOf(s.id[i]!) * 0.61803) % 1, patrol = v.id === 'police';
      for (const side of [-1, 1]) {
        const blue = patrol && side > 0, k = ((env.time % 3600) * 1.25 + seed + (blue ? 0.5 : 0)) % 1; if (k > 0.55 && !CALM) continue; const swell = CALM ? 0.35 : Math.sin((k / 0.55) * Math.PI) ** 2;
        this.put(s.x[i]! + Math.cos(yaw) * side * 0.6, s.y[i]! + v.height + 1.1, s.z[i]! - Math.sin(yaw) * side * 0.6, 34, blue ? 0.25 : 1, blue ? 0.42 : 0.1, blue ? 1 : 0.06, (blue ? 26 : patrol ? 18 : 10) * swell * env.night, -1, 0, -1, 0);
      }
    }
    // the lamp in the hold shines out at the back, the one in the roof of a cabin as long as its door is open
    for (const [i, a] of holds) {
      if (this.lightCount >= MAX_LIGHTS) break; const v = this.models[s.type[i]!]!.v, yaw = s.yaw[i]!, sn = Math.sin(yaw), cs = Math.cos(yaw), b = v.length / 2 - 0.35, dome = this.wasDoor[i] ? DOME[s.type[i]!] : null;
      if (dome) this.put(s.x[i]! + sn * dome[1], s.y[i]! + dome[0], s.z[i]! + cs * dome[1], 3.6, 1, 0.86, 0.66, 0.55 * a * env.night, -1, 0, -1, 0); else this.put(s.x[i]! + sn * b, s.y[i]! + v.height - 0.55, s.z[i]! + cs * b, 9, 1, 0.92, 0.78, 3 * a * env.night, 0.05, sn * 0.72, -0.69, cs * 0.72);
    }
    if (!near.length) return;
    near.sort((a, b) => a[0] - b[0]);
    for (const [d, i] of near) {
      const v = this.models[kind(i)]!.v, yaw = s.yaw[i]!, sn = Math.sin(yaw), cs = Math.cos(yaw), hl = v.headlights; if (!hl.length) continue;
      // two beams up close, one combined further away
      const pair = d < 24 && hl.length > 1 && this.lightCount + 2 <= MAX_LIGHTS, lamps = pair ? [hl[0]!, hl[1]!] : hl.length < 2 ? [hl[0]!] : [[0, hl[0]![1], hl[0]![2]] as [number, number, number]], fade = Math.min(1, (95 - d) / 25) * env.night * (pair ? 1 : 1.8);
      for (const [lx, ly, lz] of lamps) { if (this.lightCount >= MAX_LIGHTS) return; this.put(s.x[i]! + cs * lx + sn * (lz - 0.1), s.y[i]! + ly, s.z[i]! - sn * lx + cs * (lz - 0.1), 34, 1, 0.93, 0.82, 26 * fade, 0.87, -sn, s.rock[i]! - 0.09, -cs, pair || hl.length < 2 ? 0 : Math.abs(hl[0]![0])); }
      if (s.speed[i]! < -0.05 && d < 46 && v.taillights.length && this.lightCount < MAX_LIGHTS) { const q = v.taillights[0]!; this.put(s.x[i]! + sn * (q[2] + 0.25), s.y[i]! + q[1], s.z[i]! + cs * (q[2] + 0.25), 8, 1, 0.96, 0.88, 1.6 * Math.min(1, (46 - d) / 12) * env.night, 0, sn, 0, cs); } // backing up
      if (s.lights[i]! & 2 && d < 46 && v.taillights.length && this.lightCount < MAX_LIGHTS) {
        const q = v.taillights[0]!, one = this.odd.has(kind(i)), both = !one && d < 20 && Math.abs(q[0]) > 0.3 && this.lightCount + 2 <= MAX_LIGHTS; // one lamp on the centre line is enough from afar; up close it would mirror as a dot in the middle
        for (const lx of both ? [-q[0], q[0]] : [one ? q[0] : 0]) this.put(s.x[i]! + cs * lx + sn * (q[2] + 0.25), s.y[i]! + q[1], s.z[i]! - sn * lx + cs * (q[2] + 0.25), 9, 1, 0.05, 0.03, (both ? 0.75 : 1.5) * Math.min(1, (46 - d) / 12) * env.night, 0, sn, 0, cs, both || one || Math.abs(q[0]) < 0.3 ? 0 : Math.abs(q[0])); // backwards only: the lamps do not shine on the car they belong to
      }
    }
  }
  /** A lamp on something that only stands there at times, shining all around. */
  lamp(x: number, y: number, z: number, range: number, r: number, g: number, b: number, k: number): void { if (this.lightCount < MAX_LIGHTS) this.put(x, y, z, range, r, g, b, k, -1, 0, -1, 0); }
  private put(x: number, y: number, z: number, range: number, r: number, g: number, b: number, k: number, cone: number, dx: number, dy: number, dz: number, /** half the distance of the two lamps that this one light stands for */ pair = 0): void { this.lights.set([x, y, z, range, lin(r) * k, lin(g) * k, lin(b) * k, cone, dx, dy, dz, -pair], this.lightCount++ * 12); }
}

/** Seconds it takes to open an umbrella, or to shut it. */
const FOLD = 0.55;
/** One umbrella: where its grip was in the last frame, with yaw; how far it is open, how much of it one sees while it is shut (hands that are needed put it away), how far it has changed over to the left hand, the last frame it was carried in. */
interface Brolly { x: number; y: number; z: number; yaw: number; open: number; shown: number; left: number; tick: number }

/** Umbrellas in people's hands: open in the rain; shut, tip down, when it is over, in front of a door and beside a taxi. The open ones fill the slots from the front, the shut ones from the back. */
export class Umbrellas {
  private readonly a: [number, number, number] = [0, 0, 0]; private readonly b: [number, number, number] = [0, 0, 0]; private readonly held = new Map<number, Brolly>(); private tick = 0;
  /** Model of the shut ones, see `shutUmbrella`. */ shut = -1;
  constructor(private readonly obj: Objects, private readonly model: number, private readonly first: number, private readonly max: number) {}
  /** Where the shut umbrella of somebody is: x, y, z of its middle, and its colour. */
  shutAt(id: number, out: number[]): boolean { const h = this.held.get(id); if (!h || h.open > 0.5 || h.shown < 0.5) return false; out[0] = h.x - Math.sin(h.yaw) * 0.07; out[1] = h.y - 0.24; out[2] = h.z - Math.cos(h.yaw) * 0.07; out[3] = UMBRELLA_TINTS[id % UMBRELLA_TINTS.length]!; return true; }
  update(s: PedState, crowd: Crowd): void {
    const { a, b, held } = this, dt = crowd.dt, m = Math.min(s.count, this.max), to = (v: number, up: boolean, sec: number) => Math.min(1, Math.max(0, v + (up ? dt : -dt) / sec)), part = (v: number, from: number, till: number) => eased(Math.min(1, Math.max(0, (v - from) / (till - from)))); let n = 0, k = 0; this.tick++;
    for (let i = 0; i < m; i++) {
      const up = (s.flags[i]! & 1) !== 0, id = s.id[i]!; let h = held.get(id); if ((!up && !h) || !crowd.grip(i, 'rightHand', a)) continue; const yaw = s.yaw[i]!, seat = s.action[i] === ACT.Cab, right = seat && !(s.flags[i]! & PFLAG.Left), down = s.done[i]!;
      if (!h) held.set(id, (h = { x: a[0], y: a[1], z: a[2], yaw, open: crowd.isNew(i) ? 1 : 0, shown: 0, left: 0, tick: 0 }));
      h.open = to(h.open, up, FOLD); h.shown = to(h.shown, up || seat || crowd.handFree(i), 0.3); h.left = to(h.left, right, 0.35); h.tick = this.tick;
      if (h.left > 0 && crowd.grip(i, 'leftHand', b)) { const t = eased(h.left), out = 0.3 * Math.sin(Math.PI * t); for (let c = 0; c < 3; c++) a[c] = a[c]! + (b[c]! - a[c]!) * t; a[0] -= Math.sin(yaw) * out; a[2] -= Math.cos(yaw) * out; } // the right one opens the door of the taxi
      const near = Math.abs(h.x - a[0]) + Math.abs(h.z - a[2]) < 2, p = 1 - h.open, tip = -0.14 - 2.7 * part(p, 0, 0.85) + (seat ? 1.35 * part(down, 0.3, 0.52) : 0), put = (slot: number, wide: number, tall: number) => {
        const f = this.obj.floats, u = this.obj.uints, o = (this.first + slot) * 16; f[o] = a[0]; f[o + 1] = a[1]; f[o + 2] = a[2]; f[o + 3] = yaw; f[o + 4] = near ? h!.x : a[0]; f[o + 5] = near ? h!.y : a[1]; f[o + 6] = near ? h!.z : a[2]; f[o + 7] = near ? h!.yaw : yaw; f[o + 8] = wide; f[o + 9] = tall; f[o + 10] = tip; f[o + 11] = 0;
        u[o + 12] = UMBRELLA_TINTS[id % UMBRELLA_TINTS.length]!; u[o + 13] = 0; f[o + 14] = (id * 0.61803) % 1; f[o + 15] = 0;
      };
      if (h.open > 0 && n + k < this.max) put(n++, 1 - 0.9 * part(p, 0, 0.65), 1 - 0.4 * part(p, 0.35, 1)); if (p > 0.35 && h.shown > 0 && this.shut >= 0 && n + k < this.max) put(this.max - ++k, h.shown * part(p, 0.35, 0.75), h.shown);
      h.x = a[0]; h.y = a[1]; h.z = a[2]; h.yaw = yaw;
    }
    if (this.tick % 64 === 0) for (const [id, h] of held) if (h.tick < this.tick - 60) held.delete(id); this.obj.setDynamic(this.model, this.first, n); if (this.shut >= 0) this.obj.setDynamic(this.shut, this.first + this.max - k, k);
  }
}
/** Mostly black, with the odd cheerful one (sRGB, 0xBBGGRR). */
const UMBRELLA_TINTS = [0x1c1a19, 0x201e1d, 0x1a1a1c, 0x3a2a1e, 0x1e1c1b, 0x2424b0, 0x1d1b1a, 0x6e5a2a, 0x22201f, 0x2a8ad8, 0x1b1918, 0xc8c4bc];
/** Registered when the module loads: materials defined after the table went to the GPU would read garbage. */
const cloth = defineMaterial('umbrella.cloth', { color: [1, 1, 1], rough: 0.7, tint: true, translucent: 0.5 });
/** Origin at the grip, +Y up the shaft. */
export function umbrellaModel(): Geo[] {
  const make = (seg: number, ring: number, ribs: boolean) => {
    const g = new Geo(), R = 0.54, top = 0.92, y = (r: number) => top - 0.26 * r * r - 0.03 * r;
    g.use(M.steelDark).cylinder([0, -0.1, 0], [0, top + 0.05, 0], 0.006, 0.005, 6); g.use(M.paintBlack).cylinder([0, -0.12, 0], [0, 0.03, 0], 0.014, 0.014, 8);
    g.use(cloth).surface(seg, ring, (a, b) => { const t = a * Math.PI * 2, scallop = 1 - 0.055 * Math.abs(Math.sin(t * 4)) * b * b, r = b * R * scallop; return [Math.sin(t) * r, y(b) - 0.02 * Math.abs(Math.sin(t * 4)) * b * b * -1, Math.cos(t) * r]; });
    if (ribs) { g.use(M.steelDark); for (let i = 0; i < 8; i++) { const t = (i / 8) * Math.PI * 2; g.tube([0, 0.35, 0.7, 1].map((b) => [Math.sin(t) * b * R, y(b) - 0.008, Math.cos(t) * b * R] as [number, number, number]), 0.0022, 4, false); g.tube([[0, top - 0.32, 0], [Math.sin(t) * 0.5 * R, y(0.5) - 0.008, Math.cos(t) * 0.5 * R]], 0.0022, 4, false); } }
    return g;
  };
  return [make(48, 8, true), make(24, 4, false), make(16, 2, false)];
}
/** The same one shut: the shaft pushed together, the cloth in loose folds around it with a strap about its middle. */
export function shutUmbrella(): Geo[] {
  return [[64, 12], [16, 4]].map(([seg, ring]) => {
    const g = new Geo(), top = 0.53, low = 0.075; g.use(M.paintBlack).cylinder([0, -0.12, 0], [0, 0.04, 0], 0.014, 0.014, 8); g.use(M.steelDark).cylinder([0, 0.04, 0], [0, top + 0.05, 0], 0.006, 0.004, 6);
    g.use(cloth).surface(seg!, ring!, (a, b) => { const t = a * Math.PI * 2, y = top + (low - top) * b, strap = Math.exp(-(((y - 0.27) / 0.035) ** 2)), r = (0.007 + 0.036 * Math.pow(b, 0.6)) * (1 + 0.3 * Math.cos(8 * t) * Math.min(1, b * 3) * (1 - 0.7 * strap)) * (1 - 0.3 * strap), w = t + b * 0.9; return [Math.sin(w) * r, y - 0.02 * b * Math.cos(8 * t), Math.cos(w) * r]; });
    return g;
  });
}
