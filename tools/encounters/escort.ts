/**
 * bun tools/encounters/escort.ts [star|premier] [place]     the scene of encounter-escort.ts at each of its places in the simulated town, without a page: does everything happen, one thing after
 * the other, do two who shake hands stand right, does the door of the car open and shut, is the one whom it is about in the car, does it drive off, does nobody vanish in view?
 * First of all, for every place: is there still a bay at the kerb for the car (sim/bays.ts)? A tree bed, a stop or a hydrant that is new beside it takes it away, and the scene would never
 * begin, without a word. Then the place needs another line in shared/encounter-places.ts, see places.ts. TOWN=1, 2 … in front of the command: the same places with other people about.
 */
import { ENCOUNTER_PLACES } from '../../src/shared/encounter-places.ts';
import { SHEET } from '../../src/shared/sheets.ts';
import { CitySim } from '../../src/sim/index.ts';
import { DIMS, SEATED, VFLAG, VT } from '../../src/sim/types.ts';
import { SHAKE } from '../../src/world/asks.ts';
import { Encounters } from '../../src/world/encounters.ts';
import { env, load } from '../sim/town.ts';

/* eslint-disable @typescript-eslint/no-explicit-any */
const S = await load(), DT = 1 / 30, acts = process.argv[2] ? [process.argv[2]] : ['premier', 'star'], only = process.argv[3], /** TOWN=1, 2 …: the same places with other people about */ TOWN = Number(process.env.TOWN ?? 0) * 100; let bad = 0; const wrong = (s: string): void => { bad++; console.log(`  WRONG ${s}`); }, rest = (): Promise<void> => new Promise((r) => setTimeout(r, 0));
{ const sim = new CitySim(S.streets, { seed: 3, maxVehicles: 20, maxPeds: 20, solid: S.solid, made: S.made }) as any, K = sim.kerb, B = K.bays, P = K.tr.P; for (const act of ['premier', 'star']) for (const [k, p] of ENCOUNTER_PLACES.filter((q) => q.act === act && (q.sheet ?? 'downtown') === SHEET.id).entries()) {
  let near = 1e9; for (let b = 0; b < B.n; b++) if (!B.taxis[b]) { K.tr.sample(B.el[b], B.s[b] - DIMS[VT.Suv]!.length / 2); const off = K.off(b, VT.Suv); near = Math.min(near, Math.hypot(P[0] - P[4] * off - p.car![0], P[2] + P[3] * off - p.car![1])); }
  if (near > 1.6) wrong(`${act} ${k} at ${p.x}, ${p.z}: no bay at the kerb for the car, the nearest is ${near.toFixed(1)} m away`); } console.log(`${B.n} bays at the kerb`); }
for (const act of acts) for (const [k, p] of ENCOUNTER_PLACES.filter((q) => q.act === act && (q.sheet ?? 'downtown') === SHEET.id).entries()) {
  if (only && +only !== k) continue; const sim = new CitySim(S.streets, { seed: 3 + k + TOWN, maxVehicles: 420, maxPeds: 520, solid: S.solid, made: S.made }) as any, cam = { x: p.x + Math.sin(p.yaw) * 7, y: 1.7, z: p.z + Math.cos(p.yaw) * 7, yaw: p.yaw }, e = env(Math.max(p.from + 0.5, Math.min(p.till - 1, act === 'star' ? 19 : 11.5)));
  const asked: number[] = [], crowd = { twin: () => null, dress: () => {}, gestures: { ask: (_: number, kind: number) => { asked[kind] = (asked[kind] ?? 0) + 1; } }, assets: { people: [] } } as any, E = new Encounters(crowd, async () => null as any, 7) as any, F = sim.folk; E.today = () => false; for (let f = 0; f < 200; f++) sim.update(DT, cam, e);
  let ok: boolean | null = null; void E.begin(act, k, 2).then((v: boolean) => (ok = v)); for (let f = 0; f < 30 * 60 && ok === null; f++) { sim.update(DT, cam, e); E.step(sim, e, DT, cam); if (f % 5 === 0) await rest(); } const a = E.act; if (!ok || !a) { wrong(`${act} ${k}: did not begin`); continue; }
  let open = 0, shakes = 0, apart = 0, pictures = 0, sits = 0, close = 9, stuck = 0, joined = false, last: any = null; const parts = new Set<number>(), seen = new Map<number, [number, number]>(), car = a.car.id;
  for (let f = 0; f < 30 * 260 && E.act; f++) {
    sim.update(DT, cam, e); E.step(sim, e, DT, cam); if (f % 5 === 0) await rest(); parts.add(a.part); if (a.own?.gone && !joined) for (let i = 0; i < sim.traffic.hi; i++) if (sim.traffic.alive[i] && sim.traffic.id[i] === car) joined = true; const v = a.K.find(car), m = a.figure && a.figure.i >= 0 ? a.figure : null, V = a.visit; if (v >= 0 && a.K.flags[v] & (VFLAG.DoorL | VFLAG.DoorR)) open++;
    if (V && V !== last && V.step === 3 && V.what === 'shake') { last = V; shakes++; apart = Math.max(apart, Math.abs(Math.hypot(V.o.x - m.x, V.o.z - m.z) - SHAKE.apart)); } if (V && V !== last && V.what === 'picture' && V.step === 2 && V.t > 1) { last = V; pictures++; }
    if (m && a.part > 1 && a.part < 8) for (let i = 0; i < F.n; i++) if (i !== m.i && V?.o.i !== i) { const d = Math.hypot(F.x[i] - m.x, F.z[i] - m.z); if (d < close) close = d; } if (a.part === 6 || a.part === 3) stuck = Math.max(stuck, m ? F.stuck[m.i] : 0); if (a.gone > 0) for (let i = 0; i < sim.vehicles.count; i++) if (sim.vehicles.id[i] === car && sim.vehicles.flags[i] & (SEATED[2]! | SEATED[3]!)) sits++;
    const now = new Map<number, [number, number]>(); for (const o of [...a.crowd.all, ...a.guards]) now.set(o.id, [o.x, o.z]); for (const [id, [x, z]] of seen) if (!now.has(id) && F.find(id, 0) < 0 && !sim.ctx.hidden(x, z, 40, 235) && a.part < 11) wrong(`somebody vanishes in view at ${x.toFixed(1)}, ${z.toFixed(1)}`); seen.clear(); for (const [i, q] of now) seen.set(i, q);
  }
  const t = (n: number): string => (a.log.find((l: any) => l[0].startsWith(['comes', 'shakes', 'gets', 'drives'][n]))?.[1] ?? 0).toFixed(0); console.log(`${act} ${k}: out ${t(0)} s, greets ${t(1)} s, gets in ${t(2)} s, door shut ${t(3)} s, car away ${a.gone.toFixed(1)} s later, over ${a.time.toFixed(0)} s; ${shakes} hands (${(apart * 100).toFixed(1)} cm off), ${pictures} pictures, door open ${(open * DT).toFixed(1)} s, others at least ${close.toFixed(2)} m away, stood still on the way ${stuck.toFixed(1)} s`);
  if (parts.size < 12) wrong(`only ${parts.size} of 12 parts`); if (shakes < 2) wrong('hands'); if (!pictures) wrong('no picture'); if (apart > 0.05) wrong('they stand wrong for a handshake'); if (open * DT < 5 || open * DT > 40) wrong('door'); if (a.gone < 0 || a.K.find(car) >= 0 || (a.own && !a.own.gone)) wrong('the car is still there'); if (a.own && !joined) wrong('the car does not come to the street'); if (!sits) wrong('nobody sits in the back'); if (close < 0.4) wrong('somebody walks through them'); if (E.act) wrong('does not end');
}
console.log(bad ? `${bad} things are wrong` : 'all well'); process.exit(bad ? 1 : 0);
