/**
 * What air, corners, walls and louder neighbours do to a sound. Plain arithmetic without Web Audio, so that tools can work with
 * it too: tools/audio/check.ts holds it against published figures.
 */
import { smoothstep } from '../shared/env.ts';

export const toGain = (dB: number): number => 10 ** (dB / 20);
export const toDb = (gain: number): number => 20 * Math.log10(gain + 1e-9);
/** Loudness of a point source that has full level up close. */
export const falloff = (d: number, ref: number): number => ref / Math.hypot(ref, d);
/** Speed of sound, m/s. */
export const SOUND = 343;

// ---- air
/** ISO 9613-1: what still air takes from a pure tone, dB per metre. Humidity in per cent. */
export function airLoss(hz: number, celsius: number, humidity: number): number {
  const T = celsius + 273.15, t = T / 293.15, h = humidity * 10 ** (4.6151 - 6.8346 * (273.16 / T) ** 1.261), f2 = hz * hz;
  const oxygen = 24 + (4.04e4 * h * (0.02 + h)) / (0.391 + h), nitrogen = t ** -0.5 * (9 + 280 * h * Math.exp(-4.17 * (t ** (-1 / 3) - 1)));
  return 8.686 * f2 * (1.84e-11 * Math.sqrt(t) + t ** -2.5 * ((0.01275 * Math.exp(-2239.1 / T)) / (oxygen + f2 / oxygen) + (0.1068 * Math.exp(-3352 / T)) / (nitrogen + f2 / nitrogen)));
}
/** The treble that is left after a distance, as the corner of a low-pass (3 dB down there, which a filter of second order then follows closely). */
export class Air {
  private c = NaN; private h = NaN; private readonly log = new Float64Array(13); // corners at 8, 16, 32 … 32768 m
  constructor(celsius = 20, humidity = 60) { this.set(celsius, humidity); }
  set(celsius: number, humidity: number): void {
    if (Math.abs(celsius - this.c) < 1.5 && Math.abs(humidity - this.h) < 6) return; this.c = celsius; this.h = humidity;
    for (let i = 0; i < 13; i++) { let lo = 50, hi = 60000; for (let k = 0; k < 24; k++) { const m = Math.sqrt(lo * hi); if (airLoss(m, celsius, humidity) * 8 * 2 ** i > 3) hi = m; else lo = m; } this.log[i] = Math.log2(lo); }
  }
  tone(d: number): number { const p = Math.max(0, Math.min(11.999, Math.log2(Math.max(8, d) / 8))), i = Math.floor(p); return 2 ** (this.log[i]! + (this.log[i + 1]! - this.log[i]!) * (p - i)); }
}

// ---- corners
/**
 * Behind a corner: `extra` is how many metres further the sound has to go than the straight line. A single edge in the open would
 * take up to 24 dB (Maekawa); in a street the facades across send half of it back, so it ends at 13.
 */
export const cornerGain = (extra: number): number => (extra <= 0 ? 1 : toGain(-Math.min(13, 5.6 * Math.log10(1 + 12 * extra))));
/** And the bend takes the treble first. */
export const cornerTone = (extra: number): number => (extra <= 0 ? 20000 : Math.max(650, 14000 / (1 + 6 * extra) ** 0.62));

// ---- rooms
export type Room = 'street' | 'gorge' | 'vault';
/** Seconds until 60 dB are gone, for lows, mids and highs; how long the echo takes to swell; seconds worked out. */
export const ROOMS: Record<Room, { low: number; mid: number; high: number; swell: number; length: number }> = {
  street: { low: 1.05, mid: 0.85, high: 0.5, swell: 0.016, length: 0.95 },
  gorge: { low: 2.5, mid: 2.1, high: 0.95, swell: 0.034, length: 2.3 },
  vault: { low: 2.3, mid: 1.6, high: 0.75, swell: 0.004, length: 1.9 },
};
/** The echo of a place for one ear, as an impulse response with the energy of a single click: few reflections at first, then more and more, the treble dying first. */
export function impulse(room: Room, rate: number, rnd: () => number): Float32Array<ArrayBuffer> {
  const q = ROOMS[room], n = Math.round(q.length * rate), y = new Float32Array(n), k1 = 1 - Math.exp((-2 * Math.PI * 350) / rate), k2 = 1 - Math.exp((-2 * Math.PI * 2600) / rate), fall = (t60: number) => 10 ** (-3 / (t60 * rate)), dl = fall(q.low), dm = fall(q.mid), dh = fall(q.high); let low = 0, mid = 0, gl = 1.1, gm = 1, gh = 0.75, sum = 0;
  for (let i = 0; i < n; i++) { const t = i / rate, dense = Math.min(1, 0.025 + (t / 0.1) ** 2), x = rnd() < dense ? ((rnd() - 0.5) * 2) / Math.sqrt(dense) : 0; low += (x - low) * k1; mid += (x - mid) * k2; gl *= dl; gm *= dm; gh *= dh; const v = (gl * low + gm * (mid - low) + gh * (x - mid)) * (1 - Math.exp(-t / q.swell)) * Math.min(1, (n - i) / (0.12 * rate)); y[i] = v; sum += v * v; }
  const k = 1 / Math.sqrt(sum); for (let i = 0; i < n; i++) y[i] = y[i]! * k; return y;
}
/** What a wall throws back: seconds it takes, and its share. Quieter than up close, louder than nature has it: nobody can turn the city off to listen for it. */
export const wallDelay = (d: number): number => (2 * d) / SOUND;
export const wallGain = (d: number): number => (d > 70 ? 0 : 0.42 * (3 / (3 + 2 * Math.max(0, d - 1.5))) ** 0.75 * smoothstep(0.6, 2, d) * (1 - smoothstep(45, 70, d)));

// ---- room for what matters
/** The bed steps back when something close is much louder: from 6 dB above it on, a third of the difference, at most 5 dB. */
export const dip = (front: number, bed: number): number => toGain(-Math.max(0, Math.min(5, (toDb(front) - toDb(bed) - 6) * 0.34)));
/** Near things are a point, far things spread: share of the full angle that is left. */
export const narrow = (d: number): number => 1 - 0.4 * smoothstep(25, 260, d);
