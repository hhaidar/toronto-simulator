/**
 * On-disk schema of the baked city. Written by tools/data/*, read by the runtime.
 *
 * All coordinates are world metres (see geo-ref.ts). Rings are flat [x0,z0,x1,z1,…], NOT closed (no repeated last
 * point). Outer rings are COUNTER-CLOCKWISE SEEN FROM ABOVE, i.e. shoelace Σ(x_i*z_j - x_j*z_i) is NEGATIVE; holes are
 * the opposite. With that order the outward normal of edge p0→p1 = (dx,dz) is (-dz, dx)/len.
 */

import type { Skin } from './skin.ts';

/** Drives the procedural facade shader. */
export const FacadeStyle = {
  /** Flush blue/green/grey curtain wall: modern office tower. */ GlassCurtain: 0,
  /** Residential glass tower: white slab edges, window-wall, balconies. */ GlassCondo: 1,
  /** Miesian: black I-beam mullions, bronze glass (TD Centre). */ SteelGridDark: 2,
  /** Pale stone/metal piers with punched or vertical strip windows (First Canadian Place, 60s-80s offices). */ StoneGrid: 3,
  /** Red-brown polished granite with regular windows (Scotia Plaza). */ GraniteRed: 4,
  /** Gold mirror glass (Royal Bank Plaza). */ GoldGlass: 5,
  /** Concrete slab block with ribbon windows: 60s/70s apartments, hotels, hospitals, universities. */ ConcreteSlab: 6,
  /** 2-4 storey Victorian commercial brick: arched/segmental sash windows, cornice. */ BrickVictorian: 7,
  /** 4-10 storey brick loft/warehouse: big gridded industrial sash between piers. */ BrickWarehouse: 8,
  /** Early 20th-century limestone / terracotta: banks, hotels, first skyscrapers. */ LimestoneClassic: 9,
  /** Brick house / rowhouse. */ BrickHouse: 10,
  /** Mostly blank: parkades, utilities, party walls, arenas, big-box backs. */ Blank: 11,
  /** Contemporary low-rise / podium: large glazing, metal or stone panels. */ ModernPodium: 12,
  /** Mechanical penthouse / louvres. */ Mechanical: 13,
} as const;
export type FacadeStyleId = (typeof FacadeStyle)[keyof typeof FacadeStyle];

export const RoofKind = { Flat: 0, Gable: 1, Hip: 2, Dome: 3, Mansard: 4 } as const;

export type RGB = [number, number, number];

/** Low roof of a house in the suburbs. Places are metres along its first wall (u) and into the house from there (v). */
export interface Eaves {
  /** Rise over run, above 0.3: what is flatter counts as a flat roof with gravel. */ p: number;
  /** How far the eaves reach out over the walls. */ o: number;
  /** Which free ends are gables: 1 the front, 2 on the right for whoever looks out, 4 the back, 8 on the left; the others are hipped. */ g?: number;
  /** Sides, counted like those of `g`, where the roof ends at the wall of a higher part of the house. */ x?: number;
  /** Outline under the roof as u, v, … where it covers more than this one record, a garage beside the house for example. */ ring?: number[];
  /** The gables are painted boards instead of the wall's own material. */ boards?: true;
  /** … or have its second (1) or third (2) colour. */ tone?: 1 | 2;
  /** Chimney: u, v, width, depth, least height above the edge of the roof. */ stack?: number[];
  /** Dormers that look to the front: u and width of each. */ dorm?: number[];
}

export interface BuildingRec {
  name?: string;
  /** Source ids, e.g. "w123456" (OSM way) – lets landmarks suppress generic versions. */
  osm?: string;
  outer: number[];
  holes?: number[][];
  /** Base / top of this extrusion in metres above street level. Stacked massing (podium, tower, penthouse) = several records. */
  y0: number;
  y1: number;
  style: FacadeStyleId;
  /** sRGB 0-255. */
  wall: RGB; glass: RGB; trim: RGB;
  /** Storey height and ground-floor height in metres. */
  floorH: number; groundH: number;
  /** Target bay (window module) width in metres; the shader fits a whole number of bays per wall. */
  bayW: number;
  /** 0..1 share of the facade carrying balconies. */
  balcony: number;
  roof: number;
  /** 0 = body/podium touching the ground, 1 = tower sitting on a podium, 2 = rooftop mechanical. */
  tier: 0 | 1 | 2;
  /** Stable 0..65535 seed for per-building variation. */
  seed: number;
  /** 0 = office, 1 = residential, 2 = hotel, 3 = retail, 4 = civic, 5 = other. Drives night-time window behaviour. */
  use: number;
  /** Balconies, guards, slab edges, fins, crown light: what makes this tower look like itself. Left out = drawn from the seed (skin.ts). */
  skin?: Skin;
  /** Walls that lean, tops that slope: x, y, z where the wall over each corner of `outer` ends. Storeys still count from y0 to y1, so pieces cut from one tower keep their lines. */
  crest?: number[];
  /** Height at which the wall over each corner of `outer` begins, where a fold makes it start higher than y0. */
  foot?: number[];
  /** What covers the masonry of an old house: paint on the brick, smooth render, painted boards. Left out = bare brick. */
  coat?: 'paint' | 'render' | 'boards';
  /**
   * Old houses side by side in one outline: the outer edge they look out of and how many they are. The first has the colour `wall`, the second `skin.tone`, the third
   * `skin.tone2`, then again from the start. With a `roof` they get one ridge along the street and a small gable each; `gables` = one bit per house that has one.
   */
  row?: { e: number; n: number; gables?: number; /** depth of the main house below the ridge, metres; behind it the roof is flat */ deep?: number };
  /** A low roof with wide eaves (src/world/lowroofs.ts); the walls then end below it at y1, and the first wall of `outer` runs along the front. */
  eaves?: Eaves;
  /** Ground floor of each wall of `outer`, as `packFloor` of src/world/backs.ts writes it; 0 = drawn from the seed there. */
  bays?: number[];
  /** Nothing is scattered over this roof: it has a top of its own (src/models/landmarks/tower-tops.ts) or shows plain glass. */
  bare?: true;
  /** Room behind the glazed ground floor where there is no shop: a name out of ROOM_ORDER (rooms.ts). Default: a plain lobby. */
  hall?: string;
  /** Indices of outer edges that face a public street within ~18 m with nothing in between; ground floor gets storefronts/entrances. */
  frontage: number[];
}

export type ShopKind =
  | 'cafe' | 'restaurant' | 'fastfood' | 'bar' | 'fashion' | 'grocery' | 'convenience' | 'pharmacy' | 'bank' | 'beauty'
  | 'electronics' | 'books' | 'jewelry' | 'home' | 'bakery' | 'gym' | 'hotel' | 'office' | 'theatre' | 'cannabis' | 'gallery' | 'other';

export interface ShopRec {
  name: string;
  kind: ShopKind;
  /** Building index and outer-edge index the shopfront sits on. */
  b: number; e: number;
  /** Number of that building in the list of its own part, if it is counted on (shared/joined.ts): the look of a shop is drawn by lot from it. */
  own?: number;
  /** The lot itself (`shopSeed`), if it was drawn on another map than this one: there the shop was fitted out, and its sign painted for it (tools/sheets/join.ts). */
  seed?: number;
  /** Extent along that edge in metres from its first vertex. */
  u0: number; u1: number;
  /** True when this is a real, mapped business; false for filler units. */
  real: boolean;
  /** Finer than `kind`: a ShopType of shared/shops.ts. */
  type?: string;
}

export interface BuildingsFile {
  version: 1;
  attribution: string;
  buildings: BuildingRec[];
  shops: ShopRec[];
  /** On a map that is put together from two (joined.ts): how many of each belong to the first of them. */ seam?: { buildings: number; shops: number };
  /** How many of the houses are counted before those that landmarks bring along; the rest comes after them (tools/sheets/join.ts). Left out = all. */ first?: number;
}

export type RoadClass = 'motorway' | 'primary' | 'secondary' | 'tertiary' | 'residential' | 'service' | 'pedestrian';

export interface RoadNode {
  x: number; z: number;
  /** Signalised intersection. */ signal: boolean;
  /** Indices into edges. */ edges: number[];
}
export interface RoadEdge {
  /** Node indices; pts runs a→b and includes both ends. */
  a: number; b: number;
  pts: number[];
  /** Kerb-to-kerb width in metres. */
  width: number;
  /** Driving lanes a→b and b→a. One-way streets have back = 0. */
  fwd: number; back: number;
  cls: RoadClass;
  name: string;
  /** Has streetcar tracks in the middle lanes. */ tram: boolean;
  /** Painted cycle lanes at the kerb. */ bike: boolean;
  /** Kerbside parking on [right-of-a→b, left]. */ parking: [boolean, boolean];
  /** Height of the deck above street level at each point (elevated expressway, ramps); omitted when at grade. */
  elev?: number[];
}

export interface Poly { outer: number[]; holes?: number[][]; /** of a square: which paving it gets, 0 to 1, if not by its place (pavedBy in southing.ts) */ lot?: number }
/** Ground between the houses. */
export interface Yards { /** front gardens, back yards, beds */ grass: Poly[]; /** asphalt that cars get to */ lot: Poly[]; /** forecourts and courtyards with stones of their own */ paved: Poly[]; /** playgrounds */ sand: Poly[]; /** building sites, cleared land, dog runs */ gravel: Poly[];
  /** Tubs, benches and play equipment, as in StreetsFile.furniture. */ things: [string, number, number, number][]; /** Places of parked cars in the asphalt yards, as in StreetsFile.stalls. */ stalls: [number, number, number, number][]; /** White lines of car parks and ball courts: x, z of both ends. */ lines: [number, number, number, number][];
  /** Trees on private ground, as in StreetsFile.trees. */ trees: [number, number, number, number, number][] }

export interface WalkNode { x: number; z: number }
export interface WalkEdge {
  a: number; b: number;
  /** 0 = sidewalk, 1 = marked crossing, 2 = path / plaza / promenade. */
  kind: 0 | 1 | 2;
  /** Usable width in metres. */ width: number;
  /** For crossings: the road node whose signal governs it (-1 if unsignalised) and the road edge being crossed. */
  node?: number; edge?: number;
}

/** Painted markings, already laid out. All coordinates world metres at road level. */
export interface MarkingRec {
  /** 0 = white line, 1 = yellow line, 2 = white filled quad (crosswalk bar, stop line), 3 = green bike-lane panel, 4 = arrow straight, 5 = arrow left, 6 = arrow right, 7 = bike symbol, 15 = what the cars left in a car park (a line too). */
  t: 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 15;
  /** Lines: polyline [x,z,…]. Quads: 4 corners CCW from above. Symbols: [x, z, dirX, dirZ] pointing with travel. */
  p: number[];
  /** Lines only: width in metres (default 0.12) and dash [on, off] (omitted = solid). */
  w?: number; dash?: [number, number];
  /** Height of the ground it lies on, if that is not the carriageway (car parks stand at kerb height). */ y?: number;
}

/** Is all of `p` places? Of the others only the first two numbers are one, and the next two say where they point: whoever moves or cuts paint has to ask this. */
export const isPlaces = (m: Pick<MarkingRec, 't'>): boolean => m.t < 4 || m.t === 15;

export const TreeSpecies = { Maple: 0, Oak: 1, HoneyLocust: 2, Linden: 3, Elm: 4, Pine: 5, Spruce: 6, Birch: 7 } as const;

export interface StreetsFile {
  version: 1;
  attribution: string;
  nodes: RoadNode[];
  edges: RoadEdge[];
  walkNodes: WalkNode[];
  walkEdges: WalkEdge[];
  /** Carriageway at y = 0 (at-grade roads only). */ road: Poly[];
  /** Raised pavement at y = CURB_H: sidewalks and everything inside blocks not listed below. */ sidewalk: Poly[];
  /** Paved squares and pedestrian areas (granite/brick pavers), y = CURB_H. */ plaza: Poly[];
  /** Lawns and planted areas, y = CURB_H. */ grass: Poly[];
  /** Surface parking / yards, asphalt at y = CURB_H. */ lot: Poly[];
  /** Lake and harbour slips. */ lake: Poly[];
  /** Fountains and reflecting pools. */ pool: Poly[];
  /** Timber boardwalk / piers over or beside water. */ boardwalk: Poly[];
  /** Beach sand, lying on top of `sidewalk`. */ sand?: Poly[];
  /** What is really behind the sidewalk, lying on top of `sidewalk` too. From files of its own, see src/world/yards.ts. */ yards?: Yards;
  /** Elevated structures: expressway deck, rail viaduct. Constant or per-vertex height. */
  /**
   * Roads and railway that are not at the level of the streets. West of `VIADUCT_X` the bed of the railway follows `bedAt(x)` of src/shared/rail.ts: `cut` pieces lie open to the sky,
   * `under` pieces below a `bridge` that carries a street. Where a cut is deeper than the land there is no other ground polygon.
   * `dive`: a `cut` or `under` piece of the fly-under of the Bathurst Yard, `diveAt(x)` lower than that: 1 = its trench, 2 = its tunnel, below a `cut` piece.
   */
  decks: { kind: 'expressway' | 'rail' | 'footbridge' | 'cut' | 'under' | 'bridge'; poly: Poly; top: number; thickness: number; dive?: 1 | 2 }[];
  markings: MarkingRec[];
  /** Centreline of each single streetcar track. */ tram: number[][];
  /** Centreline of each mainline rail track (on the viaduct). */ rail: number[][];
  /** Railways, disused ones and trails of the Don Valley sheet (tools/valley/tracks.ts): the middle line, metres above the streets at each of its points, half the width. */ tracks?: { kind: 'rail' | 'old' | 'trail'; half: number; pts: number[]; elev: number[] }[];
  /** Power lines there on steel towers, one at each point; `high`: 230 kV (tools/valley/power.ts). */ power?: { wires: number; high: boolean; pts: number[] }[];
  /** Railway tracks that pass below others in the fly-under of the Bathurst Yard; their ends are ends of `rail`. */ low?: number[][];
  /** [x, z, height, crownRadius, species]. */ trees: [number, number, number, number, number][];
  /** Street lamps [x, z, yaw towards road, kind] kind 0 = cobra head, 1 = pedestrian/heritage globe. */
  lamps: [number, number, number, number][];
  /** Traffic-signal poles [x, z, yaw facing oncoming traffic, roadNode, roadEdge controlled, arm over the road: 1 = short, 0 = none (streetcars pass there), left out = long]. */
  signals: [number, number, number, number, number, number?][];
  /** Furniture [kind, x, z, yaw]. kind matches PropId names exported by src/models/props/index.ts. A 'bin' has a fifth number, which one it is: BIN_LOOKS in bin-looks.ts. */
  furniture: [string, number, number, number, number?][];
  /** What holds up canopies, overhanging floors and bridges, see src/world/supports-types.ts. */ pillars?: [number, number, number, number, number, number, number][]; /** The same below the streets that cross the railway's cut: out of everybody's way. */ piers?: [number, number, number, number, number, number, number][]; rods?: [number, number, number, number, number, number][];
  /**
   * What makes a structure of the elevated roads, laid out by tools/data/viaduct.ts. `bents`: a beam across the road on one or more columns: x, z, unit vector across the road, height of the beam's top,
   * where it begins and ends along that vector, then the places of the columns on it. `masts`: lamps on the parapets [x, y, z, yaw over the road]. `barriers`: concrete barrier between the two directions [x, y, z, …].
   */
  /** What guards the edges of the roads in the valley (tools/valley/guard.ts): what the two ends are (0 none, the line is closed; else first + 4 * last: 1 the edge of the map, 2 a street, 3 something else; + 16 or 32 if the first or the last does not lean away from the road there), then x, y, z of each corner and what stands from there on: 0 a rail, 1 a parapet, 2 a kerb. The road lies to its right in x, z. `pads`: triangles of pavement before the noses where roads part, nine numbers each. */
  guards?: number[][]; pads?: number[][];
  /** Rows of piers on the sheet of the Don Valley (tools/valley/furnish.ts): x, z, unit vector across the road, underside of the bridge, half its width, then the place of each pier and the height of its foot. */ supports?: number[][]; bents?: number[][]; masts?: [number, number, number, number][]; barriers?: number[][];
  /** Paint of the elevated roads and their ramps (tools/data/viaduct-paint.ts). `lines`: [0 white or 1 yellow, width, metres painted, metres left out (0 = solid), x, y, z, …]; `marks`: arrows and stop bars, apart from `markings` because the lanes read their arrows there without looking at heights. */ deckPaint?: { lines: number[][]; marks: MarkingRec[] };
  /** Where ramps leave the expressway [x, z, exit number, names with ; between them], as on the map; without a number where a ramp parts into two, with a place on the branch that the names belong to. */ exits?: [number, number, string, string, number?, number?][];
  /** Steel that carries signs up there (tools/data/viaduct-signs.ts): x, z, unit vector to the right of the traffic, along it the place of the post and of the arm's free end (the same: a post alone), height of the road, height of the arm or of the post's top; with a ninth number a frame that stands on two legs, and that is the height of the ground under the far one. `boards`: the signs on it [x, y, z, yaw, r, order], hung up by tools/data/roadsigns.ts. */ gantries?: number[][]; /** Yellow barrels full of sand where the road parts [x, y, z]. */ barrels?: [number, number, number][]; boards?: [number, number, number, number, number, string][];
  /** What flies on the flagpoles: [x, z, kind of shared/flags.ts, foot]. Those on the ground belong to a 'flagpole' of `furniture` at the same place and have no foot; those with one stand on a roof. */ flags?: [number, number, string, number?][];
  /** Places of open-air car parks [x, z, yaw of the nose], at kerb height. */ stalls?: [number, number, number, number?][];
  /** Transit stops {x,z,yaw,name,kind}. */
  stops: { x: number; z: number; yaw: number; name: string; kind: 'streetcar' | 'bus' | 'subway' }[];
  /** Street-name labels for the HUD and corner signs. */
  streetNames: string[];
}
