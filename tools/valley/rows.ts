/**
 * Trees that the map draws as a row (natural=tree_row): the orchard in the garden between the museum and the centre at Wynford Drive, eight rows with paths between them, the evergreens that keep the parkway out of it,
 * and the rows along a few streets.
 *
 *   SHEET=valley bun tools/valley/rows.ts [--dry]        after woods.ts and before clear.ts. Running it again changes nothing.
 *
 * Where the rows are: © OpenStreetMap contributors (ODbL). Guesses: how far apart the trees of a row stand, and how tall they are by now.
 */
import { TreeSpecies as SP, type BuildingsFile, type StreetsFile } from '../../src/shared/city-types.ts';
import { beyond } from '../../src/shared/core.ts';
import { VALLEY } from '../../src/shared/valley.ts';
import { hash2 } from '../../src/sim/util.ts';
import { Field, lineLen, pointAt, PointGrid, polysToSet, r2 } from '../data/streets-geom.ts';
import { walls } from '../data/streets-ground.ts';
import { loadOsm, wayLine } from '../data/streets-osm.ts';
import { baked } from '../lib/where.ts';

if (!VALLEY) throw new Error('only for SHEET=valley');
/** What a row is made of: metres between two trees, height and how much more some have, radius of the crown, species. */
interface Row { gap: number; high: number; more: number; crown: number; kind: number }
/** The serviceberries of the garden have the bark and the small oval leaves of a young elm. */ const ORCHARD: Row = { gap: 3.5, high: 4.3, more: 0.7, crown: 1.55, kind: SP.Elm };
const EVERGREEN: Row = { gap: 4.2, high: 5.4, more: 1.5, crown: 1.35, kind: SP.Spruce }, STREET: Row = { gap: 6.4, high: 7, more: 1.8, crown: 2.3, kind: SP.Linden };
/** Middle of the garden, and how far around it a row belongs to it. */ const GARDEN = { x: 1897, z: -2822, r: 62 };

const path = baked('streets.json'), s = (await Bun.file(path).json()) as StreetsFile, osm = await loadOsm(), N = s.walkNodes;
const road = new Field(polysToSet(s.road)), solid = new Field(walls((await Bun.file(baked('buildings.json')).json()) as BuildingsFile)), ways = Field.lines(s.walkEdges.filter((e) => e.kind !== 1).map((e) => [N[e.a]!.x, N[e.a]!.z, N[e.b]!.x, N[e.b]!.z]));
const stand = new PointGrid<number>(6); for (const t of s.trees) stand.add(t[0]!, t[1]!, 0);
let rows = 0, set = 0, there = 0, none = 0;
for (const w of osm.ways) {
  if (w.tags.natural !== 'tree_row') continue; const l = wayLine(osm, w), L = lineLen(l), m = pointAt(l, L / 2), like = w.tags.leaf_type === 'needleleaved' ? EVERGREEN : Math.hypot(m.x - GARDEN.x, m.z - GARDEN.z) < GARDEN.r ? ORCHARD : STREET, n = Math.max(1, Math.round(L / like.gap)); let any = false;
  for (let i = 0; i <= n; i++) {
    const p = pointAt(l, (i * L) / n), x = r2(p.x), z = r2(p.z), h = hash2(w.id % 100003, i); if (beyond(x, z) > 56) continue; any = true;
    if (stand.any(x, z, like.gap * 0.55)) { there++; continue; }
    if (road.inside(x, z) || road.near(x, z, 0.9).d < 0.9 || solid.inside(x, z) || solid.near(x, z, 1.3).d < 1.3 || ways.near(x, z, 0.9).d < 0.9) { none++; continue; }
    s.trees.push([x, z, Math.round((like.high + like.more * h) * 10) / 10, Math.round((like.crown + 0.12 * like.more * (1 - h)) * 10) / 10, like.kind]); stand.add(x, z, 0); set++;
  }
  if (any) rows++;
}
if (!process.argv.includes('--dry')) await Bun.write(path, JSON.stringify(s));
console.log(`${rows} rows of trees: ${set} trees planted, ${there} places had one, ${none} without room`);
