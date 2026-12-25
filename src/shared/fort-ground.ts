/**
 * The ground of Fort York: a level parade, and around it ramparts of earth. A stone wall holds the earth on the inner side; outside the grass runs down
 * over a berm into the dry ditch in the west, and in long slopes to the street and to the railway. One description for the model
 * (landmarks/fort-york.ts) and for whoever stands on it (`fortHeight`), without any import, so that workers can use it. The plan follows OpenStreetMap
 * and an air photo of 2023; heights are the City's survey (parade 82.3 m above the sea, Fort York Boulevard 78.5 m), pressed together to 2.2 m because
 * the city around it is flat.
 */

/** Height of the parade ground. */
export const PARADE = 2.2;
/** Half the thickness of the stone wall. */
export const HALF = 0.45;
/** Distances outside the middle of the wall at which the shape of the slope is given. */
export const OUT = [HALF, 3.6, 7.2, 8.8, 12.4, 26, 30] as const;

/** A corner of the wall: how far the wall rises above the parade, and the heights of the grass outside at the distances `OUT`. */
export interface Knot { x: number; z: number; top: number; y: readonly number[] }
type Shape = Omit<Knot, 'x' | 'z'>;
const WEST: Shape = { top: 1.5, y: [3.67, 3.42, 2, 1.88, 0.32, 0.26, 1.2] }, SOUTH: Shape = { top: 1.1, y: [3.27, 3.08, 1.75, 1.62, 1.05, 0.55, 0.45] }, BATTERY: Shape = { top: 1, y: [3.17, 2.95, 1.7, 1.55, 1, 0.5, 0.4] };
const EAST: Shape = { top: 1.1, y: [3.27, 3.02, 1.15, 1, 0.95, 0.6, 0.5] }, NORTH: Shape = { top: 0.9, y: [3.07, 2.86, 1.65, 1.5, 0.85, 0.35, 0.25] }, HOUSES: Shape = { top: 0.5, y: [2.67, 2.5, 1.5, 1.4, 0.8, 0.35, 0.25] }, LOW: Shape = { top: 0.1, y: [2.28, 2.1, 1.35, 1.25, 0.9, 0.5, 0.4] };
/** An opening for a gun: wall and bank go down to its muzzle. */
const GUN: Shape = { top: 0.4, y: [2.57, 2.3, 1.55, 1.42, 0.9, 0.45, 0.35] };
const k = (x: number, z: number, s: Shape): Knot => ({ x, z, ...s });
/** The wall in two runs, counter-clockwise from above: from the west gate round the south to the east gate (blockhouse 1 stands in it), and round the north back. */
export const RUNS: Knot[][] = [
  [k(-2071.3, 348.9, WEST), k(-2064.6, 382.5, WEST), k(-2075.3, 387.4, WEST), k(-2072.5, 402.3, WEST), k(-2060, 402.6, SOUTH), k(-1964.6, 375.6, SOUTH), k(-1963.6, 379, BATTERY), k(-1961.6, 384.6, BATTERY), k(-1961.3, 384.9, GUN), k(-1960.1, 385.8, GUN), k(-1959.8, 386.1, BATTERY), k(-1957.3, 388.1, BATTERY), k(-1952.5, 389.2, BATTERY), k(-1947.8, 389.4, BATTERY), k(-1942.9, 386.8, BATTERY), k(-1939, 381.8, BATTERY), k(-1938.9, 380.4, BATTERY), k(-1938.8, 380, GUN), k(-1938.55, 378.6, GUN), k(-1938.5, 378.2, BATTERY), k(-1938.2, 376.8, BATTERY), k(-1939.6, 371.6, BATTERY), k(-1940.2, 369.4, SOUTH), k(-1870.9, 349.9, SOUTH), k(-1869.5, 353.2, LOW), k(-1853.7, 350.2, LOW), k(-1854.4, 345.3, SOUTH), k(-1847.2, 343.4, SOUTH), k(-1829.6, 333.6, EAST), k(-1837.8, 325.4, EAST), k(-1845.1, 324.5, EAST), k(-1858.6, 305.6, EAST)],
  [k(-1861.3, 302.1, NORTH), k(-1870, 303.1, NORTH), k(-1918, 308.9, NORTH), k(-1965.2, 282.6, NORTH), k(-1990.5, 275.3, NORTH), k(-1993.6, 277.85, NORTH), k(-1993.9, 278.1, GUN), k(-1995.1, 279.1, GUN), k(-1995.4, 279.35, NORTH), k(-2000.6, 283.6, NORTH), k(-2000.9, 283.85, GUN), k(-2002.1, 284.85, GUN), k(-2002.4, 285.1, NORTH), k(-2007.1, 288.9, NORTH), k(-2014, 285.4, HOUSES), k(-2041.9, 271, HOUSES), k(-2045.6, 269.5, HOUSES), k(-2058, 267.9, HOUSES), k(-2064, 267.1, NORTH), k(-2077.6, 265.4, NORTH), k(-2093.9, 279, NORTH), k(-2110.1, 285.9, WEST), k(-2099.8, 308.7, WEST), k(-2078.4, 313.4, WEST), k(-2072.2, 344.3, WEST)],
];
/** Where the slopes end in the level ground of the city. */
export const EDGE: number[] = [-2136, 262, -2139, 300, -2137, 340, -2136, 354, -2128, 408.5, -2095, 414.5, -2060, 420, -2016.4, 426.4, -1984.6, 425.2, -1960, 416.5, -1936.2, 408.2, -1905, 398, -1873.9, 388.2, -1840, 377, -1806, 365.5, -1796, 345, -1796, 318, -1812, 297, -1848, 284, -1885, 288, -1918, 291, -1940, 279, -1964, 264, -1992, 256, -2030, 252, -2078, 246.5, -2106, 257];
/** The ways through the gates: x, z, height, half the width. In the west over the ditch to the common, in the east down along the bastion. */
export const WAY_WEST: number[][] = [[-2071.75, 346.6, PARADE, 2.35], [-2078, 347.9, 2.08, 2.35], [-2084, 349.1, 1.9, 2.9], [-2100.3, 352.3, 1.35, 3.1], [-2110.8, 353.4, 1.12, 3.3], [-2121, 351.9, 0.66, 4], [-2136.6, 347.6, 0.16, 4.8]];
export const WAY_EAST: number[][] = [[-1859.95, 303.85, PARADE, 2.2], [-1857, 301.7, 2.12, 2.1], [-1854, 301.4, 2, 2], [-1850.6, 304, 1.84, 1.9], [-1846, 309.6, 1.58, 1.8], [-1836.8, 321, 1.1, 1.8]];

const mix = (a: number, b: number, t: number) => a + (b - a) * t, cut = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
/** Edges of a line or ring ready to be asked: start, direction, 1 / length squared. */
const edges = (p: readonly number[], closed: boolean): Float64Array => { const n = p.length / 2, m = closed ? n : n - 1, o = new Float64Array(m * 5); for (let i = 0; i < m; i++) { const j = (i + 1) % n, dx = p[j * 2]! - p[i * 2]!, dz = p[j * 2 + 1]! - p[i * 2 + 1]!; o.set([p[i * 2]!, p[i * 2 + 1]!, dx, dz, 1 / (dx * dx + dz * dz)], i * 5); } return o; };
/** Nearest edge: squared distance, its number, how far along it. The list is reused. */
const HIT: [number, number, number] = [0, 0, 0];
function hit(e: Float64Array, x: number, z: number): typeof HIT { let best = 1e18, at = 0, share = 0; for (let i = 0; i < e.length; i += 5) { const px = x - e[i]!, pz = z - e[i + 1]!, dx = e[i + 2]!, dz = e[i + 3]!, t = cut((px * dx + pz * dz) * e[i + 4]!), qx = px - dx * t, qz = pz - dz * t, d = qx * qx + qz * qz; if (d < best) { best = d; at = i; share = t; } } HIT[0] = best; HIT[1] = at / 5; HIT[2] = share; return HIT; }
const inside = (e: Float64Array, x: number, z: number): boolean => { let c = false; for (let i = 0; i < e.length; i += 5) { const z0 = e[i + 1]!, z1 = z0 + e[i + 3]!; if (z0 > z !== z1 > z && x < (e[i + 2]! * (z - z0)) / e[i + 3]! + e[i]!) c = !c; } return c; };
const WALL = RUNS.flat(), RING = edges(WALL.flatMap((p) => [p.x, p.z]), true), RIM = edges(EDGE, true), GAPS = [RUNS[0]!.length - 1, WALL.length - 1];
const ways = [[WAY_WEST, 6.2], [WAY_EAST, 3.5]].map(([w, stub]) => { const l = w as number[][], e = edges(l.flatMap((q) => [q[0]!, q[1]!]), false), from = [0]; for (let i = 0; i + 1 < l.length; i++) from.push(from[i]! + Math.hypot(e[i * 5 + 2]!, e[i * 5 + 3]!)); return { l, e, from, stub: stub as number, box: [Math.min(...l.map((q) => q[0]!)) - 12, Math.min(...l.map((q) => q[1]!)) - 12, Math.max(...l.map((q) => q[0]!)) + 12, Math.max(...l.map((q) => q[1]!)) + 12] }; });
/** Nearest place of a way (0 = west, 1 = east): distance from its middle, height, half width there, distance from the gate. */
export function near(which: number, x: number, z: number): [number, number, number, number] { const w = ways[which]!, [d, i, t] = hit(w.e, x, z), a = w.l[i]!, b = w.l[i + 1]!; return [Math.sqrt(d), mix(a[2]!, b[2]!, t), mix(a[3]!, b[3]!, t), mix(w.from[i]!, w.from[i + 1]!, t)]; }
/** Distance to the wall. */
export const toWall = (x: number, z: number): number => Math.sqrt(hit(RING, x, z)[0]);

/** Ground under a point of the fort in metres above the carriageways of the city; null where the ordinary ground is. */
export function fortHeight(x: number, z: number): number | null {
  if (x < -2140 || x > -1796 || z < 246 || z > 427) return null; if (x > -2050 && x < -1965 && z > 292 && z < 372) return PARADE; // most of the parade, at once
  if (inside(RING, x, z)) return PARADE; if (!inside(RIM, x, z)) return null;
  const [q, at, t] = hit(RING, x, z), d = Math.sqrt(q), a = WALL[at]!.y, b = WALL[(at + 1) % WALL.length]!.y, e = Math.sqrt(hit(RIM, x, z)[0]), last = OUT.length - 1; let h = 0;
  if (d <= OUT[0]) h = mix(a[0]!, b[0]!, t); else if (d >= OUT[last]!) h = mix(mix(a[last]!, b[last]!, t), 0.15, (d - OUT[last]!) / (d - OUT[last]! + e)); else for (let i = 1; i <= last; i++) if (d <= OUT[i]!) { const s = (d - OUT[i - 1]!) / (OUT[i]! - OUT[i - 1]!); h = mix(mix(a[i - 1]!, b[i - 1]!, t), mix(a[i]!, b[i]!, t), s); break; }
  if (d < 3 && GAPS.includes(at)) h = Math.min(h, PARADE); h = 0.15 + (h - 0.15) * cut(e / 6);
  for (let i = 0; i < 2; i++) { const { box, stub } = ways[i]!; if (x < box[0]! || x > box[2]! || z < box[1]! || z > box[3]!) continue; const [m, y, half, from] = near(i, x, z), over = m - half; if (over <= 0.02) return y; if (over < 12) h = Math.max(h, y - Math.max(0, over - 0.5) * 0.5); if (from > stub) h = Math.min(h, y + over * 0.8); } // a dam over the ditch, a cutting through the bank
  return h;
}

// ---- the bank behind the Visitor Centre: the common reaches up to its glass, a path goes up to the terrace at its eastern end ----
/** Corner of the glass hall and its direction; u runs along it, v towards the expressway. */
export const HALL = { x: -2345.1, z: 361.7, ux: 0.98603, uz: 0.16658, len: 111.7, /** its floor above the street */ floor: 2.35 } as const;
export const TERRACE_WAY: number[][] = [[-2226.5, 383.2, HALL.floor], [-2219, 374.6, 1.75], [-2209, 362.6, 0.85], [-2200.4, 352.2, 0.16]];
const UP = edges(TERRACE_WAY.flatMap((q) => [q[0]!, q[1]!]), false);
export function bankHeight(x: number, z: number): number | null {
  const px = x - HALL.x, pz = z - HALL.z, u = px * HALL.ux + pz * HALL.uz, v = -px * HALL.uz + pz * HALL.ux; if (u < -12 || u > 158 || v < -52 || v > 17) return null;
  let h = 0.15; if (v < (u > 125.4 ? 11 : 5)) { const wide = mix(7.6, 15, cut((u - 45) / 60)), s = cut(1 - (-v - 0.8) / wide) * cut((u + 1.5) / 9) * cut((136 - u) / 10) * (v > 0 && u > 125.4 ? cut((11 - v) / 8) : 1); h = 0.15 + (HALL.floor - 0.15) * s * s * (3 - 2 * s); } else if (u < 111.7 || u > 125.4) return null; if (v >= -0.5 && u >= 111.7 && u <= 125.4) return HALL.floor;
  const [d, i, t] = hit(UP, x, z), y = mix(TERRACE_WAY[i]![2]!, TERRACE_WAY[i + 1]![2]!, t), over = Math.sqrt(d) - 2.7; if (over <= 0) h = y; else if (over < 9) h = Math.min(Math.max(h, y - over * 0.4), Math.max(y + over * 0.5, 0.15)); return h > 0.151 ? h : null;
}
