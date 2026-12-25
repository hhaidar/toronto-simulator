/**
 * King and Widmer: a strip of the Hyatt Regency, 8 m long and 2.4 m thick, stood alone on the ground, because the part behind it is a covered driveway. It belongs above the
 * driveway like that part. Run it before supports.ts, which gives it its columns: bun tools/data/widmer.ts. The second time there is nothing to do.
 */
import { join } from 'node:path';
import type { BuildingsFile } from '../../src/shared/city-types.ts';

const file = join(import.meta.dir, '../../public/data/buildings.json'), city = (await Bun.file(file).json()) as BuildingsFile; let n = 0;
for (const b of city.buildings) {
  if (b.osm !== 'w61429677' || b.y0 !== 0 || b.y1 >= 14.5) continue; const x = b.outer.filter((_, i) => i % 2 === 0);
  if (Math.min(...x) > -818 && Math.max(...x) < -808) { b.y0 = 6.34; b.tier = 1; n++; }
}
if (n) await Bun.write(file, JSON.stringify(city)); console.log(n ? 'one strip lifted above the driveway' : 'nothing to do');
