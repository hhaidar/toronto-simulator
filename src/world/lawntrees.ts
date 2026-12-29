/**
 * The city's tree inventory only knows trees on public land, so some large lawns of courts, schools and lakefront blocks came out empty. This
 * plants them near the edge, as gardeners do, and keeps away from paths, buildings and whatever stands there. Always the same trees.
 * Petrol stations bring their own. Where the ground between the houses is known (yards.bin), so are its trees: tools/data/yards.ts has them from the City's survey, and none is made up here. On the map
 * of the whole city that is so west of the Don only: the valley gets the very trees that it has on its own map, so the lots are drawn by its own metres.
 */
import type { BuildingsFile, StreetsFile } from '../shared/city-types.ts';
import { atOnce } from '../shared/breathe.ts';
import { WORLD } from '../shared/geo-ref.ts';
import { belowDecks, SPARE } from './overhead.ts';
import { boundsOf, hash2 } from '../sim/util.ts';
import { STATION_TREES } from '../models/landmarks/stations-plan.ts';
import { downtown } from '../shared/sheets.ts';
import { inValley, V_BOX, V_DX, V_DZ, VALLEY } from '../shared/valley.ts';

/** Lawns that are bare on purpose: x, z, radius. */
const OPEN: [number, number, number][] = [[-48, -55, 34]];
type Tree = StreetsFile['trees'][number];
const inside = (r: readonly number[], x: number, z: number): boolean => { let c = false; for (let i = 0, n = r.length, j = n - 2; i < n; j = i, i += 2) { const zi = r[i + 1]!, zj = r[j + 1]!; if (zi > z !== zj > z && x < ((r[j]! - r[i]!) * (z - zi)) / (zj - zi) + r[i]!) c = !c; } return c; };
const near = (r: readonly number[], x: number, z: number): number => { let b = 1e9; for (let i = 0, n = r.length; i < n; i += 2) { const j = (i + 2) % n, ax = r[i]!, az = r[i + 1]!, dx = r[j]! - ax, dz = r[j + 1]! - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))), ex = ax + dx * t - x, ez = az + dz * t - z; b = Math.min(b, ex * ex + ez * ez); } return Math.sqrt(b); };

/** Adds them to `s.trees`. Everybody who loads the map has to call this, or trees get mixed up. */
export const moreTrees = (s: StreetsFile, b: BuildingsFile): number => atOnce(planting(s, b));
/** The same bit by bit. */
export function* planting(s: StreetsFile, b: BuildingsFile): Generator<void, number> {
  const known = !!s.yards; if (known && !VALLEY) { const own = downtown(STATION_TREES); s.trees.push(...own); return own.length; } const rim = known ? V_BOX : WORLD;
  const above = belowDecks(s);
  const old = s.trees.length, B = 16, grid = new Map<number, Tree[]>(), key = (x: number, z: number) => Math.floor(x / B) * 4096 + Math.floor(z / B), put = (t: Tree) => { const k = key(t[0], t[1]), l = grid.get(k); if (l) l.push(t); else grid.set(k, [t]); }, about = (x: number, z: number, r: number): Tree | null => { let best: Tree | null = null, d = r; const n = Math.ceil(r / B); for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) for (const t of grid.get(key(x + i * B, z + j * B)) ?? []) { const e = Math.hypot(t[0] - x, t[1] - z); if (e < d) { d = e; best = t; } } return best; };
  for (const t of s.trees) put(t); /* those of the inventory, and all that stands around, looked up by place: the map has thousands of lawns */ const own = new Map([...grid].map(([k, l]) => [k, [...l]])), solid = [...s.furniture.map((f) => [f[1], f[2]] as const), ...s.lamps.map((l) => [l[0], l[1]] as const)], ways = s.walkEdges.map((e) => { const u = s.walkNodes[e.a]!, v = s.walkNodes[e.b]!; return { e, x0: Math.min(u.x, v.x), x1: Math.max(u.x, v.x), z0: Math.min(u.z, v.z), z1: Math.max(u.z, v.z) }; }); const houses = b.buildings.filter((q) => q.y0 < 4).map((q) => ({ r: q.outer, b: boundsOf(q.outer) }));
  for (const p of s.grass) {
    yield;
    const r = p.outer, [x0, z0, x1, z1] = boundsOf(r); if (x1 < rim.minX + 10 || x0 > rim.maxX - 10 || z1 < rim.minZ + 10 || z0 > rim.maxZ - 10 || (known && !inValley((x0 + x1) / 2, (z0 + z1) / 2))) continue; let a = 0, len = 0; for (let i = 0, n = r.length; i < n; i += 2) { const j = (i + 2) % n; a += r[i]! * r[j + 1]! - r[j]! * r[i + 1]!; len += Math.hypot(r[j]! - r[i]!, r[j + 1]! - r[i + 1]!); } a /= 2; const size = Math.abs(a); if (size < 300 || size > 30000 || (2 * size) / len < 4) continue;
    let have = 0; for (let i = Math.floor(x0 / B); i <= Math.floor(x1 / B); i++) for (let j = Math.floor(z0 / B); j <= Math.floor(z1 / B); j++) for (const t of own.get(i * 4096 + j) ?? []) if (t[0] > x0 && t[0] < x1 && t[1] > z0 && t[1] < z1 && inside(r, t[0], t[1])) have++; let want = Math.round(size * 0.0036) - have; if (want < 2) continue; want = Math.min(want, 26);
    const local = houses.filter((h) => h.b[2] > x0 - 4 && h.b[0] < x1 + 4 && h.b[3] > z0 - 4 && h.b[1] < z1 + 4), paths = ways.filter((w) => w.x1 > x0 - 3 && w.x0 < x1 + 3 && w.z1 > z0 - 3 && w.z0 < z1 + 3).map((w) => w.e), things = solid.filter(([x, z]) => x > x0 && x < x1 && z > z0 && z < z1);
    const like = about((x0 + x1) / 2, (z0 + z1) / 2, 130), sign = a > 0 ? 1 : -1; let left = want, walked = 4.5;
    for (let round = 0; round < 2 && left > 0; round++) for (let i = 0, n = r.length; i < n && left > 0; i += 2) {
      const j = (i + 2) % n, dx = r[j]! - r[i]!, dz = r[j + 1]! - r[i + 1]!, L = Math.hypot(dx, dz); for (; walked < L && left > 0; walked += 9 + 3.5 * hash2(i, round + 5)) {
        const h = hash2(Math.round((r[i]! - V_DX) * 3 + walked * 7), Math.round((r[i + 1]! - V_DZ) * 3) + round), o = 3.4 + 2.4 * h + round * 8, x = r[i]! + (dx * walked) / L - (dz / L) * o * sign, z = r[i + 1]! + (dz * walked) / L + (dx / L) * o * sign; if (!inside(r, x, z) || near(r, x, z) < 2.4 || above(x, z, SPARE) || about(x, z, 7.5) || OPEN.some(([u, v, q]) => Math.hypot(u - x, v - z) < q)) continue;
        if (local.some((q) => inside(q.r, x, z) || near(q.r, x, z) < 4.2) || things.some(([u, v]) => Math.hypot(u - x, v - z) < 2.2) || paths.some((e) => { const u = s.walkNodes[e.a]!, v = s.walkNodes[e.b]!, ex = v.x - u.x, ez = v.z - u.z, t = Math.max(0, Math.min(1, ((x - u.x) * ex + (z - u.z) * ez) / (ex * ex + ez * ez || 1))); return Math.hypot(u.x + ex * t - x, u.z + ez * t - z) < 1.6 + (e.width ?? 1.6) / 2; })) continue;
        const k = hash2(Math.round((x - V_DX) * 5), Math.round((z - V_DZ) * 5)), high = 8 + 8.5 * k, sp = (hash2(Math.round(x - V_DX), Math.round(z - V_DZ) + 3) < 0.55 ? (like?.[4] ?? 0) : Math.floor(k * 4.99)) as Tree[4], t = [x, z, high, high * (0.25 + 0.09 * h), sp] as unknown as Tree; s.trees.push(t); put(t); left--;
      } walked -= L; if (walked < 0) walked = 2;
    }
  }
  s.trees.push(...downtown(STATION_TREES));
  return s.trees.length - old;
}
