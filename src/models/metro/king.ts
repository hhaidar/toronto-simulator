/** King (1954, walls of the seventies): mottled honey-coloured tiles with the name in maroon, dark red pavers, a ceiling of cream slats, everything over the tracks black. The hall upstairs has orange and yellow mosaic. */
import { S, surface } from '../../world/metro-surfaces.ts';
import { line, quarter, type Site, type V2 } from './kit.ts';
import type { SideLook } from './side.ts';
import { STAIR } from './ways.ts';
import { sideStation } from './yonge.ts';

type RGB = [number, number, number]; const T = 0.2032, B = 0.14, GROUT: RGB = [0.6, 0.5, 0.33];
const K = {
  tile: surface('king.tile', { color: [0.8, 0.6, 0.29], rough: 0.13, pattern: { kind: 'tiles', w: T, h: T, joint: 0.005, jointColor: GROUT, tone: 0.17, tilt: 0.006, edge: 0.004, grime: 0.42 } }), maroon: surface('king.maroon', { color: [0.33, 0.045, 0.09], rough: 0.2 }), base: surface('king.base', { color: [0.74, 0.7, 0.6], rough: 0.4, pattern: { kind: 'paint', uneven: 0.02, stain: 0.3 } }),
  paver: surface('king.paver', { color: [0.47, 0.32, 0.27], rough: 0.36, pattern: { kind: 'tiles', w: 0.2, h: 0.1, bond: 0.5, joint: 0.004, jointColor: [0.3, 0.24, 0.21], tone: 0.14, tilt: 0.005, edge: 0.003, grime: 0.3 } }),
  slats: surface('king.slats', { color: [0.83, 0.79, 0.68], rough: 0.5, pattern: { kind: 'paint', w: 1000, h: 0.15, joint: 0.028, jointColor: [0.07, 0.065, 0.06], uneven: 0.015, stain: 0.1 } }), black: surface('king.black', { color: [0.045, 0.042, 0.04], rough: 0.95, pattern: { kind: 'cast', tex: 'concrete_wall', grain: 0.6, bump: 1.2, stain: 0.2 } }),
  gold: surface('king.gold', { color: [0.9, 0.66, 0.07], rough: 0.14, pattern: { kind: 'tiles', w: 0.052, h: 0.21, joint: 0.004, jointColor: [0.55, 0.42, 0.12], tone: 0.1, tilt: 0.01, edge: 0.003, grime: 0.12 } }), fire: surface('king.fire', { color: [0.85, 0.24, 0.06], rough: 0.14, pattern: { kind: 'tiles', w: 0.052, h: 0.21, joint: 0.004, jointColor: [0.5, 0.2, 0.08], tone: 0.12, tilt: 0.01, edge: 0.003, grime: 0.12 } }),
  check: surface('king.check', { color: [0.68, 0.72, 0.66], rough: 0.3, pattern: { kind: 'tiles', w: 0.1, h: 0.1, joint: 0.002, jointColor: [0.5, 0.53, 0.48], tone: 0.12, tilt: 0.002, edge: 0.001, grime: 0.16 } }), cream: surface('king.ceiling', { color: [0.88, 0.86, 0.8], rough: 0.6, pattern: { kind: 'paint', uneven: 0.02, stain: 0.1, w: 0.61, h: 0.61, joint: 0.006, jointColor: [0.6, 0.58, 0.52] } }),
};
const head = B + 12 * T, far = quarter(1.0, 2.15, 0.69, 0.8, 90, 180, 8), vault: V2[] = [[7.6, head], [7.6, 2.86], [4.96, 2.9], [4.95, 2.98], [4.56, 2.98], [4.55, 2.92], [4.3, 2.94], ...far, [0.31, 2.09], [0, 2.09]];
const LOOK: SideLook = {
  wall: { base: [B, 0.02, K.base, 0], courses: [[head, K.tile]] }, hall: { base: [B, 0.02, K.base, 0], courses: [[0.56, K.gold], [2.03, K.fire], [9, K.gold]] }, floor: K.paver, hallFloor: K.check, ceiling: K.slats, hallCeiling: K.cream, stair: STAIR, head,
  vault, vaultMats: [K.slats, K.slats, S.steelGrey, S.steelGrey, S.steelGrey, ...vault.slice(6).map(() => K.black)], lamp: [4.76, 2.975], middle: { wall: K.black, top: 0.5, column: S.steelBrown, pitch: 4.57, girder: 1.75 },
};
export function king(site: Site): void {
  sideStation(site, { look: LOOK, tile: T, street: 'King St', things: [0, 4], pipes: [[7.3, 2.82, 0.02], [7.22, 2.83, 0.014], [5.2, 2.87, 0.018], [3.6, 2.9, 0.013]], boxes: [K.cream, K.cream], ceiling: 2.87, hall: [18.9, 26, 33.1], on: [34, 11.4, 20], ways: [-50, -20, 26, 61], screens: [-36, 18], clocks: [-4], name: (g, f, u) => { line(g, f, 'geo', 'KING', u, B + 8 * T + 0.022, 0.165, K.maroon, { d: 0.0015, track: 0.24 }); } });
}
