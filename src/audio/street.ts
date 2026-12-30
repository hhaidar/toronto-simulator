/** Vehicles close enough to be heard one by one: each voice follows one of them and moves with it. */
import { cornerGain, cornerTone } from './acoustics.ts';
import { clamp01, falloff, Loop, Place, type Desk, type Head } from './desk.ts';
import type { SoundName } from './bank.ts';
import { smoothstep, type AudioVehicle, type Scene } from './scene.ts';
import { VT } from '../sim/types.ts';

type Group = 'road' | 'tram' | 'train';
const groupOf = (v: AudioVehicle): Group => (v.kind === 'streetcar' ? 'tram' : v.kind === 'train' ? 'train' : 'road');
const REACH: Record<Group, number> = { road: 130, tram: 190, train: 260 };
/** How loud a vehicle is at its source, for deciding which ones deserve a voice. */
const power = (v: AudioVehicle): number => (v.sport ? 0.6 : 0) + ({ car: 0.12, bus: 0.45, streetcar: 0.5, train: 1 })[v.kind] + v.speed / 14;

const FREE = 0, ON = 1, LEAVING = 2;

abstract class Voice {
  state = FREE; score = 0;
  protected g = 0; private floor = 0; protected id = -1; protected x = 0; protected z = 0; protected y = 0.6; protected speed = 0; protected d = 0; protected tint = 0;
  /** Doppler factor. */ protected dop = 1; protected acc = 0; /** Bend of the path, 1/m. */ protected bend = 0;
  private vx = 0; private vz = 0; private vr = 0; private ax = 0; private az = 0; private dir = NaN; private t = 0; private hid = false;
  protected readonly place: Place;
  constructor(protected readonly desk: Desk, private readonly ref: number, private readonly reach: number) { this.place = new Place(desk); }

  /** Set the loops for the vehicle as it is now. */ protected abstract sing(s: Scene): void;
  /** A loop costs nothing while its share could not be heard anyway. */ protected play(loop: Loop, level: number, rate: number): void { loop.set(level * this.g < this.floor ? 0 : level, rate, this.g); }
  protected abstract hush(): void;
  protected abstract start(v: AudioVehicle): void;

  follows(v: AudioVehicle): boolean { return this.state === ON && (v.id !== undefined ? v.id === this.id : Math.abs(v.x - this.x) + Math.abs(v.z - this.z) < 0.05); }
  take(v: AudioVehicle, head: Head): void {
    this.state = ON; this.id = v.id ?? -1; this.x = this.ax = v.x; this.z = this.az = v.z; this.y = v.y ?? 0.6; this.speed = v.speed; this.vx = this.vz = this.vr = this.acc = this.bend = 0; this.dop = 1; this.dir = NaN;
    this.d = head.at(v.x, v.z, this.y).d; const q = Math.abs(this.id >= 0 ? this.id * 0.61803 : v.x * 0.37 + v.z * 0.73); this.tint = q - Math.floor(q); this.score = Infinity; this.start(v);
  }
  leave(): void { if (this.state === ON) { this.state = LEAVING; this.t = 0; } }

  step(list: readonly AudioVehicle[], group: Group, s: Scene): void {
    const dt = s.dt, v = this.state === ON ? this.find(list, group, dt) : null;
    if (!v) { this.leave(); this.hush(); this.place.to(0, 0, 8000, 0, 0.07); if (this.state === LEAVING && (this.t += dt) > 0.5) this.state = FREE; return; }
    const head = s.head, dx = v.x - this.x, dz = v.z - this.z, ease = (tau: number) => 1 - Math.exp(-dt / tau);
    if (dt > 0) { this.vx = dx / dt; this.vz = dz / dt; this.acc += ((v.speed - this.speed) / dt - this.acc) * ease(0.35); }
    const gone = Math.hypot(v.x - this.ax, v.z - this.az);
    if (gone > 0.7) { const a = Math.atan2(v.z - this.az, v.x - this.ax); let turn = a - this.dir; turn -= Math.round(turn / (2 * Math.PI)) * 2 * Math.PI; if (turn === turn && gone < 4) this.bend += (Math.abs(turn) / gone - this.bend) * 0.35; this.dir = a; this.ax = v.x; this.az = v.z; }
    this.x = v.x; this.z = v.z; this.y = v.y ?? 0.6; this.speed = v.speed; head.at(v.x, v.z, this.y);
    if (dt > 0) { const vr = (head.d - this.d) / dt; if (Math.abs(vr) < 130) this.vr += (vr - this.vr) * ease(0.07); } this.d = head.d;
    this.dop = 343 / (343 + Math.max(-90, Math.min(130, this.vr)));
    const extra = v.extra ?? 0, k = cornerGain(extra), g = (this.g = falloff(head.d + extra, this.ref) * (1 - smoothstep(this.reach * 0.6, this.reach, head.d)) * k); this.score = (power(v) * k * k) / (head.d * head.d + 20);
    const pan = head.pan, tone = Math.min(head.tone, cornerTone(extra)); this.floor = s.masked; this.sing(s); this.place.to(g, pan, tone, (0.12 + 0.6 * smoothstep(6, 90, this.d)) * (extra ? 1.6 : 1), extra || this.hid ? 0.16 : undefined); this.hid = extra > 0; // (round a corner it takes a moment)
  }
  private find(list: readonly AudioVehicle[], group: Group, dt: number): AudioVehicle | null {
    if (this.id >= 0) { for (let i = 0; i < list.length; i++) if (list[i]!.id === this.id) return list[i]!; return null; }
    const px = this.x + this.vx * dt, pz = this.z + this.vz * dt; let hit: AudioVehicle | null = null, best = (1.2 + this.speed * dt * 1.5) ** 2;
    for (let i = 0; i < list.length; i++) { const v = list[i]!, q = (v.x - px) ** 2 + (v.z - pz) ** 2; if (q < best && groupOf(v) === group) { best = q; hit = v; } } return hit;
  }
}

/** Gears of an automatic: speeds in m/s at which it changes up. */
const GEARS = [0, 4.4, 8.6, 13, 18.5, 26, 60];
/** The same for a car that likes to stay in second. */ const LONG = [0, 9, 17, 25, 33, 42, 90];
/** What passes: its loops at a stand, rolling along and pulling, and the revs each of them was made at (takes.ts, tools/audio/build.ts); revs at which it changes up, gently and with the foot down. */
interface Family { idle: SoundName | null; drive: SoundName | null; pull: SoundName | null; at: readonly [idle: number, drive: number, pull: number]; up: readonly [soft: number, hard: number]; }
const FOUR: Family = { idle: 'engine', drive: 'driveFour', pull: 'pullFour', at: [760, 1650, 2900], up: [1900, 3500] }, EIGHT: Family = { idle: 'engine', drive: 'driveEight', pull: 'pullEight', at: [700, 1350, 2500], up: [1600, 3000] }, HEAVY: Family = { idle: 'diesel', drive: 'driveHeavy', pull: 'pullHeavy', at: [640, 1150, 1850], up: [1350, 2100] }, TEN: Family = { idle: 'supercar', drive: null, pull: 'pullTen', at: [950, 0, 5200], up: [3400, 7200] }, TURBO: Family = { idle: 'supercar', drive: null, pull: 'pullTurbo', at: [900, 0, 3900], up: [2600, 5600] }, VOLT: Family = { idle: null, drive: null, pull: null, at: [0, 0, 0], up: [0, 0] };
/** By VT: family, loudness of its engine, loudness and pitch of its tyres. */ type Car = readonly [family: Family, loud: number, tyres: number, size: number];
const CARS: Partial<Record<number, Car>> = { [VT.Sedan]: [FOUR, 1, 1, 1], [VT.Hatch]: [FOUR, 1.05, 0.92, 1.05], [VT.Suv]: [FOUR, 1, 1.12, 0.94], [VT.TallHatch]: [FOUR, 2.1, 0.95, 1.06], [VT.Taxi]: [FOUR, 1.2, 1, 1], [VT.Pickup]: [EIGHT, 1.25, 1.25, 0.88], [VT.Van]: [EIGHT, 1, 1.15, 0.92], [VT.Police]: [EIGHT, 1.1, 1.08, 0.95], [VT.Chauffeur]: [EIGHT, 0.7, 1.15, 0.9], [VT.BoxTruck]: [HEAVY, 1, 1.5, 0.82], [VT.Ambulance]: [HEAVY, 0.7, 1.3, 0.86], [VT.Bus]: [HEAVY, 1.05, 1.5, 0.8], [VT.FireEngine]: [HEAVY, 1.35, 1.65, 0.76], [VT.Supercar]: [TEN, 1, 1.15, 0.95], [VT.SuperGt]: [TURBO, 1, 1.15, 0.95], [VT.Electric]: [VOLT, 1, 1.05, 0.98], [VT.Crossover]: [VOLT, 1, 1.15, 0.94], [VT.Fastback]: [VOLT, 1, 1.05, 0.98] };

class RoadVoice extends Voice {
  private readonly loops = new Map<SoundName, Loop>(); private car: Car = CARS[VT.Sedan]!; private sport = false; private air = false; private load = 0; private gear = 1; private rolled = false; private revs = 800;
  constructor(desk: Desk) { super(desk, 5, REACH.road); }
  /** Made when a vehicle needs it. */ private loop(name: SoundName): Loop { let l = this.loops.get(name); if (!l) this.loops.set(name, (l = new Loop(this.desk, name, this.place.input, { tau: 0.09 }))); return l; }
  protected start(v: AudioVehicle): void { this.hush(); this.car = CARS[v.type ?? (v.kind === 'bus' ? VT.Bus : v.sport ? VT.Supercar : VT.Sedan)] ?? CARS[VT.Sedan]!; const f = this.car[0]; this.sport = f === TEN || f === TURBO; this.air = f === HEAVY; this.load = 0; this.gear = 1; this.rolled = v.speed > 2; this.revs = f.at[0]; }
  protected sing(s: Scene): void {
    const v = this.speed, k = v / 13.9, dop = this.dop, dry = (1 - 0.3 * s.wet) * (1 - 0.62 * s.snow), [f, loud, wide, size] = this.car, own = 0.9 + this.tint * 0.2, pull = clamp01(this.acc / (this.sport ? 2.4 : 1.8)); this.load += (pull - this.load) * Math.min(1, s.dt * 6); const load = this.load;
    this.play(this.loop('tyre'), 2.6 * k ** 1.5 * dry * wide * own, (0.8 + 0.22 * k) * (0.95 + 0.1 * this.tint) * size * dop); this.play(this.loop('tyreWet'), 2.5 * s.wet * k ** 1.2 * wide, (0.86 + 0.16 * k) * dop);
    if (this.air) { if (v > 3) this.rolled = true; else if (this.rolled && v < 0.25) { this.rolled = false; this.desk.shotAt('brakes', s.head, this.x, this.z, 5, 0.6, 0.2, { late: 0.4 }); } }
    if (f === VOLT) { this.play(this.loop('creep'), 0.3 * (1 - smoothstep(7.6, 8.9, v)) * (0.6 + 0.4 * smoothstep(0, 3, v)), (1 + 0.04 * v) * (0.96 + 0.08 * this.tint) * dop); return; }
    const box = this.sport ? LONG : GEARS; while (this.gear < 6 && v > box[this.gear]! * 1.04) this.gear++; while (this.gear > 1 && v < box[this.gear - 1]! * 0.86) this.gear--;
    const lo = box[this.gear - 1]!, t = clamp01((v - lo) / (box[this.gear]! - lo)), [idle, drive, high] = f.at, top = f.up[0] + (f.up[1] - f.up[0]) * load, want = this.gear === 1 ? Math.max(idle, idle * 1.25 * smoothstep(0.2, 1.5, v + load) + (top - idle * 1.25) * t) : top * (0.64 + 0.36 * t); this.revs += (want - this.revs) * Math.min(1, s.dt * 9);
    // what comes out of the tailpipe is louder once it has gone by; one car in fourteen has a muffler that has seen better days
    const n = this.revs, bend = (0.94 + 0.12 * this.tint) * dop, away = 1 + 0.32 * Math.max(-0.6, Math.min(1, (1 - dop) * 25)), much = loud * away * (this.tint > 0.93 && !this.sport ? 1.7 : 1) * (this.sport ? 0.75 + 2.4 * load + 0.6 * Math.min(1, k) : this.air ? 0.9 + 0.9 * load + 0.35 * Math.min(1, k) : 0.27 + 0.72 * load + 0.3 * Math.min(1, k));
    const first = drive ? smoothstep(Math.sqrt(idle * drive) * 0.9, Math.sqrt(idle * drive) * 1.15, n) : smoothstep(idle * 1.5, idle * 2.1, n), second = drive ? smoothstep(Math.sqrt(drive * high) * 0.88, Math.sqrt(drive * high) * 1.14, n) : first; this.play(this.loop(f.idle!), much * Math.sqrt(1 - first), Math.min(2.2, n / idle) ** 0.8 * bend); if (drive) this.play(this.loop(f.drive!), much * Math.sqrt(first * (1 - second)), (n / drive) * bend); this.play(this.loop(f.pull!), much * Math.sqrt(second), (n / high) * bend);
  }
  protected hush(): void { for (const l of this.loops.values()) l.set(0); }
}

class TramVoice extends Voice {
  private readonly roll: Loop; private readonly squeal: Loop; private readonly fans: Loop;
  constructor(desk: Desk) { super(desk, 7, REACH.tram); const i = this.place.input; this.roll = new Loop(desk, 'tramRoll', i, { tau: 0.15 }); this.squeal = new Loop(desk, 'squeal', i, { tau: 0.12, tone: true }); this.fans = new Loop(desk, 'hvac', i, { tau: 0.4 }); }
  protected start(): void { /* nothing to remember */ }
  protected sing(s: Scene): void {
    const v = this.speed, k = v / 13.9, dop = this.dop, curve = smoothstep(0.016, 0.05, this.bend) * smoothstep(1, 3, v) * (1 - smoothstep(6.5, 10, v));
    this.play(this.roll, (2.9 * k ** 0.9 + 0.5 * clamp01(Math.abs(this.acc) / 1.1) * smoothstep(0.2, 2.5, v)) * (1 - 0.45 * s.snow), (0.72 + 0.36 * k) * dop);
    this.play(this.squeal, 0.55 * curve * (1 - 0.85 * s.wet) * (1 - 0.7 * s.snow), (0.93 + 0.012 * v) * dop); this.play(this.fans, 0.6, 1.1 * dop);
  }
  protected hush(): void { this.roll.set(0); this.squeal.set(0); this.fans.set(0); }
}

class TrainVoice extends Voice {
  private readonly roll: Loop; private readonly loco: Loop;
  constructor(desk: Desk) { super(desk, 14, REACH.train); this.roll = new Loop(desk, 'trainRoll', this.place.input, { tau: 0.3 }); this.loco = new Loop(desk, 'diesel', this.place.input, { tau: 0.3 }); }
  protected start(): void { /* nothing to remember */ }
  protected sing(s: Scene): void { const k = this.speed / 13.9; this.play(this.roll, 2.4 * k ** 0.9 * (1 - 0.3 * s.snow), Math.max(0.55, 0.5 + 0.5 * k) * this.dop); this.play(this.loco, 1.4 + 0.6 * clamp01(this.acc / 0.4), (0.7 + 0.25 * k) * this.dop); }
  protected hush(): void { this.roll.set(0); this.loco.set(0); }
}

export class Street {
  private readonly voices: Record<Group, Voice[]>; private wait = 0;
  constructor(desk: Desk) {
    const make = (n: number, f: () => Voice) => Array.from({ length: n }, f);
    this.voices = { road: make(5, () => new RoadVoice(desk)), tram: make(2, () => new TramVoice(desk)), train: make(1, () => new TrainVoice(desk)) };
  }
  update(s: Scene): void {
    const list = s.f.vehicles; for (const g in this.voices) for (const v of this.voices[g as Group]) v.step(list, g as Group, s);
    if ((this.wait -= s.dt) > 0) return; this.wait = 0.14;
    for (const g in this.voices) for (let n = this.voices[g as Group].length; n > 0 && this.fill(g as Group, list, s.head); n--);
  }
  /** You moved elsewhere in one step: let go of everybody. */
  scatter(): void { for (const g in this.voices) for (const v of this.voices[g as Group]) v.leave(); this.wait = 0; }

  /** Give the loudest vehicle nobody follows a voice; if all are taken, the least important one makes room. */
  private fill(g: Group, list: readonly AudioVehicle[], head: Head): boolean {
    const voices = this.voices[g], reach = REACH[g]; let next: AudioVehicle | null = null, top = 1e-4;
    for (let i = 0; i < list.length; i++) {
      const v = list[i]!; if (groupOf(v) !== g) continue; const q2 = (v.x - head.x) ** 2 + (v.z - head.z) ** 2; if (q2 > reach * reach * 0.8) continue;
      const q = (power(v) * cornerGain(v.extra ?? 0) ** 2) / (q2 + 20); if (q > top && !voices.some((w) => w.follows(v))) { top = q; next = v; }
    }
    if (!next) return false; let weak: Voice | null = null;
    for (const w of voices) { if (w.state === FREE) { w.take(next, head); return true; } if (w.state === ON && (!weak || w.score < weak.score)) weak = w; }
    if (weak && top > weak.score * 1.9 && !voices.some((w) => w.state === LEAVING)) weak.leave(); return false;
  }
}
