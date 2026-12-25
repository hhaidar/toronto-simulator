/** Browser side: turns a Geo plus a material table into GPU buffers and runs trace.wgsl on PlayCanvas' WebGPU device. */
import * as pc from 'playcanvas';
import type { Geo } from '../../../src/core/geo.ts';
import code from './trace.wgsl' with { type: 'text' };
import fine from './fine.wgsl' with { type: 'text' };
import solid from './solid.wgsl' with { type: 'text' };
import { encode, undevelop } from './develop.ts';

export const F = { GLASS: 1, ART: 2, EMTEX: 4, SWAP: 8, TWOSIDED: 16, BEAM: 32, LAMP: 64, DAY: 128, THIN: 256 } as const;
export interface GpuMat {
  base: [number, number, number]; rough: number; metal: number; emit: [number, number, number];
  rect: [number, number, number, number]; layer: number; metres: number; bump: number; flags: number; trans: number; /** cosines of the cone; with DAY the first one is the brightness under a sky of brightness 1 */ b0: number; b1: number; roughMean: number;
  /** Average colour of the emission texture, for picking lights by power. */ emitMean: number;
}
export interface SceneInput {
  geo: Geo; mats: GpuMat[]; layers: { color: ImageBitmap; normal: ImageBitmap }[]; atlas: HTMLCanvasElement;
  size: [number, number, number]; ambient: [number, number, number];
}
/** Geometry is marked by zone in the upper part of its material index: index + zone * ZONE. */
export const ZONE = 4096;
/** One picture of the room. `hide`: bit k = leave out zone k (0 furniture, 1 things in front, 2 what is fixed to the walls). */
export interface Shot { size: number; spp: number; hide: number; /** eye point in room space; default: in front of the middle, as far away as the room is deep */ eye?: [number, number, number] }
/** How light is followed. */
export interface Light { bounces: number; clamp: number; ris: number; budget?: number }
export interface Film { size: number; spp: number; /** rgb radiance, albedo, normal: 4 floats per pixel */ color: Float32Array; albedo: Float32Array; normal: Float32Array; /** light from the street alone, distance behind the window, thickness of the thing there: 3 floats per pixel */ extra: Float32Array }

const octPack = (x: number, y: number, z: number): number => {
  const l = Math.abs(x) + Math.abs(y) + Math.abs(z) || 1; let u = x / l, v = y / l;
  if (z < 0) { const a = (1 - Math.abs(v)) * (u >= 0 ? 1 : -1), b = (1 - Math.abs(u)) * (v >= 0 ? 1 : -1); u = a; v = b; }
  const q = (t: number) => Math.round(Math.max(-1, Math.min(1, t)) * 32767) & 0xffff;
  return (q(u) | (q(v) << 16)) >>> 0;
};

/** Binned SAH over triangle boxes; returns the node buffer and the triangle order. */
function buildBvh(P: Float32Array, n: number): { nodes: ArrayBuffer; order: Uint32Array; count: number } {
  const lo = new Float32Array(n * 3), hi = new Float32Array(n * 3), ce = new Float32Array(n * 3), order = new Uint32Array(n);
  for (let i = 0; i < n; i++) {
    order[i] = i;
    for (let k = 0; k < 3; k++) { const a = P[i * 9 + k]!, b = P[i * 9 + 3 + k]!, c = P[i * 9 + 6 + k]!, l = Math.min(a, b, c) - 1e-5, h = Math.max(a, b, c) + 1e-5; lo[i * 3 + k] = l; hi[i * 3 + k] = h; ce[i * 3 + k] = (l + h) / 2; }
  }
  const buf = new ArrayBuffer(Math.max(2, n) * 64), nf = new Float32Array(buf), nu = new Uint32Array(buf), B = 16;
  let count = 0;
  const bl = new Float64Array(B * 6), bc = new Int32Array(B), ra = new Float64Array(B), ac = new Float64Array(6);
  const reset = (a: Float64Array, o: number) => { a[o] = a[o + 1] = a[o + 2] = Infinity; a[o + 3] = a[o + 4] = a[o + 5] = -Infinity; };
  const area = () => { const x = ac[3]! - ac[0]!, y = ac[4]! - ac[1]!, z = ac[5]! - ac[2]!; return x < 0 ? 0 : x * y + y * z + z * x; };
  const box = (s: number, e: number, o: number) => {
    let a = Infinity, b = Infinity, c = Infinity, x = -Infinity, y = -Infinity, z = -Infinity;
    for (let i = s; i < e; i++) { const t = order[i]! * 3; a = Math.min(a, lo[t]!); b = Math.min(b, lo[t + 1]!); c = Math.min(c, lo[t + 2]!); x = Math.max(x, hi[t]!); y = Math.max(y, hi[t + 1]!); z = Math.max(z, hi[t + 2]!); }
    nf[o] = a; nf[o + 1] = b; nf[o + 2] = c; nf[o + 4] = x; nf[o + 5] = y; nf[o + 6] = z;
  };
  const split = (s: number, e: number): number => {
    let best = Infinity, ax = -1, pos = 0, mn = 0, sc = 0;
    for (let k = 0; k < 3; k++) {
      let a = Infinity, b = -Infinity;
      for (let i = s; i < e; i++) { const c = ce[order[i]! * 3 + k]!; if (c < a) a = c; if (c > b) b = c; }
      if (b - a < 1e-6) continue;
      const q = B / (b - a); bc.fill(0); for (let j = 0; j < B; j++) reset(bl, j * 6);
      for (let i = s; i < e; i++) { const t = order[i]! * 3, j = Math.min(B - 1, ((ce[t + k]! - a) * q) | 0), o = j * 6; bc[j]!++; for (let m = 0; m < 3; m++) { if (lo[t + m]! < bl[o + m]!) bl[o + m] = lo[t + m]!; if (hi[t + m]! > bl[o + 3 + m]!) bl[o + 3 + m] = hi[t + m]!; } }
      const grow = (j: number) => { for (let m = 0; m < 3; m++) { ac[m] = Math.min(ac[m]!, bl[j * 6 + m]!); ac[3 + m] = Math.max(ac[3 + m]!, bl[j * 6 + 3 + m]!); } };
      reset(ac, 0); let c = 0;
      for (let j = B - 1; j > 0; j--) { if (bc[j]) grow(j); c += bc[j]!; ra[j] = area() * c; }
      reset(ac, 0); c = 0;
      for (let j = 0; j < B - 1; j++) { if (bc[j]) grow(j); c += bc[j]!; if (!c || c === e - s) continue; const cost = area() * c + ra[j + 1]!; if (cost < best) { best = cost; ax = k; pos = j; mn = a; sc = q; } }
    }
    if (ax < 0) return (s + e) >> 1;
    let i = s, j = e - 1;
    while (i <= j) { if (Math.min(B - 1, ((ce[order[i]! * 3 + ax]! - mn) * sc) | 0) <= pos) i++; else { const t = order[i]!; order[i] = order[j]!; order[j] = t; j--; } }
    return i === s || i === e ? (s + e) >> 1 : i;
  };
  const build = (s: number, e: number): number => {
    if (e - s <= 4) return (0x80000000 | ((e - s) << 24) | s) >>> 0;
    const id = count++, m = split(s, e), o = id * 16; box(s, m, o); box(m, e, o + 8);
    const l = build(s, m), r = build(m, e); nu[o + 3] = l; nu[o + 7] = r; return id;
  };
  if (n <= 4) { count = 1; box(0, n, 0); nf.fill(1e9, 8, 11); nf.fill(-1e9, 12, 15); nu[3] = (0x80000000 | (n << 24)) >>> 0; nu[7] = 0x80000000; } else build(0, n);
  return { nodes: buf.slice(0, count * 64), order, count };
}

/** A room that lies ready on the graphics chip. */
export interface Scene { s: SceneInput; /** place in the shader's list → triangle of the room */ order: Uint32Array; lights: number; uniform: GPUBuffer; /** everything the shaders read, by binding */ read: Map<number, GPUBindingResource>; buffer: (data: ArrayBuffer | number, usage: number) => GPUBuffer; free: () => void }
const PASSES = ['main', 'guide', 'relight', 'fine', 'peer', 'free', 'corners', 'tiles'] as const;
type Pass = (typeof PASSES)[number];
const OUT = 0x80 | 0x4; // STORAGE | COPY_SRC
/** What refine() found out on the way. */
export interface Refined { size: number; /** sRGB, 3 bytes per pixel, half as high as wide */ rgb: Uint8Array; exposure: number; /** share of the picture where the room stands elsewhere than when it was traced */ moved: number; /** the same for its light */ changed: number }

export class Tracer {
  private constructor(readonly dev: GPUDevice, private readonly pipes: Record<Pass, GPUComputePipeline>) {}

  static async create(canvas: HTMLCanvasElement): Promise<Tracer> {
    const gd = await pc.createGraphicsDevice(canvas, { deviceTypes: [pc.DEVICETYPE_WEBGPU], antialias: false });
    const dev = (gd as unknown as { wgpu?: GPUDevice }).wgpu;
    if (!dev) throw new Error('PlayCanvas did not get a WebGPU device');
    const module = dev.createShaderModule({ code: `${code}\n${fine}\n${solid}`, label: 'interior tracer' });
    const info = await module.getCompilationInfo();
    const bad = info.messages.filter((m) => m.type === 'error').map((m) => `${m.lineNum}:${m.linePos} ${m.message}`);
    if (bad.length) throw new Error(bad.join('\n'));
    const pipes = await Promise.all(PASSES.map((entryPoint) => dev.createComputePipelineAsync({ layout: 'auto', compute: { module, entryPoint } })));
    return new Tracer(dev, Object.fromEntries(PASSES.map((n, i) => [n, pipes[i]!])) as Record<Pass, GPUComputePipeline>);
  }

  /** `shape` = only what is needed to find out what a ray meets. */
  upload(s: SceneInput, shape = false): Scene {
    const { dev } = this, g = s.geo, n = g.idx.length / 3, used: { destroy(): void }[] = [];
    const P = new Float32Array(n * 9);
    for (let i = 0; i < n * 3; i++) { const v = g.idx[i]! * 3; P[i * 3] = g.pos[v]!; P[i * 3 + 1] = g.pos[v + 1]!; P[i * 3 + 2] = g.pos[v + 2]!; }
    const { nodes, order } = buildBvh(P, n);
    const tb = new ArrayBuffer(n * 48), tf = new Float32Array(tb), tu = new Uint32Array(tb), ab = new ArrayBuffer(n * 48), af = new Float32Array(ab), au = new Uint32Array(ab);
    const L: { w: number; t: number; area: number; n: [number, number, number] }[] = [];
    for (let k = 0; k < n; k++) {
      const t = order[k]!, o1 = k * 12, p = t * 9, id = g.mat[g.idx[t * 3]!]!, mi = id % ZONE, m = s.mats[mi]!;
      const e1 = [P[p + 3]! - P[p]!, P[p + 4]! - P[p + 1]!, P[p + 5]! - P[p + 2]!] as const, e2 = [P[p + 6]! - P[p]!, P[p + 7]! - P[p + 1]!, P[p + 8]! - P[p + 2]!] as const;
      tf[o1] = P[p]!; tf[o1 + 1] = P[p + 1]!; tf[o1 + 2] = P[p + 2]!; tu[o1 + 3] = (mi | (Math.floor(id / ZONE) << 28) | (m.flags & F.GLASS ? 0x80000000 : 0)) >>> 0;
      tf.set(e1, o1 + 4); tf.set(e2, o1 + 8);
      for (let c = 0; c < 3; c++) { const v = g.idx[t * 3 + c]!; au[o1 + c] = octPack(g.nrm[v * 3]!, g.nrm[v * 3 + 1]!, g.nrm[v * 3 + 2]!); af[o1 + 4 + c * 2] = g.uv[v * 2]!; af[o1 + 5 + c * 2] = g.uv[v * 2 + 1]!; }
      const le = 0.2126 * m.emit[0] + 0.7152 * m.emit[1] + 0.0722 * m.emit[2];
      if (le > 0) {
        const x = e1[1] * e2[2] - e1[2] * e2[1], y = e1[2] * e2[0] - e1[0] * e2[2], z = e1[0] * e2[1] - e1[1] * e2[0], l = Math.hypot(x, y, z);
        if (l > 1e-12) L.push({ t: k, area: l / 2, n: [x / l, y / l, z / l], w: (l / 2) * le * m.emitMean * (m.flags & F.BEAM ? 0.5 : 1) * (m.flags & F.TWOSIDED ? 1.5 : 1) });
      }
    }
    // alias table over light power
    const nl = L.length, lb = new ArrayBuffer(Math.max(1, nl) * 96), lf = new Float32Array(lb), lu = new Uint32Array(lb), tot = L.reduce((a, b) => a + b.w, 0);
    const pr = L.map((l) => (l.w / tot) * nl), al = L.map((_, i) => i), small: number[] = [], large: number[] = [];
    pr.forEach((p, i) => (p < 1 ? small : large).push(i));
    while (small.length && large.length) { const a = small.pop()!, b = large[large.length - 1]!; al[a] = b; pr[b]! -= 1 - pr[a]!; if (pr[b]! < 1) { large.pop(); small.push(b); } }
    for (const i of [...small, ...large]) pr[i] = 1.0001;
    L.forEach((l, i) => {
      const q = i * 24, o1 = l.t * 12;
      lf.set(tf.subarray(o1, o1 + 3), q); lf[q + 3] = l.area; lf.set(tf.subarray(o1 + 4, o1 + 7), q + 4); lf[q + 7] = pr[i]!; lf.set(tf.subarray(o1 + 8, o1 + 11), q + 8); lu[q + 11] = al[i]!;
      lf.set(l.n, q + 12); lu[q + 15] = tu[o1 + 3]! & 0x0fffffff; lf.set(af.subarray(o1 + 4, o1 + 10), q + 16); lf[q + 22] = l.w / tot / l.area;
    });
    const mb = new ArrayBuffer(s.mats.length * 80), mf = new Float32Array(mb), mu = new Uint32Array(mb), mi = new Int32Array(mb);
    s.mats.forEach((m, i) => {
      const q = i * 20;
      mf.set(m.base, q); mf[q + 3] = m.rough; mf.set(m.emit, q + 4); mf[q + 7] = m.metal; mf.set(m.rect, q + 8);
      mi[q + 12] = m.layer; mf[q + 13] = 1 / m.metres; mf[q + 14] = m.bump; mu[q + 15] = m.flags; mf[q + 16] = m.trans; mf[q + 17] = m.b0; mf[q + 18] = m.b1; mf[q + 19] = m.roughMean;
    });
    const buffer = (data: ArrayBuffer | number, usage: number): GPUBuffer => {
      const size = typeof data === 'number' ? data : data.byteLength, b = dev.createBuffer({ size: Math.max(128, size), usage }); used.push(b);
      if (typeof data !== 'number') dev.queue.writeBuffer(b, 0, data); return b;
    };
    const S = GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST;
    const ub = buffer(64, GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST);
    const texUse = GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST | GPUTextureUsage.RENDER_ATTACHMENT;
    const at = dev.createTexture({ size: shape ? [1, 1] : [s.atlas.width, s.atlas.height], format: 'rgba8unorm-srgb', usage: texUse });
    if (!shape) dev.queue.copyExternalImageToTexture({ source: s.atlas }, { texture: at }, [s.atlas.width, s.atlas.height]);
    const nL = Math.max(1, s.layers.length), arr = (format: GPUTextureFormat) => dev.createTexture({ size: shape ? [1, 1, 1] : [1024, 1024, nL], format, usage: texUse });
    const lc = arr('rgba8unorm-srgb'), ln = arr('rgba8unorm'); used.push(at, lc, ln);
    if (!shape) s.layers.forEach((l, z) => {
      dev.queue.copyExternalImageToTexture({ source: l.color }, { texture: lc, origin: [0, 0, z] }, [1024, 1024]);
      dev.queue.copyExternalImageToTexture({ source: l.normal }, { texture: ln, origin: [0, 0, z] }, [1024, 1024]);
    });
    const smp = dev.createSampler({ addressModeU: 'repeat', addressModeV: 'repeat', magFilter: 'linear', minFilter: 'linear' });
    const read = new Map<number, GPUBindingResource>([[0, { buffer: ub }], ...[nodes, tb, ab, mb, lb].map((b, i): [number, GPUBindingResource] => [i + 1, { buffer: buffer(b, S) }]), [8, at.createView()], [9, lc.createView({ dimension: '2d-array' })], [10, ln.createView({ dimension: '2d-array' })], [11, smp]]);
    return { s, order, lights: nl, uniform: ub, read, buffer, free: () => used.forEach((b) => b.destroy()) };
  }
  /** One pass over a picture, `times` times. `set` = numbers for the shader. */
  async run(q: Scene, pass: Pass, w: number, h: number, times: number, set: (uf: Float32Array, uu: Uint32Array) => void, groups: Map<number, GPUBindingResource>[], stop?: () => boolean): Promise<number> {
    const { dev } = this, pipe = this.pipes[pass], bind = groups.map((g, i) => dev.createBindGroup({ layout: pipe.getBindGroupLayout(i), entries: [...g].map(([binding, resource]) => ({ binding, resource })) })), uni = new ArrayBuffer(64), uf = new Float32Array(uni), uu = new Uint32Array(uni); let done = 0;
    for (; done < times; done++) {
      set(uf, uu); uu[1] = done; dev.queue.writeBuffer(q.uniform, 0, uni);
      const e = dev.createCommandEncoder(), p = e.beginComputePass(); p.setPipeline(pipe); bind.forEach((b, i) => p.setBindGroup(i, b)); p.dispatchWorkgroups(Math.ceil(w / 8), Math.ceil(h / 8)); p.end(); dev.queue.submit([e.finish()]);
      if (done % 4 === 3) { await dev.queue.onSubmittedWorkDone(); if (stop?.()) { done++; break; } }
    }
    return done;
  }
  async read(b: GPUBuffer, bytes: number): Promise<Float32Array> {
    const { dev } = this, r = dev.createBuffer({ size: bytes, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ }), e = dev.createCommandEncoder();
    e.copyBufferToBuffer(b, 0, r, 0, bytes); dev.queue.submit([e.finish()]); await r.mapAsync(GPUMapMode.READ);
    const out = new Float32Array(r.getMappedRange().slice(0)); r.destroy(); return out;
  }
  private eye(s: SceneInput, eye?: [number, number, number]): [number, number, number] { return eye ?? [s.size[0] / 2, s.size[1] / 2, s.size[2]]; }

  /** Path traces the shots one after the other. `budget` ends each of them early (ms). */
  async render(s: SceneInput, shots: Shot[], o: Light): Promise<Film[]> { const q = this.upload(s); try { return await this.shoot(q, shots, o); } finally { q.free(); } }
  async shoot(q: Scene, shots: Shot[], o: Light): Promise<Film[]> {
    const { s } = q, films: Film[] = [];
    for (const { size, spp, hide, eye } of shots) {
    const px = size * size, accum = q.buffer(px * 16, OUT), aov = q.buffer(px * 48, OUT), t0 = performance.now();
    const done = await this.run(q, 'main', size, size, spp, (uf, uu) => { uu.set([size, 0, o.bounces, q.lights]); uf.set(s.size, 4); uf[7] = o.clamp; uf.set(s.ambient, 8); uu[11] = o.ris; uf.set(this.eye(s, eye), 12); uu[15] = hide; }, [new Map([...q.read, [6, { buffer: accum }], [7, { buffer: aov }]])], () => !!o.budget && performance.now() - t0 > o.budget);
    const color = await this.read(accum, px * 16), both = await this.read(aov, px * 48), albedo = new Float32Array(px * 4), normal = new Float32Array(px * 4), extra = new Float32Array(px * 3);
    for (let i = 0; i < px; i++) {
      const N = Math.max(1, color[i * 4 + 3]!), k = 1 / N;
      for (let c = 0; c < 3; c++) { color[i * 4 + c]! *= k; albedo[i * 4 + c] = both[i * 12 + c]! * k; normal[i * 4 + c] = both[i * 12 + 4 + c]! * k; }
      // w: mean distance to the first surface | – | variance of the mean luminance
      const l = 0.2126 * color[i * 4]! + 0.7152 * color[i * 4 + 1]! + 0.0722 * color[i * 4 + 2]!; color[i * 4 + 3] = both[i * 12 + 3]! * k; normal[i * 4 + 3] = Math.max(0, both[i * 12 + 7]! * k - l * l) * k; extra[i * 3] = both[i * 12 + 8]! * k; extra[i * 3 + 1] = both[i * 12 + 9]!; extra[i * 3 + 2] = both[i * 12 + 10]!;
    }
    accum.destroy(); aov.destroy(); films.push({ size, spp: done, color, albedo, normal, extra });
    }
    return films;
  }

  /** By how much the light of a finished picture was multiplied (develop.ts): a small one is traced again and compared where it is even. `light` = the picture turned back, w wide. */
  async gauge(q: Scene, light: Float32Array, w: number, eye: [number, number, number], o: Light): Promise<{ k: number; changed: number; probe: Film | undefined; P: number }> {
    const P = 384, f = w / P, g = f / 2, lum = (a: ArrayLike<number>, i: number) => 0.2126 * a[i]! + 0.7152 * a[i + 1]! + 0.0722 * a[i + 2]!, [probe] = await this.shoot(q, [{ size: P, spp: 64, hide: 0, eye }], o), ratio: number[] = [];
    for (let y = 0; y < P; y++) for (let x = 0; x < P; x++) { const v = lum(probe!.color, (y * P + x) * 4); let a = 0, lo = 9, hi = 0; for (let b = 0; b < g; b++) for (let c = 0; c < f; c++) { const l = lum(light, ((y * g + b) * w + x * f + c) * 4); a += l; lo = Math.min(lo, l); hi = Math.max(hi, l); } a /= f * g; if (a > 0.02 && hi < 0.62 && hi < lo * 1.25 && v > 0) ratio.push(a / v); }
    if (ratio.length < 200) throw new Error(`exposure: only ${ratio.length} places to compare`); ratio.sort((a, b) => a - b); const k = ratio[ratio.length >> 1]!; return { k, changed: ratio.filter((r) => r > k * 1.4 || r < k / 1.4).length / ratio.length, probe, P };
  }

  /**
   * The finished picture of a room twice as fine: see fine.wgsl. `old` = the picture, sRGB with 4 bytes per pixel, `w` wide and half as high; `near` = its nearness, 0..1, to notice
   * when the room has been changed since. The exposure is found by a small picture traced again.
   */
  async refine(s: SceneInput, old: Uint8ClampedArray, near: (i: number) => number, w: number, size: number, spp: number, o: Light & { eye: [number, number, number]; low: number }): Promise<Refined> {
    const { dev } = this, q = this.upload(s), h = w / 2, n = w * h, S = GPUBufferUsage.STORAGE, lum = (a: ArrayLike<number>, i: number) => 0.2126 * a[i]! + 0.7152 * a[i + 1]! + 0.0722 * a[i + 2]!;
    try {
      const light = undevelop(old, n), { k, changed, probe, P } = await this.gauge(q, light, w, o.eye, o);
      const made = q.buffer(light.buffer as ArrayBuffer, S | GPUBufferUsage.COPY_DST), low = q.buffer(n * 64, OUT), clean = q.buffer(n * 16, S), sharp = q.buffer((size * size) / 2 * 16, OUT), B = (b: GPUBuffer): GPUBindingResource => ({ buffer: b }), scene = new Map([...q.read].filter(([i]) => i !== 5));
      const falls: number[] = []; for (let i = 0; i < P * P * 4; i += 4) { const v = lum(probe!.color, i) * k; if (v < 0.7) falls.push(v / (lum(probe!.albedo, i) + 0.02)); } const usual = falls.sort((a, b) => a - b)[falls.length >> 1] ?? 0;
      const set = (wide: number) => (uf: Float32Array, uu: Uint32Array) => { uu.set([wide, 0, w, 0]); uf.set(s.size, 4); uf[7] = k; uf.fill(usual, 8, 11); uf.set(o.eye, 12); uu[15] = 0; };
      await this.run(q, 'guide', w, h, 32, set(w), [scene, new Map([[1, B(low)]])]); await this.run(q, 'relight', w, h, 1, set(w), [new Map([[0, B(q.uniform)]]), new Map([[0, B(made)], [1, B(low)], [2, B(clean)]])]);
      await this.run(q, 'fine', size, size / 2, spp, set(size), [scene, new Map([[1, B(low)], [2, B(clean)], [3, B(sharp)]])]); await dev.queue.onSubmittedWorkDone();
      const G = await this.read(low, n * 64); let moved = 0, sure = 0; for (let i = 0; i < n; i++) { if (G[i * 16 + 7]! < G[i * 16 + 3]! || !G[i * 16 + 11]!) continue; sure++; const v = (1 / (1 - G[i * 16 + 10]! / o.eye[2]) - o.low) / (1 - o.low); if (Math.abs(v - near(i)) > 0.012) moved++; }
      return { size, rgb: encode(await this.read(sharp, (size * size) / 2 * 16)), exposure: k, moved: moved / Math.max(sure, 1), changed };
    } finally { q.free(); }
  }
}
