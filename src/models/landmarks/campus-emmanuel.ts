/**
 * Emmanuel College (1931) and Birge-Carnegie (1910) of Victoria College on Queen's Park: grey rubble with cut stone, flat parapets. To the south the stepped gable with its great window
 * over the porch, beside it the library with five pointed windows over five square ones; to the north the steep hall of the old library. Plans from the survey, the fronts after photographs.
 */
import { Geo } from '../../core/geo.ts';
import { M } from '../../core/materials.ts';
import { CAMPUS, gable, GREY as T, op, pier, steep, stonewall, strings, type Op } from './campus-mullions.ts';
import { ccw, Face, ringRect, shift, slab, sweep } from './kit.ts';
import type { LandmarkBuild, LandmarkDef } from './types.ts';

const X = 34.3, Z = 276, H = 15, DECK = 14.2;
const w = (c: number, v: number, t: number, wd = 1.9, n = 3, x: readonly number[] = [0.5], o: Partial<Op> = {}): Op => op(c, wd, v, t, { n, x, r: 0.16, plain: true, lite: true, deep: 0.28, ...o });
/** Flat coping along the top of a wall. */
const cope = (g: Geo, f: ReturnType<typeof Face.from>, u0: number, u1: number, v: number): void => { g.use(T.trim); slab(g, f, u0, v, u1, v + 0.2, -0.42, 0.1); };
/** Inner side of the parapet. */
const inner = (g: Geo, f: ReturnType<typeof Face.from>, v0: number, v1: number): void => { const b = f.back(-0.36); g.use(T.wall).quad(b.p(0, v0), b.p(b.len, v0), b.p(b.len, v1), b.p(0, v1)); };
function wall(g: Geo, hi: boolean, f: ReturnType<typeof Face.from>, ops: Op[], top = H, deck = DECK, seed = 40): void { stonewall(g, hi, f, T, [0, top], ops, seed); if (!hi) return; cope(g, f, 0, f.len, top); inner(g, f, deck, top); const a = f.p(0, 0), b = f.p(f.len, 0); strings(g, true, T, [a[0], a[2], b[0], b[2]], false, { foot: 0.8, at: [top - 1.3] }); }

function south(g: Geo, hi: boolean): void {
  const f = Face.from(0, 0, 30.9, 0), m = 9.05, big: Op = op(m, 3.1, 7.4, 11.6, { k: 0.82, n: 5, x: [0.34], cusp: true, r: 0.34, plain: true, label: true, deep: 0.45 });
  const ops: Op[] = [w(3.2, 1.3, 3.5, 1.7, 2), w(3.2, 10, 13, 1.7, 2)]; for (let i = 0; i < 5; i++) { const c = 14.6 + i * 3.55; ops.push(w(c, 2.7, 7, i ? 2.05 : 1.35, i ? 3 : 2, [0.34, 0.67]), op(c, 1.95, 9.3, 11.1, { k: 0.85, n: 3, x: [0.45], cusp: true, r: 0.24, plain: true, label: true, deep: 0.34 })); }
  stonewall(g, hi, f.sub(0, 6, 0), T, [0, H], ops.slice(0, 2), 11); stonewall(g, hi, f.sub(12.1, 30.9, 0), T, [0, H], ops.slice(2).map((o) => ({ ...o, c: o.c - 12.1 })), 12);
  // the stepped gable, a hand in front of the wall
  const q = f.sub(6, 12.1, 0, 0.35), c = m - 6; stonewall(g, hi, q, T, [[0, 0], [6.1, 0], [6.1, H + 0.5], [5.1, H + 0.5], [5.1, H + 1.4], [4.2, H + 1.4], [4.2, H + 2], [1.9, H + 2], [1.9, H + 1.4], [1, H + 1.4], [1, H + 0.5], [0, H + 0.5]], [{ ...big, c }], 13);
  g.use(T.wall); for (const [u0, u1, v] of [[0, 1, H + 0.5], [1, 1.9, H + 1.4], [1.9, 4.2, H + 2], [4.2, 5.1, H + 1.4], [5.1, 6.1, H + 0.5]] as const) { g.quad(q.p(u1, DECK, -0.8), q.p(u0, DECK, -0.8), q.p(u0, v, -0.8), q.p(u1, v, -0.8)); g.use(T.trim); slab(g, q, u0 - 0.06, v, u1 + 0.06, v + 0.2, -0.86, 0.12); g.use(T.wall); }
  for (const [u, v0, v1, s] of [[0, 0, H + 0.5, 0], [6.1, 0, H + 0.5, 1], [1, H + 0.5, H + 1.4, 0], [5.1, H + 0.5, H + 1.4, 1], [1.9, H + 1.4, H + 2, 0], [4.2, H + 1.4, H + 2, 1]] as const) if (s) g.quad(q.p(u, v0, 0), q.p(u, v0, -0.8), q.p(u, v1, -0.8), q.p(u, v1, 0)); else g.quad(q.p(u, v0, -0.8), q.p(u, v0, 0), q.p(u, v1, 0), q.p(u, v1, -0.8));
  for (const [a, b] of [[-1.35, -0.1], [6.2, 7.2]] as const) pier(g, hi, q, T, a, b, 0, [[8.6, a < 0 ? 0.9 : 0.6], [H + 0.2, 0.35]]);
  // porch: a broad pointed arch between two low buttresses, stairs in front
  const p = f.sub(m - 2.5, m + 2.5, 0, 2.3), top = 6.3; stonewall(g, hi, p, { ...T, wall: T.trim }, [[0, 0], [5, 0], [5, top - 0.5], [2.5, top], [0, top - 0.5]], [op(2.5, 2.35, 0.75, 3, { k: 0.8, r: 0.42, plain: true, label: true, fill: CAMPUS.oak, deep: 1.4, sill: false })], 14); g.use(T.wall); for (const [u, s] of [[0, 0], [5, 1]] as const) if (s) g.quad(p.p(u, 0, 0), p.p(u, 0, -2.3), p.p(u, top - 0.5, -2.3), p.p(u, top - 0.5, 0)); else g.quad(p.p(u, 0, -2.3), p.p(u, 0, 0), p.p(u, top - 0.5, 0), p.p(u, top - 0.5, -2.3));
  g.use(CAMPUS.copper); g.quad(p.p(0, top - 0.5, 0), p.p(2.5, top, 0), p.p(2.5, top, -2.3), p.p(0, top - 0.5, -2.3)); g.quad(p.p(2.5, top, 0), p.p(5, top - 0.5, 0), p.p(5, top - 0.5, -2.3), p.p(2.5, top, -2.3)); if (!hi) return;
  for (const [a, b] of [[-0.5, 0.35], [4.65, 5.5]] as const) pier(g, true, p, T, a, b, 0, [[2.6, 0.75], [4.6, 0.35]]); g.use(M.granite); for (let i = 0; i < 5; i++) slab(g, p, -0.2 - i * 0.12, 0, 5.2 + i * 0.12, 0.75 - i * 0.15, 0, 0.5 + i * 0.36, 'b');
  // oriel on the left bay: cut stone, on a bracket that draws in to the wall
  const o = f.sub(2.1, 4.3, 0, 0.75); g.use(T.trim); stonewall(g, true, o, { ...T, wall: T.trim }, [5.5, 9], [w(1.1, 6.5, 8.2, 1.7, 3, [], { r: 0.05 })], 15); for (const [u, s] of [[0, 0], [2.2, 1]] as const) if (s) g.quad(o.p(u, 5.5, 0), o.p(u, 5.5, -0.75), o.p(u, 9, -0.75), o.p(u, 9, 0)); else g.quad(o.p(u, 5.5, -0.75), o.p(u, 5.5, 0), o.p(u, 9, 0), o.p(u, 9, -0.75));
  g.quad(o.p(0, 9, 0), o.p(2.2, 9, 0), o.p(2.2, 9.5, -0.75), o.p(0, 9.5, -0.75)); g.quad(o.p(0.5, 4.7, -0.75), o.p(1.7, 4.7, -0.75), o.p(2.2, 5.5, 0), o.p(0, 5.5, 0)); g.face3(o.p(0.5, 4.7, -0.75), o.p(0, 5.5, 0), o.p(0, 5.5, -0.75)); g.face3(o.p(1.7, 4.7, -0.75), o.p(2.2, 5.5, -0.75), o.p(2.2, 5.5, 0)); g.face3(o.p(0, 9, -0.75), o.p(0, 9, 0), o.p(0, 9.5, -0.75)); g.face3(o.p(2.2, 9, 0), o.p(2.2, 9, -0.75), o.p(2.2, 9.5, -0.75));
  for (const s of [f.sub(0, 6, 0), f.sub(12.1, 30.9, 0)]) { cope(g, s, 0, s.len, H); inner(g, s, DECK, H); const a = s.p(0, 0), b = s.p(s.len, 0); strings(g, true, T, [a[0], a[2], b[0], b[2]], false, { foot: 0.8, at: [8.3] }); } pier(g, true, f, T, -0.1, 0.95, 0, [[7.2, 0.55], [13, 0.25]]); pier(g, true, f, T, 29.95, 31, 0, [[7.2, 0.55], [13, 0.25]]);
}
/** Three storeys of windows at even distance, buttresses between every other pair. */
function rows(g: Geo, hi: boolean, f: ReturnType<typeof Face.from>, step: number, seed: number, piers = true): void { const n = Math.max(1, Math.floor(f.len / step)), s = f.len / n, ops: Op[] = []; for (let i = 0; i < n; i++) { const c = (i + 0.5) * s; ops.push(w(c, 1.4, 3.7, 2, 3), w(c, 5.9, 8.2, 2, 3), w(c, 10.4, 12.8, 2, 3)); } wall(g, hi, f, ops, H, DECK, seed); if (hi && piers) for (let i = 2; i < n; i += 2) pier(g, true, f, T, i * s - 0.45, i * s + 0.45, 0, [[7, 0.6], [12.6, 0.3]]); }

function college(g: Geo, hi: boolean): void {
  south(g, hi); const N = -52.4;
  rows(g, hi, Face.from(0, N, 0, -32.4), 4, 21); rows(g, hi, Face.from(0, -25.2, 0, 0), 4.1, 22); // Queen's Park
  const b = Face.from(-4.9, -31.1, -4.9, -26.4); wall(g, hi, b, [w(2.35, 1.4, 4.4, 2.4, 3), w(2.35, 5.9, 8.4, 2.4, 4), op(2.35, 2.4, 9.9, 11.8, { k: 0.8, n: 4, cusp: true, r: 0.24, plain: true, label: true })], H + 0.8, DECK, 23); for (const s of [Face.from(0, -32.4, -4.9, -32.4 + 1.3), Face.from(-4.9, -26.4, 0, -25.2)]) wall(g, hi, s, [w(2.5, 5.9, 8.2, 1.2, 2), w(2.5, 10.4, 12.6, 1.2, 2)], H + 0.8, DECK, 24); if (hi) for (const u of [-0.15, 3.95]) pier(g, true, b, T, u, u + 0.9, 0, [[6, 0.7], [12.8, 0.35]]);
  rows(g, hi, Face.from(15.8, -13, 15.8, N), 4.2, 25, false); wall(g, hi, Face.from(30.9, 0, 30.9, -9.4), [w(4.7, 2.7, 7, 2.4, 3, [0.34, 0.67]), op(4.7, 2.4, 9.3, 11.1, { k: 0.85, n: 3, cusp: true, r: 0.24, plain: true, label: true })], H, DECK, 26); const nl: Op[] = []; for (let i = 0; i < 4; i++) nl.push(w(2 + i * 3.7, 2.7, 7, 2.05, 3, [0.34, 0.67]), w(2 + i * 3.7, 9.6, 12.4, 2.05, 3)); wall(g, hi, Face.from(30.9, -9.4, 15.8, -9.4), nl, H, DECK, 27); wall(g, hi, Face.from(18.2, -9.4, 15.8, -13), [], H, DECK, 28);
  g.use(M.concreteDark); g.cap(ccw([0, 0, 30.9, 0, 30.9, -9.4, 18.2, -9.4, 15.8, -13, 15.8, N, 0, N]), DECK); g.cap(ccw([0, -25.2, 0, -32.4, -4.9, -31.1, -4.9, -26.4]), DECK); if (hi) { g.use(M.concrete); for (const [x, z, a, c] of [[7, -20, 4, 6], [8, -42, 3, 4], [22, -4.6, 5, 3]] as const) g.box(x, DECK + 0.6, z, a, 1.2, c, 'y'); }
}
/** The old library: a hall under a steep roof, its great window to the north, a flat wing to the east and the entrance wing towards Queen's Park. */
function birge(g: Geo, hi: boolean): void {
  const y = 14.6, N = -81.2, S = -52.4, x0 = 1.9, x1 = 17.9, m = (x0 + x1) / 2; steep(g, hi, T, [x0, N, x1, S], y, 20, 'z', [0, 0], 0.3);
  const n = Face.from(x1, N, x0, N); gable(g, hi, n, T, 0, 16, 0, y, 20.3, 0, [], { roof: false }); const sG = Face.from(x0, S, x1, S); gable(g, hi, sG, T, 0, 16, 0, y, 20.3, 0, [], { roof: false }); g.use(T.wall); for (const f of [Face.from(15.8, S, 0, S), Face.from(x0, N, x0, -70.6), Face.from(x1, -71, x1, N)]) g.quad(f.p(0, 0), f.p(f.len, 0), f.p(f.len, f.o[2] === S ? DECK : y), f.p(0, f.o[2] === S ? DECK : y));
  const big = [-6, 0, 6]; const tall = (c: number): Op => op(c, 2.2, 5.6, 10.6, { k: 0.85, n: 3, x: [0.5], cusp: true, r: 0.26, plain: true, label: true, deep: 0.4 });
  { const f = Face.from(13.9, -87.8, 4.5, -87.8); wall(g, hi, f, [op(4.7, 4.6, 4.8, 9.2, { k: 0.72, n: 5, x: [0.45], cusp: true, r: 0.36, plain: true, label: true, deep: 0.5 }), w(2.2, 1.2, 2.8, 1.5, 2, []), w(7.2, 1.2, 2.8, 1.5, 2, [])], H, DECK, 31); for (const s of [Face.from(4.5, -87.8, 4.5, N), Face.from(13.9, N, 13.9, -87.8)]) wall(g, hi, s, [tall(3.3)], H, DECK, 32); g.use(M.concreteDark).cap(ringRect(4.5, -87.8, 13.9, N), DECK); if (hi) for (const u of [-0.1, 8.6]) pier(g, true, f, T, u, u + 0.9, 0, [[5, 0.9], [11.5, 0.45]]); }
  { const f = Face.from(x0, -70.6, x0, S), e = Face.from(x1, S, x1, -71); for (const [k, q] of [f, e].entries()) { const s = q.len / 3; stonewall(g, hi, q, T, [0, y], big.flatMap((_, i) => [tall((i + 0.5) * s), w((i + 0.5) * s, 1.3, 3.4, 2, 3)]), 33 + k); if (hi) { g.use(T.trim); sweep(g, [q.p(0, 0)[0], q.p(0, 0)[2], q.p(q.len, 0)[0], q.p(q.len, 0)[2]], false, [[0, 14.2], [0.2, 14.4], [0.2, 14.62], [0, 14.62]], 0, false); for (let i = 1; i < 3; i++) pier(g, true, q, T, i * s - 0.45, i * s + 0.45, 0, [[6, 0.8], [12, 0.4]]); } } }
  // wing to the east
  const E1 = 29.3; wall(g, hi, Face.from(x1, -71, E1, -71), [w(3, 1.4, 3.7), w(8.2, 1.4, 3.7), w(3, 6, 8.4), w(8.2, 6, 8.4), w(3, 10.4, 12.8), w(8.2, 10.4, 12.8)], H, DECK, 35); wall(g, hi, Face.from(E1, -71, E1, -81.9), [w(5.4, 1.4, 3.7, 2.6, 4), w(5.4, 6, 8.4, 2.6, 4), w(5.4, 10.4, 12.8, 2.6, 4)], H, DECK, 36); wall(g, hi, Face.from(E1, -81.9, x1, -81.9), [w(3, 1.4, 3.7), w(8.2, 1.4, 3.7), w(3, 6, 8.4), w(8.2, 6, 8.4), w(3, 10.4, 12.8), w(8.2, 10.4, 12.8)], H, DECK, 37); g.use(M.concreteDark).cap(ringRect(x1, -81.9, E1, -71), DECK);
  // entrance wing to the west: low, with its own gable
  const f = Face.from(-13.7, -81.3, -13.7, -70.6); gable(g, hi, f, T, 0, f.len, 0, 6, 12.4, 0, [op(f.len / 2, 2.1, 0.5, 2.6, { k: 0.8, r: 0.4, plain: true, label: true, fill: CAMPUS.oak, deep: 0.7, sill: false }), op(f.len / 2, 2.4, 5.6, 7.6, { k: 0.8, n: 4, cusp: true, r: 0.24, plain: true, label: true })], { roof: false, tip: 0.8 }); steep(g, hi, T, [-13.6, -81.3, x0 + 0.1, -70.6], 6, 12.2, 'x', [0, 0], 0.3);
  for (const [k, q] of [Face.from(-13.7, -70.6, x0, -70.6), Face.from(x0, -81.3, -13.7, -81.3)].entries()) stonewall(g, hi, q, T, [0, 6], [2.6, 7.8, 13].map((c) => w(c, 1.6, 4.4, 2, 3)), 38 + k); if (hi) { for (const u of [0, f.len - 0.9]) pier(g, true, f, T, u, u + 0.9, 0, [[3, 0.8], [5.4, 0.4]]); g.use(M.granite); for (let i = 0; i < 3; i++) slab(g, f, f.len / 2 - 2 - i * 0.2, 0, f.len / 2 + 2 + i * 0.2, 0.5 - i * 0.16, 0, 0.6 + i * 0.36, 'b'); }
}
function model(hi: boolean): Geo { const g = new Geo(); college(g, hi); birge(g, hi); return g; }

const FOOT = [0, 0, 6.5, 0, 6.5, 2.3, 11.6, 2.3, 11.6, 0, 30.9, 0, 30.9, -9.4, 18.2, -9.4, 15.8, -13, 15.8, -52.4, 17.9, -52.4, 17.9, -71, 29.3, -71, 29.3, -81.9, 17.9, -81.9, 13.9, -81.9, 13.9, -87.8, 4.5, -87.8, 4.5, -81.3, -13.7, -81.3, -13.7, -70.6, 1.9, -70.6, 1.9, -52.4, 0, -52.4, 0, -32.4, -4.9, -31.1, -4.9, -26.4, 0, -25.2];
export const emmanuel: LandmarkDef = {
  id: 'emmanuel-college', name: 'Emmanuel College', blurb: 'A college of 1931 beside Old Vic, with a library behind tall pointed windows. The old Birge-Carnegie library adjoins it to the north.',
  x: X, z: Z, yaw: 0, clear: [shift([-14.5, -82, -14.5, -70, -5.6, -70, -5.6, -25, -0.6, -25, -0.6, 2.8, 31.6, 2.8, 31.6, -13, 19, -13, 19, -70, 30, -70, 30, -83, 15, -83, 15, -88.6, 3.5, -88.6, 3.5, -82], X, Z)], view: { x: 52, z: 303, yaw: 0.25 },
  build(): LandmarkBuild { return { geo: model(true), far: model(false), solid: [shift(FOOT, X, Z)], lights: [{ pos: [9.05, 4.2, 2.6], color: [1, 0.8, 0.55], intensity: 7, range: 10 }] }; },
};
