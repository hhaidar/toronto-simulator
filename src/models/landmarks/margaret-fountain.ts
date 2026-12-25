/**
 * Princess Margaret Fountain before the Queen Elizabeth Building (1958): two shallow bowls one above the other, the lower on slanting fins, water falling as a curtain from both rims.
 * Middle and basin from OpenStreetMap (way 944058971); the shape and, from people beside it, the size after a photo on Wikimedia Commons (docs/credits/landmarks.md).
 */
import { Geo, type V3 } from '../../core/geo.ts';
import { defineMaterial } from '../../core/materials.ts';
import { ride } from '../ride.ts';
import { lookFrom, worldRing } from './kit.ts';
import { SPRAY, turnedRing } from './peace-memorial.ts';
import type { LandmarkBuild, LandmarkDef } from './types.ts';

const X = -3650.38, Z = 599.49, R = 6.45, WET = 0.17;
const SHELL = defineMaterial('lm.mf.shell', { color: [0.72, 0.66, 0.5], rough: 0.7, tex: 'concrete' }), WATER = defineMaterial('lm.mf.water', { color: [0.12, 0.16, 0.15], rough: 0.05, coat: 0.5, noSnow: true });
/** Radius of the rim, its height, depth of the bowl. */
const LOW = [3.6, 2.45, 0.95] as const, HIGH = [1.95, 3.6, 0.6] as const;
function make(hi: boolean): Geo {
  const g = new Geo(), n = hi ? 64 : 24;
  g.use(SHELL); turnedRing(g, [[R + 0.42, 0], [R + 0.42, 0.44], [R + 0.38, 0.5], [R + 0.02, 0.5], [R - 0.02, 0.46], [R - 0.02, 0]], n);
  for (const [r, y, d] of [LOW, HIGH]) { g.use(SHELL); turnedRing(g, [[0, y - d], [r * 0.45, y - d], [r * 0.8, y - d * 0.62], [r - 0.06, y - 0.24], [r, y - 0.2], [r, y], [r - 0.14, y], [r - 0.16, y - 0.1]], n); g.use(WATER); turnedRing(g, [[r - 0.15, y - 0.045], [0, y - 0.045]], n); }
  g.use(SHELL); turnedRing(g, [[0.8, LOW[1] - 0.1], [0.62, HIGH[1] - 0.55]], hi ? 24 : 8); turnedRing(g, [[1.5, 0], [1.1, LOW[1] - 0.9]], hi ? 32 : 10);
  for (let k = 0; k < 10; k++) { const a = (k / 10) * 2 * Math.PI, c = Math.sin(a), s = Math.cos(a), P = (r: number, y: number, t: number): V3 => [c * r + s * t, y, s * r - c * t], w = 0.13, p: [number, number][] = [[2.9, 0], [2.3, 0], [1.7, LOW[1] - 0.8], [2.75, LOW[1] - 0.5]]; // fins that lean outwards towards the foot
    for (let i = 0; i < 4; i++) { const u = p[i]!, v = p[(i + 1) % 4]!; g.quad(P(u[0], u[1], w), P(u[0], u[1], -w), P(v[0], v[1], -w), P(v[0], v[1], w)); } g.quad(P(...p[0]!, -w), P(...p[1]!, -w), P(...p[2]!, -w), P(...p[3]!, -w)); g.quad(P(...p[3]!, w), P(...p[2]!, w), P(...p[1]!, w), P(...p[0]!, w)); }
  // the curtains: many narrow falls side by side, a little uneven; none in the cold
  g.beginPart(ride({ how: 'warm', pivot: [0, 0, 0] })); g.use(SPRAY);
  for (const [r, top, foot] of [[HIGH[0] + 0.03, HIGH[1] - 0.02, LOW[1] - 0.05], [LOW[0] + 0.03, LOW[1] - 0.02, WET]] as const) { const N = Math.round((hi ? 21 : 6) * r); for (let k = 0; k < N; k++) { const a = (k / N) * 2 * Math.PI, half = ((Math.PI / N) * (0.95 + 0.3 * Math.sin(k * 2.7))), P = (q: number, t: number): V3 => { const o = r + 0.3 * Math.sqrt(t) * (r / 3.6); return [Math.sin(a + q * half) * o, top + (foot - top) * t, Math.cos(a + q * half) * o]; };
    for (let i = 0; i < 3; i++) { const t0 = (i / 3) ** 1.5, t1 = ((i + 1) / 3) ** 1.5, v = 0.1 + 0.13 * i + (k % 5) * 0.04, uv = [[0, v + 0.13], [1, v + 0.13], [1, v], [0, v]] as [[number, number], [number, number], [number, number], [number, number]]; g.quad(P(-1, t1), P(1, t1), P(1, t0), P(-1, t0), uv); } } }
  g.endPart(); return g;
}
function build(): LandmarkBuild {
  const ring = Array.from({ length: 20 }, (_, i) => { const a = (-i / 20) * 2 * Math.PI; return [Math.cos(a) * (R + 0.42), Math.sin(a) * (R + 0.42)]; }).flat();
  return { geo: make(true), far: make(false), solid: [worldRing(X, Z, 0)(ring)], lights: [{ pos: [0, 0.9, 3.1], color: [1, 0.85, 0.62], intensity: 22, range: 9 }, { pos: [0, 0.9, -3.1], color: [1, 0.85, 0.62], intensity: 22, range: 9 }] };
}
export const margaretFountain: LandmarkDef = {
  id: 'margaret-fountain', name: 'Princess Margaret Fountain', blurb: 'Two bowls, one above the other, with water falling from both rims, in a ring of flowers and flags. Princess Margaret opened it at the Exhibition of 1958.',
  x: X, z: Z, yaw: 0, clear: [[X - 4, Z - 4, X - 4, Z + 4, X + 4, Z + 4, X + 4, Z - 4]], view: lookFrom(-3650, 625, X, Z), build,
};
