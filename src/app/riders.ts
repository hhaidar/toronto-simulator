/**
 * People on bikes. Near the camera a cyclist of the simulation is drawn as a bicycle with somebody of the crowd on it, whose legs turn with the
 * pedals, who puts a foot down at a red light and leans into a bend. Further away the model of bike and rider in one piece does.
 */
import type { PedState, VehicleState } from '../sim/types.ts';
import { ACT, SEATS, VFLAG, VT, WHO } from '../sim/types.ts';
import { isOwn } from '../sim/own.ts';
import type { Crowd } from '../world/crowd.ts';
import type { Objects } from '../world/objects.ts';
import { posture, VEHICLE_BIT } from './living.ts';

/** Metres at which somebody gets a body of their own, and at which they lose it again. */
const NEAR = 58, FAR = 66;
/** Metres for one turn of the pedals: 2 pi x 0.34 m wheel x gear 2.6, as in models/vehicles/cyclist.ts and the clip `ride`. */
const TURN = 2 * Math.PI * 0.34 * 2.6;
/** Better than one in four rides a bike of the bike share. */
const rents = (id: number): boolean => isOwn(id) || ((id & 0x1fffffff) * 0.569840291) % 1 < 0.28;
interface Rider { /** speed in the last frame, and how it changes */ v: number; a: number; /** Metres the wheels are ahead of the way they went, so that the right pedal is down when the bike stands. */ ahead: number; halt: boolean; frame: number; /** how far a police officer lets the eyes wander, and seconds of that */ roam: number; t: number }

export class Riders {
  /** The people of the simulation, and after them whoever sits on a bike. The arrays are the simulation's own, which leaves room for them. */ readonly view: PedState;
  /** Per vehicle: 1 if the bike is drawn without its built-in rider, 2 if that is a rental bike, 3 if it is one of the police, and how far its wheels have turned in metres. */ readonly alone: Uint8Array; readonly dist: Float32Array;
  /** Others who are not in the simulation, written after those on bikes: returns how many there are then. */ others: ((o: PedState, n: number, end: number) => number) | null = null; private bikes = 0;
  private readonly known = new Map<number, Rider>(); private frame = 0; private from = 0; private readonly at: [number, number, number] = [0, 0, 0]; private readonly look: [number, number, number] = [0, 0, -1];
  private cool = false;
  /** Whose helmet it was in the last frame, per seat, and where. */ private readonly was = new Map<number, [number, number, number, number]>();

  constructor(peds: PedState, vehicles: number, private readonly crowd: Crowd, private readonly obj: Objects, /** models of helmets, and the slots for them: SEATS for each */ private readonly shells: readonly number[], private readonly first: number) { this.view = { ...peds }; this.alone = new Uint8Array(vehicles); this.dist = new Float32Array(vehicles); }

  update(s: VehicleState, people: number, cam: { x: number; y: number; z: number }, lodScale: number, dt: number, /** jackets instead of shirts for the police */ cool = false, /** Seconds for the visitor on a bike, who goes on where the city stands still. */ mine = dt): void {
    const o = this.view, tilt = this.crowd.tilt, gaze = this.crowd.gaze; gaze.fill(0, this.from, o.count); this.cool = this.crowd.cool = cool; this.crowd.goes = -1; const before = o.count; let n = people; const end = Math.min(o.x.length, people + SEATS); this.frame++; tilt.fill(0, this.from * 2, before * 2); this.from = people;
    for (let i = 0; i < s.count; i++) {
      this.dist[i] = s.dist[i]!; this.alone[i] = 0; if (s.type[i] !== VT.Cyclist) continue;
      const id = s.id[i]!, police = (s.flags[i]! & VFLAG.Patrol) !== 0; if (isOwn(id) && s.flags[i]! & VFLAG.Empty) { this.alone[i] = 2; continue; } if (police) s.tint[i] = cool ? 0.49 : 0.25; let r = this.known.get(id); const d = Math.hypot(s.x[i]! - cam.x, s.y[i]! + 1 - cam.y, s.z[i]! - cam.z) * lodScale; if (n >= end || !(d < (r ? FAR : NEAR))) continue;
      const v = s.speed[i]!, step = isOwn(id) ? mine : dt; if (isOwn(id)) { this.crowd.goes = (id + 0x20000000) >>> 0; this.crowd.by = mine; } if (!r) this.known.set(id, (r = { v, a: 0, ahead: 0, halt: v < 0.3, frame: 0, roam: 0, t: (id * 7.31) % 60 })); r.frame = this.frame;
      if (step > 0) {
        r.a += ((v - r.v) / step - r.a) * Math.min(1, step * 6); r.v = v; const stands = v < (r.halt ? 0.5 : 0.3); let e = 0;
        if (stands || v < 1.3 || (v < 4.5 && r.a < -0.25)) { // coming to a stop: bring the pedals round to where the foot rests on the lower one
          const last = s.dist[i]! + r.ahead + (stands ? 0 : (v * v) / 4.4), most = (stands ? 2.4 : 1.2 + v * 0.8) * step; e = last - Math.round(last / TURN) * TURN; const by = Math.max(-most, Math.min(most, e)); r.ahead -= by; e -= by;
        }
        r.halt = stands && (r.halt || Math.abs(e) < 0.3); // only then the other foot goes down
      }
      this.alone[i] = police ? 3 : rents(id) ? 2 : 1; const far = (this.dist[i] = s.dist[i]! + r.ahead);
      o.id[n] = (id + 0x20000000) >>> 0; o.x[n] = s.x[i]!; o.y[n] = s.y[i]!; o.z[n] = s.z[i]!; o.yaw[n] = s.yaw[i]!; o.speed[n] = v; o.action[n] = r.halt ? ACT.Halt : ACT.Ride; o.dist[n] = far; o.look[n] = (id * 0.7548776662) % 1; o.flags[n] = 0; o.who[n] = police ? WHO.Officer : WHO.Rider; o.mate[n] = 0;
      if (police) { r.t += dt; r.roam += ((r.halt ? 0.95 : 0.3) - r.roam) * Math.min(1, dt * 1.2); gaze[n] = r.roam * Math.tanh(1.7 * (Math.sin(r.t * 0.42) + 0.7 * Math.sin(r.t * 0.77 + 2))) || 1e-4; } // to one side, a while there, to the other
      tilt[n * 2] = s.pitch[i]!; tilt[n * 2 + 1] = s.roll[i]!; n++;
    }
    this.bikes = n; o.count = this.others?.(o, n, o.x.length) ?? n; if (this.known.size > n - people) for (const [id, r] of this.known) if (r.frame !== this.frame) this.known.delete(id);
  }

  /** Once the crowd knows who sits where: everybody on a bike wears a helmet, and only those whom one fits are cast for it (world.ts). */
  helmets(): void {
    const o = this.view, f = this.obj.floats, u = this.obj.uints, at = this.at, look = this.look, n = this.shells.map(() => 0);
    for (let i = this.from; i < this.bikes; i++) {
      const id = o.id[i]!; if (!this.crowd.grip(i, 'helmet', at, look)) { this.was.delete(id); continue; }
      const police = o.who[i] === WHO.Officer, kind = police ? 0 : Math.floor(((id * 0.381966) % 1) * KINDS.length), shell = KINDS[kind]!, q = (this.first + shell * SEATS + n[shell]!++) * 16, yaw = Math.atan2(-look[0], -look[2]), w = this.was.get(id), old = w && Math.abs(w[0] - at[0]) + Math.abs(w[2] - at[2]) < 2 ? w : null;
      f[q] = at[0]; f[q + 1] = at[1]; f[q + 2] = at[2]; f[q + 3] = yaw; f[q + 4] = old ? old[0] : at[0]; f[q + 5] = old ? old[1] : at[1]; f[q + 6] = old ? old[2] : at[2]; let py = old ? old[3] : yaw; if (py - yaw > Math.PI) py -= Math.PI * 2; else if (yaw - py > Math.PI) py += Math.PI * 2; f[q + 7] = py;
      f[q + 8] = f[q + 9] = 1; f[q + 10] = Math.asin(Math.max(-1, Math.min(1, look[1]))); f[q + 11] = 0; u[q + 12] = police ? (this.cool ? 0x1c1b1a : 0xe6e8ea) : SHELLS[Math.floor(((id * 0.7548776662) % 1) * SHELLS.length)]!; u[q + 13] = VEHICLE_BIT | posture(0, this.crowd.tilt[i * 2 + 1]!, true); f[q + 14] = (id * 0.61803) % 1; f[q + 15] = 0;
      if (w) { w[0] = at[0]; w[1] = at[1]; w[2] = at[2]; w[3] = yaw; } else this.was.set(id, [at[0], at[1], at[2], yaw]);
    }
    if (this.was.size > SEATS * 2) this.was.clear(); this.shells.forEach((m, k) => this.obj.setDynamic(m, this.first + k * SEATS, n[k]!));
  }
}
/** Which of the helmetModels: most have slots, some a peak or a closed shell, few stickers. */
const KINDS = [0, 1, 0, 2, 0, 1, 0, 3, 2, 0, 1, 0];
/** Mostly black, white and grey, then red and blue, now and then something brighter (sRGB, 0xBBGGRR). */
const SHELLS = [0x1c1b1a, 0xe6e8ea, 0x232120, 0x8a8783, 0x2a2ab4, 0x1e1d1c, 0x8a4a1e, 0xd8dcde, 0x1a1918, 0x7a4a22, 0x2222a0, 0xeceef0, 0x55524e, 0x3cc8d8, 0x202020, 0xa06a28, 0x7f8c3c, 0xdfe2e4];
