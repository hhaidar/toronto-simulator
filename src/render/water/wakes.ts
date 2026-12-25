/** The trails of the boats, laid out for wake.wgsl: a few points where each one was a while ago, and a coarse map of who passed where. */
import type * as pc from 'playcanvas';
import { storage, upload } from '../gpu.ts';
import type { Course } from './courses.ts';

/** Seconds since the boat was there; the first two are its bow and its stern. */
const AGES = [0, 0, 2, 5, 9, 14, 20, 28, 38, 50, 64, 80, 100], POINTS = AGES.length, ROWS = POINTS + 2, MAX = 32;
const MAP = { x0: -2600, z0: 760, cell: 64, w: 72, h: 60 };
export const WAKE_CONSTS = `const WAKE_ROWS: u32 = ${ROWS}u;\nconst WAKE_POINTS: u32 = ${POINTS}u;\nconst WAKE_AGES = array<f32, ${POINTS}>(${AGES.map((a) => a.toFixed(1)).join(', ')});\nconst WAKE_FROM: vec2f = vec2f(${MAP.x0}.0, ${MAP.z0}.0);\nconst WAKE_CELL: f32 = ${MAP.cell}.0;\nconst WAKE_MAP: vec2i = vec2i(${MAP.w}, ${MAP.h});\n`;

export class Wakes {
  private readonly list = new Float32Array(MAX * ROWS * 4); private readonly map = new Uint32Array(MAP.w * MAP.h); private readonly o = new Float64Array(6); private n = 0; private stale = false;
  readonly bind: { wakes: pc.StorageBuffer; wakeMap: pc.StorageBuffer };
  constructor(device: pc.GraphicsDevice) { this.bind = { wakes: storage(device, this.list), wakeMap: storage(device, this.map) }; }

  clear(): void { if (this.n) { this.map.fill(0); this.stale = true; } this.n = 0; }
  /** `x, z`: middle of the boat, `hx, hz`: where it is going, `arc`: distance travelled. `foam`: how much it churns up, `wave`: height of its waves per (m/s)². */
  add(c: Course, time: number, x: number, z: number, hx: number, hz: number, arc: number, speed: number, long: number, wide: number, foam: number, wave: number): void {
    if (this.n >= MAX) return; const i = this.n++, L = this.list, o = this.o, h = long / 2; let k = i * ROWS * 4; const put = (a: number, b: number, d: number, e: number) => { L[k] = a; L[k + 1] = b; L[k + 2] = d; L[k + 3] = e; k += 4; };
    put(x + hx * h, z + hz * h, hx, hz); put(wide / 2, long, foam, wave); put(x + hx * h, z + hz * h, 0, speed); let px = x - hx * h, pz = z - hz * h; put(px, pz, long, speed); this.mark(i, x + hx * h, z + hz * h, px, pz, wide / 2 + 6 + 0.36 * long);
    for (let j = 2; j < POINTS; j++) { c.at(time - AGES[j]!, o); const back = (arc - o[4]! + c.far) % c.far; if (back < h * 1.02 || back > 1200) { put(px, pz, L[k - 2]!, L[k - 1]!); continue; } put(o[0]!, o[1]!, h + back, o[3]!); this.mark(i, px, pz, o[0]!, o[1]!, wide / 2 + 6 + 0.36 * Math.min(h + back, 330)); px = o[0]!; pz = o[1]!; }
  }
  /** Notes boat `i` in every square closer than `r` to a piece of its trail. */
  private mark(i: number, ax: number, az: number, bx: number, bz: number, r: number): void {
    const { x0, z0, cell, w, h } = MAP, lim = (v: number, n: number) => Math.max(0, Math.min(n - 1, Math.floor(v / cell))), i0 = lim(Math.min(ax, bx) - r - x0, w), i1 = lim(Math.max(ax, bx) + r - x0, w), j0 = lim(Math.min(az, bz) - r - z0, h), j1 = lim(Math.max(az, bz) + r - z0, h), dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz || 1, reach = r + cell * 0.7072;
    for (let b = j0; b <= j1; b++) for (let a = i0; a <= i1; a++) { const px = x0 + (a + 0.5) * cell - ax, pz = z0 + (b + 0.5) * cell - az, t = Math.max(0, Math.min(1, (px * dx + pz * dz) / l2)), ex = px - dx * t, ez = pz - dz * t; if (ex * ex + ez * ez < reach * reach) this.map[b * w + a]! |= 1 << i; }
  }
  flush(): void { if (this.n) upload(this.bind.wakes, this.list, 0, this.n * ROWS * 4); if (this.n || this.stale) upload(this.bind.wakeMap, this.map); this.stale = false; }
}
