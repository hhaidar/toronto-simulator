/**
 * People who go round a rink: everybody on one ring equally fast and all the same way round, so that nobody runs into anybody. There is no clip for skating: it is a walk whose steps
 * are stretched over a long glide, with the weight swinging from side to side and the body leaning into every bend. What they have on their feet is in src/app/skates.ts.
 */
import { ACT, WHO, type PedState } from '../sim/types.ts';
import { aside, put } from './roof-bars.ts';

/** So much higher than the ice does the sole of a skate stand, m. */ export const BLADE = 0.055;
export const STEP = 0.5; const TAU = Math.PI * 2;
/** Is somebody with this number on the ice? Numbers as `skate` gives them: the trail below the Gardiner has three rings in winter, City Hall and Lake Devo have three each. */
export const onSkates = (id: number): boolean => { const k = ((id & 0xffffff) - 1) / 360, at = id >>> 24; return (at === 0x32 && k < 192) || (at === 0x33 && k < 512); };
export const pick = (n: number): number => { const v = Math.sin(n * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };
export interface Ring { /** x, z, heading as cosine and sine, how sharply it bends to the left (1/m), every STEP metres */ at: Float32Array; n: number; long: number }
export function ring(points: number[]): Ring {
  const m = points.length / 2, at = new Float32Array(m * 5), W = 3, P = (i: number, k: number): number => points[(((i % m) + m) % m) * 2 + k]!;
  for (let i = 0; i < m; i++) { const dx = P(i + W, 0) - P(i - W, 0), dz = P(i + W, 1) - P(i - W, 1), l = Math.hypot(dx, dz) || 1; at.set([P(i, 0), P(i, 1), dx / l, dz / l], i * 5); }
  for (let i = 0; i < m; i++) { const a = ((i + m - 5) % m) * 5, b = ((i + 5) % m) * 5, cross = at[a + 2]! * at[b + 3]! - at[a + 3]! * at[b + 2]!; at[i * 5 + 4] = -Math.asin(Math.max(-1, Math.min(1, cross))) / (10 * STEP); } return { at, n: m, long: m * STEP };
}
/** Which ring, m/s, how many on the busiest evening; steps are stretched or not. */
export type Lane = readonly [ring: number, pace: number, many: number, glides: boolean];
const was = new Float32Array(5);
function along(r: Ring, s: number): Float32Array { const v = ((((s % r.long) + r.long) % r.long) / STEP), i = Math.floor(v) % r.n, j = (i + 1) % r.n, t = v - Math.floor(v); for (let k = 0; k < 5; k++) was[k] = r.at[i * 5 + k]! + (r.at[j * 5 + k]! - r.at[i * 5 + k]!) * t; return was; }

/** Writes those of one ring behind the others, from `n` up to `end`; returns how many there are then. `first` = number of the first of them, counted from `ids`. */
export function skate(o: PedState, n: number, end: number, r: Ring, [, pace, many, glides]: Lane, ids: number, first: number, share: number, y: number, time: number, cam: { x: number; y: number; z: number; yaw: number; pitch: number; walking: boolean }, reach: number, tilt: Float32Array | null): number {
  for (let i = 0; i < many && n < end; i++) {
    const id = first + i; if (pick(id + 0.37) > share) continue; // now and then two who came together; everybody drifts a little back and forth on their place
    const gap = r.long / many, close = pick(id + 0.71) < 0.3 && i > 0, w = TAU / (glides ? 1.5 + 0.35 * pick(id + 0.9) : 9), s = ((close ? i - 1 : i) + 0.3 * pick((close ? id - 1 : id) + 0.2)) * gap + (close ? 1.7 : 0) + 0.12 * gap * Math.sin(time * 0.11 + (close ? id - 1 : id) * 2.1) + pace * time, a = along(r, s); if (Math.hypot(a[0]! - cam.x, a[1]! - cam.z) > reach) continue;
    const swing = glides ? 0.07 + 0.05 * pick(id + 0.5) : 0.1, beat = time * w + id * 2.3, off = swing * Math.sin(beat) + (pick(id + 0.13) - 0.5) * 0.35, x = a[0]! - a[3]! * off, z = a[1]! + a[2]! * off, yaw = Math.atan2(-a[2]!, -a[3]!) - Math.atan2(swing * w * Math.cos(beat), pace) * (glides ? 0.8 : 1), bend = a[4]!, [ax, az] = aside(x, y, z, cam);
    if (glides && tilt) { tilt[n * 2] = -(0.07 + 0.05 * pick(id + 0.6)) * (pace / 3); tilt[n * 2 + 1] = Math.max(-0.26, Math.min(0.26, (-swing * w * w * Math.sin(beat) - pace * pace * bend) / 9.8)); }
    put(o, n++, ids + id * 360 + 1, x + ax, y, z + az, yaw, ACT.Walk, glides ? WHO.Leisure : WHO.Any, (id * 0.7548776662) % 1, 1.2, glides ? ((time * w) / TAU) * 1.42 : pace * time);
  }
  return n;
}
