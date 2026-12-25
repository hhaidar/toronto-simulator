/**
 * Santa Cruz on Argyle Street, a red brick church with round arches and two unequal towers under steep slate roofs, a gable with five windows between them and three open arches over the steps.
 * The front is measured from one photograph of 2021, scaled to the outline in OpenStreetMap and the City's survey of 2026 (which has everything flat, 13.8 and 14.4 m high); the long sides and the
 * block at the back are a guess (docs/credits/churches-west.md).
 */
import { Geo, type V3 } from '../../core/geo.ts';
import { CH, coping, cross, facet, hood, hoop, knob, lancet, pierced, rose, slope, win, type Dress, type Hole, type Win } from './church-kit.ts';
import { Face, clean, lookFrom, rect, reveal, ringRect, sheet, slab, steps } from './kit.ts';
import type { LandmarkDef } from './types.ts';

const OX = -3326, OZ = -924, F = (ax: number, az: number, bx: number, bz: number): Face => Face.from(ax - OX, az - OZ, bx - OX, bz - OZ), P = (x: number, y: number, z: number): V3 => [x - OX, y, z - OZ], RR = (x0: number, z0: number, x1: number, z1: number): number[] => ringRect(x0 - OX, z0 - OZ, x1 - OX, z1 - OZ);
const RED = CH.red, T: Dress = { wall: RED, trim: CH.stone, roof: CH.slate, metal: CH.iron };
const light = (c: number, w: number, v0: number, vs: number, o: Partial<Win> = {}): Win => win(c, w, v0, vs, { k: 0.5, label: 0, bars: 2, depth: 0.22, ...o });
/** Arched row of bricks over a window, and a course. */
const brow = (g: Geo, f: Face, c: number, w: number, vs: number, hi: boolean): void => { if (hi) { g.use(CH.plum); hood(g, f, c, w, vs, 0.5, 0.22, 0.34, 0.08, 0, 4); } };
const band = (g: Geo, f: Face, u0: number, u1: number, v: number, h: number, d: number, mat: number): void => { g.use(mat); slab(g, f, u0, v, u1, v + h, 0, d); };
/** Row of small arches under a cornice. */
function frieze(g: Geo, f: Face, u0: number, u1: number, v: number, d: number): void { const n = Math.round((u1 - u0) / 0.42), s = (u1 - u0) / n; for (let i = 0; i < n; i++) { const c = u0 + (i + 0.5) * s; g.use(CH.plum); sheet(g, f, lancet(c, s * 0.55, v - 0.55, v - 0.2, 0.5, 2), [], d + 0.012); } }

const Z = -909, X0 = -3334.3, WL = 5.1, WR = 4.4, L = 19.3, C = 10, FLOOR = 1;
/** Square tower; `u` along the front, eave `y`, tip `top`. */
function tower(g: Geo, hi: boolean, u: number, w: number, out: number, y: number, top: number, tall: boolean): void {
  const x0 = X0 + u, z1 = Z + out, m = w / 2; for (const f of Face.ring(RR(x0, z1 - w, x0 + w, z1))) {
    const s = f.nz > 0.5, n = f.nz < -0.5, holes: Hole[] = n ? [] : [...[-0.52, 0.52].map((o) => light(m + o, 0.64, 6.35, tall ? 7.95 : 7.65)), ...[-0.78, 0, 0.78].map((o) => light(m + o, 0.44, 3.6, 4.3, { bars: 1 }))]; if (tall && !n) holes.push(rose(m, 9.6, 0.62, { spokes: 0, ring: 0.14, depth: 0.2 })); pierced(g, f, hi, T, rect(0, n ? 6 : 0, w, y), holes); if (n) { band(g, f, 0, w, y - 0.75, 0.3, 0.2, CH.iron); continue; }
    if (hi) { for (const o of [-0.52, 0.52]) brow(g, f, m + o, 0.64, tall ? 7.95 : 7.65, true); for (const o of [-0.78, 0, 0.78]) brow(g, f, m + o, 0.34, 4.3, true); if (tall) { g.use(CH.plum); hoop(g, f, m, 9.6, 0.95, 1.08, 0.08, 12); } } band(g, f, -0.1, w + 0.1, 3, 0.28, 0.12, CH.plum); band(g, f, 0, w, 6.02, 0.12, 0.08, CH.plum); band(g, f, 0, w, 5.35, 0.1, 0.05, RED);
    band(g, f, -0.14, w + 0.14, y - 1.65, 0.75, 0.14, RED); if (hi) frieze(g, f, 0, w, y - 0.95, 0.14); band(g, f, -0.3, w + 0.3, y - 0.9, 0.3, 0.3, CH.iron); band(g, f, -0.2, w + 0.2, y - 0.02, 0.16, 0.34, CH.iron); if (s && hi) { g.use(CH.grey); slab(g, f, -0.08, 0, w + 0.08, 0.5, 0, 0.08, 'b'); }
  }
  const x = x0 + m, z = z1 - m, h = m + 0.34, q: V3[] = [P(x + h, y + 0.12, z - h), P(x - h, y + 0.12, z - h), P(x - h, y + 0.12, z + h), P(x + h, y + 0.12, z + h)]; g.use(CH.slate); for (let i = 0; i < 4; i++) facet(g, P(x, y - 2, z), q[i]!, q[(i + 1) % 4]!, P(x, top, z)); if (hi) knob(g, x - OX, z - OZ, top - 0.15, 0.75);
}
function middle(g: Geo, hi: boolean): void {
  // three open arches in a wall painted pink, doors at the back of the hall
  const f = F(X0, Z, X0 + L, Z), a = WL, b = L - WR, T5 = 5.2, SP = 3.05, w = 2.4, step = 3.2, cs = [C - step, C, C + step], loops = cs.map((c) => lancet(c, w, FLOOR, SP, 0.5, hi ? 7 : 4)); g.use(CH.stucco); sheet(g, f, rect(a, 0, b, T5), loops); for (const l of loops) reveal(g, f, l, 0, hi ? -0.55 : -0.3); if (hi) { const bf = F(X0 + L, Z - 0.55, X0, Z - 0.55); g.use(CH.stucco); sheet(g, bf, rect(L - b, FLOOR, L - a, T5), cs.map((c) => lancet(L - c, w, FLOOR, SP, 0.5, 7))); for (const c of cs) { g.use(CH.plum); hood(g, f, c, w, SP, 0.5, 0, 0.2, 0.09, 0, 7); hood(g, f, c, w, SP, 0.5, 0.2, 0.32, 0.05, 0, 7); } g.use(CH.plum); for (const u of [a + 0.2, C - step / 2, C + step / 2, b - 0.2]) slab(g, f, u - 0.42, SP - 0.2, u + 0.42, SP + 0.02, -0.55, 0.08); }
  const D = 2.3, q = f.sub(0, L, 0, -D); pierced(g, q, hi, T, rect(a, FLOOR, b, T5), []); for (const c of cs) { g.use(CH.lead); slab(g, q, c - 0.85, FLOOR, c + 0.85, 3.6, 0, 0.08, 'b'); g.use(CH.amber); sheet(g, q, lancet(c, 1.7, 3.68, 3.75, 0.5, 4), [], 0.03); if (hi) { g.use(CH.iron); sheet(g, q, rect(c - 0.012, FLOOR, c + 0.012, 3.6), [], 0.085); for (const s of [-1, 1]) for (const [v0, v1] of [[1.25, 2.1], [2.35, 3.4]] as const) sheet(g, q, rect(c + s * 0.42 - 0.27, v0, c + s * 0.42 + 0.27, v1), [rect(c + s * 0.42 - 0.24, v0 + 0.03, c + s * 0.42 + 0.24, v1 - 0.03)], 0.085); } } g.use(CH.stone); g.quad(f.p(a, FLOOR, 0.35), f.p(b, FLOOR, 0.35), f.p(b, FLOOR, -D), f.p(a, FLOOR, -D)); g.use(CH.lead); g.quad(f.p(a, T5 - 0.05, -D), f.p(b, T5 - 0.05, -D), f.p(b, T5 - 0.05, -0.5), f.p(a, T5 - 0.05, -0.5));
  for (const [x, nx] of [[X0 + a, 1], [X0 + b, -1]] as const) { const s = nx > 0 ? F(x, Z, x, Z - D) : F(x, Z - D, x, Z); g.use(RED); sheet(g, s, rect(0, FLOOR, D, T5)); }
  g.use(RED); slab(g, f, a, T5, b, 6.1, -0.5, 0); band(g, f, a, b, 6.02, 0.14, 0.08, CH.plum);
  // gable with five windows
  const h = f.sub(0, L, 0, -0.3), E = 11, R = 13.3, W: Hole[] = [light(C, 1.15, 6.3, 9.6, { lights: 1, bars: 3 }), ...[-3.4, -2.05, 2.05, 3.4].map((o) => light(C + o, 0.74, 6.3, 8.5, { bars: 3 })), rose(C, 11.55, 0.34, { spokes: 0, ring: 0.12, depth: 0.15, glass: CH.dark })]; pierced(g, h, hi, T, [[a, 6], [b, 6], [b, E], [C, R], [a, E]], W); if (hi) { brow(g, h, C, 1.15, 9.6, true); for (const o of [-3.4, -2.05, 2.05, 3.4]) brow(g, h, C + o, 0.74, 8.5, true); for (const s of [-1, 1]) for (let i = 0; i < 11; i++) { const u = C + s * (0.35 + i * 0.42), v = R - ((R - E) * (Math.abs(u - C) + 0.21)) / (C - a) - 0.45; g.use(CH.plum); sheet(g, h, lancet(u, 0.24, v - 0.42, v - 0.14, 0.5, 2), [], 0.012); } }
  coping(g, h, a - 0.05, E + 0.05, C, R + 0.12, b + 0.05, CH.iron, { w: 0.6, t: 0.24, d: 0.24, caps: false }); cross(g, h, C, R + 0.15, -0.05, 1.5, CH.iron, { t: 0.09 });
  const n = 6, d0 = 0.35; g.use(CH.stone); if (hi) { steps(g, f, a + 0.05, b - 0.05, 0.15, n, (FLOOR - 0.15) / n, 0.31, d0); g.use(CH.iron); for (const u of [a + 0.35, C - 1.75, C - 1.45, C + 1.45, C + 1.75, b - 0.35]) { g.tube([f.p(u, FLOOR, 0.3), f.p(u, FLOOR + 0.95, 0.3), f.p(u, 1.1, 2.3), f.p(u, 0.15, 2.3)], 0.026, 4); g.tube([f.p(u, FLOOR + 0.12, 0.3), f.p(u, 0.27, 2.3)], 0.014, 3); for (let i = 1; i < 10; i++) { const d = 0.3 + i * 0.2, y = FLOOR + 0.12 - i * 0.073; g.tube([f.p(u, y, d), f.p(u, y + 0.83 - i * 0.002, d)], 0.009, 3); } } } else { g.quad(f.p(a, 0.1, 2.2), f.p(b, 0.1, 2.2), f.p(b, FLOOR, d0), f.p(a, FLOOR, d0)); }
}
function body(g: Geo, hi: boolean): void {
  const xw = -3333.2, xe = -3314.8, zs = Z - 3.6, zn = -933, xm = X0 + C, E = 8.3, R = 13.15; for (const f of [F(xw, zn, xw, zs), F(xe, zs, xe, zn)]) { const us = [2.6, 6.3, 10, 13.7, 17.4]; pierced(g, f, hi, T, rect(0, 0, f.len, E), us.map((u) => light(u, 0.95, 2.6, 5.4, { bars: 3 }))); for (const u of us) { brow(g, f, u, 0.95, 5.4, hi); g.use(RED); slab(g, f, u + 1.55, 0, u + 2.05, E - 0.6, 0, 0.3, 'b'); } band(g, f, 0, f.len, E - 0.6, 0.55, 0.16, RED); if (hi) frieze(g, f, 0, f.len, E - 0.1, 0.16); }
  slope(g, hi, P(xw - 0.35, E, zn), P(xw - 0.35, E, Z - 0.35), P(xm, R, Z - 0.35), P(xm, R, zn), CH.slate, { gutter: CH.iron }); slope(g, hi, P(xe + 0.35, E, Z - 0.35), P(xe + 0.35, E, zn), P(xm, R, zn), P(xm, R, Z - 0.35), CH.slate, { gutter: CH.iron });
  const bk = F(xe, zn, xw, zn); g.use(RED); sheet(g, bk, [[0, 0], [bk.len, 0], [bk.len, E], [xe - xm, R], [0, E]]); const H = 10.2; for (const f of Face.ring(RR(-3346, -946.4, -3313.6, zn + 0.1))) { const k = Math.floor(f.len / 3.4), us = Array.from({ length: k }, (_, i) => ((i + 0.5) * f.len) / k); pierced(g, f, hi, T, rect(0, 0, f.len, H), f.nz > 0.5 ? us.filter((u) => u < 11.5).flatMap((u) => [light(u, 0.9, 1.4, 3), light(u, 0.9, 7.2, 8.4)]) : us.flatMap((u) => [light(u, 0.9, 1.4, 3), light(u, 0.9, 4.4, 6), light(u, 0.9, 7.2, 8.4)])); band(g, f, -0.15, f.len + 0.15, H - 0.25, 0.4, 0.15, CH.iron); } g.use(CH.lead); g.cap(RR(-3346, -946.4, -3313.6, zn + 0.1), H);
}
function build(hi: boolean): Geo { const g = new Geo(); tower(g, hi, 0, WL, 0, 10.7, 15.9, false); tower(g, hi, L - WR, WR, 0.7, 13.3, 18.9, true); middle(g, hi); body(g, hi); return clean(g); }

export const santaCruz: LandmarkDef = {
  id: 'santa-cruz', name: 'Santa Cruz Church', blurb: 'Red brick with two unequal towers on Argyle Street, home of a Portuguese-speaking parish.', x: OX, z: OZ, yaw: 0,
  clear: [ringRect(-3346.5, -947, -3313, -907.8)], view: lookFrom(-3342, -886, -3325, -908),
  build() { const f = F(X0, Z, X0 + L, Z); return { geo: build(true), far: build(false), lights: [{ pos: f.p(C, 4.4, -1.2), color: [1, 0.82, 0.6], intensity: 12, range: 8 }], solid: [RR(X0, Z - 5.1, X0 + WL, Z), RR(X0 + L - WR, Z - 4, X0 + L, Z + 0.7), RR(X0 + WL, Z - 5, X0 + L - WR, Z - 2.3), RR(-3333.2, -933, -3314.8, Z - 4), RR(-3346, -946.4, -3313.6, -932.9), ...[WL + 0.3, C - 1.6, C + 1.6, L - WR - 0.3].map((u) => RR(X0 + u - 0.4, Z - 0.55, X0 + u + 0.4, Z))].map((r) => r.map((v, i) => v + (i % 2 ? OZ : OX))) }; },
};
