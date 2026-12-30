/**
 * St. James Town, between Sherbourne and Parliament, Howard and Wellesley Street: the apartment slabs of 1959 to 1968, most of them named after cities.
 *
 * They all follow one idea: long walls with a row of balconies on every storey from end to end, short walls without any. The heights of the storeys are
 * those with which each tower, as high as the City's survey has it, gets the number of storeys that the map names. Names, storeys and the
 * colours white and brown come from OpenStreetMap, the names and years also from Heritage Toronto (docs/credits/strip-north.md); the other shades and
 * the kind of the railings are our own choice. The tower on Sherbourne Street (555) stands west of the seam and belongs to the city's own table.
 */
import type { RGB } from '../../src/shared/city-types.ts';
import type { Skin } from '../../src/shared/skin.ts';
import { onSheet } from '../../src/shared/sheets.ts';
import type { Look } from './buildings-style.ts';
import type { Tower } from './buildings-towers.ts';

const c = (r: number, g: number, b: number): RGB => [r, g, b];
const WHITE = c(226, 224, 217), PALE = c(208, 203, 192), STONE = c(196, 189, 175), BUFF = c(188, 170, 138), BROWN = c(112, 82, 66), PANE = c(74, 82, 86);
/** A slab with balconies on the sides that `sides` names; the edges of its floors show as pale lines. */
const slab = (ids: string, sides: string, wall: RGB, guard: NonNullable<Skin['guard']>, skin: Skin = {}, look: Partial<Look> = {}): Tower => ({
  ids, arch: 'slab', skin: { bal: 'bands', sides, guard, slab: 'raw', deep: 1.5, win: [0.7, 0.95], ...skin }, look: { wall, glass: PANE, trim: c(204, 201, 193), balcony: 0.8, floorH: 2.62, groundH: 3.8, bayW: 3.5, ...look },
});
/** The three blocks of Rose Park are of brown brick, which the drawing of the walls knows only on blocks of its own kind. */
const brick = (ids: string, sides: string): Tower => ({ ids, arch: 'condo_brick', skin: { bal: 'bands', sides, guard: 'pickets', slab: 'raw', deep: 1.5, win: [0.76, 0.95] }, look: { wall: BROWN, glass: PANE, trim: c(196, 190, 178), balcony: 0.8, floorH: 2.55, groundH: 3.8, bayW: 3.4 } });

export const ST_JAMES_TOWN: Tower[] = onSheet('valley', [
  slab('w147496085 w147496195', 'EW', BUFF, 'pickets'), // The Quebec and The St. John's, the first two
  brick('w27630800', 'NS'), brick('w27630801 w27630802', 'EW'),
  slab('w27630809', 'EW', PALE, 'solid'), slab('w27630804', 'EW', STONE, 'pickets'), // The Hamilton, The Victoria
  slab('w27630799', 'NS', WHITE, 'solid', { slab: 'white' }), slab('w27630813', 'EW', WHITE, 'solid', { slab: 'white' }), // The Toronto, The Ottawa
  slab('w27630814', 'NS', BUFF, 'pickets'), slab('w27630816', 'EW', BUFF, 'solid'), // The Edmonton, The Montreal
  slab('w27630811 w27630812', 'NESW', WHITE, 'pickets'), // The Winnipeg and The Halifax: two slabs each that cross in an S
  slab('w27630817 w246816100', 'EW', STONE, 'solid'), // both parts of The Vancouver
  slab('w33404114', 'EW', BUFF, 'pickets', {}, { floorH: 3.2 }), // The Wellesdale
]);
