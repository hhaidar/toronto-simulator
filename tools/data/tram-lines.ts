/**
 * Does every line of the TTC run? Lists the streetcar lines the simulation finds along the tracks: number, destination, length, stops, streets.
 *   bun tools/data/tram-lines.ts [folder with public/data]      exit code 1 if a line of src/sim/services.ts is missing, leaves out one of its streets, or leaves the rails
 */
import type { StreetsFile } from '../../src/shared/city-types.ts';
import { SERVICES, isStreet, mendTracks } from '../../src/sim/services.ts';
import { tramRoutes, type Route } from '../../src/sim/tracks.ts';
import { bakedJson } from '../lib/read.ts';

const folder = process.argv[2], s = (folder ? await Bun.file(`${folder}/public/data/streets.json`).json() : await bakedJson('streets.json')) as StreetsFile, joins = mendTracks(s), routes = tramRoutes(s), bad: string[] = [];
const at = (x: number, z: number): string => `(${x.toFixed(0)}, ${z.toFixed(0)})`, gap = (l: number[]): number => { let q = 0; for (let k = 0; k + 3 < l.length; k += 2) q += Math.hypot(l[k + 2]! - l[k]!, l[k + 3]! - l[k + 1]!); return q; };
console.log(`${s.tram.length} pieces of track; gaps below bridges that are closed: ${joins.length}`); for (const l of joins) console.log(`   ${at(l[0]!, l[1]!)} to ${at(l.at(-2)!, l.at(-1)!)}, ${gap(l).toFixed(0)} m`);

/** Everything by cells: names of streets, and rails. */
const G = 16, key = (a: number, b: number): number => a * 65536 + b, names = new Map<number, [number, number, number, number, string][]>(), rails = new Map<number, [number, number, number, number][]>();
const put = <T extends [number, number, number, number, ...unknown[]]>(m: Map<number, T[]>, q: T, r: number): void => { for (let a = Math.floor((Math.min(q[0], q[2]) - r) / G); a <= Math.floor((Math.max(q[0], q[2]) + r) / G); a++) for (let b = Math.floor((Math.min(q[1], q[3]) - r) / G); b <= Math.floor((Math.max(q[1], q[3]) + r) / G); b++) { const k = key(a, b), l = m.get(k); if (l) l.push(q); else m.set(k, [q]); } };
const away = (q: readonly [number, number, number, number, ...unknown[]], x: number, z: number): number => { const dx = q[2] - q[0], dz = q[3] - q[1], t = Math.max(0, Math.min(1, ((x - q[0]) * dx + (z - q[1]) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(q[0] + dx * t - x, q[1] + dz * t - z); };
for (const e of s.edges) if (!e.elev && e.name) for (let i = 0; i + 3 < e.pts.length; i += 2) put(names, [e.pts[i]!, e.pts[i + 1]!, e.pts[i + 2]!, e.pts[i + 3]!, e.name], 26);
for (const l of [...s.tram, ...joins]) for (let i = 0; i + 3 < l.length; i += 2) put(rails, [l[i]!, l[i + 1]!, l[i + 2]!, l[i + 3]!], 1);
/** The street beside a track: the one that runs the same way. */
const street = (x: number, z: number, ux: number, uz: number): string => { let b = '', d = 26; for (const q of names.get(key(Math.floor(x / G), Math.floor(z / G))) ?? []) { const l = Math.hypot(q[2] - q[0], q[3] - q[1]) || 1, w = away(q, x, z); if (w < d && Math.abs((q[2] - q[0]) * ux + (q[3] - q[1]) * uz) / l > 0.8) { d = w; b = q[4]; } } return b; };

const used = new Set<number>(), spot = (x: number, z: number): number => Math.round(x / 2) * 65536 + Math.round(z / 2);
const passed = (r: Route): Map<string, number> => { const m = new Map<string, number>(); for (let i = 10; i < r.n - 1; i += 10) { const dx = r.x[i + 1]! - r.x[i]!, dz = r.z[i + 1]! - r.z[i]!, l = Math.hypot(dx, dz) || 1, n = street(r.x[i]!, r.z[i]!, dx / l, dz / l); if (n) m.set(n, (m.get(n) ?? 0) + 10); } return m; };
const all = routes.map((r) => ({ r, by: passed(r) }));
console.log(`\n${routes.length} lines`);
for (const { r, by } of all) {
  console.log(`  ${r.line.padEnd(5)}${r.signs.map((q) => q.to).join(', back ').padEnd(34)}${String(r.n).padStart(6)} m  ${String(r.stops.length).padStart(2)} stops  ${r.rimStart ? 'edge' : 'tunnel'} to ${r.rimEnd ? 'edge' : 'tunnel'}  ${r.weight < 0.5 ? 'rare  ' : ''}${[...by].filter(([, m]) => m > 60).sort((a, b) => b[1] - a[1]).map(([n, m]) => `${n} ${m}`).join(', ')}`);
  let off = 0, where = ''; for (let i = 0; i < r.n; i++) { const x = r.x[i]!, z = r.z[i]!; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) used.add(spot(x + a * 2, z + b * 2)); let d = 9; for (const q of rails.get(key(Math.floor(x / G), Math.floor(z / G))) ?? []) d = Math.min(d, away(q, x, z)); if (d > 0.6) { off++; where ||= at(x, z); } }
  if (off > 45) bad.push(`${r.line} leaves the rails for ${off} m, first at ${where}`);
}
const done = new Set<Route>(); // (on the joined map a line comes twice, once on either side of the gap)
for (const v of SERVICES) {
  const it = all.find(({ r }) => r.line === v.no && r.signs[0]!.to === v.to && r.weight >= 0.5 && !done.has(r) && r.x[0]! >= (v.from ?? -Infinity)); if (it) done.add(it.r); if (!it) { if (v.outside) console.log(`  ${v.no.padEnd(5)}${v.to}: outside this map`); else bad.push(`${v.no} to ${v.to} is missing`); continue; }
  for (const [name] of v.legs) { const m = [...it.by].reduce((q, [n, w]) => (isStreet(n, name) ? q + w : q), 0); if (m < 90) bad.push(`${v.no} to ${v.to} hardly runs on ${name}: ${m} m`); }
}
const bare = new Map<string, number>(), sum = new Map<string, number>();
for (const l of s.tram) for (let i = 0; i + 3 < l.length; i += 2) { const dx = l[i + 2]! - l[i]!, dz = l[i + 3]! - l[i + 1]!, L = Math.hypot(dx, dz); for (let u = 2; u < L; u += 5) { const x = l[i]! + (dx * u) / L, z = l[i + 1]! + (dz * u) / L, n = street(x, z, dx / L, dz / L) || 'no street'; sum.set(n, (sum.get(n) ?? 0) + 5); if (!used.has(spot(x, z))) bare.set(n, (bare.get(n) ?? 0) + 5); } }
console.log(`\ntracks that no line uses: ${[...bare].filter(([, m]) => m > 150).sort((a, b) => b[1] - a[1]).map(([n, m]) => `${n} ${m} of ${sum.get(n)} m`).join(', ')}`);
for (const [n, m] of bare) if (SERVICES.some((v) => !v.outside && v.legs.some(([q]) => isStreet(n, q) && q !== 'Dufferin Street')) && m > sum.get(n)! * 0.25 && m > 150) bad.push(`${m} of ${sum.get(n)} m of track on ${n} without a line`);
console.log(bad.length ? `\nWRONG\n   ${bad.join('\n   ')}` : '\nevery line runs');
process.exit(bad.length ? 1 : 0);
