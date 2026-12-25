/**
 * Plays whole days and says where traffic jams stand: a Tuesday and a Saturday, with the clock running as fast as in the city (20 times), seen from one place. Per half hour: every queue of
 * TEN and more that hardly moves for a minute, with its street, its longest extent and how long it lasted by the watch, what the calendar had put there, how fast cars drive on average,
 * and the longest time that anybody stood still.
 *   bun tools/sim/jams.ts [place or x,z = kingwest] [--day 2,6] [--from 6] [--to 24] [--rate 20] [--week 0] [--ten 10] [--max seconds]   (exit code 1 if somebody stood longer than --max; --week n: n weeks ago)
 *   bun tools/sim/jams.ts --plan [--day 2,6]   only what the calendar has for the whole map, without playing it
 */
import { DAYS, lastOne } from '../../src/shared/calendar.ts';
import { CitySim } from '../../src/sim/index.ts';
import { JAM, STATE } from '../../src/sim/jams.ts';
import { CONN, LANE } from '../../src/sim/lanes.ts';
import { VT } from '../../src/sim/types.ts';
import { AREAS, env, load } from './town.ts';

const arg = (k: string, d: string): string => { const i = process.argv.indexOf(k); return i < 0 ? d : process.argv[i + 1]!; }, place = process.argv[2] && !process.argv[2].startsWith('--') ? process.argv[2] : 'kingwest', [X, Z] = AREAS[place] ?? (place.split(',').map(Number) as [number, number]);
const from = Number(arg('--from', '6')), to = Number(arg('--to', '24')), rate = Number(arg('--rate', '20')), max = Number(arg('--max', '1e9')), S = await load(), KIND = Object.keys(JAM), TEN = Number(arg('--ten', '10')), STEP = 5; let bad = 0;
const clock = (h: number): string => `${String(Math.floor(h)).padStart(2)}:${String(Math.floor((h % 1) * 60)).padStart(2, '0')}`;

for (const day of arg('--day', '2,6').split(',').map(Number)) {
  const date = lastOne(day) - 7 * Number(arg('--week', '0')); console.log(`\n=== ${DAYS[day]}, ${new Date(date * 864e5).toISOString().slice(0, 10)}${process.argv.includes('--plan') ? ', whole map' : `, seen from ${place} (${X}, ${Z})`}`);
  const sim = new CitySim(S.streets, { seed: 7 + day, maxVehicles: 520, maxPeds: 620, solid: S.solid, made: S.made }), J = sim.jams, tr = sim.traffic, n = sim.net, E = S.streets.edges;
  if (process.argv.includes('--plan')) {
    for (let s = Math.floor(from * 2); s < to * 2; s++) { const all = J.spots.flatMap((q, i) => { const d = J.drawn(i, date * 48 + s, 0); return d ? [`${KIND[d.kind]} ${q.name || 'ramp'} (${q.x.toFixed(0)}, ${q.z.toFixed(0)}) ${d.hold.toFixed(0)} s`] : []; }), sum = J.spots.reduce((a, _, i) => a + J.chance(i, date * 48 + s), 0); console.log(`${clock(s / 2)}  expected ${sum.toFixed(1)}, drawn ${all.length}: ${all.join('; ')}`); }
    continue;
  }
  const way = (l: number): string => { const h = n.heading(l, n.len[l]! / 2); return Math.abs(h[0]) > Math.abs(h[1]) ? (h[0] > 0 ? 'E' : 'W') : h[1] > 0 ? 'S' : 'N'; };
  /** The nearest street of another name. */
  const corner = (name: string, x: number, z: number): string => { let best = 1e9, at = ''; for (const e of E) if (e.name && e.name !== name && e.cls !== 'service' && e.cls !== 'pedestrian') for (let k = 0; k < e.pts.length; k += 2) { const d = Math.hypot(e.pts[k]! - x, e.pts[k + 1]! - z); if (d < best) { best = d; at = e.name; } } return at; };
  interface Queue { street: string; x: number; z: number; since: number; last: number; long: number; most: number }
  const calm = new Map<number, [number, number]>(), still = new Map<number, number>(), live: Queue[] = [], cam = { x: X!, y: 1.7, z: Z!, yaw: 0 }, causes = new Set<string>(); let queues: Queue[] = [], speed = 0, m = 0, worst = 0, who = '', half = -1, tram = 0, over = 0;
  const report = (): void => {
    const h = half / 2, now = [...queues, ...live].filter((q) => q.last - q.since >= 60); worst = Math.round(worst); if (worst > max) bad = 1;
    console.log(`${clock(h)}  ${(speed / Math.max(1, m)).toFixed(1)} m/s, longest wait ${worst} s${who ? ` (${who})` : ''}, streetcar ${tram.toFixed(0)} s, over 100 s ${over}${causes.size ? ` | put there: ${[...causes].join(', ')}` : ''}`);
    for (const q of now) console.log(`         ${q.street} by ${corner(q.street.slice(0, -2), q.x, q.z)}: up to ${q.long.toFixed(0)} m, ${q.most} vehicles, ${(q.last - q.since).toFixed(0)} s${live.includes(q) ? ' so far' : ''}`);
    queues = []; causes.clear(); speed = m = worst = tram = over = 0; who = '';
  };
  const T = ((to - from) * 3600) / rate, say = new Set<number>();
  for (let f = 0; f < T * 30; f++) {
    const t = f / 30, hour = from + (t * rate) / 3600; if (Math.floor(hour * 2) !== half) { if (half >= 0) report(); half = Math.floor(hour * 2); }
    sim.update(1 / 30, cam, env(hour, { date })); if (f % (STEP * 30)) continue;
    const rows = new Map<string, [number, number, number][]>(); for (let k = 0; k < J.state.length; k++) if (J.state[k] === STATE.On) { const q = J.spots[J.spot[k]!]!; causes.add(`${KIND[J.kind[k]!]} ${q.name || 'ramp'} ${way(q.el)} (${q.x.toFixed(0)}, ${q.z.toFixed(0)})`); }
    for (let v = 0; v < tr.hi; v++) {
      if (!tr.alive[v] || tr.warn[v] || tr.type[v] === VT.Cyclist) continue; const id = tr.id[v]!, V = tr.vel[v]!, el = tr.el[v]!, rail = tr.tram[v]! >= 0;
      if (V < 0.3) { const w = (still.get(id) ?? 0) + STEP; still.set(id, w); if (rail) tram = Math.max(tram, w); else if (w > worst) { worst = w; who = `${E[n.edge[n.kind[el] === CONN ? n.from[el]! : el]!]?.name || 'lane'} ${tr.x[v]!.toFixed(0)}, ${tr.z[v]!.toFixed(0)}, why ${tr.why[v]}`; } if (w > 100 && !rail && !say.has(id)) { say.add(id); over++; } } else if (V > 0.8) { still.delete(id); say.delete(id); }
      if (rail) continue; speed += V; m++; const q = calm.get(id) ?? [V, 0]; q[0] += (V - q[0]) * (1 - Math.exp(-STEP / 45)); q[1] = f; calm.set(id, q); if (q[0] > 1.7 || n.kind[el] !== LANE) continue;
      const name = E[n.edge[el]!]!.name || E[n.edge[el]!]!.cls, d = way(el), key = `${name} ${d}`, along = d === 'E' ? tr.x[v]! : d === 'W' ? -tr.x[v]! : d === 'S' ? tr.z[v]! : -tr.z[v]!; const r = rows.get(key); if (r) r.push([along, tr.x[v]!, tr.z[v]!]); else rows.set(key, [[along, tr.x[v]!, tr.z[v]!]]);
    }
    for (const [street, r] of rows) { r.sort((a, b) => a[0] - b[0]); for (let a = 0, b = 0; a < r.length; a = ++b) { while (b + 1 < r.length && r[b + 1]![0] - r[b]![0] < 32) b++; if (b - a + 1 < TEN) continue; const x = r[(a + b) >> 1]![1], z = r[(a + b) >> 1]![2], long = r[b]![0] - r[a]![0]; let q = live.find((p) => p.street === street && Math.hypot(p.x - x, p.z - z) < 260); if (!q) live.push((q = { street, x, z, since: t, last: t, long, most: 0 })); q.x = x; q.z = z; q.last = t; q.long = Math.max(q.long, long); q.most = Math.max(q.most, b - a + 1); } }
    for (let i = live.length - 1; i >= 0; i--) if (t - live[i]!.last > 40) queues.push(live.splice(i, 1)[0]!);
    if (f % 9000 === 0) { for (const [k, q] of calm) if (q[1] < f) { calm.delete(k); still.delete(k); say.delete(k); } }
  }
  report();
}
process.exit(bad);
