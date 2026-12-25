/**
 * Sky test bench on the real GPU.
 *   bun src/render/sky/dev/bench.ts <script.ts> [--out dir] [--key value …] [--debug]
 * The script exports `async function run(b: typeof import('./page.ts'), o: Record<string,string>, save: (name, base64) => void): Promise<string | void>` and runs in the page.
 * `src/render/sky/dev/shots.ts` has the standard contact sheets.
 */
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { flags, launch, relay } from '../../../../tools/lib/browser.ts';

const { pos, f } = flags();
const script = resolve(pos[0] ?? join(import.meta.dir, 'shots.ts')), out = resolve(f.out ?? '.');
mkdirSync(out, { recursive: true });
const root = resolve(import.meta.dir, '../../../..'), tmp = mkdtempSync(join(tmpdir(), 'to-sky-'));
await Bun.write(join(tmp, 'entry.ts'), `import * as b from ${JSON.stringify(join(import.meta.dir, 'page.ts'))};\nimport { run } from ${JSON.stringify(script)};
const w = window as any; w.__png = [];
(async () => { try { w.__info = await run(b as any, ${JSON.stringify(f)}, (name: string, data: string) => { w.__png.push([name, data]); }); } catch (e: any) { w.__fail = String(e?.stack ?? e); } w.__done = true; })();`);
const built = await Bun.build({ entrypoints: [join(tmp, 'entry.ts')], target: 'browser', loader: { '.wgsl': 'text' }, root, conditions: f.debug === 'true' ? ['development'] : [] });
if (!built.success) { console.error(built.logs.join('\n')); process.exit(1); }
const js = await built.outputs[0]!.text();
const server = Bun.serve({
  port: 0, hostname: '127.0.0.1',
  fetch(req) {
    const p = new URL(req.url).pathname;
    if (p === '/') return new Response('<!doctype html><meta charset=utf8><canvas id=c width=64 height=64></canvas><script type=module src=/e.js></script>', { headers: { 'content-type': 'text/html' } });
    if (p === '/e.js') return new Response(js, { headers: { 'content-type': 'text/javascript' } });
    return new Response(null, { status: 204 });
  },
});
const b = await launch({ width: 400, height: 300, uncapped: f.uncapped === 'true' });
let code = 0;
try {
  relay(b.page, true);
  await b.page.goto(`http://127.0.0.1:${server.port}/`);
  for (;;) {
    const [n, done] = await b.page.evaluate('[window.__png?.length ?? 0, !!window.__done]') as [number, boolean];
    for (let i = 0; i < n; i++) {
      const [name, data] = await b.page.evaluate('window.__png.shift()') as [string, string];
      const file = join(out, name); await Bun.write(file, Buffer.from(data, 'base64')); console.log('wrote', file);
    }
    if (done && !n) break;
    await Bun.sleep(100);
  }
  const fail = await b.page.evaluate('window.__fail'); if (fail) { console.error('FAILED', fail); code = 1; }
  const info = await b.page.evaluate('window.__info'); if (info) console.log(info);
} catch (e) { console.error(e); code = 1; } finally {
  await b.close(); server.stop(true); rmSync(tmp, { recursive: true, force: true });
}
process.exit(code);
