/**
 * The other sculptures of the Princes' Gates (Charles D. McKechnie, 1927), worked out from photos on Wikimedia Commons (docs/credits/landmarks.md).
 * Every figure stands on y = 0 and looks along -z (its right at +x). `mirror` gives the counterpart on the other side.
 */
import { add, block, clamp, cross, curve, drape, egg, limb, mix, mul, norm, ring, smooth, sub, turned, type Axes, type P3, type Part } from './field.ts';
import { arm, cloth, feather, flow, group, hand, head, panel, place, ridge, rope } from './body.ts';

export const mirror = (l: Part[]): Part[] => l.map((p) => ({ ...p, box: [-p.box[3]!, p.box[1]!, p.box[2]!, -p.box[0]!, p.box[4]!, p.box[5]!], d: (x, y, z) => p.d(-x, y, z) }));
/** Grown by `s` and moved. */
export const moved = (l: Part[], o: P3, s = 1): Part[] => l.map((p) => ({ ...p, k: p.k * s, box: [0, 1, 2].map((i) => p.box[i]! * s + o[i]!).concat([0, 1, 2].map((i) => p.box[i + 3]! * s + o[i]!)), d: (x, y, z) => p.d((x - o[0]) / s, (y - o[1]) / s, (z - o[2]) / s) * s }));
/** Turned about the vertical, `a` radians. */
export const spun = (l: Part[], a: number): Part[] => { const c = Math.cos(a), s = Math.sin(a); return l.map((p) => { const X = [p.box[0]!, p.box[3]!], Z = [p.box[2]!, p.box[5]!], q = X.flatMap((x) => Z.map((z) => [x * c + z * s, -x * s + z * c] as const)); return { ...p, box: [Math.min(...q.map((e) => e[0])), p.box[1]!, Math.min(...q.map((e) => e[1])), Math.max(...q.map((e) => e[0])), p.box[4]!, Math.max(...q.map((e) => e[1]))], d: (x, y, z) => p.d(x * c - z * s, y, x * s + z * c) }; }); };
const cut = (p: Part): Part => ({ ...p, cut: true });
/** Folds all round an axis: [angle, height, half width] at a hem, fading upwards. */
const pleats = (n: number, h: number, seed: number) => (a: number): number => h * (ridge((a / (2 * Math.PI)) * n + 0.3 * Math.sin(a * 2 + seed) + 0.16 * Math.sin(a * 5 + seed * 2)) - 0.35);

/** Head under a cloth that falls to the breast, with a wreath of leaves on it. */
function veiled(c: P3, h: number, ax: Axes, side = 0): Part[] {
  const s = h / 0.23, P = (x: number, y: number, z: number): P3 => place(c, ax, [x, y, z], s), l = head(c, h, ax, 'veil');
  l.push(group([{ ...egg(P(0, 0.034, 0.022), [0.09 * s, 0.099 * s, 0.103 * s], 0, ax) }, egg(P(0, -0.06, 0.055), [0.088 * s, 0.13 * s, 0.075 * s], 0.05 * s, ax), cut(egg(P(0, -0.02, -0.075), [0.061 * s, 0.092 * s, 0.075 * s], 0.012 * s, ax))], 0.004 * s));
  for (const q of [-1, 1]) l.push(...flow([[P(q * 0.074, 0.03, -0.035), 0.014 * s], [P(q * 0.079, -0.05, -0.02), 0.021 * s], [P(q * 0.088, -0.13, -0.022), 0.028 * s], [P(q * (0.1 + (q === side ? 0.02 : 0)), -0.24, -0.05), 0.026 * s]], 5, 0.02 * s), ...flow([[P(q * 0.088, 0.0, 0.0), 0.018 * s], [P(q * 0.1, -0.12, 0.01), 0.03 * s], [P(q * 0.125, -0.22, -0.01), 0.03 * s]], 5, 0.03 * s));
  for (let i = 0; i < 15; i++) { const a = (i / 15) * Math.PI * 2, t: P3 = [Math.cos(a), 0, Math.sin(a)], o = P(t[0] * 0.092, 0.082 + 0.008 * Math.sin(a * 3), 0.018 + t[2] * 0.104), up = norm(add(add(ax[1], add(mul(ax[0], t[0]), ax[2], t[2]), 0.35), mul(add(mul(ax[0], -t[2]), ax[2], t[0]), 0.5 * (i % 2 ? 1 : -1)))), n = norm(cross(up, add(mul(ax[0], -t[2]), ax[2], t[0]))); l.push(egg(o, [0.02 * s, 0.03 * s, 0.009 * s], 0.003 * s, [norm(cross(up, n)), up, n])); }
  return l;
}

/** Woman of nearly 3 m in a long dress, skirt and short sleeves: what the two corner figures share. `tie` is the side of the knot in her sash. */
function woman(tie: 1 | -1): Part[] {
  const l: Part[] = [], body = [egg([0, 2.13, 0.02], [0.35, 0.42, 0.235]), limb([-0.29, 2.36, 0.03], [0.29, 2.36, 0.03], 0.12, 0.12, 0.14), egg([0.15, 2.14, -0.15], [0.14, 0.14, 0.12], 0.06), egg([-0.15, 2.14, -0.15], [0.14, 0.14, 0.12], 0.06), egg([0, 1.72, 0.03], [0.31, 0.3, 0.24], 0.14), egg([0, 1.42, 0.05], [0.37, 0.34, 0.27], 0.16)];
  l.push(cloth(body, 0.02, (x, y, z) => 0.016 * (panel(x * 3.4 + (2.2 - y) * 0.5 * Math.sign(x)) - 0.6) * smooth(2.4, 2.1, y) + (z > 0 ? 0.012 * (ridge(x * 5) - 0.4) : 0), 0.03));
  // dress to the ground, the skirt over it in two tiers
  l.push(drape(0, 1.5, () => [0, 0.03], (t, a) => 1 / Math.hypot(Math.cos(a) / (0.36 + 0.06 * (1 - t)), Math.sin(a) / (0.27 + 0.07 * (1 - t))) + pleats(11, 0.055, 1)(a) * (1 - 0.6 * t), 0.55, 0.02));
  const tier = (y0: number, y1: number, w: number, f: number, n: number, seed: number, dip: number): Part => { const D = drape(y0 - 0.1, y1, () => [0, 0.03], (t, a) => 1 / Math.hypot(Math.cos(a) / (0.37 + w * (1 - t)), Math.sin(a) / (0.28 + w * (1 - t))) + pleats(n, f, seed)(a) * (0.1 + 0.9 * (1 - t) ** 1.4), 0.65, 0.02); return { ...D, d: (x, y, z) => Math.max(D.d(x, y, z), (y0 + dip * x + 0.03 * Math.sin(Math.atan2(z, x) * n * 0.5 + seed) - y) * 0.85) }; };
  l.push(tier(0.62, 1.6, 0.1, 0.05, 9, 2, 0.12 * tie), tier(0.92, 1.72, 0.14, 0.045, 8, 0.5, 0.05 * tie));
  l.push(limb([0.14, 0.05, -0.24], [0.16, 0.035, -0.44], 0.08, 0.05, 0.03), limb([-0.15, 0.05, -0.22], [-0.18, 0.035, -0.4], 0.08, 0.05, 0.03));
  // sash with a knot, its ends hang down
  for (let j = 0; j < 3; j++) l.push(...flow([0, 1, 2, 3, 4, 5, 6, 7].map((i) => { const a = (i / 8) * Math.PI * 2, c = Math.cos(a); return [[c * 0.355, 1.62 - 0.055 * j + 0.05 * c * tie * -1, 0.03 + Math.sin(a) * 0.285], 0.036 + 0.008 * Math.sin(i * 2 + j)] as const; }), 4, 0.02, true));
  l.push(egg([tie * 0.25, 1.52, -0.21], [0.1, 0.085, 0.085], 0.03)); for (let j = 0; j < 4; j++) l.push(...flow([[[tie * 0.25, 1.5, -0.22], 0.045], [[tie * (0.27 + 0.045 * j), 1.24, -0.27 + 0.03 * j], 0.042], [[tie * (0.25 + 0.075 * j), 0.95 + 0.08 * j, -0.29 + 0.05 * j], 0.036]], 5, 0.02));
  for (const q of [-1, 1]) l.push(limb([0, 2.3, 0.04], [q * 0.34, 2.36, 0.04], 0.1, 0.105, 0.06)); l.push(limb([0, 2.34, 0.04], [0, 2.62, 0], 0.105, 0.09, 0.05)); return l;
}
/** Bare arm out of a wide sleeve that ends at the elbow. */
const sleeved = (s: P3, e: P3, w: P3): Part[] => { const d = norm(sub(e, s)); return [...arm(s, e, w, 0.085, 0.05), limb(s, mix(s, e, 0.55), 0.135, 0.15, 0.05), limb(mix(s, e, 0.55), add(e, d, 0.02), 0.15, 0.155, 0.02), ring(add(e, d, 0.02), 0.115, 0.05, 0.02, ((y: P3): Axes => { const x = norm(cross(y, [0.3, 0.2, 1])); return [x, y, cross(x, y)]; })(d))]; };
const grip = (w: P3, to: P3, back: P3, side: 1 | -1, bend: number, s = 1.75): Part[] => { const y = norm(sub(to, w)), x = norm(cross(y, back)); return hand(w, s, [x, y, cross(x, y)], side, bend); };

/** Woman with a beehive before her: industry. */
export function bees(): Part[] {
  const l = woman(1), eR: P3 = [0.5, 1.92, -0.08], wR: P3 = [0.17, 1.83, -0.4], eL: P3 = [-0.51, 1.88, -0.06], wL: P3 = [-0.3, 1.72, -0.4];
  l.push(...veiled([0, 2.755, -0.03], 0.42, turned(0.02, 0, -0.12)), ...sleeved([0.36, 2.34, 0.03], eR, wR), ...sleeved([-0.36, 2.34, 0.03], eL, wL));
  l.push({ k: 0.004, box: [-0.36, 1.66, -0.66, 0.2, 2.13, -0.12], d: (x, y, z) => { const t = clamp((y - 1.68) / 0.42), r = 0.235 * Math.sqrt(Math.max(0, 1 - t ** 2.4)) + 0.014 * Math.abs(Math.sin(t * Math.PI * 7)); return Math.max((Math.hypot(x + 0.09, (z + 0.39) * 1.05) - r) * 0.6, 1.68 - y, y - 2.11); } }, limb([-0.32, 1.67, -0.39], [0.14, 1.67, -0.39], 0.035, 0.035, 0.02));
  l.push(...grip(wR, [-0.05, 1.86, -0.62], [0, 1, 0.2], 1, 0.5), ...grip(wL, [-0.1, 1.68, -0.62], [0, -1, 0.2], -1, 0.6)); return l;
}
/** Woman with a horn of plenty that rises to her right shoulder: the harvest. */
export function plenty(): Part[] {
  const l = woman(-1), eR: P3 = [0.53, 1.95, -0.1], wR: P3 = [0.33, 2.02, -0.42], eL: P3 = [-0.5, 1.88, -0.08], wL: P3 = [-0.2, 1.72, -0.41];
  l.push(...veiled([0, 2.755, -0.03], 0.42, turned(0.02, 0, 0.15), -1), ...sleeved([0.36, 2.34, 0.03], eR, wR), ...sleeved([-0.36, 2.34, 0.03], eL, wL));
  const H: [P3, number][] = [[[-0.27, 1.62, -0.36], 0.045], [[-0.1, 1.68, -0.42], 0.085], [[0.08, 1.85, -0.42], 0.125], [[0.22, 2.08, -0.38], 0.155], [[0.28, 2.26, -0.34], 0.165]]; l.push(...flow(H, 5, 0.01));
  for (let i = 0; i < 7; i++) { const t = i / 7, k = Math.min(3, Math.floor(t * 4)), f = t * 4 - k, p = mix(H[k]![0], H[k + 1]![0], f), n = norm(sub(H[k + 1]![0], H[k]![0])), r = H[k]![1] + (H[k + 1]![1] - H[k]![1]) * f, x = norm(cross(n, [0.2, 0.3, 1])); l.push(ring(p, r * 0.96, 0.02, 0.01, [norm(add(x, n, 0.4)), norm(add(n, x, -0.4)), cross(x, n)])); }
  const up = norm([0.12, 1, 0.12]), X = norm(cross(up, [0, 0, 1])), Zx = cross(X, up); for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2, r = 0.205 + 0.02 * Math.cos(i * Math.PI); l.push(egg(add(add([0.3, 2.31 + 0.012 * Math.sin(a * 7), -0.33], X, Math.cos(a) * r), Zx, Math.sin(a) * r), [0.055, 0.038, 0.055], 0.02)); } l.push(egg([0.3, 2.32, -0.33], [0.2, 0.05, 0.2], 0.03));
  for (let i = 0; i < 12; i++) { const a = i * 2.4, r = 0.13 * Math.sqrt((i % 9) / 9); l.push(egg([0.31 + Math.cos(a) * r, 2.4 + 0.045 * (1 - r / 0.13) + (i > 8 ? 0.05 : 0), -0.33 + Math.sin(a) * r], [0.062, 0.058, 0.062], 0.004)); }
  l.push(...grip(wR, [0.12, 2.12, -0.62], [0.4, 0.2, 1], 1, 0.55), ...grip(wL, [0.05, 1.68, -0.6], [0, -1, 0.3], -1, 0.6)); return l;
}

/** Man seated on the side of the vessel, his back to the front, leaning on one arm; cloth over his thighs. Seat at y = 0, his outer side at +x. */
export function rower(): Part[] {
  const l: Part[] = [egg([0, 0.86, 0.02], [0.33, 0.3, 0.2]), egg([0.02, 0.5, 0.03], [0.255, 0.3, 0.19], 0.14), egg([0.02, 0.17, 0.05], [0.33, 0.24, 0.26], 0.14), limb([-0.33, 1.05, 0], [0.33, 1.08, 0], 0.12, 0.12, 0.12), limb([0, 1.05, 0], [0.02, 1.32, -0.02], 0.13, 0.105, 0.08), egg([0.19, 0.88, 0.13], [0.15, 0.17, 0.09], 0.07), egg([-0.19, 0.88, 0.13], [0.15, 0.17, 0.09], 0.07)];
  l.push(cut(rope([[[0, 1.02, 0.25], 0.03], [[0.01, 0.7, 0.245], 0.035], [[0.02, 0.34, 0.27], 0.03]], 0.09))); // hollow of the spine
  l.push(...head([0.03, 1.5, -0.03], 0.36, turned(0.06, 0.02, -0.7), 'short'), ...arm([0.39, 1.06, 0.02], [0.52, 0.58, 0.04], [0.5, 0.12, 0.02], 0.1), ...arm([-0.38, 1.03, 0], [-0.5, 0.6, -0.16], [-0.42, 0.34, -0.45], 0.1), ...grip([0.5, 0.12, 0.02], [0.52, -0.06, 0.0], [1, 0, 0.2], 1, 0.4, 1.7));
  const legs = [limb([0.14, 0.16, -0.05], [0.3, 0.22, -0.7], 0.2, 0.14, 0.08), limb([0.3, 0.22, -0.7], [0.42, -0.3, -0.95], 0.13, 0.08, 0.02), limb([-0.14, 0.16, -0.05], [-0.14, 0.24, -0.72], 0.2, 0.14, 0.08), limb([-0.14, 0.24, -0.72], [-0.08, -0.3, -0.95], 0.13, 0.08, 0.02)];
  l.push(...legs, cloth([egg([0.04, 0.1, -0.05], [0.36, 0.2, 0.34]), ...legs.slice(0, 1), legs[2]!], 0.025, (x, y, z) => 0.022 * (ridge(x * 4 + z * 1.5 + y * 2) - 0.4), 0.04, 0.03)); for (let j = 0; j < 5; j++) l.push(...flow([[[0.3 - 0.05 * j, 0.2 - 0.02 * j, 0.24], 0.05], [[0.42 - 0.06 * j, 0.03, 0.26 + 0.03 * j], 0.055], [[0.62 - 0.05 * j, -0.12, 0.2 + 0.05 * j], 0.045]], 5, 0.03)); return l;
}

/** Sea horse breasting the waves, looking to +x: neck and head of a horse, fins instead of hooves, the tail lost in the water. 1.5 m tall. */
export function seahorse(): Part[] {
  const l: Part[] = [egg([-0.12, 0.42, 0], [0.42, 0.38, 0.27]), egg([0.16, 0.52, 0], [0.27, 0.33, 0.24], 0.12), ...flow([[[0.0, 0.62, 0], 0.27], [[-0.1, 0.92, 0], 0.2], [[-0.02, 1.16, 0], 0.145], [[0.12, 1.28, 0], 0.115]], 6, 0.08)];
  const H = turned(0, -0.42, 0), P = (x: number, y: number, z: number): P3 => place([0.12, 1.29, 0], H, [x, y, z]);
  l.push(limb(P(0, 0, 0), P(0.34, 0.0, 0), 0.115, 0.07, 0.05), limb(P(0.34, 0, 0), P(0.47, 0.005, 0), 0.068, 0.062, 0.03), limb(P(0.02, -0.08, 0), P(0.38, -0.085, 0), 0.075, 0.04, 0.04), cut(limb(P(0.32, -0.052, 0), P(0.54, -0.062, 0), 0.012, 0.02, 0.01)), egg(P(0.47, -0.095, 0), [0.05, 0.03, 0.045], 0.02, H));
  for (const q of [-1, 1]) l.push(egg(P(0.12, 0.035, q * 0.088), [0.035, 0.026, 0.022], 0.012, H), limb(P(0.05, 0.085, q * 0.09), P(0.22, 0.05, q * 0.07), 0.02, 0.014, 0.015), cut(egg(P(0.5, 0.022, q * 0.05), [0.02, 0.014, 0.02], 0.012, H)), egg(P(0.5, 0.045, q * 0.045), [0.03, 0.014, 0.02], 0.01, H), limb(P(-0.03, 0.09, q * 0.05), P(-0.06, 0.23, q * 0.06), 0.034, 0.01, 0.015), egg(P(0.02, -0.03, q * 0.075), [0.085, 0.085, 0.04], 0.03, H));
  for (let i = 0; i < 13; i++) { const t = i / 12, c = curve([[0, 0.1], [0.3, -0.2], [0.65, -0.29], [1, -0.18]])(t), y = 1.44 - 0.98 * t, a = 0.9 + t * 0.75; l.push(...flow([[[c + 0.1, y, 0], 0.05], [[c - 0.03 * Math.sin(a), y + 0.03, (i % 2 ? 1 : -1) * 0.045], 0.052], [[c - 0.15 * Math.sin(a), y - 0.06, (i % 2 ? 1 : -1) * 0.07], 0.03]], 4, 0.012)); }
  for (const q of [-1, 1]) { const E: P3 = [0.5, 0.52 + 0.05 * q, q * 0.26], W: P3 = [0.62, 0.2, q * 0.3]; l.push(limb([0.18, 0.5, q * 0.14], E, 0.14, 0.085, 0.06), limb(E, W, 0.085, 0.06, 0.02)); for (let j = 0; j < 4; j++) { const a = -0.9 + j * 0.42; l.push(...flow([[W, 0.05], [[W[0] + 0.14 * Math.cos(a), W[1] + 0.12 * Math.sin(a) - 0.02, W[2] + q * 0.02 * j], 0.045], [[W[0] + 0.26 * Math.cos(a), Math.max(0.02, W[1] + 0.22 * Math.sin(a) - 0.06), W[2] + q * 0.03 * j], 0.022]], 4, 0.02)); } }
  l.push(...flow([[[-0.42, 0.34, 0.02], 0.25], [[-0.72, 0.2, 0.05], 0.19], [[-1.0, 0.22, 0.02], 0.13], [[-1.1, 0.42, 0], 0.09]], 6, 0.06)); for (let j = 0; j < 5; j++) l.push(...flow([[[-1.08, 0.42, 0], 0.05], [[-1.2 + 0.09 * j, 0.58, 0.04 * (j - 2)], 0.045], [[-1.32 + 0.16 * j, 0.7 - 0.02 * Math.abs(j - 2), 0.06 * (j - 2)], 0.018]], 4, 0.02)); return l;
}

/** One crest of the wave band, curling to +x (`dir` 1): a solid swell with a spiral cut into its end, 0.42 m long. */
export const crestOf = (o: P3, dir: 1 | -1, deep = 0.1): Part => {
  const w = rope(Array.from({ length: 20 }, (_, i) => { const a = 2.6 - (i / 19) * 9.4, r = 0.15 * (1 - 0.041 * i); return [[0.03 + Math.cos(a) * r, 0.16 + Math.sin(a) * r, 0], 0.015] as const; })), D = (x: number, y: number): number => Math.max(Math.min(Math.hypot(x - 0.03, y - 0.16) - 0.165, Math.max(y - 0.05 - 0.17 * smooth(-0.3, 0.0, x), Math.abs(x) - 0.3) * 0.8), -w.d(x, y, 0) * 0.9 + 0.001);
  return { k: 0.012, box: [o[0] - 0.32, o[1] - 0.1, o[2] - deep - 0.03, o[0] + 0.32, o[1] + 0.34, o[2] + deep + 0.03], d: (x, y, z) => { const X = (x - o[0]) * dir, Y = y - o[1], e = Math.abs(z - o[2]) - deep + 0.03, solid = Math.min(Math.hypot(X - 0.03, Y - 0.16) - 0.165, Math.max(Y - 0.05 - 0.17 * smooth(-0.3, 0, X), Math.abs(X) - 0.3) * 0.8), q = e > -0.03 ? Math.max(solid, D(X, Y) > solid + 0.002 ? solid + 0.028 : solid) : solid; return (e > 0 && q > 0 ? Math.hypot(e, q) : Math.max(e, q)) - 0.02; } };
};

/** Flat relief: a closed outline in x and y, `t` thick towards -z from z0, its edges rounded. */
export function plate(p: readonly (readonly [number, number])[], z0: number, t: number, round = 0.02, k = 0.005): Part {
  const X = p.map((q) => q[0]), Y = p.map((q) => q[1]); return { k, box: [Math.min(...X), Math.min(...Y), z0 - t, Math.max(...X), Math.max(...Y), z0], d: (x, y, z) => { let e = 1e9, inn = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const [ax, ay] = p[i]!, [bx, by] = p[j]!, dx = bx - ax, dy = by - ay, q = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)); e = Math.min(e, Math.hypot(x - ax - dx * q, y - ay - dy * q)); if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) inn = !inn; } const o = (inn ? -e : e) + round, g = Math.abs(z - z0 + t / 2) - t / 2 + round; return Math.hypot(Math.max(o, 0), Math.max(g, 0)) + Math.min(Math.max(o, g), 0) - round; } };
}
export const SHIELD: [number, number][] = [[-0.5, 1], [-0.22, 0.96], [0, 1.02], [0.22, 0.96], [0.5, 1], [0.5, 0.45], [0.43, 0.2], [0.25, 0.04], [0, -0.06], [-0.25, 0.04], [-0.43, 0.2], [-0.5, 0.45]];
const LEAF: [number, number][] = [[0, 0.24], [0.034, 0.15], [0.09, 0.19], [0.078, 0.1], [0.16, 0.11], [0.138, 0.054], [0.18, 0.018], [0.084, -0.036], [0.09, -0.07], [0.014, -0.06]], MAPLE = [...LEAF, ...LEAF.slice(1).reverse().map(([a, b]) => [-a, b] as [number, number])];
const maple = (x: number, y: number, z: number, s: number): Part => plate(MAPLE.map(([a, b]) => [x + a * s, y + b * s]), z, 0.035, 0.008);
/** Small beast in relief, standing or striding: used on both coats of arms. */
function lion(o: P3, s: number, d: 1 | -1, up = 0, horn = false): Part[] {
  const A = turned(0, d * up, 0), P = (x: number, y: number, z = 0): P3 => place(o, A, [x * d, y, z], s), L = (k: number, ...q: [number, number, number][]): Part[] => flow(q.map(([x, y, r]) => [P(x, y), r * s] as const), 4, k * s);
  const l = [...L(0.03, [-0.3, 0.0, 0.1], [-0.05, 0.0, 0.085], [0.2, 0.05, 0.12]), ...L(0.05, [0.2, 0.08, 0.1], [0.32, 0.2, 0.085]), egg(P(0.4, 0.25, -0.03), [0.1 * s, 0.085 * s, 0.09 * s], 0.03 * s), limb(P(0.42, 0.23, -0.04), P(0.52, 0.2, -0.04), 0.045 * s, 0.035 * s, 0.02 * s), ...L(0.03, [0.24, 0.02, 0.06], [0.36, -0.1, 0.042], [0.5, -0.1, 0.035]), ...L(0.03, [0.16, 0, 0.06], [0.22, -0.18, 0.042], [0.3, -0.3, 0.04]), ...L(0.03, [-0.3, 0, 0.09], [-0.2, -0.16, 0.05], [-0.28, -0.32, 0.042]), ...L(0.03, [-0.34, 0, 0.08], [-0.42, -0.16, 0.045], [-0.36, -0.32, 0.04]), ...L(0.02, [-0.38, 0.03, 0.03], [-0.56, 0.12, 0.026], [-0.48, 0.3, 0.026], [-0.58, 0.42, 0.045])];
  if (horn) l.push(limb(P(0.47, 0.3, -0.03), P(0.66, 0.5, -0.03), 0.022 * s, 0.006 * s, 0.01 * s)); for (let i = 0; i < 9; i++) { const t = i / 8; l.push(egg(P(0.3 - 0.12 * t + 0.02 * Math.sin(i * 3), 0.36 - 0.32 * t, i % 2 ? -0.06 : 0.03), [0.055 * s, 0.06 * s, 0.055 * s], 0.012 * s)); } return l;
}
/** Curling foliage of a coat of arms: from `a` in a spiral to `d` = +1 or -1. */
const curl = (a: P3, r: number, d: 1 | -1, start: number, w = 0.05, turns = 5): Part[] => [rope(Array.from({ length: 16 }, (_, i) => { const t = i / 15, q = start + d * t * turns, R = r * (1 - 0.75 * t); return [[a[0] + Math.cos(q) * R, a[1] + Math.sin(q) * R, a[2] - 0.03 * t], w * (1 - 0.45 * t)] as const; }), 0.015)];

/** Royal arms on the stern: shield between lion and unicorn, helmet and crest above, scroll below. 2 m wide, 1.65 m high, relief towards -z. */
export function royalArms(): Part[] {
  const l: Part[] = [block([0, 0.72, 0.05], [0.96, 0.72, 0.06], 0.02)]; l.push(...moved([plate(SHIELD.map(([x, y]) => [x * 0.62, y * 0.72]), 0, 0.09, 0.03)], [0, 0.3, 0]));
  for (const [x, y] of [[-0.14, 0.8], [0.14, 0.8], [-0.13, 0.52], [0.13, 0.52]] as const) l.push(...lion([x, y, -0.09], 0.2, x < 0 ? 1 : -1, 0.1)); l.push(block([0, 0.66, -0.095], [0.29, 0.012, 0.012], 0.006), block([0, 0.66, -0.095], [0.012, 0.32, 0.012], 0.006));
  l.push(...lion([-0.62, 0.68, -0.09], 0.95, 1, 0.95), ...lion([0.62, 0.68, -0.09], 0.95, -1, 0.95, true)); l.push(egg([0, 1.17, -0.08], [0.13, 0.15, 0.13], 0.02), block([0, 1.15, -0.19], [0.085, 0.05, 0.02], 0.01), ring([0, 1.31, -0.07], 0.12, 0.03, 0.01), ...lion([0, 1.45, -0.07], 0.3, 1, 0)); for (let i = 0; i < 5; i++) l.push(egg([(i - 2) * 0.055, 1.37, -0.13 + 0.02 * Math.abs(i - 2)], [0.022, 0.035, 0.022], 0.004));
  for (const q of [-1, 1] as const) { for (let j = 0; j < 3; j++) l.push(...curl([q * (0.25 + 0.14 * j), 1.28 - 0.09 * j, -0.05], 0.12, q as 1 | -1, Math.PI / 2, 0.036, 4.4 * 1)); l.push(...curl([q * 0.72, 0.12, -0.06], 0.1, q === 1 ? -1 : 1, 0, 0.04)); }
  l.push(...flow([[[-0.7, 0.14, -0.06], 0.07], [[-0.35, 0.07, -0.08], 0.075], [[0, 0.12, -0.09], 0.075], [[0.35, 0.07, -0.08], 0.075], [[0.7, 0.14, -0.06], 0.07]], 6, 0.02)); return l;
}
/** Head of a lion as a mask, `r` its half height; relief towards -z. */
export function mask(r: number, ram = false): Part[] {
  const E = (x: number, y: number, z: number, a: number, b: number, c: number, k = 0.06, isCut = false): Part => ({ ...egg([x * r, y * r, z * r], [a * r, b * r, c * r], k * r), ...(isCut && { cut: true }) }), l = [E(0, 0, 0, 0.72, 0.9, 0.42, 0), E(0, -0.3, -0.42, 0.36, 0.3, 0.3, 0.2), E(0, 0.02, -0.44, 0.17, 0.42, 0.2, 0.12), E(0, -0.12, -0.7, 0.17, 0.1, 0.1, 0.06)];
  for (const q of [-1, 1]) { l.push(E(q * 0.17, -0.3, -0.6, 0.2, 0.17, 0.17, 0.08), E(q * 0.34, 0.34, -0.36, 0.26, 0.13, 0.17, 0.1), E(q * 0.32, 0.14, -0.46, 0.15, 0.11, 0.12, 0.05, true), E(q * 0.32, 0.14, -0.35, 0.1, 0.09, 0.1, 0.01), E(q * 0.45, -0.18, -0.26, 0.24, 0.24, 0.2, 0.12), E(q * 0.62, 0.62, -0.1, 0.17, 0.2, 0.12, 0.06)); if (ram) l.push(rope(Array.from({ length: 12 }, (_, i) => { const a = 1.7 - i * 0.42, R = 0.46 * (1 - 0.045 * i); return [[q * r * (0.62 - Math.cos(a) * R), r * (0.2 + Math.sin(a) * R), -0.25 * r - 0.012 * i * r], r * (0.17 - 0.009 * i)] as const; }), 0.03 * r)); }
  l.push(E(0, -0.52, -0.52, 0.2, 0.1, 0.24, 0.05, true), E(0, -0.68, -0.4, 0.2, 0.12, 0.2, 0.05)); for (let ringNo = 0; ringNo < 2; ringNo++) for (let i = 0; i < 17; i++) { const a = -1.2 + (i / 16) * (Math.PI + 2.4), R = 0.82 + 0.2 * ringNo, s = Math.sin(a), c = Math.cos(a); l.push(rope([0, 0.35, 0.7, 1].map((t) => { const e = a + (c < 0 ? 1 : -1) * 0.34 * t * t, q = R - 0.06 + 0.17 * Math.sin(t * 2.1); return [[Math.cos(e) * q * r * 0.92, (Math.sin(e) * q * 1.02 - 0.04 * t) * r, (-0.2 + 0.13 * ringNo + 0.05 * t) * r], (0.16 - 0.08 * t) * r] as const; }), 0.02 * r)); } return l; // (locks that curl over)
}

/** The vessel that carries Victory: tier of waves, hull with a flat prow, box with the arms at the stern. y = 0 on the parapet, deck at 3.1 m, the bow towards -z. */
export function vessel(): Part[] {
  const l: Part[] = [], half = curve([[-2.75, 0.02], [-2.1, 0.56], [-1.4, 1.14], [-0.8, 1.48], [0.6, 1.45], [1.6, 1.24], [2.1, 1.12]]), rail = curve([[-2.75, 1.72], [-1.8, 1.5], [-0.6, 1.42], [0.8, 1.42], [1.6, 1.5], [2.1, 1.58]]), keel = curve([[-2.75, 1.62], [-2.35, 1.1], [-1.7, 0.55], [-0.9, 0.3], [1.0, 0.3], [1.6, 0.8], [2.1, 1.2]]);
  for (const z of [-2.68, 2.68]) for (let i = 0; i < 14; i++) { const x = -2.75 + i * 0.423; l.push(crestOf([x, 0.5, z], x < 0 ? -1 : 1)); }
  l.push({ k: 0.1, box: [-2.75, 0.42, -2.68, 2.75, 1.5, 2.68], d: (x, y, z) => Math.max(Math.abs(x) - 2.7, Math.abs(z) - 2.62, 0.45 - y, y - 0.52 - 0.72 * smooth(2.5, 0.9, Math.abs(x)) * smooth(2.55, 1.3, Math.abs(z)) - 0.05 * ridge(Math.abs(x) * 2.2 + z * 0.9) - 0.03 * Math.sin(x * 9 + z * 5)) * 0.6 }); // the water heaped up along its sides
  l.push({ k: 0.03, box: [-1.55, 0.25, -2.8, 1.55, 1.75, 2.12], d: (x, y, z) => { const Z = clamp(z, -2.75, 2.1), w = half(Z), t = rail(Z), b = keel(Z), q = clamp((y - b) / Math.max(0.08, t - b)), side = (Math.abs(x) - w * (0.18 + 0.82 * (1 - (1 - q) ** 2.4))) * 0.62; return Math.max(side, (y - t) * 0.9, (b - y) * 0.8, z - 2.1, -2.76 - z); } });
  l.push(rope(Array.from({ length: 25 }, (_, i) => { const z = -2.74 + (i / 24) * 4.8; return [[half(z), rail(z), z], 0.05] as const; }), 0.01), rope(Array.from({ length: 25 }, (_, i) => { const z = -2.74 + (i / 24) * 4.8; return [[-half(z), rail(z), z], 0.05] as const; }), 0.01));
  const nose = curve([[-1.75, 0.16], [-1.3, 0.5], [-0.75, 0.88], [-0.3, 0.98], [2.05, 1.0]]), box = (g: number, y0: number, y1: number): Part => ({ k: 0.012, box: [-1.2, y0, -1.9, 1.2, y1, 2.2], d: (x, y, z) => { const Z = clamp(z, -1.75, 2.05); return Math.max((Math.abs(x) - nose(Z) - g) * 0.72, y0 - y, y - y1, z - 2.05 - g, -1.75 - g - z); } });
  l.push(box(0, 1.3, 3.0), box(0.06, 1.42, 1.62), box(0.09, 2.86, 3.1), ...moved(mask(0.32, true), [0, 2.72, -1.83])); return [...l, ...moved(spun(royalArms(), Math.PI), [0, 1.62, 2.06])];
}

/** Winged figure on the console over the keystone, bare to the waist, 1.45 m; relief towards -z, y = 0 below. */
export function keystone(): Part[] {
  const l: Part[] = [egg([0, 1.0, -0.02], [0.17, 0.22, 0.12]), egg([0, 0.76, -0.02], [0.135, 0.2, 0.11], 0.08), limb([-0.17, 1.12, -0.02], [0.17, 1.12, -0.02], 0.065, 0.065, 0.06), egg([0.075, 1.02, -0.11], [0.08, 0.06, 0.05], 0.03), egg([-0.075, 1.02, -0.11], [0.08, 0.06, 0.05], 0.03), limb([0, 1.1, -0.03], [0, 1.24, -0.05], 0.06, 0.055, 0.03)];
  l.push(...head([0, 1.33, -0.06], 0.22, turned(0.12, 0, 0), 'knot'), ...arm([0.21, 1.11, -0.03], [0.27, 0.83, -0.06], [0.24, 0.58, -0.12], 0.052), ...arm([-0.21, 1.11, -0.03], [-0.27, 0.83, -0.06], [-0.24, 0.58, -0.12], 0.052));
  l.push(drape(0.2, 0.68, () => [0, 0.02], (t, a) => 1 / Math.hypot(Math.cos(a) / (0.16 + 0.12 * (1 - t)), Math.sin(a) / (0.13 + 0.09 * (1 - t))) + pleats(13, 0.035, 1)(a) * (1 - 0.7 * t), 0.36, 0.02)); for (let j = 0; j < 2; j++) l.push(ring([0, 0.67 - 0.05 * j, -0.01], 0.145, 0.025, 0.01));
  for (const q of [-1, 1]) { const at = (u: number, v: number, n: number): P3 => [q * (0.1 + v), 1.52 - u, 0.06 - n], to = (x: number, y: number, z: number): P3 => [1.52 - y, x * q - 0.1, 0.06 - z]; l.push(...flow([[[q * 0.14, 1.06, 0.03], 0.05], [[q * 0.17, 1.34, 0.03], 0.055], [[q * 0.23, 1.43, 0.03], 0.045], [[q * 0.31, 1.36, 0.03], 0.035]], 5, 0.03)); for (let i = 0; i < 6; i++) l.push(feather([0.1 + 0.02 * i, 0.19 - 0.026 * i], [1.16 - 0.13 * i, 0.25 - 0.032 * i], 0.058, 0.03 + 0.007 * i, at, to, 0.004)); }
  for (let i = 0; i < 9; i++) { const a = Math.PI * (0.08 + (i / 8) * 0.84); l.push(rope([[[0, 0.2, -0.1], 0.03], [[Math.cos(a) * 0.17, 0.2 + Math.sin(a) * -0.11, -0.17], 0.035]], 0.01)); } l.push(egg([0, 0.08, -0.05], [0.24, 0.12, 0.13], 0.03)); return l;
}

/** What the two seated figures on the pylons share: they sit sideways, leaning against the wall behind, their legs towards +x. Seat at y = 0.42. */
function seated(): { l: Part[]; legs: Part[] } {
  const legs = [limb([-0.1, 0.52, -0.1], [0.42, 0.72, -0.26], 0.2, 0.14, 0.08), limb([0.42, 0.72, -0.26], [0.6, 0.12, -0.24], 0.13, 0.085, 0.03), limb([-0.1, 0.5, 0.08], [0.44, 0.6, 0.06], 0.2, 0.14, 0.08), limb([0.44, 0.6, 0.06], [0.82, 0.12, 0.02], 0.125, 0.08, 0.03)];
  return { legs, l: [egg([-0.2, 1.22, 0], [0.2, 0.32, 0.29]), egg([-0.17, 0.86, 0], [0.18, 0.3, 0.23], 0.12), egg([-0.16, 0.56, 0], [0.26, 0.24, 0.28], 0.12), limb([-0.2, 1.42, -0.27], [-0.2, 1.42, 0.27], 0.105, 0.105, 0.1), limb([-0.18, 1.42, 0], [-0.14, 1.66, 0], 0.095, 0.08, 0.05), block([-0.15, 0.2, 0.02], [0.42, 0.22, 0.36], 0.03, 0.02)] };
}
/** Woman with a sheaf of wheat across her lap: farming. */
export function sheaf(): Part[] {
  const { l, legs } = seated(), A = turned(0.05, 0, -1.15); l.push(cloth([...l.slice(0, 3)], 0.02, (x, y, z) => 0.016 * (ridge(z * 4 + (y - 1) * 1.2) - 0.4), 0.03), cloth(legs, 0.04, (x, y, z) => 0.045 * (ridge((x * 0.9 + y * 0.8) * 2.4 + z * 1.2) - 0.35), 0.07, 0.05, 0.6)); l.push(...head([-0.12, 1.83, -0.02], 0.34, A, 'knot'));
  l.push(...arm([-0.2, 1.42, -0.31], [-0.05, 1.06, -0.5], [0.3, 0.98, -0.44], 0.085), ...arm([-0.2, 1.42, 0.3], [0.0, 1.06, 0.44], [0.32, 0.98, 0.3], 0.085)); const s: P3 = [0.0, 0.92, -0.42], e: P3 = [1.02, 0.5, -0.52], D = norm(sub(e, s)), X = norm(cross(D, [0, 0, 1])), Y = cross(X, D);
  for (let i = 0; i < 22; i++) { const a = i * 2.4, r = 0.13 * Math.sqrt(i / 22), o = add(mul(X, Math.cos(a) * r), Y, Math.sin(a) * r), w = 1 + 1.1 * (i % 3 ? 0.8 : 1); l.push(rope([[add(s, o, 1.1), 0.02], [add(mix(s, e, 0.5), o, 0.8), 0.018], [add(e, o, w), 0.022]], 0.004), egg(add(add(e, o, w), D, 0.09), [0.034, 0.09, 0.034], 0.006, [X, D, Y])); } l.push(ring(mix(s, e, 0.45), 0.11, 0.03, 0.01, [X, D, Y])); return l;
}
/** Man in a cap with a great cogwheel and a drawing on his knee: industry. */
export function smith(): Part[] {
  const { l, legs } = seated(); l.push(...legs, cloth(legs, 0.03, (x, y, z) => 0.022 * (ridge((x + y * 0.5) * 3 + z * 2) - 0.4), 0.05, 0.03), cloth([l[0]!, l[1]!], 0.022, (x, y, z) => 0.012 * (ridge(z * 4 + y) - 0.4), 0.03)); l.push(...head([-0.11, 1.84, -0.02], 0.35, turned(0.08, 0, -1.1), 'cap'));
  l.push(...arm([-0.2, 1.42, -0.31], [-0.02, 1.04, -0.5], [0.34, 1.0, -0.4], 0.1), ...arm([-0.2, 1.42, 0.3], [0.05, 1.08, 0.42], [0.4, 1.02, 0.2], 0.1), block([0.36, 0.95, -0.16], [0.28, 0.018, 0.3], 0.01, 0.004, turned(0, 0.35, 0)));
  const C: P3 = [0.72, 0.44, -0.44], W = turned(Math.PI / 2, 0, 0.1); l.push(ring(C, 0.33, 0.055, 0.01, W), egg(C, [0.1, 0.06, 0.1], 0.01, W)); for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2, d = add(mul(W[0], Math.cos(a)), W[2], Math.sin(a)); l.push(block(add(C, d, 0.405), [0.035, 0.05, 0.035], 0.01, 0.004, [d, W[1], cross(d, W[1])])); if (i % 3 === 0) l.push(limb(C, add(C, d, 0.33), 0.03, 0.025, 0.01)); } return l;
}
/** Ontario's arms between the small columns of a pylon, a winged globe on top; 1.5 m wide, 2.55 m high, relief towards -z. */
export function crest2(): Part[] {
  const l: Part[] = [block([0, 1.0, 0.06], [0.62, 1.0, 0.07], 0.03), ...moved([plate(SHIELD.map(([x, y]) => [x * 0.92, y * 1.12]), 0, 0.12, 0.035)], [0, 0.5, 0]), ...lion([0.02, 1.33, -0.12], 0.5, -1, 0), block([0, 1.13, -0.13], [0.44, 0.018, 0.02], 0.008), maple(-0.2, 0.86, -0.11, 0.8), maple(0.2, 0.86, -0.11, 0.8), maple(0, 0.68, -0.11, 0.8)];
  for (const q of [-1, 1] as const) { l.push(...curl([q * 0.52, 1.5, -0.05], 0.2, q as 1 | -1, Math.PI / 2, 0.06), ...curl([q * 0.6, 0.62, -0.04], 0.17, q === 1 ? -1 : 1, -1, 0.05), ...flow([[[q * 0.55, 1.35, -0.04], 0.05], [[q * 0.62, 1.05, -0.05], 0.05], [[q * 0.54, 0.75, -0.05], 0.045]], 5, 0.02), ...curl([q * 0.4, 0.2, -0.05], 0.14, q as 1 | -1, 0.4, 0.05), ...curl([q * 0.22, 1.78, -0.06], 0.16, q as 1 | -1, 0, 0.05)); }
  l.push(block([0, 0.14, -0.06], [0.52, 0.12, 0.05], 0.02, 0.01), egg([0, 1.72, -0.08], [0.14, 0.14, 0.09], 0.03), egg([0, 2.22, -0.02], [0.17, 0.17, 0.17]), ring([0, 2.22, -0.02], 0.168, 0.018, 0.004, turned(0.3, 0.4, 0)), limb([0, 1.95, 0], [0, 2.1, 0], 0.12, 0.08, 0.03));
  for (const q of [-1, 1]) { const at = (u: number, v: number, n: number): P3 => [q * (0.12 + u * 0.5 + v * 0.8), 2.12 + u * 0.86 - v * 0.5, 0.02 - n], to = (x: number, y: number, z: number): P3 => { const a = x * q - 0.12, b = y - 2.12, D = -0.25 - 0.688; return [(a * -0.5 - b * 0.8) / D, (0.5 * b - 0.86 * a) / D, 0.02 - z]; }; for (let i = 0; i < 5; i++) l.push(feather([0.0, 0.02 + 0.015 * i], [0.52 - 0.07 * i, 0.02 + 0.075 * i], 0.06, 0.03 + 0.008 * i, at, to, 0.01)); } return l;
}
/** Bowl of a fountain on the shoulders of three children, 1.55 m high; the wall is at +z. */
export function carriers(): Part[] {
  const l: Part[] = [{ k: 0.01, box: [-0.82, 1.18, -0.82, 0.82, 1.6, 0.82], d: (x, y, z) => { const r = Math.hypot(x, z), u = clamp((y - 1.2) / 0.36), R = 0.3 + 0.46 * u ** 0.6; return Math.max((r - R - (y > 1.5 ? 0.04 : 0)) * 0.7, y - 1.57, 1.2 - y, -(Math.hypot(r * 0.62, y - 1.72) - 0.28 - 0.12 * smooth(0.9, 0, r))); } }, limb([0, 0, 0], [0, 1.25, 0], 0.24, 0.16)];
  for (const a of [0, 2.1, -2.1]) { const c: Part[] = [egg([0, 0.62, -0.3], [0.135, 0.17, 0.12]), egg([0, 0.46, -0.33], [0.13, 0.13, 0.13], 0.06), limb([-0.12, 0.76, -0.3], [0.12, 0.76, -0.3], 0.055, 0.055, 0.05), ...head([0, 0.94, -0.36], 0.23, turned(0.15, 0, 0), 'short')]; for (const q of [-1, 1]) c.push(...arm([q * 0.16, 0.77, -0.3], [q * 0.3, 0.92, -0.34], [q * 0.27, 1.16, -0.38], 0.052), limb([q * 0.07, 0.42, -0.34], [q * 0.13, 0.3, -0.52], 0.085, 0.065, 0.04), limb([q * 0.13, 0.3, -0.52], [q * 0.12, 0.05, -0.42], 0.062, 0.042, 0.01), limb([q * 0.12, 0.05, -0.42], [q * 0.14, 0.03, -0.52], 0.04, 0.03, 0.01)); c.push(cloth([egg([0, 0.44, -0.33], [0.15, 0.09, 0.15])], 0.012, (x, y, z) => 0.012 * ridge(x * 9 + y * 4), 0.02, 0.01)); l.push(...spun(c, a)); } l.push(egg([0, 0.06, -0.1], [0.62, 0.16, 0.6], 0.03)); return l;
}

/** Leaf of acanthus standing against a bell and curling over at its tip: `a` its bearing, r0 and r1 the bell's radius below and above, from y0 to y1. */
function acanthus(a: number, y0: number, y1: number, r0: number, r1: number, w: number): Part[] {
  const c = Math.cos(a), s = Math.sin(a), at = (e: number, y: number, r: number): P3 => [c * r - s * e, y, s * r + c * e], h = y1 - y0, l: Part[] = [];
  const spine = (e: number, top: number, wide: number): Part => rope([0, 0.2, 0.4, 0.6, 0.76, 0.88, 0.96, 1].map((t) => { const out = 0.03 + 0.055 * t + (t > 0.7 ? ((t - 0.7) / 0.3) ** 1.6 * 0.12 : 0), y = y0 + h * top * (t < 0.88 ? t : 0.88 + (t - 0.88) * (1 - (t - 0.88) * 9)); return [at(e * (0.55 + 0.75 * Math.sin(Math.PI * Math.min(1, t * 0.75 + 0.2))), y, r0 + (r1 - r0) * t + out * (1 - 0.18 * Math.abs(e) / w)), wide * (1 - 0.45 * t)] as const; }), 0.012);
  l.push(spine(0, 1, 0.05)); for (const q of [-1, 1]) l.push(spine(q * w * 0.42, 0.93, 0.05), spine(q * w * 0.82, 0.78, 0.045)); return l;
}
/** Corinthian capital on a shaft of radius 0.485 m: bell, two rows of eight leaves, volutes at the corners, hollow-sided abacus with flowers. 1.35 m high. */
export function capital(): Part[] {
  const l: Part[] = [{ k: 0, box: [-0.8, 0, -0.8, 0.8, 1.2, 0.8], d: (x, y, z) => { const t = clamp(y / 1.16); return Math.max((Math.hypot(x, z) - (0.47 + 0.05 * t + 0.2 * smooth(0.55, 1, t))) * 0.75, -y, y - 1.18); } }, ring([0, 0.05, 0], 0.5, 0.045, 0.01)];
  for (let i = 0; i < 8; i++) l.push(...acanthus((i / 8) * Math.PI * 2, 0.08, 0.5, 0.48, 0.49, 0.17), ...acanthus(((i + 0.5) / 8) * Math.PI * 2, 0.3, 0.84, 0.485, 0.52, 0.17));
  for (let i = 0; i < 4; i++) { const a = Math.PI / 4 + (i * Math.PI) / 2, c = Math.cos(a), s = Math.sin(a), P = (r: number, y: number, e = 0): P3 => [c * r - s * e, y, s * r + c * e];
    for (const e of [-0.045, 0.045]) l.push(rope(Array.from({ length: 22 }, (_, k) => { const t = k / 21; if (t < 0.35) { const q = t / 0.35; return [P(0.56 + 0.27 * q ** 1.4, 0.68 + 0.38 * q, e * (1 + 1.4 * (1 - q))), 0.04] as const; } const q = (t - 0.35) / 0.65, b = 1.9 - q * 8.2, R = 0.135 * (1 - 0.72 * q); return [P(0.83 + Math.cos(b) * R, 0.98 + Math.sin(b) * R, e), 0.042 - 0.012 * q] as const; }), 0.01)); l.push(egg(P(0.83, 0.98), [0.05, 0.05, 0.05], 0.01));
    for (const q of [-1, 1]) { const b = i * (Math.PI / 2) + q * 0.12, u = Math.cos(b), v = Math.sin(b); l.push(rope(Array.from({ length: 12 }, (_, k) => { const t = k / 11, g = q * (2.6 - t * 6), R = 0.1 * (1 - 0.6 * t); return [[u * 0.66 - v * (Math.cos(g) * R + q * 0.06), 0.95 + Math.sin(g) * R, v * 0.66 + u * (Math.cos(g) * R + q * 0.06)], 0.038] as const; }), 0.008)); }
    const m = i * (Math.PI / 2), fx = Math.cos(m), fz = Math.sin(m); for (let k = 0; k < 6; k++) { const b = (k / 6) * Math.PI * 2; l.push(egg([fx * 0.77 - fz * Math.cos(b) * 0.075, 1.2 + Math.sin(b) * 0.075, fz * 0.77 + fx * Math.cos(b) * 0.075], [0.055, 0.055, 0.055], 0.008)); } l.push(egg([fx * 0.81, 1.2, fz * 0.81], [0.04, 0.04, 0.04], 0.006)); }
  const slabOf = (w: number, y0: number, y1: number): Part => ({ k: 0.006, box: [-w - 0.1, y0, -w - 0.1, w + 0.1, y1, w + 0.1], d: (x, y, z) => { const X = Math.abs(x), Z = Math.abs(z), a = Math.max(X, Z), b = Math.min(X, Z), hollow = a - (w - 0.13 * Math.sqrt(Math.max(0, 1 - (b / w) ** 2))), corner = (X + Z) / Math.SQRT2 - w * 1.31; return Math.max(hollow * 0.85, corner, y0 - y, y - y1); } });
  l.push(slabOf(0.84, 1.14, 1.24), slabOf(0.88, 1.24, 1.35)); return l;
}
/** Rosette of a coffer, 0.42 m across, seen from below: it looks along -z. */
export function rosette(): Part[] {
  const l: Part[] = [egg([0, 0, 0], [0.1, 0.1, 0.05])]; for (const [n, r, w, o] of [[8, 0.135, 0.062, 0], [6, 0.075, 0.045, 0.045]] as const) for (let i = 0; i < n; i++) { const a = ((i + (o ? 0.5 : 0)) / n) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); l.push(egg([c * r, s * r, -0.02 - o], [r * 0.62, w, 0.03], 0.008, [norm([c, s, -0.45]), [-s, c, 0], norm([c * 0.45, s * 0.45, 1])])); }
  l.push(egg([0, 0, -0.085], [0.036, 0.036, 0.03], 0.006)); return l;
}
/** Panel of rock and water beside a fountain, a mask in its middle: 1.05 m wide, 1.15 m high; relief towards -z. */
export function rockwork(): Part[] {
  const l: Part[] = [{ k: 0, box: [-0.54, 0, -0.16, 0.54, 1.16, 0.06], d: (x, y, z) => { const u = x * 17 + y * 12, v = x * 17 - y * 12, e = 0.6 + 0.4 * Math.sin(y * 24 + Math.sin(x * 9)); return Math.max((-z - 0.05 - 0.045 * e * Math.abs(Math.sin(u) * Math.sin(v))) * 0.6, z - 0.05, Math.abs(x) - 0.52, -y, y - 1.15); } }]; l.push(...moved(mask(0.17), [0, 0.68, -0.09])); return l;
}
/** Lion's mask on its slab, 0.6 by 0.84 m. */
export const lionhead = (): Part[] => [block([0, -0.02, 0.03], [0.3, 0.42, 0.05], 0.012), ...mask(0.31)];
