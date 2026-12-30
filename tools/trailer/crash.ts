/**
 * Two cars meet, reckoned with the city's own driving (src/drive) and its own damage (src/damage) before anything is filmed: where both of them are at every moment, and what has become of their bodies by then.
 * In the game a blow is over within one step, and nobody sees that. In slow motion it takes the tenth of a second that it really takes: from the moment they touch both of them lose or gain speed evenly, and
 * give way to each other, so that the pressed faces lie on one another, neither in each other nor apart. SHEET has to be set before this is loaded.
 */
import { Skyway } from '../../src/app/skyway.ts';
import { type Blow as Dent, type Part, type State, type Wreck, whole } from '../../src/damage/blow.ts';
import { type Base, baseOf, halfAt, noseAt, tailAt } from '../../src/damage/parts.ts';
import { shape } from '../../src/damage/shape.ts';
import { type Crash, type Hit, type Snap, strike } from '../../src/damage/strike.ts';
import { Driving } from '../../src/drive/driving.ts';
import type { Car } from '../../src/drive/motion.ts';
import { heft } from '../../src/drive/shove.ts';
import type { ModelId } from '../../src/models/vehicles/index.ts';
import type { PatiosFile } from '../../src/shared/patios-types.ts';
import { layFronts } from '../../src/sim/fronts.ts';
import { CitySim, VFLAG } from '../../src/sim/index.ts';
import type { Own } from '../../src/sim/own.ts';
import { layPaths, layRoads } from '../../src/sim/prebuilt.ts';
import { baked } from '../lib/where.ts';
import { street } from '../sim/street.ts';
import { env } from '../sim/town.ts';

/** A kind of vehicle and its model. */ export type Kind = readonly [type: number, model: ModelId];
export interface Clash {
  /** Who comes, and the empty one. */ cars: readonly [Kind, Kind];
  /** Where the empty one stands, */ x: number; z: number; yaw: number; /** which way the other comes, */ from: number; /** from how far, */ away: number; /** how far to the right of straight on, */ off: number; /** and how fast, km/h. */ kmh: number;
  /** Metres that the nose of the one and the side of the other are pressed in at last. */ deep: readonly [number, number];
}
export interface Pose { x: number; y: number; z: number; yaw: number; speed: number; steer: number; pitch: number; roll: number; rock: number; vx: number; vz: number }
/** What has become of a vehicle by now, what breaks at this moment, and what falls off it. */
export interface Crumple { wreck: Wreck; snaps: Snap[]; free: Part[] }
export interface Blow { /** Seconds since the beginning. */ t: number; /** 0 = whoever comes, 1 = the empty one. */ who: 0 | 1; q: Crumple }
export interface Clashing { /** Seconds until they touch. */ hit: number; blows: Blow[]; /** Both at a moment. */ at(t: number): [Pose, Pose] }
/** Steps a second of the driving, and of the bodies: enough for no jump between two pictures of slow motion. */ const FINE = 480, FOLDS = 4000; /** Metres of room before the nose from which on a bumper that has broken loose falls off. */ const GAP = 0.6;
/** Half the width of the dent in the side, as wide as the nose is once it is flat. */ const WIDE = 0.95;

/** A blow whose place lies where the outline reaches farthest towards the other one: so nothing is pressed in before it is touched. */
function placed(b: Base, d: Dent): Dent {
  const p = b.plan, H = p.hull, l: [number, number][] = []; if (Math.abs(d.nz) > 0.7) for (let x = -H.hw + 0.04; x <= H.hw - 0.04; x += 0.02) l.push([x, d.nz > 0 ? noseAt(p, x) : tailAt(p, x)]); else for (let z = -H.hl + 0.1; z <= H.hl - 0.1; z += 0.02) l.push([-Math.sign(d.nx) * halfAt(p, z), z]);
  let s = Infinity; for (const [x, z] of l) if (Math.abs(-(x - d.x) * d.nz + (z - d.z) * d.nx) <= d.w) s = Math.min(s, (x - d.x) * d.nx + (z - d.z) * d.nz); return { ...d, x: d.x + d.nx * s, z: d.z + d.nz * s };
}
/** What a body is like when a blow has got so and so deep: the damage of the game, asked for ever harder blows, and what breaks from which depth on. */
function folding(b: Base, hit: Hit, last: Dent): (from: number, to: number) => Crumple {
  const has: { d: number; part: Part; state: State }[] = [], snaps: { d: number; q: Snap }[] = [], seen = new Map<string, State>(), said = new Set<string>(); let star = 0.3, was = 0;
  for (let k = 1; k <= 240; k++) { const w = whole(), l = strike(b, w, [{ ...hit, e: hit.e * 4 * (k / 240) ** 2 }]), d = w.blows[0]?.d ?? 0; if (!d) continue; for (const [part, state] of Object.entries(w.parts) as [Part, State][]) if (!part.startsWith('mirror') && (seen.get(part) ?? 0) < state) { seen.set(part, state); has.push({ d: (d + was) / 2, part, state }); } for (const q of l) { const key = `${q.part} ${q.kind} ${q.x.toFixed(1)} ${q.z.toFixed(1)}`; if (q.part !== 'panel' && !q.part.startsWith('mirror') && !said.has(key)) { said.add(key); snaps.push({ d: (d + was) / 2, q }); } } if (w.parts.screen) star = w.star; was = d; }
  const grit = 0.12; /* (flakes of paint every so many metres) */ return (from, to) => {
    const w: Wreck = { blows: to > 0 ? [{ ...last, d: to }] : [], parts: {}, star }; for (const q of has) if (q.d <= to) w.parts[q.part] = q.state; for (const k of ['bumperF', 'bumperR'] as const) if (w.parts[k]) (w.held ??= {})[k] = 0;
    const l = snaps.filter((q) => q.d > from && q.d <= to).map((q) => q.q); if (Math.floor(to / grit) > Math.floor(from / grit)) l.push({ part: 'panel', kind: 'crunch', hard: 0.7, x: last.x, y: hit.y, z: last.z, gone: false }); return { wreck: w, snaps: l, free: [] };
  };
}

/** The skin of a body, looked at along the way (nx, nz) on a grid across it: how far it reaches in every cell, from the place (x, z) of the model on. */
const CELL = 0.03, ROWS = 48, COLS = 112;
function skin(b: Base, w: Wreck, x: number, z: number, nx: number, nz: number, far: 1 | -1): Float32Array {
  const g = shape(b, w, []).lods[0]!, P = g.pos, I = g.idx, out = new Float32Array(ROWS * COLS).fill(-9), q = [0, 1, 2].map(() => [0, 0, 0]) as [number, number, number][];
  for (let t = 0; t < I.length; t += 3) {
    let near = false; for (let k = 0; k < 3; k++) { const v = I[t + k]! * 3, dx = P[v]! - x, dz = P[v + 2]! - z, o = q[k]!; o[0] = far * (dx * nx + dz * nz); o[1] = dz * nx - dx * nz; o[2] = P[v + 1]!; if (o[0] > -1 && Math.abs(o[1]) < 1.7) near = true; } if (!near) continue;
    const [a, u, v] = q as [[number, number, number], [number, number, number], [number, number, number]], long = (i: typeof a, j: typeof a): number => Math.hypot(i[0] - j[0], i[1] - j[1], i[2] - j[2]), n = Math.min(120, Math.ceil(Math.max(long(a, u), long(u, v), long(v, a)) / (CELL * 0.6)) || 1);
    for (let i = 0; i <= n; i++) for (let j = 0; j <= n - i; j++) { const e = i / n, f = j / n, h = 1 - e - f, r = Math.floor((a[2] * h + u[2] * e + v[2] * f) / CELL), k = Math.floor((a[1] * h + u[1] * e + v[1] * f) / CELL) + COLS / 2; if (r < 0 || r >= ROWS || k < 0 || k >= COLS) continue; const s = a[0] * h + u[0] * e + v[0] * f; if (s > out[r * COLS + k]!) out[r * COLS + k] = s; }
  }
  return out;
}

export async function clash(c: Clash, long = 3): Promise<Clashing & { /** Seconds until nothing is pressed in any further. */ over: number; /** How far the outlines are in each other when skin meets skin, from untouched to the full depth. */ table: number[] }> {
  const S = await street(), C = S.col; C.holds = S.holds; C.sky = new Skyway(S.streets); const patios = (await Bun.file(baked('patios.json')).json()) as PatiosFile, e = env(12, {}), raw: { t: number; who: number; q: Crash }[] = []; let T = 0;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const sim: any = new CitySim(S.streets, { seed: 11, maxVehicles: 30, maxPeds: 1, solid: S.solid, made: layPaths(S.streets, layRoads(S.streets), 7, S.solid, layFronts(S.buildings), patios, []) } as any), hands = { right: 0, ahead: 1, hand: false, horn: false, out: false, view: false, soft: false }, cam = { x: c.x, y: 1.7, z: c.z, yaw: 0 };
  const man = { mode: 'drive', x: c.x, z: c.z, feet: 0, yaw: 0, pitch: 0, frozen: false, aboard: -1, wheel: () => ({ ...hands }), ride() {}, board() {}, setMode() {}, teleport() {} }, hit = (q: Crash): void => { raw.push({ t: T, who: q.id === one.id ? 0 : 1, q: { ...q } }); };
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const drive: any = new Driving({ collider: C, docked: [], interior: null, sim, cut: () => {}, damage: { hit, harm() {}, hurt: () => null } } as any, man as any);
  /* nobody else is there */ sim.started = true; sim.step = (dt: number) => { sim.own.update(dt); sim.takeover.update(dt); }; sim.parked.update = () => {}; sim.parked.n = 0; sim.lastX = c.x; sim.lastZ = c.z;
  const [[COMES], [STANDS]] = c.cars, s = Math.sin(c.from), k = Math.cos(c.from), X = c.x + s * c.away + k * c.off, Z = c.z + k * c.away - s * c.off, one = sim.own.add(COMES, X, C.level(X, Z, 0), Z, c.from, 0.4) as Own; drive.enter({ name: 'x', bike: false, type: COMES, take: () => one }); drive.left = drive.door = 0; one.flags = 0; sim.update(1e-3, cam, e);
  const m = drive.motion as Car; m.u = c.kmh / 3.6; m.gear = Math.min(3, m.spec.gears.length); drive.write(one, m, e); const two = sim.own.add(STANDS, c.x, C.level(c.x, c.z, 0), c.z, c.yaw, 0.6) as Own; two.driven = two.mine = false; two.flags = VFLAG.Empty; sim.update(1e-4, cam, e);
  /* here it weighs what it weighs; a visitor's car pushes as if it were heavier */ const M = m as unknown as { mass: number }, mass = m.mass; M.mass = mass / heft(0);
  const pose = (o: Own): Pose => ({ x: o.x, y: o.y, z: o.z, yaw: o.yaw, speed: o.speed, steer: o.steer, pitch: o.pitch, roll: o.roll, rock: o.rock, vx: o.vx, vz: o.vz }), all: [Pose, Pose][] = [[pose(one), pose(two)]];
  for (let i = 1; i <= long * FINE; i++) { T = i / FINE; drive.update(1 / FINE, e); sim.setPlayer(1e6, 1e6); sim.update(1 / FINE, cam, e); drive.knocks.length = 0; all.push([pose(one), pose(two)]); if (raw.length && T > raw[0]!.t + 0.06) M.mass = mass; if (raw.length) { hands.ahead = m.u > 0.3 ? -1 : 0; hands.hand = m.u <= 0.3; } }
  if (!raw.length) throw new Error('they miss each other'); const far = Math.max(...all.map(([a, b]) => Math.abs(a.x - c.x) + Math.abs(b.x - c.x))); if (!Number.isFinite(far)) throw new Error('a car is nowhere');
  const turn = (a: number, b: number): number => b - a - Math.round((b - a) / (2 * Math.PI)) * 2 * Math.PI, between = (p: Pose, q: Pose, f: number): Pose => ({ ...(Object.fromEntries(Object.keys(p).map((n) => { const a = p[n as keyof Pose], b = q[n as keyof Pose]; return [n, a + (n === 'yaw' ? turn(a, b) : b - a) * f]; })) as unknown as Pose) });
  const driven = (t: number, who: 0 | 1): Pose => { const u = Math.max(0, Math.min(all.length - 1.001, t * FINE)), i = Math.floor(u); return between(all[i]![who], all[i + 1]![who], u - i); }, spin = (t: number, who: 0 | 1): number => turn(driven(t - 1 / FINE, who).yaw, driven(t, who).yaw) * FINE;

  // ---- the blow of the game lies between t0 and t1. In its place: as fast as before until their bodies touch, then evenly to the speeds after it
  const t0 = raw[0]!.t - 1 / FINE, blow = raw.filter((q) => q.t < raw[0]!.t + 0.07), t1 = blow.at(-1)!.t + 1 / FINE, A = ([0, 1] as const).map((w) => ({ p: driven(t0, w), q: driven(t1, w), w0: spin(t0, w), w1: spin(t1 + 1 / FINE, w) }));
  let touch = t0, takes = 0.1; const at = (t: number): [Pose, Pose] => ([0, 1] as const).map((who) => {
    if (t <= t0) return driven(t, who); const { p, q, w0, w1 } = A[who]!, a = Math.min(t, touch) - t0, h = Math.max(0, Math.min(t - touch, takes)), u = takes ? h / takes : 0, go = (v0: number, v1: number): number => v0 * (a + h) + ((v1 - v0) * h * u) / 2, x = p.x + go(p.vx, q.vx), z = p.z + go(p.vz, q.vz), yaw = p.yaw + go(w0, w1); if (t < touch + takes) return { ...between(p, q, u), x, z, yaw };
    const n = driven(t1 + (t - touch - takes), who); return { ...n, x: n.x + x - q.x, z: n.z + z - q.z, yaw: n.yaw + turn(q.yaw, yaw) };
  }) as [Pose, Pose];

  // ---- where they press on each other: across the side of the one that stands there, as wide as the nose of the other
  const B = c.cars.map(([, id]) => baseOf(id, false)) as [Base, Base], [a, b] = at(t0), side = Math.sign(Math.cos(b.yaw) * (a.x - b.x) - Math.sin(b.yaw) * (a.z - b.z)) || 1, Nx = -side * Math.cos(b.yaw), Nz = side * Math.sin(b.yaw), into = (q: Pose, nx: number, nz: number): [number, number] => [Math.cos(q.yaw) * nx - Math.sin(q.yaw) * nz, Math.sin(q.yaw) * nx + Math.cos(q.yaw) * nz];
  const inModel = (q: Pose, x: number, z: number): [number, number] => into(q, x - q.x, z - q.z), nose = [a.x - Math.sin(a.yaw) * B[0].plan.hull.hl, a.z - Math.cos(a.yaw) * B[0].plan.hull.hl] as const, [n0x, n0z] = into(a, -Nx, -Nz), [n1x, n1z] = into(b, Nx, Nz), [mx, mz] = inModel(a, ...nose), way = (((side * B[1].plan.hull.hw - inModel(b, ...nose)[0]) * 1) / (inModel(b, a.x + a.vx, a.z + a.vz)[0] - inModel(b, a.x, a.z)[0] || 1)), [, bz] = inModel(b, nose[0] + a.vx * way, nose[1] + a.vz * way);
  const seed = 0.4, hits: [Hit, Hit] = [{ x: mx, z: mz, nx: n0x, nz: n0z, e: 60, v: Math.hypot(a.vx, a.vz), w: B[0].plan.hull.hw * 0.86, y: 0.72, h: 0.45, stiff: 1, seed }, { x: side * B[1].plan.hull.hw, z: bz, nx: n1x, nz: n1z, e: 60, v: Math.hypot(a.vx, a.vz), w: WIDE, y: 0.5, h: 0.26, stiff: 1, seed }];
  const last = hits.map((h, i) => placed(B[i]!, { x: h.x, z: h.z, nx: h.nx, nz: h.nz, d: c.deep[i]!, w: h.w, y: h.y, h: h.h, seed })) as [Dent, Dent], bodies = hits.map((h, i) => folding(B[i]!, h, last[i]!));
  // how far their outlines can be in each other until skin meets skin, for every share of the whole depth
  const PARTS = 16, table: number[] = [], here = at(t0), dirs = hits.map((_, i) => into(here[i as 0 | 1], Nx, Nz)); for (let k = 0; k <= PARTS; k++) { const [f, g] = [0, 1].map((i) => skin(B[i]!, bodies[i]!(0, (c.deep[i]! * k) / PARTS).wreck, last[i]!.x, last[i]!.z, ...dirs[i]!, i ? -1 : 1)) as [Float32Array, Float32Array]; let m = 9; for (let i = 0; i < f.length; i++) if (f[i]! > -9 && g[i]! > -9) m = Math.min(m, -g[i]! - f[i]!); table.push(Math.max(table.at(-1) ?? -9, m - 0.004)); }
  const all_ = table[PARTS]!, share = (l: number): number => { if (l <= table[0]!) return 0; for (let k = 1; k <= PARTS; k++) if (l < table[k]!) return (k - 1 + (l - table[k - 1]!) / (table[k]! - table[k - 1]! || 1)) / PARTS; return 1; };
  /** Metres that the two whole outlines are in each other. */ const lap = (t: number): number => { const [p, q] = at(t), w = (o: Pose, d: Dent): [number, number] => [o.x + Math.cos(o.yaw) * d.x + Math.sin(o.yaw) * d.z, o.z - Math.sin(o.yaw) * d.x + Math.cos(o.yaw) * d.z], [px, pz] = w(p, last[0]), [qx, qz] = w(q, last[1]); return (px - qx) * Nx + (pz - qz) * Nz; };
  takes = 0; touch = t0 + 1; for (let t = t0; t < t0 + 0.2; t += 1 / FOLDS) if (lap(t) >= table[0]!) { touch = t; break; } if (touch > t0 + 0.5) throw new Error('their bodies do not touch'); const most = (): [number, number] => { let d = 0, when = touch; for (let t = touch; t < touch + takes + 0.02; t += 1 / FOLDS) { const l = lap(t); if (l > d) { d = l; when = t; } } return [d, when]; };
  let lo = 0.01, hi = 0.4; for (let i = 0; i < 24; i++) { takes = (lo + hi) / 2; if (most()[0] > all_) hi = takes; else lo = takes; } const [, over] = most(), blows: Blow[] = [], was = [0, 0]; let deepest = 0;
  for (let t = touch; t <= over + 1 / FOLDS; t += 1 / FOLDS) { deepest = Math.max(deepest, share(lap(t))); for (const who of [0, 1] as const) { const d = c.deep[who] * deepest; if (d <= was[who]!) continue; blows.push({ t, who, q: bodies[who]!(was[who]!, d) }); was[who] = d; } }
  // what hangs loose falls off as soon as nothing is in front of it: neither the side that was hit nor the tail that swings by
  const clear = (t: number): boolean => { const [p, q] = at(t), A = B[0].plan.hull, D = B[1].plan.hull; for (let i = -4; i <= 4; i++) for (let d = 0; d <= GAP; d += 0.1) { const x = i * 0.24, z = -(A.hl - c.deep[0] + d), [mx, mz] = inModel(q, p.x + Math.cos(p.yaw) * x + Math.sin(p.yaw) * z, p.z - Math.sin(p.yaw) * x + Math.cos(p.yaw) * z); if (Math.abs(mx) < D.hw && Math.abs(mz) < D.hl) return false; } return true; };
  const w = blows.filter((q) => q.who === 0).at(-1)?.q.wreck, off = Object.keys(w?.held ?? {}) as Part[]; if (off.length) { let t = over; while (t < all.length / FINE && !clear(t)) t += 1 / FINE; blows.push({ t, who: 0, q: { wreck: w!, snaps: [], free: off } }); } blows.sort((p, q) => p.t - q.t);
  return { hit: touch, blows, at, over, table };
}
