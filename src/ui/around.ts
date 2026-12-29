/**
 * The plan of the whole city in one small file (tools/data/around.ts). It stands on the page while the streets and houses are still on their way, and where nothing is modelled, between Jarvis Street and the Don and on both
 * sides of the parkway, it stays.
 */
import { fetchLines } from '../shared/lines.ts';
import { SHEET } from '../shared/sheets.ts';

/** Lines and outlines: the first corner, then the way to each next one, in units. */
export interface AroundFile {
  version: number; attribution: string; /** metres */ unit: number; names: string[];
  /** In front of the corners: importance (0–3 as streets have it on the plan, 4 = expressway), and the number of its name, 0 = none. */ roads: number[][]; /** The same where the city is modelled. */ inner: number[][]; /** Shores of the lake and of its islands. */ lake: number[][];
  rail: number[][]; parks: number[][]; woods: number[][]; water: number[][]; hoods: [name: string, x: number, z: number][];
}
/** Only the whole city has such spots. Nobody has to wait for them, and without them there is still a map. */
export const fetchAround = (): Promise<AroundFile | null> => (SHEET.id !== 'toronto' ? Promise.resolve(null) : fetchLines<AroundFile>('/data/around.json').catch(() => null));
/** Corners in metres; `from` = how many numbers stand in front of them. */
export function corners(l: readonly number[], unit: number, from = 0): number[] { const o: number[] = []; let x = 0, z = 0; for (let i = from; i < l.length; i += 2) { x += l[i]!; z += l[i + 1]!; o.push(x * unit, z * unit); } return o; }
