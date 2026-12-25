/**
 * Builds public/textures/pbr/<layer>_{c,n,h}.webp and public/textures/manifest.json from CC0 photographic scans.
 *
 *   bun tools/textures/pbr.ts                 all layers (several processes), then the manifest
 *   bun tools/textures/pbr.ts brick_red snow  just these
 *
 * Every step wraps around the tile, so seams never appear. Colour is worked on as log-RGB: slow lighting gradients and
 * blotches are removed there, contrast and hue variation are tuned, and the mean is set to a plausible real albedo.
 */
import sharp, { type Sharp } from 'sharp';
import { mkdirSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { TEX_LAYERS, type TexName } from '../../src/core/materials.ts';
import { fetchMaps, RAW, type Res, type SourceId } from './fetch.ts';
import { blur, clamp, integrate, mean, percentile, plane, readData, readGray, readRgb, repeat, repeatRgb, resize, resizeRgb, to8, toLin, type Plane, type Rgb } from './lib/img.ts';
import { CUSTOM } from './special.ts';

const SIZE = 1024;
const ROOT = resolve(import.meta.dir, '../..');
const OUT = join(ROOT, 'public/textures/pbr');
const META = join(RAW, 'meta/layers');

/** Working set at source resolution. nx, ny are tangent-space normal components, -1..1, OpenGL (+Y towards the top). */
export interface Work { c: Rgb; nx: Plane; ny: Plane; rough: Plane; h: Plane; ao: Plane }

export interface LayerDef {
  src: SourceId; res?: Res;
  /** Real-world size of the finished tile. */ metres: number;
  /** Repeats that make a 2:1 source square. */ rep?: [number, number];
  /** Target mean colour, sRGB 0-255. */ mean: [number, number, number];
  /** Share of the slow luminance variation that is removed, and its scale as a fraction of the tile. */ flat?: number; flatSigma?: number;
  /** Luminance contrast and hue variation, 1 = as photographed. */ contrast?: number; chroma?: number;
  /** Soft limits on blotches: local log-luminance may not stray further than -lo / +hi at `sigma` (tile fraction). */ limit?: { sigma: number; lo: number; hi: number }[];
  /** Normal strength; roughness mean and contrast. */ normal?: number; rough?: number; roughContrast?: number;
  /** Remove slow undulation from height and normal. */ level?: number;
  /** Limit on hue blotches, same idea as `limit`. */ hueLimit?: { sigma: number; max: number };
  /** Rebuild the height map from the normals when the scan's own displacement does not fit them. */ integrate?: boolean;
  /** Extra darkening in crevices taken from the height map (0 = trust the scan's own AO). */ cavity?: number;
  note?: string;
}

export const LAYERS: Record<TexName, LayerDef> = {
  asphalt: { src: 'acg:Asphalt031', metres: 2, mean: [92, 91, 90], flat: 1, flatSigma: 0.05, contrast: 0.9, limit: [{ sigma: 0.008, lo: 0.13, hi: 0.2 }], rough: 0.86, level: 1, cavity: 0.5 },
  asphalt_worn: { src: 'ph:asphalt_02', metres: 3, mean: [94, 93, 91], flat: 0.6, flatSigma: 0.07, chroma: 0.5, rough: 0.88, level: 0.9, cavity: 0.6 },
  concrete: { src: 'ph:brushed_concrete_03', metres: 2, mean: [163, 159, 151], flat: 1, flatSigma: 0.05, chroma: 0.2, contrast: 0.55, rough: 0.86, level: 1, integrate: true, cavity: 0.3 },
  concrete_wall: { src: 'ph:concrete_wall_008', metres: 2.7, mean: [159, 156, 149], flat: 0.85, flatSigma: 0.08, chroma: 0.4, rough: 0.8, level: 1, cavity: 0.4 },
  pavers_granite: { src: 'acg:PavingStones037', metres: 2.4, mean: [136, 135, 133], chroma: 0.6, rough: 0.74, level: 1, cavity: 0.9 },
  pavers_brick: { src: 'acg:PavingStones114', metres: 2.4, mean: [148, 105, 88], chroma: 0.85, rough: 0.82, level: 1, cavity: 0.9 },
  brick_red: { src: 'acg:Bricks101', metres: 1.8, mean: [160, 112, 91], flat: 0.9, flatSigma: 0.09, limit: [{ sigma: 0.012, lo: 0.16, hi: 0.2 }, { sigma: 0.009, lo: 0.2, hi: 0.3 }], hueLimit: { sigma: 0.012, max: 0.12 }, rough: 0.86, level: 1, cavity: 0.7 },
  brick_buff: { src: 'acg:Bricks105', metres: 2.4, rep: [1, 2], mean: [194, 170, 133], flat: 0.9, flatSigma: 0.09, chroma: 0.45, limit: [{ sigma: 0.01, lo: 0.2, hi: 0.22 }], rough: 0.88, level: 1, cavity: 0.7 },
  brick_dark: { src: 'ph:brick_wall_10', metres: 1.65, mean: [80, 69, 64], flat: 0.8, flatSigma: 0.1, chroma: 0.5, contrast: 0.9, rough: 0.78, level: 1, cavity: 0.5 },
  limestone: { src: 'ph:sandstone_blocks_08', metres: 3, mean: [193, 181, 159], flat: 0.75, flatSigma: 0.12, chroma: 0.6, rough: 0.8, level: 0.6, cavity: 1 },
  granite: { src: 'acg:Granite005A', metres: 1.1, mean: [128, 124, 121], flat: 1, flatSigma: 0.02, chroma: 0.25, contrast: 1.15, rough: 0.28, integrate: true },
  marble: { src: 'acg:Marble005', metres: 2, mean: [224, 222, 218], flat: 0.9, flatSigma: 0.08, chroma: 0.4, normal: 0.12, rough: 0.2 },
  metal_brushed: { src: 'acg:Metal009', metres: 1, mean: [196, 197, 198], flat: 1, flatSigma: 0.03, chroma: 0.3, rough: 0.36 },
  metal_corrugated: { src: 'ph:corrugated_iron_02', metres: 2.7, mean: [160, 162, 163], flat: 0.9, flatSigma: 0.1, chroma: 0.35, rough: 0.5, cavity: 0.4 },
  roof_gravel: { src: 'ph:gravel_floor_02', metres: 2, mean: [150, 147, 140], flat: 1, flatSigma: 0.06, rough: 0.94, level: 1, cavity: 0.6 },
  grass: { src: 'acg:Grass008', metres: 2, mean: [84, 103, 53], flat: 1, flatSigma: 0.08, chroma: 0.85, rough: 0.9, level: 1, cavity: 0.5 },
  soil: { src: 'ph:brown_mud_dry', metres: 1.3, mean: [88, 72, 58], flat: 1, flatSigma: 0.05, chroma: 0.7, limit: [{ sigma: 0.015, lo: 0.25, hi: 0.2 }], rough: 0.96, level: 1 },
  ballast: { src: 'acg:Rocks006', metres: 2.4, mean: [119, 111, 102], flat: 1, flatSigma: 0.07, chroma: 0.75, rough: 0.92, level: 1 },
  wood_planks: { src: 'ph:brown_planks_03', metres: 2, mean: [128, 115, 100], flat: 0.3, flatSigma: 0.12, rough: 0.82, level: 1, cavity: 0.4 },
  bark: { src: 'acg:Bark012', metres: 1.4, mean: [104, 94, 82], flat: 1, flatSigma: 0.07, chroma: 0.55, rough: 0.94, level: 1, cavity: 0.6 },
  snow: { src: 'acg:Snow005', metres: 4, mean: [237, 241, 246], chroma: 1, rough: 0.8 },
  copper_patina: { src: 'acg:Metal058C', metres: 2, mean: [104, 150, 131], chroma: 0.4, contrast: 0.85, limit: [{ sigma: 0.006, lo: 0.16, hi: 0.09 }], hueLimit: { sigma: 0.006, max: 0.1 }, rough: 0.72 },
  plaster: { src: 'ph:painted_plaster_wall', metres: 2, mean: [206, 202, 194], flat: 0.9, flatSigma: 0.06, chroma: 0.3, contrast: 0.7, rough: 0.88, level: 1 },
  rock: { src: 'acg:Rock050', metres: 2, mean: [116, 113, 108], flat: 0.9, flatSigma: 0.1, chroma: 0.35, hueLimit: { sigma: 0.004, max: 0.05 }, rough: 0.9, level: 0.6, cavity: 0.4 },
};

const map = (p: Plane, f: (v: number, i: number) => number): Plane => { const o = plane(p.w, p.h); for (let i = 0; i < o.d.length; i++) o.d[i] = f(p.d[i]!, i); return o; };
const softLimit = (d: number, lo: number, hi: number) => (d < 0 ? -lo * Math.tanh(-d / lo) : hi * Math.tanh(d / hi));

async function load(def: LayerDef): Promise<Work> {
  const m = await fetchMaps(def.src, def.res ?? '2k');
  let c = await readRgb(m.color);
  const n = m.normal ? await readData(m.normal) : null, W = c.w, H = c.h;
  const fit = (p: Plane) => (p.w === W && p.h === H ? p : resize(p, W, H));
  let nx = n ? fit({ w: n.w, h: n.h, d: n.r.map((v) => v * 2 - 1) }) : plane(W, H), ny = n ? fit({ w: n.w, h: n.h, d: n.g.map((v) => v * 2 - 1) }) : plane(W, H);
  let rough = m.rough ? fit(await readGray(m.rough)) : plane(W, H, def.rough ?? 0.8), h = m.height ? fit(await readGray(m.height)) : plane(W, H, 0.5);
  let ao = m.ao ? fit(await readGray(m.ao)) : plane(W, H, 1);
  if (def.rep) { const [a, b] = def.rep; c = repeatRgb(c, a, b); [nx, ny, rough, h, ao] = [nx, ny, rough, h, ao].map((p) => repeat(p, a, b)) as [Plane, Plane, Plane, Plane, Plane]; }
  return { c, nx, ny, rough, h, ao };
}

/** Correlation of the normal map with the slope of the height map: both must be clearly positive for OpenGL maps. */
export function normalCheck(w: Work): [number, number] {
  const { w: W, h: H } = w.h, hb = blur(w.h, 1.2), nx = blur(w.nx, 1.2), ny = blur(w.ny, 1.2);
  let sx = 0, sy = 0, a = 0, b = 0, c = 0, d = 0;
  for (let y = 0; y < H; y += 2) for (let x = 0; x < W; x += 2) {
    const i = y * W + x, gx = -(hb.d[y * W + ((x + 1) % W)]! - hb.d[y * W + ((x + W - 1) % W)]!), gy = hb.d[((y + 1) % H) * W + x]! - hb.d[((y + H - 1) % H) * W + x]!;
    sx += gx * nx.d[i]!; a += gx * gx; b += nx.d[i]! ** 2; sy += gy * ny.d[i]!; c += gy * gy; d += ny.d[i]! ** 2;
  }
  return [sx / Math.sqrt(a * b || 1), sy / Math.sqrt(c * d || 1)];
}

export function grade(w: Work, def: LayerDef): Work {
  const { w: W, h: H } = w.c, N = W * H, e = 0.003;
  const L = plane(W, H), A = plane(W, H), B = plane(W, H);
  for (let i = 0; i < N; i++) { const r = Math.log(w.c.r[i]! + e), g = Math.log(w.c.g[i]! + e), b = Math.log(w.c.b[i]! + e), l = (r + g + b) / 3; L.d[i] = l; A.d[i] = r - l; B.d[i] = b - l; }
  const flat = def.flat ?? 0, s = (def.flatSigma ?? 0.08) * W;
  for (const [p, k] of [[L, flat], [A, flat], [B, flat]] as const) if (k > 0) { const lo = blur(p, s), m = mean(p.d); for (let i = 0; i < N; i++) p.d[i]! -= k * (lo.d[i]! - m); }
  for (const lim of def.limit ?? []) {
    const lo = blur(L, lim.sigma * W), m = mean(L.d);
    for (let i = 0; i < N; i++) { const d = lo.d[i]! - m; L.d[i]! += softLimit(d, lim.lo, lim.hi) - d; }
  }
  if (def.hueLimit) for (const p of [A, B]) { const lo = blur(p, def.hueLimit.sigma * W), m = mean(p.d), k = def.hueLimit.max; for (let i = 0; i < N; i++) { const d = lo.d[i]! - m; p.d[i]! += softLimit(d, k, k) - d; } }
  const mL = mean(L.d), mA = mean(A.d), mB = mean(B.d), k = def.contrast ?? 1, q = def.chroma ?? 1;
  const c: Rgb = { w: W, h: H, r: new Float32Array(N), g: new Float32Array(N), b: new Float32Array(N) };
  for (let i = 0; i < N; i++) {
    const l = mL + (L.d[i]! - mL) * k, a = (A.d[i]! - mA) * q, b = (B.d[i]! - mB) * q;
    c.r[i] = Math.exp(l + a); c.g[i] = Math.exp(l - a - b); c.b[i] = Math.exp(l + b);
  }
  const t = def.mean.map((v) => toLin(v / 255));
  // scale to the target mean; a second pass corrects for the few pixels that clip
  for (let pass = 0; pass < 3; pass++) [c.r, c.g, c.b].forEach((d, j) => { const f = t[j]! / mean(d); for (let i = 0; i < N; i++) d[i] = Math.min(1, d[i]! * f); });

  const lev = def.level ?? 0, ns = def.normal ?? 1;
  let { nx, ny, h } = w;
  if (lev > 0) {
    const f = (p: Plane) => { const lo = blur(p, s * 1.5), m = mean(lo.d); return map(p, (v, i) => v - lev * (lo.d[i]! - m)); };
    nx = f(nx); ny = f(ny); h = f(h);
  }
  const mx = mean(nx.d), my = mean(ny.d);
  nx = map(nx, (v) => (v - mx) * ns); ny = map(ny, (v) => (v - my) * ns);
  const [h0, h1] = percentile(h.d, [0.002, 0.998]) as [number, number], hr = Math.max(1e-6, h1 - h0);
  h = h1 - h0 < 1e-5 ? map(h, () => 0.5) : map(h, (v) => clamp((v - h0) / hr));

  const rm = mean(w.rough.d), rc = def.roughContrast ?? 1, rough = map(w.rough, (v) => clamp((v - rm) * rc + (def.rough ?? rm), 0.04, 1));
  let ao = w.ao;
  if (def.cavity) { const a = blur(h, W / 340), b = blur(h, W / 85), k2 = def.cavity; ao = map(ao, (v, i) => v * clamp(1 - k2 * (1.6 * Math.max(0, a.d[i]! - h.d[i]!) + 1.2 * Math.max(0, b.d[i]! - h.d[i]!)), 0.25, 1)); }
  return { c, nx, ny, rough, h, ao };
}

/** Smooth maps are nearly free at top quality and busy ones hide artefacts, so spend by size: best quality that fits `kB`. */
async function encode(img: Sharp, file: string, kB: number): Promise<void> {
  const raw = await img.png({ compressionLevel: 1 }).toBuffer();
  for (const quality of [98, 96, 94, 92, 90, 88, 86, 83, 80, 76]) {
    const b = await sharp(raw).webp({ quality, smartSubsample: true, effort: 5 }).toBuffer();
    if (b.length <= kB * 1024 || quality === 76) { await Bun.write(file, b); return; }
  }
}

async function build(name: TexName) {
  const def = LAYERS[name], t0 = Date.now();
  const raw = CUSTOM[name] ? await CUSTOM[name]!(def, load) : await load(def);
  const nc = normalCheck(raw);
  if (def.integrate) { const s = SIZE, f = (p: Plane) => resize(p, s, s); raw.h = resize(integrate(f(raw.nx), f(raw.ny)), raw.c.w, raw.c.h); }
  const w = grade(raw, def);
  // minify: colour in linear light, normals as vectors; the detail lost from the normal goes into roughness
  const c = resizeRgb(w.c, SIZE, SIZE), nx = resize(w.nx, SIZE, SIZE), ny = resize(w.ny, SIZE, SIZE), h = resize(w.h, SIZE, SIZE), ao = resize(w.ao, SIZE, SIZE);
  const vx = resize(map(w.nx, (v) => v * v), SIZE, SIZE), vy = resize(map(w.ny, (v) => v * v), SIZE, SIZE), r0 = resize(w.rough, SIZE, SIZE);
  const rough = plane(SIZE, SIZE), N = SIZE * SIZE;
  for (let i = 0; i < N; i++) {
    const v = Math.max(0, vx.d[i]! - nx.d[i]! ** 2) + Math.max(0, vy.d[i]! - ny.d[i]! ** 2), a = r0.d[i]! ** 2;
    rough.d[i] = Math.sqrt(Math.sqrt(Math.min(1, a * a + 0.5 * v)));
    const l = Math.hypot(nx.d[i]!, ny.d[i]!); if (l > 0.95) { nx.d[i]! *= 0.95 / l; ny.d[i]! *= 0.95 / l; }
  }
  mkdirSync(OUT, { recursive: true }); mkdirSync(META, { recursive: true });
  const f = (s: string) => join(OUT, `${name}_${s}.webp`);
  await encode(to8(SIZE, SIZE, c.r, c.g, c.b, true), f('c'), 410);
  await encode(to8(SIZE, SIZE, nx.d.map((v) => v * 0.5 + 0.5), ny.d.map((v) => v * 0.5 + 0.5), rough.d), f('n'), 500);
  await encode(to8(SIZE, SIZE, h.d, ao.d, new Float32Array(N)), f('h'), 300);
  // statistics from what was really written
  const back = await readRgb(f('c')), nb = await readData(f('n'));
  const r3 = (v: number) => Math.round(v * 1e4) / 1e4;
  const info = { metres: def.metres, mean: [mean(back.r), mean(back.g), mean(back.b)].map(r3), rough: r3(mean(nb.b)) };
  await Bun.write(join(META, `${name}.json`), JSON.stringify(info));
  const kb = (['c', 'n', 'h'] as const).map((s) => Math.round(statSync(f(s)).size / 1024));
  console.log(`${name.padEnd(17)} ${def.src.padEnd(26)} ${def.metres} m  kB ${kb.join('/')}  normal·height ${nc.map((v) => v.toFixed(2)).join(' ')}  mean ${info.mean.join(' ')}  rough ${info.rough}  ${((Date.now() - t0) / 1000).toFixed(1)} s`);
}

export async function writeManifest() {
  const layers: Record<string, unknown> = {};
  for (const n of TEX_LAYERS) layers[n] = await Bun.file(join(META, `${n}.json`)).json();
  await Bun.write(join(ROOT, 'public/textures/manifest.json'), JSON.stringify({ size: SIZE, layers }, null, 1));
  const total = TEX_LAYERS.flatMap((n) => ['c', 'n', 'h'].map((s) => statSync(join(OUT, `${n}_${s}.webp`)).size)).reduce((a, b) => a + b, 0);
  console.log(`manifest: ${TEX_LAYERS.length} layers, ${(total / 1048576).toFixed(2)} MB`);
}

if (import.meta.main) {
  const want = process.argv.slice(2).filter((a) => !a.startsWith('--')) as TexName[];
  const names = want.length ? want : [...TEX_LAYERS];
  if (names.length === 1) await build(names[0]!);
  else {
    const q = names.slice();
    await Promise.all(Array.from({ length: 5 }, async () => {
      while (q.length) {
        const n = q.shift()!, p = Bun.spawn([process.execPath, import.meta.path, n], { stdout: 'inherit', stderr: 'inherit' });
        if ((await p.exited) !== 0) { console.error(`FAILED ${n}`); process.exitCode = 1; }
      }
    }));
  }
  if (!process.argv.includes('--no-manifest') && names.length > 1) await writeManifest();
}
