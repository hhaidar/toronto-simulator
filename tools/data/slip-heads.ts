/**
 * Puts the water back below the decks over the heads of the slips (src/shared/slips.ts) in a baked streets.json: pavement and square end at the quay wall, what stood on them goes, footpaths
 * that would lead over the water go too. A full bake does the same by itself (streets-ground.ts); this carries it into a file that is there already, and a second run changes nothing.
 *
 *   bun tools/data/slip-heads.ts [--dry]
 */
import type { Poly, StreetsFile } from '../../src/shared/city-types.ts';
import { HEADS, type Head } from '../../src/shared/slips.ts';
import { baked } from '../lib/where.ts';
import { diff, dropSmall, polySet, polysToSet, rect, toPolys, union } from './streets-geom.ts';

const FILE = baked('streets.json'), text = await Bun.file(FILE).text(), s = JSON.parse(text) as StreetsFile, said: string[] = [];
const touches = (p: Poly, [x0, z0, x1, z1]: Head): boolean => { const xs = p.outer.filter((_, i) => !(i & 1)), zs = p.outer.filter((_, i) => i & 1); return Math.max(...xs) > x0 && Math.min(...xs) < x1 && Math.max(...zs) > z0 && Math.min(...zs) < z1; };
const wet = (x: number, z: number, room: number): boolean => HEADS.some(([x0, z0, x1, z1]) => x > x0 - room && x < x1 + room && z > z0 - room && z < z1 + 1);
const same = (a: Poly, b: Poly): boolean => JSON.stringify([a.outer, a.holes ?? []]) === JSON.stringify([b.outer, b.holes ?? []]);

for (const h of HEADS) {
  const hole = rect(h[0], h[1], h[2], h[3] + 1.2), area = (h[2] - h[0]) * (h[3] - h[1]);
  // the lake first: is it there already?
  const at = s.lake.findIndex((p) => touches(p, [h[0] + 0.5, h[3] + 1.5, h[2] - 0.5, h[3] + 9])), lake = s.lake[at]; if (!lake) throw new Error(`no water in front of the deck at ${h}`);
  const had = diff(hole, polysToSet([lake])).reduce((q, p) => q + Math.abs(p.reduce((a, v, i) => { const w = p[(i + 1) % p.length]!; return a + v.x * w.y - w.x * v.y; }, 0)) / 2e4, 0); if (had < area * 0.02) { said.push(`deck at ${h[0]}, ${h[1]}: water already`); continue; }
  const next = toPolys(union(polysToSet([lake]), hole), 1); if (next.length !== 1) throw new Error('the lake falls apart'); s.lake[at] = next[0]!;
  for (const k of ['sidewalk', 'plaza', 'boardwalk', 'grass', 'lot'] as const) {
    let n = 0; const list = s[k] as Poly[]; for (let i = list.length - 1; i >= 0; i--) { if (!touches(list[i]!, [h[0], h[1], h[2], h[3] + 1.2])) continue; const left = toPolys(dropSmall(diff(polySet([[list[i]!.outer, ...(list[i]!.holes ?? [])]]), hole), 0.02), 0.02); if (left.length === 1 && same(left[0]!, list[i]!)) continue; list.splice(i, 1, ...left); n++; }
    if (n) said.push(`${k}: ${n} cut`);
  }
}
const count = (): number => s.furniture.length + s.lamps.length + s.trees.length, things = count();
s.furniture = s.furniture.filter((q) => !wet(q[1], q[2], 0.35)); s.lamps = s.lamps.filter((q) => !wet(q[0]!, q[1]!, 0.35)); s.trees = s.trees.filter((q) => !wet(q[0]!, q[1]!, 0.35)); if (things > count()) said.push(`${things - count()} things out of the water`);
const paths = s.walkEdges.length; s.walkEdges = s.walkEdges.filter((e) => { if (e.kind === 1) return true; const p = s.walkNodes[e.a]!, q = s.walkNodes[e.b]!, n = Math.max(2, Math.ceil(Math.hypot(q.x - p.x, q.z - p.z) / 0.8)); for (let i = 0; i <= n; i++) if (wet(p.x + ((q.x - p.x) * i) / n, p.z + ((q.z - p.z) * i) / n, 0.2)) return false; return true; });
if (paths > s.walkEdges.length) said.push(`${paths - s.walkEdges.length} footpaths`);
console.log(said.join('; ') || 'nothing to do'); const out = JSON.stringify(s); if (out === text) console.log('the file stays as it is'); else if (!process.argv.includes('--dry')) { await Bun.write(FILE, out); console.log(`written: ${text.length} -> ${out.length} characters`); }
