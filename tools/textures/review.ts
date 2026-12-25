/**
 * Contact sheet of the finished layers, lit from the upper left: a 1:1 crop beside a 4×4 repeat (to expose repetition).
 *   bun tools/textures/review.ts /abs/out.png [cols=3] [layer…]
 */
import { join, resolve } from 'node:path';
import sharp, { type OverlayOptions } from 'sharp';
import { TEX_LAYERS, type TexName } from '../../src/core/materials.ts';
import { clamp, readData, readRgb, resize, toSrgb, type Plane, type Rgb } from './lib/img.ts';

const DIR = resolve(import.meta.dir, '../../public/textures');
const [out, colsArg, ...want] = process.argv.slice(2);
const cols = Number(colsArg ?? 3), names = (want.length ? want : [...TEX_LAYERS]) as TexName[], C = 380, lab = 18;
const man = (await Bun.file(join(DIR, 'manifest.json')).json()) as { layers: Record<string, { metres: number }> };

function lit(c: Rgb, n: Rgb, h: Rgb, light = [-0.55, 0.6, 0.58]): Buffer {
  const N = c.w * c.h, o = Buffer.alloc(N * 3), ll = Math.hypot(...light), L = light.map((v) => v / ll), H = [L[0]!, L[1]!, L[2]! + 1], hl = Math.hypot(...H);
  for (let i = 0; i < N; i++) {
    const x = n.r[i]! * 2 - 1, y = n.g[i]! * 2 - 1, z = Math.sqrt(Math.max(0.02, 1 - x * x - y * y)), r = n.b[i]!, ao = h.g[i]!;
    const d = Math.max(0, x * L[0]! + y * L[1]! + z * L[2]!), nh = Math.max(0, (x * H[0]! + y * H[1]! + z * H[2]!) / hl), p = 2 / Math.max(0.002, r ** 4) - 2;
    const s = 0.04 * ((p + 2) / 8) * Math.pow(nh, p) * d, e = d * 1.25 + 0.3 * ao;
    for (const [k, a] of [c.r[i]!, c.g[i]!, c.b[i]!].entries()) o[i * 3 + k] = Math.round(255 * toSrgb(clamp(a * e + s * 1.2)));
  }
  return o;
}
const crop = (p: Rgb, x: number, y: number, s: number): Rgb => { const f = (d: Float32Array) => { const o = new Float32Array(s * s); for (let j = 0; j < s; j++) for (let i = 0; i < s; i++) o[j * s + i] = d[((y + j) % p.h) * p.w + ((x + i) % p.w)]!; return o; }; return { w: s, h: s, r: f(p.r), g: f(p.g), b: f(p.b) }; };
const small = (p: Rgb, s: number): Rgb => { const f = (d: Float32Array) => { const q = resize(d.length ? { w: p.w, h: p.h, d } as Plane : p as never, s, s); return q.d; }; return { w: s, h: s, r: f(p.r), g: f(p.g), b: f(p.b) }; };

const comps: OverlayOptions[] = [], W = C * 2 + 10;
for (const [i, name] of names.entries()) {
  const c = await readRgb(join(DIR, 'pbr', `${name}_c.webp`)), n = await readData(join(DIR, 'pbr', `${name}_n.webp`)), h = await readData(join(DIR, 'pbr', `${name}_h.webp`));
  const x = (i % cols) * W, y = Math.floor(i / cols) * (C + lab), info = { raw: { width: C, height: C, channels: 3 as const } };
  comps.push({ input: await sharp(lit(crop(c, 322, 322, C), crop(n, 322, 322, C), crop(h, 322, 322, C)), info).png().toBuffer(), left: x, top: y + lab });
  const s = C / 4, t = { raw: { width: s, height: s, channels: 3 as const } }, one = await sharp(lit(small(c, s), small(n, s), small(h, s)), t).png().toBuffer();
  for (let a = 0; a < 16; a++) comps.push({ input: one, left: x + C + 3 + (a % 4) * s, top: y + lab + Math.floor(a / 4) * s });
  comps.push({ input: Buffer.from(`<svg width="${W}" height="${lab}"><text x="4" y="13" font-family="Helvetica" font-size="12" fill="#fff">${name} ${man.layers[name]!.metres} m</text></svg>`), left: x, top: y });
}
await sharp({ create: { width: cols * W, height: Math.ceil(names.length / cols) * (C + lab), channels: 3, background: '#222' } }).composite(comps).png().toFile(out!);
console.log('wrote', out);
