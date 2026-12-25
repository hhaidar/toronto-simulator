/** Small signal tools for building the sounds: decoding, equalising, endless textures out of several takes, single hits, encoding. */
import { rng } from '../../src/core/geo.ts';

export const RATE = 48000;
export type Mono = Float32Array;
/** One or two channels of equal length. */
export type Take = Mono[];

export async function decode(file: string, channels: 1 | 2, from = 0, to = 0): Promise<Take> {
  const p = Bun.spawn(['ffmpeg', '-v', 'error', '-i', file, ...(from ? ['-ss', String(from)] : []), ...(to ? ['-to', String(to)] : []), '-f', 'f32le', '-ac', String(channels), '-ar', String(RATE), '-'], { stdout: 'pipe', stderr: 'inherit' });
  const raw = new Float32Array(await new Response(p.stdout).arrayBuffer()), n = Math.floor(raw.length / channels); if ((await p.exited) || !n) throw new Error(`could not read ${file}`);
  return Array.from({ length: channels }, (_, c) => Float32Array.from({ length: n }, (_, i) => raw[i * channels + c]!));
}
export async function encode(file: string, t: Take, kbps: number): Promise<void> {
  const n = t[0]!.length, c = t.length, raw = new Float32Array(n * c); for (let i = 0; i < n; i++) for (let k = 0; k < c; k++) raw[i * c + k] = t[k]![i]!;
  const p = Bun.spawn(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', String(RATE), '-ac', String(c), '-i', '-', '-map_metadata', '-1', '-fflags', '+bitexact', '-flags:a', '+bitexact', '-c:a', 'libopus', '-b:a', `${kbps}k`, '-application', 'audio', file], { stdin: 'pipe', stderr: 'inherit' });
  p.stdin.write(new Uint8Array(raw.buffer)); p.stdin.end(); if (await p.exited) throw new Error(`could not write ${file}`);
}

function fft(re: Float64Array, im: Float64Array): void {
  const n = re.length; for (let i = 1, j = 0; i < n; i++) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { let t = re[i]!; re[i] = re[j]!; re[j] = t; t = im[i]!; im[i] = im[j]!; im[j] = t; } }
  for (let s = 2; s <= n; s <<= 1) { const h = s >> 1, a = (-2 * Math.PI) / s; for (let k = 0; k < h; k++) { const c = Math.cos(a * k), d = Math.sin(a * k); for (let i = k; i < n; i += s) { const p = i + h, x = re[p]! * c - im[p]! * d, y = re[p]! * d + im[p]! * c; re[p] = re[i]! - x; im[p] = im[i]! - y; re[i] = re[i]! + x; im[i] = im[i]! + y; } } }
}
const WIN = 4096, HOP = WIN / 4, HANN = Float64Array.from({ length: WIN }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / WIN));

/** Equaliser without phase shift: `gain` as a factor for each frequency. */
export function shape(x: Mono, gain: (hz: number) => number): Mono {
  const g = Float64Array.from({ length: WIN / 2 + 1 }, (_, k) => gain((k * RATE) / WIN)), out = new Float32Array(x.length), re = new Float64Array(WIN), im = new Float64Array(WIN);
  for (let a = -WIN + HOP; a < x.length; a += HOP) {
    for (let i = 0; i < WIN; i++) { re[i] = (x[a + i] ?? 0) * HANN[i]!; im[i] = 0; } fft(re, im);
    for (let k = 0; k <= WIN / 2; k++) { re[k] = re[k]! * g[k]!; im[k] = im[k]! * g[k]!; if (k && k < WIN / 2) { re[WIN - k] = re[k]!; im[WIN - k] = -im[k]!; } }
    for (let i = 0; i < WIN; i++) im[i] = -im[i]!; fft(re, im); for (let i = Math.max(0, -a); i < WIN && a + i < x.length; i++) out[a + i] = out[a + i]! + (re[i]! * HANN[i]!) / (WIN * 1.5);
  }
  return out;
}
/** The same recording played faster (k > 1) and so higher, or slower. */
export function bend(x: Mono, k: number): Mono { const n = Math.floor((x.length - 3) / k); return Float32Array.from({ length: n }, (_, i) => { const p = 1 + i * k, j = Math.floor(p), t = p - j, a = x[j - 1]!, b = x[j]!, c = x[j + 1] ?? 0, d = x[j + 2] ?? 0; return b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a))); }); }
/** Holds single tones down to `times` the noise around them: what is left of a squeal is the rubbing below it. */
export function toneless(x: Mono, times = 2): Mono {
  const out = new Float32Array(x.length), re = new Float64Array(WIN), im = new Float64Array(WIN), m = new Float64Array(WIN / 2 + 1), side: number[] = [];
  for (let a = -WIN + HOP; a < x.length; a += HOP) {
    for (let i = 0; i < WIN; i++) { re[i] = (x[a + i] ?? 0) * HANN[i]!; im[i] = 0; } fft(re, im); for (let k = 0; k <= WIN / 2; k++) m[k] = Math.hypot(re[k]!, im[k]!);
    for (let k = 0; k <= WIN / 2; k++) { side.length = 0; for (let i = Math.max(0, k - 24); i <= Math.min(WIN / 2, k + 24); i++) side.push(m[i]!); side.sort((p, q) => p - q); const g = Math.min(1, (times * side[side.length >> 1]!) / (m[k]! + 1e-12)); re[k] = re[k]! * g; im[k] = im[k]! * g; if (k && k < WIN / 2) { re[WIN - k] = re[k]!; im[WIN - k] = -im[k]!; } }
    for (let i = 0; i < WIN; i++) im[i] = -im[i]!; fft(re, im); for (let i = Math.max(0, -a); i < WIN && a + i < x.length; i++) out[a + i] = out[a + i]! + (re[i]! * HANN[i]!) / (WIN * 1.5);
  }
  return out;
}
const slope = (hz: number, f: number, order: number): number => 1 / Math.sqrt(1 + (f / Math.max(1e-3, hz)) ** (2 * order));
export const highpass = (x: Mono, f: number, order = 3): Mono => shape(x, (hz) => slope(hz, f, order));
export const lowpass = (x: Mono, f: number, order = 2): Mono => shape(x, (hz) => 1 / Math.sqrt(1 + (hz / f) ** (2 * order)));

/** Level in dB in bands a third of an octave wide, from 40 Hz up. */
export const BANDS = Array.from({ length: 28 }, (_, i) => 40 * 2 ** (i / 3));
export function spectrum(x: Mono): number[] {
  const sum = new Float64Array(BANDS.length), re = new Float64Array(WIN), im = new Float64Array(WIN); let n = 0;
  for (let a = 0; a + WIN <= Math.max(x.length, WIN); a += WIN / 2) { n++; for (let i = 0; i < WIN; i++) { re[i] = (x[a + i] ?? 0) * HANN[i]!; im[i] = 0; } fft(re, im); for (let k = 2; k < WIN / 2; k++) { const b = Math.round(3 * Math.log2((k * RATE) / WIN / 40)); if (b >= 0 && b < sum.length) sum[b] = sum[b]! + re[k]! ** 2 + im[k]! ** 2; } }
  return [...sum].map((v) => 10 * Math.log10(v / n / (WIN * WIN * 0.1875) + 1e-12));
}
/** Gives a recording the colour of another one, within `limit` dB, so that takes from different places fit together. */
export function match(x: Mono, want: number[], limit = 9): Mono {
  const have = spectrum(x), mean = (v: number[]) => v.slice(3, 22).reduce((a, b) => a + b, 0) / 19, off = mean(want) - mean(have), d = have.map((h, i) => Math.max(-limit, Math.min(limit, want[i]! - h - off)));
  const s = d.map((_, i) => (d[Math.max(0, i - 1)]! + 2 * d[i]! + d[Math.min(d.length - 1, i + 1)]!) / 4); return shape(x, (hz) => { const b = Math.max(0, Math.min(s.length - 1.001, 3 * Math.log2(Math.max(40, hz) / 40))), i = Math.floor(b), t = b - i; return 10 ** ((s[i]! * (1 - t) + s[i + 1]! * t + off) / 20); });
}

export const rms = (x: Mono, a = 0, b = x.length): number => { let e = 0; for (let i = a; i < b; i++) e += x[i]! ** 2; return Math.sqrt(e / Math.max(1, b - a)); };
export const peak = (t: Take): number => t.reduce((p, x) => { for (let i = 0; i < x.length; i++) p = Math.max(p, Math.abs(x[i]!)); return p; }, 0);
export const scale = (t: Take, k: number): Take => t.map((x) => x.map((v) => v * k));
/** To a loudness in dB, with peaks bent softly below full scale. */
export function level(t: Take, dB: number): Take { const e = Math.sqrt(t.reduce((s, x) => s + rms(x) ** 2, 0) / t.length), k = 10 ** (dB / 20) / (e || 1); return t.map((x) => x.map((v) => { const y = v * k, a = Math.abs(y); return a < 0.6 ? y : Math.sign(y) * (0.6 + 0.35 * Math.tanh((a - 0.6) / 0.35)); })); }
/** Evens out slow changes of loudness: 1 removes them, 0 keeps them. */
export function steady(t: Take, amount: number, seconds = 0.8): Take {
  const n = t[0]!.length, w = Math.round(seconds * RATE), hop = w >> 2, env: number[] = []; for (let a = 0; a < n + hop; a += hop) env.push(Math.sqrt(t.reduce((s, x) => s + rms(x, Math.max(0, a - (w >> 1)), Math.min(n, a + (w >> 1))) ** 2, 0) / t.length) + 1e-6);
  const mid = env.slice().sort((a, b) => a - b)[env.length >> 1]!, g = env.map((e) => (mid / e) ** amount); return t.map((x) => x.map((v, i) => { const p = i / hop, k = Math.floor(p), f = p - k; return v * (g[k]! * (1 - f) + (g[k + 1] ?? g[k]!) * f); }));
}

export interface Weave { /** Shortest and longest piece, seconds. */ piece?: [number, number]; /** Seconds over which one piece turns into the next. */ blend?: number; seed?: number; /** Share both ears have in common: 0 none … 1 all. Only for takes with one channel. */ shared?: number; channels?: 1 | 2; /** How far pieces are brought to one loudness. */ even?: number; /** Stay clear of moments that stick out by more than this many dB: they give a repeat away. */ calm?: number }
/** An endless sound: random pieces of all takes, each turning into the next, the last into the first. Every ear gets pieces of its own, which is what being in the middle of it sounds like. */
export function weave(takes: Take[], seconds: number, { piece = [3, 6], blend = 1, seed = 1, shared = 0.4, channels = 2, even = 0.8, calm = 9 }: Weave = {}): Take {
  const r = rng(seed), n = Math.round(seconds * RATE), f = Math.round(blend * RATE), two = takes[0]!.length === 2, runs = two || channels === 1 ? 1 : 2, all: Take = [], common = takes.reduce((s, t) => s + rms(t[0]!), 0) / takes.length;
  const W = Math.round(0.02 * RATE), bangs = takes.map(([x]) => [x!, highpass(x!, 3000)].flatMap((y, k) => { const e: number[] = []; for (let a = 0; a + W < y.length; a += W) e.push(rms(y, a, a + W)); const top = e.slice().sort((p, q) => p - q)[e.length >> 1]! * 10 ** ((calm + 4 * k) / 20); return e.flatMap((v, i) => (v > top ? [i * W] : [])); })); // (once more for the treble alone: a clinking glass)
  for (let run = 0; run < runs; run++) {
    const out = Array.from({ length: two ? 2 : 1 }, () => new Float32Array(n)), count = Math.max(2, Math.round(seconds / ((piece[0] + piece[1]) / 2))), cuts = Array.from({ length: count }, () => piece[0] + r() * (piece[1] - piece[0])), sum = cuts.reduce((a, b) => a + b, 0), used: [number, number][] = []; let at = 0;
    for (let c = 0; c < count; c++) {
      const len = c === count - 1 ? n - at : Math.round((cuts[c]! / sum) * n), full = len + f; let best = 0, from = 0, score = -Infinity;
      for (let tries = 0; tries < 60; tries++) { // a place that has not been used yet
        let k = Math.floor(r() * takes.length); const room = takes[k]![0]!.length - full; if (room < 0) continue; const a = Math.floor(r() * room); let far = 1e9; for (const [kk, aa] of used) if (kk === k) far = Math.min(far, Math.abs(aa - a)); if (used.at(-1)?.[0] === k) far *= 0.6; far = Math.min(far, 12 * RATE) - 3 * RATE * Math.min(9, bangs[k]!.filter((q) => q >= a && q < a + full).length); if (far > score) { score = far; best = k; from = a; }
      }
      if (score === -Infinity) throw new Error(`no take is ${(full / RATE).toFixed(1)} s long`); used.push([best, from]); const t = takes[best]!, loud = Math.sqrt(t.reduce((s, x) => s + rms(x, from, from + full) ** 2, 0) / t.length), g = (common / (loud + 1e-9)) ** even;
      t.forEach((x, ch) => { const o = out[ch]!; for (let i = 0; i < full; i++) { const w = i < f ? Math.sin((i / f) * (Math.PI / 2)) : i >= len ? Math.cos(((i - len) / f) * (Math.PI / 2)) : 1, j = (at + i) % n; o[j] = o[j]! + x[from + i]! * w * g; } }); at += len;
    }
    all.push(...out);
  }
  if (all.length < 2 || two) return all; const a = Math.asin(Math.min(1, shared)) / 2, c = Math.cos(a), s = Math.sin(a), [l, q] = all as [Mono, Mono]; return [l.map((v, i) => v * c + q[i]! * s), q.map((v, i) => v * c + l[i]! * s)];
}

export interface Hits { count: number; /** Seconds kept from the start of the hit. */ length: number; /** Smallest distance between two, seconds. */ gap: number; /** Dies away over this share of the end. */ tail?: number; pre?: number; /** Listen for hits above this frequency only. */ above?: number }
/** Finds separate short sounds (a step, a call) and cuts the cleanest ones out. */
export function hits(x: Mono, { count, length, gap, tail = 0.5, pre = 0.012, above = 0 }: Hits): Mono[] {
  const h = Math.round(0.004 * RATE), y = above ? highpass(x, above) : x, env: number[] = []; for (let a = 0; a + h <= y.length; a += h) env.push(rms(y, a, a + h));
  const sorted = env.slice().sort((a, b) => a - b), floor = sorted[Math.floor(sorted.length * 0.2)]! + 1e-7, G = Math.round(gap / 0.004), L = Math.round(length / 0.004), found: { at: number; top: number; clean: number }[] = [];
  for (let i = 2; i < env.length - 4; i++) { let top = true; for (let k = Math.max(0, i - G); k <= Math.min(env.length - 1, i + G); k++) if (env[k]! > env[i]!) { top = false; break; } if (!top || env[i]! < floor * 4) continue; let s = i; while (s > 0 && i - s < 25 && env[s]! > env[i]! * 0.12) s--; if ((s + L) * h > x.length) continue; const before = Math.max(...env.slice(Math.max(0, s - 12), s + 1), floor); found.push({ at: s, top: env[i]!, clean: env[i]! / before }); }
  const loud = found.map((q) => q.top).sort((a, b) => a - b)[found.length >> 1] ?? 1;
  return found.filter((q) => q.top > loud * 0.4).sort((a, b) => b.clean * Math.min(1, b.top / loud) - a.clean * Math.min(1, a.top / loud)).slice(0, count).sort((a, b) => a.at - b.at).map((q) => cut(x, (q.at * h) / RATE - pre, length + pre, 0.004, length * tail));
}
/** A piece with soft edges. */
export function cut(x: Mono, from: number, length: number, fadeIn = 0.005, fadeOut = 0.1): Mono {
  const a = Math.round(from * RATE), n = Math.round(length * RATE), i1 = fadeIn * RATE, o1 = fadeOut * RATE; return Float32Array.from({ length: n }, (_, i) => (x[a + i] ?? 0) * Math.min(1, i / i1) * (i > n - o1 ? (0.5 + 0.5 * Math.cos((Math.PI * (i - n + o1)) / o1)) : 1));
}
/** Two ears from one: each hears it through slightly different, very short reflections. */
export function spread(x: Mono, seed = 1, seconds = 0.028, amount = 0.5): Take {
  const r = rng(seed); return [0, 1].map(() => { const taps = Array.from({ length: 14 }, () => [Math.floor(r() * seconds * RATE) + 30, (r() < 0.5 ? -1 : 1) * amount * (0.3 + 0.5 * r())] as const), k = 1 / Math.sqrt(1 + taps.reduce((s, [, g]) => s + g * g, 0)); return x.map((v, i) => { let s = v; for (const [d, g] of taps) if (i >= d) s += x[i - d]! * g * Math.exp(-d / (seconds * RATE)); return s * k; }); });
}
