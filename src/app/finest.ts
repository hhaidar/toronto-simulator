/**
 * Gives the vehicle that the visitor drives its finest shape (src/models/vehicles/finest.ts), and nobody else's. It is built in the background as soon as somebody stands beside one, and
 * until it is there the ordinary near level does. It stays on when they get out, until they are some steps away or drive another one.
 */
import { looksOf, type Own, type Owned } from '../sim/own.ts';
import { VT } from '../sim/types.ts';
import { LEAN } from '../shared/device.ts';
import type { Objects } from '../world/objects.ts';
import type { PackedVehicle } from '../workers/build.ts';
import { buildFinest } from './jobs.ts';

/** Metres from the camera at which it takes over from the ordinary shape, the same length as before for whoever is no longer than so many metres; over how many metres; and the seconds in which it appears once it is ready. */
const REACH = 24, LONG = 9, SOFT = 4, COME = 0.3;

export class Finest {
  private readonly asked = new Set<number>(); private readonly ready = new Set<number>(); private car: Own | null = null; private there = 0; private kind = -1; /** The number it goes by in traffic, once it is back there. */ private like = 0;
  constructor(private readonly obj: Objects, private readonly models: readonly { model: number; v: PackedVehicle }[], private readonly kindOf: (type: number, id: number, tint: number) => number) {}
  /** Somebody might soon drive one of these. */
  want(type: number, id: number, tint: number): void { this.request(this.kindOf(type, looksOf(id), tint)); }
  private request(kind: number): void {
    const m = this.models[kind]; if (LEAN || !m || this.asked.has(kind)) return; this.asked.add(kind);
    buildFinest(m.v.id).then(async (p) => { await this.obj.bring([m.model]); this.obj.refine(m.model, p); this.ready.add(kind); }).catch((err: unknown) => console.warn('the vehicle stays as plain as the others:', err));
  }
  /** Every frame, once the fleet has been written. `slot`: the instance of the vehicle with this number, or -1. */
  update(dt: number, own: Owned, slot: (id: number) => number, cam: { x: number; y: number; z: number }): void {
    const now = own.list.find((o) => o.mine && o.type !== VT.Cyclist); if (now && now !== this.car) { this.car = now; this.there = 0; } const k = this.obj.best;
    if (this.car && !own.list.includes(this.car)) { this.car = null; const i = slot(this.like); if (k.share > 0 && i >= 0) { this.there = k.share; k.slot = i; } else this.there = 0; }
    const o = this.car; if (!o) { if (this.there > 0) { this.there -= dt / COME; k.share = Math.max(0, this.there); k.slot = k.share > 0 ? slot(this.like) : -1; } else k.slot = -1; return; } this.like = looksOf(o.id); const kind = this.kindOf(o.type, this.like, o.tint); this.request(kind); if (kind !== this.kind) { this.kind = kind; this.there = 0; } if (!this.ready.has(kind)) { this.obj.best.slot = -1; return; }
    this.there = Math.min(1, this.there + dt / COME); const reach = REACH * Math.max(1, (2 * o.hl) / LONG), far = Math.hypot(o.x - cam.x, o.y - cam.y, o.z - cam.z); k.share = Math.min(this.there, Math.max(0, (reach - far) / SOFT)); k.slot = k.share > 0 ? slot(o.id) : -1;
  }
}
