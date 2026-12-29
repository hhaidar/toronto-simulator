/**
 * The map in its parts, for what exists once for each of them: the maps of the ground and of what stands on it, which keep the resolution and the metres in which each part was built. On a map of one piece that is
 * the whole of it. A place in metres of this map belongs to exactly one part (`halfAt`); take `dx` and `dz` away and it is in the metres of that part.
 */
import { LEAN } from './device.ts';
import { behindSeam, type Joined, partSheet, SHEET, type Sheet } from './sheets.ts';

export interface Half { /** null where the map is of one piece */ part: Joined | null; dx: number; dz: number; /** corner of its maps, in its own metres */ minX: number; minZ: number; sizeX: number; sizeZ: number; /** metres per texel, columns, rows */ cell: number; w: number; h: number; /** drawn as the valley of the Don is */ valley: boolean }
function half(s: Sheet, part: Joined | null): Half {
  const minZ = s.minZ - (s.north ?? 0), sizeX = s.maxX - s.minX, sizeZ = s.maxZ - minZ, cell = s.texel?.[LEAN ? 1 : 0] ?? (LEAN ? 2.5 : 1.25);
  return { part, dx: part?.dx ?? 0, dz: part?.dz ?? 0, minX: s.minX, minZ, sizeX, sizeZ, cell, w: Math.ceil(sizeX / cell), h: Math.ceil(sizeZ / cell), valley: s.id === 'valley' };
}
export const HALVES: readonly Half[] = SHEET.parts ? SHEET.parts.map((p) => half(partSheet(p), p)) : [half(SHEET, null)];
/** Number of the part that a place lies in. */
export const halfAt = (x: number, z: number): number => (HALVES.length > 1 && behindSeam(x, z) ? 1 : 0);
/** Metres: what is farther away than this comes after the first picture, for whoever begins down in the streets. */ export const AFAR = 700;
/** So far away that nobody who begins down in the streets sees its ground: that may come when the city is there. */
export const unseen = (h: Half, { x, y, z }: { x: number; y: number; z: number }): boolean => y < 60 && Math.hypot(Math.max(h.minX + h.dx - x, 0, x - h.minX - h.dx - h.sizeX), Math.max(h.minZ + h.dz - z, 0, z - h.minZ - h.dz - h.sizeZ)) > AFAR;
/** Number of the texel of a place in the maps of its part, -1 beyond them. */
export const texelOf = (h: Half, x: number, z: number): number => { const i = Math.floor((x - h.dx - h.minX) / h.cell), j = Math.floor((z - h.dz - h.minZ) / h.cell); return i < 0 || j < 0 || i >= h.w || j >= h.h ? -1 : j * h.w + i; };
