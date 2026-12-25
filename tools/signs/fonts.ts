/**
 * The type cabinet: open-licence families used on the signs, fetched once from the google/fonts repository.
 * Latin files live in public/fonts; the 10+ MB CJK files are only needed to draw the atlas, so they stay in data/raw.
 */
import { existsSync, mkdirSync, renameSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const ROOT = resolve(import.meta.dir, '../..');
export const FONT_DIR = join(ROOT, 'public/fonts');
export const CJK_DIR = join(ROOT, 'data/raw/signs/fonts');
const BASE = 'https://raw.githubusercontent.com/google/fonts/main/ofl';
const UA = 'Mozilla/5.0 (compatible; asset-fetch/1.0)';

export interface FontDef {
  /** Family name used in canvas font strings. */ key: string;
  /** Directory below google/fonts/ofl. */ dir: string;
  file: string;
  /** CSS weight descriptor: a range for variable fonts. */ weight: string;
  stretch?: string;
  cjk?: boolean;
}

export const FONTS: FontDef[] = [
  // workhorse sans
  { key: 'archivo', dir: 'archivo', file: 'Archivo[wdth,wght].ttf', weight: '100 900', stretch: '62% 125%' },
  { key: 'mont', dir: 'montserrat', file: 'Montserrat[wght].ttf', weight: '100 900' },
  { key: 'jost', dir: 'jost', file: 'Jost[wght].ttf', weight: '100 900' },
  { key: 'oswald', dir: 'oswald', file: 'Oswald[wght].ttf', weight: '200 700' },
  { key: 'bebas', dir: 'bebasneue', file: 'BebasNeue-Regular.ttf', weight: '400' },
  { key: 'anton', dir: 'anton', file: 'Anton-Regular.ttf', weight: '400' },
  { key: 'grotesk', dir: 'spacegrotesk', file: 'SpaceGrotesk[wght].ttf', weight: '300 700' },
  { key: 'overpass', dir: 'overpass', file: 'Overpass[wght].ttf', weight: '100 900' },
  { key: 'unbounded', dir: 'unbounded', file: 'Unbounded[wght].ttf', weight: '200 900' },
  // display
  { key: 'bungee', dir: 'bungee', file: 'Bungee-Regular.ttf', weight: '400' },
  { key: 'bungeein', dir: 'bungeeinline', file: 'BungeeInline-Regular.ttf', weight: '400' },
  { key: 'righteous', dir: 'righteous', file: 'Righteous-Regular.ttf', weight: '400' },
  { key: 'fredoka', dir: 'fredoka', file: 'Fredoka[wdth,wght].ttf', weight: '300 700', stretch: '75% 125%' },
  { key: 'tiltwarp', dir: 'tiltwarp', file: 'TiltWarp[XROT,YROT].ttf', weight: '400' },
  { key: 'dela', dir: 'delagothicone', file: 'DelaGothicOne-Regular.ttf', weight: '400' },
  { key: 'limelight', dir: 'limelight', file: 'Limelight-Regular.ttf', weight: '400' },
  { key: 'poiret', dir: 'poiretone', file: 'PoiretOne-Regular.ttf', weight: '400' },
  { key: 'monoton', dir: 'monoton', file: 'Monoton-Regular.ttf', weight: '400' },
  // serif and slab
  { key: 'playfair', dir: 'playfairdisplay', file: 'PlayfairDisplay[wght].ttf', weight: '400 900' },
  { key: 'dmserif', dir: 'dmserifdisplay', file: 'DMSerifDisplay-Regular.ttf', weight: '400' },
  { key: 'abril', dir: 'abrilfatface', file: 'AbrilFatface-Regular.ttf', weight: '400' },
  { key: 'cinzel', dir: 'cinzel', file: 'Cinzel[wght].ttf', weight: '400 900' },
  { key: 'caslon', dir: 'librecaslondisplay', file: 'LibreCaslonDisplay-Regular.ttf', weight: '400' },
  { key: 'alfa', dir: 'alfaslabone', file: 'AlfaSlabOne-Regular.ttf', weight: '400' },
  { key: 'rye', dir: 'rye', file: 'Rye-Regular.ttf', weight: '400' },
  { key: 'gotisch', dir: 'grenzegotisch', file: 'GrenzeGotisch[wght].ttf', weight: '100 900' },
  // scripts
  { key: 'pacifico', dir: 'pacifico', file: 'Pacifico-Regular.ttf', weight: '400' },
  { key: 'lobster', dir: 'lobster', file: 'Lobster-Regular.ttf', weight: '400' },
  { key: 'kaushan', dir: 'kaushanscript', file: 'KaushanScript-Regular.ttf', weight: '400' },
  { key: 'oleo', dir: 'oleoscript', file: 'OleoScript-Bold.ttf', weight: '700' },
  { key: 'dafoe', dir: 'mrdafoe', file: 'MrDafoe-Regular.ttf', weight: '400' },
  { key: 'grandhotel', dir: 'grandhotel', file: 'GrandHotel-Regular.ttf', weight: '400' },
  { key: 'sacramento', dir: 'sacramento', file: 'Sacramento-Regular.ttf', weight: '400' },
  { key: 'playball', dir: 'playball', file: 'Playball-Regular.ttf', weight: '400' },
  // tube and chalk
  { key: 'tiltneon', dir: 'tiltneon', file: 'TiltNeon[XROT,YROT].ttf', weight: '400' },
  { key: 'cabinsketch', dir: 'cabinsketch', file: 'CabinSketch-Bold.ttf', weight: '700' },
  { key: 'fredericka', dir: 'frederickathegreat', file: 'FrederickatheGreat-Regular.ttf', weight: '400' },
  { key: 'amatic', dir: 'amaticsc', file: 'AmaticSC-Bold.ttf', weight: '700' },
  { key: 'caveat', dir: 'caveatbrush', file: 'CaveatBrush-Regular.ttf', weight: '400' },
  // Chinese
  { key: 'tcsans', dir: 'notosanstc', file: 'NotoSansTC[wght].ttf', weight: '100 900', cjk: true },
  { key: 'tcserif', dir: 'notoseriftc', file: 'NotoSerifTC[wght].ttf', weight: '200 900', cjk: true },
  { key: 'tckai', dir: 'lxgwwenkaitc', file: 'LXGWWenKaiTC-Bold.ttf', weight: '700', cjk: true },
];

export const fontPath = (f: FontDef) => join(f.cjk ? CJK_DIR : FONT_DIR, f.file);

async function get(url: string): Promise<Uint8Array> {
  for (let i = 0; ; i++) {
    const r = await fetch(url, { headers: { 'user-agent': UA } }).catch((e: Error) => e);
    if (r instanceof Response && r.ok) return new Uint8Array(await r.arrayBuffer());
    if (i >= 3) throw new Error(`cannot fetch ${url}: ${r instanceof Response ? r.status : r.message}`);
    await Bun.sleep(600 * (i + 1));
  }
}

/** Download whatever is missing. Returns the number of files fetched. */
export async function ensureFonts(): Promise<number> {
  mkdirSync(FONT_DIR, { recursive: true }); mkdirSync(CJK_DIR, { recursive: true });
  const todo = FONTS.filter((f) => !existsSync(fontPath(f)));
  for (let i = 0; i < todo.length; i += 6)
    await Promise.all(todo.slice(i, i + 6).map(async (f) => {
      const data = await get(`${BASE}/${f.dir}/${encodeURIComponent(f.file)}`), p = fontPath(f);
      writeFileSync(`${p}.part`, data); renameSync(`${p}.part`, p);
    }));
  return todo.length;
}

/** Family, designer and copyright line of every font, read from the repository's own METADATA.pb (cached). */
export async function fontCredits(): Promise<{ name: string; designer: string; copyright: string; file: string; url: string; cjk: boolean }[]> {
  const cache = join(ROOT, 'data/raw/signs/font-credits.json');
  if (existsSync(cache)) {
    const c = await Bun.file(cache).json();
    if (FONTS.every((f) => c.some((x: { file: string }) => x.file === f.file))) return c.filter((x: { file: string }) => FONTS.some((f) => f.file === x.file));
  }
  const out = [];
  for (const f of FONTS) {
    const t = new TextDecoder().decode(await get(`${BASE}/${f.dir}/METADATA.pb`));
    const one = (k: string) => (t.match(new RegExp(`${k}: "((?:[^"\\\\]|\\\\.)*)"`))?.[1] ?? '').replace(/\\(.)/g, '$1');
    if (one('license') !== 'OFL') throw new Error(`${f.dir} is not under the OFL`);
    out.push({ name: one('name'), designer: one('designer'), copyright: one('copyright'), file: f.file, url: `https://github.com/google/fonts/tree/main/ofl/${f.dir}`, cjk: !!f.cjk });
  }
  writeFileSync(cache, JSON.stringify(out, null, 1));
  return out;
}

if (import.meta.main) console.log(`fetched ${await ensureFonts()} of ${FONTS.length} fonts`, (await fontCredits()).length, 'credits');
