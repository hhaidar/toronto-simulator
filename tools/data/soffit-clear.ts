/**
 * What does somebody see who stands under the expressway, a ramp or the railway and looks up?
 *
 *   bun tools/data/soffit-clear.ts [--at x,z --radius 60] [--all]
 *
 * (a) Is there an underside everywhere? The first surface above one's head must face down; one that faces up is not drawn from below, and one looks
 * through the deck. (b) Does anything stick through it: lamps that are taller than the deck above them, things on top that hang through, buildings?
 */
import type { StreetsFile } from '../../src/shared/city-types.ts';
import { Elevated } from '../../src/world/ramps.ts';
import { loadScene, place } from './extras/scene.ts';
import { WAYS_END } from '../../src/shared/geo-ref.ts';
import { baked } from '../lib/where.ts';

const arg = (name: string): string | undefined => { const i = process.argv.indexOf(`--${name}`); return i > 0 ? process.argv[i + 1] : undefined; }, SPOT = arg('at')?.split(',').map(Number), RADIUS = Number(arg('radius') ?? 60), ALL = process.argv.includes('--all');
const streets = (await Bun.file(baked('streets.json')).json()) as StreetsFile, scene = await loadScene(), roads = new Elevated(streets), CELL = 0.5, HEAD = 2.2, THICK = 1.7;
const inRing = (r: readonly number[], x: number, z: number): boolean => { let c = false; for (let i = 0, k = r.length - 2; i < r.length; k = i, i += 2) if (r[i + 1]! > z !== r[k + 1]! > z && x < ((r[k]! - r[i]!) * (z - r[i + 1]!)) / (r[k + 1]! - r[i + 1]!) + r[i]!) c = !c; return c; };
const key = (x: number, z: number): number => (Math.floor(x / CELL) + 8000) * 16000 + Math.floor(z / CELL) + 8000, near = (x: number, z: number): boolean => !SPOT || Math.hypot(x - SPOT[0]!, z - SPOT[1]!) < RADIUS;

// where something is overhead: the highest top there, and the underside of the lowest one high enough to walk below
interface Roof { bottom: number; top: number; what: string }
/** Ramps lower than that are filled to the ground (src/world/ramps.ts): nobody stands below them. */
const OPEN = 4.2, filled = new Set<number>();
const roof = new Map<number, Roof[]>(), cover = (x: number, z: number, q: Roof): void => { if (!near(x, z)) return; const k = key(x, z), l = roof.get(k); if (l) { if (!l.some((o) => o.what === q.what && Math.abs(o.top - q.top) < 0.5)) l.push(q); } else roof.set(k, [q]); };
for (const d of streets.decks) if ((d.kind === 'expressway' || d.kind === 'rail') && d.top - d.thickness > HEAD) { const o = d.poly.outer; let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9; for (let i = 0; i < o.length; i += 2) { x0 = Math.min(x0, o[i]!); x1 = Math.max(x1, o[i]!); z0 = Math.min(z0, o[i + 1]!); z1 = Math.max(z1, o[i + 1]!); } for (let x = Math.floor(Math.max(x0, WAYS_END.west + 10) / CELL) * CELL + 0.25; x < Math.min(x1, WAYS_END.east - 10); x += CELL) for (let z = Math.floor(z0 / CELL) * CELL + 0.25; z < z1; z += CELL) if (inRing(o, x, z) && !(d.poly.holes ?? []).some((h) => inRing(h, x, z))) cover(x, z, { bottom: d.top - d.thickness, top: d.top, what: d.kind }); }
for (const r of roads.roads) for (let i = 0; i + 1 < r.n; i++) { const ax = r.x[i]!, az = r.z[i]!, dx = r.x[i + 1]! - ax, dz = r.z[i + 1]! - az, L = Math.hypot(dx, dz), mid = (r.y[i]! + r.y[i + 1]!) / 2; if (L < 0.01) continue; for (let s = 0; s < L; s += 0.25) for (let o = -r.half - 0.1; o < r.half + 0.15; o += 0.25) { const y = r.y[i]! + ((r.y[i + 1]! - r.y[i]!) * s) / L, x = ax + (dx * s - dz * o) / L, z = az + (dz * s + dx * o) / L; if (y > 8.95) continue; if (mid < OPEN) filled.add(key(x, z)); else if (Math.abs(o) < r.half - 0.3) cover(x, z, { bottom: y - THICK, top: y, what: 'ramp' }); } }

// (a) surfaces above every such spot
const above = new Map<number, number[]>(), g = scene.things.find((t) => t.what.startsWith('ground'))!.mesh, P = g.pos, S = g.stride;
for (let i = 0; i < g.idx.length; i += 3) {
  const a = g.idx[i]! * S, b = g.idx[i + 1]! * S, c = g.idx[i + 2]! * S, ax = P[a]!, ay = P[a + 1]!, az = P[a + 2]!, bx = P[b]!, by = P[b + 1]!, bz = P[b + 2]!, cx = P[c]!, cy = P[c + 1]!, cz = P[c + 2]!; if (Math.max(ay, by, cy) < HEAD) continue;
  const area = (bx - ax) * (cz - az) - (cx - ax) * (bz - az); if (Math.abs(area) < 1e-6) continue; const up = area < 0 ? 1 : -1;
  for (let x = Math.floor(Math.min(ax, bx, cx) / CELL) * CELL + 0.25; x <= Math.max(ax, bx, cx); x += CELL) for (let z = Math.floor(Math.min(az, bz, cz) / CELL) * CELL + 0.25; z <= Math.max(az, bz, cz); z += CELL) { const k = key(x, z); if (!roof.has(k)) continue; const u = ((bx - x) * (cz - z) - (cx - x) * (bz - z)) / area, v = ((cx - x) * (az - z) - (ax - x) * (cz - z)) / area, w = 1 - u - v; if (u < -1e-6 || v < -1e-6 || w < -1e-6) continue; const y = u * ay + v * by + w * cy; if (y < HEAD) continue; const l = above.get(k); if (l) l.push(y, up); else above.set(k, [y, up]); }
}
/** (`none` counts only spots whose neighbours are covered as well: at the very edge of a deck the sampling may miss it.) */
interface Patch { n: number; x: number; z: number; what: string }
const open = new Map<string, Patch>(), none = new Map<string, Patch>(), note = (m: Map<string, Patch>, x: number, z: number, what: string): void => { const k = `${what},${Math.round(x / 12)},${Math.round(z / 12)}`, q = m.get(k); if (q) { q.n++; q.x += x; q.z += z; } else m.set(k, { n: 1, x, z, what }); };
for (const [k, l] of roof) { const x = (Math.floor(k / 16000) - 8000) * CELL + 0.25, z = ((k % 16000) - 8000) * CELL + 0.25, s = above.get(k); if (filled.has(k)) continue; if (!s) { if ([1, -1, 16000, -16000].every((d) => roof.has(k + d))) note(none, x, z, l[0]!.what); continue; } let low = 0; for (let i = 2; i < s.length; i += 2) if (s[i]! < s[low]!) low = i; if (s[low + 1]! > 0) note(open, x, z, l[0]!.what); }
const show = (title: string, m: Map<string, Patch>): number => { const l = [...m.values()].filter((q) => q.n * CELL * CELL > 1).sort((a, b) => b.n - a.n), sum = l.reduce((s, q) => s + q.n, 0) * CELL * CELL; console.log(`${title}: ${sum.toFixed(0)} m² in ${l.length} places`); for (const q of ALL ? l : l.slice(0, 16)) console.log(`   ${(q.n * CELL * CELL).toFixed(0).padStart(5)} m²  ${q.what.padEnd(10)} around (${(q.x / q.n).toFixed(0)}, ${(q.z / q.n).toFixed(0)})`); return l.length; };
console.log(`${(roof.size * CELL * CELL).toFixed(0)} m² below decks and ramps`);
const bad = show('NO UNDERSIDE, one sees the back of the roadway', open) + show('NOTHING OVERHEAD at all', none);

// (b) whatever has a corner inside a deck
const through = new Map<string, { what: string; x: number; z: number; y0: number; y1: number; n: number; of: string }>(), q3 = [0, 0, 0];
for (const t of scene.things) {
  if (/^(ground|expressway|column|tree|cycle track|shop sign|sign of|cornice|balcony)/.test(t.what)) continue; const m = t.mesh, big = m.max[0]! - m.min[0]! > 40, count = m.pos.length / m.stride; if (t.y + m.max[1]! * t.sy < HEAD) continue;
  if (!big && !roof.has(key(t.x, t.z)) && Math.hypot(m.max[0]!, m.max[2]!) < 0.6) continue;
  for (let i = 0; i < count; i++) { place(t, i, q3); const l = roof.get(key(q3[0]!, q3[2]!)); if (!l) continue; for (const r of l) if (q3[1]! > r.bottom + 0.1 && q3[1]! < r.top + 6 && (q3[1]! < r.top - 0.1 || t.y < r.bottom - 1)) { const k = big ? `${t.what},${Math.round(q3[0]! / 12)},${Math.round(q3[2]! / 12)}` : `${t.what},${t.x.toFixed(1)},${t.z.toFixed(1)}`, e = through.get(k); if (e) { e.n++; e.y0 = Math.min(e.y0, q3[1]!); e.y1 = Math.max(e.y1, q3[1]!); } else through.set(k, { what: t.what, x: q3[0]!, z: q3[2]!, y0: q3[1]!, y1: q3[1]!, n: 1, of: t.of }); } }
}
console.log(`STICKS THROUGH OR INTO A DECK: ${through.size}`);
for (const [what, l] of Map.groupBy(through.values(), (e) => e.what)) { console.log(`   ${what}: ${l.length}`); for (const e of ALL ? l : l.slice(0, 6)) console.log(`       (${e.x.toFixed(1)}, ${e.z.toFixed(1)}) ${e.y0.toFixed(1)} … ${e.y1.toFixed(1)} m  [${e.of}]`); }
process.exitCode = bad || through.size ? 1 : 0;
