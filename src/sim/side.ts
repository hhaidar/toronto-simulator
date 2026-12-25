/**
 * Side streets. No truck drives through them and only a few vans do; whatever is delivered there comes by van and stands at the kerb. Those with shop beside shop, like the
 * lanes of Kensington Market, are calmer still: vans bring things in the morning, and by day a few cars crawl through between the people.
 */
import type { StreetsFile } from '../shared/city-types.ts';
import { at24 } from './demand.ts';
import type { Doors } from './doors.ts';
import { F, LANE, type Net } from './lanes.ts';
import { VT } from './types.ts';
import { clamp01, lerp, polyLength } from './util.ts';

/** Vans, next to other streets. */ const VANS = 1 / 3;
/** Doors of shops along 100 m, both sides together, from which on a side street is a lane of shops, and at which it is one through and through. */
const SOME = 8, MANY = 12;
/** Metres a second in a side street and in such a lane; how many cars turn in or start there by the hour, next to other side streets; when things are delivered. */
const FREE = 8.3, CRAWL = 4.4, THROUGH = [0.4, 0.4, 0.4, 0.4, 0.4, 0.45, 0.45, 0.4, 0.3, 0.24, 0.18, 0.12, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1, 0.12, 0.15, 0.2, 0.3, 0.4] as const, GOODS = [0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 0.8, 0.35, 0.1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] as const;

export class SideStreets {
  /** By number of the edge: 1 for a side street. */ readonly edge: Uint8Array; /** 0 to 1: how much it is a lane of shops. */ readonly shops: Float32Array;
  /** By number of the edge: 1 where nobody drives for the time being (fairdays.ts). */ closed: Uint8Array | null = null;
  private through = 1; private goods = 0;
  constructor(private readonly net: Net) { const E = net.streets.edges; this.edge = Uint8Array.from(E, (e) => +(e.cls === 'residential' && !e.elev)); this.shops = new Float32Array(E.length); }
  /** Counts the doors along every side street and slows down the lanes of shops. */
  learn(streets: StreetsFile, D: Doors): void {
    streets.edges.forEach((e, k) => {
      const L = polyLength(e.pts); if (!this.edge[k] || L < 30) return; const p = e.pts, r = e.width / 2 + 9; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9, n = 0; for (let i = 0; i < p.length; i += 2) { x0 = Math.min(x0, p[i]! - r); x1 = Math.max(x1, p[i]! + r); z0 = Math.min(z0, p[i + 1]! - r); z1 = Math.max(z1, p[i + 1]! + r); }
      for (let d = 0; d < D.n; d++) {
        const x = D.x[d]!, z = D.z[d]!; if (x < x0 || x > x1 || z < z0 || z > z1) continue;
        for (let i = 2; i < p.length; i += 2) { // it lies beside this piece, and looks at it
          const ax = p[i - 2]!, az = p[i - 1]!, l = Math.hypot(p[i]! - ax, p[i + 1]! - az) || 1, ux = (p[i]! - ax) / l, uz = (p[i + 1]! - az) / l, t = (x - ax) * ux + (z - az) * uz; if (t < 0 || t > l || Math.abs((x - ax) * uz - (z - az) * ux) > r || Math.abs(D.nx[d]! * ux + D.nz[d]! * uz) > 0.6) continue; n++; break;
        }
      }
      this.shops[k] = clamp01(((100 * n) / L - SOME) / (MANY - SOME));
    });
    const N = this.net; for (let l = 0; l < N.n; l++) if (N.kind[l] === LANE && !(N.flag[l]! & F.Bike) && this.shops[N.edge[l]!]! > 0) N.limit[l] = Math.min(N.limit[l]!, lerp(FREE, CRAWL, this.shops[N.edge[l]!]!));
  }
  tick(hour: number): void { this.through = at24(THROUGH, hour); this.goods = at24(GOODS, hour); }
  /** How many cars drive on edge e, next to what its class says. */
  share(e: number): number { return this.closed?.[e] ? 0 : lerp(1, this.through, this.shops[e]!); }
  private vans(e: number): number { return lerp(VANS, 1, this.shops[e]! * this.goods); }
  /** Weight of turning into edge e for such a vehicle. */
  pull(e: number, type: number): number { return this.closed?.[e] ? 1e-6 : !this.edge[e] || type === VT.Cyclist || type === VT.Police || type === VT.Ambulance || type === VT.Bus ? 1 : type === VT.BoxTruck ? 0 : type === VT.Van ? this.vans(e) : this.share(e); }
  /** What starts on edge e instead of this; `r` uniform 0..1. */
  kind(e: number, type: number, r: number): number { return !this.edge[e] ? type : type === VT.BoxTruck || (type === VT.Van && r > this.vans(e)) ? VT.Hatch : type; }
  /** Can something be delivered on edge e now: 0 no, 1 by van only, 2 by truck as well. */
  goodsAt(e: number): 0 | 1 | 2 { return !this.edge[e] ? 2 : this.shops[e]! > 0.5 && this.goods < 0.3 ? 0 : 1; }
}
