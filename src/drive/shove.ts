/**
 * Pushing others out of the way. What the visitor's vehicle meets has a weight and four tyres that hold on to the road: a tap changes nothing, leaning on a parked car with the gas down
 * scrapes it away slowly, and a hit throws it aside and turns it round, as far as its weight lets it. What has been pushed slides on until its tyres have stopped it, pushes the next one,
 * stays out of walls, trees, water and people, and keeps its wheels on the road. Its driver, if it has one, finds the way back by themselves (sim/takeover.ts).
 *
 * Every step everything that touches is solved together: tyres, vehicles, walls. So nothing creeps, trembles or sinks into something else. While nobody pushes anything there is only a
 * look round once a frame.
 */
import { outside } from '../shared/core.ts';
import type { Collider } from '../app/collide.ts';
import { WORLD } from '../shared/geo-ref.ts';
import type { EnvState } from '../shared/env.ts';
import { STIFF } from '../damage/blow.ts';
import type { Crash } from '../damage/strike.ts';
import { bulk } from '../sim/bulk.ts';
import { formerly, isOwn, MOST, type Own, type Owned } from '../sim/own.ts';
import { DIMS, LIGHT, VFLAG, VT, type PedState, type VehicleState } from '../sim/types.ts';
import { K } from '../world/ground.ts';
import { Car, type Motion } from './motion.ts';
import type { Ears, Knocked, Rammer } from '../world/knocked.ts';
import { CARS, ROOF } from './specs.ts';

const G = 9.81;
/** How much of its speed something gets back in a knock; metal on metal. */ const BOUNCE = 0.12, RUB = 0.3;
/** Metres that something is moved at most in one step to get out of something else. */ const LEAP = 0.02;
/** Metres: from here on two things touch; so deep they may stay in each other. */ const NEAR = 0.015, SLOP = 0.004;
/** Rounds in which all forces of a step agree with each other. */ const ROUNDS = 12;
/** Tyres sideways; along, in gear or with the brake on: slowly, and sliding fast; the same with a driver who steps on the brake. Parts of the weight. */ const ACROSS = 0.65, GEAR = 0.25, LOCKED = 0.42, FOOT = 0.32, BRAKED = 0.52;
/** m/s from which a hit may leave something behind. */ const DENT = 1.6;
/** What is left of all that for something the visitor leans on, up to a walking pace: strictly no ordinary car would get another one to move sideways, and then nobody could push anybody out of the way. */ const LEAN = 0.16, CREEP = 1.6, WALK = 4.5;
/** A knock that changes its speed by less, m/s, does not move a parked car, or one with somebody in it. */ const TAP = 0.12, TAP_MANNED = 0.3;
/** Seconds something has to stand until it counts as standing. */ const STAND = 0.35;
/** Metres from which on a vehicle without a lane may vanish. */ const AWAY = 60;
/** The visitor's own vehicle pushes as if it weighed so much more than it does: with its true weight a sedan is stopped by the next sedan, and nobody would ever get through a jam. Light ones get more of it than a fire engine, which needs no help. Only for what it pushes: its tyres, brakes and walls know its true weight. */
export const heft = (mass: number): number => 1 + 1.9 * clamp(1.15 - mass / 16000, 0.25, 1);
/** m/s² with which a car that slides towards somebody is held back, and metres that stay between them. */ const MERCY = 9, KEEP = 0.4;
/** Boats, planes and trains are not in anybody's way. */ export const ELSEWHERE = new Set<number>([VT.Ferry, VT.Sailboat, VT.Airliner]);
const clamp = (v: number, a: number, b: number): number => (v < a ? a : v > b ? b : v);
const smooth = (a: number, b: number, v: number): number => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

/** A box on the road. Heading is (−s, −c). */
interface Body {
  /** Whose it is: its number, and its kind. */ id: number; type: number;
  /** Centre of mass, and how many metres it lies in front of the middle of the box, and of the middle of the model. */ x: number; z: number; cg: number; cg0: number; yaw: number; s: number; c: number; hl: number; hw: number; y: number;
  vx: number; vz: number; /** rad/s to the left */ w: number; /** 1/kg and 1/(kg·m²); 0 = nothing moves it */ im: number; ii: number;
  /** Which walls hold it at the moment: normals. */ walls: number[]; /** Metres it was moved out of others in this step. */ shift: number; slide: Slide | null;
}
/** A sliding vehicle, as src/world/knocked.ts wants to see whoever comes along. */
class Ram implements Rammer {
  private b!: Body; ax = 0; heave = 0; of(b: Body): this { this.b = b; this.ax = this.heave = 0; return this; }
  get x(): number { return this.b.x; } get z(): number { return this.b.z; } get r(): number { return this.b.w; } get mass(): number { return 1 / this.b.im; } get turns(): number { return 1 / this.b.ii; }
  get u(): number { const b = this.b; return -b.s * b.vx - b.c * b.vz; } get v(): number { const b = this.b; return -b.c * b.vx + b.s * b.vz; }
  at(px: number, pz: number): [number, number] { const b = this.b; return [b.vx + b.w * (pz - b.z), b.vz - b.w * (px - b.x)]; }
  hit(px: number, pz: number, ix: number, iz: number): void { const b = this.b; b.vx += ix * b.im; b.vz += iz * b.im; b.w += ((pz - b.z) * ix - (px - b.x) * iz) * b.ii; }
}
/** A vehicle that does as it likes until somebody pushes it. */
interface Other { b: Body; id: number; type: number; /** Its place in the lists of the simulation. */ at: number; x0: number; z0: number; /** May be pushed at all. */ may: boolean; manned: boolean; gone: boolean; /** It has been offended in this frame. */ told: boolean }
interface Slide {
  o: Own; b: Body; manned: boolean; /** Metres in front of the middle: axles. */ front: number; rear: number; /** Road under the axles, on springs. */ yF: number; yR: number; vF: number; vR: number; tilt: number; rockV: number; rollV: number;
  /** Grip of the ground under it, 1 = dry asphalt. */ grip: number; still: number; age: number; discs: number[]; r: number; /** It was in the water or in the cut already. */ wet: number; /** m/s at which its tyres are dragged over the road. */ drag: number; /** Somebody leans on it, 0..1. */ lean: number; /** What of its nose and tail was pressed in when `discs` were made. */ short: Own['short'];
}
interface Touch { a: Body; b: Body; x: number; z: number; /** From a to b. */ nx: number; nz: number; rub: number; goal: number; near: number; /** m/s at which they closed in. */ hard: number; /** What it takes to change the speed by 1 m/s, and what has been given. */ kn: number; kt: number; pn: number; pt: number; an: number; bn: number; at: number; bt: number }
interface Pair { a: Body; b: Body; other: Other | null; /** How fast each of them goes into the other. */ ca: number; cb: number; first: number; last: number }
interface Hold { b: Body; f: number; ml: number; mt: number; kl: number; kt: number; pl: number; pt: number }

/** Circles around its outline, and the box: as long as it still is. */
function fit(l: Slide): void {
  const { o, b, r } = l, q = (l.short = o.short), f = q ? q[0] : 0, e = q ? q[1] : 0, a0 = r + e - o.hl, a1 = o.hl - r - f, hw = o.hw - r, n = Math.ceil((a1 - a0) / 0.36), D = l.discs; b.hl = o.hl - (f + e) / 2; b.cg = (f - e) / 2; D.length = 0; for (let k = 0; k <= n; k++) { const a = a0 + ((a1 - a0) * k) / n; D.push(a, -hw, a, hw); if ((k === 0 || k === n) && hw > r) D.push(a, 0); }
}

const body = (): Body => ({ id: 0, type: 0, x: 0, z: 0, cg: 0, cg0: 0, yaw: 0, s: 0, c: 1, hl: 1, hw: 1, y: 0, vx: 0, vz: 0, w: 0, im: 0, ii: 0, walls: [], shift: 0, slide: null });
/** Walls, trees, and people one must not touch. */ const WALL = body();
/** Is it hit at an end of it, rather than at a side? */ const ends = (b: Body, nx: number, nz: number): boolean => Math.abs(b.s * nx + b.c * nz) > 0.7;
/** How hard it is there. */ const firm = (b: Body, nx: number, nz: number): number => (STIFF[b.type] ?? 1) * (ends(b, nx, nz) ? 1 : 0.45);
/** Middle and half height of what it hits others with: bumpers, or a whole side. */
const high = (b: Body, nx: number, nz: number): readonly [number, number] => { const tall = (ROOF[b.type] ?? 1.5) > 2.2; return ends(b, nx, nz) ? (tall ? [0.95, 0.65] : b.type === VT.Suv || b.type === VT.Pickup || b.type === VT.Chauffeur ? [0.68, 0.32] : [0.55, 0.28]) : tall ? [1.3, 1] : [0.72, 0.45]; };
/** How far something solid goes on to both sides of a place on its face, along (-nz, nx), up to a metre and a half: a post, or a wall. (nx, nz) is the way out of it. */
export function extent(C: Collider, x: number, z: number, nx: number, nz: number, y: number): [number, number] {
  const solid = (t: number): boolean => { const px = x - nz * t - nx * 0.1, pz = z + nx * t - nz * 0.1, [a, b] = C.move(px, pz, 0, 0, 0.12, y + 0.26, y); return Math.hypot(a - px, b - pz) > 0.03; }; let lo = -0.12, hi = 0.12; for (let t = 0.24; t <= 1.5 && solid(t); t += 0.18) hi = t; for (let t = 0.24; t <= 1.5 && solid(-t); t += 0.18) lo = -t; return [lo, hi];
}

/** What pushing needs of the city. */
export interface Yard {
  readonly collider: Collider; /** What gives way when something is pushed into it. */ readonly loose?: Pick<Knocked, 'strike'> | null; /** Where to say that a vehicle has been hit so hard that it might show. */ readonly damage?: { hit(q: Crash): void } | null;
  readonly sim: { readonly own: Owned; readonly takeover: { loosen(id: number): Own | null }; readonly vehicles: VehicleState; readonly peds: PedState; readonly parked: { readonly n: number; readonly shown: Int32Array }; offend(id: number): void } | null;
}

export class Shove {
  /** Everything that slides at the moment. */ readonly slides: Slide[] = []; /** How loud the tyres of what is being pushed scrub over the road, as the speed of a skid, m/s. */ scrub = 0;
  private readonly others: Other[] = []; private readonly touches: Touch[] = []; private readonly pairs: Pair[] = []; private readonly holds: Hold[] = []; private readonly me = body(); private tau = 0; private env!: EnvState;
  /** N with which something that has not moved yet is leaned on. */ private readonly press = new Map<number, number>(); private readonly pressed = new Set<number>();
  /** People and cyclists close by: x, z, their speed, and how much room they need. */ private readonly folk: number[] = []; /** The visitor, if they are on foot. */ private walker: [number, number] | null = null;
  /** `bang`: something was hit at so many m/s, and how hard that sounds, 0..1. */
  private readonly ram = new Ram();
  constructor(private readonly city: Yard, private readonly bang: (speed: number, hard: number) => void, /** What bins and signs have to say that one of them slides into. */ private readonly ears: Ears = { length: 0, push: () => 0 }) {}

  /** Nobody is at the wheel, but something may still slide. */
  drift(dt: number, env: EnvState, x: number, z: number): void {
    if (!this.slides.length) return; this.walker = [x, z]; const M = this.city.collider.movers, kept = M.slice(); M.length = 0; for (const m of kept) if (m.id === undefined) M.push(m); // (to somebody on foot vehicles are things to climb on: they would push themselves away)
    this.begin(dt, env, null); const n = Math.max(1, Math.min(12, Math.ceil(dt * 120))); for (let i = 0; i < n; i++) this.step(Math.min(dt, 0.1) / n, null); this.end(dt); this.walker = null; M.length = 0; M.push(...kept);
  }

  // ------------------------------------------------------------------------------------------------ once a frame
  /** Who is close enough to be met in this frame? */
  begin(dt: number, env: EnvState, o: Own | null): void {
    const s = this.city.sim!, L = this.slides, N = this.others; if (o) { const M = this.city.collider.movers; let n = 0; for (const m of M) if (m.id === undefined) M[n++] = m; M.length = n; } /* (in the first moment at the wheel all vehicles are still solid, as for somebody on foot: its own body would throw the car aside) */ this.tau = 0; this.env = env; N.length = 0; this.scrub = 0; for (let i = L.length - 1; i >= 0; i--) { const q = L[i]!.o; if (q.driven) q.loose = false; if (!q.loose || !s.own.list.includes(q)) L.splice(i, 1); }
    if (o) this.seek(o.x, o.z, o.y, o.hl + o.hw + 1.5 + Math.hypot(o.vx, o.vz) * dt * 1.5, o.id, dt); for (const l of L) { this.seek(l.o.x, l.o.z, l.o.y, l.o.hl + l.o.hw + 1.5 + Math.hypot(l.o.vx, l.o.vz) * dt * 1.5, o?.id ?? -1, dt); l.grip = this.grip(l.o.x, l.o.z, l.o.y); if (l.o.short !== l.short) fit(l); }
    for (const id of this.press.keys()) if (!this.pressed.has(id)) this.press.delete(id); this.pressed.clear(); if (L.length) this.crowd(); else this.folk.length = 0;
  }
  private seek(x: number, z: number, y: number, reach: number, me: number, dt: number): void {
    const s = this.city.sim!, v = s.vehicles, N = this.others, L = this.slides, was = formerly(me); // (in the first moment after somebody has got in, the list still knows the car under the number it had before)
    for (let i = 0; i < v.count; i++) {
      const dx = v.x[i]! - x, dz = v.z[i]! - z; if (dx > 40 || dx < -40 || dz > 40 || dz < -40) continue; const t = v.type[i]!, id = v.id[i]!; if (id === me || id === was || t === VT.Cyclist || ELSEWHERE.has(t) || Math.abs(v.y[i]! - y) > 2.2) continue;
      const d = DIMS[t]!, u = v.speed[i]!, R = reach + (d.length + d.width) / 2 + Math.abs(u) * dt; if (dx * dx + dz * dz > R * R || L.some((l) => l.o.id === id) || N.some((n) => n.at === i)) continue;
      const b = body(), yaw = v.yaw[i]!; b.x = v.x[i]!; b.z = v.z[i]!; b.y = v.y[i]!; b.yaw = yaw; b.s = Math.sin(yaw); b.c = Math.cos(yaw); b.hl = d.length / 2; b.hw = d.width / 2; b.vx = -b.s * u; b.vz = -b.c * u; b.id = id; b.type = t; const q = isOwn(id) ? s.own.list.find((w) => w.id === id)?.short : null; if (q) { b.hl -= (q[0] + q[1]) / 2; b.cg = (q[0] - q[1]) / 2; }
      const empty = id >= 0x80000000, may = !!CARS[t] && (!empty || this.parked(id)); N.push({ b, id, type: t, at: i, x0: b.x, z0: b.z, may, manned: !empty && !(v.flags[i]! & VFLAG.Empty), gone: false, told: false });
    }
  }
  /** (vehicles of a building site have numbers up there too) */
  private parked(id: number): boolean { const p = this.city.sim!.parked, slot = id & 0x7fffffff; for (let k = 0; k < p.n; k++) if (p.shown[k] === slot) return true; return false; }
  private crowd(): void {
    const s = this.city.sim!, F = this.folk, p = s.peds, v = s.vehicles; F.length = 0; if (this.walker) F.push(...this.walker, 0, 0, 0.35);
    const by = (x: number, z: number, y: number): boolean => this.slides.some((l) => Math.abs(l.o.y - y) < 1.6 && (l.o.x - x) ** 2 + (l.o.z - z) ** 2 < (l.o.hl + 3 + (l.b.vx * l.b.vx + l.b.vz * l.b.vz) / 14) ** 2);
    for (let i = 0; i < p.count; i++) if (by(p.x[i]!, p.z[i]!, p.y[i]!)) { const a = p.yaw[i]!, w = p.speed[i]!; F.push(p.x[i]!, p.z[i]!, -Math.sin(a) * w, -Math.cos(a) * w, 0.25); }
    for (let i = 0; i < v.count; i++) if (v.type[i] === VT.Cyclist && by(v.x[i]!, v.z[i]!, v.y[i]!)) { const a = v.yaw[i]!, w = v.speed[i]!; for (const f of [-0.5, 0.5]) F.push(v.x[i]! - Math.sin(a) * f, v.z[i]! - Math.cos(a) * f, -Math.sin(a) * w, -Math.cos(a) * w, 0.4); }
  }
  /** What stands again counts as standing, and its driver may think about the way back. */
  end(dt: number, x = NaN, z = NaN): void {
    for (let i = this.slides.length - 1; i >= 0; i--) {
      const l = this.slides[i]!, o = l.o, b = l.b, v = Math.hypot(b.vx, b.vz); l.still = v < 0.035 && Math.abs(b.w) < 0.03 && Math.abs(l.rockV) + Math.abs(l.rollV) < 0.02 ? l.still + dt : 0; if (x === x) this.scrub = Math.max(this.scrub, l.drag * clamp(1.25 - Math.hypot(o.x - x, o.z - z) / 16, 0, 1));
      if (l.still > STAND) { o.loose = false; o.vx = o.vz = o.speed = o.spin = 0; this.slides.splice(i, 1); }
    }
  }
  /** As under the visitor's own tyres, see `ground` in driving.ts. */
  private grip(x: number, z: number, y: number): number {
    const C = this.city.collider, e = this.env, k = Math.abs(y) > 0.4 && C.sky?.up(x, z, y) ? K.Road : C.surface(x, z), soft = k === K.Grass ? 0.75 : k === K.Sand ? 0.7 : k === K.Board || k === K.Deck ? 0.85 : 1, wet = Math.min(1, Math.max(e.wet, e.rain)); return soft * (1 - 0.34 * wet) * (1 - 0.58 * e.snowCover) * (e.temperature < -1 && wet > 0.3 ? 0.7 : 1);
  }

  // ------------------------------------------------------------------------------------------------ one step
  /** After the visitor's own vehicle has moved for `h` seconds: whoever is in its way moves too, or it does not get any farther. */
  step(h: number, m: Motion | null, o: Own | null = null): void {
    const L = this.slides, N = this.others; this.tau += h; if (!L.length && !N.length) return; const T = this.touches, P = this.pairs, H = this.holds; T.length = P.length = H.length = 0;
    const me = m && o ? this.mine(m, o) : null, pushes = m instanceof Car; for (const q of N) if (!q.gone) { q.b.x = q.x0 + q.b.vx * this.tau; q.b.z = q.z0 + q.b.vz * this.tau; }
    // --- who touches whom
    if (me) { for (const q of N) if (!q.gone && this.gap(me, q.b) < NEAR && !(pushes && this.gives(me, q))) this.join(me, q.b, q); for (const l of L) if (this.gap(me, l.b) < NEAR) this.join(me, l.b, null); }
    for (let i = 0; i < L.length; i++) { const a = L[i]!.b; for (const q of N) if (!q.gone && this.gap(a, q.b) < NEAR && !this.gives(a, q)) this.join(a, q.b, q); for (let j = i + 1; j < L.length; j++) if (this.gap(a, L[j]!.b) < NEAR) this.join(a, L[j]!.b, null); }
    if (!L.length && !T.length) return; for (const l of L) { l.age += h; this.tyres(l, h); this.knock(l, h); this.walls(l); this.spare(l); }
    // --- what they do to each other
    for (const t of T) this.ready(t, h); for (let k = 0; k < ROUNDS; k++) { for (const q of H) this.brake(q); for (const t of T) this.push(t); }
    for (const l of L) l.lean -= Math.min(l.lean, h * 5); for (const p of P) this.heard(p, me, h); if (this.city.damage) this.scrape();
    // --- and where that takes them
    for (const l of L) { l.b.shift = 0; this.go(l, h); } for (let k = 0; k < 3; k++) { for (const p of P) this.part(p); for (const l of L) if (l.b.walls.length || k === 2) this.out(l, h); }
    for (const l of L) this.stand(l, h); if (me) { m!.x = me.x; m!.z = me.z; m!.u = -me.s * me.vx - me.c * me.vz; m!.v = -me.c * me.vx + me.s * me.vz; m!.r = me.w; }
  }
  private mine(m: Motion, o: Own): Body { const b = this.me; b.x = m.x; b.z = m.z; b.y = m.y; b.yaw = m.yaw; b.s = Math.sin(m.yaw); b.c = Math.cos(m.yaw); const q = o.short; b.cg0 = m instanceof Car ? m.cg : 0; b.cg = b.cg0 + (q ? (q[0] - q[1]) / 2 : 0); b.hl = o.hl - (q ? (q[0] + q[1]) / 2 : 0); b.hw = o.hw; b.id = o.id; b.type = o.type; const k = m instanceof Car ? heft(m.mass) : 1; b.im = 1 / (m.mass * k); b.ii = 1 / (m.turns * k); [b.vx, b.vz] = m.at(m.x, m.z); b.w = m.r; return b; }

  /** Metres between two boxes, negative if they overlap; which way from a to b is the shortest out, and whose side that is. */
  private nx = 0; private nz = 0; private side = 0;
  private gap(a: Body, b: Body): number {
    const dx = b.x + b.s * b.cg - a.x - a.s * a.cg, dz = b.z + b.c * b.cg - a.z - a.c * a.cg, R = a.hl + a.hw + b.hl + b.hw; if (dx * dx + dz * dz > R * R) return 9; const cs = Math.abs(a.s * b.s + a.c * b.c), sn = Math.abs(a.c * b.s - a.s * b.c); let best = -Infinity;
    for (let i = 0; i < 4; i++) {
      const q = i < 2 ? a : b, along = !(i & 1), ux = along ? -q.s : q.c, uz = along ? -q.c : -q.s, p = ux * dx + uz * dz, e = i === 0 ? a.hl + b.hl * cs + b.hw * sn : i === 1 ? a.hw + b.hl * sn + b.hw * cs : i === 2 ? b.hl + a.hl * cs + a.hw * sn : b.hw + a.hl * sn + a.hw * cs, g = Math.abs(p) - e;
      if (g > NEAR) return g; if (g > best + (i ? 0.002 : 0)) { best = g; this.side = i; const w = p < 0 ? -1 : 1; this.nx = ux * w; this.nz = uz * w; }
    }
    return best;
  }
  /** Where two boxes touch, right after `gap`: the side of one, and what of the other lies on it. */
  private join(a: Body, b: Body, other: Other | null): void {
    const i = this.side, nx = this.nx, nz = this.nz, r = i < 2 ? a : b, q = i < 2 ? b : a, f = i < 2 ? 1 : -1, Nx = nx * f, Nz = nz * f, tx = -Nz, tz = Nx, far = i & 1 ? r.hw : r.hl, wide = i & 1 ? r.hl : r.hw, rx = r.x + r.s * r.cg, rz = r.z + r.c * r.cg, qx = q.x + q.s * q.cg, qz = q.z + q.c * q.cg;
    const p: Pair = { a, b, other, ca: 0, cb: 0, first: this.touches.length, last: 0 }, hd = -q.s * Nx - q.c * Nz, rt = q.c * Nx - q.s * Nz, along = Math.abs(hd) > Math.abs(rt), g = (along ? hd : rt) > 0 ? -1 : 1, ex = along ? -q.s * g : q.c * g, ez = along ? -q.c * g : -q.s * g, el = along ? q.hl : q.hw, ew = along ? q.hw : q.hl;
    // the side of the other one that looks this way, cut to the length of this side
    let x0 = qx + ex * el - ez * ew - rx, z0 = qz + ez * el + ex * ew - rz, x1 = qx + ex * el + ez * ew - rx, z1 = qz + ez * el - ex * ew - rz, t0 = x0 * tx + z0 * tz, t1 = x1 * tx + z1 * tz; const cut = (to: number): void => { const k = (to - t0) / (t1 - t0), x = x0 + (x1 - x0) * k, z = z0 + (z1 - z0) * k; if (Math.abs(t0) > wide && t0 * to > 0) { x0 = x; z0 = z; t0 = to; } else { x1 = x; z1 = z; t1 = to; } };
    if (Math.abs(t1 - t0) > 1e-6) { if (Math.max(t0, t1) > wide && Math.min(t0, t1) < wide) cut(wide); if (Math.min(t0, t1) < -wide && Math.max(t0, t1) > -wide) cut(-wide); }
    const add = (x: number, z: number): void => { const d = x * Nx + z * Nz - far; if (d < NEAR) this.touch(a, b, rx + x, rz + z, nx, nz, RUB, d); }; add(x0, z0); if (Math.abs(t1 - t0) > 0.05) add(x1, z1); p.last = this.touches.length; if (p.last === p.first) return;
    p.ca = Math.max(0, a.vx * nx + a.vz * nz); p.cb = Math.max(0, -b.vx * nx - b.vz * nz); this.pairs.push(p);
  }
  private touch(a: Body, b: Body, x: number, z: number, nx: number, nz: number, rub: number, near: number, goal = NaN): void { this.touches.push({ a, b, x, z, nx, nz, rub, goal, near, hard: 0, kn: 0, kt: 0, pn: 0, pt: 0, an: 0, bn: 0, at: 0, bt: 0 }); }

  /** Something that stands by itself, or goes its own way: is this push enough to throw it off? Then it slides from now on. */
  private gives(a: Body, q: Other): boolean {
    if (!q.may) return false; const nx = this.nx, nz = this.nz, b = q.b, M = bulk(q.type), I = (M * (b.hl * b.hl + b.hw * b.hw) * 4) / 12.5; const at = this.touches.length; this.join(a, b, q); let vn = 0, x = 0, z = 0, n = 0; for (let i = at; i < this.touches.length; i++) { const t = this.touches[i]!; x += t.x; z += t.z; n++; } this.touches.length = at; if (n) this.pairs.pop(); this.nx = nx; this.nz = nz; if (!n) return false; x /= n; z /= n;
    vn = (a.vx + a.w * (z - a.z) - b.vx) * nx + (a.vz - a.w * (x - a.x) - b.vz) * nz; const an = (z - a.z) * nx - (x - a.x) * nz, bn = (z - b.z) * nx - (x - b.x) * nz, j = Math.max(0, vn) / (a.im + an * an * a.ii + 1 / M + (bn * bn) / I), holds = G * M * LEAN * this.grip(b.x, b.z, b.y);
    if (j / M < (q.manned ? TAP_MANNED : TAP) && (this.press.get(q.id) ?? 0) < 0.95 * holds) return false; return this.loosen(q);
  }
  private loosen(q: Other): boolean {
    const s = this.city.sim!, v = s.vehicles, i = q.at, all = s.own.list; if (all.length >= MOST && !all.some((o) => o.id === q.id) && !all.some((o) => !o.driven && !o.loose && Math.hypot(o.x - q.b.x, o.z - q.b.z) > AWAY)) { q.may = false; return false; } // (another one would have to vanish in plain view)
    const o = s.takeover.loosen(q.id); if (!o) { q.may = false; return false; } q.gone = true; const d = DIMS[o.type]!, b = q.b, manned = !(o.flags & VFLAG.Empty), l = v.lights[i]!;
    o.x = b.x; o.z = b.z; o.pitch = v.pitch[i]!; o.rock = v.rock[i]!; o.roll = v.roll[i]!; if (manned) { o.flags |= v.flags[i]! & ~(VFLAG.Siren | VFLAG.Open | VFLAG.Leaves); o.lights = (l & ~LIGHT.Known) | LIGHT.Brake; }
    b.vx = o.vx; b.vz = o.vz; b.w = 0; b.im = 1 / o.mass; b.ii = 1 / o.turns; const front = d.length / 2 - d.overhang, rear = front - d.wheelbase, rise = Math.tan(o.pitch), r = Math.min(0.5, d.width * 0.27);
    const w: Slide = { o, b, manned, front, rear, yF: o.y + rise * front, yR: o.y + rise * rear, vF: 0, vR: 0, tilt: 0, rockV: 0, rollV: 0, grip: this.grip(o.x, o.z, o.y), still: 0, age: 0, discs: [], r, wet: 0, drag: 0, lean: 0, short: null }; b.slide = w; b.id = o.id; w.short = o.short; fit(w); w.wet = this.barred(w); this.slides.push(w); this.crowd(); return true;
  }

  // --- tyres, walls, people
  /** Four tyres that would rather stay where they are: along the car a little, across it a lot. */
  private tyres(l: Slide, h: number): void {
    const b = l.b, W = G / b.im * h * l.grip, v = Math.hypot(b.vx, b.vz), q = smooth(1.5, 6, v), soft = l.lean * (1 - smooth(CREEP, WALK, v)), firm = (k: number): number => k + (LEAN - k) * soft, along = firm(l.manned ? FOOT + (BRAKED - FOOT) * q : GEAR + (LOCKED - GEAR) * q), across = firm(ACROSS), base = l.front - l.rear;
    for (const [f, part] of [[l.front, -l.rear / base], [l.rear, l.front / base]] as const) this.holds.push({ b, f, ml: along * W * part, mt: across * W * part, kl: 1 / b.im, kt: 1 / (b.im + f * f * b.ii), pl: 0, pt: 0 });
  }
  private brake(q: Hold): void {
    // the axle lies f in front of the middle: its speed along the car and to the left of it
    const b = q.b, vl = -b.s * b.vx - b.c * b.vz, vt = -b.c * b.vx + b.s * b.vz + b.w * q.f; let l = q.pl - vl * q.kl * 0.5, t = q.pt - vt * q.kt; const over = Math.hypot(l / q.ml, t / q.mt); if (over > 1) { l /= over; t /= over; } const dl = l - q.pl, dt = t - q.pt; q.pl = l; q.pt = t;
    b.vx += (-b.s * dl - b.c * dt) * b.im; b.vz += (-b.c * dl + b.s * dt) * b.im; b.w += q.f * dt * b.ii;
  }
  /** Signs, bins and chairs give way to it as they do to the visitor's own car, before they would hold it like a wall. */
  private knock(l: Slide, h: number): void { const b = l.b, L = this.city.loose; if (!L || !b.im || Math.hypot(b.vx, b.vz) + Math.abs(b.w) < 0.3) return; L.strike(this.ram.of(b), b.x + b.s * b.cg, b.z + b.c * b.cg, b.y, b.yaw, b.hl, b.hw, l.o.type === VT.Cyclist ? 1.1 : ROOF[l.o.type] ?? 1.5, l.o.type === VT.Cyclist, false, h, this.ears, l.o.id); }
  private walls(l: Slide): void {
    const b = l.b, C = this.city.collider, D = l.discs, r = l.r + NEAR; b.walls.length = 0;
    for (let i = 0; i < D.length; i += 2) { const f = D[i]!, e = D[i + 1]!, x = b.x - b.s * f + b.c * e, z = b.z - b.c * f - b.s * e, [px, pz] = C.move(x, z, 0, 0, r, b.y + 0.26, b.y), dx = px - x, dz = pz - z, d = Math.hypot(dx, dz); if (d < 1e-4) continue; const nx = dx / d, nz = dz / d; b.walls.push(nx, nz); this.touch(b, WALL, x - nx * l.r, z - nz * l.r, -nx, -nz, RUB, NEAR - d); }
  }
  /** Nobody gets hurt: what slides towards somebody stops in time. */
  private spare(l: Slide): void {
    const F = this.folk, O = this.city.sim!.own, o = l.o, b = l.b; for (let i = 0; i < F.length; i += 5) {
      const x = F[i]! + F[i + 2]! * this.tau, z = F[i + 1]! + F[i + 3]! * this.tau; if (Math.abs(x - b.x) > 24 || Math.abs(z - b.z) > 24) continue; const d = O.apart(o, x, z); if (d < 0.02) continue; const nx = (x - O.X) / d, nz = (z - O.Z) / d, room = d - F[i + 4]! - KEEP, most = Math.sqrt(2 * MERCY * Math.max(0, room)); if (room > 12) continue; this.touch(b, WALL, O.X, O.Z, nx, nz, 0, 0, -most);
    }
  }

  // --- the pushes themselves
  private ready(t: Touch, h: number): void {
    const { a, b, nx, nz } = t, ax = t.x - a.x, az = t.z - a.z, bx = t.x - b.x, bz = t.z - b.z; t.an = az * nx - ax * nz; t.bn = b.im ? bz * nx - bx * nz : 0; t.at = -az * nz - ax * nx; t.bt = b.im ? -bz * nz - bx * nx : 0; t.kn = 1 / (a.im + t.an * t.an * a.ii + b.im + t.bn * t.bn * b.ii); t.kt = 1 / (a.im + t.at * t.at * a.ii + b.im + t.bt * t.bt * b.ii);
    t.hard = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz + a.w * t.an - (b.im ? b.w * t.bn : 0); if (t.goal === t.goal) return; t.goal = -Math.max(0, t.near) / h; if (t.hard > 1) t.goal = BOUNCE * t.hard;
  }
  /** n goes from a to b: a is pushed back, b on. */
  private push(t: Touch): void {
    const { a, b, nx, nz } = t; let j = ((a.vx - b.vx) * nx + (a.vz - b.vz) * nz + a.w * t.an - (b.im ? b.w * t.bn : 0) + t.goal) * t.kn; const n = Math.max(0, t.pn + j); j = n - t.pn; t.pn = n; if (j) this.give(t, nx * j, nz * j, t.an * j, t.bn * j); if (!t.rub) return;
    const tx = -nz, tz = nx, most = t.rub * t.pn; let k = ((a.vx - b.vx) * tx + (a.vz - b.vz) * tz + a.w * t.at - (b.im ? b.w * t.bt : 0)) * t.kt; const p = clamp(t.pt + k, -most, most); k = p - t.pt; t.pt = p; if (k) this.give(t, tx * k, tz * k, t.at * k, t.bt * k);
  }
  private give(t: Touch, x: number, z: number, wa: number, wb: number): void { const { a, b } = t; a.vx -= x * a.im; a.vz -= z * a.im; a.w -= wa * a.ii; if (b.im) { b.vx += x * b.im; b.vz += z * b.im; b.w += wb * b.ii; } }
  /** What a pair makes of it: a knock, an angry driver, or a push that is not enough yet. */
  private heard(p: Pair, me: Body | null, h: number): void {
    let j = 0, hard = 0; for (let i = p.first; i < p.last; i++) { const t = this.touches[i]!; j += t.pn; hard = Math.max(hard, t.hard); } const q = p.other, A = p.a.slide, B = p.b.slide; if (B && j > 0 && (p.a === me || A!.lean > 0.3)) B.lean = Math.min(1, B.lean + h * 7); else if (A && B && j > 0 && B.lean > 0.3) A.lean = Math.min(1, A.lean + h * 7);
    if (q) { const f = this.press.get(q.id) ?? 0; this.press.set(q.id, f + (j / h - f) * Math.min(1, h / 0.12)); this.pressed.add(q.id); if (hard > 0.7 && j > 0 && !q.told) { q.told = true; this.city.sim!.offend(q.id); } }
    if (hard > DENT && j > 0 && this.city.damage) this.dent(p, me, hard);
    if (hard > 0.7 && j > 0) this.bang(hard, clamp((Math.sqrt((j * hard) / 2) / 246) * (p.a === me ? 1 : 0.6), 0.1, 1)); // (1 = a car against a wall at 32 km/h)
  }

  // --- what is broken afterwards
  /** Metal takes what the speeds lose, by the true weights, and the softer of the two takes more of it. */
  private dent(p: Pair, me: Body | null, hard: number): void {
    const { a, b } = p, T = this.touches, f = T[p.first]!, g = T[p.last - 1]!, nx = f.nx, nz = f.nz, x = (f.x + g.x) / 2, z = (f.z + g.z) / 2, half = Math.max(0.22, Math.abs((g.x - f.x) * -nz + (g.z - f.z) * nx) / 2), own = a === me ? heft(bulk(a.type)) : 1;
    const arm = (z - a.z) * nx - (x - a.x) * nz, brm = (z - b.z) * nx - (x - b.x) * nz, k = (a.im + arm * arm * a.ii) * own + (b.im + brm * brm * b.ii), e = (0.5 * hard * hard * (1 - BOUNCE * BOUNCE)) / k / 1000, ka = firm(a, nx, nz), kb = firm(b, nx, nz), D = this.city.damage!;
    const ha = high(b, nx, nz), hb = high(a, nx, nz); D.hit({ id: a.id, type: a.type, x: a.x + a.s * a.cg0, z: a.z + a.c * a.cg0, yaw: a.yaw, px: x, pz: z, nx: -nx, nz: -nz, lo: -half, hi: half, e: (e * kb) / (ka + kb), v: hard, y: ha[0], h: ha[1] }); D.hit({ id: b.id, type: b.type, x: b.x + b.s * b.cg0, z: b.z + b.c * b.cg0, yaw: b.yaw, px: x, pz: z, nx, nz, lo: -half, hi: half, e: (e * ka) / (ka + kb), v: hard, y: hb[0], h: hb[1] });
  }
  /** What slides into a wall. */
  private scrape(): void {
    for (const t of this.touches) { if (t.b !== WALL || !t.rub || t.hard < DENT || t.pn <= 0) continue; const a = t.a, k = a.im + t.an * t.an * a.ii, [lo, hi] = extent(this.city.collider, t.x, t.z, -t.nx, -t.nz, a.y); this.city.damage!.hit({ id: a.id, type: a.type, x: a.x + a.s * a.cg0, z: a.z + a.c * a.cg0, yaw: a.yaw, px: t.x, pz: t.z, nx: -t.nx, nz: -t.nz, lo, hi, e: (0.5 * t.hard * t.hard) / k / 1000, v: t.hard, y: 0.9, h: 0.9 }); }
  }

  // --- moving on
  private turnTo(b: Body, yaw: number): void { b.yaw = yaw; b.s = Math.sin(yaw); b.c = Math.cos(yaw); }
  private go(l: Slide, h: number): void { const b = l.b, x = b.x, z = b.z, yaw = b.yaw; b.x += b.vx * h; b.z += b.vz * h; this.turnTo(b, yaw + b.w * h); if (b.vx || b.vz || b.w) { const n = this.barred(l); if (n > l.wet) { b.x = x; b.z = z; this.turnTo(b, yaw); b.vx = b.vz = b.w = 0; } else l.wet = n; } }
  /** How much of it is over water, the railway in its cut, or the end of the world. */
  private barred(l: Slide): number {
    const b = l.b, C = this.city.collider, D = l.discs; let n = 0; for (let i = 0; i < D.length; i += 2) { const f = D[i]!, e = D[i + 1]!, x = b.x - b.s * f + b.c * e, z = b.z - b.c * f - b.s * e, up = C.sky?.up(x, z, b.y), k = up ? K.Road : C.surface(x, z); if (k === K.Quay || k === K.Outer || k === K.Ballast || k === K.Retain || (!up && C.ground(x, z) < -1) || outside(x, z) > -9) n++; } return n;
  }
  /** Two that are inside each other: whoever ran into the other one goes back, unless there is a wall behind. */
  private part(p: Pair): void {
    const { a, b } = p, g = this.gap(a, b); if (g > -SLOP) return; const d = -g - SLOP / 2, nx = this.nx, nz = this.nz, held = (q: Body, f: number): boolean => { for (let i = 0; i < q.walls.length; i += 2) if ((q.walls[i]! * nx + q.walls[i + 1]! * nz) * f > 0.35) return true; return false; };
    let wa = held(a, 1) ? 0 : p.ca * (a.im ? 1 : 0) + 20 * a.im, wb = !b.im || held(b, -1) ? 0 : p.cb + 20 * b.im; if (wa + wb < 1e-9) { wa = a.im; wb = b.im; } const all = wa + wb; if (!all) return; const B = Math.min((d * wb) / all, LEAP - b.shift), A = a === this.me ? (wa ? Math.min(d - B, 0.25) : 0) : Math.min((d * wa) / all, LEAP - a.shift); b.shift += B; a.shift += A; /* (nobody sees the visitor's own car give way a little more in a crash, but others must not leap) */ a.x -= nx * A; a.z -= nz * A; b.x += nx * B; b.z += nz * B;
  }
  private out(l: Slide, h: number): void {
    const b = l.b, C = this.city.collider, D = l.discs, most = Math.hypot(b.vx, b.vz) * h * 1.2 + 0.02;
    for (let i = 0; i < D.length; i += 2) { const f = D[i]!, e = D[i + 1]!, x = b.x - b.s * f + b.c * e, z = b.z - b.c * f - b.s * e, [px, pz] = C.move(x, z, 0, 0, l.r, b.y + 0.26, b.y), dx = px - x, dz = pz - z, d = Math.hypot(dx, dz); if (d < SLOP) continue; const k = Math.min(1, most / d) * (1 - SLOP / 2 / d); b.x += dx * k; b.z += dz * k; }
  }
  /** On its wheels, and on its springs; and all that others see of it. */
  private stand(l: Slide, h: number): void {
    const o = l.o, b = l.b, C = this.city.collider, w = o.hw - 0.16, y = o.y, at = (f: number, r: number): number => { const g = C.level(b.x - b.s * f + b.c * r, b.z - b.c * f - b.s * r, y); return Math.abs(g - y) > 1.5 && g < y ? y : g; }, fl = at(l.front, -w), fr = at(l.front, w), rl = at(l.rear, -w), rr = at(l.rear, w), k = 2 * Math.PI * 4.2;
    l.vF += (((fl + fr) / 2 - l.yF) * k * k - l.vF * 1.5 * k) * h; l.yF += l.vF * h; l.vR += (((rl + rr) / 2 - l.yR) * k * k - l.vR * 1.5 * k) * h; l.yR += l.vR * h; o.pitch = Math.atan2(l.yF - l.yR, l.front - l.rear); o.y = b.y = l.yR - ((l.yF - l.yR) * l.rear) / (l.front - l.rear); l.tilt += (Math.atan2((fl + rl - fr - rr) / 2, 2 * w) - l.tilt) * Math.min(1, h * 14);
    const dx = (b.vx - o.vx) / h, dz = (b.vz - o.vz) / h, on = clamp(-b.s * dx - b.c * dz, -14, 14), left = clamp(-b.c * dx + b.s * dz, -14, 14), q = 2 * Math.PI * 1.5; l.rockV += ((0.0026 * on - o.rock) * q * q - l.rockV * 0.62 * q) * h; o.rock += l.rockV * h; if (Math.abs(o.rock) > 0.045) { o.rock = clamp(o.rock, -0.045, 0.045); l.rockV = 0; } l.rollV += ((0.0036 * left + l.tilt - o.roll) * q * q - l.rollV * 0.62 * q) * h; o.roll += l.rollV * h; if (Math.abs(o.roll) > 0.045) { o.roll = clamp(o.roll, -0.045, 0.045); l.rollV = 0; }
    const u = -b.s * b.vx - b.c * b.vz, v = -b.c * b.vx + b.s * b.vz; o.x = b.x; o.z = b.z; o.yaw = b.yaw - Math.round(b.yaw / (2 * Math.PI)) * 2 * Math.PI; o.vx = b.vx; o.vz = b.vz; o.spin = b.w; o.speed = u; if (l.manned) { o.dist += u * h; if (l.age > 0.5) o.lights |= LIGHT.Left | LIGHT.Right; } // hazard lights; the wheels of a parked car are locked
    l.drag = Math.hypot(l.manned ? u * 0.3 : u, v) + Math.abs(b.w) * 0.9;
  }
}
