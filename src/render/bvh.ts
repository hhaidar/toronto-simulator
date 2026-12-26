/** Binned-SAH BVH builder. Primitives are parallelograms or triangles, 12 floats each (see Prim in rt.wgsl). */
export interface Bvh { nodes: ArrayBuffer; prims: ArrayBuffer; nodeCount: number; primCount: number; depth: number }

export const PRIM_QUAD = 1;
export const PrimKind = { Wall: 0, Roof: 1, Mesh: 2, /** LED board, `mat` = what it shows */ Screen: 3 } as const;
export const primFlags = (quad: boolean, kind: number, mat = 0) => (quad ? 1 : 0) | (kind << 1) | (mat << 4);

export class PrimList {
  f = new Float32Array(12 * 4096);
  u = new Uint32Array(this.f.buffer);
  n = 0;
  push(ax: number, ay: number, az: number, bx: number, by: number, bz: number, cx: number, cy: number, cz: number, flags: number, id: number, aux = 0): void {
    if ((this.n + 1) * 12 > this.f.length) {
      const g = new Float32Array(this.f.length * 2);
      g.set(this.f); this.f = g; this.u = new Uint32Array(g.buffer);
    }
    const o = this.n++ * 12, f = this.f;
    f[o] = ax; f[o + 1] = ay; f[o + 2] = az; this.u[o + 3] = flags;
    f[o + 4] = bx; f[o + 5] = by; f[o + 6] = bz; this.u[o + 7] = id;
    f[o + 8] = cx; f[o + 9] = cy; f[o + 10] = cz; this.u[o + 11] = aux;
  }
}

/** A list again, out of its used part; `ids`: other numbers for the materials in it. Works on `f` itself. */
export function primsOf(f: Float32Array<ArrayBuffer>, ids: Uint16Array): PrimList {
  const list = new PrimList(), u = (list.u = new Uint32Array(f.buffer)); list.f = f; list.n = f.length / 12;
  for (let i = 3; i < u.length; i += 12) if (((u[i]! >> 1) & 7) === PrimKind.Mesh) u[i] = primFlags((u[i]! & 1) === 1, PrimKind.Mesh, ids[u[i]! >>> 4]!);
  return list;
}

const BINS = 16, LEAF = 4;

/**
 * Boxes and centres lie together, nine numbers for each primitive, and are moved along with the order: whoever goes through a stretch of it reads memory from front to back. All three axes are looked at in one
 * go, and of the 16 bins only those that hold something, which for the many small nodes are few. The boxes of both halves follow from the bins.
 */
export function buildBvh(list: PrimList): Bvh {
  const n = list.n, F = list.f, U = list.u, B = new Float32Array(n * 9), order = new Uint32Array(n);
  for (let i = 0, o = 0, p = 0; i < n; i++, o += 12, p += 9) {
    order[i] = i; const quad = (U[o + 3]! & 1) === 1;
    for (let k = 0; k < 3; k++) {
      const a = F[o + k]!, b = a + F[o + 4 + k]!, c = a + F[o + 8 + k]!, d = quad ? b + F[o + 8 + k]! : a;
      const lo = Math.min(a, b, c, d) - 1e-3, hi = Math.max(a, b, c, d) + 1e-3; B[p + k] = lo; B[p + 3 + k] = hi; B[p + 6 + k] = (lo + hi) / 2;
    }
  }
  let cap = Math.max(64, n), nf = new Float32Array(cap * 16), nu = new Uint32Array(nf.buffer), nodes = 0, maxDepth = 0;
  /** The box around a stretch, written to a node. */
  const bb = (lo: number, hi: number, at: number): void => {
    let ax = Infinity, ay = Infinity, az = Infinity, bx = -Infinity, by = -Infinity, bz = -Infinity;
    for (let p = lo * 9, e = hi * 9; p < e; p += 9) { const x = B[p]!, y = B[p + 1]!, z = B[p + 2]!, X = B[p + 3]!, Y = B[p + 4]!, Z = B[p + 5]!; if (x < ax) ax = x; if (y < ay) ay = y; if (z < az) az = z; if (X > bx) bx = X; if (Y > by) by = Y; if (Z > bz) bz = Z; }
    nf[at] = ax; nf[at + 1] = ay; nf[at + 2] = az; nf[at + 4] = bx; nf[at + 5] = by; nf[at + 6] = bz;
  };
  /** Per axis and bin: how many, and the box around them. */ const cnt = new Int32Array(BINS * 3), bl = new Float32Array(BINS * 18), ra = new Float32Array(BINS), first = new Float64Array(3), scale = new Float64Array(3), used = new Int32Array(3);
  /** Puts bin `b` of axis `k` around what is in it and `p`. */
  const into = (k: number, b: number, p: number): void => {
    const c = k * BINS + b, o = c * 6; if (!((used[k]! >> b) & 1)) { used[k]! |= 1 << b; cnt[c] = 1; bl[o] = B[p]!; bl[o + 1] = B[p + 1]!; bl[o + 2] = B[p + 2]!; bl[o + 3] = B[p + 3]!; bl[o + 4] = B[p + 4]!; bl[o + 5] = B[p + 5]!; return; }
    cnt[c]!++; if (B[p]! < bl[o]!) bl[o] = B[p]!; if (B[p + 1]! < bl[o + 1]!) bl[o + 1] = B[p + 1]!; if (B[p + 2]! < bl[o + 2]!) bl[o + 2] = B[p + 2]!; if (B[p + 3]! > bl[o + 3]!) bl[o + 3] = B[p + 3]!; if (B[p + 4]! > bl[o + 4]!) bl[o + 4] = B[p + 4]!; if (B[p + 5]! > bl[o + 5]!) bl[o + 5] = B[p + 5]!;
  };
  /** The box around the bins `from` to `to` of an axis, written to a node. */
  const boxOf = (k: number, from: number, to: number, at: number): void => {
    let ax = Infinity, ay = Infinity, az = Infinity, bx = -Infinity, by = -Infinity, bz = -Infinity;
    for (let b = from; b <= to; b++) if ((used[k]! >> b) & 1) { const o = (k * BINS + b) * 6; ax = Math.min(ax, bl[o]!); ay = Math.min(ay, bl[o + 1]!); az = Math.min(az, bl[o + 2]!); bx = Math.max(bx, bl[o + 3]!); by = Math.max(by, bl[o + 4]!); bz = Math.max(bz, bl[o + 5]!); }
    nf[at] = ax; nf[at + 1] = ay; nf[at + 2] = az; nf[at + 4] = bx; nf[at + 5] = by; nf[at + 6] = bz;
  };
  /** Divides a stretch where it costs least, and writes the boxes of both halves to node `at`. */
  const split = (lo: number, hi: number, at: number): number => {
    let ax = Infinity, ay = Infinity, az = Infinity, bx = -Infinity, by = -Infinity, bz = -Infinity; const from = lo * 9, to = hi * 9;
    for (let p = from + 6; p < to; p += 9) { const x = B[p]!, y = B[p + 1]!, z = B[p + 2]!; if (x < ax) ax = x; if (x > bx) bx = x; if (y < ay) ay = y; if (y > by) by = y; if (z < az) az = z; if (z > bz) bz = z; }
    const wx = !(bx - ax < 1e-5), wy = !(by - ay < 1e-5), wz = !(bz - az < 1e-5), sx = BINS / (bx - ax), sy = BINS / (by - ay), sz = BINS / (bz - az), top = BINS - 1; used[0] = used[1] = used[2] = 0; first[0] = ax; first[1] = ay; first[2] = az; scale[0] = sx; scale[1] = sy; scale[2] = sz;
    for (let p = from; p < to; p += 9) { if (wx) into(0, Math.min(top, ((B[p + 6]! - ax) * sx) | 0), p); if (wy) into(1, Math.min(top, ((B[p + 7]! - ay) * sy) | 0), p); if (wz) into(2, Math.min(top, ((B[p + 8]! - az) * sz) | 0), p); }
    let best = Infinity, axis = -1, pos = 0;
    for (let k = 0; k < 3; k++) {
      const mask = used[k]!; if (!mask) continue; let c = 0, x = Infinity, y = Infinity, z = Infinity, X = -Infinity, Y = -Infinity, Z = -Infinity;
      const grow = (b: number): number => { const o = (k * BINS + b) * 6; if (bl[o]! < x) x = bl[o]!; if (bl[o + 1]! < y) y = bl[o + 1]!; if (bl[o + 2]! < z) z = bl[o + 2]!; if (bl[o + 3]! > X) X = bl[o + 3]!; if (bl[o + 4]! > Y) Y = bl[o + 4]!; if (bl[o + 5]! > Z) Z = bl[o + 5]!; c += cnt[k * BINS + b]!; const u = X - x, v = Y - y, w = Z - z; return (u * v + v * w + w * u) * c; };
      for (let m = mask; m; ) { const b = 31 - Math.clz32(m); m ^= 1 << b; ra[b] = grow(b); }
      c = 0; x = y = z = Infinity; X = Y = Z = -Infinity;
      for (let m = mask; ; ) { const b = 31 - Math.clz32(m & -m); m &= m - 1; if (!m) break; const cost = grow(b) + ra[31 - Math.clz32(m & -m)]!; if (cost < best) { best = cost; axis = k; pos = b; } }
    }
    const half = (lo + hi) >> 1; if (axis < 0) { bb(lo, half, at); bb(half, hi, at + 8); return half; }
    const min = first[axis]!, s = scale[axis]!, q = 6 + axis; let i = lo, j = hi - 1;
    while (i <= j) {
      if (Math.min(top, ((B[i * 9 + q]! - min) * s) | 0) <= pos) { i++; continue; }
      const t = order[i]!; order[i] = order[j]!; order[j] = t; for (let a = i * 9, b = j * 9, e = a + 9; a < e; a++, b++) { const v = B[a]!; B[a] = B[b]!; B[b] = v; } j--;
    }
    if (i === lo || i === hi) { bb(lo, half, at); bb(half, hi, at + 8); return half; } boxOf(axis, 0, pos, at); boxOf(axis, pos + 1, top, at + 8); return i;
  };
  // returns a child reference
  const build = (lo: number, hi: number, depth: number): number => {
    if (depth > maxDepth) maxDepth = depth;
    if (hi - lo <= LEAF) return (0x80000000 | ((hi - lo) << 24) | lo) >>> 0;
    if (nodes === cap) { cap *= 2; const g = new Float32Array(cap * 16); g.set(nf); nf = g; nu = new Uint32Array(g.buffer); }
    const id = nodes++, mid = split(lo, hi, id * 16), l = build(lo, mid, depth + 1), r = build(mid, hi, depth + 1); nu[id * 16 + 3] = l; nu[id * 16 + 7] = r; return id;
  };
  if (n <= LEAF) { // degenerate scene: one node whose right child is empty
    nodes = 1; bb(0, n, 0); nf.fill(1e9, 8, 11); nf.fill(-1e9, 12, 15); nu[3] = (0x80000000 | (n << 24)) >>> 0; nu[7] = 0x80000000;
  } else build(0, n, 0);
  const out = new Uint32Array(n * 12);
  for (let i = 0, k = 0; i < n; i++) for (let o = order[i]! * 12, e = o + 12; o < e; ) out[k++] = U[o++]!;
  return { nodes: nf.buffer.slice(0, nodes * 64) as ArrayBuffer, prims: out.buffer as ArrayBuffer, nodeCount: nodes, primCount: n, depth: maxDepth };
}
