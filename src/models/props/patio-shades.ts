/**
 * Umbrellas of the big terraces, each open and furled: red ones over the picnic tables of St. Lawrence Market, green and canvas ones at the Roundhouse, teal ones on the roof of the
 * Tenor, red ones on heavy feet on Yonge–Dundas Square with their garden chairs. Entries of PATIO_PROPS (patio.ts); where they stand is in ../../shared/landmark-tables.ts.
 */
import { defineMaterial } from '../../core/materials.ts';
import { m4, type V3 } from '../../core/geo.ts';
import type { Kit, PropSpec } from './kit.ts';
import { P } from './mats.ts';
import { parasol } from './vendors.ts';

type C3 = [number, number, number];
const cloth = (name: string, color: C3, translucent = 0.35): number => defineMaterial(`patio.cloth.${name}`, { color, rough: 0.85, translucent });
const GREEN = cloth('green', [0.045, 0.23, 0.13], 0.25), CANVAS = cloth('canvas', [0.84, 0.81, 0.74], 0.4), TEAL = cloth('teal', [0.1, 0.5, 0.5]), SCARLET = cloth('scarlet', [0.72, 0.07, 0.065]);

interface Shade { cloth: number; /** Out to a corner. */ r: number; /** Edge and top of the open cloth. */ y0: number; y1: number; n: number; vent?: number; wood?: boolean; /** Stands on a foot of its own, not in a table. */ foot?: boolean }
const stand = (k: Kit, o: Shade): void => {
  k.mat(o.wood ? P.slat : P.steel).cyl([0, 0.02, 0], [0, o.y1 + 0.02, 0], 0.024, 0.024, k.pick(8, 6, 4), false);
  if (o.foot) k.mat(P.white).turn(0, 0, [[0.37, 0], [0.38, 0.024], [0.35, 0.054], [0.05, 0.1], [0.024, 0.3]], k.pick(16, 9, 6));
};
const knob = (k: Kit, o: Shade, y: number): void => { if (k.mid) k.mat(o.wood ? P.slat : P.steel).ball([0, y, 0], [0.026, 0.042, 0.026], 7, 5); };
/** Open; the four corners of a square one lie over the corners of its table. */
const open = (o: Shade): PropSpec => ({ lodDist: [16, 50], maxDist: 260, solid: o.foot ? 0.38 : 0, build(k) {
  stand(k, o); k.at(m4.rotY(o.n === 4 ? Math.PI / 4 : 0), (q) => parasol(q, { r: o.r, y0: o.y0, y1: o.y1, n: o.n, cloth: [o.cloth], frill: 0.13, vent: o.vent ?? 0 })); knob(k, o, o.y1 + (o.vent ? 0.12 : 0.03));
} });
/** Furled: the ribs hang along the pole, the cloth lies round them in folds, held by a strap. */
const furled = (o: Shade): PropSpec => ({ lodDist: [16, 50], maxDist: 260, solid: 0, build(k) {
  stand(k, o); const foot = Math.max(0.98, o.y1 - Math.hypot(o.r, o.y1 - o.y0) - 0.06), L = o.y1 - foot, folds = o.n === 4 ? 8 : o.n, m = folds * k.pick(4, 2, 1), rows = k.pick(9, 5, 3), fat = 0.075 + 0.028 * o.r;
  const at = (u: number, v: number): V3 => { const a = u * Math.PI * 2, strap = 1 - 0.42 * Math.exp(-(((v - 0.42) * L) ** 2) / 0.006), belly = v < 0.12 ? 0.72 + 2.3 * v : 1 - 0.86 * ((v - 0.12) / 0.88) ** 1.25, r = fat * belly * strap * (1 + 0.2 * Math.cos(a * folds + v * 2.4) * (1 - v)); return [Math.cos(a) * r, foot + v * L + 0.022 * Math.cos(a * folds) * (1 - v) ** 6, Math.sin(a) * r]; };
  k.mat(o.cloth).g.surface(m, rows, (u, v) => at(1 - u, v), { uv: (u, v) => [u, v] }); if (k.mid) k.mat(P.charcoal).torus([0, foot + 0.42 * L, 0], [0, 1, 0], fat * 0.5, 0.011, 14, 4); knob(k, o, o.y1 + 0.03);
} });
const RED: Shade = { cloth: P.clothRed, r: 1.38, y0: 2.04, y1: 2.54, n: 8, vent: 0.24, wood: true }, LEAF: Shade = { cloth: GREEN, r: 1.42, y0: 2.16, y1: 2.7, n: 6, wood: true }, SAIL: Shade = { cloth: CANVAS, r: 1.9, y0: 2.32, y1: 2.8, n: 4 }, ROOF: Shade = { cloth: TEAL, r: 1.95, y0: 2.6, y1: 3.2, n: 4 }, PLAZA: Shade = { cloth: SCARLET, r: 1.62, y0: 2.18, y1: 2.8, n: 8, vent: 0.34, foot: true };

/** Slatted garden chair with a wide arm on either side; somebody in it looks along −z. */
const garden = (name: string, color: C3): PropSpec => {
  const paint = defineMaterial(`patio.chair.${name}`, { color, rough: 0.5 });
  return { lodDist: [14, 40], maxDist: 170, solid: 0.42, build(k) {
    const seat = 0.44, back = (y: number): number => 0.2 + ((y - 0.32) / 0.68) * 0.26; k.mat(paint);
    /** Board between two points of the plane x = const., w across, t thick. */
    const lath = (x: number, a: [number, number], b: [number, number], w: number, t: number): void => { const dy = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dy, dz); k.at(m4.mul(m4.translate(x, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2), m4.rotX(Math.atan2(dz, dy))), (q) => q.box(0, 0, 0, w, l, t, q.near ? 0.004 : 0)); };
    if (k.mid) for (let i = 0; i < 4; i++) k.box(0, seat + 0.01 - i * 0.026, -0.3 + i * 0.145, 0.56, 0.024, 0.13, 0.004); else k.box(0, seat - 0.03, -0.08, 0.56, 0.05, 0.56, 0);
    if (k.mid) for (let i = -2; i <= 2; i++) { const top = 1.0 - 0.035 * Math.abs(i); lath(i * 0.112, [0.32, back(0.32)], [top, back(top)], 0.1, 0.022); } else lath(0, [0.32, back(0.32)], [0.97, back(0.97)], 0.55, 0.03);
    if (k.near) for (const y of [0.5, 0.88]) k.box(0, y, back(y) + 0.024, 0.54, 0.06, 0.022, 0.003);
    for (const s of [-1, 1]) { k.box(s * 0.37, 0.63, -0.02, 0.13, 0.024, 0.76, k.near ? 0.006 : 0); lath(s * 0.32, [0, -0.34], [0.62, -0.34], 0.03, 0.09); lath(s * 0.32, [0, 0.42], [0.62, 0.3], 0.03, 0.09); if (k.mid) lath(s * 0.29, [0.27, 0.4], [0.4, -0.38], 0.026, 0.09); }
  } };
};

/** Fan palm in a dark pot, brought in for the winter. */
const FROND = defineMaterial('patio.palm', { color: [0.2, 0.34, 0.1], rough: 0.8, translucent: 0.4 });
const palm: PropSpec = { lodDist: [16, 50], maxDist: 260, solid: 0.34, build(k) {
  k.mat(P.charcoal).turn(0, 0, [[0.25, 0], [0.33, 0.58], [0.3, 0.6], [0.28, 0.54], [0, 0.54]], k.pick(14, 8, 5)); k.mat(P.slat).cyl([0, 0.5, 0], [0.03, 1.15, 0.02], 0.05, 0.035, k.pick(8, 5, 4), false);
  const n = k.pick(13, 9, 6), g = k.g; k.mat(FROND);
  for (let j = 0; j < n; j++) {
    const b = j * 2.4, l = 0.85 + 0.45 * ((j * 0.618) % 1), up = 0.25 + 0.75 * ((j * 0.382) % 1), dx = Math.cos(b), dz = Math.sin(b), m = k.pick(5, 3, 2), at = (t: number): V3 => [0.03 + dx * l * t, 1.12 + up * l * Math.sin(t * 2.1) * 0.75 - 0.35 * l * t * t, 0.02 + dz * l * t], w = (t: number): number => 0.17 * Math.sin(Math.min(1, t * 1.15 + 0.08) * Math.PI) + 0.012;
    for (let i = 0; i < m; i++) { const a = at(i / m), c = at((i + 1) / m), wa = w(i / m), wc = w((i + 1) / m); for (const s of [-1, 1]) g.quad2([a[0], a[1], a[2]], [c[0], c[1], c[2]], [c[0] - dz * wc * s, c[1] - 0.45 * wc, c[2] + dx * wc * s], [a[0] - dz * wa * s, a[1] - 0.45 * wa, a[2] + dx * wa * s]); }
  }
} };

/** The furled one of an umbrella is called um_shut_… : world/patios.ts lets only the open ones sway. */
export const SHADE_PROPS: Record<string, PropSpec> = {
  um_market: open(RED), um_shut_market: furled(RED), um_garden: open(LEAF), um_shut_garden: furled(LEAF), um_canvas: open(SAIL), um_shut_canvas: furled(SAIL),
  palm, um_teal: open(ROOF), um_shut_teal: furled(ROOF), um_plaza: open(PLAZA), um_shut_plaza: furled(PLAZA),
  chair_blue: garden('blue', [0.04, 0.2, 0.52]), chair_teal: garden('teal', [0.02, 0.5, 0.56]), chair_red: garden('red', [0.62, 0.07, 0.08]), chair_black: garden('black', [0.035, 0.035, 0.04]),
};
