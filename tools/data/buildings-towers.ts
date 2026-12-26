/**
 * The towers of the skyline, one line each: name, height, colours, and above all their skin (src/shared/skin.ts) – how the balconies run, what the
 * guards are made of, which bands, frames and fins tell this tower from the next. Laid over what buildings-known.ts says about the same building.
 *
 * Described from what everybody can see from the street, in our own words; heights are the published ones. Towers left out here draw a likely skin
 * from their seed. Sides (N E S W) follow the street grid.
 */
import type { RGB } from '../../src/shared/city-types.ts';
import type { Skin } from '../../src/shared/skin.ts';
import type { Known } from './buildings-known.ts';
import type { Arch, Look } from './buildings-style.ts';
import { downtown } from '../../src/shared/sheets.ts';

export interface Clothes { name?: string; arch?: Arch; look?: Partial<Look>; skin?: Skin }
/** Something of the same property that looks different: every block whose middle lies within r of x, z and whose top is above `over`. */
export interface Part extends Clothes { at: [number, number, number]; over?: number; /** From the height `y` up the block changes its clothes: it is cut in two there. */ above?: { y: number } & Clothes }
export interface Tower extends Clothes {
  /** OpenStreetMap ids, or a tower the map does not show yet: x, z, radius, higher than. */ ids?: string; at?: [number, number, number, number];
  /** Height of the main roof. */ h?: number;
  /** Everything lower than `below` is something else. */ low?: Known['low'];
  /** First match wins. */ parts?: Part[];
}

const c = (r: number, g: number, b: number): RGB => [r, g, b];
const WHITE = c(233, 235, 233), PALE = c(214, 217, 216), GREY = c(150, 155, 158), COAL = c(62, 65, 70), BLACK = c(40, 41, 45), BEIGE = c(204, 189, 164), BRONZE = c(96, 76, 58), CREAM = c(222, 214, 196);
const BLUE = c(88, 120, 144), SKY = c(112, 142, 160), GREEN = c(80, 124, 112), SEA = c(94, 130, 134), SMOKE = c(70, 80, 88), TEAL = c(74, 104, 120);
const t = (ids: string, skin: Skin, look: Partial<Look> = {}, more: Partial<Tower> = {}): Tower => ({ ids, skin, look, ...more });
/** The same for a tower the map does not know. */
const lone = (at: Tower['at'], name: string, h: number | undefined, skin: Skin, look: Partial<Look> = {}): Tower => ({ at, name, ...(h ? { h } : {}), arch: 'condo_glass', skin, look });
/** Pale stripes all round: the most frequent face of the waterfront. */
const stripes = (more: Skin = {}): Skin => ({ bal: 'ring', guard: 'white', slab: 'white', band: 0.32, mull: 'thin', gloss: 2, share: 0, ...more });

export const TOWERS: Tower[] = downtown([
  // ------------------------------------------------------------------------------------------------------ Financial District
  // white glass panels since 2012, dark ribbons between them
  t('w27767627', { win: [1, 1.5], crown: 'none' }, { wall: c(238, 239, 236), glass: c(54, 62, 70) }),
  t('w27767636', { win: [1, 1.35] }),
  t('w27767628', { win: [0.93, 1.3], tone: PALE }, { wall: c(196, 202, 205), glass: c(58, 66, 72) }),
  t('w142739261 w111661581 w350190676 w142739260 w142739262 w142739263', { win: [0.93, 1.1] }),
  t('w366234303', {}, { wall: c(120, 76, 66), trim: c(96, 60, 52) }),
  t('w34111207', { win: [0.8, 0.9] }, { glass: c(70, 100, 104) }),
  t('w286525278', { win: [0.73, 0.9] }, { glass: c(74, 100, 104) }),
  t('w25108215 w300884213', { mull: 'thin', gloss: 4, spandrel: 0.25, plant: 'top', crown: 'white' }, { glass: c(108, 138, 152) }),
  t('w176969075', { mull: 'thin', gloss: 4, spandrel: 0.3, plant: 'top' }),
  t('w367347131', { mull: 'flush', gloss: 5, spandrel: 0.2, crown: 'white' }, { glass: c(98, 124, 142) }),
  t('w680567507 w1551442415', { mull: 'flush', gloss: 4, spandrel: 0.25 }, { glass: TEAL, trim: c(120, 138, 146) }),
  t('w686163960', { mull: 'thin', gloss: 5, spandrel: 0.2, grid: [1, 0], tone2: c(228, 233, 235) }, { glass: c(112, 138, 154) }),
  t('w44076453', { mull: 'thin', gloss: 3, spandrel: 0.3, crown: 'white', plant: 'top' }, { glass: c(110, 140, 152) }),
  t('w44076451', { mull: 'thin', gloss: 4, spandrel: 0.25, crown: 'white' }, { glass: c(118, 150, 160) }),
  t('w25491342', { mull: 'normal', gloss: 4, spandrel: 0.2, fins: [0.18, 1], bal: 'corners', guard: 'clear', slab: 'white', deep: 1.4 }, { glass: c(82, 114, 132), trim: c(176, 184, 188) }),
  t('w25108216', { mull: 'normal', gloss: 3, spandrel: 0.3, fins: [0.14, 2] }, { glass: c(86, 102, 112), trim: c(182, 176, 164) }),
  // the slim tower of the hotel goes on behind the old bank: precast and glass
  t('w43054561', { win: [0.8, 0.95] }, { wall: c(203, 192, 168) }),
  t('w151521753', { win: [0.8, 0.95], bal: 'none' }, { style: 3, use: 2, wall: c(203, 192, 168), glass: c(80, 88, 92), trim: c(184, 172, 148), floorH: 3.35, bayW: 2.4 }, { name: '1 King West' }),
  t('w475483985', { bal: 'chequer', beat: [3, 5, 1], guard: 'white', slab: 'white', share: 0.3, panel: 'black', mull: 'normal', gloss: 2, deep: 1.5 }, { glass: SMOKE, trim: COAL }),
  t('w483341399', { bal: 'columns', beat: [1, 3], guard: 'clear', slab: 'wall', grid: [0, 3], tone2: c(208, 202, 190), share: 0.2, panel: 'wall', band: 0.4, deep: 1.4 }, { wall: c(204, 198, 186), glass: c(96, 112, 120) }),
  t('w27767637 w179222093 w179222094', { mull: 'thin', gloss: 4, spandrel: 0.3 }),
  t('w62057330', { mull: 'normal', gloss: 2 }),
  // ------------------------------------------------------------------------------------------------------ Yonge Street north of Queen
  t('w261802899 w303565465', { bal: 'columns', beat: [2, 4], guard: 'clear', slab: 'white', band: 0.24, share: 0.1, mull: 'thin', gloss: 4, deep: 1.4, crown: 'blue' }, { glass: c(84, 116, 140), wall: PALE, trim: PALE }, { name: 'Aura' }),
  { at: [329, -1250, 45, 70], skin: { bal: 'bands', sides: 'N', guard: 'clear', slab: 'white', band: 0.4, share: 0.15, lay: 'columns', panel: 'tone', tone: c(168, 174, 178), mull: 'thin', gloss: 5, deep: 1.5 }, look: { glass: c(96, 122, 142), wall: c(180, 186, 190), trim: c(150, 156, 160) } },
  // copper-coloured metal round every window
  { at: [267, -1196, 34, 70], skin: { bal: 'columns', beat: [2, 5], guard: 'grey', slab: 'tone', tone: c(132, 104, 84), band: 0.56, share: 0.3, lay: 'columns', panel: 'tone', mull: 'wide', gloss: 2, deep: 1.5 }, look: { glass: c(92, 104, 110), wall: c(132, 104, 84), trim: c(102, 82, 68) } },
  t('w104934501', { bal: 'wave', beat: [6, 2], sides: 'NW', guard: 'white', slab: 'white', band: 0.16, share: 0, mull: 'thin', gloss: 3, deep: 1.9 }, { glass: c(74, 98, 108) }),
  t('w61759778', { bal: 'none', mull: 'flush', gloss: 5, spandrel: 0.2, crown: 'white' }, { glass: c(80, 110, 134) }),
  t('w24589759', { bal: 'columns', beat: [2, 3], guard: 'grey', slab: 'tone', tone: c(70, 72, 76), band: 0.4, share: 0.3, panel: 'black', mull: 'normal' }),
  t('w34111110', { bal: 'corners', guard: 'clear', slab: 'wall', band: 0.4, share: 0.35, panel: 'wall', mull: 'normal', deep: 1.4 }, { wall: c(206, 198, 184), glass: c(112, 138, 154), trim: PALE }),
  t('w62004061', { bal: 'columns', beat: [1, 3], guard: 'clear', slab: 'wall', share: 0.3, panel: 'wall' }, { wall: c(200, 190, 176) }),
  t('w949589442', { bal: 'chequer', beat: [2, 5, 2], guard: 'white', slab: 'white', band: 0.24, share: 0.1, mull: 'thin', gloss: 3, deep: 1.5 }, { style: 1, use: 1, balcony: 0.6, floorH: 2.95, bayW: 3, wall: PALE, glass: BLUE, trim: PALE }, { name: 'Yonge + Rich' }),
  // ------------------------------------------------------------------------------------------------------ Church Street and east
  t('r23094483 w620488880 w965848731', { bal: 'bands', guard: 'clear', slab: 'white', band: 0.24, share: 0.2, panel: 'trim', mull: 'normal', gloss: 2 }, { trim: COAL, wall: PALE }, { name: '88 Queen' }),
  t('w302660249', { bal: 'columns', beat: [2, 3], guard: 'grey', slab: 'white', band: 0.24, share: 0.25, panel: 'black', mull: 'thin' }),
  t('w35159806', { bal: 'chequer', beat: [2, 4, 3], guard: 'white', slab: 'white', share: 0.25, panel: 'trim' }, { trim: GREY }),
  t('w668372120', { bal: 'columns', beat: [2, 3], guard: 'clear', slab: 'white', grid: [4, 3], tone2: c(70, 73, 78), share: 0.2, panel: 'black' }),
  t('w668372121', { bal: 'columns', beat: [2, 4], guard: 'tint', slab: 'white', band: 0.32, share: 0.2, panel: 'wall' }),
  t('w234013804', { bal: 'columns', beat: [2, 4], guard: 'grey', slab: 'raw', share: 0.35, panel: 'black', mull: 'normal', gloss: 1 }, { glass: SMOKE, trim: COAL }),
  t('w965836277', { bal: 'ring', guard: 'clear', slab: 'white', band: 0.24, share: 0.15, panel: 'black', deep: 1.6 }),
  t('w1373751066', { bal: 'corners', guard: 'grey', slab: 'white', band: 0.24, share: 0.3, lay: 'scatter', panel: 'black', grid: [2, 2], tone2: WHITE }, { glass: SMOKE }),
  t('w141694433', { bal: 'ring', guard: 'white', slab: 'white', band: 0.24, share: 0.1, deep: 1.5 }, {}, { name: 'The Saint' }),
  t('w62058560', { bal: 'corners', guard: 'clear', slab: 'raw', band: 0.24, share: 0.1, mull: 'thin', gloss: 3 }, { glass: SEA }),
  // ------------------------------------------------------------------------------------------------------ King West and the theatres
  lone([-508, -286, 24, 90], 'Toronto House', 186.5, { bal: 'corners', guard: 'grey', slab: 'tone', tone: BRONZE, band: 0.4, share: 0.2, panel: 'tone', mull: 'wide', gloss: 2, crown: 'warm' }, { balcony: 0.4, wall: BRONZE, glass: c(98, 108, 112), trim: c(84, 68, 54) }),
  { at: [-527, -189, 40, 70], skin: { bal: 'none', mull: 'thin', gloss: 3, spandrel: 0.35, fins: [0.24, 3], crown: 'none' }, look: { wall: c(196, 200, 202), glass: c(110, 128, 140), trim: c(206, 210, 212) } },
  // slender, broad balconies to the street and the yard, glass on the long sides
  t('w22252078', { bal: 'bands', sides: 'NS', guard: 'clear', slab: 'white', band: 0.16, share: 0.1, mull: 'thin', gloss: 4, deep: 2.1, crown: 'white' }, { glass: c(96, 122, 134) }),
  t('w7969169', { bal: 'corners', guard: 'grey', slab: 'wall', band: 0.56, share: 0.2, panel: 'wall', mull: 'normal', gloss: 3, deep: 1.4 }, { wall: c(132, 138, 142), glass: c(86, 108, 120) }),
  t('w62255451', { bal: 'columns', beat: [1, 3], guard: 'grey', slab: 'tone', tone: c(48, 50, 54), band: 0.24, share: 0.3, panel: 'black', mull: 'wide', gloss: 2, fins: [0.22, 1], plant: 'half' }),
  t('w1364949525', { win: [0.8, 0.9], bal: 'none' }, { wall: c(188, 190, 191), glass: SMOKE, trim: COAL }),
  t('w952825621', stripes({ bal: 'bands', guard: 'clear', share: 0.15, panel: 'black' }), { wall: WHITE, glass: SMOKE }),
  t('w22244757', { bal: 'wave', beat: [9, 1], sides: 'WE', guard: 'white', slab: 'white', band: 0.24, share: 0.1, mull: 'thin', gloss: 3, deep: 2 }, { wall: WHITE, glass: c(100, 134, 128) }),
  t('w365310168', { bal: 'columns', beat: [2, 3], guard: 'clear', slab: 'white', band: 0.24, share: 0.25, panel: 'black', mull: 'normal' }, { trim: COAL }, { name: '87 Peter' }),
  t('w1300977506', { bal: 'chequer', beat: [2, 4, 1], guard: 'white', slab: 'white', share: 0.2, panel: 'wall', grid: [2, 0], tone2: WHITE }, { wall: WHITE }, { name: 'Peter & Adelaide' }),
  t('w1590026147', { bal: 'columns', beat: [2, 4], guard: 'grey', slab: 'white', share: 0.3, panel: 'black', mull: 'normal' }, { trim: COAL }, { name: 'Central' }),
  t('w302352938', { bal: 'columns', beat: [1, 3], guard: 'clear', slab: 'wall', band: 0.32, share: 0.4, panel: 'wall', grid: [0, 3], tone2: c(190, 188, 182) }, { wall: c(190, 188, 182) }, { name: 'Cinema Tower' }),
  t('w299145005', { bal: 'ring', guard: 'clear', slab: 'white', band: 0.24, share: 0.2, panel: 'trim' }, { trim: GREY }, { name: 'Pinnacle on Adelaide' }),
  t('w316827212', { bal: 'columns', beat: [2, 3], guard: 'grey', slab: 'white', share: 0.3, panel: 'black', grid: [6, 0], tone2: WHITE }, {}, { name: 'The Bond' }),
  t('w944508308', { bal: 'columns', beat: [2, 4], guard: 'tint', slab: 'white', band: 0.32, share: 0.2, panel: 'tone', tone: c(70, 98, 132), mull: 'normal', gloss: 3 }, { glass: c(78, 108, 140) }, { name: 'King Blue' }),
  t('w417065724', { bal: 'chequer', beat: [2, 4, 1], guard: 'white', slab: 'white', share: 0.3, lay: 'scatter', panel: 'black' }, { wall: WHITE, glass: SMOKE }, { name: '357 King West' }),
  t('w416989000', { bal: 'ring', guard: 'grey', slab: 'tone', tone: c(52, 53, 57), band: 0.4, share: 0.25, panel: 'black', mull: 'normal', gloss: 2 }, { wall: c(58, 59, 63), glass: SMOKE, trim: BLACK }),
  t('w298948111', { bal: 'columns', beat: [2, 4], guard: 'clear', slab: 'white', share: 0.3, panel: 'black', grid: [5, 4], tone2: WHITE }, { glass: SMOKE, trim: COAL }),
  t('w299144760', { bal: 'chequer', beat: [2, 5, 3], guard: 'clear', slab: 'white', share: 0.35, lay: 'scatter', panel: 'black', grid: [5, 5], tone2: WHITE }, { glass: SMOKE, trim: BLACK, wall: WHITE }),
  t('w61698683', { bal: 'chequer', beat: [2, 4, 2], guard: 'clear', slab: 'white', share: 0.3, panel: 'black', grid: [6, 0], tone2: WHITE }, { wall: WHITE, trim: BLACK }),
  t('w61698842', { bal: 'chequer', beat: [2, 5, 1], guard: 'white', slab: 'white', share: 0.2, panel: 'tone', tone: WHITE, mull: 'normal' }, { glass: SMOKE, wall: WHITE }),
  t('w302352940 w952519892', { bal: 'columns', beat: [2, 3], guard: 'grey', slab: 'white', share: 0.3, panel: 'trim', grid: [4, 0], tone2: WHITE }, { trim: GREY }, { name: 'Studio on Richmond' }),
  t('w302352939', { bal: 'columns', beat: [1, 3], guard: 'clear', slab: 'wall', share: 0.35, panel: 'wall', band: 0.4 }, { wall: c(160, 150, 138) }, { name: 'The Charlie' }),
  t('w683578003', { bal: 'columns', beat: [2, 3], guard: 'grey', slab: 'raw', share: 0.3, panel: 'black' }, { trim: COAL }, { name: 'King Charlotte' }),
  // ------------------------------------------------------------------------------------------------------ South Core and the harbour
  t('w943908287', stripes({ band: 0.4, plant: 'top', crown: 'warm', deep: 1.6 }), { glass: c(100, 128, 142) }),
  t('w301418954', { bal: 'columns', beat: [2, 4], sides: 'EW', guard: 'white', slab: 'white', band: 0.24, share: 0.3, panel: 'wall', mull: 'thin', gloss: 4, grid: [0, 2], tone2: WHITE, deep: 1.5, crown: 'white' }, { wall: WHITE, glass: c(84, 114, 132) }),
  t('w301418957', { bal: 'chequer', beat: [3, 5, 5], guard: 'white', slab: 'white', band: 0.24, share: 0.1, mull: 'thin', gloss: 3, deep: 1.5, plant: 'top' }, { glass: c(92, 120, 134) }, {
    parts: [{ at: [-135, 610, 30], over: 100, arch: 'office_glass', look: { wall: PALE, glass: c(96, 128, 146), trim: c(196, 202, 205), floorH: 3.95, bayW: 1.5, use: 0 }, skin: { mull: 'normal', gloss: 4, spandrel: 0.25, fins: [0.2, 2], plant: 'top' } }],
  }),
  t('w173480043', { bal: 'ring', guard: 'clear', slab: 'white', band: 0.24, share: 0.15, panel: 'tone', mull: 'thin', gloss: 2, deep: 1.5 }, { glass: c(100, 124, 130) }, { low: { below: 45, arch: 'office_glass', look: { wall: PALE, glass: c(92, 116, 128), trim: c(150, 158, 162) } } }),
  t('w34769928 w34769931 w34769933 w34769930 r2306183', { bal: 'columns', beat: [2, 4], guard: 'tint', slab: 'raw', band: 0.32, share: 0.25, panel: 'wall', mull: 'normal', gloss: 3 }, { wall: c(200, 201, 194), glass: GREEN, trim: c(120, 130, 126) }),
  t('w229484419 w373849801', { bal: 'corners', guard: 'grey', slab: 'wall', band: 0.32, share: 0.2, panel: 'wall', mull: 'normal', gloss: 3, deep: 1.5 }, { wall: c(188, 177, 160), glass: c(74, 112, 102), trim: c(92, 96, 94), balcony: 0.6 }, { name: 'Infinity Condominiums' }),
  t('w990612883', stripes({ guard: 'white', deep: 1.5, band: 0.24 }), { glass: c(92, 122, 140), trim: PALE }, {
    low: { below: 45, arch: 'podium', look: { wall: c(206, 210, 212), glass: c(98, 124, 136), trim: c(120, 128, 134) } },
    parts: [
      {
        at: [351, 514, 20], over: 200, name: 'SkyTower', skin: { bal: 'bands', guard: 'white', slab: 'white', band: 0.24, mull: 'thin', gloss: 4, share: 0, deep: 1.5, grid: [14, 0], tone2: WHITE }, look: { glass: c(78, 112, 138) },
        above: { y: 262, skin: { bal: 'none', mull: 'thin', gloss: 5, band: 0.24, share: 0, grid: [13, 0], tone2: WHITE, crown: 'white' } },
      },
      { at: [419, 523, 16], over: 100, name: 'Prestige', skin: { bal: 'chequer', beat: [4, 7, 1], guard: 'white', slab: 'white', band: 0.24, mull: 'thin', gloss: 3, deep: 1.6 } },
    ],
  }),
  // milky, clear and grey panes on the guards draw clouds round both towers
  t('w557180305', { bal: 'ring', guard: 'clear', slab: 'white', band: 0.24, lay: 'drift', share: 0.4, mull: 'thin', gloss: 2, deep: 1.5 }, { glass: SMOKE, wall: PALE }),
  t('w425415470', { bal: 'columns', beat: [3, 5], guard: 'white', slab: 'white', band: 0.24, share: 0.1, mull: 'thin', gloss: 3, deep: 1.6 }, { wall: WHITE, glass: SKY }),
  t('w616121212', { mull: 'normal', gloss: 4, spandrel: 0.25, fins: [0.24, 1], plant: 'top' }, { glass: c(104, 134, 150) }),
  t('w231284913', { mull: 'normal', gloss: 4, spandrel: 0.3, fins: [0.2, 1], plant: 'top', crown: 'blue' }, { glass: c(92, 122, 140) }),
  t('w231284912', { mull: 'thin', gloss: 4, spandrel: 0.35 }), t('w34320500', { mull: 'thin', gloss: 4, spandrel: 0.3, crown: 'green' }), t('w34320502', { mull: 'thin', gloss: 4, spandrel: 0.35 }),
  t('w231268036', { mull: 'thin', gloss: 5, spandrel: 0.3, plant: 'top' }), t('w943602453', { mull: 'normal', gloss: 3, spandrel: 0.3 }, { glass: c(98, 118, 132) }),
  // white floors that slide past each other, a dark box on top; the long blocks on the pier in white frames
  t('w680567502', { bal: 'ring', guard: 'clear', slab: 'white', band: 0.16, share: 0.1, mull: 'thin', gloss: 3, deep: 1.9, plant: 'foot-top' }, { wall: WHITE, glass: c(84, 104, 114) }, { name: 'The Tower at Pier 27' }),
  t('w943379291 w943379292', { bal: 'columns', beat: [2, 4], guard: 'clear', slab: 'white', band: 0.24, share: 0.1, panel: 'wall', mull: 'thin', gloss: 4, grid: [3, 4], tone2: WHITE, deep: 1.7 }, { style: 1, balcony: 0.6, wall: WHITE, glass: c(96, 122, 132), trim: c(120, 126, 130), floorH: 3.1, bayW: 3.2 }, { name: 'Pier 27' }),
  t('w34615192', { bal: 'columns', beat: [3, 5], guard: 'tint', slab: 'white', band: 0.32, share: 0.2, panel: 'wall', mull: 'normal', gloss: 3 }, { wall: c(222, 224, 218), glass: c(96, 134, 122) }),
  // precast of the seventies, long rows of windows
  t('w35980719 w35980718 w34769937 w34769938', { bal: 'columns', beat: [1, 4], guard: 'solid', slab: 'wall', win: [1, 0.95], deep: 1.4 }, { style: 6, balcony: 0.35, wall: c(212, 204, 188), glass: c(66, 72, 76), trim: c(182, 173, 156), floorH: 2.75 }, { name: 'Harbour Square' }),
  t('w1431416797 w1431416798', { bal: 'columns', beat: [2, 3], guard: 'clear', slab: 'white', band: 0.4, share: 0.25, panel: 'wall', mull: 'normal' }, { wall: c(226, 226, 220), glass: c(92, 128, 124), trim: PALE }, { name: 'Harbourpoint' }),
  t('w34615190 w34615191 w172869963', { bal: 'corners', guard: 'tint', slab: 'wall', band: 0.4, share: 0.4, panel: 'wall', mull: 'normal' }, { wall: c(208, 198, 180), glass: GREEN, trim: PALE }, { name: 'Riviera Condos' }),
  t('w35980705 w40542427 w40542425', { bal: 'columns', beat: [2, 4], guard: 'solid', slab: 'wall', win: [0.8, 0.9], deep: 1.4 }, { style: 6, balcony: 0.5, wall: c(202, 184, 160), glass: c(64, 72, 76), trim: c(176, 160, 138) }, { name: 'Maple Leaf Quay' }),
  t('w34769934 w34769936', { bal: 'corners', guard: 'clear', slab: 'wall', win: [0.8, 0.85] }, { style: 3, use: 1, balcony: 0.35, wall: c(204, 186, 170), glass: c(80, 104, 104), trim: c(150, 140, 130), floorH: 2.95, bayW: 3.1 }, { name: 'Residences of the World Trade Centre' }),
  lone([1108, 456, 24, 90], 'Pinnacle Lakeside', 157, stripes({ bal: 'ring', deep: 1.6 }), { balcony: 0.7, wall: WHITE, glass: SMOKE, trim: GREY }),
  lone([1062, 489, 24, 90], 'Pinnacle Lakeside', undefined, stripes({ bal: 'ring', deep: 1.6 }), { balcony: 0.7, wall: WHITE, glass: SMOKE, trim: GREY }),
  t('w243576611', { bal: 'chequer', beat: [2, 5, 1], guard: 'solid', slab: 'white', band: 0.24, share: 0.1, deep: 1.8 }, { wall: WHITE }),
  // ------------------------------------------------------------------------------------------------------ Old Town
  t('w301592605', { bal: 'columns', beat: [2, 4], guard: 'grey', slab: 'white', band: 0.32, share: 0.25, panel: 'black', mull: 'normal' }, { style: 1, use: 1, balcony: 0.5, wall: PALE, glass: SMOKE, trim: COAL, floorH: 2.95, bayW: 3 }, { name: 'Backstage' }),
  t('w42334124', { bal: 'columns', beat: [2, 3], guard: 'clear', slab: 'white', band: 0.32, share: 0.25, panel: 'wall' }, { wall: c(208, 204, 196) }, { name: '18 Yonge' }),
  t('w171254368', { bal: 'corners', guard: 'tint', slab: 'wall', band: 0.4, share: 0.3, panel: 'wall' }, { wall: c(214, 206, 192), glass: SEA }, { name: 'London on the Esplanade' }),
  t('w1100740322', { bal: 'chequer', beat: [3, 5, 2], guard: 'clear', slab: 'white', share: 0.2, panel: 'trim' }, { trim: GREY }, { name: '75 on the Esplanade' }),
  t('w242082397', { bal: 'wave', beat: [5, 2], guard: 'clear', slab: 'white', band: 0.24, share: 0.1, deep: 2, gloss: 3 }, {}, { name: 'Market Wharf' }),
  t('w141900699', { win: [0.73, 0.85] }, { use: 1, wall: c(152, 118, 100), glass: c(64, 74, 78), trim: BEIGE }),
  t('w1290803169', { bal: 'chequer', beat: [2, 4, 2], guard: 'clear', slab: 'white', share: 0.3, lay: 'scatter', panel: 'black' }, { trim: COAL }),
  // ------------------------------------------------------------------------------------------------------ CityPlace and Spadina
  // grey and white panels under the windows and on the guards: big shapes that lie over many storeys
  t('w1385650394', { bal: 'ring', guard: 'clear', slab: 'white', band: 0.4, lay: 'drift', share: 0.45, mull: 'thin', gloss: 3, deep: 1.5, crown: 'white' }, { glass: c(94, 116, 128) }, { low: { below: 45, arch: 'podium', look: { wall: c(196, 200, 202), glass: c(96, 118, 128), trim: COAL } } }),
  t('w33296492 w33296493 w33296494 w33296495', { bal: 'corners', guard: 'clear', slab: 'raw', band: 0.4, share: 0.3, panel: 'wall', mull: 'normal', gloss: 3 }, { wall: c(204, 208, 206), glass: c(92, 126, 130), trim: c(160, 168, 170) }, { name: 'Harbour View Estates' }),
  t('w41363027', { bal: 'ring', guard: 'clear', slab: 'white', band: 0.24, share: 0.15, crown: 'violet' }, { glass: SEA }),
  t('w41363026', { bal: 'columns', beat: [2, 3], guard: 'clear', slab: 'white', band: 0.32, share: 0.2, panel: 'wall' }, { glass: SEA }, { name: 'West One' }),
  t('w41363025', { bal: 'corners', guard: 'clear', slab: 'white', band: 0.32, share: 0.2, panel: 'wall' }, { glass: SKY }, { name: 'Neo' }),
  t('w115685713 w300880290', { bal: 'columns', beat: [2, 4], guard: 'grey', slab: 'white', band: 0.24, share: 0.3, panel: 'black', mull: 'normal' }, { trim: COAL }),
  t('w96156270 w244113663', { bal: 'columns', beat: [2, 3], guard: 'clear', slab: 'wall', band: 0.4, share: 0.25, panel: 'wall' }, { glass: SEA }),
  t('w34316166 w34316167 w106664835 w106664838', { bal: 'corners', guard: 'tint', slab: 'wall', band: 0.4, share: 0.35, panel: 'wall' }, { wall: c(206, 196, 178), glass: GREEN }),
  t('w59432478', { bal: 'columns', beat: [1, 3], guard: 'clear', slab: 'wall', share: 0.3, panel: 'wall' }, { wall: CREAM, glass: SEA }),
  t('w237567126', { bal: 'columns', beat: [1, 3], guard: 'grey', slab: 'white', share: 0.4, lay: 'scatter', panel: 'trim' }, { trim: GREY, wall: WHITE }, { name: 'Fly Condos' }),
  t('w150352630', { mull: 'normal', gloss: 3, spandrel: 0.35 }, { style: 0, use: 0, balcony: 0, wall: c(206, 208, 206), glass: SKY, trim: c(180, 186, 188), floorH: 4.2, bayW: 1.5 }),
  // brown metal and glass offices, brick-coloured and dark blocks of flats
  t('w961465340', { mull: 'normal', gloss: 3, spandrel: 0.3, plant: 'top', fins: [0.2, 3] }, { glass: c(92, 114, 126) }, {
    parts: [
      { at: [-1258, 126, 16], over: 100, arch: 'condo_glass', look: { balcony: 0.55, wall: c(74, 70, 68), glass: SMOKE, trim: c(64, 62, 62), floorH: 3, bayW: 3 }, skin: { bal: 'columns', beat: [2, 4], guard: 'grey', slab: 'tone', tone: c(84, 78, 74), band: 0.4, share: 0.3, panel: 'black', mull: 'normal', gloss: 2 } },
    ],
  }),
  t('w1082772288', { bal: 'columns', beat: [2, 3], guard: 'clear', slab: 'tone', tone: c(150, 108, 84), band: 0.4, share: 0.35, panel: 'tone', mull: 'normal' }, { wall: c(150, 108, 84), glass: SMOKE, trim: COAL }, { name: 'FourFifty The Well' }),
  // ------------------------------------------------------------------------------------------------------ Offices of the core that wore a likely face until now, after street pictures of 2020 to 2026
  // Front Street: bands of brushed steel; mirrors over a granite foot; sea-green steps; white lines on blue; dark teal with white strips; brick
  t('w32742071', { win: [1, 2.25] }, { style: 2, wall: c(186, 190, 193), glass: c(60, 66, 72), trim: c(132, 138, 142) }),
  t('w32742066', { win: [0.8, 0.45] }, { style: 3, wall: c(196, 194, 190), glass: c(86, 108, 122), bayW: 6 }, { parts: [{ at: [-440, 100, 60], over: 22, look: { style: 0, wall: c(170, 180, 188), glass: c(100, 128, 150), trim: c(176, 186, 194), bayW: 1.5 }, skin: { mull: 'thin', gloss: 6, spandrel: 0.3 } }] }),
  t('w44076452', { mull: 'normal', gloss: 4, spandrel: 0.3, fins: [0.2, 4] }, { style: 0, wall: c(120, 146, 150), glass: c(84, 126, 134), trim: c(58, 84, 94), bayW: 1.5 }),
  t('w33406542', { mull: 'normal', gloss: 5, spandrel: 0.3 }, { style: 0, wall: c(214, 219, 222), glass: c(98, 122, 140), trim: c(214, 219, 222), bayW: 1.5 }),
  t('w238264282', { mull: 'thin', gloss: 4, spandrel: 0.2, fins: [0.12, 6] }, { glass: c(70, 92, 94), wall: c(200, 206, 206), trim: c(214, 218, 217) }),
  t('w61430316', { win: [0.72, 0.9] }, { style: 8, wall: c(148, 88, 66), glass: c(62, 70, 74), trim: c(60, 56, 52), bayW: 3.4 }),
  t('w43417404', { win: [0.74, 0.9] }, { style: 9, wall: c(188, 178, 156), glass: c(58, 64, 68), trim: c(78, 76, 70), bayW: 4.4 }),
  // ribbons and grids of granite, dark to pale
  t('w31727205', { win: [1, 0.75] }, { style: 4, wall: c(122, 126, 128), glass: c(84, 110, 134), trim: c(96, 100, 104) }),
  t('w96144516 w97870770', { win: [0.6, 0.9] }, { style: 4, wall: c(182, 180, 182), glass: c(74, 98, 108), trim: c(150, 152, 156), bayW: 2.6 }),
  t('w301310697', { win: [0.66, 0.75] }, { style: 4, wall: c(150, 118, 102), glass: c(66, 92, 100), trim: c(70, 62, 56), bayW: 3.2 }, { parts: [{ at: [341, -418, 60], over: 20, look: { style: 0, wall: c(150, 118, 102), glass: c(80, 116, 126), trim: c(150, 118, 102), bayW: 1.5 }, skin: { mull: 'thin', gloss: 5, spandrel: 0.25, fins: [0.3, 5] } }] }),
  t('w62058577', { win: [0.6, 0.9] }, { style: 4, wall: c(170, 152, 138), glass: c(76, 104, 112), trim: c(96, 88, 82), bayW: 2.9 }),
  t('w43417509', { win: [1, 0.75] }, { style: 4, wall: c(66, 72, 80), glass: c(50, 60, 72), trim: c(150, 156, 160) }),
  t('w162607309', { win: [0.46, 1.2] }, { style: 4, wall: c(134, 132, 132), glass: c(88, 110, 130), trim: c(92, 92, 94), bayW: 3 }),
  t('w61430414', { win: [0.72, 0.75] }, { style: 4, wall: c(84, 80, 80), glass: c(88, 108, 130), trim: c(56, 54, 56), bayW: 3 }),
  t('w61430317', { win: [0.86, 0.9] }, { style: 4, wall: c(84, 86, 86), glass: c(120, 128, 130), trim: c(60, 62, 62), bayW: 3 }),
  t('w137927025', { win: [0.66, 0.9] }, { style: 4, wall: c(92, 88, 88), glass: c(72, 92, 114), trim: c(56, 54, 54) }),
  t('w62058574', { win: [0.66, 0.3] }, { style: 4, wall: c(140, 122, 106), glass: c(52, 56, 60), trim: c(76, 66, 58), bayW: 1.9 }),
  t('w61759777', { win: [0.6, 1.05] }, { style: 4, wall: c(140, 154, 168), glass: c(66, 98, 146), trim: c(104, 118, 134) }),
  // pale stone and concrete
  t('w237018695', { win: [0.4, 0.9] }, { style: 3, wall: c(196, 191, 180), glass: c(92, 112, 122), trim: c(150, 156, 158), bayW: 2.8 }),
  t('w61429914', { win: [0.54, 0.15] }, { style: 3, wall: c(222, 222, 216), glass: c(58, 64, 70), trim: c(120, 124, 126), bayW: 1.6 }),
  t('w137927024', { win: [1, 1.2] }, { style: 3, wall: c(150, 136, 122), glass: c(100, 118, 128), trim: c(160, 158, 152) }),
  t('w62202665', { win: [0.86, 1.2] }, { style: 3, wall: c(216, 221, 224), glass: c(100, 128, 148), trim: c(150, 160, 166), bayW: 3 }),
  t('w34587723', { win: [0.6, 0.9] }, { style: 3, wall: c(196, 192, 182), glass: c(84, 110, 108), trim: c(96, 100, 98), bayW: 3 }),
  t('w62057487', { win: [1, 1.2] }, { style: 3, wall: c(206, 204, 196), glass: c(78, 90, 98), trim: c(130, 132, 130) }),
  t('w61698933', { win: [0.6, 0.75] }, { style: 3, wall: c(186, 176, 156), glass: c(74, 82, 86), trim: c(96, 90, 80), bayW: 3 }),
  t('w262740197', { win: [0.86, 1.05] }, { style: 3, wall: c(190, 180, 158), glass: c(76, 88, 94), trim: c(120, 114, 102), bayW: 3 }),
  t('w61760382', { win: [0.66, 1.05] }, { style: 6, wall: c(160, 154, 140), glass: c(60, 66, 70), trim: c(70, 68, 62), bayW: 2 }),
  t('w42967298', { win: [1, 1.5] }, { style: 6, wall: c(164, 156, 140), glass: c(80, 90, 94), trim: c(84, 80, 72), bayW: 2.8 }),
  t('w34121733', { win: [0.8, 1.2] }, { style: 6, wall: c(172, 163, 146), glass: c(72, 82, 86), trim: c(88, 84, 76) }),
  t('w61698929', { win: [0.93, 0.9] }, { style: 6, wall: c(182, 173, 154), glass: c(56, 62, 66), trim: c(64, 62, 58), bayW: 3.2 }),
  t('w61698930', { win: [1, 1.5] }, { style: 6, wall: c(164, 152, 130), glass: c(68, 74, 78), trim: c(80, 74, 64), bayW: 2.8 }),
  t('w27767649', { win: [0.46, 0.15] }, { style: 6, wall: c(204, 202, 195), glass: c(56, 62, 66), trim: c(110, 110, 106), bayW: 1.4 }),
  // steel and glass
  t('w61698945', { win: [0.93, 0.9] }, { style: 2, wall: c(146, 152, 156), glass: c(84, 108, 110), trim: c(110, 116, 120), bayW: 3 }),
  t('w62004065', { win: [1, 1.5] }, { style: 2, wall: c(142, 146, 148), glass: c(84, 96, 102), trim: c(110, 114, 116) }),
  t('w62058567', {}, { style: 9, wall: CREAM, glass: c(70, 80, 86), trim: c(96, 92, 84), bayW: 2.8 }, { parts: [{ at: [440, -237, 70], over: 20, look: { style: 0, wall: c(170, 178, 184), glass: c(92, 122, 146), trim: c(170, 178, 184), bayW: 1.5 }, skin: { mull: 'thin', gloss: 5, spandrel: 0.3 } }] }),
  t('w27767641', { mull: 'thin', gloss: 6, spandrel: 0.35 }, { style: 0, wall: c(150, 160, 168), glass: c(88, 116, 142), trim: c(150, 160, 168), bayW: 1.5 }),
  t('w47655545', { mull: 'normal', gloss: 5, spandrel: 0.4 }, { style: 0, wall: c(140, 146, 154), glass: c(84, 110, 140), trim: c(96, 110, 126), bayW: 1.5 }),
  t('w27767642', { mull: 'normal', gloss: 5, spandrel: 0.3 }, { style: 0, wall: c(96, 102, 110), glass: c(78, 106, 136), trim: COAL, bayW: 1.5 }),
  t('w61429976', { mull: 'normal', gloss: 4, spandrel: 0.35 }, { style: 0, wall: c(96, 78, 66), glass: c(92, 74, 62), trim: c(60, 50, 44), bayW: 1.5 }),
  t('w34587722', { mull: 'normal', gloss: 4, spandrel: 0.3, fins: [0.25, 3] }, { style: 0, wall: c(206, 212, 214), glass: c(116, 144, 160), trim: c(206, 212, 214), bayW: 1.5 }),
  t('w61430313', { mull: 'normal', gloss: 5, spandrel: 0.3 }, { style: 0, wall: c(110, 130, 138), glass: c(72, 104, 116), trim: c(52, 70, 78), bayW: 1.5 }),
  t('w122205423', { win: [0.72, 0.9] }, { style: 8, wall: c(146, 84, 62), glass: c(70, 80, 84), trim: c(50, 48, 46), bayW: 3.4 }, { parts: [{ at: [-945, -459, 60], over: 20, look: { style: 0, wall: c(176, 184, 190), glass: c(104, 130, 148), trim: c(176, 184, 190), bayW: 1.5 }, skin: { mull: 'normal', gloss: 4, spandrel: 0.3 } }] }),
  // hospitals and colleges: buff, orange and brown brick, concrete frames
  t('w915940057', { win: [0.86, 1.35] }, { style: 8, wall: c(190, 152, 112), glass: c(84, 104, 100), trim: c(62, 98, 86), bayW: 4 }),
  t('w31825723', { win: [0.6, 1.05] }, { style: 8, wall: c(192, 146, 102), glass: c(66, 74, 78), trim: c(92, 92, 90), bayW: 3.2 }),
  t('r12982068', { win: [0.86, 1.2] }, { style: 8, wall: c(140, 106, 88), glass: c(96, 108, 106), trim: c(84, 84, 80), bayW: 5 }),
  t('w43805321', { win: [0.86, 0.75] }, { style: 6, wall: c(168, 158, 144), glass: c(96, 114, 126), trim: c(120, 122, 122), bayW: 5 }),
  t('w43804629', { win: [0.72, 1.2] }, { style: 3, wall: c(192, 178, 158), glass: c(92, 118, 112), trim: c(110, 108, 100), bayW: 4 }),
  t('w752983891', { win: [1, 1.2] }, { style: 2, wall: c(92, 96, 102), glass: c(112, 136, 146), trim: c(120, 126, 132) }),
  t('w233181462', { win: [0.72, 1.2] }, { style: 8, wall: c(164, 92, 66), glass: c(100, 124, 134), trim: c(110, 114, 116), bayW: 4 }),
  t('w43808577', { win: [0.72, 0.9] }, { style: 8, wall: c(148, 84, 64), glass: c(78, 88, 92), trim: c(60, 58, 54), bayW: 4 }),
  t('w32773286', { win: [0.6, 0.9] }, { style: 4, wall: c(190, 170, 158), glass: c(66, 76, 84), trim: c(110, 100, 94), bayW: 2.8 }),
  // offices and hotels farther out
  t('w43804185', { win: [0.54, 1.05] }, { style: 8, wall: c(156, 104, 78), glass: c(74, 88, 100), trim: c(70, 66, 62), bayW: 3.6 }),
  t('w27778415', { mull: 'thin', gloss: 5, spandrel: 0.3 }, { style: 0, wall: c(150, 162, 176), glass: c(90, 118, 156), trim: c(150, 162, 176), bayW: 1.5 }),
  t('w32773288', { win: [0.6, 1.2] }, { style: 8, wall: c(132, 114, 98), glass: c(70, 78, 82), trim: c(168, 150, 124), bayW: 1.8 }),
  t('w495300892', { win: [0.86, 0.6] }, { style: 2, wall: c(62, 64, 68), glass: c(104, 124, 134), trim: c(48, 50, 52), bayW: 5 }),
  t('w943701267', { mull: 'normal', gloss: 5, spandrel: 0.2 }, { style: 0, wall: c(120, 128, 134), glass: c(96, 122, 136), trim: c(54, 58, 62), bayW: 1.5 }),
  t('w43804623', { win: [1, 1.65] }, { style: 6, wall: c(196, 182, 156), glass: c(74, 84, 90), trim: c(130, 124, 112) }),
  t('w58335971', { win: [0.8, 0.45] }, { style: 4, wall: c(176, 172, 164), glass: c(74, 104, 144), trim: c(120, 126, 134), bayW: 5 }),
  t('w804639015', { win: [0.86, 0.45] }, { style: 8, wall: c(138, 74, 58), glass: c(70, 80, 84), trim: c(46, 46, 46), bayW: 4.5 }, { parts: [{ at: [-1603, -226, 60], over: 34, look: { style: 0, wall: c(150, 160, 168), glass: c(98, 118, 132), trim: c(120, 130, 138), bayW: 1.5 }, skin: { mull: 'normal', gloss: 4, spandrel: 0.3 } }] }),
  t('w1104128150', { mull: 'normal', gloss: 5, spandrel: 0.25 }, { style: 0, wall: c(190, 198, 204), glass: c(110, 136, 154), trim: c(180, 190, 196), bayW: 1.5 }),
  t('w61429677', { win: [0.66, 0.9] }, { style: 4, wall: c(104, 110, 120), glass: c(104, 126, 138), trim: c(80, 86, 96), bayW: 3 }, { parts: [{ at: [-851, -196, 60], over: 24, look: { style: 3, wall: c(212, 212, 208), glass: c(104, 126, 138), trim: c(150, 156, 158), bayW: 3 }, skin: { win: [0.66, 0.9] } }] }),
  t('w32742026', { win: [0.8, 0.75] }, { style: 3, wall: c(206, 208, 204), glass: c(110, 144, 140), trim: c(168, 178, 176), bayW: 3 }),
  t('w367536575', { win: [0.66, 0.75] }, { style: 3, wall: c(206, 198, 182), glass: c(100, 128, 150), trim: c(150, 154, 154), bayW: 3 }),
  t('w137923158', { win: [0.6, 0.9] }, { style: 8, wall: c(140, 92, 78), glass: c(72, 86, 88), trim: c(60, 80, 76), bayW: 3.6 }, { parts: [{ at: [382, -119, 60], over: 24, look: { style: 0, wall: c(176, 178, 176), glass: c(92, 114, 130), trim: c(150, 154, 154), bayW: 1.5 }, skin: { mull: 'normal', gloss: 4, spandrel: 0.35 } }] }),
]);
