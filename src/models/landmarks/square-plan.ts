/**
 * Plan of the buildings round Yonge–Dundas Square at pavement level: outlines and shops in their real order. The city data tool
 * (tools/data/buildings-hand.ts) puts these ground floors into buildings.json in place of what the City's 3-D model has there, so that the
 * shops get their fronts, rooms and signs like all others; the models in this folder stand on them and use the same lines.
 */
import type { FacadeStyleId, RGB, ShopKind } from '../../shared/city-types.ts';
import { SHOP_TYPES } from '../../shared/shops.ts';

export interface PlanShop { name: string; kind: ShopKind; /** edge of the outline */ e: number; u0: number; u1: number; /** false = invented */ real?: boolean; type?: string }
export interface GroundFloor { name: string; osm: string; outer: number[]; y1: number; style: FacadeStyleId; wall: RGB; glass: RGB; trim: RGB; groundH: number; bayW: number; use: number; frontage: number[]; shops: PlanShop[] }

export const s = (e: number, u0: number, u1: number, name: string, kind: ShopKind, type?: string, real = true): PlanShop => ({ e, u0, u1, name, kind, real, ...(type ? { type } : {}) });
/** A unit to let: paper in the windows, as soon as src/shared/shops.ts has a type for it. */
export const empty = (e: number, u0: number, u1: number): PlanShop => s(e, u0, u1, 'For Lease', 'office', 'vacant' in SHOP_TYPES ? 'vacant' : 'bureau', false);

/** 10 Dundas Street East: Yonge Street front, round corner, Dundas front with the pod below the tall banner, slanting front, corner at Victoria Street. */
export const TENOR: GroundFloor = {
  name: 'The Tenor', osm: 'w366547307', y1: 6.3, style: 12, wall: [118, 119, 120], glass: [92, 112, 116], trim: [58, 60, 63], groundH: 6.1, bayW: 3.75, use: 3,
  outer: [315, -1067, 315, -1008.3, 316.67, -1004.27, 320.7, -1002.6, 329.5, -1002.5, 349.1, -1002.4, 349.1, -1000.3, 359.5, -1000.2, 366.5, -995.6, 367.6, -997.1, 386.2, -984.6, 389.8, -983.4, 393.7, -985.2, 395, -988.9, 400.4, -988.9, 401.1, -1106.6, 382.7, -1106.7, 382.7, -1110.6, 367.1, -1110.7, 367.1, -1107.9, 353.2, -1108, 353.3, -1089.1, 352.6, -1089.1, 352.4, -1066.7],
  frontage: [0, 1, 2, 3, 4, 6, 7, 9, 10, 11, 12, 13, 14, 19],
  shops: [
    s(0, 0.4, 7.2, 'Five Guys', 'fastfood', 'burger'), s(0, 7.2, 12.2, 'Presotea', 'cafe', 'tea'), empty(0, 12.2, 19.5), s(0, 19.5, 26.5, 'Winners', 'fashion', 'fashion'), s(0, 26.5, 32, 'Chipotle', 'fastfood', 'counter'), s(0, 32, 40, 'Little Canada', 'gallery', 'gallery'), s(0, 40, 47, 'The Ballroom Bowl', 'bar', 'pub'), empty(0, 47, 52), s(0, 52, 58.4, 'Shake Shack', 'fastfood', 'burger'),
    s(1, 0.1, 4.26, 'Shake Shack', 'fastfood', 'burger'), s(2, 0.1, 4.26, 'Shake Shack', 'fastfood', 'burger'), s(3, 0.3, 7.6, 'Shake Shack', 'fastfood', 'burger'),
    s(4, 0.6, 12.4, 'Cineplex Cinemas', 'theatre', 'theatre'), s(4, 12.9, 19, 'Starbucks', 'cafe', 'cafe'), s(6, 0.4, 9.9, 'Hard Rock Cafe', 'restaurant', 'burger'), s(7, 0.3, 8, 'Eggslut', 'fastfood', 'burger'),
    empty(9, 0.5, 6.2), s(9, 6.2, 13.6, 'Winners', 'fashion', 'fashion'), empty(9, 13.6, 17.8), s(9, 17.8, 22, "Jack Astor's", 'restaurant', 'bistro'), s(10, 0.1, 3.6, "Jack Astor's", 'restaurant', 'bistro'), s(11, 0.1, 4.1, "Jack Astor's", 'restaurant', 'bistro'),
    s(14, 18.2, 24.9, 'Tim Hortons', 'cafe', 'cafe'), s(19, 6.8, 13.7, 'Kordog', 'fastfood', 'noodles'),
  ],
};

/** Two storeys of limestone on the north-west corner, below the ribbon of lamps, with a door across the corner; beside it on Yonge Street a white front. */
export const LIMESTONE_CORNER: GroundFloor = {
  name: '302 Yonge Street', osm: 'w62003967', y1: 5.1, style: 9, wall: [196, 184, 160], glass: [74, 84, 90], trim: [176, 164, 142], groundH: 4.9, bayW: 4.4, use: 3,
  outer: [268, -1015.5, 268, -1000.4, 292.4, -1000.4, 294.9, -1002.9, 294.9, -1015.5], frontage: [1, 2, 3],
  shops: [s(1, 0.35, 5.6, 'Perfume World', 'beauty', 'cosmetics'), s(1, 5.6, 14.9, 'Rogers', 'electronics', 'electronics'), s(1, 14.9, 24.1, 'Rogers', 'electronics', 'electronics'), s(2, 0.05, 3.45, 'Rogers', 'electronics', 'electronics'), s(3, 0.3, 12.3, 'Rogers', 'electronics', 'electronics')],
};
export const WHITE_FRONT: GroundFloor = {
  name: '306 Yonge Street', osm: 'w62003967', y1: 5.1, style: 12, wall: [214, 215, 213], glass: [70, 84, 92], trim: [60, 62, 66], groundH: 4.9, bayW: 4, use: 3,
  outer: [262, -1031.6, 262, -1015.5, 294.5, -1015.5, 294.5, -1031.6], frontage: [2],
  shops: [s(2, 0.4, 8.8, 'Foot Locker', 'fashion', 'shoes'), empty(2, 8.8, 15.7)],
};

/** 279 Yonge Street: white terracotta round the corner of Dundas Square, chemist on the corner. */
export const TERRACOTTA_CORNER: GroundFloor = {
  name: '279 Yonge Street', osm: 'w127288086', y1: 4.9, style: 9, wall: [226, 222, 210], glass: [66, 78, 84], trim: [206, 202, 190], groundH: 4.7, bayW: 5.4, use: 3,
  outer: [315.1, -909.3, 315.1, -894, 353.7, -893.8, 353.7, -912.1, 317.9, -912.1], frontage: [0, 3, 4],
  shops: [s(0, 0.3, 14.9, 'Shoppers Drug Mart', 'pharmacy', 'pharmacy'), s(4, 0.05, 3.9, 'Shoppers Drug Mart', 'pharmacy', 'pharmacy'), empty(3, 0.4, 6.4), s(3, 6.4, 14.4, 'Canada Post', 'other', 'bureau'), s(3, 14.4, 35.6, 'Shoppers Drug Mart', 'pharmacy', 'pharmacy')],
};

/** Arc of an outline: centre, radius, bearing from–to in degrees (0 = east, 90 = south), pieces. */
/** Corners of an arc, degrees from east towards south. */
export const arcRing = (cx: number, cz: number, r: number, a0: number, a1: number, n: number): number[] => Array.from({ length: n + 1 }, (_, i) => { const a = ((a0 + ((a1 - a0) * i) / n) * Math.PI) / 180; return [cx + Math.cos(a) * r, cz + Math.sin(a) * r]; }).flat().map((v) => Math.round(v * 100) / 100);
/** An outline with every corner rounded by `r`. */
export function rounded(ring: readonly number[], r: number, n: number): number[] {
  const m = ring.length / 2, o: number[] = [], at = (i: number): [number, number] => [ring[((i + m) % m) * 2]!, ring[((i + m) % m) * 2 + 1]!];
  for (let i = 0; i < m; i++) { const [x, z] = at(i), [ax, az] = at(i - 1), [bx, bz] = at(i + 1), la = Math.hypot(ax - x, az - z), lb = Math.hypot(bx - x, bz - z), ux = (ax - x) / la, uz = (az - z) / la, vx = (bx - x) / lb, vz = (bz - z) / lb, half = Math.acos(ux * vx + uz * vz) / 2, t = r / Math.tan(half), k = r / Math.sin(half), h = Math.hypot(ux + vx, uz + vz), cx = x + ((ux + vx) / h) * k, cz = z + ((uz + vz) / h) * k, a = Math.atan2(z + uz * t - cz, x + ux * t - cx); let d = Math.atan2(z + vz * t - cz, x + vx * t - cx) - a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; for (let j = 0; j <= n; j++) { const q = a + (d * j) / n; o.push(Math.round((cx + Math.cos(q) * r) * 100) / 100, Math.round((cz + Math.sin(q) * r) * 100) / 100); } }
  return o;
}
/** One Dundas Street West: an office tower with rounded corners. */
export const ONE_DUNDAS_RING = rounded([206.4, -937.8, 250.6, -937.4, 261.5, -948, 261.5, -955.5, 244.2, -973, 213.6, -973, 196.1, -955.2, 196.1, -948.3], 4.4, 4);
export const ONE_DUNDAS: GroundFloor = {
  name: 'One Dundas West', osm: 'w4321312', y1: 8.6, style: 6, wall: [226, 228, 228], glass: [52, 62, 70], trim: [150, 154, 158], groundH: 7.4, bayW: 4, use: 0, outer: ONE_DUNDAS_RING, frontage: [24],
  shops: [s(24, 13.5, 26.4, 'JOEY', 'restaurant', 'bistro')],
};
/** Drum of the Eaton Centre's main entrance. */
export const DRUM = { x: 281.9, z: -947.9, r: 10.1 };
/** The Eaton Centre at the corner: mall entrance under the drum, H&M in the wing on Dundas Street. */
export const EATON_CORNER: GroundFloor = {
  name: 'CF Toronto Eaton Centre', osm: 'w4321312', y1: 4.74, style: 12, wall: [216, 217, 215], glass: [70, 90, 98], trim: [150, 152, 152], groundH: 4.6, bayW: 3.4, use: 3,
  outer: [244.5, -972.7, 244, -971.1, 261.9, -953.4, 262, -947.4, 250.8, -936.6, 250.4, -928.4, 284.5, -928.4, 285.9, -930, ...arcRing(DRUM.x, DRUM.z, 9.3, 64.5, -64.5, 6), 285.9, -970.7, 283.9, -972.7], frontage: [14, 16],
  shops: [s(14, 0.3, 7.2, 'H&M', 'fashion', 'fashion'), s(14, 7.2, 14.1, 'H&M', 'fashion', 'fashion'), s(16, 0.4, 9.4, 'H&M', 'fashion', 'fashion'), s(16, 9.4, 18.4, 'H&M', 'fashion', 'fashion')],
};
/** Its north block along Yonge Street, with the slanting corner where the bank is. */
export const EATON_NORTH: GroundFloor = {
  name: 'CF Toronto Eaton Centre', osm: 'w4321312', y1: 5.1, style: 12, wall: [214, 215, 213], glass: [74, 96, 104], trim: [70, 74, 78], groundH: 4.9, bayW: 4.2, use: 3,
  outer: [187.9, -928.4, 190, -876.8, 228.9, -876.8, 228.5, -816.7, 294.5, -816.7, 294.5, -918.6, 292.9, -920.3, 284.4, -928.4], frontage: [4, 6],
  shops: [s(4, 8.2, 17.6, 'Eataly', 'grocery', 'grocery'), s(4, 17.6, 27, 'Eataly', 'grocery', 'grocery'), s(4, 41.5, 52, 'Simons', 'fashion', 'fashion'), s(4, 52, 62.5, 'Simons', 'fashion', 'fashion'), s(4, 82, 94, 'Uniqlo', 'fashion', 'fashion'), s(4, 97, 101.7, 'BMO', 'bank', 'bank'), s(6, 0.4, 11.3, 'BMO', 'bank', 'bank')],
};

/** 277 Victoria Street. */
export const SAM_RING = [416.5, -992.6, 416.5, -963.4, 451.2, -963.4, 451.2, -976.7, 453.7, -976.7, 453.7, -982.4, 451.2, -982.4, 451.2, -992.6];
export const VICTORIA_277: GroundFloor = {
  name: '277 Victoria Street', osm: 'w61014140', y1: 5.1, style: 12, wall: [134, 131, 117], glass: [58, 78, 92], trim: [206, 208, 206], groundH: 4.9, bayW: 4.2, use: 0, outer: SAM_RING, frontage: [0],
  shops: [s(0, 1.2, 9.2, 'Toronto Public Health', 'other', 'clinic'), s(0, 19.7, 27.8, 'Toronto Public Health', 'other', 'bureau')],
};

/** HNR Building and Hermant Building on Dundas Square street. */
export const HNR: GroundFloor = {
  name: 'HNR Building', osm: 'w127288025', y1: 5.3, style: 9, wall: [208, 206, 198], glass: [74, 92, 92], trim: [40, 66, 56], groundH: 5, bayW: 3.2, use: 0, outer: [359.7, -912, 359.7, -895.3, 368.1, -895.2, 372.6, -897, 372.6, -912], frontage: [4],
  shops: [s(4, 3.5, 11.6, 'Dundas Square Barbers', 'beauty', 'barber')],
};
export const HERMANT: GroundFloor = {
  name: 'Hermant Building', osm: 'w127288025', y1: 5.3, style: 9, wall: [176, 166, 146], glass: [70, 80, 82], trim: [56, 58, 58], groundH: 5, bayW: 3.09, use: 0, outer: [372.6, -912.25, 372.6, -897, 372.6, -895, 397.25, -895.2, 397.25, -912.25], frontage: [3, 4],
  shops: [s(4, 0.4, 8.4, 'Jewellery & Diamond Center', 'fashion', 'jewelry'), s(4, 13.8, 21.4, 'Qishr Coffee House', 'cafe', 'cafe')],
};

/** A part of the City’s model: outline, place of its middle, height at which it starts. */
export interface Gone { osm: string; ring?: number[]; y?: [number, number] }
export const GROUND_FLOORS: GroundFloor[] = [TENOR, LIMESTONE_CORNER, WHITE_FRONT, TERRACOTTA_CORNER, ONE_DUNDAS, EATON_CORNER, EATON_NORTH, VICTORIA_277, HNR, HERMANT];
/** Parts of the City's 3-D model that go: every part of an outline, or only those whose centre lies in the ring. */
export const REPLACED: Gone[] = [
  { osm: 'w366547307' }, { osm: 'w62003967' }, { osm: 'w127288086' }, { osm: 'w61014140' }, { osm: 'w127288025' },
  // north end of the Eaton Centre with the tower at 1 Dundas West
  { osm: 'w4321312', ring: [180, -980, 180, -816, 300, -816, 300, -980] },
  // Citytv, modelled as a whole in citytv.ts: studios, no shops
  { osm: 'w8033925' },
];
/** Parts that stay for their shops but end at this height; what stood above comes with a model. */
export const CUT: { osm: string; ring?: number[]; y1: number }[] = [
  { osm: 'w27778593', y1: 9.07 },
];
