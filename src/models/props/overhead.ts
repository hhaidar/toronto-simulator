/** Poles that carry wires: the old wooden ones of the side streets, with and without a street lamp, and the steel ones of the streetcar line. */
import { m4, type V2, type V3 } from '../../core/geo.ts';
import { defineMaterial } from '../../core/materials.ts';
import type { Kit, PropSpec } from './kit.ts';
import { P } from './mats.ts';
import { cobraHead } from './street.ts';

const WOOD = defineMaterial('prop.pole.wood', { color: [0.375, 0.315, 0.26], rough: 0.93, tex: 'wood_planks', texSize: 2.2 });
const CAN = defineMaterial('prop.pole.transformer', { color: [0.5, 0.535, 0.53], rough: 0.48 });
const GLAZE = defineMaterial('prop.pole.insulator', { color: [0.17, 0.088, 0.06], rough: 0.26, coat: 0.3, noSnow: true });
const GUARD = defineMaterial('prop.pole.guard', { color: [0.9, 0.7, 0.08], rough: 0.5 });

/**
 * Where lines are tied to a wooden pole, seen along the street: distance from its axis towards the houses (+) or the road (-) and height, both
 * in the model; `base` is how high the model stands above the carriageway. src/world/wires.ts strings the cables between these points.
 */
export const POLE = {
  base: 0.15,
  high: [[-1.02, 11.12], [0, 11.56], [1.02, 11.12]] as [number, number][],
  /** height, radius */ low: [[9.02, 0.0105], [8.78, 0.0105], [8.54, 0.0125]] as [number, number][], lowAt: 0.19,
  phone: [[6.98, 0.026], [6.62, 0.034], [6.3, 0.017]] as [number, number][], phoneAt: -0.21,
};
const H = 11.25, R = (y: number) => 0.172 - 0.0066 * y;

/** The LED head of the concrete lamp poles, spigot at the origin, body towards -Z. */
function head(k: Kit): void {
  const half: V2[] = [[0.04, 0.03], [0.05, -0.1], [0.125, -0.2], [0.16, -0.32], [0.16, -0.54], [0.135, -0.66], [0.07, -0.72]], o: V2[] = [...half, ...[...half].reverse().map(([x, z]): V2 => [-x, z])];
  k.mat(P.greyLight).prism('y', o, -0.03, 0.045, { bevel: 0.018 }).mat(P.led).box(0, -0.052, -0.45, 0.22, 0.012, 0.36, 0, 'Y');
  if (k.near) k.mat(P.charcoal).cyl([0, 0.04, -0.16], [0, 0.1, -0.16], 0.036, 0.032, 12, 'top');
}
const band = (k: Kit, y: number, h = 0.045, mat = P.galv): Kit => k.mat(mat).cyl([0, y - h / 2, 0], [0, y + h / 2, 0], R(y) + 0.007, R(y) + 0.007, 14, false);
/** Pin insulator standing on (x, y, z). */
function pin(k: Kit, x: number, y: number, z: number): void {
  k.mat(P.galv).cyl([x, y - 0.12, z], [x, y + 0.06, z], 0.011, 0.011, 6, false);
  k.move(x, y, z, (q) => q.mat(GLAZE).turn(0, 0, q.pick<V2[]>([[0.05, 0.02], [0.062, 0.03], [0.058, 0.06], [0.036, 0.075], [0.05, 0.09], [0.046, 0.115], [0.026, 0.13], [0.032, 0.15], [0.026, 0.175], [0, 0.18]], [[0.055, 0.02], [0.03, 0.17], [0, 0.18]], [[0.05, 0.02], [0, 0.18]]), 12));
}
/** Sheet pasted or stapled around the pole between two heights and angles; angle 0 looks along +X. */
const sheet = (k: Kit, y0: number, y1: number, a0: number, a1: number, lift: number, mat: number): void => { k.mat(mat); k.g.lathe(0, 0, [[R(y0) + lift, y0], [R(y1) + lift, y1]], 6, [a0, a1]); };

function transformer(k: Kit): void {
  const x = 0.47, y0 = 9.5, y1 = 10.42;
  k.mat(CAN).turn(x, 0, [[0, y0], [0.23, y0], [0.245, y0 + 0.02], [0.245, y1 - 0.1], [0.258, y1 - 0.1], [0.258, y1 - 0.06], [0.2, y1], [0, y1 + 0.02]], 22);
  if (!k.mid) return;
  k.mat(P.galv).box(0.2, y0 + 0.2, 0, 0.12, 0.09, 0.16, 0.006).box(0.2, y1 - 0.24, 0, 0.12, 0.09, 0.16, 0.006); // hangers
  for (const z of [-0.1, 0.1]) k.move(x, y1 - 0.02, z, (q) => q.mat(GLAZE).turn(0, 0, [[0.04, 0], [0.046, 0.05], [0.026, 0.07], [0.042, 0.1], [0.024, 0.12], [0.036, 0.15], [0.018, 0.2], [0, 0.2]], 10));
  if (!k.near) return;
  k.mat(CAN); for (let i = 0; i < 5; i++) { const a = 0.9 + i * 0.42; k.at(m4.mul(m4.translate(x, (y0 + y1) / 2 - 0.05, 0), m4.rotY(a)), (q) => q.box(0.262, 0, 0, 0.05, 0.62, 0.012, 0)); } // cooling fins
  for (const s of [-1, 0, 1]) k.mat(GLAZE).cyl([x + 0.24, y0 + 0.62, s * 0.09], [x + 0.31, y0 + 0.62, s * 0.09], 0.022, 0.016, 8, 'top'); // low voltage terminals
  k.mat(P.black); for (const s of [-1, 0, 1]) k.tube([[x + 0.31, y0 + 0.62, s * 0.09], [x + 0.3, y0 + 0.3, s * 0.13 + 0.05], [0.3, 9.05 - 0.24 * (s + 1), 0.2], [0.05, 9.02 - 0.24 * (s + 1), 0.2]], 0.009, 5, false);
  k.front(x, y0 + 0.5, -0.247, (q) => { q.mat(P.yellow).rect(-0.045, -0.06, 0.09, 0.12, 0.002).mat(P.ink).rect(-0.03, 0.01, 0.06, 0.03, 0.006).rect(-0.03, -0.035, 0.06, 0.03, 0.006); });
  // fuse cut-out on the cross-arm and the leads down to the bushings
  k.mat(P.galv).box(0.1, 10.86, -0.62, 0.16, 0.03, 0.04, 0).mat(GLAZE).cyl([0.2, 10.62, -0.62], [0.2, 10.92, -0.62], 0.026, 0.026, 8).mat(P.greyLight).cyl([0.25, 10.6, -0.62], [0.29, 10.9, -0.62], 0.013, 0.013, 6);
  k.mat(P.black).tube(k.path(8, (t): V3 => [0.02 + 0.2 * t, 11.1 - 0.22 * t, -1.0 + 0.38 * t]), 0.006, 4, false).tube(k.path(10, (t): V3 => [0.25 + 0.22 * t, 10.6 + 0.12 * t - 0.24 * Math.sin(t * Math.PI), -0.62 + 0.52 * t]), 0.007, 4, false);
}

interface Kind { /** cobra head on an arm over the road */ lamp: boolean; arms: boolean; can: boolean; tall?: number }
function pole(k: Kit, o: Kind): void {
  const top = o.tall ?? H;
  k.mat(WOOD).turn(0, 0, k.pick<V2[]>([[R(0) + 0.012, 0], [R(0.4), 0.4], [R(top * 0.33), top * 0.33], [R(top * 0.66), top * 0.66], [R(top) + 0.002, top - 0.02], [R(top) - 0.02, top], [0, top + 0.012]], [[R(0), 0], [R(top), top], [0, top + 0.01]], [[R(0), 0], [R(top), top], [0, top]]), k.pick(18, 12, 6));
  if (o.lamp) {
    const arm = k.path(12, (t): V3 => [0, 8.02 + 0.82 * (1 - (1 - t) ** 2.1), -0.1 - 2.14 * t]); k.mat(P.pole).tube(arm, (t) => 0.034 - 0.006 * t, 9); if (k.mid) k.tube([[0, 7.62, -0.1], [0, 8.03, -0.46], [0, 8.42, -0.74]], 0.016, 6);
    k.at(m4.mul(m4.translate(0, 8.845, -2.24), m4.rotX(0.05)), head); if (k.near) k.mat(P.galv).box(0, 8.12, -0.125, 0.09, 0.4, 0.05, 0.01).box(0, 7.62, -0.125, 0.07, 0.12, 0.05, 0.008);
  }
  if (o.arms) {
    k.mat(WOOD).box(0.13, 10.92, 0, 0.09, 0.115, 2.36, 0.006); for (const z of [-1.02, 1.02]) pin(k, 0.13, 11, z); pin(k, 0, 11.38, 0);
    if (k.mid) for (const s of [-1, 1]) k.mat(P.galv).bar('x', [[s * 0.03, 10.3], [s * 0.66, 10.86]], 0.035, 0.165, 0.175); // braces
    if (k.near) k.bolt([0.18, 10.92, 0], [1, 0, 0], 0.02, 0.02).mat(P.galv).box(0, 11.3, 0.1, 0.05, 0.22, 0.03, 0.004);
  }
  if (o.can) transformer(k);
  if (k.mid) { // rack of the low-voltage wires on the house side, brackets of the telephone cables on the road side
    if (o.arms || top > 8.8) { k.mat(P.galv).box(0, 8.78, 0.135, 0.05, 0.66, 0.02, 0); for (const [y] of POLE.low) k.mat(GLAZE).cyl([0, y - 0.045, POLE.lowAt], [0, y + 0.045, POLE.lowAt], 0.032, 0.032, 8); }
    for (const [y] of POLE.phone) k.mat(P.galv).box(0, y + 0.01, -0.165, 0.045, 0.06, 0.1, 0.004);
  }
  if (!k.near) return;
  for (const y of [6.3, 6.98]) band(k, y);
  // cable risers up the pole, clipped every metre or so, and the ground wire under its strip
  k.mat(P.grey).tube([[0.02, 0, R(0) + 0.045], [0.02, 3.1, R(3.1) + 0.045]], 0.043, 10, false).mat(P.black).tube([[0.02, 3.0, R(3) + 0.045], [0.02, 6.2, R(6.2) + 0.03]], 0.019, 6, false).mat(P.galv).tube([[-0.11, 0, R(0) + 0.002], [-0.1, 8.5, R(8.5) - 0.01]], 0.012, 6, false);
  for (let y = 0.5; y < 6; y += 1.25) k.mat(P.galv).box(0.02, y, R(y) + 0.046, 0.115, 0.022, 0.096, 0.004);
  // number plate, then years of notices: some whole, most of them torn away around their staples
  k.at(m4.mul(m4.translate(0, 2.3, 0), m4.rotY(0.45)), (q) => q.front(0, 0, -R(2.3) - 0.004, (p) => { p.mat(P.yellow).box(0, 0, 0, 0.07, 0.19, 0.004, 0); p.mat(P.ink); for (let i = 0; i < 5; i++) p.rect(-0.018, 0.058 - i * 0.034, 0.036, 0.023, 0.0062); }));
  sheet(k, 1.42, 1.7, 1.7, 2.75, 0.004, P.paper); sheet(k, 1.31, 1.52, 2.5, 3.3, 0.0065, P.cream); sheet(k, 1.62, 1.88, 3.5, 4.35, 0.004, P.white); sheet(k, 1.05, 1.27, 1.2, 1.9, 0.004, P.white); sheet(k, 1.2, 1.35, 4.5, 5.2, 0.005, P.paper); sheet(k, 1.86, 1.99, 2.0, 2.5, 0.005, P.cream);
  k.at(m4.rotY(-0.66), (q) => q.front(0, 1.56, -R(1.56) - 0.0075, (p) => { p.mat(P.ink).print(-0.05, 0.1, 0.1, 0.12, 4, 3, 0.002).rect(-0.052, -0.06, 0.1, 0.045, 0.002); }));
  k.mat(P.galv); for (let i = 0; i < 26; i++) { const a = 1.1 + ((i * 2.399) % 4.3), y = 1.02 + ((i * 0.618) % 1) * 1.0, r = R(y) + 0.003; k.box(Math.cos(a) * r, y, -Math.sin(a) * r, 0.012, 0.004, 0.012, 0); }
}

const LAMP: PropSpec['lights'] = [{ pos: [0, 8.74, -2.72], color: [1, 0.91, 0.79], intensity: 30, range: 28, dir: [0, -1, 0], cone: 1.25, wide: true }]; // the same as lamp_cobra
const TEAL = defineMaterial('prop.pole.teal', { color: [0.08, 0.31, 0.29], rough: 0.42 });
/** Steel pole of Spadina Avenue: green shaft, white arms, a long one over the road and a short one over the pavement. As thick as the concrete pole below, so that signs, notices and clamps fit. */
function greenPole(k: Kit): void {
  const R = (y: number) => Math.max(0.118, 0.158 - 0.0078 * y), over = (z: number, y0: number, rise: number, n: number) => k.path(n, (t): V3 => [0, y0 + rise * (1 - (1 - t) ** 2.2), z * (0.05 + 0.95 * t)]);
  k.mat(TEAL).turn(0, 0, k.mid ? [[0.21, 0], [0.21, 0.05], [0.185, 0.09], [0.18, 0.5], [R(0.56), 0.56], [R(5), 5], [R(7.55), 7.55], [0.135, 7.56], [0.135, 7.7], [0.045, 7.78], [0, 7.79]] : [[0.18, 0], [R(5), 5], [R(7.7), 7.7], [0, 7.78]], k.pick(20, 12, 7));
  k.mat(P.white).cyl([0, 7.76, 0], [0, 9.3, 0], 0.036, 0.03, k.pick(10, 6, 4)); if (k.mid) k.ball([0, 9.35, 0], 0.075, k.pick(12, 8, 6), k.pick(8, 5, 4));
  k.tube(over(-2.24, 7.42, 1.425, k.pick(16, 9, 5)), (t) => 0.046 - 0.014 * t, k.pick(10, 6, 4)); k.at(m4.mul(m4.translate(0, 8.845, -2.24), m4.rotX(0.05)), cobraHead);
  k.tube(over(1.2, 7.5, 0.72, k.pick(12, 7, 4)), (t) => 0.036 - 0.01 * t, k.pick(8, 5, 4)); k.at(m4.mul(m4.mul(m4.translate(0, 8.22, 1.2), m4.rotY(Math.PI)), m4.scale(0.72, 0.72, 0.72)), cobraHead);
  if (!k.near) return; k.mat(P.white).tube([[-0.5, 8.86, 0], [-0.24, 8.96, 0], [0, 8.9, 0], [0.24, 8.96, 0], [0.5, 8.86, 0]], 0.016, 6);
  for (const y of [5.4, 6.2]) k.mat(P.galv).cyl([0, y - 0.025, 0], [0, y + 0.025, 0], R(y) + 0.006, R(y) + 0.006, 16); k.mat(P.grey).tube([[R(0.4) + 0.012, 0.3, 0.03], [R(2) + 0.012, 2.4, 0.03], [R(6) + 0.012, 6.1, 0.03]], 0.013, 6, false); k.mat(TEAL).box(-R(0.8) + 0.004, 0.8, 0, 0.02, 0.24, 0.11, 0.006);
}
/** In the order of the variants in extras.json. */
export const wooden: PropSpec[] = [
  { lodDist: [20, 70], maxDist: 620, solid: 0.24, lights: LAMP, build: (k) => pole(k, { lamp: true, arms: true, can: false }) },
  { lodDist: [20, 70], maxDist: 620, solid: 0.24, lights: LAMP, build: (k) => pole(k, { lamp: true, arms: true, can: true }) },
  { lodDist: [20, 70], maxDist: 620, solid: 0.24, build: (k) => pole(k, { lamp: false, arms: true, can: true }) },
  { lodDist: [20, 70], maxDist: 620, solid: 0.24, build: (k) => pole(k, { lamp: false, arms: true, can: false }) },
  { lodDist: [20, 70], maxDist: 520, solid: 0.24, lights: LAMP, build: (k) => pole(k, { lamp: true, arms: false, can: false, tall: 9.25 }) },
  /** not wood: the green poles of Spadina Avenue */ { lodDist: [24, 80], maxDist: 900, solid: 0.21, lights: LAMP, build: greenPole },
];

/** Round steel pole that holds span wires where no lamp or house can. */
export const tram_pole: PropSpec = {
  lodDist: [22, 80], maxDist: 520, solid: 0.2,
  build(k) {
    const r = (y: number) => 0.135 - 0.0052 * y;
    k.mat(P.greyGreen).turn(0, 0, k.pick<V2[]>([[0.2, 0], [0.2, 0.03], [0.17, 0.05], [0.165, 0.32], [0.14, 0.36], [r(0.4), 0.4], [r(4), 4], [r(8.5), 8.5], [r(8.5) + 0.012, 8.5], [r(8.5) + 0.012, 8.56], [0.05, 8.64], [0, 8.65]], [[0.17, 0], [0.165, 0.32], [r(0.4), 0.38], [r(8.5), 8.5], [0, 8.62]], [[0.15, 0], [r(8.5), 8.5], [0, 8.6]]), k.pick(18, 12, 6));
    if (!k.mid) return;
    for (const y of [6.6, 7.1, 7.6]) k.mat(P.galv).cyl([0, y - 0.03, 0], [0, y + 0.03, 0], r(y) + 0.011, r(y) + 0.011, 14, false);
    if (!k.near) return;
    k.mat(P.greyGreen).box(r(0.8) - 0.002, 0.8, 0, 0.016, 0.24, 0.11, 0.005); k.front(0, 2.2, -r(2.2) - 0.004, (q) => { q.mat(P.white).box(0, 0, 0, 0.075, 0.12, 0.004, 0).mat(P.ink); for (let i = 0; i < 3; i++) q.rect(-0.02, 0.022 - i * 0.032, 0.04, 0.021, 0.006); });
    k.mat(P.paper); k.g.lathe(0, 0, [[r(1.45) + 0.004, 1.4], [r(1.7) + 0.004, 1.68]], 6, [1.4, 2.6]);
  },
};

// ---- what holds the wires; src/world/wires.ts places these, front (-Z) along the wire
const FITTING = defineMaterial('wire.fitting', { color: [0.26, 0.265, 0.27], rough: 0.55, metal: 0.5, noSnow: true }), JACKET = defineMaterial('wire.jacket', { color: [0.052, 0.052, 0.056], rough: 0.72, noSnow: true }), CONDUIT = defineMaterial('wire.conduit', { color: [0.52, 0.53, 0.52], rough: 0.5, noSnow: true });
const small = (build: (k: Kit) => void, maxDist = 62): PropSpec => ({ lodDist: [9, 24], maxDist, solid: 0, build });
/** Around a lamp pole, whose axis is the origin. */
export const wire_collar = small((k) => { k.mat(FITTING).cyl([0, -0.045, 0], [0, 0.045, 0], 0.124, 0.124, k.pick(20, 12, 8), false); k.box(0, 0, -0.142, 0.045, 0.05, 0.045, k.near ? 0.005 : 0); if (k.near) k.box(0, 0, 0.132, 0.07, 0.07, 0.022, 0.004); }, 90);
/** Rosette and eye bolt on a wall. */
export const wire_plate = small((k) => { k.mat(FITTING).cyl([0, 0, 0.02], [0, 0, -0.025], 0.085, 0.075, k.pick(16, 10, 6)); if (k.mid) k.cyl([0, 0, 0], [0, 0, -0.14], 0.014, 0.014, 6); });
export const wire_insulator = small((k) => { k.mat(FITTING).cyl([0, 0, -0.17], [0, 0, 0.17], 0.012, 0.012, 5, false); k.mat(GLAZE).cyl([0, 0, -0.13], [0, 0, 0.13], 0.03, 0.03, k.pick(12, 7, 5)); if (k.mid) for (const t of [-0.08, 0, 0.08]) k.cyl([0, 0, t - 0.012], [0, 0, t + 0.012], 0.046, 0.046, k.pick(14, 8, 5)); }, 80);
/** Insulated hanger on the span wire. */
export const wire_bell = small((k) => { k.mat(GLAZE).cyl([0, -0.11, 0], [0, -0.03, 0], 0.045, 0.03, k.pick(14, 8, 5)); if (k.near) k.mat(FITTING).cyl([0, -0.03, 0], [0, 0.03, 0], 0.02, 0.016, 8); });
/** Grip on the contact wire. */
export const wire_ear = small((k) => { k.mat(FITTING).cyl([0, 0, -0.16], [0, 0, 0.16], 0.014, 0.014, 6); if (k.near) k.box(0, 0.015, 0, 0.03, 0.05, 0.09, 0.004); });
/** Case around a joint of the telephone cable. */
export const wire_splice = small((k) => { k.mat(JACKET).cyl([0, 0, -0.3], [0, 0, 0.3], 0.075, 0.075, k.pick(16, 9, 6)); if (k.near) for (const s of [-1, 1]) k.cyl([0, 0, s * 0.3], [0, 0, s * 0.38], 0.05, 0.03, 12); }, 130);
/** Weather head, pipe and box on a house wall; the wall is 0.12 behind the origin. */
export const wire_entry = small((k) => { k.mat(CONDUIT).cyl([0, -0.9, 0.05], [0, 0.12, 0.05], 0.022, 0.022, k.pick(10, 6, 4)).box(0, -1.0, 0.04, 0.16, 0.24, 0.16, k.near ? 0.006 : 0); if (k.near) k.mat(JACKET).tube([[0, 0, 0], [0, -0.13, -0.03], [0, 0.1, 0.03]], 0.009, 5, false); }, 90);
