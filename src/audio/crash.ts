/**
 * What a crash sounds like. It is never one sound: first the body gives a dull blow, for a quarter of a second sheet metal folds, plastic splinters a moment after it, windows burst and
 * rain onto the road for a second or two, and in the end single parts come to rest. What breaks in the same moment (drive/hurt.ts) is therefore put together here, every layer out of several takes. And what
 * is broken goes on being heard: metal along a wall, a bumper over the asphalt, steam, something loose, a flat tyre.
 */
import { Clatter, type Bits, type Din } from './clatter.ts';
import { Knob, Loop, lowpass, type Desk, type Head } from './desk.ts';
import type { AtWheel } from './drive.ts';
import { Hum } from './hums.ts';
import { smoothstep, type Scene } from './scene.ts';

type Knock = AtWheel['knocks'][number]; type Sort = Knock['kind'];
/** Nobody needs these before somebody drives. */ const OWN = ['crunch', 'wreck', 'shatter', 'splinter', 'tyreBurst', 'grind', 'drag', 'loose'] as const; type Layer = 'slam' | 'crunch' | 'wreck' | 'shatter' | 'splinter' | 'tyreBurst';
const DINS: ReadonlySet<Sort> = new Set<Sort>(['clank', 'hollow', 'rattle', 'soft']);
/** Metres at which something in the street is as loud as its recording. */ const NEAR = 11, FAR = 260;

export class Crash {
  private readonly clatter: Clatter; private ready = false;
  constructor(private readonly desk: Desk) { this.clatter = new Clatter(desk); }
  /** Fetches the recordings. */
  prepare(): void { if (this.ready) return; this.ready = true; const b = this.desk.bank; for (const n of OWN) void b.ready(n); }

  /** All that happened in this frame, but for doors and bells. `heavy`: 1 a car, less for a truck, which sounds lower; `inside`: 1 = in the seat with the doors shut. */
  hear(knocks: readonly Knock[], heavy: number, inside: number, head: Head): void {
    const mine: Partial<Record<Sort, number>> = {}, parts: Knock[] = []; for (const k of knocks) { if (k.kind === 'door' || k.kind === 'bell') continue; if (k.x !== undefined && k.z !== undefined) { this.blow({ [k.kind]: k.hard }, [], 1, 0, head, k.x, k.z); continue; } if (k.kind === 'metalpart' || k.kind === 'plasticpart') parts.push(k); else mine[k.kind] = Math.max(mine[k.kind] ?? 0, k.hard); }
    this.blow(mine, parts, heavy, inside, head);
  }
  /** One moment, here or at a point of the city. */
  private blow(m: Partial<Record<Sort, number>>, parts: readonly Knock[], heavy: number, inside: number, head: Head, x?: number, z?: number): void {
    const d = this.desk, r = d.rnd, there = x !== undefined && z !== undefined; if (there && head.at(x, z).d > FAR) return;
    // in the cabin the blow comes through the body: more of the low, less of the high notes, and glass that flies about one's ears
    const lows = 1 + 0.25 * inside, dull = 1 - 0.62 * inside, play = (name: Layer, gain: number, rate: number, dark: number, after = 0): void => { const o = { rate: rate * (0.94 + 0.12 * r()), dark: dark * (name === 'shatter' ? 1 - 0.35 * inside : dull) + (inside ? 500 : 0), after, late: 0.4 }; if (there) d.shotAt(name, head, x, z, NEAR, gain, 0.3, { ...o, out: 'events' }, 0, 0.6); else d.shot(name, { ...o, gain, out: 'steps', echo: 0.16 * (1 - inside) }); };
    const small = (kind: Din | Bits, hard: number, after = 0): void => { if (there) this.clatter.hitAt(kind, hard, head, x, z, 0, after); else this.clatter.hit(kind, hard, after, inside); };
    const crash = m.crash ?? 0, folds = Math.max(m.crunch ?? 0, crash > 0.2 ? crash * 0.9 : 0), hit = crash > 0 || folds > 0;
    if (crash) { play('slam', (0.1 + 1.5 * crash ** 1.5) * lows, 0.5 * heavy, 1500 + 1500 * crash); if (crash > 0.35) play('slam', 0.8 * crash * lows, 0.33 * heavy, 420, 0.004); }
    else if (m.bump) { play('slam', 0.12 + 0.6 * m.bump, 0.6 * heavy, 700 + 900 * m.bump); if (m.bump > 0.4) play('crunch', 0.16 * m.bump, 1.15, 2600, 0.008); }
    else if (m.crunch) play('slam', 0.35 * m.crunch * lows, 0.55 * heavy, 900);
    if (folds) {
      if (folds > 0.6) play('wreck', 0.3 + 1.05 * folds, 0.95 * heavy ** 0.4, 9000, 0.005 + 0.01 * r()); play('crunch', (0.05 + 0.91 * folds ** 1.3) * (folds > 0.6 ? 0.7 : 1), (1.12 - 0.2 * folds) * heavy ** 0.5, 3000 + 8000 * folds, 0.006 + 0.012 * r()); if (folds > 0.45) play('crunch', 0.42 * folds, 0.86 * heavy ** 0.5, 5000, 0.09 + 0.07 * r());
      if (folds > 0.3) small('bits', 0.25 + 0.5 * folds, 0.32 + 0.35 * r());
    }
    const plastic = Math.max(m.plastic ?? 0, crash > 0.3 ? 0.55 * crash : 0); if (plastic) play('splinter', 0.12 + 0.98 * plastic, 1.05 - 0.15 * plastic, 4000 + 9000 * plastic, hit ? 0.016 + 0.035 * r() : 0);
    if (m.crack) small('crack', m.crack, hit ? 0.02 + 0.03 * r() : 0);
    if (m.lamp) { play('shatter', 0.1 + 0.46 * m.lamp, 1.42, 14000, hit ? 0.01 : 0); play('splinter', 0.08 + 0.44 * m.lamp, 1.3, 14000, hit ? 0.014 : 0.004); small('crumbs', 0.3 * m.lamp, 0.1); }
    if (m.glass) { const after = hit ? 0.03 + 0.03 * r() : 0; play('shatter', 0.2 + 1.17 * m.glass, 1.02, 15000, after); small('crumbs', 0.4 + 0.6 * m.glass, after + 0.07); if (m.glass > 0.5) small('crumbs', 0.4 * m.glass, after + 0.4 + 0.3 * r()); }
    if (m.burst) { play('tyreBurst', 0.35 + 0.65 * m.burst, heavy ** 0.6, 12000); play('slam', 0.4 * lows, 0.45, 600, 0.004); }
    for (const [kind, hard] of Object.entries(m) as [Sort, number][]) if (DINS.has(kind)) small(kind as Din, hard);
    const fall = (metal: boolean, hard: number, k: number): void => { const after = hit ? 0.16 + 0.22 * k + 0.2 * r() : 0; small(metal ? 'clank' : 'hollow', 0.1 + 0.9 * hard, after); play(metal ? 'crunch' : 'splinter', 0.02 + 0.26 * hard, metal ? 1.35 : 1.15, 6000, after + 0.004); }; if (m.metalpart) fall(true, m.metalpart, 0); if (m.plasticpart) fall(false, m.plasticpart, 0); parts.slice(0, 3).forEach((p, k) => fall(p.kind === 'metalpart', p.hard, k));
  }
}

/** What goes on being heard of a damaged vehicle. */
export class Ailing {
  private readonly grind: Loop; private readonly drag: Loop; private readonly loose: Loop; private readonly roll: Loop; private readonly steam: Hum; private readonly loops: Loop[]; private readonly tone: Knob; /** The same for what is not outside on the road: steam in front of the windscreen, and what is loose in the body one sits in. */ private readonly close: Knob; private readonly slap: GainNode; private turned = 0; private sway = 1; private shake = 0;
  constructor(private readonly desk: Desk, out: AudioNode) {
    const c = desk.ctx, body = lowpass(c, 14000), near = lowpass(c, 14000), belt = lowpass(c, 760); this.slap = c.createGain(); this.slap.gain.value = 0.1; body.connect(out); near.connect(out); belt.connect(this.slap).connect(out); this.tone = new Knob(body.frequency, 0.12, 14000, 0.02); this.close = new Knob(near.frequency, 0.12, 14000, 0.02); const L = (name: 'grind' | 'drag' | 'loose' | 'tyreScrub', to: AudioNode, tau: number): Loop => new Loop(desk, name, to, { tau, below: true });
    this.grind = L('grind', body, 0.05); this.drag = L('drag', body, 0.09); this.loose = L('loose', near, 0.07); this.roll = L('tyreScrub', belt, 0.12); this.steam = new Hum(desk, 'steam', near, 0.25); this.loops = [this.grind, this.drag, this.loose, this.roll];
  }
  hush(): void { for (const l of this.loops) l.set(0); this.steam.set(0); }
  update(s: Scene, w: AtWheel, inside: number): void {
    const h = w.hurt, d = this.desk, v = w.kmh / 3.6; if (!h || !(h.grind + h.drag + h.steam + h.rattle + h.flat)) { this.hush(); return; } const far = 1 - 0.5 * inside, step = Math.min(1, s.dt * 9); this.tone.to(inside > 0.5 ? 1500 + 2600 * w.inside : 14000, d.now); this.close.to(inside > 0.5 ? 4400 + 3000 * w.inside : 14000, d.now); this.sway += (0.72 + 0.56 * d.rnd() - this.sway) * step; this.shake += (d.rnd() * (0.3 + 4 * Math.min(0.2, w.rough)) + 0.2 * w.gas - this.shake) * Math.min(1, s.dt * 6);
    this.grind.set(h.grind * 0.85 * far * smoothstep(0.1, 2.5, v) * (0.55 + 0.45 * smoothstep(2, 14, v)) * this.sway, 0.78 + 0.014 * Math.min(30, v) + 0.08 * (this.sway - 1)); this.drag.set(h.drag * 0.75 * far * smoothstep(0.3, 14, v) ** 0.7 * (0.5 + 0.5 * this.sway) * (1 - 0.7 * s.snow), 0.74 + 0.016 * Math.min(30, v));
    // something loose knocks when the ground shakes it, and hums along a little with the engine at a stand
    this.loose.set(h.rattle * 1.05 * (1 - 0.18 * inside) * (0.1 + 1.3 * this.shake) * (0.12 + 0.88 * smoothstep(0.5, 11, v)), 0.92 + 0.25 * smoothstep(3, 25, v)); this.steam.set(h.steam * 0.62 * (1 + 0.1 * inside) * (0.8 + 0.2 * this.sway), 0.96 + 0.08 * h.steam);
    // the tread of a flat tyre is thrown against the road once a turn: the rate is that of the wheel, the sound is not
    const turns = v / 2.05, flat = h.flat * smoothstep(0.2, 2, v); this.roll.set(1.9 * flat * (1.25 - 0.3 * inside) * Math.min(1.3, 0.5 + v / 14), 0.7); if (!flat) return; const g = this.slap.gain, before = this.turned; this.turned += turns * s.dt; for (let k = Math.ceil(before); k < this.turned; k++) { const t = d.now + 0.01 + (k - before) / turns, hard = 0.75 + 0.5 * d.rnd(); g.setTargetAtTime(hard, t, 0.0035); g.setTargetAtTime(0.09, t + Math.min(0.022, 0.3 / turns), Math.min(0.035, 0.18 / turns)); } if (this.turned > 1e5) this.turned -= 1e5;
  }
}
