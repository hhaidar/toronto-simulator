/**
 * The news helicopter. Once in a while, mostly by day and never in bad weather, one comes in over the roofs, circles above the thickest traffic near the visitor for a
 * minute or two and leaves again. White and blue with plain letters, a camera ball under its nose. Its way is laid when it is called: always clear of the towers
 * it passes. Drawn like the aircraft of the island airport (render/water/works.wgsl); nothing is made before the first visit.
 */
import * as pc from 'playcanvas';
import type { Rotorcraft } from '../audio/rotor.ts';
import { rng } from '../core/geo.ts';
import { GLYPH } from '../models/vehicles/kit/glyphs.ts';
import { tex2D, upload } from '../render/gpu.ts';
import { rawMesh, wgslMaterial } from '../render/material.ts';
import type { Renderer } from '../render/renderer.ts';
import { place, type Pose } from '../render/water/flights.ts';
import { M, paint, Shell } from '../render/water/shell.ts';
import { ATTRS, glowing, LAYOUT, Lights, TINT } from '../render/water/works.ts';
import worksSrc from '../render/water/works.wgsl' with { type: 'text' };
import type { EnvState } from '../shared/env.ts';
import { worldGrid } from '../shared/geo-ref.ts';

type P3 = [number, number, number];
/** Flat sides of the hull, and the angle that each of them takes. */ const SIDES = 20, FLAT = (2 * Math.PI) / SIDES;
/** A light helicopter with one engine: 10.7 m of rotor, 12 m from the nose to the tail. Nose to +X, skids on y = 0, mast above the origin. */
export function chopper(): Shell {
  const s = new Shell(), white = paint(0.7, 0.7, 0.69, M.Gloss), blue = paint(0.012, 0.05, 0.2, M.Gloss), glass = paint(0.0016, 0.0014, 0.001, M.Pane), grey = paint(0.16, 0.165, 0.17, M.Gloss), dark = paint(0.03, 0.03, 0.032);
  const hull: [number, number, number][] = [[3.0, 0.05, 0.98], [2.86, 0.3, 1.0], [2.5, 0.58, 1.07], [1.9, 0.81, 1.2], [1.1, 0.93, 1.33], [0, 0.95, 1.38], [-0.9, 0.88, 1.43], [-1.6, 0.64, 1.53], [-2.3, 0.38, 1.64], [-3.2, 0.25, 1.72], [-6.6, 0.13, 1.88], [-7.2, 0.05, 1.92]];
  s.body(hull, SIDES, white);
  /** The hull at x: height of its middle and radius. Its sides are flat, SIDES of them all round, and whatever lies on it follows them. */
  const at = (x: number): [number, number] => { let i = 1; while (i < hull.length - 1 && hull[i]![0] > x) i++; const [x0, r0, y0] = hull[i - 1]!, [x1, r1, y1] = hull[i]!, f = (x0 - x) / (x0 - x1); return [y0 + (y1 - y0) * f, r0 + (r1 - r0) * f]; };
  const cuts = (a: number, b: number, marks: readonly number[]): number[] => { const lo = Math.min(a, b), hi = Math.max(a, b); return [lo, ...marks.filter((m) => m > lo + 0.01 && m < hi - 0.01).sort((p, q) => p - q), hi]; };
  /** Something thin on the hull, between two places and two angles above the horizontal, `up` metres clear of it on both sides. */
  const pane = (xa: number, xb: number, lo: number, hi: number, k = glass, up = 0.014) => {
    const X = cuts(xa, xb, hull.map((h) => h[0])), A = cuts(lo, hi, Array.from({ length: SIDES }, (_, i) => (i - SIDES / 2) * FLAT));
    for (const q of [-1, 1]) for (let i = 1; i < X.length; i++) for (let j = 1; j < A.length; j++) {
      const m = (Math.floor((A[j - 1]! + A[j]!) / 2 / FLAT) + 0.5) * FLAT, P = (x: number, a: number): P3 => { const [y, r] = at(x), d = (r * Math.cos(FLAT / 2) + up) / Math.cos(a - m); return [x, y + d * Math.sin(a), q * d * Math.cos(a)]; };
      const slope = (at(X[i - 1]!)[1] - at(X[i]!)[1]) / (X[i]! - X[i - 1]!), l = Math.hypot(1, slope), b = s.v.length / 12; for (const [x, a] of [[X[i - 1]!, A[j - 1]!], [X[i]!, A[j - 1]!], [X[i]!, A[j]!], [X[i - 1]!, A[j]!]] as const) s.v.push(...P(x, a), slope / l, Math.sin(a) / l, (q * Math.cos(a)) / l, x, a, ...k); s.idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
    }
  };
  /** How far out the side of the hull is at this height. */
  const side = (x: number, y: number): number => { const [y0, r] = at(x); let z = 9; for (let i = -SIDES / 4; i < SIDES / 4; i++) { const m = (i + 0.5) * FLAT; z = Math.min(z, (r * Math.cos(FLAT / 2) - (y - y0) * Math.sin(m)) / Math.cos(m)); } return z; };
  // a bubble of glass with a thin post in the middle, a view of the ground, doors; faintly behind it the two in front and the seats behind them
  pane(2.92, 1.46, -0.1, 1.53); pane(2.74, 2.0, -0.92, -0.17); pane(1.39, 0.42, -0.06, 0.95); pane(0.35, -0.85, -0.04, 0.92);
  const crew = paint(0.03, 0.028, 0.027, M.Gloss), seat = paint(0.021, 0.021, 0.022, M.Gloss); pane(1.18, 0.66, -0.06, 0.24, crew, 0.018); pane(1.05, 0.82, 0.3, 0.6, crew, 0.018); pane(0.12, -0.32, -0.04, 0.36, seat, 0.018); pane(1.86, 1.52, -0.1, 0.2, crew, 0.018); pane(1.74, 1.56, 0.26, 0.55, crew, 0.018);
  pane(1.9, -7.0, -1.25, -0.8, blue, 0.008); // its belly
  s.body([[0.95, 0.12, 2.2], [0.6, 0.34, 2.24], [-0.3, 0.42, 2.3], [-1.5, 0.4, 2.26], [-2.2, 0.26, 2.12], [-2.45, 0.2, 2.06]], 12, blue); s.bar([-2.3, 2.08, 0], [-2.75, 2.16, 0], 0.15, dark, 8);
  // mast, hub and the disc of the blades; a camera needs a very short exposure to see them one by one
  s.bar([0, 2.6, 0], [0, 3.05, 0], 0.07, grey, 6); s.turned(0, 0, [[3.0, 0.3], [3.12, 0.22]], 8, grey);
  const disc = (c: P3, u: P3, v: P3) => { const i = s.v.length / 12, n: P3 = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n); for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) s.v.push(c[0] + u[0] * a + v[0] * b, c[1] + u[1] * a + v[1] * b, c[2] + u[2] * a + v[2] * b, n[0] / l, n[1] / l, n[2] / l, a, b, M.Blur, 0, 0, 0); s.idx.push(i, i + 1, i + 2, i, i + 2, i + 3); };
  disc([0, 3.1, 0], [5.35, 0, 0], [0, 0, -5.35]); disc([-7.05, 2.05, 0.3], [0.93, 0, 0], [0, 0.93, 0]); s.bar([-7.05, 2.05, 0], [-7.05, 2.05, 0.34], 0.05, grey, 6);
  // tailplane and fins, thick in the middle and sharp at both edges
  const fin = (r0: P3, r1: P3, t0: P3, t1: P3, t: P3, k = white) => { const mid = (a: P3, b: P3, q: number): P3 => [a[0] + (b[0] - a[0]) * 0.35 + t[0] * q, a[1] + (b[1] - a[1]) * 0.35 + t[1] * q, a[2] + (b[2] - a[2]) * 0.35 + t[2] * q]; for (const q of [1, -1]) { const a = mid(r0, r1, q), b = mid(t0, t1, q); s.quad(r0, t0, b, a, k); s.quad(a, b, t1, r1, k); } };
  for (const q of [-1, 1]) fin([-4.75, 1.8, 0], [-5.2, 1.8, 0], [-4.8, 1.8, 1.28 * q], [-5.2, 1.8, 1.28 * q], [0, 0.03, 0]); fin([-6.35, 1.95, 0], [-7.05, 1.95, 0], [-7.0, 3.1, 0], [-7.4, 3.1, 0], [0, 0, 0.04], blue); fin([-6.45, 1.8, 0], [-7.0, 1.8, 0], [-6.95, 1.05, 0], [-7.25, 1.05, 0], [0, 0, 0.04], blue); s.bar([-7.0, 1.05, 0], [-7.35, 1.0, 0], 0.02, dark);
  for (const q of [-1, 1]) { s.bar([2.05, 0.06, 1.08 * q], [-1.75, 0.06, 1.08 * q], 0.045, dark, 6); s.bar([2.05, 0.06, 1.08 * q], [2.5, 0.26, 1.08 * q], 0.04, dark, 6); for (const x of [1.15, -1.0]) { s.bar([x, 0.08, 1.08 * q], [x, 0.52, 0.62 * q], 0.04, dark, 6); s.bar([x, 0.52, 0.62 * q], [x, 0.56, 0], 0.04, dark, 6); } }
  s.bar([2.15, 0.62, 0], [2.15, 0.38, 0], 0.07, grey, 6); s.ball(2.15, 0.24, 0, 0.2, 6, 12, grey); s.bar([2.3, 0.24, 0], [2.37, 0.23, 0], 0.09, dark, 8); // what it is here for
  // NEWS under the windows, to be read from either side
  const word = 'NEWS', h = 0.36, w = 0.36; for (const q of [-1, 1]) [...word].forEach((c, i) => { for (const [x0, y0, x1, y1] of GLYPH[c]!) {
    const on = (u: number, v: number, off: number): P3 => { const x = -0.35 + q * ((i - word.length / 2) * w + u * w * 1.3 + off), y = 0.88 + v * h; return [x, y, q * (side(x, y) + 0.016)]; }, dx = (x1! - x0!) * w * 1.3, dy = (y1! - y0!) * h, l = Math.hypot(dx, dy) || 1, t = 0.032, nx = (-dy / l) * t, ny = ((dx / l) * t) / h, n = Math.ceil(l / 0.06);
    for (let e = 0; e < n; e++) { const u0 = x0! + ((x1! - x0!) * e) / n, u1 = x0! + ((x1! - x0!) * (e + 1)) / n, v0 = y0! + ((y1! - y0!) * e) / n, v1 = y0! + ((y1! - y0!) * (e + 1)) / n; s.quad(on(u0, v0 + ny, nx), on(u0, v0 - ny, -nx), on(u1, v1 - ny, -nx), on(u1, v1 + ny, nx), blue); }
  } });
  return s;
}
/** Lamps: place, size, colour, strength, seconds between flashes, share lit, how much of it shows by day. */
const LAMPS: readonly (readonly [number, number, number, number, keyof typeof TINT, number, number, number, number])[] = [[-4.95, 1.82, 1.32, 0.1, 'green', 75, 0, 1, 0.03], [-4.95, 1.82, -1.32, 0.1, 'red', 95, 0, 1, 0.03], [-7.46, 2.0, 0, 0.1, 'white', 70, 0, 1, 0.03], [-6.95, 3.2, 0, 0.2, 'red', 300, 1.3, 0.2, 0.4], [-0.6, 0.34, 0, 0.22, 'red', 340, 1.3, 0.2, 0.4], [2.5, 0.42, 0, 0.1, 'white', 9, 0, 1, 0]];

/** Metres: grid of the heights, how far away it comes from and goes to, how far the way is looked at to both sides, how much air it keeps below. */
const CELL = 40, AWAY = 3300, ROOM = 90, AIR = 60, /** higher things are flown around */ TALL = 340, STEP = 12, /** metres up for each metre on */ SLOPE = 0.13, /** metres a second on its way and round the place */ FAST = 54, SLOW = 26;
/** What stands how high, by cell. */
export class Heights {
  private readonly g = worldGrid(CELL, AWAY + 600); private readonly top = new Float32Array(this.g.w * this.g.h);
  constructor(list: Iterable<{ outer: readonly number[]; y1: number }>) { for (const b of list) { let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let i = 0; i < b.outer.length; i += 2) { x0 = Math.min(x0, b.outer[i]!); x1 = Math.max(x1, b.outer[i]!); z0 = Math.min(z0, b.outer[i + 1]!); z1 = Math.max(z1, b.outer[i + 1]!); } this.add(x0, z0, x1, z1, b.y1); } }
  private box(x0: number, z0: number, x1: number, z1: number): [number, number, number, number] { const { w, h, x0: X, z0: Z } = this.g, c = (v: number, m: number) => Math.min(m - 1, Math.max(0, Math.floor(v / CELL))); return [c(x0 - X, w), c(z0 - Z, h), c(x1 - X, w), c(z1 - Z, h)]; }
  add(x0: number, z0: number, x1: number, z1: number, y: number): void { if (y < 20) return; const [a, b, c, d] = this.box(x0, z0, x1, z1); for (let j = b; j <= d; j++) for (let i = a; i <= c; i++) { const k = j * this.g.w + i; if (this.top[k]! < y) this.top[k] = y; } }
  /** Middles of the cells with something higher than `y`: what one flies around, not over. */
  tall(y: number): [number, number][] { const o: [number, number][] = []; this.top.forEach((v, k) => { if (v > y) o.push([this.g.x0 + ((k % this.g.w) + 0.5) * CELL, this.g.z0 + (Math.floor(k / this.g.w) + 0.5) * CELL]); }); return o; }
  /** The highest thing within r of a place. */
  near(x: number, z: number, r: number): number { const [a, b, c, d] = this.box(x - r, z - r, x + r, z + r); let y = 0; for (let j = b; j <= d; j++) for (let i = a; i <= c; i++) { const v = this.top[j * this.g.w + i]!; if (v > y) y = v; } return y; }
}

/** One visit: in from afar, round and round, and away. Points every STEP metres. */
export class Way {
  readonly x: number[] = []; readonly z: number[] = []; readonly y: number[] = []; readonly bank: number[] = []; readonly speed: number[] = []; readonly time: number[] = [0];
  constructor(readonly cx: number, readonly cz: number, readonly r: number, from: number, turns: number, left: boolean, private readonly high: Heights) {
    const q = left ? -1 : 1, bend: number[] = [], add = (x: number, z: number, b: number) => { this.x.push(x); this.z.push(z); bend.push(b); }, on = (a: number): [number, number] => [cx + Math.cos(a) * r, cz + Math.sin(a) * r], n = Math.round(AWAY / STEP), end = from + q * turns * Math.PI * 2;
    // straight in along the tangent, round, and out along the tangent
    const [ax, az] = on(from), [bx, bz] = on(end), t0 = [-Math.sin(from) * q, Math.cos(from) * q] as const, t1 = [-Math.sin(end) * q, Math.cos(end) * q] as const;
    for (let i = n; i > 0; i--) add(ax - t0[0] * i * STEP, az - t0[1] * i * STEP, 0); const m = Math.round((Math.abs(end - from) * r) / STEP); for (let i = 0; i <= m; i++) { const [x, z] = on(from + ((end - from) * i) / m); add(x, z, q / r); } for (let i = 1; i <= n; i++) add(bx + t1[0] * i * STEP, bz + t1[1] * i * STEP, 0);
    const N = this.x.length, soft = (a: readonly number[], k: number): number[] => { const sum = [0]; for (const v of a) sum.push(sum[sum.length - 1]! + v); return a.map((_, i) => { const lo = Math.max(0, i - k), hi = Math.min(N - 1, i + k); return (sum[hi + 1]! - sum[lo]!) / (hi - lo + 1); }); };
    // as high as whatever it passes asks for, and no steeper than SLOPE on the way there and back down; then without corners
    const k = 12, ask = this.x.map((x, i) => Math.max(210, high.near(x, this.z[i]!, ROOM) + AIR)), most = ask.map((_, i) => { let y = 0; for (let j = Math.max(0, i - k); j <= Math.min(N - 1, i + k); j++) y = Math.max(y, ask[j]!); return y; }), up = SLOPE * STEP; for (let i = 1; i < N; i++) most[i] = Math.max(most[i]!, most[i - 1]! - up); for (let i = N - 2; i >= 0; i--) most[i] = Math.max(most[i]!, most[i + 1]! - up); this.y = soft(most, k);
    // it slows down before it starts to circle
    this.speed = soft(this.x.map((_, i) => Math.min(FAST, Math.sqrt(SLOW ** 2 + 2.8 * STEP * Math.max(0, n - 8 - i, i - n - m - 8)))), 6); this.bank = soft(bend.map((b, i) => Math.atan((this.speed[i]! ** 2 * b) / 9.8)), 7); for (let i = 1; i < N; i++) this.time.push(this.time[i - 1]! + STEP / this.speed[i]!);
  }
  get highest(): number { let y = 0; for (const v of this.y) y = Math.max(y, v); return y; }
  get lasts(): number { return this.time[this.time.length - 1]!; }
  /** Least air between it and what stands within `r` metres. */
  clearance(r: number): number { let a = 1e9; this.x.forEach((x, i) => { a = Math.min(a, this.y[i]! - this.high.near(x, this.z[i]!, r)); }); return a; }
  /** Metres a second. */ pace(t: number): number { let i = 0; while (i < this.time.length - 1 && this.time[i]! < t) i += 8; return this.speed[Math.min(i, this.speed.length - 1)]!; }
  at(t: number): Pose | null {
    const T = this.time; if (t < 0 || t >= this.lasts) return null; let lo = 0, hi = T.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (T[m]! <= t) lo = m; else hi = m; } const f = (t - T[lo]!) / (T[hi]! - T[lo]!), mix = (a: readonly number[]) => a[lo]! + (a[hi]! - a[lo]!) * f;
    const N = T.length, dir = (i: number) => { const a = Math.max(0, i - 1), b = Math.min(N - 1, i + 1); return Math.atan2(this.z[b]! - this.z[a]!, this.x[b]! - this.x[a]!); }, h0 = dir(lo); let d = dir(hi) - h0; d -= Math.round(d / (Math.PI * 2)) * Math.PI * 2;
    // the air is never quite still, and its nose hangs lower the faster it goes
    return { x: mix(this.x), y: mix(this.y) + 0.9 * Math.sin(t * 0.43) + 0.3 * Math.sin(t * 1.1), z: mix(this.z), heading: h0 + d * f + 0.02 * Math.sin(t * 0.37), pitch: -0.0021 * mix(this.speed) - 0.012 + 0.008 * Math.sin(t * 0.6), bank: mix(this.bank) + 0.014 * Math.sin(t * 0.8), gear: true, spin: true, airborne: true };
  }
}

/** Seconds in which one visit is possible at most; how likely it is by the hour. */
const SPAN = 840, likely = (h: number): number => (h >= 6.5 && h < 9.5 ? 0.6 : h >= 15.5 && h < 19 ? 0.6 : h >= 9.5 && h < 15.5 ? 0.35 : h >= 19 && h < 23 ? 0.15 : 0.03);
/** Ways among which the best is chosen for somebody who waits for it, and seconds for which they must be able to see it. */ const WAYS = 12, LONG = 5;
/** Lands or stays away in such weather. */
const grounded = (e: EnvState): boolean => e.fog > 0.25 || e.rain > 0.45 || e.snow > 0.25 || e.wind > 15 || e.storm > 0.6;
interface Cars { count: number; id: Uint32Array; x: Float32Array; z: Float32Array; speed: Float32Array }

export class NewsChopper {
  /** Where it is, metres, and how fast it goes, m/s; null while there is none. */ now: { x: number; y: number; z: number; speed: number } | null = null;
  private readonly sound: Rotorcraft = { x: 0, y: 0, z: 0, nx: 1, nz: 0, shade: 0 }; private t = 0; private wait = 0;
  private way: Way | null = null; private t0 = 0; private span = -1; private due = -1; private node: pc.GraphNode | null = null; private mi!: pc.MeshInstance; private glow!: pc.MeshInstance; private lamps!: ReturnType<typeof glowing>['list']; private readonly list = new Float32Array(LAMPS.length * 12); private seen = false; private high: Heights | null = null;
  constructor(private readonly device: pc.GraphicsDevice, private readonly r: Renderer, private readonly tops: () => Heights) {}

  /** Lays the way of a visit round a place: from another side every time, clear of the highest towers. */
  static plan(high: Heights, x: number, z: number, seed: number): Way {
    const R = rng(seed), tall = high.tall(TALL); let pick: ConstructorParameters<typeof Way> | null = null, room = -1;
    for (let k = 0; k < 60 && room < ROOM + CELL * 2; k++) {
      const a = R() * Math.PI * 2, off = 60 + 160 * R(), cx = x + Math.cos(a) * off, cz = z + Math.sin(a) * off, r = 190 + 90 * R(), from = R() * Math.PI * 2, turns = 1.3 + 1.1 * R(), left = R() < 0.5, q = left ? -1 : 1, end = from + q * turns * Math.PI * 2;
      // how much room it leaves to those: round the place, on the way in, on the way out
      let d = 1e9; for (const [tx, tz] of tall) { const px = tx - cx, pz = tz - cz; d = Math.min(d, Math.abs(Math.hypot(px, pz) - r)); for (const [e, way] of [[from, -1], [end, 1]] as const) { const ux = -Math.sin(e) * q * way, uz = Math.cos(e) * q * way, qx = px - Math.cos(e) * r, qz = pz - Math.sin(e) * r, l = Math.max(0, qx * ux + qz * uz); d = Math.min(d, Math.hypot(qx - ux * l, qz - uz * l)); } }
      if (d > room) { room = d; pick = [cx, cz, r, from, turns, left, high]; }
    }
    return new Way(...pick!);
  }
  /** Where most cars stand or crawl within sight of the visitor, or else where the visitor is. */
  private busiest(v: Cars | null, x: number, z: number): [number, number] {
    const n = new Map<number, [number, number, number]>(); if (v) for (let i = 0; i < v.count; i++) { if (v.id[i]! >= 0x80000000 || Math.abs(v.speed[i]!) > 2 || Math.hypot(v.x[i]! - x, v.z[i]! - z) > 260) continue; const k = Math.floor(v.x[i]! / 70) * 4096 + Math.floor(v.z[i]! / 70), q = n.get(k) ?? [0, 0, 0]; q[0]++; q[1] += v.x[i]!; q[2] += v.z[i]!; n.set(k, q); }
    let b: [number, number, number] = [5, x * 5, z * 5]; for (const q of n.values()) if (q[0] > b[0]) b = q; return [b[1] / b[0], b[2] / b[0]];
  }
  /** Sends one now; `on`: it has been on its way for so many seconds already. False: there is one near already. */
  call(cam: { x: number; z: number }, time: number, cars: Cars | null, seed = Math.floor(time), on = 0): boolean { if (this.now && Math.hypot(this.now.x - cam.x, this.now.z - cam.z) < 1200) return false; this.make(); const [x, z] = this.busiest(cars, cam.x, cam.z); this.way = NewsChopper.plan((this.high ??= this.tops()), x, z, seed); this.t0 = time - on; this.seen = false; return true; }
  /**
   * Sends one so that somebody soon has it before their eyes. `shows` says how well a place in the air can be seen from where they are, from 0 (not at all): of some ways it takes
   * the one on which it is seen best for a few seconds, and starts right before that. Returns the place, or null if it would show nowhere, and then none is sent.
   */
  show(cam: { x: number; z: number }, time: number, cars: Cars | null, shows: (p: { x: number; y: number; z: number }) => number): { x: number; y: number; z: number } | null {
    this.make(); const [x, z] = this.busiest(cars, cam.x, cam.z), high = (this.high ??= this.tops()); let best: { way: Way; t: number } | null = null, most = 0;
    for (let k = 0; k < WAYS; k++) { const way = NewsChopper.plan(high, x, z, Math.floor(time) + k * 7), end = way.lasts - 20, seen: number[] = []; for (let t = 20; t < end; t += 0.5) { const p = way.at(t); seen.push(p ? shows(p) : 0); const n = seen.length; if (n < LONG * 2) continue; let sum = 0, least = 9; for (let i = n - LONG * 2; i < n; i++) { sum += seen[i]!; least = Math.min(least, seen[i]!); } if (least > 0 && sum > most) { most = sum; best = { way, t: t - LONG + 0.5 }; } } }
    if (!best) return null; this.way = best.way; this.t0 = time - best.t + 1.2; this.seen = false; return best.way.at(best.t + LONG / 3);
  }
  /** Would it stay on the ground in this weather? */ static readonly grounded = grounded;

  update(env: EnvState, cam: { x: number; y: number; z: number }, cars: Cars | null): void {
    const t = (this.t = env.time), k = Math.floor(t / SPAN); if (k !== this.span) { this.span = k; const R = rng(k * 131 + 17); R(); this.due = R() < likely(env.hour) ? (k + 0.12 + 0.5 * R()) * SPAN : -1; }
    if (!this.way && this.due > 0 && t >= this.due) { this.due = -1; if (!grounded(env)) this.call(cam, t, cars, k); }
    const p = this.way?.at(t - this.t0) ?? null; if (!p) { this.way = null; this.now = null; if (this.node && this.mi.visible) this.mi.visible = this.glow.visible = false; return; }
    const n = this.node!, old = n.getWorldTransform().clone(); place(n, p, 0); const now = n.getWorldTransform(); this.mi.setParameter('before', (this.seen ? old : now.clone()).data as any); this.now = { x: p.x, y: p.y, z: p.z, speed: this.way!.pace(t - this.t0) }; this.seen = true; this.mi.visible = this.glow.visible = true;
    const v = new pc.Vec3(); LAMPS.forEach(([x, y, z, size, c, power, every, lit, day], i) => { now.transformPoint(v.set(x, y, z), v); const q = TINT[c]; this.list.set([v.x, v.y, v.z, size, q[0] * power, q[1] * power, q[2] * power, day, every, lit, 0, 0], i * 12); }); this.glow.setParameter('clock', t % 8400); upload(this.lamps, this.list);
  }

  /** Its sound for somebody at this place: from where it was when that sound set out, and how far buildings stand in between. `roof` = how high the city is at a point. */
  heard(me: { x: number; y: number; z: number }, roof: (x: number, z: number) => number, dt: number): Rotorcraft | null {
    const w = this.way, n = this.now, q = this.sound; if (!w || !n) return null; let p: Pose | null = null, d = Math.hypot(n.x - me.x, n.y - me.y, n.z - me.z); if (d > 2400) return null;
    for (let i = 0; i < 3; i++) { p = w.at(this.t - this.t0 - d / 343); if (!p) return null; d = Math.hypot(p.x - me.x, p.y - me.y, p.z - me.z); }
    q.x = p!.x; q.y = p!.y; q.z = p!.z; q.nx = Math.cos(p!.heading); q.nz = Math.sin(p!.heading);
    if ((this.wait -= dt) <= 0) { // four times a second: how much longer the way over the roofs is than the straight one
      this.wait = 0.25; const flat = Math.hypot(q.x - me.x, q.z - me.z), m = Math.max(1, Math.ceil(flat / 5)), dx = (q.x - me.x) / m, dy = (q.y - me.y) / m, dz = (q.z - me.z) / m, l = d / m; let more = 0;
      for (let i = 1, x = me.x, y = me.y, z = me.z; i < m && y < 560; i++) { x += dx; y += dy; z += dz; const up = roof(x, z) - y; if (up > 0.5) { const a = i * l, b = d - a; more = Math.max(more, Math.hypot(a, up) + Math.hypot(b, up) - d); } }
      q.shade = more / (more + 2.5);
    }
    return q;
  }

  private make(): void {
    if (this.node) return; const noise = tex2D(this.device, 'chopperNoise', 64, 64, pc.PIXELFORMAT_RGBA8, { mips: true, wrap: true }), R = rng(4), px = noise.lock() as Uint8Array; for (let i = 0; i < px.length; i++) px[i] = 96 + 64 * R(); noise.unlock();
    const mat = wgslMaterial('Works', worksSrc, { attributes: ATTRS, cull: pc.CULLFACE_NONE, defines: { HERD: false } }); mat.setParameter('frame', this.r.frame.buffer as any); mat.setParameter('leafNoise', noise as any); mat.setParameter('before', new pc.Mat4().data as any);
    const { v, idx, count } = chopper().arrays; this.node = new pc.GraphNode('Chopper'); this.mi = new pc.MeshInstance(rawMesh(this.device, v, LAYOUT, count, idx, [-9000, -5, -9000], [9000, 900, 9000]), mat, this.node); this.mi.cull = false;
    const L = new Lights(); for (const [x, y, z, size, c, power, every, lit] of LAMPS) L.add(x, y, z, size, TINT[c], power, every, lit); const g = glowing(this.device, L, this.r.frame.buffer); this.glow = g.mi; this.lamps = g.list; this.mi.visible = this.glow.visible = false; this.r.gLayer.addMeshInstances([this.mi, this.glow], true);
  }
}
