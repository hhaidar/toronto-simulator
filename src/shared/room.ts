/**
 * Room for the city. All JavaScript of a tab, its workers included, lives in one region of four gigabytes. What the page before this one has left behind stays in it until the browser
 * tidies up, and that comes late: after seven to nine loads in a row the workers of the next one found no room, and the page crashed. So a page gives everything away when it goes, and
 * the next one has the browser tidy up at once.
 */
import { isBuilt, NOT_YET, cameAfterAll, patience, wayNow } from './ask.ts';
import { DEVICE } from './device.ts';
import { AWAKE } from './awake.ts';
import { alive } from './pulse.ts';

/**
 * Clears away what the page before has left. A request for memory that no browser can meet makes V8 look through everything for what nobody uses any more before it says no. (Large buffers
 * that do exist make it do so only now and then.) After a whole city that takes about 100 ms, so it belongs where the page waits anyway; on a first visit there is nothing to clear.
 */
export function sweep(): void { const m = (performance as unknown as { memory?: { usedJSHeapSize: number } }).memory; if (m && m.usedJSHeapSize > 1e8) try { void new ArrayBuffer(2 ** 34).byteLength; } catch { /* as intended */ } }

/** Keep the large, independent workers from building several copies of the city at once on a phone.
 * The queue keeps no result, and a failed job leaves the next one free to start. Tablets queue only the largest jobs. */
let line = Promise.resolve();
export function inTurn<T>(work: () => Promise<T>, tablet = false): Promise<T> {
  if (DEVICE !== 'phone' && !(tablet && DEVICE === 'tablet')) return work();
  const mine = line.then(work);
  line = mine.then(() => {}, () => {});
  return mine;
}

const heavy: unknown[] = [], hired = new Set<Worker>(); let gone = false;
/** The page has given everything away; whatever still runs in it can only fail. */
export const isGone = (): boolean => gone;
/** Things that give away all they have when the page goes. */
export function heavyThings(...o: unknown[]): void { heavy.push(...o); }
/** How often a worker is started in all, and how many seconds its file may take. */ const STARTS = 4, PATIENCE = 10;
/** Waits a moment, and with a file of a finished build until it is there: see NOT_YET in ask.ts. What comes replaces the "not found" in the browser's cache, which the next start would be given again. */
async function found(url: string, credentials: RequestCredentials, n: number): Promise<void> {
  const rest = (ms: number): Promise<void> => new Promise((ok) => setTimeout(ok, ms)); await rest(300 * n); if (!isBuilt(url)) return;
  for (const ms of [...NOT_YET, 0]) { try { const r = await fetch(url, { cache: 'reload', credentials }); await r.blob(); if (r.status !== 404) return; } catch { return; } alive(); await rest(ms); }
}
/** A worker that ends with the page at the latest. Its file can get lost on the way like any other: until it has called out (awake.ts) it is started anew, and only then given what can be given once. */
export function hire(url: string, o?: WorkerOptions): Worker {
  const kept: { m: unknown; own?: Transferable[]; sent: boolean }[] = []; let w: Worker, here = false, over = false, dead: ReturnType<typeof wayNow> | undefined, n = 0, most = PATIENCE, calm = (): void => {};
  const send = (all: boolean): void => { for (const k of kept) { if (k.sent) continue; if (!all && k.own?.length) return; k.sent = true; w.postMessage(k.m, k.own ?? []); } };
  const face = { onmessage: null as Worker['onmessage'], onerror: null as Worker['onerror'], postMessage(m: unknown, own?: Transferable[]) { if (here) w.postMessage(m, own ?? []); else { kept.push({ m, own, sent: false }); send(false); } }, terminate() { over = true; cameAfterAll.delete(news); calm(); hired.delete(me); w.terminate(); } }, me = face as unknown as Worker;
  let again: (why: string) => void; const news = (u: string): void => { if (u === url.split('#')[0] && !here) again('its file has just come'); };
  const start = (): void => {
    const by = wayNow(dead), mine = (w = new Worker(url, { ...o, credentials: by, name: by })); n++; calm = patience((turn) => { if (turn) { n--; most *= 2; } dead = by; mineAgain('no answer'); }, most); for (const k of kept) k.sent = false; send(false);
    const mineAgain = (why: string): void => { if (here || over || mine !== w) return; calm(); mine.terminate(); if (n < STARTS) { console.warn(`started again: ${url}: ${why}`); start(); } else face.onerror?.call(me, new ErrorEvent('error', { message: `${url} did not arrive` })); }; again = mineAgain;
    mine.onmessage = (e: MessageEvent) => { alive(); if (e.data === AWAKE) { here = true; cameAfterAll.delete(news); calm(); send(true); kept.length = 0; } else face.onmessage?.call(me, e); };
    mine.onerror = (e) => { if (here || e.message) face.onerror?.call(me, e); else void found(url, by, n).then(() => mineAgain('its file is missing')); }; // (an error without words: the file did not come)
  };
  start(); cameAfterAll.add(news); hired.add(me); return me;
}

/** Takes everything from these things and from what they hold, nearest first. Stops now and then for whoever wants to do it bit by bit. */
function* emptying(things: unknown[], most = 20_000): Generator<void> {
  const seen = new Set<object>(); for (let i = 0; i < things.length && seen.size < most; i++) {
    const o = things[i] as Record<string, unknown> | null; if (!o || typeof o !== 'object' || seen.has(o) || o === (window as unknown) || o instanceof Node) continue; seen.add(o);
    try {
      if (ArrayBuffer.isView(o)) { if (o.buffer instanceof ArrayBuffer) o.buffer.transfer?.(0); } else if (Array.isArray(o)) { things.push(...o.slice(0, 200)); o.length = 0; } else if (o instanceof Map || o instanceof Set) { things.push(...o.values()); o.clear(); }
      else for (const k of Object.keys(o)) { things.push(o[k]); Reflect.set(o, k, null); }
    } catch { /* already given away, or it cannot be taken */ } if (!(seen.size % 200)) yield;
  }
}
/** Nothing in this page asks for another picture, and nothing of the city hangs on the window any more. */
function hush(): void { for (let id = requestAnimationFrame(() => {}), n = 0; id > 0 && n < 64; id--, n++) cancelAnimationFrame(id); for (const k of Object.keys(window)) if (k.startsWith('__')) delete (window as unknown as Record<string, unknown>)[k]; }
/** What still runs finds nothing any more, and nobody needs to know. */
function over(): void { gone = true; for (const t of ['error', 'unhandledrejection']) window.addEventListener(t, (e) => e.preventDefault()); }

/**
 * When the page goes, `last` runs, and then the workers end and the heavy things are emptied. For on the way to another address of this site the browser keeps the old page for the way
 * back, in the same four gigabytes. And after a reload it looks through its own stack for what is still in use and takes any leftover number there that could be a place in memory for one:
 * a single buffer of the old page, found that way, leads to its window, from there to the next frame it had asked for, and so to the whole city, 400 megabytes.
 */
export function whenGone(last: (/** The page itself stays. */ stays: boolean) => void | Promise<void>): void {
  bye = last; window.addEventListener('pagehide', () => { if (gone) return; over(); void last(false); for (const w of hired) w.terminate(); for (const _ of emptying(heavy.splice(0))); /* the list must not outlive this: it ends up with everything in it */ hush(); });
}
let bye: (stays: boolean) => void | Promise<void> = () => {};
/** The same for a page whose visitor has gone on into the city in front of it (app/onward.ts). They are still driving, so it takes its time: a little between any two pictures. */
export async function giveAway(): Promise<void> {
  if (gone) return; over(); const rest = (ms = 40): Promise<void> => new Promise((ok) => setTimeout(ok, ms)); hush();
  for (const w of [...hired]) { w.terminate(); await rest(); } await bye(true); await rest(); for (const _ of emptying(heavy.splice(0))) await rest(8); hush();
}
