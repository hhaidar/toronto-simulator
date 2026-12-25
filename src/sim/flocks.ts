/**
 * Pigeons, gulls on the ground and sparrows. They peck and wander about their home (wildlife.ts says where that is and how many there are) and mind who comes near (nerves.ts): heads go up,
 * they step aside, and when it gets too much one takes off and the rest go after it in a wave, fly a bow together (wings.ts), come down somewhere else and
 * return when it is quiet again. A few bold ones stay longer and go after the others late. Sparrows are gone sooner and not as far, gulls take their time. Nothing here allocates once it is set up.
 */
import { PIGEON_COATS } from '../models/animals/count.ts';
import { PARASOLS } from '../models/landmarks/square-seats.ts';
import { CURB_H, WORLD } from '../shared/geo-ref.ts';
import { landAt } from '../shared/land.ts';
import { BEAST, DOES, WILD_MAX, type WildState } from './beasts.ts';
import type { Ctx } from './ctx.ts';
import { FEELS, Nerves } from './nerves.ts';
import type { PedState, VehicleState } from './types.ts';
import { Buckets, Mask, Rand, TAU, clamp, hypot, wrap, yawOf } from './util.ts';
import { Flights, type Air, type Course, type Style } from './wings.ts';

/** What wildlife.ts lends: its animals, whose home is where, and the ground. */
export interface Homes {
  readonly state: WildState; /** home of each animal */ readonly home: Int32Array; /** by home: kind, place, radius, where the flock is now, whether it is awake */ readonly hk: Uint8Array; readonly hx: Float32Array; readonly hz: Float32Array; readonly hr: Float32Array; readonly cx: Float32Array; readonly cz: Float32Array; readonly awake: Uint8Array; /** 1 on the water, 2 in the air */ readonly hw: Uint8Array; /** how many live there */ readonly hn: Uint8Array;
  /** Street lamps as in StreetsFile. */ readonly lamps: readonly (readonly number[])[];
  /** Pavement, square or lawn with nothing on it? */ free(x: number, z: number): boolean;
}
const MODE = { Idle: 0, Go: 1, Aside: 2, Off: 3, Fly: 4, Perch: 5 } as const, D = DOES, G = CURB_H;
/** By kind: how they fly, metres from the old place to the new one, height of the flight, how far from home at most, usual pace on foot, the pace at which they hurry (m/s), and how often they peck, wander, stand (shares, the rest is for preening). */
interface Way { wing: Style; near: number; far: number; low: number; high: number; stray: number; walk: number; hurry: number; peck: number; roam: number; stand: number; gap: number }
const WAYS: (Way | null)[] = [
  { wing: { v0: 2.6, v: 10, v1: 1.3, push: 4.5, brake: 4.2, climb: 3, sink: 0.42 }, near: 18, far: 36, low: 4.5, high: 8, stray: 62, walk: 0.34, hurry: 1.27, peck: 0.44, roam: 0.76, stand: 0.92, gap: 0.38 },
  { wing: { v0: 2.2, v: 9, v1: 1.4, push: 2.6, brake: 2.6, climb: 5.5, sink: 0.28 }, near: 20, far: 42, low: 6, high: 10, stray: 75, walk: 0.42, hurry: 1.2, peck: 0.2, roam: 0.5, stand: 0.85, gap: 0.6 }, null, null, null,
  { wing: { v0: 3, v: 9, v1: 1.2, push: 9, brake: 9, climb: 2.6, sink: 0.5 }, near: 9, far: 21, low: 1.8, high: 3, stray: 40, walk: 0.75, hurry: 0.9, peck: 0.5, roam: 0.84, stand: 0.94, gap: 0.2 },
];
/** A few metres out of somebody's way. */ const FLUTTER: Style = { v0: 2.4, v: 4.2, v1: 1.2, push: 5, brake: 4.5, climb: 1.2, sink: 0.5 };
/** How far they keep from walls, kerbs and water (m): the maps are made of squares of half a metre, a slanted wall may lie a good third of a metre into a free one. */ const ROOM = 0.38;
/** Seats on the head of a cobra lamp (models/props/street.ts): metres from the pole along the arm, height above its foot. They sit across it, side by side. */ const SEATS = [[2.49, 8.93], [2.67, 8.939], [2.85, 8.948]] as const, /** share of a flock that makes for a lamp if there is one */ UPWARDS = 0.24;
/** Seconds within which the whole flock is off the ground. */ const WAVE = 0.6, /** the nerve of the few that do not mind much */ BOLD = 0.5;

/** Parasols, by place: is one within its own radius and a wing? */
export function shadesOf(furniture: readonly (readonly [string, number, number, number, number?])[]): (x: number, z: number) => boolean {
  const x: number[] = [], z: number[] = []; for (const [id, X, Z] of furniture) if (id.includes('umbrella')) { x.push(X); z.push(Z); } for (const [X, Z] of PARASOLS) { x.push(X); z.push(Z); } const b = new Buckets(x, z, x.length, 8), R = 2.1; let px = 0, pz = 0; const hit = (i: number): boolean => (x[i]! - px) ** 2 + (z[i]! - pz) ** 2 < R * R; return (X, Z) => { px = X; pz = Z; return b.some(X, Z, R, hit); };
}
/** Does a wall come closer than `R` to a place? Exact, for whoever trots right beside one: the cells of the other maps are a metre wide. */
export function wallLines(solid: readonly number[][], R: number): (x: number, z: number) => boolean {
  const LONG = 4; let n = 0; const parts = (r: readonly number[], i: number): number => { const j = (i + 2) % r.length; return Math.max(1, Math.ceil(hypot(r[j]! - r[i]!, r[j + 1]! - r[i + 1]!) / LONG)); }; for (const r of solid) for (let i = 0; i < r.length; i += 2) n += parts(r, i);
  const x = new Float32Array(n), z = new Float32Array(n), ex = new Float32Array(n), ez = new Float32Array(n); let o = 0; // middle of every piece, and from there to its end
  for (const r of solid) for (let i = 0; i < r.length; i += 2) { const j = (i + 2) % r.length, k = parts(r, i), dx = (r[j]! - r[i]!) / k, dz = (r[j + 1]! - r[i + 1]!) / k; for (let q = 0; q < k; q++, o++) { x[o] = r[i]! + dx * (q + 0.5); z[o] = r[i + 1]! + dz * (q + 0.5); ex[o] = dx / 2; ez[o] = dz / 2; } }
  const b = new Buckets(x, z, n, LONG); let px = 0, pz = 0; const hit = (i: number): boolean => { const u = px - x[i]!, w = pz - z[i]!, a = ex[i]!, c = ez[i]!, l = a * a + c * c, t = l ? Math.max(-1, Math.min(1, (u * a + w * c) / l)) : 0; return (u - a * t) ** 2 + (w - c * t) ** 2 < R * R; };
  return (X, Z) => { px = X; pz = Z; return b.some(X, Z, R + LONG / 2, hit); };
}
/** Where walls are, for whoever flies: cells of a metre, and narrow walls and columns, whose middle no cell may hit, along their outline. */
export function wallsOf(solid: readonly number[][]): Mask {
  const m = new Mask(1); for (const r of solid) {
    m.fill({ outer: r }); let area = 0, round = 0; for (let i = 0, n = r.length; i < n; i += 2) { const j = (i + 2) % n; area += r[i]! * r[j + 1]! - r[j]! * r[i + 1]!; round += hypot(r[j]! - r[i]!, r[j + 1]! - r[i + 1]!); } if (Math.abs(area) > round * 1.4) continue; // (narrower than about 1.4 m)
    for (let i = 0, n = r.length; i < n; i += 2) { const j = (i + 2) % n, dx = r[j]! - r[i]!, dz = r[j + 1]! - r[i + 1]!, k = Math.max(1, Math.ceil(hypot(dx, dz) / 0.4)); for (let q = 0; q < k; q++) m.set(Math.floor((r[i]! + (dx * q) / k - m.x0) / m.cell), Math.floor((r[i + 1]! + (dz * q) / k - m.z0) / m.cell)); }
  } return m;
}

export class Flocks {
  readonly nerves: Nerves; private readonly wings: Flights; private readonly rnd: Rand; private readonly s: WildState; private frame = 0; private look = 0; private turn = 0; private lives = 0; private readonly live: Int32Array; private peds: PedState | null = null;
  // birds
  private readonly mode = new Uint8Array(WILD_MAX); private readonly wait = new Float32Array(WILD_MAX); private readonly tx = new Float32Array(WILD_MAX); private readonly tz = new Float32Array(WILD_MAX); private readonly pace = new Float32Array(WILD_MAX); private readonly dir = new Float32Array(WILD_MAX);
  /** how easily it is scared, 1 as usual */ private readonly nerve = new Float32Array(WILD_MAX).fill(1); /** until when a raised head is not raised again (clock) */ private readonly used = new Float32Array(WILD_MAX); /** when it goes after the others (clock), 0 = it does not have to */ private readonly late = new Float32Array(WILD_MAX); /** 1 while it only flutters */ private readonly short = new Uint8Array(WILD_MAX);
  // flocks: no new alarm until then, home again from then on (clock), and the way it took last
  private readonly alarm: Float32Array; private readonly back: Float32Array; private readonly way: Float32Array; private readonly course: Course = { out: 0, into: 0, k0: 0, k1: 0, high: 0, low: false }; private sx = 0; private sz = 0;
  /** Where it sits or is going to sit, lamp * 3 + seat, -1 = on the ground; the lamp that the flock has in view. */ private readonly seat = new Int32Array(WILD_MAX).fill(-1); private readonly lampOf: Int32Array; private hx = 0; private hy = 0; private hz = 0;
  /** Street lamps that others have put in place of the usual ones, once somebody knows them; until then nobody sits on any. */ otherLamp: ((i: number) => boolean) | null = null;
  /** wings heard within the last moment, and when the next one coos (clock) */ private claps = 0; private coo = 0;

  constructor(private readonly g: Homes, private readonly c: Ctx, air: Air, seed: number) {
    const n = g.hx.length; this.s = g.state; this.rnd = new Rand(seed ^ 0x91d); this.nerves = new Nerves(n); this.wings = new Flights(WILD_MAX, air); this.live = new Int32Array(n); this.alarm = new Float32Array(n); this.back = new Float32Array(n); this.way = new Float32Array(n * 6); this.lampOf = new Int32Array(n).fill(-1);
    for (let h = 0; h < n; h++) if (WAYS[g.hk[h]!] && g.hw[h] !== 2 && (g.hx[h]! < WORLD.minX || g.hx[h]! > WORLD.maxX || g.hz[h]! < WORLD.minZ || g.hz[h]! > WORLD.maxZ)) g.hn[h] = 0; // nobody knows there what is water and what is a wall
  }
  /** Is this one of ours? Gulls that circle over the harbour are not. */ mine(i: number): boolean { const k = this.s.kind[i]!; return k === BEAST.Pigeon || k === BEAST.Sparrow || (k === BEAST.Gull && this.g.hw[this.g.home[i]!] !== 2); }
  /** A new bird in slot `i`. False if there is no room for its feet anywhere near. */
  arrive(i: number): boolean {
    const R = this.rnd, s = this.s, x = s.x[i]!, z = s.z[i]!; for (let q = 0; q < 24 && !this.roomy(s.x[i]!, s.z[i]!); q++) { const a = R.next() * TAU, d = 0.3 + q * 0.08; s.x[i] = x + Math.cos(a) * d; s.z[i] = z + Math.sin(a) * d; } if (!s.on[i] && !this.roomy(s.x[i]!, s.z[i]!)) return false; s.y[i] = G + landAt(s.x[i]!, s.z[i]!); // both feet on firm ground
    this.mode[i] = MODE.Idle; this.wait[i] = R.next() * 2; this.used[i] = this.late[i] = 0; this.short[i] = 0; this.seat[i] = -1; this.nerve[i] = R.next() < 0.13 ? BOLD : R.range(0.78, 1.28);
    if (s.kind[i] === BEAST.Pigeon) { let r = R.next(); const all = PIGEON_COATS > 4; if (all && r < 0.04) s.coat[i] = 4; else if (all && r < 0.13) s.coat[i] = 5; else { r = R.next(); s.coat[i] = r < 0.44 ? 0 : r < 0.74 ? 1 : r < 0.89 ? 2 : 3; } } return true;
  }
  /** Everybody is somewhere else at once: nothing that happened before counts. */
  fill(): void { this.seat.fill(-1); this.alarm.fill(0); this.back.fill(0); this.look = 0; this.nerves.start(this.c, 2); }

  update(dt: number, peds: PedState, cars: VehicleState | null): void {
    const s = this.s, g = this.g, c = this.c, N = this.nerves; this.frame++; this.peds = peds; this.claps = Math.max(0, this.claps - dt * 8); N.sense(c, dt);
    if ((this.look -= dt) < 0) { this.look = 0.5; this.lives = 0; for (let h = 0; h < g.hk.length; h++) if (WAYS[g.hk[h]!] && g.hw[h] !== 2) { if (g.awake[h]) this.live[this.lives++] = h; else if (this.back[h]! > 0) this.back[h] = 0; } }
    if (this.lives) { this.turn = (this.turn + 1) % this.lives; const h = this.live[this.turn]!; N.gather(h, g.cx[h]!, g.cz[h]!, g.hr[h]!, c.clock, peds, cars, s); if (this.back[h]! > 0 && c.clock > this.back[h]!) this.homeward(h); } // one flock per frame
    for (let i = 0; i < WILD_MAX; i++) if (this.mine(i)) { s.age[i] = s.age[i]! + dt; if (this.mode[i] === MODE.Fly) this.flying(i, dt); else if (this.mode[i] === MODE.Perch) this.perch(i, dt); else if (this.mode[i] === MODE.Off) { if ((this.wait[i] = this.wait[i]! - dt) < 0) this.launch(i); } else this.ground(i, dt); }
  }

  // ----------------------------------------------------------------------------------------------------------- on foot

  private act(i: number, does: number): void { const s = this.s; if (s.does[i] !== does) { s.does[i] = does; s.age[i] = does === D.Stand || (does >= D.Fly && does <= D.Land) || does === D.Rise ? this.rnd.next() * 7 : 0; } }
  private pause(i: number, does: number, a: number, b: number): void { this.mode[i] = MODE.Idle; this.act(i, does); this.wait[i] = this.rnd.range(a, b); }
  /** Ground for both feet? */
  private roomy(x: number, z: number): boolean { const g = this.g, m = ROOM * 0.8; return g.free(x, z) && g.free(x + m, z + m) && g.free(x - m, z - m) && g.free(x + m, z - m) && g.free(x - m, z + m); }
  /** Turn towards a direction and walk. False if something is in the way. */
  private step(i: number, yaw: number, v: number, turn: number, dt: number): boolean {
    const s = this.s, w = clamp(wrap(yaw - s.yaw[i]!), -turn * dt, turn * dt), y = wrap(s.yaw[i]! + w), q = v * dt * Math.max(0, Math.cos(wrap(yaw - y))), sn = Math.sin(y), cs = Math.cos(y), x = s.x[i]! - sn * q, z = s.z[i]! - cs * q; s.yaw[i] = y; s.dist[i] = s.dist[i]! + Math.abs(w) * 0.03; // (the feet step while it turns)
    const l = ROOM * 0.55; // ahead, and ahead to both sides: along a slanted wall it would creep into it
    if (!this.g.free(x - sn * ROOM, z - cs * ROOM) || !this.g.free(x - (sn + cs) * l, z - (cs - sn) * l) || !this.g.free(x - (sn - cs) * l, z - (cs + sn) * l) || !this.g.free(x, z)) return false; s.x[i] = x; s.z[i] = z; s.y[i] = G + landAt(x, z); s.dist[i] = s.dist[i]! + q; return true;
  }
  /** The free direction next to the one it wants, or NaN. */
  private dodge(i: number, yaw: number): number { const s = this.s, x = s.x[i]!, z = s.z[i]!, side = i & 1 ? 1 : -1; for (let q = 0; q < 7; q++) { const a = yaw + side * (q & 1 ? 1 : -1) * Math.ceil(q / 2) * 0.55, sn = Math.sin(a), cs = Math.cos(a); if (this.g.free(x - sn * 0.45, z - cs * 0.45) && this.g.free(x - sn, z - cs)) return a; } return NaN; }

  /** Nobody walks through another one: they swing round each other, wait, or make room. */
  private apart(i: number, Y: Way): void {
    const s = this.s, h = this.g.home[i]!, x = s.x[i]!, z = s.z[i]!, near = Y.gap * 0.95; let best = near * near, dx = 0, dz = 0; for (let j = 0; j < WILD_MAX; j++) { if (j === i || s.kind[j] === BEAST.None || this.g.home[j] !== h || this.mode[j]! >= MODE.Fly) continue; const a = x - s.x[j]!, b = z - s.z[j]!, d = a * a + b * b; if (d < best) { best = d; dx = a; dz = b; } }
    if (best >= near * near) return; const d = Math.sqrt(best), away = d > 0.01 ? yawOf(dx, dz) : i * 2.4, m = this.mode[i]!, ahead = Math.cos(wrap(away - (m === MODE.Aside ? this.dir[i]! : s.yaw[i]!))) < -0.2;
    if (m === MODE.Aside) { this.dir[i] = wrap(this.dir[i]! + clamp(wrap(away - this.dir[i]!), -0.8, 0.8)); if (ahead) this.pace[i] = this.pace[i]! * 0.7; return; } if (m === MODE.Go && ahead) { this.pause(i, D.Stand, 0.2, 0.9); return; }
    if (m === MODE.Idle && d < Y.gap * 0.65) { const X = x - Math.sin(away) * Y.gap * 0.7, Z = z - Math.cos(away) * Y.gap * 0.7; if (this.roomy(X, Z)) { this.mode[i] = MODE.Go; this.wait[i] = 0; this.tx[i] = X; this.tz[i] = Z; this.pace[i] = Y.walk; this.act(i, D.Walk); } }
  }
  /** What it makes of whoever is around. True if it is on its way into the air. */
  private think(i: number): boolean {
    const s = this.s, k = s.kind[i]!, Y = WAYS[k]!, N = this.nerves, R = this.rnd, clock = this.c.clock, h = this.g.home[i]!, level = N.feel(h, k, s.x[i]!, s.y[i]!, s.z[i]!, this.nerve[i]!, clock); if (level === FEELS.Calm) return false;
    if (level === FEELS.Fly && (N.soft ? this.flutter(i, N.yaw) : this.scare(i, h))) return true;
    if (level >= FEELS.Aside) {
      const a = this.dodge(i, N.yaw); if (a === a) { const v = 0.42 + (Y.hurry - 0.42) * N.press; this.pace[i] = this.mode[i] === MODE.Aside ? this.pace[i]! + (v - this.pace[i]!) * 0.4 : v; this.mode[i] = MODE.Aside; this.dir[i] = a; this.wait[i] = 0.45; this.act(i, this.pace[i]! > (s.does[i] === D.Run ? 0.7 : 0.9) ? D.Run : D.Walk); return false; }
      if (N.d < 1.2 && this.flutter(i, N.yaw)) return true;
    }
    if (this.mode[i] === MODE.Aside) return false; if (this.mode[i] === MODE.Idle && s.does[i] === D.Alert) { if (N.coming && this.wait[i]! < 0.35) this.wait[i] = R.range(0.35, 0.7); return false; }
    if (N.coming || this.used[i]! < clock) { this.pause(i, D.Alert, 0.8, 2.4); this.used[i] = clock + R.range(3.5, 9); } return false;
  }

  private ground(i: number, dt: number): void {
    const s = this.s, g = this.g, R = this.rnd, h = g.home[i]!, Y = WAYS[s.kind[i]!]!; if (((i + this.frame) & 3) === 0) { if (this.think(i)) return; this.apart(i, Y); }
    if (this.late[i]! > 0 && this.c.clock > this.late[i]!) { this.late[i] = 0; if (hypot(g.cx[h]! - s.x[i]!, g.cz[h]! - s.z[i]!) > 7) { this.off(i, 0); return; } }
    const x = s.x[i]!, z = s.z[i]!; this.wait[i] = this.wait[i]! - dt;
    if (this.mode[i] === MODE.Aside) { if (this.wait[i]! < 0) this.pause(i, D.Alert, 0.4, 1.8); else if (!this.step(i, this.dir[i]!, this.pace[i]!, 11, dt)) { const a = this.dodge(i, this.dir[i]!); if (a === a) this.dir[i] = a; else this.pause(i, D.Alert, 0.2, 0.5); } return; }
    if (this.mode[i] === MODE.Go) { const dx = this.tx[i]! - x, dz = this.tz[i]! - z, left = hypot(dx, dz), v = this.pace[i]!; if (left < 0.06 + v * dt || this.wait[i]! < -9 || !this.step(i, yawOf(dx, dz), Math.min(v, 0.15 + left * 4), 9, dt)) this.pause(i, D.Stand, 0, 0.3); return; }
    if (this.wait[i]! > 0) return; const r = R.next(), far = hypot(g.cx[h]! - x, g.cz[h]! - z);
    if (far > g.hr[h]! + 6 && !this.late[i]) this.late[i] = this.c.clock + R.range(4, 12); // left behind: it goes after them, but not at once
    if (r < Y.peck) this.pause(i, D.Feed, 1.5, 6); else if (r < Y.roam && this.aim(i, h, far)) { this.mode[i] = MODE.Go; this.wait[i] = 0; this.pace[i] = Y.walk * R.range(0.8, 1.25); this.act(i, D.Walk); } else if (r < Y.stand) { this.pause(i, D.Stand, 1, 5); const c = this.c; if (s.kind[i] === BEAST.Pigeon && c.clock > this.coo && hypot(x - c.x, z - c.z) < 14) { this.coo = c.clock + R.range(5, 16); c.emit('coo', x, z); } } else this.pause(i, D.Preen, 3, 7);
  }
  /** Where to next? About the middle of the flock; and to somebody who keeps still for a while: there might be bread. */
  private aim(i: number, h: number, far: number): boolean {
    const s = this.s, g = this.g, R = this.rnd, N = this.nerves, x = s.x[i]!, z = s.z[i]!, beg = N.still > 5 && N.apart(x, s.y[i]!, z) < 13 && hypot(N.x - g.cx[h]!, N.z - g.cz[h]!) < g.hr[h]! + 8 && R.next() < 0.45, stray = far > g.hr[h]! + 6;
    for (let q = 0; q < 6; q++) {
      const a = R.next() * TAU, b = yawOf(x - N.x, z - N.z) + (R.next() - 0.5) * 2, d = beg ? R.range(1.4, 3.2) : (stray ? 2 : g.hr[h]!) * Math.sqrt(R.next()), X = beg ? N.x - Math.sin(b) * d : (stray ? x : g.cx[h]!) + Math.cos(a) * d, Z = beg ? N.z - Math.cos(b) * d : (stray ? z : g.cz[h]!) + Math.sin(a) * d;
      if (hypot(X - x, Z - z) > 0.4 && this.roomy(X, Z) && N.apart(X, s.y[i]!, Z) > 1.3) { this.tx[i] = X; this.tz[i] = Z; return true; }
    } return false;
  }

  // --------------------------------------------------------------------------------------------------------- on the wing

  /** A lamp to flee to: not next to whoever comes, not across half the town. */
  private lamp(x: number, z: number): number {
    const l = this.g.lamps, N = this.nerves; if (!this.otherLamp) return -1; let best = 1e9, at = -1; for (let q = 0; q < l.length; q++) {
      const p = l[q]!, dx = p[0]! - x, dz = p[1]! - z; if (dx > 40 || dx < -40 || dz > 40 || dz < -40 || p[3] !== 0) continue; const d = hypot(dx, dz), from = hypot(p[0]! - N.tx, p[1]! - N.tz); if (d < 9 || d > 40 || from < 11) continue; const cost = d - from * 0.7 + this.rnd.next() * 14; if (cost < best && !this.otherLamp(q)) { best = cost; at = q; }
    } return at;
  }
  /** Keeps a free seat on it. */ private sit(i: number, lamp: number): void { for (let q = 0; q < SEATS.length; q++) { const at = lamp * 3 + q; if (!this.seat.includes(at)) { this.seat[i] = at; return; } } }
  /** Where a seat is: fills in hx, hy, hz and returns the yaw of the lamp. */
  private seated(at: number): number { const p = this.g.lamps[Math.floor(at / 3)]!, S = SEATS[at % 3]!, x = p[0]!, z = p[1]!, yaw = p[2]!; this.hx = x - Math.sin(yaw) * S[0]; this.hz = z - Math.cos(yaw) * S[0]; this.hy = (this.c.road.at(x, z) ? 0 : G + landAt(x, z)) + S[1]; return yaw; }
  /** Up there it looks about, preens, and comes down to the others after a while; only a camera that flies close by drives it off sooner. */
  private perch(i: number, dt: number): void {
    const s = this.s, R = this.rnd, N = this.nerves; if ((this.wait[i] = this.wait[i]! - dt) < 0) { const r = R.next(); this.act(i, r < 0.5 ? D.Stand : r < 0.8 ? D.Preen : D.Alert); this.wait[i] = R.range(2, 7); }
    if (this.c.clock > this.late[i]! || (((i + this.frame) & 7) === 0 && N.speed > 1.5 && N.apart(s.x[i]!, s.y[i]!, s.z[i]!) < 5)) this.off(i, 0); // (the seat is its own until it has left)
  }
  private off(i: number, delay: number): void { this.mode[i] = MODE.Off; this.wait[i] = delay; this.act(i, D.Alert); }
  /** One takes fright, all go: a wave runs through the flock from where it began. False if there is nowhere to go. */
  private scare(i: number, h: number): boolean {
    const s = this.s, g = this.g, clock = this.c.clock, R = this.rnd; if (this.alarm[h]! > clock) { this.off(i, R.next() * 0.12); return true; }
    let x = 0, z = 0, n = 0; for (let j = 0; j < WILD_MAX; j++) if (this.stands(j, h)) { x += s.x[j]!; z += s.z[j]!; n++; } if (!this.flee(h, x / n, z / n)) return false;
    this.alarm[h] = clock + 1.4; this.back[h] = clock + R.range(24, 50); g.cx[h] = this.sx; g.cz[h] = this.sz;
    const N = this.nerves; this.lampOf[h] = g.hk[h] === BEAST.Sparrow ? -1 : this.lamp(x / n, z / n); for (let j = 0; j < WILD_MAX; j++) {
      if (!this.stands(j, h)) continue; if (this.lampOf[h]! >= 0 && R.next() < UPWARDS) this.sit(j, this.lampOf[h]!); const d = hypot(s.x[j]! - N.tx, s.z[j]! - N.tz);
      if (j !== i && this.nerve[j] === BOLD && d > N.reach * 0.45) { this.pause(j, D.Alert, 1, 3); this.late[j] = clock + (R.next() < 0.7 ? R.range(1.3, 4.2) : R.range(8, 16)); continue; } // this one has seen worse
      this.off(j, j === i ? 0 : Math.min(WAVE, hypot(s.x[j]! - s.x[i]!, s.z[j]! - s.z[i]!) * 0.055 + R.next() * 0.2));
    } return true;
  }
  /** Is it one of this flock, with its feet on the ground? */ private stands(j: number, h: number): boolean { return this.s.kind[j] !== BEAST.None && this.g.home[j] === h && this.mode[j]! < MODE.Off; }
  /** A clear place away from the threat, and a way there that goes away from it first and then round in a bow. */
  private flee(h: number, x: number, z: number): boolean {
    const N = this.nerves, R = this.rnd, W = this.course, Y = WAYS[this.g.hk[h]!]!, away = yawOf(x - N.tx, z - N.tz), v = hypot(N.tvx, N.tvz); let best = 1e9, got = 0;
    for (let q = 0; q < 26 && got < 5; q++) {
      const turn = (R.next() < 0.5 ? -1 : 1) * R.range(0.5, 1.5 + q * 0.04), out = away + (R.next() - 0.5) * (0.7 + q * 0.06), to = out + turn * 0.55, L = R.range(Y.near, Y.far), X = x - Math.sin(to) * L, Z = z - Math.cos(to) * L, dx = X - N.tx, dz = Z - N.tz; if (hypot(dx, dz) < Y.near * 0.9) continue;
      if (v > 2.3 && dx * N.tvx + dz * N.tvz > 0 && Math.abs(dx * N.tvz - dz * N.tvx) / v < 5) continue; // not where the runner is going
      if (!this.landing(h, X, Z)) continue; W.out = out; W.into = out + turn * 1.1; W.k0 = 0.36; W.k1 = 0.4; W.high = R.range(Y.low, Y.high); W.low = this.wings.under(x, z) || this.wings.under(X, Z);
      const leaves = this.wings.lay(this.wings.spare, x, G + landAt(x, z), z, X, G + landAt(X, Z), Z, W, Y.wing); if (leaves < 0) continue; got++; const cost = leaves * 2 + R.next() * 0.25; if (cost < best) { best = cost; this.sx = X; this.sz = Z; this.keep(h); }
    } return best < 1e9;
  }
  /** Room for a flock, in the world, not too far from home, and nobody there? */
  private landing(h: number, x: number, z: number): boolean {
    const g = this.g, p = this.peds; if (x < WORLD.minX + 20 || x > WORLD.maxX - 20 || z < WORLD.minZ + 20 || z > WORLD.maxZ - 20 || hypot(x - g.hx[h]!, z - g.hz[h]!) > WAYS[g.hk[h]!]!.stray || !this.roomy(x, z)) return false;
    for (let e = 0; e < 6; e++) { const b = e * 1.047, m = e & 1 ? 1.8 : 0.9; if (!g.free(x + Math.cos(b) * m, z + Math.sin(b) * m)) return false; } if (p) for (let j = 0; j < p.count; j++) if (Math.abs(p.x[j]! - x) < 2.2 && Math.abs(p.z[j]! - z) < 2.2) return false; return true;
  }
  private keep(h: number): void { const w = this.way, o = h * 6, W = this.course; w[o] = W.out; w[o + 1] = W.into; w[o + 2] = W.k0; w[o + 3] = W.k1; w[o + 4] = W.high; w[o + 5] = W.low ? 1 : 0; }
  /** A place of its own near the middle of the flock, or near `x`, `z`. */
  private spot(i: number, h: number): boolean {
    const gap = WAYS[this.g.hk[h]!]!.gap, s = this.s, g = this.g, R = this.rnd; for (let q = 0; q < 16; q++) {
      const a = R.next() * TAU, r = g.hr[h]! * 0.75 * Math.sqrt(R.next()), X = g.cx[h]! + Math.cos(a) * r, Z = g.cz[h]! + Math.sin(a) * r; if (!this.roomy(X, Z) || this.nerves.apart(X, G, Z) < 3) continue;
      let ok = true; for (let j = 0; j < WILD_MAX && ok; j++) if (j !== i && s.kind[j] !== BEAST.None && g.home[j] === h) { const up = this.mode[j] === MODE.Fly; ok = hypot((up ? this.tx[j]! : s.x[j]!) - X, (up ? this.tz[j]! : s.z[j]!) - Z) > gap; } if (ok) { this.sx = X; this.sz = Z; return true; }
    } return false;
  }
  private launch(i: number): void {
    const up = this.s.y[i]! > 4; /* on a lamp already */ if (!up) { if (this.seat[i]! >= 0 && this.toLamp(i)) return; this.seat[i] = -1; } const Y = WAYS[this.s.kind[i]!]!, s = this.s, h = this.g.home[i]!, R = this.rnd, W = this.course, w = this.way, o = h * 6, x = s.x[i]!, z = s.z[i]!;
    for (let q = 0; q < 16; q++) { // the way of the flock, then straight, then in ever wider bows
      if (!this.spot(i, h)) break; const bow = q < 6 ? 0 : (q & 1 ? 1 : -1) * R.range(0.3, 0.3 + q * 0.09), X = this.sx, Z = this.sz, straight = yawOf(X - x, Z - z), as = q < 3; W.out = as ? w[o]! + (R.next() - 0.5) * 0.25 : straight - bow + (R.next() - 0.5) * 0.5; W.into = as ? w[o + 1]! : straight + bow; W.k0 = as ? w[o + 2]! : 0.33 + q * 0.012; W.k1 = as ? w[o + 3]! : W.k0; W.high = (as ? w[o + 4]! : 3) * R.range(0.85, 1.15); W.low = (as && w[o + 5]! > 0) || this.wings.under(x, z) || this.wings.under(X, Z);
      if (this.wings.lay(i, x, s.y[i]!, z, X, G + landAt(X, Z), Z, W, Y.wing) >= 0) { this.seat[i] = -1; this.aloft(i, X, Z, 0); return; }
    }
    if (up) { this.mode[i] = MODE.Perch; this.late[i] = this.c.clock + R.range(4, 9); return; } // stays up there for now
    this.late[i] = this.c.clock + R.range(3, 7); this.pause(i, D.Alert, 0.5, 1.5); // no way out just now
  }
  private toLamp(i: number): boolean {
    const s = this.s, R = this.rnd, W = this.course, x = s.x[i]!, z = s.z[i]!; this.seated(this.seat[i]!); const u = yawOf(this.hx - x, this.hz - z);
    for (let q = 0; q < 6; q++) { const turn = (R.next() - 0.5) * (0.6 + q * 0.4); W.out = u - turn; W.into = u + turn; W.k0 = W.k1 = 0.35; W.high = 9.8; W.low = false; if (this.wings.under(x, z)) return false; if (this.wings.lay(i, x, s.y[i]!, z, this.hx, this.hy, this.hz, W, WAYS[s.kind[i]!]!.wing) >= 0) { this.aloft(i, this.hx, this.hz, 0); return true; } } return false;
  }
  /** Two or three metres to the side, low, because somebody nearly stepped on it. */
  private flutter(i: number, yaw: number): boolean {
    const s = this.s, R = this.rnd, N = this.nerves, W = this.course, x = s.x[i]!, z = s.z[i]!, d = N.d; for (let q = 0; q < 9; q++) {
      const a = yaw + (q & 1 ? 1 : -1) * q * 0.26, L = R.range(2.4, 5.5), X = x - Math.sin(a) * L, Z = z - Math.cos(a) * L; if (!this.roomy(X, Z) || N.apart(X, G, Z) < d + 0.8) continue; W.out = W.into = a; W.k0 = W.k1 = 0.3; W.high = R.range(1.6, 2.2); W.low = true;
      if (this.wings.lay(i, x, s.y[i]!, z, X, G + landAt(X, Z), Z, W, FLUTTER) >= 0) { this.aloft(i, X, Z, 1); return true; }
    } return false;
  }
  private aloft(i: number, x: number, z: number, short: number): void { this.mode[i] = MODE.Fly; this.tx[i] = x; this.tz[i] = z; this.short[i] = short; this.late[i] = 0; this.act(i, D.Rise); const s = this.s, c = this.c; if (this.claps < 8 && hypot(s.x[i]! - c.x, s.z[i]! - c.z) < 45) { this.claps++; c.emit(s.kind[i] === BEAST.Sparrow ? 'flit' : 'wings', s.x[i]!, s.z[i]!); } }

  private flying(i: number, dt: number): void {
    const s = this.s, F = this.wings, R = this.rnd, tiny = s.kind[i] === BEAST.Sparrow, left = F.fly(i, dt, this.short[i] ? FLUTTER : WAYS[s.kind[i]!]!.wing, s.yaw[i]!, s.roll[i]!), gone = F.s[i]!, nose = F.nose; s.x[i] = F.x; s.y[i] = F.y; s.z[i] = F.z; s.yaw[i] = F.yaw; s.roll[i] = F.bank;
    // claps off the ground, beats its way up, sails down with a few beats in between, and brakes with all it has
    const does = left < (this.short[i] ? 1 : 1.7) ? D.Land : gone < 3.6 && nose > 0.2 ? D.Rise : !tiny && nose < -0.06 && left < 13 ? ((left * 0.45 + i * 0.37) % 1 < 0.72 ? D.Glide : D.Fly) : !tiny && gone > 9 && (gone + i * 2.3) % 9 < 1.8 ? D.Glide : D.Fly; this.act(i, does);
    const tip = does === D.Land ? 0 : nose * (does === D.Rise ? 0.35 : 0.6); s.pitch[i] = s.pitch[i]! + (clamp(tip, -0.45, 0.6) - s.pitch[i]!) * Math.min(1, dt * 8);
    if (left > 0.012) return; if (this.seat[i]! >= 0) { const l = this.seated(this.seat[i]!); s.x[i] = this.hx; s.y[i] = this.hy; s.z[i] = this.hz; s.pitch[i] = s.roll[i] = 0; const a = wrap(l + Math.PI / 2), b = wrap(l - Math.PI / 2); s.yaw[i] = Math.abs(wrap(a - s.yaw[i]!)) < Math.abs(wrap(b - s.yaw[i]!)) ? a : b; this.mode[i] = MODE.Perch; this.act(i, D.Stand); this.wait[i] = R.range(1, 4); this.late[i] = this.c.clock + R.range(14, 45); return; }
    const yaw = s.yaw[i]!; s.x[i] = this.tx[i]!; s.z[i] = this.tz[i]!; s.y[i] = G + landAt(s.x[i]!, s.z[i]!); s.pitch[i] = s.roll[i] = 0; this.pause(i, D.Stand, 0.4, 2.4);
    const X = s.x[i]! - Math.sin(yaw) * 0.35, Z = s.z[i]! - Math.cos(yaw) * 0.35; if (R.next() < 0.6 && this.roomy(X, Z)) { this.mode[i] = MODE.Go; this.wait[i] = 0; this.tx[i] = X; this.tz[i] = Z; this.pace[i] = 0.9; this.act(i, D.Walk); } // a few steps until it stands
  }

  /** It has been quiet for a while: home again, in ones and twos. */
  private homeward(h: number): void {
    const s = this.s, g = this.g, N = this.nerves, R = this.rnd, clock = this.c.clock, W = this.course, hx = g.hx[h]!, hz = g.hz[h]!, x = g.cx[h]!, z = g.cz[h]!, mine = hypot(hx - N.x, hz - N.z), d = hypot(hx - x, hz - z);
    if (N.apart(hx, G, hz) < 25 && ((mine < 7 && N.still < 4) || N.speed > 2.4)) { this.back[h] = clock + R.range(4, 9); return; } if (d < 9) { this.back[h] = 0; g.cx[h] = hx; g.cz[h] = hz; return; }
    const u = yawOf(hx - x, hz - z); for (let q = 0; q < 28; q++) {
      const turn = (R.next() < 0.5 ? -1 : 1) * R.range(0.2, 0.9 + q * 0.05); W.out = u - turn * 0.8; W.into = u + turn * 0.8; W.k0 = W.k1 = 0.36 + q * 0.012; /* the longer it finds no way, the wider the bow */ W.high = R.range(0.8, 1.1) * WAYS[g.hk[h]!]!.low; W.low = this.wings.under(x, z) || this.wings.under(hx, hz); if (this.wings.lay(this.wings.spare, x, G + landAt(x, z), z, hx, G + landAt(hx, hz), hz, W, WAYS[g.hk[h]!]!.wing) < 0) continue;
      this.keep(h); this.back[h] = 0; g.cx[h] = hx; g.cz[h] = hz; for (let j = 0; j < WILD_MAX; j++) if (this.stands(j, h)) this.late[j] = clock + 0.05 + R.next() ** 2 * 5; return;
    }
    this.back[h] = clock + R.range(6, 12);
  }
}
