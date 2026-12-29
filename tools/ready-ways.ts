/**
 * Lays out the lanes and footpaths of the whole map once for everybody (src/sim/ways.ts). It needs to know what stands where, so it runs after tools/ready.ts has raised the parts, started by tools/lib/ready.ts:
 *   bun tools/ready-ways.ts <folder of the first part> <folder of the second> <folder>
 */
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { asPage } from './lib/as-page.ts';
import { packLists } from './lib/lists.ts';
import type { Outlines } from './ready.ts';

const folder = process.argv.at(-1)!, parts = process.argv.slice(2, -1); if (parts.length < 2) throw new Error('where are the parts, and where to?'); await asPage('#sheet=toronto');
const { layWays, patioWalls } = await import('../src/sim/lay-ways.ts'), { packSim } = await import('../src/sim/prebuilt.ts'), { SEED, stepsOf, thinned } = await import('../src/sim/ways.ts'), { HALVES } = await import('../src/shared/halves.ts'), { fetchLines } = await import('../src/shared/lines.ts');
const { Fences } = await import('../src/world/fences.ts'), { fetchHomes } = await import('../src/world/homes.ts'), { fetchMetro, Metro } = await import('../src/app/metro.ts'), { Mask } = await import('../src/sim/util.ts');

// the same outlines in the same order as in src/app/world.ts
const own = await Promise.all(parts.map(async (p, k) => { const o = (await Bun.file(join(p, 'outlines.json')).json()) as Outlines, { dx, dz } = HALVES[k]!; return Object.fromEntries(Object.entries(o as unknown as Record<string, number[][]>).map(([n, l]) => [n, dx || dz ? l.map((r) => r.map((v, i) => v + (i & 1 ? dz : dx))) : l])) as unknown as Outlines; }));
const [parking, fences, homes, line] = await Promise.all([fetchLines<import('../src/shared/parking-types.ts').ParkingFile>('/data/parking.json').catch(() => null), Fences.load(), fetchHomes(), fetchMetro()]);
const solid = [...own.flatMap((o) => o.houses), ...own.flatMap((o) => o.marks), ...own.flatMap((o) => o.tops), ...own.flatMap((o) => o.ground), ...(parking?.garages.map((g) => g.ring) ?? []), ...own[0]!.below, ...(fences?.outlines() ?? []), ...(homes?.yards ?? []), ...(line ? new Metro(line, SEED).outlines : [])];

const made = await layWays(SEED, Promise.resolve(solid));
{ // where animals live and how far one can see, on the map as the page has it in the end: src/app/world.ts
  const { readyStreets, addParking } = await import('../src/world/streets-ready.ts'), { fetchAllYards } = await import('../src/world/yards.ts'), { addTables } = await import('../src/shared/patio-tables.ts'), { fetchLand } = await import('../src/shared/joined-land.ts'), { LAND_PATH, setLand } = await import('../src/shared/rise.ts'), { Wildlife } = await import('../src/sim/wildlife.ts'), { Ctx } = await import('../src/sim/ctx.ts'), { sightOf } = await import('../src/sim/trains.ts'), { atOnce } = await import('../src/shared/breathe.ts');
  const [streets, buildings, patios, yards, land] = await Promise.all([fetchLines<import('../src/shared/city-types.ts').StreetsFile>('/data/streets.json'), fetchLines<import('../src/shared/city-types.ts').BuildingsFile>('/data/buildings.json'), fetchLines<import('../src/shared/patios-types.ts').PatiosFile>('/data/patios.json').catch(() => null), fetchAllYards(), fetchLand(LAND_PATH)]);
  setLand(land); readyStreets(streets, buildings, yards); if (parking) addParking(streets, parking); if (patios) addTables(patios, streets.furniture); const ctx = new Ctx(streets, made.road, solid), wild = new Wildlife(streets, ctx, solid, SEED, false); made.sights = { streets: ctx.open, rails: sightOf(streets) }; atOnce(wild.lay(streets, solid, SEED)); made.haunts = wild.haunts;
}
const sizes: [string, number, number][] = [], tables = await fetchLines<import('../src/shared/patios-types.ts').PatiosFile>('/data/patios.json').then(patioWalls).catch(() => []), file = packLists(thinned(packSim(made), solid, tables), stepsOf, (way, from, to) => sizes.push([way, from, to]), [Mask]), small = gzipSync(file, { level: 9 });
if (process.env.SIZES) for (const [way, from, to] of sizes.sort((a, b) => b[2] - a[2]).slice(0, 40)) console.log(way.padEnd(24), (from / 1e3).toFixed(0).padStart(7), '→', (to / 1e3).toFixed(0).padStart(5), 'KB');
mkdirSync(folder, { recursive: true }); await Bun.write(join(folder, 'ways.bin'), small);
console.log(`lanes and footpaths: ${made.net.n} lanes, ${made.walk.nE} footpaths between ${solid.length} outlines, ${(small.length / 1e6).toFixed(2)} MB`); process.exit(0);
