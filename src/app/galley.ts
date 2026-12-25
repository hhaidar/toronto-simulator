/**
 * What hands do in the food trucks and at their windows, in the measures of the truck (shared/stands.ts, sim/vans.ts): taking orders and money, fetching a tray and handing it
 * out; behind that the cook with turner, frying basket, knife and tongs; outside those who eat with a fork from a tray, from a roll in foil or a cone.
 */
import { BROAD, TRAY_OF, TRUCK_THINGS } from '../models/props/truck-things.ts';
import { AT, BITE, CHORE, FETCH, FOOD, GIVE, PASS_T, PAY, STEP, TASK, WORKTOP } from '../shared/stands.ts';
import { GUEST, type Guest, type Stall } from '../sim/stalls.ts';
import type { Van } from '../sim/vans.ts';
import type { PedState } from '../sim/types.ts';
import type { Crowd } from '../world/crowd.ts';
import { along, ease, shift, type Act, type P3, type Serving, type V3 } from './serving.ts';

/** Top of the counter at the window. */ const TOP = 1.3;
/** Room for so many of each at once. */ const ROOM = (id: string): number => (BROAD.has(id) ? 20 : id === 'fork' || id === 'trayEmpty' ? 24 : 6);
type Keys = readonly (readonly [number, P3])[];

export class Galley {
  private readonly L: V3 = [0, 0, 0]; private readonly R: V3 = [0, 0, 0]; private readonly P: V3 = [0, 0, 0];
  constructor(private readonly by: Serving) { for (const id of Object.keys(TRUCK_THINGS)) by.things.set(id, by.add(`meal.${id}`, TRUCK_THINGS[id]!(), ROOM(id))); }

  // ---- places at the window ---------------------------------------------------------------------------------------------------------
  /** Where the hands of both sides meet: to order and pay, and to get the food. */ private meet(v: Van, pick: boolean): V3 { return [v.m + (pick ? 0.37 : -0.3), 1.5, -v.half - 0.12]; }
  private pass(v: Van): V3 { return [v.m + AT.pass, TOP, -v.half + 0.25]; }
  private reader(v: Van): V3 { return [v.m - 0.46, TOP + 0.014, -v.half + 0.27]; }
  /** How the food is carried: a tray and a hot dog lie on an open hand, the rest stands in the fist. */ private flat(v: Van): boolean { return v.food === FOOD.Tray || v.food === FOOD.Dog; }

  /** Whoever serves. */
  private server(q: Stall, v: Van, a: Act): void {
    const t = q.t, D = -v.half, x = v.sx, restL: P3 = [x - 0.23, TOP + 0.022, D + 0.3], restR: P3 = [x + 0.23, TOP + 0.022, D + 0.3], s = q.step; a.l = along([[0, restL]], 0, this.L); a.r = along([[0, restR]], 0, this.R); a.closeL = a.closeR = 0.25; a.twistL = 1.25; a.twistR = -1.25; a.bow = 0.06;
    if (s === STEP.Free) {
      if (q.chore === CHORE.Fold || q.chore === CHORE.Phone) { a.l = a.r = null; a.bow = 0; return; }
      if (q.chore === CHORE.Wipe) { const w = ease(0.8, 1.4, t) * (1 - ease(q.due - 1, q.due - 0.4, t)), u = t * 3; a.r[0] = x + 0.2 + w * (-0.05 + 0.2 * Math.sin(u)); a.r[1] = TOP + 0.022; a.r[2] = D + 0.3 + w * (-0.06 + 0.07 * Math.sin(u * 0.41 + 1)); a.closeR = 0.35; a.twistR = -1.45; a.bow = 0.1 + 0.08 * w; }
      else if (q.chore === CHORE.Turn) { const w = ease(0.2, 0.9, t) * (1 - ease(q.due - 0.9, q.due - 0.2, t)), u = t * 2.3; a.bow = 0.14; a.l[0] += w * (0.13 + 0.03 * Math.sin(u)); a.l[1] += w * 0.05; a.r[0] -= w * (0.1 + 0.05 * Math.sin(u * 1.3)); a.r[1] += w * (0.06 + 0.035 * Math.abs(Math.sin(u))); a.r[2] -= w * 0.03 * Math.sin(u * 0.7); a.twistL = 0.4; a.twistR = -0.6; a.closeL = a.closeR = 0.55; } // puts napkins and forks together
      return;
    }
    const M = this.meet(v, s !== STEP.Order && s !== STEP.Pay);
    if (s === STEP.Order) { a.bow = 0.06 + 0.14 * ease(0.2, 0.9, t) * (1 - ease(3.4, 4.2, t)) + 0.05 * Math.max(0, Math.sin((t - 2.7) * 7)) * ease(2.6, 2.8, t) * (1 - ease(3.5, 3.7, t)); return; }
    if (s === STEP.Pay) {
      const r = this.reader(v); if (q.cash) { along([[0, restL], [0.9, restL], [PAY.meet, shift(M, -0.02, 0, 0.07)], [PAY.meet + 0.4, shift(M, -0.02, 0, 0.07)], [3.1, [x - 0.2, TOP + 0.02, D + 0.4]], [3.7, [x - 0.2, TOP + 0.02, D + 0.4]], [4.5, restL]], t, a.l); if (t > 1.2 && t < 3.5) { a.closeL = t > PAY.meet ? 0.8 : 0.3; a.twistL = 0.5; } }
      else { along([[0, restL], [0.7, shift(r, 0, 0.03, 0.03)], [PAY.meet, shift(M, -0.02, -0.02, 0.07)], [PAY.back, shift(M, -0.02, -0.02, 0.07)], [4.05, shift(r, 0, 0.03, 0.03)], [4.7, restL]], t, a.l); if (t > 0.6 && t < 4.15) { a.closeL = 0.6; a.twistL = 1.2 - 1.9 * ease(0.9, 1.5, t) * (1 - ease(3.4, 3.95, t)); } } return;
    }
    // fetches it from the counter (ice cream: from the machine), and out through the window
    const flat = this.flat(v), held: P3 = [v.m + 0.33, TOP + 0.13, D + 0.3], low = flat ? -0.03 : 0;
    if (s === STEP.Make) {
      if (v.food === FOOD.Cone) { const m: P3 = [v.gear[0]!.x, WORKTOP + 0.09, v.half - 0.63]; a.l = null; along([[0, restR], [0.9, m], [4.1, m], [4.6, shift(held, 0, 0.05, 0.15)], [FETCH.cone, held]], t, a.r); a.closeR = 0.75; a.twistR = 0; a.bow = 0.08; return; }
      const p = this.pass(v); along([[0, restL], [0.75, shift(p, -0.04, 0.02, 0.02)], [FETCH.take, shift(p, -0.04, 0.02, 0.02)], [FETCH.ready, shift(held, -0.04, low, 0.02)]], t, a.l); a.closeL = t > FETCH.take - 0.15 ? (flat ? 0.6 : 0.52) : 0.1; a.twistL = flat ? -0.7 : 0; if (t > 0.3 && t < 1.8) { along([[0.3, restR], [0.85, shift(p, 0.12, 0.03, 0.03)], [1.15, shift(p, 0.12, 0.05, 0.03)], [1.8, restR]], t, a.r); a.twistR = -0.5; } a.bow = 0.14; return;
    }
    const cone = v.food === FOOD.Cone, hand = cone ? a.r : a.l, out = shift(M, flat ? -0.045 : 0, flat ? low : -0.035, 0.03); along([[0, shift(held, cone ? 0 : -0.04, low, 0.02)], [GIVE.meet, out], [GIVE.let + 0.12, out], [2.5, cone ? restR : restL]], t, hand); const c = t > GIVE.let ? 0.25 : flat ? 0.65 : 0.54, w = ease(1.8, 2.5, t), tw = flat ? -0.7 : 0; if (cone) { a.closeR = c; a.twistR = -1.25 * w; } else { a.closeL = c; a.twistL = tw + (1.25 - tw) * w; }
  }
  /** The cook. Facing the back wall the right hand is towards −X. */
  private chef(v: Van, a: Act): void {
    const x = v.cx, t = v.ct, wall = v.half, top = WORKTOP, u = t % 3.4; a.closeL = 0.3; a.closeR = 0.9; a.twistL = 1.1; a.twistR = -0.3; a.bow = 0.1; const L = this.L, R = this.R; a.l = along([[0, [x + 0.25, top + 0.03, wall - 0.6]]], 0, L); a.r = R;
    if (v.task === TASK.Pass) {
      const p = this.pass(v), on = ease(0.2, 0.8, t), back = ease(PASS_T.down + 0.1, PASS_T.down + 0.6, t), z = v.cz; if (t < 0.55 || t > PASS_T.down + 0.75) { a.l = a.r = null; return; } // (turning round: the arms as the clip has them)
      const w = v.food === FOOD.Tray ? 0.095 : 0.05, near: P3 = [x - 0.05, TOP + 0.13, z - 0.36], T: V3 = [0, 0, 0]; along([[0.4, near], [PASS_T.down - 0.75, near], [PASS_T.down - 0.1, shift(p, 0, 0.03, 0)], [PASS_T.down + 0.1, shift(p, 0, 0.03, 0)], [PASS_T.down + 0.7, near]], t, T); for (const s of [-1, 1]) { const h = s < 0 ? L : R; h[0] = T[0] + s * (w + 0.05 * back); h[1] = T[1] + 0.01; h[2] = T[2] + 0.02; } a.twistL = 0.1; a.twistR = -0.1; a.closeL = a.closeR = 0.45 * on * (1 - back); a.bow = 0.12; return;
    }
    const g = v.gear[v.station]!;
    if (g.gear === 'fryer') { const h = this.basket(v), shake = t > 1 ? ease(0.9, 1.4, t % 5.5) * (1 - ease(3.4, 4, t % 5.5)) : 0, q = t % 5.5; R[0] = h[0] + shake * 0.028 * Math.sin(q * 21) * ease(1.5, 1.8, q) * (1 - ease(2.9, 3.2, q)); R[1] = h[1] + 0.17 * shake; R[2] = h[2] - 0.02 * shake; a.closeR = 1; a.twistR = -1.2; a.bow = 0.08; return; }
    if (g.gear === 'spit') { const down = ease(0.4, 2.4, u) * (1 - ease(2.6, 3.3, u)); R[0] = g.x - 0.2 + 0.05 * Math.sin(t * 9) * (down > 0.02 && down < 0.98 ? 1 : 0); R[1] = top + 0.56 - 0.34 * down; R[2] = wall - 0.52; a.twistR = 0.2; L[0] = g.x + 0.06; L[1] = top + 0.09; L[2] = wall - 0.52; a.twistL = -0.7; a.closeL = 0.6; return; }
    const tall = g.gear === 'steamer' ? 0.46 : g.gear === 'smoker' ? 0.32 : 0, far = wall - 0.6, k = t % 6.8 > 3.4 ? 0.13 : -0.13; // turner under it, up, round, down; and a scrape over the plate
    along([[0, [g.x + k * 0.4, top + 0.13 + tall, far - 0.02]], [0.5, [g.x + k, top + 0.1 + tall, far]], [0.95, [g.x + k, top + 0.1 + tall, far + 0.1]], [1.35, [g.x + k, top + 0.21 + tall, far + 0.05]], [1.75, [g.x + k * 0.8, top + 0.12 + tall, far + 0.06]], [2.2, [g.x - k * 0.5, top + 0.1 + tall, far + 0.11]], [2.7, [g.x - k * 0.5, top + 0.1 + tall, far - 0.01]], [3.05, [g.x - k * 0.3, top + 0.1 + tall, far + 0.09]], [3.4, [g.x - k * 0.4, top + 0.13 + tall, far - 0.02]]], u, R); a.twistR = -0.5 + (tall ? 0 : 1.9 * ease(1.2, 1.45, u) * (1 - ease(1.6, 1.9, u)));
    if (tall) { L[0] = g.x + 0.2; L[1] = top + tall * 0.55; L[2] = far; a.twistL = -0.4; }
  }
  /** The end of the handle of the basket that is being used. */ private basket(v: Van): V3 { const g = v.gear.find((q) => q.gear === 'fryer')!; return [g.x + g.w * 0.21, WORKTOP + 0.265, v.half - 0.62]; }

  crew(q: Stall, v: Van, s: PedState, crowd: Crowd, a: Act, dt: number): void {
    const B = this.by; let i = B.at(s, q.id, q.at); if (i >= 0) { const k = crowd.sizeOf(i); this.server(q, v, a); if (a.l) B.own(q, s, i, k, 0, a.l); if (a.r) B.own(q, s, i, k, 0, a.r); B.reach(crowd, q.id, i, a, dt); }
    i = B.at(s, v.cook, v.at); if (v.at >= 0 && i >= 0) { const k = crowd.sizeOf(i); this.chef(v, a); if (a.l) B.own(q, s, i, k, 0, a.l); if (a.r) B.own(q, s, i, k, 0, a.r); B.reach(crowd, v.cook, i, a, dt); }
  }

  // ---- outside ----------------------------------------------------------------------------------------------------------------------
  /** Which hand holds the food: the left one for a tray (the right one has the fork) and under an umbrella. */ private side(g: Guest, v: Van, s: PedState, i: number): 0 | 1 { return v.food === FOOD.Tray || g.food === FOOD.Tray ? 0 : this.by.hand(s, i); }
  /** Customers of a truck. True if it was decided here what their hands do. */
  guest(q: Stall, v: Van, g: Guest, s: PedState, i: number, k: number, tall: number, a: Act): boolean {
    const B = this.by, own = (p: V3): V3 => B.own(q, s, i, k, 0, p), t = q.t, pocket: V3 = [0.21, 0.52 * tall, -0.03];
    if (g.state === GUEST.Front && g.there) {
      const M = this.meet(v, false), up = own(shift(M, 0, 0, 0)); if (q.front < 0 || (q.step !== STEP.Order && q.step !== STEP.Pay)) return true;
      if (q.step === STEP.Order) { if (t < 0.7 || t > 3.4) return true; const p: V3 = [-0.02, 0.82 * tall, -0.42]; a.r = along([[0.7, pocket], [1.4, p], [2.5, shift(p, 0.05 * Math.sin(t * 5), 0.02, 0)], [3.4, pocket]], t, this.R); a.closeR = 0.55; a.twistR = -0.5; return true; } // points at the board
      const at = shift(up, 0, q.cash ? 0.012 : 0.05, 0.085); if (t < (q.cash ? 0.6 : 0.7) || t > (q.cash ? 3.1 : 3.9)) return true; a.r = along(q.cash ? [[0.6, pocket], [PAY.meet - 0.1, at], [PAY.meet + 0.4, at], [3.1, pocket]] : [[0.7, pocket], [PAY.meet + 0.05, at], [2.95, at], [3.9, pocket]], t, this.R); a.closeR = 0.7; a.twistR = -0.9; return true;
    }
    if (g.state === GUEST.Pick && g.there) {
      if (q.step !== STEP.Give || t < 0.45) return true; const flat = this.flat(v), side = this.side(g, v, s, i), M = this.meet(v, true), at = own(shift(M, flat ? (side ? -0.045 : 0.045) : 0, flat ? -0.03 : 0.035, -0.03)), p = side ? this.R : this.L, from: V3 = side ? pocket : [-0.21, 0.52 * tall, -0.03]; along([[0.45, from], [GIVE.meet + 0.05, at], [GIVE.let, at], [2.5, B.chest(tall, side)]], t, p); const c = 0.1 + 0.6 * ease(GIVE.meet, GIVE.let, t); if (side) { a.r = p; a.closeR = c; a.twistR = flat ? 0.75 : 0; } else { a.l = p; a.closeL = c; a.twistL = flat ? -0.75 : 0; } return true;
    }
    if (g.food !== FOOD.Tray && g.food !== FOOD.Wrap && g.food !== FOOD.Cone) return false;
    const eats = (g.state === GUEST.Free || g.there) && g.t < BITE.long, sway = s.speed[i]! > 0.3 ? 0.01 * Math.sin(s.dist[i]! * 8.6) : 0.004 * Math.sin(g.t * 1.3 + g.id);
    if (g.food === FOOD.Tray) {
      const L = this.L, R = this.R, c = B.chest(tall, 0); L[0] = c[0] + 0.045; L[1] = c[1] + 0.02 + sway; L[2] = c[2]; a.l = L; a.closeL = 0.4; a.twistL = -0.75; if (s.flags[i]! & 1 || (g.state !== GUEST.Free && !g.there)) return true; // (the other hand holds an umbrella)
      const up = eats ? ease(0.35, 0.95, g.t) * (1 - ease(1.35, BITE.long, g.t)) : 0, dig = eats && g.t < 0.35 ? Math.sin((g.t / 0.35) * Math.PI) : 0; R[0] = 0.11 + (0.075 - 0.11) * up; R[1] = c[1] + 0.115 - 0.02 * dig + (tall - 0.275 - c[1] - 0.115) * up + sway; R[2] = c[2] + 0.02 - 0.025 * up - 0.02 * dig; a.r = R; a.closeR = 0.85; a.twistR = -0.35 + 0.9 * up; a.bow = 0.05 * up; return true;
    }
    const side = B.hand(s, i), p = B.chest(tall, side), to = side ? this.R : this.L, up = eats ? ease(0, 0.65, g.t) * (1 - ease(1.3, BITE.long, g.t)) : 0, half = g.bites >= BITE.n / 2, h = g.food === FOOD.Cone ? (half ? 0.045 : 0.085) : half ? 0.03 : 0.085; to[0] = p[0] + ((side ? 0.02 : -0.02) - p[0]) * up; to[1] = p[1] + 0.03 + (tall - 0.215 - h * 0.8 - p[1] - 0.03) * up + sway; to[2] = p[2] + (-0.175 - p[2]) * up; if (side) { a.r = to; a.closeR = 0.85; a.twistR = 0.1; } else { a.l = to; a.closeL = 0.85; a.twistL = -0.1; } a.bow = 0.08 * up; return true;
  }

  // ---- things -----------------------------------------------------------------------------------------------------------------------
  private put(id: string, key: number, p: ArrayLike<number>, yaw: number, pitch = 0, tint = 0xffffff): void { this.by.put(this.by.things.get(id)!, key, p[0]!, p[1]!, p[2]!, yaw, pitch, tint); }
  private lay(id: string, q: Stall, key: number, p: P3, yaw: number, pitch = 0, tint = 0xffffff): void { this.put(id, (q.id + key) * 64 + 20 + key, [q.x + p[0] * q.c + p[2] * q.s, p[1], q.z - p[0] * q.s + p[2] * q.c], q.yaw + yaw, pitch, tint); }
  /** The food of this truck with its middle at p in the world. */
  private meal(v: Van, key: number, p: ArrayLike<number>, yaw: number, bites: number): void {
    const half = bites >= BITE.n / 2; if (v.food === FOOD.Dog) { this.by.dog(key, p[0]!, p[1]!, p[2]!, yaw, 0, FOOD.Dog, 1, true); return; } if (v.food === FOOD.Tray) this.put(bites >= BITE.n - 1 ? 'trayEmpty' : TRAY_OF[v.kind] ?? 'trayFries', key, p, yaw); else this.put(v.food === FOOD.Cone ? (half ? 'coneHalf' : 'cone') : half ? 'wrapHalf' : 'wrap', key, p, yaw);
  }
  /** Where the food is when it lies on this palm (or stands in the fist): in the world, with yaw. After `palm`. */
  private onHand(v: Van, T: V3, side: 0 | 1, yaw: number, slide: number): [number, number, number, number] { if (v.food === FOOD.Dog) return this.by.across(T, side, slide); if (v.food === FOOD.Tray) { const c = Math.cos(yaw), n = Math.sin(yaw); return [T[0] + c * slide, T[1] + 0.012, T[2] - n * slide, yaw]; } return [T[0], T[1], T[2], yaw]; }

  /** What the two inside hold, and what waits on the counter. */
  show(q: Stall, v: Van, s: PedState, crowd: Crowd, d: number, guests: readonly Guest[]): void {
    const B = this.by, D = -v.half, step = q.step, t = q.t, P = this.P, i = B.at(s, q.id, q.at), r = this.reader(v), flat = this.flat(v), lift = v.food === FOOD.Tray ? 0.004 : v.food === FOOD.Dog ? 0.03 : 0.087; if (d > 34) return;
    const hold = (id: number, at: number, side: 0 | 1): boolean => at >= 0 && B.palm(s, crowd, id, at, side, P);
    // what is ready, in the hands of the cook, on the counter, in the hand at the window
    const c = v.at >= 0 ? B.at(s, v.cook, v.at) : -1, W = (p: P3): V3 => [q.x + p[0] * q.c + p[2] * q.s, p[1], q.z - p[0] * q.s + p[2] * q.c], bring = v.task === TASK.Pass && v.ct > 0.75 && v.ct < PASS_T.down && v.orders.length > 0; if (bring && hold(v.cook, c, 0)) { const a: V3 = [P[0], P[1], P[2]]; if (hold(v.cook, c, 1)) this.meal(v, v.cook * 64 + 1, [(a[0] + P[0]) / 2, (a[1] + P[1]) / 2 + (flat ? -0.012 : 0.02), (a[2] + P[2]) / 2], q.yaw, 0); }
    const cone = v.food === FOOD.Cone; if (v.ready >= 0 && !cone) this.meal(v, q.id * 64 + 1, W(shift(this.pass(v), 0, lift, 0)), q.yaw + (v.food === FOOD.Dog ? Math.PI / 2 : 0), 0);
    if (((step === STEP.Make && (cone ? t > 0.9 : v.ready < 0 && t > FETCH.take)) || (step === STEP.Give && t < GIVE.let)) && hold(q.id, i, cone ? 1 : 0)) { if (cone && step === STEP.Make && t < 2.6) this.put(t < 1.5 ? 'coneShell' : 'coneHalf', q.id * 64 + 2, P, q.yaw); else { const p = this.onHand(v, P, cone ? 1 : 0, q.yaw, flat ? 0.045 : 0); this.meal(v, q.id * 64 + 2, p, p[3], 0); } }
    // reader, card, banknote
    const pays = step === STEP.Pay, e = q.front >= 0 ? guests[q.front]! : null, b = e?.there ? B.at(s, e.id, e.at) : -1; if (pays && !q.cash && t > 0.72 && t < 4.08 && hold(q.id, i, 0)) { const out = ease(0.85, 1.6, t) * (1 - ease(3.45, 3.95, t)); this.put('reader', q.id * 64 + 3, [P[0], P[1] + 0.012 + 0.014 * out, P[2]], q.yaw + Math.PI * out, 0.3 * out); } else this.lay('reader', q, 3, r, 0.2);
    if (pays && e && t > 0.6 && t < (q.cash ? PAY.meet + 0.3 : 3.6) && hold(e.id, b, 1)) { const n = q.cash ? 0.03 : 0.055; this.put(q.cash ? 'note' : 'card', q.id * 64 + 4, [P[0] + q.s * n, P[1] + 0.005, P[2] + q.c * n], q.yaw + Math.PI, 0.05, q.cash ? 0x9a6a30 : 0x6a3a1a); }
    this.lay('rag', q, 5, step === STEP.Free && q.chore === CHORE.Wipe && t > 0.75 && t < q.due - 0.4 && hold(q.id, i, 1) ? this.local(q, P, -0.012) : [v.m + 0.02, TOP + 0.012, D + 0.33], 0.4, 0, 0xd8d8d2);
    // the tools of the cook
    if (d > 24 || c < 0) return; const work = v.task === TASK.Work, g = v.gear[v.station]!.gear, turn = q.yaw + Math.PI, tool = g === 'spit' ? 'knife' : g === 'steamer' || g === 'smoker' ? 'tongs' : g === 'grill' ? 'turner' : ''; if (work && tool && hold(v.cook, c, 1)) { const u = v.ct % 3.4, flip = g === 'grill' ? 0.5 * ease(0.9, 1.35, u) * (1 - ease(1.5, 1.8, u)) : 0; this.put(tool, v.cook * 64 + 3, P, tool === 'knife' ? turn - 0.75 : turn, tool === 'knife' ? 0.12 : -0.34 + flip); }
    const f = v.gear.some((y) => y.gear === 'fryer'); if (f && d < 18) { if (work && g === 'fryer' && v.ct > 0.55 && hold(v.cook, c, 1)) this.put('basket', v.cook * 64 + 4, P, turn); else { const p = this.basket(v); this.lay('basket', q, 6, p, Math.PI); } }
  }
  /** Steam and smoke over what is hot, in the measures of the smokers' veils. */
  steam(q: Stall, v: Van, data: Float32Array, n: number, near: number): number {
    v.gear.forEach(({ x, gear }, i) => { const here = v.task === TASK.Work && i === v.station, k = gear === 'steamer' ? 0.75 : gear === 'fryer' ? (here ? 0.6 : 0.25) : gear === 'grill' ? (here ? 0.45 : 0.22) : gear === 'smoker' ? 0.4 : 0, z = v.half - 0.36, p: V3 = [q.x + x * q.c + z * q.s, WORKTOP + (gear === 'steamer' ? 0.5 : gear === 'smoker' ? 0.42 : 0.12), q.z - x * q.s + z * q.c]; n = this.by.veil(data, n, p, (q.n * 0.37 + i * 0.29) % 1, k, near); }); return n;
  }
  private local(q: Stall, w: V3, up: number): V3 { const x = w[0] - q.x, z = w[2] - q.z; return [x * q.c - z * q.s, w[1] + up, x * q.s + z * q.c]; }
  /** What customers hold. False if it is a hot dog or a napkin, which are drawn as at the carts. */
  food(g: Guest, q: Stall, v: Van, s: PedState, crowd: Crowd): boolean {
    const B = this.by, P = this.P, serving = g.state === GUEST.Pick && !g.food && q.step === STEP.Give && q.t >= GIVE.let; if (!serving && g.food !== FOOD.Tray && g.food !== FOOD.Wrap && g.food !== FOOD.Cone) return g.state === GUEST.Pick; const i = B.at(s, g.id, g.at); if (i < 0) return true; const side = this.side(g, v, s, i); if (!B.palm(s, crowd, g.id, i, side, P)) return true;
    const p = this.onHand(v, P, side, s.yaw[i]!, serving ? (v.food === FOOD.Dog ? 0.045 : -0.045) * (1 - ease(GIVE.let + 0.1, 2.3, q.t)) : 0); this.meal(v, g.id * 64 + 40, p, p[3], g.food ? g.bites : 0);
    if (g.food === FOOD.Tray && !(s.flags[i]! & 1) && (g.state === GUEST.Free || g.there) && B.palm(s, crowd, g.id, i, 1, P)) { const up = g.t < BITE.long ? ease(0.35, 0.95, g.t) * (1 - ease(1.35, BITE.long, g.t)) : 0; this.put('fork', g.id * 64 + 43, P, s.yaw[i]! + 0.75 + 0.35 * up, -0.55 + 0.65 * up); } return true;
  }
}
