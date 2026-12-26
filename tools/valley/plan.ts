/**
 * The outline of the Don Valley for the plan of the city (src/ui/citymap.ts): everything that lies below the streets, to the metre, without the smallest pieces. `valley.plan` in rise.json.
 *
 *   SHEET=valley bun tools/valley/plan.ts        at any time after mesh.ts; a second
 */
import type { RiseFile } from '../../src/shared/rise.ts';
import { setValley, valley, VALLEY, type ValleyFile } from '../../src/shared/valley.ts';
import { closing, dropSmall, fromPath, opening, setArea, tidy } from '../data/streets-geom.ts';
import { baked } from '../lib/where.ts';
import { hollow } from './mesh.ts';

if (!VALLEY) throw new Error('only for SHEET=valley');
const rise = (await Bun.file(baked('rise.json')).json()) as RiseFile & { valley: ValleyFile }; setValley(rise.valley);
const low = dropSmall(tidy(opening(closing(hollow(valley!, 0.6), 4), 3), 1.2), 400, 900); rise.valley.plan = low.map((p) => fromPath(p).map((v) => Math.round(v)));
await Bun.write(baked('rise.json'), JSON.stringify(rise)); console.log(`${(setArea(low) / 1e6).toFixed(2)} km² of valley for the plan in ${low.length} outlines, ${rise.valley.plan.reduce((n, r) => n + r.length / 2, 0)} corners`); process.exit(0);
