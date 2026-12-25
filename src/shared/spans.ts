/** The two high bridges over the Don Valley, along their middle: from where they leave the table land to where they reach it again (outlines and piers © OpenStreetMap contributors, ODbL). */
export interface HighBridge { from: readonly [number, number]; to: readonly [number, number]; /** half the width of its deck */ half: number; /** metres along it to the middle of each pier, and how thick that is */ piers: readonly (readonly [number, number])[]; kind: 'arches' | 'truss' }
export const PRINCE_EDWARD: HighBridge = { from: [-2329, 1705.2], to: [-1859.5, 1718.2], half: 13.1, piers: [[51, 4.4], [80, 4.4], [135.6, 5], [215.3, 5.2], [310.2, 5.2], [392.2, 5]], kind: 'arches' };
export const LEASIDE: HighBridge = { from: [-268.8, -305], to: [-309.5, -700], half: 14, piers: [[39, 3.4], [105, 3.4], [162, 3.4], [219, 3.4], [293, 3.4], [344, 3.4]], kind: 'truss' };
export const HIGH_BRIDGES = [PRINCE_EDWARD, LEASIDE] as const;
/** On or below one of them. */
export const underHigh = (x: number, z: number, more = 0): boolean => HIGH_BRIDGES.some((b) => { const dx = b.to[0] - b.from[0], dz = b.to[1] - b.from[1], L = Math.hypot(dx, dz), t = ((x - b.from[0]) * dx + (z - b.from[1]) * dz) / L, o = (-(x - b.from[0]) * dz + (z - b.from[1]) * dx) / L; return t > -more && t < L + more && Math.abs(o) < b.half + 3 + more; });
