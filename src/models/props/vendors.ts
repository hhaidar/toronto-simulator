/** Umbrellas and patio furniture; the hot dog cart is in hotdog-cart.ts. */
import { m4, type V3 } from '../../core/geo.ts';
import { Kit, type PropSpec } from './kit.ts';
import { text } from './lettering.ts';
import { P } from './mats.ts';

const TAU = Math.PI * 2;

export interface Parasol { r: number; /** Rim and apex height. */ y0: number; y1: number; n: number; cloth: number[]; frill?: number; /** Radius of the wind vent, 0 = none. */ vent?: number; /** No ribs or hub. */ bare?: boolean }
/** Fabric umbrella about the origin: gores with a little sag, frill, ribs. */
export function parasol(k: Kit, o: Parasol): void {
  const g = k.g, N = o.n, fr = o.frill ?? 0, q = k.pick(3, 2, 1);
  const at = (a: number, t: number): V3 => { const s = Math.cos(((a * N) % 1) * 2 * Math.PI) * 0.5 + 0.5, r = o.r * t * (1 - (1 - s) * (1 - Math.cos(Math.PI / N))); return [Math.cos(a * TAU) * r, o.y1 + (o.y0 - o.y1) * (t ** 1.12) - 0.022 * o.r * Math.sin(t * Math.PI) * (1 - s), Math.sin(a * TAU) * r]; };
  for (let i = 0; i < N; i++) {
    k.mat(o.cloth[i % o.cloth.length]!);
    const am = (i + 0.5) / N, tilt = Math.atan2(o.y1 - o.y0, o.r), n: V3 = [Math.cos(am * TAU) * Math.sin(tilt), Math.cos(tilt), Math.sin(am * TAU) * Math.sin(tilt)], cols = k.near ? 2 : 1, base = g.vertexCount;
    for (let j = 0; j <= q; j++) for (let c = 0; c <= cols; c++) { const t = (o.vent ?? 0) * 0.55 / o.r + (1 - ((o.vent ?? 0) * 0.55) / o.r) * (j / q), a = (i + c / cols) / N; g.v(at(a, t), n, c, t); }
    for (let j = 0; j < q; j++) for (let c = 0; c < cols; c++) { const a = base + j * (cols + 1) + c, b = a + cols + 1; g.tri(a, a + 1, b + 1); g.tri(a, b + 1, b); }
  }
  if (fr && k.mid) { // scalloped frill, loose in the wind
    if (!o.bare) g.beginPart({ kind: 'skirt', pivot: [0, o.y0, 0], when: 1 });
    for (let i = 0; i < N; i++) {
      k.mat(o.cloth[i % o.cloth.length]!); const am = (i + 0.5) / N, m = k.pick(4, 1, 1), b = g.vertexCount, h: V3 = [Math.cos(am * TAU), 0.1, Math.sin(am * TAU)];
      for (let c = 0; c <= m; c++) { const p = at((i + c / m) / N, 1); g.v(p, h, c, 0); g.v([p[0] * 1.004, p[1] - fr * (c % 2 || m === 1 ? 1 : 0.62), p[2] * 1.004], h, c, 1); }
      for (let c = 0; c < m; c++) { const a = b + c * 2; g.tri(a, a + 2, a + 3); g.tri(a, a + 3, a + 1); }
    }
  }
  if (o.vent) { k.mat(o.cloth[0]!); const base = g.vertexCount; g.v([0, o.y1 + 0.1, 0], [0, 1, 0], 0, 0); for (let i = 0; i <= N; i++) { const a = (i / N) * TAU; g.v([Math.cos(a) * o.vent, o.y1 - 0.02, Math.sin(a) * o.vent], [Math.cos(a) * 0.4, 0.9, Math.sin(a) * 0.4], 0, 1); } for (let i = 0; i < N; i++) g.tri(base, base + i + 2, base + i + 1); }
  if (!k.near || o.bare) return;
  k.mat(P.greyWood); for (let i = 0; i < N; i++) { const p = at(i / N, 0.985), m = at(i / N, 0.52); k.tube([[0, o.y1 - 0.05, 0], [p[0], p[1] - 0.012, p[2]]], 0.008, 4); k.tube([[0, o.y0 - 0.28, 0], [m[0], m[1] - 0.02, m[2]]], 0.007, 4); }
  k.cyl([0, o.y0 - 0.32, 0], [0, o.y0 - 0.24, 0], 0.04, 0.04, 10);
}

/** Bistro chair facing -Z. */
export function bistroChair(k: Kit, seat: number): void {
  const r = 0.011; k.mat(P.charcoal);
  if (k.mid) for (const s of [-1, 1]) { k.tube([[s * 0.19, 0, -0.2], [s * 0.17, 0.45, -0.17]], r, 5); k.tube(k.fillet([[s * 0.19, 0, 0.23], [s * 0.17, 0.44, 0.17], [s * 0.165, 0.8, 0.235]], 0.08, 2), r, 5); }
  else { for (const s of [-1, 1]) k.box(s * 0.17, 0.4, 0.2, 0.025, 0.8, 0.025, 0).box(s * 0.17, 0.22, -0.18, 0.025, 0.44, 0.025, 0); }
  if (k.near) { k.tube(k.path(6, (t): V3 => { const a = Math.PI * t; return [0.165 * Math.cos(a), 0.79 + 0.055 * Math.sin(a), 0.235 + 0.035 * Math.sin(a)]; }), r, 5); k.tube([[-0.18, 0.2, -0.186], [0.18, 0.2, -0.186]], 0.006, 4); for (const s of [-1, 1]) k.tube([[s * 0.181, 0.2, -0.186], [s * 0.181, 0.2, 0.2]], 0.006, 4); }
  k.mat(seat); if (k.mid) { k.prism('y', k.rr(0.4, 0.39, 0.09, 2), 0.44, 0.462, { bevel: 0.007 }); for (const y of [0.6, 0.7]) k.at(m4.mul(m4.translate(0, y, 0.172 + (y - 0.44) * 0.18), m4.rotX(0.18)), (q) => q.box(0, 0, 0, 0.34, 0.062, 0.014, 0.005)); } else k.box(0, 0.45, 0, 0.4, 0.025, 0.39, 0).box(0, 0.68, 0.215, 0.34, 0.2, 0.015, 0);
}
export const patio_set: PropSpec = {
  lodDist: [12, 36], maxDist: 150, solid: 0.7,
  build(k) {
    k.mat(P.charcoal).turn(0, 0, [[0.24, 0], [0.24, 0.012], [0.06, 0.035], [0.028, 0.06], [0.026, 0.68], [0.1, 0.705], [0.1, 0.715]], 16);
    k.mat(P.slat).turn(0, 0, [[0.34, 0.715], [0.355, 0.722], [0.355, 0.736], [0.345, 0.744], [0, 0.744]], 26); if (k.near) k.mat(P.charcoal).torus([0, 0.73, 0], [0, 1, 0], 0.356, 0.007, 26, 4);
    for (const [a, d, t] of [[0.25, 0.56, 0.12], [1.9, 0.6, -0.2], [3.45, 0.54, 0.1], [4.95, 0.66, 0.35]] as const) k.move(Math.sin(a) * d, 0, Math.cos(a) * d, (q) => bistroChair(q, P.red), a + t);
    if (!k.near) return;
    k.mat(P.white).turn(0.14, -0.08, [[0.07, 0.746], [0.075, 0.752], [0.03, 0.75], [0.03, 0.757], [0.04, 0.8], [0.043, 0.82], [0.037, 0.82], [0.034, 0.812], [0, 0.812]], 12); k.mat(P.mulch).turn(0.14, -0.08, [[0.036, 0.813], [0, 0.8131]], 10);
    k.mat(P.frost).turn(-0.12, 0.1, [[0.027, 0.746], [0.032, 0.86]], 10); k.mat(P.orange).turn(-0.12, 0.1, [[0.024, 0.75], [0.0275, 0.825], [0, 0.826]], 10); k.move(-0.1, 0.746, -0.14, (q) => q.mat(P.paper).box(0, 0.002, 0, 0.13, 0.004, 0.2, 0), 0.5);
  },
};
export const patio_umbrella: PropSpec = {
  lodDist: [16, 50], maxDist: 240, solid: 0.25,
  build(k) {
    k.mat(P.charcoal).prism('y', k.rr(0.56, 0.56, 0.06, 3), 0, 0.075, { bevel: 0.014 }).cyl([0, 0.07, 0], [0, 0.34, 0], 0.034, 0.034, 10, 'top'); k.mat(P.slat).cyl([0, 0.3, 0], [0, 2.72, 0], 0.024, 0.024, 10, false);
    parasol(k, { r: 1.38, y0: 2.18, y1: 2.66, n: 8, cloth: [P.clothRed], frill: 0.12, vent: 0.3 }); k.mat(P.slat).ball([0, 2.79, 0], [0.028, 0.045, 0.028], 9, 6);
  },
};
export const sandwich_board: PropSpec = {
  lodDist: [12, 36], maxDist: 130, solid: 0.28,
  build(k) {
    const H = 1.02, W = 0.6, tilt = 0.2;
    for (const back of [false, true]) k.move(0, 0, 0, (o) => o.at(m4.mul(m4.translate(0, 0, -0.232), m4.rotX(tilt)), (q) => {
      q.mat(P.slat); for (const s of [-1, 1]) q.plank(s * (W / 2 - 0.022), H / 2, 0, 0.044, H, 0.028, s + 3); q.plank(0, H - 0.024, 0, W - 0.09, 0.048, 0.026, 1).plank(0, 0.15, 0, W - 0.09, 0.048, 0.026, 2);
      q.mat(P.ink).box(0, 0.575, 0.004, W - 0.08, 0.81, 0.012, 0);
      q.front(0, 0.575, -0.0065, (c) => {
        c.mat(P.white); text(c, back ? 'PATIO' : 'COFFEE', 0, 0.255, 0.085, { align: 'c', weight: 0.8, keep: true }); if (!c.near) { c.rect(-0.12, -0.12, 0.2, 0.18); return; }
        c.stroke([[-0.2, 0.225], [-0.05, 0.232], [0.08, 0.222], [0.2, 0.23]], 0.006);
        if (back) { c.mat(P.yellow).ring(0, 0.05, 0.07, 0.08, 0, 18); for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU; c.stroke([[Math.cos(a) * 0.1, 0.05 + Math.sin(a) * 0.1], [Math.cos(a) * 0.135, 0.05 + Math.sin(a) * 0.135]], 0.008); } c.mat(P.white); text(c, 'IS OPEN', 0, -0.2, 0.07, { align: 'c', weight: 0.8 }); }
        else { c.stroke([[-0.12, 0.1], [-0.105, -0.06], [-0.06, -0.09], [0.04, -0.09], [0.085, -0.06], [0.1, 0.1]], 0.009, 0, true).stroke([[0.095, 0.075], [0.15, 0.07], [0.155, 0], [0.09, -0.02]], 0.009); for (const x of [-0.06, -0.01, 0.04]) c.stroke([[x, 0.125], [x + 0.012, 0.145], [x - 0.008, 0.165], [x + 0.006, 0.19]], 0.007); c.mat(P.yellow); text(c, 'FRESH BAKED', 0, -0.19, 0.05, { align: 'c', weight: 0.8 }); c.mat(P.white); text(c, 'BAGELS $3', 0, -0.275, 0.05, { align: 'c', weight: 0.8 }); }
      });
    }), back ? Math.PI : 0);
    if (k.near) for (const s of [-1, 1]) k.mat(P.castIron).box(s * 0.27, H - 0.03, 0, 0.03, 0.02, 0.07, 0.003).tube([[s * 0.27, 0.42, -0.14], [s * 0.27, 0.39, 0], [s * 0.27, 0.42, 0.14]], 0.003, 4);
  },
};
