/**
 * A city that stands still (HudState.pace 0), without a page. Whoever goes on in it comes to carts and terraces with people in line and at tables, but where they are already nobody comes out of nothing
 * when time stops, and nobody piles up where they have been before. And gridlock, however few pictures a second there are: does whoever comes over from the distant traffic stand in nobody?
 *   bun tools/sim/frozen.ts [tables,stalls,arrive] [--list]   (exit code 1 if something is wrong)
 */
import { CitySim } from '../../src/sim/index.ts';
import { between } from '../../src/sim/own.ts';
import { DIMS } from '../../src/sim/types.ts';
import { lastOne } from '../../src/shared/calendar.ts';
import { AREAS, env, load } from './town.ts';

/* eslint-disable @typescript-eslint/no-explicit-any */
const first = process.argv[2], parts = (first && !first.startsWith('--') ? first : 'tables,stalls,arrive').split(','), list = process.argv.includes('--list'), S = await load(), STILL = 1e-6; let bad = 0; const say = (ok: boolean, what: string): void => { if (!ok) bad++; console.log(`${ok ? 'ok   ' : 'WRONG'} ${what}`); };
const city = (): any => { const s = new CitySim(S.streets, { seed: 7, maxVehicles: 520, maxPeds: 620, most: 2, solid: S.solid, made: S.made }); s.stairs(S.stairs); return s; };

/** Every place of a kind: up to it on foot while time goes on, stop; away from there and back, three times; and how many are there after a jump. */
function places(what: 'tables' | 'stalls'): void {
  const eat = what === 'tables', hour = eat ? 18.5 : 12.6, stop = eat ? 70 : 78, sim = city(), e = env(hour, { date: lastOne(2) }), F = sim.folk, all: { q: any; x: number; z: number; name: string }[] = eat ? sim.eateries.list.map((q: any) => ({ q, x: q.e.x, z: q.e.z, name: q.e.id })) : sim.stalls.list.map((q: any) => ({ q, x: q.x, z: q.z, name: `cart ${q.n}` }));
  const guests = (p: { q: any }): number => (eat ? sim.eateries.guests.filter((g: any) => g.state && g.place === p.q.n) : sim.stalls.guests.filter((g: any) => g.state && g.stall === p.q.n)).length;
  /** Two who stand in one place. On a bench or a blanket people sit that close. */ const pairs = (x: number, z: number): number => { const l: number[] = []; let n = 0; for (let i = 0; i < F.n; i++) if (Math.hypot(F.x[i] - x, F.z[i] - z) < 25) l.push(i); for (let a = 0; a < l.length; a++) for (let b = a + 1; b < l.length; b++) if (Math.abs(F.y[l[a]!] - F.y[l[b]!]) < 1 && Math.hypot(F.x[l[a]!] - F.x[l[b]!], F.z[l[a]!] - F.z[l[b]!]) < 0.2) n++; return n; };
  let seen = 0, came = 0, piled = 0, there = 0, full = 0; const cam = { x: 0, y: 1.7, z: 0, yaw: 0 };
  for (const p of all) {
    // from where one sees it
    let way: [number, number] | null = null; for (let k = 0; k < 16 && !way; k++) { const a = (k / 16) * Math.PI * 2, ux = Math.cos(a), uz = Math.sin(a), c = sim.ctx; c.x = p.x + ux * stop; c.y = 1.7; c.z = p.z + uz * stop; c.fx = -ux; c.fz = -uz; if (!c.hidden(p.x, p.z, 30, 205)) way = [ux, uz]; } if (!way) continue;
    const [ux, uz] = way, go = (d: number, dt: number): void => { cam.x = p.x + ux * d; cam.z = p.z + uz * d; cam.yaw = Math.atan2(ux, uz); sim.update(dt, cam, e); }; go(150, 1 / 30); for (let d = 150; d > stop; d -= 0.1) go(d, 1 / 30); const had = new Set(Array.from({ length: F.n }, (_, i) => F.id[i])), before = guests(p); let fresh = 0;
    for (let f = 0; f < 20; f++) go(stop, STILL); for (let i = 0; i < F.n; i++) if (!had.has(F.id[i]) && !sim.ctx.hidden(F.x[i], F.z[i], 30, 205)) fresh++; came += fresh; const p0 = pairs(p.x, p.z); let most = 0;
    for (let t = 0; t < 3; t++) { for (let d = stop; d < 128; d += 0.25) go(d, STILL); for (let d = 128; d > stop; d -= 0.25) go(d, STILL); most = Math.max(most, pairs(p.x, p.z) - p0); } const back = guests(p); go(400, 1 / 30); go(stop, 1 / 30); const now = guests(p); if (!now) continue; seen++; piled += Math.max(0, most); there += back; full += now;
    if (list || fresh || most > 1) console.log(`      ${p.name}: ${before} as one walks up, ${fresh} more in sight when time stops, ${back} for whoever comes back, ${now} after a jump; ${most} more in one place than before`);
  }
  if (!seen) { console.log(`ok    ${what}: there are none on this map`); return; }
  say(came === 0, `${what}: at ${seen} places ${came} people come out of nothing when time stops`); say(piled <= 2, `${what}: ${piled} stand in somebody else after three times away and back`); say(there > full * 0.55 /* (after a jump some are being served, or eat) */, `${what}: whoever comes there finds ${there} people, after a jump there are ${full}`);
}

/** Gridlock in a slow browser: several steps to a picture. */
function arrive(place: string, fps: number, seconds: number): void {
  const [X, Z] = AREAS[place]!, sim = city(), t = sim.traffic, v = sim.vehicles, cam = { x: X, y: 1.7, z: Z, yaw: 0.6 }, e = env(17, { date: lastOne(2) }), known = new Set<number>(); let n = 0, into = 0; sim.gridlock(true); sim.update(1 / fps, cam, e); for (let i = 0; i < t.hi; i++) if (t.alive[i]) known.add(t.id[i]);
  for (let f = 0; f < seconds * fps; f++) {
    cam.x = X + Math.sin(f / fps / 40) * 60; cam.z = Z + Math.cos(f / fps / 40) * 60 - 60; sim.update(1 / fps, cam, e); // (a walk, so that streets change hands)
    for (let i = 0; i < t.hi; i++) {
      if (!t.alive[i] || known.has(t.id[i])) continue; known.add(t.id[i]); if (!t.came[i] || t.warn[i]) continue; n++; const d = DIMS[t.type[i]]!; let deep = 0;
      for (let k = 0; k < v.count; k++) { if (v.id[k] === t.id[i] || Math.abs(v.x[k] - t.x[i]) > 25 || Math.abs(v.z[k] - t.z[i]) > 25 || Math.abs(v.y[k] - t.y[i]) > 2) continue; const q = DIMS[v.type[k]]!; deep = Math.max(deep, -between(t.x[i], t.z[i], t.yaw[i], d.length / 2, d.width / 2, v.x[k], v.z[k], v.yaw[k], q.length / 2, q.width / 2)); } if (deep > 0.15) { into++; console.log(`      type ${t.type[i]} at ${t.x[i].toFixed(1)}, ${t.z[i].toFixed(1)}: ${deep.toFixed(2)} m deep`); }
    }
  }
  say(n > 20 && into === 0, `arrive: ${place} in gridlock at ${fps} pictures a second: ${n} came over, ${into} of them into somebody`);
}

if (parts.includes('tables')) places('tables'); if (parts.includes('stalls')) places('stalls'); if (parts.includes('arrive')) for (const fps of [15, 20, 60]) arrive(Object.keys(AREAS).includes('kingwest') ? 'kingwest' : Object.keys(AREAS)[0]!, fps, 40);
console.log(bad ? `=== ${bad} wrong` : '=== nothing wrong'); process.exit(bad ? 1 : 0);
