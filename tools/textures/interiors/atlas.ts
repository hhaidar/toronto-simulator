/**
 * Puts the sixteen traced rooms together: public/textures/interiors.webp (4×4 cells) and interiors.json.
 *   bun tools/textures/interiors/atlas.ts [--render] [--spp 1500] [--quality 92] [--rooms cafe,bar]
 * Without --render the films kept by render.ts are used. Rooms are developed one after the other to keep memory low.
 */
import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import sharp from 'sharp';
import { flags } from '../../lib/browser.ts';
import { CELLS } from './cells.ts';
import { denoise } from './denoise.ts';
import { develop, exposure } from './develop.ts';
import { FILMS, renderRooms } from './render.ts';

const root = resolve(import.meta.dir, '../../..'), CELL = 1024, N = CELL * 4;
const { f } = flags(), quality = Number(f.quality ?? 92), only = f.rooms?.split(',');
if (f.render === 'true') await renderRooms(only ?? CELLS.map((c) => c.room), { shots: [{ id: 'a', size: CELL, spp: Number(f.spp ?? 1500), hide: 0 }], keep: true });
for (const c of CELLS) if (!existsSync(join(FILMS, `${c.room}.f32`))) throw new Error(`no film for ${c.room}: run with --render`);

const lin = Float32Array.from({ length: 256 }, (_, i) => { const v = i / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
const all = new Uint8Array(N * N * 3), cells: { kind: string; depth: number; width: number; height: number; mean: number[] }[] = [], spps: number[] = [];
for (const [i, c] of CELLS.entries()) {
  const info = (await Bun.file(join(FILMS, `${c.room}.json`)).json()) as { size: number; ev: number; spp: number; room: [number, number, number] };
  const film = new Float32Array(await Bun.file(join(FILMS, `${c.room}.f32`)).arrayBuffer());
  const clean = f.raw === 'true' ? film : denoise(film, info.size, { room: info.room }); let rgb: Uint8Array = develop(clean, info.size, exposure(clean, info.size, info.ev));
  if (info.size !== CELL) rgb = await sharp(rgb, { raw: { width: info.size, height: info.size, channels: 3 } }).resize(CELL, CELL, { kernel: 'lanczos3' }).removeAlpha().raw().toBuffer();
  if (rgb.length !== CELL * CELL * 3) throw new Error(`${c.room}: ${rgb.length} bytes instead of ${CELL * CELL * 3}`);
  const x0 = (i % 4) * CELL, y0 = Math.floor(i / 4) * CELL, sum = [0, 0, 0];
  for (let y = 0; y < CELL; y++) all.set(rgb.subarray(y * CELL * 3, (y + 1) * CELL * 3), ((y0 + y) * N + x0) * 3);
  for (let p = 0; p < rgb.length; p += 3) for (let k = 0; k < 3; k++) sum[k]! += lin[rgb[p + k]!]!;
  cells.push({ kind: c.kind, depth: info.room[2], width: info.room[0], height: info.room[1], /* linear mean radiance */ mean: sum.map((v) => Number((v / CELL / CELL).toFixed(4))) }); spps.push(info.spp);
}
const out = join(root, 'public/textures/interiors.webp'), im = () => sharp(all, { raw: { width: N, height: N, channels: 3 } });
const webp = await im().webp({ quality, effort: 5, smartSubsample: true }).toBuffer();

// read the encoded file back and compare it with what went in, so a mix-up of channels or cells can never be published
const back = await sharp(webp).removeAlpha().raw().toBuffer(); if (back.length !== all.length) throw new Error(`atlas decodes to ${back.length} bytes`);
let err = 0; for (let p = 0; p < all.length; p += 7) err += (back[p]! - all[p]!) ** 2;
const psnr = 10 * Math.log10(255 ** 2 / (err / Math.ceil(all.length / 7))); if (psnr < 30) throw new Error(`atlas does not match the rooms: ${psnr.toFixed(1)} dB`);
await Bun.write(out, webp);
await Bun.write(join(root, 'public/textures/interiors.json'), JSON.stringify({ size: N, cols: 4, rows: 4, cells }, null, 1) + '\n');
if (f.png) await im().png().toFile(resolve(f.png));
console.log(`interiors.webp ${(webp.length / 1e6).toFixed(2)} MB, quality ${quality}, ${psnr.toFixed(1)} dB against the rooms, ${spps.join('/')} samples per pixel`);
