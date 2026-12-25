/**
 * What one sees through the glass of the Crystal: the floors that end behind the leaning panes, white steel that crosses them, the hall on the ground floor
 * with its lamps. And the entrance from Bloor Street, a black box pushed through the narrow side of the middle prism.
 */
import { Geo, rng, type V2, type V3 } from '../../core/geo.ts';
import { Face, beam, slab, sheet, text, v3 } from './kit.ts';
import { Facet, fill, plate } from './facet.ts';
import { GL, L } from './mats.ts';
import { at } from './rom-data.ts';
import { DARK, FACE, IN, PANE, SHEER, inward } from './rom-crystal.ts';

type Plane = { n: V3; o: V3 };
const EAST = new Facet((['v33', 'fE', 'fS', 'v14'] as const).map(at), [1, -0.3, 0]), UNDER = new Facet((['B', 'D', 'v41', 'v31'] as const).map(at), [-1, -1, 0.2]), WROOF = new Facet((['A', 'B', 'v31', 'v7'] as const).map(at), [-1, 0.6, 0.5]), EROOF = new Facet((['e0', 'K2', 'v20', 'v29', 'v30', 'v3'] as const).map(at), [-1, 1, 0]);
/** Where the rooms end in the south: a wall between them and the old houses. */
export const BACK = 50; const REAR: Plane = { n: [0, 0, 1], o: [0, 0, BACK] };
/** Outline of the rooms at the height y: where one leaning wall after the other meets the level, `off` metres behind their outside. */
export function slice(y: number, planes: readonly Plane[], off: number): number[] {
  const line = (p: Plane): [number, number, number] => [p.n[0], p.n[2], v3.dot(p.o, p.n) - p.n[1] * y - (p === REAR ? 0 : off)];
  return planes.flatMap((p, i) => { const [a, b, c] = line(p), [d, e, f] = line(planes[(i + 1) % planes.length]!), k = a * e - b * d; return [(c * e - b * f) / k, (a * f - c * d) / k]; });
}
/** Rings run counter-clockwise from above. */
const rooms = (y: number, off: number): number[] => slice(y, [FACE.EN, FACE.NE, FACE.NW, FACE.W, y > 11 ? WROOF : UNDER, REAR, y > 7.5 ? FACE.S : EAST], off), tip = (y: number, off: number): number[] => slice(y, [FACE.EN, EROOF, REAR, FACE.S], off);
/** Outline where people walk: the walls lean out over them, so it is taken at the height of their heads. */
export const footprint = (y: number): number[] => slice(y, [FACE.EN, FACE.NE, FACE.NW, FACE.W, UNDER, { n: [0, 0, 1], o: [0, 0, 52.6] }, EAST], 0);

/** Steel behind the panes, read off the photographs: ends on the face, in its own measures. */
const STEEL: [keyof typeof FACE, [number, number, number, number][]][] = [
  ['EN', [[5.8, -16.6, 1.4, -27.6], [2.2, -18.2, 7.6, -29.2], [-4.6, -20.6, 2.4, -26.9], [-4.2, -9.6, 3.4, -13.4], [3.4, -13.4, 0.2, -18.8], [-6.4, -26.6, -1.2, -33.1], [-3.2, -27.2, -6.4, -31.6], [12.9, -24.4, 15.4, -26.7], [16.4, -22, 13.4, -26.9]]],
  ['NE', [[-7.8, -11.4, -3, -9.4], [-3.3, -7, -5.7, -13.4]]], ['NW', [[9.2, -20.1, 13.1, -24.3], [11.4, -18.6, 18.3, -18.6], [17.2, -16.1, 18.5, -17.8], [17.6, -19.7, 12.8, -23.6], [6.4, -22.2, 8.6, -24.4]]],
  ['W', [[4, -25.1, 5.4, -27.6], [8.7, -23.9, 4.8, -27.3], [3.8, -29.1, -2.4, -31.7], [6.3, -28.1, 7.5, -31], [-8.8, -15, -5, -19.6], [-3, -17.4, -3.6, -21.6]]], ['S', [[-9.4, -10.6, -5.2, -17.6], [-6.6, -11.4, -8, -15.4], [-12.6, -18.4, -7.8, -25.8], [-8.2, -19.8, -10.8, -23]]],
];

export function inside(g: Geo): void {
  const floor = (ring: number[], y: number, top: number): void => { g.use(IN.white); g.extrude(ring, y - 0.45, y, {}); g.use(top); g.cap(ring, y, true); g.use(IN.ceiling); g.cap(ring, y - 0.45, false); };
  g.use(IN.floor); g.cap(rooms(0.17, 0.05), 0.17, true); floor(rooms(6.42, 0.74), 6.42, IN.upper); floor(rooms(13.6, 0.74), 13.6, IN.upper); floor(tip(19.8, 0.74), 19.8, IN.upper);
  // the wall behind, and in it the way on to the old houses
  const wall = new Face([-50.35, 0, BACK - 0.05], -1, 0, 57), hole = (u0: number, u1: number, v0: number, v1: number): V2[] => [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
  g.use(IN.lit); sheet(g, wall, hole(0, 57, 0.17, 5.97), [hole(9, 14, 0.18, 3.4), hole(27, 34, 0.18, 3.6), hole(44, 47.5, 0.18, 3)]); g.use(IN.white); sheet(g, wall, hole(0, 53, 6.42, 13.15), [hole(14, 21, 6.43, 10)]); sheet(g, wall, hole(0, 46, 13.6, 20));
  g.use(IN.ceiling); for (const [a, b, h] of [[9, 14, 3.4], [27, 34, 3.6], [44, 47.5, 3]] as const) { g.quad(wall.p(a, 0.17, -1.9), wall.p(b, 0.17, -1.9), wall.p(b, h, -1.9), wall.p(a, h, -1.9)); g.quad(wall.p(a, 0.17, 0), wall.p(a, 0.17, -1.9), wall.p(a, h, -1.9), wall.p(a, h, 0)); g.quad(wall.p(b, 0.17, -1.9), wall.p(b, 0.17, 0), wall.p(b, h, 0), wall.p(b, h, -1.9)); }
  for (const [name, list] of STEEL) { const f = FACE[name]; g.use(IN.steel); for (const [u0, v0, u1, v1] of list) { const [a, b] = inward(Object.keys(FACE).indexOf(name), [f.p(u0, v0, -1.15), f.p(u1, v1, -1.15)], 0.75); if (a && b) beam(g, a, b, 0.42, 0.36, f.n); } }
  // tubes of light below the first floor, at odd angles like everything here
  const R = rng(52); g.use(IN.lamp); for (let i = 0; i < 22; i++) { const x = -100 + (i % 11) * 4.6 + R() * 2, z = 38.5 + Math.floor(i / 11) * 6 + R() * 2.4, a = R() * 3.1, c = Math.cos(a), s = Math.sin(a), w = 0.05, l = 1.2, P = (p: number, q: number): V3 => [x + p * c - q * s, 5.93, z + p * s + q * c]; g.quad(P(-l, -w), P(l, -w), P(l, w), P(-l, w)); }
  // ticket desks
  g.use(IN.white); for (const [x, z, w] of [[-84, 45.5, 5], [-92.5, 44, 3.4], [-66.5, 44.6, 4.2]] as const) g.bevelBox(x, 0.72, z, w, 1.1, 0.8, 0.03); g.use(L.graniteDark); for (const [x, z, w] of [[-84, 45.5, 5], [-92.5, 44, 3.4], [-66.5, 44.6, 4.2]] as const) g.box(x, 1.3, z, w + 0.1, 0.05, 0.9);
}

/** The entrance: outline of the box on the face, its black sides and lintel, sliding doors on the left, a wall with letters on the right. */
export function portal(g: Geo, panes: Geo, fine: Geo, hi: boolean): void {
  const f = FACE.NE, OUT: V2[] = [[-16.72, -23.54], [-8.32, -23.54], [-7.55, -20.78], [-14, -20.78]], W = 0.34, LINTEL = 0.62, D = -1.7, [a, b, c, e] = OUT as [V2, V2, V2, V2];
  const inn: V2[] = [[a[0] + W * 1.4, a[1]], [b[0] - W, b[1]], [c[0] - W - 0.17, c[1] - LINTEL], [e[0] + W * 1.4 - LINTEL, e[1] - LINTEL]], P = f.p.bind(f);
  if (!hi) { g.use(DARK.black); fill(g, f, OUT, 0.03); return; }
  // jambs and lintel stand out from the boards and run back into the house
  g.use(DARK.frame); for (const l of [[a, inn[0]!, inn[3]!, e], [inn[1]!, b, c, inn[2]!], [e, inn[3]!, inn[2]!, c]] as V2[][]) plate(g, f, l, -0.06, 0.28);
  g.use(DARK.black); for (const [p, q] of [[inn[0]!, inn[3]!], [inn[3]!, inn[2]!], [inn[2]!, inn[1]!]] as const) g.quad(P(...p, 0.28), P(...p, D), P(...q, D), P(...q, 0.28)); g.use(IN.lamp); g.quad(P(inn[3]![0] + 1, inn[3]![1] - 0.004, -0.5), P(inn[3]![0] + 1, inn[3]![1] - 0.004, -0.58), P(inn[2]![0] - 0.7, inn[2]![1] - 0.004, -0.58), P(inn[2]![0] - 0.7, inn[2]![1] - 0.004, -0.5));
  const wall = new Face(f.p(a[0], a[1], D), f.U[0], f.U[2], 9), v0 = 0.02, top = inn[3]![1] - a[1], cut = 5.35, x = (v: number): number => W * 1.4 + (v / top) * (inn[3]![0] - inn[0]![0]);
  // sliding doors: a pane that leans with the box, four leaves, all in bright metal
  const leaf = [1.75, 2.65, 3.55, 4.45, cut]; g.use(L.alu); slab(g, wall, x(2.05), top - 0.16, cut, top - 0.04, -0.06, 0.03); slab(g, wall, W * 1.4, v0, cut, v0 + 0.05, -0.05, 0.02);
  for (const u of leaf) slab(g, wall, u - 0.03, v0, u + 0.03, top - 0.1, -0.05, 0.025); for (let i = 0; i + 1 < leaf.length; i++) for (const v of [0.14, top - 0.24]) slab(g, wall, leaf[i]!, v, leaf[i + 1]!, v + 0.06, -0.04, 0.01);
  const glass: V2[] = [[x(0), v0], [cut, v0], [cut, top], [x(top), top]], b0 = panes.vertexCount; panes.use(SHEER); for (const [u, v] of glass) panes.v(wall.p(u, v, -0.02), [wall.nx, 0, wall.nz], u / 0.9, v / 3); panes.tri(b0, b0 + 1, b0 + 2); panes.tri(b0, b0 + 2, b0 + 3);
  g.use(DARK.black); sheet(g, wall, [[cut, v0], [b[0] - a[0] - W, v0], [inn[2]![0] - a[0], top], [cut, top]]); fine.use(L.letterWhite); text(fine, wall, 'Michael Lee-Chin', 5.75, 1.55, 0.11, { d: 0.012 }); text(fine, wall, 'Crystal', 5.75, 1.3, 0.11, { d: 0.012 });
  const sign = new Face(f.p(e[0], e[1], 0.29), f.U[0], f.U[2], 7); text(fine, sign, 'Main entrance', 1.1, -0.36, 0.13, { d: 0.006 }); text(fine, sign, 'Entree principale', 3.55, -0.36, 0.13, { d: 0.006 }); slab(fine, sign, 4.32, -0.2, 4.39, -0.18, 0.002, 0.007, 'lrtb'); slab(fine, sign, 3.2, -0.38, 3.22, -0.2, 0.002, 0.007, 'lrtb');
  // the lobby floor runs out to the pavement
  g.use(DARK.black); const F0 = f.p(a[0], a[1], 0.28), F1 = f.p(b[0], b[1], 0.28), G1 = f.p(b[0], b[1], D - 0.1), G0 = f.p(a[0], a[1], D - 0.1), lift = (p: V3): V3 => [p[0], 0.162, p[2]]; g.quad(lift(F0), lift(F1), lift(G1), lift(G0));
}
export { PANE, GL };
