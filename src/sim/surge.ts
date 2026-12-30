/**
 * The Toronto Experience (gridlock.ts) begins or ends while everybody is out, and the picture does not stop for it. When it begins the drivers around the camera ease off until the street
 * only crawls, and wherever there is room somebody more stands in the gap, from the lights back, until it is full. When it ends those who are too many go, one after the other, and the rest
 * drives off. Further out the same runs away from the camera as a wave, see `turn` in far.ts. People on foot, streetcars and bicycles stay who they are.
 */
import type { Far } from './far.ts';
import type { Flow } from './flow.ts';
import { between } from './own.ts';
import type { Traffic } from './traffic.ts';
import { DIMS, VT, type PedState, type VehicleState } from './types.ts';
import { Rand, clamp, hypot, still } from './util.ts';

/** While the streets fill nobody goes faster than this, m/s; from which speed they are brought down to it, and how quickly, m/s²; and once they are full, by how much more they may go every second, as a share: by then they stand in each other's way. */ const CRAWL = 1.6, FROM = 10, EASE = 3, LOOSE = 0.06;
/** So many come in a second, and so many go, and never more of them in one picture. */ const COME = 110, GO = 150, ONCE = 12;
/** Seconds in which one of those who go fades out (app/living.ts draws it). */ export const FADE = 0.4;
/** After so many seconds it is over, whoever is still missing: they come later, where nobody looks (flow.ts). As many may be missing, as a share, for it to be over sooner. */ const LIMIT = 10, FULL = 0.03; /** Share of the room for vehicles in the picture, parked ones and all, that newcomers may use up: on a phone there is not enough for all of them; and what those who are parked may use up meanwhile, so that they make way where nobody looks (index.ts). */ const ROOM = 0.95; export const PARKED = 0.9;
/** Metres in front of a newcomer that stands, behind it and beside it in which there is nobody on foot, and around it in which the visitor is not. */ const STEP = 2.5, HEEL = 1, SIDE = 0.45, VISITOR = 4;

export class Surge {
  /** 1 the streets are filling, 2 they are full and the drivers are let go, -1 they are emptying, 0 all is as it should be. */ way = 0;
  /** Seconds in the city since it began, and for how many of them everybody has only crawled; the same for the visitor; how many may still come or go in this picture; the next lane to look at. */ private t = 0; private slow = 0; private clock = 0; private due = 0; private at = 0;
  /** In this round over the lanes: cars that are wanted, and that are missing or too many; how many have come or gone, and since when (`clock`); and when the last one did. */ private want = 0; private lack = 0; private done = 0; private since = 0; private last = 0;
  /** Has everybody in a city that stands still been brought down to walking pace? */ private slowed = false;
  /** Those who have come in this picture: nobody else knows them yet. */ readonly fresh: number[] = []; private readonly rnd: Rand;

  /** `cars`, `folk`: everybody as they were in the last picture. */
  constructor(private readonly tr: Traffic, private readonly far: Far, private readonly flow: Flow, private readonly cars: VehicleState, private readonly folk: PedState, seed: number) { this.rnd = new Rand(seed ^ 0x7c31e5); }

  begin(on: boolean): void { this.way = on ? 1 : -1; this.t = this.slow = this.clock = this.due = this.at = this.want = this.lack = this.done = this.since = this.last = 0; this.slowed = false; this.tr.leaving.fill(0); this.tr.hush = Infinity; this.far.brim = on; this.far.turn(); }
  /** Everybody is exchanged at once (CitySim.warm), so nobody has to come or go any more. Was the wave still on its way? */
  end(): boolean { this.way = 0; this.tr.leaving.fill(0); this.tr.hush = Infinity; this.far.brim = false; return this.far.settled(); }

  /** `dt`: seconds in the city, `real`: for the visitor, however slowly time goes there. */
  update(dt: number, real: number): void {
    if (!this.way) return; if (this.way > 1) { if ((this.tr.hush *= 1 + LOOSE * dt) > FROM) { this.tr.hush = Infinity; this.way = 0; } return; } const tr = this.tr, far = this.far, on = this.way > 0, room = on ? this.cars.x.length * ROOM - this.cars.count : Infinity; this.t += dt; this.clock += real; this.fresh.length = 0;
    if (on) { if (still(dt)) this.calm(); tr.hush = this.slowed ? CRAWL : Math.max(CRAWL, FROM - EASE * this.t); if (tr.hush <= CRAWL) this.slow += dt; }
    let going = 0; if (!on) for (let v = 0; v < tr.hi; v++) if (tr.alive[v] && tr.leaving[v]! > 0) { if (!this.may(v)) tr.leaving[v] = 0; /* (somebody has waved at them meanwhile, or they have broken down: they stay) */ else if ((tr.leaving[v] = tr.leaving[v]! + real) > FADE) this.flow.remove(v); else going++; }
    const none = !far.close.length || (room < 1 && this.clock - this.last > 1); if (!going && (this.t > LIMIT || (none && (!on || this.slow > 1.5)))) { this.finish(); return; } // (no street around, or no more vehicles can be drawn: nobody will come any more)
    this.due = Math.min(ONCE, this.due + (on ? COME : GO) * real, room);
    for (let q = Math.min(far.close.length, 60); q > 0 && this.due >= 1 && this.t <= LIMIT; q--) {
      if (this.at >= far.close.length) { // once round. It is over when all is as it should be, or when for a second hardly anybody has found room; where the city stands still that takes until it goes on: only then those who are there close up
        const due = this.clock - this.since > 1, idle = due && this.done < 0.01 * this.want, over = !going && (this.lack <= FULL * this.want || (idle && (!on || this.slow > 1.5))); this.at = this.want = this.lack = 0;
        if (over) { this.finish(); return; } if (due) { this.done = 0; this.since = this.clock; } if (idle) { this.due = -COME / 3; return; }
      }
      const l = far.close[this.at++]!; if (far.owner[l] !== 2) continue; const n = on ? this.fill(l) : this.thin(l); if (n) this.last = this.clock; this.done += n; this.due -= n;
    }
  }
  private finish(): void { this.way = this.way > 0 ? 2 : 0; this.far.brim = false; }
  /** The city stands still, so nobody sees how fast somebody goes: they all almost stand from now on, and leave room for others. */
  private calm(): void { if (this.slowed) return; this.slowed = true; const tr = this.tr; for (let v = 0; v < tr.hi; v++) if (tr.alive[v] && tr.type[v] !== VT.Cyclist) { tr.vel[v] = Math.min(tr.vel[v]!, 1); tr.acc[v] = tr.ask[v] = 0; } this.far.slow(); }

  // ------------------------------------------------------------------------------------------------ the streets fill

  /** A few more on lane l, from its end back, in the gaps between those who are on it. How many it was. */
  private fill(l: number): number {
    const tr = this.tr, n = tr.net, r = this.rnd, L = n.len[l]!, want = this.far.most(l), goal = this.far.goal(l, want), lack = goal - tr.elN[l]!; this.want += goal; if (lack <= 0 || L < 9) return 0; this.lack += lack;
    let k = Math.min(lack, 1 + Math.floor(L / 60)), put = 0, at = L - 0.8 - 1.5 * r.next(), V = 0, tries = 8; const more = 2 * Math.max(0, L / Math.max(want, 0.1) - 6.9), keep = this.far.coming(l) + 2.2;
    for (let e = tr.elFront[l]!; ; e = tr.enBehind[e]!) {
      const w = e < 0 ? -1 : tr.enV[e]!, f = w < 0 ? 0 : tr.odo[w]! - tr.enBase[e]!, U = w < 0 ? 0 : tr.vel[w]!, from = w < 0 ? keep : f + this.far.takes(w);
      while (k > 0 && tries > 0 && at - 4 > from) {
        const type = this.flow.kind(l), len = DIMS[type]!.length, s = this.free(l, at, len); if (s < at) { at = s; continue; } if (at - len < from) break;
        const v = this.flow.shut(l, at, len) || this.flow.cramped(l, at, len, DIMS[type]!.width, V) ? -1 : tr.spawn(type, l, at, Math.min(V, tr.hush, 2 * Math.sqrt(Math.max(0, L - 1 - at)))); if (v < 0) { tries--; at -= 2.5; continue; }
        if (type === VT.Bus) this.flow.buses++; if (this.amid(v)) { this.flow.remove(v); tries--; at -= 1.5; continue; }
        this.fresh.push(v); put++; k--; V = tr.vel[v]!; at -= len + 2.2 + V + more * r.next();
      }
      if (w < 0 || k <= 0 || tries <= 0) break; at = Math.min(at, f - tr.len[w]! - 2.2 - U - more * r.next()); V = U;
    }
    this.lack -= put; return put;
  }
  /** The place nearest to s, further back if need be, where somebody of that length is on nothing that has to stay free: a crosswalk, the street that lies across this one, the doors of a streetcar. */
  private free(l: number, s: number, len: number): number {
    const tr = this.tr, n = tr.net, door = tr.doorAt[l]!, z = tr.grid?.zones.get(l); if (door > 0 && s > door - 0.5) s = door - 0.5;
    for (let q = 0; q < 2; q++) { for (let k = n.xhS[l + 1]! - 1; k >= n.xhS[l]!; k--) if (s > n.xh0[k]! - 0.6 && s - len < n.xh1[k]! + 0.6) s = n.xh0[k]! - 0.7; if (z) for (let i = z.length - 1; i >= 0; i--) if (s > z[i]!.from - 0.6 && s - len < z[i]!.to + 0.6) s = z[i]!.from - 0.7; }
    return s;
  }
  /** Is v, just put there, in somebody's way who could not stop in time, or in somebody: on wheels, parked, on foot, the visitor? */
  private amid(v: number): boolean {
    const tr = this.tr, c = tr.ctx, o = this.cars, p = this.folk, x = tr.x[v]!, y = tr.y[v]!, z = tr.z[v]!, yaw = tr.yaw[v]!, hl = tr.len[v]! / 2, hw = tr.wid[v]! / 2, sn = Math.sin(yaw), cs = Math.cos(yaw), U = tr.vel[v]!, stop = U + (U * U) / 6; // (so far it goes itself before it stands)
    const near = (bx: number, bz: number, by: number, len: number, wide: number, V: number, room: number, fore = 0): boolean => { const on = Math.abs(V) > 0.3 ? room * Math.abs(V) + (V * V) / 7 : 0, q = V < 0 ? -on / 2 : on / 2, u = fore / 2; return between(x - sn * u, z - cs * u, yaw, hl + u, hw, bx - Math.sin(by) * q, bz - Math.cos(by) * q, by, (len + on) / 2, wide / 2) < 0.12; };
    for (let i = 0; i < o.count; i++) { const dx = o.x[i]! - x, dz = o.z[i]! - z; if (dx > 45 || dx < -45 || dz > 45 || dz < -45 || Math.abs(o.y[i]! - y) > 2) continue; const d = DIMS[o.type[i]!]!; if (near(o.x[i]!, o.z[i]!, o.yaw[i]!, d.length, d.width, o.speed[i]!, 0.6)) return true; }
    for (const w of this.fresh) if (tr.alive[w] && Math.abs(tr.y[w]! - y) < 2 && near(tr.x[w]!, tr.z[w]!, tr.yaw[w]!, tr.len[w]!, tr.wid[w]!, 0, 0)) return true;
    for (const q of tr.own?.list ?? []) if (Math.abs(q.y - y) < 2 && hypot(q.x - x, q.z - z) < 160 && near(q.x, q.z, q.yaw, q.hl * 2, q.hw * 2, Math.sign(-Math.sin(q.yaw) * q.vx - Math.cos(q.yaw) * q.vz) * hypot(q.vx, q.vz), 1.3, stop)) return true; // (the visitor needs longer to see it than those who drive here every day)
    for (let i = 0; i < p.count; i++) { const dx = p.x[i]! - x, dz = p.z[i]! - z; if (dx > 14 || dx < -14 || dz > 14 || dz < -14 || Math.abs(p.y[i]! - y) > 2) continue; const f = -sn * dx - cs * dz; if (f < hl + STEP + stop && f > -hl - HEEL && Math.abs(cs * dx - sn * dz) < hw + SIDE) return true; }
    return c.playerOn && c.playerHigh === y > 2.4 && between(x, z, yaw, hl, hw, c.px, c.pz, 0, 0, 0) < VISITOR + stop;
  }

  // ------------------------------------------------------------------------------------------------ the streets empty

  /** Some of those on lane l go: at once where nobody looks, otherwise they fade. How many it was. */
  private thin(l: number): number {
    const tr = this.tr, r = this.rnd, goal = this.far.goal(l, this.far.most(l)), all = tr.elN[l]!; let over = all - goal, gone = 0; for (let e = tr.elRear[l]!; e >= 0; e = tr.enAhead[e]!) if (tr.leaving[tr.enV[e]!]! > 0) over--; this.want += Math.max(goal, 1); if (over <= 0) return 0; this.lack += over;
    for (let k = clamp(1 + (all >> 2), 1, over); k > 0; k--) {
      let v = -1, m = 0; for (let e = tr.elRear[l]!; e >= 0; e = tr.enAhead[e]!) { const w = tr.enV[e]!; if (tr.el[w] === l && !tr.enGhost[e] && tr.leaving[w] === 0 && this.may(w) && r.next() * ++m < 1) v = w; } if (v < 0) break;
      gone++; if (tr.ctx.hidden(tr.x[v]!, tr.z[v]!, 30, 900)) this.flow.remove(v); else tr.leaving[v] = 1e-3;
    }
    this.lack -= gone; return gone;
  }
  /** May v go: an ordinary car or truck that nobody needs, not one that lets somebody out, stands in the way on purpose or is on call? */
  private may(v: number): boolean { const tr = this.tr; return tr.tram[v]! < 0 && tr.type[v] !== VT.Cyclist && v !== tr.urgent && v !== tr.held && !tr.warn[v] && !tr.duo[v] && !tr.moor[v] && tr.host[v]! < 0 && tr.guest[v]! < 0 && !(tr.type[v] === VT.Bus && (tr.dwell[v]! > 0 || tr.doors[v])); }
}
