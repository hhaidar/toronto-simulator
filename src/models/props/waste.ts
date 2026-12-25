/** What waits for collection: wheeled bins, bags, flattened boxes, dumpsters; and what kitchens and grocers leave behind the house. */
import { rng, type V2, type V3 } from '../../core/geo.ts';
import { defineMaterial } from '../../core/materials.ts';
import type { Kit, PropSpec } from './kit.ts';
import { P } from './mats.ts';

const TAU = Math.PI * 2;
const HDPE = defineMaterial('waste.hdpe', { color: [0.95, 0.95, 0.95], rough: 0.58, tint: true });
const STEEL = defineMaterial('waste.steel', { color: [0.95, 0.95, 0.95], rough: 0.62, tint: true, metal: 0.1 });
const FILM = defineMaterial('waste.film', { color: [0.95, 0.95, 0.95], rough: 0.24, coat: 0.45, tint: true, noSnow: false });
const CARD = defineMaterial('waste.card', { color: [0.6, 0.455, 0.31], rough: 0.92, tex: 'plaster', texSize: 1.7 }), CARD2 = defineMaterial('waste.card.pale', { color: [0.7, 0.57, 0.42], rough: 0.92, tex: 'plaster', texSize: 1.3 }), CORE = defineMaterial('waste.card.edge', { color: [0.44, 0.33, 0.22], rough: 1 });
const SCAB = defineMaterial('waste.scab', { color: [0.15, 0.082, 0.05], rough: 0.95 });
const FOAM = defineMaterial('waste.foam', { color: [0.9, 0.9, 0.88], rough: 0.85 });

/** The tied bin bag: sits flat, bulges, draws together under the knot; the film is full of folds. */
function bag(k: Kit, seed: number, x: number, z: number, w: number, h: number, y = 0, lean = 0): void {
  const R = rng(seed), p = Array.from({ length: 9 }, () => R() * TAU), n = k.pick(28, 15, 8), m = k.pick(17, 9, 5), yaw = R() * TAU, ov = 0.86 + 0.28 * R();
  const RAD: V2[] = [[0, 0.02], [0.05, 0.7], [0.12, 0.9], [0.24, 1], [0.42, 0.98], [0.58, 0.82], [0.7, 0.56], [0.78, 0.3], [0.83, 0.12], [0.87, 0.075], [0.92, 0.13], [1, 0.2]], HT: V2[] = [[0, 0], [0.05, 0.005], [0.12, 0.07], [0.24, 0.24], [0.42, 0.48], [0.58, 0.67], [0.7, 0.78], [0.78, 0.835], [0.83, 0.86], [0.87, 0.885], [0.92, 0.93], [1, 1]];
  const on = (t: V2[], v: number): number => { let i = 1; while (i < t.length - 1 && t[i]![0] < v) i++; const a = t[i - 1]!, b = t[i]!, f = Math.min(1, Math.max(0, (v - a[0]) / (b[0] - a[0]))), s = f * f * (3 - 2 * f) * 0.5 + f * 0.5; return a[1] + (b[1] - a[1]) * s; };
  const ridge = (v: number) => 1 - Math.abs(Math.sin(v)), fold = (a: number, t: number) => ridge(a * 3.5 + p[4]! + 5 * t) * 0.35 + ridge(a * 6 - 9 * t + p[5]!) * 0.3 + ridge(a * 4 + 17 * t + p[6]!) * 0.25 + ridge(a * 9.5 + 6 * t + p[7]!) * 0.3;
  k.mat(FILM).g.surface(n, m, (u, t): V3 => {
    const a = -u * TAU, belly = Math.min(1, t * 6) * Math.min(1, (1 - t) * 3), gather = Math.max(0, (t - 0.45) / 0.4);
    let r = on(RAD, t) * (1 + belly * (0.12 * Math.sin(2 * a + p[0]! + 3 * t) + 0.07 * Math.sin(3 * a + p[1]! - 5 * t) + 0.05 * Math.sin(5 * a + p[2]! + 6 * t))) + (k.lod < 2 ? belly * 0.035 * (fold(a, t) - 0.5) : 0) * (1 + gather) + (t > 0.45 && t < 0.88 ? gather * 0.03 * Math.sin(12 * a + p[3]!) * on(RAD, t) * 3 : 0); r = Math.max(0, r) * w / 2;
    const Y = on(HT, t) * h * (1 + 0.05 * belly * Math.sin(a + p[8]!)), bend = lean * Math.max(0, t - 0.5) * h, X = Math.cos(a) * r * ov, Z = Math.sin(a) * r / ov; return [x + X * Math.cos(yaw) - Z * Math.sin(yaw) + bend, y + Y, z + X * Math.sin(yaw) + Z * Math.cos(yaw)];
  });
}
/** A heap as the kitchens leave it in the evening. */
const heap = (seed: number, list: [number, number, number, number, number?, number?][]): PropSpec => ({ lodDist: [11, 38], maxDist: 230, solid: 0.45, build(k) { list.forEach(([x, z, w, h, y, lean], i) => { if (k.lod < 2 || i < 4) bag(k, seed + i * 17, x, z, w, h, y ?? 0, lean ?? 0); }); } });
export const bags_a = heap(11, [[-0.42, 0.04, 0.62, 0.68], [0.17, 0.1, 0.66, 0.74, 0, 0.25], [0.66, -0.04, 0.56, 0.6], [-0.1, -0.3, 0.6, 0.58, 0, -0.3], [0.02, 0.06, 0.55, 0.5, 0.46, 0.3]]);
export const bags_b = heap(83, [[-0.26, 0, 0.6, 0.7, 0, -0.2], [0.32, 0.05, 0.64, 0.66]]);
export const bags_c = heap(151, [[-0.7, 0.06, 0.6, 0.66], [-0.12, 0.12, 0.64, 0.72], [0.46, 0.08, 0.6, 0.64, 0, 0.3], [0.95, 0, 0.55, 0.6], [-0.42, -0.36, 0.56, 0.54, 0, -0.4], [0.2, -0.36, 0.6, 0.62], [-0.38, 0.05, 0.54, 0.5, 0.45], [0.2, 0.02, 0.56, 0.52, 0.46, 0.4]]);

/** Boxes folded flat and leant together, an open one in front. */
export const cardboard: PropSpec = {
  lodDist: [11, 38], maxDist: 190, solid: 0.4,
  build(k) {
    const R = rng(29); for (let i = 0; i < k.pick(11, 6, 2); i++) { const w = 0.75 + R() * 0.5, h = 0.5 + R() * 0.45, tilt = 0.2 + R() * 0.1; k.move(-0.12 + (R() - 0.5) * 0.24, 0, 0.16 - i * k.pick(0.026, 0.047, 0.2), (q) => q.mat(i % 3 ? CARD : CARD2).at([1, 0, 0, 0, 0, Math.cos(tilt), Math.sin(tilt), 0, 0, -Math.sin(tilt), Math.cos(tilt), 0, 0, 0.01, 0, 1], (f) => { f.box(0, h / 2, 0, w, h, k.pick(0.012, 0.03, 0.09), 0); if (f.near) f.mat(CORE).box(0, h * 0.72, -0.0075, w * 0.98, 0.004, 0.001, 0).box(w * 0.18, h / 2, -0.0075, 0.004, h * 0.98, 0.001, 0); if (f.near && i > 8) f.front(-0.1, h * 0.36, -0.0085, (t) => t.mat(P.ink).print(-0.16, 0.09, 0.3, 0.15, 2, i, 0.002, 0.3)); }), (R() - 0.5) * 0.22); }
    k.move(0.42, 0, -0.32, (q) => { const w = 0.46, h = 0.36, d = 0.36, t = 0.006; q.mat(CARD).slab(0, 0, t, 0, w, d, 0).slab(-w / 2, 0, h, 0, t, d, 0).slab(w / 2, 0, h, 0, t, d, 0).slab(0, 0, h, -d / 2, w, t, 0).slab(0, 0, h, d / 2, w, t, 0); if (!q.mid) return; q.mat(CARD2); for (const s of [-1, 1]) { q.g.quad2([s * w / 2, h, d / 2], [s * w / 2, h, -d / 2], [s * (w / 2 + 0.15), h - 0.09, -d / 2], [s * (w / 2 + 0.15), h - 0.09, d / 2]); q.g.quad2([w / 2, h, s * d / 2], [-w / 2, h, s * d / 2], [-w / 2, h - 0.06 * (s + 1.4), s * (d / 2 + 0.14)], [w / 2, h - 0.06 * (s + 1.4), s * (d / 2 + 0.14)]); } if (q.near) { q.mat(P.paper); for (let i = 0; i < 5; i++) q.ball([(i - 2) * 0.075, h * 0.7 + (i % 2) * 0.03, ((i * 7) % 5 - 2) * 0.05], [0.07, 0.05, 0.06], 8, 6); q.front(0, h * 0.5, -d / 2 - t, (f) => f.mat(P.ink).print(-0.15, 0.06, 0.26, 0.11, 2, 4, 0.003, 0.4)); } }, -0.5);
  },
};

export const dumpster: PropSpec = {
  lodDist: [16, 55], maxDist: 320, solid: 0.72,
  build(k) {
    const W = 1.84, D = 1.12, side: V2[] = [[-D / 2, 0.16], [D / 2, 0.16], [D / 2, 1.4], [-D / 2 + 0.05, 1.18], [-D / 2, 1.1]];
    k.mat(STEEL).prism('x', side, -W / 2, W / 2, { bevel: 0.006 }); if (k.mid) { for (const s of [-1, 1]) k.box(s * (W / 2 + 0.05), 0.72, 0.02, 0.1, 0.13, 0.86, 0.008).box(s * (W / 2 + 0.018), 0.3, 0, 0.036, 0.07, D, 0.004); for (const x of [-0.6, 0, 0.6]) k.box(x, 0.62, -D / 2 - 0.018, 0.07, 0.9, 0.036, 0.004); k.box(0, 1.09, -D / 2 - 0.02, W, 0.06, 0.05, 0.004).box(0, 0.2, -D / 2 - 0.02, W, 0.07, 0.04, 0.004); }
    for (const s of [-1, 1]) for (const z of [-0.4, 0.42]) { k.mat(P.rubber).cyl([s * 0.72 - 0.028, 0.08, z], [s * 0.72 + 0.028, 0.08, z], 0.08, 0.08, 14); if (k.near) k.mat(P.rust).box(s * 0.72, 0.145, z, 0.09, 0.05, 0.12, 0.004); }
    // two lids; the left one rests on what sticks out below it
    k.mat(P.plastic); for (const s of [-1, 1]) { const lift = s < 0 ? 0.2 : 0, a: V3[] = [[s * W / 4 - W / 4 + 0.02, 1.425, D / 2], [s * W / 4 + W / 4 - 0.02, 1.425, D / 2], [s * W / 4 + W / 4 - 0.02, 1.19 + lift, -D / 2 - 0.05], [s * W / 4 - W / 4 + 0.02, 1.19 + lift, -D / 2 - 0.05]]; k.g.quad(a[0]!, a[1]!, a[2]!, a[3]!).quad(a[3]!.map((v, i) => (i === 1 ? v - 0.02 : v)) as V3, a[2]!.map((v, i) => (i === 1 ? v - 0.02 : v)) as V3, a[1]!.map((v, i) => (i === 1 ? v - 0.02 : v)) as V3, a[0]!.map((v, i) => (i === 1 ? v - 0.02 : v)) as V3); k.g.quad([a[2]![0], a[2]![1] - 0.05, a[2]![2]], [a[3]![0], a[3]![1] - 0.05, a[3]![2]], a[3]!, a[2]!); if (k.near) for (const f of [0.25, 0.5, 0.75]) k.g.quad2([a[0]![0] + 0.03, 1.425 - (0.235 - lift) * f + 0.012, D / 2 - (D + 0.05) * f], [a[1]![0] - 0.03, 1.425 - (0.235 - lift) * f + 0.012, D / 2 - (D + 0.05) * f], [a[1]![0] - 0.03, 1.425 - (0.235 - lift) * (f + 0.03) + 0.012, D / 2 - (D + 0.05) * (f + 0.03)], [a[0]![0] + 0.03, 1.425 - (0.235 - lift) * (f + 0.03) + 0.012, D / 2 - (D + 0.05) * (f + 0.03)]); }
    if (!k.mid) return; bag(k, 401, -0.68, -0.27, 0.47, 0.5, 0.86, 0.12); bag(k, 433, -0.13, -0.25, 0.44, 0.47, 0.87); k.mat(P.dark).g.quad([-0.03, 1.194, -0.5], [-0.9, 1.194, -0.5], [-0.9, 1.31, 0.05], [-0.03, 1.31, 0.05]);
    if (!k.near) return; k.mat(SCAB); const R = rng(5); for (let i = 0; i < 34; i++) { const low = i < 26, x = (R() - 0.5) * W * 0.94, h = 0.012 + R() * R() * 0.055, w = 0.006 + R() * 0.02, y = low ? 0.238 + R() * 0.03 : 0.45 + R() * 0.55; k.front(x, y, -D / 2 - 0.0035, (q) => { const n = 7, p: V2[] = []; for (let j = 0; j < n; j++) { const a = (j / n) * Math.PI * 2, r = 0.6 + 0.4 * R(); p.push([Math.cos(a) * w * r, Math.sin(a) * h * r + (low ? 0 : -h * 0.3)]); } q.poly(p); }); }
    k.front(0.3, 0.86, -D / 2 - 0.004, (q) => q.mat(P.white).rect(-0.2, -0.09, 0.4, 0.18, 0).mat(P.ink).print(-0.18, 0.075, 0.36, 0.15, 3, 12, 0.004, 0.15));
  },
};

/** Milk crate, 33 cm: rims and an open lattice near by, a box with dark fields further away. */
function crate(k: Kit, x: number, y: number, z: number, yaw: number): void {
  const w = 0.33, h = 0.28; k.move(x, y, z, (q) => {
    if (!q.near) { q.mat(HDPE).box(0, h / 2, 0, w, h, w, 0, 'Y'); if (q.mid) { q.mat(P.dark).slab(0, h - 0.06, h - 0.055, 0, w - 0.02, w - 0.02, 0); for (let i = 0; i < 4; i++) q.at([Math.cos(i * Math.PI / 2), 0, -Math.sin(i * Math.PI / 2), 0, 0, 1, 0, 0, Math.sin(i * Math.PI / 2), 0, Math.cos(i * Math.PI / 2), 0, 0, 0, 0, 1], (f) => { for (const yy of [0.05, 0.13]) for (const xx of [-0.09, 0, 0.09]) f.front(xx, yy + 0.03, -w / 2 - 0.002, (t) => t.rect(-0.032, -0.03, 0.064, 0.06)); }); } return; }
    q.mat(HDPE).slab(0, 0, 0.02, 0, w - 0.02, w - 0.02, 0, '');
    for (let i = 0; i < 4; i++) q.at([Math.cos(i * Math.PI / 2), 0, -Math.sin(i * Math.PI / 2), 0, 0, 1, 0, 0, Math.sin(i * Math.PI / 2), 0, Math.cos(i * Math.PI / 2), 0, 0, 0, 0, 1], (f) => { f.box(0, h - 0.025, -w / 2 + 0.008, w, 0.05, 0.016, 0.004).box(0, 0.02, -w / 2 + 0.008, w, 0.04, 0.016, 0.004).box(-w / 2 + 0.015, h / 2, -w / 2 + 0.008, 0.03, h, 0.016, 0.004); for (const xx of [-0.09, -0.03, 0.03, 0.09]) f.box(xx, h / 2, -w / 2 + 0.008, 0.013, h - 0.08, 0.012, 0); for (const yy of [0.09, 0.15, 0.2]) f.box(0, yy, -w / 2 + 0.008, w - 0.04, 0.012, 0.011, 0); });
  }, yaw);
}
export const milk_crates: PropSpec = { lodDist: [8, 30], maxDist: 140, solid: 0.28, build(k) { crate(k, -0.17, 0, 0.02, 0.06); crate(k, -0.16, 0.282, 0.03, -0.09); crate(k, -0.18, 0.564, 0.02, 0.15); crate(k, 0.21, 0, -0.04, -0.3); if (k.mid) crate(k, 0.2, 0.282, -0.02, -0.12); } };

export const pallets: PropSpec = {
  lodDist: [12, 42], maxDist: 190, solid: 0.5,
  build(k) {
    const one = (q: Kit, s: number) => { for (let i = 0; i < 7; i++) q.mat(P.greyWood).plank(0, 0.128, -0.45 + i * 0.15, 1.2, 0.02, 0.095, s + i); for (const x of [-0.56, 0, 0.56]) q.plank(x, 0.074, 0, 0.045, 0.088, 0.99, s + x); if (q.mid) for (const z of [-0.45, 0, 0.45]) q.plank(0, 0.015, z, 1.2, 0.02, 0.095, s + z); };
    k.move(0, 0, 0, (q) => one(q, 1), 0.03); k.move(0.03, 0.14, 0.02, (q) => one(q, 5), -0.05); k.move(-0.02, 0.28, 0, (q) => one(q, 9), 0.02); if (k.mid) k.move(0.02, 0.42, -0.01, (q) => one(q, 13), 0.1);
  },
};

/** Boxes from the market behind and before the grocers: waxed cardboard, foam, a few cabbage leaves. */
export const produce_boxes: PropSpec = {
  lodDist: [10, 34], maxDist: 170, solid: 0.45,
  build(k) {
    const box = (x: number, y: number, z: number, w: number, h: number, d: number, yaw: number, mat: number, lid: number) => k.move(x, y, z, (q) => { q.mat(mat).slab(0, 0, h, 0, w, d, 0.004); if (!q.mid) return; q.mat(lid).slab(0, h - 0.05, h + 0.004, 0, w + 0.008, d + 0.008, 0.003); if (!q.near) return; q.mat(P.dark); for (const s of [-1, 1]) q.at([s, 0, 0, 0, 0, 1, 0, 0, 0, 0, s, 0, 0, 0, 0, 1], (f) => f.front(0, h * 0.62, -d / 2 - 0.0045, (t) => t.poly([[-0.05, -0.013], [0.05, -0.013], [0.06, 0], [0.05, 0.013], [-0.05, 0.013], [-0.06, 0]]))); q.front(0, h * 0.3, -d / 2 - 0.005, (t) => t.mat(mat === FOAM ? P.blue : P.green).print(-w * 0.36, h * 0.18, w * 0.7, h * 0.34, 2, w * 91, 0, 0.3)); }, yaw);
    box(-0.32, 0, 0.02, 0.5, 0.26, 0.36, 0.05, CARD2, CARD); box(-0.31, 0.262, 0.03, 0.5, 0.26, 0.36, -0.06, CARD, CARD2); box(-0.33, 0.524, 0.02, 0.5, 0.2, 0.36, 0.11, FOAM, FOAM); box(0.26, 0, 0, 0.56, 0.3, 0.38, -0.12, FOAM, FOAM); box(0.27, 0.303, 0.01, 0.56, 0.3, 0.38, -0.03, FOAM, FOAM); if (k.mid) box(-0.05, 0, -0.42, 0.46, 0.2, 0.32, 0.4, CARD2, CARD2);
  },
};
