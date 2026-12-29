/** What grows round the visitor: squares of plants, beds and lawns (plant-squares.ts) come while he walks towards them and go when they are far behind. Flora, turf and butterflies hear of it. */
import { cornerOf, CX, CZ, DEEP, mownAt, type PlantSquare, SIDE, WIDE } from './plant-squares.ts';

/** Nobody sees a plant that is farther away, metres. */ export const SIGHT = 215;
/** They are asked for so much earlier, and let go so much later. */ const AHEAD = 70, SPARE = 110;
/** From so high up nobody sees any. */ const HIGH = 240;
/** Squares on their way at the same time. */ const AT_ONCE = 4;
/** Where they come from: files of the build, or what a worker has planted just now. */
export interface PlantSource { has(k: number): boolean; square(k: number): Promise<PlantSquare> }
/** Whoever draws something of it. */
export interface Gardener { come(k: number, q: PlantSquare): void; go(k: number): void }

export class Greens {
  readonly here = new Map<number, PlantSquare>(); private readonly asked = new Set<number>(); private readonly queue: { k: number; q: PlantSquare }[] = []; private readonly who: Gardener[] = []; private x = 1e9; private z = 1e9; private last = -1; private lawns: PlantSquare['lawns'] = null; private x0 = 0; private z0 = 0;
  constructor(private readonly source: PlantSource) {}
  tell(g: Gardener): void { this.who.push(g); for (const [k, q] of this.here) g.come(k, q); }

  /** The square of a place, or -1 beside the map. */
  static at(x: number, z: number): number { const i = Math.floor((x - CX) / SIDE), j = Math.floor((z - CZ) / SIDE); return i < 0 || j < 0 || i >= WIDE || j >= DEEP ? -1 : j * WIDE + i; }
  /** Is it known what lies here? */ knows(x: number, z: number): boolean { const k = Greens.at(x, z); return k < 0 || this.here.has(k) || !this.source.has(k); }
  lawnsAt(x: number, z: number): PlantSquare['lawns'] { const k = Greens.at(x, z); if (k !== this.last) { this.last = k; this.lawns = this.here.get(k)?.lawns ?? null; if (k >= 0) [this.x0, this.z0] = cornerOf(k); } return this.lawns; }
  mown(x: number, z: number): boolean { const l = this.lawnsAt(x, z); return !!l && mownAt(l, x - this.x0, z - this.z0); }

  private far(k: number, x: number, z: number): number { const [a, b] = cornerOf(k); return Math.hypot(Math.max(a - x, 0, x - a - SIDE), Math.max(b - z, 0, z - b - SIDE)); }
  private near(x: number, z: number, reach: number): number[] {
    const out: [number, number][] = []; for (let j = Math.max(0, Math.floor((z - reach - CZ) / SIDE)); j <= Math.min(DEEP - 1, Math.floor((z + reach - CZ) / SIDE)); j++) for (let i = Math.max(0, Math.floor((x - reach - CX) / SIDE)); i <= Math.min(WIDE - 1, Math.floor((x + reach - CX) / SIDE)); i++) { const k = j * WIDE + i, d = this.far(k, x, z); if (d < reach && this.source.has(k) && !this.here.has(k) && !this.asked.has(k)) out.push([k, d]); }
    return out.sort((a, b) => a[1] - b[1]).map(([k]) => k);
  }
  private seat(k: number, q: PlantSquare): void { this.asked.delete(k); this.last = -1; this.here.set(k, q); for (const g of this.who) g.come(k, q); }
  /** Brings everything in sight, before there are any frames. */
  async arrive(x: number, z: number): Promise<void> { await Promise.all(this.near(x, z, SIGHT).map(async (k) => { this.asked.add(k); try { this.seat(k, await this.source.square(k)); } catch (err) { this.asked.delete(k); console.warn('a square of plants did not come:', err); } })); }
  /** Every frame: one square at most is put in its place. */
  look(x: number, z: number, high: number): void {
    if (Math.abs(x - this.x) + Math.abs(z - this.z) > 12) { this.x = x; this.z = z; for (const k of [...this.here.keys()]) if (this.far(k, x, z) > SIGHT + AHEAD + SPARE) { this.last = -1; this.here.delete(k); for (const g of this.who) g.go(k); } this.wish(high); }
    const n = this.queue.shift(); if (n) { if (this.far(n.k, x, z) < SIGHT + AHEAD + SPARE) this.seat(n.k, n.q); else this.asked.delete(n.k); this.wish(high); }
  }
  private wish(high: number): void {
    const room = AT_ONCE - this.asked.size; if (room < 1 || high > HIGH) return;
    for (const k of this.near(this.x, this.z, SIGHT + AHEAD).slice(0, room)) { this.asked.add(k); this.source.square(k).then((q) => { this.queue.push({ k, q }); }, (err: unknown) => { console.warn('a square of plants did not come:', err); setTimeout(() => { this.asked.delete(k); }, 5000); }); }
  }
}
