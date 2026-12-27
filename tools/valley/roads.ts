/** The part of the street bake (tools/data/streets.ts) that only the Don Valley sheet has: its low roads, and the flat ground that makes room for the valley. */
import { BAND } from '../../src/shared/core.ts';
import { setLand } from '../../src/shared/rise.ts';
import type { Deck, Ground } from '../data/streets-ground.ts';
import type { Network, Survey } from '../data/streets-graph.ts';
import { buffer, diff, dropSmall, Field, inter, offset, opening, polysToSet, setArea, tidy, toPolys, union, type Paths } from '../data/streets-geom.ts';
import type { Osm } from '../data/streets-osm.ts';
import type { Poly, StreetsFile } from '../../src/shared/city-types.ts';
import { corePaths } from '../lib/core.ts';
import { baked } from '../lib/where.ts';
import { align } from './align.ts';
import { furnish, type Fittings } from './furnish.ts';
import { ledgeRoads, ledges } from './ledges.ts';
import { heights } from './heights.ts';
import { bridged, lay } from './mesh.ts';
import { pondArea, ponds } from './ponds.ts';
import { power } from './power.ts';
import { basin, rivers } from './river.ts';
import { tracks } from './tracks.ts';

/** Thickness of a street bridge, and its sidewalk beside the kerb. */
const DECK = 1.5, WALK = 2.6;
/** Where the ground is not that of the streets; and the bridges over it, sidewalks included. */
export interface Hollow { mask: Paths; over: Paths; /** where low roads run level into a crossing */ stubs: Paths; /** the hollow without what the bridges cover */ open: Field; decks: Deck[]; fittings: Fittings & Pick<StreetsFile, 'tracks' | 'power'> }

export async function lowRoads(net: Network, sv: Survey, osm: Osm, log: (s: string) => void): Promise<Hollow> {
  if (!BAND) throw new Error('the valley has no band'); setLand(await Bun.file(baked('rise.json')).json());
  const laid = align(net, sv), water = rivers(osm), still = ponds(osm), h = heights(net, osm, water), low = net.edges.filter((e) => e.elevated), flat = net.edges.filter((e) => !e.elevated && e.cls !== 'pedestrian'), paved = new Field(union(...flat.map((e) => buffer([e.pts], e.width / 2 + WALK, 'butt')))), ways = tracks(osm, low, flat, log), g = await lay(low, h.spans, water, still, ways, (x, z) => paved.inside(x, z), basin(osm));
  const  beside = inter(sv.walk, union(...flat.map((e) => buffer([e.pts], e.width / 2 + 7, 'butt')))); // (the sidewalks of a bridge as wide as the survey has them)
  // a ramp that goes down beside a bridge has the sky above it, and the bridge ends beside it
  const dips = diff(union(...low.flatMap((e) => { const out: Paths[] = []; for (let i = 1; i < e.elev!.length; i++) { const y = (e.elev![i]! + e.elev![i - 1]!) / 2; if (y > -5.4 && y < 4.4 && Math.abs(y) > 0.03) out.push(buffer([e.pts.slice(i * 2 - 2, i * 2 + 2)], e.width / 2 + 0.35, 'round')); } return out; })), union(...flat.map((e) => buffer([e.pts], e.width / 2, 'butt'))));
  const over = dropSmall(opening(diff(inter(union(...flat.map((e) => buffer([e.pts], e.width / 2 + WALK, 'butt')), offset(beside, 0.1)), g.mask), dips), 1.2, 'miter'), 3);
  const decks = toPolys(tidy(over, 0.05), 40).map((poly): Deck => ({ kind: 'bridge', poly, top: 0, thickness: DECK })); await bridged(decks.map((d) => d.poly.outer));
  log(`valley: ${laid.mains} pieces of the parkway, ${laid.ramps} ramps and low roads, ${h.off.toFixed(2)} m off the measured ground on average, steepest ${(h.steep * 100).toFixed(1)} %; ${g.triangles} triangles, ${(g.bytes / 1024).toFixed(0)} kB, ${(setArea(g.mask) / 1e6).toFixed(2)} km², ${decks.length} street bridges, ${still.length} ponds (${(pondArea(still) / 1e4).toFixed(1)} ha)`);
  const stubs = union(...low.flatMap((e) => { const out: Paths[] = []; for (let i = 1; i < e.elev!.length; i++) if (!e.elev![i] && !e.elev![i - 1]) out.push(buffer([e.pts.slice(i * 2 - 2, i * 2 + 2)], e.width / 2, 'round')); return out; }));
  // (right at the crossing itself there is no hollow, whatever the triangles of the ground do there)
  const feet = union(...low.flatMap((e) => ([0, 1] as const).flatMap((end) => { const n = net.nodes[end ? e.b : e.a]!; if (!n.ground || e.elev!.at(end ? -1 : 0)) return []; const p = end ? e.pts.slice(-4) : [e.pts[2]!, e.pts[3]!, e.pts[0]!, e.pts[1]!], dx = p[0]! - p[2]!, dz = p[1]! - p[3]!, L = Math.hypot(dx, dz) || 1, k = Math.min(1, 3 / L); return [buffer([[p[2]!, p[3]!, p[2]! + dx * k, p[3]! + dz * k]], e.width / 2, 'square')]; })));
  return { mask: diff(g.mask, feet), over, stubs, open: new Field(diff(g.mask, over)), decks, fittings: { ...furnish(net, decks), tracks: ways.map(({ open: _, ...t }) => t), power: power() } };
}
/** Takes the hollow out of the flat ground and gives the bridges their roadway and sidewalks. */
export function makeRoom(land: Ground, h: Hollow): void {
  const road = inter(land.road, h.over); land.road = dropSmall(union(diff(union(land.road, h.stubs), h.mask), road), 1);
  for (const k of ['sidewalk', 'plaza', 'grass', 'lot', 'boardwalk', 'pool', 'lake'] as const) land[k] = dropSmall(diff(land[k], h.mask, h.stubs), 0.5, 0.01);
  land.sidewalk = union(land.sidewalk, dropSmall(diff(h.over, land.road), 0.3));
  // a ledge over the slope is paved to its wall, and behind the wall grass begins
  const built = ledges(), drive = ledgeRoads(); land.road = union(land.road, drive); for (const k of ['sidewalk', 'plaza', 'grass', 'lot'] as const) land[k] = diff(land[k], k === 'sidewalk' ? drive : union(drive, built)); land.sidewalk = union(land.sidewalk, diff(built, land.road));
  land.grass = union(land.grass, diff(inter(offset(built, 12), corePaths(0)), h.mask, built, land.road, land.sidewalk, land.plaza, land.lot));
  land.sidewalk = union(land.sidewalk, diff(corePaths(0), h.mask, land.road, land.sidewalk, land.plaza, land.grass, land.lot, land.boardwalk, land.pool, land.lake)); // (scraps between the edges of all these)
}
/** Takes out what no path leads to any more: single points, and scraps of paths that the valley has cut off. */
export function pruned(walk: { nodes: { x: number; z: number }[]; edges: { a: number; b: number }[] }, least = 25): void {
  const up = walk.nodes.map((_, i) => i), root = (i: number): number => { while (up[i] !== i) { up[i] = up[up[i]!]!; i = up[i]!; } return i; }, size = new Map<number, number>(); for (const e of walk.edges) up[root(e.a)] = root(e.b);
  for (let i = 0; i < up.length; i++) { const r = root(i); size.set(r, (size.get(r) ?? 0) + 1); } const to = new Int32Array(up.length).fill(-1), keep: { x: number; z: number }[] = [];
  walk.nodes.forEach((n, i) => { if (size.get(root(i))! >= least) to[i] = keep.push(n) - 1; }); walk.edges = walk.edges.filter((e) => to[e.a]! >= 0); for (const e of walk.edges) { e.a = to[e.a]!; e.b = to[e.b]!; } walk.nodes = keep;
}
/** The last centimetres: what became a hair too wide or fell out as too small when the outlines were rounded. */
export function mended(f: Record<'road' | 'sidewalk' | 'plaza' | 'grass' | 'lot' | 'boardwalk' | 'pool' | 'lake', Poly[]>, mask: Paths): void {
  const twice = opening(inter(polysToSet(f.sidewalk), polysToSet(f.grass)), 0.02, 'miter'); if (twice.length) f.grass = toPolys(diff(polysToSet(f.grass), offset(twice, 0.03, 'miter')), 1);
  const none = opening(diff(corePaths(0), mask, ...(['road', 'sidewalk', 'plaza', 'grass', 'lot', 'boardwalk', 'pool', 'lake'] as const).map((k) => polysToSet(f[k]))), 0.02, 'miter'); f.sidewalk.push(...toPolys(none, 0.02));
  const both = inter(offset(opening(inter(polysToSet(f.sidewalk), polysToSet(f.grass)), 0.01, 'miter'), 0.05, 'miter'), polysToSet(f.sidewalk)); // (mending an outline may bring a hair of it back)
  if (both.length) f.sidewalk = f.sidewalk.flatMap((p) => { const q = polysToSet([p]); return inter(q, both).length ? toPolys(diff(q, both), 0.02) : [p]; });
}
