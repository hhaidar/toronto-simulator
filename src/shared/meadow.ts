/** How the grass stands on the Don Valley's own ground, two bits for every square metre: tools/valley/meadow.ts writes it down, src/world/plant-pack.ts cuts it into squares. */
import { ask } from './ask.ts';
import { at } from './at.ts';
import { bands, Crate, Opened, unbanded } from './dense.ts';
import { inValley, V_BOX, VALLEY } from './valley.ts';

/** Nothing: a road, a path, water, bare earth. Mown, or trodden beside a path. Nobody's: high and rough. Below the trees: here and there a tuft between old leaves. */
export const SWARD = { none: 0, mown: 1, high: 2, floor: 3 } as const;
/** Metres across and down, which is how many of them there are, and bytes in a row of bits. */
export const M_W = V_BOX.maxX - V_BOX.minX, M_H = V_BOX.maxZ - V_BOX.minZ, M_ROW = Math.ceil(M_W / 8);

export type Sward = (x: number, z: number) => number;
/** For whoever builds the ground in this thread. */
export let sward: Sward | null = null;
export const setSward = (s: Sward | null): void => { sward = s; };
/** In the map of what lies where (`GroundData.kinds`) the kind has the lower bits, and how the grass stands there the others. */
export const KIND_BITS = 5, KIND_MASK = 31;
/** Both bits of every number have a sheet of their own. */
export function packSward(v: Uint8Array): Uint8Array { const sheets = [0, 1].map((b) => { const s = new Uint8Array(M_ROW * M_H); for (let j = 0, i = 0; j < M_H; j++) for (let k = 0; k < M_W; k++, i++) if ((v[i]! >> b) & 1) s[j * M_ROW + (k >> 3)]! |= 1 << (k & 7); return bands(s, M_ROW); }); return new Crate().note({ w: M_W, h: M_H }).add(...sheets).bytes; }
export function openSward(b: Uint8Array<ArrayBuffer>): Sward {
  const o = new Opened(b), { w, h } = o.note<{ w: number; h: number }>(); if (w !== M_W || h !== M_H) throw new Error('the grass of another valley'); const [lo, hi] = [unbanded(o.next(), M_ROW), unbanded(o.next(), M_ROW)];
  return (x, z) => { const i = Math.floor(x - V_BOX.minX), j = Math.floor(z - V_BOX.minZ); if (i < 0 || j < 0 || i >= M_W || j >= M_H || !inValley(x, z)) return 0; const k = j * M_ROW + (i >> 3), s = i & 7; return ((lo[k]! >> s) & 1) | (((hi[k]! >> s) & 1) << 1); };
}
export async function fetchSward(): Promise<Sward | null> { if (!VALLEY) return null; const r = await ask(at('/data/meadow.bin')); if (!r.ok || !r.body) return null; return openSward(new Uint8Array(await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer())); }
