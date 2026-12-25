/** Collects simple solid shapes into one vertex list for works.wgsl. Metres, Y up. */
import earcut from 'earcut';

/** Surfaces known to works.wgsl. Walls carry (kind, random, width, height), the others (kind, red, green, blue). */
export const M = { Siding: 0, Metal: 1, Glass: 2, Brick: 3, Concrete: 4, Gravel: 5, Shingle: 6, Sheet: 7, Matte: 8, Gloss: 9, Pane: 10, Plank: 11, Cabin: 12, Lattice: 13, Blur: 14, Tarmac: 15, /** (kind, x of the mast it swings about, how far that leans back per metre, share of the swing) */ Sail: 16, /** boom, gaff: swings along with its sail */ Spar: 17 } as const;
export type Skin = readonly [number, number, number, number];
export const paint = (r: number, g: number, b: number, kind: number = M.Matte): Skin => [kind, r, g, b];
export const FLOATS = 12;
type V3 = readonly [number, number, number];

export class Shell {
  readonly v: number[] = []; readonly idx: number[] = [];
  /** Moves and turns everything that follows: x, y, z, heading (radians, 0 = +X, towards +Z). */
  private ox = 0; private oy = 0; private oz = 0; private c = 1; private s = 0;
  at(x: number, y: number, z: number, yaw = 0): this { this.ox = x; this.oy = y; this.oz = z; this.c = Math.cos(yaw); this.s = Math.sin(yaw); return this; }
  private put(p: V3, n: V3, u: number, w: number, k: Skin): number {
    const { c, s } = this, i = this.v.length / FLOATS; this.v.push(this.ox + p[0] * c - p[2] * s, this.oy + p[1], this.oz + p[0] * s + p[2] * c, n[0] * c - n[2] * s, n[1], n[0] * s + n[2] * c, u, w, k[0], k[1], k[2], k[3]); return i;
  }
  /** Four corners in order; flat, `u` along the first edge and `v` along the second, in metres. */
  quad(a: V3, b: V3, c: V3, d: V3, k: Skin, u0 = 0, v0 = 0): this {
    const e = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], f = [d[0] - a[0], d[1] - a[1], d[2] - a[2]], n = [f[1]! * e[2]! - f[2]! * e[1]!, f[2]! * e[0]! - f[0]! * e[2]!, f[0]! * e[1]! - f[1]! * e[0]!], l = Math.hypot(n[0]!, n[1]!, n[2]!) || 1, N: V3 = [n[0]! / l, n[1]! / l, n[2]! / l], w = Math.hypot(e[0]!, e[1]!, e[2]!), h = Math.hypot(f[0]!, f[1]!, f[2]!);
    const i = this.put(a, N, u0, v0, k); this.put(b, N, u0 + w, v0, k); this.put(c, N, u0 + w, v0 + h, k); this.put(d, N, u0, v0 + h, k); this.idx.push(i, i + 1, i + 2, i, i + 2, i + 3); return this;
  }
  tri(a: V3, b: V3, c: V3, k: Skin): this { this.quad(a, b, c, c, k); return this; }
  /** Walls and a flat roof over an outline (x, z pairs, any direction). */
  block(ring: number[], y0: number, y1: number, wall: (width: number) => Skin, roof: Skin | null): this {
    let area = 0; const n = ring.length / 2; for (let i = 0; i < n; i++) { const j = (i + 1) % n; area += ring[i * 2]! * ring[j * 2 + 1]! - ring[j * 2]! * ring[i * 2 + 1]!; }
    for (let q = 0; q < n; q++) { const i = area > 0 ? q : (q + 1) % n, j = area > 0 ? (q + 1) % n : q, ax = ring[i * 2]!, az = ring[i * 2 + 1]!, bx = ring[j * 2]!, bz = ring[j * 2 + 1]!, w = Math.hypot(bx - ax, bz - az); if (w < 0.05) continue; this.quad([bx, y0, bz], [ax, y0, az], [ax, y1, az], [bx, y1, bz], wall(w)); }
    if (roof) { const b = this.v.length / FLOATS; for (let i = 0; i < n; i++) this.put([ring[i * 2]!, y1, ring[i * 2 + 1]!], [0, 1, 0], ring[i * 2]!, ring[i * 2 + 1]!, roof); for (const t of earcut(ring, undefined, 2)) this.idx.push(b + t); }
    return this;
  }
  box(cx: number, cz: number, y0: number, w: number, d: number, h: number, wall: Skin, roof: Skin | null = wall): this { const x = w / 2, z = d / 2; return this.block([cx - x, cz - z, cx + x, cz - z, cx + x, cz + z, cx - x, cz + z], y0, y0 + h, () => wall, roof); }
  /** Rings of (height, radius) around a vertical axis; smooth sides. */
  turned(cx: number, cz: number, rings: [number, number][], sides: number, k: Skin | ((ring: number) => Skin), cap = true): this {
    for (let r = 1; r < rings.length; r++) {
      const [y0, r0] = rings[r - 1]!, [y1, r1] = rings[r]!, l = Math.hypot(y1 - y0, r0 - r1) || 1, ny = (r0 - r1) / l, nr = (y1 - y0) / l, skin = typeof k === 'function' ? k(r - 1) : k, b = this.v.length / FLOATS;
      for (let i = 0; i <= sides; i++) { const a = (i / sides) * 2 * Math.PI, c = Math.cos(a), s = Math.sin(a), n: V3 = [c * nr, ny, s * nr]; this.put([cx + c * r0, y0, cz + s * r0], n, a * r0, y0, skin); this.put([cx + c * r1, y1, cz + s * r1], n, a * r1, y1, skin); }
      for (let i = 0; i < sides; i++) { const q = b + i * 2; this.idx.push(q, q + 1, q + 2, q + 2, q + 1, q + 3); }
    }
    if (cap) { const [y, r] = rings[rings.length - 1]!, skin = typeof k === 'function' ? k(rings.length - 2) : k, b = this.v.length / FLOATS; if (r > 0.02) { this.put([cx, y, cz], [0, 1, 0], 0, 0, skin); for (let i = 0; i <= sides; i++) { const a = (i / sides) * 2 * Math.PI; this.put([cx + Math.cos(a) * r, y, cz + Math.sin(a) * r], [0, 1, 0], Math.cos(a) * r, Math.sin(a) * r, skin); if (i) this.idx.push(b, b + i, b + i + 1); } } }
    return this;
  }
  /** A round body along +X: rings of (x, radius, height of its axis). */
  body(rings: [number, number, number][], sides: number, k: Skin | ((ring: number) => Skin)): this {
    for (let r = 1; r < rings.length; r++) {
      const [x0, r0, y0] = rings[r - 1]!, [x1, r1, y1] = rings[r]!, l = Math.hypot(x1 - x0, r0 - r1) || 1, nx = (r0 - r1) / l, nr = (x1 - x0) / l, skin = typeof k === 'function' ? k(r - 1) : k, b = this.v.length / FLOATS;
      for (let i = 0; i <= sides; i++) { const a = (i / sides) * 2 * Math.PI, c = Math.cos(a), s = Math.sin(a), n: V3 = [nx, s * nr, c * nr]; this.put([x0, y0 + s * r0, c * r0], n, x0, s * r0, skin); this.put([x1, y1 + s * r1, c * r1], n, x1, s * r1, skin); }
      for (let i = 0; i < sides; i++) { const q = b + i * 2; this.idx.push(q, q + 1, q + 2, q + 2, q + 1, q + 3); }
    }
    return this;
  }
  ball(x: number, y: number, z: number, r: number, rings: number, sides: number, k: Skin): this {
    const b = this.v.length / FLOATS; for (let j = 0; j <= rings; j++) for (let i = 0; i <= sides; i++) { const e = (j / rings - 0.5) * Math.PI, a = (i / sides) * 2 * Math.PI, n: V3 = [Math.cos(e) * Math.cos(a), Math.sin(e), Math.cos(e) * Math.sin(a)]; this.put([x + n[0] * r, y + n[1] * r, z + n[2] * r], n, a * r, e * r, k); }
    for (let j = 0; j < rings; j++) for (let i = 0; i < sides; i++) { const q = b + j * (sides + 1) + i, w = q + sides + 1; this.idx.push(q, w, q + 1, q + 1, w, w + 1); } return this;
  }
  /** A curved sheet, smooth: `f` gives the point for u, v in 0..1. Carries u and the height in metres. */
  patch(f: (u: number, v: number) => V3, nu: number, nv: number, k: Skin): this {
    const b = this.v.length / FLOATS, e = 0.01, lim = (q: number) => Math.min(1, Math.max(0, q));
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const u = i / nu, v = j / nv, p = f(u, v), a = f(lim(u - e), v), c = f(lim(u + e), v), d = f(u, lim(v - e)), g = f(u, lim(v + e)), s = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], t = [g[0] - d[0], g[1] - d[1], g[2] - d[2]], n = [s[1]! * t[2]! - s[2]! * t[1]!, s[2]! * t[0]! - s[0]! * t[2]!, s[0]! * t[1]! - s[1]! * t[0]!], l = Math.hypot(n[0]!, n[1]!, n[2]!) || 1; this.put(p, [n[0]! / l, n[1]! / l, n[2]! / l], u, p[1], k);
    }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const q = b + j * (nu + 1) + i, w = q + nu + 1; this.idx.push(q, q + 1, w + 1, q, w + 1, w); } return this;
  }
  /** A bar between two points; square unless it gets more sides. */
  bar(a: V3, b: V3, t: number, k: Skin, sides = 4): this {
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(d[0]!, d[1]!, d[2]!) || 1, x = d.map((v) => v / l), h: V3 = Math.abs(x[1]!) > 0.9 ? [1, 0, 0] : [0, 1, 0], u = [h[1] * x[2]! - h[2] * x[1]!, h[2] * x[0]! - h[0] * x[2]!, h[0] * x[1]! - h[1] * x[0]!], m = Math.hypot(u[0]!, u[1]!, u[2]!), p = u.map((v) => v / m), q = [x[1]! * p[2]! - x[2]! * p[1]!, x[2]! * p[0]! - x[0]! * p[2]!, x[0]! * p[1]! - x[1]! * p[0]!], o = this.v.length / FLOATS;
    for (let i = 0; i <= sides; i++) { const f = ((i + 0.5) / sides) * 2 * Math.PI, c = Math.cos(f), s = Math.sin(f), n: V3 = [p[0]! * c + q[0]! * s, p[1]! * c + q[1]! * s, p[2]! * c + q[2]! * s]; this.put([a[0] + n[0] * t, a[1] + n[1] * t, a[2] + n[2] * t], n, i, 0, k); this.put([b[0] + n[0] * t, b[1] + n[1] * t, b[2] + n[2] * t], n, i, l, k); }
    for (let i = 0; i < sides; i++) { const g = o + i * 2; this.idx.push(g, g + 1, g + 2, g + 2, g + 1, g + 3); } return this;
  }
  get arrays(): { v: Float32Array; idx: Uint32Array; count: number } { return { v: new Float32Array(this.v), idx: new Uint32Array(this.idx), count: this.v.length / FLOATS }; }
}

/** Smallest rectangle around an outline: middle, heading of its long side, length, width, and how much of it the outline fills. */
export function boxAround(r: number[]): { x: number; z: number; yaw: number; l: number; w: number; fill: number } {
  let best = { x: 0, z: 0, yaw: 0, l: 1e9, w: 1e9, fill: 0 }, area = 0; const n = r.length / 2;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n, a = Math.atan2(r[j * 2 + 1]! - r[i * 2 + 1]!, r[j * 2]! - r[i * 2]!), c = Math.cos(a), s = Math.sin(a); area += r[i * 2]! * r[j * 2 + 1]! - r[j * 2]! * r[i * 2 + 1]!; let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9;
    for (let k = 0; k < n; k++) { const u = r[k * 2]! * c + r[k * 2 + 1]! * s, v = r[k * 2 + 1]! * c - r[k * 2]! * s; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); }
    if ((u1 - u0) * (v1 - v0) < best.l * best.w - 0.01) { const u = (u0 + u1) / 2, v = (v0 + v1) / 2, long = u1 - u0 >= v1 - v0; best = { x: u * c - v * s, z: u * s + v * c, yaw: long ? a : a + Math.PI / 2, l: long ? u1 - u0 : v1 - v0, w: long ? v1 - v0 : u1 - u0, fill: 0 }; }
  }
  best.fill = Math.abs(area / 2) / (best.l * best.w); return best;
}
