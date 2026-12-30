/**
 * How far the modelled part of the sheet reaches. On most sheets that is the whole rectangle; a sheet along a road has a band inside its rectangle (`band` in sheets.ts), the city consists of two rectangles (`pieces`), and what lies outside
 * of that is drawn like everything around a sheet: a painted plan, plain houses, single trees. A sheet that is put together from others (`parts`) is modelled wherever one of them is. Whoever asks
 * for the edge of the city asks here.
 */
import { SHEET, SHEETS, type Sheet } from './sheets.ts';

/** One map as it lies on this one, or one rectangle of it: its edges, and its band with the bounds of each line, so that far ones cost nothing. */
export interface Piece { minX: number; minZ: number; maxX: number; maxZ: number; band: { line: readonly number[]; half: number; box: readonly [number, number, number, number] }[] | null }
function pieces(s: Sheet, dx = 0, dz = 0): Piece[] {
  const band = s.band?.map(({ line, half }) => {
    const l = line.map((v, i) => v + (i & 1 ? dz : dx)); let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity; for (let i = 0; i < l.length; i += 2) { a = Math.min(a, l[i]!); b = Math.min(b, l[i + 1]!); c = Math.max(c, l[i]!); d = Math.max(d, l[i + 1]!); }
    return { line: l, half, box: [a - half, b - half, c + half, d + half] as const };
  }) ?? null;
  return s.pieces?.map(([a, b, c, d], i) => ({ minX: a + dx, minZ: b + dz, maxX: c + dx, maxZ: d + dz, band: i ? null : band })) ?? [{ minX: s.minX + dx, minZ: s.minZ - (s.north ?? 0) + dz, maxX: s.maxX + dx, maxZ: s.maxZ + dz, band }];
}
/** All of them, as another thread can take them too. */
export const PIECES: readonly Piece[] = SHEET.parts ? [...SHEET.parts.flatMap((p) => pieces(SHEETS[p.of], p.dx, p.dz)), ...(SHEET.laps ?? []).map(([minX, minZ, maxX, maxZ]) => ({ minX, minZ, maxX, maxZ, band: null }))] : pieces(SHEET);
/** Whether less than the whole rectangle is modelled. */
export const BAND = PIECES.length > 1 || PIECES[0]!.band !== null;

/** Metres from the band, negative inside. */
function offBand(band: NonNullable<Piece['band']>, x: number, z: number): number {
  let best = Infinity;
  for (const { line, half, box: [a, b, c, d] } of band) {
    const far = Math.max(a - x, x - c, b - z, z - d); if (far > 0 && far >= best) continue;
    for (let i = 2; i < line.length; i += 2) { const ax = line[i - 2]!, az = line[i - 1]!, dx = line[i]! - ax, dz = line[i + 1]! - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz))), q = Math.hypot(x - ax - dx * t, z - az - dz * t) - half; if (q < best) best = q; }
  }
  return best;
}

/** Metres that a place lies beyond the edge of the modelled part, negative inside. */
export const beyond = (x: number, z: number): number => beyondAll(PIECES, x, z);
export function beyondAll(pieces: readonly Piece[], x: number, z: number): number {
  let best = Infinity; for (const p of pieces) { const out = Math.max(p.minX - x, x - p.maxX, p.minZ - z, z - p.maxZ); if (out >= best) continue; const d = p.band ? Math.max(out, offBand(p.band, x, z)) : out; if (d < best) best = d; } return best;
}
/** Metres that a place lies outside of the rectangles of all pieces, negative inside: where the world ends for whoever moves about in it. */
export function outside(x: number, z: number): number { let best = Infinity; for (const p of PIECES) best = Math.min(best, Math.max(p.minX - x, x - p.maxX, p.minZ - z, z - p.maxZ)); return best; }
/** The nearest place that is at least `m` metres inside of one of them; with a negative `m` it may be as far outside. */
export function kept(x: number, z: number, m: number): [number, number] {
  let to: [number, number] = [x, z], way = Infinity; for (const p of PIECES) { const u = Math.max(p.minX + m, Math.min(p.maxX - m, x)), v = Math.max(p.minZ + m, Math.min(p.maxZ - m, z)), d = Math.hypot(u - x, v - z); if (d < way) { way = d; to = [u, v]; } } return to;
}
/** Whether a place lies in the modelled part grown by `m` metres. */
export const inCore = (x: number, z: number, m = 0): boolean => beyond(x, z) < m;
