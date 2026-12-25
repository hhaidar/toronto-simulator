/**
 * The Bentway: what lies on the ground below the Gardiner Expressway between Garrison Road and Dan Leckie Way. The walk of boards beside the visitor centre of Fort York with its beds,
 * the square of concrete slabs that opens towards Fort York Boulevard, the skate trail in the shape of an eight, the Staging Grounds with their pebbles. World coordinates, metres.
 * Everything hangs on the pillars as the model has them (`bents` of streets.json), because the photographs show it beside them: the map says itself that the trail is only roughly in place.
 * No imports: the ground, the gardener, the landmark (src/models/landmarks/bentway.ts), the people (src/world/bentway.ts) and tools/data/bentway.ts all read this.
 */
export type P2 = readonly [x: number, z: number];

/** Pillars in four rows, from the north: the first beside the steel wall, the walk between the first two. West to east; [bent, x, z]. */
export const ROW1: readonly P2[] = [[-2421.4, 362.8], [-2395.3, 369], [-2376.7, 373.3], [-2358.2, 377.5], [-2333.4, 382.5], [-2311.5, 386.9], [-2290.3, 390.7], [-2271.6, 393.8], [-2252.1, 396.8], [-2232, 400.1], [-2212.2, 403.2], [-2196.3, 405.5], [-2180.3, 408.3], [-2160.1, 411.4], [-2140.9, 414.6], [-2122.1, 417.6], [-2101.2, 421.4], [-2085.6, 423.3]];
export const ROW2: readonly P2[] = [[-2423.4, 370.5], [-2397.1, 376.3], [-2378.3, 380.6], [-2359.7, 384.9], [-2335, 390.6], [-2313, 395], [-2291.7, 398.6], [-2272.9, 401.7], [-2253.5, 405], [-2233.3, 408.3], [-2213.4, 411.3], [-2197.6, 413.7], [-2181.6, 416.2], [-2161.5, 419.5], [-2142.1, 422.5], [-2123.4, 425.5], [-2102.4, 429.1], [-2086.9, 431.4]];
export const ROW3: readonly P2[] = [[-2425.4, 378.3], [-2399.2, 384.8], [-2380.2, 389.1], [-2361.6, 393.2], [-2336.5, 398.5], [-2314.4, 402.9], [-2293, 406.7], [-2274.2, 409.6], [-2254.8, 412.9], [-2234.5, 416.2], [-2214.6, 419.2], [-2198.8, 421.8], [-2182.9, 424.4], [-2162.8, 427.4], [-2143.5, 430.6], [-2124.6, 433.7], [-2103.6, 437], [-2088.2, 439.3]];
export const ROW4: readonly P2[] = [[-2427.4, 386.3], [-2401.1, 392.8], [-2381.9, 396.9], [-2363.3, 401.2], [-2338.2, 406.6], [-2315.8, 410.8], [-2294.4, 414.6], [-2275.5, 417.8], [-2256.2, 421], [-2235.7, 424.1], [-2216, 428.1], [-2200.3, 431.2], [-2184.5, 433.8], [-2164.4, 436.8], [-2145, 440], [-2126.1, 442.8], [-2105.1, 446.4], [-2089.4, 447.2]];
/** Those round the Staging Grounds, per bent from the east side of Dan Leckie Way: from the south. */
export const STAGE_ROWS: readonly (readonly P2[])[] = [[[-1537, 612.6], [-1535.4, 601.2], [-1533.8, 589.9], [-1532.1, 578.5]], [[-1516.3, 606.6], [-1515.4, 598.1], [-1514.4, 589.7], [-1513.4, 581]], [[-1495.2, 605.1], [-1494.6, 599.4], [-1493.7, 590.4], [-1492.8, 581.5]]];
/** Half a pillar. */ export const LEG = 0.6;

/** The kinds of paving that src/render/wgsl/road.wgsl knows by these numbers, beside those of the squares (0 to 6). */
export const PAVE = { slabs: 7, boards: 8, rink: 9, mats: 10, pebbles: 11, painted: 12 } as const;

const flat = (l: readonly P2[]): number[] => l.flatMap((p) => [p[0], p[1]]);
/** Twice the area; less than nothing when it runs against the clock as seen from above. */
export const turn = (r: readonly number[]): number => { let s = 0; for (let i = 0, n = r.length; i < n; i += 2) { const j = (i + 2) % n; s += r[i]! * r[j + 1]! - r[j]! * r[i + 1]!; } return s; };
const ccw = (r: number[]): number[] => { if (turn(r) <= 0) return r; const o: number[] = []; for (let i = r.length - 2; i >= 0; i -= 2) o.push(r[i]!, r[i + 1]!); return o; };
/** Cuts the corners of a closed line again and again. */
function rounded(l: readonly P2[], times: number): number[] {
  let r = l.map((p) => [p[0], p[1]] as [number, number]);
  for (let k = 0; k < times; k++) r = r.flatMap((p, i) => { const q = r[(i + 1) % r.length]!; return [[p[0] * 0.75 + q[0] * 0.25, p[1] * 0.75 + q[1] * 0.25], [p[0] * 0.25 + q[0] * 0.75, p[1] * 0.25 + q[1] * 0.75]] as [number, number][]; });
  return ccw(r.flat());
}
/** A line from pillar to pillar between two rows: `t` metres from the first row towards the second one, between two eastings. */
export function between(a: readonly P2[], b: readonly P2[], t: number, x0: number, x1: number): P2[] {
  const at = a.map((p, i): [number, number] => { const q = b[i]!, l = Math.hypot(q[0] - p[0], q[1] - p[1]); return [p[0] + ((q[0] - p[0]) * t) / l, p[1] + ((q[1] - p[1]) * t) / l]; }), y = (x: number): number => { let i = 0; while (i < at.length - 2 && at[i + 1]![0] < x) i++; const p = at[i]!, q = at[i + 1]!; return p[1] + ((q[1] - p[1]) * (x - p[0])) / (q[0] - p[0]); };
  return [[x0, y(x0)], ...at.filter((p) => p[0] > x0 + 0.5 && p[0] < x1 - 0.5), [x1, y(x1)]];
}
/** What lies between two such lines. */
const strip = (n: readonly P2[], s: readonly P2[]): number[] => ccw(flat([...n, ...s.toReversed()]));

// ---- the walk and its beds --------------------------------------------------------------------------------------------------------------------------
/** From the face of the first row to that of the second, and a little air. Two lengths of it, the square lies between them. */
const AIR = 0.95, WIDE = 8.3 - 2 * AIR;
export interface Walk { /** Both edges, from west to east. */ north: P2[]; south: P2[]; ring: number[] }
const walk = (x0: number, x1: number): Walk => { const north = between(ROW1, ROW2, AIR, x0, x1), south = between(ROW2, ROW1, AIR, x0 - 1.3, x1 - 1.3); return { north, south, ring: strip(north, south) }; };
export const WALKS: readonly Walk[] = [walk(-2424.5, -2307), walk(-2257, -2219)];
export const WALK_WIDTH = WIDE;
/** Beds: outline, mixture of src/world/planting.ts, how full. The narrow ones lie before the steel wall, the broad ones between the second and the third row. */
export interface Border { ring: number[]; recipe: number; full: number }
/** Point beside the visitor centre: metres along its hall, metres from it towards the expressway. Numbers of HALL in fort-ground.ts. */
const wall = (u: number, v: number): P2 => [-2345.1 + u * 0.98603 - v * 0.16658, 361.7 + u * 0.16658 + v * 0.98603];
const front = (u0: number, u1: number): number[] => strip([wall(u0, 17.1), wall(u1, 17.1)], between(ROW1, ROW2, 0.8, wall(u0, 20)[0], wall(u1, 20)[0]));
const broad = (x0: number, x1: number, deep = 9.3): number[] => strip(between(ROW2, ROW1, 0.8, x0 - 1.3, x1 - 1.3), between(ROW2, ROW3, deep, x0 - 3.6, x1 - 3.6));
export const BORDERS: readonly Border[] = [
  { ring: front(-7.5, 27.4), recipe: 3, full: 0.42 }, { ring: front(35, 66), recipe: 0, full: 0.4 }, { ring: front(66.6, 95.5), recipe: 2, full: 0.55 }, { ring: front(99.9, 124.6), recipe: 0, full: 0.42 },
  { ring: broad(-2423, -2388), recipe: 7, full: 0.95 }, { ring: broad(-2384.5, -2347), recipe: 7, full: 0.95 }, { ring: broad(-2347, -2309), recipe: 7, full: 0.95 }, { ring: broad(-2255.5, -2225), recipe: 7, full: 0.95 },
  // three-cornered ones in the square
  { ring: ccw([-2305, 398.6, -2294.4, 397.4, -2302, 405.4]), recipe: 6, full: 0.7 }, { ring: ccw([-2288.6, 411.5, -2277.4, 405.4, -2279.4, 413.6]), recipe: 0, full: 0.6 }, { ring: ccw([-2270.5, 421.5, -2259.6, 417.6, -2262.8, 427.6]), recipe: 6, full: 0.75 }, { ring: ccw([-2250.5, 424.4, -2239.3, 419.4, -2240.6, 428.4]), recipe: 3, full: 0.7 },
];
/** Large slabs from the steel wall to the pavement of Fort York Boulevard. */
export const SQUARE: number[] = ccw(flat([...between(ROW1, ROW2, 0.8, -2309, -2219), [-2220.8, 410.5], [-2221, 419], [-2217.5, 430.6], [-2232, 432.8], [-2247, 433.4], [-2264, 435.8], [-2282, 437.2], [-2318.4, 418], [-2318.6, 409.4], [-2312.4, 402], [-2308.4, 394.9]]));

// ---- the skate trail --------------------------------------------------------------------------------------------------------------------------------
/** The ice, with two islands: a low one round one pillar in the west, and a long one behind a wall of stacked timber, which holds two rows of pillars and further east only one. */
export const TRAIL: number[] = rounded([[-2206, 417.3], [-2198.4, 418.4], [-2182.4, 420.9], [-2162.3, 424.2], [-2142.9, 427.2], [-2124.2, 430.2], [-2104, 433.6], [-2096.6, 433.9], [-2093.8, 430], [-2094.6, 425.2], [-2101, 423.1], [-2112, 421.2], [-2122, 419.5], [-2130, 418], [-2134.6, 414.6], [-2138.4, 410.8], [-2144, 409.6], [-2151, 408.4], [-2159, 405.2], [-2168, 402.9], [-2177, 403.3], [-2185, 404.6], [-2190.6, 407], [-2196.2, 407.6], [-2204, 406.7], [-2210, 406.8], [-2212.2, 410], [-2211.8, 415]], 3);
export const ISLES: readonly { ring: number[]; /** height of its wall above the ground */ high: number }[] = [
  { ring: rounded([[-2204.4, 411.5], [-2205.2, 412.5], [-2204.6, 413.8], [-2196.2, 415.2], [-2195.1, 414.4], [-2195.3, 413], [-2196.6, 412.6]], 3), high: 0.12 },
  { ring: rounded([[-2185, 417], [-2181.8, 417.4], [-2161.7, 420.7], [-2142.3, 423.7], [-2123.6, 426.7], [-2102.8, 430.3], [-2100, 430.8], [-2099.8, 428.1], [-2102.2, 427.9], [-2123.2, 424.3], [-2131.5, 422.9], [-2136.2, 419.8], [-2137.6, 413.4], [-2141.2, 413.1], [-2160, 409.9], [-2180, 406.8], [-2184.6, 407], [-2186.1, 411], [-2186.4, 415]], 3), high: 1.14 },
];
/** Dark slabs south of the ice, where one puts on skates; benches stand along the third row. */
export const MATS: number[] = strip(between(ROW2, ROW3, 4.9, -2207.5, -2099.8), between(ROW3, ROW4, 7.6, -2210.6, -2102.8));
/** Along the third row of pillars, facing the ice: broad chairs for two, and boxes with shrubs between them. Middle and turn. */
const along = (ts: readonly number[], off: number): (readonly [x: number, z: number, yaw: number])[] => ROW3.flatMap((p, i) => { const q = ROW3[i + 1], n = ROW2[i]!; if (!q || p[0] < -2200 || p[0] > -2106) return []; const l = Math.hypot(p[0] - n[0], p[1] - n[1]), nx = (p[0] - n[0]) / l, nz = (p[1] - n[1]) / l; return ts.map((t) => [p[0] + (q[0] - p[0]) * t + nx * off, p[1] + (q[1] - p[1]) * t + nz * off, Math.atan2(nx, nz)] as const); });
export const CHAIRS = along([0.16, 0.38, 0.62, 0.84], 0.55), BOXES = along([0.27, 0.73], 0.62);
/** Beds between the trail and the boulevard, and the slope under the trees north of it. */
export const RINK_BEDS: readonly Border[] = [{ ring: strip(between(ROW4, ROW3, -1.6, -2211, -2181), between(ROW4, ROW3, -4.4, -2212, -2183)), recipe: 4, full: 0.7 }, { ring: strip(between(ROW4, ROW3, -1.6, -2160, -2133), between(ROW4, ROW3, -4.6, -2161, -2134.5)), recipe: 3, full: 0.7 }];

// ---- the Staging Grounds ----------------------------------------------------------------------------------------------------------------------------
export const PEBBLES: number[] = ccw([-1543.6, 576.8, -1543, 598, -1541.6, 609, -1541.4, 619.4, -1518.7, 610.9, -1497.2, 602.6, -1484.6, 597.8, -1484.1, 577.4]);
/** The raised way through the pebbles, middle line, and the platform with seats on its south side; it rises over the first and the last metres. */
export const RAISED: readonly P2[] = [[-1545.4, 591.7], [-1508.6, 595.7], [-1503.2, 598.6], [-1498.6, 604.6]], RAISED_H = 0.2, RAISED_W = 2.2;
export const STAND: readonly [number, number, number, number] = [-1528.4, 595, -1520.6, 600.4];
/** Round tubs of corrugated steel: x, z, radius, height. */
export const TUBS: readonly (readonly [number, number, number, number])[] = [[-1511.6, 591.5, 0.95, 0.78], [-1511.4, 601.6, 0.95, 0.78], [-1512.6, 603.4, 0.75, 0.6], [-1539.6, 586.2, 0.95, 0.78], [-1526.6, 584.6, 1.15, 0.78], [-1524.4, 583.4, 0.75, 0.6], [-1531.6, 604.6, 0.95, 0.78], [-1502.6, 586.4, 0.95, 0.78]];
/** West of Dan Leckie Way: asphalt with bands and discs of paint, where the map has a square. */
export const PAINTED: number[] = ccw([-1612.6, 596.6, -1610.8, 598.3, -1608.9, 599.2, -1605.8, 599.4, -1602.4, 599.2, -1600, 600.8, -1598.7, 603, -1598.1, 605.9, -1595.6, 611, -1586.6, 607.9, -1582.4, 606.6, -1576.2, 608, -1573.6, 565.6, -1610.8, 556.8, -1613.8, 593.6]);

/** Everything flat but the walk, from below upwards: outline, holes, paving, turn of its pattern, millimetres above the pavement. `rim`: the shader hears how far the edge is. */
export interface Floor { ring: number[]; holes?: number[][]; pave: number; turn: number; up: number; rim?: true }
export const FLOORS: readonly Floor[] = [
  { ring: SQUARE, pave: PAVE.slabs, turn: 0.17, up: 5 },
  { ring: MATS, pave: PAVE.mats, turn: 0.16, up: 5 }, { ring: TRAIL, holes: ISLES.map((i) => i.ring), pave: PAVE.rink, turn: 0, up: 10, rim: true },
  { ring: PEBBLES, pave: PAVE.pebbles, turn: 0, up: 6 }, { ring: PAINTED, pave: PAVE.painted, turn: 0, up: 6 },
];
/** The boards of the walk, in the same measure. */ export const WALK_UP = 10;
/** Earth of the beds above the pavement: the steel round them stands a little higher. */
export const EARTH = 0.09, STEEL = 0.16;

// ---- those who skate ----------------------------------------------------------------------------------------------------------------------------------
/** Moves a ring outwards (less than nothing: inwards), point by point. */
export function stepped(ring: readonly number[], out: number): number[] {
  const n = ring.length / 2, way = Math.sign(turn(ring)) || 1, moved: number[] = [];
  for (let i = 0; i < n; i++) { const p = (i + n - 1) % n, q = (i + 1) % n; let ax = ring[i * 2]! - ring[p * 2]!, az = ring[i * 2 + 1]! - ring[p * 2 + 1]!, bx = ring[q * 2]! - ring[i * 2]!, bz = ring[q * 2 + 1]! - ring[i * 2 + 1]!; const la = Math.hypot(ax, az) || 1, lb = Math.hypot(bx, bz) || 1; ax /= la; az /= la; bx /= lb; bz /= lb; let nx = (az + bz) * way, nz = -(ax + bx) * way; const l = Math.hypot(nx, nz) || 1; nx /= l; nz /= l; const k = out / Math.max(0.5, Math.abs(nx * bz - nz * bx)); moved.push(ring[i * 2]! + nx * k, ring[i * 2 + 1]! + nz * k); }
  return moved;
}
/** The same with points at equal steps. */
export function lane(ring: readonly number[], out: number, step = 0.6): number[] {
  const n = ring.length / 2, moved = stepped(ring, out);
  // corners that turned inside out go
  const keep: number[] = []; for (let i = 0; i < n; i++) { const x = moved[i * 2]!, z = moved[i * 2 + 1]!; let d = 1e9; for (let k = 0; k < n; k++) { const a = k * 2, b = ((k + 1) % n) * 2, dx = ring[b]! - ring[a]!, dz = ring[b + 1]! - ring[a + 1]!, t = Math.max(0, Math.min(1, ((x - ring[a]!) * dx + (z - ring[a + 1]!) * dz) / (dx * dx + dz * dz || 1))); d = Math.min(d, Math.hypot(ring[a]! + dx * t - x, ring[a + 1]! + dz * t - z)); } if (d > Math.abs(out) - 0.05) keep.push(x, z); }
  const m = keep.length / 2, o: number[] = []; let left = 0; for (let i = 0; i < m; i++) { const j = (i + 1) % m, dx = keep[j * 2]! - keep[i * 2]!, dz = keep[j * 2 + 1]! - keep[i * 2 + 1]!, l = Math.hypot(dx, dz); let s = left; for (; s < l; s += step) o.push(keep[i * 2]! + (dx * s) / l, keep[i * 2 + 1]! + (dz * s) / l); left = s - l; } return o;
}

/** Seats along the southern edge of the walk, facing it: middle and turn. */
export const WALK_SEATS: readonly (readonly [x: number, z: number, yaw: number])[] = ROW2.flatMap((p, i) => { const q = ROW2[i + 1], n = ROW1[i]!; if (!q || p[0] < -2424 || p[0] > -2316) return []; const l = Math.hypot(p[0] - n[0], p[1] - n[1]), nx = (p[0] - n[0]) / l, nz = (p[1] - n[1]) / l; return (i % 2 ? [0.3, 0.52] : [0.4]).map((t) => [p[0] + (q[0] - p[0]) * t - nx * 1.42, p[1] + (q[1] - p[1]) * t - nz * 1.42, Math.atan2(nx, nz)] as const); });
/** Benches on the platform of the Staging Grounds. */
export const STAND_SEATS: readonly (readonly [x: number, z: number, yaw: number])[] = [[STAND[0] + 1.5, STAND[3] - 0.75, 0], [STAND[2] - 1.5, STAND[3] - 0.75, 0]];
/** The hut where skates are lent out in winter: middle of its floor and turn; its counter looks at the ice. */
export const HUT = ((): { x: number; z: number; yaw: number } => { const i = ROW3.findIndex((p) => p[0] > -2184), n = ROW2[i]!, p = ROW3[i]!, q = ROW3[i + 1]!, l = Math.hypot(p[0] - n[0], p[1] - n[1]), nx = (p[0] - n[0]) / l, nz = (p[1] - n[1]) / l; return { x: p[0] + (q[0] - p[0]) * 0.5 + nx * 3.1, z: p[1] + (q[1] - p[1]) * 0.5 + nz * 3.1, yaw: Math.atan2(nx, nz) }; })();
/** Places on benches for the people of the simulation: two on each, the last number is the bench. */
export const PERCHES: readonly (readonly [x: number, z: number, yaw: number, bench: number])[] = [...WALK_SEATS, ...CHAIRS].flatMap(([x, z, yaw], i) => [-0.36, 0.36].map((s) => [x + Math.cos(yaw) * s, z - Math.sin(yaw) * s, yaw, i] as const));
/** What stands about in winter only: model of props/extras.ts, x, y, z, turn. */
export const WINTER: readonly (readonly [string, number, number, number, number])[] = (() => {
  const c = Math.cos(HUT.yaw), s = Math.sin(HUT.yaw), at = (kind: string, u: number, v: number, turn: number) => [kind, HUT.x + c * u + s * v, 0.15, HUT.z - s * u + c * v, HUT.yaw + turn] as const;
  return [at('skate_hut', 0, 0, 0), at('skate_rack', 4.1, 0.3, 0), at('skate_rack', -4.2, 0.3, 0), at('skate_aid', 2.2, -2.2, 0.4), at('skate_aid', 2.75, -2.05, 0.1), at('skate_aid', 3.35, -2.25, -0.3)];
})();
