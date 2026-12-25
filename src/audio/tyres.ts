/**
 * Tyres and brakes of the visitor's own vehicle, out of real recordings (docs/credits/audio.md). What one hears follows from what the tyres do (drive/motion.ts) and never from the
 * key that is pressed. Rolling is drive.ts. When the tread works hard it rubs, without any tone; near the limit in a bend it sings, around 950 Hz; dragged over the road it howls,
 * rougher and lower. In the recordings the pitch falls by a fifth as a skid dies down, and wavers all the time. Water, snow and loose ground take the tone away. Brakes themselves are
 * nearly silent; those of heavy vehicles let their air out when the pedal comes up and when they are parked.
 */
import { Knob, Loop, lowpass, type Desk } from './desk.ts';
import type { AtWheel } from './drive.ts';
import { smoothstep, type Scene } from './scene.ts';

/** Nobody needs these before somebody drives. */ const OWN = ['tyreScrub', 'tyreSing', 'tyreHowl', 'tyreDirt', 'airBrake'] as const;
/** kg from which a vehicle has air brakes, and of the car that the recordings sound like. */ const AIR = 6000, USUAL = 1550;

/** Strays around 0 by about `size`, and comes back within about `seconds`. */
class Stray {
  v = 0; constructor(private readonly size: number, private readonly seconds: number, private readonly rnd: () => number) {}
  next(dt: number): number { const k = Math.min(1, dt / this.seconds); this.v += -this.v * k + this.size * Math.sqrt(2 * k) * (this.rnd() + this.rnd() + this.rnd() - 1.5) * 2; return this.v; }
}

export class Tyres {
  private readonly scrub: Loop; private readonly sing: Loop; private readonly howl: Loop; private readonly dirt: Loop; private readonly spray: Loop; private readonly pads: Loop; private readonly loops: Loop[];
  private readonly tone: Knob; private readonly soft: Knob; private readonly bend: Stray; private readonly bend2: Stray; private readonly flutter: Stray; private ready = false; private turned = 0; private clock = 0;
  /** Of air brakes: hardest push since they were let go, seconds at a stand, parked, seconds until they may hiss again. */ private held = 0; private still = 0; private parked = true; private wait = 0; private heavy = false; /** Hardest braking of late, m/s². */ private hard = 0; private v = 0;
  constructor(private readonly desk: Desk, out: AudioNode) {
    const c = desk.ctx, body = lowpass(c, 15000), drum = lowpass(c, 480), loose = lowpass(c, 9000); body.connect(out); drum.connect(body); loose.connect(body); this.tone = new Knob(body.frequency, 0.12, 15000, 0.02); this.soft = new Knob(loose.frequency, 0.2, 9000, 0.02);
    const L = (name: 'tyreScrub' | 'tyreSing' | 'tyreHowl' | 'tyreDirt' | 'tyreWet', to: AudioNode, tau: number, tone = false): Loop => new Loop(desk, name, to, { tau, tone, below: true });
    this.scrub = L('tyreScrub', body, 0.06); this.sing = L('tyreSing', body, 0.07, true); this.howl = L('tyreHowl', body, 0.11, true); this.dirt = L('tyreDirt', loose, 0.08); this.spray = L('tyreWet', body, 0.09); this.pads = L('tyreScrub', drum, 0.1); this.loops = [this.scrub, this.sing, this.howl, this.dirt, this.spray, this.pads];
    this.bend = new Stray(0.022, 0.5, desk.rnd); this.bend2 = new Stray(0.018, 0.35, desk.rnd); this.flutter = new Stray(0.16, 0.11, desk.rnd);
  }
  /** Nobody drives any more: whoever leaves a bus parks it first. */
  hush(): void { for (const l of this.loops) l.set(0); if (this.heavy && !this.parked) this.hiss(2, 0.3, 9000); this.heavy = false; this.parked = true; this.held = this.still = this.hard = this.v = 0; }
  private hiss(variant: number, gain: number, dark: number): void { this.wait = 0.45; this.desk.shot('airBrake', { variant, gain, dark, out: 'steps', late: 0.4, echo: 0.12, stray: [0.06, 1.5] }); }

  /** `inside`: 1 = the doors are shut and one sits behind them. */
  update(s: Scene, w: AtWheel, inside: number): void {
    const d = this.desk, v = w.kmh / 3.6, far = 1 - inside, slow = (this.v - v) / Math.max(s.dt, 1e-3); this.v = v; this.clock += s.dt; if (!this.ready) { this.ready = true; for (const n of OWN) for (let k = 0; k < (n === 'airBrake' ? 1 : d.bank.count(n)); k++) void d.bank.ready(n, k); }
    const wander = this.bend.next(s.dt), wander2 = this.bend2.next(s.dt), shiver = Math.max(0.55, 1 + this.flutter.next(s.dt));
    // the cabin keeps out the treble first; how much of it depends on the car
    this.tone.to(inside > 0.5 ? 900 + 2400 * w.inside : 15000, d.now); const near = far + inside * (0.3 + 0.35 * w.inside);
    if (w.bike) { this.scrub.set(near * (0.34 * smoothstep(0.25, 0.6, w.slide) + 0.05 * w.brake * smoothstep(0.5, 3, v)) * (1 - 0.6 * s.snow), 1.45); this.spray.set(0.3 * s.wet * smoothstep(0.25, 0.6, w.slide), 1.3); for (const l of [this.sing, this.howl, this.dirt, this.pads]) l.set(0); return; }

    const loose = smoothstep(0.2, 0.42, w.rough), snow = s.snow, wet = s.wet * (1 - loose), firm = (1 - loose) * (1 - snow), size = Math.max(0.6, Math.min(1.06, (USUAL / w.mass) ** 0.2)), rubber = Math.min(1, (2700 / w.mass) ** 0.75), skid = w.skid;
    // --- the tread. A bend near the limit drags it at 2 to 5 m/s, a locked wheel at the speed of the car
    const works = smoothstep(0.7, 1, w.strain) * smoothstep(1, 8, v), full = smoothstep(5.5, 12, skid), rings = smoothstep(2, 5, skid), dies = smoothstep(0.6, 2.4, skid);
    // brakes at their limit let go and grab again several times a second
    const locks = w.brake > 0.6 && w.strain > 0.93 && skid > 0.045 * v && skid < 0.3 * v ? 0.72 + 0.28 * Math.sin(2 * Math.PI * 9 * this.clock) : 1;
    this.scrub.set(near * firm * (1 - 0.55 * wet) * (1 - 0.45 * rings * rubber * (1 - wet)) * locks * (0.62 * works * (0.42 + 0.58 * smoothstep(0, 4, skid)) + 0.2 * full), size * (0.86 + 0.16 * smoothstep(0, 8, skid)) * (1 + 0.5 * wander2));
    this.sing.set(near * firm * (1 - 0.96 * wet) * rubber * shiver * 0.7 * rings * (1 - 0.72 * full), size * (0.84 + 0.17 * smoothstep(1.5, 5.5, skid)) * (1 + wander));
    this.howl.set(near * firm * (1 - 0.96 * wet) * rubber * (0.6 + 0.4 * shiver) * (0.88 * full + 0.3 * dies * (1 - rings) * smoothstep(0.8, 1, skid / Math.max(1, v))), size * (0.84 + 0.18 * smoothstep(3, 13, skid)) * (1 + wander2));
    this.spray.set(near * wet * (1 - snow) * (0.22 * works + 0.5 * smoothstep(0.8, 9, skid)), 0.82 + 0.1 * smoothstep(2, 12, v));
    // snow only shoves aside, dull; earth and stones hiss and rattle
    const plough = Math.max(0.35 * smoothstep(0.75, 1, w.strain) * smoothstep(2, 9, v), smoothstep(0.7, 8, skid)); this.soft.to(snow > loose ? 1300 : 8000, d.now); this.dirt.set(near * plough * Math.max(0.62 * loose, 0.85 * snow), (snow > loose ? 0.6 : 0.92) * size * (1 + 0.6 * wander2));
    // --- the brakes. Pads rub on discs that never run quite true
    this.turned += (v / 0.33) * s.dt; const big = w.mass > AIR; this.pads.set(near * (big ? 0.8 : 0.5) * Math.sqrt(w.brake) * smoothstep(0.3, 2.2, v) * (1 - 0.65 * smoothstep(7, 18, v)) * (1 + 0.28 * Math.sin(this.turned)), big ? 0.55 : 0.66);
    // the body falls back onto its springs when a hard stop is over
    if (v > 1) this.hard += (slow - this.hard) * Math.min(1, s.dt * 5); if (v < 0.12) { if (this.hard > 5) d.shot('slam', { gain: 0.011 * (Math.min(11, this.hard) - 3), rate: big ? 0.38 : 0.5, dark: 340, out: 'steps', late: 0.1 }); this.hard = 0; }
    // --- air: a short one when the pedal comes up, as loud as it was pushed down; a long one when it is parked
    this.wait -= s.dt; this.heavy = big; if (!big) return; const dark = inside > 0.5 ? 2600 : 9000, loud = 0.5 + 0.5 * far; if (w.brake > this.held) this.held = w.brake;
    else if (w.brake < 0.4 * this.held) { if (this.held > 0.1 && this.wait <= 0) this.hiss(d.rnd() < 0.5 ? 0 : 1, loud * (0.18 + 0.32 * this.held), dark); this.held = w.brake; }
    this.still = v < 0.1 && w.brake < 0.05 && w.load < 0.1 ? this.still + s.dt : 0; if (!this.parked && this.still > 1.8) { this.parked = true; this.hiss(2, loud * 0.27, dark); } else if (this.parked && v > 0.25) { this.parked = false; if (this.wait <= 0) this.hiss(1, loud * 0.2, dark); }
  }
}
