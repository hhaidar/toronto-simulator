/**
 * Snow on hats, hair and shoulders. Only while it falls does anybody get some, each at their own pace, and under a roof, a bridge or an umbrella it is gone after a few seconds:
 * people are warm and brush it off. What lies on the ground does not matter here. dusting.wgsl draws it.
 */
import type { BuildingRec, StreetsFile } from '../shared/city-types.ts';
import { PFLAG } from '../sim/types.ts';
import { belowDecks } from './overhead.ts';
import { inRing } from './rings.ts';

/** Steps of the amount, which travels in front of the point of `Ped.tb`. */ const STEPS = 63, CELL = 12;
interface Folk { y: ArrayLike<number>; x: ArrayLike<number>; z: ArrayLike<number>; flags: ArrayLike<number> }

export class Dusting {
  /** How hard it snows, 0..1. */ snow = 0;
  private readonly on = new Map<number, number>(); private readonly roofs = new Map<number, ArrayLike<number>[]>(); private decks: (x: number, z: number) => boolean = () => false;
  /** What people can stand under: storeys and canopies that stick out over the sidewalk, bridges, shelters at the stops. */
  cover(buildings: readonly BuildingRec[], streets: StreetsFile): void {
    const add = (ring: ArrayLike<number>) => { let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9; for (let i = 0; i < ring.length; i += 2) { x0 = Math.min(x0, ring[i]!); x1 = Math.max(x1, ring[i]!); z0 = Math.min(z0, ring[i + 1]!); z1 = Math.max(z1, ring[i + 1]!); } for (let a = Math.floor(x0 / CELL); a <= Math.floor(x1 / CELL); a++) for (let b = Math.floor(z0 / CELL); b <= Math.floor(z1 / CELL); b++) { const k = a * 65536 + b, l = this.roofs.get(k); if (l) l.push(ring); else this.roofs.set(k, [ring]); } };
    this.decks = belowDecks(streets); for (const b of buildings) if (b.y0 > 2 && b.y0 < 40) add(b.outer);
    for (const [kind, x, z, yaw] of streets.furniture) if (kind === 'transit_shelter') { const c = Math.cos(yaw), s = Math.sin(yaw); add([[-2.6, -0.9], [2.6, -0.9], [2.6, 0.9], [-2.6, 0.9]].flatMap(([u, v]) => [x + c * u! + s * v!, z - s * u! + c * v!])); }
  }
  covered(x: number, z: number): boolean { const l = this.roofs.get(Math.floor(x / CELL) * 65536 + Math.floor(z / CELL)); return (!!l && l.some((r) => inRing(r, x, z))) || this.decks(x, z); }
  /** What lies on somebody now, as a whole number from 0 to 63. `fresh`: they have just come into the picture and have been outside for a while. */
  of(s: Folk, i: number, id: number, dt: number, fresh: boolean): number {
    let q = this.on.get(id) ?? 0; if (this.snow < 0.02 && !q) return 0; const own = ((Math.imul(id + 7, 2654435761) >>> 0) / 4294967296), most = Math.min(1, 0.3 + this.snow) * (0.2 + 0.8 * own), dry = this.snow < 0.02 || (s.flags[i]! & PFLAG.Umbrella) !== 0 || s.y[i]! < -0.5 || this.covered(s.x[i]!, s.z[i]!);
    if (dry) q = fresh ? 0 : Math.max(0, q - dt / 5); else if (fresh && !q) q = most * ((own * 7.3) % 1); else q += (most - q) * (1 - Math.exp((-dt * (0.3 + this.snow)) / 45));
    if (q > 0) this.on.set(id, q); else this.on.delete(id); if (this.on.size > 5000) this.on.clear(); return Math.round(q * STEPS);
  }
}
