/**
 * Ted Rogers School of Management at Bay and Dundas Streets (Zeidler, 2006), from outside: shops behind pale glass below, over them a band of stone with the name of the university and three storeys of
 * offices whose panels widen and narrow in turn between upright windows; a dark glass box stands out to Dundas Street, a glazed hall takes the corner in the east. Outline and heights after the City's
 * 3D massing model, the fronts after photographs (docs/credits/landmarks.md).
 */
import { Geo } from '../../core/geo.ts';
import { defineMaterial, Emit, M } from '../../core/materials.ts';
import { addScreen, type ScreenPanel } from '../../world/screens.ts';
import { beam, clean, type Face, lookFrom, rect, reveal, sheet, slab, text, textWidth } from './kit.ts';
import { hall } from './halls.ts';
import { GL, L, litGlass } from './mats.ts';
import { curtain, leaves, site, windows } from './tmu-kit.ts';
import type { LandmarkDef } from './types.ts';

const { P, F, R } = site(131, -937), SAND = defineMaterial('lm.trsm.sand', { color: [0.66, 0.565, 0.43], rough: 0.85, tex: 'limestone' }), EARTH = defineMaterial('lm.trsm.earth', { color: [0.4, 0.285, 0.185], rough: 0.95, tex: 'concrete' }), SLATS = defineMaterial('lm.trsm.slats', { color: [0.105, 0.09, 0.085], rough: 0.6, metal: 0.3 }), GAP = defineMaterial('lm.trsm.gap', { color: [0.035, 0.03, 0.03], rough: 0.8 });
const FROST = defineMaterial('lm.trsm.frost', { color: [0.6, 0.625, 0.61], rough: 0.14, coat: 0.7 }), BLACK = defineMaterial('lm.trsm.black', { color: [0.022, 0.024, 0.028], rough: 0.06, coat: 0.8 }), PIER = defineMaterial('lm.trsm.pier', { color: [0.16, 0.165, 0.18], rough: 0.5, metal: 0.3 }), LETTER = defineMaterial('lm.trsm.letter', { color: [0.3, 0.3, 0.305], rough: 0.4, metal: 0.6 });
const RED = defineMaterial('lm.trsm.red', { color: [0.62, 0.02, 0.025], rough: 0.35, noSnow: true, emissive: [1, 0.05, 0.04], emit: 1.6, channel: Emit.Night }), GLOW = defineMaterial('lm.trsm.white', { color: [0.85, 0.85, 0.83], rough: 0.4, noSnow: true, emissive: [1, 0.98, 0.94], emit: 1.4, channel: Emit.Night }), LIT = defineMaterial('lm.trsm.yellow', { color: [0.85, 0.7, 0.05], rough: 0.4, noSnow: true, emissive: [1, 0.86, 0.12], emit: 1.4, channel: Emit.Night });
/** Roof, floors of the panelled storeys, edges of the stone band, ceiling of the recessed storeys below. */
const T = 32.06, ROWS = [18, 22.7, 27.4, T] as const, B0 = 15.2, B1 = 16.4, IN = 0.6, X0 = 80.55, X1 = 182.05, ZN = -974.6, ZS = -899, CUT = 4.4, HALL = 10.65;

/** Panels between upright windows, row after row; from the left, `from` = first row. */
function panels(g: Geo, hi: boolean, f: Face, u0: number, u1: number, from: number, seed: number): void {
  const dice = (a: number, b: number): number => { const s = Math.sin(a * 91.7 + b * 47.3 + seed * 13.1) * 43758.5; return s - Math.floor(s); }, every = 2.75;
  for (let r = from; r < 3; r++) {
    const a = ROWS[r]!, b = ROWS[r + 1]!, put = (mat: number, q: [number, number, number, number]): void => { const [p0, p1, t1, t0] = q.map((u) => Math.min(u1, Math.max(u0, u))) as [number, number, number, number]; if (p1 - p0 < 0.01 && t1 - t0 < 0.01) return; g.use(mat); sheet(g, f, p1 - p0 < 0.01 ? [[p0, a], [t1, b], [t0, b]] : t1 - t0 < 0.01 ? [[p0, a], [p1, a], [t0, b]] : [[p0, a], [p1, a], [t1, b], [t0, b]]); };
    for (let i = -1, u = u0 - 1.4 + r * 0.95 - every; u < u1; i++, u += every) {
      const w = dice(i, r) < 0.16 ? 0 : 0.82, lo = u + 1.95 + dice(i, r + 5) * 0.25, up = u + 1.4 - dice(i, r + 7) * 0.2, whole = u > u0 + 0.1 && u + w < u1 - 0.1;
      if (w && whole) { const q = rect(u, a + 0.06, u + w, b - 0.06), D = hi ? -0.14 : 0, cut = a + (b - a) * 0.36, tone = litGlass(dice(i + 3, r + 11)); g.use(SAND); if (hi) reveal(g, f, q, 0, D); sheet(g, f, rect(u, a, u + w, a + 0.06)); sheet(g, f, rect(u, b - 0.06, u + w, b)); g.use(tone); sheet(g, f, rect(u, hi ? cut : a + 0.06, u + w, b - 0.06), [], D); if (hi) { g.use(dice(i, r + 2) < 0.6 ? FROST : tone); sheet(g, f, rect(u, a + 0.06, u + w, cut - 0.06), [], D); g.use(SLATS); slab(g, f, u, cut - 0.06, u + w, cut, D, D + 0.04, 'lr'); } }
      const e = whole ? u + w : u; put(SAND, [e, lo, up, e]); put(EARTH, [lo, u + every, u + every, up]);
    }
  }
}
/** Recessed bands of dark slats over and under the stone band. */
function slats(g: Geo, hi: boolean, f: Face, u0: number, u1: number, v0: number, v1: number, d = -IN): void { g.use(GAP); sheet(g, f, rect(u0, v0, u1, v1), [], d); g.use(SLATS); if (hi) for (let v = v0 + 0.05; v < v1 - 0.1; v += 0.27) slab(g, f, u0, v, u1, v + 0.13, d, d + 0.12, 'lr'); else sheet(g, f, rect(u0, v0 + 0.2, u1, v1 - 0.2), [], d + 0.03); }
/** Large panes with thin joints. */
function field(g: Geo, hi: boolean, f: Face, u0: number, v0: number, u1: number, v1: number, mat: number, joint: number, du = 1.55, dv = 1.32): void { g.use(mat); sheet(g, f, rect(u0, v0, u1, v1)); if (!hi) return; g.use(joint); const n = Math.max(1, Math.round((u1 - u0) / du)), m = Math.max(1, Math.round((v1 - v0) / dv)); for (let i = 1; i < n; i++) { const u = u0 + ((u1 - u0) * i) / n; slab(g, f, u - 0.02, v0, u + 0.02, v1, 0, 0.02, 'tb'); } for (let i = 1; i < m; i++) { const v = v0 + ((v1 - v0) * i) / m; slab(g, f, u0, v - 0.02, u1, v + 0.02, 0, 0.016, 'lr'); } }
/** Letters `w` metres wide in the middle at `u`. */
function name(g: Geo, f: Face, t: string, u: number, v: number, h: number, w: number, d: number, face: number, side: number, weight = 0.17, depth = 0.14): void { text(g, f, t, u, v, h, { weight, depth, d, center: true, face, side, sx: w / textWidth(t, h, weight) }); }

function ted(hi: boolean): Geo {
  const g = new Geo(), U = F(X1, ZN, X0, ZN), W = F(X0, ZN, X0, ZS), wN = F(X1 - 10.65, ZN + IN, X0 + CUT, ZN + IN), wW = F(X0 + IN, ZN + CUT, X0 + IN, ZS), chamfer = F(X0 + CUT, ZN + IN, X0 + IN, ZN + CUT);
  // panelled storeys: over the hall only two rows
  panels(g, hi, U, 0, HALL, 1, 1); panels(g, hi, U, HALL, U.len, 0, 2); panels(g, hi, W, 0, W.len, 0, 3); panels(g, hi, F(X1, -962, X1, ZN), 0, -962 - ZN, 1, 4); g.use(EARTH); g.quad(P(X1 - HALL, ROWS[0], ZN + IN), P(X1 - HALL, ROWS[0], ZN), P(X1 - HALL, ROWS[1], ZN), P(X1 - HALL, ROWS[1], ZN + IN)); g.use(GAP); g.cap(R(X0, ZN, X0, ZS, X0 + IN + 0.02, ZS, X0 + IN + 0.02, ZN + IN + 0.02, X1 - HALL, ZN + IN + 0.02, X1 - HALL, ZN), ROWS[0], false); g.cap(R(X1 - HALL, ZN, X1 - HALL, -962, X1, -962, X1, ZN), ROWS[1], false);
  // the stone band with the names, dark slats above and below
  const sN = U.sub(HALL, U.len), sW = W; for (const f of [sN, sW]) { slats(g, hi, f, f === sW ? IN - 0.12 : 0, f === sN ? f.len - IN + 0.12 : f.len, B1, ROWS[0]); g.use(SAND); sheet(g, f, rect(0, B0, f.len, B1)); } g.use(SAND); g.cap(R(X0, ZN, X0, ZS, X0 + IN, ZS, X0 + IN, ZN + IN, X1 - HALL, ZN + IN, X1 - HALL, ZN), B1); g.quad(P(X1 - HALL, B0, ZN + 1), P(X1 - HALL, B0, ZN), P(X1 - HALL, B1, ZN), P(X1 - HALL, B1, ZN + 1)); g.use(GAP); g.cap(R(X0, ZN, X0, ZS, X0 + IN, ZS, X0 + IN, ZN + CUT, X0 + CUT, ZN + IN, X1 - HALL, ZN + IN, X1 - HALL, ZN), B0, false);
  if (hi) { name(g, U, 'TORONTO METROPOLITAN UNIVERSITY', U.len - 14.4, B0 + 0.2, 0.82, 27, 0, LETTER, LETTER, 0.16, 0.09); name(g, W, 'TED ROGERS SCHOOL OF MANAGEMENT', 16.8, B0 + 0.2, 0.82, 29, 0, LETTER, LETTER, 0.16, 0.09); }
  // storeys of the shops: black glass by the corner, pale glass further on, stone at the south end
  const pier = (f: Face, a: number, b: number): void => { g.use(PIER); slab(g, f, a, 0.05, b, B0, 0, IN - 0.08, 'tb'); if (hi) { g.use(GAP); for (let v = 1.6; v < B0; v += 1.55) slab(g, f, a, v - 0.012, b, v + 0.012, IN - 0.08, IN - 0.07, 'lr'); } };
  const n = wN.len, sill = 4.5; pier(wN, n - 2, n); pier(wW, 0, 2); slats(g, hi, wN, 0, n, 14.2, B0, 0); slats(g, hi, wW, 0, wW.len - 0.7, 14.2, B0, 0);
  field(g, hi, wN, n - 8.6, sill, n - 2, 14.2, BLACK, GAP); field(g, hi, wN, 0, sill, n - 8.6, 14.2, FROST, L.alu); field(g, hi, wW, 2, sill, 10.6, 14.2, BLACK, GAP); field(g, hi, wW, 10.6, sill, 52, 14.2, FROST, L.alu); g.use(GL.clear); sheet(g, wW, rect(27, 5.7, 52, 8.3), [], 0.03); if (hi) { g.use(L.alu); for (let u = 27; u < 52.1; u += 1.55) slab(g, wW, u - 0.03, 5.7, u + 0.03, 8.3, 0.03, 0.06, 'tb'); }
  g.use(SAND); slab(g, wW, wW.len - 0.7, 0.05, wW.len, B0, 0, IN); slab(g, W, W.len - 0.7, B1, W.len, ROWS[0], -IN, 0, 'b'); sheet(g, wW, rect(52, 0.05, wW.len - 0.7, 14.2)); if (hi) { g.use(EARTH); for (let v = 1.5; v < 14; v += 1.5) slab(g, wW, 52, v - 0.012, wW.len - 0.7, v + 0.012, 0, 0.006, 'lr'); }
  // shop windows on the ground
  curtain(g, hi, wN.sub(0, n - 2), 0.05, sill, 4.5, 3.6, 1.7, FROST, L.frameDark, () => hall('tedN')); curtain(g, hi, wW.sub(2, 52), 0.05, sill, 4.5, 3.4, 2.1, FROST, L.alu, () => hall('tedW'));
  if (hi) { name(g, wN, 'CANADIAN TIRE', n - 19.5, 10.6, 1.75, 15.4, 0.02, RED, RED); name(g, wW, 'CANADIAN TIRE', 20.6, 10.6, 1.75, 15.4, 0.02, RED, RED); name(g, wN, "MARK'S", n - 5.4, 5.5, 0.95, 4.2, 0.02, GLOW, GLOW); name(g, wW, "MARK'S", 6.2, 5.5, 0.95, 4.2, 0.02, GLOW, GLOW); name(g, wN, 'BEST BUY', X1 - HALL - 130, 9.6, 1.6, 8.4, 0.02, LIT, LIT); for (const u of [21, 45, 69]) leaves(g, wN.sub(u - 1.8, u + 1.8, 0.1, 0.09), 0, 3.6, 2.5, 4, L.frameDark, L.alu); }
  // the entrance on the cut corner under the screen
  const c = chamfer.len / 2; slats(g, hi, chamfer, 0, chamfer.len, 13.3, B0, 0); field(g, hi, chamfer, 0, 4.7, chamfer.len, 13.3, FROST, L.alu, 1.4); g.use(GAP); slab(g, chamfer, c - 2.35, 9.1, c + 2.35, 12.9, 0.02, 0.36); { const q = TED_PANELS[0]!, w = P(q.x, q.y, q.z); addScreen(g, { ...q, x: w[0], z: w[2] }); } g.use(SLATS); slab(g, chamfer, 0, 4.7, chamfer.len, 5.05, 0, 1.3); if (hi) name(g, chamfer, 'CANADIAN TIRE', c, 5.35, 0.62, 4.6, 0.02, RED, RED); curtain(g, hi, chamfer, 0.05, 4.7, 4.65, 3.7, 1.3, FROST, L.frameDark, () => hall('tedC')); if (hi) leaves(g, chamfer.sub(c - 1.8, c + 1.8, 0.1, 0.09), 0, 3.6, 2.5, 4, L.alu, L.alu);
  // glass canopy on rods along Bay Street
  if (hi) { for (let i = 0; i < 9; i++) { const a = 3 + i * 5.4, b = a + 5.3, y = 4.25, e = 4.75, D = 2.5; g.use(GL.rail); const q = [wW.p(a, y, 0.1), wW.p(b, y, 0.1), wW.p(b, e, D), wW.p(a, e, D)] as const; g.quad(q[3], q[2], q[1], q[0]); g.quad(...(q.map(([x, v, z]) => [x, v - 0.03, z]) as unknown as [never, never, never, never])); g.use(L.alu); for (const u of [a + 0.08, b - 0.08]) beam(g, wW.p(u, y - 0.1, 0), wW.p(u, e - 0.09, D), 0.06, 0.09); beam(g, wW.p(a, e - 0.02, D), wW.p(b, e - 0.02, D), 0.06, 0.08); beam(g, wW.p((a + b) / 2, 8.4, 0), wW.p((a + b) / 2, e, D), 0.035); } }
  // dark glass box towards Dundas Street with the name of the school
  const box = U.sub(U.len - 28.7, U.len - 4.4, 0, 0), V0 = 22.3, V1 = 28.1; g.use(SLATS); slab(g, box, 0, V0, box.len, V1, 0.01, 0.62); g.use(GL.dim); sheet(g, box, rect(0.3, V0 + 0.3, box.len - 0.3, V1 - 0.3), [], 0.64); if (hi) { g.use(SLATS); for (let i = 1; i < 16; i++) slab(g, box, (box.len * i) / 16 - 0.03, V0 + 0.3, (box.len * i) / 16 + 0.03, V1 - 0.3, 0.64, 0.68, 'tb'); for (const v of [24.3, 26.2]) slab(g, box, 0.3, v - 0.03, box.len - 0.3, v + 0.03, 0.64, 0.68, 'lr'); for (const [i, t] of ['TED ROGERS', 'SCHOOL OF', 'MANAGEMENT'].entries()) text(g, box, t, 14.7, 26.05 - i * 1.4, 0.98, { weight: 0.15, depth: 0.05, d: 0.69, face: GLOW, side: GLOW }); }
  // glazed hall at the corner in the east, a dark roof over its door
  const hN = F(X1 - 0.4, ZN + 1, X1 - HALL, ZN + 1), hE = F(X1 - 0.4, -954, X1 - 0.4, ZN + 1); curtain(g, hi, hN, 0.05, ROWS[1], 4.53, 4.1, 1.5, SLATS, L.frameDark, (r) => (r ? (r % 2 ? GL.cool : GL.lobby) : hall('tedH'))); curtain(g, hi, hE.sub(0, 8), 0.05, T, 4.53, 4.1, 1.5, SLATS, L.frameDark, (r) => (r % 2 ? GL.cool : GL.lobby)); curtain(g, hi, hE.sub(8, hE.len), 0.05, ROWS[1], 4.53, 4.1, 1.5, SLATS, L.frameDark, (r) => (r % 2 ? GL.cool : GL.lobby));
  g.use(SLATS); g.extrude(R(X1 - HALL + 0.2, ZN - 1.2, X1 - HALL + 0.2, ZN + 0.98, X1 + 1, ZN + 0.98, X1 + 1, ZN - 1.2), 4.6, 5.3, { top: true, bottom: true }); if (hi) leaves(g, hN.sub(3, 7.5, 0.1, 0.09), 0, 4.5, 2.6, 4, L.frameDark, L.alu); g.use(SAND); g.quad(P(X1 - HALL, 0.05, ZN + 1), P(X1 - HALL, 0.05, ZN + IN), P(X1 - HALL, ROWS[1], ZN + IN), P(X1 - HALL, ROWS[1], ZN + 1)); g.use(EARTH); g.quad(P(X1 - 0.4, ROWS[1], -962), P(X1, ROWS[1], -962), P(X1, T, -962), P(X1 - 0.4, T, -962));
  // plain walls to the lane: slats in a frame of stone, the wing in the south
  const back = F(X1 - 0.4, ZS, X1 - 0.4, -954); g.use(SAND); sheet(g, back, rect(0, 0.05, back.len, T), [rect(1.2, 13, back.len - 1.2, T - 1.2)]); slats(g, hi, back, 1.2, back.len - 1.2, 13, T - 1.2, -0.02); g.use(SAND); sheet(g, F(X0, ZS, X1 - 0.4, ZS), rect(0, 0.05, X1 - 0.4 - X0, T)); g.use(M.concrete); g.cap(R(X0, ZN, X0, ZS, X1 - 0.4, ZS, X1 - 0.4, -962, X1, -962, X1, ZN), T);
  for (const f of [F(145.75, ZS, 145.7, -876.7), F(145.7, -876.7, 181.5, -876.7), F(181.5, -876.7, 181.6, ZS)]) windows(g, hi, f, { wall: SAND, y0: 0.05, y1: 27.5, rows: [[6, 1.6], [12, 1.6], [18, 1.6], [23, 1.6]], w: 1.6, gap: 3, depth: 0.15 }); g.use(M.concrete); g.cap(R(145.75, ZS, 145.7, -876.7, 181.5, -876.7, 181.6, ZS), 27.5);
  g.use(SLATS); g.extrude(R(100, -950, 100, -915, 160, -915, 160, -950), T, T + 3, { top: false, bottom: false }); g.use(M.concrete); g.cap(R(100, -950, 100, -915, 160, -915, 160, -950), T + 3);
  return clean(g);
}
/** The screen over the cut corner. */
export const TED_PANELS: ScreenPanel[] = [{ x: X0 + (CUT + IN) / 2 - 0.4 * Math.SQRT1_2, y: 11, z: ZN + (CUT + IN) / 2 - 0.4 * Math.SQRT1_2, yaw: Math.PI / 4, w: 4.5, h: 3.6, bare: true }];
export const tmuTed: LandmarkDef = {
  id: 'tmu-ted', name: 'Ted Rogers School of Management', blurb: 'The business school sits on top of the shops at Bay and Dundas Streets. Stone panels that widen and narrow in turn stand between its windows.', x: 131, z: -937, yaw: 0,
  clear: [[142.5, -914.5], [139.2, -944.1]].map(([x, z]) => [x! - 0.8, z! - 0.8, x! - 0.8, z! + 0.8, x! + 0.8, z! + 0.8, x! + 0.8, z! - 0.8]), view: lookFrom(52, -1003, 92, -968),
  build: () => ({ geo: ted(true), far: ted(false), solid: [[X0 + CUT, ZN + IN, X0 + IN, ZN + CUT, X0 + IN, ZS, 145.75, ZS, 145.7, -876.7, 181.5, -876.7, X1 - 0.4, ZS, X1 - 0.4, ZN + 1, X1 - HALL, ZN + 1, X1 - HALL, ZN + IN]], lights: [{ pos: P(X0 + 1.4, 4.5, ZN + 1.4), color: [1, 0.92, 0.8], intensity: 50, range: 12, dir: [-0.3, -1, -0.3], cone: 1.4 }] }),
};
