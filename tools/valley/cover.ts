/**
 * No crack beside a bridge of the Don Valley sheet. The outlines of the bridges are laid before the roads are widened and the pavements closed, and what comes later hangs over the valley without a floor.
 * Here everything paved that lies over ground below the streets gets one; narrow slits between two pieces are paved; and where a low road is the pavement itself, the street above it goes.
 *
 *   SHEET=valley bun tools/valley/cover.ts        after lane-room.ts, before trim.ts
 */
import type { StreetsFile } from '../../src/shared/city-types.ts';
import type { RiseFile } from '../../src/shared/rise.ts';
import { setValley, valley, VALLEY, type ValleyFile } from '../../src/shared/valley.ts';
import { buffer, closing, diff, dropSmall, inter, offset, polysToSet, polySet, setArea, tidy, toPolys, union, type Line, type Paths } from '../data/streets-geom.ts';
import { baked } from '../lib/where.ts';
import { hollow } from './mesh.ts';

if (!VALLEY) throw new Error('only for SHEET=valley');
/** A slit up to twice this wide is closed; so deep, metres, a low road must lie to be the pavement itself. */
const SLIT = 1.1, OWN = 0.04, /** and at most so deep to count as street beside a slit */ STEP = 0.5;
const s = (await Bun.file(baked('streets.json')).json()) as StreetsFile, rise = (await Bun.file(baked('rise.json')).json()) as RiseFile & { valley: ValleyFile }; delete rise.valley.trim; setValley(rise.valley);
const deep = hollow(valley!, 0.05), spans = union(polySet(rise.valley.spans.map((r) => [r])));
/** Outlines of the low roads where their height fits. */
const ribbons = (fits: (y: number) => boolean): Paths => { const out: Paths[] = []; for (const e of s.edges) { if (!e.elev) continue; let run: Line = []; const end = (): void => { if (run.length >= 4) out.push(buffer([run], e.width / 2 - 0.05, 'butt')); run = []; }; e.elev.forEach((y, i) => { if (fits(y)) run.push(e.pts[i * 2]!, e.pts[i * 2 + 1]!); else end(); }); end(); } return union(...out); };
const low = ribbons((y) => Math.abs(y) > OWN), foot = ribbons((y) => Math.abs(y) < STEP), open = diff(deep, spans), own = inter(low, open); let gone = 0;
for (const k of ['road', 'sidewalk'] as const) s[k] = s[k].flatMap((p) => { const q = polysToSet([p]), hit = setArea(inter(q, own)); if (hit < 0.05) return [p]; gone += hit; return toPolys(tidy(diff(q, own), 0.01, 0.05), 0.3); });
const paved = union(...(['road', 'sidewalk', 'plaza', 'lot'] as const).map((k) => polysToSet(s[k]))), slits = dropSmall(diff(inter(closing(union(paved, foot), SLIT, 'miter'), hollow(valley!, 0.25)), union(paved, spans, low)), 0.3), floor = dropSmall(union(inter(paved, open), slits), 0.05);
const asphalt = union(polysToSet(s.road), foot), walks = polysToSet(s.sidewalk); for (const p of toPolys(slits, 0.3)) { const round = offset(polysToSet([p]), 0.3); (setArea(inter(round, asphalt)) > setArea(inter(round, walks)) ? s.road : s.sidewalk).push(p); } // (what lies between two pieces of road is road)
 const more = toPolys(tidy(offset(floor, 0.12), 0.02), 0.05); rise.valley.spans.push(...more.map((p) => p.outer.map((v) => Math.round(v * 100) / 100)));
await Bun.write(baked('streets.json'), JSON.stringify(s)); await Bun.write(baked('rise.json'), JSON.stringify(rise));
console.log(`${setArea(floor).toFixed(0)} m² of pavement got a floor in ${more.length} pieces, ${setArea(slits).toFixed(1)} m² of slits closed, ${gone.toFixed(0)} m² of street taken off low roads`); process.exit(0);
