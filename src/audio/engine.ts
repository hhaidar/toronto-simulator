/**
 * An engine that is worked out while it runs, in the audio thread. A crankshaft turns; each cylinder burns a little differently every time, opens its exhaust valve and lets its pressure off into the
 * pipes. Those are of fixed length: they ring at the same notes whatever the revs, as real ones do, and only the pulses that go through them come faster. Out of the block come the
 * blows of the combustion, valves, belts and the intake; behind the turbocharger whistles. An electric motor is the notes of its gear and its windings instead.
 *
 * `processor` runs in another world: it is handed over as text, so it must not use anything from outside its own braces. (tools/audio/check.ts takes the text of the finished program and tries.)
 */
import { VOICES, type Voicing } from '../drive/voices.ts';
import { VT } from '../sim/types.ts';
import { Knob, type Desk } from './desk.ts';
import type { AtWheel } from './drive.ts';

declare const sampleRate: number;
declare class AudioWorkletProcessor { constructor(o?: unknown); readonly port: MessagePort }
declare function registerProcessor(name: string, c: new (o: { processorOptions: Birth }) => AudioWorkletProcessor): void;

/** What it is told once, when it is made. */
export interface Birth { voice: Voicing; seed: number; /** Seconds a gear change takes. */ swap: number; /** Somebody has just got in: turn the starter first. */ cold: boolean }
/** What it is told all the time. `load`: −1 (a motor that brakes) … 1; `shift`: a gear is being changed, up 1 or down −1; `held`: the limiter; `seat`: 0 behind the vehicle, 1 in it; `speed`: m/s. */
export const DIALS = ['rpm', 'load', 'run', 'shift', 'held', 'seat', 'speed', 'gain', 'miss'] as const;
export type Dial = (typeof DIALS)[number];
const NAME = 'motor';

/* c8 ignore start */
function processor(): void {
  const TURN = 2 * Math.PI, SIN = new Float32Array(2050), LIFT = new Float32Array(258); for (let i = 0; i < 2050; i++) SIN[i] = Math.sin((TURN * i) / 2048); for (let i = 0; i < 258; i++) LIFT[i] = Math.sin((Math.PI * Math.min(256, i)) / 256) ** 1.6;
  /** Sine of a phase in turns, 0..1. */ const sine = (p: number): number => { const x = p * 2048, k = x | 0; return SIN[k]! + (SIN[k + 1]! - SIN[k]!) * (x - k); };
  const smooth = (a: number, b: number, v: number): number => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); }, near = (dt: number, tau: number): number => 1 - Math.exp(-dt / tau);
  /** Length of the memories, samples, and its mask. */ const LONG = 2048, M = LONG - 1;
  /** In shares of a cycle after a cylinder has fired: its exhaust valve opens and closes, its intake valve. */ const OUT = 0.19, SHUT = 0.515, OPEN = 0.325, DRAW = 0.485, FULL = 0.79;
  /** Share of the pressure that leaves through a wide open valve in a second. */ const LET = 1250;
  /** Speed of sound in the runners, the pipe, the muffler and the tail, m/s: the gas cools down on its way. */ const HOT = 610, WARM = 520, MILD = 450, COOL = 400;
  /** What the engine is doing. */ const CRANK = 0, CATCH = 1, RUN = 2, STOP = 3, DEAD = 4;

  class Motor extends AudioWorkletProcessor {
    static get parameterDescriptors(): object[] { return ['rpm', 'load', 'run', 'shift', 'held', 'seat', 'speed', 'gain', 'miss'].map((name) => ({ name, defaultValue: name === 'run' ? 1 : 0, automationRate: 'k-rate' })); }
    private readonly b: Birth; private s: number; private mode: number; private t = 0;
    // --- crankshaft
    private ph = 0; private inc = 0; private rev = 0; private wander = 0; private ripple = 0; private charge = 0; private feet = 0; private spool = 0; private air = 0; private rich = 0; private puff = 0; private was = 0; private hold = 0; private held = 0; private blip = 0; private bang = 0; private pop = 0; private beat = 0; private dip = 0; private wind = 0;
    // --- cylinders
    private readonly n: number; private readonly at: Float64Array; private readonly side: Uint8Array; private readonly lag: Int32Array; private readonly own: Float64Array; private readonly last: Float64Array; private readonly press: Float64Array; private kick = 0; private tap = 0;
    // --- pipes: what arrives at the end of the runners, the runners, the pipe, two chambers of the muffler, the tail, and what the road and the cabin throw back
    private readonly line = [new Float32Array(LONG), new Float32Array(LONG)]; private readonly head = [new Float32Array(LONG), new Float32Array(LONG)]; private readonly mid = [new Float32Array(LONG), new Float32Array(LONG)]; private readonly box = [new Float32Array(LONG), new Float32Array(LONG)]; private readonly tub = [new Float32Array(LONG), new Float32Array(LONG)]; private readonly end = [new Float32Array(LONG), new Float32Array(LONG)]; private readonly back = new Float32Array(LONG); private readonly room = new Float32Array(LONG);
    /** Memories of the filters of each side, eight apiece. */ private readonly z = new Float64Array(16); private w = 0;
    // --- block, intake and the rest: resonators with fixed notes
    private readonly ring: Float64Array; private readonly c = new Float64Array(16); private gain = 0; private seat = 0; private first = true; private readonly spin = new Float64Array(24);

    constructor(o: { processorOptions: Birth }) {
      super(); const b = (this.b = o.processorOptions), v = b.voice; this.s = (b.seed * 7919 + 17) | 0; this.mode = b.cold ? CRANK : RUN; const n = (this.n = v.kind === 'electric' ? 0 : v.fires.length);
      this.at = new Float64Array(n); this.side = new Uint8Array(n); this.lag = new Int32Array(n); this.own = new Float64Array(n); this.last = new Float64Array(n); this.press = new Float64Array(n); const tones: [hz: number, die: number, level: number][] = [];
      if (v.kind !== 'electric') {
        v.fires.forEach(([a, side], k) => { this.at[k] = (((a + (this.next() * v.uneven * 5)) / 720) % 1 + 1) % 1; this.side[k] = side; this.own[k] = 1 + 0.55 * v.uneven * this.next(); const long = v.runner[0] + (v.runner[1] - v.runner[0]) * (((k * 5) % n) / Math.max(1, n - 1)); this.lag[k] = Math.round((long / HOT) * sampleRate); });
        // a block of iron and its sheet metal, seconds each note takes to die; large ones are lower
        const big = v.kind === 'diesel' ? (v.heavy > 2 ? 0.72 : 0.86) : 1; tones.push([410 * big, 0.006, 0.5], [730 * big, 0.0048, 0.75], [1240 * big, 0.0036, 1], [1930 * big, 0.0028, 0.95], [2870 * big, 0.002, 0.8], [4350 * big, 0.0013, 0.55]);
        tones.push([v.intake[0], 0.0058, 0.8], [v.intake[1], 0.0038, 0.8]);
      }
      // a two-pole resonator each: how much of the last and the one before stays, how much comes in, and its two memories
      this.ring = new Float64Array(tones.length * 5); tones.forEach(([hz, die, level], k) => { const r = Math.exp(-1 / (die * sampleRate)), a = (TURN * hz) / sampleRate; this.ring.set([2 * r * Math.cos(a), -r * r, level * (1 - r) * 2 * Math.sin(a) ** 0.5, 0, 0], k * 5); });
    }
    /** −1 … 1. */ private next(): number { this.s = (Math.imul(this.s, 1664525) + 1013904223) | 0; return this.s * 4.656612873e-10; }

    process(_in: Float32Array[][], outs: Float32Array[][], p: Record<string, Float32Array>): boolean {
      const [L, R = L] = outs[0] as [Float32Array, Float32Array], n = L.length; if (this.mode === DEAD) { L.fill(0); R.fill(0); return false; }
      if (this.first) { this.first = false; this.gain = p.gain![0]!; this.seat = p.seat![0]!; this.rev = this.mode === RUN ? p.rpm![0]! : 0; this.feet = Math.max(0, p.load![0]!); this.ease = 1; this.loud = 0.004; }
      if (this.b.voice.kind === 'electric') this.wound(L, R, n, p); else this.fired(L, R, n, p);
      if (!(Math.abs(L[n - 1]!) < 8)) { this.mode = DEAD; L.fill(0); R.fill(0); } // (never let a broken number out)
      return true;
    }

    /** What the crankshaft does until the end of this block. Starting, catching, running, changing gears, the limiter, running down. */
    private crank(dt: number, p: Record<string, Float32Array>): void {
      const v = this.b.voice; if (v.kind === 'electric') return; const want = p.rpm![0]!, gas = Math.max(0, p.load![0]!), shift = p.shift![0]!, idle = v.idle; this.t += dt; if (p.run![0]! < 0.5 && this.mode < STOP) { this.mode = STOP; this.t = 0; }
      const target = gas; this.feet += (target - this.feet) * near(dt, target > this.feet ? 0.035 : 0.022); let rev = this.rev, load = this.feet, fuel = 1; this.ripple = 0.012 + 0.03 * Math.min(1, (idle / Math.max(100, rev)) ** 2) * v.heavy ** 0.3;
      if (this.mode === CRANK) { rev += (235 / v.heavy ** 0.35 - rev) * near(dt, 0.07); fuel = 0; this.ripple = 0.38; if (this.t > v.start || (gas > 0.1 && this.t > 0.3)) { this.mode = CATCH; this.t = 0; } }
      else if (this.mode === CATCH) { const top = Math.max(want, Math.min(v.red * 0.7, idle * (v.kind === 'diesel' ? 1.35 : 1.75))), up = this.t < 0.2; rev += ((up ? top : want) - rev) * near(dt, up || want > rev ? 0.06 * v.heavy ** 0.4 : 0.26); load = up ? 0.55 : Math.max(load, 0.1); if (this.t > 1.5) this.mode = RUN; }
      else if (this.mode === STOP) { fuel = 0; load = 0; rev -= dt * (rev * 2.2 + 700 / v.heavy ** 0.5); this.ripple = Math.min(0.55, (0.16 * idle) / Math.max(60, rev)); if (rev < 25) { rev = 0; if (this.t > 0.5 && this.gain < 1e-4) this.mode = DEAD; else { this.gain *= 0.93; if (this.gain < 2e-4) this.mode = DEAD; } } }
      else {
        // the revs wait while the clutches change over, rise a little because nothing holds them, then drop into the next gear; downwards the throttle opens for a moment to help them up
        if (shift && !this.hold && !this.held) { this.held = shift; this.hold = this.b.swap * (shift > 0 ? 0.5 : 0.15); this.was = rev; } else if (!shift && this.hold <= 0) { if (this.held > 0 && v.crackle) this.bang = 0.5 + 0.5 * this.feet; this.held = 0; this.hold = 0; }
        if (this.hold > 0) { this.hold -= dt; if (this.held > 0) rev += (this.was * (1 + 0.035 * load) - rev) * near(dt, 0.03); if (this.hold <= 0) { this.hold = -1; if (this.held < 0) this.blip = 1; } }
        else rev += (want - rev) * near(dt, this.held ? 0.045 : 0.018); if (this.hold < 0 && !shift) this.hold = 0;
        if (this.held > 0) load *= v.crackle ? 0.05 : 0.4; this.blip *= Math.exp(-dt / 0.09); load = Math.max(load, this.blip * 0.6);
        this.wander += -this.wander * near(dt, 0.35) + this.next() * 0.06 * Math.sqrt(dt) * (0.4 + 3 * v.uneven + 2.5 * p.miss![0]!); if (rev < idle * 1.5) rev += (rev * (1 + this.wander) - rev) * near(dt, 0.05);
        // the limiter takes the ignition away from single cylinders, at the red line from all of them, several times a second
        if (rev > v.red * 0.982 && load > 0.4) { this.beat += dt; if (this.beat % 0.075 < 0.034) fuel = 0; } else if (p.held![0]! > 0.5) { load *= 0.62; fuel = 0.6; } else this.beat = 0;
        this.dip *= Math.exp(-dt / 0.12);
      }
      // off the pedal nothing burns above idling speed; at a stand just enough to go on
      const low = 1 - smooth(idle * 1.25, idle * 1.9, rev), burn = Math.max(low * (v.kind === 'diesel' ? 0.2 : 0.15), load > 0.02 ? 0.1 + 0.9 * load : 0) * fuel; this.charge = fuel < 1 && fuel > 0 ? -burn : burn; if (fuel === 0 || (load <= 0.02 && low < 0.5)) this.charge = burn * (fuel ? 1 : 0);
      if (v.boost) { const flow = Math.min(1, rev / v.red) * (0.18 + 0.82 * load), slow = v.kind === 'diesel' ? 0.75 : 0.32; this.spool += (Math.min(1, 1.25 * flow ** 0.55) - this.spool) * near(dt, flow ** 0.55 * 1.25 > this.spool ? slow : 0.9); const full = smooth(0.4, 0.9, this.spool) * (load > 0.15 ? 1 : 0); if (this.air > 0.35 && load < 0.12 && v.dump) this.puff = Math.max(this.puff, this.air); this.air += (full * Math.min(1, load * 1.3) - this.air) * near(dt, load < 0.15 ? 0.03 : 0.2); }
      this.puff *= Math.exp(-dt / 0.11); if (load < 0.06 && rev > v.red * 0.36) this.rich *= Math.exp(-dt / 0.8); else this.rich += (Math.min(1, load * 1.4) - this.rich) * near(dt, 0.25); this.rev = rev; this.wind = load;
    }

    /** A cylinder fires: how much pressure it has when its valve opens, and the blow that goes through the block. */
    private fire(k: number, miss: number, clack: number, shakes: number): void {
      const v = this.b.voice; if (v.kind === 'electric') return; let c = Math.abs(this.charge); const soft = this.charge < 0, r = this.next(), r2 = this.next(), bad = k === 2 ? miss * 0.92 : miss * 0.14;
      if ((soft && r2 > 0.2) || (miss && Math.abs(r2) < bad)) { c = 0; this.dip = Math.min(0.06, this.dip + 0.025); if (Math.abs(this.next()) < 0.3) this.pop = 0.5 + 0.9 * Math.abs(r); }
      if (v.crackle && c < 0.05 && this.rich > 0.12 && this.mode === RUN && this.rev > v.red * 0.3 && Math.abs(r2) < 0.5 * v.crackle * this.rich) this.pop = Math.max(this.pop, (0.3 + 1.9 * Math.abs(r) ** 3) * (0.5 + 0.5 * this.rich));
      if (this.bang > 0 && c > 0.05) { this.pop = Math.max(this.pop, this.bang * 1.1); c *= 1.25; this.bang = 0; }
      this.press[k] = (0.045 + c * (1 + 0.55 * v.boost * this.air)) * (1 + shakes * r) * this.own[k]!; this.kick += clack * (v.kind === 'diesel' ? c ** 0.72 : c) * (1 + 0.45 * r2);
    }

    private fired(L: Float32Array, R: Float32Array, n: number, p: Record<string, Float32Array>): void {
      const v = this.b.voice; if (v.kind === 'electric') return; const dt = n / sampleRate, rate = sampleRate; this.crank(dt, p); const load = this.wind, rev = this.rev * (1 - this.dip), revs = Math.min(1.1, rev / v.red), N = this.n, two = v.joint < 1 || v.apart > 0, miss = p.miss![0]!, crank = this.mode === CRANK;
      const { at, side, lag, own, last, press, ring } = this, [l0, l1] = this.line as [Float32Array, Float32Array], z = this.z, c = this.c, spin = this.spin, inc1 = rev / 120 / rate, dinc = (inc1 - this.inc) / n, ripple = this.ripple, beats = N; let ph = this.ph, inc = this.inc, w = this.w, seed = this.s;
      // --- loudness and colour of everything, once a block
      const drops = LET / rate, push = 0.1 * revs * (0.25 + 0.75 * Math.abs(this.charge)), shakes = v.uneven * (0.35 + 0.8 * (1 - load) * (1 - revs)) + 0.25 * miss, flaps = smooth(0.25, 0.95, 0.55 * load + 0.6 * revs), past = v.past[0] + (v.past[1] - v.past[0]) * flaps, steep = 0.35 * load, body = 1 - Math.exp((-TURN * 330) / rate), edge = v.edge * (0.7 + 3.4 * load + 1.2 * revs), hash = v.kind === 'diesel' ? 0.42 : 0.05;
      const D1 = Math.round(((v.runner[0] + v.runner[1]) / HOT) * rate), D2 = Math.min(M - 1, Math.round(((2 * v.pipe) / WARM) * rate)), D3 = Math.round(((2 * 0.33) / MILD) * rate), D4 = Math.round(((2 * 0.55) / MILD) * rate), D5 = Math.max(4, Math.round(((2 * v.tail) / COOL) * rate)), DA = Math.min(M - 1, Math.round((v.apart / WARM) * rate));
      const cut = 1 - Math.exp((-TURN * v.muffle * (0.8 + 0.5 * flaps)) / rate), lossy = 1 - Math.exp((-TURN * 2600) / rate), dull = 1 - Math.exp((-TURN * 900) / rate), bell = 1 - Math.exp((-TURN * 1100) / rate), rough = 0.35 + 0.3 * load + 0.4 * revs, j = v.joint, even = 1 / (1 + j);
      const clack = v.clack * (v.kind === 'diesel' ? 3.6 * (1 - 0.25 * load) * (1 - 0.3 * revs) : 2.2 * (0.4 + 0.6 * load) * (0.5 + revs)), tick = v.tick * (0.045 + 0.3 * revs), whirr = v.whirr * (0.0025 + 0.05 * revs ** 1.6), suck = v.intake[2] * (0.05 + 0.95 * load) * (0.12 + 0.88 * revs ** 0.8), hush = 1 - Math.exp((-TURN * (v.kind === 'diesel' ? 2600 : 3400)) / rate);
      const seat1 = p.seat![0]!, ds = (seat1 - this.seat) / n, goal = this.mode === STOP && rev === 0 ? this.gain : p.gain![0]!, dg = (goal - this.gain) / n; let seat = this.seat, gain = this.gain, kick = this.kick, tap = this.tap, pop = this.pop; this.pop = 0; let bang = this.end0; bang = Math.max(bang, pop * 3.2); pop = 0;
      const wall = 1 - Math.exp((-TURN * v.cabin[2] * (1.25 + 0.6 * load)) / rate), breath = 1 - Math.exp((-TURN * 45) / rate), jerk = 1 - Math.exp((-TURN * 420) / rate), thick = 1 - Math.exp((-TURN * 150) / rate), wall2 = 1 - Math.exp((-TURN * 4.5 * v.cabin[2]) / rate), floor = 1 - Math.exp((-TURN * 1000) / rate), boomA = (TURN * v.cabin[3]) / rate, boomR = Math.exp(-1 / (0.03 * rate)), bk1 = 2 * boomR * Math.cos(boomA), bk2 = -boomR * boomR, bk0 = (1 - boomR) * 1.5, away = 1 - Math.exp((-TURN * 1700) / rate);
      const whistle = v.whistle[0] * smooth(0.25, 1, this.spool) * (0.25 + 0.75 * load), wind = (v.whistle[1] * this.spool) / rate, gush = v.boost ? v.whistle[0] * 0.25 * this.air : 0, dump = v.dump * this.puff, dumpK = Math.min(0.9, (TURN * (900 + 2600 * this.puff)) / rate), mesh = v.gears * smooth(0.5, 6, p.speed![0]!) * (0.0016 + 0.006 * load), front = Math.min(280, ((v.pipe + 1) / WARM) * rate * 0.42 * (0.35 + 0.65 * load)), teeth = (p.speed![0]! * 19) / rate, back = Math.round(0.0031 * rate), side2 = Math.round(0.0047 * rate), starter = crank ? 0.07 : 0;
      const [tailOut, blockOut] = v.out, [tailIn, blockIn] = v.cabin; let popping = bang, power = 0, ease = this.ease; const eased = Math.min(60, 0.2 * (this.loud / 0.04 + 1e-7) ** -0.32 / 0.2), de = (eased - ease) / n, sub = 1 - Math.exp((-TURN * 24) / rate);
      for (let i = 0; i < n; i++) {
        inc += dinc; seat += ds; gain += dg; const step = inc * (1 + ripple * sine((ph * beats * 0.5) % 1)); ph += step; if (ph >= 1) ph -= 1;
        seed = (Math.imul(seed, 1664525) + 1013904223) | 0; const hiss = seed * 4.656612873e-10; let draw = 0; const wi = w & M;
        // --- cylinders
        for (let k = 0; k < N; k++) {
          let a = ph - at[k]!; if (a < 0) a += 1; const b = last[k]!; last[k] = a;
          if (a < b - 0.5) { this.s = seed; this.kick = kick; this.fire(k, miss, clack, shakes); kick = this.kick; seed = this.s; if (this.pop) { popping = Math.max(popping, this.pop * 3.2); this.pop = 0; } }
          else if (a > OUT) {
            if (a < SHUT) { const x = ((a - OUT) / OPEN) * 256, q = x | 0, lift = LIFT[q]! + (LIFT[q + 1]! - LIFT[q]!) * (x - q), P = press[k]!, f = lift * P; press[k] = P - f * drops; const to = side[k] ? l1 : l0, d = (wi + lag[k]!) & M; to[d] = to[d]! + (f + push * lift) * own[k]!; }
            else if (b <= SHUT) tap += tick * (0.7 + 0.3 * hiss);
            if (a > DRAW && a < FULL) { const x = (a - DRAW) / (FULL - DRAW); draw += LIFT[(x * (2 - x) * 256) | 0]!; } // (the valve opens onto a cylinder that already pulls: the air starts with a jerk)
          }
        }
        // --- exhaust, side by side
        let e0 = 0, e1 = 0, y1 = 0; const sides = two ? 2 : 1;
        for (let q = sides - 1; q >= 0; q--) {
          const line = q ? l1 : l0, head = this.head[q]!, mid = this.mid[q]!, o = q * 8; const late = Math.max(0, front * (1 - 1.7 * z[o + 6]!)), li = late | 0, lf = late - li; let x = line[(wi - li) & M]!; x += (line[(wi - li - 1) & M]! - x) * lf; z[o + 6] = x; line[(wi - 300) & M] = 0; z[o + 7] = z[o + 7]! + (x - z[o + 7]!) * body; x += edge * (x - z[o + 7]!) + x * hiss * rough;
          z[o] = z[o]! + (head[(wi - D1) & M]! - z[o]!) * lossy; const h = x - 0.5 * z[o]!; head[wi] = h;
          z[o + 1] = z[o + 1]! + (mid[(wi - D2) & M]! - z[o + 1]!) * dull; let y = h - 0.4 * z[o + 1]! + (q || !popping ? 0 : popping * (0.55 + 0.45 * hiss)); mid[wi] = y; y = (y * (1 + steep * y)) / (1 + 0.45 * Math.abs(y)); if (q) y1 = y; else { const late = two ? (DA ? this.mid[1]![(wi - DA) & M]! : y1) : 0; e0 = two ? (y + j * late) * even : y; e1 = two ? (late + j * y) * even : 0; }
        }
        for (let q = 0; q < sides; q++) {
          const o = q * 8, box = this.box[q]!, tub = this.tub[q]!, end = this.end[q]!, x = q ? e1 : e0; z[o + 2] = z[o + 2]! + (x - z[o + 2]!) * cut; const m = z[o + 2]!;
          const a = m + 0.46 * box[(wi - D3) & M]!, b = m - 0.42 * tub[(wi - D4) & M]!; box[wi] = a; tub[wi] = b; let y = 0.55 * (a + b) * (1 - past) + x * past;
          z[o + 4] = z[o + 4]! + (end[(wi - D5) & M]! - z[o + 4]!) * lossy; y += 0.38 * z[o + 4]!; end[wi] = y; z[o + 5] = z[o + 5]! + (y - z[o + 5]!) * bell; y -= z[o + 5]!; if (q) e1 = y; else e0 = y;
        }
        if (popping) { popping *= 0.972; if (popping < 1e-3) popping = 0; } if (!two) e1 = e0;
        // --- block and intake
        kick *= 0.9; tap *= 0.62; const blow = kick * 0.1 + whirr * hiss, air = draw - c[12]!; c[12] = c[12]! + air * breath; c[13] = c[13]! + (air - c[13]!) * jerk; const pull = suck * (0.08 * air + 0.8 * (air - c[13]!)) * (1 + 0.5 * hiss); let block = 0; // (only what pulsates is heard, not the steady stream)
        for (let k = 0; k < 40; k += 5) { const y = ring[k]! * ring[k + 3]! + ring[k + 1]! * ring[k + 4]! + ring[k + 2]! * (k < 30 ? blow + (k > 10 ? tap * 0.5 : 0) : pull); ring[k + 4] = ring[k + 3]!; ring[k + 3] = y; block += k < 30 ? y * 6 : y * 1.6; }
        c[0] = c[0]! + (tap * 0.22 + (whirr * 0.5 + kick * hash) * hiss - c[0]!) * hush; block += c[0]!;
        // --- turbocharger, gears, starter
        if (whistle > 1e-4) { spin[0] = (spin[0]! + wind * (1 + 0.004 * hiss)) % 1; spin[1] = (spin[1]! + wind * 0.5) % 1; block += whistle * 0.05 * (sine(spin[0]!) + 0.4 * sine(spin[1]!)); }
        if (dump > 1e-3 || gush > 1e-3) { c[1] = c[1]! + c[2]! * dumpK; const hp = hiss - c[1]! - 0.8 * c[2]!; c[2] = c[2]! + hp * dumpK; block += c[2]! * (dump * 0.7 + gush * 0.12); }
        if (mesh > 1e-5) { spin[2] = (spin[2]! + teeth) % 1; block += mesh * (sine(spin[2]!) + 0.5 * sine((spin[2]! * 2) % 1)); }
        if (starter) { spin[3] = (spin[3]! + step * 262) % 1; block += starter * (sine(spin[3]!) + 0.6 * sine((spin[3]! * 2) % 1) + 0.35 * sine((spin[3]! * 3) % 1) + 0.5 * hiss) * (0.7 + 1.1 * ripple * sine((ph * beats * 0.5) % 1)); }
        // --- behind the vehicle: the exhaust, and once more off the road; the block is on its far side
        const both = 0.5 * (e0 + e1), back0 = this.back; back0[wi] = both; c[3] = c[3]! + (block - c[3]!) * away; const far = c[3]! * blockOut * 0.5, l = (0.75 * e0 + 0.35 * e1 + 0.34 * back0[(wi - back) & M]!) * tailOut + far, r = (0.35 * e0 + 0.75 * e1 + 0.3 * back0[(wi - side2) & M]!) * tailOut + far;
        // --- in the cabin: the exhaust through the floor, the block through the bulkhead, and the note of the cabin itself
        c[4] = c[4]! + (both * tailIn - c[4]!) * floor; c[5] = c[5]! + (block * blockIn - c[5]!) * wall; c[6] = c[6]! + (c[5]! - c[6]!) * wall2; const boom = bk1 * c[7]! + bk2 * c[8]! + bk0 * c[4]!; c[8] = c[7]!; c[7] = boom; const sum = c[4]! * 0.9 + boom * 0.5 + c[6]! * 1.1 + block * blockIn * 0.17 + both * tailIn * 0.5, room = this.room; c[11] = c[11]! + (sum - c[11]!) * thick; const inside = 1.5 * (sum - 0.85 * c[11]!); room[wi] = inside; const il = inside + 0.28 * room[(wi - 47) & M]!, ir = inside + 0.28 * room[(wi - 83) & M]!;
        const a = l + (il - l) * seat, b = r + (ir - r) * seat; c[9] = c[9]! + (a - c[9]!) * sub; c[10] = c[10]! + (b - c[10]!) * sub; const u = a - c[9]!, o = b - c[10]!; power += u * u + o * o; ease += de; let x = u * ease, y = o * ease; x /= 1 + Math.abs(x) * 0.35; y /= 1 + Math.abs(y) * 0.35; L[i] = gain * x; R[i] = gain * y; w++;
      }
      power /= 2 * n; this.loud += (power - this.loud) * near(dt, power > this.loud ? 0.09 : 0.28); this.ease = eased;
      this.ph = ph; this.inc = inc1; this.w = w & M; this.s = seed; this.seat = seat1; this.gain = goal; this.kick = kick < 1e-9 ? 0 : kick; this.tap = tap < 1e-9 ? 0 : tap; this.end0 = popping;
    }
    private end0 = 0; private loud = 0; private ease = 1;

    private wound(L: Float32Array, R: Float32Array, n: number, p: Record<string, Float32Array>): void {
      const v = this.b.voice; if (v.kind !== 'electric') return; const dt = n / sampleRate, rate = sampleRate, live = p.run![0]! > 0.5, spin = this.spin, c = this.c; this.t += dt; if (!live && this.gain < 1e-4) { this.mode = DEAD; }
      const load = p.load![0]!, was = this.feet; this.feet += (load - this.feet) * near(dt, 0.03); this.rev += (p.rpm![0]! - this.rev) * near(dt, 0.02); const turns = this.rev / 60, pull = Math.max(0, was), brake = Math.max(0, -was), kmh = p.speed![0]! * 3.6, moves = smooth(0.4, 6, kmh), torque = moves * (0.05 + 0.85 * pull ** 1.35 + 0.8 * brake);
      const seat1 = p.seat![0]!, ds = (seat1 - this.seat) / n, goal = live ? p.gain![0]! : this.gain * 0.9, dg = (goal - this.gain) / n; let seat = this.seat, gain = this.gain, seed = this.s;
      // notes that would be above what can be heard fade away before they could come back as something else
      const O = v.orders.length, step: number[] = [], amp: number[] = [], twice: number[] = []; for (const [order, level] of v.orders) { const f = turns * order; step.push(f / rate); twice.push(0.18 * (1 - smooth(0.17, 0.23, f / rate))); amp.push(level * torque * smooth(40, 260, f) * (1 - smooth(9000, 13000, f)) * (1 - 0.5 * smooth(3000, 9000, f)) * 0.06); }
      const carrier = v.hiss * 0.16 * smooth(0.02, 0.3, pull + brake) * (1 - 0.7 * smooth(30, 90, kmh)), wide = (turns * 12) / rate, base = v.carrier / rate, warn = live ? (1 - smooth(27, 31, kmh)) * (0.55 + 0.45 * smooth(0, 12, kmh)) * smooth(0.6, 1.6, this.t) : 0, higher = 1 + 0.011 * kmh, H = v.hum.length, click = 1 - Math.exp((-TURN * 900) / rate), dim = 1 - Math.exp((-TURN * 2200) / rate);
      // two contactors close when it is switched on, and open again when one gets out
      const now = this.t, clunk = (this.mode === RUN && this.b.cold && ((now >= 0.18 && now - dt < 0.18) || (now >= 0.42 && now - dt < 0.42))) || (!live && !this.held) ? 1 : 0; if (!live) this.held = 1; if (this.mode === CRANK) this.mode = RUN; if (clunk) this.kick = 0.22; let kick = this.kick; const slow = Math.exp(-1 / (0.0035 * rate));
      for (let i = 0; i < n; i++) {
        seat += ds; gain += dg; seed = (Math.imul(seed, 1664525) + 1013904223) | 0; const hiss = seed * 4.656612873e-10; let gear = 0; for (let k = 0; k < O; k++) { const q = (spin[k] = (spin[k]! + step[k]! * (1 + 0.0012 * hiss)) % 1); gear += amp[k]! * (sine(q) + twice[k]! * sine((q * 2) % 1)); }
        spin[8] = (spin[8]! + wide) % 1; spin[9] = (spin[9]! + base) % 1; const whine = carrier * (0.35 * sine(spin[9]!) + sine((spin[9]! + 0.35 * sine(spin[8]!) + 1) % 1)); let hum = 0; if (warn > 1e-3) { for (let k = 0; k < H; k++) { const q = (spin[10 + k] = (spin[10 + k]! + (v.hum[k]! * higher) / rate) % 1); hum += sine(q) / (1 + 0.45 * k); } spin[16] = (spin[16]! + 0.9 / rate) % 1; hum *= 0.018 * warn * (0.8 + 0.2 * sine(spin[16]!)); c[0] = c[0]! + (hiss - c[0]!) * dim; hum += 0.012 * warn * (c[0]! - (c[1] = c[1]! + (c[0]! - c[1]!) * click)); }
        kick *= slow; spin[17] = (spin[17]! + 145 / rate) % 1; const thud = kick * sine(spin[17]!); const out = (gear + whine) * v.out + hum + thud * 0.4, ins = (gear + whine * 0.8) * v.cabin + hum * 0.09 + thud; const y = gain * (out + (ins - out) * seat); L[i] = y; R[i] = y;
      }
      this.s = seed; this.seat = seat1; this.gain = goal; this.kick = kick < 1e-9 ? 0 : kick;
    }
  }
  registerProcessor('motor', Motor as never);
}
/* c8 ignore stop */

/** The processor as the audio thread gets it. */
export const text = (): string => `(${processor.toString()})();`;

const known = new WeakMap<BaseAudioContext, Promise<boolean>>();
/** Brings the processor into a context, once. False where the browser cannot do it. */
export function hire(c: BaseAudioContext): Promise<boolean> {
  let p = known.get(c); if (!p) known.set(c, (p = (async () => {
    if (!c.audioWorklet || typeof AudioWorkletNode === 'undefined') return false; const url = URL.createObjectURL(new Blob([text()], { type: 'text/javascript' }));
    try { await c.audioWorklet.addModule(url); return true; } catch (err) { console.warn('engines play from loops:', err); return false; } finally { URL.revokeObjectURL(url); }
  })())); return p;
}
/** One engine that runs. */
export const motor = (c: BaseAudioContext, b: Birth, dials: Partial<Record<Dial, number>> = {}): AudioWorkletNode => new AudioWorkletNode(c, NAME, { numberOfInputs: 0, numberOfOutputs: 1, outputChannelCount: [2], processorOptions: b, parameterData: dials as Record<string, number> });

/** The engine of the visitor's vehicle: starts when somebody gets in, follows revs and pedal, runs down when they get out. */
export class Engine {
  /** Whether it can be worked out here: unknown until the browser has answered. */ able: boolean | null = null; private node: AudioWorkletNode | null = null; private knobs: Record<Dial, Knob> | null = null; private type = -1; private readonly gone: { node: AudioWorkletNode; at: number }[] = []; private asked = false; private cold = -9; private waits = -1; private gear = 0; private way = 0;
  constructor(private readonly desk: Desk, private readonly out: AudioNode) { void known.get(desk.ctx)?.then((ok) => (this.able = ok)); if (offline(desk.ctx) && known.has(desk.ctx)) this.able = true; }
  /** A door has been shut (or opened): whoever does that has not started the engine yet. */
  door(shut: boolean): void { this.cold = this.desk.now; if (shut && this.waits > 0) this.waits = Math.min(this.waits, 0.25); }
  /** Off, and gone once it has run down. */
  stop(): void { const n = this.node; this.waits = -1; this.type = -1; if (!n) return; this.knobs!.run.to(0, this.desk.now); this.gone.push({ node: n, at: this.desk.now + 2.5 }); this.node = this.knobs = null; }
  update(w: AtWheel, inside: number): void {
    const d = this.desk, c = d.ctx, v = VOICES[w.type]; this.tidy(); if (!this.asked) { this.asked = true; if (this.able === null) void hire(c).then((ok) => (this.able = ok)); } if (!v || !this.able || !Number.isFinite(w.rpm + w.load + w.kmh)) return;
    if (w.type !== this.type) { this.stop(); this.type = w.type; this.waits = d.now - this.cold < 1.5 ? 1.1 : 0; if (offline(c) && this.waits) this.waits = 0.01; } // (somebody who only got a new view of a car that runs hears it run)
    const gas = w.shifting ? w.gas : w.load, kmh = w.kmh, burns = v.kind !== 'electric', load = burns ? gas : w.gas > 0.03 ? gas : kmh > 1.5 ? -(0.28 + 0.72 * Math.min(1, 1.6 * w.brake)) : 0, scale = burns && Math.abs(v.red / w.red - 1) > 0.08 ? v.red / w.red : 1, rpm = burns ? Math.max(v.idle * 0.97, w.rpm * scale) : w.rpm;
    const gear = w.gear === 'R' ? -1 : +w.gear || 0; if (w.shifting) { if (!this.way) this.way = gear >= this.gear ? 1 : -1; } else this.way = 0; this.gear = gear; const gain = w.level * (LOUD[w.type] ?? 1) * (1 + (BESIDE[w.type] ?? 0) * inside);
    const now: Record<Dial, number> = { rpm, load, run: 1, shift: this.way, held: w.limited ? 1 : 0, seat: inside, speed: kmh / 3.6, gain, miss: w.hurt.misfire };
    if (!this.node) {
      if (this.waits > 0 && (this.waits -= d.dt) > 0 && w.gas < 0.05) return; const cold = this.waits !== 0; this.waits = 0; const n = (this.node = motor(c, { voice: v, seed: 1 + Math.floor(d.rnd() * 9999), swap: burns ? (v.kind === 'diesel' ? 0.6 : v.crackle ? 0.09 : 0.3) : 0, cold }, now)); n.connect(this.out); n.onprocessorerror = () => { this.able = false; n.disconnect(); if (this.node === n) this.node = this.knobs = null; };
      const P = n.parameters as unknown as Map<string, AudioParam>; this.knobs = Object.fromEntries(DIALS.map((k) => [k, new Knob(P.get(k)!, TAU[k] ?? 0.02, now[k], k === 'rpm' ? 0.0008 : 0.004)])) as Record<Dial, Knob>;
    }
    for (const k of DIALS) this.knobs![k].to(now[k], d.now);
  }
  tidy(): void { const g = this.gone; while (g.length && g[0]!.at < this.desk.now) g.shift()!.node.disconnect(); }
}
/** Seconds in which each dial follows. */ const TAU: Partial<Record<Dial, number>> = { rpm: 0.022, load: 0.015, run: 0.001, shift: 0.001, held: 0.005, seat: 0.05, speed: 0.05, gain: 0.05, miss: 0.1 };
/** How loud each kind is behind it, and how much louder (or, below 0, softer) in the seat: set so that tools/drive/listen.ts shows what such vehicles really measure beside each other. */ const LOUD: Partial<Record<number, number>> = { [VT.Sedan]: 0.95, [VT.Hatch]: 1.21, [VT.Suv]: 0.92, [VT.Taxi]: 0.9, [VT.Pickup]: 2.16, [VT.Van]: 0.98, [VT.BoxTruck]: 1.06, [VT.Bus]: 1.05, [VT.Police]: 0.89, [VT.Ambulance]: 1.3, [VT.Electric]: 0.73, [VT.Crossover]: 0.75, [VT.Fastback]: 0.99, [VT.Supercar]: 1.27, [VT.SuperGt]: 2, [VT.FireEngine]: 1.11, [VT.Chauffeur]: 2.08, [VT.TallHatch]: 1.12 }, BESIDE: Partial<Record<number, number>> = { [VT.Sedan]: -0.02, [VT.Hatch]: -0.1, [VT.Suv]: -0.07, [VT.Taxi]: 0.06, [VT.Pickup]: -0.05, [VT.Van]: -0.02, [VT.BoxTruck]: -0.09, [VT.Bus]: -0.16, [VT.Police]: -0.1, [VT.Ambulance]: -0.15, [VT.Electric]: -0.25, [VT.Crossover]: -0.28, [VT.Fastback]: -0.44, [VT.Supercar]: -0.23, [VT.SuperGt]: -0.44, [VT.FireEngine]: -0.04, [VT.Chauffeur]: -0.14, [VT.TallHatch]: -0.18 };
const offline = (c: BaseAudioContext): boolean => typeof OfflineAudioContext !== 'undefined' && c instanceof OfflineAudioContext;
