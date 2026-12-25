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
/** Between two maps that do not touch: the expressway ends on one and goes on on the other, half a kilometre later. `gate`: x, z and how far around it the way on is offered to whoever is up on the road and looks along `yaw`; `land`: where one arrives, `level` = height of the road. */
interface Leap { from: SheetId; to: SheetId; on: string; gate: readonly [x: number, z: number, reach: number, yaw: number]; land: { x: number; z: number; yaw: number; level: number } }
const LEAPS: readonly Leap[] = [
  { from: 'downtown', to: 'valley', on: 'On to the Don Valley Parkway', gate: [1180, 394, 230, -1.574], land: { x: -2500, z: 4663, yaw: -1.457, level: 6.3 } },
  { from: 'valley', to: 'downtown', on: 'On to downtown by the Gardiner', gate: [-2560, 4655, 230, 1.684], land: { x: 1140, z: 378.4, yaw: 1.568, level: 9 } },
];
/** So far from the edge, metres, the way on is offered. */ const BAND = 40;
/** So far inside the other map one has to arrive. */ const IN = 12;
const within = (s: Sheet, x: number, z: number, m: number): boolean => x > s.minX + m && x < s.maxX - m && z > s.minZ + m && z < s.maxZ - m;

/** The way on for somebody at x, z who looks along `yaw`: only where the other map goes on, and only for whoever is on the way out of this one. `feet`: how high they are. */
export function wayOn(x: number, z: number, yaw: number, feet = 0): { joint: Joint; x: number; z: number; yaw?: number; level?: number } | null {
  if (feet > 3) for (const l of LEAPS) if (l.from === SHEET.id && Math.hypot(x - l.gate[0], z - l.gate[1]) < l.gate[2] && Math.cos(yaw - l.gate[3]) > 0.5 && AREAS.some((a) => a.id === l.to)) return { joint: l, ...l.land };
  const sides = ([[z - SHEET.minZ, 0, -1], [SHEET.maxZ - z, 0, 1], [x - SHEET.minX, -1, 0], [SHEET.maxX - x, 1, 0]] as const).filter(([d, nx, nz]) => d < BAND && -Math.sin(yaw) * nx - Math.cos(yaw) * nz > 0.3); if (!sides.length) return null;
  for (const j of JOINTS) {
    const to: Sheet = SHEETS[j.to]; if (j.from !== SHEET.id || !AREAS.some((a) => a.id === to.id)) continue; const [X, Z] = onOther(x, z, to);
    if (within(to, X, Z, IN) && sides.some(([, nx, nz]) => within(to, X + nx * 90, Z + nz * 90, 0))) return { joint: j, x: X, z: Z };
  }
  return null;
}
