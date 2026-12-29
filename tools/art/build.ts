/**
 * Draws the page of street art: wall paintings, names and tags, posters, stickers, banners of the neighbourhoods and the letters of the PATH.
 *
 *   bun tools/art/build.ts [--out dir] [--sheet /abs/picture.png] [--only regex]      --only is for looking at a few pictures, it writes no page
 *
 * Writes public/textures/art.webp, public/data/art.json and docs/credits/extras.md; SHEET=valley writes a page of its own, with the banners of the streets there, SHEET=toronto one with the banners of both. Deterministic: the same code gives the same page.
 */
import { join, resolve } from 'node:path';
import sharp from 'sharp';
import { flags, launch, relay } from '../lib/browser.ts';
import { bundle } from '../lib/bundle.ts';
import { fontPath } from '../signs/fonts.ts';
import { baked } from '../lib/where.ts';
import { ART_PAGE, DOWNTOWN, EAST } from '../../src/shared/sheets.ts';
import { VALLEY } from '../../src/shared/valley.ts';
import { ART_FONTS, ensureArtFonts } from './fonts.ts';

const ROOT = resolve(import.meta.dir, '../..'), { f } = flags(), PAGE = 4096, credits = await ensureArtFonts(), js = await bundle(join(import.meta.dir, 'client.ts')); if (!js.ok) throw new Error(js.error);
let over: (e?: string) => void = () => {}, raw: Uint8Array | null = null, table: { id: string; x: number; y: number; w: number; h: number; cut: boolean }[] = []; const end = new Promise<void>((ok, no) => { over = (e) => (e ? no(new Error(e)) : ok()); });
const server = Bun.serve({
  port: 0, maxRequestBodySize: 128 * 1024 * 1024, idleTimeout: 0,
  async fetch(q) {
    const p = decodeURIComponent(new URL(q.url).pathname);
    if (p === '/') return new Response('<!doctype html><meta charset="utf-8"><script type="module" src="/client.js"></script>', { headers: { 'content-type': 'text/html' } });
    if (p === '/client.js') return new Response(js.code, { headers: { 'content-type': 'text/javascript' } });
    if (p === '/options') return Response.json({ fonts: ART_FONTS, valley: VALLEY, both: EAST, ...(f.only ? { only: f.only } : {}) });
    if (p.startsWith('/font/')) { const d = ART_FONTS.find((x) => x.file === p.slice(6)); return d ? new Response(Bun.file(fontPath(d))) : new Response('', { status: 404 }); }
    if (p === '/page') { raw = new Uint8Array(await q.arrayBuffer()); return new Response('ok'); } if (p === '/done') { table = (await q.json()) as typeof table; over(); return new Response('ok'); } if (p === '/failed') { over(await q.text()); return new Response('ok'); }
    return new Response('', { status: 204 });
  },
});
const { page, close } = await launch({ width: 640, height: 480 }); relay(page, true); const watch = setTimeout(() => over('the page did not answer within three minutes'), 180_000);
try { await page.goto(`http://localhost:${server.port}/`); await end; } finally { clearTimeout(watch); await close(); server.stop(true); }

const img = sharp(raw!, { raw: { width: PAGE, height: PAGE, channels: 4 } });
if (f.sheet) { // everything, or only the pictures asked for, on a neutral wall
  if (f.only) { const list = table.filter((t) => new RegExp(f.only!).test(t.id)); let x = 0, y = 0, row = 0; const at = list.map((t) => { if (x + t.w > 2064) { x = 0; y += row + 8; row = 0; } const q = { ...t, X: x, Y: y }; x += t.w + 8; row = Math.max(row, t.h); return q; }); await sharp({ create: { width: 2064, height: y + row, channels: 3, background: '#a49c92' } }).composite(await Promise.all(at.map(async (t) => ({ input: await img.clone().extract({ left: t.x, top: t.y, width: t.w, height: t.h }).png().toBuffer(), left: t.X, top: t.Y })))).png().toFile(f.sheet); }
  else await sharp(await img.clone().flatten({ background: '#a49c92' }).png().toBuffer()).resize(2048).png().toFile(f.sheet);
}
if (!f.only) {
  if (EAST) { const own = ((await Bun.file(join(ROOT, 'public/data/city/art.json')).json()) as { pictures: { id: string }[] }).pictures.map((p) => p.id), at = (t: { id: string }): number => { const k = own.indexOf(t.id); return k < 0 ? own.length : k; }; table.sort((a, b) => at(a) - at(b)); } // (paint and posters of the city number the pictures as they stand on its own page)
  const T = f.out ?? join(ROOT, 'public'), r = await img.clone().webp({ quality: 82, alphaQuality: 88, exact: true, smartSubsample: true, effort: 5 }).toFile(join(T, `textures/${ART_PAGE}.webp`)), text = JSON.stringify({ size: PAGE, pictures: table }); await Bun.write(f.out ? join(T, 'data/art.json') : baked('art.json'), text);
  if (!f.out && DOWNTOWN && !EAST) await Bun.write(join(ROOT, 'docs/credits/extras.md'), `# Street art, posters and banners

All pictures on public/textures/art.webp are drawn by code in \`tools/art/\`: wall paintings, names, tags, posters, stickers, neighbourhood banners and the letters of the PATH. They are made up for this city and copy no existing work. Names, bands and events are fictional; phone numbers are from the 555-01xx range reserved for fiction. The coloured PATH letters are an own simplified version.

## Typefaces

Besides the faces listed in signs.md these were used while drawing. All are under the SIL Open Font License 1.1 (https://openfontlicense.org), fetched from https://github.com/google/fonts, and not shipped.

| Family | Designer | Copyright | Source |
| --- | --- | --- | --- |
${credits.join('\n')}
`);
  console.log(`${ART_PAGE}.webp ${(r.size / 1e6).toFixed(2)} MB, ${table.length} pictures, page filled to ${((100 * table.reduce((a, t) => a + t.w * t.h, 0)) / PAGE ** 2).toFixed(0)} %`);
}
