/**
 * Sheets of the map. The whole of Toronto does not fit into memory at once, so the city comes in sheets, each with an origin, a direction of its streets and a folder for its data
 * of its own. One is loaded at a time: the page and its workers take the one that `?sheet=` names, the tools the one in SHEET=; without either it is downtown.
 * Nothing else holds numbers of the map: geo-ref.ts makes WORLD, toWorld and toLatLon from the sheet, at.ts and tools/lib/where.ts find its files.
 */
export interface Sheet {
  id: string; name: string;
  /** What lies at x = 0, z = 0, and the bearing of world -Z in degrees clockwise from true north: that of the streets, so that boxes around houses stay tight. */ lat0: number; lon0: number; bearing: number;
  /** Edges of what is modelled in full, metres. */ minX: number; maxX: number; minZ: number; maxZ: number;
  /** Below public/data; downtown lies in public/data itself. */ folder: string;
  /** Raw data is cut to the area once: name of the cut, as in road.v3-west.json. */ crop: string;
}

export const SHEETS = {
  /** Jarvis to Dufferin Street, Dundas and College Street to the lake. */
  downtown: { id: 'downtown', name: 'Downtown', lat0: 43.647, lon0: -79.381, bearing: -16.7, minX: -3940, maxX: 1180, minZ: -1400, maxZ: 1160, folder: '', crop: '-west' },
  /** Around Yonge and Eglinton. */
  midtown: { id: 'midtown', name: 'Midtown', lat0: 43.7065, lon0: -79.3985, bearing: -15.8, minX: -1280, maxX: 1280, minZ: -1280, maxZ: 1280, folder: 'midtown/', crop: '-midtown' },
  /** Mimico and south Etobicoke along the lake. */
  mimico: { id: 'mimico', name: 'Mimico', lat0: 43.6165, lon0: -79.4975, bearing: -16.7, minX: -2560, maxX: 2560, minZ: -1160, maxZ: 2424, folder: 'mimico/', crop: '-mimico' },
} satisfies Record<string, Sheet>;
export type SheetId = keyof typeof SHEETS;

const asked = typeof location === 'undefined' ? (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env.SHEET : new URLSearchParams(location.search).get('sheet');
/** The one that is loaded. */
export const SHEET: Sheet = SHEETS[(asked ?? '') as SheetId] ?? SHEETS.downtown;
export const DOWNTOWN = SHEET.id === 'downtown';
