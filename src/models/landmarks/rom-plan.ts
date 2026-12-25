/** Raised planting beds on the square before the Crystal. No models here, the planter reads it too. Metres of the sheet "queenspark"; outlines from OpenStreetMap, height of the walls after photographs of 2021. */
import type { V3 } from '../../core/geo.ts';
import type { Bed } from './beds.ts';

/** Outlines, counter-clockwise from above. */
export const ROM_PLANTERS: number[][] = [[-115.8, 24.4, -115.9, 26.9, -104, 29.1, -100.4, 28.3, -100.5, 27.6], [-94, 22.8, -94.9, 27.3, -88.5, 26.2, -88.8, 22.7], [-82.1, 22.9, -82.4, 25, -81.5, 25, -79.4, 23.4, -79.6, 22.9], [-109, 20, -109.5, 22.1, -99.5, 23.9, -98.6, 19]];
/** Height of the walls and of the earth in them, thickness of the walls. */
export const WALL = 0.6, EARTH = 0.52, RIM = 0.16;
/** The outline moved inwards by `d`. */
export function shrunk(r: number[], d: number): [number, number][] {
  const n = r.length / 2, P = (i: number): [number, number] => [r[((i + n) % n) * 2]!, r[((i + n) % n) * 2 + 1]!];
  return Array.from({ length: n }, (_, i) => { const [a, b, c] = [P(i - 1), P(i), P(i + 1)], e = (p: [number, number], q: [number, number]): [number, number, number] => { const l = Math.hypot(q[0] - p[0], q[1] - p[1]), nx = (q[1] - p[1]) / l, nz = -(q[0] - p[0]) / l; return [nx, nz, nx * p[0] + nz * p[1] + d]; }, [a0, b0, c0] = e(a, b), [a1, b1, c1] = e(b, c), k = a0 * b1 - a1 * b0; return Math.abs(k) < 1e-3 ? [b[0] + a0 * d, b[1] + b0 * d] : [(c0 * b1 - c1 * b0) / k, (a0 * c1 - a1 * c0) / k]; });
}
export const ROM_BEDS: Bed[] = ROM_PLANTERS.map((r) => ({ recipe: 4, full: 1, soil: [shrunk(r, RIM + 0.02).map(([x, z]): V3 => [x, EARTH, z])] }));
