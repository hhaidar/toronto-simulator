/**
 * Bandshell of Exhibition Place (1936): a stage under stepped concrete arches, since the 2020s with a white membrane roof on steel arches in front, benches on the lawn. Outline from
 * OpenStreetMap, the shape after photos on Wikimedia Commons (docs/credits/landmarks.md); the height is worked out from the people in front of it.
 */
import { Geo, type V3 } from '../../core/geo.ts';
import { defineMaterial, Emit } from '../../core/materials.ts';
import { lookFrom, ringRect, worldRing } from './kit.ts';
import type { LandmarkBuild, LandmarkDef, PropLight } from './types.ts';

const X = -3748.4, Z = 713.4, YAW = 0.0632, UP = 0.15;
const SKIN = defineMaterial('lm.bs.skin', { color: [0.82, 0.83, 0.84], rough: 0.6, translucent: 0.3 }), PANEL = defineMaterial('lm.bs.panel', { color: [0.6, 0.53, 0.42], rough: 0.7 }), SHELL = defineMaterial('lm.bs.shell', { color: [0.8, 0.77, 0.68], rough: 0.8 }), STAGE = defineMaterial('lm.bs.stage', { color: [0.55, 0.53, 0.49], rough: 0.88, tex: 'concrete' }), DARK = defineMaterial('lm.bs.dark', { color: [0.03, 0.03, 0.035], rough: 0.85 }), STEEL = defineMaterial('lm.bs.steel', { color: [0.78, 0.79, 0.8], rough: 0.45, metal: 0.3 }), SLAT = defineMaterial('lm.bs.slat', { color: [0.2, 0.17, 0.16], rough: 0.7 }), SPOT = defineMaterial('lm.bs.spot', { color: [0.9, 0.85, 0.7], rough: 0.3, emissive: [1, 0.72, 0.4], emit: 7, channel: Emit.Night });

/** Half width, height and depth of an arch, and the point on it at t from 0 (left foot) to 1 (right foot). */
type Arch = readonly [hw: number, h: number, z: number];
const on = ([hw, h, z]: Arch, t: number): V3 => { const a = Math.PI * (1 - t); return [Math.cos(a) * hw, UP + Math.sin(a) ** 0.86 * h, z]; };
function model(hi: boolean): Geo {
  const g = new Geo(), n = hi ? 40 : 14, both = (a: Arch, b: Arch, t0: number, t1: number, m: (k: number) => number): void => { for (let k = 0; k < n; k++) { const s = t0 + ((t1 - t0) * k) / n, e = t0 + ((t1 - t0) * (k + 1)) / n, p = [on(a, s), on(a, e), on(b, e), on(b, s)] as const; g.use(m(k)); g.quad(p[1], p[0], p[3], p[2]); g.use(SKIN); const low = (v: V3): V3 => [v[0], v[1] - 0.04, v[2]]; g.quad(low(p[0]), low(p[1]), low(p[2]), low(p[3])); } };
  const A: Arch = [10.4, 11.4, -11], B: Arch = [15.6, 14, -4.5], C: Arch = [14.4, 12.6, 4], lip: Arch = [10.1, 11, -10.2]; both(A, B, 0.085, 0.915, (k) => ((k / n > 0.1 && k / n < 0.3) || (k / n >= 0.7 && k / n < 0.9) ? PANEL : SKIN)); both(B, C, 0.075, 0.925, () => SKIN); both(lip, A, 0.085, 0.915, () => SKIN);
  g.use(STEEL); const tube = (a: V3, b: V3, r: number): void => { g.cylinder(a, b, r, r, hi ? 7 : 4, false); }; for (const q of [A, B, C]) for (let k = 0; k < n; k++) { const a = on(q, k / n), b = on(q, (k + 1) / n); tube([a[0] * 0.985, a[1] - 0.2, a[2]], [b[0] * 0.985, b[1] - 0.2, b[2]], 0.14); } if (hi) for (let k = 1; k < 14; k++) { const t = k / 14; tube(on([10.2, 11.1, -11], t), on([15.3, 13.7, -4.5], t), 0.07); tube(on([15.3, 13.7, -4.5], t), on([14.1, 12.3, 4], t), 0.07); tube(on([10.2, 11.1, -11], t), on([15.3, 13.7, -4.5], t + 1 / 28), 0.05); } for (const s of [-1, 1]) for (const [x, z] of [[15.6, -4.5], [14.4, 4]] as const) g.box(s * x, 0.5, z, 0.9, 0.9, 0.9);
  // the concrete shell: arches that step back, each with its edge
  const S = 5; for (let i = 0; i < S; i++) { const r = 10.6 - i * 1.05, z0 = -2 + i * 2.6, z1 = z0 + 2.6, h = 10.2 - i * 1.0, h2 = h - 1.0; for (let k = 0; k < n; k++) { const s = k / n, e = (k + 1) / n, p = on([r, h, z0], s), q = on([r, h, z0], e), u = on([r, h, z1], e), v = on([r, h, z1], s), w = on([r - 1.05, h2, z1], s), y = on([r - 1.05, h2, z1], e); g.use(SHELL); g.quad(q, p, v, u); g.quad(u, v, w, y); if (!i) { const a = on([r + 1.2, h + 1.1, z0], s), b = on([r + 1.2, h + 1.1, z0], e), c = on([r + 1.2, h + 1.1, 12], e), d = on([r + 1.2, h + 1.1, 12], s); g.quad(q, b, a, p); g.quad(a, b, c, d); } } }
  g.use(DARK); const back: Arch = [10.6 - S * 1.05, 10.2 - S, -2 + S * 2.6]; for (let k = 0; k < n; k++) g.face3([0, UP, back[2]], on(back, k / n), on(back, (k + 1) / n)); g.use(SHELL); g.box(0, 3.2, 14, 23, 6.4, 3.8); for (const s of [-1, 1]) g.box(s * 13.6, 2.4, 8, 4, 4.8, 8);
  g.use(STAGE); g.box(0, 0.75, 1.5, 24, 1.3, 19); g.box(0, 0.7, -8.4, 31, 1.2, 1.2); g.use(DARK); for (const s of [-1, 1]) { g.box(s * 13.4, 3.0, -8.2, 5.2, 3, 0.35); g.box(s * 7.7, 6.6, -9, 0.8, 2.4, 0.8); } g.use(STEEL); for (const s of [-1, 1]) for (const d of [-2.4, 2.4]) tube([s * 13.4 + d, 0, -8], [s * 13.4 + d, 4.6, -8], 0.07);
  if (hi) { for (const y of [8.4, 8.9]) tube([-7.6, y, -8], [7.6, y, -8], 0.05); for (let k = 0; k < 24; k++) { const x = -7.6 + (k * 15.2) / 24; tube([x, k % 2 ? 8.4 : 8.9, -8], [x + 15.2 / 24, k % 2 ? 8.9 : 8.4, -8], 0.025); } } g.use(SPOT); for (let k = 0; k < (hi ? 11 : 5); k++) { const x = -7 + (k * 14) / (hi ? 10 : 4); g.cylinder([x, 8.3, -8], [x, 7.95, -7.8], 0.11, 0.15, hi ? 9 : 4, true); }
  // benches on the lawn, four blocks with ways between them
  const rows = 13, lie = (x: number, z: number, L: number): void => { g.use(SLAT); if (hi) { for (const d of [-0.16, 0, 0.16]) g.box(x, 0.46 + UP, z + d, L, 0.035, 0.13); for (const y of [0.68, 0.88]) g.box(x, y + UP, z - 0.3, L, 0.13, 0.035); for (let k = 0; k < 4; k++) { const u = x - L / 2 + 0.3 + (k * (L - 0.6)) / 3; g.box(u, 0.46 + UP, z - 0.27, 0.05, 0.96, 0.05); g.box(u, 0.22 + UP, z + 0.14, 0.05, 0.46, 0.05); g.box(u, 0.42 + UP, z - 0.05, 0.05, 0.05, 0.45); } } else { g.box(x, 0.46 + UP, z, L, 0.05, 0.42); g.box(x, 0.78 + UP, z - 0.3, L, 0.33, 0.04); } }; for (let i = 0; i < rows; i++) for (const [x, L] of BLOCKS) lie(x, -16 - i * 1.55, L);
  return g;
}
const BLOCKS: readonly [number, number][] = [[-14.2, 7], [-5, 8.4], [5, 8.4], [14.2, 7]];
function build(): LandmarkBuild {
  const W = worldRing(X, Z, YAW), lights: PropLight[] = [{ pos: [0, 7.8, -6], color: [1, 0.72, 0.45], intensity: 60, range: 20 }, { pos: [-6, 6, 0], color: [1, 0.45, 0.35], intensity: 26, range: 14 }, { pos: [6, 6, 0], color: [1, 0.5, 0.35], intensity: 26, range: 14 }]; const solid = [W(ringRect(-15.6, -9, 15.6, 16)), W(ringRect(-16.6, -5.4, -14.6, 5)), W(ringRect(14.6, -5.4, 16.6, 5))]; for (let i = 0; i < 13; i++) for (const [x, L] of BLOCKS) solid.push(W(ringRect(x - L / 2, -16.35 - i * 1.55, x + L / 2, -15.75 - i * 1.55)));
  return { geo: model(true), far: model(false), solid, lights };
}
export const bandshell: LandmarkDef = {
  id: 'bandshell', name: 'Bandshell', blurb: 'A stage in the open air since 1936, with stepped arches after the Hollywood Bowl. In August the Canadian National Exhibition fills its benches every evening.',
  x: X, z: Z, yaw: YAW, clear: [[-3752, 719, -3752, 731, -3741, 731, -3741, 719]], view: lookFrom(-3741, 676, -3748, 712), build,
};
