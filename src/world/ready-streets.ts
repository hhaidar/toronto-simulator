/**
 * The streets as the build has put them in order once for everybody (tools/ready-streets.ts), in two files: `base` is all that the city works with, `areas` what only the map of the start screen shows besides, lawns, squares and yards.
 * Of the sidewalk and the paint on it there is nothing left but the squares of the ground (ready-ground.ts), and what one can look across is a mask among the ways (sim/ways.ts).
 */
import type { StreetsFile, Yards } from '../shared/city-types.ts';

type Ground = Pick<Yards, 'grass' | 'lot' | 'paved' | 'sand' | 'gravel'>;
export interface Areas { plaza: StreetsFile['plaza']; grass: StreetsFile['grass']; yards: Ground }
/** `own`: so much of these lists belongs to the streets themselves; what comes after it stands in yards. */
export type ReadyStreets = StreetsFile & { own: { furniture: number; stalls: number } };
/** Paint that somebody asks for: bars of crossings on the map, and what road works cover. */ const PAINT: ReadonlySet<number> = new Set([2, 4, 5, 6]);

/** Numbers as they are written in the files of the map: yards and what is planted come with more digits than anybody can see. */
const tidy = <T>(v: T): T => (typeof v === 'number' ? Math.round(v * 1e4) / 1e4 : Array.isArray(v) ? v.map(tidy) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, q]) => [k, tidy(q)])) : v) as T;
/** `s`: after readyStreets; `extra`: how many things and cars the yards have brought into it. */
export function split(s: StreetsFile, extra: { things: number; stalls: number }): { base: ReadyStreets; areas: Areas } {
  const { yards: y, ...rest } = s, none: Ground = { grass: [], lot: [], paved: [], sand: [], gravel: [] };
  const base = { ...rest, sidewalk: [], deckPaint: { lines: [], marks: [] }, plaza: [], grass: [], markings: s.markings.filter((m) => PAINT.has(m.t)), own: { furniture: s.furniture.length - extra.things, stalls: (s.stalls?.length ?? 0) - extra.stalls } }, { grass, lot, paved, sand, gravel } = y ?? none;
  return tidy({ base, areas: { plaza: s.plaza, grass: s.grass, yards: { grass, lot, paved, sand, gravel } } });
}
