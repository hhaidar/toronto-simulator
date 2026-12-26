/**
 * The well-known places to eat (src/shared/eateries.ts): line / seats / staff by hour, then how a busy one lives for some minutes: served guests, people in walls, on the road or in each other,
 * how long anybody is on the way, and what it costs.
 *   bun tools/sim/eateries.ts [--only badiali] [--day 6] [--temp 20] [--rain 0] [--long 300]      (exit code 1 if something is wrong)
 */
import { EATERIES, within } from '../../src/shared/eateries.ts';
import { weekdayOf } from '../../src/shared/calendar.ts';
import { DINER } from '../../src/sim/eateries.ts';
import { CitySim } from '../../src/sim/index.ts';
import { env, load } from './town.ts';

const arg = (k: string, d: string): string => { const i = process.argv.indexOf(k); return i < 0 ? d : process.argv[i + 1]!; }, S = await load(), only = arg('--only', '').split(',').filter(Boolean), day = +arg('--day', '6'), long = +arg('--long', '240'), rain = +arg('--rain', '0'), temperature = +arg('--temp', '20');
let first = 181; while (weekdayOf(first) !== 0) first++; const HOURS = [8, 10, 11.7, 12.7, 14.5, 16, 18.5, 20, 21.5, 23]; let bad = 0;
const at = (h: number) => env(h, { date: first + day, rain, temperature, wet: rain } as never), list = EATERIES.map((e, n) => ({ e, n })).filter(({ e }) => !only.length || only.includes(e.id));
const town = (n: number) => { const e = EATERIES[n]!, sim = new CitySim(S.streets, { seed: 7, maxVehicles: 520, maxPeds: 620, solid: S.solid, made: S.made }); return { sim, cam: { x: e.x + e.door.out[0] * 14, y: 1.7, z: e.z + e.door.out[1] * 14, yaw: Math.atan2(e.door.out[0], e.door.out[1]) } }; };
const count = (sim: CitySim, n: number): string => { const q = sim.eateries.list[n]!, G = sim.eateries.guests.filter((g) => g.place === n); return `${q.wait.length}/${G.filter((g) => g.state === DINER.Eat || g.state === DINER.Seat).length}/${q.crew.filter((w) => w.at >= 0).length}`; };
console.log(''.padEnd(16) + HOURS.map((h) => `${h}h`.padStart(9)).join('')); for (const { e, n } of list) { let row = ''; for (const h of HOURS) { const { sim, cam } = town(n), v = at(h); for (let i = 0; i < 20; i++) sim.update(1 / 30, cam, v); row += count(sim, n).padStart(9); } console.log(e.id.padEnd(16) + row); }
if (long) for (const { e, n } of list) {
  const { sim, cam } = town(n), h = e.rush.reduce((a, b) => (b[1] > a[1] ? b : a))[0], v = at(h), F = sim.folk, q = sim.eateries.list[n]!; let ms = 0, near = 0, road = 0, wall = 0, frames = 0, worst = 0, served = 0; const had = new Set<number>(), slow = new Map<number, number>(); let states = '', sum = 0;
  for (let f = 0; f < long * 30; f++) {
    sim.update(1 / 30, cam, v); const t = performance.now(); (sim as unknown as { eateries: { update(dt: number): void } }).eateries.update(0); ms += performance.now() - t; if (f < 60) continue;
    for (const g of sim.eateries.guests) if ((g.dish || (!e.dish && g.place === n && g.state === DINER.Out)) && !had.has(g.id)) { had.add(g.id); served++; } if (f % 15) continue; frames++; sum += q.wait.length;
    const l = sim.eateries.guests.filter((g) => g.place === n && g.state && g.at >= 0); for (const g of l) { const i = F.find(g.id, g.at), x = F.x[i]!, z = F.z[i]!; if (F.w.net.road.at(x, z)) road++; { const up = F.y[i]! - 0.15, want = e.up ? e.up(x, z) : within(e, x, z) ? e.floor - 0.15 : 0, d = (x - e.door.at[0]) * e.door.out[0] + (z - e.door.at[1]) * e.door.out[1]; if (Math.abs(up - want) > 0.02 && !(Math.hypot(x - e.door.at[0], z - e.door.at[1]) < e.door.steps + 0.9 && d > -0.6)) wall++; } if (g.state === DINER.Line || g.state === DINER.Eat) for (const o of l) if (o !== g && (o.state === DINER.Line || o.state === DINER.Eat) && o.id > g.id) { const j = F.find(o.id, o.at); if (Math.hypot(F.x[j]! - x, F.z[j]! - z) < 0.42) near++; }
      if (!g.there && g.state !== DINER.Come && F.speed[i]! < 0.05) { const m = (slow.get(g.id) ?? 0) + 0.5; slow.set(g.id, m); worst = Math.max(worst, m); } else slow.delete(g.id); }
    if (f % 900 === 0) states += ` ${count(sim, n)}`;
  }
  bad += (wall > 0 ? 1 : 0) + (near > frames * 0.2 ? 1 : 0) + (served < long / 40 ? 1 : 0); console.log(`${e.id}, ${h} h, ${long} s: ${served - 0} with food, line ${(sum / frames).toFixed(1)} on average, every 30 s${states}\n  on the road ${road}, at a wrong height ${wall}, in each other ${near} of ${frames} looks, longest standing on the way ${worst} s, ${(ms / long / 30).toFixed(4)} ms a step`);
}
process.exit(bad ? 1 : 0);
