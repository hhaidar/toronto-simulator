/**
 * Lanes and footpaths that the build has laid out once for everybody (tools/ready-ways.ts), since it takes a core of a fast computer seven seconds and comes out the same every time. Left out of the file is what
 * follows quickly from the rest, from the streets and from the walls that the page knows anyway: `openWays` puts it back.
 */
import { wallsOf } from './flocks.ts';
import { bendTables } from './traffic.ts';
import type { StreetsFile } from '../shared/city-types.ts';
import { openLists } from '../shared/lists.ts';
import { Net } from './lanes.ts';
import type { PackedSim } from './prebuilt.ts';
import { Mask } from './util.ts';
import { Walk } from './walk.ts';

/** Everybody who lives here comes from this number. */ export const SEED = 1834;
const WALK = ['ux', 'uz', 'len', 'wl', 'wall', 'things', 'cellS', 'cellE', 'cellD', 'adjS', 'adjE', 'overS', 'overL', 'over0', 'over1', 'overU'] as const, NET = ['ds', 'p0', 'cx', 'cz', 'cr'] as const;
type Rings = readonly number[][];
const filled = (rings: Rings, cell = 0.5): Mask => { const m = new Mask(cell); for (const outer of rings) m.fill({ outer }); return m; };
/** The fields stay, empty: an object that gets many of them later on is half as fast. */
const without = <T extends object>(o: T, names: readonly string[]): T => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, names.includes(k) ? null : v])) as T;
/** `solid`: all outlines nobody walks through; `tables`: those of patios, which are in nobody's way but that of people. */
export function thinned(q: PackedSim, solid: Rings, tables: Rings): PackedSim {
  const walls = filled(solid), rest = (m: object, more?: Rings): Mask => { const own = Mask.again({ ...m } as Mask).copy(); own.without(walls); if (more) own.without(filled(more)); return own.tight(); }, { len, full } = q.net, h = q.haunts;
  return { ...q, road: null as never, noGo: rest(q.noGo, tables), bends: null as never, haunts: h && { ...h, tall: null as never, walls: null as never, low: rest(h.low) }, net: { ...without(q.net, NET), full: full.map((v, i) => (v === len[i] ? 0 : v)) }, walk: without(q.walk, WALK) };
}

/** Steps to a metre, or to whatever else is counted, that are enough; the others stay exact. Cars look where two places of a lane next to each other point, so these are as fine as they are in memory. */
const STEPS: [RegExp, number][] = [[/^net\.[XZ]$/, 1024], [/^net\.Y$/, 512], [/^net\.V$/, 64], [/^net\.cf|^net\.xh|^net\.waitS$/, 128], [/^net\.(laneW|besideGap|lead)$/, 512], [/^walk\.(X|Z|k0|k1)$/, 256], [/^walk\.(obX|obZ|obR|bl|lo|hi)$/, 128], [/^(trams|rails)\.\d+\.(x|z|up)$/, 1024], [/^posts\.(x|z|yaw)$/, 512]];
export const stepsOf = (way: string): number | null => STEPS.find(([re]) => re.test(way))?.[1] ?? null;

/** `road`: the asphalt of streets.json; `solid` as above. */
export async function openWays(file: Uint8Array<ArrayBuffer>, road: Promise<StreetsFile['road']>, solid: Promise<{ solid: Rings; tables: Rings }>): Promise<PackedSim> {
  const q = openLists<PackedSim>(file), as = <T extends object>(kind: { prototype: T }, from: object): T => Object.setPrototypeOf(from, kind.prototype) as T, net = as(Net, q.net); net.again(); q.bends = bendTables(net);
  const tar = new Mask(0.5); for (const p of await road) tar.fill(p); q.road = tar.tight() as never; const { solid: rings, tables } = await solid, walls = filled(rings), noGo = as(Mask, q.noGo).plus(walls), h = q.haunts; for (const outer of tables) noGo.fill({ outer }); noGo.tight();
  if (h) { h.low = as(Mask, h.low).plus(walls).tight(); h.tall = filled(rings, 1).tight(); h.walls = wallsOf(rings); } as(Walk, q.walk).again([...rings, ...tables], net); return q;
}
