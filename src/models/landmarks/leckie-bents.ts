/**
 * Where Dan Leckie Way goes under the Gardiner Expressway: the pillars on its west side are painted light blue, those on its east side yellow, with a deep blue foot
 * at the ends of the rows and a steel frame round their middle; the beam above carries the name of the street, the next one that of the public space below the expressway.
 * The pillars themselves belong to the city (src/world/expressway.ts), here is only what was added to them: coats of paint a finger thick, frames, letters.
 * After a photograph of July 2026 (docs/credits/landmarks.md). Left out: the posters and patterns of that summer. Guessed: how far the paint reaches on the sides that the photo does not show.
 */
import { Geo, m4, type V3 } from '../../core/geo.ts';
import { defineMaterial } from '../../core/materials.ts';
import { beam, clean, Face, lookFrom } from './kit.ts';
import { letters } from './letters.ts';
import { L, M } from './mats.ts';
import type { LandmarkBuild, LandmarkDef } from './types.ts';

const OX = -1564, OZ = 594, paint = (n: string, color: V3) => defineMaterial(`lm.leckie.${n}`, { color, rough: 0.72 }), SKY = paint('sky', [0.27, 0.56, 0.74]), SUN = paint('sun', [0.95, 0.72, 0.02]), DEEP = paint('deep', [0.02, 0.19, 0.6]);
/** As in `bents` of streets.json: middle, direction across the road, height of the beam's top, its south end; the pillars, from the south. Half a pillar, depth and half width of a beam as expressway.ts has them. */
const BENTS = [
  { x: -1575.57, z: 591.82, nx: -0.2197, nz: 0.9756, top: 7.3, end: 14.45, legs: [12, 1, -10.25, -21.25], coat: SKY, text: 'dan leckie way' },
  { x: -1552.52, z: 596.72, nx: -0.1882, nz: 0.9821, top: 7.3, end: 15.45, legs: [13, 1.5, -9.75, -21.25], coat: SUN, text: 'the bentway' },
] as const, LEG = 0.6, DEEP_BEAM = 1.3, HALF = 0.65, SKIN = 0.02;

function build(): LandmarkBuild {
  const make = (lo: boolean): Geo => {
    const g = new Geo();
    for (const b of BENTS) {
      const m = m4.trs([b.x - OX, 0, b.z - OZ], Math.atan2(-b.nz, b.nx)), under = b.top - DEEP_BEAM, w = new Geo(), W = (LEG + SKIN) * 2, coat = (o: number, y0: number, y1: number, c: number): void => { w.use(c).box(o, (y0 + y1) / 2, 0, W, y1 - y0, W, 'y'); };
      b.legs.forEach((o, i) => {
        const outer = i === 0 || i === 3; if (!outer) { coat(o, 0.12, under - 0.02, b.coat); return; }
        coat(o, 0.12, 1.95, DEEP); coat(o, 1.95, 2.75, b.coat); coat(o, 4.15, under - 0.02, b.coat); if (lo) return;
        w.use(M.galvanised); const R = 1.02, q = (x: number, y: number, z: number): V3 => [o + x * R, y, z * R]; for (const [s, t] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) { beam(w, q(s, 2.72, t), q(s, 4.18, t), 0.07, 0.07); for (const y of [2.76, 4.14]) { beam(w, q(s, y, t), s === t ? q(s, y, -t) : q(-s, y, t), 0.07, 0.07, [0, 1, 0], false); beam(w, q(s, y, t), [o + s * LEG, y, t * LEG], 0.05, 0.05, [0, 1, 0], false); } }
      });
      // the end of the beam, and a short piece of its sides and its underside
      const e = b.end + SKIN, c = b.end - 1.35, y0 = under - SKIN, y1 = b.top + 0.01, h = HALF + SKIN; w.use(b.coat); w.quad([e, y0, h], [e, y0, -h], [e, y1, -h], [e, y1, h]); w.quad([c, y0, h], [e, y0, h], [e, y1, h], [c, y1, h]); w.quad([e, y0, -h], [c, y0, -h], [c, y1, -h], [e, y1, -h]); w.quad([c, y0, -h], [e, y0, -h], [e, y0, h], [c, y0, h]);
      g.append(w, m); if (lo) continue;
      const at = (o: number): [number, number] => [b.x - OX + b.nx * o + b.nz * HALF, b.z - OZ + b.nz * o - b.nx * HALF], f = Face.from(...at(b.end), ...at(-21.25), 0); letters(g, f, 'sans', b.text, 2.1, under + 0.36, 0.62, { depth: 0.004, d: 0.014, face: L.frameDark, tol: 0.02 });
    }
    return clean(g);
  };
  return { geo: make(false), far: make(true), solid: [] };
}

export const leckieBents: LandmarkDef = { id: 'dan-leckie-pillars', name: 'Painted pillars at Dan Leckie Way', blurb: 'Blue on one side of the street, yellow on the other: the way from CityPlace under the expressway to the lake', x: OX, z: OZ, yaw: 0, clear: [], view: lookFrom(-1546, 634, -1564, 594), build };
