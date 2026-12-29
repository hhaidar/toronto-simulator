/**
 * The vehicle the visitor drives, heard from its seat or from behind: engine (engine.ts), road, wind, horn, doors and knocks (tyres at their limit and brakes: tyres.ts). In a car the city stays
 * outside, and of the car itself other things arrive than behind it: the engine through the bulkhead, the road through the floor, and from 80 km/h the wind at the pillars.
 */
import type { Din } from './clatter.ts';
import { Ailing, Crash } from './crash.ts';
import { Knob, Loop, lowpass, type Desk, type Head } from './desk.ts';
import { Engine } from './engine.ts';
import { Hum, Hums } from './hums.ts';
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
/** m/s at which the ratchet of the freewheel is worked out. */ const ROLLING = 5;

export class Wheel {
  /** 1 = the doors are shut and the city is outside, see `Desk.shut`. */ private shut = 0; private load = 0; private readonly loops: Loop[]; private readonly hums: Hum[]; private readonly engine: Engine; private spare: Hums | null = null; private readonly out: AudioNode;
  private readonly tyre: Loop; private readonly wet: Loop; private readonly grit: Loop; private readonly wind: Loop; private readonly roof: Loop; private readonly tyres: Tyres; private readonly crash: Crash; private readonly ailing: Ailing;
  /** The way of the road through the floor: how much treble is left, and the note of the air inside the tyres, which every cabin hums along with. */ private readonly floor: Knob; private readonly hollow: Knob; private readonly draught: Knob;
  private readonly ratchet: Hum; private readonly low: Hum; private readonly high: Hum; private readonly beep: Hum; /** The motor in the hub of an electric bicycle. */ private readonly whir: Hum;
  constructor(private readonly desk: Desk) {
    const c = desk.ctx, out = (this.out = desk.bus.steps), floor = lowpass(c, 9000), hollow = c.createBiquadFilter(), air = lowpass(c, 6000); hollow.type = 'peaking'; hollow.frequency.value = 212; hollow.Q.value = 3.2; hollow.gain.value = 0; hollow.gain.automationRate = 'k-rate'; floor.connect(hollow).connect(out); air.connect(out); this.floor = new Knob(floor.frequency, 0.12, 9000, 0.02); this.hollow = new Knob(hollow.gain, 0.15, 0, 0.02); this.draught = new Knob(air.frequency, 0.2, 6000, 0.02);
    const L = (name: 'tyre' | 'tyreWet' | 'tyreDirt' | 'wind' | 'awning', to: AudioNode, tau = 0.12): Loop => new Loop(desk, name, to, { tau, below: true }); this.tyre = L('tyre', floor); this.wet = L('tyreWet', floor); this.grit = L('tyreDirt', floor); this.wind = L('wind', air, 0.35); this.roof = L('awning', out, 0.5); this.loops = [this.tyre, this.wet, this.grit, this.wind, this.roof]; this.engine = new Engine(desk, out); this.tyres = new Tyres(desk, out); this.crash = new Crash(desk); this.ailing = new Ailing(desk, out);
    this.ratchet = new Hum(desk, 'ratchet', out, 0.04); this.low = new Hum(desk, 'low', out, 0.012); this.high = new Hum(desk, 'high', out, 0.012); this.beep = new Hum(desk, 'beep', out, 0.01); this.whir = new Hum(desk, 'motor', out, 0.09); this.hums = [this.ratchet, this.low, this.high, this.beep, this.whir];
  }
  /** Every frame: what happens once. */
  knock(w: AtWheel, head: Head): void {
    const d = this.desk, heavy = w.voice === 'diesel' ? 0.78 : 1; for (const { kind, hard } of w.knocks) {
      if (kind === 'door') { this.engine.door(hard > 0.9); d.shot('slam', { gain: 0.2 + 0.5 * hard, rate: (hard < 0.6 ? 1.35 : 0.95) * heavy, dark: hard < 0.6 ? 3200 : 5200, out: 'steps', late: 0.3 }); } else if (kind === 'bell') d.shot('bell', { gain: 0.5, out: 'steps', late: 0.2, echo: 0.1 });
    } this.crash.hear(w.knocks, heavy, this.shut, head); w.knocks.length = 0;
  }
  /** Every control step. */
  update(s: Scene, w: AtWheel | null): void {
    const d = this.desk, to = w && w.seat && !w.bike ? 1 : 0; this.shut += (to - this.shut) * Math.min(1, s.dt * 5); if (this.shut < 0.004) this.shut = 0; d.shut = this.shut; if (!w) { for (const l of this.loops) l.set(0); for (const h of this.hums) h.set(0); this.engine.stop(); this.engine.tidy(); this.spare?.hush(); this.tyres.hush(); this.ailing.hush(); this.load = 0; return; }
    const v = w.kmh / 3.6, k = v / 13.9, inside = this.shut, dry = (1 - 0.35 * s.wet) * (1 - 0.6 * s.snow); this.load += (w.load - this.load) * Math.min(1, s.dt * 9); this.tyres.update(s, w, inside); this.ailing.update(s, w, inside); this.crash.prepare();
    if (w.voice === 'none' && !w.bike) this.engine.stop(); else if (!w.bike) this.engine.update(w, inside); if (this.engine.able === false && !w.bike) (this.spare ??= new Hums(d, this.out)).update(s, w, this.load, inside); else this.spare?.hush();
    if (w.bike) { this.engine.stop(); this.floor.to(9000, d.now); this.hollow.to(0, d.now); this.tyre.set(0.5 * k ** 1.2 * dry, 1.25 + 0.2 * k); this.wet.set(0.7 * s.wet * k, 1.2 + 0.2 * k); this.grit.set(0); this.wind.set(0); this.roof.set(0); this.ratchet.set(v > 0.8 && w.load < 0.04 ? 0.16 : 0, Math.max(0.15, v / ROLLING)); this.whir.set(w.voice === 'electric' ? 0.05 * this.load : 0, 0.5 + 0.09 * v); for (const h of [this.low, this.high, this.beep]) h.set(0); return; } this.whir.set(0);
    // --- the road. Through the floor comes its low half and the hum of the tyres' own air; behind the car the tread hisses. Coarse ground is louder, loose ground crunches, a bend makes the tread work
    const loose = smoothstep(0.2, 0.42, w.rough), coarse = 1 + 2.6 * Math.max(0, Math.min(0.2, w.rough) - 0.06) / 0.14, leans = 1 + 0.22 * smoothstep(0.25, 0.8, w.strain), roll = k ** (1.5 - 0.25 * (1 - inside));
    this.floor.to(inside > 0.5 ? 260 + 700 * w.inside + 14 * v : 9500, d.now); this.hollow.to(9 * inside, d.now); this.tyre.set((ROAD * roll * dry * (1 - 0.7 * loose) * coarse + 0.03 * Math.min(1, v)) * leans * (inside * CABIN * (0.75 + 0.5 * w.inside) + (1 - inside)), (0.72 + 0.2 * k) * (inside > 0.5 ? 0.9 : 1));
    this.wet.set(0.75 * s.wet * k ** 1.1 * (1 - 0.35 * inside), 0.85 + 0.14 * k); this.grit.set(0.5 * loose * Math.min(1, v / 6) ** 0.8 * (1 - 0.3 * inside), 0.8 + 0.02 * v);
    // --- the wind: grows with the square of the speed; nothing of it below 60, and in the seat it is what one hears most of from 100 on
    this.wind.set(Math.min(1.5, (v / 27.8) ** 2 * smoothstep(13, 21, v)) * (WIND * inside * (0.7 + 0.6 * w.inside) + GUST * (1 - inside)), 0.75 + 0.012 * v); this.draught.to(inside > 0.5 ? 700 + 45 * v + 900 * w.inside : 5000, d.now); this.roof.set(0.75 * inside * smoothstep(0.03, 0.8, s.rain), 0.82);
    const big = w.voice === 'diesel'; this.beep.set(big && w.gear === 'R' ? 0.22 : 0, 1); this.low.set(w.horn && big ? 1.1 - 0.35 * inside : 0); this.high.set(w.horn && !big ? 0.9 - 0.2 * inside : 0, w.pitch ** 0.5);
  }
}
/** Road noise at 50 km/h behind a vehicle, what of it a cabin leaves, and the wind at 100 in a cabin and outside. */ const ROAD = 0.42, CABIN = 0.46, WIND = 0.6, GUST = 0.4;
