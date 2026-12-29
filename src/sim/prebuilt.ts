/**
 * The slow part of the simulation: lanes, footpaths, places to stay. A worker (src/workers/build.ts) lays them out while the
 * main thread raises the city. All of it is plain numbers, so it is handed over without being copied.
 */
import { bendTables } from './traffic.ts';
import type { Haunts } from './wildlife.ts';
import type { Thicket } from '../shared/thicket.ts';
import type { StreetsFile } from '../shared/city-types.ts';
import type { PatiosFile } from '../shared/patios-types.ts';
import { layBays, type Bays } from './bays.ts';
import type { Doors } from './doors.ts';
import type { Fronts } from './fronts.ts';
import { Net } from './lanes.ts';
import { Posts } from './posts.ts';
import { Signals } from './signals.ts';
import { railRoutes, tramRoutes, type Route } from './tracks.ts';
import { throughRails } from '../shared/rail.ts';
import { Mask } from './util.ts';
import { Walk } from './walk.ts';

export interface Roads { road: Mask; trams: Route[]; rails: Route[]; net: Net }
export interface Prebuilt extends Roads { walk: Walk; posts: Posts; /** Shop doors, and places at the kerb for those who bring something there and for taxis. */ doors: Doors | null; bays: Bays | null; /** How fast one may go where, see traffic.ts. */ bends: readonly Uint16Array[]; /** Where animals live; null if nobody has looked yet. */ haunts: Haunts | null; /** What drivers can look across, and from where one sees a train; without them they are drawn from the areas of the map. */ sights?: { streets: Mask; rails: Mask } | null }

/** What follows from the map alone. */
export function layRoads(streets: StreetsFile): Roads {
  const road = new Mask(0.5); for (const p of streets.road) road.fill(p);
  const trams = tramRoutes(streets); return { road, trams, rails: railRoutes({ ...streets, rail: throughRails(streets) }), net: new Net(streets, road, trams) };
}
/** What also needs to know where walls stand. */
export function layPaths(streets: StreetsFile, roads: Roads, seed: number, solid: readonly number[][], fronts?: Fronts, patios?: PatiosFile | null, thicket?: Thicket): Prebuilt {
  const walk = new Walk(streets, roads.net, new Signals(streets, roads.net, seed), patios ? [...solid, ...patios.solid] : solid, fronts, thicket); return { ...roads, walk, posts: new Posts(walk, seed, fronts, patios), doors: fronts?.doors ?? null, bays: fronts ? layBays(streets, roads.net, walk, fronts.doors, patios?.decks) : null, bends: bendTables(roads.net), haunts: null };
}

/** Own fields of an object; null in place of the shared ones it points to. The empty places matter: V8 stores objects that get many fields later on in a form that is half as fast. */
const bare = <T extends object, K extends keyof T = never>(o: T, ...shared: K[]): Omit<T, K> => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, shared.includes(k as K) ? null : v])) as unknown as Omit<T, K>;
export const packSim = (p: Prebuilt) => ({ road: bare(p.road.tight()), trams: p.trams, rails: p.rails, net: bare(p.net, 'streets', 'road'), walk: bare(p.walk, 's', 'net', 'noGo'), noGo: bare(p.walk.noGo.tight()), posts: bare(p.posts), doors: p.doors, bays: p.bays, bends: p.bends, sights: p.sights ? { streets: bare(p.sights.streets), rails: bare(p.sights.rails) } : null, haunts: p.haunts && (Object.fromEntries(Object.entries(p.haunts).map(([k, v]: [string, unknown]) => [k, v instanceof Mask ? bare(v) : v])) as unknown as Haunts) });
export type PackedSim = ReturnType<typeof packSim>;

/** Gives the numbers their classes back. */
export function unpackSim(q: PackedSim, streets: StreetsFile): Prebuilt {
  const as = <T extends object>(kind: { prototype: T }, from: object, shared?: object): T => Object.assign(Object.setPrototypeOf(from, kind.prototype) as T, shared);
  const road = as(Mask, q.road), net = as(Net, q.net, { streets, road }), walk = as(Walk, q.walk, { s: streets, net, noGo: as(Mask, q.noGo) });
  if (q.haunts) for (const m of [q.haunts.tall, q.haunts.low, q.haunts.grass, q.haunts.water, q.haunts.lots, q.haunts.leafy, q.haunts.walls]) as(Mask, m);
  return { road, trams: q.trams, rails: q.rails, net, walk, posts: as(Posts, q.posts), doors: q.doors, bays: q.bays, bends: q.bends, haunts: q.haunts, sights: q.sights && { streets: as(Mask, q.sights.streets), rails: as(Mask, q.sights.rails) } };
}

/** The memory behind all arrays in there, to hand over instead of copying. */
export function buffersIn(v: unknown, out = new Set<ArrayBuffer>()): Set<ArrayBuffer> {
  if (ArrayBuffer.isView(v)) out.add(v.buffer as ArrayBuffer); else if (Array.isArray(v)) { if (typeof v[0] === 'object') for (const q of v) buffersIn(q, out); } else if (v && typeof v === 'object') for (const q of Object.values(v)) buffersIn(q, out);
  return out;
}
