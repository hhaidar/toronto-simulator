/** Builds plants out of leaves, blades, stems, petals and clipped masses. Free of engine imports: runs in a worker. */
export type V = readonly [number, number, number];
/** As displayed, 0..1. */ export type Rgb = readonly [number, number, number];
/** What a piece is made of, see flora.wgsl. `Tinted` takes the flower colour of its instance. */
export const STUFF = { Leaf: 0, Petal: 1, Stem: 2, Mass: 3, Blade: 4, Plume: 5, Tinted: 6, Strap: 7, Soil: 8, Stone: 9 } as const;
/** Interleaved corners of 24 bytes: position f32×3, normal i8×3 and sway i8, colour u8×3 and stuff u8, u, v, light that gets there, 0. */
export interface PlantMesh { data: ArrayBuffer; n: number; idx: Uint16Array; tris: number }

export const add = (a: V, b: V, k = 1): V => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], cross = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a: V, b: V): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const unit = (a: V): V => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
/** `a` turned about the unit axis `k`. */
export const turn = (a: V, k: V, t: number): V => { const c = Math.cos(t), s = Math.sin(t), x = cross(k, a), d = dot(k, a) * (1 - c); return [a[0] * c + x[0] * s + k[0] * d, a[1] * c + x[1] * s + k[1] * d, a[2] * c + x[2] * s + k[2] * d]; };
/** Compass direction `yaw`, `up` radians above the ground. */
export const aim = (yaw: number, up: number): V => [Math.sin(yaw) * Math.cos(up), Math.sin(up), Math.cos(yaw) * Math.cos(up)];
export const mixC = (a: Rgb, b: Rgb, t: number): Rgb => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t], dim = (a: Rgb, k: number): Rgb => [a[0] * k, a[1] * k, a[2] * k];

/** Half the width of a leaf along its length, 0..1. */
export const SHAPES = {
  lance: (t: number) => Math.sin(Math.PI * t ** 0.75) ** 0.9, oval: (t: number) => Math.sin(Math.PI * t ** 0.85) ** 0.7, heart: (t: number) => Math.min(1, t * 9 + 0.35) * Math.sqrt(Math.max(0, 1 - t ** 1.7)) * (0.8 + 0.35 * Math.sin(Math.PI * Math.min(1, t * 1.6))), strap: (t: number) => Math.min(1, 0.5 + t * 3) * (1 - t ** 3), petal: (t: number) => Math.sin(Math.PI * (0.12 + 0.8 * t)) ** 0.8,
  /** three points, like ivy */ lobed: (t: number) => { const p = [0, 0.42, 0.2, 1, 0.41, 0.52, 0.6, 0.5, 1, 0]; for (let i = 0; i < 8; i += 2) if (t <= p[i + 2]!) return p[i + 1]! + ((p[i + 3]! - p[i + 1]!) * (t - p[i]!)) / (p[i + 2]! - p[i]!); return 0; },
} as const;
export interface LeafLook { shape?: keyof typeof SHAPES; /** tip bends down by so many radians */ bend?: number; /** halves folded up, radians */ fold?: number; segs?: number; stuff?: number; col: Rgb; tip?: Rgb; /** light at the foot and at the tip */ ao?: [number, number]; sway?: [number, number]; twist?: number; /** outside of the plant it belongs to: leaves are lit a little like the whole */ round?: V }

export class Green {
  private readonly f: number[] = []; private readonly nr: number[] = []; private readonly c: number[] = []; private readonly t: number[] = []; private readonly i: number[] = []; private s: number;
  /** `fine` 1 close by, less further away: fewer leaves, but larger ones. */
  constructor(readonly fine: number, seed: number) { this.s = (seed * 2654435761) >>> 0 || 1; }
  rnd(a = 0, b = 1): number { this.s = (this.s + 0x6d2b79f5) >>> 0; let t = this.s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return a + (((t ^ (t >>> 14)) >>> 0) / 4294967296) * (b - a); }
  /** How many of `n` pieces are left at this distance, and how much larger each has to be. */
  few(n: number, least = 0): { n: number; k: number } { const m = Math.max(least, Math.round(n * this.fine)); return { n: m, k: m ? Math.min(3.2, Math.sqrt(n / m)) : 1 }; }
  get detail(): number { return this.fine > 0.7 ? 0 : this.fine > 0.2 ? 1 : 2; }
  get count(): number { return this.f.length / 3; }
  private v(p: V, n: V, c: Rgb, stuff: number, u: number, w: number, ao: number, sway: number): number { this.f.push(p[0], p[1], p[2]); this.nr.push(n[0], n[1], n[2], sway); this.c.push(c[0], c[1], c[2], stuff); this.t.push(u, w, ao); return this.f.length / 3 - 1; }

  /** A leaf from `o` along `d`, its upper side towards `up`. */
  leaf(o: V, d: V, up: V, long: number, wide: number, q: LeafLook): void {
    const D = this.detail, S = Math.max(1, D === 0 ? (q.segs ?? 2) : D === 1 ? Math.min(2, Math.ceil((q.segs ?? 2) / 2)) : 1), shape = SHAPES[q.shape ?? 'oval'], stuff = q.stuff ?? STUFF.Leaf, ao = q.ao ?? [0.7, 1], sw = q.sway ?? [0.2, 0.6], tip = q.tip ?? q.col; let dir = unit(d), side = unit(cross(dir, up)), top = cross(side, dir), c = o; if (q.twist) { side = turn(side, dir, q.twist); top = cross(side, dir); }
    const step = long / S, b = (q.bend ?? 0) / S, folded = D === 0 && !!q.fold, F = q.fold ?? 0, cf = Math.cos(F), sf = Math.sin(F); let last: number[] = []; const up0 = top;
    const lit = (n: V): V => (q.round ? unit(add(add([0, 0, 0], n, 0.42), q.round, 0.58)) : n);
    if (S === 1) { const top = lit(up0); // the simplest leaf: a rhombus
      const m = add(o, dir, long * 0.45), e = add(add(o, dir, long), top, -long * 0.25 * (q.bend ?? 0)), a = this.v(o, top, q.col, stuff, 0.5, 0, ao[0], sw[0]), l = this.v(add(m, side, -wide), top, mixC(q.col, tip, 0.5), stuff, 0, 0.45, (ao[0] + ao[1]) / 2, (sw[0] + sw[1]) / 2), r = this.v(add(m, side, wide), top, mixC(q.col, tip, 0.5), stuff, 1, 0.45, (ao[0] + ao[1]) / 2, (sw[0] + sw[1]) / 2), z = this.v(e, top, tip, stuff, 0.5, 1, ao[1], sw[1]); this.i.push(a, r, l, l, r, z); return;
    }
    for (let s = 0; s <= S; s++) {
      const t = s / S, w = wide * shape(Math.min(0.999, Math.max(0.001, t))), col = mixC(q.col, tip, t), a = ao[0] + (ao[1] - ao[0]) * t, y = sw[0] + (sw[1] - sw[0]) * t * t, now: number[] = [];
      if ((s === S && w < wide * 0.3) || (s === 0 && w < wide * 0.12)) now.push(this.v(c, lit(top), col, stuff, 0.5, t, a, y));
      else if (folded) { const nl = lit(unit(add(add([0, 0, 0], top, cf), side, sf))), nr = lit(unit(add(add([0, 0, 0], top, cf), side, -sf))); now.push(this.v(add(add(c, side, -w * cf), top, w * sf), nl, col, stuff, 0, t, a, y), this.v(c, lit(top), col, stuff, 0.5, t, a * 0.92, y), this.v(add(add(c, side, w * cf), top, w * sf), nr, col, stuff, 1, t, a, y)); }
      else now.push(this.v(add(c, side, -w), lit(unit(add(top, side, 0.38))), col, stuff, 0, t, a, y), this.v(add(c, side, w), lit(unit(add(top, side, -0.38))), col, stuff, 1, t, a, y));
      if (s) { const A = last, B = now; if (A.length === 1) for (let k = 0; k + 1 < B.length; k++) this.i.push(A[0]!, B[k + 1]!, B[k]!); else if (B.length === 1) for (let k = 0; k + 1 < A.length; k++) this.i.push(A[k]!, A[k + 1]!, B[0]!); else for (let k = 0; k + 1 < A.length; k++) this.i.push(A[k]!, A[k + 1]!, B[k]!, B[k]!, A[k + 1]!, B[k + 1]!); }
      last = now; if (s < S) { const half = b * (s ? 1 : 0.5); dir = turn(dir, side, -half); top = turn(top, side, -half); c = add(c, dir, step); }
    }
  }
  /** A stalk through some points, `r` its radius at both ends. */
  stem(path: V[], r: [number, number], col: Rgb, q: { sides?: number; ao?: [number, number]; sway?: [number, number]; stuff?: number; tip?: Rgb } = {}): void {
    const D = this.detail, N = Math.max(3, Math.min(q.sides ?? 3, D ? 3 : 8)), P = D === 2 && path.length > 2 ? [path[0]!, path[path.length - 1]!] : path, L = P.length - 1, ao = q.ao ?? [0.5, 1], sw = q.sway ?? [0, 0.5], k = D ? 1.4 : 1; let ring: number[] = [];
    for (let s = 0; s <= L; s++) { const t = s / L, d = unit(add(P[Math.min(L, s + 1)]!, P[Math.max(0, s - 1)]!, -1)), x = unit(cross(d, Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0])), y = cross(d, x), R = (r[0] + (r[1] - r[0]) * t) * k, now: number[] = [], c = mixC(col, q.tip ?? col, t); for (let j = 0; j < N; j++) { const a = (j / N) * Math.PI * 2, n = add(add([0, 0, 0], x, Math.cos(a)), y, Math.sin(a)); now.push(this.v(add(P[s]!, n, R), n, c, q.stuff ?? STUFF.Stem, j / N, t, ao[0] + (ao[1] - ao[0]) * t, sw[0] + (sw[1] - sw[0]) * t * t)); } if (s) for (let j = 0; j < N; j++) { const e = (j + 1) % N; this.i.push(ring[j]!, now[j]!, ring[e]!, ring[e]!, now[j]!, now[e]!); } ring = now; }
  }
  /** A clipped or grown body: an egg (`square` 2) to a box with round edges (8), bumpy, drawn as dense foliage. `half` sizes, foot at y = 0 when `c` says so. */
  mass(c: V, half: V, col: Rgb, q: { square?: number; bumps?: number; rings?: number; around?: number; ao?: [number, number]; stuff?: number; sway?: number; below?: number; /** narrower towards the foot */ foot?: number } = {}): (a: number, h: number) => V {
    const k = this.detail === 0 ? 1 : this.detail === 1 ? 0.65 : 0.4, R = Math.max(3, Math.round((q.rings ?? 9) * k)), N = Math.max(5, Math.round((q.around ?? 18) * k)), e = q.square ?? 2, ao = q.ao ?? [0.25, 1], ph = this.rnd(0, 9), lo = q.below ?? -0.55, at = (a: number, h: number): V => { const y = Math.sin(h), w = Math.cos(h), x = Math.sin(a) * w, z = Math.cos(a) * w, m = (Math.abs(x) ** e + Math.abs(y) ** e + Math.abs(z) ** e) ** (-1 / e), b = 1 + (q.bumps ?? 0.05) * (Math.sin(a * 3 + ph) * Math.cos(y * 4.5 + ph * 1.3) + 0.8 * Math.sin(a * 5 + ph * 2.1) * Math.cos(y * 7 + ph * 0.7)), o = 1 - (q.foot ?? 0) * Math.max(0, -y); return [c[0] + x * m * b * o * half[0], c[1] + y * m * b * half[1], c[2] + z * m * b * o * half[2]]; };
    const id: number[][] = []; for (let s = 0; s <= R; s++) { const h = Math.asin(lo) + (s / R) * (Math.PI / 2 - Math.asin(lo)), row: number[] = []; for (let j = 0; j < N; j++) { const a = (j / N) * Math.PI * 2, p = at(a, h), n = unit(cross(add(at(a + 0.05, h), at(a - 0.05, h), -1), add(at(a, Math.min(Math.PI / 2 - 0.01, h + 0.05)), at(a, h - 0.05), -1))), u: V = s === R ? [0, 1, 0] : n, t = s / R; row.push(this.v(p, u, col, q.stuff ?? STUFF.Mass, j / N, t, ao[0] + (ao[1] - ao[0]) * Math.min(1, t * 1.3), (q.sway ?? 0.1) * t)); } id.push(row); }
    for (let s = 0; s < R; s++) for (let j = 0; j < N; j++) { const a = id[s]![j]!, b = id[s]![(j + 1) % N]!, d = id[s + 1]![j]!, g = id[s + 1]![(j + 1) % N]!; this.i.push(a, b, d); if (s < R - 1) this.i.push(d, b, g); } return at;
  }
  /** A sheet of nu × nv panes through `f(u, v)`; normals come from its shape. */
  wall(nu: number, nv: number, f: (u: number, v: number) => { p: V; ao: number }, col: Rgb, stuff: number): void {
    const id: number[][] = []; for (let i = 0; i <= nu; i++) { const row: number[] = []; for (let j = 0; j <= nv; j++) { const u = i / nu, w = j / nv, q = f(u, w), e = 0.01, n = unit(cross(add(f(u, Math.min(1, w + e)).p, f(u, Math.max(0, w - e)).p, -1), add(f(Math.min(1, u + e), w).p, f(Math.max(0, u - e), w).p, -1))); row.push(this.v(q.p, n, col, stuff, u, w, q.ao, 0)); } id.push(row); }
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = id[i]![j]!, b = id[i + 1]![j]!, c = id[i]![j + 1]!, d = id[i + 1]![j + 1]!; this.i.push(a, c, b, b, c, d); }
  }
  /** A flower: petals around a middle. `open` 0 a cup … 1.6 flat, more hangs down. */
  flower(o: V, d: V, r: number, q: { petals: number; segs?: number; wide?: number; open: number; col: Rgb; heart: Rgb; stuff?: number; eye?: number; cone?: number; ao?: number; bend?: number; sway?: number }): void {
    const D = this.detail, axis = unit(d), x = unit(cross(axis, Math.abs(axis[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0])), stuff = q.stuff ?? STUFF.Petal, n = D ? Math.max(3, Math.round(q.petals * (D === 1 ? 0.6 : 0.4))) : q.petals, wide = (q.wide ?? 0.4) * r * Math.sqrt(q.petals / n), ao = q.ao ?? 1, sway = q.sway ?? 0.7, eye = q.eye ?? 0.2;
    if (D === 2) { const a = this.v(add(o, axis, r * 0.2), axis, q.col, stuff, 0.5, 0.5, ao, sway), y = cross(axis, x); let first = -1, was = -1; for (let j = 0; j <= 5; j++) { const t = (j / 5) * Math.PI * 2, p = j === 5 ? first : this.v(add(add(o, x, Math.cos(t) * r), y, Math.sin(t) * r), axis, q.col, stuff, 0.5, 0.9, ao, sway); if (j) this.i.push(a, was, p); else first = p; was = p; } return; }
    for (let j = 0; j < n; j++) { const a = (j / n) * Math.PI * 2 + this.rnd(-0.12, 0.12), out = turn(x, axis, a), dir = unit(add(add([0, 0, 0], axis, Math.cos(q.open)), out, Math.sin(q.open))), top = unit(add(add([0, 0, 0], axis, Math.sin(q.open)), out, -Math.cos(q.open))); this.leaf(add(o, out, r * eye * 0.6), dir, top, r * (1 - eye * 0.4) * this.rnd(0.9, 1.08), wide, { shape: 'petal', segs: q.segs ?? 2, bend: q.bend ?? 0.3, stuff, col: dim(q.col, 0.82), tip: q.col, ao: [ao * 0.8, ao], sway: [sway, sway] }); }
    if (eye > 0) { const h = q.cone ?? 0.25, m = D ? 5 : 8, top = this.v(add(o, axis, r * eye * (h * 2 + 0.3)), axis, dim(q.heart, 1.1), STUFF.Stem, 0.5, 0.5, ao, sway), y = cross(axis, x), rim: number[] = []; for (let j = 0; j < m; j++) { const a = (j / m) * Math.PI * 2, u = add(add([0, 0, 0], x, Math.cos(a)), y, Math.sin(a)); rim.push(this.v(add(add(o, u, r * eye), axis, r * eye * 0.25), unit(add(u, axis, 0.8)), q.heart, STUFF.Stem, 0.5, 0.5, ao * 0.8, sway)); } for (let j = 0; j < m; j++) this.i.push(top, rim[j]!, rim[(j + 1) % m]!); }
  }
  build(): PlantMesh {
    const n = this.count, data = new ArrayBuffer(n * 24), F = new Float32Array(data), I = new Int8Array(data), U = new Uint8Array(data), b = (x: number) => Math.max(0, Math.min(255, Math.round(x * 255))); if (n > 65535) throw new Error(`plant with ${n} corners`);
    for (let k = 0; k < n; k++) { F.set([this.f[k * 3]!, this.f[k * 3 + 1]!, this.f[k * 3 + 2]!], k * 6); const o = k * 24; for (let e = 0; e < 4; e++) I[o + 12 + e] = Math.max(-127, Math.min(127, Math.round(this.nr[k * 4 + e]! * 127))); for (let e = 0; e < 3; e++) U[o + 16 + e] = b(this.c[k * 4 + e]!); U[o + 19] = this.c[k * 4 + 3]!; for (let e = 0; e < 3; e++) U[o + 20 + e] = b(this.t[k * 3 + e]!); }
    return { data, n, idx: Uint16Array.from(this.i), tris: this.i.length / 3 };
  }
}
