/**
 * What hands do in the well-known places to eat (sim/eateries.ts): whoever serves sets a plate on the counter, the guest takes it along, bites come now and then, at a table from the plate that
 * lies there, elsewhere from the one in the left hand; somebody works at the oven with the long shovel, somebody flattens dough. Things are drawn by the same slots as those of the carts.
 */
import { PLATTER_THINGS } from '../models/props/platter-things.ts';
import { DISH } from '../shared/eateries.ts';
import { BITE } from '../shared/stands.ts';
import { type Bistro, type Diner, DINER, type Eateries, ORDER } from '../sim/eateries.ts';
import { PFLAG, type PedState } from '../sim/types.ts';
import type { Crowd } from '../world/crowd.ts';
import { along, ease, type Act, type Serving, type V3 } from './serving.ts';

const FAR = 46, ROOM: Record<string, number> = { plate: 40, slice: 32, sliceHalf: 24, sliceEnd: 16, bowl: 24, dish: 28, eggs: 24, baskets: 28, sticks: 28, fork: 28, wrap: 24, wrapHalf: 24, cone: 24, coneHalf: 24, saucer: 20, mug: 20 };
/** How a dish is eaten: what stands on the table and what the hand brings to the lips, or what stays in the hand all the time (whole, then half eaten). */
const WARE: Readonly<Record<number, { on: string; tool: string } | { hold: readonly [string, string]; on?: string }>> = { [DISH.Bowl]: { on: 'bowl', tool: 'sticks' }, [DISH.Plate]: { on: 'dish', tool: 'fork' }, [DISH.Eggs]: { on: 'eggs', tool: 'fork' }, [DISH.Basket]: { on: 'baskets', tool: 'sticks' }, [DISH.Bun]: { hold: ['wrap', 'wrapHalf'] }, [DISH.Cone]: { hold: ['cone', 'coneHalf'] }, [DISH.Cup]: { hold: ['mug', 'mug'], on: 'saucer' } };
/** How far before the hips the plate lies on a table. */ const TABLE = 0.4;

export class Platter {
  private readonly L: V3 = [0, 0, 0]; private readonly R: V3 = [0, 0, 0]; private readonly P: V3 = [0, 0, 0]; private readonly Q: V3 = [0, 0, 0]; private readonly D: V3 = [0, 0, 0]; private time = 0;
  constructor(private readonly by: Serving, private readonly places: () => Eateries | null) { for (const id of Object.keys(PLATTER_THINGS)) by.things.set(id, by.add(`plat.${id}`, PLATTER_THINGS[id]!(), ROOM[id] ?? 4)); }

  /** A place in the world in the space of person i. */
  private local(s: PedState, i: number, k: number, x: number, y: number, z: number, out: V3): V3 { const dx = x - s.x[i]!, dz = z - s.z[i]!, c = Math.cos(s.yaw[i]!), n = Math.sin(s.yaw[i]!); out[0] = (c * dx - n * dz) / k; out[1] = (y - s.y[i]!) / k; out[2] = (n * dx + c * dz) / k; return out; }
  /** Where the food has to be for a bite: a little in front of the lips. */
  private mouth(s: PedState, crowd: Crowd, i: number, k: number, tall: number, out: V3, top?: number): V3 { const H = this.Q; if (!crowd.grip(i, 'helmet', H, this.D)) { out[0] = 0; out[1] = top === undefined ? tall - 0.2 : (top + 0.38) / k; out[2] = -0.12; return out; } this.local(s, i, k, H[0], H[1], H[2], out); out[1] -= 0.105; out[2] -= 0.1; return out; }
  /** How far a bite has got, 0..1..0. */ private up(g: Diner): number { const t = -g.rest; return t > 0 ? ease(0.35, 0.95, t) * (1 - ease(1.35, BITE.long, t)) : 0; }
  private table(q: Bistro, g: Diner): number | undefined { return g.state === DINER.Eat && g.there ? q.e.seats[g.spot]?.top : undefined; }
  /** The plate of somebody at a table, in the world. */
  private plate(q: Bistro, g: Diner, out: V3): V3 { const a = q.e.seats[g.spot]!, d = a.kind === 'stand' ? 0.34 : TABLE; out[0] = a.x - Math.sin(a.yaw) * d; out[1] = a.y + a.top! + 0.003; out[2] = a.z - Math.cos(a.yaw) * d; return out; }

  plan(s: PedState, crowd: Crowd, cam: { x: number; y: number; z: number }, dt: number): void {
    const E = this.places(), B = this.by, a = B.act; this.time += dt; if (!E || cam.y > 40) return; const L = this.L, R = this.R, P = this.P;
    for (const q of E.list) if (q.on && Math.hypot(q.e.x - cam.x, q.e.z - cam.z) < FAR) q.crew.forEach((w, j) => { const i = w.at < 0 ? -1 : B.at(s, w.id, w.at); if (i < 0) return; this.crew(q, j, s, i, crowd.sizeOf(i), a); B.reach(crowd, w.id, i, a, dt); });
    for (const g of E.guests) {
      if (g.state === DINER.Free && !g.dish) continue; const i = B.at(s, g.id, g.at); if (i < 0 || Math.hypot(s.x[i]! - cam.x, s.z[i]! - cam.z) > FAR) continue; const q = E.list[g.place]!, k = crowd.sizeOf(i), tall = crowd.tall(i), C = q.e.counter; a.l = a.r = null; a.closeL = a.closeR = 0.6; a.twistL = -0.75; a.twistR = 0.4; a.bow = 0;
      if (g.state === DINER.Order && !g.dish) { if (q.e.served) continue; // card to the reader, then a hand out for the plate
        if (q.t > ORDER.pay && q.t < ORDER.pay + 2.2) { const u = q.t - ORDER.pay; this.local(s, i, k, C[0], C[1] + 0.09, C[2] - 0.22, P); a.r = along([[0, [0.2, 0.52 * tall, -0.05]], [0.8, [P[0], P[1], P[2]]], [1.5, [P[0], P[1], P[2]]], [2.2, [0.2, 0.52 * tall, -0.05]]], u, R); a.closeR = 0.75; a.twistR = -0.6; }
        else if (q.t > ORDER.plate + 0.2) { this.local(s, i, k, C[0], C[1] + 0.01, C[2], P); a.l = along([[ORDER.plate + 0.2, [-0.18, 0.55 * tall, -0.1]], [ORDER.take - 0.1, [P[0], P[1], P[2]]]], q.t, L); a.closeL = 0.4; }
      } else if (g.dish && !!WARE[g.dish] && 'hold' in WARE[g.dish]!) { // held in the right hand all the time, or a cup that is set down on the table in between
        const u = this.up(g), top = this.table(q, g), c = B.chest(tall, 1), rest = g.dish === DISH.Cup && top !== undefined; if (rest) { if (-g.rest < -0.35) continue; this.plate(q, g, P); this.local(s, i, k, P[0], P[1] + 0.05, P[2], P); } else if (top !== undefined) { this.plate(q, g, P); this.local(s, i, k, P[0], P[1] + 0.12, P[2], P); } else { P[0] = c[0] - 0.02; P[1] = c[1] + 0.05 + (s.speed[i]! > 0.3 ? 0.01 * Math.sin(s.dist[i]! * 8.6) : 0); P[2] = c[2] - 0.02; } if (s.flags[i]! & PFLAG.Umbrella) continue;
        this.mouth(s, crowd, i, k, tall, R, top); R[0] = P[0] + (R[0] + 0.015 - P[0]) * u; R[1] = P[1] + (R[1] - 0.09 - P[1]) * u; R[2] = P[2] + (R[2] - 0.045 - P[2]) * u; a.r = R; a.closeR = 0.7; a.twistR = 0.1; a.bow = 0.04 * u;
      } else if (g.dish) {
        const u = this.up(g), t = -g.rest, dig = t > -0.25 && t < 0.4 ? 1 - Math.abs((t - 0.08) / 0.33) : 0, top = this.table(q, g);
        if (top !== undefined) { if (t < -0.35 && g.rest < 90) { this.plate(q, g, P); this.local(s, i, k, P[0], P[1] + 0.02, P[2], P); if (hold2(g)) { a.l = L; L[0] = P[0] - 0.17; L[1] = P[1]; L[2] = P[2] + 0.1; a.closeL = 0.25; a.twistL = 1.1; } } else { this.plate(q, g, P); this.local(s, i, k, P[0], P[1] + 0.03, P[2], P); this.mouth(s, crowd, i, k, tall, R, top); this.bite(P, R, u, dig); a.r = R; a.closeR = 0.75; a.twistR = 0.5; a.bow = 0.1 * u; if (hold2(g)) { a.l = L; L[0] = P[0] - 0.17; L[1] = P[1] - 0.01; L[2] = P[2] + 0.1; a.closeL = 0.25; a.twistL = 1.1; } } }
        else { const sway = s.speed[i]! > 0.3 ? 0.01 * Math.sin(s.dist[i]! * 8.6) : 0.004 * Math.sin(this.time * 1.3 + g.id), c = B.chest(tall, 0); L[0] = c[0] + 0.05; L[1] = c[1] + 0.02 + sway; L[2] = c[2] - 0.02; a.l = L; a.closeL = 0.4; if (!(s.flags[i]! & PFLAG.Umbrella) && t > -0.35) { P[0] = L[0] + 0.02; P[1] = L[1] + 0.035; P[2] = L[2]; this.mouth(s, crowd, i, k, tall, R); this.bite(P, R, u, dig); a.r = R; a.closeR = 0.75; a.twistR = 0.5; a.bow = 0.06 * u; } }
      }
      if (a.l || a.r) B.reach(crowd, g.id, i, a, dt);
    }
  }
  /** The hand on its way from the plate to the lips: `m` holds the lips and becomes the place of the hand, which has the crust and so stays a slice's length away. */
  private bite(p: V3, m: V3, u: number, dig: number): void { m[0] = p[0] + 0.03 + (m[0] + 0.02 - p[0] - 0.03) * u; m[1] = p[1] + (m[1] - 0.05 - p[1]) * u - 0.01 * dig; m[2] = p[2] - 0.09 + (m[2] - 0.13 - p[2] + 0.09) * u; }

  /** Those behind the counter. */
  private crew(q: Bistro, j: number, s: PedState, i: number, k: number, a: Act): void {
    const [x, z, yaw, act] = q.e.crew[j]!, L = this.L, R = this.R, C = q.e.counter, y = C[1] + 0.02, T = this.time + j * 7.3, fx = -Math.sin(yaw), fz = -Math.cos(yaw), rx = Math.cos(yaw), rz = -Math.sin(yaw), at = (right: number, up: number, front: number, out: V3): V3 => this.local(s, i, k, x + rx * right + fx * front, up, z + rz * right + fz * front, out);
    a.l = a.r = null; a.closeL = a.closeR = 0.3; a.twistL = 1.2; a.twistR = -1.2; a.bow = 0.05;
    if (act === 'wait') { if (!this.bears(q, j, s, i)) { a.bow = 0; return; } const c = this.by.chest(1.74, 0); L[0] = c[0] - 0.05; L[1] = c[1] + 0.12; L[2] = c[2] - 0.05; a.l = L; a.closeL = 0.15; a.twistL = 1.4; a.bow = 0; return; }
    if (q.e.served && act === 'serve') { a.bow = 0; return; }
    if (act === 'serve') {
      a.l = at(-0.2, y, 0.36, L); a.r = at(0.22, y, 0.36, R); if (j || q.t < 0) { const w = ease(0, 1, (T % 19) - 6) * (1 - ease(4.5, 5.5, (T % 19) - 6)); if (w) { at(0.22 + w * (0.16 * Math.sin(T * 3)), y, 0.36 + w * (0.05 + 0.05 * Math.cos(T * 1.7)), R); a.closeR = 0.5; } return; } // wipes the top now and then
      const t = q.t; if (t < ORDER.pay) { a.bow = 0.08 * ease(0.3, 1, t); return; } if (t < ORDER.pay + 1.7) { at(0.22, y + 0.03 * ease(ORDER.pay, ORDER.pay + 0.5, t), 0.42, R); a.closeR = 0.6; return; }
      const from = ORDER.pay + 1.8, out = 1 - ease(ORDER.plate + 0.15, ORDER.plate + 0.8, t); if (t < from + 0.9) { const v = ease(from, from + 0.8, t); at(-0.2 - 0.32 * v, y + 0.14 * v, 0.36, L); at(0.22 - 0.5 * v, y + 0.14 * v, 0.36, R); } else { const c = this.carried(q, t, this.D); if (out > 0) { this.local(s, i, k, c[0] - rx * 0.1, c[1], c[2] - rz * 0.1, L); this.local(s, i, k, c[0] + rx * 0.1, c[1], c[2] + rz * 0.1, R); a.twistL = -0.6; a.twistR = 0.6; } } return; // the plate from the case to the guest
    }
    if (act === 'oven') { const t = T % 16, o = ease(1, 2.6, t) * (1 - ease(4.2, 5.6, t)); at(0.12, 1.3 + 0.12 * o, 0.12 + 0.34 * o, R); at(-0.1, 1.32 + 0.12 * o, 0.36 + 0.34 * o, L); a.l = L; a.r = R; a.closeL = a.closeR = 0.95; a.twistL = -0.3; a.twistR = 0.3; return; }
    const w = 0.07 * Math.sin(T * 2.6), v = 0.05 * Math.cos(T * 2.6); at(-0.11 + w, y - 0.1, 0.46 + v, L); at(0.11 - w, y - 0.1, 0.46 - v, R); a.l = L; a.r = R; a.closeL = a.closeR = 0.15; a.bow = 0.12;
  }
  /** The plate in the hands of the one who serves, on its way from the case to the counter. */
  private carried(q: Bistro, t: number, out: V3): V3 { const [x, z, yaw] = q.e.crew[0]!, C = q.e.counter, u = ease(ORDER.pay + 2.7, ORDER.plate, t), fx = -Math.sin(yaw), fz = -Math.cos(yaw), rx = Math.cos(yaw), rz = -Math.sin(yaw), a = x - rx * 0.3 + fx * 0.36, b = z - rz * 0.3 + fz * 0.36; out[0] = a + (C[0] - a) * u; out[1] = C[1] + 0.14 * (1 - u) + 0.05 * Math.sin(Math.PI * u); out[2] = b + (C[2] - b) * u; return out; }

  /** Does a waiter bring something now? On the way from the kitchen, which is every third stop. */ private bears(q: Bistro, j: number, s: PedState, i: number): boolean { return s.speed[i]! > 0.2 && q.crew[j]!.stop % 3 === 0; }

  // ---- things -----------------------------------------------------------------------------------------------------------------------
  private put(id: string, key: number, p: ArrayLike<number>, up: number, yaw: number, pitch = 0): void { this.by.put(this.by.things.get(id)!, key, p[0]!, p[1]! + up, p[2]!, yaw, pitch); }
  private food(g: { bites: number }): string { return g.bites >= BITE.n - 1 ? 'sliceEnd' : g.bites >= BITE.n / 2 ? 'sliceHalf' : 'slice'; }
  update(s: PedState, crowd: Crowd, cam: { x: number; y: number; z: number }): void {
    const E = this.places(), B = this.by, P = this.P, Q = this.Q; if (!E || cam.y > 40) return;
    for (const q of E.list) {
      if (!q.on || !q.e.dish || Math.hypot(q.e.x - cam.x, q.e.z - cam.z) > FAR) continue; const t = q.t, ware = WARE[q.e.dish]; if (!q.e.served && ware && t > ORDER.pay + 2.7 && t < ORDER.take) { const c = this.carried(q, t, Q); this.put('hold' in ware ? ware.hold[0] : ware.on, q.n * 64 + 901, c, 'hold' in ware && !ware.on ? 0.08 : 0, q.e.crew[0]![2]); } else if (!q.e.served && !ware && t > ORDER.pay + 2.7 && t < ORDER.take) { const c = this.carried(q, t, Q), yaw = q.e.crew[0]![2] + Math.PI; this.put('plate', q.n * 64 + 901, c, 0, yaw); this.put('slice', q.n * 64 + 902, [c[0] - Math.sin(yaw) * -0.09, c[1], c[2] - Math.cos(yaw) * -0.09], 0.04, yaw); }
      q.crew.forEach((w, j) => { const i = w.at < 0 ? -1 : B.at(s, w.id, w.at), [, , yaw, act] = q.e.crew[j]!; if (i < 0 || act === 'serve') return; if (act === 'wait') { if (ware && this.bears(q, j, s, i) && B.palm(s, crowd, w.id, i, 0, P)) this.put('hold' in ware ? 'dish' : ware.on, q.n * 64 + 907 + j, P, 0.02, s.yaw[i]!); return; } if (act === 'bench' && ware) return; const T = this.time + j * 7.3;
        if (act === 'oven') { if (!B.palm(s, crowd, w.id, i, 1, P)) return; this.put('peel', q.n * 64 + 904, P, 0, yaw, -0.02); const u = T % 16; if (u > 9 || u < 2.9) { const c = Math.cos(yaw), n = Math.sin(yaw); this.put('rawPie', q.n * 64 + 905, [P[0] - n * 1.2, P[1] - 0.022, P[2] - c * 1.2], 0, yaw, -0.02); } }
        else if (B.palm(s, crowd, w.id, i, 0, P) && B.palm(s, crowd, w.id, i, 1, Q)) this.put('dough', q.n * 64 + 906, [(P[0] + Q[0]) / 2, Math.min(P[1], Q[1]) - 0.045, (P[2] + Q[2]) / 2], 0, yaw); });
    }
    for (const g of E.guests) { if (!g.dish) continue; const q = E.list[g.place]!, i = B.at(s, g.id, g.at); if (i < 0 || Math.hypot(s.x[i]! - cam.x, s.z[i]! - cam.z) > FAR) continue; if (WARE[g.dish]) this.ware(WARE[g.dish]!, q, g, s, crowd, i); else this.slice(q, g, s, crowd, i); }
  }
  /** Any other dish. */
  private ware(w: NonNullable<(typeof WARE)[number]>, q: Bistro, g: Diner, s: PedState, crowd: Crowd, i: number): void {
    const B = this.by, P = this.P, Q = this.Q, yaw = s.yaw[i]!, top = this.table(q, g), key = g.id * 64, u = this.up(g), lifted = -g.rest > 0.3 && -g.rest < 1.75, half = g.bites >= BITE.n / 2 ? 1 : 0;
    if ('hold' in w) { if (w.on && top !== undefined) { this.plate(q, g, P); this.put(w.on, key + 50, P, 0, yaw); if (!lifted) { this.put(w.hold[half], key + 51, P, 0.005, yaw); return; } } if (B.palm(s, crowd, g.id, i, 1, Q)) this.put(w.hold[half], key + 51, Q, w.on ? -0.035 : 0.01, yaw, 0.25 * u); return; }
    if (top === undefined) return; this.plate(q, g, P); this.put(w.on, key + 50, P, 0, yaw + (g.id % 5) * 0.3); if (lifted && B.palm(s, crowd, g.id, i, 1, Q)) this.put(w.tool, key + 51, Q, 0.012, yaw + 0.25 * u, -0.35 + 0.5 * u); else { const c = Math.cos(yaw), n = Math.sin(yaw); this.put(w.tool, key + 51, [P[0] + c * 0.155, P[1], P[2] - n * 0.155], 0.009, yaw); }
  }
  private slice(q: Bistro, g: Diner, s: PedState, crowd: Crowd, i: number): void {
    const B = this.by, P = this.P, yaw = s.yaw[i]!, top = this.table(q, g), u = this.up(g), lifted = -g.rest > 0.3 && -g.rest < 1.75, key = g.id * 64;
    if (top !== undefined) this.plate(q, g, P); else { if (!B.palm(s, crowd, g.id, i, 0, P)) return; P[1] += 0.014; } this.put('plate', key + 50, P, 0, yaw); const c = Math.cos(yaw), n = Math.sin(yaw), what = this.food(g);
    if (lifted && B.palm(s, crowd, g.id, i, 1, this.Q)) this.put(what, key + 51, this.Q, 0.012, yaw + Math.PI, -0.1 - 0.25 * u); else this.put(what, key + 51, [P[0] - n * 0.085, P[1], P[2] - c * 0.085], 0.04, yaw + Math.PI + (g.id % 7) * 0.09 - 0.27);
  }
}
/** Some lay the other hand beside the plate. */ const hold2 = (g: Diner): boolean => g.id % 5 < 3;
