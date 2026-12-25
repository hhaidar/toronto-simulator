/**
 * Those who skate below the Gardiner (src/shared/bentway-ground.ts): on ice in winter, on wheels and on foot over the same concrete for the rest of the year, and a few who sit or stand about beside it.
 * The other people of the city know only footpaths and pavements. These follow rings round the islands and along the rim of the trail, everybody on one ring equally fast and all the same way round,
 * so that nobody runs into anybody. There is no clip for skating: it is a walk whose steps are stretched over a long glide, with the weight swinging from side to side and the body leaning into every bend.
 * No skates can be seen on their feet.
 */
import { HUT, ISLES, lane, STAND_SEATS, TRAIL, RAISED_H } from '../shared/bentway-ground.ts';
import { CURB_H } from '../shared/geo-ref.ts';
import { Season, type EnvState } from '../shared/env.ts';
import { ACT, WHO, type PedState } from '../sim/types.ts';
import { aside, put } from './roof-bars.ts';

/** Metres from the middle of the trail within which it is worth a look, metres from the camera within which somebody is drawn. */
const NEAR = 190, REACH = 105, IDS = 0x32000000, STEP = 0.5, TAU = Math.PI * 2, MID = [-2153, 418] as const, STAGE = [-1524, 598] as const;
const pick = (n: number): number => { const v = Math.sin(n * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };
interface Ring { /** x, z, heading as cosine and sine, how sharply it bends to the left (1/m), every STEP metres */ at: Float32Array; n: number; long: number }
function ring(points: number[]): Ring {
  const m = points.length / 2, at = new Float32Array(m * 5), W = 3, P = (i: number, k: number): number => points[(((i % m) + m) % m) * 2 + k]!;
  for (let i = 0; i < m; i++) { const dx = P(i + W, 0) - P(i - W, 0), dz = P(i + W, 1) - P(i - W, 1), l = Math.hypot(dx, dz) || 1; at.set([P(i, 0), P(i, 1), dx / l, dz / l], i * 5); }
  for (let i = 0; i < m; i++) { const a = ((i + m - 5) % m) * 5, b = ((i + 5) % m) * 5, cross = at[a + 2]! * at[b + 3]! - at[a + 3]! * at[b + 2]!; at[i * 5 + 4] = -Math.asin(Math.max(-1, Math.min(1, cross))) / (10 * STEP); } return { at, n: m, long: m * STEP };
}
/** Which ring, m/s, how many on the busiest evening; steps are stretched or not. */
type Lane = readonly [ring: number, pace: number, many: number, glides: boolean];
const ICE: readonly Lane[] = [[0, 3.1, 26, true], [1, 2.35, 21, true], [2, 1.35, 4, true]], DRY: readonly Lane[] = [[0, 2.9, 5, true], [1, 1.12, 9, false], [2, 1.0, 1, false]];

export class BentwayPeople {
  private rings: Ring[] | null = null; private readonly was = new Float32Array(5);
  constructor(private readonly tilt: () => Float32Array | null) {}
  /** What share of its people the trail has: from ten in the morning, fullest after work, dark at half past ten. */
  private static busy(h: number): number { return h < 8.5 || h > 22.6 ? 0 : h < 11 ? 0.15 + (h - 8.5) * 0.14 : h < 16 ? 0.5 + (h - 11) * 0.06 : h < 20.5 ? 0.8 + 0.2 * Math.min(1, (h - 16) / 2) : 1 - (h - 20.5) * 0.42; }
  private along(r: Ring, s: number): Float32Array { const v = ((((s % r.long) + r.long) % r.long) / STEP), i = Math.floor(v) % r.n, j = (i + 1) % r.n, t = v - Math.floor(v), o = this.was; for (let k = 0; k < 5; k++) o[k] = r.at[i * 5 + k]! + (r.at[j * 5 + k]! - r.at[i * 5 + k]!) * t; return o; }

  /** Writes them behind the others, from `n` up to `end`; returns how many there are then. */
  people(o: PedState, n: number, end: number, env: EnvState, cam: { x: number; y: number; z: number; yaw: number; pitch: number; walking: boolean }, lodScale: number): number {
    if (cam.y < 0) return n; const R = REACH / lodScale, ice = env.season === Season.Winter, share = BentwayPeople.busy(env.hour) * (ice ? 1 : Math.max(0.12, Math.min(1, (env.temperature + 2) / 20))) * (env.rain > 0.2 ? 0.45 : 1) * (env.temperature < -17 ? 0.4 : 1), tilt = this.tilt();
    if (Math.hypot(cam.x - MID[0], cam.z - MID[1]) < NEAR) {
      const rings = (this.rings ??= [lane(TRAIL, -1.05, STEP), lane(ISLES[1]!.ring, 1.05, STEP), lane(ISLES[0]!.ring, 1.05, STEP)].map(ring)), y = CURB_H + 0.01;
      (ice ? ICE : DRY).forEach(([k, pace, many, glides], l) => {
        const r = rings[k]!; for (let i = 0; i < many && n < end; i++) {
          const id = (ice ? 0 : 256) + l * 64 + i; if (pick(id + 0.37) > share) continue; // now and then two who came together; everybody drifts a little back and forth on their place
          const gap = r.long / many, close = pick(id + 0.71) < 0.3 && i > 0, w = TAU / (glides ? 1.5 + 0.35 * pick(id + 0.9) : 9), s = ((close ? i - 1 : i) + 0.3 * pick((close ? id - 1 : id) + 0.2)) * gap + (close ? 1.7 : 0) + 0.12 * gap * Math.sin(env.time * 0.11 + (close ? id - 1 : id) * 2.1) + pace * env.time, a = this.along(r, s); if (Math.hypot(a[0]! - cam.x, a[1]! - cam.z) > R) continue;
          const swing = glides ? 0.07 + 0.05 * pick(id + 0.5) : 0.1, beat = env.time * w + id * 2.3, off = swing * Math.sin(beat) + (pick(id + 0.13) - 0.5) * 0.35, x = a[0]! - a[3]! * off, z = a[1]! + a[2]! * off, yaw = Math.atan2(-a[2]!, -a[3]!) - Math.atan2(swing * w * Math.cos(beat), pace) * (glides ? 0.8 : 1), [ax, az] = aside(x, y, z, cam);
          if (glides && tilt) { tilt[n * 2] = -(0.07 + 0.05 * pick(id + 0.6)) * (pace / 3); tilt[n * 2 + 1] = Math.max(-0.26, Math.min(0.26, (-swing * w * w * Math.sin(beat) - pace * pace * a[4]!) / 9.8)); }
          put(o, n++, IDS + id * 360 + 1, x + ax, y, z + az, yaw, ACT.Walk, glides ? WHO.Leisure : WHO.Any, (id * 0.7548776662) % 1, 1.2, glides ? ((env.time * w) / TAU) * 1.42 : pace * env.time);
        }
      });
      // beside the hut, two who wait for each other, and one at the counter
      const c = Math.cos(HUT.yaw), q = Math.sin(HUT.yaw), at = (id: number, u: number, v: number, turn: number, act: number): void => { if (n < end && pick(id + 0.37) < share + 0.15 && share > 0) { const x = HUT.x + c * u + q * v, z = HUT.z - q * u + c * v, [ax, az] = aside(x, CURB_H, z, cam); if (Math.hypot(x - cam.x, z - cam.z) < R) put(o, n++, IDS + (id + 700) * 360 + 1, x + ax, CURB_H + 0.005, z + az, HUT.yaw + turn, act, WHO.Leisure, pick(id)); } };
      if (ice) { at(0, -0.7, -1.95, Math.PI, ACT.Queue); at(1, -1.6, -2.35, Math.PI * 0.85, ACT.Phone); at(2, 5.6, -1.9, -1.4, ACT.Talk); at(3, 6.45, -1.75, 1.7, ACT.Laugh); }
    }
    if (Math.hypot(cam.x - STAGE[0], cam.z - STAGE[1]) < R) STAND_SEATS.forEach(([x, z, yaw], i) => { for (const s of [-0.4, 0.42]) { const id = 900 + i * 2 + (s > 0 ? 1 : 0); if (n < end && pick(id) < share * 0.75) put(o, n++, IDS + id * 360 + 1, x + s, CURB_H + RAISED_H + 0.012, z, yaw, ACT.Sit, WHO.Leisure, pick(id + 0.4)); } });
    return n;
  }
}
