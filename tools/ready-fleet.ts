/**
 * Builds every vehicle once for everybody: how it looks from a few steps away goes into one file, which every visitor needs, and its finest shape into one of its own, for whoever stands beside it. Started by
 * tools/lib/ready.ts:
 *   bun tools/ready-fleet.ts <folder>
 */
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { asPage } from './lib/as-page.ts';

const folder = process.argv.at(-1)!; await asPage('#sheet=toronto');
const { materialTable } = await import('../src/core/materials.ts'), { BIKE_IDS, buildVehicle, VEHICLE_IDS } = await import('../src/models/vehicles/index.ts'), { packGeo, sameParts } = await import('../src/world/pack.ts'), { Crate } = await import('../src/shared/dense.ts'), { isFine, outline, packShape } = await import('../src/world/ready-shapes.ts');
const fleet = [...VEHICLE_IDS, ...BIKE_IDS].map((id) => { const { lods, ...v } = buildVehicle(id); return { v, lods: lods.filter((g, i) => g !== lods[i - 1]).map(packGeo) }; }), mats = materialTable(), fine = (m: number): boolean => isFine(mats[m]!); for (const { v, lods } of fleet) for (const p of lods.slice(1)) sameParts(v.id, p, lods[0]!);
mkdirSync(join(folder, 'fine'), { recursive: true }); const base = new Crate(); let sum = 0; base.note({ mats, models: fleet.map(({ v, lods }) => ({ v, fine: lods.length > 1 ? outline(lods[0]!) : null, others: Math.max(1, lods.length - 1) })) });
for (const [i, { lods }] of fleet.entries()) { for (const p of lods.length > 1 ? lods.slice(1) : lods) { const c = new Crate(); packShape(c, p, fine); base.add(c.bytes); } if (lods.length > 1) { const c = new Crate(); packShape(c, lods[0]!, fine); const all = new Crate(); all.add(c.bytes); const z = gzipSync(all.bytes, { level: 9 }); sum += z.length; await Bun.write(join(folder, `fine/${i}.bin`), z); } }
const z = gzipSync(base.bytes, { level: 9 }); await Bun.write(join(folder, 'base.bin'), z); console.log(`vehicles: ${fleet.length} models, base.bin ${(z.length / 1e6).toFixed(2)} MB, their finest shapes ${(sum / 1e6).toFixed(2)} MB`); process.exit(0);
