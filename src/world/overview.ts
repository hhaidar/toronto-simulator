/**
 * The heights and the kinds of ground of one part of a joined map, as the maps want them that lie over all of it: in coarser squares, each with the highest place in it and with what lies in its middle. The grids of
 * the parts lie on that of the whole, so what comes of this only has to be put into its place (`x`, `z`: columns and rows).
 */
import { WORLD } from '../shared/geo-ref.ts';
import { LEAN } from '../shared/device.ts';
import { PART, WHOLE } from '../shared/sheets.ts';
import { HF_H, HF_TEXEL, HF_W } from './city.ts';
import { type Tall, tallOf } from './tall.ts';

export interface Overview { x: number; z: number; w: number; h: number; /** as in `GroundData.kinds` */ kinds: Uint8Array<ArrayBuffer>; /** The heights once more in squares of FAR_CELL metres, for the skyline that the lake mirrors. */ far: { x: number; z: number; w: number; h: number; height: Float32Array<ArrayBuffer> }; /** and as fine as they are, square by square */ tall: Tall; /** all squares, once a worker has packed them; only on the page */ packed?: Promise<Uint8Array<ArrayBuffer>[]> }
export const FAR_CELL = 5;

/** The highest of every k x k squares. */
function highest(from: Float32Array, W: number, H: number, k: number): { w: number; h: number; height: Float32Array<ArrayBuffer> } {
  if (k === 1) return { w: W, h: H, height: from.slice() as Float32Array<ArrayBuffer> }; const w = Math.ceil(W / k), h = Math.ceil(H / k), out = new Float32Array(w * h).fill(-Infinity);
  for (let j = 0; j < H; j++) { const row = Math.floor(j / k) * w, o = j * W; for (let i = 0; i < W; i++) { const q = row + ((i / k) | 0), v = from[o + i]!; if (v > out[q]!) out[q] = v; } } return { w, h, height: out };
}
function middle(from: Uint8Array, W: number, H: number, k: number): Uint8Array<ArrayBuffer> {
  if (k === 1) return from.slice() as Uint8Array<ArrayBuffer>; const w = Math.ceil(W / k), h = Math.ceil(H / k), out = new Uint8Array(w * h), at = k >> 1;
  for (let j = 0; j < h; j++) { const row = Math.min(H - 1, j * k + at) * W; for (let i = 0; i < w; i++) out[j * w + i] = from[row + Math.min(W - 1, i * k + at)]!; } return out;
}

/** Null on a map of one piece, whose own maps are used as they are. `from`: where the visit begins. */
export function overview(height: Float32Array, kinds: Uint8Array, from: readonly [x: number, z: number] | null = null): Overview | null {
  if (!WHOLE || !PART) return null; const cell = WHOLE.texel![LEAN ? 1 : 0], X = WORLD.minX + PART.dx - WHOLE.minX, Z = WORLD.minZ + PART.dz - WHOLE.minZ + (WHOLE.north ? -WHOLE.north : 0), k = cell / HF_TEXEL, f = FAR_CELL / HF_TEXEL;
  if (![k, f, X / cell, Z / cell, X / FAR_CELL, Z / FAR_CELL].every(Number.isInteger)) throw new Error(`the grid of ${PART.of} does not lie on that of ${WHOLE.id}: ${[k, f, X / cell, Z / cell]}`);
  return { x: X / cell, z: Z / cell, w: Math.ceil(HF_W / k), h: Math.ceil(HF_H / k), tall: tallOf(height, from), kinds: middle(kinds, HF_W, HF_H, k), far: { x: X / FAR_CELL, z: Z / FAR_CELL, ...highest(height, HF_W, HF_H, f) } };
}
