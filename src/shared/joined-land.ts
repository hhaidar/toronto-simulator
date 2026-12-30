/**
 * The lie of the land of a map that is put together from the city and the valley of the Don (`parts` in sheets.ts). Both have been measured by themselves: the city on a grid of 20 m whose large squares are flat, the valley
 * on one of 160 m with the hollow of the river beside it. Here they become one grid of 20 m, on which the planes of both fit exactly. Up to the seam everything lies as high as the city has it, and over the hundred metres behind it the
 * valley takes over; what neither of them has measured goes on from their edges. The page needs all of it, a worker with one part only what lies around that part, in the metres of the part.
 */
import { LAND } from './land-box.ts';
import { fetchLines } from './lines.ts';
import { joinSquares, LAND_COLS, LAND_ROWS, type LandFile, planeAt, type RiseFile } from './rise.ts';
import { EAST_X, PART, SHEET, SHEETS, WHOLE } from './sheets.ts';
import { movedValley } from './valley.ts';

/** The city's own land ends here (metres of downtown): so far north its streets go, and so far beyond both edges it was measured. */
const NORTH = SHEETS.city.minZ - 60, OVER = 100;
const ease = (v: number): number => { const t = Math.min(1, Math.max(0, v)); return t * t * (3 - 2 * t); };

export function joinLand(city: LandFile, valley: RiseFile): RiseFile {
  const { dx, dz } = SHEETS.toronto.parts[1]!, own = joinSquares(city), X0 = SHEETS.city.minX - 160, Z0 = SHEETS.city.minZ - 160, cx = city.cols - 1, cz = city.rows - 1, VX = SHEETS.east.minX + dx, VZ = SHEETS.east.minZ + dz, [ox, oz] = PART ? [PART.dx, PART.dz] : [0, 0];
  const cm = new Float32Array(LAND_COLS * LAND_ROWS), clamp = (v: number, most: number): number => Math.min(Math.max(v, 0), most);
  const west = (x: number, z: number): number => own[Math.round(clamp((z - Z0) / city.cell, cz)) * city.cols + Math.round(clamp((x - X0) / city.cell, cx))]!, east = (x: number, z: number): number => planeAt(valley.cm, valley.cols, valley.rows, clamp((x - VX) / valley.cell, valley.cols - 1), clamp((z - VZ) / valley.cell, valley.rows - 1)) / 100;
  /** The city's northern edge without its small ups and downs, which would go on as furrows for five kilometres. */
  const WIDE = 8, rim = Array.from({ length: Math.ceil(cx / WIDE) + 1 }, (_, k) => { let s = 0, n = 0; for (let i = Math.max(0, (k - 1) * WIDE); i <= Math.min(cx, (k + 1) * WIDE); i++) for (let j = 0; j <= WIDE * 2; j++) { s += own[j * city.cols + i]!; n++; } return s / n; }), above = (x: number): number => { const u = clamp((x - X0) / city.cell / WIDE, rim.length - 1), i = Math.min(rim.length - 2, Math.floor(u)); return rim[i]! + (rim[i + 1]! - rim[i]!) * (u - i); };
  for (let j = 0, o = 0; j < LAND_ROWS; j++) for (let i = 0; i < LAND_COLS; i++, o++) {
    const x = LAND.minX + i * city.cell + ox, z = LAND.minZ + j * city.cell + oz, w = (1 - ease((x - EAST_X) / OVER)) * (1 - ease((NORTH - z) / OVER)); let h = w > 0 ? west(x, z) * w : 0;
    if (w < 1) { // north of the city and west of the valley nobody has measured: there the nearer edge counts more
      const a = Math.max(0, VX - x), b = Math.max(0, NORTH - OVER - z) + 300; h += (a > 0 ? (above(x) * a + east(x, z) * b) / (a + b) : east(x, z)) * (1 - w);
    }
    cm[o] = h * 100;
  }
  return { cell: city.cell, cols: LAND_COLS, rows: LAND_ROWS, base: city.base, cm, ...(PART?.of === 'east' ? { valley: valley.valley } : { level: city.level, fronts: city.fronts, ...(PART || !valley.valley ? {} : { valley: movedValley(valley.valley, dx, dz) }) }) };
}

/** The heights of this map, or of the whole one around the part that a worker builds. `path`: the file of a map that has one of its own. */
export async function fetchLand(path: string): Promise<RiseFile | LandFile | null> {
  if (!WHOLE && !SHEET.parts) return fetchLines<RiseFile | LandFile>(path); const [a, b] = await Promise.all([fetchLines<LandFile>('/data/land.json', SHEETS.toronto.parts[0]!.folder), fetchLines<RiseFile>('/data/rise.json', SHEETS.toronto.parts[1]!.folder)]); return joinLand(a, b);
}
