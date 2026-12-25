/**
 * Exam Centre on McCaul and Orde Street: a works building of 1931 in brown-yellow brick, narrow windows in groups of three between piers, pavilions with small tiles at the corners,
 * a round-windowed stair tower on McCaul Street, and north of it the plainer half with broad windows and the new door. After two photographs.
 */
import { Geo } from '../../core/geo.ts';
import { defineMaterial, M } from '../../core/materials.ts';
import { panes, plain } from './campus-modern.ts';
import { ccw, Face, ringRect, shift, slab, sweep } from './kit.ts';
import { GL, litGlass } from './mats.ts';
import type { LandmarkBuild, LandmarkDef } from './types.ts';

const E = {
  brick: defineMaterial('exam.brick', { color: [0.455, 0.398, 0.295], rough: 0.92, tex: 'brick_buff', texSize: 2.6 }),
  stone: defineMaterial('exam.stone', { color: [0.6, 0.555, 0.455], rough: 0.88, tex: 'limestone' }),
  tile: defineMaterial('exam.tile', { color: [0.74, 0.7, 0.6], rough: 0.5 }),
  bar: defineMaterial('exam.bar', { color: [0.085, 0.1, 0.1], rough: 0.5, metal: 0.3 }),
  door: defineMaterial('exam.door', { color: [0.34, 0.135, 0.075], rough: 0.6, tex: 'wood_planks' }),
} as const;
const X = -228.5, Z = 1125, x0 = -17, x1 = 17.3, z0 = -32.6, z1 = 32.7, TOP = 13.6, D = 0.26;
/** Sills and heads of the four rows: half basement, tall main floor, two floors above. */ const ROWS = [[0.9, 2.75], [3.95, 6.7], [7.85, 9.8], [10.85, 12.75]] as const;
const mod = (n: number): number => { const s = Math.sin(n * 91.7) * 43758.5; return s - Math.floor(s); };

/** Group of n windows between u0 and u1, a thin pilaster between them that runs through three floors. `door` = the window of the basement that is a door. */
function group(g: Geo, hi: boolean, f: Face, u0: number, u1: number, n: number, seed: number, o: { tiles?: boolean; top?: number; door?: number } = {}): void {
  const top = o.top ?? TOP, L = u1 - u0; if (!hi) { g.use(E.brick); plain(g, f, 0, top, u0, u1); for (const [a, b] of ROWS) { g.use(GL.dark); plain(g, f, a, b, u0 + L * 0.12, u1 - L * 0.12, 0.04); } return; }
  const e = 0.32, w = (L - 2 * e) / n, h = 0.5; g.use(E.brick); let last = u0; for (let i = 0; i <= n; i++) { const a = i === n ? u1 : u0 + e + i * w + (w - 2 * h) / 2; slab(g, f, last, 0, a, top, -D, 0, 'tb'); last = a + 2 * h; }
  for (let i = 0; i < n; i++) { const a = u0 + e + i * w + (w - 2 * h) / 2, b = a + 2 * h; let v = 0; for (const [k, [s, t]] of ROWS.entries()) { const isDoor = k === 0 && o.door === i, lo = isDoor ? 0.1 : s; g.use(E.brick); slab(g, f, a, v, b, lo, -D, 0, 'lr'); if (isDoor) { g.use(E.door); plain(g, f, lo, t, a, b, -D + 0.05); g.use(E.stone); slab(g, f, a - 0.35, 0, a, t + 0.3, 0, 0.16, 'b'); slab(g, f, b, 0, b + 0.35, t + 0.3, 0, 0.16, 'b'); slab(g, f, a, t, b, t + 0.3, 0, 0.16, 'lr'); } else { g.use(litGlass(mod(seed + k * 9 + i))); plain(g, f, lo, t, a, b, -D + 0.03); g.use(E.bar); const m = (lo + t) / 2; plain(g, f, m - 0.04, m + 0.04, a, b, -D + 0.05); if (k > 0) { g.use(E.stone); slab(g, f, a - 0.05, s - 0.14, b + 0.05, s, 0, 0.09); } } v = t; if (o.tiles && k > 0) { g.use(E.tile); slab(g, f, (a + b) / 2 - 0.16, t + 0.3, (a + b) / 2 + 0.16, t + 0.66, 0, 0.03, 'b'); } } g.use(E.brick); slab(g, f, a, v, b, top, -D, 0, 'lr'); }
  g.use(E.brick); for (let i = 1; i < n; i++) { const c = u0 + e + i * w; slab(g, f, c - 0.13, 3.5, c + 0.13, top - 0.5, 0, 0.14, 'b'); g.use(E.stone); slab(g, f, c - 0.17, top - 0.5, c + 0.17, top - 0.32, 0, 0.18); g.use(E.brick); }
}
/** Pier between two groups, a hand higher than the wall. */
const post = (g: Geo, f: Face, c: number, w: number, top = TOP + 0.35): void => { g.use(E.brick); slab(g, f, c - w / 2, 0, c + w / 2, top, 0, 0.22, 'tb'); g.use(E.stone); slab(g, f, c - w / 2 - 0.05, top, c + w / 2 + 0.05, top + 0.18, -0.4, 0.28); };
/** Stone bands above the basement, and the coping. */
const bands = (g: Geo, f: Face, u0: number, u1: number, top: number): void => { g.use(E.stone); slab(g, f, u0, 3.1, u1, 3.5, 0, 0.07, 'lr'); slab(g, f, u0, top, u1, top + 0.16, -0.36, 0.07); g.use(E.brick); const b = f.back(-0.32); plain(g, b, TOP - 0.7, top, f.len - u1, f.len - u0); };

/** Front with a pavilion of four at each end and groups of three between them. */
function front(g: Geo, hi: boolean, f: Face, u0: number, u1: number, n: number, seed: number, doors: readonly number[]): void {
  const P = 6.6, w = (u1 - u0 - 2 * P) / n, high = TOP + 1; group(g, hi, f, u0, u0 + P, 4, seed, { tiles: true, top: high }); group(g, hi, f, u1 - P, u1, 4, seed + 50, { tiles: true, top: high }); for (let i = 0; i < n; i++) group(g, hi, f, u0 + P + i * w, u0 + P + (i + 1) * w, 3, seed + 7 * i + 90, doors.includes(i) ? { door: 1 } : {}); if (!hi) return;
  bands(g, f, u0, u0 + P, high); bands(g, f, u1 - P, u1, high); bands(g, f, u0 + P, u1 - P, TOP); for (let i = 1; i < n; i++) post(g, f, u0 + P + i * w, 0.75); for (const u of [u0 + 0.3, u0 + P - 0.3, u1 - P + 0.3, u1 - 0.3]) post(g, f, u, 0.6, high + 0.2);
}
function model(hi: boolean): Geo {
  const g = new Geo(), w = Face.from(x0, z0, x0, z1), s = Face.from(x0, z1, x1, z1), e = Face.from(x1, z1, x1, z0), n = Face.from(x1, z0, x0, z0), cut = 29.6; // the southern half begins here
  front(g, hi, s, 0, s.len, 4, 200, [0, 2]); front(g, hi, w, cut, w.len, 4, 300, []);
  // stair tower with a round window
  { const t = w.sub(cut - 3, cut, 0, 0.35), h = 17; g.use(E.brick); plain(g, t, 0, h); for (const f of Face.ring(ringRect(x0 + 0.01, z0 + cut - 3, x0 + 5, z0 + cut)).slice(1)) plain(g, f, TOP - 0.6, h); for (const [u, k] of [[0, 0], [3, 1]] as const) if (k) g.quad(t.p(u, 0, 0), t.p(u, 0, -0.36), t.p(u, h, -0.36), t.p(u, h, 0)); else g.quad(t.p(u, 0, -0.36), t.p(u, 0, 0), t.p(u, h, 0), t.p(u, h, -0.36)); g.use(E.stone); sweep(g, ringRect(x0 - 0.35, z0 + cut - 3, x0 + 5, z0 + cut), true, [[0, h], [0.08, h], [0.08, h + 0.2], [-0.3, h + 0.2]], 0, false); g.use(M.concreteDark).cap(ringRect(x0 - 0.35, z0 + cut - 3, x0 + 5, z0 + cut), h + 0.1); const c = t.p(1.5, 14.7, 0.04); g.use(GL.dim); const k = hi ? 16 : 8, P = Array.from({ length: k }, (_, i) => t.p(1.5 + Math.cos((i / k) * 6.2832) * 0.52, 14.7 + Math.sin((i / k) * 6.2832) * 0.52, 0.04)); for (let i = 0; i < k; i++) g.face3(c, P[i]!, P[(i + 1) % k]!);
    if (hi) { g.use(E.stone); slab(g, t, 0, 3.1, 0.5, 3.5, 0, 0.07); slab(g, t, 2.5, 3.1, 3, 3.5, 0, 0.07); slab(g, t, 0.55, 0, 0.9, 3.7, 0, 0.18, 'b'); slab(g, t, 2.1, 0, 2.45, 3.7, 0, 0.18, 'b'); slab(g, t, 0.45, 3.7, 2.55, 4, 0, 0.3); g.use(E.door); slab(g, t, 0.9, 0.05, 2.1, 2.6, 0, 0.05, 'b'); g.use(GL.lobby); plain(g, t, 2.75, 3.6, 0.95, 2.05, 0.04); } }
  // the northern half: broad windows between plain piers, the new way in under a dark frame
  { const B = [[1, 8.2], [9.3, 16.5], [17.6, 24.2]] as const; g.use(E.brick); plain(g, w, 0, TOP + 0.4, 0, cut - 3); for (const [i, [a, b]] of B.entries()) { for (const [v0, v1] of [[7.6, 9.9], [10.7, 12.9]] as const) panes(g, hi, w, a, b, v0, v1, 0.05, 6, E.bar, 400 + i * 5 + v0, { w: 0.08, out: 0.08 }); if (i < 2) for (let k = 0; k < 3; k++) { const c = a + (b - a) * (k + 0.5) / 3; panes(g, hi, w, c - 0.95, c + 0.95, 1.9, 6.6, 0.05, 1, E.bar, 420 + i * 3 + k, { cross: [0.3, 0.55], w: 0.1 }); } }
    if (hi) { g.use(E.stone); for (const [a, b] of B) { for (const v of [7.45, 10.55]) slab(g, w, a - 0.1, v, b + 0.1, v + 0.15, 0, 0.12); } slab(g, w, 0, TOP + 0.4, cut - 3, TOP + 0.56, -0.36, 0.07); slab(g, w, 17.4, 5.2, 24.4, 5.6, 0, 0.1); g.use(E.brick); for (const c of [0.45, 8.75, 17.05, 24.75]) slab(g, w, c - 0.42, 0, c + 0.42, TOP + 0.4, 0, 0.25, 'b'); plain(g, w.back(-0.32), TOP - 0.7, TOP + 0.4, w.len - cut + 3, w.len); }
    panes(g, hi, w, 17.7, 24.1, 0.1, 5.2, 0.05, 4, E.bar, 440, { cross: [0.65], w: 0.1 }); if (hi) { g.use(E.bar); slab(g, w, 18.4, 0, 19.2, 3.3, 0, 1.5, 'b'); slab(g, w, 22.6, 0, 23.4, 3.3, 0, 1.5, 'b'); slab(g, w, 18.4, 3.3, 23.4, 3.7, 0, 1.5); g.use(GL.lobby); plain(g, w, 0.1, 3.2, 19.25, 22.55, 0.14); g.use(E.bar); for (const u of [20.3, 21.4]) slab(g, w, u - 0.05, 0.1, u + 0.05, 3.2, 0.14, 0.2, 'tb'); panes(g, true, w, 25.2, 26.2, 7.6, 9.9, 0.05, 1, E.bar, 450); panes(g, true, w, 25.2, 26.2, 10.7, 12.9, 0.05, 1, E.bar, 451); } }
  for (const [k, f] of [e, n].entries()) { g.use(E.brick); plain(g, f, 0, TOP + 0.2); if (hi) { g.use(E.stone); slab(g, f, 0, TOP + 0.2, f.len, TOP + 0.36, -0.36, 0.07); slab(g, f, 0, 3.1, f.len, 3.5, 0, 0.07, 'lr'); } const m = Math.round(f.len / 5); for (let i = 0; i < m; i++) for (const [a, b] of ROWS.slice(1)) { const c = ((i + 0.5) * f.len) / m; if (hi) panes(g, true, f, c - 1.5, c + 1.5, a, b, 0.05, 3, E.bar, 500 + k * 40 + i + a, { cross: [0.5] }); else { g.use(GL.dark); plain(g, f, a, b, c - 1.5, c + 1.5, 0.05); } } }
  g.use(M.concreteDark).cap(ringRect(x0, z0, x1, z1), TOP - 0.7); g.use(E.bar); g.box(4, TOP + 0.8, -8, 7, 3, 9, 'y'); if (hi) g.box(3, TOP + 0.3, 14, 4, 2, 5, 'y'); return g;
}

export const examCentre: LandmarkDef = {
  id: 'exam-centre', name: 'Exam Centre', blurb: 'A brick works of 1931. Since 2008 students write their exams on its wide floors.',
  x: X, z: Z, yaw: 0, clear: [shift([x0 - 0.8, z0 - 0.4, x0 - 0.8, z1 + 0.5, x1 + 0.4, z1 + 0.5, x1 + 0.4, z0 - 0.4], X, Z)], view: { x: -262, z: 1172, yaw: -0.7 },
  build(): LandmarkBuild { return { geo: model(true), far: model(false), solid: [shift(ccw([x0 - 0.2, z0, x0 - 0.2, z1 + 0.2, x1, z1 + 0.2, x1, z0]), X, Z)], lights: [{ pos: [x0 - 1.2, 3, -11.7], color: [1, 0.92, 0.76], intensity: 7, range: 10 }] }; },
};
