/**
 * For phones: the shapes of large models lie in blobs, outside the memory of the page, and only those levels are on the graphics chip that
 * somebody could see from close to where the visitor is. `Objects.stock` brings others while the visitor moves on.
 */
import { LEAN } from '../shared/device.ts';
import { buffersOf, renumber, type PackedGeo } from './pack.ts';

/** Models with fewer bytes than this are not worth the trouble. */
const LEAST = 48 << 10;
export const isLarge = (levels: readonly PackedGeo[]): boolean => levels.reduce((n, p) => n + p.buf.byteLength + (p.opaque?.byteLength ?? 0) + (p.cut?.byteLength ?? 0), 0) > LEAST;

type Indices = PackedGeo['cut'];
/** What lies on the shelf. Plain, so a worker can hand it over. */
export interface Kept { blob: Blob; rest: Omit<PackedGeo, 'buf' | 'opaque' | 'cut'>; /** of vertices, then so many indices of either kind, four bytes each if `wide` */ bytes: number; solid: number; cut: number; wide: boolean }
export class Shelf {
  readonly kept: Kept;
  /** `ids`: what the materials are called here, if a worker has put it away. */
  constructor(p: PackedGeo | Kept, private readonly ids?: Uint16Array) {
    if ('blob' in p) { this.kept = p; return; } const { buf, opaque, cut, ...rest } = p, list = (a: Indices): BlobPart[] => (a ? [a as unknown as BlobPart] : []);
    this.kept = { blob: new Blob([buf, ...list(opaque), ...list(cut)]), rest, bytes: buf.byteLength, solid: opaque?.length ?? 0, cut: cut?.length ?? 0, wide: (opaque ?? cut) instanceof Uint32Array };
  }
  /** How many vertices it has. */ get n(): number { return this.kept.rest.n; }
  /** All that is known of it without its vertices. */ get head(): PackedGeo { return { ...this.kept.rest, buf: new ArrayBuffer(0), opaque: null, cut: null }; }
  async take(): Promise<PackedGeo> {
    const { blob, rest, bytes, solid, cut, wide } = this.kept, all = await blob.arrayBuffer(), size = wide ? 4 : 2, part = (from: number, n: number): Indices => { if (!n) return null; const b = all.slice(from, from + n * size); return wide ? new Uint32Array(b) : new Uint16Array(b); };
    const buf = all.slice(0, bytes); if (this.ids) renumber(buf, this.ids); return { ...rest, buf, opaque: part(bytes, solid), cut: part(bytes + solid * size, cut) };
  }
}

/** On phones: puts shapes away as soon as they have come and their materials are known. Otherwise they would lie in the page's memory for the seconds until the graphics chip is ready for them. */
export function stow(tiles: readonly { lods: (PackedGeo | Shelf)[] }[]): void { if (LEAN) for (const t of tiles) t.lods = t.lods.map((q) => {
    if (q instanceof Shelf) return q;
    const shelf = new Shelf(q);
    // The blob has its own copy. Release the worker's buffers before the next set of tiles arrives.
    for (const b of buffersOf(q)) b.transfer?.(0);
    return shelf;
  }); }
