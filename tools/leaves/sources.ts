/**
 * Fetches the CC0 leaf scans used by the foliage atlas and cuts them into single-leaf sprites.
 * Sources and licences are listed in docs/credits/props.md.
 */
import { existsSync, mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import sharp from 'sharp';

const RAW = resolve(import.meta.dir, '../../data/raw/props');
const UA = { 'user-agent': 'Mozilla/5.0 (compatible; asset-fetch)' };

/** One leaf: premultiplied linear RGBA mip chain, petiole at the bottom centre, tip at the top. */
export interface Sprite {
  name: string;
  mips: { w: number; h: number; d: Float32Array }[];
  /** Mean linear colour of the opaque part. */
  mean: [number, number, number];
  /** Petiole position as a fraction of the width. */
  base: number;
  /** width / height. */
  aspect: number;
}

type Stem = 'down' | 'left' | 'right';
/** Where the petiole points in each scan, and which cut-outs to skip (torn by the page edge or too eaten). */
const ACG: Record<string, { stem: Stem; skip?: number[] }> = {
  LeafSet001: { stem: 'down' }, LeafSet002: { stem: 'down' }, LeafSet004: { stem: 'down' }, LeafSet006: { stem: 'left', skip: [1] },
  LeafSet007: { stem: 'left' }, LeafSet008: { stem: 'left' }, LeafSet009: { stem: 'down' }, LeafSet010: { stem: 'down' },
  LeafSet014: { stem: 'down' }, LeafSet022: { stem: 'down' }, LeafSet024: { stem: 'down' }, LeafSet025: { stem: 'down' },
  LeafSet027: { stem: 'down' }, LeafSet028: { stem: 'left' }, LeafSet029: { stem: 'left' }, LeafSet030: { stem: 'right' },
};
/** Needle shoots; the skipped cut-outs are bark, bare sticks and loose needles. */
const POLY: Record<'fir' | 'pine', { diff: string; alpha: string; skip: number[] }> = {
  fir: { diff: 'fir_tree_01/fir_tree_01_twig_diff_2k.png', alpha: 'fir_tree_01/fir_tree_01_twig_alpha_2k.png', skip: [0, 6] },
  pine: { diff: 'pine_tree_01/pine_tree_01_twig_diff_2k.png', alpha: 'pine_tree_01/pine_tree_01_twig_alpha_2k.png', skip: [0, 3] },
};

export const toLin = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
export const toSrgb = (v: number) => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);
const LIN = Float32Array.from({ length: 256 }, (_, i) => toLin(i / 255));

async function download(url: string, file: string): Promise<void> {
  if (existsSync(file)) return;
  const r = await fetch(url, { headers: UA });
  if (!r.ok) throw new Error(`${r.status} ${url}`);
  await Bun.write(file, r);
}

export async function ensureSources(): Promise<void> {
  for (const id of Object.keys(ACG)) {
    const dir = join(RAW, 'acg1k', id);
    if (existsSync(join(dir, `${id}_1K-JPG_Color.jpg`))) continue;
    mkdirSync(dir, { recursive: true });
    const zip = join(RAW, 'acg1k', `${id}.zip`);
    await download(`https://ambientcg.com/get?file=${id}_1K-JPG.zip`, zip);
    const p = Bun.spawnSync(['unzip', '-qo', zip, '-d', dir]);
    if (p.exitCode) throw new Error(`unzip ${id} failed`);
  }
  mkdirSync(join(RAW, 'ph'), { recursive: true });
  for (const [k, v] of Object.entries(POLY)) {
    await download(`https://dl.polyhaven.org/file/ph-assets/Models/png/2k/${v.diff}`, join(RAW, 'ph', `${k}_diff.png`));
    await download(`https://dl.polyhaven.org/file/ph-assets/Models/png/2k/${v.alpha}`, join(RAW, 'ph', `${k}_alpha.png`));
  }
}

interface Page { w: number; h: number; rgb: Uint8Array; a: Uint8Array }

async function loadPage(color: string, opacity: string): Promise<Page> {
  const c = await sharp(color).removeAlpha().toColourspace('srgb').raw({ depth: 'uchar' }).toBuffer({ resolveWithObject: true });
  const w = c.info.width, h = c.info.height;
  const o = await sharp(opacity).resize(w, h).toColourspace('b-w').raw({ depth: 'uchar' }).toBuffer({ resolveWithObject: true });
  const a = new Uint8Array(w * h), oc = o.info.channels, rgb = new Uint8Array(w * h * 3), cc = c.info.channels;
  for (let i = 0; i < w * h; i++) {
    a[i] = o.data[i * oc]!;
    for (let q = 0; q < 3; q++) rgb[i * 3 + q] = c.data[i * cc + q]!;
  }
  return { w, h, rgb, a };
}

/**
 * Connected blobs of opacity, in reading order: rows from top to bottom, left to right within a row. Rows are formed first
 * and every tie is broken, so exactly one order is possible. (Asking "same row?" pair by pair can contradict itself, and
 * then the result depends on which of the engine's sort routines happens to run.)
 */
function blobs(p: Page, minArea: number): { x0: number; y0: number; x1: number; y1: number; id: number }[] & { label: Int32Array } {
  const label = new Int32Array(p.w * p.h).fill(-1), out: any[] = [];
  const stack: number[] = [];
  for (let s = 0; s < label.length; s++) {
    if (label[s] !== -1 || p.a[s]! < 90) continue;
    const id = out.length, b = { x0: p.w, y0: p.h, x1: 0, y1: 0, id, area: 0 };
    stack.push(s); label[s] = id;
    while (stack.length) {
      const i = stack.pop()!, x = i % p.w, y = (i / p.w) | 0;
      b.area++;
      if (x < b.x0) b.x0 = x; if (x > b.x1) b.x1 = x; if (y < b.y0) b.y0 = y; if (y > b.y1) b.y1 = y;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= p.w || ny >= p.h) continue;
        const j = ny * p.w + nx;
        if (label[j] === -1 && p.a[j]! >= 90) { label[j] = id; stack.push(j); }
      }
    }
    out.push(b);
  }
  const keep = out.filter((b) => b.area >= minArea);
  const rowH = keep.length ? Math.max(...keep.map((b) => b.y1 - b.y0)) * 0.55 : 1;
  const mid = (b: { y0: number; y1: number }) => (b.y0 + b.y1) / 2;
  keep.sort((a, b) => mid(a) - mid(b) || a.x0 - b.x0 || a.id - b.id);
  let row = 0, top = keep.length ? mid(keep[0]) : 0;
  for (const b of keep) { if (mid(b) - top > rowH) { row++; top = mid(b); } b.row = row; }
  keep.sort((a, b) => a.row - b.row || a.x0 - b.x0 || a.y0 - b.y0 || a.id - b.id);
  return Object.assign(keep, { label });
}

function cut(p: Page, label: Int32Array, b: { x0: number; y0: number; x1: number; y1: number; id: number }, stem: Stem, name: string): Sprite {
  const m = 3, bw = b.x1 - b.x0 + 1 + 2 * m, bh = b.y1 - b.y0 + 1 + 2 * m;
  const W = stem === 'down' ? bw : bh, H = stem === 'down' ? bh : bw;
  const d = new Float32Array(W * H * 4);
  let sum = [0, 0, 0], n = 0;
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      // map the upright sprite back to the page
      const [sx, sy] = stem === 'down' ? [x, y] : stem === 'left' ? [H - 1 - y, x] : [y, W - 1 - x];
      const px = b.x0 - m + sx, py = b.y0 - m + sy;
      if (px < 0 || py < 0 || px >= p.w || py >= p.h) continue;
      const i = py * p.w + px;
      // soft edge pixels belong to the blob next to them
      let own = label[i] === b.id;
      if (!own && label[i] === -1) for (let q = 0; q < 4 && !own; q++) { const j = i + [1, -1, p.w, -p.w][q]!; own = label[j] === b.id; }
      if (!own) continue;
      const a = p.a[i]! / 255, o = (y * W + x) * 4;
      for (let q = 0; q < 3; q++) { const v = LIN[p.rgb[i * 3 + q]!]!; d[o + q] = v * a; if (a > 0.95) sum[q]! += v; }
      if (a > 0.95) n++;
      d[o + 3] = a;
    }
  // petiole: centre of the lowest opaque rows
  let base = 0.5;
  for (let y = H - 1; y > H * 0.7; y--) {
    let sx = 0, c = 0;
    for (let x = 0; x < W; x++) if (d[(y * W + x) * 4 + 3]! > 0.5) { sx += x; c++; }
    if (c) { base = sx / c / W; break; }
  }
  return { name, mips: pyramid(W, H, d), mean: [sum[0]! / n, sum[1]! / n, sum[2]! / n], base, aspect: W / H };
}

export function pyramid(w: number, h: number, d: Float32Array): Sprite['mips'] {
  const out = [{ w, h, d }];
  while (w > 8 && h > 8) {
    const nw = w >> 1, nh = h >> 1, s = out[out.length - 1]!, e = new Float32Array(nw * nh * 4);
    for (let y = 0; y < nh; y++) for (let x = 0; x < nw; x++) for (let q = 0; q < 4; q++)
      e[(y * nw + x) * 4 + q] = (s.d[(y * 2 * s.w + x * 2) * 4 + q]! + s.d[(y * 2 * s.w + x * 2 + 1) * 4 + q]! + s.d[((y * 2 + 1) * s.w + x * 2) * 4 + q]! + s.d[((y * 2 + 1) * s.w + x * 2 + 1) * 4 + q]!) / 4;
    out.push({ w: nw, h: nh, d: e });
    w = nw; h = nh;
  }
  return out;
}

export async function loadSprites(): Promise<Record<string, Sprite[]>> {
  const out: Record<string, Sprite[]> = {};
  for (const [id, o] of Object.entries(ACG)) {
    const dir = join(RAW, 'acg1k', id);
    const p = await loadPage(join(dir, `${id}_1K-JPG_Color.jpg`), join(dir, `${id}_1K-JPG_Opacity.jpg`));
    const bl = blobs(p, 5000);
    out[id] = bl.filter((_, i) => !o.skip?.includes(i)).map((b, i) => cut(p, bl.label, b, o.stem, `${id}#${i}`));
  }
  for (const [k, o] of Object.entries(POLY)) {
    const p = await loadPage(join(RAW, 'ph', `${k}_diff.png`), join(RAW, 'ph', `${k}_alpha.png`));
    const bl = blobs(p, 9000);
    out[k] = bl.filter((_, i) => !o.skip.includes(i)).map((b, i) => cut(p, bl.label, b, 'down', `${k}#${i}`));
  }
  return out;
}
