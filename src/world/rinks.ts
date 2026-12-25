/**
 * Winter on two sheets of ice: the pool on Nathan Phillips Square in front of City Hall and Lake Devo on the campus of Toronto Metropolitan University (src/models/landmarks/tmu-pond.ts).
 * Pools freeze by themselves (render/wgsl/road.wgsl); here come those who skate on them.
 */
import { downtown } from '../shared/sheets.ts';
import { CURB_H } from '../shared/geo-ref.ts';
import { Season, type EnvState } from '../shared/env.ts';
import type { PedState } from '../sim/types.ts';
import { BLADE, ring, skate, STEP, type Lane, type Ring } from './skating.ts';

/** Round a middle: half as long and half as deep, and how square its corners are (2 = ellipse); a turn of the clock. */
function loop(cx: number, cz: number, a: number, b: number, k: number): number[] {
  const at = (t: number, m: number): [number, number] => { const c = Math.cos(t), s = Math.sin(t); return [cx + m * a * Math.sign(c) * Math.abs(c) ** (2 / k), cz + m * b * Math.sign(s) * Math.abs(s) ** (2 / k)]; }, N = 4000, long = (m: number): number => { let l = 0; for (let i = 0; i < N; i++) { const p = at((i / N) * Math.PI * 2, m), q = at(((i + 1) / N) * Math.PI * 2, m); l += Math.hypot(q[0] - p[0], q[1] - p[1]); } return l; };
  // a trifle larger or smaller, so that a whole number of steps closes it
  const L = long(1), steps = Math.round(L / STEP), m = (steps * STEP) / L, o: number[] = []; let [x, z] = at(0, m), left = STEP; o.push(x, z);
  for (let i = 1; i <= N; i++) { const [p, q] = at((i / N) * Math.PI * 2, m); let d = Math.hypot(p - x, q - z); while (d >= left && d > 0) { x += ((p - x) * left) / d; z += ((q - z) * left) / d; o.push(x, z); d -= left; left = STEP; } left -= d; x = p; z = q; } o.length = Math.min(o.length, steps * 2); return o;
}
interface Rink { x: number; z: number; loops: () => number[][]; lanes: readonly Lane[]; /** opens, closes */ from: number; to: number }
export const RINKS: readonly Rink[] = downtown([
  { x: -13.8, z: -614.9, from: 10, to: 22, loops: () => [loop(-13.8, -614.9, 25, 12.6, 4), loop(-13.8, -614.9, 21.4, 9.2, 3.6), loop(-13.8, -614.9, 16.5, 4.8, 3)], lanes: [[0, 3, 27, true], [1, 2.3, 19, true], [2, 1.3, 6, true]] },
  { x: 433.2, z: -1095.3, from: 9, to: 22, loops: () => [loop(433.2, -1095.3, 13, 10.6, 2.3), loop(433.2, -1095.3, 9.2, 7, 2.2), loop(433.2, -1095.3, 5.2, 3.2, 2)], lanes: [[0, 2.7, 9, true], [1, 2, 6, true], [2, 1.15, 2, true]] },
]);
const REACH = 110, IDS = 0x33000000;

export class RinkPeople {
  private readonly rings = new Map<Rink, Ring[]>();
  constructor(private readonly tilt: () => Float32Array | null) {}
  /** What share of its skaters a rink has: few in the morning, more in the afternoon, most after work and lessons; fewer in rain and bitter cold. */
  static busy(r: Rink, e: EnvState): number { const h = e.hour; if (e.season !== Season.Winter || h < r.from || h > r.to) return 0; return (h < 15 ? 0.3 + (h - r.from) * 0.06 : h < 20 ? 0.62 + (h - 15) * 0.07 : 0.97 - (h - 20) * 0.36) * (e.rain > 0.2 ? 0.4 : 1) * (e.temperature < -17 ? 0.4 : 1); }

  /** Writes them behind the others, from `n` up to `end`; returns how many there are then. */
  people(o: PedState, n: number, end: number, env: EnvState, cam: { x: number; y: number; z: number; yaw: number; pitch: number; walking: boolean }, lodScale: number): number {
    if (cam.y < 0 || env.season !== Season.Winter) return n; const reach = REACH / lodScale;
    for (const [k, r] of RINKS.entries()) { if (Math.hypot(cam.x - r.x, cam.z - r.z) > reach + 30) continue; const share = RinkPeople.busy(r, env); if (share <= 0) continue; let rings = this.rings.get(r); if (!rings) this.rings.set(r, (rings = r.loops().map(ring)));
      for (const [i, l] of r.lanes.entries()) n = skate(o, n, end, rings[l[0]]!, l, IDS, k * 256 + i * 64, share, CURB_H + 0.024 + BLADE, env.time, cam, reach, this.tilt()); }
    return n;
  }
}
