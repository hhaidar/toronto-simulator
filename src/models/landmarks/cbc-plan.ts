/**
 * Canadian Broadcasting Centre, 250 Front Street West: outlines, heights and materials that its files share, all in world metres. Everything sits on one
 * module of 30 feet: piers in plan, two storeys in height. Measured from photographs of all sides (five cameras worked back to a few
 * centimetres of the street map), the outline on the ground is OpenStreetMap's.
 */
import { defineMaterial, Emit } from '../../core/materials.ts';
import { FacadeStyle, PANES, rec, type BuildingRec } from './facade.ts';

export const C = {
  /** Precast panels. */ con: defineMaterial('lm.cbc.concrete', { color: [0.79, 0.765, 0.715], rough: 0.8, tex: 'concrete_wall', texSize: 7 }), joint: defineMaterial('lm.cbc.joint', { color: [0.5, 0.48, 0.45], rough: 0.9 }), soffit: defineMaterial('lm.cbc.soffit', { color: [0.83, 0.82, 0.79], rough: 0.8 }),
  /** Weathered bars of the windows. */ cross: defineMaterial('lm.cbc.cross', { color: [0.6, 0.2, 0.165], rough: 0.68 }), /** Red of the studio, of canopies and panels. */ red: defineMaterial('lm.cbc.red', { color: [0.8, 0.075, 0.085], rough: 0.64 }), redDark: defineMaterial('lm.cbc.red.dark', { color: [0.5, 0.05, 0.06], rough: 0.7 }),
  frame: defineMaterial('lm.cbc.frame', { color: [0.3, 0.315, 0.33], rough: 0.62, metal: 0.2 }), black: defineMaterial('lm.cbc.black', { color: [0.06, 0.065, 0.075], rough: 0.64, noSnow: true }),
  /** Ribbed white metal of the attic. */ rib: defineMaterial('lm.cbc.rib', { color: [0.86, 0.865, 0.85], rough: 0.66, tex: 'metal_corrugated' }), /** Lift tower on John Street. */ silver: defineMaterial('lm.cbc.silver', { color: [0.66, 0.675, 0.69], rough: 0.63, metal: 0.35 }), grey: defineMaterial('lm.cbc.grey', { color: [0.6, 0.61, 0.62], rough: 0.7 }),
  green: defineMaterial('lm.cbc.green', { color: [0.19, 0.62, 0.29], rough: 0.64 }), gravel: defineMaterial('lm.cbc.gravel', { color: [0.56, 0.53, 0.48], rough: 0.95, tex: 'roof_gravel' }), white: defineMaterial('lm.cbc.white', { color: [0.88, 0.885, 0.88], rough: 0.64 }), dish: defineMaterial('lm.cbc.dish', { color: [0.9, 0.9, 0.89], rough: 0.7, noSnow: true }),
  /** Glass of the boxes: studios stand behind it, no windows. */ night: defineMaterial('lm.cbc.night', { color: [0.062, 0.058, 0.054], rough: 0.03, glass: true, noSnow: true }), /** Shoulders of the roof, seams of its skin. */ seam: defineMaterial('lm.cbc.seam', { color: [0.33, 0.315, 0.285], rough: 0.9 }),
  /** Glass of the drum: the same by day, a third of its rooms lit after dark. */ drum: defineMaterial('lm.cbc.drum', { color: [0.13, 0.13, 0.135], rough: 0.03, glass: true, noSnow: true }), lit: defineMaterial('lm.cbc.drum.lit', { color: [0.13, 0.13, 0.135], rough: 0.03, glass: true, noSnow: true, emissive: [1, 0.86, 0.64], emit: 0.42, channel: Emit.Interior }), dim: defineMaterial('lm.cbc.drum.dim', { color: [0.13, 0.13, 0.135], rough: 0.03, glass: true, noSnow: true, emissive: [1, 0.8, 0.56], emit: 0.16, channel: Emit.Interior }),
  blue: defineMaterial('lm.cbc.blue', { color: [0.15, 0.255, 0.47], rough: 0.63 }), gold: defineMaterial('lm.cbc.gold', { color: [0.8, 0.68, 0.42], rough: 0.64 }), pave: defineMaterial('lm.cbc.pave', { color: [0.55, 0.52, 0.49], rough: 0.88, tex: 'pavers_granite', noSnow: true }), steel: defineMaterial('lm.cbc.steel', { color: [0.6, 0.61, 0.62], rough: 0.34, metal: 1 }), tile: defineMaterial('lm.cbc.tile', { color: [0.87, 0.865, 0.84], rough: 0.63, noSnow: true }), rail: defineMaterial('lm.cbc.rail', { color: [0.8, 0.075, 0.085], rough: 0.64, noSnow: true }),
  /** Terrazzo and the screen of the atrium. */ sky: defineMaterial('lm.cbc.sky', { color: [0.38, 0.52, 0.6], rough: 0.63, noSnow: true }), clay: defineMaterial('lm.cbc.clay', { color: [0.62, 0.45, 0.38], rough: 0.63, noSnow: true }), screen: defineMaterial('lm.cbc.screen', { color: [0.03, 0.05, 0.1], rough: 0.64, emissive: [0.14, 0.38, 0.95], emit: 1.4, channel: Emit.Always, noSnow: true }),
  bronze: defineMaterial('lm.cbc.bronze', { color: [0.3, 0.235, 0.15], rough: 0.5, metal: 0.3 }), board: defineMaterial('lm.cbc.board', { color: [0.33, 0.17, 0.12], rough: 0.7, noSnow: true }), slat: defineMaterial('lm.cbc.slat', { color: [0.27, 0.32, 0.29], rough: 0.7 }),
  /** Emblem and letters that shine after dark. */ gem: defineMaterial('lm.cbc.gem', { color: [0.93, 0.93, 0.91], rough: 0.5, emissive: [1, 0.97, 0.92], emit: 2, channel: Emit.Night, noSnow: true }), gemRed: defineMaterial('lm.cbc.gem.red', { color: [0.82, 0.06, 0.08], rough: 0.5, emissive: [1, 0.08, 0.08], emit: 1.8, channel: Emit.Night, noSnow: true }), glow: defineMaterial('lm.cbc.glow', { color: [0.92, 0.9, 0.85], rough: 0.4, emissive: [1, 0.86, 0.66], emit: 6, channel: Emit.Night, noSnow: true }),
};

/** Module; half a pier; how far panes stand behind the concrete. */
export const P = 9.144, HP = 0.687, DEEP = 0.36;
/** Outer faces of the concrete frame. */
export const F = { w: -675.9, e: -564.9, n: 6.2, s: 126.7 } as const;
/** Middle of the pier k: from the south-east corner to the west and to the north. */
export const X = (k: number): number => F.e - HP - P * k, Z = (k: number): number => F.s - HP - P * k;
/** Heights: underside over the pavement, floor behind the first windows, top of the parapet, terrace behind it, main roof, attic on John and Wellington Street; the four rows of openings, two storeys each. */
export const H = { soffit: 6.15, floor: 6.8, top: 45.2, terrace: 44.3, roof: 50.2, attic: 52.4 } as const, ROWS = [[7.46, 15.22], [16.61, 24.36], [25.75, 33.51], [34.9, 42.65]] as const, STOREY = P / 2;
/** The glass drum over the entrance. */
export const DRUM = { x: -584.35, z: 116.15, r: 12.55, y0: 12.07, y1: 53.15 } as const;
/** The two boxes of black glass, twelve degrees off the grid. */
export const BLACK_SW = [-664.78, 98.19, -657.86, 129.45, -618.61, 120.48, -625.56, 89.33], BLACK_NE = [-618.48, 10.47, -612.73, 41.98, -573, 34.06, -578.77, 2.71];
/** Studio in red metal, lift tower in green tiles. */
export const CUBE = { x0: -650.9, z0: 40.5, x1: -615.1, z1: 82, y1: 71.25 } as const, CORE = [-613.6, 54.9, -615.1, 57.1, -615.1, 66.3, -609.9, 69.1, -604.3, 60.9];
/** The atrium. */
export const WELL = [-612.2, 58, -612.2, 81, -583.6, 80.6, -583.6, 51, -607.4, 51];
/** Green glass in front of the frame on Simcoe Park, dying out towards the north; leaning glass on John Street: foot and head. */
export const PARK = [-566.5, 24.83, -566.5, 60.01, -563.01, 60.01, -564.78, 24.83], LEAN = { z0: 82.5, z1: 119.2, foot: -678.05, head: -675, y0: 4.4, y1: 51 } as const;
/** Wedge of mirror glass on Wellington Street: it begins 1.6 m in front of the frame and has run into it seventeen metres on. Lowest bar, first floor line, height of a floor, number of panes. */
export const SPUR = { ring: [-648.57, 6.18, -665.48, 4.62, -665.48, 6.3, -648.57, 6.3], y0: 6.77, y1: 8.09, floorH: P / 2, floors: 8, top: 45.17, panes: 13, lights: [0, 0.4] } as const;
/** Walls at pavement level, all round. */
export const GROUND = [
  -673.2, 123.9, -659.09, 123.9, -657.86, 129.45, -619.6, 120.71, -619.5, 122.4, -612.4, 122.4, -611.9, 120.4, -593.6, 120.4, -593.6, 118, -575.4, 118, -575.4, 122.1, -569.5, 122.1,
  -569.5, 102.2, -570.4, 102, -570.4, 90, -569.5, 89.8, -569.5, 61.3, -565.3, 61.3, -565.2, 60.01, -563.01, 60.01, -564.78, 24.83, -565.7, 24.8, -565.7, 7, -675.3, 7, -675.3, 45.2, -674.2, 45.4, -674.2, 60.1, -675.3, 60.3, -675.5, 82.5, -675.5, 101.8, -673.2, 101.8,
];
/** Fenced terrace of the sports bar on John Street: x of its long side. */
export const TERRACE = { x: -677.5, ring: [-677.56, 103.97, -677.56, 116.03, -673.2, 116.03, -673.2, 103.97] } as const;
/** Free-standing piers of the arcades: middle on the plan. */
export const PIERS: readonly [number, number][] = [...[12, 11, 8, 7, 6, 5, 4, 3, 1, 0].map((k): [number, number] => [X(k), Z(0)]), ...[1, 2, 2.5, 3.5, 4, 5, 6, 7].map((k): [number, number] => [X(0), Z(k)]), [X(12), Z(1)]];
/** The steel column under the drum; two blue slabs with the name. */
export const COLUMN = { x: -583.8, z: 127.4, r: 0.95 } as const, SLABS = [[-591.5, 130.85, -588.6, 131.25], [-587.75, 131.6, -586.35, 129.05]] as const;

const dark = (ring: number[], y0: number, y1: number, seed: number, o: Partial<BuildingRec> = {}): BuildingRec => rec(ring, y0, y1, FacadeStyle.GlassCurtain, { name: 'Canadian Broadcasting Centre', wall: [70, 74, 78], glass: [46, 44, 42], trim: [62, 66, 70], floorH: STOREY, bayW: 3.4, use: 0, tier: 1, seed, skin: { ...PANES, gloss: 0 }, bare: true, ...o });
const { w, e, n, s } = F, q = DEEP + 0.01, gap = [X(3) + 0.4, X(1) - 0.4] as const, notch = [e - q, 102.4, -566.4, 102.3, -570.02, 97.06, -566.4, 94.8, e - q, 94.7];
/** Wellington Street from east to west: behind the black box nothing, then five bays; in the fourth of them the two lowest openings go through the wall. */
const behindBox = [e - q, n + q, -580, n + q, -580, 12.5, X(4) + 0.4, 12.5, X(4) + 0.4, n + q], north = [...behindBox, w + q, n + q], loggia = [...behindBox, X(5) - 0.4, n + q, X(5) - 0.4, n + HP * 2 + 0.02, X(6) + 0.4, n + HP * 2 + 0.02, X(6) + 0.4, n + q, w + q, n + q];
/** Glass behind the frame, in one piece from Front to Wellington Street, open in the middle for the atrium; the lowest two storeys stand back from Front Street. */
const front = [w + q, s - q, -652, s - q, -652, 108, X(7) + 0.3, 108, X(7) + 0.3, s - q, gap[0], s - q, gap[0], 121, gap[1], 121, gap[1], s - q, e - q, s - q, ...notch], upper = [...front, ...north], middle = [...front, ...loggia], lower = [w + q, s - q, -652, s - q, -652, 108, X(7) + 0.3, 108, X(7) + 0.3, 121.4, X(5) - 0.3, 121.4, X(5) - 0.3, s - q, gap[0], s - q, gap[0], 100, gap[1], 100, gap[1], s - q, ...front.slice(18), ...loggia];
/** Ground floor round the atrium, the hall between it and the doors, the part of that which is twelve metres high. */
export const WIDE = [-614.8, 57, -614.8, 83.6, -581, 83.2, -581, 48.4, -608.5, 48.4], hole = (r: number[]): number[] => { const o: number[] = []; for (let i = r.length - 2; i >= 0; i -= 2) o.push(r[i]!, r[i + 1]!); return o; };
export const HALL = [-590.6, 118, -575.3, 118, -575.3, 102.05, -570.4, 102.05, -570.4, 89.9, -581, 83.2, -604.5, 83.55], LOBBY = [X(3) + HP, 118, X(1) - HP, 118, X(1) - HP, 100, X(3) + HP, 100];
/** The atrium as a hole in floors and roofs, and as the walls behind its galleries. */
export const NOTCH = [-566.45, 102.3, -566.45, 94.8, -570.02, 97.06], OPEN = hole(WELL), BEHIND = hole(WIDE);
/** Curtain walls of offices: a band before every floor slab, two square lights over it. */
export const LIGHTS = [0, 0.35, 0.675] as const;
const box = { glass: [50, 50, 52], bayW: 1.53, skin: { ...PANES, gloss: 3, spandrel: 0.35 } } satisfies Partial<BuildingRec>;
export const BODIES = (): BuildingRec[] => [
  dark(lower, H.floor, H.floor + P, 11, { holes: [BEHIND] }), dark(middle, H.floor + P, H.floor + P * 2, 12, { holes: [BEHIND] }), dark(upper, H.floor + P * 2, H.floor + P * 4, 13, { holes: [BEHIND] }),
  dark(PARK, 0.2, 34.3, 16, { ...box, glass: [44, 52, 50], floorH: 4.26 }),
  dark([...SPUR.ring], SPUR.y1, SPUR.y1 + SPUR.floorH * SPUR.floors, 18, { ...box, glass: [46, 50, 54], floorH: SPUR.floorH, bayW: 16.98 / SPUR.panes, skin: { ...PANES, gloss: 3, spandrel: 0.4 } }),
  dark([LEAN.foot, LEAN.z0, LEAN.foot, LEAN.z1, -675.2, LEAN.z1, -675.2, LEAN.z0], LEAN.y0, LEAN.y1, 17, { ...box, glass: [44, 47, 48], floorH: 4.66, crest: [LEAN.head, LEAN.y1, LEAN.z0, LEAN.head, LEAN.y1, LEAN.z1, LEAN.head + 0.3, LEAN.y1, LEAN.z1, LEAN.head + 0.3, LEAN.y1, LEAN.z0] }),
];
