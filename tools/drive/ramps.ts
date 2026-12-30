/**
 * Does the visitor's car get stuck on a ramp of the expressway? Without pictures: bun tools/drive/ramps.ts [part/of] (TELL=1 names what holds it)
 * Drives every way over a ramp with the driving of the game and everything solid in the city, from 40 m before it to 40 m after it: in the lane, along either edge, against the direction, in a wide
 * truck, and with a driver who jerks the wheel. Nobody else is on the road. Whoever does not get on for four seconds backs up and tries again like anybody would; after five times it counts as stuck for good.
 */
import { F } from '../../src/sim/lanes.ts';
import { Player } from '../../src/app/player.ts';
import { Skyway } from '../../src/app/skyway.ts';
import { Driving } from '../../src/drive/driving.ts';
import type { Car } from '../../src/drive/motion.ts';
import { CitySim, VT } from '../../src/sim/index.ts';
import { DIMS } from '../../src/sim/types.ts';
import type { Own } from '../../src/sim/own.ts';
import { WORLD } from '../../src/shared/geo-ref.ts';
import { street } from '../sim/street.ts';
import { env } from '../sim/town.ts';

Object.assign(globalThis, { window: { addEventListener() {} }, document: { addEventListener() {}, pointerLockElement: null, baseURI: 'http://localhost/' }, innerWidth: 1000 });
const [part, of] = (process.argv[2]?.includes('/') ? process.argv[2] : '0/1').split('/').map(Number) as [number, number], tell = !!process.env.TELL, trace = Number(process.env.TRACE ?? 0), S = await street(), C = S.col, DT = 1 / 60, LEAD = 40; C.holds = S.holds; C.sky = new Skyway(S.streets);
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const sim = new CitySim(S.streets, { seed: 3, maxVehicles: 10, maxPeds: 1, solid: S.solid } as any) as any, n = sim.net, t = sim.traffic, e = env(12, {});
sim.started = true; sim.step = (dt: number) => { sim.own.update(dt); sim.takeover.update(dt); }; sim.parked.update = () => {}; sim.parked.n = 0;

// ---- the ways: a chain of lanes over every ramp, as points a metre apart
type Way = { p: [number, number, number][]; name: string }; const ways: Way[] = [], slope = (el: number): boolean => { for (let s = 0; s <= n.len[el]; s += 2) { t.sample(el, s); const y = Math.abs(t.P[1]); if (y > 0.05 && y < 8.9) return true; } return false; }, ramp = Array.from({ length: n.n }, (_, el) => slope(el)), done = new Set<number>();
const next = (el: number, back: boolean): number[] => { const a = back ? n.inS : n.outS, l = back ? n.inL : n.outL, out: number[] = []; for (let k = a[el]!; k < a[el + 1]!; k++) out.push(l[k]!); if (!out.length) { const q = back ? n.from[el]! : n.to[el]!; if (q >= 0) out.push(q); } return out; };
for (let el = 0; el < n.n; el++) {
  if (!ramp[el] || done.has(el)) continue; const chain = [el]; for (const back of [true, false]) { let at = el, extra = 0; for (let k = 0; k < 40 && extra < LEAD; k++) { const l = next(at, back), q = l.find((v) => ramp[v] && !done.has(v)) ?? l.find((v) => ramp[v]) ?? l[0]; if (q === undefined || q < 0 || chain.includes(q)) break; if (back) chain.unshift(q); else chain.push(q); at = q; if (!ramp[q]) extra += n.len[q]; } }
  for (const q of chain) if (ramp[q]) done.add(q); let p: Way['p'] = []; for (const q of chain) for (let s = 0; s < n.len[q]; s += 1) { t.sample(q, s); const [x, y, z] = t.P as number[], b = p[p.length - 1]; if (!b || Math.hypot(b[0] - x!, b[2] - z!) > 0.7) p.push([x!, y!, z!]); }
  const here = (q: Way['p'][number]): boolean => q[0] > WORLD.minX + 22 && q[0] < WORLD.maxX - 22 && q[2] > WORLD.minZ + 22 && q[2] < WORLD.maxZ - 22; let run: Way['p'] = [], most: Way['p'] = []; for (const q of p) { if (here(q)) run.push(q); else run = []; if (run.length > most.length) most = run; } p = most; // (the roads go on beyond the end of the world, the visitor does not: the longest stretch within it)
  let a = p.findIndex((q) => Math.abs(q[1]) > 0.05 && Math.abs(q[1]) < 8.9), b = p.length - 1; while (b > 0 && !(Math.abs(p[b]![1]) > 0.05 && Math.abs(p[b]![1]) < 8.9)) b--; a = Math.max(0, a - LEAD); b = Math.min(p.length - 1, b + LEAD); if (b - a < 15) continue; const q = p.slice(a, b + 1); ways.push({ p: q, name: `${q[0]!.map((v) => v.toFixed(0)).join(' ')} → ${q[q.length - 1]!.map((v) => v.toFixed(0)).join(' ')}` });
}

/** `bun tools/drive/ramps.ts whole` (SHEET=valley): instead of the ramps the parkway from end to end, every lane in both directions, at the speed people drive there; `ramps.ts whole 'River Street|Lower River Street'` does the same with other streets, at the speed of a street (a number after the names, else 50 km/h) and without the wild driver. */
const named = process.argv[2] === 'whole' ? process.argv[3]?.split('|') : undefined;
const whole = process.argv[2] === 'whole'; if (whole) {
  ways.length = 0; const main = (el: number): boolean => n.kind[el] === 0 && n.edge[el]! >= 0 && (named ? !(n.flag[el]! & (F.Bike | F.Rail)) && named.includes(S.streets.edges[n.edge[el]!]!.name) : S.streets.edges[n.edge[el]!]!.name === 'Don Valley Parkway' && !!S.streets.edges[n.edge[el]!]!.elev), seen = new Set<string>();
  for (let el = 0; el < n.n; el++) { if (!main(el)) continue;
    /** On along the parkway, over the turns between its pieces, as straight as it goes. */
    const run = (from: number, back: boolean): number[] => { const out: number[] = [], was = new Set([from]); let at = from; for (;;) { let best = -1; for (const q of next(at, back)) { if (was.has(q)) continue; if (main(q)) { best = q; break; } if (next(q, back).some((r) => main(r))) best = best < 0 ? q : best; } if (best < 0) return out; was.add(best); out.push(best); at = best; } };
    const chain = [...run(el, true).reverse(), el, ...run(el, false)], key = chain.filter(main).slice(0, 3).join(); if (seen.has(key)) continue; seen.add(key); let p: Way['p'] = []; for (const q of chain) for (let s = 0; s < n.len[q]; s += 1) { t.sample(q, s); const [x, y, z] = t.P as number[], b = p[p.length - 1]; if ((!b || Math.hypot(b[0] - x!, b[2] - z!) > 0.7) && x! > WORLD.minX + 22 && x! < WORLD.maxX - 22 && z! > WORLD.minZ + 22 && z! < WORLD.maxZ - 22) p.push([x!, y!, z!]); }
    if (p.length > (named ? 150 : 4000)) ways.push({ p, name: `${p[0]!.map((v) => v.toFixed(0)).join(' ')} → ${p[p.length - 1]!.map((v) => v.toFixed(0)).join(' ')}` });
  }
}

// ---- the driver
const hands = { right: 0, ahead: 0, hand: false, horn: false, out: false, view: false, soft: true }, man = { mode: 'drive', x: 0, z: 0, feet: 0, yaw: 0, pitch: 0, frozen: false, aboard: -1, wheel: () => ({ ...hands }), ride: () => {}, board() {}, setMode() {}, teleport() {} };
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const D = new Driving({ collider: C, docked: [], interior: null, sim, cut: () => {} } as any, man as any) as any, cam = { x: 0, y: 1.7, z: 0, yaw: 0 };
const sit = (type: number, x: number, y: number, z: number, yaw: number, v: number): Own => { if (D.own) { const i = sim.own.list.indexOf(D.own); D.eject(); if (i >= 0) sim.own.drop(i); } sim.own.list.length = 0; const o = sim.own.add(type, x, y, z, yaw, 0.4); D.enter({ name: 'x', bike: false, type, take: () => o }); D.left = 0; D.door = 0; o.flags = 0; man.x = cam.x = x; man.z = cam.z = z; sim.lastX = x; sim.lastZ = z; /* (else the streets are filled anew) */ sim.update(1e-3, cam, e); const m = D.motion as Car; m.u = v; m.gear = v > 7 ? 3 : 1; D.write(o, m, e); sim.update(1e-4, cam, e); return o; }; // (so that nothing from before is still in the list of vehicles)
const holds = (o: Own): string => { // what is in the way of it
  const s = Math.sin(o.yaw), c = Math.cos(o.yaw), out = new Set<string>(); for (let i = 0; i < D.discs.length; i += 2) { const f = D.discs[i], b = D.discs[i + 1], x = o.x - s * f + c * b, z = o.z - c * f - s * b, up = C.sky!.up(x, z, o.y), [a, q] = C.move(x, z, 0, 0, D.r + 0.03, o.y + 0.26, o.y), d = Math.hypot(a - x, q - z), where = `${f > 0.5 ? 'front' : f < -0.5 ? 'rear' : 'middle'} ${b > 0.2 ? 'right' : b < -0.2 ? 'left' : ''}`; if (d > 0.01) { const px = x - ((a - x) / d) * (D.r + 0.05), pz = z - ((q - z) / d) * (D.r + 0.05), w = S.things.filter((k) => Math.hypot(k.x - px, k.z - pz) < k.r + 0.4).map((k) => k.what); out.add(`${where}: ${up ? 'parapet of the road' : w[0] ?? 'an outline'} pushes ${d.toFixed(2)}`); } const k = C.surface(x, z); if (!up && (C.ground(x, z) < -1 || [4, 5].includes(-k))) out.add(`${where}: off limits`); }
  if (D.offLimits()) out.add('off limits'); return [...out].slice(0, 5).join('; ') || 'nothing';
};
let drives = 0, metres = 0, bumps = 0, worst = 0; const spots = new Map<string, { n: number; good: number; who: Set<string>; why: string; at: number[] }>();
/** Is there room for a car at this place, so that a line along the edge stays on the road? */
const fits = (x: number, y: number, z: number, hx: number, hz: number): boolean => { for (const b of [-1.15, 1.15]) for (const f of [-2, 0, 2]) { const X = x + hx * f - hz * b, Z = z + hz * f + hx * b, up = C.sky!.up(X, Z, y); if (Math.abs(y) > 0.12 && !up) return false; const [a, c] = C.move(X, Z, 0, 0, 0.35, y + 0.26, y); if (Math.hypot(a - X, c - Z) > 0.02) return false; } return true; };
/** Where a road ends at a wall nobody can stand with their rear wheels in it: the first point of the way with room behind it for the whole vehicle, the first of all if there is none. */
const begin = (p: Way['p'], type: number): number => {
  const back = DIMS[type]!.length / 2; for (let i = 0; i < Math.min(14, p.length - 20); i++) {
    const a = p[i]!, b = p[i + 3]!, L = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1, hx = (b[0] - a[0]) / L, hz = (b[2] - a[2]) / L; let room = true;
    for (let f = 0; f <= back + 0.2 && room; f += 0.4) for (const q of [-0.6, 0.6]) { const x = a[0] - hx * f - hz * q, z = a[2] - hz * f + hx * q, [X, Z] = C.move(x, z, 0, 0, 0.35, a[1] + 0.26, a[1]); if (Math.hypot(X - x, Z - z) > 0.02) room = false; }
    if (room) return i;
  }
  return 0;
};
const drive = (w: Way, type: number, side: number, against: boolean, kmh: number, wild: number, what: string): void => {
  const p = (against ? [...w.p].reverse() : w.p).map((q, i, l): [number, number, number] => { const a = l[Math.max(0, i - 1)]!, b = l[Math.min(l.length - 1, i + 1)]!, dx = b[0] - a[0], dz = b[2] - a[2], L = Math.hypot(dx, dz) || 1, k = Math.min(1, i / 15); let far = side * k; for (; Math.abs(far) > 0.1 && !fits(q[0] - (dz / L) * far, q[1], q[2] + (dx / L) * far, dx / L, dz / L); far *= 0.8); return [q[0] - (dz / L) * far, q[1], q[2] + (dx / L) * far]; }), N = p.length;
  const start = (i: number, v: number): Own => sit(type, p[i]![0], C.level(p[i]![0], p[i]![2], p[i]![1]), p[i]![2], Math.atan2(-(p[Math.min(N - 1, i + 3)]![0] - p[i]![0]), -(p[Math.min(N - 1, i + 3)]![2] - p[i]![2])), v); let at = begin(p, type), o = start(at, 6), best = at, wait = 0, tries = 0, time = 0, jerk = 0, dir = 0; drives++; let seed = w.p.length * 7919 + side * 131 + type; const rnd = (): number => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
  while (at < N - 6 && time < (whole ? 1200 : 240)) {
    let d = 1e9; for (let i = Math.max(0, at - 12); i < Math.min(N, at + 14); i++) { const q = Math.hypot(p[i]![0] - o.x, p[i]![2] - o.z); if (q < d) { d = q; at = i; } } const v = Math.hypot(o.vx, o.vz), look = Math.min(N - 1, at + Math.round(5 + v * 0.45)), aim = p[look]!, dx = aim[0] - o.x, dz = aim[2] - o.z, s = Math.sin(o.yaw), c = Math.cos(o.yaw), f = -s * dx - c * dz, r = c * dx - s * dz, turn = Math.atan2(r, f);
    let bend = 0; for (let i = at + 2; i < Math.min(N - 4, at + 26); i += 3) { const a = p[i - 2]!, b = p[i]!, g = p[i + 3]!; let k = Math.atan2(g[0] - b[0], g[2] - b[2]) - Math.atan2(b[0] - a[0], b[2] - a[2]); k -= Math.round(k / (2 * Math.PI)) * 2 * Math.PI; bend = Math.max(bend, Math.abs(k) / 2.5); } const goal = Math.min(kmh / 3.6, Math.sqrt(4 / Math.max(0.004, bend)));
    if (wild) { if (jerk > 0) jerk -= DT; else if (rnd() < DT / 2.5) { jerk = 0.45 + rnd() * 0.4; dir = rnd() < 0.5 ? -1 : 1; } }
    if (wait > 4) { // backs up, the wheel the other way, and tries again
      if (tries === 0) { bumps++; const k = `${Math.round(o.x / 6) * 6}, ${Math.round(o.z / 6) * 6}`, l = spots.get(k) ?? { n: 0, good: 0, who: new Set<string>(), why: holds(o), at: [o.x, o.y, o.z] }; l.n++; l.who.add(what); spots.set(k, l); if (tell) console.log(`  ${drives}: ${what}, way ${w.name}: stands at ${o.x.toFixed(1)}, ${o.z.toFixed(1)}, height ${o.y.toFixed(2)}, ${d.toFixed(1)} m beside its line: ${holds(o)}`); }
      if (++tries > 5) { const l = [...spots.values()].reduce((a, b) => (Math.hypot(a.at[0]! - o.x, a.at[2]! - o.z) < Math.hypot(b.at[0]! - o.x, b.at[2]! - o.z) ? a : b)); l.good++; worst++; const to = Math.min(N - 7, at + 22); if (to <= at) break; o = start(to, 6); at = best = to; tries = 0; wait = 0; continue; }
      for (let b = 0; b < 1.3 + tries * 0.7; b += DT) { hands.ahead = -1; hands.right = Math.max(-1, Math.min(1, -turn * 2)); D.update(DT, e); sim.update(DT, cam, e); time += DT; } for (let b = 0; b < 0.5; b += DT) { hands.ahead = 1; hands.right = 0; D.update(DT, e); time += DT; } wait = 1; continue;
    }
    hands.right = jerk > 0 ? dir : Math.max(-1, Math.min(1, turn * 2.4)); const u = (D.motion as Car).u; if (trace && drives === trace && Math.floor(time * 2) !== Math.floor((time - DT) * 2)) console.log(`${time.toFixed(1)} s at ${at} ${o.x.toFixed(1)}, ${o.z.toFixed(1)} height ${o.y.toFixed(2)} yaw ${o.yaw.toFixed(2)} u ${u.toFixed(2)} goal ${goal.toFixed(1)} turn ${turn.toFixed(2)} gas ${hands.ahead} beside ${d.toFixed(1)}: ${holds(o)}`); hands.ahead = u < goal ? 1 : u > goal + 1.5 ? -0.6 : 0; D.update(DT, e); D.knocks.length = 0; cam.x = o.x; cam.z = o.z; sim.update(DT, cam, e); time += DT; if (!D.own) break; if (at > best + 0.9) { best = at; wait = 0; if (tries && at > best + 6) tries = 0; } else wait += DT; metres += v * DT;
    if (wait === 0 && tries) { tries = 0; }
  }
};
// ---- and on foot, up and down, walking and running, in the middle and along both edges
type Walker = { mode: string; x: number; z: number; feet: number; yaw: number; sYaw: number; keys: Set<string>; teleport(x: number, z: number, yaw: number, pitch: number, y?: number): void; update(dt: number): void };
let walks = 0, halts = 0; const stroll = (w: Way, side: number, back: boolean, run: boolean): void => {
  const p = (back ? [...w.p].reverse() : w.p).map((q, i, l): [number, number, number] => { const a = l[Math.max(0, i - 1)]!, b = l[Math.min(l.length - 1, i + 1)]!, dx = b[0] - a[0], dz = b[2] - a[2], L = Math.hypot(dx, dz) || 1; return [q[0] - (dz / L) * side, q[1], q[2] + (dx / L) * side]; }), N = p.length, me = new Player({ addEventListener() {}, style: {} } as never, C) as unknown as Walker; walks++;
  me.mode = 'walk'; me.teleport(p[0]![0], p[0]![2], 0, 0, p[0]![1]); me.keys.add('KeyW'); if (run) me.keys.add('ShiftLeft'); let at = 0, best = 0, wait = 0, t = 0, fell = 0;
  while (at < N - 4 && t < 400) { let d = 1e9; for (let i = Math.max(0, at - 6); i < Math.min(N, at + 8); i++) { const q = Math.hypot(p[i]![0] - me.x, p[i]![2] - me.z); if (q < d) { d = q; at = i; } } const a = p[Math.min(N - 1, at + 3)]!; me.yaw = me.sYaw = Math.atan2(-(a[0] - me.x), -(a[2] - me.z)); me.update(DT); t += DT; if (at > best) { best = at; wait = 0; } else wait += DT; const h = C.level(p[at]![0], p[at]![2], p[at]![1]); if (Math.abs(me.feet - h) > 0.9) fell += DT; else fell = 0;
    if (wait > 3 || fell > 1.2) { halts++; console.log(`ON FOOT ${fell > 1.2 ? 'off the ramp' : 'stands still'} at ${me.x.toFixed(1)}, ${me.z.toFixed(1)}, feet ${me.feet.toFixed(2)}, road ${h.toFixed(2)}, ${side} m beside the lane${back ? ', against it' : ''}${run ? ', running' : ''}, way ${w.name}`); const to = Math.min(N - 1, at + 15); if (to >= N - 4) break; me.teleport(p[to]![0], p[to]![2], 0, 0, p[to]![1]); at = best = to; wait = fell = 0; } }
};
if (whole) { const T = performance.now(); ways.forEach((w, i) => { const at = metres, b = bumps; drive(w, VT.Sedan, 0, false, named ? Number(process.argv[4] ?? 50) : 95, 0, 'car'); console.log(`${w.name}: ${(w.p.length / 1000).toFixed(1)} km, driven ${((metres - at) / 1000).toFixed(1)} km, ${bumps - b} times stopped`); if (i < 2) drive(w, VT.FireEngine, 0, false, named ? 40 : 80, 0, 'fire engine'); if (!named) drive(w, VT.Sedan, 0.5, false, 100, 2, 'wild driver'); }); for (const s of spots.values()) console.log(`${s.good ? 'STUCK FOR GOOD' : 'has to back up'} ${s.n}x at ${s.at.map((v) => v.toFixed(0)).join(', ')}: ${[...s.who].join(', ')} | ${s.why}`); console.log(`${ways.length} ${named ? 'lanes' : 'lanes of the parkway'}, ${drives} drives, ${(metres / 1000).toFixed(1)} km in ${((performance.now() - T) / 1000).toFixed(0)} s: ${bumps} times stopped, ${worst} times stuck for good`); process.exit(worst || !ways.length ? 1 : 0); }
const T0 = performance.now(); ways.forEach((w, i) => { if (i % of === part) for (const k of [0, 1, 2, 3]) stroll(w, [0, 1.2, -1.2, 0][k]!, k % 2 === 1, k > 1); }); console.log(`${walks} walks over ramps in ${((performance.now() - T0) / 1000).toFixed(0)} s: ${halts} times stopped`); const T1 = performance.now(); ways.forEach((w, i) => { if (i % of !== part) return;
  drive(w, VT.Sedan, 0, false, 60, 0, 'car'); for (const side of [-2, -1, 1, 2]) drive(w, VT.Sedan, side, false, 45, 0, `car ${Math.abs(side)} m ${side < 0 ? 'left' : 'right'}`); drive(w, VT.Sedan, 0, true, 50, 0, 'car against the direction'); drive(w, VT.FireEngine, 0, false, 40, 0, 'fire engine'); for (const k of [1, 2]) drive(w, VT.Sedan, k * 0.5, false, 55, k, 'wild driver'); });
for (const s of [...spots.values()].sort((a, b) => b.good - a.good || b.n - a.n)) console.log(`${s.good ? 'STUCK FOR GOOD' : 'has to back up'} ${s.n}x (${s.good} for good) at ${s.at[0]!.toFixed(0)}, ${s.at[2]!.toFixed(0)}, height ${s.at[1]!.toFixed(1)}: ${[...s.who].slice(0, 4).join(', ')} | ${s.why}`);
console.log(`${ways.length} ways over ramps, ${drives} drives, ${(metres / 1000).toFixed(1)} km in ${((performance.now() - T1) / 1000).toFixed(0)} s: ${bumps} times stopped, ${worst} times stuck for good`); process.exit(worst + halts ? 1 : 0);
