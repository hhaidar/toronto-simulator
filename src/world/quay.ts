/** Lamps along the water: the survey has none on the promenade, which left it black at night. */
import type { StreetsFile } from '../shared/city-types.ts';
import { K } from './ground.ts';

/** Metres between lamps, from the edge of the quay, and to any lamp that is already there. */
const EVERY = 23, INLAND = 2.6, CLEAR = 15;

/** [x, z, yaw towards the water] */
export function quayLamps(streets: StreetsFile, kindAt: (x: number, z: number) => number): [number, number, number][] {
  const out: [number, number, number][] = [], grid = new Map<string, [number, number][]>(), G = 32;
  const cell = (x: number, z: number) => `${Math.floor(x / G)},${Math.floor(z / G)}`, note = (x: number, z: number) => { const k = cell(x, z), l = grid.get(k); if (l) l.push([x, z]); else grid.set(k, [[x, z]]); };
  const free = (x: number, z: number) => { for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) for (const [a, b] of grid.get(cell(x + i * G, z + j * G)) ?? []) if (Math.hypot(a - x, b - z) < CLEAR) return false; return true; };
  const paved = (x: number, z: number) => { const k = kindAt(x, z); return k === K.Board || k === K.Plaza || k === K.Walk; }; // K.Quay is the water itself
  for (const [x, z] of streets.lamps) note(x, z);
  for (const lake of streets.lake) for (const r of [lake.outer, ...(lake.holes ?? [])]) {
    let since = EVERY * 0.5;
    for (let i = 0, n = r.length / 2; i < n; i++) {
      const j = (i + 1) % n, x0 = r[i * 2]!, z0 = r[i * 2 + 1]!, dx = r[j * 2]! - x0, dz = r[j * 2 + 1]! - z0, L = Math.hypot(dx, dz); if (L < 0.01) continue;
      const nx = -dz / L, nz = dx / L; // out of the lake, onto the land
      for (let u = 0; u < L; u++) {
        if ((since += Math.min(1, L - u)) < EVERY) continue;
        const x = x0 + (dx / L) * u + nx * INLAND, z = z0 + (dz / L) * u + nz * INLAND; if (!paved(x, z) || !paved(x + nx * 0.8, z + nz * 0.8) || !free(x, z)) continue;
        out.push([x, z, Math.atan2(nx, nz)]); note(x, z); since = 0;
      }
    }
  }
  return out;
}
