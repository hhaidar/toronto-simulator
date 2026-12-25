/**
 * Render any procedural model to a PNG contact sheet, headless, on the real GPU.
 *
 *   bun tools/preview.ts src/models/vehicles/sedan.ts buildSedan --out /abs/out.png
 *     --args '[1,"x"]'      JSON arguments passed if the export is a function
 *     --views '35,18;0,4;90,4;180,8'   yaw,pitch[,zoom] per tile. yaw 0 = looking at the model's FRONT (-Z side), 90 = its right side
 *     --target x,y,z        orbit centre (default: bounds centre)
 *     --dist 12             orbit distance in metres (default: fit)
 *     --size 1600x1000 --fov 30 --night --tint 0.7,0.05,0.05 --wire --noground
 *
 * The export may be a Geo, {geo}, {lods:[Geo]}, an array of those (laid out in a row), or a function/promise returning one.
 */
import { join, resolve } from 'node:path';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { flags, launch, relay } from './lib/browser.ts';

const { pos, f } = flags();
if (!pos[0]) { console.error('usage: bun tools/preview.ts <module.ts> [export] [--out x.png] …'); process.exit(2); }
const root = resolve(import.meta.dir, '..');
const mod = resolve(pos[0]);
const out = resolve(f.out ?? 'preview.png');
const [W, H] = (f.size ?? '1600x1000').split('x').map(Number) as [number, number];
const tmp = mkdtempSync(join(tmpdir(), 'to-prev-'));
await Bun.write(join(tmp, 'entry.ts'), `import * as mod from ${JSON.stringify(mod)};\nimport { run } from ${JSON.stringify(join(root, 'tools/preview-client.ts'))};\nrun(mod as any, ${JSON.stringify({ export: pos[1], ...f })});`);
const built = await Bun.build({ entrypoints: [join(tmp, 'entry.ts')], target: 'browser', loader: { '.wgsl': 'text' }, sourcemap: 'inline', root });
if (!built.success) { console.error(built.logs.join('\n')); process.exit(1); }
const js = await built.outputs[0]!.text();
const server = Bun.serve({
  port: 0, hostname: '127.0.0.1',
  async fetch(req) {
    const p = decodeURIComponent(new URL(req.url).pathname);
    if (p === '/') return new Response('<!doctype html><meta charset=utf8><style>html,body{margin:0;background:#777;overflow:hidden}canvas{width:100vw;height:100vh;display:block}</style><canvas id=c></canvas><script type=module src=/entry.js></script>', { headers: { 'content-type': 'text/html' } });
    if (p === '/entry.js') return new Response(js, { headers: { 'content-type': 'text/javascript' } });
    if (p === '/favicon.ico') return new Response(null, { status: 204 });
    const file = Bun.file(join(root, 'public', p));
    return (await file.exists()) ? new Response(file) : new Response('missing', { status: 404 });
  },
});
const b = await launch({ width: W, height: H });
let code = 0;
try {
  const errs = relay(b.page, f.verbose === 'true');
  await b.page.goto(`http://127.0.0.1:${server.port}/`);
  await b.page.waitForFunction('window.__done || window.__fail', { timeout: 90_000, polling: 100 });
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
