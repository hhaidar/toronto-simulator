/** Small things that fly about when a vehicle breaks: crumbs of tempered glass, splinters of lamps and bumpers, flakes of paint. Each instance is a handful of them; they fall, bounce once or twice and stay on the road until others need their places. */
import { Geo, rng, type V3 } from '../core/geo.ts';
import { LEAN } from '../shared/device.ts';
import { LOOSE, pack } from '../world/knocked.ts';
import type { ModelOpts, Objects } from '../world/objects.ts';
import { DM } from './mats.ts';

export type Grit = 'glass' | 'red' | 'clear' | 'plastic' | 'paint';
/** How many handfuls, how many in each, how large the pieces, how flat, how far apart. */
const KINDS: Record<Grit, { n: number; each: number; size: number; flat: number; wide: number; mat: number }> = {
  glass: { n: 90, each: 9, size: 0.011, flat: 0.8, wide: 0.13, mat: DM.crumb }, red: { n: 26, each: 4, size: 0.03, flat: 0.14, wide: 0.1, mat: DM.red }, clear: { n: 26, each: 4, size: 0.032, flat: 0.14, wide: 0.1, mat: DM.clear },
  plastic: { n: 44, each: 2, size: 0.055, flat: 0.12, wide: 0.12, mat: DM.shard }, paint: { n: 26, each: 6, size: 0.014, flat: 0.1, wide: 0.12, mat: DM.flake },
};
/** Patches of crumbs below a window that has fallen out. */ const HEAPS = 14;
const G = 9.81;

/** One splinter: a flat piece with uneven corners. */
function splinter(g: Geo, c: V3, size: number, flat: number, r: () => number, tilt = 1): void {
  const n = r() < 0.4 ? 3 : 4, a0 = r() * 6.28, lean = (r() - 0.5) * tilt, way = r() * 6.28, h = size * flat * 0.5, top: V3[] = [], low: V3[] = []; for (let k = 0; k < n; k++) { const a = a0 + (k / n) * 6.28 + (r() - 0.5) * 0.7, d = size * (0.35 + 0.45 * r()), x = Math.cos(a) * d, z = Math.sin(a) * d, y = lean * (x * Math.cos(way) + z * Math.sin(way)); top.push([c[0] + x, c[1] + y + h, c[2] + z]); low.push([c[0] + x, c[1] + y - h, c[2] + z]); }
  const m: V3 = [c[0], c[1] + h * 1.2, c[2]]; for (let k = 0; k < n; k++) { const p = top[k]!, q = top[(k + 1) % n]!, P = low[k]!, Q = low[(k + 1) % n]!, l = Math.hypot(p[0] - c[0], p[2] - c[2]) || 1, N: V3 = [(p[0] - c[0]) / l * 0.5, 0.86, (p[2] - c[2]) / l * 0.5], a = g.v(m, [0, 1, 0]), b = g.v(p, N), d = g.v(q, N); g.tri(a, d, b); g.quad(P, p, q, Q); g.tri(g.v([m[0], c[1] - h * 1.2, m[2]], [0, -1, 0]), g.v(P, [0, -1, 0]), g.v(Q, [0, -1, 0])); }
}
function handful(kind: Grit): Geo { const k = KINDS[kind], g = new Geo().use(k.mat), r = rng(kind.length * 977 + k.n); for (let i = 0; i < k.each; i++) { const a = r() * 6.28, d = k.wide * Math.sqrt(r()); splinter(g, [Math.cos(a) * d, k.size * 0.3, Math.sin(a) * d], k.size * (0.7 + 0.6 * r()), k.flat, r, 0.6); } return g; }
/** Tempered glass where it has come down: thick in the middle, single crumbs far out. */
function heap(): Geo { const g = new Geo().use(DM.crumb), r = rng(4711); for (let i = 0; i < (LEAN ? 150 : 420); i++) { const a = r() * 6.28, d = 1.05 * r() ** 1.5; splinter(g, [Math.cos(a) * d * 0.75, 0.005 + 0.012 * r() * (1 - d), Math.sin(a) * d], 0.009 + 0.008 * r(), 0.8, r, 1.2); } return g; }

interface Bit { slot: number; x: number; y: number; z: number; vx: number; vy: number; vz: number; yaw: number; pitch: number; roll: number; spin: [number, number, number]; floor: number; live: boolean; tint: number }

export class Debris {
  private readonly pools: Record<Grit, { model: number; first: number; at: number; bits: (Bit | null)[] }>; private readonly heap: number; private readonly heaps: number; private nextHeap = 0; private readonly fresh: { slot: number; t: number }[] = []; private moving: Bit[] = []; private any = false;
  /** Before `finish`: slots for all of them. */
  constructor(private readonly obj: Objects, private readonly level: (x: number, z: number, y: number) => number) {
    const o: ModelOpts = { maxDist: 46, shadow: 0 }, share = LEAN ? 0.4 : 1; this.pools = Object.fromEntries((Object.keys(KINDS) as Grit[]).map((k) => { const n = Math.ceil(KINDS[k].n * share); return [k, { model: obj.addModel(`grit.${k}`, [handful(k)], o), first: obj.reserve(n), at: 0, bits: new Array<Bit | null>(n).fill(null) }]; })) as unknown as Record<Grit, { model: number; first: number; at: number; bits: (Bit | null)[] }>;
    this.heap = obj.addModel('grit.heap', [heap()], { maxDist: 60, shadow: 0 }); this.heaps = obj.reserve(HEAPS); this.clear();
  }
  /** `n` handfuls from a place, thrown along (vx, vz) and apart. */
  burst(kind: Grit, n: number, x: number, y: number, z: number, vx: number, vz: number, wild: number, tint = 0xffffff): void {
    const p = this.pools[kind], floor = this.level(x, z, y - 0.3); this.any = true; for (let i = 0; i < Math.min(n, p.bits.length / 2); i++) {
      const k = p.at++ % p.bits.length, a = Math.random() * 6.28, v = wild * (0.25 + Math.random()), old = p.bits[k]; if (old) old.live = false; const b: Bit = { slot: p.first + k, x: x + Math.cos(a) * 0.15, y: y + (Math.random() - 0.3) * 0.25, z: z + Math.sin(a) * 0.15, vx: vx * (0.5 + 0.7 * Math.random()) + Math.cos(a) * v, vy: Math.random() * wild * 0.9 + 0.4, vz: vz * (0.5 + 0.7 * Math.random()) + Math.sin(a) * v, yaw: a, pitch: 0, roll: 0, spin: [0, 1, 2].map(() => (Math.random() - 0.5) * 16) as [number, number, number], floor, live: true, tint }; p.bits[k] = b; this.moving.push(b); this.write(b, true);
    } this.obj.setDynamic(p.model, p.first, p.bits.length);
  }
  /** The glass of a whole window comes down at the side of the vehicle. */
  pour(x: number, y: number, z: number, yaw: number): void { const k = this.heaps + (this.nextHeap++ % HEAPS), f = this.obj.floats, u = this.obj.uints, o = k * 16; this.any = true; f[o] = f[o + 4] = x; f[o + 1] = f[o + 5] = this.level(x, z, y - 0.3) + 0.004; f[o + 2] = f[o + 6] = z; f[o + 3] = f[o + 7] = yaw; f[o + 8] = 0.2; f[o + 9] = 1; f[o + 10] = f[o + 11] = f[o + 15] = 0; u[o + 12] = 0xffffff; u[o + 13] = 0; f[o + 14] = 0.5; this.fresh.push({ slot: k, t: 0 }); this.obj.setDynamic(this.heap, this.heaps, HEAPS); }
  update(dt: number): void {
    if (!this.moving.length && !this.fresh.length) return; const h = Math.min(dt, 0.05); for (const b of this.moving) {
      if (!b.live) continue; b.vy -= G * h; b.x += b.vx * h; b.y += b.vy * h; b.z += b.vz * h; b.yaw += b.spin[1] * h; b.pitch += b.spin[0] * h; b.roll += b.spin[2] * h;
      if (b.y <= b.floor + 0.004 && b.vy < 0) { b.floor = this.level(b.x, b.z, b.y); b.y = b.floor + 0.004; b.vy *= -0.24; b.vx *= 0.5; b.vz *= 0.5; b.pitch *= 0.4; b.roll *= 0.4; for (let i = 0; i < 3; i++) b.spin[i] = b.spin[i]! * 0.5; if (b.vy < 0.35) { b.live = false; b.pitch = b.roll = 0; } }
      this.write(b, false); if (!b.live) this.write(b, false);
    }
    this.moving = this.moving.filter((b) => b.live); for (let i = this.fresh.length - 1; i >= 0; i--) { const q = this.fresh[i]!; q.t = Math.min(1, q.t + dt / 0.32); this.obj.floats[q.slot * 16 + 8] = 0.2 + 0.8 * (1 - (1 - q.t) ** 2); if (q.t >= 1) this.fresh.splice(i, 1); }
  }
  private write(b: Bit, first: boolean): void { const f = this.obj.floats, u = this.obj.uints, o = b.slot * 16; if (first) { f[o] = b.x; f[o + 1] = b.y; f[o + 2] = b.z; f[o + 3] = b.yaw; f[o + 8] = f[o + 9] = 0.8 + 0.4 * Math.random(); f[o + 10] = f[o + 15] = 0; u[o + 12] = b.tint; f[o + 14] = Math.random(); } u[o + 13] = LOOSE; u[o + 11] = pack(f[o + 10]!, f[o + 15]!); f.copyWithin(o + 4, o, o + 4); f[o] = b.x; f[o + 1] = b.y; f[o + 2] = b.z; f[o + 3] = b.yaw; f[o + 10] = Math.max(-1.5, Math.min(1.5, b.pitch % 1.5)); f[o + 15] = b.roll; }
  /** Nothing lies about any more. */
  clear(): void { if (!this.any && this.nextHeap) return; const f = this.obj.floats; for (const k of Object.keys(this.pools) as Grit[]) { const p = this.pools[k]; for (let i = 0; i < p.bits.length; i++) { p.bits[i] = null; f[(p.first + i) * 16 + 1] = -100; } this.obj.setDynamic(p.model, p.first, 0); } for (let i = 0; i < HEAPS; i++) f[(this.heaps + i) * 16 + 1] = -100; this.obj.setDynamic(this.heap, this.heaps, 0); this.moving = []; this.fresh.length = 0; this.any = false; }
}
