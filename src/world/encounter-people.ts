/**
 * Everybody who takes part in a rare encounter (encounters.ts): whoever it is about, and those who stand around. All of them are people of the simulation on a job
 * (sim/peds.ts), so the others walk around them, and the crowd draws them. What their arms and heads do on top of that is asked for through `Motions`.
 */
import type { Ctx } from '../sim/ctx.ts';
import type { Entries } from '../sim/entries.ts';
import type { Deliveries } from '../sim/deliver.ts';
import type { Kerb } from '../sim/kerb.ts';
import type { Peds, Room } from '../sim/peds.ts';
import { ACT, PFLAG, type PedState, type VehicleState } from '../sim/types.ts';
import type { Rand } from '../sim/util.ts';

export type V3 = [number, number, number];
/** What this needs of the simulation. */ export interface Town { readonly folk: Peds; readonly ctx: Ctx; readonly peds: PedState; readonly vehicles?: VehicleState; readonly entries: Entries | null; readonly kerb: Kerb | null; readonly loads?: Deliveries | null; /** What there is to hear, see SimEvent. */ readonly events?: { push(e: { kind: string; x: number; z: number }): unknown } }
export interface Eye { x: number; y: number; z: number; yaw?: number; /** The map or a menu lies over the street: nothing of it is to be seen. */ covered?: boolean }

/** Things to do with arms and head on top of a clip; whoever does one looks there too. Photo and Selfie: with a phone, for which the clip of ACT.Phone is set. */
export const DO = { Look: 0, /** in time with `beat` */ Clap: 1, Applaud: 2, Photo: 3, Wave: 4, Selfie: 5, /** hands, with whoever stands opposite; `beat`: seconds since they began */ Shake: 6, /** hold a door, see ASK.Usher */ Usher: 7 } as const;
/** Lays a motion over what somebody (by id) does, see `ask` in gestures.ts. Said anew in every frame as long as it is to last; it comes and goes gently by itself. `at`: a point of the town. `beat`: seconds until the nearest beat, below 0 since, for those who clap in time. */
export type Motions = (id: number, what: number, at: V3, beat?: number) => void;
/** One of the crowd's bodies, by id or as the n-th with a tag (or with several, a space between them), and what they wear, see `dress` in crowd.ts. */ export interface Look { body?: string; tag?: string; nth?: number; top?: number; legs?: number; hair?: number; skin?: number }
/** What the one in the middle is doing, for those who watch. */
export interface Show { /** what they look at */ see: V3; /** how likely clapping along, applause, pictures and waving are now */ along: number; applaud: number; photo: number; wave: number; /** seconds until the nearest beat, below 0 since */ beat: number }

/** What the director asks of an encounter. */
export interface Scene {
  readonly name: string; readonly over: boolean; readonly crowd: Audience; readonly show: Show; /** Ground on which nobody else steps now: round whoever it is about and round the guards. Without it: round everybody in `cast`. */ readonly rooms?: readonly Room[]; /** Metres from the walker to where it happens. */ readonly near: number; /** Whether it counts as met, if the scene knows that better than the time that the walker was near. */ readonly counts?: boolean;
  /** People of a certain look. */ readonly cast: readonly (readonly [id: number, look: Look])[];
  /** After the simulation's step. */ step(dt: number, eye: Eye, wet: boolean, motions: Motions): void;
  /** It is over, whatever goes on: whoever it is about is gone, the others go their way. */ end(): void;
  /** After the crowd has been placed. */ draw(): void;
}
/** Nobody comes or goes nearer than this, even behind the walker's back; further away than FAR nobody can be made out. */ export const NEAR = 45, FAR = 235;
/** Metres within which it can be seen what hands do. */ export const CLOSE = 75;
/** The way somebody at x, z looks who looks at tx, tz. */ export const toward = (x: number, z: number, tx: number, tz: number): number => Math.atan2(x - tx, z - tz);

/** A person of the simulation on a job here. */
export class Actor {
  at = -1; /** place in the simulation's list, or -1 */ i = -1; x = 0; y = 0; z = 0; yaw = 0; speed = 0; dist = 0; action = 0;
  constructor(public id: number) {}
  /** Where they are after the simulation's step. False if they are gone. */
  find(t: Town): boolean { const p = t.peds; this.i = this.at = t.folk.find(this.id, this.at); const i = this.i; if (i < 0 || i >= p.count) { this.i = -1; return false; } this.x = p.x[i]!; this.z = p.z[i]!; if (p.y[i]! > -500) this.y = p.y[i]!; this.yaw = p.yaw[i]!; this.speed = p.speed[i]!; this.dist = p.dist[i]!; this.action = p.action[i]!; return true; }
  /** The crowd does not draw them: they are far below the ground for it. */ hide(t: Town): void { t.peds.y[this.i] = -1000; }
  /** Another clip than the simulation has chosen, as long as they stand. */ pose(t: Town, act: number): void { if (this.i >= 0 && this.speed < 0.15 && this.action !== ACT.Walk) t.peds.action[this.i] = act; }
  /** Is a point to their right? */ right(x: number, z: number): boolean { return Math.cos(this.yaw) * (x - this.x) - Math.sin(this.yaw) * (z - this.z) >= 0; }
}

/** Somebody who watches. */
export class Onlooker extends Actor {
  here = false; going = false; /** what they are doing, DO */ does: number = DO.Look; /** seconds */ stay: number; next: number; folded: boolean; /** has been called to the one in the middle */ called = false; /** seconds since the two began to shake hands */ clock = 0; /** seconds until they set out for their place, or -1 */ wait = -1; /** are they on their way round the middle, and for how many stretches already? */ round = false; bends = 0; private readonly late: number;
  constructor(id: number, public px: number, public pz: number, private readonly r: Rand) { super(id); this.stay = r.range(35, 130); this.next = r.range(0.5, 6); this.folded = r.next() < 0.3; this.late = r.range(-0.03, 0.09); }
  /** Decides what to do next. */
  think(show: Show, dt: number): void {
    if ((this.next -= dt) > 0) return; const R = this.r, q = R.next(); this.next = R.range(4, 9); let a = show.along; const d = (this.does = q < a ? DO.Clap : q < (a += show.applaud) ? DO.Applaud : q < (a += show.photo) ? DO.Photo : q < (a += show.wave) ? DO.Wave : DO.Look); if (d === DO.Applaud) this.next = R.range(2.5, 5); if (d === DO.Wave) this.next = R.range(1.8, 3); if (d === DO.Look && R.next() < 0.15) this.folded = !this.folded;
  }
  /** Clip and motion of this frame. */
  move(t: Town, show: Show, close: boolean, motions: Motions): void {
    if (!this.here || this.going || this.speed > 0.15) return; const d = this.does; this.pose(t, d === DO.Photo || d === DO.Selfie ? ACT.Phone : d === DO.Look && this.folded && !this.called ? ACT.Guard : ACT.Idle); if (close) motions(this.id, d, show.see, d === DO.Clap ? show.beat + this.late : d === DO.Shake ? this.clock : undefined);
  }
}

/** Those who stand around: where, how many, who comes and who leaves. */
export class Audience {
  readonly all: Onlooker[] = []; private spots: [x: number, z: number][] = []; private wait = 3; closed = false; want = 0; /** From how far they come, metres, and how far they turn round for it (cosine, see Peds.claim). */ reach = 19; turn = 0.05;
  constructor(private readonly t: Town, private readonly r: Rand, private mx: number, private mz: number, private yaw: number, /** free around the one in the middle */ private readonly room: number, /** ground that is wanted for something else */ private readonly taken: (x: number, z: number) => boolean = () => false) {}
  /** Looks for free ground in front of the one in the middle and beside; the arc is open behind. Returns how many could stand there. */
  prepare(most: number): number {
    const w = this.t.folk.w, R = this.r; this.spots = []; for (let ring = 0; ring < 3; ring++) { const r = this.room + ring * 0.95, n = Math.floor((3.9 * r) / 1.05), turn = R.range(-0.1, 0.1); for (let k = 0; k <= n; k++) { const a = this.yaw + turn + (((k + 1) >> 1) * (k & 1 ? 1 : -1) * 3.9) / n + R.range(-0.06, 0.06), q = r + R.range(-0.2, 0.3), x = this.mx - Math.sin(a) * q, z = this.mz - Math.cos(a) * q; if (!this.taken(x, z) && !this.hides(x, z) && !w.net.road.at(x, z) && !w.noGo.at(x, z) && !w.bump(x, z, 0.32) && w.stands(x, z, 0.3)) this.spots.push([x, z]); } }
    this.want = Math.min(most, Math.floor(this.spots.length * 0.6)); return this.spots.length;
  }
  /** Would somebody there stand right before the eyes of the visitor, who is here already to look at the one in the middle? People in this city are polite. */
  private hides(x: number, z: number): boolean { const c = this.t.ctx, dx = c.px - this.mx, dz = c.pz - this.mz, l = Math.hypot(dx, dz), u = ((x - this.mx) * dx + (z - this.mz) * dz) / l; return c.playerOn && l > 1 && l < 17 && u > 0 && u < l && Math.abs((x - this.mx) * dz - (z - this.mz) * dx) / l < 0.6; }
  /** The one in the middle goes on: some come along, the others stay and look. */
  follow(x: number, z: number, yaw: number, share: number): void {
    this.mx = x; this.mz = z; this.yaw = yaw; this.prepare(this.want); for (const o of this.all) { if (o.going || o.called || this.r.next() > share) continue; const s = this.spot(); if (!s) return; o.px = s[0]; o.pz = s[1]; this.leave(o, this.r.range(0.7, 2.4)); }
  }
  /** Stops what they do and sets out a moment later. */ private leave(o: Onlooker, wait: number): void { o.here = false; o.does = DO.Look; o.wait = wait; }
  /** Back to where they stood. */ back(o: Onlooker): void { o.called = false; o.next = this.r.range(1, 4); this.leave(o, 0.6); }
  private spot(): [number, number] | null { const free = this.spots.filter(([x, z]) => !this.all.some((o) => Math.hypot(o.px - x, o.pz - z) < 0.8)); if (!free.length) return null; const front = Math.min(free.length, 7); return free[this.r.int(front)]!; }
  private add(i: number, s: readonly [number, number]): Onlooker { const o = new Onlooker(this.t.folk.id[i]!, s[0], s[1], this.r); o.at = o.i = i; this.all.push(o); return o; }
  /** A place for somebody who comes from x, z: on their side, so that they need not cross to the other one. */
  private toward(x: number, z: number): [number, number] | null { const free = this.spots.filter(([a, b]) => !this.all.some((o) => Math.hypot(o.px - a, o.pz - b) < 0.8)).slice(0, 14).map((s, k): [number, [number, number]] => [Math.hypot(s[0] - x, s[1] - z) + k * 0.12 + (this.through(x, z, s[0], s[1]) ? 5 : 0), s]).sort((a, b) => a[0] - b[0]); return free.length ? free[this.r.int(Math.min(3, free.length))]![1] : null; }
  /** How close to the one in the middle others may go by. */ private get keep(): number { return this.room - 0.5; }
  /** Does the straight way lead past the one in the middle too closely? */
  private through(ax: number, az: number, bx: number, bz: number): boolean { const x = ax - this.mx, z = az - this.mz, dx = bx - ax, dz = bz - az, l = dx * dx + dz * dz; if (l < 1e-4) return false; const u = Math.max(0, Math.min(1, -(x * dx + z * dz) / l)); return Math.hypot(x + dx * u, z + dz * u) < this.keep; }
  /** To their place: straight, or round the one in the middle in a few stretches, the short way if the ground is free there and the other way otherwise. */
  private walk(o: Onlooker, pace: number): void {
    const F = this.t.folk, w = F.w; let q: [number, number] = [o.px, o.pz]; o.round = false;
    if (this.through(o.x, o.z, o.px, o.pz) && o.bends < 9) {
      const x = o.x - this.mx, z = o.z - this.mz, l = Math.hypot(x, z), a = Math.atan2(z, x), R = this.keep + 0.4, d = Math.atan2(o.pz - this.mz, o.px - this.mx) - a, turn = Math.atan2(Math.sin(d), Math.cos(d));
      for (const t of [turn, turn > 0 ? turn - 2 * Math.PI : turn + 2 * Math.PI]) { const b = a + Math.sign(t) * Math.min(Math.abs(t), Math.max(0.75, l > R ? Math.acos(R / l) + 0.12 : 0)), px = this.mx + Math.cos(b) * R, pz = this.mz + Math.sin(b) * R; if (w.net.road.at(px, pz) || w.noGo.at(px, pz) || w.bump(px, pz, 0.25)) continue; q = [px, pz]; o.round = true; o.bends++; break; }
    }
    F.send(o.i, q[0], q[1], 0, pace);
  }
  /** As if they had been there for a while. */
  fill(): void { const F = this.t.folk; for (let k = 0; k < this.want; k++) { const s = this.spot(); if (!s) return; if (F.crowded(s[0], s[1], 0.6, F.n)) continue; const i = F.hire(s[0], s[1], toward(s[0], s[1], this.mx, this.mz), 0, 0, F.someone(s[0], s[1], false)); if (i < 0) return; const o = this.add(i, s); o.here = true; } }
  step(dt: number, show: Show): void {
    const F = this.t.folk, R = this.r;
    if (!this.closed && (this.wait -= dt) <= 0) { this.wait = this.all.length < 3 ? R.range(1.5, 4) : R.range(4, 13); if (this.all.length < this.want) { const s = this.spot(), i = s ? F.claim(s[0], s[1], this.reach, this.turn, true) : -1; if (s && i >= 0) { const o = this.add(i, this.toward(F.x[i]!, F.z[i]!) ?? s); o.x = F.x[i]!; o.z = F.z[i]!; this.walk(o, R.range(1.05, 1.35)); } } }
    for (const o of this.all) {
      if (o.i < 0) continue; if ((this.t.peds.flags[o.i]! & PFLAG.Umbrella) !== 0) o.going = true; if (o.called) continue;
      if (o.wait >= 0) { if ((o.wait -= dt) < 0) { o.wait = -1; o.bends = 0; this.walk(o, R.range(1.0, 1.35)); } continue; }
      if (!o.here && o.round) { if (F.left(o.i) < 0.5 || F.stuck[o.i]! > 1.2) this.walk(o, F.pace[o.i]!); }
      else if (!o.here) { if (F.left(o.i) < 0.4 || (F.stuck[o.i]! > 1.5 && F.left(o.i) < 2)) { o.here = true; F.stand(o.i, toward(o.x, o.z, this.mx, this.mz)); } else if (F.stuck[o.i]! > 5) o.going = true; }
      else { o.think(show, dt); if ((o.stay -= dt) < 0 && (this.closed || this.all.reduce((n, q) => n + (q.here && !q.going ? 1 : 0), 0) > 3)) o.going = true; }
    }
  }
  /** Everybody finds that it is over, one after the other. */ close(): void { this.closed = true; for (const o of this.all) { if (o.called) this.back(o); o.stay = Math.min(o.stay, this.r.range(2.5, 14)); } }
}
