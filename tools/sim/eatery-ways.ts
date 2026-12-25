/**
 * Do guests and staff of the well-known places to eat keep clear of what stands there? Takes everything of house and room between knee and chest height and goes along the line, the way out, the ways
 * to every seat and from the yard to the street, and those of the waiters, as somebody RADIUS wide on each side.
 *   bun tools/sim/eatery-ways.ts [id …] [--radius 0.1]      (exit code 1 if somebody would walk through something)
 */
import type { Geo } from '../../src/core/geo.ts';
import { LANDMARKS } from '../../src/models/landmarks/index.ts';
import { EATERIES, type XZ } from '../../src/shared/eateries.ts';

const args = process.argv.slice(2), at = args.indexOf('--radius'), RADIUS = at < 0 ? 0.1 : +args[at + 1]!, only = args.filter((a, i) => !a.startsWith('--') && (at < 0 || i !== at + 1)), CELL = 0.05;
/** The last stretch to a seat leads past one's own chair. */ const CHAIR = 0.75;
let bad = 0;

for (const e of EATERIES) {
  if (only.length && !only.includes(e.id)) continue;
  const d = LANDMARKS.find((l) => l.id === e.id); if (!d) { console.log(`${e.id}: no house`); bad++; continue; }
  const b = d.build(), low = e.floor + 0.5, high = e.floor + 1.15, cells = new Set<string>(), c = Math.cos(d.yaw ?? 0), s = Math.sin(d.yaw ?? 0);
  const local = ([x, z]: XZ): XZ => { const a = x - d.x, q = z - d.z; return [a * c - q * s, a * s + q * c]; };
  for (const g of [b.geo, ...(b.pieces ?? []).map((p) => p.lods[0]!)] as Geo[]) for (let t = 0; t < g.idx.length; t += 3) {
    const v = [0, 1, 2].map((k) => { const i = g.idx[t + k]! * 3; return [g.pos[i]!, g.pos[i + 1]!, g.pos[i + 2]!] as const; }), [A, B, C] = v as [typeof v[0], typeof v[0], typeof v[0]];
    if (Math.max(A[1], B[1], C[1]) < low || Math.min(A[1], B[1], C[1]) > high) continue;
    const n = Math.max(1, Math.ceil(Math.max(Math.hypot(A[0] - B[0], A[1] - B[1], A[2] - B[2]), Math.hypot(B[0] - C[0], B[1] - C[1], B[2] - C[2]), Math.hypot(C[0] - A[0], C[1] - A[1], C[2] - A[2])) / 0.04));
    for (let i = 0; i <= n; i++) for (let j = 0; j <= n - i; j++) { const p = i / n, q = j / n, r = 1 - p - q, y = A[1] * p + B[1] * q + C[1] * r; if (y >= low && y <= high) cells.add(`${Math.round((A[0] * p + B[0] * q + C[0] * r) / CELL)},${Math.round((A[2] * p + B[2] * q + C[2] * r) / CELL)}`); }
  }
  const hit = (x: number, z: number): boolean => { const m = Math.ceil(RADIUS / CELL); for (let i = -m; i <= m; i++) for (let j = -m; j <= m; j++) if (Math.hypot(i, j) * CELL <= RADIUS && cells.has(`${Math.round(x / CELL) + i},${Math.round(z / CELL) + j}`)) return true; return false; };
  const found: string[] = [], go = (name: string, way: readonly XZ[], spare = 0): void => { const l = way.map(local); for (let i = 0; i + 1 < l.length; i++) { const [x0, z0] = l[i]!, [x1, z1] = l[i + 1]!, L = Math.hypot(x1 - x0, z1 - z0); for (let q = 0; q <= L; q += 0.1) { if (i === l.length - 2 && L - q < spare) break; const x = x0 + ((x1 - x0) * q) / L, z = z0 + ((z1 - z0) * q) / L; if (hit(x, z)) { found.push(`${name} at ${x.toFixed(2)},${z.toFixed(2)}`); return; } } } };
  go('line', e.line); go('way out', e.exit); e.seats.forEach((q, k) => { go(`way to seat ${k}`, [e.line[0]!, ...q.way, [q.x, q.z]], CHAIR); if (q.home) go(`way from seat ${k}`, q.home); });
  for (const [x, z, , act, rounds] of e.crew) { const [u, w] = local([x, z]); if (hit(u, w)) found.push(`${act} at ${u.toFixed(2)},${w.toFixed(2)}`); if (rounds) go('waiter', rounds.map(([a, q]): XZ => [a, q])); }
  if (found.length) bad++; console.log(`${e.id}: ${found.length ? `${found.length} times through something: ${found.slice(0, 8).join(' | ')}` : 'all ways are clear'}`);
}
process.exit(bad ? 1 : 0);
