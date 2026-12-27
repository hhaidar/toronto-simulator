/**
 * Are the roads of the valley closed off as they should be? Goes along both edges of every one of them and along every guard.
 *
 *   SHEET=valley bun tools/valley/guard-check.ts        without pictures, some seconds; exits with 1 if an edge is open, a guard ends in the open, or something stands in a lane
 */
import type { StreetsFile } from '../../src/shared/city-types.ts';
import { WAYS_END, WORLD } from '../../src/shared/geo-ref.ts';
import { setLand } from '../../src/shared/rise.ts';
import { VALLEY } from '../../src/shared/valley.ts';
import { across, height, point } from '../../src/world/parkway.ts';
import { Elevated } from '../../src/world/ramps.ts';
import { layRoads } from '../../src/sim/prebuilt.ts';
import { Field, polysToSet } from '../data/streets-geom.ts';
import { baked } from '../lib/where.ts';

if (!VALLEY) throw new Error('only for SHEET=valley');
const s = (await Bun.file(baked('streets.json')).json()) as StreetsFile; setLand(await Bun.file(baked('rise.json')).json()); const e = new Elevated(s), streets = new Field(polysToSet([...s.road, ...s.sidewalk]));
type Seg = [x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, kind: number]; const cells = new Map<string, Seg[]>(), C = 12, put = (q: Seg): void => { for (let i = Math.floor((Math.min(q[0], q[3]) - 3) / C); i <= (Math.max(q[0], q[3]) + 3) / C; i++) for (let j = Math.floor((Math.min(q[2], q[5]) - 3) / C); j <= (Math.max(q[2], q[5]) + 3) / C; j++) { const k = `${i},${j}`; (cells.get(k) ?? cells.set(k, []).get(k)!).push(q); } };
for (const g of s.guards ?? []) for (let i = 1; i + 7 < g.length; i += 4) put([g[i]!, g[i + 1]!, g[i + 2]!, g[i + 4]!, g[i + 5]!, g[i + 6]!, g[i + 3]!]); for (const q of s.barriers ?? []) for (let i = 3; i < q.length; i += 3) put([q[i - 3]!, q[i - 2]!, q[i - 1]!, q[i]!, q[i + 1]!, q[i + 2]!, 3]);
const near = (x: number, z: number, y: number, ok = (_: number): boolean => true): number => { let d = Infinity; for (const [x0, y0, z0, x1, y1, z1, kind] of cells.get(`${Math.floor(x / C)},${Math.floor(z / C)}`) ?? []) { if (!ok(kind)) continue; const dx = x1 - x0, dz = z1 - z0, t = Math.max(0, Math.min(1, ((x - x0) * dx + (z - z0) * dz) / (dx * dx + dz * dz || 1))); if (Math.abs(y0 + (y1 - y0) * t - y) < 1) d = Math.min(d, Math.hypot(x0 + dx * t - x, z0 + dz * t - z)); } return d; };
const say = new Map<string, number>(), note = (what: string, x: number, z: number): void => { const k = `${what} near ${Math.round(x / 10) * 10}, ${Math.round(z / 10) * 10}`; say.set(k, (say.get(k) ?? 0) + 1); }, outside = (x: number, z: number): boolean => x < WAYS_END.west + 6 || x > WAYS_END.east - 6 || z < WORLD.minZ - 232 || z > WORLD.maxZ + 232;
const pads = s.pads ?? [], paved = (x: number, z: number): boolean => pads.some((t) => { const d = (t[3]! - t[0]!) * (t[8]! - t[2]!) - (t[6]! - t[0]!) * (t[5]! - t[2]!), u = ((x - t[0]!) * (t[8]! - t[2]!) - (t[6]! - t[0]!) * (z - t[2]!)) / d, v = ((t[3]! - t[0]!) * (z - t[2]!) - (x - t[0]!) * (t[5]! - t[2]!)) / d; return u > -0.02 && v > -0.02 && u + v < 1.02; });
const mouths = (s.guards ?? []).flatMap((g) => [...((g[0]! & 3) === 2 ? [[g[1]!, g[3]!]] : []), ...(((g[0]! >> 2) & 3) === 2 ? [[g.at(-4)!, g.at(-2)!]] : [])]), mouth = (x: number, z: number): boolean => mouths.some((p) => Math.hypot(p[0]! - x, p[1]! - z) < 7); // (the last metres before a street)
let metres = 0, open = 0, held = 0, loose = 0;
for (const r of e.roads) for (let i = 0; i + 1 < r.n; i++) { if (Math.max(Math.abs(r.y[i]!), Math.abs(r.y[i + 1]!)) < 0.02) continue;
  for (const side of [-1, 1] as const) for (let a = 1; a < r.len[i]!; a += 2) { const t = a / r.len[i]!, y = height(r, i, t), [x, z] = point(r, i, t, side * r.half), [ox, oz] = point(r, i, t, side * (r.half + 0.5)); if (outside(x, z)) continue; metres += 2;
    if (near(x, z, y) < 0.9 || e.road(ox, oz, y, r, 0, 1) || (side < 0 && across(e, r, i, t) > 0) || (Math.abs(y) < 0.6 && (streets.inside(ox, oz) || streets.inside(x, z))) || paved(ox, oz) || mouth(x, z)) continue; open++; note('open edge', x, z); } }
for (const g of s.guards ?? []) for (const v of [g[0]! & 3, (g[0]! >> 2) & 3]) if (v === 3) { loose++; const i = v === (g[0]! & 3) ? 1 : g.length - 4; note('guard ends in the open', g[i]!, g[i + 2]!); }
const { net } = layRoads(s); for (let l = 0; l < net.n; l++) { const o = net.p0[l]!; for (let i = 0; i + 1 < net.pn[l]!; i++) { const x0 = net.X[o + i]!, z0 = net.Z[o + i]!, x1 = net.X[o + i + 1]!, z1 = net.Z[o + i + 1]!, L = Math.hypot(x1 - x0, z1 - z0), edge = net.edge[l]!; if (edge < 0 || !s.edges[edge]!.elev || net.kind[l]) continue; const el = s.edges[edge]!; for (let a = 0; a < L; a += 1.5) { const x = x0 + ((x1 - x0) * a) / L, z = z0 + ((z1 - z0) * a) / L; if (outside(x, z)) continue; let y = NaN, d = Infinity; for (let k = 2; k < el.pts.length; k += 2) { const ax = el.pts[k - 2]!, az = el.pts[k - 1]!, dx = el.pts[k]! - ax, dz = el.pts[k + 1]! - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))), q = Math.hypot(ax + dx * t - x, az + dz * t - z); if (q < d) { d = q; y = el.elev![k / 2 - 1]! + (el.elev![k / 2]! - el.elev![k / 2 - 1]!) * t; } } if (near(x, z, y) < 1.05) { held++; note('a guard in the lane', x, z); } } } }
for (const [k, v] of [...say].sort((a, b) => b[1] - a[1]).slice(0, 30)) console.log(String(v).padStart(5), k);
console.log(`${(metres / 1000).toFixed(1)} km of edges: ${open * 2} m of them open, ${loose} guards that end in the open, ${held} places with a guard in the lane`); process.exit(open + held + loose > 0 ? 1 : 0);
