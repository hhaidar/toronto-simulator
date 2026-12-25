/** The valley as measured, before roads are graded into it: metres below the streets (lie.ts makes the file). */
import { readFileSync } from 'node:fs';
import { WORLD } from '../../src/shared/geo-ref.ts';
import { V_CELL, V_H, V_W } from '../../src/shared/valley.ts';

export const RELIEF = new URL('../../data/raw/rise/valley-relief.bin', import.meta.url).pathname;
let grid: Float32Array | null = null;
export function relief(): Float32Array { if (!grid) { const b = readFileSync(RELIEF); grid = new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer); if (grid.length !== V_W * V_H) throw new Error('valley-relief.bin belongs to another grid: run tools/valley/lie.ts'); } return grid; }
/** Height there, zero outside the valley. */
export function reliefAt(x: number, z: number): number {
  const g = relief(), u = Math.max(0, Math.min(V_W - 1.001, (x - WORLD.minX) / V_CELL)), v = Math.max(0, Math.min(V_H - 1.001, (z - WORLD.minZ) / V_CELL)), i = Math.floor(u), j = Math.floor(v), p = u - i, q = v - j, o = j * V_W + i;
  return (g[o]! * (1 - p) + g[o + 1]! * p) * (1 - q) + (g[o + V_W]! * (1 - p) + g[o + V_W + 1]! * p) * q;
}
