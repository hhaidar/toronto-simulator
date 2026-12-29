/**
 * The parts of Toronto one can walk in: the sheets of the map (src/shared/sheets.ts). A computer shows the whole city in one piece. A phone has no room for that: it loads one half
 * by itself, and going to the other one opens the page anew: from the map (M), from the list of places, or on foot where one map goes on into the other (src/shared/joints.ts).
 */
import { page } from '../shared/behind.ts';
import { LEAN } from '../shared/device.ts';
import { EAST, SHEET, SHEETS, type Sheet } from '../shared/sheets.ts';

/** Those that this page can lead to. The whole city holds all of them; its two halves are there for whoever asks for one of them; the two maps that phones get for it, and whoever asks for one of them, lead to each other. */
export const AREAS: readonly Sheet[] = LEAN || SHEET.id === 'downtown' || SHEET.id === 'queenspark' ? [SHEETS.downtown, SHEETS.queenspark, SHEETS.valley] : EAST ? [SHEETS.toronto] : [SHEETS.city, SHEETS.valley];
/** The one this page shows. */
export const AREA = SHEET;
/** What a page shows whose address names no map and no place. */ const PLAIN: string = LEAN ? SHEETS.downtown.id : SHEETS.toronto.id;
/** Where that part of the city is found. What belongs to a spot of this one stays behind; whatever else stands in the address comes along. `place`: one of its well-known places. */
export function addressOf(id: string, place = ''): string {
  const u = new URL(location.href); for (const k of ['place', 'x', 'y', 'z', 'yaw', 'pitch', 'level', 'mode']) u.searchParams.delete(k); if (id === PLAIN) u.searchParams.delete('sheet'); else u.searchParams.set('sheet', id); if (place) u.searchParams.set('place', place); u.hash = ''; return u.href;
}
/** Go there, before there is a city that knows the hour and the weather to take along (app/again.ts). */
export function openArea(id: string, place = ''): void { page().location.assign(addressOf(id, place)); }
