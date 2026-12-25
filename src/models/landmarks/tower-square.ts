/**
 * The square between the CN Tower and the stadium (Bobbie Rosenfeld Park): bands and a disc of dark stone in the light paving before the doors,
 * planters with painted rims, red lamps that throw their light up against a flat red plate, a tall signpost. World coordinates less the origin;
 * places measured in a photograph of August 2026 against the legs of the tower and the pavilion.
 */
import { Geo, m4, type V2, type V3 } from '../../core/geo.ts';
import { defineMaterial } from '../../core/materials.ts';
import { SQUARE_BEDS } from './beds.ts';
import { field } from './facet.ts';
import { Face, beam, ccw, lookFrom, ringCircle, ringOffset, ringRect, slab, sweep } from './kit.ts';
import { letters } from './letters.ts';
import { Emit, L, M } from './mats.ts';
import type { LandmarkDef, PropLight } from './types.ts';

const OX = -659, OZ = 336, Y = 0.158;
const DARK = defineMaterial('lm.sq.dark', { color: [0.2, 0.2, 0.21], rough: 0.85, tex: 'pavers_granite' }), MID = defineMaterial('lm.sq.mid', { color: [0.33, 0.32, 0.31], rough: 0.88, tex: 'pavers_granite' }), DISC = defineMaterial('lm.sq.disc', { color: [0.16, 0.16, 0.17], rough: 0.8, tex: 'concrete' }), PALE = defineMaterial('lm.sq.pale', { color: [0.6, 0.6, 0.58], rough: 0.85, tex: 'granite' });
const paint = (n: string, color: V3) => defineMaterial(`lm.sq.${n}`, { color, rough: 0.5, coat: 0.15 }), RED = paint('red', [0.56, 0.05, 0.055]), BLUE = paint('blue', [0.05, 0.16, 0.4]), YELLOW = paint('yellow', [0.72, 0.42, 0.06]), BLACK = paint('black', [0.045, 0.045, 0.05]), PLATE = defineMaterial('lm.sq.plate', { color: [0.7, 0.12, 0.12], rough: 0.5, emissive: [1, 0.2, 0.16], emit: 0.9, channel: Emit.Night });
const BOARD = defineMaterial('lm.sq.board', { color: [0.05, 0.07, 0.12], rough: 0.2, coat: 1, emissive: [0.5, 0.65, 1], emit: 0.3 });

/** Rims round the beds the map knows (their earth and plants belong to the city) and round the two small new ones. */
const RIMS: [number[], number][] = [
  [[-662.6, 334.4, -662.7, 337.6, -658.9, 343.8, -656.1, 344.6, -648.9, 357.3, -648.6, 354.7, -655.4, 343, -658.1, 342.3], RED], [[-638.6, 335.9, -644.8, 341.7, -643.5, 343.5, -635.8, 347.2, -634.3, 350, -630.2, 351, -634.1, 343.9], RED],
  [[-641.7, 353.9, -639.2, 355, -635.1, 362.4, -637.5, 361.3], RED], [[-648.4, 366.5, -648.5, 369, -644.5, 375.4, -642.7, 376.3], RED], [[-634.7, 382.1, -632.9, 382.4, -627.1, 392.4, -629.1, 392.1], RED],
  [[-671.8, 352.9, -669.1, 348.2, -664.8, 349.6, -658.7, 360.3, -663.5, 363.5, -666.2, 358.7, -667.9, 359.7], BLACK], [SQUARE_BEDS[0]!.ring, BLUE], [SQUARE_BEDS[1]!.ring, YELLOW],
];
const LAMPS: V2[] = [[-665.8, 318.8], [-654.6, 331.7], [-651.6, 343.5], [-635.45, 359.04], [-657, 345.9]];
const DISC_AT: V2 = [-661.5, 322.1];

/** A band of stone along a path, mitred. */
function band(g: Geo, path: V2[], w: number): void {
  const n = path.length, dir = (i: number): V2 => { const a = path[i]!, b = path[i + 1]!, l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; }, off = path.map((_, i): V2 => { const a = dir(Math.max(0, i - 1)), b = dir(Math.min(n - 2, i)), s = 1 / Math.max(0.3, 1 + a[0] * b[0] + a[1] * b[1]); return [(-a[1] - b[1]) * s, (a[0] + b[0]) * s]; });
  const P = (i: number, e: number): V3 => [path[i]![0] + off[i]![0] * e * w / 2, Y, path[i]![1] + off[i]![1] * e * w / 2]; for (let i = 0; i + 1 < n; i++) field(g, [P(i, 1), P(i + 1, 1), P(i + 1, -1), P(i, -1)]);
}

function square(hi: boolean): Geo {
  const g = new Geo(); g.use(DARK);
  band(g, [[-664.7, 325.5], [-666.5, 330.5], [-664.7, 334.6]], 1.45); band(g, [[-663.7, 340.9], [-653.5, 362.3]], 1.15); band(g, [[-659.1, 326], [-658.9, 329.1], [-655.8, 335.9]], 1.05); band(g, [[-658.1, 316.6], [-658.4, 319]], 0.9); band(g, [[-662.8, 317.2], [-664.6, 318.3]], 1.2);
  g.use(MID); field(g, ([[-670.9, 335.2], [-669.1, 338.6], [-664.6, 347], [-664.9, 348.9], [-669.2, 347.4], [-672.6, 353], [-678, 351]] as V2[]).map(([x, z]): V3 => [x, Y - 0.002, z]));
  const ring = (r: number, y: number): V3[] => { const c = ringCircle(DISC_AT[0], DISC_AT[1], r, hi ? 48 : 20), o: V3[] = []; for (let i = 0; i < c.length; i += 2) o.push([c[i]!, y, c[i + 1]!]); return o; };
  g.use(PALE); field(g, ring(4.35, Y + 0.004), [ring(3.85, Y + 0.004)]); if (hi) field(g, ring(3.02, Y + 0.008), [ring(2.94, Y + 0.008)]); g.use(DISC); field(g, ring(3.85, Y + 0.004));
  if (hi) { g.use(BLACK); for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4 + 0.2, c = Math.cos(a), s = Math.sin(a), q = (r: number, e: number): V3 => [DISC_AT[0] + c * r - s * e, Y + 0.008, DISC_AT[1] + s * r + c * e]; field(g, [q(0.7, -0.012), q(2.9, -0.012), q(2.9, 0.012), q(0.7, 0.012)]); } }
  for (const [r, m] of RIMS) { const o = ringOffset(ccw(r), 0.32); g.use(m); sweep(g, o, true, hi ? [[0, 0.08], [0, 0.5], [-0.025, 0.525], [-0.3, 0.525], [-0.32, 0.5], [-0.32, 0.1]] : [[0, 0.08], [0, 0.525], [-0.32, 0.525], [-0.32, 0.1]]); }
  g.use(M.soil); for (const b of SQUARE_BEDS) for (const f of b.soil) field(g, f);
  for (const [x, z] of LAMPS) {
    const p: [number, number][] = [[0.085, 0.1], [0.07, 3.05], [0.1, 3.15], [0.19, 3.5], [0.17, 3.5], [0, 3.42]]; g.use(RED); if (hi) { g.lathe(x, z, p, 12); g.cylinder([x, 0.1, z], [x, 0.2, z], 0.16, 0.14, 12, 'top'); for (const e of [-0.12, 0.12]) beam(g, [x + e, 3.4, z], [x + e * 2.2, 3.86, z], 0.02, 0.02, [0, 0, 1], false); g.use(M.lampWarm); g.disc([x, 3.47, z], [0, 1, 0], 0.13, 10); } else g.cylinder([x, 0.1, z], [x, 3.5, z], 0.08, 0.1, 4, false);
    g.use(PLATE); g.box(x, 3.88, z, 1.25, 0.045, 1.25);
  }
  // signpost: red foot, dark board with rows of names
  const f = Face.from(-663.1, 332.65, -664.14, 333.22), w = f.len; g.use(RED); slab(g, f, 0, 0.1, w, 2.45, -0.3, 0); g.use(L.panelWhite); slab(g, f, -0.03, 2.45, w + 0.03, 2.56, -0.33, 0.03); slab(g, f, w, 0.1, w + 0.04, 2.45, -0.33, 0.03); g.quad(f.p(w, 0.1, -0.3), f.p(0, 0.1, -0.3), f.p(0, 2.45, -0.3), f.p(w, 2.45, -0.3)); g.use(BOARD); g.quad(f.p(0.1, 0.95, 0.008), f.p(w - 0.1, 0.95, 0.008), f.p(w - 0.1, 2.25, 0.008), f.p(0.1, 2.25, 0.008)); g.use(BLACK); slab(g, f, -0.12, 0.05, w + 0.12, 0.17, -0.42, 0.12);
  if (hi) { const o = { depth: 0.006, d: 0.01, face: L.letterWhite, side: L.letterWhite }; letters(g, f, 'sans', 'CN Tower', 0.2, 1.98, 0.11, o); letters(g, f, 'sans', 'Aquarium', 0.2, 1.72, 0.09, o); letters(g, f, 'sans', 'Roundhouse', 0.2, 1.5, 0.09, o); letters(g, f, 'sans', 'Stadium', 0.2, 1.28, 0.09, o); letters(g, f, 'sans', 'Waterfront', 0.2, 1.06, 0.09, o); letters(g, f, 'geo', 'CN', w / 2, 0.42, 0.26, { ...o, center: true }); }
  return g;
}

const lamp = ([x, z]: V2, r: number) => ringRect(x - r, z - r, x + r, z + r);
export const towerSquare: LandmarkDef = {
  id: 'tower-square', name: 'Bobbie Rosenfeld Park', blurb: 'The square at the foot of the tower bears the name of the sprinter who won gold and silver at the 1928 Olympic Games and was voted the best Canadian woman athlete of the half-century.',
  x: OX, z: OZ, yaw: 0, clear: [], bare: [...LAMPS.map((p) => lamp(p, 1.6)), lamp([-664.57, 319.58], 1)], view: lookFrom(-684, 340, OX, OZ),
  build() {
    const lights: PropLight[] = LAMPS.map(([x, z]) => ({ pos: [x - OX, 3.75, z - OZ], color: [1, 0.62, 0.48], intensity: 9, range: 11, dir: [0, -1, 0], cone: 1.35 })), at = m4.translate(-OX, 0, -OZ);
    return { geo: square(true).transformed(at), far: square(false).transformed(at), lights, solid: [...RIMS.map(([r]) => ringOffset(ccw(r), 0.32)), ...LAMPS.map((p) => lamp(p, 0.14)), ringRect(-664.35, 332.5, -662.9, 333.5)] };
  },
};
