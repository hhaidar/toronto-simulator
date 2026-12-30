/**
 * Sheets of the map. The whole of Toronto does not fit into memory at once, so the city comes in sheets, each with an origin, a direction of its streets and a folder for its data
 * of its own. One is loaded at a time: the page takes the one that `?sheet=` names or where the place in `?place=` lies, its workers get told, the tools take the one in SHEET=; without any it is downtown.
 * Nothing else holds numbers of the map: geo-ref.ts makes WORLD, toWorld and toLatLon from the sheet, at.ts and tools/lib/where.ts find its files.
 */
import { LEAN } from './device.ts';
import { resting } from './lighter.ts';

export interface Sheet {
  id: string; name: string;
  /** What lies at x = 0, z = 0, and the bearing of world -Z in degrees clockwise from true north: that of the streets, so that boxes around houses stay tight. */ lat0: number; lon0: number; bearing: number;
  /** Edges of what is modelled in full, metres. */ minX: number; maxX: number; minZ: number; maxZ: number;
  /** Metres of the 60 m that the plan of the streets reaches further north which belong to the city as well: one can go there, and there are houses, lamps and people. Never more than 60, and the height of the land is not known there. */ north?: number;
  /** Only this much of the rectangle is modelled: all that lies no farther than `half` metres from one of these lines (x, z, x, z, …). The rest is drawn like what lies around a sheet. Without it, the whole rectangle. See core.ts. */ band?: readonly { line: readonly number[]; half: number }[];
  /** Only these rectangles are modelled, each with its edges in the west, north, east and south; they overlap where they meet. The rest is drawn like what lies around a sheet. */ pieces?: readonly (readonly [minX: number, minZ: number, maxX: number, maxZ: number])[];
  /** On a map put together from others: more rectangles, across the places where those of two parts only touch. Each would have its edge there, and nobody could walk or drive from one into the other. All of it is modelled by one of the parts. */ laps?: readonly (readonly [minX: number, minZ: number, maxX: number, maxZ: number])[];
  /** Metres per texel of the maps that cover the whole sheet, and the same on phones; without it 1.25 and 2.5. */ texel?: readonly [number, number];
  /** Below public/data; downtown lies in public/data itself. */ folder: string;
  /** Raw data is cut to the area once: name of the cut, as in road.v3-west.json. */ crop: string;
  /** The well-known places there (src/app/places.ts), so that their names alone lead to it; tools/build.ts watches that none is missing. */ places?: readonly string[];
  /** The sheet whose metres it counts in, if not its own: a table of places written for that one is right here too. */ frame?: 'downtown';
  /** The maps it is put together from, each baked by itself, and what to add to their x and z. What is modelled is what one of them models (core.ts). */ parts?: readonly Joined[];
}
/** One of the maps that a larger one is put together from. */
export interface Joined { of: 'city' | 'east'; /** Where its files are, cut at the seam. */ folder: string; dx: number; dz: number }

/** What the map of the Don Valley has in full: the parkway with its valley, the Danforth and Don Mills Road. */
const ALONG_DON: NonNullable<Sheet['band']> = [
  { half: 360, line: [2560, -4800, 2371, -4300, 2208, -3400, 2035, -2700, 2024, -2208, 2128, -1728, 2102, -1512, 1951, -1308, 1491, -1017, 1264, -597, 1121, -459, 318, -173, -216, -379, -459, -386, -1134, 21, -1385, 290, -1811, 1123, -1911, 1748, -1778, 2477, -1869, 3730, -1651, 4358] },
  { half: 200, line: [-3200, 4700, -2560, 4700, -1991, 4773, -1442, 4657, -600, 4480] }, // the Gardiner Expressway and Lake Shore Boulevard
  { half: 190, line: [-1900, 3990, -2700, 4010] }, // Richmond, Adelaide and Eastern as far as Parliament Street, where they come down
  { half: 130, line: [-2430, 1757, -1860, 1745, 150, 1775] }, // Bloor Street East and the Danforth
  { half: 130, line: [-936, 108, -943, 399, -1067, 591, -1303, 986, -1512, 1387, -1671, 1691, -1625, 1884, -1497, 2352, -1447, 2539, -1537, 2841, -1532, 3865, -1531, 4050] }, // Broadview Avenue, both sides of it, from Pottery Road to Eastern Avenue
  { half: 170, line: [-1960, 560, -1960, 760] }, // the Brick Works with the slope behind them
  { half: 200, line: [1264, -500, 1275, -1166, 1266, -2425, 1290, -2700, 1400, -4500] }, // Don Mills Road
  { half: 330, line: [760, -2050, 1100, -2050] }, // the Science Centre
  { half: 115, line: [1595, -1480, 1568, -2400, 1600, -2800, 1625, -3050] }, // between Don Mills Road and the parkway, so that Eglinton Avenue, Wynford and St Dennis Drive go through
  { half: 130, line: [1655, -4404, 1965, -4404] }, // Lawrence Avenue East
];
/** The town between downtown's eastern edge and the valley, from the railway behind North Rosedale down to Front Street: Rosedale, St. James Town, Cabbagetown, Regent Park, Moss Park, Corktown, the Distillery District and the West Don Lands. One line in rows, close enough that nothing is left between them. */
const TOWN = { half: 320, line: [-3500, 580, -1850, 580, -2060, 1190, -3500, 1190, -3500, 1800, -2200, 1800, -2060, 2410, -3500, 2410, -3500, 3020, -2060, 3020, -2120, 3630, -3500, 3630, -3500, 4240, -1980, 4240] } as const;
/** The corner of North Rosedale beyond that, on both sides of Glen Road and Astley Avenue as far as the ravine: the railway turns away to the north-east there. */
const GLEN = { half: 190, line: [-2560, 380, -2380, 260, -2180, 130] } as const;
const DON = { id: 'valley', name: 'Don Valley', lat0: 43.6954, lon0: -79.3451, bearing: -16.7, minX: -3200, maxX: 2560, minZ: -4800, maxZ: 4800, crop: '-valley', texel: [2.5, 4] } as const;

export const SHEETS = {
  /** Jarvis to Dufferin Street, Dundas and College Street to the lake. */
  downtown: { id: 'downtown', name: 'Downtown', lat0: 43.647, lon0: -79.381, bearing: -16.7, minX: -3940, maxX: 1180, minZ: -1400, maxZ: 1160, north: 60, folder: '', crop: '-west' },
  /** Around Yonge and Eglinton. */
  midtown: { id: 'midtown', name: 'Midtown', lat0: 43.7065, lon0: -79.3985, bearing: -15.8, minX: -1280, maxX: 1280, minZ: -1280, maxZ: 1280, folder: 'midtown/', crop: '-midtown' },
  /** North of downtown: Queen's Park, the university, Bloor Street and Yorkville, up to Casa Loma. Its x and z are those of downtown plus 320 and 2620. */
  queenspark: { id: 'queenspark', name: "Queen's Park", lat0: 43.66876, lon0: -79.39413, bearing: -16.7, minX: -1280, maxX: 1280, minZ: -1600, maxZ: 1280, folder: 'queenspark/', crop: '-queenspark', places: ['rom', 'queenspark', 'campus', 'convocation', 'knox', 'medsci', 'gerstein', 'philosopher', 'robarts', 'harthouse', 'crescent', 'trinity', 'oldvic', 'lesliedan', 'varsity', 'yorkville'] },
  /** Downtown and the north in one piece, from the lake to the railway behind Dupont Street and from Jarvis to Dufferin Street, in the metres of downtown; and beyond that railway, between Christie Street and Mount Pleasant Road, up to Casa Loma and Summerhill. What a computer shows; phones have no room for it and go on with the two maps above. Its data is joined out of downtown's, that of `north` and that of `queenspark` (tools/sheets/join.ts). */
  city: { id: 'city', name: 'Toronto', frame: 'downtown', lat0: 43.647, lon0: -79.381, bearing: -16.7, minX: -3940, maxX: 1180, minZ: -4280, maxZ: 1160, pieces: [[-3940, -3700, 1180, 1160], [-1600, -4220, 960, -3400]], folder: 'city/', crop: '-city' },
  /** All of it in one piece, in the metres of downtown: `city`, and east of Sherbourne Street the valley of the Don with the town before it (`east`). Its data is joined out of those two (tools/sheets/join-east.ts); each is still built by itself, side by side on several cores. */
  toronto: { id: 'toronto', name: 'Toronto', frame: 'downtown', lat0: 43.647, lon0: -79.381, bearing: -16.7, minX: -3940, maxX: 6880, minZ: -9240, maxZ: 1160, folder: 'toronto/', crop: '-toronto', places: ['distillery', 'cabbagetown'], texel: [2.5, 4], parts: [{ of: 'city', folder: 'city/', dx: 0, dz: 0 }, { of: 'east', folder: 'toronto/east/', dx: 4320, dz: -4320 }], laps: [[900, -4059, 1180, -3640]] },
  /** The northern half of `city`, from College Street up: only for baking, no page ever shows it. */
  north: { id: 'north', name: 'North of College Street', frame: 'downtown', lat0: 43.647, lon0: -79.381, bearing: -16.7, minX: -3940, maxX: 1180, minZ: -3640, maxZ: -1400, north: 60, folder: 'north/', crop: '-north' },
  /** Mimico and south Etobicoke along the lake. */
  mimico: { id: 'mimico', name: 'Mimico', lat0: 43.6165, lon0: -79.4975, bearing: -16.7, minX: -2560, maxX: 2560, minZ: -1160, maxZ: 2424, folder: 'mimico/', crop: '-mimico' },
  /** The Don Valley Parkway from Lawrence Avenue to the Gardiner Expressway with its valley, the Danforth and Don Mills Road. Its x and z are those of downtown minus 4320 and plus 4320; its last sixty metres in the west are downtown's last sixty in the east. */
  valley: { ...DON, folder: 'valley/', places: ['viaduct', 'danforth', 'dvpriverdale', 'dvpviaduct', 'dvpleaside', 'dvpdonmills', 'dvpwynford', 'dvpdundas', 'dvpqueen', 'chesterhill', 'greektown', 'donmills', 'sciencecentre', 'agakhan', 'leaside', 'queeneast', 'riverstreet'], band: ALONG_DON },
  /** The same map with the town between it and downtown, as it is a part of `toronto`: only for baking, no page shows it by itself. Phones, which load the valley as a whole, have no room for that much more. Near the seam its places are exactly those of downtown (`fit` in geo-ref.ts), so it has crops of its own. */
  east: { ...DON, minX: DON.minX - 160, folder: 'east/', crop: '-east', pieces: [[DON.minX, DON.minZ, DON.maxX, DON.maxZ], [DON.minX - 160, 260, DON.minX + 60, 620]], band: [...ALONG_DON, TOWN, GLEN] },
} satisfies Record<string, Sheet>;
export type SheetId = keyof typeof SHEETS;

/** The sheet of a well-known place, or nothing for one of downtown. */
export const sheetWith = (place: string): Sheet | undefined => (Object.values(SHEETS) as Sheet[]).find((s) => s.places?.includes(place));
/** The same among the maps for whoever has no room for all of it. */
export const lighterWith = (place: string): Sheet | undefined => { const s = sheetWith(place); return s?.parts ? undefined : s; };
const page = typeof document !== 'undefined', query = typeof location === 'undefined' ? null : new URLSearchParams(page ? location.search : location.hash.slice(1));
const named = query ? query.get('sheet') : (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env.SHEET;
/** What a page shows that is not asked for a certain map: everything where there is room for it and the chip has not just stopped under it (lighter.ts), else the half with the place it is asked for. Workers and tools are told, or work on downtown. */
const near: Sheet | undefined = page ? lighterWith(query!.get('place') ?? '') : undefined;
export const HOME: Sheet = !page ? SHEETS.downtown : LEAN || resting() ? near ?? SHEETS.downtown : SHEETS.toronto;
/** In a worker that builds one part of a joined map: that map, and which part of it this is. The part is then a sheet like any other, in its own metres, but with the files that were cut at the seam. */
const whole = query && !page ? query.get('of') : null;
export const WHOLE: Sheet | null = whole ? SHEETS[whole as SheetId] : null, PART: Joined | null = WHOLE?.parts?.find((p) => p.of === named) ?? null;
/** x of the seam between the city and the valley of the Don, in metres of downtown: west of it everything is as `city` has it, east of it as `valley` has it (tools/sheets/join-east.ts cuts the files there). */
export const EAST_X = 1240;
/** Around the foot of the ramp to Lake Shore Boulevard the valley begins earlier, because only its survey has that ramp right: from this x on, between these two z. */
export const EARLY = { x: 1196, z0: 341.5, z1: 440 } as const;
/** The ravine with Rosedale Valley Road begins right behind the bridge of Sherbourne Street, so that the road has room to come down. */
export const RAVINE = { x: 1157, z0: -2717, z1: -2617 } as const;
/** All such places, from an x on between two z. In the north Highland Avenue crosses the last corner of the city, whose own map has lost it. */
const SOONER = [EARLY, RAVINE, { x: 1124, z0: -1e5, z1: -3640 }, { x: 1010, z0: -1e5, z1: -3748 }] as const, SOONEST = Math.min(...SOONER.map((s) => s.x));
/** The seam as lines, each with its x and z at both ends. */
export const SEAMS: readonly (readonly [x0: number, z0: number, x1: number, z1: number])[] = [[EAST_X, -1e5, EAST_X, 1e5], ...SOONER.flatMap(({ x, z0, z1 }) => [[x, z0, x, z1], [x, z0, EAST_X, z0], [x, z1, EAST_X, z1]] as const)];
/** All that lies east of it, as rectangles: x of its western edge, and from which z to which. */
export const EASTERN: readonly { x: number; z0: number; z1: number }[] = [{ x: EAST_X, z0: -1e5, z1: 1e5 }, ...SOONER];
/** Does the ground at a place of the joined map belong to its second part? */
export const behindSeam = (x: number, z: number): boolean => x > EAST_X || (x > SOONEST && SOONER.some((s) => x > s.x && z > s.z0 && z < s.z1));
/** A part of a joined map as a sheet by itself: the map it was, but up to the seam, and with the files that were cut there. */
export const partSheet = (p: Joined): Sheet => ({ ...(SHEETS[p.of] as Sheet), ...(p.of === 'city' ? { maxX: EAST_X } : {}), folder: p.folder });
/** The one that is loaded. */
export const SHEET: Sheet = PART ? partSheet(PART) : SHEETS[(named ?? '') as SheetId] ?? HOME;
/** Are the places of downtown on this map, in their own metres? */
export const DOWNTOWN = SHEET.id === 'downtown' || SHEET.id === 'city' || SHEET.id === 'toronto';
/** Are those of the northern map? They are written in the metres of "queenspark"; where that is not the map itself, northern.ts turns them into its own. */
export const NORTHERN = SHEET.id === 'queenspark' || SHEET.id === 'city' || SHEET.id === 'north' || SHEET.id === 'toronto';
/** Is the valley of the Don a part of this map, in the metres of downtown? On its own sheet, where it is all there is, `VALLEY` in valley.ts says so. */
export const EAST = SHEET.id === 'toronto';
/** For tables written by hand in metres of downtown: on every other sheet they are empty, or they would change whatever happens to lie at the same x and z there. */
export const downtown = <T>(table: readonly T[]): T[] => (DOWNTOWN ? (table as T[]) : []);
/** The same for the tables of one other sheet. */
export const onSheet = <T>(id: SheetId, table: readonly T[]): T[] => (SHEET.id === id ? (table as T[]) : []);
/** Name of the pictures with all signs of this sheet, to which their number is added (tools/signs). */
export const SIGN_PAGES = SHEET.id === 'downtown' ? 'signs' : `signs-${named === 'east' ? named : SHEET.id}`;
/** The page with posters, tags and banners (tools/art): one for all sheets but that of the Don Valley, whose streets hang up others, and the whole city, which has them all. */
export const ART_PAGE = SHEET.id === 'valley' ? 'art-valley' : SHEET.id === 'toronto' ? 'art-toronto' : 'art';

/**
 * The land in full detail and the railway at its real height (public/data/land.json, `bedAt` in rail.ts), or the smooth land of rise.json with the railway as it was. This is the one switch:
 * everything else asks `LAND_FINE`. `?land=fine` or `?land=old` on the page and LAND=fine for tools choose without touching it. Downtown only.
 * The baked files (streets.json, fences.json, extras.json, ways.json, footholds.bin) belong to the new land: with the old one King, Queen and Dufferin Street have no bridge over the railway.
 */
export const LAND_NOW: 'fine' | 'old' = 'fine';
const land = typeof location === 'undefined' ? (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env.LAND : query!.get('land');
export const LAND_FINE = DOWNTOWN && (land === 'fine' || land === 'old' ? land : LAND_NOW) === 'fine';
/** Do the heights stand on the fine grid? Those of the valley do as well where it is a part of the whole city (joined-land.ts). */
export const LAND_GRID = LAND_FINE || !!WHOLE;
