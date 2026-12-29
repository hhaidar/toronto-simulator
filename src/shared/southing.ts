/**
 * How far south a place lies on the map that it was first drawn on. Rules of thumb such as "paths near the water are busy" or "geese graze here" compare z with a number, and were written while
 * downtown, the north around the university and the valley of the Don were maps with metres of their own. On the joined map they go on holding for each of the three.
 */
import { fromNorth } from './northern.ts';
import { DOWNTOWN, NORTHERN, SHEETS } from './sheets.ts';
import { inValley, V_DZ } from './valley.ts';

const Q = SHEETS.queenspark, DX = 320, DZ = 2620; // (metres of downtown to those of the northern map; a metre more or less does not matter here)
const onOlder = (x: number, z: number): boolean => DOWNTOWN && NORTHERN && z < SHEETS.downtown.minZ && x + DX > Q.minX && x + DX < Q.maxX && z + DZ > Q.minZ;
export const southing = (x: number, z: number): number => (inValley(x, z) ? z - V_DZ : onOlder(x, z) ? z + DZ : z);
/** Where the lots of a place are drawn: which flowers grow in a bed, whether a lamp has a basket. They are drawn out of its metres, so the north goes on drawing in those of the map it was first shown on, and its beds stay what they were. */
export const lotSpot = (x: number, z: number): [number, number] => (onOlder(x, z) ? fromNorth(x, z) : [x, z]);
/** Which paving a square gets, 0 to 1, by the middle of its corners. To the last decimal, so where squares are cut anew (tools/sheets/join.ts) the number goes along with them. */
export function pavedBy(outer: readonly number[]): number { const n = outer.length / 2; let x = 0, z = 0; for (let i = 0; i < n; i++) { x += outer[i * 2]! / n; z += outer[i * 2 + 1]! / n; } return Math.abs(Math.sin(x * 12.9898 + z * 78.233) * 43758.5453) % 1; }
