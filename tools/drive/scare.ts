/**
 * Do people run from the visitor's car, and do drivers mind being cut off? Without pictures: bun tools/drive/scare.ts [parts of the city, by comma]
 * One car drives along sidewalks and over crossings at 35 km/h towards people, without brakes; another pulls out right in front of moving traffic. Prints who got out of the way, how, and how
 * long everybody takes until things are as before.
 */
import { CitySim, DIMS, VT } from '../../src/sim/index.ts';
import { FEAR } from '../../src/sim/alarm.ts';
import { AREAS, env, load } from '../sim/town.ts';

const only = process.argv[2]?.split(','), S = await load(), sum = { met: 0, hit: 0, ran: 0, scold: 0, slid: 0, barred: 0, left: 0, cut: 0, sore: 0, honks: 0, touched: 0, calm: 0, calmRan: 0 }; let worst = 0;
for (const [place, [x, z]] of Object.entries(AREAS)) {
  if (only && !only.includes(place)) continue; const cam = { x, y: 1.7, z, yaw: 0 }, e = env(13, {}), DT = 1 / 30;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const make = (): any => new CitySim(S.streets, { seed: 11, maxVehicles: 520, maxPeds: 620, solid: S.solid, made: S.made }), sim = make(); for (let f = 0; f < 60; f++) sim.update(DT, cam, e);
  const F = sim.folk, w = F.w, A = F.alarm, road = w.net.road; let line = `${place.padEnd(12)}`;
  // 1. along the sidewalk, and over a crossing, at whoever walks there
  for (const on of ['sidewalk', 'crossing', 'its lane'] as const) {
    let met = 0, hit = 0, ran = 0, scold = 0, slid = 0, inWall = 0, top = 0;
    for (let k = 0, tries = 0; k < 5 && tries < 600; tries++) {
      const i = (tries * 37) % F.n, X = F.x[i], Z = F.z[i], here = road.at(X, Z); if (F.st[i] !== 0 || F.alarm.mode[i] || Math.hypot(X - x, Z - z) > 110 || (on === 'crossing') !== !!here) continue; let yaw = 0, ok = false; // a clear way to drive at them: 24 m
      for (let q = 0; q < 16 && !ok; q++) { yaw = (q / 16) * Math.PI * 2; ok = true; for (let d = 3; d < 24 && ok; d += 1.5) for (const r of [-0.8, 0.8]) { const px = X + Math.sin(yaw) * d + Math.cos(yaw) * r, pz = Z + Math.cos(yaw) * d - Math.sin(yaw) * r; if (w.noGo.at(px, pz) || (on === 'sidewalk' && road.at(px, pz)) || (on === 'crossing' && !road.at(px, pz) && d < 12)) { ok = false; break; } } }
      if (on === 'its lane') { ok = false; const t = sim.traffic, n = t.net; for (let el = 0; el < n.n && !ok; el++) if (n.kind[el] === 0 && n.len[el] > 45) { t.sample(el, 20); if (Math.hypot(t.P[0] - X, t.P[2] - Z) < 16) { ok = true; yaw = Math.atan2(-t.P[3], -t.P[4]); } } }
      if (!ok) continue; k++; const at = on === 'its lane' ? [sim.traffic.P[0], sim.traffic.P[2]] : [X + Math.sin(yaw) * 24, Z + Math.cos(yaw) * 24], o = sim.own.add(VT.Suv, at[0], 0, at[1], yaw, 0.5), v = 9.7, close = new Set<number>(), gone = new Set<number>(), bad = new Set<number>(), told = new Set<number>(), was = new Map<number, [number, number]>();
      for (let f = 0; f < 30 * 4.2; f++) {
        o.vx = -Math.sin(yaw) * v; o.vz = -Math.cos(yaw) * v; o.speed = v; o.x += o.vx * DT; o.z += o.vz * DT; sim.update(DT, cam, e);
        for (let j = 0; j < F.n; j++) { const id = F.id[j], m = A.mode[j]; if (Math.hypot(F.x[j] - o.x, F.z[j] - o.z) < 30) { const d = sim.own.apart(o, F.x[j], F.z[j]); if (d < 1.5) close.add(id); if (d < 0.02) bad.add(id); } if (m === FEAR.Run) { gone.add(id); const p = was.get(id); if (p) { const q = Math.hypot(F.x[j] - p[0], F.z[j] - p[1]) / DT; top = Math.max(top, q); if (process.env.TELL && q > 7.5) console.log('  a leap:', on, id, q.toFixed(1), 'state', F.st[j], 'pass', F.pass[j], 'from', p.map((q) => q.toFixed(2)).join(' '), 'to', F.x[j].toFixed(2), F.z[j].toFixed(2), 'in a wall', w.noGo.at(p[0], p[1]), 'car', sim.own.apart(o, p[0], p[1]).toFixed(2)); } if (w.noGo.at(F.x[j], F.z[j])) { inWall++; if (process.env.TELL && (!p || !w.noGo.at(p[0], p[1]))) console.log('  into a wall:', on, id, 'state', F.st[j], 'pass', F.pass[j], 'from', p?.map((q) => q.toFixed(2)).join(' '), 'to', F.x[j].toFixed(2), F.z[j].toFixed(2), 'runs', A.dx[j].toFixed(2), A.dz[j].toFixed(2), 'car', sim.own.apart(o, F.x[j], F.z[j]).toFixed(2), 'time', (f * DT).toFixed(2)); } } was.set(id, [F.x[j], F.z[j]]); }
        for (const q of A.scolding) told.add(q.id);
      }
      met += close.size; hit += bad.size; ran += gone.size; scold += told.size; o.driven = false; sim.own.list.length = 0; for (let f = 0; f < 45; f++) sim.update(DT, cam, e);
    }
    line += ` | ${on}: near ${met}, ran ${ran}, touched ${hit}, angry ${scold}, at most ${top.toFixed(1)} m/s${inWall ? `, IN A WALL ${inWall}` : ''}`; if (on === 'its lane') { sum.calm += met; sum.calmRan += ran; } else { sum.met += met; sum.hit += hit; sum.ran += ran; sum.scold += scold; sum.barred += inWall; } worst = Math.max(worst, top);
  }
  for (let f = 0; f < 240; f++) sim.update(DT, cam, e); let still = 0; for (let j = 0; j < F.n; j++) if (A.mode[j]) still++; sum.left += still;
  // 2. out of a side street, right in front of somebody who moves
  let cut = 0, sore = 0, honks = 0, touched = 0; const emit = sim.ctx.emit.bind(sim.ctx); sim.ctx.emit = (kind: string, a: number, b: number) => { if (kind === 'horn') honks++; emit(kind, a, b); };
  for (let k = 0, tries = 0; k < 4 && tries < 12; tries++) {
    const t = sim.traffic; let v = -1, best = 1e9; for (let i = 0; i < t.hi; i++) if (t.alive[i] && t.tram[i] < 0 && t.type[i] !== VT.Cyclist && t.vel[i] > 7 && t.sore[i] <= 0) { const d = Math.hypot(t.x[i] - x, t.z[i] - z), room = t.net.len[t.el[i]] - (t.odo[i] - t.base[i]); if (room > 34 && d < best) { best = d; v = i; } }
    if (v < 0) { for (let f = 0; f < 60; f++) sim.update(DT, cam, e); continue; } k++; cut++; const id = t.id[v], el = t.el[v]; let s = t.odo[v] - t.base[v] + t.vel[v] * 0.9 + 6; const o = sim.own.add(VT.Sedan, 0, 0, 0, 0, 0.5); let angry = false;
    for (let f = 0; f < 30 * 9; f++) { const u = 3.4; s += u * DT; if (s < t.net.len[el]) { t.sample(el, s); o.x = t.P[0]; o.z = t.P[2]; o.yaw = Math.atan2(-t.P[3], -t.P[4]); if (t.id[v] === id) o.y = t.y[v]!; /* on the Gardiner too */ } else { o.x -= Math.sin(o.yaw) * u * DT; o.z -= Math.cos(o.yaw) * u * DT; } o.vx = -Math.sin(o.yaw) * u; o.vz = -Math.cos(o.yaw) * u; o.speed = u; sim.update(DT, cam, e);
      if (t.id[v] === id) { angry ||= t.sore[v] > 0; const d = DIMS[t.type[v]]!; const nose = d.length / 2, yaw = t.yaw[v]; if (sim.own.apart(o, t.x[v] - Math.sin(yaw) * nose, t.z[v] - Math.cos(yaw) * nose) < -0.05) { touched++; break; } } }
    if (angry) sore++; o.driven = false; sim.own.list.length = 0; for (let f = 0; f < 60; f++) sim.update(DT, cam, e);
  }
  sum.cut += cut; sum.sore += sore; sum.honks += honks; sum.touched += touched; console.log(`${line} | still afraid after 8 s: ${still} | cut off ${cut}: angry ${sore}, honks ${honks}, ran into it ${touched}`);
}
console.log(`\non the sidewalk and on crossings: ${sum.met} people within 1.5 m, ${sum.ran} ran, ${sum.hit} touched (in the game the brakes prevent that), ${sum.scold} told the driver off; in walls ${sum.barred}; fastest ${worst.toFixed(1)} m/s. In its lane: ${sum.calm} near, ${sum.calmRan} ran. Afraid for good: ${sum.left}. Cut off ${sum.cut}: ${sum.sore} angry, ${sum.honks} honks, ${sum.touched} collisions.`);
