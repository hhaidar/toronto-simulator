/** Brings everybody's colours to the graphics chip: the sheet with the parts of all pictures, and the table of colours that looks.wgsl reads. Without the files everybody stays as photographed. */
import { ask } from '../shared/ask.ts';
import { at } from '../shared/at.ts';
import * as pc from 'playcanvas';
import { Looks, paintTable, wornOf, type Worn } from './looks.ts';
import type { PeopleAssets } from './people-assets.ts';
import { levelsOf, type Packer } from '../render/bc.ts';
import { tex2D } from '../render/gpu.ts';

/** Edge of one small picture on the sheet, and how many are in a row, as in tools/people/wear.ts. */ const EDGE = 256, ROW = 8;
export interface Wear { sheet: ImageBitmap; worn: Record<string, Worn> }
export interface Wardrobe { looks: Looks; tex: pc.Texture; paint: pc.Texture }

/** `dir` as in the repository: a finished build gives every file a marked name, so each one is looked up by itself. `picture` does that on its own. */
export async function loadWear(dir: string, picture: (url: string) => Promise<ImageBitmap | null | undefined>): Promise<Wear | null> {
  try { const [sheet, r] = await Promise.all([picture(`${dir}wear.webp`), ask(at(`${dir}wear.json`))]); return sheet && r.ok ? { sheet, worn: (await r.json()) as Record<string, Worn> } : null; } catch (err) { console.warn('everybody wears what they were photographed in:', err); return null; }
}
export function wardrobe(pack: Packer, a: PeopleAssets, wear: Wear | null): Wardrobe {
  const tiles = a.tiles?.slice(), worn = (wear ? wornOf(a, wear.worn) : a.colorUrls.map(() => undefined)).map((w) => (tiles && w?.paint ? { ...w, paint: [w.paint[0], w.paint[1], w.paint[2], tiles.push(w.paint[3], w.paint[3] + 1) - 2] as Worn['paint'] } : w)), /** painted faces come after the pictures */ n = worn.reduce((m, w) => Math.max(m, w?.paint ? w.paint[3] + 2 : 0), a.colorUrls.length), edge = wear ? EDGE : 4, tex = pack.array('wear', edge, edge, n, levelsOf(edge, edge), 'colour', { wrap: true, aniso: 4 });
  if (wear) { const src = pack.sheet(wear.sheet); for (let i = 0; i < n; i++) { const k = tiles?.[i] ?? i; pack.colour(src, [(k % ROW) * EDGE, Math.floor(k / ROW) * EDGE, EDGE, EDGE], tex, i); if (i % 16 === 15) pack.flush(); } pack.flush(src); wear.sheet.close(); }
  const table = paintTable(worn), paint = tex2D(pack.device, 'paint', table.length / 4, 1, pc.PIXELFORMAT_RGBA16F, { filter: false }); (paint.lock() as Uint16Array).set(Uint16Array.from(table, (v) => pc.FloatPacking.float2Half(v))); paint.unlock(); return { looks: new Looks(a.people, worn), tex, paint };
}
