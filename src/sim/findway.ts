/**
 * How a car gets back into traffic from wherever somebody has left it: forwards and backwards in arcs that its front wheels can steer, past walls, posts and parked cars, until it
 * stands beside a lane in the right direction. A search over place and heading (hybrid A*), a little of it in every step of the simulation.
 */
import { WORLD } from '../shared/geo-ref.ts';
import { swingIn } from './bays.ts';
import { F, LANE, type Net } from './lanes.ts';
import { between } from './own.ts';
import { clamp, hypot, wrap } from './util.ts';

/** Metres each way from where the car stands that the search knows. */ const HALF = 36;
/** Squares: for what is in the way, for the distance to a lane, for places already tried; and headings. */ const FINE = 0.25, COARSE = 1, CELL = 0.5, TURNS = 24;
const NF = (2 * HALF) / FINE, NC = (2 * HALF) / COARSE, NS = (2 * HALF) / CELL, MOST = 60000, TRIES = 9000;
/** Metres of one arc, and how far the wheels are turned in it. */ const STEP = 0.7, STEER = [0, 0.5, -0.5, 1, -1];

export interface Shape { len: number; hw: number; /** axle to axle, front bumper to front axle */ wb: number; oh: number; /** tightest curve, 1/m */ bend: number; /** Half its real width, where `hw` is less: that is for walls, other vehicles are kept clear of all of it; and how clear, m; and how deep it may scrape along one that it touches already. */ full: number; keep: number; scrape: number }
export interface Box { x: number; z: number; yaw: number; hl: number; hw: number }
/** Where the middle of the rear axle goes, every SPACE metres: place, heading, curvature (to the left), forwards or backwards. Ends beside lane `el` at arc length `s` of the front axle, `off` to the right of it. */
export interface Way { n: number; x: Float64Array; z: Float64Array; yaw: Float64Array; bend: Float32Array; dir: Int8Array; el: number; s: number; off: number }
export const SPACE = STEP / 2;

export class Finder {
  private readonly cells = new Uint8Array(NF * NF); private readonly far = new Float32Array(NC * NC); private readonly best = new Float32Array(NS * NS * TURNS); private readonly heads = new Int32Array(NC * NC); private readonly thin = new Uint8Array(NC * NC);
  private readonly X = new Float32Array(MOST); private readonly Z = new Float32Array(MOST); private readonly A = new Float32Array(MOST); private readonly G = new Float32Array(MOST); private readonly from = new Int32Array(MOST); private readonly how = new Int8Array(MOST);
  private readonly heap = new Int32Array(MOST); private readonly key = new Float32Array(MOST); private x0 = 0; private z0 = 0; private r = 1; private discs: number[] = []; private boxes: readonly Box[] = []; private c!: Shape; private mid = 0;
  /** Points of lanes: x, z, heading, lane, arc length, next in the same square. */ private readonly goals: number[] = [];
  /** It stands on the ground, where there are sidewalks beside the road. */ private flat = true;
  constructor(private readonly net: Net, /** Is something solid within r of that point? */ private readonly solid: (x: number, z: number, r: number) => boolean, private readonly road: (x: number, z: number) => boolean) {}

  /** Can a disc stand there? 1 yes, 2 no, 3 only if the vehicles beside it, looked at closely, leave room. Every square is looked at once. */
  private open(x: number, z: number): number {
    const i = Math.floor((x - this.x0) / FINE), j = Math.floor((z - this.z0) / FINE); if (i < 0 || j < 0 || i >= NF || j >= NF) return 2; const k = j * NF + i, c = this.cells[k]!; if (c) return c;
    const cx = this.x0 + (i + 0.5) * FINE, cz = this.z0 + (j + 0.5) * FINE, r = this.r; const free = cx > WORLD.minX + 10 && cx < WORLD.maxX - 10 && cz > WORLD.minZ + 10 && cz < WORLD.maxZ - 10 && !this.solid(cx, cz, r); let ok = free;
    for (let b = 0; ok && b < this.boxes.length; b++) { const o = this.boxes[b]!, dx = cx - o.x, dz = cz - o.z; const R = o.hl + o.hw + 3; if (Math.abs(dx) > R || Math.abs(dz) > R) continue; const s = Math.sin(o.yaw), c2 = Math.cos(o.yaw); ok = hypot(Math.max(0, Math.abs(-s * dx - c2 * dz) - o.hl), Math.max(0, Math.abs(c2 * dx - s * dz) - o.hw)) > r + this.c.full - this.c.hw + this.c.keep * 1.5 + FINE * 0.71; }
    return (this.cells[k] = ok ? 1 : free ? 3 : 2);
  }
  /** Could it be led through that large square? Asked generously: this only shows the direction. */
  private through(a: number, b: number): boolean { const k = b * NC + a, c = this.thin[k]!; if (c) return c === 1; const x = this.x0 + a + 0.5, z = this.z0 + b + 0.5, q = this.r * 0.6; let ok = !this.solid(x, z, q); for (const o of this.boxes) { const s = Math.sin(o.yaw), c2 = Math.cos(o.yaw), dx = x - o.x, dz = z - o.z; if (Math.abs(-s * dx - c2 * dz) < o.hl + q && Math.abs(c2 * dx - s * dz) < o.hw + q) { ok = false; break; } } this.thin[k] = ok ? 1 : 2; return ok; }
  /** Is there room for the whole car with its rear axle there? */
  private fits(x: number, z: number, yaw: number): boolean { const s = Math.sin(yaw), c = Math.cos(yaw); let close = false; for (const f of this.discs) { const o = this.open(x - s * f, z - c * f); if (o === 2) return false; if (o === 3) close = true; } return !close || this.passes(x, z, yaw); }
  /** Does it keep clear of every vehicle there? Those it was closer to before (x0 …) only must not come closer; along one that it touches it may scrape a little (Takeover.meets). */
  private passes(x: number, z: number, yaw: number, x0 = NaN, z0 = 0, a0 = 0): boolean {
    const { c, mid } = this, l = c.len / 2, X = x + Math.sin(yaw) * mid, Z = z + Math.cos(yaw) * mid; for (const o of this.boxes) { const R = l + o.hl + c.full; if (Math.abs(X - o.x) > R || Math.abs(Z - o.z) > R) continue; const g = between(X, Z, yaw, l, c.full, o.x, o.z, o.yaw, o.hl, o.hw); if (g >= c.keep) continue; if (x0 !== x0) return false; const was = between(x0 + Math.sin(a0) * mid, z0 + Math.cos(a0) * mid, a0, l, c.full, o.x, o.z, o.yaw, o.hl, o.hw); if (g < was - 0.005 && (was > 0.05 || g < 0.01 - c.scrape)) return false; }
    return true;
  }

  private lanes(x: number, z: number, y: number, skip: (el: number) => boolean): void {
    const n = this.net, g = this.goals; g.length = 0; this.heads.fill(-1);
    for (let e = 0; e < n.n; e++) {
      if (n.kind[e] !== LANE || n.flag[e]! & (F.Bike | F.Rail | F.Trap) || hypot(n.cx[e]! - x, n.cz[e]! - z) > n.cr[e]! + HALF * 1.2 || skip(e)) continue; const o = n.p0[e]!, m = n.pn[e]!, ds = n.ds[e]!;
      for (let i = 0; i < m - 1; i++) {
        const a = o + i, ax = n.X[a]!, az = n.Z[a]!, bx = n.X[a + 1]!, bz = n.Z[a + 1]!, l = hypot(bx - ax, bz - az); if (Math.abs(n.Y[a]! - y) > 1.2 || l < 1e-3) continue; const k = Math.max(1, Math.round(ds)), yaw = Math.atan2(ax - bx, az - bz);
        for (let q = 0; q < k; q++) { const t = q / k, s = (i + t) * ds, px = ax + (bx - ax) * t, pz = az + (bz - az) * t; if (s < 2 || s > n.len[e]! - 3) continue; const u = Math.floor((px - this.x0) / COARSE), v = Math.floor((pz - this.z0) / COARSE); if (u < 1 || v < 1 || u >= NC - 1 || v >= NC - 1) continue; g.push(px, pz, yaw, e, s, this.heads[v * NC + u]!); this.heads[v * NC + u] = g.length / 6 - 1; }
      }
    }
  }
  /** Metres from every square to the nearest lane, round whatever is in the way. */
  private *spread(): Generator<void> {
    const D = this.far.fill(1e9), Q: number[] = [], H = NC * NC; let list: number[] = [], n = 0; for (let k = 0; k < H; k++) if (this.heads[k]! >= 0) { D[k] = 0; Q.push(k); }
    // (squares wait in shelves of half a metre; that is exact enough)
    const shelves: number[][] = [Q]; for (let d = 0; d < shelves.length; d++) { list = shelves[d] ?? []; for (const k of list) { if (D[k]! < d * 0.5 - 0.5) continue; const i = k % NC, j = (k - i) / NC; if (i < 1 || j < 1 || i >= NC - 1 || j >= NC - 1) continue;
      for (let q = 0; q < 9; q++) { if (q === 4) continue; const a = i + (q % 3) - 1, b = j + ((q / 3) | 0) - 1, m = b * NC + a, w = D[k]! + (q & 1 ? 1 : 1.414); if (w >= D[m]! - 1e-3 || !this.through(a, b)) continue; D[m] = w; const s = Math.floor(w * 2); (shelves[s] ??= []).push(m); }
      if (++n % 250 === 0) yield; } }
  }
  /** The nearest lane that the car could swing into from there: its lane, arc length of the front axle and distance to the right in `hit`, and what that costs. */ private readonly hit = { el: -1, s: 0, off: 0 };
  private joins(x: number, z: number, yaw: number, c: Shape): number {
    const fx = x - Math.sin(yaw) * c.wb, fz = z - Math.cos(yaw) * c.wb, u = Math.floor((fx - this.x0) / COARSE), v = Math.floor((fz - this.z0) / COARSE), g = this.goals; let best = 1e9;
    for (let j = v - 2; j <= v + 2; j++) for (let i = u - 2; i <= u + 2; i++) { if (i < 0 || j < 0 || i >= NC || j >= NC) continue;
      for (let k = this.heads[j * NC + i]!; k >= 0; k = g[k * 6 + 5]!) {
        const a = g[k * 6 + 2]!, turn = Math.abs(wrap(yaw - a)); if (turn > 0.35) continue; const dx = fx - g[k * 6]!, dz = fz - g[k * 6 + 1]!, on = -Math.sin(a) * dx - Math.cos(a) * dz; if (Math.abs(on) > 0.6) continue; const off = Math.cos(a) * dx - Math.sin(a) * dz, turned = 1.4 * Math.abs(off) + 5 * turn; if (Math.abs(off) > 2.2 || turned >= best) continue; const cost = turned + this.beside(x, z, yaw, c); if (cost >= best) continue;
        const el = g[k * 6 + 3]!, s = g[k * 6 + 4]! + on; if (s + c.oh > this.net.len[el]! - 2 - Math.min(10, 3 * Math.abs(off) + 20 * turn) /* (askew at the end of a lane it would stand half in the next one) */ || !this.swings(el, s, off, c)) continue; best = cost; this.hit.el = el; this.hit.s = s; this.hit.off = off;
      } }
    return best;
  }
  /** Traffic does not look out for people on the sidewalk: with a wheel still up there it rather drives on by itself. */
  private beside(x: number, z: number, yaw: number, c: Shape): number { if (!this.flat) return 0; const s = Math.sin(yaw), q = Math.cos(yaw); let n = 0; for (const f of [c.wb + c.oh, c.wb * 0.5, c.wb + c.oh - c.len]) for (const w of [-c.hw, c.hw]) if (!this.road(x - s * f + q * w, z - q * f - s * w)) n++; return n && 3 + 2 * n; }
  /** Nothing in the way while it swings over (Traffic.leave)? */
  private swings(el: number, s: number, off: number, c: Shape): boolean {
    const n = this.net, D = swingIn(off, c.len), o = n.p0[el]!, m = n.pn[el]!; let rx = NaN, rz = NaN;
    for (let d = 0; d <= D + 2; d += 1) {
      const f = clamp((s + d) / n.ds[el]!, 0, m - 1.001), i = Math.floor(f), t = f - i, a = o + i, ax = n.X[a]!, az = n.Z[a]!, dx = n.X[a + 1]! - ax, dz = n.Z[a + 1]! - az, l = hypot(dx, dz) || 1, q = clamp(d / D, 0, 1), w = off * (1 - q * q * q * (q * (q * 6 - 15) + 10)), x = ax + dx * t - (dz / l) * w, z = az + dz * t + (dx / l) * w; if (s + d > n.len[el]!) return true;
      if (rx !== rx) { rx = x - (dx / l) * c.wb; rz = z - (dz / l) * c.wb; } const h = hypot(x - rx, z - rz) || 1, hx = (x - rx) / h, hz = (z - rz) / h; rx = x - hx * c.wb; rz = z - hz * c.wb; if (d > 0 && !this.fits(rx, rz, Math.atan2(-hx, -hz))) return false;
    }
    return true;
  }

  /** From the rear axle at x, z. `y`: height of the road there. Ends with null if there is no way. */
  *search(x: number, z: number, yaw: number, y: number, c: Shape, boxes: readonly Box[], skip: (el: number) => boolean): Generator<void, Way | null> {
    this.x0 = Math.round(x) - HALF; this.z0 = Math.round(z) - HALF; this.cells.fill(0); this.thin.fill(0); this.best.fill(1e9); this.boxes = boxes; this.c = c; this.mid = c.len / 2 - c.oh - c.wb; const back = c.len - c.oh - c.wb, gap = c.hw * 0.8, k = Math.max(2, Math.ceil((c.len - gap) / gap) + 1); this.discs = Array.from({ length: k }, (_, i) => -back + gap / 2 + ((c.len - gap) * i) / (k - 1)); this.r = hypot(c.hw, gap / 2) + 0.02;
    this.flat = Math.abs(y) < 0.02; this.lanes(x, z, y, skip); yield; if (!this.goals.length) return null; yield* this.spread();
    const { X, Z, A, G, from, how, heap, key, best, far } = this; let n = 1, size = 0, end = -1, total = 1e9, el = -1, es = 0, eo = 0;
    const push = (i: number, f: number): void => { let p = size++; while (p > 0) { const q = (p - 1) >> 1; if (key[heap[q]!]! <= f) break; heap[p] = heap[q]!; p = q; } heap[p] = i; key[i] = f; };
    const pop = (): number => { const top = heap[0]!, last = heap[--size]!, f = key[last]!; let p = 0; for (;;) { let q = p * 2 + 1; if (q >= size) break; if (q + 1 < size && key[heap[q + 1]!]! < key[heap[q]!]!) q++; if (key[heap[q]!]! >= f) break; heap[p] = heap[q]!; p = q; } heap[p] = last; return top; };
    const rest = (px: number, pz: number, a: number): number => { const i = Math.floor((px - Math.sin(a) * c.wb - this.x0) / COARSE), j = Math.floor((pz - Math.cos(a) * c.wb - this.z0) / COARSE); return i < 0 || j < 0 || i >= NC || j >= NC ? 1e9 : far[j * NC + i]!; };
    const near = (i: number): void => { const w = G[i]! + this.joins(X[i]!, Z[i]!, A[i]!, c); if (w < total) { total = w; end = i; el = this.hit.el; es = this.hit.s; eo = this.hit.off; } };
    X[0] = x; Z[0] = z; A[0] = yaw; G[0] = 0; from[0] = -1; how[0] = 0; near(0); push(0, 0); let tries = 0;
    while (size > 0 && tries < TRIES && n < MOST - 12) {
      const i = pop(); if (key[i]! >= total) break; const a0 = A[i]!, was = how[i]!, g0 = G[i]!, cramped = g0 < 8; if (++tries % 40 === 0) yield;
      for (let q = 0; q < 10; q++) {
        const dir = q < 5 ? 1 : -1, st = STEER[q % 5]!, ds = STEP * dir, turn = st * c.bend * ds, a1 = wrap(a0 + turn), am = a0 + turn / 2, x1 = X[i]! - Math.sin(am) * ds, z1 = Z[i]! - Math.cos(am) * ds, u = Math.floor((x1 - this.x0) / CELL), v = Math.floor((z1 - this.z0) / CELL); if (u < 0 || v < 0 || u >= NS || v >= NS) continue;
        // where it was left may touch a wall: at first it only must not get worse
        if (!this.fits(x1, z1, a1) && !(cramped && this.eases(X[i]!, Z[i]!, a0, x1, z1, a1))) continue;
        const wd = was ? (was > 0 ? 1 : -1) : dir, ws = was ? STEER[Math.abs(was) - 1]! : 0, w = g0 + STEP * (dir > 0 ? 1 : 1.7) * (this.road(x1, z1) ? 1 : 1.5) + (wd !== dir ? 3 : 0) + 0.3 * Math.abs(st - ws) + 0.1 * Math.abs(st), b = (v * NS + u) * TURNS + (Math.floor(((a1 / (2 * Math.PI) + 1) % 1) * TURNS) % TURNS); if (w >= best[b]! - 0.05) continue; let h = rest(x1, z1, a1); if (h > 1e8) { if (!cramped) continue; h = 25; }
        best[b] = w; X[n] = x1; Z[n] = z1; A[n] = a1; G[n] = w; from[n] = i; how[n] = dir * ((q % 5) + 1); if (h < 3.5) near(n); push(n, w + 1.25 * h); n++;
      }
    }
    if (end < 0) return null; const list: number[] = []; for (let i = end; i > 0; i = from[i]!) list.push(i); list.reverse(); const N = list.length * 2 + 1, w: Way = { n: N, x: new Float64Array(N), z: new Float64Array(N), yaw: new Float64Array(N), bend: new Float32Array(N), dir: new Int8Array(N), el, s: es, off: eo }; w.x[0] = x; w.z[0] = z; w.yaw[0] = yaw;
    list.forEach((i, m) => { const dir = how[i]! > 0 ? 1 : -1, b = STEER[Math.abs(how[i]!) - 1]! * c.bend; for (let q = 1; q <= 2; q++) { const o = m * 2 + q, ds = SPACE * dir, am = w.yaw[o - 1]! + (b * ds) / 2; w.x[o] = w.x[o - 1]! - Math.sin(am) * ds; w.z[o] = w.z[o - 1]! - Math.cos(am) * ds; w.yaw[o] = w.yaw[o - 1]! + b * ds; w.bend[o - 1] = b; w.dir[o - 1] = dir; } });
    if (N > 1) { w.bend[N - 1] = w.bend[N - 2]!; w.dir[N - 1] = w.dir[N - 2]!; } else w.dir[0] = 1; return w;
  }
  /** Fewer parts of the car touch something than before, or as many, while it moves away. */
  private eases(x0: number, z0: number, a0: number, x1: number, z1: number, a1: number): boolean { const count = (x: number, z: number, a: number): number => { const s = Math.sin(a), c = Math.cos(a); let n = 0; for (const f of this.discs) if (this.open(x - s * f, z - c * f) === 2) n++; return n; }; return count(x1, z1, a1) <= count(x0, z0, a0) && this.passes(x1, z1, a1, x0, z0, a0); }
}
