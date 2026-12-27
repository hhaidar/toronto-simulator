/**
 * From the Gardiner Expressway downtown up the Don Valley Parkway and back again, in a car, as a visitor does it: holds the key down and drives over the edge of the map without a stop (app/onward.ts).
 * With --key as on a phone, where there is only one city at a time: until the way on is offered, then a key and a new page.
 *
 *   bun tools/valley/cross.ts [--key 1] [--base http://localhost:3000] [--out folder for pictures]        needs a running server; exits with 1 if it does not work
 */
import { flags, launch, relay } from '../lib/browser.ts';

const { f } = flags(), base = f.base ?? `http://localhost:${process.env.PORT ?? 3000}`, out = f.out, key = !!f.key;
/** Where each trip begins: on the expressway, some way before the gate. */
const TRIPS = [
  { name: 'to the valley', url: '/?ui=0&clock=0&hour=14', spot: { x: 900, z: 390, yaw: -1.574, level: 9 }, on: /Don Valley Parkway/, next: 'valley' },
  { name: 'to downtown', url: '/?ui=0&clock=0&hour=14&sheet=valley', spot: { x: -2700, z: 4678.4, yaw: 1.69, level: 6.5 }, on: /downtown/, next: null },
];
const { page, close } = await launch({ width: 1280, height: 720, dpr: 1, patient: true }), errors = relay(page, false); let bad = 0;
const ready = (): Promise<unknown> => page.waitForFunction(() => ((window as any).__frames ?? 0) > 200 && !!(window as any).__sim?.drive, { timeout: 90000, polling: 200 });
const now = (): Promise<{ x: number; z: number; y: number; on: boolean; kmh: number; prompt: string; street: string }> => page.evaluate(() => { const S = (window as any).__sim, o = S.drive.own; return { x: S.player.x, z: S.player.z, y: o?.y ?? S.player.feet, on: !!S.drive.on, kmh: S.drive.dash?.kmh ?? 0, prompt: S.state.prompt, street: S.state.street }; });
const say = (q: Awaited<ReturnType<typeof now>>): string => `${q.x.toFixed(0)}, ${q.z.toFixed(0)}, ${q.y.toFixed(1)} m high, ${q.on ? `at the wheel, ${q.kmh.toFixed(0)} km/h` : 'on foot'}, ${q.street || 'no street'}${q.prompt ? `, "${q.prompt}"` : ''}`;
try {
  for (const t of TRIPS) {
    // the note is left where no city starts (nothing lies at this address): a page of the city that is just starting would take it away again
    await page.goto(`${base}/robots.txt`, { waitUntil: 'load' });
    await page.evaluate(([spot, url, key]: [object, string, boolean]) => { if (key) sessionStorage.setItem('to.twin', 'never'); sessionStorage.setItem('to.again', JSON.stringify({ at: [], left: true, url, visit: { spot: { id: '', name: '', blurb: '', pitch: 0, ...spot, car: { type: 0, tint: 0.4, name: 'Sedan', seat: false } }, mode: 'walk', hour: 14, day: 1, season: 1, weather: 'clear', auto: false, clock: 0, over: true } })); }, [t.spot, base + t.url, key] as [object, string, boolean]);
    await page.goto(base + t.url, { waitUntil: 'domcontentloaded' }); await ready(); const start = await now(); console.log(`${t.name}: starts at ${say(start)}`);
    if (!key) {
      const there0 = (): Promise<boolean> => page.evaluate((next: string | null) => new URLSearchParams(location.search).get('sheet') === next, t.next);
      await page.keyboard.down('KeyW'); await Bun.sleep(700); await page.keyboard.up('KeyW'); const b0 = Date.now(); await page.waitForFunction(() => !!(window as any).__sim?.onward.city, { timeout: 60000, polling: 100 }).catch(() => {}); console.log(`  the next city stands after ${((Date.now() - b0) / 1000).toFixed(1)} s`);
      await page.keyboard.down('KeyW'); const t1 = Date.now(); let last = await now(); while (Date.now() - t1 < 40000 && !(await there0())) { last = await now(); await Bun.sleep(15); } const over = await there0(), first = await now(); console.log(`  before: ${say(last)}\n  after:  ${say(first)}`); if (out) await page.screenshot({ path: `${out}/cross-${t.next ?? 'downtown'}.png` });
      await Bun.sleep(3000); const far = await now(); await page.keyboard.up('KeyW'); if (out) await page.screenshot({ path: `${out}/cross-${t.next ?? 'downtown'}-on.png` }); await Bun.sleep(1500); const left = await page.evaluate(() => document.querySelectorAll('iframe, #view').length);
      const went = Math.hypot(far.x - first.x, far.z - first.z), good = over && last.on && first.on && Math.abs(first.kmh - last.kmh) < 12 && far.on && far.y > -2 && went > 40 && left === 1; if (!good) bad++; console.log(`  three seconds later: ${say(far)}; ${went.toFixed(0)} m on, ${left} city left: ${good ? 'works' : 'DOES NOT WORK'}`); continue;
    }
    await page.keyboard.down('KeyW'); let q = start; const t0 = Date.now(); while (Date.now() - t0 < 40000) { await Bun.sleep(250); q = await now(); if (t.on.test(q.prompt)) break; } console.log(`  after ${((Date.now() - t0) / 1000).toFixed(0)} s: ${say(q)}`); await page.keyboard.up('KeyW');
    if (!start.on || !t.on.test(q.prompt)) { bad++; if (out) await page.screenshot({ path: `${out}/cross-${t.next ?? 'downtown'}-stuck.png` }); console.log('  the way on was not offered'); continue; }
    await page.keyboard.press('KeyE'); await page.waitForFunction((next: string | null) => new URLSearchParams(location.search).get('sheet') === next || (!next && !/sheet=valley/.test(location.search)), { timeout: 20000 }, t.next); await page.waitForFunction(() => ((window as any).__frames ?? 0) < 100, { timeout: 5000 }).catch(() => {}); await ready();
    const there = await now(); console.log(`  over there: ${say(there)}`); if (out) await page.screenshot({ path: `${out}/cross-${t.next ?? 'downtown'}.png` });
    await page.keyboard.down('KeyW'); await Bun.sleep(9000); const far = await now(); await page.keyboard.up('KeyW'); if (out) await page.screenshot({ path: `${out}/cross-${t.next ?? 'downtown'}-on.png` });
    const went = Math.hypot(far.x - there.x, far.z - there.z), good = there.on && there.y > 3 && far.on && far.y > -2 && went > 60; if (!good) bad++; console.log(`  nine seconds later: ${say(far)}; ${went.toFixed(0)} m on: ${good ? 'works' : 'DOES NOT WORK'}`);
  }
} finally { await close(); }
if (errors.length) console.log(`${errors.length} messages in the console, first: ${String(errors[0]).slice(0, 200)}`); process.exit(bad ? 1 : 0);
