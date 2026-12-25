/**
 * What the food trucks have in common, for the models, the map tools and the people around them. A truck stands with its cab towards −X and its
 * window towards −Z, where the pavement is; its origin lies on the road below the middle of the window, on the centre line of the body.
 */
export const TRUCK_IDS = ['truck_shawarma', 'truck_platters', 'truck_poutine', 'truck_dumplings', 'truck_jerk', 'truck_hotdogs', 'truck_tacos', 'truck_souvlaki', 'truck_icecream'] as const;
export type TruckId = (typeof TRUCK_IDS)[number];
/** Half the width of the widest body, and how far the kerb is from its side: at −(HALF + GAP) the pavement begins. */
export const HALF = 1.08, GAP = 0.2;
/** Floor of the kitchen, height of the counter. */
export const FLOOR = 0.62, COUNTER = 1.3;
/** From nose to tail, metres from the middle of the window; no truck is longer. */
export const REACH: readonly [number, number] = [-5.2, 4.3];

/** Which truck stands at place i of the city on this day of the year: every morning they are dealt anew, those of one row are all different. */
export function truckAt(i: number, day: number): TruckId {
  const n = TRUCK_IDS.length, d = Math.floor(day), step = [1, 2, 4, 5, 7, 8][d % 6]!; return TRUCK_IDS[(((i * step + d * 5) % n) + n) % n]!;
}
export interface TruckDay { day: number; hour: number; rain: number; snow: number; temp: number }
/** Is place i taken today? In winter and on wet days some stay at home, the one with ice cream whenever it is cold; the first places of the list are the best ones. */
export function truckHere(i: number, c: TruckDay): boolean {
  const s = Math.sin((i + 1) * 91.7 + Math.floor(c.day) * 13.13) * 43758.5453, r = s - Math.floor(s), cold = c.temp < 3 ? 0.3 : 0, wet = c.rain > 0.3 || c.snow > 0.3 ? 0.25 : 0; return truckAt(i, c.day) === 'truck_icecream' && c.temp < 8 ? false : i < 2 || r > cold + wet;
}
/** Open from half past ten in the morning until eleven at night; before and after that the shutter is down. */
export const truckOpen = (hour: number): boolean => hour >= 10.5 && hour < 23;
/** What a parked truck needs of the kerb, as circles [x, z, radius]: no other vehicle may stand there. */
export const truckRoom = (x: number, z: number, yaw: number): [number, number, number][] => [-4.4, -0.4, 3.6].map((u) => [x + Math.cos(yaw) * u, z - Math.sin(yaw) * u, 3.9]);
/** How much is going on at the window, 0 to 1: lunch and the early evening. */
export const truckRush = (hour: number): number => Math.min(1, Math.exp(-(((hour - 12.6) / 1.1) ** 2)) + 0.85 * Math.exp(-(((hour - 18.6) / 1.6) ** 2)) + 0.22);
/** Which places are taken at the moment and which of the trucks there are open: written by app/trucks.ts, read by the people (sim/peds.ts). */
export const TRUCKS_NOW = { here: new Uint8Array(64).fill(1), open: new Uint8Array(64).fill(1) };
