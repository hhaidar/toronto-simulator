/**
 * South side of the square along Dundas Square street: the white terracotta store at 279 Yonge Street with the long wall of lamps that runs round
 * its roof, the narrow HNR Building with its green metal bays, the buff brick Hermant Building. Ground floors with their shops: square-plan.ts.
 */
import { Geo } from '../../core/geo.ts';
import { defineMaterial } from '../../core/materials.ts';
import type { ScreenPanel } from '../../world/screens.ts';
import { D2R, Face, beam, clean, lookFrom, rect, reveal, sheet, shift, slab, sweep } from './kit.ts';
import { FacadeStyle, PANES, rec } from './facade.ts';
import { GL, L, M } from './mats.ts';
import { INK, PathSheet, fit, ledWall, paint, wrapPanels } from './signage.ts';
import type { LandmarkDef } from './types.ts';

const OX = 345, OZ = -905, W = (r: readonly number[]): number[] => shift([...r], -OX, -OZ), face = (ax: number, az: number, bx: number, bz: number): Face => Face.from(ax - OX, az - OZ, bx - OX, bz - OZ);
const TERRA = defineMaterial('lm.ss.terracotta', { color: [0.79, 0.785, 0.755], rough: 0.4, coat: 0.25 }), SHADE = defineMaterial('lm.ss.joint', { color: [0.5, 0.495, 0.47], rough: 0.8 }), SASH = defineMaterial('lm.ss.sash', { color: [0.075, 0.08, 0.08], rough: 0.5, metal: 0.3 }), GREEN = defineMaterial('lm.ss.green', { color: [0.1, 0.24, 0.19], rough: 0.5 }), DEEP = defineMaterial('lm.ss.green.dark', { color: [0.055, 0.14, 0.11], rough: 0.55 }), BUFF = defineMaterial('lm.ss.buff', { color: [0.71, 0.62, 0.47], rough: 0.88, tex: 'brick_buff' }), ASHLAR = defineMaterial('lm.ss.stone', { color: [0.66, 0.62, 0.55], rough: 0.85, tex: 'limestone' }), RUST = paint('ss.frame', [0.42, 0.17, 0.13], 0.7);

/** Corner of 279 Yonge Street: along Dundas Square to the west, round the corner, along Yonge Street to the south. */
const turn = (r: number, n: number, k = 0): number[] => { const o: number[] = []; for (let i = 0; i <= n; i++) { const a = (-90 - (90 * i) / n) * D2R; o.push(317.95 + Math.cos(a) * (r + k), -909.25 + Math.sin(a) * (r + k)); } return o; };
const line = (d: number, n: number): number[] => W([353.7 + d, -912.1 - d, ...turn(2.85, n, d), 315.1 - d, -894]), H = { floor: 4.9, sill: 6.15, head: 8.95, corn: 9.45, sill3: 10.25, head3: 11.4, top: 12.15 }, N = face(353.7, -912.1, 317.9, -912.1), Y = face(315.1, -909.3, 315.1, -894);
/** Windows, from the lane to the corner and from the corner to the south. */
const BAYS_N: [number, number][] = [[2.8, 6], ...Array.from({ length: 6 }, (_, k): [number, number] => [6.65 + 4.87 * k, 10.95 + 4.87 * k])], BAYS_Y: [number, number][] = [[0.6, 4.7], [5.4, 9.5], [10.2, 14.4]];
const ROOF0 = 12.75, ROOF1 = 20.65, ROOF_LIST = 24, CORNER_LIST = 49, ROOF_PATH = [354.2, -912.45, ...turn(3.2, 6), 314.75, -894.2], CORNER_PATH = [323.4, -912.35, ...turn(3.1, 6), 314.85, -904.4];

function terracotta(g: Geo, hi: boolean): void {
  const n = hi ? 7 : 3, path = line(0, n);
  for (const [f, bays] of [[N, BAYS_N], [Y, BAYS_Y]] as const) {
    const low = bays.map(([a, b]) => rect(a, H.sill, b, H.head)), up = bays.map(([a, b]) => rect(a, H.sill3, b, H.head3)); g.use(TERRA); sheet(g, f, rect(0, H.floor, f.len, H.top), [...low, ...up], 0); if (!hi) continue; for (const h of [...low, ...up]) reveal(g, f, h, 0, -0.3);
    // black windows: three lights with a transom below, two and a half squares above
    g.use(SASH); for (const [a, b] of bays) { const k = b - a > 3.5 ? 3 : 2; for (let i = 0; i <= k; i++) { const u = Math.min(b - 0.06, Math.max(a + 0.06, a + ((b - a) * i) / k)); slab(g, f, u - 0.05, H.sill, u + 0.05, H.head, -0.26, -0.12, 'tb'); slab(g, f, u - 0.05, H.sill3, u + 0.05, H.head3, -0.26, -0.12, 'tb'); if (i < k) { const m = u + (b - a) / k / 2; slab(g, f, m - 0.025, 8.02, m + 0.025, H.head, -0.25, -0.16, 'tb'); } } for (const [v, t] of [[H.sill, 0.1], [8, 0.07], [H.head - 0.09, 0.09], [H.sill3, 0.08], [H.head3 - 0.08, 0.08]] as const) slab(g, f, a, v, b, v + t, -0.26, -0.13, 'lr'); }
    // piers with their caps, panels below the windows, brackets under the cornice
    const mids = [...bays.slice(1).map(([a], i) => (a + bays[i]![1]) / 2), bays[bays.length - 1]![1] + 0.3, bays[0]![0] - 0.32]; for (const m of mids) { const a = Math.max(0, m - 0.24), b = Math.min(f.len, m + 0.24); g.use(TERRA); slab(g, f, a, H.floor, b, 9.05, 0, 0.09, 'b'); slab(g, f, a - 0.05, 8.72, b + 0.05, 8.86, 0, 0.15); slab(g, f, a, 10.1, b, 11.42, 0, 0.06, 'b'); const c0 = m - 0.17, c1 = m + 0.17, z0 = 9.02; g.quad(f.p(c0, z0, 0.02), f.p(c1, z0, 0.02), f.p(c1, 9.5, 0.92), f.p(c0, 9.5, 0.92)); g.quad(f.p(c0, 9.5, 0.92), f.p(c1, 9.5, 0.92), f.p(c1, 9.72, 0.92), f.p(c0, 9.72, 0.92)); g.face3(f.p(c0, z0, 0.02), f.p(c0, 9.5, 0.92), f.p(c0, 9.72, 0.02)); g.face3(f.p(c0, 9.5, 0.92), f.p(c0, 9.72, 0.92), f.p(c0, 9.72, 0.02)); g.face3(f.p(c1, z0, 0.02), f.p(c1, 9.72, 0.02), f.p(c1, 9.5, 0.92)); g.face3(f.p(c1, 9.5, 0.92), f.p(c1, 9.72, 0.02), f.p(c1, 9.72, 0.92)); }
    g.use(TERRA); for (const [a, b] of bays) { const k = b - a > 3.5 ? 2 : 1, w = (b - a) / k; for (let i = 0; i < k; i++) { const u0 = a + i * w + 0.12, u1 = a + (i + 1) * w - 0.12; for (const [p, q, r, s] of [[u0, 5.2, u0 + 0.07, 5.9], [u1 - 0.07, 5.2, u1, 5.9], [u0, 5.2, u1, 5.27], [u0, 5.83, u1, 5.9]] as const) slab(g, f, p, q, r, s, 0, 0.05, r - p > 0.2 ? 'lr' : 'tb'); } }
    g.use(SHADE); for (const [a, b] of bays) for (let u = a + 0.12; u < b; u += 0.24) g.quad(f.p(u - 0.05, 9.12, 0.004), f.p(u + 0.05, 9.12, 0.004), f.p(u + 0.05, 9.32, 0.004), f.p(u - 0.05, 9.32, 0.004));
  }
  // round corner between the two walls, with its window on the top floor
  const c = W(turn(2.85, n)); g.use(TERRA); sweep(g, c, false, [[0, H.floor], [0, H.top]], 0, false); g.use(GL.dim); sweep(g, W(turn(2.86, n)), false, [[0, H.sill3], [0, H.head3]], 0, false); if (hi) { const s = new PathSheet(c); g.use(SASH); for (const u of [0.05, s.len / 3, (s.len * 2) / 3, s.len - 0.05]) beam(g, s.p(u, H.sill3, 0.03), s.p(u, H.head3, 0.03), 0.1, 0.08, [0, 0, 1], false); }
  // belt over the ground floor, sills, the wide cornice, eaves
  g.use(TERRA); sweep(g, path, false, [[0, 4.82], [0.16, 4.86], [0.2, 5.02], [0, 5.1]], 0, true); if (hi) { sweep(g, path, false, [[0, 5.98], [0.13, 6], [0.13, 6.13], [0, 6.16]], 0, true); sweep(g, path, false, [[0, 10.08], [0.1, 10.1], [0.1, 10.22], [0, 10.25]], 0, true); }
  sweep(g, path, false, hi ? [[0, 9.4], [0.12, 9.5], [0.16, 9.68], [0.98, 9.74], [1.06, 9.94], [0.92, 10], [0, 10.09]] : [[0, 9.6], [1, 9.74], [1, 9.96], [0, 10.09]], 0, true); sweep(g, path, false, hi ? [[0, 11.46], [0.16, 11.5], [0.24, 11.7], [0.46, 11.8], [0.5, 12.02], [0.3, 12.1], [0, H.top], [-0.4, H.top]] : [[0, 11.5], [0.46, 11.8], [0.46, 12.05], [-0.4, H.top]], 0, true); g.use(M.galvanised); g.cap(W([353.7, -912.1, ...turn(2.85, 3), 315.1, -894, 353.7, -893.8]), 11.9);
  // back and lane sides are plain
  g.use(ASHLAR); for (const f of [face(353.7, -893.8, 353.7, -912.1), face(315.1, -894, 353.7, -893.8)]) sheet(g, f, rect(0, 4.9, f.len, 12.1), [], 0);
}

/** Lamps on the roof: three times the same picture round the building, on a rust-red steel frame; the chemist's own board and sign at the corner. */
function lamps(g: Geo, hi: boolean): void {
  ledWall(g, hi, W(ROOF_PATH), ROOF0, ROOF1, ROOF_LIST, 0.75, 0.14, 3); ledWall(g, hi, W(CORNER_PATH), 6.05, 9.2, CORNER_LIST, 0.24, 0.08, 2); g.use(RUST); const f = face(353.6, -911.3, 318.6, -911.3), y = face(315.95, -908.7, 315.95, -894.6);
  for (const [w, k] of [[f, hi ? 11 : 4], [y, hi ? 5 : 2]] as const) for (let i = 0; i < k; i++) { const u = 0.4 + ((w.len - 0.8) * i) / (k - 1), t = hi ? 0.16 : 0.34, deep = w === f ? -7.2 : -4.5; beam(g, w.p(u, 11.9, 0), w.p(u, ROOF1 - 0.2, 0), t, t, [w.nx, 0, w.nz], false); beam(g, w.p(u, ROOF1 - 1.3, -0.1), w.p(u, 12, deep), t, t, [0, 1, 0], false); if (hi) { beam(g, w.p(u, 16.4, -0.1), w.p(u, 16.4, deep * 0.5), 0.1, 0.1, [0, 1, 0], false); beam(g, w.p(u, 12.1, -0.1), w.p(u, 16.4, deep * 0.5), 0.09, 0.09, [0, 1, 0], false); if (i + 1 < k) { const v = 0.4 + ((w.len - 0.8) * (i + 1)) / (k - 1); beam(g, w.p(u, i % 2 ? 12.1 : 16.4, deep * (i % 2 ? 0.98 : 0.5)), w.p(v, i % 2 ? 16.4 : 12.1, deep * (i % 2 ? 0.5 : 0.98)), 0.09, 0.09, [0, 1, 0], false); } } }
  if (hi) for (const w of [f, y]) { const deep = w === f ? -7.2 : -4.5; for (const [v, d] of [[12.15, 0], [16.4, -0.1], [ROOF1 - 1.3, -0.1], [16.4, deep * 0.5], [12.1, deep]] as const) beam(g, w.p(0.1, v, d), w.p(w.len - 0.1, v, d), 0.13, 0.13, [0, 1, 0], false); g.use(M.galvanised); slab(g, w, 0.2, 12.5, w.len - 0.2, 12.56, -0.9, 0.02); g.use(RUST); }
  g.use(M.galvanised); for (const [x, z, a, h, b] of [[322.6, -897.2, 6.2, 2.1, 2.2], [330, -897, 4.2, 1.6, 2], [341, -898, 5.4, 1.8, 2.4], [346, -903.4, 2, 1.4, 2]] as const) g.box(x - OX, 11.9 + h / 2, z - OZ, a, h, b, 'y');
  // red sign round the corner
  const path = W([323, -912.1, ...turn(2.85, hi ? 7 : 3), 315.1, -905.4]), s = new PathSheet(path); g.use(INK.red); sweep(g, path, false, [[0, 3.6], [0.36, 3.6], [0.36, 4.78], [0, 4.78]], 0, true); if (hi) for (const u of [0.35, s.len - 3.75]) { fit(g, hi, s, 'sans', 'SHOPPERS', u, u + 3.4, 4.2, 0.42, INK.white, { d: 0.365, depth: 0.03, sx: 1.2 }); fit(g, hi, s, 'sans', 'DRUG MART', u + 0.9, u + 3.4, 3.78, 0.29, INK.white, { d: 0.365, depth: 0.03, sx: 1.2 }); }
}

/** HNR Building: four slender piers of white terracotta, green metal bays between them. */
const HN = face(372.6, -912, 359.7, -912), PIERS: [number, number][] = [[0, 1.45], [3.1, 3.77], [8.97, 9.64], [11.42, 12.9]], HBAYS: [number, number, number][] = [[1.45, 3.1, 2], [3.77, 8.97, 5], [9.64, 11.42, 2]], HF = 3.2, H0 = 5.4;
function hnr(g: Geo, hi: boolean): void {
  g.use(TERRA); for (const [a, b] of PIERS) { slab(g, HN, a, H0, b, 31.4, -0.4, 0.32, 'b'); if (!hi) continue; for (const u of b - a > 1 ? [a + 0.16, (a + b) / 2, b - 0.16] : [a + 0.14, b - 0.14]) slab(g, HN, u - 0.045, H0 + 0.3, u + 0.045, 31, 0.32, 0.39, 'tb'); g.use(SHADE); for (let v = H0 + 0.8; v < 31; v += 0.8) g.quad(HN.p(a, v - 0.01, 0.324), HN.p(b, v - 0.01, 0.324), HN.p(b, v + 0.01, 0.324), HN.p(a, v + 0.01, 0.324)); g.use(TERRA); }
  for (const [a, b, n] of HBAYS) for (let k = 0; k < 8; k++) { const v = H0 + k * HF; g.use(GREEN); slab(g, HN, a, v, b, v + 0.95, -0.3, 0.12, 'lr'); if (!hi) continue; g.use(DEEP); for (let i = 0; i < n; i++) { const w = (b - a) / n, u = a + i * w; slab(g, HN, u + 0.12, v + 0.2, u + w - 0.12, v + 0.75, 0.12, 0.135, ''); } g.use(GREEN); for (let i = 0; i <= n; i++) { const u = Math.min(b - 0.05, Math.max(a + 0.05, a + ((b - a) * i) / n)); slab(g, HN, u - 0.05, v + 0.95, u + 0.05, v + HF, -0.22, 0.05, 'tb'); if (i < n) { const m = u + (b - a) / n / 2; slab(g, HN, m - 0.02, v + 0.95, m + 0.02, v + HF, -0.2, -0.1, 'tb'); } } for (const q of [2.35]) slab(g, HN, a, v + q - 0.03, b, v + q + 0.03, -0.2, -0.08, 'lr'); }
  g.use(TERRA); const top = W([372.6, -912, 359.7, -912, 359.7, -895.3]); slab(g, HN, 0, 31, HN.len, 32.4, -0.4, 0.36, 'b'); sweep(g, top, false, [[0, 30.9], [0.5, 31.1], [0.62, 31.4], [0.2, 31.5], [0.2, 32.9], [-0.3, 32.9]], 0, true); if (hi) for (const u of [0.72, 3.43, 6.4, 9.3, 12.2]) { slab(g, HN, u - 0.42, 32.4, u + 0.42, 33.6, -0.2, 0.42); slab(g, HN, u - 0.28, 33.6, u + 0.28, 33.95, -0.12, 0.34); }
  // base with the name, below it the fronts
  sweep(g, W([372.6, -912, 359.7, -912]), false, [[0, 4.35], [0.22, 4.38], [0.22, 5.2], [0.42, 5.28], [0.42, 5.42], [0, 5.5]], 0, true); fit(g, hi, HN, 'roman', 'HNR BUILDING', 3.2, 9.8, 4.6, 0.42, SHADE, { d: 0.225, depth: 0.03, track: 0.12 });
}

/** Hermant Building: buff brick, windows in pairs between broad piers, stepped parapet. */
const HE = face(397.3, -912.25, 372.6, -912.25), EAST = face(397.25, -895.2, 397.25, -912.25);
function hermant(g: Geo, hi: boolean): void {
  g.use(BUFF); const b = HE.len / 8, piers = [0.24, b, b * 3, b * 5, b * 7, HE.len - 0.24]; for (const u of piers) slab(g, HE, Math.max(0, u - 0.46), 5.6, Math.min(HE.len, u + 0.46), 49.4, 0, 0.16, 'b'); const e = EAST.len / 5, side = [0.24, e * 1, e * 2, e * 3, e * 4, EAST.len - 0.24]; for (const u of side) slab(g, EAST, Math.max(0, u - 0.4), 5.6, Math.min(EAST.len, u + 0.4), 49.4, 0, 0.16, 'b');
  // parapet: merlons over the piers, each with a smaller step on it
  for (const [f, us] of [[HE, piers], [EAST, side]] as const) { slab(g, f, 0, 48.4, f.len, 49.6, -0.35, 0.05, 'b'); for (const u of hi ? [...us, ...us.slice(1).map((q, i) => (q + us[i]!) / 2)] : us) { const wide = us.includes(u) ? 0.62 : 0.42, a = Math.max(0, u - wide), c = Math.min(f.len, u + wide); slab(g, f, a, 49.6, c, 50.35, -0.35, 0.2, 'b'); if (hi) slab(g, f, a + 0.16, 50.35, c - 0.16, 50.8, -0.3, 0.14, 'b'); } }
  g.use(ASHLAR); const corner = W([397.25, -895.2, 397.25, -912.25, 372.6, -912.25]); sweep(g, corner, false, [[0, 5.2], [0.2, 5.25], [0.28, 5.45], [0.28, 5.62], [0, 5.72]], 0, true); if (hi) { sweep(g, corner, false, [[0, 8.75], [0.1, 8.8], [0.1, 9.02], [0, 9.08]], 0, true); sweep(g, corner, false, [[0, 44.6], [0.14, 44.66], [0.18, 44.9], [0, 45]], 0, true); }
  fit(g, hi, HE, 'roman', 'HERMANT BUILDING', 8.6, 13.4, 4.62, 0.34, L.bronze, { d: 0.03, depth: 0.04, track: 0.06 });
}

export const SOUTH_PANELS: ScreenPanel[] = [...wrapPanels(ROOF_PATH, ROOF0, ROOF1, ROOF_LIST, 4), ...wrapPanels(CORNER_PATH, 6.05, 9.2, CORNER_LIST, 2)];
function records() {
  const w: [number, number, number] = [208, 206, 198], buff: [number, number, number] = [186, 165, 126], teal: [number, number, number] = [84, 106, 100], dark: [number, number, number] = [40, 42, 42], inner = [353.4, -911.75, ...turn(2.5, 3), 315.45, -894.3, 353.4, -894.1];
  return [
    rec(inner, 4.95, 9.4, FacadeStyle.GlassCurtain, { wall: [70, 72, 72], glass: [62, 78, 84], trim: dark, floorH: 4.45, bayW: 4.87, tier: 1, use: 3, seed: 71, skin: PANES }), rec(inner, 9.6, 11.85, FacadeStyle.GlassCurtain, { wall: [70, 72, 72], glass: [62, 78, 84], trim: dark, floorH: 2.25, bayW: 4.87, tier: 1, use: 0, seed: 72, skin: PANES }),
    rec([359.7, -911.55, 359.7, -895.3, 368.1, -895.2, 372.6, -897, 372.6, -911.55], 5.3, 32.3, FacadeStyle.LimestoneClassic, { wall: w, glass: teal, trim: [58, 86, 76], floorH: HF, bayW: 3.1, tier: 0, use: 0, seed: 73 }), rec([360.2, -911.72, 360.2, -911.4, 372.1, -911.4, 372.1, -911.72], 5.4, 31, FacadeStyle.GlassCurtain, { wall: [70, 90, 82], glass: teal, trim: [40, 66, 56], floorH: HF, bayW: 1.05, tier: 1, use: 0, seed: 74, skin: PANES }),
    rec([372.6, -912.25, 372.6, -895, 391.7, -895, 397.25, -895.2, 397.25, -912.25], 5.3, 48.6, FacadeStyle.BrickWarehouse, { wall: buff, glass: teal, trim: [104, 118, 108], floorH: 3.38, bayW: 3.09, tier: 0, use: 0, seed: 3 }), rec([378, -905.5, 378, -896.4, 390.4, -896.4, 390.4, -905.5], 48.6, 52.9, FacadeStyle.Blank, { wall: buff, tier: 2, seed: 76 }),
  ];
}
function build() {
  const hi = new Geo(), lo = new Geo(); for (const [g, h] of [[hi, true], [lo, false]] as const) { terracotta(g, h); lamps(g, h); hnr(g, h); hermant(g, h); }
  return { geo: clean(hi), far: clean(lo), buildings: records(), solid: [], lights: [] };
}
export const squareSouth: LandmarkDef = {
  id: 'square-south', name: 'South side of Dundas Square', blurb: 'A white terracotta store of the 1910s under one of the longest screens in Canada, the narrow HNR Building with its green bays, and the buff brick Hermant Building.',
  x: OX, z: OZ, yaw: 0, clear: [], view: lookFrom(352, -944, 350, -912), build,
};
