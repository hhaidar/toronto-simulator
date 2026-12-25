/**
 * Your own footsteps, on the same stride as the camera. Soft soles, well below the street: one should feel them more than hear them.
 * Every ground keeps to the recording of one pair of shoes, the hit swells up instead of clicking, and most of the treble stays out.
 */
import type { SoundName } from './bank.ts';
import type { Desk } from './desk.ts';
import type { AudioFrame } from './scene.ts';

interface Sole { name: SoundName; /** Level of a walking step. */ level: number; /** Takes of one pair of shoes: first, and the one after the last. */ from: number; to: number; /** Low-pass in Hz. */ dark: number; /** Seconds in which the hit swells up. */ soft: number; echo: number }
const SOLE: Record<AudioFrame['surface'], Sole> = {
  concrete: { name: 'step.concrete', level: 0.43, from: 0, to: 7, dark: 1900, soft: 0.055, echo: 0.07 }, asphalt: { name: 'step.asphalt', level: 0.38, from: 0, to: 7, dark: 1700, soft: 0.055, echo: 0.05 },
  stone: { name: 'step.stone', level: 0.42, from: 0, to: 9, dark: 2100, soft: 0.05, echo: 0.12 }, wood: { name: 'step.wood', level: 0.32, from: 0, to: 6, dark: 1600, soft: 0.06, echo: 0.07 },
  metal: { name: 'step.metal', level: 0.3, from: 2, to: 7, dark: 1800, soft: 0.05, echo: 0.08 }, grass: { name: 'step.grass', level: 0.38, from: 0, to: 6, dark: 3200, soft: 0.05, echo: 0.02 },
  gravel: { name: 'step.gravel', level: 0.34, from: 0, to: 4, dark: 3600, soft: 0.05, echo: 0.03 }, snow: { name: 'step.snow', level: 0.4, from: 0, to: 6, dark: 4200, soft: 0.06, echo: 0.02 },
};
const WALK = 0.78, RUN = 1.3;

export class Steps {
  private phase = 0; private dist = NaN; private air = false; private stride = false; private side = 1;
  constructor(private readonly desk: Desk) {}

  /** Runs every frame: a footfall cannot wait for the next control step. */
  update(dt: number, f: AudioFrame): void {
    if (f.mode !== 'walk') { if (f.mode === 'fly') this.phase = 0; this.dist = NaN; this.air = this.stride = false; return; }
    const run = f.running ?? f.speed > 3.4, up = f.airborne ?? false, by = f.speed * dt;
    let moved = by; if (f.dist !== undefined) { if (!up && f.dist - this.dist < 3) moved = Math.max(0, f.dist - this.dist); this.dist = f.dist; }
    const before = Math.floor(this.phase); this.phase += moved / (run ? RUN : WALK);
    if (this.air && !up) { this.fall(f, 1.5, 0.92, 0); this.fall(f, 1, 0.96, 0.045); } // landing: both feet, not quite together
    else if (!up && Math.floor(this.phase) !== before) this.fall(f, run ? 1.35 : Math.min(1, 0.4 + f.speed * 0.32), run ? 1.03 : 1, 0);
    else if (this.stride && f.speed < 0.25 && this.phase - Math.floor(this.phase) > 0.3) this.fall(f, 0.35, 0.96, 0.05); // the other foot catches up when you stop
    this.stride = !up && f.speed > (this.stride ? 0.25 : 1); this.air = up;
  }
  private fall(f: AudioFrame, force: number, rate: number, after: number): void {
    const d = this.desk, r = d.rnd, s = SOLE[f.surface]; this.side = -this.side; const left = this.side < 0, pan = this.side * 0.07; // nobody treads alike with both feet
    d.shot(s.name, { gain: s.level * force * (left ? 0.88 : 1), pan, rate: rate * (left ? 0.93 : 0.96), variant: d.bank.pick(s.name, s.from, s.to), stray: [0.05, 2.2], after, dark: s.dark * (0.75 + 0.3 * force), soft: s.soft, echo: s.echo, late: 0.1, out: 'steps' });
    const water = f.surface === 'snow' || (f.metro?.deep ?? 0) > 0.4 ? 0 : Math.max(0, f.env.puddle * 0.7 + f.env.wet * 0.4 - 0.25); if (water > 0) d.shot('step.splash', { gain: water * (0.05 + r() * 0.1) * force, pan, stray: [0.14, 2], after, dark: 4200, soft: 0.03, out: 'steps' });
  }
}
