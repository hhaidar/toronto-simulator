/** Runs the clock, the seasons and the weather, moving every quantity smoothly towards its target. */
import { moodOf } from '../render/sky/evening.ts';
import { today } from '../shared/calendar.ts';
import { deriveEnv, Season, WEATHER_KINDS, type EnvState, type Mood, type SeasonId, type WeatherKind } from '../shared/env.ts';

interface Target { cloud: number; storm: number; rain: number; snow: number; fog: number; wind: number; dT: number }
const T: Record<WeatherKind, Target> = {
  clear: { cloud: 0.08, storm: 0, rain: 0, snow: 0, fog: 0, wind: 2.2, dT: 2 },
  fair: { cloud: 0.25, storm: 0, rain: 0, snow: 0, fog: 0.02, wind: 3.4, dT: 0 },
  overcast: { cloud: 0.88, storm: 0.16, rain: 0, snow: 0, fog: 0.07, wind: 4.2, dT: -2 },
  drizzle: { cloud: 0.94, storm: 0.28, rain: 0.26, snow: 0, fog: 0.17, wind: 3.6, dT: -3 },
  rain: { cloud: 0.98, storm: 0.5, rain: 0.66, snow: 0, fog: 0.15, wind: 6, dT: -4 },
  storm: { cloud: 1, storm: 1, rain: 1, snow: 0, fog: 0.18, wind: 11.5, dT: -4 },
  fog: { cloud: 0.7, storm: 0.08, rain: 0, snow: 0, fog: 0.72, wind: 0.8, dT: -2 },
  flurries: { cloud: 0.62, storm: 0.1, rain: 0, snow: 0.2, fog: 0.05, wind: 3.4, dT: 0 },
  snow: { cloud: 0.95, storm: 0.24, rain: 0, snow: 0.6, fog: 0.18, wind: 4.2, dT: -2 },
  blizzard: { cloud: 1, storm: 0.6, rain: 0, snow: 1, fog: 0.4, wind: 13.5, dT: -6 },
};
/** Mid-season day of year, typical noon temperature, and what the automatic weather tends to pick. */
const S: Record<SeasonId, { day: number; temp: number; odds: Partial<Record<WeatherKind, number>> }> = {
  [Season.Spring]: { day: 126, temp: 14, odds: { clear: 2.6, fair: 4.6, overcast: 2, drizzle: 1.5, rain: 1.2, storm: 0.35, fog: 0.5 } },
  [Season.Summer]: { day: 190, temp: 25, odds: { clear: 4.4, fair: 5.4, overcast: 1.4, rain: 0.95, storm: 0.6 } },
  [Season.Autumn]: { day: 291, temp: 12, odds: { clear: 2.8, fair: 4.6, overcast: 2.2, drizzle: 1.5, rain: 1.1, fog: 0.9 } },
  [Season.Winter]: { day: 20, temp: -4, odds: { clear: 2, fair: 2.4, overcast: 2, flurries: 2.6, snow: 2.6, blizzard: 0.8 } },
};
export const isSnowy = (k: WeatherKind) => k === 'flurries' || k === 'snow' || k === 'blizzard';
const isRainy = (k: WeatherKind) => k === 'drizzle' || k === 'rain' || k === 'storm';

/** People who ask their system for less motion get lightning as one soft glow and steady beacons. */
export const CALM = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

export class Director {
  readonly env: EnvState;
  weather: WeatherKind = 'fair';
  auto = true;
  /** Simulated seconds per real second. Faster than this and long shadows visibly crawl across the street. */ clockRate = 20;
  /** Set when lightning strikes; read and cleared by whoever cares (audio listens to env.flash instead). */ strikes = 0;
  private left = 150; private cur: Target = { ...T.fair }; private flashT = -1; private nextFlash = 6; private flashPower = 1; private windPhase = Math.random() * 100;

  constructor() {
    this.env = deriveEnv({ hour: 17.4, day: S[Season.Summer].day, date: today(), season: Season.Summer, time: 0, cloud: T.fair.cloud, storm: 0, rain: 0, snow: 0, wet: 0, puddle: 0, snowCover: 0, fog: T.fair.fog, wind: 3.4, windDir: -0.6, flash: 0, temperature: 23, sunDir: [0, 1, 0], moonDir: [0, -1, 0], moonPhase: 0.4, night: 0 });
  }

  setSeason(s: SeasonId): void {
    const e = this.env; if (s === e.season) return;
    e.season = s; e.day = S[s].day;
    if (s === Season.Winter) { e.snowCover = Math.max(e.snowCover, 0.55); if (isRainy(this.weather)) this.pick('snow'); }
    else { e.snowCover = 0; if (isSnowy(this.weather)) { this.pick('fair'); this.jump(); } } // (no flakes in the heat while the sky clears)
    this.settleTemperature(1);
  }
  /** `now` jumps straight to the new conditions instead of drifting there. */
  setWeather(k: WeatherKind | 'auto', now = false): void {
    if (k === 'auto') { this.auto = true; this.left = 40; return; }
    this.auto = false;
    if (isSnowy(k) && this.env.season !== Season.Winter) this.setSeason(Season.Winter);
    if (isRainy(k) && this.env.season === Season.Winter) this.setSeason(Season.Spring);
    this.pick(k); if (now) this.jump();
  }
  /** Nobody stands about in the rain: where it is wet or will be in a moment, it is a fair day from now on, and none of the next minutes brings another shower. False: it was dry anyway. */
  clearUp(): boolean {
    this.left = Math.max(this.left, 260); const e = this.env; if (!isRainy(this.weather) && this.weather !== 'blizzard' && e.rain < 0.1 && e.storm < 0.45) return false;
    const auto = this.auto; this.setWeather('fair', true); this.auto = auto; return true;
  }
  private pick(k: WeatherKind): void { this.weather = k; }
  /** Settle everything immediately, including water and snow on the ground. */
  jump(): void {
    const t = T[this.weather], e = this.env; this.cur = { ...t }; Object.assign(e, { cloud: t.cloud, storm: t.storm, rain: t.rain, snow: t.snow, fog: t.fog, wind: t.wind });
    e.wet = isRainy(this.weather) ? 1 : 0; e.puddle = t.rain > 0.5 ? 0.85 : t.rain > 0 ? 0.4 : 0;
    e.snowCover = e.season === Season.Winter ? (this.weather === 'blizzard' ? 1 : this.weather === 'snow' ? 0.85 : 0.5) : 0; this.settleTemperature(1); deriveEnv(e);
  }
  /** The temperature that belongs to this hour and weather, at once. For the start, so that the city does not warm up before your eyes. */
  settle(): void { this.settleTemperature(1); }
  private settleTemperature(k: number): void {
    const e = this.env, base = S[e.season].temp + this.cur.dT + 4.5 * Math.cos(((e.hour - 15) / 24) * Math.PI * 2) - 1.5; e.temperature += (base - e.temperature) * k;
  }
  /** All that the sky has come to, for a city that goes on under it (app/onward.ts). */
  get sky(): object { const { env, weather, auto, clockRate, left, cur, windPhase } = this; return structuredClone({ env, weather, auto, clockRate, left, cur, windPhase }); }
  set sky(s: object) { const { env, ...more } = structuredClone(s) as { env: EnvState }; Object.assign(this.env, env); Object.assign(this, more); deriveEnv(this.env); }
  /** The sun is there at once, also while time stands still. */
  setHour(h: number): void { this.env.hour = ((h % 24) + 24) % 24; deriveEnv(this.env); }
  /** What evenings look like: one character for all of them, or whatever the day brings. Asked for chance once more, the days are dealt anew until this evening is another one. */
  setMood(m: Mood | 'auto'): void {
    const e = this.env; if (m !== 'auto') { e.mood = m; return; }
    const was = e.mood ?? moodOf(e.day, e.draw); if (!e.mood) do e.draw = (e.draw ?? 0) + 1; while (moodOf(e.day, e.draw) === was); e.mood = undefined;
  }
  /** Some day around the middle of the season, so that not every visit meets the same evening; in summer every third visit falls into the days of the Exhibition (FAIR_DAYS in world/fair.ts). */
  anyDay(): void { const e = this.env; e.day = e.season === Season.Summer && Math.random() < 1 / 3 ? 233 + Math.floor(Math.random() * 18) : S[e.season].day + Math.floor(Math.random() * 21) - 10; deriveEnv(e); }

  /** Whoever goes to the fair finds it there and open: a day in late August, between ten in the morning and half past ten at night. */
  fairDay(): void { const e = this.env; if (e.season !== Season.Summer) this.setSeason(Season.Summer); if (e.day < 233 || e.day > 250) { e.day = 241; deriveEnv(e); } if (e.hour < 10 || e.hour > 22.5) this.setHour(19); }

  update(dt: number): void {
    const e = this.env; e.time += dt; const before = e.hour; e.hour = (e.hour + (dt * this.clockRate) / 3600) % 24; if (e.hour < before - 12) { e.day = (e.day % 365) + 1; e.date = (e.date ?? today()) + 1; }
    if (this.auto && (this.left -= dt) < 0) {
      // a shower is over sooner than a fair spell, and it seldom turns into the next one
      const wet = isRainy(this.weather), o: Partial<Record<WeatherKind, number>> = { ...S[e.season].odds }; if (wet) for (const k of WEATHER_KINDS) if (isRainy(k)) o[k] = (o[k] ?? 0) * 0.25; let sum = 0; for (const k of WEATHER_KINDS) if (k !== this.weather) sum += o[k] ?? 0;
      let r = Math.random() * sum; for (const k of WEATHER_KINDS) { if (k === this.weather) continue; r -= o[k] ?? 0; if (r <= 0 && o[k]) { this.pick(k); break; } }
      this.left = (170 + Math.random() * 200) * (isRainy(this.weather) ? 0.8 : 1);
    }
    const t = T[this.weather], c = this.cur, go = (k: keyof Target, tau: number) => (c[k] += (t[k] - c[k]) * (1 - Math.exp(-dt / tau)));
    go('cloud', 9); go('storm', 9); go('fog', 10); go('wind', 6); go('dT', 20);
    // clouds arrive before the rain and stay a little after it
    const ready = Math.max(0, Math.min(1, (c.cloud - 0.45) / 0.3)); c.rain += ((t.rain ? t.rain * ready : 0) - c.rain) * (1 - Math.exp(-dt / 5)); c.snow += ((t.snow ? t.snow * Math.max(ready, this.weather === 'flurries' ? 0.8 : 0) : 0) - c.snow) * (1 - Math.exp(-dt / 5));
    e.cloud = c.cloud; e.storm = c.storm; e.fog = c.fog; e.rain = c.rain < 0.004 ? 0 : c.rain; e.snow = c.snow < 0.004 ? 0 : c.snow;
    this.windPhase += dt; const g = this.windPhase; e.wind = c.wind * (1 + 0.28 * Math.sin(g * 0.37) * Math.sin(g * 0.23 + 1) + 0.16 * Math.sin(g * 1.13)); e.windDir = -0.6 + 0.35 * Math.sin(g * 0.021) + 0.1 * Math.sin(g * 0.17);
    // ground: wets in half a minute, dries over a few; puddles lag behind
    const warm = Math.max(0.3, Math.min(1.6, (e.temperature + 6) / 18)); e.wet += (Math.min(1, e.rain * 2.4) - e.wet) * (1 - Math.exp(-dt / (e.rain > 0.02 ? 14 : 75 / warm)));
    const pud = Math.min(1, e.rain * 1.25); e.puddle += (pud - e.puddle) * (1 - Math.exp(-dt / (pud > e.puddle ? 40 : 110 / warm)));
    if (e.season === Season.Winter) { const goal = e.snow > 0.02 ? Math.min(1, 0.45 + e.snow) : 0.38; e.snowCover += (goal - e.snowCover) * (1 - Math.exp(-dt / (goal > e.snowCover ? 55 : 400))); } else e.snowCover = Math.max(0, e.snowCover - dt / 25);
    this.settleTemperature(1 - Math.exp(-dt / 12));
    // lightning: a few quick strokes, each decaying in well under a tenth of a second
    if (c.storm > 0.75 && c.rain > 0.5) { if ((this.nextFlash -= dt) < 0) { this.flashT = 0; this.flashPower = 0.45 + Math.random() * 0.55; this.nextFlash = 5 + Math.random() * 14; this.strikes++; } }
    if (this.flashT >= 0) { this.flashT += dt; const s = this.flashT, p = (t0: number, a: number) => (s > t0 ? a * Math.exp(-(s - t0) / 0.07) : 0); e.flash = CALM ? 0.35 * this.flashPower * Math.sin(Math.min(1, s / 1.1) * Math.PI) ** 2 : Math.min(1, (p(0, 0.7) + p(0.14, 1) + p(0.42, 0.45)) * this.flashPower); /* never more than three strokes in a second */ if (s > 1.1) { this.flashT = -1; e.flash = 0; } }
    deriveEnv(e);
  }
}
