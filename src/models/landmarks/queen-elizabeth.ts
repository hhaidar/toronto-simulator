/**
 * Exhibit hall of the Queen Elizabeth Building (1956, Page and Steele): a roof folded like a paper fan, white on top, whose gables stand glazed over the garden with the fountain. Outline from
 * OpenStreetMap; the walls below are drawn by the facade shader (tools/data/exhibition-buildings.ts lowers them to the valleys of the roof), ridges at the height of the City's massing model.
 * Width of a fold worked out from a photo on Wikimedia Commons against the fountain in front (docs/credits/landmarks.md).
 */
import { Geo, type V3 } from '../../core/geo.ts';
import { defineMaterial, Emit } from '../../core/materials.ts';
import { lookFrom } from './kit.ts';
import type { LandmarkBuild, LandmarkDef } from './types.ts';

/** North-west and south-west corner of the hall; `V`: its depth, less where the stage house of the theatre stands in it. */
const NW = [-3619.5, 537.5] as const, SW = [-3615.2, 596.3] as const, L = Math.hypot(SW[0] - NW[0], SW[1] - NW[1]), U = [(SW[0] - NW[0]) / L, (SW[1] - NW[1]) / L] as const, OUT = [-U[1], U[0]] as const, V = 55, SHORT = 27.4, STAGE = 13, X = -3617, Z = 567, LOW = 9.62, HIGH = 12.05, BAYS = 9;
const ROOF = defineMaterial('lm.qe.roof', { color: [0.84, 0.845, 0.84], rough: 0.7 }), EDGE = defineMaterial('lm.qe.edge', { color: [0.4, 0.27, 0.2], rough: 0.7 }), UNDER = defineMaterial('lm.qe.under', { color: [0.78, 0.76, 0.71], rough: 0.85 }), BAR = defineMaterial('lm.qe.bar', { color: [0.82, 0.82, 0.8], rough: 0.5 }), GLASS = defineMaterial('lm.qe.glass', { color: [0.05, 0.075, 0.09], rough: 0.05, glass: true, noSnow: true, emissive: [1, 0.86, 0.62], emit: 0.5, channel: Emit.Night });
/** u along the west front from north to south, v from it towards the east, y up. */
const P = (u: number, v: number, y: number): V3 => [NW[0] + U[0] * u - OUT[0] * v - X, y, NW[1] + U[1] * u - OUT[1] * v - Z];
function make(hi: boolean): Geo {
  const g = new Geo(), w = L / BAYS, T = 0.24;
  for (let k = 0; k < BAYS; k++) {
    const a = k * w, m = a + w / 2, b = a + w, end = b <= STAGE + 1 ? SHORT : V + 1.2, f = -2.3;
    for (const [p, q, yp, yq] of [[a, m, LOW, HIGH], [m, b, HIGH, LOW]] as const) {
      g.use(ROOF); g.quad(P(p, f, yp + T), P(q, f, yq + T), P(q, end, yq + T), P(p, end, yp + T)); g.use(UNDER); g.quad(P(q, f, yq), P(p, f, yp), P(p, 0.1, yp), P(q, 0.1, yq)); g.use(EDGE); g.quad(P(p, f, yp - 0.03), P(q, f, yq - 0.03), P(q, f, yq + T), P(p, f, yp + T));
      g.use(UNDER); g.quad(P(q, end, yq), P(p, end, yp), P(p, end, yp + T), P(q, end, yq + T));
    }
    // the gable and the glass under it
    g.use(GLASS); g.face3(P(a, -0.06, LOW), P(b, -0.06, LOW), P(m, -0.06, HIGH)); g.quad(P(a, -0.06, 3.4), P(b, -0.06, 3.4), P(b, -0.06, LOW), P(a, -0.06, LOW)); g.use(BAR); g.face3(P(b, end - 0.05, LOW), P(a, end - 0.05, LOW), P(m, end - 0.05, HIGH));
    const bar = (u: number, y0: number, y1: number, r: number): void => { const o = P(u, -0.12, 0); g.box(o[0], (y0 + y1) / 2, o[2], r * 2, y1 - y0, 0.14, 'y'); }; const N = 5; for (let i = 0; i <= N; i++) { const u = a + (w * i) / N, top = HIGH - (Math.abs(u - m) / (w / 2)) * (HIGH - LOW); if (hi || !i) bar(u, 3.4, Math.max(LOW, top), i ? 0.045 : 0.13); } if (hi) for (const y of [3.45, 6.5, LOW]) g.cylinder(P(a, -0.12, y), P(b, -0.12, y), 0.05, 0.05, 4, false);
  } return g;
}
const build = (): LandmarkBuild => ({ geo: make(true), far: make(false), solid: [], lights: [] });
export const queenElizabeth: LandmarkDef = {
  id: 'queen-elizabeth', name: 'Queen Elizabeth Building', blurb: 'Theatre and exhibit hall of 1956 under a folded roof, one of the first in the city. For years the women of the country showed their best baking and sewing here.',
  x: X, z: Z, yaw: 0, clear: [], view: lookFrom(-3642, 584, -3617, 567), build,
};
