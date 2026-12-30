/**
 * The trailer: takes its shots (trailer/shots.ts) in the city itself and cuts them to the music. Every picture is a step of exactly 1/60 second, however long it takes to draw, so the film runs smoothly on any machine.
 *
 *   bun tools/build.ts && PORT=4000 bun server.ts --prod                       (in another window)
 *   bun tools/trailer.ts list                                                  the shots: bars, seconds, map, weather, and which of them are there already
 *   bun tools/trailer.ts look [shot …] [--port 4000] [--out folder]            goes through a shot as when it is taken, but keeps only its first, middle and last picture, half as large
 *   bun tools/trailer.ts shoot [shot … | all] [--port] [--out] [--again]       takes a shot, by itself the next one that is missing; `all`: one after the other, with a pause (--pause 8) in between
 *   bun tools/trailer.ts cut --music track.wav --to film.mp4 [--out]           joins them on the beat, with titles, sounds and music (--rough: although shots are missing; --quiet: music only; --plain: colours as they came)
 *
 * Every shot has a browser of its own and nothing else runs beside it. On a Mac it reads before and after how often the graphics chip was reset, and stops everything as soon as that rises (exit code 3).
 * --dpr 1.5 draws larger and scales down, which is finer and much more work for the chip; --scale 0.75 or --quality balanced is less work for it than usual. Needs ffmpeg.
 */
import { existsSync, mkdirSync, renameSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Page } from 'puppeteer-core';
import sharp from 'sharp';
import { flags, launch, relay } from './lib/browser.ts';
import { BEAT, FPS, place, seconds } from './trailer/beats.ts';
import type { Eye } from './trailer/moves.ts';
import { swell } from './trailer/moves.ts';
import { type Film, install, type Order, type Report, type Strip } from './trailer/page.ts';
import { clashed, type Deed, type Plan, type Shot, SHOTS } from './trailer/shots.ts';
import { measure, still, TAGS } from './trailer/video.ts';

const what = process.argv[2] ?? '', { pos, f } = flags(process.argv.slice(3)); for (const k of ['again', 'rough', 'plain', 'quiet']) if (f[k] !== undefined && f[k] !== 'true') { pos.push(f[k]!); f[k] = 'true'; } // (a word after a switch is a shot)
const OUT = f.out ?? join(tmpdir(), 'trailer'), BASE = f.base ?? `http://127.0.0.1:${f.port ?? 4000}`, W = 1920, H = 1080, FFMPEG = f.ffmpeg ?? 'ffmpeg', DPR = Number(f.dpr ?? 1), wait = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));
/** Pictures more at both ends of a shot whose great moment nobody can reckon to the picture; `cut` puts it on its beat. */ const SPARE = 12, loose = (s: Shot): boolean => s.id === 'impact' || s.act === 'streetcar';
const pictures = (s: Shot): number => Math.round(s.beats * BEAT), film = (id: string): string => join(OUT, `${id}.mp4`), missing = (): Shot[] => SHOTS.filter((s) => !existsSync(film(s.id)));
class ChipReset extends Error {}

/** How often the graphics chip of this Mac was reset since it was started; 0 where nobody can say. */
function resets(): number { try { return [...Bun.spawnSync(['ioreg', '-r', '-d1', '-c', 'IOAccelerator']).stdout.toString().matchAll(/"recoveryCount"=(\d+)/g)].reduce((a, m) => a + Number(m[1]), 0); } catch { return 0; } }
/** Gives up on something that never answers. */
const within = <T>(ms: number, p: Promise<T>, say: string): Promise<T> => { let t: ReturnType<typeof setTimeout>; return Promise.race([p, new Promise<never>((_, no) => { t = setTimeout(() => no(new Error(say)), ms); })]).finally(() => clearTimeout(t)); };

/** Where a shot begins, as an address. Backstage is a part of the interface, so that one goes in through the start screen, on foot. */
function address(s: Shot, e: Eye): string {
  const n = (v: number): string => String(+v.toFixed(3)), { sky } = s, q = new URLSearchParams({ ...(s.act === 'stage' ? {} : { ui: '0' }), sheet: s.sheet, x: n(e.x), z: n(e.z), yaw: n(e.yaw), pitch: n(e.pitch), ...(s.act === 'stage' ? {} : { y: n(e.y) }), season: sky.season, weather: sky.weather, hour: n(sky.hour), clock: '0', quality: f.quality ?? 'ultra', scale: f.scale ?? '1', gridlock: s.act === 'jam' ? '1' : '0', works: '0' });
  if (sky.mood) q.set('mood', sky.mood); if (sky.day) q.set('day', String(sky.day)); return `/?${q}`;
}

/** Everything about a shot that can be reckoned without the page: ways, steps, blows, and the height of the land under whoever flies. */
async function prepare(s: Shot): Promise<{ plan: Plan; eyeAt: (n: number) => Eye; /** Circles in front of a camera that goes along a sidewalk: whoever walks there would fill the picture. */ ahead: [number, number, number][] }> {
  process.env.SHEET = s.sheet; const { layLand } = await import('./lib/land.ts'), { riseAt } = await import('../src/shared/rise.ts'); await layLand(); const N = pictures(s);
  const plan: Plan = { way: s.lane ? await (await import('./trailer/road.ts')).wayOf(s.lane) : () => { throw new Error(`${s.id} has no lane`); }, clash: s.clash ? await (await import('./trailer/crash.ts')).clash(s.clash) : { hit: 0, blows: [], at: () => { throw new Error(`${s.id} has no crash`); } }, thing: { x: -147, y: 133.5, z: 530.9, to: [-147, 536.8] } };
  const eyeAt = (n: number): Eye => { const e = s.eye(n / FPS, n / (N - 1), plan); return s.aloft ? { ...e, y: e.y - riseAt(e.x, e.z) } : e; }, ahead: [number, number, number][] = []; if (!s.lane && !s.clash && s.act !== 'stage' && s.id !== 'fall') for (let n = 0; n < N; n++) { const e = eyeAt(n), x = e.x - 1.5 * Math.sin(e.yaw), z = e.z - 1.5 * Math.cos(e.yaw), l = ahead.at(-1); if (e.y < 3 && (!l || Math.hypot(l[0] - x, l[1] - z) > 2)) ahead.push([x, z, 1.5]); }
  return { plan, eyeAt, ahead };
}

async function take(s: Shot, only3: boolean): Promise<void> {
  const N = pictures(s), spare = !only3 && loose(s) ? SPARE : 0, stride = only3 ? 2 : 1, clock = s.clock ?? ((t: number) => t), T = (n: number): number => clock(n / FPS), /** Even, because `look` takes two steps at once. */ K = 2 * Math.round(((s.still ?? 0.6) * FPS) / 2), { plan, eyeAt, ahead } = await prepare(s), url = address(s, eyeAt(0)), before = resets();
  console.log(`${s.id}: ${s.what}\n  bar ${place(s.at)}, ${N} pictures, ${url}`); mkdirSync(join(OUT, 'look'), { recursive: true });
  const { page, close, browser } = await launch({ width: W, height: H, dpr: DPR }), heard = relay(page), stop = (): void => { browser.process()?.kill('SIGKILL'); process.exit(130); }; process.once('SIGINT', stop); process.once('SIGTERM', stop);
  const loading = new Map<string, number>(), /** What is on its way; whatever has not come within 15 seconds never will. */ due = (): string[] => [...loading].filter(([, t]) => Date.now() - t < 15_000).map(([u]) => u); page.on('request', (r) => { if (!/\.mp4($|\?)|^(data|blob):/.test(r.url())) loading.set(r.url(), Date.now()); }); for (const e of ['requestfinished', 'requestfailed'] as const) page.on(e, (r) => loading.delete(r.url()));
  try {
    const t0 = Date.now(), took = (): string => `${((Date.now() - t0) / 1000).toFixed(0)} s`; await page.goto(BASE + url, { waitUntil: 'domcontentloaded', timeout: 60_000 });
    /* eslint-disable-next-line @typescript-eslint/no-explicit-any */ await page.waitForFunction(() => (window as any).__sim?.state.ready, { timeout: 180_000, polling: 200 }).catch(async (e) => { throw new Error(`the city did not get ready: ${await page.evaluate(() => document.body.innerText.slice(0, 300)).catch(() => e)}`); }); await wait(700);
    if (s.act === 'stage') await enter(page, eyeAt(0)); console.log(`  the city stands after ${took()}`);
    // from now on time only passes when it is told to
    await page.evaluate(install, { act: s.act ?? null, mark: s.mark ? T(s.mark.at - s.at) : 0, still: -T(-K), breaks: !!s.clash, gate: s.mark ? eyeAt(s.mark.at - s.at).x : 0, pixels: Math.ceil(1.01 * W * H * DPR * DPR) }); await page.waitForFunction(() => (window as unknown as { __film: Film }).__film.waits(), { timeout: 10_000, polling: 50 }).catch(() => { throw new Error('the city does not wait for its next picture'); }); await page.evaluate(() => (window as unknown as { __film: Film }).__film.begin());

    let r: Report | null = null, bad = 0, struck = -1; const crew = s.act === 'stage' ? new Hand(page, s.deeds ?? []) : null;
    /** What the city is told for picture n. Before the first `-K` everything stands where it will begin. */
    const order = (n: number, ms: number): Order => {
      const run = n >= -K, m = Math.max(n, -K), t = m / FPS, eye = eyeAt(m), cars = s.cars?.(t, plan), clear: Strip[] = [], early = n < -K + 3; if (s.free && t < s.free.until) clear.push(s.free);
      if (run && s.lane && cars && s.traffic) { const { x, z, yaw } = cars[0]!; clear.push({ x, z, yaw, ...(early ? { back: 70, ahead: 60, wide: 9 } : { back: 9, ahead: 12, wide: 2.4 }) }, { x: eye.x, z: eye.z, yaw: eye.yaw, back: 5, ahead: 7, wide: 2.6 }); }
      const was = s.clash ? clashed((m - stride) / FPS, plan.clash) : 0, now = s.clash ? clashed(t, plan.clash) : 0, blows = run && s.clash ? plan.clash.blows.filter((b) => b.t > was && b.t <= now).map(({ who, q }) => ({ who, q })) : undefined;
      return { ms, t: T(m) - (run ? 0 : 1), eye: crew ? null : eye, there: !!s.someone, time: s.sky.time !== undefined && n <= -K ? s.sky.time + T(-K) - 1 / FPS : undefined, cars, garage: !run && !!s.lane && !!s.traffic, blows, share: s.traffic ?? 1, clear, keep: [...ahead, ...(s.keep?.(plan) ?? [])], go: run, mouse: crew?.at };
    };
    const go = async (n: number, ms = n > -K ? 1000 * (T(n) - T(n - stride)) : 1000 / FPS, show = false): Promise<Report> => {
      const q = r?.thing; if (q) plan.thing = { x: q.x + (q.vx * ms) / 1000, y: q.y + (q.vy * ms) / 1000, z: q.z + (q.vz * ms) / 1000, to: q.to }; // where it will be when this picture is drawn
      const o = order(n, ms); o.show = show; r = await within(30_000, page.evaluate((o) => (window as unknown as { __film: Film }).__film.step(o), o), 'the city has not answered for 30 seconds');
      for (const e of r.errors) if (++bad <= 3) console.log(`  the city says: ${e}`); if (bad > 40) throw new Error('the city complains all the time'); if (r.done && struck < 0) struck = n; return r;
    };

    // it stands and loads, until everything near is there and sharp
    let calm = 0, n = 0; for (const from = Date.now(); calm < 25 || n < 75; n++) { const q = await go(-K - 1); calm = q.calm && !due().length ? calm + 1 : 0; if (Date.now() - from > 90_000) { console.log(`  not everything has come, going on without: ${due().slice(0, 3).join(' ') || 'pictures of signs or rooms'}`); break; } }
    if (crew) await crew.rehearse(() => go(-K - 1)); const long = s.act === 'streetcar' ? 50 : 1000 / FPS, most = s.act === 'streetcar' ? 6000 : 1800; for (let k = 0; !r!.ready || k < 2; k++) { if (k > most) throw new Error(`${s.act} does not begin: ${r!.note}`); await go(-K - 1, long); }
    console.log(`  everything there after ${took()}${r!.note ? `: ${r!.note}` : ''}; ${r!.vehicles} vehicles, ${r!.people} people`);
    for (n = -K; n < -spare; n += stride) { await crew?.before(n); await go(n); }

    if (only3) {
      const want = [0, Math.floor(N / 4) * 2, N - 2], got: Buffer[] = []; for (; n < N; n += 2) { const show = want.includes(n); await crew?.before(n); await go(n, undefined, show); if (show) got.push(await sharp(await page.screenshot({ type: 'jpeg', quality: 92 })).resize(W / 2, H / 2).toBuffer()); }
      await sharp({ create: { width: (W / 2) * 3, height: H / 2, channels: 3, background: '#000' } }).composite(got.map((input, i) => ({ input, left: (i * W) / 2, top: 0 }))).jpeg({ quality: 88 }).toFile(join(OUT, 'look', `${s.id}.jpg`)); console.log(`  ${join(OUT, 'look', `${s.id}.jpg`)} after ${took()}`);
    } else {
      const part = join(OUT, `${s.id}.part.mp4`), from = Date.now(), ff = Bun.spawn([FFMPEG, '-y', '-loglevel', 'error', '-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', String(FPS), '-i', 'pipe:0', '-vf', `scale=${W}:${H}:flags=lanczos+accurate_rnd+full_chroma_int:in_color_matrix=bt601:in_range=pc:out_color_matrix=bt709:out_range=tv,format=yuv420p`, '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '8', '-g', '30', ...TAGS, part], { stdin: 'pipe', stderr: 'inherit' });
      const seen = async (): Promise<Uint8Array> => within(30_000, page.screenshot({ type: 'jpeg', quality: 96 }), 'no picture for 30 seconds'), /** Exposed once, or several times over the second half of its time. */ expose = async (n: number): Promise<Uint8Array> => { const k = s.shutter?.(n / FPS) ?? 1, l: Uint8Array[] = []; if (k < 2) { await go(n, undefined, true); return seen(); } for (let j = 1, was = n - 1; j <= k; j++) { const m = n - 0.5 + j / (2 * k); await go(m, 1000 * (T(m) - T(was)), true); l.push(await seen()); was = m; } return blend(l); };
      try { for (; n < N + spare; n++) { await crew?.before(n); ff.stdin.write(Buffer.from(await expose(n))); await ff.stdin.flush(); if ((n & 63) === 63 && resets() > before) throw new ChipReset(); } } finally { await ff.stdin.end(); }
      if (await ff.exited) throw new Error('ffmpeg'); const [w, h, count] = await measure(part), all = N + 2 * spare; if (count !== all || w !== W || h !== H) throw new Error(`the film has ${count} pictures of ${w} x ${h} instead of ${all}`);
      await Bun.write(join(OUT, `${s.id}.json`), JSON.stringify({ id: s.id, first: spare, pictures: N, mark: s.mark && loose(s) ? { name: s.mark.name, want: s.mark.at - s.at, got: struck } : undefined }, null, 1)); renameSync(part, film(s.id));
      await sharp({ create: { width: 2400, height: 270, channels: 3, background: '#000' } }).composite(await Promise.all([0, 0.25, 0.5, 0.75, 1].map(async (k, i) => ({ input: await sharp(await still(film(s.id), spare + Math.round(k * (N - 1)), FFMPEG)).resize(480, 270).toBuffer(), left: i * 480, top: 0 })))).jpeg({ quality: 86 }).toFile(join(OUT, `${s.id}.jpg`));
      console.log(`  ${all} pictures in ${((Date.now() - from) / 1000).toFixed(0)} s, ${film(s.id)} after ${took()}${s.mark && struck >= 0 ? `; “${s.mark.name}” at picture ${struck}, wanted at ${s.mark.at - s.at}` : ''}`); if (s.mark && loose(s) && (struck < 0 || Math.abs(struck - (s.mark.at - s.at)) > spare)) console.log(`  CAREFUL: “${s.mark.name}” is too far from its beat. Take this one once more: shoot ${s.id} --again`);
    }
    if (heard.length) console.log(`  ${heard.length} messages in the page, the first: ${heard[0]!.slice(0, 200)}`);
  } finally { process.off('SIGINT', stop); process.off('SIGTERM', stop); await Promise.race([close(), wait(6000)]); rmSync(join(OUT, `${s.id}.part.mp4`), { force: true }); await wait(500); if (resets() > before) { console.log(`\nSTOP: the graphics chip was reset ${resets() - before} time(s) during “${s.id}”. Nothing more is taken. Look what else runs, and wait some minutes before you go on.`); process.exit(3); } }
}

const LIGHT = Float32Array.from({ length: 256 }, (_, v) => (v / 255) ** 2.2), DARK = Uint8Array.from({ length: 4096 }, (_, i) => Math.round(255 * (i / 4095) ** (1 / 2.2)));
/** Several exposures on one picture: their light is added, not their numbers. */
async function blend(l: readonly Uint8Array[]): Promise<Uint8Array> {
  const all = await Promise.all(l.map((b) => sharp(b).removeAlpha().raw().toBuffer({ resolveWithObject: true }))), { width, height, channels } = all[0]!.info, sum = new Float32Array(width * height * channels); for (const { data } of all) for (let i = 0; i < sum.length; i++) sum[i] = sum[i]! + LIGHT[data[i]!]!;
  const out = Buffer.alloc(sum.length), k = 4095 / l.length; for (let i = 0; i < sum.length; i++) out[i] = DARK[Math.round(sum[i]! * k)]!; return sharp(out, { raw: { width, height, channels } }).jpeg({ quality: 97, chromaSubsampling: '4:4:4' }).toBuffer();
}

/** In through the start screen, on foot, and exactly to where the shot is. */
async function enter(page: Page, e: Eye): Promise<void> {
  await page.keyboard.press('KeyW'); await page.waitForFunction(() => document.querySelector('.th')?.classList.contains('is-in'), { timeout: 15_000, polling: 100 }); await wait(1500);
  /* eslint-disable-next-line @typescript-eslint/no-explicit-any */ await page.evaluate((x, z, yaw, pitch) => { (window as any).__sim.player.teleport(x, z, yaw, pitch); for (const q of document.querySelectorAll<HTMLElement>('.th-hintbox, .th-first')) q.style.visibility = 'hidden'; /* (no advice for newcomers in the film) */ }, e.x, e.z, e.yaw, e.pitch);
}

/** The hand on keys and mouse in the shots of Backstage: opens the card, takes a vehicle out of it, switches The Toronto Experience on, whatever the shot wants of it and when. */
class Hand {
  at = { x: 1230, y: 720, down: false }; private readonly spots: Partial<Record<Deed['does'], [number, number]>> = {}; private next = 0; private readonly todo: readonly (readonly [number, () => Promise<unknown>])[]; private readonly clicks: readonly Deed[];
  constructor(private readonly page: Page, deeds: readonly Deed[]) {
    this.clicks = deeds.filter((d) => d.does !== 'key'); /* (a click counts when the button comes up again, and that is on the beat) */
    this.todo = deeds.flatMap((d): [number, () => Promise<unknown>][] => (d.does === 'key' ? [[d.on, () => page.keyboard.press('Backquote')], [d.on + 1, () => this.scroll()]] : [[d.on - 5, () => this.press(true)], [d.on, () => this.press(false)]])).sort((a, b) => a[0] - b[0]);
  }
  private scroll(): Promise<unknown> { return this.page.evaluate((q) => { for (const k of q) document.querySelector(k)?.scrollIntoView({ block: 'nearest' }); }, this.clicks.map((d) => BUTTONS[d.does]!)); }
  /** Opens the card once before anybody looks, to see where its buttons are, and closes it again. */
  async rehearse(step: () => Promise<unknown>): Promise<void> {
    const some = async (n: number): Promise<void> => { for (let i = 0; i < n; i++) await step(); }; await this.page.mouse.move(this.at.x, this.at.y); await this.page.keyboard.press('Backquote'); await some(45); await this.scroll(); await some(4);
    for (const { does } of this.clicks) { const p = await this.page.evaluate((q) => { const r = document.querySelector<HTMLElement>(q)?.getBoundingClientRect(); return r ? ([r.right - 26, r.top + r.height * 0.42] as [number, number]) /* (where the arrow hides neither words nor the car) */ : null; }, BUTTONS[does]!); if (!p || !(p[0] > 0 && p[1] > 0 && p[1] < H)) throw new Error(`the button “${does}” of Backstage is not where it should be: ${JSON.stringify(p)}`); this.spots[does] = p; }
    await this.page.keyboard.press('Backquote'); await some(45); console.log(`  ${this.clicks.map((d) => `${d.does} at ${this.spots[d.does]!.map(Math.round).join(', ')}`).join('; ')}`);
  }
  private async press(down: boolean): Promise<void> { this.at.down = down; await (down ? this.page.mouse.down() : this.page.mouse.up()); }
  /** Goes from button to button, in a slight curve, and is there a moment before it presses. */
  private spot(n: number): [number, number] { let p: [number, number] = [1230, 720], from = -14; for (const d of this.clicks) { const to = this.spots[d.does]!, u = swell(Math.max(from + 22, d.on - 78), d.on - 8, n), q = p; p = [q[0] + (to[0] - q[0]) * u, q[1] + (to[1] - q[1]) * u - 40 * Math.sin(Math.PI * u)]; if (u < 1) return p; p = to; from = d.on; } return p; }
  async before(n: number): Promise<void> {
    const [x, y] = this.spot(n); if (Math.hypot(x - this.at.x, y - this.at.y) > 0.2) { this.at.x = x; this.at.y = y; await this.page.mouse.move(x, y); }
    while (this.next < this.todo.length && n >= this.todo[this.next]![0]) await this.todo[this.next++]![1]();
  }
}
const BUTTONS: Partial<Record<Deed['does'], string>> = { purrari: '.th-wings .th-ride[title="Purrari"]', jam: '.th-wings .th-jam' };

/** One after the other, each in a process of its own: the map that its tools work with is settled when they start, and whatever a shot leaves behind goes with it. */
async function each(list: readonly Shot[]): Promise<void> {
  const failed: string[] = [], pause = Number(f.pause ?? 8) * 1000; for (const [i, s] of list.entries()) {
    const p = Bun.spawn([process.execPath, import.meta.path, what, s.id, ...Object.entries(f).flatMap(([k, v]) => (v === 'true' ? [`--${k}`] : [`--${k}`, v])), '--again'], { stdio: ['inherit', 'inherit', 'inherit'] }), code = await p.exited;
    if (code === 3 || code === 130) process.exit(code); if (code) { failed.push(s.id); console.log(`  ${s.id} did not work, going on with the next one`); } if (i < list.length - 1) await wait(pause);
  }
  if (failed.length) { console.log(`\nnot done: ${failed.join(' ')}`); process.exit(1); }
}
const named = (ids: readonly string[]): Shot[] => ids.map((id) => { const s = SHOTS.find((s) => s.id === id); if (!s) { console.log(`there is no shot “${id}”. There are: ${SHOTS.map((s) => s.id).join(' ')}`); process.exit(2); } return s; });

if (import.meta.main) {
  if (what === 'list') {
    for (const [i, s] of SHOTS.entries()) console.log(`${String(i + 1).padStart(2)} ${s.id.padEnd(10)} ${place(s.at).padStart(5)} ${seconds(s.at).toFixed(2).padStart(6)} s, ${(pictures(s) / FPS).toFixed(2)} s, ${s.sheet.padEnd(10)} ${`${s.sky.season} ${s.sky.weather} ${s.sky.hour}`.padEnd(22)} ${existsSync(film(s.id)) ? 'taken  ' : 'missing'} ${s.what}`);
  } else if (what === 'look' || what === 'shoot') {
    const all = pos[0] === 'all', list = all || (what === 'look' && !pos.length) ? (what === 'shoot' && !f.again ? missing() : [...SHOTS]) : pos.length ? named(pos) : missing().slice(0, 1);
    if (!list.length) console.log('Every shot is there. --again takes one once more.'); else if (list.length > 1) await each(list); else { const s = list[0]!; if (what === 'shoot' && !f.again && existsSync(film(s.id))) console.log(`${s.id} is there already: ${film(s.id)}. --again takes it once more.`); else { try { await take(s, what === 'look'); } catch (e) { console.log(`  ${s.id}: ${e instanceof Error ? e.message : String(e)}`); process.exit(1); } } }
    if (what === 'shoot') { const l = missing(); console.log(l.length ? `${l.length} to go: ${l.map((s) => s.id).join(' ')}` : 'All shots are there. Now: cut'); }
  } else if (what === 'cut') {
    const { cut } = await import('./trailer/cut.ts'); try { await cut({ out: OUT, music: f.music ?? '', to: f.to ?? join(OUT, 'trailer.mp4'), rough: !!f.rough, plain: !!f.plain, quiet: !!f.quiet, ffmpeg: FFMPEG }); } catch (e) { console.log(`  no film: ${e instanceof Error ? e.message : String(e)}`); process.exit(1); }
  } else console.log('list, look, shoot or cut?');
  process.exit(0); // a browser that closes slowly must not hold up whoever comes next
}
