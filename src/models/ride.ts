/**
 * Moving parts of fairground rides, wind turbines and fountains: kind 15 of the parts in objects.ts, worked out in uber.wgsl (fn ridden).
 * Use it like any other part: g.beginPart(ride({ ... })); ...; g.endPart(). Every level of detail begins the same parts in the same order.
 */
import type { PartDef, V3 } from '../core/geo.ts';

/**
 * 'turn': round the upright axis through `pivot`. 'wheel': round a level axis through `pivot`; the wheel stands in the plane of the up axis and the direction (cos face, 0, -sin face).
 * 'cabin': hangs upright from `pivot` on such a wheel, whose hub lies `up` above and `along` metres further in that direction. 'swing': to and fro in that plane, `up` radians to each side.
 * 'chair': hangs from `pivot` on chains and goes round an upright axis `along` metres away in that direction, leaning outwards by `up` radians. 'drop': carried up `up` metres, held, let fall and braked.
 * The rides that go in rounds, with a minute or so from one start to the next:
 * 'claw': as 'swing', but it starts and ends at rest and turns round its own axis on the way, `along` radians a second. 'tip': turns round its own axis while that is tipped by `up` radians in the plane of `face` and lifted
 * by `along` metres. 'soar': a 'chair' that is carried up `up` metres and leans outwards more and more; with `along` 0 the ring it hangs from. 'rock': as 'swing' from rest to rest, right over the top if `up` is more than half a turn.
 * 'arm': an arm that goes round an upright axis `along` metres away while its outer end rises and sinks. 'pod': what sits on the end of such an arm, 1 m shorter than `along`, and turns on its own by `up` radians a second; 'whirl': the same on an arm
 * that stays level. 'hills': goes round an axis `along` metres away over three hills, `up` metres to either side of the middle; it is built at the height that belongs to its place, see `hill`.
 * A model with such parts (other than 'warm') is built the way it stands: Geo.append may move it, but not turn it. Turn the instance instead.
 * 'warm': stands still and is there only when nothing freezes. `rate`: radians a second, for 'drop' rounds a second.
 */
export interface RideOpts { how: 'turn' | 'wheel' | 'cabin' | 'swing' | 'chair' | 'drop' | 'warm' | 'claw' | 'tip' | 'soar' | 'arm' | 'pod' | 'whirl' | 'hills' | 'rock'; pivot: V3; rate?: number; face?: number; up?: number; along?: number }
const HOW = ['turn', 'wheel', 'cabin', 'swing', 'chair', 'drop', 'warm', 'claw', 'tip', 'soar', 'arm', 'pod', 'whirl', 'hills', 'rock'] as const, TAU = Math.PI * 2;
/** (`kind` is not in the list of core/geo.ts yet, hence the cast; objects.ts knows it.) */
export const ride = ({ how, pivot, rate = 0, face = 0, up = 0, along = 0 }: RideOpts): PartDef => ({ kind: 'ride', pivot, radius: rate, rate: HOW.indexOf(how) + ((((face / TAU) % 1) + 1) % 1) * 0.999, level: [pivot[0], pivot[1] + up, pivot[2] + along] }) as unknown as PartDef;
/** Height over the middle on the track of 'hills', `up` metres high, at the angle `a` (cos a, sin a) round its axis. */
export const hill = (a: number, up: number): number => up * Math.sin(3 * (Math.PI - a));
