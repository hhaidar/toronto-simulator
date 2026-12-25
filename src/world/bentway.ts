/**
 * Those who skate below the Gardiner (src/shared/bentway-ground.ts): on ice, and so only in winter; for the rest of the year a few walk over the same concrete, and some sit or stand about beside it.
 * The other people of the city know only footpaths and pavements. These follow rings round the islands and along the rim of the trail, everybody on one ring equally fast and all the same way round,
 * so that nobody runs into anybody. There is no clip for skating: it is a walk whose steps are stretched over a long glide, with the weight swinging from side to side and the body leaning into every bend.
 * What they have on their feet is in src/app/skates.ts.
 */
import { HUT, ISLES, lane, STAND_SEATS, TRAIL, RAISED_H } from '../shared/bentway-ground.ts';
import { CURB_H } from '../shared/geo-ref.ts';
import { Season, type EnvState } from '../shared/env.ts';
import { DOWNTOWN } from '../shared/sheets.ts';
import { ACT, WHO, type PedState } from '../sim/types.ts';
import { aside, put } from './roof-bars.ts';
import { BLADE, pick, ring, skate, STEP, type Lane, type Ring } from './skating.ts';

/** Metres from the middle of the trail within which it is worth a look, metres from the camera within which somebody is drawn. */
const NEAR = 190, REACH = 105, IDS = 0x32000000, MID = [-2153, 418] as const, STAGE = [-1524, 598] as const;
const ICE: readonly Lane[] = [[0, 3.1, 26, true], [1, 2.35, 21, true], [2, 1.35, 4, true]], DRY: readonly Lane[] = [[1, 1.12, 5, false], [2, 1.0, 1, false]];

export class BentwayPeople {
  private rings: Ring[] | null = null;
  constructor(private readonly tilt: () => Float32Array | null) {}
  /** What share of its people the trail has: from ten in the morning, fullest after work, dark at half past ten. */
  private static busy(h: number): number { return h < 8.5 || h > 22.6 ? 0 : h < 11 ? 0.15 + (h - 8.5) * 0.14 : h < 16 ? 0.5 + (h - 11) * 0.06 : h < 20.5 ? 0.8 + 0.2 * Math.min(1, (h - 16) / 2) : 1 - (h - 20.5) * 0.42; }

  /** Writes them behind the others, from `n` up to `end`; returns how many there are then. */
  people(o: PedState, n: number, end: number, env: EnvState, cam: { x: number; y: number; z: number; yaw: number; pitch: number; walking: boolean }, lodScale: number): number {
    if (!DOWNTOWN || cam.y < 0) return n; const R = REACH / lodScale, ice = env.season === Season.Winter, share = BentwayPeople.busy(env.hour) * (ice ? 1 : Math.max(0.12, Math.min(1, (env.temperature + 2) / 20))) * (env.rain > 0.2 ? 0.45 : 1) * (env.temperature < -17 ? 0.4 : 1), tilt = this.tilt();
    if (Math.hypot(cam.x - MID[0], cam.z - MID[1]) < NEAR) {
      const rings = (this.rings ??= [lane(TRAIL, -1.05, STEP), lane(ISLES[1]!.ring, 1.05, STEP), lane(ISLES[0]!.ring, 1.05, STEP)].map(ring)), y = CURB_H + 0.01 + (ice ? BLADE : 0);
      (ice ? ICE : DRY).forEach((l, i) => { n = skate(o, n, end, rings[l[0]]!, l, IDS, (ice ? 0 : 256) + i * 64, share, y, env.time, cam, R, tilt); });
      // beside the hut, two who wait for each other, and one at the counter
      const c = Math.cos(HUT.yaw), q = Math.sin(HUT.yaw), at = (id: number, u: number, v: number, turn: number, act: number): void => { if (n < end && pick(id + 0.37) < share + 0.15 && share > 0) { const x = HUT.x + c * u + q * v, z = HUT.z - q * u + c * v, [ax, az] = aside(x, CURB_H, z, cam); if (Math.hypot(x - cam.x, z - cam.z) < R) put(o, n++, IDS + (id + 700) * 360 + 1, x + ax, CURB_H + 0.005, z + az, HUT.yaw + turn, act, WHO.Leisure, pick(id)); } };
      if (ice) { at(0, -0.7, -1.95, Math.PI, ACT.Queue); at(1, -1.6, -2.35, Math.PI * 0.85, ACT.Phone); at(2, 5.6, -1.9, -1.4, ACT.Talk); at(3, 6.45, -1.75, 1.7, ACT.Laugh); }
    }
    if (Math.hypot(cam.x - STAGE[0], cam.z - STAGE[1]) < R) STAND_SEATS.forEach(([x, z, yaw], i) => { for (const s of [-0.4, 0.42]) { const id = 900 + i * 2 + (s > 0 ? 1 : 0); if (n < end && pick(id) < share * 0.75) put(o, n++, IDS + id * 360 + 1, x + s, CURB_H + RAISED_H + 0.012, z, yaw, ACT.Sit, WHO.Leisure, pick(id + 0.4)); } });
    return n;
  }
}
