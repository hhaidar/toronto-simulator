/**
 * The maps that lie over the whole world on the graphics chip, heights and colours of the ground, put together from what each part of it brought (overview.ts). On a map of one piece they are that piece's own.
 * Where two parts lie over each other the higher one counts for heights, since a house may stand across the seam, and for colours the one to which the place belongs.
 */
import * as pc from 'playcanvas';
import { heightFormat, heightMap } from '../render/floatmap.ts';
import { filled, letGo, spent, tex2D } from '../render/gpu.ts';
import { rest } from '../shared/breathe.ts';
import { WORLD } from '../shared/geo-ref.ts';
import { halfAt, HALVES, texelOf } from '../shared/halves.ts';
import { HF_H, HF_TEXEL, HF_W } from './city.ts';
import type { Plot } from './joined-site.ts';
import { FAR_CELL, type Overview } from './overview.ts';

/** Colour where no part of the map has any ground, as in ground.ts. */ const BARE = [140, 137, 132, 0];
/** Rows that go to the chip at once: a few milliseconds of work. */ const ROWS = 256;

/** Goes through all texels that a piece shares with those before it. */
function shared(pieces: readonly Overview[], k: number, each: (own: number, other: number, piece: Overview, x: number, z: number) => void): void {
  const q = pieces[k]!; for (const p of pieces.slice(0, k)) for (let j = Math.max(p.z, q.z), J = Math.min(p.z + p.h, q.z + q.h), I = Math.min(p.x + p.w, q.x + q.w); j < J; j++) for (let i = Math.max(p.x, q.x); i < I; i++) each((j - q.z) * q.w + i - q.x, (j - p.z) * p.w + i - p.x, p, i, j);
}

export interface WholeMaps { cityHeight: pc.Texture; groundMap: pc.Texture; /** heights in coarse squares, for the skyline in the lake; any resolution will do for it */ far: Float32Array }
export async function wholeMaps(device: pc.GraphicsDevice, plots: readonly Plot[]): Promise<WholeMaps> {
  if (plots.length === 1) { const { height, ground } = plots[0]!, cityHeight = heightMap(device, height); await rest(); const groundMap = filled(device, 'groundMap', HF_W, HF_H, pc.PIXELFORMAT_RGBA8, ground.map); spent(ground.map); return { cityHeight, groundMap, far: height }; }
  const queue = (device as unknown as { wgpu: GPUDevice }).wgpu.queue, raw = (t: pc.Texture): GPUTexture => (t as unknown as { impl: { gpuTexture: GPUTexture } }).impl.gpuTexture, f = heightFormat(device), half = f === pc.PIXELFORMAT_R16F, pieces = plots.map((p) => p.over!);
  const cityHeight = letGo(tex2D(device, 'cityHeight', HF_W, HF_H, f)), groundMap = letGo(tex2D(device, 'groundMap', HF_W, HF_H, pc.PIXELFORMAT_RGBA8)), bare = new Uint8Array(HF_W * ROWS * 4); for (let i = 0; i < bare.length; i++) bare[i] = BARE[i & 3]!;
  for (let j = 0; j < HF_H; j += ROWS) queue.writeTexture({ texture: raw(groundMap), origin: [0, j] }, bare, { bytesPerRow: HF_W * 4 }, [HF_W, Math.min(ROWS, HF_H - j)]);
  const W = Math.ceil(WORLD.sizeX / FAR_CELL), H = Math.ceil(WORLD.sizeZ / FAR_CELL), far = new Float32Array(W * H);
  for (const [k, q] of pieces.entries()) {
    await rest(); shared(pieces, k, (own, other, p, i, j) => {
      if (p.height[other]! > q.height[own]!) q.height[own] = p.height[other]!; if (halfAt(WORLD.minX + (i + 0.5) * HF_TEXEL, WORLD.minZ + (j + 0.5) * HF_TEXEL) !== k) for (let c = 0; c < 4; c++) q.map[own * 4 + c] = p.map[other * 4 + c]!;
    });
    for (let j = 0; j < q.h; j += ROWS) {
      await rest(); const n = Math.min(ROWS, q.h - j), at = q.height.subarray(j * q.w, (j + n) * q.w), h = half ? new Float16Array(at) : at;
      queue.writeTexture({ texture: raw(cityHeight), origin: [q.x, q.z + j] }, h, { bytesPerRow: q.w * (half ? 2 : 4) }, [q.w, n]); queue.writeTexture({ texture: raw(groundMap), origin: [q.x, q.z + j] }, q.map, { offset: j * q.w * 4, bytesPerRow: q.w * 4 }, [q.w, n]);
    }
    const o = q.far; for (let j = 0; j < o.h; j++) for (let i = 0, a = (o.z + j) * W + o.x, b = j * o.w; i < o.w; i++) if (o.height[b + i]! > far[a + i]!) far[a + i] = o.height[b + i]!;
  }
  for (const q of pieces) spent(q.height, q.map, q.far.height); return { cityHeight, groundMap, far };
}

/** A house that stands across the seam is known to one part only: the other one learns how high it is on its side. */
export function overSeam(plots: readonly Plot[]): void {
  if (plots.length < 2) return; const [a, b] = [HALVES[0]!, HALVES[1]!], A = plots[0]!.height, B = plots[1]!.height, from = Math.max(0, Math.floor((b.minX + b.dx - a.minX) / a.cell));
  for (let j = 0; j < a.h; j++) for (let i = from; i < a.w; i++) { const k = texelOf(b, a.minX + (i + 0.5) * a.cell, a.minZ + (j + 0.5) * a.cell), v = k < 0 ? 0 : B[k]!; if (v > A[j * a.w + i]!) A[j * a.w + i] = v; }
}
