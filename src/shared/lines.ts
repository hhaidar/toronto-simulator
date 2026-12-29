/**
 * Large JSON files of the map. To read eleven megabytes in one go holds the page up for a tenth of a second, and they are most of what a slow line has to bring before anything can be built.
 * So tools/build.ts puts a small copy beside every one of them (see columns.ts), which is opened in stretches. While developing there is only the JSON.
 */
import { ask } from './ask.ts';
import { at, packedOf } from './at.ts';
import { atOnce, inTurns } from './breathe.ts';
import { openColumns } from './columns.ts';
import { joiner } from './joined.ts';
import { SHEET } from './sheets.ts';

/** A file of the map: on the page in stretches, in a worker in one go. One of a map that is put together from others comes from all of them, unless a `folder` is named. */
export async function fetchLines<T>(path: string, folder?: string): Promise<T> {
  const join = folder === undefined ? joiner(path) : null; if (!join) return one<T>(path, folder); const [a, b] = await Promise.all(SHEET.parts!.map((p) => one<unknown>(path, p.folder))); return join(a, b) as T;
}
async function one<T>(path: string, folder?: string): Promise<T> {
  const small = packedOf(path, folder); if (small) return fetchPacked<T>(small); const r = await ask(at(path, folder)); if (!r.ok) throw new Error(`${path}: HTTP ${r.status}`); return (await r.json()) as T;
}
/** One that the build has packed, by its address. */
export async function fetchPacked<T>(url: string): Promise<T> {
  const r = await ask(url); if (!r.ok || !r.body) throw new Error(`${url}: HTTP ${r.status}`);
  const work = openColumns<T>(new Uint8Array(await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer())); return typeof document === 'undefined' ? atOnce(work) : inTurns(work);
}
