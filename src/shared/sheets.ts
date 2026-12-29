/**
 * Sheets of the map. The whole of Toronto does not fit into memory at once, so the city comes in sheets, each with an origin, a direction of its streets and a folder for its data
 * of its own. One is loaded at a time: the page takes the one that `?sheet=` names or where the place in `?place=` lies, its workers get told, the tools take the one in SHEET=; without any it is downtown.
 * Nothing else holds numbers of the map: geo-ref.ts makes WORLD, toWorld and toLatLon from the sheet, at.ts and tools/lib/where.ts find its files.
 */
import { LEAN } from './device.ts';

export interface Sheet {
  id: string; name: string;
  /** What lies at x = 0, z = 0, and the bearing of world -Z in degrees clockwise from true north: that of the streets, so that boxes around houses stay tight. */ lat0: number; lon0: number; bearing: number;
  /** Edges of what is modelled in full, metres. */ minX: number; maxX: number; minZ: number; maxZ: number;
  /** Metres of the 60 m that the plan of the streets reaches further north which belong to the city as well: one can go there, and there are houses, lamps and people. Never more than 60, and the height of the land is not known there. */ north?: number;
  /** Only this much of the rectangle is modelled: all that lies no farther than `half` metres from one of these lines (x, z, x, z, …). The rest is drawn like what lies around a sheet. Without it, the whole rectangle. See core.ts. */ band?: readonly { line: readonly number[]; half: number }[];
  /** Metres per texel of the maps that cover the whole sheet, and the same on phones; without it 1.25 and 2.5. */ texel?: readonly [number, number];
  /** Below public/data; downtown lies in public/data itself. */ folder: string;
  /** Raw data is cut to the area once: name of the cut, as in road.v3-west.json. */ crop: string;
  /** The well-known places there (src/app/places.ts), so that their names alone lead to it; tools/build.ts watches that none is missing. */ places?: readonly string[];
  /** The sheet whose metres it counts in, if not its own: a table of places written for that one is right here too. */ frame?: 'downtown';
}

export const SHEETS = {
  /** Jarvis to Dufferin Street, Dundas and College Street to the lake. */
  downtown: { id: 'downtown', name: 'Downtown', lat0: 43.647, lon0: -79.381, bearing: -16.7, minX: -3940, maxX: 1180, minZ: -1400, maxZ: 1160, north: 60, folder: '', crop: '-west' },
  /** Around Yonge and Eglinton. */
  midtown: { id: 'midtown', name: 'Midtown', lat0: 43.7065, lon0: -79.3985, bearing: -15.8, minX: -1280, maxX: 1280, minZ: -1280, maxZ: 1280, folder: 'midtown/', crop: '-midtown' },
  /** North of downtown: Queen's Park, the university, Bloor Street and Yorkville, up to Casa Loma. Its x and z are those of downtown plus 320 and 2620. */
  queenspark: { id: 'queenspark', name: "Queen's Park", lat0: 43.66876, lon0: -79.39413, bearing: -16.7, minX: -1280, maxX: 1280, minZ: -1600, maxZ: 1280, folder: 'queenspark/', crop: '-queenspark', places: ['rom', 'queenspark', 'campus', 'convocation', 'knox', 'medsci', 'gerstein', 'philosopher', 'robarts', 'harthouse', 'crescent', 'trinity', 'oldvic', 'lesliedan', 'varsity', 'yorkville'] },
  /** Downtown and the north in one piece, from the lake to the railway behind Dupont Street and from Jarvis to Dufferin Street, in the metres of downtown. What a computer shows; phones have no room for it and go on with the two maps above. Its data is joined out of downtown's and that of `north` (tools/sheets/join.ts). */
  city: { id: 'city', name: 'Toronto', frame: 'downtown', lat0: 43.647, lon0: -79.381, bearing: -16.7, minX: -3940, maxX: 1180, minZ: -3640, maxZ: 1160, north: 60, folder: 'city/', crop: '-city' },
  /** The northern half of `city`, from College Street up: only for baking, no page ever shows it. */
  north: { id: 'north', name: 'North of College Street', frame: 'downtown', lat0: 43.647, lon0: -79.381, bearing: -16.7, minX: -3940, maxX: 1180, minZ: -3640, maxZ: -1400, north: 60, folder: 'north/', crop: '-north' },
  /** Mimico and south Etobicoke along the lake. */
  mimico: { id: 'mimico', name: 'Mimico', lat0: 43.6165, lon0: -79.4975, bearing: -16.7, minX: -2560, maxX: 2560, minZ: -1160, maxZ: 2424, folder: 'mimico/', crop: '-mimico' },
  /** The Don Valley Parkway from Lawrence Avenue to the Gardiner Expressway with its valley, the Danforth and Don Mills Road. Its x and z are those of downtown minus 4320 and plus 4320; its last sixty metres in the west are downtown's last sixty in the east. */
  valley: { id: 'valley', name: 'Don Valley', lat0: 43.6954, lon0: -79.3451, bearing: -16.7, minX: -3200, maxX: 2560, minZ: -4800, maxZ: 4800, folder: 'valley/', crop: '-valley', texel: [2.5, 4], places: ['viaduct', 'danforth', 'parkway', 'chesterhill', 'greektown', 'donmills', 'sciencecentre', 'agakhan', 'shopsdonmills', 'leaside', 'queeneast', 'riverstreet'], band: [
    { half: 360, line: [2560, -4800, 2371, -4300, 2208, -3400, 2035, -2700, 2024, -2208, 2128, -1728, 2102, -1512, 1951, -1308, 1491, -1017, 1264, -597, 1121, -459, 318, -173, -216, -379, -459, -386, -1134, 21, -1385, 290, -1811, 1123, -1911, 1748, -1778, 2477, -1869, 3730, -1651, 4358] },
    { half: 200, line: [-3200, 4700, -2560, 4700, -1991, 4773, -1442, 4657, -600, 4480] }, // the Gardiner Expressway and Lake Shore Boulevard
    { half: 190, line: [-1900, 3990, -2700, 4010] }, // Richmond, Adelaide and Eastern as far as Parliament Street, where they come down
    { half: 130, line: [-2430, 1757, -1860, 1745, 150, 1775] }, // Bloor Street East and the Danforth
    { half: 200, line: [1264, -500, 1275, -1166, 1266, -2425, 1290, -2700, 1400, -4500] }, // Don Mills Road
    { half: 330, line: [760, -2050, 1100, -2050] }, // the Science Centre
    { half: 115, line: [1595, -1480, 1568, -2400, 1600, -2800, 1625, -3050] }, // between Don Mills Road and the parkway, so that Eglinton Avenue, Wynford and St Dennis Drive go through
    { half: 130, line: [1655, -4404, 1965, -4404] }, // Lawrence Avenue East
  ] },
} satisfies Record<string, Sheet>;
export type SheetId = keyof typeof SHEETS;

/** The sheet of a well-known place, or nothing for one of downtown. */
export const sheetWith = (place: string): Sheet | undefined => (Object.values(SHEETS) as Sheet[]).find((s) => s.places?.includes(place));
const page = typeof document !== 'undefined', query = typeof location === 'undefined' ? null : new URLSearchParams(page ? location.search : location.hash.slice(1));
const named = query ? query.get('sheet') : (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env.SHEET;
/** What a page shows that is not asked for a certain map: everything where there is room for it, else the half with the place it is asked for. Workers and tools are told, or work on downtown. */
const near: Sheet | undefined = page ? sheetWith(query!.get('place') ?? '') : undefined;
export const HOME: Sheet = !page ? SHEETS.downtown : near && (LEAN || near.id === 'valley') ? near : LEAN ? SHEETS.downtown : SHEETS.city;
/** The one that is loaded. */
export const SHEET: Sheet = SHEETS[(named ?? '') as SheetId] ?? HOME;
/** Are the places of downtown on this map, in their own metres? */
export const DOWNTOWN = SHEET.id === 'downtown' || SHEET.id === 'city';
/** Are those of the northern map? They are written in the metres of "queenspark"; where that is not the map itself, northern.ts turns them into its own. */
export const NORTHERN = SHEET.id === 'queenspark' || SHEET.id === 'city' || SHEET.id === 'north';
/** For tables written by hand in metres of downtown: on every other sheet they are empty, or they would change whatever happens to lie at the same x and z there. */
export const downtown = <T>(table: readonly T[]): T[] => (DOWNTOWN ? (table as T[]) : []);
/** The same for the tables of one other sheet. */
export const onSheet = <T>(id: SheetId, table: readonly T[]): T[] => (SHEET.id === id ? (table as T[]) : []);
/** Name of the pictures with all signs of this sheet, to which their number is added (tools/signs). */
export const SIGN_PAGES = SHEET.id === 'downtown' ? 'signs' : `signs-${SHEET.id}`;
/** The page with posters, tags and banners (tools/art): one for all sheets but that of the Don Valley, whose streets hang up others. */
export const ART_PAGE = SHEET.id === 'valley' ? 'art-valley' : 'art';

/**
 * The land in full detail and the railway at its real height (public/data/land.json, `bedAt` in rail.ts), or the smooth land of rise.json with the railway as it was. This is the one switch:
 * everything else asks `LAND_FINE`. `?land=fine` or `?land=old` on the page and LAND=fine for tools choose without touching it. Downtown only.
 * The baked files (streets.json, fences.json, extras.json, ways.json, footholds.bin) belong to the new land: with the old one King, Queen and Dufferin Street have no bridge over the railway.
 */
export const LAND_NOW: 'fine' | 'old' = 'fine';
const land = typeof location === 'undefined' ? (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env.LAND : query!.get('land');
export const LAND_FINE = DOWNTOWN && (land === 'fine' || land === 'old' ? land : LAND_NOW) === 'fine';
