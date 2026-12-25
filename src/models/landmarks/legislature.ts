/**
 * Ontario Legislative Building in Queen's Park: a long Romanesque front of pinkish-brown Credit Valley sandstone. The middle holds the chamber behind three great arched
 * windows, above the three arches of the entrance; four towers with green copper domes stand at the corners of its steep slate roof. The west side was rebuilt after a
 * fire and is a storey higher, a block with a flat roof closes the court to the north. x is east of the axis of the entrance, z south, heights over the lawn.
 */
import { Geo, type V3 } from '../../core/geo.ts';
import { defineMaterial } from '../../core/materials.ts';
import type { FlagKind } from '../../shared/flags.ts';
import { flagOnPole } from './dress.ts';
import { Face, arch, archivolt, balustrade, beam, boss, ccw, circle, clean, doors, lookFrom, rail, rect, reveal, ringOffset, ringRect, sheet, slab, steps, sweep, worldRing } from './kit.ts';
import { lump } from './masonry.ts';
import { GL, L, M } from './mats.ts';
import { A, R, each, notched, romanesque, spread, type Op, type Skin } from './romanesque.ts';
import type { LandmarkDef } from './types.ts';

const OX = -7.75, OZ = 740, YAW = 0.0127;
const STONE = defineMaterial('lm.ql.sandstone', { color: [0.545, 0.4, 0.335], rough: 0.92, tex: 'brick_buff', texSize: 10.4 });
const RED = defineMaterial('lm.ql.sandstone.red', { color: [0.5, 0.335, 0.28], rough: 0.92, tex: 'brick_buff', texSize: 10.4 });
const SKIN: Skin = {
  stone: STONE, trim: defineMaterial('lm.ql.cut', { color: [0.525, 0.375, 0.31], rough: 0.85, tex: 'plaster' }), carve: defineMaterial('lm.ql.carved', { color: [0.45, 0.315, 0.26], rough: 0.9, tex: 'plaster' }), frame: defineMaterial('lm.ql.frame', { color: [0.2, 0.13, 0.1], rough: 0.6 }),
  slate: defineMaterial('lm.ql.slate', { color: [0.33, 0.335, 0.335], rough: 0.78, tex: 'brick_dark', texSize: 5.2 }), copper: defineMaterial('lm.ql.copper', { color: [0.3, 0.435, 0.37], rough: 0.65, metal: 0.15, tex: 'copper_patina' }),
};
const STEP = defineMaterial('lm.ql.steps', { color: [0.61, 0.475, 0.405], rough: 0.8, tex: 'limestone' });
const OAK = defineMaterial('lm.ql.oak', { color: [0.25, 0.135, 0.075], rough: 0.5, coat: 0.25, tex: 'wood_planks' });
const ROCK = romanesque(SKIN), { wall, relief, shaft, cluster, wheel, slope, hips, spike, hipped, gable, chimney, stack, courses, eave, pyramid, skirt } = ROCK, F = Face.from;
/** Rock-faced stone of the west and north blocks: the same walls in the redder stone. */
const red = romanesque({ ...SKIN, stone: RED });

/** Three storeys of the wings over one middle: square, arched, a pair of square ones. */
const bay = (u: number, w = 2.5): Op[] => [R(u, w, 2.2, 6, { m: 1, x: [0.66] }), A(u, w, 8.35, 10.4, { m: 1, x: [0.98], r: 0.5, h: 0.24 }), R(u - 1.3, 1.5, 13.9, 16.8, { x: [0.62] }), R(u + 1.3, 1.5, 13.9, 16.8, { x: [0.62] })];
/** Plainer openings for walls round the court. */
const court = (w: number, n: number, top = 3): Op[] => each(spread(w, n, 0.6), (u) => [R(u, 1.7, 2.3, 5.8), A(u, 1.7, 8.4, 10.8), R(u, 1.7, 13.9, 16.6)].slice(0, top));

/** Corner tower of the middle: square foot, slender storey between banded shafts, octagon, dome. */
function tower(g: Geo, hi: boolean, s: number, front: boolean): void {
  const cx = 13.65 * s, z0 = front ? 20.5 : -5, z1 = z0 + 10, zc = z0 + 5, B = ringRect(cx - 4.2, z0, cx + 4.2, z1), U = ringRect(cx - 3.8, z0 + 0.4, cx + 3.8, z1 - 0.4), vis = (i: number): boolean => i === (s < 0 ? 0 : 2) || i === (front ? 1 : 3), foot = front ? 0.1 : 19;
  Face.ring(B).forEach((f, i) => { if (!front && i !== (s < 0 ? 0 : 2)) return; const c = f.len / 2; if (front) wall(g, hi, f, foot, 13.9, vis(i) ? each([c - 1.05, c + 1.05], (u) => [R(u, 0.95, 3, 6.8, { x: [0.66] }), A(u, 0.95, 9.6, 12.05, { r: 0.42 })]) : []); });
  if (front) { courses(g, hi, B, true, 1.35, [8.3, 13.9], 0); g.use(STONE); skirt(g, B, 14, U, 15.2); }
  Face.ring(U).forEach((f, i) => {
    const c = f.len / 2, S = i === 1 && front, rose = S && s < 0, big = S && s > 0, v0 = front ? 15.2 : foot;
    wall(g, hi, f, v0, 29.1, [...(front || i !== 1 ? each([c - 1.42, c, c + 1.42], (u) => [...(front ? [A(u, 0.6, 16.6, 20.4, { deep: 0.4 })] : []), ...(S ? [] : [A(u, 0.76, 24.2, 27.2, { r: 0.35 })])]) : []), ...(big ? [A(c, 2.75, 24.3, 25.8, { r: 0.75, h: 0.4, deep: 1, m: 1, x: [0.98] })] : [])]);
    if (rose) wheel(g, hi, f, c, 25.8, 1.8, 0.32, 0.02, 8); if (rose && hi) { g.use(SKIN.carve); archivolt(g, f, c, 25.8, 2.12, 0.35, 0.16, 12, 25.8, true); } if (big && hi) { g.use(SKIN.carve); slab(g, f, c - 3.6, 23.2, c + 3.6, 23.5, 0, 1.15); balustrade(g, [...pt(f, c - 3.5, 1), ...pt(f, c + 3.5, 1)], false, 23.5, 0.95, 0.2, { pier: 2.33, lo: true }); }
  });
  courses(g, hi, U, true, 0, front ? [23, 29.1] : [29.1], 0); g.use(STONE); g.cap(U, 29.2);
  const a = 3.65, b = 4.75, k = 2.1, oct = [-a, -b + k, -a, b - k, -a + k, b, a - k, b, a, b - k, a, -b + k, a - k, -b, -a + k, -b].map((v, i) => v + (i % 2 ? zc : cx)), near = (q: number, ax = a, bz = b): number[] => oct.map((v, i) => (i % 2 ? zc + (v - zc) * ((bz * q) / b) : cx + (v - cx) * ((ax * q) / a)));
  Face.ring(oct).forEach((f, i) => wall(g, hi, f, 29.1, 34.4, i % 2 ? [] : [A(f.len / 2, 1.04, 31.4, 33.1, { r: 0.32 })])); g.use(SKIN.carve); sweep(g, oct, true, hi ? [[0, 34.1], [0.14, 34.2], [0.46, 34.75], [0.5, 35.1], [0.2, 35.5], [0, 35.7]] : [[0, 34.1], [0.5, 34.9], [0, 35.7]]);
  g.use(SKIN.copper); const P: [number, number][] = hi ? [[1.04, 35.6], [0.98, 35.95], [0.98, 36.7], [0.92, 37.8], [0.78, 38.9], [0.54, 39.8], [0.2, 40.5]] : [[1, 35.6], [0.95, 37.4], [0.65, 39.5], [0.2, 40.5]]; for (let i = 0; i + 1 < P.length; i++) skirt(g, near(P[i]![0]), P[i]![1], near(P[i + 1]![0]), P[i + 1]![1]);
  g.lathe(cx, zc, hi ? [[0.8, 40.3], [0.62, 40.6], [0.62, 41.2], [0.85, 41.3], [0.8, 41.45], [0.3, 41.9], [0.12, 42], [0.02, 42.7]] : [[0.75, 40.3], [0.7, 41.3], [0.02, 42.6]], hi ? 8 : 4);
  for (const x of [-1, 1]) for (const z of [-1, 1]) { const out = front && (z > 0 || x === s); if (!front && x !== s) continue; shaft(g, hi, cx + x * 3.42, zc + z * 4.3, front ? 14 : 22, 32.9, 0.63, { foot: 1, cap: 0.7, step: front && out ? 1.7 : 0, segs: out ? 8 : 6 }); }
}
const pt = (f: Face, u: number, d: number): [number, number] => { const p = f.p(u, 0, d); return [p[0], p[2]]; };

/** The entrance: steps, three arches on clusters of columns, doors, and the balcony above. */
function porch(g: Geo, hi: boolean): void {
  const P = F(-10.1, 30.85, 10.1, 30.85), T = 2.1, c = 10.1, arcs = [[c - 6.7, 1.85], [c, 2.55], [c + 6.7, 1.85]] as const, n = hi ? 12 : 5;
  const out = [[0, 4.75], ...arcs.flatMap(([u, r]) => arch(u - r, 4.75, u + r, 4.75, r, n).slice(2).reverse()), [20.2, 4.75], [20.2, 10.4], [0, 10.4]] as [number, number][];
  g.use(STONE); sheet(g, P, out); sheet(g, P.back(-T), out); for (const x of [0, 20.2]) { const q = (d: number, v: number): V3 => P.p(x, v, d); if (x) g.quad(q(0, 4.75), q(-T, 4.75), q(-T, 10.4), q(0, 10.4)); else g.quad(q(-T, 4.75), q(0, 4.75), q(0, 10.4), q(-T, 10.4)); }
  g.use(SKIN.trim); for (const [u, r] of arcs) reveal(g, P, arch(u - r, 4.75, u + r, 4.75, r, n), 0, -T, true);
  if (hi) for (const [u, r] of arcs) { const w = r > 2 ? 1.36 : 1.02, e = 0.2; g.use(SKIN.carve); archivolt(g, P, u, 4.75, r, e, 0.13, n); g.use(STEP); archivolt(g, P, u, 4.75, r + e, w - e * 2, 0.07, n); g.use(SKIN.carve); archivolt(g, P, u, 4.75, r + w - e, e, 0.17, n, 4.75, true); }
  if (hi) { relief(g, P, c - 3.4, 8.8, c + 3.4, 9.5, 0.01, 0.12, 0.33, 0.6); for (const s of [-1, 1]) for (const [v, q] of [[5.05, 0.13], [5.4, 0.2], [5.85, 0.26], [6.35, 0.19]] as const) lump(g, P, c + s * 3.82, v, 0.02, q, 0.26, 0.24, 6); }
  // piers between the arches
  for (const [a, b] of [[0, 1.55], [5.25, 7.55], [12.65, 14.95], [18.65, 20.2]] as const) {
    const u = (a + b) / 2, w = b - a, k = w > 2 ? 3 : 2; g.use(SKIN.trim); const m = P.p(u, 0, -T / 2); g.box(m[0], 1.75, m[2], w + 0.12, 1.5, T + 0.24, 'y'); g.box(m[0], 2.5, m[2], w + 0.24, 0.2, T + 0.36); g.use(STONE); g.box(m[0], 3.45, m[2], w - 0.46, 1.75, T - 0.6, 'yY'); g.use(SKIN.trim); g.box(m[0], 4.68, m[2], w + 0.1, 0.16, T + 0.3); if (!hi) continue;
    cluster(g, hi, P.sub(0, 20.2, 0, -0.32), u, 2.6, 4.6, k, 0.27, 0, 0.5); cluster(g, hi, P.sub(0, 20.2, 0, -0.32).back(-T + 0.64), 20.2 - u, 2.6, 4.6, k, 0.27, 0, 0.5);
    for (const s of [-1, 1]) { if ((a === 0 && s < 0) || (b > 20 && s > 0)) continue; const e = P.p(u + s * (w / 2 - 0.26), 0, s < 0 ? -T + 0.45 : -0.45), q = s < 0 ? F(e[0], e[2], e[0], e[2] + T - 0.9) : F(e[0], e[2], e[0], e[2] - T + 0.9); cluster(g, hi, q, q.len / 2, 2.6, 4.6, 2, 0.27, 0, 0.5); }
  }
  g.use(SKIN.carve); if (hi) relief(g, P, 0.1, 9.56, 20.1, 10.12, 0.01, 0.12, 0.33, 0.56); g.use(SKIN.trim); sweep(g, [-10.1, 28.9, -10.1, 30.85, 10.1, 30.85, 10.1, 28.9], false, hi ? [[0, 10.1], [0.14, 10.14], [0.4, 10.34], [0.42, 10.55], [0, 10.6]] : [[0, 10.1], [0.42, 10.5], [0, 10.6]]);
  g.use(STEP); g.quad([-10.1, 10.6, 30.85], [10.1, 10.6, 30.85], [10.1, 10.6, 26.5], [-10.1, 10.6, 26.5]); g.use(SKIN.trim); balustrade(g, [-9.9, 30.65, 9.9, 30.65], false, 10.6, 1.15, 0.3, { gap: 0.52, pier: 3.3, lo: !hi }); g.quad([-9.5, 9.6, 25], [9.5, 9.6, 25], [9.5, 9.6, 28.8], [-9.5, 9.6, 28.8]);
  for (const x of [-9.65, -3.7, 3.7, 9.65]) { g.use(SKIN.trim); g.box(x, 11.35, 30.65, 0.8, 1.5, 0.8, 'y'); g.box(x, 12.15, 30.65, 0.96, 0.16, 0.96); }
  if (hi) (['ontario', 'canada', 'ontario', 'canada'] as FlagKind[]).forEach((k, i) => { for (const s of [-1, 1]) flagOnPole(g, s * (3.25 + i * 0.3), 12.2, 30.65 + (i % 2) * 0.22, 2.3 + (i % 2) * 0.25, 0.42, [0.8, 0.6], k); });
  // doors behind the arches
  const D = F(-9.5, 25, 9.5, 25), three = [-1.9, 0, 1.9]; wall(g, hi, D, 2, 9.6, [...each(three, (o) => A(9.5 + o, 1.6, 2.1, 5.2, { r: 0.13, deep: 0.34, fill: GL.lobby, m: 0, x: [0.86], open: o ? 0 : 2.62 })), ...each([2.8, 16.2], (u) => A(u, 2.4, 3.6, 5.6, { m: 1, x: [0.98], r: 0.4, fill: GL.warm }))]);
  const oak = { frame: OAK, glass: GL.lobby, pull: L.brass, panel: 0.75, rail: 0.13 }; if (hi) for (const o of three) if (o) doors(g, D.sub(9.5 + o - 0.79, 9.5 + o + 0.79, 2.1, -0.32), 0, 1.58, 2.62, 2, oak);
  // the middle one stands open into a small hall with the next doors at its back: whoever comes out of the house comes from its side (shared/encounter-places.ts)
  if (hi) {
    for (const s of [-1, 1]) for (const back of [false, true]) { const a: [number, number] = [s * 0.79, 24.66], b: [number, number] = [s * 0.9, 23.88], [p, q] = (s > 0) === back ? [a, b] : [b, a]; doors(g, F(p[0], p[1], q[0], q[1], 2.1), 0, 0.788, 2.62, 1, oak); }
    const X = 2.6, z0 = 22.1, z1 = 24.66, y0 = 2.106, y1 = 5.3; g.use(STEP); g.quad([-X, y0, z1], [X, y0, z1], [X, y0, z0], [-X, y0, z0]); g.use(SKIN.trim); g.quad([-X, y1, z0], [X, y1, z0], [X, y1, z1], [-X, y1, z1]);
    for (const f of [F(-X, z0, X, z0), F(-X, z1, -X, z0), F(X, z0, X, z1)]) sheet(g, f, rect(0, y0, f.len, y1)); const W = F(X, z1, -X, z1); sheet(g, W, [[0, y0], [X - 0.8, y0], [X - 0.8, 4.72], [X + 0.8, 4.72], [X + 0.8, y0], [2 * X, y0], [2 * X, y1], [0, y1]]); doors(g, F(-1.6, z0 + 0.03, 1.6, z0 + 0.03, 2.1), 0, 3.2, 2.62, 4, oak);
  }
  if (hi) for (const x of [-6.7, 0, 6.7]) { g.use(L.bronze); g.cylinder([x, 8.3, 27.4], [x, 9.6, 27.4], 0.02, 0.02, 4, false); g.lathe(x, 27.4, [[0.05, 7.5], [0.24, 7.65], [0.28, 8.15], [0.1, 8.35]], 6); g.use(L.letterWhite); g.lathe(x, 27.4, [[0.235, 7.7], [0.265, 8.1]], 6); }
  // steps: four, a landing, two, the pillars, seven more under the arches
  const Z = (z: number, x: number): Face => F(-x, z, x, z); g.use(STEP); steps(g, Z(37.1, 12.6), 0, 25.2, 0.12, 4, 0.1475, 0.4, 0, true); g.quad([-12.6, 0.71, 37.1], [12.6, 0.71, 37.1], [12.6, 0.71, 30.4], [-12.6, 0.71, 30.4]); steps(g, Z(33, 10.9), 0, 21.8, 0.71, 2, 0.145, 0.42); g.quad([-10.9, 1, 33], [10.9, 1, 33], [10.9, 1, 28.4], [-10.9, 1, 28.4]); steps(g, Z(26.4, 9.5), 0, 19, 1, 7, 0.158, 0.3, 0, false); g.quad([-9.5, 2.106, 26.4], [9.5, 2.106, 26.4], [9.5, 2.106, 24.6], [-9.5, 2.106, 24.6]);
  for (const x of [-12.6, 12.6]) { const s = Math.sign(x), a: V3 = [x, 0.1, 37.1], b: V3 = [x, 0.1, 30.4], u: V3 = [x, 0.71, 30.4], v: V3 = [x, 0.71, 37.1]; if (s > 0) g.quad(a, b, u, v); else g.quad(b, a, v, u); const X = s * 10.9, p: V3 = [X, 0.7, 33], q: V3 = [X, 0.7, 30.4], r: V3 = [X, 1, 30.4], t: V3 = [X, 1, 33]; if (s > 0) g.quad(p, q, r, t); else g.quad(q, p, t, r); }
  if (hi) for (const x of [-4.1, 4.1, -9.6, 9.6]) { rail(g, [[x, 0.16, 38.55], [x, 0.71, 37.1], [x, 0.71, 36.5]], 0.92, { metal: L.bronze, bars: 0, every: 1.6, r: 0.02 }); if (Math.abs(x) < 5) rail(g, [[x * 0.42, 1, 28.5], [x * 0.42, 2.1, 26.4], [x * 0.42, 2.1, 25.9]], 0.92, { metal: L.brass, bars: 0, every: 2.3, r: 0.02 }); }
}

/** The chamber above the entrance, its roof, and what stands behind it. */
function middle(g: Geo, hi: boolean): void {
  const W = F(-9.6, 26.6, 9.6, 26.6), c = 9.6, us = [c - 6.7, c, c + 6.7];
  wall(g, hi, W, 9.5, 31.9, us.flatMap((u) => [R(u, 4.4, 12.45, 17.4, { m: 1, x: [0.62], fill: GL.warm, bare: true, cross: true, deep: 0.6 }), A(u, 4.14, 18.4, 18.4, { fill: GL.warm, deep: 0.6 })]), { out: notched(19.2, 9.5, 31.9, 29.2, [[c - 3, c + 3]]) }); // no lintel shows: the carving lies over it
  for (const u of us) { if (!hi) continue; relief(g, W, u - 2.2, 17.42, u + 2.2, 18.36, 0.035, 0.16, 0.36, 0.9); g.use(SKIN.trim); archivolt(g, W, u, 18.4, 2.07, 0.42, 0.06, 14); g.use(SKIN.carve); archivolt(g, W, u, 18.4, 2.49, 0.42, 0.2, 14, 18.4, true); g.use(SKIN.trim); archivolt(g, W, u, 18.4, 2.91, 0.42, 0.3, 14, 18.4, true); }
  for (const u of [c - 3.35, c + 3.35, 0.45, 18.75]) cluster(g, hi, W, u, 11.9, 18.4, u < 1 || u > 18 ? 1 : 3, 0.27, 0.02, 0.95); g.use(SKIN.trim); slab(g, W, 0, 11.6, 19.2, 11.95, 0, 0.6, 'lr'); if (hi) for (const u of [c - 3.35, c + 3.35]) boss(g, W, circle(u, 21.6, 0.5, 8), 0, 0.42);
  courses(g, hi, [-9.6, 26.6, 9.6, 26.6], false, 0, [23], 0); if (hi) relief(g, W, 0.1, 23.3, 19.1, 27.35, 0.01, 0.19, 0.52, 1.35); for (const o of [-8.2, -4.1, 4.1, 8.2]) wheel(g, hi, W, c + o, 25.05, 1.08, 0.36, 0.04, 6); wheel(g, hi, W, c, 25.05, 1.18, 0.4, 0.04, 0, SKIN.carve); if (hi) relief(g, W, c - 0.72, 24.3, c + 0.72, 25.8, 0.16, 0.2, 0.2, 0.75);
  g.use(SKIN.carve); sweep(g, [-9.6, 26.6, 9.6, 26.6], false, hi ? [[0, 28.2], [0.12, 28.25], [0.14, 28.6], [0.5, 28.75], [0.55, 29.05], [0, 29.15]] : [[0, 28.2], [0.55, 28.9], [0, 29.15]], 0, false); g.use(SKIN.copper); for (const e of [[-9.6, 26.6, -3.1, 26.6], [3.1, 26.6, 9.6, 26.6]]) sweep(g, e, false, [[0, 31.75], [0.3, 31.85], [0.3, 32.1], [-0.6, 32.15]], 0, false);
  gable(g, hi, W, c - 3.05, c + 3.05, 29.1, 33.3, 38, 5.6, each([c - 1.65, c, c + 1.65], (u) => R(u, 1.15, 30, 32.05, { x: [0.5], bare: true })), { d: 0.12, ball: 1.4 });
  if (hi) { const G = W.sub(0, W.len, 0, 0.12); relief(g, G, c - 2.5, 32.45, c + 2.5, 33.25, 0.01, 0.12, 0.3, 0.8); relief(g, G, c - 0.9, 34.2, c + 0.9, 35.9, 0.01, 0.16, 0.24, 0.6); for (const s of [-1, 1]) { g.use(SKIN.carve); const p = G.p(c + s * 3.2, 0, -0.1); g.lathe(p[0], p[2], [[0.42, 31.9], [0.46, 34.3], [0.62, 34.5], [0.6, 34.9], [0.3, 35.6], [0.02, 36.3]], 7); } }
  // walls between the towers
  for (const f of [F(-16.9, 4.9, -16.9, 20.5), F(16.9, 20.5, 16.9, 4.9)]) { wall(g, hi, f, 0.1, 31.9, each([3.2, 7.8, 12.4], (u) => [R(u, 1.9, 2.4, 6, { m: 1, x: [0.66] }), A(u, 1.9, 8.4, 10.6, { m: 1, x: [0.98], r: 0.42 }), A(u, 2.3, 14.2, 18.6, { m: 1, x: [0.5, 0.98], r: 0.5, h: 0.25, fill: GL.warm }), R(u, 1.9, 23.8, 26.4, { m: 1 })])); const p = [...pt(f, 0, 0), ...pt(f, f.len, 0)]; courses(g, hi, p, false, 1.35, [7.5, 13, 22.8], 31.9); }
  // the great roof
  const y = 32, e: [number, number][] = [[-9.6, 26], [9.6, 26], [17.3, 20.4], [17.3, 5], [9.6, -1], [-9.6, -1], [-17.3, 5], [-17.3, 20.4]], P: V3 = [-3, 51.2, 12.4], Q: V3 = [3, 51.2, 12.4], E = (i: number): V3 => [e[i]![0], y, e[i]![1]]; slope(g, E(0), E(1), Q, P); slope(g, E(1), E(2), Q, Q); slope(g, E(2), E(3), Q, Q); slope(g, E(3), E(4), Q, Q); slope(g, E(4), E(5), P, Q); slope(g, E(5), E(6), P, P); slope(g, E(6), E(7), P, P); slope(g, E(7), E(0), P, P);
  if (hi) { hips(g, [[E(0), P], [E(1), Q], [E(2), Q], [E(3), Q], [E(4), Q], [E(5), P], [E(6), P], [E(7), P], [P, Q]], 0.34); for (const p of [P, Q]) spike(g, p, 1.9, 0.26); g.use(SKIN.copper); for (let x = -2.6; x < 2.7; x += 0.52) g.box(x, 51.55, 12.4, 0.09, 0.7, 0.05, 'y'); }
  // behind: two corner blocks, a low roof between them, the pair of chimneys
  for (const [x0, x1, n] of [[-17.5, -7.1, 0], [7.6, 17.6, 1]] as const) { const r = ringRect(x0, -25.4, x1, -4.9), q = ringRect(x0, -25.4, x1, -9.4); Face.ring(q).forEach((f, i) => { if (i !== 1) wall(g, hi, f, i === (n ? 0 : 2) ? 19 : 0.1, 28, i === (n ? 0 : 2) ? [] : [...court(f.len, i === 3 ? 3 : 4), ...each(spread(f.len, i === 3 ? 3 : 4, 0.6), (u) => A(u, 1.5, 21.5, 24.4, { r: 0.35 }))], { flat: i !== 3 }); }); courses(g, hi, q, true, 0, [13.2, 19.2], 28); pyramid(g, ringOffset(q, 0.5), 28.2, [(x0 + x1) / 2, 36, -17.4]); if (hi) { const o = ringOffset(q, 0.5), t: V3 = [(x0 + x1) / 2, 36, -17.4]; hips(g, [0, 1, 2, 3].map((i): [V3, V3] => [[o[i * 2]!, 28.2, o[i * 2 + 1]!], t])); spike(g, t, 1.4); } g.use(STONE); g.extrude(ringRect(x0, -9.5, x1, -4.8), 10, 27.4, { topMat: SKIN.slate }); void r; }
  wall(g, hi, F(7.6, -24.6, -7.1, -24.6), 0.1, 20, court(14.7, 4), { flat: true }); slope(g, [7.6, 20, -24.7], [-7.1, 20, -24.7], [-7.1, 32.4, -0.8], [7.6, 32.4, -0.8]); chimney(g, hi, 6.95, -22.6, 20.5, 43, 1.5); chimney(g, hi, -6.25, -22.9, 20.5, 43, 1.75);
  const K = ringRect(-3.6, -47.3, 4.4, -24.6); Face.ring(K).forEach((f, i) => { if (i % 2 === 0) wall(g, hi, f, 0.1, 17, court(f.len, 5), { flat: true }); }); g.use(SKIN.slate); { const f = F(-3.9, -47.3, -3.9, -24.6), b = F(4.7, -24.6, 4.7, -47.3); for (const q of [f, b]) slope(g, q.p(0, 17), q.p(q.len, 17), [0.4, 20.4, q.o[2] === f.o[2] ? -24.6 : -47.3], [0.4, 20.4, q.o[2] === f.o[2] ? -47.3 : -24.6]); }
}

/** Gabled stone dormer of the wings, flush with the wall below. */
function dormer(g: Geo, hi: boolean, K: typeof red, f: Face, u: number, back = 6): void {
  K.gable(g, hi, f, u - 1.9, u + 1.9, 18.45, 22.7, 26.3, back, [R(u, 2.5, 18.95, 21.2, { m: 1, x: [0.6], cross: true, bare: true })], { d: 0.14, ball: 0.9 }); if (hi) { const q = f.sub(0, f.len, 0, 0.14); g.use(SKIN.carve); sheet(g, q, arch(u - 1, 21.75, u + 1, 21.75, 1, 6).slice(2), [], 0.03); g.use(SKIN.trim); archivolt(g, q, u, 21.75, 1, 0.34, 0.09, 6, 21.75, true); } if (hi) for (const s of [-1, 1]) K.shaft(g, true, f.p(u + s * 1.95, 0, 0.14)[0], f.p(u + s * 1.95, 0, 0.14)[2], 17.6, 23.2, 0.24, { foot: 0.6, cap: 1.2, segs: 5 });
}

function wings(g: Geo, hi: boolean): void {
  // west wing
  const w = ringRect(-43.65, -21.7, -16.9, 6), fw = Face.ring(w), dw = [3.25, 9.35, 15.55, 21.65]; wall(g, hi, fw[1]!, 0.1, 21, dw.flatMap((u) => bay(u)), { out: notched(26.75, 0.1, 21, 18.5, dw.map((u) => [u - 1.85, u + 1.85] as const)) }); wall(g, hi, fw[3]!, 0.1, 21, court(26.7, 7), { flat: true }); for (const u of dw) dormer(g, hi, ROCK, fw[1]!, u); courses(g, hi, [-43.65, 6, -16.9, 6], false, 1.35, [7.3, 13.4, 18.35], 0); eave(g, hi, fw[1]!, 21, dw.map((u) => [u - 2.1, u + 2.1] as const)); courses(g, false, [-16.9, -21.7, -43.65, -21.7], false, 0, [13.4], 21);
  slope(g, [-44, 21.2, 6.5], [-16.9, 21.2, 6.5], [-16.9, 30.5, -8], [-52, 30.5, -8]); slope(g, [-16.9, 21.2, -22.2], [-44, 21.2, -22.2], [-52, 30.5, -8], [-16.9, 30.5, -8]);
  // east wing, with the glass band in its roof
  const e = ringRect(16.9, -21.3, 41, 5.9), fe = Face.ring(e), X = (x: number): number => x - 16.9; wall(g, hi, fe[1]!, 0.1, 19.4, [...each([19.8, 22, 24.9, 27.7, 30.3, 33, 36.6, 39.3], (x) => R(X(x), 1.45, 13.9, 16.8, { x: [0.62] })), ...each([22.2, 26.6, 31.7], (x) => [A(X(x), 2.4, 8.4, 10.7, { m: 1, x: [0.98], r: 0.5, h: 0.22 }), R(X(x), 2.4, 2.2, 6, { m: 1, x: [0.66] })]), ...each([36.4, 39.2], (x) => [A(X(x), 1.9, 8.4, 10.8, { m: 1, x: [0.98], r: 0.42, h: 0.2 }), R(X(x), 1.9, 2.2, 6, { m: 1, x: [0.66] })])]); wall(g, hi, fe[3]!, 0.1, 19.4, court(24.1, 6), { flat: true }); courses(g, hi, [16.9, 5.9, 41, 5.9], false, 1.35, [7.3, 13.5], 19.4); courses(g, false, [41, -21.3, 16.9, -21.3], false, 0, [13.5], 19.4);
  const T: V3 = [32, 31.4, -7.5], b: V3[] = [[21, 19.6, -21.8], [21, 19.6, 6.4], [43, 19.6, 6.4], [43, 19.6, -21.8]], at = (i: number, t: number): V3 => b[i]!.map((v, k) => v + (T[k]! - v) * t) as V3; for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; slope(g, at(i, 0), at(j, 0), at(j, 0.44), at(i, 0.44)); slope(g, at(i, 0.44), at(j, 0.44), at(j, 0.69), at(i, 0.69), GL.clear); slope(g, at(i, 0.69), at(j, 0.69), T, T); if (hi) { hips(g, [[at(i, 0), at(i, 0.98)], [at(i, 0.44), at(j, 0.44)], [at(i, 0.69), at(j, 0.69)]]); g.use(L.frameDark); for (let q = 1; q < 9; q++) { const p = (t: number): V3 => at(i, t).map((v, k) => v + ((at(j, t)[k]! - v) * q) / 9) as V3; beam(g, p(0.44), p(0.69), 0.07, 0.06, [0, 1, 0], false); } } } if (hi) spike(g, T, 1.6);
  slope(g, [16.9, 19.5, 6.4], [25, 19.5, 6.4], [25, 26.6, -7.6], [16.9, 26.6, -7.6]); slope(g, [25, 19.5, -21.8], [16.9, 19.5, -21.8], [16.9, 26.6, -7.6], [25, 26.6, -7.6]);
  // round corner rooms where the wings meet the middle
  for (const s of [-1, 1]) { const n = hi ? 10 : 6, x = s * 18.2, z = 7.2, r = Array.from({ length: n }, (_, i) => { const a = Math.PI + (i / n) * Math.PI * 2; return [x + Math.cos(a) * 2.7, z - Math.sin(a) * 2.7]; }).flat(); Face.ring(ccw(r)).forEach((f) => { if (f.nz > -0.35 && f.nx * s > -0.6) wall(g, hi, f, 0.1, 7.3, [R(f.len / 2, 0.95, 2.7, 5.7, { x: [0.62] })]); }); g.use(SKIN.trim); g.lathe(x, z, [[2.66, 7], [2.95, 7.25], [2.95, 7.5]], n); g.use(SKIN.slate); g.lathe(x, z, [[3, 7.5], [0.1, 9.4]], n); }
  // the block between the east wing and its pavilion
  const k = ringRect(41, -3, 47.7, 12.9), fk = Face.ring(k); [0, 1].forEach((i) => { const f = fk[i]!; if (i) wall(g, hi, f, 0.1, 21.5, each([2.45, 4.35], (u) => [R(u, 1.1, 2.5, 5.9, { x: [0.62] }), R(u, 1.1, 8.7, 11.9, { x: [0.62] }), R(u, 1.1, 14.1, 17, { x: [0.62] }), R(u, 1.1, 19.2, 20.4)])); else wall(g, hi, f, 0.1, 21.5, each([12.4], (u) => [R(u, 1.3, 2.5, 5.9), A(u, 1.3, 8.7, 11), R(u, 1.3, 14.1, 17)])); }); courses(g, hi, [41, -3, 41, 12.9, 47.7, 12.9], false, 1.35, [7.3, 13.5, 18.4], 21.5); hipped(g, hi, 40.5, -3, 48, 13.4, 21.7, 27.2, [47.5, 0, 47.5, 7], 0); stack(g, hi, 46.4, -2.2, 2.5, 1.7, 18, 32.6);
}

/** The two pavilions at the ends of the south front. */
function pavilions(g: Geo, hi: boolean): void {
  { // west: rebuilt after the fire, redder, one storey more
    const { wall: wa, courses: co, shaft: sh, gable: ga, hipped: hp } = red, r = ringRect(-59.4, -3.8, -43.6, 18.3), f = Face.ring(r), B = F(-55.8, 19.2, -46.2, 19.2), c = 4.8, side = (u: number): Op[] => [R(u, 1.3, 2.3, 6.4, { x: [0.66] }), R(u, 1.3, 9, 11.9, { x: [0.62] }), A(u, 1.3, 13.6, 16.3, { r: 0.36 }), R(u, 1.25, 19.2, 21.1), A(u, 1.05, 23.9, 24.6, { r: 0.24, bare: true })];
    wa(g, hi, f[0]!, 0.1, 25.6, each(spread(22.1, 7, 1), side), { plain: true }); wa(g, hi, f[2]!, 0.1, 25.6, [...each([2.2, 5.2, 8.2], side), ...each([12, 15, 18], (u) => R(u, 1.25, 22.2, 24.2))], { plain: true }); wa(g, hi, f[1]!, 0.1, 25.6, each([1.8, 14.1], side)); wa(g, hi, f[3]!, 20, 25.6, []);
    wa(g, hi, B, 0.1, 25.6, [...each([c - 2, c + 2], (u) => [R(u, 1.5, 2.3, 6.6, { x: [0.66] }), R(u, 3.06, 8.5, 11.9, { m: 1, x: [0.6], cross: true }), A(u, 3.06, 13.75, 16.35, { m: 1, x: [0.5, 0.98], cross: true, r: 0.32, h: 0.24, bare: true })]), ...each([c - 3.15, c - 1.05, c + 1.05, c + 3.15], (u) => R(u, 1.5, 19.05, 21.1, { x: [0.5] })), ...each([-3.2, -1.6, 0, 1.6, 3.2], (o) => A(c + o, 1.05, 23.6, 24.9, { r: 0.24, bare: true }))]);
    g.use(RED); for (const s of [0, 1]) { const u = s ? 9.6 : 0; if (s) g.quad(B.p(u, 0.1, 0), B.p(u, 0.1, -0.9), B.p(u, 25.6, -0.9), B.p(u, 25.6, 0)); else g.quad(B.p(u, 0.1, -0.9), B.p(u, 0.1, 0), B.p(u, 25.6, 0), B.p(u, 25.6, -0.9)); }
    if (hi) { for (const s of [-2, 2]) { relief(g, B, c + s - 1.5, 12.5, c + s + 1.5, 13.5, 0.01, 0.14, 0.25, 0.95); g.use(L.bronze); const q = B.sub(0, 9.6, 0, 0.5); rail(g, [q.p(c + s - 1.2, 2.2), q.p(c + s + 1.2, 2.2)], 0.95, { metal: L.frameDark, bars: 1, every: 0.4, r: 0.014 }); g.use(SKIN.trim); slab(g, B, c + s - 1.3, 1.9, c + s + 1.3, 2.2, 0, 0.6); } relief(g, B, 0.7, 21.5, 8.9, 22.35, 0.01, 0.13, 0.33, 0.85); for (const u of [c - 2.1, c, c + 2.1]) cluster(g, true, B, u, 19, 21.2, 1, 0.17); for (const o of [-2.4, -0.8, 0.8, 2.4]) cluster(g, true, B, c + o, 23.55, 24.95, 1, 0.13); }
    const path = [-55.8, 18.3, -55.8, 19.2, -46.2, 19.2, -46.2, 18.3]; for (const [p, cl] of [[r, true], [path, false]] as const) co(g, hi, [...p], cl, 1.35, [8, 18.5], 23.2); g.use(SKIN.carve); sweep(g, r, true, [[0, 25.1], [0.42, 25.4], [0.64, 25.55], [0.64, 25.86], [0.3, 25.9]], 0, false);
    ga(g, hi, B, 0.4, 9.2, 25.6, 27, 33.3, 8, each([c - 1.3, c, c + 1.3], (u) => A(u, 0.8, 27.6, 29, { r: 0.24, bare: true })), { d: 0.05, ball: 1.1 }); if (hi) relief(g, B, c - 1.1, 30, c + 1.1, 31.3, 0.06, 0.14, 0.24, 0.65); for (const s of [-1, 1]) sh(g, hi, -51 + s * 4.75, 19.15, 0.1, 28.8, 0.49, { step: 1.7, cap: 1, segs: 8 }); for (const x of [-59.2, -43.8]) sh(g, hi, x, 18.1, 0.1, 25.4, 0.45, { segs: 6 });
    hp(g, hi, -59.9, -4.3, -43.1, 18.8, 25.85, 38, [-51.7, 3.7, -51.7, 12]);
  }
  { // east
    const r = ringRect(47.7, -3.8, 63, 18.7), f = Face.ring(r), B = F(50.4, 19.65, 60.1, 19.65), c = 4.85, side = (u: number): Op[] => [R(u, 1.5, 2.6, 6.8, { x: [0.66] }), R(u, 1.5, 9, 12.2, { x: [0.62] }), A(u, 1.5, 14.2, 16.4, { x: [0.98], r: 0.4 }), R(u, 1.4, 19.6, 22, { x: [0.6] })];
    wall(g, hi, f[2]!, 0.1, 23.5, each(spread(22.5, 6, 1), side), { plain: true }); wall(g, hi, f[0]!, 0.1, 23.5, each([18.6, 21], (u) => side(u).slice(0, 4))); wall(g, hi, f[1]!, 0.1, 23.5, []); wall(g, hi, f[3]!, 19, 23.5, []);
    wall(g, hi, B, 0.1, 23.5, [...each([c - 2.2, c + 2.2], (u) => [R(u, 1.9, 2.6, 6.85, { m: 1, x: [0.66] }), R(u, 1.8, 8.8, 12.2, { m: 1, x: [0.62] }), A(u, 2.3, 14.3, 15.95, { m: 1, x: [0.98], r: 0.45, h: 0.22 })]), ...each([c - 2.3, c, c + 2.3], (u) => A(u, 1.37, 19.2, 22.2, { x: [0.5, 0.98], bare: true }))]);
    g.use(STONE); for (const s of [0, 1]) { const u = s ? B.len : 0; if (s) g.quad(B.p(u, 0.1, 0), B.p(u, 0.1, -0.95), B.p(u, 23.5, -0.95), B.p(u, 23.5, 0)); else g.quad(B.p(u, 0.1, -0.95), B.p(u, 0.1, 0), B.p(u, 23.5, 0), B.p(u, 23.5, -0.95)); }
    if (hi) { for (const s of [-2.2, 2.2]) { relief(g, B, c + s - 1.5, 12.85, c + s + 1.5, 13.85, 0.01, 0.14, 0.25, 0.95); const q = B.sub(0, B.len, 0, 0.4); rail(g, [q.p(c + s - 1.1, 8.62), q.p(c + s + 1.1, 8.62)], 0.8, { metal: L.frameDark, bars: 1, every: 0.4, r: 0.014 }); } for (const u of [c - 1.15, c + 1.15, c - 3.45, c + 3.45]) cluster(g, true, B, u, 19.1, 22.3, 1, 0.2); g.use(SKIN.carve); for (const o of [-2.3, 0, 2.3]) archivolt(g, B, c + o, 22.35, 0.72, 0.42, 0.18, 8, 22.35, true); }
    const path = [50.4, 18.7, 50.4, 19.65, 60.1, 19.65, 60.1, 18.7]; courses(g, hi, r, true, 1.35, [8.4, 18.6], 23.5); courses(g, hi, path, false, 1.35, [8.4, 18.6], 0);
    gable(g, hi, B, 0.55, 9.15, 23.5, 26, 32.2, 8, [], { d: 0.05, ball: 1.1 }); if (hi) relief(g, B, c - 1.9, 27.2, c + 1.9, 28.6, 0.06, 0.16, 0.27, 0.7); for (const s of [-1, 1]) shaft(g, hi, 55.25 + s * 4.75, 19.6, 7.2, 26, 0.49, { foot: 1.2, step: 1.7, cap: 0.95, segs: 8 }); for (const x of [47.9, 62.8]) shaft(g, hi, x, 18.5, 0.1, 23.3, 0.45, { segs: 6 });
    hipped(g, hi, 47.2, -4.3, 63.5, 19.2, 23.75, 37, [55.3, 3.7, 55.3, 12]); stack(g, hi, 57.6, 2, 1.7, 2.6, 28, 36);
  }
}

/** Long sides towards the crescents: a gable over the carriage porch, a row of dormers, the pavilion at the north end. s = -1 west, 1 east. */
function side(g: Geo, hi: boolean, s: number): void {
  const X = (x: number): number => (s < 0 ? x : -x + 2.1), f2 = (x0: number, z0: number, x1: number, z1: number): Face => (s < 0 ? F(X(x0), z0, X(x1), z1) : F(X(x1), z1, X(x0), z0)), K = s < 0 ? red : ROCK, ring = (x0: number, z0: number, x1: number, z1: number): number[] => ringRect(Math.min(X(x0), X(x1)), z0, Math.max(X(x0), X(x1)), z1), outer = (r: number[]): Face => Face.ring(r)[s < 0 ? 0 : 2]!, inner = (r: number[]): Face => Face.ring(r)[s < 0 ? 2 : 0]!, line = (f: Face): number[] => [...pt(f, 0, 0), ...pt(f, f.len, 0)];
  const V = (x: number, y: number, z: number): V3 => [X(x), y, z], two = (a: V3, b: V3, c: V3, d: V3): void => { if (s < 0) slope(g, a, b, c, d); else slope(g, b, a, d, c); };
  // wing with four dormers
  const w = ring(-61.7, -37.5, -43.6, -3.8), o = f2(-61.7, -37.5, -61.7, -22), n4 = spread(15.5, 4); K.wall(g, hi, o, 0.1, 20, n4.flatMap((u) => [R(u, 1.7, 2.2, 6, { m: 1, x: [0.66] }), A(u, 1.7, 8.35, 10.8, { m: 1, x: [0.98], r: 0.4 }), R(u, 1.7, 13.9, 16.8, { m: 1, x: [0.62] })]), { plain: true, out: notched(15.5, 0.1, 20, 18.45, n4.map((u) => [u - 1.5, u + 1.5] as const)) }); for (const u of n4) { K.gable(g, hi, o, u - 1.55, u + 1.55, 18.4, 21.8, 24.6, 5, [A(u, 1.9, 18.8, 20.4, { m: 1, x: [0.98], cross: true, r: 0.36, bare: true })], { d: 0.12, ball: 0.8 }); }
  K.courses(g, hi, line(o), false, 1.35, [7.3, 13.4, 18.3], 0); K.eave(g, hi, o, 20, n4.map((u) => [u - 1.6, u + 1.6] as const)); const q = inner(w); K.wall(g, hi, q, 0.1, 20, court(q.len, 6), { flat: true }); K.courses(g, false, line(q), false, 0, [13.4], 20);
  two(V(-62.1, 20.2, -40), V(-62.1, 20.2, -4), V(-52.4, 29.8, -4), V(-52.4, 29.8, -46)); two(V(-43.2, 20.2, -4), V(-43.2, 20.2, -40), V(-52.4, 29.8, -46), V(-52.4, 29.8, -4)); if (hi) hips(g, [[V(-52.4, 29.85, -4), V(-52.4, 29.85, -46)]]);
  // gable over the carriage porch
  const c = ring(-64.7, -22, -50, -3.9), G = outer(c), m = G.len / 2, u3 = [m - 5.6, m, m + 5.6]; K.wall(g, hi, G, 0.1, 20, [...each([u3[0]!, u3[2]!], (u) => [R(u, 2, 2.2, 6, { m: 1, x: [0.66] }), A(u, 2, 13.6, 16, { m: 1, x: [0.98], r: 0.42 })]), R(m, 1.8, 0.3, 3.1, { fill: OAK }), A(m, 2.9, 12, 17.2, { m: 1, x: [0.45, 0.98], cross: true, r: 0.55, h: 0.25, fill: GL.warm })], { plain: true }); K.gable(g, hi, G, 0.2, G.len - 0.2, 20, 20.2, 28.6, 12.3, [...each([m - 4.6, m - 3.1, m + 3.1, m + 4.6], (u) => R(u, 0.95, 18.95 + 1.6, 22.2, { bare: true })), ...each([m], (u) => A(u, 1.5, 21, 24, { r: 0.4, bare: true }))], { ball: 1.2 });
  const cr = Face.ring(c); for (const i of [1, 3]) { const f = cr[i]!, u = (s < 0) === (i === 1) ? 1.5 : f.len - 1.5; K.wall(g, hi, f, 0.1, 20, [R(u, 1.2, 2.4, 5.8), A(u, 1.2, 8.4, 10.8), R(u, 1.2, 13.9, 16.6)]); } K.courses(g, hi, c, true, 1.35, [18.6], 0);
  // carriage porch: arches for the cars from north to south, one outwards
  const p = ring(-73.7, -15.8, -64.6, -4.2), pf = Face.ring(p), deck = 8.6; pf.forEach((f, i) => { if (i === (s < 0 ? 2 : 0)) return; const u = f.len / 2, r = i % 2 ? 3.1 : 3.4, a = arch(u - r, 0.1, u + r, 3.2, r, hi ? 10 : 4), out = [[0, 0.1], ...a.slice(0, 1), ...a.slice(2).reverse(), a[1]!, [f.len, 0.1], [f.len, deck], [0, deck]] as [number, number][]; g.use(s < 0 ? RED : STONE); sheet(g, f, out); sheet(g, f.back(-1.3), out); g.use(SKIN.trim); reveal(g, f, a, 0, -1.3, true); if (hi) { archivolt(g, f, u, 3.2, r, 0.6, 0.06, 10); g.use(SKIN.carve); archivolt(g, f, u, 3.2, r + 0.6, 0.3, 0.18, 10, 3.2, true); } });
  g.use(SKIN.trim); const pd = s < 0 ? [X(-64.7), -15.8, X(-73.7), -15.8, X(-73.7), -4.2, X(-64.7), -4.2] : [X(-64.7), -4.2, X(-73.7), -4.2, X(-73.7), -15.8, X(-64.7), -15.8]; sweep(g, pd, false, [[0, 7.7], [0.3, 8.1], [0.3, 8.5], [0, 8.7]], 0, false); balustrade(g, ringPath(pd, -0.25), false, 8.7, 1.4, 0.3, { gap: 0.8, pier: 3.6, lo: true }); g.use(M.granite); g.cap(p, 8.65); g.cap(p, 7.6, false); if (hi) for (let i = 0; i < 4; i++) { const x = p[i * 2]!, z = p[i * 2 + 1]!; if (Math.abs(x) > 70) K.stack(g, false, x - Math.sign(x) * 0.5, z + (i === 0 || i === 3 ? 0.5 : -0.5), 1.5, 1.5, 0.1, 10.9); }
  // north pavilion: steep roof, gables to the crescent and to the north, two chimneys
  const N = ring(-64.7, -59.7, -40.8, -37.5), nf = Face.ring(N), no = outer(N), nn = nf[3]!, ni = inner(N), nu = (x: number): number => (s < 0 ? -40.8 - x : x + 64.7) * 1; K.wall(g, hi, no, 0.1, 20.4, each([4.4, 11.1, 17.8], (u) => [R(u, 2.2, 2.2, 6, { m: 1, x: [0.66] }), A(u, 2.2, 8.4, 10.6, { m: 1, x: [0.98], r: 0.45 }), R(u, 2.2, 13.9, 16.8, { m: 1, x: [0.62] })]), { plain: true }); K.wall(g, hi, nn, 0.1, 20.4, each([nu(-61.4), nu(-55.6), nu(-49.8), nu(-45.6)], (u) => [R(u, 1.9, 2.2, 6, { m: 1, x: [0.66] }), A(u, 1.9, 8.4, 10.7, { m: 1, x: [0.98], r: 0.42 }), R(u, 1.9, 13.9, 16.8, { m: 1, x: [0.62] })]), { plain: true }); K.wall(g, hi, ni, 0.1, 20.4, court(ni.len, 4), { flat: true }); K.wall(g, hi, nf[1]!, 0.1, 20.4, []); K.courses(g, hi, N, true, 1.35, [7.3, 13.4], 20.4);
  K.gable(g, hi, no, 5.2, 17, 20.4, 21.2, 30, 13, [A(11.1, 1.3, 23.4, 25.6, { r: 0.34, bare: true }), ...each([8.9, 13.3], (u) => R(u, 1.2, 21.7, 23.4, { bare: true }))], { ball: 1.2, d: 0.05 }); const gn = nu(-47.7); K.gable(g, hi, nn, gn - 4.6, gn + 4.6, 20.4, 21, 28.6, 9, [A(gn, 1.5, 21.8, 24, { r: 0.4, bare: true })], { ball: 1.1, d: 0.05 }); K.hipped(g, hi, Math.min(X(-65.2), X(-40.3)), -60.2, Math.max(X(-65.2), X(-40.3)), -37, 20.6, 30.4, [X(s < 0 ? -57 : -48), -48.4, X(s < 0 ? -48 : -57), -48.4], 1.3); K.stack(g, hi, X(-55.2), -58.4, 2.6, 1.8, 18, 35); K.stack(g, hi, X(-63), -52, 1.7, 2.6, 18, 34);
  // small porch on columns at the corner towards the college
  if (s < 0) { const W = -65.1, E = -59.6, Y = 2.3, z = -62.8; g.use(RED); g.extrude(ringRect(W, z, E, -59.7), 0.1, Y, { topMat: STEP }); g.use(SKIN.trim); for (const [x, q] of [[W + 0.4, z + 0.4], [-62.35, z + 0.4], [E - 0.4, z + 0.4], [W + 0.4, -60.1]] as const) { g.box(x, Y + 0.5, q, 0.7, 1, 0.7, 'y'); g.lathe(x, q, [[0.26, Y + 1], [0.23, 5.5], [0.42, 6]], hi ? 9 : 4); } g.box((W + E) / 2, 6.4, z + 0.4, E - W, 0.85, 0.75); g.box(W + 0.4, 6.4, -61, 0.75, 0.85, 2.7); slope(g, [W - 0.3, 6.8, z - 0.3], [W - 0.3, 6.8, -59.7], [-63.4, 9, -59.7], [-63.4, 9, -59.8]); slope(g, [E + 0.3, 6.8, z - 0.3], [W - 0.3, 6.8, z - 0.3], [-63.4, 9, -59.75], [E + 0.3, 9, -59.75]); g.use(STEP); steps(g, F(E, -61.5 + 1.2, E, z), 0, 2.4, 0.12, 12, 0.18, 0.3, 0, true); }
  // stair turret in the corner of the court
  const tx = X(-40.4), tz = -47, tn = hi ? 10 : 6, t = ccw(Array.from({ length: tn }, (_, i) => { const a = (i / tn) * Math.PI * 2; return [tx + Math.cos(a) * 4.3, tz + Math.sin(a) * 4.3]; }).flat()); Face.ring(t).forEach((f, i) => { if (f.nx * -s > -0.3) K.wall(g, hi, f, 0.1, 21.5, [R(f.len / 2, 0.9, 3 + (i % 3) * 0.9, 5 + (i % 3) * 0.9), R(f.len / 2, 0.9, 10 + (i % 3) * 0.9, 12.4 + (i % 3) * 0.9), R(f.len / 2, 0.9, 17.6, 19.6)], { flat: true }); }); K.courses(g, hi, t, true, 0, [16.6], 21.5); g.use(SKIN.slate); g.lathe(tx, tz, [[4.9, 21.7], [0.05, 27.4]], hi ? 12 : 6); if (hi) spike(g, [tx, 27.3, tz], 1.2);
}
/** An open path moved sideways, right of its direction for positive d. */
const ringPath = (p: number[], d: number): number[] => { const o = ringOffset(p, d), n = p.length; return [p[0]!, o[1]! * 0 + p[1]! + (o[3]! - p[3]!), ...o.slice(2, n - 2), p[n - 2]!, p[n - 1]! + (o[n - 3]! - p[n - 3]!)]; };

const NORTH = [-19.7, -73.8, -24.2, -71.8, -25.4, -68.7, -24.2, -65.6, -19.7, -63.7, -19.5, -56.5, -16.8, -56.6, -16.8, -47.4, 15.9, -46.8, 15.9, -56.6, 18.6, -56.6, 18.9, -63.6, 23.4, -65.6, 24.6, -68.6, 23.4, -71.7, 18.9, -73.6, 18.2, -91.1, 16.7, -91.1, 16.7, -92.7, 7, -92.7, 7, -91.1, -6, -91.1, -6, -92.8, -15.8, -92.8, -15.8, -91.1, -18.5, -91.1];
/** The library and offices behind the court, begun in 1909: four storeys under a flat roof. */
function north(g: Geo, hi: boolean): void {
  const fs = Face.ring(NORTH); fs.forEach((f, i) => {
    const w = f.len, door = Math.abs(f.o[2] + 91.1) < 0.1 && w > 12, back = f.nz > 0.7, n = w < 2.6 ? 0 : Math.max(1, Math.round(w / 2.35) - (w > 5 ? 1 : 0)), us = spread(w, n, w > 5 ? 0.7 : 0);
    if (door) { const c = w / 2; red.wall(g, hi, f, 0.1, 23, [A(c, 3.6, 0.3, 3.2, { deep: 1.2, m: 1, x: [0.98], r: 0.6, h: 0.35, fill: GL.lobby, bare: true }), ...each([c - 4.2, c + 4.2], (u) => [A(u, 1.3, 1.6, 3.2, { r: 0.35 }), R(u, 1.5, 7.2, 9.8, { x: [0.62] })]), ...each([c - 3.4, c, c + 3.4], (u) => A(u, 2.2, 11.4, 18.6, { m: 1, x: [0.45, 0.6, 0.98], r: 0.5 })), R(c, 3, 7.4, 9.8, { m: 2 })]); if (hi) { for (const s of [-1.7, 1.7]) for (const e of [1]) cluster(g, true, f, c + s * e, 11.3, 18.6, 3, 0.2); relief(g, f, c - 0.8, 6.2, c + 0.8, 7.3, 0.02, 0.2, 0.22, 0.55); archivolt(g, f, c, 3.2, 2.75, 0.45, 0.3, 14, 3.2, true); } }
    else { red.wall(g, hi, f, 0.1, 23, each(us, (u) => [R(u, 1.12, 1.9, 4.6, { x: [0.62] }), R(u, 1.12, 7.1, 9.8, { x: [0.62] }), R(u, 1.12, 11.6, 15.3, { x: [0.62] }), A(u, 1.12, 17.2, 20, { r: 0.42, x: [0.5], bare: true })]), { flat: f.nz > -0.5, plain: true, seed: 900 + i }); if (hi && !back && f.nz < -0.5) for (const u of us) { g.use(SKIN.carve); slab(g, f, u - 0.5, 15.75, u + 0.5, 16.95, 0, 0.05); } }
  });
  red.courses(g, hi, NORTH, true, 1.2, [5.7, 10.7], 23); g.use(RED); const inn = ringOffset(NORTH, -0.4); sweep(g, NORTH, true, [[0, 23], [0, 24.4], [-0.4, 24.4], [-0.4, 23.1]], 0, false); g.use(M.concreteDark); g.cap(inn, 23.1);
  for (const [f, u, w] of [[fs.find((q) => Math.abs(q.o[2] + 91.1) < 0.1 && q.len > 12)!, 6.5, 9]] as const) { red.gable(g, hi, f, u - w / 2, u + w / 2, 24.3, 24.4, 26.4, 0.5, [], { d: 0.05, slate: false }); g.use(RED); for (const s of [-1, 1]) { const p = f.p(u + (s * w) / 2, 0, -0.4); g.box(p[0], 25.3, p[2], 1, 2.8, 1, 'y'); } }
  for (const [x, z] of [[-21.2, -68.7], [20.4, -68.6]] as const) { g.use(RED); g.box(x, 25.2, z, 1, 2.4, 9, 'y'); for (const e of [-1, 1]) g.box(x, 26, z + e * 4.5, 1.3, 3, 1, 'y'); }
  g.use(L.panelGrey); g.box(6, 24.6, -60, 7, 3, 6, 'y'); g.box(-8, 24.2, -66, 5, 2.2, 8, 'y');
}

function build(hi: boolean): Geo {
  const g = new Geo(); for (const s of [-1, 1]) { tower(g, hi, s, true); tower(g, hi, s, false); side(g, hi, s); } middle(g, hi); porch(g, hi); wings(g, hi); pavilions(g, hi); north(g, hi); return clean(g);
}

const at = worldRing(OX, OZ, YAW), B = (x0: number, z0: number, x1: number, z1: number): number[] => at(ringRect(x0, z0, x1, z1));
export const legislature: LandmarkDef = {
  id: 'legislature', name: 'Ontario Legislative Building',
  blurb: 'Richard Waite’s Romanesque pile of 1893, in pinkish-brown sandstone from the Credit Valley. The west side burned in 1909 and came back a storey higher; the domes have never matched it.',
  x: OX, z: OZ, yaw: YAW, clear: [B(-76, -94, 78, 32)], view: lookFrom(-7, 866, -7.6, 762),
  build() {
    const c: [number, number, number] = [1, 0.78, 0.52], up = (x: number, z: number): { pos: V3; color: [number, number, number]; intensity: number; range: number; dir: V3; cone: number } => ({ pos: [x, 0.9, z], color: c, intensity: 44, range: 46, dir: [0, 0.94, -0.34], cone: 0.8 });
    return { geo: build(true), far: build(false), lights: [...[-6.7, 0, 6.7].map((x) => ({ pos: [x, 7.4, 27.4] as V3, color: c, intensity: 15, range: 11, dir: [0, -1, 0.3] as V3, cone: 1.25 })), up(-13.6, 38), up(13.6, 38), up(-51, 28), up(55, 28)],
      solid: [at([-17.9, -5, -17.9, 30.5, -9.45, 30.5, -9.45, 25, 9.45, 25, 9.45, 30.5, 17.9, 30.5, 17.9, -5]), B(-17.5, -25.4, 17.6, -4.9), B(-3.6, -47.3, 4.4, -25.3), at(NORTH), B(-43.7, -21.7, -16.8, 6), B(16.8, -21.3, 41.1, 5.9), B(41, -3, 47.8, 12.9), at([-59.4, -3.9, -59.4, 18.3, -55.9, 18.3, -55.9, 19.5, -46.1, 19.5, -46.1, 18.3, -43.6, 18.3, -43.6, -3.9]), at([47.7, -3.9, 47.7, 18.7, 50.2, 18.7, 50.2, 19.9, 60.3, 19.9, 60.3, 18.7, 63, 18.7, 63, -3.9]), B(-61.7, -37.6, -43.6, -3.7), B(45.7, -37.6, 63.8, -3.7), B(-64.7, -22, -61.6, -3.9), B(63.7, -22, 66.8, -3.9), B(-64.7, -59.7, -40.8, -37.5), B(42.9, -59.7, 66.8, -37.5), B(-65.1, -62.8, -59.6, -59.6), ...[[-10.2, -8.45], [-4.95, -2.45], [2.45, 4.95], [8.45, 10.2]].map(([a, b]) => B(a!, 28.6, b!, 31)), ...[-1, 1].flatMap((s) => [-15.8, -5.7].map((z) => { const x = s < 0 ? -73.7 : 74.3; return B(x, z, x + 1.5, z + 1.5); }))] };
  },
};
