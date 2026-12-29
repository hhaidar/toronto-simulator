/** Lanes, footpaths and places to stay for the whole map, out of its files and the outlines that nobody walks through: for a worker of the page (workers/build.ts), and for the build, which does it ahead of time (tools/ready-ways.ts). */
import type { BuildingsFile, StreetsFile } from '../shared/city-types.ts';
import { fetchLines } from '../shared/lines.ts';
import { addLandmarkTables } from '../shared/landmark-tables.ts';
import { addTables } from '../shared/patio-tables.ts';
import type { PatiosFile } from '../shared/patios-types.ts';
import { fetchThicket } from '../shared/thicket.ts';
import { layFronts } from './fronts.ts';
import { layPaths, layRoads, type Prebuilt } from './prebuilt.ts';

/** What `addTables` leaves in people's way, for whoever does not need the tables themselves. */
export function patioWalls(file: PatiosFile): number[][] { addLandmarkTables(file); return file.solid; }

export async function layWays(seed: number, solid: Promise<number[][]>, /** hears the streets as soon as they are there */ first?: (s: StreetsFile) => void): Promise<Prebuilt> {
  const shops = fetchLines<BuildingsFile>('/data/buildings.json').then(layFronts).catch(() => undefined); // without it nobody queues at the clubs
  const tables = fetchLines<PatiosFile>('/data/patios.json').catch(() => null), thicket = fetchThicket().catch(() => []);
  const streets = await fetchLines<StreetsFile>('/data/streets.json'), roads = layRoads(streets); first?.(streets); const walls = await solid, patios = await tables; if (patios) addTables(patios, streets.furniture);
  return layPaths(streets, roads, seed, walls, await shops, patios, await thicket);
}
