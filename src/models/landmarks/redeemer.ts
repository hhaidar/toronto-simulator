/**
 * Church of the Redeemer, Bloor Street at Avenue Road (Smith & Gemmell, 1879): High Victorian Gothic in rough tawny sandstone, no tower, but a bell in an open cote that rides on the front gable.
 * Three doors to Bloor Street, transepts with tall lancets, a many-sided chancel to the north; the glass towers of Renaissance Plaza stand round its back. Outline and heights follow OpenStreetMap
 * and the City's survey, south and west side photographs, the chancel and the east side partly a guess (docs/credits/north-yorkville.md).
 */
import { Geo, type V2, type V3 } from '../../core/geo.ts';
import { defineMaterial, M } from '../../core/materials.ts';
import { buttress, CH, chevron, coping, cross, door, facet, gabled, hood, lancet, pierced, plinth, slope, win, type Dress, type Hole, type Win } from './church-kit.ts';
import { board } from './dress.ts';
import { clean, Face, lookFrom, rect, reveal, ringRect, sheet, shift, slab, steps, text } from './kit.ts';
import { letters } from './letters.ts';
import { lump } from './masonry.ts';
import { L } from './mats.ts';
import type { LandmarkDef } from './types.ts';

const OX = -297, OZ = -2631.3, HI = CH.honeystone, STONE = defineMaterial('lm.redeemer.stone', { color: [0.45, 0.365, 0.265], rough: 0.93, tex: 'brick_buff', texSize: 7 }), T: Dress = { wall: STONE, trim: HI, roof: CH.slate, metal: CH.copper }, BLACK = defineMaterial('lm.redeemer.granite', { color: [0.035, 0.035, 0.04], rough: 0.18, tex: 'granite' }), NOTICE = defineMaterial('lm.redeemer.board', { color: [0.42, 0.04, 0.05], rough: 0.5 }), BRONZE = defineMaterial('lm.redeemer.bronze', { color: [0.2, 0.15, 0.1], rough: 0.45, metal: 0.7 });
/** Half width of the nave, its eave and ridge; crossing: north and south wall, half span and heights of the transepts; end of the chancel; floor of the porches. */
const W = 8.15, EAVE = 7.5, RIDGE = 13, TS = -16.1, TN = -34.3, TW = -12.35, TE = 13.05, CH1 = -39.6, SILL = 1.05, G = 0.15;
const ZC = -25.2, HALF = 7.5, Z1 = ZC - HALF;
/** Pitched roof along z (`x`, half width) or along x, between two ends. */
function roof(g: Geo, hi: boolean, alongX: boolean, m: number, h: number, a: number, b: number, eave: number, ridge: number): void { const o = 0.35, d = ((ridge - eave) / h) * o, p = (s: number, t: number, y: number): V3 => (alongX ? [t, y, m + s] : [m + s, y, t]); for (const s of [-1, 1]) slope(g, hi, p(s * (h + o), a, eave - d), p(s * (h + o), b, eave - d), p(0, b, ridge), p(0, a, ridge), CH.slate, { gutter: CH.copper }); if (hi) { g.use(CH.copper); const q = p(0, (a + b) / 2, ridge + 0.05); g.box(q[0], q[1], q[2], alongX ? Math.abs(b - a) : 0.26, 0.16, alongX ? 0.26 : Math.abs(b - a)); } }
const tall = (c: number, w: number, v0: number, vs: number, o: Partial<Win> = {}): Win => win(c, w, v0, vs, { glass: CH.blue, bars: 4, label: 0.2, k: 1, ...o });

/** Front to Bloor Street: three doorways, the big window between two niches, and the bell above. */
function front(g: Geo, hi: boolean): void {
  const f = Face.from(-W, 0, W, 0), c = W, o = { door: CH.scarlet, sill: SILL, tread: 0, orders: 1, panes: false }, doors = [door(c, 1.76, 4.1, { ...o, orders: 2, label: 0.26 }), door(c - 4.6, 1.26, 3.35, { ...o, leaves: 1, label: 0.22 }), door(c + 4.6, 1.26, 3.35, { ...o, leaves: 1, label: 0.22 })];
  pierced(g, f, hi, T, rect(0, 0, 2 * W, 6.7), doors.map((d) => ({ ...d }))); const holes: Hole[] = [win(c, 2.3, 7.35, 9.35, { lights: 3, head: 'foils', bars: 3, label: 0.26 }), win(c - 3.15, 1.0, 7.1, 8.85, { fill: 'glass', bars: 3, label: 0.2 }), win(c + 3.15, 1.0, 7.1, 8.85, { fill: 'glass', bars: 3, label: 0.2 })];
  pierced(g, f, hi, T, [[0, 6.7], [2 * W, 6.7], [2 * W, EAVE], [c + 2, 11.65], [c - 2, 11.65], [0, EAVE]], holes);
  // the bell cote: shoulders, louvre, open arch with the bell, a little gable and a cross
  const T0 = -0.95, back = f.back(T0); g.use(STONE); const cote = (q: Face, s: number): void => { const m = s > 0 ? c : 2 * W - c, arch = lancet(m, 1.36, 15.4, 17.3, 1, hi ? 4 : 2), out: V2[] = [[m - 2, 11.65], [m + 2, 11.65], [m + 2, 13.6], [m + 1.45, 14.7], [m + 1.45, 18.55], [m, 20.3], [m - 1.45, 18.55], [m - 1.45, 14.7], [m - 2, 13.6]]; sheet(g, q, out, [arch]); if (s > 0) { g.use(HI); reveal(g, q, arch, 0, T0); g.use(STONE); const n = out.length; for (let i = 1; i < n; i++) { const [a, b] = [out[i]!, out[(i + 1) % n]!]; g.quad(q.p(a[0], a[1], 0), q.p(a[0], a[1], T0), q.p(b[0], b[1], T0), q.p(b[0], b[1], 0)); } } }; cote(f, 1); cote(back, -1);
  g.use(HI); for (const s of [-1, 1]) { facet(g, f.p(c, 12, T0 / 2), f.p(c + s * 2.1, 13.6, 0.12), f.p(c + s * 2.1, 13.6, T0 - 0.12), f.p(c + s * 1.4, 14.85, T0 - 0.12), f.p(c + s * 1.4, 14.85, 0.12)); }
  coping(g, f, c - 1.75, 18.3, c, 20.42, c + 1.75, HI, { w: 1.3, t: 0.24, d: 0.17 }); cross(g, f, c, 20.45, T0 / 2, 1.2, HI, { t: 0.13, celtic: hi }); if (hi) { pierced(g, f.sub(0, f.len, 0, 0.03), hi, T, rect(c - 0.6, 12.6, c + 0.6, 14.35), [win(c, 0.6, 12.85, 13.55, { fill: 'louvres', label: 0.12, depth: 0.2 })]); g.use(HI); slab(g, f, c - 1.6, 14.95, c + 1.6, 15.2, 0, 0.12); hood(g, f, c, 1.36, 17.3, 1, 0.02, 0.26, 0.12); slab(g, f, c - 1.6, 17.18, c - 0.72, 17.34, 0, 0.08); slab(g, f, c + 0.72, 17.18, c + 1.6, 17.34, 0, 0.08); }
  const b = f.p(c, 0, T0 / 2); g.use(BRONZE); g.lathe(b[0], b[2], [[0.52, 15.75], [0.42, 15.95], [0.32, 16.5], [0.2, 16.75], [0.02, 16.8]], hi ? 12 : 6); if (hi) { g.use(CH.iron); g.cylinder(f.p(c - 0.68, 16.95, T0 / 2), f.p(c + 0.68, 16.95, T0 / 2), 0.06, 0.06, 6, false); g.cylinder([b[0], 16.8, b[2]], [b[0], 16.95, b[2]], 0.05, 0.05, 5, false); }
  coping(g, f, -0.45, EAVE - 0.3, c, RIDGE + 0.2, 2 * W + 0.45, HI, { w: 0.62, t: 0.3, d: 0.14 }); if (!hi) return;
  g.use(HI); for (const [a, b, v] of [[0, c - 1.55, 5.35], [c + 1.55, 2 * W, 5.35]] as const) slab(g, f, a, v, b, v + 0.2, 0, 0.1); for (const s of [-1, 1]) slab(g, f, c + s * 1.65 - 0.1, 5.35, c + s * 1.65 + 0.1, 6.8, 0, 0.1); slab(g, f, c - 1.75, 6.75, c + 1.75, 6.95, 0, 0.1);
  for (const s of [-1, 1]) { chevron(g, f, c + s * 3.15, 1.7, 9.75, 10.75, 0.16, 0.12, HI); const u = c + s * 2.35, p = f.p(u, 3.3, 0.24); g.use(CH.iron); slab(g, f, u - 0.03, 2.95, u + 0.03, 3.05, 0, 0.26); g.use(M.lampWarm); g.ellipsoid([p[0], p[1], p[2]], [0.17, 0.17, 0.17], 10, 7); }
}
/** The steps go on as a broad landing before all three doors. */
function terrace(g: Geo, hi: boolean): void { const f = Face.from(-W + 0.4, 1.1, W - 0.4, 1.1), n = 6, r = (SILL - G) / n; g.use(M.concrete); g.quad(f.p(0, SILL - 0.004, 0), f.p(f.len, SILL - 0.004, 0), f.p(f.len, SILL - 0.004, -1.1), f.p(0, SILL - 0.004, -1.1)); if (hi) { steps(g, f, 0, f.len, G, n, r, 0.36, 0); g.use(L.alu); for (const u of [2.3, f.len / 2, f.len - 2.3]) g.tube([f.p(u, SILL, -0.2), f.p(u, SILL + 0.92, -0.2), f.p(u, G + r + 0.92, 1.85), f.p(u, G + r, 1.85)], 0.025, 5); } else { g.quad(f.p(0, G, 2.16), f.p(f.len, G, 2.16), f.p(f.len, SILL - 0.004, 0), f.p(0, SILL - 0.004, 0)); } for (const s of [0, 1]) { const q = s ? Face.from(W - 0.4, 1.1, W - 0.4, 0) : Face.from(-W + 0.4, 0, -W + 0.4, 1.1); sheet(g, q, rect(0, 0, 1.1, SILL - 0.004)); } }

function nave(g: Geo, hi: boolean): void {
  const len = -TS; for (const s of [-1, 1]) { const f = s > 0 ? Face.from(W, 0, W, TS) : Face.from(-W, TS, -W, 0), at = (u: number): number => (s > 0 ? u : len - u), cs = [4.1, 8.4, 12.7]; pierced(g, f, hi, T, rect(0, 0, len, EAVE), cs.flatMap((u) => [-0.72, 0.72].map((d) => tall(at(u) + d, 0.86, 2.6, 5.3, { bars: 3, label: 0.16 })))); if (hi) { plinth(g, f, 0, len, 1, STONE); g.use(HI); slab(g, f, 0, 2.2, len, 2.36, 0, 0.07, 'lr'); } for (const u of [0.45, 6.25, 10.55, 14.9]) buttress(g, f, at(u) - 0.38, at(u) + 0.38, 0, [{ y: 2.9, p: 0.95, slope: 0.5 }, { y: 5.6, p: 0.55, slope: 0.7 }], T, hi); }
  for (const u of [0.45, 2 * W - 0.45]) buttress(g, Face.from(-W, 0, W, 0), u - 0.42, u + 0.42, 0, [{ y: 3.1, p: 0.9, slope: 0.5 }, { y: 6.1, p: 0.5, slope: 0.7 }], T, hi); roof(g, hi, false, 0, W, -0.2, Z1, EAVE, RIDGE);
}
/** Transepts: gable walls with three tall lancets, slits above them, a low aisle with small windows in front. */
function transepts(g: Geo, hi: boolean): void {
  const half = HALF, zc = ZC, z0 = zc + half, z1 = Z1, E = 8.2; for (const s of [-1, 1]) {
    const X = s > 0 ? TE - 1.6 : TW + 1.6, O = s > 0 ? TE : TW, f = s > 0 ? Face.from(X, z0, X, z1) : Face.from(X, z1, X, z0), c = half; pierced(g, f, hi, T, gabled(0, 2 * half, 0, E, RIDGE), [tall(c, 1.15, 4.7, 8.7, { bars: 6 }), tall(c - 1.75, 1.05, 4.7, 7.7, { bars: 5 }), tall(c + 1.75, 1.05, 4.7, 7.7, { bars: 5 }), ...(hi ? [-0.55, 0, 0.55] : []).map((d) => win(c + d, 0.24, 10.35, d ? 10.95 : 11.25, { bars: 0, label: 0.08, sill: false, depth: 0.2 }))]);
    coping(g, f, -0.35, E - 0.25, c, RIDGE + 0.2, 2 * half + 0.35, HI, { w: 0.55, t: 0.28, d: 0.13 }); if (hi) cross(g, f, c, RIDGE + 0.3, -0.12, 0.95, HI); roof(g, hi, true, zc, half, s * 2, X - s * 0.15, E, RIDGE); for (const u of [0.4, 2 * half - 0.4]) buttress(g, f, u - 0.38, u + 0.38, 0, [{ y: 4.4, p: 1.1, slope: 0.6 }, { y: 6.6, p: 0.55, slope: 0.8 }], T, hi);
    const lf = s > 0 ? Face.from(O, z0 - 0.9, O, z1 + 0.9) : Face.from(O, z1 + 0.9, O, z0 - 0.9), l = lf.len; pierced(g, lf, hi, T, rect(0, 0, l, 2.95), (hi ? [-1.9, 0, 1.9] : []).map((d) => win(l / 2 + d, 0.75, 1.2, 1.9, { bars: 1, label: 0.12 }))); if (hi) plinth(g, lf, 0, l, 0.7, STONE, 0.1); slope(g, hi, lf.p(-0.1, 2.9, 0.2), lf.p(l + 0.1, 2.9, 0.2), lf.p(l + 0.1, 4.2, -1.6), lf.p(-0.1, 4.2, -1.6), CH.slate, { gutter: CH.copper }); g.use(STONE); for (const u of [0, l]) facet(g, lf.p(l / 2, 1, -0.8), lf.p(u, 0, 0), lf.p(u, 0, -1.6), lf.p(u, 4.15, -1.6), lf.p(u, 2.95, 0));
    // walls of the crossing towards nave and chancel
    const n = s > 0 ? Face.from(W, z0, X, z0) : Face.from(X, z0, -W, z0), m = s > 0 ? Face.from(X, z1, W, z1) : Face.from(-W, z1, X, z1); g.use(STONE); for (const q of [n, m]) sheet(g, q, rect(0, 0, q.len, E));
  }
  g.use(STONE); for (const s of [-1, 1]) { sheet(g, s > 0 ? Face.from(W, TS, W, z0) : Face.from(-W, z0, -W, TS), rect(0, 0, Math.abs(z0 - TS), EAVE)); }
}
/** Chancel of five sides under a hipped roof. */
function chancel(g: Geo, hi: boolean): void {
  const z1 = Z1, b = 2.6, P: V2[] = [[W - 1.4, z1], [W - 1.4, TN], [b + 0.8, CH1], [-b - 0.8, CH1], [-W + 1.4, TN], [-W + 1.4, z1]];
  for (let i = 0; i + 1 < P.length; i++) { const f = Face.from(P[i]![0], P[i]![1], P[i + 1]![0], P[i + 1]![1]), c = f.len / 2; pierced(g, f, hi, T, rect(0, 0, f.len, EAVE), i > 0 && i < 4 ? [win(c, 2.6, 3.1, 5, { lights: 3, head: 'foils', bars: 3, label: 0.2 })] : []); if (hi) { plinth(g, f, 0, f.len, 1, STONE); g.use(HI); slab(g, f, 0, 2.5, f.len, 2.66, 0, 0.07, 'lr'); } }
  for (let i = 1; i < 4; i++) { const p = P[i]!, q = P[i + 1]!, e = (v: V2): V3 => [v[0] * 1.06, EAVE - 0.2, z1 + (v[1] - z1) * 1.06], t: V3 = [0, RIDGE, TN + 0.4]; facetSlate(g, e(p), e(q), t); }
  g.use(CH.slate); for (const s of [-1, 1]) facet(g, null, [s * (W + 0.35), EAVE - 0.2, z1 + 0.2], [s * (W - 1.4) * 1.06, EAVE - 0.2, TN - 0.15], [0, RIDGE, TN + 0.4], [0, RIDGE, z1]);
}
const facetSlate = (g: Geo, a: V3, b: V3, c: V3): void => { g.use(CH.slate); facet(g, null, a, b, c); };
/** What stands before the church: the granite wall with its name, the bronze of a sleeper on a bench beside it, the board with the services. */
function forecourt(g: Geo): void {
  const f = Face.from(4.6, 4.6, 10.4, 4.6); g.use(BLACK); g.box(7.5, 0.72, 4.3, 5.8, 1.14, 0.6, 'y'); text(g, f, 'CHURCH OF THE', 0.35, 0.86, 0.2, { weight: 0.13, d: 0.004, depth: 0.012, face: L.panelGrey, side: L.panelGrey }); text(g, f, 'REDEEMER', 0.35, 0.44, 0.27, { weight: 0.13, d: 0.004, depth: 0.012, face: L.panelGrey, side: L.panelGrey });
  // a long body under a blanket, only the feet show
  const x = -6.3, z = 4.6; g.use(BRONZE); g.box(x, 0.55, z, 2.2, 0.08, 0.5); for (const s of [-0.95, 0.95]) g.box(x + s, 0.33, z, 0.07, 0.36, 0.44, 'yY'); const body: V3[] = [[x - 0.92, 0.76, z], [x - 0.6, 0.79, z], [x - 0.15, 0.74, z + 0.02], [x + 0.35, 0.76, z + 0.04], [x + 0.78, 0.68, z]], rr = [0.15, 0.21, 0.18, 0.15, 0.09]; for (let i = 0; i + 1 < body.length; i++) g.cylinder(body[i]!, body[i + 1]!, rr[i]!, rr[i + 1]!, 9); for (const s of [-0.07, 0.07]) lump(g, Face.from(x + 0.86, z + 0.3, x + 0.86, z - 0.3), 0.3 + s, 0.7, 0, 0.05, 0.1, 0.07);
  const b = Face.from(-8.9, 3.3, -7.5, 3.3); g.use(CH.iron); for (const u of [0.1, 1.3]) { const p = b.p(u, 0, 0.05); g.cylinder([p[0], 0.1, p[2]], [p[0], 2.3, p[2]], 0.035, 0.035, 6); } board(g, b.sub(0, 1.4, 0, 0.06), 0, 0.95, 1.4, 2.15, NOTICE, L.frameWhite, 0.07, 0.05); g.use(L.frameWhite); { const q = b.back(0); slab(g, q, 0, 0.95, 1.4, 2.15, -0.06, 0.02); } letters(g, b, 'sans', 'Church of the', 0.7, 1.86, 0.11, { center: true, d: 0.17, face: L.letterWhite, tol: 0.02 }); letters(g, b, 'sans', 'Redeemer', 0.7, 1.66, 0.15, { center: true, d: 0.17, face: L.letterWhite, tol: 0.02 });
}
function build(hi: boolean): Geo { const g = new Geo(); front(g, hi); nave(g, hi); transepts(g, hi); chancel(g, hi); terrace(g, hi); if (hi) forecourt(g); return clean(g); }

export const redeemer: LandmarkDef = {
  id: 'church-of-the-redeemer', name: 'Church of the Redeemer', blurb: 'When it opened in 1879 this Anglican church stood at the edge of the town. It has no tower: its bell hangs in the open, in the top of the front gable.', x: OX, z: OZ, yaw: 0,
  clear: [ringRect(-309.4, -2668.7, -283.8, -2631.2)], view: lookFrom(-304, -2606, -297, -2632),
  build() { return { geo: build(true), far: build(false), lights: [{ pos: [0, 4.6, 1.6], color: [1, 0.8, 0.55], intensity: 40, range: 14, dir: [0, -1, 0], cone: 1.35 }], solid: [ringRect(-W, TS, W, 0), ringRect(TW, TN, TE, TS), ringRect(-W + 1.4, CH1, W - 1.4, TN), ringRect(4.6, 4, 10.4, 4.6), ringRect(-7.4, 4.35, -5.2, 4.85)].map((r) => shift(r, OX, OZ)) }; },
};
