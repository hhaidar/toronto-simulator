/**
 * The way over the ramp that leads from Dan Leckie Way up into Canoe Landing Park. The map has the steps beside it but not the ramp, so nobody ever walked there.
 *
 *   bun tools/data/leckie-way.ts [--dry]
 *
 * Runs after streets.ts and before thicket.ts. New places and ways go to the end of the lists, so that every number in them stays. Does nothing the second time.
 */
import type { StreetsFile } from '../../src/shared/city-types.ts';
import { RAMP } from '../../src/shared/canoe-ground.ts';
import { baked } from '../lib/where.ts';

const FOOTPATH = 2, WIDTH = 2, NEAR = 0.6;
const at = baked('streets.json'), s = (await Bun.file(at).json()) as StreetsFile, N = s.walkNodes, E = s.walkEdges, r2 = (v: number): number => Math.round(v * 100) / 100;
const [foot, long, short] = RAMP, mid = (a: number, b: number): number => r2((a + b) / 2);
/** Up the middle of the ramp: from the sidewalk, round its corner, to where the path over the hill meets it. */
const way = [[mid(foot[0], foot[2]), mid(foot[1], foot[3])], [mid(long[0], long[2]), r2(long[3] - 1)], [mid(long[0], long[2]), mid(short[1], short[3])], [short[2], mid(short[1], short[3])]] as const;
const find = (x: number, z: number): number => N.findIndex((n) => Math.hypot(n.x - x, n.z - z) < NEAR);
if (find(way[2][0], way[2][1]) >= 0) { console.log('leckie-way: the ramp has its way already'); process.exit(0); }

/** The nearest place on a way of these kinds; the way is cut there unless one of its ends is close. */
function meet(x: number, z: number, kinds: readonly number[]): number {
  let best = -1, far = 12, px = 0, pz = 0;
  E.forEach((e, i) => {
    if (!kinds.includes(e.kind)) return; const a = N[e.a]!, b = N[e.b]!, dx = b.x - a.x, dz = b.z - a.z, t = Math.min(1, Math.max(0, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz || 1))), qx = a.x + dx * t, qz = a.z + dz * t, d = Math.hypot(qx - x, qz - z);
    if (d < far) { best = i; far = d; px = qx; pz = qz; }
  });
  if (best < 0) throw new Error(`leckie-way: no way near ${x}, ${z}`);
  const e = E[best]!; for (const n of [e.a, e.b]) if (Math.hypot(N[n]!.x - px, N[n]!.z - pz) < 2.5) return n;
  const n = N.push({ x: r2(px), z: r2(pz) }) - 1; E.push({ ...e, a: n }); e.b = n; return n;
}
const top = meet(way[3][0], way[3][1], [FOOTPATH]), low = meet(way[0][0], way[0][1], [0]);
let last = low; for (const [x, z] of way.slice(0, 3)) { const n = N.push({ x, z }) - 1; E.push({ a: last, b: n, kind: FOOTPATH, width: WIDTH }); last = n; } E.push({ a: last, b: top, kind: FOOTPATH, width: WIDTH });
console.log(`leckie-way: from ${N[low]!.x}, ${N[low]!.z} up to ${N[top]!.x}, ${N[top]!.z}`);
if (!process.argv.includes('--dry')) await Bun.write(at, JSON.stringify(s));
