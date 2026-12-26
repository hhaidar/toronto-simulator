/**
 * Does grass, or anything else of the ground, lie over a raised road of the Don Valley sheet, or does the lake? Walks along every one of them, in the middle and along both sides, and looks for ground above the road.
 *
 *   SHEET=valley bun tools/valley/over.ts [how many places to name]        exits with 1 if there are more than a few
 */
import type { StreetsFile } from '../../src/shared/city-types.ts';
import { LAKE_Y } from '../../src/shared/geo-ref.ts';
import { riseAt } from '../../src/shared/rise.ts';
import { VALLEY } from '../../src/shared/valley.ts';
import { K } from '../../src/world/ground.ts';
import { loadScene } from '../data/extras/scene.ts';
import { baked } from '../lib/where.ts';

if (!VALLEY) throw new Error('only for SHEET=valley');
/** Every so many metres along the road; so far inside its edge; squares in which the ground is looked up; places that may be wrong. */
const STEP = 2, SIDE = 0.7, CELL = 4, FEW = 20;
const { things } = await loadScene(), s = (await Bun.file(baked('streets.json')).json()) as StreetsFile, names = Object.fromEntries(Object.entries(K).map(([k, v]) => [v, k])) as Record<number, string>;
const cells = new Map<number, number[]>(), T: number[] = [], kind: string[] = [], key = (u: number, v: number): number => u * 1e5 + v;
for (const t of things) {
  if (!t.what.startsWith('ground')) continue; const { pos: p, idx, stride: q } = t.mesh;
  for (let i = 0; i < idx.length; i += 3) {
    const v = [0, 1, 2].flatMap((k) => { const o = idx[i + k]! * q; return [p[o]! + t.x, p[o + 1]!, p[o + 2]! + t.z]; }) as number[], [ax, , az, bx, , bz, cx, , cz] = v as [number, number, number, number, number, number, number, number, number]; if (Math.abs((bx - ax) * (cz - az) - (bz - az) * (cx - ax)) < 1e-4) continue;
    const name = q > 5 ? (names[Math.floor(p[idx[i]! * q + 5]!)] ?? '?') : '?'; if (/^(Road|Kerb|Walk|Deck)$/.test(name)) continue; const n = kind.length; T.push(...v); kind.push(name);
    for (let u = Math.floor(Math.min(ax, bx, cx) / CELL); u <= Math.floor(Math.max(ax, bx, cx) / CELL); u++) for (let w = Math.floor(Math.min(az, bz, cz) / CELL); w <= Math.floor(Math.max(az, bz, cz) / CELL); w++) { const l = cells.get(key(u, w)); if (l) l.push(n); else cells.set(key(u, w), [n]); }
  }
}
/** The highest ground above y at a place, up to the height of a car. */
const above = (x: number, z: number, y: number): [number, string] | null => { let hit: [number, string] | null = null; for (const n of cells.get(key(Math.floor(x / CELL), Math.floor(z / CELL))) ?? []) { const k = n * 9, ax = T[k]!, ay = T[k + 1]!, az = T[k + 2]!, ux = T[k + 3]! - ax, uz = T[k + 5]! - az, vx = T[k + 6]! - ax, vz = T[k + 8]! - az, det = ux * vz - uz * vx, a = ((x - ax) * vz - (z - az) * vx) / det, b = ((z - az) * ux - (x - ax) * uz) / det; if (a < 0 || b < 0 || a + b > 1) continue; const h = ay + (T[k + 4]! - ay) * a + (T[k + 7]! - ay) * b; if (h > y + 0.012 && h < y + 2.5 && (!hit || h > hit[0])) hit = [h, kind[n]!]; } return hit; };
let all = 0, bad = 0, wet = 0; const where = new Map<string, number>();
s.edges.forEach((e, i) => { if (!e.elev) return; let run = 0; for (let a = 2; a < e.pts.length; a += 2) { const ax = e.pts[a - 2]!, az = e.pts[a - 1]!, dx = e.pts[a]! - ax, dz = e.pts[a + 1]! - az, L = Math.hypot(dx, dz); if (L < 0.01) continue; for (let d = (STEP - (run % STEP)) % STEP; d < L; d += STEP) for (const o of [-1, 0, 1]) { const w = (e.width / 2 - SIDE) * o, x = ax + (dx * d - dz * w) / L, z = az + (dz * d + dx * w) / L, y = e.elev[a / 2 - 1]! + ((e.elev[a / 2]! - e.elev[a / 2 - 1]!) * d) / L, hit = above(x, z, y); all++; if (y + riseAt(x, z) < LAKE_Y + 0.3) { wet++; const k = `${i} ${e.name || 'ramp'} near ${Math.round(x / 40) * 40}, ${Math.round(z / 40) * 40}: under the lake`; where.set(k, (where.get(k) ?? 0) + 1); } if (!hit) continue; bad++; const k = `${i} ${e.name || 'ramp'} near ${Math.round(x / 20) * 20}, ${Math.round(z / 20) * 20}, height ${y.toFixed(1)}: ${hit[1]}`; where.set(k, (where.get(k) ?? 0) + 1); } run += L; } });
console.log([...where].sort((a, b) => b[1] - a[1]).slice(0, Number(process.argv[2] ?? 12)).map(([k, n]) => `  ${n} ${k}`).join('\n')); console.log(`${all} places on raised roads, ${bad} with ground over the road, ${wet} no higher than the lake`); process.exit(bad > FEW || wet ? 1 : 0);
