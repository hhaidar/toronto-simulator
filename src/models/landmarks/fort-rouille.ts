/**
 * The pillar of 1887 where the French Fort Rouillé, also called Fort Toronto, stood from 1751 to 1759, with two guns and a mortar beside it. Place from OpenStreetMap (node 1816990585), height of
 * thirty feet and shape after three photos on Wikimedia Commons (docs/credits/landmarks.md); how the guns stand is read off the same photos, roughly.
 */
import { Geo, m4, type V3 } from '../../core/geo.ts';
import { defineMaterial } from '../../core/materials.ts';
import { lookFrom } from './kit.ts';
import { turnedRing } from './peace-memorial.ts';
import type { LandmarkBuild, LandmarkDef } from './types.ts';

const X = -3807.9, Z = 753.2, UP = 0.15;
const TONES = [[0.41, 0.31, 0.24], [0.5, 0.385, 0.285], [0.34, 0.26, 0.215]].map((c, i) => defineMaterial(`lm.fr.stone${i}`, { color: c as [number, number, number], rough: 0.92, tex: 'granite', texSize: 1.2 })), PLAQUE = defineMaterial('lm.fr.plaque', { color: [0.09, 0.2, 0.36], rough: 0.4 }), GOLD = defineMaterial('lm.fr.rim', { color: [0.6, 0.47, 0.2], rough: 0.4, metal: 0.6 }), IRON = defineMaterial('lm.fr.iron', { color: [0.045, 0.045, 0.05], rough: 0.45, metal: 0.5 }), GREY = defineMaterial('lm.fr.carriage', { color: [0.5, 0.52, 0.52], rough: 0.7 }), SLAB = defineMaterial('lm.fr.slab', { color: [0.55, 0.53, 0.5], rough: 0.95, tex: 'concrete' });
/** Four-sided pieces: half width and height, from below. */
const FOOT: readonly (readonly [number, number])[] = [[1.72, 0], [1.68, 0.3], [1.12, 0.78], [1.02, 0.84], [0.96, 1.72], [1.1, 1.78], [1.1, 1.98], [0.98, 2.14], [0.93, 2.3], [0.72, 2.75]];
function square(g: Geo, p: typeof FOOT, m: (i: number) => number): void { for (let i = 0; i + 1 < p.length; i++) { const [a, y] = p[i]!, [b, z] = p[i + 1]!; g.use(m(i)); for (let k = 0; k < 4; k++) { const c = [1, 0, -1, 0][k]!, s = [0, 1, 0, -1][k]!, P = (u: number, d: number, h: number): V3 => [c * u + s * d, h, -s * u + c * d]; g.quad(P(-a, a, y), P(a, a, y), P(b, b, z), P(-b, b, z)); } } }
/** A gun of `L` metres on a ship's carriage, muzzle to -z, raised a little. */
function gun(hi: boolean, L: number): Geo {
  const g = new Geo(), t = new Geo(), n = hi ? 18 : 7; t.use(IRON); turnedRing(t, [[0, -0.12], [0.07, -0.08], [0.05, 0], [0.24, 0.02], [0.25, 0.1], [0.23, L * 0.35], [0.19, L * 0.36], [0.15, L * 0.92], [0.2, L * 0.97], [0.18, L], [0.085, L], [0.085, L - 0.3], [0, L - 0.3]], n); g.append(t, m4.mul(m4.translate(0, 0.95, L * 0.36), m4.rotX(-Math.PI / 2 + 0.09)));
  g.use(IRON); g.cylinder([-0.34, 0.98, -0.06], [0.34, 0.98, -0.06], 0.07, 0.07, hi ? 10 : 5); g.use(GREY); for (const s of [-1, 1]) { g.box(s * 0.27, 0.72, -0.12, 0.11, 0.5, 0.62); g.box(s * 0.27, 0.6, 0.4, 0.11, 0.4, 0.42); g.box(s * 0.27, 0.5, 0.8, 0.11, 0.26, 0.4); } for (const z of [-0.25, 0.75]) { g.use(GREY); g.box(0, 0.26, z, 0.9, 0.14, 0.16); g.use(IRON); for (const s of [-1, 1]) g.cylinder([s * 0.4, 0.23, z], [s * 0.52, 0.23, z], 0.2, 0.2, hi ? 14 : 6); } g.use(SLAB); g.box(0, 0.05, 0.25, 1.5, 0.1, 2.4); return g;
}
function mortar(hi: boolean): Geo { const g = new Geo(), t = new Geo(); t.use(IRON); turnedRing(t, [[0, 0], [0.2, 0.02], [0.24, 0.12], [0.24, 0.4], [0.28, 0.44], [0.28, 0.78], [0.31, 0.82], [0.31, 0.9], [0.19, 0.9], [0.17, 0.5], [0, 0.5]], hi ? 18 : 7); g.append(t, m4.mul(m4.translate(0, 0.32, 0.18), m4.rotX(-0.72))); g.use(IRON); for (const s of [-1, 1]) g.box(s * 0.36, 0.3, 0, 0.1, 0.42, 0.9); g.box(0, 0.14, 0, 0.82, 0.16, 1.1); g.use(SLAB); g.box(0, 0.04, 0, 1.3, 0.08, 1.5); return g; }
function make(hi: boolean): Geo {
  const g = new Geo(), o = new Geo(), tone = (i: number): number => TONES[[0, 2, 1, 0, 1, 2, 0, 2, 1][i % 9]!]!; square(o, FOOT, tone);
  const n = hi ? 28 : 8, C = hi ? 11 : 1, r = (y: number): number => 0.84 - ((y - 2.3) / 6.05) * 0.46, y0 = 2.3; for (let i = 0; i < C; i++) { const a = y0 + (6.05 * i) / C, b = y0 + (6.05 * (i + 1)) / C; o.use(tone(i * 2 + 1)); turnedRing(o, hi ? [[r(a) - 0.012, a], [r(a) - 0.002, a + 0.015], [r(b) - 0.002, b - 0.015], [r(b) - 0.012, b]] : [[r(a), a], [r(b), b]], n); } o.use(TONES[2]!); turnedRing(o, [[0.38, 8.35], [0.36, 8.42], [0, 8.95]], hi ? 8 : 4);
  for (const k of [0, 1]) { const c = k ? 0 : 1, s = k ? 1 : 0, P = (u: number, y: number, d: number): V3 => [c * u + s * d, y, -s * u + c * d], w = 0.58, d = (y: number): number => 1.02 - ((y - 0.84) / 0.88) * 0.06 + 0.02; for (const [m, e, q] of [[GOLD, 0, 0], [PLAQUE, 0.03, 0.006]] as const) { o.use(m); o.quad(P(-w + e, 0.98 + e, d(0.98) + q), P(w - e, 0.98 + e, d(0.98) + q), P(w - e, 1.6 - e, d(1.6) + q), P(-w + e, 1.6 - e, d(1.6) + q)); } }
  o.append(gun(hi, 2.7), m4.trs([4.3, 0, -1.2], -2.3)); o.append(gun(hi, 2.7), m4.trs([-4.2, 0, -1.6], 2.3)); o.append(mortar(hi), m4.trs([1.0, 0, 3.9], Math.PI)); o.use(TONES[0]!); o.cylinder([2.9, 0, 1.6], [2.86, 1.1, 1.58], 0.34, 0.24, hi ? 10 : 5); return g.append(o, m4.translate(0, UP, 0));
}
const build = (): LandmarkBuild => ({ geo: make(true), far: make(false), solid: [[X - 1.7, Z - 1.7, X - 1.7, Z + 1.7, X + 1.7, Z + 1.7, X + 1.7, Z - 1.7]], loose: [[X + 4.3, Z - 1.2, 1], [X - 4.2, Z - 1.6, 1], [X + 1, Z + 3.9, 0.7], [X + 2.9, Z + 1.6, 0.35]], lights: [] });
export const fortRouille: LandmarkDef = {
  id: 'fort-rouille', name: 'Fort Rouillé Monument', blurb: 'Here stood Fort Rouillé, the French trading post of 1751 that was also called Fort Toronto. Its garrison burned it down in 1759.',
  x: X, z: Z, yaw: 0, clear: [], view: lookFrom(-3806, 768, X, Z), build,
};
