/**
 * Looks at interior rooms, traced on the real GPU.
 *   bun tools/textures/interiors/render.ts <room…> [--sheet /abs/out.png] [--views front,left,right,behind,walls] [--size 512] [--spp 96] [--cols n]
 * front = square on from the street (this is the picture the city uses), left / right = passing by on the pavement, near = close to the
 * glass, behind = without what is marked `front`, walls = only what is marked `fixed`, sky = daylight alone.
 * --spots true draws a figure at every place for a person (red = staff, blue = guest, the light side is the face).
 * Finished pictures for the city are made by build.ts.
 */
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import puppeteer from 'puppeteer-core';
import sharp from 'sharp';
import { flags, launch, relay } from '../../lib/browser.ts';
import { RAW } from '../fetch.ts';
import { LAYER_DIR, prepareLayers } from './layers.ts';
import { denoise } from './denoise.ts';
import { develop, exposure } from './develop.ts';
import type { Facts, NamedShot } from './client.ts';
import { EYE_Y, eyeZ } from './scene.ts';

const root = resolve(import.meta.dir, '../../..');
export const FILMS = join(RAW, 'interiors');

export interface Take { id: string; size: number; ev: number; spp: number; /** width, height, depth in metres */ room: [number, number, number]; eye: [number, number, number]; /** colour + distance, albedo, normal + variance (4 floats each), daylight, depth, thickness (3 floats) */ film: Float32Array }
export interface Taken extends Facts { takes: Map<string, Take> }

export async function renderRooms(names: string[], o: { shots: NamedShot[] | ((room: string) => NamedShot[]); /** keeps the film of shot `a` for atlas.ts */ keep?: boolean; budget?: number; figures?: boolean; quiet?: boolean; /** called as soon as a room is finished */ done?: (name: string, t: Taken) => void | Promise<void>; /** instead of tracing: the finished pictures again, `size` wide (fine.wgsl) */ refine?: { size: number; spp: number; done: (name: string, rgb: Uint8Array) => void }; /** or the rooms as meshes (solid.ts); tiles come first, if there are any */ solid?: { spp: number; tiles: (name: string, rgba: Uint8Array) => void; done: (name: string, file: Uint8Array) => void } }): Promise<Map<string, Taken>> {
  const meta = { ...(await prepareLayers()), ...((await Bun.file(join(root, 'public/textures/manifest.json')).json()) as { layers: object }).layers };
  const tmp = mkdtempSync(join(tmpdir(), 'to-rooms-')), rooms = new Map<string, Taken>(), of = (n: string) => { let r = rooms.get(n); if (!r) rooms.set(n, (r = { takes: new Map(), spots: [], mirror: true, pulse: false, open: false })); return r; };
  mkdirSync(FILMS, { recursive: true });
  await Bun.write(join(tmp, 'entry.ts'), `import ${JSON.stringify(join(import.meta.dir, 'client.ts'))};`);
  const built = await Bun.build({ entrypoints: [join(tmp, 'entry.ts')], target: 'browser', loader: { '.wgsl': 'text' }, sourcemap: 'inline', root });
  if (!built.success) throw new Error(built.logs.join('\n'));
  const js = await built.outputs[0]!.text();
  const server = Bun.serve({
    port: 0, hostname: '127.0.0.1', maxRequestBodySize: 1024 * 1024 * 1024, idleTimeout: 120,
    async fetch(req) {
      const u = new URL(req.url), p = decodeURIComponent(u.pathname);
      if (p === '/') return new Response('<!doctype html><meta charset=utf8><canvas id=c width=16 height=16></canvas><script type=module src=/entry.js></script>', { headers: { 'content-type': 'text/html' } });
      if (p === '/entry.js') return new Response(js, { headers: { 'content-type': 'text/javascript' } });
      if (p === '/favicon.ico') return new Response(null, { status: 204 });
      if (p.startsWith('/film/') && req.method === 'POST') { const q = (k: string) => Number(u.searchParams.get(k)), v = (k: string) => u.searchParams.get(k)!.split(',').map(Number) as Take['room'], id = u.searchParams.get('id')!; of(p.slice(6)).takes.set(id, { id, size: q('size'), ev: q('ev'), spp: q('spp'), room: v('room'), eye: v('eye'), film: new Float32Array(await req.arrayBuffer()) }); return new Response('ok'); }
      if (p.startsWith('/facts/') && req.method === 'POST') { Object.assign(of(p.slice(7)), (await req.json()) as Facts); return new Response('ok'); }
      if (p.startsWith('/sharp/') && req.method === 'POST') { o.refine?.done(p.slice(7), new Uint8Array(await req.arrayBuffer())); return new Response('ok'); }
      if (p.startsWith('/tiles/') && req.method === 'POST') { o.solid?.tiles(p.slice(7), new Uint8Array(await req.arrayBuffer())); return new Response('ok'); }
      if (p.startsWith('/solid/') && req.method === 'POST') { o.solid?.done(p.slice(7), new Uint8Array(await req.arrayBuffer())); return new Response('ok'); }
      const file = Bun.file(p.startsWith('/old/') ? join(RAW, 'rooms', p.slice(5).replaceAll('/', '')) : p.startsWith('/layers/') ? join(LAYER_DIR, p.slice(8).replaceAll('/', '')) : join(root, 'public', p));
      return (await file.exists()) ? new Response(file) : new Response('missing', { status: 404 });
    },
  });
  // the machine is shared: a browser start can time out under load, so allow a few tries
  const start = async (n: number): ReturnType<typeof launch> => { try { return await launch({ width: 320, height: 240 }); } catch (e) { if (n <= 0) throw e; await Bun.sleep(4000); return start(n - 1); } };
  // CHROME_WS = address of a browser that is already running (one start for many renders)
  const attach = async (ws: string) => { const browser = await puppeteer.connect({ browserWSEndpoint: ws, protocolTimeout: 240_000, defaultViewport: { width: 320, height: 240 } }), page = await browser.newPage(); return { browser, page, close: async () => { await page.close(); await browser.disconnect(); } }; };
  const b = process.env.CHROME_WS ? await attach(process.env.CHROME_WS) : await start(4);
  try {
    relay(b.page, false);
    await b.page.goto(`http://127.0.0.1:${server.port}/`);
    await b.page.waitForFunction('window.__ready', { timeout: 20_000 });
    await b.page.evaluate(`window.__meta = ${JSON.stringify(meta)}`);
    for (const name of names) {
      const shots = typeof o.shots === 'function' ? o.shots(name) : o.shots;
      await b.page.evaluate(`window.__out = null; ${o.solid ? `window.__solid(${JSON.stringify(name)}, ${o.solid.spp})` : o.refine ? `window.__refine(${JSON.stringify(name)}, ${o.refine.size}, ${o.refine.spp})` : `window.__render(${JSON.stringify({ name, shots, budget: o.budget, figures: o.figures })})`}.then((s) => (window.__out = s), (e) => (window.__out = 'FAILED ' + (e && e.stack || e))); 0`);
      await b.page.waitForFunction('window.__out', { timeout: 1_800_000, polling: 200 });
      const s = (await b.page.evaluate('window.__out')) as string; if (!o.quiet || s.startsWith('FAILED')) console.log(s); const r = rooms.get(name); if ((o.refine || o.solid) && !s.startsWith('FAILED')) continue; if (!r || s.startsWith('FAILED')) { process.exitCode = 1; continue; }
      const f = r.takes.get('a'); if (f && o.keep) { const { film, ...info } = f; await Bun.write(join(FILMS, `${name}.f32`), new Uint8Array(film.buffer, film.byteOffset, film.byteLength)); await Bun.write(join(FILMS, `${name}.json`), JSON.stringify(info)); }
      if (o.done) { await o.done(name, r); r.takes.clear(); }
    }
  } finally { await b.close(); server.stop(true); rmSync(tmp, { recursive: true, force: true }); }
  return rooms;
}

if (import.meta.main) {
  const { pos, f } = flags(), size = Number(f.size ?? 512), spp = Number(f.spp ?? 96), t0 = performance.now(), views = (f.views ?? 'front').split(',');
  if (!pos.length) { console.error('usage: bun tools/textures/interiors/render.ts <room…> [--sheet /abs/out.png] [--views front,left,right,near,behind,walls,sky or x/y/z of an eye, metres from the left, above the floor, in front of the glass]'); process.exit(2); }
  // room sizes are only known inside the page; W stands for a 7 m wide room, the difference does not matter for a look
  const W = Number(f.width ?? 7), std = [null, EYE_Y, null] as unknown as [number, number, number], eye: Record<string, [number, number, number] | undefined> = { left: [-0.35 * W, 1.65, 2.6], right: [1.35 * W, 1.65, 2.6], near: [W / 2, 1.65, Math.max(1.7, eyeZ(W) * 0.42)] }, hide: Record<string, number> = { behind: 2, walls: 3 };
  const shots: NamedShot[] = [...new Set(['front', ...views.map((v) => (v === 'sky' ? 'front' : v))])].map((v) => ({ id: v, size, spp: v === 'front' && !views.includes('front') && !views.includes('sky') ? 8 : spp, hide: hide[v] ?? 0, eye: v.includes('/') ? (v.split('/').map(Number) as [number, number, number]) : (eye[v] ?? std) }));
  const tiles: { png: Buffer; w: number }[] = [];
  await renderRooms(pos, { shots, figures: f.spots === 'true', budget: f.budget ? Number(f.budget) * 1000 : undefined, done: async (name, r) => {
    const front = r.takes.get('front')!, k = exposure(front.film, size, front.ev);
    for (const v of views) {
      const t = r.takes.get(v === 'sky' ? 'front' : v)!, clean = f.raw === 'true' ? t.film : denoise(t.film, size, { room: t.room, eye: t.eye });
      if (v === 'sky') for (let i = 0, E = size * size * 12; i < size * size; i++) { const l = 0.2126 * clean[i * 4]! + 0.7152 * clean[i * 4 + 1]! + 0.0722 * clean[i * 4 + 2]!, q = Math.min(400, (t.film[E + i * 3]! / Math.max(l, 1e-4)) * (1.2 / k)); for (let c = 0; c < 3; c++) clean[i * 4 + c]! *= q; }
      const w = Math.round((size * t.room[0]) / t.room[1]); tiles.push({ w, png: await sharp(develop(clean, size, k), { raw: { width: size, height: size, channels: 3 } }).resize(w, size, { fit: 'fill' }).png().toBuffer() });
    }
    if (r.spots.length) console.log(`${name}: ${r.spots.map((s) => `${s.kind}${s.staff ? '*' : ''} ${s.x.toFixed(1)}/${s.z.toFixed(1)}`).join(', ')}`);
  } });
  if (f.sheet && tiles.length) {
    const cols = Math.min(tiles.length, Number(f.cols ?? Math.max(views.length, 1))), cw = Math.max(...tiles.map((t) => t.w)) + 4, rows = Math.ceil(tiles.length / cols);
    await sharp({ create: { width: cols * cw, height: rows * (size + 4), channels: 3, background: '#181818' } }).composite(tiles.map((t, i) => ({ input: t.png, left: (i % cols) * cw + 2, top: Math.floor(i / cols) * (size + 4) + 2 }))).png().toFile(resolve(f.sheet)); console.log('wrote', resolve(f.sheet));
  }
  console.log(`${pos.length} rooms in ${((performance.now() - t0) / 1000).toFixed(1)} s`);
}
