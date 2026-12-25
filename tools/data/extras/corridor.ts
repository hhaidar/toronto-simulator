/**
 * The room a streetcar needs on every path of the simulation: which spots its body and its pantograph pass over, and how close to the middle of the car.
 * The car is posed as in src/sim/trams.ts: five stiff sections, coupled on the rails, so that they cut the corner in curves.
 */
import { PAN_BACK, SECTION } from '../../../src/sim/trams.ts';
import type { Route } from '../../../src/sim/tracks.ts';
import { wireHeight, type LowWire } from '../../../src/world/wire-height.ts';
import { place, type Thing } from './scene.ts';

/** The car of src/models/vehicles/streetcar.ts (m): half its width, its roof, what stands on the roof; the head of the pantograph, behind the middle of the first section. */
export const CAR = { half: 1.27, roof: 3.6, plant: 3.87, plantHalf: 0.68, panHalf: 0.85, panBack: PAN_BACK } as const;
export type Part = 'body' | 'roof' | 'pantograph';
/** Half the width of each part: whatever is closer to the middle of the car touches it. */
export const LIMIT: Record<Part, number> = { body: CAR.half, roof: CAR.plantHalf, pantograph: CAR.panHalf };
/** Kerbs, platforms and the road itself are no obstacle; the car's skirt ends 17 cm above the rails. */
const FLOOR = 0.2;
const CELL = 0.1, N = 64, TILE = CELL * N;
const key = (i: number, j: number): number => (i + 4096) * 8192 + j + 4096;

/** Spots of 10 cm: the least distance from an axis that passes there, in centimetres; 255 = nothing passes. */
class Swept {
  private readonly tiles = new Map<number, Uint8Array>();
  /** A rectangle from a to b, `half` to either side. */
  strip(ax: number, az: number, bx: number, bz: number, half: number): void {
    const L = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / L, uz = (bz - az) / L, ex = Math.abs(uz) * half, ez = Math.abs(ux) * half;
    const i0 = Math.floor((Math.min(ax, bx) - ex) / CELL), i1 = Math.floor((Math.max(ax, bx) + ex) / CELL), j0 = Math.floor((Math.min(az, bz) - ez) / CELL), j1 = Math.floor((Math.max(az, bz) + ez) / CELL);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const px = (i + 0.5) * CELL - ax, pz = (j + 0.5) * CELL - az, t = px * ux + pz * uz; if (t < -CELL || t > L + CELL) continue; const d = Math.abs(px * uz - pz * ux); if (d > half) continue;
      const k = key(i >> 6, j >> 6); let q = this.tiles.get(k); if (!q) this.tiles.set(k, (q = new Uint8Array(N * N).fill(255))); const o = (j & 63) * N + (i & 63), c = Math.round(d * 100); if (c < q[o]!) q[o] = c;
    }
  }
  at(x: number, z: number): number { const i = Math.floor(x / CELL), j = Math.floor(z / CELL); return this.tiles.get(key(i >> 6, j >> 6))?.[(j & 63) * N + (i & 63)] ?? 255; }
  /** Does anything pass near this box? */
  near(x0: number, z0: number, x1: number, z1: number): boolean { for (let i = Math.floor(x0 / TILE); i <= Math.floor(x1 / TILE); i++) for (let j = Math.floor(z0 / TILE); j <= Math.floor(z1 / TILE); j++) if (this.tiles.has(key(i, j))) return true; return false; }
}

/** One position of the pantograph's head: route, metre of the front coupling, place and direction of travel. */
export interface Head { route: number; s: number; x: number; z: number; dx: number; dz: number }

export class Corridor {
  readonly body = new Swept(); readonly pan = new Swept(); readonly heads: Head[] = [];
  /** `air` = room to leave on each side of the body, `sway` = the same for the pantograph. */
  constructor(routes: readonly Route[], air: number, sway: number, step = 0.5) {
    routes.forEach((r, route) => {
      const on = (s: number): [number, number] => { const i = Math.max(0, Math.min(r.n - 2, Math.floor(s))), t = Math.max(0, Math.min(1, s - i)); return [r.x[i]! + (r.x[i + 1]! - r.x[i]!) * t, r.z[i]! + (r.z[i + 1]! - r.z[i]!) * t]; };
      for (let s = SECTION; s < r.n - 1; s += step) {
        const [ax, az] = on(s); let e = SECTION, b = on(s - e); for (let g = 0; g < 2; g++) { e += SECTION - Math.hypot(b[0] - ax, b[1] - az); b = on(s - e); }
        const dx = (ax - b[0]) / SECTION, dz = (az - b[1]) / SECTION, back = SECTION / 2 + CAR.panBack, x = ax - dx * back, z = az - dz * back;
        this.body.strip(b[0], b[1], ax, az, CAR.half + air); this.pan.strip(x - dx * 0.35, z - dz * 0.35, x + dx * 0.35, z + dz * 0.35, CAR.panHalf + sway); this.heads.push({ route, s, x, z, dx, dz });
      }
    });
  }

  /** Calls back for every spot where a thing reaches into the room of the cars: the part it would touch, the spot, its distance from the middle of the car. */
  meets(t: Thing, low: readonly LowWire[], hit: (part: Part, x: number, y: number, z: number, mid: number) => unknown): void {
    const slack = t.what.startsWith('wire_') ? 0.03 : 0.012;
    this.touch(t, FLOOR, 5.7, (x, y, z) => {
      const b = this.body.at(x, z) / 100, p = this.pan.at(x, z) / 100;
      if (b < 2.5) { if (y < CAR.roof) { if (hit('body', x, y, z, b) === true) return true; } else if (y < CAR.plant && b < CAR.plantHalf + 0.2 && hit('roof', x, y, z, b) === true) return true; }
      return p < 2.5 && y > CAR.roof && y < wireHeight(low, x, z) - slack && hit('pantograph', x, y, z, p) === true;
    });
  }
  /** Is there room for the cars beside this, with some air around the body and more or less of it around the pantograph? */
  clear(t: Thing, low: readonly LowWire[], air: number, sway: number): boolean { let ok = true; this.meets(t, low, (part, _x, _y, _z, mid) => { if (mid < LIMIT[part] + (part === 'pantograph' ? sway : air)) ok = false; return !ok; }); return ok; }

  /** Calls back for spots on the surface of a thing that lie over or under the path, no more than `fine` apart, until told to stop with `true`. */
  touch(t: Thing, y0: number, y1: number, hit: (x: number, y: number, z: number) => unknown, fine = 0.12): void {
    const m = t.mesh, r = Math.max(Math.hypot(m.min[0]!, m.min[2]!), Math.hypot(m.max[0]!, m.max[2]!), Math.hypot(m.min[0]!, m.max[2]!), Math.hypot(m.max[0]!, m.min[2]!)) * t.sx, tall = r * Math.abs(Math.sin(t.pitch));
    if (t.y + m.min[1]! * t.sy - tall > y1 || t.y + m.max[1]! * t.sy + tall < y0 || (r < 400 && !this.body.near(t.x - r, t.z - r, t.x + r, t.z + r))) return;
    const n = m.pos.length / m.stride, w = new Float32Array(n * 3), q = [0, 0, 0]; for (let i = 0; i < n; i++) { place(t, i, q); w.set(q, i * 3); }
    let done = false; const split = (ax: number, ay: number, az: number, bx: number, by: number, bz: number, cx: number, cy: number, cz: number, deep: number): void => {
      if (done || Math.min(ay, by, cy) > y1 || Math.max(ay, by, cy) < y0 || !this.body.near(Math.min(ax, bx, cx), Math.min(az, bz, cz), Math.max(ax, bx, cx), Math.max(az, bz, cz))) return;
      const ab = (ax - bx) ** 2 + (ay - by) ** 2 + (az - bz) ** 2, bc = (bx - cx) ** 2 + (by - cy) ** 2 + (bz - cz) ** 2, ca = (cx - ax) ** 2 + (cy - ay) ** 2 + (cz - az) ** 2, L = Math.max(ab, bc, ca);
      if (L < fine * fine || deep > 40) { const x = (ax + bx + cx) / 3, y = (ay + by + cy) / 3, z = (az + bz + cz) / 3; if (y >= y0 && y <= y1 && hit(x, y, z) === true) done = true; return; }
      if (L === ab) { const x = (ax + bx) / 2, y = (ay + by) / 2, z = (az + bz) / 2; split(ax, ay, az, x, y, z, cx, cy, cz, deep + 1); split(x, y, z, bx, by, bz, cx, cy, cz, deep + 1); }
      else if (L === bc) { const x = (bx + cx) / 2, y = (by + cy) / 2, z = (bz + cz) / 2; split(ax, ay, az, bx, by, bz, x, y, z, deep + 1); split(ax, ay, az, x, y, z, cx, cy, cz, deep + 1); }
      else { const x = (cx + ax) / 2, y = (cy + ay) / 2, z = (cz + az) / 2; split(ax, ay, az, bx, by, bz, x, y, z, deep + 1); split(x, y, z, bx, by, bz, cx, cy, cz, deep + 1); }
    };
    for (let i = 0; i < m.idx.length && !done; i += 3) { const a = m.idx[i]! * 3, b = m.idx[i + 1]! * 3, c = m.idx[i + 2]! * 3; split(w[a]!, w[a + 1]!, w[a + 2]!, w[b]!, w[b + 1]!, w[b + 2]!, w[c]!, w[c + 1]!, w[c + 2]!, 0); }
  }
}
