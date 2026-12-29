/** The page's side of workers that stay: whatever they are asked gets a number, and the answer with the same number settles the promise. Several do the same work side by side. */
import { at } from './at.ts';
import { withDevice } from './device.ts';
import { hire } from './room.ts';

/** What comes back, either the value or what went wrong. */
export interface Answer { n: number; value?: unknown; error?: string }

export class Desk {
  private readonly hands: { w: Worker; busy: number }[]; private readonly wait = new Map<number, { ok(v: unknown): void; no(e: Error): void }>(); private n = 0;
  /** `sheet`: whether they have to know which map this is. */
  constructor(readonly name: string, hands = 1, sheet = false) {
    const path = at(`/workers/${name}.js`), url = withDevice(sheet ? path : path.replace(/#.*$/, ''));
    this.hands = Array.from({ length: hands }, () => {
      const w = hire(url, { type: 'module' }), hand = { w, busy: 0 };
      w.onmessage = ({ data: { n, value, error } }: MessageEvent<Answer>) => { hand.busy--; const q = this.wait.get(n)!; this.wait.delete(n); if (error) q.no(new Error(error)); else q.ok(value); };
      w.onerror = (e) => { console.error(`${name}: ${e.message}`); for (const [n, q] of this.wait) { this.wait.delete(n); q.no(new Error(e.message)); } }; return hand;
    });
  }
  /** `same`: whoever is asked with the same number twice, it is the same one that answers; without it, whoever has least to do. */
  ask<T>(q: object, same = -1): Promise<T> { const n = this.n++, hand = same >= 0 ? this.hands[same % this.hands.length]! : this.hands.reduce((a, b) => (b.busy < a.busy ? b : a)); hand.busy++; return new Promise<T>((ok, no) => { this.wait.set(n, { ok: ok as (v: unknown) => void, no }); hand.w.postMessage({ ...q, n }); }); }
  /** Something that all of them have to know. */
  tell(m: object): void { for (const { w } of this.hands) w.postMessage(m); }
  leave(): void { for (const { w } of this.hands) w.terminate(); }
}

/** The worker's side: answers one question after the other. `answer` returns the value and what of it changes hands. Whatever has no number was only told. */
export function attend<Q extends { n: number }, T = never>(answer: (q: Q) => Promise<[value: unknown, own?: Transferable[]]> | [value: unknown, own?: Transferable[]], told?: (m: T) => void): void {
  const scope = self as unknown as { onmessage: (e: MessageEvent<Q | T>) => void; postMessage(m: Answer, t?: Transferable[]): void };
  scope.onmessage = async ({ data }) => { if (!('n' in (data as object))) { told?.(data as T); return; } const q = data as Q; try { const [value, own = []] = await answer(q); scope.postMessage({ n: q.n, value }, [...new Set(own)]); } catch (err) { scope.postMessage({ n: q.n, error: String((err as Error)?.stack ?? err) }); } };
}
