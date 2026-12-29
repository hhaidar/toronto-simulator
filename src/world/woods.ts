/**
 * What grows wild in the Don Valley, as tools/valley/woods.ts scatters it. It joins the trees around the harbour (src/render/water/wood.ts): one card each from afar, trunk, limbs and leaves close by.
 * The same plants make a map of how high the crowns reach, in which the sunlight looks up what shade lies below them (src/render/wgsl/canopy.wgsl).
 */
import { ask } from '../shared/ask.ts';
import { at } from '../shared/at.ts';
import { V_BOX, V_DX, V_DZ, valleyAt } from '../shared/valley.ts';
import { beyond } from '../shared/core.ts';
import { sideAt, STRIP } from '../shared/valley-side.ts';
import { CANOPY, CELL, PLANT, WOODS_V } from '../shared/wild.ts';
import type { Grove, LandMaps } from '../render/water/landmaps.ts';
import { rest } from '../shared/breathe.ts';

/** Height of a tree and of the ground below it in one number, taken apart in wild.wgsl: `TREES` in wood.ts. */
const packed = (high: number, y: number): number => Math.min(63, high) + 64 * Math.round((y + 60) * 10);
/** Half the width of a crown and where it begins, as a share of the plant's height. */
const CROWN: readonly (readonly [half: number, from: number])[] = [[0.36, 0.22], [0.42, 0.12], [0.18, 0.08], [0.18, 0.14], [0.55, 0], [0.38, 0.04], [0.7, 0.3], [0, 0]];

export interface Canopy { w: number; h: number; /** highest and lowest leaves over every spot, as CANOPY says */ px: Uint8Array }
/** In the Don Valley a tree's height and that of the ground below it share a number: so do those that are there already. */
export function lifted(maps: Pick<LandMaps, 'trees'>): void { const t = maps.trees; for (let i = 2; i < t.length; i += 4) t[i] = packed(t[i]!, 0.16); }
/** All of them, and the map of their crowns. */
export async function fetchWoods(): Promise<(Pick<LandMaps, 'trees' | 'groves'> & { canopy: Canopy }) | null> {
  const r = await ask(at('/data/woods.bin')); if (!r.ok) return null; const b = await r.arrayBuffer(), v = new DataView(b), all = new Uint8Array(b); if (v.getUint32(0, true) !== WOODS_V) return null;
  const cells = v.getUint32(4, true), n = v.getUint32(8, true), trees = new Float32Array(n * 4), groves: Grove[] = [];
  const { texel, low, step } = CANOPY, w = Math.ceil((V_BOX.maxX - V_BOX.minX) / texel), h = Math.ceil((V_BOX.maxZ - V_BOX.minZ) / texel), px = new Uint8Array(w * h * 2); let o = 12 + cells * 8, t = 0;
  for (let c = 0; c < cells; c++) {
    const i = v.getInt16(12 + c * 8, true), j = v.getInt16(14 + c * 8, true), count = v.getUint16(16 + c * 8, true), small = v.getUint16(18 + c * 8, true) === 1, g: Grove = { first: t, count, x0: i * CELL + V_DX, z0: j * CELL + V_DZ, x1: (i + 1) * CELL + V_DX, z1: (j + 1) * CELL + V_DZ, top: small ? 4 : 30, low: small };
    const edge = beyond((i + 0.5) * CELL + V_DX, (j + 0.5) * CELL + V_DZ), side = edge > -CELL && edge < STRIP + CELL; // (else no plant of this cell stands anywhere near the side)
    groves.push(g); for (let k = 0; k < count; k++, o += 4, t++) {
      const x = (i + (all[o]! + 0.5) / 256) * CELL + V_DX, z = (j + (all[o + 1]! + 0.5) / 256) * CELL + V_DZ, high = all[o + 2]! / 9, kind = all[o + 3]! >> 5, y = Math.max(valleyAt(x, z), side ? sideAt(x, z) : -Infinity) + 0.05; trees[t * 4] = x; trees[t * 4 + 1] = z; trees[t * 4 + 2] = packed(high, y); trees[t * 4 + 3] = kind + (all[o + 3]! & 31) / 32 + 0.004;
      const [half, from] = CROWN[kind]!, R = half * high; if (R < 0.8 || kind === PLANT.grass) continue; const u = (x - V_BOX.minX) / texel - 0.5, s = (z - V_BOX.minZ) / texel - 0.5, e = Math.max(0.5, R / texel);
      for (let q = Math.max(0, Math.ceil(s - e)); q <= Math.min(h - 1, s + e); q++) for (let p = Math.max(0, Math.ceil(u - e)); p <= Math.min(w - 1, u + e); p++) {
        const d2 = ((p - u) ** 2 + (q - s) ** 2) / (e * e); if (d2 > 1) continue; const mid = y + high * (0.5 + from / 2), arch = high * (0.5 - from / 2) * Math.sqrt(1 - d2 * 0.8), up = Math.max(1, Math.min(255, Math.round((mid + arch - low) / step))), down = Math.max(1, Math.min(255, Math.round((mid - arch - low) / step))), m = (q * w + p) * 2;
        if (up > px[m]!) px[m] = up; if (!px[m + 1] || down < px[m + 1]!) px[m + 1] = down;
      }
    }
    if ((c & 15) === 15) await rest();
  }
  return { trees, groves, canopy: { w, h, px } };
}
