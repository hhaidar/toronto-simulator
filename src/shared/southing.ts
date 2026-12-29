/**
 * How far south a place lies on the map that it was first drawn on. Rules of thumb such as "paths near the water are busy" or "geese graze here" compare z with a number, and were written while
 * downtown, the north around the university and the valley of the Don were maps with metres of their own. On the joined map they go on holding for each of the three.
 */
import { DOWNTOWN, NORTHERN, SHEETS } from './sheets.ts';
import { inValley, V_DZ } from './valley.ts';

const Q = SHEETS.queenspark, DX = 320, DZ = 2620; // (metres of downtown to those of the northern map; a metre more or less does not matter here)
export const southing = (x: number, z: number): number =>
  inValley(x, z) ? z - V_DZ : DOWNTOWN && NORTHERN && z < SHEETS.downtown.minZ && x + DX > Q.minX && x + DX < Q.maxX && z + DZ > Q.minZ ? z + DZ : z;
