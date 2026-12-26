/** Which roads of the Don Valley sheet lie in the valley, below the streets of the table land: motorways and their ramps always, others where the ground says so. */
import { lineLen, pointAt, type Line } from '../data/streets-geom.ts';
import { reliefAt } from './relief.ts';

/** Metres below the streets from which on a road is one of the valley. */
export const LOW = 1.8;
/** The same for a ramp without a name between two streets of the table land: it bends too sharply for a road with rails on both sides, so where it is not much lower it stays with them. */
export const DEEP = 8;
/** The streets that run along the valley or down into it; all others belong to the table land, however steep they are. */
export const VALLEY_ROADS = /^(Bayview Avenue|Pottery Road|Rosedale Valley Road|Beechwood Drive|Royal Drive|Wilket Creek Road|Bayview Avenue Extension|Don Mills Road|River Street|St Dennis Drive)$/;
/** Those of them that are streets of the table land for the most part and go down only at one place. */
export const PARTLY = /^(Don Mills Road|River Street|St Dennis Drive)$/;
export function isLow(pts: Line, bridge: boolean, name = ''): boolean {
  if (name && !VALLEY_ROADS.test(name)) return false;
  const L = lineLen(pts), n = Math.max(2, Math.ceil(L / 6)), y = Array.from({ length: n + 1 }, (_, i) => { const p = pointAt(pts, (L * i) / n); return reliefAt(p.x, p.z); });
  if (bridge) { const ends = Math.max(y[0]!, y[n]!); return ends < -LOW && (ends < -9 || Math.min(...y) - ends > -9); } // (over the river down there; a bridge from rim to rim is a street of the table land)
  return Math.min(...y) < (name ? -LOW : -DEEP);
}
