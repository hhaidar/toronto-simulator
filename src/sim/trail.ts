/**
 * Cyclists on the recreational trail along the harbour: two directions on one path, slower ones are overtaken when nobody comes the
 * other way, everybody brakes for people on foot and waits where the trail crosses a street.
 */
import type { StreetsFile } from '../shared/city-types.ts';
import { CURB_H } from '../shared/geo-ref.ts';
import { landAt } from '../shared/land.ts';
import type { Ctx } from './ctx.ts';
import type { Owned } from './own.ts';
import { at24, bikers, RIDES } from './demand.ts';
import type { Net } from './lanes.ts';
import type { Signals } from './signals.ts';
import type { Traffic } from './traffic.ts';
import { DIMS, LIGHT, VT, type PedState, type VehicleState } from './types.ts';
import { Rand, clamp, hypot, lerp, resample, smooth, yawOf } from './util.ts';

const MAX = 48, STEP = 2, REACH = 420, /** metres to the right of the middle line */ KEEP = 0.95, WHEELBASE = 1.05;

/** A stretch of the line on the carriageway. `ends`: ends of streets whose walk signal counts; none = look out for cars. */
interface Cross { s0: number; s1: number; x: number; z: number; ends: number[] }
interface Line { n: number; x: Float32Array; z: Float32Array; /** height: the trail lies level with the pavement and dips where it crosses a street */ y: Float32Array; /** unit direction */ dx: Float32Array; dz: Float32Array; cross: Cross[] }

export class Trail {
  private readonly lines: Line[]; private readonly rnd: Rand; /** The visitor's vehicles, see own.ts. */ own: Owned | null = null;
  // riders; `s` is always counted from the start of the line, `way` is +1 or -1 along it
  private n = 0; private serial = 0;
  private readonly line = new Uint8Array(MAX); private readonly way = new Int8Array(MAX); private readonly s = new Float32Array(MAX); private readonly v = new Float32Array(MAX); private readonly v0 = new Float32Array(MAX);
  private readonly off = new Float32Array(MAX); private readonly aim = new Float32Array(MAX); private readonly slow = new Float32Array(MAX); private readonly dist = new Float32Array(MAX); private readonly tint = new Float32Array(MAX); private readonly turn = new Float32Array(MAX); private readonly id = new Uint32Array(MAX);
  private readonly P = new Float32Array(5);
  /** Riders on their way, for tests. */ get count(): number { return this.n; }

  constructor(s: StreetsFile, net: Net, readonly sig: Signals, readonly ctx: Ctx, readonly tr: Traffic, seed: number) {
    this.rnd = new Rand(seed ^ 0x7a11);
    this.lines = ((s as StreetsFile & { trails?: number[][] }).trails ?? []).filter((l) => l.length >= 8).slice(0, 8).map((l) => {
      const p = resample(l, STEP), n = p.length >> 1, o: Line = { n, x: new Float32Array(n), z: new Float32Array(n), y: new Float32Array(n).fill(CURB_H), dx: new Float32Array(n), dz: new Float32Array(n), cross: [] };
      // round the corners of the map's line a little: a bicycle does not turn on the spot
      for (let i = 0; i < n; i++) { let x = 0, z = 0, w = 0; const r = Math.min(3, i, n - 1 - i); for (let k = -r; k <= r; k++) { const q = r + 1 - Math.abs(k); x += p[2 * (i + k)]! * q; z += p[2 * (i + k) + 1]! * q; w += q; } o.x[i] = x / w; o.z[i] = z / w; o.y[i] = CURB_H + landAt(o.x[i]!, o.z[i]!); }
      for (let i = 0; i < n; i++) { const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1), dx = o.x[b]! - o.x[a]!, dz = o.z[b]! - o.z[a]!, d = hypot(dx, dz) || 1; o.dx[i] = dx / d; o.dz[i] = dz / d; }
      for (let i = 0; i < n; i++) if (ctx.road.at(o.x[i]!, o.z[i]!)) {
        const a = i; let b = i; for (let k = i; k < Math.min(n, b + 4); k++) if (ctx.road.at(o.x[k]!, o.z[k]!)) b = k;
        for (let k = a; k <= b; k++) o.y[k] = 0; i = b; if (b > a) o.cross.push(crossing(s, net, sig, o, a, b));
      }
      return o;
    });
  }

  private at(l: Line, s: number): void {
    const u = clamp(s / STEP, 0, l.n - 1.001), i = Math.floor(u), t = u - i, P = this.P;
    P[0] = lerp(l.x[i]!, l.x[i + 1]!, t); P[1] = lerp(l.z[i]!, l.z[i + 1]!, t); P[2] = lerp(l.dx[i]!, l.dx[i + 1]!, t); P[3] = lerp(l.dz[i]!, l.dz[i + 1]!, t); P[4] = lerp(l.y[i]!, l.y[i + 1]!, t);
  }
  /** How many there should be now, given the metres of trail within reach. */
  private wanted(): number { let m = 0; const c = this.ctx; for (const l of this.lines) for (let i = 0; i < l.n; i += 8) if (hypot(l.x[i]! - c.cx, l.z[i]! - c.cz) < REACH) m += STEP * 8; return Math.min(MAX, m * 0.036 * at24(RIDES.leisure, c.hour) * bikers(c)); }
  private want = 0;

  private add(l: number, s: number, way: number): void {
    const i = this.n++, r = this.rnd, fast = r.next(); this.line[i] = l; this.way[i] = way; this.s[i] = s; this.v0[i] = this.v[i] = fast < 0.16 ? r.range(7, 8.6) : r.range(4.1, 6.3); this.off[i] = this.aim[i] = KEEP * way + r.range(-0.15, 0.2) * way;
    this.slow[i] = this.turn[i] = 0; this.dist[i] = r.range(0, 9); this.tint[i] = r.next(); this.id[i] = (0x70000000 | (this.serial++ & 0xffffff)) >>> 0;
  }
  private drop(i: number): void { const k = --this.n; if (i === k) return; for (const a of [this.line, this.way, this.s, this.v, this.v0, this.off, this.aim, this.slow, this.dist, this.tint, this.turn, this.id]) a[i] = a[k]!; }
  private clear(l: number, s: number, way: number, room: number): boolean { for (let i = 0; i < this.n; i++) if (this.line[i] === l && this.way[i] === way && Math.abs(this.s[i]! - s) < room) return false; for (const c of this.lines[l]!.cross) if (s > c.s0 - 4 && s < c.s1 + 4) return false; return true; }
  /** One more rider somewhere within reach; `seen` allows places in view, for the start. */
  private bring(seen: boolean): void {
    if (this.n >= MAX) return; const l = this.rnd.int(this.lines.length), L = this.lines[l]!, s = this.rnd.range(4, (L.n - 1) * STEP - 4), c = this.ctx; this.at(L, s); const x = this.P[0]!, z = this.P[1]!;
    const way = this.rnd.next() < 0.5 ? 1 : -1; if (hypot(x - c.cx, z - c.cz) < REACH && (seen || c.hidden(x, z, 50, 340)) && this.clear(l, s, way, 7)) this.add(l, s, way);
  }
  fill(): void { this.n = 0; if (!this.lines.length) return; this.want = this.wanted(); for (let q = 0; q < 900 && this.n < this.want; q++) this.bring(true); }

  /** Free road ahead of rider i at a crossing: 0 = stop there. */
  private mayGo(c: Cross): boolean {
    if (c.ends.length) { for (const e of c.ends) if (this.sig.walk(e) !== 2) return false; return true; }
    const tr = this.tr; for (let v = 0; v < tr.hi; v++) if (tr.alive[v] && tr.vel[v]! > 0.6) { const dx = c.x - tr.x[v]!, dz = c.z - tr.z[v]!, d = hypot(dx, dz); if (d < 6 + tr.vel[v]! * 3.2 && (d < 5 || -Math.sin(tr.yaw[v]!) * dx - Math.cos(tr.yaw[v]!) * dz > 0.6 * d)) return false; }
    return true;
  }

  update(dt: number, folk: PedState): void {
    if (!this.lines.length) return; const c = this.ctx, P = this.P;
    if (c.frame % 45 === 0) this.want = this.wanted();
    if (this.n < this.want) this.bring(false);
    for (let i = this.n - 1; i >= 0; i--) {
      const L = this.lines[this.line[i]!]!, way = this.way[i]!, s = this.s[i]!, v = this.v[i]!; this.at(L, s); const x = P[0]! - P[3]! * this.off[i]!, z = P[1]! + P[2]! * this.off[i]!, hx = P[2]! * way, hz = P[3]! * way, d = hypot(x - c.cx, z - c.cz), end = (L.n - 1) * STEP;
      if (s < 2 || s > end - 2 || d > REACH + 60 || ((this.n > this.want + 2 || d > REACH) && (c.frame + i) % 60 === 0 && c.hidden(x, z, 60, 380))) { this.drop(i); continue; }
      // a few times a second: whom to follow, whom to pass, who is walking there
      if ((c.frame + i) % 6 === 0) {
        let gap = 1e9, vl = 0, left = 1e9; for (let k = 0; k < this.n; k++) if (k !== i && this.line[k] === this.line[i]) { const g = (this.s[k]! - s) * way; if (g < -3 || g > 60) continue; if (this.way[k] === way) { if (g > 0 && g < gap && Math.abs(this.off[k]! - this.off[i]!) < 0.75) { gap = g; vl = this.v[k]!; } else if (g < 5 && Math.abs(this.off[k]! - this.off[i]!) >= 0.75) left = Math.min(left, Math.abs(g)); } else left = Math.min(left, g > 0 ? g / (1 + this.v[k]! / Math.max(1, v)) : 1e9); }
        const passing = Math.abs(this.aim[i]! - KEEP * way) > 0.5;
        if (!passing && gap < 14 && vl < this.v0[i]! - 0.7 && left > 34) this.aim[i] = -0.35 * way; else if (passing && (gap > 5 || left < 12) && !this.beside(i)) this.aim[i] = KEEP * way;
        let top = this.v0[i]! * (1 - 0.35 * c.slick) * bend(L, s, way);
        if (gap < 1e9) top = Math.min(top, vl + (gap - 3.2) * 0.45);
        const free = top;
        if (d < 170) for (let k = 0; k < folk.count; k++) { const dx = folk.x[k]! - x, dz = folk.z[k]! - z; if (dx > 14 || dx < -14 || dz > 14 || dz < -14) continue; const f = dx * hx + dz * hz, a = Math.abs(dx * hz - dz * hx); if (f > 0.3 && f < 13 && a < 0.75 + f * 0.03) top = Math.min(top, Math.max(0, (f - 2.2) * 0.62)); }
        if (c.playerOn) { const dx = c.px - x, dz = c.pz - z, f = dx * hx + dz * hz; if (f > 0.2 && f < 13 && Math.abs(dx * hz - dz * hx) < 0.95) top = Math.min(top, Math.max(0, (f - 2) * 0.6)); }
        if (this.own) for (const o of this.own.list) if (Math.abs(o.y) < 2.5) for (let f = 1; f < 13; f += 1.5) if (this.own.apart(o, x + hx * f, z + hz * f) < 0.55) { top = Math.min(top, Math.max(0, (f - 1.8) * 0.6 + Math.max(0, o.vx * hx + o.vz * hz))); break; }
        if (top < free && v > 2 && top < v - 0.7 && this.tint[i]! < 0.6) c.ring(x, z, 9 + 26 * this.tint[i]!); // on foot, and in the way
        for (const q of L.cross) { const g = way > 0 ? q.s0 - s : s - q.s1; if (g < -0.5 || g > 32 || (g < (v * v) / 5.2 - 0.5)) continue; if (!this.mayGo(q)) top = Math.min(top, Math.max(0, Math.sqrt(2 * 1.7 * Math.max(0, g - 1.4)) - 0.25)); }
        this.slow[i] = top;
      }
      const a = clamp((this.slow[i]! - v) * 1.6, -3.4, 1.05), w = Math.max(0, v + a * dt); this.v[i] = w; this.s[i] = s + (v + w) * 0.5 * dt * way; this.dist[i] = this.dist[i]! + (v + w) * 0.5 * dt;
      const side = clamp((this.aim[i]! - this.off[i]!) * 1.4, -0.9, 0.9) * Math.min(1, w / 2.5); this.off[i] = this.off[i]! + side * dt; this.turn[i] = this.turn[i]! + (Math.atan2(side * way, Math.max(1.5, w)) - this.turn[i]!) * Math.min(1, dt * 5);
    }
  }
  /** Somebody rides next to me on my own side: stay out. */
  private beside(i: number): boolean { for (let k = 0; k < this.n; k++) if (k !== i && this.line[k] === this.line[i] && this.way[k] === this.way[i] && Math.abs(this.s[k]! - this.s[i]!) < 3.4) return true; return false; }

  write(o: VehicleState, at: number, max: number): number {
    const c = this.ctx, P = this.P;
    for (let i = 0; i < this.n && at < max; i++, at++) {
      const L = this.lines[this.line[i]!]!, way = this.way[i]!; this.at(L, this.s[i]!); const ax = P[2]!, az = P[3]!, x = P[0]! - az * this.off[i]!, z = P[1]! + ax * this.off[i]!, y = P[4]!; this.at(L, this.s[i]! + way * WHEELBASE); const curl = ax * P[3]! - az * P[2]!;
      o.id[at] = this.id[i]!; o.type[at] = VT.Cyclist; o.x[at] = x; o.y[at] = y; o.z[at] = z; o.yaw[at] = yawOf(ax * way, az * way) - this.turn[i]!; o.pitch[at] = Math.atan2(P[4]! - y, WHEELBASE); o.speed[at] = this.v[i]!; o.roll[at] = clamp((this.v[i]! ** 2 * curl * 0.1) / WHEELBASE, -0.3, 0.3); o.dist[at] = this.dist[i]!; o.steer[at] = clamp(-curl - this.turn[i]! * 0.5, -0.5, 0.5); o.tint[at] = this.tint[i]!; o.lights[at] = c.dim > 0.3 ? LIGHT.Head : 0;
    }
    return at;
  }
}

/** Slower where the line turns within the next metres. */
function bend(l: Line, s: number, way: number): number { const i = clamp(Math.round(s / STEP), 0, l.n - 1), k = clamp(i + way * 6, 0, l.n - 1), c = l.dx[i]! * l.dx[k]! + l.dz[i]! * l.dz[k]!; return lerp(0.45, 1, smooth(0.75, 0.985, c)); }

function crossing(s: StreetsFile, net: Net, sig: Signals, l: Line, a: number, b: number): Cross {
  const i0 = Math.max(0, a - 1), i1 = Math.min(l.n - 1, b + 1), x0 = l.x[i0]!, z0 = l.z[i0]!, x1 = l.x[i1]!, z1 = l.z[i1]!, ends: number[] = [];
  net.streets.edges.forEach((e, k) => {
    if (e.elev) return;
    for (let i = 2; i < e.pts.length; i += 2) {
      const ax = e.pts[i - 2]!, az = e.pts[i - 1]!, bx = e.pts[i]!, bz = e.pts[i + 1]!, d = (x1 - x0) * (bz - az) - (z1 - z0) * (bx - ax); if (Math.abs(d) < 1e-6) continue;
      const t = ((ax - x0) * (bz - az) - (az - z0) * (bx - ax)) / d, u = ((ax - x0) * (z1 - z0) - (az - z0) * (x1 - x0)) / d; if (t < 0 || t > 1 || u < 0 || u > 1) continue;
      const mx = lerp(x0, x1, t), mz = lerp(z0, z1, t), na = s.nodes[e.a]!, nb = s.nodes[e.b]!, node = hypot(na.x - mx, na.z - mz) < hypot(nb.x - mx, nb.z - mz) ? e.a : e.b, q = s.nodes[node]!, end = sig.endOf(node, k);
      if (end >= 0 && sig.endCtrl[end]! >= 0 && hypot(q.x - mx, q.z - mz) < 45 && !ends.includes(end)) ends.push(end); break;
    }
  });
  const m = (a + b) >> 1; return { s0: a * STEP - 1, s1: b * STEP + 1, x: l.x[m]!, z: l.z[m]!, ends };
}

/** Length of a bicycle, for tests. */
export const BIKE = DIMS[VT.Cyclist]!.length;
