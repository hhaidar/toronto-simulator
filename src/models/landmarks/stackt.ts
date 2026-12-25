/**
 * STACKT market, 28 Bathurst Street: some hundred and twenty shipping containers round two courtyards beside the railway, opened in 2019 (LGA Architectural Partners). One comes in through
 * the gate at the south end of the Bathurst Street front, goes along the lane past the shops, and ends at the clubhouse in the west. Plan, storeys and colours from photographs taken from
 * above and from the ground, outlines from OpenStreetMap (docs/credits/landmarks.md); murals, lettering and what the shops hold are drawn for this city.
 */
import { Geo } from '../../core/geo.ts';
import { beam, clean, lookFrom, ringRect } from './kit.ts';
import { L } from './mats.ts';
import { name } from './signage.ts';
import { BEAM, boxPieces, PLAIN, shells, sides } from './stackt-box.ts';
import { B3, BOXES, CLUB, FAR, G, HALL, KIOSK, MN, MS, NR, OX, OZ, PIT, STEPS, W, WB, wz, YAW, Y2, type Box } from './stackt-plan.ts';
import { yard } from './stackt-yard.ts';
import { club, clubLights, DOORS } from './stackt-club.ts';
import { roomLights, rooms } from './stackt-rooms.ts';
import { bumps, things, yardLights } from './stackt-things.ts';
import { wintry } from './stackt-winter.ts';
import type { LandmarkBuild, LandmarkDef, Piece } from './types.ts';

/** What carries: beams under the double row over the street, the gate's channel with its post, the frame between the two rows on the roof. */
function steel(g: Geo, hi: boolean): void {
  g.use(BEAM); for (const z of [-12.1, -9.4, -6.9, -5.9, -3.2, -0.6, 0.4, 2.95, 5.6, 6.5, 9.1, 11.8]) beam(g, [49.2, Y2 + 0.054, z], [54.2, Y2 + 0.054, z], 0.12, 0.1, [0, 1, 0], false);
  // the channel along the west side of the way in, with its post at the corner of the block; the post on the street side
  beam(g, [51.86, B3 - 0.17, 12.28], [51.86, B3 - 0.17, 18.95], 0.12, 0.32); beam(g, [54.36, B3 - 0.1, 12.28], [54.36, B3 - 0.1, 18.95], 0.12, 0.18); for (const x of [51.86, 54.36]) g.box(x, (B3 - 0.01 + G) / 2, 12.42, 0.18, B3 - 0.01 - G, 0.18, 'yY');
  // open frame that joins the corner of the west row to the street row
  for (const z of [9.75, 12.13]) beam(g, [48.8, 5.86, z], [50.4, 5.86, z], 0.14, 0.18);
  if (!hi) return;
  g.use(L.panelGrey); for (const [y, d] of [[B3 - 0.02, 0.012], [B3 - 0.14, 0.012]] as const) beam(g, [51.7, y, 12.4], [51.7, y, 18.9], 0.02, 0.03, [0, 1, 0], false); for (let z = 12.5; z < 18.9; z += 0.3) g.box(51.7, B3 - 0.08, z, 0.015, 0.12, 0.02, 'yY');
  // the letters on the pier: STA, C, KT, one under the other
  const pier = BOXES.find((b) => b.up && b.z > 0)!, f = sides(pier).b, at = (t: string, u: number, v: number): void => { name(g, true, f, 'sans', t, u, v, 0.72, L.letterWhite, { depth: 0.03, d: 0.012 }); }; at('STA', 0.42, 5.05); at('C', 1.5, 4.22); at('KT', 1.5, 3.39);
}

function build(hi: boolean, glass: Geo | null, pieces?: Piece[]): Geo { const g = new Geo(); shells(g, glass, hi); steel(g, hi); yard(g, hi); rooms(g, hi, pieces); club(g, glass, hi, pieces); return clean(g); }

/** The blocks as rings nobody walks through; the visitor's feet know the doors, the rooms and the steps (tools/data/footholds.ts). */
const BLOCKS: readonly (readonly [number, number, number, number])[] = [[40.1, -17.4, 52.3, 12.3], [37.48, 0, 40.1, 12.3], [MS.x0 - 2.8, 7.85, MS.x0, 12.1], [MS.x0, MS.z0, MS.x0 + 7 * 2.475, MS.z1], [MN.x0, MN.z0, MN.x0 + 8 * 2.475, MN.z1], [NR.x0, NR.z0, NR.x0 + 6 * 2.475, NR.z1], [-42.05, WB.z0, WB.x1, wz(0) + 1.22], [-54.45, wz(0) + 1.22, WB.x1, wz(2) + 1.22], [-39.8, wz(2) + 1.22, -27.6, wz(3) + 1.22], [-17.3, wz(2) + 1.22, WB.x1, wz(7) + 1.22], [HALL.x0, HALL.z0, HALL.x1, HALL.z1], [FAR.x0, FAR.z0, FAR.x0 + 6 * 2.475, FAR.z1], [KIOSK.x - KIOSK.hx, KIOSK.z - KIOSK.hz, KIOSK.x + KIOSK.hx, KIOSK.z + KIOSK.hz]];
/** A wall of thickness t along a line, on its right side, as an outline that runs the same way round as those of the boxes. */
function strip(line: readonly number[], t: number): number[] {
  const n = line.length / 2, back: number[] = []; for (let i = n - 1; i >= 0; i--) { const x = line[i * 2]!, z = line[i * 2 + 1]!, a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1), dir = (p: number, q: number): [number, number] => { const u = line[q * 2]! - line[p * 2]!, v = line[q * 2 + 1]! - line[p * 2 + 1]!, l = Math.hypot(u, v) || 1; return [-v / l, u / l]; }, m = i > 0 ? dir(a, i) : dir(i, b), k = i < n - 1 ? dir(i, b) : m, w = t / (1 + m[0] * k[0] + m[1] * k[1]); back.push(x + (m[0] + k[0]) * w, z + (m[1] + k[1]) * w); }
  const r = [...line, ...back]; let area = 0; for (let i = 0; i < r.length; i += 2) area += r[i]! * r[(i + 3) % r.length]! - r[(i + 2) % r.length]! * r[i + 1]!; if (area < 0) return r; const f: number[] = []; for (let i = r.length - 2; i >= 0; i -= 2) f.push(r[i]!, r[i + 1]!); return f;
}
function walls(): number[][] {
  const lone = ({ x, z, y, d, len, w }: Box): number[] | null => { if (y > 1 || BLOCKS.some(([a, b, c, e]) => x > a && x < c && z > b && z < e)) return null; const [i, k] = d, p = (s: number, t: number): number[] => [x + (i * s * len) / 2 - (k * t * w) / 2, z + (k * s * len) / 2 + (i * t * w) / 2]; return [...p(-1, -1), ...p(-1, 1), ...p(1, 1), ...p(1, -1)]; };
  // the clubhouse and the garden as walls with openings: at a level doorway and on top of steps nothing high stands, so there the outline itself has to leave room (src/app/collide.ts)
  const E = CLUB.x1 - CLUB.porch, [first, second] = [DOORS[0]!, DOORS[1]!], hall = [strip([E, first.z1, E, CLUB.z1, CLUB.x0, CLUB.z1, CLUB.x0, CLUB.z0, E, CLUB.z0, E, second.z0], 0.2), ringRect(E - 0.2, second.z1, E, first.z0), ...[CLUB.z0, CLUB.z1 - 0.12].map((z) => ringRect(E, z, E + 2.2, z + 0.12))];
  const garden = [strip(PIT.slice(2), 0.15), ringRect(PIT[0], 16.45, STEPS.x0 - 0.1, 16.6), ringRect(STEPS.x1 + 0.1, 16.45, PIT[12]!, 16.6)];
  return [...BLOCKS.map(([a, b, c, d]) => ringRect(a, b, c, d)), ...BOXES.flatMap((b) => { const r = lone(b); return r ? [r] : []; }), ...hall, ...garden];
}

/** Where the market's own buildings stand in the data of the city, the hall of the clubhouse with them. */
const SITE = W([-140, -19.5, -140, 24, -60, 26, 0, 37, 58, 43, 58, -18.6, -1, -18.6]);
export const stackt: LandmarkDef = {
  id: 'stackt', name: 'STACKT market', blurb: 'A market of a hundred and twenty shipping containers beside the railway: shops, food, a brewery garden and courts, open since 2019.',
  x: OX, z: OZ, yaw: YAW, clear: [SITE], view: lookFrom(-1764, 184, -1800, 168), digs: true,
  build(): LandmarkBuild {
    const panes = new Geo(), inside: Piece[] = [], geo = build(true, panes, inside), far = build(false, null);
    return { geo, far, panes, pieces: [...boxPieces(), ...inside, ...things(), ...wintry()], lights: [...roomLights(), ...clubLights(), ...yardLights()], loose: bumps().map(([x, z, r]) => { const q = W([x, z]); return [q[0]!, q[1]!, r]; }), pits: [W([...PIT])], solid: walls().map(W) };
  },
};
