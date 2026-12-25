/** Canopy and names on the Loblaws block as they were in August 2026: over the pavement of Bathurst Street with the names of the shops standing on it, the old name of the company on its steel frame, big letters over Lake Shore Boulevard, the upright sign at the east corner, the names of the offices on the edge of the glass box. Sizes and places are measured in a photograph (docs/credits/places-loblaws.md); plain letters, no emblems. Model space. */
import type { Geo, V3 } from '../../core/geo.ts';
import { Face, lerp, shift, slab } from './kit.ts';
import { letters, lettersWidth, Plane, type CutName, type LetterOpts, type Sheet } from './letters.ts';
import { ADD, NORTH, NORTH_END, NORTH_FROM, OX, OZ, RING, SOUTH, WEST } from './loblaws-plan.ts';
import { block, W } from './loblaws-walls.ts';
import type { PropLight } from './types.ts';

const HOUSE = shift([...RING], -OX, -OZ), WALLS = Face.ring(HOUSE), west = WALLS[WEST]!, south = WALLS[SOUTH]!, north = WALLS[NORTH]!;
/** A line of letters fitted to a width. */
export const line = (g: Geo, f: Sheet, cut: CutName, t: string, u: number, v: number, h: number, w: number, ink: number, o: LetterOpts = {}): void => { letters(g, f, cut, t, u, v, h, { center: true, sx: w / lettersWidth(cut, t, h, o.track ?? 0), tol: 0.03, face: ink, side: ink, ...o }); };

/** Underside and top of the canopy, how far it reaches out, how far it goes around the corner to the boulevard. */
const Y0 = 3.85, Y1 = 4.18, OUT = 2.05, TURN = 6.7;
export function canopy(g: Geo, x: Geo | null): void {
  const [nx, nz, sx, sz] = HOUSE as [number, number, number, number], x1 = north.p(NORTH_FROM + 6, 0)[0], e = 0.02; g.use(W.dark);
  g.extrude([x1, nz - OUT, nx - OUT, nz - OUT, sx - OUT, sz + OUT, sx + TURN, sz + OUT, sx + TURN, sz - e, sx + e, sz - e, nx + e, nz + e, x1, nz + e], Y0, Y1, { top: true, bottom: true }); if (!x) return;
  // lamps under it
  const lamp = (f: Face, u: number): void => { const p = f.p(u, Y0 - 0.006, 1.2), a = Math.abs(f.ux) > 0.5 ? 0.5 : 0.05, b = 0.55 - a; g.cap([p[0] - a, p[2] - b, p[0] - a, p[2] + b, p[0] + a, p[2] + b, p[0] + a, p[2] - b], p[1], false); };
  g.use(W.glow); for (let i = 0; i < 15; i++) lamp(north, NORTH_END - 1.1 - i * 3); for (const u of [1.6, 4.4, 7.9, 10.9, 14.2, 17.2, 20.3, 23.3, 26.4, 29.4, 32.4, 35.5, 38.5, 41.6, 44.6, 47.8]) lamp(west, u); lamp(south, 2); lamp(south, 5);
  const top = Y1 + 0.05, d = OUT - 0.4, bar = (f: Face, a: number, b: number): void => { g.use(W.dark); slab(g, f, a, Y1, b, top, d - 0.02, d + 0.12, 'b'); };
  bar(west, -0.6, 7.4); line(g, west, 'black', 'Loblaws', 3.4, top, 1.42, 7.3, W.sign, { d, depth: x ? 0.16 : 0, tol: x ? 0.007 : 0.06, side: W.silver }); bar(north, north.len - 7.4, north.len + 0.6); line(g, north, 'black', 'Loblaws', north.len - 3.4, top, 1.42, 7.3, W.sign, { d, depth: x ? 0.16 : 0, tol: x ? 0.007 : 0.06, side: W.silver });
  bar(west, 9.2, 22.2); line(x, west, 'sans', 'SHOPPERS DRUG MART', 15.7, top, 0.6, 12.4, W.red, { d, depth: 0.08, track: 0.22, tol: 0.045 }); bar(west, 30.8, 35.4); line(x, west, 'geo', 'JOE FRESH', 33.1, top, 0.55, 4.2, W.orange, { d, depth: 0.08, track: 0.06, tol: 0.035 });
  bar(south, 1.9, 6.7); line(x, south, 'geo', 'JOE FRESH', 4.3, top, 0.6, 4.4, W.orange, { d, depth: 0.08, track: 0.06, tol: 0.035 });
}

/** Names on the walls and on the roof. */
export function names(g: Geo, x: Geo | null): void {
  // white letters over the first row of windows on Bathurst Street, on two rails
  const D = 0.56; g.use(W.dark); for (const v of [8.98, 10.02]) slab(g, west, 23.9, v, 49.1, v + 0.06, D - 0.1, D - 0.03, v > 9 ? '' : 'b'); if (x) { g.use(W.dark); for (const u of [24.85, 30.95, 37, 43.45, 48.4]) slab(g, west, u - 0.05, 8.9, u + 0.05, 10.12, 0.2, D - 0.1, ''); }
  if (x) { const o = { d: D - 0.03, depth: 0.07, track: 0.2, tol: 0.022 }; line(x, west, 'narrow', 'LOBLAW', 27.95, 8.92, 1.22, 6.4, W.sign, o); line(x, west, 'narrow', 'GROCETERIAS', 38.75, 8.92, 1.22, 11.5, W.sign, o); line(x, west, 'narrow', 'CO.', 47.45, 9.66, 0.44, 1.1, W.sign, { ...o, depth: 0 }); line(x, west, 'narrow', 'LIMITED', 47.55, 8.92, 0.5, 2.7, W.sign, { ...o, depth: 0 }); }
  // the big name on the wall over the boulevard
  g.use(W.dark); for (const v of [9.75, 11.05]) slab(g, south, 40.6, v, 51.6, v + 0.08, 0.27, 0.42, ''); line(g, south, 'black', 'Loblaws', 46.1, 9.42, 2.2, 11.3, W.sign, { d: 0.42, depth: x ? 0.2 : 0, tol: x ? 0.012 : 0.06, side: W.silver });
  // upright sign at the east corner, square to the wall: the name reads upwards, the blue foot shows the way to the parking around the corner
  { const at = south.p(south.len - 0.35, 0, 0), X = at[0], z0 = at[2] + 0.62, z1 = z0 + 1.7, m = (z0 + z1) / 2, t = 0.15; g.use(W.board); g.extrude([X - t, z0, X - t, z1, X + t, z1, X + t, z0], 9.72, 16.6, { top: true }); g.use(W.blue); g.extrude([X - t, z0, X - t, z1, X + t, z1, X + t, z0], 8.05, 9.72, { bottom: true });
    g.use(W.dark); for (const v of [8.5, 11.2, 13.9, 16.2]) { g.box(X, v, (at[2] + 0.2 + z0) / 2, 0.09, 0.09, z0 - at[2] - 0.2 + 0.02); if (x) x.use(W.dark).box(X, v + 0.2, z0 - 0.12, 0.26, 0.24, 0.2); }
    if (x) for (const s of [-1, 1]) { const o: V3 = [X + s * (t + 0.008), 0, m], up = new Plane(o, [0, 1, 0], [0, 0, s]), lie = new Plane(o, [0, 0, -s], [0, 1, 0]); letters(x, up, 'black', 'Loblaws', 10.55, -0.42, 1.05, { sx: 5.7 / lettersWidth('black', 'Loblaws', 1.05), tol: 0.02, face: W.ink, side: W.ink, d: 0 }); letters(x, lie, 'sans', 'P', s < 0 ? 0.2 : -0.2, 8.42, 0.95, { center: true, tol: 0.02, face: W.board, side: W.board, d: 0 });
      // (the arrow points north: to the left from the west, to the right from the east)
      const q = (a: number, b: number): V3 => lie.p(s * a, b, 0); x.use(W.board); const tri = (a: V3, b: V3, c: V3): void => { const n: V3 = [s, 0, 0], v = [a, b, c].map((p) => x.v(p, n, 0, 0)) as [number, number, number]; if (s > 0) x.tri(v[0], v[1], v[2]); else x.tri(v[0], v[2], v[1]); }; tri(q(0.72, 8.9), q(0.42, 9.12), q(0.42, 8.68)); tri(q(0.44, 8.94), q(0.2, 8.94), q(0.2, 8.86)); tri(q(0.44, 8.94), q(0.2, 8.86), q(0.44, 8.86)); } }
  // on the edge of the glass box: the digital offices to the south, the bank to the west
  const B = ADD.box, [bw, bs] = Face.ring(shift([B.r[0], B.r[1], B.r[0], B.r[3], B.r[2], B.r[3], B.r[2], B.r[1]], -OX, -OZ)) as [Face, Face], y = B.v[1], d = -0.42;
  g.use(W.dark); slab(g, bs, 1.9, y + 0.42, 11.3, y + 0.54, d - 0.1, d + 0.02, ''); if (x) for (let i = 0; i <= 6; i++) { const u = lerp(2, 11.2, i / 6); g.use(W.dark); slab(g, bs, u - 0.04, y, u + 0.04, y + 0.42, d - 0.08, d, 'tb'); } line(g, bs, 'geo', 'Loblaw Digital', 6.6, y + 0.54, 1.2, 9.1, W.sign, { d: d - 0.1, depth: x ? 0.12 : 0, tol: x ? 0.028 : 0.06, side: W.silver });
  g.use(W.board); const u0 = 29.05, u1 = 32.95; block(g, bw, u0 + 0.75, y + 0.7, u1, y + 1.98, d - 0.12, d, ''); g.use(W.red); block(g, bw, u0, y + 0.7, u0 + 0.75, y + 1.98, d - 0.12, d, ''); g.use(W.dark); for (const u of [u0 + 0.4, u1 - 0.4]) slab(g, bw, u - 0.04, y, u + 0.04, y + 0.7, d - 0.1, d - 0.02, 'tb'); if (x) line(x, bw, 'sans', 'PC Financial', u0 + 2.35, y + 1.16, 0.42, 2.8, W.ink, { d: d + 0.006, depth: 0, tol: 0.03 });
}
export const SIGN_LIGHTS = (): PropLight[] => [...[52, 64, 76, 86].map((u): PropLight => ({ pos: north.p(u, 3.7, 1.2), color: [1, 0.9, 0.76], intensity: 22, range: 8, dir: [0, -1, 0], cone: 1.2 })), ...[4, 13, 22, 31, 40, 48].map((u): PropLight => ({ pos: west.p(u, 3.7, 1.2), color: [1, 0.9, 0.76], intensity: 22, range: 8, dir: [0, -1, 0], cone: 1.2 }))];
