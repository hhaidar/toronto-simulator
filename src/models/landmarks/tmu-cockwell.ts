/**
 * Daphne Cockwell Health Sciences Complex (Perkins&Will, 2019) on Church Street: storeys of glass on round posts, on them two blocks of white panels with uneven windows, the northern one higher than the other, and a
 * student residence of twenty storeys in two white slabs that stand off from each other; the walls in the gap are orange. Plan and storeys after the City's 3D massing model, the
 * tower after photographs (docs/credits/landmarks.md).
 */
import { Geo } from '../../core/geo.ts';
import { defineMaterial, M } from '../../core/materials.ts';
import { clean, type Face, lookFrom, rect, sheet, slab, text } from './kit.ts';
import { hall } from './halls.ts';
import { GL, L, litGlass } from './mats.ts';
import { curtain, leaves, type Pane, site, strewn, uneven } from './tmu-kit.ts';
import type { LandmarkDef } from './types.ts';

const { P, F, R } = site(575, -992), WHITE = defineMaterial('lm.dcc.white', { color: [0.8, 0.8, 0.79], rough: 0.42, coat: 0.15 }), ORANGE = defineMaterial('lm.dcc.orange', { color: [0.84, 0.51, 0.07], rough: 0.45 }), LOUVRE = defineMaterial('lm.dcc.louvre', { color: [0.42, 0.42, 0.41], rough: 0.6, metal: 0.3 }), SPAN = defineMaterial('lm.dcc.spandrel', { color: [0.1, 0.11, 0.12], rough: 0.4 });
/** Roof of the south half, roof of the north half, top of the west slab, of the east slab. */
const YS = 35.55, YN = 45.85, YW = 100.05, YE = 106.75, TWO = 5.3, T0 = YN + 1.55;

/** White wall of the residence: windows two storeys high in columns at `cols` = [from, to]; the last `vents` rows are louvres, every second row is moved by `step`. */
function slabWall(g: Geo, hi: boolean, f: Face, y0: number, y1: number, cols: readonly (readonly [number, number])[], vents = 1, step = 0): void {
  const n = Math.floor((y1 - T0 - 0.2) / TWO), first = Math.max(0, Math.ceil((y0 - T0) / TWO)), rows: [number, number, boolean][] = []; for (let r = first; r < n; r++) rows.push([T0 + r * TWO + 0.35, T0 + (r + 1) * TWO - 0.2, r >= n - vents]);
  const skin = (u0: number, u1: number, v0: number, v1: number): void => { sheet(g, f, rect(u0, v0, u1, v1)); };
  if (!hi) { g.use(WHITE); skin(0, f.len, y0, y1); const m = Math.min(cols.length, 6); for (const [a, b, v] of rows) for (let k = 0; k < m; k++) { const i = Math.floor((k * cols.length) / m), c = cols[i]!, w = Math.min((c[1] - c[0]) * (cols.length / m), f.len / m - 0.4); g.use(v ? LOUVRE : litGlass(Math.abs(Math.sin(a * 3.7 + k * 5.1 + f.o[0])))); sheet(g, f, rect(c[0], a, c[0] + w, b), [], 0.04); } return; }
  // band of wall over and under each row, pieces between the windows
  const at = (r: number): (readonly [number, number])[] => cols.map(([a, b]) => (step && r % 2 ? [a + step, b + step] : [a, b])); g.use(WHITE); let low = y0;
  for (const [r, [p, q]] of [...rows, [y1, y1, false] as const].entries()) { skin(0, f.len, low, p); low = q; if (q <= p) break; let u = 0; for (const [a, b] of [...at(r), [f.len, f.len] as const]) { if (a > u + 0.01) skin(u, a, p, q); u = b; } }
  for (const [r, [p, q, v]] of rows.entries()) for (const [k, [a, b]] of at(r).entries()) {
    const D = -0.16; g.use(WHITE); g.quad(f.p(a, p, 0), f.p(b, p, 0), f.p(b, p, D), f.p(a, p, D)); g.quad(f.p(b, q, 0), f.p(a, q, 0), f.p(a, q, D), f.p(b, q, D)); g.quad(f.p(a, q, 0), f.p(a, p, 0), f.p(a, p, D), f.p(a, q, D)); g.quad(f.p(b, p, 0), f.p(b, q, 0), f.p(b, q, D), f.p(b, p, D)); const m = p + TWO / 2 - 0.42;
    if (v) { g.use(LOUVRE); sheet(g, f, rect(a, p, b, q), [], D); g.use(SPAN); for (let y = p + 0.3; y < q - 0.1; y += 0.42) sheet(g, f, rect(a, y, b, y + 0.12), [], D + 0.006); continue; }
    for (const [i, [e, t]] of [[p, m], [m + 0.55, q]].entries()) { g.use(litGlass(Math.abs(Math.sin(r * 17.3 + k * 9.7 + i * 5.3 + f.o[2])))); sheet(g, f, rect(a, e!, b, t!), [], D); } g.use(SPAN); slab(g, f, a, m, b, m + 0.55, D, D + 0.03, 'lr');
  }
  g.use(SPAN); for (let v = Math.max(y0, T0); v < y1; v += TWO) slab(g, f, 0, v - 0.015, f.len, v + 0.015, 0, 0.008, 'lr');
}
/** Columns of windows, `n` over the length. */
const even = (len: number, n: number, w: number): [number, number][] => Array.from({ length: n }, (_, i) => [((i + 0.5) * len) / n - w / 2, ((i + 0.5) * len) / n + w / 2]);

function tower(g: Geo, hi: boolean): void {
  const roof = YN - 0.02, wide: [number, number][] = [[0.8, 2.55], [5.85, 6.45]], turned = (w: number): [number, number][] => wide.map(([a, b]): [number, number] => [w - b, w - a]).reverse();
  // east slab, west slab
  slabWall(g, hi, F(582.1, -991.1, 582.1, -1026.3), YN, YE, even(34.4, 16, 0.9), 2, 0.75); slabWall(g, hi, F(582.1, -1026.3, 574.45, -1026.3), YN, YE, wide, 2); slabWall(g, hi, F(574.45, -991.1, 582.1, -991.1), YS, YE, turned(7.65), 2);
  slabWall(g, hi, F(562.85, -1022.5, 562.85, -987.4), YS, YW, even(34.3, 16, 0.9), 1, 0.75); slabWall(g, hi, F(570.5, -1022.5, 562.85, -1022.5), roof, YW, turned(7.65), 1); slabWall(g, hi, F(562.85, -987.4, 570.5, -987.4), YS, YW, wide, 1);
  // the gap: orange walls, windows at both ends of the corridor
  g.use(ORANGE); for (const [f, a, b] of [[F(574.45, -1026.3, 574.45, -1019.2), roof, YE], [F(570.5, -987.4, 570.5, -992.7), YS, YW], [F(570.5, -1019.2, 570.5, -1022.5), roof, YW], [F(574.45, -992.7, 574.45, -991.1), YS, YE]] as const) sheet(g, f, rect(0, a, f.len, b));
  for (const [f, a] of [[F(574.45, -1019.2, 570.5, -1019.2), YN], [F(570.5, -992.7, 574.45, -992.7), YS]] as const) curtain(g, hi, f, a, YW, TWO / 2, 2.25, 1.3, SPAN, L.alu, (r) => (r % 5 === 2 ? GL.cool : GL.lobby)); g.use(WHITE); sheet(g, F(574.45, -1019.2, 574.45, -992.7), rect(0, YW - 0.3, 26.5, YE));
  g.use(M.concrete); g.cap(R(574.45, -1026.3, 574.45, -991.1, 582.1, -991.1, 582.1, -1026.3), YE); g.cap(R(562.85, -1022.5, 562.85, -987.4, 570.5, -987.4, 570.5, -992.7, 574.45, -992.7, 574.45, -1019.2, 570.5, -1019.2, 570.5, -1022.5), YW);
}
/** The windows of the north front as they stand, from Church Street to the west: middle of each row 5.1 m above the one below. */
const NORTH: readonly Pane[] = [
  [0.4, 39.3, 1.9, 3.7], [7.7, 39.3, 1.3, 3.7], [14.7, 39.3, 1.2, 3.7], [24.2, 39.3, 1.2, 3.7], [28.6, 39.3, 4.9, 3.7, true],
  [1.7, 34.9, 1.5, 3.4], [5.7, 34.9, 0.95, 3.4], [9, 34.9, 1.2, 3.4], [14.1, 34.9, 1.1, 3.4], [19, 34.9, 1.7, 3.4], [23.2, 34.9, 1.6, 3.4], [32.6, 34.9, 1.1, 3.4],
  [0.35, 30.6, 1.3, 3.5], [5.6, 30.6, 2.6, 3.5], [10.9, 30.6, 1.5, 3.5], [19, 30.6, 1.7, 3.5], [23.8, 30.6, 1.5, 3.5], [28.4, 30.6, 2.2, 3.5],
  [5.6, 26, 4.4, 3.5], [11.5, 26, 0.95, 3.5], [14.7, 26, 1.2, 3.5], [19, 26, 0.95, 3.5], [23, 26, 0.95, 3.5], [24.6, 26, 0.95, 3.5], [27.9, 26, 0.95, 3.5], [31, 26, 0.95, 3.5],
  [0.9, 21.8, 1.9, 3.5], [5.6, 21.8, 1.2, 3.5], [10.9, 21.8, 1.2, 3.5], [14.7, 21.8, 1.2, 3.5], [19.6, 21.8, 1.2, 3.5], [24.1, 21.8, 1.4, 3.5], [27.7, 21.8, 0.95, 3.5], [29.5, 21.8, 0.95, 3.5], [32.6, 21.8, 1.1, 3.5],
];
/** East fronts of the two blocks, lower edge of the higher one, of the lower one, line of the glass and its north end. */
const EN = 591, ES = 592.3, YB = 20.4, YA = 12.2, GX = 588.6, GN = -1024.2;
function podium(g: Geo, hi: boolean): void {
  const E = F(ES, -957.2, ES, -1002.4), E2 = F(EN, -1002.4, EN, -1026.3), N = F(EN, -1026.3, 556.8, -1026.3), W = F(556.8, -1002.4, 556.8, -957.2), W2 = F(556.8, -1026.3, 556.8, -1002.4), S = F(556.8, -957.2, ES, -957.2), up = F(556.8, -1002.4, EN, -1002.4), side = F(ES, -1002.4, 556.8, -1002.4);
  const south = [[13.4, 3.1], [18, 3.1], [22.5, 3.1], [27, 3.1], [31.3, 3]] as const, north = [[21.8, 3.5], [26, 3.5], [30.6, 3.5], [34.9, 3.4], [39.3, 3.7]] as const, joints = (r: readonly (readonly [number, number])[]): number[] => r.flatMap(([v, h]) => [v, v + h]);
  uneven(g, hi, N, WHITE, YB, YN, NORTH, 0.2, SPAN, LOUVRE, joints(north)); for (const [i, f] of [E2, W2].entries()) uneven(g, hi, f, WHITE, YB, YN, strewn(f.len, north, i + 1), 0.2, SPAN, LOUVRE, joints(north));
  for (const [i, f] of [E, S, W].entries()) uneven(g, hi, f, WHITE, YA, YS, strewn(f.len, south, i + 4), 0.2, SPAN, LOUVRE, joints(south)); uneven(g, hi, up, WHITE, YS - 0.4, YN, strewn(up.len, [[37, 2.6], [41.4, 2.4]], 8), 0.2, SPAN, LOUVRE);
  // where the lower block looks out under the higher one its end is orange, and so is its ceiling
  g.use(ORANGE); sheet(g, side, rect(0, YA, ES - EN, YS)); sheet(g, side, rect(ES - EN, YA, side.len, YB)); g.cap(R(556.8, -1002.4, 556.8, -957.2, ES, -957.2, ES, -1002.4), YA, false); g.use(L.panelGrey); g.cap(R(556.8, -1026.3, 556.8, -1002.4, EN, -1002.4, EN, -1026.3), YB, false);
  // glass on all storeys below, round posts of concrete along Church Street and to the north
  const low = [F(GX, -960.5, GX, -1002.4), F(556.9, -960.5, GX, -960.5), F(556.9, -1002.4, 556.9, -960.5)], high = [F(GX, -1002.4, GX, GN), F(GX, GN, 556.9, GN), F(556.9, GN, 556.9, -1002.4)];
  for (const [i, f] of low.entries()) curtain(g, hi, f, 0.05, YA, 6.1, 5.4, 2.2, L.panelWhite, L.frameDark, (r) => (i === 0 ? hall(r ? 'dccE1' : 'dccE') : i === 1 ? hall(r ? 'dccS1' : 'dccS') : r ? GL.cool : GL.lobby)); for (const [i, f] of high.entries()) curtain(g, hi, f, 0.05, YB, 5.1, 4.4, 2.2, L.panelWhite, L.frameDark, (r) => (i === 0 && r < 2 ? hall(r ? 'dccN1' : 'dccN') : r % 2 ? GL.cool : GL.lobby));
  if (hi) { const f = low[0]!; leaves(g, f.sub(28, 33, 0.16, 0.09), 0.2, 4.8, 2.7, 4, L.frameDark, L.alu); text(g, f, 'DAPHNE COCKWELL HEALTH SCIENCES COMPLEX', 30.5, 5.6, 0.42, { weight: 0.14, depth: 0.05, d: 0.09, center: true, face: L.letterWhite, side: L.alu }); }
  g.use(M.concrete); for (const [x, z, y] of POSTS) { const p = P(x, 0, z); g.lathe(p[0], p[2], [[0.4, 0.05], [0.4, y]], hi ? 16 : 6); }
  g.cap(R(556.8, -1002.4, 556.8, -957.2, ES, -957.2, ES, -1002.4), YS - 0.5); g.cap(R(556.8, -1026.3, 556.8, -1002.4, EN, -1002.4, EN, -1026.3), YN - 0.5);
  // rows of vegetables on the roof of the south half
  if (hi) for (let i = 0; i < 9; i++) { const z = -960.6 - i * 2.7, q = R(560, z - 0.6, 560, z + 0.6, 588.8, z + 0.6, 588.8, z - 0.6); g.use(L.panelGrey); g.extrude(q, YS - 0.52, YS - 0.12, { top: false, bottom: false }); g.use(BEDS); g.cap(q, YS - 0.14); }
}
const BEDS = defineMaterial('lm.dcc.beds', { color: [0.12, 0.2, 0.06], rough: 0.95, tex: 'grass' }), POSTS: readonly (readonly [number, number, number])[] = [...[-958.6, -967, -975.4, -983.8, -992.2, -1000.6].map((z) => [591.4, z, YA] as const), ...[-1009, -1017.4, -1025.4].map((z) => [589.9, z, YB] as const), ...[582, 574, 566, 558].map((x) => [x, -1025.4, YB] as const)];
const all = (hi: boolean): Geo => { const g = new Geo(); podium(g, hi); tower(g, hi); return clean(g); };

export const tmuCockwell: LandmarkDef = {
  id: 'tmu-cockwell', name: 'Daphne Cockwell Complex', blurb: 'Lecture halls, a farm on the roof and a residence of twenty storeys in two white slabs with an orange gap between them. Open since 2019.', x: 575, z: -992, yaw: 0,
  clear: [[572.5, -1006.5], [565.1, -1015.3], [587.2, -1014.4], [573.9, -984.5], [577.7, -989.2], [578.5, -1008.7]].map(([x, z]) => [x! - 0.8, z! - 0.8, x! - 0.8, z! + 0.8, x! + 0.8, z! + 0.8, x! + 0.8, z! - 0.8]), view: lookFrom(545, -1118, 574, -1030),
  build: () => ({ geo: all(true), far: all(false), solid: [[556.9, GN, 556.9, -960.5, GX, -960.5, GX, GN], ...POSTS.map(([x, z]) => [x - 0.4, z - 0.4, x - 0.4, z + 0.4, x + 0.4, z + 0.4, x + 0.4, z - 0.4])], lights: [{ pos: P(590.6, 11.4, -985), color: [1, 0.72, 0.42], intensity: 60, range: 16, dir: [0, -1, 0], cone: 1.4 }] }),
};
