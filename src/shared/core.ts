/**
 * How far the modelled part of the sheet reaches. On most sheets that is the whole rectangle; a sheet along a road has a band inside its rectangle (`band` in sheets.ts), and what lies outside of
 * that is drawn like everything around a sheet: a painted plan, plain houses, single trees. Whoever asks for the edge of the city asks here.
 */
import { WORLD } from './geo-ref.ts';
import { SHEET } from './sheets.ts';

/** Whether there is a band at all. */
export const BAND = SHEET.band ?? null;
/** The bounds of each line of the band, so that far ones cost nothing. */
const boxes = (BAND ?? []).map(({ line, half }) => { let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity; for (let i = 0; i < line.length; i += 2) { a = Math.min(a, line[i]!); b = Math.min(b, line[i + 1]!); c = Math.max(c, line[i]!); d = Math.max(d, line[i + 1]!); } return [a - half, b - half, c + half, d + half] as const; });

/** Metres from the band, negative inside. */
function offBand(x: number, z: number): number {
  let best = Infinity;
  for (let k = 0; k < BAND!.length; k++) {
    const [a, b, c, d] = boxes[k]!, far = Math.max(a - x, x - c, b - z, z - d); if (far > 0 && far >= best) continue;
    const { line, half } = BAND![k]!;
    for (let i = 2; i < line.length; i += 2) { const ax = line[i - 2]!, az = line[i - 1]!, dx = line[i]! - ax, dz = line[i + 1]! - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz))), q = Math.hypot(x - ax - dx * t, z - az - dz * t) - half; if (q < best) best = q; }
  }
  return best;
}

/** Metres that a place lies beyond the edge of the modelled part, negative inside. */
export const beyond = (x: number, z: number): number => { const out = Math.max(WORLD.minX - x, x - WORLD.maxX, WORLD.minZ - z, z - WORLD.maxZ); return BAND ? Math.max(out, offBand(x, z)) : out; };
/** Whether a place lies in the modelled part grown by `m` metres. */
export const inCore = (x: number, z: number, m = 0): boolean => beyond(x, z) < m;
