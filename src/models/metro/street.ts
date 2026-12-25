/**
 * What the street sees of the subway: granite walls and steel rails round the opening in the pavement, a gate with the name of the station over its far end and a
 * lit post at the first step. Frame: the middle of the top edge of the stairs, on the pavement; the stairs go down towards -Z.
 */
import { Geo, type V2 } from '../../core/geo.ts';
import type { PropSpec } from '../props/kit.ts';
import { P } from '../props/mats.ts';
import { board, Face, lettersWidth, line, plate, quarter, tube } from './kit.ts';

/** Thickness of the walls, their height above the pavement, how far they come out before the first step. */ const T = 0.2, H = 0.98, OUT = 0.22;
/** Height of the lower edge of the name, of the name itself. */ const GATE = 2.42, NAME = 0.44;
export interface Mouth { /** clear width */ width: number; /** length of the opening */ open: number; name: string }
/** The walls, for whoever walks into them: from (x0, z0) to (x1, z1), half as thick as r. */
export const wallsOf = (m: Mouth): { x0: number; z0: number; x1: number; z1: number; r: number }[] => { const x = m.width / 2 + T / 2, z = -m.open - T / 2; return [{ x0: x, z0: OUT - T / 2, x1: x, z1: z, r: T / 2 }, { x0: -x, z0: OUT - T / 2, x1: -x, z1: z, r: T / 2 }, { x0: -x, z0: z, x1: x, z1: z, r: T / 2 }]; };
/** The ground that all this takes: metres aside, metres down the stairs. */
export const footprint = (m: Mouth): [number, number][] => { const x = m.width / 2 + T; return [[-x, -OUT], [x, -OUT], [x, m.open + T], [-x, m.open + T]]; };
export const mouthLights = (m: Mouth): NonNullable<PropSpec['lights']> => [{ pos: [0, GATE - 0.1, -m.open + 0.3], color: [1, 0.96, 0.9], intensity: 4.5, range: 10, dir: [0, -0.85, 0.5], cone: 1.3 }, { pos: [m.width / 2 + T / 2, 3.1, OUT - 0.1], color: [1, 0.95, 0.9], intensity: 1.6, range: 7 }];

const word = (g: Geo, f: Face, t: string, u: number, v: number, h: number, most: number, mat: number, d: number): void => { line(g, f, 'geo', t, u, v, h, mat, { d, sx: Math.min(1, most / lettersWidth('geo', t, h)) }); };
const bullet = (g: Geo, f: Face, u: number, v: number, r: number, d: number): void => { plate(g.use(P.boxGold), f, quarter(u, v, r, r, 0, 345, 23), [], d); line(g, f, 'sans', '1', u, v - r * 0.5, r * 1.02, P.ink, { d: d + 0.002 }); };

/** `lod` 0 close by, 1 from across the street, 2 far away. */
export function mouth(m: Mouth, lod: 0 | 1 | 2): Geo {
  const g = new Geo(), w = m.width / 2, x = w + T / 2, L = m.open + T, zc = (OUT - L) / 2, len = OUT + L, slab = (cx: number, cz: number, sx: number, sz: number) => { if (lod) g.use(P.granite).box(cx, H / 2, cz, sx, H, sz, 'y'); else g.use(P.granite).bevelBox(cx, H / 2 - 0.01, cz, sx, H + 0.02, sz, 0.01); g.use(P.granite)[lod ? 'box' : 'bevelBox'](cx, H + 0.02, cz, sx + 0.05, 0.05, sz + 0.05, (lod ? '' : 0.012) as never); };
  for (const e of [-1, 1]) slab(e * x, zc, T, len); slab(0, -L + T / 2, 2 * w, T);
  // a kerb of granite on either side of the first step keeps rain water out
  g.use(P.yellow).box(0, 0.004, 0.05, 2 * w, 0.006, 0.09, 'Yxz');
  // rails on the walls, and one more inside for the hand
  g.use(P.stainless); const top = H + 0.17, R = lod === 2 ? 5 : 9; for (const e of [-1, 1]) { tube(g, [[e * x, H + 0.03, OUT - 0.08], [e * x, top, OUT - 0.08], [e * x, top, -L + T / 2]], 0.021, R, 0.07); if (!lod) for (let z = -0.9; z > -L + 0.4; z -= 1.2) g.cylinder([e * x, H + 0.03, z], [e * x, top, z], 0.011, 0.011, 7, false); }
  tube(g, [[-x, top, -L + T / 2], [x, top, -L + T / 2]], 0.021, R);
  // the gate over the far end
  const z = -L + T / 2, W = 2 * x + 0.12; g.use(P.charcoal); for (const e of [-1, 1]) g.box(e * x, (H + GATE + NAME) / 2 + 0.02, z, 0.09, GATE + NAME - H, 0.09, 'yY'); if (lod === 2) g.box(0, GATE + NAME / 2, z, W, NAME, 0.13); else g.bevelBox(0, GATE + NAME / 2, z, W, NAME, 0.13, 0.012);
  for (const e of [1, -1]) {
    const f = new Face([0, 0, z + e * 0.066], e, 0, 1); plate(g.use(P.blue), f, [[-W / 2 + 0.03, GATE + 0.03], [W / 2 - 0.03, GATE + 0.03], [W / 2 - 0.03, GATE + NAME - 0.03], [-W / 2 + 0.03, GATE + NAME - 0.03]], [], 0.001); if (lod === 2) continue;
    bullet(g, f, -W / 2 + 0.25, GATE + NAME / 2, 0.14, 0.003); word(g, f, m.name, 0.2, GATE + 0.215, 0.135, W - 0.62, P.boxWhite, 0.003); word(g, f, 'SUBWAY', 0.2, GATE + 0.085, 0.065, W - 0.62, P.boxGold, 0.003);
  }
  g.use(P.led).box(0, GATE - 0.012, z + 0.02, W - 0.3, 0.024, 0.06, 'Y');
  // a lit box on a post by the first step, to be seen from far along the street
  const px = x, pz = OUT - 0.1; g.use(P.charcoal).cylinder([px, H, pz], [px, 2.72, pz], 0.04, 0.04, lod === 2 ? 6 : 14, false); const by = 3.05; g[lod === 2 ? 'box' : 'bevelBox'](px, by, pz, 0.66, 0.66, 0.16, (lod === 2 ? '' : 0.014) as never);
  for (const e of [1, -1]) { const f = new Face([px, by, pz + e * 0.081], e, 0, 1), q = (a: number, b: number, c: number, d: number): V2[] => [[a, b], [c, b], [c, d], [a, d]]; plate(g.use(P.boxWhite), f, q(-0.3, -0.3, 0.3, 0.3), [], 0.001); if (lod === 2) continue; plate(g.use(P.blue), f, q(-0.3, -0.3, 0.3, -0.1), [], 0.002); word(g, f, 'SUBWAY', 0, -0.225, 0.075, 0.52, P.boxWhite, 0.004); bullet(g, f, 0, 0.1, 0.16, 0.003); }
  return g;
}
