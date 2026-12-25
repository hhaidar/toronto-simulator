/**
 * Joints of the elevated walkway round Nathan Phillips Square: landings at the heads of its two flights, walls where a deck ends, plates between two decks,
 * and the gates, that is where a parapet opens onto the next piece. World coordinates throughout.
 */
import { Geo } from '../../core/geo.ts';
import { defineMaterial } from '../../core/materials.ts';
import { ccw, lookFrom, ringRect } from './kit.ts';
import { M } from './mats.ts';
import type { LandmarkDef } from './types.ts';

/** The deck of the walkway, the roof of the podium, height and thickness of a parapet. */
const OX = -20, OZ = -640, DECK = 4.1, ROOF = 7.45, UP = 1.1, WALL = 0.22;
const CONC = defineMaterial('lm.np.concrete', { color: [0.635, 0.615, 0.58], rough: 0.88, tex: 'concrete' });

/** Where a parapet opens: x0, z0, x1, z1 and the floor there. Whoever draws a parapet leaves these out, and tools/data/footholds.ts takes them as open in any case. */
export type Gate = readonly [x0: number, z0: number, x1: number, z1: number, floor: number];
/** Landings of the west and the east flight, both corners, the bridge over Queen Street, the bridge to the skate pavilion on either side, the link to the podium. */
export const GATES: readonly Gate[] = [
  [-73.3, -587.5, -71.1, -587.08, DECK], [27.8, -587.88, 30, -587.44, DECK], [-89.08, -587.5, -83.15, -587.08, DECK], [40.08, -587.98, 46.04, -587.54, DECK],
  [-82.04, -581.32, -78.48, -580.88, DECK], [-83.24, -616.18, -82.8, -611.02, DECK], [-75.9, -616.18, -75.66, -611.02, DECK], [39.78, -712, 40.22, -709.82, ROOF],
];

/**
 * A path along the middle of a deck, cut at the gates in its parapets: with points where they begin and end, and which stretches (metres along the path) go
 * without a parapet on the left and on the right. `ox`, `oz`: origin of the model the path is in.
 */
export function gated(path: readonly number[], half: number, ox: number, oz: number): { path: number[]; skipL: [number, number][]; skipR: [number, number][] } {
  const out = { path: [path[0]!, path[1]!], skipL: [] as [number, number][], skipR: [] as [number, number][] }; let done = 0;
  for (let i = 0; i + 3 < path.length; i += 2) {
    const ax = path[i]!, az = path[i + 1]!, L = Math.hypot(path[i + 2]! - ax, path[i + 3]! - az), dx = (path[i + 2]! - ax) / L, dz = (path[i + 3]! - az) / L, at: number[] = [];
    for (const [x0, z0, x1, z1] of GATES) {
      const t = [x0, x1].flatMap((x) => [z0, z1].map((z) => (x - ox - ax) * dx + (z - oz - az) * dz)), mx = (x0 + x1) / 2 - ox - ax, mz = (z0 + z1) / 2 - oz - az, side = mz * dx - mx * dz, a = Math.max(0, Math.min(...t)), b = Math.min(L, Math.max(...t));
      if (Math.abs(Math.abs(side) - half + WALL / 2) > 0.2 || b - a < 0.05) continue; at.push(a, b); (side < 0 ? out.skipL : out.skipR).push([done + a - 0.01, done + b + 0.01]);
    }
    for (const t of at.sort((p, q) => p - q)) if (t > 0.02 && t < L - 0.02) out.path.push(ax + dx * t, az + dz * t); out.path.push(path[i + 2]!, path[i + 3]!); done += L;
  }
  return out;
}

/** Box between two corners, world coordinates. */
const block = (g: Geo, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, skip = ''): void => { g.box((x0 + x1) / 2 - OX, (y0 + y1) / 2, (z0 + z1) / 2 - OZ, x1 - x0, y1 - y0, z1 - z0, skip); };
/** Landing at the head of a flight that lies against the north side of the walkway: from x = `head` on towards `s`, up to the edge `z` of the walkway. */
function landing(g: Geo, hi: boolean, head: number, s: number, z: number): void {
  const far = head + s * 2.6, end = far + s * WALL, a = Math.min(head, end), b = Math.max(head, end), out = -590.39, y0 = DECK - 0.45, top = DECK + UP;
  g.use(M.concrete); g.quad([a - OX, DECK, z - OZ], [b - OX, DECK, z - OZ], [b - OX, DECK, out - OZ], [a - OX, DECK, out - OZ]);
  g.use(CONC); block(g, a, y0, out, b, DECK - 0.02, z, hi ? 'Y' : 'YZ'); block(g, Math.min(head - s * 0.3, end), y0, out, Math.max(head - s * 0.3, end), top, out + 0.24, hi ? '' : 'y'); block(g, Math.min(far, end), y0, out + 0.24, Math.max(far, end), top, z, hi ? 'zZ' : 'yzZ');
  if (hi) g.cylinder([far - s * 0.5 - OX, 0.1, -589.1 - OZ], [far - s * 0.5 - OX, y0, -589.1 - OZ], 0.3, 0.3, 18, false);
}
function build(hi: boolean): Geo {
  const g = new Geo(); landing(g, hi, -70.9, -1, -587.4); landing(g, hi, 27.6, 1, -587.77); g.use(CONC); const wall = (x0: number, z0: number, x1: number, z1: number, floor: number, under = 1): void => block(g, x0, floor - under, z0, x1, floor + UP, z1, hi ? '' : x1 - x0 > z1 - z0 ? 'yxX' : 'yzZ');
  // where the decks end: both ends of the south side, the west side, the east side beside the link
  wall(-89.3, -587.64, -89.3 + WALL, -581, DECK); wall(46.3 - WALL, -587.9, 46.3, -581.5, DECK); wall(-89.6, -699, -83.2, -699 + WALL, DECK); wall(39.89, -712, 46.29, -712 + WALL, ROOF);
  // sides of the bridge to the skate pavilion and of the link
  wall(-82.92, -616.4, -75.9, -616.4 + WALL, DECK, 0.6); wall(-82.92, -610.8 - WALL, -75.9, -610.8, DECK, 0.6);
  wall(34.75, -715, 40.1, -715 + WALL, ROOF, 0.7); if (hi) wall(40.1 - WALL, -715 + WALL, 40.1, -712, ROOF, 0.7); wall(34.75, -709.6 - WALL, 39.89, -709.6, ROOF, 0.7);
  // between the west and the south side; between the ramp and the podium, which it meets at an angle
  if (!hi) return g; block(g, -89.3, DECK - 1, -587.62, -82.93, DECK - 0.003, -587.38); g.extrude(ccw([-0.35, -702.7, 0.5, -705.95, 0.5, -706.15, -0.35, -706.15].map((v, i) => v - (i % 2 ? OZ : OX))), ROOF - 0.7, ROOF - 0.003, { bottom: true }); wall(-0.55, -706.15, 0.55, -706.15 + WALL, ROOF, 0.7);
  // a post on either side of each gate; the pavilion has a rail of glass, which ends in posts of its own
  for (const [x0, z0, x1, z1, y] of GATES) { if (x1 - x0 < 0.3) continue; const x = (x0 + x1) / 2, z = (z0 + z1) / 2, e = 0.17; if (x1 - x0 > z1 - z0) for (const p of [x0 - 0.11, x1 + 0.11]) block(g, p - 0.13, y, z - e, p + 0.13, y + UP + 0.05, z + e, 'y'); else for (const p of [z0 - 0.11, z1 + 0.11]) block(g, x - e, y, p - 0.13, x + e, y + UP + 0.05, p + 0.13, 'y'); }
  return g;
}

export const squareLandings: LandmarkDef = {
  id: 'square-landings', name: '', blurb: '', x: OX, z: OZ, yaw: 0, clear: [], view: lookFrom(-60, -600, -72, -588),
  /** The lower half of each flight, where nobody fits underneath, and the columns of the landings: the crowd goes round them. */
  build: () => ({ geo: build(true), far: build(false), solid: [ringRect(-67, -590.42, -60.35, -587.4), ringRect(17.35, -590.42, 24, -587.65), ringRect(-73.3, -589.4, -72.7, -588.8), ringRect(29.4, -589.4, 30, -588.8)] }),
};
