/** The city as a whole: distant traffic, the expressway, ventilation, the station, the crowd, crossings, far horns and sirens. */
import { cornerGain, cornerTone, SOUND } from './acoustics.ts';
import { falloff, Knob, Loop, lowpass, panner, Place, type Desk, type LoopStyle, type Shot } from './desk.ts';
import type { SoundName } from './bank.ts';
import { Clatter } from './clatter.ts';
import { smoothstep, type Scene, type SirenKind } from './scene.ts';
import { DOWNTOWN, downtown } from '../shared/sheets.ts';

/** Centreline of the elevated Gardiner Expressway through downtown, world metres. */
const GARDINER = downtown([-1620, 575, -1180, 620, -740, 645, -460, 638, -260, 599, -74, 540, 108, 470, 260, 421, 440, 386, 650, 385, 1420, 383]);
const UNION = DOWNTOWN ? [-23, 190] as const : [1e5, 1e5] as const;
/** Compass points (x, z) from which the rest of the city is heard: north, east, west. The south has the expressway and the lake. */
const FAR = [[0, -1, 0.93], [1, -0.2, 1], [-1, 0.1, 1.08]] as const;

/** A distant sound that keeps its place in the city while you turn. */
class Bearing {
  readonly loop: Loop; private readonly pan: Knob; private readonly tone: Knob;
  constructor(private readonly desk: Desk, name: 'wash', style: LoopStyle) { const c = desk.ctx, p = panner(c), f = lowpass(c, 2000); p.connect(desk.bus.bed); f.connect(p); this.pan = new Knob(p.pan, 0.1, 0, 0.02); this.tone = new Knob(f.frequency, 0.3, 2000, 0.03); this.loop = new Loop(desk, name, f, style); }
  aim(pan: number, hz: number): void { this.pan.to(Math.max(-0.95, Math.min(0.95, pan)), this.desk.now); this.tone.to(hz, this.desk.now); }
}

/** A siren that drives: a patrol car or ambulance you can see, or one that is only heard. */
class Siren {
  private readonly place: Place; private readonly loops: Record<SirenKind | 'siren', Loop>; private kind: SirenKind | 'siren' = 'police'; private blast = 4; private left = 0; private x = 0; private z = 0; private vx = 0; private vz = 0; private d = 0; private vr = 0; private extra = 0;
  constructor(private readonly desk: Desk) { this.place = new Place(desk, 'events'); const loop = (name: SirenKind | 'siren') => new Loop(desk, name, this.place.input, { tau: 0.5, tone: true }); this.loops = { police: loop('police'), ambulance: loop('ambulance'), fire: loop('fire'), siren: loop('siren') }; }
  get busy(): boolean { return this.left > 1; }
  /** One nobody sees: it goes by behind the houses. */
  call(x: number, z: number, vx: number, vz: number, left: number): void { const r = this.desk.rnd(); Object.assign(this, { x, z, vx, vz, left, d: 0, vr: 0, extra: 2.5, kind: r < 0.35 ? 'police' : r < 0.65 ? 'ambulance' : r < 0.85 ? 'siren' : 'fire' }); }
  update(s: Scene): void {
    const q = s.f.siren, dt = Math.max(s.dt, 1e-3);
    if (q) { // the sound rides on it, and once it is out of sight it goes on the way it went
      if (this.left > 0 && Math.hypot(q.x - this.x, q.z - this.z) < 8) { const k = Math.min(1, dt * 3); this.vx += ((q.x - this.x) / dt - this.vx) * k; this.vz += ((q.z - this.z) / dt - this.vz) * k; } else this.vx = this.vz = this.d = this.vr = 0;
      this.x = q.x; this.z = q.z; this.left = 5; this.kind = q.kind ?? 'police'; this.extra += ((q.extra ?? 0) - this.extra) * Math.min(1, dt * 4);
    } else if (this.left > 0) { this.left -= dt; this.x += this.vx * dt; this.z += this.vz * dt; }
    const { loops, kind } = this; for (const k in loops) if (k !== kind || this.left <= 0) loops[k as SirenKind].set(0);
    if (this.left <= 0) { this.place.to(0, 0, 8000, 0, 0.1); return; }
    const h = s.head.at(this.x, this.z, 2), d = h.d, vr = this.d ? (d - this.d) / dt : 0; this.d = d; if (Math.abs(vr) < 60) this.vr += (vr - this.vr) * Math.min(1, dt * 9);
    const extra = this.extra < 0.05 ? 0 : this.extra, g = falloff(d + extra, 20) * cornerGain(extra) * (1 - smoothstep(420, 900, d)), tone = Math.min(h.tone, cornerTone(extra)); loops[kind].set(this.left > 1.5 ? 1.5 * (1 - 0.3 * s.snow) : 0, SOUND / (SOUND + this.vr), g); this.place.to(g, h.pan, tone, 0.35 + 0.5 * smoothstep(20, 200, d), 0.08);
    if (kind === 'fire' && this.left > 1.5 && (this.blast -= s.dt) < 0) { const two = this.desk.rnd() < 0.5; this.blast = 5 + 9 * this.desk.rnd(); for (let i = 0; i < (two ? 2 : 1); i++) this.desk.shotAt('airhorn', s.head, this.x, this.z, 24, 0.5, 0.4, { variant: two ? 1 : 0, after: i * 0.75, rate: SOUND / (SOUND + this.vr), stray: [0.01, 1], late: 0.4 }, extra, 2.5); }
  }
}

const rainy = (s: Scene): number => smoothstep(0.02, 0.4, s.rain);

export class Town {
  private readonly day: Loop; private readonly night: Loop; private readonly spray: Loop; private readonly hvac: Loop; private readonly station: Loop; private readonly babble: Loop; private readonly voices: Loop;
  private readonly far: Bearing[]; private readonly gardiner: Bearing; private readonly siren: Siren;
  private readonly beep = { ns: 0, ew: 0 };
  /** Seconds until the next dog barks or bicycle rings somewhere. */ private bark = 20;

  constructor(private readonly desk: Desk) {
    const { bed, people } = desk.bus, loop = (name: SoundName, out: AudioNode, tau = 0.8) => new Loop(desk, name, out, { tau });
    this.day = loop('cityDay', bed, 1.5); this.night = loop('cityNight', bed, 1.5); this.spray = loop('wetWash', bed, 1); this.hvac = loop('hvac', bed); this.station = loop('station', bed, 0.6); this.babble = loop('babble', people, 0.6); this.voices = loop('voices', people, 0.6);
    this.far = FAR.map(() => new Bearing(desk, 'wash', { tau: 0.8 })); this.gardiner = new Bearing(desk, 'wash', { tau: 0.5 }); this.siren = new Siren(desk);
  }

  update(s: Scene): void {
    const d = this.desk, { head, env, h, low, busy, snow, wet, f } = s, r = d.rnd, up = 1 / (1 + h / 230), chance = (perSecond: number) => r() < perSecond * s.dt;
    // the bed: streets all around, one recording for the day and one for the small hours, and traffic from three sides that stays where it is when you turn
    const awake = smoothstep(0.24, 0.62, busy), calm = up * (1 - 0.35 * snow) * (1 - 0.45 * f.lake) * (1 - 0.35 * s.roof);
    this.day.set(0.27 * Math.sqrt(awake) * (0.5 + 0.5 * busy) * calm); this.night.set(0.2 * Math.sqrt(1 - awake) * calm); this.spray.set(0.1 * wet * busy * up * (0.4 + 0.6 * low)); this.hvac.set((0.02 + 0.05 * s.core) * (0.35 + 0.65 * low));
    FAR.forEach(([x, z, rate], i) => { head.at(head.x + x * 300, head.z + z * 300); this.far[i]!.aim(head.pan * 0.75, 1500 + 700 * head.front); this.far[i]!.loop.set((0.07 + 0.012 * head.front) * busy ** 0.8 * up * (1 + 0.4 * wet) * (1 - 0.45 * snow) * (1 - 0.45 * f.lake), rate); });
    let gx = 0, gz = 0, best = Infinity; for (let i = 0; i + 3 < GARDINER.length; i += 2) { const x = GARDINER[i]!, z = GARDINER[i + 1]!, ex = GARDINER[i + 2]! - x, ez = GARDINER[i + 3]! - z, t = Math.max(0, Math.min(1, ((head.x - x) * ex + (head.z - z) * ez) / (ex * ex + ez * ez))), px = x + t * ex, pz = z + t * ez, q = (px - head.x) ** 2 + (pz - head.z) ** 2; if (q < best) { best = q; gx = px; gz = pz; } }
    head.at(gx, gz, 11); this.gardiner.aim(head.pan * 0.85, Math.max(500, 3400 / (1 + head.d / 160)) * (1 + 0.6 * wet)); this.gardiner.loop.set(0.42 * (0.3 + 0.7 * busy) * falloff(head.d, 70) * (1 - 0.4 * snow), 1.06);
    head.at(UNION[0], UNION[1], 4); this.station.set(0.3 * falloff(head.d, 55) ** 1.4);

    // people: from a far murmur to voices next to you
    const c = f.crowd * Math.max(low, f.terrace ?? 0); const near = (1 - 0.35 * s.rain) * (1 - 0.35 * snow); const over = 1 + 0.5 * (f.terrace ?? 0); /* (who talks beside loudspeakers talks louder) */ this.babble.set(0.24 * c ** 0.8 * near * over); this.voices.set(0.26 * smoothstep(0.15, 0.95, c) * near * over);
    if (chance(c * 3.4)) d.shot(snow > 0.35 ? 'step.snow' : 'step.concrete', { gain: (0.018 + 0.05 * r() ** 2) * (0.4 + c), pan: r() * 1.8 - 0.9, rate: 1.04, dark: 1600 + r() * 3800, echo: 0.35, stray: [0.12, 0], out: 'people' });

    // audible signals: a cuckoo for crossing north-south, a chirp for east-west
    if (f.crossings) for (const axis of ['ns', 'ew'] as const) { if ((this.beep[axis] -= s.dt) > 0) continue; this.beep[axis] = axis === 'ns' ? 1.5 : 1.05; for (const q of f.crossings) if (q.axis === axis) { head.at(q.x, q.z, 2.5); if (head.d < 60) d.shotAt(axis === 'ns' ? 'cuckoo' : 'chirp', head, q.x, q.z, 3, 0.085 * low, 0.3, { stray: [0, 0.4], late: 0.3 }, 0, 2.5); } }

    // far away: a horn now and then, a siren every few minutes, a ferry leaving
    if (chance(busy ** 1.6 / 24)) { const n = r() < 0.25 ? 2 : 1, pan = r() * 1.6 - 0.8, rate = 0.94 + r() * 0.12, dark = 700 + r() * 900, variant = Math.floor(r() * 64); for (let i = 0; i < n; i++) d.shot('horn', { variant, gain: (0.02 + 0.035 * r()) * (1 - 0.5 * snow), pan, rate, dark, after: i * 0.36, echo: 1.1, stray: [0, 1], late: 1 }); }
    if (f.lake > 0.35 && s.day > 0.4 && env.storm < 0.7 && chance(1 / 240)) d.shot('shiphorn', { gain: 0.16, rate: 0.95 + r() * 0.08, dark: 900, pan: 0.2, echo: 0.7, late: 2 });
    // a dog somewhere, more often in a park and in quiet hours; a bicycle bell where people are about
    if ((this.bark -= s.dt) < 0) { this.bark = (25 + r() * 70) * (f.surface === 'grass' ? 0.5 : 1); if (low > 0.4 && env.storm < 0.4) { const a = r() * 6.28, q = 30 + r() * 80, bike = r() < 0.35 * s.day * (1 - snow) * (1 - rainy(s)); d.shotAt(bike ? 'bell' : 'bark', head, head.x + Math.cos(a) * q, head.z + Math.sin(a) * q, bike ? 5 : 9, bike ? 0.3 : 0.4, 0.5, { late: 1 }, 3 * r()); } }
    if (!this.siren.busy && !f.siren && chance((0.4 + 0.6 * busy) / 260)) { const a = r() * 6.28, q = 380 + r() * 500, b = a + 2 + r() * 2.2; this.siren.call(head.x + Math.cos(a) * q, head.z + Math.sin(a) * q, Math.cos(b) * 15, Math.sin(b) * 15, 14 + r() * 12); }
    this.siren.update(s);
  }

  private clatter: Clatter | null = null;
  /** Something announced itself: a horn, a bell, doors, a siren setting off. `extra`: metres of detour round a corner. */
  event(kind: string, x: number, z: number, s: Scene, extra: number, voice = 0): void {
    const d = this.desk, h = s.head, at = (name: SoundName, ref: number, gain: number, echo: number, o: Partial<Shot> = {}) => d.shotAt(name, h, x, z, ref, gain, echo, { late: 0.5, ...o }, extra, 1.5);
    if (kind === 'bell') at('gong', 11, 0.5, 0.35, { stray: [0.015, 1] });
    else if (kind === 'door') at('door', 5, 0.4, 0.15);
    else if (kind === 'slam') at('slam', 4, 0.55, 0.2, { stray: [0.07, 2] });
    else if (kind === 'trainbell') at('trainbell', 14, 0.5, 0.3, { stray: [0, 0.6] });
    else if (kind === 'raccoon') at('raccoon', 3.5, 0.3, 0.15, { stray: [0.08, 2] });
    else if (kind === 'cough' || kind === 'sneeze') { const far = Math.hypot(x - h.x, z - h.z), sneeze = kind === 'sneeze'; at(sneeze ? (voice ? 'sneeze.woman' : 'sneeze.man') : voice === 2 ? 'cough.child' : voice ? 'cough.woman' : 'cough.man', 2.2, (sneeze ? 0.6 : 0.58) * (1 - smoothstep(7, 13, far)), 0.15, { rate: sneeze && voice === 2 ? 1.18 : 1, stray: [0.05, 2], late: 0.25, out: 'people' }); }
    else if (kind === 'crash') for (const din of ['clank', 'rattle'] as const) (this.clatter ??= new Clatter(d)).hitAt(din, 1, h, x, z, extra); // a chair out of the sky (encounter-chair.ts), and when it bounces
    else if (kind === 'clatter') (this.clatter ??= new Clatter(d)).hitAt('rattle', 0.4, h, x, z, extra);
    else if (kind === 'horn') at('horn', 11, 0.62, 0.4, { stray: [0.06, 1.5] });
    else if (kind === 'bark') at('bark', 7, 0.4, 0.25, { stray: [0.06, 1.5] });
    else if (kind === 'bike') at('bell', 5, 0.48, 0.2);
    else if (kind === 'siren' && !this.siren.busy) { const r = d.rnd(); this.siren.call(x, z, (h.x - x) * 0.02 + (r - 0.5) * 8, (h.z - z) * 0.02 + (0.5 - r) * 8, 11); }
  }
}
