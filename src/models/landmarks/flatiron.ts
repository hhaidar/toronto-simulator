/**
 * Gooderham "Flatiron" Building, 1892: red-brick wedge between Wellington and Front Street, rounded prow under a green
 * copper cone, brick dormers on a slate mansard, iron fire escapes, painted curtain façade on the blind west wall.
 * Axes follow the street grid. `s` is measured along each long side from the prow.
 */
import { Geo, rng, type V2, type V3 } from '../../core/geo.ts';
import { defineMaterial } from '../../core/materials.ts';
import { D2R, Face, arch, archivolt, beam, boss, ccw, clean, doors, lerp, lookFrom, rect, reveal, sheet, shift, slab, steps, sweep, window, type WinSpec } from './kit.ts';
import { GL, L, M } from './mats.ts';
import type { LandmarkDef } from './types.ts';

const OX = 562, OZ = 10, X = (x: number) => x - OX, Z = (z: number) => z - OZ;
const BRICK = defineMaterial('lm.fi.brick', { color: [0.57, 0.285, 0.205], rough: 0.88, tex: 'brick_red' });
const BRICK_D = defineMaterial('lm.fi.brick.dark', { color: [0.34, 0.155, 0.11], rough: 0.92, tex: 'brick_red' }), BLIND = defineMaterial('lm.fi.blind', { color: [0.58, 0.57, 0.52], rough: 0.3, coat: 0.45, noSnow: true });
const STONE = defineMaterial('lm.fi.stone', { color: [0.505, 0.325, 0.25], rough: 0.85, tex: 'limestone' });
const BASE = defineMaterial('lm.fi.base', { color: [0.49, 0.28, 0.215], rough: 0.75, tex: 'concrete' });
const TERRA = defineMaterial('lm.fi.terracotta', { color: [0.61, 0.345, 0.25], rough: 0.8 });
const COPPER = defineMaterial('lm.fi.copper', { color: [0.395, 0.61, 0.5], rough: 0.65, tex: 'copper_patina' });
const COPPER_D = defineMaterial('lm.fi.copper.seam', { color: [0.26, 0.4, 0.33], rough: 0.7 });
const SLATE = defineMaterial('lm.fi.slate', { color: [0.4, 0.42, 0.41], rough: 0.55 });
const SLATE_D = defineMaterial('lm.fi.slate.lap', { color: [0.27, 0.285, 0.285], rough: 0.7 });
const SASH = defineMaterial('lm.fi.sash', { color: [0.11, 0.075, 0.06], rough: 0.5 });
const IRON = defineMaterial('lm.fi.iron', { color: [0.035, 0.035, 0.04], rough: 0.55, metal: 0.4 });
const ROOF = defineMaterial('lm.fi.roof', { color: [0.42, 0.4, 0.37], rough: 0.95, tex: 'roof_gravel' });
const paint = (n: string, c: [number, number, number]) => defineMaterial(`lm.fi.paint.${n}`, { color: c, rough: 0.8, noSnow: true });
const PAINT = { shade: paint('shade', [0.33, 0.15, 0.115]), wall: paint('wall', [0.55, 0.53, 0.55]), pier: paint('pier', [0.45, 0.43, 0.46]), trim: paint('trim', [0.74, 0.71, 0.62]), light: paint('light', [0.7, 0.75, 0.77]), sky: paint('sky', [0.34, 0.46, 0.55]), dark: paint('dark', [0.1, 0.09, 0.13]), fold: paint('fold', [0.66, 0.73, 0.76]), foldD: paint('fold.d', [0.42, 0.51, 0.56]), foldL: paint('fold.l', [0.83, 0.87, 0.88]) };

/** CORN: under the copper gutter, GUT: its upper edge, EAVE: attic floor, where the slate begins a little higher. */
const BELT = 10.45, CORN = 19.05, GUT = 19.62, EAVE = 20.15, TOP = 23.4, R0 = 2.1, CX = X(580.57), CZ = Z(4.67);
/** Long sides, walked in ring order: Front Street eastwards, Wellington Street westwards, and the blind west wall. */
const SF = Face.from(X(546.2), Z(17.54), CX + 0.2965 * R0, CZ + 0.955 * R0), NF = Face.from(CX, CZ - R0, X(541.9), Z(2.78)), WF = Face.from(X(541.9), Z(2.78), X(546.2), Z(17.54));
interface Side { f: Face; /** window groups: s of each arched axis */ axes: number[]; blind: number; dormers: [number, number][]; chimneys: number[]; /** where the bay with the entrance is */ bay?: number; u: (s: number) => number }
const SIDES: Side[] = [
  { f: SF, axes: [6.5, 9.05, 11.6, 15.75, 18.4, 21.05, 24.75, 27.75, 30.3, 32.85], blind: 6, dormers: [[9.05, 2.9], [18.4, 2.9], [24.75, 1.75], [31.6, 2.6]], chimneys: [28.1], u: (s) => SF.len - s },
  { f: NF, axes: [6.9, 9.55, 12.2, 16.5, 19.2, 25.65, 27.15, 30.7, 33.0, 35.3], blind: 6, dormers: [[8.95, 2.9], [17.0, 2.9], [33.0, 2.6]], chimneys: [14.3, 21.0], bay: 26.4, u: (s) => s },
];
const W2 = 0.71, FLAT = 1.4, FLATW = 0.62, TWIN = 0.5;
/** Entrance: half width and springing of the outer arch, width of the piers beside the bay and how far they stand from its middle. */
const PORT = 1.8, SPRING = 3.35, PIER = 0.92, REACH = 2.72;
/** Angles of the prow: a runs counter-clockwise from east seen from above. */
const A_S = -72.75 * D2R, A_N = 90 * D2R, EYES = [-19 * D2R, 36 * D2R], HALF = 18.5 * D2R;
const polar = (a: number, r: number): V2 => [CX + Math.cos(a) * r, CZ - Math.sin(a) * r];
const prow = (r: number, n: number): number[] => { const o: number[] = []; for (let i = 0; i <= n; i++) { const p = polar(lerp(A_S, A_N, i / n), r); o.push(p[0], p[1]); } return o; };
const outline = (n: number): number[] => { const a = WF.p(0, 0), b = WF.p(WF.len, 0); return [b[0], b[2], ...prow(R0, n), a[0], a[2]]; };

const glassOf = (r: number) => (r < 0.35 ? GL.dark : r < 0.72 ? GL.dim : GL.warm);
const spec = (r: number, mullions = 0, transoms: number[] = [0.5]): WinSpec => ({ glass: glassOf(r), frame: SASH, depth: 0.16, t: 0.09, mullions, transoms, bar: 0.06, reveal: SASH });

function side(g: Geo, hi: boolean, q: Side, seed: number): void {
  const { f, u } = q, R = rng(seed), twin = (s: number) => q.bay !== undefined && Math.abs(s - q.bay) < 1, wide = (s: number) => (s === FLAT ? FLATW : twin(s) ? TWIN : W2), low = (s: number, w: number) => rect(u(s) - w, twin(s) ? 6.46 : 0.3, u(s) + w, 9.6), up = (s: number) => arch(u(s) - wide(s), BELT + 0.5, u(s) + wide(s), 16.25, wide(s), hi ? 10 : 6), flat = rect(u(FLAT) - FLATW, BELT + 0.5, u(FLAT) + FLATW, 17.1);
  if (!hi) {
    g.use(BRICK); sheet(g, f, rect(0, 0.1, f.len, EAVE + 0.75)); g.use(BASE); sheet(g, f, rect(0, 0.1, f.len, 2.3), [], 0.1);
    for (const s of [...q.axes, FLAT]) { g.use(glassOf(R())); const c = u(s), w = wide(s) - 0.03, Q = (v0: number, v1: number) => g.quad(f.p(c - w, v0, 0.12), f.p(c + w, v0, 0.12), f.p(c + w, v1, 0.12), f.p(c - w, v1, 0.12)); if (!twin(s)) Q(2.5, 5.35); Q(6.6, 9.5); Q(11.1, 13.4); Q(14.75, 16.8); }
  } else {
    // brick skin with one tall channel per bay below the belt and another above it
    const door = q.bay === undefined ? [] : [arch(u(q.bay) - PORT, 2.301, u(q.bay) + PORT, SPRING, PORT, 14)];
    g.use(BRICK); sheet(g, f, rect(0, 2.3, f.len, 9.6), [...door, ...[FLAT, ...q.axes].map((s) => rect(u(s) - wide(s), 2.3, u(s) + wide(s), 9.6).map(([a, b]): V2 => [a, b === 2.3 ? (twin(s) ? 6.46 : 2.301) : 9.599]))]);
    g.use(BASE); sheet(g, f, rect(0, 0.1, f.len, 2.3), [...(q.bay === undefined ? [] : [rect(u(q.bay) - PORT, 0.101, u(q.bay) + PORT, 2.299)]), ...[FLAT, ...q.axes].filter((s) => !twin(s)).map((s) => { const w = wide(s); return rect(u(s) - w, 0.3, u(s) + w, 2.299); })], 0.1);
    for (const [a, b] of q.bay === undefined ? [[0, f.len]] : [[0, u(q.bay) - PORT], [u(q.bay) + PORT, f.len]]) g.quad(f.p(a!, 2.3, 0.1), f.p(b!, 2.3, 0.1), f.p(b!, 2.42, 0), f.p(a!, 2.42, 0));
    g.use(STONE); sheet(g, f, rect(0, 9.6, f.len, BELT)); g.use(BRICK); sheet(g, f, rect(0, BELT, f.len, 17.75), [flat, ...q.axes.map(up)]);
    for (const s of [FLAT, ...q.axes]) {
      const w = wide(s), c = u(s), a = c - w, b = c + w, D = -0.24, fill = (m: number, v0: number, v1: number) => { g.use(m); g.quad(f.p(a, v0, D), f.p(b, v0, D), f.p(b, v1, D), f.p(a, v1, D)); }, sill = (v: number) => { g.use(STONE); slab(g, f, a, v - 0.14, b, v, D, -0.03, 'lr'); };
      const win = (l: V2[], z: WinSpec) => { const k = f.sub(0, f.len, 0, D); window(g, k, l, z, SASH); const v0 = l[0]![1], v1 = Math.min(l[2]![1], v0 + 2.9), r = R(); if (v1 - v0 > 1.5 && r < 0.5) { const v = lerp(v1, v0, 0.25 + r); g.use(BLIND); g.quad(k.p(a + 0.08, v, -0.13), k.p(b - 0.08, v, -0.13), k.p(b - 0.08, v1 - 0.06, -0.13), k.p(a + 0.08, v1 - 0.06, -0.13)); } };
      if (!twin(s)) { g.use(BASE); reveal(g, f, rect(a, 0.3, b, 2.3).map(([p, r]): V2 => [p, r]), 0.1, D); } g.use(BRICK); reveal(g, f, low(s, w).map(([p, r]): V2 => [p, r < 1 ? 2.3 : r]), 0, D);
      if (!twin(s)) { fill(BASE, 1.32, 2.36); win(rect(a, 0.3, b, 1.32), { ...spec(0.1, 1, []), glass: GL.dark }); sill(2.48); win(rect(a, 2.48, b, 5.35), spec(R(), 1, [0.74])); fill(STONE, 5.35, 6.46); }
      sill(6.58); win(rect(a, 6.58, b, 9.6), spec(R(), 0, [0.45, 0.76]));
      const hole = s === FLAT ? flat : up(s); g.use(BRICK); reveal(g, f, hole, 0, D); fill(BRICK, 13.4, 14.6); fill(BRICK, BELT + 0.5, 11.05); sill(11.12); win(rect(a, 11.12, b, 13.4), spec(R())); sill(14.72); if (s === FLAT) { win(rect(a, 14.72, b, 17.1), spec(R())); } else win(arch(a, 14.72, b, 16.25, w, 10), spec(R(), 0, [0.62]));
      if (s === FLAT) { g.use(STONE); for (const v of [13.4, 17.1]) slab(g, f, a - 0.2, v, b + 0.2, v + 0.5, D, 0.03, v < 15 ? 'lr' : 'l'); continue; }
      g.use(TERRA); if (twin(s)) { archivolt(g, f, c, 16.25, 0.56, 0.12, 0.08, 10, 16.25, true); continue; } archivolt(g, f, c, 16.25, 1.13, 0.13, 0.09, 12, 16.25, true); g.use(BRICK_D); archivolt(g, f, c, 16.25, 1.06, 0.07, 0.012, 12, 16.25, false); g.use(TERRA); for (const e of [-1, 1]) slab(g, f, c + e * 1.195 - 0.1, 15.98, c + e * 1.195 + 0.1, 16.25, 0, 0.13);
    }
    // pilasters that divide the groups, downpipes
    g.use(BRICK); for (const s of [0.25, 2.55]) slab(g, f, u(s) - 0.2, 2.35, u(s) + 0.2, 17.75, 0, 0.08, 'tb'); g.use(IRON); for (const s of [(q.axes[2]! + q.axes[3]!) / 2]) beam(g, f.p(u(s), 0.3, 0.12), f.p(u(s), 18.2, 0.12), 0.11, 0.11, [f.nx, 0, f.nz], false);
  }
  if (q.bay !== undefined) entrance(g, hi, f, u(q.bay));
  mansard(g, hi, q, seed + 5);
}
/** Slate slope with brick dormers and a chimney above the cornice. */
function mansard(g: Geo, hi: boolean, q: Side, seed: number): void {
  const { f, u } = q, R = rng(seed), y0 = EAVE + 0.78, d0 = -0.22, d1 = -1.45, P = (c: number, t: number, o = 0): V3 => f.p(c, lerp(y0, TOP, t), lerp(d0, d1, t) + o), cut = 0.35, u0 = q.f === SF ? 0.3 : cut, u1 = q.f === SF ? f.len - cut : f.len - 0.3;
  g.use(SLATE); g.quad(P(u0, 0), P(u1, 0), P(u1, 1), P(u0, 1)); g.use(COPPER); if (hi) { slab(g, f.sub(0, f.len, 0, d0 - 0.1), u0, y0 - 0.12, u1, y0, 0, 0.16, 'lr'); beam(g, f.p(u0, TOP + 0.02, d1 - 0.05), f.p(u1, TOP + 0.02, d1 - 0.05), 0.26, 0.14, [0, 1, 0], false); }
  if (hi) { g.use(SLATE_D); for (let i = 1; i < 11; i++) { const t = i / 11; g.quad(P(u0, t - 0.012, 0.012), P(u1, t - 0.012, 0.012), P(u1, t, 0.012), P(u0, t, 0.012)); } }
  for (const [s, w] of q.dormers) {
    const c = u(s), h = w / 2, v0 = GUT - 0.04, v1 = 21.45, vt = v1 + 0.25 + h * 1.04, back = -1.42, rear = f.back(back), K = f.len - c; g.use(BRICK); sheet(g, rear, [[K - h, v1 - 0.4], [K + h, v1 - 0.4], [K + h, v1 + 0.22], [K, vt], [K - h, v1 + 0.22]]);
    if (!hi) { sheet(g, f, [[c - h, v0], [c + h, v0], [c + h, v1], [c, vt], [c - h, v1]], [], 0.02); g.use(GL.dim); g.quad(f.p(c - h * 0.6, v0 + 0.3, 0.13), f.p(c + h * 0.6, v0 + 0.3, 0.13), f.p(c + h * 0.6, v1 - 0.2, 0.13), f.p(c - h * 0.6, v1 - 0.2, 0.13)); g.use(COPPER); g.quad(f.p(c - h - 0.2, v1, back), f.p(c - h - 0.2, v1, 0.1), f.p(c, vt + 0.1, 0.1), f.p(c, vt + 0.1, back)); g.quad(f.p(c + h + 0.2, v1, 0.1), f.p(c + h + 0.2, v1, back), f.p(c, vt + 0.1, back), f.p(c, vt + 0.1, 0.1)); g.use(BRICK); g.quad(f.p(c - h, v0, back), f.p(c - h, v0, 0.02), f.p(c - h, v1, 0.02), f.p(c - h, v1, back)); g.quad(f.p(c + h, v0, 0.02), f.p(c + h, v0, back), f.p(c + h, v1, back), f.p(c + h, v1, 0.02)); continue; }
    const two = w > 2, ho = (two ? [-1, 1] : [0]).map((e) => { const m = c + e * (h * 0.44), k = two ? h * 0.3 : h * 0.5; return rect(m - k, v0 + 0.3, m + k, v1 - 0.12); }); sheet(g, f, rect(c - h, v0, c + h, v1), ho, 0.03); for (const l of ho) window(g, f.sub(0, f.len, 0, 0.03), l, { ...spec(R(), 0, [0.66]), depth: 0.22 }, BRICK);
    g.use(BRICK); g.quad(f.p(c - h, v0, back), f.p(c - h, v0, 0.03), f.p(c - h, v1, 0.03), f.p(c - h, v1, back)); g.quad(f.p(c + h, v0, 0.03), f.p(c + h, v0, back), f.p(c + h, v1, back), f.p(c + h, v1, 0.03)); sheet(g, f, [[c - h - 0.05, v1 + 0.22], [c + h + 0.05, v1 + 0.22], [c, vt]], [], 0.05);
    // copper: eaves moulding that returns round the corners, raking copings, roof, finial
    g.use(SLATE); for (const e of [-1, 1]) { const o = h + 0.12, a = f.p(c + e * o, v1 + 0.02, -0.3), b = f.p(c, vt - 0.12, -0.3), a2 = f.p(c + e * o, v1 + 0.02, back - 0.02), b2 = f.p(c, vt - 0.12, back - 0.02); if (e < 0) g.quad(a2, a, b, b2); else g.quad(a, a2, b2, b); }
    g.use(COPPER); boss(g, f, rect(c - h - 0.22, v1, c + h + 0.22, v1 + 0.24), -0.36, 0.26, [], true); for (const e of [-1, 1]) { const o = h + 0.24, a = f.p(c + e * o, v1 + 0.2, 0.1), b = f.p(c, vt + 0.16, 0.1), a2 = f.p(c + e * o, v1 + 0.2, -0.36), b2 = f.p(c, vt + 0.16, -0.36); if (e < 0) { g.quad(a2, a, b, b2); g.quad(f.p(c, vt - 0.14, -0.36), f.p(c - o + 0.3, v1 + 0.2, -0.36), a2, b2); } else { g.quad(a, a2, b2, b); g.quad(f.p(c + o - 0.3, v1 + 0.2, -0.36), f.p(c, vt - 0.14, -0.36), b2, a2); } beam(g, f.p(c + e * (o - 0.02), v1 + 0.24, 0.1), f.p(c, vt + 0.12, 0.1), 0.3, 0.17, [f.nx * 0.001, 1, f.nz * 0.001], false); }
    const t = f.p(c, 0, 0.1), k = two ? 1 : 0.8; g.lathe(t[0], t[2], [[0.17 * k, vt + 0.05], [0.13 * k, vt + 0.3], [0.07 * k, vt + 0.42], [0.07 * k, vt + 0.62], [0.16 * k, vt + 0.74], [0.17 * k, vt + 0.84], [0.06 * k, vt + 0.93], [0.09 * k, vt + 1.02], [0, vt + 1.14]], 8);
  }
  if (hi) { g.use(COPPER_D); for (const s of q.f === SF ? [2.6, 4.1, 5.6, 13.2, 22.2] : [2.6, 4.1, 5.6, 11.6]) { const c = u(s), a = P(c, 0.02, 0.03), b = P(c, 0.98, 0.03); beam(g, a, b, 0.07, 0.05, [f.nx, 0.5, f.nz], false); } }
  for (const s of q.chimneys) { const c = f.p(u(s), 0, -0.42); g.use(BRICK); const w = 0.52, dx = f.ux, dz = f.uz, ring = (a: number, b: number): number[] => ccw([[-a, -b], [a, -b], [a, b], [-a, b]].flatMap(([i, j]) => [c[0] + dx * i! + f.nx * j!, c[2] + dz * i! + f.nz * j!])); g.extrude(ring(w, 0.38), EAVE - 0.5, 23.6, { top: false }); g.extrude(ring(w + 0.07, 0.45), 23.15, 23.45, { top: true, bottom: true }); g.use(STONE); g.extrude(ring(w + 0.13, 0.51), 23.6, 23.8, { top: true, bottom: true }); if (hi) { g.use(IRON); for (const e of [-0.3, 0.3]) g.cylinder([c[0] + dx * e * 0.8, 23.75, c[2] + dz * e * 0.8], [c[0] + dx * e * 0.8, 24.2, c[2] + dz * e * 0.8], 0.12, 0.12, 9, 'top'); } }
}

/** Entrance bay on Wellington Street: the round arch of the door in three steps, piers that break through the cornice up to copper caps, a tall gable with twin windows between them. */
function entrance(g: Geo, hi: boolean, f: Face, c: number): void {
  const A = 17.55, B0 = 18.75, EV = 21.95, AP = 24.15, W = REACH - PIER / 2, out = 0.7, back = -2.4;
  // piers: flat strips up the wall that lean out below the cornice
  for (const e of [-1, 1]) {
    const a = c + e * REACH - PIER / 2, b = a + PIER; g.use(BRICK); slab(g, f, a, BELT + 0.45, b, A, 0, 0.16, 'tb'); const lean: V2[] = [[0.16, A], [0.3, A + 0.25], [0.3, A + 0.5], [0.52, A + 0.75], [0.52, A + 0.95], [out + 0.08, B0]];
    for (let i = 0; i + 1 < lean.length; i++) { const [d0, v0] = lean[i]!, [d1, v1] = lean[i + 1]!; g.quad(f.p(a, v0, d0), f.p(b, v0, d0), f.p(b, v1, d1), f.p(a, v1, d1)); g.quad(f.p(a, v0, 0), f.p(a, v0, d0), f.p(a, v1, d1), f.p(a, v1, 0)); g.quad(f.p(b, v0, d0), f.p(b, v0, 0), f.p(b, v1, 0), f.p(b, v1, d1)); }
    slab(g, f, a, B0, b, 22.12, -0.5, out + 0.08, 'tb'); g.use(COPPER); slab(g, f, a - 0.12, 21.1, b + 0.12, 21.34, -0.5, out + 0.2); slab(g, f, a - 0.16, 22.12, b + 0.16, 22.32, -0.62, out + 0.24);
    const m = (a + b) / 2, d0 = -0.6, d1 = out + 0.2, h = PIER / 2 + 0.12, t = f.p(m, 24.2, (d0 + d1) / 2), q = [f.p(m - h, 22.32, d1), f.p(m + h, 22.32, d1), f.p(m + h, 22.32, d0), f.p(m - h, 22.32, d0)]; for (let i = 0; i < 4; i++) { const p = q[i]!, n = q[(i + 1) % 4]!; g.face3(p, n, t); }
    if (hi) g.lathe(t[0], t[2], [[0.13, 23.95], [0.06, 24.23], [0.06, 24.4], [0.14, 24.51], [0.14, 24.61], [0.05, 24.71], [0, 24.95]], 8);
  }
  // gable
  const a = c - W, b = c + W, twins = [-0.75, 0.75].map((o) => arch(c + o - 0.42, 19.85, c + o + 0.42, 20.95, 0.42, 8)), front: V2[] = [[a, B0], [b, B0], [b, EV], [c, AP], [a, EV]]; g.use(BRICK); sheet(g, f, front, hi ? twins : [], out - 0.12);
  g.quad(f.p(a, A + 0.55, 0), f.p(b, A + 0.55, 0), f.p(b, B0, out - 0.12), f.p(a, B0, out - 0.12)); g.quad(f.p(a, 20, back), f.p(a, 20, out - 0.12), f.p(a, EV, out - 0.12), f.p(a, EV, back)); g.quad(f.p(b, 20, out - 0.12), f.p(b, 20, back), f.p(b, EV, back), f.p(b, EV, out - 0.12));
  for (const [m, z0, z1, l] of [[COPPER, out, 0.1, 0.1], [SLATE, 0.1, back, -0.14]] as const) { g.use(m); g.quad(f.p(a, EV + l - 0.1, z1), f.p(a, EV + l - 0.1, z0), f.p(c, AP + l, z0), f.p(c, AP + l, z1)); g.quad(f.p(b, EV + l - 0.1, z0), f.p(b, EV + l - 0.1, z1), f.p(c, AP + l, z1), f.p(c, AP + l, z0)); }
  g.use(COPPER); g.quad(f.p(c, AP - 0.2, 0.1), f.p(a, EV - 0.3, 0.1), f.p(a, EV, 0.1), f.p(c, AP + 0.1, 0.1)); g.quad(f.p(b, EV - 0.3, 0.1), f.p(c, AP - 0.2, 0.1), f.p(c, AP + 0.1, 0.1), f.p(b, EV, 0.1)); g.use(BRICK); sheet(g, f.back(back), front.map(([u, v]): V2 => [f.len - u, v < 20 ? 20 : v]).reverse()); g.use(COPPER);
  if (!hi) { g.use(GL.dim); for (const o of [-0.75, 0.75]) g.quad(f.p(c + o - 0.4, 19.9, out - 0.1), f.p(c + o + 0.4, 19.9, out - 0.1), f.p(c + o + 0.4, 21.3, out - 0.1), f.p(c + o - 0.4, 21.3, out - 0.1)); g.use(GL.dark); sheet(g, f, arch(c - 1.3, 0.3, c + 1.3, SPRING, 1.3, 6), [], 0.13); return; }
  for (const e of [-1, 1]) beam(g, f.p(c + e * W, EV + 0.02, out - 0.02), f.p(c, AP + 0.06, out - 0.02), 0.28, 0.2, [f.nx * 0.001, 1, f.nz * 0.001], false); { const t = f.p(c, 0, out - 0.05); g.lathe(t[0], t[2], [[0.17, AP + 0.02], [0.1, AP + 0.3], [0.07, AP + 0.55], [0.16, AP + 0.68], [0.16, AP + 0.78], [0.05, AP + 0.9], [0, AP + 1.1]], 8); }
  for (const [i, l] of twins.entries()) { const k = f.sub(0, f.len, 0, out - 0.12); g.use(BRICK); reveal(g, k, l, 0, -0.22); window(g, k.sub(0, f.len, 0, -0.1), l, { ...spec(i ? 0.2 : 0.8, 0, [0.62]), depth: 0.1 }, BRICK); g.use(TERRA); archivolt(g, k, c + (i ? 0.75 : -0.75), 20.95, 0.46, 0.14, 0.08, 10, 20.95, true); }
  // a gablet of raised brick with a net of terracotta over the twin arches of the top floor
  g.use(TERRA); for (const e of [-1, 1]) beam(g, f.p(c + e * 1.55, 16.3, 0.05), f.p(c, 17.75, 0.05), 0.12, 0.14, [f.nx, 0, f.nz], false); for (let i = -2; i <= 2; i++) for (const e of [-1, 1]) { const u0 = c + i * 0.22; g.quad(f.p(u0 - e * 0.17 - 0.03, 17.02, 0.03), f.p(u0 - e * 0.17 + 0.03, 17.02, 0.03), f.p(u0 + e * 0.17 + 0.03, 17.36, 0.03), f.p(u0 + e * 0.17 - 0.03, 17.36, 0.03)); }
  // the door at the back of three arches, up six steps
  const rings: [number, number][] = [[PORT, 0.1], [PORT - 0.24, -0.16], [PORT - 0.48, -0.42], [PORT - 0.7, -1.3]], FL = 1.158;
  for (let i = 0; i + 1 < rings.length; i++) { const [r0, d0] = rings[i]!, [r1, d1] = rings[i + 1]!, m = i === 1 ? TERRA : STONE; g.use(m); reveal(g, f, arch(c - r0, 0.15, c + r0, SPRING, r0, 16), d0, d1, true); for (const e of [-1, 1]) { g.quad(f.p(c + (e < 0 ? -r0 : r1), 0.15, d1), f.p(c + (e < 0 ? -r1 : r0), 0.15, d1), f.p(c + (e < 0 ? -r1 : r0), SPRING, d1), f.p(c + (e < 0 ? -r0 : r1), SPRING, d1)); } archivolt(g, f.sub(0, f.len, 0, d1), c, SPRING, r1, r0 - r1, 0.001, 16, SPRING, false); }
  g.use(TERRA); archivolt(g, f, c, SPRING, PORT, 0.3, 0.16, 18, SPRING, true); for (const e of [-1, 1]) { slab(g, f, c + e * (PORT + 0.15) - 0.17, 0.12, c + e * (PORT + 0.15) + 0.17, SPRING - 0.12, 0, 0.14, 'b'); slab(g, f, c + e * (PORT + 0.15) - 0.23, SPRING - 0.12, c + e * (PORT + 0.15) + 0.23, SPRING + 0.06, 0, 0.2); for (const [r, d] of [[PORT - 0.12, -0.03], [PORT - 0.36, -0.29]] as const) { const p = f.p(c + e * r, 0, d); g.lathe(p[0], p[2], [[0.13, 0.15], [0.13, 0.4], [0.085, 0.48], [0.085, SPRING - 0.3], [0.14, SPRING - 0.12], [0.14, SPRING]], 9); } }
  const w = PORT - 0.7, k = f.sub(0, f.len, FL, -1.24); doors(g, k, c - w, c + w, 2.5, 2, { frame: SASH, glass: GL.lobby, pull: L.brass, d: 0, panel: 0.42 }); window(g, f.sub(0, f.len, 0, -1.2), arch(c - w, FL + 2.5, c + w, SPRING + 0.31, w, 14), { glass: GL.lobby, frame: SASH, depth: 0.05, t: 0.08, mullions: 1, transoms: [], bar: 0.05, reveal: SASH }, SASH);
  g.use(BASE); for (let i = 0; i < 6; i++) { const y = 0.15 + (i + 1) * 0.168, d = 0.66 - i * 0.3, h = i < 2 ? PORT + 0.1 : PORT - 0.26 - (i > 2 ? 0.24 : 0) - (i > 4 ? 0.1 : 0), e = i === 5 ? -1.3 : d - 0.3; g.quad(f.p(c - h, y - 0.168, d), f.p(c + h, y - 0.168, d), f.p(c + h, y, d), f.p(c - h, y, d)); g.quad(f.p(c - h, y, d), f.p(c + h, y, d), f.p(c + h, y, e), f.p(c - h, y, e)); if (i < 2) for (const s of [-1, 1]) { const u0 = c + s * h, p = [f.p(u0, 0.12, 0.1), f.p(u0, 0.12, d), f.p(u0, y, d), f.p(u0, y, 0.1)] as const; if (s < 0) g.quad(p[0], p[1], p[2], p[3]); else g.quad(p[1], p[0], p[3], p[2]); } }
}

/** Rounded end: brick piers, recessed sash windows on the chord, the turret with its cone. */
function nose(g: Geo, hi: boolean): void {
  const R = rng(8), seg = hi ? 5 : 2, arc = (m: number, a0: number, a1: number, prof: V2[], n = seg) => { g.use(m); g.lathe(CX, CZ, prof, n, [a0, a1]); };
  const cuts = [A_S, EYES[0]! - HALF, EYES[0]! + HALF, EYES[1]! - HALF, EYES[1]! + HALF, A_N], rows: [number, number, number][] = [[0.45, 1.55, 0], [2.48, 5.35, 1], [6.6, 9.5, 2], [11.12, 13.4, 3], [14.72, 17.1, 4]];
  if (!hi) { arc(BASE, A_S, A_N, [[R0 + 0.1, 0.1], [R0 + 0.1, 2.3]], 6); arc(BRICK, A_S, A_N, [[R0, 2.3], [R0, CORN]], 6); }
  for (let i = 0; i < 5; i++) if (hi && i % 2 === 0) { arc(BASE, cuts[i]!, cuts[i + 1]!, [[R0 + 0.12, 0.1], [R0 + 0.12, 2.3], [R0 + 0.12, 2.3], [R0 + 0.02, 2.42]]); arc(BRICK, cuts[i]!, cuts[i + 1]!, [[R0 + 0.02, 2.42], [R0 + 0.02, 9.6]]); arc(STONE, cuts[i]!, cuts[i + 1]!, [[R0 + 0.02, 9.6], [R0 + 0.02, BELT]]); arc(BRICK, cuts[i]!, cuts[i + 1]!, [[R0 + 0.02, BELT], [R0 + 0.02, 17.75]]); }
  if (hi) { // radial cheeks where the piers stand out from the window bays
    const cheek = (a: number, e: number, m: number, v0: number, v1: number, r: number) => { const p = polar(a, r), q = polar(a, R0 - 0.24), A: V3 = [p[0], v0, p[1]], B: V3 = [q[0], v0, q[1]], C: V3 = [q[0], v1, q[1]], D: V3 = [p[0], v1, p[1]]; g.use(m); if (e > 0) g.quad(A, B, C, D); else g.quad(B, A, D, C); };
    for (const [a, e] of [[A_S, -1], [A_N, 1]] as const) { cheek(a, e, BASE, 0.1, 2.42, R0 + 0.12); cheek(a, e, BRICK, 2.42, 17.75, R0 + 0.02); }
    for (const a of EYES) for (const e of [-1, 1]) { cheek(a + e * HALF, -e, BRICK, GUT - 0.1, 23.3, 2.09); cheek(a + e * HALF, -e, BASE, 0.1, 2.36, R0 + 0.12); cheek(a + e * HALF, -e, BRICK, 2.36, 9.6, R0 + 0.02); cheek(a + e * HALF, -e, STONE, 9.6, BELT, R0 + 0.02); cheek(a + e * HALF, -e, BRICK, BELT, 17.75, R0 + 0.02); }
  }
  EYES.forEach((a) => {
    const L0 = polar(a - HALF, R0), L1 = polar(a + HALF, R0), f = Face.from(L0[0], L0[1], L1[0], L1[1]), w = f.len;
    for (const [v0, v1, k] of rows) {
      if (!hi) { if (!k) continue; g.use(glassOf(R())); g.quad(f.p(0.05, v0, 0.24), f.p(w - 0.05, v0, 0.24), f.p(w - 0.05, v1, 0.24), f.p(0.05, v1, 0.24)); continue; }
      const l = rect(0, v0, w, v1), top = k < 4 ? rows[k + 1]![0] : 17.75, m = k === 0 ? BASE : k === 1 || k === 3 ? STONE : k === 2 ? STONE : BRICK; window(g, f, l, { ...spec(k ? R() : 0.1, k < 2 ? 1 : 0, k === 0 ? [] : k < 3 ? [0.76] : [0.5]), depth: 0.2 }, BRICK);
      // piece of wall between this window and the next, following the curve; its sill and head bridge back to the chord
      arc(m, a - HALF, a + HALF, [[R0 - 0.02, v1], [R0 - 0.02, top - 0.12], [R0 - 0.02, top - 0.12], [R0 + 0.07, top - 0.1], [R0 + 0.07, top - 0.1], [R0 + 0.07, top]], 6);
      const cap = (y: number, up: boolean, r: number) => { const ring: number[] = [L1[0], L1[1], L0[0], L0[1]]; for (let i = 0; i <= 6; i++) { const p = polar(lerp(a - HALF, a + HALF, i / 6), r); ring.push(p[0], p[1]); } g.cap(ccw(ring), y, up); }; g.use(STONE); cap(v1, false, R0 - 0.02); if (k < 4) cap(top, true, R0 + 0.07); if (!k) { g.use(BASE); cap(v0, true, R0 + 0.12); arc(BASE, a - HALF, a + HALF, [[R0 + 0.12, 0.1], [R0 + 0.12, v0]], 6); }
    }
  });
  // turret above the cornice
  const T0 = GUT, T1 = 23.0, Rt = 2.06, SP = 20.92; if (!hi) arc(BRICK, 0, Math.PI * 2, [[Rt, T0 - 1], [Rt, T1 + 0.3]], 10);
  else {
    const ks = [A_S - 0.35, EYES[0]! - HALF, EYES[0]! + HALF, EYES[1]! - HALF, EYES[1]! + HALF, A_N + 0.35]; for (const i of [0, 2, 4]) arc(BRICK, ks[i]!, ks[i + 1]!, [[Rt + 0.03, T0 - 0.1], [Rt + 0.03, T1 + 0.3]]); arc(BRICK, ks[5]!, ks[0]! + Math.PI * 2, [[Rt, T0 - 0.1], [Rt, T1 + 0.3]], 12);
    EYES.forEach((a) => {
      const L0 = polar(a - HALF, Rt), L1 = polar(a + HALF, Rt), f = Face.from(L0[0], L0[1], L1[0], L1[1]), w = f.len, c = w / 2, l = arch(0.1, T0 + 0.1, w - 0.1, SP, c - 0.1, 10), bulge = (p: V2, o: number): V3 => { const k = (p[0] - c) / Rt, an = a + Math.asin(Math.max(-1, Math.min(1, k))), q = polar(an, Rt + o); return [q[0], p[1], q[1]]; };
      window(g, f, l, { ...spec(R(), 1, [0.32, 0.67]), depth: 0.18 }, BRICK);
      // wall round the arch, bent to the curve: strips from the arch line out to the edge of the bay
      g.use(BRICK); const n = 10, inn: V2[] = [], out: V2[] = []; for (let i = 0; i <= n; i++) { const t = (i / n) * Math.PI; inn.push([c - Math.cos(t) * (c - 0.1), SP + Math.sin(t) * (c - 0.1)]); const top = T1 + 0.3; out.push(i <= 3 ? [0, lerp(SP, top, i / 3)] : i < 7 ? [(w * (i - 3)) / 4, top] : [w, lerp(SP, top, (10 - i) / 3)]); }
      const S = (p: V2, q: V2, r: V2, s: V2) => { const N = f.n, A = bulge(p, 0), B = bulge(q, 0), C = bulge(r, 0), D = bulge(s, 0), i = g.vertexCount; for (const [v, e] of [[A, p], [B, q], [C, r], [D, s]] as const) { const an = Math.atan2(-(v[2] - CZ), v[0] - CX); g.v(v, [Math.cos(an), 0, -Math.sin(an)], e[0], e[1]); } void N; g.tri(i, i + 1, i + 2); g.tri(i, i + 2, i + 3); };
      for (let i = 0; i < n; i++) S(inn[i]!, inn[i + 1]!, out[i + 1]!, out[i]!); S([0, T0], [0.1, T0], [0.1, SP], [0, SP]); S([w - 0.1, T0], [w, T0], [w, SP], [w - 0.1, SP]);
      // reveal between the curved skin and the flat window, ogee hood
      const loop: V2[] = [[0.1, T0], ...inn, [w - 0.1, T0]]; for (let i = 0; i + 1 < loop.length; i++) { const p = loop[i]!, q = loop[i + 1]!; if (Math.hypot(p[0] - q[0], p[1] - q[1]) < 1e-4) continue; g.quad(f.p(p[0], p[1], 0), f.p(q[0], q[1], 0), bulge(q, 0), bulge(p, 0)); }
      g.use(TERRA); const og = (t: number, r: number): V2 => { const x = Math.cos(t) * r, y = Math.sin(t) * r; return [c - x, SP + y + 0.95 * Math.max(0, 1 - Math.abs(x) / (r * 0.8)) ** 2]; }; for (let i = 0; i < 14; i++) { const t0 = (i / 14) * Math.PI, t1 = ((i + 1) / 14) * Math.PI, r0 = c * 0.92, r1 = c * 1.07, a0 = og(t0, r0), a1 = og(t1, r0), b1 = og(t1, r1), b0 = og(t0, r1); g.quad(bulge(a0, 0.09), bulge(a1, 0.09), bulge(b1, 0.09), bulge(b0, 0.09)); g.quad(bulge(b0, 0.09), bulge(b1, 0.09), bulge(b1, 0), bulge(b0, 0)); g.quad(bulge(a1, 0.09), bulge(a0, 0.09), bulge(a0, 0), bulge(a1, 0)); }
    });
    arc(TERRA, 0, Math.PI * 2, [[Rt, 22.95], [Rt + 0.1, 23.0], [Rt + 0.1, 23.1], [Rt + 0.04, 23.14], [Rt + 0.04, 23.4], [Rt + 0.26, 23.52], [Rt + 0.26, 23.72]], 24);
  }
  // copper cornice, cone and finial
  const n = hi ? 28 : 10; arc(COPPER, 0, Math.PI * 2, hi ? [[2.26, 23.68], [2.34, 23.74], [2.34, 23.74], [2.34, 23.84], [2.34, 23.84], [2.42, 23.92], [2.46, 24.04], [2.42, 24.16], [2.2, 24.24], [2.2, 24.24], [1.94, 24.34], [1.94, 24.34], [1.78, 24.44], [1.78, 24.44], [0.27, 28.3], [0.27, 28.3], [0.36, 28.36], [0.36, 28.46], [0.22, 28.56], [0.16, 28.9], [0.1, 29.1], [0.1, 29.1], [0.27, 29.24], [0.29, 29.36], [0.2, 29.5], [0.07, 29.56], [0.06, 29.76], [0.15, 29.86], [0.15, 29.94], [0, 30.1]] : [[2.06, 23.1], [2.5, 23.9], [1.7, 24.4], [0.24, 28.4], [0, 30]], n);
  if (hi) { g.use(COPPER_D); for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2, p = polar(a, 1.8), q = polar(a, 0.29); beam(g, [p[0], 24.44, p[1]], [q[0], 28.3, q[1]], 0.05, 0.05, [Math.cos(a), 0.36, -Math.sin(a)], false); } for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2, b = ((i + 1) / 24) * Math.PI * 2, p = polar(a, 2.3), q = polar(b, 2.3); beam(g, [p[0], 24.5, p[1]], [q[0], 24.5, q[1]], 0.05, 0.03, [0, 1, 0], false); const o = polar(a, 2.36); beam(g, [o[0], 24.2, o[1]], [p[0], 24.5, p[1]], 0.02, 0.02, [Math.cos(a), 0, -Math.sin(a)], false); } }
}

/** Belt, corbelled frieze with its looped lattice, copper gutter: right round the three brick sides. */
function mouldings(g: Geo, hi: boolean): void {
  const p = outline(hi ? 14 : 6); g.use(STONE); sweep(g, p, false, hi ? [[0, BELT - 0.12], [0.1, BELT - 0.06], [0.24, BELT + 0.12], [0.26, BELT + 0.26], [0.2, BELT + 0.36], [0, BELT + 0.5]] : [[0, BELT - 0.1], [0.25, BELT + 0.2], [0, BELT + 0.5]], 0, false);
  if (hi) { g.use(BRICK); sweep(g, p, false, [[0, 17.7], [0.12, 17.78], [0.12, 18.02], [0.17, 18.04], [0.17, 18.12], [0.03, 18.16], [0.03, 18.86], [0.17, 18.9], [0.17, 19.0], [0.1, 19.02], [0.1, CORN + 0.04], [0.42, CORN + 0.14], [0.42, CORN + 0.27]], 0, false); g.use(BRICK_D); sweep(g, p, false, [[0.05, 18.17], [0.05, 18.85]], 0, false); }
  else { g.use(BRICK); sweep(g, p, false, [[0, 17.7], [0.14, 17.8], [0.14, CORN]], 0, false); }
  g.use(COPPER); sweep(g, p, false, hi ? [[0.38, CORN + 0.25], [0.5, CORN + 0.27], [0.6, CORN + 0.36], [0.62, CORN + 0.48], [0.54, CORN + 0.54], [0, GUT]] : [[0.1, CORN], [0.55, CORN + 0.15], [0.6, CORN + 0.48], [0, GUT]], 0, false);
  g.use(BRICK); for (const { f } of SIDES) { g.quad(f.p(0, GUT - 0.02), f.p(f.len, GUT - 0.02), f.p(f.len, EAVE + 0.78), f.p(0, EAVE + 0.78)); g.quad(f.p(0, EAVE + 0.78), f.p(f.len, EAVE + 0.78), f.p(f.len, EAVE + 0.8, -0.4), f.p(0, EAVE + 0.8, -0.4)); } if (!hi) return;
  for (const { f } of SIDES) {
    const n = Math.round((f.len - 0.4) / 0.62); g.use(TERRA); for (let i = 0; i < n; i++) { const c = 0.2 + ((i + 0.5) / n) * (f.len - 0.4), e = 0.27, d = 0.1, t = 0.06; for (const k of [-1, 1]) { const A = (o: number, v: number): V3 => f.p(c + o, v, d); g.quad(A(-e * k - t, 18.18), A(-e * k + t, 18.18), A(e * k + t, 18.84), A(e * k - t, 18.84)); } }
    g.use(BRICK); const m = Math.round(f.len / 0.46); for (let i = 0; i < m; i++) { const c = ((i + 0.5) / m) * f.len; slab(g, f, c - 0.1, 17.6, c + 0.1, 17.8, 0, 0.12, 't'); }
    const b = Math.round(f.len / 1.3); for (let i = 0; i < b; i++) { const c = ((i + 0.5) / b) * f.len; slab(g, f, c - 0.09, CORN - 0.2, c + 0.09, CORN + 0.04, 0.08, 0.34, 't'); }
  }
  g.use(TERRA); for (let i = 0; i < 13; i++) { const a = lerp(A_S + 0.12, A_N - 0.12, i / 12), w = 0.115; for (const k of [-1, 1]) { const q = (o: number, v: number): V3 => { const p2 = polar(a + (o * k) / R0, R0 + 0.1); return [p2[0], v, p2[1]]; }; const s = 0.022; if (k > 0) g.quad(q(-w - s, 18.18), q(-w + s, 18.18), q(w + s, 18.84), q(w - s, 18.84)); else g.quad(q(-w + s, 18.18), q(-w - s, 18.18), q(w - s, 18.84), q(w + s, 18.84)); } }
}

/** Blind party wall to the park with stepped shoulders and a painted cloth façade that seems to have come loose. */
function westWall(g: Geo, hi: boolean): void {
  const f = WF, l = f.len, st = [[0, 21.0], [0.4, 21.75], [0.8, 22.5], [1.2, 23.25], [1.6, 23.9]] as const, out: V2[] = [[0, 0.1], [l, 0.1]]; st.forEach(([d, v], i) => { out.push([l - d, v]); const n = st[i + 1]; if (n) out.push([l - n[0], v]); }); [...st].reverse().forEach(([d, v], i, a) => { out.push([d, v]); const n = a[i + 1]; if (n) out.push([d, n[1]]); });
  g.use(BRICK); sheet(g, f, out); boss(g, f, out, -0.42, 0, [], false); sheet(g, f.back(-0.42), out.map(([u, v]): V2 => [l - u, v]).filter((p) => p[1] > 0)); g.use(COPPER); slab(g, f, 1.55, 23.88, l - 1.55, 24.02, -0.48, 0.06); for (const [d, v] of st.slice(0, 4)) for (const u of [d - 0.05, l - d - 0.4]) slab(g, f, u, v, u + 0.45, v + 0.08, -0.46, 0.06);
  g.use(BASE); slab(g, f, 0, 0.1, l, 2.3, 0, 0.1, 'b'); g.use(GL.dark); slab(g, f, 7.4, 2.7, 8.9, 4.5, 0, 0.03); if (hi) { g.use(BRICK); slab(g, f, 2.0, 2.3, 3.5, 24.3, 0, 0.09, 'b'); g.use(COPPER); slab(g, f, 1.95, 24.3, 3.55, 24.4, -0.45, 0.14); }
  // own simple composition after the idea of the well-known mural: a painted façade pinned up at four points
  const cloth: V2[] = [[4.5, 6.9], [6.2, 6.1], [8.2, 5.8], [10.2, 5.9], [12.1, 5.2], [12.0, 8.4], [12.9, 11.8], [13.9, 14.4], [14.5, 16.6], [13.6, 18.6], [12.9, 20.4], [12.3, 22.7], [10.6, 21.9], [8.2, 21.35], [6.1, 21.2], [4.2, 21.5], [4.7, 19.8], [4.9, 18.4], [4.2, 16.9], [3.7, 16.1], [4.1, 13.6], [4.5, 10.9]];
  const D = 0.1, flat = (m: number, p: V2[], d: number) => { g.use(m); sheet(g, f, p, [], D + d); }; if (hi) flat(PAINT.shade, cloth.map(([u, v]): V2 => [u + 0.42, v - 0.5]), 0.004); flat(PAINT.wall, cloth, hi ? 0.012 : 0.03);
  const cols = [5.65, 7.85, 10.05, 12.05], box = (m: number, u0: number, v0: number, u1: number, v1: number, d: number) => { g.use(m); g.quad(f.p(u0, v0, D + d), f.p(u1, v0, D + d), f.p(u1, v1, D + d), f.p(u0, v1, D + d)); };
  if (!hi) { for (const c of cols) for (const [a, b] of [[7.2, 9.3], [10.7, 12.7], [14.2, 16.4], [18, 20]] as const) if (c < 12 || a > 14) box(PAINT.dark, c - 0.5, a, c + 0.5, b, 0.12); box(PAINT.foldL, 11.4, 18.2, 12.7, 20.6, 0.13); return; }
  for (const u of [6.75, 8.95, 11.1]) { box(PAINT.pier, u - 0.33, 10.2, u + 0.33, 17.2, 0.02); box(PAINT.light, u - 0.36, 16.3, u + 0.36, 16.95, 0.028); box(PAINT.light, u - 0.36, 10.3, u + 0.36, 10.95, 0.028); }
  for (const [v, h] of [[17.3, 0.16], [13.25, 0.1], [9.95, 0.18]] as const) box(PAINT.light, v > 15 ? 4.75 : 4.45, v, v > 15 ? 13.6 : v > 12 ? 13.4 : 12.3, v + h, 0.026);
  cols.forEach((c, i) => {
    const last = i === 3, first = i === 0, w = 0.5; for (const [a, b, r] of [[7.3, 9.0, 1], [10.75, 12.6, 0], [14.1, 16.5, 0], [17.7, 19.7, 1]] as const) {
      if (last && a < 14) continue; box(PAINT.trim, c - w - 0.17, a - 0.15, c + w + 0.17, b + (r ? 0 : 0.17), 0.026); const l2 = r ? arch(c - w, a, c + w, b, w, 10) : rect(c - w, a, c + w, b); if (r) { g.use(PAINT.light); archivolt(g, f, c, b, w + 0.05, 0.2, D + 0.03, 10); } flat(PAINT.sky, l2, 0.034); const k = (i + a) % 2 > 1 ? 0.35 : 0.55; box(PAINT.dark, c - w, a, c + w, lerp(a, b, k), 0.04); box(PAINT.trim, c - w, lerp(a, b, k) - 0.03, c + w, lerp(a, b, k) + 0.03, 0.045); box(PAINT.dark, c + w - 0.16, lerp(a, b, k), c + w, b, 0.042); void first;
    } });
  // curled hems: a light front fold, a shaded inner one
  const curl = (m: number, p: V2[], d: number) => flat(m, p, d);
  curl(PAINT.foldD, [[12.3, 22.7], [11.2, 20.1], [10.2, 18.6], [11.3, 18.2], [12.5, 18.5], [13.7, 18.4], [12.9, 20.4]], 0.05); curl(PAINT.foldL, [[12.3, 22.7], [10.9, 20.0], [10.2, 18.6], [11.0, 18.45], [11.8, 19.6]], 0.056); curl(PAINT.fold, [[12.3, 22.7], [12.3, 20.6], [12.4, 18.75], [13.1, 18.55], [13.6, 18.6], [12.9, 20.4]], 0.056); curl(PAINT.foldD, [[13.7, 18.4], [12.9, 17.6], [13.1, 16.9], [14.5, 16.6]], 0.052);
  curl(PAINT.fold, [[4.2, 21.5], [5.3, 20.4], [5.75, 19.2], [5.2, 17.9], [3.7, 16.1], [4.2, 16.9], [4.9, 18.4], [4.7, 19.8]], 0.05); curl(PAINT.foldD, [[5.3, 20.4], [5.75, 19.2], [5.2, 17.9], [5.35, 19.2]], 0.056);
  curl(PAINT.fold, [[14.5, 16.6], [13.3, 13.4], [11.6, 10.2], [11.0, 7.1], [11.2, 5.9], [12.1, 5.2], [12.0, 8.4], [12.9, 11.8], [13.9, 14.4]], 0.05); curl(PAINT.foldL, [[14.5, 16.6], [13.5, 13.4], [12.1, 10.2], [11.6, 7.4], [11.5, 5.8], [12.1, 5.2], [12.0, 8.4], [12.9, 11.8], [13.9, 14.4]], 0.054); curl(PAINT.foldD, [[12.1, 10.2], [11.6, 7.4], [11.5, 5.8], [11.8, 5.5], [11.95, 8.4]], 0.058);
  curl(PAINT.foldL, [[3.7, 16.1], [4.5, 13.2], [5.4, 10.4], [6.4, 9.0], [5.6, 8.3], [4.5, 6.9], [4.5, 10.9], [4.1, 13.6]], 0.05); curl(PAINT.foldD, [[4.5, 10.9], [5.4, 10.4], [6.4, 9.0], [5.3, 9.3]], 0.056); g.use(PAINT.light); for (const [u, v] of [[4.35, 21.25], [12.15, 22.35], [14.2, 16.55], [3.95, 16.1]] as const) { const p = f.p(u, v, D + 0.07); g.disc(p, f.n, 0.13, 10); }
}

/** Iron stairs: a zigzag of flights and landings from the attic down to a ladder above the pavement. On Wellington Street there are two, tied together by long galleries. */
function fireEscape(g: Geo, q: Side): void {
  const { f, u } = q, U = (s: number) => u(s), DP = 0.98, south = q.f === SF, B = (a: V3, b: V3, w: number, h = w, up: V3 = [0, 1, 0]) => beam(g, a, b, w, h, up, false); g.use(IRON);
  /** `gaps`: where a flight arrives at the outer edge or an end is open */
  const landing = (s0: number, s1: number, v: number, ends: '' | 'l' | 'r' | 'lr' = '') => {
    const a = Math.min(U(s0), U(s1)), b = Math.max(U(s0), U(s1)); boss(g, f, rect(a, v - 0.05, b, v), 0.02, DP); g.quad(f.p(a, v - 0.05, 0.02), f.p(b, v - 0.05, 0.02), f.p(b, v - 0.05, DP), f.p(a, v - 0.05, DP));
    for (const h of [0.55, 1.05]) { B(f.p(a, v + h, DP), f.p(b, v + h, DP), 0.035); for (const [e, k] of [[a, 'l'], [b, 'r']] as const) if (!ends.includes(k)) B(f.p(e, v + h, 0.02), f.p(e, v + h, DP), 0.035); }
    const n = Math.max(2, Math.round((b - a) / 0.8)); for (let i = 0; i <= n; i++) { const c = lerp(a, b, i / n); B(f.p(c, v, DP), f.p(c, v + 1.05, DP), 0.035, 0.035, [1, 0, 0]); if (i < n) { const d = lerp(a, b, (i + 1) / n); B(f.p(c, v + (i % 2 ? 0.05 : 1), DP), f.p(d, v + (i % 2 ? 1 : 0.05), DP), 0.02); } }
    const m = Math.max(1, Math.round((b - a) / 2.6)); for (let i = 0; i <= m; i++) { const e = lerp(a + 0.12, b - 0.12, i / m); B(f.p(e, v - 0.05, DP - 0.1), f.p(e, v - 0.95, 0.02), 0.05); }
  };
  const flight = (s0: number, v0: number, s1: number, v1: number, d: number) => { const n = Math.round((v1 - v0) / 0.24), P = (t: number, e: number, h = 0): V3 => f.p(lerp(U(s0), U(s1), t), lerp(v0, v1, t) + h, d + e); for (const e of [0, 0.42]) { B(P(0, e), P(1, e), 0.03, 0.16); B(P(0, e, 0.85), P(1, e, 0.85), 0.03); for (const t of [0.05, 0.5, 0.95]) B(P(t, e), P(t, e, 0.85), 0.025, 0.025, [1, 0, 0]); } for (let i = 1; i < n; i++) { const t = i / n, w = 0.1, c = lerp(U(s0), U(s1), t), v = lerp(v0, v1, t); g.quad2(f.p(c - w, v, d + 0.42), f.p(c + w, v, d + 0.42), f.p(c + w, v, d), f.p(c - w, v, d)); } };
  const ladder = (s: number, v: number) => { for (const e of [-0.22, 0.22]) B(f.p(U(s) + e, 2.2, DP + 0.02), f.p(U(s) + e, v + 1, DP + 0.02), 0.035, 0.035, [1, 0, 0]); for (let y = 2.35; y < v; y += 0.3) B(f.p(U(s) - 0.22, y, DP + 0.02), f.p(U(s) + 0.22, y, DP + 0.02), 0.025); };
  /** One zigzag: main landings from s0 to s1 at the heights lv, half landings beyond h1, on the side of h0. */
  const zigzag = (lv: number[], s0: number, s1: number, h0: number, h1: number, first: number, deck: (v: number, i: number) => void) => { const open = (U(h1) > U(h0)) ? 'r' : 'l'; lv.forEach((v, i) => { deck(v, i); const m = i ? (lv[i - 1]! + v) / 2 : first; landing(h0, h1, m, open); flight(h1, m, s0, v, 0.06); if (i) flight(s0, lv[i - 1]!, h1, m, 0.52); }); ladder((h0 + h1) / 2 - Math.sign(h1 - h0) * 0.12, first); void s1; };
  if (south) { zigzag([6.35, 10.95, 14.55, 20.15], 5.55, 8.0, 2.6, 3.9, 4.25, (v) => landing(5.55, 8.0, v, 'r')); return; }
  // stair by the entrance bay with one long flight to the attic, stair at the corner of the park, galleries between them
  const L3 = 14.6, L2 = 11.05, L1 = 6.35, E = 34.5; landing(18.4, E, L3); landing(23.2, E, L2); landing(23.2, 25.0, L1, 'r'); landing(24.0, 25.7, 20.15, 'r'); flight(19.7, L3, 24.0, 20.15, 0.5);
  for (const [v, m, w] of [[L3, 12.8, 0.06], [L2, 8.7, 0.06], [L1, 4.2, 0.06]] as const) { landing(20.5, 21.7, m, 'l'); flight(21.7, m, 23.2, v, w); } flight(23.2, L2, 21.7, 12.8, 0.52); flight(23.2, L1, 21.7, 8.7, 0.52); ladder(21.0, 4.2);
  landing(33.0, 35.0, 20.15, 'l'); landing(33.0, E, L1, 'l'); for (const [v, m] of [[20.15, 17.35], [L3, 12.8], [L2, 8.7], [L1, 4.2]] as const) { landing(36.6, 37.8, m, 'r'); flight(36.6, m, v > 20 ? 35.0 : E, v, 0.06); } for (const [v, m] of [[L3, 17.35], [L2, 12.8], [L1, 8.7]] as const) flight(E, v, 36.6, m, 0.52); ladder(37.3, 4.2);
}

/** Iron railing round the steps to the cellar bar at the prow: from Front Street to just past the point. */
const YARD: V2[] = (() => { const o: V2[] = [polar(-76 * D2R, R0 + 0.05)]; for (let i = 0; i <= 10; i++) o.push(polar(lerp(-76, 24, i / 10) * D2R, 3)); o.push(polar(24 * D2R, R0 + 0.05)); return o; })();
function yard(g: Geo): void {
  g.use(IRON); YARD.forEach((p, i) => {
    const q = YARD[i + 1]; g.cylinder([p[0], 0.13, p[1]], [p[0], 1.22, p[1]], 0.025, 0.025, 5); if (!q) return; const l = Math.hypot(q[0] - p[0], q[1] - p[1]), n = Math.round(l / 0.13); for (const y of [0.3, 1.0]) beam(g, [p[0], y, p[1]], [q[0], y, q[1]], 0.03, 0.03, [0, 1, 0], false);
    for (let k = 1; k < n; k++) { const x = lerp(p[0], q[0], k / n), z = lerp(p[1], q[1], k / n), w = 0.009; g.quad2([x - w, 0.2, z], [x + w, 0.2, z], [x + w, 1.02, z], [x - w, 1.02, z]); g.quad2([x, 0.2, z - w], [x, 0.2, z + w], [x, 1.02, z + w], [x, 1.02, z - w]); g.quad2([x - 0.022, 1.02, z], [x + 0.022, 1.02, z], [x + 0.001, 1.13, z], [x - 0.001, 1.13, z]); }
  });
}

function build(hi: boolean): Geo {
  const g = new Geo();
  SIDES.forEach((q, i) => side(g, hi, q, 40 + i * 9));
  nose(g, hi); mouldings(g, hi); westWall(g, hi);
  const a = SF.p(0.3, 0, -1.4), b = SF.p(SF.len - 1.2, 0, -1.4), c = NF.p(1.2, 0, -1.4), d = NF.p(NF.len - 0.3, 0, -1.4); g.use(ROOF); g.cap(ccw([a[0], a[2], b[0], b[2], c[0], c[2], d[0], d[2]]), TOP);
  if (hi) { yard(g); for (const q of SIDES) fireEscape(g, q); g.use(L.panelGrey); for (const [x, z, w, h] of [[553, 8.5, 2.2, 1.3], [557.5, 9.2, 1.6, 1.0], [561, 7.6, 1.4, 1.1], [565.5, 6.9, 1.2, 0.8]] as const) g.bevelBox(X(x), TOP + h / 2, Z(z), w, h, 1.3, 0.04); const p = polar(EYES[0]! + 0.02, R0 + 0.42); g.use(M.lampWarm); g.ellipsoid([p[0], 2.02, p[1]], [0.17, 0.17, 0.17], 12, 8); g.use(IRON); g.cylinder([p[0], 1.72, p[1]], [p[0], 1.88, p[1]], 0.07, 0.05, 8); }
  return clean(g);
}

export const flatiron: LandmarkDef = {
  id: 'flatiron', name: 'Gooderham Building', x: OX, z: OZ, yaw: 0,
  blurb: 'Toronto\'s Flatiron, built in 1892 as the office of the Gooderham distillery family, a decade before New York\'s. Walk round to the park side for the painted façade that hangs like a loose curtain.',
  clear: [ccw([540, -0.5, 540, 19.5, 552, 19.5, 585.5, 8.5, 585.5, -0.5])],
  view: lookFrom(600, 17, 577, 8),
  build() {
    const ring = outline(5); return { geo: build(true), far: build(false), lights: [{ pos: [CX + 2.6, 2.1, CZ + 0.7], color: [1, 0.8, 0.55], intensity: 9, range: 9 }], solid: [shift(ring, OX, OZ), shift(ccw([...YARD, polar(24 * D2R, 1.4), polar(-76 * D2R, 1.4)].flat()), OX, OZ)] };
  },
};
