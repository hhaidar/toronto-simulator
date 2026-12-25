/** Puts the driver's surroundings (cockpit.ts) into the vehicle the visitor drives: the cabin itself, a steering wheel that turns with the front wheels, and the hands of two dials. Built when somebody first stands beside such a vehicle. */
import { posture, VEHICLE_BIT } from '../app/living.ts';
import type { PartDef, V3 } from '../core/geo.ts';
import { type Cabin, type CabinKind, CABINS } from '../models/vehicles/kit/cabins.ts';
import type { Own } from '../sim/own.ts';
import type { Objects } from '../world/objects.ts';
import { cockpit, dialsOf, type Figures, figuresOf, navOf, steeringWheel } from './cabins.ts';
import { COCKPITS, DIAL, figure, hubOf, needle, RAKE, REST, SWEEP } from './cockpit.ts';
import type { Navigator } from './navigator.ts';

/** Height about which a body leans, as ROLL_Y in inst.wgsl. */ const ROLL_Y = 0.35;
/** What turns by itself: such a radius tells the shader that `sy` holds how far it was in the last frame. */ const TURNS: PartDef[] = [{ kind: 'steer', pivot: [0, 0, 0], radius: 1e6 }];
/** Turns of the steering wheel for one of the front wheels. */ const GEAR = 6.5;

/** A point of the body of a vehicle in the city, as the shader has it: it leans on its springs (bikes about the ground), then follows the road, then its heading. */
export function onBody(o: Own, bike: boolean, p: Readonly<V3>, out: V3): V3 {
  const pivot = bike ? 0 : ROLL_Y; let [x, y, z] = p; y -= pivot; let s = Math.sin(o.rock), c = Math.cos(o.rock), t = c * y - s * z; z = s * y + c * z; y = t; s = Math.sin(o.roll); c = Math.cos(o.roll); t = c * x + s * y; y = c * y - s * x + pivot; x = t;
  s = Math.sin(o.pitch); c = Math.cos(o.pitch); t = c * y - s * z; z = s * y + c * z; y = t; s = Math.sin(o.yaw); c = Math.cos(o.yaw); out[0] = o.x + c * x + s * z; out[1] = o.y + y; out[2] = o.z - s * x + c * z; return out;
}

export class Interior {
  private readonly cabins = new Map<CabinKind, number>(); private readonly rims = new Map<CabinKind, number>(); /** The ten figures of a speed in numbers, and where the three places of each begin. */ private readonly figures: number[] = []; private readonly places: number; private shown: Figures | null = null; private readonly hand: number; private readonly first: number; private readonly built = new Set<number>(); private now: CabinKind | null = null; private car: Own | null = null; private fresh = true; private readonly at: V3 = [0, 0, 0]; private readonly was = new Float32Array(4 * 34); private readonly turned = new Float32Array(34);
  /** Before the objects go to the graphics chip. */
  constructor(private readonly obj: Objects) { for (const k of COCKPITS) this.cabins.set(k, obj.late(`cockpit.${k}`, 60)); for (const k of COCKPITS) this.rims.set(k, obj.late(`cockpit.wheel.${k}`, 60, TURNS)); for (let i = 0; i < 10; i++) this.figures.push(obj.late(`cockpit.figure.${i}`, 60)); this.hand = obj.late('cockpit.needle', 60, TURNS); this.first = obj.reserve(4); this.places = obj.reserve(30); }
  /** Builds what this kind needs, if it is not there yet. */
  ready(kind: CabinKind): void {
    const make = (m: number | undefined, f: () => ReturnType<typeof needle>): void => { if (m === undefined || this.built.has(m)) return; this.built.add(m); this.obj.fill(m, f()); };
    make(this.cabins.get(kind), () => cockpit(kind)); make(this.rims.get(kind), () => steeringWheel(kind)); if (figuresOf(kind)) this.figures.forEach((m, i) => make(m, () => figure(i))); if (dialsOf(kind)) make(this.hand, needle);
  }
  /** The map on the screen, and what it needs to know. */ navigator: Navigator | null = null; night = 0; street = '';
  hide(): void { if (!this.now) return; this.navigator?.hide(); this.obj.setDynamic(this.cabins.get(this.now)!, this.first, 0); this.obj.setDynamic(this.rims.get(this.now)!, this.first + 1, 0); if (this.shown) this.count(this.shown, null, -1); this.obj.setDynamic(this.hand, this.first + 2, 0); this.now = null; }
  /** No rain falls through the roof: tells the weather where it is, as src/app/serving.ts does for awnings. */
  dry([a, b]: readonly [Float32Array, Float32Array]): void { const o = this.car; if (!this.now || !o) return; a[0] = o.x; a[1] = o.z; a[2] = Math.cos(o.yaw); a[3] = Math.sin(o.yaw); b[0] = o.hw + 0.05; b[1] = o.hl + 0.05; b[2] = o.y + (CABINS[this.now] as Cabin).shell[3] + 0.12; b[3] = 0; }
  /** Every frame that somebody sits at the wheel: `revs` and `speed` 0..1 of what the dials show. */
  show(kind: CabinKind, o: Own, revs: number, speed: number, kmh = 0): void {
    if (this.now !== kind) { this.hide(); this.ready(kind); this.now = kind; this.fresh = true; const n = dialsOf(kind) ? 2 : 0; this.obj.setDynamic(this.cabins.get(kind)!, this.first, 1); this.obj.setDynamic(this.rims.get(kind)!, this.first + 1, 1); this.shown = figuresOf(kind); this.obj.setDynamic(this.hand, this.first + 2, n); }
    this.car = o; const c = CABINS[kind] as Cabin, hub = hubOf(c), dials = dialsOf(kind); this.put(0, o.x, o.y, o.z, o.yaw, o.pitch, VEHICLE_BIT | posture(o.rock, o.roll, false), 1, 0);
    this.tilted(1, o, hub.at, RAKE, hub.size, o.steer * GEAR); if (dials) { this.tilted(2, o, dials[0]!, DIAL, 1, REST - SWEEP * Math.min(1, revs)); this.tilted(3, o, dials[1]!, DIAL, 1, REST - SWEEP * Math.min(1, speed)); } if (this.shown) this.count(this.shown, o, Math.round(kmh)); const nav = navOf(kind); if (nav) this.navigator?.show(nav, o, this.night, this.street); this.fresh = false;
  }
  /** The speed in figures, or nothing (v < 0). Each figure is a model of its own; three places are kept for each, because one can appear three times. */
  private count(f: Figures, o: Own | null, v: number): void {
    const t = v < 0 ? '' : String(Math.min(999, v)), used = new Array<number>(10).fill(0), wide = f.high * 0.62;
    if (o) for (let i = 0; i < t.length; i++) { const d = Number(t[i]), k = d * 3 + used[d]!++; this.tilted(4 + k, o, [f.at[0] + (i - (t.length - 1) / 2) * wide, f.at[1], f.at[2]], f.raise, f.high, 0); }
    this.figures.forEach((m, d) => this.obj.setDynamic(m, this.places + d * 3, used[d]!));
  }
  /** Something flat that is raised by `raise` in the leaning body and turns in its own plane: all its turns in one, taken apart again into the three an instance has. */
  private tilted(k: number, o: Own, p: V3, raise: number, size: number, steer: number): void {
    const a = o.rock + raise, sa = Math.sin(a), ca = Math.cos(a), sb = Math.sin(o.roll), cb = Math.cos(o.roll), sp = Math.sin(o.pitch), cp = Math.cos(o.pitch); // columns of the leaning body: x, y, z of the flat thing
    const col = (x: number, y: number, z: number): V3 => { const X = cb * x + sb * y, Y = cb * y - sb * x; return [X, cp * Y - sp * z, sp * Y + cp * z]; }, X = col(1, 0, 0), Y = col(0, ca, sa), Z = col(0, -sa, ca); const pitch = Math.asin(Math.max(-1, Math.min(1, -Z[1]))), yaw = Math.atan2(Z[0], Z[2]), roll = -Math.atan2(X[1], Y[1]);
    const w = onBody(o, false, p, this.at); this.put(k, w[0], w[1], w[2], o.yaw + yaw, pitch, VEHICLE_BIT | posture(0, roll, true), size, steer);
  }
  private put(k: number, x: number, y: number, z: number, yaw: number, pitch: number, bits: number, size: number, steer: number): void {
    const i = (k < 4 ? this.first + k : this.places + k - 4) * 16, f = this.obj.floats, u = this.obj.uints, w = this.was, j = k * 4; if (this.fresh || Math.hypot(w[j]! - x, w[j + 2]! - z) > 4) { w[j] = x; w[j + 1] = y; w[j + 2] = z; w[j + 3] = yaw; this.turned[k] = steer; } let old = w[j + 3]!; old += Math.round((yaw - old) / (2 * Math.PI)) * 2 * Math.PI;
    f[i] = x; f[i + 1] = y; f[i + 2] = z; f[i + 3] = yaw; f[i + 4] = w[j]!; f[i + 5] = w[j + 1]!; f[i + 6] = w[j + 2]!; f[i + 7] = old; f[i + 8] = size; f[i + 9] = 1 + this.turned[k]! - steer; this.turned[k] = steer; f[i + 10] = pitch; f[i + 11] = 0; u[i + 12] = 0xffffff; u[i + 13] = bits >>> 0; f[i + 14] = 0.5; f[i + 15] = steer; w[j] = x; w[j + 1] = y; w[j + 2] = z; w[j + 3] = yaw;
  }
}
