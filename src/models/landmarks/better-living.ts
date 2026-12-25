/**
 * Front of the Better Living Centre on Princes' Boulevard (1962, Marani, Morris and Allan): a flat white roof on thin columns before a wall of glass, the name in pale letters on a red band. The rest
 * of the building is drawn by the facade shader. Outline from OpenStreetMap, the front after two photos on Wikimedia Commons (docs/credits/landmarks.md).
 */
import { Geo } from '../../core/geo.ts';
import { defineMaterial, Emit } from '../../core/materials.ts';
import { Face, lookFrom, slab, text, textWidth } from './kit.ts';
import type { LandmarkBuild, LandmarkDef } from './types.ts';

const A = [-3537, 637.2] as const, B = [-3576.6, 639.8] as const, X = -3556.8, Z = 638.5, L = Math.hypot(B[0] - A[0], B[1] - A[1]), F = Face.from(A[0] - X, A[1] - Z, B[0] - X, B[1] - Z), DEEP = 7.5, TOP = 9.6;
const WHITE = defineMaterial('lm.bl.white', { color: [0.82, 0.82, 0.8], rough: 0.6 }), UNDER = defineMaterial('lm.bl.under', { color: [0.42, 0.42, 0.4], rough: 0.85 }), BAR = defineMaterial('lm.bl.bar', { color: [0.12, 0.13, 0.13], rough: 0.5, metal: 0.4 }), GLASS = defineMaterial('lm.bl.glass', { color: [0.04, 0.05, 0.055], rough: 0.05, glass: true, noSnow: true, emissive: [1, 0.86, 0.62], emit: 0.5, channel: Emit.Night }), RED = defineMaterial('lm.bl.red', { color: [0.42, 0.06, 0.05], rough: 0.55 }), PALE = defineMaterial('lm.bl.letters', { color: [0.86, 0.82, 0.72], rough: 0.5 }), TUBE = defineMaterial('lm.bl.tube', { color: [0.85, 0.84, 0.78], rough: 0.4, emissive: [1, 0.93, 0.72], emit: 1.6, channel: Emit.Night });
function make(hi: boolean): Geo {
  const g = new Geo(), t = 'BETTER LIVING CENTRE'; g.use(WHITE); slab(g, F, -0.6, TOP - 1.0, L + 0.6, TOP, -1, DEEP, 'b'); g.use(UNDER); g.quad(F.p(-0.6, TOP - 1, -1), F.p(L + 0.6, TOP - 1, -1), F.p(L + 0.6, TOP - 1, DEEP), F.p(-0.6, TOP - 1, DEEP));
  g.use(GLASS); g.quad(F.p(0, 0.15, 0.06), F.p(L, 0.15, 0.06), F.p(L, TOP - 1, 0.06), F.p(0, TOP - 1, 0.06)); g.use(BAR); const n = hi ? 26 : 8; for (let i = 0; i <= n; i++) slab(g, F, (L * i) / n - 0.05, 0.15, (L * i) / n + 0.05, TOP - 1, 0.05, 0.16, 'tb'); if (hi) for (const y of [0.15, 2.75, 5.75, 7.2]) slab(g, F, 0, y, L, y + 0.1, 0.05, 0.14, 'lr');
  g.use(RED); slab(g, F, 1.6, 4.25, L - 1.6, 5.45, 0.06, 0.22); const h = 0.66, tr = 0.8, GAP = 1.7, words = t.split(' '), wide = words.map((q) => textWidth(q, h, 0.17, tr)), w = wide.reduce((s, q) => s + q, GAP * (words.length - 1)); if (hi) { g.use(PALE); let u = L / 2 - w / 2; for (const [i, word] of words.entries()) { text(g, F, word, u, 4.52, h, { weight: 0.17, track: tr, depth: 0.03, d: 0.24 }); u += wide[i]! + GAP; } }
  g.use(WHITE); for (let i = 0; i < 6; i++) { const u = 1.2 + ((L - 2.4) * i) / 5, p = F.p(u, 0, DEEP - 0.7), q = F.p(u, TOP - 1, DEEP - 0.7); g.cylinder(p, q, 0.13, 0.13, hi ? 14 : 5, false); } g.use(TUBE); if (hi) for (let i = 0; i < 18; i++) { const u = 1.4 + ((L - 2.8) * i) / 17; g.box(...F.p(u, TOP - 1.04, DEEP * 0.52), 0.12, 0.05, DEEP * 0.72, ''); } return g;
}
export const betterLiving: LandmarkDef = {
  id: 'better-living', name: 'Better Living Centre', blurb: 'In 1962 it showed the visitors of the Exhibition what the kitchens and living rooms of the future would look like. Twelve thousand square metres, still in use for fairs.',
  x: X, z: Z, yaw: 0, clear: [], view: lookFrom(-3560, 612, -3557, 638),
  build: (): LandmarkBuild => ({ geo: make(true), far: make(false), solid: [], loose: Array.from({ length: 6 }, (_, i) => { const p = F.p(1.2 + ((L - 2.4) * i) / 5, 0, DEEP - 0.7); return [p[0] + X, p[2] + Z, 0.16] as const; }), lights: [0.25, 0.5, 0.75].map((k) => ({ pos: F.p(L * k, TOP - 1.4, 4), color: [1, 0.9, 0.7] as [number, number, number], intensity: 26, range: 13 })) }),
};
