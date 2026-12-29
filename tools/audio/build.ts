/**
 * Builds every sound of the city out of CC0 recordings: bun tools/audio/build.ts [name…]
 * Reads data/raw/audio (see sources.ts), writes public/audio/*.ogg, src/audio/takes.ts and docs/credits/audio.md.
 */
import { VOICES } from '../../src/drive/voices.ts';
import { VT } from '../../src/sim/types.ts';
import { build, run } from './motors.ts';
import { mkdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { rng } from '../../src/core/geo.ts';
import { bend, cut, decode, encode, highpass, hits, level, lowpass, match, peak, RATE, rms, scale, shape, spectrum, spread, steady, toneless, weave, type Mono, type Take } from './dsp.ts';
import { guitar } from './guitar.ts';
import { spectrum as power } from './measure.ts';
import { organ, rides } from './fair.ts';
import { deep, disco, finish, hiphop, house, jazz, rock } from './music.ts';
import { SOURCES, type SourceId } from './sources.ts';

const ROOT = join(import.meta.dir, '../..'), RAW = join(ROOT, 'data/raw/audio'), OUT = join(ROOT, 'public/audio');
/** Loops carry this much of their own end before, and of their beginning after them, so that the codec has nothing to stumble over. */
const LEAD = 0.1, GAP = 0.06, /** kbit/s for music */ MUSIC = 64;

type Recipe = { loop: true; kbps: number; make: () => Promise<Take>; from: SourceId[]; /** Wanted only at some places: fetched when somebody comes near. */ late?: boolean; /** Has its loudness already. */ done?: boolean; /** Rate it is decoded at, when that is not left to its spectrum. */ rate?: number } | { loop: false; kbps: number; make: () => Promise<Take[]>; from: SourceId[]; /** Every take in a file of its own. */ split?: boolean; late?: boolean };
const cache = new Map<string, Promise<Take>>();
const get = (id: SourceId, ch: 1 | 2 = 1, from = 0, to = 0): Promise<Take> => { const k = `${id} ${ch} ${from} ${to}`; if (!cache.has(k)) cache.set(k, decode(join(RAW, SOURCES[id].file), ch, from, to)); return cache.get(k)!; };
const mono = async (id: SourceId, from = 0, to = 0): Promise<Mono> => (await get(id, 1, from, to))[0]!;
type Part = SourceId | [SourceId, number, number];
/** Mono takes, cleaned of rumble, in the colour of the first one. */
const takes = async (parts: Part[], hp: number, limit = 9): Promise<Take[]> => { const all = await Promise.all(parts.map(async (p) => highpass(typeof p === 'string' ? await mono(p) : await mono(...p), hp))), want = spectrum(all[0]!); return all.map((x, i) => [i && limit ? match(x, want, limit) : x]); };
/** Old monitors whistle at 15.7 kHz, and microphones pick it up. */
const quiet = (t: Take[]): Take[] => t.map((q) => q.map((x) => lowpass(x, 14300, 9)));
const loop = (kbps: number, from: SourceId[], make: () => Promise<Take>, late = false): Recipe => ({ loop: true, kbps, from, make, late }), /** Our own pieces. `dull`: nothing in them needs the highest treble, so it is cut and a quarter of the memory with it. */ music = (make: () => Take, dull = false): Recipe => ({ loop: true, kbps: MUSIC, from: [], make: async () => { const t = make(), n = t[0]!.length; return dull ? t.map((x) => { const y = new Float32Array(n + 8192); for (let i = 0; i < y.length; i++) y[i] = x[(i - 4096 + n) % n]!; return lowpass(y, 10800, 10).slice(4096, 4096 + n); }) : t; }, late: true, done: true, ...(dull ? { rate: 24000 } : {}) });
const shots = (kbps: number, from: SourceId[], make: () => Promise<Take[]>, split = false, late = false): Recipe => ({ loop: false, kbps, from, make, split, late });
/** Passages of recordings: from, to, and the pitch of what squeals in them, Hz. All of them come to one pitch and near the colour of the first, without the engine below. */
const squeals = async (hz: number, parts: [SourceId, number, number, number][]): Promise<Take[]> => { const all = await Promise.all(parts.map(async ([id, a, b, f]) => highpass(bend(await mono(id, a, b), hz / f), hz * 0.62, 6))), want = spectrum(all[0]!); return all.map((x, i) => [i ? match(x, want, 6) : x]); };
/** How well the ear hears a frequency (the A curve). */
const ear = (f: number): number => { const q = f * f; return (12194 ** 2 * q * q) / ((q + 20.6 ** 2) * Math.sqrt((q + 107.7 ** 2) * (q + 737.9 ** 2)) * (q + 12194 ** 2)); };
/** The lowest rate to decode it at that nobody can hear (but not below 24000, or the browser's simple way between samples would whistle along): what would be lost lies 31 dB (a mixed bed) or more below the rest, as the ear weighs it, or beyond 16 kHz. */
function rateFor(t: Take, loops: boolean): number | undefined {
  const s = power(t, RATE), hz = RATE / 4096, above = (lo: number) => { let e = 1e-15; for (let k = Math.max(1, Math.round(lo / hz)); k < s.length; k++) e += 10 ** (s[k]! / 10) * ear(k * hz) ** 2; return 10 * Math.log10(e); }, all = above(0);
  return above(11000) - all < (loops ? -30.5 : -40) ? 24000 : above(14900) - all < (loops ? -14 : -30) ? 32000 : undefined;
}
/** Every shot as loud as the others, peaks at 0.8. */
const even = (list: Mono[], dB = -9): Take[] => list.map((x) => { const w = Math.min(x.length, Math.round(0.12 * RATE)); let top = 0; for (let a = 0; a + w <= x.length; a += w >> 2) top = Math.max(top, rms(x, a, a + w)); const k = Math.min(0.8 / peak([x]), 10 ** (dB / 20) / (top || 1)); return scale([x], k); });
/** Loudest 0.12 s, dB, as the ear weighs it. */
const felt = (x: Mono): number => { const y = shape(x, ear), w = Math.min(y.length, Math.round(0.12 * RATE)); let top = 1e-9; for (let a = 0; a + w <= y.length; a += w >> 2) top = Math.max(top, rms(y, a, a + w)); return 20 * Math.log10(top); };
/** The same for steps and others of one kind: they are brought near one colour and to one loudness as the ear hears it, not as the thump below it would have it. Rare peaks are rounded. */
const alike = (list: Mono[], dB: number, limit = 7): Take[] => {
  const pad = (x: Mono): Mono => { const y = new Float32Array(x.length + 4096); y.set(x, 2048); return y; }, all = list.map((x) => { const v = spectrum(pad(x)), m = v.slice(3, 22).reduce((a, b) => a + b, 0) / 19; return v.map((q) => q - m); }), want = all[0]!.map((_, b) => all.reduce((a, v) => a + v[b]!, 0) / all.length);
  return list.map((x) => { const y = limit ? match(pad(x), want, limit).slice(2048, 2048 + x.length) : x, k = 10 ** ((dB - felt(y)) / 20), n = y.length, e = 0.004 * RATE; return [y.map((v, i) => { const q = v * k * Math.min(1, i / e, (n - i) / e), a = Math.abs(q); return a < 0.55 ? q : Math.sign(q) * (0.55 + 0.35 * Math.tanh((a - 0.55) / 0.35)); })]; });
};
/** Goes round after whole turns of whatever repeats in it: from here, and so long or a little less or more. */
const round = (x: Mono, from: number, lo: number, hi: number, blend = 0.06): Mono => { const p = period(x.slice(Math.round(from * RATE)), lo, hi), n = Math.round(p * RATE), f = Math.round(blend * RATE), a = Math.round(from * RATE), y = x.slice(a, a + n); for (let i = 0; i < f; i++) { const w = i / f; y[i] = y[i]! * Math.sqrt(w) + (x[a + n + i] ?? 0) * Math.sqrt(1 - w); } return y; };
const some = async (ids: SourceId[], hp: number, o: Parameters<typeof hits>[1]): Promise<Mono[]> => (await Promise.all(ids.map(async (id) => hits(highpass(await mono(id), hp), o)))).flat();
const tilt = (x: Mono, dbPerOctave: number, pivot = 1000): Mono => shape(x, (hz) => 10 ** ((dbPerOctave * Math.log2(Math.max(30, hz) / pivot)) / 20));

/** The length after which a repeating sound is most like itself again, between two bounds, seconds. */
function period(x: Mono, lo: number, hi: number): number {
  const h = 480, f: number[] = []; for (let a = 0; a + 2 * h < x.length; a += h) { let c = 0; for (let i = a + 1; i < a + 2 * h; i++) if (x[i - 1]! < 0 !== x[i]! < 0) c++; f.push(c); } const m = f.reduce((a, b) => a + b, 0) / f.length; let best = lo, top = -Infinity;
  for (let k = Math.round((lo * RATE) / h); k <= (hi * RATE) / h && k < f.length * 0.8; k++) { let s = 0, a2 = 0, b2 = 0; for (let i = 0; i + k < f.length; i++) { const a = f[i]! - m, b = f[i + k]! - m; s += a * b; a2 += a * a; b2 += b * b; } const q = s / Math.sqrt(a2 * b2 || 1); if (q > top) { top = q; best = (k * h) / RATE; } } return best;
}

/** Two more for clubs besides those in music.ts, at the same 120 a minute: one at half the pace with a deep bass that slides, one with the rhythm of a carnival, three and three and two. */
function clubSlow(): Take {
  const r = rng(31), n = 16 * RATE, x = new Float32Array(n), y = new Float32Array(n), add = (at: number, len: number, pan: number, f: (t: number) => number) => { const a = Math.round(at * RATE); for (let i = 0; i < len * RATE; i++) { const v = f(i / RATE), j = (a + i) % n; x[j] = x[j]! + v * (1 - pan); y[j] = y[j]! + v * (1 + pan); } }, hz = (m: number) => 440 * 2 ** ((m - 69) / 12), roots = [33, 33, 36, 31];
  for (let b = 0; b < 8; b++) { // eight bars of two seconds
    const t0 = b * 2, f0 = hz(roots[b % 4]!), low = (at: number, len: number, slide = 0) => { let p = 0; add(t0 + at, len, 0, (t) => { p += (f0 * (1 + slide * t) + 60 * Math.exp(-t * 45)) / RATE; return 0.85 * Math.tanh(1.5 * Math.sin(2 * Math.PI * p)) * Math.min(1, t * 400) * Math.min(1, (len - t) * 18) * Math.exp(-t * 1.6); }); };
    low(0, 0.7); low(0.75, 0.24); low(b % 2 ? 1.375 : 1.25, 0.55, b % 4 === 3 ? 0.5 : 0); add(t0 + 1, 0.24, 0.05, (t) => 0.62 * (r() - 0.5) * (Math.exp(-t * 20) + 0.6 * Math.exp(-(((t - 0.012) * 260) ** 2))) * 1.6);
    for (let k = 0; k < 16; k++) { const roll = b % 2 === 1 && k >= 12; for (let q = 0; q < (roll ? 3 : 1); q++) add(t0 + k * 0.125 + q * 0.0417, 0.05, -0.2, (t) => (k % 2 ? 0.1 : 0.19) * (r() - 0.5) * Math.exp(-t * 85) * 2); }
    [0, 3, 7, 3, 12, 7, 3, 7].forEach((m, i) => { let p = 0; const f = hz(roots[b % 4]! + 36 + m); add(t0 + i * 0.25, 0.5, i % 2 ? 0.4 : -0.4, (t) => { p += f / RATE; return 0.075 * (Math.sin(2 * Math.PI * p) + 0.4 * Math.sin(4 * Math.PI * p + 1.2 * Math.sin(2 * Math.PI * p))) * Math.exp(-t * 6) * Math.min(1, t * 300); }); });
  }
  return [x, y];
}
function clubIsland(): Take {
  const r = rng(47), n = 16 * RATE, x = new Float32Array(n), y = new Float32Array(n), add = (at: number, len: number, pan: number, f: (t: number) => number) => { const a = Math.round(at * RATE); for (let i = 0; i < len * RATE; i++) { const v = f(i / RATE), j = (a + i) % n; x[j] = x[j]! + v * (1 - pan); y[j] = y[j]! + v * (1 + pan); } }, hz = (m: number) => 440 * 2 ** ((m - 69) / 12), bars = [[36, [60, 64, 67]], [41, [60, 65, 69]], [43, [59, 62, 67]], [36, [60, 64, 67]]] as const;
  for (let b = 0; b < 16; b++) { // sixteen half bars of a second
    const t0 = b, [root, chord] = bars[Math.floor(b / 2) % 4]!; for (const at of [0, 0.5]) add(t0 + at, 0.3, 0, (t) => 0.9 * Math.sin(2 * Math.PI * (50 * t + 4.6 * (1 - Math.exp(-t * 38)))) * Math.exp(-t * 11));
    for (const [at, g] of [[0.375, 1], [0.75, 0.9], ...(b % 4 === 3 ? ([[0.875, 0.6]] as const) : [])] as const) add(t0 + at, 0.14, 0.1, (t) => g * (0.5 * (r() - 0.5) * Math.exp(-t * 30) + 0.22 * Math.sin(2 * Math.PI * 205 * t) * Math.exp(-t * 36)));
    for (const [at, m, len] of [[0, 0, 0.3], [0.375, 7, 0.2], [0.75, 12, 0.18]] as const) { let q = 0, p = 0; add(t0 + at, len, 0, (t) => { p += hz(root + m) / RATE; q += (2 * (p - Math.floor(p + 0.5)) - q) * 0.045; return 1.15 * q * Math.min(1, t * 250) * Math.exp(-t * 5) * Math.min(1, (len - t) * 40); }); }
    for (let k = 0; k < 8; k++) add(t0 + k * 0.125, 0.04, -0.3, (t) => (k % 2 ? 0.2 : 0.09) * (r() - 0.5) * Math.exp(-t * 95) * 2);
    for (const at of [0.25, 0.625, 0.875]) chord.forEach((m, i) => { let p = 0; add(t0 + at, 0.16, 0.5 - 0.5 * i, (t) => { p += hz(m + 12) / RATE; return 0.085 * Math.tanh(2 * Math.sin(2 * Math.PI * p) + Math.sin(4 * Math.PI * p)) * Math.exp(-t * 14) * Math.min(1, t * 300); }); });
  }
  return [x, y];
}
/** Signals for the blind are electronic, so these two are made, not recorded: two falling notes for one direction, a quick chirp for the other. */
const signal = (notes: [number, number, number, number][], length: number): Mono => { const x = new Float32Array(length * RATE); for (const [at, f0, f1, len] of notes) { let p = 0; for (let i = 0; i < len * RATE; i++) { const t = i / RATE; p += (f0 + (f1 - f0) * (t / len)) / RATE; x[Math.round(at * RATE) + i] = Math.sin(2 * Math.PI * p) * Math.min(1, t * 150, (len - t) * 60) * 0.8 + 0.08 * Math.sin(6 * Math.PI * p); } } return x; };

/** Single knocks that stand far above everything else are brought down to it, or they would decide how loud the rest is. */
const tame = (x: Mono, over = 1.5): Mono => { const h = Math.round(0.005 * RATE), e: number[] = []; for (let a = 0; a < x.length; a += h) e.push(rms(x, a, Math.min(x.length, a + h))); const top = e.slice().sort((p, q) => p - q)[Math.floor(e.length * 0.85)]! * over, g = e.map((v) => Math.min(1, top / (v + 1e-9))), low = g.map((_, i) => Math.min(g[Math.max(0, i - 1)]!, g[i]!, g[Math.min(g.length - 1, i + 1)]!)); return x.map((v, i) => { const q = i / h - 0.5, k = Math.max(0, Math.min(low.length - 1, Math.floor(q))), f = Math.max(0, Math.min(1, q - k)); return v * (low[k]! * (1 - f) + (low[k + 1] ?? low[k]!) * f); }); };
/** Nobody has recorded a pigeon that talks to itself for us, so it is made: a round tone low in the throat that rolls, swells and falls. Notes: begin, pitch at the start and at the end, length, loudness. */
const cooing = (notes: [number, number, number, number, number][], length: number, seed: number): Mono => {
  const x = new Float32Array(Math.round(length * RATE)), r = rng(seed); for (const [at, f0, f1, len, loud] of notes) { let p = 0, air = 0; for (let i = 0, n = Math.round(len * RATE), a = Math.round(at * RATE); i < n && a + i < x.length; i++) {
    const t = i / RATE, u = t / len, hz = f0 + (f1 - f0) * u + 14 * Math.sin(Math.PI * u) + 5 * Math.sin(2 * Math.PI * 6.5 * t); p += hz / RATE; air += (r() - 0.5 - air) * 0.06; const roll = 1 - 0.38 * (0.5 + 0.5 * Math.sin(2 * Math.PI * 27 * t + seed)), swell = Math.sin(Math.PI * Math.min(1, u * 1.15 + 0.02)) ** 0.7; x[a + i] = x[a + i]! + loud * swell * roll * (Math.sin(2 * Math.PI * p) + 0.13 * Math.sin(4 * Math.PI * p + 0.4) + 0.04 * Math.sin(6 * Math.PI * p) + 0.5 * air);
  } } return x;
};

/** Loudness of a step, dB as `felt`. */ const STEP = -25;
/** So many whole turns of the crankshaft at steady revs, as somebody behind the car hears them. */
const turning = (type: number, rpm: number, load: number, cycles: number): Take => { const long = (cycles * 120) / rpm, [l, r] = run(build(VOICES[type]!, RATE, { seed: 11 }), RATE, 2.2 + long + 0.4, () => ({ rpm, load, speed: 12 })), x = highpass(l.map((v, i) => (v + r[i]!) / 2), 38), a = 2 * RATE, w = Math.round(0.3 * RATE); let n = 0, best = -1; // (where the wave comes back to itself, on the sample)
  for (let k = Math.round((long - 0.001) * RATE); k < (long + 0.006) * RATE; k++) { let c = 0; for (let i = 0; i < w; i += 2) c += x[a + i]! * x[a + k + i]!; if (c > best) { best = c; n = k; } } const y = x.slice(a, a + n), fade = Math.round(0.1 * RATE); for (let i = 0; i < fade; i++) { const t = i / fade; y[i] = y[i]! * t + x[a + n + i]! * (1 - t); } return [y]; };
const seeded = (s: number) => (): number => ((s = Math.imul(s, 1664525) + 1013904223 | 0) >>> 0) / 4294967296;
const RECIPES: Record<string, Recipe> = {
  // ---- the city around you
  cityDay: loop(88, ['timesSquare', 'manhattan', 'losAngeles', 'calle'], async () => steady(weave(quiet(await takes(['timesSquare', 'manhattan', 'losAngeles', 'calle'], 60)), 28, { piece: [5, 8], blend: 2.2, seed: 5, shared: 0.35, even: 0.85, calm: 8 }), 0.5, 2)),
  cityNight: loop(72, ['cityNight', 'manhattan', 'trafficFar'], async () => {
    const t = quiet(await takes(['cityNight', 'trafficFar', 'manhattan'], 55, 10)); return steady(weave(t, 28, { piece: [5, 8], blend: 2.4, seed: 9, shared: 0.5 }), 0.6, 2);
  }),
  wash: loop(56, ['highway'], async () => [steady(weave(quiet(await takes(['highway'], 60)), 26, { piece: [4, 7], blend: 1.6, seed: 2, channels: 1 }), 0.7)[0]!]),
  wetWash: loop(56, ['wetRoad'], async () => steady(weave(await takes(['wetRoad'], 90), 14, { piece: [3, 5], blend: 1.2, seed: 4 }), 0.8)),
  hvac: loop(48, ['airVent', 'fanGarage'], async () => weave(await takes(['airVent', 'fanGarage'], 45, 14), 14, { piece: [3, 6], blend: 1.5, seed: 6, shared: 0.6 })),
  station: loop(72, ['metroHall', 'hotelLobby'], async () => steady(weave(await takes(['hotelLobby', 'metroHall'], 90, 8), 18, { piece: [4, 7], blend: 1.6, seed: 7, shared: 0.5 }), 0.5, 1.5)),
  // ---- people
  babble: loop(72, ['bookFair', 'crowdChat', 'crowdChat2', 'crowdHall'], async () => steady(weave(quiet(await takes(['bookFair', 'crowdChat', 'crowdChat2', 'crowdHall'], 150, 7)), 22, { piece: [4, 7], blend: 1.5, seed: 11, shared: 0.35 }), 0.5, 1.2)),
  voices: loop(72, ['barTalk', 'outdoorVoices', 'market'], async () => steady(weave(quiet(await takes(['barTalk', 'outdoorVoices', ['market', 20, 76]], 150, 7)), 19, { piece: [3.5, 6], blend: 1.1, seed: 13, shared: 0.3 }), 0.5, 1.2)),
  bar: loop(56, ['barRoom'], async () => { const [l, q] = steady(weave(quiet([(await get('barRoom', 2, 22, 140)).map((x) => highpass(x, 95, 5))]), 26, { piece: [8, 12], blend: 2, seed: 3 }), 0.4, 1.5); return [l!.map((v, i) => (v + q![i]!) / 2)]; }, true), // (always heard from one side, so one channel is enough)
  club: music(house), deep: music(deep, true), disco: music(disco), rock: music(rock, true), hiphop: music(hiphop, true), jazz: music(jazz, true),
  guitar: loop(72, [], async () => guitar()),
  organ: music(organ, true), rides: music(rides, true),
  clubSlow: music(() => finish(clubSlow(), { low: -1 }), true), clubIsland: music(() => finish(clubIsland())),
  // ---- weather
  rainLight: loop(88, ['rainSmall', 'rainDrops'], async () => steady(weave(await takes(['rainSmall', 'rainDrops'], 160, 6), 16, { piece: [3, 5], blend: 1.2, seed: 21, shared: 0.2 }), 0.6)),
  rainSteady: loop(96, ['rainDrops', 'rainBig'], async () => steady(weave(await takes(['rainDrops', 'rainBig'], 150, 5), 17, { piece: [4, 7], blend: 1.4, seed: 22, shared: 0.2 }), 0.6)),
  rainHeavy: loop(96, ['rainHard', 'rainSolid', 'rainPorch'], async () => steady(weave(await takes(['rainHard', 'rainSolid', 'rainPorch'], 110, 7), 14, { piece: [4, 6], blend: 1.4, seed: 23, shared: 0.25 }), 0.6)),
  awning: loop(80, ['rainRoof', 'rainWindow'], async () => steady(weave(await takes(['rainRoof', 'rainWindow'], 90, 8), 14, { piece: [3, 5], blend: 1.2, seed: 24, shared: 0.3 }), 0.5)),
  wind: loop(64, ['windVillage', 'windLeaves2'], async () => steady(weave((await takes(['windVillage', 'windLeaves2'], 45, 8)).map(([x]) => [lowpass(x!, 2600)]), 20, { piece: [4, 7], blend: 2.2, seed: 25, shared: 0.35, even: 0.4 }), 0.25, 3)),
  windHigh: loop(64, ['windVillage', 'windHowl'], async () => steady(weave((await takes(['windVillage', 'windHowl'], 70, 8)).map(([x]) => [lowpass(tilt(x!, 2), 8500, 5)]), 14, { piece: [3, 6], blend: 1.8, seed: 26, shared: 0.3, even: 0.5 }), 0.3, 2)),
  whistle: loop(56, ['windWhistle'], async () => steady(weave(await takes(['windWhistle'], 220), 14, { piece: [3, 6], blend: 1.8, seed: 27, shared: 0.3, even: 0.5 }), 0.3, 2)),
  leaves: loop(72, ['treesInWind', 'windLeaves'], async () => steady(weave((await takes(['treesInWind', 'windLeaves'], 380, 7)).map(([x]) => [tilt(x!, 1.5)]), 16, { piece: [2.6, 4.6], blend: 1.4, seed: 28, shared: 0.25, even: 0.5, calm: 8 }), 0.35, 1.5)),
  thunder: shots(48, ['thunderNear', 'thunderPeal', 'thunderCrack', 'thunderStrike', 'thunderClap', 'thunderSingle', 'thunderClap2', 'thunderRumble', 'thunderFar', 'thunderChill', 'thunderLong'], async () => { // from near to far, see Weather.clap
    const all: [SourceId, number, number, number][] = [['thunderNear', 0, 20, 14], ['thunderPeal', 0, 20, 14], ['thunderCrack', 0, 20, 13], ['thunderStrike', 0, 20, 13], ['thunderClap', 0, 18, 14], ['thunderSingle', 0, 22, 14], ['thunderClap2', 0, 20, 14], ['thunderRumble', 0, 25, 14], ['thunderFar', 0, 21, 14], ['thunderChill', 0, 28, 14], ['thunderLong', 0, 28, 14]];
    return Promise.all(all.map(async ([id, a, b, most], i) => { const x = highpass(await mono(id, a, b), 24), w = Math.round(0.05 * RATE); let top = 0; for (let k = 0; k + w < x.length; k += w) top = Math.max(top, rms(x, k, k + w)); let on = 0; while (on + w < x.length && rms(x, on, on + w) < top * 0.09) on += w; const y = cut(x, Math.max(0, on / RATE - 0.05), Math.min(most, (x.length - on) / RATE), 0.03, 4), two = spread(y, 40 + i, 0.05, 0.6); return scale(two, 0.8 / peak(two)); })); }, true),
  drip: shots(48, ['drip1', 'drip2', 'drip3', 'afterRain'], async () => { const list = (await Promise.all((['drip1', 'drip2', 'drip3'] as const).map(async (id) => hits(highpass(await mono(id), 250), { count: 2, length: 0.35, gap: 0.12, above: 600 })))).flat(); return even([...list, ...hits(highpass(await mono('afterRain'), 300), { count: 4, length: 0.22, gap: 0.3, above: 1000 })], -14); }),
  // ---- water and animals
  waves: loop(80, ['lakeOntario', 'harbourWaves', 'harbourWater'], async () => steady(weave(await takes(['lakeOntario', 'harbourWaves', 'harbourWater'], 110, 7), 22, { piece: [6, 9], blend: 2, seed: 31, shared: 0.25, even: 0.6 }), 0.25, 3)),
  crickets: loop(64, ['crickets1', 'crickets2'], async () => weave(await takes(['crickets1', ['crickets2', 1, 15]], 1500, 6), 16, { piece: [3, 5], blend: 1.2, seed: 32, shared: 0.2 })),
  gull: shots(56, ['gullCircling', 'gullSingle', 'gullHerring'], async () => even([...hits(highpass(await mono('gullCircling'), 500), { count: 5, length: 0.9, gap: 0.5, above: 900 }), cut(highpass(await mono('gullSingle'), 500), 0, 0.42, 0.004, 0.1), cut(highpass(await mono('gullHerring'), 500), 0, 3.6, 0.01, 0.3)])),
  robin: shots(56, ['robin'], async () => { const x = highpass(await mono('robin'), 900); return even([cut(x, 0, 5.4, 0.05, 0.4), cut(x, 6, 5.4, 0.05, 0.4), cut(x, 12, 5.4, 0.05, 0.4)]); }),
  cardinal: shots(56, ['cardinal'], async () => even(hits(highpass(await mono('cardinal'), 1500), { count: 3, length: 2.6, gap: 3, above: 1800, tail: 0.25, pre: 0.4 }))),
  sparrow: shots(48, ['sparrows'], async () => { const x = highpass(await mono('sparrows'), 1800); return even([cut(x, 0, 0.9, 0.02, 0.2), cut(x, 0.9, 0.9, 0.02, 0.2), cut(x, 1.8, 0.9, 0.02, 0.2)]); }),
  jay: shots(48, ['blueJay'], async () => even(hits(highpass(await mono('blueJay'), 900), { count: 3, length: 0.7, gap: 0.6, above: 1200 }))),
  // the pieces with a true beat, eight in a second, found by measuring: the first and the last of them are one bird close to the microphone
  wings: shots(56, ['pigeonNear', 'pigeonOff', 'pigeonBar'], async () => { const near = highpass(await mono('pigeonNear'), 180), off = highpass(await mono('pigeonOff'), 180), bar = highpass(await mono('pigeonBar'), 180); return even([tame(cut(near, 0.78, 1.05, 0.01, 0.45)), tame(cut(near, 1.1, 1.1, 0.01, 0.5)), tame(cut(off, 0.27, 1.2, 0.01, 0.5)), tame(cut(bar, 0.16, 0.95, 0.01, 0.35))], -12); }),
  flock: shots(56, ['pigeonsOff'], async () => even([tame(cut(highpass(await mono('pigeonsOff'), 180), 1.43, 2.4, 0.02, 1.1))], -12)),
  coo: shots(40, [], async () => [cooing([[0, 300, 345, 0.42, 0.45], [0.5, 365, 420, 0.2, 0.6], [0.74, 430, 330, 0.62, 0.75]], 1.45, 3), cooing([[0, 310, 350, 0.3, 0.4], [0.36, 410, 320, 0.7, 0.7]], 1.15, 8), cooing([[0, 290, 330, 0.5, 0.5], [0.62, 350, 400, 0.16, 0.5], [0.82, 405, 325, 0.5, 0.7], [1.4, 380, 310, 0.45, 0.5]], 1.95, 15)].map((x) => [x])),
  bark: shots(48, ['bark1', 'bark2', 'bark3', 'barkSmall', 'bark4', 'bark5', 'bark6'], async () => even([...(await Promise.all((['bark1', 'bark2', 'bark3', 'barkSmall', 'bark4', 'bark5'] as const).map(async (id) => { const x = highpass(await mono(id), 120); return cut(x, 0, x.length / RATE, 0.004, 0.08); }))), ...(await some(['bark6'], 120, { count: 3, length: 0.6, gap: 0.6, tail: 0.4 }))])),
  raccoon: shots(48, ['plasticBag', 'breadBag', 'binBang', 'binBang2'], async () => { // it digs in the bag, and the bin booms along
    const bag = highpass(await mono('plasticBag'), 250), bread = highpass(await mono('breadBag'), 250), [a, b, c] = [...(await some(['binBang'], 60, { count: 2, length: 0.35, gap: 0.3 })), cut(highpass(await mono('binBang2'), 60), 0.22, 0.9, 0.004, 0.5)], put = (x: Mono, y: Mono | undefined, at: number, g: number): Mono => { const o = Math.round(at * RATE), k = (g * peak([x])) / (peak([y!]) || 1); return x.map((v, i) => v + k * (i >= o ? y![i - o] ?? 0 : 0)); };
    return even([put(cut(bag, 8.7, 1.5, 0.05, 0.4), a, 0.35, 0.7), put(cut(bag, 11, 1.3, 0.05, 0.4), b, 0.7, 0.8), put(cut(bag, 13.4, 1.6, 0.05, 0.5), c, 0.2, 0.6), put(cut(bread, 5.2, 1.4, 0.05, 0.4), b, 0.15, 0.7), put(cut(bread, 9, 1.4, 0.05, 0.4), c, 0.5, 0.9)], -13);
  }),
  // ---- somebody near you has a cold: one burst each, sim/habits.ts says how many follow each other
  'cough.man': shots(48, ['coughMan1', 'coughMan2', 'coughMan3', 'coughMan4'], async () => alike([...(await some(['coughMan1', 'coughMan3'], 90, { count: 2, length: 0.4, gap: 0.3, tail: 0.6 })), ...(await some(['coughMan2'], 90, { count: 1, length: 0.42, gap: 0.3, tail: 0.6 })), ...(await some(['coughMan4'], 90, { count: 3, length: 0.42, gap: 0.6, tail: 0.6 }))], -19, 4)),
  'cough.woman': shots(48, ['coughWoman1', 'coughWoman2', 'coughWoman3', 'coughWoman4'], async () => alike([...(await some(['coughWoman1', 'coughWoman2', 'coughWoman3'], 140, { count: 2, length: 0.4, gap: 0.3, tail: 0.6 })), ...(await some(['coughWoman4'], 140, { count: 1, length: 0.38, gap: 0.2, tail: 0.6 }))], -19, 4)),
  'cough.child': shots(48, ['coughChild1', 'coughChild2'], async () => alike((await some(['coughChild1', 'coughChild2'], 160, { count: 3, length: 0.38, gap: 0.35, tail: 0.6 })).map((x) => lowpass(x, 13000, 6)), -20, 4)),
  'sneeze.man': shots(48, ['sneezeMan1', 'sneezeMan2', 'sneezeMan3', 'sneezeMan4'], async () => alike(await some(['sneezeMan1', 'sneezeMan2', 'sneezeMan3', 'sneezeMan4'], 90, { count: 1, length: 0.62, gap: 0.8, tail: 0.5, pre: 0.05 }), -19, 4)),
  'sneeze.woman': shots(48, ['sneezeWoman1', 'sneezeWoman2', 'sneezeWoman3', 'sneezeWoman4'], async () => alike([...(await some(['sneezeWoman1', 'sneezeWoman2', 'sneezeWoman3'], 140, { count: 1, length: 0.62, gap: 0.8, tail: 0.5, pre: 0.05 })), ...(await some(['sneezeWoman4'], 140, { count: 2, length: 0.6, gap: 0.8, tail: 0.5, pre: 0.05 }))], -19, 4)),
  cutlery: shots(48, ['cutlery1', 'cutlery2'], async () => alike(await some(['cutlery1', 'cutlery2'], 500, { count: 6, length: 0.42, gap: 0.3, tail: 0.6, above: 2000 }), -22, 5)),
  // ---- the city at work
  dig: loop(56, ['backhoe', 'diggerYard'], async () => steady(weave(await takes(['backhoe', ['diggerYard', 1.5, 20]], 40, 9), 15, { piece: [3, 5], blend: 1, seed: 51, channels: 1 }), 0.4, 1.2)),
  hammer: loop(56, ['jackhammer', 'jackhammer2'], async () => steady(weave(await takes([['jackhammer', 0.3, 22], ['jackhammer2', 3, 20]], 55, 7), 7, { piece: [1.8, 2.8], blend: 0.35, seed: 52, channels: 1 }), 0.8, 0.4)),
  reverse: shots(40, ['reverseBeep'], async () => even([cut(lowpass(highpass(await mono('reverseBeep'), 500), 6000), 0, 6, 0.01, 0.05)], -12)),
  churchbell: shots(56, ['churchBell'], async () => even([cut(highpass(await mono('churchBell'), 90), 0.1, 2.95, 0.002, 1.2)])),
  metro_far: shots(40, ['subwayDeep', 'subwayArrive'], async () => (await takes([['subwayDeep', 7, 24], ['subwayArrive', 0, 15]], 35, 10)).map(([x]) => { const y = lowpass(x!, 420, 2), n = y.length, z = steady([y], 0.4, 1.5)[0]!; return level([z.map((v, i) => v * Math.sin((Math.PI * (i + 0.5)) / n) ** 1.2)], -18); }), true),
  flag: shots(40, ['flag1', 'flag2', 'flag3', 'flag4'], async () => alike(await Promise.all((['flag1', 'flag2', 'flag3', 'flag4'] as const).map(async (id) => { const x = lowpass(highpass(await mono(id), 70), 7000); return cut(x, 0, x.length / RATE, 0.01, 0.15); })), -22, 5)),
  fountain: loop(56, ['fountain1', 'fountain2'], async () => steady(weave(await takes(['fountain1', 'fountain2'], 180, 7), 12, { piece: [3, 5], blend: 1.1, seed: 53, channels: 1 }), 0.5)),
  // ---- traffic
  tyre: loop(64, ['highway', 'passCivic', 'passToyotas', 'passSmart', 'passSuv'], async () => {
    const near = await Promise.all((['passCivic', 'passToyotas', 'passSmart', 'passSuv'] as const).map(async (id) => { const x = highpass(await mono(id), 70), w = Math.round(0.2 * RATE); let top = 0, at = 0; for (let a = 0; a + w < x.length; a += w >> 1) { const e = rms(x, a, a + w); if (e > top) { top = e; at = a; } } return spectrum(x.slice(Math.max(0, at - w), at + 2 * w)); })), want = near[0]!.map((_, b) => near.reduce((s, q) => s + q[b]! - Math.max(...q), 0) / near.length), x = match(highpass(await mono('highway'), 60), want, 12);
    return steady(weave([[x]], 11, { piece: [2.4, 4], blend: 0.9, seed: 41, channels: 1 }), 0.85, 0.5);
  }),
  tyreWet: loop(64, ['wetRoad'], async () => steady(weave([[tilt(highpass(await mono('wetRoad'), 250), 1)]], 9, { piece: [2, 3.4], blend: 0.8, seed: 42, channels: 1 }), 0.85, 0.5)),
  engine: loop(56, ['carIdle'], async () => steady(weave([[highpass(await mono('carIdle'), 35)]], 6.5, { piece: [2, 3], blend: 0.5, seed: 43, channels: 1 }), 0.8, 0.4)),
  supercar: loop(64, ['porscheIdle'], async () => steady(weave([[highpass(await mono('porscheIdle', 5, 13.4), 40)]], 6, { piece: [2, 3], blend: 0.4, seed: 54, channels: 1 }), 0.85, 0.4)),
  diesel: loop(56, ['busIdle', 'busIdle2'], async () => steady(weave(await takes(['busIdle', 'busIdle2'], 35, 6), 8, { piece: [2, 3.4], blend: 0.6, seed: 44, channels: 1 }), 0.8, 0.4)),
  brakes: shots(56, ['busAir', 'truckBrakes'], async () => even([...hits(highpass(await mono('busAir'), 700), { count: 2, length: 1.3, gap: 1.5, above: 3000, tail: 0.6 }), ...hits(highpass(await mono('truckBrakes'), 500), { count: 1, length: 1.6, gap: 1.5, above: 2500, tail: 0.6 })])),
  // ---- tyres and brakes of the vehicle one drives oneself: a bend near the limit, a full slide, the rubbing below both, a slide where the ground is loose, air brakes
  tyreSing: loop(56, ['turnSqueal', 'skidsMotor', 'skidsCorners', 'skidsBig'], async () => steady(weave(await squeals(950, [['turnSqueal', 15.7, 17.6, 960], ['turnSqueal', 24.6, 26.3, 940], ['turnSqueal', 1.1, 2.7, 945], ['skidsMotor', 5, 6.5, 990], ['skidsMotor', 39, 40.3, 885], ['skidsCorners', 6.5, 7.7, 1160], ['skidsBig', 19.7, 21.2, 840]]), 6.5, { piece: [0.7, 1], blend: 0.3, seed: 61, channels: 1, calm: 14 }), 0.75, 0.3), true),
  tyreHowl: loop(56, ['skidsHeavy'], async () => steady(weave(await squeals(775, [['skidsHeavy', 33.4, 36.6, 775], ['skidsHeavy', 29.2, 31.2, 778], ['skidsHeavy', 24, 27.6, 780], ['skidsHeavy', 11.2, 12.7, 785], ['skidsHeavy', 16, 17.3, 750]]), 7, { piece: [0.9, 1.4], blend: 0.35, seed: 62, channels: 1, calm: 14 }), 0.6, 0.3), true),
  tyreScrub: loop(56, ['oldSkids', 'skidClassic', 'skidsCorners', 'skidsMotor'], async () => { const all = await Promise.all(([['oldSkids', 0.6, 4], ['oldSkids', 4.3, 7], ['skidClassic', 14.1, 16.5], ['skidsCorners', 3.4, 4.7], ['skidsMotor', 33.4, 35.2], ['skidsMotor', 16.8, 18.7]] as [SourceId, number, number][]).map(async (p) => tame(toneless(highpass(await mono(...p), 260, 5))))), want = spectrum(all[0]!); return steady(weave(all.map((x, i) => [i ? match(x, want, 9) : x]), 7, { piece: [0.9, 1.5], blend: 0.4, seed: 63, channels: 1 }), 0.85, 0.3); }, true),
  tyreDirt: loop(56, ['skidsDirt'], async () => steady(weave((await takes([['skidsDirt', 2, 4], ['skidsDirt', 8.8, 10.8], ['skidsDirt', 22.4, 25], ['skidsDirt', 28.6, 30.5], ['skidsDirt', 35.6, 37.8], ['skidsDirt', 42, 43.7], ['skidsDirt', 82.2, 83.7], ['skidsDirt', 88.8, 90.4]], 150, 6)).map(([x]) => [toneless(x!, 2.6)]), 6, { piece: [0.9, 1.3], blend: 0.4, seed: 64, channels: 1 }), 0.7, 0.3), true),
  airBrake: shots(56, ['busAir'], async () => { const x = highpass(await mono('busAir'), 1900, 5), die = (y: Mono, s: number): Mono => y.map((v, i) => v * Math.exp(-i / (s * RATE))); return even([die(cut(x, 8.62, 0.85, 0.006, 0.7), 0.24), die(cut(x, 9.86, 0.85, 0.006, 0.7), 0.17), die(cut(x, 9.9, 1.6, 0.02, 1.4), 0.6)], -16); }, false, true),
  door: shots(56, ['busDoor', 'trainDoor1', 'trainDoor2'], async () => even(await Promise.all((['busDoor', 'trainDoor1', 'trainDoor2'] as const).map(async (id) => { const x = highpass(await mono(id), 80); return cut(x, 0, Math.min(2.6, x.length / RATE), 0.02, 0.3); })), -13)),
  tramRoll: loop(64, ['tramStreet', 'tramStreet2'], async () => steady(weave(await takes([['tramStreet', 6, 15], ['tramStreet2', 6, 16]], 45, 8), 14, { piece: [2.5, 4.5], blend: 1.1, seed: 45, channels: 1 }), 0.7, 0.8)),
  squeal: loop(56, ['tramSqueal'], async () => steady(weave([[highpass(await mono('tramSqueal', 1.5, 9.5), 700)]], 6, { piece: [1.6, 2.4], blend: 0.7, seed: 46, channels: 1 }), 0.7, 0.4)),
  gong: shots(64, ['tramBell', 'tramBell2'], async () => { const a = highpass(await mono('tramBell'), 250), b = highpass(await mono('tramBell2'), 250); return even([cut(a, 0, a.length / RATE, 0.003, 0.2), cut(b, 0, b.length / RATE, 0.003, 0.3)]); }),
  trainbell: shots(56, ['engineBell'], async () => { const x = highpass(await mono('engineBell'), 400); return even([cut(x, 0.6, 1.9, 0.004, 0.4), cut(x, 2.44, 1.9, 0.004, 0.4)], -12); }),
  trainRoll: loop(64, ['trainCars'], async () => steady(weave(await takes([['trainCars', 6, 44]], 40), 18, { piece: [4, 6], blend: 1.2, seed: 47, channels: 1 }), 0.5, 1)),
  horn: shots(56, ['horn1', 'horn2', 'horn3', 'horn4', 'horn5', 'horn6', 'horn7'], async () => { const all = await Promise.all((['horn1', 'horn2', 'horn3', 'horn4'] as const).map(async (id) => hits(highpass(await mono(id), 200), { count: 2, length: 0.55, gap: 0.35, tail: 0.35 }))); return even([...all.flat().slice(0, 6), ...(await some(['horn5'], 200, { count: 1, length: 0.3, gap: 0.3, tail: 0.3 })), ...(await some(['horn6', 'horn7'], 200, { count: 1, length: 0.55, gap: 0.6, tail: 0.3 }))]); }),
  // ---- engines of the cars that pass by, each at two speeds so that none has to be stretched far: worked out by the same machine that one hears at the wheel (src/audio/engine.ts), heard from behind
  driveFour: loop(48, [], async () => turning(VT.Sedan, 1650, 0.3, 48)), pullFour: loop(48, [], async () => turning(VT.Sedan, 2900, 0.85, 84)),
  driveEight: loop(48, [], async () => turning(VT.Pickup, 1350, 0.3, 40)), pullEight: loop(48, [], async () => turning(VT.Pickup, 2500, 0.85, 72)),
  driveHeavy: loop(48, [], async () => turning(VT.BoxTruck, 1150, 0.4, 34)), pullHeavy: loop(48, [], async () => turning(VT.BoxTruck, 1850, 1, 54)),
  pullTen: loop(56, [], async () => turning(VT.Supercar, 5200, 0.9, 150), true), pullTurbo: loop(56, [], async () => turning(VT.SuperGt, 3900, 0.9, 112), true),
  // the law asks for it: something to hear of an electric car that creeps along. Whole periods in three seconds
  creep: loop(40, [], async () => { const n = 3 * RATE, x = new Float32Array(n), r = seeded(91), q = Array.from({ length: 40 }, () => [Math.round(3 * (900 + 2600 * r())) / 3, r() * 6.283] as const); for (let i = 0; i < n; i++) { const t = (2 * Math.PI * i) / RATE; let v = 0; for (const [k, f] of [216, 288, 432, 577, 866].entries()) v += Math.sin(f * t) / (1 + 0.45 * k); for (const [f, p] of q) v += 0.05 * Math.sin(f * t + p); x[i] = v * (0.8 + 0.2 * Math.sin((2 / 3) * t)); } return [x]; }),
  // ---- what breaks: only fetched once somebody drives. A whole crash is put together while one plays, out of these (src/audio/crash.ts)
  crunch: shots(56, ['crashFoley', 'crashSwipe', 'crashSwipes'], async () => { const a = highpass(await mono('crashFoley'), 55), b = highpass(await mono('crashSwipe'), 55), c = highpass(await mono('crashSwipes', 37, 44.4), 55); return alike([cut(a, 0.12, 0.42, 0.003, 0.2), cut(a, 1.11, 0.6, 0.003, 0.3), cut(a, 3.38, 0.42, 0.003, 0.2), cut(a, 3.81, 0.6, 0.003, 0.3), cut(a, 6.5, 0.55, 0.01, 0.3), cut(a, 11.68, 0.4, 0.003, 0.25), cut(a, 16.1, 0.55, 0.003, 0.3), cut(b, 0.02, 0.6, 0.003, 0.35), cut(b, 1.155, 0.4, 0.003, 0.25), cut(c, 1, 0.5, 0.003, 0.3), cut(c, 5.75, 0.5, 0.003, 0.3)], -16, 5); }, false, true),
  wreck: shots(64, ['crashFour', 'crashSweetener', 'crashShort'], async () => { const a = highpass(await mono('crashFour'), 40), b = highpass(await mono('crashSweetener'), 40), c = highpass(await mono('crashShort'), 40); return alike([cut(a, 0.52, 1.7, 0.003, 1), cut(b, 0.475, 1.1, 0.003, 0.7), cut(a, 15.6, 0.85, 0.004, 0.45), cut(c, 0.305, 1.4, 0.003, 0.9), cut(a, 5.6, 1.5, 0.004, 0.9)], -14, 4); }, false, true),
  shatter: shots(64, ['glassSmashed', 'glassBreak'], async () => { const a = highpass(await mono('glassSmashed'), 220), b = highpass(await mono('glassBreak'), 220); return alike([cut(a, 8.54, 1.2, 0.002, 0.7), cut(a, 12.62, 1.2, 0.002, 0.7), cut(b, 7.67, 1.2, 0.002, 0.7), cut(b, 9.42, 1.7, 0.002, 1), cut(a, 5.65, 1.1, 0.004, 0.6)], -18, 6); }, false, true),
  splinter: shots(56, ['plasticTray', 'plasticSlam', 'plasticThrown', 'printerThrown', 'plasticHit'], async () => { const a = highpass(await mono('plasticTray'), 160), b = highpass(await mono('plasticSlam'), 120), c = highpass(await mono('plasticThrown'), 160), d = highpass(await mono('printerThrown'), 160), e = highpass(await mono('plasticHit'), 160); return alike([cut(a, 0.46, 0.45, 0.002, 0.15), cut(a, 1.57, 0.6, 0.002, 0.25), cut(b, 0.02, 0.35, 0.002, 0.25), cut(c, 0.065, 0.5, 0.002, 0.3), cut(d, 0, 0.6, 0.002, 0.35), cut(d, 0.86, 0.8, 0.002, 0.45), cut(e, 0.02, 0.35, 0.002, 0.2)], -18, 6); }, false, true),
  tyreBurst: shots(64, ['tireBlowout'], async () => { const x = highpass(await mono('tireBlowout'), 35); return alike([cut(x, 0.02, 1.3, 0.001, 0.9), cut(x, 2.85, 1.3, 0.001, 0.9)], -13, 0); }, false, true),
  grind: loop(56, ['metalScrapes'], async () => steady(weave((await takes([['metalScrapes', 0.75, 1.75], ['metalScrapes', 3.2, 4.4], ['metalScrapes', 6.05, 7.1], ['metalScrapes', 8.7, 9.7], ['metalScrapes', 11.05, 12.05], ['metalScrapes', 13.5, 14.55], ['metalScrapes', 15.9, 16.95], ['metalScrapes', 18.5, 19.6], ['metalScrapes', 21.1, 22.1], ['metalScrapes', 23.55, 24.6]], 90, 5)), 6, { piece: [0.7, 0.95], blend: 0.25, seed: 71, channels: 1 }), 0.4, 0.3), true),
  drag: loop(56, ['bellySlide'], async () => steady(weave([[highpass(await mono('bellySlide', 3.5, 7.8), 120)]], 6, { piece: [1.1, 1.8], blend: 0.4, seed: 72, channels: 1 }), 0.4, 0.4), true),
  loose: loop(48, ['fenderFlap'], async () => weave([[highpass(await mono('fenderFlap', 0.6, 24), 110)]], 9, { piece: [2, 3.4], blend: 0.25, seed: 73, channels: 1, even: 0.3 }), true),
  slam: shots(48, ['carDoor1', 'carDoor2', 'carDoor3', 'carDoor4', 'carDoor5'], async () => alike((await some(['carDoor1', 'carDoor2', 'carDoor3', 'carDoor4', 'carDoor5'], 45, { count: 1, length: 0.42, gap: 0.5, tail: 0.6, pre: 0.02 })).map((x) => lowpass(x, 9000)), -20, 5)),
  shiphorn: shots(56, ['shipHorn', 'shipHorn2'], async () => { const x = highpass(await mono('shipHorn'), 90), y = highpass(await mono('shipHorn2'), 90); return even([cut(x, 0, Math.min(8, x.length / RATE), 0.05, 1.5), cut(y, 0, y.length / RATE, 0.15, 1.2)]); }),
  siren: loop(56, ['siren'], async () => { const x = lowpass(highpass(await mono('siren'), 350), 7000), p = period(x.slice(RATE, 16 * RATE), 3, 8), n = Math.round(p * RATE), f = Math.round(0.06 * RATE), a = Math.round(2 * RATE), y = new Float32Array(n); for (let i = 0; i < n; i++) y[i] = x[a + i]!; for (let i = 0; i < f; i++) { const w = i / f; y[i] = y[i]! * Math.sqrt(w) + x[a + n + i]! * Math.sqrt(1 - w); } return [y]; }),
  police: loop(56, ['copWail'], async () => { const x = lowpass(highpass(await mono('copWail'), 350), 7000), a = Math.round(4 * RATE), n = Math.round(13.2 * RATE), f = Math.round(0.03 * RATE), y = x.slice(a, a + n); for (let i = 0; i < f; i++) { y[i] = (y[i]! * i) / f; y[n - 1 - i] = (y[n - 1 - i]! * i) / f; } return [y]; }), // (it wails twice, then the officer presses the button for the yelp)
  ambulance: loop(56, ['yelp'], async () => [round(lowpass(highpass(await mono('yelp'), 350), 7000), 0.1, 3.6, 4.6)]),
  fire: loop(56, ['fireWail'], async () => [round(lowpass(highpass(await mono('fireWail'), 300), 6500), 2.2, 13, 18, 0.12)]),
  airhorn: shots(56, ['airHorn'], async () => { const x = lowpass(highpass(await mono('airHorn'), 150), 6500); return even([cut(x, 0.1, 1.35, 0.01, 0.25), cut(x, 0.15, 0.6, 0.01, 0.2)]); }),
  bell: shots(48, ['bikeBell1', 'bikeBell2', 'bikeBell3', 'bikeBell4', 'bikeBell5', 'bikeBell6'], async () => alike((await Promise.all((['bikeBell1', 'bikeBell2', 'bikeBell3', 'bikeBell4', 'bikeBell5', 'bikeBell6'] as const).map(async (id) => { const x = highpass(await mono(id), 800); return id === 'bikeBell5' ? hits(x, { count: 1, length: 1.2, gap: 1, tail: 0.5 })[0]! : cut(x, 0, Math.min(1.6, x.length / RATE), 0.002, 0.4); }))), -19, 0)),
  cuckoo: shots(40, [], async () => [[signal([[0, 1180, 1160, 0.2], [0.28, 950, 935, 0.3]], 0.62)]]),
  chirp: shots(40, [], async () => [[signal([[0, 2700, 1900, 0.075], [0.11, 2700, 1900, 0.075]], 0.26)]]),
  // ---- your own feet: all takes of a ground alike, so that none of them is a stranger
  'step.concrete': shots(56, ['stepsConcrete', 'stepsRoom'], async () => alike([...(await some(['stepsConcrete'], 95, { count: 7, length: 0.32, gap: 0.3 })), ...(await some(['stepsRoom'], 95, { count: 5, length: 0.3, gap: 0.28 }))], STEP)),
  'step.asphalt': shots(56, ['stepsBoots', 'stepsRunning'], async () => alike([...(await some(['stepsBoots'], 95, { count: 7, length: 0.3, gap: 0.22 })), ...(await some(['stepsRunning'], 95, { count: 4, length: 0.28, gap: 0.2 }))], STEP, 12)),
  'step.stone': shots(56, ['stepStone'], async () => alike(await some(['stepStone'], 95, { count: 9, length: 0.32, gap: 0.3 }), STEP)),
  'step.gravel': shots(56, ['stepGravel', 'stepGravel2', 'stepGravel3'], async () => alike(await some(['stepGravel', 'stepGravel2', 'stepGravel3'], 110, { count: 4, length: 0.42, gap: 0.35, above: 500 }), STEP - 2)),
  'step.grass': shots(56, ['stepsGrass', 'stepsGrass2'], async () => alike([...(await some(['stepsGrass'], 90, { count: 6, length: 0.42, gap: 0.35, above: 500 })), ...(await some(['stepsGrass2'], 90, { count: 4, length: 0.42, gap: 0.35, above: 500 }))], STEP - 2)),
  'step.wood': shots(56, ['stepsDeck', 'stepsBoards'], async () => alike([...(await some(['stepsDeck'], 80, { count: 6, length: 0.38, gap: 0.35 })), ...(await some(['stepsBoards'], 80, { count: 4, length: 0.36, gap: 0.3 }))], STEP)),
  'step.metal': shots(56, ['stepMetal1', 'stepMetal2', 'stepMetal3', 'stepMetal4'], async () => alike([...(await some(['stepMetal1', 'stepMetal2'], 50, { count: 1, length: 0.34, gap: 0.3 })), ...(await some(['stepMetal3'], 50, { count: 5, length: 0.4, gap: 0.35 })), ...(await some(['stepMetal4'], 50, { count: 2, length: 0.4, gap: 0.35 }))].map((x) => lowpass(x, 7000)), STEP)),
  'step.snow': shots(56, ['stepsSnow', 'stepsSnow2'], async () => alike([...(await some(['stepsSnow'], 120, { count: 6, length: 0.5, gap: 0.4, above: 600 })), ...(await some(['stepsSnow2'], 120, { count: 4, length: 0.45, gap: 0.35, above: 600 }))], STEP - 1)),
  'step.splash': shots(56, ['stepsPuddle', 'stepsSloshing'], async () => alike([...(await some(['stepsPuddle'], 200, { count: 5, length: 0.45, gap: 0.35, above: 700 })), ...(await some(['stepsSloshing'], 200, { count: 4, length: 0.45, gap: 0.35, above: 700 }))], STEP - 1)),
};

/** Makes one sound, writes its file and says what goes into the table. */
async function make(name: string): Promise<{ entry: Entry; size: number }> {
  const q = RECIPES[name]!, file = `${name.replace('.', '-')}.ogg`, size = (f: string) => statSync(join(OUT, f)).size;
  if (q.loop) {
    const own = await q.make(), t = q.done ? own : level(own, -20), n = t[0]!.length, l = Math.round(LEAD * RATE); await encode(join(OUT, file), t.map((x) => Float32Array.from({ length: n + 2 * l }, (_, i) => x[(i - l + n) % n]!)), q.kbps);
    return { entry: { file, loop: +(n / RATE).toFixed(5), channels: t.length, rate: q.rate ?? rateFor(t, true), ...(q.late ? { late: true } : {}) }, size: size(file) };
  }
  const list = await q.make(), channels = list[0]!.length, g = Math.round(GAP * RATE), whole = (gap: number): { x: Take; cuts: number[][] } => { const cuts: number[][] = []; let at = gap; for (const t of list) { cuts.push([+(at / RATE).toFixed(4), +(t[0]!.length / RATE).toFixed(4)]); at += t[0]!.length + gap; } const x = Array.from({ length: channels }, () => new Float32Array(at + 16)); list.forEach((t, i) => t.forEach((y, c) => x[c]!.set(y, Math.round(cuts[i]![0]! * RATE)))); return { x, cuts }; }, rate = rateFor(whole(0).x, false);
  if (q.split) { const f = (i: number) => file.replace('.ogg', `-${i}.ogg`); await Promise.all(list.map((t, i) => encode(join(OUT, f(i)), t.map((x) => { const y = new Float32Array(x.length + 2 * g); y.set(x, g); return y; }), q.kbps))); return { entry: { file, split: true, cuts: list.map((t) => [GAP, +(t[0]!.length / RATE).toFixed(4)]), channels, rate }, size: list.reduce((n, _, i) => n + size(f(i)), 0) }; }
  const { x, cuts } = whole(g); await encode(join(OUT, file), x, q.kbps); return { entry: { file, cuts, channels, rate, ...(q.late ? { late: true } : {}) }, size: size(file) };
}
interface Entry { file: string; channels: number; rate?: number; split?: boolean; late?: boolean; loop?: number; cuts?: number[][] }

const args = process.argv.slice(2), child = args[0] === '--child', only = args.filter((a) => !a.startsWith('--')); mkdirSync(OUT, { recursive: true }); for (const n of only) if (!RECIPES[n]) throw new Error(`no recipe for ${n}`);
if (child) { for (const n of only) console.log(JSON.stringify([n, await make(n)])); process.exit(0); }
// one process for every few sounds: it is a lot of arithmetic
const names = only.length ? only : Object.keys(RECIPES), table: Record<string, Entry> = only.length ? { ...((await import('../../src/audio/takes.ts')).TAKES as unknown as Record<string, Entry>) } : {}, queue = names.slice(); let bytes = 0;
await Promise.all(Array.from({ length: Math.min(6, names.length) }, async () => {
  for (let n = queue.splice(0, 1); n.length; n = queue.splice(0, 2)) {
    const p = Bun.spawn([process.execPath, import.meta.path, '--child', ...n], { stdout: 'pipe', stderr: 'inherit' }), out = (await new Response(p.stdout).text()).trim(); if (await p.exited) throw new Error(`could not make ${n}`);
    for (const l of out.split('\n')) { const [name, { entry, size }] = JSON.parse(l) as [string, { entry: Entry; size: number }]; table[name] = entry; bytes += size; console.log(`${name.padEnd(14)} ${(size / 1e3).toFixed(0).padStart(4)} kB  ${entry.loop ? `loop of ${entry.loop.toFixed(1)} s` : `${entry.cuts!.length} takes`}, ${((entry.rate ?? 44100) / 1e3).toFixed(0)} kHz`); }
  }
}));
console.log(`${(bytes / 1e6).toFixed(2)} MB`);
await Bun.write(join(ROOT, 'src/audio/takes.ts'), `/** Written by tools/audio/build.ts: the recordings in public/audio. A loop has its length, other sounds the start and length of every take, in seconds. */\nexport interface TakeInfo { file: string; channels: number; /** Samples per second to decode it at, where 44100 would only waste memory. */ rate?: number; /** Every take has a file of its own, name-0.ogg and so on: long ones, wanted one at a time. */ split?: boolean; /** Wanted only at some places, bars for instance: not fetched before somebody comes near one. */ late?: boolean; loop?: number; cuts?: readonly (readonly number[])[] }\nexport const LEAD = ${LEAD};\nexport const TAKES = {\n${Object.keys(RECIPES).filter((k) => table[k]).map((k) => `  ${/\W/.test(k) ? `'${k}'` : k}: ${JSON.stringify(table[k]).replace(/"(\w+)":/g, ' $1: ').replace(/"/g, "'").replace(/^\{/, '{').replace(/\}$/, ' }')},`).join('\n')}\n} satisfies Record<string, TakeInfo>;\nexport type SoundName = keyof typeof TAKES;\n`);
const used = new Map<SourceId, string[]>(); for (const [name, q] of Object.entries(RECIPES)) for (const id of q.from) used.set(id, [...(used.get(id) ?? []), name]);
const esc = (s: string) => s.replace(/\|/g, '/').replace(/\s+/g, ' ').trim();
await Bun.write(join(ROOT, 'docs/credits/audio.md'), `# Sound credits\n\nAll sounds in \`public/audio/\` are cut and mixed from recordings that their authors released under\n[CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). CC0 asks for no credit; they get it here with thanks.\nTwenty-four sounds are our own: the engines of the cars that pass by and the hum of slow electric cars (src/audio/engine.ts, which also is the engine of the car you drive), the eight pieces that clubs, bars and rooftop patios play (tools/audio/music.ts), the organ and the rides of the fair (tools/audio/fair.ts), what the guitar players in the street play, the two signals at pedestrian crossings, the cooing of the pigeons, and the\nhelicopter, which is calculated while you play (src/audio/rotor.ts).\n\n| Recording | Author | Source | Used for |\n| --- | --- | --- | --- |\n${[...used].map(([id, names]) => { const s = SOURCES[id]; return `| ${esc(s.title)} | ${esc(s.by)} | ${s.url} | ${[...new Set(names)].join(', ')} |`; }).join('\n')}\n\nRecordings from Freesound were taken from the data set FSD50K (E. Fonseca et al., 2020, https://zenodo.org/records/4060432),\nclip by clip and only where its licence list names CC0.\n\n## Changes\n\n\`tools/audio/\` removes rumble, brings takes from different places to one colour and loudness, weaves loops out of random pieces so\nthat no repeat can be made out, and cuts single steps, calls and bells.\n`);
