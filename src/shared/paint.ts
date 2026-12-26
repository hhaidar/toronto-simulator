/** What colours cars have in town. Kept apart from the models, because the simulation parks cars by it. */
export type Tint = { rgb: [number, number, number]; w: number };
/** The last eight paint picks of the mid-engined supercar are reserved for the Purrari. */
export const PURRARI_SHARE = 8 / 64;
/** Shades one takes for the same colour from across the street. */
export type Hue = 'white' | 'black' | 'grey' | 'silver' | 'blue' | 'red' | 'green' | 'brown' | 'orange' | 'yellow';
type Row = [hue: Hue, weight: number, r: number, g: number, b: number];
/** sRGB; the weights of a list add up to 64, the number of picks a palette has. Seven in ten are white, black, grey or silver, as on every Canadian road. */
const CARS: Row[] = [
  ['white', 13, 0.86, 0.87, 0.87], ['white', 4, 0.83, 0.822, 0.79], ['black', 8, 0.022, 0.023, 0.026], ['black', 4, 0.05, 0.056, 0.066],
  ['grey', 4, 0.17, 0.18, 0.195], ['grey', 3, 0.33, 0.345, 0.36], ['grey', 2, 0.3, 0.285, 0.265], ['grey', 1, 0.47, 0.485, 0.49], ['silver', 5, 0.6, 0.615, 0.63], ['silver', 1, 0.63, 0.595, 0.53],
  ['blue', 2, 0.035, 0.07, 0.17], ['blue', 3, 0.04, 0.13, 0.36], ['blue', 2, 0.05, 0.27, 0.55], ['blue', 1, 0.27, 0.36, 0.45],
  ['red', 2, 0.26, 0.025, 0.04], ['red', 2, 0.5, 0.032, 0.042], ['red', 1, 0.66, 0.06, 0.04], ['green', 1, 0.045, 0.14, 0.1], ['green', 1, 0.19, 0.215, 0.145],
  ['brown', 1, 0.4, 0.28, 0.17], ['brown', 1, 0.17, 0.105, 0.075], ['orange', 1, 0.8, 0.29, 0.05], ['yellow', 1, 0.88, 0.64, 0.07],
];
const PICKUPS: Row[] = [
  ['white', 15, 0.86, 0.87, 0.87], ['black', 14, 0.022, 0.023, 0.026], ['grey', 7, 0.17, 0.18, 0.195], ['grey', 5, 0.33, 0.345, 0.36], ['silver', 5, 0.6, 0.615, 0.63],
  ['blue', 2, 0.035, 0.07, 0.17], ['blue', 4, 0.04, 0.13, 0.36], ['red', 5, 0.5, 0.032, 0.042], ['red', 1, 0.26, 0.025, 0.04], ['green', 1, 0.045, 0.14, 0.1], ['green', 1, 0.24, 0.255, 0.18], ['brown', 1, 0.4, 0.28, 0.17], ['brown', 1, 0.36, 0.33, 0.27], ['orange', 1, 0.8, 0.29, 0.05], ['yellow', 1, 0.72, 0.6, 0.32],
];
const list = (l: Row[]): Tint[] => l.map(([, w, r, g, b]) => ({ rgb: [r, g, b], w }));
export const CAR_TINTS = list(CARS), PICKUP_TINTS = list(PICKUPS);
const picks = (l: Row[]): Hue[] => l.flatMap(([h, w]) => Array.from({ length: w }, () => h)), CAR_HUES = picks(CARS), PICKUP_HUES = picks(PICKUPS);
/** The colour behind the pick `tint` (0..1) of a vehicle's palette. */
export const hueOf = (pickup: boolean, tint: number): Hue => (pickup ? PICKUP_HUES : CAR_HUES)[Math.min(63, Math.floor(tint * 64))]!;
/** A pick in the middle of a colour's first shade, for pictures and tests. */
export const pickOf = (hue: Hue, nth = 0): number => { let at = 0; for (const [h, w] of CARS) { if (h === hue && !nth--) return (at + w / 2) / 64; at += w; } return 0.5; };
