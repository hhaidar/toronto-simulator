/**
 * bun tools/encounters/check.ts [minutes] [strong] [place]     the strong man in the simulated town, without a page (star and premier: escort.ts): do they come and go unseen, does somebody watch, do the others get past?
 */
import { Encounters } from '../../src/world/encounters.ts';
import { peopleOf, readManifest, readParts } from '../../src/world/people-assets.ts';
import { ENCOUNTER_PLACES, PRESS_TOPS } from '../../src/shared/encounter-places.ts';
import { CitySim } from '../../src/sim/index.ts';
import { env, load } from '../sim/town.ts';

const S = await load(), DT = 1 / 30, minutes = Number(process.argv[2] ?? 9), act = process.argv[3] ?? 'strong', only = process.argv[4], /** TOWN=1, 2 …: the same places with other people about */ TOWN = Number(process.env.TOWN ?? 0) * 100; let bad = 0; const wrong = (s: string): void => { bad++; console.log(`  WRONG ${s}`); };
const dir = new URL('../../public/assets/encounters/', import.meta.url).href, place = { dir: '', at: (p: string) => dir + p.replace('people.json', 'strong.json') }, m = await readManifest(place), assets = peopleOf(m, await readParts(m, place), place); console.log('clips', assets.clips.map((c) => `${c.name} ${c.frames}`).join(', '), 'claps at', PRESS_TOPS.join(' '));
// eslint-disable-next-line @typescript-eslint/no-explicit-any
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const crowd = { twin: () => null, dress: () => {}, assets: { people: [] } } as any, body = { own: { assets, person: assets.people[0] }, destroy: () => {}, draw: () => {}, place: () => new Float32Array(assets.bones * 12) } as any, asked = [0, 0, 0, 0, 0, 0, 0];
for (const [k, p] of ENCOUNTER_PLACES.filter((q) => q.act === act).entries()) {
  if (only && Number(only) !== k) continue; const a = p.yaw + 0.5, cam = { x: p.x - Math.sin(a) * 9, y: 1.7, z: p.z - Math.cos(a) * 9, yaw: 0 }; cam.yaw = Math.atan2(cam.x - p.x, cam.z - p.z);
  const sim = new CitySim(S.streets, { seed: 5 + k + TOWN, maxVehicles: 420, maxPeds: 520, solid: S.solid, made: S.made }), e = env(15), F = sim.folk, w = F.w, enc = new Encounters(crowd, async () => body, 11 + k) as any; enc.motions = (_id: number, what: number) => { asked[what]!++; }; asked.fill(0); // eslint-disable-line @typescript-eslint/no-explicit-any
  for (let f = 0; f < 60; f++) sim.update(DT, cam, e); enc.today = () => false; const wish = (): void => { enc.wish = { act, place: k, start: -1, resolve: () => {} }; enc.wait = 0; }; wish(); let most = 0, came = 0, left = 0, near = 9, stuck = 0, others = 0, gone = -1, told = ''; const names: string[] = [], seen = new Map<number, [number, number]>(); let who = '', start = false;
  for (let f = 0; f < minutes * 60 * 30; f++) {
    sim.update(DT, cam, e); enc.step(sim, e, DT, cam); if (f < 100) await new Promise((r) => setTimeout(r, 1)); const A = enc.act; if (!A && !start && f % 150 === 149 && f < 3600) wish(); /* a van at the kerb, or somebody stands there: again a little later */ if (!A) { if (start) { gone = f * DT; break; } continue; } start = true;
    const man = A.man, all = A.crowd.all as any[]; most = Math.max(most, all.filter((o) => o.here).length); if ((A.told ?? ` ${A.step_}`) !== told) { told = A.told ?? ` ${A.step_}`; names.push(told); } // eslint-disable-line @typescript-eslint/no-explicit-any
    if (f % 15 === 0 && !A.leaving && !A.step_ && man.i >= 0) for (let i = 0; i < F.n; i++) { if (i === man.i || (A.room ?? [A.aide].filter(Boolean)).some((q: any) => q.i === i)) continue; const d = Math.hypot(F.x[i]! - man.x, F.z[i]! - man.z); if (d < near) { near = d; const o = all.find((q) => q.i === i); who = `${o ? `onlooker, ${o.here ? 'standing' : 'arriving'}` : `passer-by ${F.st[i]}`} at ${(f * DT).toFixed(0)} s, ${told}`; } if (d < 9 && F.st[i] === 0) { others++; if (F.stuck[i]! > 1.5) stuck++; } }
    const now = new Map<number, [number, number]>(); if (man.i >= 0) now.set(man.id, [man.x, man.z]); for (const o of all) now.set(o.id, [o.x, o.z]); for (const id of now.keys()) if (!seen.has(id) && f > 40) came++; for (const [id, [x, z]] of seen) if (!now.has(id)) { left++; if (F.find(id, 0) < 0 && !sim.ctx.hidden(x, z, 40, 235)) wrong(`somebody vanishes in view at ${x.toFixed(1)}, ${z.toFixed(1)} after ${(f * DT).toFixed(0)} s`); } seen.clear(); for (const [i, q] of now) seen.set(i, q);
    if (f % 1800 === 0) console.log(`   ${(f * DT).toFixed(0)} s: ${told}, ${all.filter((o: any) => o.here).length} watch, ${all.filter((o: any) => !o.here).length} on their way, he is at ${man.x.toFixed(1)}, ${man.z.toFixed(1)}`); // eslint-disable-line @typescript-eslint/no-explicit-any
  }
  const total = asked.reduce((a, b) => a + b, 0) || 1; console.log(`place ${k}: up to ${most} watch, ${came} came, ${left} left, nearest anybody ${near.toFixed(2)} m (${who}), others beside them stuck ${((100 * stuck) / Math.max(1, others)).toFixed(1)} %, over after ${gone < 0 ? '-' : gone.toFixed(0)} s; look/clap/applaud/photo/wave/selfie ${asked.map((x) => `${Math.round((100 * x) / total)} %`).join(' ')}\n   ${names.join(' ')}`);
  if (!start) wrong(`place ${k}: nobody comes`); if (most < 2) wrong(`place ${k}: nobody watches`); if (near < 0.4) wrong(`place ${k}: somebody walks through him`);
}
console.log(bad ? `${bad} things are wrong` : 'all well'); process.exit(bad ? 1 : 0);
