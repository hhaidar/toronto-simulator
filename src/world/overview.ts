/**
 * The heights and the colours of the ground of one part of a joined map, as the maps want them that lie over all of it: in coarser squares, each with the highest place and the mean colour in it. The grids of
 * the parts lie on that of the whole, so what comes of this only has to be put into its place (`x`, `z`: columns and rows).
 */
import { WORLD } from '../shared/geo-ref.ts';
import { LEAN } from '../shared/device.ts';
import { PART, WHOLE } from '../shared/sheets.ts';
import { HF_H, HF_TEXEL, HF_W } from './city.ts';

export interface Overview { x: number; z: number; w: number; h: number; height: Float32Array<ArrayBuffer>; /** RGBA8 like `GroundData.map` */ map: Uint8Array<ArrayBuffer>; /** The heights once more in squares of FAR_CELL metres, for the skyline that the lake mirrors. */ far: { x: number; z: number; w: number; h: number; height: Float32Array<ArrayBuffer> } }
export const FAR_CELL = 5;

/** The highest of every k x k squares. */
function highest(from: Float32Array, W: number, H: number, k: number): { w: number; h: number; height: Float32Array<ArrayBuffer> } {
  if (k === 1) return { w: W, h: H, height: from.slice() as Float32Array<ArrayBuffer> }; const w = Math.ceil(W / k), h = Math.ceil(H / k), out = new Float32Array(w * h).fill(-Infinity);
  for (let j = 0; j < H; j++) { const row = Math.floor(j / k) * w, o = j * W; for (let i = 0; i < W; i++) { const q = row + ((i / k) | 0), v = from[o + i]!; if (v > out[q]!) out[q] = v; } } return { w, h, height: out };
}
function mean(from: Uint8ClampedArray, W: number, H: number, k: number): Uint8Array<ArrayBuffer> {
  if (k === 1) return new Uint8Array(from); const w = Math.ceil(W / k), h = Math.ceil(H / k), sum = new Uint32Array(w * h * 4), n = new Uint16Array(w * h), out = new Uint8Array(w * h * 4);
  for (let j = 0, o = 0; j < H; j++) { const row = Math.floor(j / k) * w; for (let i = 0; i < W; i++, o += 4) { const q = row + ((i / k) | 0), p = q * 4; n[q]!++; sum[p]! += from[o]!; sum[p + 1]! += from[o + 1]!; sum[p + 2]! += from[o + 2]!; sum[p + 3]! += from[o + 3]!; } }
  for (let q = 0; q < n.length; q++) for (let c = 0; c < 4; c++) out[q * 4 + c] = Math.round(sum[q * 4 + c]! / (n[q] || 1)); return out;
}

/** Null on a map of one piece, whose own maps are used as they are. */
export function overview(height: Float32Array, map: Uint8ClampedArray): Overview | null {
  if (!WHOLE || !PART) return null; const cell = WHOLE.texel![LEAN ? 1 : 0], X = WORLD.minX + PART.dx - WHOLE.minX, Z = WORLD.minZ + PART.dz - WHOLE.minZ + (WHOLE.north ? -WHOLE.north : 0), k = cell / HF_TEXEL, f = FAR_CELL / HF_TEXEL;
  if (![k, f, X / cell, Z / cell, X / FAR_CELL, Z / FAR_CELL].every(Number.isInteger)) throw new Error(`the grid of ${PART.of} does not lie on that of ${WHOLE.id}: ${[k, f, X / cell, Z / cell]}`);
  return { x: X / cell, z: Z / cell, ...highest(height, HF_W, HF_H, k), map: mean(map, HF_W, HF_H, k), far: { x: X / FAR_CELL, z: Z / FAR_CELL, ...highest(height, HF_W, HF_H, f) } };
}
