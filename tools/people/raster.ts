/** Orthographic software rasteriser: triangle ids + barycentrics. Used for visibility tests and for baking the far LOD. */

export interface Raster { size: [number, number]; /** triangle index or -1 */ tri: Int32Array; /** barycentric of corners 0 and 1 */ b0: Float32Array; b1: Float32Array; z: Float32Array }

/**
 * Projects onto the plane spanned by `right` and `up`, looking along `dir` (nearest = smallest dot with dir).
 * `origin` lands in the middle of the picture. `keep(tri, b0, b1)` may reject a pixel (alpha test).
 */
export function rasterise(
  pos: Float32Array, idx: ArrayLike<number>, right: number[], up: number[], dir: number[], origin: number[], pxPerMetre: number, w: number, h: number,
  keep?: (tri: number, b0: number, b1: number) => boolean, twoSided = true,
): Raster {
  const n = pos.length / 3, sx = new Float32Array(n), sy = new Float32Array(n), sz = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const x = pos[i * 3]! - origin[0]!, y = pos[i * 3 + 1]! - origin[1]!, z = pos[i * 3 + 2]! - origin[2]!;
    sx[i] = (x * right[0]! + y * right[1]! + z * right[2]!) * pxPerMetre + w / 2;
    sy[i] = h / 2 - (x * up[0]! + y * up[1]! + z * up[2]!) * pxPerMetre;
    sz[i] = x * dir[0]! + y * dir[1]! + z * dir[2]!;
  }
  const r: Raster = { size: [w, h], tri: new Int32Array(w * h).fill(-1), b0: new Float32Array(w * h), b1: new Float32Array(w * h), z: new Float32Array(w * h).fill(Infinity) };
  for (let t = 0; t < idx.length / 3; t++) {
    const a = idx[t * 3]!, b = idx[t * 3 + 1]!, c = idx[t * 3 + 2]!;
    const ax = sx[a]!, ay = sy[a]!, bx = sx[b]!, by = sy[b]!, cx = sx[c]!, cy = sy[c]!;
    const area = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
    if (area === 0 || (!twoSided && area > 0)) continue;
    const x0 = Math.max(0, Math.floor(Math.min(ax, bx, cx) - 0.5)), x1 = Math.min(w - 1, Math.ceil(Math.max(ax, bx, cx) - 0.5));
    const y0 = Math.max(0, Math.floor(Math.min(ay, by, cy) - 0.5)), y1 = Math.min(h - 1, Math.ceil(Math.max(ay, by, cy) - 0.5));
    const inv = 1 / area;
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const px = x + 0.5, py = y + 0.5;
      const w0 = ((bx - px) * (cy - py) - (by - py) * (cx - px)) * inv, w1 = ((cx - px) * (ay - py) - (cy - py) * (ax - px)) * inv, w2 = 1 - w0 - w1;
      if (w0 < 0 || w1 < 0 || w2 < 0) continue;
      const z = w0 * sz[a]! + w1 * sz[b]! + w2 * sz[c]!, o = y * w + x;
      if (z >= r.z[o]!) continue;
      if (keep && !keep(t, w0, w1)) continue;
      r.z[o] = z; r.tri[o] = t; r.b0[o] = w0; r.b1[o] = w1;
    }
  }
  return r;
}

/** Evenly spread directions (Fibonacci sphere). */
export function directions(n: number): number[][] {
  return Array.from({ length: n }, (_, i) => { const y = 1 - (2 * (i + 0.5)) / n, r = Math.sqrt(1 - y * y), a = i * 2.399963229728653; return [Math.cos(a) * r, y, Math.sin(a) * r]; });
}
export function basis(dir: number[]): { right: number[]; up: number[] } {
  const u0 = Math.abs(dir[1]!) > 0.95 ? [1, 0, 0] : [0, 1, 0];
  const x = (a: number[], b: number[]) => [a[1]! * b[2]! - a[2]! * b[1]!, a[2]! * b[0]! - a[0]! * b[2]!, a[0]! * b[1]! - a[1]! * b[0]!];
  const n = (v: number[]) => { const l = Math.hypot(...v); return v.map((q) => q / l); };
  const right = n(x(dir, u0)), up = x(right, dir);
  return { right, up };
}
