/** The concrete tub of squares and pavements, with earth in it. What grows there comes from src/world/planting.ts and changes with the seasons. */
import type { PropSpec } from './kit.ts';
import { P } from './mats.ts';

export const planter: PropSpec = {
  lodDist: [15, 45], maxDist: 240, solid: 0.62,
  build(k) {
    const W = 1.16, H = 0.56, s = 0.49, y = H - 0.05; k.move(0, 0, 0, (q) => { q.mat(P.concreteDark).slab(0, 0, 0.05, 0, W - 0.14, W - 0.14, 0, 'yY'); q.mat(P.concrete).slab(0, 0.05, H - 0.07, 0, W - 0.04, W - 0.04, 0.02, 'Yy'); for (const e of [-1, 1]) q.box(e * (W / 2 - 0.05), H - 0.045, 0, 0.1, 0.09, W, 0.014).box(0, H - 0.045, e * (W / 2 - 0.05), W - 0.19, 0.09, 0.1, 0.014); });
    k.mat(P.mulch); k.g.quad([-s, y, s], [s, y, s], [s, y, -s], [-s, y, -s]);
  },
};
