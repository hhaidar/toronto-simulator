/**
 * Sounds that are worked out once and then go round: horns, the ratchet of a bicycle, the beep of a truck that reverses. And engines for browsers without an audio worklet: every ignition is a
 * pulse, each cylinder a little different, and all of it speeds up and slows down with the crankshaft. That is less than audio/engine.ts does (there the pipes keep their notes), but it never fails.
 */
import type { AtWheel } from './drive.ts';
import { Knob, Loop, lowpass, type Desk } from './desk.ts';
import { smoothstep, type Scene } from './scene.ts';

export type Kind = 'four' | 'six' | 'ten' | 'motor' | 'ratchet' | 'low' | 'high' | 'beep' | 'steam';
/** Revs at which the engines are worked out, and m/s at which the freewheel is. */ const AT = 2400, ROLLING = 5;

/** A loop of `seconds`, filled by `f` and brought to the level that recorded loops have. */
function made(c: BaseAudioContext, seconds: number, f: (x: Float32Array, rate: number) => void): AudioBuffer {
  const rate = 24000, n = Math.round(seconds * rate), b = new AudioBuffer({ length: n, numberOfChannels: 1, sampleRate: rate }), x = new Float32Array(n); void c; f(x, rate); let mean = 0, sum = 0; for (const v of x) mean += v / n; for (let i = 0; i < n; i++) { x[i]! -= mean; sum += x[i]! ** 2; } const k = 0.1 / Math.sqrt(sum / n || 1); for (let i = 0; i < n; i++) x[i]! *= k; b.copyToChannel(x, 0); return b;
}
/** `cylinders` fire one after the other for `revs` turns; `rough`: how different they are; `ring`: Hz of the pipes behind them. */
function engine(c: BaseAudioContext, cylinders: number, revs: number, rough: number, ring: readonly number[], die: number, rnd: () => number): AudioBuffer {
  const each = Array.from({ length: cylinders }, () => 1 + rough * (2 * rnd() - 1)); return made(c, (60 / AT) * revs, (x, rate) => {
    const n = x.length, shots = (cylinders / 2) * revs, gap = n / shots; for (let k = 0; k < shots; k++) { const a = each[k % cylinders]! * (1 + rough * 0.35 * (2 * rnd() - 1)), at = k * gap + rough * gap * 0.03 * (2 * rnd() - 1), hiss = 0.12 + rough * 0.25; for (let i = 0; i < gap * 4; i++) { const t = i / rate, e = Math.exp(-t / die) * (1 - Math.exp(-t / 0.0006)); let v = 0.9; for (const f of ring) v += Math.cos(2 * Math.PI * f * t); v += hiss * (2 * rnd() - 1) * 2; x[(Math.round(at) + i + n) % n]! += a * e * v; } }
  });
}
const chord = (c: BaseAudioContext, tones: readonly number[]): AudioBuffer => made(c, 1, (x, rate) => { for (let i = 0; i < x.length; i++) { const t = i / rate; for (const f of tones) for (let h = 1; h * f < 6500; h++) x[i]! += (Math.sin(2 * Math.PI * h * f * t + h * h * 0.7) / h ** 0.75) * (0.35 + Math.exp(-(((h * f - 2400) / 1100) ** 2))); } });
const SHAPES: Record<Kind, (c: BaseAudioContext, rnd: () => number) => AudioBuffer> = {
  four: (c, r) => engine(c, 4, 24, 0.1, [92, 210, 455], 0.0062, r), six: (c, r) => engine(c, 6, 24, 0.22, [70, 160, 610, 1250], 0.0048, r), ten: (c, r) => engine(c, 10, 24, 0.13, [240, 520, 1150], 0.0034, r),
  // whole numbers of periods in a second; the overtones of a motor are far apart
  motor: (c) => made(c, 1, (x, rate) => { for (let i = 0; i < x.length; i++) { const t = (2 * Math.PI * i) / rate; x[i] = Math.sin(400 * t) + 0.5 * Math.sin(1200 * t + 1) + 0.22 * Math.sin(2003 * t) + 0.3 * Math.sin(203 * t); } }),
  ratchet: (c, r) => made(c, 1.2, (x, rate) => { const clicks = 36, gap = x.length / clicks; for (let k = 0; k < clicks; k++) for (let i = 0; i < 260; i++) { const t = i / rate; x[Math.round(k * gap) + i]! += (0.8 + 0.4 * r()) * Math.exp(-t / 0.0016) * (Math.sin(2 * Math.PI * 3400 * t) + 0.6 * Math.sin(2 * Math.PI * 5100 * t)); } }),
  beep: (c) => made(c, 1, (x, rate) => { for (let i = 0; i < x.length * 0.5; i++) { const t = i / rate; x[i] = (Math.sin(2 * Math.PI * 1240 * t) + 0.3 * Math.sin(2 * Math.PI * 3720 * t)) * Math.min(1, t / 0.004, (0.5 - t) / 0.004); } }),
  // a leak under pressure: noise between 2 and 8 kHz, whose end runs into its beginning
  steam: (c, r) => made(c, 2.6, (x) => { let a = 0, b = 0; const n = x.length, y = new Float32Array(n + 2400); for (let i = 0; i < y.length; i++) { const v = 2 * r() - 1; a += (v - a) * 0.42; b += (a - b) * 0.8; y[i] = v - a + 0.5 * (a - b); } for (let i = 0; i < n; i++) x[i] = i < 2400 ? y[i]! * Math.sqrt(i / 2400) + y[n + i]! * Math.sqrt(1 - i / 2400) : y[i]!; }),
  low: (c) => chord(c, [262, 330]), high: (c) => chord(c, [415, 523]),
};

/** One of the sounds above, endless, that only exists while it is heard. */
export class Hum {
  private src: AudioBufferSourceNode | null = null; private speed!: Knob; private readonly g: GainNode; private readonly level: Knob; private quiet = 0; private buffer: AudioBuffer | null = null;
  constructor(private readonly desk: Desk, private readonly kind: Kind, out: AudioNode, tau: number) { this.g = desk.ctx.createGain(); this.g.connect(out); this.level = new Knob(this.g.gain, tau, 0); }
  set(level: number, rate = 1): void {
    const d = this.desk; if (level > 2e-4) { if (!this.src) { const s = (this.src = d.ctx.createBufferSource()); s.buffer = this.buffer ??= SHAPES[this.kind](d.ctx, d.rnd); s.loop = true; s.connect(this.g); this.speed = new Knob(s.playbackRate, 0.03, rate, 0.001); s.start(); } this.quiet = 0; this.level.to(level, d.now); this.speed.to(rate, d.now); }
    else if (this.src) { this.level.to(0, d.now); if ((this.quiet += d.dt) > 0.8) { this.src.stop(); this.src.disconnect(); this.src = null; } }
  }
}

/** Engines out of loops, where they cannot be worked out live. */
export class Hums {
  private readonly tone: Knob; private readonly idle: Loop; private readonly diesel: Loop; private readonly wild: Loop; private readonly four: Hum; private readonly six: Hum; private readonly ten: Hum; private readonly motor: Hum; private v = 0;
  constructor(private readonly desk: Desk, out: AudioNode) {
    const machine = lowpass(desk.ctx, 900); machine.connect(out); this.tone = new Knob(machine.frequency, 0.12, 900, 0.02); const L = (name: 'engine' | 'diesel' | 'supercar', tau = 0.12): Loop => new Loop(desk, name, machine, { tau, below: true }), H = (k: Kind, tau = 0.06): Hum => new Hum(desk, k, machine, tau);
    this.idle = L('engine'); this.diesel = L('diesel'); this.wild = L('supercar', 0.07); this.four = H('four'); this.six = H('six'); this.ten = H('ten', 0.045); this.motor = H('motor', 0.09);
  }
  hush(): void { for (const l of [this.idle, this.diesel, this.wild]) l.set(0); for (const h of [this.four, this.six, this.ten, this.motor]) h.set(0); }
  update(s: Scene, w: AtWheel, load: number, inside: number): void {
    const d = this.desk, v = w.kmh / 3.6, slow = this.v - v, revs = Math.min(1, w.rpm / w.red); this.v = v;
    // from the seat an engine is mostly its low notes, and the harder it works, the more of the rest comes through the bulkhead; from behind one hears the exhaust
    const through = w.inside, far = 1 - inside; this.tone.to(inside > 0.5 ? 380 + 1500 * through * (0.35 + 0.65 * load) + 900 * revs * through : 2600 + 5200 * load, d.now); const loud = 0.8 * w.level * (inside * (0.35 + 0.85 * through) + far * 0.8), r = w.rpm / AT;
    const start = 1 - smoothstep(1300, 2600, w.rpm), four = w.voice === 'engine' ? loud * (0.22 + 1.05 * load + 0.75 * revs ** 1.5) : 0, six = w.voice === 'diesel' ? loud * (0.55 + 1.15 * load + 0.3 * revs) : 0, ten = w.voice === 'supercar' ? loud * (0.25 + 1.05 * load + 0.65 * revs) : 0;
    this.four.set(four, r * w.pitch); this.six.set(six * 0.8, r * w.pitch * 1.1); this.ten.set(ten, r * w.pitch); this.idle.set(w.voice === 'engine' ? loud * (0.5 * start + 0.25 * load) : 0, Math.min(2.6, (w.rpm / 760) ** 0.62) * w.pitch); this.diesel.set(w.voice === 'diesel' ? loud * (0.7 + 0.5 * load) : 0, Math.min(2.1, (w.rpm / 640) ** 0.6) * w.pitch); this.wild.set(w.voice === 'supercar' ? loud * (0.35 + 0.9 * load) : 0, Math.min(3.2, (w.rpm / 950) ** 0.58) * w.pitch);
    this.motor.set(w.voice === 'electric' ? (0.05 + 0.22 * load + 0.05 * smoothstep(0, 6, slow / Math.max(s.dt, 1e-3))) * smoothstep(0.5, 9, v) * (0.5 + 0.5 * inside) : 0, (0.22 + 0.062 * v) * w.pitch);
  }
}
