/**
 * What the settings for people and vehicles do (CitySim.dose): how many are out at 0 to 200 percent, whether those numbers come at once, whether nobody vanishes or appears in view when only the
 * room for them changes, and what a step costs.
 *   bun tools/sim/dose.ts [--only dundas,kingwest]
 */
import { CitySim } from '../../src/sim/index.ts';
import { AREAS, env, load } from './town.ts';

const k = process.argv.indexOf('--only'), only = k < 0 ? ['dundas', 'kingwest', 'spadina'] : process.argv[k + 1]!.split(','), S = await load(), MOST = 2; let wrong = 0;
const say = (ok: boolean, what: string): void => { if (!ok) { wrong++; console.log(`   WRONG: ${what}`); } };
for (const place of only) {
  const [x, z] = AREAS[place]!, sim = new CitySim(S.streets, { seed: 19, maxVehicles: 520, maxPeds: 640, most: MOST, solid: S.solid, made: S.made }), cam = { x, y: 1.7, z, yaw: 0 }, e = env(17.3), row: string[] = [];
  const run = (sec: number): number => { const t = performance.now(); for (let f = 0; f < sec * 30; f++) sim.update(1 / 30, cam, e); return (performance.now() - t) / (sec * 30); };
  const near = (s: { count: number; x: Float32Array; z: Float32Array }, r: number): number => { let n = 0; for (let i = 0; i < s.count; i++) if (Math.hypot(s.x[i]! - x, s.z[i]! - z) < r) n++; return n; };
  run(1); let last = [-1, -1]; const usual = [near(sim.peds, 120), near(sim.vehicles, 200)];
  for (const q of [0, 0.5, 1, 1.5, 2]) {
    sim.dose(q, q, q, q, true); run(0.1); const at = [near(sim.peds, 120), near(sim.vehicles, 200)], ms = run(40), then = [near(sim.peds, 120), near(sim.vehicles, 200)];
    row.push(`${q * 100}%: ${sim.peds.count} people (${at[0]} close by, ${then[0]} after 40 s), ${sim.vehicles.count} vehicles (${at[1]}, ${then[1]}), ${sim.traffic.count} moving, ${ms.toFixed(2)} ms`);
    say(at[0]! >= last[0]! * 0.95 && at[1]! >= last[1]! * 0.9, `fewer at ${q * 100}% than before`); if (q === 0) say(at[0]! <= usual[0]! * 0.12, `${at[0]} people at 0%`); if (q === 1) say(Math.abs(at[0]! / usual[0]! - 1) < 0.25, `100% is not the usual number: ${at[0]} and ${usual[0]}`); last = at;
  }
  // the automatic mode only changes the room: nobody comes or goes in view
  sim.dose(1, 1, 1, 1, true); run(5); let popped = 0; const seen = (): Map<number, number> => { const m = new Map<number, number>(); for (let i = 0; i < sim.peds.count; i++) m.set(sim.peds.id[i]!, Math.hypot(sim.peds.x[i]! - x, sim.peds.z[i]! - z)); return m; };
  const forth = [0.8, 0.6, 0.4, 0.7, 1, 1.3, 1.5], full: string[] = [];
  for (const r of forth) { sim.dose(1, 1, r, r, false); for (let f = 0; f < 20 * 30; f++) { const was = seen(); sim.update(1 / 30, cam, e); const is = seen(); for (const [id, d] of was) if (d < 28 && !is.has(id)) popped++; } full.push(`${r}: ${sim.peds.count}/${sim.vehicles.count}`); }
  console.log(`${place}\n   ${row.join('\n   ')}\n   room ${full.join(', ')}; gone within 28 m: ${popped}`);
}
console.log(wrong ? `=== ${wrong} wrong` : '=== nothing wrong'); process.exit(wrong ? 1 : 0);
