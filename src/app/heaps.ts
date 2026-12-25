/** What dogs have left on the sidewalk (sim/heaps.ts) and the flies over it. Plain models that the one shader for objects draws: it wets them, and lifts them with the land. */
import { Geo } from '../core/geo.ts';
import { defineMaterial } from '../core/materials.ts';
import type { EnvState } from '../shared/env.ts';
import { CURB_H } from '../shared/geo-ref.ts';
import { landAt } from '../shared/land.ts';
import { HEAPS, type Heaps } from '../sim/heaps.ts';
import type { Objects } from '../world/objects.ts';

/** Flies at once, and how close one has to be to see them (m). */ export const FLIES = 18; const SEEN = 12; /** Bluebottles, thirteen millimetres long: smaller ones are lost between two pixels for somebody who stands there. */ const BIG = 1.9;
const dirt = defineMaterial('heap.dirt', { color: [1, 1, 1], rough: 0.82, tint: true }), body = defineMaterial('heap.fly', { color: [0.035, 0.037, 0.04], rough: 0.35, noSnow: true }), wing = defineMaterial('heap.wing', { color: [0.42, 0.43, 0.45], rough: 0.5, noSnow: true });
/** Two short rolls on a flat one, nine centimetres across; from further away a lump. */
export function heapModel(): Geo[] {
  const lump = (l: readonly (readonly number[])[], s: number, r: number): Geo => { const g = new Geo().use(dirt); for (const q of l) g.ellipsoid([q[0]!, q[1]!, q[2]!], [q[3]!, q[4]!, q[5]!], s, r); return g; };
  return [lump([[0.004, 0.011, 0, 0.044, 0.014, 0.03], [-0.012, 0.024, 0.006, 0.029, 0.013, 0.021], [0.012, 0.025, -0.008, 0.02, 0.012, 0.018], [0.001, 0.037, 0.001, 0.014, 0.012, 0.012], [0.043, 0.008, 0.02, 0.015, 0.01, 0.011]], 10, 6), lump([[0, 0.012, 0, 0.044, 0.017, 0.03], [0, 0.03, 0, 0.02, 0.018, 0.017]], 6, 4)];
}
/** Seven millimetres of fly, wings half open. */
export function flyModel(): Geo[] { const g = new Geo().use(body); g.ellipsoid([0, 0, 0], [0.0013, 0.0013, 0.0033], 5, 4); g.use(wing); for (const s of [1, -1]) { const a: [number, number, number] = [s * 0.0008, 0.001, -0.001], b: [number, number, number] = [s * 0.0052, 0.0022, 0.0012], c: [number, number, number] = [s * 0.0046, 0.002, 0.0044], d: [number, number, number] = [s * 0.0008, 0.0012, 0.0026]; g.quad(a, b, c, d); g.quad(d, c, b, a); } return [g]; }

/** Fresh and dried (sRGB). */ const FRESH = [0.235, 0.15, 0.085], DRY = [0.36, 0.265, 0.165];
export class Litter {
  private readonly was = new Float32Array(FLIES * 4);
  constructor(private readonly obj: Objects, private readonly heap: number, private readonly fly: number, private readonly first: number) {}
  private put(slot: number, x: number, y: number, z: number, yaw: number, px: number, py: number, pz: number, size: number, high: number, pitch: number, tint: number, r: number): void {
    const f = this.obj.floats, u = this.obj.uints, o = slot * 16; f[o] = x; f[o + 1] = y; f[o + 2] = z; f[o + 3] = f[o + 7] = yaw; f[o + 4] = px; f[o + 5] = py; f[o + 6] = pz; f[o + 8] = size; f[o + 9] = high; f[o + 10] = pitch; f[o + 11] = 0; u[o + 12] = tint; u[o + 13] = 0; f[o + 14] = r; f[o + 15] = 0;
  }
  update(h: Heaps, env: EnvState, cam: { x: number; y: number; z: number }): void {
    let n = 0, m = 0; const t = env.time, wet = Math.min(1, env.wet), out = env.temperature > 11 && env.night < 0.35 && env.rain < 0.08 && env.snowCover < 0.02 && env.wind < 9;
    for (let i = 0; i < HEAPS; i++) {
      const id = h.id[i]!; if (!id) continue; const x = h.x[i]!, z = h.z[i]!, age = h.age[i]!, y = CURB_H + landAt(x, z), s = h.size[i]!, under = env.snowCover * Math.min(1, age / 150); if (under > 0.7) continue; // snow has fallen on it
      const dry = Math.min(1, age / 700) * (1 - wet), dark = 1 - 0.42 * wet, c = (k: number): number => Math.round(255 * (FRESH[k]! + (DRY[k]! - FRESH[k]!) * dry) * dark), low = y - 0.03 * under; this.put(this.first + n++, x, low, z, h.yaw[i]!, x, low, z, s, s, 0, c(0) | (c(1) << 8) | (c(2) << 16), (id * 0.61803) % 1);
      const d = Math.hypot(x - cam.x, z - cam.z, y - cam.y); if (!out || d > SEEN || age < 12) continue; const many = 3 + ((id * 7) % 4);
      for (let k = 0; k < many && m < FLIES; k++) { // round and round, never twice the same way; one of them sits for a while
        const a = id * 1.7 + k * 2.4, w = 2.6 + 0.5 * k, sits = Math.sin(t * 0.21 + a * 3) > 0.72, r = sits ? 0.018 : 0.1 + 0.05 * k + 0.05 * Math.sin(t * 1.3 + a), T = sits ? a : t * w * (k & 1 ? 1 : -1) + a + 0.8 * Math.sin(t * 1.9 + a), fx = x + Math.cos(T) * r + (sits ? 0 : 0.05 * Math.sin(t * 7.3 + a) + 0.03 * Math.sin(t * 11.9 + k)), fz = z + Math.sin(T) * r + (sits ? 0 : 0.05 * Math.cos(t * 6.1 + a * 2)), fy = y + (sits ? 0.034 * s : 0.1 + 0.035 * k + 0.06 * Math.sin(t * 3.1 + a) + 0.025 * Math.sin(t * 9.7 + k * 2)), b = m * 4, W = this.was, own = id * 8 + k, near = W[b + 3] === own && Math.abs(W[b]! - fx) + Math.abs(W[b + 2]! - fz) < 0.3;
        this.put(this.first + HEAPS + m, fx, fy, fz, near && !sits ? Math.atan2(W[b]! - fx, W[b + 2]! - fz) : a, near ? W[b]! : fx, near ? W[b + 1]! : fy, near ? W[b + 2]! : fz, BIG, BIG, 0, 0xffffff, (a * 0.37) % 1); W[b] = fx; W[b + 1] = fy; W[b + 2] = fz; W[b + 3] = own; m++;
      }
    }
    this.obj.setDynamic(this.heap, this.first, n); this.obj.setDynamic(this.fly, this.first + HEAPS, m);
  }
}
