/**
 * Gould Street from the Student Learning Centre to Bond Street and the end of Victoria Street are for people on foot, all on one level since the summer of 2020: paving stones from
 * wall to wall, benches and tables, no carriageway. OpenStreetMap has the outline; the ground of streets.json still had the old road with its kerbs. This takes the road out, paves
 * the outline, lets the trees be as tall as on the photograph of October 2026, sets benches and tables, leads some ways across, and takes away the posts under the corner of
 * The Image Centre, which hangs free. A second run changes nothing.
 *
 *   bun tools/data/gould-street.ts [--dry]        after streets.ts, supports.ts and lane-clear.ts, before footholds.ts
 *
 * Outlines: © OpenStreetMap contributors (ODbL), ways 74266623 and 74266626. Guesses: where exactly benches and tables stand.
 */
import { DOWNTOWN } from '../../src/shared/sheets.ts';
import type { Poly, StreetsFile } from '../../src/shared/city-types.ts';
import { flags } from '../lib/browser.ts';
import { baked } from '../lib/where.ts';
import { diff, inter, polysToSet, polySet, setArea, shoelace, tidy, toPolys, union } from './streets-geom.ts';
if (!DOWNTOWN) { console.log('only for the downtown map'); process.exit(0); }

const GOULD = [364.8, -1111.93, 364.8, -1109.27, 400.64, -1108.86, 402.28, -1111.28, 408.6, -1111.17, 414.64, -1111.06, 451.74, -1110.4, 453.21, -1110.37, 453.95, -1107.07, 494.84, -1106.94, 498.67, -1108.62, 499.8, -1108.63, 499.8, -1126.48, 489.48, -1126.5, 489.5, -1132, 489.45, -1134.45, 476.87, -1134.45, 476.85, -1132.54, 423.52, -1132.77, 411.95, -1130.69, 402.56, -1128.8, 364.8, -1128.28];
const VICTORIA = [400.64, -1108.86, 400.63, -1075.16, 400.62, -1037.6, 413.4, -1037.6, 417.38, -1041.93, 424.05, -1041.91, 424.03, -1074.83, 414.63, -1074.44, 414.64, -1111.06, 408.6, -1111.17, 402.28, -1111.28];
const path = baked('streets.json'), s = (await Bun.file(path).json()) as StreetsFile & { pillars?: number[][] }, area = union(polySet([[GOULD]]), polySet([[VICTORIA]]));
const size = (l: Poly[]): number => l.reduce((a, p) => a + Math.abs(shoelace(p.outer)) - (p.holes ?? []).reduce((b, h) => b + Math.abs(shoelace(h)), 0), 0), before = size(s.road);
const roads = polysToSet(s.road), cut = inter(roads, area), gone = setArea(cut);
if (gone > 5) {
  s.road = toPolys(diff(roads, area)); if (Math.abs(before - gone - size(s.road)) > 2) throw new Error(`Gould Street: the road changed elsewhere, ${before.toFixed(0)} - ${gone.toFixed(0)} is not ${size(s.road).toFixed(0)}`); const walk = s.sidewalk.map((p) => ({ p, hit: setArea(inter(polysToSet([p]), area)) })); s.sidewalk = walk.flatMap(({ p, hit }) => (hit < 0.02 ? [p] : toPolys(tidy(diff(polysToSet([p]), area), 0.02, 0.2))));
  s.plaza.push(...toPolys(diff(area, polysToSet(s.plaza))));
}
// the trees of both rows
let grown = 0; for (const t of s.trees) if (t[0]! > 420 && t[0]! < 498 && ((t[1]! < -1125.4 && t[1]! > -1126.6) || (t[1]! < -1110 && t[1]! > -1114)) && t[2]! < 7) { const k = Math.abs(Math.sin(t[0]! * 12.9)) ; t[2] = Math.round((7.6 + 1.9 * k) * 10) / 10; t[3] = Math.round((2.6 + 0.7 * k) * 10) / 10; grown++; }
for (const [x, z, h, r, kind] of [[435.4, -1126, 8.8, 3, 2], [453.4, -1125.9, 8.4, 2.9, 2], [473.8, -1126, 9.1, 3.2, 2], [480.6, -1125.9, 8.1, 2.8, 4], [494.6, -1125.8, 8.6, 3, 2]] as const) if (!s.trees.some((t) => Math.hypot(t[0]! - x, t[1]! - z) < 1)) s.trees.push([x, z, h, r, kind]);
// benches turned to the street and to the pond, tables in front of the library
type Thing = StreetsFile['furniture'][number]; const N = 0, S = Math.PI, things: Thing[] = [];
for (const x of [426.4, 432.8, 444.2, 450.4, 456.2, 463.4, 470.6, 477.4, 487.6]) things.push(['bench', x, -1126.7, S]); for (const x of [458.2, 466.4, 474.9, 481.6, 487.2]) things.push(['bench', x, -1111.9, N]);
for (const [x, z, yaw] of [[415.4, -1104.4, -Math.PI / 2], [411.9, -1092.4, -Math.PI / 2], [411.9, -1080.6, -Math.PI / 2], [425.4, -1113.9, S], [441.8, -1113.6, S], [403.2, -1100, -Math.PI / 2], [403.2, -1066, -Math.PI / 2], [403.2, -1052, -Math.PI / 2], [411.4, -1147.2, Math.PI / 2], [411.4, -1162.4, Math.PI / 2], [409.2, -1190, Math.PI / 2]] as const) things.push(['bench', x, z, yaw]);
for (const [x, z, yaw] of [[372.4, -1126.2, 0.3], [378, -1125.8, -0.2], [384.8, -1126.4, 0.5], [420.8, -1128.9, 0.1], [427.6, -1130, -0.4], [434.4, -1129.2, 0.25], [456, -1129.6, 0.2], [462.8, -1130.2, -0.3], [404.6, -1060.5, 0.2], [404.4, -1046.6, 0.5]] as const) things.push(['picnic_table', x, z, yaw]); for (const [x, z] of [[446.6, -1126.4], [470.2, -1112], [409.8, -1134]] as const) things.push(['bin', x, z, 0, 2]);
things.push(['hotdog_cart', 396.6, -1111.3, N]); // one stood at this corner on 15 October 2025 (photograph "TMU Student Learning Centre 2025")
let set = 0; for (const t of things) if (!s.furniture.some((f) => f[0] === t[0] && Math.hypot(f[1] - t[1], f[2] - t[2]) < 0.4)) { s.furniture.push(t); set++; }
// ways down the middle and across: Yonge Street end, corner of Victoria Street, Bond Street end
const near = (x: number, z: number): number => { let b = -1, d = 14; s.walkNodes.forEach((n, i) => { const q = Math.hypot(n.x - x, n.z - z); if (q < d) { d = q; b = i; } }); return b; }, WAYS = [[372, -1118.6], [390, -1118.6], [407, -1118.6], [424, -1119.2], [442, -1119.4], [460, -1119.4], [478, -1119.4], [494, -1119.2]] as const;
let ways = 0; if (!s.walkNodes.some((n) => Math.hypot(n.x - WAYS[3][0], n.z - WAYS[3][1]) < 0.1)) {
  const first = s.walkNodes.length, link = (a: number, b: number): void => { if (a >= 0 && b >= 0 && a !== b) { s.walkEdges.push({ a, b, kind: 0, width: 4.5 }); ways++; } }, sides = WAYS.map(([x]) => [near(x, -1125), near(x, -1113)]), down = near(406, -1046);
  for (const [x, z] of WAYS) s.walkNodes.push({ x, z }); WAYS.forEach((_, i) => { if (i) link(first + i - 1, first + i); for (const n of sides[i]!) link(first + i, n); });
  const v = s.walkNodes.length; for (const z of [-1104, -1084, -1064, -1046]) s.walkNodes.push({ x: 407, z }); link(first + 2, v); for (let i = 1; i < 4; i++) link(v + i - 1, v + i); link(v + 3, down);
}
// through the two arches of Kerr Hall and round the lawn of the Quad (ways 793070002, 868926443, 900926533, 900926534)
const ROUND = [[483, -1164.9], [477.1, -1169.8], [472.3, -1180.9], [470.1, -1196.2], [472, -1213.1], [476.1, -1228.7], [485.2, -1248.6], [496, -1259.5], [505.4, -1262.7], [516.3, -1260.6], [527.4, -1255.4], [540.3, -1242.2], [545.6, -1226.5], [545.4, -1213.2], [542.8, -1193.4], [539, -1180.6], [533.3, -1169.9], [525.9, -1164.3], [512.1, -1162], [495.6, -1161.9]] as const;
if (!s.walkNodes.some((n) => Math.hypot(n.x - 483.1, n.z + 1142) < 0.1)) {
  const first = s.walkNodes.length, link = (a: number, b: number, width = 3): void => { if (a >= 0 && b >= 0) { s.walkEdges.push({ a, b, kind: 2, width }); ways++; } }, a = near(483.1, -1125), b = near(526, -1125); for (const [x, z] of ROUND) s.walkNodes.push({ x, z }); ROUND.forEach((_, i) => link(first + i, first + ((i + 1) % ROUND.length)));
  const w = s.walkNodes.length; s.walkNodes.push({ x: 483.1, z: -1142 }, { x: 525.95, z: -1142 }); link(a, w); link(w, first); link(b, w + 1); link(w + 1, first + 17);
}
const posts = s.pillars?.length ?? 0; if (s.pillars) s.pillars = s.pillars.filter(([x, z]) => !(x! > 489 && x! < 495.5 && z! > -1108 && z! < -1090));
console.log(`Gould Street: ${gone.toFixed(0)} m² of road paved, ${grown} trees grown, ${set} benches and tables, ${ways} ways, ${posts - (s.pillars?.length ?? 0)} posts taken away; road ${s.road.length}, sidewalk ${s.sidewalk.length}, plaza ${s.plaza.length}`);
if (flags().f.dry !== 'true') await Bun.write(path, JSON.stringify(s));
