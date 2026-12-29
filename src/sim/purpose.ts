/**
 * What people are out for, by the hour, the day of the week and the kind of street; how many are out is in demand.ts. It decides on their clothes (world/wardrobe.ts), on what they carry
 * (world/kit.ts) and on who goes together (peds.ts). Until five in the morning it is still the night of the day before.
 */
import { north, northern } from '../shared/northern.ts';
import { DOWNTOWN, downtown } from '../shared/sheets.ts';
import { WHO } from './types.ts';
import { smooth } from './util.ts';

/** Whose evening it is: until five in the morning still that of the day before. 0 Sunday … 6 Saturday, from the calendar (Ctx.weekday, shared/calendar.ts). */
export const evening = (weekday: number, hour: number): number => (hour < 5 ? (weekday + 6) % 7 : weekday);
/** Up from a to b, down again from c to d. */
const bump = (h: number, a: number, b: number, c: number, d: number): number => Math.min(smooth(a, b, h), 1 - smooth(c, d, h));

/** In this order they take their share of a street. */
export const PURPOSES = [WHO.Commuter, WHO.Office, WHO.Shopper, WHO.Dinner, WHO.Night, WHO.Shift, WHO.Leisure] as const;
/** How much of a street each of them takes up at its best hour, by the kind of street (PULL in walk.ts): offices, shops, bars, homes, lake and parks. */
const MOST: readonly (readonly number[])[] = [
  [0.85, 0.8, 0.1, 0.42, 0.24, 0.55, 0.05],
  [0.36, 0.17, 0.6, 0.42, 0.4, 0.5, 0.12],
  [0.42, 0.3, 0.2, 0.7, 0.6, 0.4, 0.1],
  [0.52, 0.06, 0.14, 0.16, 0.2, 0.55, 0.35],
  [0.09, 0.05, 0.08, 0.3, 0.16, 0.35, 0.8],
];
/** The same for the campus on Gould Street (PULL.Campus = 8). */ const CAMPUS = [0.1, 0.1, 0.05, 0.08, 0.05, 0.2, 0.06];
/** King Street, Queen Street and all between them west of University Avenue: there one goes out. */
const lively = (x: number, z: number): boolean => DOWNTOWN && x < -250 && x > -1600 && z > -760 && z < 60;
const S = new Float64Array(PURPOSES.length);

/** The shares of PURPOSES on a street of this kind at x, z; what is missing to 1 is out for nothing in particular. `late`: share of those who are there because of a bar or a club. */
export function shares(hour: number, weekday: number, pull: number, late: number, x: number, z: number): Float64Array {
  const night = hour < 5, h = night ? hour + 24 : hour, d = evening(weekday, hour), off = d === 0 || d === 6, big = d === 5 || d === 6, m = pull === 8 ? CAMPUS : (MOST[pull] ?? MOST[0]!), here = lively(x, z) ? 1.3 : pull === 0 ? 0.6 : 1;
  S[0] = m[0]! * (off ? 0.12 : 1) * Math.max(bump(h, 5, 6.3, 9.2, 10.3), 0.85 * bump(h, 15.3, 16.6, 18.4, 19.8));
  S[1] = m[1]! * (off ? 0.08 : 1) * Math.max(0.65 * bump(h, 8.2, 9.6, 16, 17.6), bump(h, 11.3, 12, 13.3, 14.2)); // all of them at once at lunch
  S[2] = m[2]! * (off ? 1.2 : 1) * bump(h, 9.6, 11.4, d ? 19.5 : 17.5, d ? 21.2 : 19);
  S[3] = m[3]! * (big ? 1.2 : 1) * here * bump(h, 17, 18.6, 21.6, 23.4) + late * bump(h, 16, 18, 20, 21.6);
  S[4] = Math.max(m[4]! * (big ? 1.3 : d === 4 ? 1.1 : 0.8) * here * bump(h, 19.6, 22, 26, 27.4), late * bump(h, 19.4, 21.6, 26.6, 28));
  S[5] = m[5]! * (0.12 * bump(h, 21, 22.5, 26, 27.2) + bump(h, 26.4, 27.6, 29, 30) + (h < 7 ? 0.7 * (1 - smooth(5, 6.4, h)) : 0));
  S[6] = m[6]! * bump(h, 7.3, 9.3, 19.4, 20.9);
  let sum = 0; for (const v of S) sum += v; if (sum > 1) for (let k = 0; k < S.length; k++) S[k] = S[k]! / sum; return S;
}
/** Where people of about twenty are, x, z and radius in metres, and what share of those with time on their hands they are: Yonge-Dundas Square, the campuses on Gould Street and on McCaul Street, the south end of that on College Street, Kensington Market. North of downtown: the campus from College to Bloor Street, and the colleges beside the park. */
const YOUNG: readonly (readonly [number, number, number, number])[] = [...downtown([[330, -960, 140, 0.45], [470, -1115, 190, 0.6], [-573, -900, 150, 0.5], [-700, -1360, 420, 0.45], [-1277, -1170, 200, 0.42]] as const), ...northern<readonly [number, number, number, number]>([[-430, 860, 420, 0.65], [-430, 330, 420, 0.6], [180, 430, 230, 0.5], [-760, 60, 260, 0.4]], ([x, z, r, v]) => [...north(x, z), r, v])];
/** The share of the young there: on Queen Street West as well, and a few everywhere; from the late morning until late at night. */
export function youth(x: number, z: number, hour: number, pull = -1): number {
  if (pull === 8) return hour < 5 ? 0.6 : 0.62 + 0.24 * bump(hour, 7.6, 8.8, 18, 21);
  let s = 0.08; if (DOWNTOWN && Math.abs(z + 550) < 50 && x < -590 && x > -2800) s = x > -2000 ? 0.42 : 0.3; for (const [a, b, r, v] of YOUNG) { const d = Math.hypot(x - a, z - b) / r; if (d < 1.25) s = Math.max(s, v * (1 - smooth(0.85, 1.25, d))); }
  return s * (0.25 + 0.75 * bump(hour < 5 ? hour + 24 : hour, 8.5, 11, 25, 27.5));
}
/** What one of them is out for; `r` by chance, 0..1. */
export function purpose(hour: number, weekday: number, pull: number, late: number, x: number, z: number, r: number): number {
  const s = shares(hour, weekday, pull, late, x, z), q = (r * 9301.7) % 1; for (let k = 0; k < s.length; k++) if ((r -= s[k]!) < 0) { const p = PURPOSES[k]!; return (p === WHO.Shopper || p === WHO.Leisure) && q < youth(x, z, hour, pull) ? WHO.Young : p; }
  if (q < youth(x, z, hour, pull)) return WHO.Young;
  return hour > 20.6 || hour < 6.8 || (pull === 2 && hour > 18.5) ? WHO.Late : WHO.Any; // no children then
}
/** Does somebody who is out for this walk by themselves, so that they can go into a shop or take a taxi on the way? */
export const single = (who: number): boolean => who === WHO.Any || who === WHO.Late || who === WHO.Bar || who === WHO.Young || (PURPOSES as readonly number[]).includes(who);
/** The same for somebody who is certainly grown up. */
export const adult = (who: number): number => (who === WHO.Any || who === WHO.Leisure ? WHO.Late : who);
