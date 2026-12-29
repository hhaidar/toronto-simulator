/**
 * What it sounds like when a car sends something light flying: thin metal that rings, hollow plastic, wood and chairs, bags. Worked out like the engines in drive.ts: the blow is a few
 * resonances of the thing that die away, then it lands and hits the ground a few times more, softer and closer together.
 */
import { cornerGain, cornerTone, SOUND } from './acoustics.ts';
import { falloff, lowpass, type Desk, type Head } from './desk.ts';

export type Din = 'clank' | 'hollow' | 'rattle' | 'soft';
/** What rains down after a crash: glass crumbs, a pane that cracks, small parts that come to rest. */ export type Bits = 'crumbs' | 'crack' | 'bits';
/** `tones`: Hz and seconds until each has died away; `noise`: how much of the blow is noise, how long and how dull that is; `again`: how often it hits the ground, and in how many seconds. */
interface Shape { seconds: number; tones: readonly (readonly [number, number])[]; noise: [amount: number, seconds: number, dull: number]; again: [times: number, seconds: number, strength: number] }
const SHAPES: Record<Din, Shape> = {
  clank: { seconds: 1.3, tones: [[318, 0.09], [547, 0.16], [893, 0.21], [1371, 0.17], [2063, 0.14], [2917, 0.1], [4210, 0.06], [5630, 0.035]], noise: [0.7, 0.006, 0.2], again: [4, 0.85, 0.5] },
  hollow: { seconds: 0.9, tones: [[118, 0.07], [207, 0.085], [334, 0.06], [521, 0.04], [840, 0.022]], noise: [0.9, 0.012, 0.72], again: [3, 0.6, 0.55] },
  rattle: { seconds: 0.9, tones: [[283, 0.03], [470, 0.034], [742, 0.028], [1190, 0.02], [1880, 0.013]], noise: [0.8, 0.005, 0.45], again: [7, 0.7, 0.75] },
  soft: { seconds: 0.55, tones: [[74, 0.05], [131, 0.035]], noise: [1.6, 0.07, 0.8], again: [2, 0.32, 0.4] },
};
/** `count` pieces that fall within `spread` seconds, most of them early, or all at once with a few late ones; Hz from and to, seconds until each has died away. */
const RAIN: Record<Bits, { seconds: number; count: number; spread: number; from: number; to: number; die: readonly [number, number]; snap: number }> = {
  crumbs: { seconds: 2, count: 130, spread: 0.36, from: 2900, to: 11500, die: [0.003, 0.013], snap: 0 }, crack: { seconds: 0.4, count: 7, spread: 0.05, from: 1700, to: 8200, die: [0.003, 0.011], snap: 1 }, bits: { seconds: 1.5, count: 16, spread: 0.4, from: 620, to: 5200, die: [0.006, 0.045], snap: 0 },
};
/** So many different ones of each. */ const TAKES = 4, RATE = 24000; /** At most so many at a time. */ const MOST = 7;

function work(s: Shape, rnd: () => number): AudioBuffer {
  const n = Math.round(s.seconds * RATE), x = new Float32Array(n), blows: [at: number, force: number][] = [[0, 1]]; let t = 0.1 + 0.08 * rnd(), gap = (s.again[1] / s.again[0]) * 1.5; for (let k = 0; k < s.again[0] && t < s.again[1]; k++) { blows.push([t, s.again[2] ** (k + 1) * (0.6 + 0.8 * rnd())]); t += gap * (0.6 + 0.8 * rnd()); gap *= 0.72; }
  const bend = 0.92 + 0.16 * rnd(), last = n - 1; for (const [at, force] of blows) {
    const from = Math.round(at * RATE); let dull = 0; for (const [f, die] of s.tones) { const a = force * (0.35 + 0.9 * rnd()), w = (2 * Math.PI * f * bend * (0.98 + 0.04 * rnd())) / RATE, p = rnd() * 6.283, end = Math.min(last, from + Math.round(die * 7 * RATE)); for (let i = from; i < end; i++) { const q = (i - from) / RATE; x[i]! += a * Math.sin(w * (i - from) + p) * Math.exp(-q / die) * Math.min(1, q / 0.0008); } }
    const [amount, long, soft] = s.noise, end = Math.min(last, from + Math.round(long * 7 * RATE)); for (let i = from; i < end; i++) { dull += (2 * rnd() - 1 - dull) * (1 - soft); x[i]! += dull * amount * force * (1 + 2 * soft) * Math.exp(-(i - from) / RATE / long); }
  }
  let peak = 0; for (let i = 0; i < n; i++) { if (i > n * 0.85) x[i]! *= (n - i) / (n * 0.15); peak = Math.max(peak, Math.abs(x[i]!)); } for (let i = 0; i < n; i++) x[i]! *= 0.8 / (peak || 1); const b = new AudioBuffer({ length: n, numberOfChannels: 1, sampleRate: RATE }); b.copyToChannel(x, 0); return b;
}

/** Every piece is a tick and two notes that hardly ring; there are no two alike. */
function rain(kind: Bits, rnd: () => number): AudioBuffer {
  const q = RAIN[kind], rate = 44100, n = Math.round(q.seconds * rate), x = new Float32Array(n), piece = (at: number, a: number, f: number, die: number): void => { const from = Math.round(at * rate), end = Math.min(n, from + Math.round(die * 8 * rate)), w = (2 * Math.PI * f) / rate, k = 1.45 + 0.9 * rnd(), p = rnd() * 6.283; for (let i = from; i < end; i++) { const t = (i - from) / rate; x[i]! += a * Math.exp(-t / die) * Math.min(1, t / 0.00012) * (Math.sin(w * (i - from) + p) + (f * k < 16000 ? 0.6 * Math.sin(w * k * (i - from)) : 0)) + (t < 0.0009 ? a * 0.8 * (2 * rnd() - 1) * (1 - t / 0.0009) : 0); } };
  if (q.snap) for (let k = 0; k < 5; k++) piece(0.0004 * k, 1, q.from * (1 + 0.8 * k) * (0.9 + 0.2 * rnd()), q.die[1]); for (let k = 0; k < q.count; k++) { const t = 0.002 - Math.log(1 - 0.985 * rnd()) * q.spread; if (t < q.seconds - 0.1) piece(t, (0.12 + 0.88 * rnd() ** 3) * (kind === 'bits' ? Math.exp(-t / 0.8) : 0.8), q.from * (q.to / q.from) ** rnd(), q.die[0] + (q.die[1] - q.die[0]) * rnd() ** 2); }
  let peak = 0; for (const v of x) peak = Math.max(peak, Math.abs(v)); for (let i = 0; i < n; i++) x[i]! *= (0.8 / (peak || 1)) * Math.min(1, (n - i) / 2000); const b = new AudioBuffer({ length: n, numberOfChannels: 1, sampleRate: rate }); b.copyToChannel(x, 0); return b;
}

export class Clatter {
  private readonly takes = new Map<Din | Bits, AudioBuffer[]>(); private playing = 0; private readonly last = new Map<Din | Bits, number>();
  constructor(private readonly desk: Desk) {}
  private take(kind: Din | Bits): AudioBuffer { const r = this.desk.rnd; let l = this.takes.get(kind); if (!l) this.takes.set(kind, (l = [])); let k = Math.floor(r() * TAKES); if (k === this.last.get(kind)) k = (k + 1) % TAKES; this.last.set(kind, k); return (l[k] ??= kind in RAIN ? rain(kind as Bits, r) : work(SHAPES[kind as Din], r)); }
  /** `after`: seconds from now; `inside`: 1 = heard from the seat of a car. */
  hit(kind: Din | Bits, hard: number, after = 0, inside = 0): void {
    const d = this.desk, c = d.ctx, r = d.rnd; if (this.playing >= MOST) return; const b = this.take(kind);
    const s = c.createBufferSource(), g = c.createGain(), f = lowpass(c, (1400 + 8500 * hard) * (kind === 'crumbs' ? 2 : 1) * (1 - 0.5 * inside)); s.buffer = b; s.playbackRate.value = (1.06 - 0.16 * hard) * (0.95 + 0.1 * r()); g.gain.value = LEVEL[kind] * (0.1 + 0.9 * hard); s.connect(f).connect(g).connect(d.bus.steps); this.playing++; s.onended = () => { this.playing--; s.disconnect(); f.disconnect(); g.disconnect(); }; s.start(d.now + after);
  }
  /** The same at a point of the city, heard from the street; `extra`: metres of detour round a corner. */
  hitAt(kind: Din | Bits, hard: number, head: Head, x: number, z: number, extra: number, after = 0): void {
    const d = this.desk, c = d.ctx, r = d.rnd; head.at(x, z, 0.4); const far = head.d + extra, gain = LEVEL[kind] * (0.1 + 0.9 * hard) * falloff(far, 13) * cornerGain(extra) * d.open; if (this.playing >= MOST || far > 320 || gain < 1e-3) return;
    const s = c.createBufferSource(), g = c.createGain(), f = lowpass(c, Math.min(1400 + 8500 * hard, head.tone, cornerTone(extra))), p = c.createStereoPanner(), e = c.createGain(); s.buffer = this.take(kind); s.playbackRate.value = (1.06 - 0.16 * hard) * (0.95 + 0.1 * r()); g.gain.value = gain; p.pan.value = Math.max(-1, Math.min(1, head.pan)); e.gain.value = 0.35;
    s.connect(f).connect(g).connect(p).connect(d.bus.events); g.connect(e).connect(d.echo); this.playing++; s.onended = () => { this.playing--; for (const n of [s, f, g, p, e]) n.disconnect(); }; s.start(d.now + after + far / SOUND);
  }
}
/** Thin metal carries farther than a bag. */
const LEVEL: Record<Din | Bits, number> = { clank: 1, hollow: 1.1, rattle: 1, soft: 0.85, crumbs: 0.95, crack: 1.25, bits: 0.6 };
