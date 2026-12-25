/**
 * Modelling kit for street furniture: a Geo plus the level of detail being built. Every builder is written once; edge
 * rounding, segment counts and small parts follow the level.
 */
import earcut from 'earcut';
import { Geo, basis, m4, v3, type M4, type V2, type V3 } from '../../core/geo.ts';
import { cellSize, cellUV, type CellName } from '../trees/atlas.ts';
import { P } from './mats.ts';
import type { PropLight, PropModel } from './types.ts';

export type Lod = 0 | 1 | 2;
export type Axis = 'x' | 'y' | 'z';
const TAU = Math.PI * 2;

export interface PropSpec {
  /** Switch distances; one entry means two levels, two entries three. */ lodDist: number[];
  maxDist: number; solid: number; lights?: PropLight[];
  build(k: Kit): void;
}
export function toModel(id: string, s: PropSpec): PropModel {
  const lods = ([0, 1, 2] as Lod[]).slice(0, s.lodDist.length + 1).map((l) => { const k = new Kit(l); s.build(k); return k.g; });
  return { id, lods, lodDist: s.lodDist, maxDist: s.maxDist, solid: s.solid, ...(s.lights ? { lights: s.lights } : {}) };
}

export interface PrismOpts {
  /** Rounded ends (near level only). */ bevel?: number;
  /** Corners sharper than this many degrees stay hard. */ crease?: number;
  caps?: boolean;
  /** Section size at t1 relative to t0, about the outline's origin. */ scale?: number;
}

export class Kit {
  readonly g = new Geo();
  private cur = 0;
  constructor(readonly lod: Lod) {}

  /** Parts that only read within a few metres. */
  get near(): boolean { return this.lod === 0; }
  /** Parts that still read at street distance. */
  get mid(): boolean { return this.lod < 2; }
  pick<T>(near: T, mid: T, far: T): T { return this.lod === 0 ? near : this.lod === 1 ? mid : far; }
  seg(n: number): number { return this.lod === 0 ? n : this.lod === 1 ? Math.max(5, Math.ceil(n * 0.5)) : Math.max(4, Math.ceil(n * 0.3)); }
  mat(id: number): this { this.cur = id; this.g.use(id); return this; }

  /** Build in a transformed frame; the current material carries over. */
  at(m: M4, f: (k: Kit) => void): this { const k = new Kit(this.lod).mat(this.cur); f(k); this.g.append(k.g, m); return this; }
  move(x: number, y: number, z: number, f: (k: Kit) => void, yaw = 0): this { return this.at(m4.trs([x, y, z], yaw), f); }
  /** Drawing plane for someone standing in front (at -Z): local +X is their right, +Y up, +Z points at them. */
  front(x: number, y: number, z: number, f: (k: Kit) => void): this { return this.at(m4.trs([x, y, z], Math.PI), f); }

  // ---- solids -------------------------------------------------------------------------------------------------------

  /** Box from centre and size. Edges are softly rounded up close and sharp further away. */
  box(x: number, y: number, z: number, sx: number, sy: number, sz: number, b = 0.01, skip = ''): this {
    if (this.lod || b <= 0) this.g.box(x, y, z, sx, sy, sz, skip); else softBox(this.g, x, y, z, sx, sy, sz, b);
    return this;
  }
  /** Box from its min corner on the floor: x, z centred, y0 up to y1. */
  slab(x: number, y0: number, y1: number, z: number, sx: number, sz: number, b = 0.01, skip = ''): this { return this.box(x, (y0 + y1) / 2, z, sx, y1 - y0, sz, b, skip); }

  /** Timber: like box, but the grain of the shared plank texture runs along the longest side and never crosses a seam. */
  plank(x: number, y: number, z: number, sx: number, sy: number, sz: number, seed = 0, b = 0.005): this { return this.grain([x, y, z], [sx, sy, sz], seed, () => this.box(x, y, z, sx, sy, sz, b)); }
  /** The same for whatever `f` adds, given its centre and overall size. */
  grain(C: V3, S: V3, seed: number, f: () => void): this {
    const from = this.g.vertexCount, [x, y, z] = C; f();
    const a = S.indexOf(Math.max(...S)), o = [0, 1, 2].filter((i) => i !== a) as [number, number], [w, t] = S[o[0]]! >= S[o[1]]! ? o : [o[1], o[0]];
    const cell = 1 / 9, k = Math.abs(Math.floor(seed * 7 + x * 31 + y * 57 + z * 91)) % 18, off = (seed * 0.37 + x * 1.7 + y * 2.3 + z) % 2, { pos, nrm, uv } = this.g;
    for (let i = from; i < this.g.vertexCount; i++) {
      const c = Math.abs(nrm[i * 3 + w]!) > 0.7 ? t : w, f = (pos[i * 3 + c]! - C[c]!) / S[w]! + 0.5;
      uv[i * 2] = (k + 0.05 + 0.9 * Math.min(1, Math.max(0, f))) * cell; uv[i * 2 + 1] = pos[i * 3 + a]! + off;
    }
    return this;
  }

  cyl(a: V3, b: V3, r0: number, r1 = r0, segs = 14, caps: boolean | 'top' | 'bottom' = true): this { this.g.cylinder(a, b, r0, r1, this.seg(segs), caps); return this; }
  tube(path: V3[], r: number | ((t: number) => number), segs = 8, caps = false): this { this.g.tube(this.lod ? thin(path, this.lod === 1 ? 0.02 : 0.08) : path, r, this.lod === 2 ? 3 : this.seg(segs), caps); return this; }
  /** Sample a curve; the count follows the level. */
  path(n: number, f: (t: number) => V3): V3[] { const m = this.pick(n, Math.max(2, Math.ceil(n * 0.5)), Math.max(2, Math.ceil(n * 0.25))); return Array.from({ length: m + 1 }, (_, i) => f(i / m)); }
  /** Polyline with rounded corners. */
  fillet(p: V3[], r: number, n = 4): V3[] {
    const m = this.pick(n, 2, 0); if (!m) return p;
    const o: V3[] = [p[0]!];
    for (let i = 1; i < p.length - 1; i++) {
      const a = p[i - 1]!, b = p[i]!, c = p[i + 1]!, la = v3.len(v3.sub(a, b)), lc = v3.len(v3.sub(c, b)), q = Math.min(r, la * 0.49, lc * 0.49), s = v3.lerp(b, a, q / la), e = v3.lerp(b, c, q / lc);
      for (let j = 0; j <= m; j++) { const t = j / m; o.push(v3.lerp(v3.lerp(s, b, t), v3.lerp(b, e, t), t)); }
    }
    o.push(p.at(-1)!); return o;
  }

  /** Lathe about a vertical axis; profile [radius, y] bottom to top. Hard corners are found automatically. */
  turn(x: number, z: number, profile: V2[], segs = 20, arc?: [number, number]): this {
    const p = this.lod ? thin2(profile, this.lod === 1 ? 0.008 : 0.03) : profile, o: V2[] = [];
    p.forEach((q, i) => {
      o.push(q); if (!i || i === p.length - 1) return;
      const a = p[i - 1]!, b = p[i + 1]!, ux = q[0] - a[0], uy = q[1] - a[1], wx = b[0] - q[0], wy = b[1] - q[1];
      if ((ux * wx + uy * wy) / ((Math.hypot(ux, uy) || 1) * (Math.hypot(wx, wy) || 1)) < 0.8) o.push([q[0], q[1]]);
    });
    this.g.lathe(x, z, o, this.seg(segs), arc); return this;
  }

  /** Lathe about the x axis: profile [radius, x], left to right. */
  turnX(profile: V2[], segs = 20): this { return this.at(m4.rotZ(-Math.PI / 2), (k) => k.turn(0, 0, profile, segs)); }

  torus(c: V3, axis: V3, R: number, r: number, segs = 24, sides = 8, a0 = 0, a1 = TAU): this {
    const w = v3.norm(axis), [t, s] = basis(w), n = this.lod === 2 ? Math.max(6, Math.ceil(segs * 0.4)) : this.lod ? Math.max(8, Math.ceil(segs * 0.6)) : segs, m = this.pick(sides, Math.max(4, Math.ceil(sides * 0.6)), 3), base = this.g.vertexCount;
    for (let i = 0; i <= n; i++) {
      const a = a0 + ((a1 - a0) * i) / n, d = v3.add(v3.scale(t, Math.cos(a)), v3.scale(s, Math.sin(a)));
      for (let j = 0; j <= m; j++) { const b = (j / m) * TAU, q = v3.add(v3.scale(d, Math.cos(b)), v3.scale(w, Math.sin(b))); this.g.v(v3.add(c, v3.add(v3.scale(d, R), v3.scale(q, r))), q, a * R, b * r); }
    }
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = base + i * (m + 1) + j, b = a + m + 1; this.g.tri(a, b, b + 1); this.g.tri(a, b + 1, a + 1); }
    return this;
  }

  ball(c: V3, r: number | V3, segs = 12, rings = 8): this { this.g.ellipsoid(c, typeof r === 'number' ? [r, r, r] : r, this.seg(segs), Math.max(3, this.seg(rings))); return this; }

  /** Shallow spherical cap on `c` bulging by `h` along `n`: lenses, buttons, bolt heads. */
  dome(c: V3, n: V3, r: number, h: number, segs = 16, rings = 2): this {
    const w = v3.norm(n), [t, s] = basis(w), m = this.seg(segs), q = this.pick(rings, 1, 1), g = this.g, top = g.v(v3.add(c, v3.scale(w, h)), w, 0, 0), base = g.vertexCount, tilt = Math.atan2(2 * h, r);
    for (let i = 1; i <= q; i++) for (let j = 0; j <= m; j++) {
      const f = i / q, a = (j / m) * TAU, d = v3.add(v3.scale(t, Math.cos(a)), v3.scale(s, Math.sin(a))), k = Math.sin(tilt * f);
      g.v(v3.add(c, v3.add(v3.scale(d, r * f), v3.scale(w, h * (1 - f * f)))), v3.norm(v3.add(v3.scale(d, k), v3.scale(w, Math.cos(tilt * f)))), Math.cos(a) * r * f, Math.sin(a) * r * f);
    }
    for (let j = 0; j < m; j++) g.tri(top, base + j, base + j + 1);
    for (let i = 0; i < q - 1; i++) for (let j = 0; j < m; j++) { const a = base + i * (m + 1) + j, b = a + m + 1; g.tri(a, b, b + 1); g.tri(a, b + 1, a + 1); }
    return this;
  }

  /** Extrude an outline along an axis. Outline coordinates: along x → (z, y), along y → (x, z), along z → (x, y). */
  prism(axis: Axis, outline: V2[], t0: number, t1: number, o: PrismOpts = {}): this {
    const g = this.g, P = area2(outline) < 0 ? [...outline].reverse() : outline, n = P.length, bev = this.lod ? 0 : (o.bevel ?? 0), S = o.scale ?? 1, flip = axis !== 'z', cos = Math.cos(((o.crease ?? 38) * Math.PI) / 180);
    const map = (x: number, y: number, t: number): V3 => (axis === 'x' ? [t, y, x] : axis === 'y' ? [x, t, y] : [x, y, t]);
    const E = P.map((p, i): V2 => { const q = P[(i + 1) % n]!, l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; return [(q[1] - p[1]) / l, -(q[0] - p[0]) / l]; });
    const mix = (i: number, j: number): V2 => { const a = E[(i + n) % n]!, b = E[(j + n) % n]!; if (a[0] * b[0] + a[1] * b[1] < cos) return E[(i + n) % n]!; const x = a[0] + b[0], y = a[1] + b[1], l = Math.hypot(x, y) || 1; return [x / l, y / l]; };
    const I = bev ? inset(P, E, bev) : P, mean = P.reduce((s, p) => s + Math.hypot(...p), 0) / n, slope = ((1 - S) * mean) / (t1 - t0);
    const rings = bev ? [[I, t0, 1, -1], [P, t0 + bev, 1, 0], [P, t1 - bev, S, 0], [I, t1, S, 1]] as const : [[P, t0, 1, 0], [P, t1, S, 0]] as const;
    let u = 0;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, l = Math.hypot(P[j]![0] - P[i]![0], P[j]![1] - P[i]![1]); if (l < 1e-6) continue;
      const na = mix(i, i - 1), nb = mix(i, i + 1), base = g.vertexCount;
      for (const [R, t, s, e] of rings) for (const [q, m, w] of [[R[i]!, na, u], [R[j]!, nb, u + l]] as const) { const h = e ? 0.7 : 1; g.v(map(q[0] * s, q[1] * s, t), v3.norm(map(m[0] * h, m[1] * h, e * 0.7 + slope)), w, t); }
      for (let r = 0; r < rings.length - 1; r++) { const a = base + r * 2; if (flip) { g.tri(a, a + 3, a + 1); g.tri(a, a + 2, a + 3); } else { g.tri(a, a + 1, a + 3); g.tri(a, a + 3, a + 2); } }
      u += l;
    }
    if (o.caps !== false) for (const [t, s, e] of [[t0, 1, -1], [t1, S, 1]] as const) {
      const f = earcut(I.flatMap((p) => p)), base = g.vertexCount, m = map(0, 0, e);
      for (const p of I) g.v(map(p[0] * s, p[1] * s, t), m, p[0], p[1]);
      for (let i = 0; i < f.length; i += 3) { const [a, b, c] = [f[i]!, f[i + 1]!, f[i + 2]!], up = (I[b]![0] - I[a]![0]) * (I[c]![1] - I[a]![1]) - (I[c]![0] - I[a]![0]) * (I[b]![1] - I[a]![1]) > 0; if (up !== (e > 0) !== flip) g.tri(base + a, base + c, base + b); else g.tri(base + a, base + b, base + c); }
    }
    return this;
  }
  /** Flat bar of width w bent along a path in the outline plane, extruded from t0 to t1: brackets, bench frames. */
  bar(axis: Axis, path: V2[], w: number, t0: number, t1: number, o: PrismOpts = {}): this { return this.prism(axis, ribbon(path, w), t0, t1, o); }
  /** Hexagon bolt head on a surface. */
  bolt(c: V3, n: V3, r = 0.012, h = 0.01): this { const w = v3.norm(n); this.g.cylinder(c, v3.add(c, v3.scale(w, h)), r, r * 0.9, 6, 'top'); return this; }
  /** Plants from the leaf atlas standing on y: `n` crossing upright cards of width w (metres); see trees/atlas.ts for the cells. */
  plant(cell: CellName, x: number, y: number, z: number, w: number, n = 3, yaw = 0, lean = 0): this {
    const [cw, ch] = cellSize(cell), h = (w * ch) / cw, [u0, v0, u1, v1] = cellUV(cell), g = this.g; g.use(P.plant);
    for (let i = 0; i < n; i++) {
      const a = yaw + (i * Math.PI) / n, c = Math.cos(a), s = Math.sin(a), l = lean * (i % 2 ? 1 : -1), dx = c * w * 0.5, dz = s * w * 0.5, tx = -s * l * h, tz = c * l * h;
      const p = [[x - dx, y, z - dz, u0, v1], [x + dx, y, z + dz, u1, v1], [x + dx + tx, y + h, z + dz + tz, u1, v0], [x - dx + tx, y + h, z - dz + tz, u0, v0]] as const;
      const q = p.map(([X, Y, Z, U, V]) => g.v([X, Y, Z], v3.norm([(X - x) / w + tx, 0.55 + (Y - y) / h, (Z - z) / w + tz]), U, V)); g.tri(q[0]!, q[1]!, q[2]!); g.tri(q[0]!, q[2]!, q[3]!);
    }
    return this;
  }
  /** Centred rounded rectangle outline; corner steps follow the level. */
  rr(w: number, h: number, r: number, steps = 4): V2[] { return rrect(w, h, r, this.pick(steps, 2, 0)); }

  // ---- flat drawing in the local XY plane, facing +Z --------------------------------------------------------------------

  rect(x: number, y: number, w: number, h: number, z = 0): this { this.g.quad([x, y, z], [x + w, y, z], [x + w, y + h, z], [x, y + h, z]); return this; }
  poly(p: V2[], z = 0, holes: V2[][] = []): this {
    const flat = [...p, ...holes.flat()], hi: number[] = []; let c = p.length; for (const h of holes) { hi.push(c); c += h.length; }
    const f = earcut(flat.flatMap((q) => q), hi), b = this.g.vertexCount; for (const q of flat) this.g.v([q[0], q[1], z], [0, 0, 1], q[0], q[1]);
    for (let i = 0; i < f.length; i += 3) { const [i0, i1, i2] = [f[i]!, f[i + 1]!, f[i + 2]!], up = (flat[i1]![0] - flat[i0]![0]) * (flat[i2]![1] - flat[i0]![1]) - (flat[i2]![0] - flat[i0]![0]) * (flat[i1]![1] - flat[i0]![1]) > 0; this.g.tri(b + i0, b + (up ? i1 : i2), b + (up ? i2 : i1)); }
    return this;
  }
  dot(x: number, y: number, r: number, z = 0, segs = 20): this { this.g.disc([x, y, z], [0, 0, 1], r, this.seg(segs)); return this; }
  ring(x: number, y: number, r0: number, r1: number, z = 0, segs = 24, a0 = 0, a1 = TAU): this {
    const n = this.seg(segs), b = this.g.vertexCount;
    for (let i = 0; i <= n; i++) { const a = a0 + ((a1 - a0) * i) / n, c = Math.cos(a), s = Math.sin(a); this.g.v([x + c * r0, y + s * r0, z], [0, 0, 1], c * r0, s * r0); this.g.v([x + c * r1, y + s * r1, z], [0, 0, 1], c * r1, s * r1); }
    for (let i = 0; i < n; i++) { const a = b + i * 2; this.g.tri(a, a + 1, a + 3); this.g.tri(a, a + 3, a + 2); }
    return this;
  }
  /** Ribbon with mitred joints; very sharp corners are built from two overlapping ends instead. */
  stroke(p: V2[], w: number, z = 0, closed = false): this {
    if (!closed) for (let i = 1; i < p.length - 1; i++) {
      const [a, b, c] = [p[i - 1]!, p[i]!, p[i + 1]!], u: V2 = [b[0] - a[0], b[1] - a[1]], v: V2 = [c[0] - b[0], c[1] - b[1]], lu = Math.hypot(...u), lv = Math.hypot(...v);
      if (lu * lv > 1e-12 && u[0] * v[0] + u[1] * v[1] < -0.42 * lu * lv) { const e = (w * 0.22) / lu, f = (w * 0.22) / lv; return this.stroke([...p.slice(0, i), [b[0] + u[0] * e, b[1] + u[1] * e]], w, z).stroke([[b[0] - v[0] * f, b[1] - v[1] * f], ...p.slice(i + 1)], w, z); }
    }
    const n = p.length, L: V2[] = [], R: V2[] = [];
    for (let i = 0; i < n; i++) {
      const a = p[closed ? (i + n - 1) % n : Math.max(0, i - 1)]!, b = p[i]!, c = p[closed ? (i + 1) % n : Math.min(n - 1, i + 1)]!;
      let d0: V2 = [b[0] - a[0], b[1] - a[1]], d1: V2 = [c[0] - b[0], c[1] - b[1]]; const l0 = Math.hypot(...d0), l1 = Math.hypot(...d1); if (l0 < 1e-9) d0 = d1; if (l1 < 1e-9) d1 = d0;
      const k0 = Math.hypot(...d0) || 1, k1 = Math.hypot(...d1) || 1, n0: V2 = [-d0[1] / k0, d0[0] / k0], n1: V2 = [-d1[1] / k1, d1[0] / k1], m = Math.min(2, 1 / Math.max(0.2, 1 + n0[0] * n1[0] + n0[1] * n1[1])), x = (n0[0] + n1[0]) * m * w * 0.5, y = (n0[1] + n1[1]) * m * w * 0.5;
      L.push([b[0] + x, b[1] + y]); R.push([b[0] - x, b[1] - y]);
    }
    for (let i = 0; i < (closed ? n : n - 1); i++) { const j = (i + 1) % n; this.g.quad([...R[i]!, z], [...R[j]!, z], [...L[j]!, z], [...L[i]!, z]); }
    return this;
  }
  /** Illegible small print: word-sized bars on `lines` rows filling a w × h block whose top left is (x, y). */
  print(x: number, y: number, w: number, h: number, lines: number, seed: number, z = 0, ragged = 0.35): this {
    const p = h / lines; let s = seed * 9301 + 49297; const r = () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648;
    for (let i = 0; i < lines; i++) { const end = w * (1 - ragged * r()); let q = 0; while (q < end - p * 0.6) { const l = Math.min(end - q, p * (1.1 + 2.6 * r())); this.rect(x + q, y - (i + 0.8) * p, l, p * 0.56, z); q += l + p * 0.42; } }
    return this;
  }
}

/** Two layers of a sign facing both ways: draws f on the -Z side and again on the +Z side, `d` from the middle. */
export function bothSides(k: Kit, x: number, y: number, z: number, d: number, f: (k: Kit, back: boolean) => void): void { k.front(x, y, z - d, (q) => f(q, false)); k.move(x, y, z + d, (q) => f(q, true)); }

export function rrect(w: number, h: number, r: number, n: number): V2[] {
  const o: V2[] = [], x = w / 2, y = h / 2; if (n < 1 || r <= 0) return [[-x, -y], [x, -y], [x, y], [-x, y]];
  for (const [cx, cy, a] of [[x - r, -y + r, -0.25], [x - r, y - r, 0], [-x + r, y - r, 0.25], [-x + r, -y + r, 0.5]] as const) for (let i = 0; i <= n; i++) { const t = (a + (0.25 * i) / n) * TAU; o.push([cx + Math.cos(t) * r, cy + Math.sin(t) * r]); }
  return o;
}
export const ngon = (r: number, n: number, phase = 0): V2[] => Array.from({ length: n }, (_, i) => { const a = phase + (i / n) * TAU; return [Math.cos(a) * r, Math.sin(a) * r]; });
/** Keep the part of a polygon with (x - c) * side >= 0. */
export function clipX(p: V2[], c: number, side: number): V2[] {
  const o: V2[] = []; for (let i = 0; i < p.length; i++) { const a = p[i]!, b = p[(i + 1) % p.length]!, da = (a[0] - c) * side, db = (b[0] - c) * side; if (da >= 0) o.push(a); if (da * db < 0) { const t = da / (da - db); o.push([c, a[1] + (b[1] - a[1]) * t]); } } return o;
}
/** Slanted warning stripes filling a w × h rectangle around the origin of the drawing plane. */
export function stripes(k: Kit, w: number, h: number, pitch: number, z: number, slant = 1): void {
  const s = h * slant; for (let x = -w / 2 - Math.abs(s); x < w / 2 + Math.abs(s); x += pitch) { const p = clipX(clipX([[x, -h / 2], [x + pitch / 2, -h / 2], [x + pitch / 2 + s, h / 2], [x + s, h / 2]], -w / 2, 1), w / 2, -1); if (p.length > 2 && Math.abs(area2(p)) > 1e-5) k.poly(p, z); }
}
export const area2 = (p: V2[]): number => { let s = 0; for (let i = 0; i < p.length; i++) { const a = p[i]!, b = p[(i + 1) % p.length]!; s += a[0] * b[1] - b[0] * a[1]; } return s / 2; };

/** Outline of a mitred ribbon along a path. */
export function ribbon(p: V2[], w: number): V2[] {
  const n = p.length, L: V2[] = [], R: V2[] = [];
  for (let i = 0; i < n; i++) {
    const a = p[Math.max(0, i - 1)]!, b = p[i]!, c = p[Math.min(n - 1, i + 1)]!, d0: V2 = i ? [b[0] - a[0], b[1] - a[1]] : [c[0] - b[0], c[1] - b[1]], d1: V2 = i < n - 1 ? [c[0] - b[0], c[1] - b[1]] : d0;
    const k0 = Math.hypot(...d0) || 1, k1 = Math.hypot(...d1) || 1, n0: V2 = [-d0[1] / k0, d0[0] / k0], n1: V2 = [-d1[1] / k1, d1[0] / k1], m = Math.min(2, 1 / Math.max(0.2, 1 + n0[0] * n1[0] + n0[1] * n1[1])), x = (n0[0] + n1[0]) * m * w * 0.5, y = (n0[1] + n1[1]) * m * w * 0.5;
    L.push([b[0] + x, b[1] + y]); R.push([b[0] - x, b[1] - y]);
  }
  return [...R, ...L.reverse()];
}

function inset(P: V2[], E: V2[], b: number): V2[] {
  const n = P.length;
  return P.map((p, i) => { const a = E[(i + n - 1) % n]!, c = E[i]!, k = b / Math.max(0.35, 1 + a[0] * c[0] + a[1] * c[1]); return [p[0] - (a[0] + c[0]) * k, p[1] - (a[1] + c[1]) * k]; });
}

/** Drop points closer than `tol` to the line through their kept neighbours. */
function reduce<T>(p: T[], tol: number, dist: (q: T, a: T, b: T) => number): T[] {
  const keep = new Set([0, p.length - 1]);
  const go = (a: number, b: number): void => { let w = tol, at = -1; for (let i = a + 1; i < b; i++) { const d = dist(p[i]!, p[a]!, p[b]!); if (d > w) { w = d; at = i; } } if (at > 0) { keep.add(at); go(a, at); go(at, b); } };
  go(0, p.length - 1); return p.filter((_, i) => keep.has(i));
}
const thin = (p: V3[], tol: number): V3[] => reduce(p, tol, (q, a, b) => { const d = v3.sub(b, a), l = v3.dot(d, d) || 1e-9, t = Math.min(1, Math.max(0, v3.dot(v3.sub(q, a), d) / l)); return v3.len(v3.sub(q, v3.add(a, v3.scale(d, t)))); });
const thin2 = (p: V2[], tol: number): V2[] => reduce(p, tol, (q, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], l = dx * dx + dy * dy || 1e-9, t = Math.min(1, Math.max(0, ((q[0] - a[0]) * dx + (q[1] - a[1]) * dy) / l)); return Math.hypot(q[0] - a[0] - dx * t, q[1] - a[1] - dy * t); });

/** Chamfered box whose chamfers blend the face normals: 44 triangles that read as a rounded edge. */
function softBox(g: Geo, cx: number, cy: number, cz: number, sx: number, sy: number, sz: number, b: number): void {
  const C = [cx, cy, cz], h = [sx / 2, sy / 2, sz / 2]; b = Math.min(b, h[0]! * 0.9, h[1]! * 0.9, h[2]! * 0.9);
  const id: number[] = [], key = (a: number, s: number, u: number, w: number) => a * 8 + (s > 0 ? 4 : 0) + (u > 0 ? 2 : 0) + (w > 0 ? 1 : 0);
  for (let a = 0; a < 3; a++) { const u = (a + 1) % 3, w = (a + 2) % 3; for (const s of [-1, 1]) { for (const su of [-1, 1]) for (const sw of [-1, 1]) {
    const p: V3 = [0, 0, 0], n: V3 = [0, 0, 0]; p[a] = C[a]! + s * h[a]!; p[u] = C[u]! + su * (h[u]! - b); p[w] = C[w]! + sw * (h[w]! - b); n[a] = s;
    id[key(a, s, su, sw)] = a === 2 ? g.v(p, n, p[0], p[1]) : g.v(p, n, p[w], p[u]);
  } const q = (x: number, y: number) => id[key(a, s, x, y)]!; if (s > 0) { g.tri(q(-1, -1), q(1, -1), q(1, 1)); g.tri(q(-1, -1), q(1, 1), q(-1, 1)); } else { g.tri(q(-1, -1), q(1, 1), q(1, -1)); g.tri(q(-1, -1), q(-1, 1), q(1, 1)); } } }
  for (let a = 0; a < 3; a++) { const B = (a + 1) % 3, D = (a + 2) % 3; for (const sb of [-1, 1]) for (const sd of [-1, 1]) {
    const b0 = id[key(B, sb, sd, -1)]!, b1 = id[key(B, sb, sd, 1)]!, d0 = id[key(D, sd, -1, sb)]!, d1 = id[key(D, sd, 1, sb)]!;
    if (sb * sd > 0) { g.tri(b0, d0, d1); g.tri(b0, d1, b1); } else { g.tri(b0, d1, d0); g.tri(b0, b1, d1); }
  } }
  for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) { const a = id[key(0, x, y, z)]!, c = id[key(1, y, z, x)]!, d = id[key(2, z, x, y)]!; if (x * y * z > 0) g.tri(a, c, d); else g.tri(a, d, c); }
}
