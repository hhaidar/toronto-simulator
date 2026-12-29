/**
 * Puts the streets of the whole joined map in order once for everybody, as the page would do it (src/world/streets-ready.ts), and leaves out what only the ground is made of, which lies ready in squares (src/world/ready-ground.ts). Started by tools/lib/ready.ts:
 *   bun tools/ready-streets.ts <folder>
 */
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { asPage } from './lib/as-page.ts';
import type { StreetsFile } from '../src/shared/city-types.ts';

const folder = process.argv.at(-1)!; await asPage('#sheet=toronto');
const { fetchLines } = await import('../src/shared/lines.ts'), { packColumns } = await import('../src/shared/columns.ts'), { fetchAllYards } = await import('../src/world/yards.ts'), { readyStreets } = await import('../src/world/streets-ready.ts'), { split } = await import('../src/world/ready-streets.ts'), { fetchLand } = await import('../src/shared/joined-land.ts'), { LAND_PATH, setLand } = await import('../src/shared/rise.ts');
const [streets, buildings, yards, land] = await Promise.all([fetchLines<StreetsFile>('/data/streets.json'), fetchLines<import('../src/shared/city-types.ts').BuildingsFile>('/data/buildings.json'), fetchAllYards(), fetchLand(LAND_PATH)]);
const many = (k: 'things' | 'stalls'): number => yards.reduce((n, y) => n + (y?.[k].length ?? 0), 0), extra = { things: many('things'), stalls: many('stalls') }; // (counted first: the lists of all yards end up in those of the first)
setLand(land); const files = split(readyStreets(streets, buildings, yards), extra), said: string[] = []; mkdirSync(folder, { recursive: true });
for (const [name, value] of Object.entries(files)) { const b = gzipSync(packColumns(value), { level: 9 }); said.push(`${name} ${(b.length / 1e6).toFixed(2)} MB`); await Bun.write(join(folder, `${name}.bin`), b); if (process.env.SIZES) for (const [k, v] of Object.entries(value)) { const n = gzipSync(packColumns({ [k]: v }), { level: 9 }).length; if (n > 5000) console.log(`  ${name}.${k}`.padEnd(24), (n / 1e3).toFixed(0).padStart(6), 'KB'); } }
console.log(`streets: ${said.join(', ')}`); process.exit(0);
