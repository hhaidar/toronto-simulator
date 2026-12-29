/**
 * A chair comes down from the forty-fifth floor. That happened here on a Saturday morning in February 2019: somebody threw one off a balcony of the southern tower of Maple Leaf Square, towards the expressway, and it
 * landed on the pavement at the corner of York Street and Lake Shore Boulevard, next to the entrance. Nobody was hurt then, and nobody ever is here: it only falls while the pavement below is empty, and people keep off it
 * until it lies still. Who threw it is not to be seen: this is about the chair. Those who are near look up, some come to look and take a picture, and it lies there until nobody looks.
 */
import type { EnvState } from '../shared/env.ts';
import type { EncounterPlace } from '../shared/encounter-places.ts';
import type { Rand } from '../sim/util.ts';
import type { Drop, Knocked } from './knocked.ts';
import { LAWN } from '../models/props/lawn-chair.ts';
import { Audience, DO, FAR, type Eye, type Motions, type Scene, type Show, type Town, type V3 } from './encounter-people.ts';
import type { Room } from '../sim/peds.ts';

/** The floor of the balcony (the forty-fifth, as the storeys of the tower are drawn) and its edge towards the expressway: metres above the pavement, z. */ export const BALCONY = { y: 132.2, z: 530.5 } as const;
/** It falls no faster than this, m/s. */ const FASTEST = 24, DRAG = 9.81 / FASTEST ** 2;
/** Nobody may be this close to where it will land when it is thrown: people, the visitor; and the ground that is kept free until it lies still. That has to be more than the first, since those who find no way round wait right at its edge. */ const CLEAR = 5, VISITOR = 11, KEPT = 5.6;
/** The visitor has to be this near to see it at all. */ const SEES = 75; /** Seconds: at least before it is thrown, after which it is thrown even if they look elsewhere, and after which nothing comes any more. */ const WAIT = 3, TIRED = 14, NEVER = 150;
/** Is it 9 February, the day on which it happened: by the calendar, or by the date in the city that the map shows? */
export const itsDay = (env: Pick<EnvState, 'day' | 'date'>): boolean => { const d = new Date((env.date ?? 0) * 864e5); return Math.round(env.day) === 40 || (d.getUTCMonth() === 1 && d.getUTCDate() === 9); };
const NOBODY: ReadonlySet<number> = new Set();

/** Seconds until something thrown up at `vy` from `high` metres is down, and how far it gets if it is thrown outwards at `vh`. The same sum as in tumble.ts. */
export function flight(high: number, vy: number, vh: number): [seconds: number, metres: number] { const dt = 1 / 120; let y = high, d = 0, t = 0; while (y > 0 && t < 30) { vy -= 9.81 * dt; const k = 1 / (1 + DRAG * Math.hypot(vy, vh) * dt); vy *= k; vh *= k; y += vy * dt; d += vh * dt; t += dt; } return [t, d]; }
/** How fast it has to be thrown outwards to get so far. */
export function outwards(high: number, vy: number, far: number): number { let a = 0, b = 30; for (let i = 0; i < 24; i++) { const m = (a + b) / 2; if (flight(high, vy, m)[1] < far) a = m; else b = m; } return (a + b) / 2; }

export class ChairFall implements Scene {
  readonly name = 'chair'; over = false; near = 999; readonly cast = []; readonly show: Show = { see: [0, 1, 0], along: 0, applaud: 0, photo: 0.4, wave: 0, beat: 9 }; rooms: Room[]; /** It was thrown: this was one, however short the visitor stayed. */ counts = false;
  /** What goes on now, for tests too. */ told: 'waits' | 'falls' | 'lies' = 'waits'; drop: Drop | null = null; /** m/s at which it hit the ground first. */ hit = 0; private time = 0; private close = 0; private readonly stay: number;
  private constructor(private readonly t: Town, private readonly r: Rand, readonly place: EncounterPlace, private readonly things: Knocked, readonly crowd: Audience, /** where it will land */ readonly x: number, readonly z: number) { this.rooms = [{ x, z, r: KEPT, own: NOBODY }]; this.stay = r.range(75, 130); }
  static begin(t: Town, r: Rand, p: EncounterPlace, things: Knocked): ChairFall | null {
    things.lift(LAWN.whole, LAWN.broken); /* (somebody wants to see it once more while the last one still lies there) */ const w = t.folk.w; for (let k = 0; k < 12; k++) { const x = p.x + r.range(-4, 7), z = p.z + r.range(-1.2, 0.8); if (w.net.road.at(x, z) || w.noGo.at(x, z) || w.bump(x, z, 1) || !w.stands(x, z, 1)) continue; const a = new Audience(t, r, x, z, p.yaw, 2.4); a.want = 0; return new ChairFall(t, r, p, things, a, x, z); } return null;
  }

  step(dt: number, eye: Eye, wet: boolean, motions: Motions): void {
    const { t, show: S } = this; this.near = Math.hypot(this.x - eye.x, this.z - eye.z); if (this.told === 'waits' && eye.covered) return; /* it would fall behind the map */ if (dt > 0) this.time += dt;
    if (this.told === 'waits') { if (dt > 0) this.wait(dt, eye, wet); return; } const b = this.drop!.body; if (!this.drop!.there() || this.near > FAR + 40) { this.end(); return; }
    if (this.told === 'falls') {
      S.see = [b.x, b.y, b.z]; this.look(motions, S.see); if (dt <= 0) return;
      if (b.struck > 1.5) { this.say(this.hit ? 'clatter' : 'crash'); this.hit ||= b.struck; b.struck = 0; }
      // whoever runs underneath: it drifts a little further off
      if (!this.hit && eye.y < 5) { const dx = b.x - eye.x, dz = b.z - eye.z, d = Math.hypot(dx, dz); if (d < 4) { b.vx += (dx / (d || 1)) * 2.5 * dt; b.vz += (dz / (d || 1)) * 2.5 * dt; } }
      if (this.hit && !b.awake) this.lie(b.x, b.z); return;
    }
    // first everybody looks up to where it came from, then at what is left of it, and now and then up again
    S.see = this.time < 5 || this.time % 13 < 3 ? this.from : [b.x, b.y, b.z]; this.rooms = [{ x: b.x, z: b.z, r: 0.8, own: NOBODY }]; if (this.time < 6) this.look(motions, S.see); if (this.time > this.stay || wet) this.end();
  }
  /** Where it came from. */ private get from(): V3 { return [this.x, BALCONY.y, BALCONY.z]; }
  private say(kind: string): void { const b = this.drop!.body; this.t.events?.push({ kind, x: b.x, z: b.z }); }
  /** Is anybody under it, or would they be? Whoever stands or walks there, and vehicles that have come up on the pavement. */
  private empty(): boolean {
    const { x, z, t } = this, F = t.folk, v = t.vehicles; for (let i = 0; i < F.n; i++) if (Math.hypot(F.x[i]! - x, F.z[i]! - z) < CLEAR) return false; if (v) for (let i = 0; i < v.count; i++) if (Math.hypot(v.x[i]! - x, v.z[i]! - z) < CLEAR) return false; return true;
  }
  private wait(dt: number, eye: Eye, wet: boolean): void {
    if (wet || this.time > NEVER || this.near > FAR) { this.end(); return; } if (this.near > SEES || (this.near < VISITOR && eye.y < 5)) { this.close = 0; return; } this.close += dt;
    const ahead = eye.yaw === undefined ? 1 : -((this.x - eye.x) * Math.sin(eye.yaw) + (this.z - eye.z) * Math.cos(eye.yaw)) / (this.near || 1); if (this.time < WAIT || (ahead < 0.6 && this.close < TIRED) || !this.empty()) return;
    const R = this.r, up = R.range(1, 2.2), y = BALCONY.y + 1.3, z0 = BALCONY.z + 0.4, out = outwards(y - 0.3, up, this.z - z0), side = R.range(-0.4, 0.4);
    this.drop = this.things.drop(LAWN.whole, LAWN.broken, this.x - side * flight(y, up, 0.4)[1] / 0.4, y, z0, R.range(-Math.PI, Math.PI), [side, up, out], [R.range(2.5, 5) * (R.next() < 0.5 ? -1 : 1), R.range(-1.5, 1.5), R.range(-3, 3)], DRAG);
    if (!this.drop) { this.end(); return; } this.told = 'falls'; this.counts = true;
  }
  /** Those who are near turn their heads. */
  private look(motions: Motions, at: V3): void { const F = this.t.folk; let n = 0; for (let i = 0; i < F.n && n < 8; i++) if (Math.hypot(F.x[i]! - this.x, F.z[i]! - this.z) < 26) { motions(F.id[i]!, DO.Look, at); n++; } }
  /** It lies still: whoever comes by may stop, and that was to be heard, so some turn round for it. */
  private lie(x: number, z: number): void { this.told = 'lies'; this.time = 0; this.crowd.want = 4 + this.r.int(4); this.crowd.reach = 48; this.crowd.turn = -1; this.crowd.follow(x, z, this.place.yaw, 1); }
  /** The chair stays (knocked.ts) until nobody looks. */
  end(): void { if (this.over) return; this.over = true; this.crowd.close(); }
  draw(): void {}
}
