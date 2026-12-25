/**
 * The lift of the CN Tower, made here from sines and noise: the hum of its motor, the bell when it has come to a floor, and its doors, which roll and meet with a soft thud. Wind and
 * ventilation are the recordings every other place uses, too (under.ts).
 */
import { Knob, type Desk } from './desk.ts';

type Kind = 'bell' | 'liftopen' | 'liftclose';
export class Hoist {
  private hum: { src: AudioBufferSourceNode; level: Knob; speed: Knob; gain: GainNode } | null = null; private quiet = 0; private readonly made = new Map<string, AudioBuffer>();
  constructor(private readonly desk: Desk) {}
  private buffer(name: string, seconds: number, fill: (o: Float32Array, r: number) => void): AudioBuffer { let b = this.made.get(name); if (!b) { const c = this.desk.ctx, r = c.sampleRate; b = c.createBuffer(1, Math.ceil(r * seconds), r); fill(b.getChannelData(0), r); this.made.set(name, b); } return b; }
  /** Every control step: how loud the motor is, and how fast it turns (1 = full speed). It costs nothing while it is silent. */
  set(level: number, rate: number): void {
    const d = this.desk, c = d.ctx; if (!this.hum) {
      if (level <= 1e-4) return; // four whole seconds of partials with whole numbers of waves: a loop without a seam, that beats a little
      const b = this.buffer('hum', 4, (o, r) => { const parts = [[47, 0.5], [47.25, 0.32], [94, 0.4], [94.5, 0.2], [141, 0.16], [188.25, 0.12], [282, 0.05], [376.5, 0.03]] as const; for (let i = 0; i < o.length; i++) { let v = 0; for (const [hz, a] of parts) v += a * Math.sin((2 * Math.PI * hz * i) / r); o[i] = v * 0.6; } });
      const src = c.createBufferSource(), gain = c.createGain(); src.buffer = b; src.loop = true; gain.gain.value = 0; src.connect(gain).connect(d.bus.events); src.start(); this.hum = { src, gain, level: new Knob(gain.gain, 0.35, 0), speed: new Knob(src.playbackRate, 0.2, rate, 0.002) }; this.quiet = 0;
    }
    const h = this.hum; h.level.to(level, d.now); h.speed.to(rate, d.now); this.quiet = level > 1e-4 ? 0 : this.quiet + d.dt; if (this.quiet > 3) { h.src.stop(); h.src.disconnect(); h.gain.disconnect(); this.hum = null; }
  }
  play(kind: Kind, gain: number, pan: number, tone: number): void {
    const d = this.desk, c = d.ctx; if (gain < 0.01) return;
    const b = kind === 'bell' ? this.buffer(kind, 1.9, (o, r) => { for (let i = 0; i < o.length; i++) { const t = i / r, w = 2 * Math.PI * 1046.5 * t; o[i] = Math.min(1, t / 0.003) * (Math.sin(w) * Math.exp(-t * 3.4) + 0.32 * Math.sin(2.004 * w) * Math.exp(-t * 6) + 0.14 * Math.sin(3.01 * w) * Math.exp(-t * 11)) * Math.min(1, (1.9 - t) * 8) * 0.5; } })
      : this.buffer(kind, 2.3, (o, r) => { // rollers in their track, and at the end the leaves meet, or reach their stops
        let low = 0, mid = 0, seed = 7; for (let i = 0; i < o.length; i++) { const t = i / r, u = Math.min(1, t / 2), way = Math.sin(Math.PI * u) ** 0.8; seed = (seed * 16807) % 2147483647; const n = (seed / 1073741823.5 - 1); low += (n - low) * 0.035; mid += (n - mid) * 0.16; const e = t - 1.93; o[i] = way * (0.5 * (mid - low) * (0.8 + 0.2 * Math.sin(2 * Math.PI * 13 * t * (0.6 + 0.4 * way))) + 0.55 * low) + (e > 0 ? (kind === 'liftclose' ? 0.5 : 0.22) * Math.exp(-e * 26) * (Math.sin(2 * Math.PI * 82 * e) + 0.4 * (mid - low)) : 0); } });
    const q = c.createBufferSource(), g = c.createGain(), p = c.createStereoPanner(), f = c.createBiquadFilter(), e = c.createGain(); q.buffer = b; f.type = 'lowpass'; f.frequency.value = Math.min(kind === 'bell' ? 7000 : 3200, tone); g.gain.value = (kind === 'bell' ? 0.13 : 0.3) * gain; p.pan.value = Math.max(-1, Math.min(1, pan)); e.gain.value = 0.25;
    q.connect(f).connect(g).connect(p).connect(d.bus.events); g.connect(e).connect(d.echo); q.onended = () => { for (const n of [q, f, g, p, e]) n.disconnect(); }; q.start(d.now + 0.02);
  }
}
