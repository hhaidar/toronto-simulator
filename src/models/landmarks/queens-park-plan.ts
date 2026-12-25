/** Where things stand on the lawns before the Legislature: the walk, the drive, the planted beds. No models here, the planter and the baking tools read it too. Metres of the sheet "queenspark". */
import type { V3 } from '../../core/geo.ts';
import type { Bed } from './beds.ts';

/** Middle of the long walk, from the foot of the steps down to the monument: x, z. The drive crosses it between the second and the third point. */
export const WALK: readonly (readonly [number, number])[] = [[-7.25, 778.4], [-7.1, 791.6], [-7, 807.6], [-6.7, 837.2], [-6.8, 864.5], [-6.25, 920.2]];
export const WALK_HALF = 1.9;
/** The two tall flagpoles and the round beds about them. */
export const POLES: readonly { x: number; z: number; r: number; kind: 'canada' | 'ontario' }[] = [{ x: -37.1, z: 821, r: 4.6, kind: 'canada' }, { x: 24.1, z: 820.4, r: 4.3, kind: 'ontario' }];

const SOIL = 0.175, box = (x0: number, z0: number, x1: number, z1: number): V3[] => [[x0, SOIL, z0], [x0, SOIL, z1], [x1, SOIL, z1], [x1, SOIL, z0]];
/** Angled beds on both sides of the walk, each before a clipped hedge: first corner east of the walk, then west. */
const angled = (z: number, e: number, w: number): V3[][][] => [
  [box(-1.4 + e, z, 2.5 + e, z + 2.8), box(-1.4 + e, z + 2.8, 2 + e, z + 6.8), box(-2.7 + e, z + 6.8, -0.4 + e, z + 14.5)], [box(-15.4 + w, z, -11.8 + w, z + 3.3), box(-14.6 + w, z + 3.3, -11.8 + w, z + 7.5), box(-12.3 + w, z + 7.5, -10.7 + w, z + 15.1)]];
export const QUEENS_BEDS: Bed[] = [
  ...([[821.3, 0.1, -0.8], [845, 0, 0], [871.8, 0.1, 0], [895.5, -0.1, 0.6]] as const).flatMap(([z, e, w], i) => angled(z, e, w).map((soil) => ({ soil, recipe: i % 2 ? 1 : 4, full: 0.9 }))),
  ...POLES.map((p) => ({ recipe: 1, full: 1, soil: [Array.from({ length: 14 }, (_, i): V3 => [p.x + Math.cos(i * 0.4488) * p.r, SOIL, p.z - Math.sin(i * 0.4488) * p.r])] })),
];
