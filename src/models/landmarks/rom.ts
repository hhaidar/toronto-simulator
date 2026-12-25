/**
 * Royal Ontario Museum on the corner of Bloor Street and Queen's Park: the old wings (rom-wings.ts), the Crystal of 2007 between and above them (rom-crystal.ts,
 * its measures in rom-data.ts), what one sees through its panes (rom-inside.ts), and the square before it. Shown is the state of 2021. The entrance on Bloor
 * Street has been a building site behind hoardings since, and what will stand there in 2027 is not yet to be seen anywhere.
 */
import { Geo } from '../../core/geo.ts';
import { clean, lookFrom, m4, ringRect } from './kit.ts';
import { crystal } from './rom-crystal.ts';
import { footprint, inside, portal } from './rom-inside.ts';
import { between, brickBay, eastWing, entrance, stoneBay, westWing, type Out } from './rom-wings.ts';
import { OBSTACLES, THINGS, square } from './rom-square.ts';
import type { LandmarkDef, PropLight } from './types.ts';

const OX = -80, OZ = 100, here = (l: [number, number, number, number][]): [number, number, number, number][] => l.map(([x, y, z, a]) => [x - OX, y, z - OZ, a]), home = (g: Geo): Geo => clean(g).transformed(m4.translate(-OX, 0, -OZ));

/** What is only drawn from nearby, each about a place of its own: x, z. */
const NEAR = { door: [-27, 102], north: [-40, 32], south: [-40, 172], square: [-74, 28] } as const; type Part = keyof typeof NEAR;
function build(hi: boolean): { geo: Geo; fine: Record<Part, Geo>; panes: Geo; at: Out['at'] } {
  const g = new Geo(), fine = { door: new Geo(), north: new Geo(), south: new Geo(), square: new Geo() }, panes = new Geo(), at: Out['at'] = { stone: [], brick: [], balcony: [] }, o = (k: Part): Out => ({ g, fine: fine[k], hi, at });
  crystal(g, panes, hi); if (hi) inside(g); portal(g, panes, fine.square, hi); eastWing({ ...o('north'), south: fine.south }); entrance(o('door')); westWing(o('door')); between(o('door')); square(g, fine.square, hi);
  return { geo: home(g), fine, panes: panes.transformed(m4.translate(-OX, 0, -OZ)), at };
}

const WARM: [number, number, number] = [1, 0.86, 0.64], spot = (x: number, y: number, z: number, dir: [number, number, number], intensity: number, range: number, cone: number): PropLight => ({ pos: [x - OX, y, z - OZ], color: WARM, intensity, range, dir, cone });
/** After dark the leaning walls are lit from posts along the street, the entrances from above. */
const LIGHTS: PropLight[] = [spot(-90.4, 5, 23.8, [0.22, 0.58, 0.78], 190, 52, 0.8), spot(-103.2, 5, 21.2, [-0.12, 0.52, 0.85], 120, 52, 0.85), spot(-56, 0.9, 19, [0.05, 0.72, 0.7], 90, 46, 0.85), spot(-71, 2.75, 34.2, [0.75, -0.62, -0.2], 16, 11, 1.2), spot(-24.2, 7.4, 102.2, [0.1, -0.99, 0], 16, 12, 1.25), spot(-20, 0.7, 102.2, [-0.45, 0.89, 0], 42, 34, 0.75)];

export const rom: LandmarkDef = {
  id: 'rom', name: 'Royal Ontario Museum', x: OX, z: OZ, yaw: 0,
  blurb: 'Dinosaurs, mummies and bats in a stone palace of 1914 and 1933, with Daniel Libeskind\'s crystal of 2007 breaking out of it over Bloor Street.',
  clear: [[-131, 14, -22, 14, -22, 173, -134.5, 173, -134.5, 100]], bare: [[-125, 17, -40, 17, -40, 34, -73, 31, -125, 31]], view: lookFrom(-34, 3, -80, 32),
  build() { const near = build(true), far = build(false); return { geo: near.geo, far: far.geo, panes: near.panes, pieces: [
        ...(Object.keys(NEAR) as Part[]).map((k) => ({ id: `rom-${k}`, lods: [clean(near.fine[k]).transformed(m4.translate(-NEAR[k][0], 0, -NEAR[k][1]))], maxDist: 110, at: here([[NEAR[k][0], 0, NEAR[k][1], 0]]) })),
        { id: 'rom-bay-stone', lods: [clean(stoneBay(true)), clean(stoneBay(false))], lodDist: [45], maxDist: 260, at: here(near.at.stone) },
        { id: 'rom-bay-brick', lods: [clean(brickBay(false, 0)), clean(brickBay(false, 1))], lodDist: [45], maxDist: 260, at: here(near.at.brick) }, { id: 'rom-bay-balcony', lods: [clean(brickBay(true, 0)), clean(brickBay(true, 1))], lodDist: [45], maxDist: 260, at: here(near.at.balcony) },
      ], solid: [footprint(1.9), ringRect(-50.3, 32.4, -30.1, 172), ringRect(-54.8, 92.6, -26.5, 111.8), ringRect(-26.5, 93.6, -21, 110.8), ringRect(-127.7, 52.6, -106, 158.2), ringRect(-133.8, 158, -106.8, 172.6), ...[65.5, 97.7, 129.9].map((z) => ringRect(-130.5, z, -127.6, z + 6.3)), ringRect(-106.2, 52.4, -50.2, 172.4), ...OBSTACLES], loose: THINGS,
      lights: LIGHTS }; },
};
