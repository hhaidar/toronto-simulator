/**
 * Draws the sign atlas and the page of the LED boards, and lays out every shopfront sign. One command after each bake of the city:
 *
 *   bun tools/signs/build.ts [--screens] [--pages 7] [--shops 1,2,3] [--from dir] [--out dir] [--debug dir]
 *
 * --screens draws only the page of the LED boards. Reads public/data/buildings.json (and streets.json, roadsigns.json when present) and the house numbers in tools/data/shops-doors.tsv; writes
 * public/textures/signs*.webp, public/textures/screens.webp, public/data/signs.json, docs/credits/signs.md. Deterministic: the same
 * input gives the same signs. Nothing is replaced until everything is ready, and the computer may sleep in between.
 */
import { existsSync, mkdirSync, readdirSync, renameSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import sharp from 'sharp';
import type { BuildingsFile } from '../../src/shared/city-types.ts';
import { SCREENS_PAGE } from '../../src/world/screens.ts';
import { buildSigns, type SignsFile } from '../../src/world/signs.ts';
import { flags, launch, relay } from '../lib/browser.ts';
import { bundle } from '../lib/bundle.ts';
import { ensureFonts, fontCredits, fontPath, FONTS } from './fonts.ts';
import { BAKED, listFor } from '../lib/where.ts';
import { DOWNTOWN, SHEET, SHEETS, SIGN_PAGES } from '../../src/shared/sheets.ts';

const ROOT = resolve(import.meta.dir, '../..'), { f } = flags(), t0 = performance.now(), say = (s: string) => console.log(`[${((performance.now() - t0) / 1000).toFixed(1).padStart(5)} s] ${s}`);
const TEX = f.out ? join(f.out, 'textures') : join(ROOT, 'public/textures'), DATA = f.out ? join(f.out, 'data') : BAKED, PAGE = 4096, BUDGET = 219_900;
const FROM = f.from ?? BAKED, src = join(FROM, 'buildings.json'), streets = join(FROM, 'streets.json');
if (!existsSync(src)) throw new Error(`${src} is missing: bake the buildings first`);
mkdirSync(TEX, { recursive: true }); mkdirSync(DATA, { recursive: true }); if (f.debug) mkdirSync(f.debug, { recursive: true });
say(`fonts: ${await ensureFonts()} fetched, ${FONTS.length} in use`);

const js = await bundle(join(import.meta.dir, 'client.ts')); if (!js.ok) throw new Error(js.error);
const pages: string[] = [], jobs: Promise<void>[] = [], ready: string[] = [], part = (p: string) => { ready.push(p); return `${p}.part`; }; let done: { file: SignsFile; scale: number; info: Record<string, unknown>; names: unknown[] } | null = null;
const encode = async (i: number, raw: Uint8Array): Promise<void> => {
  const img = sharp(raw, { raw: { width: PAGE, height: PAGE, channels: 4 } }), out = part(join(TEX, `${SIGN_PAGES}${i}.webp`));
  const r = await img.clone().webp({ quality: 88, alphaQuality: 92, exact: true, smartSubsample: true, effort: 4 }).toFile(out); pages[i] = `${(r.size / 1e6).toFixed(2)} MB`;
  if (f.debug) await img.clone().flatten({ background: '#7f8790' }).png({ compressionLevel: 3 }).toFile(join(f.debug, `page${i}.png`));
};
const encodeScreens = async (raw: Uint8Array): Promise<void> => {
  const img = sharp(raw, { raw: { width: SCREENS_PAGE, height: SCREENS_PAGE, channels: 4 } }), r = await img.clone().webp({ lossless: true, exact: true, effort: 4 }).toFile(part(join(TEX, 'screens.webp')));
  say(`page of the LED boards ${(r.size / 1e6).toFixed(2)} MB`); if (f.debug) await img.clone().removeAlpha().png({ compressionLevel: 3 }).toFile(join(f.debug, 'screens.png'));
};
/** Seconds without a sign of life. A timer stands still while the computer sleeps, so only waking time counts. */
let idle = 0, over: (e?: string) => void = () => {}; const end = new Promise<void>((ok, no) => { over = (e) => (e ? no(new Error(e)) : ok()); });
const server = Bun.serve({
  port: 0, maxRequestBodySize: 512 * 1024 * 1024, idleTimeout: 0,
  async fetch(q) {
    idle = 0; const p = decodeURIComponent(new URL(q.url).pathname);
    if (p === '/') return new Response('<!doctype html><meta charset="utf-8"><script type="module" src="/client.js"></script>', { headers: { 'content-type': 'text/html' } });
    if (p === '/client.js') return new Response(js.code, { headers: { 'content-type': 'text/javascript' } });
    if (p === '/options') return Response.json({ maxPages: Number(f.pages ?? (DOWNTOWN ? 7 : SHEET === SHEETS.valley ? 3 : 4)), fonts: FONTS, screensOnly: !!f.screens, ...(f.shops ? { only: f.shops.split(',').map(Number) } : {}) });
    if (p.startsWith('/font/')) { const d = FONTS.find((x) => x.file === p.slice(6)); return d ? new Response(Bun.file(fontPath(d))) : new Response('', { status: 404 }); }
    if (p === '/buildings') return new Response(Bun.file(src));
    if (p === '/doors') return new Response(Bun.file(listFor(join(ROOT, 'tools/data/shops-doors'))));
    if (p === '/roadsigns') { const q = Bun.file(join(FROM, 'roadsigns.json')); return (await q.exists()) ? new Response(q) : new Response('', { status: 204 }); }
    if (p === '/streets') return existsSync(streets) ? new Response(Bun.file(streets)) : new Response('', { status: 204 });
    if (p.startsWith('/page/')) { const raw = new Uint8Array(await q.arrayBuffer()); jobs.push(encode(Number(p.slice(6)), raw)); return new Response('ok'); }
    if (p === '/screens') { jobs.push(encodeScreens(new Uint8Array(await q.arrayBuffer()))); return new Response('ok'); }
    if (p === '/done') { done = f.screens ? null : ((await q.json()) as typeof done); over(); return new Response('ok'); }
    if (p === '/failed') { over(await q.text()); return new Response('ok'); }
    return new Response('', { status: 204 });
  },
});
const { page, close } = await launch({ width: 800, height: 600 }), errors = relay(page, true);
try {
  const watch = setInterval(() => { if (errors.length) over(errors[0]); else if (++idle > 300) over('the page stopped answering'); }, 1000);
  try { await page.goto(`http://localhost:${server.port}/${DOWNTOWN ? '' : `?sheet=${SHEET === SHEETS.east ? 'east' : SHEET.id}`}`); await end; } finally { clearInterval(watch); }
  await Promise.all(jobs);
} catch (e) { for (const p of ready) rmSync(`${p}.part`, { force: true }); throw e; } finally { await close(); server.stop(true); }
const publish = () => { for (const p of ready.splice(0)) renameSync(`${p}.part`, p); };
if (f.screens) { publish(); say('done'); process.exit(0); }
if (!done) throw new Error('the page sent no result');
const { file, info, names, scale } = done as { file: SignsFile; scale: number; info: Record<string, unknown>; names: unknown[] };

// richest detail per street rank that stays inside the triangle budget
const city = (await Bun.file(src).json()) as BuildingsFile; let tris = 0;
for (const d of [[2, 2, 2, 2, 2], [1, 1, 2, 2, 2], [1, 1, 1, 2, 2], [0, 1, 1, 2, 2], [1, 1, 1, 1, 2], [0, 1, 1, 1, 2], [0, 0, 1, 1, 2], [0, 0, 1, 1, 1], [0, 0, 0, 1, 1], [0, 0, 0, 0, 0]]) { file.detail = d; const g = buildSigns(city, file); tris = g.triangleCount; if (tris <= BUDGET) { g.validate("signs"); break; } }
await Bun.write(part(join(DATA, 'signs.json')), JSON.stringify(file)); publish();
for (const n of readdirSync(TEX)) { const m = new RegExp(`^${SIGN_PAGES}(\\d+)\\.webp$`).exec(n); if (m && Number(m[1]) >= file.pages.length) rmSync(join(TEX, n)); }
if (f.debug) await Bun.write(join(f.debug, 'names.json'), JSON.stringify(names));
say(`pages ${pages.join(', ')}; scale ${scale.toFixed(3)} → ${(scale * 100).toFixed(0)} px/m on the main strips; signs.json ${(Bun.file(join(DATA, 'signs.json')).size / 1e6).toFixed(2)} MB`);
say(`${file.signs.length} signs, ${file.parts!.length} pieces, ${tris} triangles at detail ${file.detail!.join('')}, ${Object.keys(file.road ?? {}).length} pictures for the signs of the streets`);
for (const [k, v] of Object.entries(info)) console.log(`  ${k}: ${JSON.stringify(v, (_, x) => (typeof x === 'number' ? Number(x.toFixed(2)) : x))}`);

if (!f.out) {
  // the table stays as it is while it names every font: the kept copy of the copyright lines (data/raw/signs) ends at the first quotation mark
  const cr = await fontCredits(), to = join(ROOT, 'docs/credits/signs.md'), old = existsSync(to) ? await Bun.file(to).text() : '';
  if (!cr.every((c) => old.includes(`| ${c.name}${c.cjk ? ' *' : ''} |`))) await Bun.write(to, `# Signs and advertising screens

All artwork (sign atlas, screens atlas, adverts, icons, ornaments) is drawn by code in \`tools/signs/\`. Invented shop names, slogans and advertised brands are fictional; phone numbers are from the 555-01xx range reserved for fiction.

Names of real businesses and streets come from map data: © OpenStreetMap contributors, Open Database Licence (ODbL) 1.0, https://www.openstreetmap.org/copyright. They are set in the open typefaces below. Chains and well-known places have the colours and the general manner of lettering of their real signs (table in \`tools/signs/brands.ts\`); no logo, emblem, mascot or drawn wordmark is reproduced. All names and trademarks belong to their owners, who have no connection with this project.

What the signs for traffic and parking say, and where, comes from the City of Toronto's by-law schedules (Municipal Code, chapter 950) and its list of red light cameras: contains information licensed under the Open Government Licence – Toronto, see streets.md.

The house numbers over the doors are the City's address points (Open Government Licence – Toronto), see businesses.md.

## Typefaces

All families are licensed under the SIL Open Font License 1.1 (https://openfontlicense.org) and were fetched from https://github.com/google/fonts. The licence text is in \`public/fonts/OFL.txt\`. Files marked * are only used while drawing the atlas and are not shipped.

| Family | Designer | Copyright | Source |
| --- | --- | --- | --- |
${cr.map((c) => `| ${c.name}${c.cjk ? ' *' : ''} | ${c.designer} | ${c.copyright.replace(/\|/g, '/').replace(/\s+/g, ' ')} | ${c.url} |`).join('\n')}
`);
}
say('done');
