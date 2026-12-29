/**
 * How far is it to the kerb, how far to the nearest wall? Two signed distances per cell for the whole city, so that paving, gutters,
 * dirt and snow banks know where they are. Runs in a worker (workers/build.ts), the ground shaders read the result as a texture.
 */
import { LEAN } from '../shared/device.ts';
import { WORLD, worldGrid } from '../shared/geo-ref.ts';
import { SHEET } from '../shared/sheets.ts';

/** Metres per cell, columns, rows. */
export const { cell: CELL, w: EDGE_W, h: EDGE_H } = worldGrid(SHEET.texel?.[LEAN ? 1 : 0] ?? (LEAN ? 2.5 : 1.25));
/** Metres: distances are kept between these two. Negative = on the road, or inside a building. */
export const NEAR = -2, FAR = 10;

/** Half floats for NEAR…FAR in 4096 steps of 3 mm. */
const HALF = Uint16Array.from({ length: 4097 }, (_, i) => {
  const v = NEAR + ((FAR - NEAR) * i) / 4096, a = Math.abs(v), s = v < 0 ? 0x8000 : 0; if (a < 6.2e-5) return s;
  const e = Math.floor(Math.log2(a)), m = Math.round((a / 2 ** e - 1) * 1024); return s | ((m === 1024 ? e + 16 : e + 15) << 10) | (m === 1024 ? 0 : m);
});

/** Rings are flat lists [x, z, …]; `inside` says whether their inside counts as negative (holes turn it round). */
export interface EdgeRings { at: Uint32Array; pts: Float64Array | Float32Array; inside: Uint8Array; /** for every number in `pts`, by the first of a side: this side has no kerb, a ramp goes on there */ open?: Uint8Array }

/** Where a map lies: its corner, metres per cell, columns, rows. */
export interface Lie { x: number; z: number; cell: number; w: number; h: number }
/** Which cells have their middle inside: rings add up along each row. */
function fill(r: EdgeRings, { x: X, z: Z, cell: CELL, w: N, h: H }: Lie): Uint8Array {
  const step = new Int16Array(N * H), out = new Uint8Array(N * H);
  for (let q = 0; q + 1 < r.at.length; q++) {
    const from = r.at[q]!, n = (r.at[q + 1]! - from) / 2; if (n < 3) continue; let area = 0; for (let i = 0; i < n; i++) { const j = (i + 1) % n; area += r.pts[from + i * 2]! * r.pts[from + j * 2 + 1]! - r.pts[from + j * 2]! * r.pts[from + i * 2 + 1]!; }
    const w = (area > 0 ? -1 : 1) * (r.inside[q] ? 1 : -1);
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, x0 = (r.pts[from + i * 2]! - X) / CELL - 0.5, z0 = (r.pts[from + i * 2 + 1]! - Z) / CELL - 0.5, x1 = (r.pts[from + j * 2]! - X) / CELL - 0.5, z1 = (r.pts[from + j * 2 + 1]! - Z) / CELL - 0.5;
      const a = Math.max(0, Math.ceil(Math.min(z0, z1))), b = Math.min(H, Math.ceil(Math.max(z0, z1))), dir = z1 > z0 ? w : -w;
      for (let row = a; row < b; row++) { const col = Math.max(0, Math.ceil(x0 + ((x1 - x0) * (row - z0)) / (z1 - z0))); if (col < N) step[row * N + col]! += dir; }
    }
  }
  for (let row = 0; row < H; row++) { let sum = 0; for (let col = 0; col < N; col++) { sum += step[row * N + col]!; if (sum > 0) out[row * N + col] = 1; } } return out;
}

function splat(out: Float32Array, ch: number, r: EdgeRings, lie: Lie): void {
  const { x: X, z: Z, cell: CELL, w: N, h: H } = lie, neg = fill(r, lie);
  for (let q = 0; q + 1 < r.at.length; q++) {
    const from = r.at[q]!, n = (r.at[q + 1]! - from) / 2; if (n < 3) continue;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, x0 = r.pts[from + i * 2]!, z0 = r.pts[from + i * 2 + 1]!, x1 = r.pts[from + j * 2]!, z1 = r.pts[from + j * 2 + 1]!, L = Math.hypot(x1 - x0, z1 - z0); if (L < 1e-3 || r.open?.[from + i * 2]) continue;
      const dx = (x1 - x0) / L, dz = (z1 - z0) / L, R = FAR;
      const c0 = Math.max(0, Math.floor((Math.min(x0, x1) - R - X) / CELL)), c1 = Math.min(N - 1, Math.ceil((Math.max(x0, x1) + R - X) / CELL)), r0 = Math.max(0, Math.floor((Math.min(z0, z1) - R - Z) / CELL)), r1 = Math.min(H - 1, Math.ceil((Math.max(z0, z1) + R - Z) / CELL));
      for (let row = r0; row <= r1; row++) {
        const pz = Z + (row + 0.5) * CELL - z0; let a = c0, b = c1;
        if (Math.abs(dz) > 0.05) { const u = (pz * dx - R) / dz, v = (pz * dx + R) / dz; a = Math.max(a, Math.floor((Math.min(u, v) + x0 - X) / CELL - 0.5)); b = Math.min(b, Math.ceil((Math.max(u, v) + x0 - X) / CELL - 0.5)); }
        for (let col = a; col <= b; col++) {
          const px = X + (col + 0.5) * CELL - x0, s = px * dz - pz * dx, t = px * dx + pz * dz, over = t < 0 ? -t : t > L ? t - L : 0, d = over > 0 ? Math.sqrt(over * over + s * s) : Math.abs(s), k = row * N + col;
          if (d < Math.abs(out[k * 2 + ch]!)) out[k * 2 + ch] = neg[k] ? Math.max(-d, NEAR) : d;
        }
      }
    }
  }
  for (let k = 0; k < N * H; k++) if (neg[k] && out[k * 2 + ch]! > 0) out[k * 2 + ch] = NEAR;
}

/** RG16F, EDGE_W x EDGE_H: x = distance to the kerb (positive on the pavement), y = distance to the nearest wall (positive outside). */
export const edgeMap = (kerbs: EdgeRings, walls: EdgeRings): Uint16Array<ArrayBuffer> => distances(kerbs, walls, { x: WORLD.minX, z: WORLD.minZ, cell: CELL, w: EDGE_W, h: EDGE_H });
/** The same for any other piece of the world. */
export function distances(kerbs: EdgeRings, walls: EdgeRings, lie: Lie): Uint16Array<ArrayBuffer> {
  const n = lie.w * lie.h * 2, d = new Float32Array(n).fill(FAR), out = new Uint16Array(n); splat(d, 0, kerbs, lie); splat(d, 1, walls, lie);
  const k = 4096 / (FAR - NEAR); for (let i = 0; i < n; i++) { const v = (d[i]! - NEAR) * k; out[i] = HALF[v <= 0 ? 0 : v >= 4096 ? 4096 : (v + 0.5) | 0]!; } return out;
}

export function packRings(rings: { ring: ArrayLike<number>; inside: boolean }[]): EdgeRings {
  const at = new Uint32Array(rings.length + 1); rings.forEach((r, i) => { at[i + 1] = at[i]! + r.ring.length; }); const pts = new Float32Array(at[rings.length]!); rings.forEach((r, i) => pts.set(r.ring, at[i]!));
  return { at, pts, inside: Uint8Array.from(rings, (r) => (r.inside ? 1 : 0)) };
}
