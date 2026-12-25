/**
 * Duncan Street between Adelaide and Pearl Street: the City's map joins three houses in one outline. After two photographs (docs/credits/places-duncan.md) they are cut apart: the
 * red house at the corner (22), the glazed stairs that stand back, and the yellow house of the restaurant Pai (18), whose front is a model (src/models/landmarks/pai-duncan.ts).
 *
 * Works like queen-west.ts: houses are found by a point inside and their size, a second run changes nothing, no house or shop gets another number.
 *
 *   bun tools/data/duncan-street.ts [--dry]        after king-west.ts and queen-west.ts, before buildings-landmarks.ts and signs
 */
import { FacadeStyle as S, type BuildingsFile } from '../../src/shared/city-types.ts';
import type { ExtrasFile } from '../../src/world/extras-types.ts';
import { flags } from '../lib/browser.ts';
import { baked } from '../lib/where.ts';
import { cutHouses, type Cut } from './cut-houses.ts';
import { inside, lower, size } from './kensington.ts';

const CUTS: Cut[] = [
  [-575, -285, 1000, [-600, -275.8, -550, -275.8], '22 and 18 Duncan Street'],
  [-575, -285, 528, [-600, -278.6, -550, -278.6], '22 Duncan Street and the glazed stairs'],
];
const file = baked('buildings.json'), f = (await Bun.file(file).json()) as BuildingsFile, cut = cutHouses(f, CUTS, console.log), at = (x: number, z: number, most: number) => f.buildings.filter((b) => b.y0 < 0.5 && inside(b.outer, x, z) && size(b.outer) < most).sort((a, b) => size(a.outer) - size(b.outer))[0];
const corner = at(-575, -285, 480), stairs = at(-575, -277.2, 120); if (!corner || !stairs) throw new Error('Duncan Street: houses not found');
Object.assign(corner, { style: S.BrickVictorian, wall: [116, 76, 62], trim: [66, 60, 58], glass: [62, 74, 76], groundH: 4.5, floorH: 4.1, bayW: 2.5 });
Object.assign(stairs, { y1: 11.9, style: S.GlassCurtain, wall: [70, 84, 84], trim: [44, 50, 52], glass: [52, 72, 72], groundH: 4.2, floorH: 3.8, bayW: 1.4, outer: stairs.outer.map((v, i) => (i % 2 === 0 && v > -563 ? -563.2 : v)) });
const xp = baked('extras.json'), x = (await Bun.file(xp).json()) as ExtrasFile; lower(x, [corner, stairs], f.buildings, console.log);
console.log(`Duncan Street: ${cut} outlines cut; house ${f.buildings.indexOf(corner)}, stairs ${f.buildings.indexOf(stairs)}; ${f.buildings.length} buildings`);
if (flags().f.dry !== 'true') { await Bun.write(file, JSON.stringify(f)); await Bun.write(xp, JSON.stringify(x)); }
