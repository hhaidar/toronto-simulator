/**
 * The black cart of a house in pieces, for the time when the raccoon is at home in it (src/world/den.ts): the open tub with a bag at the bottom, the lid, and
 * the paper that falls out. Tub and lid are those of `cart_black` itself.
 */
import type { V2, V3 } from '../../core/geo.ts';
import { m4 } from '../../core/geo.ts';
import { defineMaterial } from '../../core/materials.ts';
import { HINGE } from '../../world/extras-types.ts';
import { GARBAGE, wheeled } from './carts.ts';
import type { PropSpec } from './kit.ts';

const TAU = Math.PI * 2;
/** The inside of the cart; the bag in it; greaseproof paper. */
const MURK = defineMaterial('den.murk', { color: [0.05, 0.05, 0.055], rough: 0.85, noSnow: true });
const SACK = defineMaterial('den.sack', { color: [0.045, 0.045, 0.05], rough: 0.3, coat: 0.3, noSnow: true }), WRAP = defineMaterial('den.wrap', { color: [0.82, 0.74, 0.58], rough: 0.7 });

/** Nothing on top: one can look into it. */
export const cart_tub: PropSpec = {
  lodDist: [12, 40], maxDist: 260, solid: 0,
  build(k) {
    wheeled(k, { ...GARBAGE, part: 'tub' });
    const lo = 0.36, hi = 0.869, [a, f, b] = [0.186, 0.2, 0.155], [c, g, d] = [0.233, 0.27, 0.218]; // half the width, depth to the front and to the back, below and above
    k.mat(MURK).g.quad([-a, lo, -f], [a, lo, -f], [c, hi, -g], [-c, hi, -g]).quad([a, lo, b], [-a, lo, b], [-c, hi, d], [c, hi, d]).quad([-a, lo, b], [-a, lo, -f], [-c, hi, -g], [-c, hi, d]).quad([a, lo, -f], [a, lo, b], [c, hi, d], [c, hi, -g]).quad([-a, lo, -f], [-a, lo, b], [a, lo, b], [a, lo, -f]);
    k.mat(SACK).g.surface(k.pick(20, 12, 8), k.pick(10, 6, 4), (u, t): V3 => { const q = -u * TAU, r = 0.165 * Math.sqrt(Math.max(0, Math.sin(t * Math.PI))) * (1 + 0.06 * Math.sin(3 * q + 5 * t) + 0.05 * Math.sin(5 * q - 7 * t)); return [0.01 + Math.cos(q) * r, lo + 0.005 + 0.1 * (1 - Math.cos(t * Math.PI)) * (1 + 0.06 * Math.sin(2 * q + 1)), -0.01 + Math.sin(q) * r]; });
  },
};
/** Turns about its hinge at the back, which is its origin. */
export const cart_lid: PropSpec = {
  lodDist: [12, 40], maxDist: 260, solid: 0,
  build(k) {
    k.move(0, -HINGE.y, -HINGE.z, (q) => {
      wheeled(q, { ...GARBAGE, part: 'lid' }); const w = 0.249, f = 0.287, b = 0.229, c = 0.04, under: V2[] = [[-w, c - f], [c - w, -f], [w - c, -f], [w, c - f], [w, b - c], [w - c, b], [c - w, b], [-w, b - c]];
      q.at(m4.mul(m4.translate(0, 0.8815, 0), m4.rotX(TAU / 4)), (h) => h.mat(MURK).poly(under)); // what one sees of it from below
    });
  },
};
/** Paper from a burger, crushed: what falls out when somebody rummages. */
export const wrapper: PropSpec = {
  lodDist: [6, 18], maxDist: 60, solid: 0,
  build(k) { k.mat(WRAP).g.surface(k.pick(12, 8, 5), k.pick(8, 5, 3), (u, t): V3 => { const a = -u * TAU, h = Math.sin(t * Math.PI), r = 0.045 * h * (0.75 + 0.35 * Math.sin(3 * a + 5 * t + 1) * Math.sin(2 * a - 9 * t)); return [Math.cos(a) * r * 1.25, 0.03 - 0.03 * Math.cos(t * Math.PI) * (1 + 0.2 * Math.sin(5 * a)), Math.sin(a) * r]; }); },
};
