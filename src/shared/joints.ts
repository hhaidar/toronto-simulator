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
interface Leap { from: SheetId; to: SheetId; on: string; gate: readonly [x: number, z: number, reach: number, yaw: number]; land: { x: number; z: number; yaw: number; level: number }; /** The same for those who go on without a break (`ahead`): the middle of their side of the road where they leave this map and where they come out on the other, which way it runs, its height, half of what the lanes take up, and how far the lanes lie further to the right over there. */ line: { at: Axis; to: Axis; right: number } }
type Axis = readonly [x: number, z: number, yaw: number, level: number, half: number];
const LEAPS: readonly Leap[] = [
  { from: 'downtown', to: 'valley', on: 'On to the Don Valley Parkway', gate: [1180, 394, 230, -1.574], land: { x: -2500, z: 4663, yaw: -1.457, level: 6.3 }, line: { at: [1142, 394.3, -1.574, 9, 5.3], to: [-2520, 4663.9, -1.437, 6.3, 5.1], right: 0 } },
  { from: 'valley', to: 'downtown', on: 'On to downtown by the Gardiner', gate: [-2560, 4655, 230, 1.684], land: { x: 1140, z: 378.4, yaw: 1.568, level: 9 }, line: { at: [-2517, 4648.8, 1.698, 6.3, 8.8], to: [1146.6, 380.1, 1.567, 9, 7.1], right: 1.75 /* (the fast lanes lie side by side, the slow one ends) */ } },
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

/** So far ahead of the change the other map is asked for, metres: at the wheel up on the expressway, at the wheel in a street, on foot. */ const EARLY = [1150, 330, 130] as const;
/** So far from the edge one changes over where the maps overlap: half of what they share. */ const OVERLAP = 30;
/** The next map on the way of somebody at x, z who looks along `yaw`. `left`: metres until they change over; at 0 or less they stand at `x`, `z` over there. */
export interface Ahead { joint: Joint; left: number; x: number; z: number; yaw: number; level?: number }
export function ahead(x: number, z: number, yaw: number, feet: number, wheels: boolean, /** On an expressway or a ramp. */ raised: boolean): Ahead | null {
  const hx = -Math.sin(yaw), hz = -Math.cos(yaw);
  if (raised) for (const l of LEAPS) {
    if (l.from !== SHEET.id || !AREAS.some((a) => a.id === l.to)) continue; const [ax, az, way, level, half] = l.line.at, dx = x - ax, dz = z - az, s = Math.sin(way), c = Math.cos(way), left = dx * s + dz * c, off = dx * c - dz * s;
    if (Math.hypot(dx, dz) > (wheels ? EARLY[0] : EARLY[2]) || left < -48 /* (as far as one gets: whoever is there too early waits for it) */ || Math.cos(yaw - way) < (left < 60 ? 0.5 : -0.2)) continue; if (left < 60 && (Math.abs(off) > half + 17 || Math.abs(feet - level) > 3)) continue; // (a ramp that has not joined yet lies beside it)
    const [tx, tz, turn, high, wide] = l.line.to, o = Math.max(-wide + 1.4, Math.min(wide - 1.4, off + l.line.right)), on = Math.max(0, -left), S = Math.sin(turn), C = Math.cos(turn); return { joint: l, left, x: tx - S * on + C * o, z: tz - C * on - S * o, yaw: yaw + turn - way, level: high };
  }
  const far = wheels ? EARLY[1] : EARLY[2], sides = ([[z - SHEET.minZ, 0, -1], [SHEET.maxZ - z, 0, 1], [x - SHEET.minX, -1, 0], [SHEET.maxX - x, 1, 0]] as const);
  for (const [d, nx, nz] of sides) {
    const into = hx * nx + hz * nz; if (d > far || into < 0.4) continue; const left = (d - OVERLAP) / into, on = Math.max(0, left);
    for (const j of JOINTS) { const to: Sheet = SHEETS[j.to]; if (j.from !== SHEET.id || !AREAS.some((a) => a.id === to.id)) continue; const [X, Z] = onOther(x + hx * on, z + hz * on, to); if (within(to, X, Z, IN) && within(to, X + nx * 90, Z + nz * 90, 0)) return { joint: j, left, x: X, z: Z, yaw }; }
  }
  return null;
}
