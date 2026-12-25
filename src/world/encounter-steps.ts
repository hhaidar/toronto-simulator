/**
 * A house that the simulation knows no door of, with a flight of steps before it and a drive of its own: how somebody of an encounter comes down there and goes up again, and how their
 * car, which waits on the drive, gets to the street and joins the others. Shop doors and places at the kerb have all that in the simulation, sim/entries.ts and sim/kerb.ts.
 */
import type { Tread } from '../shared/encounter-places.ts';
import type { Eye, Town } from './encounter-people.ts';
import { DO as KERB } from '../sim/kerb.ts';
import { LANE } from '../sim/lanes.ts';
import { PASS, type Peds } from '../sim/peds.ts';
import { DIMS, LIGHT, SEATED, type VehicleState } from '../sim/types.ts';

const ON = PASS.Stairs | PASS.Blind | PASS.High | PASS.On | PASS.Door;

/** Leads one person from tread to tread. */
export class Way {
  private k = 0; private from: Tread;
  /** `aside`: metres to the right of the line, from its tread `since` on: beside somebody, not behind them. */
  constructor(private readonly F: Peds, i: number, private readonly line: readonly Tread[], private readonly pace: number, private readonly aside = 0, private readonly since = 0) { this.from = [F.x[i]!, F.z[i]!, line[0]![2]]; this.go(i); }
  private at(k: number): Tread { const l = this.line, p = l[k]!, a = l[Math.max(0, k - 1)]!, b = l[Math.min(l.length - 1, k + 1)]!, d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, q = k < this.since ? 0 : this.aside / d; return [p[0] - (b[1] - a[1]) * q, p[1] + (b[0] - a[0]) * q, p[2]]; }
  private go(i: number): void { const p = this.at(this.k); this.F.send(i, p[0], p[1], this.k < this.line.length - 1 ? ON : ON & ~PASS.On, this.pace); }
  /** In every step of the simulation. True once they are at the end. */
  step(i: number): boolean {
    const F = this.F, a = this.from, b = this.at(this.k), dx = b[0] - a[0], dz = b[1] - a[1], u = Math.max(0, Math.min(1, ((F.x[i]! - a[0]) * dx + (F.z[i]! - a[1]) * dz) / (dx * dx + dz * dz || 1))); F.floor(i, a[2] + (b[2] - a[2]) * u);
    if (F.left(i) > (this.k < this.line.length - 1 ? 0.22 : 0.3)) return false; if (this.k === this.line.length - 1) { F.floor(i, b[2]); return true; } this.from = b; this.k++; this.go(i); return false;
  }
}

/** Metres per second on the drive, and how it gathers and loses speed; seconds that the next one in the lane has to be behind when it gets there. */ const FAST = 5.2, GAIN = 1.1, BRAKE = 1.9, GAP = 2; /** the first two from there into the street; and at so many metres before the end it is in nobody's way yet */ const OUT = 8.5, OFF = 1.9, EDGE = 11;
/** The car. What the scene does with it has the names that a car at the kerb has in sim/kerb.ts, which keeps many: here there is one, number 0. */
export class Drive {
  readonly doing = [KERB.Stand as number]; readonly flags = [0]; /** as Kerb.fare */ readonly fare = [0]; /** seconds until it sets off */ readonly t = [0];
  /** on its way along the drive; has joined the street, or has gone out of sight */ private away = false; gone = false;
  private s = 0; private v = 0; private dist = 0; private steer = 0; private slow = 0; private readonly X: number[] = []; private readonly Z: number[] = []; /** the lane that it joins, and where the front bumper is then */ private el = -1; private to = 0; /** so many metres of its way are left where the drive ends and it waits for a gap */ private stop = 0;
  private fx: number; private fz: number; private rx: number; private rz: number;
  constructor(private readonly town: Town, readonly id: number, readonly type: number, private readonly tint: number, public x: number, public z: number, public yaw: number, line: readonly (readonly [number, number])[]) {
    const d = DIMS[type]!, s = Math.sin(yaw), c = Math.cos(yaw), f = d.length / 2 - d.overhang, tr = town.kerb!.tr, n = tr.net; this.fx = x - s * f; this.fz = z - c * f; this.rx = this.fx + s * d.wheelbase; this.rz = this.fz + c * d.wheelbase;
    // the lane beside the end of the drive that goes the same way; the line runs into it
    const e = line.at(-1)!, b = line.at(-2)!, l = Math.hypot(e[0] - b[0], e[1] - b[1]) || 1, P = tr.P; let best = 26, at = 0; for (let k = 0; k < n.n; k++) if (n.kind[k] === LANE && Math.hypot(n.cx[k]! - e[0], n.cz[k]! - e[1]) < n.cr[k]! + 20) for (let q = 2; q < n.len[k]! - 52; q += 1) { tr.sample(k, q); const g = Math.hypot(P[0]! - e[0], P[2]! - e[1]); if (g < best && (P[3]! * (e[0] - b[0]) + P[4]! * (e[1] - b[1])) / l > 0.25) { best = g; this.el = k; at = q; } }
    const pts: [number, number][] = [[this.fx, this.fz], [this.fx - s * 5, this.fz - c * 5], ...line.map((q): [number, number] => [q[0], q[1]])]; const on = at + 3 + best * 1.1; if (this.el >= 0) for (const q of [0, 3, 6]) { tr.sample(this.el, on + q); pts.push([P[0]!, P[2]!]); } this.to = on + 6 + d.overhang;
    for (let k = 0; k + 1 < pts.length; k++) { const a = pts[Math.max(0, k - 1)]!, p = pts[k]!, q = pts[k + 1]!, w = pts[Math.min(pts.length - 1, k + 2)]!, m = Math.max(1, Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / 0.5)); for (let i = k ? 1 : 0; i <= m; i++) { const u = i / m, g = (i: 0 | 1): number => 0.5 * (2 * p[i] + (q[i] - a[i]) * u + (2 * a[i] - 5 * p[i] + 4 * q[i] - w[i]) * u * u + (3 * p[i] - a[i] - 3 * q[i] + w[i]) * u * u * u); this.X.push(g(0)); this.Z.push(g(1)); } if (k === line.length) this.stop = this.X.length - 1; }
    let l0 = 0; for (let k = this.stop; k + 1 < this.X.length; k++) l0 += Math.hypot(this.X[k + 1]! - this.X[k]!, this.Z[k + 1]! - this.Z[k]!); this.stop = l0;
  }
  /** As Kerb.find: below 0 once it has left its place. */ find(id: number): number { return id === this.id && !this.away ? 0 : -1; }
  /** In every step, after that of the simulation; `v`: all the cars on show. */
  step(dt: number, V: VehicleState | undefined, eye: Eye): void {
    if (this.gone) return; if (!this.away && this.doing[0] === KERB.Go && (this.t[0] = this.t[0]! - dt) < 0 && !this.blocked(eye, 4)) this.away = true; if (this.away && dt > 0) this.drive(dt, eye); if (!this.gone && V) this.show(V);
  }
  /** Is somebody in the way, so many metres ahead of the front bumper? */
  private blocked(eye: Eye, far: number): boolean {
    const F = this.town.folk, s = Math.sin(this.yaw + this.steer * 0.6), c = Math.cos(this.yaw + this.steer * 0.6), o = DIMS[this.type]!.overhang, hit = (x: number, z: number): boolean => { const dx = x - this.fx, dz = z - this.fz, a = -dx * s - dz * c, b = dx * c - dz * s; return a > -0.5 && a < o + far && Math.abs(b) < 1.45; };
    if (hit(eye.x, eye.z)) return true; for (let i = 0; i < F.n; i++) if (hit(F.x[i]!, F.z[i]!)) return true; return false;
  }
  /** Does anybody walk where it will drive on the way to the edge of the street, or are they about to? */
  private walked(left: number): boolean { const F = this.town.folk, k0 = this.index(this.s), X = this.X, Z = this.Z, k1 = Math.min(X.length - 1, k0 + Math.ceil((left - EDGE + 3) * 2)); for (let i = 0; i < F.n; i++) if (Math.hypot(F.x[i]! - this.fx, F.z[i]! - this.fz) < 22) for (let k = k0; k < k1; k += 2) for (const q of [0, 1.2, 2.4]) if (Math.hypot(F.x[i]! + F['vx'][i]! * q - X[k]!, F.z[i]! + F['vz'][i]! * q - Z[k]!) < 1.6) return true; return false; }
  /** Can it join the lane without anybody having to brake hard, with so many metres to go? As in sim/kerb.ts, only that it is on its way for some seconds: whoever has gone by until then does not count. */
  private free(left: number): boolean {
    const g = OFF * 0.8, u = Math.min(left, Math.max(0, (OUT * OUT - this.v * this.v) / (2 * g))), time = GAP + (Math.sqrt(this.v * this.v + 2 * g * u) - this.v) / g + (left - u) / OUT;
    const K = this.town.kerb!, tr = K.tr, el = this.el, s = this.to, long = DIMS[this.type]!.length; let any = false;
    for (let a = tr.elRear[el]!; a >= 0; a = tr.enAhead[a]!) { // from the last one in the lane to the first
      const w = tr.enV[a]!, at = tr.odo[w]! - tr.enBase[a]!, v = tr.vel[w]!, rear = at - tr.len[w]! - s; if (at >= s + 1) { if (rear + v * 3 < 7) return false; continue; }
      any = true; if (s - long - at > 3 + Math.max(v, Math.min(9, v + 3)) * time) continue; // it comes after this car, even if it is still gathering speed
      if (v < 5 || rear + v * (time - GAP - 1) < 6) return false; // else it has gone by before, and does not stand in a queue
    }
    return any || !K['arriving'](el, s - long, time);
  }
  private drive(dt: number, eye: Eye): void {
    const X = this.X, Z = this.Z, n = X.length, d = DIMS[this.type]!, end = this.length(), left = end - this.s, was = this.v; const joins = this.el >= 0 && left <= this.stop + 1; let top = joins ? OUT : FAST;
    { const a = this.bend(this.s + 1), b = this.bend(this.s + 5); top = Math.min(top, Math.sqrt((joins ? 2.6 : 1.3) / Math.max(0.02, Math.abs(Math.atan2(Math.sin(b - a), Math.cos(b - a))) / 4))); }
    if (this.el >= 0) for (const [at, b] of [[this.stop, 1.2], [EDGE, 1.4]] as const) if (left > at) { if (!(left < at + 9 && this.free(left) && (at === EDGE || !this.walked(left)))) top = Math.min(top, Math.sqrt(2 * b * Math.max(0, left - at - 0.4))); break; } if (this.blocked(eye, 2.2 + (was * was) / (2 * BRAKE))) top = 0;
    this.v = Math.max(0, Math.min(Math.max(top, was - BRAKE * dt), was + (joins ? OFF : GAIN) * dt)); if (this.v < was - 0.2 * dt) this.slow = 0.4; else this.slow -= dt; const m = this.v * dt; this.s += m; this.dist += m;
    const k = Math.min(n - 2, this.index(this.s)), a = Math.min(1, this.rest / (Math.hypot(X[k + 1]! - X[k]!, Z[k + 1]! - Z[k]!) || 1)); this.fx = X[k]! + (X[k + 1]! - X[k]!) * a; this.fz = Z[k]! + (Z[k + 1]! - Z[k]!) * a; const dx = this.fx - this.rx, dz = this.fz - this.rz, l = Math.hypot(dx, dz) || 1; this.rx = this.fx - (dx / l) * d.wheelbase; this.rz = this.fz - (dz / l) * d.wheelbase;
    this.yaw = Math.atan2(-dx, -dz); const back = d.length / 2 - d.overhang; this.x = this.fx - (dx / l) * back; this.z = this.fz - (dz / l) * back; const h = Math.atan2(X[k]! - X[k + 1]!, Z[k]! - Z[k + 1]!) - this.yaw; this.steer = Math.max(-0.6, Math.min(0.6, Math.atan2(Math.sin(h), Math.cos(h))));
    if (this.s < end - 0.05) return; if (this.el < 0) { this.gone = true; return; } const tr = this.town.kerb!.tr, id = tr.nextId, v = tr.spawn(this.type, this.el, this.to, this.v); if (v < 0) { this.v = 0; return; } tr.nextId = id;
    tr.id[v] = this.id; tr.tint[v] = this.tint; tr.dist[v] = this.dist; tr.hired[v] = this.fare[0] || 1; tr.leave(v, 0, 8, this.fx, this.fz, this.rx, this.rz, this.steer); this.gone = true;
  }
  private total = 0; private rest = 0; private length(): number { if (!this.total) for (let k = 1; k < this.X.length; k++) this.total += Math.hypot(this.X[k]! - this.X[k - 1]!, this.Z[k]! - this.Z[k - 1]!); return this.total; }
  /** The piece of the line that many metres along it, and in `rest` how far into it. */ private index(s: number): number { let k = 0; for (; k < this.X.length - 2; k++) { const l = Math.hypot(this.X[k + 1]! - this.X[k]!, this.Z[k + 1]! - this.Z[k]!); if (s <= l) break; s -= l; } this.rest = s; return k; }
  private bend(s: number): number { const k = this.index(Math.min(s, this.length() - 0.1)); return Math.atan2(this.X[k]! - this.X[k + 1]!, this.Z[k]! - this.Z[k + 1]!); }
  /** Adds it to the cars on show, for this frame: the simulation begins its list anew in each of its steps. */
  private show(V: VehicleState): void {
    let i = 0; while (i < V.count && V.id[i] !== this.id) i++; if (i >= V.x.length) return; if (i === V.count) V.count++; const go = this.doing[0] === KERB.Go, c = this.town.ctx;
    V.id[i] = this.id; V.type[i] = this.type; V.x[i] = this.x; V.y[i] = 0; V.z[i] = this.z; V.yaw[i] = this.yaw; V.pitch[i] = V.rock[i] = V.roll[i] = 0; V.speed[i] = this.v; V.dist[i] = this.dist; V.steer[i] = this.steer; V.tint[i] = this.tint; V.lights[i] = (this.slow > 0 ? LIGHT.Brake : 0) | (go && (!this.away || this.length() - this.s < this.stop + 14) ? LIGHT.Left : 0) | (go && c.dim > 0.3 ? LIGHT.Head : 0); V.flags[i] = this.flags[0]! | (SEATED[this.fare[0]!] ?? 0);
  }
}
