/**
 * Fronts whose glass is drawn by the city's wall shader: the wall itself with its openings, frames and bars stands in front of a thin record of `PANES`
 * (facade.ts), so the windows get rooms, blinds and lights after dark without a triangle of their own. Also what hangs on such fronts: glass canopies, flags.
 */
import { Geo, type V2, type V3 } from '../../core/geo.ts';
import { flag } from './dress.ts';
import { Face, band, beam, inset, lerp, rect, reveal, sheet, slab } from './kit.ts';
import { GL, L } from './mats.ts';
import type { FlagKind } from '../../shared/flags.ts';

/** The glass stands this far behind the wall. */
export const DEEP = 0.3;
export interface Opening { loop: V2[]; /** lights side by side */ n: number; /** heights of the rails */ rows: number[]; frame?: number }

/** Highest point of an opening above u. */
const topAt = (loop: V2[], u: number): number => { let best = -1e9; for (let i = 0; i < loop.length; i++) { const a = loop[i]!, b = loop[(i + 1) % loop.length]!; if (Math.abs(a[0] - b[0]) < 1e-6 || (a[0] - u) * (b[0] - u) > 0) continue; best = Math.max(best, a[1] + ((u - a[0]) / (b[0] - a[0])) * (b[1] - a[1])); } return best; };
/** Left and right end of an opening at height v. */
const across = (loop: V2[], v: number): V2 => { let a = 1e9, b = -1e9; for (let i = 0; i < loop.length; i++) { const p = loop[i]!, q = loop[(i + 1) % loop.length]!; if (Math.abs(p[1] - q[1]) < 1e-6 || (p[1] - v) * (q[1] - v) > 0) continue; const u = p[0] + ((v - p[1]) / (q[1] - p[1])) * (q[0] - p[0]); a = Math.min(a, u); b = Math.max(b, u); } return [a, b]; };
/** Frame and bars of an opening, just in front of the glass: n lights side by side, rails at the heights `rows`. */
export function bars(g: Geo, f: Face, loop: V2[], n: number, rows: number[], mat: number, t = 0.08, b = 0.06, deep = DEEP): void {
  const d = -deep, us = loop.map((p) => p[0]), u0 = Math.min(...us), u1 = Math.max(...us), v0 = Math.min(...loop.map((p) => p[1])), inn = inset(loop, t); g.use(mat); band(g, f, loop, inn, d + 0.09); reveal(g, f, inn, d + 0.09, d);
  for (let i = 1; i < n; i++) { const u = lerp(u0, u1, i / n); slab(g, f, u - b / 2, v0 + t, u + b / 2, topAt(loop, u) - t * 0.7, d, d + 0.07, 'tb'); }
  for (const v of rows) { const [a, c] = across(loop, v + 1e-4); if (c > a) slab(g, f, a + t * 0.6, v - b / 2, c - t * 0.6, v + b / 2, d, d + 0.065, 'lr'); }
}
/** Wall with openings: sheet, reveals, bars, and the back of the parapet down to `roof` (none if it is not above the wall's foot). */
export function front(g: Geo, hi: boolean, f: Face, u0: number, v0: number, u1: number, v1: number, mat: number, holes: Opening[], roof = -1, bar: number = L.frameDark): void {
  g.use(mat); sheet(g, f, rect(u0, v0, u1, v1), holes.map((h) => h.loop), 0); const b = f.back(-0.42), U = f.len; if (roof > v0) { g.quad(b.p(U - u1, roof), b.p(U - u0, roof), b.p(U - u0, v1), b.p(U - u1, v1)); g.quad(f.p(u0, v1, 0), f.p(u1, v1, 0), f.p(u1, v1, -0.42), f.p(u0, v1, -0.42)); g.quad(f.p(u0, roof, -0.42), f.p(u0, roof, 0), f.p(u0, v1, 0), f.p(u0, v1, -0.42)); g.quad(f.p(u1, roof, 0), f.p(u1, roof, -0.42), f.p(u1, v1, -0.42), f.p(u1, v1, 0)); }
  if (hi) for (const h of holes) { g.use(mat); reveal(g, f, h.loop, 0, -DEEP); bars(g, f, h.loop, h.n, h.rows, h.frame ?? bar); }
}
/** Glass roof over the pavement on n + 1 steel arms, held by rods from the wall. */
export function canopy(g: Geo, hi: boolean, f: Face, u0: number, u1: number, v: number, out: number, n: number, up = 1.7, steel: number = L.steelWhite): void {
  g.use(GL.rail); slab(g, f, u0, v, u1, v + 0.04, 0.01, out); g.use(steel); beam(g, f.p(u0, v - 0.055, out), f.p(u1, v - 0.055, out), 0.09, 0.16); if (!hi) return; beam(g, f.p(u0, v - 0.04, out * 0.5), f.p(u1, v - 0.04, out * 0.5), 0.05, 0.07);
  for (let i = 0; i <= n; i++) { const u = lerp(u0 + 0.12, u1 - 0.12, i / n); beam(g, f.p(u, v - 0.07, 0), f.p(u, v - 0.07, out), 0.07, 0.13, [0, 1, 0], false); beam(g, f.p(u, v + up, 0), f.p(u, v, out - 0.15), 0.035, 0.035, [0, 1, 0], false); slab(g, f, u - 0.09, v + up - 0.14, u + 0.09, v + up + 0.14, 0, 0.05, ''); }
}
/** Pole with its foot at p and a flag on it. */
export function flagpole(g: Geo, hi: boolean, p: V3, h: number, kind: FlagKind): void {
  const [x, y, z] = p; g.use(L.steelWhite); g.cylinder(p, [x, y + h, z], 0.055, 0.035, hi ? 7 : 4, 'top'); if (!hi) return; g.use(L.brass); g.ellipsoid([x, y + h + 0.05, z], [0.08, 0.08, 0.08], 6, 4); flag(g, [x, y + h - 1.45, z], [1, 0], 1.3, kind);
}
