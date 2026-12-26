/**
 * Packs the photographic PBR maps into the two texture arrays the renderer samples:
 *   A = colour rgb + height, B = normal xy + roughness + ambient occlusion.
 * Run after tools/textures: `bun run textures:pack`.
 */
import sharp from 'sharp';
import { existsSync, mkdirSync } from 'node:fs';
import { TEX_LAYERS } from '../src/core/materials.ts';

const SRC = 'public/textures/pbr', OUT = 'public/textures/pack';
mkdirSync(OUT, { recursive: true });
const size = (await Bun.file('public/textures/manifest.json').json()).size as number;
const raw = (f: string) => sharp(f).resize(size, size).removeAlpha().toColourspace('srgb').raw().toBuffer();
let bytes = 0;
await Promise.all(TEX_LAYERS.map(async (name) => {
  if (!['c', 'n', 'h'].every((s) => existsSync(`${SRC}/${name}_${s}.webp`))) { console.warn(`missing maps for ${name}`); return; }
  const [c, n, h] = await Promise.all([raw(`${SRC}/${name}_c.webp`), raw(`${SRC}/${name}_n.webp`), raw(`${SRC}/${name}_h.webp`)]) as [Buffer, Buffer, Buffer];
  const A = Buffer.alloc(size * size * 4), B = Buffer.alloc(size * size * 4);
  for (let i = 0; i < size * size; i++) {
    A[i * 4] = c[i * 3]!; A[i * 4 + 1] = c[i * 3 + 1]!; A[i * 4 + 2] = c[i * 3 + 2]!; A[i * 4 + 3] = Math.max(1, h[i * 3]!);
    B[i * 4] = n[i * 3]!; B[i * 4 + 1] = n[i * 3 + 1]!; B[i * 4 + 2] = n[i * 3 + 2]!; B[i * 4 + 3] = Math.max(1, h[i * 3 + 1]!);
  }
  const img = (b: Buffer) => sharp(b, { raw: { width: size, height: size, channels: 4 } });
  const a = await img(A).webp({ quality: 84, alphaQuality: 70, effort: 5 }).toFile(`${OUT}/${name}_a.webp`);
  const b = await img(B).webp({ quality: 88, alphaQuality: 70, /* from 75 on the shade in the joints is kept nearly bit by bit, a quarter of the file for one part in a hundred */ effort: 5, smartSubsample: true }).toFile(`${OUT}/${name}_b.webp`);
  bytes += a.size + b.size;
}));
console.log(`packed ${TEX_LAYERS.length} layers, ${(bytes / 1e6).toFixed(1)} MB`);
