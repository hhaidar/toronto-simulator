import { waiting as behind } from './behind.ts';

/**
 * Long work on the page in short stretches. While the city loads, the start screen has to stay alive: its map can be dragged, its search typed in. So whatever takes long and cannot be
 * done by a worker asks `rest()` between two pieces: `await rest()`. That costs next to nothing until the stretch has used up its time, and then lets the browser draw and react.
 */
/** Milliseconds that a stretch may take: with a picture of the map drawn as well, 16 ms are not exceeded by much. */ const STRETCH = 8, /** The same behind another city, whose visitor is at the wheel: what its pictures leave over. */ BEHIND = 3;

/**
 * Lets the browser draw and react in the middle of a long piece of work. By a message and not by `scheduler.yield`: whatever goes on after that comes before everything else that waits,
 * drawing included, and Chrome then shows a picture only every tenth of a second. A message waits in line behind the next picture, and yet comes at once, unlike a timer (4 ms, and a
 * whole second in a page that is hidden).
 */
export const breathe = (): Promise<void> => new Promise((ok) => { if (!line) { line = new MessageChannel(); line.port1.onmessage = () => waiting.shift()?.(); } waiting.push(ok); line.port2.postMessage(0); });
/** Before something that keeps the browser's side of the graphics chip busy, such as a new program: behind another city there is only one of those to a picture. */
export const aside = (): Promise<void> => (behind() ? new Promise((ok) => { requestAnimationFrame(() => setTimeout(ok, 6)); }) : breathe());
const waiting: (() => void)[] = []; let line: MessageChannel | undefined; // (not before somebody needs it: it would keep a tool from ending)

let since = 0;
const begin = (): void => { since = performance.now(); };
/** Gives way if this stretch has used up its time. All long work shares one clock, because all of it holds up the same page. */
export const rest = (): Promise<void> | undefined => (performance.now() - since < (behind() ? BEHIND : STRETCH) ? undefined : breathe().then(begin));

/** Calls `f` for everything in a list and rests in between. */
export async function each<T>(list: Iterable<T>, f: (x: T, i: number) => void): Promise<void> { let i = 0; for (const x of list) { f(x, i++); const r = rest(); if (r) await r; } }

/** Work that says `yield` wherever it could stop for a moment, all of it at once … */
export function atOnce<R>(work: Generator<unknown, R>): R { for (;;) { const q = work.next(); if (q.done) return q.value; } }
/** … and in stretches. */
export async function inTurns<R>(work: Generator<unknown, R>): Promise<R> { for (;;) { const q = work.next(); if (q.done) return q.value; const r = rest(); if (r) await r; } }
