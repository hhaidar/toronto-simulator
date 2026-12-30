/**
 * Is the valley as deep, as wide and as high as the real one? Cuts across it every half kilometre of the parkway and compares the heights of the drawn world with the measured ground (ground.ts): both rims, the floor,
 * the river, the parkway, Bayview Avenue, the railway and the trails; then all of the ground at once.
 *
 *   SHEET=valley bun tools/valley/sections.ts [metres between two cuts]        metres above the sea, drawn / measured; exits with 1 if the ground is further off than LIMITS
 */
import type { StreetsFile } from '../../src/shared/city-types.ts';
import { beyond } from '../../src/shared/core.ts';
import { WORLD } from '../../src/shared/geo-ref.ts';
import { riseAt, setLand, type RiseFile } from '../../src/shared/rise.ts';
import { V_BOX, setValley, spanned, V_CELL, valleyAt, type ValleyFile } from '../../src/shared/valley.ts';
import { baked } from '../lib/where.ts';
import { groundAt, STANDIN } from './ground.ts';

const SHORE = 76.6, EVERY = Number(process.argv[2] ?? 500), REACH = 620, STEP = 4, /** half of the ground may be off by this much, nine tenths by this much */ LIMITS = [0.6, 2.2] as const, MARGIN = 260;
const s = (await Bun.file(baked('streets.json')).json()) as StreetsFile, land = (await Bun.file(baked('rise.json')).json()) as RiseFile & { valley: ValleyFile & { river: number[][] } }; setLand(land); setValley(land.valley);
const drawn = (x: number, z: number): number => SHORE + riseAt(x, z) + valleyAt(x, z), f = (v: number): string => v.toFixed(1), within = (x: number, z: number): boolean => beyond(x, z) < -5;
interface Way { name: string; pts: readonly number[]; y: (i: number) => number }
const ways: Way[] = [...s.edges.filter((e) => /^(Don Valley Parkway|Bayview Avenue)$/.test(e.name)).map((e): Way => ({ name: e.name === 'Bayview Avenue' ? 'Bayview' : 'parkway', pts: e.pts, y: (i) => e.elev?.[i] ?? 0 })), ...(s.tracks ?? []).map((t): Way => ({ name: t.kind === 'trail' ? 'trail' : t.kind === 'old' ? 'old railway' : 'railway', pts: t.pts, y: (i) => t.elev[i]! })), ...land.valley.river.map((r): Way => ({ name: 'river', pts: r.filter((_, i) => i % 5 < 2), y: (i) => r[i * 5 + 2]! }))];
/** Where a way crosses the cut from a to b: how far along, and its height above the sea. */
const crossings = (ax: number, az: number, bx: number, bz: number): { name: string; at: number; y: number; x: number; z: number }[] => ways.flatMap((w) => { const out: { name: string; at: number; y: number; x: number; z: number }[] = []; for (let i = 1; i < w.pts.length / 2; i++) { const cx = w.pts[i * 2 - 2]!, cz = w.pts[i * 2 - 1]!, dx = w.pts[i * 2]! - cx, dz = w.pts[i * 2 + 1]! - cz, ux = bx - ax, uz = bz - az, k = ux * dz - uz * dx; if (Math.abs(k) < 1e-9) continue; const t = ((cx - ax) * dz - (cz - az) * dx) / k, q = ((cx - ax) * uz - (cz - az) * ux) / k; if (t < 0 || t > 1 || q < 0 || q >= 1) continue; const x = cx + dx * q, z = cz + dz * q; out.push({ name: w.name, at: t, x, z, y: SHORE + riseAt(x, z) + w.y(i - 1) + (w.y(i) - w.y(i - 1)) * q }); } return out; });

// one line down the middle of the parkway, from the north to the lake
const main = s.edges.filter((e) => e.name === 'Don Valley Parkway').flatMap((e) => Array.from({ length: e.pts.length / 2 }, (_, i) => [e.pts[i * 2]!, e.pts[i * 2 + 1]!] as const)).filter(([x, z]) => within(x, z)).sort((a, b) => a[1] - b[1]), line: [number, number][] = []; let here = main[0]!;
for (let run = 0; ;) { line.push([here[0], here[1]]); const next = main.filter(([x, z]) => { const d = Math.hypot(x - here[0], z - here[1]), was = line.at(-6); return d > 28 && d < 75 && (!was || (x - here[0]) * (here[0] - was[0]) + (z - here[1]) * (here[1] - was[1]) > 0) && (was || z > here[1]); }).sort((a, b) => Math.hypot(a[0] - here[0], a[1] - here[1]) - Math.hypot(b[0] - here[0], b[1] - here[1]))[0]; if (!next || run++ > 900) break; here = next; }
console.log(`${STANDIN ? 'compared with the GUESS, not with measured ground\n' : ''}drawn / measured, metres above the sea; * on a bridge`); let run = 0, due = 0; const off = new Map<string, number[]>(), note = (k: string, d: number): void => { const l = off.get(k); if (l) l.push(d); else off.set(k, [d]); };
for (let i = 1; i + 1 < line.length; i++) {
  const [x, z] = line[i]!, p = line[Math.max(0, i - 4)]!, q = line[Math.min(line.length - 1, i + 4)]!; run += Math.hypot(x - line[i - 1]![0], z - line[i - 1]![1]); if (run < due) continue; due += EVERY; const L = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, nx = -(q[1] - p[1]) / L, nz = (q[0] - p[0]) / L; // (to the right of somebody driving south: west)
  const cut: { d: number; x: number; z: number; real: number }[] = []; for (let d = -REACH; d <= REACH; d += STEP) { const a = x + nx * d, b = z + nz * d, real = groundAt(a, b); if (within(a, b) && !Number.isNaN(real)) cut.push({ d, x: a, z: b, real }); } if (cut.length < 40) continue;
  const floor = cut.reduce((a, b) => (b.real < a.real ? b : a)), rim = (side: number): string => { const l = cut.filter((c) => (c.d - floor.d) * side > 0).sort((a, b) => (a.d - b.d) * side); if (l.length < 12) return 'beyond the map'; const top = Math.max(...l.map((c) => c.real)), e = l.find((c) => c.real > floor.real + (top - floor.real) * 0.9)!, own = spanned(e.x, e.z) ? e.real : drawn(e.x, e.z), twin = l.find((c) => drawn(c.x, c.z) > floor.real + (top - floor.real) * 0.9); note('rim', own - e.real); if (twin) note('place of the rim', twin.d - e.d); return `${f(own)} / ${f(e.real)} at ${Math.abs(e.d).toFixed(0)} m${twin && Math.abs(twin.d - e.d) > 12 ? ` (drawn at ${Math.abs(twin.d).toFixed(0)} m)` : ''}`; };
  const a = cut[0]!, b = cut.at(-1)!, hits = crossings(a.x, a.z, b.x, b.z), seen = new Set<string>(), parts: string[] = []; note('floor', drawn(floor.x, floor.z) - floor.real);
  for (const h of hits.sort((m, n) => m.name.localeCompare(n.name))) { const real = groundAt(h.x, h.z), over = h.name !== 'river' && h.y - drawn(h.x, h.z) > 1.2; if (!over) note(h.name, h.y - real); const k = `${h.name} ${f(h.y)} / ${f(real)}${over ? '*' : ''}`; if (!seen.has(k)) { seen.add(k); parts.push(k); } }
  const cross = s.edges.filter((e) => e.name && !e.elev && !/Parkway/.test(e.name)).reduce((m, e) => { const d = Math.hypot(e.pts[0]! - x, e.pts[1]! - z); return d < m.d ? { d, name: e.name } : m; }, { d: 1e9, name: '' }).name;
  console.log(`${(run / 1000).toFixed(1)} km (${x.toFixed(0)}, ${z.toFixed(0)}), by ${cross}: west ${rim(1)}, east ${rim(-1)}, floor ${f(drawn(floor.x, floor.z))} / ${f(floor.real)}\n      ${parts.join(', ')}`);
}
const mid = (l: number[], q: number): number => { const v = l.map(Math.abs).sort((a, b) => a - b); return v[Math.min(v.length - 1, Math.floor(v.length * q))]!; };
console.log(['', 'how far off, half of the places / nine of ten:', ...[...off].map(([k, l]) => `  ${k}: ${mid(l, 0.5).toFixed(2)} / ${mid(l, 0.9).toFixed(2)} m (${l.length})`)].join('\n'));
const low: number[] = [], high: number[] = [], far: [number, number, number][] = []; for (let z = WORLD.minZ + MARGIN; z < WORLD.maxZ - MARGIN; z += V_CELL * 2) for (let x = V_BOX.minX + MARGIN; x < WORLD.maxX - MARGIN; x += V_CELL * 2) { const real = groundAt(x, z); if (!within(x, z) || Number.isNaN(real) || spanned(x, z)) continue; const y = valleyAt(x, z), d = SHORE + riseAt(x, z) + y - real; (y < -0.5 ? low : high).push(d); if (Math.abs(d) > 5) far.push([d, x, z]); }
const share = (l: number[], m: number): string => `${((l.filter((d) => Math.abs(d) < m).length / l.length) * 100).toFixed(1)} %`; for (const [k, l] of [['the valley', low], ['the table land', high]] as const) console.log(`all of ${k}: half within ${mid(l, 0.5).toFixed(2)} m, nine tenths within ${mid(l, 0.9).toFixed(2)} m, ${share(l, 1)} within 1 m, ${share(l, 3)} within 3 m (${l.length} places)`);
const spots = new Map<string, [number, number]>(); for (const [d, x, z] of far) { const k = `${Math.round(x / 200) * 200}, ${Math.round(z / 200) * 200}`, v = spots.get(k) ?? [0, 0]; spots.set(k, [v[0] + 1, Math.abs(d) > Math.abs(v[1]) ? d : v[1]]); }
console.log(`more than 5 m off at ${far.length} places, most of them near: ${[...spots].sort((a, b) => b[1][0] - a[1][0]).slice(0, 8).map(([k, [n, d]]) => `(${k}) ${n}, up to ${d.toFixed(0)} m`).join('; ')}`);
process.exit(mid(low, 0.5) > LIMITS[0] || mid(low, 0.9) > LIMITS[1] ? 1 : 0);
