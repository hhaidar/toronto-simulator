/** Records of what src/world/grime.ts draws: one flat picture on a wall or on the ground each. No engine in here, the worker and the tests use it too. */
import { GRIME } from './grime-page.ts';

/** What covers what where pictures overlap: stains and base coats, then paint, then what came last. */
export const LEVEL = { Under: 0, Paint: 1, Over: 2 } as const;
/** Two colours (0 to 255) and how strongly they cover (0 to 1). Which of them shows where is part of the picture; the first is the one of outlines and shadows. */
export type Ink = readonly [r0: number, g0: number, b0: number, r1: number, g1: number, b1: number, strength: number];
/** Numbers per record: middle, width, height, then three words of bits, as in struct Mark of wgsl/grime.wgsl. */
export const WORDS = 8;
/** Names of the pictures in the order of their numbers. */
export const PICTURES: readonly string[] = Object.keys(GRIME);
const NUMBER: ReadonlyMap<string, number> = new Map(PICTURES.map((id, i) => [id, i]));
const GROUND = 1 << 16, MIRROR = 1 << 18;

/** From how far away one is seen, `m` = its longer side; the shader has the same formula. Names on walls from across a crossing, a cigarette end from a few steps. */
export const reachOf = (ground: boolean, m: number): number => (ground ? 10 + 46 * Math.min(1.6, m) + 9 * Math.max(0, m - 1.6) : 26 + 58 * Math.min(3, m));
export const FURTHEST = 200;

export interface How { /** lies on the ground; `yaw` is where its top points */ ground?: boolean; level?: number; mirror?: boolean; /** turned in its own plane, radians; for walls */ roll?: number }

export class Marks {
  n = 0; private f = new Float32Array(4096 * WORDS); private u = new Uint32Array(this.f.buffer);
  /** Takes over what the worker has made. */
  static from(buffer: ArrayBuffer): Marks { const m = new Marks(); m.f = new Float32Array(buffer); m.u = new Uint32Array(buffer); m.n = m.f.length / WORDS; return m; }

  /** x, y, z is the middle of the picture, `yaw` where it looks. */
  add(pic: string, x: number, y: number, z: number, yaw: number, w: number, h: number, ink: Ink, o: How = {}): void {
    const p = NUMBER.get(pic); if (p === undefined) throw new Error(`grime.webp has no picture ${pic}`);
    if ((this.n + 1) * WORDS > this.f.length) { const g = new Float32Array(Math.max(4096, this.n * 2) * WORDS); g.set(this.f); this.f = g; this.u = new Uint32Array(g.buffer); }
    const k = this.n++ * WORDS, turn = Math.round((yaw / (Math.PI * 2)) * 65536) & 0xffff, roll = Math.max(0, Math.min(255, Math.round((o.roll ?? 0) / 0.004) + 128)); this.f.set([x, y, z, w, h], k);
    this.u[k + 5] = (turn | (o.ground ? GROUND : 0) | (o.mirror ? MIRROR : 0) | ((o.level ?? LEVEL.Paint) << 19) | (roll << 24)) >>> 0;
    this.u[k + 6] = (ink[0] | (ink[1] << 8) | (ink[2] << 16) | (Math.round(ink[6] * 255) << 24)) >>> 0; this.u[k + 7] = (ink[3] | (ink[4] << 8) | (ink[5] << 16) | (p << 24)) >>> 0;
  }
  /** Leaves out what `keep` does not want; `half` = half of its longer side. */
  sift(keep: (x: number, z: number, ground: boolean, half: number) => boolean): void {
    let to = 0; for (let i = 0; i < this.n; i++) { const k = i * WORDS; if (!keep(this.f[k]!, this.f[k + 2]!, (this.u[k + 5]! & GROUND) !== 0, Math.max(this.f[k + 3]!, this.f[k + 4]!) / 2)) continue; if (to !== i) this.u.copyWithin(to * WORDS, k, k + WORDS); to++; } this.n = to;
  }
  /** Takes in records that were made elsewhere, as `pack` hands them out. */
  join(more: Float32Array): void {
    const at = this.n * WORDS, need = at + more.length; if (need > this.f.length) { const g = new Uint32Array(need); g.set(this.u.subarray(0, at)); this.u = g; this.f = new Float32Array(g.buffer); }
    this.u.set(new Uint32Array(more.buffer, more.byteOffset, more.length), at); this.n += more.length / WORDS;
  }
  x(i: number): number { return this.f[i * WORDS]!; }
  z(i: number): number { return this.f[i * WORDS + 2]!; }
  level(i: number): number { return (this.u[i * WORDS + 5]! >>> 19) & 3; }
  reach(i: number): number { const k = i * WORDS; return reachOf((this.u[k + 5]! & GROUND) !== 0, Math.max(this.f[k + 3]!, this.f[k + 4]!)); }
  picture(i: number): string { return PICTURES[this.u[i * WORDS + 7]! >>> 24]!; }
  /** A copy of the records, for the graphics chip or to be handed over. */
  pack(): Float32Array<ArrayBuffer> { return this.f.slice(0, this.n * WORDS); }
}
