/**
 * Textured preview for foliage and props: alpha-tested atlas, real photographic layers when present, sun + sky lighting
 * accumulated from many shadow-mapped light directions (so crowns self-shadow the way they will under ray tracing).
 *
 *   bun tools/leaves/preview.ts <scene.ts> --out /abs/x.png [--size 1600x1000] [--samples 96] [--night] [--season autumn]
 *       [--sun az,el] [--args '[…]'] [--only 0,2]
 *
 * The scene module exports `scene(...args): PreviewScene` (see preview-client.ts).
 */
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { flags, launch, relay } from '../lib/browser.ts';

const { pos, f } = flags();
if (!pos[0]) { console.error('usage: bun tools/leaves/preview.ts <scene.ts> --out x.png'); process.exit(2); }
const root = resolve(import.meta.dir, '../..');
const out = resolve(f.out ?? 'foliage.png');
const [W, H] = (f.size ?? '1600x1000').split('x').map(Number) as [number, number];
const tmp = mkdtempSync(join(tmpdir(), 'to-leaf-'));
await Bun.write(join(tmp, 'entry.ts'), `import * as mod from ${JSON.stringify(resolve(pos[0]))};\nimport { run } from ${JSON.stringify(join(import.meta.dir, 'preview-client.ts'))};\nrun(mod as any, ${JSON.stringify(f)});`);
const built = await Bun.build({ entrypoints: [join(tmp, 'entry.ts')], target: 'browser', sourcemap: 'inline', root });
if (!built.success) { console.error(built.logs.join('\n')); process.exit(1); }
const js = await built.outputs[0]!.text();
const server = Bun.serve({
  port: 0, hostname: '127.0.0.1',
  async fetch(req) {
    const p = decodeURIComponent(new URL(req.url).pathname);
    if (p === '/') return new Response('<!doctype html><meta charset=utf8><style>html,body{margin:0;background:#777;overflow:hidden}canvas{display:block}</style><canvas id=c></canvas><script type=module src=/entry.js></script>', { headers: { 'content-type': 'text/html' } });
    if (p === '/entry.js') return new Response(js, { headers: { 'content-type': 'text/javascript' } });
    const file = Bun.file(join(root, 'public', p));
    return (await file.exists()) ? new Response(file) : new Response('missing', { status: 404 });
  },
});
const b = await launch({ width: W, height: H });
let code = 0;
try {
  const errs = relay(b.page, f.verbose === 'true');
  await b.page.goto(`http://127.0.0.1:${server.port}/`);
  await b.page.waitForFunction('window.__done || window.__fail', { timeout: 200_000, polling: 100 });
  const fail = await b.page.evaluate('window.__fail');
  if (fail) { console.error('FAILED', fail); code = 1; }
  console.log(await b.page.evaluate('window.__info'));
  await b.page.screenshot({ path: out as `${string}.png` });
  console.log('wrote', out, errs.length ? `(${errs.length} console errors/warnings)` : '');
} catch (e) { console.error(e); code = 1; } finally {
  await b.close();
  server.stop(true);
  rmSync(tmp, { recursive: true, force: true });
}
process.exit(code);
