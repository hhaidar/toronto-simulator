/** The open porch at the south-east corner of the Loblaws block, before the doors of the offices: the old piers stand free, behind them a ceiling with lamps, a wall of stone and a glass front. That it is open, its bays and the low lintel at the corner are in photographs of 2019 and 2026; what stands inside is guessed. Model space. */
import type { Geo } from '../../core/geo.ts';
import { defineMaterial } from '../../core/materials.ts';
import { hall } from './halls.ts';
import { Face, lerp, rect, sheet, shift, slab } from './kit.ts';
import { letters, lettersWidth } from './letters.ts';
import { EAST, EAST_BAYS, GROUND_BACK, GROUND_RING, OX, OZ, PORCH, RING, SOUTH, SOUTH_BAYS, SOUTH_PIERS, V } from './loblaws-plan.ts';
import { block, glaze, lattice, W } from './loblaws-walls.ts';
import type { PropLight } from './types.ts';

const M = { boards: defineMaterial('lm.lob.porch.boards', { color: [0.5, 0.39, 0.27], rough: 0.7, tex: 'wood_planks', noSnow: true }), ceiling: defineMaterial('lm.lob.porch.ceiling', { color: [0.86, 0.85, 0.82], rough: 0.85, noSnow: true }), floor: defineMaterial('lm.lob.porch.floor', { color: [0.5, 0.495, 0.48], rough: 0.88, tex: 'pavers_granite', noSnow: true }) };
const G = 0.17, TOP = V.open - 0.03, WALLS = Face.ring(shift([...RING], -OX, -OZ)), south = WALLS[SOUTH]!, east = WALLS[EAST]!, IN = Face.ring(shift([...GROUND_RING], -OX, -OZ)), side = IN[GROUND_BACK - 1]!, back = IN[GROUND_BACK]!;
const { u0: A, deep: D } = PORCH, B = south.len, /** the shop of the city that is the door */ DOOR = [7.3, 11.9] as const, LAMPS = [[79.4, -1.7], [79.4, -4.1], [85.4, -1.7], [85.4, -4.1], [88.9, -1.7], [88.9, -4.1]] as const;

export function porch(g: Geo, x: Geo | null): void {
  const f = south, p = f.p.bind(f); g.use(M.ceiling); g.quad(p(A, TOP, -D), p(B, TOP, -D), p(B, TOP, 0), p(A, TOP, 0));
  g.use(M.floor); g.quad(p(A, G, 0.1), p(B + 0.1, G, 0.1), p(B + 0.1, G, -D), p(A, G, -D)); g.quad(p(A, 0.02, 0.5), p(B + 0.1, 0.02, 0.5), p(B + 0.1, G, 0.1), p(A, G, 0.1)); { const q = east.p.bind(east); g.quad(q(0, 0.02, 0.5), q(D, 0.02, 0.5), q(D, G, 0.1), q(0, G, 0.1)); }
  // backs of the pier between the two bays, low lintels on both sides of the corner
  g.use(W.stone); const c = SOUTH_PIERS[SOUTH_PIERS.length - 2]!; block(g, f, c.u - c.w / 2 - 0.09, G, c.u + c.w / 2 + 0.09, TOP, -0.75, 0, 'b'); for (const [q, b] of [[south, SOUTH_BAYS[13]!], [east, EAST_BAYS[0]!]] as const) block(g, q, b.u0, 4.95, b.u1, V.open, -0.45, 0.1, 'lr');
  g.use(W.stone); sheet(g, side, rect(0, G, side.len, TOP), [], 0.04); slab(g, south, A - 0.15, 0.05, A + 0.045, TOP, -0.05, 0.004, 'tb');
  // glass front with the door of the city in it
  const L = back.len, glass = hall('lobDoor'); for (const [a, e, lo] of [[0.05, DOOR[0], 0.35], [DOOR[1], L - 0.05, 0.35]] as const) glaze(g, back, glass, G, a, lo, e, 3.06, 0.03); glaze(g, back, glass, G, 0.05, 3.82, L - 0.05, TOP, 0.03);
  g.use(W.dark); slab(g, back, 0.05, V.shop - 0.04, L - 0.05, 3.82, 0, 0.12, 'lr'); for (const [a, e] of [[0.05, DOOR[0]], [DOOR[1], L - 0.05]] as const) slab(g, back, a, G, e, 0.35, 0, 0.08, 'lrb'); for (const u of [DOOR[0], DOOR[1] - 0.4]) slab(g, back, u, G, u + 0.4, V.shop, 0, 0.14, 'tb'); if (!x) return;
  x.use(W.sash); lattice(x, back, 0.05, 0.35, DOOR[0], 3.06, 0.06, 4, 1, 0.03); lattice(x, back, DOOR[1], 0.35, L - 0.05, 3.06, 0.06, 2, 1, 0.03); lattice(x, back, 0.05, 3.82, L - 0.05, TOP, 0.06, 8, 1, 0.03);
  { const t = '500 LAKE SHORE BLVD W', h = 0.26; letters(x, back, 'sans', t, (DOOR[0] + DOOR[1]) / 2, 3.33, h, { center: true, sx: 3.5 / lettersWidth('sans', t, h), tol: 0.03, face: W.sign, side: W.sign, d: 0.126 }); }
  x.use(W.glow); for (const [u, d] of LAMPS) { const q = f.p(u, TOP - 0.01, d); x.cap([q[0] - 0.11, q[2] - 0.11, q[0] - 0.11, q[2] + 0.11, q[0] + 0.11, q[2] + 0.11, q[0] + 0.11, q[2] - 0.11], q[1], false); }
  // a long bench of boards against the stone
  x.use(M.boards); slab(x, side, 0.5, G, lerp(0.5, side.len, 0.75), 0.62, 0.05, 0.55, 'b');
}
export const PORCH_LIGHTS = (): PropLight[] => [79.4, 87.3].map((u) => ({ pos: south.p(u, TOP - 0.12, -2.9), color: [1, 0.88, 0.72], intensity: 30, range: 8.5, dir: [0, -1, 0], cone: 1.3 }));
/** The pier that stands free and the bench, for people who walk in there. World coordinates. */
export const PORCH_SOLID = (): number[][] => { const c = SOUTH_PIERS[SOUTH_PIERS.length - 2]!, r = (u0: number, u1: number, d0: number, d1: number): number[] => [[u0, d0], [u0, d1], [u1, d1], [u1, d0]].flatMap(([u, d]) => { const q = south.p(u!, 0, d!); return [q[0] + OX, q[2] + OZ]; }); return [r(c.u - c.w / 2 - 0.12, c.u + c.w / 2 + 0.12, -0.78, 0.45), r(B - 2.1, B + 0.45, -2.1, 0.45), r(A, A + 0.6, -5.1, -1.2)]; };
