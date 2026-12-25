/** How high the streetcars' contact wire hangs: the pantograph has to follow it, and so does everything that carries it. */

/** Middle of the wire above the rails, where nothing forces it down (m). */
export const WIRE_Y = 5.555;
/** Along the track it falls and rises by one metre in so many. */
export const WIRE_SLOPE = 30;
/** Bridges that are too low for that: [x0, z0, x1, z1 of the box around the track beneath, height of the wire there]. In extras.json as `low`. */
export type LowWire = readonly number[];

export function wireHeight(low: readonly LowWire[], x: number, z: number): number {
  let y = WIRE_Y; for (const q of low) { const d = Math.hypot(Math.max(q[0]! - x, 0, x - q[2]!), Math.max(q[1]! - z, 0, z - q[3]!)); y = Math.min(y, q[4]! + d / WIRE_SLOPE); } return y;
}
