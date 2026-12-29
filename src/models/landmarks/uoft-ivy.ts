/** Where creeper climbs University College: on its buttresses west of the tower and in the corner beside them, after a photograph. Convocation Hall and Simcoe Hall were bare in 2025. No models here, the planter reads it too. Metres of the sheet "queenspark". */

export interface IvyWall {
  /** Straight wall from left to right as one stands before it: x, z, x, z. */ line?: readonly [number, number, number, number]; /** Round one: middle x, z, radius, angle of its left end in degrees from the east over the north. */ arc?: readonly [number, number, number, number];
  long: number; high: number; /** Plants: middle of the roots along the wall, breadth, height. */ grows: readonly (readonly [number, number, number])[]; /** Windows, doors, whatever stays free: left, bottom, right, top. */ free: readonly (readonly [number, number, number, number])[];
}
const X = -304, Z = 620;
export const UOFT_IVY: readonly IvyWall[] = [
  // the second buttress is hidden to its top, a few shoots hang on the first
  { line: [X - 18.16, Z + 5.42, X - 15.76, Z + 5.42], long: 2.4, high: 7.4, grows: [[1.2, 2.2, 8.4], [1.3, 2.2, 8.4], [1.1, 2.2, 8.4]], free: [] },
  { line: [X - 25.4, Z + 5.42, X - 23, Z + 5.42], long: 2.4, high: 7.4, grows: [[1.4, 1.6, 7.4], [1.3, 1.6, 6.4]], free: [] },
  // the corner of the range and the wing beside it
  { line: [X - 32, Z + 4.8, X - 27, Z + 4.8], long: 5, high: 8, grows: [[1.1, 2, 6]], free: [[2.1, 2.4, 5, 8]] },
  { line: [X - 32, Z + 8.6, X - 32, Z + 4.8], long: 3.8, high: 6.6, grows: [[1.9, 3.2, 5.8]], free: [] },
  { line: [X - 34.2, Z + 8.6, X - 31.95, Z + 8.6], long: 2.25, high: 6.6, grows: [[1.5, 1.4, 6]], free: [[0, 2.4, 0.8, 6.6]] },
];
/** In the metres of downtown, on the joined map only: the west wall of the Isabel Bader Theatre, up to its last window. */
export const OWN_IVY: readonly IvyWall[] = [
  { line: [-249.55, -2427, -247.41, -2402.34], long: 24.75, high: 9.6, grows: [[4, 7, 9.2], [10.5, 8, 9.6], [17, 7, 8.4], [22, 4, 5.4]], free: [[20.4, 0.9, 24.75, 3.7]] },
];
