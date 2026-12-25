/**
 * The southern and western edge of Canoe Landing Park: grass where streets.json has paving. The map draws no surface between the paths there, so streets.ts filled it with pavement, and the
 * lawns of yards.ts lie 3 mm above it. On flat ground that is enough; on the terraces of src/shared/canoe-ground.ts the pavement came through on 1,300 m² of the banks.
 *
 *   bun tools/data/canoe-banks.ts [--dry]
 *
 * Where the grass ends: read from Ontario's air photo SCOOP 2023 (OGL–Ontario). The paths through it keep their width, and so does the strip beside Lake Shore Boulevard where people
 * walk here (in reality the grass there goes on to the kerb).
 *
 * Runs after streets.ts and yards.ts, before extras.ts. Does nothing the second time.
 */
import type { StreetsFile } from '../../src/shared/city-types.ts';
import { baked } from '../lib/where.ts';
import { buffer, diff, dropSmall, inter, polySet, polysToSet, r2, setArea, tidy, toPolys, type Line } from './streets-geom.ts';

/** Around all the banks; the southern edge west of the ramp is the middle of the path there. */
const BANKS: Line = [
  -1544.6, 485.5, -1528, 485, -1511.6, 551.4, -1509, 554.8, -1475, 555.6, -1459, 554.8, -1414, 553.9, -1385, 554.4, -1352.2, 555.6, -1262.5, 559.6, -1262.5, 560.6, -1352.2, 560.6, -1352.2, 566, -1382, 569, -1406, 574.5, -1420, 578,
  -1440, 571, -1466, 574, -1544.6, 573,
];
/** Half the width of the southern path, wider than the map's line says. */
const PATH = 1.9, SOUTH = 555;

const at = baked('streets.json'), s = (await Bun.file(at).json()) as StreetsFile, box = (r: readonly number[]): boolean => { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (let i = 0; i < r.length; i += 2) { a = Math.min(a, r[i]!); c = Math.max(c, r[i]!); b = Math.min(b, r[i + 1]!); d = Math.max(d, r[i + 1]!); } return c > -1545 && a < -1262 && d > 485 && b < 578; };
const ways = s.walkEdges.flatMap((e) => { const a = s.walkNodes[e.a]!, b = s.walkNodes[e.b]!, l = [a.x, a.z, b.x, b.z]; return box(l) ? [buffer([l], Math.max(e.width / 2, e.kind === 2 && a.z > SOUTH && b.z > SOUTH && a.x < -1400 && Math.abs(b.x - a.x) > Math.abs(b.z - a.z) ? PATH : 0), 'round')] : []; });
const want = diff(polySet([[BANKS]]), ...ways); let paved = 0;
const grown: ReturnType<typeof inter>[] = [];
s.sidewalk = s.sidewalk.flatMap((p) => { if (!box(p.outer)) return [p]; const old = polysToSet([p]), hit = dropSmall(tidy(inter(old, want), 0.02), 4, 0.5); if (setArea(hit) < 4) return [p]; grown.push(hit); paved += setArea(hit); return toPolys(diff(old, hit)).map((q) => ({ ...p, outer: q.outer.map(r2), holes: (q.holes ?? []).map((h) => h.map(r2)) })); }); // (holes stay even when there are none, as in the file)
const lawns = grown.flatMap((g) => toPolys(g)).map((q) => ({ outer: q.outer.map(r2), ...(q.holes?.length ? { holes: q.holes.map((h) => h.map(r2)) } : {}) })); s.grass.push(...lawns);
console.log(`canoe-banks: ${lawns.length} pieces of grass instead of paving, ${paved.toFixed(0)} m²`);
if (lawns.length && !process.argv.includes('--dry')) await Bun.write(at, JSON.stringify(s));
