/**
 * Both sides of Victoria Street at Lake Devo. In the west the steel back of 10 Dundas Street East (2008): a garage behind dark ribbed panels between round columns, with glazed stairs that
 * shine at night and high openings under lattice girders, and the campus store below it. In the east Heaslip House (2005, Rounthwaite Dick and Hadley), home of the school of continuing education:
 * a brown block with square windows and a front of striped glass on dark posts, built against an older stone house with a carved portal. Plans and heights after the City's 3D massing model, the rest after photographs (docs/credits/landmarks.md).
 */
import { Geo, type V2 } from '../../core/geo.ts';
import { defineMaterial, Emit, M } from '../../core/materials.ts';
import { beam, boss, circle, clean, Face, lookFrom, rect, ringCircle, ringRect, sheet, slab, text } from './kit.ts';
import { hall } from './halls.ts';
import { GL, L } from './mats.ts';
import { curtain, leaves, site, windows } from './tmu-kit.ts';
import type { LandmarkDef } from './types.ts';

const RIBS = defineMaterial('lm.vic.ribs', { color: [0.27, 0.277, 0.29], rough: 0.55, metal: 0.35, tex: 'metal_corrugated' }), STEEL = defineMaterial('lm.vic.steel', { color: [0.31, 0.325, 0.345], rough: 0.45, metal: 0.4 }), PALE = defineMaterial('lm.vic.girder', { color: [0.42, 0.435, 0.45], rough: 0.5, metal: 0.35 }), FOOT = defineMaterial('lm.vic.foot', { color: [0.6, 0.585, 0.55], rough: 0.9, tex: 'concrete' });
const STAIR = defineMaterial('lm.vic.stair', { color: [0.13, 0.2, 0.2], rough: 0.06, glass: true, noSnow: true, emissive: [0.5, 1, 0.92], emit: 0.75, channel: Emit.Night }), DECK = defineMaterial('lm.vic.deck', { color: [0.09, 0.07, 0.055], rough: 0.9, noSnow: true, emissive: [1, 0.42, 0.12], emit: 0.85, channel: Emit.Night }), STORE = defineMaterial('lm.vic.store', { color: [0.02, 0.09, 0.31], rough: 0.5 });
const ZINC = defineMaterial('lm.heaslip.zinc', { color: [0.165, 0.122, 0.118], rough: 0.5, metal: 0.3 }), MINT = defineMaterial('lm.heaslip.mint', { color: [0.55, 0.7, 0.66], rough: 0.25, coat: 0.4 }), POST = defineMaterial('lm.heaslip.post', { color: [0.05, 0.05, 0.055], rough: 0.5 }), RED = defineMaterial('lm.heaslip.copper', { color: [0.62, 0.22, 0.1], rough: 0.45, metal: 0.4, emissive: [1, 0.36, 0.16], emit: 0.5, channel: Emit.Night });
const TOP = 36.9, LOW = 5.6;

// ---------------------------------------------------------------- garage and campus store

const A = site(395, -1080);
/** Ribbed plates with seams, set before the wall of the house. */
function plates(g: Geo, hi: boolean, f: Face, u0: number, v0: number, u1: number, v1: number, d: number, skip = ''): void { g.use(RIBS); slab(g, f, u0, v0, u1, v1, 0.02, d, skip); if (!hi) return; g.use(STEEL); for (let v = v0 + 5.2; v < v1 - 1; v += 5.2) slab(g, f, u0, v - 0.05, u1, v + 0.05, d, d + 0.03, 'lr'); }
/** High opening with two decks for cars behind it, a lattice girder on top. */
function portal(g: Geo, hi: boolean, f: Face, u0: number, u1: number, out: number): void {
  const H = 16.8; g.use(DECK); sheet(g, f, rect(u0, LOW, u1, H), [], 0.03); plates(g, hi, f, u0, 19.6, u1, TOP, out); g.use(PALE); slab(g, f, u0, H, u1, 19.6, 0.03, out - 0.1, 't'); if (!hi) return;
  g.use(FOOT); for (const [a, b] of [[LOW, 6.9], [10.2, 11.5], [14.8, 15.4]] as const) slab(g, f, u0, a, u1, b, 0.03, 0.3, 'lr'); g.use(STEEL); for (const v of [7.3, 7.65, 11.9, 12.25]) slab(g, f, u0, v - 0.03, u1, v + 0.03, 0.2, 0.26, 'lr'); g.use(FOOT); for (let u = u0 + (u1 - u0) / 3; u < u1 - 1; u += (u1 - u0) / 3) slab(g, f, u - 0.25, 6.9, u + 0.25, 14.8, 0.03, 0.22, 'tb');
  g.use(PALE); const d = out - 0.02, n = Math.max(2, Math.round((u1 - u0) / 2.2)); for (const v of [H + 0.16, 19.44]) slab(g, f, u0, v - 0.16, u1, v + 0.16, out - 0.1, out + 0.06, 'lr'); for (let i = 0; i <= n; i++) { const u = u0 + ((u1 - u0) * i) / n; slab(g, f, Math.max(u0, u - 0.09), H + 0.32, Math.min(u1, u + 0.09), 19.28, out - 0.1, out + 0.04, 'tb'); if (i < n) { const w = (u1 - u0) / n, up = i % 2; beam(g, f.p(u + 0.1, up ? 19.2 : H + 0.4, d), f.p(u + w - 0.1, up ? H + 0.4 : 19.2, d), 0.18, 0.12); } }
}
/** Round column on a concrete foot; above the ground floor a flat strip in the front. */
function column(g: Geo, hi: boolean, f: Face, u: number, round: number): void { const p = f.p(u, 0, 0.55), n = hi ? 20 : 8; g.use(FOOT); g.lathe(p[0], p[2], [[0.86, 0.05], [0.86, 3.1], [0.74, 3.1]], n); g.use(STEEL); g.lathe(p[0], p[2], [[0.74, 3.1], [0.74, round]], n); slab(g, f, u - 0.8, round - 0.03, u + 0.8, TOP + 0.12, 0.02, 0.95); if (hi) { for (const s of [-0.5, 0.5]) slab(g, f, u + s - 0.05, round, u + s + 0.05, TOP + 0.1, 0.95, 1.01, 'tb'); for (let v = round + 5.2; v < TOP; v += 5.2) slab(g, f, u - 0.78, v - 0.04, u + 0.78, v + 0.04, 0.95, 0.97, 'lr'); } }
function shopfront(g: Geo, hi: boolean, f: Face, u0: number, u1: number, name: string | null, rooms: number = GL.dim): void {
  const n = Math.max(1, Math.round((u1 - u0) / 4.4)), w = (u1 - u0) / n; g.use(name ? STORE : FOOT); slab(g, f, u0, 0.05, u1, LOW, 0.01, 0.06, 'lrb'); for (let i = 0; i < n; i++) { const a = u0 + w * i + 0.5, b = u0 + w * (i + 1) - 0.5; g.use(name ? rooms : i % 2 ? GL.dim : L.panelGrey); sheet(g, f, rect(a, name ? 0.6 : 0.15, b, name ? 3.5 : 2.7), [], 0.075); if (hi) { g.use(L.frameDark); for (const u of [a, (a + b) / 2, b]) slab(g, f, u - 0.05, name ? 0.6 : 0.15, u + 0.05, name ? 3.5 : 2.7, 0.06, 0.13, 'tb'); slab(g, f, a, name ? 3.45 : 2.65, b, name ? 3.55 : 2.75, 0.06, 0.13, 'lr'); } }
  if (hi && name) text(g, f, name, (u0 + u1) / 2, 4.15, 0.75, { weight: 0.16, depth: 0.08, d: 0.06, center: true, face: L.letterWhite, side: STORE });
}
function garage(hi: boolean): Geo {
  const g = new Geo(), { F } = A, E = F(401.16, -1052, 401.16, -1106.72), N1 = F(401.16, -1106.72, 382.72, -1106.72), W = F(382.72, -1106.72, 382.72, -1110.72), N2 = F(382.72, -1110.72, 367.1, -1110.72), N3 = F(367.1, -1108.02, 353.2, -1108.02);
  // Victoria Street from the south: three bays with a stair, two openings
  for (const [a, b] of [[1.6, 10.7], [12.3, 20.7], [22.3, 32.6]] as const) { const m = (a + b) / 2, s = [m - 1.65, m + 1.65] as const; plates(g, hi, E, a, LOW, s[0], TOP, 0.35, 'r'); plates(g, hi, E, s[1], LOW, b, TOP, 0.35, 'l'); g.use(RIBS); slab(g, E, s[0], 33.4, s[1], TOP, 0.02, 0.35, 'lr'); slab(g, E, s[0], LOW, s[1], 6.2, 0.02, 0.35, 'lr'); g.use(STAIR); sheet(g, E, rect(s[0], 6.2, s[1], 33.4), [], 0.2);
    if (hi) { g.use(STEEL); for (const u of [s[0], s[1]]) slab(g, E, u - 0.09, 6.2, u + 0.09, 33.4, 0.1, 0.42, 'tb'); for (let i = 0, v = 6.2; v < 33; v += 3.4, i++) { slab(g, E, s[0], v - 0.09, s[1], v + 0.09, 0.2, 0.3, 'lr'); slab(g, E, s[0], v + 1.67, s[1], v + 1.73, 0.2, 0.26, 'lr'); beam(g, E.p(i % 2 ? s[1] - 0.2 : s[0] + 0.2, v + 0.15, 0.24), E.p(i % 2 ? s[0] + 0.2 : s[1] - 0.2, v + 3.2, 0.24), 0.2, 0.05); } slab(g, E, m - 0.03, 6.2, m + 0.03, 33.4, 0.2, 0.27, 'tb'); } }
  portal(g, hi, E, 34.2, 43.4, 1.1); portal(g, hi, E, 45, 53.1, 1.1); for (const u of [0.8, 11.5, 21.5, 33.4, 44.2, 53.9]) column(g, hi, E, u, u > 33 ? 19.6 : LOW);
  shopfront(g, hi, E, 1.7, 32.5, null); shopfront(g, hi, E, 34.3, 43.3, 'CAMPUS STORE', hall('storeE')); shopfront(g, hi, E, 45.1, 53, 'CAMPUS STORE', hall('storeE'));
  // Gould Street
  plates(g, hi, N1, 0, LOW, 1.4, TOP, 0.35); portal(g, hi, N1, 1.4, 10, 0.9); plates(g, hi, N1, 10, LOW, 18.4, TOP, 0.35); plates(g, hi, W, 0.35, LOW, 4, TOP, 0.35); for (const [f, a, b] of [[N2, 0, 7.4], [N2, 8.6, 15.62], [N3, 0, 13.9]] as const) plates(g, hi, f, a, LOW, b, TOP, 0.35); column(g, hi, N1, 10.6, LOW); column(g, hi, N2, 8, LOW); shopfront(g, hi, N1, 1.4, 9.8, 'CAMPUS STORE', hall('storeN')); shopfront(g, hi, N1, 11.4, 18, null); shopfront(g, hi, N2, 0.3, 7.2, null); shopfront(g, hi, N2, 8.8, 15.4, null); shopfront(g, hi, N3, 0.4, 13.6, null);
  return clean(g);
}

// ---------------------------------------------------------------- Heaslip House

const B = site(432, -1057);
const CHANG = defineMaterial('lm.chang.stone', { color: [0.66, 0.585, 0.46], rough: 0.88, tex: 'limestone' }), CARVED = defineMaterial('lm.chang.carved', { color: [0.6, 0.53, 0.41], rough: 0.92 }), BLUE = defineMaterial('lm.tmu.blue', { color: [0.012, 0.055, 0.36], rough: 0.4, coat: 0.4 }), SOS = defineMaterial('lm.tmu.sos', { color: [0.3, 0.55, 0.9], rough: 0.3, emissive: [0.35, 0.65, 1], emit: 4, channel: Emit.Night }), DOWN = defineMaterial('lm.heaslip.down', { color: [0.9, 0.85, 0.75], rough: 0.4, noSnow: true, emissive: [1, 0.86, 0.62], emit: 6, channel: Emit.Night });
const POSTS = [[426.4, -1070.9], [426.4, -1064.6], [432.6, -1073.6], [436.8, -1073.7], [440.9, -1073.7], [440.9, -1066.4], [433.2, -1066.4]] as const, LOW_ROOF = 17.97;
/** 297 Victoria Street, the older stone house against which Heaslip House was built: windows by twos and threes, a portal with a carved relief. */
function chang(g: Geo, hi: boolean): void {
  const { F } = B, f = F(422.35, -1058, 422.35, -1041), at = [2.75, 4.1, 6.95, 8.5, 10.05, 12.9, 14.25], side = [2.75, 4.1, 12.9, 14.25], sash = { wall: CHANG, w: 0.95, gap: 1, depth: 0.22, sill: 0.5, frame: POST, bars: 0 }, top = f.sub(0, f.len, -0.32, 0);
  windows(g, hi, f, { ...sash, y0: 0.05, y1: 4.5, rows: [[1.25, 2.05]], at: side }); windows(g, hi, f, { ...sash, y0: 4.5, y1: 15, rows: [[5.35, 1.95], [8.7, 1.95], [12.05, 1.95]], at }); windows(g, hi, top, { ...sash, y0: 15, y1: LOW_ROOF, rows: [[15.55, 1.75]], at });
  const south = F(422.35, -1041, 428.7, -1041), north = F(425.6, -1058, 422.35, -1058); g.use(CHANG); sheet(g, north, rect(0, 0.05, north.len, LOW_ROOF - 0.004)); sheet(g, south, rect(0, 0.05, 3.25, LOW_ROOF - 0.004)); sheet(g, south, rect(3.25, 0.05, south.len, LOW_ROOF - 0.5)); g.quad(f.p(0, 15, 0), f.p(f.len, 15, 0), f.p(f.len, 15, -0.32), f.p(0, 15, -0.32)); if (!hi) return;
  for (const [a, b, d] of [[4.4, 4.68, 0.1], [14.4, 14.62, 0.14], [14.78, 14.99, 0.09], [LOW_ROOF - 0.35, LOW_ROOF + 0.02, -0.2]] as const) slab(g, f, -0.02, a, f.len + 0.02, b, d < 0 ? -0.32 : 0, d, 'lr'); slab(g, f, 0, 0.05, 5.7, 0.95, 0, 0.07, 'l'); slab(g, f, 11.3, 0.05, f.len, 0.95, 0, 0.07, 'r');
  for (const [v, h] of [[7.5, 1], [10.85, 1]] as const) for (const u of [6.95, 8.5, 10.05]) { g.use(CARVED); for (const e of [-0.24, 0, 0.24]) slab(g, f, u + e - 0.09, v, u + e + 0.09, v + h, 0, 0.05); }
  // portal with steps
  g.use(CHANG); slab(g, f, 6.05, 0.05, 7.45, 5.1, 0, 0.5, 'b'); slab(g, f, 9.55, 0.05, 10.95, 5.1, 0, 0.5, 'b'); slab(g, f, 7.45, 3.75, 9.55, 5.1, 0, 0.5, 'lr'); slab(g, f, 5.95, 5.1, 11.05, 5.3, 0, 0.6); g.use(GL.lobby); sheet(g, f, rect(7.45, 0.7, 9.55, 3.75), [], 0.06); leaves(g, f.sub(7.45, 9.55, 0.12, 0.09), 0.7, 3.5, 2.35, 2, L.frameDark, L.alu); g.use(CARVED); for (let i = 0; i < 4; i++) slab(g, f, 7.05 - (i > 0 ? 0.35 : 0), 0.05, 9.95 + (i > 0 ? 0.35 : 0), 0.7 - i * 0.16, i ? 0.5 + i * 0.36 : 0.06, 0.86 + i * 0.36);
  g.use(CARVED); for (const [m, s] of [[7.95, 1], [9.05, -1]] as const) { boss(g, f, [[m - 0.5, 4.7], [m + 0.5, 4.7], [m + 0.48, 5.45], [m + 0.26, 5.72], [m - 0.26, 5.72], [m - 0.48, 5.45]], 0.5, 0.82); boss(g, f, circle(m + s * 0.05, 6.02, 0.27, 12), 0.5, 0.86); boss(g, f, [[m - 0.12, 5.68], [m + 0.12, 5.68], [m + 0.12, 5.82], [m - 0.12, 5.82]], 0.5, 0.78); } boss(g, f, [[8.05, 4.1], [8.95, 4.1], [9.2, 4.8], [7.8, 4.8]], 0.5, 0.9); for (let i = 0; i < 5; i++) boss(g, f, circle(7.98 + i * 0.26, 4.86, 0.15, 8), 0.5, 0.94);
  text(g, f, '297', 6.5, 2.1, 0.32, { weight: 0.14, depth: 0.03, d: 0.5, face: POST, side: POST }); g.use(POST); beam(g, f.p(8.5, 13.3, 0.1), f.p(8.5, 17.2, 1.7), 0.09); beam(g, f.p(8.5, 14.75, 0.12), f.p(8.5, 14.9, 0.75), 0.06);
  // low wall with the name, board of the school, emergency post
  g.use(FOOT); slab(g, f, 0.3, 0.12, 5.6, 0.85, 2.2, 2.65, 'b'); g.quad(f.p(5.6, 0.12, 2.2), f.p(0.3, 0.12, 2.2), f.p(0.3, 0.85, 2.2), f.p(5.6, 0.85, 2.2)); text(g, f, 'HEASLIP HOUSE', 0.6, 0.3, 0.4, { weight: 0.13, depth: 0.04, d: 2.65, face: RED, side: RED }); g.use(BLUE); for (const [a, b] of [[1.15, 2.7]] as const) { slab(g, f, 4.15, a, 5.25, b, 1.72, 1.8); g.quad(f.p(5.25, a, 1.72), f.p(4.15, a, 1.72), f.p(4.15, b, 1.72), f.p(5.25, b, 1.72)); } g.use(L.alu); for (const u of [4.35, 5.05]) slab(g, f, u - 0.03, 0.12, u + 0.03, 1.15, 1.73, 1.79, 'tb'); text(g, f, 'The Chang School', 4.24, 1.95, 0.072, { weight: 0.13, depth: 0.004, d: 1.8, face: L.letterWhite, side: L.letterWhite }); text(g, f, 'of Continuing', 4.24, 1.78, 0.072, { weight: 0.13, depth: 0.004, d: 1.8, face: L.letterWhite, side: L.letterWhite }); text(g, f, 'Education', 4.24, 1.61, 0.072, { weight: 0.13, depth: 0.004, d: 1.8, face: L.letterWhite, side: L.letterWhite });
  { const p = f.p(-0.7, 0, 1.9); g.use(BLUE); g.lathe(p[0], p[2], [[0.16, 0.12], [0.16, 2.9]], 14); g.use(SOS); g.lathe(p[0], p[2], [[0.13, 2.9], [0.13, 3.08], [0.02, 3.16]], 14); }
}
function heaslip(hi: boolean): Geo {
  const g = new Geo(), { F, R, P } = B, Y0 = 4.3, Y1 = 26.6, FL = 4.4, rows = Array.from({ length: 5 }, (_, i) => [Y0 + 1.4 + i * FL, 2] as const); chang(g, hi);
  // brown block over an open passage, behind the stone house it rises above its roof
  const brown: [Face, readonly (readonly [number, number])[], number, number][] = [[F(432, -1071.7, 425.6, -1071.7), rows, Y0, Y1], [F(425.6, -1071.7, 425.6, -1058), rows, Y0, Y1], [F(425.6, -1058, 425.6, -1041), rows.slice(3), LOW_ROOF - 0.5, Y1], [F(425.6, -1041, 428.7, -1041), [], LOW_ROOF - 0.5, Y1], [F(441.45, -1040.4, 441.45, -1052), rows, Y0, Y1], [F(428.7, -1040.4, 441.45, -1040.4), [], 0.05, Y1]];
  for (const [f, r, a, b] of brown) { windows(g, hi, f, { wall: ZINC, y0: a, y1: b, rows: r, w: 1.95, gap: 1.15, depth: 0.24, frame: POST }); if (hi) { g.use(POST); for (let v = Y0 + 0.7; v < b - 0.2; v += 0.733) if (v > a + 0.1) slab(g, f, 0, v - 0.012, f.len, v + 0.012, 0, 0.006, 'lr'); } }
  // striped glass towards the pond, a dark fin between both and a flat roof on top
  for (const f of [F(441.45, -1052, 441.45, -1074.2), F(441.45, -1074.2, 432.35, -1074.2)]) curtain(g, hi, f, Y0, Y1 - 0.4, FL, FL / 2, 1.8, MINT, L.alu); g.use(POST); g.extrude(R(431.85, -1074.9, 431.85, -1060, 432.35, -1060, 432.35, -1074.9), Y0 + 0.01, 30.4, { top: true, bottom: true }); g.extrude(R(432.36, -1077.4, 432.36, -1050, 443.2, -1050, 443.2, -1077.4), 28.6, 29.05, { top: true, bottom: true });
  // roofs, the storey for the plant
  g.use(M.concrete); g.cap(R(425.6, -1071.7, 425.6, -1041, 428.7, -1041, 428.7, -1040.4, 441.45, -1040.4, 441.45, -1074.2, 432, -1074.2, 432, -1071.7), Y1 - 0.4); g.cap(R(422.35, -1058, 422.35, -1041, 425.6, -1041, 425.6, -1058), LOW_ROOF); g.use(L.panelGrey); for (const [x0, z0, x1, z1, y0, y1] of [[433, -1071.6, 440.1, -1041, Y1 - 0.42, 28.61], [433.8, -1065.8, 438.5, -1052.2, 29.04, 34.1]] as const) g.extrude(R(x0, z0, x0, z1, x1, z1, x1, z0), y0, y1, { top: true, bottom: false });
  // ceiling over the passage, dark posts, the hall behind them
  const ceil = R(425.6, -1071.7, 425.6, -1058, 441.45, -1058, 441.45, -1074.2, 432, -1074.2, 432, -1071.7); g.use(POST); g.cap(ceil, Y0, false); for (const [x, z] of POSTS) { const w = 0.28; g.extrude(R(x - w, z - w, x - w, z + w, x + w, z + w, x + w, z - w), 0.05, Y0, { top: false, bottom: false }); }
  const hallway = F(441.45, -1058, 425.6, -1058); g.use(ZINC); sheet(g, F(441.45, -1040.4, 441.45, -1058), rect(0, 0.05, 17.6, Y0)); g.use(hall('chang')); sheet(g, hallway, rect(0, 0.05, hallway.len, Y0));
  if (hi) { g.use(L.frameDark); for (let i = 0; i <= 9; i++) slab(g, hallway, (hallway.len * i) / 9 - (i ? 0.04 : 0), 0.05, (hallway.len * i) / 9 + (i < 9 ? 0.04 : 0), Y0, 0, 0.1, 'tb'); slab(g, hallway, 0, 2.75, hallway.len, 2.85, 0, 0.09, 'lr'); slab(g, hallway, 0, 0.05, hallway.len, 0.25, 0, 0.08, 'lr'); leaves(g, hallway.sub(5.3, 10.5, 0.16, 0.09), 0.2, 2.75, 2.5, 4, L.frameDark, L.alu);
    g.use(DOWN); for (const [x, z] of [[428.6, -1069.4], [428.6, -1062], [435, -1070.6], [435, -1062.4], [439, -1070.6]] as const) { const r = 0.14; g.quad(P(x + r, Y0 - 0.006, z - r), P(x + r, Y0 - 0.006, z + r), P(x - r, Y0 - 0.006, z + r), P(x - r, Y0 - 0.006, z - r)); }
    const q = F(425.6, -1071.7, 425.6, -1058); for (const [t, v] of [['THE G. RAYMOND CHANG SCHOOL', Y0 + 0.78], ['OF CONTINUING EDUCATION', Y0 + 0.2]] as const) text(g, q, t, 0.5, v, 0.42, { weight: 0.16, depth: 0.06, d: 0.02, face: RED, side: RED }); }
  return clean(g);
}

const feet = [0.8, 11.5, 21.5, 33.4, 44.2, 53.9].map((u): V2 => [401.71, -1052 - u]), north: V2[] = [[390.56, -1107.27], [374.72, -1111.27]];
export const tmuGarage: LandmarkDef = {
  id: 'tmu-garage', name: 'Campus Store', blurb: 'The back of 10 Dundas Street East: a garage behind ribbed steel, with glazed stairs that shine over the pond at night. The store of the university is on the ground floor.', x: 395, z: -1080, yaw: 0,
  clear: [], view: lookFrom(424, -1104, 402, -1090), build: () => ({ geo: garage(true), far: garage(false), solid: [...feet, ...north].map(([x, z]) => ringCircle(x, z, 0.86, 10)), lights: [{ pos: A.P(402.6, 5.2, -1096.2), color: [1, 0.5, 0.2], intensity: 30, range: 13, dir: [0.35, -0.9, 0], cone: 1.3 }, { pos: A.P(402.9, 7.6, -1085.4), color: [0.6, 0.95, 1], intensity: 22, range: 11, dir: [0.1, -1, 0], cone: 1 }] }),
};
export const tmuHeaslip: LandmarkDef = {
  id: 'tmu-heaslip', name: 'Heaslip House', blurb: 'Home of the school of continuing education since 2005, where many come after work: a brown block and striped glass on dark posts, built against an older stone house with a carved portal.', x: 432, z: -1057, yaw: 0,
  clear: [[433.9, -1052.4], [426, -1048.2], [432.7, -1055], [438.1, -1052.8]].map(([x, z]) => [x! - 0.6, z! - 0.6, x! - 0.6, z! + 0.6, x! + 0.6, z! + 0.6, x! + 0.6, z! - 0.6]), view: lookFrom(410, -1090, 428, -1066),
  build: () => ({ geo: heaslip(true), far: heaslip(false), solid: [[422.35, -1058, 422.35, -1041, 428.7, -1041, 428.7, -1040.4, 441.45, -1040.4, 441.45, -1058], [419.7, -1057.7, 419.7, -1052.4, 420.15, -1052.4, 420.15, -1057.7], ...POSTS.map(([x, z]) => ringRect(x - 0.28, z - 0.28, x + 0.28, z + 0.28))], lights: [{ pos: B.P(431, 4.1, -1066), color: [1, 0.86, 0.66], intensity: 40, range: 12, dir: [0, -1, 0], cone: 1.35 }] }),
};
