/**
 * Checks of the far traffic (src/sim/far.ts) without a browser: numbers by the hour, nobody through anybody else, nobody over a red light,
 * nobody appears or vanishes while the camera walks and flies, and what it costs.   bun tools/sim/far.ts [seconds per hour] [--small: the synthetic town]
 */
import { loadStreets } from '../../src/sim/dev/net.ts';
import { CitySim } from '../../src/sim/index.ts';
import { F } from '../../src/sim/lanes.ts';
import { VT } from '../../src/sim/types.ts';
import { env as weather } from './town.ts';

const small = process.argv.includes('--small'), SEC = Number(process.argv[2] ?? 120), s = loadStreets(small), t0 = performance.now(), sim = new CitySim(s, { seed: 7, maxVehicles: 520, maxPeds: 0 }); console.log('built in', Math.round(performance.now() - t0), 'ms');
const far = sim.far, net = sim.net, tr = sim.traffic, env = weather(12), cam = { x: 40, y: 1.7, z: -300, yaw: 0.4 }, dt = 1 / 60;
let cost = 0, frames = 0; { const f = far.update.bind(far); far.update = (d: number) => { const a = performance.now(); f(d); cost += performance.now() - a; frames++; }; }
/** Everybody who drives, as place and looks. */
const why: Record<string, number> = {}; { const f = far as any, note = (n: string, k: string) => { const g = f[n].bind(f); f[n] = (...a: any[]) => { const r = g(...a); why[k] = (why[k] ?? 0) + 1; if (k === 'hand' && !r) why.lost = (why.lost ?? 0) + 1; return r; }; }; note('newcomer', 'new'); note('remove', 'removed'); note('hand', 'hand'); note('take', 'take'); }
const all = (): Map<string, { x: number; z: number; far: boolean; v: number }[]> => { const m = new Map<string, { x: number; z: number; far: boolean; v: number }[]>(), put = (k: string, q: { x: number; z: number; far: boolean; v: number }) => { const l = m.get(k); if (l) l.push(q); else m.set(k, [q]); };
  for (let i = 0; i < far.hi; i++) { const l = far.lane[i]!; if (l < 0) continue; const d = sim.ctx.clock - far.t[i]!, a = far.a[i]!, v = far.v[i]!, stop = a < 0 && v + a * d < 0; let at = far.s[i]! + (stop ? (v * v) / (-2 * a) : (v + (a * d) / 2) * d), el = l; const c = far.conn[i]!; if (at > net.len[l]! && c >= 0) { at -= net.len[l]!; el = c; } tr.sample(el, at); put(`${far.type[i]}:${far.type[i] === VT.Taxi ? '' : Math.floor(far.tint[i]! * 64)}`, { x: tr.P[0]!, z: tr.P[2]!, far: true, v }); }
  for (let v = 0; v < tr.hi; v++) if (tr.alive[v] && tr.tram[v]! < 0 && tr.type[v] !== VT.Cyclist) { tr.pathAt(v, tr.odo[v]!); put(`${tr.type[v]}:${tr.type[v] === VT.Taxi ? '' : Math.floor(tr.tint[v]! * 64)}`, { x: tr.P[0]!, z: tr.P[2]!, far: false, v: tr.vel[v]! }); } return m; };
for (const [hour, y, walk] of [[8.5, 1.7, 1.6], [3, 1.7, 1.6], [14, 346, 0], [17.5, 1.7, 9], [22, 60, 14]] as const) {
  env.hour = hour; env.night = hour < 6 || hour > 19 ? 1 : 0; cam.y = y; cost = frames = 0; let over = 0, pairs = 0, red = 0, passed = 0, born = 0, gone = 0, seenGone = 0, wb = 0, change = 0; let before = all(); const lit = new Map<number, number>(), t1 = performance.now(); sim.update(dt, cam, env); console.log(`--- ${hour} h, camera ${y} m, ${walk} m/s; warm ${Math.round(performance.now() - t1)} ms`); cost = frames = 0; before = all(); for (const k in why) why[k] = 0;
  for (let f = 0; f < SEC * 60; f++) {
    cam.x += Math.sin(-cam.yaw) * walk * dt; cam.z -= Math.cos(cam.yaw) * walk * dt; if (Math.abs(cam.x) > 900 || Math.abs(cam.z) > 900) cam.yaw += Math.PI * 0.77; cam.x = Math.max(-1200, Math.min(1000, cam.x)); cam.z = Math.max(-1200, Math.min(700, cam.z)); if (f % 900 === 0) cam.yaw += 0.9;
    for (let i = 0; i < far.hi; i++) { const l = far.lane[i]!; if (l >= 0) lit.set(i, far.s[i]! <= net.len[l]! ? 1 : 0); } sim.update(dt, cam, env);
    for (let i = 0; i < far.hi; i++) { const l = far.lane[i]!; if (l < 0 || net.rule[l] !== 1) continue; if (lit.get(i) === 1 && far.s[i]! > net.len[l]! && far.s[i]! < net.len[l]! + 4) { passed++; if (sim.sig.light(net.leg[l]!) === 0) red++; } }
    if (f % 30 === 0) for (const l of far.lanes) for (let i = far.rear[l]!; i >= 0; ) { const j = (far as any).ahead[i] as number; if (j >= 0 && !(far.s[j]! > net.len[l]! && far.conn[j] !== far.conn[i])) { pairs++; if (far.s[j]! - far.len[j]! < far.s[i]! - 0.3) over++; } i = j; }
    const now = all(); for (const [k, L] of now) { const P = before.get(k) ?? []; for (const q of L) { let b = 1e9, w = -1; P.forEach((p, i) => { const d = Math.hypot(p.x - q.x, p.z - q.z); if (d < b) { b = d; w = i; } }); if (b > 3.5) { born++; } else { if (P[w]!.far !== q.far) { change++; wb = Math.max(wb, b - q.v * dt); } P.splice(w, 1); } } for (const p of P) { gone++; const dx = p.x - cam.x, dz = p.z - cam.z, d = Math.hypot(dx, dz); if (d < 1500 && (-Math.sin(cam.yaw) * dx - Math.cos(cam.yaw) * dz) / d > 0.5 && Math.abs(p.x) < 1300) seenGone++; } } before = now;
  }
  let want = 0, have = 0, near = 0; for (const l of far.lanes) { want += far.want(l); if (far.owner[l] === 2) near++; } have = far.count + tr.count - tr.trams - sim.flow.bikes; let still = 0, lost = 0; for (let i = 0; i < far.hi; i++) if (far.lane[i]! >= 0) { if (far.v[i]! < 0.5) still++; if (sim.ctx.clock - far.t[i]! > 3) lost++; } // (lost: nobody has looked after them for three seconds, they drive straight on out of the city)
  console.log(`far ${far.count} + near ${tr.count - tr.trams - sim.flow.bikes} (+${sim.flow.bikes} bikes) = ${have}, wanted ${Math.round(want)}; standing ${still}; near lanes ${near}, reach ${Math.round(far.reach)} m; overlaps ${over} of ${pairs}; lost ${lost}; over red ${red} of ${passed}; changed hands ${change} (largest jump ${wb.toFixed(2)} m); appeared ${born}, vanished ${gone}, of these in view ${seenGone}; ${(cost / frames * 1000).toFixed(1)} µs per step`, JSON.stringify(why)); for (const k in why) why[k] = 0;
}
void F;
