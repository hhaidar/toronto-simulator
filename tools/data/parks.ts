/**
 * Names of parks, squares, gardens, beaches and lanes for walkers, for the map and its search: public/data/parks.json, for each sheet of the map its own.
 *   bun tools/data/parks.ts        SHEET=midtown bun tools/data/parks.ts
 * The streets file has the ground of all of them but no names. Outlines are coarse, they only tell whether a point lies inside.
 */
import { WORLD } from '../../src/shared/geo-ref.ts';
import type { ParksFile } from '../../src/ui/parks.ts';
import { baked } from '../lib/where.ts';
import { assemble, isClosed, loadOsm, wayLine, type Tags } from './streets-osm.ts';

const o = await loadOsm(), parks: ParksFile['parks'] = [], streets = new Set(o.ways.filter((w) => w.tags.highway && w.tags.name && !isClosed(w) && w.tags.highway !== 'pedestrian').map((w) => w.tags.name!));
/** What it is, in one word; '' = nothing that belongs on a map. */
function kindOf(t: Tags): string {
  const n = t.name, open = t.leisure ?? t.place ?? (t.highway === 'pedestrian' || /^(grass|recreation_ground|village_green|cemetery)$/.test(t.landuse ?? '')); if (!n || t.building || t.access === 'private' || /dog|leash|lawn|parking/i.test(n)) return '';
  if (open && !/^The Park\b/.test(n) && (t.place === 'square' || /\b(Square|Plaza|Courtyard)( West| East)?$/.test(n))) return 'Square'; if (t.natural === 'beach') return 'Beach'; if (t.leisure === 'marina') return 'Marina'; if (open && (t.leisure === 'garden' || /\bGardens?\b/.test(n))) return 'Garden';
  if (/^(park|nature_reserve|common)$/.test(t.leisure ?? '') || t.landuse === 'recreation_ground' || (open && /\bPark$/.test(n))) return 'Park'; if (t.landuse === 'cemetery') return 'Cemetery'; if (t.man_made === 'pier') return 'Pier'; if (/\bWave ?Deck$/i.test(n)) return 'Boardwalk'; if (t.highway === 'pedestrian') return streets.has(n) ? '' : 'On foot only'; if (t.tourism === 'attraction') return 'Sight'; return '';
}
const M = 14, area = (r: readonly number[]): number => { let a = 0; for (let i = 0, n = r.length; i < n; i += 2) { const j = (i + 2) % n; a += r[i]! * r[j + 1]! - r[j]! * r[i + 1]!; } return Math.abs(a / 2); };
/** The part of a ring on one side of a line. */
function cut(r: readonly number[], axis: 0 | 1, at: number, below: boolean): number[] { const out: number[] = [], n = r.length; for (let i = 0; i < n; i += 2) { const j = (i + 2) % n, a = r[i + axis]!, b = r[j + axis]!, inA = below ? a <= at : a >= at, inB = below ? b <= at : b >= at; if (inA) out.push(r[i]!, r[i + 1]!); if (inA !== inB) { const t = (at - a) / (b - a); out.push(r[i]! + (r[j]! - r[i]!) * t, r[i + 1]! + (r[j + 1]! - r[i + 1]!) * t); } } return out; }
const apart = (x: number, z: number, ax: number, az: number, bx: number, bz: number): number => { const dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(ax + dx * t - x, az + dz * t - z); };
/** Fewer points, none of them more than `e` metres off. */
function coarse(p: readonly number[], e: number): number[] { const n = p.length / 2; if (n < 5) return [...p]; let k = 0, far = 0; for (let i = 1; i < n; i++) { const d = Math.hypot(p[i * 2]! - p[0]!, p[i * 2 + 1]! - p[1]!); if (d > far) { far = d; k = i; } }
  const run = (a: number, b: number): number[] => { let m = -1, d = e; for (let i = a + 1; i < b; i++) { const v = apart(p[(i % n) * 2]!, p[(i % n) * 2 + 1]!, p[a * 2]!, p[a * 2 + 1]!, p[(b % n) * 2]!, p[(b % n) * 2 + 1]!); if (v > d) { d = v; m = i; } } return m < 0 ? [p[a * 2]!, p[a * 2 + 1]!] : [...run(a, m), ...run(m, b)]; }; return [...run(0, k), ...run(k, n)]; }
const inside = (r: readonly number[], x: number, z: number): boolean => { let c = false; for (let i = 0, n = r.length, j = n - 2; i < n; j = i, i += 2) if (r[i + 1]! > z !== r[j + 1]! > z && x < ((r[j]! - r[i]!) * (z - r[i + 1]!)) / (r[j + 1]! - r[i + 1]!) + r[i]!) c = !c; return c; };
/** Where its name has the most room, rather in the middle. */
function middle(r: readonly number[]): [number, number] {
  let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9; for (let i = 0; i < r.length; i += 2) { x0 = Math.min(x0, r[i]!); x1 = Math.max(x1, r[i]!); z0 = Math.min(z0, r[i + 1]!); z1 = Math.max(z1, r[i + 1]!); } const mx = (x0 + x1) / 2, mz = (z0 + z1) / 2, size = Math.hypot(x1 - x0, z1 - z0) || 1; let best = -1e9, at: [number, number] = [mx, mz];
  for (let i = 0; i <= 40; i++) for (let k = 0; k <= 40; k++) { const x = x0 + ((x1 - x0) * i) / 40, z = z0 + ((z1 - z0) * k) / 40; if (!inside(r, x, z)) continue; let d = 1e9; for (let e = 0, n = r.length; e < n; e += 2) d = Math.min(d, apart(x, z, r[e]!, r[e + 1]!, r[(e + 2) % n]!, r[(e + 3) % n]!)); const v = d - (Math.hypot(x - mx, z - mz) / size) * d * 0.7; if (v > best) { best = v; at = [x, z]; } } return at;
}
function add(name: string, kind: string, ring: readonly number[]): void {
  let r: number[] = [...ring]; r = cut(cut(cut(cut(r, 0, WORLD.minX + M, false), 0, WORLD.maxX - M, true), 1, WORLD.minZ + M, false), 1, WORLD.maxZ - M, true); if (r.length < 6) return; const a = area(r); if (a < 90) return;
  const [x, z] = middle(r), out = coarse(r, 2.5).map(Math.round), old = parks.find((p) => p.name === name && Math.hypot(p.x - x, p.z - z) < 260); if (old) { if (old.area >= a) return; parks.splice(parks.indexOf(old), 1); } parks.push({ name, kind, x: Math.round(x), z: Math.round(z), area: Math.round(a), ring: out });
}
for (const w of o.ways) { const kind = kindOf(w.tags); if (kind && isClosed(w)) add(w.tags.name!, kind, wayLine(o, w, true)); }
for (const r of o.rels) { const kind = kindOf(r.tags); if (kind) for (const ring of assemble(o, r.members.filter((m) => m.t === 1 && m.role !== 'inner').map((m) => m.ref)).rings) add(r.tags.name!, kind, ring); }
for (const n of o.nodes) { const kind = kindOf(n.tags); if (((kind === 'Square' && n.tags.place === 'square') || kind === 'Boardwalk') && !parks.some((p) => p.name === n.tags.name)) add(n.tags.name!, kind, [0, 1, 2, 3, 4, 5, 6, 7].flatMap((i) => [n.x + Math.cos((i * Math.PI) / 4) * 14, n.z + Math.sin((i * Math.PI) / 4) * 14])); }
parks.sort((a, b) => b.area - a.area); const file: ParksFile = { version: 1, attribution: 'Names and outlines © OpenStreetMap contributors (ODbL).', parks }, text = JSON.stringify(file); await Bun.write(baked('parks.json'), text); console.log(`${baked('parks.json')}: ${parks.length} names, ${(text.length / 1024).toFixed(0)} KB`);
