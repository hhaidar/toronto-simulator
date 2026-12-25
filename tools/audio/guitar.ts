/**
 * What the street musicians play, a piece of our own: sixteen quiet bars in G, picked with the fingers, the thumb going to and fro on the low strings. Nothing of it is recorded.
 * Every string is a loop as long as its note that loses a little of its height with each round (Karplus and Strong); the wooden body answers with its own few tones.
 */
import { rng } from '../../src/core/geo.ts';
import { RATE, type Mono, type Take } from './dsp.ts';

/** Seconds for an eighth, and how far the second of two comes late. */ const EIGHTH = 0.335, LATE = 0.028;
/** The open strings from low to high. */ const OPEN = [40, 45, 50, 55, 59, 64] as const;
/** Frets from the lowest string to the highest, -1: not touched; then the three strings of the thumb: on one, on two and four, on three. */
const CHORDS = {
  G: [[3, 2, 0, 0, 0, 3], [0, 2, 0]], Em: [[0, 2, 2, 0, 3, 0], [0, 2, 1]], C: [[-1, 3, 2, 0, 1, 0], [1, 2, 1]], D: [[-1, 0, 0, 2, 3, 2], [2, 3, 1]], B: [[-1, 2, 0, 0, 3, 3], [1, 2, 1]], Am: [[-1, 0, 2, 2, 1, 0], [1, 2, 1]], D4: [[-1, 0, 0, 2, 3, 3], [2, 3, 1]],
} as const satisfies Record<string, readonly [readonly number[], readonly number[]]>;
/** A bar: the chord, and eight eighths of tune on the two high strings: e or b with the fret, g for the open one below, a dot for nothing, * for a stroke over all strings. */
const BARS: readonly (readonly [keyof typeof CHORDS, string])[] = [
  ['G', 'e3 .  b0 e3 .  b3 .  b0'], ['Em', 'e0 .  b3 .  g  b0 .  b3'], ['C', 'e0 .  b1 e0 .  b3 .  b1'], ['D', 'b3 .  g  e2 .  b3 .  g'],
  ['G', 'e3 .  b0 e5 .  e3 .  b3'], ['B', 'b3 .  g  e3 .  b3 .  g'], ['C', 'e3 .  b1 e0 .  b1 g  b1'], ['D4', '*  .  e3 .  e2 .  b3 .'],
  ['Em', 'e0 .  b0 e3 .  e0 .  b0'], ['C', 'e0 .  b1 e3 .  e0 .  b1'], ['G', 'b3 .  b0 e3 .  b3 .  b0'], ['D', 'e2 .  b3 .  e0 e2 .  b3'],
  ['Am', 'e0 .  b1 .  g  e0 .  b1'], ['C', 'b1 .  g  e0 .  b1 .  g'], ['D4', 'e3 .  b3 .  e2 .  b3 .'], ['G', '*  .  .  b0 .  b3 .  b0'],
];

interface Pluck { /** Seconds. */ at: number; midi: number; loud: number; /** Thumb rather than nail. */ soft: boolean }

export function guitar(): Take {
  const r = rng(907), bar = 8 * EIGHTH, round = BARS.length * bar, strings: Pluck[][] = OPEN.map(() => []), when = (b: number, k: number): number => b * bar + k * EIGHTH + (k % 2 ? LATE : 0) + (r() - 0.5) * 0.012;
  const pluck = (s: number, fret: number, at: number, loud: number, soft: boolean): void => { if (fret >= 0) strings[s]!.push({ at: Math.max(0, at), midi: OPEN[s]! + fret, loud: loud * (0.88 + 0.24 * r()), soft }); };
  BARS.forEach(([name, tune], b) => {
    const [frets, [one, two, three]] = CHORDS[name], swell = 0.86 + 0.14 * Math.sin((Math.PI * ((b % 8) + 0.5)) / 8);
    for (const [k, s, v] of [[0, one, 0.74], [2, two, 0.5], [4, three, 0.62], [6, two, 0.48]] as const) if (!(k === 0 && tune[0] === '*')) pluck(s, frets[s]!, when(b, k), v * swell, true);
    tune.split(/\s+/).forEach((q, k) => {
      if (q === '.') return; const at = when(b, k); if (q === '*') { frets.forEach((f, s) => pluck(s, f, at + s * 0.021, 0.5 + 0.04 * s, true)); return; }
      const s = q[0] === 'e' ? 5 : q[0] === 'b' ? 4 : 3; pluck(s, s === 3 ? frets[3]! : +q.slice(1), at, (s === 3 ? 0.42 : k % 2 ? 0.6 : 0.74) * swell, false);
    });
  });
  const n = Math.round(round * RATE), out = new Float32Array(n);
  strings.forEach((list, s) => { list.sort((a, b) => a.at - b.at); const x = string(list, n, r); const pan = 0.92 + 0.03 * s; for (let i = 0; i < n; i++) out[i] = out[i]! + x[i]! * pan; });
  return [body(out)];
}

/** One string over the whole piece, played twice: what still sounds at the end sounds on at the beginning. */
function string(list: Pluck[], n: number, r: () => number): Mono {
  const x = new Float32Array(n), size = 2048, line = new Float32Array(size); let w = 0, delay = 400, gain = 0, dull = 0.5, last = 0, allpass = 0, before = 0;
  let burst: Mono = new Float32Array(0), at = 0;
  for (let round = 0; round < 2; round++) {
    let k = 0;
    for (let i = 0; i < n; i++) {
      const next = list[k]; if (next && i >= Math.round(next.at * RATE)) {
        k++; const hz = 440 * 2 ** ((next.midi - 69) / 12), period = RATE / hz, m = Math.round(period), long = (next.soft ? 2.6 : 3.4) * (110 / hz) ** (next.soft ? 0.42 : 0.2);
        delay = period; gain = 10 ** (-3 / (hz * long)); dull = next.soft ? 0.34 : 0.22;
        // the finger pulls the string aside at about a sixth of its length: a burst of noise, softened, with a dent where the finger was
        const raw = new Float32Array(m + 1); let a = 0, b = 0; const smooth = next.soft ? 0.2 : 0.42; for (let j = 0; j <= m; j++) { a += (r() * 2 - 1 - a) * smooth; b += (a - b) * smooth; raw[j] = b; } const mean = raw.reduce((p, v) => p + v, 0) / (m + 1), off = Math.round(m * (next.soft ? 0.24 : 0.16));
        burst = new Float32Array(m + 1); let top = 1e-6; for (let j = 0; j <= m; j++) { burst[j] = raw[j]! - mean - (j >= off ? raw[j - off]! - mean : 0); top = Math.max(top, Math.abs(burst[j]!)); } const v = (next.loud * (hz / 220) ** 0.55) / top; /* the long loops of the low strings hold more */ for (let j = 0; j <= m; j++) burst[j] = burst[j]! * v * Math.min(1, j / 6, (m - j) / 6); at = 0; line.fill(0); last = before = allpass = 0;
      }
      // delay of the loop: the line, the filter (its share `dull`) and an all-pass for the rest of a sample
      const want = delay - dull, whole = Math.floor(want - 0.3), rest = want - whole, c = (1 - rest) / (1 + rest), tap = line[(w - whole + size) % size]!, y = c * (tap - allpass) + before; before = tap; allpass = y;
      const z = gain * ((1 - dull) * y + dull * last) + (at < burst.length ? burst[at++]! : 0); last = y; line[w] = z; w = (w + 1) % size; if (round) x[i] = z;
    }
  }
  return x;
}

/** The body: the air in it, the top and the back, each a tone of its own, under the plain string. */
function body(x: Mono): Mono {
  const y = new Float32Array(x.length); for (const [hz, wide, loud] of [[102, 22, 0.16], [196, 30, 0.2], [268, 40, 0.18], [402, 52, 0.2], [565, 74, 0.16]] as const) {
    const a = Math.exp((-Math.PI * wide) / RATE), b1 = 2 * a * Math.cos((2 * Math.PI * hz) / RATE), b2 = -a * a, g = (1 - a) * loud * 2.4; let p = 0, q = 0; for (let round = 0; round < 2; round++) for (let i = 0; i < x.length; i++) { const v = g * x[i]! + b1 * p + b2 * q; q = p; p = v; if (round) y[i] = y[i]! + v; }
  }
  // the highest overtones stay in the wood
  let low = 0; const k = 1 - Math.exp((-2 * Math.PI * 5200) / RATE); for (let round = 0; round < 2; round++) for (let i = 0; i < x.length; i++) { low += (x[i]! - low) * k; if (round) y[i] = y[i]! + 0.62 * low; } return y;
}
