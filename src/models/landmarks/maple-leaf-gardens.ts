/**
 * Maple Leaf Gardens, Carlton and Church Streets: Ross and Macdonald's arena of 1931 in yellow brick with bands of pale stone, corner towers a step lower than the hall, tall
 * windows between stepped brick ribs over the marquee, green copper copings and the great white roof, a square dome that spans the whole hall. Since 2012 a grocery on the
 * ground floor and the athletic centre of the university above it.
 */
import { Geo, type V3 } from '../../core/geo.ts';
import { defineMaterial, M } from '../../core/materials.ts';
import { grid, PAVE, side, street, windows, type Bay, type Fill, type Hole } from './carlton-walls.ts';
import { plain } from './campus-modern.ts';
import { beam, clean, doors, Face, lookFrom, ringRect, shift, slab, sweep, text } from './kit.ts';
import { letters } from './letters.ts';
import { GL, L } from './mats.ts';
import { INKS, lightbox, marquee } from './playhouse.ts';
import type { LandmarkBuild, LandmarkDef, PropLight } from './types.ts';

const OX = 538.8, OZ = -1599.7;
const BRICK = defineMaterial('lm.mlg.brick', { color: [0.66, 0.565, 0.395], rough: 0.9, tex: 'brick_buff' }), RIB = defineMaterial('lm.mlg.rib', { color: [0.555, 0.46, 0.31], rough: 0.92, tex: 'brick_buff' }), STONE = defineMaterial('lm.mlg.stone', { color: [0.53, 0.475, 0.4], rough: 0.88, tex: 'limestone' }), FOOT = defineMaterial('lm.mlg.foot', { color: [0.61, 0.53, 0.4], rough: 0.88, tex: 'limestone' });
const COPE = defineMaterial('lm.mlg.coping', { color: [0.13, 0.42, 0.34], rough: 0.55 }), WHITE = defineMaterial('lm.mlg.roof', { color: [0.83, 0.84, 0.84], rough: 0.62 }), DECK = defineMaterial('lm.mlg.deck', { color: [0.27, 0.27, 0.27], rough: 0.95, tex: 'roof_gravel' }), SASH = defineMaterial('lm.mlg.sash', { color: [0.13, 0.165, 0.15], rough: 0.5, metal: 0.3 }), BLACK = defineMaterial('lm.mlg.black', { color: [0.05, 0.05, 0.055], rough: 0.4 }), RED = defineMaterial('lm.mlg.red', { color: [0.76, 0.09, 0.05], rough: 0.45 });

/** Half sizes: corner towers, bays beside them, the hall along Carlton Street and along Church Street; tops of the three. */
const KX = 53.35, KZ = 42.1, BX = 41.45, BZ = 42.85, PX = 32.4, PZ = 43.2, EX = 53.55, EZ = 35.1, TOP = { tower: 22.3, bay: 24.4, hall: 25.7 };
/** Stone bands: over the shops, over the tall windows, under the parapet of the hall. */
const LOW: Hole = [0, 3.9, 0, 4.8], MID: Hole = [0, 18.3, 0, 19.4], HIGH: Hole = [0, 21.3, 0, 22.3];
const FILL: Fill = { frame: SASH, depth: 0.28, nu: 3, nv: 4, bar: 0.045, sill: 0.14, stone: STONE };

function band(g: Geo, f: Face, [, a, , b]: Hole, u0 = 0, u1 = f.len): void { g.use(STONE); slab(g, f, u0, a, u1, b, 0, 0.07); }
/** Brick courses that stand out near the corners. */
function quoins(g: Geo, f: Face, u0: number, u1: number, v0 = 5.5, v1 = 18): void { g.use(RIB); for (let v = v0; v < v1; v += 1.05) slab(g, f, u0, v, u1, v + 0.2, 0, 0.09, 'lr'); }
/** Stepped ribs of brick on both sides of an axis, with the head of stone that joins them. */
function ribs(g: Geo, f: Face, c: number, half: number, v0: number, v1: number, head = true): void {
  g.use(RIB); for (const s of [-1, 1]) for (const [e, w, d] of [[half, 0.3, 0.08], [half + 0.42, 0.26, 0.16], [half + 0.8, 0.24, 0.24]] as const) { const u = c + s * (e + w / 2); slab(g, f, u - w / 2, v0, u + w / 2, v1, 0, d, 'tb'); }
  if (head) { g.use(STONE); slab(g, f, c - half - 1.04, v1, c + half + 1.04, v1 + 0.28, 0, 0.28); slab(g, f, c - half - 0.7, v1 - 0.34, c + half + 0.7, v1, 0, 0.1, 'lrt'); }
}
/** Rounded stone bay with mouldings under a tall window. */
function drum(g: Geo, f: Face, c: number, r: number, v0: number, v1: number): void {
  g.use(STONE); const p = f.p(c, 0, -0.25), n = 5, h = (v1 - v0) / n, q: [number, number][] = [[0.3, v0 - 0.35]]; for (let i = 0; i < n; i++) q.push([r, v0 + i * h], [r, v0 + (i + 0.72) * h], [r + 0.09, v0 + (i + 0.76) * h], [r + 0.09, v0 + (i + 0.97) * h]); q.push([r * 0.8, v1]);
  const a = Math.atan2(-f.nz, f.nx); g.lathe(p[0], p[2], q.map(([x, y]): [number, number] => [x, y]), 6, [a - Math.PI * 0.46, a + Math.PI * 0.46]);
}
const louvre = (g: Geo, f: Face, c: number, v0: number, v1: number): void => { g.use(L.frameDark); plain(g, f, v0, v1, c - 0.6, c + 0.6, 0.02); g.use(STONE); for (let i = 0; i < 5; i++) slab(g, f, c - 0.6, v0 + ((v1 - v0) * (i + 0.15)) / 5, c + 0.6, v0 + ((v1 - v0) * (i + 0.7)) / 5, 0.02, 0.12, 'lr'); for (const s of [-1, 1]) slab(g, f, c + s * 0.95 - 0.28, v0 - 0.3, c + s * 0.95 + 0.28, v1 + 0.35, 0, 0.2); };

const DOORS: Bay[] = [-6.3, 0, 6.3].map((c) => ({ u0: PX + c - 2.5, u1: PX + c + 2.5, h: 3.35, kind: 'doors', n: 4 }));
/** Long wall of the hall over the band of the ground floor: five tall windows and two narrower bays to Carlton and Wood Streets, seven and two to the sides. */
function hall(g: Geo, hi: boolean, f: Face, front: boolean, foot: readonly Bay[], glass?: number): void {
  const m = f.len / 2, wide = f.len < 66, axes = wide ? [-12.6, -6.3, 0, 6.3, 12.6].map((c) => m + c) : [-17.6, -11.7, -5.85, 0, 5.85, 11.7, 17.6].map((c) => m + c), outer = wide ? [m - 22.6, m + 22.6] : [m - 25.2, m + 25.2], hw = wide ? 0.78 : 0.55, top = 17.1; street(g, hi, f, LOW[1], foot, FOOT, { frame: L.frameDark, depth: 0.45, ...(glass && { glass }) });
  const small: Hole[] = wide ? grid(axes, 1.5, [[5.1, 6.3]]) : [...grid(axes.map((c) => c - 0.75), 0.85, [[5.4, 6.8], [7.6, 9]]), ...grid(axes.map((c) => c + 0.75), 0.85, [[5.4, 6.8], [7.6, 9]])], cols = wide ? [] : [m - 29.4, m - 21.3, m + 21.3, m + 29.4], tall = grid(axes, hw * 2, [wide ? [9.6, 16.7] : [10.4, 15.9]]);
  windows(g, hi, f, 0, LOW[3], f.len, MID[1], BRICK, tall, { ...FILL, nv: wide ? 10 : 8, sill: 0 }); // the smaller ones as panes of their own, so that the far model can leave them out
  if (hi) { const q = f.sub(0, f.len, 0, 0.012); for (const h of [...small, ...grid(outer, 1.05, wide ? [[9.2, 14.9], [5.2, 6.6]] : [[6.8, 8.5], [9.9, 11.7], [13, 14.8]]), ...grid(cols, 1.15, [[6.8, 8.5], [9.9, 11.7], [13, 14.8]])]) inlaid(g, q, h); for (const c of outer) { louvre(g, f, c, 15.5, 16.8); ribs(g, f, c, 0.85, LOW[3], 17.2, false); } for (const c of axes) { ribs(g, f, c, hw + 0.12, LOW[3], top); if (wide) drum(g, f, c, 0.72, 6.7, 9.55); else { g.use(STONE); slab(g, f, c - 0.6, 9.3, c + 0.6, 10.3, 0, 0.2); } } for (const [a, b] of [[0.05, 3.7], [f.len - 3.7, f.len - 0.05]] as const) quoins(g, f, a, b); }
  band(g, f, LOW); band(g, f, MID); band(g, f, HIGH); if (hi) { g.use(RIB); slab(g, f, 0, MID[1] - 0.24, f.len, MID[1] - 0.08, 0, 0.13, 'lrt'); }
  windows(g, hi, f, 0, MID[3], f.len, HIGH[1], BRICK, hi ? grid([...axes, ...outer], 0.75, [[19.6, 21.1]]) : [], { ...FILL, nu: 2, nv: 2, sill: 0 }); g.use(BRICK); plain(g, f, HIGH[3], TOP.hall); if (!front && !hi) return;
}
/** Window set a little into the brick without cutting the wall: a dark frame round glass that lies in the shade of its lintel. */
function inlaid(g: Geo, f: Face, [a, v0, b, v1]: Hole): void {
  g.use(RIB); slab(g, f, a - 0.13, v0, a, v1 + 0.13, 0, 0.1, 'tb'); slab(g, f, b, v0, b + 0.13, v1 + 0.13, 0, 0.1, 'tb'); slab(g, f, a, v1, b, v1 + 0.13, 0, 0.1, 'lr'); g.use(STONE); slab(g, f, a - 0.16, v0 - 0.15, b + 0.16, v0, 0, 0.14, 'lr');
  const s = Math.sin(a * 91.7 + v0 * 37.3 + f.o[0]) * 43758.5, r = s - Math.floor(s); g.use(r < 0.5 ? GL.dark : r < 0.75 ? GL.dim : GL.warm); plain(g, f, v0, v1, a, b, 0.012); g.use(SASH); const nv = Math.max(2, Math.round((v1 - v0) / 0.55)), e = 0.024; for (const t of [1 / 3, 2 / 3]) plain(g, f, v0, v1, a + (b - a) * t - e, a + (b - a) * t + e, 0.03); for (let i = 1; i < nv; i++) { const v = v0 + ((v1 - v0) * i) / nv; plain(g, f, v - e, v + e, a, b, 0.034); }
}
/** Corner tower and the bay beside it, at the corner (sx, sz). */
function corner(g: Geo, hi: boolean, sx: number, sz: number): void {
  const ns = sz > 0 ? 's' : 'n', ew = sx > 0 ? 'e' : 'w', span = (a: number, b: number, s: number): [number, number] => (s > 0 ? [a, b] : [-b, -a]), rows3 = [[6.8, 9], [11.4, 13.3], [14.5, 16.4]] as const, rows4 = [[6.6, 8.6], [9.9, 11.7], [12.9, 14.7], [15.6, 17.2]] as const;
  const k = side(ns, sz * KZ, ...span(BX, KX, sx)), e = side(ew, sx * KX, ...span(EZ, KZ, sz)), b = side(ns, sz * BZ, ...span(PX, BX, sx)), south = sz > 0, shop = sx > 0 && south, last = (f: Face): [number, number] => ((ns === 's') === (sx > 0) ? [f.len - 3.6, f.len - 0.05] : [0.05, 3.6]);
  // foot: shop windows under a canopy at Church Street, the ramp of the garage at the west end
  street(g, hi, k, LOW[1], shop ? [{ u0: 0.6, u1: 3.7, h: 3.3, kind: 'doors', n: 2 }, { u0: 4.6, u1: 7.7, h: 3.3, kind: 'doors', n: 2 }, { u0: 8.4, u1: k.len - 0.8, h: 3.3, kind: 'shop' }] : south ? [{ u0: 0.9, u1: 9.6, h: 3.5, kind: 'gate' }] : [], FOOT, { frame: L.frameDark });
  street(g, hi, e, LOW[1], shop ? [{ u0: 0.8, u1: e.len - 0.8, h: 3.3, kind: 'shop' }] : [], FOOT, { frame: L.frameDark }); street(g, hi, b, LOW[1], south ? [{ u0: 1, u1: 4.4, h: 3.1, kind: 'shop' }, { u0: 5, u1: 8.4, h: 3.1, kind: 'shop' }] : [], FOOT, { frame: L.frameDark });
  const mk = (ns === 's') === (sx > 0) ? 4.6 : k.len - 4.6, me = e.len / 2, mb = b.len / 2 + ((ns === 's') === (sx > 0) ? -0.8 : 0.8), far = hi ? 1 : 0;
  windows(g, hi, k, 0, LOW[3], k.len, MID[1], BRICK, grid([mk - 1.4, mk + 1.4], 1.25, rows3), FILL); windows(g, hi, e, 0, LOW[3], e.len, MID[1], BRICK, grid([me], 1.5, rows4), FILL); windows(g, hi, b, 0, LOW[3], b.len, MID[1], BRICK, grid([mb - 1.4, mb + 1.4], 1.1, [[6.8, 9.4], [11.7, 13.5], [14.8, 16.6]]), FILL); windows(g, hi, b, 0, MID[3], b.len, HIGH[1], BRICK, far ? grid([mb - 1.4, mb + 1.4], 1.1, [[19.5, 21.2]]) : [], { ...FILL, nv: 3, sill: 0 });
  for (const f of [k, e, b]) { band(g, f, LOW); band(g, f, MID); } band(g, b, HIGH); g.use(BRICK); plain(g, k, MID[3], TOP.tower); plain(g, e, MID[3], TOP.tower); plain(g, b, HIGH[3], TOP.bay);
  // the small faces where one part stands in front of the other, and those above the lower roofs
  for (const [f, y0, y1] of [[side(ew, sx * BX, ...span(EZ, BZ, sz)), 0, TOP.bay], [side(ew, sx * PX, ...span(EZ, PZ, sz)), 0, TOP.hall], [side(ns, sz * EZ, ...span(PX, EX, sx)), 0, TOP.hall]] as const) { g.use(BRICK); plain(g, f, y0, y1); band(g, f, HIGH); }
  if (hi) { for (const f of [k, e, b]) { g.use(RIB); slab(g, f, 0, MID[1] - 0.24, f.len, MID[1] - 0.08, 0, 0.13, 'lrt'); } quoins(g, k, ...last(k)); quoins(g, e, 0.05, 1.7); quoins(g, e, e.len - 1.7, e.len - 0.05); { const [a, c] = last(b); quoins(g, b, a < 1 ? a : c - 2, a < 1 ? 2.05 : c); } for (const [f, c] of [[k, mk], [b, mb]] as const) { g.use(RIB); for (const u of [-2.6, -2.3, 0, 2.3, 2.6]) slab(g, f, c + u - 0.06, LOW[3], c + u + 0.06, 17.8, 0, 0.07, 'tb'); } }
  const roof = (x0: number, z0: number, x1: number, z1: number, y: number, m: number): void => { const [a, c] = span(x0, x1, sx), [d, h] = span(z0, z1, sz); g.use(DECK); g.cap(ringRect(a, d, c, h), y - 0.7); g.use(COPE); const r = ringRect(a, d, c, h); if (m) sweep(g, r, true, [[0, -0.32], [0.09, -0.32], [0.09, 0.1], [-0.35, 0.1], [-0.35, -0.75]], y, false); }; roof(BX, EZ, KX, KZ, TOP.tower, 1); roof(PX, EZ, BX, BZ, TOP.bay, 1);
}
/** The white roof: four curved sides that meet in sharp hips, a flatter field in the middle. */
function dome(g: Geo, hi: boolean): void {
  const P = [[29.6, 24.9], [28.9, 26.4], [27.2, 29.3], [24.6, 32.4], [21.4, 35.2], [17.6, 37.6], [13, 39.6], [8, 40.9], [0.02, 41.5]] as const, K = 1.08, q = hi ? P : P.filter((_, i) => !(i % 2)); g.use(WHITE);
  for (const [ax, az, bx, bz] of [[-1, 1, 1, 1], [1, 1, 1, -1], [1, -1, -1, -1], [-1, -1, -1, 1]] as const) g.loft(q.map(([h, y]): V3[] => [[ax * h, y, az * h * K], [bx * h, y, bz * h * K]]));
  if (hi) { const h = 16.4, y = 38.22, c: V3[] = [[-h, y, h * K], [h, y, h * K], [h, y, -h * K], [-h, y, -h * K]]; g.use(L.panelGrey); c.forEach((a, i) => beam(g, a, c[(i + 1) % 4]!, 0.22, 0.16, [0, 1, 0], false)); for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]] as const) { g.use(L.panelWhite); g.box(sx * 30.6, 26.2, sz * 32.4, 3.4, 2.6, 2.6, 'y'); } }
  g.use(L.panelGrey); g.box(-9, 40.6, -9, 6.4, 3.4, 4.6, 'y'); if (!hi) return; g.use(DECK); for (const y of [40.9, 41.5]) g.box(-9, y, -9, 6.6, 0.2, 4.8);
}
function model(hi: boolean): Geo {
  const g = new Geo(), S = side('s', PZ, -PX, PX), E = side('e', EX, -EZ, EZ), N = side('n', -PZ, -PX, PX), W = side('w', -EX, -EZ, EZ), shop = (u0: number, w = 5): Bay => ({ u0, u1: u0 + w, h: 3.2, kind: 'shop' });
  hall(g, hi, S, true, [shop(1, 3.6), shop(6, 5.6), ...DOORS, shop(53.2, 5.6), shop(60.2, 3.4)]); hall(g, hi, E, true, [{ u0: 0.8, u1: 5.8, h: 3.3, kind: 'shop' }, shop(18, 4.4), shop(24, 4.4), shop(30, 4.4), shop(36, 4.4), shop(42, 4.4), shop(48, 4.4), { u0: 58.8, u1: 67.4, h: 3.6, kind: 'gate' }]); hall(g, hi, N, false, [{ u0: 31, u1: 34, h: 3, kind: 'doors', n: 2 }]); hall(g, hi, W, false, []);
  for (const sx of [1, -1]) for (const sz of [1, -1]) corner(g, hi, sx, sz);
  const cross = [-PX, EZ, -PX, PZ, PX, PZ, PX, EZ, EX, EZ, EX, -EZ, PX, -EZ, PX, -PZ, -PX, -PZ, -PX, -EZ, -EX, -EZ, -EX, EZ]; g.use(DECK).cap(cross, TOP.hall - 0.8); g.use(COPE); sweep(g, cross, true, [[0, -0.32], [0.09, -0.32], [0.09, 0.1], [-0.4, 0.1], [-0.4, -0.85]], TOP.hall, false); dome(g, hi);
  // marquee with its sign, the name of the athletic centre standing on it
  const a = PX - 16.55, b = PX + 16.55, D = 3.2; if (hi) marquee(g, true, S, a, b, 3.72, 0.4, D, { box: BLACK, rods: [a + 3.4, a + 9.9, PX, b - 9.9, b - 3.4], anchor: 2.5, bulbs: 0.55 }); else { g.use(BLACK); slab(g, S, a, 3.72, b, 4.1, 0, D); } lightbox(g, S, a, b, 4.12, 5.36, 0, D + 0.06, 1); g.use(BLACK); if (hi) for (const u of [-8.9, 8.9]) plain(g, S, 4.2, 5.28, PX + u - 0.06, PX + u + 0.06, D + 0.085);
  const steel = (f: Face, u: number): void => { g.use(L.alu); text(g, f, 'TMU', u, 19.75, 2.05, { center: true, depth: hi ? 0.28 : 0, d: 0.1, weight: 0.19 }); }; steel(side('s', KZ, BX, KX), 6.6); steel(side('e', KX, EZ, KZ), 3.5); if (hi) steel(side('e', KX, -KZ, -EZ), 3.5);
  text(g, S, 'MAPLE LEAF GARDENS', PX, 4.38, 0.74, { center: true, face: INKS.ink, d: D + 0.09, weight: 0.13, track: 0.3, sx: 1.12 });
  if (hi) {
    for (const s of [-1, 1]) { text(g, S, 'MATTAMY', PX + s * 12.7, 4.86, 0.27, { center: true, face: INKS.ink, d: D + 0.09, track: 0.4 }); text(g, S, 'ATHLETIC CENTRE', PX + s * 12.7, 4.4, 0.27, { center: true, face: INKS.ink, d: D + 0.09, track: 0.4 }); } text(g, S, 'MATTAMY ATHLETIC CENTRE', PX, 5.42, 0.62, { center: true, face: BLACK, side: BLACK, d: 2.4, depth: 0.08, weight: 0.13 });
    for (const [c, m] of [[13.3, BLACK], [18.6, INKS.paper], [44.9, BLACK], [50.4, BLACK]] as const) { g.use(L.bronze); slab(g, S, c - 0.8, 0.95, c + 0.8, 2.95, 0, 0.09, ''); g.use(m); plain(g, S, 1.05, 2.85, c - 0.7, c + 0.7, 0.115); } // show cases
  }
  // canopy of the grocery round the corner of Church Street
  const y = 3.42, p = 2.3; g.use(BLACK); const cr = ringRect(BX + 0.2, EZ - 6.6, KX + p, KZ + p); g.extrude(cr, y, y + 0.34, { bottom: true, topMat: DECK }); const K = side('s', KZ, BX, KX), Q = side('e', KX, EZ - 6.6, KZ);
  g.use(RED); for (const [f, u] of [[K, 2.2], [Q, 1.2]] as const) { slab(g, f, u, 4, u + 0.95, 4.95, 0.1, 0.24); if (hi) letters(g, f, 'sans', 'Loblaws', u + 1.2, 4.12, 0.78, { face: L.letterWhite, side: L.alu, d: 0.1, depth: 0.12, tol: 0.03 }); g.use(RED); } if (hi) { g.use(M.lampWarm); for (const f of [K, Q]) for (let u = 1; u < f.len; u += 2.4) { const c = f.p(u, 0, 1.2); g.box(c[0], y - 0.03, c[2], 0.22, 0.06, 0.22, 'Y'); } }
  // flagpoles on the parapet, the chimney at the back
  g.use(L.panelWhite); for (const u of [PX - 19.5, PX, PX + 19.5]) { const c = S.p(u, 0, 0.5); g.cylinder([c[0], 21.4, c[2]], [c[0], 32.2, c[2]], 0.14, 0.08, hi ? 7 : 4, 'top'); if (hi) { slab(g, S, u - 0.1, 22, u + 0.1, 22.25, 0, 0.45); slab(g, S, u - 0.1, 24.6, u + 0.1, 24.85, 0, 0.45); } } g.cylinder([-45, 24, -28], [-45, 40, -28], 1.1, 0.95, hi ? 12 : 5, 'top');
  return clean(g);
}

const at = (r: number[]): number[] => shift(r, OX, OZ), warm: V3 = [1, 0.8, 0.52];
const lamps: PropLight[] = [...[-11, 0, 11].map((x): PropLight => ({ pos: [x, 3.3, PZ + 2], color: warm, intensity: 14, range: 13 })), ...[-22.6, -12.6, 0, 12.6, 22.6].map((x): PropLight => ({ pos: [x, 5.8, PZ + 1.2], color: warm, intensity: 26, range: 16, dir: [0, 0.97, -0.24], cone: 0.5 })), { pos: [KX - 5, 3.1, KZ + 1.3], color: warm, intensity: 8, range: 9 }];
export const mapleLeafGardens: LandmarkDef = {
  id: 'maple-leaf-gardens', name: 'Maple Leaf Gardens', blurb: 'The home of the Toronto Maple Leafs from 1931 to 1999, built in five and a half months. Today groceries are sold where the seats were, and the university plays hockey upstairs, right under the old dome.',
  x: OX, z: OZ, yaw: 0, clear: [at(ringRect(-55, -44.5, 54.5, 47.5))], view: lookFrom(612, -1532, 575, -1580),
  build(): LandmarkBuild { return { geo: model(true), far: model(false), solid: [at([-KX, KZ, -BX, KZ, -BX, BZ, -PX, BZ, -PX, PZ, PX, PZ, PX, BZ, BX, BZ, BX, KZ, KX, KZ, KX, -KZ, BX, -KZ, BX, -BZ, PX, -BZ, PX, -PZ, -PX, -PZ, -PX, -BZ, -BX, -BZ, -BX, -KZ, -KX, -KZ])], lights: lamps }; },
};
