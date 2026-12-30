/**
 * What one can climb onto. Street furniture and vehicles have a relief: the heights of their model seen from above, in squares of 10 cm. The
 * walker looks up in it what stands in the way and what carries, so a hood and a windscreen are walked up as they are.
 */
import type { PackedGeo } from './pack.ts';

export const CELL = 0.1;
export interface Relief {
  /** corner with the smallest x and z, metres from the foot of the model */ x: number; z: number; nx: number; nz: number;
  /** metres above the foot, row by row; 0 = nothing there */ h: Float32Array; /** from the foot to the farthest corner */ reach: number;
}
/** A model in its place: a point (a, b) of it lies at x + c·a + s·b, z − s·a + c·b. */
/** Where something stands that carries whoever is on it (then it has an id): origin, cosine and sine of its yaw. */
export interface Carrier { x: number; y: number; z: number; c: number; s: number; id?: number; yaw?: number }
export interface Block extends Carrier { readonly shape: Relief; size: number }
/**
 * Floors and walls beside the ground of the city: storeys below the street, trains, steps of a landmark. `Collider.storeys` is the list of them, all are asked.
 * `floor`: the highest one at a place that is not above `most`, -Infinity if there is none. `push`: where a disc of radius r has to go so as not to be in a wall (`feet` its height, `over` = what is not higher can be stepped onto); true if it had to move.
 */
export interface Storey {
  floor(x: number, z: number, most: number): number;
  push(x: number, z: number, r: number, feet: number, over: number, out: [number, number]): boolean;
  /** An opening in the pavement: no ground here. */ pit?(x: number, z: number): unknown;
  /** How high the feet may get there in a jump. */ roof?(x: number, z: number, r: number, feet: number): number;
  /** What `floor` found last, if it moves. */ readonly on?: Carrier | null; mover?(id: number): Carrier | undefined;
  /** Somebody is in a room of its own there, such as a car: no other wall is in their way. */ holds?(x: number, z: number, feet: number): boolean;
  /** False: nobody pulls themselves up onto it. */ readonly climb?: boolean;
}

/** What carries somebody and can be reached with a jump. Posts are only in the way, and so is whatever has a roof over one's head. */
const CLIMBABLE = new Set([
  'bench', 'stone_bench', 'planter', 'news_box', 'mailbox', 'utility_box', 'barrier', 'hotdog_cart', 'food_truck', 'patio_set', 'picnic_table', 'muskoka_chair', 'bollard_dock', 'bike_share', 'bike_ebike', 'bike_dock',
  'dumpster', 'produce_boxes', 'fruit_stand', 'milk_crates', 'pallets', 'patio_box', 'cardboard', 'busker_spot', 'elephants', 'dreaming_head', 'two_forms', 'cow_a', 'cow_b', 'cow_c', 'dog_fountain', 'mk_minsk', 'mk_kiever',
]);
export const climbable = (id: string): boolean => CLIMBABLE.has(id);

/** Heights of a model. `halfX`, `halfZ` = how far it counts from its middle: the mirrors of a car do not. */
export function reliefOf(g: PackedGeo, halfX = Infinity, halfZ = Infinity): Relief {
  const x = Math.max(g.min[0], -halfX), z = Math.max(g.min[2], -halfZ), nx = Math.max(1, Math.ceil((Math.min(g.max[0], halfX) - x) / CELL - 0.01)), nz = Math.max(1, Math.ceil((Math.min(g.max[2], halfZ) - z) / CELL - 0.01)), raw = new Float32Array(nx * nz), f = new Float32Array(g.buf);
  for (const list of [g.opaque, g.cut]) if (list) for (let t = 0; t < list.length; t += 3) {
    const a = list[t]! * 7, b = list[t + 1]! * 7, c = list[t + 2]! * 7, ax = f[a]!, ay = f[a + 1]!, az = f[a + 2]!, ux = f[b]! - ax, uy = f[b + 1]! - ay, uz = f[b + 2]! - az, vx = f[c]! - ax, vy = f[c + 1]! - ay, vz = f[c + 2]! - az;
    const n = Math.min(120, Math.max(1, Math.ceil(Math.sqrt(Math.max(ux * ux + uz * uz, vx * vx + vz * vz, (ux - vx) ** 2 + (uz - vz) ** 2)) / (CELL * 0.6)))); // points closer together than squares are wide
    for (let p = 0; p <= n; p++) for (let q = 0; q <= n - p; q++) {
      const i = Math.floor((ax + (ux * p + vx * q) / n - x) / CELL), j = Math.floor((az + (uz * p + vz * q) / n - z) / CELL); if (i < 0 || j < 0 || i >= nx || j >= nz) continue;
      const y = ay + (uy * p + vy * q) / n, o = j * nx + i; if (y > raw[o]!) raw[o] = y;
    }
  }
  // aerials, wipers and handles are too thin for a foot: a square is no higher than the third highest around it
  const h = new Float32Array(nx * nz); let reach = 0;
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    let a = 0, b = 0, c = 0; for (let v = Math.max(0, j - 1); v <= Math.min(nz - 1, j + 1); v++) for (let u = Math.max(0, i - 1); u <= Math.min(nx - 1, i + 1); u++) { if (u === i && v === j) continue; const y = raw[v * nx + u]!; if (y > a) { c = b; b = a; a = y; } else if (y > b) { c = b; b = y; } else if (y > c) c = y; }
    const y = raw[j * nx + i]!; h[j * nx + i] = y > c + 0.05 ? c : y; if (h[j * nx + i]! > 0) reach = Math.max(reach, Math.hypot(Math.max(Math.abs(x + i * CELL), Math.abs(x + (i + 1) * CELL)), Math.max(Math.abs(z + j * CELL), Math.abs(z + (j + 1) * CELL))));
  }
  return { x, z, nx, nz, h, reach };
}

/** Highest place of a block under a foot of radius r that is not above `most`; −∞ = there is none. */
export function topOf(b: Block, px: number, pz: number, r: number, most: number): number {
  const dx = px - b.x, dz = pz - b.z, R = b.shape, k = 1 / b.size, q = r * k, u = (b.c * dx - b.s * dz) * k - R.x, v = (b.s * dx + b.c * dz) * k - R.z; let best = -Infinity;
  for (let j = Math.max(0, Math.floor((v - q) / CELL)), J = Math.min(R.nz - 1, Math.floor((v + q) / CELL)); j <= J; j++) for (let i = Math.max(0, Math.floor((u - q) / CELL)), I = Math.min(R.nx - 1, Math.floor((u + q) / CELL)); i <= I; i++) { const h = R.h[j * R.nx + i]!; if (h > 0) { const y = b.y + h * b.size; if (y <= most && y > best) best = y; } }
  return best;
}

/** The way (in `out`) for a disc of radius r out of whatever on the block is higher than `over`. False = it touches nothing. */
export function pushOut(b: Block, px: number, pz: number, r: number, over: number, out: [number, number]): boolean {
  const dx = px - b.x, dz = pz - b.z, R = b.shape, k = 1 / b.size, q = r * k, far = R.reach + q, u = (b.c * dx - b.s * dz) * k - R.x, v = (b.s * dx + b.c * dz) * k - R.z; if (dx * dx + dz * dz > (far * b.size) ** 2) return false;
  const high = (i: number, j: number): boolean => { if (i < 0 || j < 0 || i >= R.nx || j >= R.nz) return false; const h = R.h[j * R.nx + i]!; return h > 0 && b.y + h * b.size > over; };
  let deep = 0, ex = 0, ez = 0, inside = false;
  for (let j = Math.max(0, Math.floor((v - q) / CELL)), J = Math.min(R.nz - 1, Math.floor((v + q) / CELL)); j <= J; j++) for (let i = Math.max(0, Math.floor((u - q) / CELL)), I = Math.min(R.nx - 1, Math.floor((u + q) / CELL)); i <= I; i++) {
    if (!high(i, j)) continue; const a = u - Math.max(i * CELL, Math.min((i + 1) * CELL, u)), c = v - Math.max(j * CELL, Math.min((j + 1) * CELL, v)), d = Math.sqrt(a * a + c * c); if (d >= q || q - d <= deep) continue;
    deep = q - d; if (d > 1e-5) { ex = (a / d) * deep; ez = (c / d) * deep; } else inside = true;
  }
  if (!deep) return false;
  if (inside) { // right in the middle of it: out on the nearest side
    const i = Math.floor(u / CELL), j = Math.floor(v / CELL); let best = Infinity;
    for (const [a, c] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) { let n = 1; while (high(i + a * n, j + c * n)) n++; const d = a > 0 ? (i + n) * CELL - u : a < 0 ? u - (i - n + 1) * CELL : c > 0 ? (j + n) * CELL - v : v - (j - n + 1) * CELL; if (d < best) { best = d; ex = a * (d + q); ez = c * (d + q); } }
  }
  out[0] = (b.c * ex + b.s * ez) * b.size; out[1] = (-b.s * ex + b.c * ez) * b.size; return true;
}
