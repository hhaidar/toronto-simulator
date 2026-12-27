/**
 * Rigid bodies for what a vehicle knocks over (knocked.ts): a box's worth of inertia, a handful of points that meet the ground, and a grid of points on its sides that a
 * vehicle pushes against. Nothing in here knows the city beyond how high the ground is and what is solid. A body turns about its centre of mass; its own axes are those of
 * the thing as it stood, x to the right, y up, z backwards.
 */
export interface Floor { level(x: number, z: number, feet: number): number; move(x: number, z: number, dx: number, dz: number, r: number, over: number, feet: number): [number, number]; /** Does this way lead into a wall? Then which way is out. */ crosses(x0: number, z0: number, x1: number, z1: number, feet: number): [number, number] | null }

/** What a thing is like for whoever knocks it over, from the origin of its model: the points it can lie on, points all over its sides, its middle and half its size. */
export interface Hull { ends: Float32Array; sides: Float32Array; cx: number; cy: number; cz: number; hx: number; hy: number; hz: number; foot: number }

const G = 9.81, WAYS = 16;
/** Points out of a list of vertices (x, y, z first, `stride` numbers each). `low`: how high its weight lies, as a share of its height. */
export function hullOf(v: Float32Array, n: number, stride: number, low = 0.42): Hull {
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity]; for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) { const q = v[i * stride + k]!; if (q < lo[k]!) lo[k] = q; if (q > hi[k]!) hi[k] = q; }
  const cx = (lo[0]! + hi[0]!) / 2, cz = (lo[2]! + hi[2]!) / 2, H = hi[1]! - lo[1]!, hx = Math.max(0.01, (hi[0]! - lo[0]!) / 2), hz = Math.max(0.01, (hi[2]! - lo[2]!) / 2), ends: number[] = [], wide = [[0.005, 0.005], [0.005, 0.005], [0.005, 0.005]];
  const add = (i: number): void => { const x = v[i * stride]!, y = v[i * stride + 1]!, z = v[i * stride + 2]!; for (let k = 0; k < ends.length; k += 3) if (Math.abs(ends[k]! - x) + Math.abs(ends[k + 1]! - y) + Math.abs(ends[k + 2]! - z) < 0.015) return; ends.push(x, y, z); };
  // in each third of its height the outermost vertex every so many degrees, of several the one nearest to its foot or its top
  for (let t = 0; t < 3; t++) {
    const a = lo[1]! + (H * t) / 3 - 1e-4, b = a + H / 3 + 2e-4, best = new Float64Array(WAYS).fill(-Infinity), at = new Int32Array(WAYS).fill(-1);
    for (let i = 0; i < n; i++) { const y = v[i * stride + 1]!; if (y < a || y > b) continue; const x = (v[i * stride]! - cx) / hx, z = (v[i * stride + 2]! - cz) / hz, bias = (t === 0 ? lo[1]! - y : t === 2 ? y - hi[1]! : 0) * (0.35 / Math.max(0.1, H)); wide[t]![0] = Math.max(wide[t]![0]!, Math.abs(x) * hx); wide[t]![1] = Math.max(wide[t]![1]!, Math.abs(z) * hz); for (let k = 0; k < WAYS; k++) { const w = (k * 2 * Math.PI) / WAYS, d = x * Math.cos(w) + z * Math.sin(w) + bias; if (d > best[k]!) { best[k] = d; at[k] = i; } } }
    for (const i of at) if (i >= 0) add(i);
  }
  for (const s of [-1, 1]) { let far = -Infinity, at = 0; for (let i = 0; i < n; i++) { const d = v[i * stride + 1]! * s; if (d > far) { far = d; at = i; } } add(at); }
  // its sides, from the foot to the top, no two points farther apart than a car's corner is round
  const sides: number[] = [], rows = Math.max(3, Math.ceil(H / 0.3)); for (let j = 0; j < rows; j++) {
    const t = (j + 0.5) / rows, y = lo[1]! + H * t, q = Math.min(1.999, Math.max(0, t * 3 - 0.5)), k = Math.floor(q), e = q - k, ax = wide[k]![0]! * (1 - e) + wide[k + 1]![0]! * e, az = wide[k]![1]! * (1 - e) + wide[k + 1]![1]! * e, nx = Math.max(1, Math.ceil(ax / 0.17)), nz = Math.max(1, Math.ceil(az / 0.17));
    if (ax < 0.05 && az < 0.05) { sides.push(cx, y, cz); continue; } for (let i = 0; i <= nx; i++) for (const s of [-1, 1]) sides.push(cx + ax * ((2 * i) / nx - 1), y, cz + az * s); for (let i = 1; i < nz; i++) for (const s of [-1, 1]) sides.push(cx + ax * s, y, cz + az * ((2 * i) / nz - 1));
  }
  return { ends: new Float32Array(ends), sides: new Float32Array(sides), cx, cy: lo[1]! + H * low, cz, hx, hy: H / 2, hz, foot: lo[1]! };
}

/** As far as a post falls when nothing is there to lean on: past the level, because it may stand on a curb. */ export const FLAT = 1.95;
export const MODE = { Free: 0, /** its foot is held, it falls over it */ Post: 1, /** the same, but it comes up again */ Bend: 2 } as const;

export class Body {
  /** Where it is turned to, by rows. */ readonly M = new Float64Array(9); x: number; y: number; z: number; private a = 0; private b: number; private c = 0; private d: number;
  vx = 0; vy = 0; vz = 0; wx = 0; wy = 0; wz = 0;
  /** Points from its centre of mass. */ ends: Float32Array; sides: Float32Array; readonly im: number; private readonly ix: number; private readonly iy: number; private readonly iz: number;
  /** Around everything; how thick it is; half its length and the axis along which that lies. */ readonly r: number; readonly slim: number; readonly half: number; readonly axis: 0 | 1 | 2;
  /** Its lowest and highest point, m. */ low = 0; high = 0; touching = 0; awake = true; /** Seconds since it was last pushed, and how long it has been still. */ t = 0; still = 0;
  /** Where its middle was after the last step. */ private ox = NaN; private oz = NaN;
  /** A wall is behind it: which way it pushes, for so many seconds more. */ wallX = 0; wallZ = 0; wall = 0;
  mode = MODE.Free as number; /** Its foot, which way it falls, how far it has, how fast, and how far it can. */ fx = 0; fy = 0; fz = 0; dx = 0; dz = 0; tilt = 0; turn = 0; most = Math.PI / 2; /** Speed it goes on with when it is down, m/s. */ slide = 0;
  /** What the air takes, 1/m: g by the square of the speed at which it falls no faster. 0 = nothing, as for all that only flies a few metres. */ drag = 0; /** Fastest it has hit the ground since somebody last asked, m/s. */ struck = 0; /** Its centre of mass from the origin of its model. */ private readonly mid: readonly [number, number, number];
  /** Which way it looked when it stood. */ readonly rest: number; private readonly home: readonly [number, number, number];

  /** Stands at (x, y, z), its model turned by `yaw`. */
  constructor(h: Hull, readonly kg: number, x: number, y: number, z: number, yaw: number, size = 1) {
    const s = Math.sin(yaw), c = Math.cos(yaw), X = h.cx * size, Z = h.cz * size; this.rest = yaw; this.mid = [X, h.cy * size, Z]; this.home = [c * X + s * Z, h.cy * size, -s * X + c * Z]; this.x = x + this.home[0]; this.y = y + this.home[1]; this.z = z + this.home[2]; this.b = Math.sin(yaw / 2); this.d = Math.cos(yaw / 2);
    const from = (l: Float32Array): Float32Array => { const o = new Float32Array(l.length); for (let i = 0; i < l.length; i += 3) { o[i] = (l[i]! - h.cx) * size; o[i + 1] = (l[i + 1]! - h.cy) * size; o[i + 2] = (l[i + 2]! - h.cz) * size; } return o; }; this.ends = from(h.ends); this.sides = from(h.sides);
    const thick = Math.max(0.07, Math.max(h.hx, h.hy, h.hz) * size * 0.12), a = Math.max(thick, h.hx * size), b = Math.max(thick, h.hy * size), e = Math.max(thick, h.hz * size), k = 3 / kg; // (a thin rod that turned about itself as easily as it does would never lie still)
     this.im = 1 / kg; this.ix = k / (b * b + e * e); this.iy = k / (a * a + e * e); this.iz = k / (a * a + b * b);
    let r = 0; for (let i = 0; i < this.ends.length; i += 3) r = Math.max(r, Math.hypot(this.ends[i]!, this.ends[i + 1]!, this.ends[i + 2]!)); this.r = r; this.slim = Math.max(0.05, Math.min(0.42, Math.min(h.hx, h.hz, h.hy) * size * 0.9)); this.half = Math.max(h.hx, h.hy, h.hz) * size; this.axis = this.half === h.hx * size ? 0 : this.half === h.hy * size ? 1 : 2; this.matrix(); this.reach();
  }
  /** It has got another shape on the way, about the same origin. */
  reshape(h: Hull): void { const [x, y, z] = this.mid, from = (l: Float32Array): Float32Array => l.map((v, i) => v - (i % 3 === 0 ? x : i % 3 === 1 ? y : z)); this.ends = from(h.ends); this.sides = from(h.sides); this.reach(); }
  private matrix(): void { const { M, a, b, c, d } = this; M[0] = 1 - 2 * (b * b + c * c); M[1] = 2 * (a * b - c * d); M[2] = 2 * (a * c + b * d); M[3] = 2 * (a * b + c * d); M[4] = 1 - 2 * (a * a + c * c); M[5] = 2 * (b * c - a * d); M[6] = 2 * (a * c - b * d); M[7] = 2 * (b * c + a * d); M[8] = 1 - 2 * (a * a + b * b); }
  private reach(): void { const M = this.M, p = this.ends; let lo = Infinity, hi = -Infinity; for (let i = 0; i < p.length; i += 3) { const y = M[3]! * p[i]! + M[4]! * p[i + 1]! + M[5]! * p[i + 2]!; if (y < lo) lo = y; if (y > hi) hi = y; } this.low = this.y + lo; this.high = this.y + hi; }

  /** What one kg·m/s at a point (from the centre of mass) along n does to the speed of that point. */
  private give(rx: number, ry: number, rz: number, nx: number, ny: number, nz: number): number {
    const M = this.M, tx = ry * nz - rz * ny, ty = rz * nx - rx * nz, tz = rx * ny - ry * nx, a = M[0]! * tx + M[3]! * ty + M[6]! * tz, b = M[1]! * tx + M[4]! * ty + M[7]! * tz, c = M[2]! * tx + M[5]! * ty + M[8]! * tz; return this.im + a * a * this.ix + b * b * this.iy + c * c * this.iz;
  }
  push(rx: number, ry: number, rz: number, jx: number, jy: number, jz: number): void {
    const M = this.M, tx = ry * jz - rz * jy, ty = rz * jx - rx * jz, tz = rx * jy - ry * jx, a = (M[0]! * tx + M[3]! * ty + M[6]! * tz) * this.ix, b = (M[1]! * tx + M[4]! * ty + M[7]! * tz) * this.iy, c = (M[2]! * tx + M[5]! * ty + M[8]! * tz) * this.iz;
    this.vx += jx * this.im; this.vy += jy * this.im; this.vz += jz * this.im; this.wx += M[0]! * a + M[1]! * b + M[2]! * c; this.wy += M[3]! * a + M[4]! * b + M[5]! * c; this.wz += M[6]! * a + M[7]! * b + M[8]! * c;
  }
  wake(): void { this.awake = true; this.t = 0; this.still = 0; }

  /**
   * Something with a speed of its own (ux, uy, uz) meets it at a point (from the centre of mass) along n. Returns the kg·m/s that it takes from whoever that was. `other`: what the same
   * push does to the speed of that one, 0 for the ground and whatever does not care.
   */
  meet(rx: number, ry: number, rz: number, nx: number, ny: number, nz: number, ux: number, uy: number, uz: number, bounce: number, rub: number, other = 0): number {
    const vx = this.vx + this.wy * rz - this.wz * ry - ux, vy = this.vy + this.wz * rx - this.wx * rz - uy, vz = this.vz + this.wx * ry - this.wy * rx - uz, vn = vx * nx + vy * ny + vz * nz; if (vn >= 0) return 0;
    const j = (-(1 + bounce) * vn) / (this.give(rx, ry, rz, nx, ny, nz) + other), tx = vx - nx * vn, ty = vy - ny * vn, tz = vz - nz * vn, t = Math.sqrt(tx * tx + ty * ty + tz * tz); this.push(rx, ry, rz, nx * j, ny * j, nz * j);
    if (t > 1e-4) { const f = Math.min(rub * j, t / (this.give(rx, ry, rz, tx / t, ty / t, tz / t) + other)) / t; this.push(rx, ry, rz, -tx * f, -ty * f, -tz * f); } return j;
  }

  step(dt: number, floor: Floor): void {
    if (this.mode !== MODE.Free) { this.lean(dt, floor); this.ox = this.x; this.oz = this.z; return; }
    this.t += dt; this.wall -= dt; this.vy -= G * dt; if (this.drag) { const k = 1 / (1 + this.drag * Math.sqrt(this.vx * this.vx + this.vy * this.vy + this.vz * this.vz) * dt); this.vx *= k; this.vy *= k; this.vz *= k; if (this.low > 2.6) this.t = 0; /* (time counts from when it comes down) */ } const fall = -this.vy; this.x += this.vx * dt; this.y += this.vy * dt; this.z += this.vz * dt; let w = Math.sqrt(this.wx * this.wx + this.wy * this.wy + this.wz * this.wz); if (w > 17) { const k = 17 / w; this.wx *= k; this.wy *= k; this.wz *= k; w = 17; } if (this.vy > 4) this.vy = 4;
    if (w > 1e-6) { const k = Math.sin((w * dt) / 2) / w, e = Math.cos((w * dt) / 2), p = this.wx * k, q = this.wy * k, r = this.wz * k, { a, b, c, d } = this; this.a = e * a + p * d + q * c - r * b; this.b = e * b + q * d + r * a - p * c; this.c = e * c + r * d + p * b - q * a; this.d = e * d - p * a - q * b - r * c; const l = 1 / Math.sqrt(this.a ** 2 + this.b ** 2 + this.c ** 2 + this.d ** 2); this.a *= l; this.b *= l; this.c *= l; this.d *= l; this.matrix(); }
    const M = this.M, p = this.ends; this.reach(); let deep = 0; this.touching = 0;
    if (this.low < 2.6) for (let it = 0; it < 2; it++) for (let i = 0; i < p.length; i += 3) {
      const X = p[i]!, Y = p[i + 1]!, Z = p[i + 2]!, ry = M[3]! * X + M[4]! * Y + M[5]! * Z; if (this.y + ry > this.low + 0.25) continue; const rx = M[0]! * X + M[1]! * Y + M[2]! * Z, rz = M[6]! * X + M[7]! * Y + M[8]! * Z, g = floor.level(this.x + rx, this.z + rz, this.y), under = g - this.y - ry; if (under < -0.012 || g < this.y - 4) continue; if (!it) { this.touching++; if (under > deep) deep = under; } if (under < 0) continue;
      this.meet(rx, ry, rz, 0, 1, 0, 0, 0, 0, it || this.vy > -1.1 ? 0 : 0.26, 0.6);
    }
    if (this.touching && fall > this.struck) this.struck = fall; if (deep > 0.002) { const up = Math.min(deep, 0.003 + 2.6 * dt + 0.2 * deep); this.y += up; this.low += up; this.high += up; }
    if (this.touching) { const late = Math.max(0, this.t - 1.4) * 3.5, k = Math.exp(-((this.touching > 1 ? 2.4 : 1.4) + late) * dt), l = Math.exp(-(0.15 + late) * dt); this.wx *= k; this.wy *= k; this.wz *= k; this.vx *= l; this.vz *= l; } else { const k = Math.exp(-(this.drag ? 0.03 : 0.2) * dt); this.wx *= k; this.wy *= k; this.wz *= k; }
    // walls, trees and what else is solid: its middle, and the ends of something long
    this.across(floor); this.beside(0, 0, 0, this.slim, floor); if (this.half > this.slim * 1.6) for (const s of [-1, 1]) { const l = (this.half - 0.06) * s, k = this.axis; this.beside(M[k]! * l, M[3 + k]! * l, M[6 + k]! * l, 0.06, floor); }
    this.stays(floor); const v2 = this.vx ** 2 + this.vy ** 2 + this.vz ** 2, w2 = this.wx ** 2 + this.wy ** 2 + this.wz ** 2; const lax = 1 + Math.max(0, this.t - 1.5) * 3; if (this.touching > 0 && v2 < 0.03 * lax && w2 < 0.09 * lax) this.still += dt; else this.still = 0; if (this.still > (this.touching > 2 ? 0.2 : 0.7) || (this.touching > 0 && ((this.t > 3 && v2 < 0.12 && w2 < 0.6) || (this.t > 4.2 && v2 < 1)))) this.sleep(floor);
  }
  /** Pushed by a car it gets half a metre further in one step, which is more than some walls are thick: goes the way once more in small steps and stays on this side. */
  private across(floor: Floor): void {
    const mx = this.x - this.ox, mz = this.z - this.oz, m = mx * mx + mz * mz; if (!(m > 0.01) || m > 4) return; const r = Math.min(this.slim, 0.1), [X, Z] = floor.move(this.ox, this.oz, mx, mz, r, Math.min(this.y, this.low + 0.1), this.low), dx = X - this.x, dz = Z - this.z, d = Math.sqrt(dx * dx + dz * dz); if (d < 0.02) return;
    this.x = X; this.z = Z; const nx = dx / d, nz = dz / d; this.wallX = nx; this.wallZ = nz; this.wall = 0.06; this.meet(0, 0, 0, nx, 0, nz, 0, 0, 0, 0.3, 0.3);
  }
  /** Is the wall that was behind it still there, at its middle or at one of its ends? */
  against(floor: Floor): boolean {
    const long = this.half > this.slim * 1.6, k = this.axis, M = this.M; for (let i = long ? -1 : 0; i <= (long ? 1 : 0); i++) { const l = (this.half - 0.06) * i, x = this.x + M[k]! * l, z = this.z + M[6 + k]! * l, [X, Z] = floor.move(x, z, 0, 0, (i ? 0.06 : this.slim) + 0.06, Math.min(this.y + M[3 + k]! * l, this.low + 0.1), this.low); if ((X - x) * this.wallX + (Z - z) * this.wallZ > 1e-3) return true; }
    return floor.crosses(this.x, this.z, this.x - this.wallX * 0.1, this.z - this.wallZ * 0.1, this.low) !== null;
  }
  /** A little to the side, unless a wall is there. */ nudge(dx: number, dz: number, floor: Floor): void { if (floor.crosses(this.x, this.z, this.x + dx, this.z + dz, this.low)) return; this.x += dx; this.z += dz; }
  /** Whatever pushed it, its middle never gets to the other side of a wall. */
  private stays(floor: Floor): void {
    if (this.x !== this.ox || this.z !== this.oz) { const out = Math.abs(this.x - this.ox) < 2 && Math.abs(this.z - this.oz) < 2 ? floor.crosses(this.ox, this.oz, this.x, this.z, this.low) : null; if (out) { this.x = this.ox; this.z = this.oz; const [nx, nz] = out, v = this.vx * nx + this.vz * nz; if (v < 0) { this.vx -= nx * v * 1.2; this.vz -= nz * v * 1.2; } this.wallX = nx; this.wallZ = nz; this.wall = 0.06; } }
    this.ox = this.x; this.oz = this.z;
  }
  private beside(rx: number, ry: number, rz: number, r: number, floor: Floor): void {
    const x = this.x + rx, z = this.z + rz, y = this.y + ry, [X, Z] = floor.move(x, z, 0, 0, r, Math.min(y, this.low + 0.1), this.low), dx = X - x, dz = Z - z, d = Math.sqrt(dx * dx + dz * dz); if (d < 1e-4) return; const k = Math.min(d, 0.25) / d; this.x += dx * k; this.z += dz * k; this.wallX = dx / d; this.wallZ = dz / d; this.wall = 0.06; this.meet(rx, ry, rz, dx / d, 0, dz / d, 0, 0, 0, 0.3, 0.3);
  }
  private sleep(floor: Floor): void {
    this.awake = false; this.vx = this.vy = this.vz = this.wx = this.wy = this.wz = 0; const M = this.M, p = this.ends; let gap = Infinity; // it lies on its lowest point, not a hair above
    for (let i = 0; i < p.length; i += 3) { const X = p[i]!, Y = p[i + 1]!, Z = p[i + 2]!, ry = M[3]! * X + M[4]! * Y + M[5]! * Z; if (this.y + ry > this.low + 0.25) continue; gap = Math.min(gap, this.y + ry - floor.level(this.x + M[0]! * X + M[1]! * Y + M[2]! * Z, this.z + M[6]! * X + M[7]! * Y + M[8]! * Z, this.y)); }
    if (Math.abs(gap) < 0.2) { this.y -= gap; this.low -= gap; this.high -= gap; }
  }

  // ------------------------------------------------------------------------------------------------ posts
  /** Holds its foot, from which it falls towards (dx, dz) with `turn` radians a second, as far as `most`. */
  root(x: number, y: number, z: number, dx: number, dz: number, turn: number, most: number, bends: boolean): void { this.mode = bends ? MODE.Bend : MODE.Post; this.fx = x; this.fy = y; this.fz = z; this.dx = dx; this.dz = dz; this.turn = Math.max(this.turn, turn); this.most = most; this.wake(); }
  /** Turned by `tilt` from where it stood, about its foot. */
  private hang(): void {
    const h = this.tilt / 2, s = Math.sin(h), e = Math.cos(h), p = this.dz * s, r = -this.dx * s, b = Math.sin(this.rest / 2), d = Math.cos(this.rest / 2); this.a = p * d - r * b; this.b = e * b; this.c = r * d + p * b; this.d = e * d; this.matrix();
    const [hx, hy, hz] = this.home, S = Math.sin(this.tilt), C = Math.cos(this.tilt), out = hx * this.dx + hz * this.dz, to = out * C + hy * S; this.x = this.fx + hx + this.dx * (to - out); this.y = this.fy + hy * C - out * S; this.z = this.fz + hz + this.dz * (to - out); this.reach();
  }
  /** At least so far down, because a bumper is there, and as fast as that goes on. */
  bear(tilt: number, turn: number): void { tilt = Math.min(tilt, this.most); if (tilt <= this.tilt) return; this.tilt = tilt; this.turn = Math.max(this.turn, turn); this.t = 0; }
  private lean(dt: number, floor: Floor): void {
    this.t += dt; const long = this.half * 2;
    if (this.mode === MODE.Bend) { this.turn += (-190 * this.tilt - 5.5 * this.turn) * dt; this.tilt = Math.min(this.tilt + this.turn * dt, 1.5); this.hang(); if (this.t > 0.2 && Math.abs(this.tilt) < 0.02 && Math.abs(this.turn) < 0.3) { this.tilt = this.turn = 0; this.hang(); this.awake = false; } return; }
    this.turn += ((1.5 * G) / long) * Math.sin(this.tilt) * dt; this.turn *= Math.exp(-0.25 * dt); this.tilt += this.turn * dt; if (this.tilt >= this.most) { this.tilt = this.most; this.turn *= -0.15; if (this.most < FLAT) { this.hang(); if (this.t > 0.6) { this.awake = false; this.touching = 3; } return; } } this.hang();
    // the first of its points that meets the ground away from its foot: from now on it is a thing like the others
    const M = this.M, p = this.ends; for (let i = 0; i < p.length; i += 3) {
      const rx = M[0]! * p[i]! + M[1]! * p[i + 1]! + M[2]! * p[i + 2]!, ry = M[3]! * p[i]! + M[4]! * p[i + 1]! + M[5]! * p[i + 2]!, rz = M[6]! * p[i]! + M[7]! * p[i + 1]! + M[8]! * p[i + 2]!; if (Math.hypot(this.x + rx - this.fx, this.z + rz - this.fz) < 0.35 || this.y + ry > floor.level(this.x + rx, this.z + rz, this.y) + 0.004) continue;
      const w = this.turn, X = this.x - this.fx, Y = this.y - this.fy, Z = this.z - this.fz; this.wx = this.dz * w; this.wy = 0; this.wz = -this.dx * w; this.vx = -this.wz * Y; this.vy = this.wz * X - this.wx * Z; this.vz = this.wx * Y; this.vx += this.dx * this.slide; this.vz += this.dz * this.slide; this.mode = MODE.Free; this.t = 0.3; return;
    }
  }
}

/** The angles that the shader turns an instance by, out of a turned body with its model turned by (yaw, pitch) on it: about its z, its x and then the vertical. */
export function angles(M: Float64Array, yaw: number, pitch: number, out: Float64Array): void {
  const s = Math.sin(yaw), c = Math.cos(yaw), sp = Math.sin(pitch), cp = Math.cos(pitch), at = (r: number): [number, number, number] => { const a = M[r]!, b = M[r + 1]!, d = M[r + 2]!; return [a * c - d * s, a * s * sp + b * cp + d * c * sp, a * s * cp - b * sp + d * c * cp]; }, [r00, , r02] = at(0), [r10, r11, r12] = at(3), [r20, , r22] = at(6);
  const x = Math.asin(Math.max(-1, Math.min(1, -r12))); if (Math.abs(r12) < 0.99999) { out[0] = Math.atan2(r02, r22); out[1] = x; out[2] = Math.atan2(r10, r11); } else { out[0] = Math.atan2(-r20, r00); out[1] = x; out[2] = 0; }
}
