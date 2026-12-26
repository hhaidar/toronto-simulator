/**
 * The skyline as the Don Valley sees it. The far blocks of tools/data/buildings.ts know one height and a colour drawn by lot; the maps of downtown and of Queen's Park know the towers themselves, with their setbacks,
 * colours and storeys. Where those maps reach, their towers take the place of the blocks, at the height above the sea at which they really stand.
 *
 *   SHEET=valley bun tools/valley/skyline.ts            after tools/data/buildings.ts and tools/valley/lie.ts; may run again and again
 */
import type { BuildingRec, BuildingsFile } from '../../src/shared/city-types.ts';
import { framed, toLatLon, toWorld, WORLD } from '../../src/shared/geo-ref.ts';
import { riseAt, setLand, type RiseFile } from '../../src/shared/rise.ts';
import { SHEETS, type Sheet } from '../../src/shared/sheets.ts';
import type { HorizonFile } from '../../src/world/horizon.ts';
import { baked } from '../lib/where.ts';

/** Lower ones are hidden behind the others and the trees; caps and railings thinner than that nobody sees. */
const TALL = 52, THIN = 2.5;
const read = async <T>(f: string): Promise<T> => (await Bun.file(f).json()) as T, r1 = (v: number): number => Math.round(v * 10) / 10, clamp = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v));
const own = await read<RiseFile>(baked('rise.json')); setLand(own);
/** What the picture adds to everything out there: the land at the nearest edge of the sheet, above the sea. */
const edge = (x: number, z: number): number => own.base + riseAt(clamp(x, WORLD.minX, WORLD.maxX), clamp(z, WORLD.minZ, WORLD.maxZ));

const file = await read<HorizonFile>(baked('horizon.json')), maps: Sheet[] = [SHEETS.downtown, SHEETS.queenspark], within = (s: Sheet, x: number, z: number): boolean => { const [a, b] = framed(s, ...toLatLon(x, z)); return a > s.minX && a < s.maxX && b > s.minZ && b < s.maxZ; };
const mid = (o: readonly number[]): [number, number] => { let x = 0, z = 0; for (let i = 0; i < o.length; i += 2) { x += o[i]!; z += o[i + 1]!; } return [(2 * x) / o.length, (2 * z) / o.length]; };
const rest = file.blocks.filter((b) => !b.as && !maps.some((s) => within(s, ...mid(b.outer)))), towers: HorizonFile['blocks'] = [];
for (const [k, s] of maps.entries()) {
  const at = `public/data/${s.folder}`, land = await read<RiseFile>(`${at}rise.json`), list = (await read<BuildingsFile>(`${at}buildings.json`)).buildings, [ox, oz] = toWorld(s.lat0, s.lon0), a = ((s.bearing - SHEETS.valley.bearing) * Math.PI) / 180, c = Math.cos(a), d = Math.sin(a);
  const lift = (x: number, z: number): number => { const u = clamp((x - s.minX) / land.cell, 0, land.cols - 1.001), v = clamp((z - s.minZ) / land.cell, 0, land.rows - 1.001), i = Math.floor(u), j = Math.floor(v), p = u - i, q = v - j, h = (m: number, n: number): number => land.cm[(j + n) * land.cols + i + m]! / 100; return land.base + (h(0, 0) * (1 - p) + h(1, 0) * p) * (1 - q) + (h(0, 1) * (1 - p) + h(1, 1) * p) * q; };
  for (const b of list) {
    if (b.y1 < TALL || b.y1 - b.y0 < THIN || b.name === 'CN Tower') continue; const [mx, mz] = mid(b.outer), outer = b.outer.map((_, i) => { const x = b.outer[i & ~1]!, z = b.outer[i | 1]!; return r1(i & 1 ? oz + x * d + z * c : ox + x * c - z * d); }), [x, z] = mid(outer);
    if (maps.slice(0, k).some((m) => within(m, x, z)) || (x > WORLD.minX - 40 && z > WORLD.minZ - 40 && x < WORLD.maxX && z < WORLD.maxZ)) continue; const up = lift(mx, mz) - edge(x, z);
    towers.push({ outer, y1: r1(b.y1 + up), wall: b.wall, as: { y0: b.y0 < 1 ? Math.min(0, r1(up)) : r1(b.y0 + up), style: b.style, glass: b.glass, trim: b.trim, floorH: b.floorH, bayW: b.bayW, balcony: b.balcony, seed: b.seed, use: b.use } satisfies Partial<BuildingRec> });
  }
}
file.blocks = [...rest, ...towers]; const text = JSON.stringify(file); await Bun.write(baked('horizon.json'), text);
console.log(`skyline: ${rest.length} plain blocks and ${towers.length} parts of real towers, ${file.blocks.reduce((n, b) => n + b.outer.length / 2, 0)} walls, ${(text.length / 1024).toFixed(0)} kB`);
