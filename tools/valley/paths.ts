/**
 * Footpaths of the valley laid anew: public/data/valley/streets.json gets those of a fresh bake of the streets and keeps everything else, which has been worked on by hand and by other tools since. Every neighbourhood has
 * its own net, also those from which no way on foot leads to the others (Don Mills, Flemingdon Park, Wynford, the foot of Carlaw and Leslie).
 *   SHEET=valley bun tools/data/streets.ts --out <file>     SHEET=valley bun tools/valley/paths.ts <file>     bun tools/sheets/bake.ts toronto
 * That bake also writes public/data/valley/rise.json, without the woods and trimmings that come later (tools/valley/woods.ts, trim.ts): put the old one back with git before anything else is run.
 */
import type { BuildingsFile, StreetsFile, WalkEdge } from '../../src/shared/city-types.ts';
import { diff, Field, offset, polysToSet, resample, toPolys } from '../data/streets-geom.ts';
import { baked } from '../lib/where.ts';

const from = process.argv[2]; if (!from) throw new Error('usage: SHEET=valley bun tools/valley/paths.ts <fresh streets.json>');
const path = baked('streets.json'), have = (await Bun.file(path).json()) as StreetsFile, fresh = (await Bun.file(from).json()) as StreetsFile, before = have.walkEdges.length;
if (have.nodes.length !== fresh.nodes.length || have.edges.length !== fresh.edges.length) throw new Error('the two files do not have the same streets: crossings would belong to others');
type P = { x: number; z: number }; const N = fresh.walkNodes, long = (a: P, b: P): number => Math.hypot(a.x - b.x, a.z - b.z);
// roads have been moved since then: nobody walks along a roadway
const road = new Field(polysToSet(have.road)), on = (a: P, b: P): number => { const n = Math.max(2, Math.ceil(long(a, b) / 0.5)); let k = 0; for (let i = 0; i <= n; i++) if (road.inside(a.x + ((b.x - a.x) * i) / n, a.z + ((b.z - a.z) * i) / n)) k++; return (k / (n + 1)) * long(a, b); };
const at = new Map<number, number>(), nodes: P[] = [], put = (i: number): number => { let k = at.get(i); if (k === undefined) { k = nodes.length; nodes.push(N[i]!); at.set(i, k); } return k; };
let metres = 0, off = 0; const edges = fresh.walkEdges.flatMap((e) => { const a = N[e.a]!, b = N[e.b]!; if (e.kind !== 1 && on(a, b) > 1.2) { off++; return []; } metres += long(a, b); return [{ ...e, a: put(e.a), b: put(e.b) }]; });
// a square that nobody crosses is an empty one: a path along its edges and around what stands on it, tied to the paths nearby
const houses = polysToSet(((await Bun.file(baked('buildings.json')).json()) as BuildingsFile).buildings.filter((b) => b.y0 < 3)), wall = new Field(houses), STEP = 7; let squares = 0, more = 0;
for (const p of have.plaza) {
  const whole = polysToSet([p]);
  const free = diff(whole, offset(houses, 1.2)), size = toPolys(free, 0).reduce((n, q) => n + Math.abs(ringArea(q.outer)) - (q.holes ?? []).reduce((m, h) => m + Math.abs(ringArea(h)), 0), 0); if (size < 500) continue;
  const on = new Field(free), inside = new Field(whole); let walked = 0; for (const e of edges) { const a = nodes[e.a]!, b = nodes[e.b]!; if (inside.inside((a.x + b.x) / 2, (a.z + b.z) / 2)) walked += long(a, b); } if (walked > size / 14) continue;
  const ids: number[] = [], own = nodes.length, link = (a: number, b: number, width: number): void => { edges.push({ a, b, kind: 2, width } as WalkEdge); more += long(nodes[a]!, nodes[b]!); };
  for (const q of toPolys(offset(free, -2.2), 40)) for (const r of [q.outer, ...(q.holes ?? [])]) { const l = resample([...r, r[0]!, r[1]!], STEP), first = nodes.length, n = l.length / 2 - 1; if (n < 3) continue; for (let i = 0; i < n; i++) { ids.push(nodes.length); nodes.push({ x: Math.round(l[i * 2]! * 100) / 100, z: Math.round(l[i * 2 + 1]! * 100) / 100 }); } for (let i = 0; i < n; i++) link(first + i, first + ((i + 1) % n), 3); }
  for (let i = 0; i < ids.length; i++) for (let k = i + 2; k < ids.length; k++) { const a = nodes[ids[i]!]!, b = nodes[ids[k]!]!; if (long(a, b) < STEP * 0.9 && !on.crosses(a.x, a.z, b.x, b.z)) link(ids[i]!, ids[k]!, 3); }
  const ties = ids.flatMap((i) => { const a = nodes[i]!; let best = -1, d = 16; for (let k = 0; k < own; k++) { const l = long(a, nodes[k]!); if (l < d && !road.crosses(a.x, a.z, nodes[k]!.x, nodes[k]!.z) && !wall.crosses(a.x, a.z, nodes[k]!.x, nodes[k]!.z)) { d = l; best = k; } } return best < 0 ? [] : [[d, i, best] as const]; }).sort((a, b) => a[0] - b[0]); const used: P[] = [];
  for (const [, i, k] of ties) { const a = nodes[i]!; if (used.length > 7 || used.some((u) => long(u, a) < 14)) continue; used.push(a); link(i, k, 2.4); } squares++;
}
function ringArea(r: readonly number[]): number { let a = 0; for (let i = 0; i < r.length; i += 2) { const j = (i + 2) % r.length; a += r[i]! * r[j + 1]! - r[j]! * r[i + 1]!; } return a / 2; }
console.log(`${squares} squares with paths of their own, ${(more / 1000).toFixed(1)} km`);
have.walkNodes = nodes; have.walkEdges = edges; await Bun.write(path, JSON.stringify(have)); console.log(`${path}: ${before} paths before, ${edges.length} now, ${(metres / 1000).toFixed(1)} km; ${off} left out on roadways`);
