/**
 * What it sounds like when a car sends something light flying: thin metal that rings, hollow plastic, wood and chairs, bags. Worked out like the engines in drive.ts: the blow is a few
 * resonances of the thing that die away, then it lands and hits the ground a few times more, softer and closer together.
 */
import { cornerGain, cornerTone, SOUND } from './acoustics.ts';
import { falloff, lowpass, type Desk, type Head } from './desk.ts';

export type Din = 'clank' | 'hollow' | 'rattle' | 'soft';
/** `tones`: Hz and seconds until each has died away; `noise`: how much of the blow is noise, how long and how dull that is; `again`: how often it hits the ground, and in how many seconds. */
interface Shape { seconds: number; tones: readonly (readonly [number, number])[]; noise: [amount: number, seconds: number, dull: number]; again: [times: number, seconds: number, strength: number] }
const SHAPES: Record<Din, Shape> = {
  clank: { seconds: 1.3, tones: [[318, 0.09], [547, 0.16], [893, 0.21], [1371, 0.17], [2063, 0.14], [2917, 0.1], [4210, 0.06], [5630, 0.035]], noise: [0.7, 0.006, 0.2], again: [4, 0.85, 0.5] },
  hollow: { seconds: 0.9, tones: [[118, 0.07], [207, 0.085], [334, 0.06], [521, 0.04], [840, 0.022]], noise: [0.9, 0.012, 0.72], again: [3, 0.6, 0.55] },
  rattle: { seconds: 0.9, tones: [[283, 0.03], [470, 0.034], [742, 0.028], [1190, 0.02], [1880, 0.013]], noise: [0.8, 0.005, 0.45], again: [7, 0.7, 0.75] },
  soft: { seconds: 0.55, tones: [[74, 0.05], [131, 0.035]], noise: [1.6, 0.07, 0.8], again: [2, 0.32, 0.4] },
};
/** So many different ones of each. */ const TAKES = 3, RATE = 24000; /** At most so many at a time. */ const MOST = 5;

function work(s: Shape, rnd: () => number): AudioBuffer {
  const n = Math.round(s.seconds * RATE), x = new Float32Array(n), blows: [at: number, force: number][] = [[0, 1]]; let t = 0.1 + 0.08 * rnd(), gap = (s.again[1] / s.again[0]) * 1.5; for (let k = 0; k < s.again[0] && t < s.again[1]; k++) { blows.push([t, s.again[2] ** (k + 1) * (0.6 + 0.8 * rnd())]); t += gap * (0.6 + 0.8 * rnd()); gap *= 0.72; }
  const bend = 0.92 + 0.16 * rnd(), last = n - 1; for (const [at, force] of blows) {
    const from = Math.round(at * RATE); let dull = 0; for (const [f, die] of s.tones) { const a = force * (0.35 + 0.9 * rnd()), w = (2 * Math.PI * f * bend * (0.98 + 0.04 * rnd())) / RATE, p = rnd() * 6.283, end = Math.min(last, from + Math.round(die * 7 * RATE)); for (let i = from; i < end; i++) { const q = (i - from) / RATE; x[i]! += a * Math.sin(w * (i - from) + p) * Math.exp(-q / die) * Math.min(1, q / 0.0008); } }
    const [amount, long, soft] = s.noise, end = Math.min(last, from + Math.round(long * 7 * RATE)); for (let i = from; i < end; i++) { dull += (2 * rnd() - 1 - dull) * (1 - soft); x[i]! += dull * amount * force * (1 + 2 * soft) * Math.exp(-(i - from) / RATE / long); }
  }
  let peak = 0; for (let i = 0; i < n; i++) { if (i > n * 0.85) x[i]! *= (n - i) / (n * 0.15); peak = Math.max(peak, Math.abs(x[i]!)); } for (let i = 0; i < n; i++) x[i]! *= 0.8 / (peak || 1); const b = new AudioBuffer({ length: n, numberOfChannels: 1, sampleRate: RATE }); b.copyToChannel(x, 0); return b;
}

export class Clatter {
  private readonly takes = new Map<Din, AudioBuffer[]>(); private playing = 0; private last = -1;
  constructor(private readonly desk: Desk) {}
  private take(kind: Din): AudioBuffer { const r = this.desk.rnd; let l = this.takes.get(kind); if (!l) this.takes.set(kind, (l = [])); let k = Math.floor(r() * TAKES); if (k === this.last) k = (k + 1) % TAKES; this.last = k; return (l[k] ??= work(SHAPES[kind], r)); }
  hit(kind: Din, hard: number): void {
    const d = this.desk, c = d.ctx, r = d.rnd; if (this.playing >= MOST) return; const b = this.take(kind);
    const s = c.createBufferSource(), g = c.createGain(), f = lowpass(c, 1400 + 8500 * hard); s.buffer = b; s.playbackRate.value = (1.06 - 0.16 * hard) * (0.95 + 0.1 * r()); g.gain.value = LEVEL[kind] * (0.1 + 0.9 * hard); s.connect(f).connect(g).connect(d.bus.steps); this.playing++; s.onended = () => { this.playing--; s.disconnect(); f.disconnect(); g.disconnect(); }; s.start(d.now);
  }
  /** The same at a point of the city, heard from the street; `extra`: metres of detour round a corner. */
  hitAt(kind: Din, hard: number, head: Head, x: number, z: number, extra: number): void {
    const d = this.desk, c = d.ctx, r = d.rnd; head.at(x, z, 0.4); const far = head.d + extra, gain = LEVEL[kind] * (0.1 + 0.9 * hard) * falloff(far, 13) * cornerGain(extra) * d.open; if (this.playing >= MOST || far > 320 || gain < 1e-3) return;
    const s = c.createBufferSource(), g = c.createGain(), f = lowpass(c, Math.min(1400 + 8500 * hard, head.tone, cornerTone(extra))), p = c.createStereoPanner(), e = c.createGain(); s.buffer = this.take(kind); s.playbackRate.value = (1.06 - 0.16 * hard) * (0.95 + 0.1 * r()); g.gain.value = gain; p.pan.value = Math.max(-1, Math.min(1, head.pan)); e.gain.value = 0.35;
    s.connect(f).connect(g).connect(p).connect(d.bus.events); g.connect(e).connect(d.echo); this.playing++; s.onended = () => { this.playing--; for (const n of [s, f, g, p, e]) n.disconnect(); }; s.start(d.now + far / SOUND);
  }
}
/** Thin metal carries farther than a bag. */
const LEVEL: Record<Din, number> = { clank: 1, hollow: 1.1, rattle: 1, soft: 0.85 };
