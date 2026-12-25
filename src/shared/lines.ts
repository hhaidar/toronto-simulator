/**
 * Large JSON files of the map. To read eleven megabytes in one go holds the page up for a tenth of a second, and they are most of what a slow line has to bring before anything can be built.
 * So tools/build.ts puts a small copy beside every one of them (see columns.ts), which is opened in stretches. While developing there is only the JSON.
 */
import { ask } from './ask.ts';
import { at, packedOf } from './at.ts';
import { atOnce, inTurns } from './breathe.ts';
import { openColumns } from './columns.ts';

/** A file of the map: on the page in stretches, in a worker in one go. */
export async function fetchLines<T>(path: string): Promise<T> {
  const small = packedOf(path), r = await ask(small ?? at(path)); if (!r.ok || !r.body) throw new Error(`${path}: HTTP ${r.status}`); if (!small) return (await r.json()) as T;
  const work = openColumns<T>(new Uint8Array(await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer())); return typeof document === 'undefined' ? atOnce(work) : inTurns(work);
}
