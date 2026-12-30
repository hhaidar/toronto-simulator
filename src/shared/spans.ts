/** The two high bridges over the Don Valley, along their middle: from where they leave the table land to where they reach it again (outlines and piers © OpenStreetMap contributors, ODbL). */
export interface HighBridge { from: readonly [number, number]; to: readonly [number, number]; /** half the width of its deck */ half: number; /** metres along it to the middle of each pier, and how thick that is */ piers: readonly (readonly [number, number])[]; kind: 'arches' | 'truss' }
export const PRINCE_EDWARD: HighBridge = { from: [-2329, 1705.2], to: [-1859.5, 1718.2], half: 13.1, piers: [[51, 4.4], [80, 4.4], [135.6, 5], [215.3, 5.2], [310.2, 5.2], [392.2, 5]], kind: 'arches' };
/** Its deck does not lie evenly about that line: metres to the right of it to the northern and to the southern edge. */
export const VIADUCT_EDGES = [-12.3, 10.6] as const;
const alongViaduct = (x: number, z: number): [t: number, o: number, L: number] => { const { from, to } = PRINCE_EDWARD, dx = to[0] - from[0], dz = to[1] - from[1], L = Math.hypot(dx, dz); return [((x - from[0]) * dx + (z - from[1]) * dz) / L, (-(x - from[0]) * dz + (z - from[1]) * dx) / L, L]; };
/** On its deck, and at the two edges where src/world/veil.ts builds the wall. */
export const onViaduct = (x: number, z: number): boolean => { const [t, o, L] = alongViaduct(x, z); return t > -1 && t < L + 1 && o > VIADUCT_EDGES[0] - 1.6 && o < VIADUCT_EDGES[1] + 1.6; }, viaductWall = (x: number, z: number): boolean => { const [t, o, L] = alongViaduct(x, z); return t > -1 && t < L + 1 && VIADUCT_EDGES.some((e) => Math.abs(o - e) < 0.75); };
export const LEASIDE: HighBridge = { from: [-268.8, -305], to: [-309.5, -700], half: 14, piers: [[39, 3.4], [105, 3.4], [162, 3.4], [219, 3.4], [293, 3.4], [344, 3.4]], kind: 'truss' };
export const HIGH_BRIDGES = [PRINCE_EDWARD, LEASIDE] as const;
const beside = (b: HighBridge, x: number, z: number, more: number): boolean => { const dx = b.to[0] - b.from[0], dz = b.to[1] - b.from[1], L = Math.hypot(dx, dz), t = ((x - b.from[0]) * dx + (z - b.from[1]) * dz) / L; return t > -more && t < L + more && Math.abs((-(x - b.from[0]) * dz + (z - b.from[1]) * dx) / L) < b.half + 3; };
/** The low wall of the Leaside Bridge, metres; a railing of steel stands on it (src/world/don-bridges.ts). */
export const LEASIDE_RIM = 0.74, onLeaside = (x: number, z: number): boolean => beside(LEASIDE, x, z, 6);
/** On or below one of them. */
export const underHigh = (x: number, z: number, more = 0): boolean => HIGH_BRIDGES.some((b) => { const dx = b.to[0] - b.from[0], dz = b.to[1] - b.from[1], L = Math.hypot(dx, dz), t = ((x - b.from[0]) * dx + (z - b.from[1]) * dz) / L, o = (-(x - b.from[0]) * dz + (z - b.from[1]) * dx) / L; return t > -more && t < L + more && Math.abs(o) < b.half + 3 + more; });
/** Bridges of steel arches over the lower Don, along the middle of their deck: metres along it to every pier, and for every span between them how low its arch springs (0: straight girders). */
export interface ArchBridge { from: readonly [number, number]; to: readonly [number, number]; half: number; piers: readonly number[]; arches: readonly number[]; /** Spans with low girders, because a road passes close below them. */ slim?: readonly number[] }
export const DUNDAS: ArchBridge = { from: [-1936, 3335], to: [-1808, 3352], half: 9.1, piers: [17.2, 39.3, 81.4, 117], arches: [0, 0, -7.7, 0, 0], slim: [0] };
export const GERRARD: ArchBridge = { from: [-1918, 3032], to: [-1775, 3021], half: 9.6, piers: [23.4, 43.8, 88.4, 126.4], arches: [0, 0, -9.6, -5.7, 0] };
/** Do they carry this place, so that it needs no piers of the plain kind? */
export const archCarried = (x: number, z: number): boolean => [DUNDAS, GERRARD].some((b) => { const dx = b.to[0] - b.from[0], dz = b.to[1] - b.from[1], L = Math.hypot(dx, dz), t = ((x - b.from[0]) * dx + (z - b.from[1]) * dz) / L, o = (-(x - b.from[0]) * dz + (z - b.from[1]) * dx) / L; return t > -2 && t < L + 2 && Math.abs(o) < b.half + 2; });
/** The high footbridge between the two halves of Riverdale Park: metres along it to every pier, and how thick that is. They stand between Bayview Avenue, the tracks, the river and the parkway, whose six lanes lie from 105 to 134. `arches`: from where to where a pair of ribs goes, and how far it comes down. */
export const RIVERDALE = { from: [-1903, 2661], to: [-1749, 2672], piers: [[22.4, 1.1], [34.7, 1.1], [58, 1.6], [101.9, 1.6], [136, 1.5]], arches: [[58.8, 101.1, 8.2], [102.7, 135.2, 1.25]] } as const;
/** Is this trail the one over the high footbridge of Riverdale Park? */
export const onRiverdale = (pts: readonly number[]): boolean => { for (let i = 0; i < pts.length; i += 2) if (Math.hypot(pts[i]! + 1821, pts[i + 1]! - 2667) < 5) return true; return false; };
/** The railway bridge with three arches over the parkway south of Lawrence Avenue (src/world/rail-arches.ts): its two faces, metres to the right of the line; for every arch metres along it, how wide it is, its heights and how far it shifts for every metre to the right, since the roads cross askew. */
export const BELLEVILLE = { from: [2182, -3392.6], to: [2288, -3433.6], sides: [-3.1, 7.1], arches: [{ t: 34.5, wide: 19.6, foot: -15, spring: -9.2, crown: -3.2, skew: -0.586 }, { t: 59.9, wide: 19.6, foot: -16, spring: -10, crown: -3.6, skew: -0.616 }, { t: 92.2, wide: 10.4, foot: -13.8, spring: -8.6, crown: -4.4, skew: -0.525 }] } as const;
export const onBelleville = (x: number, z: number): boolean => Math.hypot(x - 2235, z + 3413) < 40;
