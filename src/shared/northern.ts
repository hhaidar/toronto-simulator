/**
 * The places north of College Street are written down in the metres of the sheet "queenspark", which has an origin of its own. On that sheet they are used as they stand; where the north is part
 * of a map in the metres of downtown (sheets.ts: city, north) they are turned into those. The two scales differ by a third of a millimetre per metre, so every place goes by itself, never by a plain shift;
 * only a model, whose parts have to stay together, moves as one, by what is right for its origin.
 */
import { framed, onOther, unframed } from './geo-ref.ts';
import { NORTHERN, SHEET, SHEETS } from './sheets.ts';

const SAME = SHEET.id === 'queenspark';
/** A place of the northern map on this one. */
export const north = (x: number, z: number): [number, number] => { if (SAME || !NORTHERN) return [x, z]; const q = SHEETS.queenspark, [la, lo] = unframed(q, x, z); return framed(SHEET, la, lo); };
/** And back: a place of this map in the metres of the northern one, for whatever asks a rule that is written in those. */
export const fromNorth = (x: number, z: number): [number, number] => (SAME || !NORTHERN ? [x, z] : onOther(x, z, SHEETS.queenspark));
/** A ring or a line, x and z in turns. */
export const northRing = (r: readonly number[]): number[] => { const o: number[] = []; for (let i = 0; i + 1 < r.length; i += 2) o.push(...north(r[i]!, r[i + 1]!)); return o; };
/** A table of the northern map: every entry through `f`, or nothing where the north is not there. */
export const northern = <T>(table: readonly T[], f: (t: T) => T): T[] => (!NORTHERN ? [] : SAME ? (table as T[]) : table.map(f));
