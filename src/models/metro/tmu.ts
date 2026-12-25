/** TMU, until 2025 "Dundas" (1954, tiled again in the eighties): long upright tiles of a strong yellow with the name in tall black letters, a strip of metal, a pale floor, dark slats overhead. Its stairs come down straight onto the platforms. */
import { S, surface } from '../../world/metro-surfaces.ts';
import { line, quarter, type Site, type V2 } from './kit.ts';
import type { SideLook } from './side.ts';
import { STAIR } from './ways.ts';
import { sideStation } from './yonge.ts';

const W = 0.1, B = 0.12, T = {
  tile: surface('tmu.tile', { color: [0.87, 0.75, 0.07], rough: 0.16, pattern: { kind: 'tiles', w: W, h: 0.3, bond: 0.5, joint: 0.004, jointColor: [0.5, 0.45, 0.16], tone: 0.09, tilt: 0.007, edge: 0.004, grime: 0.22 } }), floor: surface('tmu.floor', { color: [0.8, 0.75, 0.65], rough: 0.17, pattern: { kind: 'tiles', w: 0.3, h: 0.3, joint: 0.003, jointColor: [0.55, 0.51, 0.44], tone: 0.05, tilt: 0.0015, edge: 0.001, grime: 0.26 } }),
  slats: surface('tmu.slats', { color: [0.6, 0.555, 0.48], rough: 0.42, metal: 0.2, pattern: { kind: 'paint', w: 1000, h: 0.115, joint: 0.02, jointColor: [0.05, 0.045, 0.04], uneven: 0.02, stain: 0.12 } }), black: surface('tmu.black', { color: [0.05, 0.046, 0.043], rough: 0.95, pattern: { kind: 'cast', tex: 'concrete_wall', grain: 0.6, bump: 1.1, stain: 0.2 } }),
  soffit: surface('tmu.soffit', { color: [0.86, 0.85, 0.8], rough: 0.6, pattern: { kind: 'paint', uneven: 0.02, stain: 0.1 } }),
};
const strip = 1.02, head = 2.42, arc = quarter(9.1, head, 0.8, 0.5, 0, 90, 6), far = quarter(1.0, 2.15, 0.69, 0.8, 90, 180, 8), vault: V2[] = [[9.9, head], ...arc.slice(1), [4.3, 2.94], ...far, [0.31, 2.09], [0, 2.09]], wall = { base: [B, 0.02, S.steelBlack, 0] as [number, number, number, number], courses: [[strip, T.tile], [strip + 0.05, S.stainless, 0.012], [head, T.tile]] as [number, number, number?][] };
const LOOK: SideLook = { wall, hall: { base: wall.base, courses: [[9, T.tile]] }, floor: T.floor, hallFloor: T.floor, ceiling: T.slats, hallCeiling: T.soffit, stair: STAIR, head, vault, vaultMats: vault.slice(1).map((_, i) => (i < 7 ? T.slats : T.black)), lamp: [4.76, 2.945], middle: { wall: T.black, top: 0.5, column: S.steelBlack, pitch: 4.57, girder: 1.75 } };
export function tmu(site: Site): void {
  sideStation(site, { look: LOOK, tile: W, street: 'Yonge St', things: [2, 7], pipes: [[5.3, 2.9, 0.018], [3.6, 2.9, 0.013]], boxes: [T.soffit, T.soffit], ceiling: 2.9, hall: [], on: [], high: 1.16, name: (g, f, u) => { line(g, f, 'geo', 'TMU', u, 1.52, 0.31, S.black, { d: 0.0015, track: 0.1 }); }, small: { every: 9.6, draw: (g, f, u) => { line(g, f, 'geo', 'TMU', u, head - 0.16, 0.085, S.black, { d: 0.0015, track: 0.12 }); } } });
}
