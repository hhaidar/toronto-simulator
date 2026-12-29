/**
 * Bata Shoe Museum, Bloor Street West at St. George Street: Raymond Moriyama's shoe box of 1995. Walls of French limestone lean outwards over a band of shop windows, a dark copper lid lies askew
 * on them, highest over the corner, and where the front half of the box is pulled away a wedge of glass stands in the gap: the door. Outline after OpenStreetMap, heights after the City's survey
 * and photographs (docs/credits/north-museums.md); the south side towards the lane is a guess.
 */
import { Geo, type M4, type V2, type V3 } from '../../core/geo.ts';
import { defineMaterial, M } from '../../core/materials.ts';
import { panes, plain } from './campus-modern.ts';
import { CH, facet } from './church-kit.ts';
import { Face, PANEL, beam, ccw, clean, doors, lerp, lookFrom, rail, sheet, shift, slab, text } from './kit.ts';
import { GL, L } from './mats.ts';
import type { LandmarkBuild, LandmarkDef } from './types.ts';

const OX = -832, OZ = -2598, F = (ax: number, az: number, bx: number, bz: number): Face => Face.from(ax - OX, az - OZ, bx - OX, bz - OZ);
const STONE = defineMaterial('bata.stone', { color: [0.7, 0.645, 0.56], rough: 0.84, tex: 'limestone' }), JOINT = defineMaterial('bata.joint', { color: [0.46, 0.41, 0.34], rough: 0.95 }), COPPER = CH.tin;
const CLOTH = defineMaterial('bata.banner', { color: [0.06, 0.105, 0.27], rough: 0.85 }), SKY = defineMaterial('bata.banner.sky', { color: [0.16, 0.42, 0.72], rough: 0.85 }), RED = defineMaterial('bata.banner.red', { color: [0.78, 0.2, 0.12], rough: 0.85 }), LIME = defineMaterial('bata.banner.lime', { color: [0.66, 0.66, 0.2], rough: 0.85 });
/** How far the walls lean out per metre, top of the shop windows, top of the front half. */ const K = 0.075, GLASS = 2.45, SLAB = 9.5;
/** Corners at the foot; the outline of the survey is where the walls are widest, at their top. */ const NE: V2 = [-809.9, -2605.55], SE: V2 = [-809.9, -2590.1], W = -854.9, AT = (x: number): number => NE[1] + (NE[0] - x) * 0.0797;
const N = F(NE[0], NE[1], W, AT(W)), E = F(SE[0], SE[1], NE[0], NE[1]), JX = -835.4, S = F(JX, AT(JX), W, -2605.45);
/** Top of the walls and top of the lid at a place: both fall towards the south and the west. */
const top = (x: number, z: number): number => 12 - (0.95 * (NE[0] - x)) / 45 - (0.35 * (z - NE[1])) / 16, lid = (x: number, z: number): number => 13.5 - (1.6 * (-808 - x)) / 47 - (0.65 * (z + 2608)) / 18;

/** Draws in the plane of a wall that leans out by k. */
function leaning(g: Geo, f: Face, k: number, draw: (t: Geo, p: Face) => void): void { const t = new Geo(); draw(t, PANEL); const m: M4 = [f.ux, 0, f.uz, 0, f.nx * k, 1, f.nz * k, 0, f.nx, 0, f.nz, 0, f.o[0], f.o[1], f.o[2], 1]; g.append(t, m); }
/** The joints between the slabs of stone: every row and every column, cut off where the wall ends. */
function joints(g: Geo, f: Face, poly: V2[], du: number, dv: number): void {
  const cut = (a: 0 | 1, at: number): number[] => poly.flatMap((p, i) => { const q = poly[(i + 1) % poly.length]!; return (p[a] - at) * (q[a] - at) < 0 ? [lerp(p[1 - a]!, q[1 - a]!, (at - p[a]) / (q[a] - p[a]))] : []; }).sort((x, y) => x - y), lo = (a: 0 | 1): number => Math.min(...poly.map((p) => p[a])), hi = (a: 0 | 1): number => Math.max(...poly.map((p) => p[a])), e = 0.013, d = 0.02; g.use(JOINT);
  for (let v = Math.ceil(lo(1) / dv + 0.1) * dv; v < hi(1) - 0.1; v += dv) { const c = cut(1, v + 0.0007); for (let i = 0; i + 1 < c.length; i += 2) plain(g, f, v - e, v + e, c[i]!, c[i + 1]!, d); }
  for (let u = Math.ceil(lo(0) / du + 0.1) * du; u < hi(0) - 0.1; u += du) { const c = cut(0, u + 0.0007); for (let i = 0; i + 1 < c.length; i += 2) plain(g, f, c[i]!, c[i + 1]!, u - e, u + e, d); }
}
const stone = (g: Geo, hi: boolean, f: Face, poly: V2[]): void => { g.use(STONE); sheet(g, f, poly); if (hi) joints(g, f, poly, 0.92, 0.54); };
/** Cloth on two bars with a few shoes on it, none of them a real poster of the museum. */
function banner(g: Geo, hi: boolean, f: Face, u: number, v: number, w: number, h: number): void {
  g.use(CLOTH); slab(g, f, u, v, u + w, v + h, 0.14, 0.17); g.quad(f.p(u + w, v, 0.14), f.p(u, v, 0.14), f.p(u, v + h, 0.14), f.p(u + w, v + h, 0.14)); const at = (x: number, y: number): V2 => [u + x * w, v + y * h], shoe = (x: number, y: number, s: number, mat: number): void => { const P = (a: number, b: number): V2 => at(x + a * s, y + (b * s * w) / h); g.use(mat); sheet(g, f, [P(0, 0), P(0.1, 0), P(0.16, 0.24), P(0.42, 0.06), P(0.95, 0), P(1, 0.09), P(0.62, 0.3), P(0.42, 0.62), P(0.36, 0.95), P(0.02, 0.92), P(0.06, 0.45)], [], 0.195); };
  shoe(0.12, 0.64, 0.4, SKY); shoe(0.44, 0.31, 0.42, RED); shoe(0.12, 0.15, 0.36, LIME); if (!hi) return; g.use(LIME); text(g, f, 'Bata Shoe Museum', u + w / 2, v + h * 0.045, w * 0.062, { center: true, d: 0.195, weight: 0.13 }); g.use(L.steelWhite); for (const y of [v - 0.02, v + h + 0.02]) slab(g, f, u - 0.12, y - 0.03, u + w + 0.12, y + 0.03, 0.02, 0.2);
}
/** Shop windows under the overhang. */
function base(g: Geo, hi: boolean, f: Face, u0: number, u1: number, seed: number): void { panes(g, hi, f, u0, u1, 0.12, GLASS + 0.1, -0.35, Math.round((u1 - u0) / 2.3), L.frameDark, seed, { w: 0.06 }); g.use(L.graniteDark); slab(g, f, u0, 0, u1, 0.14, -0.4, -0.25, 'lrb'); }

function box(g: Geo, hi: boolean): void {
  const cos = -N.ux, cN = (K - K * (N.nx * E.nx + N.nz * E.nz)) / (N.ux * E.nx + N.uz * E.nz), cE = (K - K * (N.nx * E.nx + N.nz * E.nz)) / (E.ux * N.nx + E.uz * N.nz), Lw = N.len, uJ = (NE[0] - JX) / cos, uG = (NE[0] + 831.9) / cos, tN = top(...NE), tW = top(W, AT(W)), tS = top(...SE);
  leaning(g, N, K, (t, f) => { stone(t, hi, f, [[cN * GLASS, GLASS], [uG, GLASS], [uG, 0], [uJ, 0], [uJ, SLAB - 0.9], [Lw - 1.5, SLAB - 0.9], [Lw - 1.5, 0], [Lw, 0], [Lw, tW], [cN * tN, tN]]); t.use(STONE); t.quad(f.p(cN * GLASS, GLASS, -0.4), f.p(uG, GLASS, -0.4), f.p(uG, GLASS, 0), f.p(cN * GLASS, GLASS, 0)); t.quad(f.p(uG, 0, -0.4), f.p(uG, 0, 0), f.p(uG, GLASS, 0), f.p(uG, GLASS, -0.4)); banner(t, hi, f, 12.6, 4.1, 5.1, 6.1); if (!hi) return; const q = f.sub(0, f.len, 0, 0.03); t.use(COPPER); for (const [i, s] of ['The', 'Bata', 'Shoe', 'Museum'].entries()) text(t, q, s, uG + 1.05, 2.28 - i * 0.34, 0.28, { depth: 0.05, weight: 0.17 });
    const curve = (a: V2[]): void => { t.use(JOINT); for (let i = 0; i + 1 < a.length; i++) { const p = a[i]!, r = a[i + 1]!, l = Math.hypot(r[0] - p[0], r[1] - p[1]), x = (-(r[1] - p[1]) / l) * 0.012, y = ((r[0] - p[0]) / l) * 0.012; t.quad(f.p(p[0] - x, p[1] - y, 0.024), f.p(r[0] - x, r[1] - y, 0.024), f.p(r[0] + x, r[1] + y, 0.024), f.p(p[0] + x, p[1] + y, 0.024)); } }; curve([[0.35, 0.98], [0.62, 1.2], [0.74, 1.62], [0.55, 2.1], [0.5, 2.6], [0.72, 3.05], [1.3, 2.8], [1.95, 2.2], [2.45, 1.7], [2.6, 1.4], [3.2, 1.35], [3.8, 0.95]].map(([a, b]): V2 => [uG + a!, b!])); });
  leaning(g, E, K, (t, f) => { const l = E.len; stone(t, hi, f, [[0, GLASS], [l + cE * GLASS, GLASS], [l + cE * tN, tN], [0, tS]]); t.use(STONE); t.quad(f.p(0, GLASS, -0.4), f.p(l + cE * GLASS, GLASS, -0.4), f.p(l + cE * GLASS, GLASS, 0), f.p(0, GLASS, 0)); banner(t, hi, f, l * 0.36, 3.9, 5.1, 6.6); });
  // under the overhang: glass round the corner, two piers of concrete and a door at the south end
  base(g, hi, N, 0.35, uG, 31); base(g, hi, E, 3.9, E.len - 0.35, 47); { g.use(GL.lobby); const c = [N.p(0.35, 0, -0.35), E.p(E.len - 0.35, 0, -0.35)]; g.quad([c[1]![0], 0, c[1]![2]], [c[0]![0], 0, c[0]![2]], [c[0]![0], GLASS + 0.1, c[0]![2]], [c[1]![0], GLASS + 0.1, c[1]![2]]); }
  g.use(M.concrete); plain(g, E, 0, GLASS + 0.1, 0, 3.9, -0.9); for (const [a, b] of [[0, 0.95], [2.75, 3.9]] as const) slab(g, E, a, 0, b, GLASS + 0.1, -0.9, 0.06, 'tb'); if (hi) { g.use(L.frameDark); slab(g, E, 1.2, 0, 2.5, 2.15, -0.9, -0.84, 'b'); }
  // quiet sides
  const west = F(W, AT(W), W, -2589.1), s0 = F(W, -2589.1, -842.66, -2588.97), s1 = F(-842.66, -2588.97, -833.05, -2590.33), s2 = F(-833.05, -2590.33, SE[0], SE[1]); const side = (f: Face, a: number, b: number): void => stone(g, hi, f, [[0, 0], [f.len, 0], [f.len, b], [0, a]]);
  stone(g, hi, west, [[0, 0], [west.len, 0], [west.len, top(W, -2589.1)], [-K * tW, tW]]); side(s0, top(W, -2589.1), top(-842.66, -2589)); side(s1, top(-842.66, -2589), top(-833.05, -2590.3)); side(s2, top(-833.05, -2590.3), tS); { const p = E.p(0, 0), q = E.p(0, tS, K * tS), r = E.p(0, tS); g.use(STONE); g.face3([p[0], 0, p[2]], [q[0], tS, q[2]], [r[0], tS, r[2]]); } if (hi) { panes(g, hi, s2, 4, 9, 6.2, 7.6, 0.03, 4, L.frameDark, 5); g.use(L.frameDark); slab(g, s2, 13, 0, 14.4, 2.2, 0, 0.05, 'b'); }
  // roof deck behind the walls, so that nobody looks into the box between wall and lid
  g.use(COPPER); const inn = (x: number, z: number): V3 => [x - OX, top(x, z) - 0.02, z - OZ]; const R: V2[] = [[W, AT(W) - 0.6], [W, -2589.1], [-842.66, -2588.97], [-833.05, -2590.33], [SE[0] + 0.85, SE[1]], [NE[0] + 0.85, NE[1] - 0.85]]; for (let i = 1; i + 1 < R.length; i++) facet(g, null, inn(...R[0]!), inn(...R[i]!), inn(...R[i + 1]!));
}
/** The front half of the box: a wall of its own that swings out towards the street, with the slot behind it. */
function front(g: Geo, hi: boolean): void {
  const L0 = S.len, thick = 0.9, foot = 3; leaning(g, S, K, (t, f) => {
    stone(t, hi, f, [[0, 7.7], [11.6, 0], [15.4, 0], [15.4, foot], [L0, foot], [L0, SLAB], [0, SLAB]]); t.use(STONE); t.quad(f.p(L0, foot, 0), f.p(L0, foot, -thick), f.p(L0, SLAB, -thick), f.p(L0, SLAB, 0)); t.quad(f.p(0.4, SLAB, 0), f.p(L0, SLAB, 0), f.p(L0, SLAB, -thick), f.p(8, SLAB, -thick)); t.quad(f.p(L0, foot + 4, -thick), f.p(8, foot + 4, -thick), f.p(8, SLAB, -thick), f.p(L0, SLAB, -thick)); t.quad(f.p(15.4, foot, -1.6), f.p(L0, foot, -1.6), f.p(L0, foot, 0), f.p(15.4, foot, 0)); t.quad(f.p(15.4, 0, 0), f.p(15.4, 0, -1.6), f.p(15.4, foot, -1.6), f.p(15.4, foot, 0));
    if (hi) { t.use(JOINT); const q = Face.from(f.p(L0, 0, 0)[0], 0, L0, -thick); for (let v = foot + 0.24; v < SLAB; v += 0.54) plain(t, q, v - 0.013, v + 0.013, 0, thick, 0.02); }
    // the wedge: jamb and soffit of the gap, the glass that leans out of it, two dark posts
    const hyp = (u: number): number => 7.7 * (1 - u / 11.6), H1: V3 = [2.1, hyp(2.1), 0.03], FT: V3 = [3.9, 0, 0.8], T: V3 = [11.6, 0, 0.03], B = -1.35; t.use(STONE); t.quad([0, 0, B], [0, 0, 0], [0, 7.7, 0], [0, 7.7, B]); t.use(COPPER); facet(t, [1, 20, 0], [3, hyp(3), B], [0, 7.7, B], [0, 7.7, 0], [3, hyp(3), 0]);
    const back: V2[] = [[0, 0], [3.9, 0], [3, hyp(3)], [0, 7.7]], bf = f.sub(0, 1, 0, B); t.use(GL.clear); sheet(t, bf, back); t.use(GL.clear); facet(t, [7, 2, 0], [FT[0], 0, FT[2]], [3.9, 0, B], [2.1, H1[1], B], H1); t.use(GL.cool); t.face3(FT, T, H1);
    if (hi) { doors(t, bf.sub(0, 1, 0, 0.03), 0.15, 3.3, 2.35, 3, { frame: L.alu, glass: GL.lobby, pull: L.alu }); t.use(L.alu); slab(t, bf, 0, 2.38, 3.2, 2.52, 0, 0.14, 'lr'); slab(t, bf, 0, 4.7, 2.55, 4.8, 0, 0.1, 'lr'); slab(t, bf, 1.55, 2.5, 1.63, 6.6, 0, 0.1, 'tb');
      // glazing bars: steep ones along the lean of the edge post, two level ones
      const G = (a: number, b: number): V3 => [lerp(lerp(FT[0], T[0], a), H1[0] + (T[0] - H1[0]) * a, b), lerp(0, lerp(H1[1], 0, a), b), lerp(lerp(FT[2], T[2], a), H1[2], b) + 0.04]; for (const a of [0.17, 0.35, 0.53, 0.71, 0.87]) beam(t, G(a, 0), G(a, 1), 0.07, 0.09, [0, 0, 1], false); for (const y of [2.05, 4.1]) { const a = 1 - y / H1[1]; beam(t, G(0, y / H1[1]), [T[0] - (T[0] - H1[0]) * (1 - a), y, 0.07], 0.05, 0.06, [0, 1, 0], false); } beam(t, [FT[0], 0.05, FT[2] + 0.04], [T[0], 0.05, 0.07], 0.09, 0.1, [0, 1, 0], false); }
    t.use(COPPER); beam(t, [FT[0] - 0.12, 0, FT[2] + 0.02], [H1[0] - 0.1, H1[1] + 0.05, 0.05], 0.3, 0.34, [0, 0, 1]); beam(t, [2.35, 0, 1.3], [0.12, 7.62, 0.02], 0.42, 0.26, [0, 0, 1]); beam(t, [0, 7.76, 0.02], [11.6, 0.06, 0.02], 0.12, 0.26, [0, 1, 0], false); if (hi) { t.use(L.alu); text(t, new Face([1.62, 1.62, 1.18], 1, 0, 1), '327', 0.36, 0, 0.24, { center: true, d: 0.12, weight: 0.12 }); }
  });
  // the recess at the west end: glass behind the corner of the wall
  panes(g, hi, S, 15.4, L0, 0.1, foot, -1.6, 3, L.alu, 61); const end = F(W, -2605.45 + thick, W, AT(W)), q = end.sub(0, end.len, 0, -0.35); const strip = (v0: number, v1: number): Geo => sheet(g, q, [[0.05 - K * v0, v0], [q.len, v0], [q.len, v1], [0.05 - K * v1, v1]]); g.use(COPPER); strip(foot, 5.1); strip(7.9, SLAB - 0.75); g.use(GL.dim); strip(5.1, 7.9); g.use(M.concrete); plain(g, q, 0, foot); if (hi) { g.use(L.frameDark); slab(g, q, 0.9, 0, 1.9, 2.1, 0, 0.05, 'b'); }
  // terrace between the two halves
  const a = S.p(8, 0, -thick), b = S.p(L0, 0, -thick), c = N.p(N.len, 0), d = N.p(N.len - 11.4, 0); g.use(M.concrete); facet(g, null, [a[0], SLAB - 0.8, a[2]], [b[0], SLAB - 0.8, b[2]], [c[0], SLAB - 0.8, c[2] - 0.6], [d[0], SLAB - 0.8, d[2] - 0.6]); if (hi) rail(g, [q.p(0.05, SLAB - 0.75, -0.05), q.p(q.len - 0.7, SLAB - 0.75, -0.05)], 1.05, { metal: L.alu, glass: GL.rail, bars: 0 });
}
function cover(g: Geo, hi: boolean): void {
  const P: V2[] = [[-807.4, -2608.1], [-854.92, -2606.95], [-855.02, -2597], [-854.92, -2589], [-807.6, -2588.9]], H = (p: V2, o = 0): V3 => [p[0] - OX, lid(...p) + o, p[1] - OZ], T = 0.34; g.use(COPPER);
  for (let i = 1; i + 1 < P.length; i++) { facet(g, null, H(P[0]!), H(P[i]!), H(P[i + 1]!)); const lo = [H(P[0]!, -T), H(P[i]!, -T), H(P[i + 1]!, -T)] as const; facet(g, [lo[0][0], 100, lo[0][2]], ...lo); } P.forEach((p, i) => { const q = P[(i + 1) % P.length]!; g.quad(H(p, -T), H(q, -T), H(q), H(p)); });
  // the set-back between walls and lid
  const I: V2[] = [[-809.6, -2605.9], [W + 0.1, AT(W) + 0.2], [W + 0.1, -2589.7], [-809.8, -2590.6]]; I.forEach((p, i) => { const q = I[(i + 1) % 4]!; g.quad([p[0] - OX, top(...p) - 0.1, p[1] - OZ], [q[0] - OX, top(...q) - 0.1, q[1] - OZ], H(q, -T), H(p, -T)); });
  g.use(L.panelWhite); g.box(-8, 12.4, 2.4, 15, 3.8, 6.5, 'y'); g.use(GL.clear); g.lathe(-1.6, -1.2, [[1.6, 12], [1.6, 14.4]], hi ? 14 : 8); g.use(L.panelGrey); g.disc([-1.6, 14.4, -1.2], [0, 1, 0], 1.6, hi ? 14 : 8); if (!hi) return;
  // seams on both sides of the copper
  g.use(L.frameDark); const line = (x: number, z0: number, z1: number, o: number, up: boolean): void => { const e = 0.02, a: V3[] = [H([x - e, z0], o), H([x - e, z1], o), H([x + e, z1], o), H([x + e, z0], o)]; if (up) g.quad(a[0]!, a[1]!, a[2]!, a[3]!); else g.quad(a[3]!, a[2]!, a[1]!, a[0]!); }; for (let x = -854.8; x < -807.7; x += 0.6) { const z = -2608.07 + ((-807.4 - x) / 47.6) * 1.15; line(x, z, -2589, 0.025, true); line(x, z, Math.min(AT(x) - 0.4, -2602.9), -T - 0.025, false); }
  for (let z = -2607.6; z < -2589.2; z += 0.6) { const e = 0.02; g.quad(H([-809.5, z - e], -T - 0.03), H([-807.5, z - e], -T - 0.03), H([-807.5, z + e], -T - 0.03), H([-809.5, z + e], -T - 0.03)); }
}
function model(hi: boolean): Geo { const g = new Geo(); box(g, hi); front(g, hi); cover(g, hi); return clean(g); }

export const bataShoeMuseum: LandmarkDef = {
  id: 'bata-shoe-museum', name: 'Bata Shoe Museum', blurb: 'A shoe box with its lid ajar: Raymond Moriyama built it in 1995 for a family that has made shoes for generations and collected them from all over the world.', x: OX, z: OZ, yaw: 0,
  clear: [[-808.6, -2607, -835, -2605, -836.2, -2606.4, -842.6, -2605.1, -855.4, -2606.6, -855.35, -2588.7, -842.6, -2588.6, -833, -2589.9, -808.6, -2589.7]], view: lookFrom(-797, -2622, -826, -2600),
  build(): LandmarkBuild { const w = (f: Face, u: number, d: number): V2 => { const p = f.p(u, 0, d); return [p[0], p[2]]; }; return { geo: model(true), far: model(false), solid: [shift(ccw([...w(N, 0, 0), ...w(S, 0, 0), ...w(S, 0, -1.3), ...w(S, 3.9, -1.3), ...w(S, 3.9, 0.8), ...w(S, 11.6, 0.05), ...w(S, 15.4, 0), ...w(S, 15.4, -1.6), ...w(S, S.len, -1.6), W - OX, -2589.1 - OZ, SE[0] - OX, SE[1] - OZ]), OX, OZ)], lights: [{ pos: [...S.p(2, 4.2, -0.3)], color: [1, 0.86, 0.66], intensity: 14, range: 12 }] }; },
};
export { joints };
