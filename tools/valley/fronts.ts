/**
 * The shop houses along the old main streets of the Don Valley sheet: Danforth Avenue, Queen Street East, Gerrard Street, Broadview Avenue. The survey only says that they are low, narrow and full of shops, and such
 * a building counts as new and gets panels of metal; here they are what they are, two and three storeys of brick from before 1930, and about every third one has been painted since. Colours after photographs of the
 * street, spread by the number of each building.
 */
import { rng } from '../../src/core/geo.ts';
import { FacadeStyle, type BuildingRec, type RGB } from '../../src/shared/city-types.ts';

/** South of this line the streets are the old ones; largest ground of a shop house in m², and its height. */
const OLD = 900, GROUND = 340, TALL = 13;
const BRICK: readonly RGB[] = [[141, 91, 71], [132, 78, 60], [155, 99, 77], [112, 68, 56], [126, 74, 57], [150, 88, 66], [176, 146, 110], [190, 164, 126], [104, 60, 50]];
/** Paint, what goes with it on sills and cornice, and how often. */
const PAINT: readonly (readonly [RGB, RGB, number])[] = [
  [[150, 46, 38], [232, 226, 212], 1.3], [[204, 154, 48], [92, 62, 40], 1], [[44, 84, 138], [234, 230, 220], 1.2], [[232, 228, 216], [58, 60, 64], 2], [[222, 206, 168], [112, 66, 48], 1.6], [[58, 62, 66], [214, 208, 196], 1.5],
  [[62, 118, 116], [236, 232, 220], 0.7], [[136, 152, 128], [240, 236, 226], 0.8], [[182, 98, 62], [238, 230, 214], 0.7], [[176, 186, 190], [70, 74, 80], 1], [[122, 40, 52], [226, 210, 178], 0.6], [[88, 128, 162], [240, 238, 232], 0.7],
];
const area = (r: readonly number[]): number => { let s = 0; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) s += r[j]! * r[i + 1]! - r[i]! * r[j + 1]!; return Math.abs(s / 2); };

/** Changes the buildings in place; how many became brick, and how many were painted. */
export function oldFronts(list: BuildingRec[]): { brick: number; paint: number } {
  const sum = PAINT.reduce((s, p) => s + p[2], 0); let brick = 0, paint = 0;
  for (const b of list) {
    if (b.y0 > 0.5 || !b.frontage?.length || b.use !== 3 || b.name || b.outer[1]! < OLD || b.y1 > TALL || b.y1 < 4.4 || area(b.outer) > GROUND) continue; const r = rng(b.seed * 7 + 11);
    if (b.style === FacadeStyle.ModernPodium && r() < 0.8) {
      const upper = b.y1 - 3.9, floors = Math.max(1, Math.round(upper / 3.2)); b.style = FacadeStyle.BrickVictorian; b.wall = [...BRICK[Math.floor(r() * BRICK.length)]!]; b.trim = r() < 0.6 ? [206, 196, 174] : [72, 66, 60]; b.glass = [62, 70, 76]; b.bayW = Math.round((1.75 + r() * 0.75) * 100) / 100;
      if (b.y1 > 6) { b.floorH = Math.round((upper / floors) * 100) / 100; b.groundH = 3.9; } delete b.skin; brick++;
    }
    if ((b.style !== FacadeStyle.BrickVictorian && b.style !== FacadeStyle.BrickHouse) || b.coat || r() > 0.38) continue;
    let at = r() * sum, k = 0; while (k < PAINT.length - 1 && (at -= PAINT[k]![2]) > 0) k++; const [wall, trim] = PAINT[k]!, dim = 0.93 + r() * 0.1; b.wall = wall.map((v) => Math.min(244, Math.round(v * dim))) as RGB; b.trim = [...trim]; b.coat = r() < 0.68 ? 'paint' : 'render'; paint++;
  }
  return { brick, paint };
}
