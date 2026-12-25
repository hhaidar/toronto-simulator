/**
 * Typefaces for the street art, posters and banners: the ones of the shop signs plus these. Fetched once from google/fonts into public/fonts,
 * only used while drawing, never shipped.
 */
import { existsSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { FONT_DIR, FONTS, type FontDef } from '../signs/fonts.ts';

const BASE = 'https://raw.githubusercontent.com/google/fonts/main/ofl', UA = 'Mozilla/5.0 (compatible; asset-fetch/1.0)';
const one = (key: string, dir: string, file: string): FontDef => ({ key, dir, file: `${file}.ttf`, weight: '400' });
export const EXTRA_FONTS: FontDef[] = [
  one('modak', 'modak', 'Modak-Regular'), one('chango', 'chango', 'Chango-Regular'), one('titan', 'titanone', 'TitanOne-Regular'), one('bowlby', 'bowlbyonesc', 'BowlbyOneSC-Regular'), one('rubikmono', 'rubikmonoone', 'RubikMonoOne-Regular'), one('bangers', 'bangers', 'Bangers-Regular'),
  one('sedgwick', 'sedgwickavedisplay', 'SedgwickAveDisplay-Regular'), one('knewave', 'knewave', 'Knewave-Regular'), one('protest', 'protestrevolution', 'ProtestRevolution-Regular'), one('grace', 'coveredbyyourgrace', 'CoveredByYourGrace'), one('reenie', 'reeniebeanie', 'ReenieBeanie'),
];
export const ART_FONTS: FontDef[] = [...FONTS.filter((f) => !f.cjk), ...EXTRA_FONTS];

async function get(path: string): Promise<Uint8Array<ArrayBuffer>> {
  for (let i = 0; ; i++) { const r = await fetch(`${BASE}/${path}`, { headers: { 'user-agent': UA } }).catch((e: Error) => e); if (r instanceof Response && r.ok) return new Uint8Array(await r.arrayBuffer()); if (i >= 2) throw new Error(`cannot fetch ${path}: ${r instanceof Response ? r.status : r.message}`); await Bun.sleep(600 * (i + 1)); }
}
/** Fetches what is missing and returns a credits line for every extra face, read from the repository's own metadata. */
export async function ensureArtFonts(): Promise<string[]> {
  const rows: string[] = [];
  for (const f of EXTRA_FONTS) {
    const p = join(FONT_DIR, f.file); if (!existsSync(p)) { const d = await get(`${f.dir}/${f.file}`); if (d[0] !== 0 || d[1] !== 1) throw new Error(`${f.file} is not a TrueType file`); writeFileSync(`${p}.part`, d); renameSync(`${p}.part`, p); }
    const t = new TextDecoder().decode(await get(`${f.dir}/METADATA.pb`)), q = (k: string) => (t.match(new RegExp(`${k}: "((?:[^"\\\\]|\\\\.)*)"`))?.[1] ?? '').replace(/\\(.)/g, '$1').replace(/\|/g, '/'); if (q('license') !== 'OFL') throw new Error(`${f.dir} is not under the OFL`);
    rows.push(`| ${q('name')} | ${q('designer')} | ${q('copyright')} | https://github.com/google/fonts/tree/main/ofl/${f.dir} |`);
  }
  return rows;
}
if (import.meta.main) console.log((await ensureArtFonts()).join('\n'));
