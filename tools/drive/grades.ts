/**
 * Are the streets smooth on the land? Without pictures: LAND=fine bun tools/drive/grades.ts
 * Goes along every lane of the city metre by metre at the height it is drawn at: how steep, how sharp the bends up and down, how far it tips sideways, and where it makes a step. Lists the worst places first.
 */
import { WORLD } from '../../src/shared/geo-ref.ts';
import { liftAt, riseAt } from '../../src/shared/rise.ts';
import { CitySim } from '../../src/sim/index.ts';
import { load } from '../sim/town.ts';

const S = await load(); // eslint-disable-next-line @typescript-eslint/no-explicit-any
const sim = new CitySim(S.streets, { seed: 1, maxVehicles: 10, maxPeds: 10, solid: S.solid, made: S.made }) as any, n = sim.net, t = sim.traffic;
/** What gets listed: slope along, change of slope within 3 m, slope across. A step is 14 cm within a metre. */
const STEEP = 0.1, KINK = 0.09, TIP = 0.07, STEP = 0.14, worst = new Map<string, { v: number; n: number; at: string }>(), grades: number[] = [], bends: number[] = [];
const note = (what: string, v: number, x: number, z: number, y: number): void => { const k = `${what} ${Math.round(x / 40) * 40}, ${Math.round(z / 40) * 40}`, o = worst.get(k); if (!o) worst.set(k, { v, n: 1, at: `x=${x.toFixed(0)}&z=${z.toFixed(0)} y ${y.toFixed(1)}` }); else { o.n++; if (v > o.v) { o.v = v; o.at = `x=${x.toFixed(0)}&z=${z.toFixed(0)} y ${y.toFixed(1)}`; } } };
const high = (x: number, y: number, z: number): number => y + liftAt(x, y, z); let metres = 0;
for (let e = 0; e < n.n; e++) {
  const line: [number, number, number, number, number][] = []; for (let s = 0; s <= n.len[e]; s += 1) { t.sample(e, Math.min(s, n.len[e] - 0.01)); const [x, y, z, hx, hz] = t.P as Float64Array; line.push([x!, high(x!, y!, z!), z!, hx!, hz!]); }
  const inside = (p: readonly number[]): boolean => p[0]! > WORLD.minX + 12 && p[0]! < WORLD.maxX - 12 && p[2]! > WORLD.minZ + 12;
  for (let i = 3; i + 3 < line.length; i++) { const p = line[i]!, a = line[i - 3]!, b = line[i + 3]!; if (!inside(p)) continue; metres++; const g0 = (p[1] - a[1]) / 3, g1 = (b[1] - p[1]) / 3, g = Math.abs(b[1] - a[1]) / 6, k = Math.abs(g1 - g0), side = Math.abs(high(p[0] - p[4] * 1.2, p[1] - riseAt(p[0], p[2]), p[2] + p[3] * 1.2) - high(p[0] + p[4] * 1.2, p[1] - riseAt(p[0], p[2]), p[2] - p[3] * 1.2)) / 2.4; grades.push(g); bends.push(k);
    if (g > STEEP) note('steep', g, p[0], p[2], p[1]); if (k > KINK) note('kink', k, p[0], p[2], p[1]); if (side > TIP) note('tips', side, p[0], p[2], p[1]); const j = Math.abs(line[i + 1]![1] - p[1]); if (j > STEP) note('step', j, p[0], p[2], p[1]); }
}
grades.sort((a, b) => a - b); bends.sort((a, b) => a - b); const q = (l: number[], f: number): string => (l[Math.floor((l.length - 1) * f)]! * 100).toFixed(1);
for (const [k, o] of [...worst].sort((a, b) => b[1].v - a[1].v).slice(0, 70)) console.log(`${k.padEnd(24)} ${(o.v * 100).toFixed(1).padStart(6)} ${String(o.n).padStart(5)} m  ${o.at}`);
console.log(`${metres} m of lanes: grade 50 % ${q(grades, 0.5)}, 95 % ${q(grades, 0.95)}, 99.9 % ${q(grades, 0.999)}, most ${q(grades, 1)}; bend per 3 m 99 % ${q(bends, 0.99)}, 99.9 % ${q(bends, 0.999)}, most ${q(bends, 1)}`);
