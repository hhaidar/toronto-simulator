/**
 * The most that each kind of vehicle does, km/h: for whoever drives one (drive/specs.ts) and for the traffic (sim/traffic.ts, sim/far.ts). Nearly every vehicle on the road today is held by
 * electronics before its engine is done, so this is a limiter and not a wish. Where the figures come from:
 *   trucks: Ontario has their limiters set to 105 (O. Reg. 396/08); fire engines: 68 mph, as their builders state it after the North American standard for fire apparatus;
 *   vans and the chassis under ambulances: the 75 mph limiter that fleets order from the factory; the patrol car and the big black SUV: measured by the Michigan State Police, 148 and 124 mph;
 *   the electric crossover and fastback: what their makers state for cars of that kind, 135 mph and 180 km/h; SUV: 119 mph, as measured for a compact one.
 * The rest are ordinary figures for cars with that much power, not taken from one source: about 130 mph for a sedan, 106 for a pickup on its tyres, 125 for the plain electric sedan.
 */
import { VT } from './types.ts';

export const TOP: { readonly [type: number]: number } = {
  [VT.Sedan]: 208, [VT.Hatch]: 190, [VT.Suv]: 192, [VT.TallHatch]: 170, [VT.Taxi]: 185, [VT.Pickup]: 171, [VT.Van]: 121, [VT.BoxTruck]: 105, [VT.Bus]: 90, [VT.Police]: 238, [VT.Ambulance]: 121, [VT.FireEngine]: 109,
  [VT.Electric]: 201, [VT.Crossover]: 217, [VT.Fastback]: 180, [VT.Supercar]: 325, [VT.SuperGt]: 305, [VT.Chauffeur]: 200,
};
/** The same in m/s by the number of the kind; whatever is not listed is not held by a limiter. */
export const CAP = Float32Array.from({ length: 256 }, (_, t) => (TOP[t] ?? 1e4) / 3.6);
/** And backwards, km/h: one short gear, and nobody sees much. */
export const BACK: { readonly [type: number]: number } = { [VT.BoxTruck]: 18, [VT.Bus]: 14, [VT.FireEngine]: 15, [VT.Van]: 28, [VT.Ambulance]: 28, [VT.Electric]: 24, [VT.Crossover]: 24, [VT.Fastback]: 24, [VT.Supercar]: 48, [VT.SuperGt]: 48 };
