import type { Geo, V3 } from '../../core/geo.ts';
import type { BuildingRec } from '../../shared/city-types.ts';
import type { StatueSet } from './statues.ts';

/** Same shape as the props' lights. `pos` and `dir` are in the landmark's model space. */
export interface PropLight { pos: V3; color: [number, number, number]; intensity: number; range: number; dir?: V3; cone?: number }

/** See-through wire between posts of the landmark's own: pattern, height, both ends of the lower edge in the world. */
export type WireRun = [id: 'wire' | 'wire-black', h: number, a: V3, b: V3];

/** Something of a landmark that is only drawn from nearby, or that stands in many places: its levels from near to far, how far away each gives way to the next, from where on none is drawn, and where it stands: x, y, z and turn in the landmark's own frame. Rays do not see it: what matters to them belongs into `far`. */
export interface Piece { id: string; lods: Geo[]; lodDist?: number[]; maxDist: number; /** Only there in winter (src/world/seasonal.ts), and then in the way: circles x, z, radius about its middle. */ winter?: true; bump?: readonly (readonly [number, number, number])[]; at: readonly (readonly [number, number, number, number])[] }

export interface LandmarkBuild {
  /** Numbers in `geo.pos` before it was cut along the bends of the land, if it already is: that is how the stairs know a landmark (`seen` in world/footholds.ts). */ corners?: number;
  geo: Geo; /** Small things that cost nothing from afar. */ pieces?: readonly Piece[];
  /** ≤ 25 % of the triangles, used far away and for ray tracing. */ far: Geo;
  /** Parts better drawn by the procedural facade shader, world coordinates. */ buildings?: BuildingRec[];
  lights?: PropLight[];
  /** It hangs high above the ground: rays see it, the height field of the skyline does not, or all below it would count as the inside of a house. */ aloft?: boolean;
  /** Simple 2-D collision rings, world coordinates. */ solid: number[][];
  /** Small things to bump into: circles x, z, radius, world coordinates. Unlike `solid` they do not change the walking lines. */ loose?: readonly (readonly [number, number, number])[];
  /** Drawn by the shader of the fences. */ wires?: readonly WireRun[];
  /** Clear panes in front of rooms of the landmark's own, model space, see panes.ts. */ panes?: Geo;
  /** Baked sculptures: coarse ones are drawn at once, fine ones fetched when somebody comes near (src/world/visits.ts). */ statues?: StatueSet;
  /** Glass that lets nobody through where steps or a terrace lead up to it: from x, z to x, z, lower and upper edge, world coordinates. tools/data/footholds.ts makes walls of them. */ shut?: number[][];
  /** Openings in the pavement, world coordinates: the model draws what is below, a ring in `solid` keeps people out. */ pits?: number[][];
}

export interface LandmarkDef {
  id: string; name: string; blurb: string;
  /** World placement of the model origin. */ x: number; z: number; yaw: number;
  /** Generic buildings whose centroid falls inside any of these world-space rings are removed. */ clear: number[][];
  /** World rings where the ground is left out, because the model has its own floor below: pits, sunken courts. tools/data/streets.ts cuts them. */ pits?: number[][];
  /** What `build` returns has `pits` as well: whoever works out the ground waits for this one. */ digs?: true;
  /** World rings where people walk, but no tree, lamp or bench of the city may stand: rails, yards, decks. tools/data/streets.ts keeps them free. */ bare?: number[][];
  /** It has to do with the railway, whose height is known only when the land is there (`bedAt`): `all` of it stands beside the tracks and was built for a bed at CUT_H, or only its `feet` reach down to them, everything more than FEET below the street. */ rails?: 'all' | 'feet';
  /** It asks how high the land lies while it is built, so it has to wait for it (models/landmarks/on-land.ts). */ late?: true;
  /** Best place to stand and look at it. */ view: { x: number; z: number; yaw: number };
  build(): LandmarkBuild;
}
