/**
 * Where the land is not flat. Streets and pavements lie at one height in this model, so do nearly all lawns; what rises above them or sinks below them hangs into
 * `RELIEFS`: the ravine in Trinity Bellwoods Park where the dogs run, the ramparts of Fort York and the bank behind its visitor centre, the hill of Canoe Landing Park. The ground, trees, people, animals, the walker and the rays all ask `landAt`, nobody works out heights alone.
 */
import { HILL_BOX, hillHeight } from './canoe-ground.ts';
import { bankHeight, fortHeight } from './fort-ground.ts';
import { CURB_H, WORLD } from './geo-ref.ts';
import { DOWNTOWN } from './sheets.ts';
import { footing, V_BOX, VALLEY } from './valley.ts';

/** `height`: metres above the pavement around it, null or 0 where the land is as it is everywhere. Outside `box` (x0, z0, x1, z1) nobody asks. */
export interface Relief { id: string; box: readonly [number, number, number, number]; height(x: number, z: number): number | null; /** A landmark draws this ground itself, the lawn of the streets stays flat below it. */ own?: true }

const smooth = (t: number): number => { const v = t < 0 ? 0 : t > 1 ? 1 : t; return v * v * (3 - 2 * v); };
/** Distance to a line of x, z pairs (every `step` numbers) and how far along it that is, as piece and share of the piece. */
function along(l: readonly number[], step: number, x: number, z: number, closed: boolean): [number, number, number] {
  let best = 1e18, at = 0, share = 0; const n = l.length / step;
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const a = i * step, b = ((i + 1) % n) * step, ax = l[a]!, az = l[a + 1]!, dx = l[b]! - ax, dz = l[b + 1]! - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))), d = (x - ax - t * dx) ** 2 + (z - az - t * dz) ** 2;
    if (d < best) { best = d; at = i; share = t; }
  }
  return [Math.sqrt(best), at, share];
}
const within = (r: readonly number[], x: number, z: number): boolean => { let c = false; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if (r[i + 1]! > z !== r[j + 1]! > z && x < ((r[j]! - r[i]!) * (z - r[i + 1]!)) / (r[j + 1]! - r[i + 1]!) + r[i]!) c = !c; return c; };

/**
 * The Dog Bowl: a piece of the ravine of Garrison Creek that nobody filled in when the creek was put into a pipe. Its rim runs just inside the paths around it. The asphalt path goes
 * down from the north, along the bottom and up again in the south-west; there are concrete stairs in the east and wooden ones below the Gibson House.
 */
const RIM = [-2590.5, -1079, -2574.5, -1053.8, -2568.8, -1046.2, -2560.4, -1037, -2549.7, -1028.3, -2533.7, -1016, -2516.2, -1001.5, -2504.4, -991, -2491.7, -982.4, -2481.2, -973.4, -2474.8, -965.8, -2471.1, -958.4, -2468.2, -947, -2467.7, -937.4, -2475, -897.6, -2476, -892.2, -2481.1, -875.5, -2488.7, -858.8, -2496.3, -848, -2503.2, -840.1, -2509.2, -834.6, -2517.9, -830.2, -2524.9, -827.7, -2532.3, -826.1, -2549.5, -824.6, -2562, -825.4, -2571, -828.6, -2577.6, -834.6, -2580.8, -843, -2581, -856, -2581, -884, -2581.4, -926, -2582.6, -948, -2582.8, -962, -2590.3, -975, -2600.7, -984, -2615.1, -993.7, -2625, -1001.6, -2630.4, -1009.4, -2632.8, -1017.6, -2633.2, -1026.6, -2630.2, -1037.8, -2625.1, -1046.2, -2613, -1062.7, -2597, -1077.8];
const DEPTH = 7.6, SLOPE = 25;
/** x, z and height of whatever is graded into the slope: the path, then the two flights of stairs. The land beside them follows. */
export const BOWL_PATH = [-2592.2, -1084.1, 0, -2586.5, -1048, -2.9, -2582.7, -1019.6, -5.2, -2579.3, -1009.7, -6, -2572.8, -991.8, -7.1, -2568.7, -984.4, -7.4, -2555.6, -965.1, -7.55, -2545.6, -952.8, -7.6, -2541, -944.2, -7.6, -2541.3, -933.6, -7.5, -2547.4, -921.4, -7.1, -2552.2, -914.4, -6.6, -2563.1, -898.7, -5.1, -2566.7, -890.4, -4.4, -2575.9, -859.4, -1.6, -2583.5, -844.3, -0.1, -2587.8, -840.6, 0] as const;
export const BOWL_STAIRS = [[-2532.1, -1017.9, 0, -2536.7, -1016.4, -1.25, -2542.5, -1014.8, -2.8, -2549, -1011.2, -4.75, -2552.1, -1009.6, -5.7, -2556, -1008.9, -6.6], [-2584.8, -960.9, 0, -2582.5, -963.2, -0.3, -2580.8, -967, -0.9, -2581, -970.4, -1.6, -2582.8, -981.9, -3.9, -2581.8, -989.6, -5.8]] as const;
const GRADED: readonly (readonly [readonly number[], number, number])[] = [[BOWL_PATH, 1.9, 13], ...BOWL_STAIRS.map((s) => [s, 1.3, 6] as const)];
function bowl(x: number, z: number): number {
  const inside = within(RIM, x, z), d = inside ? along(RIM, 2, x, z, true)[0] : 0, s = smooth(d / SLOPE); let y = -DEPTH * s;
  if (s > 0.02) y += s * (0.16 * Math.sin(x * 0.11 + z * 0.047) * Math.sin(z * 0.083 - x * 0.031) + 0.05 * Math.sin(x * 0.37 - z * 0.29)); // trodden, not rolled
  for (const [l, flat, wide] of GRADED) { const [q, i, t] = along(l, 3, x, z, false); if (q >= wide) continue; const a = l[i * 3 + 2]!, b = l[i * 3 + 5]!; y += (a + (b - a) * t - y) * (1 - smooth((q - flat) / (wide - flat))); }
  return y;
}

/** Everything that is not flat. Give each a box that is as small as it can be. */
export const RELIEFS: Relief[] = [...(DOWNTOWN ? HILLS() : []), ...(VALLEY ? [{ id: 'valley', box: [V_BOX.minX, V_BOX.minZ, V_BOX.maxX, V_BOX.maxZ] as [number, number, number, number], own: true as const, height: footing }] : [])];
function HILLS(): Relief[] { return [{ id: 'dogbowl', box: [-2637, -1086, -2464, -820], height: bowl }, { id: 'fort', box: [-2140, 246, -1796, 427], own: true, height: (x, z) => { const y = fortHeight(x, z); return y === null ? null : y - CURB_H; } },
  { id: 'fort-centre', box: [-2360, 308, -2180, 405], own: true, height: (x, z) => { const y = bankHeight(x, z); return y === null ? null : y - CURB_H; } }, { id: 'canoe', box: HILL_BOX, height: hillHeight }]; }

/** Metres that the land lies above the pavement of the streets around, below 0 in a hollow. */
export function landAt(x: number, z: number): number {
  for (const r of RELIEFS) { const [x0, z0, x1, z1] = r.box; if (x > x0 && x < x1 && z > z0 && z < z1) { const y = r.height(x, z); if (y) return y; } } return 0;
}
/** Those whose ground is made from the lawns and paths of the streets. */
export const FOLDS = RELIEFS.filter((r) => !r.own);
/** Does something between these corners touch such land? */
export const isHilly = (x0: number, z0: number, x1: number, z1: number): boolean => FOLDS.some(({ box: b }) => x1 > b[0] && x0 < b[2] && z1 > b[1] && z0 < b[3]);
