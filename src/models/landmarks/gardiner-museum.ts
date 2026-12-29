/**
 * Gardiner Museum, Queen's Park: the museum of ceramics that Keith Wagland built in 1984 and Kuwabara Payne McKenna Blumberg opened towards the street in 2006. Frames of pale limestone around dark
 * glass are stacked like boxes on a shelf, one of them reaches out over the door on two piers of black granite, a tall screen of louvres stands beside it. Outline after OpenStreetMap, heights after the
 * City's survey and photographs (docs/credits/north-museums.md); the back and the exact lines of the beds are a guess.
 */
import { Geo, type V2, type V3 } from '../../core/geo.ts';
import { defineMaterial, M } from '../../core/materials.ts';
import { panes, plain } from './campus-modern.ts';
import { facet } from './church-kit.ts';
import { Face, ccw, clean, doors, lookFrom, rail, rect, reveal, ringRect, sheet, shift, slab, text, textWidth } from './kit.ts';
import { GL, L } from './mats.ts';
import { GREEN, clump } from './stackt-green.ts';
import type { LandmarkBuild, LandmarkDef } from './types.ts';

const OX = -276, OZ = -2526, F = (ax: number, az: number, bx: number, bz: number, y = 0): Face => Face.from(ax - OX, az - OZ, bx - OX, bz - OZ, y);
const STONE = defineMaterial('gardiner.stone', { color: [0.6, 0.575, 0.53], rough: 0.86, tex: 'limestone' }), JOINT = defineMaterial('gardiner.joint', { color: [0.42, 0.4, 0.37], rough: 0.95 }), BLACK = defineMaterial('gardiner.granite', { color: [0.045, 0.048, 0.056], rough: 0.4, tex: 'granite' });
const SLAT = defineMaterial('gardiner.louvre', { color: [0.5, 0.485, 0.455], rough: 0.7 }), MILK = defineMaterial('gardiner.milk-glass', { color: [0.5, 0.63, 0.6], rough: 0.2 }), LIME = defineMaterial('gardiner.lettering', { color: [0.42, 0.7, 0.12], rough: 0.5 });
/** Heights: terrace, underside and top of the slab over the ground floor, floor of the third storey, roof. */ const T = 0.96, S0 = 3.42, S1 = 3.95, UP = 8.66, ROOF = 13.86;
/** Planes from the street to the back, and the limits between the parts from north to south. */ const X = { box: -288.42, slab: -281.4, mid: -275.24, tall: -269.16, set: -266.2, back: -262 } as const, Z = { n: -2536.05, a: -2533.42, b: -2528, c: -2521.5, s: -2514.9 } as const;
const west = (x: number, z0: number, z1: number, y = 0): Face => F(x, z0, x, z1, y);

/** Stone with the joints of its slabs. */
function stone(g: Geo, hi: boolean, f: Face, u0: number, v0: number, u1: number, v1: number, d = 0, holes: V2[][] = []): void {
  g.use(STONE); sheet(g, f, rect(u0, v0, u1, v1), holes, d); if (!hi || holes.length) return; g.use(JOINT); for (let v = v0 + 0.62; v < v1 - 0.2; v += 0.62) plain(g, f, v - 0.009, v + 0.009, u0, u1, d + 0.02); const n = Math.round((u1 - u0) / 1.35); for (let i = 1; i < n; i++) { const u = u0 + ((u1 - u0) * i) / n; plain(g, f, v0, v1, u - 0.009, u + 0.009, d + 0.02); }
}
/** Frame of stone t wide round a picture of glass that lies `deep` behind it; `foot` = height of its lower bar. */
function frame(g: Geo, hi: boolean, f: Face, u0: number, v0: number, u1: number, v1: number, t: number, foot: number, deep: number, n: number, seed: number, cross?: number[]): void {
  const h = [u0 + t, v0 + foot, u1 - t, v1 - t] as const, hole = rect(...h); stone(g, hi, f, u0, v0, u1, v1, 0, [hole]); g.use(STONE); reveal(g, f, hole, 0, -deep); panes(g, hi, f, h[0], h[2], h[1], h[3], -deep, n, L.frameDark, seed, cross ? { w: 0.06, cross } : { w: 0.06 });
}

function ground(g: Geo, hi: boolean): void {
  // slab over the ground floor with its stone foot in the north
  const f = west(X.slab, Z.a, Z.c, T), w = west(X.slab + 0.45, Z.a, Z.c, T), h = S0 - T; g.use(STONE); slab(g, f, 0, h, f.len, S1 - T, -6.2, 0, 'b'); slab(g, f, 0, 0, 0.5, h, -2, 0, 'tb'); g.use(M.concreteDark); { const a = f.p(0, h, 0), b = f.p(f.len, h, 0), c = f.p(f.len, h, -2), d = f.p(0, h, -2); g.quad(b, a, d, c); }
  // shop: glass round its south corner, then black granite with slits for windows, set back under the slab
  panes(g, hi, w, 0.5, 4.5, 0.06, h, 0, 3, L.frameDark, 3, { w: 0.05 }); g.use(GL.warm); { const q = F(X.slab + 0.45, Z.a + 4.5, X.slab + 1.7, Z.a + 4.5, T); g.use(GL.lobby); plain(g, q, 0.06, h); } if (hi) { g.use(L.letterWhite); text(g, w, 'Gardiner', 0.75, 1.72, 0.27, { d: 0.05, weight: 0.15, depth: 0.02 }); g.use(LIME); text(g, w, 'Shop', 0.75 + textWidth('Gardiner ', 0.27), 1.72, 0.27, { d: 0.05, weight: 0.17, depth: 0.02 }); }
  const k = w.sub(0, w.len, 0, -1.25), slits: V2[][] = [6, 9.6].map((u) => rect(u, 0.55, u + 0.75, 2.25)); g.use(BLACK); sheet(g, k, rect(4.5, 0, k.len, h), hi ? slits : []); if (hi) { for (const s of slits) { reveal(g, k, s, 0, -0.25); g.use(GL.lobby); plain(g, k, 0.55, 2.25, s[0]![0], s[1]![0], -0.25); g.use(BLACK); } slab(g, k, 4.9, 0, 5.5, h, 0, 0.5, 'tb'); }
  // door under the box: panes without frames, three of them doors
  const e = west(-282.3, Z.c + 0.35, Z.s + 0.5, T), H = 3.86 - T; g.use(GL.lobby); plain(g, e, 0, H, 0, e.len); panes(g, hi, F(-282.3, Z.s + 0.5, -272, Z.s + 0.5, T), 0, 10.3, 0, H, 0, 5, L.alu, 5, { w: 0.03 }); { const q = F(-272, Z.c + 0.35, -282.3, Z.c + 0.35, T); g.use(GL.lobby); plain(g, q, 0, H, q.len - 2.2, q.len); }
  if (hi) { g.use(L.alu); for (const u of [1.4, 2.3, 3.2, 4.1]) slab(g, e, u - 0.012, 0, u + 0.012, H, 0, 0.03, 'tb'); slab(g, e, 1.4, 2.25, 4.1, 2.31, 0, 0.04); for (const u of [2.18, 2.42, 3.32]) slab(g, e, u - 0.02, 0.75, u + 0.02, 1.7, 0.05, 0.09); slab(g, e, 0, 0, e.len, 0.05, 0, 0.03); }
  g.use(BLACK); for (const [z0, z1] of [[Z.c + 0.3, Z.c + 1.35], [Z.s - 1.1, Z.s - 0.05]] as const) g.extrude(shift(ringRect(-288, z0, -286.75, z1), -OX, -OZ), T, 3.9, { top: false });
  g.use(BLACK); plain(g, F(-272, Z.s, -262, Z.s), 0, 3.9); { const q = F(-272, Z.s + 0.5, -272, Z.s); plain(g, q, 0, 3.9); }
}
function boxes(g: Geo, hi: boolean): void {
  // the tall frame in the north, the smaller box in front of it
  const t = west(X.tall, Z.n, Z.b), m = west(X.mid, Z.a, Z.b); frame(g, hi, t, 0, 0, t.len, 11.75, 0.45, 0.02, 0.45, 5, 11, [0.32, 0.52, 0.9]); frame(g, hi, m, 0, S1, m.len, UP, 0.5, 0.62, 0.55, 4, 17);
  g.use(STONE); g.quad(m.p(m.len, UP), m.p(m.len, UP, -6.08), m.p(0, UP, -6.08), m.p(0, UP)); { const a = t.p(0, 11.75), b = t.p(t.len, 11.75); g.quad(a, b, [b[0] + 3, b[1], b[2]], [a[0] + 3, a[1], a[2]]); } stone(g, hi, F(X.tall, Z.a, X.mid, Z.a), 0, S1, 6.08, UP); stone(g, hi, F(X.set, Z.n, X.tall, Z.n), 0, 0, 2.96, 11.75); stone(g, hi, F(X.mid, Z.a, X.slab, Z.a), 0, 0, 6.16, S1); g.use(STONE); plain(g, F(X.tall, Z.a, X.mid, Z.a), 0, S1);
  if (hi) for (const [x, z0, z1, y] of [[X.mid + 0.25, Z.a + 0.3, Z.b, UP], [X.slab + 0.3, Z.a + 0.3, Z.b, S1]] as const) rail(g, [[x - OX, y, z0 - OZ], [x - OX, y, z1 - OZ]], 1.05, { glass: GL.rail, metal: L.alu, bars: 0, every: 2.6 });
  // wall set back beside the neighbour, the band of milky glass above and a dark grille
  const s = west(X.set, -2543.84, Z.n), b = west(X.set + 0.6, -2543.84, Z.b); stone(g, hi, s, 0, 0, s.len, 11.2); g.use(STONE); g.quad(s.p(0, 11.2), s.p(s.len, 11.2), s.p(s.len, 11.2, -0.6), s.p(0, 11.2, -0.6)); g.use(MILK); plain(g, b, 11.2, 13.5, 0, 12); g.use(L.frameDark); plain(g, b, 11.2, 13.5, 12, b.len); slab(g, b, 0, 13.5, b.len, 13.7, -2, 0.12, 'b'); if (hi) for (let i = 0; i <= 8; i++) slab(g, b, i * 1.5 - 0.02, 11.2, i * 1.5 + 0.02, 13.5, 0, 0.04, 'tb'); stone(g, hi, F(X.back, -2543.84, X.set, -2543.84), 0, 0, 4.2, 11.2); g.use(MILK); plain(g, F(X.back, -2543.84, X.set + 0.6, -2543.84), 11.2, 13.5);
  // the screen of louvres
  const l = west(-281.1, Z.b, Z.c), n = hi ? 56 : 0, y0 = S1, y1 = 13.3; g.use(hi ? L.frameDark : SLAT); plain(g, l, y0, y1, 0, l.len, hi ? -0.35 : 0); if (hi) { g.use(SLAT); for (let i = 0; i < n; i++) { const v = y0 + ((i + 0.5) * (y1 - y0)) / n; g.quad(l.p(0, v - 0.045, 0), l.p(l.len, v - 0.045, 0), l.p(l.len, v + 0.045, -0.03), l.p(0, v + 0.045, -0.03)); g.quad(l.p(0, v + 0.045, -0.03), l.p(l.len, v + 0.045, -0.03), l.p(l.len, v + 0.045, -0.2), l.p(0, v + 0.045, -0.2)); g.quad(l.p(l.len, v - 0.045, 0), l.p(0, v - 0.045, 0), l.p(0, v - 0.045, -0.17), l.p(l.len, v - 0.045, -0.17)); } } g.use(STONE); slab(g, l, 0, y0, 0.35, y1, -0.4, 0.06, 'tb'); slab(g, l, l.len - 0.12, y0, l.len, y1, -0.4, 0.02, 'tb'); stone(g, hi, F(X.tall, Z.b, -281.1, Z.b), 0, S1, 11.94, 13.3); stone(g, hi, F(-281.1, Z.c, -276, Z.c), 0, S1, 5.1, UP);
  // third storey beside it: glass on three sides, terrace on the box, thin roof over all
  const q = west(-280.6, Z.c, Z.s + 0.25), o = F(-280.6, Z.s + 0.25, X.back, Z.s + 0.25); panes(g, hi, q, 0, q.len, UP, 13.3, 0, 4, L.frameDark, 23, { w: 0.05, cross: [0.55] }); panes(g, hi, o, 0, 9, UP, 13.3, 0, 5, L.frameDark, 29, { w: 0.05, cross: [0.55] }); stone(g, hi, o, 9, 0, o.len, 13.3); g.use(STONE); { const c = shift(ccw([-282.6, -2528.4, -282.6, -2513.95, X.back, -2513.95, X.back, -2528.4]), -OX, -OZ); g.extrude(c, 13.3, ROOF, { bottom: true, topMat: M.concrete }); }
}
/** The box that reaches out towards the street. */
function cantilever(g: Geo, hi: boolean): void {
  const f = west(X.box, Z.c, Z.s), y0 = 3.86, k = f.sub(0, f.len, 0, -1.7), h = rect(0.55, y0 + 0.6, f.len - 0.55, UP - 0.55); stone(g, hi, f, 0, y0, f.len, UP, 0, [h]); g.use(STONE); reveal(g, f, h, 0, -1.7); panes(g, hi, k, 0.55, f.len - 0.55, y0 + 0.6, UP - 0.55, 0, 6, L.frameDark, 37, { w: 0.05 });
  stone(g, hi, F(-276, Z.c, X.box, Z.c), 0, y0, 12.42, UP); const s = F(X.box, Z.s, X.back, Z.s); stone(g, hi, s, 0, y0, s.len, UP); g.use(STONE); const r = shift(ringRect(X.box, Z.c, X.back, Z.s), -OX, -OZ); g.cap(r, UP); g.use(M.concrete); g.cap(shift(ringRect(X.box, Z.c, -272, Z.s), -OX, -OZ), y0, false);
  if (!hi) return; g.use(M.lampWarm); for (const x of [-286.6, -284.8, -283]) { const a: V3 = [x - OX, y0 - 0.025, Z.c + 1.6 - OZ], z = Z.s - 1.6 - OZ; g.quad([a[0], a[1], a[2]], [a[0] + 0.12, a[1], a[2]], [a[0] + 0.12, a[1], z], [a[0], a[1], z]); } const e = 0.35; rail(g, [[-281 - OX, UP, Z.c + e - OZ], [X.box + e - OX, UP, Z.c + e - OZ], [X.box + e - OX, UP, Z.s - e - OZ], [-281 - OX, UP, Z.s - e - OZ]], 1.05, { glass: GL.rail, metal: L.alu, bars: 0, every: 2.4 });
}
function back(g: Geo, hi: boolean): void {
  g.use(STONE); g.extrude(shift([-263, -2551.48, -262.95, -2520.72, -244.3, -2520.75, -244.35, -2551.5], -OX, -OZ), 0, 16.96, { topMat: M.concrete }); g.extrude(shift(ringRect(X.back, -2520.75, -244.25, -2514.05), -OX, -OZ), 0, ROOF, { topMat: M.concrete }); g.use(M.concrete); g.cap(shift(ringRect(X.set, -2543.84, -262.9, Z.b), -OX, -OZ), 13.5); if (!hi) return;
  for (const f of [F(X.back, -2514.05, -244.25, -2514.05), F(-244.32, -2520.8, -244.35, -2551.5), F(-244.35, -2551.5, -263, -2551.48)]) { const n = Math.floor(f.len / 4.5); for (let i = 0; i < n; i++) for (const v of [2, 6.4, 10.6]) panes(g, hi, f, (i + 0.5) * (f.len / n) - 1.1, (i + 0.5) * (f.len / n) + 1.1, v, v + 1.7, 0.03, 2, L.frameDark, i * 3 + v); }
}
/** Paved terrace almost a metre above the street, broad steps up to it in the south, beds with grasses in the north. */
const EDGE = -294.2, STEPS = 6, TREAD = 0.95, NORTH = -2518.4, SOUTH = -2514.55, step = (i: number): [number, number] => [EDGE - i * TREAD, NORTH - i * 0.95];
function terrace(g: Geo, hi: boolean): void {
  const P = (x: number, z: number, y: number): V3 => [x - OX, y, z - OZ], flat = (x0: number, z0: number, x1: number, z1: number, y: number): void => { g.cap(shift(ringRect(x0, z0, x1, z1), -OX, -OZ), y); }, up = (x0: number, z0: number, x1: number, z1: number, a: number, b: number): void => { g.extrude(shift(ringRect(x0, z0, x1, z1), -OX, -OZ), a, b); };
  g.use(M.concreteWhite); flat(-291.4, Z.a - 0.6, X.slab + 2, NORTH, T); flat(EDGE, NORTH, X.slab + 10, SOUTH, T); plain(g, F(-262, SOUTH, -262, SOUTH - 1), 0, T); g.use(M.concrete); { const s = F(EDGE - STEPS * TREAD, SOUTH, -271.4, SOUTH); sheet(g, s, [[0, 0], [s.len, 0], [s.len, T], [STEPS * TREAD, T], [STEPS * TREAD, T - 0.16], [0, 0.01]]); } plain(g, F(X.slab, Z.a - 0.6, -291.4, Z.a - 0.6), 0, T); plain(g, F(X.slab, Z.a, X.slab, Z.a - 0.6), 0, T);
  // steps: every lower one reaches further north
  for (let i = 0; i < STEPS; i++) { const [x, z] = step(i), [bx, bz] = step(i + 1), y = T - (i * T) / STEPS, lo = y - T / STEPS, f = F(x, z, x, SOUTH); g.use(M.concrete); plain(g, f, lo, y); if (i) plain(g, F(x + TREAD, z, x, z), lo, y); if (i < STEPS - 1) { g.use(M.concreteWhite); flat(bx, bz, x, SOUTH, lo); flat(x, bz, x + TREAD * (i + 1), z, lo); } }
  if (hi) for (const e of [-0.09, 0.09]) rail(g, [P(EDGE + 0.4, SOUTH - 1.7 + e, T), P(EDGE - STEPS * TREAD + 0.3, SOUTH - 1.7 + e, 0.05)], 0.95, { metal: L.alu, bars: 0, every: 2.6, r: 0.025 });
  // walls of the beds; the higher one carries the name
  g.use(M.concrete); const wall = [-295.4, -2527.2, -294.9, NORTH - 0.02] as const; up(...wall, 0, 1.42); up(-295.55, -2527.35, -294.75, NORTH - 0.02, 1.42, 1.56); up(-300.4, -2536.2, -300, -2524.1, 0, 0.55); up(-300, -2524.5, -295.4, -2524.1, 0, 0.55); up(-300, -2536.2, -282, -2535.8, 0, 0.55); up(-291.8, -2535.8, -291.4, NORTH, 0, T + 0.12); up(-294.9, NORTH - 0.4, -291.8, NORTH, 0, T + 0.12);
  g.use(M.soil); facet(g, null, P(-300, -2535.8, 0.45), P(-300, -2524.5, 0.45), P(-295.4, -2524.5, 0.7), P(-291.8, -2527.2, 1), P(-291.8, -2535.8, 1)); flat(-294.9, -2527.2, -291.8, NORTH - 0.4, 1.02); flat(-291.4, -2535.8, X.slab, Z.a - 0.6, 0.5); if (!hi) { g.use(M.grass); g.box(-297 - OX, 0.95, -2530 - OZ, 4.5, 0.5, 9, 'y'); g.box(-293.3 - OX, 1.5, -2522.8 - OZ, 2.6, 0.9, 7.6, 'y'); return; }
  g.use(JOINT); text(g, F(-295.4, -2527.2, -295.4, NORTH), 'Gardiner Museum', 3.75, 0.82, 0.32, { d: 0.012, weight: 0.12 });
  for (let i = 0; i < 26; i++) { const x = -294.5 + 0.7 * (i % 4) + 0.25 * Math.sin(i * 7.1), z = -2526.7 + (i * 7.6) / 26; clump(g, i % 5 ? GREEN.sage : GREEN.fern, 'grass', x - OX, 1, z - OZ, 1.15 + 0.3 * Math.sin(i * 3.7), 3, i * 1.3, 0.2); }
  for (let i = 0; i < 54; i++) { const a = (i % 6) / 6 + 0.07 * Math.sin(i * 5.3), b = Math.floor(i / 6) / 9 + 0.05 + 0.04 * Math.sin(i * 2.9), x = -299.6 + a * 8.1, z = -2535.5 + b * 10.7; if (x > -295.6 && z > -2527.4) continue; const y = x < -295.4 ? 0.45 + ((x + 300) / 4.6) * 0.25 : 0.7 + ((x + 295.4) / 3.6) * 0.3; clump(g, i % 4 ? GREEN.box : GREEN.sage, i % 3 ? 'boxwood' : 'grass', x - OX, y - 0.05, z - OZ, 0.95 + 0.25 * Math.sin(i * 1.9), 3, i * 0.9, 0.24); }
  // white posts that shine at the top, a tall vase on a block
  for (const [x, z, y] of POSTS) { g.use(L.steelWhite); g.cylinder(P(x, z, y), P(x, z, y + 0.85), 0.055, 0.055, 8, false); g.use(M.lampWhite); g.cylinder(P(x, z, y + 0.85), P(x, z, y + 1.02), 0.055, 0.055, 8, 'top'); }
  g.use(BLACK); g.box(VASE[0] - OX, T + 0.2, VASE[1] - OZ, 1.2, 0.4, 1.2, 'y'); g.use(L.panelWhite); g.lathe(VASE[0] - OX, VASE[1] - OZ, [[0.3, T + 0.4], [0.5, T + 0.85], [0.6, T + 1.4], [0.5, T + 1.95], [0.24, T + 2.3], [0.2, T + 2.5], [0.33, T + 2.68], [0.27, T + 2.66], [0.14, T + 2.45]], 20);
}
const VASE: V2 = [-289.2, -2524.6], POSTS: readonly [number, number, number][] = [[-290.8, -2533, T], [-290.8, -2527.6, T], [-290.8, -2522.4, T], [EDGE + 0.5, NORTH + 0.4, T], [-300.9, -2521.8, 0], [-300.9, -2515, 0]];
function model(hi: boolean): Geo { const g = new Geo(); ground(g, hi); boxes(g, hi); cantilever(g, hi); back(g, hi); terrace(g, hi); return clean(g); }

export const gardinerMuseum: LandmarkDef = {
  id: 'gardiner-museum', name: 'Gardiner Museum', blurb: 'George and Helen Gardiner gave their porcelain and ancient American pottery a house of its own in 1984. The boxes of limestone and glass in front were added in 2006.', x: OX, z: OZ, yaw: 0,
  clear: [[-288.9, -2544.3, -288.9, -2514.3, -268, -2514.3, -268, -2513.92, -244, -2513.92, -243.8, -2552, -263.4, -2552, -263.4, -2544.3]], bare: [ringRect(-300.6, -2536.4, -281, -2514.4)], view: lookFrom(-318, -2509, -284, -2523),
  build(): LandmarkBuild {
    return { geo: model(true), far: model(false), solid: [ccw([-281, Z.a, -281, -2529, -279.7, -2529, -279.7, Z.c + 0.3, -282.3, Z.c + 0.3, -282.3, Z.s, -262, Z.s, -262, -2514.05, -244.25, -2514.05, -244.35, -2551.5, -263, -2551.5, -263, -2543.84, X.set, -2543.84, X.set, Z.n, X.tall, Z.n, X.tall, Z.a]), ringRect(-288, Z.c + 0.3, -286.75, Z.c + 1.35), ringRect(-288, Z.s - 1.1, -286.75, Z.s - 0.05), ringRect(-300.4, -2536.2, -291.4, -2524.1), ringRect(-295.5, -2524.1, -291.4, NORTH), ringRect(-291.4, -2536.2, -269.2, Z.a - 0.6)],
      loose: [[VASE[0], VASE[1], 0.85], ...POSTS.map(([x, z]): [number, number, number] => [x, z, 0.1])], lights: [{ pos: [-285 - OX, 3.6, -2518 - OZ], color: [1, 0.86, 0.66], intensity: 16, range: 11 }, { pos: [-282.6 - OX, 3.2, -2531 - OZ], color: [1, 0.86, 0.66], intensity: 6, range: 7 }] };
  },
};
