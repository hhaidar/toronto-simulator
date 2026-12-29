/**
 * Isabel Bader Theatre, Charles Street West: the lecture hall and theatre of Victoria University, Lett/Smith Architects 2001. Two blocks of rock-faced grey limestone hold a tall glazed foyer between them,
 * a wall of coloured slate and a thin canopy lead to the steps, behind them stands the hall in dark stucco. Outline after OpenStreetMap, heights after the City's survey and photographs
 * (docs/credits/north-museums.md); east and south side are a guess. The ivy on the west wall belongs to world/ivy.ts.
 */
import { Geo, type V3 } from '../../core/geo.ts';
import { defineMaterial, M } from '../../core/materials.ts';
import { panes, plain } from './campus-modern.ts';
import { Face, ccw, clean, lerp, lookFrom, rail, ringRect, shift, slab, text } from './kit.ts';
import { hash } from './masonry.ts';
import { GL, L } from './mats.ts';
import { GREEN, clump } from './stackt-green.ts';
import type { LandmarkBuild, LandmarkDef } from './types.ts';

const OX = -231, OZ = -2419, F = (ax: number, az: number, bx: number, bz: number, y = 0): Face => Face.from(ax - OX, az - OZ, bx - OX, bz - OZ, y);
const shade = (id: string, color: [number, number, number], tex: 'rock' | 'granite' = 'rock'): number => defineMaterial(`bader.${id}`, { color, rough: 0.92, tex });
const ROCK = [shade('stone.light', [0.6, 0.6, 0.57]), shade('stone.middle', [0.5, 0.505, 0.485]), shade('stone.dark', [0.45, 0.455, 0.44])] as const, BED = defineMaterial('bader.stone.joint', { color: [0.3, 0.3, 0.285], rough: 0.95 });
const SLATE = [shade('slate.grey', [0.3, 0.31, 0.31], 'granite'), shade('slate.blue', [0.215, 0.235, 0.255], 'granite'), shade('slate.ochre', [0.4, 0.33, 0.225], 'granite'), shade('slate.rust', [0.345, 0.235, 0.185], 'granite'), shade('slate.olive', [0.31, 0.32, 0.26], 'granite'), shade('slate.sand', [0.46, 0.41, 0.32], 'granite')] as const;
const STUCCO = defineMaterial('bader.stucco', { color: [0.165, 0.17, 0.175], rough: 0.95, tex: 'plaster' }), PALE = defineMaterial('bader.precast', { color: [0.66, 0.635, 0.56], rough: 0.8, tex: 'concrete' }), RED = defineMaterial('bader.doors', { color: [0.26, 0.085, 0.05], rough: 0.45 }), MIST = defineMaterial('bader.green-glass', { color: [0.2, 0.33, 0.31], rough: 0.15, glass: true, emissive: [0.8, 1, 0.9], emit: 0.35 });
/** Landing in front of the doors, underside of the canopy, tops: foyer, east block, west block, hall. */ const T = 0.6, CAN = 3.3, FOYER = 7.6, LOW = 8.4, HIGH = 10.6, HALL = 9.6;
const AX = { bay: -216.5, low: -223, glass: -235.5, high: -241.8, west: -249.5 } as const, AZ = { bay: -2429.9, block: -2430.7, glass: -2429.6, recess: -2427, land: -2433.2 } as const;

/** Wall of split stones in courses of different height, every stone a little further out or in than its neighbour. */
function rough(g: Geo, hi: boolean, f: Face, v0: number, v1: number): void {
  g.use(hi ? BED : ROCK[1]); plain(g, f, v0, v1); if (!hi) return; let v = v0, r = 0;
  while (v < v1 - 0.05) { const h = Math.min(v1 - v, 0.17 + 0.17 * hash(r, f.o[0] + f.o[2] * 3)), top = v1 - v - h < 0.12 ? v1 : v + h; let u = -0.3 * hash(r, 5); for (let i = 0; u < f.len; i++) { const w = 0.35 + 0.65 * hash(r * 31 + i, f.o[2]), a = Math.max(0, u), b = Math.min(f.len, f.len - u - w < 0.15 ? f.len : u + w), k = hash(i * 7 + r * 3, f.o[0]), d = 0.025 + 0.035 * hash(i + r * 17, 2); u += w; if (b - a < 0.05) continue; g.use(ROCK[k < 0.42 ? 0 : k < 0.8 ? 1 : 2]!); const lo = v + 0.012, up = top - 0.012, l = a + 0.012, q = b - 0.012, t = d - 0.018; g.quad(f.p(l, lo, t), f.p(q, lo, t), f.p(q, up, d), f.p(l, up, d)); if (b === f.len) break; } v = top; r++; }
}
/** Tiles of slate, none like its neighbour. */
function tiles(g: Geo, hi: boolean, f: Face, v0: number, v1: number): void {
  const n = Math.max(1, Math.round(f.len / 0.56)), m = hi ? Math.round((v1 - v0) / 0.46) : 1, k = hi ? n : Math.ceil(n / 4); g.use(BED); plain(g, f, v0, v1); for (let i = 0; i < k; i++) for (let j = 0; j < m; j++) { g.use(SLATE[Math.floor(hash(i * 13 + j * 5, j * 3.7 + i) * 6) % 6]!); plain(g, f, lerp(v0, v1, j / m) + 0.006, lerp(v0, v1, (j + 1) / m) - 0.006, (i / k) * f.len + 0.006, ((i + 1) / k) * f.len - 0.006, 0.022); }
}
/** Block of stone with a flat cap of metal. */
function block(g: Geo, hi: boolean, x0: number, z0: number, x1: number, z1: number, top: number, y0 = 0): void {
  for (const f of [F(x1, z0, x0, z0), F(x0, z0, x0, z1), F(x1, z1, x1, z0)]) rough(g, hi, f, y0, top); g.use(L.panelGrey); const r = shift(ringRect(x0 - 0.07, z0 - 0.07, x1 + 0.07, z1), -OX, -OZ); g.extrude(r, top, top + 0.1, { bottom: true });
}
function front(g: Geo, hi: boolean): void {
  block(g, hi, AX.low, AZ.block, AX.bay, -2417, LOW); block(g, hi, AX.high, AZ.block, AX.glass, -2422, HIGH); g.use(L.panelGrey); g.extrude(shift(ringRect(AX.low + 0.6, -2426.5, AX.bay - 0.1, -2412), -OX, -OZ), LOW, LOW + 1.2);
  // foyer: five posts in front of the glass, thin roof, doors under a beam
  const f = F(AX.low, AZ.glass, AX.glass, AZ.glass), n = 6, w = f.len / n, beamAt = T + 2.55; panes(g, hi, f, 0, f.len, beamAt + 0.3, FOYER - 0.2, 0, n, L.frameDark, 7, { w: 0.06, cross: [0.3] }); g.use(PALE); slab(g, f, -0.05, FOYER - 0.2, f.len + 0.05, FOYER + 0.12, -8, 0.85, 'lr'); slab(g, f, 0, beamAt, f.len, beamAt + 0.3, 0, 0.7, 'lr'); { const u = F(AX.low, AZ.glass, AX.glass, AZ.glass); g.quad(u.p(f.len, FOYER - 0.2), u.p(0, FOYER - 0.2), u.p(0, FOYER - 0.2, 0.85), u.p(f.len, FOYER - 0.2, 0.85)); } for (let i = 1; i < n; i++) slab(g, f, i * w - 0.11, T, i * w + 0.11, FOYER - 0.2, 0.12, 0.5, 'tb');
  g.use(GL.lobby); plain(g, f, T, beamAt, 0, f.len, -0.1); g.use(RED); if (hi) for (let i = 0; i < n; i++) { const a = i * w + 0.12, b = (i + 1) * w - 0.12, m = (a + b) / 2; for (const [u, e] of [[a, 0.11], [m, 0.14], [b, 0.11]] as const) slab(g, f, u - e, T, u + e, beamAt, -0.1, 0.02, 'tb'); for (const [y, h] of [[T, 0.24], [beamAt - 0.13, 0.13]] as const) slab(g, f, a, y, b, y + h, -0.1, 0.01, 'lr'); g.use(L.alu); for (const e of [-0.19, 0.19]) slab(g, f, m + e - 0.015, T + 0.85, m + e + 0.015, T + 1.3, 0.04, 0.08); g.use(RED); } else for (let i = 0; i <= n; i++) slab(g, f, Math.max(0, i * w - 0.2), T, Math.min(f.len, i * w + 0.2), beamAt, -0.1, 0.02, 'tb');
  // low bay of green glass in the east
  const e = [F(-211.8, AZ.bay, AX.bay, AZ.bay), F(-211.8, -2424, -211.8, AZ.bay)]; for (const q of e) { g.use(MIST); plain(g, q, 0.25, 4.6); g.use(L.panelGrey); plain(g, q, 0, 0.25); if (hi) { const k = Math.round(q.len / 1.15); for (let i = 0; i <= k; i++) slab(g, q, (i / k) * q.len - 0.03, 0.25, (i / k) * q.len + 0.03, 4.6, 0, 0.05, 'tb'); slab(g, q, 0, 2.6, q.len, 2.66, 0, 0.045, 'lr'); } } g.use(PALE); g.extrude(shift(ringRect(AX.bay, AZ.bay - 0.55, -211.25, -2424), -OX, -OZ), 4.6, 4.85, { bottom: true });
  // west of the high block: tall glass set back, a second row of panes under the canopy
  const t = F(AX.high, AZ.recess - 0.06, AX.west, AZ.recess - 0.06); panes(g, hi, t, 0, t.len, CAN + 0.35, HALL - 0.5, 0, 4, L.frameDark, 19, { w: 0.07, cross: [0.33, 0.66] }); g.use(STUCCO); plain(g, t, HALL - 0.5, HALL + 0.1); panes(g, hi, t, 0, t.len, T, CAN, 0, 5, L.frameDark, 41, { w: 0.05 });
}
function hall(g: Geo, hi: boolean): void {
  const R = shift(ccw([-249.55, -2427, -247.41, -2402.34, -227.92, -2401.64, -216.97, -2402.04, -216.95, -2405.99, -211.96, -2405.94, -211.78, -2424, -216.5, -2424, -216.5, -2426, -241.8, -2426, -241.8, -2427]), -OX, -OZ), fs = Face.ring(R); g.use(STUCCO); g.cap(R, HALL - 0.35); for (const f of fs) { plain(g, f, 0, HALL); if (hi) { slab(g, f, 0, HALL - 0.02, f.len, HALL + 0.1, -0.25, 0.06, 'lr'); g.quad(f.p(f.len, HALL - 0.35, -0.25), f.p(0, HALL - 0.35, -0.25), f.p(0, HALL, -0.25), f.p(f.len, HALL, -0.25)); } } g.use(L.panelGrey); g.extrude(shift(ringRect(-239, -2421, -221, -2406), -OX, -OZ), HALL - 0.4, HALL + 1.5);
  const w = F(-249.55, -2427, -247.41, -2402.34); g.use(M.concrete); slab(g, w, 0, 0, w.len, 0.75, 0, 0.14); if (!hi) return;
  // corner in the south-west: a window round it and the name in white, for those who come from the college
  const s = F(-247.41, -2402.34, -227.92, -2401.64); panes(g, hi, w, w.len - 4.2, w.len, 1, 3.6, 0.03, 3, L.frameDark, 51); panes(g, hi, s, 0, 5.4, 1, 3.6, 0.03, 4, L.frameDark, 53); g.use(L.letterWhite); for (const [i, l] of ['The', 'Isabel Bader', 'Theatre'].entries()) text(g, s, l, 0.35, 5.5 - i * 0.58, 0.4, { d: 0.03, depth: 0.03, weight: 0.13 });
  for (const [u, k] of [[9.5, 3], [14.5, 3]] as const) { g.use(L.frameDark); slab(g, s, u, 0, u + 1.9, 2.3, 0, 0.04, 'b'); panes(g, hi, s, u, u + 1.9, 5.4, 7, 0.03, k, L.frameDark, u); } const e = fs.find((f) => f.nx > 0.9 && f.len > 15); if (e) for (let u = 2; u < e.len - 2; u += 4.4) panes(g, hi, e, u, u + 1.5, 1.4, 3.4, 0.03, 2, L.frameDark, u);
}
/** Four broad steps between the wall of slate and a trough of concrete, and the canopy over their upper end. */
function entrance(g: Geo, hi: boolean): void {
  const P = (x: number, z: number, y: number): V3 => [x - OX, y, z - OZ], x0 = AX.west + 0.2, x1 = AX.glass + 1.1, d = 0.38, box = (a: number, b: number, c: number, e: number, y0: number, y1: number): void => { g.extrude(shift(ringRect(a, b, c, e), -OX, -OZ), y0, y1); }, flat = (a: number, b: number, c: number, e: number, y: number): void => { g.cap(shift(ringRect(a, b, c, e), -OX, -OZ), y); };
  g.use(PALE); flat(x0, AZ.land, x1, AZ.recess, T); flat(x1, AZ.land, AX.low, AZ.glass + 0.1, T); for (let i = 0; i < 4; i++) { const f = F(x1, AZ.land - i * d, x0, AZ.land - i * d), y = T - (i * T) / 4; plain(g, f, y - T / 4, y); if (i < 3) flat(x0, AZ.land - (i + 1) * d, x1, AZ.land - i * d, y - T / 4); } if (hi) rail(g, [P(-240.6, AZ.land + 0.2, T), P(-240.6, AZ.land - 4 * d, 0.05)], 0.95, { metal: L.alu, bars: 0, every: 1.5, r: 0.022 });
  g.use(M.concrete); box(x1, AZ.land - 1.55, AX.low + 1.6, AZ.land, 0, 1.12); box(AX.low + 1.6, AZ.land - 2.1, AX.low + 4.3, AZ.block - 0.05, 0, 0.92); if (hi) for (let i = 0; i < 26; i++) { const k = i < 18, x = k ? -233.8 + (i * 12.2) / 18 : -220.9 + (i - 18) * 0.28, z = k ? AZ.land - 0.75 + 0.3 * Math.sin(i * 4) : AZ.land - 1 + 0.75 * Math.sin(i * 5); clump(g, i % 3 ? GREEN.box : GREEN.fern, i % 4 ? 'boxwood' : 'grass', x - OX, (k ? 1.1 : 0.9) - 0.04, z - OZ, 0.8 + 0.2 * Math.sin(i * 3), 3, i, 0.2); }
  // wall of slate with the name on its outer side
  const a = [AX.west - 0.15, AZ.land - 1.7] as const, b = [AX.west + 0.2, -2427] as const, w = F(a[0], a[1], a[0], b[1]), H = 2.76; tiles(g, hi, w, 0, H); tiles(g, hi, F(b[0], b[1], b[0], a[1]), 0, H); tiles(g, hi, F(b[0], a[1], a[0], a[1]), 0, H); g.use(SLATE[0]); flat(a[0], a[1], b[0], b[1], H); if (hi) { g.use(L.steelWhite); text(g, w, 'The Isabel Bader Theatre', 0.55, 2.42, 0.22, { d: 0.03, depth: 0.03, weight: 0.12 }); }
  g.use(PALE); const r = shift(ringRect(AX.west - 0.9, AZ.land - 0.35, AX.high, AZ.recess), -OX, -OZ); g.extrude(r, CAN, CAN + 0.24, { bottom: true }); if (!hi) return; g.use(L.frameDark); for (const x of [-248.4, -244.8]) { const p = P(x, AZ.land + 0.5, 0); g.cylinder([p[0], T, p[2]], [p[0], CAN, p[2]], 0.06, 0.06, 8, false); } g.use(M.lampWarm); for (const x of [-247.5, -243.6]) for (const z of [-2431.8, -2429]) { const p = P(x, z, CAN - 0.022); g.disc(p, [0, -1, 0], 0.09, 8); }
}
function model(hi: boolean): Geo { const g = new Geo(); front(g, hi); hall(g, hi); entrance(g, hi); return clean(g); }

export const isabelBader: LandmarkDef = {
  id: 'isabel-bader', name: 'Isabel Bader Theatre', blurb: 'Lectures by day, plays, concerts and the film festival by night: Victoria University’s theatre of 2001, a gift of Alfred Bader to his wife Isabel.', x: OX, z: OZ, yaw: 0,
  clear: [[-250, -2433, -250, -2427, -247.7, -2402, -228, -2401.3, -216.6, -2401.7, -216.6, -2405.6, -211.5, -2405.6, -211.4, -2430.2, -221.4, -2431, -241.6, -2430.9, -241.6, -2433]], bare: [ringRect(-250.6, -2435.6, -217, -2427)], view: lookFrom(-253, -2443, -240, -2428),
  build(): LandmarkBuild {
    return { geo: model(true), far: model(false), solid: [ccw([AX.west - 0.15, -2427, -247.41, -2402.34, -227.92, -2401.64, -216.97, -2402.04, -216.95, -2405.99, -211.96, -2405.94, -211.78, AZ.bay, AX.bay, AZ.bay, AX.bay, AZ.block, AX.low, AZ.block, AX.low, AZ.glass, AX.glass, AZ.glass, AX.glass, AZ.block, AX.high, AZ.block, AX.high, -2427]), ringRect(AX.west - 0.15, AZ.land - 1.7, AX.west + 0.2, -2427), ringRect(AX.glass + 1.1, AZ.land - 1.55, AX.low + 1.6, AZ.land), ringRect(AX.low + 1.6, AZ.land - 2.1, AX.low + 4.3, AZ.block)],
      lights: [{ pos: [-245.5 - OX, 3.1, -2430.5 - OZ], color: [1, 0.86, 0.66], intensity: 10, range: 9 }, { pos: [-229.2 - OX, 3, -2431 - OZ], color: [1, 0.8, 0.58], intensity: 12, range: 10 }] };
  },
};
