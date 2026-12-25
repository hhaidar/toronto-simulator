/** Scalar helpers and C2 design curves used by the vehicle kit. */
import type { V2 } from '../../../core/geo.ts';

export const clamp = (x: number, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
/** C2 ramp from 0 at a to 1 at b (a may exceed b). */
export const ramp = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a));
  return t * t * t * (t * (t * 6 - 15) + 10);
};
/** C2 hump: 1 at 0, 0 beyond ±1. */
export const hump = (x: number) => {
  const q = 1 - x * x;
  return q > 0 ? q * q * q : 0;
};
/** Smooth positive part: 0 for x ≪ 0, x for x ≫ 0; k is the size of the rounded corner. */
export const soft = (x: number, k: number) => 0.5 * (x + Math.sqrt(x * x + k * k));
export const smax = (a: number, b: number, k: number) => {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.max(a, b) + (h * h * h * k) / 6;
};
export const smin = (a: number, b: number, k: number) => -smax(-a, -b, k);

/**
 * y(x) through design keys: monotone cubic interpolation, then smoothed by a kernel of standard deviation `sigma` so that
 * curvature is continuous (reflections flow), tabulated and evaluated with a uniform cubic B-spline.
 */
export class Curve {
  private readonly x0: number;
  private readonly inv: number;
  private readonly a: Float64Array;
  /** Last lookup: solvers and normals ask for the same place over and over. */
  private lx = NaN;
  private ly = 0;

  constructor(keys: V2[], sigma = 0.05, n = 256) {
    const m = keys.length, X = keys.map((k) => k[0]), Y = keys.map((k) => k[1]);
    const d: number[] = [], s: number[] = [];
    for (let i = 0; i < m - 1; i++) d.push((Y[i + 1]! - Y[i]!) / (X[i + 1]! - X[i]!));
    for (let i = 0; i < m; i++) {
      if (i === 0) s.push(d[0] ?? 0);
      else if (i === m - 1) s.push(d[m - 2]!);
      else {
        const p = d[i - 1]!, q = d[i]!, h0 = X[i]! - X[i - 1]!, h1 = X[i + 1]! - X[i]!;
        s.push(p * q <= 0 ? 0 : (3 * (h0 + h1)) / ((2 * h1 + h0) / p + (h1 + 2 * h0) / q));
      }
    }
    const span = Math.max(X[m - 1]! - X[0]!, 1e-3), pad = Math.max(sigma * 3, span * 0.12);
    this.x0 = X[0]! - pad;
    const h = (span + 2 * pad) / (n - 1);
    this.inv = 1 / h;
    let a = new Float64Array(n);
    for (let i = 0; i < n; i++) {
      const x = this.x0 + i * h;
      if (x <= X[0]!) a[i] = Y[0]! + s[0]! * (x - X[0]!);
      else if (x >= X[m - 1]!) a[i] = Y[m - 1]! + s[m - 1]! * (x - X[m - 1]!);
      else {
        let k = 0;
        while (x > X[k + 1]!) k++;
        const w = X[k + 1]! - X[k]!, t = (x - X[k]!) / w, t2 = t * t, t3 = t2 * t;
        a[i] = Y[k]! * (2 * t3 - 3 * t2 + 1) + s[k]! * w * (t3 - 2 * t2 + t) + Y[k + 1]! * (-2 * t3 + 3 * t2) + s[k + 1]! * w * (t3 - t2);
      }
    }
    // three box passes ≈ gaussian of the requested sigma
    const r = Math.round((Math.sqrt((4 * sigma * sigma) / (h * h) + 1) - 1) / 2);
    for (let pass = 0; pass < 3 && r > 0; pass++) {
      const b = new Float64Array(n);
      for (let i = 0; i < n; i++) {
        let t = 0;
        for (let j = -r; j <= r; j++) {
          const q = i + j;
          // reflect through the end values so straight ends stay straight
          t += q < 0 ? 2 * a[0]! - a[-q]! : q >= n ? 2 * a[n - 1]! - a[2 * (n - 1) - q]! : a[q]!;
        }
        b[i] = t / (2 * r + 1);
      }
      a = b;
    }
    this.a = a;
  }

  at(x: number): number {
    if (x === this.lx) return this.ly;
    const a = this.a, t = clamp((x - this.x0) * this.inv, 1, a.length - 2.001), i = t | 0, f = t - i, g = 1 - f, f2 = f * f;
    this.lx = x;
    return (this.ly = (a[i - 1]! * g * g * g + a[i]! * (3 * f2 * f - 6 * f2 + 4) + a[i + 1]! * (3 * f2 + 3 * f + 1 - 3 * f2 * f) + a[i + 2]! * f2 * f) / 6);
  }
}

/**
 * A roof line given by its slope: `at` is one point of it, `falls` says how steeply it climbs (degrees, falling = below 0) at places from front to rear. Pressed steel bends one way only, and as long as
 * these numbers only ever get smaller, so does this line; put together from heights, or from a roof and a rear window blended into each other, it soon has a dent or a flat place that shows in every reflection.
 */
export function vault(at: V2, falls: V2[], step = 0.05): V2[] {
  const z0 = falls[0]![0], n = Math.round((falls[falls.length - 1]![0] - z0) / step), out: V2[] = [];
  const slope = (z: number) => { let i = 0; while (i < falls.length - 2 && z > falls[i + 1]![0]) i++; const a = falls[i]!, b = falls[i + 1]!; return Math.tan((mix(a[1], b[1], clamp((z - a[0]) / (b[0] - a[0]))) * Math.PI) / 180); };
  let y = 0; for (let i = 0; i <= n; i++) { const z = z0 + i * step; out.push([z, y]); for (let k = 0; k < 4; k++) y += (slope(z + ((k + 0.5) / 4) * step) * step) / 4; }
  const t = clamp((at[0] - z0) / step, 0, n - 0.001), i = t | 0, up = at[1] - mix(out[i]![1], out[i + 1]![1], t - i); return out.map(([z, h]) => [z, h + up]);
}

/** Shorthand. */
export const curve = (keys: V2[], sigma?: number) => {
  const c = new Curve(keys, sigma);
  return (x: number) => c.at(x);
};

/** Closed polygon with rounded corners. r is one radius or one per vertex; `step` is the wanted chord length on arcs. */
export function rounded(pts: V2[], r: number | number[], step = 0.02): V2[] {
  const n = pts.length, out: V2[] = [];
  for (let i = 0; i < n; i++) {
    const p = pts[i]!, a = pts[(i + n - 1) % n]!, b = pts[(i + 1) % n]!;
    const ua = unit(a[0] - p[0], a[1] - p[1]), ub = unit(b[0] - p[0], b[1] - p[1]);
    const cos = clamp(ua[0] * ub[0] + ua[1] * ub[1], -1, 1), half = Math.acos(cos) / 2;
    const R = typeof r === 'number' ? r : r[i]!;
    let cut = R / Math.tan(half);
    cut = Math.min(cut, 0.49 * Math.hypot(a[0] - p[0], a[1] - p[1]), 0.49 * Math.hypot(b[0] - p[0], b[1] - p[1]));
    const turn = Math.PI - 2 * half, rad = cut * Math.tan(half), k = Math.round((rad * turn) / step);
    if (R <= 0 || k < 1 || turn < 0.05) { out.push(p); continue; }
    // arc centre along the bisector
    const bis = unit(ua[0] + ub[0], ua[1] + ub[1]), dc = rad / Math.sin(half), c: V2 = [p[0] + bis[0] * dc, p[1] + bis[1] * dc];
    const s: V2 = [p[0] + ua[0] * cut - c[0], p[1] + ua[1] * cut - c[1]], sgn = ua[0] * ub[1] - ua[1] * ub[0] < 0 ? 1 : -1;
    for (let j = 0; j <= k; j++) {
      const t = (sgn * turn * j) / k, co = Math.cos(t), si = Math.sin(t);
      out.push([c[0] + s[0] * co - s[1] * si, c[1] + s[0] * si + s[1] * co]);
    }
  }
  return out;
}
const unit = (x: number, y: number): V2 => { const l = Math.hypot(x, y) || 1; return [x / l, y / l]; };

/** Insert points so that no edge of the (open or closed) polyline is longer than `step`. */
export function densify(pts: V2[], step: number, closed = true): V2[] {
  const out: V2[] = [], n = pts.length;
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const a = pts[i]!, b = pts[(i + 1) % n]!, k = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / step - 1e-6));
    for (let j = 0; j < k; j++) out.push([mix(a[0], b[0], j / k), mix(a[1], b[1], j / k)]);
  }
  if (!closed) out.push(pts[n - 1]!);
  return out;
}

/** Smooth open polyline (Catmull-Rom, centripetal enough for our spacing) through the given points. */
export function through(pts: V2[], step: number): V2[] {
  const out: V2[] = [], n = pts.length, P = (i: number) => pts[clamp(i, 0, n - 1)]!;
  for (let i = 0; i < n - 1; i++) {
    const a = P(i - 1), b = P(i), c = P(i + 1), d = P(i + 2), k = Math.max(1, Math.round(Math.hypot(c[0] - b[0], c[1] - b[1]) / step));
    for (let j = 0; j < k; j++) {
      const t = j / k, t2 = t * t, t3 = t2 * t;
      const f = (q: 0 | 1) => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t2 + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t3);
      out.push([f(0), f(1)]);
    }
  }
  out.push(pts[n - 1]!);
  return out;
}

/** Polygon of constant width w around an open polyline (for shut-lines and trim strips). */
export function ribbon(pts: V2[], w: number | ((t: number) => number)): V2[] {
  const L: V2[] = [], R: V2[] = [], n = pts.length;
  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - 1)]!, p = pts[i]!, b = pts[Math.min(n - 1, i + 1)]!;
    const u = unit(p[0] - a[0], p[1] - a[1]), v = unit(b[0] - p[0], b[1] - p[1]);
    const d0 = i ? u : v, d1 = i < n - 1 ? v : u, t = unit(d0[0] + d1[0], d0[1] + d1[1]);
    const c = Math.max(0.5, t[0] * d0[0] + t[1] * d0[1]), h = (typeof w === 'number' ? w : w(i / (n - 1))) / 2 / c;
    L.push([p[0] - t[1] * h, p[1] + t[0] * h]);
    R.push([p[0] + t[1] * h, p[1] - t[0] * h]);
  }
  return [...L, ...R.reverse()];
}

/** Offset a closed polygon inwards (d > 0) with mitred corners. Works for either winding. */
export function inset(pts: V2[], d: number): V2[] {
  const n = pts.length;
  let area = 0;
  for (let i = 0; i < n; i++) { const a = pts[i]!, b = pts[(i + 1) % n]!; area += a[0] * b[1] - b[0] * a[1]; }
  const s = area > 0 ? 1 : -1;
  return pts.map((p, i) => {
    const a = pts[(i + n - 1) % n]!, b = pts[(i + 1) % n]!;
    const u = unit(p[0] - a[0], p[1] - a[1]), v = unit(b[0] - p[0], b[1] - p[1]);
    const nx = -(u[1] + v[1]) * s, ny = (u[0] + v[0]) * s, l = Math.hypot(nx, ny) || 1;
    const c = Math.max(0.45, (-u[1] * s * nx + u[0] * s * ny) / l);
    return [p[0] + (nx / l) * (d / c), p[1] + (ny / l) * (d / c)] as V2;
  });
}

export function inPoly(p: V2[], x: number, y: number): boolean {
  let c = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const a = p[i]!, b = p[j]!;
    if (a[1] > y !== b[1] > y && x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]) c = !c;
  }
  return c;
}
