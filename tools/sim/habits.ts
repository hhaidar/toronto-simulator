/**
 * How often do people cough, yawn or scratch their heads? Stands in busy places for two minutes, as somebody who looks along the street, and counts what the people near by do.
 * Also checks that nobody does it whose hands are taken, and never two alike side by side.
 *   bun tools/sim/habits.ts [seconds = 120] [--only dundas,harbour] [--runs 3]   (exit code 1 if one of these rules is broken)
 */
import { ACTS, BODY, HABIT, HABIT_NAMES, Habits, stance, type Air } from '../../src/sim/habits.ts';
import { CitySim } from '../../src/sim/index.ts';
import { type PedState } from '../../src/sim/types.ts';
import { AREAS, env, load } from './town.ts';

const arg = (k: string, d: string): string => { const i = process.argv.indexOf(k); return i < 0 ? d : process.argv[i + 1]!; }, T = Number(process.argv.slice(2).find((q) => /^\d+$/.test(q)) ?? 120), only = arg('--only', 'dundas,university,harbour').split(','), runs = Number(arg('--runs', '3')), S = await load();
const AIR: [string, number, Partial<Air>][] = [['summer noon', 13, { temperature: 29 }], ['winter morning', 8.3, { temperature: -4, wind: 5 }]]; let bad = 0, all = 0, minutes = 0;
/** As far as the tool knows people: which body somebody gets is only known in the browser, so it follows from the number here. */
const nature = (p: PedState, i: number): number => (p.id[i]! % 9 === 0 ? BODY.Child : 0) | (p.id[i]! % 2 ? BODY.Female : 0) | (p.id[i]! % 7 === 0 ? BODY.Glasses : 0) | (p.id[i]! % 6 === 0 ? BODY.Hat : 0);
for (const place of only) for (const [name, hour, more] of AIR) {
  const total = new Float64Array(HABIT_NAMES.length); let near = 0, looks = 0, heard = 0, most = 0, ms = 0, steps = 0, taken = 0, twins = 0;
  for (let r = 0; r < runs; r++) {
    const [x, z] = AREAS[place]!, sim = new CitySim(S.streets, { seed: 11 + r, maxVehicles: 520, maxPeds: 620, solid: S.solid, made: S.made }), H = new Habits(0x5eed + r * 977), e = env(hour, more as object), cam = { x, y: 1.7, z, yaw: r * 2 }, air: Air = { hour, rain: 0, snow: 0, wind: 3, temperature: 20, ...more }, seen = new Set<object>();
    for (let f = 0; f < 20 * 30; f++) sim.update(1 / 30, cam, e); // until the street has filled
    { const p = sim.peds; let top = -1; for (let i = 0; i < p.count; i++) { if (Math.hypot(p.x[i]! - x, p.z[i]! - z) > 160) continue; let k = 0; for (let j = 0; j < p.count; j++) if (Math.hypot(p.x[j]! - p.x[i]!, p.z[j]! - p.z[i]!) < 14) k++; if (k > top) { top = k; cam.x = p.x[i]! + 1; cam.z = p.z[i]! + 1; } } } // where most of them are
    for (let f = 0; f < T * 30; f++) {
      sim.update(1 / 30, cam, e); const p = sim.peds, was = H.acts.map((a) => a.on), t = performance.now(); H.update(p, p.count, 1 / 30, cam, air, (i) => nature(p, i)); ms += performance.now() - t; steps++; heard += H.heard.length;
      if (f % 30 === 0) { let k = 0; for (let i = 0; i < p.count; i++) if (Math.hypot(p.x[i]! - cam.x, p.z[i]! - cam.z) < 16) k++; near += k; looks++; }
      let on = 0; H.acts.forEach((a, k) => { if (!a.on) return; if (a.kind < HABIT.Shift) on++; if (!was[k] && !stance(p, a.slot)) taken++; if (!a.quit && a.w >= 1 && !stance(p, a.slot)) taken++; for (const b of H.acts) if (b !== a && b.on && b.kind === a.kind && b.id > a.id && Math.hypot(p.x[b.slot]! - p.x[a.slot]!, p.z[b.slot]! - p.z[a.slot]!) < (a.kind < HABIT.Shift ? 8 : 2) && !seen.has(a)) { seen.add(a); twins++; } }); most = Math.max(most, on);
    }
    H.counts.forEach((c, k) => { total[k] = total[k]! + c; });
  }
  const min = (T * runs) / 60, rare = total.slice(1, HABIT.Shift).reduce((a, b) => a + b, 0); all += rare; minutes += min; bad ||= taken + twins ? 1 : 0;
  console.log(`\n${place}, ${name}: ${(near / looks).toFixed(1)} people within 16 m; ${(rare / min).toFixed(2)} noticeable things a minute (at most ${most} at once), ${(total[HABIT.Shift]! / min).toFixed(1)} shifts of weight and ${(total[HABIT.Look]! / min).toFixed(1)} looks round; ${(heard / min).toFixed(1)} coughs and sneezes heard; hands taken ${taken}, two alike side by side ${twins}; ${((ms / steps) * 1000).toFixed(1)} µs a step`);
  console.log('  ' + [...total].map((c, k) => [c, k] as const).filter(([c, k]) => c && k < HABIT.Shift).sort((a, b) => b[0] - a[0]).map(([c, k]) => `${HABIT_NAMES[k]} ${c}`).join(', '));
}
console.log(`\ntogether ${(all / minutes).toFixed(2)} a minute in ${minutes} minutes; room for ${ACTS} at once`); process.exit(bad);
