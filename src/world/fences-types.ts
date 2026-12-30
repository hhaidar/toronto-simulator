/** On-disk schema of public/data/fences.json: fences, railings, chains, board fences and low walls. Written by tools/data/fences.ts, shown by src/world/fences.ts. */

import { landAt } from '../shared/land.ts';

type RGB = readonly [number, number, number];
/** How something one can see through is woven, for fence.wgsl. */
export const WEAVE = { /** woven wire on round posts, with a rail on top */ Mesh: 0, /** upright bars between two rails */ Bars: 1, /** level rails or cables on posts */ Rails: 2, /** a chain that hangs from post to post */ Chain: 3 } as const;
/** Bits of a kind: strands of barbed wire on top; bars that go through the upper rail and end in points; cloth tied to the wire; a frame all round (leaf of a gate); blue lamps at night and a cable across the bars. */
export const TRIM_ = { Barbs: 1, Points: 2, Cloth: 4, Frame: 8, Lit: 16 } as const;

export interface FenceKind {
  id: string; weave: number; trim?: number;
  /** Metres between posts, radius (round) or half width (square) of a post. */ post: number; r: number;
  /** Bars: half width and distance; rails: radius and distance from rail to rail, counted from the top. */ bar?: number; gap?: number;
  /** sRGB 0…1; how shiny. */ paint: RGB; gloss: number; /** colour of the cloth, or of the wire where it differs from the posts */ cloth?: RGB;
  /** Metres: where it has faded away. */ reach: number;
}
const GALV: RGB = [0.385, 0.4, 0.405], BLACK: RGB = [0.055, 0.057, 0.06], STEEL: RGB = [0.5, 0.52, 0.53];
/** Kinds one can see through; a run names them by number. Add new ones at the end. */
export const FENCES: readonly FenceKind[] = [
  /** Galvanised chain-link: lots, yards, the railway. */ { id: 'chain', weave: WEAVE.Mesh, post: 3, r: 0.027, paint: GALV, gloss: 0.3, reach: 320 },
  /** The same in black vinyl: dog runs, playgrounds, newer school yards. */ { id: 'chain-black', weave: WEAVE.Mesh, post: 3, r: 0.027, paint: BLACK, gloss: 0.16, reach: 320 },
  /** Chain-link with three strands of barbed wire. */ { id: 'chain-barbs', weave: WEAVE.Mesh, trim: TRIM_.Barbs, post: 3, r: 0.03, paint: GALV, gloss: 0.3, reach: 360 },
  /** Leaf of a gate in galvanised and in black chain-link. */ { id: 'gate', weave: WEAVE.Mesh, trim: TRIM_.Frame, post: 99, r: 0.024, paint: GALV, gloss: 0.3, reach: 260 }, { id: 'gate-black', weave: WEAVE.Mesh, trim: TRIM_.Frame, post: 99, r: 0.024, paint: BLACK, gloss: 0.16, reach: 260 },
  /** Black steel railing, flat on top. */ { id: 'iron', weave: WEAVE.Bars, post: 2.4, r: 0.026, bar: 0.008, gap: 0.115, paint: BLACK, gloss: 0.2, reach: 300 },
  /** Old iron railing with points: churches. */ { id: 'iron-points', weave: WEAVE.Bars, trim: TRIM_.Points, post: 2.4, r: 0.03, bar: 0.0095, gap: 0.13, paint: [0.06, 0.062, 0.06], gloss: 0.16, reach: 300 },
  /** Railing at the back of a streetcar platform. */ { id: 'platform', weave: WEAVE.Bars, post: 1.8, r: 0.03, bar: 0.009, gap: 0.12, paint: STEEL, gloss: 0.3, reach: 260 },
  /** Two galvanised pipes on posts, knee to hip high: the pavement side of car parks. */ { id: 'pipe', weave: WEAVE.Rails, post: 2.4, r: 0.03, bar: 0.024, gap: 0.36, paint: GALV, gloss: 0.3, reach: 300 },
  /** Chain between short posts. */ { id: 'sag', weave: WEAVE.Chain, post: 2, r: 0.045, bar: 0.011, paint: BLACK, gloss: 0.25, reach: 200 },
  /** Chain-link with green cloth tied to it: vacant land. */ { id: 'chain-cloth', weave: WEAVE.Mesh, trim: TRIM_.Cloth, post: 3, r: 0.03, paint: GALV, gloss: 0.3, cloth: [0.075, 0.17, 0.115], reach: 400 },
  /** Hired panels with a blue frame round land that waits for its building. */ { id: 'panel', weave: WEAVE.Mesh, trim: TRIM_.Frame, post: 2.9, r: 0.019, paint: [0.09, 0.21, 0.42], gloss: 0.22, cloth: GALV, reach: 300 },
  /** The rods of the veil on the Prince Edward Viaduct (veil.ts), and the few thicker ones on the side of the street. */ { id: 'veil', weave: WEAVE.Bars, trim: TRIM_.Lit, post: 6.1, r: 0.0065, bar: 0.0065, gap: 0.127, paint: [0.66, 0.69, 0.7], gloss: 0.5, reach: 900 }, { id: 'veil-wide', weave: WEAVE.Bars, post: 6.1, r: 0.0085, bar: 0.0085, gap: 1.525, paint: [0.6, 0.62, 0.62], gloss: 0.4, reach: 300 },
  /** Net of a tennis court, with its white band. */ { id: 'net', weave: WEAVE.Mesh, post: 99, r: 0.03, paint: [0.8, 0.8, 0.78], gloss: 0.12, cloth: [0.035, 0.037, 0.04], reach: 260 },
  /** Rails of grey wood on round posts: the paddocks of Riverdale Farm. */ { id: 'paddock', weave: WEAVE.Rails, post: 2.4, r: 0.06, bar: 0.05, gap: 0.36, paint: [0.4, 0.365, 0.32], gloss: 0.04, reach: 300 },
];
/** A run that stands on the ground, on a hill and in a hollow too, and not on the wall of a bridge. */
export const grounded = (q: readonly number[]): boolean => Math.max(q[3]! - landAt(q[2]!, q[4]!), q[6]! - landAt(q[5]!, q[7]!)) < 1;
export const fenceKind = (id: string): number => { const i = FENCES.findIndex((k) => k.id === id); if (i < 0) throw new Error(`no fence ${id}`); return i; };

/** Kinds that are built of solid pieces: models in src/models/props/fences.ts, in bays of BAY metres. */
export const SOLID_KINDS = ['fence_board', 'fence_board_low', 'fence_gate', 'wall_brick', 'wall_stone'] as const;
export const BAY = 2.4;

export interface FencesFile {
  version: 1; attribution: string;
  /** [kind, height, x0, y0, z0, x1, y1, z1]: straight, the ends are the axes of the first and the last post. */ runs: number[][];
  /** [index in SOLID_KINDS, height, x0, z0, x1, z1, seed]: seen from the right of the way from 0 to 1 the good side faces you. */ solids: number[][];
  /** Clipped hedges: [x0, z0, x1, z1]. */ hedges: number[][];
}
/** Everything lower than this can be climbed. */
export const CLIMB = 1.25;
/** A line that tools/data/fences.ts shall fence. It leaves out streets, houses, water, walking lines, driveways and whatever stands there already. */
export interface FenceLine {
  /** An id of FENCES or of SOLID_KINDS, or 'hedge'. */ kind: string; h: number; /** x, z, x, z … in metres */ line: number[]; closed?: boolean; /** what it is, for the list that the tool prints */ what: string;
  /** Kept free on both sides of walking lines and of driveways, metres. */ path?: number; drive?: number; /** shortest piece worth standing */ min?: number;
  /** Leaf that stands open at the openings. */ gate?: string; /** there has to be a way in */ door?: boolean; seed?: number; /** how near to a kerb, and to another fence, it may stand */ kerb?: number; near?: number;
  /** Stands only where this many metres lie open on its inner side. */ yard?: number;
  /** It may also stand where the map draws no lawn: on the slopes of the valley. */ slope?: boolean;
}
