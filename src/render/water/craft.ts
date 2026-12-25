/** Aircraft, boats and rides, built from a few dozen faces each. Nose and bow point to +X, wheels and waterline are at y = 0. */
import { M, paint, Shell, type Skin } from './shell.ts';

type V3 = [number, number, number];
const WHITE = paint(0.68, 0.68, 0.67, M.Gloss), NAVY = paint(0.012, 0.022, 0.06, M.Gloss), GREY = paint(0.3, 0.31, 0.32, M.Gloss), DARK = paint(0.03, 0.03, 0.032), GLASS = paint(0.02, 0.018, 0.012, M.Pane);

/** Wing, fin or tailplane: leading and trailing edge at the root and at the tip, `t` = half its thickness as a vector. */
function wing(s: Shell, r0: V3, r1: V3, t0: V3, t1: V3, t: V3, k: Skin): void {
  const mid = (a: V3, b: V3, q: number, f: number): V3 => [a[0] + (b[0] - a[0]) * 0.32 + t[0] * q * f, a[1] + (b[1] - a[1]) * 0.32 + t[1] * q * f, a[2] + (b[2] - a[2]) * 0.32 + t[2] * q * f];
  for (const q of [1, -1]) { const a = mid(r0, r1, q, 1), b = mid(t0, t1, q, 0.5); s.quad(r0, t0, b, a, k); s.quad(a, b, t1, r1, k); } s.quad(t0, mid(t0, t1, 1, 0.5), t1, mid(t0, t1, -1, 0.5), k);
}
const wheel_ = (s: Shell, x: number, y: number, z: number, top: number, r: number) => { s.bar([x, top, z], [x, y + r, z], 0.09, GREY); for (const q of [-0.22, 0.22]) s.bar([x, y + r, z + q - 0.12], [x, y + r, z + q + 0.12], r, DARK, 10); };

/** De Havilland Dash 8-400, the airliner of the island airport: 32.8 m long, 28.4 m across, high wing, T-tail. */
export function dash8(gear = true, spinning = false): Shell {
  const s = new Shell(), hull = paint(0.68, 0.68, 0.67, M.Cabin), Y = 3;
  s.body([[16.4, 0.06, 2.55], [16.0, 0.42, 2.58], [15.1, 0.86, 2.7], [13.6, 1.2, 2.88], [12.2, 1.33, Y], [10.5, 1.35, Y], [-8, 1.35, Y], [-11, 1.12, 3.2], [-13.6, 0.72, 3.62], [-15.6, 0.34, 4.02], [-16.4, 0.1, 4.2]], 18, (i) => (i < 4 ? WHITE : i < 7 ? hull : NAVY));
  for (const q of [-1, 1]) s.quad([14.35, 3.42, 0.02 * q], [13.55, 3.98, 0.02 * q], [13.45, 3.62, 0.86 * q], [14.2, 3.2, 0.7 * q], GLASS); // cockpit
  s.box(0.6, 0, 4.0, 5.2, 1.9, 0.5, WHITE);
  for (const q of [-1, 1]) {
    wing(s, [2.2, 4.42, 0], [-0.9, 4.36, 0], [2.0, 4.44, 5 * q], [-0.9, 4.38, 5 * q], [0, 0.24, 0], WHITE); wing(s, [2.0, 4.44, 5 * q], [-0.9, 4.38, 5 * q], [1.25, 4.72, 14.2 * q], [-0.25, 4.7, 14.2 * q], [0, 0.2, 0], WHITE);
    s.at(0, 0, 4.4 * q).body([[5.0, 0.24, 4.05], [4.5, 0.58, 4.0], [3.2, 0.74, 3.9], [-1.5, 0.7, 3.9], [-4.2, 0.22, 4.15]], 12, NAVY); s.body([[5.75, 0.02, 4.05], [5.4, 0.2, 4.05], [5.0, 0.24, 4.05]], 10, GREY); s.at(0, 0, 0);
    if (spinning) { const k: Skin = [M.Blur, 0, 0, 0], z = 4.4 * q, R = 2.05; const i = s.v.length / 12; for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) s.v.push(5.3, 4.05 + b * R, z + a * R, 1, 0, 0, a, b, k[0], 0, 0, 0); s.idx.push(i, i + 1, i + 2, i, i + 2, i + 3); }
    else for (let i = 0; i < 6; i++) { const a = (i * Math.PI) / 3 + 0.2, c = Math.cos(a), n = Math.sin(a); s.bar([5.3, 4.05, 4.4 * q], [5.3, 4.05 + c * 2.05, 4.4 * q + n * 2.05], 0.085, DARK, 4); }
    wing(s, [-14.6, 8.22, 0], [-16.6, 8.2, 0], [-15.4, 8.26, 4.6 * q], [-16.7, 8.24, 4.6 * q], [0, 0.11, 0], WHITE); if (gear) wheel_(s, -0.6, 0, 4.4 * q, 3.4, 0.5);
  }
  wing(s, [-9.6, 4.2, 0], [-15.6, 4.3, 0], [-14.0, 8.25, 0], [-16.7, 8.25, 0], [0, 0, 0.2], NAVY); if (gear) wheel_(s, 12.6, 0, 0, 1.9, 0.34); return s;
}

export function lightPlane(): Shell {
  const s = new Shell(), stripe = paint(0.35, 0.05, 0.035, M.Gloss); s.body([[2.4, 0.12, 1.25], [2.2, 0.42, 1.25], [1.1, 0.55, 1.3], [0.2, 0.66, 1.5], [-1.2, 0.6, 1.5], [-3, 0.28, 1.5], [-5.4, 0.08, 1.65]], 10, (i) => (i === 0 ? stripe : WHITE)); s.quad([1.1, 1.72, -0.42], [0.35, 2.12, -0.4], [0.35, 2.12, 0.4], [1.1, 1.72, 0.42], GLASS);
  for (const q of [-1, 1]) { s.quad([0.3, 1.62, 0.62 * q], [-1.2, 1.62, 0.6 * q], [-1.2, 2.05, 0.44 * q], [0.3, 2.08, 0.44 * q], GLASS); wing(s, [0.65, 2.2, 0], [-0.95, 2.16, 0], [0.55, 2.35, 5.4 * q], [-0.55, 2.33, 5.4 * q], [0, 0.11, 0], WHITE); s.bar([-0.1, 1.05, 0.5 * q], [-0.05, 2.22, 2.7 * q], 0.04, WHITE); wing(s, [-4.5, 1.7, 0], [-5.4, 1.7, 0], [-4.8, 1.72, 1.7 * q], [-5.4, 1.72, 1.7 * q], [0, 0.05, 0], WHITE); wheel_(s, -0.5, 0, 1.05 * q, 0.9, 0.2); }
  wing(s, [-4.0, 1.7, 0], [-5.4, 1.7, 0], [-5.0, 3.0, 0], [-5.7, 3.0, 0], [0, 0, 0.06], stripe); wheel_(s, 1.7, 0, 0, 0.9, 0.18); s.bar([2.45, 0.3, 0.1], [2.45, 2.2, -0.1], 0.05, DARK); return s;
}

/** Painted in the boat's own colour, see works.wgsl. */
const OWN = paint(-1, 0, 0, M.Gloss);
/** Stations along a hull: x, half width and height of the deck, half width at the waterline. `low`: its paint near the water. */
export function hull(s: Shell, st: [number, number, number, number][], side: Skin, deck: Skin, low: Skin = OWN): void {
  for (let i = 1; i < st.length; i++) { const [x0, w0, h0, b0] = st[i - 1]!, [x1, w1, h1, b1] = st[i]!; for (const q of [-1, 1]) { const f = 0.42, m0: V3 = [x0, -0.15 + (h0 + 0.15) * f, (b0 + (w0 - b0) * f) * q], m1: V3 = [x1, -0.15 + (h1 + 0.15) * f, (b1 + (w1 - b1) * f) * q]; s.quad([x0, -0.15, b0 * q], [x1, -0.15, b1 * q], m1, m0, low); s.quad(m0, m1, [x1, h1, w1 * q], [x0, h0, w0 * q], side); } s.quad([x0, h0 - 0.05, -w0], [x1, h1 - 0.05, -w1], [x1, h1 - 0.05, w1], [x0, h0 - 0.05, w0], deck); }
  const [x, w, h, b] = st[0]!; s.quad([x, -0.15, -b], [x, -0.15, b], [x, h, w], [x, h, -w], side);
}
export function sailBoat(): Shell {
  const s = new Shell(), mast = paint(0.55, 0.56, 0.57, M.Gloss), cover = paint(0.02, 0.06, 0.2); hull(s, [[-4.1, 0.95, 0.95, 0.7], [-2, 1.3, 0.9, 1.05], [0.5, 1.35, 0.95, 1.1], [2.8, 0.85, 1.05, 0.6], [4.4, 0.04, 1.22, 0.02]], WHITE, paint(0.46, 0.43, 0.37));
  s.block([-0.9, -0.72, 2.3, -0.5, 2.3, 0.5, -0.9, 0.72], 0.85, 1.42, () => paint(0, 0, 0, M.Pane), WHITE); s.bar([0.9, 0.9, 0], [0.9, 12.2, 0], 0.065, mast, 6); s.bar([0.9, 6.6, -0.85], [0.9, 6.6, 0.85], 0.03, mast); s.bar([0.8, 2.25, 0], [-3.1, 2.15, 0], 0.15, cover, 6); s.bar([4.3, 1.2, 0], [0.95, 11.6, 0], 0.045, WHITE); return s;
}
export function motorBoat(): Shell {
  const s = new Shell(); hull(s, [[-3.9, 1.2, 0.95, 1.0], [-1, 1.35, 1.0, 1.15], [1.6, 1.15, 1.15, 0.75], [4.1, 0.05, 1.4, 0.02]], WHITE, paint(0.42, 0.36, 0.28)); s.block([-1.4, -0.95, 1.3, -0.72, 1.3, 0.72, -1.4, 0.95], 0.95, 1.6, () => WHITE, WHITE); s.block([-1.2, -0.85, 0.9, -0.62, 0.9, 0.62, -1.2, 0.85], 1.6, 2.25, () => paint(0, 0, 0, M.Pane), WHITE); s.box(-3.7, 0, 0.5, 0.5, 0.5, 1.0, DARK); return s;
}

/** The same two seen from a few hundred metres: a hull, and a mast or a cabin. */
export function sailBoatFar(): Shell { const s = new Shell(); hull(s, [[-4.1, 0.95, 0.95, 0.8], [0.5, 1.35, 0.95, 1.1], [4.4, 0.04, 1.22, 0.02]], WHITE, paint(0.4, 0.38, 0.34)); s.bar([0.9, 0.9, 0], [0.9, 12.2, 0], 0.08, paint(0.55, 0.56, 0.57, M.Gloss), 3); return s; }
export function motorBoatFar(): Shell { const s = new Shell(); hull(s, [[-3.9, 1.2, 0.95, 1.0], [1.6, 1.15, 1.15, 0.75], [4.1, 0.05, 1.4, 0.02]], WHITE, paint(0.42, 0.36, 0.28)); s.block([-1.4, -0.9, 1.2, -0.7, 1.2, 0.7, -1.4, 0.9], 0.95, 2.3, () => paint(0.25, 0.26, 0.27), WHITE); return s; }

/** Three blades that turn about +X. */
export function rotor(r: number): Shell {
  const s = new Shell(), w = paint(0.66, 0.67, 0.67); s.body([[-1.4, 0.05, 0], [-1.0, 0.7, 0], [0, 1.05, 0], [0.9, 1.05, 0]], 14, w);
  for (let i = 0; i < 3; i++) { const a = (i * 2 * Math.PI) / 3, c = Math.cos(a), n = Math.sin(a), at = (d: number, off: number, x: number): V3 => [x, c * d - n * off, n * d + c * off]; wing(s, at(0.8, 0.7, -0.25), at(0.8, -0.7, 0.25), at(r * 0.28, 1.0, -0.35), at(r * 0.28, -1.0, 0.35), [0.22, 0, 0], w); wing(s, at(r * 0.28, 1.0, -0.35), at(r * 0.28, -1.0, 0.35), at(r, 0.3, -0.05), at(r, -0.25, 0.05), [0.16, 0, 0], w); }
  return s;
}
/** A big wheel in the XY plane, turning about Z. */
export function wheel(r: number, cars: number): Shell {
  const s = new Shell(), frame = paint(0.6, 0.6, 0.58), hue: Skin[] = [paint(0.5, 0.04, 0.03, M.Gloss), paint(0.6, 0.36, 0.02, M.Gloss), paint(0.03, 0.16, 0.42, M.Gloss), paint(0.04, 0.3, 0.1, M.Gloss)], bulbs: Skin[] = [paint(9, 3.2, 1.2, M.Pane), paint(8, 6, 3.4, M.Pane)];
  for (const z of [-1, 1]) for (let i = 0; i < cars * 2; i++) { const a = (i * Math.PI) / cars, b = ((i + 1) * Math.PI) / cars, p = (t: number, d: number): V3 => [Math.cos(t) * d, Math.sin(t) * d, z]; s.bar(p(a, r), p(b, r), 0.09, frame); if (i % 2 === 0) s.bar(p(a, 0.4), p(a, r), 0.06, frame); s.at(Math.cos(a) * r, Math.sin(a) * r, z * 1.12).box(0, 0, -0.13, 0.26, 0.12, 0.26, bulbs[i & 1]!).at(0, 0, 0); }
  for (let i = 0; i < cars; i++) { const a = (i * 2 * Math.PI) / cars; s.at(Math.cos(a) * r, Math.sin(a) * r, 0).box(0, 0, -0.75, 1.3, 1.5, 1.1, hue[i % 4]!).at(0, 0, 0); } s.bar([0, 0, -1.7], [0, 0, 1.7], 0.35, frame, 8); return s;
}
