/**
 * Clay: a small kit for sculptures. A figure is written down as soft volumes (balls, limbs, plates) that melt into each other;
 * `mesh` finds its skin, `seen` drops what nobody can look at, `reduce` brings it down to a handful of triangles.
 * Every volume answers with its distance to a point (negative inside), true enough close to the skin.
 */
import { MeshoptSimplifier } from 'meshoptimizer';

export type P3 = [number, number, number];
const { hypot, min, max, abs, sqrt, sin, cos, exp, floor, sign } = Math;
export const add = (a: P3, b: P3, k = 1): P3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
export const sub = (a: P3, b: P3): P3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const dot = (a: P3, b: P3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: P3, b: P3): P3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const unit = (a: P3): P3 => { const l = hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
export const mix = (a: P3, b: P3, t: number): P3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

/** Soft volume with a ball around it. */
export abstract class Clay {
  constructor(readonly c: P3, readonly r: number) {}
  abstract d(x: number, y: number, z: number): number;
  /** The same for a ball of radius R around c: what cannot be felt there is left out. */ near(_c: P3, _R: number): Clay { return this; }
  /** Nearest this can come to anything in that ball. */ floor(c: P3, R: number): number { return hypot(c[0] - this.c[0], c[1] - this.c[1], c[2] - this.c[2]) - this.r - R; }
}
class Prim extends Clay { constructor(c: P3, r: number, private readonly f: (x: number, y: number, z: number) => number) { super(c, r); } d(x: number, y: number, z: number): number { return this.f(x, y, z); } }
const around = (l: readonly Clay[]): [P3, number] => {
  const lo: P3 = [1e9, 1e9, 1e9], hi: P3 = [-1e9, -1e9, -1e9]; for (const q of l) for (let i = 0; i < 3; i++) { lo[i] = min(lo[i]!, q.c[i]! - q.r); hi[i] = max(hi[i]!, q.c[i]! + q.r); }
  const c = mix(lo, hi, 0.5); return [c, max(...l.map((q) => hypot(...sub(q.c, c)) + q.r))];
};
const smin = (a: number, b: number, k: number): number => { const h = k - abs(a - b); return h > 0 ? min(a, b) - (h * h) / (4 * k) : min(a, b); };

/** Which way something looks: x to the viewer's right, y up, z towards the viewer. */
export interface Axes { x: P3; y: P3; z: P3 }
/** yaw > 0 turns the face to the viewer's right, pitch > 0 lifts it, roll > 0 leans its top to the viewer's right. */
export function turn(yaw = 0, pitch = 0, roll = 0): Axes {
  const z: P3 = [sin(yaw) * cos(pitch), sin(pitch), cos(yaw) * cos(pitch)], x0: P3 = [cos(yaw), 0, -sin(yaw)], y0 = cross(z, x0), c = cos(roll), s = sin(roll);
  return { x: add([x0[0] * c, x0[1] * c, x0[2] * c], y0, -s), y: add([y0[0] * c, y0[1] * c, y0[2] * c], x0, s), z };
}
/** Axes from the way up (exact) and the way to the front (roughly). */
export function aim(up: P3, front: P3): Axes { const y = unit(up), x = unit(cross(y, front)); return { x, y, z: cross(x, y) }; }
const UP = turn();

export const ball = (c: P3, r: number): Clay => new Prim(c, r, (x, y, z) => hypot(x - c[0], y - c[1], z - c[2]) - r);
export function egg(c: P3, r: P3, a: Axes = UP): Clay {
  const { x: X, y: Y, z: Z } = a, m = min(...r); return new Prim(c, max(...r), (px, py, pz) => {
    const x = px - c[0], y = py - c[1], z = pz - c[2], u = x * X[0] + y * X[1] + z * X[2], v = x * Y[0] + y * Y[1] + z * Y[2], w = x * Z[0] + y * Z[1] + z * Z[2], k0 = hypot(u / r[0], v / r[1], w / r[2]), k1 = hypot(u / (r[0] * r[0]), v / (r[1] * r[1]), w / (r[2] * r[2]));
    return k1 < 1e-9 ? -m : (k0 * (k0 - 1)) / k1;
  });
}
/** Round limb from a to b, thick at both ends as given. */
export function limb(a: P3, b: P3, ra: number, rb = ra): Clay {
  const u = sub(b, a), l2 = dot(u, u) || 1e-9, c = mix(a, b, 0.5); return new Prim(c, sqrt(l2) / 2 + max(ra, rb), (x, y, z) => { const px = x - a[0], py = y - a[1], pz = z - a[2], t = max(0, min(1, (px * u[0] + py * u[1] + pz * u[2]) / l2)); return hypot(px - u[0] * t, py - u[1] * t, pz - u[2] * t) - (ra + (rb - ra) * t); });
}
/** Smooth curve through points, resampled; every point may have a radius as fourth number. */
export function curve(pts: readonly (readonly number[])[], per = 4): number[][] {
  const at = (i: number) => pts[max(0, min(pts.length - 1, i))]!, out: number[][] = [];
  for (let i = 0; i < pts.length - 1; i++) for (let j = 0; j < per; j++) { const t = j / per, [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)]; out.push(b.map((v, k) => 0.5 * (2 * v + (c[k]! - a[k]!) * t + (2 * a[k]! - 5 * v + 4 * c[k]! - d[k]!) * t * t + (3 * v - a[k]! - 3 * c[k]! + d[k]!) * t ** 3))); }
  out.push([...at(pts.length - 1)]); return out;
}
/** A rope along a smooth curve: points [x, y, z, radius]. `flat` < 1 presses it down along the way `n`. */
export function rope(pts: readonly (readonly number[])[], per = 4, r?: number): Clay {
  const q = curve(pts, per), n = q.length - 1, R = q.map((p) => r ?? p[3]!), [c, rad] = around(q.map((p, i) => new Prim([p[0]!, p[1]!, p[2]!], R[i]!, () => 0)));
  const A = new Float64Array(n * 8); for (let i = 0; i < n; i++) { const a = q[i]!, b = q[i + 1]!, ux = b[0]! - a[0]!, uy = b[1]! - a[1]!, uz = b[2]! - a[2]!; A.set([a[0]!, a[1]!, a[2]!, ux, uy, uz, 1 / (ux * ux + uy * uy + uz * uz || 1e-9), 0], i * 8); }
  return new Prim(c, rad, (x, y, z) => { let m = 1e9; for (let i = 0; i < n; i++) { const o = i * 8, px = x - A[o]!, py = y - A[o + 1]!, pz = z - A[o + 2]!, t = max(0, min(1, (px * A[o + 3]! + py * A[o + 4]! + pz * A[o + 5]!) * A[o + 6]!)), e = hypot(px - A[o + 3]! * t, py - A[o + 4]! * t, pz - A[o + 5]! * t) - (R[i]! + (R[i + 1]! - R[i]!) * t); if (e < m) m = e; } return m; });
}
/** Box with rounded edges, h = half its size. */
export function tile(c: P3, h: P3, round: number, a: Axes = UP): Clay {
  const { x: X, y: Y, z: Z } = a, [hx, hy, hz] = [h[0] - round, h[1] - round, h[2] - round]; return new Prim(c, hypot(...h), (px, py, pz) => {
    const x = px - c[0], y = py - c[1], z = pz - c[2], u = abs(x * X[0] + y * X[1] + z * X[2]) - hx, v = abs(x * Y[0] + y * Y[1] + z * Y[2]) - hy, w = abs(x * Z[0] + y * Z[1] + z * Z[2]) - hz;
    return hypot(max(u, 0), max(v, 0), max(w, 0)) + min(max(u, v, w), 0) - round;
  });
}
/** Straight rod with flat ends; rb = radius at the end b. */
export function rod(a: P3, b: P3, ra: number, rb = ra, round = 0.02): Clay {
  const L = hypot(...sub(b, a)), u = unit(sub(b, a)), c = mix(a, b, 0.5); return new Prim(c, hypot(L / 2, max(ra, rb)), (x, y, z) => { const px = x - a[0], py = y - a[1], pz = z - a[2], t = px * u[0] + py * u[1] + pz * u[2], q = hypot(px - u[0] * t, py - u[1] * t, pz - u[2] * t) - (ra + (rb - ra) * max(0, min(1, t / L))) + round, w = abs(t - L / 2) - L / 2 + round; return hypot(max(q, 0), max(w, 0)) + min(max(q, w), 0) - round; });
}
export function ring(c: P3, axis: P3, R: number, r: number): Clay { const u = unit(axis); return new Prim(c, R + r, (x, y, z) => { const px = x - c[0], py = y - c[1], pz = z - c[2], t = px * u[0] + py * u[1] + pz * u[2]; return hypot(sqrt(max(0, px * px + py * py + pz * pz - t * t)) - R, t) - r; }); }
/** Cloth or card: a flat piece with corners in order, t = half its thickness. */
export function flap(t: number, ...p: P3[]): Clay {
  const tris: [P3, P3, P3][] = []; for (let i = 1; i < p.length - 1; i++) tris.push([p[0]!, p[i]!, p[i + 1]!]); const [c, r] = around(p.map((q) => new Prim(q, t, () => 0)));
  const T = tris.map(([a, b, e]) => { const ba = sub(b, a), cb = sub(e, b), ac = sub(a, e), n = cross(ba, ac); return { a, b, e, ba, cb, ac, n, nn: dot(n, n) || 1e-12, s: [cross(ba, n), cross(cb, n), cross(ac, n)] as [P3, P3, P3] }; });
  const edge = (px: number, py: number, pz: number, u: P3) => { const t0 = max(0, min(1, (px * u[0] + py * u[1] + pz * u[2]) / (dot(u, u) || 1e-12))), x = u[0] * t0 - px, y = u[1] * t0 - py, z = u[2] * t0 - pz; return x * x + y * y + z * z; };
  return new Prim(c, r, (x, y, z) => { let m = 1e9; for (const q of T) {
    const ax = x - q.a[0], ay = y - q.a[1], az = z - q.a[2], bx = x - q.b[0], by = y - q.b[1], bz = z - q.b[2], ex = x - q.e[0], ey = y - q.e[1], ez = z - q.e[2];
    const out = sign(q.s[0][0] * ax + q.s[0][1] * ay + q.s[0][2] * az) + sign(q.s[1][0] * bx + q.s[1][1] * by + q.s[1][2] * bz) + sign(q.s[2][0] * ex + q.s[2][1] * ey + q.s[2][2] * ez) < 2;
    const e = out ? min(edge(ax, ay, az, q.ba), edge(bx, by, bz, q.cb), edge(ex, ey, ez, q.ac)) : (q.n[0] * ax + q.n[1] * ay + q.n[2] * az) ** 2 / q.nn; if (e < m) m = e; } return sqrt(m) - t; });
}
/** Anything else: a distance function of your own inside the ball (c, r). */
export const shape = (c: P3, r: number, d: (x: number, y: number, z: number) => number): Clay => new Prim(c, r, d);

class Join extends Clay {
  constructor(readonly k: number, readonly l: readonly Clay[]) { const [c, r] = around(l); super(c, r + k / 4); }
  d(x: number, y: number, z: number): number { const { k, l } = this; let m = 1e9; for (let i = 0; i < l.length; i++) { const q = l[i]!; if (hypot(x - q.c[0], y - q.c[1], z - q.c[2]) - q.r > m + k) continue; const e = q.d(x, y, z); m = k > 0 ? smin(m, e, k) : min(m, e); } return m; }
  override near(c: P3, R: number): Clay {
    let u = 1e9; for (const q of this.l) if (q.floor(c, R) < u) u = min(u, q.d(...c) + R * 1.4); const l = this.l.filter((q) => q.floor(c, R) < u + this.k).map((q) => q.near(c, R)); return l.length === 1 ? l[0]! : new Join(this.k, l);
  }
}
/** Volumes that melt into each other over about k metres; 0 keeps the seam sharp. */
export const join = (k: number, ...l: (Clay | Clay[])[]): Clay => { const f = l.flat(); return f.length === 1 ? f[0]! : new Join(k, f); };
class Cut extends Clay {
  constructor(readonly k: number, readonly a: Clay, readonly l: readonly Clay[]) { super(a.c, a.r); }
  d(x: number, y: number, z: number): number { let m = this.a.d(x, y, z); for (const q of this.l) if (hypot(x - q.c[0], y - q.c[1], z - q.c[2]) - q.r < this.k - m) m = -smin(-m, q.d(x, y, z), this.k); return m; }
  override near(c: P3, R: number): Clay { const l = this.l.filter((q) => q.floor(c, R) < this.k + 2 * R); return l.length ? new Cut(this.k, this.a.near(c, R), l.map((q) => q.near(c, R))) : this.a.near(c, R); }
}
/** a without what the tools take away, edges softened over k. */
export const cut = (a: Clay, k: number, ...l: Clay[]): Clay => new Cut(k, a, l);
/** A line drawn into the skin (depth > 0) or raised from it (depth < 0), w wide on either side. */
export interface Line { p: readonly (readonly number[])[]; w: number; depth: number }
class Drawn extends Clay {
  constructor(readonly a: Clay, readonly l: readonly { r: Clay; w: number; h: number }[]) { super(a.c, a.r + max(0, ...l.map((q) => -q.h))); }
  d(x: number, y: number, z: number): number { let m = this.a.d(x, y, z); if (m > 0.4) return m; for (const q of this.l) { if (hypot(x - q.r.c[0], y - q.r.c[1], z - q.r.c[2]) - q.r.r > 2.3 * q.w) continue; const e = max(0, q.r.d(x, y, z)) / q.w; if (e < 2.3) m += q.h * exp(-e * e); } return m; }
  override near(c: P3, R: number): Clay { const l = this.l.filter((q) => q.r.floor(c, R) < 2.3 * q.w), a = this.a.near(c, R); return l.length ? new Drawn(a, l) : a; }
}
export const draw = (a: Clay, ...l: Line[]): Clay => new Drawn(a, l.map((q) => ({ r: rope(q.p, 4, 0.001), w: q.w, h: q.depth })));
class Folded extends Clay {
  constructor(readonly a: Clay, readonly f: (x: number, y: number, z: number) => number, readonly amp: number) { super(a.c, a.r + amp); }
  d(x: number, y: number, z: number): number { const m = this.a.d(x, y, z); return m > 0.5 || m < -0.5 ? m : m - this.f(x, y, z); }
  override near(c: P3, R: number): Clay { return new Folded(this.a.near(c, R), this.f, this.amp); }
}
/** Skin moved outwards by f metres (up to amp): folds, strands of hair, unevenness. */
export const fold = (a: Clay, amp: number, f: (x: number, y: number, z: number) => number): Clay => new Folded(a, f, amp);
class Placed extends Clay {
  constructor(readonly a: Clay, readonly o: P3, readonly m: Axes, readonly s: number) { super(add(o, add(add([m.x[0] * a.c[0], m.x[1] * a.c[0], m.x[2] * a.c[0]], m.y, a.c[1]), m.z, a.c[2]), s), a.r * s); }
  private at(x: number, y: number, z: number): P3 { const { o, m, s } = this, u = (x - o[0]) / s, v = (y - o[1]) / s, w = (z - o[2]) / s; return [u * m.x[0] + v * m.x[1] + w * m.x[2], u * m.y[0] + v * m.y[1] + w * m.y[2], u * m.z[0] + v * m.z[1] + w * m.z[2]]; }
  d(x: number, y: number, z: number): number { return this.a.d(...this.at(x, y, z)) * this.s; }
  override near(c: P3, R: number): Clay { return new Placed(this.a.near(this.at(...c), R / this.s), this.o, this.m, this.s); }
}
/** Something modelled around its own origin, set down at o, turned and enlarged. */
export const place = (a: Clay, o: P3, m: Axes = UP, s = 1): Clay => new Placed(a, o, m, s);
export const out = (o: P3, m: Axes, s: number, p: readonly number[]): P3 => add(add(add(o, m.x, p[0]! * s), m.y, p[1]! * s), m.z, p[2]! * s);
/** First point of the skin from p along the way v. */
export function onto(a: Clay, p: P3, v: P3): P3 { const u = unit(v); let t = 0; for (let i = 0; i < 80; i++) { const q = add(p, u, t), e = a.d(...q); if (e < 1e-3 || t > 6) return q; t += e * 0.8; } return add(p, u, t); }

/** Smooth noise, -1 to 1. */
export function noise(x: number, y: number, z: number, seed = 0): number {
  const i = floor(x), j = floor(y), k = floor(z), h = (a: number, b: number, c: number) => { let n = Math.imul(a, 374761393) ^ Math.imul(b, 668265263) ^ Math.imul(c, 1274126177) ^ Math.imul(seed, 951274213); n = Math.imul(n ^ (n >>> 13), 1103515245); return ((n ^ (n >>> 16)) >>> 0) / 2147483648 - 1; };
  const s = (t: number) => t * t * (3 - 2 * t), u = s(x - i), v = s(y - j), w = s(z - k), l = (a: number, b: number, t: number) => a + (b - a) * t;
  return l(l(l(h(i, j, k), h(i + 1, j, k), u), l(h(i, j + 1, k), h(i + 1, j + 1, k), u), v), l(l(h(i, j, k + 1), h(i + 1, j, k + 1), u), l(h(i, j + 1, k + 1), h(i + 1, j + 1, k + 1), u), v), w);
}
/** Round puffs with a sharp valley at every whole number: 0 in the valley, 1 on the back. */
export const puff = (q: number): number => sqrt(abs(sin(q * Math.PI)));

// ---------------------------------------------------------------- from volume to triangles

export interface Skin { pos: Float32Array; nrm: Float32Array; idx: Uint32Array }
/** The skin of a volume in a net with the given mesh width; `keep` says which places matter at all. */
export function mesh(a: Clay, h: number, keep: (x: number, y: number, z: number) => boolean = () => true): Skin {
  const N = 8, B = N * h, R = (sqrt(3) * B) / 2, o = add(a.c, [1, 1, 1], -a.r - 2 * h), nb = Math.ceil((2 * a.r + 4 * h) / B), cell = new Map<number, number>(), P: number[] = [], edges: number[] = [], S = 4096, key = (i: number, j: number, k: number) => i + j * S + k * S * S, V = new Float64Array((N + 1) ** 3), at = (i: number, j: number, k: number) => i + (N + 1) * (j + (N + 1) * k);
  for (let bk = 0; bk < nb; bk++) for (let bj = 0; bj < nb; bj++) for (let bi = 0; bi < nb; bi++) {
    const x0 = o[0] + bi * B, y0 = o[1] + bj * B, z0 = o[2] + bk * B, c: P3 = [x0 + B / 2, y0 + B / 2, z0 + B / 2]; if (a.floor(c, R) > 0 || !keep(...c)) continue; if (abs(a.d(...c)) > R * 1.35 + 0.06) continue;
    const q = a.near(c, R * 1.05); let neg = 0; for (let k = 0; k <= N; k++) for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) { const v = q.d(x0 + i * h, y0 + j * h, z0 + k * h); V[at(i, j, k)] = v; if (v < 0) neg++; } if (!neg || neg === V.length) continue;
    for (let k = 0; k < N; k++) for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const I = bi * N + i, J = bj * N + j, K = bk * N + k, v0 = V[at(i, j, k)]!; let sx = 0, sy = 0, sz = 0, n = 0;
      const e = (i0: number, j0: number, k0: number, i1: number, j1: number, k1: number) => { const u = V[at(i + i0, j + j0, k + k0)]!, w = V[at(i + i1, j + j1, k + k1)]!; if (u < 0 === w < 0) return; const t = u / (u - w); sx += i0 + (i1 - i0) * t; sy += j0 + (j1 - j0) * t; sz += k0 + (k1 - k0) * t; n++; };
      for (let u = 0; u < 2; u++) for (let v = 0; v < 2; v++) { e(0, u, v, 1, u, v); e(u, 0, v, u, 1, v); e(u, v, 0, u, v, 1); }
      if (n) { cell.set(key(I, J, K), P.length / 3); P.push(x0 + (i + sx / n) * h, y0 + (j + sy / n) * h, z0 + (k + sz / n) * h); }
      for (let ax = 0; ax < 3; ax++) { const w = V[at(i + (ax === 0 ? 1 : 0), j + (ax === 1 ? 1 : 0), k + (ax === 2 ? 1 : 0))]!; if (v0 < 0 !== w < 0) edges.push(ax, I, J, K, v0 < 0 ? 1 : 0); }
    }
  }
  const T: number[] = []; for (let q = 0; q < edges.length; q += 5) {
    const [ax, i, j, k, inn] = [edges[q]!, edges[q + 1]!, edges[q + 2]!, edges[q + 3]!, edges[q + 4]!], g = (u: number, v: number) => cell.get(ax === 0 ? key(i, j - u, k - v) : ax === 1 ? key(i - v, j, k - u) : key(i - u, j - v, k)), a0 = g(0, 0), b0 = g(1, 0), c0 = g(1, 1), d0 = g(0, 1);
    if (a0 === undefined || b0 === undefined || c0 === undefined || d0 === undefined) continue; if (inn) T.push(a0, b0, c0, a0, c0, d0); else T.push(a0, c0, b0, a0, d0, c0);
  }
  // onto the skin itself, with its own normals; the pruned volumes of the blocks are gone, so prune once more by place
  const n = P.length / 3, pos = new Float32Array(P), nrm = new Float32Array(n * 3), G = 0.5, cache = new Map<number, Clay>(), e = h * 0.7;
  for (let i = 0; i < n; i++) {
    let x = pos[i * 3]!, y = pos[i * 3 + 1]!, z = pos[i * 3 + 2]!; const gi = floor(x / G), gj = floor(y / G), gk = floor(z / G), gKey = gi + 500 + (gj + 500) * 1000 + (gk + 500) * 1e6; let q = cache.get(gKey); if (!q) cache.set(gKey, (q = a.near([(gi + 0.5) * G, (gj + 0.5) * G, (gk + 0.5) * G], G * 0.95)));
    for (let it = 0; it < 2; it++) { const gx = q.d(x + e, y, z) - q.d(x - e, y, z), gy = q.d(x, y + e, z) - q.d(x, y - e, z), gz = q.d(x, y, z + e) - q.d(x, y, z - e), l = hypot(gx, gy, gz) || 1, u = max(-0.6 * h, min(0.6 * h, q.d(x, y, z))) * (it ? 0 : 0.9); x -= (gx / l) * u; y -= (gy / l) * u; z -= (gz / l) * u; nrm[i * 3] = gx / l; nrm[i * 3 + 1] = gy / l; nrm[i * 3 + 2] = gz / l; }
    pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z;
  }
  return { pos, nrm, idx: new Uint32Array(T) };
}

/** Only the triangles for which `ok` holds, and only the corners they need. */
export function filter(s: Skin, ok: (t: number) => boolean): Skin {
  const id = new Int32Array(s.pos.length / 3).fill(-1), T: number[] = [], P: number[] = [], M: number[] = []; for (let t = 0; t < s.idx.length / 3; t++) { if (!ok(t)) continue; for (let k = 0; k < 3; k++) { const i = s.idx[t * 3 + k]!; if (id[i]! < 0) { id[i] = P.length / 3; for (let u = 0; u < 3; u++) { P.push(s.pos[i * 3 + u]!); M.push(s.nrm[i * 3 + u]!); } } T.push(id[i]!); } }
  return { pos: new Float32Array(P), nrm: new Float32Array(M), idx: new Uint32Array(T) };
}

/** Somewhere to look from: unit vector towards the viewer. Counts for every triangle from how many of these it is seen, `walls` (triangles, nine numbers each) stand in the way. */
export function seen(s: Skin, views: readonly P3[], walls: Float32Array, size = 420): Uint16Array {
  const nt = s.idx.length / 3, count = new Uint16Array(nt), nw = walls.length / 9, lo: P3 = [1e9, 1e9, 1e9], hi: P3 = [-1e9, -1e9, -1e9]; for (let i = 0; i < s.pos.length; i++) { lo[i % 3] = min(lo[i % 3]!, s.pos[i]!); hi[i % 3] = max(hi[i % 3]!, s.pos[i]!); }
  const c = mix(lo, hi, 0.5), r = hypot(...sub(hi, lo)) / 2, z = new Float32Array(size * size), who = new Int32Array(size * size), p = new Float64Array(9);
  for (const v of views) {
    const m = aim(abs(v[1]) > 0.95 ? [0, 0, 1] : [0, 1, 0], v), f: P3 = unit(v), X = unit(cross(m.y, f)), Y = cross(f, X), k = size / (2 * r); z.fill(-1e9); who.fill(-1);
    for (let t = 0; t < nt + nw; t++) {
      for (let q = 0; q < 3; q++) { const g = t < nt ? s.idx[t * 3 + q]! * 3 : 0, x = (t < nt ? s.pos[g]! : walls[(t - nt) * 9 + q * 3]!) - c[0], y = (t < nt ? s.pos[g + 1]! : walls[(t - nt) * 9 + q * 3 + 1]!) - c[1], w = (t < nt ? s.pos[g + 2]! : walls[(t - nt) * 9 + q * 3 + 2]!) - c[2]; p[q * 3] = (x * X[0] + y * X[1] + w * X[2] + r) * k; p[q * 3 + 1] = (x * Y[0] + y * Y[1] + w * Y[2] + r) * k; p[q * 3 + 2] = x * f[0] + y * f[1] + w * f[2]; }
      const [ax, ay, az, bx, by, bz, cx, cy, cz] = p as unknown as number[], ar = (bx! - ax!) * (cy! - ay!) - (by! - ay!) * (cx! - ax!); if (t < nt ? ar <= 1e-9 : abs(ar) < 1e-9) continue;
      const x0 = max(0, floor(min(ax!, bx!, cx!))), x1 = min(size - 1, Math.ceil(max(ax!, bx!, cx!))), y0 = max(0, floor(min(ay!, by!, cy!))), y1 = min(size - 1, Math.ceil(max(ay!, by!, cy!)));
      for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) { const u = ((bx! - i) * (cy! - j) - (by! - j) * (cx! - i)) / ar, w = ((cx! - i) * (ay! - j) - (cy! - j) * (ax! - i)) / ar, q = 1 - u - w; if (u < 0 || w < 0 || q < 0) continue; const d = u * az! + w * bz! + q * cz!, g = j * size + i; if (d > z[g]!) { z[g] = d; who[g] = t < nt ? t : -1; } }
    }
    const hit = new Uint8Array(nt); for (let i = 0; i < who.length; i++) if (who[i]! >= 0) hit[who[i]!] = 1; for (let t = 0; t < nt; t++) count[t] = count[t]! + hit[t]!;
  }
  return count;
}

/** Places that deserve more triangles than their size: centre, radius, how many times finer. */
export type Loupe = readonly [c: P3, r: number, times: number];
/** Down to n triangles. `tone` (one number per corner) and the normals keep their edges; under a loupe the mesh stays finer. */
export async function reduce(s: Skin, tone: Float32Array, n: number, loupes: readonly Loupe[] = [], wn = 0.05, wt = 0.05): Promise<Uint32Array> {
  await MeshoptSimplifier.ready; const nv = s.pos.length / 3, P = new Float32Array(s.pos), A = new Float32Array(nv * 4);
  for (let i = 0; i < nv; i++) {
    let p: P3 = [P[i * 3]!, P[i * 3 + 1]!, P[i * 3 + 2]!]; const o = p; for (const [c, r, k] of loupes) { const d = sub(o, c), l = hypot(...d); p = add(p, d, l < r ? k - 1 : ((k - 1) * r) / l); }
    P.set(p, i * 3); A.set([s.nrm[i * 3]!, s.nrm[i * 3 + 1]!, s.nrm[i * 3 + 2]!, tone[i]!], i * 4);
  }
  let idx = MeshoptSimplifier.simplifyWithAttributes(s.idx, P, 3, A, 4, [wn, wn, wn, wt], null, n * 3, 1e9, ['Prune'])[0]; if (idx.length > n * 3 * 1.02) idx = MeshoptSimplifier.simplifyWithAttributes(idx, P, 3, A, 4, [wn, wn, wn, wt], null, n * 3, 1e9, ['Prune', 'Permissive'])[0]; return idx;
}

/** Least squares: values X at the corners so that their blend over the triangles comes nearest to what was measured at the samples; `keep` holds them to where they are. */
function blend(X: Float32Array, tri: Uint32Array, at: Int32Array, bar: Float32Array, val: Float32Array, keep: number): void {
  const ns = at.length, n = X.length, mul = (v: Float64Array): Float64Array => { const o = new Float64Array(n); for (let i = 0; i < n; i++) o[i] = keep * v[i]!; for (let s = 0; s < ns; s++) { const t = at[s]! * 3; if (t < 0) continue; const a = tri[t]! * 3, b = tri[t + 1]! * 3, c = tri[t + 2]! * 3, u = bar[s * 3]!, w = bar[s * 3 + 1]!, q = bar[s * 3 + 2]!; for (let k = 0; k < 3; k++) { const e = u * v[a + k]! + w * v[b + k]! + q * v[c + k]!; o[a + k]! += u * e; o[b + k]! += w * e; o[c + k]! += q * e; } } return o; };
  const r = new Float64Array(n), x = new Float64Array(n); for (let s = 0; s < ns; s++) { const t = at[s]! * 3; if (t < 0) continue; const id = [tri[t]! * 3, tri[t + 1]! * 3, tri[t + 2]! * 3]; for (let k = 0; k < 3; k++) { let e = val[s * 3 + k]!; for (let j = 0; j < 3; j++) e -= bar[s * 3 + j]! * X[id[j]! + k]!; for (let j = 0; j < 3; j++) r[id[j]! + k]! += bar[s * 3 + j]! * e; } }
  let p = Float64Array.from(r), rr = r.reduce((a, v) => a + v * v, 0); for (let it = 0; it < 40 && rr > 1e-9; it++) { const q = mul(p), al = rr / p.reduce((a, v, i) => a + v * q[i]!, 0); for (let i = 0; i < n; i++) { x[i]! += al * p[i]!; r[i]! -= al * q[i]!; } const r2 = r.reduce((a, v) => a + v * v, 0), be = r2 / rr; rr = r2; for (let i = 0; i < n; i++) p[i] = r[i]! + be * p[i]!; } for (let i = 0; i < n; i++) X[i] = X[i]! + x[i]!;
}

/** Let a reduced mesh come as near to the full one as its few corners allow: places, normals, and one tone for each triangle. Gives the middle distance left. */
export function fit(full: Skin, tone: Float32Array, m: { pos: Float32Array; nrm: Float32Array; idx: Uint32Array; tone: Float32Array }, move = true): number {
  const G = 0.22, nt = m.idx.length / 3, ns = full.pos.length / 3, at = new Int32Array(ns), bar = new Float32Array(ns * 3), key = (i: number, j: number, k: number) => i + 500 + (j + 500) * 1000 + (k + 500) * 1e6; let rest = 0;
  const assign = (): void => {
    const cells = new Map<number, number[]>(), N = new Float32Array(nt * 3); rest = 0; let cnt = 0;
    for (let t = 0; t < nt; t++) { const q = [0, 1, 2].map((k) => { const i = m.idx[t * 3 + k]! * 3; return [m.pos[i]!, m.pos[i + 1]!, m.pos[i + 2]!] as P3; }), n = unit(cross(sub(q[1]!, q[0]!), sub(q[2]!, q[0]!))); N.set(n, t * 3); const lo = [0, 1, 2].map((k) => floor((min(q[0]![k]!, q[1]![k]!, q[2]![k]!) - 0.08) / G)), hi = [0, 1, 2].map((k) => floor((max(q[0]![k]!, q[1]![k]!, q[2]![k]!) + 0.08) / G)); for (let i = lo[0]!; i <= hi[0]!; i++) for (let j = lo[1]!; j <= hi[1]!; j++) for (let k = lo[2]!; k <= hi[2]!; k++) { const g = key(i, j, k), l = cells.get(g); if (l) l.push(t); else cells.set(g, [t]); } }
    for (let s = 0; s < ns; s++) {
      const x = full.pos[s * 3]!, y = full.pos[s * 3 + 1]!, z = full.pos[s * 3 + 2]!; let bd = 1e9; at[s] = -1; for (const t of cells.get(key(floor(x / G), floor(y / G), floor(z / G))) ?? []) {
        const a = m.idx[t * 3]! * 3, b = m.idx[t * 3 + 1]! * 3, c = m.idx[t * 3 + 2]! * 3, P = m.pos, ux = P[b]! - P[a]!, uy = P[b + 1]! - P[a + 1]!, uz = P[b + 2]! - P[a + 2]!, vx = P[c]! - P[a]!, vy = P[c + 1]! - P[a + 1]!, vz = P[c + 2]! - P[a + 2]!, wx = x - P[a]!, wy = y - P[a + 1]!, wz = z - P[a + 2]!, d00 = ux * ux + uy * uy + uz * uz, d01 = ux * vx + uy * vy + uz * vz, d11 = vx * vx + vy * vy + vz * vz, d20 = wx * ux + wy * uy + wz * uz, d21 = wx * vx + wy * vy + wz * vz, de = d00 * d11 - d01 * d01 || 1e-12;
        let v = (d11 * d20 - d01 * d21) / de, w = (d00 * d21 - d01 * d20) / de, u = 1 - v - w; if (u < 0 || v < 0 || w < 0) { u = max(0, u); v = max(0, v); w = max(0, w); const q = u + v + w; u /= q; v /= q; w /= q; }
        const ex = wx - v * ux - w * vx, ey = wy - v * uy - w * vy, ez = wz - v * uz - w * vz, agree = N[t * 3]! * full.nrm[s * 3]! + N[t * 3 + 1]! * full.nrm[s * 3 + 1]! + N[t * 3 + 2]! * full.nrm[s * 3 + 2]!, d = ex * ex + ey * ey + ez * ez + (agree < 0 ? 0.02 : 0.003 * (1 - agree)); if (d < bd) { bd = d; at[s] = t; bar[s * 3] = u; bar[s * 3 + 1] = v; bar[s * 3 + 2] = w; }
      } if (at[s]! >= 0) { rest += sqrt(bd); cnt++; }
    } rest /= cnt || 1;
  };
  assign(); if (move) for (let k = 0; k < 2; k++) { blend(m.pos, m.idx, at, bar, full.pos, 1.5); assign(); }
  blend(m.nrm, m.idx, at, bar, full.nrm, 0.5); for (let i = 0; i < m.nrm.length; i += 3) { const n = unit([m.nrm[i]!, m.nrm[i + 1]!, m.nrm[i + 2]!]); m.nrm.set(n, i); }
  const sum = new Float32Array(nt), num = new Float32Array(nt); for (let s = 0; s < ns; s++) if (at[s]! >= 0) { sum[at[s]!]! += tone[s]!; num[at[s]!]!++; } for (let t = 0; t < nt; t++) m.tone[t] = num[t] ? sum[t]! / num[t]! : (tone[0] ?? 0.7); return rest;
}
