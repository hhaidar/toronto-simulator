/**
 * Does what comes off a vehicle keep out of it, and out of the others? Without pictures: bun tools/drive/bumper.ts
 * Somebody drives into a standing car from every side, into a wall and against a post, brakes, and backs off after a while. The driving, the damage and the loose parts are those of the game (src/drive, src/app/damage.ts,
 * src/world/knocked.ts); the worker answers a few steps late, as it does there. In every step it looks where the corners of the loose bumpers are: never inside another vehicle, not inside their own one
 * once they had time to get away from it, no leaps, and none may come off while there is no room for it.
 * Then the same for somebody who has got out and stands beside two cars that are pressed into each other: to them vehicles and what lies about are solid, to a bumper that comes off they must not be.
 */
import { Skyway } from '../../src/app/skyway.ts';
import { Damage } from '../../src/app/damage.ts';
import { Bodyshop } from '../../src/app/jobs.ts';
import type { PartDef } from '../../src/core/geo.ts';
import { type Base, baseOf } from '../../src/damage/parts.ts';
import { shape } from '../../src/damage/shape.ts';
import { free as letGo, lampsOf, strike } from '../../src/damage/strike.ts';
import type { Part } from '../../src/damage/blow.ts';
import { Driving } from '../../src/drive/driving.ts';
import type { Car } from '../../src/drive/motion.ts';
import { buildVehicle, VEHICLE_IDS } from '../../src/models/vehicles/index.ts';
import type { PatiosFile } from '../../src/shared/patios-types.ts';
import { layFronts } from '../../src/sim/fronts.ts';
import { CitySim, DIMS, VFLAG, VT } from '../../src/sim/index.ts';
import { looksOf, type Own } from '../../src/sim/own.ts';
import { layPaths, layRoads } from '../../src/sim/prebuilt.ts';
import { Knocked } from '../../src/world/knocked.ts';
import { packed, packGeo } from '../../src/world/pack.ts';
import { type Relief, reliefOf } from '../../src/world/relief.ts';
import type { Dent, Dented } from '../../src/workers/build.ts';
import { baked } from '../lib/where.ts';
import { street } from '../sim/street.ts';
import { env } from '../sim/town.ts';
import { cropped } from './witness.ts';

/* eslint-disable @typescript-eslint/no-explicit-any */
type Any = any;
/* what comes off flies a little differently every time; here as DICE says, 1 by itself */ let dice = Number(process.env.DICE ?? 1) * 7919; Math.random = () => (dice = (dice * 48271) % 2147483647) / 2147483647;
const S = await street(), C = S.col; C.holds = S.holds; C.sky = new Skyway(S.streets); const patios = (await Bun.file(baked('patios.json')).json()) as PatiosFile, made = layPaths(S.streets, layRoads(S.streets), 7, S.solid, layFronts(S.buildings), patios, []);
const DT = 1 / 60, say = !!process.env.TELL, wrong: string[] = [], fail = (s: string): void => { wrong.push(s); console.log(`   WRONG: ${s}`); }, bases = new Map<string, Base>(), NAME = Object.fromEntries(Object.entries(VT).map(([k, v]) => [v, k.toLowerCase()]));
/** What the worker does (workers/build.ts), here and now. */
function dented({ id, wreck: w0, hits, free: loose = [] }: Dent): Dented {
  let b = bases.get(id); if (!b) bases.set(id, (b = baseOf(id, false))); const wreck = structuredClone(w0), snaps = strike(b, wreck, hits), off = letGo(wreck, loose), whole = !wreck.blows.length && !Object.keys(wreck.parts).length, s = whole ? { lods: [], pieces: [] } : shape(b, wreck, [...snaps.filter((q) => q.gone).map((q) => q.part as Part), ...(Object.keys(off) as Part[])], off);
  const by = (z: number): number => wreck.blows.reduce((m, q) => (Math.sign(-q.nz) === z && Math.abs(q.nz) > 0.7 ? Math.max(m, q.d * Math.min(1, q.w / 0.5)) : m), 0); return { wreck, snaps, lods: s.lods.map(packed) as Dented['lods'], pieces: s.pieces.map((q) => ({ ...q, geo: packed(q.geo) })) as Dented['pieces'], short: [by(-1), by(1)], lamps: lampsOf(b), quiet: b.plan.quiet, mats: null };
}
/** The list of instances, without a picture. */
function stage(): Any { const floats = new Float32Array(16 * 4000), uints = new Uint32Array(floats.buffer); let slots = 0, models = 0; return { floats, uints, moulds: (_: string, n: number) => Array.from({ length: n }, () => models++), reserve: (n: number) => (slots += n) - n, addModel: () => models++, recast() {}, setDynamic() {}, poke() {}, stray() {}, hides: () => false }; }

interface Scene { name: string; who: number; whom: number | null; /** m/s */ v: number; /** Where the other one stands, seen from the middle of the free place, or a wall. */ how: 'side' | 'rear quarter' | 'tail' | 'nose' | 'half' | 'wall' | 'post'; /** Seconds until it backs off again; none: stays where it is. */ back: number }
const free = (x0: number, z0: number, r: number): [number, number] => { for (let a = 0; a < 900; a += 4) for (let k = 0; k < 24; k++) { const x = x0 + Math.cos(k * 0.2618) * a, z = z0 + Math.sin(k * 0.2618) * a; let ok = true; for (let i = -r; ok && i <= r; i += 1.5) for (let j = -r; j <= r; j += 1.5) { const [p, q] = C.move(x + i, z + j, 0, 0, 0.5, 0.4, C.ground(x + i, z + j)); if (Math.hypot(p - x - i, q - z - j) > 1e-3 || Math.abs(C.ground(x + i, z + j) - C.ground(x, z)) > 0.06) { ok = false; break; } } if (ok) return [x, z]; } throw new Error('nowhere is room'); };
const [X, Z] = free(-320, 780, 20), Y = C.ground(X, Z), sum = { off: 0, hang: 0, own: 0, other: 0, leap: 0 };
/** The damage and the loose things of the game in a city; the worker answers some steps late. `clock`: seconds by now. */
function shop(sim: Any, clock: () => number): { knocked: Knocked; damage: Damage; D: Any; later: { t: number; go(): void }[]; /** `gone`: nobody can reach it any more. */ worker: { asked: number; gone: boolean } } {
  const obj = stage(), knocked = new Knocked(obj, C), damage = new Damage(obj, C), D: Any = damage, models = VEHICLE_IDS.map((id, k) => ({ model: k, v: { id, length: DIMS[k]?.length ?? 5, headlights: [], taillights: [] } })), later: { t: number; go(): void }[] = [], worker = { asked: 0, gone: false };
  D.shop = { ask: (d: Dent) => (worker.asked++, worker.gone ? Promise.reject(new Error('gone')) : new Promise<Dented>((ok) => { const v = dented(d); later.push({ t: clock() + (d.fine ? 0.17 : 0.045), go: () => ok(v) }); })), close() {} }; damage.begin({ kindOf: (t: number) => t, spare: () => 0, recast(_: number, __: number, ___: unknown, ____: readonly PartDef[]) {}, broken: new Map(), palettes: models.map(() => new Array(64).fill(0xffffff)) } as Any, models as Any, knocked, sim); return { knocked, damage, D, later, worker };
}
/** What is left of the vehicles, and how deep the corners of something loose are in one of them, m. What lies on the road below it does not count. */
const boxes = (sim: Any): { like: number; x: number; z: number; y: number; yaw: number; hl: number; hw: number }[] => (sim.own.list as Own[]).map((o) => ({ like: looksOf(o.id), y: o.y, ...cropped({ x: o.x, z: o.z, yaw: o.yaw, hl: o.hl, hw: o.hw }, o.short) }));
function inside(o: Any, g: ReturnType<typeof boxes>[number]): number {
  const s = Math.sin(g.yaw), c = Math.cos(g.yaw), M = o.M, p = o.ends; let deep = 0; for (let i = 0; i < p.length; i += 3) { const px = o.x + M[0]! * p[i]! + M[1]! * p[i + 1]! + M[2]! * p[i + 2]! - g.x, py = o.y + M[3]! * p[i]! + M[4]! * p[i + 1]! + M[5]! * p[i + 2]! - g.y, pz = o.z + M[6]! * p[i]! + M[7]! * p[i + 1]! + M[8]! * p[i + 2]! - g.z; if (py >= 0.2 && py <= 1.1) deep = Math.max(deep, Math.min(g.hl - Math.abs(s * px + c * pz), g.hw - Math.abs(c * px - s * pz))); } return deep;
}

async function play(q: Scene): Promise<void> {
  const cam = { x: X, y: 1.7, z: Z, yaw: 0, walking: false, driving: true }, e = env(12, {}), sim: Any = new CitySim(S.streets, { seed: 11, maxVehicles: 30, maxPeds: 1, solid: S.solid, made: { ...made } } as Any), hands = { right: 0, ahead: 0.51, hand: false, horn: false, out: false, view: false, soft: false }; const man = { mode: 'drive', x: X, z: Z, feet: 0, yaw: 0, pitch: 0, frozen: false, aboard: -1, wheel: () => ({ ...hands }), ride() {}, board() {}, setMode() {}, teleport() {} };
  sim.started = true; sim.step = (dt: number) => { sim.own.update(dt); sim.takeover.update(dt); }; sim.parked.update = () => {}; sim.parked.n = 0; sim.lastX = X; sim.lastZ = Z;
  let now = 0; const { knocked, damage, D, later } = shop(sim, () => now);
  // the two of them, or a wall that is only there for this
  const a = DIMS[q.who]!, b = q.whom === null ? null : DIMS[q.whom]!, gap = 0.4 + q.v * 0.05, yaw = 0, block = { x: X, z: Z }; let y = Z + gap + a.length / 2, x = X, other: Own | null = null; const move = C.move.bind(C);
  if (b) { const turn = q.how === 'side' || q.how === 'rear quarter' ? Math.PI / 2 : q.how === 'nose' ? Math.PI : 0, deep = turn === Math.PI / 2 ? b.width / 2 : b.length / 2; x = X + (q.how === 'rear quarter' ? b.length / 2 - 0.7 : q.how === 'half' ? 0.95 : 0); y += deep; other = sim.own.add(q.whom!, X, Y, Z, turn, 0.6) as Own; other.driven = other.mine = false; other.flags = VFLAG.Empty; }
  else (C as Any).move = (px: number, pz: number, dx: number, dz: number, r: number, ...rest: [number, number, boolean?]): [number, number] => { const [mx, mz] = move(px, pz, dx, dz, r, ...rest); if (q.how === 'wall') return mz < block.z + r && mz > block.z - 1.5 ? [mx, block.z + r] : [mx, mz]; const ux = mx - block.x - 0.3, uz = mz - block.z, l = Math.hypot(ux, uz); return l < r + 0.12 && l > 1e-6 ? [block.x + 0.3 + (ux / l) * (r + 0.12), block.z + (uz / l) * (r + 0.12)] : [mx, mz]; };
  const drive: Any = new Driving({ collider: C, docked: [], interior: null, sim, cut: () => {}, damage, loose: knocked } as Any, man as Any), me = sim.own.add(q.who, x, Y, y, yaw, 0.4) as Own; drive.enter({ name: 'x', bike: false, type: q.who, take: () => me }); drive.left = drive.door = 0; me.flags = 0; sim.update(1e-3, cam, e); const m = drive.motion as Car; m.u = q.v; m.gear = 2; drive.write(me, m, e);
  const seen = new Map<object, { t: number; x: number; y: number; z: number; own: number; others: number; whose: number; part: string }>(); let hit = -1, said = ''; const fly = D.fly.bind(D); let fresh = { like: 0, part: '' }; D.fly = (c: Any, p: Any, ...r: unknown[]) => { fresh = { like: c.like, part: p.part }; fly(c, p, ...r); };
  for (; now < 6; now += DT) {
    if (hit < 0 && [...D.cases.values()].length) hit = now; hands.ahead = hit < 0 ? 0.51 : now < hit + (q.back || 99) ? (m.u > 0.3 ? -1 : 0) : now < hit + q.back + 1.6 ? -0.6 : 0; hands.hand = hit >= 0 && now < hit + (q.back || 99) && m.u <= 0.3;
    drive.update(DT, e); sim.setPlayer(1e6, 1e6); sim.update(DT, cam, e); drive.knocks.length = 0; for (let i = 0; i < later.length; i++) if (later[i]!.t <= now) { later.splice(i--, 1)[0]!.go(); await new Promise((r) => setTimeout(r, 0)); }
    const id = (sim.own.list as Own[]).find((o) => o.driven)?.id ?? -1; knocked.update(DT, sim.vehicles, id, cam, () => false); damage.update(DT, cam);
    for (const l of D.loose) { if (!l) continue; const o = l.body, w = seen.get(o); if (!w) { seen.set(o, { t: now, x: o.x, y: o.y, z: o.z, own: 0, others: 0, whose: fresh.like, part: fresh.part }); if (fresh.part.startsWith('bumper')) said += ` ${fresh.part} off ${(now - hit).toFixed(2)} s after the blow`; continue; } if (!w.part.startsWith('bumper')) continue;
      const leap = Math.hypot(o.x - w.x, o.y - w.y, o.z - w.z) - Math.hypot(o.vx, o.vy, o.vz) * DT * 1.3; sum.leap = Math.max(sum.leap, leap); if (leap > 0.09) fail(`${q.name}: ${w.part} leaps ${(leap * 100).toFixed(0)} cm after ${(now - w.t).toFixed(2)} s`); w.x = o.x; w.y = o.y; w.z = o.z;
      for (const g of boxes(sim)) { const deep = inside(o, g);
        if (g.like === w.whose) { if (now - w.t > 0.7) { w.own = Math.max(w.own, deep); if (say && deep > 0.05) console.log(`   ${(now - w.t).toFixed(2)} s: ${(deep * 100).toFixed(0)} cm in its own`); } } else { w.others = Math.max(w.others, deep); if (say && deep > 0.05) console.log(`   ${(now - w.t).toFixed(2)} s: ${(deep * 100).toFixed(0)} cm in the other one`); } } }
  }
  (C as Any).move = move; const L = [...seen.values()].filter((w) => w.part.startsWith('bumper')), hangs = [...D.cases.values()].flatMap((c: Any) => ['bumperF', 'bumperR'].filter((k) => c.wreck.parts[k] === 1 || c.wreck.parts[k] === 2)), held = [...D.cases.values()].flatMap((c: Any) => Object.keys(c.wreck.held ?? {})); sum.off += L.length; sum.hang += hangs.length;
  for (const w of L) { sum.own = Math.max(sum.own, w.own); sum.other = Math.max(sum.other, w.others); if (w.own > 0.05) fail(`${q.name}: ${w.part} is ${(w.own * 100).toFixed(0)} cm inside its own vehicle`); if (w.others > 0.05) fail(`${q.name}: ${w.part} is ${(w.others * 100).toFixed(0)} cm inside the other one`); } if (hit < 0) fail(`${q.name}: nothing was hit`); if (q.back && held.length) fail(`${q.name}: ${held.join(', ')} still held, though there is room`);
  console.log(`${q.name.padEnd(44)}${said || ' nothing comes off'}${hangs.length ? `, ${hangs.join(' and ')} hang${hangs.length > 1 ? '' : 's'}` : ''}${held.length ? `, ${held.join(' and ')} still held` : ''}`);
}
for (const v of [22, 35, 50, 80]) for (const [who, whom, how, back] of [[VT.SuperGt, VT.TallHatch, 'side', 1.2], [VT.SuperGt, VT.TallHatch, 'rear quarter', 1.2], [VT.Sedan, VT.Sedan, 'tail', 1.2], [VT.Sedan, VT.Suv, 'half', 1.2], [VT.Hatch, VT.Pickup, 'nose', 1.2], [VT.SuperGt, VT.TallHatch, 'tail', 0], [VT.Sedan, null, 'wall', 1], [VT.SuperGt, null, 'post', 1]] as const) await play({ name: `${NAME[who]} into ${whom === null ? `a ${how}` : `${NAME[whom]}, ${how}`}, ${v} km/h${back ? '' : ', stays'}`, who, whom, v: v / 3.6, how, back });

// ---- on foot
const reliefs = new Map<number, Relief>(), relief = (t: number): Relief => { let r = reliefs.get(t); if (!r) { const v = buildVehicle(VEHICLE_IDS[t]!); reliefs.set(t, (r = reliefOf(packGeo(v.lods[1] ?? v.lods[0]!), v.width / 2, v.length / 2))); } return r; };
/** Two cars stand pressed into each other, nose to tail, their broken bumpers between them, and the visitor beside them. The one in front drives `far` metres; if that is far away, the other one follows, pushes along what lies there, and stops. `gone`: the worker cannot be reached any more by then, and is asked once for each of them, not in every frame. */
async function watch(who: number, whom: number, far: number, gone = false): Promise<void> {
  const name = `on foot: ${NAME[who]} behind ${NAME[whom]}, which ${far > 9 ? 'drives off' : `rolls ${far} m`}${gone ? ', no worker' : ''}`, cam = { x: X - 2.6, y: 1.7, z: Z - 1.2, yaw: 0, walking: true, driving: false }, e = env(12, {}), sim: Any = new CitySim(S.streets, { seed: 11, maxVehicles: 30, maxPeds: 1, solid: S.solid, made: { ...made } } as Any);
  sim.started = true; sim.step = (dt: number) => { sim.own.update(dt); }; sim.parked.update = () => {}; sim.parked.n = 0; sim.lastX = X; sim.lastZ = Z; let now = 0, asked = 0; const { knocked, damage, D, later, worker } = shop(sim, () => now);
  const put = (t: number, z: number): Own => { const o = sim.own.add(t, X, Y, z, 0, 0.6) as Own; o.driven = o.mine = false; o.flags = VFLAG.Empty; return o; }, back = put(who, Z), front = put(whom, Z - (back.hl + DIMS[whom]!.length / 2)), cars = [back, front] as const; sim.update(1e-3, cam, e);
  for (const [o, nz] of [[back, 1], [front, -1]] as const) damage.hit({ id: o.id, type: o.type, x: o.x, z: o.z, yaw: 0, px: X, pz: o.z - nz * o.hl, nx: 0, nz, lo: -0.8, hi: 0.8, e: 90, v: 11, y: 0.55, h: 0.28 });
  const go = [0, 0], seen = new Map<Any, { t: number; x: number; y: number; z: number; part: string; leap: number; late: number; deep: number; long: number; longest: number }>(), fly = D.fly.bind(D), parts: string[] = []; let held = 0; D.fly = (c: Any, p: Any, ...r: unknown[]) => { const was = [...D.loose]; fly(c, p, ...r); (D.loose as Any[]).forEach((l, i) => { if (l && l !== was[i]) parts[i] = p.part; }); };
  for (; now < 16; now += DT) {
    if (now < 1) front.z = back.z - back.hl - front.hl + (back.short?.[0] ?? 0) + (front.short?.[1] ?? 0); else if (!held) { held = [...D.cases.values()].flatMap((c: Any) => Object.keys(c.wreck.held ?? {})).length; if (held !== 2) fail(`${name}: ${held} bumpers are held instead of 2`); worker.gone = gone; asked = worker.asked; }
    for (const [i, o] of cars.entries()) { const t = now - (i ? 1.2 : 8), v = t < 0 || go[i]! >= (i ? far : far > 9 ? 3 : 0) ? 0 : Math.min(3.4, t * 1.2 + 0.02); go[i]! += v * DT; o.z -= v * DT; o.speed = v; o.vz = -v; }
    sim.setPlayer(cam.x, cam.z); sim.update(DT, cam, e); const v = sim.vehicles, M = C.movers; M.length = 0; for (let i = 0; i < v.count; i++) if (Math.hypot(v.x[i] - cam.x, v.z[i] - cam.z) < 18) M.push({ shape: relief(v.type[i]), id: v.id[i], x: v.x[i], y: v.y[i], z: v.z[i], yaw: v.yaw[i], c: Math.cos(v.yaw[i]), s: Math.sin(v.yaw[i]), size: 1 }); /* as in src/app/world.ts */ knocked.solid(M, cam);
    damage.update(DT, cam); knocked.update(DT, v, -1, cam, () => false); if (gone) await new Promise((r) => setTimeout(r, 0)); for (let i = 0; i < later.length; i++) if (later[i]!.t <= now) { later.splice(i--, 1)[0]!.go(); await new Promise((r) => setTimeout(r, 0)); }
    for (const [i, l] of D.loose.entries()) { if (!l) continue; const o = l.body, w = seen.get(o); if (!w) { seen.set(o, { t: now, x: o.x, y: o.y, z: o.z, part: parts[i]!, leap: 0, late: 0, deep: 0, long: 0, longest: 0 }); continue; } if (!w.part.startsWith('bumper')) continue;
      const d = Math.hypot(o.x - w.x, o.y - w.y, o.z - w.z), leap = d - Math.hypot(o.vx, o.vy, o.vz) * DT * 1.3; if (leap > 0.09 && say) console.log(`   ${(now - w.t).toFixed(2)} s: ${w.part} leaps ${(leap * 100).toFixed(0)} cm`); w.leap = Math.max(w.leap, leap); if (now > 14) w.late += d; w.x = o.x; w.y = o.y; w.z = o.z;
      const deep = now - w.t > 0.7 ? Math.max(...boxes(sim).map((g) => inside(o, g))) : 0; w.deep = Math.max(w.deep, deep); w.long = deep > 0.05 ? w.long + DT : 0; w.longest = Math.max(w.longest, w.long); }
  }
  C.movers.length = 0; const L = [...seen.values()].filter((w) => w.part.startsWith('bumper')); sum.off += L.length; if (gone ? worker.asked - asked > 2 : !L.length) fail(gone ? `${name}: asked ${worker.asked - asked} times` : `${name}: nothing comes off`); for (const w of L) { sum.leap = Math.max(sum.leap, w.leap); if (w.leap > 0.09) fail(`${name}: ${w.part} leaps ${(w.leap * 100).toFixed(0)} cm`); if (w.late > 0.1) fail(`${name}: ${w.part} does not come to rest`); if (w.longest > 0.3) fail(`${name}: ${w.part} is up to ${(w.deep * 100).toFixed(0)} cm inside a vehicle for ${w.longest.toFixed(1)} s`); } console.log(`${name.padEnd(66)}${L.map((w) => ` ${w.part} off after ${w.t.toFixed(1)} s${say ? `, ${(w.deep * 100).toFixed(0)} cm deep at most, ${w.longest.toFixed(2)} s` : ''}`).join(',') || ' nothing comes off'}`);
}
for (const [who, whom] of [[VT.Sedan, VT.Sedan], [VT.Hatch, VT.Suv], [VT.Suv, VT.TallHatch], [VT.Pickup, VT.Hatch]] as const) for (const far of [40, 1.3]) await watch(who, whom, far);
await watch(VT.Sedan, VT.Suv, 40, true);

// ---- the worker's queue: whoever still waits when it is closed is told so, and the answer of the next one is for whoever asks next
const hired: Any[] = [], heard: string[] = [], W = globalThis as Any, had = [W.Worker, W.document]; W.Worker = class { constructor() { hired.push(this); } postMessage(): void {} terminate(): void {} }; W.document ??= { baseURI: 'http://localhost/' };
const queue = new Bodyshop(), ask = (who: string): void => void queue.ask({} as Dent).then(() => heard.push(`${who} gets an answer`), () => heard.push(`${who} is told`)); ask('the first'); queue.close(); ask('the second'); hired.at(-1).onmessage({ data: { value: { lods: [], pieces: [] } } }); await new Promise((r) => setTimeout(r, 0)); queue.close(); [W.Worker, W.document] = had;
if (heard.join() !== 'the first is told,the second gets an answer') fail(`worker closed and hired again: ${heard.join(', ') || 'nobody hears anything'}`);
console.log(`\n${sum.off} bumpers came off, ${sum.hang} hang; at most ${(sum.own * 100).toFixed(0)} cm inside their own vehicle, ${(sum.other * 100).toFixed(0)} cm inside another one, leaps of ${(sum.leap * 100).toFixed(0)} cm`); console.log(wrong.length ? `${wrong.length} wrong` : 'nothing wrong'); process.exit(wrong.length ? 1 : 0);
