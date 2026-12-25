/**
 * bun tools/encounters/mayor.ts [place]     the scene of encounter-mayor.ts at each of its places in the simulated town, without a page: how much waving, talking and strolling there is, do two who shake
 * hands stand right, does nobody walk through her or vanish in view, does it come to an end; and on how many parts of a day she is there at all.
 */
import { ENCOUNTER_PLACES } from '../../src/shared/encounter-places.ts';
import { CitySim } from '../../src/sim/index.ts';
import { SHAKE } from '../../src/world/asks.ts';
import { Encounters } from '../../src/world/encounters.ts';
import { env, load } from '../sim/town.ts';

/* eslint-disable @typescript-eslint/no-explicit-any */
const S = await load(), DT = 1 / 30, only = process.argv[2]; let bad = 0; const wrong = (s: string): void => { bad++; console.log(`  WRONG ${s}`); }, rest = (): Promise<void> => new Promise((r) => setTimeout(r, 0)), places = ENCOUNTER_PLACES.filter((q) => q.act === 'mayor');
for (const [k, p] of places.entries()) {
  if (only && +only !== k) continue; const sim = new CitySim(S.streets, { seed: 3 + k, maxVehicles: 420, maxPeds: 520, solid: S.solid, made: S.made }) as any, cam = { x: p.x + Math.sin(p.yaw) * 14, y: 1.7, z: p.z - Math.cos(p.yaw) * 14, yaw: 0 }, e = env(13);
  const crowd = { twin: () => null, dress: () => {}, gestures: { ask: () => {} }, assets: { people: [] } } as any, E = new Encounters(crowd, async () => null as any, 7 + k) as any, F = sim.folk; E.today = () => false; for (let f = 0; f < 200; f++) sim.update(DT, cam, e);
  let ok: boolean | null = null; void E.begin('mayor', k, 1).then((v: boolean) => (ok = v)); for (let f = 0; f < 30 * 60 && ok === null; f++) { sim.update(DT, cam, e); E.step(sim, e, DT, cam); if (f % 5 === 0) await rest(); } const a = E.act; if (!ok || !a) { wrong(`mayor ${k}: did not begin`); continue; }
  const spent: Record<string, number> = {}, times: Record<string, number> = {}; let told = '', way = 0, x = a.man.x, z = a.man.z, apart = 0, hands = 0, close = 9, stuck = 0, V0: any = null, watch = 0, n = 0; const seen = new Map<number, [number, number]>();
  for (let f = 0; f < 30 * 420 && E.act; f++) {
    sim.update(DT, cam, e); E.step(sim, e, DT, cam); if (f % 5 === 0) await rest(); const m = a.man, V = a.meeting; if (a.told !== told) { told = a.told; times[told] = (times[told] ?? 0) + 1; } spent[told] = (spent[told] ?? 0) + DT;
    if (told !== 'leaves' && m.i >= 0) { way += Math.hypot(m.x - x, m.z - z); x = m.x; z = m.z; watch += a.crowd.all.filter((o: any) => o.here).length; n++; if (told === 'strolls') stuck = Math.max(stuck, F.stuck[m.i]); for (let i = 0; i < F.n; i++) if (i !== m.i && V?.o.i !== i) close = Math.min(close, Math.hypot(F.x[i] - m.x, F.z[i] - m.z)); }
    if (V && V !== V0 && V.step === 3) { V0 = V; hands++; apart = Math.max(apart, Math.abs(Math.hypot(V.o.x - m.x, V.o.z - m.z) - SHAKE.apart)); }
    const now = new Map<number, [number, number]>(); for (const o of [...a.crowd.all, a.man, a.aide].filter((o: any) => o && o.i >= 0)) now.set(o.id, [o.x, o.z]); for (const [id, [u, v]] of seen) if (!now.has(id) && F.find(id, 0) < 0 && !(told === 'leaves' ? sim.ctx.hidden(u, v, 24, 190) /* as for anybody on foot, see peds.ts */ : sim.ctx.hidden(u, v, 40, 235))) wrong(`somebody (${id === a.man.id ? 'she' : id === a.aide?.id ? 'the other one' : 'from the crowd'}, ${told}) vanishes in view at ${u.toFixed(1)}, ${v.toFixed(1)}`); seen.clear(); for (const [i, q] of now) seen.set(i, q);
  }
  const all = Object.entries(spent).filter(([q]) => q !== 'leaves').reduce((s, [, q]) => s + q, 0), wave = (spent.waves ?? 0) / all;
  console.log(`mayor ${k}: ${all.toFixed(0)} s; ${Object.entries(spent).map(([q, v]) => `${q} ${v.toFixed(0)} s (${times[q]})`).join(', ')}; ${way.toFixed(0)} m on foot, ${hands} hands (${(apart * 100).toFixed(1)} cm off), ${(watch / n).toFixed(1)} people around, others at least ${close.toFixed(2)} m away, stood still on the way ${stuck.toFixed(1)} s`);
  if (wave > 0.08) wrong(`waves ${(wave * 100).toFixed(0)} % of the time`); if (!times.strolls || way < 6) wrong('hardly moves'); if (!times.talks && !hands) wrong('talks to nobody'); if (apart > 0.05) wrong('they stand wrong for a handshake'); if (close < 0.4) wrong('somebody walks through them'); if (stuck > 3) wrong('gets stuck'); if (E.act) wrong('does not end');
}
if (!only) { const E = new Encounters({} as any, async () => null as any, 3) as any; let there = 0, n = 0; for (let day = 1; day <= 200; day++) for (const h of [10, 13, 16]) { n++; if (places.some((p) => E.today(p, env(h, { day })))) there++; } const part = there / n; console.log(`she is there on ${(part * 100).toFixed(0)} % of the parts of a day`); if (part < 0.2 || part > 0.42) wrong('too often or too seldom'); }
console.log(bad ? `${bad} things are wrong` : 'all well'); process.exit(bad ? 1 : 0);
