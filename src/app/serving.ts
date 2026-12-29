/**
 * What hands do at the hot dog carts. The simulation says who is at which step (sim/stalls.ts); here follows from that, for every moment, where both palms are, how far
 * somebody leans over, and where tongs, bottle, card reader and hot dog are. The arms get there by themselves (world/arms.ts), the clips of the people stay as they are.
 */
import type { Geo } from '../core/geo.ts';
import { HATS, THINGS } from '../models/props/hotdog-cart.ts';
import { SMOKE } from '../render/fx/index.ts';
import { CURB_H } from '../shared/geo-ref.ts';
import { landAt } from '../shared/land.ts';
import { BITE, CHORE, FOOD, GIVE, GRILL, KITCHENS, MAKE, MEET, PAY, PUT, SAUCE, SAUCES, STEP, TONGS } from '../shared/stands.ts';
import type { Eateries } from '../sim/eateries.ts';
import { GUEST, type Guest, type Stall, type Stalls } from '../sim/stalls.ts';
import { PFLAG, WHO, type PedState } from '../sim/types.ts';
import type { Crowd } from '../world/crowd.ts';
import type { Objects } from '../world/objects.ts';
import { Galley } from './galley.ts';
import { Platter } from './platter.ts';

export type V3 = [number, number, number]; export type P3 = readonly [number, number, number];
/** How far away one still sees what hands do, and the sausages. */ const FAR = 48, FINE = 30;
/** Room for so many of each thing at once. */ const ROOM = (name: string): number => (name === 'sausage' ? 34 : name === 'dog' || name === 'paper' || name === 'line' ? 26 : name === 'bottle' ? 18 : 10);
const HATS_MAX = 20;
/** From 0 to 1 between a and b, gently. */ export const ease = (a: number, b: number, t: number): number => { const q = Math.max(0, Math.min(1, (t - a) / (b - a))); return q * q * (3 - 2 * q); };
/** Where a hand is at time t if it is at `keys` [time, x, y, z] one after the other; between two places that are far apart it rises a little. */
export function along(keys: readonly (readonly [number, P3])[], t: number, out: V3): V3 {
  let k = 0; while (k < keys.length - 1 && t >= keys[k + 1]![0]) k++; const [t0, a] = keys[k]!; if (k === keys.length - 1 || t <= t0) { out[0] = a[0]; out[1] = a[1]; out[2] = a[2]; return out; }
  const [t1, b] = keys[k + 1]!, u = ease(t0, t1, t), far = Math.hypot(b[0] - a[0], b[2] - a[2]); for (let c = 0; c < 3; c++) out[c] = a[c]! + (b[c]! - a[c]!) * u; out[1] += Math.min(0.07, far * 0.22) * 4 * u * (1 - u); return out;
}
export const shift = (p: P3, x: number, y: number, z: number): V3 => [p[0] + x, p[1] + y, p[2] + z];

// ---- places for hands at a cart, in its own measures (shared/stands.ts) ------------------------------------------------------------
/** Hands on the rim. */ const REST_L: P3 = [-0.25, 0.985, 0.34], REST_R: P3 = [0.24, 0.985, 0.34];
/** The tongs reach so far beyond the hand, and point this way down to the grill. */ const REACH = 0.222, DOWN = -0.62, SIN = Math.sin(DOWN), COS = Math.cos(DOWN);
/** Where the hand is when the tongs, turned by `yaw`, touch p. */ const tip = (p: P3, up = 0, yaw = 0): V3 => [p[0] + Math.sin(yaw) * COS * REACH, p[1] + up - SIN * REACH, p[2] + Math.cos(yaw) * COS * REACH];
/** Raw sausages come out of the cooler, behind the cart. */ const COOLER: P3 = [0.3, 0.82, 0.5];
/** The bottle upside down over a hot dog, whose sausage is at p. */ const over = (p: P3, t: number, span: number): V3 => [p[0] + span * Math.cos(t * 5.2), p[1] + 0.2 + 0.008 * Math.sin(t * 9), p[2] + 0.03];

/** What somebody's body does: where both palms should be (null: as the clip says), how far fingers close, how the hand is turned; and what is in them. */
export interface Act { l: V3 | null; r: V3 | null; closeL: number; closeR: number; twistL: number; twistR: number; bow: number }
interface Actor { slot: number; bow: number; /** Smoothed places of both palms in the space of the person, and since when they are asked for. */ p: [V3, V3]; v: [V3, V3]; on: [boolean, boolean]; tick: number }
/** Something to be drawn, relative to a stall or a person. */
export interface Slot { model: number; first: number; max: number; n: number }

export class Serving {
  readonly things = new Map<string, Slot>(); private readonly hats: Slot[]; private readonly was = new Map<number, Float32Array>(); private readonly actors = new Map<number, Actor>(); private tick = 0; private time = 0;
  readonly act: Act = { l: null, r: null, closeL: 0, closeR: 0, twistL: 0, twistR: 0, bow: 0 }; readonly A: V3 = [0, 0, 0]; readonly B: V3 = [0, 0, 0]; private readonly S: V3 = [0, 0, 0]; private readonly D: V3 = [0, 0, 0];
  /** Inside and in front of the food trucks. */ private readonly galley: Galley; /** The same for the well-known places to eat. */ private readonly platter: Platter; readonly add: (id: string, lods: Geo[], max: number, more?: object) => Slot;
  /** Registers everything that hands hold. Slots come from `reserve`, after all that stands still has been placed. */
  constructor(private readonly obj: Objects, private readonly stalls: () => Stalls | null, eateries: () => Eateries | null = () => null) {
    const o = { lodDist: [7], maxDist: FAR, shadow: 22 }, add = this.add = (id: string, lods: Geo[], max: number, more = {}): Slot => ({ model: obj.addModel(id, lods, { ...o, ...more }), first: 0, max, n: 0 });
    for (const name of Object.keys(THINGS)) this.things.set(name, add(`stand.${name}`, THINGS[name]!(), ROOM(name))); this.hats = HATS.map((f, k) => add(`stand.hat.${k}`, f(), HATS_MAX, { lodDist: [9], maxDist: 95, shadow: 50 })); this.galley = new Galley(this); this.platter = new Platter(this, eateries); for (const s of [...this.things.values(), ...this.hats]) s.first = obj.reserve(s.max);
  }

  // ------------------------------------------------------------------------------------------------ what hands do

  /** The vendor of stall q. Places are those of the cart. */
  private vendor(q: Stall, a: Act): void {
    const t = q.t, A = this.A, B = this.B; a.l = along([[0, REST_L]], 0, A); a.r = along([[0, REST_R]], 0, B); a.closeL = a.closeR = 0.25; a.twistL = 1.25; a.twistR = -1.25; a.bow = 0.05;
    const held = (g: number) => { a.closeR = g; a.twistR = -0.25; };
    if (q.step === STEP.Free) {
      if (q.chore === CHORE.Fold || q.chore === CHORE.Phone) { a.l = a.r = null; a.bow = 0; return; }
      if (q.chore === CHORE.Turn) {
        const back = q.due - TONGS.back, keys: [number, P3][] = [[0, REST_R], [TONGS.take * 0.8, shift(PUT.tongs, 0, 0.02, 0.05)]]; let at: number = TONGS.take; a.bow = 0.12;
        for (let k = 0; k < q.many; k++) { const s = GRILL[q.round[k]!]!; if (k < q.lay) { keys.push([at + 0.62, COOLER], [at + 0.8, COOLER], [at + 1.55, tip(s, 0.1)], [at + 1.88, tip(s, 0.012)], [at + 2.12, tip(s, 0.07)]); at += TONGS.lay; } else { keys.push([at + 0.42, tip(s, 0.03)], [at + 0.56, tip(s, 0.004)], [at + 0.84, shift(tip(s, 0.02), 0, 0, -0.012)], [at + 1.14, tip(s, 0.06)]); at += TONGS.turn; } }
        keys.push([back + 0.55, shift(PUT.tongs, 0, 0.02, 0.05)], [back + 0.72, shift(PUT.tongs, 0, 0.03, 0.05)], [q.due, REST_R]); along(keys, t, B); if (t > TONGS.take * 0.7 && t < back + 0.65) held(1.25);
      } else if (q.chore === CHORE.Wipe) { const w = ease(1, 1.6, t) * (1 - ease(q.due - 1.5, q.due - 0.9, t)), u = t * 3.1; along([[0, REST_R], [0.8, shift(PUT.cloth, 0, 0.025, 0.02)], [q.due - 0.8, shift(PUT.cloth, 0, 0.025, 0.02)], [q.due, REST_R]], t, B); B[0] += w * (0.05 + 0.17 * Math.sin(u)); B[2] += w * (0.12 + 0.07 * Math.sin(u * 0.37 + 1) + 0.03 * Math.cos(u)); if (t > 0.7 && t < q.due - 0.7) { a.closeR = 0.35; a.twistR = -1.45; } a.bow = 0.1 + 0.08 * w; }
      return;
    }
    if (q.step === STEP.Order) { a.bow = 0.09 * ease(0.2, 0.9, t) * (1 - ease(3.2, 4, t)) + 0.05 * Math.max(0, Math.sin((t - 2.7) * 7)) * ease(2.6, 2.8, t) * (1 - ease(3.5, 3.7, t)); return; } // leans over to listen, nods
    if (q.step === STEP.Pay) {
      if (q.cash) { along([[0, REST_R], [0.9, REST_R], [PAY.meet, shift(MEET, 0.05, 0.0, 0.06)], [PAY.meet + 0.4, shift(MEET, 0.05, 0.0, 0.06)], [3.1, shift(PUT.tin, 0.02, 0.07, 0.08)], [3.6, shift(PUT.tin, 0.02, 0.07, 0.08)], [4.5, REST_R]], t, B); if (t > 1.2 && t < 3.5) { a.closeR = t > PAY.meet && t < 3.3 ? 0.8 : 0.3; a.twistR = -0.5; } if (t > PAY.meet && t < 3.7) a.twistL = 1.25; }
      else { along([[0, REST_R], [0.75, shift(PUT.reader, 0.0, 0.035, 0.05)], [PAY.meet, shift(MEET, 0.06, -0.02, 0.07)], [PAY.back, shift(MEET, 0.06, -0.02, 0.07)], [4.05, shift(PUT.reader, 0.0, 0.035, 0.05)], [4.7, REST_R]], t, B); if (t > 0.6 && t < 4.15) { a.closeR = 0.6; a.twistR = -1.2 + 1.9 * ease(0.9, 1.5, t) * (1 - ease(3.4, 3.95, t)); } } return;
    }
    const hold = shift(PUT.make, 0, -0.03, 0);
    if (q.step === STEP.Make) {
      const s = GRILL[q.pick]!; a.bow = 0.14; along([[0, REST_L], [0.65, shift(PUT.buns, 0.02, 0.06, 0.05)], [0.82, shift(PUT.buns, 0.02, 0.03, 0.04)], [1.65, hold]], t, A); a.closeL = t > 0.7 ? 0.7 : 0.2; a.twistL = 1.25 - 1.95 * ease(0.85, 1.6, t);
      along([[0, REST_R], [0.35, REST_R], [1.05, shift(PUT.tongs, 0, 0.02, 0.05)], [1.2, shift(PUT.tongs, 0, 0.02, 0.05)], [2.05, tip(s, 0.03)], [2.25, tip(s, 0.004)], [2.4, tip(s, 0.004)], [2.8, tip(s, 0.13)], [3.5, tip(PUT.make, 0.1)], [3.85, tip(PUT.make, 0.022)], [4.0, tip(PUT.make, 0.022)], [4.35, tip(PUT.make, 0.12)], [4.95, shift(PUT.tongs, 0, 0.02, 0.05)], [5.6, REST_R]], t, B); if (t > 1.0 && t < 5.05) held(1.25); return;
    }
    along([[0, hold]], 0, A); a.closeL = 0.7; a.twistL = -0.7;
    if (q.step === STEP.Dress) { a.bow = 0.12; along([[0, REST_R], [0.6, shift(PUT.bottle, 0.015, 0.075, 0.035)], [0.75, shift(PUT.bottle, 0.015, 0.09, 0.035)], [1.25, over(PUT.make, 1.25, 0.055)]], t, B); if (t >= 1.25) { over(PUT.make, Math.min(t, 2.4), 0.055).forEach((v, c) => { B[c] = v; }); if (t > 2.4) along([[2.4, [B[0], B[1], B[2]]], [2.95, shift(PUT.bottle, 0.015, 0.09, 0.035)], [3.1, shift(PUT.bottle, 0.015, 0.075, 0.035)], [3.6, REST_R]], t, B); } if (t > 0.55 && t < 3.05) held(0.95); return; }
    // over the counter with it: wrapped once more, then held out until the other hand has it
    along([[0, hold], [0.35, shift(hold, 0, 0.03, 0.02)], [GIVE.meet, shift(MEET, 0.042, -0.03, 0.02)], [GIVE.let + 0.12, shift(MEET, 0.042, -0.03, 0.02)], [2.5, REST_L]], t, A); if (t > GIVE.let) { a.closeL = 0.7 - 0.45 * ease(GIVE.let, GIVE.let + 0.2, t); a.twistL = -0.7 + 1.95 * ease(1.8, 2.5, t); } a.closeR = 0.4; along([[0, REST_R], [0.22, shift(PUT.make, 0.085, 0.02, 0.03)], [0.45, shift(PUT.make, 0.085, 0.04, 0.03)], [0.95, REST_R]], t, B); if (t < 0.7) a.twistR = -0.6;
  }
  /** Whoever is being served: points, pays, takes it. False if both hands are free. */
  private buyer(q: Stall, a: Act, pocket: V3, chest: V3): void {
    const t = q.t, B = this.B; a.r = null; if (q.step === STEP.Order && t > 0.75 && t < 3.3) { a.r = along([[0.75, pocket], [1.45, [-0.08, 1.24, -0.47]], [2.5, [-0.1 + 0.05 * Math.sin(t * 5), 1.25, -0.47]], [3.3, pocket]], t, B); a.closeR = 0.55; a.twistR = -0.5; }
    else if (q.step === STEP.Pay) { if (q.cash) { a.r = along([[0, pocket], [0.7, pocket], [PAY.meet - 0.1, shift(MEET, -0.02, 0.012, -0.09)], [PAY.meet + 0.4, shift(MEET, -0.02, 0.012, -0.09)], [3.1, pocket]], t, B); if (t > 3.1) a.r = null; } else { a.r = along([[0, pocket], [0.75, pocket], [PAY.meet + 0.05, shift(MEET, 0.02, 0.05, -0.085)], [2.95, shift(MEET, 0.02, 0.045, -0.08)], [3.9, pocket]], t, B); if (t > 3.9) a.r = null; } a.closeR = 0.7; a.twistR = -0.9; }
    else if (q.step === STEP.Give && t > 0.45) { a.r = along([[0.45, pocket], [GIVE.meet + 0.05, shift(MEET, -0.045, -0.03, -0.02)], [GIVE.let, shift(MEET, -0.045, -0.03, -0.02)], [2.5, chest]], t, B); a.closeR = 0.1 + 0.6 * ease(GIVE.meet, GIVE.let, t); a.twistR = 0.75; }
  }

  // ------------------------------------------------------------------------------------------------ into the arms

  private actor(id: number, slot: number): Actor { let q = this.actors.get(id); if (!q) this.actors.set(id, (q = { slot, bow: 0, p: [[0, 0, 0], [0, 0, 0]], v: [[0, 0, 0], [0, 0, 0]], on: [false, false], tick: 0 })); if (q.tick < this.tick - 1) q.on[0] = q.on[1] = false; q.slot = slot; q.tick = this.tick; return q; }
  /** Leans as far as both palms need, and lets the arms know. `a.l` and `a.r` are in the space of the person. */
  reach(crowd: Crowd, id: number, slot: number, a: Act, dt: number): void {
    const H = crowd.hands, q = this.actor(id, slot), S = this.S, hip = H.hip(slot); let want = a.bow;
    for (const side of [0, 1] as const) {
      const to = side ? a.r : a.l; if (!to) { q.on[side] = false; continue; } const p = q.p[side], v = q.v[side], w = 13; // a hand has weight: it follows without a jerk
      if (!q.on[side]) { for (let c = 0; c < 3; c++) { p[c] = to[c]!; v[c] = 0; } q.on[side] = true; } else for (let c = 0; c < 3; c++) { const x = p[c]! - to[c]!, k = Math.min(dt, 0.05), m = v[c]! + w * x, e = Math.exp(-w * k); p[c] = to[c]! + (x + m * k) * e; v[c] = (v[c]! - w * m * k) * e; }
      const long = H.span(slot, side, S) * 0.965; for (; want < 0.62; want += 0.03) { const s = Math.sin(-want), c = Math.cos(want), y = c * (S[1] - hip) - s * S[2] + hip, z = s * (S[1] - hip) + c * S[2]; if ((p[0] - S[0]) ** 2 + (p[1] - y) ** 2 + (p[2] - z) ** 2 <= long * long) break; }
    }
    q.bow += (want - q.bow) * Math.min(1, 7 * dt); if (q.bow < 0.002) q.bow = 0; if (q.bow || a.l || a.r) H.bend(slot, q.bow); const s = Math.sin(-q.bow), c = Math.cos(q.bow);
    for (const side of [0, 1] as const) if (q.on[side]) { const p = q.p[side], y = p[1] - hip; H.ask(id, side, p[0], c * y + s * p[2] + hip, c * p[2] - s * y, side ? a.twistR : a.twistL, side ? a.closeR : a.closeL); }
  }
  /** From the measures of a cart to the space of somebody there. */
  own(q: Stall, s: PedState, i: number, size: number, floor: number, p: V3): V3 { const x = q.x + p[0] * q.c + p[2] * q.s - s.x[i]!, z = q.z - p[0] * q.s + p[2] * q.c - s.z[i]!, c = Math.cos(s.yaw[i]!), n = Math.sin(s.yaw[i]!), y = floor + p[1] - s.y[i]!; p[0] = (c * x - n * z) / size; p[1] = y / size; p[2] = (n * x + c * z) / size; return p; }
  at(s: PedState, id: number, i: number): number { if (i >= 0 && i < s.count && s.id[i] === id) return i; for (let k = 0; k < s.count; k++) if (s.id[k] === id) return k; return -1; }
  /** Before the crowd decides what everybody's arms do. */
  ready(s: PedState, crowd: Crowd, cam: { x: number; y: number; z: number }): void { crowd.hands.work = (_, dt) => this.plan(s, crowd, cam, dt); this.eye = cam; if (!this.told) { this.told = true; const g = crowd.gestures, asked = g.asks.ids; g.habits.taken = { has: (id: number) => asked.has(id) || this.actors.has(id) } as ReadonlySet<number>; } } /** (whoever has something in hand neither coughs into it nor scratches their head with it) */ private told = false; private eye: { x: number; y: number; z: number } = { x: 0, y: 0, z: 0 };
  /** Two veils over every grill nearby, in the rows of the smokers (render/fx/smoke.wgsl) from n on. */
  smoke(data: Float32Array, n: number): number {
    const L = this.stalls(); if (!L) return n; for (const q of L.list) { const d = Math.hypot(q.x - this.eye.x, q.z - this.eye.z); if (!q.out || d > 26) continue; if (q.van) { n = this.galley.steam(q, q.van, data, n, Math.min(1, (26 - d) / 8)); continue; } const floor = CURB_H + landAt(q.x, q.z), hot = q.step === STEP.Free && q.chore === CHORE.Turn ? 0.5 : 0.3;
      for (let k = 0; k < 2; k++) n = this.veil(data, n, this.world(q, [0.34 + 0.17 * k, 1.03, 0.1 - 0.12 * k], floor), (q.n * 0.37 + k * 0.53) % 1, hot, Math.min(1, (26 - d) / 8)); } return n;
  }
  /** One veil of smoke or steam that climbs from p; steam of a radiator (kind 3) stays behind where the source was, which moves with vx, vz. */
  veil(data: Float32Array, n: number, p: P3, seed: number, k: number, near: number, kind = 2, vx = 0, vz = 0): number {
    if (n >= SMOKE.max || k <= 0) return n; const R = SMOKE.row * 4, r = n * R; data.fill(0, r, r + R); data[r + 3] = data[r + 11] = -1; data[r + 6] = kind; data[r + 12] = seed; data[r + 13] = k; data[r + 14] = near; for (let j = SMOKE.head; j < SMOKE.row; j++) { const t = (j - SMOKE.head) * SMOKE.step; data[r + j * 4] = p[0] - vx * t; data[r + j * 4 + 1] = p[1]; data[r + j * 4 + 2] = p[2] - vz * t; } return n + 1;
  }
  /** Called by the arms in every frame, once everybody is where they are. */
  plan(s: PedState, crowd: Crowd, cam: { x: number; y: number; z: number }, dt: number): void {
    const L = this.stalls(), a = this.act; this.tick++; this.time += dt; this.platter.plan(s, crowd, cam, dt); if (!L) return; const near = (x: number, z: number) => Math.hypot(x - cam.x, z - cam.z) < FAR && cam.y < 40;
    for (const q of L.list) { if (!q.out || !near(q.x, q.z)) continue; if (q.van) { this.galley.crew(q, q.van, s, crowd, a, dt); continue; } const i = this.at(s, q.id, q.at); if (i < 0) continue; const floor = CURB_H + landAt(q.x, q.z), k = crowd.sizeOf(i); this.vendor(q, a); if (a.l) this.own(q, s, i, k, floor, a.l); if (a.r) this.own(q, s, i, k, floor, a.r); this.reach(crowd, q.id, i, a, dt); }
    for (const g of L.guests) {
      if (g.state === GUEST.Free && !g.food) continue; const q = L.list[g.stall]!, i = this.at(s, g.id, g.at); if (i < 0 || !near(s.x[i]!, s.z[i]!)) continue; const floor = CURB_H + landAt(q.x, q.z), k = crowd.sizeOf(i), tall = crowd.tall(i); a.l = a.r = null; a.closeL = a.closeR = 0.7; a.twistL = -0.75; a.twistR = 0.75; a.bow = 0;
      if (q.van && this.galley.guest(q, q.van, g, s, i, k, tall, a)) { /* at the window of a truck, or with its food */ }
      else if (g.state === GUEST.Front && g.there && !g.food) { const back = (p: V3): V3 => { const x = p[0] * k, z = p[2] * k, c = Math.cos(s.yaw[i]!), n = Math.sin(s.yaw[i]!), X = s.x[i]! + c * x + n * z - q.x, Z = s.z[i]! - n * x + c * z - q.z; return [X * q.c - Z * q.s, p[1] * k + s.y[i]! - floor, X * q.s + Z * q.c]; }; this.buyer(q, a, back([0.21, 0.52 * tall, -0.03]), back(this.chest(tall, 1))); if (a.r) this.own(q, s, i, k, floor, a.r); }
      else if (g.state === GUEST.Side && g.there) this.dress(q, g, s, i, k, floor, tall, a);
      else if (g.state === GUEST.Bin && g.there) { a.r = along([[0, this.chest(tall, 1)], [0.8, [0.12, 0.62 * tall, -0.44]], [1.2, [0.12, 0.6 * tall, -0.44]], [1.9, [0.2, 0.52 * tall, -0.03]]], g.t, this.B); if (g.t > 1.1) a.closeR = 0.1; }
      else if (g.food) this.carry(g, s, i, tall, a);
      if (a.l || a.r || this.actors.has(g.id)) this.reach(crowd, g.id, i, a, dt);
    }
  }
  /** In front of the belly, for the right hand or the left. */ chest(tall: number, side: 0 | 1): V3 { return [side ? 0.13 : -0.13, 0.645 * tall, -0.27]; }
  /** Which hand has the food: the left one as soon as the right one holds an umbrella. */ hand(s: PedState, i: number): 0 | 1 { return s.flags[i]! & PFLAG.Umbrella ? 0 : 1; }
  /** Walks or stands with it, and has a bite now and then. */
  private carry(g: Guest, s: PedState, i: number, tall: number, a: Act): void {
    const side = this.hand(s, i), p = this.chest(tall, side), to = side ? this.B : this.A, nap = g.food === FOOD.Napkin, up = !nap && (g.state === GUEST.Free || g.there) && g.t < BITE.long ? ease(0, 0.65, g.t) * (1 - ease(1.3, BITE.long, g.t)) : 0, sway = s.speed[i]! > 0.3 ? 0.012 * Math.sin(s.dist[i]! * 8.6) : 0.004 * Math.sin(this.time * 1.3 + g.id);
    const mouth = g.food === FOOD.Half ? -0.13 : -0.205; if (nap) { a.closeL = a.closeR = 1; a.twistL = a.twistR = 0; p[1] -= 0.13; p[2] += 0.12; p[0] *= 1.3; } to[0] = p[0] + ((side ? 0.022 : -0.022) - p[0]) * up; to[1] = p[1] + (tall - 0.235 - p[1]) * up + sway; to[2] = p[2] + (mouth - p[2]) * up; a.bow = 0.1 * up; if (side) a.r = to; else a.l = to;
  }
  /** At the shelf: the hot dog goes into the left hand, the right one takes a bottle, and back again. */
  private dress(q: Stall, g: Guest, s: PedState, i: number, k: number, floor: number, tall: number, a: Act): void {
    const t = g.t, A = this.A, B = this.B, b = SAUCES[g.id & 1]!, me = this.mid(q, s, i, k, floor, tall), own = (p: V3) => this.own(q, s, i, k, floor, p), chest = this.chest(tall, 1); a.l = along([[0, own([me[0], me[1] - 0.028, me[2]])]], 0, A); a.closeL = 0.7; a.bow = 0.08;
    along([[0, chest], [0.75, own(shift(me, 0.02, 0.01, 0))], [0.95, own(shift(me, 0.02, 0.01, 0))], [SAUCE.grab - 0.05, own(shift(b, 0, 0.075, -0.035))], [SAUCE.grab + 0.15, own(shift(b, 0, 0.09, -0.035))]], t, B); const hang = (u: number): V3 => { const p = over(me, u, 0); p[0] += 0.055 * Math.cos(u * 5.2); p[2] -= 0.06; return own(p); };
    if (t > SAUCE.grab + 0.15) { const w = Math.min(t, SAUCE.off), p = hang(w); along([[SAUCE.grab + 0.15, own(shift(b, 0, 0.09, -0.035))], [SAUCE.over, p]], t, B); if (t > SAUCE.off) along([[SAUCE.off, p], [SAUCE.back, own(shift(b, 0, 0.075, -0.035))], [SAUCE.back + 0.1, own(shift(b, 0, 0.075, -0.035))], [6.0, own(shift(me, 0.02, 0.01, 0))]], t, B); } a.r = B; a.closeR = t > 1 && t < SAUCE.grab - 0.1 ? 0.2 : 0.8; a.twistR = 0.75 - 0.85 * ease(0.9, 1.3, t) + 0.85 * ease(SAUCE.back + 0.2, 5.95, t);
  }
  /** Where a hot dog is held to put sauce on it, in the measures of the cart. */ private mid(q: Stall, s: PedState, i: number, k: number, floor: number, tall: number): V3 { const x = s.x[i]! - q.x, z = s.z[i]! - q.z; return [x * q.c - z * q.s + 0.03, 0.66 * tall * k + s.y[i]! - floor, x * q.s + z * q.c + 0.3]; }

  // ------------------------------------------------------------------------------------------------ things

  put(q: Slot, key: number, x: number, y: number, z: number, yaw: number, pitch: number, tint = 0xffffff, wide = 1, high = 1): void {
    if (q.n >= q.max) return; const f = this.obj.floats, u = this.obj.uints, o = (q.first + q.n++) * 16; let w = this.was.get(key); if (!w || Math.abs(w[0]! - x) + Math.abs(w[1]! - y) + Math.abs(w[2]! - z) > 0.6 || w[4]! < this.tick - 1) { w ??= new Float32Array(5); w[0] = x; w[1] = y; w[2] = z; w[3] = yaw; this.was.set(key, w); }
    f[o] = x; f[o + 1] = y; f[o + 2] = z; f[o + 3] = yaw; f[o + 4] = w[0]!; f[o + 5] = w[1]!; f[o + 6] = w[2]!; f[o + 7] = Math.abs(w[3]! - yaw) < 1 ? w[3]! : yaw; f[o + 8] = wide; f[o + 9] = high; f[o + 10] = pitch; f[o + 11] = 0; u[o + 12] = tint; u[o + 13] = 0; f[o + 14] = 0.5; f[o + 15] = 0; w[0] = x; w[1] = y; w[2] = z; w[3] = yaw; w[4] = this.tick;
  }
  /** Something at p in the measures of cart q. */
  private lay(name: string, q: Stall, key: number, floor: number, p: P3, yaw: number, pitch = 0, tint = 0xffffff): void { this.put(this.things.get(name)!, (q.id + key) * 64 + key, q.x + p[0] * q.c + p[2] * q.s, floor + p[1], q.z - p[0] * q.s + p[2] * q.c, q.yaw + yaw, pitch, tint); }
  /** Where a palm has got to in the world; false while that hand does as the clip says. */
  palm(s: PedState, crowd: Crowd, id: number, i: number, side: 0 | 1, out: V3): boolean {
    const H = crowd.hands, W = this.W; if (!H.palm(id, side, out, W)) return false; const b = this.actors.get(id)?.bow ?? 0, hip = H.hip(i), k = crowd.sizeOf(i), sn = Math.sin(-b), cs = Math.cos(b), y = out[1] - hip, Y = cs * y - sn * out[2] + hip, Z = sn * y + cs * out[2], c = Math.cos(s.yaw[i]!), n = Math.sin(s.yaw[i]!), X = out[0]; out[0] = s.x[i]! + (c * X + n * Z) * k; out[1] = s.y[i]! + Y * k; out[2] = s.z[i]! + (c * Z - n * X) * k; const u = cs * W[1] - sn * W[2], v = sn * W[1] + cs * W[2], w = W[0]; W[0] = c * w + n * v; W[1] = u; W[2] = c * v - n * w; return true;
  }
  /** Which way the forearm points, set by `palm`. */ readonly W: V3 = [0, 0, 0];
  /** A hot dog lies across an open palm: its middle and its yaw, the end for the mouth forward (+Z); moved along itself by `slide`. After `palm`. */
  across(T: V3, side: 0 | 1, slide: number): [number, number, number, number] { const W = this.W, yaw = Math.atan2(-W[0], -W[2]) + (side ? -1 : 1) * (Math.PI / 2); return [T[0] + Math.sin(yaw) * slide, T[1] + 0.028, T[2] + Math.cos(yaw) * slide, yaw]; }
  /** The same in the measures of the cart. */ private inHand(q: Stall, s: PedState, crowd: Crowd, id: number, i: number, side: 0 | 1, floor: number, out: V3): boolean { if (!this.palm(s, crowd, id, i, side, out)) return false; const x = out[0] - q.x, z = out[2] - q.z; out[0] = x * q.c - z * q.s; out[1] -= floor; out[2] = x * q.s + z * q.c; return true; }
  /** A hot dog with what belongs to it. */
  dog(key: number, x: number, y: number, z: number, yaw: number, pitch: number, food: number, sauce: number, wrap: boolean): void {
    const T = this.things; if (food === FOOD.Napkin) { this.put(T.get('crumple')!, key, x, y, z, yaw, pitch); return; } this.put(T.get(food === FOOD.Half ? 'half' : 'dog')!, key, x, y, z, yaw, pitch, BROWN); if (sauce && food === FOOD.Dog) this.put(T.get('line')!, key + 1, x, y, z, yaw, pitch, sauce === 2 ? MUSTARD : KETCHUP); if (wrap) this.put(T.get('paper')!, key + 2, x, y, z, yaw, pitch);
  }
  /** Everything at one cart that is not part of its model. */
  private cart(q: Stall, s: PedState, crowd: Crowd, d: number): void {
    const floor = CURB_H + landAt(q.x, q.z), i = this.at(s, q.id, q.at), t = q.t, B = this.B, step = q.step, free = step === STEP.Free, right = i >= 0 && this.inHand(q, s, crowd, q.id, i, 1, floor, B), PL: V3 = [0, 0, 0], left = i >= 0 && this.palm(s, crowd, q.id, i, 0, PL);
    if (d < FINE) for (let k = 0; k < GRILL.length; k++) if (!q.gone[k]) this.lay('sausage', q, k, floor, GRILL[k]!, 0.05 * Math.sin(k * 7), q.roll[k]!, shade(q.done[k]!));
    // the tongs, and what they hold
    const back = q.due - TONGS.back, turn = free && q.chore === CHORE.Turn, grip = right && ((turn && t > TONGS.take * 0.8 && t < back + 0.6) || (step === STEP.Make && t > 1.1 && t < 4.98)); if (!grip) this.lay('tongs', q, 8, floor, [PUT.tongs[0], PUT.tongs[1], PUT.tongs[2]], 0);
    else {
      const low = turn ? ease(TONGS.take * 0.8, TONGS.take * 0.8 + 0.4, t) * (1 - ease(back + 0.1, back + 0.5, t)) : ease(1.2, 1.7, t) * (1 - ease(4.4, 4.9, t)); let shut = step === STEP.Make && t > 2.3 && t < MAKE.drop, raw = false;
      if (turn) { const lay = q.lay * TONGS.lay, u = t - TONGS.take; if (u > 0 && u < lay) { const v = u % TONGS.lay; shut = raw = v > 0.72 && v < 0.82 * TONGS.lay; } else if (u >= lay) { const v = (u - lay) % TONGS.turn; shut = v > 0.52 && v < 0.95; } }
      const pitch = DOWN * low, H: V3 = [B[0], B[1], B[2]]; this.lay(shut ? 'tongsShut' : 'tongs', q, 8, floor, H, 0, pitch); if (raw || (step === STEP.Make && shut && q.gone[q.pick])) this.lay('sausage', q, 9, floor, [H[0], H[1] + Math.sin(pitch) * REACH, H[2] - Math.cos(pitch) * REACH], 0, 1.3, raw ? shade(0) : shade(q.done[q.pick]!));
    }
    // bun, hot dog
    if (left && ((step === STEP.Make && t > 0.75) || step === STEP.Dress || (step === STEP.Give && t < GIVE.let))) { const w = this.across(PL, 0, step === STEP.Give ? -0.042 * ease(0.3, 1, t) : 0), done = step !== STEP.Make || t > MAKE.drop, key = (q.id + 10) * 64; if (!done) { this.put(this.things.get('bun')!, key, w[0], w[1], w[2], w[3], 0); if (t > 1.5) this.put(this.things.get('paper')!, key + 2, w[0], w[1], w[2], w[3], 0); } else this.dog(key, w[0], w[1], w[2], w[3], 0, FOOD.Dog, (step === STEP.Dress && t > 1.9) || (step === STEP.Give && q.dress) ? 2 : 0, true); }
    // bottles
    const pour = right && step === STEP.Dress && t > 0.68 && t < 3.02; if (pour) this.lay('bottle', q, 11, floor, [B[0], B[1], B[2]], 0, -2.75 * ease(0.8, 1.25, t) * (1 - ease(2.45, 2.85, t)), MUSTARD); else this.lay('bottle', q, 11, floor, [PUT.bottle[0], PUT.bottle[1] + 0.07, PUT.bottle[2]], 0, 0, MUSTARD);
    const at = q.side >= 0 ? this.stalls()!.guests[q.side]! : null, j = at?.there ? this.at(s, at.id, at.at) : -1; for (let k = 0; k < 2; k++) { const own = j >= 0 && (at!.id & 1) === k && at!.t > SAUCE.grab && at!.t < SAUCE.back + 0.05 && this.inHand(q, s, crowd, at!.id, j, 1, floor, this.D); if (own) this.lay('bottle', q, 12 + k, floor, [this.D[0], this.D[1], this.D[2]], 0, 2.75 * ease(SAUCE.grab + 0.2, SAUCE.over, at!.t) * (1 - ease(SAUCE.off, SAUCE.off + 0.55, at!.t)), k ? MUSTARD : KETCHUP); else this.lay('bottle', q, 12 + k, floor, [SAUCES[k]![0], SAUCES[k]![1] + 0.07, SAUCES[k]![2]], 0, 0, k ? MUSTARD : KETCHUP); }
    // money and cards
    const buyer = q.front >= 0 ? this.stalls()!.guests[q.front]! : null, b = buyer?.there ? this.at(s, buyer.id, buyer.at) : -1, paying = step === STEP.Pay; if (paying && !q.cash && right && t > 0.72 && t < 4.08) { const out = ease(0.85, 1.6, t) * (1 - ease(3.45, 3.95, t)); this.lay('reader', q, 14, floor, [B[0], B[1] + 0.012 + 0.014 * out, B[2] - 0.02], Math.PI * out, 0.3 * out); } else this.lay('reader', q, 14, floor, [PUT.reader[0], PUT.reader[1] + 0.008, PUT.reader[2]], 0);
    if (paying && b >= 0 && t > 0.6 && t < (q.cash ? PAY.meet + 0.3 : 3.6) && this.inHand(q, s, crowd, buyer!.id, b, 1, floor, this.D)) this.lay(q.cash ? 'note' : 'card', q, 15, floor, [this.D[0], this.D[1] + 0.005, this.D[2] + (q.cash ? 0.03 : 0.055)], Math.PI, q.cash ? 0.1 : -0.1, q.cash ? NOTES[buyer!.id % NOTES.length] : CARDS[buyer!.id % CARDS.length]); else if (paying && q.cash && right && t >= PAY.meet + 0.3 && t < 3.35) this.lay('note', q, 15, floor, [B[0], B[1] + 0.01, B[2] - 0.03], 0.2, -0.1, NOTES[(buyer?.id ?? 0) % NOTES.length]);
    const wipe = free && q.chore === CHORE.Wipe && right && t > 0.75 && t < q.due - 0.75; this.lay('rag', q, 16, floor, wipe ? [B[0], Math.max(PUT.cloth[1], B[1] - 0.02), B[2] - 0.03] : PUT.cloth, wipe ? 0.5 * Math.sin(t * 3) : 0.3, 0, q.n % 2 ? 0xe0ceb4 : 0xd8d8d2);
  }
  private world(q: Stall, p: P3, floor: number): V3 { return [q.x + p[0] * q.c + p[2] * q.s, floor + p[1], q.z - p[0] * q.s + p[2] * q.c]; }
  /** What customers hold. */
  private food(g: Guest, q: Stall, s: PedState, crowd: Crowd): void {
    const i = this.at(s, g.id, g.at), A = this.A; if (i < 0) return; const serving = g.state === GUEST.Front && !g.food && q.step === STEP.Give && q.t >= GIVE.let, dress = g.state === GUEST.Side && g.there && g.t > 0.8 && g.t < 6.05; if (!g.food && !serving) return; const side = dress ? 0 : this.hand(s, i); if (!this.palm(s, crowd, g.id, i, side, A)) return;
    if (g.food === FOOD.Napkin) { this.dog(g.id * 64 + 40, A[0], A[1], A[2], s.yaw[i]!, 0, g.food, 0, false); return; } const w = this.across(A, side, serving ? 0.045 * (1 - ease(GIVE.let + 0.1, 2.3, q.t)) : 0), sauced = serving ? (q.dress ? 2 : 0) : g.sauce || (g.state === GUEST.Side && g.t < 3.2 ? 0 : g.state === GUEST.Side || g.bites ? 1 + (g.id & 1) : 0);
    this.dog(g.id * 64 + 40, w[0], w[1], w[2], w[3], 0, serving ? FOOD.Dog : g.food, sauced, true);
  }
  private hat(s: PedState, crowd: Crowd, i: number, winter: boolean): void {
    const at = this.A, look = this.D, id = s.id[i]!, fit = crowd.hatFit(i); if (!fit || crowd.tagsOf(i).some((t) => t === 'cap' || t === 'beanie' || t === 'hijab' || t === 'sikh') || !crowd.grip(i, 'helmet', at, look)) return; const b = this.actors.get(id)?.bow ?? 0, yaw = s.yaw[i]!, c = Math.cos(yaw), n = Math.sin(yaw), k = crowd.sizeOf(i), hip = crowd.hands.hip(i) * k, sn = Math.sin(-b), cs = Math.cos(b);
    const turn = (p: V3, h: number) => { const x = c * p[0] - n * p[2], z = n * p[0] + c * p[2], y = p[1] - h, Y = cs * y - sn * z + h, Z = sn * y + cs * z; p[0] = c * x + n * Z; p[1] = Y; p[2] = c * Z - n * x; }; at[0] -= s.x[i]!; at[1] -= s.y[i]!; at[2] -= s.z[i]!; turn(at, hip); turn(look, 0);
    const kind = winter ? 2 : (id * 7) % 5 < 3 ? 0 : 1; this.put(this.hats[kind]!, id * 64 + 60, s.x[i]! + at[0], s.y[i]! + at[1], s.z[i]! + at[2], Math.atan2(-look[0], -look[2]), Math.asin(Math.max(-1, Math.min(1, look[1]))), CLOTHS[(id * 5) % CLOTHS.length], fit[0], fit[1]);
  }
  /** Tells the rain which umbrella or awning is the nearest: nothing falls below it. */ dry: (() => readonly [Float32Array, Float32Array]) | null = null;
  private roof(L: Stalls | null, cam: { x: number; z: number }): void {
    if (!this.dry) return; const [a, b] = this.dry(); let at: Stall | null = null, far = 24; for (const q of L?.list ?? []) { const d = Math.hypot(q.x - cam.x, q.z - cam.z); if (q.out && d < far) { far = d; at = q; } } if (!at) { b[0] = 0; return; } const { x, z, c, s } = at;
    const put = (u: number, v: number, wide: number, deep: number, high: number, round: number) => { a[0] = x + u * c + v * s; a[1] = z - u * s + v * c; a[2] = c; a[3] = s; b[0] = wide; b[1] = deep; b[2] = high; b[3] = round; }; if (at.van) { const w = KITCHENS[at.van.kind].win, h = at.van.half; put((w[0] + w[1]) / 2, -0.45, (w[1] - w[0]) / 2 + 0.35, h + 0.45, 2.75, 0); } else put(0.1, -0.06, 1.12, 1.12, CURB_H + landAt(at.x, at.z) + 2.3, 1);
  }
  /** Puts everything where the hands are now. After the crowd has been updated. */
  update(s: PedState, crowd: Crowd, cam: { x: number; y: number; z: number }, cold: boolean): void {
    const L = this.stalls(); this.roof(L, cam); for (const q of this.things.values()) q.n = 0; for (const q of this.hats) q.n = 0;
    if (L) { for (const q of L.list) { const d = Math.hypot(q.x - cam.x, q.z - cam.z); if (q.out && d < FAR && cam.y < 40) { if (q.van) this.galley.show(q, q.van, s, crowd, d, L.guests); else this.cart(q, s, crowd, d); } } for (const g of L.guests) if (g.state !== GUEST.Free || g.food) { const q = L.list[g.stall]!; if (!q.van || !this.galley.food(g, q, q.van, s, crowd)) this.food(g, q, s, crowd); } for (let i = 0; i < s.count; i++) if (s.who[i]! >= WHO.Vendor && s.who[i] !== WHO.Clerk && Math.hypot(s.x[i]! - cam.x, s.z[i]! - cam.z) < 95) this.hat(s, crowd, i, cold); }
    this.platter.update(s, crowd, cam);
    for (const q of this.things.values()) this.obj.setDynamic(q.model, q.first, q.n); for (const q of this.hats) this.obj.setDynamic(q.model, q.first, q.n);
    if (this.tick % 256 === 0) // (forgets who is gone)
      { for (const [k, w] of this.was) if (w[4]! < this.tick - 120) this.was.delete(k); for (const [k, q] of this.actors) if (q.tick < this.tick - 120) this.actors.delete(k); }
  }
}
/** Colours as sRGB, 0xBBGGRR. */ const BROWN = 0x122c80, KETCHUP = 0x1414b4, MUSTARD = 0x12a6ee, CARDS = [0x6a3a1a, 0x2a2624, 0xc8c4bc, 0x3a7a2a, 0x2828a0], NOTES = [0x9a6a30, 0x4a9a3c, 0x3c3cb4, 0xa84a78], CLOTHS = [0x2a2624, 0x7a3a22, 0x2a2aa0, 0xd8d8d4, 0x3a5a26, 0x5a5650];
/** A sausage from raw to well done. */
const shade = (k: number): number => { const m = (a: number, b: number) => Math.round(a + (b - a) * Math.min(1, k * 1.1)); return m(0xbe, 0x62) | (m(0x56, 0x22) << 8) | (m(0x40, 0x0e) << 16); };
