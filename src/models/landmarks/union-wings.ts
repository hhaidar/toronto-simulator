/**
 * The long wings of Union Station towards Front, Bay and York Street: piers, and between them sunk strips with three windows one over the other. The rooms behind the panes, with their blinds
 * and lamps, come from the city's wall shader: a thin box of glass stands behind the openings (`wingRooms`).
 */
import type { Geo, V2 } from '../../core/geo.ts';
import { Face, band, inset, rect, reveal, sheet, slab } from './kit.ts';
import { FacadeStyle, PANES, rec, type BuildingRec } from './facade.ts';
import { GL, L } from './mats.ts';
import { US } from './stone.ts';
import { U } from './union-mats.ts';

/** One wall: its line on the plan, left edge of the first window, from window to window, how many, how wide. */
export interface Wing { a: V2; b: V2; first: number; pitch: number; n: number; w: number }
export const WINGS: Wing[] = [
  { a: [99, -22.2], b: [40.3, -22.2], first: 0.45, pitch: 3.99, n: 15, w: 1.5 }, { a: [-40.3, -22.2], b: [-99, -22.2], first: 0.85, pitch: 3.99, n: 15, w: 1.5 },
  { a: [114.4, 26.2], b: [114.4, -12.9], first: 1.3, pitch: 3.72, n: 10, w: 1.5 }, { a: [-114.4, -12.9], b: [-114.4, 26.2], first: 1.3, pitch: 3.72, n: 10, w: 1.5 },
];
const ROWS: V2[] = [[1.45, 4.35], [6.15, 8.65], [10.3, 12.15]], SUNK = 0.08, GLASS = 0.36, EDGE = 0.24;

export function wings(g: Geo, hi: boolean): void {
  for (const q of WINGS) {
    const f = Face.from(...q.a, ...q.b), us = Array.from({ length: q.n }, (_, i) => q.first + i * q.pitch);
    if (!hi) { g.use(U.stone); sheet(g, f, rect(0, 0.1, f.len, US.top)); g.use(GL.dim); for (const u of us) for (const [a, b] of ROWS) sheet(g, f, rect(u, a, u + q.w, b), [], 0.14); continue; }
    // the strips are cut out of the wall and lie a little behind it; at the ends of a wall they may touch its edge
    const strips = us.map((u) => rect(Math.max(0.02, u - EDGE), 1.24, Math.min(f.len - 0.02, u + q.w + EDGE), 12.42)); g.use(U.stone); sheet(g, f, rect(0, 0.1, f.len, US.top), strips);
    for (const [i, s] of strips.entries()) {
      const u = us[i]!, [s0, s1] = [s[0]![0], s[1]![0]], h = ROWS.map(([a, b]) => rect(u, a, u + q.w, b)); g.use(U.smooth); reveal(g, f, s, 0, -SUNK); sheet(g, f, s, h, -SUNK);
      for (const [k, l] of h.entries()) {
        const [v0, v1] = ROWS[k]!, m = (v0 + v1) / 2, c = u + q.w / 2, d = -GLASS; g.use(U.smooth); reveal(g, f, l, -SUNK, d - 0.02); slab(g, f, u - 0.1, v0 - 0.15, u + q.w + 0.1, v0, -SUNK, 0.07); if (k) { const t = ROWS[k - 1]![1] + 0.24, b = v0 - 0.32; for (const [a, z, e, y] of [[s0 + 0.1, t, s1 - 0.1, t + 0.05], [s0 + 0.1, b - 0.05, s1 - 0.1, b], [s0 + 0.1, t + 0.05, s0 + 0.15, b - 0.05], [s1 - 0.15, t + 0.05, s1 - 0.1, b - 0.05]] as const) if (b > t + 0.2) slab(g, f, a, z, e, y, -SUNK, -SUNK + 0.03); }
        g.use(L.frameDark); const inner = inset(l, 0.075); band(g, f, l, inner, d + 0.1); reveal(g, f, inner, d + 0.1, d + 0.01); slab(g, f, u + 0.07, m - 0.035, u + q.w - 0.07, m + 0.035, d + 0.01, d + 0.085, 'lr'); slab(g, f, c - 0.02, v0 + 0.07, c + 0.02, v1 - 0.07, d + 0.01, d + 0.05, 'tb');
      }
    }
    g.use(U.plinth); slab(g, f, 0, 0.02, f.len, 1.02, 0, 0.07, 'lrb'); g.use(U.smooth); slab(g, f, 0, 1.02, f.len, 1.16, 0, 0.1, 'lr');
  }
}
/** Panes with rooms, in the world. */
export const wingRooms = (world: (r: number[]) => number[]): BuildingRec[] => WINGS.map((q, i) => {
  const f = Face.from(...q.a, ...q.b), u0 = q.first - (q.pitch - q.w) / 2, u1 = u0 + q.n * q.pitch, P = (u: number, d: number): number[] => { const p = f.p(u, 0, d); return [p[0], p[2]]; };
  return rec(world([...P(u0, -GLASS), ...P(u1, -GLASS), ...P(u1, -1.9), ...P(u0, -1.9)]), 0.5, 13.4, FacadeStyle.GlassCurtain, { floorH: 4.3, bayW: q.pitch, tier: 1, use: 0, seed: 211 + i, glass: [66, 74, 78], wall: [150, 140, 122], trim: [40, 40, 38], skin: PANES, name: 'Union Station' });
});
