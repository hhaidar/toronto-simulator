/**
 * How the small birds of wildlife.ts get from one place to another through the air. A path is laid when a bird takes off: a steep climb, a bow,
 * a long descent and a flare just above the ground. It is looked over for walls first, and then flown at the speed a bird can have at each point
 * of it. One row of numbers per bird, nothing allocates.
 */
import { clamp, hypot, wrap, yawOf } from './util.ts';

/** What stands in the way of a bird. */
export interface Air {
  /** Does something solid stand on the ground there? */ wall(x: number, z: number): boolean;
  /** Anything at all on the ground there, a bench or a tub as well: only matters where a bird is as low as that. */ thing(x: number, z: number): boolean;
  /** Height of whatever covers the place, roofs, bridges and canopies included, 0 in the open. */ top(x: number, z: number): number;
  /** A parasol? Its cloth hangs between two and three and a half metres up. */ shade(x: number, z: number): boolean;
  /** The crown of a tree? Birds can, but would rather not. */ leaf(x: number, z: number): boolean;
}
/** How a kind flies: speed over ground (m/s) at the start, at its best and on landing, how hard it speeds up and brakes, and how steeply it climbs and comes down (metres until it is most of the way up; slope). */
export interface Style { v0: number; v: number; v1: number; push: number; brake: number; climb: number; sink: number }
/** The way a whole flock goes: directions (yaw) of leaving and of arriving, how far each of them holds as a share of the distance, height above the street, and whether it has to stay low under a bridge. */
export interface Course { out: number; into: number; k0: number; k1: number; high: number; low: boolean }

/** Points per path. */ const N = 30, G = 9.81;
/** How far they keep from walls in the air, to every corner (m). */ const BERTH = 0.75;
/** Below something: never higher than this above the street. */ const UNDER = 2.7;

const curve = (a: number, b: number, c: number, d: number, t: number): number => b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
const slope = (a: number, b: number, c: number, d: number, t: number): number => 0.5 * (c - a + 2 * t * (2 * a - 5 * b + 4 * c - d) + 3 * t * t * (3 * (b - c) + d - a));

export class Flights {
  private readonly px: Float32Array; private readonly py: Float32Array; private readonly pz: Float32Array; /** metres from the start */ private readonly pl: Float32Array;
  /** metres flown, and in all */ readonly s: Float32Array; readonly all: Float32Array; readonly v: Float32Array; private readonly at: Uint8Array;
  /** Where the bird is after `fly`: place, yaw, slope of the path and bank. */ x = 0; y = 0; z = 0; yaw = 0; nose = 0; bank = 0;

  constructor(slots: number, private readonly air: Air) { const f = (n = slots): Float32Array => new Float32Array(n), n = (slots + 1) * N; this.px = f(n); this.py = f(n); this.pz = f(n); this.pl = f(n); this.s = f(); this.all = f(slots + 1); this.v = f(); this.at = new Uint8Array(slots); this.spare = slots; }
  /** The row in which courses are only tried out. */ readonly spare: number;

  /** Lays the path of bird `i`. Returns how much of it goes through leaves (0..1), or -1 if a wall is in the way. */
  lay(i: number, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, c: Course, st: Style): number {
    const o = i * N, L = Math.max(0.5, hypot(x1 - x0, z1 - z0)), ax = x0 - Math.sin(c.out) * L * c.k0, az = z0 - Math.cos(c.out) * L * c.k0, bx = x1 + Math.sin(c.into) * L * c.k1, bz = z1 + Math.cos(c.into) * L * c.k1, X = this.px, Y = this.py, Z = this.pz, l = this.pl; let s = 0;
    for (let j = 0; j < N; j++) { // more points where it climbs and lands
      const u = j / (N - 1), t = u * 0.45 + u * u * (3 - 2 * u) * 0.55, f = 1 - t, a = f * f * f, b = 3 * f * f * t, d = 3 * f * t * t, e = t * t * t, x = a * x0 + b * ax + d * bx + e * x1, z = a * z0 + b * az + d * bz + e * z1; if (j) s += hypot(x - X[o + j - 1]!, z - Z[o + j - 1]!); X[o + j] = x; Z[o + j] = z; l[o + j] = s;
    }
    const high = Math.max((c.low ? Math.min(UNDER - 0.3, c.high) : c.high) * Math.min(1, 0.25 + s / 18), Math.max(y0, y1) + 0.6), run = this.run; let leaves = 0, sum = 0;
    for (let j = 0; j < N; j++) {
      const q = l[o + j]!, r = s - q, up = y0 + (high - y0) * (1 - Math.exp(-q / st.climb)), down = y1 + (st.sink * r * r) / (r + 1.8), k = 0.35, h = clamp(0.5 + (0.5 * (up - down)) / k, 0, 1), y = j === 0 ? y0 : j === N - 1 ? y1 : Math.max(Math.min(y0, y1) + 0.02, up + (down - up) * h - k * h * (1 - h)); // whichever is lower, without a corner between them
      Y[o + j] = y; const x = X[o + j]!, z = Z[o + j]!; if (j > 0 && j < N - 1) { const edge = q < 1.2 || r < 1.2; if (this.shut(x, y, z, c.low, edge)) return -1; const p = l[o + j]! - l[o + j - 1]!; if (p > (edge ? 0.35 : 0.9) && this.shut((x + X[o + j - 1]!) / 2, y, (z + Z[o + j - 1]!) / 2, c.low, edge)) return -1; if (y > 2.4 && this.air.leaf(x, z)) leaves++; }
      if (j) { const w = Y[o + j]! - Y[o + j - 1]!, p = q - l[o + j - 1]!; sum += Math.sqrt(p * p + w * w); }
      run[j] = sum; // through the air; the way along the ground is needed until the last point is done
    }
    for (let j = 0; j < N; j++) l[o + j] = run[j]!; this.all[i] = sum; if (i < this.spare) { this.s[i] = 0; this.v[i] = st.v0; this.at[i] = 0; } return leaves / N;
  }
  private readonly run = new Float64Array(N);
  /** Is there a roof, a canopy or a bridge above this place? */ under(x: number, z: number): boolean { return this.air.top(x, z) > 1.6; }
  /** A little to both sides as well: wings are wide, and the map of the walls is made of squares. But not at either end (`edge`), where it may stand close to a wall. */
  private shut(x: number, y: number, z: number, low: boolean, edge: boolean): boolean {
    const A = this.air; if (y > 1.8 && y < 3.6 && A.shade(x, z)) return true; if (edge ? A.wall(x, z) || (y < 1.4 && A.thing(x, z)) : A.wall(x, z) || A.wall(x + BERTH, z + BERTH) || A.wall(x - BERTH, z - BERTH) || A.wall(x + BERTH, z - BERTH) || A.wall(x - BERTH, z + BERTH)) return true; if (low) return y > UNDER + 0.4; const h = A.top(x, z); return h > 1.6 && y < h + 0.7;
  }

  /** Flies on for `dt` seconds; fills in x, y, z, yaw, nose and bank. Returns the metres that are left. */
  fly(i: number, dt: number, st: Style, yaw: number, bank: number): number {
    const o = i * N, S = this.all[i]!, s0 = this.s[i]!, may = Math.min(st.v, Math.sqrt(st.v0 * st.v0 + 2 * st.push * s0), Math.sqrt(st.v1 * st.v1 + 2 * st.brake * Math.max(0, S - s0))), v = (this.v[i] = this.v[i]! + clamp(may - this.v[i]!, -14 * dt, 9 * dt)), s = (this.s[i] = Math.min(S, s0 + Math.max(0.6, v) * dt)), l = this.pl; let k = this.at[i]!;
    while (k < N - 2 && l[o + k + 1]! < s) k++; this.at[i] = k; const d = l[o + k + 1]! - l[o + k]!, t = d > 1e-5 ? clamp((s - l[o + k]!) / d, 0, 1) : 1, a = o + Math.max(0, k - 1), b = o + k, c = b + 1, e = o + Math.min(N - 1, k + 2), X = this.px, Y = this.py, Z = this.pz;
    // between the points as smoothly as through them, and the direction from the same curve
    this.x = curve(X[a]!, X[b]!, X[c]!, X[e]!, t); this.y = curve(Y[a]!, Y[b]!, Y[c]!, Y[e]!, t); this.z = curve(Z[a]!, Z[b]!, Z[c]!, Z[e]!, t); const dx = slope(X[a]!, X[b]!, X[c]!, X[e]!, t), dy = slope(Y[a]!, Y[b]!, Y[c]!, Y[e]!, t), dz = slope(Z[a]!, Z[b]!, Z[c]!, Z[e]!, t), h = hypot(dx, dz), w = h > 1e-5 ? wrap(yawOf(dx, dz) - yaw) : 0, turn = clamp(w, -9 * dt, 9 * dt); this.yaw = wrap(yaw + turn); this.nose = Math.atan2(dy, h + 1e-4);
    const lean = clamp(Math.atan((v * turn) / ((dt || 1) * G)), -1, 1) * clamp(s / 2, 0, 1) * clamp((S - s) / 3, 0, 1); this.bank = bank + (lean - bank) * Math.min(1, dt * 7); return S - s;
  }
}
