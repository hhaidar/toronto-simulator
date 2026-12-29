/**
 * What runs under the hood of each vehicle, for the ears (audio/engine.ts works the sound out of it): layout and firing order, manifold, pipes and muffler, turbocharger, starter, or an
 * electric motor with its gear. The numbers are those of ordinary machines of each kind; none of them is a certain model. How they drive is in specs.ts.
 */
import { VT } from '../sim/types.ts';

export interface Fired {
  kind: 'petrol' | 'diesel';
  /** When each cylinder fires, degrees of the 720 that a cycle has, and into which of two manifolds it blows. */ fires: readonly (readonly [angle: number, side: 0 | 1])[];
  /** Revs at a stand, and red line. */ idle: number; red: number;
  /** How unlike each other cylinders and cycles are, 0..1: an old engine shakes more than a new one. */ uneven: number;
  /** Pressure of the turbocharger at full load, bar above the air outside; 0 = there is none. */ boost: number; /** Its whistle: how loud, and Hz at full speed; the hiss of the valve that lets the air out when the foot comes up. */ whistle: readonly [level: number, hz: number]; dump: number;
  /** Metres from the valves to where the pipes of one side meet, shortest and longest; from there to the muffler; behind the muffler; and how much longer the way of the second side is. */ runner: readonly [number, number]; pipe: number; tail: number; apart: number;
  /** How far the two sides come together before they are heard: 0 two pipes, 1 one. */ joint: number;
  /** Hz from which the muffler swallows, and the share that gets past it: with the foot off the pedal, and at full load and revs. */ muffle: number; past: readonly [number, number];
  /** How hard the pulses are: 1 = a car that nobody turns round for. */ edge: number;
  /** The intake: two notes of its box and pipe, Hz, and how loud. */ intake: readonly [number, number, level: number];
  /** Combustion that one hears through the block: the rattle of a diesel. Valves and injectors that tick; belts, pumps and chains. */ clack: number; tick: number; whirr: number;
  /** Unburnt fuel that goes off in the exhaust when the foot comes up, 0..1. */ crackle: number;
  /** Loudness outside: of the exhaust, and of the engine itself. */ out: readonly [tail: number, block: number];
  /** What arrives in the driver's seat: of the exhaust, of the engine; Hz above which the bulkhead keeps it out; Hz at which the cabin booms. */ cabin: readonly [tail: number, block: number, wall: number, boom: number];
  /** Seconds that the starter turns until it catches, and how heavy the engine is to turn (1 = a car). */ start: number; heavy: number;
  /** Whine of the gears, 0..1. */ gears: number;
}
export interface Wound {
  kind: 'electric'; /** Notes of motor and gear in periods per turn of the motor, and how loud each is. */ orders: readonly (readonly [order: number, level: number])[];
  /** Hz at which the inverter switches, and how loud that is. */ carrier: number; hiss: number; /** Loudness outside and in the cabin. */ out: number; cabin: number;
  /** Notes of the hum that warns people on foot below 30 km/h, Hz at a stand. */ hum: readonly number[];
}
export type Voicing = Fired | Wound;

const even = (n: number, side: (k: number) => 0 | 1): [number, 0 | 1][] => Array.from({ length: n }, (_, k) => [(720 / n) * k, side(k)]);
const FOUR = even(4, () => 0), SIX = even(6, () => 0), /** Sides take turns. */ VEE = even(6, (k) => (k % 2 ? 1 : 0));
/** Crank with four throws at right angles: evenly spaced as a whole, but each side for itself stumbles, 180, 270, 180, 90. That is what makes these burble. */ const CROSS: [number, 0 | 1][] = [[0, 0], [90, 1], [180, 0], [270, 1], [360, 1], [450, 0], [540, 1], [630, 0]];
/** Two fives at a right angle that share their crank pins: 90 and 54 degrees in turn. */ const TEN: [number, 0 | 1][] = [0, 144, 288, 432, 576].flatMap((a): [number, 0 | 1][] => [[a, 0], [a + 90, 1]]);

const COMPACT: Fired = {
  kind: 'petrol', fires: FOUR, idle: 720, red: 6700, uneven: 0.16, edge: 1, boost: 0, whistle: [0, 0], dump: 0, runner: [0.3, 0.42], pipe: 2.3, tail: 0.5, apart: 0, joint: 1, muffle: 330, past: [0.05, 0.12],
  intake: [172, 405, 0.42], clack: 0.12, tick: 0.3, whirr: 0.3, crackle: 0, out: [0.75, 0.5], cabin: [0.75, 0.25, 500, 74], start: 0.55, heavy: 1, gears: 0.12,
};
const SEDAN: Fired = { ...COMPACT, uneven: 0.12, boost: 0.7, whistle: [0.05, 6900], dump: 0.06, pipe: 2.7, muffle: 290, past: [0.04, 0.1], intake: [165, 390, 0.4], out: [0.7, 0.42], cabin: [0.6, 0.3, 480, 68] };
const SUV: Fired = { ...SEDAN, red: 6400, boost: 0.9, whistle: [0.07, 6300], dump: 0.08, pipe: 2.8, tail: 0.6, muffle: 270, intake: [150, 350, 0.42], out: [0.74, 0.45], cabin: [0.6, 0.3, 440, 62] };
const EIGHT: Fired = {
  kind: 'petrol', fires: CROSS, idle: 600, red: 6000, uneven: 0.2, edge: 1.1, boost: 0, whistle: [0, 0], dump: 0, runner: [0.42, 0.66], pipe: 3, tail: 0.9, apart: 0.9, joint: 0.75, muffle: 300, past: [0.07, 0.2],
  intake: [92, 215, 0.6], clack: 0.12, tick: 0.28, whirr: 0.25, crackle: 0, out: [0.95, 0.4], cabin: [0.6, 0.36, 380, 58], start: 0.6, heavy: 1.3, gears: 0.18,
};
const DIESEL: Fired = {
  kind: 'diesel', fires: SIX, idle: 640, red: 2750, uneven: 0.26, edge: 0.7, boost: 1.6, whistle: [0.3, 4700], dump: 0, runner: [0.3, 0.55], pipe: 2.6, tail: 1.1, apart: 0, joint: 1, muffle: 420, past: [0.12, 0.2],
  intake: [84, 190, 0.5], clack: 1, tick: 0.45, whirr: 0.8, crackle: 0, out: [0.9, 1], cabin: [0.4, 0.8, 620, 52], start: 0.8, heavy: 2.4, gears: 0.5,
};
const VOLT: Wound = { kind: 'electric', orders: [[8.4, 0.75], [25, 1], [24, 0.35], [48, 0.5]], carrier: 9100, hiss: 0.05, out: 0.5, cabin: 1, hum: [216, 288, 432, 577, 866] };

/** By the number of the vehicle, VT. */
export const VOICES: Partial<Record<number, Voicing>> = {
  [VT.Sedan]: SEDAN, [VT.Hatch]: COMPACT, [VT.Suv]: SUV,
  // the muffler has rusted through in one place, and the hood keeps nothing back any more
  [VT.TallHatch]: { ...COMPACT, idle: 760, red: 6300, uneven: 0.34, edge: 1.35, pipe: 2.1, muffle: 520, past: [0.16, 0.3], intake: [185, 430, 0.55], tick: 0.6, whirr: 0.55, out: [1, 0.75], cabin: [1, 0.36, 660, 82], start: 0.8, gears: 0.35 },
  [VT.Taxi]: { ...COMPACT, idle: 690, uneven: 0.27, pipe: 2.8, muffle: 360, past: [0.08, 0.15], tick: 0.5, whirr: 0.5, intake: [160, 380, 0.45], out: [0.85, 0.6], cabin: [0.8, 0.27, 500, 66], start: 0.65, gears: 0.25 },
  [VT.Van]: { ...COMPACT, fires: VEE, red: 6300, idle: 660, uneven: 0.18, runner: [0.35, 0.5], pipe: 3.2, tail: 1.2, apart: 0.35, muffle: 340, past: [0.07, 0.16], intake: [100, 240, 0.6], out: [0.85, 0.5], cabin: [0.82, 0.3, 620, 46], heavy: 1.2, gears: 0.3 },
  [VT.Police]: { ...SUV, fires: VEE, idle: 650, red: 6500, uneven: 0.15, boost: 0.9, whistle: [0.1, 7600], dump: 0.14, runner: [0.25, 0.35], pipe: 2.7, apart: 0.25, joint: 0.8, muffle: 380, past: [0.07, 0.22], intake: [112, 260, 0.65], out: [0.95, 0.5], cabin: [0.58, 0.4, 460, 62], gears: 0.15 },
  [VT.Pickup]: EIGHT,
  // the same kind of engine, and a large sum spent on not hearing it
  [VT.Chauffeur]: { ...EIGHT, idle: 560, uneven: 0.13, edge: 0.7, apart: 0.5, joint: 0.9, muffle: 220, past: [0.03, 0.09], tick: 0.18, out: [0.72, 0.3], cabin: [0.36, 0.18, 280, 52], gears: 0.08 },
  [VT.Supercar]: { ...EIGHT, fires: TEN, idle: 950, red: 8600, uneven: 0.15, edge: 2, runner: [0.5, 0.56], pipe: 1.1, tail: 0.35, apart: 0.12, joint: 0.45, muffle: 900, past: [0.3, 0.85], intake: [190, 460, 1.3], clack: 0.14, tick: 0.5, whirr: 0.55, crackle: 0.75, out: [1.05, 0.8], cabin: [0.62, 0.95, 1250, 96], start: 0.5, heavy: 1.2, gears: 0.4 },
  [VT.SuperGt]: { ...EIGHT, idle: 750, red: 7100, uneven: 0.2, edge: 1.5, boost: 1.2, whistle: [0.12, 7900], dump: 0.4, runner: [0.2, 0.34], pipe: 1.9, tail: 0.5, apart: 0.7, joint: 0.35, muffle: 620, past: [0.2, 0.6], intake: [130, 300, 0.8], clack: 0.14, tick: 0.35, whirr: 0.35, crackle: 1, out: [1.1, 0.55], cabin: [0.72, 0.6, 700, 78], start: 0.5, gears: 0.22 },
  [VT.BoxTruck]: DIESEL,
  [VT.Bus]: { ...DIESEL, idle: 600, red: 2300, whistle: [0.24, 4200], pipe: 1.4, tail: 0.6, muffle: 380, clack: 0.8, out: [0.85, 1.05], cabin: [0.2, 0.42, 300, 34], heavy: 3, gears: 0.6 },
  [VT.Ambulance]: { ...DIESEL, fires: CROSS, idle: 660, red: 3900, uneven: 0.22, boost: 1.5, whistle: [0.32, 6100], runner: [0.3, 0.5], pipe: 3.1, tail: 1, apart: 0.5, joint: 0.9, clack: 0.85, tick: 0.4, out: [0.9, 0.85], cabin: [0.36, 0.62, 520, 50], heavy: 1.7, gears: 0.3 },
  [VT.FireEngine]: { ...DIESEL, idle: 650, red: 2150, boost: 1.9, whistle: [0.42, 3900], runner: [0.4, 0.7], pipe: 2.4, tail: 1.3, muffle: 460, past: [0.16, 0.28], out: [1.15, 1.15], cabin: [0.46, 0.8, 560, 48], heavy: 3.4, gears: 0.6 },
  [VT.Electric]: VOLT,
  [VT.Crossover]: { ...VOLT, orders: [[7.9, 0.8], [23, 1], [30, 0.5], [48, 0.45]], carrier: 8600, hum: [196, 294, 392, 588, 784] },
  [VT.Fastback]: { ...VOLT, orders: [[9.2, 0.9], [27, 1], [36, 0.5], [54, 0.35]], carrier: 9800, hiss: 0.06, out: 0.55, cabin: 1.1, hum: [246, 311, 493, 622, 932] },
};
