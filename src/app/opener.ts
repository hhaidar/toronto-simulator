/** The page's side of workers/open.ts: whatever lies ready (world/ready.ts) is asked for here and comes as soon as one of two workers has it open. */
import type { PackedGeo } from '../world/pack.ts';
import { at } from '../shared/at.ts';
import { withDevice } from '../shared/device.ts';
import { HALVES } from '../shared/halves.ts';
import { hire } from '../shared/room.ts';
import { type Head, readyPath, SIGNS } from '../world/ready.ts';
import { isFine } from '../world/ready-shapes.ts';
import { Shelf } from '../world/shelf.ts';
import type { Far, Square, Wish } from '../workers/open.ts';

const HANDS = 2;
/** Number of the signs among the parts of the map: they hang all over it. */ export const OF_SIGNS = HALVES.length;
export class Opener {
  private readonly hands: { w: Worker; busy: number }[]; private readonly wait = new Map<number, { ok(v: unknown): void; no(e: Error): void }>(); private n = 0;
  constructor() {
    this.hands = Array.from({ length: HANDS }, () => {
      const w = hire(withDevice(at('/workers/open.js').replace(/#.*$/, '')), { type: 'module' }), hand = { w, busy: 0 };
      w.onmessage = ({ data: { n, value, error } }: MessageEvent<{ n: number; value: unknown; error?: string }>) => { hand.busy--; const q = this.wait.get(n)!; this.wait.delete(n); if (error) q.no(new Error(error)); else q.ok(value); };
      w.onerror = (e) => console.error(`a worker that opens the city: ${e.message}`); return hand;
    });
  }
  /** Tells the workers what the materials of a part are called on this page. Until then they fetch, but open nothing in which there are any. */
  know(half: number, { mats }: Pick<Head, 'mats'>, ids: Uint16Array): void { const sharp = Uint8Array.from(mats, (m) => (isFine(m) ? 1 : 0)); for (const { w } of this.hands) w.postMessage({ names: { half, ids, sharp } } satisfies Wish); }
  private ask<T>(q: (n: number) => Wish, hand = this.hands.reduce((a, b) => (b.busy < a.busy ? b : a))): Promise<T> { const n = this.n++; hand.busy++; return new Promise<T>((ok, no) => { this.wait.set(n, { ok: ok as (v: unknown) => void, no }); hand.w.postMessage(q(n)); }); }
  private url(half: number, name: string): string { return new URL(half === OF_SIGNS ? SIGNS + name : readyPath(HALVES[half]!, name), document.baseURI).href; }
  square(half: number, i: number): Promise<Square> { const { dx, dz } = HALVES[half]!, url = this.url(half, `ground/${i}.bin`); return this.ask((n) => ({ n, url, half, what: 'square', dx, dz })); }
  far(half: number): Promise<Far> { const { dx, dz } = HALVES[half]!, url = this.url(half, 'far.bin'); return this.ask((n) => ({ n, url, half, what: 'far', dx, dz })); }
  /** The `k`th shape in a file. Always the same worker for one file, which keeps it open for a while. */
  shape(half: number, name: string, k: number): Promise<PackedGeo> { let h = 0; for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) >>> 0; const url = this.url(half, name); return this.ask((n) => ({ n, url, half, what: 'shape', k }), this.hands[h % HANDS]!); }
  /** A shape that is known but not here: `Objects.stock` fetches it when somebody comes near. */
  shelf(head: PackedGeo, half: number, name: string, k: number): Shelf { return new Distant(head, () => this.shape(half, name, k)); }
}
class Distant extends Shelf { constructor(head: PackedGeo, private readonly fetch: () => Promise<PackedGeo>) { super(head); } override take(): Promise<PackedGeo> { return this.fetch(); } }
