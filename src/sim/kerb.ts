/**
 * Vehicles that stand at the kerb for a while. They come out of the traffic, are nobody's business as long as they stand, and go back into it when
 * there is a gap: taxis that wait in line for passengers (fares.ts) and move up when the first one leaves.
 */
import { PLACES, SPACE, berth, swingIn, type Bays } from './bays.ts';
import { at24 } from './demand.ts';
import { CONN, type Net } from './lanes.ts';
import type { Ctx } from './ctx.ts';
import type { Traffic } from './traffic.ts';
import { DIMS, LIGHT, SEATED, VT, type VehicleState } from './types.ts';
import { Rand, clamp, hypot } from './util.ts';

/** What a vehicle at the kerb is doing: standing (or moving up), looking for a gap, or a taxi that stays where it is because somebody gets in or out. */
export const DO = { Stand: 0, Go: 1, Fare: 2 } as const;
const CAP = 96, REACH = 430, NEVER = 1e9;
/** How full a rank is at each hour. */
const LINE = [0.6, 0.45, 0.35, 0.3, 0.3, 0.4, 0.6, 0.8, 0.9, 0.9, 0.85, 0.85, 0.9, 0.9, 0.9, 0.95, 1, 1, 1, 1, 0.95, 0.9, 0.85, 0.75] as const;

export class Kerb {
  n = 0; private readonly rnd: Rand; private readonly P = new Float64Array(6);
  // --- vehicles
  readonly id = new Uint32Array(CAP); readonly type = new Uint8Array(CAP); private readonly tint = new Float32Array(CAP); private readonly lamp = new Float32Array(CAP); /** Their place, and which one in line they are. */ readonly bay = new Int16Array(CAP); readonly place = new Int8Array(CAP);
  /** Front bumper along the lane, speed, and how far front and rear axle are off the line that they should stand on. */ readonly s = new Float32Array(CAP); readonly v = new Float32Array(CAP); private readonly e0 = new Float32Array(CAP); private readonly e1 = new Float32Array(CAP);
  private readonly dist = new Float64Array(CAP); private readonly steer = new Float32Array(CAP); private readonly rock = new Float32Array(CAP); private readonly brake = new Float32Array(CAP);
  readonly doing = new Uint8Array(CAP); /** Seconds until something happens. */ readonly t = new Float32Array(CAP); readonly lights = new Uint8Array(CAP); readonly flags = new Uint8Array(CAP); /** As Traffic.hired: 2 somebody behind on the right, 3 on the left. */ readonly fare = new Uint8Array(CAP);
  readonly x = new Float32Array(CAP); readonly z = new Float32Array(CAP); readonly yaw = new Float32Array(CAP); /** Front and rear axle. */ private readonly ax = new Float64Array(CAP * 4);
  private readonly all: { [i: number]: number }[];
  // --- places
  /** Is the place near enough to be looked after? */ readonly on: Uint8Array; /** How many are in line, and who is on the way: slot in Traffic and id. */ readonly count: Uint8Array; readonly from: Int32Array; private readonly fromId: Uint32Array; /** Who left last: slot in Traffic and id. */ private readonly gone: Int32Array; private readonly goneId: Uint32Array; /** Seconds until the next one leaves, or is looked for. */ private readonly wait: Float32Array;
  /** Somebody could get into the first taxi of a rank, bay and place in these arrays: 0 let it drive off as if they had, nobody is looking; 1 they are on their way; 2 not yet. */ hail: ((b: number, i: number) => 0 | 1 | 2) | null = null;

  constructor(readonly net: Net, readonly ctx: Ctx, readonly tr: Traffic, readonly bays: Bays, seed: number) {
    this.rnd = new Rand(seed ^ 0x7a51); const n = bays.n; this.on = new Uint8Array(n); this.count = new Uint8Array(n); this.from = new Int32Array(n).fill(-1); this.fromId = new Uint32Array(n); this.gone = new Int32Array(n).fill(-1); this.goneId = new Uint32Array(n); this.wait = new Float32Array(n);
    this.all = [this.id, this.type, this.tint, this.lamp, this.bay, this.place, this.s, this.v, this.e0, this.e1, this.dist, this.steer, this.rock, this.brake, this.doing, this.t, this.lights, this.flags, this.fare, this.x, this.z, this.yaw];
  }
  /** Metres from the kerb lane's path to the middle of a vehicle of this type. */
  off(b: number, type: number): number { return berth(this.bays.kerb[b]!, DIMS[type]!.width); }
  /** How far a taxi in place k of a rank keeps to the right of the others (below 0: to the left), see Bays.hug. */
  private hug(b: number, k: number): number { return this.bays.taxis[b] && k >= 0 ? Math.max(0, this.bays.hug[b * PLACES + k]!) * Math.sign(this.bays.kerb[b]!) : 0; }
  /** Kerb.fare for somebody who sits behind, on the side of the sidewalk. */
  seat(b: number): 2 | 3 { return this.bays.kerb[b]! < 0 ? 3 : 2; }
  /** Where the front of the k-th in line stands. */
  private spot(b: number, k: number): number { return this.bays.s[b]! - k * SPACE; }

  /** Puts a vehicle at the kerb; where it stands exactly comes from the fields set here. */
  private add(b: number, k: number, type: number, id: number, tint: number, lamp: number, s: number): number {
    const i = this.n++; this.bay[i] = b; this.place[i] = k; this.type[i] = type; this.id[i] = id; this.tint[i] = tint; this.lamp[i] = lamp; this.s[i] = s; this.v[i] = this.e0[i] = this.e1[i] = this.steer[i] = this.rock[i] = this.brake[i] = 0; this.dist[i] = this.rnd.range(0, 5); this.doing[i] = DO.Stand; this.t[i] = 0; this.lights[i] = this.flags[i] = this.fare[i] = 0; this.count[b] = this.count[b]! + 1; return i;
  }
  private drop(i: number): void { const b = this.bay[i]!, m = --this.n; this.count[b] = this.count[b]! - 1; if (i === m) return; for (const a of this.all) a[i] = a[m]!; for (let k = 0; k < 4; k++) this.ax[i * 4 + k] = this.ax[m * 4 + k]!; }
  private pose(i: number): void {
    const tr = this.tr, P = tr.P, d = DIMS[this.type[i]!]!, el = this.bays.el[this.bay[i]!]!, at = this.s[i]! - d.overhang, off = this.off(this.bay[i]!, this.type[i]!), A = this.ax, o = i * 4;
    tr.sample(el, at); let q = off + this.e0[i]!; const fx = P[0]! - P[4]! * q, fz = P[2]! + P[3]! * q; tr.sample(el, at - d.wheelbase); q = off + this.e1[i]!; const rx = P[0]! - P[4]! * q, rz = P[2]! + P[3]! * q, l = hypot(fx - rx, fz - rz) || 1, dx = (fx - rx) / l, dz = (fz - rz) / l, back = d.length / 2 - d.overhang;
    A[o] = fx; A[o + 1] = fz; A[o + 2] = fx - dx * d.wheelbase; A[o + 3] = fz - dz * d.wheelbase; this.x[i] = fx - dx * back; this.z[i] = fz - dz * back; this.yaw[i] = Math.atan2(-dx, -dz);
  }

  // ------------------------------------------------------------------------------------------------ to and from the traffic

  /** Vehicle v of the traffic has come to rest at place k of bay b. */
  private take(v: number, b: number, k: number): number {
    const tr = this.tr, P = tr.P, el = this.bays.el[b]!, type = tr.type[v]!, d = DIMS[type]!, off = this.off(b, type), s = tr.odo[v]! - tr.base[v]!, i = this.add(b, k, type, tr.id[v]!, tr.tint[v]!, tr.lampAt[v]!, s);
    tr.sample(el, s - d.overhang); this.e0[i] = -(tr.fx[v]! - P[0]!) * P[4]! + (tr.fz[v]! - P[2]!) * P[3]! - off; tr.sample(el, s - d.overhang - d.wheelbase); this.e1[i] = -(tr.rx[v]! - P[0]!) * P[4]! + (tr.rz[v]! - P[2]!) * P[3]! - off;
    this.dist[i] = tr.dist[v]!; this.steer[i] = tr.steer[v]!; this.rock[i] = tr.rock[v]!; this.brake[i] = 1.2; if (type === VT.Taxi) this.fare[i] = tr.hired[v]!; tr.kill(v); this.pose(i); return i;
  }
  /** Whoever was called to place k of bay b: -2 nobody, -1 still on the way, else where the one who has just stopped there is in these arrays. */
  arrival(b: number, k: number): number {
    const tr = this.tr, v = this.from[b]!; if (v < 0) return -2; if (!tr.alive[v] || tr.id[v] !== this.fromId[b] || !tr.moor[v]) { this.from[b] = -1; return -2; }
    if (tr.moor[v] !== 2 || tr.vel[v]! > 0.03 || tr.berth[v]! - tr.odo[v]! > 0.9) return -1; this.from[b] = -1; return this.take(v, b, k);
  }
  /** Where the one with this id is in these arrays, or -1. */
  find(id: number): number { for (let i = 0; i < this.n; i++) if (this.id[i] === id) return i; return -1; }
  /** Back into the lane, if there is a gap. */
  private merge(i: number): boolean {
    const tr = this.tr, b = this.bay[i]!, el = this.bays.el[b]!, type = this.type[i]!, d = DIMS[type]!, s = this.s[i]!, off = this.off(b, type), D = swingIn(off, d.length); let behind = -1, a = tr.elRear[el]!;
    while (a >= 0 && tr.odo[tr.enV[a]!]! - tr.enBase[a]! < s + 1) { behind = a; a = tr.enAhead[a]!; }
    if (a >= 0) { const w = tr.enV[a]!, gap = tr.odo[w]! - tr.enBase[a]! - tr.len[w]! - s; if (gap + tr.vel[w]! * 3 < D * 0.8) return false; }
    if (behind >= 0) { const w = tr.enV[behind]!; if (s - d.length - (tr.odo[w]! - tr.enBase[behind]!) < 3 + tr.vel[w]! * 3.4) return false; } else if (this.arriving(el, s - d.length, 3.4)) return false;
    if (off > 0 && tr.bikeBeside(el, s - d.length - 2, s + 5, 4)) return false;
    const id = tr.nextId, v = tr.spawn(type, el, s, 0); if (v < 0) return false; tr.nextId = id; // (it is not a new one)
    tr.id[v] = this.id[i]!; tr.tint[v] = this.tint[i]!; tr.lampAt[v] = this.lamp[i]!; tr.dist[v] = this.dist[i]!; tr.hired[v] = this.fare[i] || 1; const o = i * 4; tr.leave(v, off + this.e0[i]!, D, this.ax[o]!, this.ax[o + 1]!, this.ax[o + 2]!, this.ax[o + 3]!, this.steer[i]!); this.gone[b] = v; this.goneId[b] = tr.id[v]!; this.drop(i); return true;
  }
  /** Room at bay b in front of arc length s until the rear of the one who left last, as long as part of it is still at the kerb. */
  private clear(b: number, s: number): number {
    const tr = this.tr, v = this.gone[b]!; if (v < 0) return NEVER; const q = tr.odo[v]! - tr.base[v]! - tr.len[v]!;
    if (!tr.alive[v] || tr.id[v] !== this.goneId[b] || tr.el[v] !== this.bays.el[b] || q > this.bays.s[b]! + 6) { this.gone[b] = -1; return NEVER; } return q - s;
  }
  /** Is somebody about to turn into lane el and be at arc length s within so many seconds? */
  private arriving(el: number, s: number, time: number): boolean {
    const n = this.net, tr = this.tr;
    for (let k = n.inS[el]!; k < n.inS[el + 1]!; k++) { const c = n.inL[k]!; for (let e = tr.elFront[c]!; e >= 0; e = tr.enBehind[e]!) { const w = tr.enV[e]!; if (tr.el[w] === c && n.len[c]! - (tr.odo[w]! - tr.enBase[e]!) + s < 3 + Math.max(4, tr.vel[w]!) * time) return true; } }
    return false;
  }
  /** Somebody of this kind in the lane beside bay b, or about to turn into it, who can still pull in at arc length s: slot in Traffic or -1. */
  passing(b: number, s: number, type: number, D: number): number {
    const n = this.net, tr = this.tr, el = this.bays.el[b]!; let hit = -1;
    const look = (on: number, add: number): void => { for (let e = tr.elFront[on]!; e >= 0 && hit < 0; e = tr.enBehind[e]!) { const w = tr.enV[e]!; if (tr.type[w] !== type || tr.el[w] !== on || tr.moor[w] || tr.warn[w] || tr.latA[w] !== 0 || tr.enGhost[e] || (on !== el && tr.route[w * 4] !== el)) continue; const left = s + add - (tr.odo[w]! - tr.enBase[e]!), V = tr.vel[w]!; if (left > D + 4 + Math.max(0, V * V - 18) / 3 && left < 95) hit = w; } };
    look(el, 0); for (let k = n.inS[el]!; k < n.inS[el + 1]! && hit < 0; k++) { const c = n.inL[k]!; if (n.kind[c] === CONN) look(c, n.len[c]!); } return hit;
  }
  /** Tell vehicle v to come to place k of bay b. */
  call(v: number, b: number, k: number): void {
    const tr = this.tr, c = this.ctx, el = this.bays.el[b]!, off = this.off(b, tr.type[v]!) + this.hug(b, k), on = tr.el[v]!, far = hypot(tr.x[v]! - c.x, tr.z[v]! - c.z);
    if (tr.type[v] === VT.Taxi && (tr.hired[v] ? far > 20 : far > 60 && this.rnd.next() < 0.5)) tr.hired[v] = this.seat(b); // (so that whoever gets out is the one who sat there; from far away nobody sees that change)
    tr.moorAt(v, this.spot(b, k) - (tr.odo[v]! - tr.base[v]!) + (on === el ? 0 : this.net.len[on]!), off, swingIn(off, tr.len[v]!)); this.from[b] = v; this.fromId[b] = tr.id[v]!;
  }

  // ------------------------------------------------------------------------------------------------ taxis

  /** Taxis that should stand in line now. */
  private wanted(b: number): number { const q = this.bays.taxis[b]!; return Math.max(q > 3 ? 1 : 0, Math.round(q * at24(LINE, this.ctx.hour) * (0.8 + 0.2 * Math.sin(this.ctx.clock / 97 + b * 2.4)))); }
  private rank(b: number, dt: number): void {
    const c = this.ctx, tr = this.tr, want = this.wanted(b), n = this.count[b]!, el = this.bays.el[b]!, v = this.arrival(b, n) === -1 ? this.from[b]! : -1;
    if ((this.wait[b] = this.wait[b]! - dt) > 0) return; this.wait[b] = 0.4;
    if (v < 0 && n < want && this.n < CAP - 8) {
      const s = this.spot(b, n), T = DIMS[VT.Taxi]!, off = this.off(b, VT.Taxi), q = this.settled(b) ? this.passing(b, s, VT.Taxi, swingIn(off, T.length)) : -1; if (q >= 0) { this.call(q, b, n); return; }
      tr.sample(el, s - 3); if (this.settled(b) && this.rnd.next() < 0.1 && c.hidden(tr.P[0]!, tr.P[2]!, 45, 430) && !this.covered(b, n)) this.one(b, n); return;
    }
    // somebody gets in: more often where many people arrive
    if (n >= want - (want > 2 ? 1 : 0) && n > 0 && v < 0) for (let i = 0; i < this.n; i++) if (this.bay[i] === b && !this.place[i] && this.doing[i] === DO.Stand && this.v[i] === 0 && !this.fare[i]) { const how = this.hail ? this.hail(b, i) : 0; if (how === 2) { this.wait[b] = 2.5 + 3 * this.rnd.next(); break; } if (!how) { this.doing[i] = DO.Go; this.t[i] = 2 + 2 * this.rnd.next(); } this.wait[b] = (this.bays.taxis[b]! > 3 ? this.rnd.range(40, 100) : this.rnd.range(90, 220)) / Math.max(0.3, at24(LINE, c.hour)); break; }
  }
  /** Does everybody in line stand where they belong? */
  private settled(b: number): boolean { for (let i = 0; i < this.n; i++) if (this.bay[i] === b && (this.v[i]! > 0 || this.spot(b, this.place[i]!) - this.s[i]! > 0.5)) return false; return true; }
  /** Does something of the visitor's stand on that place (own.ts)? */
  covered(b: number, k: number, type: number = VT.Taxi): boolean { const own = this.tr.own; if (!own?.list.length) return false; const P = this.tr.P, d = DIMS[type]!, o = this.off(b, type) + this.hug(b, k); for (let m = 0.4; m < d.length; m += 1) { this.tr.sample(this.bays.el[b]!, this.spot(b, k) - m); if (own.near(P[0]! - P[4]! * o, P[2]! + P[3]! * o, P[1]!, 4) < d.width / 2 + 0.3) return true; } return false; }
  /** A taxi, or another vehicle, that has been standing there all along. */
  one(b: number, k: number, type: number = VT.Taxi): number { const r = this.rnd, i = this.add(b, k, type, this.tr.nextId++, r.next(), r.next(), this.spot(b, k) + r.range(-0.35, 0.25)), h = this.hug(b, k); this.e0[i] = h + r.range(-0.1, 0.08); this.e1[i] = h + r.range(type === VT.Taxi ? -0.05 : -0.1, 0.08); this.pose(i); return i; }

  // ------------------------------------------------------------------------------------------------ frame

  /** Everything within reach as if it had been going on for hours. */
  fill(): void { this.n = 0; this.on.fill(0); this.count.fill(0); this.from.fill(-1); this.gone.fill(-1); for (let b = 0; b < this.bays.n; b++) this.enter(b, true); this.beside(); }
  /** Start looking after a place, or stop. */
  private enter(b: number, now: boolean): void {
    const c = this.ctx, tr = this.tr; tr.sample(this.bays.el[b]!, this.bays.s[b]!); const d = hypot(tr.P[0]! - c.cx, tr.P[2]! - c.cz);
    if (!this.on[b] && d < REACH && (now || d > 240 || c.hidden(tr.P[0]!, tr.P[2]!, 60, 240))) { this.on[b] = 1; this.wait[b] = this.rnd.range(5, 60); for (let k = 0, n = this.bays.taxis[b] ? this.wanted(b) : 0; k < n && this.n < CAP && !this.covered(b, k); k++) this.one(b, k); }
    else if (this.on[b] && d > REACH + 40) { this.on[b] = 0; for (let i = this.n - 1; i >= 0; i--) if (this.bay[i] === b) this.drop(i); const v = this.from[b]!; if (v >= 0 && tr.alive[v] && tr.id[v] === this.fromId[b]) tr.unmoor(v); this.from[b] = -1; }
  }
  update(dt: number): void {
    const c = this.ctx, B = this.bays, r = this.rnd; for (let b = c.frame % 20; b < B.n; b += 20) this.enter(b, false);
    for (let b = 0; b < B.n; b++) if (this.on[b] && B.taxis[b]) this.rank(b, dt);
    for (let i = this.n - 1; i >= 0; i--) {
      const b = this.bay[i]!, D = DIMS[this.type[i]!]!; this.rock[i] = this.rock[i]! * Math.exp(-4 * dt); this.brake[i] = Math.max(0, this.brake[i]! - dt);
      if (this.doing[i] === DO.Go) {
        if ((this.t[i] = this.t[i]! - dt) > 0 || this.place[i]) continue;
        if (this.merge(i)) { for (let j = 0; j < this.n; j++) if (this.bay[j] === b) { this.place[j] = this.place[j]! - 1; this.t[j] = 0.7 + 0.9 * r.next(); } } else this.t[i] = 0.25; continue;
      }
      if (this.doing[i] === DO.Fare) continue;
      // move up when the one ahead has
      const goal = this.spot(b, this.place[i]!) - this.s[i]!; let V = this.v[i]!; if (V === 0 && goal < 0.6) continue;
      let gap = this.clear(b, this.s[i]!); for (let j = 0; j < this.n; j++) if (j !== i && this.bay[j] === b && this.place[j] === this.place[i]! - 1) gap = this.s[j]! - DIMS[this.type[j]!]!.length - this.s[i]!;
      if (V === 0 && (gap < 2.6 || (this.t[i] = this.t[i]! - dt) > 0)) continue;
      const way = Math.min(goal, gap - 1), top = Math.min(2.4, Math.sqrt(2 * 0.7 * Math.max(0, way))), was = V; V = clamp(top, V - 1.8 * dt, V + 0.9 * dt); if (way < 0.02 || V < 0.01) V = 0; this.v[i] = V; if (V < was) this.brake[i] = 0.5;
      const step = V * dt; this.s[i] = this.s[i]! + step; this.dist[i] = this.dist[i]! + step; const q = Math.exp(-step / 2.5), h = this.hug(b, this.place[i]!); this.e0[i] = h + (this.e0[i]! - h) * q; this.e1[i] = h + (this.e1[i]! - h) * Math.exp(-step / (2.5 + D.wheelbase)); this.steer[i] = this.steer[i]! * q; this.pose(i); if (V === 0) this.t[i] = 0.7 + 0.9 * r.next();
    }
    if (c.frame % 15 === 0) this.beside();
  }
  /** Tell those who drive past how much room there is. */
  private beside(): void {
    const tr = this.tr, B = this.bays; for (let b = 0; b < B.n; b++) tr.byOff[B.el[b]! * 2] = tr.byOff[B.el[b]! * 2 + 1] = 0;
    for (let i = 0; i < this.n; i++) {
      const b = this.bay[i]!, d = DIMS[this.type[i]!]!, off = this.off(b, this.type[i]!), k = B.el[b]! * 2 + (off > 0 ? 1 : 0), sg = Math.sign(off), s = this.s[i]!;
      const inner = Math.abs(off) - d.width / 2 - Math.max(0, -this.e0[i]! * sg, (0.35 * this.e0[i]! - 1.35 * this.e1[i]!) * sg); if (inner > 2.6) continue; // (not everybody stands quite straight)
      if (tr.byOff[k] === 0) { tr.byOff[k] = inner; tr.byS0[k] = s - d.length; tr.byS1[k] = s; } else { tr.byOff[k] = Math.min(tr.byOff[k]!, inner); tr.byS0[k] = Math.min(tr.byS0[k]!, s - d.length); tr.byS1[k] = Math.max(tr.byS1[k]!, s); }
    }
  }
  /** Adds what stands at the kerb to the vehicles on show. */
  write(o: VehicleState, at: number, max: number): number {
    const c = this.ctx;
    for (let i = 0; i < this.n && at < max; i++, at++) {
      const t = this.type[i]!; o.id[at] = this.id[i]!; o.type[at] = t; o.x[at] = this.x[i]!; o.y[at] = 0; o.z[at] = this.z[i]!; o.yaw[at] = this.yaw[i]!; o.pitch[at] = 0; o.rock[at] = this.rock[i]!; o.roll[at] = 0; o.speed[at] = this.v[i]!; o.dist[at] = this.dist[i]!; o.steer[at] = this.steer[i]!; o.tint[at] = this.tint[i]!;
      let l = this.lights[i]! | (this.brake[i]! > 0 ? LIGHT.Brake : 0); if (this.doing[i] === DO.Go) l |= this.bays.kerb[this.bay[i]!]! > 0 ? LIGHT.Left : LIGHT.Right; else if (t === VT.Taxi && !this.fare[i]) l |= LIGHT.Sign; if ((this.doing[i] === DO.Go || this.v[i]! > 0) && c.dim > 0.12 + this.lamp[i]! * 0.5) l |= LIGHT.Head; o.lights[at] = l; o.flags[at] = this.flags[i]! | SEATED[this.fare[i]!]!;
    }
    return at;
  }
}
