/** Paper bags with groceries in the left hand of some of those who walk near a supermarket: most of those who come out of its door, one in five of the others. */
import { Geo } from '../core/geo.ts';
import { defineMaterial } from '../core/materials.ts';
import type { BuildingsFile } from '../shared/city-types.ts';
import { ACT, PFLAG, type PedState } from '../sim/types.ts';
import type { Crowd } from '../world/crowd.ts';
import type { Objects } from '../world/objects.ts';

/** How many there can be at once; how far around a store people carry them home, how close to it the camera has to be, and how near the door somebody appears who comes out of it. */
export const GROCERY_SLOTS = 14; const HOME = 130, SEEN = 190, DOOR = 7;
const STORE = /loblaws|^metro$|longo|farm boy|sobeys|no frills|freshco|city market|t&t|h mart|eataly/i;
const kraft = defineMaterial('grocery.bag', { color: [1, 1, 1], rough: 0.92, tint: true, noSnow: true }), rope = defineMaterial('grocery.rope', { color: [0.5, 0.38, 0.24], rough: 0.9, noSnow: true }), shade = defineMaterial('grocery.inside', { color: [0.2, 0.14, 0.08], rough: 0.95, noSnow: true });
const green = defineMaterial('grocery.green', { color: [0.16, 0.33, 0.09], rough: 0.8, noSnow: true }), crust = defineMaterial('grocery.bread', { color: [0.55, 0.3, 0.11], rough: 0.8, noSnow: true });
const W = 0.3, H = 0.33, D = 0.16, TOP = -0.1;
/** Origin in the fist, the wide side along the way one walks: an open bag that hangs from two handles, leaves and a loaf looking out of it. */
export function groceryModel(): Geo[] {
  return [0, 1].map((lod) => {
    const g = new Geo(), y0 = TOP - H, y = TOP - H / 2; g.use(kraft).box(0, y, 0, D, H, W, 'Y'); g.use(shade).box(0, TOP - 0.004, 0, D - 0.006, 0.006, W - 0.006); g.use(green).box(0.02, TOP + 0.03, 0.07, 0.07, 0.07, 0.09, 'Y'); g.use(crust); if (lod) g.box(-0.02, TOP + 0.07, -0.08, 0.055, 0.16, 0.055, 'Y'); else g.cylinder([-0.02, TOP - 0.02, -0.07], [-0.025, TOP + 0.15, -0.115], 0.032, 0.024, 9);
    if (lod) return g; g.use(rope); for (const s of [-1, 1]) g.tube([[s * (D / 2 - 0.004), TOP - 0.02, -0.055], [s * 0.03, -0.03, -0.045], [0, -0.004, -0.02], [0, -0.004, 0.02], [s * 0.03, -0.03, 0.045], [s * (D / 2 - 0.004), TOP - 0.02, 0.055]], 0.0032, 5);
    // the folds down its narrow sides, leaves
    g.use(shade); for (const s of [-1, 1]) g.box(0, y0 + H * 0.56, s * (W / 2 + 0.0006), 0.003, H * 0.86, 0.001, s < 0 ? 'xXyYZ' : 'xXyYz'); g.use(green); for (let i = 0; i < 7; i++) { const a = i * 2.4, c = Math.cos(a) * 0.05, q = Math.sin(a) * 0.05; g.quad2([0.02 - q * 0.4, TOP, 0.07 + c * 0.4], [0.02 + q * 0.4, TOP, 0.07 - c * 0.4], [0.02 + c + q * 0.5, TOP + 0.1 + (i % 3) * 0.02, 0.07 + q - c * 0.5], [0.02 + c - q * 0.5, TOP + 0.1 + (i % 3) * 0.02, 0.07 + q + c * 0.5]); } return g;
  });
}
/** Kraft brown most often, white, green (sRGB, 0xBBGGRR). */
const COLOURS = [0x6f9cc2, 0x7aa5c8, 0x6896bb, 0xe6ebee, 0x7aa5c8, 0x4b7a3a];
/** Doors of the supermarkets: x, z one after the other. */
export function groceryDoors(b: BuildingsFile): number[] {
  return b.shops.flatMap((s) => { if (!STORE.test(s.name)) return []; const r = b.buildings[s.b]!.outer, n = r.length, i = s.e * 2, x = r[i]!, z = r[i + 1]!, dx = r[(i + 2) % n]! - x, dz = r[(i + 3) % n]! - z, t = (s.u0 + s.u1) / 2 / Math.hypot(dx, dz); return [x + dx * t, z + dz * t]; });
}
/** What keeps the left hand busy or hangs there already. */
const BUSY = PFLAG.Dog | PFLAG.Case | PFLAG.Umbrella | PFLAG.Smoke, FREE = new Set<number>([ACT.Walk, ACT.Idle, ACT.Wait]);

export class Groceries {
  /** Who has one: decided when they are first seen, so that none appears or vanishes in a hand. */ private readonly has = new Map<number, boolean>(); private readonly was = new Map<number, [number, number, number]>(); private readonly at: [number, number, number] = [0, 0, 0]; private shown = 0;
  constructor(private readonly obj: Objects, private readonly model: number, private readonly first: number, private readonly doors: readonly number[]) {}
  private near(x: number, z: number, r: number): boolean { const d = this.doors; for (let i = 0; i < d.length; i += 2) { const a = d[i]! - x, b = d[i + 1]! - z; if (a * a + b * b < r * r) return true; } return false; }
  update(s: PedState | null, crowd: Crowd, cam: { x: number; y: number; z: number }): void {
    let n = 0; if (s && this.near(cam.x, cam.z, SEEN)) {
      const f = this.obj.floats, u = this.obj.uints, at = this.at; if (this.has.size > 3000) { const here = new Set<number>(); for (let i = 0; i < s.count; i++) here.add(s.id[i]!); for (const id of this.has.keys()) if (!here.has(id)) { this.has.delete(id); this.was.delete(id); } }
      for (let i = 0; i < s.count && n < GROCERY_SLOTS; i++) {
        const id = s.id[i]!; let own = this.has.get(id); if (own === undefined) { const x = s.x[i]!, z = s.z[i]!, k = (id * 0.61803) % 1; own = !(s.flags[i]! & BUSY) && (this.near(x, z, DOOR) ? k < 0.75 : k < 0.2 && this.near(x, z, HOME)) && !crowd.tagsOf(i).includes('child'); this.has.set(id, own); }
        if (!own || s.flags[i]! & BUSY || !FREE.has(s.action[i]!)) continue; const dx = s.x[i]! - cam.x, dz = s.z[i]! - cam.z; if (dx * dx + dz * dz > 6400 || !crowd.grip(i, 'leftHand', at)) continue;
        const yaw = s.yaw[i]!, x = at[0] - Math.cos(yaw) * 0.05, y = at[1], z = at[2] + Math.sin(yaw) * 0.05, w = this.was.get(id), same = w && Math.abs(w[0] - x) + Math.abs(w[1] - y) + Math.abs(w[2] - z) < 0.5, o = (this.first + n++) * 16;
        f[o] = x; f[o + 1] = y; f[o + 2] = z; f[o + 3] = f[o + 7] = yaw; f[o + 4] = same ? w[0] : x; f[o + 5] = same ? w[1] : y; f[o + 6] = same ? w[2] : z; f[o + 8] = f[o + 9] = 1; f[o + 10] = f[o + 11] = 0; u[o + 12] = COLOURS[id % COLOURS.length]!; u[o + 13] = 0; f[o + 14] = (id * 0.381966) % 1; f[o + 15] = 0; if (w) { w[0] = x; w[1] = y; w[2] = z; } else this.was.set(id, [x, y, z]);
      }
    }
    if (n || this.shown) this.obj.setDynamic(this.model, this.first, n); this.shown = n;
  }
}
