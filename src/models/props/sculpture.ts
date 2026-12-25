/** Art in public places that everybody in town knows, in simple shapes of our own: bronze cows and elephants, the fountain of the dogs, a dreaming head, two great forms. */
import { m4, rng, type V2, type V3 } from '../../core/geo.ts';
import { defineMaterial } from '../../core/materials.ts';
import { carve, egg, limb, melt, sculpt, type Solid } from '../sdf.ts';
import type { Kit, PropSpec } from './kit.ts';
import { P } from './mats.ts';

const BRONZE = defineMaterial('art.bronze', { color: [0.215, 0.165, 0.12], rough: 0.4, metal: 0.45, coat: 0.12, tex: 'copper_patina', texSize: 1.7 }), GREEN = defineMaterial('art.bronze.green', { color: [0.33, 0.4, 0.33], rough: 0.55, metal: 0.35, tex: 'copper_patina', texSize: 2.4 }), MARBLE = defineMaterial('art.white', { color: [0.86, 0.85, 0.82], rough: 0.6 });
const CREASE = defineMaterial('art.white.crease', { color: [0.42, 0.41, 0.39], rough: 0.8 });
const IRON = defineMaterial('art.iron.cream', { color: [0.75, 0.72, 0.62], rough: 0.45, coat: 0.2 }), GOLD = defineMaterial('art.gold', { color: [0.95, 0.68, 0.22], rough: 0.22, metal: 1 }), WATER = defineMaterial('art.water', { color: [0.93, 0.95, 0.98], rough: 0.25, translucent: 0.12, emissive: [0.8, 0.92, 1], emit: 0.7, noSnow: true, atlas: 'spray' });
const COAT = ([['brown', [0.32, 0.18, 0.09]], ['white', [0.82, 0.79, 0.72]], ['black', [0.06, 0.055, 0.055]], ['gold', [0.62, 0.41, 0.18]], ['grey', [0.4, 0.39, 0.38]]] as const).map(([n, c]) => defineMaterial(`art.dog.${n}`, { color: [...c], rough: 0.5, coat: 0.15 }));

const turnY = (x: number, z: number, a: number, cz: number): [number, number] => { const c = Math.cos(a), s = Math.sin(a), q = z - cz; return [c * x - s * q, s * x + c * q + cz]; };

/** Cow at rest, 2.4 m long, chin to -Z; `look` turns its head, `nod` lowers it. */
const cow = (look: number, nod: number): Solid => (x, y, z) => {
  const s = Math.abs(x); let d = egg(x, y, z, 0, 0.49, 0.28, 0.5, 0.49, 0.86); d = melt(d, egg(x, y, z, 0, 0.56, -0.36, 0.38, 0.45, 0.5), 0.24); d = melt(d, egg(x, y, z, 0, 0.58, 0.8, 0.4, 0.42, 0.4), 0.2);
  d = melt(d, limb(x, y, z, [0, 0.93, -0.4], [0, 0.94, 0.95], 0.05, 0.055), 0.2); d = melt(d, egg(s, y, z, 0.25, 0.86, 0.62, 0.1, 0.1, 0.13), 0.14); d = melt(d, egg(s, y, z, 0.25, 0.68, -0.42, 0.12, 0.24, 0.17), 0.14);
  d = melt(d, egg(s, y, z, 0.38, 0.35, 0.66, 0.2, 0.33, 0.42), 0.09); d = melt(d, limb(s, y, z, [0.53, 0.13, 0.86], [0.55, 0.09, 0.3], 0.1, 0.06), 0.05); d = melt(d, limb(s, y, z, [0.27, 0.36, -0.5], [0.29, 0.13, -0.92], 0.15, 0.095), 0.1); d = melt(d, limb(s, y, z, [0.29, 0.1, -0.92], [0.23, 0.075, -0.55], 0.085, 0.06), 0.04);
  // neck and head turn together about the withers
  const [hx, hz] = turnY(x, z, look, -0.62), hs = Math.abs(hx), Y = y - nod * Math.min(1, Math.max(0, (-0.62 - hz) / 0.5));
  d = melt(d, limb(hx, Y, hz, [0, 0.7, -0.5], [0, 0.98, -1.0], 0.33, 0.2), 0.2); d = melt(d, limb(hx, Y, hz, [0, 0.3, -0.72], [0, 0.72, -1.02], 0.1, 0.07), 0.16);
  d = melt(d, egg(hx, Y, hz, 0, 1.08, -1.13, 0.165, 0.16, 0.18), 0.1); d = melt(d, limb(hx, Y, hz, [0, 1.03, -1.2], [0, 0.83, -1.5], 0.135, 0.105), 0.07); d = melt(d, limb(hx, Y, hz, [0, 0.92, -1.08], [0, 0.78, -1.42], 0.11, 0.075), 0.08); d = melt(d, egg(hx, Y, hz, 0, 0.8, -1.53, 0.128, 0.1, 0.085), 0.05);
  d = melt(d, egg(hs, Y, hz, 0.115, 1.09, -1.24, 0.05, 0.05, 0.06), 0.05); d = melt(d, egg(hs, Y, hz, 0.27, 1.1, -1.05, 0.15, 0.065, 0.045), 0.045); d = melt(d, egg(hx, Y, hz, 0, 1.23, -1.1, 0.1, 0.05, 0.08), 0.06); d = carve(d, egg(hs, Y, hz, 0.066, 0.82, -1.63, 0.028, 0.024, 0.045), 0.03);
  d = melt(d, limb(x, y, z, [0.02, 0.88, 1.1], [0.16, 0.34, 1.2], 0.042, 0.03), 0.05); d = melt(d, limb(x, y, z, [0.16, 0.34, 1.2], [0.42, 0.06, 1.1], 0.03, 0.055), 0.04); return Math.max(d, 0.004 - y);
};
const bronzeCow = (look: number, nod: number): PropSpec => ({ lodDist: [16, 60], maxDist: 330, solid: 0.75, build(k) { k.mat(BRONZE); sculpt(k.g, cow(look, nod), [-0.95, -0.06, -1.85], [0.95, 1.4, 1.4], k.pick(0.043, 0.085, 0.2)); } });
export const cow_a = bronzeCow(0.12, 0), cow_b = bronzeCow(0.95, 0.02), cow_c = bronzeCow(-0.55, -0.3);

/** Elephant, 3 m at the shoulder, head to -Z; ears and tusks are sheets and tubes of their own. */
const elephant: Solid = (x, y, z) => {
  const s = Math.abs(x); let d = egg(x, y, z, 0, 1.95, 0.35, 0.92, 1.0, 1.5); d = melt(d, egg(x, y, z, 0, 2.1, -0.85, 0.72, 0.82, 0.7), 0.4); d = melt(d, limb(s, y, z, [0.48, 1.5, -0.75], [0.5, 0.0, -0.8], 0.36, 0.27), 0.25); d = melt(d, limb(s, y, z, [0.5, 1.5, 1.2], [0.5, 0.75, 1.32], 0.44, 0.27), 0.25); d = melt(d, limb(s, y, z, [0.5, 0.75, 1.32], [0.5, 0, 1.22], 0.27, 0.27), 0.12);
  d = melt(d, egg(x, y, z, 0, 2.62, -1.62, 0.52, 0.62, 0.58), 0.22); d = melt(d, egg(s, y, z, 0.2, 3.02, -1.62, 0.26, 0.25, 0.32), 0.2); d = melt(d, limb(x, y, z, [0, 2.1, -1.55], [0, 1.95, -2.0], 0.3, 0.16), 0.15); d = carve(d, egg(s, y, z, 0.46, 2.55, -2.05, 0.09, 0.09, 0.14), 0.12);
  for (const [a, b, ra, rb] of [[[0, 2.45, -2.02], [0, 1.75, -2.4], 0.27, 0.2], [[0, 1.75, -2.4], [0, 1.0, -2.52], 0.2, 0.145], [[0, 1.0, -2.52], [0, 0.45, -2.4], 0.145, 0.115], [[0, 0.45, -2.4], [0, 0.32, -2.12], 0.115, 0.1]] as [V3, V3, number, number][]) d = melt(d, limb(x, y, z, a, b, ra, rb), 0.09);
  d = melt(d, egg(s, y, z, 0.27, 2.12, -1.98, 0.13, 0.14, 0.14), 0.08); d = melt(d, limb(x, y, z, [0, 2.35, 1.72], [0.06, 1.05, 1.96], 0.09, 0.06), 0.1); return Math.max(d, 0.004 - y);
};
/** Ear like a big leaf, grown to the side of the head, and the tusk below it. */
function earAndTusk(k: Kit, side: number, spread: number): void {
  const wide = (u: number) => 1.04 * Math.sin(Math.PI * Math.min(1, u * 0.78 + 0.1)) ** 0.55 * (1 - 0.8 * u ** 4), face = (o: number) => (u: number, v: number): V3 => { const w = wide(u) * v, a = spread + 0.55 * v; return [side * (0.4 + Math.sin(a) * w), 3.06 - 1.32 * u + 0.16 * v * (1 - 2 * u) + 0.03 * v * v * Math.sin(u * 19), -1.5 + 0.14 * u + Math.cos(a) * w + 0.05 * v * Math.sin(u * 9 + 1) + o * (1 - v ** 6)]; };
  const [n, m] = k.pick<[number, number]>([18, 9], [9, 4], [5, 2]); k.g.surface(n, m, face(-0.026), { flip: side < 0 }).surface(n, m, face(0.026), { flip: side > 0 });
  k.g.tube([[side * 0.27, 2.14, -1.96], [side * 0.32, 1.86, -2.22], [side * 0.36, 1.68, -2.52], [side * 0.33, 1.66, -2.84], [side * 0.28, 1.76, -3.06]], (t) => 0.078 - 0.055 * t, k.pick(10, 6, 3), true);
}
export const elephants: PropSpec = {
  lodDist: [24, 80], maxDist: 420, solid: 1.6,
  build(k) { const one = (q: Kit, cell: number, spread: number) => { q.mat(BRONZE); sculpt(q.g, elephant, [-1.35, -0.1, -2.85], [1.35, 3.5, 2.2], cell); for (const s of [-1, 1]) earAndTusk(q, s, spread); }; one(k, k.pick(0.085, 0.16, 0.36), 0.62); for (const [x, z, s, a, o] of [[-2.7, -0.9, 0.42, 0.5, 0.3], [2.5, 1.1, 0.5, -0.35, 0.85]] as const) k.at(m4.trs([x, 0, z], a, s), (q) => one(q, q.pick(0.13, 0.24, 0.5), o)); },
};

/** The great sleeping face, 7.4 m, looking to -Z. */
const NECK = 0.95, HEAD = 1.19;
const dreamer: Solid = (x, y0, z) => {
  const y = y0 + NECK, s = Math.abs(x); let d = egg(x, y, z, 0, 5.2, 0.35, 1.2, 1.75, 1.62); d = melt(d, egg(x, y, z, 0, 3.75, 0.02, 1.06, 2.0, 1.42), 0.8); d = melt(d, limb(x, y, z, [0, 0.2, 0.42], [0, 2.5, 0.35], 0.8, 0.84), 0.55); d = melt(d, egg(x, y, z, 0, 2.24, -0.84, 0.46, 0.4, 0.44), 0.62); d = melt(d, egg(s, y, z, 0.58, 3.72, -0.9, 0.36, 0.5, 0.4), 0.55);
  d = melt(d, egg(s, y, z, 0.46, 4.93, -1.13, 0.46, 0.15, 0.2), 0.5); d = carve(d, egg(s, y, z, 0.48, 4.56, -1.72, 0.4, 0.24, 0.24), 0.42); d = melt(d, egg(s, y, z, 0.48, 4.42, -1.12, 0.35, 0.21, 0.26), 0.2);
  d = melt(d, limb(x, y, z, [0, 4.8, -1.3], [0, 3.82, -1.64], 0.09, 0.15), 0.36); d = melt(d, egg(x, y, z, 0, 3.7, -1.67, 0.155, 0.14, 0.15), 0.16); d = melt(d, egg(s, y, z, 0.17, 3.64, -1.5, 0.1, 0.1, 0.14), 0.12);
  d = melt(d, limb(s, y, z, [0, 3.13, -1.34], [0.37, 3.05, -1.15], 0.105, 0.06), 0.16); d = melt(d, limb(s, y, z, [0, 2.9, -1.33], [0.28, 2.96, -1.17], 0.12, 0.075), 0.14); d = melt(d, egg(s, y, z, 1.13, 3.95, 0.2, 0.14, 0.46, 0.28), 0.12);
  d = melt(d, egg(x, y, z, 0, 4.7, 2.0, 0.55, 0.6, 0.5), 0.2); const back = Math.min(1, Math.max(0, (z + 0.62 - (y - 4) * 0.22) * 2.6)) * Math.min(1, Math.max(0, (y - 3.0) * 2.2)); return Math.max(d - back * back * (3 - 2 * back) * (0.06 + 0.014 * Math.sin((y * 0.55 + z * 1.35 + 0.12 * z * z) * 13)), 0.004 - y0);
};
/** Point on the face seen from the front at (x, y). */
const onFace = (x: number, y: number): V3 => { let z = -2.6; for (let i = 0; i < 120; i++) { const d = dreamer(x, y - NECK, z); if (d < 0.002) break; z += d * 0.6; } return [x, y - NECK, z]; };
export const dreaming_head: PropSpec = {
  lodDist: [34, 120], maxDist: 700, solid: 1.45,
  build(k) {
    k.at(m4.trs([0, 0, 0], 0, HEAD), (h) => {
      h.mat(MARBLE); sculpt(h.g, dreamer, [-1.55, -0.12, -2.1], [1.55, 6.4, 2.7], h.pick(0.076, 0.16, 0.4));
      if (h.mid) { h.mat(CREASE); const n = h.pick(16, 7, 3), line = (f: (t: number) => V2, r: number) => h.g.tube(Array.from({ length: n + 1 }, (_, i) => { const p = onFace(...f(i / n)); return [p[0], p[1], p[2] + r * 0.4] as V3; }), (t) => r * (0.3 + 0.7 * Math.sin(Math.PI * t)), 6, true); for (const s of [-1, 1]) line((t) => [s * (0.17 + 0.64 * t), 4.33 - 0.12 * Math.sin(Math.PI * (t * 0.9 + 0.05))], 0.024); line((t) => [-0.36 + 0.72 * t, 3.03 + 0.018 * Math.cos((t - 0.5) * 11)], 0.022); }
    });
    k.mat(P.granite).turn(0, 0.15, [[1.95, 0], [1.95, 0.07], [1.88, 0.1], [0, 0.1]], 44);
  },
};

/** Two great forms leaning on each other, 3.7 m high, with holes one can climb through. */
const formA: Solid = (x, y, z) => { let d = egg(x, y, z, 0, 1.75, 0, 1.55, 1.95, 0.95); d = melt(d, egg(x, y, z, 0.55, 2.7, -0.2, 0.95, 1.0, 0.85), 0.5); d = melt(d, limb(x, y, z, [-0.7, 0.9, 0.1], [-0.85, -0.3, 0.2], 0.75, 0.7), 0.4); d = melt(d, limb(x, y, z, [0.8, 0.8, -0.1], [0.95, -0.3, -0.15], 0.6, 0.58), 0.3); d = carve(d, egg(x, y, z, 0.05, 1.55, 0, 0.72, 0.85, 2.2), 0.35); return Math.max(d, 0.002 - y); };
const formB: Solid = (x, y, z) => { let d = egg(x, y, z, 0, 1.5, 0, 1.35, 1.55, 1.1); d = melt(d, egg(x, y, z, -0.5, 2.55, 0.15, 0.8, 0.85, 0.8), 0.45); d = melt(d, limb(x, y, z, [0.75, 1.2, 0], [1.75, 2.35, 0.1], 0.55, 0.36), 0.4); d = melt(d, limb(x, y, z, [0, 0.8, 0], [0.1, -0.3, 0], 1.05, 1.1), 0.4); d = carve(d, egg(x, y, z, 0.1, 1.45, 0, 0.55, 0.75, 2.4), 0.35); return Math.max(d, 0.002 - y); };
export const two_forms: PropSpec = {
  lodDist: [26, 90], maxDist: 420, solid: 1.5,
  build(k) { const c = k.pick(0.105, 0.19, 0.4); k.mat(GREEN); k.move(-1.35, 0.12, 0.3, (q) => { q.mat(GREEN); sculpt(q.g, formA, [-2.2, -0.1, -1.6], [2.2, 4.1, 1.6], c); }, 0.5); k.move(1.55, 0.12, -0.35, (q) => { q.mat(GREEN); sculpt(q.g, formB, [-2.1, -0.1, -1.6], [2.5, 3.8, 1.6], c); }, -0.35); k.mat(P.concrete).slab(0.1, 0, 0.13, 0, 7.4, 4.4, 0.02); },
};

/** Dog on its feet, 0.62 m long, nose raised to -Z. */
const dog = (sit: boolean): Solid => (x, y, z) => {
  const s = Math.abs(x); let d: number;
  if (sit) { d = limb(x, y, z, [0, 0.14, 0.12], [0, 0.34, -0.07], 0.12, 0.092); d = melt(d, limb(s, y, z, [0.055, 0.26, -0.09], [0.06, 0.02, -0.15], 0.04, 0.026), 0.04); d = melt(d, limb(s, y, z, [0.085, 0.1, 0.1], [0.1, 0.025, -0.06], 0.075, 0.028), 0.04); d = melt(d, limb(x, y, z, [0, 0.07, 0.2], [0.1, 0.03, 0.34], 0.026, 0.014), 0.03); d = melt(d, limb(x, y, z, [0, 0.38, -0.08], [0, 0.5, -0.12], 0.07, 0.055), 0.05); }
  else { d = limb(x, y, z, [0, 0.33, -0.16], [0, 0.32, 0.2], 0.105, 0.082); d = melt(d, limb(s, y, z, [0.06, 0.28, -0.17], [0.062, 0.02, -0.18], 0.042, 0.025), 0.04); d = melt(d, limb(s, y, z, [0.06, 0.28, 0.2], [0.065, 0.02, 0.25], 0.05, 0.024), 0.04); d = melt(d, limb(x, y, z, [0, 0.37, 0.26], [0, 0.52, 0.38], 0.022, 0.012), 0.03); d = melt(d, limb(x, y, z, [0, 0.38, -0.2], [0, 0.5, -0.26], 0.07, 0.055), 0.05); }
  const hz = sit ? -0.13 : -0.27, hy = sit ? 0.55 : 0.55; d = melt(d, egg(x, y, z, 0, hy, hz, 0.07, 0.068, 0.082), 0.04); d = melt(d, limb(x, y, z, [0, hy - 0.005, hz - 0.06], [0, hy + 0.03, hz - 0.16], 0.042, 0.028), 0.03); d = melt(d, limb(s, y, z, [0.055, hy + 0.045, hz + 0.02], [0.095, hy - 0.05, hz + 0.03], 0.024, 0.02), 0.012); return Math.max(d, 0.002 - y);
};
/** Two basins on a stem, dogs on every rim, and what they all stare at on top. Stands in a pool; the dogs spit water into it. */
export const dog_fountain: PropSpec = {
  lodDist: [20, 70], maxDist: 420, solid: 5.6,
  build(k) {
    const T = Math.PI * 2, R = rng(19); k.mat(P.granite).turn(0, 0, [[6.0, 0], [6.0, 0.42], [5.94, 0.46], [5.56, 0.46], [5.5, 0.42], [5.5, 0.02]], 64);
    k.mat(IRON).turn(0, 0, k.pick<V2[]>([[1.25, 0], [1.2, 0.2], [0.8, 0.32], [0.55, 0.6], [0.5, 1.15], [0.62, 1.32], [1.3, 1.5], [2.15, 1.78], [2.32, 1.98], [2.36, 2.08], [2.28, 2.1], [2.05, 1.96], [0.5, 1.9]], [[1.25, 0], [0.55, 0.6], [0.62, 1.32], [2.15, 1.78], [2.36, 2.08], [2.05, 1.96], [0.5, 1.9]], [[1.2, 0], [0.55, 0.7], [2.3, 1.95], [2.3, 2.08], [0.4, 1.95]]), 48);
    k.turn(0, 0, k.pick<V2[]>([[0.5, 1.9], [0.34, 2.1], [0.27, 2.7], [0.36, 2.95], [0.72, 3.08], [1.1, 3.26], [1.2, 3.4], [1.13, 3.42], [0.95, 3.33], [0.25, 3.28], [0.14, 3.5], [0.11, 3.95], [0.18, 4.05], [0.1, 4.12], [0, 4.13]], [[0.5, 1.9], [0.27, 2.7], [1.1, 3.26], [1.2, 3.4], [0.95, 3.33], [0.14, 3.5], [0, 4.13]], [[0.45, 1.9], [0.3, 2.8], [1.2, 3.35], [0.2, 3.4], [0, 4.1]]), 36);
    k.mat(GOLD).at(m4.mul(m4.translate(0, 4.27, 0), m4.rotZ(0.25)), (q) => { q.cyl([-0.24, 0, 0], [0.24, 0, 0], 0.05, 0.05, 12, false); for (const s of [-1, 1]) for (const t of [-1, 1]) q.ball([s * 0.26, t * 0.055, 0], 0.075, 12, 8); });
    if (k.mid) { k.mat(P.glass); k.turn(0, 0, [[2.12, 2.005], [0.3, 2.006]], 36).turn(0, 0, [[1.02, 3.36], [0.2, 3.361]], 28); }
    // the pack: on the ground around the basin, on its rim, on the lower bowl
    const place = (r: number, y: number, a: number, s: number, sit: boolean, coat: number, inward = true) => k.at(m4.trs([Math.sin(a) * r, y, Math.cos(a) * r], inward ? a : a + Math.PI, s), (q) => { q.mat(COAT[coat]!); if (q.mid) { sculpt(q.g, dog(sit), [-0.16, -0.03, -0.5], [0.2, 0.7, 0.45], q.pick(0.031, 0.058, 0.1)); if (q.near) { const hz = sit ? -0.13 : -0.27; q.mat(P.ink).ball([0, 0.592, hz - 0.186], 0.015, 8, 6); for (const e of [-1, 1]) q.ball([e * 0.037, 0.583, hz - 0.062], 0.0105, 8, 6); } } else q.box(0, 0.3, 0, 0.18, 0.42, 0.4, 0); });
    const jet = (r: number, y: number, a: number, r1: number, y1: number, up: number) => { if (!k.mid) return; const g = k.g, n = k.pick(9, 5, 3), s = Math.sin(a), c = Math.cos(a); g.beginPart({ kind: 'jet', pivot: [s * r, y, c * r], radius: 0.4 + a * 0.12 }); k.mat(WATER); for (const turn of [0, 1]) for (let i = 0; i < n; i++) { const p = (t: number): V3 => { const q = r + (r1 - r) * t; return [s * q, y + (y1 - y) * t + up * 4 * t * (1 - t), c * q]; }, w = (t: number) => 0.03 + 0.05 * t, A = p(i / n), B = p((i + 1) / n), o = (t: number): V3 => (turn ? [0, w(t), 0] : [c * w(t), 0, -s * w(t)]), a0 = o(i / n), b0 = o((i + 1) / n); g.quad([A[0] - a0[0], A[1] - a0[1], A[2] - a0[2]], [A[0] + a0[0], A[1] + a0[1], A[2] + a0[2]], [B[0] + b0[0], B[1] + b0[1], B[2] + b0[2]], [B[0] - b0[0], B[1] - b0[1], B[2] - b0[2]], [[0, i / n], [1, i / n], [1, (i + 1) / n], [0, (i + 1) / n]]); } g.endPart(); };
    for (let i = 0; i < 12; i++) { const a = (i / 12) * T + R() * 0.12, s = 0.78 + R() * 0.5, sit = i % 3 === 1; place(5.75, 0.46, a, s, sit, i % 5); jet(5.75 - 0.42 * s, 0.46 + 0.58 * s, a, 2.9, 0.12, 0.75); }
    for (let i = 0; i < 6; i++) { const a = ((i + 0.5) / 6) * T, s = 0.72 + R() * 0.22; place(2.2, 2.08, a, s, i % 2 === 0, (i * 2 + 1) % 5); jet(2.2 - 0.42 * s, 2.08 + 0.58 * s, a, 0.75, 2.05, 0.42); } for (let i = 0; i < 4; i++) { const a = (i / 4) * T; if (k.mid) jet(1.16, 3.42, a + 0.4, 1.75, 2.02, 0.05); }
  },
};

/** Red columns on the streetcar platform of Chinatown, 6.4 m high. What winds around their heads is a twisted body of our own making with a ball in its arm, not the artist's figures. Leans to -Z. */
const SALMON = defineMaterial('art.gate.column', { color: [0.76, 0.38, 0.36], rough: 0.42 }), WINE = defineMaterial('art.gate.foot', { color: [0.42, 0.07, 0.08], rough: 0.4 }), CLAY = defineMaterial('art.gate.body', { color: [0.72, 0.24, 0.15], rough: 0.72 }), BALL = defineMaterial('art.gate.ball', { color: [0.8, 0.27, 0.1], rough: 0.6 });
/** A body along points [z, y, radius], in three strands that wind around each other. */
const winding = (paths: [number, number, number][][]): Solid => {
  const bits: { a: V3; b: V3; ra: number; rb: number; s: number; l: number }[] = []; for (const p of paths) { let s = 0; for (let i = 0; i + 1 < p.length; i++) { const [z0, y0, r0] = p[i]!, [z1, y1, r1] = p[i + 1]!, l = Math.hypot(z1 - z0, y1 - y0), w = (q: number, r: number) => (r < 0.1 ? 0 : 0.085 * Math.sin(q * 3.1)); bits.push({ a: [w(s, r0), y0, z0], b: [w(s + l, r1), y1, z1], ra: r0, rb: r1, s, l }); s += l; } }
  return (x, y, z) => { let d = 9, near = 9, groove = 0; for (const q of bits) { const e = limb(x, y, z, q.a, q.b, q.ra, q.rb); if (e < near) { near = e; const dy = q.b[1] - q.a[1], dz = q.b[2] - q.a[2], t = Math.min(1, Math.max(0, ((y - q.a[1]) * dy + (z - q.a[2]) * dz) / (q.l * q.l))), side = ((z - q.a[2]) * dy - (y - q.a[1]) * dz) / q.l; const at = q.s + t * q.l, r = q.ra + (q.rb - q.ra) * t; groove = r < 0.055 ? 0 : (0.62 - Math.abs(Math.sin(at * 3.4 + Math.atan2(x, side) * 1.5))) * Math.min(0.062, r * 0.34) - 0.16 * r * Math.sin(at * 7.3) * Math.sin(at * 2.9); } d = d > 8 ? e : melt(d, e, 0.09); } return d + groove; };
};
const gate = (paths: [number, number, number][][]): PropSpec => ({
  lodDist: [22, 75], maxDist: 420, solid: 0.24,
  build(k) {
    k.mat(WINE).turn(0, 0, k.mid ? [[0.33, 0], [0.33, 0.035], [0.235, 0.04], [0.235, 0.12], [0.19, 0.16], [0.19, 1.9], [0, 1.9]] : [[0.19, 0], [0.19, 1.9], [0, 1.9]], k.pick(24, 14, 7)); k.mat(SALMON).cyl([0, 1.9, 0], [0, 6.1, 0], 0.185, 0.185, k.pick(24, 14, 7), false);
    k.mat(CLAY); sculpt(k.g, winding(paths), [-0.5, 3.3, -2.2], [0.5, 7.05, 0.98], k.pick(0.056, 0.105, 0.22)); k.mat(BALL).ball([0, 5.17, -0.68], 0.23, k.pick(18, 10, 6), k.pick(12, 7, 4)); if (k.near) k.mat(GOLD).box(0, 1.45, 0.187, 0.2, 0.26, 0.006, 0.002);
  },
});
const ARM: [number, number, number][] = [[0.28, 4.62, 0.12], [-0.12, 4.9, 0.16], [-0.42, 5.08, 0.13], [-0.98, 5.12, 0.13], [-1.38, 5.16, 0.19]];
/** Tips that stand off the body like leaves: from [z, y] towards an angle, with a length. */
const tip = (z: number, y: number, a: number, l: number): [number, number, number][] => [[z, y, 0.12], [z - Math.cos(a) * l * 0.55, y + Math.sin(a) * l * 0.55, 0.085], [z - Math.cos(a + 0.35) * l, y + Math.sin(a + 0.35) * l, 0.028]];
export const gate_north: PropSpec = gate([[[0.36, 5.2, 0.07], [0.42, 5.7, 0.13], [0.16, 6.12, 0.2], [-0.35, 6.3, 0.23], [-0.85, 6.26, 0.22], [-1.25, 5.98, 0.21], [-1.42, 5.5, 0.22], [-1.44, 5.0, 0.25], [-1.32, 4.5, 0.26], [-1.0, 4.1, 0.22], [-0.45, 3.93, 0.2], [0.1, 4.02, 0.18], [0.42, 4.26, 0.13], [0.55, 4.6, 0.06]], ARM, [[-1.2, 6.05, 0.13], [-1.62, 6.3, 0.12], [-1.98, 6.62, 0.09]], [[-1.62, 6.3, 0.12], [-1.95, 6.08, 0.1]], [[0.1, 4.02, 0.1], [0.34, 3.82, 0.08], [0.62, 3.74, 0.05]], tip(-1.45, 5.35, 0.5, 0.5), tip(-1.44, 4.85, 0.15, 0.46), tip(-1.3, 4.35, -0.4, 0.5), tip(-0.4, 6.35, 1.5, 0.42), tip(0.3, 6.1, 2.4, 0.46), tip(-0.5, 3.95, -1.5, 0.36), tip(-0.3, 5.0, 1.3, 0.34)]);
export const gate_south: PropSpec = gate([[[0.62, 5.62, 0.06], [0.5, 6.05, 0.15], [0.2, 6.3, 0.25], [-0.2, 6.28, 0.22], [-0.72, 6.14, 0.15], [-1.18, 6.12, 0.2], [-1.5, 5.72, 0.24], [-1.4, 5.2, 0.19], [-1.48, 4.65, 0.24], [-1.36, 4.12, 0.24], [-0.92, 3.9, 0.16], [-0.3, 4.02, 0.17], [0.25, 4.12, 0.17], [0.62, 4.02, 0.1]], ARM, [[-1.3, 6.15, 0.14], [-1.3, 6.55, 0.13], [-1.12, 6.8, 0.05]], [[-1.52, 5.9, 0.13], [-1.82, 6.25, 0.1], [-1.86, 6.58, 0.05]], [[0.45, 5.95, 0.12], [0.62, 5.3, 0.12], [0.4, 4.95, 0.09]], [[0.55, 4.03, 0.07], [0.76, 4.25, 0.03]], tip(-1.5, 5.5, 0.2, 0.44), tip(-1.46, 4.75, 0.4, 0.48), tip(-1.3, 4.1, -0.7, 0.5), tip(-0.75, 6.2, 1.2, 0.4), tip(0.45, 6.15, 2.7, 0.42), tip(-0.6, 3.92, -1.2, 0.36), tip(-1.0, 5.15, 1.6, 0.32)]);
