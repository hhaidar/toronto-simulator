/** The woods of the Don Valley, as tools/valley/woods.ts scatters them. They join the trees around the harbour (src/render/water/wood.ts): one card each from afar, trunk, limbs and leaves close by. */
import { ask } from '../shared/ask.ts';
import { at } from '../shared/at.ts';
import { valleyAt } from '../shared/valley.ts';
import { sideAt } from '../shared/valley-side.ts';
import type { Grove, LandMaps } from '../render/water/landmaps.ts';

/** Metres along a grove. */
const GROVE = 160;
/** Height of a tree and of the ground below it in one number, taken apart in wood.wgsl: `TREES` there. */
const packed = (high: number, y: number): number => Math.min(63, high) + 64 * Math.round((y + 60) * 10);

export async function addWoods(maps: LandMaps): Promise<void> {
  const r = await ask(at('/data/woods.bin')); if (!r.ok) return; const v = new DataView(await r.arrayBuffer()), n = v.getUint32(0, true), old = maps.trees.length / 4, trees = new Float32Array((old + n) * 4), groves: Grove[] = [...maps.groves]; trees.set(maps.trees);
  for (let i = 0; i < old; i++) trees[i * 4 + 2] = packed(trees[i * 4 + 2]!, 0.16);
  let g: Grove | null = null, key = ''; for (let i = 0; i < n; i++) {
    const x = v.getInt16(4 + i * 2, true) / 5, z = v.getInt16(4 + (n + i) * 2, true) / 5, high = v.getUint8(4 + n * 4 + i) / 8, k = v.getUint8(4 + n * 5 + i), y = Math.max(valleyAt(x, z), sideAt(x, z)) + 0.1, id = `${Math.floor(x / GROVE)},${Math.floor(z / GROVE)}`;
    trees.set([x, z, packed(high, y), (k >> 5) + (k & 31) / 32 + 0.004], (old + i) * 4); if (!g || id !== key) { groves.push((g = { first: old + i, count: 0, x0: x, z0: z, x1: x, z1: z, top: 0 })); key = id; }
    g.count++; g.x0 = Math.min(g.x0, x); g.x1 = Math.max(g.x1, x); g.z0 = Math.min(g.z0, z); g.z1 = Math.max(g.z1, z); g.top = Math.max(g.top, 30);
  }
  maps.trees = trees; maps.groves = groves;
}
