/**
 * Numbers of the former Loblaw Groceterias warehouse at Bathurst Street and Lake Shore Boulevard West (1928, taken down and put up again until 2020, with glass storeys on top), shared by the
 * ground floor (grounds.ts), the rooms behind its glass (halls.ts) and the model (loblaws.ts). Outline from the map, bays measured in the architects' elevations of 2015, windows, caps and glass storeys in photographs of 2021 and 2026
 * (docs/credits/places-loblaws.md). Metres; u runs along a wall from its left end as seen from the street.
 */

/** Middle of the model. */
export const OX = -1717, OZ = 631;
/** Corners: north-west, south-west, south-east, north-east. */
export const RING = [-1761.79, 606.15, -1761.95, 656, -1671.26, 656.24, -1672.07, 606.5] as const;
/** Edges of the outline. */
export const WEST = 0, SOUTH = 1, EAST = 2, NORTH = 3;

/** The covered yard on the east side, behind its wide opening: from the south, 9.5 m deep: the loading dock, the way down to the parking, the room of the bins; `parts` = middles of the walls between them. */
export const DOCK = { u0: 27.9, u1: 46.3, deep: 9.5, head: 4.4, parts: [35.1, 40.7] } as const;
/** The open porch before the doors of the offices, cut out of the south-east corner: from `u0` along Lake Shore Boulevard to the corner, `deep` along the east side. */
export const PORCH = { u0: 76.73, deep: 5.64 } as const;
/** Outline of the ground floor without the porch and the yard. Its walls: west 0, south 1, side and back of the porch 2 and 3, east 4, the yard 5 to 7, east 8, north 9. */
export const GROUND_RING: readonly number[] = ((): number[] => {
  const [, , x0, z0, x1, z1, x2, z2] = RING, along = (ax: number, az: number, bx: number, bz: number) => (u: number, d: number): number[] => { const L = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / L, uz = (bz - az) / L; return [ax + ux * u + uz * d, az + uz * u - ux * d]; }, s = along(x0, z0, x1, z1), e = along(x1, z1, x2, z2);
  return [...RING.slice(0, 4), ...s(PORCH.u0, 0), ...s(PORCH.u0, PORCH.deep), ...e(PORCH.deep, 0), ...e(DOCK.u0, 0), ...e(DOCK.u0, DOCK.deep), ...e(DOCK.u1, DOCK.deep), ...e(DOCK.u1, 0), ...RING.slice(6)];
})();
export const GROUND_BACK = 3, GROUND_YARD = 5, GROUND_NORTH = 9;

/** The pavement along the east wall, world: no doors, lamps or bins of the city there, the model has its own. */
export const LANE: readonly number[] = [-1675, 607.4, -1675, 658, -1669, 658, -1669, 607.4];

/** Top of the glass of the city's own shop fronts, of the openings on the ground floor, of the stone storey; foot of the caps on the piers, foot of the coping (higher in the bays at the corners), top of the new walls. */
export const V = { shop: 3.1, open: 5.6, ledge: 6.35, cap: 16.95, wall: 18.12, high: 18.62, top: 18.6 } as const;
/** Rows of windows on the floors above: sill and head. */
export const ROWS: readonly (readonly [number, number])[] = [[7.2, 9.28], [10.74, 12.86], [14.43, 16.53]];
/** Floor and ceiling of the store on the second floor (as high as two storeys) and of the offices over it. */
export const STORE = [6.3, 13.25] as const, FOURTH = [13.55, 17.2] as const;

export interface Pier { /** middle */ u: number; w: number; /** 2 a corner of the house, 1 beside a corner bay, 0 between two bays */ size: 0 | 1 | 2 }
/** What a bay has on the ground: glass down to the pavement, a window over a wall of stone, the old doorway, the way in to the store with its canopy, the open porch of the offices, a gate. */
export type Foot = 'shop' | 'sill' | 'portal' | 'store' | 'offices' | 'dock' | 'plain';
export interface Bay { u0: number; u1: number; /** windows side by side on each floor */ n: number; foot: Foot }

const p = (u: number, w: number, size: 0 | 1 | 2 = 0): Pier => ({ u, w, size });
export const SOUTH_PIERS: readonly Pier[] = [p(0.95, 1.9, 2), p(7.76, 1.72, 1), ...[14.61, 20.76, 26.9, 33.05, 39.2, 45.35, 51.49, 57.64, 63.89, 70.03, 76.18].map((u) => p(u, 0.9)), p(82.93, 1.72, 1), p(89.74, 1.9, 2)];
export const WEST_PIERS: readonly Pier[] = [p(0.85, 1.7, 2), p(6.15, 1.6, 1), ...[12.75, 18.8, 24.85, 30.95, 37].map((u) => p(u, 0.9)), p(43.45, 1.72, 1), p(48.9, 1.9, 2)];
/** From the south; the old facade goes once around the corner, the rest of this side is new. */
export const EAST_PIERS: readonly Pier[] = [p(0.95, 1.9, 2), p(6.6, 1.72, 1), ...[13, 19.2, 25.3, 31.5, 37.7, 43.8].map((u) => p(u, 1.15)), p(49.17, 1.15)];
const between = (l: readonly Pier[], n: (i: number) => number, foot: (i: number) => Foot): Bay[] => l.slice(1).map((b, i) => ({ u0: l[i]!.u + l[i]!.w / 2, u1: b.u - b.w / 2, n: n(i), foot: foot(i) }));
export const SOUTH_BAYS = between(SOUTH_PIERS, () => 3, (i) => (i < 3 ? 'shop' : i === 3 ? 'portal' : i < 11 ? 'sill' : i < 12 ? 'shop' : 'offices'));
export const WEST_BAYS = between(WEST_PIERS, (i) => (i === 0 || i === 7 ? 2 : 3), (i) => (i === 0 ? 'store' : i === 1 || i === 6 ? 'sill' : 'shop'));
export const EAST_BAYS = between(EAST_PIERS, (i) => (i === 0 ? 2 : 1), (i) => (i === 0 ? 'offices' : i < 3 ? 'sill' : i === 3 ? 'plain' : 'dock'));

/** The north side is new: plain piers with glass from the first floor up, all glass on the ground. It starts beside the tower. */
export const NORTH_FROM = 37.7, NORTH_PIERS: readonly number[] = [39, 45.05, 51.2, 57.35, 63.5, 69.65, 75.8, 81.95], NORTH_W = 1.35, NORTH_END = 87.85;

/** Glass storeys on the roof, set back: x0, z0, x1, z1 and their heights. `box`: two storeys with upright fins that reach out over the one below; its glass stands `inset` behind the edge, `mid` = ceiling of the lower and floor of the upper one, `edge` = floor and roof plates. */
export const ADD = {
  low: { r: [-1755, 619.7, -1677.8, 648.9], v: [17.3, 22.1] }, box: { r: [-1756.98, 617.68, -1675.84, 651.84], v: [22.1, 31.4], inset: 0.58, mid: [26.2, 27], edge: 0.3 },
  high: { r: [-1754.3, 619.7, -1677.8, 647], v: [31.4, 34.95] }, plant: { r: [-1737.6, 619.9, -1696, 639], r2: [-1696, 619.9, -1686.1, 646.4], v: [34.95, 38.9] },
} as const;
