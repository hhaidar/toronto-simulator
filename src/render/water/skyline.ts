/**
 * How high the city stands, seen from the water. For square patches of the harbour and 64 headings: the steepest line of sight
 * that still meets something taller than a quay. A ray that climbs faster can only reach the sky, so nobody has to trace it.
 * Always errs on the high side.
 */
import { AROUND } from '../../shared/around.ts';
import { LAKE_Y } from '../../shared/geo-ref.ts';

const [x0, z0, cell, w, h] = AROUND.skyline; export const SKYLINE = { cell, x0, z0, w, h, headings: 64 };
const BLOCKED = 1e4, LOW = 2.4;

export interface HeightMap { data: Float32Array; w: number; h: number; texel: number; x0: number; z0: number }
/** Tallest point of square tiles, `texels` wide, measured from the lake; 0 where everything is low. */
function tallest(m: HeightMap, texels: number): { n: number; rows: number; size: number; top: Float32Array } {
  const n = Math.floor(m.w / texels), rows = Math.floor(m.h / texels), top = new Float32Array(n * rows).fill(-9);
  for (let j = 0; j < rows * texels; j++) { const row = Math.floor(j / texels) * n; for (let i = 0, o = j * m.w; i < n * texels; i++) { const v = m.data[o + i]!, t = row + Math.floor(i / texels); if (v > top[t]!) top[t] = v; } }
  for (let i = 0; i < top.length; i++) top[i] = top[i]! > LOW ? top[i]! - LAKE_Y : 0;
  return { n, rows, size: texels * m.texel, top };
}

/** Tangents, 8 × 8 headings per patch, patches in rows: a picture of (w·8) × (h·8). `water` gives metres to the shore, negative on land. */
export function buildSkyline(m: HeightMap, water: (x: number, z: number) => number): Float32Array {
  const { cell, x0, z0, w, h, headings: N } = SKYLINE, out = new Float32Array(w * 8 * h * 8).fill(BLOCKED), own = cell * Math.SQRT1_2, NEAR = 200, best = new Float32Array(N), turn = N / (2 * Math.PI);
  const fine = tallest(m, 16), coarse = tallest(m, 64), all = 1e9; let x = 0, z = 0;
  // tiles between two distances; small ones close by, big ones farther out
  const scan = (t: typeof fine, from: number, to: number) => {
    const half = t.size * Math.SQRT1_2, r = half + own, clamp = (v: number, n: number) => Math.max(0, Math.min(n - 1, Math.floor(v)));
    const i0 = clamp((x - to - m.x0) / t.size, t.n), i1 = clamp((x + to - m.x0) / t.size, t.n), j0 = clamp((z - to - m.z0) / t.size, t.rows), j1 = clamp((z + to - m.z0) / t.size, t.rows);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const top = t.top[j * t.n + i]!; if (top === 0) continue; const dx = m.x0 + (i + 0.5) * t.size - x, dz = m.z0 + (j + 0.5) * t.size - z, d = Math.sqrt(dx * dx + dz * dz);
      if (d < from || d > to) continue; if (d <= r * 1.05) { best.fill(BLOCKED); return; }
      const slope = top / (d - r), a = (Math.atan2(dz, dx) + Math.PI) * turn, wide = Math.asin(r / d) * turn;
      for (let k = Math.floor(a - wide), e = a + wide; k <= e; k++) { const q = (k + N) & (N - 1); if (best[q]! < slope) best[q] = slope; }
    }
  };
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    x = x0 + (i + 0.5) * cell; z = z0 + (j + 0.5) * cell; if (water(x, z) < -own) continue; best.fill(0);
    scan(fine, 0, NEAR); if (best[0]! < BLOCKED || best[N >> 1]! < BLOCKED) scan(coarse, NEAR - coarse.size, all);
    for (let k = 0; k < N; k++) out[(j * 8 + (k >> 3)) * w * 8 + i * 8 + (k & 7)] = Math.min(BLOCKED, best[k]! * 1.02);
  }
  return out;
}
