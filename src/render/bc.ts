/**
 * Block compressed textures made on the graphics chip. Pictures travel as small webp files; what stays in memory is a quarter of the
 * plain size and faster to sample. Computers have BC7 for that, phones ASTC; whoever has neither keeps plain textures.
 * Four numbers that have nothing to do with each other, like the slopes, the roughness and the shade of a surface, do not lie on one line, and BC7 would bend the slopes by four degrees on average, on gravel by eleven.
 * As two pairs in BC5 it is less than one, at half the plain size (`pairs`): layer n has the first two, layer n + half of them the others. Shaders read them with surfaceMap().
 */
import { ask } from '../shared/ask.ts';
import * as pc from 'playcanvas';
import { at, smallOf } from '../shared/at.ts';
import { from, shelve, type Shelved } from './chip.ts';
import { registerChunk } from './gpu.ts';
import { DEVICE } from '../shared/device.ts';
import { rest } from '../shared/breathe.ts';
import { unpacked } from '../shared/bundle.ts';
import { lineFree } from '../shared/line.ts';
import bcSrc from './wgsl/bc.wgsl' with { type: 'text' };

/** What makes a picture out of a picture, in the order of wgsl/bc.wgsl: all of it is one program. */ const PICTURES = ['compose', 'shrink', 'halve', 'enlarge', 'mean', 'both'] as const;
type Entry = 'picture' | 'bc7' | 'bc5' | 'astc' | 'nearest' | 'pool';
const USES: Record<Entry, number[]> = { picture: [0, 1, 3], bc7: [0, 1, 2], bc5: [0, 1, 2], astc: [0, 1, 2], nearest: [0, 1, 4], pool: [0, 4] };
/** x, y, width, height in the source picture, pixels. */
export type Region = readonly [number, number, number, number];
/** Jobs that are handed over at once, at most. */ const JOBS = 256; /** Pixels that go over to the chip in one piece, about. */ const STRIP = 1 << 20;
/** Pictures for the layers of one texture. `data` = no colours but numbers; `small` ones do not wait for a place; `blank`: colour of those that are missing, as bytes; `over` = these are small copies: the texture is that many levels larger, and what is above them is only an enlargement. */
export interface Sheets { wrap?: boolean; aniso?: number; small?: boolean; blank?: readonly number[]; data?: boolean; over?: number }
const PAIR = 'bc5-rg-unorm';
/** All four numbers of a surface. */
const surfaceMap = (pairs: boolean): string => `fn surfaceMap(layer: u32, uv: vec2f, dx: vec2f, dy: vec2f) -> vec4f { ${pairs ? 'return vec4f(textureSampleGrad(pbrB, pbrASampler, uv, layer, dx, dy).rg, textureSampleGrad(pbrB, pbrASampler, uv, layer + textureNumLayers(pbrB) / 2u, dx, dy).rg);' : 'return textureSampleGrad(pbrB, pbrASampler, uv, layer, dx, dy);'} }`;
registerChunk('surfacemap', surfaceMap(false));
/** The same for the pictures of the land (`map`): all four numbers of a spot, or its first or last two at one level. */
const landMap = (pairs: boolean): string => `fn mapGrad(t: texture_2d_array<f32>, s: sampler, uv: vec2f, dx: vec2f, dy: vec2f) -> vec4f { ${pairs ? 'return vec4f(textureSampleGrad(t, s, uv, 0, dx, dy).rg, textureSampleGrad(t, s, uv, 1, dx, dy).rg);' : 'return textureSampleGrad(t, s, uv, 0, dx, dy);'} }
fn mapFirst(t: texture_2d_array<f32>, s: sampler, uv: vec2f, lod: f32) -> vec2f { return textureSampleLevel(t, s, uv, 0, lod).rg; }
fn mapLast(t: texture_2d_array<f32>, s: sampler, uv: vec2f, lod: f32) -> vec2f { return ${pairs ? 'textureSampleLevel(t, s, uv, 1, lod).rg' : 'textureSampleLevel(t, s, uv, 0, lod).ba'}; }`;
registerChunk('landmap', landMap(false));
export const levelsOf = (w: number, h: number): number => Math.floor(Math.log2(Math.max(w, h))) + 1;

export class Packer {
  readonly gpu: GPUDevice; readonly compressed: boolean; /** Numbers are kept in pairs. */ readonly pairs: boolean; private readonly blocksAs: 'bc7' | 'astc' | null;
  private readonly pipes = new Map<Entry, GPUComputePipeline>(); private readonly work = new Map<string, GPUTexture>();
  private blocks: GPUBuffer | undefined; private enc: GPUCommandEncoder | undefined;
  /** What the jobs in `enc` want to know, 256 bytes each: one buffer for all of them, written when they are handed over. (Each used to have a small one of its own, mapped while it was made. That throws a RangeError as soon as the chip is gone, or when Chrome has no shared memory left.) */
  private readonly words = new ArrayBuffer(JOBS * 256); private asks: GPUBuffer | undefined; private asked = 0;
  constructor(readonly device: pc.GraphicsDevice) { this.gpu = (device as unknown as { wgpu: GPUDevice }).wgpu; const has = device as unknown as { extCompressedTextureS3TC: unknown; extCompressedTextureASTC: unknown }; this.blocksAs = has.extCompressedTextureS3TC ? 'bc7' : has.extCompressedTextureASTC ? 'astc' : null; this.compressed = !!this.blocksAs; this.pairs = this.blocksAs === 'bc7'; registerChunk('surfacemap', surfaceMap(this.pairs)); registerChunk('landmap', landMap(this.pairs)); void this.gpu.lost.then(() => { this.gone = true; }); }
  /** The browser has taken the chip away. The engine's textures are empty then, copying into one throws, mapping a new buffer too, and main.ts loads the page anew: whoever still brings pictures stops for good. */ private gone = false;
  private stopped(): Promise<never> { return new Promise(() => {}); }

  /** An empty array texture. colour = sRGB with alpha, data = four smooth numbers, plain = four bytes as they are, byte = one. */
  array(name: string, w: number, h: number, layers: number, levels: number, kind: 'colour' | 'data' | 'plain' | 'byte', o: { wrap?: boolean; aniso?: number } = {}): pc.Texture {
    if (kind === 'data' && this.pairs) return this.paired({ texture: this.gpu.createTexture({ label: name, size: [w, h, layers * 2], format: PAIR, mipLevelCount: levels, usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST | GPUTextureUsage.COPY_SRC }), placed: new Set() }, name, o);
    const format = kind === 'byte' ? pc.PIXELFORMAT_R8 : kind === 'plain' || kind === 'data' ? pc.PIXELFORMAT_RGBA8 : this.blocksAs ? { bc7: pc.PIXELFORMAT_BC7_SRGBA, astc: pc.PIXELFORMAT_ASTC_4x4_SRGB }[this.blocksAs] : pc.PIXELFORMAT_SRGBA8, smooth = kind === 'colour' || kind === 'data', edge = o.wrap ? pc.ADDRESS_REPEAT : pc.ADDRESS_CLAMP_TO_EDGE;
    return new pc.Texture(this.device, { name, width: w, height: h, arrayLength: layers, format, numLevels: levels, mipmaps: levels > 1, minFilter: smooth ? pc.FILTER_LINEAR_MIPMAP_LINEAR : pc.FILTER_NEAREST, magFilter: smooth ? pc.FILTER_LINEAR : pc.FILTER_NEAREST, addressU: edge, addressV: edge, anisotropy: o.aniso ?? 1 } as any);
  }
  /** The engine does not know this format. It takes the texture for one in BC7, whose blocks are as large, and gets views that show what it really is. */
  private paired(s: Shelved, name: string, o: { wrap?: boolean; aniso?: number }): pc.Texture {
    const { texture: t } = s, edge = o.wrap ? pc.ADDRESS_REPEAT : pc.ADDRESS_CLAMP_TO_EDGE; if (!Object.hasOwn(t, 'createView')) { const view = t.createView.bind(t); Object.defineProperty(t, 'createView', { value: (d?: GPUTextureViewDescriptor) => view({ ...d, format: PAIR }), enumerable: false, configurable: true, writable: true }); }
    return from(s, () => new pc.Texture(this.device, { name, width: t.width, height: t.height, arrayLength: t.depthOrArrayLayers, format: pc.PIXELFORMAT_BC7, numLevels: t.mipLevelCount, mipmaps: true, minFilter: pc.FILTER_LINEAR_MIPMAP_LINEAR, magFilter: pc.FILTER_LINEAR, addressU: edge, addressV: edge, anisotropy: o.aniso ?? 1 } as any));
  }
  /** From now on every city of this page may use it. `placed`: see chip.ts. */
  share(key: string, t: pc.Texture, placed: Iterable<string> = []): void { shelve(key, this.raw(t), placed); }
  /** One from the shelf. It is as large as whoever put it there has made it. */
  shared(s: Shelved, name: string, kind: 'colour' | 'data' | 'plain' | 'byte', o: { wrap?: boolean; aniso?: number } = {}): pc.Texture { const { width, height, depthOrArrayLayers, mipLevelCount } = s.texture; if (s.texture.format === PAIR) return this.paired(s, name, o); return from(s, () => this.array(name, width, height, depthOrArrayLayers, mipLevelCount, kind, o)); }
  /** Colour pictures of one size, each with all its smaller levels. Closes them. */
  pictures(name: string, images: readonly ImageBitmap[], o: { wrap?: boolean; aniso?: number } = {}): pc.Texture {
    const w = images[0]!.width, h = images[0]!.height, t = this.array(name, w, h, images.length, levelsOf(w, h), 'colour', o);
    images.forEach((img, i) => { const src = this.sheet(img); this.colour(src, [0, 0, w, h], t, i); this.flush(src); img.close(); }); return t;
  }
  /** For machines with little memory: `each` and `stream` decode one picture at a time and bring it to the chip at a reduced size. To be set before the first call. */
  light = false;
  /** Large pictures have three places in memory between them, whichever list they are on: a page of signs takes 64 MB there, and as much again on its way to the chip. */
  private taken = 0; private readonly queue: (() => void)[] = [];
  private async enter(): Promise<void> { if (this.taken < (this.light ? 1 : 3)) this.taken++; else await new Promise<void>((ok) => this.queue.push(ok)); }
  private leave(): void { const next = this.queue.shift(); if (next) next(); else this.taken--; }
  /** A phone uses the quarter-size copies made by the production build. In development
   * decode to the same dimensions so texture arrays and room coordinates stay in sync. */
  get reduction(): number { return !this.light ? 0 : DEVICE === 'phone' ? 2 : 1; }
  private async decode(b: Blob, shift: number): Promise<ImageBitmap> {
    const o = { premultiplyAlpha: 'none', colorSpaceConversion: 'none' } as const, img = await createImageBitmap(b, o); if (!shift) return img;
    try { return await createImageBitmap(img, { ...o, resizeWidth: Math.max(1, img.width >> shift), resizeHeight: Math.max(1, img.height >> shift), resizeQuality: 'medium' }); } finally { img.close(); }
  }
  private readonly lines: Promise<unknown>[] = [];
  /** All files that were asked for until now are here, though not yet all on the chip. */
  arrived(): Promise<unknown> { return Promise.all(this.lines); }
  private readonly fills: Promise<unknown>[] = [];
  /** Everything that was asked for until now is in its texture, or will never be. */
  filled(): Promise<unknown> { return Promise.all(this.fills); }
  /** Work on a texture that nobody waits for before somebody looks. */
  later<T>(job: Promise<T>): Promise<T> { this.fills.push(job.catch((err: unknown) => console.warn('a picture stays empty:', err))); return job; }
  /**
   * One picture after the other, straight from the line: `use` gets each one decoded, and it is closed afterwards. `small` ones do not wait for a place, but six at most lie in memory. A list takes its
   * places in its own order, so whoever holds one can always go on. False if a picture was missing; the others are used all the same.
   */
  each(paths: readonly string[], use: (src: GPUTexture, i: number, w: number, h: number) => void, isSmall = false): Promise<boolean> { return this.later(this.one(paths, use, isSmall)); }
  private async one(paths: readonly string[], use: (src: GPUTexture, i: number, w: number, h: number) => void, isSmall: boolean): Promise<boolean> {
    const shift = this.reduction, sources = shift === 2 ? paths.map(smallOf) : [];
    const small = isSmall && !this.light, files = paths.map(async (path, i) => { const p = sources[i] ?? path; const b = await unpacked(p); if (b) return b; if (!this.light) await lineFree(); try { const r = await ask(at(p)); return r.ok ? await r.blob() : null; } catch { return null; } }), next: Promise<ImageBitmap | null>[] = [], leave = () => { if (!small) this.leave(); }; let asked = 0, all = true, sent = 0, before: Promise<unknown> = Promise.resolve(); this.lines.push(Promise.all(files).then(() => {}));
    const read = (i: number): Promise<ImageBitmap | null> => {
      const mine = before.then(() => files[i]!).then(async (b) => { if (b && !small) await this.enter(); return b; }); before = mine;
      return mine.then((b) => b && this.decode(b, sources[i] ? 0 : shift).catch(() => { leave(); return null; }));
    };
    for (let i = 0; i < files.length; i++) {
      while (next.length < (small ? 6 : 3) && asked < files.length) next.push(read(asked++)); const img = await next.shift()!; if (this.gone) { img?.close(); await this.stopped(); } if (!img) { console.warn(`picture missing: ${paths[i]}`); all = false; continue; }
      const { width, height } = img; if (!(await this.surely(async () => { const src = this.empty(width, height); try { await this.over(img, src); use(src, i, width, height); this.flush(src); } catch (err) { src.destroy(); throw err; } }))) { console.warn(`picture left out: ${paths[i]}`); all = false; }
      img.close(); try { if ((sent += width * height * 4) >= 2 ** 26) { sent = 0; await this.gpu.queue.onSubmittedWorkDone(); } } finally { leave(); }
    }
    return all;
  }
  /** Work for the chip that may find no room there at the moment: then once more, when it is done with what it has, and again a little later. False if it never worked. Nobody who waits for a place may be left waiting because of it. */
  private async surely(job: () => Promise<void>): Promise<boolean> {
    for (let k = 0; ; k++) try { await job(); return true; } catch (err) { this.enc = undefined; this.asked = 0; if (k === 4) { console.warn(`${String((err as Error)?.stack ?? err)} (page: ${(performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined)?.type})`); return false; } await this.gpu.queue.onSubmittedWorkDone().catch(() => {}); if (this.gone) await this.stopped(); if (k) await new Promise((r) => setTimeout(r, 100 * k)); }
  }
  /** Like `pictures`, with `each`. Null if one is missing, unless there is a colour for it. */
  async stream(name: string, paths: readonly string[], o: Sheets = {}): Promise<pc.Texture | null> {
    let t: pc.Texture | undefined; const all = await this.fill((w, h) => (t ??= this.array(name, w, h, paths.length, levelsOf(w, h), o.data ? 'data' : 'colour', o)), paths, o); if ((all || o.blank) && t) return t; t?.destroy(); return null;
  }
  /** The same for whoever knows how large they are: the texture is there at once, and its pictures come into it one after the other. */
  begin(name: string, paths: readonly string[], [w, h]: readonly [w: number, h: number], o: Sheets = {}): { texture: pc.Texture; done: Promise<boolean> } { const texture = this.array(name, w, h, paths.length, levelsOf(w, h), o.data ? 'data' : 'colour', o); return { texture, done: this.later(this.fill(() => texture, paths, { blank: [0, 0, 0, 0], ...o })) }; }
  private async fill(texture: (w: number, h: number) => pc.Texture, paths: readonly string[], { over = 0, data, small, blank }: Sheets): Promise<boolean> {
    const here = new Set<number>(), all = await this.each(paths, (src, i, w, h) => { const t = texture(w << over, h << over); if (over || data) this.whole(src, t, i, over); else this.colour(src, [0, 0, w, h], t, i); here.add(i); }, small);
    if (!all && blank) { const t = texture(4, 4), { width: w, height: h } = t; for (let i = 0; i < paths.length; i++) if (!here.has(i)) { const s = this.plain(blank, w, h); this.whole(s, t, i, 0); this.flush(s); } } return all;
  }
  /** A sheet that is level `over` of one layer; the levels above it are enlarged, those below it are made as ever. */
  private whole(src: GPUTexture, dst: pc.Texture, layer: number, over: number): void {
    const w = dst.width, h = dst.height, t = this.bench(w, h, dst.numLevels), view = (l: number) => t.createView({ baseMipLevel: l, mipLevelCount: 1 }), size = (l: number): [number, number] => [Math.max(1, w >> l), Math.max(1, h >> l)], down = this.isData(dst) ? 'halve' : 'shrink';
    for (let l = 0; l < dst.numLevels; l++) { const [a, b] = size(l); if (l > over) this.run(down, { src: [0, 0, a, b] }, { src: view(l - 1), dst: view(l) }, a, b); else this.run(l < over ? 'enlarge' : 'compose', { src: [0, 0, a, b] }, { src: src.createView(), dst: view(l) }, a, b); }
    for (let l = 0; l < dst.numLevels; l++) this.level(t, l, dst, layer, l);
  }
  /** One square of a large picture with the next smaller level of it, for a texture that already has the levels below. Its sides are multiples of 8. Closes it. */
  piece(img: ImageBitmap, dst: pc.Texture, layer: number, x: number, y: number): void {
    if (this.gone) { img.close(); return; }
    const w = img.width, h = img.height, src = this.sheet(img), half = this.bench(w / 2, h / 2, 1); this.run(this.isData(dst) ? 'halve' : 'shrink', { src: [0, 0, w / 2, h / 2] }, { src: src.createView(), dst: half.createView({ baseMipLevel: 0, mipLevelCount: 1 }) }, w / 2, h / 2);
    this.level(src, 0, dst, layer, 0, x, y, w, h); this.level(half, 0, dst, layer, 1, x / 2, y / 2, w / 2, h / 2); this.flush(src); img.close();
  }
  private isData(t: pc.Texture): boolean { return t.format === pc.PIXELFORMAT_RGBA8 || t.format === pc.PIXELFORMAT_BC7; }
  /** Level `from` of a picture → part of a level of one layer, in blocks if the texture has them. */
  private level(t: GPUTexture, from: number, dst: pc.Texture, layer: number, l: number, x = 0, y = 0, w = Math.max(1, dst.width >> l), h = Math.max(1, dst.height >> l)): void {
    if (dst.format === pc.PIXELFORMAT_BC7) { const v = t.createView({ baseMipLevel: from, mipLevelCount: 1 }), half = this.raw(dst).depthOrArrayLayers / 2; for (const pair of [0, 1]) this.blocksOf(v, w, h, dst, layer + pair * half, l, x, y, pair); return; }
    if (this.compressed && !this.isData(dst)) this.blocksOf(t.createView({ baseMipLevel: from, mipLevelCount: 1 }), w, h, dst, layer, l, x, y); else this.encoder().copyTextureToTexture({ texture: t, mipLevel: from }, { texture: this.raw(dst), mipLevel: l, origin: [x, y, layer] }, [w, h]);
  }
  /**
   * A picture of four numbers that the page has made itself, with all its smaller levels, as `w` × `h` texels: whole blocks have sides of four, so its last column and row may be repeated. The plan of the town
   * has twenty-five million texels: it comes in strips, three levels of each at once, and the smaller levels are made from what is left of them. `px` can go when this is done.
   */
  async map(name: string, px: Uint8Array, pw: number, ph: number, w: number, h: number, o: { wrap?: boolean; aniso?: number } = {}): Promise<pc.Texture> {
    const L = levelsOf(w, h), deep = Math.min(3, L), rows = Math.min(256, h), dst = this.array(name, w, h, 1, L, 'data', o), src = this.empty(w, rows), size = (n: number, l: number): number => Math.max(1, n >> l), view = (t: GPUTexture, l: number) => t.createView({ baseMipLevel: l, mipLevelCount: 1 });
    const rest_ = L > deep ? this.gpu.createTexture({ label: `rest of ${name}`, size: [size(w, deep), size(h, deep)], format: 'rgba8unorm', mipLevelCount: L - deep, usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.STORAGE_BINDING | GPUTextureUsage.COPY_SRC | GPUTextureUsage.COPY_DST }) : null, wide = w > pw ? new Uint8Array(w * rows * 4) : null;
    for (let y = 0; y < h; y += rows) {
      await rest(); await this.heard(); if (this.gone) await this.stopped(); const n = Math.min(rows, h - y), all = Math.min(n, ph - y); let strip = px.subarray(y * pw * 4, (y + all) * pw * 4), t: GPUTexture | undefined;
      if (wide || all < n) { const to = wide ?? new Uint8Array(w * n * 4); for (let j = 0; j < n; j++) { const from = Math.min(j, all - 1) * pw * 4, a = j * w * 4; to.set(strip.subarray(from, from + pw * 4), a); for (let i = pw; i < w; i++) to.copyWithin(a + i * 4, a + (pw - 1) * 4, a + pw * 4); } strip = to.subarray(0, w * n * 4); }
      this.gpu.queue.writeTexture({ texture: src }, strip, { bytesPerRow: w * 4 }, [w, n]); t = this.bench(w, rows, Math.min(deep + 1, L)); this.run('compose', { src: [0, 0, w, n] }, { src: src.createView(), dst: view(t, 0) }, w, n);
      for (let l = 1; l <= deep && l < L; l++) this.run('mean', { src: [0, 0, size(w, l), size(n, l)] }, { src: view(t, l - 1), dst: view(t, l) }, size(w, l), size(n, l));
      for (let l = 0; l < deep; l++) this.level(t, l, dst, 0, l, 0, y >> l, size(w, l), size(n, l));
      if (rest_ && n >> deep) this.encoder().copyTextureToTexture({ texture: t, mipLevel: deep }, { texture: rest_, origin: [0, y >> deep] }, [size(w, deep), n >> deep]); this.flush();
    }
    if (rest_) for (let l = deep; l < L; l++) { const a = size(w, l), b = size(h, l); if (l > deep) this.run('mean', { src: [0, 0, a, b] }, { src: view(rest_, l - deep - 1), dst: view(rest_, l - deep) }, a, b); this.level(rest_, l - deep, dst, 0, l); }
    this.flush(src, ...(rest_ ? [rest_] : [])); return dst;
  }
  /** A sheet of one colour. */
  private plain(c: readonly number[], w: number, h: number): GPUTexture {
    const t = this.gpu.createTexture({ label: 'plain', size: [w, h], format: 'rgba8unorm', usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST }), row = new Uint8Array(w * h * 4); for (let i = 0; i < row.length; i++) row[i] = c[i & 3]!;
    this.gpu.queue.writeTexture({ texture: t }, row, { bytesPerRow: w * 4 }, [w, h]); return t;
  }
  /** A decoded picture as a source for the calls below. Destroy it after flush(). */
  sheet(img: ImageBitmap): GPUTexture {
    const t = this.empty(img.width, img.height); this.gpu.queue.copyExternalImageToTexture({ source: img }, { texture: t }, [img.width, img.height]); return t;
  }
  private empty(w: number, h: number): GPUTexture {
    return this.gpu.createTexture({ label: 'sheet', size: [w, h], format: 'rgba8unorm', usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST | GPUTextureUsage.COPY_SRC | GPUTextureUsage.RENDER_ATTACHMENT });
  }
  /** Settles when the browser's process for the graphics chip has read everything that was sent to it. What is sent goes through a narrow pipe, and whoever sends a lot while that process is still busy with something else, compiling for example, stands still until it is done. */
  private async heard(): Promise<void> { this.gpu.pushErrorScope('validation'); await this.gpu.popErrorScope().catch(() => null); }
  /** Brings a picture to the chip in strips: a page of signs in one piece holds up the page for a tenth of a second. */
  private async over(img: ImageBitmap, texture: GPUTexture): Promise<void> {
    const { width: w, height: h } = img, rows = Math.max(16, Math.floor(STRIP / w)); for (let y = 0; y < h; y += rows) { await rest(); await this.heard(); this.gpu.queue.copyExternalImageToTexture({ source: img, origin: [0, y] }, { texture, origin: [0, y] }, [w, Math.min(rows, h - y)]); }
  }
  /** Compiles everything beforehand, without holding up the picture. */
  async ready(): Promise<this> {
    const module = this.gpu.createShaderModule({ label: 'bc', code: bcSrc });
    await Promise.all((Object.keys(USES) as Entry[]).filter((e) => e === 'bc5' ? this.pairs : (e !== 'bc7' && e !== 'astc') || e === this.blocksAs).map(async (e) => { this.pipes.set(e, await this.gpu.createComputePipelineAsync({ label: `bc ${e}`, layout: 'auto', compute: { module, entryPoint: e } })); })); return this;
  }
  private encoder(): GPUCommandEncoder { return (this.enc ??= this.gpu.createCommandEncoder({ label: 'bc' })); }
  private run(what: Entry | (typeof PICTURES)[number], job: { src: readonly number[]; dst?: readonly number[]; share?: readonly number[] }, r: { src?: GPUTextureView; dst?: GPUTextureView }, w: number, h: number): void {
    const made = PICTURES.indexOf(what as 'compose'), e = made < 0 ? (what as Entry) : 'picture'; if (this.asked === JOBS) this.flush(); const m = this.words, o = this.asked++ * 256, u = (this.asks ??= this.gpu.createBuffer({ label: 'bc jobs', size: m.byteLength, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST })); new Uint32Array(m, o, 4).set(job.src); new Uint32Array(m, o + 16, 4).set(job.dst ?? [0, 0, 0, Math.max(0, made)]); new Float32Array(m, o + 32, 4).set(job.share ?? [0, 0, 0, 0]);
    const pipe = this.pipes.get(e)!, all: Record<number, GPUBindingResource | undefined> = { 0: { buffer: u, offset: o, size: 48 }, 1: r.src, 2: { buffer: this.store() }, 3: r.dst, 4: { buffer: this.store() } };
    const p = this.encoder().beginComputePass({ label: `bc ${e}` }); p.setPipeline(pipe); p.setBindGroup(0, this.gpu.createBindGroup({ layout: pipe.getBindGroupLayout(0), entries: USES[e].map((binding) => ({ binding, resource: all[binding]! })) })); p.dispatchWorkgroups(Math.ceil(w / 8), Math.ceil(h / 8)); p.end();
  }
  private store(bytes = 0): GPUBuffer {
    if (this.blocks && this.blocks.size < bytes) { this.flush(); this.blocks.destroy(); this.blocks = undefined; } return (this.blocks ??= this.gpu.createBuffer({ label: 'blocks', size: Math.max(6 << 20, bytes), usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_SRC }));
  }
  private raw(t: pc.Texture): GPUTexture { return (t as unknown as { impl: { gpuTexture: GPUTexture } }).impl.gpuTexture; }
  private bench(w: number, h: number, levels: number): GPUTexture { const k = `${w}x${h}`; let t = this.work.get(k); if (!t || t.mipLevelCount < levels) { t?.destroy(); t = this.gpu.createTexture({ label: `work ${k}`, size: [w, h], format: 'rgba8unorm', mipLevelCount: levels, usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.STORAGE_BINDING | GPUTextureUsage.COPY_SRC }); this.work.set(k, t); } return t; }
  /** Buffer → one level of one layer, `bytes` per block or pixel. */
  private put(dst: pc.Texture, layer: number, level: number, w: number, h: number, stride: number, bytes: number, offset: number, x = 0, y = 0): void {
    const block = bytes === 16 ? 4 : 1; this.encoder().copyBufferToTexture({ buffer: this.store(), offset, bytesPerRow: stride, rowsPerImage: Math.ceil(h / block) }, { texture: this.raw(dst), mipLevel: level, origin: [x, y, layer] }, [Math.ceil(w / block) * block, Math.ceil(h / block) * block]);
  }
  /** Part of a sheet → layer of a colour array with all its levels. `share` = where the sheet keeps the small picture for alpha, `skip` = how many of the largest levels the array leaves out. */
  colour(src: GPUTexture, [x, y, w, h]: Region, dst: pc.Texture, layer: number, share?: Region, skip = 0): void {
    const levels = dst.numLevels + skip, t = this.bench(w, h, levels), view = (l: number) => t.createView({ baseMipLevel: l, mipLevelCount: 1 });
    this.run('compose', { src: [x, y, w, h], share }, { src: src.createView(), dst: view(0) }, w, h);
    for (let l = 1; l < levels; l++) this.run('shrink', { src: [0, 0, Math.max(1, w >> l), Math.max(1, h >> l)] }, { src: view(l - 1), dst: view(l) }, w >> l, h >> l);
    for (let l = skip; l < levels; l++) { const a = Math.max(1, w >> l), b = Math.max(1, h >> l); if (this.compressed) this.blocksOf(view(l), a, b, dst, layer, l - skip); else this.encoder().copyTextureToTexture({ texture: t, mipLevel: l }, { texture: this.raw(dst), mipLevel: l - skip, origin: [0, 0, layer] }, [a, b]); }
  }
  /** The same from a sheet that is `over` levels smaller than the array: the levels above it are only enlarged. */
  small(src: GPUTexture, [x, y, w, h]: Region, dst: pc.Texture, layer: number, share: Region, over: number): void {
    const W = w << over, H = h << over, t = this.bench(W, H, dst.numLevels), view = (l: number) => t.createView({ baseMipLevel: l, mipLevelCount: 1 }), size = (l: number): [number, number] => [Math.max(1, W >> l), Math.max(1, H >> l)];
    this.run('compose', { src: [x, y, w, h], share }, { src: src.createView(), dst: view(over) }, w, h);
    for (let l = 0; l < dst.numLevels; l++) { const [a, b] = size(l); if (l !== over) this.run(l < over ? 'enlarge' : 'shrink', { src: [0, 0, a, b] }, { src: view(l < over ? over : l - 1), dst: view(l) }, a, b); }
    for (let l = 0; l < dst.numLevels; l++) this.level(t, l, dst, layer, l);
  }
  private blocksOf(src: GPUTextureView, w: number, h: number, dst: pc.Texture, layer: number, level: number, x = 0, y = 0, pair = -1): void {
    const nx = Math.ceil(w / 4), row = Math.ceil(nx / 16) * 16; this.store(row * Math.ceil(h / 4) * 16); this.run(pair < 0 ? this.blocksAs! : 'bc5', { src: [0, 0, w, h], dst: [row, 0, Math.max(0, pair), 0] }, { src }, nx, Math.ceil(h / 4)); this.put(dst, layer, level, w, h, row * 16, 16, 0, x, y);
  }
  /** Depth of picture `a` and of the half-size picture at `b` → layer of a plain array: two bytes each. */
  depths(src: GPUTexture, a: Region, b: readonly [number, number], dst: pc.Texture, layer: number): void {
    const t = this.bench(a[2], a[3], 1); this.run('both', { src: a, share: [b[0], b[1], 0, 0] }, { src: src.createView(), dst: t.createView({ baseMipLevel: 0, mipLevelCount: 1 }) }, a[2], a[3]);
    this.encoder().copyTextureToTexture({ texture: t }, { texture: this.raw(dst), origin: [0, 0, layer] }, [a[2], a[3]]);
  }
  /** Nearest things in squares of 8 pixels of picture `a` and of 4 pixels of the half-size picture at `b`, and in ever larger ones. */
  nearest(src: GPUTexture, a: Region, b: readonly [number, number], dst: pc.Texture, layer: number): void {
    let w = a[2] / 8, h = a[3] / 8, at = 0; const row = Math.ceil(w / 256) * 256;
    this.run('nearest', { src: a, dst: [row / 4, 0, 8, 0], share: [b[0], b[1], 0, 0] }, { src: src.createView() }, w / 4, h); this.put(dst, layer, 0, w, h, row, 1, 0);
    for (let l = 1; l < dst.numLevels; l++) { const next = at + (row / 4) * h; this.run('pool', { src: [at, 0, w, h], dst: [row / 4, next, 0, 0] }, {}, w / 8, h / 2); w >>= 1; h >>= 1; at = next; this.put(dst, layer, l, w, h, row, 1, at * 4); }
  }
  /** Hands the collected work to the chip. */
  flush(...done: GPUTexture[]): void { if (this.asked) this.gpu.queue.writeBuffer(this.asks!, 0, this.words, 0, this.asked * 256); this.asked = 0; if (this.enc) this.gpu.queue.submit([this.enc.finish()]); this.enc = undefined; for (const t of done) t.destroy(); }
  /** Frees the workbench until it is needed again. */
  rest(): void { for (const t of this.work.values()) t.destroy(); this.work.clear(); this.blocks?.destroy(); this.blocks = undefined; this.asks?.destroy(); this.asks = undefined; }
}
