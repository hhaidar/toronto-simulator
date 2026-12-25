/** An escalator in the open, in the same shape as those behind glass (src/shared/rides.ts). Here it is part of a building, so its steps stand still. */
import type { Geo, V3 } from '../../core/geo.ts';
import { defineMaterial, M } from '../../core/materials.ts';
import { rideAt, rideFaces, rideLength, rideRun, RIDE, stepFaces, type RideFace, type RideStuff } from '../../shared/rides.ts';
import type { Face } from './kit.ts';

const COMB = defineMaterial('lm.ride.comb', { color: [0.72, 0.5, 0.06], rough: 0.5 }), STEP = defineMaterial('lm.ride.step', { color: [0.3, 0.31, 0.32], rough: 0.45, metal: 0.5 }), EDGE = defineMaterial('lm.ride.edge', { color: [0.75, 0.56, 0.1], rough: 0.6 }), PLATE = defineMaterial('lm.ride.plate', { color: [0.45, 0.46, 0.47], rough: 0.45, metal: 0.6 });
/** Climbs towards the wall `f` and lands on top of it, its middle at u: from height y0 up to y1, the upper comb `d` in front of the wall. */
export function escalator(g: Geo, hi: boolean, f: Face, u: number, y0: number, y1: number, m: { steel: number; clad: number; glass: number }, d = 0.12): void {
  const rise = y1 - y0, foot = rideRun(rise) + d, at = ([x, y, z]: readonly [number, number, number]): V3 => f.p(u + x, y0 + y, foot + z), O = RIDE.out;
  if (!hi) { const s = [0, 1.6, rideLength(rise) - 1.6, rideLength(rise)].map((q) => rideAt(rise, q)); for (let i = 0; i < 3; i++) { const [a, b] = s[i]!, [c, e] = s[i + 1]!; g.use(STEP); g.quad(at([-O, b + 0.03, -a]), at([O, b + 0.03, -a]), at([O, e + 0.03, -c]), at([-O, e + 0.03, -c])); g.use(m.clad); for (const x of [-O, O]) { const p = [at([x, b - 0.9, -a]), at([x, e - 0.9, -c]), at([x, e + 0.9, -c]), at([x, b + 0.9, -a])] as const; if (x > 0) g.quad(p[0], p[1], p[2], p[3]); else g.quad(p[1], p[0], p[3], p[2]); } } return; }
  const of: Record<RideStuff, number> = { steel: m.steel, rubber: M.rubber, comb: COMB, plate: PLATE, clad: m.clad, skirt: M.steelDark, glass: m.glass, step: STEP }, put = (q: RideFace): void => { g.use(of[q.of]); const [a, b, c, e] = q.p; if (q.of === 'glass') g.quad2(at(a), at(b), at(c), at(e)); else g.quad(at(a), at(b), at(c), at(e)); };
  for (const q of rideFaces(rise)) put(q);
  for (let s = 0; s < rideLength(rise); s += RIDE.pitch) { for (const q of stepFaces(rise, s)) put(q); const [a, y] = rideAt(rise, s), h = y + RIDE.lift + 0.006, w = RIDE.half - 0.01; g.use(EDGE); g.quad(at([-w, h, -a]), at([w, h, -a]), at([w, h, -a - 0.03]), at([-w, h, -a - 0.03])); }
}
