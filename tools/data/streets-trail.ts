/** Middle lines of the recreational trail along the harbour, joined to the longest possible runs: the way of the cyclists in src/sim/trail.ts. */
import { isWaterfrontTrail } from './streets-ground.ts';
import { resample } from '../../src/sim/util.ts';
import type { Field } from './streets-geom.ts';
import { wayLine, type Osm } from './streets-osm.ts';

export function trails(o: Osm, road: Field, reach: number, shortest = 300): number[][] {
  const rest = o.ways.filter((w) => isWaterfrontTrail(w.tags)).map((w) => wayLine(o, w)).filter((l) => l.length >= 4), out: number[][] = [];
  const turned = (l: number[]): number[] => { const r: number[] = []; for (let i = l.length - 2; i >= 0; i -= 2) r.push(l[i]!, l[i + 1]!); return r; };
  const near = (a: number[], i: number, b: number[], j: number): boolean => Math.hypot(a[i]! - b[j]!, a[i + 1]! - b[j + 1]!) < 1.5;
  /** How straight `l` carries on from the end of `run`: 1 = without a bend. */
  const straight = (run: number[], l: number[]): number => { const e = run.length - 2, ax = run[e]! - run[e - 2]!, az = run[e + 1]! - run[e - 1]!, bx = l[2]! - l[0]!, bz = l[3]! - l[1]!; return (ax * bx + az * bz) / ((Math.hypot(ax, az) * Math.hypot(bx, bz)) || 1); };
  while (rest.length) {
    let run = rest.pop()!;
    // forwards as far as it goes, then the same the other way round
    for (let side = 0; side < 2; side++, run = turned(run)) for (;;) {
      let best = -1, how = 0.3, next: number[] = [];
      rest.forEach((q, k) => { for (const l of [q, turned(q)]) if (near(run, run.length - 2, l, 0) && straight(run, l) > how) { how = straight(run, l); best = k; next = l; } });
      if (best < 0) break;
      run = [...run, ...next.slice(2)]; rest.splice(best, 1);
    }
    let L = 0; for (let i = 2; i < run.length; i += 2) L += Math.hypot(run[i]! - run[i - 2]!, run[i + 1]! - run[i - 1]!);
    if (L < shortest) continue;
    if (run[0]! > run[run.length - 2]!) run = turned(run); // from west to east
    // only what lies in the modelled square, and beside the carriageway where the map draws the trail on it
    const p = resample(run, 2), n = p.length / 2, off = new Float64Array(n), on = Array.from({ length: n }, (_, i) => road.inside(p[2 * i]!, p[2 * i + 1]!));
    for (let i = 0, k = 0; i < n; i = k + 1) {
      for (k = i; k < n && on[k]; k++); if (k - i < 14) continue; // shorter ones are crossings
      for (let j = i; j < k; j++) { const a = Math.max(0, j - 2), b = Math.min(n - 1, j + 2), dx = p[2 * b]! - p[2 * a]!, dz = p[2 * b + 1]! - p[2 * a + 1]!, l = Math.hypot(dx, dz) || 1; let d = 0; for (; d < 16; d += 0.25) { const x = p[2 * j]! - (dz / l) * d, z = p[2 * j + 1]! + (dx / l) * d; if (!road.inside(x, z) && road.near(x, z, 1.9).d > 1.9) break; } off[j] = d < 16 ? d : 0; }
    }
    const line: number[] = [];
    for (let i = 0; i < n; i++) {
      if (Math.abs(p[2 * i]!) > reach) continue; let d = 0, w = 0; for (let k = -5; k <= 5; k++) { const q = 6 - Math.abs(k); w += q; d += q * (off[Math.max(0, Math.min(n - 1, i + k))]!); } d /= w;
      const a = Math.max(0, i - 2), b = Math.min(n - 1, i + 2), dx = p[2 * b]! - p[2 * a]!, dz = p[2 * b + 1]! - p[2 * a + 1]!, l = Math.hypot(dx, dz) || 1; line.push(p[2 * i]! - (dz / l) * d, p[2 * i + 1]! + (dx / l) * d);
    }
    out.push(line.map((v) => Math.round(v * 100) / 100));
  }
  return out.sort((a, b) => b.length - a.length);
}
