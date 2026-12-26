/**
 * Do traffic, cyclists and people respect a vehicle of the visitor? Without pictures: bun tools/drive/street.ts [seconds = 40]
 * In eight parts of the city a car is left standing in a lane in front of moving traffic, then one drives along a lane at 30 km/h without caring for anybody. Counts who touches it.
 */
import { CitySim, DIMS, VT } from '../../src/sim/index.ts';
import { AREAS, env, load } from '../sim/town.ts';

const T = Number(process.argv[2] ?? 40), S = await load(); let bad = 0, cars = 0, folk = 0, bikes = 0, hits = 0;
for (const [place, [x, z]] of Object.entries(AREAS)) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const make = () => new CitySim(S.streets, { seed: Number(process.env.SEED ?? 11), maxVehicles: 520, maxPeds: 620, solid: S.solid, made: S.made }) as any, e = env(12, {});
  const corners = (o: { x: number; z: number; yaw: number }, l: number, w: number): [number, number][] => { const s = Math.sin(o.yaw), c = Math.cos(o.yaw), out: [number, number][] = []; for (let f = -l / 2; f <= l / 2 + 0.01; f += l / 6) for (const r of [-w / 2, 0, w / 2]) out.push([o.x - s * f + c * r, o.z - c * f - s * r]); return out; };
  for (const moves of [false, true]) {
    const cam = { x, y: 1.7, z, yaw: 0 }, sim = make(); for (let f = 0; f < 60; f++) sim.update(1 / 30, cam, e); const t = sim.traffic; let v = -1, best = 1e9; // somebody who moves, near the middle, with room ahead
    for (let i = 0; i < t.hi; i++) if (t.alive[i] && t.tram[i] < 0 && t.type[i] !== VT.Cyclist && t.vel[i] > 5) { const d = Math.hypot(t.x[i] - x, t.z[i] - z), room = t.net.len[t.el[i]] - (t.odo[i] - t.base[i]); if (room > 45 && d < best) { best = d; v = i; } } if (v < 0) { console.log(place, 'nobody moves'); continue; }
    cam.x = t.x[v]; cam.z = t.z[v]; const el = t.el[v]!; let s = t.odo[v] - t.base[v] + 34; /* (whoever drives is where their car is: farther away the traffic is only sketched) */ t.sample(el, s); const o = sim.own.add(VT.Suv, t.P[0], t.P[1], t.P[2], Math.atan2(-t.P[3], -t.P[4]), 0.5); o.driven = moves; let touch = 0, already = 0, inside = 0, nearest = 1e9, waits = 0, wheel = 0; const seen = new Set<number>(), hurt = new Set<number>();
    for (let f = 0; f < T * 30; f++) {
      if (moves) { s += 8.3 / 30; if (s < t.net.len[el]) { t.sample(el, s); o.x = t.P[0]; o.y = t.P[1]; o.z = t.P[2]; o.yaw = Math.atan2(-t.P[3], -t.P[4]); } else { o.x -= Math.sin(o.yaw) * (8.3 / 30); o.z -= Math.cos(o.yaw) * (8.3 / 30); } o.vx = -Math.sin(o.yaw) * 8.3; o.vz = -Math.cos(o.yaw) * 8.3; o.speed = 8.3; cam.x = o.x; cam.z = o.z; if (f > 20 * 30) break; }
      sim.update(1 / 30, cam, e); const q = sim.vehicles; for (let i = 0; i < q.count; i++) { if (q.id[i] >= 0x40000000 || Math.abs(q.y[i] - o.y) > 2 || Math.hypot(q.x[i] - o.x, q.z[i] - o.z) > 14) continue; const d = DIMS[q.type[i]]!; let m = 1e9; for (const [X, Z] of corners({ x: q.x[i], z: q.z[i], yaw: q.yaw[i] }, d.length, d.width)) m = Math.min(m, sim.own.apart(o, X, Z)); nearest = Math.min(nearest, m); if (m < 5) waits++; if (m < -0.05 && !seen.has(q.id[i])) { seen.add(q.id[i]); if (q.type[i] === VT.Cyclist) bikes++; else if (moves) wheel++; else if (f < 30) already++; /* the car came out of nowhere: nobody stops within a second */ else { touch++; console.log(`  touched by a ${q.type[i]} at ${(f / 30).toFixed(1)} s, ${q.speed[i].toFixed(1)} m/s`); } } }
      const p = sim.peds; for (let i = 0; i < p.count; i++) if (Math.abs(p.x[i] - o.x) < 4 && Math.abs(p.z[i] - o.z) < 4 && Math.abs(p.y[i] - o.y) < 1.2) { const d = sim.own.apart(o, p.x[i], p.z[i]); if (d < 0.05 && !hurt.has(p.id[i])) { hurt.add(p.id[i]); inside++; } }
    }
    cars += touch; hits += wheel; folk += inside; if (touch) bad++; console.log(`${place.padEnd(12)} ${moves ? 'drives ' : 'stands '} nearest vehicle ${nearest.toFixed(2).padStart(6)} m   touched by ${touch + wheel}   people inside its outline ${inside}${already ? '   (one was there before)' : ''}   behind it ${(waits / 30).toFixed(0)} s`);
  }
}
console.log(`\nstanding: touched by ${cars}. driving on through everything at 30 km/h: ran into ${hits} vehicles, ${bikes} bikes, ${folk} people did not get out of the way (in the game the brakes prevent that)`); process.exit(bad ? 1 : 0);
