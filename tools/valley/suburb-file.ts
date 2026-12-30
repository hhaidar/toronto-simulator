import { SHEET } from '../../src/shared/sheets.ts';

/** Where the steps for this sheet keep what only they need. The valley is baked twice, by itself and with the town before it (`east`), and each begins again with files of its own. */
export const OWN = `data/raw/${SHEET.folder}`;
/** What tools/valley/suburbs.ts hands to the extras, in the form of homes.json (src/world/homes-types.ts) and extras.json, and to the parking lots. */
export const SUBURBS = `${OWN}suburbs.json`;
export interface SuburbFile { parts: number[][]; hedges: number[][]; beds: number[][]; plants: [string, number, number, number, number][]; yards: number[][]; /** models of src/models/props/index.ts: x, y, z, yaw */ props: Record<string, number[][]>; /** models of src/models/props/extras.ts: x, y, z, yaw, size, seed or colour */ things: Record<string, number[][]>; /** outlines of parking lots before plazas that the map may not have (tools/data/parking.ts) */ lots: number[][] }
