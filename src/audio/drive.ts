/**
 * The vehicle the visitor drives, heard from its seat or from behind: engine, road, wind, horn, doors and knocks (tyres at their limit and brakes: tyres.ts). Under the recorded idling runs an engine that is
 * worked out: every ignition is a pulse, each cylinder a little different, and all of it speeds up and slows down with the crankshaft. In a car the city stays outside.
 */
import { Clatter, type Din } from './clatter.ts';
import { clamp01, fader, Knob, Loop, lowpass, type Desk } from './desk.ts';
import { smoothstep, type Scene } from './scene.ts';
import { Tyres } from './tyres.ts';
import type { Break, Hurt } from '../drive/hurt.ts';

export interface AtWheel {
  /** Which engine, its revs, those of the red line, how hard it works 0..1. */ voice: 'engine' | 'diesel' | 'supercar' | 'electric' | 'none'; rpm: number; red: number; load: number;
  /** Pitch and level of this model among others, and how much of it comes into the cabin. */ pitch: number; level: number; inside: number;
  kmh: number; gear: string; /** How far the tyres slide, 0..1. */ slide: number; /** Share of their grip that they use, 0..1; how fast the tread is dragged over the road, m/s; how hard the brakes press, 0..1. */ strain: number; skid: number; brake: number;
  /** kg, and how uneven the ground is: up to 0.2 where it is paved. */ mass: number; rough: number; horn: boolean; /** Sits inside, or looks from behind. */ seat: boolean; bike: boolean;
  /** Which vehicle, VT; how far the pedal is down, 0..1; a gear is being changed; the limiter holds it at its top speed; and what is wrong with it, see drive/hurt.ts. */ type: number; gas: number; shifting: boolean; limited: boolean; hurt: Hurt;
  /** What there was to hear once since the last frame; emptied here. x, z: where, if it was not the visitor's own vehicle. */ knocks: { kind: 'door' | 'bump' | 'crash' | 'bell' | Break | Din; hard: number; x?: number; z?: number }[];
}
type Kind = 'four' | 'six' | 'ten' | 'motor' | 'ratchet' | 'low' | 'high' | 'beep';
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
  low: (c) => chord(c, [262, 330]), high: (c) => chord(c, [415, 523]),
};

/** One of the sounds above, endless, that only exists while it is heard. */
class Hum {
  private src: AudioBufferSourceNode | null = null; private speed!: Knob; private readonly g: GainNode; private readonly level: Knob; private quiet = 0; private buffer: AudioBuffer | null = null;
  constructor(private readonly desk: Desk, private readonly kind: Kind, out: AudioNode, tau: number) { this.g = desk.ctx.createGain(); this.g.connect(out); this.level = new Knob(this.g.gain, tau, 0); }
  set(level: number, rate = 1): void {
    const d = this.desk; if (level > 2e-4) { if (!this.src) { const s = (this.src = d.ctx.createBufferSource()); s.buffer = this.buffer ??= SHAPES[this.kind](d.ctx, d.rnd); s.loop = true; s.connect(this.g); this.speed = new Knob(s.playbackRate, 0.03, rate, 0.001); s.start(); } this.quiet = 0; this.level.to(level, d.now); this.speed.to(rate, d.now); }
    else if (this.src) { this.level.to(0, d.now); if ((this.quiet += d.dt) > 0.8) { this.src.stop(); this.src.disconnect(); this.src = null; } }
  }
}

export class Wheel {
  /** 1 = the doors are shut and the city is outside, see `Desk.shut`. */ private shut = 0; private load = 0; private v = 0; private tone: Knob; private readonly loops: Loop[]; private readonly hums: Hum[];
  private readonly idle: Loop; private readonly diesel: Loop; private readonly wild: Loop; private readonly tyre: Loop; private readonly wet: Loop; private readonly wind: Loop; private readonly roof: Loop; private readonly tyres: Tyres;
  private readonly four: Hum; private readonly six: Hum; private readonly ten: Hum; private readonly motor: Hum; private readonly ratchet: Hum; private readonly low: Hum; private readonly high: Hum; private readonly beep: Hum;
  constructor(private readonly desk: Desk) {
    const c = desk.ctx, out = desk.bus.steps, machine = lowpass(c, 900), room = fader(c); machine.connect(room).connect(out); this.tone = new Knob(machine.frequency, 0.12, 900, 0.02); const L = (name: 'engine' | 'diesel' | 'supercar' | 'tyre' | 'tyreWet' | 'wind' | 'awning', to: AudioNode, tau = 0.12): Loop => new Loop(desk, name, to, { tau, below: true });
    this.idle = L('engine', machine); this.diesel = L('diesel', machine); this.wild = L('supercar', machine, 0.07); this.tyre = L('tyre', machine); this.wet = L('tyreWet', machine); this.wind = L('wind', machine, 0.4); this.roof = L('awning', out, 0.5); this.loops = [this.idle, this.diesel, this.wild, this.tyre, this.wet, this.wind, this.roof]; this.tyres = new Tyres(desk, out); this.clatter = new Clatter(desk);
    const H = (k: Kind, tau = 0.06): Hum => new Hum(desk, k, machine, tau); this.four = H('four'); this.six = H('six'); this.ten = H('ten', 0.045); this.motor = H('motor', 0.09); this.ratchet = new Hum(desk, 'ratchet', out, 0.04); this.low = new Hum(desk, 'low', out, 0.012); this.high = new Hum(desk, 'high', out, 0.012); this.beep = H('beep', 0.01); this.hums = [this.four, this.six, this.ten, this.motor, this.ratchet, this.low, this.high, this.beep];
  }
  private readonly clatter: Clatter;
  /** Every frame: what happens once. */
  knock(w: AtWheel): void {
    const d = this.desk, heavy = w.voice === 'diesel' ? 0.78 : 1; for (const { kind, hard } of w.knocks) {
      if (kind === 'door') d.shot('slam', { gain: 0.2 + 0.5 * hard, rate: (hard < 0.6 ? 1.35 : 0.95) * heavy, dark: hard < 0.6 ? 3200 : 5200, out: 'steps', late: 0.3 }); else if (kind === 'bell') d.shot('bell', { gain: 0.5, out: 'steps', late: 0.2, echo: 0.1 });
      else if (kind === 'clank' || kind === 'hollow' || kind === 'rattle' || kind === 'soft') this.clatter.hit(kind, hard); else if (kind === 'metalpart' || kind === 'plasticpart') this.clatter.hit(kind === 'metalpart' ? 'clank' : 'hollow', hard);
      else if (kind === 'bump') d.shot('slam', { gain: 0.12 + 0.6 * hard, rate: 0.6 * heavy, dark: 700 + 900 * hard, out: 'steps', late: 0.15 });
      else { d.shot('slam', { gain: 0.5 + 0.8 * hard, rate: 0.52 * heavy, dark: 2600, out: 'steps', late: 0.15 }); d.shot('slam', { gain: 0.3 + 0.5 * hard, rate: 1.7, dark: 7000, after: 0.012, out: 'steps', late: 0.15 }); d.shot('slam', { gain: 0.25 * hard, rate: 0.8, dark: 4200, after: 0.09, out: 'steps', late: 0.15 }); }
    } w.knocks.length = 0;
  }
  /** Every control step. */
  update(s: Scene, w: AtWheel | null): void {
    const d = this.desk, to = w && w.seat && !w.bike ? 1 : 0; this.shut += (to - this.shut) * Math.min(1, s.dt * 5); if (this.shut < 0.004) this.shut = 0; d.shut = this.shut; if (!w) { for (const l of this.loops) l.set(0); for (const h of this.hums) h.set(0); this.tyres.hush(); this.load = 0; return; }
    const v = w.kmh / 3.6, k = v / 13.9, inside = this.shut, dry = (1 - 0.35 * s.wet) * (1 - 0.6 * s.snow), slow = this.v - v; this.v = v; this.load += (w.load - this.load) * Math.min(1, s.dt * 9); const load = this.load, revs = clamp01(w.rpm / w.red); this.tyres.update(s, w, inside);
    if (w.bike) {
      this.tone.to(9000, d.now); this.tyre.set(0.5 * k ** 1.2 * dry, 1.25 + 0.2 * k); this.wet.set(0.7 * s.wet * k, 1.2 + 0.2 * k); this.wind.set(0); this.ratchet.set(v > 0.8 && w.load < 0.04 ? 0.16 : 0, Math.max(0.15, v / ROLLING)); this.motor.set(w.voice === 'electric' ? 0.05 * load : 0, 0.5 + 0.09 * v); for (const l of [this.idle, this.diesel, this.wild, this.roof]) l.set(0); for (const h of [this.four, this.six, this.ten, this.low, this.high, this.beep]) h.set(0); return;
    }
    // from the seat an engine is mostly its low notes, and the harder it works, the more of the rest comes through the bulkhead; from behind one hears the exhaust
    const through = w.inside * (1 - inside) + inside * w.inside, far = 1 - inside; this.tone.to(inside > 0.5 ? 380 + 1500 * through * (0.35 + 0.65 * load) + 900 * revs * through : 2600 + 5200 * load, d.now); const loud = 0.8 * w.level * (inside * (0.35 + 0.85 * through) + far * 0.8), r = w.rpm / AT;
    const start = 1 - smoothstep(1300, 2600, w.rpm), four = w.voice === 'engine' ? loud * (0.22 + 1.05 * load + 0.75 * revs ** 1.5) : 0, six = w.voice === 'diesel' ? loud * (0.55 + 1.15 * load + 0.3 * revs) : 0, ten = w.voice === 'supercar' ? loud * (0.25 + 1.05 * load + 0.65 * revs) : 0;
    this.four.set(four, r * w.pitch); this.six.set(six * 0.8, r * w.pitch * 1.1); this.ten.set(ten, r * w.pitch); this.idle.set(w.voice === 'engine' ? loud * (0.5 * start + 0.25 * load) : 0, Math.min(2.6, (w.rpm / 760) ** 0.62) * w.pitch); this.diesel.set(w.voice === 'diesel' ? loud * (0.7 + 0.5 * load) : 0, Math.min(2.1, (w.rpm / 640) ** 0.6) * w.pitch); this.wild.set(w.voice === 'supercar' ? loud * (0.35 + 0.9 * load) : 0, Math.min(3.2, (w.rpm / 950) ** 0.58) * w.pitch);
    this.motor.set(w.voice === 'electric' ? (0.05 + 0.22 * load + 0.05 * smoothstep(0, 6, slow / Math.max(s.dt, 1e-3))) * smoothstep(0.5, 9, v) * (0.5 + 0.5 * inside) : 0, (0.22 + 0.062 * v) * w.pitch);
    // the road: the tyres are louder than most engines from 50 km/h on, and from 80 the wind is louder than both; a bend makes them work, which is a little more of the same
    const leans = 1 + 0.22 * smoothstep(0.25, 0.8, w.strain); this.tyre.set((0.5 * k ** 1.15 * dry + 0.06 * Math.min(1, v)) * leans * (inside > 0.5 ? 0.9 : 1.15), 0.72 + 0.2 * k); this.wet.set(0.75 * s.wet * k ** 1.1, 0.85 + 0.14 * k); this.wind.set(0.6 * smoothstep(9, 42, v) ** 1.2 * (0.6 + 0.4 * inside), 0.8 + 0.012 * v); this.roof.set(0.75 * inside * smoothstep(0.03, 0.8, s.rain), 0.82);
    const big = w.voice === 'diesel'; this.beep.set(big && w.gear === 'R' ? 0.22 : 0, 1); this.low.set(w.horn && big ? 1.1 - 0.35 * inside : 0); this.high.set(w.horn && !big ? 0.9 - 0.2 * inside : 0, w.pitch ** 0.5);
  }
}
