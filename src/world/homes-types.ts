/** What public/data/homes.json holds: steps, porches and front gardens of houses. Placed by tools/data/extras/homes.ts, brought to life by src/world/homes.ts and front-gardens.ts. */

/** Bay of a house that the models are drawn for; instances are stretched to the real one. */
export const BAY_W = 2.1;
/** Threshold of a raised house above the pavement: STOOP of backs.ts + 0.17 - CURB_H. */
export const RISE = 0.53;
/** Depth of a porch floor, of the landing of stone steps and of one tread; width of the steps before one door. */
export const DECK = 1.5, LANDING = 1.0, TREAD = 0.29, STEPS_W = 1.15;

/** The ground that a model takes up, in its own metres: half width and depth of its floor, the middle of each flight of steps, their width, and what is above. */
export interface Stand { hw: number; floor: number; steps: number[]; wide: number; roof: 'lean' | 'gable' | null }
const porch = (hw: number, steps: number[], roof: 'lean' | 'gable'): Stand => ({ hw, floor: DECK, steps, wide: STEPS_W, roof }), H = BAY_W / 2;
/** Before one door; before two side by side (2); along door and window, with the door on the left (_l, at -X) or on the right (_r). */
export const STANDS: Record<string, Stand> = {
  porch_gable: porch(H, [0], 'gable'), porch_gable2: porch(BAY_W, [-H, H], 'gable'), porch_lean2: porch(BAY_W, [-H, H], 'lean'), porch_brick2: porch(BAY_W, [-H, H], 'gable'),
  veranda_l: porch(BAY_W, [-H], 'lean'), veranda_r: porch(BAY_W, [H], 'lean'), veranda_brick_l: porch(BAY_W, [-H], 'lean'), veranda_brick_r: porch(BAY_W, [H], 'lean'),
  stoop_iron: { hw: 0.7, floor: LANDING, steps: [0], wide: 1.4, roof: null }, stoop_iron2: { hw: H + 0.7, floor: LANDING, steps: [0], wide: BAY_W + 1.4, roof: null },
};

/**
 * Low things that the extras worker puts together in tiles. After [part, x, y, z, yaw] follow a, b, c and a colour. All of them look to -Z like models,
 * walls and paths run along their own Z, away from the house.
 */
export const PART = {
  /** a = length, b = width, c = 0 concrete slabs, 1 brick, 2 flagstones; starts at the origin and leads to -Z */ Path: 0,
  /** a = length along X, b = height, c = piers: 1 at the end towards -X, 2 at the other, 3 at both */ Wall: 1,
  /** three short steps before a door; a = width */ Steps: 2,
  /** flat stone before a door; a = width, b = depth */ Plate: 3,
  /** a = the number, b = height of the digits, c = 0 on a plate, 1 single digits on the wall */ Number: 4,
  /** c = which of three kinds */ Mailbox: 5, /** a = width */ Mat: 6, /** a = size, c = 0 clay, 1 glazed, 2 box of wood */ Pot: 7,
} as const;
/** The tiles of these things. A tile changes its level as a whole, so its nearest thing may be 22 m closer than these distances. */
export const HOME_LODS = { lodDist: [52, 110], maxDist: 170, shadow: 45 };
export const FENCE = { Iron: 0, Picket: 1 } as const;
/** Pieces of a fence are this long, stretched to fill a line. */
export const FENCE_W = 1.2;
/** Yew twice: privet is the lighter of the two and rarer. */
export const HEDGE = ['yew', 'privet', 'yew'] as const;

export interface HomesFile {
  version: 1;
  /** Porches, steps and little roofs by model: [x, y, z, yaw, stretch, colour]. */ models: Record<string, number[][]>;
  /** Models of src/models/props/index.ts, bicycles and chairs: [x, y, z, yaw]. */ props: Record<string, number[][]>;
  /** [kind (FENCE), colour, x0, z0, x1, z1]; the side towards the street is on the right of its direction. */ fences: number[][];
  /** [part (PART), x, y, z, yaw, a, b, c, colour]; zeros at the end are left out. */ parts: number[][];
  /** Flower beds: [what grows there (RECIPES in planting.ts), 1 = with a rim of stone, x, z, x, z, …]. */ beds: number[][];
  /** Clipped hedges: [kind (HEDGE), height, x0, z0, x1, z1]. */ hedges: number[][];
  /** Single plants: [name, x, y above the pavement, z, size]. */ plants: [string, number, number, number, number][];
  /** Ground where nobody strolls: a front garden with everything in it, or just the steps. Outlines that run like those of buildings. */ yards: number[][];
}
