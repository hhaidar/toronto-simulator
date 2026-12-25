/**
 * The angel of the Shrine Peace Memorial (Charles Keck, 1930), bronze: a winged woman who stands on a globe and holds up two palm branches, the globe carried by sphinxes.
 * Worked out from eight photos on Wikimedia Commons (docs/credits/landmarks.md). Crown 3.5 above the soles, which stand on y = 0; she looks along -z, her right is +x.
 * The palm branches are thin blades and belong to the landmark (src/models/landmarks/peace-memorial.ts), as do the plate, the tablet and the stone seat.
 */
import { add, chain, clamp, curve, drape, egg, limb, mix, mul, norm, smooth, turned, along, type P3, type Part } from './field.ts';
import { arm, cloth, feather, flow, hand, head, lines, ridge, rope, within } from './body.ts';

/** Middle and radius of the globe. */
export const ORB: [P3, number] = [[0, -0.62, 0], 0.625];
/** Where the palm branches leave her fists. */
export const FISTS: [P3, P3] = [[0.8, 3.9, -0.37], [-0.92, 3.84, -0.46]];

/** One of the short feathers that lie like tiles: `lo` off the middle at its root, `rise` more at its round tip, on both sides of the wing. */
function tile(a: readonly [number, number], b: readonly [number, number], w: number, lo: number, rise: number, at: (u: number, v: number, n: number) => P3, to: (x: number, y: number, z: number) => P3): Part {
  const f = feather(a, b, w, lo + rise, at, to), dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy), ex = dx / L, ey = dy / L;
  return { ...f, d: (x, y, z) => { const [u, v, n] = to(x, y, z), p = (u - a[0]) * ex + (v - a[1]) * ey, q = Math.abs((v - a[1]) * ex - (u - a[0]) * ey), t = clamp(p / L), hw = w * (0.7 + 0.3 * smooth(0, 0.4, t)), tip = L - hw, e = clamp(q / hw), side = p > tip ? Math.hypot(p - tip, q) - hw : Math.max(q - hw, -p), th = lo + rise * smooth(0.05, 0.95, t) * (1 - 0.45 * e * e) + 0.004 * smooth(0.16, 0, e), g = Math.abs(n) - th; return (g > 0 && side > 0 ? Math.hypot(g, side) : Math.max(g, side)) * 0.85; } };
}

/** Wing on the side `s` (+1 = her right). It hangs from the shoulder blade: broad and turned to the front above, below it swings forward round the hip. u runs down it, v from the body outwards, n to the back. */
function wing(s: 1 | -1): Part[] {
  const TOP = 3.36, L = 2.62, cx = curve([[0, 0.5], [0.3, 0.58], [0.6, 0.62], [1.1, 0.61], [1.5, 0.57], [2, 0.54], [L, 0.49]]), cz = curve([[0, 0.45], [0.4, 0.42], [1, 0.33], [1.5, 0.13], [2, -0.13], [L, -0.44]]), fi = curve([[0, 0.12], [0.6, 0.02], [1.1, -0.32], [1.5, -0.55], [2, -0.7], [L, -0.78]]);
  const out = curve([[0, 0.05], [0.1, 0.17], [0.3, 0.27], [0.6, 0.31], [1.1, 0.29], [1.6, 0.25], [2.1, 0.21], [2.45, 0.16], [L, 0.05]]), inn = curve([[0, -0.05], [0.1, -0.15], [0.35, -0.27], [0.8, -0.32], [1.4, -0.28], [1.9, -0.2], [2.2, -0.14], [L, -0.02]]);
  const lean = (u: number): number => { const e = 0.05, c = Math.cos(fi(u)), q = Math.sin(fi(u)); return 1 / Math.hypot(1, (-(cx(u + e) - cx(u - e)) * q + (cz(u + e) - cz(u - e)) * c) / (2 * e)); }; // how much a horizontal cut through the blade is thicker than the blade
  const bow = (v: number): number => -1.1 * v * v; // hollow at the front
  const at = (u: number, v: number, n: number): P3 => { const q = clamp(u, 0, L), a = fi(q), w = (n + bow(v)) / lean(q); return [s * (cx(q) + Math.cos(a) * v - Math.sin(a) * w), TOP - u, cz(q) + Math.sin(a) * v + Math.cos(a) * w]; };
  const to = (x: number, y: number, z: number): P3 => { const u = TOP - y, q = clamp(u, 0, L), a = fi(q), px = s * x - cx(q), pz = z - cz(q), v = px * Math.cos(a) + pz * Math.sin(a); return [u, v, (-px * Math.sin(a) + pz * Math.cos(a)) * lean(q) - bow(v)]; };
  const l: Part[] = [], corners = [0, 0.4, 0.9, 1.4, 1.9, L].flatMap((u) => [at(u, -0.36, 0), at(u, 0.36, 0)]), box = [0, 1, 2].map((i) => Math.min(...corners.map((p) => p[i]!)) - 0.12).concat([0, 1, 2].map((i) => Math.max(...corners.map((p) => p[i]!)) + 0.12));
  l.push({ k: 0, box, d: (x, y, z) => { const [u, v, n] = to(x, y, z), q = clamp(u, 0, L), o = Math.max(v - out(q), inn(q) - v, -u, u - 1.75), rim = 1 - clamp(-o / 0.1), th = (0.05 - 0.018 * smooth(0.8, 1.75, u)) * (0.3 + 0.7 * Math.sqrt(Math.max(0, 1 - rim * rim))), g = Math.abs(n) - th; return (g > 0 && o > 0 ? Math.hypot(g, o) : Math.max(g, o)) * 0.8; } });
  // seven long feathers, each lying a little over the next; the outer ones reach lowest
  for (let i = 0; i < 7; i++) { const t = i / 6; const o = 0.054 - 0.018 * i, A = (u: number, v: number, n: number): P3 => at(u, v, n + o), T = (x: number, y: number, z: number): P3 => { const p = to(x, y, z); p[2] -= o; return p; }; l.push(tile([0.95 + 0.05 * t, -0.2 + 0.4 * t], [2.12 + 0.5 * t ** 0.7, -0.2 + 0.31 * t], 0.079, 0.021, -0.003, A, T)); }
  // the row over their roots, then rows that grow smaller towards the shoulder, laid like tiles
  for (let r = 0; r < 8; r++) { const f = r / 7, u0 = 1.42 - 1.24 * f, n = 5 + (r % 2), w = (out(u0) - inn(u0)) / n * 0.66, len = 0.5 - 0.33 * Math.min(1, f * 1.25); for (let i = 0; i < n; i++) { const v = inn(u0) + ((i + (r % 2 ? 0 : 0.5) + 0.02) / (r % 2 ? n - 1 : n)) * (out(u0) - inn(u0)) * 0.97 + 0.01, u = u0 + 0.05 * Math.sin(i * 2.3 + r) + 0.1 * (v / 0.3) ** 2 * (1 - f) * (v > 0 ? 1 : 0.3); l.push(tile([u - len, clamp(v, inn(clamp(u - len, 0, L)) + 0.03, out(clamp(u - len, 0, L)) - 0.03)], [u, v], w, 0.04 + 0.003 * (i % 2), 0.036 - 0.012 * f, at, to)); } }
  // its arm along the outer edge
  l.push(...chain(Array.from({ length: 11 }, (_, i) => { const u = 0.02 + 1.35 * (i / 10); return [at(u, out(u) - 0.035, 0), 0.072 - 0.045 * (i / 10)] as const; }), 0.012, 0.02), limb(at(0.55, -0.24, 0), [s * 0.13, 2.74, 0.17], 0.1, 0.12, 0.09)); return l;
}

/** Swelling of gathered cloth: ridges at given places, [angle at the hem, angle at the top, height, half width]. */
const gathers = (l: readonly (readonly [number, number, number, number])[]) => (t: number, a: number): number => { let h = 0; for (const [p, q, amp, w] of l) { let d = a - (p + (q - p) * t); d -= Math.round(d / (2 * Math.PI)) * 2 * Math.PI; d /= w; if (d > -1 && d < 1) { const e = 1 - d * d; h = Math.max(h, amp * e * (1.25 - 0.25 * e)); } } return h; };

export function angel(): Part[] {
  const l: Part[] = [], sR: P3 = [0.34, 2.93, 0.02], eR: P3 = [0.7, 3.2, -0.2], wR: P3 = [0.785, 3.74, -0.335], sL: P3 = [-0.34, 2.93, 0.02], eL: P3 = [-0.73, 3.24, -0.22], wL: P3 = [-0.9, 3.68, -0.42];
  // the long dress in straight narrow folds; only the thigh of the free leg, her left, shows through it
  const pleats = gathers(Array.from({ length: 22 }, (_, i) => { const a = -Math.PI + ((i + 0.5 + 0.3 * Math.sin(i * 2.4)) / 22) * 2 * Math.PI; return [a + 0.05 * Math.sin(i * 1.3), a, 0.066 + 0.028 * Math.sin(i * 1.7 + 0.5), 0.17 + 0.035 * Math.sin(i * 3.1)] as const; })), fine = gathers(Array.from({ length: 34 }, (_, i) => { const a = (i / 34) * 2 * Math.PI; return [a + 0.03 * Math.sin(i), a, 0.016 + 0.007 * Math.sin(i * 2.9), 0.1] as const; }));
  const skirt = drape(-0.3, 2.06, (t) => [0.0 + 0.02 * t, 0.045 - 0.03 * t], (t, a) => {
    const c = Math.cos(a), s = Math.sin(a), q = 1 - t, thigh = Math.exp(-(((a + 2.05) / 0.42) ** 2)) * smooth(0.42, 0.62, t), hip = 0.03 * Math.exp(-(((t - 0.76) / 0.16) ** 2)) * smooth(0.2, -0.8, c);
    return 1 / Math.hypot(c / (0.335 + 0.075 * q ** 2.2 + hip), s / (0.235 + 0.105 * q ** 1.6)) + (pleats(t, a) * (0.32 + 0.85 * q ** 0.7) + fine(t, a) * 0.8) * (1 - 0.6 * thigh) + 0.02 * thigh - 0.028 + 0.09 * q ** 5 * smooth(-0.1, 0.6, s);
  }, 0.66, 0, 0.6);
  l.push({ ...skirt, d: (x, y, z) => Math.max(skirt.d(x, y, z), (ORB[0][1] + Math.sqrt(Math.max(0, ORB[1] ** 2 - x * x - z * z)) - 0.03 + (0.085 + 0.015 * Math.sin(x * 21)) * smooth(-0.1, -0.26, z) - y) * 0.7) }, egg([0, 0.0, 0.02], [0.3, 0.1, 0.2], 0.03));
  l.push(...chain([[[-0.16, 1.9, -0.03], 0.19], [[-0.18, 1.36, -0.095], 0.135], [[-0.17, 0.75, -0.08], 0.09]], 0.09, 0.09)); // the knee before the folds
  // her feet, bare, on the curve of the globe
  for (const [x, z, y, q] of [[0.13, -0.24, 0.005, 0.12], [-0.17, -0.2, 0.012, -0.2]] as const) { const ax = turned(-0.28, 0, q), P = (a: number, b: number, c: number): P3 => add(add(add([x, y, z], ax[0], a), ax[1], b), ax[2], c); l.push(egg(P(0, 0.012, -0.02), [0.062, 0.05, 0.13], 0.03, ax)); for (let i = 0; i < 5; i++) { const o = (i - 2) * 0.0235 * (x > 0 ? -1 : 1), len = [0.05, 0.047, 0.038, 0.028, 0.016][i]!; l.push(limb(P(o, -0.004, -0.115), P(o * 1.12, -0.02, -0.13 - len), i ? 0.0155 : 0.021, i ? 0.0125 : 0.018, 0.006)); } }
  // the upper cloth: from the shoulders down over the hips, a few deep folds, its edge in soft arcs
  const trunk: Part[] = [egg([0, 2.58, 0.03], [0.285, 0.42, 0.195]), egg([0, 2.24, -0.01], [0.285, 0.4, 0.215], 0.16), egg([0, 1.98, 0.02], [0.31, 0.22, 0.225], 0.14), limb([-0.29, 2.9, 0.02], [0.29, 2.9, 0.02], 0.105, 0.105, 0.14), egg([0.12, 2.61, -0.105], [0.12, 0.14, 0.095], 0.1), egg([-0.12, 2.61, -0.105], [0.12, 0.14, 0.095], 0.1)];
  const drawn = lines([
    [[[-0.12, 2.93], [-0.03, 2.84], [0.05, 2.84], [0.12, 2.93]], 0.018, 0.03], [[[-0.19, 2.95], [-0.06, 2.76], [0.05, 2.75], [0.19, 2.95]], 0.017, 0.034], [[[-0.02, 2.72], [-0.05, 2.6], [-0.02, 2.5]], 0.012, 0.028],
    [[[0.29, 2.95], [0.26, 2.7], [0.27, 2.4], [0.28, 2.0]], 0.032, 0.042], [[[0.21, 2.95], [0.19, 2.72], [0.2, 2.4], [0.2, 1.98]], 0.028, 0.036], [[[0.14, 2.5], [0.13, 2.3], [0.14, 2.0]], 0.018, 0.032], [[[0.04, 2.46], [0.06, 2.25], [0.05, 1.95]], 0.015, 0.03],
    [[[-0.29, 2.95], [-0.27, 2.72], [-0.29, 2.4], [-0.29, 1.98]], 0.032, 0.042], [[[-0.21, 2.93], [-0.2, 2.7], [-0.22, 2.4], [-0.21, 1.96]], 0.024, 0.034], [[[-0.05, 2.44], [-0.09, 2.2], [-0.12, 1.96]], 0.016, 0.032], [[[-0.14, 2.46], [-0.17, 2.3], [-0.15, 2.05]], 0.012, 0.028],
  ]), rear = (x: number, y: number): number => 0.022 * (ridge(x * 5.5 + (y - 2.4) * 0.25 * Math.sign(x)) - 0.4), B = cloth(trunk, 0.03, (x, y, z) => (z < 0.06 ? drawn(x, y) * smooth(0.06, -0.06, z) : 0) + smooth(-0.02, 0.1, z) * rear(x, y), 0.06, 0.02);
  l.push({ ...B, box: [-0.55, 1.9, -0.5, 0.55, 3.1, 0.5], d: (x, y, z) => Math.max(B.d(x, y, z), (y - (2.915 + 0.9 * x * x + (z > 0 ? 0.04 : 0))) * 0.8, 1.98 - y) });
  const flare = gathers([[-0.82, -0.8, 0.055, 0.2], [-1.12, -1.05, 0.05, 0.17], [-1.4, -1.38, 0.022, 0.2], [-1.75, -1.74, 0.03, 0.24], [-2.1, -2.08, 0.045, 0.16], [-2.36, -2.34, 0.055, 0.17], [-2.72, -2.7, 0.045, 0.18], [3.0, 3.0, 0.04, 0.18], [2.6, 2.6, 0.045, 0.2], [2.2, 2.2, 0.04, 0.2], [1.8, 1.8, 0.045, 0.2], [1.4, 1.4, 0.04, 0.2], [1.0, 1.0, 0.045, 0.2], [0.6, 0.6, 0.04, 0.2], [0.2, 0.2, 0.05, 0.2], [-0.2, -0.2, 0.045, 0.2], [-0.5, -0.5, 0.04, 0.16]]);
  const over = drape(1.76, 2.42, () => [0, 0.015], (t, a) => 1 / Math.hypot(Math.cos(a) / (0.352 + 0.02 * (1 - t)), Math.sin(a) / (0.262 + 0.028 * (1 - t))) + flare(t, a) * (0.15 + 0.95 * (1 - t)) - 0.06 * smooth(0.6, 1, t), 0.6, 0.05, 0.62), hem = curve([[-0.5, 1.84], [-0.33, 1.9], [-0.27, 2.0], [-0.2, 1.95], [0, 1.9], [0.18, 1.94], [0.25, 2.04], [0.3, 1.96], [0.4, 1.82], [0.5, 1.8]]);
  l.push({ ...over, d: (x, y, z) => Math.max(over.d(x, y, z), ((z < 0.1 ? hem(clamp(x, -0.5, 0.5)) : 1.84 + 0.03 * Math.sin(x * 19)) - y) * 0.7) });
  // the wide sleeves hang in loops under the arms
  for (const s of [1, -1]) { l.push(egg([s * 0.31, 2.42, 0.06], [0.12, 0.5, 0.18], 0.08), limb([s * 0.34, 2.5, 0.04], [s * 0.335, 2.02, 0.03], 0.07, 0.09, 0.09)); for (let j = 0; j < 5; j++) { const y = 2.64 - j * 0.165 - 0.03 * Math.sin(j * 2.2 + s), w = 0.03 + 0.006 * j + 0.006 * Math.sin(j * 4.1); l.push(...flow([[[s * (0.36 - 0.012 * j), 3.0 - j * 0.012, -0.08], w * 0.8], [[s * (0.4 - 0.008 * j), y + 0.3, -0.13 - 0.004 * j], w * 0.9], [[s * (0.42 + 0.002 * j), y + 0.03, -0.07], w], [[s * (0.43 + 0.002 * j), y, 0.05], w * 1.2], [[s * (0.42 + 0.004 * j), y + 0.12, 0.17], w], [[s * 0.33, 2.9, 0.17], w * 0.8]], 7, 0.045)); } }
  // skin: neck, shoulders, arms, fists closed round the stems
  l.push(limb([0, 2.84, 0.03], [0, 3.0, 0.012], 0.112, 0.094, 0.05), egg([0, 2.87, -0.02], [0.22, 0.09, 0.12], 0.05), ...arm(sR, eR, wR, 0.106), ...arm(sL, eL, wL, 0.106));
  for (const [w, e, f, s] of [[wR, eR, FISTS[0], -1], [wL, eL, FISTS[1], 1]] as const) { const up = norm(mix(norm(add(w, e, -1)), norm(add(f, w, -1)), 0.7)), ax = along(up, [s * 0.75, 0.1, 0.65]); l.push(...hand(w, 2.1, ax, s, 1.15)); }
  l.push(...wing(1), ...wing(-1)); return l;
}
/** Head and neck, of a finer net: hair parted in the middle, waved over the ears to a knot, no band. */
export function angelHead(): Part[] {
  const c: P3 = [0, 3.275, -0.03], ax = turned(-0.05, 0, 0.03), h = head(c, 0.45, ax, 'knot'), l: Part[] = [limb([0, 2.86, 0.026], [0, 3.13, -0.015], 0.1, 0.08, 0), ...[-1, 1].map((q) => limb([q * 0.062, 3.13, 0.02], [q * 0.026, 2.9, -0.07], 0.024, 0.021, 0.05)), ...h.slice(0, -2).map((p, i) => (i ? p : { ...p, k: 0.05 })), h[h.length - 1]!];
  // the waves: from the parting on the middle of the skull down over temple and ear, then back to the knot
  const O: P3 = [0, 0.055, 0.027], R: P3 = [0.144, 0.172, 0.178];
  for (const q of [1, -1]) for (let j = 0; j < 6; j++) { const f = j / 5, th = 0.86 + 1.05 * f, D = [[0.02, Math.sin(th), -Math.cos(th)], [0.62, 0.62 + 0.18 * f, -0.62 + 0.75 * f], [0.985, 0.0 + 0.3 * f, -0.12 + 0.3 * f], [0.75, -0.3 + 0.3 * f, 0.66], [0.2, -0.22 + 0.1 * f, 0.98]] as P3[]; l.push(...flow(D.map((d, i): readonly [P3, number] => { const n = norm(d), w = 1.02 + 0.02 * Math.sin(i * 2.6 + j * 1.9), p: P3 = [n[0] * R[0] * w * q, O[1] + n[1] * R[1] * w, O[2] + n[2] * R[2] * w]; return [add(add(add(c, ax[0], p[0]), ax[1], p[1]), ax[2], p[2]), [0.016, 0.029, 0.031, 0.026, 0.016][i]!]; }), 7, 0.007)); }
  return l;
}
/** The globe with the lands on it, a hand's breadth of nothing more than a line in relief. */
export function orb(): Part[] {
  const [c, R] = ORB, LAND: [number, number, number][] = [[-100, 45, 0.3], [-85, 55, 0.26], [-120, 58, 0.24], [-100, 32, 0.2], [-92, 18, 0.1], [-150, 64, 0.13], [-72, 52, 0.16], [-42, 72, 0.2], [-62, -8, 0.32], [-66, -28, 0.22], [-70, -44, 0.12], [-48, -10, 0.2], [18, 8, 0.32], [0, 18, 0.28], [25, -18, 0.24], [30, 22, 0.24], [12, 48, 0.2], [32, 56, 0.24], [62, 58, 0.3], [95, 58, 0.34], [128, 60, 0.26], [78, 24, 0.2], [105, 32, 0.28], [45, 25, 0.16], [103, 14, 0.12], [134, -25, 0.26], [122, -24, 0.16]];
  const at = LAND.map(([lon, lat, r]) => { const a = ((lon + 88) * Math.PI) / 180, b = (lat * Math.PI) / 180; return [Math.sin(-a) * Math.cos(b), Math.sin(b), -Math.cos(a) * Math.cos(b), r] as const; }); // North America looks to the front, east to her left
  return [{ k: 0, box: [c[0] - R - 0.02, c[1] - R - 0.02, c[2] - R - 0.02, c[0] + R + 0.02, c[1] + R + 0.02, c[2] + R + 0.02], d: (x, y, z) => { const p: P3 = [x - c[0], y - c[1], z - c[2]], r = Math.hypot(...p); if (r < 0.3) return r - R; const n = mul(p, 1 / r); let e = 1; for (const [a, b, d, w] of at) e = Math.min(e, Math.acos(clamp(n[0] * a + n[1] * b + n[2] * d, -1, 1)) - w); e += 0.05 * Math.sin(n[0] * 17 + 2 * Math.sin(n[1] * 9)) * Math.sin(n[1] * 21 + n[2] * 11); const coast = Math.exp(-((e / 0.022) ** 2)); return (r - R - 0.011 * smooth(0.02, -0.02, e) - 0.0035 * coast) * 0.9; } }];
}
/** One of the sphinxes, lying with her back under the globe: y = 0 is the plate, the axis of the memorial is x = z = 0, she looks outwards along -z. */
export function sphinx(): Part[] {
  const l: Part[] = [egg([0, 0.24, -0.26], [0.22, 0.23, 0.26]), egg([0, 0.3, -0.5], [0.185, 0.25, 0.3], 0.1), egg([0, 0.42, -0.72], [0.165, 0.24, 0.13], 0.09), ...[-1, 1].map((q) => egg([q * 0.072, 0.43, -0.815], [0.07, 0.072, 0.062], 0.03)), limb([0, 0.5, -0.71], [0, 0.66, -0.735], 0.1, 0.085, 0.04)];
  for (const q of [-1, 1]) {
    l.push(...flow([[[q * 0.15, 0.4, -0.68], 0.1], [[q * 0.2, 0.2, -0.68], 0.085], [[q * 0.205, 0.085, -0.74], 0.07], [[q * 0.2, 0.066, -0.92], 0.056], [[q * 0.195, 0.062, -1.06], 0.054]], 6, 0.05)); for (let i = 0; i < 4; i++) l.push(...chain([[[q * 0.195 + (i - 1.5) * 0.034, 0.06, -1.07], 0.026], [[q * 0.195 + (i - 1.5) * 0.038, 0.052, -1.135], 0.026], [[q * 0.195 + (i - 1.5) * 0.038, 0.028, -1.165], 0.018]], 0.008, 0.02));
    l.push(egg([q * 0.21, 0.19, -0.27], [0.1, 0.19, 0.2], 0.05), ...chain([[[q * 0.27, 0.07, -0.3], 0.06], [[q * 0.28, 0.05, -0.56], 0.045], [[q * 0.28, 0.045, -0.63], 0.047]], 0.02, 0.03));
  }
  const ax = turned(0, 0, 0), c: P3 = [0, 0.765, -0.775]; l.push(...head(c, 0.34, ax, 'veil').map((p, i) => (i ? p : { ...p, k: 0.03 })));
  // the striped head cloth: tight over the brow, spreading behind the ears, two tongues of it on the breast
  const wide = curve([[0.36, 0.13], [0.5, 0.2], [0.6, 0.232], [0.72, 0.222], [0.84, 0.172], [0.92, 0.1], [0.955, 0.03]]), deep = curve([[0.36, 0.05], [0.55, 0.095], [0.75, 0.12], [0.88, 0.105], [0.955, 0.03]]), stripe = (y: number): number => 0.0016 * (ridge(y * 17) - 0.5);
  const cowl: Part = { k: 0.006, box: [-0.25, 0.36, -0.82, 0.25, 0.97, -0.5], d: (x, y, z) => { const q = clamp(y, 0.36, 0.955), w = wide(q), e = deep(q), r = (Math.abs(x / w) ** 2.6 + Math.abs((z + 0.665) / e) ** 2.6) ** (1 / 2.6); return Math.max((r - 1) * Math.min(w, e) * 0.75 - stripe(y + Math.abs(x) * 0.5), y - 0.955, 0.36 - y); } };
  l.push(cowl, within(egg([0, 0.845, -0.745], [0.118, 0.105, 0.128], 0.004), [[[0, -1, 0], -0.842]]), rope(Array.from({ length: 9 }, (_, i): readonly [P3, number] => { const a = -1.35 + (i / 8) * 2.7; return [[Math.sin(a) * 0.12, 0.845 - 0.012 * (1 - Math.cos(a)), -0.747 - Math.cos(a) * 0.126], 0.009]; }), 0.003));
  const breast = cloth(l.slice(1, 6), 0.02, (_, y) => 0.0016 * (ridge(y * 17) - 0.5), 0.002, 0.004, 1); for (const q of [-1, 1]) l.push(within(breast, [[norm([q, 0.12, 0]), 0.238], [norm([-q, 0.1, 0]), -0.03], [[0, -1, 0], -0.37], [[0, 1, 0], 0.72], [[0, 0, 1], -0.7]])); return l;
}
