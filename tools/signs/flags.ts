/**
 * The flags of the city on one sheet: 512 × 256 pixels each, in the order of FLAG_KINDS, four in a row (each stretched to that shape; src/shared/flags.ts knows how long it really is).
 *   bun tools/signs/flags.ts      paints public/textures/flags.webp
 * Canada, the provinces and territories, Toronto and a few more are public domain drawings from Wikimedia Commons, kept in data/raw/flags (docs/credits/flags.md). The rest is drawn below.
 * Three nations' flags in front of City Hall carry artwork that is not free: they are drawn anew and simpler, in the right colours and order, without the lettering.
 */
import { existsSync, mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import sharp, { type OverlayOptions } from 'sharp';
import { FLAG_KINDS, type FlagKind } from '../../src/shared/flags.ts';

const ROOT = resolve(import.meta.dir, '../..'), RAW = join(ROOT, 'data/raw/flags'), OUT = join(ROOT, 'public/textures/flags.webp'), W = 512, H = 256, COLS = 4;
const COMMONS: Partial<Record<FlagKind, string>> = {
  canada: 'Flag of Canada', toronto: 'Flag of Toronto, Canada', ontario: 'Flag of Ontario', quebec: 'Flag of Quebec', nova_scotia: 'Flag of Nova Scotia', new_brunswick: 'Flag of New Brunswick', manitoba: 'Flag of Manitoba',
  british_columbia: 'Flag of British Columbia', prince_edward_island: 'Flag of Prince Edward Island', saskatchewan: 'Flag of Saskatchewan', alberta: 'Flag of Alberta', newfoundland: 'Flag of Newfoundland and Labrador',
  northwest_territories: 'Flag of the Northwest Territories', yukon: 'Flag of Yukon', nunavut: 'Flag of Nunavut', haudenosaunee: 'Flag of the Iroquois Confederacy', metis: 'Metis Blue', italy: 'Flag of Italy',
};
const bars = (...c: string[]): string => c.map((q, i) => `<rect x="${(i * 100) / c.length}" width="${100 / c.length + 0.2}" height="100" fill="${q}"/>`).join(''), rows = (...c: string[]): string => c.map((q, i) => `<rect y="${(i * 100) / c.length}" width="100" height="${100 / c.length + 0.2}" fill="${q}"/>`).join('');
const star = (x: number, y: number, rx: number, ry: number): string => `<polygon fill="#fff" points="${Array.from({ length: 10 }, (_, i) => { const a = (i * Math.PI) / 5, r = i % 2 ? 0.382 : 1; return `${(x + Math.sin(a) * r * rx).toFixed(2)},${(y - Math.cos(a) * r * ry).toFixed(2)}`; }).join(' ')}"/>`;
const svg = (box: string, body: string): Buffer => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W * 2}" height="${H * 2}" viewBox="${box}" preserveAspectRatio="none">${body}</svg>`);
const flame = (x: number, y: number, s: number): string => `<path transform="translate(${x} ${y}) scale(${s})" fill="#d8474b" d="M0 10C-7 9-9 3-6-2-5 1-4 1-3 0-5-6-1-9 1-13 1-8 6-6 6-1 7-2 7-3 7-5 11 1 9 9 0 10Z"/><path transform="translate(${x} ${y + s * 2}) scale(${s * 0.5})" fill="#fff" d="M0 14C-5 12-5 6-1 0 1 5 5 8 0 14Z"/>`;
const figure = (x: number, y: number, a: number, flip: number): string => `<g transform="translate(${x} ${y}) rotate(${a}) scale(${flip} 1)"><path fill="#d6a02c" d="M-3 12L-5 21-9 24-1 24 0 14 4 14 5 24 11 24 8 20 8 12ZM-15-6L-19-10-17-3ZM14-9L19-13 16-4Z"/><path fill="#04696b" d="M-7-13C-6-19 6-19 8-13L16-8 14-1 8-2 9 13C4 16-5 16-8 12L-7-1-15-1-15-7Z"/><ellipse cy="-11" rx="4.2" ry="4.6" fill="#d6a02c"/><path d="M-6 6Q0 11 8 5" stroke="#fff" stroke-width="1.6" fill="none"/></g>`;
const belt = (y: number, h: number): string => `<rect y="${y}" width="200" height="${h}" fill="#2b2a78"/>` + Array.from({ length: 13 }, (_, i) => (i === 6 ? '' : `<rect x="${8 + i * 15}" y="${y}" width="2.4" height="${h}" fill="#eef"/>`)).join('') + `<path fill="#eef" d="M84 ${y + 8}h22v-3h6v6H84ZM114 ${y + 7.5}l3-3.5 3 3.5-3 3.5Z"/>`;
const DRAWN: Partial<Record<FlagKind, Buffer>> = {
  france: svg('0 0 100 100', bars('#002654', '#fff', '#ce1126')), germany: svg('0 0 100 100', rows('#111', '#d00', '#ffce00')), japan: svg('0 0 150 100', '<rect width="150" height="100" fill="#fff"/><circle cx="75" cy="50" r="30" fill="#bc002d"/>'),
  united_kingdom: svg('0 0 60 30', '<clipPath id="t"><path d="M30 15h30v15zv15h-30zh-30v-15zv-15h30z"/></clipPath><path d="M0 0v30h60v-30z" fill="#012169"/><path d="M0 0L60 30M60 0L0 30" stroke="#fff" stroke-width="6"/><path d="M0 0L60 30M60 0L0 30" clip-path="url(#t)" stroke="#c8102e" stroke-width="4"/><path d="M30 0v30M0 15h60" stroke="#fff" stroke-width="10"/><path d="M30 0v30M0 15h60" stroke="#c8102e" stroke-width="6"/>'),
  united_states: svg('0 0 190 100', Array.from({ length: 13 }, (_, i) => `<rect y="${(i * 100) / 13}" width="190" height="7.8" fill="${i % 2 ? '#fff' : '#b22234'}"/>`).join('') + '<rect width="76" height="53.85" fill="#3c3b6e"/>' + Array.from({ length: 9 }, (_, j) => Array.from({ length: j % 2 ? 5 : 6 }, (_, i) => star(6.33 + i * 12.67 + (j % 2 ? 6.33 : 0), 5.4 + j * 5.38, 3.08, 3.08)).join('')).join('')),
  windsock: svg('0 0 100 100', bars('#e8601a', '#fafafa', '#e8601a', '#fafafa', '#e8601a')),
  // an eagle, three fires, a pipe tomahawk
  mississaugas: svg('0 0 200 100', '<rect width="200" height="100" fill="#fcfcfb"/><circle cx="100" cy="50" r="40" fill="none" stroke="#2a93cf" stroke-width="4.4" stroke-dasharray="3.1 1.7" opacity=".85"/><circle cx="58" cy="31" r="9" fill="#fcfcfb"/><circle cx="142" cy="31" r="9" fill="#fcfcfb"/>' + flame(100, 21, 0.9) + flame(77, 64, 0.85) + flame(123, 64, 0.85)
    + '<path fill="#17130f" d="M50 24C60 27 72 29 84 31 91 32 96 35 101 38 109 32 122 29 134 29L150 25 143 33 146 34 139 39 141 41 131 45 132 47 121 49 112 53 103 60 93 60 86 51C78 49 72 46 68 43L70 41 60 38 63 36 54 32 58 31Z"/><path fill="#fff" stroke="#17130f" stroke-width=".7" d="M100 39C102 34 109 33 112 37L116 40 111 42C109 46 103 46 100 44ZM90 58L84 70 90 69 94 72 99 69 104 70 101 59Z"/><path fill="#d9a520" d="M112 38l5 2-4 2Z"/><path d="M86 79L114 73" stroke="#17130f" stroke-width="1.8"/><path fill="#17130f" d="M112 69l4-1 2 9-5 0Z"/>'),
  // the wampum belt of the hatchet above, two rows below; a ring of sweetgrass with sky, water and the beaver on its lodge, a canoe
  wendat: svg('0 0 200 130', '<rect width="200" height="130" fill="#fdfdfc"/>' + belt(0, 16) + [0, 1, 2, 3].map((i) => `<rect y="${112 + i * 4.6}" width="200" height="2.9" fill="#2b2a78"/>`).join('') + '<clipPath id="r"><circle cx="100" cy="57" r="31"/></clipPath><g clip-path="url(#r)"><rect x="60" y="20" width="80" height="80" fill="#bfe2f4"/><rect x="60" y="66" width="80" height="30" fill="#1f5fb0"/><path d="M60 67q10-3 20 0t20 0 20 0 20 0" stroke="#9cc9ee" stroke-width="2" fill="none"/><path d="M78 74q10-14 22-14t23 14Z" fill="#6b3f22"/><path d="M84 71l30-6M88 66l28 7" stroke="#2f1a0e" stroke-width="1.6"/><path d="M91 60c0-9 8-12 14-10 5-1 9 3 7 7l2 3H92Z" fill="#4a2d1a"/><path d="M86 38q3-3 5 0 3-3 5 0M99 42q3-3 5 0 3-3 5 0M107 34q3-3 5 0 3-3 5 0" stroke="#222" stroke-width="1.5" fill="none"/></g><circle cx="100" cy="57" r="33" fill="none" stroke="#a9ab4a" stroke-width="4.6"/><circle cx="100" cy="57" r="33" fill="none" stroke="#6f7a2c" stroke-width="4.6" stroke-dasharray="1.2 3.4"/><path d="M83 22l13 9M117 22l-13 9" stroke="#b58a55" stroke-width="6" stroke-linecap="round"/><path d="M67 93q33 6 66 0 1 12-8 13H75q-9-1-8-13Z" fill="#b8682f"/><path d="M80 100h4M92 101h5M104 101h5M116 100h4" stroke="#f0c890" stroke-width="3"/>'),
  // four people of the four regions in a circle; the space between them is a maple leaf
  inuit: svg('0 0 200 100', '<rect width="200" height="100" fill="#fdfdfc"/><g transform="translate(100 46) scale(.86) translate(-100 -46)">' + figure(82, 27, 14, -1) + figure(118, 27, -14, 1) + figure(79, 63, -10, -1) + figure(121, 63, 10, 1) + '</g><rect x="74" y="89" width="52" height="2.6" fill="#04696b" opacity=".9"/><rect x="72" y="93.5" width="56" height="2" fill="#d6a02c" opacity=".9"/>'),
};

/** Dyed cloth is never as glaring as a screen: pure red becomes the red of a flag, white stays white. */
const DYE: [[number, number, number], [number, number, number], [number, number, number]] = [[0.85, 0.075, 0.075], [0.075, 0.9, 0.025], [0.1, 0.02, 0.88]];

async function drawing(k: FlagKind): Promise<Buffer | string> {
  const own = DRAWN[k]; if (own) return own; const file = join(RAW, `${k}.png`), name = COMMONS[k]; if (existsSync(file)) return file; if (!name) throw new Error(`no drawing of ${k}`); mkdirSync(RAW, { recursive: true });
  const r = await fetch(`https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(name)}.svg?width=1280`, { headers: { 'user-agent': 'Mozilla/5.0 (compatible; city-model-research/1.0)' } }); if (!r.ok || !/image/.test(r.headers.get('content-type') ?? '')) throw new Error(`${name}: ${r.status}`);
  await Bun.write(file, await r.arrayBuffer()); await new Promise((q) => setTimeout(q, 1500)); return file;
}

const parts: OverlayOptions[] = []; for (const [i, k] of FLAG_KINDS.entries()) parts.push({ input: await sharp(await drawing(k)).resize(W, H, { fit: 'fill' }).flatten({ background: '#fff' }).recomb(DYE).png().toBuffer(), left: (i % COLS) * W, top: Math.floor(i / COLS) * H });
const r = await sharp({ create: { width: W * COLS, height: H * Math.ceil(FLAG_KINDS.length / COLS), channels: 3, background: '#fff' } }).composite(parts).webp({ quality: 86, smartSubsample: true, effort: 5 }).toFile(OUT);
console.log(`${FLAG_KINDS.length} flags, ${r.width} × ${r.height}, ${(r.size / 1000).toFixed(0)} kB`);
