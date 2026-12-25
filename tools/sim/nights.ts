/**
 * Who is outside the clubs? A table for every club by weekday and hour: in line / outside / minding the door; then a look at the places: people who stand on the road, in each other, in a neighbour's doorway or
 * where nobody gets past, and how the line moves.
 *   bun tools/sim/nights.ts [--only rivoli,story] [--days 2,4,5,6] [--rain 0.8] [--temp -12] [--long 240]   (weekdays from Sunday = 0; --long: seconds of the second part, Saturday 23 h; exit code 1 if a place is wrong)
 */
import { frontOf, shopType } from '../../src/shared/shops.ts';
import { weekdayOf } from '../../src/shared/calendar.ts';
import { CitySim } from '../../src/sim/index.ts';
import { BAKED } from '../lib/where.ts';
import { env, load } from './town.ts';

const arg = (k: string): string | undefined => { const i = process.argv.indexOf(k); return i < 0 ? undefined : process.argv[i + 1]; }, S = await load(), rails = ((await Bun.file(`${BAKED}/extras.json`).json()) as { things: Record<string, number[][]> }).things, only = arg('--only')?.split(','), rain = Number(arg('--rain') ?? 0), temperature = Number(arg('--temp') ?? 20), long = Number(arg('--long') ?? 150);
let first = 181; while (weekdayOf(first) !== 0) first++; const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], days = (arg('--days') ?? '2,4,5,6').split(',').map(Number), HOURS = [20, 21, 22, 23, 0, 1, 2, 2.9, 3.5, 4.5];
const at = (wd: number, h: number) => env(h, { date: first + wd + (h < 5 ? 1 : 0), rain, temperature, wet: rain } as never), G = S.made.posts.clubs, D = S.made.doors!, shops = S.buildings.shops.filter((s) => shopType(s) === 'club');
const names = G.map((g) => { let n = '?', best = 3; for (const s of shops) { const p = frontOf(S.buildings.buildings[s.b]!, s)?.door; if (!p) continue; const d = Math.hypot(p.x - g.x, p.z - g.z); if (d < best) { best = d; n = s.name; } } return n; }), clubs = G.map((_, k) => k).filter((k) => !only || only.some((q) => names[k]!.toLowerCase().includes(q)));
const town = (k: number) => { const g = G[k]!, sim = new CitySim(S.streets, { seed: 7, maxVehicles: 520, maxPeds: 620, solid: S.solid, made: S.made }); sim.nights!.avoid(['patio_rail', 'patio_box', 'patio_heater'].flatMap((q) => rails[q] ?? [])); return { sim, cam: { x: g.x + g.nx * 5 + g.tx * 3, y: 1.7, z: g.z + g.nz * 5 + g.tz * 3, yaw: 0 } }; };
console.log(`${G.length} clubs. In line / outside / at the door${rain ? `, rain ${rain}` : ''}${temperature === 20 ? '' : `, ${temperature} °C`}\n${''.padEnd(24)}    ${HOURS.map((h) => `${h}h`.padStart(9)).join('')}`);
for (const k of clubs) for (const wd of days) { let row = ''; for (const h of HOURS) { const { sim, cam } = town(k), e = at(wd, h); for (let i = 0; i < 30; i++) sim.update(1 / 30, cam, e); row += sim.nights!.count(k).join('/').padStart(9); } console.log(names[k]!.slice(0, 23).padEnd(24), DAYS[wd], row); }
let bad = 0; if (long) for (const k of clubs) {
  const g = G[k]!, { sim, cam } = town(k), e = at(6, 23), F = sim.folk, w = F.w, n0 = 30 * 5; let road = 0, inside = 0, door = 0, near = 9, frames = 0, gone = 0; const seen = new Set<number>(), nights = sim.nights!; let ms = 0;
  for (let f = 0; f < long * 30; f++) { const t = performance.now(); sim.update(1 / 30, cam, e); ms += performance.now() - t; if (f < n0 || f % 30) continue; frames++;
    const l: number[] = []; for (let i = 0; i < F.n; i++) if (F.st[i] === 4 && F.post[i]! < 0 && Math.hypot(F.x[i]! - g.x, F.z[i]! - g.z) < 30) l.push(i);
    for (const i of l) { seen.add(F.id[i]!); if (w.net.road.at(F.x[i]!, F.z[i]!)) road++; for (let d = 0; d < D.n; d++) if (d !== g.door && Math.hypot(D.x[d]! - F.x[i]!, D.z[d]! - F.z[i]!) < 0.8) door++; for (const j of l) if (j < i) { const d = Math.hypot(F.x[i]! - F.x[j]!, F.z[i]! - F.z[j]!); near = Math.min(near, d); if (d < 0.42) inside++; } } }
  for (const i of seen) if (F.find(i, 0) < 0) gone++; bad += road + inside + door; console.log(`${names[k]!.slice(0, 23).padEnd(24)} after ${long} s: ${nights.count(k).join('/')}, ${seen.size} different people stood there, ${gone} are gone; on the road ${road}, in each other ${inside}, in doorways ${door}, nearest two ${near.toFixed(2)} m, script ${(ms / long / 30).toFixed(2)} ms a frame`);
}
process.exit(bad ? 1 : 0);
