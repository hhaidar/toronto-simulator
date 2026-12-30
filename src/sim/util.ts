/** Small numeric helpers. Nothing in here allocates once constructed, except the clearly marked build-time parts. */
import { WORLD, worldGrid, type WorldGrid } from '../shared/geo-ref.ts';
import type { Poly } from '../shared/city-types.ts';

export const TAU = Math.PI * 2;
/** Length of a vector. Math.hypot guards against overflow and is ten times slower for it. */
export const hypot = (x: number, z: number): number => Math.sqrt(x * x + z * z);
export const clamp = (v: number, a: number, b: number): number => (v < a ? a : v > b ? b : v);
/** Is a step as short as those of a city that stands still (STILL in app/simulation.ts)? */
export const still = (dt: number): boolean => dt < 1e-4;
/** Seconds for whatever only looks who or what should be there by now, and puts them where nobody sees it. While the city stands still the pictures count: whoever goes on in it would come to empty places. */
export const looking = (dt: number): number => (dt > 0 && still(dt) ? 1 / 60 : dt);
export const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
export const smooth = (a: number, b: number, v: number): number => { const t = clamp01((v - a) / (b - a)); return t * t * (3 - 2 * t); };
/** Wrap to -PI..PI. */
export const wrap = (a: number): number => (a > Math.PI ? a - TAU * Math.floor((a + Math.PI) / TAU) : a < -Math.PI ? a + TAU * Math.floor((Math.PI - a) / TAU) : a);
/** World yaw of a direction (0 = -Z, counter-clockwise from above). */
export const yawOf = (dx: number, dz: number): number => Math.atan2(-dx, -dz);

/** mulberry32 with its state in a typed array, so drawing numbers never touches the heap. */
export class Rand {
  private readonly s = new Uint32Array(1);
  constructor(seed: number) { this.s[0] = (seed ^ 0x9e3779b9) >>> 0; }
  next(): number {
    const a = (this.s[0]! + 0x6d2b79f5) | 0;
    this.s[0] = a;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  range(a: number, b: number): number { return a + (b - a) * this.next(); }
  int(n: number): number { return Math.min(n - 1, Math.floor(this.next() * n)); }
  /** Roughly normal, clipped to ±2.4 sigma. */
  gauss(mean: number, sd: number): number { return mean + sd * clamp((this.next() + this.next() + this.next() + this.next() - 2) * 1.73, -2.4, 2.4); }
}

/** Stable 0..1 hash of an integer pair. */
export function hash2(a: number, b: number): number {
  let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

// ------------------------------------------------------------------------------------------------ build-time geometry

/** Flat polyline with a uniform spacing no larger than `step` (both ends kept). */
export function resample(p: ArrayLike<number>, step: number): number[] {
  const n = p.length >> 1, cum = [0];
  for (let i = 1; i < n; i++) cum.push(cum[i - 1]! + hypot(p[i * 2]! - p[i * 2 - 2]!, p[i * 2 + 1]! - p[i * 2 - 1]!));
  const L = cum[n - 1]!, m = Math.max(1, Math.ceil(L / step - 1e-6)), out: number[] = [];
  for (let k = 0, i = 0; k <= m; k++) {
    const s = (L * k) / m;
    while (i < n - 2 && cum[i + 1]! < s) i++;
    const d = cum[i + 1]! - cum[i]!, t = d > 1e-9 ? clamp01((s - cum[i]!) / d) : 0;
    out.push(p[i * 2]! + (p[i * 2 + 2]! - p[i * 2]!) * t, p[i * 2 + 1]! + (p[i * 2 + 3]! - p[i * 2 + 1]!) * t);
  }
  return out;
}
export function polyLength(p: ArrayLike<number>): number {
  let L = 0;
  for (let i = 2; i < p.length; i += 2) L += hypot(p[i]! - p[i - 2]!, p[i + 1]! - p[i - 1]!);
  return L;
}
/** Laplacian smoothing with fixed ends. */
export function relax(p: number[], passes: number): number[] {
  let a = p.slice();
  for (let k = 0; k < passes; k++) {
    const b = a.slice();
    for (let i = 2; i < a.length - 2; i++) b[i] = a[i]! * 0.5 + (a[i - 2]! + a[i + 2]!) * 0.25;
    a = b;
  }
  return a;
}
/** Point and unit tangent at arc length s of a flat polyline (extrapolates past the ends). */
export function along(p: ArrayLike<number>, s: number): [number, number, number, number] {
  const n = p.length >> 1;
  let i = 0, acc = 0;
  for (; i < n - 1; i++) {
    const dx = p[i * 2 + 2]! - p[i * 2]!, dz = p[i * 2 + 3]! - p[i * 2 + 1]!, d = hypot(dx, dz);
    if (d < 1e-9 && i < n - 2) continue;
    if (acc + d >= s || i === n - 2) { const q = d || 1, t = (s - acc) / q; return [p[i * 2]! + dx * t, p[i * 2 + 1]! + dz * t, dx / q, dz / q]; }
    acc += d;
  }
  return [p[0]!, p[1]!, 1, 0];
}
/** Nearest point on a polyline: [distance, arc length, signed offset (right positive), x, z]. */
export function project(p: ArrayLike<number>, x: number, z: number): [number, number, number, number, number] {
  let best = Infinity, bs = 0, bo = 0, bx = 0, bz = 0, acc = 0;
  for (let i = 0; i + 3 < p.length; i += 2) {
    const ax = p[i]!, az = p[i + 1]!, dx = p[i + 2]! - ax, dz = p[i + 3]! - az, L2 = dx * dx + dz * dz, L = Math.sqrt(L2);
    if (L < 1e-9) continue;
    const t = clamp01(((x - ax) * dx + (z - az) * dz) / L2), qx = ax + dx * t, qz = az + dz * t, d = hypot(x - qx, z - qz);
    if (d < best) { best = d; bs = acc + t * L; bx = qx; bz = qz; bo = ((x - ax) * -dz + (z - az) * dx) / L; }
    acc += L;
  }
  return [best, bs, bo, bx, bz];
}

/** Is the point within r of the polyline? */
export function within(p: ArrayLike<number>, x: number, z: number, r: number): boolean {
  const r2 = r * r, x0 = x - r, x1 = x + r, z0 = z - r, z1 = z + r;
  for (let i = 0; i + 3 < p.length; i += 2) {
    const ax = p[i]!, az = p[i + 1]!, bx = p[i + 2]!, bz = p[i + 3]!;
    if ((ax < x0 && bx < x0) || (ax > x1 && bx > x1) || (az < z0 && bz < z0) || (az > z1 && bz > z1)) continue;
    const dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz, t = L2 < 1e-12 ? 0 : clamp01(((x - ax) * dx + (z - az) * dz) / L2), ex = ax + dx * t - x, ez = az + dz * t - z;
    if (ex * ex + ez * ez <= r2) return true;
  }
  return false;
}
/** Bounding box [x0, z0, x1, z1]. */
export function boundsOf(p: ArrayLike<number>): [number, number, number, number] {
  let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity;
  for (let i = 0; i < p.length; i += 2) { a = Math.min(a, p[i]!); c = Math.max(c, p[i]!); b = Math.min(b, p[i + 1]!); d = Math.max(d, p[i + 1]!); }
  return [a, b, c, d];
}

/**
 * One bit per cell of the world: used for "is this asphalt?" and for a rough idea of what is open sky. Kept in squares of 32 by 32 cells. One in which nothing is set takes no room, and neither does one that is
 * set all over (`tight`): of a map ten kilometres wide most squares are one or the other.
 */
export class Mask {
  /** Cells in a row and rows, both multiples of 32. */ readonly n: number; readonly h: number;
  /** Squares in a row, and which 32 words of `bits` each of them has: the first 32 are the empty square, the next the full one. */ private readonly w: number; private readonly of: Int32Array;
  private bits = new Uint32Array(2048); private used = 2;
  constructor(readonly cell: number, readonly x0: number = WORLD.minX - 40, readonly z0: number = WORLD.minZ - 40, wide: number = WORLD.sizeX + 80, deep: number = WORLD.sizeZ + 80) {
    this.n = Math.ceil(wide / cell / 32) * 32; this.h = Math.ceil(deep / cell / 32) * 32; this.w = this.n / 32; this.of = new Int32Array(this.w * (this.h / 32)); this.bits.fill(0xffffffff, 32, 64);
  }
  /** One that came from a worker, as a plain object. */ static again(m: Mask): Mask { return Object.setPrototypeOf(m, Mask.prototype) as Mask; }
  /** The memory it takes, to hand over instead of copying. */ get buffers(): ArrayBuffer[] { return [this.of.buffer as ArrayBuffer, this.bits.buffer as ArrayBuffer]; }
  at(x: number, z: number): boolean {
    const i = Math.floor((x - this.x0) / this.cell), j = Math.floor((z - this.z0) / this.cell);
    if (i < 0 || j < 0 || i >= this.n || j >= this.h) return false;
    return ((this.bits[(this.of[(j >> 5) * this.w + (i >> 5)]! << 5) + (j & 31)]! >>> (i & 31)) & 1) === 1;
  }
  /** Where the words of a square begin, now that something is to be written there. */
  private own(q: number): number {
    const k = this.of[q]!; if (k > 1) return k << 5; const o = this.used * 32; if (o + 32 > this.bits.length) { const more = new Uint32Array(this.bits.length * 2); more.set(this.bits); this.bits = more; }
    if (k) this.bits.fill(0xffffffff, o, o + 32); this.of[q] = this.used++; return o;
  }
  set(i: number, j: number): void { if (i >= 0 && j >= 0 && i < this.n && j < this.h) { const o = this.own((j >> 5) * this.w + (i >> 5)) + (j & 31); this.bits[o] = this.bits[o]! | (1 << (i & 31)); } }
  /** Cells a..b of row j, a word at a time. */
  private span(j: number, a: number, b: number): void {
    if (a > b) return; const row = (j >> 5) * this.w, l = j & 31, w0 = a >> 5, w1 = b >> 5, first = -1 << (a & 31), last = -1 >>> (31 - (b & 31));
    for (let w = w0; w <= w1; w++) { if (this.of[row + w] === 1) continue; const o = this.own(row + w) + l; this.bits[o] = this.bits[o]! | ((w === w0 ? first : -1) & (w === w1 ? last : -1)); }
  }
  /** Even-odd scanline fill, sampling cell centres. */
  fill(p: Poly): void {
    const rings = [p.outer, ...(p.holes ?? [])], c = this.cell;
    let lo = Infinity, hi = -Infinity;
    for (let i = 1; i < p.outer.length; i += 2) { const z = p.outer[i]!; if (z < lo) lo = z; if (z > hi) hi = z; }
    const j0 = Math.max(0, Math.ceil((lo - this.z0) / c - 0.5)), j1 = Math.min(this.h - 1, Math.floor((hi - this.z0) / c - 0.5));
    if (j1 < j0) return;
    const rows: number[][] = Array.from({ length: j1 - j0 + 1 }, () => []);
    for (const r of rings) for (let i = 0, m = r.length; i < m; i += 2) {
      const k = (i + 2) % m, ax = r[i]!, az = r[i + 1]!, bx = r[k]!, bz = r[k + 1]!;
      if (az === bz) continue;
      const a = Math.max(j0, Math.ceil((Math.min(az, bz) - this.z0) / c - 0.5)), b = Math.min(j1, Math.ceil((Math.max(az, bz) - this.z0) / c - 0.5) - 1);
      for (let j = a; j <= b; j++) rows[j - j0]!.push(ax + (bx - ax) * ((this.z0 + (j + 0.5) * c - az) / (bz - az)));
    }
    for (let j = j0; j <= j1; j++) {
      const xs = rows[j - j0]!.sort((a, b) => a - b);
      for (let k = 0; k + 1 < xs.length; k += 2) {
        const a = Math.max(0, Math.ceil((xs[k]! - this.x0) / c - 0.5)), b = Math.min(this.n - 1, Math.ceil((xs[k + 1]! - this.x0) / c - 0.5) - 1);
        this.span(j, a, b);
      }
    }
  }
  /** Turns it round inside these boxes, and empties it everywhere else. */
  turn(boxes: readonly (readonly [x0: number, z0: number, x1: number, z1: number])[]): void {
    const c = this.cell, W = this.w, all = boxes.map(([x0, z0, x1, z1]) => { const line = new Int32Array(W), a = Math.max(0, Math.round((x0 - this.x0) / c)), b = Math.min(this.n, Math.round((x1 - this.x0) / c)); for (let i = a; i < b; i++) line[i >> 5] = line[i >> 5]! | (1 << (i & 31)); return { line, from: Math.round((z0 - this.z0) / c), to: Math.round((z1 - this.z0) / c) }; });
    for (let q = 0; q < this.of.length; q++) {
      const i = q % W, j = Math.floor(q / W) * 32, here = all.filter((r) => r.line[i] && j + 31 >= r.from && j < r.to); if (!here.length) { this.of[q] = 0; continue; } if (this.of[q]! < 2 && here.some((r) => r.line[i] === -1 && j >= r.from && j + 31 < r.to)) { this.of[q] = 1 - this.of[q]!; continue; }
      const o = this.own(q); for (let l = 0; l < 32; l++) { let m = 0; for (const r of here) if (j + l >= r.from && j + l < r.to) m |= r.line[i]!; this.bits[o + l] = ~this.bits[o + l]! & m; }
    }
  }
  /** Grow by `cells` in both axes (square structuring element). */
  grow(cells: number): void {
    const W = this.w, H = this.h / 32;
    for (let pass = 0; pass < cells; pass++) {
      const of = this.of.slice(), src = this.bits.slice(0, this.used * 32), S = (q: number, l: number): number => src[(of[q]! << 5) + l]!;
      for (let y = 0, q = 0; y < H; y++) for (let x = 0; x < W; x++, q++) {
        if (!of[q] && !(x > 0 && of[q - 1]) && !(x < W - 1 && of[q + 1]) && !(y > 0 && of[q - W]) && !(y < H - 1 && of[q + W])) continue; if (of[q] === 1) continue; let at = -1;
        for (let l = 0; l < 32; l++) {
          const v = S(q, l); let o = v | (v << 1) | (v >>> 1);
          if (x > 0) o |= S(q - 1, l) >>> 31;
          if (x < W - 1) o |= S(q + 1, l) << 31;
          if (l > 0) o |= S(q, l - 1); else if (y > 0) o |= S(q - W, 31);
          if (l < 31) o |= S(q, l + 1); else if (y < H - 1) o |= S(q + W, 0);
          if (o !== (v | 0)) { if (at < 0) at = this.own(q); this.bits[at + l] = o; }
        }
      }
    }
  }
  /** Takes away what is set in `m`, which has the same cells. */
  without(m: Mask): void { for (let q = 0; q < this.of.length; q++) { const k = m.of[q]!; if (!k || !this.of[q]) continue; const o = this.own(q); for (let l = 0; l < 32; l++) this.bits[o + l] = this.bits[o + l]! & ~m.bits[(k << 5) + l]!; } }
  /** Adds what is set in `m`, except where `but` is set too. */
  with(m: Mask, but: Mask): void { for (let q = 0; q < this.of.length; q++) { const k = m.of[q]!, b = but.of[q]!; if (!k || b === 1 || this.of[q] === 1) continue; const o = this.own(q); for (let l = 0; l < 32; l++) this.bits[o + l] = this.bits[o + l]! | (m.bits[(k << 5) + l]! & ~but.bits[(b << 5) + l]!); } }
  /** Adds what is set there, which begins at the same corner. */
  plus(m: Mask): this { for (let q = 0; q < this.of.length; q++) { const b = m.of[q]!; if (!b || this.of[q] === 1) continue; if (b === 1) { this.of[q] = 1; continue; } const o = this.own(q), p = b << 5; for (let l = 0; l < 32; l++) this.bits[o + l] = this.bits[o + l]! | m.bits[p + l]!; } return this; }
  copy(): Mask { return Object.assign(Object.create(Mask.prototype) as Mask, this, { of: this.of.slice(), bits: this.bits.slice() }); }
  /** When nothing more is written: gives back the squares that are set all over or not at all, and the room for more. */
  tight(): this {
    const B = this.bits; let n = 2; for (let q = 0; q < this.of.length; q++) { const k = this.of[q]!; if (k < 2) continue; let all = -1, any = 0; for (let o = k << 5, e = o + 32; o < e; o++) { all &= B[o]!; any |= B[o]!; } if (all === -1 || !any) this.of[q] = any ? 1 : 0; else n++; }
    const out = new Uint32Array(n * 32); out.fill(0xffffffff, 32, 64); let at = 2; for (let q = 0; q < this.of.length; q++) { const k = this.of[q]!; if (k < 2) continue; out.set(B.subarray(k << 5, (k << 5) + 32), at * 32); this.of[q] = at++; } this.bits = out; this.used = n; return this;
  }
}

/** What lies in each of very many cells, most of which are empty: one list after the other. Of 64 cells in a row with nothing in them only the place is kept where the next list begins. Plain numbers, so that a worker can hand it over. */
export interface Rows { /** Which 64 numbers of `fine`; below zero: -1 minus the start of all 64. */ page: Int32Array; fine: Int32Array; list: Int32Array }
/** Where the list of cell k begins; it ends where that of k + 1 begins. */
export const startOf = (r: Rows, k: number): number => { const p = r.page[k >> 6]!; return p < 0 ? -1 - p : r.fine[(p << 6) + (k & 63)]!; };
/** `at`: the cell of each entry; `what`: what is written down for it, else its number. In a cell they keep their order. */
export function rowsOf(cells: number, at: Int32Array, what?: ArrayLike<number>): Rows {
  const n = at.length, page = new Int32Array((cells >> 6) + 1); let k = 0, sum = 0; for (let i = 0; i < n; i++) page[at[i]! >> 6] = 1; for (let p = 0; p < page.length; p++) page[p] = page[p] ? k++ : -1;
  const fine = new Int32Array(k * 64), list = new Int32Array(n); for (let i = 0; i < n; i++) { const q = at[i]!, o = (page[q >> 6]! << 6) + (q & 63); fine[o] = fine[o]! + 1; }
  for (let p = 0; p < page.length; p++) { const f = page[p]!; if (f < 0) { page[p] = -1 - sum; continue; } for (let o = f << 6, e = o + 64; o < e; o++) { const c = fine[o]!; fine[o] = sum; sum += c; } }
  const next = fine.slice(); for (let i = 0; i < n; i++) { const q = at[i]!, o = (page[q >> 6]! << 6) + (q & 63); list[next[o]!] = what ? what[i]! : i; next[o] = next[o]! + 1; } return { page, fine, list };
}

/** Points sorted into square cells, for "what is near here?". Build time only. */
export class Buckets {
  private readonly rows: Rows; private readonly g: WorldGrid;
  constructor(readonly x: ArrayLike<number>, readonly z: ArrayLike<number>, count: number, readonly cell: number) {
    const g = (this.g = worldGrid(cell, 320)), at = new Int32Array(count); for (let i = 0; i < count; i++) at[i] = this.row(z[i]!) * g.w + this.col(x[i]!); this.rows = rowsOf(g.w * g.h, at);
  }
  private col(x: number): number { return clamp(Math.floor((x - this.g.x0) / this.cell), 0, this.g.w - 1); }
  private row(z: number): number { return clamp(Math.floor((z - this.g.z0) / this.cell), 0, this.g.h - 1); }
  /** Does `hit` say yes to any point in the cells within r of a place? */
  some(x: number, z: number, r: number, hit: (i: number) => boolean): boolean {
    const i0 = this.col(x - r), i1 = this.col(x + r), j1 = this.row(z + r), w = this.g.w, q = this.rows;
    for (let j = this.row(z - r); j <= j1; j++) for (let k = startOf(q, j * w + i0), e = startOf(q, j * w + i1 + 1); k < e; k++) if (hit(q.list[k]!)) return true;
    return false;
  }
}

/** Growable build-time list that freezes into a typed array. */
export class NumList {
  a: number[] = [];
  push(...v: number[]): void { for (const x of v) this.a.push(x); }
  get length(): number { return this.a.length; }
  f32(): Float32Array { return Float32Array.from(this.a); }
  i32(): Int32Array { return Int32Array.from(this.a); }
  u8(): Uint8Array { return Uint8Array.from(this.a); }
}
/** Compressed rows: rows[i] → list. */
export function csr(rows: number[][]): { start: Int32Array; list: Int32Array } {
  const start = new Int32Array(rows.length + 1);
  for (let i = 0; i < rows.length; i++) start[i + 1] = start[i]! + rows[i]!.length;
  const list = new Int32Array(start[rows.length]!);
  for (let i = 0; i < rows.length; i++) list.set(rows[i]!, start[i]!);
  return { start, list };
}
