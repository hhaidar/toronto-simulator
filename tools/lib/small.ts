/** Copies of pictures at a quarter of their width, for the first view of the city; src/render/late.ts fetches the large ones afterwards. */
import sharp from 'sharp';
import { existsSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

/** What late.ts asks for twice: every path below public/ that is worth a small copy. */
export const TWICE = /^(?:textures\/(?:pack\/\w+|rooms\/far\d+|signs(?:-[a-z]+)?\d+|upstairs|leaves\w*|art(?:-[a-z]+)?|market)|assets\/people\/(?!wear)\w+)\.webp$/;
/** Pictures of which the page makes textures before they have arrived. */
export const SIZED = /^(?:textures\/(?:pack\/\w+|leaves\w*|art(?:-[a-z]+)?|market|grime|screens)|assets\/people\/(?!wear)\w+)\.webp$/;
/** Pages with thousands of small pictures: of them the page asks for squares, those around the visitor first. Their sides are whole multiples of CUT. */
export const SQUARES = /^textures\/(?:signs(?:-[a-z]+)?\d+|upstairs)\.webp$/, CUT = 512;
/** Sheets with a picture of every room for the distance. They are cut into rooms: the picture, and below it its share of daylight, which the sheet keeps beside all pictures (FAR in src/world/rooms.ts). */
export const ROOMS = /^textures\/rooms\/far\d+\.webp$/;
/** These hold numbers instead of colours. */
const DATA = /_b\.webp$/, KEEP = join(tmpdir(), 'toronto-small-2');
const LIN = Float32Array.from({ length: 256 }, (_, i) => (i / 255 <= 0.04045 ? i / 255 / 12.92 : ((i / 255 + 0.055) / 1.055) ** 2.4)), RAW = Float32Array.from({ length: 256 }, (_, i) => i / 255);
const back = (v: number): number => Math.round(255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055));

/** The mean of sixteen pixels each, in linear light. `plain`: these are numbers, not colours. */
export function quarter(data: Uint8Array, W: number, H: number, plain = false): Buffer {
  const w = W >> 2, h = H >> 2, out = Buffer.alloc(w * h * 4), T = plain ? RAW : LIN;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (let c = 0; c < 4; c++) {
    let s = 0; const t = c === 3 ? RAW : T, at = (y * 4 * W + x * 4) * 4 + c; for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) s += t[data[at + (j * W + i) * 4]!]!; s /= 16; out[(y * w + x) * 4 + c] = plain || c === 3 ? Math.round(s * 255) : back(s);
  } return out;
}

/** The mean of sixteen pixels in linear light, as the graphics chip makes the smaller levels of a texture (bc.wgsl), so the small copy looks like the large picture from afar. It is seen for seconds only: from an alpha quality of 70 on, webp keeps nearly every bit of the alpha, which would take half of the file. People keep more: skin and hair get blotches otherwise, and all of them together are less than a megabyte. `mark` names the content. */
export async function smallCopy(file: string, mark: string): Promise<Uint8Array> {
  const fine = file.includes('/people/'), kept = join(KEEP, `${mark}${fine ? '-fine' : ''}.webp`); if (existsSync(kept)) return Bun.file(kept).bytes();
  const { data, info } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true }), small = await sharp(quarter(data, info.width, info.height, DATA.test(file)), { raw: { width: info.width >> 2, height: info.height >> 2, channels: 4 } }).webp({ quality: fine ? 88 : 80, alphaQuality: fine ? 85 : 69, exact: true, smartSubsample: true, effort: 5 }).toBuffer(); mkdirSync(KEEP, { recursive: true }); await Bun.write(kept, small); return small;
}

type Piece = Uint8Array | null;
/** The rooms of a sheet, two in a row, null where the sheet has no more. */
export async function roomsOf(file: string, mark: string): Promise<Piece[]> {
  return kept(`rooms-${mark}`, async () => {
    const { data, info } = await sharp(file).removeAlpha().raw().toBuffer({ resolveWithObject: true }), raw = { width: info.width, height: info.height, channels: 3 as const }, part = (left: number, top: number, width: number, height: number) => sharp(data, { raw }).extract({ left, top, width, height }).raw().toBuffer();
    return Promise.all(Array.from({ length: (info.height / 512) * 2 }, async (_, k) => {
      const c = k % 2, q = Math.floor(k / 2), [pic, share] = await Promise.all([part(c * 1024, q * 512, 1024, 512), part(2048 + c * 192, q * 96, 192, 96)]); if (pic.every((v) => v === pic[0])) return null;
      return new Uint8Array(await sharp({ create: { width: 1024, height: 608, channels: 3, background: '#000' } }).composite([{ input: pic, raw: { width: 1024, height: 512, channels: 3 }, left: 0, top: 0 }, { input: share, raw: { width: 192, height: 96, channels: 3 }, left: 0, top: 512 }]).webp({ quality: 88, smartSubsample: true, effort: 4 }).toBuffer());
    }));
  });
}
async function kept(name: string, make: () => Promise<Piece[]>): Promise<Piece[]> {
  const dir = join(KEEP, name), list = join(dir, 'list.json'); if (existsSync(list)) return Promise.all((JSON.parse(await Bun.file(list).text()) as boolean[]).map((has, k) => (has ? Bun.file(join(dir, `${k}.webp`)).bytes() : null)));
  const all = await make(); mkdirSync(dir, { recursive: true }); await Promise.all(all.map((b, k) => b && Bun.write(join(dir, `${k}.webp`), b))); await Bun.write(list, JSON.stringify(all.map((b) => !!b))); return all;
}
/** Cuts a page into squares, row by row, null where there is only one colour. The page was a webp before, so a square loses nothing that anybody could see: 42 to 44 dB. */
export async function squaresOf(file: string, mark: string): Promise<Piece[]> {
  return kept(`cut-${mark}`, async () => {
    const { data, info } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true }), W = info.width, nx = W / CUT, ny = info.height / CUT; if (nx % 1 || ny % 1) throw new Error(`${file} is ${W} x ${info.height}, not a multiple of ${CUT}`);
    return Promise.all(Array.from({ length: nx * ny }, async (_, k) => {
      const left = (k % nx) * CUT, top = Math.floor(k / nx) * CUT, at = (top * W + left) * 4; let plain = true; for (let y = 0; y < CUT && plain; y++) for (let i = at + y * W * 4, end = i + CUT * 4; i < end; i++) if (data[i] !== data[at + (i & 3)]) { plain = false; break; } if (plain) return null;
      return new Uint8Array(await sharp(data, { raw: { width: W, height: info.height, channels: 4 } }).extract({ left, top, width: CUT, height: CUT }).webp({ quality: 88, alphaQuality: 92, exact: true, smartSubsample: true, effort: 4 }).toBuffer());
    }));
  });
}
