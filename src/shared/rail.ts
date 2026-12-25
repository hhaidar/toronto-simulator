import { WAYS_END, WORLD } from './geo-ref.ts';
import { downtown } from './sheets.ts';

/**
 * How high the railway lies. The land of this model is flat, the railway is not: at Union Station it runs on its viaduct above the streets, west of Simcoe Street
 * it goes down past the stadium into its cut, where Blue Jays Way and Spadina Avenue cross it on bridges. At the end of the data the land closes over it, as the
 * bridge of Bathurst Street does a little further on, and trains come and go in its shade.
 */
/** Top of the viaduct and floor of the cut, metres above the street. */
export const RAIL_H = 5.5, CUT_H = -7;
/** West of this line the bed has a slope or lies in the cut; east of it everything is viaduct. */
export const VIADUCT_X = -396;
/** West of this line the tracks run on under the land. */
export const GATE_X = WORLD.minX - 220;
/** Rails above their bed. */
export const RAIL_TOP = 0.16;

const ROUND = 40, STEP = 10, END = WAYS_END.west, BENDS: readonly [number, number][] = [[END, CUT_H], [-845, CUT_H], [VIADUCT_X - ROUND, RAIL_H]];
const line = (x: number): number => { let i = 1; while (i < BENDS.length - 1 && x > BENDS[i]![0]) i++; const [a, ya] = BENDS[i - 1]!, [b, yb] = BENDS[i]!, t = Math.max(0, Math.min(1, (x - a) / (b - a))); return ya + (yb - ya) * t; };
/** Heights every 10 m, rounded where the slope begins and ends; straight in between, so that meshes cut at `bedLines` match exactly. */
const TABLE = Array.from({ length: Math.ceil((VIADUCT_X + 60 - END) / STEP) + 1 }, (_, k) => { const x = END + k * STEP; if (x - ROUND < END) return line(x); let s = 0; for (let o = -ROUND; o < ROUND; o += 2) s += line(x + o + 1); return s / ROUND; });

/** Height of the railway bed at x. */
export function bedAt(x: number): number {
  if (x >= VIADUCT_X) return RAIL_H; const f = Math.max(0, (x - END) / STEP), i = Math.min(TABLE.length - 2, Math.floor(f)); return TABLE[i]! + (TABLE[i + 1]! - TABLE[i]!) * Math.min(1, f - i);
}
/** Where the bed is as high as the land around it, west of the station: from here to the west the land is open. */
export const OPEN_X = ((): number => { for (let x = VIADUCT_X; x > END; x -= 0.05) if (bedAt(x) <= 0.15) return x; return END; })();
/** Lines of constant x at which the slope changes, between x0 and x1; surfaces and walls need corners there. */
export function bedLines(x0: number, x1: number): number[] {
  const out: number[] = []; for (let k = 1; k < TABLE.length - 1; k++) { const x = END + k * STEP; if (x > x0 + 0.01 && x < x1 - 0.01 && Math.abs(TABLE[k - 1]! + TABLE[k + 1]! - 2 * TABLE[k]!) > 1e-6) out.push(x); }
  if (OPEN_X > x0 + 0.01 && OPEN_X < x1 - 0.01 && !out.some((x) => Math.abs(x - OPEN_X) < 0.2)) out.push(OPEN_X); return out.sort((a, b) => a - b);
}

/**
 * The fly-under of the Bathurst Yard, built in 1983 when GO took the yard over: three tracks go down in a trench from `down` to `west`, pass below the two that change sides above them
 * and come up again between `east` and `up`. Metres along x. `depth` = how much deeper than their neighbours they lie in the tunnel, `roof` = its thickness, `half` = room on both sides of a track.
 */
export const DIVE = { down: -1636, west: -1404.7, east: -1298.5, up: -985, depth: 5.75, roof: 0.4, half: 2.45 } as const;
const EASE = 24, slope = (x: number): number => DIVE.depth * Math.max(0, Math.min(1, (x - DIVE.down - EASE) / (DIVE.west - DIVE.down - EASE * 2), (DIVE.up - EASE - x) / (DIVE.up - DIVE.east - EASE * 2)));
const DEPTHS = Array.from({ length: Math.ceil((DIVE.up - DIVE.down) / STEP) + 1 }, (_, k) => { let s = 0; for (let o = -EASE; o < EASE; o += 2) s += slope(DIVE.down + k * STEP + o + 1); return s / EASE; });
/** How much lower than `bedAt(x)` the tracks of the fly-under lie at x. */
export function diveAt(x: number): number { if (x <= DIVE.down || x >= DIVE.up) return 0; const f = (x - DIVE.down) / STEP, i = Math.min(DEPTHS.length - 2, Math.floor(f)); return DEPTHS[i]! + (DEPTHS[i + 1]! - DEPTHS[i]!) * (f - i); }
/** Lines of constant x at which the slope of the fly-under changes. */
export const DIVE_LINES: readonly number[] = DEPTHS.flatMap((d, k) => (k && k < DEPTHS.length - 1 && Math.abs(DEPTHS[k - 1]! + DEPTHS[k + 1]! - 2 * d) > 1e-6 ? [DIVE.down + k * STEP] : []));

interface Rails { rail: readonly number[][]; /** the pieces in the tunnel */ low?: readonly number[][] }
const ends = (l: readonly number[]): [number, number][] => [[l[0]!, l[1]!], [l[l.length - 2]!, l[l.length - 1]!]], same = (a: readonly number[], b: readonly number[]): boolean => Math.hypot(a[0]! - b[0]!, a[1]! - b[1]!) < 0.05;
/** Which lines of `rail` go down to the tunnel. */
export const diving = (s: Rails): boolean[] => { const mouths = (s.low ?? []).flatMap(ends); return s.rail.map((l) => ends(l).some((e) => mouths.some((m) => same(e, m)))); };
/** The lines of `rail` with those through the tunnel in one piece, as trains take them. */
export function throughRails(s: Rails): number[][] {
  const out = s.rail.map((l) => l.slice()), flip = (l: number[]): number[] => { const o: number[] = []; for (let i = l.length - 2; i >= 0; i -= 2) o.push(l[i]!, l[i + 1]!); return o; };
  for (const t of s.low ?? []) { const [a, b] = ends(t) as [[number, number], [number, number]], i = out.findIndex((l) => ends(l).some((e) => same(e, a))), j = out.findIndex((l, k) => k !== i && ends(l).some((e) => same(e, b))); if (i < 0 || j < 0) continue; const p = same(ends(out[i]!)[1]!, a) ? out[i]! : flip(out[i]!), q = same(ends(out[j]!)[0]!, b) ? out[j]! : flip(out[j]!); out[i] = [...p, ...t.slice(2, -2), ...q]; out.splice(j, 1); }
  return out;
}

/** Buffer stops: where a track ends, and the direction out over its end. Reasons and sources are in tools/data/tracks-check.ts, which also checks that every one stands at the end of a track. */
export const STOPS: readonly (readonly [x: number, z: number, dx: number, dz: number])[] = downtown([
  [-1546.82, 222.83, -0.9984, 0.0574], [-1507.58, 225.24, -0.9982, 0.06], [-1503.52, 229.17, -0.9985, 0.0549], [-1626.82, 206.62, -0.9981, 0.0611], [-1630.83, 218.72, -0.9984, 0.0573], [-1635.73, 214.54, -0.9983, 0.0578],
  [-2337.94, 77.31, 0.9429, 0.333], [-2355.64, 75.3, 0.9434, 0.3316], [-2938.47, -130.92, -0.9427, -0.3337], [-3125.6, -199.2, -0.9491, -0.3149],
]);
