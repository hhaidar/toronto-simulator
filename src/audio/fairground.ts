/** The Exhibition in late August: the organ of the merry-go-round, the rides rushing and shrieking overhead, a band on the stage, bells and buzzers at the games. Far away only the shrieks and the bass are left. */
import { falloff, Loop, Place, type Desk } from './desk.ts';
import { smoothstep, type Scene } from './scene.ts';

/** What there is to hear: from the city (world/fair.ts), nothing while the fair is closed. Places are x, y, z. */
export interface FairHeard {
  /** How full it is, 0..1; how much of a crowd stands about you, 0..1. */ busy: number; crowd: number;
  /** The nearest merry-go-round, big ride, stage and game. */ organ: FairPlace | null; ride: FairPlace | null; stage: FairPlace | null; game: FairPlace | null;
}
export type FairPlace = readonly [x: number, y: number, z: number];
/** Metres from which each is heard. */ export const FAIR_REACH = { organ: 130, ride: 420, stage: 190, game: 40 } as const;

/** One of them: goes softly from one place to the next. */
class Spot {
  private readonly place: Place; private readonly loop: Loop; private at: FairPlace | null = null; private level = 0;
  constructor(desk: Desk, sound: 'organ' | 'rides' | 'disco', bus: 'music' | 'people', private readonly ref: number, private readonly reach: number, private readonly loud: number) { this.place = new Place(desk, bus); this.loop = new Loop(desk, sound, this.place.input, { tau: 0.4 }); }
  update(s: Scene, next: FairPlace | null, much: number, share = 1): number {
    const same = !!next && !!this.at && next[0] === this.at[0] && next[2] === this.at[2]; this.level = Math.max(0, Math.min(1, this.level + (same ? s.dt : -s.dt) * 0.8)); if (!this.level) this.at = next; const p = this.at; if (!p || !this.level) { this.loop.set(0); this.place.to(0, 0, 8000, 0); return 0; }
    const h = s.head.at(p[0], p[2], p[1]), far = 1 - smoothstep(0.55 * this.reach, this.reach, h.d), g = this.level * much * share * this.loud * falloff(h.d, this.ref) * far; this.loop.set(1, 1, g); this.place.to(g, h.pan, Math.min(h.tone, 9000 / (1 + h.d / 90)), 0.12 + 0.3 * smoothstep(30, 200, h.d), 0.15); return g;
  }
}
export class Fairground {
  private readonly organ: Spot; private readonly ride: Spot; private readonly stage: Spot; private wait = 2;
  constructor(private readonly desk: Desk) { this.organ = new Spot(desk, 'organ', 'music', 7, FAIR_REACH.organ, 1.5); this.ride = new Spot(desk, 'rides', 'people', 26, FAIR_REACH.ride, 2.4); this.stage = new Spot(desk, 'disco', 'music', 11, FAIR_REACH.stage, 1.9); }
  update(s: Scene): void {
    const f = s.f.fair ?? null, d = this.desk, much = f ? (0.35 + 0.65 * f.busy) * (1 - 0.5 * s.rain) : 0, stage = this.stage.update(s, f?.stage ?? null, much), organ = this.organ.update(s, f?.organ ?? null, much, 1 - 0.75 * Math.min(1, stage * 2.5)); this.ride.update(s, f?.ride ?? null, much, 1 - 0.3 * Math.min(1, 2 * (stage + organ)));
    if (!f?.game || (this.wait -= s.dt * (0.4 + f.busy)) > 0) return; this.wait = 2.5 + 7 * d.rnd(); const [x, y, z] = f.game; if (Math.hypot(s.f.x - x, s.f.z - z) < FAIR_REACH.game) d.shotAt('bell', s.head, x + 3 * (d.rnd() - 0.5), z + 3 * (d.rnd() - 0.5), 4, 0.22 + 0.2 * d.rnd(), 0.15, { late: 0.6, stray: [0.12, 3], out: 'people' }, 0, y);
  }
}
