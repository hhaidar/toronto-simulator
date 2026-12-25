/**
 * Now and then a woman in goth style walks by, in her twenties, all in black: a short dress with a wide neckline over leggings, a short skirt or shorts with a top, bare knees above
 * the boots or tights, and when it is cool long sleeves, a high collar and tights below all that. Who she is follows from the figure underneath (`VERSIONS`), so every one has a face, a build and hair of her own: black, deep purple
 * or dark red. Dark eyes and lips, a band around her neck, and she goes about her day like everybody else. goth.wgsl paints what clothes and hair colours alone cannot, with the small pictures of
 * tools/people/makeup.ts. All of them together are about one in 250 passers-by, a little more often on Queen West, in Kensington and in the evening where the clubs are.
 */
import { downtown } from '../shared/sheets.ts';
import { WHO } from '../sim/types.ts';
import type { PersonModel } from './people-assets.ts';

/** In place of a print (see `Colours` in looks.ts): when it is warm and when it is cool; 5 is who works behind a counter, see crowd.wgsl. */ export const GOTH = 6, GOTH_COLD = 7;
/** So far apart are two of them when the second appears, metres; they may walk towards each other after that. */ export const ALONE = 220;
/** Black; the deep purple and the dark red, which looks.wgsl gives them. Numbers in TOPS, LEGS and HAIRS. */ const BLACK = 1, PURPLE = 13, RED = 9;
/** The figures, how often when it is warm and when it is not, and their hair. Grown women only. */
const VERSIONS: readonly (readonly [id: string, often: readonly [warm: number, cool: number], hair: readonly number[]])[] = [
  ['w22', [3, 2], [BLACK, RED]], ['w25', [3, 2], [PURPLE, BLACK, RED]], ['w32', [3, 2], [RED, BLACK, PURPLE]], ['w33', [3, 2], [PURPLE, BLACK]],
];
/** Whose faces have to be painted. */ export const GOTHS = new Set(VERSIONS.map((v) => v[0]));
/** Around Queen and Spadina and in Kensington Market: x, z, metres, how many times as often. */ const HOME = downtown([[-1116, -532, 420, 1.5], [-1269, -1122, 280, 1.7]] as const);
/** One in so many. */ const ONE_IN = 65, EVENING = new Set<number>([WHO.Night, WHO.Bar, WHO.Date, WHO.DateHer]);

const hash = (a: number, b: number): number => { let h = Math.imul(a ^ 0x5bd1e995, 0x85ebca6b) ^ Math.imul(b + 0x27d4eb2f, 0xc2b2ae35); h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d); h = Math.imul(h ^ (h >>> 13), 0x297a2d39); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
export interface Goth { person: number; often: readonly number[]; hair: readonly number[] }
/** Those of them whose faces can be painted. */
export const gothsOf = (people: readonly PersonModel[], painted: (layer: number) => boolean): Goth[] => VERSIONS.flatMap(([id, often, hair]) => { const person = people.findIndex((p) => p.id === id && p.tags.includes('adult') && painted(p.layer)); return person < 0 ? [] : [{ person, often, hair }]; });
/** Which of them somebody is, if women in everyday clothes go out for this purpose at all (`w`: how often each figure does). With bare arms they would stay at home when it is cool, but then goth.wgsl gives them sleeves. */
export function whichGoth(all: readonly Goth[], people: readonly PersonModel[], id: number, w: readonly number[], cool: boolean): Goth | null {
  if (!people.some((p, i) => w[i]! > 0 && p.tags.includes('female') && p.tags.includes('casual') && !p.tags.includes('child'))) return null; const k = cool ? 1 : 0; let r = hash(id, 17) * all.reduce((s, g) => s + g.often[k]!, 0); return all.find((g) => (r -= g.often[k]!) < 0) ?? null;
}
/** Is it her who appears here? Follows from the id of the person, the place and what they are out for. */
export function rare(id: number, x: number, z: number, out: number): boolean {
  const q = hash(id, 7); if (q > 4 / ONE_IN || (out & 63) >= WHO.Worker || (out & 63) === WHO.Runner) return false; /* (not in a safety vest, a uniform or an apron) */ let often = EVENING.has(out & 63) ? 1.6 : 1; for (const [a, b, r, k] of HOME) if (Math.hypot(x - a, z - b) < r) often *= k; return q < often / ONE_IN;
}
/** `shade`: 0 to 7, says how light the cloth is and which lipstick it is; from 4 on bare knees above the boots instead of tights, but not when it is cool (goth.wgsl). */
export const gothColours = (g: Goth, id: number, cool: boolean): { skin: number; hair: number; top: number; legs: number; print: number; shade: number } => ({ skin: 0, hair: g.hair[Math.floor(hash(id, 11) ** 1.4 * g.hair.length)]!, top: BLACK, legs: BLACK, print: cool ? GOTH_COLD : GOTH, shade: Math.floor(hash(id, 13) * 8) });
