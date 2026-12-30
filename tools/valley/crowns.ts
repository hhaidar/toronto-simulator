/**
 * The trees of the gardens and yards between downtown and the Don Valley. The City's inventory, which streets.ts reads, knows the trees on public land; its survey of single trees (place and height, from the air)
 * has those behind the houses too: the big ones of South Rosedale, the back yards of Cabbagetown, the lawns between the towers. In downtown tools/data/yards.ts plants them from the same survey.
 *
 *   SHEET=east bun tools/valley/crowns.ts [--dry]        after settle.ts and before clear.ts. Running it again changes nothing.
 *
 * Left out: what stands where the woods of the valley grow (woods.ts), and places that the satellite of August 2026 sees without green, because something has been built there since.
 */
import { join } from 'node:path';
import type { BuildingsFile, StreetsFile } from '../../src/shared/city-types.ts';
import { beyond } from '../../src/shared/core.ts';
import { WORLD } from '../../src/shared/geo-ref.ts';
import { VALLEY } from '../../src/shared/valley.ts';
import { CELL, PLANT, WOODS_V } from '../../src/shared/wild.ts';
import { hash2 } from '../../src/sim/util.ts';
import { cityTrees } from '../data/region-trees.ts';
import type { Frame } from '../data/region-frame.ts';
import { Field, offset, PointGrid, polysToSet, r2, union } from '../data/streets-geom.ts';
import { walls } from '../data/streets-ground.ts';
import { greenNow } from '../data/yards.ts';
import { baked } from '../lib/where.ts';

if (!VALLEY) throw new Error('only for SHEET=east');
const path = baked('streets.json'), s = (await Bun.file(path).json()) as StreetsFile, built = (await Bun.file(baked('buildings.json')).json()) as BuildingsFile, N = s.walkNodes, region = join(import.meta.dir, '../../data/raw/region');
const f: Frame = { x0: WORLD.minX, z0: WORLD.minZ, cell: 4, w: Math.ceil(WORLD.sizeX / 4), h: Math.ceil(WORLD.sizeZ / 4) }, now = await greenNow(f), green = (x: number, z: number): number => { const i = Math.floor((x - f.x0) / f.cell), j = Math.floor((z - f.z0) / f.cell); return i < 0 || j < 0 || i >= f.w || j >= f.h ? -1 : (now[j * f.w + i]! - 128) / 127; };
const stand = new PointGrid<number>(12); for (const t of s.trees) stand.add(t[0], t[1], t[4]); const things = new PointGrid<number>(4); for (const q of s.furniture) things.add(q[1], q[2], 0); for (const l of s.lamps) things.add(l[0], l[1], 0);
const wild = new PointGrid<number>(8); { const v = new DataView(await Bun.file(baked('woods.bin')).arrayBuffer()); if (v.getUint32(0, true) !== WOODS_V) throw new Error('another kind of woods.bin'); const cells = v.getUint32(4, true); let o = 12 + cells * 8;
  for (let c = 0; c < cells; c++) { const i = v.getInt16(12 + c * 8, true), j = v.getInt16(14 + c * 8, true), n = v.getUint16(16 + c * 8, true); for (let k = 0; k < n; k++, o += 4) { const kind = v.getUint8(o + 3) >> 5; if (kind < PLANT.shrub || kind === PLANT.young) wild.add((i + (v.getUint8(o) + 0.5) / 256) * CELL, (j + (v.getUint8(o + 1) + 0.5) / 256) * CELL, 0); } } }
const firm = new Field(union(offset(polysToSet(s.road), 0.7), offset(polysToSet([...s.lot, ...s.plaza, ...s.boardwalk, ...s.pool, ...s.lake, ...(s.sand ?? [])]), 0.3), offset(polysToSet(s.decks.map((d) => d.poly)), 1))), solid = new Field(walls(built)), rails = Field.lines(s.rail);
const ways = new Map<number, Field>(); for (const w of [...new Set(s.walkEdges.map((e) => Math.round(e.width * 2) / 2))]) ways.set(w, Field.lines(s.walkEdges.filter((e) => Math.round(e.width * 2) / 2 === w).map((e) => [N[e.a]!.x, N[e.a]!.z, N[e.b]!.x, N[e.b]!.z])));
const onWay = (x: number, z: number): boolean => { for (const [w, l] of ways) if (l.near(x, z, w / 2 + 0.35).d < w / 2 + 0.35) return true; return false; };
const all = await cityTrees(region), was = s.trees.length; let grown = 0, wood = 0, close = 0, bare = 0;
for (let i = 0; i < all.length; i += 3) {
  const x = all[i]!, z = all[i + 1]!, h = Math.min(26, all[i + 2]!); if (h < 3 || x < WORLD.minX || x > WORLD.maxX || z < WORLD.minZ || z > WORLD.maxZ || beyond(x, z) > 0) continue; if (wild.any(x, z, 4.6)) { wood++; continue; } if (green(x, z) < 0.17) { bare++; continue; }
  if (stand.any(x, z, 3.6)) { grown++; continue; } if (firm.inside(x, z) || solid.inside(x, z) || rails.near(x, z, 4).d < 4 || things.any(x, z, 1) || onWay(x, z)) { close++; continue; } const wall = solid.near(x, z, 6).d; if (wall < 1.2) { close++; continue; }
  const kin = stand.nearest(x, z, 60), t = hash2(Math.round(x * 5), Math.round(z * 5)), kind = t < 0.5 && kin ? kin.v : Math.floor(t * 9.99) % 5; s.trees.push([r2(x), r2(z), Math.round(h * 10) / 10, Math.round(Math.min(6.5, 0.32 * h, Math.min(6, wall) + 1.6) * 10) / 10, kind as StreetsFile['trees'][number][4]]); stand.add(x, z, kind);
}
console.log(`${s.trees.length - was} trees in gardens and yards from the City's survey, beside ${was} that were there; ${grown} of the survey were known, ${wood} stand in the woods, ${close} in the way of something, ${bare} where nothing is green any more`);
if (!process.argv.includes('--dry')) await Bun.write(path, JSON.stringify(s));
