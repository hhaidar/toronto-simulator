/**
 * Photographic surface layers used only inside the rooms (floors, veneers, fabrics, tiles). Same packing as the street
 * layers: colour image + (normal xy, roughness) image, kept with the raw downloads because only the rendered rooms ship.
 */
import { existsSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { fetchMaps, pool, RAW, type SourceId } from '../fetch.ts';
import { mean, plane, readData, readGray, readRgb, resize, resizeRgb, to8 } from '../lib/img.ts';

export interface InteriorLayer { src: SourceId; metres: number }
export const INTERIOR_LAYERS = {
  oak_strip: { src: 'acg:WoodFloor051', metres: 1.8 },
  oak_pale: { src: 'acg:WoodFloor039', metres: 1.9 },
  oak_dark: { src: 'acg:WoodFloor041', metres: 1.9 },
  chevron: { src: 'acg:WoodFloor052', metres: 1.8 },
  herringbone: { src: 'acg:WoodFloor014', metres: 2 },
  carpet: { src: 'acg:Carpet012', metres: 0.8 },
  carpet_loop: { src: 'acg:Carpet016', metres: 1.7 },
  terrazzo: { src: 'acg:Terrazzo013', metres: 0.9 },
  terrazzo_fine: { src: 'acg:Terrazzo001', metres: 1 },
  tile_square: { src: 'acg:Tiles107', metres: 0.8 },
  ceiling_tile: { src: 'acg:OfficeCeiling001', metres: 3.66 },
  travertine: { src: 'acg:Travertine009', metres: 1.2 },
  moss: { src: 'acg:Moss002', metres: 0.9 },
  fabric: { src: 'acg:Fabric030', metres: 0.5 },
  tweed: { src: 'acg:Fabric061', metres: 0.4 },
  velvet: { src: 'acg:Fabric023', metres: 0.7 },
  leather: { src: 'acg:Leather037', metres: 0.5 },
  veneer: { src: 'acg:Wood058', metres: 0.9 },
  wood_grey: { src: 'acg:Wood049', metres: 1 },
  walnut: { src: 'acg:Wood060', metres: 1.1 },
  walnut_dark: { src: 'acg:Wood027', metres: 1.1 },
  cherry: { src: 'acg:Wood026', metres: 1.1 },
  maple: { src: 'acg:Wood094', metres: 1 },
  wicker: { src: 'acg:Wicker010A', metres: 0.3 },
} as const satisfies Record<string, InteriorLayer>;
export type InteriorLayerName = keyof typeof INTERIOR_LAYERS;

export const LAYER_DIR = join(RAW, 'interior_layers');
export interface LayerMeta { metres: number; mean: [number, number, number]; rough: number }

/** Prepares every layer once and returns the metadata the room renderer needs. */
export async function prepareLayers(): Promise<Record<string, LayerMeta>> {
  mkdirSync(LAYER_DIR, { recursive: true });
  const metaFile = join(LAYER_DIR, 'meta.json');
  const meta = existsSync(metaFile) ? ((await Bun.file(metaFile).json()) as Record<string, LayerMeta>) : {};
  const S = 1024;
  await pool(Object.entries(INTERIOR_LAYERS), 4, async ([name, def]) => {
    if (meta[name] && existsSync(join(LAYER_DIR, `${name}_n.png`))) { meta[name]!.metres = def.metres; return; }
    const m = await fetchMaps(def.src, '2k');
    const c = resizeRgb(await readRgb(m.color), S, S);
    const n = m.normal ? resizeRgb(await readData(m.normal), S, S) : undefined;
    const r = m.rough ? resize(await readGray(m.rough), S, S) : { ...plane(S, S), d: new Float32Array(S * S).fill(0.6) };
    await to8(S, S, c.r, c.g, c.b, true).png({ compressionLevel: 3 }).toFile(join(LAYER_DIR, `${name}_c.png`));
    await to8(S, S, n?.r ?? new Float32Array(S * S).fill(0.5), n?.g ?? new Float32Array(S * S).fill(0.5), r.d).png({ compressionLevel: 3 }).toFile(join(LAYER_DIR, `${name}_n.png`));
    meta[name] = { metres: def.metres, mean: [mean(c.r), mean(c.g), mean(c.b)], rough: mean(r.d) };
  });
  await Bun.write(metaFile, JSON.stringify(meta, null, 1));
  return meta;
}
if (import.meta.main) console.log(await prepareLayers());
