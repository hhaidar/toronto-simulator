/**
 * Building kit shared by the landmarks: wall faces with real openings, swept mouldings, columns, steps, lettering.
 *
 * `Face` is a vertical working plane on a wall. u runs to the viewer's right, v up, d out of the wall. A Geo authored in
 * "panel space" (x right, y up, z towards the viewer) lands on the wall with `face.m(u, v, d)`.
 */
import earcut from 'earcut';
import { Geo, v3, m4, type M4, type V2, type V3 } from '../../core/geo.ts';

export const TAU = Math.PI * 2;
export const D2R = Math.PI / 180;
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));

export class Face {
  /** Unit normal in x/z. */ readonly nx: number; readonly nz: number;
  constructor(readonly o: V3, readonly ux: number, readonly uz: number, readonly len: number) { this.nx = -uz; this.nz = ux; }
  /** Wall from a to b, walked with the building on the left seen from above (ring order), so the outside is to the right. */
  static from(ax: number, az: number, bx: number, bz: number, y = 0): Face {
    const L = Math.hypot(bx - ax, bz - az) || 1;
    return new Face([ax, y, az], (bx - ax) / L, (bz - az) / L, L);
  }
  /** One face per edge of a ring [x0,z0,x1,z1,…]. */
  static ring(r: number[], y = 0): Face[] {
    const n = r.length / 2, out: Face[] = [];
    for (let i = 0; i < n; i++) { const j = (i + 1) % n; out.push(Face.from(r[i * 2]!, r[i * 2 + 1]!, r[j * 2]!, r[j * 2 + 1]!, y)); }
    return out;
  }
  p(u: number, v: number, d = 0): V3 { return [this.o[0] + this.ux * u + this.nx * d, this.o[1] + v, this.o[2] + this.uz * u + this.nz * d]; }
  get n(): V3 { return [this.nx, 0, this.nz]; }
  /** Panel space → world of this face. */
  m(u = 0, v = 0, d = 0): M4 { const p = this.p(u, v, d); return [this.ux, 0, this.uz, 0, 0, 1, 0, 0, this.nx, 0, this.nz, 0, p[0], p[1], p[2], 1]; }
  /** Part of the wall, optionally pushed out by d and raised by v. */
  sub(u0: number, u1: number, v = 0, d = 0): Face { return new Face(this.p(u0, v, d), this.ux, this.uz, u1 - u0); }
  /** The same line seen from the other side. */
  back(d = 0): Face { return new Face(this.p(this.len, 0, d), -this.ux, -this.uz, this.len); }
}

/** Panel-space face at the origin: x right, y up, z out. */
export const PANEL = new Face([0, 0, 0], 1, 0, 1);

// ---------------------------------------------------------------- outlines in (u, v)

export const rect = (u0: number, v0: number, u1: number, v1: number): V2[] => [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
/** Opening with an arched head. `rise` = half the width gives a round arch, less a segmental one. vs is the springing line. */
export function arch(u0: number, v0: number, u1: number, vs: number, rise = (u1 - u0) / 2, seg = 8): V2[] {
  const w = (u1 - u0) / 2, uc = (u0 + u1) / 2, R = (w * w + rise * rise) / (2 * rise), cy = vs + rise - R, a = Math.asin(clamp(w / R, -1, 1));
  const half = rise > w ? Math.PI - a : a, out: V2[] = [[u0, v0], [u1, v0]];
  for (let i = 0; i <= seg; i++) { const t = half - (2 * half * i) / seg; out.push([uc + Math.sin(t) * R, cy + Math.cos(t) * R]); }
  return out;
}
export function circle(uc: number, vc: number, r: number, seg = 24): V2[] {
  return Array.from({ length: seg }, (_, i) => { const a = (i / seg) * TAU; return [uc + Math.cos(a) * r, vc + Math.sin(a) * r] as V2; });
}
/** Shrink a convex-ish loop towards the inside by t (mitred). Loop is CCW in (u, v). */
export function inset(loop: V2[], t: number): V2[] {
  const n = loop.length;
  return loop.map((p, i) => {
    const a = loop[(i + n - 1) % n]!, b = loop[(i + 1) % n]!;
    let e0: V2 = [p[0] - a[0], p[1] - a[1]], e1: V2 = [b[0] - p[0], b[1] - p[1]];
    const l0 = Math.hypot(...e0) || 1, l1 = Math.hypot(...e1) || 1; e0 = [e0[0] / l0, e0[1] / l0]; e1 = [e1[0] / l1, e1[1] / l1];
    const n0: V2 = [-e0[1], e0[0]], n1: V2 = [-e1[1], e1[0]], k = 1 + n0[0] * n1[0] + n0[1] * n1[1], s = t / Math.max(0.2, k);
    return [p[0] + (n0[0] + n1[0]) * s, p[1] + (n0[1] + n1[1]) * s] as V2;
  });
}
/** Offset a ground ring outwards (positive) or inwards, mitred. Ring is CCW from above. */
export function ringOffset(r: number[], d: number): number[] {
  const n = r.length / 2, out: number[] = [];
  for (let i = 0; i < n; i++) {
    const a = (i + n - 1) % n, b = (i + 1) % n;
    let ax = r[i * 2]! - r[a * 2]!, az = r[i * 2 + 1]! - r[a * 2 + 1]!, bx = r[b * 2]! - r[i * 2]!, bz = r[b * 2 + 1]! - r[i * 2 + 1]!;
    const la = Math.hypot(ax, az) || 1, lb = Math.hypot(bx, bz) || 1; ax /= la; az /= la; bx /= lb; bz /= lb;
    const k = 1 + az * bz + ax * bx, s = d / Math.max(0.25, k);
    out.push(r[i * 2]! + (-az - bz) * s, r[i * 2 + 1]! + (ax + bx) * s);
  }
  return out;
}
export const ringRect = (x0: number, z0: number, x1: number, z1: number): number[] => [x0, z0, x0, z1, x1, z1, x1, z0];
/** Regular polygon / circle, CCW from above. */
export function ringCircle(cx: number, cz: number, r: number, n: number, a0 = 0): number[] {
  const o: number[] = []; for (let i = 0; i < n; i++) { const a = a0 - (i / n) * TAU; o.push(cx + Math.cos(a) * r, cz + Math.sin(a) * r); } return o;
}
/** Points spaced evenly (about `step` apart) along a smooth curve through a plan path; the ends are kept. */
export function smoothPath(p: number[], step: number, tension = 0.5): number[] {
  const n = p.length / 2, at = (i: number): V2 => { const k = Math.min(n - 1, Math.max(0, i)); return [p[k * 2]!, p[k * 2 + 1]!]; }, pts: V2[] = [];
  for (let i = 0; i < n - 1; i++) {
    const a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2), m = Math.max(2, Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1]) / 0.5));
    for (let q = 0; q < m; q++) { const t = q / m, t2 = t * t, t3 = t2 * t, h = (k: 0 | 1) => { const m0 = (c[k] - a[k]) * tension, m1 = (d[k] - b[k]) * tension; return (2 * t3 - 3 * t2 + 1) * b[k] + (t3 - 2 * t2 + t) * m0 + (-2 * t3 + 3 * t2) * c[k] + (t3 - t2) * m1; }; pts.push([h(0), h(1)]); }
  }
  pts.push(at(n - 1)); return evenPath(pts.flat(), step);
}
/** Same path, re-cut into equal steps. */
export function evenPath(p: number[], step: number): number[] {
  const n = p.length / 2, s: number[] = [0]; for (let i = 1; i < n; i++) s.push(s[i - 1]! + Math.hypot(p[i * 2]! - p[i * 2 - 2]!, p[i * 2 + 1]! - p[i * 2 - 1]!));
  const L = s[n - 1]!, m = Math.max(1, Math.round(L / step)), out: number[] = []; let k = 0;
  for (let i = 0; i <= m; i++) { const t = (L * i) / m; while (k < n - 2 && s[k + 1]! < t) k++; const f = clamp((t - s[k]!) / Math.max(1e-9, s[k + 1]! - s[k]!)); out.push(lerp(p[k * 2]!, p[k * 2 + 2]!, f), lerp(p[k * 2 + 1]!, p[k * 2 + 3]!, f)); }
  return out;
}
export const pathLength = (p: number[]): number => { let L = 0; for (let i = 2; i < p.length; i += 2) L += Math.hypot(p[i]! - p[i - 2]!, p[i + 1]! - p[i - 1]!); return L; };
/** Point and unit direction at distance t along a plan path. */
export function along(p: number[], t: number): { x: number; z: number; dx: number; dz: number } {
  let i = 0, r = t; const n = p.length / 2; for (; i < n - 2; i++) { const l = Math.hypot(p[i * 2 + 2]! - p[i * 2]!, p[i * 2 + 3]! - p[i * 2 + 1]!); if (r <= l) break; r -= l; }
  const ax = p[i * 2]!, az = p[i * 2 + 1]!, l = Math.hypot(p[i * 2 + 2]! - ax, p[i * 2 + 3]! - az) || 1, dx = (p[i * 2 + 2]! - ax) / l, dz = (p[i * 2 + 3]! - az) / l; return { x: ax + dx * r, z: az + dz * r, dx, dz };
}
/** Open path moved sideways, positive = to the right of the walking direction (outwards for ring order). */
export function pathOffset(p: number[], d: number): number[] {
  const n = p.length / 2, dir = (i: number): V2 => { const dx = p[i * 2 + 2]! - p[i * 2]!, dz = p[i * 2 + 3]! - p[i * 2 + 1]!, l = Math.hypot(dx, dz) || 1; return [dx / l, dz / l]; }, o: number[] = [];
  for (let i = 0; i < n; i++) { const a = dir(Math.max(0, i - 1)), b = dir(Math.min(n - 2, i)), k = d / Math.max(0.3, 1 + a[0] * b[0] + a[1] * b[1]); o.push(p[i * 2]! + (-a[1] - b[1]) * k, p[i * 2 + 1]! + (a[0] + b[0]) * k); }
  return o;
}
/** Viewpoint at (x, z) facing (tx, tz). */
export const lookFrom = (x: number, z: number, tx: number, tz: number) => ({ x, z, yaw: Math.atan2(x - tx, z - tz) });
/** Shift every point of a ring. */
/** Turns a ring of a landmark's own frame (placed at ox, oz and turned by yaw) into world coordinates. */
export const worldRing = (ox: number, oz: number, yaw: number) => (r: number[]): number[] => { const c = Math.cos(yaw), s = Math.sin(yaw), o: number[] = []; for (let i = 0; i < r.length; i += 2) o.push(ox + r[i]! * c + r[i + 1]! * s, oz - r[i]! * s + r[i + 1]! * c); return o; };
export const shift = (r: number[], dx: number, dz: number): number[] => r.map((v, i) => v + (i % 2 ? dz : dx));
export const ringArea = (r: number[]): number => { let s = 0; const n = r.length / 2; for (let i = 0; i < n; i++) { const j = (i + 1) % n; s += r[i * 2]! * r[j * 2 + 1]! - r[j * 2]! * r[i * 2 + 1]!; } return s / 2; };
/** Force CCW-from-above order (negative shoelace). */
export const ccw = (r: number[]): number[] => { if (ringArea(r) <= 0) return r; const o: number[] = []; for (let i = r.length - 2; i >= 0; i -= 2) o.push(r[i]!, r[i + 1]!); return o; };

// ---------------------------------------------------------------- surfaces on a face

/** Flat polygon with holes in the wall plane at depth d, facing out. */
export function sheet(g: Geo, f: Face, outline: V2[], holes: V2[][] = [], d = 0, uvo: V2 = [0, 0]): Geo {
  const flat = outline.flatMap((p) => [p[0], p[1]]), hi: number[] = [];
  for (const h of holes) { hi.push(flat.length / 2); for (const p of h) flat.push(p[0], p[1]); }
  const t = earcut(flat, hi, 2), base = g.vertexCount, n = f.n;
  for (let i = 0; i < flat.length; i += 2) g.v(f.p(flat[i]!, flat[i + 1]!, d), n, flat[i]! + uvo[0], flat[i + 1]! + uvo[1]);
  for (let i = 0; i < t.length; i += 3) {
    const a = t[i]!, b = t[i + 1]!, c = t[i + 2]!;
    const cr = (flat[b * 2]! - flat[a * 2]!) * (flat[c * 2 + 1]! - flat[a * 2 + 1]!) - (flat[c * 2]! - flat[a * 2]!) * (flat[b * 2 + 1]! - flat[a * 2 + 1]!);
    if (cr > 0) g.tri(base + a, base + b, base + c); else g.tri(base + a, base + c, base + b);
  }
  return g;
}
/** Band around a loop between depth d0 (outer/front) and d1 (behind): the reveal of an opening, facing its middle. */
export function reveal(g: Geo, f: Face, loop: V2[], d0: number, d1: number, skipSill = false): Geo {
  const n = loop.length; let s = 0; if (Math.abs(d0 - d1) < 1e-4) return g;
  for (let i = 0; i < n; i++) {
    const a = loop[i]!, b = loop[(i + 1) % n]!, L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 1e-4 || (skipSill && i === 0)) { s += L; continue; }
    g.quad(f.p(a[0], a[1], d0), f.p(b[0], b[1], d0), f.p(b[0], b[1], d1), f.p(a[0], a[1], d1), [[s, 0], [s + L, 0], [s + L, d0 - d1], [s, d0 - d1]]); s += L;
  }
  return g;
}
/** Raised slab with the outline `loop`, from depth d0 (wall) out to d1. */
export function boss(g: Geo, f: Face, loop: V2[], d0: number, d1: number, holes: V2[][] = [], cap = true): Geo {
  const n = loop.length;
  for (let i = 0; i < n; i++) { const a = loop[i]!, b = loop[(i + 1) % n]!; if (Math.hypot(b[0] - a[0], b[1] - a[1]) < 1e-4) continue; g.quad(f.p(b[0], b[1], d1), f.p(a[0], a[1], d1), f.p(a[0], a[1], d0), f.p(b[0], b[1], d0)); }
  for (const h of holes) reveal(g, f, h, d1, d0);
  if (cap) sheet(g, f, loop, holes, d1);
  return g;
}
/** Flat ring between two loops with the same number of points (window frames, archivolts), at depth d. */
export function band(g: Geo, f: Face, outer: V2[], inner: V2[], d: number): Geo {
  const n = outer.length;
  for (let i = 0; i < n; i++) { const j = (i + 1) % n, a = outer[i]!, b = outer[j]!, c = inner[j]!, e = inner[i]!; if (Math.hypot(b[0] - a[0], b[1] - a[1]) < 1e-4) continue; g.quad(f.p(a[0], a[1], d), f.p(b[0], b[1], d), f.p(c[0], c[1], d), f.p(e[0], e[1], d)); }
  return g;
}
/** Flat moulding round an arched head: band of width t outside radius r, with straight legs down to v0. `rim` closes its outer edge back to the wall. */
export function archivolt(g: Geo, f: Face, uc: number, vs: number, r: number, t: number, d: number, n = 10, v0 = vs, rim = false): Geo {
  const P = (q: number, i: number): V2 => { const a = Math.PI * (1 - i / n); return [uc + Math.cos(a) * q, vs + Math.sin(a) * q]; }, I: V2[] = [], O: V2[] = []; if (v0 < vs) { I.push([uc - r, v0]); O.push([uc - r - t, v0]); }
  for (let i = 0; i <= n; i++) { I.push(P(r, i)); O.push(P(r + t, i)); } if (v0 < vs) { I.push([uc + r, v0]); O.push([uc + r + t, v0]); }
  for (let i = 0; i + 1 < I.length; i++) { const a = I[i]!, b = I[i + 1]!, c = O[i + 1]!, e = O[i]!; g.quad(f.p(a[0], a[1], d), f.p(b[0], b[1], d), f.p(c[0], c[1], d), f.p(e[0], e[1], d)); if (rim) g.quad(f.p(e[0], e[1], d), f.p(c[0], c[1], d), f.p(c[0], c[1], 0), f.p(e[0], e[1], 0)); }
  return g;
}
/** Box on a wall given in u, v, d ranges; back face left off. `skip`: l r t b (sides). */
export function slab(g: Geo, f: Face, u0: number, v0: number, u1: number, v1: number, d0: number, d1: number, skip = ''): Geo {
  g.quad(f.p(u0, v0, d1), f.p(u1, v0, d1), f.p(u1, v1, d1), f.p(u0, v1, d1));
  if (!skip.includes('l')) g.quad(f.p(u0, v0, d0), f.p(u0, v0, d1), f.p(u0, v1, d1), f.p(u0, v1, d0));
  if (!skip.includes('r')) g.quad(f.p(u1, v0, d1), f.p(u1, v0, d0), f.p(u1, v1, d0), f.p(u1, v1, d1));
  if (!skip.includes('t')) g.quad(f.p(u0, v1, d1), f.p(u1, v1, d1), f.p(u1, v1, d0), f.p(u0, v1, d0));
  if (!skip.includes('b')) g.quad(f.p(u0, v0, d0), f.p(u1, v0, d0), f.p(u1, v0, d1), f.p(u0, v0, d1));
  return g;
}

export interface WinSpec {
  glass: number; frame: number;
  /** Recess of the glass behind the wall face. */ depth: number;
  /** Frame width, 0 = none. */ t?: number;
  /** Vertical bars / horizontal bars (v positions 0..1 of the straight part). */ mullions?: number; transoms?: number[];
  /** Bar width. */ bar?: number;
  /** Material of the reveal; the wall's by default. */ reveal?: number;
}
/** Fill an opening: reveal, glass, frame, glazing bars. `lo` keeps only reveal and glass. */
export function window(g: Geo, f: Face, loop: V2[], s: WinSpec, wall: number, lo = false): Geo {
  const dg = -s.depth, t = s.t ?? 0.07;
  g.use(s.reveal ?? wall); reveal(g, f, loop, 0, dg);
  g.use(s.glass); sheet(g, f, loop, [], dg);
  if (lo) return g;
  g.use(s.frame);
  if (t > 0) { const inn = inset(loop, t); band(g, f, loop, inn, dg + 0.05); reveal(g, f, inn, dg + 0.05, dg); }
  const b = (s.bar ?? 0.05) / 2, u0 = Math.min(...loop.map((p) => p[0])), u1 = Math.max(...loop.map((p) => p[0])), v0 = Math.min(...loop.map((p) => p[1])), v1 = Math.max(...loop.map((p) => p[1]));
  const vs = Math.max(...loop.filter((p) => Math.abs(p[0] - u1) < 1e-3).map((p) => p[1]));
  const top = (u: number) => { let best = v1; for (let i = 0; i < loop.length; i++) { const a = loop[i]!, c = loop[(i + 1) % loop.length]!; if ((a[0] - u) * (c[0] - u) <= 0 && Math.abs(a[0] - c[0]) > 1e-5) { const v = a[1] + ((u - a[0]) / (c[0] - a[0])) * (c[1] - a[1]); if (v > v0 + 1e-3) best = Math.min(best, v); } } return best; };
  const m = s.mullions ?? 0;
  for (let i = 1; i <= m; i++) { const u = lerp(u0, u1, i / (m + 1)); slab(g, f, u - b, v0 + t, u + b, top(u) - t * 0.6, dg, dg + 0.045, 'tb'); }
  for (const k of s.transoms ?? []) { const v = lerp(v0, vs, k); slab(g, f, u0 + t, v - b, u1 - t, v + b, dg, dg + 0.04, 'lr'); }
  return g;
}

/** Wall panel with openings cut out; the openings themselves are filled by `window` or left to the caller. */
export function wall(g: Geo, f: Face, u0: number, v0: number, u1: number, v1: number, holes: V2[][], mat: number, d = 0): Geo {
  g.use(mat); return sheet(g, f, rect(u0, v0, u1, v1), holes, d);
}

// ---------------------------------------------------------------- sweeps

/**
 * Sweep a moulding profile [out, y] (listed bottom → top for an outward skin) along a plan path with mitred corners.
 * The outside is to the right of the walking direction (same as ring order).
 */
export function sweep(g: Geo, path: number[], closed: boolean, profile: V2[], y0 = 0, caps = true): Geo {
  const n = path.length / 2, m = profile.length, segs = closed ? n : n - 1, off: V2[] = [];
  const dir = (i: number): V2 => { const j = (i + 1) % n, dx = path[j * 2]! - path[i * 2]!, dz = path[j * 2 + 1]! - path[i * 2 + 1]!, l = Math.hypot(dx, dz) || 1; return [dx / l, dz / l]; };
  for (let i = 0; i < n; i++) {
    const a = closed || i > 0 ? dir((i + n - 1) % n) : dir(i), b = closed || i < n - 1 ? dir(i) : dir(i - 1);
    const k = 1 + a[0] * b[0] + a[1] * b[1], s = 1 / Math.max(0.3, k); off.push([(-a[1] - b[1]) * s, (a[0] + b[0]) * s]);
  }
  const P = (i: number, k: number): V3 => [path[i * 2]! + off[i]![0] * profile[k]![0], y0 + profile[k]![1], path[i * 2 + 1]! + off[i]![1] * profile[k]![0]];
  let u = 0;
  for (let i = 0; i < segs; i++) {
    const j = (i + 1) % n, L = Math.hypot(path[j * 2]! - path[i * 2]!, path[j * 2 + 1]! - path[i * 2 + 1]!); let v = 0;
    for (let k = 0; k < m - 1; k++) {
      const h = Math.hypot(profile[k + 1]![0] - profile[k]![0], profile[k + 1]![1] - profile[k]![1]); if (h < 1e-5) continue;
      g.quad(P(i, k), P(j, k), P(j, k + 1), P(i, k + 1), [[u, v], [u + L, v], [u + L, v + h], [u, v + h]]); v += h;
    }
    u += L;
  }
  if (!closed && caps) {
    for (const e of [0, 1]) {
      const i = e ? n - 1 : 0, pts = profile.map((_, k) => P(i, k)), base: V3 = [path[i * 2]!, 0, path[i * 2 + 1]!];
      for (let k = 0; k < m - 1; k++) { const a = pts[k]!, b = pts[k + 1]!, c: V3 = [base[0], b[1], base[2]], d: V3 = [base[0], a[1], base[2]]; if (Math.abs(b[1] - a[1]) < 1e-4) continue; if (e) g.quad(a, d, c, b); else g.quad(d, a, b, c); }
    }
  }
  return g;
}
/** Stock classical profiles, sized by projection p and height h. */
export const PROFILE = {
  /** Plain projecting course. */ course: (p: number, h: number): V2[] => [[0, 0], [p, 0], [p, h], [0, h]],
  /** Bed mould, corona, cyma: reads as a real cornice from the pavement. */
  cornice: (p: number, h: number): V2[] => [[0, 0], [p * 0.16, 0], [p * 0.16, h * 0.18], [p * 0.42, h * 0.36], [p * 0.42, h * 0.42], [p * 0.84, h * 0.46], [p * 0.84, h * 0.72], [p, h * 0.92], [p, h], [0, h + p * 0.06]],
  /** Water table / plinth: sloped top. */ plinth: (p: number, h: number): V2[] => [[p, 0], [p, h * 0.86], [0, h]],
  /** Architrave with two fasciae. */ architrave: (p: number, h: number): V2[] => [[0, 0], [p * 0.45, 0], [p * 0.45, h * 0.42], [p * 0.7, h * 0.42], [p * 0.7, h * 0.82], [p, h * 0.9], [p, h], [0, h]],
  /** String course with a rounded nose. */ string: (p: number, h: number): V2[] => [[0, 0], [p * 0.7, h * 0.12], [p, h * 0.42], [p * 0.92, h * 0.78], [0, h]],
};

// ---------------------------------------------------------------- solids

/** Straight beam of rectangular section w (across) × h (in the plane of `up`) between two points. */
export function beam(g: Geo, a: V3, b: V3, w: number, h = w, up: V3 = [0, 1, 0], caps = true): Geo {
  const d = v3.norm(v3.sub(b, a)); let s = v3.cross(d, up); if (v3.len(s) < 1e-4) s = v3.cross(d, [1, 0, 0]); s = v3.norm(s); const t = v3.cross(s, d);
  const c = (p: V3, i: number, j: number): V3 => [p[0] + s[0] * i * w / 2 + t[0] * j * h / 2, p[1] + s[1] * i * w / 2 + t[1] * j * h / 2, p[2] + s[2] * i * w / 2 + t[2] * j * h / 2];
  const q: [number, number][] = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  for (let k = 0; k < 4; k++) { const [i0, j0] = q[k]!, [i1, j1] = q[(k + 1) % 4]!; g.quad(c(a, i1, j1), c(a, i0, j0), c(b, i0, j0), c(b, i1, j1)); }
  if (caps) { g.quad(c(a, -1, -1), c(a, 1, -1), c(a, 1, 1), c(a, -1, 1)); g.quad(c(b, 1, -1), c(b, -1, -1), c(b, -1, 1), c(b, 1, 1)); }
  return g;
}
/** Sloping faces between two rings with the same number of points (mansards, spires, battered walls). */
export function skirt(g: Geo, a: number[], ya: number, b: number[], yb: number, smooth = false): Geo {
  const n = a.length / 2;
  if (smooth) { const rowA: V3[] = [], rowB: V3[] = []; for (let i = 0; i < n; i++) { rowA.push([a[i * 2]!, ya, a[i * 2 + 1]!]); rowB.push([b[i * 2]!, yb, b[i * 2 + 1]!]); } return g.loft([rowA, rowB], { closed: true }); }
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n, A: V3 = [a[i * 2]!, ya, a[i * 2 + 1]!], B: V3 = [a[j * 2]!, ya, a[j * 2 + 1]!], C: V3 = [b[j * 2]!, yb, b[j * 2 + 1]!], D: V3 = [b[i * 2]!, yb, b[i * 2 + 1]!];
    if (v3.len(v3.sub(C, D)) < 1e-4) { if (v3.len(v3.sub(A, B)) > 1e-4) g.face3(A, B, C); } else if (v3.len(v3.sub(A, B)) > 1e-4) g.quad(A, B, C, D);
  }
  return g;
}
/** Hipped roof over an axis-aligned rectangle; ridge along the longer side. `flat` leaves a level top that far below the apex (0..1). */
export function hip(g: Geo, x0: number, z0: number, x1: number, z1: number, y: number, h: number, flat = 0): Geo {
  const w = x1 - x0, d = z1 - z0, k = (Math.min(w, d) / 2) * (1 - flat), top = ringRect(x0 + k, z0 + k, x1 - k, z1 - k);
  skirt(g, ringRect(x0, z0, x1, z1), y, top, y + h); if (flat > 0) g.cap(top, y + h); return g;
}
/** Gable roof standing on a face: ridge runs into the building for `depth`, gable `rise` above v. Returns slopes only. */
export function gableSlopes(g: Geo, f: Face, u0: number, u1: number, v: number, rise: number, d0: number, d1: number, over = 0): Geo {
  const um = (u0 + u1) / 2, k = rise / ((u1 - u0) / 2); if (d0 < d1) [d0, d1] = [d1, d0]; // from the front to the back, whichever way round they come: otherwise the tiles face the attic
  g.quad(f.p(u0 - over, v - over * k, d1), f.p(u0 - over, v - over * k, d0), f.p(um, v + rise, d0), f.p(um, v + rise, d1));
  g.quad(f.p(u1 + over, v - over * k, d0), f.p(u1 + over, v - over * k, d1), f.p(um, v + rise, d1), f.p(um, v + rise, d0)); return g;
}

export interface ColumnSpec { segs?: number; base?: boolean; capital?: 'tuscan' | 'ionic' | 'corinthian' | 'none'; /** plinth size factor */ plinth?: number; lo?: boolean; taper?: number }
/** Classical column, r = lower shaft radius, total height y0→y1 including base and capital. */
export function column(g: Geo, x: number, z: number, y0: number, y1: number, r: number, s: ColumnSpec = {}): Geo {
  const segs = s.segs ?? 24, tp = s.taper ?? 0.84, hb = s.base === false ? 0 : r, cap = s.capital ?? 'tuscan', hc = cap === 'none' ? 0 : cap === 'corinthian' ? r * 2.3 : r * 1.05, pl = (s.plinth ?? 1.36) * r;
  if (hb) {
    g.box(x, y0 + hb * 0.21, z, pl * 2, hb * 0.42, pl * 2, 'y');
    if (!s.lo) g.lathe(x, z, [[r * 1.3, y0 + hb * 0.42], [r * 1.36, y0 + hb * 0.55], [r * 1.3, y0 + hb * 0.68], [r * 1.12, y0 + hb * 0.72], [r * 1.12, y0 + hb * 0.72], [r * 1.12, y0 + hb * 0.78], [r * 1.18, y0 + hb * 0.86], [r * 1.12, y0 + hb * 0.94], [r, y0 + hb]], segs);
    else g.lathe(x, z, [[r * 1.3, y0 + hb * 0.42], [r, y0 + hb]], segs);
  }
  const a = y0 + hb, b = y1 - hc, sh: V2[] = [];
  const nS = s.lo ? 1 : 4; for (let i = 0; i <= nS; i++) { const t = i / nS; sh.push([r * lerp(1, tp, t < 0.3 ? t * 0.35 : 0.105 + ((t - 0.3) / 0.7) * 0.895), lerp(a, b, t)]); }
  g.lathe(x, z, sh, segs);
  const rt = r * tp;
  if (cap === 'tuscan' || cap === 'ionic') {
    if (!s.lo) g.lathe(x, z, [[rt * 1.1, b], [rt * 1.1, b], [rt * 1.12, b + hc * 0.08], [rt * 1.02, b + hc * 0.1], [rt * 1.02, b + hc * 0.1], [rt * 1.02, b + hc * 0.36], [rt * 1.02, b + hc * 0.36], [rt * 1.14, b + hc * 0.42], [rt * 1.34, b + hc * 0.6], [rt * 1.4, b + hc * 0.66]], segs);
    else g.lathe(x, z, [[rt, b], [rt * 1.38, b + hc * 0.66]], segs);
    g.box(x, y1 - hc * 0.17, z, rt * 2.86, hc * 0.34, rt * 2.86);
    if (cap === 'ionic' && !s.lo) for (const e of [-1, 1]) for (const q of [-1, 1]) g.cylinder([x + e * rt * 1.28, b + hc * 0.42, z + q * rt * 1.32], [x + e * rt * 1.28, b + hc * 0.42, z], rt * 0.42, rt * 0.36, 10);
  } else if (cap === 'corinthian') {
    g.lathe(x, z, [[rt * 1.12, b], [rt * 1.02, b + hc * 0.05], [rt * 1.02, b + hc * 0.06], [rt * 1.06, b + hc * 0.4], [rt * 1.2, b + hc * 0.7], [rt * 1.48, b + hc * 0.88]], segs);
    g.box(x, y1 - hc * 0.06, z, rt * 2.9, hc * 0.12, rt * 2.9);
    if (!s.lo) for (let row = 0; row < 2; row++) for (let i = 0; i < 8; i++) { // two rows of curling leaves
      const an = ((i + row * 0.5) / 8) * TAU, c = Math.cos(an), q = Math.sin(an), w = rt * 0.36, h0 = b + hc * (0.06 + row * 0.3), h1 = h0 + hc * 0.36;
      const P = (rr: number, y: number, e: number): V3 => [x + c * rr - q * e, y, z + q * rr + c * e];
      g.quad2(P(rt * 1.06, h0, w), P(rt * 1.06, h0, -w), P(rt * 1.2, h1 - hc * 0.05, -w * 0.8), P(rt * 1.2, h1 - hc * 0.05, w * 0.8)); g.quad2(P(rt * 1.2, h1 - hc * 0.05, w * 0.8), P(rt * 1.2, h1 - hc * 0.05, -w * 0.8), P(rt * 1.46, h1, -w * 0.35), P(rt * 1.46, h1, w * 0.35));
    }
  }
  return g;
}

/** Flight of steps rising towards the wall: the bottom riser is `n·tread` out from depth d0. */
export function steps(g: Geo, f: Face, u0: number, u1: number, v0: number, n: number, rise: number, tread: number, d0 = 0, sides = true): Geo {
  for (let i = 0; i < n; i++) {
    const d = d0 + (n - i) * tread, v = v0 + i * rise, back = d0 + (n - i - 1) * tread;
    g.quad(f.p(u0, v, d), f.p(u1, v, d), f.p(u1, v + rise, d), f.p(u0, v + rise, d)); g.quad(f.p(u0, v + rise, d), f.p(u1, v + rise, d), f.p(u1, v + rise, i === n - 1 ? d0 : back), f.p(u0, v + rise, i === n - 1 ? d0 : back));
    if (sides) { g.quad(f.p(u0, v0, d - tread), f.p(u0, v0, d), f.p(u0, v + rise, d), f.p(u0, v + rise, d - tread)); g.quad(f.p(u1, v0, d), f.p(u1, v0, d - tread), f.p(u1, v + rise, d - tread), f.p(u1, v + rise, d)); }
  }
  return g;
}

/** Stone balustrade: rail, plinth, turned balusters, dies every `pier` metres. Path as in `sweep`. */
export function balustrade(g: Geo, path: number[], closed: boolean, y: number, h: number, t: number, o: { gap?: number; pier?: number; lo?: boolean } = {}): Geo {
  const { gap = h * 0.36, pier = 5, lo = false } = o, n = path.length / 2, segs = closed ? n : n - 1;
  for (let i = 0; i < segs; i++) {
    const j = (i + 1) % n, f = Face.from(path[i * 2]!, path[i * 2 + 1]!, path[j * 2]!, path[j * 2 + 1]!, y);
    if (f.len < 0.3) continue;
    const beamAt = (v0: number, v1: number, w: number) => { const e = w / 2; slab(g, f, 0, v0, f.len, v1, -e, e, 'lr'); g.quad(f.p(f.len, v0, -e), f.p(0, v0, -e), f.p(0, v1, -e), f.p(f.len, v1, -e)); };
    beamAt(0, h * 0.16, t); beamAt(h * 0.84, h, t * 1.1);
    const np = Math.max(1, Math.round(f.len / pier)), pw = t * 1.05;
    for (let k = 0; k <= np; k++) { const u = clamp((k / np) * f.len, pw / 2, f.len - pw / 2); const c = f.p(u, h * 0.5, 0); const b = new Geo(); b.use(g.mat[g.mat.length - 1]!); b.box(0, 0, 0, pw, h * 0.68, t, 'yY'); g.append(b, [f.ux, 0, f.uz, 0, 0, 1, 0, 0, f.nx, 0, f.nz, 0, c[0], c[1], c[2], 1]); }
    if (lo) { const e = t * 0.12; const q = (a: number, b: number) => { g.quad(f.p(a, h * 0.16, e), f.p(b, h * 0.16, e), f.p(b, h * 0.84, e), f.p(a, h * 0.84, e)); g.quad(f.p(b, h * 0.16, -e), f.p(a, h * 0.16, -e), f.p(a, h * 0.84, -e), f.p(b, h * 0.84, -e)); }; q(0, f.len); continue; }
    for (let k = 0; k < np; k++) {
      const a = (k / np) * f.len + pw / 2, b = ((k + 1) / np) * f.len - pw / 2, nb = Math.max(1, Math.floor((b - a) / gap));
      for (let q = 0; q < nb; q++) { const p = f.p(lerp(a, b, (q + 0.5) / nb), 0, 0), r = gap * 0.32; g.lathe(p[0], p[2], [[r * 0.75, y + h * 0.16], [r * 1.15, y + h * 0.36], [r * 0.55, y + h * 0.66], [r * 0.85, y + h * 0.84]], 5); }
    }
  }
  return g;
}

/** Steel guard rail: posts and horizontal bars (or glass infill). */
export function rail(g: Geo, path: V3[], h: number, o: { every?: number; r?: number; bars?: number; glass?: number; metal: number }): Geo {
  const { every = 1.8, r = 0.025, bars = 1, glass, metal } = o;
  for (let i = 0; i + 1 < path.length; i++) {
    const a = path[i]!, b = path[i + 1]!, L = v3.len(v3.sub(b, a)), n = Math.max(1, Math.round(L / every)); g.use(metal);
    for (let k = 0; k <= bars; k++) { const t = h * (1 - (k / (bars + 1)) * 0.95); beam(g, [a[0], a[1] + t, a[2]], [b[0], b[1] + t, b[2]], k ? r * 1.2 : r * 2.4, k ? r * 1.2 : r * 2, [0, 1, 0], false); }
    for (let k = i ? 1 : 0; k <= n; k++) { const p = v3.lerp(a, b, k / n); g.box(p[0], p[1] + h / 2, p[2], r * 1.8, h, r * 1.8, 'yY'); }
    if (glass !== undefined) { g.use(glass); g.quad2([a[0], a[1] + 0.08, a[2]], [b[0], b[1] + 0.08, b[2]], [b[0], b[1] + h * 0.93, b[2]], [a[0], a[1] + h * 0.93, a[2]]); }
  }
  return g;
}

// ---------------------------------------------------------------- lettering

/** Skeleton font on a 1-high cell: every glyph is a list of polylines, `w` its advance width. Plain geometric sans, no brand artwork. */
const A = (cx: number, cy: number, rx: number, ry: number, a0: number, a1: number, n = 8): V2[] => Array.from({ length: n + 1 }, (_, i) => { const a = (a0 + ((a1 - a0) * i) / n) * D2R; return [cx + Math.cos(a) * rx, cy + Math.sin(a) * ry] as V2; });
const GLYPH: Record<string, { w: number; s: V2[][] }> = {
  A: { w: 0.72, s: [[[0, 0], [0.36, 1], [0.72, 0]], [[0.14, 0.34], [0.58, 0.34]]] },
  B: { w: 0.58, s: [[[0, 0.52], [0.3, 0.52], ...A(0.3, 0.76, 0.24, 0.24, -90, 90, 6), [0, 1], [0, 0], [0.32, 0], ...A(0.32, 0.26, 0.26, 0.26, -90, 90, 6), [0, 0.52]]] },
  C: { w: 0.7, s: [A(0.4, 0.5, 0.4, 0.5, 48, 312, 14)] },
  D: { w: 0.66, s: [[[0, 0], [0.24, 0], ...A(0.24, 0.5, 0.42, 0.5, -90, 90, 10), [0, 1], [0, 0]]] },
  E: { w: 0.52, s: [[[0.52, 1], [0, 1], [0, 0], [0.52, 0]], [[0, 0.52], [0.44, 0.52]]] },
  F: { w: 0.5, s: [[[0.5, 1], [0, 1], [0, 0]], [[0, 0.52], [0.42, 0.52]]] },
  G: { w: 0.74, s: [[...A(0.4, 0.5, 0.4, 0.5, 48, 330, 14), [0.76, 0.46], [0.46, 0.46]]] },
  H: { w: 0.64, s: [[[0, 0], [0, 1]], [[0.64, 0], [0.64, 1]], [[0, 0.52], [0.64, 0.52]]] },
  I: { w: 0.0, s: [[[0, 0], [0, 1]]] },
  J: { w: 0.44, s: [[...A(0.2, 0.22, 0.22, 0.22, 200, 360, 6), [0.42, 1]]] },
  K: { w: 0.62, s: [[[0, 0], [0, 1]], [[0.58, 1], [0, 0.42]], [[0.2, 0.62], [0.62, 0]]] },
  L: { w: 0.48, s: [[[0, 1], [0, 0], [0.48, 0]]] },
  M: { w: 0.8, s: [[[0, 0], [0.06, 1], [0.4, 0.22], [0.74, 1], [0.8, 0]]] },
  N: { w: 0.64, s: [[[0, 0], [0, 1], [0.64, 0], [0.64, 1]]] },
  O: { w: 0.82, s: [A(0.41, 0.5, 0.41, 0.5, 90, 450, 20)] },
  P: { w: 0.56, s: [[[0, 0], [0, 1], [0.3, 1], ...A(0.3, 0.73, 0.27, 0.27, 90, -90, 7), [0, 0.46]]] },
  Q: { w: 0.82, s: [A(0.41, 0.5, 0.41, 0.5, 90, 450, 20), [[0.5, 0.26], [0.82, -0.04]]] },
  R: { w: 0.58, s: [[[0, 0], [0, 1], [0.3, 1], ...A(0.3, 0.74, 0.26, 0.26, 90, -90, 7), [0, 0.48]], [[0.28, 0.48], [0.58, 0]]] },
  S: { w: 0.54, s: [[...A(0.28, 0.75, 0.25, 0.25, 35, 270, 9), ...A(0.27, 0.26, 0.27, 0.26, 80, -145, 9)]] },
  T: { w: 0.62, s: [[[0, 1], [0.62, 1]], [[0.31, 1], [0.31, 0]]] },
  U: { w: 0.62, s: [[[0, 1], [0, 0.31], ...A(0.31, 0.31, 0.31, 0.31, 180, 360, 9), [0.62, 1]]] },
  V: { w: 0.68, s: [[[0, 1], [0.34, 0], [0.68, 1]]] },
  W: { w: 1.0, s: [[[0, 1], [0.24, 0], [0.5, 0.86], [0.76, 0], [1.0, 1]]] },
  X: { w: 0.64, s: [[[0, 0], [0.64, 1]], [[0, 1], [0.64, 0]]] },
  Y: { w: 0.66, s: [[[0, 1], [0.33, 0.46], [0.66, 1]], [[0.33, 0.46], [0.33, 0]]] },
  Z: { w: 0.58, s: [[[0, 1], [0.58, 1], [0, 0], [0.58, 0]]] },
  '0': { w: 0.6, s: [A(0.3, 0.5, 0.3, 0.5, 90, 450, 16)] }, '1': { w: 0.26, s: [[[0, 0.8], [0.26, 1], [0.26, 0]]] },
  '2': { w: 0.54, s: [[...A(0.27, 0.73, 0.27, 0.27, 160, -30, 8), [0, 0], [0.54, 0]]] }, '3': { w: 0.54, s: [[...A(0.26, 0.75, 0.24, 0.25, 150, -90, 8), ...A(0.26, 0.26, 0.28, 0.26, 90, -150, 9)]] },
  '4': { w: 0.6, s: [[[0.44, 0], [0.44, 1], [0, 0.28], [0.6, 0.28]]] }, '5': { w: 0.54, s: [[[0.5, 1], [0.08, 1], [0.04, 0.56], ...A(0.26, 0.32, 0.28, 0.32, 110, -140, 10)]] },
  '6': { w: 0.56, s: [[...A(0.34, 0.6, 0.34, 0.4, 70, 180, 7), ...A(0.28, 0.29, 0.28, 0.29, 180, -180, 14)]] }, '7': { w: 0.54, s: [[[0, 1], [0.54, 1], [0.18, 0]]] },
  '8': { w: 0.56, s: [A(0.28, 0.76, 0.23, 0.24, -90, 270, 12), A(0.28, 0.27, 0.28, 0.27, 90, 450, 14)] }, '9': { w: 0.56, s: [[...A(0.28, 0.71, 0.28, 0.29, 0, 360, 14), ...A(0.22, 0.4, 0.34, 0.4, 0, -110, 7)]] },
  '&': { w: 0.7, s: [[[0.68, 0], [0.18, 0.66], ...A(0.32, 0.8, 0.17, 0.2, 200, -20, 7), [0.14, 0.42], ...A(0.26, 0.25, 0.26, 0.25, 130, 330, 8), [0.68, 0.42]]] },
  '.': { w: 0.02, s: [[[0, 0], [0.02, 0]]] }, "'": { w: 0.0, s: [[[0, 1], [0, 0.8]]] }, '-': { w: 0.32, s: [[[0, 0.48], [0.32, 0.48]]] }, '/': { w: 0.4, s: [[[0, 0], [0.4, 1]]] },
};
export function textWidth(t: string, h: number, weight = 0.15, track = 0.16, sx = 1): number {
  let w = 0; for (const c of t.toUpperCase()) w += c === ' ' ? 0.42 : (GLYPH[c]?.w ?? 0.5) * sx + weight + track; return (w - track) * h;
}
/** Cut a polygon off flat above and below. */
const between = (ring: V2[], lo: number, hi: number): V2[] => {
  for (const [y, s] of [[lo, 1], [hi, -1]] as const) { const out: V2[] = [], inside = (p: V2) => (p[1] - y) * s >= -1e-7; ring.forEach((q, i) => { const p = ring[(i || ring.length) - 1]!; if (inside(p) !== inside(q)) { const t = (y - p[1]) / (q[1] - p[1]); out.push([p[0] + (q[0] - p[0]) * t, y]); } if (inside(q)) out.push(q); }); ring = out; }
  return ring;
};
/** Flat or raised lettering on a face. (u, v) = lower left (or centre with `center`), h = cap height, depth = projection of the letters. */
export function text(g: Geo, f: Face, t: string, u: number, v: number, h: number, o: { weight?: number; track?: number; depth?: number; d?: number; center?: boolean; side?: number; face?: number; /** horizontal squeeze of the letter skeletons */ sx?: number } = {}): Geo {
  const { weight = 0.15, track = 0.16, depth = 0, d = 0.01, center = false, side, face, sx = 1 } = o; const hw = weight / 2; let x = center ? u - textWidth(t, h, weight, track, sx) / 2 : u;
  for (const ch of t.toUpperCase()) {
    if (ch === ' ') { x += 0.42 * h; continue; }
    const gl = GLYPH[ch]; if (!gl) { x += 0.5 * h; continue; }
    // strokes sit inside the cap height: shrink the skeleton by half the stroke
    const S = (p: V2): V2 => [x + (p[0] * sx + hw) * h, v + (hw + p[1] * (1 - weight)) * h];
    const lo = v, hi = v + h;
    for (const pl of gl.s) {
      const P = pl.map(S).filter((p, i, a) => i === 0 || Math.hypot(p[0] - a[i - 1]![0], p[1] - a[i - 1]![1]) > h * 0.012), n = P.length; if (n < 2) continue;
      const loop = Math.hypot(P[0]![0] - P[n - 1]![0], P[0]![1] - P[n - 1]![1]) < h * 0.02, L: V2[] = [], R: V2[] = [], r = hw * h;
      for (let i = 0; i < n; i++) {
        const a = P[i > 0 ? i - 1 : loop ? n - 2 : 0]!, b = P[i]!, c = P[i < n - 1 ? i + 1 : loop ? 1 : n - 1]!;
        let e0: V2 = [b[0] - a[0], b[1] - a[1]], e1: V2 = [c[0] - b[0], c[1] - b[1]]; const l0 = Math.hypot(...e0), l1 = Math.hypot(...e1);
        e0 = l0 > 1e-6 ? [e0[0] / l0, e0[1] / l0] : [e1[0] / l1, e1[1] / l1]; e1 = l1 > 1e-6 ? [e1[0] / l1, e1[1] / l1] : e0;
        // pointed corners at the top or bottom, as in N or A, and slanted ends run on and are then cut off flat
        const edge = !loop && (Math.abs(b[1] - lo - r) < 1e-4 || Math.abs(hi - b[1] - r) < 1e-4), k = Math.max(edge ? 0.06 : 0.36, 1 + e0[0] * e1[0] + e0[1] * e1[1]), nx = (-e0[1] - e1[1]) / k, ny = (e0[0] + e1[0]) / k;
        // square caps on free ends
        const free = loop ? 0 : i === 0 ? -1 : i === n - 1 ? 1 : 0, ex = free * r * (edge && Math.abs(e1[1]) > 0.3 ? (1 + Math.abs(e1[0])) / Math.abs(e1[1]) : 1);
        L.push([b[0] + nx * r + e1[0] * ex, b[1] + ny * r + e1[1] * ex]); R.push([b[0] - nx * r + e1[0] * ex, b[1] - ny * r + e1[1] * ex]);
      }
      if (face !== undefined) g.use(face);
      for (let i = 0; i < n - 1; i++) {
        const a = R[i]!, b = R[i + 1]!, c = L[i + 1]!, e = L[i]!, ar = (p: V2, q: V2, r: V2) => (q[0] - p[0]) * (r[1] - p[1]) - (r[0] - p[0]) * (q[1] - p[1]), Q = (p: V2) => f.p(p[0], p[1], d + depth);
        const cut = [a, b, c, e].some((q) => q[1] < lo - 1e-6 || q[1] > hi + 1e-6), tri = (p: V2, q: V2, r: V2) => { const m = between([p, q, r], lo, hi); for (let j = 2; j < m.length; j++) if (ar(m[0]!, m[j - 1]!, m[j]!) > 1e-6) g.face3(Q(m[0]!), Q(m[j - 1]!), Q(m[j]!)); };
        if (!cut && ar(a, b, c) > 0 && ar(a, c, e) > 0) g.quad(Q(a), Q(b), Q(c), Q(e)); else { if (ar(a, b, c) > 1e-6) tri(a, b, c); if (ar(a, c, e) > 1e-6) tri(a, c, e); }
      }
      if (depth > 0) {
        if (side !== undefined) g.use(side);
        const wall = (a: V2, b: V2) => { if (Math.hypot(b[0] - a[0], b[1] - a[1]) > 1e-5) g.quad(f.p(a[0], a[1], d), f.p(b[0], b[1], d), f.p(b[0], b[1], d + depth), f.p(a[0], a[1], d + depth)); };
        if (loop) for (let i = 0; i < n - 1; i++) { wall(R[i]!, R[i + 1]!); wall(L[i + 1]!, L[i]!); } else { const ring = between([...R, ...L.reverse()], lo, hi); ring.forEach((q, i) => wall(q, ring[(i + 1) % ring.length]!)); }
      }
    }
    x += (gl.w * sx + weight + track) * h;
  }
  return g;
}

// ---------------------------------------------------------------- doors

/** Row of glazed or panelled door leaves in a frame, standing in panel space on v = 0. */
export function doors(g: Geo, f: Face, u0: number, u1: number, h: number, leaves: number, o: { frame: number; glass: number; pull: number; d?: number; rail?: number; panel?: number; transom?: number; /** Flat frames and one pull: for long banks of doors. */ lite?: boolean }): Geo {
  const { frame, glass, pull, d = 0, rail: rl = 0.09, panel = 0, transom = 0, lite = false } = o, w = (u1 - u0) / leaves, hd = h - transom;
  if (lite) {
    g.use(glass); g.quad(f.p(u0, 0, d), f.p(u1, 0, d), f.p(u1, h, d), f.p(u0, h, d)); g.use(frame);
    for (let i = 0; i <= leaves; i++) { const u = clamp(u0 + i * w, u0 + rl / 2, u1 - rl / 2); slab(g, f, u - rl * 0.62, 0, u + rl * 0.62, h, d, d + 0.05, 'tb'); }
    slab(g, f, u0, 0.01, u1, 0.2 + panel, d, d + 0.04, 'lrb'); slab(g, f, u0, hd - rl, u1, hd + (transom ? 0.05 : 0), d, d + 0.055, 'lr'); if (transom) slab(g, f, u0, h - 0.07, u1, h, d, d + 0.05, 'lrt');
    g.use(pull); for (let i = 0; i < leaves; i++) { const pu = i % 2 ? u0 + i * w + rl * 1.3 : u0 + (i + 1) * w - rl * 1.3; slab(g, f, pu - 0.014, 0.85, pu + 0.014, 1.35, d + 0.05, d + 0.08, 'tb'); }
    return g;
  }
  for (let i = 0; i < leaves; i++) {
    const a = u0 + i * w + 0.012, b = a + w - 0.024;
    g.use(glass); g.quad(f.p(a, 0, d), f.p(b, 0, d), f.p(b, h, d), f.p(a, h, d));
    g.use(frame); slab(g, f, a, 0.01, a + rl, hd, d, d + 0.045); slab(g, f, b - rl, 0.01, b, hd, d, d + 0.045); slab(g, f, a + rl, 0.01, b - rl, 0.24 + panel, d, d + 0.045, 'lr'); slab(g, f, a + rl, hd - rl, b - rl, hd, d, d + 0.045, 'lr');
    if (transom > 0) slab(g, f, a, hd, b, hd + 0.07, d, d + 0.06, 'lr');
    g.use(pull); const pu = i % 2 ? a + rl * 0.5 : b - rl * 0.5; slab(g, f, pu - 0.014, 0.85, pu + 0.014, 1.35, d + 0.07, d + 0.095); slab(g, f, pu - 0.01, 0.9, pu + 0.01, 0.93, d + 0.045, d + 0.07); slab(g, f, pu - 0.01, 1.27, pu + 0.01, 1.3, d + 0.045, d + 0.07);
  }
  return g;
}

/** The hands of a clock in the wall `f`, the middle of its dial at (u, v): both are drawn as they point at twelve, and then follow the time of the city. */
export function hands(g: Geo, f: Face, u: number, v: number, hour: () => void, minute: () => void): void {
  for (const [rate, draw] of [[1, hour], [12, minute]] as const) { g.beginPart({ kind: 'hand', pivot: f.p(u, v), radius: Math.atan2(f.nz, f.nx), rate }); draw(); g.endPart(); }
}

/** Drop zero-area triangles (poles, collapsed corners) before the mesh leaves the workshop. */
export function clean(g: Geo): Geo {
  const P = g.pos, out: number[] = [];
  for (let t = 0; t < g.idx.length; t += 3) {
    const a = g.idx[t]! * 3, b = g.idx[t + 1]! * 3, c = g.idx[t + 2]! * 3, ux = P[b]! - P[a]!, uy = P[b + 1]! - P[a + 1]!, uz = P[b + 2]! - P[a + 2]!, vx = P[c]! - P[a]!, vy = P[c + 1]! - P[a + 1]!, vz = P[c + 2]! - P[a + 2]!;
    if (Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) > 1e-8) out.push(a / 3, b / 3, c / 3);
  }
  g.idx = out; return g;
}

/** Place copies of a prototype. */
export function place(g: Geo, proto: Geo, ms: M4[]): Geo { for (const m of ms) g.append(proto, m); return g; }
/** Smallest-surprise interpolation through sorted [x, y] knots (monotone cubic). */
export function curve(k: V2[]): (x: number) => number {
  const n = k.length, d: number[] = [], m: number[] = [];
  for (let i = 0; i < n - 1; i++) d.push((k[i + 1]![1] - k[i]![1]) / (k[i + 1]![0] - k[i]![0]));
  m[0] = d[0]!; m[n - 1] = d[n - 2]!; for (let i = 1; i < n - 1; i++) m[i] = d[i - 1]! * d[i]! <= 0 ? 0 : (2 * d[i - 1]! * d[i]!) / (d[i - 1]! + d[i]!);
  return (x) => {
    let i = 0; while (i < n - 2 && x > k[i + 1]![0]) i++;
    const h = k[i + 1]![0] - k[i]![0], t = clamp((x - k[i]![0]) / h), t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * k[i]![1] + (t3 - 2 * t2 + t) * h * m[i]! + (-2 * t3 + 3 * t2) * k[i + 1]![1] + (t3 - t2) * h * m[i + 1]!;
  };
}
export { v3, m4 };
