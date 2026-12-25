/**
 * How every vehicle drives, in figures, without the city: bun tools/drive/figures.ts [type]
 * Seconds to 50 and 100 km/h, top speed, metres to stop from 50 and 100, most sideways g on a steady bend, circle at walking pace, and what happens to somebody who turns the wheel at 60 km/h.
 */
import { Bike, Car, type Hands, type Under } from '../../src/drive/motion.ts';
import { BIKES, CARS } from '../../src/drive/specs.ts';
import { DIMS } from '../../src/sim/types.ts';

const DT = 1 / 240, DRY: Under = { grip: 1, drag: 0, front: 0, rear: 0, tilt: 0, rough: 0 }, WET = { ...DRY, grip: 0.62 }, off: Hands = { gas: 0, brake: 0, steer: 0, hand: false, soft: false };
const car = (t: number): Car => { const d = DIMS[t]!, c = new Car(CARS[t]!, d.length, d.width, d.wheelbase, d.overhang); c.put(0, 0, 0, 0); return c; };
const run = (c: Car | Bike, h: Partial<Hands>, s: number, g: Under, until?: (t: number) => boolean): number => { let t = 0; for (; t < s; t += DT) { c.step(DT, { ...off, ...h }, g); if (until?.(t)) break; } return t; };
const row = (l: (string | number)[]): void => console.log(l.map((v, i) => String(v).padEnd(i ? 8 : 20)).join(''));
row(['', '0-50', '0-100', 'top', '50-0 m', '100-0 m', 'wet m', 'g', 'wet g', 'circle', 'swerve', 'tail', 'hand', 'lean', 'gears']); const only = process.argv[2]; let bad = 0;
for (const k of Object.keys(CARS).map(Number)) {
  const s = CARS[k]!; if (only && !s.name.includes(only)) continue; const c = car(k), a = run(c, { gas: 1 }, 60, DRY, () => c.u > 50 / 3.6), b = a + run(c, { gas: 1 }, 90, DRY, () => c.u > 100 / 3.6); run(c, { gas: 1 }, 150, DRY); const top = c.u * 3.6, gears = c.gear;
  const stop = (v: number, g: Under): string => { const q = car(k); if (v > top / 3.6) return '-'; q.u = v; const z = q.z; run(q, { brake: 1 }, 30, g, () => q.u <= 0.01); return Math.abs(q.z - z).toFixed(1); };
  // sideways: hold a bend at 60 km/h and turn the wheel further and further
  const bend = (g: Under): [number, number] => { const q = car(k); q.u = 60 / 3.6; let best = 0, lean = 0; for (let t = 0; t < 9; t += DT) { q.step(DT, { ...off, gas: q.u < 60 / 3.6 ? 0.5 : 0, steer: Math.min(1, t / 7), soft: true }, g); const v = Math.abs(q.r * q.u) / 9.81; if (t > 1 && q.slide < 0.9) best = Math.max(best, v); lean = Math.max(lean, Math.abs(q.roll)); } return [best, lean]; };
  const round = car(k); let x0 = 1e9, x1 = -1e9; for (let t = 0; t < 40; t += DT) { round.step(DT, { ...off, gas: round.u < 2 ? 0.3 : 0, steer: 1, soft: true }, DRY); x0 = Math.min(x0, round.x); x1 = Math.max(x1, round.x); }
  // full lock from a key at 60 km/h for a second, then the other way: does it spin round?
  const q = car(k); q.u = 60 / 3.6; run(q, { steer: 1 }, 0.9, DRY); run(q, { steer: -1 }, 0.9, DRY); run(q, {}, 2.5, DRY); const beta = Math.abs(Math.atan2(q.v, Math.max(0.1, q.u))), [g, lean] = bend(DRY), power = car(k); power.u = 45 / 3.6; run(power, { steer: 0.7, gas: 0 }, 0.8, DRY); let tail = 0; run(power, { steer: 0.7, gas: 1 }, 1.6, WET, () => { tail = Math.max(tail, Math.abs(Math.atan2(power.v, Math.max(0.1, power.u)))); return false; }); const hb = car(k); hb.u = 55 / 3.6; run(hb, { steer: 1 }, 0.35, DRY); const y0 = hb.yaw; run(hb, { steer: 1, hand: true }, 1.4, DRY); const turned = Math.abs(hb.yaw - y0), [gw] = bend(WET); // (tail: full power in a wet bend; hand: how far the handbrake turns it round)
  if (![a, b, top, g, q.x, q.yaw].every(Number.isFinite)) { bad++; console.log('NOT A NUMBER', s.name); }
  row([s.name, a.toFixed(1), top > 100 ? b.toFixed(1) : '-', top.toFixed(0), stop(50 / 3.6, DRY), stop(100 / 3.6, DRY), stop(50 / 3.6, WET), g.toFixed(2), gw.toFixed(2), (x1 - x0).toFixed(1), beta > 0.6 ? 'SPINS' : `${((beta * 180) / Math.PI).toFixed(0)}°`, `${((tail * 180) / Math.PI).toFixed(0)}°`, `${((turned * 180) / Math.PI).toFixed(0)}°`, `${((lean * 180) / Math.PI).toFixed(1)}°`, `${gears}/${s.gears.length}`]);
}
row([]); row(['', '0-15', '0-25', 'cruise', 'sprint', '20-0 m', 'bend g', 'lean', 'gear']);
for (const s of Object.values(BIKES)) { const c = new Bike(s); c.put(0, 0, 0, 0); const a = run(c, { gas: 0.7 }, 60, DRY, () => c.u > 15 / 3.6), b = a + run(c, { gas: 0.7 }, 60, DRY, () => c.u > 25 / 3.6); run(c, { gas: 0.7 }, 60, DRY); const cruise = c.u * 3.6; let most = 0; run(c, { gas: 1 }, 12, DRY, () => { most = Math.max(most, c.u); return false; }); const q = new Bike(s); q.put(0, 0, 0, 0); q.u = 20 / 3.6; const z = q.z; run(q, { brake: 1 }, 9, DRY, () => q.u <= 0.01); const d = Math.abs(q.z - z), w = new Bike(s); w.put(0, 0, 0, 0); w.u = 6; let g = 0, l = 0; run(w, { gas: 0.7, steer: 1 }, 3, DRY, () => { g = Math.max(g, Math.abs(w.r * w.u) / 9.81); l = Math.max(l, Math.abs(w.roll)); return false; }); row([s.name, a.toFixed(1), b > 59 ? '-' : b.toFixed(1), cruise.toFixed(1), (most * 3.6).toFixed(1), d.toFixed(1), g.toFixed(2), `${((l * 180) / Math.PI).toFixed(0)}°`, c.gear]); }
{ const c = car(0), n = 200000, t = performance.now(); for (let i = 0; i < n; i++) c.step(DT, { ...off, gas: 0.5, steer: 0.2 }, DRY); console.log(`\none step ${(((performance.now() - t) / n) * 1000).toFixed(2)} µs`); } process.exit(bad ? 1 : 0);
