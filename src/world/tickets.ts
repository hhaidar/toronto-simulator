/**
 * Yellow parking tickets under the wipers of a few parked cars. Rare; more of them on the main streets in the rush hours, when nobody may stand there, and on the
 * side streets in the small hours. Whether a car has one is settled out of sight, when it comes near, so that no ticket turns up before anybody's eyes.
 */
import { BLADE, ticketModel } from '../models/vehicles/ticket.ts';
import { VEHICLE_IDS } from '../models/vehicles/index.ts';
import type { StreetsFile } from '../shared/city-types.ts';
import type { VehicleState } from '../sim/types.ts';
import { Buckets, hash2 } from '../sim/util.ts';
import type { Objects } from './objects.ts';

/** Slots per kind of slip; metres up to which they are drawn; metres at which it is settled, and at which that is forgotten again. */
const SLOTS = 8, SEEN = 42, SETTLE = 75, FORGET = 130;
/** Ids of parked cars have this bit (src/sim/parked.ts), the place itself is in the others. */
const PARKED = 0x80000000;

/** Of so many parked cars one has a ticket. */
export function odds(main: boolean, hour: number): number { return main ? ((hour >= 7 && hour < 10) || (hour >= 15 && hour < 19) ? 1 / 16 : 1 / 60) : hour >= 2 && hour < 7 ? 1 / 35 : 1 / 80; }

export class Tickets {
  /** By place: how many slips; which kind the first one is. */ private readonly has = new Map<number, number>();
  private readonly model: number[]; private readonly first: number[]; private readonly main: Buckets; private readonly mx: Float32Array; private readonly mz: Float32Array;
  private readonly blade = VEHICLE_IDS.map((id) => BLADE[id]); private wait = 0; private lx = Infinity; private lz = Infinity;

  constructor(private readonly obj: Objects, streets: StreetsFile) {
    this.model = [ticketModel(false, 0.11), ticketModel(true, -0.07)].map((g, i) => obj.addModel(`ticket.${i}`, g, { lodDist: [6], maxDist: SEEN, shadow: 0 })); this.first = this.model.map(() => obj.reserve(SLOTS));
    const X: number[] = [], Z: number[] = []; for (const e of streets.edges) if (!e.elev && (e.cls === 'primary' || e.cls === 'secondary')) for (let i = 2; i < e.pts.length; i += 2) { const ax = e.pts[i - 2]!, az = e.pts[i - 1]!, dx = e.pts[i]! - ax, dz = e.pts[i + 1]! - az, n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 5)); for (let k = 0; k <= n; k++) { X.push(ax + (dx * k) / n); Z.push(az + (dz * k) / n); } }
    this.mx = Float32Array.from(X); this.mz = Float32Array.from(Z); this.main = new Buckets(X, Z, X.length, 12);
  }
  /** Tickets on the car at this place: 0, 1 or, rarely, 2. */
  settle(place: number, x: number, z: number, hour: number): number { const main = this.main.some(x, z, 11, (k) => (this.mx[k]! - x) ** 2 + (this.mz[k]! - z) ** 2 < 121); return hash2(place, 7301) < odds(main, hour) ? (hash2(place, 7302) < 0.12 ? 2 : 1) : 0; }

  update(v: VehicleState, cam: { x: number; y: number; z: number }, hour: number, dt: number): void {
    const moved = Math.hypot(cam.x - this.lx, cam.z - this.lz); if ((this.wait -= dt) > 0 && moved < 6) return; this.wait = 0.25; this.lx = cam.x; this.lz = cam.z;
    const f = this.obj.floats, u = this.obj.uints, n = [0, 0];
    for (let i = 0; i < v.count; i++) {
      const id = v.id[i]!; if (id < PARKED) continue; const x = v.x[i]!, z = v.z[i]!, d = Math.hypot(x - cam.x, z - cam.z), place = id - PARKED;
      if (d > SETTLE) { if (d > FORGET) this.has.delete(place); continue; } const at = this.blade[v.type[i]!]; if (!at) continue;
      let k = this.has.get(place); if (k === undefined) this.has.set(place, (k = this.settle(place, x, z, hour))); if (!k || d > SEEN + 4) continue;
      const kind = hash2(place, 7303) < 0.45 ? 1 : 0, yaw = v.yaw[i]!, p = v.pitch[i]!, sy = Math.sin(yaw), cy = Math.cos(yaw), sp = Math.sin(p), cp = Math.cos(p);
      for (let j = 0; j < k; j++) { // the second one beside the first, under the same blade
        const w = kind ^ j, m = n[w]!; if (m >= SLOTS) continue; n[w] = m + 1; const lx = at[0] + (j ? 0.085 : 0) + (hash2(place, 7304) - 0.5) * 0.08, ly = at[1] + (j ? 0.004 : 0), lz = at[2], y = cp * ly - sp * lz, q = sp * ly + cp * lz, o = (this.first[w]! + m) * 16;
        f[o] = f[o + 4] = x + cy * lx + sy * q; f[o + 1] = f[o + 5] = v.y[i]! + y; f[o + 2] = f[o + 6] = z - sy * lx + cy * q; f[o + 3] = f[o + 7] = yaw; f[o + 8] = f[o + 9] = 1; f[o + 10] = p - at[3]; f[o + 11] = 0; u[o + 12] = 0xffffff; u[o + 13] = 0; f[o + 14] = 0; f[o + 15] = 0;
      }
    }
    for (const w of [0, 1]) this.obj.setDynamic(this.model[w]!, this.first[w]!, n[w]!);
  }
}
