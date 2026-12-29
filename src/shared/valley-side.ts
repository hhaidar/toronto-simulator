/**
 * The side of the Don Valley where it goes on beyond the modelled band: a slope from the edge of the plain land around it (src/render/water/land.ts) down to the floor, within the strip that lies between the two.
 * Read by that land, by the woods on it (src/world/woods.ts) and by the tool that plants them (tools/valley/woods.ts).
 */
import { beyond } from './core.ts';
import { VALLEY } from './valley.ts';

/** Width of the strip in metres, as `RIM` in tools/data/harbour.ts. */
export const STRIP = 60;
/** Section through the slope: metres inwards from the edge of the plain land, height. */
export const SIDE: readonly (readonly [inwards: number, y: number])[] = [[0, 0.16], [3, -0.8], [14, -9], [34, -26], [58, -47]];

/** Height of that slope at a place, -Infinity where there is none. */
export function sideAt(x: number, z: number): number {
  if (!VALLEY) return -Infinity; const q = STRIP - beyond(x, z); if (q < 0 || q > SIDE.at(-1)![0]) return -Infinity;
  const i = SIDE.findIndex(([d]) => d >= q), [b, h] = SIDE[Math.max(1, i)]!, [a, g] = SIDE[Math.max(1, i) - 1]!; return g + ((h - g) * (q - a)) / (b - a);
}
