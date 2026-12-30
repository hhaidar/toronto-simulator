/**
 * What is heard in the trailer besides its music: a parkway, engines, rain, horns, a chair. All of it is the city's own, its recordings (public/audio, see CREDITS there) and its engines (src/audio/engine.ts). Mostly it lies so far
 * under the music that one only misses it when it is gone; it comes forward where the music leaves room, or where a joke needs it. `loud` is always the loudness of the loudest 0.4 seconds, LUFS: the music goes from −20 to −12.
 *
 *   bun tools/trailer/sounds.ts <folder> [track.wav]      sounds.wav alone and, with the music, mix.wav, and what the meters say, bar by bar
 */
import { join } from 'node:path';
import { Clatter } from '../../src/audio/clatter.ts';
import { type SoundName, type TakeInfo, TAKES } from '../../src/audio/takes.ts';
import { rng } from '../../src/core/geo.ts';
import { VOICES } from '../../src/drive/voices.ts';
import { VT } from '../../src/sim/types.ts';
import { decode, highpass, lowpass, type Mono, type Take } from '../audio/dsp.ts';
import { loudness, truePeak } from '../audio/measure.ts';
import { build, run } from '../audio/motors.ts';
import type { Pair } from '../audio/music.ts';
import { Context, install } from '../audio/webaudio.ts';
import { at, BARS, BEAT, CRASH, FPS, LENGTH, place, RATE, seconds } from './beats.ts';
import { mix, swell } from './moves.ts';
import { HOME } from './shots.ts';
import { limit, wav } from './music.ts';
import { boom, dB, plate, wind } from './synth.ts';

const N = (LENGTH / FPS) * RATE, when = (bar: number, beat = 1): number => seconds(at(bar, beat)), /** Metres a second. */ AIR = 343;
const empty = (s: number): Pair => [new Float32Array(Math.round(s * RATE)), new Float32Array(Math.round(s * RATE))], map = (x: Pair, f: (v: number, t: number) => number): Pair => x.map((c) => c.map((v, i) => f(v, i / RATE))) as Pair;
const both = (x: Mono, pan = 0): Pair => { const a = ((pan + 1) * Math.PI) / 4; return [x.map((v) => v * Math.cos(a) * Math.SQRT2), x.map((v) => v * Math.sin(a) * Math.SQRT2)]; };
/** Comes within `a` seconds and goes within the last `b`. */ const fade = (x: Pair, a: number, b: number): Pair => { const s = x[0].length / RATE; return map(x, (v, t) => v * Math.min(1, t / Math.max(1e-4, a)) * Math.min(1, Math.max(0, s - t) / Math.max(1e-4, b))); };
/** Plays a recording as fast as `speed` says at every moment, and so higher or lower. */
function glide(x: Mono, s: number, speed: (t: number) => number, from = 0): Mono {
  const y = new Float32Array(Math.round(s * RATE)); let p = from * RATE + 1; for (let i = 0; i < y.length; i++) { const j = Math.floor(p), t = p - j, a = x[j - 1] ?? 0, b = x[j] ?? 0, c = x[j + 1] ?? 0, d = x[j + 2] ?? 0; y[i] = b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a))); p += speed(i / RATE); } return y;
}

const known = new Map<SoundName, Promise<Take>>(), about = (n: SoundName): TakeInfo => TAKES[n], file = (n: SoundName): Promise<Take> => { let t = known.get(n); if (!t) known.set(n, (t = decode(join(import.meta.dir, '../../public/audio', about(n).file), about(n).channels as 1 | 2))); return t; };
interface How { speed?: number; pan?: number; /** Hz above which it is dull. */ dark?: number; /** Hz below which it is thin. */ thin?: number }
/** One take of a sound that is over at once. */
async function one(n: SoundName, k: number, { speed = 1, pan = 0, dark, thin }: How = {}): Promise<Pair> { const [from, long] = about(n).cuts![k]!, [x] = await file(n); let y = glide(x!, long / speed, () => speed, from); if (dark) y = lowpass(y, dark); if (thin) y = highpass(y, thin); return fade(both(y, pan), 0.001, 0.02); }
/** So many seconds of a sound without an end. What was recorded with one ear is taken twice, from two places, so that it is around the listener. */
async function bed(n: SoundName, s: number, { speed = 1, dark, thin, from = 0, fast }: How & { from?: number; fast?: (t: number) => number } = {}): Promise<Pair> {
  const t = await file(n), end = about(n).loop!, k = fast ?? ((): number => speed), piece = (x: Mono, a: number): Mono => { const two = new Float32Array(x.length * 2 - Math.round(0.2 * RATE)); const l = Math.round(end * RATE), o = Math.round(0.1 * RATE); for (let i = 0; i < two.length; i++) two[i] = x[o + (i % l)] ?? 0; let y = glide(two, s, k, a % end); if (dark) y = lowpass(y, dark); if (thin) y = highpass(y, thin); return y; };
  if (t.length === 2) return [piece(t[0]!, from), piece(t[1]!, from)]; const a = piece(t[0]!, from), b = piece(t[0]!, from + end * 0.43); return [a.map((v, i) => 0.92 * v + 0.39 * b[i]!), b.map((v, i) => 0.92 * v + 0.39 * a[i]!)];
}
/** The ten cylinders of the Purrari. */
const ten = (s: number, dials: Parameters<typeof run>[3], cold = false): Pair => run(build(VOICES[VT.Supercar]!, RATE, { cold, swap: 0.09 }), RATE, s + 0.01, dials) as Pair;
/** Whatever sounds like `x` where it is, heard by somebody it drives past: every moment arrives as late as it is far away, which by itself makes it higher while it comes and lower when it goes. `way`: metres to the point next to the listener, below 0 before it. */
function past(x: Pair, way: (t: number) => number, side: number, height = 1): Pair {
  const n = x[0].length, y: Pair = [new Float32Array(n), new Float32Array(n)], late = Math.hypot(way(0), side) / AIR, dull = [0, 0]; for (let i = 0; i < n; i++) {
    const t = i / RATE, u = way(t), d = Math.hypot(u, side, height), p = i - (d / AIR - late) * RATE, j = Math.floor(p), f = p - j, g = (side + 2) / (d + 2) * (u > 0 ? 1 : 0.72 + 0.28 * Math.exp(u / 6)), k = 1 - Math.exp((-2 * Math.PI * Math.min(17000, 260000 / d)) / RATE), pan = (0.75 * u) / d, a = ((pan + 1) * Math.PI) / 4;
    for (const h of [0, 1] as const) { const c = x[h], v = ((c[j] ?? 0) * (1 - f) + (c[j + 1] ?? 0) * f) * g; dull[h] = dull[h]! + (v - dull[h]!) * k; y[h][i] = dull[h]! * (h ? Math.sin(a) : Math.cos(a)) * Math.SQRT2; }
  } return y;
}
/** Some of it comes back from walls and streets. */
const inside = (x: Pair, wet: number, long: number, dull = 4200): Pair => { const s = x[0].length + Math.round(long * 1.2 * RATE), y = [0, 1].map((h) => { const c = new Float32Array(s); c.set(x[h]!); return c; }) as Pair, r = plate(y, { seconds: long, dull, before: 0.012 }); return y.map((c, h) => c.map((v, i) => v + r[h]![i]! * wet)) as Pair; };
/** Seconds after it has hit the pavement in which the chair comes down again, and how hard, until it slides to where it stays (`impact`). */ const BOUNCES = [[0.67, 0.62], [0.97, 0.45], [1.22, 0.22], [1.5, 0.14]] as const;
/** What the city itself plays when the chair arrives (src/audio/town.ts): thin metal that rings, and what rattles after it. */
function chair(): Pair {
  install(); const c = new Context(2, 0, RATE), r = rng(19), d = new Clatter({ ctx: c, rnd: r, now: 0, bus: { steps: c.destination } } as never); d.hit('clank', 1, 0.004); d.hit('rattle', 1, 0.03); d.hit('hollow', 0.8, 0.01); d.hit('bits', 0.9, 0.28); for (const [at, loud] of BOUNCES) { d.hit('clank', 0.8 * loud, at); d.hit('rattle', loud, at + 0.012); } return c.render(2.4, [], 60, () => {})[0]!.map((x) => x.slice(0, Math.round(2.4 * RATE))) as Pair;
}

/** Everything in its place. */
export async function sounds(): Promise<Pair> {
  const out = empty(N / RATE), r = rng(77);
  /** Lays a sound so that it begins at a moment of the film. */
  const lay = (x: Pair, t: number, loud: number): void => { const long = Math.max(x[0].length, Math.round(0.45 * RATE)), q = x.map((c) => { const y = new Float32Array(long); y.set(c); return y; }) as Pair, g = dB(loud - loudness(q, RATE).momentary), o = Math.round(t * RATE); for (const h of [0, 1] as const) for (let i = Math.max(0, -o); i < x[h].length && o + i < N; i++) out[h][o + i] = out[h][o + i]! + x[h][i]! * g; };
  /** The same for something that goes on, from one moment to another; it begins a little before the cut and ends a little after it. */
  const under = async (n: SoundName, a: number, b: number, loud: number, how: Parameters<typeof bed>[2] & { in?: number; out?: number } = {}): Promise<void> => { const { in: i = 0.35, out: o = 0.35 } = how, from = Math.max(0, a - i / 2); lay(fade(await bed(n, b + o / 2 - from, how), i, o), from, loud); };

  /** The ten cylinders with a change of gear at `up`: how fast they turn before and after it. */
  const pull = (s: number, up: number, before: (t: number) => number, after: (t: number) => number, more: (t: number) => { load?: number; speed?: number } = () => ({})): Pair => ten(s, (t) => ({ rpm: t < up ? before(t) : after(t - up), load: t > up && t < up + 0.09 ? -0.3 : 0.95, shift: t > up && t < up + 0.09 ? 1 : 0, speed: 29, ...(t > up && t < up + 0.09 ? {} : more(t)) }));

  /** A key or a relay. */
  const click = (down: boolean): Pair => { const q = rng(down ? 5 : 6), x = Float32Array.from({ length: Math.round(0.03 * RATE) }, (_, i) => { const t = i / RATE; return (2 * q() - 1) * Math.exp(-t / 0.0016) + 0.5 * Math.sin(2 * Math.PI * (down ? 2300 : 2900) * t) * Math.exp(-t / 0.003); }); return both(x, -0.35); };

  // ---- quiet: the parkway from far above, on an evening in October
  await under('wash', 0, when(3), -33, { in: 0.1, out: 0.5, from: 3 }); await under('wind', 0, when(4), -36, { in: 0.1, from: 2 }); await under('wash', when(3), when(4), -30, { in: 0.5, out: 0.2, from: 11 });
  // ---- it waits in the dark: idling, then once down with the foot, into the breath that the music holds
  await under('crickets', when(4), when(5), -35, { in: 0.1, out: 0.05 }); { const s = when(5) - when(4), hit = when(4, 4) - when(4), rev = (t: number): number => (t < hit ? 0 : t < hit + 0.34 ? swell(0, 0.3, t - hit) : 1 - swell(hit + 0.36, hit + 0.62, t) * 0.75); lay(fade(ten(s, (t) => ({ rpm: 960 + 5900 * rev(t), load: t < hit ? 0 : t < hit + 0.34 ? 1 : -0.6, speed: 0, gain: 0.35 + 0.65 * swell(0, hit, t) })), 0.7, 0.03), when(4), -15.5); }
  // ---- off it goes, and up goes the camera, until there is only wind
  { const s = 3.2, x = pull(s, 0.95, (t) => 6300 + 1500 * t, (t) => 5900 + 1000 * t, (t) => ({ speed: 22 + 10 * Math.min(t, 1.6) })), way = (t: number): number => Math.hypot(5 + 22 * t + 5 * Math.min(t, 1.6) ** 2 + 16 * Math.max(0, t - 1.6), 62 * swell(0.12, 1.95, t)); lay(fade(past(x, way, 2.2), 0.03, 0.6), when(5), -13.5); lay(fade(past(await bed('tyre', s, { speed: 1.2 }), way, 2.2), 0.05, 0.6), when(5), -25); await under('windHigh', when(5) + 0.9, when(6), -29, { in: 1.4, out: 0.12, from: 6 }); }
  // ---- before its face: what comes back from the steel arches is heard only below them
  { const x = fade(ten(3.35, (t) => ({ rpm: 5300 + 420 * t + 40 * Math.sin(t * 5), load: 0.6, speed: 27 })), 0.1, 0.2), wet = inside(x, 1, 1.0, 5200).map((c, h) => c.map((v, i) => (v - (x[h]![i] ?? 0)) * 0.62 * (1 - swell(0.35, 1.5, i / RATE)))) as Pair; lay(wet.map((c, h) => c.map((v, i) => v + (x[h]![i] ?? 0))) as Pair, when(6) - 0.06, -22.5); }
  await under('tyre', when(6), when(7), -29, { speed: 1.2, in: 0.1, out: 0.1 });
  // ---- past the camera, with a gear change behind it; and red lamps where the music has no ground
  { const s = 3.2, by = 1.3, way = (t: number): number => 32 * (t - by); lay(fade(past(pull(s, 1.72, (t) => 6350 + 1000 * t, (t) => 6050 + 800 * t), way, 6), 0.05, 0.35), when(7), -13.5); lay(fade(past(await bed('tyre', s, { speed: 1.3 }), way, 6), 0.05, 0.3), when(7), -24); }
  { const on = BEAT / FPS, x = ten(1.62, (t) => ({ rpm: t < on ? 6500 + 1000 * t : t < on + 0.42 ? 7300 - 3900 * (t - on) : 6900 - 4200 * (t - on - 0.42), load: t < on - 0.02 ? 0.9 : t > on + 0.42 && t < on + 0.5 ? 0.6 : -0.75, shift: t > on + 0.36 && t < on + 0.45 ? 1 : 0, speed: 27 - 7 * swell(on, 1.6, t) })); lay(fade(x, 0.04, 0.06), when(8), -19); await under('tyre', when(8), when(8, 3), -28, { speed: 1.2, in: 0.06, out: 0.06 }); lay(fade(await bed('tyreSing', 0.85, { speed: 0.9 }), 0.2, 0.12), when(8, 2) + 0.02, -31); }
  // ---- into the sun: one gear, the next one, and on until everything is torn off
  { const a = when(8, 3), end = when(10, 2) - a, up = when(9, 2) - a, x = pull(end + 0.02, up, (t) => 5300 + 2500 * (t / up) ** 1.1, (t) => 5900 + 1900 * (t / (end - up)) ** 0.85, () => ({ speed: 30 })); lay(map(fade(x, 0.05, 0.012), (v, t) => v * dB(-4 * swell(0.3, 1.4, t) + 2.5 * swell(up - 0.4, up, t) - 2.5 * swell(up + 0.4, up + 1.4, t) + 5 * swell(end - 1.6, end, t))), a, -19); }
  await under('tyre', when(8, 3), when(10, 2), -28, { speed: 1.25, in: 0.1, out: 0.01 }); await under('wind', when(8, 3), when(10, 2), -32, { from: 5, in: 0.2, out: 0.01 });
  // ---- it arrives, in slow motion: ten cylinders an octave too low, down to idling; its lamps close, and it is quiet
  { const from = when(10, 2), s = when(11, 2) - from, x = ten(s / 2 + 0.3, (t) => ({ rpm: mix(4300, 980, swell(0, 1.35, t)), load: t < 1.3 ? -0.5 : 0, speed: 12 * Math.max(0, 1 - t / 1.35) })).map((c) => lowpass(glide(c, s + 0.16, () => 0.5), 2600)) as Pair; lay(fade(x, 0.08, 0.2), from, -21); lay(map(await bed('tyre', 2.7, { speed: 0.5, dark: 1500 }), (v, t) => v * (1 - t / 2.7)), from, -28); lay(both(lowpass(click(true)[0], 1500)), when(11, 2), -35); }
  await under('cityDay', when(10, 2), when(11, 3), -35, { in: 0.6, out: 0.5, thin: 90, from: 5 });
  // ---- somebody walks, stops and looks up; what is up there falls, and the wind with it, until it is there
  await under('cityDay', when(11, 3), when(13), -33, { in: 0.5, out: 0.02, thin: 90 }); for (const [k, t] of [0.12, 0.69, 1.24].entries()) lay(await one('step.concrete', k * 2 + 1, { pan: k % 2 ? 0.14 : -0.14 }), when(11, 3) + t, -26 - k);
  { const a = when(12, 3) - 0.35, s = when(13) - a; lay(map(fade(await bed('windHigh', s, { fast: (t) => 0.85 + 0.9 * (t / s) ** 2, thin: 140 }), 0.6, 0.012), (v, t) => v * dB(-15 * (1 - t / s))), a, -19); }
  { const x = empty(2.1), put = (y: Pair, a: number, g: number): void => { const o = Math.round(a * RATE); for (const h of [0, 1] as const) for (let i = 0; i < y[h].length && o + i < x[h].length; i++) x[h][o + i] = x[h][o + i]! + y[h][i]! * g; }; put(chair(), 0, 1); put(await one('slam', 2, { speed: 0.7, dark: 1500 }), 0, 1.1); put(await one('splinter', 1, { speed: 0.95 }), 0.006, 0.9); put(await one('splinter', 4, { speed: 1.1, pan: 0.4 }), 0.13, 0.4); put(await one('crunch', 5, { speed: 1.1, dark: 5000, pan: -0.2 }), 0.01, 0.5); lay(inside(x, 0.22, 1.1), when(13), -13.5); }
  await under('cityDay', when(13, 3), when(14), -34, { in: 1, out: 0.2, thin: 90, from: 9 });
  // ---- after dark: it rings twice and comes past; people under strings of lamps; and somebody who has seen us
  for (const t of [0, 0.32]) lay(await one('gong', 0, { pan: 0.25, dark: 7000 }), when(14) + 0.04 + t, -20); lay(fade(past(await bed('tramRoll', 3.3, { speed: 1.05 }), (t) => 8 * (t - 1.68 - 0.8), 3.2), 0.15, 0.25), when(14) - 0.08, -20); await under('cityNight', when(14), when(15), -33, { thin: 90, from: 4 });
  await under('voices', when(15), when(16), -34, { from: 5, in: 0.2, out: 0.3 }); for (const [k, t] of [0.5, 1.45, 2.1].entries()) lay(await one('cutlery', k * 2, { pan: 0.5 - 0.15 * k, dark: 6000 }), when(15) + t, -37);
  await under('cityNight', when(16), when(16, 3), -33, { thin: 90, from: 12, in: 0.3, out: 0.04 }); for (let k = 0; k < 5; k++) lay(await one('step.concrete', (k * 3) % 8, { speed: 1.5, pan: 0.05 + 0.12 * k, thin: 300 }), when(16, 4) + 0.05 + 0.11 * k, -29 - 0.8 * k);
  // ---- Backstage: a key, a click, a car
  for (const t of [when(17), when(17, 3), when(21, 2)]) { if (t > when(17)) lay(click(true), t - 5 / FPS, -31); lay(click(false), t, -26); }
  lay(fade(past(ten(1.6, (t) => ({ rpm: 980 + 3300 * swell(0.03, 0.2, t) * (1 - swell(0.26, 0.8, t)), load: t < 0.24 ? 1 : -0.4, speed: 0 }), false), () => 0, 7), 0.01, 0.4), when(17, 3) + 0.02, -17.5); await under('cityNight', when(17), when(18), -33, { thin: 90, from: 15, out: 0.1 });
  // ---- any car: a drop and a relay for every lamp
  await under('rainLight', when(18), seconds(CRASH), -30, { in: 0.1, out: 0.1 }); for (const [k, [beat, pan]] of ([[0, 0], [1, -0.4], [2, 0.4], [2.5, -0.7], [3, 0.7]] as const).entries()) { const t = when(18) + (beat * BEAT) / FPS; lay(await one('drip', k, { pan }), t, -27); lay(both(lowpass(click(true)[0], 1900), pan), t, -29); }
  // ---- and they meet: slowly, everything an octave or two too low, as far away as the music; and a blow in the deep
  { const t = seconds(CRASH), blow = empty(3.6), add = (x: Pair, a: number, g: number): void => { const o = Math.round(a * RATE); for (const h of [0, 1] as const) for (let i = 0; i < x[h].length && o + i < blow[h].length; i++) blow[h][o + i] = blow[h][o + i]! + x[h][i]! * g; };
    add(await one('slam', 0, { speed: 0.3, dark: 700 }), 0, 1.5); add(await one('slam', 3, { speed: 0.2, dark: 260 }), 0.01, 1.4); add(await one('wreck', 0, { speed: 0.45, dark: 2400 }), 0.02, 0.8); add(await one('crunch', 3, { speed: 0.42, dark: 2600, pan: -0.3 }), 0.05, 0.7); add(await one('crunch', 7, { speed: 0.36, dark: 2200, pan: 0.35 }), 0.32, 0.5); add(await one('shatter', 0, { speed: 0.5, dark: 5200, pan: 0.2 }), 0.12, 0.55); add(await one('shatter', 3, { speed: 0.42, dark: 4600, pan: -0.35 }), 0.7, 0.4); add(await one('splinter', 5, { speed: 0.4, dark: 3600, pan: 0.4 }), 1.35, 0.35); lay(inside(blow, 0.5, 2.6, 2400), t, -14); { const x = empty(3.4), low = boom(38, 0.75), air = wind(rng(78), 1.6, 420, 70, (u) => Math.min(1, u * 80) * Math.exp(-u * 5), 0.7); lay(fade(map(x, (_, t) => low(t) + (t < 1.6 ? 0.5 * air(t) : 0)), 0.002, 0.8), t, -17); } lay(await one('shatter', 1, { pan: 0.3, dark: 9000 }), t + BUMPER[0] + 0.25, -29);
    /* the bumper comes down, bounces, and lies */ for (const [k, [at, speed, loud]] of ([[BUMPER[0], 0.72, -23], [BUMPER[0] + (BUMPER[1] - BUMPER[0]) * 0.45, 0.86, -28], [BUMPER[1], 0.95, -32]] as const).entries()) lay(inside(await one('splinter', [1, 4, 2][k]!, { speed, pan: -0.25 + 0.2 * k, dark: 5200 }), 0.25, 1.4, 3000), t + at, loud); }
  // ---- any weather, any hour, any height
  await under('wind', when(19), when(19, 3), -33, { from: 11, in: 0.1, out: 0.1 }); for (let k = 0; k < 4; k++) lay(await one('step.snow', (k * 3) % 10, { pan: k % 2 ? 0.14 : -0.14 }), when(19) + 0.08 + 0.44 * k, -27);
  await under('rainSteady', when(19, 3), when(19, 4), -27, { in: 0.04, out: 0.04 }); await under('cityNight', when(19, 3), when(19, 4), -32, { thin: 90, in: 0.04, out: 0.04 }); await under('fountain', when(19, 4), when(20), -30, { in: 0.04, out: 0.06 }); await under('voices', when(19, 4), when(20), -32, { from: 9, in: 0.04, out: 0.06 }); lay(await one('gull', 0, { pan: 0.5 }), when(19, 4) + 0.02, -31);
  { const s = when(21) - when(20); lay(map(fade(await bed('windHigh', s + 0.2, { fast: (t) => 0.85 + 0.4 * (t / s) }), 0.2, 0.2), (v, t) => v * dB(-5 * Math.max(0, 1 - t / s))), when(20) - 0.05, -26); }
  // ---- a click, and the whole city sounds its horn, on the off-beats of the music: even a traffic jam has rhythm; the last one into its breath
  { await under('cityNight', when(21), when(21, 3), -33, { thin: 90, from: 15 }); const HORNS: readonly (readonly [beat: number, take: number, speed: number, pan: number, metres: number])[] = [[0.75, 0, 1, 0.3, 14], [1.5, 3, 0.94, -0.5, 30], [2, 5, 1.06, 0.6, 45], [2.75, 1, 0.9, -0.2, 60], [3, 6, 1.02, 0.75, 75], [3.5, 2, 1, -0.7, 70], [4, 4, 0.95, 0.1, 80], [4.25, 7, 1.08, -0.4, 95], [5, 0, 0.92, 0.5, 90], [5.5, 3, 1.03, -0.1, 80], [6.25, 1, 0.98, 0.25, 26]];
    for (const [beat, k, speed, pan, far] of HORNS) lay(inside(await one('horn', k, { speed: speed * (0.985 + 0.03 * r()), pan: pan * 0.8, dark: 9000 / (1 + far / 22) }), 0.12 + far / 130, 1.5, 3200), when(21, 2) + (beat * BEAT) / FPS + 0.012 * r(), -20 - 9 * Math.log10(1 + far / 25)); await under('engine', when(21, 3), when(23), -31, { dark: 1200, out: 0.6 }); }
  // ---- the lake
  await under('waves', when(23), when(25, 4), -34, { in: 1.6, out: 0.8, from: 12 });
  // ---- and home: past us once more, from right to left
  { const s = 3.3, way = (t: number): number => HOME.speed * (t - HOME.at), [l, q] = fade(past(pull(s, 2.05, (t) => 6900 + 500 * t, (t) => 6700 + 500 * t), way, HOME.side), 0.5, 1), [m, n] = fade(past(await bed('tyre', s, { speed: 1.6 }), way, HOME.side), 0.4, 0.8); lay([q, l], when(25, 4), -15.5); lay([n, m], when(25, 4), -23); await under('wash', when(25, 4), when(26, 4), -36, { in: 0.8, out: 1.2, from: 6 }); }
  return out;
}
/** Seconds after the crash in which its bumper comes off and is on the road, and in which it lies still (crash.ts). */ const BUMPER = [1.97, 2.9] as const;
/** The music gives way a little where something else has to be heard: when, how long, dB. */ const ROOM: readonly (readonly [number, number, number])[] = [[when(5) + 0.2, 0.5, 1.2], [when(7) + 1.3, 0.45, 1.8], [when(8, 2) + 0.1, 0.5, 1], [when(14) + 0.25, 0.45, 1.2], [when(17, 3) + 0.2, 0.4, 1.8], [seconds(CRASH) + 0.15, 0.6, 3.5], [when(26, 2), 0.5, 2]];

/** Music and sounds together, as loud as films on the net usually are, and nowhere too loud. */
export function together(music: Pair, other: Pair): Pair {
  const g = (t: number): number => dB(-ROOM.reduce((s, [a, long, by]) => s + by * Math.exp(-(((t - a) / long) ** 2) * 2.2), 0)), sum = music.map((c, h) => Float32Array.from({ length: N }, (_, i) => (c[i] ?? 0) * g(i / RATE) + other[h]![i]!)) as Pair; let y = sum, by = 0; for (let k = 0; k < 3; k++) { by += -14 - loudness(y, RATE).integrated; const e = dB(by); y = limit(sum.map((c) => c.map((v) => v * e)) as Pair, dB(-1.5)).y; } return y;
}
/** The track as it is, from a file. */
export async function track(path: string): Promise<Pair> { const t = await decode(path, 2); if (Math.abs(t[0]!.length - N) > RATE / FPS) console.log(`  the music is ${(t[0]!.length / RATE).toFixed(2)} s long, the film ${(N / RATE).toFixed(2)} s`); return t.map((c) => { const y = new Float32Array(N); y.set(c.subarray(0, N)); return y; }) as Pair; }

if (import.meta.main) {
  const [out = '.', music] = process.argv.slice(2), x = await sounds(); await wav(join(out, 'sounds.wav'), x); const m = music ? await track(music) : null, y = m ? together(m, x) : null; if (y) await wav(join(out, 'mix.wav'), y);
  const bar = (q: Pair, b: number): string => { const l = loudness(q.map((c) => c.slice(Math.round(when(b) * RATE), Math.round(when(b + 1) * RATE))) as Pair, RATE); return Number.isFinite(l.momentary) ? l.momentary.toFixed(1).padStart(7) : '      –'; };
  for (let b = 1; b <= BARS; b++) console.log(`${place(at(b)).padStart(5)} ${when(b).toFixed(2).padStart(6)} s   sounds ${bar(x, b)}${m && y ? `   music ${bar(m, b)}   together ${bar(y, b)}` : ''}`); for (const [n, q] of [['sounds', x], ['music', m], ['together', y]] as const) if (q) { const l = loudness(q, RATE); console.log(`${n.padEnd(9)} ${l.integrated.toFixed(1)} LUFS, range ${l.range.toFixed(1)}, true peak ${truePeak(q).toFixed(2)} dB`); }
}
