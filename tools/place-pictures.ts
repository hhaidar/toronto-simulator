/**
 * Pictures of the well-known places, taken in the city itself: what the card of the start screen shows until the city stands (src/ui/lens.ts), and the one beside the message
 * for browsers without WebGPU (src/ui/start.ts). A summer afternoon, 62 degrees from top to bottom, no interface.
 *
 *   bun server.ts                                        (in another window)
 *   bun tools/place-pictures.ts [--port 3000] [id …]     all of them, or only those named; "toronto" is the large one
 *
 * To be run again when a place or its view has changed. Writes public/assets/places/<id>.avif, about 60 kB each.
 */
import { mkdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';
import { PLACES } from '../src/app/places.ts';
import { launch, relay } from './lib/browser.ts';

const a = process.argv.slice(2), cut = a.indexOf('--port'), port = cut < 0 ? '3000' : a.splice(cut, 2)[1]!, OUT = join(import.meta.dir, '../public/assets/places'), W = 1440, H = 900, wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const todo = [...PLACES.map((p) => ({ id: p.id, go: p.id, w: 960, slow: !!p.deck })), { id: 'toronto', go: 'skyline', w: W, slow: false }].filter((p) => !a.length || a.includes(p.id)); mkdirSync(OUT, { recursive: true });
const { page, close } = await launch({ width: W, height: H }), errors = relay(page); let sum = 0;
try {
  await page.goto(`http://127.0.0.1:${port}/?ui=0&hour=17.4&season=1&weather=fair&clock=0&quality=ultra`, { waitUntil: 'domcontentloaded' }); await page.waitForFunction(() => (window as unknown as { __sim?: { state: { ready: boolean } } }).__sim?.state.ready, { timeout: 120_000 }); await wait(1500);
  for (const p of todo) {
    await page.evaluate((id: string) => (window as unknown as { __sim: { goTo(id: string): void } }).__sim.goTo(id), p.go); await wait(p.slow ? 4500 : 2300); // the light needs a moment to come to rest
    const file = join(OUT, `${p.id}.avif`); await sharp(Buffer.from(await page.screenshot({ type: 'png' }))).resize(p.w).avif({ quality: p.w > 1000 ? 52 : 50, effort: 6 }).toFile(file); sum += statSync(file).size; console.log(p.id, `${(statSync(file).size / 1000).toFixed(0)} kB`);
  }
  console.log(`${todo.length} pictures, ${(sum / 1e6).toFixed(1)} MB, ${errors.length} messages`);
} finally { await close(); }
