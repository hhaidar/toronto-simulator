/**
 * The shapes of large models lie in blobs, outside the memory of the page, and only those levels are on the graphics chip that
 * somebody could see from close to where the visitor is. `Objects.stock` brings others while the visitor moves on.
 */
import { rest } from '../shared/breathe.ts';
import { LEAN } from '../shared/device.ts';
import { buffersOf, renumber, type PackedGeo } from './pack.ts';

/** Models with fewer bytes than this are not worth the trouble. */
const LEAST = 48 << 10;
export const isLarge = (levels: readonly PackedGeo[]): boolean => levels.reduce((n, p) => n + p.buf.byteLength + (p.opaque?.byteLength ?? 0) + (p.cut?.byteLength ?? 0), 0) > LEAST;

type Indices = PackedGeo['cut'];
/** What lies on the shelf. Plain, so a worker can hand it over. */
export interface Kept { blob: Blob; rest: Omit<PackedGeo, 'buf' | 'opaque' | 'cut'>; /** of vertices, then so many indices of either kind, four bytes each if `wide` */ bytes: number; solid: number; cut: number; wide: boolean }
export class Shelf {
  private put: Kept | null = null; /** not put away yet */ private full: PackedGeo | null = null;
  /** `ids`: what the materials are called here, if a worker has put it away. */
  constructor(p: PackedGeo | Kept | null, private readonly ids?: Uint16Array) { if (!p) return; if ('blob' in p) this.put = p; else { this.full = p; if (LEAN) this.away(); else waiting.push(this); } }
  /** What a worker hands over. */ get kept(): Kept { this.away(); return this.put!; }
  /** Out of the memory of the page. */
  away(): void {
    if (!this.full) return; const { buf, opaque, cut, ...rest } = this.full, list = (a: Indices): BlobPart[] => (a ? [a as unknown as BlobPart] : []);
    this.put = { blob: new Blob([buf, ...list(opaque), ...list(cut)]), rest, bytes: buf.byteLength, solid: opaque?.length ?? 0, cut: cut?.length ?? 0, wide: (opaque ?? cut) instanceof Uint32Array }; this.full = null;
  }
  /** What of it lies in the memory of the page. */ get bytes(): number { return this.full ? buffersOf(this.full).reduce((n, b) => n + b.byteLength, 0) : 0; }
  /** How many vertices it has. */ get n(): number { return (this.full ?? this.put!.rest).n; }
  /** All that is known of it without its vertices. */ get head(): PackedGeo { return { ...(this.full ?? this.put!.rest), buf: new ArrayBuffer(0), opaque: null, cut: null }; }
  async take(): Promise<PackedGeo> {
    if (this.full) return this.full; const { blob, rest, bytes, solid, cut, wide } = this.put!, all = await blob.arrayBuffer(), size = wide ? 4 : 2, part = (from: number, n: number): Indices => { if (!n) return null; const b = all.slice(from, from + n * size); return wide ? new Uint32Array(b) : new Uint16Array(b); };
    const buf = all.slice(0, bytes); if (this.ids) renumber(buf, this.ids); return { ...rest, buf, opaque: part(bytes, solid), cut: part(bytes + solid * size, cut) };
  }
}
/** A level that lies nowhere: it is fetched or made for whoever needs it. `head`: all that is known of it without its vertices. */
export class Coming extends Shelf { constructor(private readonly own: PackedGeo, private readonly make: () => Promise<PackedGeo>) { super(null); } override away(): void {} override get n(): number { return this.own.n; } override get head(): PackedGeo { return this.own; } override take(): Promise<PackedGeo> { return this.make(); } }

/** Computers have room for them until the city is there: to put all of them away takes a quarter of a second. */ const waiting: Shelf[] = [], /** bytes in one frame */ GULP = 1.5e6;
/** Now they go, one after the other and never many in a frame: what a blob is made of is carried to another process. */
export async function tidyUp(): Promise<void> { let n = 0; for (const s of waiting.splice(0)) { await rest(); n += s.bytes; s.away(); if (n > GULP) { n = 0; await new Promise((ok) => setTimeout(ok, 32)); } } }

/** On phones: puts shapes away as soon as they have come and their materials are known. Otherwise they would lie in the page's memory for the seconds until the graphics chip is ready for them. */
export function stow(tiles: readonly { lods: (PackedGeo | Shelf)[] }[]): void { if (LEAN) for (const t of tiles) t.lods = t.lods.map((q) => {
    if (q instanceof Shelf) return q;
    const shelf = new Shelf(q);
    // The blob has its own copy. Release the worker's buffers before the next set of tiles arrives.
    for (const b of buffersOf(q)) b.transfer?.(0);
    return shelf;
  }); }
