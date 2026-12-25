/** Vehicles close enough to be heard one by one: each voice follows one of them and moves with it. */
import { cornerGain, cornerTone } from './acoustics.ts';
import { clamp01, falloff, Loop, Place, type Desk, type Head } from './desk.ts';
import { smoothstep, type AudioVehicle, type Scene } from './scene.ts';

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

class RoadVoice extends Voice {
  private readonly tyre: Loop; private readonly hiss: Loop; private readonly engine: Loop; private readonly diesel: Loop; private readonly wild: Loop;
  private bus = false; private sport = false; private load = 0; private electric = false; private gear = 1; private rolled = false;
  constructor(desk: Desk) { super(desk, 5, REACH.road); const i = this.place.input; const o = { tau: 0.12 }; this.tyre = new Loop(desk, 'tyre', i, o); this.hiss = new Loop(desk, 'tyreWet', i, o); this.engine = new Loop(desk, 'engine', i, o); this.diesel = new Loop(desk, 'diesel', i, o); this.wild = new Loop(desk, 'supercar', i, { tau: 0.07 }); }
  protected start(v: AudioVehicle): void { this.bus = v.kind === 'bus'; this.sport = v.sport ?? false; this.load = 0; this.electric = !this.bus && !this.sport && this.tint < 0.16; this.gear = 1; this.rolled = v.speed > 2; }
  protected sing(s: Scene): void {
    const v = this.speed, k = v / 13.9, dop = this.dop, dry = (1 - 0.3 * s.wet) * (1 - 0.62 * s.snow), size = this.bus ? 1.5 : 0.8 + this.tint * 0.4, pull = clamp01(this.acc / 1.8);
    this.play(this.tyre, 2.6 * k ** 1.5 * dry * size, (0.8 + 0.22 * k) * (0.95 + 0.1 * this.tint) * dop);
    this.play(this.hiss, 2.5 * s.wet * k ** 1.2 * size, (0.86 + 0.16 * k) * dop);
    const box = this.sport ? LONG : GEARS; while (this.gear < 6 && v > box[this.gear]! * 1.04) this.gear++; while (this.gear > 1 && v < box[this.gear - 1]! * 0.86) this.gear--;
    const lo = box[this.gear - 1]!, t = clamp01((v - lo) / (box[this.gear]! - lo)), revs = this.gear === 1 ? 1 + 0.95 * t : 1.35 + 0.6 * t; // 1 = the idling that was recorded
    if (this.bus) { this.play(this.diesel, 0.9 + 0.8 * pull + 0.4 * Math.min(1, k), (1 + 0.6 * (revs - 1) + 0.12 * pull) * dop); this.engine.set(0); if (v > 3) this.rolled = true; else if (this.rolled && v < 0.25) { this.rolled = false; this.desk.shotAt('brakes', s.head, this.x, this.z, 5, 0.6, 0.2, { late: 0.4 }); } }
    else if (this.sport) { // the exhaust opens with the pedal, and the revs go far up before it changes gear; off the throttle it only burbles
      this.load += (clamp01(this.acc / 2.4) - this.load) * Math.min(1, s.dt * 6); this.play(this.wild, 0.7 + 2.6 * this.load + 0.7 * Math.min(1, k), (this.gear === 1 ? 1 + 1.9 * t : 1.75 + 1.25 * t + 0.25 * this.load) * (0.94 + 0.12 * this.tint) * dop); this.engine.set(0); this.diesel.set(0); return;
    } else { this.play(this.engine, this.electric ? 0 : 0.26 + 0.6 * pull + 0.3 * Math.min(1, k), (revs + 0.15 * pull) * (0.9 + 0.22 * this.tint) * dop); this.diesel.set(0); }
    this.wild.set(0);
  }
  protected hush(): void { this.tyre.set(0); this.hiss.set(0); this.engine.set(0); this.diesel.set(0); this.wild.set(0); }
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
