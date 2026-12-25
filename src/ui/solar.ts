/** Sun times for the current day, taken from the same `sunDirection` that lights the world so the panel can never disagree with the sky. */
import { solarNoon, sunDirection } from '../shared/env.ts';

/** Apparent sunrise: upper limb on the horizon, refraction included (-0.833 degrees). */
const HORIZON = Math.sin((-0.833 * Math.PI) / 180);

export interface SunTimes { rise: number; noon: number; set: number }

/** Elevation in degrees. */
export const sunElevation = (day: number, hour: number): number => (Math.asin(Math.max(-1, Math.min(1, sunDirection(day, hour)[1]))) * 180) / Math.PI;

function cross(day: number, lo: number, hi: number): number {
  const up = sunDirection(day, hi)[1] > sunDirection(day, lo)[1];
  for (let i = 0; i < 24; i++) {
    const m = (lo + hi) / 2;
    if (sunDirection(day, m)[1] > HORIZON === up) hi = m; else lo = m;
  }
  return (lo + hi) / 2;
}

export function sunTimes(day: number): SunTimes {
  const noon = solarNoon(day);
  return { rise: cross(day, noon - 12, noon), noon, set: cross(day, noon, noon + 12) };
}
