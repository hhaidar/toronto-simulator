/** 1 Spadina Crescent: the college of 1875 in the middle of Spadina Avenue, and the school of architecture that was built on its north side in 2017. */
import { Geo } from '../../core/geo.ts';
import { addition } from './campus-daniels-new.ts';
import { college } from './campus-daniels-old.ts';
import { ringRect, shift } from './kit.ts';
import type { LandmarkBuild, LandmarkDef } from './types.ts';

const X = -800.2, Z = 826;
function model(hi: boolean): Geo { const g = new Geo(); college(g, hi); addition(g, hi); return g; }

export const daniels: LandmarkDef = {
  id: 'daniels', name: '1 Spadina Crescent', blurb: 'Built as a college in 1875, in the middle of the street, so that Spadina has to go around it. The university added studios under a folded roof on the north side in 2017.',
  x: X, z: Z, yaw: 0, clear: [shift(ringRect(-37.5, -39, 39.5, 23), X, Z)], view: { x: -812, z: 912, yaw: -0.12 },
  build(): LandmarkBuild {
    const at = (x0: number, z0: number, x1: number, z1: number): number[] => shift(ringRect(x0, z0, x1, z1), X, Z);
    return {
      geo: model(true), far: model(false), solid: [at(-29.8, -6, -21.2, 20.3), at(-37, -15.7, -21, -6), at(-21.2, 5, 21.2, 18.2), at(-8.3, 18.2, 8.1, 20.5), at(-3.3, 20.5, 3.5, 22.1), at(21.2, -3.3, 29.7, 20.3), at(21, -15.7, 39.2, -3.3), at(-27.2, -38.7, 29.4, -15.7), at(-21, -15.7, 21, 5)],
      lights: [{ pos: [0.1, 3.9, 23.2], color: [1, 0.82, 0.58], intensity: 7, range: 9 }, { pos: [31.4, 2.7, -18], color: [1, 0.9, 0.75], intensity: 8, range: 9 }, { pos: [-29.6, 2.7, -18], color: [1, 0.9, 0.75], intensity: 8, range: 9 }],
    };
  },
};
