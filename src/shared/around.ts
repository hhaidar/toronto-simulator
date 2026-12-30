/**
 * What lies around the modelled rectangle, sheet by sheet: how far out each layer reaches, in metres of the sheet. tools/data/harbour.ts, town.ts and ways.ts bake
 * the layers, src/render/water draws them. Both read the numbers here, or a picture would lie beside the land it belongs to.
 */
import { WAYS_END, WORLD } from './geo-ref.ts';
import { DOWNTOWN, EAST, SHEET, SHEETS, type SheetId } from './sheets.ts';

/** A map: corner, metres per texel, texels. */
export type Field = readonly [x0: number, z0: number, cell: number, w: number, h: number];
export type Frame = readonly [x0: number, z0: number, x1: number, z1: number];
export interface Around {
  /** Land cover, and the same in detail for open land that people look at from close by: downtown the islands, in Mimico the headland south of the sheet. */ wide: Field; fine: Field;
  /** Plan of the town: every street, house and garden. */ plan: Field;
  /** Corner that the places of the houses are measured from and steps per metre, 16 bits each way; then the same for what stands outside the plan. */ boxes: readonly [number, number, number, number, number, number];
  /** Out to here large buildings only, and how far away they are still drawn. */ far: Frame; reach: number;
  /** Where the city's survey of its buildings has ended: houses there come from the map. */ bare: Frame | null;
  /** Trees that stand one by one; south of `strand` only water lies in front of them, so they are drawn from twice as far. */ trees: Frame; strand: number;
  /** Where the shoreline is that of streets.json; everywhere else it comes from the map. Only a sheet that stands at the lake itself has one. */ own: Frame | null;
  /** Distance to the water and how open it is, in detail along the shore of the sheet and more coarsely for the rest of the lake. */ shore: Field; lake: Field;
  /** How high the city stands, seen from the water: patches of a square; south of `quays` nothing of it is left. */ skyline: Field; quays: number;
}

/** A map of nothing, far away from everything. */
const NONE: Field = [90000, 90000, 2, 4, 4];

export const AROUNDS: Record<Exclude<SheetId, 'east'>, Around> = {
  downtown: {
    wide: [-7200, -7200, 8, 1800, 1552], fine: [-2600, 1040, 2, 2300, 1360], plan: [-4480, -4480, 2.5, 3456, 2560], boxes: [-4600, -4600, 7, -7000, -7000, 4.5], far: [-6540, -6540, 6540, 2600], reach: 7600, bare: null,
    trees: [-5200, -3600, 5600, 4600], strand: 1000, own: [-7000, -1400, 7000, 9000], shore: [-3940, 520, 2.5, 2048, 256], lake: [-3400, 400, 12.5, 512, 288], skyline: [-3960, 560, 25, 207, 40], quays: 960,
  },
  /** Downtown's, and as much beyond the railway behind Dupont Street as downtown has beyond College Street. */
  city: {
    wide: [-7200, -7200, 8, 1800, 1552], fine: [-2600, 1040, 2, 2300, 1360], plan: [-4480, -6080, 2.5, 3456, 3200], boxes: [-4600, -6200, 7, -7000, -7100, 4.5], far: [-6540, -7050, 6540, 2600], reach: 7600, bare: null,
    trees: [-5200, -5200, 5600, 4600], strand: 1000, own: [-7000, -1400, 7000, 9000], shore: [-3940, 520, 2.5, 2048, 256], lake: [-3400, 400, 12.5, 512, 288], skyline: [-3960, 560, 25, 207, 40], quays: 960,
  },
  /** Around the city and the valley of the Don together: as far out on every side as the one of them that lies there. */
  toronto: {
    wide: [-7200, -13920, 8, 2340, 2392], fine: [-2600, 380, 2, 3010, 1690], plan: [-4480, -10400, 2.5, 5056, 4928], boxes: [-4600, -10520, 5, -7000, -14600, 3], far: [-6540, -14220, 10860, 4480], reach: 12500, bare: null,
    trees: [-5200, -10440, 8200, 4600], strand: 1000, own: [-7000, -1400, 7000, 9000], shore: [-3940, 0, 2.5, 4328, 704], lake: [-3400, 280, 15, 640, 320], skyline: [-3960, 560, 25, 207, 40], quays: 960,
  },
  /** Only its streets and houses are ever baked (sheets.ts); the land around them comes with `city`. */
  north: {
    wide: [-7200, -7200, 8, 1800, 1552], fine: NONE, plan: [-4480, -6080, 2.5, 3456, 3200], boxes: [-4600, -6200, 7, -7000, -7100, 4.5], far: [-6540, -7050, 6540, 2600], reach: 7600, bare: null,
    trees: [-5200, -5200, 5600, 4600], strand: 1e9, own: null, shore: [-1400, -1700, 8, 352, 384], lake: [-7000, 3000, 20, 700, 260], skyline: NONE, quays: 3500,
  },
  /** City on all sides, downtown and the lake seven kilometres to the south. The one water of the sheet is a brook in its north-eastern corner. */
  midtown: {
    wide: [-7200, -7200, 8, 1800, 1928], fine: NONE, plan: [-3840, -3840, 2.5, 3072, 3072], boxes: [-3960, -3960, 8, -7000, -7000, 4.4], far: [-6540, -6540, 6540, 7700], reach: 9600, bare: null,
    trees: [-3880, -3880, 3880, 3880], strand: 1e9, own: null, shore: [400, -1400, 2.5, 384, 304], lake: [-7000, 5600, 20, 700, 180], skyline: [400, -1400, 25, 38, 30], quays: 6000,
  },
  /** City on all sides here too: the towers of downtown begin at its southern edge, the harbour two kilometres behind it. */
  queenspark: {
    wide: [-7200, -7200, 8, 1800, 1928], fine: NONE, plan: [-3840, -4160, 2.5, 3072, 3200], boxes: [-3960, -4280, 8, -7000, -7000, 4.4], far: [-6540, -6540, 6540, 4400], reach: 8000, bare: null,
    trees: [-3880, -4200, 3880, 3880], strand: 1e9, own: null, shore: [-1400, -1700, 8, 352, 384], lake: [-7000, 3000, 20, 700, 260], skyline: NONE, quays: 3500,
  },
  /** The lake in the south, the Queensway in the north; downtown stands nine kilometres down the shore, the towers of Mississauga ten in the west. */
  mimico: {
    wide: [-8000, -6400, 8, 2600, 1456], fine: [-2640, 2470, 2, 560, 280], plan: [-4960, -3640, 2.5, 3968, 2720], boxes: [-5080, -3760, 6.4, -13000, -7000, 2.6], far: [-12900, -6000, 11700, 3400], reach: 14500, bare: [-12900, -6000, -4300, 3400],
    trees: [-5160, -3760, 5160, 3700], strand: 2300, own: [-6990, -1159, 6990, 6100], shore: [-2620, -1220, 4, 1312, 928], lake: [-7000, -1600, 20, 700, 340], skyline: [-2640, -1240, 50, 106, 75], quays: 2480,
  },
  /** The band along the parkway and the city around it, also between its arms; the towers of downtown stand two kilometres to the south-west, the port lands and the lake in the south. */
  valley: {
    wide: [-7200, -9600, 8, 1800, 2304], fine: [-3300, 4700, 2, 1200, 480], plan: [-4480, -6080, 2.5, 3328, 4864], boxes: [-4600, -6200, 5, -9600, -10600, 3], far: [-9500, -9900, 6540, 8800], reach: 12500, bare: null,
    trees: [-4520, -6120, 3880, 6120], strand: 6200, own: null, shore: [-3200, 4000, 5, 1152, 512], lake: [-7000, 4600, 20, 700, 300], skyline: NONE, quays: 6000,
  },
};
/** Of the sheet that is loaded. */
export const AROUND = AROUNDS[SHEET.id as keyof typeof AROUNDS];
/** Where the tracks and motorways of the square end and those around it take over. Downtown they leave in the west and in the east only. */
export const WAYS_RIM: readonly number[] = EAST || SHEET.pieces ? [WAYS_END.west, -Infinity, SHEETS.city.maxX + 240, Infinity, ...SHEETS.city.pieces.slice(1).flatMap((p) => [p[0] - 240, -Infinity, p[2] + 240, Infinity])] : [WAYS_END.west, DOWNTOWN ? -Infinity : WORLD.minZ - 240, WAYS_END.east, DOWNTOWN ? Infinity : WORLD.maxZ + 240];

/** Edges of a map. */
export const edges = ([x0, z0, cell, w, h]: Field): Frame => [x0, z0, x0 + cell * w, z0 + cell * h];
export const within = (f: readonly number[], x: number, z: number): boolean => x > f[0]! && z > f[1]! && x < f[2]! && z < f[3]!;
