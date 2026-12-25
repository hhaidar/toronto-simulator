/** What all figures have in common: heads with faces, hands, cloth that follows a body, feathers. Sizes in metres of the finished statue. */
import { AXES, add, chain, clamp, dot, egg, field, limb, mul, norm, ring, smooth, type Axes, type P3, type Part } from './field.ts';

/** Point in the axes of a body part, from its middle. */
export const place = (c: P3, ax: Axes, p: P3, s = 1): P3 => add(add(add(c, ax[0], p[0] * s), ax[1], p[1] * s), ax[2], p[2] * s);
const boxes = (l: Part[], r: number): number[] => { const b = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]; for (const p of l) for (let i = 0; i < 3; i++) { b[i] = Math.min(b[i]!, p.box[i]! - r); b[i + 3] = Math.max(b[i + 3]!, p.box[i + 3]! + r); } return b; };

/** Cloth over a body: `thick` metres off it, with folds that stand out by `fold` (never more than `max`). */
export function cloth(over: Part[], thick: number, fold: (x: number, y: number, z: number) => number, max: number, k = 0, soft = 0.78): Part {
  const f = field(over); return { k, box: boxes(over, thick + max), d: (x, y, z) => { const d = f(x, y, z) - thick; return d > max * 2.5 ? d - max : (d - fold(x, y, z)) * soft; } };
}
/** Only what lies between two planes of a part: [normal, distance] pairs, inside where n·p < d. */
export function within(p: Part, planes: readonly (readonly [P3, number])[], round = 0): Part {
  return { ...p, d: (x, y, z) => { let d = p.d(x, y, z); for (const [n, e] of planes) { const q = n[0] * x + n[1] * y + n[2] * z - e; d = round ? -smin2(-d, -q, round) : Math.max(d, q); } return d; } };
}
const smin2 = (a: number, b: number, k: number): number => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
/** Round ridges with sharp valleys between them, 0 to 1. */
export const ridge = (a: number): number => 1 - Math.abs(((a % 1) + 1) % 1 * 2 - 1) ** 1.7;
/** Broad smooth panels with a cut between them. */
export const panel = (a: number): number => 1 - Math.abs(((a % 1) + 1) % 1 * 2 - 1) ** 5;
/** Folds drawn as lines on the front of a body, in x and y: how far cloth stands out at a point. Each line is [points, height, half width]. */
export function lines(l: readonly (readonly [readonly (readonly [number, number])[], number, number])[]): (x: number, y: number) => number {
  const S = l.map(([p, h, w]) => { const o: [number, number][] = [], n = p.length, at = (i: number) => p[Math.min(n - 1, Math.max(0, i))]!, c = (a: number, b: number, d: number, e: number, t: number) => 0.5 * (2 * b + (d - a) * t + (2 * a - 5 * b + 4 * d - e) * t * t + (3 * b - a - 3 * d + e) * t * t * t); for (let i = 0; i < n - 1; i++) for (let q = 0; q < 6; q++) { const [A, B, C, D] = [at(i - 1), at(i), at(i + 1), at(i + 2)]; o.push([c(A[0], B[0], C[0], D[0], q / 6), c(A[1], B[1], C[1], D[1], q / 6)]); } o.push([p[n - 1]![0], p[n - 1]![1]]); return [o, h, w] as const; });
  return (x, y) => { let r = 0; for (const [p, h, w] of S) { let m = 1e9, at = 0; for (let i = 0; i + 1 < p.length; i++) { const [ax, ay] = p[i]!, dx = p[i + 1]![0] - ax, dy = p[i + 1]![1] - ay, t = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)), d = Math.hypot(x - ax - dx * t, y - ay - dy * t); if (d < m) { m = d; at = (i + t) / (p.length - 1); } } const q = m / w; if (q < 2.2) r += h * (Math.exp(-q * q) - 0.42 * Math.exp(-(((q - 1.35) / 0.5) ** 2))) * (0.35 + 0.65 * Math.sin(Math.PI * clamp(at * 0.9 + 0.05))); } return r; };
}
/** Sharp crests, soft valleys. */
export const crest = (a: number): number => (1 - Math.abs(((a % 1) + 1) % 1 * 2 - 1)) ** 1.35;

/**
 * Head of height `h` (crown to chin) about its middle, in the way of classical statues: straight nose, heavy lids, hair parted and drawn back. `ax` are its axes, it looks along -z.
 * `hair`: knot of hair at the back and a band; `veil`: cloth over the hair, falling to the shoulders; `short`: hair of a man; `cap`: his cap.
 */
export function head(c: P3, h: number, ax: Axes, style: 'knot' | 'veil' | 'short' | 'cap'): Part[] {
  const s = h / 0.23, P = (x: number, y: number, z: number): P3 => place(c, ax, [x, y, z], s), E = (x: number, y: number, z: number, a: number, b: number, d: number, k = 0.02, cut = false): Part => ({ ...egg(P(x, y, z), [a * s, b * s, d * s], k * s, ax), ...(cut && { cut }) }), T = (k: number, ...p: [number, number, number, number][]): Part[] => p.slice(1).map((q, i) => limb(P(p[i]![0], p[i]![1], p[i]![2]), P(q[0], q[1], q[2]), p[i]![3] * s, q[3] * s, k * s));
  const man = style === 'short' || style === 'cap', l: Part[] = [E(0, 0.028, 0.014, 0.072, 0.086, 0.09, 0), E(0, -0.03, -0.018, man ? 0.059 : 0.056, 0.076, 0.062, 0.03), E(0, -0.094, -0.058, man ? 0.028 : 0.021, 0.019, 0.022, 0.024)]; // skull, face, chin
  for (const q of [-1, 1]) {
    l.push(E(q * 0.036, -0.066, -0.012, man ? 0.024 : 0.019, 0.024, 0.036, 0.022), E(q * 0.037, -0.021, -0.053, 0.021, 0.018, 0.018, 0.02)); // jaw, cheekbone
    l.push(...T(0.012, [q * 0.05, 0.014, -0.06, 0.006], [q * 0.032, 0.022, -0.0735, 0.007], [q * 0.011, 0.018, -0.079, 0.0065])); // brow
  }
  for (const q of [-1, 1]) l.push(E(q * 0.031, 0.002, -0.0815, 0.0185, 0.0105, 0.0125, 0.008, true)); // sockets
  l.push(...T(0.008, [0, 0.021, -0.077, 0.0062], [0, -0.012, -0.089, 0.0066], [0, -0.034, -0.0975, 0.0082])); for (const q of [-1, 1]) l.push(E(q * 0.0105, -0.0385, -0.0875, 0.0062, 0.0055, 0.009, 0.006)); // nose
  for (const q of [-1, 1]) { l.push(E(q * 0.031, 0.0005, -0.0588, 0.0155, 0.0122, 0.0125, 0.002)); l.push(...T(0.002, [q * 0.0165, 0.0025, -0.068, 0.003], [q * 0.024, 0.0085, -0.0715, 0.0034], [q * 0.034, 0.0088, -0.071, 0.0034], [q * 0.047, 0.0015, -0.0625, 0.0028]), ...T(0.002, [q * 0.0175, -0.0035, -0.0675, 0.0022], [q * 0.031, -0.0085, -0.07, 0.0026], [q * 0.0455, -0.003, -0.063, 0.0022])); } // eyeballs and lids
  l.push(...T(0.004, [-0.0205, -0.0638, -0.072, 0.0028], [-0.007, -0.0598, -0.0808, 0.0044], [0, -0.061, -0.0816, 0.004], [0.007, -0.0598, -0.0808, 0.0044], [0.0205, -0.0638, -0.072, 0.0028]), ...T(0.0025, [-0.0165, -0.0665, -0.0735, 0.0032], [0, -0.0702, -0.0798, 0.0054], [0.0165, -0.0665, -0.0735, 0.0032])); l.push(...T(0.0015, [-0.0205, -0.0644, -0.0772, 0.0011], [0, -0.0656, -0.0868, 0.0013], [0.0205, -0.0644, -0.0772, 0.0011]).map((p) => ({ ...p, cut: true }))); // lips and the line between them
  if (style === 'veil') return l;
  if (man) { // short curls, or a flat cap
    const N = 46; for (let i = 0; i < N; i++) { const t = (i + 0.5) / N, y = 1 - 1.05 * t, a = i * 2.39996, r = Math.sqrt(Math.max(0, 1 - y * y)), p: P3 = [Math.cos(a) * r * 0.076, 0.03 + y * 0.089, 0.016 + Math.sin(a) * r * 0.093]; if (p[2] < -0.045 && p[1] < 0.075) continue; l.push(E(p[0], p[1], p[2], 0.019, 0.015, 0.019, 0.006)); }
    for (const q of [-1, 1]) l.push(E(q * 0.073, -0.004, 0.008, 0.009, 0.02, 0.013, 0.005)); // ears
    if (style === 'cap') l.push(E(0, 0.075, 0.012, 0.092, 0.055, 0.105, 0.004), E(0, 0.05, -0.07, 0.066, 0.009, 0.05, 0.004));
    return l;
  }
  // hair: drawn back from a parting over the temples like a cap, a narrow band, a low knot
  const strands = cloth([egg(P(0, 0.03, 0.018), [0.08 * s, 0.093 * s, 0.096 * s], 0, ax)], 0, (x, y, z) => { const q: P3 = [x - c[0], y - c[1], z - c[2]], X = dot(q, ax[0]), Y = dot(q, ax[1]), Z = dot(q, ax[2]), a = Math.atan2(Y - 0.01 * s, Math.abs(X) + 0.004 * s); return 0.0036 * s * (ridge(a * 3.1 + (Z / s) * 7 + 0.25 * Math.sin((Z / s) * 50)) - 0.4); }, 0.0036 * s);
  l.push(group([strands, { ...egg(P(0, -0.024, -0.082), [0.057 * s, 0.082 * s, 0.056 * s], 0.006 * s, ax), cut: true }], 0.003 * s));
  l.push(ring(P(0, 0.05, 0.014), 0.0795 * s, 0.0055 * s, 0.004 * s, [ax[0], norm(add(ax[1], ax[2], 0.3)), norm(add(ax[2], ax[1], -0.3))], 1.5), E(0, 0.0, 0.106, 0.032, 0.029, 0.03, 0.012));
  return l;
}
/** Straight pieces from point to point as one part. */
export const rope = (p: readonly (readonly [P3, number])[], k = 0): Part => group(chain(p), k);
/** Several parts taken together: what is cut out of one of them leaves everything else alone. */
export const group = (l: Part[], k = 0): Part => ({ k, box: boxes(l.filter((p) => !p.cut), 0), d: field(l) });

/** Hand at the wrist: palm along `ax[1]`, thumb to +x·side, fingers bent by `bend` radians towards -z of its axes. */
export function hand(w: P3, s: number, ax: Axes, side: number, bend: number, k = 0.01): Part[] {
  const P = (x: number, y: number, z: number): P3 => place(w, ax, [x * side, y, z], s), l: Part[] = [egg(P(0, 0.05, 0), [0.042 * s, 0.052 * s, 0.019 * s], k * 1.6, ax)];
  [-0.03, -0.011, 0.009, 0.028].forEach((x, i) => { const L = [0.031, 0.038, 0.041, 0.037][i]!; let p = P(x, 0.088, 0), a = bend * 0.35; for (let q = 0; q < 3; q++) { const e = L * [1, 0.72, 0.56][q]!, y = Math.cos(a) * e, z = -Math.sin(a) * e, n = add(add(p, ax[1], y * s), ax[2], z * s); l.push(limb(p, n, (0.0105 - q * 0.0012) * s, (0.0098 - q * 0.0014) * s, q ? 0.002 : 0.012 * s)); p = n; a += bend; } });
  l.push(limb(P(0.03, 0.022, -0.006), P(0.056, 0.062, -0.022), 0.015 * s, 0.0115 * s, 0.014 * s), limb(P(0.056, 0.062, -0.022), P(0.05, 0.092, -0.036 - bend * 0.01), 0.0112 * s, 0.009 * s, 0.003 * s)); return l;
}
/** One limb along a soft curve through [middle, radius] pairs; it flows into the rest by `k`. */
export function flow(p: readonly (readonly [P3, number])[], per = 5, k = 0.02, closed = false): Part[] {
  const n = p.length, at = (i: number) => p[closed ? (i + n) % n : Math.min(n - 1, Math.max(0, i))]!, o: [P3, number][] = [], h = (a: number, b: number, c: number, d: number, t: number) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
  for (let i = 0; i < (closed ? n : n - 1); i++) for (let q = 0; q < per; q++) { const t = q / per, [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)]; o.push([[0, 1, 2].map((j) => h(a[0][j]!, b[0][j]!, c[0][j]!, d[0][j]!, t)) as P3, h(a[1], b[1], c[1], d[1], t)]); }
  o.push(closed ? o[0]! : [p[n - 1]![0], p[n - 1]![1]]); return [rope(o, k)];
}
export const arm = (shoulder: P3, elbow: P3, wrist: P3, r: number, k = 0.05): Part[] => flow([[shoulder, r * 1.28], [add(mul(shoulder, 0.55), elbow, 0.45), r * 1.12], [elbow, r * 0.93], [add(mul(elbow, 0.68), wrist, 0.32), r * 0.95], [wrist, r * 0.62]], 8, k);

/** One feather: a blade from `a` to `b` in the plane of the wing, `w` half wide, with a rounded tip, a quill and barbs. `lift` = off the middle plane, on both sides. */
export function feather(a: readonly [number, number], b: readonly [number, number], w: number, lift: number, at: (u: number, v: number, n: number) => P3, to: (x: number, y: number, z: number) => P3, k = 0): Part {
  const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy), ex = dx / L, ey = dy / L, pts = [[0, -w], [0, w], [L, -w], [L, w], [L / 2, 0]].map(([p, q]) => at(a[0] + ex * p! - ey * q!, a[1] + ey * p! + ex * q!, 0)), R = lift + 0.12;
  return { k, box: [0, 1, 2].map((i) => Math.min(...pts.map((p) => p[i]!)) - R).concat([0, 1, 2].map((i) => Math.max(...pts.map((p) => p[i]!)) + R)), d: (x, y, z) => {
    const [u, v, n] = to(x, y, z), p = (u - a[0]) * ex + (v - a[1]) * ey, q = -(u - a[0]) * ey + (v - a[1]) * ex, t = clamp(p / L), hw = w * (0.62 + 0.38 * smooth(0, 0.45, t)), tip = L - hw * 1.15, side = p > tip ? Math.hypot((p - tip) / 1.15, q) - hw : Math.max(Math.abs(q) - hw, -p);
    const e = Math.abs(q) / hw, th = lift * (1 - 0.5 * e * e * e) + 0.0035 * smooth(0.2, 0, e) - 0.006 * smooth(0.75, 1, t), g = Math.abs(n) - th;
    return g > 0 && side > 0 ? Math.hypot(g, side) : Math.max(g, side);
  } };
}
export { AXES };
