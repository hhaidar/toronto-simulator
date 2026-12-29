/**
 * The pictures of the signs on the graphics chip. They lie in cards, one for every corner of the city (world/ready-signs.ts). The large pictures of the cards around the visitor share a few dozen places, and whoever walks on gets
 * others in their stead (render/late.ts); of all the others a copy a quarter as wide is there, as sharp as the screen from some forty metres on. A small table tells the shaders where each card lies (wgsl/cards.wgsl).
 */
import * as pc from 'playcanvas';
import { CARD, IN_ONE } from '../world/ready-signs.ts';
import type { Packer } from './bc.ts';
import { tex2D } from './gpu.ts';
import { late, seenFrom, whereabouts } from './late.ts';

/** Places for large pictures. */ const PLACES = 40, UNPACKED = 14;
/** Small copies are fetched for whatever hangs so near, metres: nobody sees a sign from farther away. */ const REACH = 1200; /** Those without which nobody sees the city first. */ const FIRST = 420;
/** The smallest level is 4 pixels wide, a single block. */ const LEVELS = 9; /** Seconds until a large picture has taken over from its small copy. */ const SOFT = 0.7;
const NONE = 255;

/** Where the pictures of the cards are. */
export interface CardFiles { cards: number; common: number; /** flat [card, x, z, …] */ near: Float32Array; big(k: number): string; small(k: number): string }

export class Cards {
  readonly texture: pc.Texture; readonly table: pc.Texture;
  private readonly words: Uint8Array<ArrayBuffer>; private readonly room: (number | null)[]; private readonly at = new Map<number, number>(); /** cards that are on their way from small to large */ private readonly rising = new Map<number, number>(); private readonly waiting = new Set<number>();
  /** For each picture of small copies: how far away is the next sign that needs it, and what has become of it. */ private readonly sheets: { far: number; state: 0 | 1 | 2 }[]; private readonly seat = { x: Infinity, z: Infinity }; private shown = false;

  constructor(private readonly pack: Packer, private readonly f: CardFiles) {
    const n = pack.compressed ? PLACES : UNPACKED, sheets = Math.ceil(f.cards / IN_ONE); this.room = Array.from({ length: n }, () => null); this.sheets = Array.from({ length: sheets }, () => ({ far: Infinity, state: 0 }));
    this.texture = pack.array('signs', CARD, CARD, n + sheets, LEVELS, 'colour', { aniso: 16 }); this.words = new Uint8Array(f.cards * 4); for (let k = 0; k < f.cards; k++) this.words.set([0, 0, NONE, k % IN_ONE], k * 4);
    this.table = tex2D(pack.device, 'cardTable', f.cards, 1, pc.PIXELFORMAT_RGBA8, { filter: false }); this.write(0, f.cards);
    seenFrom('signs', f.near); late.pool('signs', Array.from({ length: f.cards }, (_, k) => f.big(k)), this.texture, { places: n, always: f.common, take: (k) => this.take(k), put: (img, k, x, y, last) => this.put(img, k, x, y, last), gone: (k) => this.gone(k) });
  }
  private write(k: number, n = 1): void { const t = (this.table as unknown as { impl: { gpuTexture: GPUTexture } }).impl.gpuTexture; this.pack.gpu.queue.writeTexture({ texture: t, origin: [k, 0, 0] }, this.words, { offset: k * 4, bytesPerRow: this.f.cards * 4 }, [n, 1]); }

  /** Fetches the small copies of what hangs within `reach` of a place, the nearest first. Those that nobody can do without are there when the promise settles. */
  private async fetch(x: number, z: number, reach: number): Promise<void> {
    const { near, common } = this.f, far = this.sheets.map(() => Infinity); for (let k = 0; k < Math.ceil(common / IN_ONE); k++) far[k] = 0; for (let i = 0; i < near.length; i += 3) { const s = Math.floor(near[i]! / IN_ONE), d = (near[i + 1]! - x) ** 2 + (near[i + 2]! - z) ** 2; if (d < far[s]!) far[s] = d; } far.forEach((d, s) => { this.sheets[s]!.far = Math.sqrt(d); });
    const list = this.sheets.map((q, s) => ({ q, s })).filter(({ q }) => !q.state && q.far <= reach).sort((a, b) => a.q.far - b.q.far); for (const { q } of list) q.state = 1; if (!list.length) return;
    await this.pack.each(list.map(({ s }) => this.f.small(s)), (src, i) => {
      const { q, s } = list[i]!, layer = this.room.length + s; this.pack.colour(src, [0, 0, CARD, CARD], this.texture, layer); q.state = 2; const from = s * IN_ONE, n = Math.min(this.f.cards - from, IN_ONE); for (let k = from; k < from + n; k++) this.words[k * 4 + 2] = layer; this.write(from, n); for (const k of [...this.waiting]) if (Math.floor(k / IN_ONE) === s) this.ready(k);
    }, true); for (const { q } of list) if (q.state === 1) q.state = 0; // (it did not come: the next time then)
  }
  /** What the first picture needs. */
  async ahead(): Promise<void> { const { x, z } = whereabouts(); await this.fetch(x, z, FIRST); }

  private take(k: number): boolean { const p = this.room.indexOf(null); if (p < 0) return false; this.room[p] = k; this.at.set(k, p); return true; }
  /** A square of a large picture. */
  private put(img: ImageBitmap, k: number, x: number, y: number, last: boolean): void { this.pack.piece(img, this.texture, this.at.get(k)!, x, y); if (!last) return; if (this.sheets[Math.floor(k / IN_ONE)]!.state === 2) this.ready(k); else this.waiting.add(k); }
  /** Its smaller levels are those of the small copy, block for block. */
  private ready(k: number): void {
    this.waiting.delete(k); const p = this.at.get(k); if (p === undefined) return; const e = this.pack.gpu.createCommandEncoder(), texture = (this.texture as unknown as { impl: { gpuTexture: GPUTexture } }).impl.gpuTexture, from = this.words[k * 4 + 2]!, c = k % IN_ONE;
    for (let l = 2; l < LEVELS; l++) { const s = CARD >> l; e.copyTextureToTexture({ texture, mipLevel: l - 2, origin: [(c & 3) * s, (c >> 2) * s, from] }, { texture, mipLevel: l, origin: [0, 0, p] }, [s, s]); } this.pack.gpu.queue.submit([e.finish()]);
    this.words[k * 4] = p; if (this.shown) this.rising.set(k, 0); else { this.words[k * 4 + 1] = 255; this.write(k); }
  }
  private gone(k: number): void { const p = this.at.get(k); if (p === undefined) return; this.at.delete(k); this.room[p] = null; this.rising.delete(k); this.waiting.delete(k); this.words[k * 4 + 1] = 0; this.write(k); }

  /** Once per frame. */
  update(dt: number, x: number, z: number): void {
    this.shown = true; if (Math.hypot(x - this.seat.x, z - this.seat.z) > 60) { this.seat.x = x; this.seat.z = z; void this.fetch(x, z, REACH); }
    for (const [k, was] of this.rising) { const now = Math.min(1, was + dt / SOFT); this.words[k * 4 + 1] = Math.round(255 * now); this.write(k); if (now < 1) this.rising.set(k, now); else this.rising.delete(k); }
  }
}
