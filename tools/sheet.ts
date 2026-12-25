/**
 * Contact sheet of several views on the real GPU, for visual review.
 *
 *   bun tools/sheet.ts out.png "x=300&z=-930&hour=9" "x=0&z=500&weather=storm" ... [--cols 2] [--cw 960] [--frames 110] [--w 1600 --h 900]
 *
 * Each argument is the query string of the app. Prints GPU and CPU time of every view.
 */
import sharp from 'sharp';
import { flags, launch, relay } from './lib/browser.ts';

const { pos, f } = flags(), [out, ...views] = pos;
if (!out || !views.length) { console.log('usage: bun tools/sheet.ts out.png "query" ["query" ...]'); process.exit(2); }
const base = f.base ?? `http://localhost:${process.env.PORT ?? 3000}`, w = Number(f.w ?? 1600), h = Number(f.h ?? 900);
const cols = Number(f.cols ?? 2), cw = Number(f.cw ?? 960), ch = Math.round((cw * h) / w), frames = Number(f.frames ?? 110);

let session = await launch({ width: w, height: h }), errors = relay(session.page); const tiles: Buffer[] = [], blank = () => sharp({ create: { width: cw, height: ch, channels: 3, background: '#602' } }).png().toBuffer();
for (const q of views) {
  for (let attempt = 0; ; attempt++) {
    const { page } = session; let died = ''; page.once('error', (e) => { died = String(e); }); // the tab itself crashed
    try {
      await page.goto(`${base}/?${q}${q.includes('ui=') ? '' : '&ui=0'}`, { waitUntil: 'domcontentloaded' });
      await page.waitForFunction((n: number) => ((window as any).__frames ?? 0) >= n, { timeout: Number(f.timeout ?? 45000), polling: 100 }, frames).catch((e) => { if (died || page.isClosed()) throw e; console.log('timed out:', q); });
      tiles.push(Buffer.from(await page.screenshot({ captureBeyondViewport: false })));
      const s = await page.evaluate(() => (window as any).__stats?.()).catch(() => null);
      console.log(q.slice(0, 84).padEnd(86), 'gpu', s?.gpu, 'cpu', s?.cpu, 'fps', s?.fps, 'draws', s?.draws, 'tris', s?.objects?.triangles); break;
    } catch (e) {
      console.log('lost the browser on:', q, '|', died || String((e as Error).message).slice(0, 160)); await session.close(); session = await launch({ width: w, height: h }); errors = errors.concat(relay(session.page));
      if (attempt) { tiles.push(await blank()); break; }
    }
  }
}
await Promise.all([session.close(), sharp({ create: { width: cw * cols, height: ch * Math.ceil(tiles.length / cols), channels: 3, background: '#000' } })
  .composite(await Promise.all(tiles.map(async (t, i) => ({ input: await sharp(t).resize(cw, ch).png().toBuffer(), left: (i % cols) * cw, top: Math.floor(i / cols) * ch }))))
  .png().toFile(out)]);
console.log('wrote', out, errors.length ? `with ${errors.length} errors, first: ${errors[0]!.slice(0, 600)}` : 'without errors');
process.exit(errors.length ? 1 : 0);
