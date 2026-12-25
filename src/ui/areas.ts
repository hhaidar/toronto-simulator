/**
 * The parts of Toronto one can walk in: the sheets of the map (src/shared/sheets.ts). Each is loaded by itself, so choosing another one opens the page anew.
 * As long as only one is ready, nothing asks which.
 */
import { SHEET, SHEETS, type Sheet } from '../shared/sheets.ts';

/** Those that are ready. For all of them write `Object.values(SHEETS)`: the choice then appears on the start screen and on the map by itself. */
export const AREAS: readonly Sheet[] = [SHEETS.downtown];
/** The one this page shows. */
export const AREA = SHEET;
/** Go there. What belongs to a spot of this area stays behind; whatever else stands in the address comes along. */
export function openArea(id: string): void { const u = new URL(location.href); for (const k of ['place', 'x', 'y', 'z', 'yaw', 'pitch']) u.searchParams.delete(k); if (id === SHEETS.downtown.id) u.searchParams.delete('sheet'); else u.searchParams.set('sheet', id); location.assign(u); }
