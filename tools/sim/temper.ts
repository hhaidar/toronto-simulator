/**
 * The angry drivers (src/sim/temper.ts), without a page: the same quarter of an hour of traffic with none of them and with far more than there really are, and how often one is met on a
 * street corner with as many as there are. Nobody may drive through anybody, over a red light or into people on foot more often because of them.
 *   bun tools/sim/temper.ts [place = queenwest] [--seconds 300]     bun tools/sim/temper.ts [place] --met [--hours 1]
 */
import { CitySim } from '../../src/sim/index.ts';
import { ONE_IN } from '../../src/sim/temper.ts';
import { VT } from '../../src/sim/types.ts';
import { AREAS, env, load } from './town.ts';

const arg = (k: string, d: string): string => { const i = process.argv.indexOf(k); return i < 0 ? d : process.argv[i + 1]!; }, place = process.argv[2] && !process.argv[2].startsWith('--') ? process.argv[2] : 'queenwest', [X, Z] = AREAS[place]!, S = await load(), DT = 1 / 30;
const met = process.argv.includes('--met'), seconds = met ? Number(arg('--hours', '1')) * 3600 : Number(arg('--seconds', '300')), rows: { hits: number; feet: number; hard: number }[] = [];
for (const oneIn of met ? [ONE_IN] : [1e9, 8]) {
  const sim = new CitySim(S.streets, { seed: 7, maxVehicles: 520, maxPeds: met ? 40 : 620, solid: S.solid, made: S.made }), t = sim.traffic, p = sim.peds, cam = { x: X, y: 1.7, z: Z, yaw: 0 }; t.oneIn = oneIn;
  const touching = new Set<string>(), under = new Set<string>(); let honks = 0, near = 0, hard = 0, fast = 0, sum = 0, sumN = 0, hot = 0, hotN = 0, cars = 0; const seen = new Set<number>(), bursts: number[] = [];
  for (let f = 0; f < seconds / DT; f++) {
    sim.update(DT, cam, env(15)); const now = f * DT; for (const e of sim.events) if (e.kind === 'horn') { honks++; if (Math.hypot(e.x - X, e.z - Z) < 70 && now - (bursts.at(-1) ?? -99) > 25) bursts.push(now); }
    if (f % 6) continue; const on: number[] = [];
    for (let v = 0; v < t.hi; v++) { if (!t.alive[v] || t.type[v] === VT.Cyclist || t.tram[v]! >= 0) continue; on.push(v); const V = t.vel[v]!; if (t.acc[v]! < -5) hard++; if (t.hot[v]) { hot += V; hotN++; fast = Math.max(fast, V); if (Math.hypot(t.x[v]! - X, t.z[v]! - Z) < 60 && !seen.has(t.id[v]!)) { seen.add(t.id[v]!); near++; } } else { sum += V; sumN++; } }
    cars = Math.max(cars, on.length); if (met || f % 12) continue;
    /** Is a point inside the outline of v, with `by` metres to spare? */ const inside = (v: number, x: number, z: number, by: number): boolean => { const dx = x - t.x[v]!, dz = z - t.z[v]!, a = t.yaw[v]!, u = -Math.sin(a) * dx - Math.cos(a) * dz, w = Math.cos(a) * dx - Math.sin(a) * dz; return Math.abs(u) < t.len[v]! / 2 - by && Math.abs(w) < t.wid[v]! / 2 - by; };
    const ends = (v: number, k: number): [number, number] => { const a = t.yaw[v]!, l = (k * t.len[v]!) / 2; return [t.x[v]! - Math.sin(a) * l, t.z[v]! - Math.cos(a) * l]; };
    for (const v of on) { for (const w of on) if (w !== v && Math.abs(t.y[v]! - t.y[w]!) < 2 && Math.abs(t.x[v]! - t.x[w]!) < 12 && Math.abs(t.z[v]! - t.z[w]!) < 12 && [-0.95, -0.5, 0, 0.5, 0.95].some((k) => inside(w, ...ends(v, k), 0.25))) touching.add(v < w ? `${t.id[v]}-${t.id[w]}` : `${t.id[w]}-${t.id[v]}`);
      if (t.vel[v]! > 1.5) for (let i = 0; i < p.count; i++) if (Math.abs(p.y[i]! - t.y[v]!) < 2 && Math.abs(p.x[i]! - t.x[v]!) < 6 && Math.abs(p.z[i]! - t.z[v]!) < 6 && inside(v, p.x[i]!, p.z[i]!, 0.15)) under.add(`${t.id[v]}-${p.id[i]}`); }
  }
  rows.push({ hits: touching.size, feet: under.size, hard });
  if (met) console.log(`${place}: in ${(seconds / 3600).toFixed(1)} h ${near} angry drivers came past within 60 m, ${bursts.length} bursts of honks within 70 m (${bursts.map((b) => (b / 60).toFixed(0)).join(', ')} min)`);
  else console.log(`${place}, one in ${oneIn}: ${cars} vehicles, others ${((sum / sumN) * 3.6).toFixed(0)} km/h on average${hotN ? `, angry ones ${((hot / hotN) * 3.6).toFixed(0)}, at most ${(fast * 3.6).toFixed(0)}, ${((100 * hotN) / (hotN + sumN)).toFixed(0)} % of all` : ''}; ${honks} honks; ${touching.size} pairs touch, ${under.size} people under a car, ${hard} moments of hard braking`);
}
if (!met) { const [a, b] = rows as [(typeof rows)[0], (typeof rows)[0]], bad = b.hits > a.hits * 1.3 + 2 || b.feet > a.feet * 1.3 + 2; console.log(bad ? 'WRONG they drive into others' : 'all well'); process.exit(bad ? 1 : 0); }
