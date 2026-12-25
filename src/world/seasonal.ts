/**
 * Pieces of a landmark that are only there in winter (`winter` in models/landmarks/types.ts): for the rest of the year they lie deep under the ground, out of sight and out of the way.
 */
import type { Collider } from '../app/collide.ts';
import { wintertime } from '../models/landmarks/stackt-plan.ts';
import type { Objects } from './objects.ts';

const DEEP = -80;
export class Seasonal {
  private readonly slots: [slot: number, y: number][] = []; private readonly walls: [from: [number, number], to: [number, number]][] = []; private up = true;
  constructor(private readonly obj: Objects, private readonly collider: Collider) {}
  /** One piece in its place, x, z and turn in the world, with what it puts in people's way. */
  add(slot: number, x: number, y: number, z: number, yaw: number, bump: readonly (readonly [number, number, number])[] = []): void {
    this.slots.push([slot, y]); if (!bump.length) return; const from = this.collider.mark(), c = Math.cos(yaw), s = Math.sin(yaw); for (const [a, b, r] of bump) this.collider.circle(x + a * c + b * s, z - a * s + b * c, r); this.walls.push([from, this.collider.mark()]);
  }
  update(day: number): void {
    const up = wintertime(day); if (up === this.up) return; this.up = up; const f = this.obj.floats; for (const [slot, y] of this.slots) { f[slot * 16 + 1] = f[slot * 16 + 5] = up ? y : DEEP; this.obj.poke(slot); } for (const [a, b] of this.walls) this.collider.stow(a, b, !up);
  }
}
