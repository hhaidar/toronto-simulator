/**
 * What stands there instead of the city when a browser cannot draw it (src/ui/start.ts). Whoever has a browser that can never gets to see it, so this one pretends to be others: does each of them
 * read what is the matter with it and what helps, does everything fit, and does the address get onto the clipboard? Needs no graphics chip.
 *
 *   bun tools/instead.ts [--only linux,off] [--port 3000] [--out folder: pictures by day and by night, and on narrow windows and phones]     (exit code 1 if something is wrong)
 */
import { mkdirSync } from 'node:fs';
import type { Page } from 'puppeteer-core';
import { flags, launch } from './lib/browser.ts';

const { f } = flags(), base = f.base ?? `http://localhost:${f.port ?? process.env.PORT ?? 3000}`, only = f.only?.split(/[\s,]+/).filter(Boolean), out = f.out, wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const chrome = (on: string): string => `Mozilla/5.0 (${on}) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36`, ANDROID = 'Mozilla/5.0 (Linux; Android 16; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Mobile Safari/537.36', SWITCHES = ['chrome://flags/#force-enable-webgpu-interop', 'chrome://flags/#enable-vulkan'], MATTER = 'This simulation requires WebGPU.';
interface Case { agent: string; /** It knows WebGPU; it draws with the graphics chip. */ gpu: boolean; webgl: boolean; finger?: boolean; /** The browser gives a chip of this maker. */ chip?: string; says: RegExp; not?: RegExp }
const CASES: Record<string, Case> = {
  linux: { agent: chrome('X11; Linux x86_64'), gpu: true, webgl: true, says: /may need to turn it on.*new tab:chrome:\/\/flags\/#force-enable-webgpu-interop.*Enabled and press Relaunch.*except private ones.*Only on X11.*do the same.*On Wayland, it can leave your browser window empty\.chrome:\/\/flags\/#enable-vulkan.*Quit your browser completely.*graphics driver.*another browser.*More help(?! from)/, not: /Restart|Copy the link|unsafe/ },
  edge: { agent: `${chrome('X11; Linux x86_64')} Edg/159.0.0.0`, gpu: true, webgl: true, says: /Enabled and press Restart/, not: /Relaunch/ },
  off: { agent: chrome('X11; Linux x86_64'), gpu: true, webgl: false, says: /Graphics are off.*quit it completely.*Use graphics acceleration.*Copy the link.*Update your graphics driver or try another browser.*More help from/, not: /Vulkan|flags/ },
  apart: { agent: chrome('Windows NT 10.0; Win64; x64'), gpu: true, webgl: true, says: /may need to update your browser and your graphics driver, then restart.*Copy the link.*another browser.*More help/, not: /Linux|Vulkan|device/ },
  outdated: { agent: chrome('X11; Linux x86_64').replace('Chrome/159', 'Chrome/145'), gpu: true, webgl: true, says: /may need to update your browser and your graphics driver, then restart.*Copy the link.*another browser.*More help(?! from)/, not: /flags|Vulkan/ },
  mac: { agent: chrome('Macintosh; Intel Mac OS X 10_15_7'), gpu: true, webgl: true, says: /your browser and your system/, not: /Vulkan|driver/ },
  chromebook: { agent: chrome('X11; CrOS x86_64 14541.0.0'), gpu: true, webgl: true, says: /your browser and your system/, not: /Vulkan|driver|Linux/ },
  safari: { agent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.6 Safari/605.1.15', gpu: false, webgl: true, says: /the newest Chrome or Edge, or Safari on macOS 26 or newer\./, not: /Firefox|More help/ },
  crashed: { agent: ANDROID, gpu: true, webgl: false, finger: true, says: /your browser and your system.*another device/, not: /Graphics are off|settings|driver/ }, // (its graphics have failed, and it has no setting for them)
  powervr: { agent: ANDROID, gpu: true, webgl: true, finger: true, chip: 'img-tec', says: /your browser and your system.*another device/, not: /Reload|console/ }, // (the engine refuses this chip)
  android: { agent: ANDROID, gpu: true, webgl: true, finger: true, says: /your system.*another device/, not: /Vulkan|driver/ },
  tablet: { agent: chrome('X11; Linux x86_64'), gpu: true, webgl: true, finger: true, says: /your system.*another device/, not: /Vulkan/ }, // (Android on a large screen asks for the pages of a computer)
  firefox: { agent: 'Mozilla/5.0 (X11; Linux x86_64; rv:150.0) Gecko/20100101 Firefox/150.0', gpu: false, webgl: true, says: /use the newest Chrome\./, not: /More help|Vulkan/ },
  iphone: { agent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.6 Mobile/15E148 Safari/604.1', gpu: false, webgl: true, finger: true, says: /iOS 26.*Safari/, not: /Chrome/ },
};
const unknown = only?.filter((n) => !(n in CASES)); if (unknown?.length) { console.error(`There is no ${unknown.join(', ')} here, only ${Object.keys(CASES).join(', ')}`); process.exit(2); }
if (out) mkdirSync(out, { recursive: true });
const SIZES: [w: number, h: number][] = [[1512, 860], [2560, 1440], [1024, 700], [820, 1180], [480, 900], [1200, 420]], HAND: [w: number, h: number][] = [[390, 844], [844, 390], [320, 568], [820, 1180]];
let wrong = 0; const say = (ok: boolean, what: string, detail = ''): void => { if (!ok) wrong++; console.log(`${ok ? 'ok   ' : 'WRONG'} ${what}${detail && !ok ? `: ${detail}` : ''}`); };

const { browser, close } = await launch({ off: true }), here = browser.defaultBrowserContext(), origin = new URL(base).origin;
/** One browser that cannot: what it reads, and whether that fits. */
async function look(name: string, c: Case): Promise<void> {
  const page = await browser.newPage(), sizes = c.finger ? HAND : SIZES, size = ([w, h]: [number, number]) => page.setViewport({ width: w, height: h, deviceScaleFactor: 1, isMobile: !!c.finger, hasTouch: !!c.finger });
  await page.setUserAgent(c.agent); await size(sizes[0]!);
  await page.evaluateOnNewDocument((gpu, webgl, chip) => { // the graphics are off here, so WebGPU gets nothing anyway
    if (!gpu) delete (Navigator.prototype as { gpu?: GPU }).gpu; const ask = HTMLCanvasElement.prototype.getContext as (...a: unknown[]) => unknown;
    if (webgl) HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, ...a: unknown[]) { return /^webgl/.test(String(a[0])) ? { getExtension: () => null } : ask.apply(this, a); } as typeof HTMLCanvasElement.prototype.getContext;
    if (chip) GPU.prototype.requestAdapter = async () => ({ features: new Set(), limits: {}, info: { vendor: chip, architecture: '' }, requestDevice: async () => { throw new Error('refused'); } }) as unknown as GPUAdapter;
  }, c.gpu, c.webgl, c.chip ?? '');
  const lost: string[] = []; page.on('requestfailed', (r) => lost.push(`${r.failure()?.errorText} ${r.url()}`)); page.on('response', (r) => { if (r.status() >= 400) lost.push(`${r.status()} ${r.url()}`); });
  const t = performance.now(), came = await page.goto(`${base}/?place=dundas`, { waitUntil: 'domcontentloaded' }).then(() => page.waitForSelector('.th-none', { timeout: 30_000 })).then(() => true, () => false);
  if (!came) { // (a page that hangs does not answer either)
    const text = await Promise.race([page.evaluate(() => document.body.innerText.replace(/\s+/g, ' ').slice(0, 120)).catch(String), wait(3000).then(() => 'no answer')]); say(false, `${name}: the page appears`, `after ${((performance.now() - t) / 1000).toFixed(0)} s there is “${text}”; lost: ${lost.join(', ') || 'nothing'}`); return;
  }
  await page.evaluate(() => document.fonts.ready.then(() => 0)); await page.waitForFunction(() => document.querySelector<HTMLImageElement>('.th-still')?.complete, { timeout: 10_000, polling: 100 }).catch(() => say(false, `${name}: the picture of the city arrives`));
  const matter = await page.$eval('.th-none h2', (e) => e.textContent ?? ''), text = await page.$eval('.th-none-body', (e) => (e.textContent ?? '').replace(/\s+/g, ' '));
  say(matter === MATTER && c.says.test(text) && !c.not?.test(text), `${name}: reads what it may need to do`, text);

  for (const at of sizes) { // nothing runs out of the window or under the picture, and what is below can be scrolled to
    await size(at); await wait(120); const bad = await page.evaluate(() => {
      const n = document.querySelector('.th-none')!, still = document.querySelector('.th-still')?.getBoundingClientRect(), beside = !!still && still.height >= innerHeight && still.left > 0, right = beside ? still.left : innerWidth, l: string[] = []; if (n.scrollWidth > n.clientWidth) l.push(`${n.scrollWidth - n.clientWidth} px too wide`);
      for (const e of n.querySelectorAll('.th-none-body *')) { const b = e.getBoundingClientRect(); if (b.width && (b.right > right + 0.5 || b.left < -0.5)) l.push(`${e.tagName} ${e.className} from ${b.left.toFixed(0)} to ${b.right.toFixed(0)} of ${right.toFixed(0)}`); }
      n.scrollTo(0, 1e6); const last = document.querySelector('.th-none-credit')!.getBoundingClientRect(); if (last.bottom > innerHeight) l.push('the end cannot be reached'); n.scrollTo(0, 0); return l; });
    say(!bad.length, `${name}: everything fits on ${at.join(' x ')}`, bad.join('; ')); if (out) await page.screenshot({ path: `${out}/${name}-${at.join('x')}.png` as `${string}.png` });
  }

  await size(sizes[0]!); pages.set(name, page); if (!out) return; const night = (on: boolean) => page.evaluate((on) => { document.querySelector('.th')!.classList.toggle('is-night', on); }, on);
  const still = await page.addStyleTag({ content: '.th, .th * { transition: none !important; }' }); await night(true); await page.screenshot({ path: `${out}/${name}-night.png` as `${string}.png` }); await night(false); await still.evaluate((e) => (e as Element).remove()); // (a page in the background does not fade)
}
const pages = new Map<string, Page>();
/** Does each button take its address along, that of the page or of a switch? One after the other: they share one clipboard. */
async function take(name: string, page: Page): Promise<void> {
  const allow = (...what: string[]) => here.overridePermissions(origin, what as Parameters<typeof here.overridePermissions>[1]), all = ['clipboard-read', 'clipboard-write', 'clipboard-sanitized-write'], clip = () => page.evaluate(() => navigator.clipboard.readText());
  await page.bringToFront(); await allow(...all);
  if (name === 'linux') { // in a low window: over the picture the wheel moves the text, and the picture stays where it is
    await page.setViewport({ width: 1200, height: 420, deviceScaleFactor: 1 }); await page.mouse.move(1100, 200); await page.mouse.wheel({ deltaY: 200 }); await wait(400);
    const d = await page.evaluate(() => { const n = document.querySelector('.th-none')!, top = () => Math.round(document.querySelector('.th-still')!.getBoundingClientRect().top), moved = Math.round(n.scrollTop), then = top(); n.scrollTo(0, 1e6); const end = top(), long = n.scrollHeight - n.clientHeight; n.scrollTo(0, 0); return { long, moved, then, end }; });
    say(d.long > 0 && d.moved > 0 && !d.then && !d.end, `${name}: the wheel moves the text also over the picture, and the picture stays`, JSON.stringify(d)); await page.setViewport({ width: 1512, height: 860, deviceScaleFactor: 1 }); await wait(120);
  }
  const buttons = await page.$$('.th-none button'), wanted = name === 'linux' || name === 'edge' ? SWITCHES : [page.url()];
  say(buttons.length === wanted.length && (await buttons[0]!.evaluate((b) => document.activeElement === b)), `${name}: ${wanted.length} to copy, and the first is where the keyboard is`, String(buttons.length));
  for (const [i, b] of buttons.entries()) {
    const label = () => b.evaluate((e) => e.textContent ?? ''), before = await label(), what = wanted[i] === page.url() ? 'the page' : wanted[i]!; await b.focus(); await page.keyboard.press('Enter'); await wait(150);
    const got = await clip(), said = await label(); say(got === wanted[i] && said === 'Copied', `${name}: Enter takes ${what} along and says so`, `${got} / ${said}`); if (name !== 'linux' && name !== 'off' && name !== 'mac') continue;
    if (name !== 'linux') { // the address does not stand there yet: refused, the button makes way for it
      await page.evaluate(() => navigator.clipboard.writeText('')); await allow(); await b.click(); await wait(200); const marked = await page.evaluate(() => String(getSelection())), now = await page.$$eval('.th-none .th-carry button', (l) => l.map((e) => `${e.textContent}${e === document.activeElement ? ', focused' : ''}`).join()), keys = name === 'mac' ? '⌘ + C' : 'Ctrl + C';
      say(marked === wanted[i] && now === `${keys}, focused`, `${name}: where that is not allowed the address appears, marked, to be taken by hand`, `${marked} / ${now}`); await allow(...all); continue;
    }
    await wait(2500); say((await label()) === before, `${name}: a moment later the button is what it was`, await label()); await page.evaluate(() => navigator.clipboard.writeText('')); await allow(); await b.click(); await wait(150); const marked = await page.evaluate(() => String(getSelection())), now = await label();
    say(marked === wanted[i] && now === 'Ctrl + C', `${name}: where that is not allowed the address is marked, to be taken by hand`, `${marked} / ${now}`); await page.keyboard.press('KeyC', { commands: ['copy'] }); await allow(...all); const taken = await clip(); say(taken === wanted[i], `${name}: and Ctrl + C takes it`, taken);
  }
}

try {
  const list = Object.entries(CASES).filter(([name]) => !only || only.includes(name)); await Promise.all([0, 1, 2].map(async () => { for (let c = list.shift(); c; c = list.shift()) await look(...c); }));
  for (const [name, page] of pages) await take(name, page);
} finally { await close(); }
console.log(wrong ? `${wrong} wrong` : 'nothing wrong'); process.exit(wrong ? 1 : 0);
