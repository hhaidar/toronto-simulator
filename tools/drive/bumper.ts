/**
 * Does what comes off a vehicle keep out of it, and out of the others? Without pictures: bun tools/drive/bumper.ts
 * Somebody drives into a standing car from every side, into a wall and against a post, brakes, and backs off after a while. The driving, the damage and the loose parts are those of the game (src/drive, src/app/damage.ts,
 * src/world/knocked.ts); the worker answers a few steps late, as it does there. In every step it looks where the corners of the loose bumpers are: never inside another vehicle, not inside their own one
 * once they had time to get away from it, no leaps, and none may come off while there is no room for it.
 */
import { Skyway } from '../../src/app/skyway.ts';
import { Damage } from '../../src/app/damage.ts';
import type { PartDef } from '../../src/core/geo.ts';
import { type Base, baseOf } from '../../src/damage/parts.ts';
import { shape } from '../../src/damage/shape.ts';
import { free as letGo, lampsOf, strike } from '../../src/damage/strike.ts';
import type { Part } from '../../src/damage/blow.ts';
import { Driving } from '../../src/drive/driving.ts';
import type { Car } from '../../src/drive/motion.ts';
import { VEHICLE_IDS } from '../../src/models/vehicles/index.ts';
import type { PatiosFile } from '../../src/shared/patios-types.ts';
import { layFronts } from '../../src/sim/fronts.ts';
import { CitySim, DIMS, VFLAG, VT } from '../../src/sim/index.ts';
import { looksOf, type Own } from '../../src/sim/own.ts';
import { layPaths, layRoads } from '../../src/sim/prebuilt.ts';
import { Knocked } from '../../src/world/knocked.ts';
import { packed } from '../../src/world/pack.ts';
import type { Dent, Dented } from '../../src/workers/build.ts';
import { baked } from '../lib/where.ts';
import { street } from '../sim/street.ts';
import { env } from '../sim/town.ts';
import { cropped } from './witness.ts';

/* eslint-disable @typescript-eslint/no-explicit-any */
type Any = any;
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

async function play(q: Scene): Promise<void> {
  const cam = { x: X, y: 1.7, z: Z, yaw: 0, walking: false, driving: true }, e = env(12, {}), sim: Any = new CitySim(S.streets, { seed: 11, maxVehicles: 30, maxPeds: 1, solid: S.solid, made: { ...made } } as Any), hands = { right: 0, ahead: 0.51, hand: false, horn: false, out: false, view: false, soft: false }; const man = { mode: 'drive', x: X, z: Z, feet: 0, yaw: 0, pitch: 0, frozen: false, aboard: -1, wheel: () => ({ ...hands }), ride() {}, board() {}, setMode() {}, teleport() {} };
  sim.started = true; sim.step = (dt: number) => { sim.own.update(dt); sim.takeover.update(dt); }; sim.parked.update = () => {}; sim.parked.n = 0; sim.lastX = X; sim.lastZ = Z;
  const obj = stage(), knocked = new Knocked(obj, C), damage = new Damage(obj, C), D: Any = damage, models = VEHICLE_IDS.map((id, k) => ({ model: k, v: { id, length: DIMS[k]?.length ?? 5, headlights: [], taillights: [] } })), later: { t: number; go(): void }[] = []; let now = 0;
  D.shop = { ask: (d: Dent) => new Promise<Dented>((ok) => { const v = dented(d); later.push({ t: now + (d.fine ? 0.17 : 0.045), go: () => ok(v) }); }), close() {} }; damage.begin({ kindOf: (t: number) => t, spare: () => 0, recast(_: number, __: number, ___: unknown, ____: readonly PartDef[]) {}, broken: new Map(), palettes: models.map(() => new Array(64).fill(0xffffff)) } as Any, models as Any, knocked, sim);
  // the two of them, or a wall that is only there for this
  const a = DIMS[q.who]!, b = q.whom === null ? null : DIMS[q.whom]!, gap = 0.4 + q.v * 0.05, yaw = 0, block = { x: X, z: Z }; let y = Z + gap + a.length / 2, x = X, other: Own | null = null; const move = C.move.bind(C);
  if (b) { const turn = q.how === 'side' || q.how === 'rear quarter' ? Math.PI / 2 : q.how === 'nose' ? Math.PI : 0, deep = turn === Math.PI / 2 ? b.width / 2 : b.length / 2; x = X + (q.how === 'rear quarter' ? b.length / 2 - 0.7 : q.how === 'half' ? 0.95 : 0); y += deep; other = sim.own.add(q.whom!, X, Y, Z, turn, 0.6) as Own; other.driven = other.mine = false; other.flags = VFLAG.Empty; }
  else (C as Any).move = (px: number, pz: number, dx: number, dz: number, r: number, over: number, feet: number): [number, number] => { const [mx, mz] = move(px, pz, dx, dz, r, over, feet); if (q.how === 'wall') return mz < block.z + r && mz > block.z - 1.5 ? [mx, block.z + r] : [mx, mz]; const ux = mx - block.x - 0.3, uz = mz - block.z, l = Math.hypot(ux, uz); return l < r + 0.12 && l > 1e-6 ? [block.x + 0.3 + (ux / l) * (r + 0.12), block.z + (uz / l) * (r + 0.12)] : [mx, mz]; };
  const drive: Any = new Driving({ collider: C, docked: [], interior: null, sim, cut: () => {}, damage, loose: knocked } as Any, man as Any), me = sim.own.add(q.who, x, Y, y, yaw, 0.4) as Own; drive.enter({ name: 'x', bike: false, type: q.who, take: () => me }); drive.left = drive.door = 0; me.flags = 0; sim.update(1e-3, cam, e); const m = drive.motion as Car; m.u = q.v; m.gear = 2; drive.write(me, m, e);
  const seen = new Map<object, { t: number; x: number; y: number; z: number; own: number; others: number; whose: number; part: string }>(); let hit = -1, said = ''; const fly = D.fly.bind(D); let fresh = { like: 0, part: '' }; D.fly = (c: Any, p: Any, ...r: unknown[]) => { fresh = { like: c.like, part: p.part }; fly(c, p, ...r); };
  const boxes = (): { like: number; x: number; z: number; y: number; yaw: number; hl: number; hw: number }[] => (sim.own.list as Own[]).map((o) => ({ like: looksOf(o.id), y: o.y, ...cropped({ x: o.x, z: o.z, yaw: o.yaw, hl: o.hl, hw: o.hw }, o.short) }));
  for (; now < 6; now += DT) {
    if (hit < 0 && [...D.cases.values()].length) hit = now; hands.ahead = hit < 0 ? 0.51 : now < hit + (q.back || 99) ? (m.u > 0.3 ? -1 : 0) : now < hit + q.back + 1.6 ? -0.6 : 0; hands.hand = hit >= 0 && now < hit + (q.back || 99) && m.u <= 0.3;
    drive.update(DT, e); sim.setPlayer(1e6, 1e6); sim.update(DT, cam, e); drive.knocks.length = 0; for (let i = 0; i < later.length; i++) if (later[i]!.t <= now) { later.splice(i--, 1)[0]!.go(); await new Promise((r) => setTimeout(r, 0)); }
    const id = (sim.own.list as Own[]).find((o) => o.driven)?.id ?? -1; knocked.update(DT, sim.vehicles, id, cam, () => false); damage.update(DT, cam);
    for (const l of D.loose) { if (!l) continue; const o = l.body, w = seen.get(o); if (!w) { seen.set(o, { t: now, x: o.x, y: o.y, z: o.z, own: 0, others: 0, whose: fresh.like, part: fresh.part }); if (fresh.part.startsWith('bumper')) said += ` ${fresh.part} off ${(now - hit).toFixed(2)} s after the blow`; continue; } if (!w.part.startsWith('bumper')) continue;
      const leap = Math.hypot(o.x - w.x, o.y - w.y, o.z - w.z) - Math.hypot(o.vx, o.vy, o.vz) * DT * 1.3; sum.leap = Math.max(sum.leap, leap); if (leap > 0.09) fail(`${q.name}: ${w.part} leaps ${(leap * 100).toFixed(0)} cm after ${(now - w.t).toFixed(2)} s`); w.x = o.x; w.y = o.y; w.z = o.z;
      for (const g of boxes()) { const s = Math.sin(g.yaw), c = Math.cos(g.yaw); let deep = 0; for (let i = 0; i < o.ends.length; i += 3) { const M = o.M, p = o.ends, px = o.x + M[0]! * p[i]! + M[1]! * p[i + 1]! + M[2]! * p[i + 2]! - g.x, py = o.y + M[3]! * p[i]! + M[4]! * p[i + 1]! + M[5]! * p[i + 2]! - g.y, pz = o.z + M[6]! * p[i]! + M[7]! * p[i + 1]! + M[8]! * p[i + 2]! - g.z, f = Math.abs(s * px + c * pz), r = Math.abs(c * px - s * pz); if (py < 0.2 || py > 1.1) continue; deep = Math.max(deep, Math.min(g.hl - f, g.hw - r)); }
        if (g.like === w.whose) { if (now - w.t > 0.7) { w.own = Math.max(w.own, deep); if (say && deep > 0.05) console.log(`   ${(now - w.t).toFixed(2)} s: ${(deep * 100).toFixed(0)} cm in its own`); } } else { w.others = Math.max(w.others, deep); if (say && deep > 0.05) console.log(`   ${(now - w.t).toFixed(2)} s: ${(deep * 100).toFixed(0)} cm in the other one`); } } }
  }
  (C as Any).move = move; const L = [...seen.values()].filter((w) => w.part.startsWith('bumper')), hangs = [...D.cases.values()].flatMap((c: Any) => ['bumperF', 'bumperR'].filter((k) => c.wreck.parts[k] === 1 || c.wreck.parts[k] === 2)), held = [...D.cases.values()].flatMap((c: Any) => Object.keys(c.wreck.held ?? {})); sum.off += L.length; sum.hang += hangs.length;
  for (const w of L) { sum.own = Math.max(sum.own, w.own); sum.other = Math.max(sum.other, w.others); if (w.own > 0.05) fail(`${q.name}: ${w.part} is ${(w.own * 100).toFixed(0)} cm inside its own vehicle`); if (w.others > 0.05) fail(`${q.name}: ${w.part} is ${(w.others * 100).toFixed(0)} cm inside the other one`); } if (hit < 0) fail(`${q.name}: nothing was hit`); if (q.back && held.length) fail(`${q.name}: ${held.join(', ')} still held, though there is room`);
  console.log(`${q.name.padEnd(44)}${said || ' nothing comes off'}${hangs.length ? `, ${hangs.join(' and ')} hang${hangs.length > 1 ? '' : 's'}` : ''}${held.length ? `, ${held.join(' and ')} still held` : ''}`);
}
for (const v of [22, 35, 50, 80]) for (const [who, whom, how, back] of [[VT.SuperGt, VT.TallHatch, 'side', 1.2], [VT.SuperGt, VT.TallHatch, 'rear quarter', 1.2], [VT.Sedan, VT.Sedan, 'tail', 1.2], [VT.Sedan, VT.Suv, 'half', 1.2], [VT.Hatch, VT.Pickup, 'nose', 1.2], [VT.SuperGt, VT.TallHatch, 'tail', 0], [VT.Sedan, null, 'wall', 1], [VT.SuperGt, null, 'post', 1]] as const) await play({ name: `${NAME[who]} into ${whom === null ? `a ${how}` : `${NAME[whom]}, ${how}`}, ${v} km/h${back ? '' : ', stays'}`, who, whom, v: v / 3.6, how, back });
console.log(`\n${sum.off} bumpers came off, ${sum.hang} hang; at most ${(sum.own * 100).toFixed(0)} cm inside their own vehicle, ${(sum.other * 100).toFixed(0)} cm inside another one, leaps of ${(sum.leap * 100).toFixed(0)} cm`); console.log(wrong.length ? `${wrong.length} wrong` : 'nothing wrong'); process.exit(wrong.length ? 1 : 0);
