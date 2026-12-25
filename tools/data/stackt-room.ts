/**
 * Makes room for STACKT market (src/models/landmarks/stackt.ts), whose ground the survey knows as lawns with cars on them: takes parked cars, trees, lines and five lamps out of the site, cuts its
 * outline out of the lawns and yards, and leads two ways round the boxes. Everything outside stays byte for byte what it was; running it again changes nothing.
 * Run after streets.ts and yards.ts: bun tools/data/stackt-room.ts [--check]
 */
import { DOWNTOWN } from '../../src/shared/sheets.ts';
import { SITE_RING, W } from '../../src/models/landmarks/stackt-plan.ts';
import type { Poly, StreetsFile, Yards } from '../../src/shared/city-types.ts';
import { unpackYards, YARD_MARK, YARD_THINGS, YARD_UNIT, yardFile } from '../../src/world/yards.ts';
import { baked } from '../lib/where.ts';
import { diff, polySet, toPolys } from './streets-geom.ts';
if (!DOWNTOWN) { console.log('only for the downtown map'); process.exit(0); }

const site = W([...SITE_RING]), check = process.argv.includes('--check'), inside = (x: number, z: number, r = site): boolean => { let c = false; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if (r[i + 1]! > z !== r[j + 1]! > z && x < ((r[j]! - r[i]!) * (z - r[i + 1]!)) / (r[j + 1]! - r[i + 1]!) + r[i]!) c = !c; return c; };
const box = (r: readonly number[]): [number, number, number, number] => { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (let i = 0; i < r.length; i += 2) { a = Math.min(a, r[i]!); c = Math.max(c, r[i]!); b = Math.min(b, r[i + 1]!); d = Math.max(d, r[i + 1]!); } return [a, b, c, d]; }, S = box(site), mask = polySet([[site]]), area = (r: readonly number[]): number => { let a = 0; for (let i = 0; i < r.length; i += 2) { const j = (i + 2) % r.length; a += r[i]! * r[j + 1]! - r[j]! * r[i + 1]!; } return Math.abs(a / 2); };
/** Lamps that stood where the ramp, the wall of the sunken yard, the lane with its arches and the passages are now. */
const LAMPS: readonly (readonly [number, number])[] = [[-1904.1, 178], [-1827.1, 180.1], [-1876.92, 178.79], [-1852.06, 179.32], [-1848.51, 151.13]];
const FROM = [[-1808.31, 160.08, 36.95, -2.6], [-1807.61, 144.67, 38.15, -18.6], [-1814.62, 159.84, 31.4, -2.6], [-1828.96, 144.07, 15.55, -18.95], [-1829.34, 159.29, 15.55, -2.9], [-1846.98, 158.63, -2.7, -3]] as const;
let cut = 0;
/** What is left of polygons outside the site; those that do not reach it stay the same objects. */
const outside = (l: Poly[]): Poly[] => l.flatMap((p) => { const b = box(p.outer); if (b[0] > S[2] || b[2] < S[0] || b[1] > S[3] || b[3] < S[1]) return [p]; const was = polySet([[p.outer, ...(p.holes ?? [])]]), now = toPolys(diff(was, mask), 0.5), size = (q: Poly[]): number => q.reduce((s, v) => s + area(v.outer) - (v.holes ?? []).reduce((t, h) => t + area(h), 0), 0); if (size([p]) - size(now) < 1.5) return [p]; cut++; return now; });

// the yards between the houses
for (let n = 0; ; n++) {
  const f = Bun.file(baked(yardFile(n).replace(/^\/data\//, ''))); if (!(await f.exists())) break; const raw = await f.arrayBuffer(), y = unpackYards(raw), v = new DataView(raw), before = [y.stalls.length, y.trees.length, y.lines.length, y.things.length], c0 = cut;
  const now: Yards = { ...y, grass: outside(y.grass), lot: outside(y.lot), paved: outside(y.paved), sand: outside(y.sand), gravel: outside(y.gravel), things: y.things.filter((q) => !inside(q[1], q[2])), stalls: y.stalls.filter((q) => !inside(q[0], q[1])), lines: y.lines.filter((q) => !inside(q[0]!, q[1]!) && !inside(q[2]!, q[3]!)), trees: y.trees.filter((q) => !inside(q[0], q[1])) }, after = [now.stalls.length, now.trees.length, now.lines.length, now.things.length];
  if (Buffer.compare(Buffer.from(pack(y, v.getFloat32(4, true), v.getFloat32(8, true))), Buffer.from(raw))) throw new Error(`${yardFile(n)} would not come out as it went in`);
  if (cut === c0 && before.join() === after.join()) continue; console.log(`${yardFile(n)}: cars, trees, lines, things ${before.join(', ')} → ${after.join(', ')}; ${cut - c0} outlines cut`); if (check) process.exitCode = 1; else await Bun.write(f, pack(now, v.getFloat32(4, true), v.getFloat32(8, true)));
}
// the streets
{ const path = baked('streets.json'), s = await Bun.file(path).json() as StreetsFile, c0 = cut, was = JSON.stringify([s.grass.length, s.lot.length, s.furniture.length]); s.grass = outside(s.grass); s.lot = outside(s.lot); const lamps = s.furniture.length; s.furniture = s.furniture.filter(([k, x, z]) => !(k === 'park_lamp' && LAMPS.some(([a, b]) => Math.hypot(x - a, z - b) < 0.6)));
  let moved = 0; for (const [x, z, X, Z] of WAYS()) { const q = s.walkNodes.find((w) => Math.hypot(w.x - x, w.z - z) < 0.4); if (q) { q.x = X; q.z = Z; moved++; } }
  if (cut > c0 || moved || lamps !== s.furniture.length) { console.log(`streets: ${was}, ${cut - c0} outlines cut, ${lamps - s.furniture.length} lamps, ${moved} corners of ways moved`); if (check) process.exitCode = 1; else await Bun.write(path, JSON.stringify(s)); } else console.log('streets: nothing to do'); }

/** Corners of ways, from and to: between the blocks they lead through the middle of the passages, which the map has up to two metres farther west. */
function WAYS(): (readonly [number, number, number, number])[] { const p = (x: number, z: number): [number, number] => W([x, z]).map((v) => Math.round(v * 100) / 100) as [number, number]; return FROM.map(([x, z, X, Z]) => [x, z, ...p(X, Z)]); }
/** The bytes unpackYards reads; what it had read before comes out the same. */
function pack(y: Yards, cx: number, cz: number): Uint8Array {
  const out = new DataView(new ArrayBuffer(1 << 23)); let o = 12; out.setUint32(0, YARD_MARK, true); out.setFloat32(4, cx, true); out.setFloat32(8, cz, true);
  const grid = (r: readonly number[]): number[] => r.map((v, i) => Math.round((v - (i & 1 ? cz : cx)) * YARD_UNIT)).filter((_, i, l) => { const k = i & ~1, j = (k + l.length - 2) % l.length; return l[k] !== l[j] || l[k + 1] !== l[j + 1]; });
  for (const set of [y.grass, y.lot, y.paved, y.sand, y.gravel]) { const list = set.map((p) => [p.outer, ...(p.holes ?? [])].map(grid).filter((r, i) => r.length >= 6 || i === 0)).filter((p) => p[0]!.length >= 6); out.setUint32(o, list.length, true); o += 4; for (const rings of list) { out.setUint16(o, rings.length, true); o += 2; for (const r of rings) { out.setUint16(o, r.length / 2, true); out.setInt16(o + 2, r[0]!, true); out.setInt16(o + 4, r[1]!, true); o += 6; for (let i = 2; i < r.length; i += 2) { const dx = r[i]! - r[i - 2]!, dz = r[i + 1]! - r[i - 1]!; if (Math.abs(dx) < 128 && Math.abs(dz) < 128) { out.setInt8(o, dx); out.setInt8(o + 1, dz); o += 2; } else { out.setInt8(o, -128); out.setInt16(o + 1, dx, true); out.setInt16(o + 3, dz, true); o += 5; } } } } }
  const word = (v: number, k: number): void => out.setInt16(o + k, Math.round(v), true), X = (v: number, k: number): void => word((v - cx) * YARD_UNIT, k), Z = (v: number, k: number): void => word((v - cz) * YARD_UNIT, k), count = (n: number): void => { out.setUint32(o, n, true); o += 4; };
  count(y.things.length); for (const [id, x, z, yaw] of y.things) { out.setUint8(o, YARD_THINGS.indexOf(id)); X(x, 1); Z(z, 3); word(yaw * 10000, 5); o += 7; } count(y.stalls.length); for (const [x, z, yaw, rank] of y.stalls) { X(x, 0); Z(z, 2); word(yaw * 10000, 4); out.setUint8(o + 6, Math.round(rank * 255)); o += 7; }
  count(y.lines.length); for (const [a, b, c, d] of y.lines) { X(a!, 0); Z(b!, 2); X(c!, 4); Z(d!, 6); o += 8; } count(y.trees.length); for (const [x, z, h, r, k] of y.trees) { X(x, 0); Z(z, 2); out.setUint8(o + 4, Math.round(h * 8)); out.setUint8(o + 5, Math.round(r * 16)); out.setUint8(o + 6, k); o += 7; }
  return new Uint8Array(out.buffer, 0, o).slice();
}
