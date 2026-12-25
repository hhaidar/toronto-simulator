/**
 * The film behind the loading screen (src/ui/loading.ts): scenes of the city, taken in the city itself and softly laid over each other. Every picture is a step of exactly
 * 1/30 second, however long it takes to draw, so it runs smoothly on any machine.
 *
 *   bun server.ts                                                    (in another window)
 *   bun tools/loading-film.ts look [scene …] [--port 3000] [--out folder]   beginning, middle and end of every scene, to choose from
 *   bun tools/loading-film.ts shoot <scene …> [--port] [--out]              takes those scenes, one file each, almost without loss
 *   bun tools/loading-film.ts cut [--out folder]                            public/assets/loading/wide.mp4 and tall.mp4, and the first picture of each
 *
 * `cut` also writes the first scene, small and blurred, into index.html (--haze): it fills the screen until the first picture is there. Needs ffmpeg. The scenes are taken at 1920 x 1080; what matters stands in the middle, because a phone held upright gets only the middle third.
 */
import { mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';
import { Season } from '../src/shared/env.ts';
import { launch, relay } from './lib/browser.ts';

const a = process.argv.slice(2), opt = (k: string, d: string) => { const i = a.indexOf(k); return i < 0 ? d : a.splice(i, 2)[1]!; }, port = opt('--port', '3000'), OUT = opt('--out', '/tmp/loading-film'), PUB = join(import.meta.dir, '../public/assets/loading'), FFMPEG = opt('--ffmpeg', 'ffmpeg'), what = a.shift();
const FPS = 30, SECS = 6.4, /** how long two scenes lie over each other */ SOFT = 1.1, W = 1920, H = 1080, wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
type Eye = readonly [x: number, y: number, z: number, yaw: number, pitch: number];
interface Scene { id: string; season: number; weather: string; hour: number; mood?: string; from: Eye; to: Eye; /** Degrees from the bottom of the picture to the top, where it is not what somebody sees who walks there. */ fov?: number; /** The clock of the ships, seconds: at the same time they are always at the same place. */ time?: number; /** Stands on the other track and waits for a streetcar that passes close by. */ streetcar?: true; /** Where the middle of the upright cut lies, from 0 at the left edge to 1 at the right one; 0.5 where nothing is said. */ mid?: number }
/** From a circle round a point, looking at it: `deg` clockwise from north. */
const around = (x: number, z: number, r: number, y: number, deg: number, pitch: number): Eye => { const t = (deg * Math.PI) / 180; return [x + Math.sin(t) * r, y, z - Math.cos(t) * r, Math.PI - t, pitch]; };
/** In the order in which they follow each other. The first one is also the picture that stands there before the film has arrived. */
const SCENES: readonly Scene[] = [
  { id: 'harbour', season: Season.Summer, weather: 'fair', hour: 20.15, mood: 'golden', time: 1462, from: [-470, 6, 1268, -0.1, 0.1], to: [-482, 6.3, 1265, -0.1, 0.1], mid: 0.37 }, // the schooner sails past in front of the CN Tower
  { id: 'market', season: Season.Winter, weather: 'snow', hour: 16.4, fov: 50, from: [-1271.6, 1.25, -1124.6, -0.42, 0.07], to: [-1271.9, 1.25, -1127.6, -0.42, 0.07], mid: 0.62 },
  { id: 'streetcar', season: Season.Autumn, weather: 'fair', hour: 18.4, mood: 'burning', fov: 46, from: [-430, 1.7, 751.7, 1.45, 0.08], to: [-431.5, 1.7, 751.6, 1.45, 0.08], streetcar: true, mid: 0.35 },
  // from here only the invented advertisements are in the picture, no name of a real shop
  { id: 'dundas', season: Season.Summer, weather: 'rain', hour: 22.6, fov: 24, from: [326, 2.2, -931, -0.13, 0.5], to: [326, 2.2, -936.5, -0.13, 0.515], mid: 0.72 },
  { id: 'hall', season: Season.Summer, weather: 'clear', hour: 17, from: [-30, 1.85, 204, 1.4, 0.1], to: [-33.4, 1.85, 203.4, 1.4, 0.1], mid: 0.43 },
  { id: 'tower', season: Season.Autumn, weather: 'fair', hour: 18.15, mood: 'burning', from: around(-606, 335, 520, 265, 208, -0.02), to: around(-606, 335, 500, 272, 226, -0.02) },
];

async function city() {
  const { page, close } = await launch({ width: W, height: H }), errors = relay(page);
  await page.goto(`http://127.0.0.1:${port}/?ui=0&clock=0&scale=1&quality=ultra&hour=15&season=summer&weather=fair`, { waitUntil: 'domcontentloaded' }); await page.waitForFunction(() => (window as any).__sim?.state.ready, { timeout: 120_000, polling: 200 }); await wait(800);
  // from now on time only passes when it is told to
  await page.evaluate(() => { const w = window as any; w.__real = w.requestAnimationFrame.bind(w); w.__next = []; w.__at = performance.now(); w.requestAnimationFrame = (f: FrameRequestCallback) => w.__next.push(f); w.__sim.quality.update = () => false; });
  await wait(300); if (!(await page.evaluate(() => (window as any).__next.length > 0))) throw new Error('the city does not wait for its next picture');
  /** `n` steps; the last one is on the screen when it comes back. */
  const step = (n: number, eye: Eye) => page.evaluate(async (n: number, e: number[], ms: number) => { const w = window as any, P = w.__sim.player; for (let i = 0; i < n; i++) { P.mode = 'fly'; P.place(...e); if (w.__fov) w.__sim.engine.camera.camera.fov = w.__fov; const l = w.__next; w.__next = []; w.__at += ms; for (const f of l) f(w.__at); await new Promise((r) => w.__real(r)); } await new Promise((r) => w.__real(r)); }, n, eye as unknown as number[], 1000 / FPS);
  /** Waits beside the track until a streetcar on its way east has come so near that it will have reached the camera when the scene ends, while none is coming on the camera's own track. The camera must not jump meanwhile: the streets around it would be filled anew. */
  const streetcar = async (eye: Eye): Promise<void> => {
    for (let i = 0; i < 900; i++) {
      await step(3, eye);
      const [near, other] = (await page.evaluate((x: number) => { const S = (window as any).__sim, V = S.world.sim.vehicles, ids = S.world.vehicleModels.map((m: any) => m.v.id as string); let near = 1e3, other = 1e3; for (let k = 0; k < V.count; k++) if (/streetcar|tram|flexity/.test(ids[V.type[k]] ?? '') && V.z[k] > 640) { const d = V.x[k] - x, s = Math.sin(V.yaw[k]); if (s < -0.7 && d < 0) near = Math.min(near, -d); if (s > 0.7 && d > -30) other = Math.min(other, d); } return [near, other]; }, eye[0])) as [number, number];
      if (near < SECS * 9.9 + 8 && near > SECS * 9.9 + 2 && other > 110) { console.log(`a streetcar, ${near.toFixed(0)} m away, after ${(i / 10).toFixed(0)} s`); return; }
    }
    throw new Error('no streetcar came');
  };
  const set = async (s: Scene): Promise<readonly [Eye, Eye]> => {
    await page.evaluate((s: any) => { const w = window as any, S = w.__sim, d = S.director; w.__eyes ??= S.engine.camera.camera.fov; d.setSeason(s.season); d.setWeather(s.weather, true); d.setHour(s.hour); d.env.mood = s.mood; if (s.time) d.env.time = s.time; w.__fov = s.fov ?? w.__eyes; d.settle(); S.world.renderer.cut(); }, s as any); const { from, to } = s;
    await step(75, from); /* the light needs a moment to come to rest */ if (s.streetcar) await streetcar(from); return [from, to];
  };
  return { page, step, set, close, errors };
}
const between = (p: Eye, q: Eye, t: number): Eye => p.map((v, i) => v + (q[i]! - v) * t) as unknown as Eye;

if (what === 'look') {
  mkdirSync(OUT, { recursive: true }); const c = await city();
  try {
    for (const s of SCENES.filter((s) => !a.length || a.includes(s.id))) { try { const [p, q] = await c.set(s); for (const i of [0, 1, 2]) { await c.step(i && s.streetcar ? Math.round((SECS * FPS) / 2) : 14, between(p, q, i / 2)); await Bun.write(`${OUT}/${s.id}-${i}.jpg`, Buffer.from(await c.page.screenshot({ type: 'jpeg', quality: 90 }))); } console.log(s.id); } catch (e) { console.log(s.id, String(e).slice(0, 300)); } }
  } finally { await Promise.race([c.close(), wait(5000)]); } console.log(`${c.errors.length} messages`, c.errors.slice(0, 2));
} else if (what === 'shoot') {
  mkdirSync(OUT, { recursive: true }); const c = await city();
  try {
    for (const s of SCENES.filter((s) => a.includes(s.id))) {
      const [p, q] = await c.set(s), n = Math.round(SECS * FPS), t0 = Date.now(), ff = Bun.spawn([FFMPEG, '-y', '-loglevel', 'error', '-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', String(FPS), '-i', '-', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '12', '-pix_fmt', 'yuv420p', `${OUT}/${s.id}.mp4`], { stdin: 'pipe', stderr: 'inherit' });
      for (let i = 0; i < n; i++) { await c.step(1, between(p, q, i / (n - 1))); ff.stdin.write(Buffer.from(await c.page.screenshot({ type: 'jpeg', quality: 96 }))); await ff.stdin.flush(); } await ff.stdin.end(); await ff.exited; console.log(s.id, `${n} pictures in ${((Date.now() - t0) / 1000).toFixed(0)} s`);
    }
  } finally { await Promise.race([c.close(), wait(5000)]); }
} else if (what === 'cut') {
  mkdirSync(PUB, { recursive: true }); const len = SECS - SOFT, k = SCENES.length;
  for (const [name, crop, crf] of [['wide', () => 'scale=1280:720:flags=lanczos', '30'], ['tall', (s: Scene) => `crop=607:1080:${Math.round(Math.min(W - 607, Math.max(0, (s.mid ?? 0.5) * W - 303)))}:0,scale=540:960:flags=lanczos`, '30']] as const) {
    // every scene fades into the next, and the last one into the first: the film has no end
    const input = [...SCENES, SCENES[0]!].flatMap((s) => ['-i', `${OUT}/${s.id}.mp4`]), prep = [...SCENES, SCENES[0]!].map((s, i) => `[${i}:v]${crop(s)}:out_color_matrix=bt709:out_range=tv,setsar=1,fps=${FPS},settb=1/${FPS}[v${i}]`); let last = 'v0'; const chain = SCENES.map((_, i) => { const o = `x${i}`, t = `[${last}][v${i + 1}]xfade=transition=fade:duration=${SOFT}:offset=${(len * (i + 1)).toFixed(3)}[${o}]`; last = o; return t; });
    const file = `${PUB}/${name}.mp4`, p = Bun.spawnSync([FFMPEG, '-y', '-loglevel', 'error', ...input, '-filter_complex', [...prep, ...chain, `[${last}]trim=start=${SOFT}:end=${(SOFT + len * k).toFixed(3)},setpts=PTS-STARTPTS,format=yuv420p[o]`].join(';'), '-map', '[o]', '-an', '-c:v', 'libx264', '-preset', 'veryslow', '-profile:v', 'high', '-crf', crf, '-tune', 'film', '-g', '60', '-bsf:v', 'h264_metadata=colour_primaries=1:transfer_characteristics=13:matrix_coefficients=1', /* said aloud, so that the film has the colours of its first picture everywhere */ '-movflags', '+faststart', file], { stderr: 'inherit' });
    if (p.exitCode) throw new Error('ffmpeg'); Bun.spawnSync([FFMPEG, '-y', '-loglevel', 'error', '-i', file, '-frames:v', '1', `${OUT}/${name}.png`]); await sharp(`${OUT}/${name}.png`).avif({ quality: 50, effort: 6 }).toFile(`${PUB}/${name}.avif`); if (name === 'wide') { const tiny = await sharp(`${OUT}/${name}.png`).resize(96, 54).blur(2.6).webp({ quality: 90 }).toBuffer(), page = join(import.meta.dir, '../index.html'), html = readFileSync(page, 'utf8'); if (!/:root\{--haze:[^}]*\}/.test(html)) throw new Error('index.html has no place for --haze'); writeFileSync(page, html.replace(/:root\{--haze:[^}]*\}/, `:root{--haze:url(data:image/webp;base64,${tiny.toString('base64')})}`)); }
    // the other scenes as single pictures, for a slow line and for whoever plays no films (loading.ts knows how many there are)
    for (const [i, s] of SCENES.entries()) if (i) { Bun.spawnSync([FFMPEG, '-y', '-loglevel', 'error', '-ss', String(SECS * 0.6), '-i', `${OUT}/${s.id}.mp4`, '-frames:v', '1', '-vf', crop(s), `${OUT}/${name}-${i + 1}.png`]); await sharp(`${OUT}/${name}-${i + 1}.png`).avif({ quality: 45, effort: 6 }).toFile(`${PUB}/${name}-${i + 1}.avif`); }
    console.log(name, `${(statSync(file).size / 1e6).toFixed(2)} MB, first picture ${(statSync(`${PUB}/${name}.avif`).size / 1000).toFixed(0)} kB`);
  }
} else console.log('look, shoot or cut?');
process.exit(0); // a browser that closes slowly must not hold up whoever comes next
