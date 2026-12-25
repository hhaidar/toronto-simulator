/**
 * Every evening has a character of its own and so, more faintly, has every morning. It is drawn from the day: the same day always looks the same, the next one does not.
 * Nothing here tints the picture. A character only says what is in the air - haze near the ground, the ozone layer, dust in the stratosphere - and which high clouds are up;
 * the colours follow from the way of the light through it, in the sky, on the clouds and on everything that takes its light from them.
 */
import { rng, type V3 } from '../../core/geo.ts';
import { MOODS, smoothstep, solarNoon, type EnvState, type Mood } from '../../shared/env.ts';
import type { Air } from './atmosphere.ts';
import { curve, type Recipe } from './weather.ts';

/** A sheet of ice or droplets far above the weather. */
export interface High {
  /** 0 none .. 1 all over the sky. */ amount: number; /** Optical depth where it is thick, seen from below. */ tau: number;
  /** 0 fibres .. 1 cells in rows (mackerel sky). */ cells: number; /** An even film between them. */ film: number; /** How plainly the lumps show their lit sides. */ relief: number; /** How much plainer still when the light rakes along the sheet. */ rake: number;
  /** How much green the light that reaches it has lost on its long way through the ozone layer: turns orange into pink. */ rose: number;
  /** Kilometres. */ height: number;
  /** Which part of the pattern, how large and which way round: this differs from day to day. */ turn: number; size: number; x: number; z: number;
}
/** What the sky takes over from the character of the day at this hour. */
export interface Tonight { air: Air; high: High }

interface Character { /** Factor on the haze of the weather. */ haze: number; /** How much faster haze swallows blue than red (Ångström exponent). */ smoke: number; ozone: V3; dust: V3; high: High }

/** Chappuis band over the sRGB primaries for about 330 Dobson units: this is what makes the blue hour blue. */
const OZONE: V3 = [2.75e-3, 1.95e-3, 0.18e-3];
/** The high clouds of the night. */
const PLAIN: High = { amount: 1, tau: 1, cells: 0, film: 0, relief: 0, rake: 0, rose: 0, height: 9.2, turn: 0, size: 1, x: 0, z: 0 };
/** Chosen so that the days on which the seasons begin show something: violet in summer and winter, burning clouds in autumn. */
export const SEED = 2312;

const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** A week of evenings is dealt like cards: two of seven are violet and never side by side, three are ordinary ones. */
export function moodOf(day: number, draw = 0): Mood {
  const d = Math.max(0, Math.round(day) - 1), r = rng(Math.floor(d / 7) * 7919 + draw * 104729 + SEED), a = Math.floor(r() * 3), b = a + 2 + Math.floor(r() * (4 - a));
  const rest: Mood[] = ['golden', 'golden', 'hazy', 'burning', r() < 0.5 ? 'burning' : 'golden']; for (let i = 4; i > 0; i--) { const j = Math.floor(r() * (i + 1)), t = rest[i]!; rest[i] = rest[j]!; rest[j] = t; }
  const i = d % 7; return i === a || i === b ? 'violet' : rest[i - (i > a ? 1 : 0) - (i > b ? 1 : 0)]!;
}

function character(mood: Mood, seed: number): Character {
  const r = rng(seed), u = (a: number, b: number) => a + (b - a) * r();
  const place = { turn: u(-0.7, 0.7), size: u(0.85, 1.5), x: r(), z: r() };
  if (mood === 'golden') return { haze: u(0.55, 0.9), smoke: u(0, 0.5), ozone: OZONE, dust: [0.0003, 0.0003, 0.0003], high: { ...place, amount: u(0.22, 0.6), tau: u(0.45, 0.7), cells: r() < 0.35 ? 0.75 : 0, film: 0, relief: 0.5, rake: 0.6, rose: 0.15, height: u(8.5, 10.5) } };
  if (mood === 'hazy') return { haze: u(2.4, 3.7), smoke: u(1.8, 2.7), ozone: OZONE, dust: [0.0003, 0.0003, 0.0003], high: { ...place, amount: u(0.3, 0.5), tau: u(0.3, 0.5), cells: 0, film: u(0.05, 0.2), relief: 0, rake: 0, rose: 0.2, height: u(8.5, 10) } };
  // burning: a sheet of lumps halfway up, lit along its underside through a long stretch of smoky air
  if (mood === 'burning') return { haze: u(0.8, 1.7), smoke: u(0.7, 1.4), ozone: OZONE, dust: [0.0006, 0.0005, 0.0005], high: { ...place, amount: u(0.6, 0.75), tau: u(1, 1.6), cells: u(0.7, 1), film: 0, relief: u(0.8, 1), rake: u(1.2, 1.9), rose: u(0.25, 0.6), height: u(5.8, 7.4) } };
  // violet: thin high ice lit red from below against a sky that has lost its green in the ozone layer, and a veil of dust far above that goes on glowing when the clouds are out.
  // Some of these evenings are rather pink (rosy clouds before a blue sky), others rather violet (the sky itself)
  const k = u(1.1, 1.25), v = u(0.85, 1.2), p = r(), lumps = r() < 0.55; // (lumps need blue gaps between them, a veil of fibres may cover more)
  return { haze: u(0.5, 0.7), smoke: 0.3, ozone: [2.75e-3 * k, mix(2.7e-3, 2.35e-3, p) * k, 0.2e-3 * k], dust: [0.0024 * v, 0.0018 * v, 0.0021 * v], high: { ...place, amount: lumps ? u(0.53, 0.65) : u(0.56, 0.72), tau: u(0.32, 0.44), cells: lumps ? u(0.8, 1) : u(0, 0.2), film: lumps ? u(0, 0.07) : u(0, 0.18), relief: 0.6, rake: 0.5, rose: mix(0.45, 1, p), height: u(9.6, 11) } };
}

const days = new Map<number, High>();
/** The high clouds between morning and evening: on some days nothing worth mentioning, mostly fibres of ice, now and then rows of small lumps halfway up or a thin veil. */
function byDay(day: number): High {
  let h = days.get(day); if (h) return h; if (days.size > 40) days.clear();
  const r = rng(day * 52361 + SEED), u = (a: number, b: number) => a + (b - a) * r(), k = r(), place = { turn: u(-0.7, 0.7), size: u(0.8, 1.5), x: r(), z: r() };
  if (k < 0.22) h = { ...PLAIN, ...place, amount: 0.45 };
  else if (k < 0.62) h = { ...PLAIN, ...place, amount: u(1, 1.55), tau: u(0.9, 1.25), height: u(8.5, 10.5) };
  else if (k < 0.84) h = { ...PLAIN, ...place, amount: u(1.1, 1.5), tau: u(1.3, 1.9), cells: u(0.75, 1), relief: 0.8, height: u(4.6, 6.2) };
  else h = { ...PLAIN, ...place, amount: u(0.8, 1.2), film: u(0.12, 0.3), height: u(8.5, 10) };
  days.set(day, h); return h;
}

const known = new Map<string, Character>();
function characterOf(day: number, morning: boolean, draw: number, mood?: Mood): Character {
  const m = mood ?? moodOf(morning ? day + 181 : day, draw), key = `${m}${day}${morning}${draw}`; let c = known.get(key);
  if (!c) { if (known.size > 40) known.clear(); known.set(key, (c = character(m, day * 31337 + (morning ? 7 : 0) + draw * 6151 + MOODS.indexOf(m) * 101 + SEED))); } return c;
}

/** The air and the high clouds of this moment. The character of the evening comes in while the sun sinks from 20 to 7 degrees and leaves with the last twilight, so noon and midnight belong to nobody. */
export function tonight(e: EnvState, w: Recipe): Tonight {
  const el = Math.asin(Math.min(1, Math.max(-1, e.sunDir[1]))) * 57.29578, noon = solarNoon(e.day), morning = e.hour < noon && e.hour > noon - 12;
  const c = characterOf(e.day, morning, e.draw ?? 0, e.mood), share = Math.min(1, Math.max(0, (20 - el) / 13)) * smoothstep(-14, -8.5, el), k = smoothstep(0, 1, share) * (1 - w.deck) * (morning ? 0.6 : 1);
  const haze = mix(1, c.haze, k), smoke = c.smoke * k, tint: V3 = [Math.pow(549 / 612, smoke), 1, Math.pow(549 / 465, smoke)];
  // one sheet dissolves before the other forms: patterns cannot be blended, amounts can
  const own = share > 0.5, h = own ? c.high : el > 0 ? byDay(e.day) : PLAIN, there = own ? smoothstep(0.5, 1, share) : 1 - smoothstep(0, 0.5, share);
  const amount = own ? h.amount * curve(e.cloud, [[0, 0.86], [0.08, 0.9], [0.25, 1], [0.6, 0.9], [1, 0.4]]) * (1 - w.deck) * (morning ? 0.85 : 1) : w.cirrus * h.amount;
  return { air: { mie: w.mie * haze, tint, ozone: [0, 1, 2].map((i) => mix(OZONE[i]!, c.ozone[i]!, k)) as V3, dust: c.dust.map((x) => x * k) as V3 }, high: { ...h, tau: own ? h.tau : w.cirrusTau * h.tau, amount: amount * there, film: h.film * there } };
}
