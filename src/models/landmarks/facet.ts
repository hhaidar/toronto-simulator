/**
 * Flat pieces that lean: folded metal shells, tilted glass, lawns and ramps between points of different height.
 * kit.ts builds on upright walls (`Face`); this file does the same for any plane.
 */
import earcut from 'earcut';
import { Geo, rng, type V2, type V3 } from '../../core/geo.ts';
import { inset, v3 } from './kit.ts';

/** Normal of a polygon in space (Newell), pointing to the side from which its points run counter-clockwise. */
export function normalOf(p: V3[]): V3 { let x = 0, y = 0, z = 0; p.forEach((a, i) => { const b = p[(i + 1) % p.length]!; x += (a[1] - b[1]) * (a[2] + b[2]); y += (a[2] - b[2]) * (a[0] + b[0]); z += (a[0] - b[0]) * (a[1] + b[1]); }); return v3.norm([x, y, z]); }
const area2 = (l: V2[]): number => { let s = 0; l.forEach((p, i) => { const q = l[(i + 1) % l.length]!; s += p[0] * q[1] - q[0] * p[1]; }); return s / 2; };

/** A plane polygon, seen from the side `hint` points to: u runs level to the viewer's right, v up the slope, d off the surface. */
export class Facet {
  readonly U: V3; readonly V: V3; readonly n: V3; readonly pts: V2[];
  constructor(readonly corners: V3[], hint: V3, readonly o: V3 = corners[0]!, along?: V3) {
    let n = normalOf(corners); const flip = v3.dot(n, hint) < 0; if (flip) n = v3.scale(n, -1);
    const side: V3 = along ?? (Math.abs(n[1]) > 0.985 ? [1, 0, 0] : v3.cross([0, 1, 0], n)); this.U = v3.norm(v3.sub(side, v3.scale(n, v3.dot(side, n)))); this.n = n; this.V = v3.cross(n, this.U);
    this.pts = (flip ? corners.slice().reverse() : corners).map((p) => this.uv(p));
  }
  uv(p: V3): V2 { const q = v3.sub(p, this.o); return [v3.dot(q, this.U), v3.dot(q, this.V)]; }
  p(u: number, v: number, d = 0): V3 { const { o, U, V, n } = this; return [o[0] + U[0] * u + V[0] * v + n[0] * d, o[1] + U[1] * u + V[1] * v + n[1] * d, o[2] + U[2] * u + V[2] * v + n[2] * d]; }
  /** How far its corners stray from the plane; for checking a design. */
  get warp(): number { return Math.max(...this.corners.map((p) => Math.abs(v3.dot(v3.sub(p, this.o), this.n)))); }
}

/** Filled polygon on a facet at depth d. */
export function fill(g: Geo, f: Facet, loop: V2[] = f.pts, d = 0, holes: V2[][] = []): Geo {
  const all = loop.slice(), at: number[] = []; for (const h of holes) { at.push(all.length); all.push(...h); }
  const t = earcut(all.flat(), at, 2), b = g.vertexCount; for (const p of all) g.v(f.p(p[0], p[1], d), f.n, p[0], p[1]);
  for (let i = 0; i < t.length; i += 3) { const [i0, i1, i2] = [t[i]!, t[i + 1]!, t[i + 2]!], A = all[i0]!, B = all[i1]!, C = all[i2]!; if ((B[0] - A[0]) * (C[1] - A[1]) - (C[0] - A[0]) * (B[1] - A[1]) > 0) g.tri(b + i0, b + i1, b + i2); else g.tri(b + i0, b + i2, b + i1); }
  return g;
}
/** A plate standing off the facet: its face at d1 and its edges back to d0. */
export function plate(g: Geo, f: Facet, loop: V2[], d0: number, d1: number): Geo {
  loop.forEach((a, i) => { const b = loop[(i + 1) % loop.length]!; if (Math.hypot(b[0] - a[0], b[1] - a[1]) > 1e-4) g.quad(f.p(b[0], b[1], d1), f.p(a[0], a[1], d1), f.p(a[0], a[1], d0), f.p(b[0], b[1], d0)); }); return fill(g, f, loop, d1);
}
/** The part of `poly` inside the convex loop `by` (both counter-clockwise). */
export function clip(poly: V2[], by: V2[]): V2[] {
  let out = poly;
  for (let i = 0; i < by.length && out.length; i++) {
    const a = by[i]!, b = by[(i + 1) % by.length]!, side = (p: V2) => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]), src = out; out = [];
    src.forEach((q, k) => { const p = src[(k || src.length) - 1]!, sp = side(p), sq = side(q); if (sp >= 0 !== sq >= 0) { const t = sp / (sp - sq); out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); } if (sq >= 0) out.push(q); });
  }
  return out.filter((p, i) => { const q = out[(i + 1) % out.length]!; return Math.hypot(p[0] - q[0], p[1] - q[1]) > 1e-3; });
}

export interface PanelSpec {
  /** Usual panel, across × up. */ w: number; h: number; /** Open joint between two panels. */ gap?: number; /** How far they stand off the wall behind. */ d?: number;
  /** 0 = joints line up from row to row, 0.5 = brickwork. */ stagger?: number; /** How much widths differ, 0…0.9. */ jitter?: number; seed: number;
  /** Material of a panel: two random numbers, its place on the facet. */ mat: (r: number, u: number, v: number, q: number) => number;
}
/** Rows of thin panels over a facet, cut at its edges. `parts` are convex; several parts of one facet share their joints. */
export function panels(g: Geo, f: Facet, s: PanelSpec, parts: V2[][] = [f.pts]): Geo {
  const { w, h, gap = 0.024, d = 0.03, stagger = 0.5, jitter = 0.5, seed } = s, dice = (i: number, j: number, k: number) => rng((seed * 7919 + i * 92821 + j * 68917 + k * 311) | 0)();
  for (const part of parts) {
    const us = part.map((p) => p[0]), vs = part.map((p) => p[1]), j0 = Math.floor(Math.min(...vs) / h), j1 = Math.ceil(Math.max(...vs) / h);
    for (let j = j0; j < j1; j++) {
      const off = stagger * (j & 1) * w, x = (i: number) => i * w + off + (dice(i, j, 1) - 0.5) * jitter * w, i0 = Math.floor((Math.min(...us) - off) / w) - 1, i1 = Math.ceil((Math.max(...us) - off) / w) + 1;
      for (let i = i0; i < i1; i++) {
        const u0 = x(i), u1 = x(i + 1), cell = clip([[u0, j * h], [u1, j * h], [u1, (j + 1) * h], [u0, (j + 1) * h]], part); if (cell.length < 3 || area2(cell) < 0.03) continue;
        const loop = inset(cell, gap / 2); if (area2(loop) < 0.02) continue; g.use(s.mat(dice(i, j, 2), (u0 + u1) / 2, (j + 0.5) * h, dice(i, j, 3)));
        const b = g.vertexCount; for (const p of loop) g.v(f.p(p[0], p[1], d), f.n, p[0], p[1]); for (let k = 2; k < loop.length; k++) g.tri(b, b + k - 1, b + k);
      }
    }
  }
  return g;
}
/** Curtain wall on a (convex) facet: glass, and posts and rails standing on it. */
export function glaze(g: Geo, f: Facet, o: { /** Without it the panes stay open and show the room behind; the bars then have backs. */ glass?: number; bar: number; du: number; dv?: number; t?: number; out?: number; u0?: number; v0?: number }): Geo {
  const { glass, bar, du, dv = 0, t = 0.06, out = 0.09, u0 = 0, v0 = 0 } = o, us = f.pts.map((p) => p[0]), vs = f.pts.map((p) => p[1]), [a, b, c, e] = [Math.min(...us), Math.max(...us), Math.min(...vs), Math.max(...vs)]; if (glass !== undefined) { g.use(glass); fill(g, f); } g.use(bar); const b0 = glass === undefined ? -0.06 : 0, rear = v3.scale(f.n, -1);
  const strip = (l: V2[], d: number) => { const q = clip(l, f.pts); if (q.length > 2 && area2(q) > 0.004) { plate(g, f, q, b0, d); if (b0) fill(g, new Facet(q.map(([u, v]) => f.p(u, v, b0)), rear)); } };
  for (let u = u0 + Math.ceil((a - u0) / du) * du; u < b; u += du) strip([[u - t / 2, c], [u + t / 2, c], [u + t / 2, e], [u - t / 2, e]], out);
  if (dv) for (let v = v0 + Math.ceil((c - v0) / dv) * dv; v < e; v += dv) strip([[a, v - t / 2], [b, v - t / 2], [b, v + t / 2], [a, v + t / 2]], out * 0.7);
  return g;
}

/** Ground through points of different height: paving, lawn, soil. Seen from above, or from below as a ceiling. */
export function field(g: Geo, pts: V3[], holes: V3[][] = [], ceiling = false): Geo {
  const all = pts.slice(), at: number[] = []; for (const h of holes) { at.push(all.length); all.push(...h); } let n = normalOf(pts); if (n[1] < 0 !== ceiling) n = v3.scale(n, -1);
  const t = earcut(all.flatMap((p) => [p[0], p[2]]), at, 2), b = g.vertexCount; for (const p of all) g.v(p, n, p[0], p[2]);
  for (let i = 0; i < t.length; i += 3) { const [i0, i1, i2] = [t[i]!, t[i + 1]!, t[i + 2]!], A = all[i0]!, B = all[i1]!, C = all[i2]!; if ((B[0] - A[0]) * (C[2] - A[2]) - (C[0] - A[0]) * (B[2] - A[2]) < 0 !== ceiling) g.tri(b + i0, b + i1, b + i2); else g.tri(b + i0, b + i2, b + i1); }
  return g;
}
/** Plan direction to the right of a path at each point, mitred. */
function sides(path: V3[], closed: boolean): V2[] {
  const n = path.length, dir = (i: number): V2 => { const a = path[(i + n) % n]!, b = path[(i + 1) % n]!, l = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1; return [(b[0] - a[0]) / l, (b[2] - a[2]) / l]; };
  return path.map((_, i) => { const a = closed || i > 0 ? dir(i - 1) : dir(i), b = closed || i < n - 1 ? dir(i) : dir(i - 1), s = 1 / Math.max(0.3, 1 + a[0] * b[0] + a[1] * b[1]); return [(-a[1] - b[1]) * s, (a[0] + b[0]) * s]; });
}
/** `sweep` of kit.ts along a path that climbs: profile [out, height above the path], outside on the right of the walking direction. */
export function run(g: Geo, path: V3[], profile: V2[], closed = false, caps = true): Geo {
  const n = path.length, off = sides(path, closed), P = (i: number, k: number): V3 => { const q = path[i % n]!, o = off[i % n]!, [a, y] = profile[k]!; return [q[0] + o[0] * a, q[1] + y, q[2] + o[1] * a]; }; let u = 0;
  for (let i = 0; i < (closed ? n : n - 1); i++) { const L = v3.len(v3.sub(path[(i + 1) % n]!, path[i]!)); let v = 0; for (let k = 0; k + 1 < profile.length; k++) { const h = Math.hypot(profile[k + 1]![0] - profile[k]![0], profile[k + 1]![1] - profile[k]![1]); if (h < 1e-5) continue; g.quad(P(i, k), P(i + 1, k), P(i + 1, k + 1), P(i, k + 1), [[u, v], [u + L, v], [u + L, v + h], [u, v + h]]); v += h; } u += L; }
  if (!closed && caps) for (const e of [0, n - 1]) { const pts = profile.map((_, k) => P(e, k)), t = earcut(profile.flat(), [], 2), d = v3.norm(v3.sub(path[e]!, path[e ? e - 1 : 1]!)); for (let i = 0; i < t.length; i += 3) { const [a, b, c] = [pts[t[i]!]!, pts[t[i + 1]!]!, pts[t[i + 2]!]!]; if (v3.dot(v3.cross(v3.sub(b, a), v3.sub(c, a)), d) > 0) g.face3(a, b, c); else g.face3(a, c, b); } }
  return g;
}
/** Upright wall below a path, from `foot` up to it, seen from the path's right-hand side. */
export function drop(g: Geo, path: V3[], foot: number | ((x: number, z: number) => number), closed = false, out = 0): Geo {
  const n = path.length, off = sides(path, closed), y = (p: V3) => (typeof foot === 'number' ? foot : foot(p[0], p[2])), P = (i: number): V3 => { const p = path[i % n]!, o = off[i % n]!; return [p[0] + o[0] * out, p[1], p[2] + o[1] * out]; }; let u = 0;
  for (let i = 0; i < (closed ? n : n - 1); i++) { const a = P(i), b = P(i + 1), L = Math.hypot(b[0] - a[0], b[2] - a[2]), ya = y(a), yb = y(b); if (L > 1e-3 && (a[1] - ya > 0.01 || b[1] - yb > 0.01)) g.quad([a[0], ya, a[2]], [b[0], yb, b[2]], b, a, [[u, ya], [u + L, yb], [u + L, b[1]], [u, a[1]]]); u += L; }
  return g;
}
/** Flight of steps between two lines with the same number of points, `top` on the upper floor and `bottom` where the lowest riser stands. The way down is on the right of both. */
export function flight(g: Geo, top: V3[], bottom: V3[], risers: number, o: { nosing?: number; stone?: number; riser?: number } = {}): Geo {
  const at = (i: number, k: number, y: number): V3 => { const p = v3.lerp(top[k]!, bottom[k]!, risers > 1 ? i / (risers - 1) : 0); return [p[0], y, p[2]]; }, y0 = top[0]![1], h = (y0 - bottom[0]![1]) / risers;
  for (let i = 0; i < risers; i++) for (let k = 0; k + 1 < top.length; k++) {
    const y = y0 - i * h, a = at(i, k, y), b = at(i, k + 1, y); const front = o.riser ?? o.stone; if (front !== undefined) g.use(front); g.quad([a[0], y - h, a[2]], [b[0], y - h, b[2]], b, a);
    if (i + 1 < risers) { if (o.stone !== undefined) g.use(o.stone); const c = at(i + 1, k + 1, y - h), d = at(i + 1, k, y - h); g.quad([d[0], y - h, d[2]], c, [b[0], y - h, b[2]], [a[0], y - h, a[2]]); if (o.nosing !== undefined) { g.use(o.nosing); const w = (p: V3, q: V3): V3 => { const e = v3.sub(q, p), l = v3.len(e) || 1; return [p[0] + (e[0] / l) * 0.07, y - h + 0.004, p[2] + (e[2] / l) * 0.07]; }; g.quad([d[0], y - h + 0.004, d[2]], [c[0], y - h + 0.004, c[2]], w(c, b), w(d, a)); } }
  }
  return g;
}

// ---- single faces on a wall -------------------------------------------------------------------------------------------------------------
type Wall = { p(u: number, v: number, d?: number): V3 };
/** Upright piece at depth d. */
export const front = (g: Geo, f: Wall, u0: number, v0: number, u1: number, v1: number, d = 0): Geo => g.quad(f.p(u0, v0, d), f.p(u1, v0, d), f.p(u1, v1, d), f.p(u0, v1, d));
/** Level piece between the depths a (inner) and b (outer), seen from above: sills, copings. */
export const over = (g: Geo, f: Wall, u0: number, u1: number, v: number, a: number, b: number): Geo => g.quad(f.p(u0, v, b), f.p(u1, v, b), f.p(u1, v, a), f.p(u0, v, a));
/** The same seen from below: soffits, heads of windows. */
export const under = (g: Geo, f: Wall, u0: number, u1: number, v: number, a: number, b: number): Geo => g.quad(f.p(u0, v, a), f.p(u1, v, a), f.p(u1, v, b), f.p(u0, v, b));
/** Upright piece across the wall at u, seen from the left (−u) or, with `right`, from the right. */
export const flank = (g: Geo, f: Wall, u: number, v0: number, v1: number, a: number, b: number, right = false): Geo => (right ? g.quad(f.p(u, v0, b), f.p(u, v0, a), f.p(u, v1, a), f.p(u, v1, b)) : g.quad(f.p(u, v0, a), f.p(u, v0, b), f.p(u, v1, b), f.p(u, v1, a)));
/** Upright strip with both flanks from a to b: piers, ribs, posts. */
export const strip = (g: Geo, f: Wall, u0: number, v0: number, u1: number, v1: number, a: number, b: number): Geo => { front(g, f, u0, v0, u1, v1, b); flank(g, f, u0, v0, v1, a, b); return flank(g, f, u1, v0, v1, a, b, true); };
