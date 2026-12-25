/**
 * What day it is in the city. One whole number, the days since 1 January 1970, is both the date and the weekday: `EnvState.date`. Which day the sun and the seasons follow
 * (`EnvState.day`) is another matter: summer evenings can be had in December, but a Tuesday is a Tuesday.
 */
export const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'] as const;
/** 0 Sunday … 6 Saturday. */
export const weekdayOf = (date: number): number => (((date + 4) % 7) + 7) % 7;
/** The date in Toronto, wherever the visitor sits. */
export function today(now = Date.now()): number {
  try { const [y, m, d] = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Toronto', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now).split('-').map(Number); const t = Date.UTC(y!, m! - 1, d!) / 864e5; if (Number.isFinite(t)) return t; } catch { /* a browser without that time zone */ }
  return Math.floor((now - 5 * 36e5) / 864e5);
}
/** The last such weekday, today included. */
export const lastOne = (weekday: number, date = today()): number => date - ((((weekdayOf(date) - weekday) % 7) + 7) % 7);
