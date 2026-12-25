/** Screenshot any page of the dev server on the real GPU: bun tools/shot.ts "/?place=dundas&hour=21" --out x.png --frames 60 [--w 1600 --h 900] [--verbose] */
import { launch, relay, flags } from './lib/browser.ts';
const { pos, f } = flags();
const base = f.base ?? `http://localhost:${process.env.PORT ?? 3000}`;
const w = Number(f.w ?? 1600), h = Number(f.h ?? 900), frames = Number(f.frames ?? 60);
const { page, close } = await launch({ width: w, height: h, uncapped: f.uncapped === 'true' });
const errors = relay(page, f.verbose === 'true');
try {
  const at = pos[0] ?? '/', url = /[?&]ui=/.test(at) ? at : `${at}${at.includes('?') ? '&' : '?'}ui=0`; // no start screen unless asked for
  await page.goto(base + url, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction((n: number) => ((window as any).__frames ?? 0) >= n, { timeout: Number(f.timeout ?? 60000), polling: 100 }, frames).catch(() => console.log('timed out waiting for frames; got', 'see errors'));
  if (f.eval) console.log('eval:', JSON.stringify(await page.evaluate(f.eval)));
  if (f.out) { await page.screenshot({ path: f.out as `${string}.png`, captureBeyondViewport: false }); console.log('wrote', f.out); }
  const s = await page.evaluate(() => (window as any).__stats?.()); if (s) console.log(JSON.stringify(s));
} finally { await close(); }
if (errors.length) { console.log(`${errors.length} error/warning messages`); process.exitCode = 1; }
