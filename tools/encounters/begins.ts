/**
 * bun tools/encounters/begins.ts     do the rare encounters begin by themselves, on their days and in the right weather, and do they always come to an end? Without a page: twelve days; to the strong man somebody walks, to the other two they come by the map. (Nobody comes out where the walker already looks along the street.)
 */
import { ENCOUNTER_PLACES, type EncounterPlace } from '../../src/shared/encounter-places.ts';
import { Encounters } from '../../src/world/encounters.ts';
import { peopleOf, readManifest, readParts } from '../../src/world/people-assets.ts';
import { CitySim } from '../../src/sim/index.ts';
import { env, load } from '../sim/town.ts';

/* eslint-disable @typescript-eslint/no-explicit-any */
const S = await load(), DT = 1 / 30, dir = new URL('../../public/assets/encounters/', import.meta.url).href, place = { dir: '', at: (p: string) => dir + p.replace('people.json', 'strong.json') }, m = await readManifest(place), assets = peopleOf(m, await readParts(m, place), place), rows = new Float32Array(assets.bones * 12);
const WEATHER: Record<string, any> = { fair: {}, snow: { snow: 0.6, storm: 0.24, temperature: -5, snowCover: 1 }, blizzard: { snow: 1, storm: 0.6, temperature: -8 }, rain: { rain: 0.66, storm: 0.5 } }; let bad = 0;
const body = { own: { assets, person: assets.people[0] }, destroy: () => {}, draw: () => {}, place: () => rows } as any, crowd = { twin: () => null, dress: () => {}, gestures: { ask: () => true }, assets: { people: [] } } as any;
for (const [act, hour, start] of [['strong', 15, { x: 318, y: 1.7, z: -835, yaw: 0 }], ['star', 20.5, { x: 146, y: 1.7, z: -383, yaw: -1.57 }], ['premier', 11, { x: -162, y: 1.7, z: 80, yaw: 0 }]] as const) for (const w of Object.keys(WEATHER)) {
  const sim = new CitySim(S.streets, { seed: 9, maxVehicles: 420, maxPeds: 520, solid: S.solid, made: S.made }) as any; let turn = 0, began = 0, closed = 0;
  for (let day = 1; day <= 12; day++) {
    const cam: { x: number; y: number; z: number; yaw: number } = { ...start }, jumps = act !== 'strong', e = env(hour, { day, ...WEATHER[w] }), E = new Encounters(crowd, async () => body, 3) as any; const near = ENCOUNTER_PLACES.filter((p) => p.act === act && Math.hypot(p.x - start.x, p.z - start.z) < 150); if (!near.some((p) => E.today(p, e))) continue; turn++; const all = E.today.bind(E); E.today = (p: EncounterPlace, v: unknown) => p.act === act && all(p, v); E.wait = 1;
    const run = async (n: number, stop: () => boolean): Promise<void> => { for (let f = 0; f < n && !stop(); f++) { const l = Math.hypot(cam.x - start.x, cam.z - start.z); if (!jumps && l < 85) { cam.x -= Math.sin(start.yaw) * 2 * DT; cam.z -= Math.cos(start.yaw) * 2 * DT; } sim.update(DT, cam, e); E.step(sim, e, DT, cam); if (f % 10 === 0) await new Promise((r) => setTimeout(r, 0)); } };
    if (jumps) { cam.x = -900; cam.z = -540; await run(60, () => false); Object.assign(cam, start); } await run(jumps ? 90 : 1200, () => !!E.act); if (!E.act) continue; began++; await run(60, () => false); if (!E.act) { closed++; continue; } E.act.end(); await run(3000, () => !E.act); if (!E.act) closed++; // (broken off in the middle: the hardest case)
  }
  const dry = w === 'fair' || w === 'snow', ok = dry ? began > 0 && closed === began : !began; if (!ok) bad++; console.log(`${ok ? '     ' : 'WRONG'} ${act.padEnd(8)} ${w.padEnd(8)} its turn on ${turn} days of 12, began ${began}, came to an end ${closed}`);
}
{ // somebody comes to the square by the map: on how many days is the strong man there already?
  let there = 0; const DAYS = 24, from = { x: -93, y: 1.7, z: 148, yaw: 0 }, to = { x: 350, y: 1.7, z: -927, yaw: 0.6 };
  for (let day = 1; day <= DAYS; day++) {
    const sim = new CitySim(S.streets, { seed: 9 + day, maxVehicles: 420, maxPeds: 520, solid: S.solid, made: S.made }) as any, e = env(14, { day }), E = new Encounters(crowd, async () => body, 3 + day) as any;
    for (let f = 0; f < 120; f++) { sim.update(DT, from, e); E.step(sim, e, DT, from); if (f % 10 === 0) await new Promise((r) => setTimeout(r, 0)); }
    for (let f = 0; f < 90 && !E.act; f++) { sim.update(DT, to, e); E.step(sim, e, DT, to); await new Promise((r) => setTimeout(r, 0)); } if (E.act?.constructor.name === 'Strong') there++;
  }
  const part = there / DAYS, ok = part >= 0.45 && part <= 0.9; if (!ok) bad++; console.log(`${ok ? '     ' : 'WRONG'} strong   on arrival by the map he is there on ${there} days of ${DAYS}`);
}
console.log(bad ? `${bad} things are wrong` : 'all well'); process.exit(bad ? 1 : 0);
