/**
 * Streets that run through or under a house north of College Street, where the City's model draws the wall down to the ground: a wing of Mount Sinai Hospital over Murray Street, the way through
 * Mirvish Village off Bathurst Street, and the footbridge over Mount Pleasant Road. What lies over the road is cut off the house and begins above the cars.
 *
 *   SHEET=city bun tools/sheets/passages.ts          after tools/sheets/join.ts, which writes buildings.json anew. The second time there is nothing to do.
 */
import { join } from 'node:path';
import type { BuildingRec, BuildingsFile } from '../../src/shared/city-types.ts';
import { intersect, subtract } from '../data/buildings-geom.ts';
import { BAKED } from '../lib/where.ts';

/** The house, the piece of ground that has to be open (x0, z0, x1, z1), and how high. */
const OPEN: readonly [osm: string, box: readonly [number, number, number, number], y: number][] = [
  ['w43804629', [-437.5, -1444.5, -428.45, -1381], 5.6],
  ['w1099471453', [-1804, -2559.35, -1765, -2549], 5],
  ['w1002170070', [930.45, -2950, 957, -2945], 5.6],
];
const file = join(BAKED, 'buildings.json'), city = (await Bun.file(file).json()) as BuildingsFile, more: BuildingRec[] = []; let n = 0;
/** Those edges of the new outline that lie on an edge of the old one which looked onto a street. */
function facing(outer: number[], was: number[], front: number[]): number[] {
  const at = (r: number[], i: number): [number, number] => { const k = (i * 2) % r.length; return [r[k]!, r[k + 1]!]; }, off = (p: [number, number], a: [number, number], b: [number, number]): number => { const dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(a[0] + dx * t - p[0], a[1] + dz * t - p[1]); };
  return Array.from({ length: outer.length / 2 }, (_, i) => i).filter((i) => front.some((e) => off(at(outer, i), at(was, e), at(was, e + 1)) < 0.05 && off(at(outer, i + 1), at(was, e), at(was, e + 1)) < 0.05));
}
/** A house of downtown keeps its number of walls, for much is drawn by lot from their numbers (numbers.ts): one that has lost some gets its last wall in pieces. */
function asMany(b: BuildingRec, walls: number): void {
  const r = b.outer, n = r.length / 2, e = n - 1; if (n > walls) throw new Error(`${b.osm}: ${n} walls where there were ${walls}`); const k = walls - n; if (!k) return; const [x, z] = r.slice(-2) as [number, number], cm = (v: number): number => Math.round(v * 100) / 100;
  b.outer = [...r, ...Array.from({ length: k }, (_, i) => (i + 1) / (k + 1)).flatMap((t) => [cm(x + (r[0]! - x) * t), cm(z + (r[1]! - z) * t)])]; if (b.frontage.includes(e)) b.frontage = [...b.frontage, ...Array.from({ length: k }, (_, i) => n + i)];
}
for (const [osm, [x0, z0, x1, z1], y] of OPEN) {
  const box = [{ outer: [x0, z0, x0, z1, x1, z1, x1, z0], holes: [] }];
  city.buildings.forEach((b, i) => {
    if (b.osm !== osm || b.y0 >= y - 0.1) return; const was = b.outer, front = b.frontage, own = [{ outer: was, holes: [] }], over = intersect(own, box), big = (s: { outer: number[] }): boolean => { let a = 0; for (let k = 0, j = s.outer.length - 2; k < s.outer.length; j = k, k += 2) a += s.outer[j]! * s.outer[k + 1]! - s.outer[k]! * s.outer[j + 1]!; return Math.abs(a) > 0.4; };
    const above = b.y1 > y + 1 ? over.filter(big) : []; if (!above.length) return; if (city.shops.some((s) => s.b === i)) throw new Error(`${osm}: there is a shop in house ${i}`);
    // the record keeps its number, for shops and signs count on it
    const [first, ...others] = subtract(own, box).filter(big), up = (outer: number[]): BuildingRec => ({ ...b, outer, y0: y, tier: 1, frontage: [] }); n++;
    if (!first) { city.buildings[i] = up(above[0]!.outer); if (i < (city.first ?? 0)) asMany(city.buildings[i]!, was.length / 2); more.push(...above.slice(1).map((s) => up(s.outer))); return; }
    more.push(...above.map((s) => up(s.outer)), ...others.map((s) => ({ ...b, outer: s.outer, frontage: facing(s.outer, was, front) }))); b.outer = first.outer; b.frontage = facing(first.outer, was, front); if (i < (city.first ?? 0)) asMany(b, was.length / 2);
  });
}
city.buildings.push(...more); if (n) await Bun.write(file, JSON.stringify(city)); console.log(`${n} houses opened, ${more.length} pieces added`);
