/** Words and numbers. Everything that can be asked for every frame comes out of a table instead of being built. */
import type { WeatherKind } from '../shared/env.ts';

export const WEATHER_LABEL: Record<WeatherKind, string> = {
  clear: 'Clear', fair: 'Fair', overcast: 'Overcast', drizzle: 'Drizzle', rain: 'Rain', storm: 'Storm', fog: 'Fog',
  flurries: 'Flurries', snow: 'Snow', blizzard: 'Blizzard',
};

const CLOCK: string[] = [];
for (let m = 0; m < 1440; m++) { const h = Math.floor(m / 60); CLOCK.push(`${((h + 11) % 12) + 1}:${String(m % 60).padStart(2, '0')}`); }
/** Minute of the day, 0..1439. */
export const minuteOf = (hour: number): number => (Math.floor(hour * 60 + 1e-6) % 1440 + 1440) % 1440;
export const clockDigits = (minute: number): string => CLOCK[minute]!;
export const meridiem = (minute: number): 'am' | 'pm' => (minute < 720 ? 'am' : 'pm');
export const clockText = (minute: number): string => `${CLOCK[minute]!} ${meridiem(minute)}`;

export const degrees = (c: number): string => { const r = Math.round(c); return `${r < 0 ? '−' : ''}${Math.abs(r)}°`; };

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const LENGTHS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
/** 1 → "January 1". */
export function dateOf(day: number): string {
  let d = Math.max(1, Math.min(365, Math.round(day))), m = 0;
  while (d > LENGTHS[m]!) d -= LENGTHS[m++]!;
  return `${MONTHS[m]!} ${d}`;
}

/** "King Street West" / "King St W" → { name: "King", suffix: "St W" }: Toronto's blades set the type and direction small and raised. */
export interface StreetName { name: string; suffix: string }
const TYPES: Record<string, string> = {
  street: 'St', st: 'St', avenue: 'Ave', ave: 'Ave', av: 'Ave', road: 'Rd', rd: 'Rd', boulevard: 'Blvd', blvd: 'Blvd', drive: 'Dr', dr: 'Dr',
  lane: 'Lane', ln: 'Lane', court: 'Crt', crt: 'Crt', ct: 'Crt', crescent: 'Cres', cres: 'Cres', place: 'Pl', pl: 'Pl', square: 'Sq', sq: 'Sq',
  terrace: 'Terr', terr: 'Terr', gardens: 'Gdns', gdns: 'Gdns', expressway: 'Expy', expy: 'Expy', parkway: 'Pkwy', pkwy: 'Pkwy',
};
const DIRS: Record<string, string> = { east: 'E', e: 'E', west: 'W', w: 'W', north: 'N', n: 'N', south: 'S', s: 'S' };
const cache = new Map<string, StreetName>();
export function splitStreet(full: string): StreetName {
  let r = cache.get(full);
  if (r) return r;
  const w = full.trim().split(/\s+/);
  let dir = '', type = '';
  if (w.length > 1 && DIRS[w[w.length - 1]!.toLowerCase().replace('.', '')]) dir = DIRS[w.pop()!.toLowerCase().replace('.', '')]!;
  if (w.length > 1 && TYPES[w[w.length - 1]!.toLowerCase().replace('.', '')]) type = TYPES[w.pop()!.toLowerCase().replace('.', '')]!;
  r = { name: w.join(' '), suffix: [type, dir].filter(Boolean).join(' ') };
  cache.set(full, r);
  return r;
}
export const shortStreet = (full: string): string => { const s = splitStreet(full); return s.suffix ? `${s.name} ${s.suffix}` : s.name; };
