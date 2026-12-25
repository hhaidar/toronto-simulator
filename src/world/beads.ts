/** Strings of small lights: in the trees of the shopping streets, on poles, over the rink. Thousands of points, one draw call per tile, seen in winter nights only. */
import * as pc from 'playcanvas';
import { rng } from '../core/geo.ts';
import { storage } from '../render/gpu.ts';
import { rawMesh, wgslMaterial } from '../render/material.ts';
import type { Renderer } from '../render/renderer.ts';
import src from '../render/wgsl/beads.wgsl' with { type: 'text' };
import type { PackedGeo } from './pack.ts';
import { nearOnly } from './strands.ts';

type RGB = readonly [number, number, number];
export const WARM: RGB = [255, 206, 142], COOL: RGB = [205, 226, 255], GAY: readonly RGB[] = [[255, 60, 40], [70, 255, 90], [80, 130, 255], [255, 190, 40], [255, 206, 142]];
const TILE = 128;

export class Beads {
  private tiles = new Map<string, number[]>(); count = 0;
  constructor(private readonly radius = 0.0085, private readonly gain = 90) {}
  /** `sway` is the seed of the tree it hangs in, or 1 for anything that stands still. */
  add(x: number, y: number, z: number, c: RGB, sway = 1): void { const k = `${Math.floor(x / TILE)},${Math.floor(z / TILE)}`; let l = this.tiles.get(k); if (!l) this.tiles.set(k, (l = [])); l.push(x, y, z, (c[0] | (c[1] << 8) | (c[2] << 16) | ((sway >= 1 ? 255 : Math.floor(sway * 254)) << 24)) >>> 0); this.count++; }
  /** Lights every `step` metres along a line that sags by `sag`. */
  string(a: readonly [number, number, number], b: readonly [number, number, number], sag: number, step: number, c: RGB): void { const L = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), n = Math.max(1, Math.round(L / step)); for (let i = 0; i <= n; i++) { const t = i / n; this.add(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t, c); } }
  attach(device: pc.GraphicsDevice, r: Renderer): pc.MeshInstance[] {
    if (!this.count) return []; const data = new ArrayBuffer(this.count * 16), f = new Float32Array(data), u = new Uint32Array(data), m = wgslMaterial(`Beads${Math.round(this.radius * 1e4)}`, src, { attributes: { aPos: pc.SEMANTIC_POSITION }, cull: pc.CULLFACE_NONE }), out: pc.MeshInstance[] = []; let n = 0;
    for (const l of this.tiles.values()) {
      const first = n, lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let i = 0; i < l.length; i += 4) { for (let k = 0; k < 3; k++) { const v = l[i + k]!; f[n * 4 + k] = v; lo[k] = Math.min(lo[k]!, v - 0.3); hi[k] = Math.max(hi[k]!, v + 0.3); } u[n * 4 + 3] = l[i + 3]!; n++; }
      const mi = new pc.MeshInstance(rawMesh(device, new Float32Array([-1, -1, 1, -1, 1, 1, -1, 1]), [{ semantic: pc.SEMANTIC_POSITION, components: 2 }], 4, new Uint16Array([0, 1, 2, 0, 2, 3]), lo, hi), m, new pc.GraphNode()); mi.setInstancing(true as any); mi.instancingCount = n - first; nearOnly(mi, 230); mi.setParameter('first', first); out.push(mi);
    }
    m.setParameter('frame', r.frame.buffer as any); m.setParameter('beads', storage(device, new Uint8Array(data)) as any); m.setParameter('first', 0); m.setParameter('bulb', [this.radius, this.gain]); r.gLayer.addMeshInstances(out, true); return out;
  }
}

/** Where a tree stands and how it is stretched, as given to Objects.place. */
export interface Stand { x: number; y: number; z: number; yaw?: number; sx?: number; sy?: number; seed?: number }

/** Spots on the trunk and the stronger limbs of a tree model: x, y, z … Spread evenly along the limbs, as if a string were wound around them. */
export function limbSpots(g: PackedGeo, n: number): Float32Array {
  const f = new Float32Array(g.buf), i8 = new Int8Array(g.buf), idx = g.opaque ?? g.cut!, T = idx.length / 3, sum = new Float32Array(T), out = new Float32Array(n * 3), top = g.max[1]; let s = 0;
  for (let t = 0; t < T; t++) { const [a, b, c] = [0, 1, 2].map((k) => idx[t * 3 + k]! * 7) as [number, number, number], d = (p: number, q: number) => Math.hypot(f[p]! - f[q]!, f[p + 1]! - f[q + 1]!, f[p + 2]! - f[q + 2]!), e = [d(a, b), d(b, c), d(c, a)].sort((x, y) => x - y), y = (f[a + 1]! + f[b + 1]! + f[c + 1]!) / 3; s += y < 0.35 || y > top * 0.9 ? 0 : e[2]! * Math.min(1, Math.max(0, (e[0]! - 0.012) / 0.02)); sum[t] = s; }
  for (let k = 0, t = 0; k < n; k++) {
    const v = ((k + 0.5) / n) * s; while (t < T - 1 && sum[t]! < v) t++; let p = (k * 0.7548777) % 1, q = (k * 0.5698403) % 1; if (p + q > 1) { p = 1 - p; q = 1 - q; } const [a, b, c] = [0, 1, 2].map((j) => idx[t * 3 + j]!) as [number, number, number];
    for (let j = 0; j < 3; j++) out[k * 3 + j] = f[a * 7 + j]! * (1 - p - q) + f[b * 7 + j]! * p + f[c * 7 + j]! * q + (i8[a * 28 + 12 + j]! / 127) * 0.014;
  }
  return out;
}
/** Spots on the outside of a conifer's crown. */
export function crownSpots(g: PackedGeo, n: number, seed: number): Float32Array {
  const f = new Float32Array(g.buf), R = rng(seed), bins = 24, far = new Float32Array(bins), top = g.max[1], bin = (y: number) => Math.min(bins - 1, Math.max(0, Math.floor((y / top) * bins))), out: number[] = []; for (let i = 0; i < g.n; i++) { const b = bin(f[i * 7 + 1]!); far[b] = Math.max(far[b]!, Math.hypot(f[i * 7]!, f[i * 7 + 2]!)); }
  for (let k = 0; k < n * 60 && out.length < n * 3; k++) { const i = Math.floor(R() * g.n), x = f[i * 7]!, y = f[i * 7 + 1]!, z = f[i * 7 + 2]!; if (Math.hypot(x, z) > far[bin(y)]! * 0.72) out.push(x * 1.02, y, z * 1.02); } return new Float32Array(out);
}
/** Hangs the spots into a tree that stands somewhere. */
export function hang(b: Beads, spots: Float32Array, t: Stand, colour: (i: number) => RGB): void { const s = Math.sin(t.yaw ?? 0), c = Math.cos(t.yaw ?? 0), sx = t.sx ?? 1, sy = t.sy ?? sx; for (let i = 0; i < spots.length; i += 3) { const x = spots[i]! * sx, z = spots[i + 2]! * sx; b.add(t.x + c * x + s * z, t.y + spots[i + 1]! * sy, t.z - s * x + c * z, colour(i / 3), t.seed ?? 0); } }

/** A snowflake of lights, 1.1 m across, on an arm at a pole; `yaw` is where it looks to, (x, y, z) its middle. */
export function snowflake(b: Beads, x: number, y: number, z: number, yaw: number): void {
  const rx = -Math.cos(yaw), rz = Math.sin(yaw), put = (u: number, v: number) => b.add(x + rx * u, y + v, z + rz * u, COOL); put(0, 0);
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2 + Math.PI / 2, c = Math.cos(a), s = Math.sin(a); for (let k = 1; k < 10; k++) put(c * k * 0.058, s * k * 0.058); for (const [at, len] of [[0.26, 3], [0.41, 2]] as const) for (const t of [-1, 1]) { const q = a + t * 0.95; for (let k = 1; k <= len; k++) put(c * at + Math.cos(q) * k * 0.052, s * at + Math.sin(q) * k * 0.052); } }
}
