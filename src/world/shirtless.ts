/**
 * On warm dry days some of the men who run along the lake leave the shirt at home: Queens Quay, the Martin Goodman Trail, HTO and Sugar Beach, and west to Ontario Place. About one runner
 * in six there, by day and in the early evening, now and then two together; nowhere else. Their bodies (tag `bare`) come from tools/people/bare.ts, and suited() in wardrobe.ts gives them
 * to nobody; colours and who is not to stand beside his double are for looks.ts to decide, as for everybody.
 */
import { DOWNTOWN } from '../shared/sheets.ts';
import { WHO } from '../sim/types.ts';

/** Queens Quay and, west of it, Lake Shore Boulevard: x, z from west to east. The lake begins south of it. */
const QUAY = [-4300, 800, -3764, 808, -2810, 858, -2602, 755, -2506, 663, -2387, 630, -2047, 685, -1940, 790, -1873, 850, -1620, 767, -1442, 728, -1100, 733, -326, 751, -217, 755, 231, 702, 400, 675, 773, 615, 1189, 548, 1400, 515] as const;
/** Metres south of that line, or north if negative. */
export function lakeside(x: number, z: number): number { let i = 2; while (i < QUAY.length - 2 && QUAY[i]! < x) i += 2; const a = QUAY[i - 2]!, t = Math.max(0, Math.min(1, (x - a) / (QUAY[i]! - a))); return z - QUAY[i - 1]! - (QUAY[i + 1]! - QUAY[i - 1]!) * t; }
/** Warm, dry and light enough? */
export const mild = (celsius: number, rain: number, wet: number, hour: number): boolean => celsius >= 20 && rain < 0.02 && wet < 0.4 && hour > 7.5 && hour < 20.5;
/** Of those who run by the water, so many; and so many of those whose friend beside them does. */ const SHARE = 0.145, FRIEND = 0.55;
const hash = (a: number): number => { let h = Math.imul(a ^ 0x3c6ef372, 0x85ebca6b); h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d); h = Math.imul(h ^ (h >>> 12), 0x297a2d39); return ((h ^ (h >>> 15)) >>> 0) / 4294967296; };
/** Follows from the id of the person and where they appear. `friend`: is the one beside him without a shirt? */
export const strips = (id: number, x: number, z: number, out: number, friend: boolean): boolean => (out & 63) === WHO.Runner && hash(id) < (friend ? FRIEND : SHARE) && DOWNTOWN && lakeside(x, z) > -16;
