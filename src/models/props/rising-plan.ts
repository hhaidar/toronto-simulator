/**
 * Towers of downtown that are still going up, as they stood at the end of 2026. How far they are was measured from their shadows in Sentinel-2 pictures
 * of August to November 2026 and checked against published storey counts. World coordinates, metres.
 *
 * What is closed already are ordinary records of buildings.json (tools/data/buildings-skyline.ts); the bare floors on top, the hoist and the cranes are the
 * models of rising.ts, which tools/data/extras.ts puts there.
 */
import { downtown } from '../../shared/sheets.ts';
export type Paint = 'white' | 'yellow' | 'red' | 'orange' | 'blue';
export interface Crane { at: [number, number]; /** where the jib points, 0 = north, a quarter turn = west */ yaw: number; /** height of the turntable above the street */ y: number; /** how steep the jib stands, in degrees */ up: number; /** how far it turns to either side, in radians: no wall and no other crane stands in that sector */ arc: number; mast: Paint; jib: Paint }
export interface Rising {
  id: string;
  /** Outline of the bare floors, counter-clockwise seen from above. */ ring: number[];
  /** They begin at this height. */ y: number; floors: number; floorH: number;
  /** Lift shafts, always some metres ahead of the floors: x0, z0, x1, z1 and their top. */ core: [number, number, number, number]; coreTop: number;
  cranes: Crane[];
  /** Lift for people and material outside the wall: where it touches the wall, which way is out, where it starts. */ hoist?: { at: [number, number]; out: [number, number]; y0: number };
  /** What stands behind painted boards on the street. */ foot: number[];
}

export const RISING: Rising[] = downtown<Rising>([
  // 85 storeys one day. 30 in June 2026, 155 to 175 m high in five satellite pictures of the autumn
  { id: 'concord', ring: [337.44, -1292.11, 321.59, -1291.92, 322.01, -1257.42, 322.49, -1218.84, 344.35, -1217.61, 347.3, -1222.15, 346.77, -1265.7, 342.27, -1265.64, 341.97, -1290.16], y: 143.2, floors: 6, floorH: 3.15, core: [328.5, -1266, 339.5, -1244], coreTop: 166.6,
    cranes: [{ at: [326.8, -1281.5], yaw: 0.9, y: 184, up: 66, arc: 1.5, mast: 'white', jib: 'white' }, { at: [340.4, -1231], yaw: -2.2, y: 195, up: 60, arc: 1.5, mast: 'white', jib: 'red' }], hoist: { at: [347.05, -1240], out: [1, 0], y0: 41.6 },
    foot: [311.64, -1300.11, 312.47, -1267.52, 312.69, -1221.48, 312.77, -1208.6, 352.19, -1208.47, 351.89, -1300.07] },
  // the 38th of 73 storeys was poured in July 2026, some 170 m in October
  { id: 'forma', ring: [-542.52, -212.51, -542.63, -191.95, -541.69, -191.88, -542.48, -168.53, -512.26, -168.55, -512.48, -173.25, -508.13, -174.11, -512.18, -194.56, -515.71, -193.79, -517.07, -212.48], y: 147, floors: 6, floorH: 3.6, core: [-534, -199.5, -522, -181], coreTop: 173.4,
    cranes: [{ at: [-524.5, -174.2], yaw: 2.5, y: 191, up: 64, arc: 2.4, mast: 'white', jib: 'white' }], hoist: { at: [-531, -212.5], out: [0, -1], y0: 25.7 },
    foot: [-542.52, -212.51, -542.63, -191.95, -541.69, -191.88, -542.48, -168.53, -512.26, -168.55, -508.13, -174.11, -512.35, -212.47] },
  // nearly at its full 185 m: 160 to 185 m in October and November
  { id: 'united', ring: [-273, -1060, -273, -1036, -229.5, -1036.3, -229.5, -1060.3], y: 152.3, floors: 6, floorH: 3.2, core: [-259, -1053.5, -243, -1043], coreTop: 176,
    cranes: [{ at: [-264.6, -1048], yaw: 1.9, y: 194, up: 68, arc: 2.4, mast: 'red', jib: 'white' }], hoist: { at: [-250, -1036.15], out: [0, 1], y0: 34.7 }, foot: [] },
  // out of the ground since March 2026, below 40 m in every picture: so far the podium
  { id: 'queen', ring: [612.37, -577.11, 612.04, -544.53, 645.82, -544.72, 645.91, -576.96], y: 14.4, floors: 3, floorH: 4.2, core: [622, -566.5, 634.5, -556], coreTop: 31.8,
    cranes: [{ at: [629, -549.6], yaw: 0.6, y: 58, up: 58, arc: 2.4, mast: 'yellow', jib: 'yellow' }], foot: [612.37, -577.11, 612.04, -544.53, 645.82, -544.72, 645.91, -576.96] },
  // crane since June 2025; the pictures only show that it is lower than about 45 m. The height is an estimate
  { id: 'church', ring: [613.25, -971.5, 613.62, -931.51, 645.99, -931.8, 645.63, -971.27], y: 21.6, floors: 3, floorH: 3.9, core: [623, -957, 635, -945], coreTop: 38,
    cranes: [{ at: [639.8, -949], yaw: -0.8, y: 66, up: 62, arc: 2.4, mast: 'orange', jib: 'orange' }], foot: [613.25, -971.5, 613.62, -931.51, 645.99, -931.8, 645.63, -971.27] },
]);
/** Middle of the outline: origin of the model. */
export const middleOf = (r: Rising): [number, number] => { let a = 1e9, b = -1e9, c = 1e9, d = -1e9; for (let i = 0; i < r.ring.length; i += 2) { a = Math.min(a, r.ring[i]!); b = Math.max(b, r.ring[i]!); c = Math.min(c, r.ring[i + 1]!); d = Math.max(d, r.ring[i + 1]!); } return [Math.round((a + b) * 50) / 100, Math.round((c + d) * 50) / 100]; };
