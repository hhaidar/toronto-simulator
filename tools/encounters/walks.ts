/**
 * bun tools/encounters/walks.ts [star|premier|all] [part/parts]     somebody walks to every place of the star and the premier along the sidewalks, from up to 190 m away and out of two directions, without a page: does the scene
 * begin before they are there and do they still meet the one whom it is about, what is in its way if not, and does no van and no driver vanish where the walker sees it? With 1/6 … 6/6 six of these can run side by side. TOWN=1, 2 …: with other people and vans about.
 */
import { ENCOUNTER_PLACES, type EncounterPlace } from '../../src/shared/encounter-places.ts';
import { SHEET } from '../../src/shared/sheets.ts';
import { CitySim } from '../../src/sim/index.ts';
import { DIMS, VT } from '../../src/sim/types.ts';
import { Encounters } from '../../src/world/encounters.ts';
import { env, load } from '../sim/town.ts';

/* eslint-disable @typescript-eslint/no-explicit-any */
const S = await load(), DT = 1 / 30, PACE = 1.8, FROM = 190, which = process.argv[2] ?? 'all', [part, parts] = (process.argv[3] ?? '1/1').split('/').map(Number) as [number, number], TOWN = Number(process.env.TOWN ?? 0) * 100;
const all = ENCOUNTER_PLACES.filter((p) => (p.act === 'star' || p.act === 'premier') && p.car && p.door && (which === 'all' || p.act === which) && (p.sheet ?? 'downtown') === SHEET.id); let bad = 0, walks = 0, began = 0, van = 0, other = 0, never = 0, meets = 0;
const crowd = { twin: () => null, dress: () => {}, gestures: { ask: () => true }, assets: { people: [] } } as any;

/** Ways to a place along the sidewalks: nodes from the far end on, the two that begin furthest from one another. */
function ways(w: any, p: EncounterPlace): [number, number][][] {
  const goal = w.nearest(p.x, p.z, 80), d = new Map<number, number>([[goal, 0]]), to = new Map<number, number>(), open = [goal]; if (goal < 0) return [];
  while (open.length) { let b = 0; for (let i = 1; i < open.length; i++) if (d.get(open[i]!)! < d.get(open[b]!)!) b = i; const n = open.splice(b, 1)[0]!; for (let k = w.adjS[n]; k < w.adjS[n + 1]; k++) { const e = w.adjE[k]; if (w.shut[e]) continue; const m = w.other(e, n), q = d.get(n)! + w.len[e]; if (q < (d.get(m) ?? 1e9) && Math.hypot(w.X[m] - p.x, w.Z[m] - p.z) < FROM) { d.set(m, q); to.set(m, n); open.push(m); } } }
  const ends = [...d.keys()].filter((n) => Math.hypot(w.X[n] - p.x, w.Z[n] - p.z) > 130).sort((a, b) => d.get(b)! - d.get(a)!); if (!ends.length) return []; const far = (a: number, b: number): number => Math.hypot(w.X[a] - w.X[b], w.Z[a] - w.Z[b]), first = ends[0]!, second = ends.reduce((a, b) => (far(b, first) > far(a, first) ? b : a));
  return [...new Set([first, second])].map((n) => { const l: [number, number][] = []; for (let q: number | undefined = n; q !== undefined; q = to.get(q)) l.push([w.X[q], w.Z[q]]); return l; });
}

for (const [k, p] of all.entries()) {
  if (k % parts !== part - 1) continue; const probe = new CitySim(S.streets, { seed: 3, maxVehicles: 20, maxPeds: 20, solid: S.solid, made: S.made }) as any;
  for (const [n, way] of ways(probe.folk.w, p).entries()) {
    const sim = new CitySim(S.streets, { seed: 11 + k * 2 + n + TOWN, maxVehicles: 420, maxPeds: 520, solid: S.solid, made: S.made }) as any, K = sim.kerb, e = env(Math.max(p.from + 0.5, Math.min(p.till - 1, p.act === 'star' ? 19 : 11.5))), E = new Encounters(crowd, async () => null as any, 3 + k + TOWN) as any; E.today = (q: EncounterPlace) => q === p;
    let bay = -1, best = 4; for (let b = 0; b < K.bays.n; b++) if (!K.bays.taxis[b]) { K.tr.sample(K.bays.el[b], K.bays.s[b] - DIMS[VT.Suv]!.length / 2); const P = K.tr.P, off = K.off(b, VT.Suv), q = Math.hypot(P[0] - P[4] * off - p.car![0], P[2] + P[3] * off - p.car![1]); if (q < best) { best = q; bay = b; } }
    // the town goes on for a while before they set out; they have been there all along, so that nothing counts as a jump
    const cam = { x: way[0]![0], y: 1.7, z: way[0]![1], yaw: 0 }; let leg = 1, tries = 0, blocked = 0, at = -1, near = 0, behind = 0, on = 0; const turn = (): void => { const q = way[Math.min(leg, way.length - 1)]!; if (Math.hypot(q[0] - cam.x, q[1] - cam.z) > 0.5) cam.yaw = Math.atan2(cam.x - q[0], cam.z - q[1]); }; turn(); E.time = 500; E.last = E.from = E.trail = [cam.x, cam.z]; E.wait = 45;
    const room = E.room.bind(E); E.room = (t: unknown): boolean => { const ok = room(t); if (ok) { tries++; if (K.count[bay] || K.from[bay] >= 0) blocked++; } return ok; };
    let vans = new Map<number, [number, number, number]>(), men = new Map<number, [number, number]>();
    let met = 0, first = -1, ends = 0, had = false; for (let f = 0; f < 30 * 330 && met < 5; f++) {
      if (f > 30 * 40) { const q = way[leg]; if (!q && first < 0) break; if (q && Math.hypot(p.x - cam.x, p.z - cam.z) > 9) { const l = Math.hypot(q[0] - cam.x, q[1] - cam.z), m = PACE * DT; if (l <= m) { cam.x = q[0]; cam.z = q[1]; leg++; turn(); } else { cam.x += ((q[0] - cam.x) * m) / l; cam.z += ((q[1] - cam.z) * m) / l; } } else cam.yaw = Math.atan2(cam.x - p.x, cam.z - p.z); }
      sim.update(DT, cam, e); E.step(sim, e, DT, cam); await Promise.resolve(); if (E.act && first < 0) { first = f; at = Math.hypot(p.x - cam.x, p.z - cam.z); } if (had && !E.act) ends++; had = !!E.act; { const g = E.act?.figure; if (g && g.i >= 0 && Math.hypot(g.x - cam.x, g.z - cam.z) < 45 && sim.ctx.inSight(g.x, g.z)) met += DT; } if (first < 0 && f > 30 * 40 && f % 30 === 0 && Math.hypot(p.x - cam.x, p.z - cam.z) < 190) { near++; if (Math.hypot(p.x - cam.x, p.z - cam.z) > 55 && sim.ctx.hidden(p.x, p.z, 55, 235)) { behind++; if (E.ahead(sim, [p], cam)) on++; } } if (f % 10 === 0) await new Promise((r) => setTimeout(r, 0));
      const c = sim.ctx, L = sim.loads, F = sim.folk, now = new Map<number, [number, number, number]>(), here = new Map<number, [number, number]>(); for (let i = 0; i < K.n; i++) now.set(K.id[i], [K.x[i], K.z[i], K.bay[i]]); for (let i = 0; i < L.step.length; i++) if (L.out[i]) { const j = F.find(L.man[i], 0); if (j >= 0) here.set(L.man[i], [F.x[j], F.z[j]]); }
      for (const [id, [x, z, b]] of vans) if (b === bay && !now.has(id) && !c.hidden(x, z, 45, 235)) { let on = false; for (let i = 0; i < sim.traffic.hi && !on; i++) on = sim.traffic.alive[i] && sim.traffic.id[i] === id; if (!on) { bad++; console.log(`  WRONG a van vanishes in view, ${Math.hypot(x - cam.x, z - cam.z).toFixed(0)} m away`); } }
      if (first === f) for (const [id, [x, z]] of men) if (!here.has(id) && F.find(id, 0) < 0 && !c.hidden(x, z, 45, 235)) { bad++; console.log(`  WRONG a driver vanishes in view, ${Math.hypot(x - cam.x, z - cam.z).toFixed(0)} m away`); }
      vans = now; men = here;
    }
    walks++; if (met >= 5) meets++; if (first >= 0) began++; else if (!tries) never++; else if (blocked === tries) van++; else other++;
    console.log(`${p.act.padEnd(8)} ${String(ENCOUNTER_PLACES.indexOf(p)).padStart(2)} way ${n}: ${first >= 0 ? `begins, ${at.toFixed(0)} m away, ${met >= 5 ? 'and they meet' : `but they do NOT meet (ended ${ends} times)`}` : tries ? 'does NOT begin' : 'was never tried'}; tried ${tries} times, a van in the bay ${blocked} times; ${near} s within reach, ${behind} s out of sight, ${on} s of these on the way there`);
  }
}
if (parts === 1 && which === 'all' && meets / walks < 0.7) { bad++; console.log('  WRONG too few of them meet'); }
console.log(`${walks} walks: met ${meets}, began ${began}, a van in the way ${van}, something else in the way ${other}, never tried ${never}${bad ? `; ${bad} things are wrong` : ''}`); process.exit(bad ? 1 : 0);
