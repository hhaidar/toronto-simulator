/** The Exhibition: a fairground organ with a waltz of our own, and the rides from some way off. Both are worked out here like the pieces in music.ts: no recording, no foreign tune, nobody's voice. */
import { env, Filter, finish, mix, room, saw, Sheet, wide } from './music.ts';
import { RATE, type Take } from './dsp.ts';

const TAU = 2 * Math.PI, hz = (midi: number): number => 440 * 2 ** ((midi - 69) / 12), sin = (turns: number): number => Math.sin(TAU * turns);
type Voice = (t: number, i: number) => number;
/** A stopped pipe: odd overtones, a breath of noise before it speaks, a bellows that trembles. */
const flute = (f: number, len: number, r: () => number, bright: number): Voice => { const a = new Filter(), p = r(), d = 1 + (r() - 0.5) * 0.004; return (t) => { const w = f * d * t + 0.012 * sin(6.1 * t + p); return (sin(w) + 0.3 * bright * sin(3 * w) + 0.12 * bright * sin(5 * w) + 0.1 * sin(2 * w) + 0.5 * a.run((r() - 0.5) * 2, f * 2.2, 2).band * Math.exp(-t * 45)) * env(t, 0.014, len, 0.035); }; };
/** Two reeds a little apart, as in a loud organ. */
const reed = (f: number, len: number, r: () => number): Voice => { const a = new Filter(), b = new Filter(), q = [r(), r()]; return (t) => { const x = saw(f * 0.9975 * t + q[0]!, f / RATE) + saw(f * 1.0032 * t + q[1]!, f / RATE); return (a.run(x, Math.min(5200, f * 5), 1).low * 0.5 + b.run(x, 1700, 2.2).band * 0.32) * env(t, 0.012, len, 0.03); }; };
const bell = (f: number): Voice => (t) => (sin(f * t) + 0.4 * sin(2.76 * f * t) * Math.exp(-t * 6) + 0.2 * sin(5.4 * f * t) * Math.exp(-t * 14)) * Math.exp(-t * 4.5) * Math.min(1, t / 0.001);

/** Thirty-two bars of three beats: what the left hand plays, and the tune as [note, quarter-beat steps]. */
const LEFT: Record<string, readonly [number, readonly number[]]> = { C: [48, [64, 67, 72]], G7: [43, [65, 67, 71]], C7: [48, [64, 67, 70]], F: [41, [65, 69, 72]], Fm: [41, [65, 68, 72]], Am: [45, [64, 69, 72]], E: [40, [64, 68, 71]], D: [38, [66, 69, 72]], G: [43, [67, 71, 74]] };
const BARS = 'C C G7 G7 G7 G7 C C C C7 F F Fm C G7 C Am Am E E E E Am Am D D G G G7 G7 C C'.split(' ');
const TUNE: readonly (readonly (readonly [number, number])[])[] = [
  [[76, 4], [79, 4], [84, 4]], [[83, 2], [84, 2], [79, 8]], [[77, 4], [79, 4], [83, 4]], [[81, 2], [83, 2], [79, 8]], [[74, 4], [77, 4], [81, 4]], [[79, 2], [77, 2], [74, 8]], [[76, 2], [77, 2], [79, 2], [81, 2], [83, 2], [84, 2]], [[79, 8], [0, 4]],
  [[84, 4], [84, 4], [88, 4]], [[86, 2], [84, 2], [82, 8]], [[81, 4], [84, 4], [89, 4]], [[88, 2], [86, 2], [84, 8]], [[80, 4], [84, 4], [89, 4]], [[88, 4], [84, 4], [79, 4]], [[81, 2], [83, 2], [86, 4], [83, 4]], [[84, 8], [0, 4]],
  [[81, 4], [84, 4], [88, 4]], [[88, 6], [86, 2], [84, 4]], [[83, 4], [80, 4], [76, 4]], [[83, 10], [0, 2]], [[80, 4], [83, 4], [88, 4]], [[89, 6], [88, 2], [86, 4]], [[84, 2], [83, 2], [84, 2], [86, 2], [88, 4]], [[81, 8], [0, 4]],
  [[78, 4], [81, 4], [86, 4]], [[85, 2], [86, 2], [81, 8]], [[79, 4], [83, 4], [86, 4]], [[88, 2], [86, 2], [83, 8]], [[86, 2], [84, 2], [83, 2], [81, 2], [79, 2], [77, 2]], [[74, 2], [77, 2], [79, 2], [81, 2], [83, 2], [81, 2]], [[84, 4], [79, 4], [76, 4]], [[72, 6], [0, 2], [74, 2], [75, 2]],
];
export function organ(): Take {
  const s = new Sheet(24, 5328, 4711), r = s.r, pipes = s.bus(), lead = s.bus(), low = s.bus(), top = s.bus(), n = s.n, beat = (bar: number, step: number, loose = 0.002): number => s.at(0, 0, loose) + (bar * 12 + step) * s.step, sec = s.step / RATE;
  BARS.forEach((c, b) => {
    const [root, chord] = LEFT[c]!; s.put(low, beat(b, 0), 0.5, 0, 0.8, flute(hz(root), 3.4 * sec, r, 0.7)); s.put(low, beat(b, 0), 0.5, 0, 0.35, flute(hz(root - 12), 3.4 * sec, r, 1.2)); for (const q of [4, 8]) chord.forEach((m, i) => s.put(pipes, beat(b, q), 0.3, (i - 1) * 0.5, 0.26, flute(hz(m), 1.9 * sec, r, 0.8)));
    s.put(top, beat(b, 0), 0.22, -0.2, 0.55, (t) => Math.sin(TAU * (70 * t + 2.2 * (1 - Math.exp(-t * 30)))) * Math.exp(-t * 16)); for (const q of [4, 8]) { const f = new Filter(); s.put(top, beat(b, q), 0.1, 0.3, 0.2, (t) => f.run((r() - 0.5) * 2, 2600, 0.8).band * Math.exp(-t * 42)); } if (b % 8 === 7) { const f = new Filter(); s.put(top, beat(b, 0), 0.9, 0.35, 0.16, (t) => f.run((r() - 0.5) * 2, 7200, 0.6).high * Math.exp(-t * 5)); }
    let at = 0; for (const [m, len] of TUNE[b]!) { if (m) { const l = (len * 0.88) * sec, loud = b > 15 && b < 24 ? 0.16 : 0.24; s.put(lead, beat(b, at), l + 0.12, -0.12, loud, reed(hz(m), l, r)); s.put(lead, beat(b, at), l + 0.12, 0.2, 0.34, flute(hz(m + 12), l, r, 0.5)); if (b >= 16 || len >= 8) s.put(top, beat(b, at), 0.8, 0.45, 0.13, bell(hz(m + 12))); if (len >= 8 && b % 2) for (let k = 1; k < 4; k++) s.put(lead, beat(b, at + k * 2), 0.16, 0.35, 0.13, flute(hz(LEFT[BARS[b]!]![1][k % 3]! + 12), 1.2 * sec, r, 0.6)); } at += len; }
  });
  const hall = room(mix(n, [pipes, 0.5], [lead, 0.55], [low, 0.2], [top, 0.3]), 0.7, 0.6, 4200, 0.02); return finish(mix(n, [low, 0.6], [wide(pipes, 1.4), 1.1], [lead, 1.0], [top, 0.8], [wide(hall, 1.5), 0.4]), { low: -2, head: 10, limit: 6 });
}

/** Rides from some way off: trains that rush past, the clack of a chain, compressed air, and riders who shriek all together, blurred as distance blurs them. */
export function rides(): Take {
  const s = new Sheet(16, 6000, 9203), r = s.r, rush = s.bus(), cry = s.bus(), clack = s.bus(), n = s.n, long = n / RATE;
  for (const [at, len, pan, up] of [[0.8, 3.6, -0.5, 1], [6.4, 2.6, 0.5, 0.8], [10.9, 4.2, 0.1, 1], [17.2, 3.0, -0.3, 0.7], [21.6, 3.8, 0.6, 1], [27.3, 2.8, -0.6, 0.8]] as const) {
    if (at > long) continue; const a = new Filter(), b = new Filter(), bump = 9 + 5 * r(); s.put(rush, Math.round(at * RATE), len, pan, 0.8 * up, (t) => { const u = t / len, e = Math.sin(Math.PI * u) ** 1.6, x = (r() - 0.5) * 2; return (a.run(x, 160 + 380 * e, 0.8).low * 1.6 + b.run(x, 700 + 900 * e, 0.8).band * 0.4) * e * (0.8 + 0.2 * sin(bump * t)); });
    for (let v = 0; v < 9; v++) { const f0 = 560 + 520 * r(), late = 0.25 + 0.5 * r(), l = 0.8 + 1.1 * r(), p = r(), fa = 900 + 400 * r(), one = new Filter(), two = new Filter(), three = new Filter(), wob = 5 + 3 * r(); let ph = p; s.put(cry, Math.round((at + len * 0.3 + late) * RATE), l + 0.2, pan + 0.3 * (r() - 0.5), 0.16 * up, (t) => { const u = t / l, f = f0 * (1 + 0.22 * Math.sin(Math.min(1, u * 1.4) * Math.PI) - 0.18 * u) * (1 + 0.012 * sin(wob * t + p)); ph += f / RATE; const x = saw(ph, f / RATE) + (r() - 0.5) * 0.5; return (one.run(x, fa, 4).band + 0.6 * two.run(x, fa * 1.7, 5).band + 0.25 * three.run(x, 3100, 5).band) * Math.min(1, t / 0.09) * Math.max(0, 1 - u) ** 0.7; }); }
  }
  for (const [from, many, pan] of [[4.2, 14, 0.4], [14.6, 18, -0.4], [24.9, 12, 0.3]] as const) for (let k = 0; k < many; k++) { const at = from + k * 0.17; if (at > long) break; const f = new Filter(); s.put(clack, Math.round(at * RATE), 0.07, pan, 0.4, (t) => f.run((r() - 0.5) * 2, 1500, 3).band * Math.exp(-t * 90)); } for (const at of [3.1, 9.3, 16.1, 26.2]) { if (at > long) continue; const f = new Filter(); s.put(clack, Math.round(at * RATE), 0.9, 0.5 * (r() - 0.5), 0.13, (t) => f.run((r() - 0.5) * 2, 5200, 0.7).band * Math.exp(-t * 5)); }
  const air = room(mix(n, [rush, 0.3], [cry, 0.9], [clack, 0.6]), 1.6, 1.1, 2600, 0.04); return finish(mix(n, [rush, 1], [cry, 0.55], [clack, 0.6], [wide(air, 1.6), 1.0]), { low: 0, head: 12, limit: 5 });
}

if (import.meta.main) { const { wav } = await import('./listen.ts'), [out = '.'] = process.argv.slice(2); for (const [n, f] of Object.entries({ organ, rides })) { const x = f(); await wav(`${out}/${n}.wav`, x, RATE); console.log(n, (x[0]!.length / RATE).toFixed(2), 's, seam', Math.max(...x.map((c) => Math.abs(c[0]! - c.at(-1)!))).toFixed(4)); } }
