/**
 * Is the room above every road free? Goes along all of them and cuts whatever stands or hangs in the world against the space that a truck needs: as wide as the pavement, up to 4.2 m above it.
 * A street at the height of the city is as wide as its asphalt is laid, whatever its number says (that of a short piece inside a crossing is the width of the whole crossing), and at its very end there may be a wall.
 *
 *   [SHEET=valley] bun tools/drive/headroom.ts [--high 4.2] [--raised] [--near x,z,r] [--all]        exit code 1 if something reaches into it
 *
 * --raised: only expressways, ramps and other roads with heights of their own. --near: only around one place. --all: names every place instead of the worst of each thing.
 * Said is how low a thing hangs above the road, how far it reaches in from the side, and over how many metres of the way. Trees, wires and what lies flat on the road do not count.
 */
import type { StreetsFile } from '../../src/shared/city-types.ts';
import { materialTable } from '../../src/core/materials.ts';
import { slim } from '../../src/shared/flare.ts';
import { K } from '../../src/world/ground.ts';
import { loadScene, place } from '../data/extras/scene.ts';
import { Field, polysToSet } from '../data/streets-geom.ts';
import { baked } from '../lib/where.ts';

const arg = (k: string): string | undefined => { const i = process.argv.indexOf(k); return i < 0 ? undefined : process.argv[i + 1]; };
const HIGH = Number(arg('--high') ?? 4.2), /** what lies lower than this is the road itself, a kerb or paint */ LOW = 0.35, /** metres of road in one step */ STEP = 2, /** what may stand at the very edge */ EDGE = 0.25, CELL = 6, RAISED = process.argv.includes('--raised'), ALL = process.argv.includes('--all'), NEAR = arg('--near')?.split(',').map(Number);
const s = (await Bun.file(baked('streets.json')).json()) as StreetsFile, key = (u: number, v: number): number => (u + 4096) * 16384 + v + 4096;
const asphalt = new Field(polysToSet(s.road)), ends = (n: number): boolean => s.nodes[n]?.edges.length === 1;
/** `half`: to its left-hand side, `right`: to the other. */ interface Bit { e: number; x: number; z: number; ux: number; uz: number; y: number; up: number; L: number; half: number; right: number; level: boolean }
const bits: Bit[] = [], roads = new Map<number, number[]>();
s.edges.forEach((e, n) => {
  if (RAISED && !e.elev) return; for (let i = 2; i < e.pts.length; i += 2) {
    const x0 = e.pts[i - 2]!, z0 = e.pts[i - 1]!, dx = e.pts[i]! - x0, dz = e.pts[i + 1]! - z0, all = Math.hypot(dx, dz); if (all < 0.05) continue; const y0 = e.elev?.[i / 2 - 1] ?? 0, y1 = e.elev?.[i / 2] ?? 0, k = Math.max(1, Math.round(all / STEP));
    for (let j = 0; j < k; j++) { if (!e.elev && ((i === 2 && !j && ends(e.a)) || (i + 2 === e.pts.length && j === k - 1 && ends(e.b)))) continue; const x = x0 + (dx * j) / k, z = z0 + (dz * j) / k; if (NEAR && Math.hypot(x - NEAR[0]!, z - NEAR[1]!) > NEAR[2]!) continue; const b: Bit = { e: n, x, z, ux: dx / all, uz: dz / all, y: y0 + ((y1 - y0) * j) / k, up: (y1 - y0) / all, L: all / k, half: e.width / 2 - EDGE, right: e.width / 2 - EDGE - slim(e, x), level: !e.elev }, me = bits.push(b) - 1, r = Math.hypot(b.half, b.L) + 0.5;
      for (let u = Math.floor((x - r) / CELL); u <= Math.floor((x + r) / CELL); u++) for (let v = Math.floor((z - r) / CELL); v <= Math.floor((z + r) / CELL); v++) { const q = key(u, v), l = roads.get(q); if (l) l.push(me); else roads.set(q, [me]); } }
  }
});
/** Cuts a polygon at a plane: what lies on the side where f >= 0. */
const cut = (p: number[][], f: (v: number[]) => number): number[][] => { const out: number[][] = []; for (let i = 0; i < p.length; i++) { const a = p[i]!, b = p[(i + 1) % p.length]!, fa = f(a), fb = f(b); if (fa >= 0) out.push(a); if (fa >= 0 !== fb >= 0) { const t = fa / (fa - fb); out.push(a.map((v, k) => v + (b[k]! - v) * t)); } } return out; };
interface Fault { what: string; road: string; low: number; reach: number; x: number; z: number; steps: Set<number> }
const stuff = materialTable(), names = Object.fromEntries(Object.entries(K).map(([k, v]) => [v, k])) as Record<number, string>, faults = new Map<string, Fault>(), { things } = await loadScene(), v = [[0, 0, 0], [0, 0, 0], [0, 0, 0]], seen = new Set<number>();
for (const t of things) {
  if (/^tree|signal|manhole|cycle track/.test(t.what)) continue; /* (the posts of a cycle track stand on the road on purpose) */ const { idx, stride, pos } = t.mesh, ground = t.what.startsWith('ground');
  for (let i = 0; i < idx.length; i += 3) {
    for (let k = 0; k < 3; k++) place(t, idx[i + k]!, v[k]!); const xs = [v[0]![0]!, v[1]![0]!, v[2]![0]!], zs = [v[0]![2]!, v[1]![2]!, v[2]![2]!], kind = ground ? (names[Math.floor(pos[idx[i]! * stride + 5]!)] ?? '?') : '', u0 = Math.floor(Math.min(...xs) / CELL), u1 = Math.floor(Math.max(...xs) / CELL), w0 = Math.floor(Math.min(...zs) / CELL), w1 = Math.floor(Math.max(...zs) / CELL); if ((u1 - u0) * (w1 - w0) > 4e4) continue; seen.clear();
    for (let u = u0; u <= u1; u++) for (let w = w0; w <= w1; w++) for (const q of roads.get(key(u, w)) ?? []) {
      if (seen.has(q)) continue; seen.add(q); const b = bits[q]!; let p: number[][] = v.map(([x, y, z]) => { const a = (x! - b.x) * b.ux + (z! - b.z) * b.uz; return [a, y! - b.y - a * b.up, (z! - b.z) * b.ux - (x! - b.x) * b.uz]; });
      for (const f of [(c: number[]) => c[1]! - LOW, (c: number[]) => HIGH - c[1]!, (c: number[]) => c[0]!, (c: number[]) => b.L - c[0]!, (c: number[]) => c[2]! + b.half, (c: number[]) => b.right - c[2]!]) { p = cut(p, f); if (p.length < 3) break; } if (p.length < 3) continue;
      const over = b.level ? Math.max(...[...p, [0, 1, 2].map((k) => p.reduce((t, c) => t + c[k]!, 0) / p.length)].map((c) => asphalt.depth(b.x + c[0]! * b.ux - c[2]! * b.uz, b.z + c[0]! * b.uz + c[2]! * b.ux, 9))) - EDGE : 1; if (over <= 0) continue;
      const low = Math.min(...p.map((c) => c[1]!)), reach = b.level ? over : Math.max(...p.map((c) => (c[2]! < 0 ? b.half + c[2]! : b.right - c[2]!))), e = s.edges[b.e]!, what = ground ? `ground: ${kind}` : t.mesh.mat ? `${t.what}: ${stuff[t.mesh.mat[idx[i]!]!]?.name ?? '?'}` : t.what, road = e.name || `${e.cls}`, id = ALL ? `${what}|${b.e}|${t.of}` : `${what}|${road}|${Math.round(b.x / 60)},${Math.round(b.z / 60)}`, had = faults.get(id);
      if (!had) faults.set(id, { what: `${what} (${t.of})`, road: `${road} [${b.e}]`, low, reach, x: b.x, z: b.z, steps: new Set([q]) }); else { had.steps.add(q); if (low < had.low) { had.low = low; had.x = b.x; had.z = b.z; } had.reach = Math.max(had.reach, reach); }
    }
  }
}
const list = [...faults.values()].sort((a, b) => b.reach * b.steps.size - a.reach * a.steps.size); for (const f of list) console.log(`${f.x.toFixed(0).padStart(6)},${f.z.toFixed(0).padStart(6)}  from ${f.low.toFixed(1)} m up, ${f.reach.toFixed(1)} m in, ${f.steps.size * STEP} m of the way  ${f.road.padEnd(44)} ${f.what}`);
console.log(`${bits.length} pieces of road, ${list.length} thing${list.length === 1 ? '' : 's'} in the way`); process.exit(list.length ? 1 : 0);
