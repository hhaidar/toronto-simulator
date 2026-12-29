import { EARLY, EAST } from './sheets.ts';
import { WORLD } from './geo-ref.ts';
import { V_BOX, VALLEY } from './valley.ts';

/** Where a low road of the Don Valley goes on with fewer lanes, or gets more of them, the narrower of the two widens towards the other, as a lane does that comes to its end: on the parkway on its right-hand side. */
export interface FlareRoad { a: number; b: number; width: number; cls: string; pts: ArrayLike<number>; name: string; fwd: number }
/** Metres over which it does. */
const FLARE = 52;
/** Metres that a road is wider at its beginning and at its end. `at`: the roads that meet at a node. */
export function flares<R extends FlareRoad>(e: R, at: (node: number) => readonly R[]): [number, number] {
  const more = (n: number): number => { const l = at(n); if (l.length !== 2) return 0; const f = l[0] === e ? l[1]! : l[0]!; return f !== e && f.cls === e.cls && f.width > e.width + 0.3 ? f.width - e.width : 0; }; return [more(e.a), more(e.b)];
}
export const flareReach = (f: readonly [number, number], L: number): number => Math.min(FLARE, L * (f[0] && f[1] ? 0.48 : 0.96));
/** Metres that it is wider s metres from its beginning, L being its length. */
export function widened(f: readonly [number, number], s: number, L: number): number {
  if (!f[0] && !f[1]) return 0; const far = flareReach(f, L), k = (d: number): number => { const t = 1 - Math.max(0, Math.min(1, d / far)); return t * t * (3 - 2 * t); }; return f[0] * k(s) + f[1] * k(L - s);
}
/** The same on the left-hand side and on the right-hand side: to where the edges of the wider road are. */
export function spread<R extends FlareRoad>(e: R, at: (node: number) => readonly R[], L: number): (s: number) => [left: number, right: number] {
  const f = flares(e, at), share = [0, 1].map((end) => { if (!f[end]) return 0; const n = end ? e.b : e.a, g = at(n).find((q) => q !== e)!, p = e.pts, m = p.length, i = end ? m - 2 : 0, j = end ? m - 4 : 0, dx = p[j + 2]! - p[j]!, dz = p[j + 3]! - p[j + 1]!, l = Math.hypot(dx, dz) || 1, q = g.a === n ? 0 : g.pts.length - 2, o = (-(g.pts[q]! - p[i]!) * dz + (g.pts[q + 1]! - p[i + 1]!) * dx) / l; return Math.max(0, Math.min(1, 0.5 - o / f[end]!)); });
  return (s) => { const a = widened([f[0], 0], s, L), b = widened([0, f[1]], s, L); return !f[0] && !f[1] ? [0, 0] : [a * share[0]! + b * share[1]!, a * (1 - share[0]!) + b * (1 - share[1]!)]; };
}
/** The Gardiner Expressway has no shoulder downtown: metres that it is narrower on its right-hand side where the map of the valley goes on into that one. */
export function slim(e: { name: string; cls: string; fwd: number }, x: number): number { if (!VALLEY || (EAST && x < EARLY.x) || x > V_BOX.minX + 240 || e.cls !== 'motorway' || e.fwd < 2 || e.name !== 'Gardiner Expressway') return 0; const t = Math.min(1, (V_BOX.minX + 240 - x) / 140); return 2.3 * t * t * (3 - 2 * t); }
