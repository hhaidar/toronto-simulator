/** For tools that run what a worker of the page runs: gives it an address that names its map, and the files in public/. Whatever asks for the map of the page (src/shared/sheets.ts) has to be imported after this. */
import { join } from 'node:path';

const ROOT = join(import.meta.dir, '../..');
export const PAGE = 'http://files/';
export async function asPage(hash: string): Promise<void> {
  const g = globalThis as unknown as Record<string, unknown>; g.location = { hash, search: '', href: PAGE }; g.postMessage ??= () => {};
  g.fetch = async (u: string | URL | Request): Promise<Response> => { const url = new URL(typeof u === 'string' ? u : u instanceof URL ? u.href : u.url), f = Bun.file(join(ROOT, 'public', decodeURIComponent(url.pathname))); return (await f.exists()) ? new Response(await f.arrayBuffer()) : new Response('there is no such file', { status: 404 }); };
  await import('./flat-canvas.ts'); (await import('../../src/shared/at.ts')).pageIs(PAGE);
}
