/**
 * Towers that stand at the end of 2026 but not, or only as a stump, in the City's 3-D model, and towers that are still going up.
 *
 * Outlines: the City's massing of 2025 (Open Data, "3D Massing") where it has the tower, otherwise the plate seen in the City's air photo of 2025, only looked at.
 * Heights: published ones, each checked against the shadow in Sentinel-2 pictures of August to November 2026 (ESA, 10 m), which tells the height to about 5 %.
 * Same table and same rules as FIXES in buildings-repair.ts. The bare floors on top of the unfinished ones are models: src/models/props/rising-plan.ts.
 */
import { FacadeStyle as F, type BuildingRec, type RGB } from '../../src/shared/city-types.ts';
import type { Skin } from '../../src/shared/skin.ts';
import { RISING } from '../../src/models/props/rising-plan.ts';
import type { Fix, Part } from './buildings-repair.ts';
import type { Look } from './buildings-style.ts';
import { downtown } from '../../src/shared/sheets.ts';

const c = (r: number, g: number, b: number): RGB => [r, g, b], WHITE = c(231, 232, 228), PALE = c(214, 217, 216), COAL = c(58, 61, 66), BRICK = c(140, 84, 65), CONCRETE = c(174, 170, 162);
const box = (x0: number, z0: number, x1: number, z1: number): number[] => [x0, z0, x0, z1, x1, z1, x1, z0];
const condo = (wall: RGB, glass: RGB, trim: RGB, balcony: number, more: Partial<Look> = {}): Look => ({ style: F.GlassCondo, wall, glass, trim, floorH: 2.95, groundH: 5, bayW: 3.1, balcony, use: 1, ...more });
const precast = (wall: RGB, glass: RGB, trim: RGB, more: Partial<Look> = {}): Look => ({ style: F.StoneGrid, wall, glass, trim, floorH: 3, groundH: 4.8, bayW: 2.8, balcony: 0, use: 1, ...more });
const podium = (wall: RGB, glass: RGB, trim: RGB, more: Partial<Look> = {}): Look => ({ style: F.ModernPodium, wall, glass, trim, floorH: 4.1, groundH: 5, bayW: 3.4, balcony: 0, use: 3, ...more });
const plant = (wall: RGB): Partial<Look> => ({ style: F.Mechanical, wall, glass: c(70, 74, 78), trim: wall, floorH: 3.6, groundH: 3.6, bayW: 2.4, balcony: 0, use: 5 });

/** Storeys whose glass is still missing: bands of raw concrete, dark between them. No shops, no lobby. */
const raw = (floorH = 3.15): Partial<Look> => ({ style: F.ConcreteSlab, wall: CONCRETE, glass: c(34, 36, 38), trim: c(120, 118, 112), floorH, groundH: 3.2, bayW: 6.2, balcony: 0, use: 5 }), BARE: Skin = { bal: 'none', slab: 'raw', win: [0.9, 0.35] };
/** Nobody lets a shop there, and the way in is a gate in the boards. */
export const unfinished = (b: BuildingRec): boolean => b.use === 5 && b.skin?.slab === 'raw' && b.skin.win?.[1] === BARE.win![1];
const shafts: Partial<Look> = { style: F.Blank, wall: c(168, 165, 158), glass: c(60, 62, 64), trim: c(150, 148, 142), floorH: 3.4, groundH: 3.4, bayW: 6, balcony: 0, use: 5 };
/** In another part of the city there are none of them: then the table below is made for nothing and dropped. */
const NONE = { ring: [], core: [0, 0, 0, 0], y: 0, floorH: 3 } as unknown as (typeof RISING)[number], site = (id: string) => RISING.find((r) => r.id === id) ?? NONE;
/** What carries the bare floors: storeys without glass from `from` up, and the shafts that go on through them. */
const above = (id: string, name: string, from: number, ring?: number[]): Part[] => { const r = site(id); return [{ name, ring: ring ?? r.ring, y0: from, y1: r.y, look: raw(r.floorH), skin: BARE, tier: 2 }, { name, ring: box(...r.core), y0: r.y, y1: r.coreTop, look: shafts, tier: 2 }]; };

/** Heights that these towers have in the City's massing, where they are finished: this is how their blocks are told apart. */
const TOP = { concord: [163.51, 222.97, 269.08], forma: [258.53, 266.55], queen: [112.05, 186.55], church: [172.6, 177.6] } as const;
const SKY = condo(c(180, 186, 190), c(96, 122, 142), c(150, 156, 160), 0.4), SKYSKIN: Skin = { bal: 'bands', sides: 'N', guard: 'clear', slab: 'white', band: 0.4, share: 0.15, lay: 'columns', panel: 'tone', tone: c(168, 174, 178), mull: 'thin', gloss: 5, deep: 1.5 };
const OLD: Partial<Look> = { style: F.BrickVictorian, wall: c(138, 80, 63), glass: c(56, 62, 66), trim: c(196, 184, 160), floorH: 3.7, groundH: 3.2, bayW: 2.2, balcony: 0, use: 5 };

export const SKYLINE: Fix[] = downtown([
  // ------------------------------------------------------------------------------------------------ finished, or closed up to the top
  // 164.6 m, 49 storeys, topped off in August 2025: a grid of white precast, terracotta panels round the top, brick at the foot (bdp.com, skyscrapercenter.com 47151); shadow 155 to 158 m
  { osm: 'w61428504', at: [-970, -190], parts: [{ name: '400 King West', y0: 0, y1: 23.4, look: podium(BRICK, c(84, 92, 96), c(56, 58, 62), { style: F.BrickWarehouse, bayW: 4.2 }) },
    { name: '400 King West', ring: box(-1000, -196.5, -953, -172.5), y0: 23.4, y1: 153.4, look: precast(c(233, 233, 229), c(92, 108, 118), c(206, 208, 206)), skin: { win: [0.72, 0.6] } },
    { name: '400 King West', ring: box(-996, -193.5, -957, -175.5), y0: 153.4, y1: 164.6, look: precast(c(170, 100, 70), c(70, 60, 54), c(150, 86, 60), { floorH: 5.6, bayW: 1.5, use: 5 }), skin: { win: [0.5, 0.3] } }] },
  // 154.5 m, 49 storeys (skyscrapercenter.com 47153): black and white outside, on a base of beige brick that is there already
  { osm: 'w170490468', at: [-795, -135], parts: [{ y0: 0, y1: 14.86 }, { name: 'Maverick', ring: [-791.29, -145.57, -810.7, -145.56, -810.77, -120.17, -791.36, -120.16], y0: 10.84, y1: 150, look: condo(WHITE, c(78, 88, 96), COAL, 0.45), skin: { bal: 'columns', beat: [2, 4], guard: 'clear', slab: 'white', band: 0.24, share: 0.3, panel: 'black', mull: 'normal', gloss: 2 } },
    { name: 'Maverick', ring: box(-807.5, -142.5, -794.5, -123.5), y0: 150, y1: 154.5, look: plant(c(88, 92, 96)), tier: 2 }] },
  // 155.5 m, 47 storeys, finished in 2024 (urbantoronto.ca, 55 Mercer): the podium steps down to the east, with a sports court on its roof
  { osm: 'w434921922', at: [-880, -65], parts: [{ name: '55 Mercer', y0: 0, y1: 25.3, look: podium(PALE, c(92, 104, 112), COAL) },
    { name: '55 Mercer', ring: [-847.75, -75.87, -883.57, -75.87, -883.57, -53.2, -847.75, -53.2], y0: 17.4, y1: 147.3, look: condo(PALE, c(98, 116, 126), c(120, 126, 130), 0.5), skin: { bal: 'bands', guard: 'clear', slab: 'white', band: 0.24, share: 0.2, panel: 'trim', mull: 'thin', gloss: 3 } },
    { name: '55 Mercer', ring: [-850.98, -72.6, -880.23, -72.59, -880.23, -55.66, -850.97, -55.65], y0: 147.3, y1: 155.5, look: condo(PALE, c(98, 116, 126), PALE, 0, { floorH: 4.1 }), skin: { bal: 'none', mull: 'thin', gloss: 3 } }] },
  { osm: 'w62255453', at: [-850, -65], parts: [{ name: '55 Mercer', y0: 0, y1: 17.4, look: podium(PALE, c(92, 104, 112), COAL) }] },
  // 136.4 m, 40 storeys, glass above two old fronts (skyscrapercenter.com 47323), at its full height since early 2026; shadow 125 to 136 m
  { osm: 'w1531245402', at: [961, -370], parts: [{ name: 'Celeste', ring: [977.3, -391.4, 949.96, -391.05, 950.24, -375.74, 925.7, -375.34, 925.8, -366.2, 977.7, -367.05], y0: 0, y1: 15.6, look: podium(c(150, 92, 72), c(88, 98, 104), c(60, 62, 66), { style: F.BrickWarehouse, bayW: 3.8 }) },
    { name: 'Celeste', ring: box(930, -387.5, 974, -367.5), y0: 15.6, y1: 130.4, look: condo(c(206, 211, 213), c(100, 124, 138), c(176, 182, 186), 0.45), skin: { bal: 'chequer', beat: [2, 5, 2], guard: 'clear', slab: 'white', band: 0.16, share: 0.1, mull: 'thin', gloss: 4 } },
    { name: 'Celeste', ring: box(937, -384, 967, -371), y0: 130.4, y1: 136.4, look: plant(c(150, 156, 160)), tier: 2 }] },
  // 130 m, 39 storeys, upright fins of brick (urbantoronto.ca, Whitfield), crane gone in August 2025; shadow 120 to 125 m
  { osm: 'r19740410', at: [1140, -100], parts: [{ name: 'The Whitfield', ring: [1176.2, -104.2, 1132.5, -103.45, 1132.7, -66.9, 1176.9, -66.4], y0: 0, y1: 21.2, look: podium(c(146, 94, 74), c(88, 96, 100), c(66, 64, 62), { style: F.BrickWarehouse, bayW: 3.6, use: 1 }) },
    { name: 'The Whitfield', ring: [1140, -98, 1137, -95, 1137, -75, 1140, -72, 1171, -72, 1174, -75, 1174, -95, 1171, -98], y0: 21.2, y1: 124.6, look: precast(c(150, 98, 78), c(86, 98, 106), c(196, 186, 172), { bayW: 2.2, balcony: 0.25 }), skin: { bal: 'corners', guard: 'pickets', win: [0.62, 0.4] } },
    { name: 'The Whitfield', ring: box(1144, -92, 1167, -78), y0: 124.6, y1: 130, look: plant(c(120, 112, 104)), tier: 2 }] },
  { osm: 'r19740410', at: [1142, -88], hide: [1156, -85] }, { osm: 'r19740410', at: [1146, -70], hide: [1160, -85] },
  // 106.2 m, 34 storeys (urbantoronto.ca, Queen Central): steps down to Queen Street behind the house of Richard Bigley, which stays
  { osm: 'w302114751', at: [757, -560], parts: [{ name: 'Queen Central', y0: 0, y1: 18.95 },
    { name: 'Queen Central', ring: [739.39, -554.99, 739.47, -573.29, 774.12, -573.14, 774.07, -561.32, 762.84, -558.18, 751.28, -556.61], y0: 18.95, y1: 106.2, look: condo(PALE, c(94, 110, 120), COAL, 0.4), skin: { bal: 'columns', beat: [2, 4], guard: 'grey', slab: 'white', band: 0.24, share: 0.3, panel: 'black', mull: 'normal' } },
    { name: 'Queen Central', ring: [739.38, -550.72, 739.39, -554.99, 751.28, -556.61, 762.84, -558.18, 774.07, -561.32, 774.05, -555.32], y0: 18.95, y1: 91, look: condo(PALE, c(94, 110, 120), COAL, 0.5), skin: { bal: 'columns', beat: [2, 4], guard: 'grey', slab: 'white', band: 0.24, share: 0.3, panel: 'black', mull: 'normal' } },
    { name: 'Queen Central', ring: [739.37, -547.85, 739.38, -550.72, 774.05, -555.32, 774.02, -547.71], y0: 18.95, y1: 68, look: condo(PALE, c(94, 110, 120), COAL, 0.5), skin: { bal: 'columns', beat: [2, 4], guard: 'grey', slab: 'white', band: 0.24, share: 0.3, panel: 'black', mull: 'normal' } }] },
  // 67.8 m in the City's massing of 2025, 55 m in the shadow; its name is on the map (w1465731045)
  { osm: 'w25095657', at: [-548, -1290], parts: [{ name: 'The Bread Company', y0: 0, y1: 25.6, look: podium(BRICK, c(84, 92, 96), c(64, 62, 60), { style: F.BrickWarehouse, bayW: 3.8, use: 1 }) },
    { name: 'The Bread Company', ring: [-539.7, -1307.2, -560.6, -1307.1, -560.6, -1270.5, -539.65, -1270.4], y0: 25.6, y1: 61.8, look: condo(c(196, 190, 180), c(96, 110, 118), c(92, 92, 94), 0.4), skin: { bal: 'columns', beat: [1, 3], guard: 'clear', slab: 'wall', share: 0.3, panel: 'wall' } },
    { name: 'The Bread Company', ring: [-541, -1305.5, -557.7, -1305.5, -557.6, -1274, -541, -1274], y0: 61.8, y1: 67.8, look: condo(c(196, 190, 180), c(96, 110, 118), c(92, 92, 94), 0), skin: { bal: 'none' } }] },
  // no tower: the wall of 89 m along the north side of the lot is a covered walk, 7 m high in the City's massing of 2025
  { osm: 'w244113663', at: [-964.5, 335], parts: [{ y0: 0, y1: 4.2, look: { style: F.ModernPodium, wall: c(188, 186, 180), glass: c(110, 122, 128), trim: c(92, 94, 96), floorH: 4, groundH: 3.6, bayW: 3.2, balcony: 0, use: 5 } }] },

  // ------------------------------------------------------------------------------------------------ still going up: glass to some way below the top, then raw storeys, then bare floors
  { osm: 'w115433906', at: [335, -1240], top: TOP.concord[0], parts: [{ name: 'Concord Sky', y0: 0, y1: 127.45, look: SKY, skin: SKYSKIN }, ...above('concord', 'Concord Sky', 127.45)] },
  { osm: 'w115433906', at: [335, -1240], top: TOP.concord[1], hide: [334, -1236] }, { osm: 'w115433906', at: [335, -1240], top: TOP.concord[2], hide: [334, -1230] }, { osm: '', at: [312, -1242], hide: [334, -1224] },
  { osm: 'w115433906', at: [344.5, -1273], parts: [{ name: 'Concord Sky', y0: 0, y1: 115.99, look: SKY, skin: SKYSKIN }] }, { osm: 'w115433906', at: [342, -1289], parts: [{ name: 'Concord Sky', y0: 0, y1: 60.82, look: raw(), skin: BARE }] },
  { osm: 'w115433906', at: [350, -1240], parts: [{ name: 'Concord Sky', y0: 0, y1: 41.57, look: raw(3.6), skin: BARE }] }, { osm: 'w115433906', at: [330, -1214], parts: [{ name: 'Concord Sky', y0: 0, y1: 35.57, look: raw(3.6), skin: BARE }] },
  { osm: 'w115433906', at: [318, -1247], parts: [{ name: 'Concord Sky', y0: 0, y1: 17.26, look: raw(4.2), skin: BARE }] }, { osm: 'w115433906', at: [318, -1215], parts: [{ name: 'Concord Sky', y0: 0, y1: 17.26, look: raw(4.2), skin: BARE }] },
  // the old brick fronts at the corner of Yonge and Gerrard were kept
  { osm: 'w115433906', at: [316, -1290], parts: [{ y0: 0, y1: 12.53, look: OLD }] }, { osm: 'w115433906', at: [318, -1262.5], parts: [{ y0: 0, y1: 7.03, look: OLD }] }, { osm: 'w115433906', at: [318, -1225], parts: [{ y0: 0, y1: 12.53, look: OLD }] },
  { osm: 'w61429978', at: [-528, -190], top: TOP.forma[0], parts: [{ name: 'Forma', y0: 25.7, y1: 107.4, look: { style: F.GlassCurtain, wall: c(196, 200, 202), glass: c(110, 128, 140), trim: c(206, 210, 212), floorH: 3.4, groundH: 3.4, bayW: 1.5, balcony: 0, use: 1 }, skin: { bal: 'none', mull: 'thin', gloss: 3, spandrel: 0.35, fins: [0.24, 3], crown: 'none' } }, ...above('forma', 'Forma', 107.4)] },
  { osm: 'w61429978', at: [-528, -190], top: TOP.forma[1], hide: [-528, -190] },
  // behind the kept fronts of 481 University Avenue, whose upper storeys the model still shows
  { osm: 'w1539795389', at: [-258, -1010], top: 38.81, parts: [{ name: 'United BLDG', ring: site('united').ring, y0: 17.11, y1: 139.5, look: condo(c(116, 88, 66), c(92, 100, 104), c(92, 70, 52), 0.35), skin: { bal: 'columns', beat: [1, 3], guard: 'grey', slab: 'tone', tone: c(116, 88, 66), band: 0.4, share: 0.35, panel: 'tone', mull: 'normal', gloss: 3 } }] },
  { osm: 'w1539795389', at: [-272, -1030], top: 42.51, parts: above('united', 'United BLDG', 139.5) },
  // not on the map and without a number of their own
  { osm: '', at: [625, -560], top: TOP.queen[0], parts: [{ name: 'Queen Church', ring: site('queen').ring, y0: 0, y1: 14.4, look: raw(3.73), skin: BARE, tier: 2 }, above('queen', 'Queen Church', 0)[1]!] },
  { osm: '', at: [625, -560], top: TOP.queen[1], hide: [618, -571] }, { osm: '', at: [625, -573], hide: [640, -571] }, { osm: '', at: [635, -547], hide: [618, -551] }, { osm: '', at: [618, -547], hide: [640, -551] },
  // the tower rises where the south end of the engineering building was
  { osm: 'w23447525', at: [630, -950], top: TOP.church[0], parts: [{ name: '241 Church', ring: site('church').ring, y0: 0, y1: 21.6, look: raw(3.68), skin: BARE, tier: 2 }, above('church', '241 Church', 0)[1]!] },
  { osm: 'w23447525', at: [630, -950], top: TOP.church[1], hide: [620, -962] }, { osm: 'w23447525', at: [615.5, -950], hide: [640, -962] }, { osm: 'w23447525', at: [644, -950], hide: [620, -938] }, { osm: 'w23447525', at: [620, -933.5], hide: [640, -938] }, { osm: 'w23447525', at: [630, -969], hide: [630, -965] },
]);
