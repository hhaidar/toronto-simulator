/**
 * Trains on the railway: up on the viaduct, down in the cut and through the fly-under. They run on the tracks of their lines (rail-lines.ts), stop at the platforms of Union Station and Exhibition and
 * go on until nobody can see them: into the dark below the land in the west, along the shore to the far end of the land in the east. Before a train sets off it reserves its whole way to the next
 * place where it may stand; if another one is there or has reserved it, it waits. So no two ever meet, and none waits where it is in the way of others. Others rest in the yard west of Spadina Avenue.
 */
import type { StreetsFile } from '../shared/city-types.ts';
import { inCore } from '../shared/core.ts';
import { RAIL_TOP, bedAt } from '../shared/rail.ts';
import { farBed, farNorth } from '../shared/rail-bends.ts';
import type { Ctx } from './ctx.ts';
import { LINES, TIMES, limitAt, type Group, type RailRoute } from './rail-lines.ts';
import type { Route } from './tracks.ts';
import { DIMS, LIGHT, VT, type VehicleState } from './types.ts';
import { Mask, Rand, clamp, hypot, polyLength } from './util.ts';

const LOCO = DIMS[VT.Loco]!.length, COACH = DIMS[VT.Coach]!.length, GAP = 0.55, BRAKE = 0.5, GO = 0.36;
/** Rolling stock that joins in as soon as there are models of it: the coach with a cab at the western end of GO trains, and the end and middle cars of the airport train. */
const kind = (name: string): number | undefined => (VT as Record<string, number>)[name], CAB = kind('CabCar'), UP_END = kind('AirportEnd'), UP_MID = kind('AirportMid');
const GROUPS = Object.keys(TIMES) as (keyof typeof TIMES)[];

/** Which of the 64 numbers of its kind (kit/fleet.ts) a car carries: no two of a train the same, nor of neighbours. */
const numbered = (train: number, car: number): number => (((train * 13 + car * 5) & 63) + 0.5) / 64;

/** A train at rest: locomotive first, then its coaches. */
interface Rake { n: number; x: Float64Array; z: Float64Array; y: Float32Array; yaw: Float32Array; pitch: Float32Array; seen: number; here: boolean; /** the lower, the later it leaves for the rush hour */ rank: number }

/**
 * The yard beside Front Street, where trains wait between the rush hours: sidings that end in points on both sides. On each stands one,
 * its locomotive as far east as the next track leaves room for it, and as many coaches behind it as fit, ten at most.
 */
function yard(s: StreetsFile): Rake[] {
  const fine = (l: number[], step: number): number[] => { const p = l[0]! < l[l.length - 2]! ? l : l.map((_, i) => l[l.length - 2 - (i & ~1) + (i & 1)]!), o: number[] = []; let left = 0; for (let i = 2; i < p.length; i += 2) { const dx = p[i]! - p[i - 2]!, dz = p[i + 1]! - p[i - 1]!, L = hypot(dx, dz); for (; left < L; left += step) o.push(p[i - 2]! + (dx * left) / L, p[i - 1]! + (dz * left) / L); left -= L; } return o; };
  const west = s.rail.filter((l) => Math.min(l[0]!, l[l.length - 2]!) < -1400), sides = west.filter((l) => { const a = Math.min(l[0]!, l[l.length - 2]!), b = Math.max(l[0]!, l[l.length - 2]!); return a < -1490 && b > -1240 && b < -950 && polyLength(l) > 380; }), out: Rake[] = [];
  for (const [j, l] of sides.entries()) {
    const p = fine(l, 1), n = p.length / 2, near = west.filter((q) => q !== l).map((q) => fine(q, 2)), free = (i: number): boolean => { const x = p[i * 2]!, z = p[i * 2 + 1]!; return near.every((q) => { const k = clamp(Math.round((x - q[0]!) / 2), 0, q.length / 2 - 1); for (let e = Math.max(0, k - 6); e <= Math.min(q.length / 2 - 1, k + 6); e++) if (hypot(q[e * 2]! - x, q[e * 2 + 1]! - z) < 3.9) return false; return true; }); };
    let head = 0, tail = 0; for (let i = n - 1, from = -1; i >= 0; i--) { const ok = p[i * 2]! < -1166 && free(i); if (ok && from < 0) from = i; if (from >= 0 && (!ok || !i)) { if (from - i > head - tail) { head = from; tail = i + 1; } from = -1; } } // (the longest free stretch this side of the bridge)
    const cars = Math.min(10, Math.floor((head - tail - LOCO - 4) / (COACH + GAP))); if (cars < 4) continue;
    const r: Rake = { n: cars + 1, x: new Float64Array(cars + 1), z: new Float64Array(cars + 1), y: new Float32Array(cars + 1), yaw: new Float32Array(cars + 1), pitch: new Float32Array(cars + 1), seen: 0, here: true, rank: (j * 3 + 1) % sides.length }; let e = head - 2;
    const at = (d: number): [number, number] => { const i = clamp(Math.floor(d), 0, n - 2), t = d - i; return [p[i * 2]! + (p[i * 2 + 2]! - p[i * 2]!) * t, p[i * 2 + 1]! + (p[i * 2 + 3]! - p[i * 2 + 1]!) * t]; };
    for (let k = 0; k <= cars; k++) { const L = k ? COACH : LOCO, wb = DIMS[k ? VT.Coach : VT.Loco]!.wheelbase, [ax, az] = at(e - L / 2 + wb / 2), [bx, bz] = at(e - L / 2 - wb / 2), ya = bedAt(ax, az), yb = bedAt(bx, bz); r.x[k] = (ax + bx) / 2; r.z[k] = (az + bz) / 2; r.y[k] = (ya + yb) / 2 + RAIL_TOP; r.yaw[k] = Math.atan2(bx - ax, bz - az); r.pitch[k] = Math.atan2(ya - yb, hypot(ax - bx, az - bz)); e -= L + GAP; }
    out.push(r);
  }
  return out;
}

/** A train on its way. */
class Train {
  /** Its route, or -1; metre of the route its front has reached, speed, and up to where the way is its own. */ on = -1; s = 0; v = 0; to = 0;
  /** Which hold it runs to; standing at a platform, and for how many more seconds. */ hold = 0; rest = false; wait = 0;
  /** Its cars from the front: what they are, whether they stand backwards. */ readonly car = new Uint8Array(16); readonly back = new Uint8Array(16); cars = 0; len = 0;
  serial = 0; seen = 0; bell = 0; ask = 0; near = 1e9; away = 0;
}

/** Open ground and the railway itself, as far as anything can be drawn there. */
export function sightOf(s: StreetsFile, any = true): Mask { const m = new Mask(4); if (any) { for (const l of [s.road, s.plaza, s.grass, s.lot, s.lake, s.pool, s.boardwalk]) for (const p of l) m.fill(p); for (const d of s.decks) if (d.kind === 'rail' || d.kind === 'cut') m.fill(d.poly); m.grow(3); } return m.tight(); }
export class Trains {
  static readonly MAX = 12;
  readonly trains: readonly Train[] = Array.from({ length: Trains.MAX }, () => new Train()); readonly routes: readonly RailRoute[];
  /** Trains in the yard. */ readonly rakes: Rake[];
  /** Coaches of the shortest and of the longest train. */ private readonly coaches: readonly [number, number];
  /** For every fourth metre of each route the speed at which a train may be there, seeing what comes and how long it is itself. */ private readonly top: Float32Array[];
  private readonly of = new Map<Group, number[]>(); private readonly due = new Float32Array(GROUPS.length); private readonly want = new Uint8Array(GROUPS.length);
  /** Open ground and the railway itself, in cells of 4 m: how far one sees a train. */ private readonly open: Mask; private readonly along: Float32Array;
  private made = 1; private look = 0; private readonly rnd: Rand; private readonly P = new Float64Array(2); private readonly order: Train[] = [];

  constructor(s: StreetsFile, readonly ctx: Ctx, routes: readonly Route[], coaches: number, seed: number, /** from the build */ open: Mask | null = null) {
    this.routes = routes as readonly RailRoute[]; this.coaches = coaches >= 8 ? [10, 12] : [coaches, coaches]; this.rnd = new Rand(seed ^ 0x7a1); this.rakes = yard(s);
    this.routes.forEach((r, q) => { const g = LINES[r.way]!.group, l = this.of.get(g); if (l) l.push(q); else this.of.set(g, [q]); });
    this.top = this.routes.map((r) => {
      const n = r.near[0]!.length, o = new Float32Array(n), len = Math.round((LINES[r.way]!.group.startsWith('airport') ? 84 : LOCO + this.coaches[1] * (COACH + GAP)) / 4);
      for (let k = 0; k < n; k++) { let v = 99; for (let j = Math.max(0, k - len); j <= k; j += 5) v = Math.min(v, limitAt(r.x[j * 4]!)); o[k] = Math.min(v, limitAt(r.x[k * 4]!)); }
      for (let k = n - 2; k >= 0; k--) o[k] = Math.min(o[k]!, Math.sqrt(o[k + 1]! ** 2 + 8 * BRAKE)); return o;
    });
    this.open = open ?? sightOf(s, this.routes.length > 0); const pts: number[] = [];
    for (const r of [this.routes[0], this.routes[7]]) if (r) for (let i = 0; i < r.n; i += 40) pts.push(r.x[i]!, r.z[i]!); this.along = Float32Array.from(pts);
  }
  get count(): number { let n = 0; for (const t of this.trains) if (t.on >= 0) n++; return n; }

  /** Everything as if it had been running for a while. */
  fill(): void {
    for (const t of this.trains) t.on = -1; if (!this.routes.length) return; this.want.fill(0); for (let g = 0; g < GROUPS.length; g++) this.due[g] = this.rnd.next();
    for (let i = 0; i < 2400; i++) this.step(0.5, true); for (const t of this.trains) t.seen = 0;
  }

  // ---- who may go where
  /** Is the way from metre a to b of route q free of all other trains, and of what they have reserved? */
  private free(q: number, a: number, b: number, self: Train | null): boolean {
    const r = this.routes[q]!;
    for (const t of this.trains) {
      if (t === self || t.on < 0) continue; const ta = t.s - t.len - 10, tb = Math.max(t.s, t.to) + 6; if (t.on === q) { if (ta < b && tb > a) return false; continue; }
      const near = r.near[t.on]!, k1 = Math.min(near.length - 1, Math.ceil(b / 4)); for (let k = Math.max(0, Math.floor(a / 4)); k <= k1; k++) { const o = near[k]! * 4; if (o >= 0 && o >= ta - 4 && o <= tb + 4) return false; }
    }
    return true;
  }
  /** Where a train that sets off for hold h of route q has its way to: that hold, or the end and beyond. */
  private goal(q: number, h: number): number { const r = this.routes[q]!; return h < r.holds.length ? r.holds[h]!.s : r.n + 400; }

  private start(g: Group): boolean {
    const t = this.trains.find((o) => o.on < 0), set = this.of.get(g); if (!t || !set) return false; const airport = g === 'airportIn'; if (airport && (UP_END === undefined || UP_MID === undefined)) return true; const from = this.rnd.int(set.length);
    for (let i = 0; i < set.length; i++) {
      const q = set[(from + i) % set.length]!, to = this.goal(q, 0); if (!this.free(q, -400, to, null)) continue;
      t.on = q; t.s = 0; t.to = to; t.hold = 0; t.rest = false; t.wait = 0; t.serial = this.made++; t.seen = 0; t.bell = 0; t.ask = 0; t.v = this.top[q]![0]!; t.away = 0;
      const r = this.routes[q]!; if (airport) this.couple(t, [UP_END!, UP_MID!, UP_END!], 2); else { const n = this.coaches[0] + 2 * this.rnd.int((this.coaches[1] - this.coaches[0]) / 2 + 1), east = r.x[r.n - 1]! > r.x[0]!, l: number[] = [VT.Loco]; for (let k = 1; k <= n; k++) l.push(k === n && CAB !== undefined ? CAB : VT.Coach); this.couple(t, east || CAB === undefined ? l : l.reverse(), east || CAB === undefined ? (CAB === undefined ? 99 : n) : -1); }
      return true;
    }
    return false;
  }
  /** Puts cars together, from the front; `turned`: from this one on they stand backwards, -1 = all but the first. */
  private couple(t: Train, cars: readonly number[], turned: number): void { t.cars = cars.length; t.len = -GAP; cars.forEach((c, k) => { t.car[k] = c; t.back[k] = turned < 0 ? (k ? 1 : 0) : k >= turned ? 1 : 0; t.len += DIMS[c]!.length + GAP; }); }
  /** The airport train goes back the way it came: what was its rear is its front. */
  private reverse(t: Train): boolean {
    const q = this.of.get('airportOut')?.[0]; if (q === undefined) return false; const r = this.routes[q]!; this.at(t.on, t.s - t.len); let b = 0, bd = 1e9; for (let i = 0; i < Math.min(r.n, 700); i++) { const d = hypot(r.x[i]! - this.P[0]!, r.z[i]! - this.P[1]!); if (d < bd) { bd = d; b = i; } }
    const to = this.goal(q, 0); if (!this.free(q, b - t.len, to, t)) return false; t.on = q; t.s = b; t.to = to; t.hold = 0; t.serial = this.made++; return true;
  }

  update(dt: number): void { this.step(dt, false); }
  private step(dt: number, mute: boolean): void {
    if (!this.routes.length) return; const c = this.ctx, h = Math.floor(c.hour) % 24, rnd = this.rnd;
    this.look -= dt; const ask = this.look < 0; if (ask) this.look = 1.5;
    for (let g = 0; g < GROUPS.length; g++) { const e = GROUPS[g]!; this.due[g] = this.due[g]! - (dt * TIMES[e][h]!) / 3600; if (this.due[g]! < 0) { this.due[g] = rnd.range(0.75, 1.25); this.want[g] = Math.min(2, this.want[g]! + 1); } if (ask && this.want[g] && this.start(e)) this.want[g] = this.want[g]! - 1; }
    for (const t of this.trains) {
      if (t.on < 0) continue; const r = this.routes[t.on]!, at = r.holds[t.hold], gap = t.to - t.s; let a = 0;
      if (t.rest) { if ((t.wait -= dt) < 0) { t.wait = 1.5; const last = t.hold === r.holds.length - 1 && !r.rimEnd; if (last ? this.reverse(t) : this.free(t.on, t.s + 2, this.goal(t.on, t.hold + 1), t)) { t.rest = false; if (!last) { t.hold++; t.to = this.goal(t.on, t.hold); } } } continue; }
      // a signal: the driver sees it from afar and does not slow down if the way behind it is free
      if (at?.kind === 'signal' && gap < 90 + (t.v * t.v) / BRAKE && (t.ask -= dt) < 0) { t.ask = 1; if (this.free(t.on, t.to, this.goal(t.on, t.hold + 1), t)) { t.hold++; t.to = this.goal(t.on, t.hold); } }
      const left = t.to - t.s, vm = Math.min(this.top[t.on]![clamp(Math.floor(t.s / 4), 0, this.top[t.on]!.length - 1)]!, Math.sqrt(2 * BRAKE * Math.max(0, left)));
      if (left < 0.04 || (t.v < 0.04 && left < 2)) { t.v = 0; if (at && at.kind !== 'signal') { t.rest = true; t.wait = at.kind === 'union' ? rnd.range(110, 230) : rnd.range(35, 55); } continue; }
      a = t.v > vm ? (vm - t.v) / Math.max(dt, 0.05) : GO; t.v = a < 0 ? Math.max(vm, t.v - BRAKE * 1.5 * dt) : Math.min(vm, t.v + GO * dt); t.s += t.v * dt; t.away += t.v * dt;
      // the bell rings while it rolls through a station
      if (!mute && t.v > 0.3 && (t.bell -= dt) <= 0) { t.bell = 1.6; this.at(t.on, t.s - 4); const x = this.P[0]!, z = this.P[1]!; if ((Math.abs(x) < 330 || (at?.kind === 'stop' && left < 330)) && hypot(x - c.x, z - c.z) < 190) c.emit('bell', x, z); }
      if (t.s - t.len > r.n) t.on = -1;
    }
  }
  private at(q: number, s: number): void { const r = this.routes[q]!, i = clamp(Math.floor(s), 0, r.n - 2), t = s - i; this.P[0] = r.x[i]! + (r.x[i + 1]! - r.x[i]!) * t; this.P[1] = r.z[i]! + (r.z[i + 1]! - r.z[i]!) * t; }
  /** Height of the bed below the point that `at` has just found. */
  private bed(q: number, s: number): number { const r = this.routes[q]!, i = clamp(Math.floor(s), 0, r.n - 2), t = clamp(s - i, 0, 1); return (farNorth(this.P[0]!, this.P[1]!) ? farBed(this.P[0]!, this.P[1]!) : bedAt(this.P[0]!, this.P[1]!)) + r.up[i]! + (r.up[i + 1]! - r.up[i]!) * t; }

  // ---- what of it is drawn
  /** Nothing but open ground and railway between the camera and a point? (Beyond the modelled part nothing is known to be in the way.) */
  private clear(x: number, z: number): boolean {
    const c = this.ctx, d = hypot(x - c.x, z - c.z), n = Math.floor(d / 6), ex = (x - c.x) / n, ez = (z - c.z) / n; let shut = 0; for (let i = 1; i < n; i++) { const px = c.x + ex * i, pz = c.z + ez * i; if (this.open.at(px, pz) || !inCore(px, pz)) shut = 0; else if (++shut >= 10) return false; } return true;
  }
  /** Is a train worth drawing? Always from above and from beside the tracks, else when it is near or there is an open view of it. Decided for whole trains; one that was in sight stays for a while. */
  private visible(t: Train, beside: boolean): boolean {
    const c = this.ctx; t.near = 1e9; let sight = c.y > 14 || beside; for (let k = 0; k <= 4; k++) { this.at(t.on, t.s - (t.len * k) / 4); const d = hypot(this.P[0]! - c.x, this.P[1]! - c.z); if (d < t.near) t.near = d; if (!sight && (c.frame + k * 2 + t.serial) % 10 === 0 && this.clear(this.P[0]!, this.P[1]!)) sight = true; }
    if (sight || t.near < 1200) t.seen = 200; else if (t.seen) t.seen--; return t.seen > 0;
  }
  private beside(): boolean { const c = this.ctx, p = this.along; for (let i = 0; i < p.length; i += 2) { const dx = p[i]! - c.x, dz = p[i + 1]! - c.z; if (dx * dx + dz * dz < 8100) return true; } return false; }
  /** How many of the seven wait in the yard. */
  private resting(): number { const h = this.ctx.hour; return h < 5.4 || h > 21 ? 7 : h > 6.6 && h < 9.3 || h > 15.8 && h < 18.8 ? 2 : h < 6.6 || h > 18.8 ? 4 : 6; }
  private writeYard(o: VehicleState, at: number, max: number, beside: boolean): number {
    const c = this.ctx, stay = this.resting(), dark = c.night > 0.2 || c.storm > 0.5, late = c.hour > 22.5 || c.hour < 5; // (cleaners go through most of them in the evening, later only some stay lit)
    for (let j = 0; j < this.rakes.length; j++) {
      const r = this.rakes[j]!; if (at + r.n > max) break; let near = 1e9, sight = false;
      for (let k = 0; k < r.n; k += 3) { const d = hypot(r.x[k]! - c.x, r.z[k]! - c.z); near = Math.min(near, d); if (!sight && (c.y > 14 || beside || (c.frame + k + j) % 15 === 0 && this.clear(r.x[k]!, r.z[k]!))) sight = true; }
      if (!r.seen) r.here = r.rank < stay; if (near < 260 || sight) r.seen = 200; else if (r.seen) r.seen--; if (!r.seen || !r.here) continue;
      for (let k = 0; k < r.n; k++, at++) {
        o.id[at] = (0x6ffff000 | (j << 4) | k) >>> 0; o.type[at] = k ? VT.Coach : VT.Loco; o.x[at] = r.x[k]!; o.z[at] = r.z[k]!; o.y[at] = r.y[k]!; o.yaw[at] = r.yaw[k]!; o.pitch[at] = r.pitch[k]!;
        o.speed[at] = 0; o.dist[at] = 0; o.steer[at] = 0; o.tint[at] = numbered(j + 1, k); o.lights[at] = k && dark && (late ? (j * 5 + 1) % 3 === 0 : j % 4 !== 1) ? LIGHT.Interior : 0;
      }
    }
    return at;
  }
  write(o: VehicleState, at: number, max: number): number {
    if (!this.routes.length) return this.writeYard(o, at, max, false);
    const c = this.ctx, P = this.P, dark = c.night > 0.2 || c.storm > 0.5, beside = this.beside(), l = this.order; l.length = 0;
    // the nearest first, should there not be room for all
    for (const t of this.trains) if (t.on >= 0 && this.visible(t, beside)) { let i = l.push(t) - 1; while (i && l[i - 1]!.near > t.near) { l[i] = l[i - 1]!; i--; } l[i] = t; }
    for (const t of l) {
      if (at + t.cars > max) break; let s = t.s;
      for (let k = 0; k < t.cars; k++, at++) {
        const type = t.car[k]!, { length: L, wheelbase: wb } = DIMS[type]!, back = t.back[k] === 1; if (k) s -= GAP;
        // both bogies ride on the rails
        this.at(t.on, s - L / 2 + wb / 2); const x0 = P[0]!, z0 = P[1]!, y0 = this.bed(t.on, s - L / 2 + wb / 2); this.at(t.on, s - L / 2 - wb / 2); const dx = x0 - P[0]!, dz = z0 - P[1]!, y1 = this.bed(t.on, s - L / 2 - wb / 2), rise = Math.atan2(y0 - y1, hypot(dx, dz));
        o.id[at] = (0x60000000 | ((t.serial & 0xffffff) << 4) | k) >>> 0; o.type[at] = type; o.x[at] = (x0 + P[0]!) / 2; o.z[at] = (z0 + P[1]!) / 2; o.y[at] = (y0 + y1) / 2 + RAIL_TOP; o.yaw[at] = back ? Math.atan2(dx, dz) : Math.atan2(-dx, -dz); o.pitch[at] = back ? -rise : rise; o.speed[at] = t.v; o.dist[at] = back ? -t.away : t.away; o.steer[at] = 0; o.tint[at] = numbered(t.serial, k);
        o.lights[at] = (k ? 0 : LIGHT.Head) | (dark ? LIGHT.Interior : 0) | (k === t.cars - 1 ? LIGHT.Brake : 0); s -= L;
      }
    }
    return this.writeYard(o, at, max, beside);
  }
}
