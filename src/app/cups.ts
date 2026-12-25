/** Paper cups in the hands of whoever stands outside with a coffee. */
import { Geo } from '../core/geo.ts';
import { defineMaterial } from '../core/materials.ts';
import { ACT, type PedState } from '../sim/types.ts';
import type { Crowd } from '../world/crowd.ts';
import type { Objects } from '../world/objects.ts';

/** How many there can be at once. */
export const CUPS = 24;
const paper = defineMaterial('cup.paper', { color: [1, 1, 1], rough: 0.8, tint: true, noSnow: true });
const sleeve = defineMaterial('cup.sleeve', { color: [0.36, 0.23, 0.13], rough: 0.95, noSnow: true });
const lid = defineMaterial('cup.lid', { color: [0.05, 0.045, 0.045], rough: 0.45, noSnow: true });
/** Origin in the middle of the fist, +Y up. */
export function cupModel(): Geo[] {
  return [20, 8].map((n) => { const g = new Geo(); g.use(paper).cylinder([0, -0.055, 0], [0, 0.058, 0], 0.028, 0.041, n); g.use(sleeve).cylinder([0, -0.022, 0], [0, 0.032, 0], 0.0335, 0.0395, n, false); g.use(lid).cylinder([0, 0.058, 0], [0, 0.068, 0], 0.0435, 0.04, n); return g; });
}
export class Cups {
  private readonly at: [number, number, number] = [0, 0, 0]; private readonly was = new Map<number, [number, number, number]>();
  constructor(private readonly obj: Objects, private readonly model: number, private readonly first: number) {}
  update(s: PedState, crowd: Crowd): void {
    const f = this.obj.floats, u = this.obj.uints, at = this.at; let n = 0;
    if (crowd.drinks) for (let i = 0; i < s.count && n < CUPS; i++) {
      if (s.action[i] !== ACT.Drink || !crowd.grip(i, 'glass', at)) continue;
      const o = (this.first + n++) * 16, id = s.id[i]!, w = this.was.get(id), old = w && Math.abs(w[0] - at[0]) + Math.abs(w[1] - at[1]) + Math.abs(w[2] - at[2]) < 0.5 ? w : at;
      f[o] = at[0]; f[o + 1] = at[1]; f[o + 2] = at[2]; f[o + 3] = f[o + 7] = s.yaw[i]!; f[o + 4] = old[0]; f[o + 5] = old[1]; f[o + 6] = old[2]; f[o + 8] = f[o + 9] = 1; f[o + 10] = f[o + 11] = 0; u[o + 12] = PRINTS[id % PRINTS.length]!; u[o + 13] = 0; f[o + 14] = (id * 0.61803) % 1; f[o + 15] = 0;
      if (w) { w[0] = at[0]; w[1] = at[1]; w[2] = at[2]; } else this.was.set(id, [at[0], at[1], at[2]]);
    }
    if (this.was.size > CUPS * 4) this.was.clear(); this.obj.setDynamic(this.model, this.first, n);
  }
}
/** White, kraft brown, red, dark green (sRGB, 0xBBGGRR). */
const PRINTS = [0xeef0f2, 0xeef0f2, 0x7a9cc0, 0x2a26a8, 0x3c5a26];
