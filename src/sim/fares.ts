/**
 * Who takes a taxi. Now and then somebody walking by, or a guest from the hotel, makes for the first car of a rank, opens the rear door, gets in and is
 * driven off; and a taxi that comes to the rank with a passenger lets them out first. Where nobody is looking the cars just leave (kerb.ts). The
 * movement is one clip of the crowd, `board`, forwards or backwards; the door of the car keeps time with it, see shared/cab.ts.
 */
import { BOARD, DOOR } from '../shared/cab.ts';
import { PLACES, straight } from './bays.ts';
import type { Ctx } from './ctx.ts';
import type { Entries } from './entries.ts';
import { DO, type Kerb } from './kerb.ts';
import { PASS, type Peds } from './peds.ts';
import { adult, purpose } from './purpose.ts';
import { VFLAG } from './types.ts';
import { PULL } from './walk.ts';
import { Rand, clamp, hypot, wrap } from './util.ts';

/** Passengers at once, how far from the camera one still sees them, how far somebody walks to a taxi, and how far a hotel is from its rank at most. */
const MAX = 4, SEEN = 150, WALK = 26, NEAR = 50;
/** What happens one after the other. */
const S = {
  Free: 0, /** out through the door of the hotel */ Leave: 1, /** along the sidewalk */ Come: 2, /** up to the car, turns to its door */ Step: 3, Face: 4, /** gets in */ In: 5,
  /** the car has stopped, and somebody pays */ Pay: 6, /** gets out */ Out: 7, /** to the hotel, and in */ Home: 8, Enter: 9,
} as const;
/** So far before the door of a hotel one turns to it. */ const FRONT = 0.9;
/** Where one comes from on the last metre, from the place beside the door: metres away from the car and to its back, best first. */
const FROM = [[0.42, 0.42], [0.6, 0], [0.3, 0.75], [0.6, -0.4]] as const;

export class Fares {
  /** S */ readonly step = new Uint8Array(MAX); /** Ids of the car and of the passenger, and where the latter was in the list last. */ readonly car = new Uint32Array(MAX); readonly man = new Uint32Array(MAX); private readonly at = new Int32Array(MAX);
  /** Seconds of the movement, or until something happens; since the last step; that the way may take. */ private readonly t = new Float32Array(MAX); private readonly age = new Float32Array(MAX); private readonly due = new Float32Array(MAX);
  /** Beside the car door, which way one faces there, the place just before that, and the hotel door that somebody is on the way to. */ private readonly px = new Float64Array(MAX); private readonly pz = new Float64Array(MAX); private readonly turn = new Float32Array(MAX); private readonly ax = new Float64Array(MAX); private readonly az = new Float64Array(MAX); private readonly door = new Int32Array(MAX); /** See Entries.lead. */ private readonly stage = new Uint8Array(MAX);
  /** Per bay: a hotel that its taxis are for, or -1, and how often nobody was found in a row. */ private readonly hotel: Int32Array; private readonly none: Uint8Array; private readonly rnd: Rand; private X = 0; private Z = 0;

  constructor(readonly kerb: Kerb, readonly entries: Entries | null, readonly folk: Peds, readonly ctx: Ctx, seed: number) {
    const B = kerb.bays, tr = kerb.tr, doors = entries?.doors; this.rnd = new Rand(seed ^ 0x2c7b); this.hotel = new Int32Array(B.n).fill(-1); this.none = new Uint8Array(B.n); kerb.hail = (b, v) => this.hail(b, v);
    for (let b = 0; b < B.n; b++) {
      if (!B.taxis[b] || !doors) continue; let near = NEAR; tr.sample(B.el[b]!, B.s[b]! - 4); const m = Math.abs(B.kerb[b]!) + 1, sg = Math.sign(B.kerb[b]!), x = tr.P[0]! - tr.P[4]! * m * sg, z = tr.P[2]! + tr.P[3]! * m * sg;
      for (let d = 0; d < doors.n; d++) if (doors.hotel[d]) { this.front(d); const q = hypot(this.X - x, this.Z - z); if (q < near && straight(folk.w, this.X, this.Z, x, z)) { near = q; this.hotel[b] = d; } }
    }
  }
  /** Before door d. */
  private front(d: number): void { const E = this.entries!; E.place(d, FRONT, true); this.X = E.X; this.Z = E.Z; }

  // ------------------------------------------------------------------------------------------------ places

  /** From the middle of vehicle v, x to its right and z to its back, to the ground. */
  private beside(v: number, x: number, z: number): void { const K = this.kerb, s = Math.sin(K.yaw[v]!), c = Math.cos(K.yaw[v]!); this.X = K.x[v]! + c * x + s * z; this.Z = K.z[v]! - s * x + c * z; }
  /** 1 if the sidewalk is to the right of vehicle v, -1 if it is to the left. */
  private side(v: number): number { return Math.sign(this.kerb.bays.kerb[this.kerb.bay[v]!]!); }
  /** Works out where one stands to get into vehicle v. Is there room for that, and for the door? */
  private spot(k: number, v: number): boolean {
    const K = this.kerb, w = this.folk.w, sg = this.side(v), clear = (x: number, z: number, r: number): boolean => { this.beside(v, x * sg, z); return !w.bump(this.X, this.Z, r) && !w.noGo.at(this.X, this.Z); }, [x, z] = BOARD.at;
    if (K.bays.hug[K.bay[v]! * PLACES + K.place[v]!]! < 0 || !clear(1.72, 0.66, 0.12) || !clear(x, z, 0.27)) return false; this.px[k] = this.X; this.pz[k] = this.Z; this.turn[k] = wrap(K.yaw[v]! + BOARD.turn * sg);
    for (const [a, b] of FROM) if (clear(x + a, z + b, 0.27) && !w.net.road.at(this.X, this.Z)) { this.ax[k] = this.X; this.az[k] = this.Z; return true; } return false;
  }
  /** Anybody without a suitcase or a school bag. */
  private who(): number { const c = this.ctx; return adult(purpose(c.hour, c.weekday, PULL.Office, 0.2, -400, -300, this.rnd.next())); }
  private seen(v: number): boolean { const c = this.ctx, K = this.kerb; return c.y < 60 && hypot(K.x[v]! - c.x, K.z[v]! - c.z) < SEEN; }

  // ------------------------------------------------------------------------------------------------ who

  /** Kerb.hail */
  private hail(b: number, v: number): 0 | 1 | 2 {
    const F = this.folk, R = this.rnd, k = this.step.indexOf(S.Free); if (!this.seen(v)) return 0; if (k < 0) return 2; if (!this.spot(k, v)) return 0;
    const h = this.hotel[b]!, out = (): number => { const E = this.entries; if (h < 0 || !E || !E.free(h, true)) return -1; this.front(h); if (F.crowded(this.X, this.Z, 0.6, F.n)) return -1; E.inside(h); return F.hire(E.X, E.Z, Math.atan2(-E.doors.nx[h]!, -E.doors.nz[h]!), 0, 0, this.who()); };
    const guest = R.next() < 0.55; let i = guest ? out() : F.claim(this.ax[k]!, this.az[k]!, WALK), from = guest; if (i < 0) { i = guest ? F.claim(this.ax[k]!, this.az[k]!, WALK) : out(); from = !guest; }
    if (i < 0) { this.none[b] = this.none[b]! + 1; if (this.none[b]! < 25 || !this.ctx.hidden(this.px[k]!, this.pz[k]!, 25, SEEN)) return 2; this.none[b] = 0; return 0; } // (after a while they have left while one was looking the other way)
    this.none[b] = 0; this.car[k] = this.kerb.id[v]!; this.man[k] = F.id[i]!; this.at[k] = i; this.door[k] = h; this.kerb.doing[v] = DO.Fare; if (from) { this.entries!.start(F, i, h, true); this.stage[k] = 0; this.go(k, S.Leave, 0); this.due[k] = 12; } else this.send(k, i, S.Come, this.ax[k]!, this.az[k]!, PASS.On); return 1;
  }
  /** Taxi v has just stopped at the end of the line with somebody in the back. */
  private arrive(v: number): void {
    const K = this.kerb, k = this.step.indexOf(S.Free); if (K.fare[v] !== K.seat(K.bay[v]!) || k < 0 || !this.seen(v) || !this.spot(k, v)) { K.fare[v] = 0; return; }
    this.car[k] = K.id[v]!; this.man[k] = 0; this.at[k] = -1; K.doing[v] = DO.Fare; this.go(k, S.Pay, this.rnd.range(1.6, 4)); const h = this.hotel[K.bay[v]!]!; this.door[k] = h >= 0 && this.rnd.next() < 0.7 ? h : -1;
  }
  private send(k: number, i: number, next: number, x: number, z: number, how: number): void { const F = this.folk; F.send(i, x, z, how, F.pace[i]!); this.go(k, next, 0); this.due[k] = 8 + 1.6 * F.left(i); }
  private go(k: number, next: number, t: number): void { this.step[k] = next; this.t[k] = t; this.age[k] = 0; }
  /** Nothing comes of it: the car waits on, and whoever wanted it walks on. */
  private off(k: number, v: number, i: number): void { const K = this.kerb; if (v >= 0) { K.doing[v] = DO.Stand; K.flags[v] = K.fare[v] = 0; } if (i >= 0) this.folk.release(i); this.step[k] = S.Free; }

  // ------------------------------------------------------------------------------------------------ one after the other

  fill(): void { this.step.fill(0); this.none.fill(0); }
  update(dt: number): void {
    const K = this.kerb, F = this.folk, c = this.ctx; for (let v = 0; v < K.n; v++) if (K.fare[v] && K.doing[v] === DO.Stand && K.v[v] === 0) this.arrive(v);
    for (let k = 0; k < MAX; k++) {
      const st = this.step[k]!; if (st === S.Free) continue; const v = st < S.Home ? K.find(this.car[k]!) : -1, i = this.man[k] ? F.find(this.man[k]!, this.at[k]!) : -1, how = i < 0 ? 0 : F.pass[i]!; this.at[k] = i; this.age[k] = this.age[k]! + dt;
      if ((v < 0 && st < S.Home) || (i < 0 && st !== S.Pay)) { this.off(k, v, i); continue; } // the car is too far away to be looked after, or the passenger is
      const near = i >= 0 && F.left(i) < (how & PASS.On ? 0.42 : 0.12); if (i >= 0 && !(how & PASS.Stay) && this.age[k]! > this.due[k]!) { if (this.age[k]! > this.due[k]! + 12) { this.off(k, v, i); continue; } F.pass[i] = how | PASS.Blind; }
      switch (st) {
        case S.Leave: if ((this.stage[k] = this.entries!.lead(F, i, this.door[k]!, true, this.stage[k]!, FRONT)) > 1) this.send(k, i, S.Come, this.ax[k]!, this.az[k]!, PASS.On); break;
        case S.Come: if (near && (this.age[k]! > this.due[k]! || !F.crowded(this.px[k]!, this.pz[k]!, 0.5, F.n, i))) { this.send(k, i, S.Step, this.px[k]!, this.pz[k]!, PASS.Road | PASS.High | PASS.Blind); F.pace[i] = 0.95; F.furl(i); } break;
        case S.Step: if (near) { F.stand(i, this.turn[k]!); F.pass[i] = PASS.Stay | PASS.High; this.go(k, S.Face, 0.2); } break;
        case S.Face: { // the last centimetres while turning
          const m = 0.25 * dt; F.x[i] = F.x[i]! + clamp(this.px[k]! - F.x[i]!, -m, m); F.z[i] = F.z[i]! + clamp(this.pz[k]! - F.z[i]!, -m, m); this.t[k] = this.t[k]! - dt;
          if (this.t[k]! < 0 && Math.abs(wrap(this.turn[k]! - F.yaw[i]!)) < 0.05 && F.left(i) < 0.02) { F.hold(i, this.px[k]!, this.pz[k]!, this.turn[k]!, this.side(v) < 0); F.done[i] = 0; this.go(k, S.In, 0); } break;
        }
        case S.In: {
          const t = (this.t[k] = this.t[k]! + dt); F.done[i] = Math.min(1, t / BOARD.seconds); if (t >= BOARD.open) K.fare[v] = K.seat(K.bay[v]!); this.leaf(v, t >= BOARD.open && t < BOARD.shut); if (t >= BOARD.shut + DOOR && t - dt < BOARD.shut + DOOR) this.slam(v);
          if (t >= BOARD.seconds) { F.dismiss(i); K.doing[v] = DO.Go; K.t[v] = this.rnd.range(1, 2.6); this.step[k] = S.Free; } break;
        }
        case S.Pay: if ((this.t[k] = this.t[k]! - dt) > 0 || (this.age[k]! < 12 && (F.crowded(this.px[k]!, this.pz[k]!, 0.55, F.n) || (c.playerOn && hypot(c.px - this.px[k]!, c.pz - this.pz[k]!) < 0.8)))) break; {
          const q = F.hire(this.px[k]!, this.pz[k]!, this.turn[k]!, 0, 0, this.who()); if (q < 0) { this.t[k] = 1; if (this.age[k]! > 20) this.off(k, v, -1); break; }
          F.hold(q, this.px[k]!, this.pz[k]!, this.turn[k]!, this.side(v) < 0); F.done[q] = 1; this.man[k] = F.id[q]!; this.at[k] = q; this.go(k, S.Out, BOARD.seconds); break;
        }
        case S.Out: {
          const t = (this.t[k] = this.t[k]! - dt); F.done[i] = Math.max(0, t / BOARD.seconds); this.leaf(v, t <= BOARD.shut + DOOR && t > BOARD.open + DOOR); if (t <= BOARD.open + DOOR) K.fare[v] = 0; if (t <= BOARD.open && t + dt > BOARD.open) this.slam(v);
          if (t <= 0) { K.doing[v] = DO.Stand; const d = this.door[k]!; if (d < 0) { F.release(i); this.step[k] = S.Free; } else { this.entries!.place(d, FRONT, false); this.send(k, i, S.Home, this.entries!.X, this.entries!.Z, PASS.On | PASS.High); } } break;
        }
        case S.Home: if (near && this.entries!.free(this.door[k]!, false)) { this.entries!.start(F, i, this.door[k]!, false); this.stage[k] = 0; this.go(k, S.Enter, 0); this.due[k] = 12; } break;
        case S.Enter: if ((this.stage[k] = this.entries!.lead(F, i, this.door[k]!, false, this.stage[k]!, 0)) > 1) { F.dismiss(i); this.step[k] = S.Free; } break;
      }
    }
  }
  /** That was its door. */ private slam(v: number): void { this.beside(v, this.side(v), 0.7); this.ctx.emit('slam', this.X, this.Z); }
  /** The rear door of taxi v opens, or shuts; as long as it is open nobody walks into it. */
  private leaf(v: number, open: boolean): void { const K = this.kerb, F = this.folk, f = K.flags[v]!, sg = this.side(v), bit = sg < 0 ? VFLAG.DoorL : VFLAG.DoorR; K.flags[v] = open ? f | bit : f & ~bit; if (open) { this.beside(v, 1.5 * sg, 0.72); F.flaps[F.flapN * 2] = this.X; F.flaps[F.flapN++ * 2 + 1] = this.Z; } }
}
