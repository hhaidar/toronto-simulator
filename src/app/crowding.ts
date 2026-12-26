/**
 * How many people and vehicles are out. Left to itself it asks for what the hour, the weather and the street call for, and only sets how many of them there is room for: a computer with time to
 * spare fills the streets further into the distance, one that falls behind the screen keeps those close by full and empties the far ones. A visitor who moves a control gets that share of the
 * usual numbers instead, whatever it costs.
 */
import { LEAN } from '../shared/device.ts';

export type Crowded = 'people' | 'vehicles';
/** Room for this many times the usual number. */ export const MOST = LEAN ? 1.5 : 2;
/** Limits of the automatic mode: people and vehicles share one processor, so they give way together. */ const LEAST = LEAN ? 0.5 : 0.4, AMPLE = LEAN ? 1 : 1.5;
/** Share of a frame that the scripts may need before it gets less, and below which it may get more. */ const FULL = 0.62, FREE = 0.3;
/** Seconds between two steps down, two steps up, and before a size that was too much is tried again (twice as long each time). */ const DOWN = 3, UP = 12, AGAIN = 90;

export class Crowding {
  auto = true;
  /** A performance preset can limit the distant population. Manual settings take precedence. */
  ceiling = AMPLE;
  /** What the visitor chose: 1 is the usual number. */ readonly wish: Record<Crowded, number> = { people: 1, vehicles: 1 };
  /** Times the usual room, in automatic mode. */ room = 1;
  private since = 0; private late = 0; private clock = 0; private lid = AMPLE; private lidAt = 0; private rest = AGAIN;

  /** What is shown for a control: times the usual number. */ level(k: Crowded): number { return this.auto ? Math.min(this.room, this.ceiling) : this.wish[k]; }
  set(k: Crowded, share: number): void { if (this.auto) { this.wish.people = this.wish.vehicles = Math.min(MOST, Math.round(this.level('people') * 10) / 10); this.auto = false; } this.wish[k] = Math.round(Math.min(MOST, Math.max(0, share)) * 100) / 100; }
  /** For the next city (app/onward.ts). */ get known(): object { return structuredClone({ ...this }); } set known(k: object) { Object.assign(this, structuredClone(k)); }
  begin(room: number): void { if (room > 0) this.room = Math.min(AMPLE, Math.max(LEAST, room)); }
  /** For the simulation: how much demand, and how much room. */ get dose(): [number, number, number, number] { return this.auto ? [1, 1, this.level('vehicles'), this.level('people')] : [this.wish.vehicles, this.wish.people, this.wish.vehicles, this.wish.people]; }

  /**
   * One frame: seconds since the last, script time and time between frames in ms, the time a frame should take, and whether the picture itself cannot get any cheaper (`bottom`) or is as good as
   * it is meant to be (`fine`). True when the room has changed.
   */
  update(dt: number, cpu: number, interval: number, goal: number, bottom: boolean, fine: boolean): boolean {
    if (!this.auto || interval > 250) { this.since = 0; return false; } this.clock += dt; this.since += dt; this.late += ((interval > goal * 1.35 ? 1 : 0) - this.late) * Math.min(1, dt * 1.5);
    const behind = this.late > 0.12, busy = cpu > goal * FULL && behind, choked = behind && bottom;
    if ((busy || choked) && this.since > DOWN && this.room > LEAST) { this.lid = Math.min(this.room, this.ceiling) - 0.1; this.lidAt = this.clock + this.rest; this.rest = Math.min(900, this.rest * 2); return this.go(this.lid); }
    if (this.clock > this.lidAt) this.lid = AMPLE;
    if (this.since > UP && this.late < 0.04 && fine && cpu < goal * FREE && this.room < Math.min(this.lid, this.ceiling) - 0.001) return this.go(Math.min(this.lid, this.room + 0.1));
    return false;
  }
  private go(room: number): boolean { this.room = Math.round(Math.min(AMPLE, Math.max(LEAST, room)) * 10) / 10; this.since = 0; return true; }
}
