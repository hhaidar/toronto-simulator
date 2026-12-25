/**
 * Doors that stand open for somebody (sim/entries.ts), as the city shows them. The leaves swing in the shader of the shop fronts (front.wgsl). The wall of a house is a plane, so
 * whoever is behind it, in the entrance or just inside, is drawn a second time together with the guests of the shop (world/guests.ts), in the pose they have on the street.
 */
import type * as pc from 'playcanvas';
import { upload } from '../render/gpu.ts';
import { DOORS_IN_USE, gentle, type Entries } from '../sim/entries.ts';
import { PARCELS } from '../sim/types.ts';
import type { Crowd } from './crowd.ts';
import { SHOP_BYTES, type PlacedShop } from './fronts.ts';
import type { Guests, Visitor } from './guests.ts';
import type { Rooms } from './rooms.ts';

/** Metres behind the leaf between which somebody inside fades from view. */
const FADE = [1.2, 2.1] as const;
/** Bytes of the list of doors in use: for each how far its two leaves have swung in, now and in the last frame. */
export const DOOR_BYTES = DOORS_IN_USE * 16;

export class Doorways {
  /** The front that belongs to each door. */ private readonly front: Int32Array; /** Fronts whose doors are in use, with their leaves in the last frame. */ private open = new Map<number, [number, number]>(); private readonly f = new Float32Array(DOOR_BYTES / 4); private readonly at = [0, 0, 0, 0];
  /** `list` = `doorsNow` in front.wgsl. */
  constructor(private readonly entries: Entries, placed: readonly PlacedShop[], records: ArrayBuffer, private readonly rooms: Rooms, private readonly guests: Guests | null, private readonly list: pc.StorageBuffer, private readonly umbrellas: { shutAt(id: number, out: number[]): boolean } | null) {
    const u = new Uint32Array(records), at = new Map(placed.map((p, k) => [p.i, k])); this.front = Int32Array.from(entries.doors.shop, (i) => at.get(i) ?? -1);
    this.front.forEach((k, d) => { if (k < 0) { entries.lose(d); return; } const g = u[(k * SHOP_BYTES) / 4 + 13]!; entries.deep[d] = ((g >>> 16) & 15) * 0.02 + ((g >>> 20) & 15) * 0.1; }); // (`grid` in front.wgsl)
  }
  /** After the crowd, before rooms and guests. */
  update(crowd: Crowd | null): void {
    const E = this.entries, now = new Map<number, [number, number]>(); for (let k = 0; k < E.n; k++) { const q = this.front[E.door[k]!]!; if (q < 0) continue; const a = gentle(E.left[k]!), b = gentle(E.right[k]!), was = this.open.get(q) ?? [a, b]; now.set(q, [a, b]); this.f.set([a, b, was[0], was[1]], k * 4); this.rooms.door(q, k + 1); }
    for (const q of this.open.keys()) if (!now.has(q)) this.rooms.door(q, 0); this.open = now; if (E.n) upload(this.list, this.f, 0, E.n * 4); if (!crowd || !this.guests) return;
    const o = E.doors, l: Visitor[] = [], B = crowd.parcels; for (let k = 0; k < E.people; k++) {
      const d = E.at[k]!, shop = this.front[d]!, q = shop < 0 ? null : crowd.twin(E.who[k]!); if (!q) continue; const behind = -((q.now[0]! - o.x[d]!) * o.nx[d]! + (q.now[2]! - o.z[d]!) * o.nz[d]!), t = Math.min(1, Math.max(0, (behind - E.deep[d]! - FADE[0]) / (FADE[1] - FADE[0]))), fade = 1 - t * t * (3 - 2 * t); if (behind < -0.75 || fade < 0.02) continue;
      let box: Visitor['box'] = null; for (let m = 0; m < B.n; m++) if (B.id[m] === E.who[k]) { const [w, h, r] = PARCELS[B.kind[m]!]!; box = { x: B.at[m * 5]!, y: B.at[m * 5 + 1]!, z: B.at[m * 5 + 2]!, yaw: B.at[m * 5 + 3]!, w, h, d: r, tint: B.tint[m]! }; }
      const u = this.at; if (!box && this.umbrellas?.shutAt(E.who[k]!, u)) box = { x: u[0]!, y: u[1]!, z: u[2]!, yaw: q.now[3]!, w: 0.055, h: 0.48, d: 0.055, tint: u[3]! | 0x1000000 }; // (no tape on that one)
      l.push({ ...q, shop, fade, box });
    }
    this.guests.visit(l, crowd.skins);
  }
}
