import { ask } from '../shared/ask.ts';

/** A file that tools/ready.ts has made, unpacked. */
export async function fetchReady(url: string): Promise<Uint8Array<ArrayBuffer>> { const r = await ask(url); if (!r.ok || !r.body) throw new Error(`${url}: HTTP ${r.status}`); return new Uint8Array(await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()); }
