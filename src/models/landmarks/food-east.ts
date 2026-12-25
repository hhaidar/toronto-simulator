/**
 * The Senator on Victoria Street: a narrow house of yellow stucco with awnings of red cloth, a sign of lit tubes and the room of a diner of the forties. Front after a street picture of August 2026, outline
 * from OpenStreetMap; what is known and what is guessed: docs/credits/places-food.md. Lettering of our own from open typefaces, no pictures and no brand artwork.
 */
import { Geo, type V3 } from '../../core/geo.ts';
import { defineMaterial, Emit } from '../../core/materials.ts';
import { SENATOR } from '../../shared/eateries.ts';
import { before, blade, box, chamber, counter, dining, EH, frame, G, hull, kitchen, lamp, outline, shopfront, street, upper, whole, within } from './eatery-house.ts';
import { beam, clean, Face, rect, sheet, slab } from './kit.ts';
import { GL } from './mats.ts';
import { at, awning, bottles, line, menuBoard, pendant, SF, shopGlass, tiles } from './storefront.ts';
import type { LandmarkDef } from './types.ts';

const m = (id: string, color: V3, rough: number, o: object = {}): number => defineMaterial(`lm.se.${id}`, { color, rough, ...o }), tube = (id: string, color: V3, glow: V3, emit: number): number => m(id, color, 0.4, { emissive: glow, emit, channel: Emit.Night });
const YOLK = m('yolk', [0.74, 0.61, 0.37], 0.94, { tex: 'plaster' }), CLOTH = m('cloth', [0.4, 0.045, 0.04], 0.9), BOARD = m('board', [0.045, 0.045, 0.05], 0.5), ROSY = tube('tube.red', [0.85, 0.2, 0.14], [1, 0.14, 0.08], 3.2), MILKY = tube('tube.white', [0.9, 0.88, 0.84], [1, 0.9, 0.76], 2.2), INK = tube('ink', [0.86, 0.83, 0.76], [1, 0.9, 0.74], 0.35);
const MAPLE = m('maple', [0.33, 0.165, 0.085], 0.42, { noSnow: true }), HIDE = m('hide', [0.3, 0.05, 0.04], 0.5, { noSnow: true }), CREAMY = m('creamy', [0.82, 0.76, 0.6], 0.8, { noSnow: true }), CHECK = m('check', [0.09, 0.09, 0.09], 0.35, { noSnow: true }), IVORY = m('ivory', [0.8, 0.77, 0.69], 0.35, { noSnow: true }), GLOSS = m('gloss', [0.035, 0.035, 0.04], 0.16, { coat: 0.5 });
const SE = [0, 0, 5.07, 0, 5.53, -31.56, 0.83, -31.62, 0.8, -29.6, 0.21, -29.61], W = 5.07, TOP = 7.42;

function house(hi: boolean, glass: Geo | null): Geo {
  const g = new Geo(), f = Face.from(0, 0, W, 0), p = SENATOR; hull(g, SE, TOP, { side: YOLK });
  // upstairs: one wide dark window under red cloth, a rail before it, a dark cornice
  upper(g, f, 0, 3.0, W, TOP, YOLK, [{ u0: 0.75, u1: 4.3, v0: 4.45, v1: 6.1, cols: 3, frame: SF.black, glass: GL.dim, t: 0.09 }], hi); awning(g, f, 0.6, 4.45, 6.62, { out: 0.75, drop: 0.55, hem: 0.2, cloth: CLOTH, ends: true });
  g.use(SF.black); slab(g, f, 0, TOP - 0.42, W, TOP - 0.24, 0, 0.12); slab(g, f, 0, TOP - 0.24, W, TOP + 0.03, -0.25, 0.24); if (hi) for (let i = 0; i < 9; i++) slab(g, f, 0.18 + i * 0.555, TOP - 0.4, 0.29 + i * 0.555, TOP - 0.24, 0.12, 0.21);
  // the black board with the name, lamps over it, the small rail on top
  g.use(BOARD); slab(g, f, 0.05, 3.1, W - 0.05, 3.86, 0, 0.14); g.use(SF.iron); slab(g, f, 0.4, 3.86, 4.67, 3.9, 0, 0.42); slab(g, f, 0.4, 4.52, 4.67, 4.555, 0.385, 0.42); if (hi) for (let i = 0; i <= 26; i++) slab(g, f, 0.4 + i * 0.1635, 3.9, 0.416 + i * 0.1635, 4.52, 0.394, 0.41, 'tb'); for (const u of [0.4, 4.635]) slab(g, f, u, 4.2, u + 0.035, 4.23, 0, 0.39);
  shopfront(g, glass, f, { u0: 0, u1: W, top: 3.0, floor: p.floor, wall: GLOSS, inner: CREAMY, frame: SF.steel, kind: shopGlass([1.4, 1.6], street(p, 2.4)), bays: [{ k: 'pane', u0: 0.32, u1: 1.68, v0: 0.95, v1: 2.55 }, { k: 'door', u0: 1.9, u1: 2.86, v1: 2.55, leaf: 2.28, hinge: 'l' }, { k: 'pane', u0: 3.08, u1: 4.72, v0: 0.95, v1: 2.55 }] });
  awning(g, f, 0.12, 4.95, 3.06, { out: 0.7, drop: 0.36, hem: 0.24, cloth: CLOTH, ends: true });
  const [l, r] = blade(g, f, 4.86, 3.35, 5.95, 0.92, BOARD, SF.iron, 0.16, 0.14); if (!hi) { for (const q of [l, r]) { g.use(ROSY); slab(g, q, 0.2, 4.95, 0.72, 5.6, 0, 0.01); } return clean(g); }
  for (const q of [l, r]) { 'SENATOR'.split('').forEach((c, i) => line(g, q, 'black', c, 0.46, 5.5 - i * 0.262, 0.2, 0.17, ROSY, 0.03)); outline(g, q, 0.07, 3.42, 0.85, 5.88, 0.02, ROSY, 0.011); outline(g, q, 0.2, 3.72, 0.72, 5.78, 0.02, MILKY, 0.007); line(g, q, 'black', 'RESTAURANT', 0.46, 3.52, 0.1, 0.68, MILKY, 0.02); }
  line(g, f, 'geo', 'SENATOR', 2.35, 3.3, 0.36, 2.9, INK, 0.146); line(g, f.sub(0, W, 0, 0.7), 'geo', 'SENATOR', 2.45, 2.5, 0.12, 1.2, INK, 0.006); line(g, f, 'geo', '249', 2.38, 2.36, 0.1, 0.26, INK, -0.03);
  for (const u of [1.0, 3.7]) { g.use(SF.iron); beam(g, f.p(u, 3.95, 0.1), f.p(u, 4.02, 0.42), 0.02); box(g, f, f.p(u, 3.99, 0.44), 0.16, 0.05, 0.07); }
  // small black tiles under the windows, two pots by the door
  tiles(g, f, 0.02, G + 0.02, 1.86, 0.88, 0.002, GLOSS, SF.dark, 0.15); tiles(g, f, 2.9, G + 0.02, W - 0.02, 0.88, 0.002, GLOSS, SF.dark, 0.15); g.use(SF.steel); slab(g, f, 0.28, 0.89, 1.72, 0.95, 0, 0.06); slab(g, f, 3.04, 0.89, 4.76, 0.95, 0, 0.06);
  const D = p.room[2], ce = 2.95, y = p.floor; chamber(g, p.room[0], p.room[1], D, y, ce, { floor: IVORY, side: CREAMY, dado: MAPLE, high: 1.25 }); g.use(CHECK); const n = 12, k = 34, a = (p.room[1] - p.room[0]) / n, b = (D - 0.2) / k; for (let i = 0; i < n; i++) for (let j = i % 2; j < k; j += 2) { const u = p.room[0] + i * a, z = -0.2 - j * b; g.quad([u, y + 0.004, z], [u + a, y + 0.004, z], [u + a, y + 0.004, z - b], [u, y + 0.004, z - b]); }
  counter(g, Face.from(3.32, -9.0, 3.32, -2.6), 0, 6.4, y, 1.05, 0.46, MAPLE, IVORY); g.use(SF.steel); for (const v of [0.86, 0.92]) slab(g, Face.from(3.32, -9.0, 3.32, -2.6), 0, y + v, 6.4, y + v + 0.02, 0, 0.012, 'lr'); { const w = within(p.room[0], p.room[1], D, 'r'); g.use(MAPLE); slab(g, w, D - 0.2 - 8.8, y, D - 0.2 - 2.6, y + 0.92, 0, 0.36); g.use(IVORY); slab(g, w, D - 0.2 - 8.82, y + 0.92, D - 0.2 - 2.58, y + 0.95, 0, 0.38); } { const w = within(p.room[0], p.room[1], D, 'b'); g.use(SF.steel); slab(g, w, 1.5, y, 2.45, y + 2.05, 0, 0.025); } return clean(g);
}
function room(fine: boolean): Geo {
  const g = new Geo(), p = SENATOR, D = p.room[2], y = p.floor, e = D - 0.2, r = within(p.room[0], p.room[1], D, 'r'), l = within(p.room[0], p.room[1], D, 'l'), b = within(p.room[0], p.room[1], D, 'b'), top = y + 1.06;
  dining(g, p, { chair: 'wood', seat: HIDE, legs: SF.steel, top: IVORY, foot: MAPLE, bench: HIDE, stool: HIDE, set: (q, _t, f2, i) => { q.use(SF.steel); q.box(-0.48, 0.79, 0, 0.09, 0.1, 0.16); q.use(SF.red); q.cylinder([-0.36, 0.741, 0.05], [-0.36, 0.9, 0.05], 0.028, 0.02, f2 ? 10 : 6); q.use(SF.cheese); q.cylinder([-0.36, 0.741, -0.05], [-0.36, 0.88, -0.05], 0.028, 0.02, f2 ? 10 : 6); if (f2) { q.use(EH.china); for (const s of [-1, 1]) q.lathe(0.05 + (i % 2) * 0.2, s * 0.2, [[0.03, 0.741], [0.04, 0.82], [0.036, 0.82], [0.026, 0.75], [0.001, 0.75]], 10); } } }, fine);
  // the hooks and mirrors over the booths, a shelf with bottles and glasses behind the counter, coffee urns, cakes under a glass bell
  for (const d of [2.75, 4.9, 7.05, 9.2]) { g.use(MAPLE); slab(g, l, d - 0.2 - 0.62, y + 1.5, d - 0.2 + 0.62, y + 2.2, 0, 0.03); g.use(GL.dim); slab(g, l, d - 0.2 - 0.56, y + 1.56, d - 0.2 + 0.56, y + 2.14, 0.03, 0.034); pendant(g, 0.86, 2.18, -d, 2.95, 'globe', SF.bulb); } for (const d of [3.4, 5.4, 7.4, 9.4, 11.4]) pendant(g, 3.0, 2.25, -d, 2.95, 'globe', SF.bulb);
  g.use(MAPLE); for (const v of [1.4, 1.78]) slab(g, r, e - 8.6, y + v - 0.03, e - 4.6, y + v, 0, 0.24); at(g, 4.74, y + 1.4, -(0.2 + 6.6), Math.PI / 2, (q) => bottles(q, -1.9, 1.9, 0, 0, 0.26, [SF.green, SF.card, SF.crust, SF.white], 5, 0.04, false)); at(g, 4.74, y + 1.78, -(0.2 + 6.6), Math.PI / 2, (q) => bottles(q, -1.9, 1.9, 0, 0, 0.13, [EH.china, EH.china, EH.tea], 8, 0.045, false));
  for (const z of [-3.2, -3.62]) { g.use(EH.tea).cylinder([4.62, y + 0.95, z], [4.62, y + 1.5, z], 0.15, 0.15, fine ? 16 : 8); g.ellipsoid([4.62, y + 1.5, z], [0.15, 0.07, 0.15], fine ? 14 : 8, 5); g.use(SF.dark); g.box(4.46, y + 1.05, z, 0.05, 0.04, 0.03); } g.use(SF.dark); g.box(3.52, top + 0.15, -3.02, 0.26, 0.28, 0.34); g.use(SF.steel); g.box(3.4, top + 0.12, -3.02, 0.04, 0.05, 0.28);
  for (const [i, z] of [[0, -3.75], [1, -8.4]] as const) { g.use(EH.china).lathe(3.56, z, [[0.09, top], [0.03, top + 0.03], [0.03, top + 0.09], [0.17, top + 0.11], [0.001, top + 0.112]], fine ? 18 : 9); g.use(i ? SF.crust : SF.cheese); g.cylinder([3.56, top + 0.112, z], [3.56, top + 0.2, z], 0.12, 0.12, fine ? 18 : 9); g.use(i ? SF.cheese : SF.white); g.cylinder([3.56, top + 0.2, z], [3.56, top + 0.215, z], 0.122, 0.118, fine ? 18 : 9); }
  menuBoard(g, r, e - 4.4, y + 1.62, e - 2.6, y + 2.5, { ground: SF.ink, ink: SF.paper, frame: MAPLE, title: 'TODAY', far: !fine, rows: [['EGGS AND BACON', '18'], ['CRAB CAKES', '24'], ['MEAT LOAF', '26'], ['RICE PUDDING', '9']] }); kitchen(g, b, 2.7, 4.5, y, 2.9, fine); return g;
}
export const senatorPlace: LandmarkDef = {
  id: 'senator', name: 'The Senator', blurb: 'The oldest diner in the city: booths and a counter with stools from the forties, just south of Dundas Square.', ...frame(SENATOR), clear: [frame(SENATOR).out([0.3, -0.3, 4.8, -0.3, 5.2, -31, 1.0, -31])], view: before(SENATOR, 1, 9, 2.6),
  build() { const glass = new Geo(); return whole(SENATOR, glass, room, house, SE, { id: 'se', lights: [lamp(1.9, 2.6, -2.6, 5, 6), lamp(1.9, 2.6, -6.4, 5, 6), lamp(1.9, 2.6, -10.6, 5, 6), lamp(4.6, 4.6, 1.3, 1.6, 5, [1, 0.35, 0.25])] }); },
};
/** The map puts the name of the diner on a house further south as well: that sign is left out. */ export const SENATOR_ELSEWHERE: number[] = [420, -843, 449, -843, 449, -827, 420, -827];
