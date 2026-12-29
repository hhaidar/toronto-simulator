/**
 * How high every spot is built, on a map that was joined out of parts. Finely it is wanted around the visitor only, and all of it would take hundreds of megabytes: so each part travels in packed squares, a few
 * megabytes together, and render/tall-window.ts opens those that are near.
 */
import { layers, sheet } from '../shared/dense.ts';
import { PART } from '../shared/sheets.ts';
import { WORLD } from '../shared/geo-ref.ts';
import { HF_H, HF_TEXEL, HF_W } from './city.ts';

/** Side of a square, metres. */ export const SQUARE = 480;
/** The window around the visitor has so many squares to a side. */ export const ACROSS = 4;
/** Steps to a metre. */ const FINE = 50;
/** The squares of one part. */
export interface Tall { /** numbers to a side of a square */ n: number; cols: number; rows: number; /** Those around the place where the visit begins come as they are, so that nobody waits for the others to be packed. */ open: [i: number, height: Float32Array<ArrayBuffer>][] }

const N = SQUARE / HF_TEXEL, COLS = Math.ceil(HF_W / N), ROWS = Math.ceil(HF_H / N);
function cut(height: Float32Array, i: number): Float32Array<ArrayBuffer> {
  const x = (i % COLS) * N, z = Math.floor(i / COLS) * N, wide = Math.min(N, HF_W - x), out = new Float32Array(N * N); for (let j = 0; j < N && z + j < HF_H; j++) { const o = (z + j) * HF_W + x; out.set(height.subarray(o, o + wide), j * N); } return out;
}
/** In a worker: the squares that a window around `from` (in the metres of the whole map) can reach. Without a place, all. */
export function tallOf(height: Float32Array, from: readonly [x: number, z: number] | null): Tall {
  const open: Tall['open'] = [], reach = SQUARE * (ACROSS / 2 + 0.6); for (let i = 0; i < COLS * ROWS; i++) { const x = WORLD.minX + PART!.dx + ((i % COLS) + 0.5) * SQUARE, z = WORLD.minZ + PART!.dz + (Math.floor(i / COLS) + 0.5) * SQUARE; if (!from || Math.max(Math.abs(x - from[0]), Math.abs(z - from[1])) < reach + SQUARE / 2) open.push([i, cut(height, i)]); } return { n: N, cols: COLS, rows: ROWS, open };
}
const through = async (b: Uint8Array<ArrayBuffer>, t: CompressionStream | DecompressionStream): Promise<Uint8Array<ArrayBuffer>> => new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(t as unknown as ReadableWritablePair<Uint8Array<ArrayBuffer>, Uint8Array<ArrayBuffer>>)).arrayBuffer());
/** All squares; where nothing stands, nothing is written. */
export async function packTall(height: Float32Array): Promise<Uint8Array<ArrayBuffer>[]> {
  const out: Uint8Array<ArrayBuffer>[] = []; for (let i = 0; i < COLS * ROWS; i++) { const h = cut(height, i); out.push(h.some((v) => v !== 0) ? await through(layers(h, N, FINE) as Uint8Array<ArrayBuffer>, new CompressionStream('deflate-raw')) : new Uint8Array(0)); } return out;
}
export const openTall = async (b: Uint8Array<ArrayBuffer>, n: number): Promise<Float32Array<ArrayBuffer>> => (b.length ? sheet(await through(b, new DecompressionStream('deflate-raw')), n, FINE) : new Float32Array(n * n));
