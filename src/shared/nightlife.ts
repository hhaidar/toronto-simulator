/**
 * How the evening goes at a club: how full it is tonight, how long the line, how many stand outside. Every club has its own evening, drawn from its seed and the calendar, so that the same Friday
 * looks the same again and the next one does not. One source for the people at the door (sim/nights.ts) and for the music behind it (audio/venues.ts).
 */
import { weekdayOf } from './calendar.ts';
import { shopRand } from './shops.ts';

/** The day an evening began: until five in the morning still the one before. -1 without a calendar. */
export const nightOf = (date: number, hour: number): number => (date < 0 ? -1 : hour < 5 ? date - 1 : date);
/** How many go out, against a Saturday, from Sunday on. */ const WEEK = [0.32, 0.15, 0.2, 0.3, 0.6, 0.95, 1] as const;
export const nightOut = (night: number): number => (night < 0 ? 0.8 : WEEK[weekdayOf(night)]!);
const ramp = (a: number, b: number, v: number): number => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
/** Hours of an evening count on after midnight. */ const late = (h: number): number => (h < 12 ? h + 24 : h);

/** What kind of night it is for this club: about one in five is a flop, one in three draws everybody. 1 = a good Saturday. */
export function draw(seed: number, night: number): number {
  const r = shopRand(seed, 7000 + (night < 0 ? 0 : night)), w = nightOut(night); return w * (r < (w < 0.5 ? 0.4 : 0.2) ? 0.2 + r : r < 0.68 ? 0.6 + 0.6 * (r - 0.2) : 1 + 0.8 * (r - 0.68));
}
/** How full it is inside, against an ordinary evening: what the music sounds like from outside. */
export const fullness = (seed: number, night: number): number => Math.min(1.15, 0.45 + 0.7 * draw(seed, night));
/** Some doors always have a line, others take whoever comes; and at some half the guests are outside. */ const taste = (seed: number, salt: number): number => 0.6 + 0.7 * shopRand(seed, salt);

/** People who want to be in line: from half an hour before the doors open, most of them from 22:30 to 1:30, none any more when the place is about to close. */
export function lineAt(seed: number, night: number, hour: number, open: number, close: number): number {
  const h = late(hour), from = Math.max(20.4, open - 0.7); if (h < from) return 0; const q = Math.min(1.1, draw(seed, night)); return Math.min(30, 34 * q ** 1.2 * taste(seed, 71)) * ramp(from, Math.max(22.5, open + 0.4), h) * (1 - ramp(25.5, Math.max(25.9, close - 0.5), h));
}
/** People who stand about outside: smokers and friends while it is open, everybody when it closes, soon after that nobody. */
export function outsideAt(seed: number, night: number, hour: number, open: number, close: number): number {
  const h = late(hour); if (h < open) return 0; const q = Math.min(1.1, draw(seed, night)), end = 1 - ramp(close + 0.2, close + 0.8, h); return (17 * q ** 0.8 * taste(seed, 72) * ramp(open, 23.6, h) + 15 * Math.min(1, q) * ramp(close - 0.35, close, h)) * end;
}
