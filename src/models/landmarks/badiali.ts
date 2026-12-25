/**
 * Pizzeria Badiali, 181 Dovercourt Road at Argyle Street: the corner shop of a brick house of three floors with a cut-off corner. Black timber front, name in gold on the panes, a dark awning with
 * scallops over a few tables on Dovercourt, a black lean-to and a ledge to eat at on Argyle; inside, counter with whole pies under glass, ovens before green tiles, a letter board, boxes.
 * Plan from OpenStreetMap; heights, front and room from street pictures and photographs on public pages (docs/credits/places-food.md). Lettering of our own, no pictures of the house.
 * Where people stand, sit and queue is in src/shared/eateries.ts.
 */
import { Geo, type V2, type V3 } from '../../core/geo.ts';
import { defineMaterial, Emit } from '../../core/materials.ts';
import { BADIALI as B, BADIALI_YARD as YARD } from '../../shared/eateries.ts';
import { arch, beam, clean, Face, lerp, lookFrom, rect, sheet, shift, slab, sweep, window } from './kit.ts';
import { GL, L } from './mats.ts';
import type { Street } from './panes.ts';
import { aged, diaper, at, awning, belts, bottles, boxes, deckOven, diamonds, glassName, glazed, hood, line, menuBoard, panel, patch, pendant, pickets, pie, ropePost, SF, shell, shopGlass, showcase, slatChair, soldiers, stool, table, tiles, tray, type Topping } from './storefront.ts';
import type { LandmarkBuild, LandmarkDef, PropLight } from './types.ts';

const OX = -3290, OZ = -884, F = (ax: number, az: number, bx: number, bz: number): Face => Face.from(ax, az, bx, bz), P = (x: number, z: number): V2 => [x - OX, z - OZ];
const SAGE = defineMaterial('lm.bd.sage', { color: [0.36, 0.43, 0.35], rough: 0.5 }), POSTER = defineMaterial('lm.bd.poster', { color: [0.3, 0.42, 0.31], rough: 0.6 }), POSTRED = defineMaterial('lm.bd.poster.red', { color: [0.5, 0.13, 0.09], rough: 0.6 }), STUCCO = defineMaterial('lm.bd.stucco', { color: [0.5, 0.46, 0.4], rough: 0.95, tex: 'plaster' }), DUCT = defineMaterial('lm.bd.duct', { color: [0.2, 0.33, 0.24], rough: 0.6 }), PIPE = defineMaterial('lm.bd.pipe', { color: [0.42, 0.43, 0.44], rough: 0.5, metal: 0.5 });
const TILE_B = defineMaterial('lm.bd.tile.black', { color: [0.05, 0.05, 0.055], rough: 0.3, noSnow: true }), TILE_W = defineMaterial('lm.bd.tile.white', { color: [0.8, 0.79, 0.75], rough: 0.3, noSnow: true }), GLASSWARE = [[0.1, 0.23, 0.12], [0.35, 0.12, 0.05], [0.62, 0.42, 0.1], [0.75, 0.76, 0.74]].map((c, i) => defineMaterial(`lm.bd.bottle${i}`, { color: c as V3, rough: 0.12, noSnow: true }));

/** Pavement, shop floor, foot and head of the black front, tops of the corner house, its neighbour and the rear part. */
const G = 0.15, IN = B.floor, HEAD = 3.95, BAND = 4.6, TOP = 11.4, TOP2 = 11.15, REAR = 8.2, SKIN = -0.2;
/** Corner points: both ends of the cut corner, end of the shop on Dovercourt, end of the house there; on Argyle the end of the three floors and the end of the house. */
const C0: V2 = [-3.59, -3.06], C1: V2 = [-4.85, -1.45], S0: V2 = [-4.93, 2.84], S1: V2 = [-5.04, 8.87], A0: V2 = [3.28, -3.12], A1: V2 = [15.9, -3.1];
const west = F(...C1, ...S0), cut = F(...C0, ...C1), north = F(...A0, ...C0), next = F(...S0, ...S1), rear = F(...A1, ...A0), U = (u: number): number => north.len + 1.23 - u; // on Argyle the pictures were measured from the corner before it was cut
const DOVERCOURT: Street = [-3297, -887, -3297, -875], ARGYLE: Street = [-3284, -889, -3295, -889];
const wide = shopGlass([2, 1.8], DOVERCOURT, undefined, { tilt: 0.004 }), side = shopGlass([1.5, 3], ARGYLE), small = shopGlass([0.8, 2], [-3295, -888, -3297, -886]);
/** The room: west, north, east and south wall, ceiling. */
const RX0 = -4.72, RZ0 = -2.86, RX1 = 3.1, RZ1 = 2.77, CEIL = 4.0;

const PIES: readonly Topping[] = ['curd', 'salami', 'basil', 'plain', 'mushroom', 'salami'];
const coping = (y: number, over = 0.05): V2[] => [[0, y - 0.16], [over, y - 0.16], [over, y], [-0.28, y], [-0.28, y - 0.55]];

/** Sash window with a round head in the upper floors: white frame, one pane over the other. */
function sash(g: Geo, f: Face, u0: number, u1: number, v0: number, top: number, hi: boolean, glass: number, wallMat: number, round = true): V2[] {
  const r = (u1 - u0) / 2, vs = round ? top - r : top - 0.12, loop = arch(u0, v0, u1, vs, round ? r : 0.12, hi ? 10 : 6);
  window(g, f, loop, { glass, frame: L.frameWhite, depth: 0.14, t: 0.065, transoms: [((vs - v0) / 2 + 0.1) / (top - v0)], bar: 0.07 }, wallMat, !hi); if (hi) { if (round) hood(g, f, (u0 + u1) / 2, vs, r, SF.dusk, SF.brick, hi); else soldiers(g, f, u0 - 0.1, u1 + 0.1, top + 0.01, top + 0.24, SF.dusk, hi); g.use(SF.step); slab(g, f, u0 - 0.08, v0 - 0.1, u1 + 0.08, v0, 0, 0.09); } return loop;
}

function build(hi: boolean, glass: Geo | null): Geo {
  const g = new Geo(), lit = [GL.warm, GL.dark, GL.dim, GL.dark, GL.warm, GL.dim]; let k = 0; const pick = (): number => lit[k++ % lit.length]!;
  // ---- the corner house above the shop
  const holes: [Face, V2[][]][] = [[west, []], [cut, []], [north, []]];
  for (const [v0, top] of [[4.85, 6.95], [8.25, 10.3]] as const) { holes[0]![1].push(sash(g, west, 0.89, 1.72, v0, top, hi, pick(), SF.brick), sash(g, west, 2.31, 3.09, v0, top, hi, pick(), SF.brick)); holes[1]![1].push(sash(g, cut, 0.48, 1.54, v0, top, hi, pick(), SF.brick)); holes[2]![1].push(sash(g, north, U(3.06), U(2.1), v0, top, hi, pick(), SF.brick), sash(g, north, U(7.1), U(6.15), v0, top, hi, pick(), SF.brick)); }
  for (const [f, h] of holes) { g.use(SF.brick); sheet(g, f, rect(0, BAND - 0.05, f.len, TOP), h); if (hi) { soldiers(g, f, 0, f.len, 7.72, 7.94, SF.dusk, hi); soldiers(g, f, 0, f.len, 10.72, 10.98, SF.dusk, hi); g.use(SF.brick); slab(g, f, 0, 10.98, f.len, 11.08, 0, 0.07, 'lr'); } }
  g.use(SF.brick); { const e = F(3.28, 2.84, ...A0); sheet(g, e, rect(0, REAR - 0.5, e.len, TOP)); const s = F(...S0, 3.28, 2.84); sheet(g, s, rect(0, TOP2 - 0.5, s.len, TOP)); }
  const crown = [3.28, 2.84, ...A0, ...C0, ...C1, ...S0, 3.28, 2.84]; g.use(SF.roof); g.cap([...C0, ...C1, ...S0, 3.28, 2.84, ...A0], TOP - 0.4); g.use(SF.black); sweep(g, crown, false, coping(TOP));
  // ---- the neighbour under the same roof line: a strip of plaster with narrow lights, then brick
  { const f = next, w: V2[][] = [], wide2 = arch(0.62, 1.3, 2.25, 2.95, 0.5, hi ? 12 : 6); for (const v0 of [4.7, 8.1]) for (const u of [1.08, 2.45, 4.3]) w.push(sash(g, f, u, u + 0.78, v0, v0 + 1.85, hi, pick(), SF.brick)); window(g, f, wide2, { glass: GL.dim, frame: L.frameWhite, depth: 0.16, t: 0.09, mullions: 2, transoms: [0.56], bar: 0.06 }, SF.brick, !hi); if (hi) soldiers(g, f, 0.6, 2.27, 1.1, 1.29, SF.dusk, hi);
    g.use(SF.brick); sheet(g, f, rect(0.5, 0, f.len, TOP2), [...w, wide2]); g.use(STUCCO); sheet(g, f, rect(0, 0, 0.5, TOP2)); g.use(GL.dark); for (const v of [5, 8.4]) slab(g, f, 0.14, v, 0.36, v + 1.5, 0, 0.012); g.use(SF.brick); if (hi) { soldiers(g, f, 0.5, f.len, 7.5, 7.7, SF.dusk, hi); soldiers(g, f, 0.5, f.len, 10.5, 10.74, SF.dusk, hi); }
    // porch of brick with a round arch, the door behind it
    const u0 = 3.35, u1 = 5.6, gate = arch(u0 + 0.45, G + 0.3, u1 - 0.45, 2.1, (u1 - u0 - 0.9) / 2, hi ? 12 : 6), o = f.sub(0, f.len, 0, 0.75); g.use(SF.brick); sheet(g, o, rect(u0, 0, u1, 3.35), [gate]); g.use(SF.dusk); for (let i = 1; i + 1 < gate.length; i++) { const a = gate[i]!, b = gate[i + 1]!; g.quad(o.p(a[0], a[1]), o.p(b[0], b[1]), o.p(b[0], b[1], -0.75), o.p(a[0], a[1], -0.75)); } g.quad(o.p(gate.at(-1)![0], gate.at(-1)![1]), o.p(...gate[0]!), o.p(gate[0]![0], gate[0]![1], -0.75), o.p(gate.at(-1)![0], gate.at(-1)![1], -0.75)); g.use(SF.brick);
    g.quad(f.p(u0, 0), f.p(u0, 0, 0.75), f.p(u0, 3.35, 0.75), f.p(u0, 3.35)); g.quad(f.p(u1, 0, 0.75), f.p(u1, 0), f.p(u1, 3.35), f.p(u1, 3.35, 0.75)); g.use(SF.step); slab(g, f, u0 - 0.06, 3.35, u1 + 0.06, 3.47, 0, 0.83); slab(g, f, u0 + 0.4, G, u1 - 0.4, G + 0.3, 0, 0.98); slab(g, f, u0 + 0.4, G, u1 - 0.4, G + 0.15, 0.98, 1.26); g.use(SF.black); slab(g, f, u0 + 0.75, G + 0.3, u1 - 0.75, 2.35, 0, 0.03); g.use(GL.warm); slab(g, f, u0 + 0.86, 1.4, u1 - 0.86, 2.2, 0.03, 0.036);
    const s = F(...S1, 7, 9.1), e = F(7, 9.1, 7, 2.84); g.use(SF.dusk); sheet(g, s, rect(0, 0, s.len, TOP2)); sheet(g, e, rect(0, 0, e.len, TOP2)); { const b = F(7, 2.84, 3.28, 2.84); sheet(g, b, rect(0, REAR - 0.5, b.len, TOP2)); } g.use(SF.roof); g.cap([...S0, ...S1, 7, 9.1, 7, 2.84], TOP2 - 0.4); g.use(SF.black); sweep(g, [...S0, ...S1, 7, 9.1, 7, 2.84, 3.28, 2.84], false, coping(TOP2)); }
  // ---- the rear part along Argyle: two floors, a terrace with a rail of wood on its roof, a lower wing in the yard
  { const f = rear, w: V2[][] = []; const V = (u: number): number => f.len + north.len + 1.23 - u; for (const [a, b] of [[8.2, 9.1], [11.65, 12.7], [15.3, 16.4]] as const) w.push(sash(g, f, V(b), V(a), 4.9, 6.75, hi, pick(), SF.brick, false)); for (const [a, b] of [[11.9, 12.7], [15.4, 16.2]] as const) w.push(sash(g, f, V(b), V(a), 1.5, 2.9, hi, pick(), SF.brick, false)); g.use(SF.brick); sheet(g, f, rect(0, 0, f.len, REAR), w); if (hi) { soldiers(g, f, 0, f.len, 4.45, 4.66, SF.dusk, hi); for (let i = 0; i < 9; i++) { const u = 0.7 + i * 1.4; g.use(i % 2 ? SF.dusk : SF.brick); slab(g, f, u - 0.42, 7.2, u + 0.42, 7.75, 0, 0.035); } }
    const ring = [...A0, 3.28, 2.84, 7, 2.84, 7, 9.1, 13.1, 9.2, 13.14, 6.45, 15.8, 6.46, ...A1]; g.use(SF.dusk); for (const [a, b] of [[[13.1, 9.2], [13.14, 6.45]], [[13.14, 6.45], [15.8, 6.46]], [[15.8, 6.46], A1], [[7, 9.1], [13.1, 9.2]]] as [V2, V2][]) { const q = F(...a, ...b); sheet(g, q, rect(0, 0, q.len, REAR)); } g.use(SF.roof); g.cap(ring, REAR - 0.35); g.use(SF.black); sweep(g, [7, 9.1, 13.1, 9.2, 13.14, 6.45, 15.8, 6.46, ...A1, ...A0], false, coping(REAR));
    if (hi) { g.use(SF.rust); const r: V2[] = [[4, 2.4], [4, -2.6], [10.6, -2.6], [10.6, 2.4]], y = REAR - 0.35; for (let i = 0; i + 1 < r.length; i++) { const [a, b] = [r[i]!, r[i + 1]!], n = Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 1.3); for (const v of [0.45, 0.8, 1.32]) beam(g, [a[0], y + v, a[1]], [b[0], y + v, b[1]], v > 1 ? 0.12 : 0.03, v > 1 ? 0.04 : 0.09); for (let q = 0; q <= n; q++) beam(g, [lerp(a[0], b[0], q / n), y, lerp(a[1], b[1], q / n)], [lerp(a[0], b[0], q / n), y + 1.3, lerp(a[1], b[1], q / n)], 0.09, 0.09, [1, 0, 0]); } g.use(L.panelGrey); g.box(-1.2, TOP + 0.1, 0.9, 1.1, 0.9, 0.9, 'y'); g.box(1.1, TOP + 0, 1.3, 0.8, 0.8, 0.8, 'y'); } }
  // ---- the black front: cornice, posts, panels, panes
  g.use(SF.black); sweep(g, [C0[0] + 2.32, C0[1], ...C0, ...C1, S0[0] + 0.01, S0[1] + 0.02], false, [[0.02, HEAD - 0.03], [0.05, HEAD], [0.05, 4.28], [0.1, 4.32], [0.12, 4.4], [0.25, 4.48], [0.27, BAND - 0.03], [0.24, BAND], [-0.02, BAND + 0.04]]);
  g.use(SF.brick); sheet(g, north, rect(0, 0, U(3.55), BAND)); { const f = north.sub(0, U(3.55)); if (hi) soldiers(g, f, 0, f.len, 4.35, 4.58, SF.dusk, hi); }
  const wLoop = rect(0.12, 0.62, west.len - 0.12, HEAD - 0.03), nLoop = rect(U(3.0), 0.9, U(1.42), HEAD - 0.03), dLoop = rect(0.2, IN, 1.84, 3.85);
  shell(g, west, rect(0, G - 0.1, west.len, CEIL), [wLoop], 0.02, SKIN, SF.black, SF.plaster); shell(g, north, rect(U(3.55), G - 0.1, north.len, CEIL), [nLoop], 0.02, SKIN, SF.black, SF.plaster); g.use(SF.black); slab(g, north, U(3.55) - 0.02, G, U(3.55), CEIL, 0, 0.02, 'rtb'); sheet(g, cut, rect(0, 0, cut.len, CEIL), [dLoop], 0.02);
  if (hi) { for (let i = 0; i < 4; i++) panel(g, west, 0.14 + i * 1.01, G + 0.06, 1.13 + i * 1.01, 0.56, 0.045, SF.black, 0.08); for (const u of [0.02, west.len - 0.13]) panel(g, west, u, 0.62, u + 0.11, HEAD - 0.04, 0.05, SF.black, 0.025); panel(g, north, U(3.02), G + 0.08, U(1.4), 0.84, 0.045, SF.black, 0.09); panel(g, north, U(3.5), G + 0.08, U(3.08), HEAD - 0.05, 0.045, SF.black, 0.08); g.use(SF.black); slab(g, west, 0.06, 0.6, west.len - 0.06, 0.655, 0.02, 0.12); slab(g, north, U(3.06), 0.86, U(1.36), 0.915, 0.02, 0.11); }
  const mid = 2.28; for (const [v0, v1, w] of [[0.65, 2.42, 0.06], [2.5, HEAD - 0.03, 0.06]] as const) glazed(g, glass, west, 0.12, v0, west.len - 0.12, v1, { cols: [mid - 0.12], frame: SF.black, kind: wide, d: -0.06, w, bar: 0.1, deep: 0.05, dim: GL.lobby }); g.use(SF.black); slab(g, west, 0.12, 2.42, west.len - 0.12, 2.5, -0.12, 0.03, 'lr'); slab(g, west.back(SKIN), 0.12, 2.42, west.len - 0.12, 2.5, -0.14, 0.02, 'lr');
  glazed(g, glass, north, U(3.0), 0.915, U(1.42), HEAD - 0.03, { frame: SF.black, kind: side, d: -0.06, deep: 0.05, dim: GL.lobby });
  if (hi) { const u = 1.22, v0 = 2.6, v1 = 3.82; g.use(POSTRED); slab(g, west, u - 0.98, v0, u + 0.98, v1, -0.1, -0.085); g.use(POSTER); slab(g, west, u - 0.93, v0 + 0.05, u + 0.93, v1 - 0.05, -0.085, -0.08); line(g, west, 'black', 'WHOLE PIES', u, 3.36, 0.2, 1.45, SF.paper, -0.076); line(g, west, 'black', 'AND SLICES', u, 3.02, 0.2, 1.45, SF.paper, -0.076); line(g, west, 'sans', 'TO EAT HERE OR TAKE AWAY', u, 2.78, 0.09, 1.45, SF.paper, -0.076); }
  g.use(SF.black); for (const [x, z] of [C0, C1, S0]) g.cylinder([x, G, z], [x, HEAD, z], 0.045, 0.045, 8, false);
  // the entrance, half a metre back in the cut corner: posts and leaded light, leaf (it stands open into the room), narrow light beside it
  { const f = cut, d = -0.5, D = f.sub(0, f.len, 0, d); g.use(SF.black); for (const [u, a] of [[0.2, 1], [1.84, -1]] as const) { if (a > 0) g.quad(f.p(u, IN, 0.02), f.p(u, IN, d), f.p(u, 3.85, d), f.p(u, 3.85, 0.02)); else g.quad(f.p(u, IN, d), f.p(u, IN, 0.02), f.p(u, 3.85, 0.02), f.p(u, 3.85, d)); } g.quad(f.p(0.2, 3.85, d), f.p(1.84, 3.85, d), f.p(1.84, 3.85, 0.02), f.p(0.2, 3.85, 0.02));
    shell(g, D, rect(0.1, IN, 1.94, CEIL), [rect(0.28, IN + 0.005, 1.22, 2.6), rect(1.36, 0.95, 1.76, 2.6), rect(0.28, 3.2, 1.76, 3.78)], 0, -0.07, SF.black, SF.black); { for (const [u, s] of [[1.94, 1], [0.1, -1]] as const) { const p = (dd: number, v: number): V3 => f.p(u, v, dd); if (s > 0) g.quad(p(SKIN + 0.02, IN), p(d - 0.07, IN), p(d - 0.07, CEIL), p(SKIN + 0.02, CEIL)); else g.quad(p(d - 0.07, IN), p(SKIN + 0.02, IN), p(SKIN + 0.02, CEIL), p(d - 0.07, CEIL)); } }
    glazed(g, glass, D, 1.36, 0.95, 1.76, 2.6, { frame: SF.black, kind: small, d: -0.035, w: 0.03, deep: 0.03, dim: GL.lobby }); glazed(g, glass, D, 0.28, 3.2, 1.76, 3.78, { frame: SF.black, kind: small, d: -0.035, w: 0.03, deep: 0.03, dim: GL.lobby }); if (!glass) { g.use(GL.lobby); sheet(g, D, rect(0.28, IN, 1.22, 2.6), [], -0.03); } if (hi) { diamonds(g, D, 0.31, 3.23, 1.73, 3.75, 9, -0.028, SF.leads); g.use(SF.ink); slab(g, D, 0.4, 2.7, 1.64, 3.1, 0, 0.014); line(g, D, 'geo', '181', 1.02, 2.79, 0.23, 0.42, SF.gold, 0.02); }
    if (hi) { const a = D.p(0.3, 0, -0.08), b = D.p(0.42, 0, -1.02); for (const q of [F(a[0], a[2], b[0], b[2])]) { const Q = q.sub(0, q.len, 0, 0.02); shell(g, Q, rect(0, IN + 0.02, Q.len, 2.58), [rect(0.11, IN + 0.75, Q.len - 0.11, 2.46)], 0, -0.045, SF.black, SF.black); glass?.use(small).quad(Q.p(0.11, IN + 0.75, -0.02), Q.p(Q.len - 0.11, IN + 0.75, -0.02), Q.p(Q.len - 0.11, 2.46, -0.02), Q.p(0.11, 2.46, -0.02), [[0, 0], [1, 0], [1, 1], [0, 1]]); g.use(SF.black); for (const u of [0, Q.len]) { const p = (d: number, v: number): V3 => Q.p(u, v, d); if (u) g.quad(p(0, IN + 0.02), p(-0.045, IN + 0.02), p(-0.045, 2.58), p(0, 2.58)); else g.quad(p(-0.045, IN + 0.02), p(0, IN + 0.02), p(0, 2.58), p(-0.045, 2.58)); } g.use(SF.steel); for (const d of [0.05, -0.095]) g.tube([Q.p(Q.len - 0.06, 1.35, d), Q.p(Q.len - 0.06, 1.75, d)], 0.012, 6); } }
    // two broad steps before it
    const q = (r: number, e: number): number[] => { const a = f.p(-e, 0, 0.02), b = f.p(f.len + e, 0, 0.02), c = f.p(f.len + e * 0.4, 0, r), h = f.p(-e * 0.4, 0, r); return [a[0], a[2], h[0], h[2], c[0], c[2], b[0], b[2]].reduce<number[]>((o, _, i, l) => (i % 2 ? o : [...o, l[i]!, l[i + 1]!]), []); }; g.use(SF.step); for (const [r, e, y] of [[0.72, 0.1, G + 0.14], [0.36, 0.02, IN]] as const) { const l = q(r, e); g.cap(l, y); for (const s of Face.ring(l)) sheet(g, s, rect(0, 0, s.len, y)); } g.use(SF.step); const w = [f.p(0.2, 0, d), f.p(0.2, 0, 0.03), f.p(1.84, 0, 0.03), f.p(1.84, 0, d)]; g.quad([w[0]![0], IN, w[0]![2]], [w[1]![0], IN, w[1]![2]], [w[2]![0], IN, w[2]![2]], [w[3]![0], IN, w[3]![2]]); }
  // the awning over the tables, number and street on its hem
  awning(g, west, 0.05, 4.75, 4.27, { out: 1.7, drop: 0.62, hem: 0.26, scallops: hi ? 18 : 0, cloth: SF.cloth, ends: true }); if (hi) line(g, west.sub(0, 4.8, 0, 1.705), 'sans', '181 DOVERCOURT', 2.4, 3.53, 0.075, 0.95, SF.paper, 0.004);
  // the lean-to on Argyle: boards, a roof that slopes to the street, a sliding window towards the corner
  { const x0 = -0.85, x1 = 4.2, z0 = -6.0, z1 = -3.1, h0 = 2.55, h1 = 3.05; for (const [f, a, b] of [[F(x1, z0, x0, z0), h0, h0], [F(x0, z0, x0, z1), h0, h1], [F(x1, z1, x1, z0), h1, h0]] as const) { g.use(SF.black); sheet(g, f, [[0, 0], [f.len, 0], [f.len, b], [0, a]]); if (hi) for (let u = 0.2; u < f.len - 0.05; u += 0.2) { const v = lerp(a, b, u / f.len); slab(g, f, u - 0.012, G, u + 0.012, v, 0, 0.012, 'tb'); } }
    g.use(SF.cast); const o = 0.14; const y0 = h0 - 0.01, y1 = h1 + 0.03, t = 0.09; g.quad([x0 - o, y0, z0 - o], [x0 - o, y1, z1], [x1 + o, y1, z1], [x1 + o, y0, z0 - o]); g.quad([x0 - o, y1 - t, z1], [x0 - o, y0 - t, z0 - o], [x1 + o, y0 - t, z0 - o], [x1 + o, y1 - t, z1]); for (const [a, b] of [[[x0 - o, y0, z0 - o], [x0 - o, y1, z1]], [[x1 + o, y1, z1], [x1 + o, y0, z0 - o]], [[x1 + o, y0, z0 - o], [x0 - o, y0, z0 - o]]] as [V3, V3][]) g.quad([a[0], a[1] - t, a[2]], [b[0], b[1] - t, b[2]], b, a);
    const f = F(x0, z0, x0, z1); g.use(GL.warm); slab(g, f, 0.7, 1.35, 1.9, 2.15, 0, 0.02); g.use(L.frameWhite); for (const [a, b, c, e] of [[0.64, 1.29, 1.96, 1.36], [0.64, 2.14, 1.96, 2.21], [0.64, 1.36, 0.71, 2.14], [1.89, 1.36, 1.96, 2.14], [1.27, 1.36, 1.33, 2.14]] as const) slab(g, f, a, b, c, e, 0, 0.05); if (hi) { g.use(SF.black); slab(g, f, 0.3, 1.02, f.len - 0.02, 1.07, 0, 0.32); for (const u of [0.4, 1.5, 2.7]) beam(g, f.p(u, 1.02, 0.28), f.p(u, 0.72, 0.01), 0.035); } }
  if (hi) { // meters, pipes, a duct and air conditioners on the brick behind it
    g.use(PIPE); for (const u of [3.75, 3.98]) { const p = north.p(U(u), 0, 0.09); g.cylinder([p[0], G, p[2]], [p[0], u > 3.9 ? 7.6 : 4.2, p[2]], 0.045, 0.045, 8); } { const p = north.p(U(3.3), 0.75, 0.16); g.use(L.panelGrey); g.box(p[0], 0.62, p[2], 0.26, 0.32, 0.2); g.use(PIPE); g.tube([[p[0], 0.78, p[2]], [p[0], 0.98, p[2]], [p[0] + 0.2, 0.98, p[2]], [p[0] + 0.2, G, p[2]]], 0.02, 6); }
    g.use(DUCT); slab(g, north, U(6.0), 3.55, U(4.4), 4.25, 0, 0.55); g.use(L.panelWhite); slab(g, north, U(7.6), 3.4, U(6.75), 4.0, 0.05, 0.42); g.use(SF.dark); slab(g, north, U(7.5), 3.46, U(7.0), 3.94, 0.42, 0.424); g.use(L.panelWhite); slab(g, north, U(2.95), 4.98, U(2.25), 5.38, -0.1, 0.35);
    glassName(g, west.sub(0, 4.3, 0, -0.06), 'black', 'BADIALI', 1.2, 1.62, 0.29, 1.72, 0.09, SF.gold); glassName(g, north.sub(0, north.len, 0, -0.06), 'black', 'BADIALI', U(2.21), 1.72, 0.24, 1.22, 0.07, SF.gold); g.use(SF.ink); slab(g, north, U(1.95), 1.02, U(1.62), 1.42, -0.055, -0.05); for (let i = 0; i < 4; i++) { g.use(SF.paper); slab(g, north, U(1.91), 1.34 - i * 0.075, U(1.66 + (i % 2) * 0.05), 1.355 - i * 0.075, -0.05, -0.048); } }
  if (hi) room(g); return clean(g);
}

/** Floor, walls and the big things: what light and shadow need. */
function room(g: Geo): void {
  const ring = [-3.4, RZ0, -4.62, -1.35, RX0 + 0.02, RZ1, RX1, RZ1, RX1, RZ0]; g.use(SF.floor); g.cap(ring, IN); g.use(SF.pale); { const n = ring.length / 2; for (let i = 1; i + 1 < n; i++) g.face3([ring[0]!, CEIL, ring[1]!], [ring[i * 2 + 2]!, CEIL, ring[i * 2 + 3]!], [ring[i * 2]!, CEIL, ring[i * 2 + 1]!]); }
  const s = F(RX1, RZ1, RX0, RZ1), e = F(RX1, RZ0, RX1, RZ1), n = F(-1.4, RZ0, RX1, RZ0); for (const f of [s, e, n]) { g.use(SF.plaster); sheet(g, f, rect(0, IN, f.len, CEIL)); g.use(SF.dark); slab(g, f, 0, IN, f.len, IN + 0.12, 0, 0.015); } patch(g, s, 4.6, 2.5, 1.35, 1.0, 3, SF.bare); patch(g, n, 1.4, 3.0, 0.95, 0.7, 8, SF.bare);
  tiles(g, e, 0.02, IN + 0.12, e.len - 0.02, 2.05, 0.012, SF.tile, SF.joint, 0.15);
  // black and white squares where the cooks stand
  const nx = 7, nz = 16; for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const x0 = 0.66, w = (RX1 - x0) / nx, d = (RZ1 - RZ0) / nz, x = x0 + i * w, z = RZ0 + j * d; g.use((i + j) % 2 ? TILE_B : TILE_W); g.quad([x, IN + 0.005, z + d], [x + w, IN + 0.005, z + d], [x + w, IN + 0.005, z], [x, IN + 0.005, z]); }
  // counter of dark green boards with a top like a butcher's block
  const f = F(0, -1.9, 0, RZ1), c = 0.65; g.use(SF.green); sheet(g, f, rect(0, IN, f.len, 1.42)); for (let u = 0.11; u < f.len; u += 0.11) slab(g, f, u - 0.045, IN + 0.12, u + 0.045, 1.36, 0, 0.012, 'tb'); { const q = F(c, -1.9, 0, -1.9), b = F(c, RZ1, c, -1.9); sheet(g, q, rect(0, IN, q.len, 1.42)); g.use(SF.walnut); sheet(g, b, rect(0, IN, b.len, 1.42)); } g.use(SF.block); g.box(c / 2, 1.445, (RZ1 - 1.95) / 2, c + 0.1, 0.05, RZ1 + 1.95);
  // ledges before both windows
  g.use(SF.walnut); g.box(RX0 + 0.24, 1.45, 0.65, 0.36, 0.06, 3.7); for (const z of [-0.9, 0.7, 2.3]) g.box(RX0 + 0.2, 1.38, z, 0.28, 0.08, 0.05); g.box(-2.35, 1.45, RZ0 + 0.2, 1.7, 0.06, 0.34);
  // the ovens against the tiles
  for (const z of [0.15, 1.75]) at(g, RX1 - 0.52, IN, z, -Math.PI / 2, (q) => deckOven(q, 1.45, 0.95, 2)); g.use(SF.steel); g.box(RX1 - 0.45, 2.75, 0.95, 0.9, 0.5, 3.2);
  g.use(SF.steel); g.box(RX1 - 0.35, IN + 0.88, -1.75, 0.68, 0.04, 1.9); g.box(RX1 - 0.35, IN + 0.25, -1.75, 0.64, 0.03, 1.86); for (const z of [-2.66, -0.84]) for (const x of [RX1 - 0.65, RX1 - 0.06]) g.box(x, IN + 0.44, z, 0.04, 0.88, 0.04);
}

/** What stands on counter and shelves, drawn from nearby only. */
function small_things(fine: boolean): Geo {
  const g = new Geo(), top = 1.47; const s = F(RX1, RZ1, RX0, RZ1), e = F(RX1, RZ0, RX1, RZ1);
  // case with whole pies on two levels, as they go out by the slice
  const cz = 1.05, w = 2.5, h = 0.62; at(g, 0.32, top, cz, -Math.PI / 2, (q) => { showcase(q, w, 0.56, h, 0.33, SF.steel); for (let l = 0; l < 2; l++) for (let i = 0; i < 5; i++) at(q, -w / 2 + 0.27 + i * 0.49, l ? 0.337 : 0.018, 0.02, 0, (t) => { tray(t, 0.235); at(t, 0, 0.006, 0, (i * 2.4 + l) % 6, (p) => pie(p, 0.215, PIES[(i * 2 + l * 3) % 6]!, i + l * 7, [0, 3, 1, 5, 2, 0, 2, 0, 4, 1][i + l * 5]!, fine)); }); });
  if (fine) { // little cards with what it is
    const f = F(0.03, -0.2, 0.03, 2.3); for (let i = 0; i < 5; i++) { g.use(SF.paper); slab(g, f, 0.15 + i * 0.49, top + 0.63, 0.41 + i * 0.49, top + 0.75, 0, 0.004); line(g, f, 'sans', ['CHEESE', 'PEPPERONI', 'MARGHERITA', 'MARINARA', 'MUSHROOM'][i]!, 0.28 + i * 0.49, top + 0.68, 0.034, 0.2, SF.ink, 0.007); } }
  // till, card reader, plates, oil and chilli
  g.use(SF.dark); g.box(0.36, top + 0.02, -1.15, 0.22, 0.03, 0.24); beam(g, [0.36, top + 0.03, -1.15], [0.36, top + 0.16, -1.15], 0.03); { const p = new Geo(); p.use(SF.dark).box(0, 0, 0, 0.03, 0.2, 0.28); g.append(p, [0.94, -0.34, 0, 0, 0.34, 0.94, 0, 0, 0, 0, 1, 0, 0.37, top + 0.24, -1.15, 1]); } g.box(0.1, top + 0.015, -0.85, 0.08, 0.03, 0.15); g.use(SF.paper); g.cylinder([0.4, top, -0.5], [0.4, top + 0.17, -0.5], 0.115, 0.115, 16, 'top'); bottles(g, 0.02, 0.24, top, -1.55, 0.17, [SF.red, SF.card, SF.green], 2, 0.026, fine); bottles(g, 0.3, 0.55, top, -1.7, 0.2, GLASSWARE, 5, 0.028, fine); g.use(SF.kraft); g.box(0.44, top + 0.03, -1.45, 0.2, 0.06, 0.16);
  // boxes piled on a shelf over the bench and on the ovens, bottles beside them
  g.use(SF.walnut); g.box(RX1 - 0.25, 2.1, -1.75, 0.5, 0.04, 1.9); at(g, RX1 - 0.25, 2.12, -2.4, 0, (q) => boxes(q, 24, 0.42, 3, fine)); at(g, RX1 - 0.25, 2.12, -1.9, 0.05, (q) => boxes(q, 27, 0.42, 9, fine)); at(g, RX1 - 0.25, 2.12, -1.4, 0, (q) => boxes(q, 19, 0.42, 14, fine)); at(g, RX1 - 0.4, IN + 0.9, -1.2, 0, (q) => { q.use(SF.steel); q.cylinder([0, 0, 0], [0, 0.3, 0], 0.16, 0.16, 16); q.use(SF.sauce); q.cylinder([0.28, 0, 0], [0.28, 0.001, 0], 0.01, 0.01, 6); }); at(g, RX1 - 0.36, IN + 0.9, -2.0, 0, (q) => { tray(q, 0.24); at(q, 0, 0.006, 0, 0.4, (p) => pie(p, 0.21, 'curd', 31, 0, fine)); });
  at(g, RX1 - 0.55, IN + 0.55 + 0.42 * 2 + 0.03, 0.15, 0, (q) => { q.use(SF.steel); for (let i = 0; i < 5; i++) at(q, 0, i * 0.02, 0, 0, (t) => tray(t, 0.24)); });
  // rack for trays at the end of the counter side, boards with the list, a cooler for bottles
  { const x = 1.5, z = RZ1 - 0.35; g.use(SF.steel); for (const [a, b] of [[-0.5, -0.24], [0.5, -0.24], [-0.5, 0.24], [0.5, 0.24]] as const) g.cylinder([x + a, IN, z + b], [x + a, IN + 1.85, z + b], 0.012, 0.012, 6, false); for (let l = 0; l < 5; l++) { const y = IN + 0.2 + l * 0.4; if (fine) for (let i = 0; i < 7; i++) g.box(x, y, z - 0.24 + i * 0.08, 1, 0.006, 0.008); else g.box(x, y, z, 1, 0.006, 0.48); if (l && l < 4) at(g, x - 0.2, y + 0.005, z, 0, (q) => boxes(q, 5 + l, 0.42, l, fine)); } at(g, x + 0.28, IN + 1.01, z, 0, (q) => { q.use(SF.cast); q.cylinder([0, 0, 0], [0, 0.16, 0], 0.15, 0.17, 14); }); }
  menuBoard(g, e, 2.2, 3.08, 4.6, 3.9, { ground: SF.ink, ink: SF.paper, frame: SF.walnut, title: 'SLICES', far: !fine, rows: [['CHEESE', '5'], ['PEPPERONI', '6'], ['MARGHERITA', '6'], ['MUSHROOM', '6'], ['MARINARA', '5']] }); menuBoard(g, e, 0.35, 3.45, 1.9, 3.92, { ground: SF.ink, ink: SF.paper, frame: SF.walnut, title: 'WHOLE PIES', far: !fine, rows: [['SIXTEEN INCH', '32'], ['HALF AND HALF', '34']] });
  { const f = s; g.use(SF.steel); slab(g, f, 4.95, IN, 5.75, IN + 1.95, 0, 0.6); g.use(SF.dark); slab(g, f, 5.0, IN + 0.22, 5.7, IN + 1.9, 0.6, 0.603); g.use(SF.tube); slab(g, f, 5.02, IN + 1.84, 5.68, IN + 1.88, 0.603, 0.606); for (let l = 0; l < 4; l++) { const y = IN + 0.28 + l * 0.38; g.use(SF.steel); slab(g, f, 5.02, y - 0.012, 5.68, y, 0.603, 0.612); const p = f.p(5.02, 0, 0.62); bottles(g, p[0] - 0.66, p[0], y, p[2] + 0.0, 0.24, GLASSWARE, l + 4, 0.028, fine); } }
  g.use(L.panelWhite); slab(g, F(-1.4, RZ0, RX1, RZ0), 2.6, 3.1, 3.5, 3.4, 0, 0.22); // the air conditioner over the side of the kitchen
  // the lamp over the counter and plain bulbs, stools at the ledge
  pendant(g, 0.3, 2.35, -1.0, CEIL, 'petal', SF.amber); pendant(g, 0.3, 2.35, 1.05, CEIL, 'petal', SF.amber); for (const [x, z] of [[-3, -1.6], [-2.6, 1.4], [1.7, -1.2], [1.7, 1.3]] as const) pendant(g, x, 3.05, z, CEIL, 'globe', SF.bulb);
  for (const q of B.seats) if (q.kind === 'stool') { const [x, z] = P(q.x, q.z); at(g, x, q.y, z, 0, (t) => stool(t, 0.75, SF.walnut, SF.iron)); }
  return g;
}

/** The old brick from nearby: soot under cornice, course and shop front, uneven bricks, a panel of dark headers between the upper windows on Argyle. */
function old(): Geo {
  const g = new Geo(), box = (l: readonly (readonly [number, number])[]) => l.flatMap(([a, b]) => ([[4.85, 6.95], [8.25, 10.3]] as const).map(([v, t]) => [a - 0.06, v, b + 0.06, t + 0.36] as const)), soot = [[10.72, 0.7], [7.72, 0.55]] as const;
  aged(g, west, 0, BAND + 0.02, west.len, 10.72, { soot, holes: box([[0.89, 1.72], [2.31, 3.09]]), seed: 1 }); aged(g, cut, 0, BAND + 0.02, cut.len, 10.72, { soot, holes: box([[0.48, 1.54]]), seed: 2 }); aged(g, north, 0, BAND + 0.02, north.len, 10.72, { soot, holes: [...box([[U(3.06), U(2.1)], [U(7.1), U(6.15)]]), [U(5.85), 9.3, U(3.45), 10.6], [U(7.6), 0, U(4.4), 4.35], [U(2.95), 4.9, U(2.25), 5.4]], seed: 3 }); diaper(g, north, U(5.75), 9.38, U(3.5), 10.62, SF.soot);
  aged(g, next, 0.56, 3.5, next.len, 10.9, { soot: [[11.1, 0.9]], holes: [4.7, 8.1].flatMap((v) => [1.08, 2.45, 4.3].map((u) => [u - 0.08, v, u + 0.86, v + 2.15] as const)).concat([[3.2, 0, 5.75, 3.7] as never]), seed: 4 });
  return g;
}

/** Tables, chairs, rail, posts and belts outside. */
function outside(): Geo {
  const g = new Geo(); for (const [x, z] of YARD.tables) { const [a, b] = P(x, z); at(g, a, G, b, 0, (t) => { table(t, 0.33, SAGE, SF.iron); t.use(SF.red); t.cylinder([0.1, 0.74, 0.05], [0.1, 0.87, 0.05], 0.022, 0.02, 8); }); }
  for (const q of B.seats) if (q.kind === 'chair') { const [x, z] = P(q.x, q.z); at(g, x, G, z, q.yaw + Math.PI, (t) => slatChair(t, SAGE)); }
  pickets(g, YARD.rail.map(([x, z]) => P(x, z)), G, 0.95, SF.iron); const posts = YARD.posts.map(([x, z]): V3 => { const [a, b] = P(x, z); return [a, G, b]; }); for (const p of posts) at(g, p[0], p[1], p[2], 0, (t) => ropePost(t, SF.iron)); belts(g, posts.slice(0, 3), SF.cloth);
  g.use(SF.green); { const p = west.p(0.45, 0, 0.32); g.box(p[0], G + 0.36, p[2], 0.42, 0.72, 0.62); g.use(SF.black); g.box(p[0], G + 0.74, p[2], 0.46, 0.04, 0.66); } return g;
}

function make(): LandmarkBuild {
  const panes = new Geo(), lamp = (x: number, y: number, z: number, intensity: number, range: number): PropLight => ({ pos: [x, y, z], color: [1, 0.8, 0.54], intensity, range });
  return {
    geo: build(true, panes), far: build(false, null), panes, solid: [shift([...C0, ...C1, ...S0, ...S1, 13.1, 9.2, 13.14, 6.45, 15.8, 6.46, ...A1], OX, OZ), shift([-0.85, -6, -0.85, -3.1, 4.2, -3.1, 4.2, -6], OX, OZ)], loose: [...YARD.tables.map(([x, z]) => [x, z, 0.36] as const), ...YARD.posts.map(([x, z]) => [x, z, 0.16] as const)],
    lights: [lamp(-2.8, 3.1, 0, 7, 8), lamp(0.3, 2.9, 0.4, 7, 7), lamp(1.7, 3.1, 0.3, 6, 7), lamp(-6.1, 3.5, 0.6, 3, 5)],
    pieces: [{ id: 'bd.room', lods: [small_things(true), small_things(false)], lodDist: [14], maxDist: 55, at: [[0, 0, 0, 0]] }, { id: 'bd.brick', lods: [old()], maxDist: 70, at: [[0, 0, 0, 0]] }, { id: 'bd.patio', lods: [outside()], maxDist: 90, at: [[0, 0, 0, 0]] }],
  };
}

export const badiali: LandmarkDef = {
  id: 'badiali', name: 'Pizzeria Badiali', blurb: 'Corner shop at Dovercourt and Argyle known for its slices: a black front with gold letters, and often a line around the corner.', x: OX, z: OZ, yaw: 0,
  clear: [[-3296, -888, -3296, -874.5, -3273.5, -874.5, -3273.5, -890.5, -3291.5, -890.5]], bare: [[-3300, -892.2, -3300, -878.5, -3294, -878.5, -3294, -886, -3285, -887, -3285, -892.2]], view: lookFrom(-3303.5, -894.5, -3293.5, -885), build: make,
};
