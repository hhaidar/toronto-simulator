/**
 * Queen Street West, Spadina Avenue, Chinatown and John Street: houses that share one outline on the City's map are cut apart, and the corner houses that photographs of
 * 2025 and 2026 show with another height, another brick or another roof get theirs (docs/credits/places-queen-west.md). Colours of all the other houses: places/queen-west.ts.
 *
 * Works like king-west.ts: houses are found by a point inside and their size, a second run changes nothing, and no house or shop gets another number.
 *
 *   bun tools/data/queen-west.ts [--dry]        after places.ts and extras.ts, before signs and queen-street.ts; carries buildings.json and what hangs on walls in extras.json
 */
import { FacadeStyle as S, type BuildingRec, type BuildingsFile } from '../../src/shared/city-types.ts';
import type { ExtrasFile } from '../../src/world/extras-types.ts';
import { flags } from '../lib/browser.ts';
import { baked } from '../lib/where.ts';
import { cutHouses, type Cut } from './cut-houses.ts';
import { dress, lower, type House } from './kensington.ts';

const CUTS: Cut[] = [
  [-1107.7, -522, 266, [-1120, -514.3, -1090, -514.3], "441 Queen Street West, the Oddfellows' Hall, and 163 Spadina Avenue behind it"],
  [-490.5, -522, 254, [-487.93, -540, -487.93, -500], '245 Queen Street West, and 247 with 249'],
  [-490.5, -522, 207, [-493.38, -540, -493.38, -500], '247 Queen Street West, and 249'],
];

const HOUSES: House[] = [
  // ---- Queen Street West at Spadina Avenue
  [-1107.7, -522, 134, "441 the Oddfellows' Hall", { bare: 1, st: S.BrickVictorian, w: 'ember', t: 'forest', y: 12.9, f: 3.7, low: 4.5, bay: 4.3, arch: 1 }],
  [-1107.7, -505, 132, '163 Spadina Avenue', { st: S.BrickWarehouse, w: 'ember', t: 'soot', y: 12.1, f: 3.5, low: 4.1, bay: 3.5 }],
  // ---- Queen Street West, John Street to University Avenue
  [-485.5, -524, 50, '245 HotBlack Coffee', { st: S.BrickHouse, c: 'paint', w: 'red', t: 'red', y: 9.2, f: 3.1, low: 4.2, bay: 2.2, to: 'N', n: 1, g: 0 }],
  [-490.5, -522, 78, '247 Liberty Pizzeria', { st: S.BrickHouse, c: 'paint', w: 'teal', t: 'bone', y: 9.2, f: 3.1, low: 4.2, bay: 2.7, to: 'N', n: 1, g: 0 }],
  [-496, -520, 116, '249 Ikkousha Ramen', { st: S.BrickHouse, c: 'paint', w: 'mist', t: 'white', y: 9.2, f: 3.1, low: 4.2, bay: 2.5, to: 'N', n: 1, g: 0 }],
  [-550, -563, 659, '222 the bank', { st: S.Blank, w: 'sand', t: 'bone', y: 9.25, low: 6.9 }],
  [-812.9, -552.7, 71, '280 the house with the spire', { bare: 1, st: S.BrickVictorian, c: 'paint', w: 'claret', t: 'bone', y: 8.6, f: 3.9, low: 3.7, bay: 2.3 }],
  // ---- at Trinity Bellwoods Park
  [-2784.5, -594, 173, 'corner of Shaw Street, two low storeys', { st: S.BrickHouse, c: 'paint', w: 'brown', t: 'lime', y: 6.3, f: 2.65, low: 3.1, bay: 2.9 }],
  // ---- Spadina Avenue and Dundas Street
  [-1190, -1103, 1091, '310 Spadina Avenue', { st: S.BrickHouse, c: 'render', w: 'char', t: 'soot', f: 3.42, low: 4.6, bay: 3.36 }],
  [-1100, -1009, 196, '283 Spadina Avenue, corner of Dundas Street', { bare: 1, st: S.ModernPodium, w: 'taupe', t: 'soot', y: 9.8, f: 2.7, low: 4.4, bay: 2.7 }],
  // ---- John Street at Nelson Street
  [-669, -388, 69, '133 the narrow house at the corner', { bare: 1, st: S.BrickHouse, c: 'paint', w: 'soot', t: 'ink', y: 8.0, f: 3.35, low: 4.1, bay: 2.1 }],
  [-675.3, -387.6, 34, '133 the glass room in front of it', { bare: 1, st: S.ModernPodium, w: 'soot', t: 'ink', y: 4.6 }],
];

export function dressQueen(f: BuildingsFile, log: (s: string) => void = () => {}): BuildingRec[] {
  const cut = cutHouses(f, CUTS, log), { touched, lost, changed } = dress(f, HOUSES);
  log(`Queen Street West: ${cut} outlines cut, ${touched.length} of ${HOUSES.length} houses found, ${changed} changed${lost.length ? `; not found: ${lost.join('; ')}` : ''}`); return touched;
}

if (import.meta.main) {
  const { f } = flags(), path = baked('buildings.json'), file = (await Bun.file(path).json()) as BuildingsFile, houses = dressQueen(file, console.log), xp = baked('extras.json'), x = (await Bun.file(xp).json()) as ExtrasFile; lower(x, houses, file.buildings, console.log);
  if (f.dry !== 'true') { await Bun.write(path, JSON.stringify(file)); await Bun.write(xp, JSON.stringify(x)); }
}
