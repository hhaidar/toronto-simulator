/** What stands behind cargo doors: cartons, shelves, a hand truck; and the lining of the hold itself. */
import type { Geo, V3 } from '../../../core/geo.ts';
import { M } from '../../../core/materials.ts';
import { VM } from './mats.ts';

/** Inside of a hold: half width at the floor and at the ceiling, front wall, back end, floor, ceiling. */
export interface Hold { x: number; xt?: number; /** Where it ends at the top, for a body that is round there. */ zt?: number; z0: number; z1: number; y0: number; y1: number; floor?: number; front?: number }

/** Floor, walls, ceiling and front wall, all facing inwards. Unseen while the door is shut. */
export function lining(g: Geo, k: Hold): void {
  const { x, z0, z1, y0, y1 } = k, t = k.xt ?? x, e = k.zt ?? z1;
  g.use(k.floor ?? M.wood).quad([-x, y0, z1], [x, y0, z1], [x, y0, z0], [-x, y0, z0]);
  g.use(VM.lining).quad([-t, y1, z0], [t, y1, z0], [t, y1, e], [-t, y1, e]);
  for (const s of [1, -1]) { const q: [V3, V3, V3, V3] = [[s * x, y0, z0], [s * x, y0, z1], [s * t, y1, e], [s * t, y1, z0]]; if (s > 0) g.quad(...q); else g.quad(q[1], q[0], q[3], q[2]); }
  g.use(k.front ?? VM.lining).quad([-x, y0, z0], [x, y0, z0], [t, y1, z0], [-t, y1, z0]);
}

/** A carton by the middle of its footprint, its lower side, and width, height, depth. */
export type Carton = [x: number, y: number, z: number, w: number, h: number, d: number];
/** Only the faces that can be seen from the back are made. Close by with a strip of tape, some with a label. */
export function cartons(g: Geo, lod: number, l: Carton[]): void {
  l.forEach(([x, y, z, w, h, d], i) => {
    const cy = y + h / 2, zb = z + d / 2, tote = i % 5 === 3;
    g.use(tote ? VM.trim : i % 7 === 5 ? VM.lining : VM.card).box(x, cy, z, w, h, d, `yz${x < -0.3 ? 'x' : x > 0.3 ? 'X' : ''}`);
    if (lod || tote) return;
    const t = 0.03, o = 0.004, drop = Math.min(0.14, h * 0.4);
    g.use(VM.lining).quad([x - t, y + h - drop, zb + o], [x + t, y + h - drop, zb + o], [x + t, y + h + o, zb + o], [x - t, y + h + o, zb + o]);
    if (i % 2 === 0) { const a = x + w * 0.18, b = Math.min(x + w / 2 - 0.03, a + 0.15), c = y + h * 0.3; g.use(VM.plate).quad([a, c, zb + o], [b, c, zb + o], [b, c + 0.1, zb + o], [a, c + 0.1, zb + o]); }
  });
}

/** Two-wheeled hand truck standing flat against a wall at x, its frame from z0 to z1. */
export function handTruck(g: Geo, x: number, y: number, z0: number, z1: number, mat: number): void {
  const m = (z0 + z1) / 2, s = -Math.sign(x);
  g.use(mat).tube([[x, y + 0.1, z0], [x, y + 1.05, z0], [x, y + 1.24, z0 + 0.09], [x, y + 1.24, z1 - 0.09], [x, y + 1.05, z1], [x, y + 0.1, z1]], 0.015, 5, false);
  for (const h of [0.32, 0.62, 0.92]) g.box(x, y + h, m, 0.018, 0.035, z1 - z0, 'zZ');
  g.use(VM.alloy).box(x + s * 0.13, y + 0.05, m, 0.26, 0.012, z1 - z0 + 0.06);
  g.use(VM.rubber); for (const z of [z0 - 0.05, z1 + 0.05]) g.cylinder([x - s * 0.02, y + 0.13, z - 0.03], [x - s * 0.02, y + 0.13, z + 0.03], 0.125, 0.125, 10);
}
