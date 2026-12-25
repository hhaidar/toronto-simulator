/**
 * Yonge–Dundas (Sankofa) Square: granite plaza, the long zinc canopy with the light ribbon
 * above it, the stage and its white lighting rig, three media towers, two boards on poles, the glass pavilions. What stands about between them
 * (stair to the subway, pots, chairs, barriers, kiosk …) is in square-things.ts.
 * Model axes follow the street grid. Plan positions were read off the City's aerial photo and footprints.
 */
import { Geo, rng, type V2, type V3 } from '../../core/geo.ts';
import { defineMaterial } from '../../core/materials.ts';
import { addScreen, type ScreenPanel } from '../../world/screens.ts';
import { Face, TAU, along, band, beam, boss, ccw, circle, clean, curve, doors, lerp, lookFrom, pathLength, rail, rect, reveal, ringCircle, ringRect, sheet, shift, slab, sweep } from './kit.ts';
import { FacadeStyle, PANES, rec } from './facade.ts';
import { letters } from './letters.ts';
import { Emit, GL, L } from './mats.ts';
import { INK, lit, paint } from './signage.ts';
import { FIXED } from './square-seats.ts';
import { OX, OZ, PAVE, STAIR, STAIR_PIT, THINGS_SOLID, X, Z, sleeve, things, transitBand } from './square-things.ts';
import type { LandmarkDef, PropLight } from './types.ts';

const S = (r: number[]) => shift(r, -OX, -OZ);

const GRATE = defineMaterial('lm.ds.grate', { color: [0.42, 0.42, 0.41], rough: 0.35, metal: 0.8, noSnow: true });
const ZINC = defineMaterial('lm.ds.zinc', { color: [0.5, 0.52, 0.53], rough: 0.5, metal: 0.45, tex: 'metal_brushed' });
const SEAM = defineMaterial('lm.ds.seam', { color: [0.36, 0.38, 0.39], rough: 0.55, metal: 0.4 });
const SOFFIT = defineMaterial('lm.ds.soffit', { color: [0.36, 0.245, 0.165], rough: 0.62, tex: 'wood_planks' });
const CONC = defineMaterial('lm.ds.concrete', { color: [0.62, 0.605, 0.575], rough: 0.85, tex: 'concrete' });
const POLE = defineMaterial('lm.ds.pole', { color: [0.43, 0.445, 0.46], rough: 0.42, metal: 0.55 });
const GIRDER = defineMaterial('lm.ds.girder', { color: [0.5, 0.505, 0.51], rough: 0.5, metal: 0.35 });
const WHITE = defineMaterial('lm.ds.white', { color: [0.78, 0.78, 0.76], rough: 0.45, coat: 0.15 });
const RIG = defineMaterial('lm.ds.rig', { color: [0.74, 0.725, 0.68], rough: 0.55 });
const CASE = defineMaterial('lm.ds.case', { color: [0.3, 0.31, 0.32], rough: 0.5, metal: 0.4 });
const CLOTH = defineMaterial('lm.ds.cloth', { color: [0.055, 0.055, 0.06], rough: 0.9 });
const DECK = defineMaterial('lm.ds.deck', { color: [0.1, 0.1, 0.105], rough: 0.7 });
const VIOLET = defineMaterial('lm.ds.violet', { color: [0.6, 0.56, 0.68], rough: 0.4, emissive: [0.42, 0.16, 1], emit: 5, channel: Emit.Night, noSnow: true });
const FLOOD = defineMaterial('lm.ds.flood', { color: [0.85, 0.86, 0.86], rough: 0.2, emissive: [1, 0.95, 0.86], emit: 14, channel: Emit.Night, noSnow: true });
const DOWN = defineMaterial('lm.ds.downlight', { color: [0.8, 0.78, 0.72], rough: 0.3, emissive: [1, 0.84, 0.6], emit: 9, channel: Emit.Night, noSnow: true });
const FASCIA_W = ([[0.27, 0.06, 0.33], [0.4, 0.05, 0.27], [0.56, 0.045, 0.17], [0.7, 0.045, 0.1]] as const).map((c, i) => paint(`fascia.${i}`, [...c], 0.35)), PARK = lit('park', [0.02, 0.42, 0.16], 1.3), FLAG = [paint('flag.red', [0.78, 0.1, 0.09], 0.75), paint('flag.blue', [0.07, 0.13, 0.5], 0.75)];

// ---- the LED boards -----------------------------------------------------------------------------------------------------
/** Lit faces of the square's own boards, world coordinates; `n` is the way they look. */
interface Board { x: number; y: number; z: number; n: V2; w: number; h: number; list: number }
const unit = (x: number, z: number): V2 => { const l = Math.hypot(x, z); return [x / l, z / l]; };
const TOWER: Board[] = [
  { x: 322.45, y: 9.75, z: -968.35, n: [0, 1], w: 4.3, h: 6.2, list: 11 },
  { x: 324.75, y: 9.75, z: -971.55, n: unit(0.961, -0.276), w: 4.3, h: 6.2, list: 13 },
  { x: 320.0, y: 9.75, z: -971.55, n: unit(-0.957, -0.288), w: 4.3, h: 6.2, list: 17 },
];
const PYLONS: { x: number; z: number; top: number; board?: Board }[] = [
  { x: 323.9, z: -923.7, top: 18.4, board: { x: 323.9, y: 9.9, z: -926.75, n: [0, -1], w: 2.9, h: 4.4, list: 39 } },
  { x: 346, z: -925.4, top: 18.4, board: { x: 346, y: 9.9, z: -928.45, n: [0, -1], w: 2.9, h: 4.4, list: 29 } },
  { x: 397.2, z: -944.2, top: 16.6 },
];
/** Two landscape boards on round poles; they always show the same picture. */
const POLES: Board[] = [
  { x: 367.0, y: 8.15, z: -958.55, n: unit(-0.736, 0.677), w: 5.7, h: 2.95, list: 30 },
  { x: 368.55, y: 8.15, z: -931.6, n: unit(-0.888, -0.46), w: 5.7, h: 2.95, list: 30 },
];
const yawOf = (n: V2) => Math.atan2(-n[0], -n[1]);
const panel = (b: Board, ox = 0, oz = 0): ScreenPanel => ({ x: b.x - ox, y: b.y, z: b.z - oz, yaw: yawOf(b.n), w: b.w, h: b.h, list: b.list, bare: true });
/** The boards above for whoever wants to know what shines here. Their lit faces are part of the model: do not build them again. */
export const SCREEN_PANELS: ScreenPanel[] = [...TOWER, ...PYLONS.flatMap((p) => p.board ?? []), ...POLES].map((b) => panel(b));

/** Cabinet with a raised lip round the lit face. `flare` makes the top edge longer than the bottom one. */
function cabinet(g: Geo, hi: boolean, b: Board, deep: number, rim: number, flare = 0): void {
  const f = new Face([X(b.x), b.y, Z(b.z)], b.n[1], -b.n[0], 1), W = b.w / 2, H = b.h / 2, I = rect(-W, -H, W, H), O: V2[] = [[-W - rim, -H - rim], [W + rim, -H - rim], [W + rim + flare, H + rim], [-W - rim - flare, H + rim]];
  addScreen(g, panel(b, OX, OZ)); g.use(CASE); const lip = hi ? 0.035 : 0.12; band(g, f, O, I, lip); if (hi) reveal(g, f, I, lip, -0.004); boss(g, f, O, -deep, lip, [], false); sheet(g, f.back(-deep), O.map(([u, v]): V2 => [1 - u, v]));
}

// ---- ground ---------------------------------------------------------------------------------------------------------------
const PAVILION = S(ringRect(334.95, -980.6, 353.6, -973)), STAGE = ccw(S([368.6, -944.9, 368.6, -936.2, 371.4, -936.2, 371.4, -931.3, 391.3, -931.3, 392.2, -943.6, 383.4, -944.9]));

// ---- the long canopy ---------------------------------------------------------------------------------------------------------
const EDGE_S = S([327.4, -971.9, 348.6, -965.2, 369.9, -958.5, 383.4, -951.9, 396.9, -945.3]), EDGE_N = S([330.7, -981.4, 334.6, -981.4, 353.8, -972.6, 375.3, -961.75, 396.9, -950.9]);
const LS = pathLength(EDGE_S), LN = pathLength(EDGE_N), roofY = (t: number) => (t < 0.5 ? 6.15 : 6.15 - 1.1 * ((t - 0.5) / 0.5) ** 1.5);
const COLUMNS: { x: number; z: number; t: number }[] = Array.from({ length: 10 }, (_, i) => { const t = i ? (i + 0.42) / 10 : 0.013, /* the first stands right at the tip, west of the stair to the subway */ a = along(EDGE_S, LS * t), b = along(EDGE_N, LN * t); return { x: lerp(a.x, b.x, 0.21), z: lerp(a.z, b.z, 0.21), t }; });
const POSTS: V2[] = [[350.7, -967.2], [356.9, -964.8], [362.9, -962.6], [369, -960.4], [375.2, -958]].map(([x, z]) => [X(x!), Z(z!)]);
const RIBBON = S([348.7, -967.6, 353.9, -964.4, 359, -964, 362.8, -961.7, 365.6, -962.2, 370, -957.1, 376.5, -957.3]);
function canopy(g: Geo, hi: boolean): void {
  const n = hi ? 16 : 4, rows = Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n, a = along(EDGE_S, Math.min(LS * t, LS - 1e-3)), b = along(EDGE_N, Math.min(LN * t, LN - 1e-3)), y = roofY(t), k = lerp(1, 0.55, t), w = Math.hypot(b.x - a.x, b.z - a.z), P = (d: number, h: number): V3 => [lerp(a.x, b.x, d / w), h, lerp(a.z, b.z, d / w)];
    return { sb: P(0, y - 0.62 * k), bs: P(Math.min(1.7, w * 0.3), y - 1.05 * k), bn: P(w - Math.min(1.5, w * 0.28), y - 0.72 * k), nb: P(w, y + 0.45 - 0.4 * k), nt: P(w, y + 0.45), st: P(0, y) };
  });
  const len = (i: number) => (LS * i) / n;
  for (let i = 0; i < n; i++) {
    const p = rows[i]!, q = rows[i + 1]!, u0 = len(i), u1 = len(i + 1); g.use(ZINC); g.quad(p.sb, q.sb, q.st, p.st); g.quad(p.st, q.st, q.nt, p.nt); g.quad(q.nb, p.nb, p.nt, q.nt);
    g.use(SOFFIT); const uv = (w: number): [V2, V2, V2, V2] => [[0, u0], [0, u1], [w, u1], [w, u0]]; g.quad(p.bs, q.bs, q.sb, p.sb, uv(1.8)); g.quad(p.bn, q.bn, q.bs, p.bs, uv(5)); g.quad(q.bn, p.bn, p.nb, q.nb, uv(1.6));
  }
  g.use(ZINC); const a = rows[0]!, b = rows[n]!; g.quad(a.bn, a.bs, a.sb, a.nb); g.quad(a.nb, a.sb, a.st, a.nt); g.quad(b.bs, b.bn, b.nb, b.sb); g.quad(b.sb, b.nb, b.nt, b.st);
  if (hi) { // standing seams, a drip edge, downlights
    g.use(SEAM); for (let i = 1; i < 62; i++) { const t = i / 62, k = t * n, j = Math.min(n - 1, Math.floor(k)), f = k - j, p = rows[j]!, q = rows[j + 1]!, m = (u: V3, v: V3): V3 => [lerp(u[0], v[0], f), lerp(u[1], v[1], f) + 0.012, lerp(u[2], v[2], f)], s = m(p.st, q.st), e = m(p.nt, q.nt); g.quad([s[0] - 0.03, s[1], s[2]], [s[0] + 0.03, s[1], s[2]], [e[0] + 0.03, e[1], e[2]], [e[0] - 0.03, e[1], e[2]]); }
    for (let i = 0; i < n; i++) { const p = rows[i]!, q = rows[i + 1]!, o = (v: V3, d: number, h: number): V3 => [v[0] - d * 0.3, v[1] + h, v[2] + d]; g.quad(o(p.sb, 0.03, 0), o(q.sb, 0.03, 0), o(q.sb, 0.03, 0.09), o(p.sb, 0.03, 0.09)); g.quad(o(p.sb, 0.03, 0.09), o(q.sb, 0.03, 0.09), o(q.sb, 0, 0.09), o(p.sb, 0, 0.09)); g.quad(o(p.sb, 0, 0), o(q.sb, 0, 0), o(q.sb, 0.03, 0), o(p.sb, 0.03, 0)); }
    g.use(DOWN); for (let i = 0; i < n; i++) { const p = rows[i]!, q = rows[i + 1]!; for (const f of [0.25, 0.75]) { const m = v3mix(v3mix(p.bs, q.bs, f), v3mix(p.bn, q.bn, f), 0.42); g.disc([m[0], m[1] - 0.008, m[2]], [0, -1, 0], 0.12, 8); } }
  }
  g.use(CONC); for (const c of COLUMNS) g.cylinder([c.x, 0.15, c.z], [c.x, roofY(c.t) - 0.7, c.z], 0.46, 0.46, hi ? 20 : 6, false);
  COLUMNS.forEach((c, i) => sleeve(g, hi, c.x, c.z, 0.46, 0.66, 2.85, i + 1));
  // the light ribbon: three folded bands on grey posts
  g.use(POLE); for (const [x, z] of POSTS) g.cylinder([x, 5.2, z], [x, 10.4, z], 0.31, 0.31, hi ? 14 : 5, 'top');
  for (const y of [7.55, 8.35, 9.75]) {
    const d = y > 9 ? 0.42 : 0.4; g.use(WHITE); sweep(g, RIBBON, false, [[0.13, 0], [0.13, 0.46], [-0.13, 0.46], [-0.13, 0], [0.13, 0]], y, false);
    if (hi) { for (const e of [0, RIBBON.length - 2]) g.box(RIBBON[e]!, y + 0.23, RIBBON[e + 1]!, 0.27, 0.47, 0.27); g.use(VIOLET); for (const s of [0.137, -0.137]) sweep(g, RIBBON, false, s > 0 ? [[s, 0.05], [s, 0.13]] : [[s, 0.13], [s, 0.05]], y, false); g.use(POLE); for (const [x, z] of POSTS) g.cylinder([x, y + 0.03, z], [x, y + d, z], 0.36, 0.36, 12, true); }
  }
}
const v3mix = (a: V3, b: V3, t: number): V3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

// ---- media towers --------------------------------------------------------------------------------------------------------------
function cornerTower(g: Geo, hi: boolean): void {
  g.use(POLE); for (const [x, z, y] of [[320.9, -974.6, 14.6], [323.9, -974.4, 13], [322.4, -970.3, 13.6]] as const) { g.cylinder([X(x), 0.15, Z(z)], [X(x), y, Z(z)], 0.39, 0.39, hi ? 18 : 6, false); if (hi) g.cylinder([X(x), 0.15, Z(z)], [X(x), 0.32, Z(z)], 0.52, 0.5, 18, 'top'); }
  [[320.9, -974.6], [323.9, -974.4], [322.4, -970.3]].forEach(([x, z], i) => sleeve(g, hi, X(x!), Z(z!), 0.39, 0.6, 2.9, i + 3));
  for (const b of TOWER) cabinet(g, hi, b, 0.42, 0.14);
  // two long box girders that part over the plaza, tied by ribs
  const A0: V3 = [X(316.7), 13.7, Z(-964)], A1: V3 = [X(320.35), 15.9, Z(-977.6)], B0: V3 = [X(326.4), 14.3, Z(-965)], B1: V3 = [X(322.95), 13.1, Z(-978.4)]; g.use(GIRDER); beam(g, A0, A1, 0.55, 0.8); beam(g, B0, B1, 0.55, 0.8);
  for (const t of hi ? [0.22, 0.42, 0.62, 0.8, 0.96] : [0.3, 0.8]) beam(g, v3mix(A0, A1, t), v3mix(B0, B1, t), 0.34, 0.42, [0, 1, 0], false);
  if (hi) { g.use(VIOLET); for (const [p, q, s] of [[A0, A1, 1], [B0, B1, -1]] as const) { const o = (v: V3): V3 => [v[0] + s * 0.15, v[1] - 0.415, v[2]]; beam(g, o(v3mix(p, q, 0.03)), o(v3mix(p, q, 0.97)), 0.07, 0.03, [0, 1, 0], false); } g.use(L.frameDark); for (const y of [6.52, 12.98]) g.cap(ccw(S([320.3, -968.8, 324.6, -968.8, 325.0, -969.6, 323.9, -973.7, 320.9, -973.7, 319.8, -969.6])), y, y > 9); }
}
/** White mast that bends over the square and opens into a ladder of floodlights; the board hangs from two bracket arms. */
function pylon(g: Geo, hi: boolean, p: (typeof PYLONS)[number]): void {
  const x = X(p.x), z = Z(p.z), k = p.top / 18.4, lean = curve([[0, 0], [4.5 * k, -0.03], [8 * k, -0.35], [11 * k, -1.0], [13.5 * k, -1.85], [16 * k, -3.05], [18.4 * k, -4.5]]), P = (y: number, dx: number, dz: number): V3 => [x + dx, y, z + lean(y) + dz];
  const tube = (ys: number[], q: (y: number) => [number, number, number, number]) => { // x0, x1, z0 (north), z1
    for (let i = 0; i + 1 < ys.length; i++) { const a = ys[i]!, b = ys[i + 1]!, A = q(a), B = q(b); g.quad(P(a, A[0], A[3]), P(a, A[1], A[3]), P(b, B[1], B[3]), P(b, B[0], B[3])); g.quad(P(a, A[1], A[2]), P(a, A[0], A[2]), P(b, B[0], B[2]), P(b, B[1], B[2])); g.quad(P(a, A[1], A[3]), P(a, A[1], A[2]), P(b, B[1], B[2]), P(b, B[1], B[3])); g.quad(P(a, A[0], A[2]), P(a, A[0], A[3]), P(b, B[0], B[3]), P(b, B[0], B[2])); }
    const t = ys.at(-1)!, T = q(t); g.quad(P(t, T[0], T[3]), P(t, T[1], T[3]), P(t, T[1], T[2]), P(t, T[0], T[2]));
  };
  const top = 12.9 * k; g.use(WHITE); tube(hi ? [0.15, 1.6, 4.5 * k, 7 * k, 9.2 * k, 11 * k, top] : [0.15, 7 * k, top], (y) => { const t = y / top, a = lerp(0.33, 0.25, t), b = lerp(0.5, 0.3, t); return [-a, a, -b, b]; });
  if (hi) g.bevelBox(x, 0.62, z + 0.05, 1.05, 0.95, 1.5, 0.05);
  const ys = hi ? [11.6 * k, 13.2 * k, 14.9 * k, 16.6 * k, 18.4 * k] : [11.6 * k, 15 * k, 18.4 * k], deep = (y: number) => lerp(0.62, 0.2, (y - ys[0]!) / (p.top - ys[0]!));
  for (const s of [-1, 1]) tube(ys, (y) => [Math.min(s * 0.92, s * 1.0), Math.max(s * 0.92, s * 1.0), -deep(y), deep(y)]);
  const n = hi ? 8 : 2; for (let i = 0; i <= n; i++) { const y = lerp(ys[0]! + 0.15, p.top - 0.15, i / n); beam(g, P(y, -0.92, 0), P(y, 0.92, 0), 0.12, 0.12, [0, 1, 0], false); }
  if (hi) { for (const y of [11.75 * k, 12.6 * k]) beam(g, P(y, -0.95, 0), P(y, 0.95, 0), 0.3, 0.26, [0, 1, 0], false); for (let i = 0; i < 6; i++) { const y = p.top - 0.5 - Math.floor(i / 2) * 0.85, c = P(y, (i % 2 ? 1 : -1) * 0.46, -deep(y) - 0.12); g.use(L.frameDark); g.bevelBox(c[0], c[1], c[2], 0.5, 0.42, 0.22, 0.03); g.use(FLOOD); g.quad([c[0] + 0.2, c[1] - 0.17, c[2] - 0.115], [c[0] - 0.2, c[1] - 0.17, c[2] - 0.115], [c[0] - 0.2, c[1] + 0.17, c[2] - 0.115], [c[0] + 0.2, c[1] + 0.17, c[2] - 0.115]); } }
  const b = p.board; if (!b) return; cabinet(g, hi, b, 0.3, 0.1);
  for (const y of [8.35, 11.25]) { const q = P(y, 0, -0.2), e = Z(b.z) + 0.32; for (const s of [-1, 1]) { const r: V3 = [x + s * 1.3, y, e]; g.use(WHITE); beam(g, q, r, 0.16, 0.24, [0, 1, 0], false); if (hi) { g.use(VIOLET); beam(g, [q[0], y - 0.135, q[2]], [r[0], y - 0.135, r[2]], 0.09, 0.025, [0, 1, 0], false); } } g.use(WHITE); beam(g, [x - 1.35, y, e + 0.06], [x + 1.35, y, e + 0.06], 0.14, 0.2, [0, 1, 0]); }
}
function poleBoard(g: Geo, hi: boolean, b: Board): void {
  cabinet(g, hi, b, 0.5, 0.3, 0.22); const px = X(b.x) - b.n[0] * 0.95, pz = Z(b.z) - b.n[1] * 0.95; g.use(POLE); g.cylinder([px, 0.15, pz], [px, 8.9, pz], 0.4, 0.4, hi ? 18 : 6, 'top');
  if (hi) { g.cylinder([px, 0.15, pz], [px, 0.34, pz], 0.56, 0.54, 18, 'top'); for (const y of [7.4, 8.6]) beam(g, [px, y, pz], [X(b.x) - b.n[0] * 0.48, y, Z(b.z) - b.n[1] * 0.48], 0.6, 0.18, [0, 1, 0], false); }
}

// ---- stage -----------------------------------------------------------------------------------------------------------------------
function stage(g: Geo, hi: boolean): void {
  const H = 1.4, tx = (x: number) => X(x); g.use(CLOTH); g.extrude(STAGE, 0.15, H - 0.06, { top: false }); g.use(DECK); g.extrude(STAGE, H - 0.06, H, { top: true }); const zs = Z(-932.7), zn = Z(-945.1);
  // three cantilevered lighting trusses, each with a slanted black sail behind it
  const F = [[372.4, 8.5], [377.3, 6.95], [382.2, 5.6]] as const; g.use(RIG); beam(g, [tx(370.6), 4.35, zs], [tx(384.2), 4.0, zs], 0.5, 0.62);
  F.forEach(([wx, y], i) => {
    const x = tx(wx), d = 0.95; g.use(RIG); beam(g, [x, 4.3, zs], [x, y + 0.1, zs], 0.62, 0.62); beam(g, [x + 0.3, H, zs - 0.1], [x + (i ? 1.6 : 0.9), 4.3, zs], 0.4, 0.46); if (hi) g.bevelBox(x + 0.3, H + 0.1, zs - 0.1, 0.9, 0.2, 0.9, 0.03);
    const chord = (dx: number, dy: number, r: number) => beam(g, [x + dx, y + dy, zs + 0.3], [x + dx, y + dy, zn], r, r, [0, 1, 0]); chord(-0.4, 0, 0.13); chord(0.4, 0, 0.13); chord(-0.4, -d, 0.13); chord(0.4, -d, 0.13);
    if (hi) { const n = i ? 6 : 10; for (let k = 0; k < n; k++) { const a = lerp(zs, zn, k / n), b = lerp(zs, zn, (k + 1) / n), up = k % 2 === 0; beam(g, [x - 0.4, up ? y : y - d, a], [x - 0.4, up ? y - d : y, b], 0.075, 0.075, [0, 1, 0], false); if (!i) beam(g, [x + 0.4, up ? y : y - d, a], [x + 0.4, up ? y - d : y, b], 0.075, 0.075, [0, 1, 0], false); beam(g, [x - 0.4, y, b], [x + 0.4, y, b], 0.06, 0.06, [0, 1, 0], false); beam(g, [x - 0.4, y - d, b], [x + 0.4, y - d, b], 0.06, 0.06, [0, 1, 0], false); } }
    const a: V3 = [x + 0.5, y + 0.12, 0], b: V3 = [x + 4.55, y - 1.35, 0], P = (v: V3, z: number, h = 0): V3 => [v[0], v[1] + h, z]; g.use(CLOTH); const z0 = zn + 0.1, z1 = zs - 1.2; g.quad(P(a, z1, 0.05), P(b, z1, 0.05), P(b, z0, 0.05), P(a, z0, 0.05)); g.quad(P(a, z0), P(b, z0), P(b, z1), P(a, z1));
    if (hi) { g.quad(P(a, z0), P(a, z1), P(a, z1, 0.05), P(a, z0, 0.05)); g.quad(P(b, z1), P(b, z0), P(b, z0, 0.05), P(b, z1, 0.05)); g.quad(P(a, z1), P(b, z1), P(b, z1, 0.05), P(a, z1, 0.05)); g.quad(P(b, z0), P(a, z0), P(a, z0, 0.05), P(b, z0, 0.05)); g.use(RIG); for (let k = 0; k < 6; k++) { const z = lerp(z0 + 0.6, z1 - 0.6, k / 5); for (const o of [-0.17, 0.17]) beam(g, P(a, z + o, -0.1), P(b, z + o, -0.1), 0.05, 0.05, [0, 1, 0], false); for (let q = 0; q < 5; q++) { const c = v3mix(a, b, (q + 0.5) / 5); beam(g, P(c, z - 0.17, -0.1), P(c, z + 0.17, -0.1), 0.035, 0.035, [0, 1, 0], false); } }
      g.use(FLOOD); for (let k = 0; k < 7; k++) { const z = lerp(z0 + 0.8, z1 - 0.8, k / 6); g.use(L.frameDark); g.cylinder([x - 0.05, y - d - 0.08, z], [x + 0.14, y - d - 0.42, z], 0.11, 0.15, 8, false); if (k % 2) { g.use(FLOOD); g.disc([x + 0.135, y - d - 0.41, z], [0.49, -0.87, 0], 0.13, 8); } } }
  });
  // name on the front truss
  const f = Face.from(X(371.9), zn + 0.3, X(371.9), zs - 0.2); g.use(FASCIA_W[0]!); slab(g, f, 0.4, 7.52, f.len - 0.3, 8.5, 0, 0.06); if (hi) letters(g, f, 'black', 'sankofa square', f.len / 2, 7.84, 0.62, { center: true, d: 0.066, face: INK.white, tol: 0.012 });
  // banners on the loudspeaker towers
  [[369.2, -946.3], [369.3, -934.9]].forEach(([cx, cz], i) => { const x = X(cx!) - 0.93, z = Z(cz!), q = Face.from(x, z - 0.62, x, z + 0.62); g.use(FLAG[i]!); g.quad2(q.p(0, 2.1), q.p(1.24, 2.1), q.p(1.24, 5.7), q.p(0, 5.7)); if (hi) for (const [t, v] of [['sankofa', 4.95], ['square', 4.68]] as const) letters(g, q, 'black', t, 0.62, v, 0.2, { center: true, d: 0.006, face: INK.white, tol: 0.03 }); });
  if (!hi) return;
  // guard rails, steps, two loudspeaker towers
  rail(g, [[X(391), H, Z(-931.6)], [X(391.9), H, Z(-943.3)], [X(383.4), H, Z(-944.6)]], 1.05, { every: 1.6, r: 0.022, bars: 4, metal: GRATE }); rail(g, [[X(372), H, Z(-931.6)], [X(391), H, Z(-931.6)]], 1.05, { every: 1.6, r: 0.022, bars: 4, metal: GRATE });
  const st = Face.from(X(368.6), Z(-944.9), X(383.4), Z(-944.9)).back(); g.use(DECK); for (let i = 0; i < 6; i++) slab(g, st, 9.5, 0.15, 11.3, H - 0.2 * (i + 1), 0.3 * i, 0.3 * (i + 1));
  for (const [cx, cz] of [[369.2, -946.3], [369.3, -934.9]] as const) { const x = X(cx), z = Z(cz); g.use(DECK); for (const [a, b] of [[-0.75, -0.75], [0.75, -0.75], [0.75, 0.75], [-0.75, 0.75]] as const) { for (const [p, q] of [[-0.13, -0.13], [0.13, -0.13], [0.13, 0.13], [-0.13, 0.13]] as const) beam(g, [x + a + p, 0.15, z + b + q], [x + a + p, 6.1, z + b + q], 0.045, 0.045, [1, 0, 0], false); for (let k = 0; k < 6; k++) { const y0 = 0.3 + k * 0.96, e = k % 2 ? 1 : -1; g.quad2([x + a - 0.13, y0, z + b - 0.13 * e - 0.016], [x + a - 0.13, y0, z + b - 0.13 * e + 0.016], [x + a - 0.13, y0 + 0.94, z + b + 0.13 * e + 0.016], [x + a - 0.13, y0 + 0.94, z + b + 0.13 * e - 0.016]); g.quad2([x + a - 0.13 * e - 0.016, y0, z + b + 0.13], [x + a - 0.13 * e + 0.016, y0, z + b + 0.13], [x + a + 0.13 * e + 0.016, y0 + 0.94, z + b + 0.13], [x + a + 0.13 * e - 0.016, y0 + 0.94, z + b + 0.13]); } } for (const y of [6.1, 5.75]) { beam(g, [x - 0.9, y, z - 0.75], [x + 0.9, y, z - 0.75], 0.24, 0.05); beam(g, [x - 0.9, y, z + 0.75], [x + 0.9, y, z + 0.75], 0.24, 0.05); beam(g, [x - 0.75, y, z - 0.9], [x - 0.75, y, z + 0.9], 0.24, 0.05); beam(g, [x + 0.75, y, z - 0.9], [x + 0.75, y, z + 0.9], 0.24, 0.05); } g.use(CLOTH); for (let k = 0; k < 5; k++) g.bevelBox(x + k * 0.05, 5.3 - k * 0.56, z, 0.72, 0.53, 1.02, 0.03); }
}

// ---- pavilions ---------------------------------------------------------------------------------------------------------------------
/** Dark granite piers and rails, one storey, in front of the glass that the facade shader draws with the rooms behind it. */
function piers(g: Geo, hi: boolean, f: Face, h: number, bay: number): void {
  g.use(L.graniteDark); slab(g, f, -0.05, 0.15, f.len + 0.05, 0.55, 0, 0.05, 'b'); slab(g, f, -0.05, h - 0.4, f.len + 0.05, h, 0, 0.05, 't'); const n = Math.max(1, Math.round(f.len / bay)); if (!hi) return;
  for (let i = 0; i <= n; i++) { const u = (f.len * i) / n; g.use(L.graniteDark); slab(g, f, Math.max(-0.09, u - 0.16), 0.5, Math.min(f.len + 0.09, u + 0.16), h - 0.35, 0, 0.09, 'tb'); if (i < n) { g.use(L.frameDark); for (const k of [1 / 3, 2 / 3]) { const c = u + (f.len / n) * k; slab(g, f, c - 0.025, 0.5, c + 0.025, h - 0.35, 0, 0.04, 'tb'); } } }
}
const PARKING = ringRect(X(367), Z(-931), X(372.4), Z(-925.4)), PARK_H = 3.05;
function pavilions(g: Geo, hi: boolean): void {
  const h = 4.3; Face.ring(PAVILION).forEach((f) => piers(g, hi, f, h, 3.4)); g.use(ZINC); g.cap(PAVILION, h - 0.1); sweep(g, PAVILION, true, [[0, h - 0.02], [0.12, h], [0.12, h + 0.18], [-0.2, h + 0.18], [-0.2, h - 0.1]]);
  if (hi) { const w = Face.ring(PAVILION)[1]!; doors(g, w, 11.4, 14.8, 2.45, 4, { frame: L.frameDark, glass: GL.lobby, pull: GRATE, d: 0.12, lite: true }); transitBand(g, w, 11.4, 2.78, 0.6, 0.16); }
  // police and parking pavilion: glass box under a deep flat roof that runs from violet to red
  const [x0, z0, x1, z1] = [X(366.1), Z(-931.9), X(373.1), Z(-924.7)], H = PARK_H; Face.ring(PARKING).forEach((f) => { g.use(L.graniteDark); slab(g, f, -0.04, 0.15, f.len + 0.04, 0.95, 0, 0.04, 'b'); if (!hi) return; g.use(L.frameDark); const n = 4; for (let i = 0; i <= n; i++) { const u = (f.len * i) / n; slab(g, f, Math.max(-0.05, u - 0.035), 0.95, Math.min(f.len + 0.05, u + 0.035), H, 0, 0.05, 'tb'); } });
  g.use(ZINC); const r = ringRect(x0, z0, x1, z1), f = Face.ring(r); g.cap(r, H, false); g.cap(r, H + 0.62); g.use(L.alu); g.extrude(r, H, H + 0.05, { top: false }); f.forEach((q, k) => { for (let i = 0; i < 4; i++) { g.use(FASCIA_W[k === 0 ? i : k === 1 ? 3 : k === 2 ? 3 - i : 0]!); g.quad(q.p((q.len * i) / 4, H + 0.05), q.p((q.len * (i + 1)) / 4, H + 0.05), q.p((q.len * (i + 1)) / 4, H + 0.62), q.p((q.len * i) / 4, H + 0.62)); } });
  const px = x0 + 0.9, pz = Z(-929.4), P = [Face.from(px - 0.06, pz - 0.7, px - 0.06, pz + 0.7), Face.from(px + 0.06, pz + 0.7, px + 0.06, pz - 0.7)]; g.use(L.frameDark); g.box(px, H + 0.8, pz, 0.07, 0.4, 0.07, 'yY'); // the round green sign of the car park below
  for (const q of P) { g.use(PARK); boss(g, q, circle(0.7, H + 1.62, 0.68, hi ? 28 : 8), -0.06, 0); if (!hi) continue; g.use(INK.white); band(g, q, circle(0.7, H + 1.62, 0.62, 28), circle(0.7, H + 1.62, 0.58, 28), 0.005); band(g, q, circle(0.7, H + 1.62, 0.43, 24), circle(0.7, H + 1.62, 0.4, 24), 0.005); letters(g, q, 'black', 'P', 0.7, H + 1.41, 0.42, { center: true, d: 0.006, face: INK.white, tol: 0.02 }); }
  if (hi) { for (const k of [0, 1, 3]) letters(g, f[k]!, 'black', 'Safety & Security', f[k]!.len / 2, H + 0.2, 0.33, { center: true, d: 0.004, face: INK.white, tol: 0.02 }); g.use(DOWN); for (const [x, z] of [[x0 + 0.45, z0 + 1.6], [x0 + 0.45, z0 + 5.4], [x0 + 3.5, z0 + 0.45], [x1 - 0.35, z0 + 3.4]] as const) g.disc([x, H - 0.006, z], [0, -1, 0], 0.09, 8); }
}

function build(hi: boolean): Geo {
  const g = new Geo();
  canopy(g, hi); cornerTower(g, hi); for (const p of PYLONS) pylon(g, hi, p); for (const b of POLES) poleBoard(g, hi, b); stage(g, hi); pavilions(g, hi); things(g, hi);
  return clean(g);
}

const round = (x: number, z: number, r: number) => shift(ringCircle(x, z, r, 8), OX, OZ);
export const dundasSquare: LandmarkDef = {
  id: 'dundas-square', digs: true, name: 'Yonge–Dundas Square', x: OX, z: OZ, yaw: 0,
  blurb: 'Toronto\'s crossroads of light: a granite plaza with a long zinc canopy and LED boards on every side. Opened in 2002, it has been called Sankofa Square since 2025.',
  clear: [ccw([312, -983, 312, -914.6, 399, -914.6, 399.4, -950, 354, -983.2])],
  view: lookFrom(325.5, -933, 366, -961),
  build() {
    const warm: [number, number, number] = [1, 0.84, 0.62], lights: PropLight[] = COLUMNS.filter((_, i) => i % 2 === 0).map((c) => ({ pos: [c.x + 1.5, roofY(c.t) - 1.1, c.z - 1.4] as V3, color: warm, intensity: 13, range: 13, dir: [0, -1, 0] as V3, cone: 1.25 }));
    for (const p of PYLONS) lights.push({ pos: [X(p.x), p.top - 1, Z(p.z) - 4.4], color: [1, 0.95, 0.86], intensity: 260, range: 40, dir: [0.05, -0.86, -0.5], cone: 0.95 });
    lights.push({ pos: [X(374), 6.9, Z(-939)], color: [0.62, 0.35, 1], intensity: 26, range: 14, dir: [0.25, -0.97, 0], cone: 1.1 }, { pos: [X(322.4), 6.2, Z(-971)], color: [0.6, 0.35, 1], intensity: 10, range: 11, dir: [0, -1, 0], cone: 1.3 }, { pos: [X(366.8), 2.9, Z(-928.3)], color: warm, intensity: 9, range: 9, dir: [-0.3, -0.95, 0], cone: 1.3 });
    const solid = [...COLUMNS.map((c) => round(c.x, c.z, 0.5)), ...[[320.9, -974.6], [323.9, -974.4], [322.4, -970.3]].map(([x, z]) => round(X(x!), Z(z!), 0.45)), ...PYLONS.map((p) => round(X(p.x), Z(p.z), 0.7)), ...POLES.map((b) => round(X(b.x) - b.n[0] * 0.95, Z(b.z) - b.n[1] * 0.95, 0.48)), ...THINGS_SOLID,
      shift(PAVILION, OX, OZ), shift(PARKING, OX, OZ), shift(STAGE, OX, OZ), shift(ringRect(X(368.3), Z(-947.2), X(370.1), Z(-945.4)), OX, OZ)];
    lights.push({ pos: [X((STAIR.x0 + STAIR.x1) / 2), -0.8, Z(STAIR.zN) - 0.9], color: [1, 0.88, 0.62], intensity: 7, range: 8, dir: [0, -0.75, 0.6], cone: 1.35 });
    // the glass of both pavilions, with rooms behind it
    const glass = { wall: [40, 40, 42] as [number, number, number], glass: [58, 68, 72] as [number, number, number], trim: [46, 47, 50] as [number, number, number], bayW: 1.7, tier: 1 as const, use: 3, skin: PANES };
    const buildings = [rec(shift(PAVILION, OX, OZ), 0.52, 4.1, FacadeStyle.GlassCurtain, { ...glass, floorH: 3.55, seed: 61 }), rec(shift(PARKING, OX, OZ), 0.9, PARK_H, FacadeStyle.GlassCurtain, { ...glass, floorH: 2.15, bayW: 1.35, seed: 62 })];
    return { geo: build(true), far: build(false), lights, solid, loose: FIXED, buildings, pits: [STAIR_PIT] };
  },
};
