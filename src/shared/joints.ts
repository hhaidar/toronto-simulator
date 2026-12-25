/**
 * Where one map of the city goes on into another (sheets.ts). Both hold the last sixty metres before the edge, with the same streets and houses, so whoever crosses there stands on the same spot of the same
 * street; only the numbers change.
 */
import { AREAS } from '../ui/areas.ts';
import { onOther } from './geo-ref.ts';
import { SHEET, SHEETS, type Sheet, type SheetId } from './sheets.ts';

/** `on`: what one reads before crossing. */
export interface Joint { from: SheetId; to: SheetId; on: string }
export const JOINTS: readonly Joint[] = [
  { from: 'downtown', to: 'queenspark', on: "On to Queen's Park and the university" },
  { from: 'queenspark', to: 'downtown', on: 'On to downtown' },
];
/** So far from the edge, metres, the way on is offered. */ const BAND = 40;
/** So far inside the other map one has to arrive. */ const IN = 12;
const within = (s: Sheet, x: number, z: number, m: number): boolean => x > s.minX + m && x < s.maxX - m && z > s.minZ + m && z < s.maxZ - m;

/** The way on for somebody at x, z who looks along `yaw`: only where the other map goes on, and only for whoever is on the way out of this one. */
export function wayOn(x: number, z: number, yaw: number): { joint: Joint; x: number; z: number } | null {
  const sides = ([[z - SHEET.minZ, 0, -1], [SHEET.maxZ - z, 0, 1], [x - SHEET.minX, -1, 0], [SHEET.maxX - x, 1, 0]] as const).filter(([d, nx, nz]) => d < BAND && -Math.sin(yaw) * nx - Math.cos(yaw) * nz > 0.3); if (!sides.length) return null;
  for (const j of JOINTS) {
    const to: Sheet = SHEETS[j.to]; if (j.from !== SHEET.id || !AREAS.some((a) => a.id === to.id)) continue; const [X, Z] = onOther(x, z, to);
    if (within(to, X, Z, IN) && sides.some(([, nx, nz]) => within(to, X + nx * 90, Z + nz * 90, 0))) return { joint: j, x: X, z: Z };
  }
  return null;
}
