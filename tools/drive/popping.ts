/**
 * Does anybody appear or vanish in plain view while one drives along the raised expressway? Without pictures: bun tools/drive/popping.ts [hour …]
 * The eye goes along the raised lanes at 90 km/h, as high as behind the wheel and as high as the camera behind the car. Counted are vehicles on the raised roads themselves, ahead and nearer than
 * 400 m: nothing stands between them and the eye, so nobody may come up or go there.
 */
import { loadStreets } from '../../src/sim/dev/net.ts';
import { CitySim } from '../../src/sim/index.ts';
import { F } from '../../src/sim/lanes.ts';
import { env as weather } from '../sim/town.ts';

const s = loadStreets(false), hours = process.argv.slice(2).map(Number), V = 25, dt = 1 / 30, SEEN = 400, NEAR = 45; let bad = 0;
for (const hour of hours.length ? hours : [8.5, 14, 23]) for (const up of [1.3, 3.6]) {
  const sim = new CitySim(s, { seed: 7, maxVehicles: 520, maxPeds: 0 }), net = sim.net, tr = sim.traffic, far = sim.far, env = weather(hour), cam = { x: 0, y: 0, z: 0, yaw: 0 }; env.hour = hour; env.night = hour < 6 || hour > 19 ? 1 : 0;
  // the longest way along raised lanes
  const raised = (e: number): boolean => (net.flag[e]! & F.Elevated) !== 0; let way: number[] = [], best = 0; const next = (e: number): number[] => { const o: number[] = []; for (let k = 0; k < net.n; k++) if (k !== e && raised(k)) { tr.sample(e, net.len[e]! - 0.01); const x = tr.P[0]!, y = tr.P[1]!, z = tr.P[2]!; tr.sample(k, 0.01); if (Math.hypot(tr.P[0]! - x, tr.P[2]! - z) < 0.6 && Math.abs(tr.P[1]! - y) < 0.6) o.push(k); } return o; };
  const lanes = Array.from({ length: net.n }, (_, e) => e).filter((e) => raised(e) && net.len[e]! > 120).sort((a, b) => net.len[b]! - net.len[a]!).slice(0, 24), known = new Map<number, number[]>(); for (const first of lanes) { const w = [first], had = new Set(w); let L = net.len[first]!; for (let e = first; L < 3600; ) { let n = known.get(e); if (!n) known.set(e, (n = next(e))); const k = n.filter((q) => !had.has(q)).sort((a, b) => net.len[b]! - net.len[a]!)[0]; if (k === undefined) break; w.push(k); had.add(k); L += net.len[k]!; e = k; } if (L > best) { best = L; way = w; } }
  type Q = { x: number; y: number; z: number; el: number }; const near = new Map<number, Q>(); let before = new Map<number, Q>(), farAt: Q[] = [];
  const away = (): Q[] => { const o: Q[] = []; for (let i = 0; i < far.hi; i++) { const l = far.lane[i]!; if (l < 0) continue; const d = sim.ctx.clock - far.t[i]!, a = far.a[i]!, v = far.v[i]!, stop = a < 0 && v + a * d < 0; let at = far.s[i]! + (stop ? (v * v) / (-2 * a) : (v + (a * d) / 2) * d), el = l; const c = far.conn[i]!; if (at > net.len[l]! && c >= 0) { at -= net.len[l]!; el = c; } tr.sample(el, at - far.len[i]! / 2); o.push({ x: tr.P[0]!, y: tr.P[1]!, z: tr.P[2]!, el }); } return o; };
  let come = 0, gone = 0, company = 0, n = 0, k = 0, at = 0; const where: string[] = [];
  for (let f = 0; k < way.length && f < 4200; f++) {
    at += V * dt; while (k < way.length && at > net.len[way[k]!]!) { at -= net.len[way[k]!]!; k++; } if (k >= way.length) break; tr.sample(way[k]!, at); cam.x = tr.P[0]!; cam.y = tr.P[1]! + up; cam.z = tr.P[2]!; cam.yaw = Math.atan2(-tr.P[3]!, -tr.P[4]!); sim.update(dt, cam, env);
    near.clear(); let here = 0; for (let v = 0; v < tr.hi; v++) if (tr.alive[v]) { tr.pathAt(v, tr.odo[v]! - tr.len[v]! / 2); near.set(tr.id[v]!, { x: tr.P[0]!, y: tr.P[1]!, z: tr.P[2]!, el: 0 }); if (tr.P[1]! > 4 && Math.hypot(tr.P[0]! - cam.x, tr.P[2]! - cam.z) < 250) here++; } const now = away(), seen = (q: Q): number => { const dx = q.x - cam.x, dz = q.z - cam.z, d = Math.hypot(dx, dz); return q.y > 4 && d < SEEN && d > NEAR * 0.2 && (-Math.sin(cam.yaw) * dx - Math.cos(cam.yaw) * dz) / d > 0.6 ? d : 0; };
    if (f > 60) { company += here; n++; for (const [id, q] of near) if (!before.has(id)) { const d = seen(q); if (d && !farAt.some((p) => Math.hypot(p.x - q.x, p.z - q.z) < 9)) { come++; where.push(`${Math.round(d)} m`); } } for (const [id, q] of before) if (!near.has(id)) { const d = seen(q); if (d && !now.some((p) => Math.hypot(p.x - q.x, p.z - q.z) < 9)) gone++; } }
    before = new Map(near); farAt = now;
  }
  bad += come + gone; console.log(`${String(hour).padStart(4)} h, eye ${up} m over the road, ${Math.round(best)} m: ${come} came up in view${come ? ` (${where.slice(0, 8).join(', ')})` : ''}, ${gone} vanished; ${(company / n).toFixed(1)} vehicles on raised roads within 250 m`);
}
console.log(bad ? 'WRONG' : 'nothing wrong'); if (bad) process.exit(1);
