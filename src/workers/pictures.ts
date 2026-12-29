/** Reads large pictures and hands them over in squares, small enough to go to the graphics chip between two frames. It gets the whole list at once, so it goes on while the page is busy building. */
import '../shared/awake.ts';
import { ask } from '../shared/ask.ts';
export interface Ask { pictures: { id: number; url: string; /** Not to be cut. */ whole?: boolean; /** It may be wanted more than once. */ comesBack?: boolean }[]; /** Numbers of those that are still wanted, the most important first. */ order: number[]; side: number }
/** The order has changed, because the visitor has walked on. */
export interface Order { order: number[]; /** These have been here and are gone. */ again?: number[] }
/** Something else needs the line: nothing new is asked for until this is over. */
export interface Hold { hold: boolean }
/** A square is in place. */
export interface Placed { placed: true }
export interface Squares { id: number; /** Null when there is no such picture. */ parts: { x: number; y: number; img: ImageBitmap }[] | null; status: number }

/** Files on the line at a time. */ const LINES = 6;
/** Nothing new is decoded while so many squares wait to be put in place, a megabyte each. */ const AHEAD = 48;
const scope = self as unknown as { onmessage: (e: MessageEvent<Ask | Order | Placed | Hold>) => void; postMessage(m: Squares, t?: Transferable[]): void }, asIs = { premultiplyAlpha: 'none', colorSpaceConversion: 'none' } as const;
const wanted = new Map<number, Ask['pictures'][number]>(), back = new Map<number, Ask['pictures'][number]>(); let order: number[] = [], side = 512, lying = 0, held = false, wake: (() => void)[] = [];

/** One picture after the other, always the one that is wanted most at that moment. Without any it waits: the visitor walks on. */
async function line(): Promise<void> {
  for (;;) {
    while (held || !order.length) await new Promise<void>((ok) => { wake.push(ok); }); const id = order.shift()!; const p = wanted.get(id); if (!p) continue; wanted.delete(id);
    let status = 0; try {
      const r = await ask(p.url); status = r.status; if (!r.ok) throw new Error(`HTTP ${status}`); const blob = await r.blob(); while (lying >= AHEAD) await new Promise<void>((ok) => { wake.push(ok); });
      const all = await createImageBitmap(blob, asIs); if (p.whole || (all.width <= side && all.height <= side)) { lying++; scope.postMessage({ id, parts: [{ x: 0, y: 0, img: all }], status }, [all]); continue; }
      const cut: Promise<{ x: number; y: number; img: ImageBitmap }>[] = []; for (let y = 0; y < all.height; y += side) for (let x = 0; x < all.width; x += side) cut.push(createImageBitmap(all, x, y, side, side, asIs).then((img) => ({ x, y, img })));
      const parts = await Promise.all(cut); all.close(); lying += parts.length; scope.postMessage({ id, parts, status }, parts.map((p) => p.img));
    } catch { scope.postMessage({ id, parts: null, status }); }
  }
}
scope.onmessage = ({ data }) => {
  if ('hold' in data) held = data.hold;
  if ('placed' in data) lying--; else if ('order' in data) { order = data.order; if ('again' in data) for (const id of data.again ?? []) wanted.set(id, back.get(id)!); } const w = wake; wake = []; for (const f of w) f(); if ('pictures' in data) { side = data.side; for (const p of data.pictures) { wanted.set(p.id, p); if (p.comesBack) back.set(p.id, p); } for (let i = 0; i < LINES; i++) void line(); }
};
