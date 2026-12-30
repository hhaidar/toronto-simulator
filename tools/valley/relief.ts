/** The valley as measured, before roads are graded into it: metres below the streets (lie.ts makes the file). */
import { readFileSync } from 'node:fs';
import { WORLD } from '../../src/shared/geo-ref.ts';
import { SHEET, SHEETS } from '../../src/shared/sheets.ts';
import { V_BOX, V_CELL, V_H, V_W } from '../../src/shared/valley.ts';

export const RELIEF = new URL(`../../data/raw/rise/${SHEET === SHEETS.east ? 'east' : 'valley'}-relief.bin`, import.meta.url).pathname;
let grid: Float32Array | null = null;
export function relief(): Float32Array { if (!grid) { const b = readFileSync(RELIEF); grid = new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer); if (grid.length !== V_W * V_H) throw new Error('valley-relief.bin belongs to another grid: run tools/valley/lie.ts'); } return grid; }
/** Height there, zero outside the valley. */
export function reliefAt(x: number, z: number): number {
  const g = relief(), u = Math.max(0, Math.min(V_W - 1.001, (x - V_BOX.minX) / V_CELL)), v = Math.max(0, Math.min(V_H - 1.001, (z - WORLD.minZ) / V_CELL)), i = Math.floor(u), j = Math.floor(v), p = u - i, q = v - j, o = j * V_W + i;
  return (g[o]! * (1 - p) + g[o + 1]! * p) * (1 - q) + (g[o + V_W]! * (1 - p) + g[o + V_W + 1]! * p) * q;
}

/** Steeper than this, height over width, no bank gets on its own account of the measurement: about 58 degrees, a slope held by walls. */
const HELD = 1.6;
/**
 * Between which heights the ground may lie `d` metres beside a bed: a bank as steep as `slope` begins `ditch` metres from the pavement on the side where the land is higher, and `verge` metres from it where it is lower.
 * Where the measured land `was` is steeper by itself it stays as it is, moved by as much as the bed lies above or below the land that was measured there (`shift`).
 */
export function banks(bed: number, d: number, ditch: number, verge: number, slope: number, was: number, shift: number): [low: number, high: number] {
  const up = Math.max(0, d - ditch), down = Math.max(0, d - verge); return [Math.min(bed - down * slope, Math.max(bed - down * HELD, was + Math.max(0, shift))), Math.max(bed + up * slope, Math.min(bed + up * HELD, was + Math.min(0, shift)))];
}
