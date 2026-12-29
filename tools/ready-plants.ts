/**
 * Plants the whole joined map once for everybody (src/world/planting.ts) and writes down what grows in every square (src/world/plant-squares.ts). It needs to know where street trees have beds, so it runs after tools/ready.ts has
 * raised the parts, started by tools/lib/ready.ts:
 *   bun tools/ready-plants.ts <folder of the first part> <folder of the second> <folder>
 */
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { asPage } from './lib/as-page.ts';
import type { Outlines } from './ready.ts';

const folder = process.argv.at(-1)!, parts = process.argv.slice(2, -1); if (parts.length < 2) throw new Error('where are the parts, and where to?'); await asPage('#sheet=toronto');
const { HALVES } = await import('../src/shared/halves.ts'), { fetchLines } = await import('../src/shared/lines.ts'), { fetchLand } = await import('../src/shared/joined-land.ts'), { LAND_PATH, setLand } = await import('../src/shared/rise.ts'), { SEED } = await import('../src/sim/ways.ts');
const { fetchHomes } = await import('../src/world/homes.ts'), { addYards, fetchAllYards } = await import('../src/world/yards.ts'), { lookRound } = await import('../src/world/planting.ts'), { packPlants } = await import('../src/world/plant-pack.ts'), { fetchSward } = await import('../src/shared/meadow.ts');

const beds = (await Promise.all(parts.map(async (p, k) => { const { trees } = (await Bun.file(join(p, 'outlines.json')).json()) as Outlines, { dx, dz } = HALVES[k]!; return trees.map(([x, z, hx, hz, seed, ux, uz]) => ({ x: x! + dx, z: z! + dz, hx: hx!, hz: hz!, seed: seed!, ux: ux!, uz: uz! })); }))).flat();
// as in src/workers/nature.ts
const [streets, buildings, fences, homes, land] = await Promise.all([fetchLines<import('../src/shared/city-types.ts').StreetsFile>('/data/streets.json'), fetchLines<import('../src/shared/city-types.ts').BuildingsFile>('/data/buildings.json'), fetchLines<import('../src/world/fences-types.ts').FencesFile>('/data/fences.json').catch(() => null), fetchHomes(), fetchLand(LAND_PATH)]);
for (const y of await fetchAllYards()) addYards(streets, y); const go = lookRound(streets, buildings, SEED, fences, homes); setLand(land); const all = go(beds), squares = packPlants(all, await fetchSward());
mkdirSync(folder, { recursive: true }); let most = 0, sum = 0; for (const [k, b] of squares) { const z = gzipSync(b, { level: 9 }); sum += z.length; most = Math.max(most, z.length); await Bun.write(join(folder, `${k}.bin`), z); }
console.log(`plants: ${all.kinds.length} and ${all.soil.length} beds in ${squares.size} squares, ${(sum / 1e6).toFixed(2)} MB, the largest ${(most / 1e3).toFixed(0)} KB`); process.exit(0);
