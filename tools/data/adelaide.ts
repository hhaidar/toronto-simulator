/**
 * Adelaide Street West and Richmond Street West from Simcoe Street to Bathurst Street: brick, paint, storeys and roofs of the old houses, one by one after the photographs
 * in the City's heritage reports of 2017 (docs/credits/places-adelaide.md).
 *
 * Works like king-west.ts: houses are found by a point inside and their size, a second run changes nothing, and no house or shop gets another number.
 *
 *   bun tools/data/adelaide.ts [--dry]        after king-west.ts and queen-west.ts, before signs; carries buildings.json and what hangs on walls in extras.json
 */
import { FacadeStyle as S, type BuildingRec, type BuildingsFile } from '../../src/shared/city-types.ts';
import type { ExtrasFile } from '../../src/world/extras-types.ts';
import { flags } from '../lib/browser.ts';
import { baked } from '../lib/where.ts';
import { cutHouses, type Cut } from './cut-houses.ts';
import { dress, lower, type House } from './kensington.ts';

const CUTS: Cut[] = [
  [-1590, -340, 506, [-1588.2, -320, -1588.2, -360], '506 to 510 Adelaide Street West, and 512 with 514'],
  [-1505, -345, 1296, [-1520, -358.52, -1490, -358.52], '490 Adelaide Street West, three storeys, and the tall warehouse behind it'],
  [-1575, -335, 316, [-1578.6, -320, -1578.6, -360], '506 Adelaide Street West, white boards, and the brick pair 508 and 510'],
  [-1463, -477, 217, [-1460.96, -500, -1460.96, -465], '534 to 538 Richmond Street West in red brick, and the pale pair 530 and 532'],
];

const HOUSES: House[] = [
  // ---- Adelaide Street West, from Simcoe Street
  [-448.9, -325.6, 969, '208 to 216', { st: S.BrickWarehouse, w: 'clay', t: 'bone' }],
  [-568.9, -327.4, 326, '244, corner of Duncan Street', { st: S.BrickWarehouse, w: 'sand', t: 'cream' }],
  [-606.6, -273.5, 661, '257', { st: S.BrickWarehouse, w: 'clay', t: 'bone', bay: 3.3 }],
  [-766.7, -325.7, 104, '302', { st: S.BrickHouse, c: 'paint', w: 'red', t: 'wine', y: 8.9, f: 2.9, low: 3.6, bay: 2.3, to: 'S', n: 1, g: 1 }],
  [-772.1, -326.2, 88, '304', { st: S.BrickHouse, c: 'paint', w: 'red', t: 'wine', y: 8.9, f: 2.9, low: 3.6, bay: 2.3, to: 'S', n: 1, g: 1 }],
  [-777.1, -326.1, 88, '306', { st: S.BrickHouse, c: 'paint', w: 'straw', t: 'grey', y: 8.9, f: 2.9, low: 3.6, bay: 2.3, to: 'S', n: 1, g: 1 }],
  [-785.3, -326.1, 185, '308 and 310', { st: S.BrickHouse, c: 'paint', w: 'straw', a: 'straw', t: 'grey', y: 8.9, f: 2.9, low: 3.6, bay: 2.3, to: 'S', n: 2, g: 3 }],
  [-815.1, -332.3, 777, '312, corner of Widmer Street', { st: S.BrickWarehouse, w: 'dun', t: 'oat' }],
  [-1055.4, -287, 398, '355', { st: S.BrickWarehouse, w: 'khaki', t: 'oat' }],
  [-1054.8, -340.8, 554, '380', { st: S.BrickWarehouse, w: 'umber', t: 'cream', y: 8.6, f: 2.9, low: 2.6, bay: 4 }],
  [-1220.4, -283.1, 244, '383 the Lorne Building', { st: S.BrickHouse, w: 'khaki', t: 'soot', bay: 4.4 }],
  [-1430.1, -292.5, 127, '445, corner of Morrison Street', { st: S.BrickHouse, w: 'clay', t: 'ink', y: 9.3, f: 3, low: 3.8, bay: 2.2, to: 'N', n: 1, g: 1 }],
  [-1445, -297, 288, '447 to 453', { st: S.BrickHouse, w: 'clay', t: 'bone', f: 2.95, low: 3.5, bay: 2.2 }],
  [-1579.2, -296.5, 698, '487, corner of Portland Street', { st: S.BrickHouse, w: 'khaki', t: 'soot', bay: 3.5 }],
  [-1504.5, -342, 362, '490', { st: S.BrickHouse, w: 'brick', t: 'slate', y: 11.8, f: 3.5, low: 3.9, bay: 3.4 }],
  [-1574.4, -337, 156, '506 Forget Me Not Cafe', { st: S.BrickHouse, c: 'boards', w: 'white', t: 'white', y: 9.8, f: 2.9, low: 3.7, bay: 4.2 }],
  [-1585, -335, 161, '508 and 510', { st: S.BrickHouse, w: 'clay', a: 'clay', t: 'bone', y: 7.9, f: 2.5, low: 3.3, bay: 2.3, to: 'S', n: 2, g: 0 }],
  [-1593, -340, 187, '512 and 514', { st: S.BrickHouse, w: 'clay', t: 'bone', y: 8.9, f: 2.9, low: 3.7, bay: 2.2, to: 'S', n: 1, g: 1 }],
  // ---- Richmond Street West, from Simcoe Street
  [-578.9, -431.6, 986, '221, corner of Duncan Street', { st: S.BrickWarehouse, w: 'dun', t: 'bone' }],
  [-525.5, -475.7, 867, '240, corner of Duncan Street', { st: S.BrickWarehouse, w: 'brick', t: 'clay' }],
  [-567.4, -473.6, 321, '250, corner of Duncan Street', { st: S.BrickWarehouse, c: 'paint', w: 'char', t: 'ink' }],
  [-810, -430, 705, '269 to 277 and 62 Widmer Street', { st: S.BrickHouse, w: 'brick', a: 'brick', t: 'sand', y: 10, f: 3.5, low: 3.9, bay: 2.4, to: 'N', n: 5, g: 31 }],
  [-761, -470, 115, '304', { st: S.BrickHouse, w: 'ember', t: 'slate', y: 9.4, f: 3.1, low: 3.8, bay: 2.3, to: 'S', n: 1, g: 1 }],
  [-1005.2, -463.8, 963, '372', { st: S.BrickWarehouse, w: 'clay', t: 'oat' }],
  [-1256, -436.4, 334, '457', { st: S.BrickHouse, w: 'brick', t: 'oat', bay: 4.6, f: 3.7, low: 3.9 }],
  [-1261.3, -484.4, 745, '460', { st: S.BrickWarehouse, w: 'khaki', t: 'grey', f: 3.05, low: 4.4, bay: 3.4 }],
  [-1289.1, -478.8, 167, '474 and 476', { st: S.BrickHouse, w: 'ember', a: 'ember', t: 'slate', y: 11, f: 3.7, low: 4.2, bay: 2.4, to: 'S', n: 2, g: 3 }],
  [-1296.5, -482.8, 112, '478', { st: S.BrickHouse, w: 'ember', t: 'slate', y: 11, f: 3.7, low: 4.2, bay: 2.3, to: 'S', n: 1, g: 1 }],
  [-1456, -477, 100, '530 and 532', { st: S.BrickHouse, c: 'paint', w: 'mist', a: 'mist', t: 'white', y: 10, f: 3.4, low: 4, bay: 2.3, to: 'S', n: 2, g: 3 }],
  [-1468, -477, 117, '534 to 538', { st: S.BrickHouse, w: 'brick', a: 'brick', t: 'slate', y: 10, f: 3.4, low: 4, bay: 2.3, to: 'S', n: 3, g: 7 }],
  [-1700.2, -444.8, 570, '579', { st: S.BrickWarehouse, w: 'clay', t: 'oat' }],
  [-1742.2, -493.7, 914, '620, corner of Bathurst Street', { st: S.BrickWarehouse, w: 'oat', t: 'khaki', f: 3.15, low: 4.6, bay: 2.7 }],
];

export function dressAdelaide(f: BuildingsFile, log: (s: string) => void = () => {}): BuildingRec[] {
  const cut = cutHouses(f, CUTS, log), { touched, lost, changed } = dress(f, HOUSES);
  log(`Adelaide and Richmond Street West: ${cut} outlines cut, ${touched.length} of ${HOUSES.length} houses found, ${changed} changed${lost.length ? `; not found: ${lost.join('; ')}` : ''}`); return touched;
}

if (import.meta.main) {
  const { f } = flags(), path = baked('buildings.json'), file = (await Bun.file(path).json()) as BuildingsFile, houses = dressAdelaide(file, console.log), xp = baked('extras.json'), x = (await Bun.file(xp).json()) as ExtrasFile; lower(x, houses, file.buildings, console.log);
  if (f.dry !== 'true') { await Bun.write(path, JSON.stringify(file)); await Bun.write(xp, JSON.stringify(x)); }
}
