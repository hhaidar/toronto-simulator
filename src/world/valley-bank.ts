/**
 * The last 60 metres of the Don on its map. The grid of heights ends with the square of the map, the streets' data goes on a little further, and beyond that lies the land around the harbour: between the two the banks
 * are drawn along the shore itself, so that neither a wall nor a step shows where one ends and the other begins.
 */
import { CURB_H } from '../shared/geo-ref.ts';
import type { Poly } from '../shared/city-types.ts';
import { bankAt, LAST_REACH, valleyAt } from '../shared/valley.ts';

type Corner = (x: number, y: number, z: number, u: number, v: number) => number;
type Tri = (a: number, b: number, c: number, at: readonly number[]) => void;
/** Has the shore a bank here that `lastBanks` draws? */
export const lastReach = (x: number, z: number): boolean => x > LAST_REACH[0] && x < LAST_REACH[2] && z > LAST_REACH[1] && z < LAST_REACH[3];
/** Section through the bank: parts of its width, height above the lake's bed at its foot. */
const SHAPE = [[-0.03, 0], [0.08, -0.12], [0.22, -0.5], [0.42, -1.15], [0.62, -1.75], [0.82, -2.35], [1, -2.9]] as const, STEP = 2.5, SMOOTH = 3;

export const lastBanks = (lake: readonly Poly[]) => (corner: Corner, tri: Tri): void => {
  for (const poly of lake) for (const ring of [poly.outer, ...(poly.holes ?? [])]) {
    const n = ring.length / 2, mine = (i: number): boolean => { const a = i % n, b = (i + 1) % n; return Math.abs(ring[a * 2 + 1]! - ring[b * 2 + 1]!) + Math.abs(ring[a * 2]! - ring[b * 2]!) > 0 && lastReach((ring[a * 2]! + ring[b * 2]!) / 2, (ring[a * 2 + 1]! + ring[b * 2 + 1]!) / 2) && !(Math.abs(ring[a * 2 + 1]! - LAST_REACH[3]) < 0.6 && Math.abs(ring[b * 2 + 1]! - LAST_REACH[3]) < 0.6); };
    for (let s = 0; s < n; s++) {
      if (!mine(s) || mine(s + n - 1)) continue; const line: number[] = [ring[s * 2]!, ring[s * 2 + 1]!]; for (let i = s; i < s + n && mine(i); i++) line.push(ring[((i + 1) % n) * 2]!, ring[((i + 1) % n) * 2 + 1]!);
      // even steps along the shore, so that short pieces do not turn the bank this way and that
      let L = 0; for (let i = 2; i < line.length; i += 2) L += Math.hypot(line[i]! - line[i - 2]!, line[i + 1]! - line[i - 1]!); if (L < 1) continue; const m = Math.max(1, Math.round(L / STEP)), P: [number, number][] = [[line[0]!, line[1]!]];
      for (let i = 2, at = 0, k = 1; i < line.length; i += 2) { const dx = line[i]! - line[i - 2]!, dz = line[i + 1]! - line[i - 1]!, l = Math.hypot(dx, dz); while (k < m && (k * L) / m <= at + l) { const t = ((k * L) / m - at) / l; P.push([line[i - 2]! + dx * t, line[i - 1]! + dz * t]); k++; } at += l; } P.push([line.at(-2)!, line.at(-1)!]);
      const rows = P.map(([x, z], i) => {
        const a = P[Math.max(0, i - SMOOTH)]!, b = P[Math.min(P.length - 1, i + SMOOTH)]!, l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, turn = Math.min(1, Math.min(z - LAST_REACH[1], LAST_REACH[3] - z) / 8), wz = (-(b[0] - a[0]) / l) * turn, wx = Math.sign(b[1] - a[1]) * Math.sqrt(1 - wz * wz), [, wide] = bankAt(z), own = Math.min(1, (z - LAST_REACH[1]) / 14); // (at both ends the section lies along the line where the next ground takes over, and in the north it has the same heights)
        return SHAPE.map(([t, y], k) => { const p = SHAPE[Math.max(0, k - 1)]!, q = SHAPE[Math.min(SHAPE.length - 1, k + 1)]!, fall = (q[1] - p[1]) / ((q[0] - p[0]) * wide), X = x + wx * t * wide, at = [X, CURB_H + y * own + (own < 1 ? valleyAt(X, LAST_REACH[1] - 0.01) * (1 - own) : 0), z + wz * t * wide] as const; return { id: corner(at[0], at[1], at[2], wx * fall, wz * fall), at }; });
      });
      for (let i = 0; i + 1 < rows.length; i++) for (let k = 0; k + 1 < SHAPE.length; k++) for (const [a, b, c] of [[rows[i]![k]!, rows[i + 1]![k]!, rows[i + 1]![k + 1]!], [rows[i]![k]!, rows[i + 1]![k + 1]!, rows[i]![k + 1]!]] as const) {
        const up = (b.at[2] - a.at[2]) * (c.at[0] - a.at[0]) - (b.at[0] - a.at[0]) * (c.at[2] - a.at[2]); if (Math.abs(up) < 1e-3) continue; const [B, C] = up > 0 ? [b, c] : [c, b]; tri(a.id, B.id, C.id, [...a.at, ...B.at, ...C.at]);
      }
    }
  }
};
