/** The concrete around the golden spectators, solved from photographs (camera fits of nine pictures): the slab's head, the two trays, the recess behind. Metres, see audience.ts. */
import type { P3 } from './clay.ts';

/** hw, ht: width below and height of the head; hp: how far head and trays stand out; k: rake (x per y); th, te: raked and upright end walls. Trays: xi, xo = inner and outer corner below, yb, yp = foot and top of the front wall, ye = top of the end walls. */
export const SLAB = { hw: 14.8, ht: 11.38, hp: 3.415, k: 0.594, th: 0.477, te: 0.429, U: { xi: -12.81, xo: -3.527, yp: -3.718, yb: -4.827, ye: -2.008 }, L: { xi: -15.137, xo: -3.561, yp: -7.707, yb: -8.815, ye: -6.323 } } as const;
/** Head, trays, wall and recesses of a group; mirrored for the north-east. */
export function walls(ne: boolean, floorAt = 0.5): Float32Array {
  const s = SLAB, P: number[] = [], m = ne ? -1 : 1, q = (a: P3, b: P3, c: P3, d: P3) => { const [A, B, C, D] = (ne ? [b, a, d, c] : [a, b, c, d]).map((p) => [p[0] * m, p[1], p[2]] as P3) as [P3, P3, P3, P3]; P.push(...A, ...B, ...C, ...A, ...C, ...D); };
  const z = s.hp, k = s.k, W = -14.72, wall = (y: number) => W + k * y; // raked edge of the wall
  q([-s.hw, 0, z], [0, 0, z], [0, s.ht, z], [-8.3, s.ht, z]); q([W, 0, 0], [0, 0, 0], [0, 0, z], [-s.hw, 0, z]); q([-s.hw, 0, z], [-8.3, s.ht, z], [-8.3, s.ht, 0], [W, 0, 0]);
  for (const t of ['U', 'L'] as const) {
    const { xi, xo, yp, yb, ye } = s[t], X = (y: number) => xi + k * (y - yb), th = s.th, te = s.te, fl = yp - floorAt, top = t === 'U' ? 0 : s.U.yb;
    q([xi, yb, z], [xo, yb, z], [xo, yp, z], [X(yp), yp, z]); q([X(yp), yp, z], [X(yp) + th, yp, z], [X(ye) + th, ye, z], [X(ye), ye, z]); q([xo - te, yp, z], [xo, yp, z], [xo, ye, z], [xo - te, ye, z]);
    q([xi, yb, 0], [xo, yb, 0], [xo, yb, z], [xi, yb, z]); q([xo, yb, z], [xo, yb, 0], [xo, ye, 0], [xo, ye, z]); q([xi, yb, 0], [xi, yb, z], [X(ye), ye, z], [X(ye), ye, 0]);
    q([X(ye), ye, z], [X(ye) + th, ye, z], [X(ye) + th, ye, 0], [X(ye), ye, 0]); q([xo - te, ye, z], [xo, ye, z], [xo, ye, 0], [xo - te, ye, 0]); q([X(yp) + th, yp, z], [xo - te, yp, z], [xo - te, yp, z - 0.45], [X(yp) + th, yp, z - 0.45]);
    q([xo - te, fl, z], [xo - te, ye, z], [xo - te, ye, 0], [xo - te, fl, 0]); q([X(fl) + th, fl, 0], [X(ye) + th, ye, 0], [X(ye) + th, ye, z], [X(fl) + th, fl, z]); q([X(fl) + th, fl, z], [xo - te, fl, z], [xo - te, fl, -1.6], [X(fl) + th, fl, -1.6]);
    q([wall(fl) - 1, fl, -1.6], [xo, fl, -1.6], [xo, top, -1.6], [wall(top) - 1, top, -1.6]); q([wall(top) - 1, top, -1.6], [xo, top, -1.6], [xo, top, 0.01], [wall(top) - 1, top, 0.01]); q([xo, fl, 0], [xo, fl, -1.6], [xo, top, -1.6], [xo, top, 0]); q([wall(fl) - 0.02, fl, -1.6], [wall(fl) - 0.02, fl, 0], [wall(top) - 0.02, top, 0], [wall(top) - 0.02, top, -1.6]); // recess: back, ceiling, sides
    q([xo, yb, 0], [0, yb, 0], [0, top, 0], [xo, top, 0]); q([wall(yb), yb, 0], [X(fl) + th, yb, 0], [X(fl) + th, fl, 0], [wall(fl), fl, 0]); // wall beside it
  }
  q([wall(s.L.yb - 9), s.L.yb - 9, 0], [0, s.L.yb - 9, 0], [0, s.L.yb, 0], [wall(s.L.yb), s.L.yb, 0]);
  return new Float32Array(P);
}
