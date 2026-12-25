/** Weather, water and wildlife. */
import { clamp01, falloff, Knob, Loop, panner, type Desk } from './desk.ts';
import { smoothstep, type Scene } from './scene.ts';
import { Season } from '../shared/env.ts';
import { TAKES, type SoundName } from './takes.ts';

/** A smooth 0..1 pattern fixed to the ground: where awnings, trees and lee corners are. */
const patch = (x: number, z: number, cell: number): number => {
  const u = x / cell, v = z / cell, i = Math.floor(u), j = Math.floor(v), a = (u - i) ** 2 * (3 - 2 * (u - i)), b = (v - j) ** 2 * (3 - 2 * (v - j));
  const h = (p: number, q: number) => { const s = Math.sin(p * 127.1 + q * 311.7) * 43758.5453; return s - Math.floor(s); };
  return (h(i, j) * (1 - a) + h(i + 1, j) * a) * (1 - b) + (h(i, j + 1) * (1 - a) + h(i + 1, j + 1) * a) * b;
};

export class Weather {
  private readonly light: Loop; private readonly steady: Loop; private readonly heavy: Loop; private readonly awning: Loop;
  private readonly wind: Loop; private readonly rush: Loop; private readonly whistle: Loop; private readonly leaves: Loop;
  /** Brightest moment of the flash going on, or -1; seconds since it began. */ private glow = -1; private since = 9; private ready = false;
  constructor(private readonly desk: Desk) {
    const n = desk.bus.nature; this.light = new Loop(desk, 'rainLight', n, { tau: 0.8 }); this.steady = new Loop(desk, 'rainSteady', n, { tau: 0.8 }); this.heavy = new Loop(desk, 'rainHeavy', n, { tau: 0.8 }); this.awning = new Loop(desk, 'awning', n, { tau: 0.5 });
    this.wind = new Loop(desk, 'wind', n, { tau: 0.7 }); this.rush = new Loop(desk, 'windHigh', n, { tau: 0.4 }); this.whistle = new Loop(desk, 'whistle', n, { tau: 1, tone: true }); this.leaves = new Loop(desk, 'leaves', n, { tau: 0.6 });
  }
  update(s: Scene): void {
    const d = this.desk, { env, h, low, rain, f } = s, r = d.rnd;
    // rain: single drops, then a sheet, then a downpour, each a recording of its own; canopies drum above the sidewalk
    const ground = (0.35 + 0.65 * low) * (1 - 0.72 * s.roof); this.light.set(0.26 * smoothstep(0.01, 0.22, rain) * (1 - 0.75 * smoothstep(0.35, 0.75, rain)) * ground); this.steady.set(0.26 * smoothstep(0.18, 0.6, rain) * (1 - 0.6 * smoothstep(0.7, 1, rain)) * ground); this.heavy.set(0.38 * smoothstep(0.5, 1, rain) * (0.6 + 0.4 * ground) * (1 - 0.6 * s.roof));
    const cover = (f.surface === 'concrete' ? smoothstep(0.42, 0.78, patch(f.x, f.z, 13)) * (1 - 0.7 * smoothstep(4, 10, s.wall)) : f.surface === 'grass' ? 0.12 : 0.05) * (1 - s.roof); this.awning.set(0.34 * smoothstep(0.05, 0.7, rain) * cover * low);
    // and go on dripping after it has stopped
    const drips = Math.max(env.puddle, env.wet * 0.5) * (1 - 0.7 * smoothstep(0.3, 0.9, rain)) * low * (1 - s.snow); if (drips > 0.06 && r() < s.dt * 2.6 * drips * (0.3 + cover + s.roof)) d.shot('drip', { gain: 0.02 + 0.09 * r() ** 2, pan: r() * 1.7 - 0.85, rate: 1, stray: [0.17, 0], echo: 0.3 + 0.4 * s.roof, out: 'nature' });

    // wind: stronger with height and between towers; your own speed adds to it in the air
    const blow = env.wind * (1 + 0.75 * smoothstep(5, 220, h) + 0.3 * s.core), own = f.mode === 'walk' ? f.speed * 0.5 : f.speed, air = Math.hypot(blow, own);
    this.wind.set(0.8 * clamp01((blow - 1.6) / 17) ** 1.25 + 0.18 * smoothstep(20, 260, h), 0.88 + blow * 0.012); this.rush.set(0.42 * clamp01((air - 5) / 55) ** 1.25 + 0.05 * smoothstep(60, 300, h), 0.85 + air * 0.006);
    this.whistle.set(0.085 * smoothstep(7, 18, blow) * (0.35 * s.core + smoothstep(25, 120, h)), 0.9 + blow * 0.012);
    const green = env.season === Season.Winter ? 0 : env.season === Season.Summer ? 1 : 0.7; this.leaves.set(0.34 * green * clamp01(blow / 15) ** 1.2 * (f.surface === 'grass' ? 1 : 0.2 + 0.4 * patch(f.x + 500, f.z, 40)) * low * (1 - 0.6 * rain), 0.9 + blow * 0.01);

    // lightning first, thunder when it gets here. A flash is a few strokes in a row; the brightest tells how near it was
    if (env.storm > 0.15 !== this.ready) { this.ready = !this.ready; if (this.ready) d.bank.prepare('thunder'); } this.since += s.dt; if (this.glow < 0) { if (env.flash > 0.25 && this.since > 1.3) { this.glow = env.flash; this.since = 0; } }
    else { this.glow = Math.max(this.glow, env.flash); if (this.since > 0.28) { this.clap(this.glow, this.since); this.glow = -1; } }
  }
  private clap(bright: number, late: number): void {
    const d = this.desk, r = d.rnd, far = 380 + 4200 * (1 - bright) ** 1.2 * (0.7 + 0.6 * r()), after = far / 343 - late;
    d.shot('thunder', { variant: far < 900 ? d.bank.pick('thunder', 0, 4) : far < 2300 ? d.bank.pick('thunder', 4, 8) : d.bank.pick('thunder', 8), gain: 1.15 / (1 + far / 5000), pan: r() * 0.6 - 0.3, rate: 0.97, stray: [0.11, 1], dark: Math.max(1100, 14000 / (1 + far / 500)), after, echo: 0.1, late: 1.5, out: 'sky' });
    d.bow(after, 0.82, far < 1000 ? 2.6 : 2);
  }
}

type Bird = 'robin' | 'sparrow' | 'cardinal' | 'jay';
/** How loud each sings, and how long it takes until it starts again, seconds. */
const SONG: Record<Bird, [number, number]> = { robin: [0.24, 8.5], sparrow: [0.17, 1.8], cardinal: [0.21, 7], jay: [0.15, 4] };
/** A bird that sings from one spot for a while. */
class Perch {
  private readonly pan: Knob; private readonly level: Knob; private readonly input: GainNode;
  private x = 0; private z = 0; private kind: Bird = 'sparrow'; private songs = 0; private wait = 0; private tune = 1;
  constructor(private readonly desk: Desk) { const c = desk.ctx, g = (this.input = c.createGain()), p = panner(c), e = c.createGain(); e.gain.value = 0.3; g.connect(p).connect(desk.bus.nature); g.connect(e).connect(desk.echo); this.pan = new Knob(p.pan, 0.08, 0); this.level = new Knob(g.gain, 0.15, 0); }
  /** `want` = how many such birds would be singing now, 0..1. */
  update(s: Scene, want: number): void {
    const d = this.desk, r = d.rnd, head = s.head;
    if (this.songs <= 0) { this.wait -= s.dt; if (this.wait > 0 || r() > want * s.dt * 0.8) return; const a = r() * 6.28, q = 12 + r() * 34, w = s.env.season === Season.Winter, k = r(); this.x = head.x + Math.cos(a) * q; this.z = head.z + Math.sin(a) * q; this.kind = w ? (k < 0.75 ? 'sparrow' : 'jay') : k < 0.4 ? 'robin' : k < 0.76 ? 'sparrow' : k < 0.93 ? 'cardinal' : 'jay'; this.songs = 2 + Math.floor(r() * 5); this.wait = 0; this.tune = 0.96 + r() * 0.08; }
    head.at(this.x, this.z, 7); this.pan.to(head.pan * 0.9, d.now); this.level.to(falloff(head.d, 9) * s.low, d.now); if (head.d > 90) { this.songs = 0; return; }
    if ((this.wait -= s.dt) <= 0) { const [gain, pause] = SONG[this.kind]; d.shot(this.kind, { gain, rate: this.tune, stray: [0.01, 1.5], late: 1, out: this.input }); this.wait = pause * (0.8 + r() * 0.8); if (--this.songs <= 0) this.wait = 3 + r() * 9; }
  }
}

/** Has this sound been built? New ones are written into the recipes of tools/audio first. */
const built = (name: string): name is SoundName => name in TAKES;
const WINGS: string = 'wings', FLOCK: string = 'flock', COO: string = 'coo';
/** The birds of src/sim/flocks.ts: every one that takes off claps its wings, and where many go at once there is one big rush on top. */
export class Birds {
  private many = 0; private rush = 0;
  /** A sound is decoded when it is asked for the first time, and that time it is not heard: so ask now, a flock takes off only once. */
  constructor(private readonly desk: Desk) { for (const n of [WINGS, FLOCK, COO]) if (built(n)) desk.bank.take(n, 0); }
  event(kind: string, x: number, z: number, s: Scene, extra = 0): void {
    const d = this.desk, r = d.rnd(), h = s.head; if (kind === 'wings') {
      if (built(WINGS)) d.shotAt(WINGS, h, x, z, 5, 0.3 / (1 + 0.25 * this.many), 0.25, { out: 'nature', late: 0.25, rate: 0.92 + r * 0.18, after: r * 0.05 }, extra); if (++this.many >= 4 && this.rush <= 0 && built(FLOCK)) { this.rush = 3; d.shotAt(FLOCK, h, x, z, 8, 0.3, 0.35, { out: 'nature', late: 0.25, rate: 0.96 + r * 0.08 }, extra); }
    } else if (kind === 'flit') { if (built(WINGS)) d.shotAt(WINGS, h, x, z, 3, 0.07 / (1 + 0.25 * this.many), 0.1, { out: 'nature', late: 0.25, rate: 1.7 + r * 0.3 }, extra); if (this.many++ < 1) d.shotAt('sparrow', h, x, z, 4, 0.14, 0.2, { out: 'nature', late: 0.25, rate: 1.06 + r * 0.1 }, extra); } else if (kind === 'coo' && built(COO)) d.shotAt(COO, h, x, z, 3, 0.16, 0.15, { out: 'nature', late: 0.25, rate: 0.94 + r * 0.12 }, extra);
  }
  update(s: Scene): void { this.many = Math.max(0, this.many - s.dt * 6); this.rush -= s.dt; }
}

export class Wildlife {
  private readonly waves: Loop; private readonly crickets: Loop; private readonly perches: Perch[]; private gull = 4;
  constructor(private readonly desk: Desk) { this.waves = new Loop(desk, 'waves', desk.bus.nature, { tau: 0.7 }); this.crickets = new Loop(desk, 'crickets', desk.bus.nature, { tau: 1.5, tone: true }); this.perches = [new Perch(desk), new Perch(desk), new Perch(desk), new Perch(desk)]; }
  update(s: Scene): void {
    const d = this.desk, { env, low, rain, f, day } = s, r = d.rnd, park = f.surface === 'grass' ? 1 : 0, sun = env.sunDir[1], year = [1, 0.85, 0.35, 0.15][env.season]!;
    this.waves.set((f.shore === undefined ? f.lake ** 1.25 : falloff(f.shore, 18) * (1 - smoothstep(90, 220, f.shore))) * (0.26 + 0.42 * clamp01(env.wind / 13)) * (1 / (1 + s.h / 60)));
    // birds: a chorus around sunrise, a few through the day
    const dawn = env.hour < 12 ? smoothstep(-0.2, -0.04, sun) * (1 - smoothstep(0.2, 0.55, sun)) : 0, calm = (1 - clamp01(rain * 1.6)) * (1 - clamp01((env.wind - 5) / 8)), want = year * calm * low * Math.max(dawn, 0.16 * day + 0.3 * day * park);
    for (let i = 0; i < this.perches.length; i++) this.perches[i]!.update(s, want);
    // gulls like the harbour, and now and then a downtown parking lot
    if ((this.gull -= s.dt) <= 0) { const near = f.lake; this.gull = (2.5 + r() * 9) / (0.12 + near); if (day > 0.35 && calm > 0.25) d.shot('gull', { gain: (0.035 + 0.06 * r()) * (0.35 + 0.65 * near) * (env.season === Season.Winter ? 0.6 : 1), pan: r() * 1.8 - 0.9, stray: [0.06, 0], dark: 3000 + r() * 6000, echo: 0.4, late: 1, out: 'nature' }); }
    // crickets keep time with the temperature
    const warm = smoothstep(11, 19, env.temperature), late = env.season === Season.Summer ? 1 : env.season === Season.Autumn ? 0.6 : 0;
    this.crickets.set(0.13 * late * warm * env.night * (1 - clamp01(rain * 2)) * low * (0.25 + 0.75 * park) * (1 - 0.5 * s.core), 0.86 + 0.0065 * env.temperature);
  }
}
