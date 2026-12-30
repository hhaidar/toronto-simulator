/**
 * Voices and effects for the music of the trailer: all of it arithmetic, no recording and no sample. Chance comes from a seeded row of numbers, so the piece is the same every time it is made.
 * Places in the piece are samples, lengths seconds, pitches hertz. A voice is a function of the time since its note began; an effect takes two ears and gives back two.
 */
import { Filter, type Pair, saw } from '../audio/music.ts';
import { RATE } from './beats.ts';

export type Rnd = () => number; export type Voice = (t: number) => number;
const TAU = 2 * Math.PI; export const hz = (midi: number): number => 440 * 2 ** ((midi - 69) / 12), sin = (turns: number): number => Math.sin(TAU * turns), dB = (v: number): number => 10 ** (v / 20);
const hiss = (r: Rnd): number => r() * 2 - 1, cents = (c: number): number => 2 ** (c / 1200);

/** From `at` on whatever began before dies away within `fade` samples, and it stays quiet until `until`; `rest`: how much of the echo is left meanwhile. */
export interface Stop { at: number; fade: number; until: number; rest: number }
/** Two ears as long as the piece, into which notes are laid. No note sounds beyond a stop. */
export class Track {
  readonly ears: Pair; constructor(readonly n: number, readonly stops: readonly Stop[] = []) { this.ears = [new Float32Array(n), new Float32Array(n)]; }
  /** Adds a sound of so many seconds. Its last 6 ms fade, so that nothing ends with a click. */
  add(at: number, seconds: number, pan: number, gain: number, f: Voice): void {
    let len = Math.min(Math.round(seconds * RATE), this.n - at), fade = 288; for (const s of this.stops) if (s.at > at) { if (s.at + s.fade - at < len) { len = s.at + s.fade - at; fade = s.fade; } break; }
    const a = ((Math.max(-1, Math.min(1, pan)) + 1) * Math.PI) / 4, l = gain * Math.cos(a) * Math.SQRT2, q = gain * Math.sin(a) * Math.SQRT2, [L, R] = this.ears;
    for (let i = Math.max(0, -at); i < len; i++) { const v = f(i / RATE) * (len - i < fade ? 0.5 - 0.5 * Math.cos((Math.PI * (len - i)) / fade) : 1), j = at + i; L[j] = L[j]! + v * l; R[j] = R[j]! + v * q; }
  }
}

// ---- drums
/** Several hands that do not quite meet, and the room they stand in. Another chance for each ear. */
export const clap = (r: Rnd): Voice => {
  const f = new Filter(), g = new Filter(), h = new Filter(), when = [0, 0.0085 + 0.002 * r(), 0.0175 + 0.003 * r(), 0.026 + 0.003 * r()], last = when[3]!;
  return (t) => { let e = 0; for (const w of when) if (t >= w) e = Math.max(e, Math.min(1, (t - w) / 0.0006) * Math.exp(-(t - w) / (w === last ? 0.016 : 0.0042))); if (t > last) e += 0.3 * Math.exp(-(t - last) / 0.062); const n = hiss(r); return (f.run(n, 1240, 1.5).band * 1.5 + 0.5 * h.run(g.run(n, 2500, 0.7).high, 7200, 0.6).low) * e; };
};
/** A stick across the rim: three short tones of wood and the knock of the stick itself. */
export const rim = (r: Rnd, k = 1): Voice => { const f = new Filter(), g = new Filter(); return (t) => (0.8 * sin(1661 * k * t) * Math.exp(-t / 0.0085) + 0.6 * sin(2510 * k * t + 0.2) * Math.exp(-t / 0.0055) + 0.4 * sin(466 * k * t) * Math.exp(-t / 0.013) + 0.6 * f.run(hiss(r), 3500, 1.3).band * Math.exp(-t / 0.0035) + 0.25 * g.run(hiss(r), 6500, 0.8).band * Math.exp(-t / 0.0016)) * Math.min(1, t / 0.0008); };

// ---- chords
/** Bowed, or so it seems: saws a little out of tune, three for each ear, each drifting on its own, behind a filter that `cut` moves; in the middle a plain tone that holds them together. */
export function pad(to: Track, at: number, seconds: number, f: number, gain: number, cut: (sample: number) => number, r: Rnd, rise = 0.35, fall = 0.55): void {
  const e = (t: number): number => (t < rise ? 0.5 - 0.5 * Math.cos((Math.PI * t) / rise) : 1) * (t > seconds ? 0.5 + 0.5 * Math.cos(Math.PI * Math.min(1, (t - seconds) / fall)) : 1);
  for (const [side, tune] of [[-1, [-11, -3.5, 6.5]], [1, [-6.5, 3, 10.5]]] as const) {
    const p = tune.map(() => r()), d = tune.map((c) => (f * cents(c)) / RATE), w = tune.map(() => 0.11 + 0.2 * r()), o = tune.map(() => r()), a = new Filter(), b = new Filter(); let c = 0, k = 0;
    to.add(at, seconds + fall, side, gain * 0.5, (t) => { if (k++ % 32 === 0) c = cut(at + k); let x = 0; for (let i = 0; i < 3; i++) { p[i] = p[i]! + d[i]! * (1 + 0.0011 * sin(w[i]! * t + o[i]!)); x += saw(p[i]!, d[i]!); } return b.run(a.run(x * 0.5, c, 0.6).low, c, 0.85).low * e(t); });
  }
  to.add(at, seconds + fall, 0, gain * 0.3, (t) => sin(f * t) * e(t));
}
/** An electric piano as it works: a thin bar of steel swings before a magnet, and what one hears is how fast the field changes: round when it is played softly, with a bark when it is not. */
export const keys = (f: number, hold: number, touch: number): Voice => {
  const a = 0.07 + 0.34 * touch, ring = 2.4 * (200 / f) ** 0.5, ting = 0.14 * (300 / f) ** 0.4, b = 0.002 + 0.017 * touch * touch, off = 0.26, w = 0.62, k = 0.55 / a ** 0.45;
  return (t) => { const e = 0.32 * Math.exp(-t / (ring * 0.16)) + 0.68 * Math.exp(-t / ring), s = b * Math.exp(-t / ting), x = a * e * sin(f * t) + s * sin(6.27 * f * t), v = a * e * Math.cos(TAU * f * t) + 6.27 * s * Math.cos(TAU * 6.27 * f * t), u = (x + off) / w, q = 1 + u * u; return ((2 * u) / (q * q)) * v * k * 2.4 * (t < 0.0025 ? 0.5 - 0.5 * Math.cos((Math.PI * t) / 0.0025) : 1) * (t > hold ? Math.exp(-(t - hold) / 0.075) : 1); };
};

// ---- what sings
/** Where the throat rings for each vowel: hertz, width, dB. */
const VOWEL = {
  a: [[880, 110, 0], [1290, 130, -4], [2850, 190, -17], [3900, 260, -22], [4950, 330, -30]], o: [[520, 90, 0], [880, 110, -5], [2750, 180, -24], [3800, 260, -27], [4900, 330, -36]], u: [[390, 80, 0], [800, 110, -11], [2700, 180, -30], [3700, 260, -33], [4900, 330, -42]],
  e: [[610, 95, 0], [2150, 150, -9], [2980, 200, -14], [4000, 270, -22], [5000, 330, -30]], i: [[340, 75, 0], [2650, 160, -13], [3250, 210, -15], [4200, 280, -22], [5050, 340, -30]],
} as const;
export type Vowel = keyof typeof VOWEL;

// ---- in between
/** A tone that falls ever faster, like whatever has been let go of: from `high` to `low` within so many seconds, with a flutter in it. */
export function falling(r: Rnd, high: number, low: number, seconds: number): Voice { const a = new Filter(), b = new Filter(); let p = 0; return (t) => { const u = Math.min(1, t / seconds), f = high * (low / high) ** (0.12 * u + 0.88 * u ** 2.1) * cents(24 * (0.4 + 0.6 * u) * sin((5.2 + 2.6 * u) * t)); p += f / RATE; return (sin(p) + 0.2 * sin(2 * p) + 0.09 * sin(3 * p) + 0.16 * a.run(hiss(r), f, 6).band + 0.03 * b.run(hiss(r), 3000, 0.7).band) * Math.min(1, t / 0.05) * (0.72 + 0.28 * u) * Math.min(1, Math.max(0, seconds - t) / 0.007); }; }
/** Wind through a gap that opens or closes: from one height to another, as loud as `loud` says (0 to 1 over its length). */
export const wind = (r: Rnd, seconds: number, from: number, to: number, loud: (u: number) => number, narrow = 1.1): Voice => { const f = new Filter(), g = new Filter(); return (t) => { const u = Math.min(1, t / seconds), c = from * (to / from) ** u; return g.run(f.run(hiss(r), c, narrow).band, Math.min(16000, c * 2.4), 0.6).low * loud(u); }; };
/** Something large sets down, far away: only felt. */
export const boom = (f = 41, ring = 0.55): Voice => (t) => Math.tanh(1.3 * sin(f * t + 1.5 * (1 - Math.exp(-t / 0.06)))) * Math.exp(-t / ring) * Math.min(1, t / 0.004);

// ---- effects
/** A row of samples that remembers. */
class Line { private readonly b: Float32Array; private readonly m: number; private i = 0; constructor(n: number) { let s = 2; while (s < n + 4) s *= 2; this.b = new Float32Array(s); this.m = s - 1; } at(d: number): number { return this.b[(this.i - d) & this.m]!; } between(d: number): number { const k = Math.floor(d), t = d - k; return this.at(k) * (1 - t) + this.at(k + 1) * t; } put(v: number): void { this.b[this.i & this.m] = v; this.i++; } clear(): void { this.b.fill(0); } }
/** A plate of steel: two rows of delays that feed each other, after Jon Dattorro's paper of 1997; two of them sway, so that nothing rings. At the samples in `cuts` it is emptied. */
export function plate(x: Pair, { seconds = 1.8, dull = 5200, before = 0.016, size = 1, cuts = [] as readonly number[] } = {}): Pair {
  const n = x[0].length, out: Pair = [new Float32Array(n), new Float32Array(n)], s = (RATE / 29761) * size, L = (d: number): number => Math.round(d * s), back = 10 ** ((-0.54 * size) / seconds), spread = Math.max(0.25, Math.min(0.5, back + 0.15)), k = 1 - Math.exp((-TAU * dull) / RATE), early = 1 - Math.exp((-TAU * 9500) / RATE), pre = Math.round(before * RATE);
  const inD = [142, 107, 379, 277].map(L), inG = [0.75, 0.75, 0.625, 0.625], inL = inD.map((d) => new Line(d)), swayD = [L(672), L(908)], swayL = swayD.map((d) => new Line(d + 64)), longD = [L(4453), L(4217)], longL = longD.map((d) => new Line(d)), midD = [L(1800), L(2656)], midL = midD.map((d) => new Line(d)), endD = [L(3720), L(3163)], endL = endD.map((d) => new Line(d)), low = [0, 0];
  const T = [[266, 2974, 1913, 1996, 1990, 187, 1066], [353, 3627, 1228, 2673, 2111, 335, 121]].map((q) => q.map(L)), all = [...inL, ...swayL, ...longL, ...midL, ...endL], stops = new Set(cuts.map((c) => c + pre)); let soft = 0;
  for (let i = 0; i < n; i++) {
    if (stops.has(i)) { for (const l of all) l.clear(); low[0] = low[1] = soft = 0; } const j = i - pre; soft += ((j < 0 ? 0 : (x[0][j]! + x[1][j]!) * 0.5) - soft) * early; let v = soft; for (let q = 0; q < 4; q++) { const l = inL[q]!, d = l.at(inD[q]!), w = v - inG[q]! * d; l.put(w); v = d + inG[q]! * w; }
    const ends = [endL[0]!.at(endD[0]!) * back, endL[1]!.at(endD[1]!) * back];
    for (let h = 0; h < 2; h++) { const a = swayL[h]!, d = a.between(swayD[h]! + 10 * Math.sin((TAU * (h ? 0.71 : 0.93) * i) / RATE + h)), w = v + ends[1 - h]! + 0.7 * d; a.put(w); const y = d - 0.7 * w, b = longL[h]!, o = b.at(longD[h]!); b.put(y); low[h] = low[h]! + (o - low[h]!) * k; const c = midL[h]!, e = c.at(midD[h]!), z = low[h]! * back - spread * e; c.put(z); endL[h]!.put(e + spread * z); }
    for (let h = 0; h < 2; h++) { const q = T[h]!, far = 1 - h; out[h]![i] = 0.6 * (longL[far]!.at(q[0]!) + longL[far]!.at(q[1]!) - midL[far]!.at(q[2]!) + endL[far]!.at(q[3]!) - longL[h]!.at(q[4]!) - midL[h]!.at(q[5]!) - endL[h]!.at(q[6]!)); }
  }
  return out;
}
/** Repeats that go from ear to ear, duller and thinner each time. */
export function echo(x: Pair, delay: number, back: number, { dull = 3200, thin = 340, cuts = [] as readonly number[] } = {}): Pair {
  const n = x[0].length, out: Pair = [new Float32Array(n), new Float32Array(n)], a = new Line(delay + 40), b = new Line(delay + 40), stops = new Set(cuts); let f = [0, 1].map(() => [new Filter(), new Filter()] as const);
  for (let i = 0; i < n; i++) { if (stops.has(i)) { a.clear(); b.clear(); f = [0, 1].map(() => [new Filter(), new Filter()] as const); } const d = delay + 6 * Math.sin((TAU * 0.27 * i) / RATE), l = a.between(d), r = b.between(d); out[0][i] = l; out[1][i] = r; a.put(f[0]![1].run(f[0]![0].run((x[0][i]! + x[1][i]!) * 0.5 + r * back, dull).low, thin).high); b.put(f[1]![1].run(f[1]![0].run(l * (back > 0 ? 1 : 0), dull).low, thin).high); } return out;
}
/** The same once more in each ear, a little late and swaying in pitch. */
export function chorus(x: Pair, amount: number, { late = 0.012, deep = 0.0019, slow = 0.42 } = {}): Pair {
  return x.map((c, h) => { const l = new Line(Math.ceil((late + 2 * deep) * RATE) + 4), y = new Float32Array(c.length), k = 1 / Math.sqrt(1 + amount * amount); for (let i = 0; i < c.length; i++) { l.put(c[i]!); const s = (TAU * slow * i) / RATE + (h ? 2.1 : 0); y[i] = (c[i]! + amount * 0.7 * (l.between((late + deep * Math.sin(s)) * RATE) + l.between((late * 1.45 + deep * Math.sin(s * 1.37 + 1.3)) * RATE))) * k; } return y; }) as Pair;
}
/** From side to side and back, `slow` times a second. */
export const sway = (x: Pair, slow: number, deep: number): Pair => x.map((c, h) => c.map((v, i) => v * (1 + (h ? -1 : 1) * deep * Math.sin((TAU * slow * i) / RATE)))) as Pair;

export type Band = readonly [kind: 'bell' | 'low' | 'high' | 'above' | 'below', f: number, gain: number, q?: number];
/** Equaliser: a bell, a shelf for all that is low or high, or only what lies above or below a place (12 dB an octave). */
export function eq(x: Pair, ...bands: readonly Band[]): Pair {
  let y = x; for (const [kind, f, gain, q = 0.71] of bands) {
    const w = (TAU * f) / RATE, c = Math.cos(w), s = Math.sin(w) / (2 * q), A = 10 ** (gain / 40), R = 2 * Math.sqrt(A) * s; let b0: number, b1: number, b2: number, a0: number, a1: number, a2: number;
    if (kind === 'bell') [b0, b1, b2, a0, a1, a2] = [1 + s * A, -2 * c, 1 - s * A, 1 + s / A, -2 * c, 1 - s / A]; else if (kind === 'low') [b0, b1, b2, a0, a1, a2] = [A * (A + 1 - (A - 1) * c + R), 2 * A * (A - 1 - (A + 1) * c), A * (A + 1 - (A - 1) * c - R), A + 1 + (A - 1) * c + R, -2 * (A - 1 + (A + 1) * c), A + 1 + (A - 1) * c - R];
    else if (kind === 'high') [b0, b1, b2, a0, a1, a2] = [A * (A + 1 + (A - 1) * c + R), -2 * A * (A - 1 + (A + 1) * c), A * (A + 1 + (A - 1) * c - R), A + 1 - (A - 1) * c + R, 2 * (A - 1 - (A + 1) * c), A + 1 - (A - 1) * c - R]; else if (kind === 'above') [b0, b1, b2, a0, a1, a2] = [(1 + c) / 2, -1 - c, (1 + c) / 2, 1 + s, -2 * c, 1 - s]; else [b0, b1, b2, a0, a1, a2] = [(1 - c) / 2, 1 - c, (1 - c) / 2, 1 + s, -2 * c, 1 - s];
    y = y.map((ch) => { let p = 0, o = 0; const z = new Float32Array(ch.length); for (let i = 0; i < z.length; i++) { const v = ch[i]!, u = (b0 / a0) * v + p; p = (b1 / a0) * v - (a1 / a0) * u + o; o = (b2 / a0) * v - (a2 / a0) * u; z[i] = u; } return z; }) as Pair;
  } return y;
}
/** Half a sample further on: 32 taps. */ const HALF = Float64Array.from({ length: 32 }, (_, i) => { const t = i - 15.5; return (Math.sin(Math.PI * t) / (Math.PI * t)) * (0.5 + 0.5 * Math.cos((Math.PI * t) / 16)); });
/** Bends whatever is loud, as tape does; `lean` bends one side more, which is warmer. Worked out at twice the rate, so that no false tones fold back. What is soft goes through as it is. */
export function tape(x: Pair, drive: number, lean = 0): Pair {
  const b = Math.tanh(lean), k = 1 / (drive * (1 - b * b)), f = (v: number): number => (Math.tanh(drive * v + lean) - b) * k;
  return x.map((c) => { const n = c.length, mid = new Float32Array(n), y = new Float32Array(n); for (let i = 0; i < n; i++) { let s = 0; for (let q = 0; q < 32; q++) s += HALF[q]! * (c[i + q - 15] ?? 0); mid[i] = f(s); } for (let i = 0; i < n; i++) { let s = 0; for (let q = 0; q < 32; q++) s += HALF[q]! * (mid[i + q - 16] ?? 0); y[i] = 0.5 * (f(c[i]!) + s); } return y; }) as Pair;
}

// ---- tones that die away
/** One tone of many: hertz, loudness, seconds until a third of it is left, and where in its turn it begins. */
export type Mode = readonly [f: number, loud: number, ring: number, turn?: number];
/** Many tones that die away, each no more than a number that turns and shrinks: so cheap that a piano may have a hundred of them. */
export function modes(list: readonly Mode[]): Voice {
  const q = list.filter(([f]) => f < 20000), n = q.length, x = new Float64Array(n), y = new Float64Array(n), c = new Float64Array(n), s = new Float64Array(n);
  q.forEach(([f, a, ring, p = 0], i) => { const w = (TAU * f) / RATE, k = Math.exp(-1 / (ring * RATE)); x[i] = a * Math.cos(TAU * p); y[i] = a * Math.sin(TAU * p); c[i] = k * Math.cos(w); s[i] = k * Math.sin(w); });
  return () => { let v = 0; for (let i = 0; i < n; i++) { const a = x[i]!, b = y[i]!; v += b; x[i] = a * c[i]! - b * s[i]!; y[i] = a * s[i]! + b * c[i]!; } return v; };
}
/** A piano with felt before its hammers: strings a hair apart, overtones that lie a little too high, a quick fall and then a long one; the thud of the hammer. `open`: how much of the felt is taken away. */
export const piano = (r: Rnd, f: number, hold: number, touch: number, open = 0.4): Voice => {
  const list: Mode[] = [], stiff = 0.00028 * (f / 261) ** 0.9, felt = 430 + 0.9 * f + 3600 * open * touch, long = 3.1 * (261 / f) ** 0.55, thud = new Filter(), wood = new Filter();
  for (let m = 1; m <= Math.min(26, Math.floor(12000 / f)); m++) { const g = f * m * Math.sqrt(1 + stiff * m * m), a = ((Math.abs(Math.sin(Math.PI * m * 0.119)) + 0.05) * m ** -0.85) / (1 + (g / felt) ** 2), t = long / (1 + 0.32 * (m - 1)), sign = m % 2 ? 1 : -1; list.push([g, 0.6 * a * sign, t * 0.24], [g * cents(-0.5 - 0.5 * r()), 0.24 * a * sign, t], [g * cents(0.4 + 0.6 * r()), 0.2 * a * sign, t * 1.15]); }
  const strings = modes(list); return (t) => (strings(t) * Math.min(1, t / 0.0016) + touch * (0.5 * thud.run(hiss(r), 240, 0.8).low * Math.exp(-t / 0.022) + 0.05 * wood.run(hiss(r), 1500, 1.4).band * Math.exp(-t / 0.007))) * touch * (t > hold ? Math.exp(-(t - hold) / 0.13) : 1);
};
/** A small bell, half glass and half music box. */
export const bell = (r: Rnd, f: number, touch: number): Voice => { const k = (700 / f) ** 0.45, a = modes([[f, 0.62, 1.15 * k], [f * cents(3 + 2 * r()), 0.3, 1.7 * k], [2.001 * f, 0.2 * touch, 0.62 * k], [3.012 * f, 0.09 * touch, 0.34 * k], [4.09 * f, 0.13 * touch * touch, 0.2 * k], [5.43 * f, 0.1 * touch * touch, 0.12 * k], [8.7 * f, 0.05 * touch * touch, 0.05 * k]]), n = new Filter(); return (t) => (a(t) + 0.05 * touch * n.run(hiss(r), 6200, 1).band * Math.exp(-t / 0.004)) * touch * Math.min(1, t / 0.0012); };
/** A string that is plucked with a finger, dry. */
export const pizz = (r: Rnd, f: number, touch: number, ring = 0.2): Voice => { const list: Mode[] = []; for (let m = 1; m <= Math.min(16, Math.floor(9000 / f)); m++) list.push([f * m * Math.sqrt(1 + 0.00012 * m * m), ((Math.abs(Math.sin(Math.PI * m * 0.21)) + 0.04) * (m % 2 ? 1 : -1)) / m ** (1.35 - 0.5 * touch), (ring * (330 / f) ** 0.35) / (1 + 0.42 * (m - 1))]); const s = modes(list), box = modes([[196, 0.16, 0.045], [287, 0.12, 0.035], [461, 0.08, 0.025]]), n = new Filter(); return (t) => (s(t) + box(t) + 0.16 * n.run(hiss(r), 2300, 0.9).band * Math.exp(-t / 0.0035)) * touch * Math.min(1, t / 0.0009); };

// ---- more drums
/** A short, dry blow for the start of a long bass: from high up down to the bass within three hundredths of a second, and a click. */
export const thump = (r: Rnd, hard = 1): Voice => { const f = new Filter(), g = new Filter(); return (t) => { const turns = 51.9 * t + 0.95 * (1 - Math.exp(-t / 0.0055)) + 2.7 * (1 - Math.exp(-t / 0.031)), e = Math.min(1, t / 0.0006) * (t < 0.055 ? 1 : Math.exp(-(t - 0.055) / 0.045)); return Math.tanh(2.1 * sin(turns)) * e + hard * (0.95 * g.run(f.run(hiss(r), 3600, 0.7).band, 1500, 0.7).high * Math.exp(-t / 0.0034) + 0.3 * sin(1750 * t) * Math.exp(-t / 0.0026)); }; };
/** A snare drum tuned high and damped: skin, wires, and hardly any room. */
export const snare = (r: Rnd, touch = 1): Voice => { const skin = modes([[207.7, 0.9, 0.05], [349.2, 0.55, 0.034], [554.4, 0.22, 0.02]]), a = new Filter(), b = new Filter(), c = new Filter(); return (t) => { const n = hiss(r), w = 1.15 * a.run(n, 2900, 0.6).band + 0.45 * c.run(b.run(n, 5600, 0.7).high, 12000, 0.6).low; return (Math.tanh(1.6 * skin(t)) * 0.62 + w * (0.72 * Math.exp(-t / 0.026) + 0.42 * Math.exp(-t / 0.075))) * touch * Math.min(1, t / 0.0005); }; };
/** Two fingers. */
export const snap = (r: Rnd): Voice => { const f = new Filter(), g = new Filter(); return (t) => { const e = Math.exp(-t / 0.0045) * 0.4 + (t > 0.011 ? Math.exp(-(t - 0.011) / 0.017) : 0); return (1.5 * f.run(hiss(r), 2150, 3.4).band + 0.6 * g.run(hiss(r), 4300, 1.6).band) * e * Math.min(1, t / 0.0006); }; };
/** Thin metal that is over at once, or rings when it is left open. `tone`: how high. */
export const hihat = (r: Rnd, ring = 0.03, tone = 1): Voice => { const f = new Filter(), g = new Filter(), h = new Filter(), M = [2, 3, 4.16, 5.43, 6.79, 8.21].map((k) => k * 341 * tone * (0.995 + 0.01 * r())), o = M.map(() => r()); return (t) => { let m = 0; for (let i = 0; i < 6; i++) m += sin(M[i]! * t + o[i]!) > 0 ? 1 : -1; return h.run(g.run(f.run(m * 0.19 + hiss(r) * 0.6, 6900 * tone, 0.85).high, 6100 * tone, 0.75).high, 11500, 0.6).low * (0.7 * Math.exp(-t / ring) + 0.3 * Math.exp(-t / (ring * 0.25))) * Math.min(1, t / 0.0005); }; };
/** A drum as large as a door, struck with a club: a skin that sinks in pitch, overtones that fit nowhere, and the stroke. */
export const drum = (r: Rnd, f: number, touch: number): Voice => { const skin = modes([[f * 1.594, 0.5, 0.19], [f * 2.136, 0.34, 0.14], [f * 2.296, 0.26, 0.12], [f * 2.653, 0.22, 0.1], [f * 2.918, 0.17, 0.085], [f * 3.5, 0.13, 0.07], [f * 4.06, 0.1, 0.05]]), a = new Filter(), b = new Filter(); return (t) => { const n = hiss(r); return (Math.tanh(1.3 * sin(f * t + 0.62 * (1 - Math.exp(-t / 0.028)))) * Math.exp(-t / 0.4) + 0.85 * touch * skin(t) + touch * (1.1 * a.run(n, 380 + 700 * touch, 0.8).band * Math.exp(-t / 0.02) + 0.4 * b.run(n, 2900, 0.7).band * Math.exp(-t / 0.007))) * touch * Math.min(1, t / 0.0012); }; };
/** A large cymbal: ninety tones that fit nowhere, and a hiss that goes first. */
export const cymbal = (r: Rnd, ring = 1.5): Voice => { const m = modes(Array.from({ length: 90 }, (): Mode => { const f = 2300 * 6.6 ** r(); return [f, 0.085 * (0.3 + 0.7 * r()), ring * (0.25 + 0.75 * r()) * (4200 / f) ** 0.45, r()]; })), f = new Filter(), g = new Filter(); return (t) => (m(t) + 0.5 * g.run(f.run(hiss(r), 4700, 0.7).high, 13500, 0.6).low * Math.exp(-t / (ring * 0.32))) * Math.min(1, t / 0.0035); };

// ---- the long bass
/** One note of the long bass. `slide`: seconds in which it comes from the note before; `tied`: without a stroke of its own. */
export interface Low { at: number; long: number; f: number; touch: number; slide: number; tied: boolean }
/** What small loudspeakers hear of a bass: its overtones. Bending the tone would bring the fifth one too, a major third, which is wrong over every minor chord; so only octaves and fifths are laid over it. */ const OVER = [[2, 0.42, 0.1], [3, 0.37, 0], [4, 0.17, 0.2], [6, 0.115, 0.05], [8, 0.07, 0.3], [9, 0.05, 0.1], [12, 0.038, 0], [16, 0.022, 0.2]] as const;
/** A bass that is really a drum: one tone, struck and left to ring, that goes from note to note without letting go. The louder it is, the more overtones it has. */
export function deep(to: Track, tune: readonly Low[], gain: number, ring = 1.9): void {
  const [L, R] = to.ears, lose = Math.exp(-1 / (ring * RATE)), let_go = Math.exp(-1 / (0.045 * RATE)); let p = 0, f = tune[0]?.f ?? 50, level = 0, off = 1, since = 0;
  tune.forEach((o, k) => {
    const next = tune[k + 1], on = next?.tied ? next.at : 0, long = on || o.at + Math.round(o.long * RATE), end = Math.min(to.n, on || Math.min(next?.at ?? to.n, Math.round(long + 0.4 * RATE))), first = f, close = next && !on && next.at <= end; if (!o.tied) { p = since = 0; level = o.touch; } off = 1;
    for (let j = o.at; j < end; j++) {
      const t = (j - o.at) / RATE, u = o.slide ? Math.min(1, t / o.slide) : 1; f = first * (o.f / first) ** (u * u * (3 - 2 * u)); p += (f * (o.tied ? 1 : 1 + 1.5 * Math.exp(-t / 0.01))) / RATE; if (o.tied) level += (Math.max(level, o.touch * 0.8) - level) * 0.0008; level *= lose; if (j > long) off *= let_go;
      let v = sin(p); const bite = level * (0.72 + 0.28 * Math.exp(-since++ / (0.09 * RATE))) * Math.min(1, 60 / f) ** 0.8; for (const [m, a, turn] of OVER) v += a * bite * (sin(m * p + turn) - sin(turn)); v *= level * off * (o.tied ? 1 : Math.min(1, t / 0.0025)) * (close ? Math.min(1, (end - j) / 240) : 1) * gain; L[j] = L[j]! + v; R[j] = R[j]! + v;
    }
  });
}

// ---- people who sing
/** Places where a throat or a body rings, side by side; they may be moved while it sounds. */
class Rings {
  private readonly g: Float64Array; private readonly a: Float64Array; private readonly b: Float64Array; private readonly y: Float64Array; private readonly z: Float64Array; private p = 0; private q = 0;
  constructor(private readonly n: number) { this.g = new Float64Array(n); this.a = new Float64Array(n); this.b = new Float64Array(n); this.y = new Float64Array(n); this.z = new Float64Array(n); }
  set(i: number, f: number, width: number, loud: number): void { const r = Math.exp((-Math.PI * width) / RATE); this.a[i] = 2 * r * Math.cos((TAU * Math.min(f, 20000)) / RATE); this.b[i] = -r * r; this.g[i] = (loud * (1 - r * r)) / 2; }
  run(x: number): number { const d = x - this.q; this.q = this.p; this.p = x; let s = 0; for (let i = 0; i < this.n; i++) { const v = this.g[i]! * d + this.a[i]! * this.y[i]! + this.b[i]! * this.z[i]!; this.z[i] = this.y[i]!; this.y[i] = v; s += v; } return s; }
}
export interface Sings { /** Seconds it is held. */ hold: number; from: Vowel; to?: Vowel; /** Seconds from one vowel to the other. */ turn?: number; /** How loud, and with it how bright. */ touch: number; /** Size of the throat. */ throat?: number; /** Out of tune, cents. */ out?: number; breath?: number; rise?: number; fall?: number; /** Trembling, cents. */ shake?: number; /** Semitones below the note at which it begins. */ scoop?: number; /** Semitones it falls at the end. */ drop?: number; /** Loudness over its length, 0 to 1. */ swell?: (u: number) => number }
/** Somebody sings: a tone as the folds of a throat give it, sharp once in every turn; the throat, whose five rings go from vowel to vowel, and a little of the tone itself, which is the chest; breath that comes in the same puffs; a trembling once the note is held, and a pitch that is never quite still. */
export function singer(r: Rnd, f: number, { hold, from, to = from, turn = 0.12, touch, throat = 1, out = 0, breath = 0.3, rise = 0.03, fall = 0.05, shake = 16, scoop = 0.6, drop = 0, swell }: Sings): Voice {
  const A = VOWEL[from], B = VOWEL[to], body = new Rings(5), fast = 4.7 + 1.4 * r(), lag = r(), air = new Filter(); let p = r(), k = 0, g = f, wander = 0, x = 0, loud = 1, want = 1, soft = 0.2;
  return (t) => {
    if (k++ % 48 === 0) {
      let u = Math.min(1, t / turn); u = u * u * (3 - 2 * u); wander += (hiss(r) * 16 - wander) * 0.035; loud += (1 + 0.5 * hiss(r) - loud) * 0.03; want = swell ? swell(Math.min(1, t / hold)) : 1; const end = Math.max(0, (t - hold * 0.6) / (hold * 0.4)), power = touch * (0.35 + 0.65 * want);
      g = f * cents(out + wander - 100 * scoop * Math.exp(-t / 0.042) + shake * Math.min(1, Math.max(0, (t - 0.16) / 0.4)) * sin(fast * t + lag) - 100 * drop * Math.min(1.5, end) ** 1.7); soft = 1 - Math.exp((-TAU * (900 + 6500 * power * power)) / RATE);
      for (let i = 0; i < 5; i++) { const a = A[i]!, b = B[i]!; let c = (a[0] + (b[0] - a[0]) * u) * throat; if (!i) c = Math.max(c, g * 1.03); body.set(i, c, (a[1] + (b[1] - a[1]) * u) * (i ? 0.85 : 1), dB((a[2] + (b[2] - a[2]) * u) * (i > 1 ? 0.45 : 0.55)) * (i % 2 ? -1 : 1)); }
    }
    const d = g / RATE; p += d; x += (saw(p, d) - x) * soft; const puff = breath * (0.35 + 0.65 * (0.5 + 0.5 * Math.cos(TAU * p))) * (0.12 + 0.5 * Math.exp(-t / 0.05)) * hiss(r);
    return (body.run(x + puff) * 1.5 + 0.13 * x + 0.02 * air.run(puff, 6500, 0.8).band) * loud * want * touch * (t < rise ? 0.5 - 0.5 * Math.cos((Math.PI * t) / rise) : 1) * (t > hold ? Math.exp(-(t - hold) / fall) : 1);
  };
}
export interface Choir { voices?: number; from: Vowel; to?: Vowel; touch: number; rise?: number; fall?: number; wide?: number; pan?: number; breath?: number; swell?: (u: number) => number }
/** Many of them on one note, each with a throat, a trembling and an idea of its own of when to begin. */
export function choir(to: Track, at: number, seconds: number, f: number, gain: number, { voices = 7, from, to: into = from, touch, rise = 0.18, fall = 0.16, wide = 0.9, pan = 0, breath = 0.5, swell }: Choir, r: Rnd): void {
  for (let i = 0; i < voices; i++) { const side = voices > 1 ? (2 * i) / (voices - 1) - 1 : 0, late = 0.06 * r() * Math.min(1, rise / 0.15); to.add(at + Math.round(late * RATE), seconds + fall * 5, pan + wide * side, (gain / Math.sqrt(voices)) * (0.75 + 0.5 * r()), singer(r, f, { hold: seconds - late, from, to: into, turn: 0.35, touch, throat: 0.92 + 0.17 * r(), out: voices > 1 ? 11 * ((2 * ((i * 3 + 1) % voices)) / (voices - 1) - 1) + 5 * (r() - 0.5) : 0, breath, rise: rise * (0.7 + 0.6 * r()), fall: fall * (0.8 + 0.4 * r()), shake: 9 + 13 * r(), scoop: 0.25 + 0.5 * r(), swell })); }
}

// ---- bows and brass
export interface Bows { players?: number; touch: number; /** The bow bounces off again. */ short?: boolean; rise?: number; fall?: number; wide?: number; pan?: number; swell?: (u: number) => number }
/** A row of bows on one note: nobody quite in tune, everyone trembling at a speed of their own, and rosin in it. */
export function bows(to: Track, at: number, seconds: number, f: number, gain: number, { players = 6, touch, short = false, rise = 0.12, fall = 0.12, wide = 0.75, pan = 0, swell }: Bows, r: Rnd): void {
  for (let i = 0; i < players; i++) {
    const side = players > 1 ? (2 * i) / (players - 1) - 1 : 0, own = f * cents(players > 1 ? 7 * ((2 * ((i * 3 + 1) % players)) / (players - 1) - 1) + 3 * (r() - 0.5) : 0), fast = 5.1 + 1.5 * r(), lag = r(), deep = short ? 0 : (8 + 10 * r()) / 1731, a = new Filter(), b = new Filter(), late = (short ? 0.009 : 0.035) * r(); let p = r(), k = 0, c = 3000, want = 1, rub = 0;
    to.add(at + Math.round(late * RATE), seconds + fall * 5, pan + wide * side, (gain / Math.sqrt(players)) * (0.8 + 0.4 * r()), (t) => {
      if (k++ % 32 === 0) { want = swell ? swell(Math.min(1, t / seconds)) : 1; c = Math.min(15000, short ? 700 + f + 7500 * touch * Math.exp(-t / 0.085) : 500 + 1.5 * f + 6800 * touch * want); } const d = (own * (1 + deep * Math.min(1, t / 0.45) * sin(fast * t + lag))) / RATE; p += d; rub += (hiss(r) - rub) * 0.45;
      return b.run(a.run(saw(p, d) + rub * (short ? 0.55 * Math.exp(-t / 0.03) + 0.07 : 0.08), c, 0.62).low, c, 0.75).low * want * touch * (t < (short ? 0.011 : rise) ? 0.5 - 0.5 * Math.cos((Math.PI * t) / (short ? 0.011 : rise)) : 1) * (short ? 0.35 + 0.65 * Math.exp(-t / 0.075) : 1) * (t > seconds ? Math.exp(-(t - seconds) / (short ? 0.055 : fall)) : 1);
    });
  }
}
export interface Brass { players?: number; touch: number; rise?: number; fall?: number; wide?: number; pan?: number; swell?: (u: number) => number }
/** Horns and trombones: they reach the note from just below, and the harder they blow, the brighter they are. */
export function brass(to: Track, at: number, seconds: number, f: number, gain: number, { players = 5, touch, rise = 0.045, fall = 0.09, wide = 0.55, pan = 0, swell }: Brass, r: Rnd): void {
  for (let i = 0; i < players; i++) {
    const side = players > 1 ? (2 * i) / (players - 1) - 1 : 0, own = f * cents(players > 1 ? 6 * ((2 * ((i * 2 + 1) % players)) / (players - 1) - 1) + 3 * (r() - 0.5) : 0), fast = 4.6 + 1.2 * r(), lag = r(), a = new Filter(), b = new Filter(), late = 0.014 * r(); let p = r(), k = 0, c = 800, want = 1, e = 0, shiver = 0;
    to.add(at + Math.round(late * RATE), seconds + fall * 6, pan + wide * side, (gain / Math.sqrt(players)) * (0.8 + 0.4 * r()), (t) => {
      if (k++ % 32 === 0) { want = swell ? swell(Math.min(1, t / seconds)) : 0.78 + 0.22 * Math.exp(-t / 0.16); e = (1 - Math.exp(-t / rise)) * want * (t > seconds ? Math.exp(-(t - seconds) / fall) : 1); shiver += (hiss(r) - shiver) * 0.08; c = Math.min(11000, f * 1.3 + (900 + 5200 * touch * touch) * e ** 1.7 * (1 + 0.25 * shiver)); }
      const d = (own * cents(-45 * Math.exp(-t / 0.035) + 5 * Math.min(1, t / 0.6) * sin(fast * t + lag) + 4 * shiver)) / RATE; p += d; return b.run(a.run(saw(p, d) * 0.8 + 0.25 * sin(p), c, 0.7).low, c, 0.95).low * e * touch;
    });
  }
}

// ---- a hall, and a tape that runs unevenly
const TABLES = new Map<number, Float64Array>();
/** The transform of Fourier, in place, for a power of two. */
function fourier(re: Float64Array, im: Float64Array): void {
  const n = re.length; let w = TABLES.get(n); if (!w) { w = new Float64Array(n); for (let i = 0; i < n / 2; i++) { w[2 * i] = Math.cos((TAU * i) / n); w[2 * i + 1] = -Math.sin((TAU * i) / n); } TABLES.set(n, w); }
  for (let i = 1, j = 0; i < n; i++) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { let t = re[i]!; re[i] = re[j]!; re[j] = t; t = im[i]!; im[i] = im[j]!; im[j] = t; } }
  for (let s = 2; s <= n; s <<= 1) { const h = s >> 1, step = n / s; for (let i = 0; i < n; i += s) for (let k = 0, q = 0; k < h; k++, q += 2 * step) { const c = w[q]!, d = w[q + 1]!, a = i + k, b = a + h, x = re[b]! * c - im[b]! * d, y = re[b]! * d + im[b]! * c; re[b] = re[a]! - x; im[b] = im[a]! - y; re[a] = re[a]! + x; im[a] = im[a]! + y; } }
}
/** A great hall: what it would answer to one clap, a hiss that dies away and grows dull meanwhile, another one for each ear, laid under every sample. At the samples in `cuts` it is emptied. */
export function hall(x: Pair, { seconds = 3.6, dull = 6500, thin = 180, before = 0.024, seed = 11, cuts = [] as readonly number[] } = {}): Pair {
  const n = x[0].length, len = Math.round(seconds * 1.15 * RATE), pre = Math.round(before * RATE), out: Pair = [new Float32Array(n), new Float32Array(n)]; let s = seed; const r = (): number => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
  const answer = [0, 1].map(() => { const y = new Float32Array(pre + len); let a = 0, b = 0; for (let i = 0; i < len; i++) { const t = i / RATE, k = 1 - Math.exp((-TAU * (500 + dull * Math.exp((-2.3 * t) / seconds))) / RATE); a += (r() + r() - 1 - a) * k; b += (a - b) * Math.min(1, k * 2.2); y[pre + i] = b * 10 ** ((-3 * t) / seconds) * (1 - 0.75 * Math.exp(-t / 0.03)) * Math.min(1, (len - i) / 4800); } return y; }) as Pair, clean = eq(answer, ['above', thin, 0], ['above', thin, 0]); for (const c of clean) { let e = 0; for (const v of c) e += v * v; const k = 1 / Math.sqrt(e); for (let i = 0; i < c.length; i++) c[i] = c[i]! * k; }
  const ends = [...cuts.filter((c) => c > 0 && c < n), n]; let from = 0; for (const end of ends) {
    const m = end - from; let any = false; for (let i = from; i < end && !any; i++) any = x[0][i] !== 0 || x[1][i] !== 0; if (any) {
      let size = 1024; while (size < m + Math.min(m, clean[0].length)) size *= 2; const a = new Float64Array(size), b = new Float64Array(size), c = new Float64Array(size), d = new Float64Array(size); for (let i = 0; i < m; i++) a[i] = (x[0][from + i]! + x[1][from + i]!) * 0.5; for (let i = 0; i < Math.min(m, clean[0].length); i++) { c[i] = clean[0][i]!; d[i] = clean[1][i]!; } fourier(a, b); fourier(c, d);
      for (let i = 0; i < size; i++) { const p = a[i]! * c[i]! - b[i]! * d[i]!, q = a[i]! * d[i]! + b[i]! * c[i]!; a[i] = p; b[i] = -q; } fourier(a, b); for (let i = 0; i < m; i++) { out[0][from + i] = a[i]! / size; out[1][from + i] = -b[i]! / size; }
    } from = end;
  } return out;
}
/** What lies between two samples, by the curve through four. */
export const between = (x: Float32Array, p: number): number => { const j = Math.floor(p), t = p - j, a = x[j - 1] ?? 0, b = x[j] ?? 0, c = x[j + 1] ?? 0, d = x[j + 2] ?? 0; return b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a))); };
/** Played from a tape that runs unevenly: slowly up and down by so many cents, and a fine flutter. */
export function wow(x: Pair, deep: number, seed = 0): Pair { const k = (c: number, f: number): number => ((2 ** (c / 1200) - 1) / (TAU * f)) * RATE, a = k(deep * 0.7, 0.47), b = k(deep * 0.45, 0.83), c = k(deep * 0.16, 6.7); return x.map((y) => Float32Array.from(y, (_, i) => { const t = i / RATE; return between(y, i + a * sin(0.47 * t + 0.1 + seed) + b * sin(0.83 * t + 0.4 + seed * 1.7) + c * sin(6.7 * t)); })) as Pair; }
/** A veil over it: `cut` says for every sample above which height it is dull. */
export function veil(x: Pair, cut: (sample: number) => number, edge = 0.8): Pair { return x.map((y) => { const a = new Filter(), b = new Filter(); let c = 0; return Float32Array.from(y, (v, i) => { if (i % 32 === 0) c = cut(i); return b.run(a.run(v, c, 0.6).low, c, edge).low; }); }) as Pair; }
