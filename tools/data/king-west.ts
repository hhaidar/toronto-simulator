/**
 * King Street West from Spadina Avenue to Bathurst Street: houses that share one outline on the City's map are cut apart, then every house gets its brick, paint, height
 * and roof. Compared one by one with photographs of 2015 to 2026 and with the City's heritage report of 2017 (docs/credits/places-king-west.md).
 *
 * Works like kensington.ts, whose words it uses: houses are found by a point inside and their size, a second run changes nothing. The parts that are cut off go to the
 * end of the list, so no house gets another number; shops move along with their walls.
 *
 *   bun tools/data/king-west.ts [--dry]        after places.ts and extras.ts, before signs, patios and king-street.ts; carries buildings.json and what hangs on walls in extras.json
 */
import { FacadeStyle as S, type BuildingRec, type BuildingsFile } from '../../src/shared/city-types.ts';
import type { ExtrasFile } from '../../src/world/extras-types.ts';
import { flags } from '../lib/browser.ts';
import { baked } from '../lib/where.ts';
import { cutHouses, moveShops, type Cut, type Move } from './cut-houses.ts';
import { dress, lower, type House } from './kensington.ts';

/** Point inside, size of the outline as the City has it, two points of the line; what lies to the right of it (seen from the first point) is cut off, what it is. */
const CUTS: Cut[] = [
  [-1158.7, -181.2, 411, [-1150, -185.22, -1170, -185.4], '460: the white hotel at the corner, and the brick house behind it on Spadina'],
  [-1192.9, -132.5, 2895, [-1200.4, -170, -1200.4, -100], '431 Samuel Building, and 445 to 455 west of it'],
  [-1569.5, -136.8, 241, [-1575, -148.36, -1560, -147.69], '587: the house of Ruby Soho, and its low wing on Portland Street'],
  [-1594.2, -147.7, 563, [-1598.15, -170, -1598.96, -133], '603, and the end of 609 with WVRST'],
  [-1632.6, -152.3, 488, [-1628.487, -170, -1629.13, -120], '613, and the pair 615 and 617 with 619'],
  [-1632.6, -152.3, 358, [-1637.425, -170, -1638.084, -138], '615 and 617, and 619'],
  // ---- rows in the side streets, whose houses are equally wide: the numbers on the City's map lie in the middle of each
  [-1570, -370, 555, [-1550, -375.5, -1600, -375.5], '122 to 126 Portland Street, and 128 to 132'],
  [-1570, -380, 281, [-1550, -386.8, -1600, -386.8], '128 and 130 Portland Street, and 132'],
  [-1538, -395, 151, [-1520, -397, -1550, -397], '135 and 137 Portland Street'],
  [-1585, -335, 615, [-1570.2, -320, -1570.2, -360], '504 Adelaide Street West at the corner, one lot, and the houses west of it'],
  [-1705, -110, 647, [-1696.4, -90, -1696.4, -130], '46 Stewart Street, and the houses west of it'],
  [-1705, -110, 502, [-1714.77, -100.6, -1715.05, -124], '48 to 52 Stewart Street, and 54 and 56'],
];

/** Shops that a photograph shows on another wall of their house: name, middle of the front now, middle of the front as it is, half its width. They keep their number. */
const MOVES: Move[] = [
  ['Starbucks', -1543.8, -354.9, -1539.3, -328.24, 4.73], // glass corner of 123 Portland Street, photograph of August 2026
];

const HOUSES: House[] = [
  // ---- north side, from Spadina Avenue
  [-1158.6, -180, 121, '460 The Carbon Snack Bar', { bare: 1, st: S.BrickVictorian, c: 'render', w: 'white', t: 'slate', y: 8.5, f: 3.7, low: 3.8, bay: 2.3 }],
  [-1158, -200, 290, '460, behind', { bare: 1, st: S.BrickVictorian, w: 'brick', t: 'sand', y: 12.6, f: 4, low: 4.1, bay: 2.6 }],
  [-1198.8, -189.4, 954, '468 to 474', { st: S.BrickWarehouse, w: 'dun', t: 'bone', f: 3.49, low: 4.6, bay: 3.8 }],
  [-1294.1, -186.5, 1433, '500 and 510, Gurney', { st: S.BrickVictorian, arch: 1, w: 'clay', t: 'buff', f: 3.47, low: 4.4, bay: 2.17 }],
  [-1321.5, -208.7, 1459, '520 and 522, Gurney', { st: S.BrickVictorian, arch: 1, w: 'clay', t: 'buff', f: 3.31, low: 4.39, bay: 2.15 }],
  [-1397.8, -193.7, 841, '544', { st: S.BrickWarehouse, w: 'clay', t: 'grey', f: 3.9, low: 4.2, bay: 2.9 }],
  [-1411.6, -222.5, 624, '548', { st: S.BrickWarehouse, w: 'clay', t: 'bone', f: 3.9, low: 4.2, bay: 2.9 }],
  [-1513, -212.9, 2660, '582 to 592 Canadian Kodak', { st: S.BrickWarehouse, w: 'clay', t: 'bone', f: 3.7, low: 4.6, bay: 3.4 }],
  [-1729.8, -199.4, 874, '662, now under the shed of the station site', { bare: 1, st: S.Blank, w: 'canvas', t: 'canvas', y: 16.3 }],
  [-1747.8, -196.2, 99, '666, now under the shed', { bare: 1, st: S.Blank, w: 'canvas', t: 'canvas', y: 16.3 }],
  [-1754.2, -199.4, 210, '668, now under the shed', { bare: 1, st: S.Blank, w: 'canvas', t: 'canvas', y: 16.3 }],
  [-1628.6, -191.7, 411, '624', { st: S.BrickVictorian, arch: 1, w: 'clay', t: 'tan', f: 3.0, low: 3.7, bay: 1.7 }],
  [-1643.4, -191.7, 520, '626', { st: S.BrickWarehouse, w: 'clay', t: 'sand', f: 3.5, low: 3.9, bay: 2.9 }],
  [-1671.6, -211, 610, '642', { st: S.BrickHouse, w: 'ember', t: 'bone', f: 3.7, low: 4.0, bay: 2.65 }],
  [-1665.3, -199.4, 111, '642, the wing behind', { st: S.BrickVictorian, w: 'clay', t: 'buff' }],
  // ---- south side, from Spadina Avenue
  [-1176, -132.5, 1720, '431 Samuel Building', { st: S.BrickWarehouse, w: 'umber', t: 'sand', f: 4.4, low: 5.0, bay: 3.4 }],
  [-1216, -132.5, 1175, '445 to 455', { st: S.BrickWarehouse, w: 'umber', t: 'sand', y: 16.6, f: 4.0, low: 4.6, bay: 3.4 }],
  [-1318.4, -144.8, 373, '489 Hart Building', { st: S.BrickWarehouse, w: 'honey', t: 'sand', y: 17.2, f: 3.6, low: 4.6, bay: 3.8 }],
  [-1375.2, -147.5, 252, '511', { st: S.BrickVictorian, arch: 1, w: 'clay', t: 'sand', f: 4.0, low: 4.6, bay: 2.7 }],
  [-1404.4, -151.3, 194, '519 to 529', { st: S.BrickHouse, w: 'ember', t: 'sand', f: 3.7, low: 4.2, bay: 2.14 }],
  [-1458, -101, 826, '545', { st: S.BrickWarehouse, w: 'umber', t: 'grey', f: 3.2, low: 3.9, bay: 4.05 }],
  [-1489.7, -136.4, 350, '557 to 561', { st: S.BrickVictorian, arch: 1, c: 'paint', w: 'mist', t: 'grey', f: 3.4, low: 4.1, bay: 1.6 }],
  [-1498.3, -143, 120, '563', { st: S.BrickVictorian, arch: 1, c: 'paint', w: 'mist', t: 'grey', f: 3.4, low: 4.1, bay: 1.45 }],
  [-1502.2, -142.7, 101, '565', { st: S.BrickVictorian, arch: 1, w: 'clay', t: 'sand', f: 3.4, low: 4.1, bay: 1.7 }],
  [-1506, -142.8, 119, '567', { st: S.BrickVictorian, w: 'brick', t: 'sand', f: 3.4, low: 4.1, bay: 2.1 }],
  [-1510.2, -142.4, 121, '569', { st: S.BrickVictorian, w: 'brick', t: 'sand', f: 3.4, low: 4.1, bay: 2.1 }],
  [-1514.3, -142.3, 122, '571', { st: S.BrickVictorian, w: 'brick', t: 'sand', f: 3.4, low: 4.1, bay: 2.1 }],
  [-1518.8, -144.5, 93, '573', { st: S.BrickVictorian, w: 'umber', t: 'sand', f: 3.4, low: 4.1, bay: 1.8 }],
  [-1525.4, -146.4, 245, '575 and 577', { st: S.BrickVictorian, w: 'umber', t: 'sand', f: 3.4, low: 4.1, bay: 2.3 }],
  [-1531.5, -149.6, 45, '579, the passage', { st: S.BrickVictorian, c: 'paint', w: 'bone', t: 'sand' }],
  [-1534.7, -147.4, 78, '581', { st: S.BrickVictorian, c: 'paint', w: 'bone', t: 'sand', f: 3.4, low: 4.1, bay: 1.95 }],
  [-1540.8, -147.4, 167, '583 and 585 Chamberlains Pony Bar', { st: S.BrickVictorian, c: 'paint', w: 'worn', t: 'sand', f: 3.4, low: 4.1, bay: 2.05 }],
  [-1569, -153, 86, '587 Ruby Soho', { st: S.BrickHouse, w: 'umber', t: 'soot', y: 8.05, f: 3.0, low: 3.25, bay: 2.5, to: 'N', n: 1, g: 0, deep: 9.9 }],
  [-1569.5, -139, 155, '587, the wing', { st: S.BrickHouse, w: 'umber', t: 'soot', y: 4.3, f: 3.0, low: 3.6, bay: 2.5 }],
  [-1590.5, -145, 425, '603', { st: S.BrickVictorian, w: 'clay', t: 'soot', f: 3.45, low: 4.15, bay: 2.3 }],
  [-1602, -147, 138, '609, WVRST', { st: S.BrickWarehouse, c: 'paint', w: 'char', t: 'soot', y: 6.1, f: 2.75, low: 3.3, bay: 2.4 }],
  [-1614.8, -143, 396, '609, Forno Cultura', { st: S.BrickWarehouse, c: 'paint', w: 'char', t: 'soot', y: 6.1, f: 2.75, low: 3.3, bay: 2.7 }],
  [-1625.7, -148, 133, '613', { st: S.BrickVictorian, c: 'paint', w: 'white', t: 'soot', y: 7.9, f: 3.3, low: 4.1, bay: 2.9 }],
  [-1633, -150, 130, '615 and 617', { st: S.BrickHouse, w: 'brick', t: 'cream', y: 8.6, f: 3.2, low: 3.6, bay: 2.25, to: 'N', n: 1, g: 0, deep: 9.4 }],
  [-1642, -145, 230, '619', { st: S.BrickVictorian, w: 'umber', t: 'sand', y: 8.33, f: 3.7, low: 4.0, bay: 2.55 }],
  [-1742.6, -141.8, 1831, '645 to 665, the old front', { st: S.BrickWarehouse, w: 'brick', t: 'bone', f: 3.39, low: 4.6, bay: 4.1 }],
  // ---- side streets: old houses side by side, after the City's heritage report of 2017 for the side streets
  [-1578, -263, 116, '98 Portland Street, SARA', { st: S.BrickHouse, w: 'clay', t: 'tan', y: 8.7, f: 2.7, low: 3.5, bay: 2.3, to: 'E', n: 1, g: 1 }],
  [-1577.9, -267.8, 120, '100 Portland Street', { st: S.BrickHouse, y: 8.7, f: 2.7, low: 3.5, bay: 2.3, w: 'umber', t: 'sand', to: 'E', n: 1, g: 0 }],
  [-1578.7, -272.4, 120, '102 Portland Street', { st: S.BrickHouse, y: 8.7, f: 2.7, low: 3.5, bay: 2.3, w: 'brick', t: 'bone', to: 'E', n: 1, g: 1 }],
  [-1577.4, -277.7, 114, '104 Portland Street, colours as before', { st: S.BrickHouse, y: 8.7, f: 2.7, low: 3.5, bay: 2.3, w: 'umber', t: 'brown', to: 'E', n: 1, g: 1 }],
  [-1540, -262, 617, '103 to 109 Portland Street', { st: S.BrickHouse, w: 'brick', a: 'clay', b: 'umber', t: 'cream', y: 8.4, f: 2.7, low: 3.4, to: 'W', n: 4, g: 0 }],
  [-1540, -335, 814, '123 Portland Street, 14 storeys since 2023', { st: S.StoneGrid, w: 'taupe', t: 'mist', y: 45.5, f: 3.05, low: 4.6, bay: 3.1 }],
  [-1567, -340, 110, '504 Adelaide Street West', { st: S.BrickHouse, c: 'boards', w: 'white', t: 'white', y: 8.5, f: 2.7, low: 3.5, to: 'S', n: 1, g: 0 }],
  [-1570, -368, 273, '122 to 126 Portland Street', { st: S.BrickHouse, w: 'brick', t: 'cream', y: 8, f: 2.9, low: 3.1, to: 'E', n: 3, g: 0 }],
  [-1570, -381, 188, '128 and 130 Portland Street', { st: S.BrickHouse, c: 'paint', w: 'ochre', a: 'cream', t: 'white', y: 8, f: 2.9, low: 3.1, to: 'E', n: 2, g: 0 }],
  [-1570, -389.5, 93, '132 Portland Street', { st: S.BrickHouse, w: 'brick', t: 'cream', y: 8, f: 2.9, low: 3.1, to: 'E', n: 1, g: 0 }],
  [-1530.1, -375, 418, '127 Portland Street', { st: S.BrickWarehouse, w: 'umber', t: 'sand' }],
  [-1538, -394, 68, '135 Portland Street', { st: S.BrickHouse, c: 'paint', w: 'sage', t: 'white', y: 7.0, f: 2.5, low: 2.9, to: 'W', n: 1, g: 1 }],
  [-1538, -418, 344, '139 to 145 Portland Street', { st: S.BrickHouse, c: 'paint', w: 'straw', a: 'clay', b: 'haze', t: 'white', y: 8, f: 2.9, low: 3.1, to: 'W', n: 4, g: 0 }],
  [-1540.1, -69.4, 34, '67 Portland Street', { st: S.BrickVictorian, w: 'clay', t: 'soot', y: 8.4, f: 3.1, low: 3.4, to: 'W', n: 1, g: 1, deep: 3.5 }],
  [-1693, -110, 144, '46 Stewart Street', { st: S.BrickVictorian, c: 'paint', w: 'white', t: 'soot', y: 9.8, f: 3.0, low: 3.5, to: 'S', n: 1, g: 1 }],
  [-1705, -110, 304, '48 to 52 Stewart Street', { st: S.BrickVictorian, w: 'clay', t: 'bone', y: 9.2, f: 2.9, low: 3.2, to: 'S', n: 3, g: 7 }],
  [-1720, -110, 198, '54 and 56 Stewart Street', { st: S.BrickVictorian, w: 'clay', t: 'bone', y: 9.2, f: 2.9, low: 3.2, to: 'S', n: 2, g: 3 }],
  [-1190, -36, 200, '374 and 376 Wellington Street West', { st: S.BrickVictorian, c: 'paint', w: 'khaki', t: 'sand', y: 9.4, f: 2.9, low: 3.6, to: 'S', n: 2, g: 3 }],
  [-1283.6, -57.1, 1381, '420 Wellington Street West', { st: S.BrickWarehouse, w: 'clay', t: 'bone' }],
  [-1796.7, -145.3, 452, '667 Wheat Sheaf Tavern', { bare: 1, st: S.BrickVictorian, w: 'umber', t: 'soot', y: 7.7, f: 3.4, low: 3.9, bay: 2.3 }],
];

export function dressKing(f: BuildingsFile, log: (s: string) => void = () => {}): BuildingRec[] {
  const cut = cutHouses(f, CUTS, log), moved = moveShops(f, MOVES, log), { touched, lost, changed } = dress(f, HOUSES);
  log(`King Street West: ${cut} outlines cut, ${moved} shops moved, ${touched.length} of ${HOUSES.length} houses found, ${changed} changed${lost.length ? `; not found: ${lost.join('; ')}` : ''}`); return touched;
}

if (import.meta.main) {
  const { f } = flags(), path = baked('buildings.json'), file = (await Bun.file(path).json()) as BuildingsFile, houses = dressKing(file, console.log), xp = baked('extras.json'), x = (await Bun.file(xp).json()) as ExtrasFile; lower(x, houses, file.buildings, console.log);
  if (f.dry !== 'true') { await Bun.write(path, JSON.stringify(file)); await Bun.write(xp, JSON.stringify(x)); }
}
