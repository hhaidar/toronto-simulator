/** One small shopper on the pavement outside IKEA. The calendar sets the anniversary, the simulated season sets the weather odds. */
import type { BuildingsFile } from '../shared/city-types.ts';
import { Season } from '../shared/env.ts';
import { CURB_H } from '../shared/geo-ref.ts';
import { landAt } from '../shared/land.ts';
import { frontOf, type Front } from '../shared/shops.ts';
import { BEAST, DOES as D, LOOK, type WildState } from './beasts.ts';
import type { Ctx } from './ctx.ts';
import type { Peds } from './peds.ts';
import { SPARE } from './spare.ts';
import { ACT, PFLAG, type PedState } from './types.ts';
import { clamp, hash2, hypot, Rand, wrap, yawOf } from './util.ts';

export function ikea(city: BuildingsFile): Front | null {
  const shop = city.shops.find(s => s.name === 'IKEA' && city.buildings[s.b]?.y0 < 1);
  return shop ? frontOf(city.buildings[shop.b]!, shop) : null;
}

export function darwinChance(anniversary: boolean, season: number, snow: number): number {
  return anniversary ? 1 : snow > 0 ? 0.4 : season === Season.Winter ? 0.2 : 0.05;
}

type Surroundings = Pick<Ctx, 'date' | 'day' | 'season' | 'snow' | 'x' | 'z' | 'px' | 'pz' | 'playerOn' | 'playerHigh' | 'hidden'>;
type Walkers = Pick<Peds, 'find' | 'halts' | 'halt'>;
export class Darwin {
  private readonly rnd: Rand;
  private date = NaN;
  private anniversary = false;
  private roll = 1;
  private wait = 0;
  private cooldown = 0;
  private watch = 0;
  private photo = 0;
  private hurry = 0;
  private gaze = 0;
  private tx = 0;
  private tz = 0;
  private peer = false;
  private readonly range: number;

  constructor(private readonly s: WildState, private readonly i: number, private readonly c: Surroundings,
    private readonly front: Front, private readonly folk: Walkers, private readonly seed: number, /** He is there whatever the day says: somebody has asked for him. */ public force: boolean) {
    this.rnd = new Rand(seed ^ 0x1209);
    this.range = Math.min(4.5, front.width * 0.4);
  }

  /** One draw per calendar day, shared across visits and weather changes. */
  private wanted(): boolean {
    const c = this.c, date = c.date < 0 ? -Math.floor(c.day) : c.date;
    if (date !== this.date) {
      this.date = date;
      const d = new Date(date * 864e5);
      this.anniversary = date < 0 ? date === -343 : d.getUTCMonth() === 11 && d.getUTCDate() === 9;
      this.roll = hash2(this.seed ^ 0x1209, date);
    }
    return this.force || this.roll < darwinChance(this.anniversary, c.season, c.snow);
  }

  private act(action: number, seconds: number): void {
    this.s.does[this.i] = action; this.s.age[this.i] = 0; this.wait = seconds;
  }

  /** Local coordinates along the shop window and out towards the kerb. */
  private target(along: number, out: number): void {
    const f = this.front;
    this.tx = f.door.x + along * f.tx + out * f.nx;
    this.tz = f.door.z + along * f.tz + out * f.nz;
  }

  private put(x: number, z: number): void {
    const s = this.s, i = this.i;
    s.x[i] = x; s.z[i] = z; s.y[i] = CURB_H + landAt(x, z);
  }

  private arrive(): void {
    const s = this.s, i = this.i, f = this.front;
    s.kind[i] = BEAST.Darwin; s.id[i] = (s.id[i]! + 1) >>> 0 || 1;
    s.size[i] = 1; s.lead[i] = -1; s.dist[i] = 0;
    this.target(0.65, 1.1); this.put(this.tx, this.tz);
    s.yaw[i] = yawOf(f.nx, f.nz);
    this.cooldown = this.watch = 0; this.photo = 2; this.peer = false;
    this.act(D.Alert, 2.5);
  }

  private face(yaw: number, dt: number): number {
    const s = this.s, i = this.i, turn = wrap(yaw - s.yaw[i]!);
    s.yaw[i] = wrap(s.yaw[i]! + clamp(turn, -6 * dt, 6 * dt));
    return Math.abs(wrap(yaw - s.yaw[i]!));
  }

  private go(run: boolean, dt: number): void {
    const s = this.s, i = this.i, dx = this.tx - s.x[i]!, dz = this.tz - s.z[i]!, left = hypot(dx, dz);
    if (left < 0.015) {
      this.act(this.peer ? D.Reach : D.Stand, this.rnd.range(3, 5));
      return;
    }
    const turn = this.face(yawOf(dx, dz), dt);
    const step = Math.min(left, (run ? 2.65 : this.hurry > 0 ? 0.95 : 0.59) * dt * Math.max(0, Math.cos(turn)));
    this.put(s.x[i]! + dx * step / left, s.z[i]! + dz * step / left);
    s.dist[i] = s.dist[i]! + step;
  }

  /** A lone walker, hands free, can stop and take a picture. Others just catch his eye. */
  private passers(p: PedState, dt: number): void {
    const s = this.s, i = this.i, x = s.x[i]!, z = s.z[i]!;
    if ((this.watch -= dt) > 0) return;
    this.watch = 0.16;
    let near = 4.5, who = -1;
    for (let j = 0; j < p.count; j++) {
      const dx = p.x[j]! - x, dz = p.z[j]! - z;
      if (Math.abs(dx) > 6 || Math.abs(dz) > 6 || Math.abs(p.y[j]! - s.y[i]!) > 0.6 || p.action[j] !== ACT.Walk) continue;
      const d = hypot(dx, dz);
      if (d < near) { near = d; who = j; }
      if (this.photo > 0 || this.wait < 2 || d < 2.5 || d > 5.5 || p.band[j] || p.mate[j] || p.load[j] ||
          p.flags[j]! & (PFLAG.Dog | PFLAG.Umbrella | PFLAG.Case | PFLAG.Smoke) || this.rnd.next() > 0.12) continue;
      const k = this.folk.find(p.id[j]!, j);
      if (k >= 0 && this.folk.halts(k)) {
        this.folk.halt(k, 5, SPARE.Photo, yawOf(-dx, -dz));
        this.photo = this.rnd.range(18, 35); this.wait = Math.max(this.wait, 5);
      }
    }
    if (s.does[i] !== D.Stand && s.does[i] !== D.Peek) return;
    this.gaze = who < 0 ? 0 : wrap(yawOf(p.x[who]! - x, p.z[who]! - z) - s.yaw[i]!);
    if (who >= 0 && s.does[i] === D.Stand) { this.act(D.Peek, this.wait); s.dist[i] = 0.5; }
  }

  /** Nobody looks down: whoever is about to walk over him, he takes a calm step out of their way, to the glass or towards the kerb. */
  private dodge(p: PedState): void {
    const s = this.s, i = this.i, f = this.front, x = s.x[i]!, z = s.z[i]!;
    for (let j = 0; j < p.count; j++) {
      const dx = x - p.x[j]!, dz = z - p.z[j]!, v = p.speed[j]!;
      if (v < 0.2 || Math.abs(dx) > 4 || Math.abs(dz) > 4 || Math.abs(p.y[j]! - s.y[i]!) > 0.6) continue;
      const hx = -Math.sin(p.yaw[j]!), hz = -Math.cos(p.yaw[j]!), ahead = dx * hx + dz * hz, side = dx * -hz + dz * hx;
      if (ahead < -0.1 || ahead > 0.6 + v * 2.2 || Math.abs(side) > 0.5) continue;
      // a step that leaves 0.6 m between them, to the side where he is already, or to the other where the glass or the kerb is in the way
      for (const to of side < 0 ? [-0.6, 0.6] : [0.6, -0.6]) {
        const tx = x - hz * (to - side), tz = z + hx * (to - side), out = (tx - f.door.x) * f.nx + (tz - f.door.z) * f.nz, along = (tx - f.door.x) * f.tx + (tz - f.door.z) * f.tz;
        if (out < 0.36 || out > 2.3 || Math.abs(along) > this.range + 0.7) continue;
        this.tx = tx; this.tz = tz; this.peer = false; this.hurry = 0.9; this.act(D.Walk, 0); return;
      }
    }
  }

  update(dt: number, peds: PedState): void {
    const c = this.c, f = this.front, s = this.s, i = this.i;
    if (Math.abs(c.x - f.x) > 90 || Math.abs(c.z - f.z) > 90) { s.kind[i] = BEAST.None; return; }
    // Let him finish the encounter in view even if the weather changes.
    if (!this.wanted() && (s.kind[i] === BEAST.None || c.hidden(s.x[i]!, s.z[i]!, 10, 65))) {
      s.kind[i] = BEAST.None; return;
    }
    if (s.kind[i] === BEAST.None) this.arrive();
    const dx = c.px - s.x[i]!, dz = c.pz - s.z[i]!, action = s.does[i]!;
    this.wait -= dt; this.cooldown -= dt; this.photo -= dt; s.age[i] = s.age[i]! + dt;
    if (action === D.Run) { this.go(true, dt); return; }
    if (this.cooldown <= 0 && c.playerOn && !c.playerHigh && hypot(dx, dz) < 2.3) {
      this.act(D.Alert, 1.45); this.cooldown = 8; this.peer = false;
    }
    if (s.does[i] === D.Alert && this.cooldown > 0) {
      if (c.playerOn) this.face(yawOf(dx, dz), dt);
      if (this.wait <= 0) {
        const along = (c.px - f.door.x) * f.tx + (c.pz - f.door.z) * f.tz;
        this.target(along > 0 ? -this.range : this.range, 1.45);
        this.act(D.Run, 0);
      }
      return;
    }
    if ((this.hurry -= dt) <= 0) this.dodge(peds);
    if (s.does[i] === D.Walk) { this.go(false, dt); return; }
    if (action === D.Reach) this.face(yawOf(-f.nx, -f.nz), dt);
    this.passers(peds, dt);
    if (s.does[i] === D.Peek) {
      const to = clamp(0.5 + this.gaze / (2 * LOOK), 0.04, 0.96);
      s.dist[i] = s.dist[i]! + clamp(to - s.dist[i]!, -1.6 * dt, 1.6 * dt);
    }
    if (this.wait > 0) return;
    if ((action === D.Stand || action === D.Peek) && this.rnd.next() < 0.45) { this.act(D.Sit, 3.6); return; }
    this.peer = action !== D.Reach && this.rnd.next() < 0.46;
    if (this.peer) this.target(this.rnd.range(-0.45, 0.45), 0.42);
    else this.target(this.rnd.range(-this.range, this.range), this.rnd.range(0.85, 2.1));
    this.act(D.Walk, 0);
  }
}
