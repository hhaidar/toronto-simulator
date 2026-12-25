/**
 * In and out. Now and then somebody walking by turns to the door of a shop, a café or a hotel that is open, the door swings in, and they are inside;
 * somebody else comes out and walks on. As often as the place is busy, see doors.ts. At the subway people climb the stairs, more of them when a train has
 * come in, or go down. Only where the camera can see it: further away the sidewalks fill and empty by themselves (peds.ts).
 */
import type { StreetsFile } from '../shared/city-types.ts';
import type { Ctx } from './ctx.ts';
import { at24 } from './demand.ts';
import type { Entries } from './entries.ts';
import { PASS, type Peds } from './peds.ts';
import { WHO } from './types.ts';
import { Rand, clamp, hypot } from './util.ts';

/** People at once, how far away one still sees them, and how far somebody turns off to a door and to the stairs. Doors that wait for somebody who wants to go in, and for how many seconds. */
const MAX = 20, SEEN = 85, TURN = 11, AWAY = 15, WISH = 6, PATIENCE = 14;
/** What happens one after the other. */
const S = { Free: 0, /** on the sidewalk, up to the door */ Come: 1, /** in */ In: 2, /** out */ Out: 3, /** up to the stairs, and down */ Stairs: 4, Down: 5, /** up */ Up: 6 } as const;
/** How many use the subway at each hour, and the share of those who come up. */
const RIDERS = [0.15, 0.08, 0, 0, 0, 0.1, 0.35, 0.75, 1, 0.8, 0.5, 0.45, 0.55, 0.5, 0.5, 0.6, 0.85, 1, 0.9, 0.6, 0.45, 0.4, 0.4, 0.3], UP = [0.2, 0.2, 0.5, 0.5, 0.5, 0.6, 0.7, 0.78, 0.8, 0.74, 0.6, 0.55, 0.52, 0.5, 0.48, 0.4, 0.32, 0.27, 0.34, 0.45, 0.42, 0.35, 0.28, 0.22];
/** The stairs, see subway_entrance in models/props/transit.ts: metres from the middle of the model towards the dark, and height above the sidewalk. Two steps up, then down until the dark has swallowed everything. */
const STEPS = [[-2.78, 0], [-2.46, 0.15], [-2.2, 0.3], [-1.86, 0.3], [-0.74, 0.03], [0.7, -0.82], [1.3, -1.15]] as const;
/** Where one turns to the stairs, where nobody sees one any more, and metres to the right of their middle. */ const TOP = -3.55, BOTTOM = 1.2, LANE = 0.35;
type Profile = readonly (readonly [number, number])[];
const rise = (p: Profile, v: number): number => { let k = 1; while (k < p.length - 1 && v > p[k]![0]) k++; const [a, h] = p[k - 1]!, [b, q] = p[k]!; return h + (q - h) * clamp((v - a) / (b - a), 0, 1); };
/** Stairs: a place on them, their direction down, height above the sidewalk along them, where one turns to them, where nobody sees one any more, metres to the right of their middle. */
export interface Stair { x: number; z: number; s: number; c: number; steps: Profile; top: number; bottom: number; lane: number }
interface Used extends Stair { up: number; down: number; train: number; many: number }

export class Visits {
  /** S */ readonly step = new Uint8Array(MAX); /** The door, or the stairs. */ readonly door = new Int32Array(MAX); /** Who, and where in the list they were last. */ readonly man = new Uint32Array(MAX); private readonly at = new Int32Array(MAX);
  /** See Entries.lead; seconds since the last step, and that the way may take; how far before the wall they turn to the door. */ private readonly stage = new Uint8Array(MAX); private readonly age = new Float32Array(MAX); private readonly due = new Float32Array(MAX); private readonly gap = new Float32Array(MAX);
  /** Doors around the camera with the sum of people per hour up to each. */ private readonly list = new Int32Array(160); private readonly sum = new Float32Array(160); private n = 0; private wait = 0; private look = 0; /** Doors that somebody is to go into as soon as one comes by who could want to, and until when. */ private readonly wish = new Int32Array(WISH); private readonly till = new Float64Array(WISH);
  /** Can one walk up to a door? 0 not looked at yet, 1 yes, 2 no. */ private readonly ok: Uint8Array;
  /** The stairs: place and direction, seconds until the next one may come up or go down, and until the next train; who is still to come up. */ readonly stairs: Used[]; private readonly rnd: Rand; private X = 0; private Z = 0;

  constructor(readonly entries: Entries, readonly folk: Peds, readonly ctx: Ctx, streets: StreetsFile, seed: number) {
    this.rnd = new Rand(seed ^ 0x71a5); this.ok = new Uint8Array(entries.doors.n); this.stairs = []; for (const f of streets.furniture) if (f[0] === 'subway_entrance') this.mount({ x: f[1], z: f[2], s: Math.sin(f[3]), c: Math.cos(f[3]), steps: STEPS, top: TOP, bottom: BOTTOM, lane: LANE });
  }
  /** Stairs that really lead down somewhere, see app/metro.ts. */
  open(list: readonly Stair[]): void { list.forEach((q) => this.mount(q)); }
  private mount(q: Stair): void { this.stairs.push({ ...q, up: 0, down: 0, train: 60 * this.rnd.next(), many: 0 }); }

  // ------------------------------------------------------------------------------------------------ doors

  /** How far in front of door d there is room to stand, or 0 if nobody can walk up to it. */
  private room(d: number, out: boolean): number { const E = this.entries, w = this.folk.w; for (const m of [0.85, 1.15, 0.6, 1.5]) { E.place(d, m, out); if (!w.bump(E.X, E.Z, 0.27) && !w.noGo.at(E.X, E.Z) && !w.net.road.at(E.X, E.Z)) return m; } return 0; }
  /** Doors within sight where people come and go at this hour. */
  private survey(): void {
    const o = this.entries.doors, c = this.ctx, h = Math.floor(c.hour) % 24, q = c.hour - Math.floor(c.hour); this.n = 0; let sum = 0; if (c.y > 45) return;
    for (let d = 0; d < o.n && this.n < this.list.length; d++) {
      const dx = o.x[d]! - c.x, dz = o.z[d]! - c.z; if (dx * dx + dz * dz > SEEN * SEEN || dx * o.nx[d]! + dz * o.nz[d]! > 1) continue; const many = o.calls[d * 24 + h]! * (1 - q) + o.calls[d * 24 + ((h + 1) % 24)]! * q; if (many < 1 || this.ok[d] === 2) continue;
      if (!this.ok[d]) this.ok[d] = this.room(d, false) && this.room(d, true) ? 1 : 2; if (this.ok[d] === 2) continue; this.list[this.n] = d; this.sum[this.n++] = sum += many;
    }
  }
  private slot(): number { for (let k = 0; k < MAX; k++) if (this.step[k] === S.Free) return k; return -1; }
  /** Somebody goes in or comes out, if it is time for that. */
  private call(dt: number): void {
    const all = this.n ? this.sum[this.n - 1]! : 0, R = this.rnd, c = this.ctx, E = this.entries, now = c.clock; let k = this.slot(); if (k < 0) return;
    for (let q = 0; q < WISH && k >= 0; q++) { const d = this.wish[q]!; if (d < 0) continue; if (now > this.till[q]! || (!E.busy(d) && this.enter(k, d))) { this.wish[q] = -1; k = this.slot(); } }
    if (k < 0 || R.next() > (all / 3600) * dt * (1 - 0.35 * c.rain) * (1 - 0.6 * c.storm) * (1 + 4 * Math.abs(this.folk.w.rush))) return; const r = R.next() * all; let q = 0; while (this.sum[q]! < r) q++; const d = this.list[q]!;
    // when it starts to pour the doors fill, and afterwards they empty
    if (R.next() < 0.5 - 0.42 * this.folk.w.rush) { if (!E.busy(d)) this.leave(k, d); return; } if (this.wish.includes(d)) return; for (q = 0; q < WISH; q++) if (this.wish[q]! < 0) { this.wish[q] = d; this.till[q] = now + PATIENCE; return; }
  }
  private enter(k: number, d: number): boolean {
    const E = this.entries, F = this.folk, m = this.room(d, false); if (!m) return false; E.place(d, m, false); const i = F.claim(E.X, E.Z, TURN, 0.25, !E.doors.grown[d], E.doors.bar[d]! > 0); if (i < 0) return false;
    F.send(i, E.X, E.Z, PASS.On, F.pace[i]!); this.begin(k, S.Come, d, i); this.gap[k] = m; return true;
  }
  private leave(k: number, d: number): boolean {
    const E = this.entries, F = this.folk, m = this.room(d, true), o = E.doors; if (!m) return false; E.place(d, m, true); if (F.crowded(E.X, E.Z, 0.7, F.n)) return false; const who = F.someone(E.X, E.Z, !!o.grown[d], o.bar[d]!); E.inside(d); if (F.crowded(E.X, E.Z, 1, F.n)) return false;
    const i = F.hire(E.X, E.Z, Math.atan2(-o.nx[d]!, -o.nz[d]!), 0, 0, who); if (i < 0) return false; E.start(F, i, d, true); this.begin(k, S.Out, d, i); this.gap[k] = m; return true;
  }
  private begin(k: number, step: number, d: number, i: number): void { const F = this.folk; this.step[k] = step; this.door[k] = d; this.man[k] = F.id[i]!; this.at[k] = i; this.stage[k] = 0; this.age[k] = 0; this.due[k] = 6 + 1.6 * F.left(i); }

  // ------------------------------------------------------------------------------------------------ stairs

  /** On stairs q, so far towards the dark and so far to the right of somebody who goes down. */
  private stair(q: number, v: number, side: number): void { const t = this.stairs[q]!; this.X = t.x + t.s * v - t.c * side; this.Z = t.z + t.c * v + t.s * side; }
  private ride(dt: number): void {
    const c = this.ctx, F = this.folk, R = this.rnd, busy = at24(RIDERS, c.hour), up = at24(UP, c.hour);
    for (let q = 0; q < this.stairs.length; q++) {
      const t = this.stairs[q]!; t.up -= dt; t.down -= dt; if ((t.train -= dt) < 0) { t.train = 80 + 110 * R.next(); t.many = Math.round((0.5 + 9 * R.next()) * busy * up * 1.4); }
      if (hypot(t.x - c.x, t.z - c.z) > SEEN || c.y > 45 || c.y < -1) { t.many = Math.max(0, t.many - dt); continue; }
      if (t.many >= 1 && t.up < 0) {
        t.up = 0.9 + 1.4 * R.next(); const k = this.slot(); if (k < 0) continue; this.stair(q, t.top - 0.4, -t.lane); const x = this.X, z = this.Z; if (F.crowded(x, z, 0.6, F.n)) continue; const who = F.someone(x, z, false); this.stair(q, t.bottom, -t.lane); const i = F.hire(this.X, this.Z, Math.atan2(this.X - x, this.Z - z), 0, 0, who); if (i < 0) continue;
        t.many--; F.send(i, x, z, PASS.Door | PASS.On | PASS.Blind | PASS.Road | PASS.Stairs, R.range(0.78, 0.98)); this.begin(k, S.Up, q, i); this.climb(i, q);
      }
      if (t.down < 0) {
        t.down = 60 / Math.max(0.3, 11 * busy * (1 - up)) * (0.4 + 1.2 * R.next()); const k = this.slot(); if (k < 0 || busy < 0.05) continue; this.stair(q, t.top, t.lane); const i = F.claim(this.X, this.Z, AWAY, 0.1, true); if (i < 0) { t.down = Math.min(t.down, 3); continue; }
        F.send(i, this.X, this.Z, PASS.On, F.pace[i]!); this.begin(k, S.Stairs, q, i);
      }
    }
  }
  /** Feet on the steps. */
  private climb(i: number, q: number): void { const t = this.stairs[q]!, F = this.folk; F.floor(i, rise(t.steps, (F.x[i]! - t.x) * t.s + (F.z[i]! - t.z) * t.c)); }

  // ------------------------------------------------------------------------------------------------ one after the other

  fill(): void { this.step.fill(0); this.entries.clear(); this.look = this.wait = 0; this.wish.fill(-1); }
  update(dt: number): void {
    const F = this.folk, E = this.entries, c = this.ctx; if ((this.look -= dt) < 0) { this.look = 1.5; this.survey(); } if ((this.wait -= dt) < 0) { this.wait = 0.2; this.call(0.2); } this.ride(dt);
    for (let k = 0; k < MAX; k++) {
      const st = this.step[k]!; if (st === S.Free) continue; const i = F.find(this.man[k]!, this.at[k]!), d = this.door[k]!; this.at[k] = i; if (i < 0) { this.step[k] = S.Free; continue; }
      const how = F.pass[i]!, near = F.left(i) < 0.42, late = (this.age[k] = this.age[k]! + dt) > this.due[k]!; if (late) { if (this.age[k]! > this.due[k]! + 12) { if (st === S.Come || st === S.Stairs || !F.w.noGo.at(F.x[i]!, F.z[i]!)) F.release(i); else F.dismiss(i); this.step[k] = S.Free; continue; } F.pass[i] = how | PASS.Blind; }
      switch (st) {
        case S.Come: { // (somebody may be coming out just now)
          if (!near) break; E.place(d, 0.5 - E.deep[d]!, false); const go = E.free(d, false) && !F.crowded(E.X, E.Z, 0.45, F.n, i) && !(c.playerOn && hypot(c.px - E.X, c.pz - E.Z) < 0.8);
          if (go) { F.furl(i); E.start(F, i, d, false); this.step[k] = S.In; this.age[k] = 0; this.due[k] = 9; } else F.stand(i, Math.atan2(E.doors.nx[d]!, E.doors.nz[d]!)); break;
        }
        case S.In: if ((this.stage[k] = E.lead(F, i, d, false, this.stage[k]!, 0)) > 1) { F.dismiss(i); this.step[k] = S.Free; } break;
        case S.Out: if ((this.stage[k] = E.lead(F, i, d, true, this.stage[k]!, this.gap[k]!)) > 1) { F.release(i); this.step[k] = S.Free; } break;
        case S.Stairs: if (near) { const t = this.stairs[d]!; this.stair(d, t.bottom, t.lane); F.furl(i); F.send(i, this.X, this.Z, PASS.Door | PASS.On | PASS.Blind | PASS.Road | PASS.Stairs, this.rnd.range(0.82, 1)); this.step[k] = S.Down; this.age[k] = 0; this.due[k] = 7 + 1.5 * (t.bottom - t.top); } break;
        case S.Down: this.climb(i, d); if (near) { F.dismiss(i); this.step[k] = S.Free; } break;
        case S.Up: this.climb(i, d); if (near) { F.release(i); this.step[k] = S.Free; } break;
      }
    }
  }
}
