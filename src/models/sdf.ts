/** Sculpting: a solid is given as a distance function (negative inside), and gets a smooth skin of roughly equal quads (surface nets). */
import { hyp, v3, type Geo, type V3 } from '../core/geo.ts';

export type Solid = (x: number, y: number, z: number) => number;

/** Union that melts the parts into each other over a width of k. */
export const melt = (a: number, b: number, k: number): number => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
/** a without b, with a soft edge. */
export const carve = (a: number, b: number, k: number): number => -melt(-a, b, k);
export const egg = (x: number, y: number, z: number, cx: number, cy: number, cz: number, rx: number, ry: number, rz: number): number => { const a = (x - cx) / rx, b = (y - cy) / ry, c = (z - cz) / rz, l = Math.sqrt(a * a + b * b + c * c), m = Math.sqrt((a / rx) ** 2 + (b / ry) ** 2 + (c / rz) ** 2); return m < 1e-9 ? -Math.min(rx, ry, rz) : (l * (l - 1)) / m; };
/** Limb from a to b that tapers from radius ra to rb. */
export const limb = (x: number, y: number, z: number, a: V3, b: V3, ra: number, rb: number): number => { const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], t = Math.min(1, Math.max(0, ((x - a[0]) * dx + (y - a[1]) * dy + (z - a[2]) * dz) / (dx * dx + dy * dy + dz * dz || 1e-9))); return hyp(x - a[0] - dx * t, y - a[1] - dy * t, z - a[2] - dz * t) - ra - (rb - ra) * t; };

/** Adds the skin of `f` inside the box lo…hi, in the current material. `cell` is the size of its quads. */
export function sculpt(g: Geo, f: Solid, lo: V3, hi: V3, cell: number): void {
  const n = [0, 1, 2].map((i) => Math.max(2, Math.ceil((hi[i]! - lo[i]!) / cell))) as [number, number, number], [X, Y, Z] = n, W = X + 1, H = Y + 1, val = new Float32Array(W * H * (Z + 1)), at = (i: number, j: number, k: number) => (k * H + j) * W + i;
  for (let k = 0; k <= Z; k++) for (let j = 0; j <= Y; j++) for (let i = 0; i <= X; i++) { const d = f(lo[0] + i * cell, lo[1] + j * cell, lo[2] + k * cell); val[at(i, j, k)] = i === 0 || j === 0 || k === 0 || i === X || j === Y || k === Z ? Math.max(1e-4, d) : d; }
  const id = new Int32Array(X * Y * Z).fill(-1), cellAt = (i: number, j: number, k: number) => (k * Y + j) * X + i, e = cell * 0.2;
  const grad = (p: V3): V3 => [f(p[0] + e, p[1], p[2]) - f(p[0] - e, p[1], p[2]), f(p[0], p[1] + e, p[2]) - f(p[0], p[1] - e, p[2]), f(p[0], p[1], p[2] + e) - f(p[0], p[1], p[2] - e)];
  for (let k = 0; k < Z; k++) for (let j = 0; j < Y; j++) for (let i = 0; i < X; i++) {
    let mask = 0; for (let c = 0; c < 8; c++) if (val[at(i + (c & 1), j + ((c >> 1) & 1), k + (c >> 2))]! < 0) mask |= 1 << c; if (mask === 0 || mask === 255) continue;
    let sx = 0, sy = 0, sz = 0, m = 0; for (let a = 0; a < 8; a++) for (const d of [1, 2, 4]) { if (a & d) continue; const b = a | d; if (((mask >> a) & 1) === ((mask >> b) & 1)) continue; const va = val[at(i + (a & 1), j + ((a >> 1) & 1), k + (a >> 2))]!, vb = val[at(i + (b & 1), j + ((b >> 1) & 1), k + (b >> 2))]!, t = va / (va - vb); sx += (a & 1) + ((b & 1) - (a & 1)) * t; sy += ((a >> 1) & 1) + (((b >> 1) & 1) - ((a >> 1) & 1)) * t; sz += (a >> 2) + ((b >> 2) - (a >> 2)) * t; m++; }
    let p: V3 = [lo[0] + (i + sx / m) * cell, lo[1] + (j + sy / m) * cell, lo[2] + (k + sz / m) * cell]; const G = grad(p), L = v3.len(G) || 1, N = v3.scale(G, 1 / L), off = Math.max(-cell * 0.5, Math.min(cell * 0.5, (f(...p) * 2 * e) / L)); if (p[1] > lo[1] + cell * 1.2) p = v3.sub(p, v3.scale(N, off));
    id[cellAt(i, j, k)] = g.v(p, N, p[0] + p[2] * 0.7, p[1] + p[2] * 0.3);
  }
  for (let k = 1; k < Z; k++) for (let j = 1; j < Y; j++) for (let i = 1; i < X; i++) {
    const v = val[at(i, j, k)]! < 0; for (let d = 0; d < 3; d++) {
      const w = val[at(i + (d === 0 ? 1 : 0), j + (d === 1 ? 1 : 0), k + (d === 2 ? 1 : 0))]! < 0; if (v === w) continue;
      const q = d === 0 ? [cellAt(i, j - 1, k - 1), cellAt(i, j, k - 1), cellAt(i, j, k), cellAt(i, j - 1, k)] : d === 1 ? [cellAt(i - 1, j, k - 1), cellAt(i - 1, j, k), cellAt(i, j, k), cellAt(i, j, k - 1)] : [cellAt(i - 1, j - 1, k), cellAt(i, j - 1, k), cellAt(i, j, k), cellAt(i - 1, j, k)], [a, b, c, e2] = q.map((c) => id[c]!) as [number, number, number, number];
      if (a < 0 || b < 0 || c < 0 || e2 < 0) continue; if (v) { g.tri(a, b, c); g.tri(a, c, e2); } else { g.tri(a, c, b); g.tri(a, e2, c); }
    }
  }
}
