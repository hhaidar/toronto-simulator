/** The modelled part of a sheet as polygons and cuts, for the tools (src/shared/core.ts says it for single places). On a sheet without a band all of this is the rectangle. */
import { BAND, beyond, PIECES } from '../../src/shared/core.ts';
import { buffer, inter, rect, union, type Line, type Paths } from '../data/streets-geom.ts';

const made = new Map<number, Paths>();
/** The modelled part grown by m metres. */
export function corePaths(m: number): Paths {
  let p = made.get(m); if (p) return p; const all = PIECES.map((q) => { const box = rect(q.minX - m, q.minZ - m, q.maxX + m, q.maxZ + m); return q.band ? inter(box, union(...q.band.map((b) => buffer([[...b.line]], b.half + m, 'round')))) : box; });
  p = all.length > 1 ? union(...all) : all[0]!; made.set(m, p); return p;
}

export interface Piece { pts: Line; cutA: boolean; cutB: boolean }
/** A line that is already cut to the rectangle, cut to the band as well; pieces know which ends were cut. */
export function cutToBand(c: Piece, m: number): Piece[] {
  if (!BAND) return [c]; const out: Piece[] = [], inside = (x: number, z: number): boolean => beyond(x, z) <= m, STEP = 5; let cur: Piece | null = null, px = c.pts[0]!, pz = c.pts[1]!, was = inside(px, pz); if (was) out.push(cur = { pts: [px, pz], cutA: c.cutA, cutB: false });
  for (let i = 2; i < c.pts.length; i += 2) {
    const ax = c.pts[i - 2]!, az = c.pts[i - 1]!, bx = c.pts[i]!, bz = c.pts[i + 1]!, n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / STEP));
    for (let k = 1; k <= n; k++) {
      const x = ax + ((bx - ax) * k) / n, z = az + ((bz - az) * k) / n, now = inside(x, z);
      if (now !== was) { let u = 0, v = 1; for (let j = 0; j < 24; j++) { const t = (u + v) / 2; if (inside(px + (x - px) * t, pz + (z - pz) * t) === was) u = t; else v = t; } const t = now ? v : u, ex = px + (x - px) * t, ez = pz + (z - pz) * t; if (now) out.push(cur = { pts: [ex, ez], cutA: true, cutB: false }); else { cur!.pts.push(ex, ez); cur!.cutB = true; cur = null; } }
      px = x; pz = z; was = now;
    }
    cur?.pts.push(bx, bz);
  }
  if (cur) cur.cutB = c.cutB; return out.filter((q) => q.pts.length >= 4 && Math.hypot(q.pts.at(-2)! - q.pts[0]!, q.pts.at(-1)! - q.pts[1]!) + q.pts.length > 5);
}
