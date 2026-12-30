/** Shared headless-Chrome launcher (real GPU, WebGPU enabled). Each call gets its own throwaway profile. With SOFT=1 before a command everything is worked out on the processor, the graphics chip rests: right, but a picture takes minutes. */
import puppeteer, { type Browser, type Page } from 'puppeteer-core';
import { existsSync, mkdtempSync, readdirSync, readlinkSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const CANDIDATES = [
  process.env.CHROME_PATH,
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
].filter((p): p is string => !!p);

/** Chrome links SingletonLock to "<computer>-<process>" while it runs. The link outlives a Chrome that was stopped by force and is gone after a polite end. */
function abandoned(dir: string): boolean {
  let pid = 0;
  try { pid = Number(/-(\d+)$/.exec(readlinkSync(join(dir, 'SingletonLock')))?.[1] ?? 0); } catch { /* no link */ }
  if (!pid) return Date.now() - statSync(dir).mtimeMs > 3_600_000; // perhaps a Chrome that is only just starting
  try { process.kill(pid, 0); return false; } catch (e) { return (e as NodeJS.ErrnoException).code === 'ESRCH'; }
}

/** Runs that are stopped from outside never reach close() and leave their profile behind, up to 400 MB each: 48 GB had piled up within three days. */
function sweep(): void {
  for (const name of readdirSync(tmpdir())) {
    if (!/^to-sim-[A-Za-z0-9]{6}$/.test(name)) continue;
    const dir = join(tmpdir(), name);
    try { if (abandoned(dir)) rmSync(dir, { recursive: true, force: true, maxRetries: 3 }); } catch { /* another run was faster, or a file is still held: the next run gets it */ }
  }
}

export async function launch(opts: { width?: number; height?: number; uncapped?: boolean; dpr?: number; /** Never give up on an answer, for long tests on a computer that may fall asleep. */ patient?: boolean; /** Pass on what Chrome itself says, such as why a page crashed. */ loud?: boolean; /** On the processor, without the graphics chip. */ soft?: boolean; /** A browser whose graphics are switched off: neither WebGPU nor WebGL gets a chip. */ off?: boolean } = {}): Promise<{ browser: Browser; page: Page; close: () => Promise<void> }> {
  const exe = CANDIDATES.find((p) => existsSync(p));
  if (!exe) throw new Error('Chrome not found. Set CHROME_PATH.');
  sweep();
  const dir = mkdtempSync(join(tmpdir(), 'to-sim-'));
  const { width = 1600, height = 900, uncapped = false, dpr = 1, patient = false, loud = false, soft = !!process.env.SOFT, off = false } = opts;
  const browser = await puppeteer.launch({
    executablePath: exe,
    headless: true,
    dumpio: loud,
    userDataDir: dir,
    protocolTimeout: patient || soft ? 0 : 240_000,
    args: [
      ...(off ? ['--disable-gpu'] : ['--enable-unsafe-webgpu', '--enable-webgpu-developer-features', '--ignore-gpu-blocklist']), ...(off ? [] : soft ? ['--use-webgpu-adapter=swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-gpu-watchdog'] : ['--use-angle=metal']),
      '--no-first-run', '--no-default-browser-check', '--hide-scrollbars', '--mute-audio',
      ...(loud ? ['--enable-logging=stderr', '--log-level=0'] : []),
      '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows',
      `--window-size=${width},${height}`,
      ...(uncapped ? ['--disable-frame-rate-limit', '--disable-gpu-vsync'] : []),
    ],
    defaultViewport: { width, height, deviceScaleFactor: dpr },
  });
  const page = await browser.newPage();
  return {
    browser, page,
    close: async () => {
      // a page with a wedged GPU queue can ignore the polite request, so give up on it after a moment
      const proc = browser.process(), done = await Promise.race([browser.close().then(() => true, () => true), new Promise<boolean>((r) => setTimeout(() => r(false), 4000))]);
      if (!done) proc?.kill('SIGKILL');
      rmSync(dir, { recursive: true, force: true, maxRetries: 3 });
    },
  };
}

/** Echo page errors / console to the terminal, collapsing repeats. Returns the list of errors seen. */
export function relay(page: Page, verbose = false): string[] {
  const errors: string[] = [], seen = new Map<string, number>();
  const say = (tag: string, text: string, isErr: boolean) => {
    const k = text.slice(0, 300), n = (seen.get(k) ?? 0) + 1;
    seen.set(k, n);
    if (isErr) errors.push(text);
    if (n <= 2 && (isErr || verbose)) console.log(`[${tag}] ${text.slice(0, 1800)}`);
  };
  page.on('console', (m) => { const t = m.type(); say(t, m.text(), t === 'error' || (t as string) === 'warning' || t === 'warn'); });
  page.on('pageerror', (e) => say('pageerror', String((e as Error)?.stack ?? e), true));
  // the film of the loading screen is let go in the middle of its way as soon as the walk begins
  page.on('response', (r) => { if (r.status() >= 400) console.log(`[missing] ${r.status()} ${r.url()}`); }); // the console names no address
  page.on('requestfailed', (r) => { if (!(/\/loading\/.*\.mp4$/.test(r.url()) && r.failure()?.errorText === 'net::ERR_ABORTED')) say('requestfailed', `${r.url()} ${r.failure()?.errorText}`, true); });
  return errors;
}

export function flags(argv = process.argv.slice(2)): { pos: string[]; f: Record<string, string> } {
  const pos: string[] = [], f: Record<string, string> = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]!;
    if (a.startsWith('--')) {
      const [k, v] = a.slice(2).split(/=(.*)/s) as [string, string | undefined];
      const next = argv[i + 1];
      f[k] = v ?? (next !== undefined && !next.startsWith('--') ? (i++, next) : 'true');
    } else pos.push(a);
  }
  return { pos, f };
}
