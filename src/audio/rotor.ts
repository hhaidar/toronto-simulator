/**
 * A helicopter in the air. Its sound is calculated, not recorded: three blades that go by 19.5 times a second, the buzz of the small rotor at the tail, and the turbine.
 * Four seconds of it are made, in small portions, when one first comes near, and then go round. What is heard set out a while ago: from 1.5 km away more than four seconds.
 */
import { falloff, Knob, Place, type Desk } from './desk.ts';
import { smoothstep, type Scene } from './scene.ts';

/** Where its sound comes from now, metres; where its nose points; 0 in the open to 1 behind buildings. */
export interface Rotorcraft { x: number; y: number; z: number; nx: number; nz: number; shade: number }

/** Samples a second, and in the loop: all tones fit into it a whole number of times. */
const HZ = 24000, LONG = 4 * HZ;
/** Blades that go by in a second, of the large rotor and of the small one. */ const MAIN = 19.5, TAIL = 69.5;
/** Samples made in one step; how many before the start, so that the filters come round to where they began. */ const PORTION = 6000, LEAD = 4800;
/** Metres at which it is half as loud as right beside it; from where to where it fades into the hum of the city. */ const REF = 190, FADE = [1450, 1900] as const, LOUD = 1.3;

const hash = (i: number): number => { let h = Math.imul(i ^ 0x5bd1e995, 0x27d4eb2d); h = Math.imul(h ^ (h >>> 15), 0x85ebca6b); return ((h ^ (h >>> 13)) >>> 0) / 0x80000000 - 1; };
/** One push of air as a blade goes by, `s` seconds before or after: no sum, so it does not press on the ear. */
const push = (t: number, s: number): number => { const x = (t / s) ** 2; return x > 12 ? 0 : (1 - 2 * x) * Math.exp(-x); };

/** The loop, made bit by bit: call `more()` until it returns true. */
export class RotorLoop {
  readonly data = new Float32Array(LONG); private i = -LEAD; private a = 0; private b = 0; private c = 0; private readonly buzz = new Float32Array(1024);
  constructor() { for (let k = 0; k < 1024; k++) for (let h = 1; h <= 9; h++) this.buzz[k]! += (Math.sin((2 * Math.PI * h * k) / 1024 + h * h * 1.7) * h ** -0.75) / 2.2; }
  more(): boolean {
    for (const end = Math.min(LONG, this.i + PORTION); this.i < end; this.i++) {
      const i = this.i, j = (i + LONG) % LONG, t = j / HZ, turn = MAIN * t, k = Math.floor(turn), own = 1 + 0.07 * ((k % 3) - 1) + 0.05 * hash(k + 71), s = (turn - k - 0.5) / MAIN + 0.0004 * hash(k + 7);
      // air that hisses off the blades and out of the turbine: white noise, once around a low-pass and a high-pass
      const w = hash(j + 1000); this.a += (w - this.a) * 0.32; this.b += (this.a - this.b) * 0.075; this.c += (w - this.c) * 0.6; const rush = this.a - this.b, hiss = w - this.c; if (i < 0) continue;
      const q = TAIL * t, tail = this.buzz[Math.floor((q - Math.floor(q)) * 1024)]!, wake = Math.exp(-((s / 0.011) ** 2));
      this.data[j] = 0.42 * (own * (0.22 * push(s, 0.0048) + 0.62 * push(s - 0.001, 0.0021) + 0.4 * push(s - 0.0062, 0.0009)) + rush * (0.2 + 1.15 * wake) + tail * (0.17 + 0.05 * wake) + 0.045 * hiss + 0.02 * Math.sin(2 * Math.PI * 2960 * t) + 0.01 * Math.sin(2 * Math.PI * 5120 * t));
    }
    return this.i >= LONG;
  }
}

export class Rotor {
  private loop: RotorLoop | null = null; private buffer: AudioBuffer | null = null; private place: Place | null = null; private src: AudioBufferSourceNode | null = null; private speed!: Knob; private d = 0; private quiet = 0; private shade = 0;
  constructor(private readonly desk: Desk) {}

  update(s: Scene): void {
    const q = s.f.rotor, k = this.desk; if (!q) { this.d = 0; this.rest(); return; }
    const h = s.head.at(q.x, q.z, q.y), d = h.d, before = this.d; this.d = d; if (d > FADE[1]) { this.rest(); return; }
    if (!this.buffer) { this.loop ??= new RotorLoop(); if (!this.loop.more()) return; this.buffer = k.ctx.createBuffer(1, LONG, HZ); this.buffer.getChannelData(0).set(this.loop.data); this.loop = null; }
    this.place ??= new Place(k, 'events');
    if (!this.src) { const n = (this.src = k.ctx.createBufferSource()); n.buffer = this.buffer; n.loop = true; n.connect(this.place.input); this.speed = new Knob(n.playbackRate, 0.12, 1, 0.001); n.start(0, k.rnd() * 3.9); k.sources++; this.shade = q.shade; }
    // it comes: higher and louder, for the blades push the air ahead of them; it leaves: lower. A leap of the visitor is no movement
    const v = before ? (d - before) / Math.max(s.dt, 1e-3) : 0, ahead = ((h.x - q.x) * q.nx + (h.z - q.z) * q.nz) / Math.max(1, d); if (Math.abs(v) < 90) this.speed.to(1 - v / 343, k.now);
    // behind a building only what comes round its edges and back from the walls opposite is left, and hardly any treble
    this.shade += (q.shade - this.shade) * Math.min(1, s.dt * 1.6); const c = this.shade, open = 9000 / (1 + d / 300);
    this.place.to(LOUD * falloff(d, REF) * (1 - smoothstep(FADE[0], FADE[1], d)) * (0.8 + 0.2 * ahead) * (0.92 + 0.08 * h.front) * (1 - 0.68 * c) * (1 - 0.25 * s.snow), h.pan * 0.9, Math.max(170, open * (1 - 0.8 * c)), 0.12 + 0.75 * c, 0.12); this.quiet = 0;
  }
  private rest(): void { if (!this.src) return; this.place!.to(0, 0, 400, 0, 0.12); if ((this.quiet += this.desk.dt) > 1.2) { this.src.stop(); this.src.disconnect(); this.src = null; this.desk.sources--; this.quiet = 0; } }
}
