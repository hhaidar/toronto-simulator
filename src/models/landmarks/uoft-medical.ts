/**
 * Medical Sciences Building, 1966-70, Govan Kaminker Langley Keenleyside Melick Devonshire Wilson with Somerville McMurrich & Oxley; panels by Robert Downing and Ted Bieler, cast by Beer Precast.
 * Three stepped towers of six storeys clad in ribs of concrete, an open band and a frieze on top; a low wing of long windows towards the circle, a windowless auditorium, and between them the entrance under
 * a bridge with a balcony of the same ribs. Before it stands Bieler's "Helix of Life". After the city's heritage report of 2025 and its photographs, plan after OpenStreetMap, heights after the City's survey.
 */
import { Geo, type V2, type V3 } from '../../core/geo.ts';
import { defineMaterial } from '../../core/materials.ts';
import { Face, TAU, clean, lerp, lookFrom, rect, ringRect, sheet, slab, steps, text } from './kit.ts';
import { hash } from './masonry.ts';
import { GL, L, litGlass } from './mats.ts';
import type { LandmarkDef, Piece, PropLight } from './types.ts';
import { HALL } from './uoft-brick.ts';

const OX = -196, OZ = 853, F = (ax: number, az: number, bx: number, bz: number, y = 0): Face => Face.from(ax, az, bx, bz, y);
const C = {
  /** sand-blasted panels with their joints */ panel: defineMaterial('lm.ms.panel', { color: [0.545, 0.515, 0.465], rough: 0.94, tex: 'concrete' }), smooth: defineMaterial('lm.ms.smooth', { color: [0.52, 0.495, 0.45], rough: 0.92, tex: 'concrete' }),
  /** behind the ribs, in their shade */ deep: defineMaterial('lm.ms.deep', { color: [0.42, 0.395, 0.35], rough: 0.95, tex: 'concrete' }), rib: defineMaterial('lm.ms.rib', { color: [0.535, 0.505, 0.45], rough: 0.94, tex: 'concrete' }),
  void: defineMaterial('lm.ms.void', { color: [0.05, 0.05, 0.05], rough: 0.95 }), joint: defineMaterial('lm.ms.joint', { color: [0.24, 0.23, 0.21], rough: 1 }), granite: defineMaterial('lm.ms.granite', { color: [0.5, 0.49, 0.485], rough: 0.6, tex: 'granite' }), art: defineMaterial('lm.ms.art', { color: [0.6, 0.57, 0.52], rough: 0.92, tex: 'concrete' }),
};
const BASE = 5.2, PITCH = 4.1, ROWS = 5, BAND = BASE + ROWS * PITCH, FRIEZE = 28.4, TOP = 34, BAY = 4.08;
/** The three towers: x0, z0, x1, z1. */
const TOWERS = [[-38.8, -0.6, -1.2, 37.9], [1.8, 8.4, 42.6, 49.7], [47.6, 19.8, 88.3, 59.4]] as const;
interface Side { f: Face; n: number; w: number }
const sides = (): Side[] => TOWERS.flatMap(([a, b, c, d]) => Face.ring(ringRect(a, b, c, d)).map((f) => { const n = Math.round((f.len - 0.8) / BAY); return { f, n, w: (f.len - 0.8) / n }; }));
/** Bays without windows: towards the ends, and wherever stairs and shafts are. */
const blind = (s: number, i: number, n: number): boolean => (s === 11 ? i > 3 : s % 4 === 1 ? i < 2 : hash(s * 7.3, i) > 0.93) || (n > 9 && i === n - 1 && s % 2 === 0);

function towers(g: Geo, hi: boolean): void {
  sides().forEach(({ f, n, w }, s) => {
    g.use(C.deep); sheet(g, f, rect(0, BASE, f.len, BAND)); g.use(C.panel); for (const e of [[0, 0.4], [f.len - 0.4, f.len]] as const) slab(g, f, e[0], BASE, e[1], BAND, 0, 0.12, 'tb');
    for (let r = 0; r < ROWS; r++) { const v = BASE + r * PITCH; if (hi) { g.use(C.joint); slab(g, f, 0.4, v - 0.03, f.len - 0.4, v + 0.03, 0, 0.012, 'lr'); } for (let i = 0; i < n; i++) { const c = 0.4 + (i + 0.5) * w; if (blind(s, i, n)) continue; for (const e of hi ? [-0.62, 0.62] : [0]) { const b = hi ? 0.53 : 1.1; g.use(litGlass(hash(c + e + s, r * 1.7))); g.quad(f.p(c + e - b, v + 0.5, 0.02), f.p(c + e + b, v + 0.5, 0.02), f.p(c + e + b, v + 2.15, 0.02), f.p(c + e - b, v + 2.15, 0.02)); } } }
    // ground floor: glass between broad piers under a plain beam
    g.use(C.smooth); slab(g, f, -0.02, BASE - 1.25, f.len + 0.02, BASE, -0.75, 0.16); const m = Math.max(3, Math.round(f.len / 8.2)); for (let i = 0; i <= m; i++) { const u = lerp(0.7, f.len - 0.7, i / m); slab(g, f, u - 0.6, 0, u + 0.6, BASE - 1.25, -0.9, 0.05, hi || !(i % m) ? 'tb' : 'lrtb'); } const south = f.nz > 0.5, q = f.sub(0, f.len, 0, -0.7); if (south) { g.use(C.smooth); sheet(g, q, rect(0, 0, f.len, BASE - 1.2)); } else for (let i = 0, t = m * (hi ? 3 : 1); i < t; i++) { const a = (i * f.len) / t, b = ((i + 1) * f.len) / t; g.use(hash(i, s) > 0.2 ? GL.lobby : GL.dim); g.quad(q.p(a, 0.1), q.p(b, 0.1), q.p(b, BASE - 1.2), q.p(a, BASE - 1.2)); if (hi) { g.use(L.frameDark); slab(g, q, a - 0.04, 0.1, a + 0.04, BASE - 1.2, 0, 0.06, 'tb'); } }
    // the open band: deep bays between short piers, dark behind; the frieze above
    g.use(C.smooth); slab(g, f, 0, BAND, f.len, BAND + 0.35, -0.9, 0.14); slab(g, f, 0, FRIEZE - 0.4, f.len, FRIEZE, -0.9, 0.14, 't'); const k = Math.round(f.len / 8); for (let i = 0; i <= k; i++) { const u = lerp(0.45, f.len - 0.45, i / k), b = i % k ? 0.35 : 0.45; slab(g, f, u - b, BAND + 0.35, u + b, FRIEZE - 0.4, -0.9, 0.1, hi || !(i % k) ? 'tb' : 'lrtb'); } g.use(C.void); sheet(g, f.sub(0, f.len, 0, -0.9), rect(0.9, BAND + 0.3, f.len - 0.9, FRIEZE - 0.4));
    g.use(C.panel); slab(g, f, 0, FRIEZE, f.len, TOP, -0.4, 0.14, 'b'); if (!hi) { g.use(C.deep); slab(g, f, 0.6, FRIEZE + 1.5, f.len - 0.6, TOP - 1, 0.14, 0.2, 'lrtb'); }
  });
  g.use(HALL.roof); for (const [a, b, c, d] of TOWERS) { g.cap(ringRect(a, b, c, d), TOP - 0.55); for (const f of Face.ring(ringRect(a, b, c, d))) { g.use(C.panel); g.quad(f.p(f.len, TOP - 0.55, -0.4), f.p(0, TOP - 0.55, -0.4), f.p(0, TOP, -0.4), f.p(f.len, TOP, -0.4)); } g.use(HALL.roof); }
  // narrow links between them, boxes with machines on top
  g.use(C.panel); for (const [a, b, c, d, y] of [[-1.3, 9, 1.9, 36, 32.5], [42.5, 21, 47.7, 48, 32.5], [-9.5, 16, -1.6, 24, 40.5], [24, 26.5, 30.5, 34, 38], [58, 34, 72, 45, 37]] as const) g.extrude(ringRect(a, b, c, d), y > 33 ? TOP - 0.6 : 0, y, { bottom: false });
}

/** Ribs on one bay of a storey: two rows of upright bars of all lengths above the window and beside it, deep fins along its edges. */
function ribs(seed: number, window: boolean, hi: boolean): Geo {
  const g = new Geo(), f = F(-BAY / 2, 0, BAY / 2, 0); g.use(C.rib); const bar = (u: number, w: number, v0: number, v1: number, d: number): void => { slab(g, f, u, v0, u + w, v1, 0, d, hi ? '' : 'b'); }, h = (i: number, k: number): number => hash(seed * 31.7 + i, k * 3.3);
  const n = hi ? 13 : 7; for (let i = 0; i < n; i++) { const u = ((i + 0.12 + 0.3 * h(i, 1)) * BAY) / n, w = (hi ? 0.13 : 0.24) + 0.09 * h(i, 2), mid = 3.02 + 0.5 * (h(i, 3) - 0.5); if (h(i, 4) > 0.12) bar(u, w, mid + 0.05, 3.98 - 0.35 * h(i, 5) ** 2, 0.13 + 0.17 * h(i, 6)); if (h(i, 7) > 0.18) bar(u + 0.04 * (h(i, 8) - 0.5), w, 2.32 + 0.34 * h(i, 9) ** 2, mid - 0.05, 0.11 + 0.17 * h(i, 10)); }
  const c = BAY / 2; if (window) { for (const e of [-1.27, 0, 1.27]) bar(c + e - (e ? 0.09 : 0.07), e ? 0.18 : 0.14, 0.32, 2.3, e ? 0.36 : 0.2); g.use(C.smooth); slab(g, f, c - 1.18, 0.34, c + 1.18, 0.5, 0, 0.3); g.use(C.rib); if (hi) for (const s of [-1, 1]) for (let i = 0; i < 2; i++) { const u = c + s * (1.52 + i * 0.27) - 0.07; bar(u, 0.14, 0.1 + 0.4 * h(i + s, 11), 2.1 - 0.5 * h(i + s, 12), 0.1 + 0.16 * h(i + s, 13)); } }
  else for (let i = 0; i < n; i++) { const u = ((i + 0.12 + 0.3 * h(i, 14)) * BAY) / n; if (h(i, 15) > 0.15) bar(u, (hi ? 0.13 : 0.24) + 0.08 * h(i, 16), 0.1 + 0.5 * h(i, 17) ** 2, 2.2 - 0.6 * h(i, 18) ** 2, 0.1 + 0.18 * h(i, 19)); }
  return clean(g);
}
/** The frieze: frames and half frames of concrete, with slots between them. */
function frieze(hi: boolean): Geo { const g = new Geo(), f = F(-BAY / 2, 0, BAY / 2, 0); g.use(C.rib); for (let r = 0; r < 3; r++) for (let i = 0; i < (hi ? 6 : 4); i++) { const n = hi ? 6 : 4, h = (k: number): number => hash(r * 9.1 + i * 2.3, k * 1.9), u = ((i + 0.1 + 0.25 * h(1)) * BAY) / n, w = 0.3 + 0.3 * h(2), v = 1.35 + r * 1.02 + 0.3 * (h(3) - 0.5), t = 0.62 + 0.45 * h(4), d = 0.14 + 0.18 * h(5); slab(g, f, u, v, u + 0.12, v + t, 0, d); slab(g, f, u + w, v, u + w + 0.12, v + t * 0.8, 0, d); if (h(6) > 0.35) slab(g, f, u + 0.12, v + t - 0.14, u + w, v + t, 0, d * 0.9, 'lr'); if (h(7) > 0.5) slab(g, f, u + 0.12, v, u + w, v + 0.12, 0, d * 0.9, 'lr'); } return clean(g); }
/** The balcony before the bridge: open work of the same bars. */
function balcony(hi: boolean): Geo { const g = new Geo(), f = F(-BAY / 2, 0, BAY / 2, 0), n = hi ? 15 : 8; g.use(C.rib); for (let i = 0; i < n; i++) { const h = (k: number): number => hash(i * 5.7, k * 2.1), u = ((i + 0.15 + 0.25 * h(1)) * BAY) / n; slab(g, f, u, 0.12 + 0.25 * h(2), u + 0.13, 1.85 - 0.3 * h(3), 0, 0.12 + 0.16 * h(4), hi ? '' : 'b'); if (hi && h(5) > 0.6) slab(g, f, u + 0.13, 0.95, u + 0.3, 1.1, 0, 0.12); } return clean(g); }

/** Blank wall of tall panels: upright joints come with the material, level ones here. */
function blank(g: Geo, hi: boolean, f: Face, y0: number, y1: number, step = 3.15): void { g.use(C.panel); sheet(g, f, rect(0, y0, f.len, y1)); if (hi) { g.use(C.joint); for (let v = y0 + step; v < y1 - 0.8; v += step) { g.quad(f.p(0, v - 0.014, 0.005), f.p(f.len, v - 0.014, 0.005), f.p(f.len, v + 0.014, 0.005), f.p(0, v + 0.014, 0.005)); } } g.use(HALL.lead); slab(g, f, -0.04, y1, f.len + 0.04, y1 + 0.12, -0.5, 0.05); if (hi) g.quad(f.p(f.len, y1, -0.5), f.p(0, y1, -0.5), f.p(0, y1 + 0.12, -0.5), f.p(f.len, y1 + 0.12, -0.5)); }
/** Level bands of windows between broad short piers. */
function ribbon(g: Geo, hi: boolean, f: Face, a: number, b: number, top: number, bay: number): void { const n = Math.max(1, Math.round((b - a) / bay)); g.use(C.panel); const V = [1.25, 5.45, 9.65]; let y = 0.05; for (const v of V) { slab(g, f, a, y, b, v, -0.45, 0, y > 1 ? '' : 'b'); y = v + 1.4; } slab(g, f, a, y, b, top, -0.45, 0, ''); for (const [r, v] of V.entries()) for (let i = 0; i < n; i++) { const u0 = lerp(a, b, i / n) + (i ? 0.45 : 0), u1 = lerp(a, b, (i + 1) / n) - 0.45, m = Math.max(1, Math.round((u1 - u0) / 2)); g.use(C.panel); slab(g, f, u1, v, u1 + (i < n - 1 ? 0.9 : 0.45), v + 1.4, -0.45, -0.06, 'tb'); if (!i) slab(g, f, a, v, a + 0.02, v + 1.4, -0.45, -0.06, 'tb'); for (let k = 0; k < m; k++) { const p = lerp(u0, u1, k / m), q = lerp(u0, u1, (k + 1) / m); g.use(litGlass(hash(p + r, v) * 0.8 + 0.1)); g.quad(f.p(p, v, -0.42), f.p(q, v, -0.42), f.p(q, v + 1.4, -0.42), f.p(p, v + 1.4, -0.42)); if (hi && k) { g.use(L.frameDark); slab(g, f, p - 0.03, v, p + 0.03, v + 1.4, -0.42, -0.36, 'tb'); } } } }

function wing(g: Geo, hi: boolean): void {
  const H = 12.9; { const f = F(-38.3, -37.9, -83.9, -37.9); ribbon(g, hi, f, 0, f.len, H, 9.2); } { const f = F(-83.9, -37.9, -83.9, -32.9); ribbon(g, hi, f, 0, f.len, H, 5); }
  for (const f of [F(-83.9, -32.9, -88.7, -32.9), F(-88.7, 26.3, -85, 26.3), F(-47.3, 33.9, -47.3, 37.8), F(-47.3, 37.8, -38.8, 37.8)]) blank(g, hi, f, 0, H); { const f = F(-85, 26.3, -85, 33.9); ribbon(g, hi, f, 0, f.len, H, 8); }
  { const f = F(-85, 33.9, -47.3, 33.9); blank(g, hi, f, 0, H); for (const u of [4.4, 6.4, 10.6, 13, 15.4]) { g.use(GL.dim); g.quad(f.p(u - 0.45, 10.1, 0.012), f.p(u + 0.45, 10.1, 0.012), f.p(u + 0.45, 11, 0.012), f.p(u - 0.45, 11, 0.012)); if (hi) { g.use(C.joint); slab(g, f, u - 0.5, 11, u + 0.5, 11.06, 0, 0.04); } } }
  { const f = F(-88.7, -32.9, -88.7, 26.3), m = f.len / 2; blank(g, hi, f, 0, H); for (const v of [1, 5.2, 9.4]) { g.use(GL.dim); g.quad(f.p(m - 3, v, 0.012), f.p(m + 3, v, 0.012), f.p(m + 3, v + 2.4, 0.012), f.p(m - 3, v + 2.4, 0.012)); if (v > 2) { g.use(C.smooth); slab(g, f, m - 3.4, v - 0.35, m + 3.4, v + 0.95, 0, 1.3, ''); } } for (const e of [[0, 6.5], [f.len - 6.5, f.len]] as const) { g.use(C.panel); slab(g, f, e[0], 0.05, e[1], H + 0.6, 0, 1.1, 'b'); } }
  // stair tower at the entrance, grooved in level lines
  { const f = F(-27.4, -39, -38.4, -39); for (const q of [f, F(-38.4, -39, -38.4, -37.5), F(-27.4, -34, -27.4, -39)]) blank(g, hi, q, 0, 14.6, 4.4); if (hi) { g.use(C.joint); for (let i = 0; i < 9; i++) { const v = 1.5 + i * 1.45; g.quad(f.p(0.6, v, 0.006), f.p(f.len - 0.6, v, 0.006), f.p(f.len - 0.6, v + 0.03, 0.006), f.p(0.6, v + 0.03, 0.006)); } } g.use(HALL.roof); g.cap(ringRect(-38.4, -39, -27.4, -20), 14.6); blank(g, hi, F(-27.4, -20, -27.4, -34), 9.6, 14.6, 9); blank(g, hi, F(-38.4, -37.5, -38.4, -20), H - 0.5, 14.6, 9); blank(g, hi, F(-38.4, -20, -27.4, -20), 9.6, 14.6, 9); }
  g.use(HALL.roof); g.cap([-83.9, -37.9, -83.9, -32.9, -88.7, -32.9, -88.7, 26.3, -85, 26.3, -85, 33.9, -47.3, 33.9, -47.3, 37.8, -27.5, 37.8, -27.5, -37.9], H);
  for (const f of Face.ring(ringRect(-72.3, -26.6, -40, 21.5))) blank(g, hi, f, H - 0.6, 18.6, 9); g.use(HALL.roof); g.cap(ringRect(-72.3, -26.6, -40, 21.5), 18.6); g.use(C.smooth); g.box(-60, 19.7, 0, 6, 2.2, 9, 'y');
}

/** Auditorium: three blank blocks side by side, tall slots between fins towards the terrace. */
function auditorium(g: Geo, hi: boolean): void {
  const R = [[-6.7, -60, -6.7, -46.6, 11.6], [-6.7, -46.6, -2.4, -46.6, 11.6], [-2.4, -46.6, -2.4, -34, 11.2], [32, -34, 32, -38.8, 11.4], [32, -38.8, 29.5, -38.8, 11.4], [29.5, -38.8, 29.5, -58.1, 11.6], [29.5, -58.1, 24.8, -60, 11.6], [24.8, -60, 9, -61.3, 11.9], [9, -61.3, -6.7, -60, 11.9]] as const;
  for (const [a, b, c, d, y] of R) { const q = F(a, b, c, d); blank(g, hi, q, 0, y); if (y > 11.2) { g.use(C.panel); g.quad(q.p(q.len, 11.2, -0.5), q.p(0, 11.2, -0.5), q.p(0, y, -0.5), q.p(q.len, y, -0.5)); } } g.use(C.void); g.box(-6.68, 5.4, -46.4, 0.7, 10.6, 0.5, 'y'); g.use(HALL.roof); g.cap([-6.7, -60, -6.7, -46.6, -2.4, -46.6, -2.4, -34, 32, -34, 32, -38.8, 29.5, -38.8, 29.5, -58.1, 24.8, -60, 9, -61.3], 11.2);
  const f = F(-2.4, -34, 32, -34); blank(g, hi, f, 0, 11.4); g.quad(f.p(f.len, 11.2, -0.5), f.p(0, 11.2, -0.5), f.p(0, 11.4, -0.5), f.p(f.len, 11.4, -0.5)); for (const v of [1.4, 6]) for (let i = 0; i < 14; i++) { const u = 5 + i * 1.32; g.use(GL.dim); g.quad(f.p(u, v, 0.012), f.p(u + 0.36, v, 0.012), f.p(u + 0.36, v + 2.6, 0.012), f.p(u, v + 2.6, 0.012)); g.use(C.smooth); for (const e of [-0.2, 0.36]) slab(g, f, u + e, v - 0.25, u + e + 0.2, v + 2.7, 0, hi ? 0.42 : 0.3, hi ? '' : 'lrtb'); }
}

/** Entrance: a storey on columns, its balcony, its long window, the name on the beam; behind it the hall. */
function entrance(g: Geo, hi: boolean): void {
  const x0 = -27.4, x1 = -2.4, z0 = -34, z1 = -23.6, UP = 0.98, f = F(x1, z0, x0, z0), b = F(x0, z1, x1, z1); g.use(C.smooth); g.box((x0 + x1) / 2, 4.55, (z0 + z1) / 2, x1 - x0, 0.5, z1 - z0, ''); for (const q of [f, b]) { g.use(C.smooth); slab(g, q, 0, 4.3, q.len, 6.35, 0, 0.9, 'lr'); g.quad(q.p(0, 6.35, 0), q.p(q.len, 6.35, 0), q.p(q.len, 6.35, -0.36), q.p(0, 6.35, -0.36)); slab(g, q, 0, 7.9, q.len, 9.6, -0.5, 0.05, 'lr'); const m = 4; for (let i = 0; i <= m; i++) { const u = lerp(0.35, q.len - 0.35, i / m); slab(g, q, u - 0.35, 6.35, u + 0.35, 7.9, -0.5, 0, 'tb'); } for (let i = 0; i < 12; i++) { const u = (i * q.len) / 12; g.use(litGlass(hash(i, q.nz))); g.quad(q.p(u, 6.35, -0.35), q.p(u + q.len / 12, 6.35, -0.35), q.p(u + q.len / 12, 7.9, -0.35), q.p(u, 7.9, -0.35)); if (hi) { g.use(L.frameDark); slab(g, q, u - 0.03, 6.35, u + 0.03, 7.9, -0.35, -0.28, 'tb'); } } }
  { const e = F(x1, z1, x1, z0); g.use(C.panel); sheet(g, e, rect(-0.9, 4.3, e.len + 0.9, 9.6)); g.quad(e.p(0, 6.35, 0), e.p(-0.9, 6.35, 0), e.p(-0.9, 9.6, 0), e.p(0, 9.6, 0)); }
  if (hi) { const s = f.sub(0, f.len, 0, 0.06); g.use(L.frameDark); text(g, s, 'TEMERTY FACULTY OF MEDICINE', f.len / 2, 8.45, 0.62, { center: true, depth: 0.07 }); } g.use(HALL.roof); g.cap(ringRect(x0, z0, x1, z1), 9.59); g.use(C.smooth); for (const x of [-23, -17, -11, -5]) for (const z of [-32.6, -25]) g.box(x, (4.3 + UP) / 2, z, 0.62, 4.3 - UP, 0.62, 'yY');
  // hall behind the passage, glass below, panels above
  for (const q of Face.ring(ringRect(-27.5, -20.8, 15.9, -0.3))) { g.use(C.panel); slab(g, q, 0, 4.3, q.len, 9.6, -0.5, 0.05, 'lr'); const m = Math.round(q.len / 6); for (let i = 0; i <= m; i++) { const u = lerp(0.4, q.len - 0.4, i / m); g.use(C.smooth); slab(g, q, u - 0.4, 0, u + 0.4, 4.3, -0.5, 0, 'tb'); } for (let i = 0; i < m * 2; i++) { const u = (i * q.len) / (m * 2); g.use(GL.lobby); g.quad(q.p(u, 0.1, -0.3), q.p(u + q.len / m / 2, 0.1, -0.3), q.p(u + q.len / m / 2, 4.3, -0.3), q.p(u, 4.3, -0.3)); } } g.use(HALL.roof); g.cap(ringRect(-27.5, -20.8, 15.9, -0.3), 9.59); g.use(C.panel); g.box(-15, 7.2, -22.2, 24.8, 4.8, 3, 'y');
  // floor of the passage, broad steps between terraces of granite, a gentle way down at the back
  g.use(C.granite); g.extrude(ringRect(x0, -36.2, x1, -22), 0.05, UP, { bottom: false }); { const s = F(x1, -36.2, x0, -36.2), a = 8.2, c = 21.6; steps(g, s, a, c, 0.15, 6, (UP - 0.15) / 6, 0.36, 0); for (const [u0, u1] of [[0, a], [c, s.len]] as const) { slab(g, s, u0, 0.05, u1, 0.62, 0, 2.2, 'b'); slab(g, s, u0, 0.62, u1, UP + 0.38, 0, 1.1, 'b'); } if (hi) { g.use(L.frameDark); for (const u of [a + 0.3, lerp(a, c, 0.25), (a + c) / 2, lerp(a, c, 0.75), c - 0.3]) for (const [d0, d1] of [[0, 2.1]] as const) { const p = s.p(u, UP + 0.92, d0), q = s.p(u, 1.07, d1); g.tube([[p[0], UP, p[2]], p, q, [q[0], 0.16, q[2]]], 0.022, 6); } } }
  { const s = F(x0, -22, x1, -22); g.use(C.granite); for (let i = 0; i < 5; i++) { slab(g, s, 0, 0.05, s.len, UP - (i + 1) * ((UP - 0.16) / 6), i * 0.18, (i + 1) * 0.18, 'b'); } }
}

/** "Helix of Life": six strips of concrete round an open middle. At every joint they stand side by side like a tube, half way between two joints each has turned its edge outwards. */
function helix(g: Geo, hi: boolean, x: number, z: number): void {
  const T = new Geo().use(C.art), N = 6, TIER = 1.95, n = hi ? 8 : 3, m = hi ? 3 : 1, r = 0.7, w = 0.36, t = 0.035;
  for (let k = 0; k < N; k++) {
    const a = ((k + 0.25) / N) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), extra = k % 2 ? 0.16 : 0, ring = (i: number): V3[] => { const y = (i / n) * TIER, q = (k % 2 ? -1 : 1) * (i / n) * Math.PI, last = i === n * 3 ? extra : 0, R = r - 0.17 * Math.sin(q) ** 2, ux = -s * Math.cos(q) + c * Math.sin(q), uz = c * Math.cos(q) + s * Math.sin(q), vx = uz, vz = -ux; const row = (v: number): V2[] => Array.from({ length: m + 1 }, (_, i): V2 => [lerp(-w, w, i / m), v]); return [...row(-t), ...row(t).reverse()].map(([u, v]): V3 => [x + c * R + ux * u + vx * v, 0.1 + y + last * (u > 0 ? 1 : 0.35), z + s * R + uz * u + vz * v]); };
    for (let i = 0; i < n * 3; i++) { const A = ring(i), B = ring(i + 1); const M = A.length; for (let e = 0; e < M; e++) { if (!hi && e % 2) continue; const f = (e + 1) % M; T.quad(A[e]!, A[f]!, B[f]!, B[e]!); } } if (hi) { const B = ring(n * 3); for (let e = 0; e < m; e++) T.quad(B[e]!, B[e + 1]!, B[2 * m - e]!, B[2 * m + 1 - e]!); }
  }
  g.append(T.smooth(40)); if (hi) { g.use(C.joint); for (const v of [1, 2]) for (let k = 0; k < N; k++) { const a = ((k + 0.25) / N) * Math.PI * 2, f = Face.from(x + Math.cos(a) * (r + t) + Math.sin(a) * w, z + Math.sin(a) * (r + t) - Math.cos(a) * w, x + Math.cos(a) * (r + t) - Math.sin(a) * w, z + Math.sin(a) * (r + t) + Math.cos(a) * w); sheet(g, f.nx * Math.cos(a) + f.nz * Math.sin(a) > 0 ? f : f.back(), rect(0.02, 0.1 + v * TIER - 0.012, 2 * w - 0.02, 0.1 + v * TIER + 0.012), [], 0.012); } }
}

function build(hi: boolean): Geo { const g = new Geo(); towers(g, hi); wing(g, hi); auditorium(g, hi); entrance(g, hi); helix(g, hi, -230.2 - OX, 800.6 - OZ); return clean(g); }

function pieces(): Piece[] {
  const A: [number, number, number, number][][] = [[], [], [], []], Z: [number, number, number, number][] = [], yaw = (f: Face): number => Math.atan2(f.nx, f.nz); sides().forEach(({ f, n, w }, s) => { for (let i = 0; i < n; i++) { const c = 0.4 + (i + 0.5) * w; for (let r = 0; r < ROWS; r++) { const p = f.p(c, 0, 0), b = blind(s, i, n), k = (b ? 2 : 0) + (hash(c + s * 3, r) > 0.5 ? 1 : 0); A[k]!.push([p[0], BASE + r * PITCH, p[2], yaw(f)]); } const q = f.p(c, 0, 0.14); Z.push([q[0], FRIEZE, q[2], yaw(f)]); } });
  const B: [number, number, number, number][] = []; for (const f of [F(-2.4, -34, -27.4, -34), F(-27.4, -23.6, -2.4, -23.6)]) for (let i = 0; i < 6; i++) { const p = f.p(((i + 0.5) * f.len) / 6, 4.38, 0.9); B.push([p[0], p[1], p[2], yaw(f)]); }
  return [...A.map((at, k): Piece => ({ id: `uoft-ms-rib-${k}`, lods: [ribs(k + 1, k < 2, true), ribs(k + 1, k < 2, false)], lodDist: [45], maxDist: 170, at })), { id: 'uoft-ms-frieze', lods: [frieze(true), frieze(false)], lodDist: [60], maxDist: 190, at: Z }, { id: 'uoft-ms-balcony', lods: [balcony(true), balcony(false)], lodDist: [50], maxDist: 160, at: B }];
}

const w = (r: readonly number[]): number[] => r.map((v, i) => v + (i % 2 ? OZ : OX)), box = (a: number, b: number, c: number, d: number): number[] => w(ringRect(a, b, c, d));
export const medicalSciences: LandmarkDef = {
  id: 'uoft-medical', name: 'Medical Sciences Building',
  blurb: 'A sculptor was asked in 1965 to cover a building the size of three city blocks. He cast the window posts into concrete bars, shuffled them, and no two storeys look alike.',
  x: OX, z: OZ, yaw: 0, clear: [box(-89.5, -39.5, -27, 38.5), /* the storeys over the entrance, which the newer survey has as a piece of its own */ box(-28, -39.5, -7, -21), box(-28, -21, 46, 50.5), box(-8, -61.5, 33, -21), box(45, 19, 89, 60.5)], view: lookFrom(-222, 792, -214, 830),
  build() {
    const lights: PropLight[] = [[-20, -29], [-10, -29]].map(([x, z]): PropLight => ({ pos: [x!, 4.1, z!], color: [1, 0.88, 0.7], intensity: 12, range: 10, dir: [0, -1, 0], cone: 1.2 }));
    return { geo: build(true), far: build(false), lights, pieces: pieces(), solid: [box(-83.9, -37.9, -27.5, 33.9), box(-89.8, -32.9, -83.9, 26.3), box(-38.4, -39, -27.4, -20), ...TOWERS.map(([a, b, c, d]) => box(a, b, c, d)), box(-27.5, -20.8, 15.9, -0.3), box(-2.4, -60, 29.5, -34), box(-6.7, -60, -2.4, -46.6)], loose: [[-230.2, 800.6, 0.95], ...[-23, -17, -11, -5].flatMap((x) => [-32.6, -25].map((z) => [x + OX, z + OZ, 0.45] as const))] };
  },
};
