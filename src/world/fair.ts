/**
 * The Canadian National Exhibition: eighteen days in late August up to Labour Day, as the calendar of the simulation has it (EnvState.day), from ten in the morning to midnight. Its models are built
 * when somebody comes near for the first time and live in a list of their own: whoever is elsewhere, or comes on another day, pays neither memory nor frame time. What stands where says
 * models/fair/layout.ts. While it stands nobody parks on its ground, and Princes' Boulevard belongs to those on foot (sim/fairdays.ts).
 */
import type * as pc from 'playcanvas';
import type { Collider } from '../app/collide.ts';
import { FAIR_REACH, type FairHeard, type FairPlace } from '../audio/fairground.ts';
import { KINDS, MOVERS, BUMPER, STAND, type Kind, type Mover, type Solid } from '../models/fair/layout.ts';
import { SHUT } from '../models/fair/mats.ts';
import { SLIDE, slope, where, type Pose } from '../models/fair/paths.ts';
import { TOPS } from '../models/fair/folk.ts';
import { FAIR_DAYS, GROUNDS, curb } from '../models/fair/plan.ts';
import { pick } from '../models/fair/rides.ts';
import type { Lane } from '../models/fair/ways.ts';
import { downtown } from '../shared/sheets.ts';
import { fairStands } from '../sim/fairdays.ts';
import type { Renderer, WorldBuffers } from '../render/renderer.ts';
import { at as file } from '../shared/at.ts';
import { LEAN } from '../shared/device.ts';
import { Season, type EnvState } from '../shared/env.ts';
import { rest } from '../shared/breathe.ts';
import { hire } from '../shared/room.ts';
import type { FairAsk, FairMade } from '../workers/fair.ts';
import { ACT, TAKEN, WHO, type PedState, type VehicleState } from '../sim/types.ts';
import { Objects } from './objects.ts';
import { adopt, type PackedGeo } from './pack.ts';
import type { Relief } from './relief.ts';
import type { ObjectTextures } from './visits.ts';

/** Metres from the ground of the fair: from here on it is built, from here on it is drawn, and how far away people are people. */
const BUILD = LEAN ? 420 : 650, DRAW = LEAN ? 1000 : 1800, PEOPLE = LEAN ? 45 : 85; /** How many people there are near the camera at most, those of the street included; further off they are a few faces each (folk.ts). */ const CROWD = LEAN ? 130 : 820;
const TAU = Math.PI * 2, ZONES = Object.values(GROUNDS), away = (x: number, z: number, [x0, z0, x1, z1]: readonly [number, number, number, number]): number => Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(z0 - z, 0, z - z1)), outside = (x: number, z: number): number => Math.min(...ZONES.map((q) => away(x, z, q)));
const inside = (x: number, z: number): boolean => ZONES.some((q) => x > q[0] && x < q[2] && z > q[1] && z < q[3]);
/** Is this the roadway of Princes' Boulevard? */ const roadway = (x: number, z: number): boolean => { if (x < -3450 || x > -2615) return false; const c = curb(x)[0]; return z < c + 1 && z > c - 19; };

/** Somebody who stays where they are: x, z, yaw, what they do. */
type Stander = [x: number, z: number, yaw: number, act: number];
function standers(): Stander[] {
  const o: Stander[] = [], put = (x: number, z: number, yaw: number, dx: number, dz: number, face: number, act: number): void => { const c = Math.cos(yaw), s = Math.sin(yaw); o.push([x + c * dx + s * dz, z - s * dx + c * dz, yaw + face, act]); }, any = (n: number): number => [ACT.Idle, ACT.Talk, ACT.Phone, ACT.Laugh, ACT.Idle, ACT.Drink][Math.floor(pick(n) * 6)]!;
  KINDS.forEach((k, m) => k.at.forEach(([x, z, yaw], i) => {
    const e = m * 131 + i * 17;
    if (k.id.startsWith('booth')) for (let q = 0; q < 9; q++) { if (pick(e + q) < 0.42) continue; const a = ((q + 0.35 * pick(e + q + 0.5)) / 9) * TAU, r = 4.0 + 0.35 * pick(e + q + 0.7); put(x, z, yaw, Math.cos(a) * r, Math.sin(a) * r, Math.atan2(Math.cos(a), Math.sin(a)), q % 3 ? any(e + q + 0.2) : ACT.Idle); }
    else if (k.id.startsWith('tower')) for (let q = 0; q < 8; q++) { if (pick(e + q) < 0.35) continue; const a = ((q + 0.5 * pick(e + q + 0.5)) / 8) * TAU, r = 2.95 + 0.5 * pick(e + q + 0.7); put(x, z, yaw, Math.cos(a) * r, Math.sin(a) * r, Math.atan2(Math.cos(a), Math.sin(a)), q % 3 ? any(e + q + 0.2) : ACT.Queue); }
    else if (k.id === 'sweets') for (let q = 0; q < 12; q++) { if (pick(e + q) > 0.35) put(x, z, yaw, -3.6 + (q % 6) * 1.45 + 0.4 * pick(e + q + 0.1), (q < 6 ? -1 : 1) * (2.75 + 0.5 * pick(e + q + 0.3)), q < 6 ? Math.PI : 0, q % 3 ? any(e + q) : ACT.Queue); }
    else if (k.id.startsWith('food')) for (let q = 0; q < 6; q++) { if (pick(e + q) > 0.3) put(x, z, yaw, -1.9 + (q % 3) * 1.7 + 0.4 * pick(e + q + 0.1), -2.15 - Math.floor(q / 3) * 0.95, Math.PI, q < 3 ? ACT.Queue : any(e + q)); }
    else if (k.id.startsWith('picnic')) for (const [dx, dz] of [[-0.45, -0.72], [0.45, -0.72], [-0.45, 0.72], [0.45, 0.72]] as const) { if (pick(e + dx + dz * 3) < 0.72) put(x, z, yaw, dx, dz, dz > 0 ? 0 : Math.PI, ACT.Table); }
    const l = k.wait?.line; if (l) { const face = Math.atan2(l[2], l[3]); for (let q = 0; q < l[4]; q++) if (pick(e + q) > 0.1) put(x, z, yaw, l[0] + l[2] * q, l[1] + l[3] * q + 0.12 * Math.sin(q * 1.7), q ? face : Math.PI, q % 5 === 3 ? ACT.Phone : q % 7 === 5 ? ACT.Talk : ACT.Queue); }
    const p = k.wait?.pens; if (p) for (let j = 0; j < p[2]; j++) for (let q = 0, n = Math.floor((p[1] - 1) / 0.72); q < n; q++) if (pick(e + q + j * 31) > 0.14 + 0.2 * j) put(x, z, yaw, p[0] - p[1] / 2 + 0.6 + q * 0.72, p[3] - 0.53 - j * 1.05 + 0.1 * Math.sin(q * 2.3 + j), j % 2 ? Math.PI / 2 : -Math.PI / 2, q % 6 === 2 ? ACT.Phone : q % 5 === 4 ? ACT.Talk : ACT.Queue);
  })); return o;
}
/** Walls out of circles and rectangles: a relief as high as nobody climbs. */
function wall(solid: readonly Solid[]): Relief {
  const C = 0.1; let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9; for (const q of solid) { const [a, b, c, d] = q.length === 3 ? [q[0] - q[2], q[1] - q[2], q[0] + q[2], q[1] + q[2]] : q; x0 = Math.min(x0, a); z0 = Math.min(z0, b); x1 = Math.max(x1, c); z1 = Math.max(z1, d); }
  const nx = Math.ceil((x1 - x0) / C), nz = Math.ceil((z1 - z0) / C), h = new Float32Array(nx * nz); let reach = 0; for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const x = x0 + (i + 0.5) * C, z = z0 + (j + 0.5) * C; if (solid.some((q) => (q.length === 3 ? (x - q[0]) ** 2 + (z - q[1]) ** 2 < q[2] ** 2 : x > q[0] && x < q[2] && z > q[1] && z < q[3]))) { h[j * nx + i] = 3; reach = Math.max(reach, Math.hypot(x, z) + C); } }
  return { x: x0, z: z0, nx, nz, h, reach };
}
/** A thing that moves by itself, all its looks one after the other: which slots are whose. */
interface Run { m: Mover; x: number; y: number; z: number; yaw: number; first: number[]; count: number[] }

export class Fair {
  private things: Objects | null = null; private state: 0 | 1 | 2 = 0; private work: Promise<void> = Promise.resolve(); private up = false; private open = true; private view: PedState | null = null; private hour = 12;
  private readonly lamps: number[][] = []; private near: number[][] = []; private from = [1e9, 1e9]; private still: Stander[] = []; private lanes: Lane[] = []; private reach = PEOPLE; private readonly walls: [[number, number], [number, number]];
  /** What is carried or pushed: slot, lane, number of the group, place in the lane. */ private readonly gear: [slot: number, lane: Lane, g: number, k: number][] = []; private readonly spot: number[] = [0, 0, 0]; /** Groups who are here as people in this frame. */ private readonly here = new Set<number>();
  /** Groups in the distance: slot, lane or nobody's, number, place in the lane. */ private readonly far: [slot: number, lane: Lane | null, g: number, k: number][] = []; private turn = -1; private farAt = -1e9; private seenLast = true;
  private readonly runs: Run[] = []; private readonly pose: Pose = [0, 0, 0, 0, 0]; private slots = 0;
  /** Pieces of the lanes near the camera: lane, from and to where; and where the camera was then. */ private pieces: [number, number, number][] = []; private seen = [1e9, 1e9];
  /** `stops`: slots of the wheel stops of the car park in the big list, with their height, once they are there; they go down while the fair stands. `round`: posts and trees that people walk round. */
  constructor(private device: pc.GraphicsDevice, private r: Renderer, private w: WorldBuffers, private tex: ObjectTextures, private main: Objects, private stops: () => [number, number][], private collider: Collider, private feet: (x: number, z: number) => number, private round: readonly (readonly [number, number, number])[]) {
    const from = collider.mark(); for (const k of downtown(KINDS)) { const shape = k.solid.length ? wall(k.solid) : null; for (const [x, z, yaw] of k.at) { const c = Math.cos(yaw), s = Math.sin(yaw), y = feet(x, z); if (shape) collider.block(shape, x, y, z, yaw); for (const l of k.lamps ?? []) { const [dx, dy, dz] = l.at, lin = (v: number): number => v ** 2.2 * l.k; this.lamps.push([x + c * dx + s * dz, y + dy, z - s * dx + c * dz, l.range, lin(l.rgb[0]), lin(l.rgb[1]), lin(l.rgb[2]), -1, 0, -1, 0, 0]); } } }
    // of a row of stands every second one lights the ground for its neighbour too: the city has room for 96 lamps in all
    const kept: number[][] = []; for (const l of this.lamps) { if (l[3] !== STAND) { kept.push(l); continue; } if (kept.some((q) => q[3] === STAND && Math.hypot(q[0]! - l[0]!, q[2]! - l[2]!) < 9.6)) continue; kept.push(l); } this.lamps.length = 0; this.lamps.push(...kept);
    this.walls = [from, collider.mark()]; collider.stow(...this.walls, true);
  }
  /** The wheel stops on the ground of the fair. */
  static within(stops: readonly [slot: number, x: number, z: number, y: number][]): [number, number][] { return stops.filter(([, x, z]) => inside(x, z)).map(([slot, , , y]) => [slot, y]); }
  /** Posts and trunks on the ground of the fair, out of a list of places. */
  static standing(list: Iterable<readonly [x: number, z: number, r: number]>): [number, number, number][] { const o: [number, number, number][] = []; for (const [x, z, r] of list) if (outside(x, z) < 12) o.push([x, z, r]); return o; }
  /** What share of its people the fair has at an hour: open from ten to midnight, fullest in the evening. */
  private static busy(h: number): number { return h < 9.8 ? 0 : h < 12 ? 0.18 + (h - 9.8) * 0.16 : h < 17 ? 0.53 + (h - 12) * 0.07 : h < 22.3 ? 0.88 + 0.12 * Math.min(1, (h - 17) / 1.5) : Math.max(0, 1 - (h - 22.3) * 0.5); }

  update(env: EnvState, cam: { x: number; y: number; z: number }, planes: Float32Array, lodScale: number, cascades: { x: number; z: number; r: number }[]): void {
    const up = fairStands(env), d = outside(cam.x, cam.z), last = env.day === FAIR_DAYS[1]; this.hour = env.hour; if (up !== this.up) { this.up = up; this.collider.stow(...this.walls, !up); const f = this.main.floats; for (const [slot, y] of this.stops()) { f[slot * 16 + 1] = f[slot * 16 + 5] = up ? -60 : y; this.main.poke(slot); } }
    if (up && d < BUILD) void this.ready(); const o = this.things; if (!o) return;
    const open = env.hour >= 9.9 && env.hour < (last ? 21.2 : 24); if (open !== this.open) { this.open = open; const f = o.floats; for (let i = 0; i < this.slots; i++) { f[i * 16 + 14] = open ? 0.05 + 0.9 * pick(i * 0.37) : SHUT; o.poke(i); } }
    const seen = up && d < DRAW; if (!seen && !this.seenLast) return; this.seenLast = seen; if (seen && d < 620) this.move(env.time, cam); if (seen) { this.throng(env, cam); this.taken(env, cam); } o.update(seen ? cam : AWAY, planes, lodScale, cascades);
  }
  /** Puts it up if it is not there yet; done when everything stands. Whoever comes on foot is slower than that, and whoever comes in one jump had better wait for it. */
  ready(): Promise<void> { if (!this.state) { this.state = 1; this.work = this.build(); } return this.work; }
  /** The models come from a worker, one after the other, and join the list here a few at a time, so that nobody walking up to the fair notices. */
  private async build(): Promise<void> {
    const o = new Objects(this.device, this.r, this.w, this.tex), made = new Map<string, PackedGeo[]>(), t0 = (k: Kind | Mover): number[] => [LEAN ? k.lod * 0.7 : k.lod];
    const w = hire(file('/workers/fair.js'), { type: 'module' }); w.postMessage(this.round satisfies FairAsk); this.still = standers();
    try { await new Promise<void>((ok, no) => { w.onerror = (e) => no(e.message); w.onmessage = (e: MessageEvent<FairMade>) => { const v = e.data; if ('error' in v) no(v.error); else if ('lanes' in v) { this.lanes = v.lanes; this.still.push(...v.idle); } else { adopt(v.lods, v.mats); made.set(v.id, v.lods); if (v.last) ok(); } }; }); } catch (why) { console.warn('the fair was left out:', why); return; } finally { w.terminate(); }
    const of = (id: string): PackedGeo[] => { const l = made.get(id)!; made.delete(id); return l; };
    for (const k of KINDS) { if (!k.at.length) continue; const id = o.addModel(`fair.${k.id}`, of(k.id), { lodDist: t0(k), maxDist: k.max * (LEAN ? 0.7 : 1), shadow: LEAN ? Math.min(60, k.shadow) : k.shadow }); k.at.forEach(([x, z, yaw], i) => { this.slots = o.place(id, { x, y: this.feet(x, z) + (k.up ?? 0), z, yaw, seed: 0.05 + 0.9 * pick(x + z), ...(k.pitch && { pitch: k.pitch[i]! }) }) + 1; }); await rest(); }
    const ids: number[][] = []; for (const m of MOVERS) { const own: number[] = []; for (const _ of m.looks) own.push(o.addModel(`fair.${m.id}${own.length}`, of(m.id + own.length), { lodDist: t0(m), maxDist: m.max, shadow: LEAN ? 0 : m.shadow })); ids.push(own); await rest(); }
    MOVERS.forEach((m, q) => { const L = m.looks.length, at = typeof m.ride === 'string' ? KINDS.find((k) => k.id === m.ride)!.at[0]! : m.ride, first: number[] = [], count: number[] = []; for (let l = 0; l < L; l++) { const n = Math.floor((m.n - 1 - l) / L) + 1, a = o.reserve(n); first.push(a); count.push(n); o.setDynamic(ids[q]![l]!, a, n); for (let i = 0; i < n; i++) { const s = (a + i) * 16, f = o.floats; f[s + 1] = f[s + 5] = -80; f[s + 8] = f[s + 9] = 1; o.uints[s + 12] = 0xffffff; f[s + 14] = 0.05 + 0.9 * pick(a + i); } } this.runs.push({ m, x: at[0], y: this.feet(at[0], at[1]), z: at[1], yaw: at[2], first, count }); });
    // prizes, balloons and strollers go where their owners go
    const gear: [Lane, number, number, number][] = []; this.lanes.forEach((a, l) => { for (let k = 0; k < a.slots; k++) { const g = 0x10000 + l * 4096 + k, h = Fair.takes(a, g); if (h) gear.push([a, g, k, h * 4 + (h === 1 ? g % 4 : g % 2)]); } });
    for (const what of [...new Set(gear.map((q) => q[3]))].sort()) { const l = gear.filter((q) => q[3] === what), h = what >> 2, id = o.addModel(`fair.take${what}`, of(`take${h}${what & 3}`), { lodDist: [LEAN ? 9 : 14], maxDist: h === 2 ? 220 : 90, shadow: LEAN ? 0 : 35 }), a = o.reserve(l.length); o.setDynamic(id, a, l.length); l.forEach(([lane, g, k], i) => { const w = (a + i) * 16, f = o.floats; f[w + 1] = f[w + 5] = -80; f[w + 8] = f[w + 9] = 1; o.uints[w + 12] = 0xffffff; f[w + 14] = 0.05 + 0.9 * pick(g); this.gear.push([a + i, lane, g, k]); }); await rest(); }
    // those far away: one place in the list for each group, sorted by how many they are and which of two looks they have
    const all: [Lane | null, number, number, number, Stander | null][] = []; this.lanes.forEach((a, l) => { for (let k = 0; k < a.slots; k++) if (!LEAN || k % 2) { const g = 0x10000 + l * 4096 + k; all.push([a, g, k, Fair.many(g), null]); } }); this.still.forEach((s, i) => { if (!LEAN || i % 2) all.push([null, 4096 + i, 0, 1, s]); });
    for (let many = 1; many <= 4; many++) for (let look = 0; look < 2; look++) { const l = all.filter((q) => q[3] === many && (q[1] & 1) === look); if (!l.length) continue; const id = o.addModel(`fair.folk${many}${look}`, of(`folk${many}${look}`), { lodDist: [LEAN ? 50 : 90], maxDist: LEAN ? 380 : 800, shadow: LEAN ? 0 : 90 }), a = o.reserve(l.length); o.setDynamic(id, a, l.length); l.forEach(([lane, g, k, , s], i) => { const w = (a + i) * 16, f = o.floats; f[w + 1] = f[w + 5] = -80; f[w + 8] = f[w + 9] = 1; o.uints[w + 12] = TOPS[Math.floor(pick(g * 0.43 + 0.2) * TOPS.length)]!; f[w + 14] = 0.05 + 0.9 * pick(g); if (s) { f[w] = f[w + 4] = s[0]; f[w + 2] = f[w + 6] = s[1]; f[w + 3] = f[w + 7] = s[2]; } this.far.push([a + i, lane, g, k]); }); await rest(); }
    await o.finish(); this.open = true; this.things = o; this.state = 2;
  }
  /** The same groups that `people` shows nearby, as a few faces each from there on: every frame a quarter of them moves on. */
  private throng(env: EnvState, cam: { x: number; z: number }): void {
    const f = this.things!.floats, n = this.far.length, busy = Fair.busy(env.hour) * (env.rain > 0.2 ? 0.45 : 1), t = env.time, near = this.reach, q = [0, 0, 0]; if (Math.abs(t - this.farAt) > 3) this.turn = -1; this.farAt = t; const all = this.turn < 0; this.turn = (this.turn + 1) % 4;
    for (let i = all ? 0 : this.turn; i < n; i += all ? 1 : 4) {
      const [slot, a, g, k] = this.far[i]!, o = slot * 16; if (pick(g * 0.31 + 0.37) > busy * (a ? a.full : 1)) { f[o + 1] = f[o + 5] = -80; continue; }
      if (a) { Fair.on(a, a.pace * t + k * a.gap, q); f[o + 4] = f[o]!; f[o + 6] = f[o + 2]!; if (Math.hypot(f[o]! - q[0]!, f[o + 2]! - q[1]!) > 4) { f[o + 4] = q[0]!; f[o + 6] = q[1]!; } f[o] = q[0]!; f[o + 2] = q[1]!; f[o + 7] = f[o + 3] = q[2]!; }
      const close = Math.hypot(f[o]! - cam.x, f[o + 2]! - cam.z) < near; f[o + 1] = f[o + 5] = close ? -80 : this.feet(f[o]!, f[o + 2]!);
    }
  }
  /** What people have along moves with them, nearby in every frame. */
  private taken(env: EnvState, cam: { x: number; z: number }): void {
    const f = this.things!.floats, busy = Fair.busy(env.hour) * (env.rain > 0.2 ? 0.45 : 1), q = this.spot, turn = this.turn; this.gear.forEach(([slot, a, g, k], i) => {
      const o = slot * 16; if (pick(g * 0.31 + 0.37) > busy * a.full) { f[o + 1] = f[o + 5] = -80; return; } if (i % 4 !== turn && f[o + 1]! > -50 && Math.hypot(f[o]! - cam.x, f[o + 2]! - cam.z) > 70) return;
      Fair.member(a, g, 0, a.pace * env.time + k * a.gap, q); if (LEAN && !(k % 2) || (!this.here.has(g) && Math.hypot(q[0]! - cam.x, q[1]! - cam.z) < this.reach)) { f[o + 1] = f[o + 5] = -80; return; } const y = this.feet(q[0]!, q[1]!), jump = Math.hypot(f[o]! - q[0]!, f[o + 1]! - y, f[o + 2]! - q[1]!) > 2; f[o + 4] = jump ? q[0]! : f[o]!; f[o + 5] = jump ? y : f[o + 1]!; f[o + 6] = jump ? q[1]! : f[o + 2]!; f[o + 7] = jump ? q[2]! : f[o + 3]! + TAU * Math.round((q[2]! - f[o + 3]!) / TAU); f[o] = q[0]!; f[o + 1] = y; f[o + 2] = q[1]!; f[o + 3] = q[2]!;
    });
  }
  /** Metre s of a lane: x, z and the way it runs there. */
  private static on(a: Lane, s: number, out: number[]): void { const f = ((((s % a.long) + a.long) % a.long) / a.long) * a.n, i = Math.floor(f) % a.n, k = f - Math.floor(f), L = a.line, j = (i + 1) % a.n, h = (i + 3) % a.n, p = (i + a.n - 1) % a.n; out[0] = L[i * 2]! + (L[j * 2]! - L[i * 2]!) * k; out[1] = L[i * 2 + 1]! + (L[j * 2 + 1]! - L[i * 2 + 1]!) * k; out[2] = Math.atan2(L[p * 2]! - L[h * 2]!, L[p * 2 + 1]! - L[h * 2 + 1]!); }
  /** How many belong to the group with this number. */ private static many(g: number): number { const r = pick(g * 0.17 + 0.61); return r < 0.24 ? 1 : r < 0.62 ? 2 : r < 0.86 ? 3 : 4; }
  /** Cars, boats, chairs and people on mats to where they are now. While the fair is closed they stand still, one behind the other. */
  private move(t: number, cam: { x: number; z: number }): void {
    const f = this.things!.floats, p = this.pose; for (const q of this.runs) {
      const { m, x, y, z, yaw } = q, how = m.how, c = Math.cos(yaw), s = Math.sin(yaw), L = m.looks.length; if (Math.hypot(x - cam.x, z - cam.z) > m.max + 420) continue;
      for (let i = 0; i < m.n; i++) {
        const l = i % L, o = (q.first[l]! + (i - l) / L) * 16; let there = true;
        if (typeof how === 'object') { const run = Math.floor(i / how.cars), back = (i % how.cars) * how.apart; if (this.open) where(how.way, t + run * how.every, p, back); else where(how.way, m.id === 'chair' ? run * how.every : 0, p, back + (m.id === 'chair' ? 0 : run * 3.2)); }
        else if (how === 'slide') { const round = 11 + pick(i) * 5, u = (((t + pick(i + 0.5) * 40) % round) + round) % round, k = Math.min(1, u / 4.6), e = k < 0.12 ? (k * k) / 0.24 : k < 0.9 ? 0.06 + (k - 0.12) * 1.13 : 0.94 + 0.06 * Math.sin(((k - 0.9) / 0.1) * 1.57), a = SLIDE.from + 0.6 + (SLIDE.to - SLIDE.from - 1.4) * e, lane = Math.floor(pick(i * 3 + Math.floor((t + pick(i + 0.5) * 40) / round)) * 6); there = this.open && u < 5.6; p[0] = a; p[1] = slope(a) + 0.02; p[2] = -2.25 + lane * 0.9; p[3] = -Math.PI / 2; p[4] = Math.atan2(slope(a + 0.3) - slope(a - 0.3), 0.6); }
        else { const inner = i % 12 > 6, n = inner ? 5 : 7, k = inner ? i - 7 : i, A = inner ? 5.6 : 8.7, B = inner ? 1.9 : 4.3, pace = inner ? 0.42 : 0.34, a = (this.open ? t * pace : 0) + (k / n) * TAU + (this.open ? 0.16 * Math.sin(t * 0.9 + i * 2.1) : 0), push = this.open ? 0.35 * Math.sin(t * 1.3 + i * 1.7) : 0; p[0] = Math.cos(a) * (A + push); p[2] = -Math.sin(a) * (B + push * 0.6); p[1] = 0.36; p[3] = Math.atan2(Math.sin(a) * A, Math.cos(a) * B) + (this.open ? 0.3 * Math.sin(t * 1.7 + i * 3) : 0); p[4] = 0; }
        const wx = x + c * p[0] + s * p[2], wy = there ? y + p[1] : -80, wz = z - s * p[0] + c * p[2], w = yaw + p[3], jump = Math.hypot(f[o]! - wx, f[o + 1]! - wy, f[o + 2]! - wz) > 4;
        f[o + 4] = jump ? wx : f[o]!; f[o + 5] = jump ? wy : f[o + 1]!; f[o + 6] = jump ? wz : f[o + 2]!; f[o + 7] = jump ? w : f[o + 3]! + TAU * Math.round((w - f[o + 3]!) / TAU); f[o] = wx; f[o + 1] = wy; f[o + 2] = wz; f[o + 3] = w; f[o + 10] = p[4]; f[o + 14] = this.open ? 0.05 + 0.9 * pick(i * 0.71) : SHUT;
      }
    }
  }
  /** Cars that the simulation parked on the ground of the fair are out of sight and out of the way, and so are those that were still on the boulevard when it was closed. */
  cars(v: VehicleState): void { if (this.up) for (let i = 0; i < v.count; i++) { const x = v.x[i]!, z = v.z[i]!; if ((v.id[i]! & 0x80000000) !== 0 ? inside(x, z) : roadway(x, z)) { v.y[i] = -60; v.z[i] = z + 4000; } } }

  /** The people of the simulation and of the bikes, and after them those of the fair, the nearest first come. */
  people(from: PedState, env: EnvState, cam: { x: number; z: number }, max: number): PedState {
    if (!this.up || this.state !== 2 || outside(cam.x, cam.z) > PEOPLE) return from; const o = (this.view = Object.assign(this.view ?? { ...from }, from)), busy = Fair.busy(env.hour) * (env.rain > 0.2 ? 0.45 : 1), end = Math.min(max, o.x.length, Math.max(CROWD, from.count + CROWD / 3)), R = this.reach; let n = from.count, left = 0; this.here.clear();
    const put = (id: number, x: number, z: number, yaw: number, speed: number, dist: number, act: number, who: number, load = 0): void => { if ((x - cam.x) ** 2 + (z - cam.z) ** 2 > R * R) return; if (n >= end) { left++; return; } o.id[n] = 0x40000000 + id; o.x[n] = x; o.y[n] = this.feet(x, z); o.z[n] = z; o.yaw[n] = yaw; o.speed[n] = speed; o.action[n] = act; o.who[n] = who; o.dist[n] = dist; o.look[n] = (id * 0.7548776662) % 1; o.flags[n] = 0; o.mate[n] = 0; o.load[n] = load && (x - cam.x) ** 2 + (z - cam.z) ** 2 < 900 ? load : 0; o.done[n] = 0; n++; };
    if (Math.hypot(cam.x - this.seen[0]!, cam.z - this.seen[1]!) > 3) this.look(cam);
    let q = 0; for (const [l, s0, s1] of this.pieces) { const a = this.lanes[l]!, run = a.pace * env.time, share = busy * a.full, k0 = Math.ceil((s0 - run) / a.gap), k1 = Math.floor((s1 - run) / a.gap); q = l * 4096;
      for (let k = k0; k <= k1; k++) { const i = ((k % a.slots) + a.slots) % a.slots, g = 0x10000 + q + i; if ((LEAN && !(i % 2)) || pick(g * 0.31 + 0.37) > share) continue; const before = n; this.party(a, g, run + k * a.gap, env.time, put); if (n > before) this.here.add(g); } }
    this.still.forEach(([x, z, yaw, act], i) => { const id = 4096 + i; if ((!LEAN || i % 2) && Math.abs(x - cam.x) < R && Math.abs(z - cam.z) < R && pick(id * 0.31 + 0.37) <= busy) put(id, x, z, yaw, 0, 0, act, WHO.Leisure); }); this.reach = Math.max(LEAN ? 14 : 24, Math.min(PEOPLE, R + (left ? -1.5 : n < end - 25 ? 0.25 : 0))); o.count = n; return o;
  }
  /** Those of one place in a lane: somebody alone, two, or three and four who belong together, side by side or one behind the other. */
  private party(a: Lane, g: number, s: number, time: number, put: (id: number, x: number, z: number, yaw: number, speed: number, dist: number, act: number, who: number, load?: number) => void): void {
    const many = Fair.many(g), q = this.spot, has = Fair.takes(a, g); for (let m = 0; m < many; m++) { Fair.member(a, g, m, s, q); put(0x100000 + g * 4 + m, q[0]!, q[1]!, q[2]!, a.pace, a.pace * time + g + (m > 0 && many === 2 ? 0 : m * 0.37), ACT.Walk, WHO.Leisure, m ? 0 : has === 1 ? TAKEN : has === 3 ? TAKEN + 1 : 0); }
  }
  /** What the first of a group has along: 0 nothing, 1 a big stuffed toy, 2 balloons, 3 a stroller. */ private static takes(a: Lane, g: number): number { const q = pick(g * 0.77 + 0.3); return q < (a.kids ? 0.2 : 0.07) ? (Fair.many(g) > 1 ? 3 : 0) : q > 0.92 ? 1 : q > 0.82 ? 2 : 0; }
  /** Where number m of a group walks whose place is at metre s of its lane: x, z, yaw. */
  private static member(a: Lane, g: number, m: number, s: number, out: number[]): void {
    const many = Fair.many(g), wide = pick(g * 0.23 + 0.1) < 0.55; const side = many === 1 ? (pick(g + 0.7) - 0.5) * 0.9 : wide && many < 4 ? (m - (many - 1) / 2) * 0.62 : ((m % 2) - 0.5) * 0.72, back = (wide && many < 4 ? 0.12 * pick(g + m) : Math.floor(m / 2) * 0.85 + 0.15 * pick(g + m)) + 0.5 * pick(g + 0.9), at = (((s - back) % a.long) + a.long) % a.long, f = (at / a.long) * a.n, i = Math.floor(f) % a.n, k = f - Math.floor(f), L = a.line, j = (i + 1) % a.n, h = (i + 3) % a.n, x = L[i * 2]! + (L[j * 2]! - L[i * 2]!) * k, z = L[i * 2 + 1]! + (L[j * 2 + 1]! - L[i * 2 + 1]!) * k, dx = L[h * 2]! - L[((i + a.n - 1) % a.n) * 2]!, dz = L[h * 2 + 1]! - L[((i + a.n - 1) % a.n) * 2 + 1]!, d = Math.hypot(dx, dz) || 1;
      out[0] = x - (dz / d) * side; out[1] = z + (dx / d) * side; out[2] = Math.atan2(-dx, -dz);
  }
  /** What somebody at this place hears of the fair (audio/fairground.ts), or null. */
  heard(me: { x: number; z: number }): FairHeard | null {
    if (!this.up || !this.open || outside(me.x, me.z) > FAIR_REACH.ride) return null; const near = (l: readonly FairPlace[], reach: number): FairPlace | null => { let b: FairPlace | null = null, d = reach; for (const p of l) { const e = Math.hypot(p[0] - me.x, p[2] - me.z); if (e < d) { d = e; b = p; } } return b; }, busy = Fair.busy(this.hour);
    return { busy, crowd: busy * 0.95 * Math.max(0, 1 - outside(me.x, me.z) / 60), organ: near(SOUNDS.organ, FAIR_REACH.organ), ride: near(SOUNDS.ride, FAIR_REACH.ride), stage: near(SOUNDS.stage, FAIR_REACH.stage), game: near(SOUNDS.game, FAIR_REACH.game) };
  }
  /** Which stretches of the lanes lie around the camera. */
  private look(cam: { x: number; z: number }): void {
    this.seen = [cam.x, cam.z]; this.pieces = []; const R = PEOPLE + 6, every = 12; this.lanes.forEach((a, l) => { const m = a.long / a.n; let from = -1; for (let i = 0; i < a.n + every; i += every) { const e = i < a.n && (a.line[i * 2]! - cam.x) ** 2 + (a.line[i * 2 + 1]! - cam.z) ** 2 < R * R; if (e && from < 0) from = i; else if (!e && from >= 0) { this.pieces.push([l, from * m, Math.min(i, a.n) * m]); from = -1; } } });
  }
  /** The lamps of the fair near the camera join those of the cars (12 floats each) after the first `count`. Returns how many there are now. */
  burn(into: Float32Array, count: number, x: number, z: number, night: number): number {
    if (!this.up || !this.open || this.state !== 2 || night < 0.02 || outside(x, z) > 160) return count;
    if (Math.hypot(x - this.from[0]!, z - this.from[1]!) > 1.5) { this.from = [x, z]; const far = (l: number[]): number => ((l[0]! - x) ** 2 + (l[2]! - z) ** 2) * (14 / l[3]!); this.near = this.lamps.filter((l) => far(l) < 130 ** 2).sort((a, b) => far(a) - far(b)); }
    for (const l of this.near) { if ((count + 1) * 12 > into.length) break; for (let k = 0; k < 12; k++) into[count * 12 + k] = l[k]! * (k > 3 && k < 7 ? night : 1); count++; } return count;
  }
}
/** Where what is heard comes from: the rides that go round to music, those people shriek on, the stage, the games. */
const SOUNDS = ((): Record<'organ' | 'ride' | 'stage' | 'game', FairPlace[]> => { const of = (y: number, ...ids: string[]): FairPlace[] => KINDS.filter((k) => ids.includes(k.id) || (ids[0] === 'booth' && k.id.startsWith('booth'))).flatMap((k) => k.at.map(([x, z]): FairPlace => [x, y, z])); return { organ: of(3, 'carousel', 'kids.road'), ride: of(9, 'mouse', 'dragon', 'loop', 'claw', 'booster', 'swinger', 'drop', 'star', 'flume', 'soar', 'ship'), stage: of(4, 'stage'), game: of(1.6, 'booth') }; })();
const AWAY = { x: 1e7, y: 0, z: 1e7 };
