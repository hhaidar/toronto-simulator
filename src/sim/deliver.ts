/**
 * Deliveries. A van or a truck pulls up at a loading bay and puts its hazard lights on; the driver gets out on the side of the kerb (the movement of a passenger of a taxi, see shared/cab.ts), opens the back,
 * carries parcels one by one to shops nearby that are open, shuts the back, gets in again and drives on. The vehicle comes out of the traffic and stands
 * at the kerb as a taxi does (kerb.ts); the driver is one of the people (peds.ts) and is sent from one place to the next here.
 */
import { BOARD, DOOR, TRUCK_SEAT, VAN_SEAT } from '../shared/cab.ts';
import { swingIn } from './bays.ts';
import type { Ctx } from './ctx.ts';
import { at24, rounds } from './demand.ts';
import { isOpen, type Doors } from './doors.ts';
import type { Entries } from './entries.ts';
import { DO, type Kerb } from './kerb.ts';
import { KERB_Y, PASS, type Peds } from './peds.ts';
import { DIMS, LIGHT, PARCELS, VFLAG, VT } from './types.ts';
import { Rand, clamp, hypot, lerp, smooth, wrap } from './util.ts';

/** Deliveries at once, how far from the camera they begin, and metres between two of them. */
const MAX = 5, NEAR = 235, APART = 42;
/** How much is delivered at each hour. */
const ROUNDS = [0, 0, 0, 0, 0, 0.1, 0.4, 0.8, 1, 1, 1, 1, 0.95, 0.9, 0.9, 0.85, 0.75, 0.6, 0.42, 0.3, 0.2, 0.1, 0, 0] as const;
/** What happens one after the other. */
const S = {
  Free: 0, /** the vehicle has been called and is on its way */ Come: 1, /** it has stopped */ Stop: 2, /** gets out of the cabin */ Out: 3, /** along the kerb to the rear corner */ Along: 4, /** round it */ Behind: 5, Unlock: 6, Swing: 7,
  /** up to the hold, takes something out, turns round */ Reach: 8, Take: 9, Lift: 10, Turn: 11, /** over the kerb and to a shop */ Kerb: 12, Carry: 13, Enter: 14, Shop: 15, Leave: 16, Return: 17, /** the next one */ Again: 18,
  /** or that was all: shuts the back */ Round: 19, Lock: 20, Shut: 21, Corner: 22, /** to the cabin, up to its door, turns to it, gets in */ Home: 23, Step: 24, Face: 25, In: 26, Settle: 27, /** looks for a gap in the traffic */ Go: 28,
} as const;
/** Places that the driver is sent to: beside the cabin door, just before that, ... */
const TO = { Cab: 0, Near: 1, Corner: 2, Behind: 3, Hold: 4, Front: 5 } as const;
/**
 * The seat beside the driver's; metres from the rear bumper to where one stands to open the back (clear of the doors) and to take something out; how
 * far to the side of the middle that is; how far back the driver steps onto the kerb, best first. The parcels stand on the floor at that height, so far in from the bumper,
 * so many on top of one another, and the next pile as far to the side.
 */
const VAN = { seat: VAN_SEAT, back: 1.3, hold: 0.3, side: 0.12, corner: [1.25, 1.7, 1, 2.1], floor: 0.655, deep: 0.31, high: 3, next: 0 }, TRUCK = { seat: TRUCK_SEAT, back: 0.95, hold: 0.32, side: 0.42, corner: [0.8, 1.3, 0.4, 1.8], floor: 1.13, deep: 0.4, high: 2, next: -0.62 };
/** Steps per second with empty hands and with a parcel, metres per second. */ const FAST = 1.5, SLOW = 1.22;
const HAZARD = LIGHT.Left | LIGHT.Right;

export class Deliveries {
  /** S */ readonly step = new Uint8Array(MAX); readonly bay = new Int16Array(MAX); /** Id of the vehicle. */ readonly car = new Uint32Array(MAX);
  /** The driver: id and looks (0 until somebody has seen them), place in the list of people, and whether they are out on the street now. */ readonly man = new Uint32Array(MAX); private readonly look = new Float32Array(MAX); private readonly at = new Int32Array(MAX); readonly out = new Uint8Array(MAX);
  /** Seconds until something happens, since the last step, and that the way to the next place may take before the driver stops being polite. */ private readonly t = new Float32Array(MAX); private readonly age = new Float32Array(MAX); private readonly due = new Float32Array(MAX);
  /** Parcels still in the hold, the one that the driver is after or carries, and the door it is for. */ readonly left = new Uint8Array(MAX); readonly now = new Uint8Array(MAX); readonly door = new Int32Array(MAX);
  /** Where the driver steps onto the sidewalk behind the vehicle, and how far in front of the door they stop. */ private readonly cx = new Float32Array(MAX); private readonly cz = new Float32Array(MAX); private readonly gap = new Float32Array(MAX); /** See Entries.lead. */ private readonly stage = new Uint8Array(MAX);
  /** Which way one faces the cabin door, and how high the ground is beside it and a step closer to the vehicle, from the sidewalk. */ private readonly turn = new Float32Array(MAX); private readonly g0 = new Float32Array(MAX); private readonly g1 = new Float32Array(MAX);
  private readonly rnd: Rand; private wait = 0; private idle = 0;
  /** Middle of every bay's first place, when it may be used again, and the bays of interest at the moment. */ private readonly bx: Float32Array; private readonly bz: Float32Array; private readonly rest: Float64Array; private readonly list: Int16Array; private readonly far: Float32Array; private n = 0; private want = 0;
  /** Point on the ground, see place(), and a parcel. */ private X = 0; private Z = 0; private readonly q = [0, 0, 0, 0];

  readonly doors: Doors;
  constructor(readonly kerb: Kerb, readonly entries: Entries, readonly folk: Peds, readonly ctx: Ctx, seed: number) {
    this.doors = entries.doors; this.rnd = new Rand(seed ^ 0x51c3); const B = kerb.bays, tr = kerb.tr; this.bx = new Float32Array(B.n); this.bz = new Float32Array(B.n); this.rest = new Float64Array(B.n); this.list = new Int16Array(B.n); this.far = new Float32Array(B.n);
    for (let b = 0; b < B.n; b++) { tr.sample(B.el[b]!, B.s[b]! - 3); this.bx[b] = tr.P[0]!; this.bz[b] = tr.P[2]!; }
  }

  // ------------------------------------------------------------------------------------------------ where and when

  /** See SideStreets.goodsAt. */
  private goods(b: number): 0 | 1 | 2 { const tr = this.kerb.tr; return tr.side.goodsAt(tr.net.edge[this.kerb.bays.el[b]!]!); }
  private isOpen(d: number): boolean { return isOpen(this.doors, d, this.ctx.hour); }
  /** A shop near bay b that takes something in now, rather a close one, or -1. */
  private shop(b: number): number {
    const B = this.kerb.bays, R = this.rnd; let hit = -1, sum = 0; for (let q = B.doorS[b]!, w = 1; q < B.doorS[b + 1]!; q++, w *= 0.62) if (this.isOpen(B.doorL[q]!)) { sum += w; if (R.next() * sum < w) hit = B.doorL[q]!; } return hit;
  }
  /** Bays near the camera where something could be delivered now, and how many deliveries there should be. */
  private survey(): void {
    const B = this.kerb.bays, c = this.ctx; let all = 0; this.n = 0;
    for (let b = 0; b < B.n; b++) {
      if (B.taxis[b] || !this.kerb.on[b] || hypot(this.bx[b]! - c.cx, this.bz[b]! - c.cz) > NEAR || !this.goods(b)) continue; let open = false; for (let q = B.doorS[b]!; q < B.doorS[b + 1]! && !open; q++) open = this.isOpen(B.doorL[q]!); if (!open) continue; all++;
      if (this.kerb.count[b] || this.kerb.from[b]! >= 0 || this.rest[b]! > c.clock) continue; let near = false; for (let k = 0; k < MAX && !near; k++) near = this.step[k] !== S.Free && hypot(this.bx[this.bay[k]!]! - this.bx[b]!, this.bz[this.bay[k]!]! - this.bz[b]!) < APART; if (near) continue;
      // rather close to the camera, but not always the closest
      const w = (hypot(this.bx[b]! - c.cx, this.bz[b]! - c.cz) + 25) * (0.35 + this.rnd.next()); let q = this.n++; for (; q > 0 && this.far[q - 1]! > w; q--) { this.list[q] = this.list[q - 1]!; this.far[q] = this.far[q - 1]!; } this.list[q] = b; this.far[q] = w;
    }
    this.want = Math.min(MAX - 1, Math.round(Math.min(4.2, 0.7 + 0.32 * all) * at24(ROUNDS, c.hour) * rounds(c) + 0.15));
  }
  private begin(): void {
    const K = this.kerb, B = K.bays, c = this.ctx, R = this.rnd; this.survey(); let on = 0, k = -1; for (let q = 0; q < MAX; q++) if (this.step[q] === S.Free) k = q; else on++;
    if (on >= this.want || k < 0 || !this.n) { this.idle = 0; return; } this.idle += 0.5 * (this.want - on);
    // whoever is just about to pass by has something to deliver here
    for (let q = 0; q < this.n; q++) {
      const b = this.list[q]!; for (const type of this.goods(b) < 2 ? [VT.Van] : R.next() < 0.5 ? [VT.Van, VT.BoxTruck] : [VT.BoxTruck, VT.Van]) {
        const L = DIMS[type]!.length; if (L > B.long[b]! + 0.01) continue; const v = K.passing(b, B.s[b]!, type, swingIn(K.off(b, type), L)); if (v < 0) continue; K.call(v, b, 0); this.step[k] = S.Come; this.bay[k] = b; this.idle = 0; return;
      }
    }
    // nobody is: then one that has been there for a while, where the player cannot see it appear
    if (this.idle > 40) for (let q = 0; q < this.n; q++) { const b = this.list[q]!; if (c.hidden(this.bx[b]!, this.bz[b]!, 45, 430)) { this.settled(k, b, 1 + 20 * R.next()); this.idle = 0; return; } }
  }
  /** A delivery that has been going on for a while: the driver is in a shop and comes out in `t` seconds. */
  private settled(k: number, b: number, t: number): void { const R = this.rnd, v = this.kerb.one(b, 0, this.kerb.bays.long[b]! > 7 && R.next() < 0.6 && this.goods(b) === 2 ? VT.BoxTruck : VT.Van); this.stop(k, b, v); this.kerb.flags[v] = VFLAG.Empty | VFLAG.Open; this.left[k] = R.int(this.kerb.type[v] === VT.BoxTruck ? 4 : 3); this.go(k, S.Shop, t); this.door[k] = this.shop(b); }
  /** Vehicle v of the kerb stands at bay b now. */
  private stop(k: number, b: number, v: number): void {
    const K = this.kerb, R = this.rnd, truck = K.type[v] === VT.BoxTruck; this.bay[k] = b; this.car[k] = K.id[v]!; this.man[k] = this.out[k] = 0; this.look[k] = this.now[k] = 0; K.lights[v] = HAZARD; this.left[k] = truck ? 2 + R.int(3) : 1 + R.int(3); this.door[k] = -1; this.go(k, S.Stop, R.range(1, 2.4)); this.corner(k, v); // (once more when it does not move up any further)
  }
  /** As if it had been going on all day. */
  fill(): void { this.step.fill(0); this.out.fill(0); this.rest.fill(0); this.idle = 0; this.wait = 0.5; for (let q = 0; q < MAX; q++) { this.survey(); if (q >= this.want || !this.n) break; this.settled(q, this.list[0]!, 30 * this.rnd.next()); } }

  // ------------------------------------------------------------------------------------------------ places

  /** A point beside vehicle v: metres to the side of the kerb and behind its middle, in X and Z. */
  private beside(k: number, v: number, side: number, back: number): void { const K = this.kerb, r = side * Math.sign(K.bays.kerb[this.bay[k]!]!), yaw = K.yaw[v]!, s = Math.sin(yaw), c = Math.cos(yaw); this.X = K.x[v]! + c * r + s * back; this.Z = K.z[v]! - s * r + c * back; }
  /** What parcel n of delivery k is (they count from 1, big ones below; the last goes first), and where it stands: metres to the right of the middle of the vehicle, height of its lower side, metres behind the middle. Nothing without a vehicle at the kerb. */
  parcel(k: number, n: number, out: number[]): boolean {
    const K = this.kerb, v = this.step[k]! > S.Come ? K.find(this.car[k]!) : -1; if (v < 0) return false; const truck = K.type[v] === VT.BoxTruck, A = truck ? TRUCK : VAN, level = (n - 1) % A.high; let y = A.floor;
    for (let q = n - level; q <= n; q++) { const l = (q - 1) % A.high, dice = (Math.imul(this.car[k]! * 8 + q, 2654435761) >>> 0) / 4294967296; if (l) y += PARCELS[out[0]!]![1]; out[0] = l === 0 ? (dice < 0.6 ? 3 : 2) : l === 1 ? (dice < 0.4 ? 2 : dice < 0.75 ? 1 : 4) : dice < 0.5 ? 1 : 4; }
    out[1] = Math.sign(K.bays.kerb[this.bay[k]!]!) * (A.side + (n > A.high ? A.next : 0)); out[2] = y; out[3] = DIMS[K.type[v]!]!.length / 2 - A.deep; return true;
  }
  /** The delivery whose driver has this id, or -1. */
  by(id: number): number { for (let k = 0; k < MAX; k++) if (this.out[k] && this.man[k] === id) return k; return -1; }
  /** A free spot on the sidewalk by the rear corner of the vehicle. */
  private corner(k: number, v: number): void {
    const w = this.folk.w, D = DIMS[this.kerb.type[v]!]!, A = this.kerb.type[v] === VT.BoxTruck ? TRUCK : VAN, clear = (r: number): boolean => { for (const [a, b] of [[0, 0], [0.25, 0], [-0.25, 0], [0, 0.25], [0, -0.25]] as const) if (w.net.road.at(this.X + a, this.Z + b) || w.noGo.at(this.X + a, this.Z + b)) return false; return !w.bump(this.X, this.Z, r); };
    for (const side of [0.55, 0.8, 1.1, 1.5]) for (const back of A.corner) { this.beside(k, v, D.width / 2 + 0.28 + side, D.length / 2 + back); if (clear(0.34)) { this.cx[k] = this.X; this.cz[k] = this.Z; return; } }
    this.beside(k, v, D.width / 2 + 0.95, D.length / 2 + A.corner[0]!); this.cx[k] = this.X; this.cz[k] = this.Z;
  }
  private place(k: number, v: number, to: number): void {
    const K = this.kerb, truck = K.type[v] === VT.BoxTruck, D = DIMS[K.type[v]!]!, A = truck ? TRUCK : VAN;
    if (to === TO.Corner) { this.X = this.cx[k]!; this.Z = this.cz[k]!; } else if (to === TO.Front) this.front(k, this.gap[k]!, false);
    else if (to <= TO.Near) this.beside(k, v, A.seat.at[0] + 0.42 * to, A.seat.at[1] + 0.42 * to); else this.beside(k, v, A.side + (this.now[k]! > A.high ? A.next : 0), D.length / 2 + (to === TO.Behind ? A.back : A.hold));
  }
  /** So far in front of the door. */
  private front(k: number, m: number, out: boolean): void { const E = this.entries; E.place(this.door[k]!, m, out); this.X = E.X; this.Z = E.Z; }
  /** The driver of k (place i in the list of people) sets out for the next place. */
  private send(k: number, i: number, v: number, next: number, to: number, how: number): void { this.place(k, v, to); const F = this.folk, v0 = F.load[i] ? SLOW : FAST; F.send(i, this.X, this.Z, how, v0); this.due[k] = 9 + (1.5 * F.left(i)) / v0; this.go(k, next, 0); }
  private go(k: number, next: number, t: number): void { this.step[k] = next; this.t[k] = t; this.age[k] = 0; }

  // ------------------------------------------------------------------------------------------------ one after the other

  /** Works out how one stands beside the cabin door. Is somebody else there, or the player? */
  private taken(k: number, v: number, but: number): boolean {
    const K = this.kerb, c = this.ctx, road = this.folk.w.net.road, at = (K.type[v] === VT.BoxTruck ? TRUCK : VAN).seat.at; this.beside(k, v, at[0] - 0.1, at[1]); this.g1[k] = road.at(this.X, this.Z) ? -KERB_Y : 0; this.place(k, v, TO.Cab); this.g0[k] = road.at(this.X, this.Z) ? -KERB_Y : 0; this.turn[k] = wrap(K.yaw[v]! + BOARD.turn * this.side(k));
    return this.folk.crowded(this.X, this.Z, 0.5, this.folk.n, but) || (c.playerOn && hypot(c.px - this.X, c.pz - this.Z) < 0.8);
  }
  /** 1 if the sidewalk is to the right of the vehicle, -1 if it is to the left. */
  private side(k: number): number { return Math.sign(this.kerb.bays.kerb[this.bay[k]!]!); }
  /** The driver beside the cabin door is taken over by the movement. */
  private hold(k: number, i: number, v: number, high: number): void { this.place(k, v, TO.Cab); this.folk.hold(i, this.X, this.Z, this.turn[k]!, this.side(k) < 0); this.folk.y[i] = high; }
  /** Second t of getting in; out is the same thing backwards. The door is open from `from` to `to`. */
  private climb(k: number, i: number, v: number, t: number, from: number, to: number, slam: number, dt: number): void {
    const K = this.kerb, F = this.folk, A = (K.type[v] === VT.BoxTruck ? TRUCK : VAN).seat, m = 1.7 * dt, bit = this.side(k) < 0 ? VFLAG.DoorL : VFLAG.DoorR, open = t > from && t <= to;
    const back = 0.16 * (smooth(1.9, 2.3, t) - smooth(3, 3.5, t)); this.beside(k, v, A.at[0], A.at[1] + back); F.x[i] = this.X; F.z[i] = this.Z; // (or the head would go through the windscreen)
    F.done[i] = clamp(t / BOARD.seconds, 0, 1); const y = KERB_Y + lerp(lerp(this.g0[k]!, this.g1[k]!, smooth(1.05, 1.45, t)), A.lift, smooth(1.95, 2.95, t)); F.y[i] = F.y[i]! + clamp(y - F.y[i]!, -m, m);
    K.flags[v] = open ? K.flags[v]! | bit : K.flags[v]! & ~bit; if (open) { this.beside(k, v, A.leaf[0], A.leaf[1]); F.flaps[F.flapN * 2] = this.X; F.flaps[F.flapN++ * 2 + 1] = this.Z; } else if (Math.abs(t - slam) < dt / 2) { this.beside(k, v, 1, A.at[1] - 0.5); this.ctx.emit('slam', this.X, this.Z); }
  }
  private hire(k: number, x: number, z: number, yaw: number): number { const F = this.folk, i = F.hire(x, z, yaw, this.man[k]!, this.look[k]!); if (i < 0) { this.t[k] = 0.5; return i; } this.man[k] = F.id[i]!; this.look[k] = F.look[i]!; this.at[k] = i; this.out[k] = 1; return i; }
  /** Does the driver still stand on the road? */
  private road(i: number): boolean { const F = this.folk; return F.w.net.road.at(F.x[i]!, F.z[i]!); }
  /** Is nobody else in the doorway? After a while the driver asks them to step aside. */
  private free(k: number, i: number, out: boolean): boolean { const F = this.folk; if (!this.entries.free(this.door[k]!, out)) return false; for (const m of [0.35, 0.8]) { this.front(k, m, out); if (F.crowded(this.X, this.Z, 0.45, F.n, i)) return this.age[k]! > 7; } return true; }
  update(dt: number): void {
    const K = this.kerb, F = this.folk, c = this.ctx, R = this.rnd; if ((this.wait -= dt) <= 0) { this.wait = 0.5; this.begin(); }
    for (let k = 0; k < MAX; k++) {
      const st = this.step[k]!, b = this.bay[k]!; if (st === S.Free) continue;
      if (st === S.Come) { const v = K.arrival(b, 0); if (v === -2) this.step[k] = S.Free; else if (v >= 0) this.stop(k, b, v); continue; }
      const v = K.find(this.car[k]!), i = this.out[k] ? F.find(this.man[k]!, this.at[k]!) : -1; this.at[k] = i;
      if (v < 0) { if (i >= 0) F.dismiss(i); this.step[k] = S.Free; this.rest[b] = c.clock + R.range(120, 300); continue; } // it is back on the road, or too far away to be looked after
      if (this.out[k] && i < 0) { this.out[k] = 0; K.flags[v] = 0; this.go(k, S.Settle, 1); continue; } // (should not happen)
      this.age[k] = this.age[k]! + dt; const late = (this.t[k] = this.t[k]! - dt) <= 0, how = i < 0 ? 0 : F.pass[i]!, near = i >= 0 && !(how & PASS.Stay) && F.left(i) < (how & PASS.On ? (st === S.Turn ? 0.25 : 0.42) : 0.15); if (i >= 0 && !(how & PASS.Stay) && this.age[k]! > this.due[k]!) F.pass[i] = how | PASS.Blind;
      switch (st) {
        case S.Stop: if (late && K.v[v] === 0 && K.bays.s[b]! - K.s[v]! < 0.61) {
          this.corner(k, v); if (this.taken(k, v, -1) && this.age[k]! < 14) break; const j = this.hire(k, this.X, this.Z, this.turn[k]!); if (j < 0) break; this.hold(k, j, v, KERB_Y + (K.type[v] === VT.BoxTruck ? TRUCK : VAN).seat.lift); F.done[j] = 1; K.flags[v] = K.flags[v]! | VFLAG.Empty; this.go(k, S.Out, BOARD.seconds);
        } break;
        case S.Out: this.climb(k, i, v, this.t[k]!, BOARD.open + DOOR, BOARD.shut + DOOR, BOARD.open, dt); if (late) this.send(k, i, v, S.Along, TO.Corner, PASS.On); break;
        case S.Along: if (near) this.send(k, i, v, S.Behind, TO.Behind, PASS.Road); break;
        case S.Behind: case S.Round: if (near) { F.stand(i, K.yaw[v]!); this.go(k, st === S.Behind ? S.Unlock : S.Lock, 0.7); } break;
        case S.Unlock: if (late) { K.flags[v] = K.flags[v]! | VFLAG.Open; this.go(k, S.Swing, R.range(1.5, 2.2)); } break;
        case S.Swing: if (late) { this.now[k] = this.left[k]!; this.send(k, i, v, S.Reach, TO.Hold, PASS.Road); } break;
        case S.Reach: if (near) { F.stand(i, K.yaw[v]!); this.go(k, S.Take, R.range(0.4, 1.1)); } break;
        case S.Take: if (late) { const d = this.door[k]!; if (d < 0 || !this.isOpen(d) || R.next() < 0.45) this.door[k] = this.shop(b); if (this.door[k]! < 0 || !this.parcel(k, this.now[k]!, this.q)) { this.now[k] = 0; this.send(k, i, v, S.Round, TO.Behind, PASS.Road); break; } this.approach(k); F.load[i] = this.q[0]!; this.left[k] = this.now[k]! - 1; this.go(k, S.Lift, 1.65); } break; // (everybody has closed: the rest goes back)
        case S.Lift: if (late) this.send(k, i, v, S.Turn, TO.Behind, PASS.Road | PASS.On); break;
        case S.Turn: if (near) this.send(k, i, v, S.Kerb, TO.Corner, PASS.Road | PASS.On); break;
        case S.Kerb: if (near && !this.road(i)) this.send(k, i, v, S.Carry, TO.Front, PASS.On); break;
        case S.Carry: if (near || how & PASS.Stay) { if (near) { F.stand(i, Math.atan2(this.doors.nx[this.door[k]!]!, this.doors.nz[this.door[k]!]!)); this.go(k, S.Carry, 0); } else if (this.age[k]! > 0.35 && this.free(k, i, false)) { this.entries.start(F, i, this.door[k]!, false); this.stage[k] = 0; this.due[k] = 12; this.go(k, S.Enter, 0); } } break;
        case S.Enter: if ((this.stage[k] = this.entries.lead(F, i, this.door[k]!, false, this.stage[k]!, 0)) > 1) { F.dismiss(i); this.out[k] = 0; this.go(k, S.Shop, R.range(6, 18)); } break;
        case S.Shop: if (late) { if (this.door[k]! < 0) { K.flags[v] = 0; this.go(k, S.Settle, 1); break; } this.approach(k); if (!this.free(k, -1, true)) break; const E = this.entries, d = this.door[k]!, o = this.doors; E.inside(d); if (this.hire(k, E.X, E.Z, Math.atan2(-o.nx[d]!, -o.nz[d]!)) < 0) break; F.pace[this.at[k]!] = FAST; E.start(F, this.at[k]!, d, true); this.stage[k] = 0; this.due[k] = 12; this.go(k, S.Leave, 0); } break;
        case S.Leave: if ((this.stage[k] = this.entries.lead(F, i, this.door[k]!, true, this.stage[k]!, this.gap[k]!)) > 1) this.send(k, i, v, S.Return, TO.Corner, PASS.On); break;
        case S.Return: if (near) { this.now[k] = this.left[k]!; if (this.left[k]) this.send(k, i, v, S.Again, TO.Behind, PASS.Road | PASS.On); else this.send(k, i, v, S.Round, TO.Behind, PASS.Road); } break;
        case S.Again: if (near) this.send(k, i, v, S.Reach, TO.Hold, PASS.Road); break;
        case S.Lock: if (late) { K.flags[v] = K.flags[v]! & ~VFLAG.Open; this.go(k, S.Shut, R.range(1.7, 2.3)); } break;
        case S.Shut: if (late) { if (K.type[v] === VT.Van) { const m = DIMS[VT.Van]!.length / 2; c.emit('slam', K.x[v]! + Math.sin(K.yaw[v]!) * m, K.z[v]! + Math.cos(K.yaw[v]!) * m); } this.send(k, i, v, S.Corner, TO.Corner, PASS.Road | PASS.On); } break;
        case S.Corner: if (near && !this.road(i)) this.send(k, i, v, S.Home, TO.Near, PASS.On); break;
        case S.Home: if (near && (!this.taken(k, v, i) || this.age[k]! > this.due[k]!)) { this.send(k, i, v, S.Step, TO.Cab, PASS.Road | PASS.Blind | (this.g0[k] ? 0 : PASS.High)); F.pace[i] = 0.95; } break;
        case S.Step: if (near) { F.stand(i, this.turn[k]!); this.go(k, S.Face, 0.2); } break;
        case S.Face: { // the last centimetres while turning
          this.place(k, v, TO.Cab); const m = 0.25 * dt; F.x[i] = F.x[i]! + clamp(this.X - F.x[i]!, -m, m); F.z[i] = F.z[i]! + clamp(this.Z - F.z[i]!, -m, m); if (late && Math.abs(wrap(this.turn[k]! - F.yaw[i]!)) < 0.05 && F.left(i) < (this.age[k]! < 3 ? 0.005 : 0.03)) { this.hold(k, i, v, F.y[i]!); F.done[i] = 0; this.go(k, S.In, 0); } break;
        }
        case S.In: { const t = this.age[k]!; this.climb(k, i, v, t, BOARD.open, BOARD.shut, BOARD.shut + DOOR, dt); if (t > BOARD.shut + DOOR) K.flags[v] = 0; if (t >= BOARD.seconds) { F.dismiss(i); this.out[k] = 0; this.go(k, S.Settle, R.range(1.2, 2.8)); } break; }
        case S.Settle: if (late) { K.lights[v] = 0; K.doing[v] = DO.Go; K.t[v] = R.range(1, 2.2); this.go(k, S.Go, 0); } break;
      }
    }
  }
  /** How far in front of the door there is room to stand. */
  private approach(k: number): void { const w = this.folk.w; let g = 0.75; for (const m of [0.75, 1, 0.55, 1.3]) { this.front(k, m, false); if (!w.bump(this.X, this.Z, 0.28)) { g = m; break; } } this.gap[k] = g; }
}
