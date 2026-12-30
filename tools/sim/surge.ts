/**
 * Gridlock begins and ends while everybody is out (src/sim/surge.ts), without a page: do the streets fill and empty, is nobody put into anybody or so that somebody has to stand on the
 * brakes, how long does a picture take meanwhile, and is nothing left over afterwards?
 *   [SHEET=queenspark] bun tools/sim/surge.ts [place,x/z = kingwest,dundas,spadina] [--pace 1 (0.1: slow motion, 0: the city stands still)] [--lean: a phone] [--dose 2: twice the usual number] [--fps 60] [--hour 17] [--seed 7] [--only places|odd] [--list: who it was]   (exit code 1 if something is wrong)
 * `odd` are the special cases: on and off quickly, a jump in between, the visitor in the middle of the road, on foot and with a car, no street around, no room for more vehicles, and somebody
 * who is waved at while they fade out.
 */
import { lastOne } from '../../src/shared/calendar.ts';
import { CitySim } from '../../src/sim/index.ts';
import { between, type Own } from '../../src/sim/own.ts';
import { DIMS, VT } from '../../src/sim/types.ts';
import { AREAS, env, load } from './town.ts';

const has = (k: string): boolean => process.argv.includes(k), arg = (k: string, d: string): string => { const i = process.argv.indexOf(k); return (i < 0 ? '' : process.argv[i + 1] ?? '').replace(/^--.*/, '') || d; }, first = process.argv[2], places = (first && !first.startsWith('--') ? first : 'kingwest,dundas,spadina').split(',');
const S = await load(), fps = Number(arg('--fps', '60')), pace = Number(arg('--pace', '1')), dose = Number(arg('--dose', '1')), lean = has('--lean'), only = arg('--only', ''), list = has('--list'), /** On a phone there is not room for as many further out. */ MORE = lean ? 1.7 : 2.2, /** Milliseconds of a step that would be seen. */ LONG = 25, /** In slow motion it takes as much longer for the visitor. */ times = pace ? 1 / pace : 1, e = env(Number(arg('--hour', '17')), { date: lastOne(2) });
let wrong = 0; const say = (ok: boolean, what: string): void => { if (!ok) wrong++; if (!ok || list) console.log(`   ${ok ? 'fine: ' : 'WRONG:'} ${what}`); };
const at = (place: string): [number, number] => AREAS[place] ?? (place.split('/').map(Number) as [number, number]);

class City {
  readonly sim: CitySim; readonly cam: { x: number; y: number; z: number; yaw: number }; /** When somebody has come, by number. */ readonly born = new Map<number, number>(); now = 0; cost = 0;
  constructor(place: string, phone = lean, many = dose) {
    const [x, z] = at(place); this.cam = { x, y: 1.7, z, yaw: 0.6 }; const s = (this.sim = new CitySim(S.streets, { seed: Number(arg('--seed', '7')), maxVehicles: phone ? 240 : 520, maxPeds: phone ? 300 : 620, most: phone ? 1.5 : 2, solid: S.solid, made: S.made })); s.stairs(S.stairs); if (many !== 1) s.dose(many, many, many, many, false);
  }
  /** So many seconds for the visitor; in the city they take `p` times as long. */
  run(seconds: number, p = pace, each?: () => void): void {
    const s = this.sim, real = 1 / fps; for (let k = 0; k < seconds * fps; k++) { const a = performance.now(); s.update(p ? real * p : 1e-6, this.cam, e, real); this.cost = Math.max(this.cost, performance.now() - a); this.now += real; for (const v of s.surge.fresh) if (s.traffic.alive[v]) this.born.set(s.traffic.id[v]!, this.now); each?.(); }
  }
  get cars(): number { return this.sim.traffic.count - this.sim.traffic.trams - this.sim.flow.bikes; }
  get kmh(): number { const t = this.sim.traffic; let sum = 0, n = 0; for (let v = 0; v < t.hi; v++) if (t.alive[v] && t.tram[v]! < 0 && t.type[v] !== VT.Cyclist) { sum += t.vel[v]!; n++; } return (3.6 * sum) / Math.max(1, n); }
  /** Do the numbers fit those who are really there? And, once it is over, is nothing left of the change? */
  whole(when: string, over: boolean): void {
    const { traffic: t, far: F, flow, surge } = this.sim; let n = 0, buses = 0, leaving = 0, far = 0; for (let v = 0; v < t.hi; v++) if (t.alive[v]) { n++; if (t.type[v] === VT.Bus) buses++; if (t.leaving[v]) leaving++; } for (const l of F.lanes) for (let i = F.front[l]!, k = 0; i >= 0; i = F.behind[i]!) if (++k > F.n[l]! || F.lane[i] !== l) { far++; break; }
    say(n === t.count && buses === flow.buses && !far, `${when}: ${t.count} are counted in detail and ${n} are there, ${flow.buses} and ${buses} of them buses; ${far} lanes further out are in disorder`);
    if (over) say(!leaving && !surge.way && t.hush === Infinity && !F.brim, `${when}: ${leaving} are still on their way out, state ${surge.way}, top speed ${t.hush}, ${F.brim ? 'still filling' : 'not filling'}`);
  }
}

/** What happens while it runs: newcomers in somebody, on somebody or right in front of somebody. */
function watch(c: City, seconds: number, p = pace): { inside: number; feet: number; hard: number; close: number } {
  const { traffic: t, vehicles: V, peds: P } = c.sim, told = new Set<string>(), r = { inside: 0, feet: 0, hard: 0, close: Infinity }, once = (k: string): boolean => !told.has(k) && !!told.add(k), rail = (i: number): boolean => (V.type[i]! >= VT.Loco && V.type[i]! <= VT.Airliner) || (V.type[i]! >= VT.CabCar && V.type[i]! <= VT.AirportMid);
  c.run(seconds, p, () => {
    for (let i = 0; i < V.count; i++) {
      const b = c.born.get(V.id[i]!); if (b === undefined || c.now - b > 1.2) continue; const d = DIMS[V.type[i]!]!, sn = Math.sin(V.yaw[i]!), cs = Math.cos(V.yaw[i]!);
      for (let j = 0; j < V.count; j++) { if (j === i || rail(j) || Math.abs(V.x[i]! - V.x[j]!) > 16 || Math.abs(V.z[i]! - V.z[j]!) > 16 || Math.abs(V.y[i]! - V.y[j]!) > 2) continue; const q = DIMS[V.type[j]!]!, gap = between(V.x[i]!, V.z[i]!, V.yaw[i]!, d.length / 2, d.width / 2, V.x[j]!, V.z[j]!, V.yaw[j]!, q.length / 2, q.width / 2); if (b === c.now) r.close = Math.min(r.close, gap); if (gap < -0.02 && V.type[j] !== VT.Cyclist && once(`${V.id[i]} ${V.id[j]}`)) { r.inside++; if (list) console.log(`         #${V.id[i]} type ${V.type[i]}, ${(c.now - b).toFixed(2)} s old, is ${(-gap).toFixed(2)} m deep in #${V.id[j]} type ${V.type[j]} at ${V.x[i]!.toFixed(0)}, ${V.z[i]!.toFixed(0)}`); } }
      for (let j = 0; j < P.count; j++) { const dx = P.x[j]! - V.x[i]!, dz = P.z[j]! - V.z[i]!; if (Math.abs(dx) < 10 && Math.abs(dz) < 10 && Math.abs(P.y[j]! - V.y[i]!) < 2 && Math.abs(sn * dx + cs * dz) < d.length / 2 && Math.abs(cs * dx - sn * dz) < d.width / 2 && once(`p${V.id[i]} ${P.id[j]}`)) { r.feet++; if (list) console.log(`         #${V.id[i]} type ${V.type[i]}, ${(c.now - b).toFixed(2)} s old, is on somebody at ${P.x[j]!.toFixed(0)}, ${P.z[j]!.toFixed(0)}`); } }
    }
    for (let v = 0; v < t.hi; v++) if (t.alive[v] && t.tram[v]! < 0 && t.acc[v]! < -4.5 && once(`h${t.id[v]}`)) r.hard++;
  }); return r;
}

if (only !== 'odd') for (const place of places) {
  const c = new City(place), s = c.sim; c.run(10, 1); const before = watch(c, 10, 1), cars = c.cars, far = s.far.count, kmh = c.kmh; c.cost = 0; const a = performance.now(); s.gridlock(true); const turn = performance.now() - a;
  const on = watch(c, 11 * times), slow = pace && c.kmh, most = c.cost, full = c.cars, beyond = s.far.count; c.whole(`${place}, on`, false); const b = performance.now(); s.gridlock(false); const back = performance.now() - b; c.cost = 0; const off = watch(c, 7 * times); c.run(15, 1); c.whole(`${place}, off`, true);
  console.log(`${place.padEnd(14)} ${lean ? 'phone, ' : ''}as usual ${cars} cars and ${far} beyond, ${kmh.toFixed(1)} km/h; on: ${full} and ${beyond}${slow ? `, ${slow.toFixed(1)} km/h` : ''}, ${on.hard} brake hard (${before.hard} before), closest newcomer ${on.close.toFixed(2)} m from somebody, ${turn.toFixed(1)} ms to begin, longest step ${most.toFixed(1)} ms; off: ${c.cars} and ${s.far.count}, ${off.hard} brake hard, ${back.toFixed(1)} and ${c.cost.toFixed(1)} ms`);
  say(full > cars * 1.35 && beyond > Math.min(far * MORE, s.far.cap * 0.9), `${place}: the streets fill, ${cars} → ${full} close by, ${far} → ${beyond} beyond`); say(c.cars < cars * 1.5 && c.cars > cars * 0.6 && s.far.count < far * 1.2 && s.far.count > far * 0.8, `${place}: they empty again, ${c.cars} close by, ${s.far.count} beyond`); if (pace) say(slow < kmh * 0.6, `${place}: it is slow at once, ${kmh.toFixed(1)} → ${slow.toFixed(1)} km/h`);
  say(!on.inside && !off.inside, `${place}: ${on.inside + off.inside} newcomers in another vehicle`); say(!on.feet && !off.feet, `${place}: ${on.feet + off.feet} newcomers on somebody`); say(on.hard <= before.hard * 2 + 6, `${place}: ${on.hard} brake hard, ${before.hard} as usual`); let long = Math.max(turn, back, most, c.cost);
  if (long > LONG) { const again = new City(place); again.run(20, 1); again.cost = 0; again.sim.gridlock(true); again.run(11 * times); again.sim.gridlock(false); again.run(7 * times); again.run(15, 1); long = Math.min(long, again.cost); } /* (the same once more: if something else kept the computer busy it is over by now) */ say(long < LONG, `${place}: a step takes ${long.toFixed(1)} ms at most`);
}

if (only !== 'places') {
  { const c = new City(places[0]!), s = c.sim; c.run(12, 1); const cars = c.cars, far = s.far.count; for (let k = 0; k < 14; k++) { s.gridlock(k % 2 === 0); c.run(0.15 + 0.23 * (k % 5)); c.whole(`switched ${k + 1} times`, false); } c.run(22, 1); c.whole('22 s after the last time', true); say(c.cars > cars * 0.5 && c.cars < cars * 1.5 && s.far.count < far * 1.3, `on and off quickly: ${cars} and ${far} before, ${c.cars} and ${s.far.count} after`); console.log(`on and off     ${cars} cars and ${far} beyond before, ${c.cars} and ${s.far.count} after 14 times`); }
  { const c = new City(places[0]!), s = c.sim, [x, z] = [c.cam.x, c.cam.z]; c.run(8, 1); s.gridlock(true); c.run(1.2); c.cam.x += 600; c.cam.z -= 500; c.run(0.4); c.whole('a jump while they fill', true); const full = c.cars, far = s.far.count; s.gridlock(false); c.run(0.8); c.cam.x = x; c.cam.z = z; c.run(0.4); c.whole('a jump while they empty', true); say(far > Math.min(MORE * s.far.count, s.far.cap * 0.8) && full > c.cars * 1.2, `a jump: ${full} and ${far} where it is on, ${c.cars} and ${s.far.count} where it is off`); console.log(`a jump         ${full} cars and ${far} beyond where it is on, ${c.cars} and ${s.far.count} where it is off`); }
  /** The nearest lane where the place d metres before its end, or after its start, is free. */
  const free = (c: City, d: number): { l: number; s: number } => { const { traffic: t, net: n, far: F } = c.sim, ok = (l: number, s: number): boolean => { t.sample(l, s); const [x, , z] = t.P as unknown as number[]; for (let v = 0; v < t.hi; v++) if (t.alive[v] && between(t.x[v]!, t.z[v]!, t.yaw[v]!, t.len[v]! / 2, t.wid[v]! / 2, x!, z!, 0, 0, 0) < 9) return false; return true; }, far = (l: number): number => Math.hypot(n.cx[l]! - c.cam.x, n.cz[l]! - c.cam.z); const l = F.close.filter((l) => F.owner[l] === 2 && n.len[l]! > 60 && ok(l, d < 0 ? n.len[l]! + d : d)).sort((a, b) => far(a) - far(b))[0]!; return { l, s: d < 0 ? n.len[l]! + d : d }; };
  { const c = new City(places[0]!), t = c.sim.traffic; c.run(8, 1); const { l, s } = free(c, -9); t.sample(l, s); const x = t.P[0]!, z = t.P[2]!; c.cam.x = x; c.cam.z = z; c.sim.setPlayer(x, z); c.run(2, 1); c.sim.gridlock(true); let near = Infinity, hit = 0; c.run(11, pace, () => { for (let v = 0; v < t.hi; v++) { if (!t.alive[v] || t.type[v] === VT.Cyclist) continue; const d = between(t.x[v]!, t.z[v]!, t.yaw[v]!, t.len[v]! / 2, t.wid[v]! / 2, x, z, 0, 0, 0); if (c.born.get(t.id[v]!) === c.now) near = Math.min(near, d); if (d < 0) hit++; } }); say(near > 3.8 && !hit, `the visitor stands in the road: the closest newcomer is ${near.toFixed(1)} m away, ${hit} pictures in which somebody drives into them`); console.log(`on foot        the closest newcomer is ${near.toFixed(1)} m from the visitor in the road`); }
  for (const speed of [0, 6]) { // their car stands in the road, or drives along behind the others
    const c = new City(places[0]!), { traffic: t, net: n, own } = c.sim; c.run(8, 1); const q = free(c, 20), put = (o: Own, v: number): void => { t.sample(q.l, q.s); o.x = t.P[0]!; o.y = t.P[1]!; o.z = t.P[2]!; o.yaw = Math.atan2(-t.P[3]!, -t.P[4]!); o.vx = t.P[3]! * v; o.vz = t.P[4]! * v; c.cam.x = o.x; c.cam.z = o.z; }; t.sample(q.l, q.s); const o = own.add(VT.Sedan, t.P[0]!, t.P[1]!, t.P[2]!, 0, 0.3); put(o, 0); c.run(1, 1); c.sim.gridlock(true); let near = Infinity, deep = 0; const from = q.s;
    c.run(9, pace, () => { let ahead = Infinity; for (let v = 0; v < t.hi; v++) if (t.alive[v] && t.el[v] === q.l) { const f = t.odo[v]! - t.base[v]! - t.len[v]! - q.s - o.hl; if (f > -2 && f < ahead) ahead = f; } const v = q.s > n.len[q.l]! - 12 ? 0 : Math.min(speed, Math.max(0, (ahead - 2) * 0.8)); q.s += (v * pace) / fps; put(o, v); for (let w = 0; w < t.hi; w++) { if (!t.alive[w]) continue; const d = between(t.x[w]!, t.z[w]!, t.yaw[w]!, t.len[w]! / 2, t.wid[w]! / 2, o.x, o.z, o.yaw, o.hl, o.hw); if (c.born.get(t.id[w]!) === c.now) near = Math.min(near, d); if (d < -0.03) deep++; } });
    say(near > 0.1 && !deep, `their car ${speed ? 'drives' : 'stands'} in the road: the closest newcomer is ${near.toFixed(1)} m away, ${deep} pictures in which somebody is in it`); console.log(`with a car     ${speed ? `driving ${(q.s - from).toFixed(0)} m` : 'standing'}: the closest newcomer is ${near.toFixed(1)} m from it`);
  }
  // nowhere to put anybody: it still has to be over after a while, or everybody everywhere crawls for good
  for (const [what, place, phone, many] of [['far out on the lake', '0/6000', lean, dose], ['no room for more vehicles, phone', places[0]!, true, 1.5], ['no room for more vehicles, computer', places[0]!, false, 2]] as const) {
    const c = new City(place, phone, many), { surge, traffic: t, far: F, vehicles: V } = c.sim; c.run(20, 1); const cars = c.cars, room = V.x.length - V.count, parked = c.sim.parked.n; c.sim.gridlock(true); let s = 0; while (surge.way === 1 && s < 16) { c.run(0.25, 1); s += 0.25; } c.run(3, 1);
    say(surge.way !== 1 && !F.brim && t.hush > 1.7, `${what}: after ${s} s the state is ${surge.way}, top speed ${t.hush.toFixed(1)} m/s, ${F.brim ? 'still filling' : 'not filling'}`); console.log(`${what}: ${F.close.length} streets around, room for ${room}; ${cars} → ${c.cars} cars, ${parked} → ${c.sim.parked.n} parked, over after ${s.toFixed(1)} s`); c.sim.gridlock(false); c.run(22, 1); c.whole(`${what}, off again`, true);
  }
  { const c = new City(places[0]!), { traffic: t, takeover: T } = c.sim; c.run(8, 1); c.sim.gridlock(true); c.run(10, 1); c.sim.gridlock(false); let v = -1; for (let k = 0; k < 200 && v < 0; k++) { c.run(1 / fps, 1); for (let w = 0; w < t.hi && v < 0; w++) if (t.alive[w] && t.leaving[w]! > 0.1 && T.can(t.id[w]!)) v = w; } const id = v < 0 ? 0 : t.id[v]!; T.hail(id); c.run(1.5, 1); const there = v >= 0 && !!t.alive[v] && t.id[v] === id; say(there && !t.leaving[v], `somebody who fades out is waved at: ${v < 0 ? 'nobody fades' : there ? `they are there, leaving ${t.leaving[v]!.toFixed(2)}` : 'they vanish'}`); console.log(`waved at       somebody who was fading out ${there ? 'stays' : 'vanishes'}`); }
}
console.log(wrong ? `=== ${wrong} wrong` : '=== nothing wrong'); process.exit(wrong ? 1 : 0);
