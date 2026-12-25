/**
 * Queen Street end of the Eaton Centre: 2 Queen Street West, Philip Jamieson's clothing store of 1895 with its round corner, restored in 2024 under three
 * storeys of glass; the way into the mall under the end of the galleria; and the bridge of 2017 across Queen Street, whose rings turn as they go while the
 * glass of the mall's side gives way to the bronze of the old department store.
 */
import { Geo, type V2, type V3 } from '../../core/geo.ts';
import { defineMaterial, Emit } from '../../core/materials.ts';
import type { RGB } from '../../shared/city-types.ts';
import { FacadeStyle, PANES, rec, type BuildingRec } from './facade.ts';
import { D2R, Face, arch, archivolt, beam, clean, doors, lerp, lookFrom, rail, rect, sheet, slab, sweep } from './kit.ts';
import { GL, L, M } from './mats.ts';
import { modillions } from './masonry.ts';
import { DEEP, front, type Opening } from './openings.ts';
import { CASE, INK, fit, name } from './signage.ts';
import type { LandmarkDef, PropLight } from './types.ts';
import { Q } from './yonge-plan.ts';

const OX = 272, OZ = -556, W = (r: readonly number[]): number[] => r.map((v, i) => (i % 2 ? v - OZ : v - OX)), face = (ax: number, az: number, bx: number, bz: number): Face => Face.from(ax - OX, az - OZ, bx - OX, bz - OZ), P = (x: number, y: number, z: number): V3 => [x - OX, y, z - OZ];
const CREAM = defineMaterial('lm.qc.cream', { color: [0.79, 0.725, 0.585], rough: 0.88, tex: 'limestone' }), TERRA = defineMaterial('lm.qc.terra', { color: [0.85, 0.795, 0.665], rough: 0.78, tex: 'limestone' }), PLAIN = defineMaterial('lm.qc.party', { color: [0.6, 0.5, 0.38], rough: 0.92, tex: 'brick_buff' }), SEDUM = ([[0.4, 0.44, 0.28], [0.46, 0.41, 0.28], [0.36, 0.41, 0.23]] as const).map((c, i) => defineMaterial(`lm.qc.sedum${i}`, { color: [...c], rough: 0.95, tex: 'grass' })), GRAVEL = defineMaterial('lm.qc.gravel', { color: [0.6, 0.585, 0.55], rough: 0.95, tex: 'roof_gravel' });
const BRONZE = defineMaterial('lm.qc.bronze', { color: [0.43, 0.3, 0.19], rough: 0.36, metal: 0.88 }), RIB = defineMaterial('lm.qc.rib', { color: [0.12, 0.1, 0.09], rough: 0.42, metal: 0.6 }), FRIT = defineMaterial('lm.qc.frit', { color: [0.42, 0.5, 0.54], rough: 0.09, glass: true, noSnow: true, emissive: [0.95, 0.97, 1], emit: 0.95, channel: Emit.Interior });

// ---- 2 Queen Street West -----------------------------------------------------------------------------------------------------------------------------
const C = { x: 291.5, z: -550.9, r: 5 } as const, EAVE = 22.1;
/** Point of the round corner, `deg` from south to east. */
const bend = (deg: number, r: number = C.r): V2 => [C.x + Math.sin(deg * D2R) * r, C.z + Math.cos(deg * D2R) * r];
/** Outline of the upper floors along Queen Street, round the corner and up Yonge Street; three of its short sides hold the corner windows. */
const TURN = [0, 6, 24, 36, 54, 66, 84, 90], line = (hi: boolean, d = 0): number[] => [271.8, C.z + C.r + d, ...(hi ? TURN : [0, 45, 90]).flatMap((a) => bend(a, C.r + d)), C.x + C.r + d, Q.corner];
/** Windows of one bay, w wide, about u: a tall one under a round arch through two floors, three small ones over it. */
const bay = (u: number, half: number, seg: number): Opening[] => [{ loop: arch(u - half, 6.7, u + half, 12.7, half, seg), n: 3, rows: [9.75, 10.65, 12.7] }, ...[-1, 0, 1].map((k): Opening => ({ loop: arch(u + k * 1.42 - 0.56, 16.3, u + k * 1.42 + 0.56, 18.45, 0.56, Math.max(3, seg - 4)), n: 1, rows: [17.4] }))];
function store(g: Geo, hi: boolean): void {
  const south = face(271.8, C.z + C.r, C.x, C.z + C.r), east = face(C.x + C.r, C.z, C.x + C.r, Q.corner), seg = hi ? 12 : 5;
  for (const f of [south, east]) {
    const w = f.len / 4, at = [0.5, 1.5, 2.5, 3.5].map((k) => k * w), half = w / 2 - 0.52; front(g, hi, f, 0, 5.6, f.len, 19.75, CREAM, at.flatMap((u) => bay(u, half, seg)), -1, L.bronze); if (!hi) continue;
    for (const u of at) { g.use(TERRA); archivolt(g, f, u, 12.7, half, 0.34, 0.1, 14, 12.7, true); slab(g, f, u - 0.2, 14.62, u + 0.2, 15.3, 0, 0.2, 'b'); g.use(L.bronze); slab(g, f, u - half + 0.06, 9.78, u + half - 0.06, 10.62, -DEEP, 0.06 - DEEP, 'lr'); g.use(TERRA); slab(g, f, u - 2.12, 16.05, u + 2.12, 16.3, 0, 0.16); for (const k of [-1, 0, 1]) archivolt(g, f, u + k * 1.42, 18.45, 0.56, 0.15, 0.06, 8, 18.45, true); for (const k of [-1.5, -0.5, 0.5, 1.5]) slab(g, f, u + k * 1.42 - 0.11, 16.3, u + k * 1.42 + 0.11, 18.45, 0, 0.09, 'b'); }
    for (let i = 0; i <= 4; i++) { const u = i * w, a = Math.max(0, u - 0.46), b = Math.min(f.len, u + 0.46); g.use(CREAM); slab(g, f, a, 6.25, b, 12.45, 0, 0.12, 'b'); slab(g, f, a, 15.95, b, 19.4, 0, 0.12, 'b'); g.use(TERRA); slab(g, f, a - 0.05, 12.4, b + 0.05, 12.74, 0, 0.22); slab(g, f, a - 0.05, 19.1, b + 0.05, 19.42, 0, 0.2); }
  }
  // the round corner: windows in the flat pieces, narrow piers between them
  const pts = (hi ? TURN : [0, 45, 90]).map((a) => bend(a)); for (let i = 0; i + 1 < pts.length; i++) { const a = pts[i]!, b = pts[i + 1]!, f = face(a[0], a[1], b[0], b[1]), m = f.len / 2, glazed = hi ? i % 2 === 1 : true, s = hi ? 0.59 : 1.2; front(g, hi, f, 0, 5.6, f.len, 19.75, CREAM, glazed ? [{ loop: rect(m - s, 6.7, m + s, 9.75), n: 2, rows: [8.9] }, { loop: arch(m - s, 10.65, m + s, 13.6, s, seg - 2), n: 2, rows: [12.7] }, { loop: arch(m - s, 16.3, m + s, 18.45, 0.56, seg - 2), n: 2, rows: [17.4] }] : [], -1, L.bronze); if (!hi || !glazed) continue; g.use(TERRA); archivolt(g, f, m, 13.6, s, 0.17, 0.08, 10, 10.65, true); slab(g, f, m - s - 0.1, 9.95, m + s + 0.1, 10.45, 0, 0.07); }
  // courses and the bracketed cornice
  const path = W(line(hi)); g.use(TERRA); sweep(g, path, false, [[0, 5.4], [0.2, 5.46], [0.28, 5.62], [0.28, 6.02], [0.12, 6.2], [0, 6.25]], 0, true); sweep(g, path, false, [[0, 15.3], [0.14, 15.38], [0.24, 15.62], [0.24, 15.82], [0, 15.95]], 0, true); sweep(g, path, false, [[0, 19.6], [0.13, 19.66], [0.13, 20.14], [0.3, 20.3], [0.3, 20.74], [0.92, 20.86], [1.02, 21.2], [1.02, 21.3], [0.1, 21.42], [0.1, EAVE], [-0.36, EAVE], [-0.36, 21]], 0, true); if (hi) modillions(g, path, false, 0, 0.3, 0.84, 0, 0.17, 0.62); if (hi) for (const f of [south, east]) for (let u = 0.34; u < f.len; u += 0.62) slab(g, f, u - 0.09, 20.36, u + 0.09, 20.8, 0.3, 0.86, 't');
  // plain walls to the neighbours
  g.use(PLAIN); const north = face(296.5, Q.corner - 0.012, 288, Q.corner - 0.012), west = face(271.788, Q.corner, 271.788, C.z + C.r); g.quad(north.p(0, 5.2), north.p(8.5, 5.2), north.p(8.5, EAVE - 1.1), north.p(0, EAVE - 1.1)); g.quad(west.p(0, 5.2), west.p(west.len, 5.2), west.p(west.len, EAVE - 1.1), west.p(0, EAVE - 1.1));
  name(g, hi, south, 'roman', '2 QUEEN WEST', south.len - 3.1, 5.6, 0.36, L.bronze, { d: 0.28, depth: 0.04, center: true });
}
/** Three storeys of glass set back over the old walls, with their terraces. */
function glassTop(g: Geo, hi: boolean): void {
  g.use(M.concrete); g.cap(W([272, -571.6, 272, -546.4, 291.5, -546.4, ...bend(30, 4.5), ...bend(60, 4.5), 296, -550.9, 296, -571.6]), 21.9); g.use(L.panelWhite); const edge = (r: number[], y: number): void => { sweep(g, W(r), false, [[0, y - 0.35], [0.1, y - 0.35], [0.1, y + 0.12], [-0.3, y + 0.12]], 0, true); }; edge([272, -547.4, 291.4, -547.4, ...bend(45, 3.6), 295.1, -550.9, 295.1, -588.9, 272, -588.9], 29.07); edge([274, -550.4, 291.8, -550.4, 291.8, -588.2, 274, -588.2, 274, -550.4], 33.78);
  const top = (r: number[], y: number): void => { g.cap(W(r), y); };
  if (!hi) { g.use(SEDUM[0]!); top([274.6, -587.6, 274.6, -551, 291.2, -551, 291.2, -587.6], 33.93); return; }
  // planted mats in drifts of three kinds, a strip of gravel all round them
  g.use(GRAVEL); top([274.6, -587.6, 274.6, -551, 291.2, -551, 291.2, -587.6], 33.93); const drift = (k: number): number[][] => Array.from({ length: 9 }, (_, i) => [275.2 + i * 1.925, -587 + k * 5.0571 + (k > 0 && k < 7 ? Math.sin(i * 0.9 + k * 2.3) * 0.9 + Math.sin(i * 2.1 + k) * 0.4 : 0)]); for (let k = 0; k < 7; k++) { g.use(SEDUM[(k * 2) % 3]!); top([...drift(k + 1), ...drift(k).reverse()].flat(), 33.99); } g.use(L.panelGrey); g.box(280 - OX, 34.7, -578 - OZ, 5, 1.6, 7, 'y'); rail(g, [P(272.4, 29.2, -547.8), P(291.3, 29.2, -547.8), P(294.7, 29.2, -551.1), P(294.7, 29.2, -588.4)], 1.1, { every: 2.4, r: 0.02, bars: 0, glass: GL.rail, metal: L.alu });
}

// ---- the way in, and the bridge ----------------------------------------------------------------------------------------------------------------------
function entrance(g: Geo, hi: boolean): void {
  const door = face(237.9, -550.3, 249.2, -557.3), sign = face(237.9, -550.3, 249.8, -549.9), east = face(249.8, -549.9, 271.8, -550.1), tower = face(211.3, -551.1, 237.9, -550.3);
  // roof over the recess, name on its edge, one post at the pavement
  g.use(L.panelWhite); slab(g, sign, 0, 4.4, sign.len, 5.78, -0.25, 0.22); for (const [y, a, b] of [[5.1, [249.2, -557.3], [249.8, -549.9]], [5.78, [249.8, -549.9], [249.2, -557.3]]] as const) g.face3(P(237.9, y, -550.3), P(a[0], y, a[1]), P(b[0], y, b[1])); g.use(CASE); slab(g, sign, 0.3, 4.52, sign.len - 0.3, 5.66, 0.22, 0.3); fit(g, hi, sign, 'sans', 'CF Toronto Eaton Centre', 0.8, sign.len - 0.8, 4.78, 0.72, INK.white, { d: 0.3, depth: 0.06 }); g.use(L.steelWhite); g.cylinder(sign.p(6.4, 0.15, -0.1), sign.p(6.4, 4.4, -0.1), 0.24, 0.24, hi ? 16 : 6, false);
  if (hi) { doors(g, door, 1.6, 11.7, 2.6, 8, { frame: L.alu, glass: GL.lobby, pull: L.alu, d: 0.06, rail: 0.08, lite: true }); g.use(L.panelWhite); slab(g, door, 1.4, 2.6, 11.9, 2.95, 0.02, 0.2); g.use(GL.clear); sheet(g, door, rect(1.4, 2.95, 11.9, 5.08), [], 0.05); g.use(L.steelWhite); for (let i = 0; i <= 6; i++) { const u = lerp(1.4, 11.9, i / 6); slab(g, door, u - 0.04, 2.95, u + 0.04, 5.08, 0.05, 0.14, 'tb'); } }
  // glass front between the recess and the corner house: white frame and fins, the panes are a record
  g.use(L.panelWhite); const d = 0.36; slab(g, east, 0, 5, 0.5, 16.7, -0.3, 0.75); slab(g, east, east.len - 0.5, 5, east.len, 16.7, -0.3, 0.75); slab(g, east, 0.5, 15.9, east.len - 0.5, 16.7, -0.3, 0.75, 'lr'); slab(g, east, 0.5, 5, east.len - 0.5, 5.6, 0, 0.75, 'lr'); if (hi) { g.use(L.steelWhite); for (let i = 1; i < 12; i++) { const u = lerp(0.5, east.len - 0.5, i / 12); slab(g, east, u - 0.04, 5.6, u + 0.04, 15.9, d, 0.66, 'tb'); } } name(g, hi, east, 'sans', 'CF', 3.2, 13.1, 1.7, CASE, { d: 0.68, depth: 0.08, center: true });
  if (hi) { doors(g, east, 14.4, 19.2, 2.6, 4, { frame: L.alu, glass: GL.lobby, pull: L.alu, d: 0.06, rail: 0.08, lite: true }); g.use(L.panelWhite); slab(g, east, 14.2, 2.6, 19.4, 3, 0.02, 0.22); }
  // lobby of the office tower west of the bridge
  g.use(L.graniteDark); slab(g, tower, 7.4, 0.1, 8.3, 4.9, 0, 0.32); slab(g, tower, 17.7, 0.1, 18.6, 4.9, 0, 0.32); slab(g, tower, 8.3, 3.5, 17.7, 4.9, 0, 0.32, 'lr'); fit(g, hi, tower, 'sans', '20 QUEEN STREET WEST', 9, 17, 4, 0.42, L.letterWhite, { d: 0.32, depth: 0.04 }); if (hi) doors(g, tower, 9, 17, 2.7, 6, { frame: L.frameDark, glass: GL.lobby, pull: L.alu, d: 0.05, rail: 0.08 });
}
/** Rings of eight sides, each turned a little against the last; between them panels of glass that narrow to the south and panels of bronze that widen. */
function bridge(g: Geo, hi: boolean): void {
  const N = hi ? 26 : 6, A: V3 = P(239.8, 8.06, -552.9), B: V3 = P(239.5, 8.06, -524.75), R: V2 = [2.75, 2.18], turn = (t: number): number => Math.PI / 8 + (Math.PI / 2) * t, at = (t: number, a: number, k = 1): V3 => [lerp(A[0], B[0], t) + Math.cos(a) * R[0] * k, A[1] + Math.sin(a) * R[1] * k, lerp(A[2], B[2], t)], E = Math.PI / 4;
  /** Point s of the way along side j of the ring at t. */
  const on = (t: number, j: number, s: number, k = 1): V3 => { const a = at(t, turn(t) + j * E, k), b = at(t, turn(t) + (j + 1) * E, k); return [lerp(a[0], b[0], s), lerp(a[1], b[1], s), lerp(a[2], b[2], s)]; }, share = (t: number, j: number): number => Math.min(1, Math.max(0, t * 1.5 - 0.52 + 0.14 * Math.sin(j * 2.4)));
  for (let i = 0; i < N; i++) for (let j = 0; j < 8; j++) {
    const t0 = i / N, t1 = (i + 1) / N, low = Math.sin(turn((t0 + t1) / 2) + (j + 0.5) * E) < -0.6, s0 = low ? 1 : share(t0, j), s1 = low ? 1 : share(t1, j), piece = (a0: number, b0: number, a1: number, b1: number): void => { if (b0 - a0 < 1e-3 && b1 - a1 < 1e-3) return; const p = on(t0, j, a0), q = on(t0, j, b0), r = on(t1, j, b1), s = on(t1, j, a1); g.face3(p, r, s); g.face3(p, q, r); };
    g.use(BRONZE); piece(0, s0, 0, s1); g.use(FRIT); piece(s0, 1, s1, 1);
  }
  g.use(RIB); for (let i = 0; i <= N; i++) for (let j = 0; j < 8; j++) { const t = i / N, a = on(t, j, 0, 1.012), b = on(t, j, 1, 1.012), m = turn(t) + (j + 0.5) * E; beam(g, a, b, hi ? 0.11 : 0.2, 0.17, [Math.cos(m), Math.sin(m), 0], false); }
  // collars where it meets the two houses
  for (const [t, mat] of [[0.012, L.steelWhite], [0.988, BRONZE]] as const) { g.use(mat); for (let j = 0; j < 8; j++) { const m = Math.PI / 8 + (j + 0.5) * E, a = at(t, Math.PI / 8 + j * E, 1.07), b = at(t, Math.PI / 8 + (j + 1) * E, 1.07); beam(g, a, b, 0.7, 0.34, [Math.cos(m), Math.sin(m), 0], true); } }
}

function records(): BuildingRec[] {
  const o = { use: 3, tier: 1 as const, wall: [206, 190, 156] as RGB, glass: [72, 86, 90] as RGB, trim: [70, 54, 40] as RGB }, top = { ...o, use: 0, wall: [196, 200, 200] as RGB, glass: [104, 128, 138] as RGB, trim: [206, 208, 206] as RGB, floorH: 3.53, bayW: 1.52, skin: { mull: 'thin', gloss: 5, spandrel: 0.2 } as const }, i = C.r - DEEP;
  return [
    rec([271.9, Q.corner, 271.9, C.z + i, 291.5, C.z + i, ...bend(30, i - 0.06), ...bend(60, i - 0.06), 291.5 + i, C.z, 291.5 + i, Q.corner], 5.6, 20, FacadeStyle.GlassCurtain, { ...o, floorH: 4.8, bayW: 4.9, tier: 2, seed: 131, skin: PANES, name: '2 Queen Street West' }), rec([272, -571.5, 272, -546.5, 291.4, -546.5, ...bend(45, 4.3), 295.9, -551, 295.9, -571.5], 20, 21.85, FacadeStyle.Blank, { ...o, tier: 2, seed: 132 }),
    rec([272, -588.9, 272, -547.4, 291.4, -547.4, ...bend(30, 3.58), ...bend(60, 3.58), 295.1, -551, 295.1, -588.9], 21.9, 29.07, FacadeStyle.GlassCurtain, { ...top, tier: 2, seed: 133 }), rec([272, -588.9, 272, Q.corner, 295.1, Q.corner, 295.1, -588.9], 11.1, 21.9, FacadeStyle.GlassCurtain, { ...top, tier: 2, seed: 134 }), rec([274, -588.2, 274, -550.4, 291.8, -550.4, 291.8, -588.2], 29.07, 33.78, FacadeStyle.GlassCurtain, { ...top, floorH: 4.7, tier: 2, seed: 135 }),
    rec([249.8, -550, 249.8, -549.55, 271.7, -549.75, 271.7, -550.2], 5.4, 16.2, FacadeStyle.GlassCurtain, { ...top, use: 3, floorH: 3.6, bayW: 1.75, tier: 2, seed: 136 }),
  ];
}
function build() {
  const hi = new Geo(), lo = new Geo(); for (const [g, h] of [[hi, true], [lo, false]] as const) for (const part of [store, glassTop, entrance, bridge]) part(g, h);
  const down = (x: number, y: number, z: number, intensity: number, range: number, color: V3 = [1, 0.9, 0.76]): PropLight => ({ pos: P(x, y, z), color, intensity, range, dir: [0, -1, 0], cone: 1.4 });
  return { geo: clean(hi), far: clean(lo), buildings: records(), solid: [W([243.9, -550.5, 243.9, -549.8, 244.6, -549.8, 244.6, -550.5])], lights: [down(245, 4.9, -552.8, 26, 12), down(239.7, 5.7, -537, 20, 12, [1, 0.93, 0.84]), down(224, 3.4, -549.2, 12, 8), { pos: P(299, 6.4, -546.6), color: [1, 0.88, 0.68] as V3, intensity: 22, range: 17, dir: [-0.5, 0.75, -0.3] as V3, cone: 1.2 }] };
}
export const queenCorner: LandmarkDef = {
  id: 'queen-corner', name: '2 Queen Street West and the Queen Street bridge', blurb: 'Philip Jamieson’s clothing store of 1895 with its round corner under three storeys of new glass, and the twisting glass and bronze bridge of 2017 across Queen Street.',
  x: OX, z: OZ, yaw: 0, clear: [], view: lookFrom(309, -527, 284, -553), build,
};
