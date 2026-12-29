/**
 * Where one map of the city goes on into another (sheets.ts). Both hold the last sixty metres before the edge, with the same streets and houses, so whoever crosses there stands on the same spot of the same
 * street; only the numbers change.
 */
import { AREAS } from '../ui/areas.ts';
import { onOther } from './geo-ref.ts';
import { SHEET, SHEETS, type Sheet, type SheetId } from './sheets.ts';

/** `on`: what one reads before crossing. */
export interface Joint { from: SheetId; to: SheetId; on: string; /** Up on the expressway: what to add to x and z. Its lanes and barriers were taken over from the other map with this plain shift (tools/valley/align.ts); by latitude and longitude one would arrive 1.2 m beside one's lane, inside the barrier. */ up?: readonly [number, number] }
export const JOINTS: readonly Joint[] = [
  { from: 'downtown', to: 'queenspark', on: "On to Queen's Park and the university" },
  { from: 'queenspark', to: 'downtown', on: 'On to downtown' },
  { from: 'downtown', to: 'valley', on: 'On to the Don Valley', up: [-4320, 4320] },
  { from: 'valley', to: 'downtown', on: 'On to downtown', up: [4320, -4320] },
  // the same way over for computers, which show downtown and the north in one piece (AREAS leaves out what a page does not lead to)
  { from: 'city', to: 'valley', on: 'On to the Don Valley', up: [-4320, 4320] },
  { from: 'valley', to: 'city', on: 'On to downtown', up: [4320, -4320] },
];
/** So far from the edge, metres, the way on is offered. */ const BAND = 40;
/** So far inside the other map one has to arrive. */ const IN = 12;
/** Whether a place lies so far inside a map; on one along a road, inside the band that is modelled. */
const within = (s: Sheet, x: number, z: number, m: number): boolean => x > s.minX + m && x < s.maxX - m && z > s.minZ + m && z < s.maxZ - m && (!s.band || s.band.some(({ half, line }) => { for (let i = 2; i < line.length; i += 2) { const ax = line[i - 2]!, az = line[i - 1]!, dx = line[i]! - ax, dz = line[i + 1]! - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz))); if (Math.hypot(x - ax - dx * t, z - az - dz * t) < half - m) return true; } return false; }));

const over = (j: Joint, x: number, z: number, to: Sheet, up: boolean): [number, number] => (up && j.up ? [x + j.up[0], z + j.up[1]] : onOther(x, z, to));
/** The way on for somebody at x, z who looks along `yaw`: only where the other map goes on, and only for whoever is on the way out of this one. `feet`: how high they are. */
export function wayOn(x: number, z: number, yaw: number, feet = 0): { joint: Joint; x: number; z: number; yaw?: number; level?: number } | null {
  const sides = ([[z - SHEET.minZ, 0, -1], [SHEET.maxZ - z, 0, 1], [x - SHEET.minX, -1, 0], [SHEET.maxX - x, 1, 0]] as const).filter(([d, nx, nz]) => d < BAND && -Math.sin(yaw) * nx - Math.cos(yaw) * nz > 0.3); if (!sides.length) return null;
  for (const j of JOINTS) {
    const to: Sheet = SHEETS[j.to]; if (j.from !== SHEET.id || !AREAS.some((a) => a.id === to.id)) continue; const [X, Z] = over(j, x, z, to, feet > 3);
    if (within(to, X, Z, IN) && sides.some(([, nx, nz]) => within(to, X + nx * 90, Z + nz * 90, 0))) return { joint: j, x: X, z: Z, level: feet > 3 ? feet : undefined };
  }
  return null;
}

/** So far ahead of the change the other map is asked for, metres: at the wheel up on the expressway, at the wheel in a street, on foot. */ const EARLY = [1150, 330, 130] as const;
/** So far from the edge one changes over where the maps overlap: half of what they share. */ const OVERLAP = 30;
/** The next map on the way of somebody at x, z who looks along `yaw`. `left`: metres until they change over; at 0 or less they stand at `x`, `z` over there. */
export interface Ahead { joint: Joint; left: number; x: number; z: number; yaw: number; level?: number }
export function ahead(x: number, z: number, yaw: number, feet: number, wheels: boolean, /** On an expressway or a ramp. */ raised: boolean): Ahead | null {
  const hx = -Math.sin(yaw), hz = -Math.cos(yaw);
  const far = wheels ? EARLY[raised ? 0 : 1] : EARLY[2], sides = ([[z - SHEET.minZ, 0, -1], [SHEET.maxZ - z, 0, 1], [x - SHEET.minX, -1, 0], [SHEET.maxX - x, 1, 0]] as const);
  for (const [d, nx, nz] of sides) {
    const into = hx * nx + hz * nz; if (d > far || into < 0.4) continue; const left = (d - OVERLAP) / into, on = Math.max(0, left);
    for (const j of JOINTS) { const to: Sheet = SHEETS[j.to]; if (j.from !== SHEET.id || !AREAS.some((a) => a.id === to.id)) continue; const [X, Z] = over(j, x + hx * on, z + hz * on, to, raised && feet > 3); if (within(to, X, Z, IN) && within(to, X + nx * 90, Z + nz * 90, 0)) return { joint: j, left, x: X, z: Z, yaw, level: raised && feet > 3 ? feet : undefined }; }
  }
  return null;
}
