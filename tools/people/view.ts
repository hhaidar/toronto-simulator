/**
 * Headless proof renders of the shipped people assets.
 *
 *   bun tools/people/view.ts <sheet> --out /abs/x.png [--dir public/assets/people] [--opts '{"…":…}']
 *
 * Sheets are functions in tools/people/sheets.ts; each returns a list of tiles (camera + actors) given the loaded assets.
 */
import { join, resolve } from 'node:path';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import sharp from 'sharp';
import { flags, launch, relay } from '../lib/browser.ts';

const root = resolve(import.meta.dir, '../..');

export async function render(sheet: string, out: string, dir: string, opts: Record<string, unknown> = {}): Promise<unknown> {
  const tmp = mkdtempSync(join(tmpdir(), 'people-view-'));
  await Bun.write(join(tmp, 'entry.ts'), `import { run } from ${JSON.stringify(join(root, 'tools/people/sheets.ts'))};\nrun(${JSON.stringify(sheet)}, ${JSON.stringify(opts)});`);
  const built = await Bun.build({ entrypoints: [join(tmp, 'entry.ts')], target: 'browser', root });
  if (!built.success) throw new Error(built.logs.join('\n'));
  const js = await built.outputs[0]!.text();
  const server = Bun.serve({
    port: 0, hostname: '127.0.0.1',
    async fetch(req) {
      const p = decodeURIComponent(new URL(req.url).pathname);
      if (p === '/') return new Response('<!doctype html><meta charset=utf8><style>html,body{margin:0;background:#777;overflow:hidden}canvas{display:block}#l{position:absolute;left:0;top:0;font:13px/1 Helvetica,Arial,sans-serif;color:#fff;text-shadow:0 0 3px #000,0 0 2px #000}#l div{position:absolute;white-space:pre}</style><canvas id=c></canvas><div id=l></div><script type=module src=/entry.js></script>', { headers: { 'content-type': 'text/html' } });
      if (p === '/entry.js') return new Response(js, { headers: { 'content-type': 'text/javascript' } });
      if (p === '/favicon.ico') return new Response(null, { status: 204 });
      if (p.startsWith('/people/')) { const f = Bun.file(join(dir, p.slice(8))); if (await f.exists()) return new Response(f); }
      return new Response('missing', { status: 404 });
    },
  });
  const b = await launch({ width: 1600, height: 1000 });
  try {
    relay(b.page, process.env.VERBOSE === '1');
    await b.page.goto(`http://127.0.0.1:${server.port}/`);
    await b.page.waitForFunction('window.__size || window.__fail', { timeout: 180_000, polling: 100 });
    const fail = await b.page.evaluate('window.__fail');
    if (fail) throw new Error(String(fail));
    const size = (await b.page.evaluate('window.__size')) as [number, number];
    await b.page.setViewport({ width: size[0], height: size[1], deviceScaleFactor: 1 });
    await b.page.evaluate('window.__draw()');
    const png = await b.page.screenshot({ clip: { x: 0, y: 0, width: size[0], height: size[1] } });
    if (out.endsWith('.png')) await Bun.write(out, png); else await sharp(png).jpeg({ quality: 90 }).toFile(out);
    return await b.page.evaluate('window.__info');
  } finally {
    await b.close(); server.stop(true); rmSync(tmp, { recursive: true, force: true });
  }
}

if (import.meta.main) {
  const { pos, f } = flags();
  if (!pos[0]) { console.error('usage: bun tools/people/view.ts <sheet> --out x.png [--dir …] [--opts json]'); process.exit(2); }
  const info = await render(pos[0], resolve(f.out ?? 'people.png'), resolve(f.dir ?? join(root, 'public/assets/people')), f.opts ? JSON.parse(f.opts) : {});
  console.log(typeof info === 'string' ? info : JSON.stringify(info), '→', f.out);
  process.exit(0);
}
