/**
 * What a mixing engineer reads off the meters: loudness (ITU-R BS.1770-4, EBU R 128), true peak, octave bands, width, crest.
 * Pure functions on Float32Array channels; they run in a browser and in Bun alike.
 */
export type Channels = readonly Float32Array[];

/** The two filters in front of every loudness meter, for any sample rate. Returns a new array. */
export function kWeighted(x: Float32Array, rate: number): Float32Array {
  const y = new Float32Array(x.length); let b0: number, b1: number, b2: number, a1: number, a2: number;
  { const f = 1681.974450955533, G = 3.999843853973347, Q = 0.7071752369554196, K = Math.tan((Math.PI * f) / rate), Vh = 10 ** (G / 20), Vb = Vh ** 0.4996667741545416, a0 = 1 + K / Q + K * K; b0 = (Vh + (Vb * K) / Q + K * K) / a0; b1 = (2 * (K * K - Vh)) / a0; b2 = (Vh - (Vb * K) / Q + K * K) / a0; a1 = (2 * (K * K - 1)) / a0; a2 = (1 - K / Q + K * K) / a0; }
  { let s1 = 0, s2 = 0; for (let i = 0; i < x.length; i++) { const v = x[i]!, o = b0 * v + s1; s1 = b1 * v - a1 * o + s2; s2 = b2 * v - a2 * o; y[i] = o; } }
  { const f = 38.13547087602444, Q = 0.5003270373238773, K = Math.tan((Math.PI * f) / rate), a0 = 1 + K / Q + K * K, c1 = (2 * (K * K - 1)) / a0, c2 = (1 - K / Q + K * K) / a0; let s1 = 0, s2 = 0; for (let i = 0; i < y.length; i++) { const v = y[i]!, o = v + s1; s1 = -2 * v - c1 * o + s2; s2 = v - c2 * o; y[i] = o; } }
  return y;
}

export interface Loudness { /** Whole piece, LUFS. */ integrated: number; /** Loudest 0.4 s and 3 s. */ momentary: number; short: number; /** Loudness range, LU. */ range: number; /** Every 0.1 s, windows of 0.4 s. */ curve: number[] }
export function loudness(ch: Channels, rate: number): Loudness {
  const h = Math.round(rate * 0.1), n = Math.floor(ch[0]!.length / h), e = new Float64Array(n); for (const c of ch) { const y = kWeighted(c, rate); for (let k = 0; k < n; k++) { let s = 0; for (let i = k * h; i < (k + 1) * h; i++) s += y[i]! * y[i]!; e[k] = e[k]! + s / h; } }
  const win = (w: number): number[] => { const o: number[] = []; for (let k = 0; k + w <= n; k++) { let s = 0; for (let i = k; i < k + w; i++) s += e[i]!; o.push(s / w); } return o; }, lu = (p: number) => -0.691 + 10 * Math.log10(p + 1e-12);
  const m = win(4), s = win(30), mean = (a: number[]) => a.reduce((x, y) => x + y, 0) / Math.max(1, a.length), gate = (a: number[], rel: number) => { const b = a.filter((p) => lu(p) > -70), t = lu(mean(b)) - rel; return b.filter((p) => lu(p) > t); };
  const r = gate(s, 20).map(lu).sort((a, b) => a - b), at = (q: number) => r[Math.min(r.length - 1, Math.floor(q * r.length))] ?? -70;
  return { integrated: lu(mean(gate(m, 10))), momentary: lu(Math.max(0, ...m)), short: lu(Math.max(0, ...s)), range: r.length ? at(0.95) - at(0.1) : 0, curve: m.map(lu) };
}

/** Peak between the samples: four times oversampled, dBTP. */
const TAPS = 12, PHASES = 4, SINC = Array.from({ length: PHASES }, (_, p) => Float64Array.from({ length: 2 * TAPS }, (_, i) => { const t = i - TAPS + 1 - p / PHASES; return (t ? Math.sin(Math.PI * t) / (Math.PI * t) : 1) * (0.5 + 0.5 * Math.cos((Math.PI * t) / TAPS)); }));
export function truePeak(ch: Channels): number {
  let top = 0; for (const x of ch) for (let i = 0; i < x.length; i++) { const v = Math.abs(x[i]!); if (v > top) top = v; }
  const near = top * 0.6; for (const x of ch) for (let i = TAPS; i < x.length - TAPS; i++) { if (Math.abs(x[i]!) < near && Math.abs(x[i + 1]!) < near) continue; for (let p = 1; p < PHASES; p++) { const f = SINC[p]!; let s = 0; for (let k = 0; k < 2 * TAPS; k++) s += f[k]! * x[i + k - TAPS + 1]!; s = Math.abs(s); if (s > top) top = s; } }
  return 20 * Math.log10(top + 1e-9);
}
export const crest = (ch: Channels): number => { let p = 0, e = 0, n = 0; for (const x of ch) for (let i = 0; i < x.length; i++) { const v = x[i]!; p = Math.max(p, Math.abs(v)); e += v * v; n++; } return 20 * Math.log10(p / Math.sqrt(e / n + 1e-18) + 1e-9); };
/** Level of the sum of both channels, and of their difference, as a share: 0 mono, 1 as much difference as sum; and how alike the ears are, -1..1. */
export function stereo([l, r]: Channels): { width: number; alike: number } { if (!r) return { width: 0, alike: 1 }; let m = 0, s = 0, c = 0, a = 0, b = 0; for (let i = 0; i < l!.length; i++) { const x = l![i]!, y = r[i]!; m += (x + y) ** 2; s += (x - y) ** 2; c += x * y; a += x * x; b += y * y; } return { width: Math.sqrt(s / (m + 1e-12)), alike: c / Math.sqrt(a * b + 1e-18) }; }

function fft(re: Float64Array, im: Float64Array): void {
  const n = re.length; for (let i = 1, j = 0; i < n; i++) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { let t = re[i]!; re[i] = re[j]!; re[j] = t; t = im[i]!; im[i] = im[j]!; im[j] = t; } }
  for (let s = 2; s <= n; s <<= 1) { const h = s >> 1, a = (-2 * Math.PI) / s; for (let k = 0; k < h; k++) { const c = Math.cos(a * k), d = Math.sin(a * k); for (let i = k; i < n; i += s) { const p = i + h, x = re[p]! * c - im[p]! * d, y = re[p]! * d + im[p]! * c; re[p] = re[i]! - x; im[p] = im[i]! - y; re[i] = re[i]! + x; im[i] = im[i]! + y; } } }
}
const WIN = 4096, HANN = Float64Array.from({ length: WIN }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / WIN));
/** Mean power spectrum, dB per bin. */
export function spectrum(ch: Channels, _rate: number): Float64Array {
  const out = new Float64Array(WIN / 2 + 1), re = new Float64Array(WIN), im = new Float64Array(WIN); let n = 0;
  for (const x of ch) for (let a = 0; a + WIN <= x.length; a += WIN / 2) { n++; for (let i = 0; i < WIN; i++) { re[i] = x[a + i]! * HANN[i]!; im[i] = 0; } fft(re, im); for (let k = 0; k <= WIN / 2; k++) out[k] = out[k]! + re[k]! ** 2 + im[k]! ** 2; }
  return out.map((v) => 10 * Math.log10(v / Math.max(1, n) / (WIN * WIN * 0.375 * 0.25) + 1e-14));
}
/** Octaves around these frequencies. */
export const OCTAVES = [63, 125, 250, 500, 1000, 2000, 4000, 8000, 16000];
/** Level per octave, dBFS (a full-scale sine is −3). */
export function octaves(ch: Channels, rate: number): number[] {
  const s = spectrum(ch, rate), hz = rate / WIN; return OCTAVES.map((f) => { let e = 0; for (let k = Math.max(1, Math.round((f / Math.SQRT2) / hz)); k < Math.min(s.length, Math.round((f * Math.SQRT2) / hz)); k++) e += 10 ** (s[k]! / 10); return 10 * Math.log10(e + 1e-14); });
}
/** Narrow peaks that stick out of their surroundings (a third of an octave either side) by more than `over` dB: whistles and hums. */
export function tones(ch: Channels, rate: number, over = 9): [number, number][] {
  const s = spectrum(ch, rate), hz = rate / WIN, out: [number, number][] = []; for (let k = Math.round(80 / hz); k < s.length - 4; k++) { if (s[k]! < s[k - 1]! || s[k]! < s[k + 1]!) continue; const w = Math.max(6, Math.round(k * 0.23)), side: number[] = []; for (let i = k - w; i <= k + w; i++) if (Math.abs(i - k) > 2 && i > 0 && i < s.length) side.push(s[i]!); const med = side.sort((a, b) => a - b)[side.length >> 1]!, top = 10 * Math.log10(10 ** (s[k - 1]! / 10) + 10 ** (s[k]! / 10) + 10 ** (s[k + 1]! / 10)) - 10 * Math.log10(3); if (top - med > over) out.push([k * hz, top - med]); }
  return out.sort((a, b) => b[1] - a[1]).slice(0, 8);
}
/** How strongly a sound repeats itself, 0..1, and after how many seconds; looks at the course of its loudness in bands between `lo` and `hi` seconds. */
export function repeats(x: Float32Array, rate: number, lo: number, hi: number): [number, number] {
  const h = Math.round(rate * 0.02), n = Math.floor(x.length / h), f = new Float64Array(n); let y = 0; for (let k = 0; k < n; k++) { let e = 0; for (let i = k * h; i < (k + 1) * h; i++) { y += (x[i]! - y) * 0.3; const v = x[i]! - y; e += v * v; } f[k] = Math.log(e / h + 1e-10); } const m = f.reduce((a, b) => a + b, 0) / n; let top = 0, at = 0;
  for (let k = Math.round(lo / 0.02); k < Math.min(n * 0.7, hi / 0.02); k++) { let s = 0, a = 0, b = 0; for (let i = 0; i + k < n; i++) { const p = f[i]! - m, q = f[i + k]! - m; s += p * q; a += p * p; b += q * q; } const r = s / Math.sqrt(a * b + 1e-12); if (r > top) { top = r; at = k * 0.02; } }
  return [top, at];
}
/**
 * Can a sound be made out in what else is going on? For every moment (46 ms) at which it is within 12 dB of its loudest, the octave between
 * 250 Hz and 8 kHz in which it sticks out most: by how many dB in the middle of all these moments, and for all but the worst fifth.
 */
export function stands(ch: Channels, all: Channels, rate: number): { usual: number; worst: number } {
  const N = 2048, hann = Float64Array.from({ length: N }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / N)), re = new Float64Array(N), im = new Float64Array(N), bands = [250, 500, 1000, 2000, 4000, 8000], n = Math.floor((ch[0]!.length - N) / N), top: number[] = [], out: number[] = [];
  const power = (f: (i: number) => number): number[] => { for (let i = 0; i < N; i++) { re[i] = f(i) * hann[i]!; im[i] = 0; } fft(re, im); return bands.map((b) => { let e = 1e-12; for (let k = Math.round((b / Math.SQRT2 / rate) * N); k < Math.min(N / 2, Math.round(((b * Math.SQRT2) / rate) * N)); k++) e += re[k]! ** 2 + im[k]! ** 2; return e; }); };
  for (let a = 0; a < n; a++) { let e = 0; for (const x of ch) for (let i = 0; i < N; i++) e += x[a * N + i]! ** 2; top.push(e); } const loud = Math.max(...top) * 10 ** -1.2;
  for (let a = 0; a < n; a++) { if (top[a]! < loud) continue; const own = power((i) => (ch[0]![a * N + i]! + ch[1]![a * N + i]!) / 2), rest = power((i) => (all[0]![a * N + i]! + all[1]![a * N + i]! - ch[0]![a * N + i]! - ch[1]![a * N + i]!) / 2); out.push(Math.max(...own.map((v, k) => 10 * Math.log10(v / rest[k]!)))); }
  out.sort((a, b) => a - b); return { usual: out[out.length >> 1] ?? 0, worst: out[Math.floor(out.length * 0.2)] ?? 0 };
}
