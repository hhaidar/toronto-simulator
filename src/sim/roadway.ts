/**
 * Walking in the road. In the lanes where shop stands beside shop (side.ts), hardly a car comes through by day, and about one in seven walks in the roadway, near its edge. They step
 * up to the sidewalk again when a car comes, where something stands at the kerb, and before the corner. How they get there and back: Peds.roam(); drivers see them as they see the visitor.
 */
import type { Ctx } from './ctx.ts';
import { LANE } from './lanes.ts';
import type { Kerb } from './kerb.ts';
import type { Traffic } from './traffic.ts';
import { DIMS, VT } from './types.ts';
import type { Walk } from './walk.ts';
import { at24 } from './demand.ts';
import { clamp01, hypot } from './util.ts';

/** From where the asphalt starts: the line closest to the kerb, how much further out others walk, and how far out somebody may be who steps aside there. */ export const NEAR = 0.55, OUT = 1.35, EDGE = 2.6;
/** How many of those who walk there like the road better than the sidewalk, by the hour. */
const FOND = [0.12, 0.12, 0.1, 0.08, 0.06, 0.06, 0.08, 0.1, 0.18, 0.28, 0.4, 0.48, 0.52, 0.52, 0.52, 0.52, 0.52, 0.52, 0.5, 0.32, 0.18, 0.15, 0.14, 0.13] as const;
const CARS = 64;

export class Roadway {
  /** Per edge of the walk graph: on which side of a→b the road lies, 1 right, -1 left, 0 where nobody walks in it; and how far from the line its asphalt starts. */ readonly side: Int8Array; readonly at: Float32Array;
  /** Whatever drives there or stands at the kerb: front bumper, direction, speed, length, room to either side. */ private readonly car = new Float32Array(CARS * 7); private n = 0;
  /** Per lane: can whoever drives there come past such a place? */ private readonly watch: Uint8Array; /** Share of the walkers who do now. */ now = 0;

  /** `parked`: cars that never move. */
  constructor(private readonly w: Walk, private readonly tr: Traffic, private readonly kerb: Kerb | null, parked: { x: ArrayLike<number>; z: ArrayLike<number> }) {
    this.side = new Int8Array(w.nE); this.at = new Float32Array(w.nE); const E = w.s.edges, road = w.net.road, shops = tr.side.shops, spots = new Set<number>(), cell = (x: number, z: number): number => Math.floor(x / 16) * 8192 + Math.floor(z / 16);
    E.forEach((s, k) => {
      if (shops[k]! <= 0.5) return; const p = s.pts, far = s.width / 2 + 7; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let i = 0; i < p.length; i += 2) { x0 = Math.min(x0, p[i]! - far); x1 = Math.max(x1, p[i]! + far); z0 = Math.min(z0, p[i + 1]! - far); z1 = Math.max(z1, p[i + 1]! + far); }
      for (let e = 0; e < w.nE; e++) {
        const a = w.A[e]!, b = w.B[e]!, mx = (w.X[a]! + w.X[b]!) / 2, mz = (w.Z[a]! + w.Z[b]!) / 2; if (mx < x0 || mx > x1 || mz < z0 || mz > z1) continue; const side = w.kerb[e]!; if (!side || this.side[e] || w.shut[e] || w.cross[e]! >= 0 || w.len[e]! < 2) continue; const ux = w.ux[e]!, uz = w.uz[e]!, L = w.len[e]!, X = w.X[a]!, Z = w.Z[a]!; let beside = false;
        for (let i = 2; i < p.length && !beside; i += 2) { const ax = p[i - 2]!, az = p[i - 1]!, l = hypot(p[i]! - ax, p[i + 1]! - az) || 1, vx = (p[i]! - ax) / l, vz = (p[i + 1]! - az) / l, t = (mx - ax) * vx + (mz - az) * vz, d = -(mx - ax) * vz + (mz - az) * vx; beside = t > 0 && t < l && Math.abs(d) < far && Math.abs(vx * ux + vz * uz) > 0.93 && (d * vz * -uz - d * vx * ux) * side > 0; }
        if (!beside) continue; let at = 0, ok = true;
        for (let q = Math.min(1, L / 2); q <= Math.max(L - 1, L / 2) && ok; q += 0.5) { const on = (o: number): boolean => road.at(X + ux * q - uz * o * side, Z + uz * q + ux * o * side); let o = 0.25; while (o < 5 && !(on(o) && on(o + 0.5))) o += 0.25; at = Math.max(at, o); ok = o < 5; }
        for (let q = Math.min(1, L / 2); q <= Math.max(L - 1, L / 2) && ok; q += 0.5) for (let o = at + 0.25; o < at + EDGE && ok; o += 0.5) ok = road.at(X + ux * q - uz * o * side, Z + uz * q + ux * o * side);
        if (ok) for (let i = 0; i < parked.x.length; i++) { const dx = parked.x[i]! - X, dz = parked.z[i]! - Z, t = dx * ux + dz * uz; if (t > -3 && t < L + 3 && Math.abs((-dx * uz + dz * ux) * side - at - 1.2) < 2.2) { ok = false; break; } }
        if (ok) { this.side[e] = side; this.at[e] = at; for (const t of [0, L / 2, L]) spots.add(cell(X + ux * t, Z + uz * t)); }
      }
    });
    const n = w.net; this.watch = Uint8Array.from({ length: n.n }, (_, l) => { if (n.kind[l] === LANE) return +(shops[n.edge[l]!]! > 0.5); const k = n.p0[l]! + (n.pn[l]! >> 1), x = n.X[k]!, z = n.Z[k]!; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) if (spots.has(cell(x + a * 16, z + b * 16))) return 1; return 0; });
  }
  /** Is x, z on the part of the road that belongs to edge e? */
  holds(e: number, x: number, z: number): boolean {
    const w = this.w, side = this.side[e]!; if (!side) return false; const a = w.A[e]!, dx = x - w.X[a]!, dz = z - w.Z[a]!, s = dx * w.ux[e]! + dz * w.uz[e]!, l = (-dx * w.uz[e]! + dz * w.ux[e]!) * side; return l > this.at[e]! - 1 && l < this.at[e]! + EDGE + 0.5 && s > -1.5 && s < w.len[e]! + 1.5;
  }
  private put(x: number, z: number, yaw: number, v: number, long: number, half: number): void { const o = this.n++ * 7, q = this.car; q[o] = x; q[o + 1] = z; q[o + 2] = -Math.sin(yaw); q[o + 3] = -Math.cos(yaw); q[o + 4] = v; q[o + 5] = long; q[o + 6] = half; }
  /** Once per step, before anybody walks: who drives in these lanes, and who stands there. */
  look(c: Ctx): void {
    this.now = at24(FOND, c.hour) * clamp01(1 - 2.2 * c.rain) * clamp01(1 - c.storm); this.n = 0; const T = this.tr;
    for (let v = 0; v < T.hi && this.n < CARS; v++) {
      if (T.alive[v] && this.watch[T.el[v]!]) this.put(T.fx[v]!, T.fz[v]!, T.yaw[v]!, T.vel[v]!, T.len[v]!, T.wid[v]! / 2 + (T.type[v] === VT.Cyclist ? 0.7 : 1));
    }
    const K = this.kerb; if (K) for (let k = 0; k < K.n && this.n < CARS; k++) {
      if (!this.watch[K.bays.el[K.bay[k]!]!]) continue; const d = DIMS[K.type[k]!]!, y = K.yaw[k]!; this.put(K.x[k]! - (Math.sin(y) * d.length) / 2, K.z[k]! - (Math.cos(y) * d.length) / 2, y, Math.max(0, K.v[k]!), d.length, d.width / 2 + 0.8);
    }
  }
  /** Does a car come this way within the next seconds, or stand here? `more`: room for company at one's side. */
  comes(x: number, z: number, more = 0): boolean {
    const q = this.car; for (let o = 0; o < this.n * 7; o += 7) { const dx = x - q[o]!, dz = z - q[o + 1]!, a = dx * q[o + 2]! + dz * q[o + 3]!; if (a > -q[o + 5]! - 1.5 && a < 8 + 5.5 * q[o + 4]! && Math.abs(-dx * q[o + 3]! + dz * q[o + 2]!) < q[o + 6]! + more + 0.02 * Math.max(0, a)) return true; } return false;
  }
}
