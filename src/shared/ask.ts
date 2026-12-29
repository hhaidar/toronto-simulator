/**
 * Every file of the app is asked for here, by the page and by its workers. A request can hang: a server that never answers, a connection that dies without a word, a file that stops in the middle.
 * The browser then waits for minutes, and the city with it. So whoever hears nothing for some seconds asks anew, and likewise after an error of the line or of the server. What counts is that something
 * arrives, not how long it takes: on a slow line, where one file waits for the others, nobody becomes impatient.
 */

import { alive } from './pulse.ts';

/** Seconds without a byte of this file: too many when the line is silent altogether, or when files that were asked for later are arriving. */ const SILENT = 6, /** ms */ LATER = 2000;
/** Seconds without a byte of this file, whatever the others do. */ const PASSED = 45; /** Seconds without a byte of anything, at most. */ const QUIET = 10;
/** How often a file is asked for in all, and the pauses between, ms. */ const TRIES = 5, PAUSE = [300, 700, 1500, 3000];
/**
 * While a new version is being put up, the page can be there a quarter of a minute before its files, and the host says of its "not found", as of every file, that it holds for a year. So a file of a finished
 * build (it has a mark in its name) that is said to be missing is asked for again, past the browser's cache, with longer pauses, ms.
 */
export const NOT_YET = [2000, 4000, 8000, 15000]; export const isBuilt = (url: string): boolean => /\.[0-9a-z]{8}\.[0-9a-z]+([?#]|$)/.test(url);

interface Wait { /** since when, by the clock */ from: number; /** seconds since it was heard of */ s: number; /** so many are too many */ limit: number; /** others may go first */ last?: boolean; /** `turn`: others are arriving, so the line is alive and this one may only be waiting for its turn */ stop(turn: boolean): void }
const waits = new Set<Wait>(), now = (): number => performance.timeOrigin + performance.now(); let silent = 0, clock: ReturnType<typeof setInterval> | undefined, told = 0, line: BroadcastChannel | undefined;
/** When the youngest question was asked that has brought something. */ let youngest = 0;
/** With or without cookies: browsers use one connection for each. Nobody here needs any, so when one connection has died without a word, all go on over the other. A worker learns it from its name (`hire`). */
type Way = 'same-origin' | 'omit'; let way: Way = !('document' in globalThis) && (globalThis as { name?: string }).name === 'omit' ? 'omit' : 'same-origin';
/** Which one to take, and which one after `dead` has not answered. */ export const wayNow = (dead?: Way): Way => (dead !== way ? way : way === 'omit' ? 'same-origin' : 'omit');
const goBy = (w: Way): void => { if (way === w) return; way = w; line?.postMessage([youngest, w]); };
/** (Seconds are counted, not read from a clock: a page that was busy or asleep has not waited.) */
const tick = (): void => {
  silent++; for (const w of waits) {
    const s = ++w.s, quiet = Math.min(w.limit, QUIET); // (a line that is dead is dead, however patient this file has become)
    if ((s >= quiet && silent >= quiet) || (s >= w.limit * 2 && !w.last && youngest > w.from + LATER) || s >= Math.max(PASSED, w.limit)) { w.s = 0; w.stop(silent < quiet); }
  }
  if (!waits.size) { clearInterval(clock); clock = undefined; }
};
/** Something has arrived that was asked for at that time. The page and its workers tell each other, once a second at most: they share the line. */
function heard(from: number): void { silent = 0; youngest = Math.max(youngest, from); alive(); const t = now(); if (line && t - told > 1000) { told = t; line.postMessage([youngest]); } }
/** Calls `stop` when it has taken too long. Returns how to end that. `last`: its turn comes after all others. */
export function patience(stop: (turn: boolean) => void, limit = SILENT, last = false): () => void {
  line ??= 'BroadcastChannel' in globalThis && ('document' in globalThis || 'WorkerGlobalScope' in globalThis) ? Object.assign(new BroadcastChannel('to.line'), { onmessage: ({ data }: MessageEvent<[number, Way?]>) => { silent = 0; youngest = Math.max(youngest, data[0]); way = data[1] ?? way; alive(); } }) : undefined;
  const w: Wait = { from: now(), s: 0, limit, last, stop }; if (!waits.size) silent = 0; waits.add(w); clock ??= setInterval(tick, 1000); return () => { waits.delete(w); };
}
/** Hears of every file that has come after it was asked for again: somebody else may still wait for the first answer. */ export const cameAfterAll = new Set<(url: string) => void>();

/** The connection is to blame, not the city. (Told by the words, since an error that comes from a worker is only a text.) */
const GONE = 'did not arrive'; export const unanswered = (e: unknown): boolean => new RegExp(`${GONE}|HTTP \\d`).test(String((e as Error | null)?.message ?? e));
const lost = (url: string, why: unknown): Error => (why instanceof Error && why.message.includes(GONE) ? why : new Error(`${url} ${GONE}: ${String((why as Error | null)?.message ?? why)}`));

/** As `fetch`, for files that never change. What it gives is read as always; if the file breaks off, it goes on where it was. */
export async function ask(url: string, init?: RequestInit): Promise<Response> {
  // While others arrive, the line is alive, and on a slow one this file may only wait for its turn: then asking anew is not counted as a try, and is done with twice the patience every time.
  // What has begun to come would begin at its start again, so it is left alone as long as anything at all arrives.
  let calm = SILENT, n = 0, by: Way = way, mute = false, stop = new AbortController(), had = 0, skip = 0;
  const wait = async <T>(p: () => Promise<T>): Promise<T> => { const c = stop, from = now(), end = patience((turn) => { if (turn) { n--; calm = Math.min(calm * 2, PASSED); } c.abort(lost(url, 'no answer')); }, calm, init?.priority === 'low' || had > 0); try { const v = await p(); heard(from); return v; } finally { end(); } };
  /** Again, or no more. */
  const pause = async (why: unknown, list = PAUSE): Promise<void> => { mute = stop.signal.aborted; if (n >= TRIES) throw lost(url, why); console.warn(`asked for again: ${lost(url, why).message}`); await new Promise((ok) => setTimeout(ok, list[n - 1])); };
  const open = async (): Promise<Response> => {
    for (;;) {
      // the second time over the other connection, and not from the browser's cache, where everybody would wait for the request that hangs
      stop = new AbortController(); n++; by = wayNow(mute ? by : undefined); const o: RequestInit = { ...init, signal: stop.signal, credentials: by, ...(n > 1 && { cache: 'reload' }) };
      try { const r = await wait(() => fetch(url, o)), s = r.status, early = s === 404 && isBuilt(url); if (!(early || s >= 500 || s === 408 || s === 429 || (by === 'omit' && (s === 401 || s === 403))) || n >= TRIES) { if (mute) goBy(by); return r; } void r.body?.cancel(); await pause(`HTTP ${s}`, early ? NOT_YET : PAUSE); } catch (err) { await pause(err); }
    }
  };
  const r = await open(); if (!r.ok || !r.body) return r; let from = r.body.getReader();
  const body = new ReadableStream<Uint8Array<ArrayBuffer>>({
    async pull(to) {
      for (;;) {
        try {
          const { done, value } = await wait(() => from.read()); if (done) { if (n > 1) for (const f of cameAfterAll) f(url); to.close(); return; }
          const k = Math.min(skip, value.length); skip -= k; if (k === value.length) continue; had += value.length - k; to.enqueue(k ? value.subarray(k) : value); return;
        } catch (err) { await pause(err); const q = await open(); if (!q.ok || !q.body) throw lost(url, `HTTP ${q.status}`); from = q.body.getReader(); skip = had; }
      }
    },
    cancel(why) { return from.cancel(why); },
  }, { highWaterMark: 0 });
  return new Response(body, { status: r.status, statusText: r.statusText, headers: r.headers });
}
/** Only so that the browser has it. `told` hears how many bytes are still to come, as far as the host has said how large the file is, and 0 at the end. */
export const askAhead = async (url: string, told?: (rest: number) => void): Promise<void> => {
  try { const r = await ask(url); let rest = Number(r.headers.get('content-length') ?? 0) || Infinity; told?.(rest); await r.body?.pipeTo(new WritableStream({ write(b: Uint8Array) { rest -= b.length; told?.(Math.max(1, rest)); } })); } finally { told?.(0); }
};
/** The same for many, in this order: the line is shared by all that is on its way, so there are never more than `most` at a time. */
export async function askInTurn(urls: readonly string[], most = 8, told?: (url: string, rest: number) => void): Promise<void> { let i = 0; const next = async (): Promise<void> => { while (i < urls.length) { const url = urls[i++]!; await askAhead(url, told && ((n) => told(url, n))).catch(() => {}); } }; await Promise.all(Array.from({ length: Math.min(most, urls.length) }, next)); }
