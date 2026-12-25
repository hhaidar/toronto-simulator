/** The part of the street bake (tools/data/streets.ts) that only the Don Valley sheet has: its low roads, and the flat ground that makes room for the valley. */
import { BAND } from '../../src/shared/core.ts';
import { setLand } from '../../src/shared/rise.ts';
import type { Deck, Ground } from '../data/streets-ground.ts';
import type { Network, Survey } from '../data/streets-graph.ts';
import { buffer, diff, dropSmall, Field, inter, opening, setArea, tidy, toPolys, union, type Paths } from '../data/streets-geom.ts';
import type { Osm } from '../data/streets-osm.ts';
import { baked } from '../lib/where.ts';
import { align } from './align.ts';
import { furnish, type Fittings } from './furnish.ts';
import { heights } from './heights.ts';
import { bridged, lay } from './mesh.ts';

/** Thickness of a street bridge, and its sidewalk beside the kerb. */
const DECK = 1.5, WALK = 2.6;
/** Where the ground is not that of the streets; and the bridges over it, sidewalks included. */
export interface Hollow { mask: Paths; over: Paths; /** the hollow without what the bridges cover */ open: Field; decks: Deck[]; fittings: Fittings }

export async function lowRoads(net: Network, sv: Survey, osm: Osm, log: (s: string) => void): Promise<Hollow> {
  if (!BAND) throw new Error('the valley has no band'); setLand(await Bun.file(baked('rise.json')).json());
  const laid = align(net, sv), h = heights(net, osm), low = net.edges.filter((e) => e.elevated), g = await lay(low, h.spans);
  const over = dropSmall(opening(inter(union(...net.edges.filter((e) => !e.elevated && e.cls !== 'pedestrian').map((e) => buffer([e.pts], e.width / 2 + WALK, 'butt'))), g.mask), 1.6, 'miter'), 60);
  const decks = toPolys(tidy(over, 0.05), 40).map((poly): Deck => ({ kind: 'bridge', poly, top: 0, thickness: DECK })); await bridged(decks.map((d) => d.poly.outer));
  log(`valley: ${laid.mains} pieces of the parkway, ${laid.ramps} ramps and low roads, ${h.off.toFixed(2)} m off the measured ground on average, steepest ${(h.steep * 100).toFixed(1)} %; ${g.triangles} triangles, ${(g.bytes / 1024).toFixed(0)} kB, ${(setArea(g.mask) / 1e6).toFixed(2)} km², ${decks.length} street bridges`);
  return { mask: g.mask, over, open: new Field(diff(g.mask, over)), decks, fittings: furnish(net, decks) };
}
/** Takes the hollow out of the flat ground and gives the bridges their roadway and sidewalks. */
export function makeRoom(land: Ground, h: Hollow): void {
  const road = inter(land.road, h.over); land.road = dropSmall(union(diff(land.road, h.mask), road), 1);
  for (const k of ['sidewalk', 'plaza', 'grass', 'lot', 'boardwalk', 'pool', 'lake'] as const) land[k] = dropSmall(diff(land[k], h.mask), 0.5, 0.01);
  land.sidewalk = union(land.sidewalk, dropSmall(diff(h.over, land.road), 0.3));
}
