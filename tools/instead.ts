/**
 * What stands there instead of the city when a browser cannot draw it (src/ui/start.ts). Whoever has a browser that can never gets to see it, so this one pretends to be others: does each of them
 * read what is the matter with it and what helps, does everything fit, and does the address get onto the clipboard? Needs no graphics chip.
 *
 *   bun tools/instead.ts [--only vulkan,off] [--port 3000] [--out folder: pictures by day and by night, and on narrow windows and phones]     (exit code 1 if something is wrong)
 */
import type { Page } from 'puppeteer-core';
import { flags, launch } from './lib/browser.ts';

const { f } = flags(), base = f.base ?? `http://localhost:${f.port ?? process.env.PORT ?? 3000}`, only = f.only?.split(','), out = f.out, wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const chrome = (on: string): string => `Mozilla/5.0 (${on}) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36`, VULKAN = 'chrome://flags/#enable-vulkan', APART = 'WebGPU couldn’t start.', OFF = 'The graphics of this browser are switched off.', OLD = 'This browser can’t draw the city yet.';
interface Case { agent: string; /** It knows WebGPU; it draws with the graphics chip. */ gpu: boolean; webgl: boolean; finger?: boolean; matter: string; says: RegExp; not?: RegExp }
const CASES: Record<string, Case> = {
  vulkan: { agent: chrome('X11; Linux x86_64'), gpu: true, webgl: true, matter: APART, says: /On Linux.*new tab.*Vulkan to Enabled and press Relaunch.*graphics driver.*list of other causes/, not: /switched off|Copy the link/ },
  off: { agent: chrome('X11; Linux x86_64'), gpu: true, webgl: false, matter: OFF, says: /quit the browser.*Use graphics acceleration.*Copy the link.*list of other causes/, not: /Vulkan/ },
  apart: { agent: chrome('Windows NT 10.0; Win64; x64'), gpu: true, webgl: true, matter: APART, says: /driver of the graphics card.*Copy the link.*list of other causes/, not: /Linux|Vulkan|switched off/ },
  mac: { agent: chrome('Macintosh; Intel Mac OS X 10_15_7'), gpu: true, webgl: true, matter: APART, says: /Update the browser and the system/, not: /Vulkan|driver/ },
  android: { agent: 'Mozilla/5.0 (Linux; Android 16; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Mobile Safari/537.36', gpu: true, webgl: true, finger: true, matter: APART, says: /chip of this device.*another device/, not: /Vulkan|graphics card/ },
  tablet: { agent: chrome('X11; Linux x86_64'), gpu: true, webgl: true, finger: true, matter: APART, says: /chip of this device/, not: /Vulkan/ }, // (Android on a large screen asks for the pages of a computer)
  firefox: { agent: 'Mozilla/5.0 (X11; Linux x86_64; rv:150.0) Gecko/20100101 Firefox/150.0', gpu: false, webgl: true, matter: OLD, says: /newest Chrome can.*will tell you there/, not: /causes|Vulkan/ },
  iphone: { agent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.6 Mobile/15E148 Safari/604.1', gpu: false, webgl: true, finger: true, matter: OLD, says: /iOS 26/, not: /Chrome/ },
};
const SIZES: [w: number, h: number][] = [[1512, 860], [2560, 1440], [1024, 700], [820, 1180], [480, 900], [1200, 420]], HAND: [w: number, h: number][] = [[390, 844], [844, 390], [320, 568], [820, 1180]];
let wrong = 0; const say = (ok: boolean, what: string, detail = ''): void => { if (!ok) wrong++; console.log(`${ok ? 'ok   ' : 'WRONG'} ${what}${detail && !ok ? `: ${detail}` : ''}`); };

const { browser, close } = await launch({ off: true }), here = browser.defaultBrowserContext(), origin = new URL(base).origin;
/** One browser that cannot: what it reads, and whether that fits. */
async function look(name: string, c: Case): Promise<void> {
  const page = await browser.newPage(), sizes = c.finger ? HAND : SIZES, size = ([w, h]: [number, number]) => page.setViewport({ width: w, height: h, deviceScaleFactor: 1, isMobile: !!c.finger, hasTouch: !!c.finger });
  await page.setUserAgent(c.agent); await size(sizes[0]!);
  await page.evaluateOnNewDocument((gpu, webgl) => { // the graphics are off here, so WebGPU gets nothing anyway
    if (!gpu) delete (Navigator.prototype as { gpu?: GPU }).gpu; const ask = HTMLCanvasElement.prototype.getContext as (...a: unknown[]) => unknown;
    if (webgl) HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, ...a: unknown[]) { return /^webgl/.test(String(a[0])) ? { getExtension: () => null } : ask.apply(this, a); } as typeof HTMLCanvasElement.prototype.getContext;
  }, c.gpu, c.webgl);
  await page.goto(`${base}/?place=dundas`, { waitUntil: 'domcontentloaded' }); await page.waitForSelector('.th-none', { timeout: 60_000 }); await page.evaluate(() => document.fonts.ready.then(() => 0));
  const matter = await page.$eval('.th-none h2', (e) => e.textContent ?? ''), text = await page.$eval('.th-none-body', (e) => (e.textContent ?? '').replace(/\s+/g, ' '));
  say(matter === c.matter && c.says.test(text) && !c.not?.test(text), `${name}: ${matter}`, text);

  for (const at of sizes) { // nothing runs out of the window or under the picture, and what is below can be scrolled to
    await size(at); await wait(120); const bad = await page.evaluate(() => {
      const n = document.querySelector('.th-none')!, still = document.querySelector('.th-still')?.getBoundingClientRect(), beside = !!still && still.height >= innerHeight && still.left > 0, right = beside ? still.left : innerWidth, l: string[] = []; if (n.scrollWidth > n.clientWidth) l.push(`${n.scrollWidth - n.clientWidth} px too wide`);
      for (const e of n.querySelectorAll('.th-none-body *')) { const b = e.getBoundingClientRect(); if (b.width && (b.right > right + 0.5 || b.left < -0.5)) l.push(`${e.tagName} ${e.className} from ${b.left.toFixed(0)} to ${b.right.toFixed(0)} of ${right.toFixed(0)}`); }
      n.scrollTo(0, 1e6); const last = document.querySelector('.th-none-credit')!.getBoundingClientRect(); if (last.bottom > innerHeight) l.push('the end cannot be reached'); n.scrollTo(0, 0); return l; });
    say(!bad.length, `${name}: everything fits on ${at.join(' x ')}`, bad.join('; ')); if (out) await page.screenshot({ path: `${out}/${name}-${at.join('x')}.png` as `${string}.png` });
  }

  await size(sizes[0]!); pages.set(name, page); if (!out) return; const night = (on: boolean) => page.evaluate((on) => { document.querySelector('.th')!.classList.toggle('is-night', on); }, on);
  await night(true); await wait(900); await page.screenshot({ path: `${out}/${name}-night.png` as `${string}.png` }); await night(false); // (the colours take their time)
}
const pages = new Map<string, Page>();
/** Is the address of the page, or of the switch, taken along? One after the other: they share one clipboard. */
async function take(name: string, page: Page): Promise<void> {
  const press = '.th-none button', wanted = name === 'vulkan' ? VULKAN : page.url(), label = () => page.$eval(press, (e) => e.textContent ?? ''); await page.bringToFront();
  await here.overridePermissions(origin, ['clipboard-read', 'clipboard-write', 'clipboard-sanitized-write']); const before = await label(); say(await page.evaluate((q) => document.activeElement === document.querySelector(q), press), `${name}: “${before}” is where the keyboard is`); await page.keyboard.press('Enter'); await wait(150);
  const got = await page.evaluate(() => navigator.clipboard.readText()), said = await label(); say(got === wanted && said === 'Copied', `${name}: Enter puts the address on the clipboard and says so`, `${got} / ${said}`);
  if (name === 'vulkan') { await wait(2500); say((await label()) === before, `${name}: a moment later the button is what it was`, await label()); await page.evaluate(() => navigator.clipboard.writeText('')); await here.overridePermissions(origin, []); await page.click(press); await wait(150); const marked = await page.evaluate(() => String(getSelection())), now = await label(); say(marked === VULKAN && now === 'Ctrl + C', `${name}: where that is not allowed the address is marked, to be taken by hand`, `${marked} / ${now}`);
    await page.keyboard.press('KeyC', { commands: ['copy'] }); await here.overridePermissions(origin, ['clipboard-read']); const taken = await page.evaluate(() => navigator.clipboard.readText()); say(taken === VULKAN, `${name}: and Ctrl + C takes it`, taken); }
}

try {
  const list = Object.entries(CASES).filter(([name]) => !only || only.includes(name)); await Promise.all([0, 1, 2].map(async () => { for (let c = list.shift(); c; c = list.shift()) await look(...c); }));
  for (const [name, page] of pages) await take(name, page);
} finally { await close(); }
console.log(wrong ? `${wrong} wrong` : 'nothing wrong'); process.exit(wrong ? 1 : 0);
