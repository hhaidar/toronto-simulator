/**
 * South entrance of the Food Building (1954): a glazed front under a roof edge of green copper, a slanting canopy of steel, and on the roof the four letters that everybody at the Ex looks for. The rest of the
 * building is drawn by the facade shader. Place of the letters from the camera position of one photo on Wikimedia Commons, sizes from the people in another (docs/credits/landmarks.md).
 */
import { Geo } from '../../core/geo.ts';
import { defineMaterial, Emit } from '../../core/materials.ts';
import { Face, lookFrom, ringRect, slab, text, textWidth, worldRing } from './kit.ts';
import type { LandmarkBuild, LandmarkDef } from './types.ts';

/** Middle of the front, on the outer wall of the lobby; the wall runs from west to east. */
const X = -3368.05, Z = 490.05, C = 0.9977, S = -0.0678, W = 15, TOP = 8.72, F = Face.from((-W / 2) * C, (-W / 2) * S, (W / 2) * C, (W / 2) * S);
const WALL = defineMaterial('lm.fb.wall', { color: [0.7, 0.66, 0.59], rough: 0.85, tex: 'concrete' }), COPPER = defineMaterial('lm.fb.copper', { color: [0.2, 0.38, 0.32], rough: 0.7, tex: 'copper_patina' }), STEEL = defineMaterial('lm.fb.steel', { color: [0.88, 0.88, 0.87], rough: 0.42 }), UNDER = defineMaterial('lm.fb.under', { color: [0.68, 0.67, 0.64], rough: 0.8 }), BAR = defineMaterial('lm.fb.bar', { color: [0.55, 0.57, 0.57], rough: 0.4, metal: 0.6 });
const PANE = defineMaterial('lm.fb.pane', { color: [0.44, 0.58, 0.6], rough: 0.22, coat: 0.5, noSnow: true }), DOOR = defineMaterial('lm.fb.door', { color: [0.035, 0.045, 0.05], rough: 0.06, glass: true, noSnow: true, emissive: [1, 0.87, 0.65], emit: 0.7, channel: Emit.Night }), LETTER = defineMaterial('lm.fb.letter', { color: [0.86, 0.86, 0.83], rough: 0.5, emissive: [1, 0.95, 0.84], emit: 1.3, channel: Emit.Night }), LAMP = defineMaterial('lm.fb.lamp', { color: [0.9, 0.88, 0.8], rough: 0.4, emissive: [1, 0.9, 0.7], emit: 2.2, channel: Emit.Night });
function make(hi: boolean): Geo {
  const g = new Geo(); g.use(WALL); slab(g, F, 0, 0, W, TOP - 0.05, -3.4, 0, 'b'); g.use(COPPER); slab(g, F, -0.12, TOP - 0.22, W + 0.12, TOP + 0.06, -3.4, 0.2, '');
  // upper glazing in three rows, dark doors under the canopy
  g.use(PANE); g.quad(F.p(0.35, 4.5, 0.03), F.p(W - 0.35, 4.5, 0.03), F.p(W - 0.35, TOP - 0.3, 0.03), F.p(0.35, TOP - 0.3, 0.03)); g.use(DOOR); g.quad(F.p(0.35, 0.18, 0.03), F.p(W - 0.35, 0.18, 0.03), F.p(W - 0.35, 3.7, 0.03), F.p(0.35, 3.7, 0.03)); g.use(BAR);
  const n = hi ? 12 : 4; for (let i = 0; i <= n; i++) { const u = 0.35 + ((W - 0.7) * i) / n; slab(g, F, u - 0.04, 0.15, u + 0.04, TOP - 0.25, 0.02, 0.12, 'tb'); } if (hi) for (const y of [2.35, 4.5, 5.55, 7.05]) slab(g, F, 0.35, y, W - 0.35, y + 0.09, 0.02, 0.11, 'lr');
  // canopy, wider in front than at the wall, its steel edge leaning outwards
  const a = -0.4, b = W + 0.4, D = 5.6, y0 = 3.75, y1 = 4.6; g.use(UNDER); g.quad(F.p(a, y0, 0), F.p(b, y0, 0), F.p(b + 0.5, y0, D), F.p(a - 0.5, y0, D)); g.quad(F.p(a - 0.9, y1, D + 0.55), F.p(b + 0.9, y1, D + 0.55), F.p(b, y1 - 0.2, 0), F.p(a, y1 - 0.2, 0));
  g.use(STEEL); g.quad(F.p(a - 0.5, y0, D), F.p(b + 0.5, y0, D), F.p(b + 0.9, y1, D + 0.55), F.p(a - 0.9, y1, D + 0.55)); g.quad(F.p(b + 0.5, y0, D), F.p(b, y0, 0), F.p(b, y1 - 0.2, 0), F.p(b + 0.9, y1, D + 0.55)); g.quad(F.p(a, y0, 0), F.p(a - 0.5, y0, D), F.p(a - 0.9, y1, D + 0.55), F.p(a, y1 - 0.2, 0));
  if (hi) { g.use(LAMP); for (let i = 0; i < 6; i++) for (const d of [1.6, 3.9]) g.box(...F.p(1.6 + ((W - 3.2) * i) / 5, y0 - 0.02, d), 0.34, 0.05, 0.34, ''); }
  // letters on their feet, braced from behind
  const h = 2.6, weight = 0.22, depth = 0.55, pitch = 3.75; for (let i = 0; i < 4; i++) { const t = 'FOOD'[i]!, w = textWidth(t, h, weight, 0), u = W / 2 + (i - 1.5) * pitch - w / 2; g.use(WALL); g.box(...F.p(u + w / 2, TOP + 0.16, -0.35), w * 0.7, 0.3, 0.7); g.use(STEEL); text(g, F, t, u, TOP + 0.3, h, { weight, track: 0, depth, d: -0.1 }); g.use(LETTER); text(g, F, t, u, TOP + 0.3, h, { weight: weight * 0.94, track: 0, depth: 0.02, d: depth - 0.095 }); if (hi) { g.use(BAR); g.cylinder(F.p(u + w / 2, TOP + 2.1, -0.65), F.p(u + w / 2, TOP + 0.05, -2.5), 0.05, 0.05, 6); } }
  return g;
}
export const foodBuilding: LandmarkDef = {
  id: 'food-building', name: 'Food Building', blurb: 'The kitchen of the Canadian National Exhibition since 1954. For eighteen days in August people queue here for things nobody would eat anywhere else.',
  x: X, z: Z, yaw: 0, clear: [], view: lookFrom(-3360, 518, X, Z - 1),
  build: (): LandmarkBuild => ({ geo: make(true), far: make(false), solid: [worldRing(X, Z, Math.atan2(-S, C))(ringRect(-W / 2, -3.4, W / 2, 0))], lights: [-4.5, 0, 4.5].map((u) => ({ pos: F.p(W / 2 + u, 3.3, 2.8), color: [1, 0.88, 0.68] as [number, number, number], intensity: 24, range: 11 })) }),
};
