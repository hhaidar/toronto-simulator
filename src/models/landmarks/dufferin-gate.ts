/** Dufferin Gate (1959): a parabolic arch over the western entrance of Exhibition Place, a flat ribbon that widens towards its feet, with rows of light bulbs along both edges. Plan from OpenStreetMap, height from its proportions in photos on Wikimedia Commons (docs/credits/landmarks.md). */
import { Geo, type V3 } from '../../core/geo.ts';
import { defineMaterial, Emit } from '../../core/materials.ts';
import { steelDoor } from './door-kit.ts';
import { ccw, Face, lerp, lookFrom, rect, ringRect, sheet, shift, slab } from './kit.ts';
import type { LandmarkBuild, LandmarkDef, PropLight } from './types.ts';

const X = -3852.4, Z = 403, W = 10.85, H = 16.8, UP = 0.15;
const PAINT = defineMaterial('lm.dg.paint', { color: [0.8, 0.74, 0.62], rough: 0.7 }), EDGE = defineMaterial('lm.dg.edge', { color: [0.58, 0.53, 0.44], rough: 0.75 }), WHITE = defineMaterial('lm.dg.white', { color: [0.83, 0.83, 0.8], rough: 0.55 }), ROOF = defineMaterial('lm.dg.roof', { color: [0.3, 0.27, 0.24], rough: 0.8 }), BRICK = defineMaterial('lm.dg.curb', { color: [0.4, 0.29, 0.23], rough: 0.9, tex: 'brick_dark' }), WALL = defineMaterial('lm.dg.wall', { color: [0.68, 0.6, 0.47], rough: 0.85, tex: 'brick_buff' }), DOOR = defineMaterial('lm.dg.door', { color: [0.2, 0.22, 0.23], rough: 0.4 }), SHRUB = defineMaterial('lm.dg.shrub', { color: [0.15, 0.24, 0.09], rough: 0.9, translucent: 0.2 }), BULB = defineMaterial('lm.dg.bulb', { color: [0.9, 0.86, 0.74], rough: 0.25, emissive: [1, 0.78, 0.42], emit: 9, channel: Emit.Night, noSnow: true });

/** Low buildings of the ticket gates on both sides, one storey (OpenStreetMap), and how far the flat roofs reach from the arch to them: world metres from the arch. The massing of the City's data shows them as walls of 9 to 10 m; photographs show nothing above the flat roofs. */
const HOUSES = [{ s: -1, ring: [-22.6, -11.2, -64.9, -8.2, -64.2, 2.2, -56.4, 1.6, -56.2, 4.2, -32.5, 2.4, -22.6, 2.4], end: 22.6 }, { s: 1, ring: [47.1, -16.3, 24.3, -14.5, 23.9, 3.6, 46.5, 0], end: 24.2 }] as const, LOW = 3.9;

/** Point of the outer line at x, the direction out of the arch there, how wide and how thick the ribbon is. */
const line = (x: number): { p: [number, number]; n: [number, number]; w: number; t: number } => { const y = H * (1 - (x / W) ** 2), dx = 1, dy = (-2 * H * x) / (W * W), l = Math.hypot(dx, dy), f = 1 - y / H; return { p: [x, y], n: [-dy / l, dx / l], w: lerp(1.1, 2.8, f ** 1.25) / 2, t: lerp(0.5, 0.85, f) }; };
/** Posts of a flat roof that ends at `end`. */
const POSTS = (end: number): number[] => { const n = Math.round((end - 7.4) / 7.4); return Array.from({ length: n + 1 }, (_, i) => 6.9 + (i / n) * (end - 7.4)); };
/** Places at even steps along the curve. */
const stops = (n: number): number[] => { const fine = Array.from({ length: 801 }, (_, i) => -W + (i / 800) * 2 * W), len = [0]; for (let i = 1; i < fine.length; i++) { const a = line(fine[i - 1]!).p, b = line(fine[i]!).p; len.push(len[i - 1]! + Math.hypot(b[0] - a[0], b[1] - a[1])); } const all = len[800]!; let k = 0; return Array.from({ length: n + 1 }, (_, i) => { const s = (i / n) * all; while (k < 799 && len[k + 1]! < s) k++; return lerp(fine[k]!, fine[k + 1]!, (s - len[k]!) / (len[k + 1]! - len[k]! || 1)); }); };

function model(hi: boolean): Geo {
  const g = new Geo(), xs = stops(hi ? 56 : 18), at = (x: number, out: number, side: number, wide = 0): V3 => { const { p, n, w, t } = line(x); return [p[0] + n[0] * (out ? 0 : -t), p[1] + n[1] * (out ? 0 : -t) + UP - 0.2 * (p[1] <= 0.001 ? 1 : 0), side * (w + wide)]; };
  for (let i = 0; i + 1 < xs.length; i++) { const a = xs[i]!, b = xs[i + 1]!; g.use(PAINT); g.quad(at(a, 1, 1), at(b, 1, 1), at(b, 1, -1), at(a, 1, -1)); g.quad(at(a, 0, -1), at(b, 0, -1), at(b, 0, 1), at(a, 0, 1)); g.use(EDGE); g.quad(at(a, 0, 1), at(b, 0, 1), at(b, 1, 1), at(a, 1, 1)); g.quad(at(b, 0, -1), at(a, 0, -1), at(a, 1, -1), at(b, 1, -1)); }
  if (hi) for (const x of [-7.6, -3.6, 3.6, 7.6, 0]) { const { p, n, w, t } = line(x); g.use(EDGE); g.cylinder([p[0] - n[0] * (t + 0.02), p[1] - n[1] * (t + 0.02) + UP, -w], [p[0] - n[0] * (t + 0.02), p[1] - n[1] * (t + 0.02) + UP, w], 0.05, 0.05, 6); }
  // bulbs: two rows on each edge
  g.use(BULB); const bulbs = stops(hi ? 108 : 26), r = hi ? 0.055 : 0.13; for (const x of bulbs) for (const s of [-1, 1]) for (const o of hi ? [0.12, 0.8] : [0.5]) { const { p, n, w, t } = line(x); if (p[1] < 0.6) continue; g.ellipsoid([p[0] - n[0] * t * o, p[1] - n[1] * t * o + UP, s * (w + 0.06)], [r, r, r], hi ? 6 : 4, hi ? 4 : 2); }
  // flat roofs over the ticket gates, planters round the feet
  for (const { s, ring, end } of HOUSES) { const x = s * 10.6, m = (s * (6.4 + end)) / 2, w = end - 6.4; g.use(WHITE); g.box(m, 3.32 + UP, 0.2, w, 0.1, 4.4); g.use(ROOF); g.box(m, 3.44 + UP, 0.2, w + 0.2, 0.16, 4.6); g.use(WHITE); for (const a of POSTS(end)) for (const b of [-1.7, 2.1]) g.box(s * a, 1.6 + UP, b, 0.14, 3.3, 0.14);
    const path = ccw([...ring]); for (const f of Face.ring(path)) { g.use(WALL); sheet(g, f, rect(0, -0.1, f.len, LOW)); g.use(ROOF); slab(g, f, 0, LOW - 0.28, f.len, LOW + 0.1, 0, 0.08); if (hi && f.len > 9) for (let u = 2.4; u < f.len - 2; u += 4.6) { steelDoor(g, f, u - 0.55, u + 0.55, 0.1, 2.3, { leaf: DOOR, hinge: u % 9.2 < 4.6 ? 'l' : 'r' }); g.use(WHITE); slab(g, f, u - 0.63, 2.3, u + 0.63, 2.38, 0, 0.05); } } g.use(ROOF); g.cap(path, LOW); g.use(BRICK); g.box(x + s * 0.6, 0.3 + UP, 0, 5.4, 0.66, 4.2); g.use(SHRUB); for (let i = 0; i < (hi ? 16 : 4); i++) { const a = i * 2.4, q = 0.35 + 0.12 * Math.sin(i * 7); g.ellipsoid([x + s * 0.6 + Math.cos(a) * 2.1 * ((i % 5) / 6 + 0.25), 0.72 + UP, Math.sin(a) * 1.6 * ((i % 4) / 5 + 0.3)], [q * 1.25, q, q * 1.25], hi ? 7 : 5, hi ? 5 : 3); } }
  return g;
}
function build(): LandmarkBuild {
  const lights: PropLight[] = []; for (const s of [-1, 1]) for (const [x, i] of [[9.6, 20], [6.4, 22], [2.6, 20]] as const) { const { p, n } = line(s * x); lights.push({ pos: [p[0] - n[0] * 1.6, p[1] - n[1] * 1.6, 0], color: [1, 0.78, 0.44], intensity: i, range: 13 }); }
  const solid: number[][] = [], loose: [number, number, number][] = []; for (const { s, ring, end } of HOUSES) { const a = X + s * 10.6 + s * 0.6; solid.push(ringRect(a - 2.7, Z - 2.1, a + 2.7, Z + 2.1), shift([...ring], X, Z)); for (const p of POSTS(end)) for (const q of [-1.7, 2.1]) loose.push([X + s * p, Z + q, 0.12]); } return { geo: model(true), far: model(false), solid, loose, lights };
}
export const dufferinGate: LandmarkDef = {
  id: 'dufferin-gate', name: 'Dufferin Gate', blurb: 'The parabolic arch of 1959 is the third gate at the foot of Dufferin Street. Its bulbs are lit while the Canadian National Exhibition is on, and on many nights besides.',
  x: X, z: Z, yaw: 0, clear: [ringRect(X - 66, Z - 12.5, X - 7, Z + 5), ringRect(X + 8, Z - 17, X + 48, Z + 4.5)], view: lookFrom(X + 4, Z + 34, X, Z), build,
};
