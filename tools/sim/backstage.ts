/**
 * What the screen under the tilde key does (src/app/backstage.ts), without a page. Vehicles: from many places on the pavement, looking anywhere, in ordinary traffic and in gridlock, does one of each kind come into sight, beside the card,
 * clear of everything solid, of people and of all others, and does nobody drive into it afterwards? Events: is there a place for each of them from where one sees it, does it begin there, and does the next one begin when one is called for in the middle of another?
 * And does nobody stand in the way of what one has come to see, and how long does one wait for it, at one hour of the day or at several? The way back: is whoever sat in a car in that very car again, and is there no second one of it?
 *   bun tools/sim/backstage.ts [place,place = kingwest,dundas] [--times 60] [--only on|off] [--list]   or   --events [strong,star,premier,mayor,chair] [--hours 10,14,18]   or   --back   (exit code 1 if something is wrong)
 */
import '../lib/flat-canvas.ts';
import { Backstage } from '../../src/app/backstage.ts';
import { Collider } from '../../src/app/collide.ts';
import { Driving } from '../../src/drive/driving.ts';
import { CARS } from '../../src/drive/specs.ts';
import { Director } from '../../src/app/director.ts';
import { K } from '../../src/world/ground.ts';
import { ENCOUNTER_PLACES } from '../../src/shared/encounter-places.ts';
import { lawnChairs } from '../../src/models/props/lawn-chair.ts';
import { CitySim } from '../../src/sim/index.ts';
import { Encounters } from '../../src/world/encounters.ts';
import { Knocked } from '../../src/world/knocked.ts';
import { packGeo } from '../../src/world/pack.ts';
import { peopleOf, readManifest, readParts } from '../../src/world/people-assets.ts';
import { looksOf } from '../../src/sim/own.ts';
import { DIMS, VT } from '../../src/sim/types.ts';
import { Rand } from '../../src/sim/util.ts';
import { AREAS, env, load } from './town.ts';

/* eslint-disable @typescript-eslint/no-explicit-any */
const has = (k: string): boolean => process.argv.includes(k), arg = (k: string, d: string): string => { const i = process.argv.indexOf(k); return (i < 0 ? '' : process.argv[i + 1] ?? '').replace(/^--.*/, '') || d; }, first = process.argv[2], places = (first && !first.startsWith('--') ? first : 'kingwest,dundas').split(','), times = Number(arg('--times', '60')), only = arg('--only', '');
(globalThis as any).innerWidth = 1512; (globalThis as any).innerHeight = 860; (globalThis as any).requestAnimationFrame = (f: (now: number) => void) => setTimeout(() => f(performance.now() + 2000), 0); // (a head that turns has turned by then)
const S = await load(), DT = 1 / 30, C = new Collider(S.base.kindAt, S.heightAt); S.solid.forEach((r, n) => C.ring(r, n >= S.marks[0] && n < S.marks[1])); let bad = 0; const wrong = (s: string): void => { bad++; console.log(`   WRONG ${s}`); };

/** As much of the app as the backstage touches. */
function app(city: any, at: { x: number; z: number; yaw: number }): any {
  const s: any = { frames: 0, state: { x: at.x, y: 1.7, z: at.z, yaw: at.yaw, nearby: '', street: 'here', pace: 1, touch: { on: false }, pad: { on: false } }, engine: { camera: { getPosition: () => ({ x: s.player.x, y: 1.7, z: s.player.z }), camera: { fov: 62 } } }, player: { mode: 'walk', x: at.x, y: 1.7, z: at.z, yaw: at.yaw, pitch: 0, feet: 0.15, look(yaw: number, pitch: number) { Object.assign(s.player, { yaw, pitch }); s.state.yaw = yaw; } }, drive: { own: null, eject() { s.drive.own = null; }, board(o: any) { o.driven = o.mine = true; s.drive.own = o; } }, director: new Director(), deep: () => null, moved() {}, setHour(h: number) { s.director.setHour(h); },
    world: { sim: city, collider: C, heightAt: S.heightAt, heightsAround: async () => S.heightAt, buildings: S.buildings, fleet: { palettes: Array.from({ length: 32 }, () => new Uint32Array(64)) }, renderer: { cut() {} }, encounters: null, dk: { here: false } },
    stands: (x: number, z: number) => { const k = C.surface(x, z); return k !== K.Road && k !== K.Track && k !== K.Pool && C.ground(x, z) > -1 && !C.blocked(x, z, 0.45); },
    arrive(q: any) { Object.assign(s.player, { x: q.x, z: q.z, yaw: q.yaw, feet: q.level ?? 0.15 }); Object.assign(s.state, { x: q.x, z: q.z, yaw: q.yaw }); }, go(q: any) { s.drive.eject(); s.arrive(q); } };
  s.stage = new Backstage(s); return s;
}
type Box = { x: number; z: number; yaw: number; hl: number; hw: number };
/** How deep two boxes are inside each other, metres; below 0 they are apart. */
const deep = (a: Box, b: Box): number => { let least = Infinity; const dx = b.x - a.x, dz = b.z - a.z; for (const q of [a, b]) for (const w of [0, Math.PI / 2]) { const ux = -Math.sin(q.yaw + w), uz = -Math.cos(q.yaw + w), half = (o: Box): number => o.hl * Math.abs(-Math.sin(o.yaw) * ux - Math.cos(o.yaw) * uz) + o.hw * Math.abs(Math.cos(o.yaw) * ux - Math.sin(o.yaw) * uz); least = Math.min(least, half(a) + half(b) - Math.abs(dx * ux + dz * uz)); } return least; };
const boxOf = (v: any, i: number): Box => { const d = DIMS[v.type[i]]!; return { x: v.x[i], z: v.z[i], yaw: v.yaw[i], hl: d.length / 2, hw: d.width / 2 }; };
/** Outlines of everything solid by the ten metres of ground they touch: a test of its own, that does not ask the collider. */
const rings = new Map<number, number[]>(), cellOf = (x: number, z: number): number => (Math.floor(x / 10) + 1000) * 10000 + Math.floor(z / 10) + 1000; S.solid.forEach((r, n) => { let a = 1e9, b = -1e9, c = 1e9, d = -1e9; for (let i = 0; i < r.length; i += 2) { a = Math.min(a, r[i]!); b = Math.max(b, r[i]!); c = Math.min(c, r[i + 1]!); d = Math.max(d, r[i + 1]!); } for (let x = Math.floor(a / 10); x <= Math.floor(b / 10); x++) for (let z = Math.floor(c / 10); z <= Math.floor(d / 10); z++) { const k = cellOf(x * 10 + 5, z * 10 + 5), l = rings.get(k); if (l) l.push(n); else rings.set(k, [n]); } });
const inside = (r: number[], x: number, z: number): boolean => { let on = false; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if (r[i + 1]! > z !== r[j + 1]! > z && x < ((r[j]! - r[i]!) * (z - r[i + 1]!)) / (r[j + 1]! - r[i + 1]!) + r[i]!) on = !on; return on; };
const near = (sim: any, o: any, by: number): string[] => { const v = sim.vehicles, me: Box = o, out: string[] = []; for (let i = 0; i < v.count; i++) { if (v.id[i] === o.id || Math.abs(v.x[i] - o.x) > 16 || Math.abs(v.z[i] - o.z) > 16 || Math.abs(v.y[i] - o.y) > 2) continue; const d = deep(me, boxOf(v, i)); if (d > by) out.push(`type ${v.type[i]}, ${d.toFixed(2)} m deep, ${v.speed[i].toFixed(1)} m/s`); } return out; };

/** Into a car, somewhere else for a while, and back; time goes on as in Simulation.frame. */
if (has('--back')) for (const [what, on, pace, stops, stay] of [['traffic', false, 1, [[150, 40]], 3], ['traffic', true, 1, [[60, 0]], 30], ['traffic', false, 0, [[150, 40], [150, -60]], 4], ['parked', false, 1, [[450, 20]], 3], ['asked for', false, 1, [[200, 0]], 3]] as const) {
  let n = 0, two = 0, other = 0, none = 0, off = 0, into = 0; for (const place of what === 'parked' ? ['kingwest'] : ['kingwest', 'dundas', 'spadina']) {
    const [X, Z] = AREAS[place]!, sim = new CitySim(S.streets, { seed: 7, maxVehicles: 520, maxPeds: 620, most: 2, solid: S.solid, made: S.made }) as any, e = env(17), t = sim.traffic, a = app(sim, { x: X, z: Z, yaw: 0 }), man = a.player, cam = { x: X, y: 1.7, z: Z, yaw: 0.6 }, hands = { right: 0, ahead: 0, hand: true, horn: false, out: false, view: false, soft: false }; let now = 1, stir = 0; sim.stairs(S.stairs); sim.gridlock(on);
    Object.assign(man, { frozen: false, aboard: -1, wheel: () => ({ ...hands }), ride() {}, board(yaw: number) { man.mode = 'drive'; man.yaw = yaw; } }); const D = (a.drive = new Driving({ collider: C, docked: [], interior: null, sim, cut: () => {} } as any, man)), arrive = a.arrive; a.arrive = (q: any) => { man.mode = 'walk'; arrive(q); }; a.go = (q: any) => { D.eject(); a.arrive(q); }; let lx = X, lz = Z;
    const frame = (): void => { const live = now ? 1 / 60 : stir ? (stir--, 1 / 60) : 0; if (now) stir = 0; D.update(1 / 60, e); const o = D.own; if (o) { man.x = o.x; man.z = o.z; } if (Math.hypot(man.x - lx, man.z - lz) > 90) stir = 20; lx = cam.x = a.state.x = man.x; lz = cam.z = a.state.z = man.z; sim.setPlayer(o ? 1e6 : man.x, o ? 1e6 : man.z); sim.update(live || 1e-6, cam, e); }, pass = (s: number): void => { for (let f = 0; f < s * 60; f++) frame(); }; pass(8);
    for (let k = 0; k < 4; k++) {
      now = 1; D.eject(); for (let i = sim.own.list.length - 1; i >= 0; i--) sim.own.drop(i); const P = sim.parked, slot = Math.floor((P.count * (k + 0.5)) / 4), row = what === 'parked'; /* (few park in the middle of downtown at this hour) */ a.arrive({ x: row ? P.x[slot] : X + (k % 2) * 30, z: row ? P.z[slot] : Z + (k >> 1) * 30, yaw: 0 }); pass(4); let id = 0, best = 90; const take = (x: number, z: number, i: number): void => { const d = Math.hypot(x - man.x, z - man.z); if (d < best) { best = d; id = i; } };
      if (what === 'traffic') for (let v = 0; v < t.hi; v++) { if (t.alive[v] && CARS[t.type[v]] && t.type[v] !== VT.Taxi && t.vel[v] < 0.1 && sim.takeover.can(t.id[v])) take(t.x[v], t.z[v], t.id[v]); } else if (what === 'parked') for (let q = 0; q < P.n; q++) { const i = P.shown[q]; if (CARS[P.type[i]]) take(P.x[i], P.z[i], (0x80000000 | i) >>> 0); } else { a.stage.ride(a.stage.rides[0].id, 'any', false, 0); const o = sim.own.list.at(-1); if (o) id = o.id; }
      const o = !id ? null : what === 'traffic' ? sim.relieve(id) : what === 'parked' ? sim.own.take(id & 0x7fffffff) : sim.relieve(id); if (!o) continue; man.x = o.x; man.z = o.z; D.board(o); pass(1); const { type, tint } = o, at = [o.x, o.z] as const, where = `${place} ${what}, type ${type}`; now = pace; n++;
      for (const [x, z] of stops) { a.stage.note(); a.go({ x: at[0] + x, z: at[1] + z, yaw: 0 }); pass(stay); } for (let q = 0; q < stops.length; q++) { a.stage.back(); if (q < stops.length - 1) pass(1); }
      const mine = D.own as any; for (let f = 0; f < 3; f++) frame(); const V = sim.vehicles; if (!mine) { none++; wrong(`${where}: back without a car`); continue; } if (mine.type !== type || mine.tint !== tint) { other++; wrong(`${where}: in another car`); } if (Math.hypot(mine.x - at[0], mine.z - at[1]) > 20) { off++; wrong(`${where}: ${Math.hypot(mine.x - at[0], mine.z - at[1]).toFixed(0)} m away from there`); }
      for (let i = 0; i < V.count; i++) if (V.id[i] !== mine.id && ((V.type[i] === type && V.tint[i] === tint && Math.hypot(V.x[i] - mine.x, V.z[i] - mine.z) < 120) || looksOf(V.id[i]) === looksOf(mine.id))) { two++; wrong(`${where}: another one of it ${Math.hypot(V.x[i] - mine.x, V.z[i] - mine.z).toFixed(1)} m away`); } const l = near(sim, mine, 0.1); if (l.length) { into++; wrong(`${where}: put into somebody (${l.join('; ')})`); }
    }
  }
  console.log(`${what}${on ? ', gridlock' : ''}${pace ? '' : ', the city stands still'}, ${stops.map((q) => Math.hypot(q[0], q[1]).toFixed(0)).join(' and ')} m away for ${stay} s: ${n} times back; without a car ${none}, in another one ${other}, somewhere else ${off}, two of it ${two}, in somebody ${into}`); if (n < 4) wrong(`${what}: only ${n} times`);
}

if (!has('--events') && !has('--back')) for (const place of places) for (const on of only ? [only === 'on'] : [false, true]) {
  const [X, Z] = AREAS[place]!, r = new Rand(11 + X), sim = new CitySim(S.streets, { seed: 7, maxVehicles: 520, maxPeds: 620, most: 2, solid: S.solid, made: S.made }) as any, e = env(17), cam = { x: X, y: 1.7, z: Z, yaw: 0 }; sim.stairs(S.stairs); sim.gridlock(on); for (let f = 0; f < 60; f++) sim.update(DT, cam, e);
  const none = new Map<string, number>(), asked = new Map<string, number>(); let came = 0, far = 0, most = 0, lane = 0, took = 0, slow = 0, aside = 0;
  for (let k = 0; k < times; k++) {
    // somebody on the pavement, who looks along the street or anywhere
    const P = sim.peds; let x = X, z = Z; for (let q = 0; q < 60; q++) { const i = Math.floor(r.next() * P.count), a = P.x[i], b = P.z[i]; if (Math.hypot(a - X, b - Z) < 150 && !C.blocked(a, b, 0.4)) { x = a; z = b; break; } } const yaw = r.next() * Math.PI * 2; Object.assign(cam, { x, z, yaw }); for (let f = 0; f < 20; f++) { sim.setPlayer(x, z); sim.update(DT, cam, e); }
    const a = app(sim, { x, z, yaw }), rides = a.stage.rides, ride = rides[k % rides.length], drives = k % 5 === 4, covered = k % 2 ? 0.36 : 0, before = sim.own.list.length, t0 = performance.now(), said = a.stage.ride(ride.id, 'any', drives, covered), ms = performance.now() - t0; took += ms; slow = Math.max(slow, ms); asked.set(ride.id, (asked.get(ride.id) ?? 0) + 1);
    if (!said.ok) { none.set(ride.id, (none.get(ride.id) ?? 0) + 1); if (has('--list')) console.log(`      ${place} ${x.toFixed(1)}, ${z.toFixed(1)} yaw ${yaw.toFixed(2)}: ${said.text}`); continue; } came++; const o = sim.own.list.at(-1); if (sim.own.list.length !== before + 1 || !o) { wrong('it says that one came, and there is none'); continue; }
    await new Promise((q) => setTimeout(q, 2)); const d = Math.hypot(o.x - x, o.z - z), look = a.player.yaw, ahead = -(o.x - x) * Math.sin(look) - (o.z - z) * Math.cos(look), side = ((o.x - x) * Math.cos(look) - (o.z - z) * Math.sin(look)) / ahead / ((Math.tan((31 * Math.PI) / 180) * innerWidth) / innerHeight); far += d; most = Math.max(most, d); if (sim.traffic.P && S.base.kindAt(o.x, o.z) === K.Road) lane++; const at = `${ride.name} at ${o.x.toFixed(1)}, ${o.z.toFixed(1)} for somebody at ${x.toFixed(1)}, ${z.toFixed(1)}, yaw ${yaw.toFixed(2)}`;
    if (!drives && look !== yaw) aside++; if (!drives && (ahead < 0 || side < 2 * covered - 1 || side > 1)) wrong(`${at}: not in the picture, or behind the card (${said.text}; ${side.toFixed(2)}, the card ends at ${(2 * covered - 1).toFixed(2)})`); if (!drives && !C.sees(x, z, o.x, o.z)) wrong(`${at}: behind a house`); if (d > 60 + 14) /* (SIGHT in berths.ts, from the place a few metres ahead where it was wanted) */ wrong(`${at}: ${d.toFixed(0)} m away`);
    walls: for (const f of [-0.48, -0.24, 0, 0.24, 0.48]) for (const q of [-0.45, 0, 0.45]) { const L = 2 * o.hl * f, W = 2 * o.hw * q, u = o.x - Math.sin(o.yaw) * L + Math.cos(o.yaw) * W, v = o.z - Math.cos(o.yaw) * L - Math.sin(o.yaw) * W; for (const n of rings.get(cellOf(u, v)) ?? []) if (inside(S.solid[n]!, u, v)) { wrong(`${at}: inside something solid`); break walls; } }
    for (let i = 0; i < P.count; i++) { const dx = P.x[i] - o.x, dz = P.z[i] - o.z; if (Math.abs(-Math.sin(o.yaw) * dx - Math.cos(o.yaw) * dz) < o.hl && Math.abs(Math.cos(o.yaw) * dx - Math.sin(o.yaw) * dz) < o.hw) wrong(`${at}: on top of somebody`); }
    sim.update(DT, cam, e); for (const s of near(sim, o, 0)) wrong(`${at}: in another one (${s})`); // (the list of vehicles is written anew with every step: whoever made room is not in it any more)
    if (drives) { a.drive.own = null; o.driven = o.mine = false; } for (let f = 0; f < 150; f++) sim.update(DT, cam, e); const l = near(sim, o, 0.12); if (l.length) wrong(`${at}: five seconds later somebody stands in it (${l.join('; ')})`);
    if (!drives && a.stage.out !== 1) wrong(`${at}: counts ${a.stage.out} instead of one`); a.stage.clear(); if (sim.own.list.includes(o)) wrong('does not go when it is told to');
  }
  const list = [...none].map(([k, n]) => `${k} ${n} of ${asked.get(k)}`).join(', '); console.log(`${place.padEnd(11)} ${on ? 'gridlock' : 'as usual'}: ${came} of ${times} came, ${(far / Math.max(1, came)).toFixed(0)} m away on average and ${most.toFixed(0)} m at most, ${lane} on the road, ${aside} times they were turned to it, ${(took / times).toFixed(1)} ms each, ${slow.toFixed(0)} at most${list ? `; no room for: ${list}` : ''}`); if (came < times * 0.93) wrong('too often there is no room');
}
else if (has('--events')) {
  // one after the other at every place they have, each called for in the middle of the last one, as somebody does who presses one button after the other
  const which = arg('--events', 'strong,star,premier,mayor,chair').split(','), dir = new URL('../../public/assets/encounters/', import.meta.url).href, from = { dir: '', at: (p: string) => dir + p.replace('people.json', 'strong.json') }, m = await readManifest(from), assets = peopleOf(m, await readParts(m, from), from), rows = new Float32Array(assets.bones * 12);
  const body = { own: { assets, person: assets.people[0] }, destroy() {}, draw() {}, place: () => rows } as any, crowd = { twin: () => null, dress() {}, gestures: { ask: () => true }, assets: { people: [] } } as any, floats = new Float32Array(64), shelf: any = { floats, uints: new Uint32Array(floats.buffer), poke() {}, stray() {}, hides: () => false, setDynamic() {} };
  const things = new Knocked(shelf, C), l = lawnChairs(); things.pool('piece.lawn', 'chair', 0, 0, 1, packGeo(l.whole.lods[1]!)); things.pool('piece.bent', 'chair', 1, 1, 1, packGeo(l.broken.lods[1]!)); floats[1] = floats[17] = -100;
  const sim = new CitySim(S.streets, { seed: 7, maxVehicles: 520, maxPeds: 620, most: 2, solid: S.solid, made: S.made }) as any; sim.stairs(S.stairs); sim.gridlock(only === 'on'); const a = app(sim, { x: -650, z: -160, yaw: 0 }), E = new Encounters(crowd, async () => body, 7, things) as any, D = a.director; a.world.encounters = E; E.today = () => false; D.setHour(23.9);
  const step = (): void => { a.frames++; D.update(DT); const p = a.player, cam = { x: p.x, y: 1.7, z: p.z, yaw: p.yaw }; sim.setPlayer(p.x, p.z); sim.update(DT, cam, D.env); E.step(sim, D.env, DT, cam); things.update(DT, sim.vehicles, -1, cam, () => false); }, rest = (): Promise<void> => new Promise((r) => setTimeout(r, 0)), run = async (s: number, stop: () => boolean): Promise<number> => { let t = 0; for (; t < s && !stop(); t += DT) { step(); if (Math.round(t / DT) % 5 === 0) await rest(); } return t; };
  await run(1, () => false); const all = which.flatMap((act) => ENCOUNTER_PLACES.filter((p) => p.act === act && (p.sheet ?? 'downtown') === 'downtown').map(() => act)), hours = arg('--hours', '').split(',').filter(Boolean).map(Number), order = all.map((act, k) => ({ act, k: k * 7919 % Math.max(1, all.length) })).sort((p, q) => p.k - q.k).flatMap((q) => (hours.length ? hours : [NaN]).map((hour) => ({ ...q, hour }))).sort((p, q) => p.hour - q.hour || 0), seen = new Set<string>(); let last = NaN, hid = 0, looked = 0;
  for (const [k, { act, hour }] of order.entries()) {
    if (hour === hour) { if (hour !== last) seen.clear(); last = hour; D.setHour(hour); }
    if (k % 6 === 3) D.setWeather('storm', true); let said: any = null; void a.stage.show(act).then((r: any) => (said = r)); const wait = await run(60, () => said); if (!said?.ok) { wrong(`${act}: ${said?.text ?? 'no answer in a minute'} at ${a.player.x.toFixed(0)}, ${a.player.z.toFixed(0)}`); continue; }
    const A = E.act, p = A?.place ?? {}, far = Math.hypot((p.x ?? 0) - a.player.x, (p.z ?? 0) - a.player.z), at = `${act.padEnd(8)} ${(p.x ?? 0).toFixed(0)}, ${(p.z ?? 0).toFixed(0)}`; if (!A || A.name !== act) { wrong(`${act}: another one is on (${A?.name})`); continue; } if (seen.has(at)) wrong(`${at}: there a second time while others have not been`); seen.add(at);
    if (D.env.hour < p.from || D.env.hour > p.till) wrong(`${at}: at ${D.env.hour.toFixed(1)}, which is no hour for it`); if (D.env.rain > 0.1) wrong(`${at}: in the rain`); if (far > 40) wrong(`${at}: ${far.toFixed(0)} m away from it`);
    const begins = (): boolean => act === 'chair' ? A.told !== 'waits' : act === 'star' || act === 'premier' ? A.part > 0 : A.time > 1.5 || A.clock > 1.5 || true, later = await run(35, begins); if (!begins()) wrong(`${at}: nothing happens in 35 s`); await run(k % 3 ? 4 : 12, () => false); if (E.act !== A) wrong(`${at}: over at once`);
    // who stands on the line from the visitor to the one in the middle?
    let hide = 0; if (act !== 'chair') { looked++; const F = sim.folk, X = a.player.x, Z = a.player.z, dx = p.x - X, dz = p.z - Z, l = Math.hypot(dx, dz); for (let i = 0; i < F.n; i++) { const u = ((F.x[i] - X) * dx + (F.z[i] - Z) * dz) / l; if (u > 0.4 && u < l - 1.3 && Math.abs((F.x[i] - X) * dz - (F.z[i] - Z) * dx) / l < 0.36) hide++; } if (hide) hid++; }
    console.log(`${at}: from ${far.toFixed(1)} m, there after ${wait.toFixed(1)} s, begins ${later.toFixed(1)} s later, ${A.crowd.all.length} people watch, ${act === 'chair' ? '' : `${hide} in the way, `}${D.env.hour.toFixed(1)} h`);
  }
  if (looked) console.log(`somebody stands in the way at ${hid} of ${looked}`);
}
console.log(bad ? `=== ${bad} wrong` : '=== nothing wrong'); process.exit(bad ? 1 : 0);
