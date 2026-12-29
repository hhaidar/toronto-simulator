/**
 * Scotiabank Theatre, 259 Richmond Street West: opened as the Paramount in 1999, in the block called RioCan Hall. The doors are in the middle of the block, under a bowed canopy with the red name.
 * From there two escalators climb inside a slanted tube of glass along the street to the corner of John Street, under a red band that swings up and down; over the corner building stands a lantern of glass,
 * and on it a cube of red sheets, tilted like the tube. Measured from photographs (2008, 2017, 2025): plan from the map, heights from the pictures, cube and corner from three of them fitted together.
 * What is behind the glass is one traced room (`cinema` in tools/textures/interiors/rooms/stages.ts) with the same lines; the shops below and beside it stay a building of the city (grounds.ts).
 */
import { Geo, type V2, type V3 } from '../../core/geo.ts';
import { defineMaterial, Emit, M } from '../../core/materials.ts';
import { FacadeStyle } from '../../shared/city-types.ts';
import { rec } from './facade.ts';
import { SCOTIA } from './grounds.ts';
import { hall } from './halls.ts';
import { beam, boss, clean, Face, lerp, lookFrom, rect, reveal, sheet, shift, slab, sweep, TAU, text, v3 } from './kit.ts';
import { Drum, letters, lettersWidth, Plane, type CutName, type LetterOpts, type Sheet } from './letters.ts';
import { GL } from './mats.ts';
import { DARK, GLOW, leaves, OPAL, ROOF, STEEL } from './playhouse.ts';
import type { LandmarkDef, PropLight } from './types.ts';

const OX = -722, OZ = -436, F = (ax: number, az: number, bx: number, bz: number): Face => Face.from(ax - OX, az - OZ, bx - OX, bz - OZ), R = (...r: number[]): number[] => shift(r, -OX, -OZ), P = (x: number, y: number, z: number): V3 => [x - OX, y, z - OZ];
const mat = (n: string, color: V3, rough: number, o: object = {}): number => defineMaterial(`lm.theatre.${n}`, { color, rough, ...o }), lit = (n: string, color: V3, glow: V3, emit: number): number => mat(n, color, 0.32, { emissive: glow, emit, channel: Emit.Night, noSnow: true });
const BRICK = mat('brick', [0.42, 0.28, 0.25], 0.9, { tex: 'brick_red' }); // darker and browner than most here
const WHITE = mat('white', [0.74, 0.75, 0.76], 0.42, { metal: 0.15 }), SILVER = mat('silver', [0.6, 0.61, 0.63], 0.38, { metal: 0.55 }), ZINC = mat('zinc', [0.36, 0.37, 0.39], 0.45, { metal: 0.4 }), SEAM = mat('seam', [0.3, 0.31, 0.33], 0.6), PALE = mat('pale', [0.46, 0.54, 0.52], 0.16), GREEN = mat('green', [0.25, 0.42, 0.34], 0.12), FROST = mat('frost', [0.72, 0.75, 0.75], 0.5), PLINTH = mat('plinth', [0.09, 0.09, 0.1], 0.35);
const RED = mat('red', [0.5, 0.025, 0.045], 0.34), SHEET = lit('sheet', [0.55, 0.035, 0.045], [1, 0.05, 0.05], 0.3), NAME = lit('name', [0.72, 0.03, 0.045], [1, 0.05, 0.045], 3.2), STAR = lit('star', [0.92, 0.66, 0.1], [1, 0.66, 0.12], 2.6), LED = mat('led', [0.02, 0.021, 0.025], 0.75), POSTER = lit('poster', [0.03, 0.07, 0.24], [0.1, 0.22, 0.8], 0.45), BLUE = lit('blue', [0.05, 0.12, 0.42], [0.1, 0.25, 1], 0.8), BOARD = mat('board', [0.56, 0.57, 0.59], 0.5, { metal: 0.2 }), ORANGE = lit('orange', [0.92, 0.6, 0.14], [1, 0.58, 0.12], 2.4);

/** Lines of the street front, north to south: canopy, piers and cube stand out; glass of the tube; wall over the shops; upper glass of the entrance; band under the tube; doors. */
const ZT = -441.7, ZP = -441.95, ZW = -440.6, ZG = -440.7, ZB = -440.45, ZD = -440.3, ZR = -438.4;
/** East end of the tube at the corner building, its foot at the entrance, the other end of the entrance; roof of the wall; cornice of the corner. */
const XC = SCOTIA.x0, XF = -729, XE = -748.5, TOP = 25.6, COR = SCOTIA.y1, K = Math.tan(Math.PI / 6);
/** Fronts on Richmond Street are measured from here, to the right as one looks at them. */
const X0 = -696, rich = (z: number): Face => F(X0, z, SCOTIA.xw, z), U = (x: number): number => X0 - x;
/** Lower edge of the tube's glass, upper edge of the white band over it. */
const edge = (x: number): number => 2 + (x - XF) * K, crown = (x: number): number => Math.min(TOP, 14 + (x - XF) * K);

/** The cube: its edge, the corner nearest to the crossing, and the three edges from there: down to the west, up to the west, south along John Street. */
const S = 10.5, N: V3 = [-693.4, 21.6, -442.9], c30 = Math.cos(Math.PI / 6), E1: V3 = [-c30, -0.5, 0], E2: V3 = [-0.5, c30, 0], E3: V3 = [0, 0, 1];
/** Where the cube touches down, height of its underside. */ const XB = N[0] - c30 * S, YB = N[1] - S / 2, under = (x: number): number => YB + (x - XB) * K;

/** The red band: over the tube from the corner down to the entrance, then in an arc over the doors as far as the pylon; the second arc beyond it. */
const WAVE: V2[] = ([[24.4, 23.5], [21.7, 22.8], [19.9, 22.3], [18.3, 21.6], [16.9, 20.8], [16, 19.8], [15.5, 18.6], [15, 17.3], [14, 16.1], [12.3, 15.35], [10.8, 15.15], [9.6, 15.35], [8.5, 15.25], [7.3, 14.7], [6.3, 13.7], [5.67, 12.6], [4.9, 11.64], [3.78, 11.16], [2.77, 11.26], [2, 10.7], [1.46, 9.75], [0.76, 9.27], [0, 9.42]] as V2[]).map(([t, y]) => [U(XF + t), y]);
const ARC1: V2[] = ([[-730.4, 10], [-732.3, 10.8], [-734.3, 11.34], [-736.3, 11.64], [-738.2, 11.8]] as V2[]).map(([x, y]) => [U(x), y]), ARC2: V2[] = ([[-740, 11.72], [-742.1, 11.47], [-744.4, 10.7], [-746.4, 9.8], [-748.6, 8.75]] as V2[]).map(([x, y]) => [U(x), y]);
/** A line through all these points without corners; those given stay in it. */
function flow(p: V2[], n: number): V2[] {
  const out: V2[] = []; for (let i = 0; i + 1 < p.length; i++) { const a = p[Math.max(0, i - 1)]!, b = p[i]!, c = p[i + 1]!, d = p[Math.min(p.length - 1, i + 2)]!; for (let j = 0; j < n; j++) { const t = j / n, q = (k: 0 | 1): number => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t); out.push([q(0), q(1)]); } } out.push(p[p.length - 1]!); return out;
}
/** A flat bar bent along a line on a wall: `w` high, from depth d0 to d1. */
function ribbon(g: Geo, f: Face, p: V2[], w: number, d0: number, d1: number): void {
  const n = p.map((_, i): V2 => { const a = p[Math.max(0, i - 1)]!, b = p[Math.min(p.length - 1, i + 1)]!, x = b[0] - a[0], y = b[1] - a[1], l = Math.hypot(x, y); return [(-y / l) * (w / 2), (x / l) * (w / 2)]; }), at = (i: number, s: number, d: number): V3 => f.p(p[i]![0] + n[i]![0] * s, p[i]![1] + n[i]![1] * s, d);
  for (let i = 0; i + 1 < p.length; i++) { g.quad(at(i, -1, d1), at(i + 1, -1, d1), at(i + 1, 1, d1), at(i, 1, d1)); g.quad(at(i, 1, d1), at(i + 1, 1, d1), at(i + 1, 1, d0), at(i, 1, d0)); g.quad(at(i, -1, d0), at(i + 1, -1, d0), at(i + 1, -1, d1), at(i, -1, d1)); }
  const e = p.length - 1; g.quad(at(0, -1, d0), at(0, -1, d1), at(0, 1, d1), at(0, 1, d0)); g.quad(at(e, -1, d1), at(e, -1, d0), at(e, 1, d0), at(e, 1, d1));
}
const star = (u: number, v: number, r: number, turn = 0.12): V2[] => Array.from({ length: 10 }, (_, i): V2 => { const a = Math.PI / 2 + turn + (i * TAU) / 10, q = i % 2 ? r * 0.42 : r; return [u + Math.cos(a) * q, v + Math.sin(a) * q]; });
/** A name set to a given width. */
const fit = (g: Geo, f: Sheet, cut: CutName, t: string, u: number, v: number, h: number, w: number, o: LetterOpts): Geo => letters(g, f, cut, t, u, v, h, { tol: 0.02, ...o, sx: w / lettersWidth(cut, t, h, o.track ?? 0) });
/** Joints between sheets of metal: level ones every dv, upright ones every du, in front of a wall that begins at height lo(u). */
function joints(g: Geo, f: Face, u0: number, u1: number, lo: (u: number) => number, hi: number, du: number, dv: number, skip?: [number, number, number, number]): void {
  g.use(SEAM); const w = 0.013, d = 0.012, line = (a: number, b: number, c: number, e: number): void => { if (c - a > 0.05 || e - b > 0.05) g.quad(f.p(a, b, d), f.p(c, b, d), f.p(c, e, d), f.p(a, e, d)); }, from = (v: number): number => { let a = u0; while (a < u1 && lo(a) > v - 0.02) a += 0.1; return a; };
  for (let v = hi - dv; v > Math.min(lo(u0), lo(u1)) + 0.2; v -= dv) { const a = from(v); if (skip && v > skip[1] && v < skip[3]) { line(a, v - w, Math.max(a, skip[0]), v + w); line(skip[2], v - w, u1, v + w); } else line(a, v - w, u1, v + w); }
  for (let u = u0 + du; u < u1 - 0.3; u += du) { if (skip && u > skip[0] && u < skip[2]) { line(u - w, Math.max(lo(u), skip[3]), u + w, hi); continue; } line(u - w, lo(u - w) + 0.02, u + w, hi); }
}
/** What stands behind a pane: the traced room, or from far away a warm shine. */
const behind = (g: Geo, hi: boolean): void => { g.use(hi ? hall('scotiaLobby') : GL.warm); };
const FLOOR = 0.17;

/** The tube: glass from the lower edge up to the red band, white metal over it, what carries it, and the wall below it. */
function tube(g: Geo, hi: boolean): void {
  const f = rich(ZT), a = U(XC), b = U(XF), wave = flow(WAVE, hi ? 3 : 1), at = U(XF + (TOP - 14) / K), eA = edge(XC), eB = edge(XF);
  behind(g, hi); sheet(g, f, [[a, eA], [b, eB], ...[...wave].reverse()], [], 0, [0, -FLOOR]);
  g.use(WHITE); sheet(g, f, [...wave, [b, 14], [at, TOP], [a, TOP]]); g.quad(f.p(at, TOP, 0), f.p(b, 14, 0), f.p(b, 14, ZT - ZW), f.p(at, TOP, ZT - ZW)); g.quad(f.p(b, 11.3, 0), f.p(b, 11.3, ZT - ZW), f.p(b, 14, ZT - ZW), f.p(b, 14, 0));
  g.use(RED); ribbon(g, f, flow([...WAVE, ...ARC1], hi ? 3 : 1), 0.56, -0.02, 0.36); ribbon(g, f, flow(ARC2, hi ? 4 : 1), 0.56, -0.9, 0.36);
  // below the glass: a sill, the soffit, and set back a band of sheets that comes down to the pavement beside the entrance
  const s = rich(ZB), o = U(SCOTIA.xs), q = (u: number, d: number, v: number): V3 => f.p(u, edge(X0 - u) - v, d); g.use(SILVER); g.quad(q(a, 0, 0.45), q(b, 0, 0.45), q(b, 0, 0), q(a, 0, 0)); g.quad(q(a, ZT - ZB, 0.45), q(b, ZT - ZB, 0.45), q(b, 0, 0.45), q(a, 0, 0.45));
  g.use(WHITE); sheet(g, s, [[a, eA - 0.45], [a, eA - 2.3], [o, edge(SCOTIA.xs) - 2.3], [o, 0.1], [b, 0.1], [b, eB - 0.45]]); g.quad(q(a, -1.4, 2.3), q(o, -1.4, 2.3), q(o, ZT - ZB, 2.3), q(a, ZT - ZB, 2.3)); g.quad(s.p(o, 0.1, -0.15), s.p(o, 0.1, 0), s.p(o, edge(SCOTIA.xs) - 2.3, 0), s.p(o, edge(SCOTIA.xs) - 2.3, -0.15));
  g.quad(f.p(a, COR, 0), f.p(a, COR, ZT - ZB), f.p(a, eA - 0.45, ZT - ZB), f.p(a, eA - 0.45, 0)); g.use(STEEL); for (const x of COLUMNS) { g.cylinder(P(x, 0.1, ZC), P(x, edge(x) - 0.4, ZC), 0.42, 0.42, hi ? 24 : 8); if (hi) g.cylinder(P(x, 0.1, ZC), P(x, 0.32, ZC), 0.47, 0.47, 24); }
  g.use(PLINTH); slab(g, s, o, 0.1, b, 0.55, 0, 0.03, 'r'); if (!hi) return;
  // bars of the glass: a heavy one along the lower edge, two more beside it, and short ones square to them
  const top = (u: number): number => { let i = 0; while (i + 2 < wave.length && wave[i + 1]![0] < u) i++; const p = wave[i]!, r = wave[i + 1]!; return lerp(p[1], r[1], (u - p[0]) / (r[0] - p[0])); }, bar = (u0: number, v0: number, u1: number, v1: number, w: number, d: number): void => { beam(g, f.p(u0, v0, d / 2), f.p(u1, v1, d / 2), d, w, v3.norm(v3.sub(f.p(u0 + (v0 - v1), v0 + (u1 - u0), 0), f.p(u0, v0, 0)))); };
  g.use(SILVER); bar(a, eA, b, eB, 0.24, 0.16); for (const h of [3.25, 6.5]) { let from = -1; for (let u = a; u <= b + 0.01; u += 0.2) { const v = edge(X0 - u) + h, inside = v < top(u) - 0.25; if (inside && from < 0) from = u; if ((!inside || u + 0.2 > b) && from >= 0) { if (u - from > 0.5) bar(from, edge(X0 - from) + h, u, v, 0.13, 0.12); from = -1; } } }
  for (let u = a + 0.9 - 5; u < b; u += 2.3) { let s0 = 0; while (u + s0 * 0.5 < a) s0 += 0.1; let s1 = s0; const v0 = edge(X0 - u); while (s1 < 9 && u + s1 * 0.5 < b && v0 + s1 * c30 < top(u + s1 * 0.5) - 0.2) s1 += 0.1; if (s1 - s0 > 0.4) bar(u + s0 * 0.5, v0 + s0 * c30, u + s1 * 0.5, v0 + s1 * c30, 0.075, 0.09); }
  g.use(ZINC); beam(g, f.p(at, TOP + 0.05, 0), f.p(b, 14.05, 0), 0.34, 0.12); joints(g, s, a, o, (u) => edge(X0 - u) - 2.3, eB, 2.7, 99);
  // two doors for the staff, a board with a notice
  g.use(SEAM); for (const [x0, x1] of [[-721.8, -723.05], [-723.2, -724.15]] as const) { const p = U(x0), r = U(x1); for (const e of [[p, 0.55, p + 0.03, 2.5], [r - 0.03, 0.55, r, 2.5], [p, 2.47, r, 2.5]] as const) slab(g, s, e[0], e[1], e[2], e[3], 0, 0.014, ''); slab(g, s, r - 0.16, 1.05, r - 0.08, 1.25, 0, 0.05, ''); }
  g.use(FROST); slab(g, s, U(-726), 1, U(-727.95), 2.2, 0, 0.03); g.use(BLUE); sheet(g, s, rect(U(-726), 1.9, U(-727.95), 2.2), [], 0.045); text(g, s, 'NOTICE', U(-726.97), 1.98, 0.15, { center: true, face: OPAL, d: 0.055, weight: 0.16 });
  // the signs on the white band, along the slope
  const way = (x: number, y: number, z = ZT): Plane => new Plane(P(x, y, z), [-c30, -0.5, 0], [-0.5, c30, 0]), sign = way(-722.3, 15.05); fit(g, sign, 'black', 'IMAX', 0, 0, 1.42, 6.9, { face: OPAL, side: DARK, depth: 0.34, d: 0.02 });
  const plate = way(-723.85, 12.85), e = 0.12; g.use(DARK); for (const [u0, v0, d0, u1, v1, d1, u2, v2, d2, u3, v3_, d3] of [[0, 0, e, 4.5, 0, e, 4.5, 0.62, e, 0, 0.62, e], [0, 0.62, e, 4.5, 0.62, e, 4.5, 0.62, 0, 0, 0.62, 0], [0, 0, 0, 4.5, 0, 0, 4.5, 0, e, 0, 0, e], [0, 0, 0, 0, 0, e, 0, 0.62, e, 0, 0.62, 0], [4.5, 0, e, 4.5, 0, 0, 4.5, 0.62, 0, 4.5, 0.62, e]] as const) g.quad(plate.p(u0, v0, d0), plate.p(u1, v1, d1), plate.p(u2, v2, d2), plate.p(u3, v3_, d3)); fit(g, plate, 'sans', 'THEATRE', 0.24, 0.13, 0.36, 4.0, { face: OPAL, side: OPAL, depth: 0.03, d: e + 0.005 });
  g.use(STAR); for (const [x, y, r] of [[-718.05, 18.75, 0.66], [-719.6, 18.05, 0.5], [-721.0, 17.3, 0.34]] as const) boss(g, f, star(U(x), y, r), 0.04, 0.2);
}
/** Columns under the tube. */ const COLUMNS = [-709.8, -719.9], ZC = -441.12;

/** Entrance: two piers of pale glass, a bowed canopy with the name, the pylon, glass over the doors, and the wall with its balcony, its two stepped consoles and the billboard. */
const XM = (-730.26 - 747.24) / 2, HALF = 8.49, BOW = 1.5, RAD = (HALF * HALF + BOW * BOW) / (2 * BOW), DRUM = new Drum(XM - OX, -443.4 + RAD - OZ, 0, RAD, -Math.PI / 2), SPAN = Math.asin(HALF / RAD) * RAD;
function entrance(g: Geo, hi: boolean): void {
  const p = rich(ZP), i0 = U(-730.26), i1 = U(-747.24), b = U(XF), e = U(XE);
  for (const [a, c] of [[b, i0], [i1, e]] as const) { g.use(M.granite); slab(g, p, a, 0.1, c, 1.9, -1.65, 0.04, 'b'); g.use(PALE); slab(g, p, a, 1.9, c, 11.9, -1.65, 0, 'b'); if (!hi) continue; g.use(SILVER); for (const u of [a, c - 0.07]) slab(g, p, u, 1.9, u + 0.07, 11.9, 0, 0.035, 'tb'); for (let k = 0; k <= 8; k++) slab(g, p, a, 1.9 + k * 1.241, c, 1.97 + k * 1.241, 0, 0.03, 'lr'); }
  g.use(WHITE); slab(g, rich(-440.9), e, 0.1, U(SCOTIA.xw), 14.3, -0.4, 0, 'b'); const l = rich(-441.6); slab(g, l, i0, 11.4, i1, 13.1, -1.2, 0, 'lrt'); for (const [a, c] of [[b, i0], [i1, e]] as const) slab(g, l, a, 11.9, c, 13.1, -1.2, 0, 't'); slab(g, l, b, 13.28, e, 13.7, -1.2, -0.05, ''); g.use(SILVER); slab(g, l, b, 13.1, e, 13.28, -1.2, 0.35); slab(g, l, b, 13.7, e, 13.84, -1.2, 0.12);
  // glass over the canopy, doors under it, with a column between the two groups
  const w = rich(ZG), d = rich(ZD), c0 = U(-738.3), c1 = U(-739.5); behind(g, hi); for (const [f, u0, v0, u1, v1] of [[w, i0, 5, i1, 11.4], [d, i0, 0.15, c0, 3.3], [d, c1, 0.15, i1, 3.3]] as const) sheet(g, f, rect(u0, v0, u1, v1), [], 0, [0, -FLOOR]);
  const arc = (off: number, n: number): V2[] => Array.from({ length: n + 1 }, (_, i): V2 => { const q = DRUM.p(lerp(-SPAN, SPAN, i / n), 0, off); return [q[0], q[2]]; }), n = hi ? 28 : 8, rim = arc(0, n); g.use(WHITE); sweep(g, rim.flat(), false, [[-0.5, 3.86], [-0.14, 3.86], [0, 4.02], [0.02, 4.72], [-0.16, 5], [-0.6, 5.03]]);
  const cap = (y: number, z: number, off: number, up: boolean): void => { const r = arc(off, n); g.cap([...r.flat(), ...R(-747.24, z, -730.26, z)], y, up); }; g.use(FROST); cap(3.86, ZD, -0.5, false); g.use(WHITE); cap(5.03, ZG, -0.6, true); sheet(g, d, rect(i0, 3.3, i1, 3.86), [], 0.02); g.use(DARK); slab(g, d, c0, 0.1, c1, 3.3, 0, 0.18, 'tb');
  // the name: red letters on a rail over the canopy, in front of the pylon
  const at = (x: number): number => Math.asin((XM - x) / RAD) * RAD; g.use(NAME); if (hi) { fit(g, DRUM, 'black', 'Scotiabank', at(-732.7), 6.05, 1.02, at(-741.7) - at(-732.7), { face: NAME, side: RED, depth: 0.16, d: -0.3 }); fit(g, DRUM, 'script', 'Theatre', at(-742.0), 6.12, 1.3, at(-746.5) - at(-742.0), { face: NAME, side: RED, depth: 0.16, d: -0.3 }); fit(g, DRUM, 'light', 'CINEPLEX ENTERTAINMENT', at(-732.9), 5.42, 0.28, at(-746.3) - at(-732.9), { face: OPAL, side: OPAL, depth: 0.04, d: -0.2, track: 0.55 }); } else { const f = rich(-443.05); sheet(g, f, rect(U(-732.7), 6.1, U(-741.7), 7), [], 0); }
  // pylon: a blade on the canopy, ribbed in front, its left side splayed towards the crossing
  const y0 = 5.03, y1 = 19.6, zb = ZW + 0.02, zf = -442.9, q = (x: number, y: number, z: number): V3 => P(x, y, z), foot = -737.5, head = -738.72, xa = -738.85, xb = -739.75, xr = -740.15; g.use(WHITE); g.quad(q(foot, y0, zb), q(xa, y0, zf), q(xa, y1, zf), q(head, y1, zb)); g.quad(q(xb, y0, zf), q(xr, y0, zb), q(xr, y1, zb), q(xb, y1, zf)); g.quad(q(xr, y0, zb), q(foot, y0, zb), q(head, y1, zb), q(xr, y1, zb)); g.quad(q(xa, y0, zf), q(xb, y0, zf), q(xb, y1, zf), q(xa, y1, zf)); g.quad(q(xa, y1, zf), q(xb, y1, zf), q(xr, y1, zb), q(head, y1, zb));
  // wall over the entrance and over the slope
  const f = rich(ZW), xt = U(XF + (TOP - 14) / K), end = U(SCOTIA.xw), h0 = U(-734.5), h1 = U(-743.6), hole = rect(h0, 13.95, h1, 19.8); g.use(WHITE); sheet(g, f, [[xt, TOP], [b, 14], [b, 13.7], [end, 13.7], [end, TOP]], [hole]); reveal(g, f, hole, 0, -2.1); g.use(GL.dim); sheet(g, f, hole, [], -2.1); g.use(ZINC); slab(g, f, xt, TOP, end, TOP + 0.16, -0.4, 0.1); g.use(ROOF); g.cap(R(XC, ZT, XC, ZR, SCOTIA.xw, ZR, SCOTIA.xw, ZW, XF + (TOP - 14) / K, ZW, XF + (TOP - 14) / K, ZT), TOP - 0.02);
  // billboard: a box on the edge of the roof
  const o = rich(-442.2), b0 = U(-734.5), b1 = U(-744.5); g.use(WHITE); slab(g, o, b0, 19.83, b1, 31.4, -4.8, 0); const back = F(-744.5, -437.4, -734.5, -437.4); sheet(g, back, rect(0, TOP - 0.1, 10, 31.4)); g.use(POSTER); slab(g, o, U(-735.9), 21.3, U(-742.8), 29.5, 0, 0.07);
  // stepped consoles: fourteen boxes, each narrower and flatter than the one above
  for (const [x0, x1, x2, x3, top, foot_] of [[-727.2, -731.9, -729.2, -730.5, 27.6, 14.1], [-746.3, -750.7, -747.4, -748.9, 26.7, 13.95]] as const) { const m = hi ? 14 : 4, h = (top - foot_) / m; for (let k = 0; k < m; k++) { const t = (k + 0.5) / m, u0 = U(lerp(x2, x0, t)), u1 = U(lerp(x3, x1, t)), v = foot_ + k * h, out = lerp(0.45, 1.7, t); g.use(ZINC); slab(g, f, u0 + 0.09, v, u1 - 0.09, v + h * (hi ? 0.78 : 1), -0.35, out - 0.1, hi ? 't' : ''); if (!hi) continue; g.use(SILVER); slab(g, f, u0, v + h * 0.78, u1, v + h, -0.35, out); } }
  if (!hi) return;
  joints(g, f, xt, U(-732.2), (u) => (u < b ? 14 + (X0 - u - XF) * K : 13.84), TOP, 2.9, 1.06); joints(g, f, U(-732.2), end, () => 13.84, TOP, 2.9, 1.06, [h0, 13.9, h1, TOP]); joints(g, o, b0, b1, () => 19.8, 31.4, 2.5, 1.45, [U(-735.9), 21.3, U(-742.8), 29.5]);
  // bars of the glass over the canopy
  g.use(SILVER); for (let k = 0; k <= 4; k++) slab(g, w, i0, 5 + k * 1.5, i1, 5.13 + k * 1.5, 0, 0.12, 'lr'); for (const u of [i0, U(-734.2), U(-737.7), U(-740.6), U(-743.9), i1 - 0.09]) slab(g, w, u, 5, u + 0.09, 11.4, 0, 0.09, 'tb');
  // doors: two pairs to the left, four pairs to the right, panes above and beside them
  leaves(g, d, U(-734.05), 4, { w: 0.875, h: 2.12 }); leaves(g, d, U(-739.95), 8, { w: 0.82, h: 2.12 }); g.use(STEEL); for (const [a, c] of [[i0, c0], [c1, i1]] as const) { slab(g, d, a, 2.86, c, 2.94, 0, 0.07, 'lr'); slab(g, d, a, 3.22, c, 3.3, 0, 0.07, 'lr'); slab(g, d, a, 0.12, c, 0.2, 0, 0.05, 'lr'); } for (const x of [-730.3, -732.15, -734.0, -735.8, -737.6, -738.2, -739.56, -739.9, -741.55, -743.2, -744.85, -746.52, -747.18]) slab(g, d, U(x) - 0.035, 0.15, U(x) + 0.035, 3.3, 0, 0.075, 'tb');
  g.use(DARK); slab(g, d, U(-741.2), 2.3, U(-745.0), 2.88, 0.08, 0.16); fit(g, d, 'black', 'X', U(-741.32), 2.43, 0.32, 0.31, { face: ORANGE, d: 0.166 }); fit(g, d, 'black', 'SCAPE', U(-741.65), 2.43, 0.32, 1.32, { face: OPAL, d: 0.166 }); fit(g, d, 'sans', 'GAMES & PRIZES', U(-743.12), 2.48, 0.21, 1.72, { face: ORANGE, d: 0.166 }); letters(g, d, 'sans', '259', U(-740.2), 2.47, 0.27, { face: OPAL, d: 0.02, tol: 0.02 });
  { const s = rich(ZD - 0.18), disc = (u: number, v: number, r: number): V2[] => Array.from({ length: 16 }, (_, i): V2 => [u + r * Math.cos((i * Math.PI) / 8), v + r * Math.sin((i * Math.PI) / 8)]); fit(g, s, 'black', 'X', c0 + 0.12, 2.82, 0.2, 0.18, { face: ORANGE, d: 0.012 }); fit(g, s, 'black', 'SCAPE', c0 + 0.32, 2.82, 0.2, 0.76, { face: OPAL, d: 0.012 }); ['GAMES', '&', 'PRIZES'].forEach((t, i) => fit(g, s, 'sans', t, c0 + (i === 1 ? 0.52 : 0.14), 0.86 - i * 0.26, 0.17, i === 1 ? 0.16 : 0.92, { face: ORANGE, d: 0.012 }));
    for (const [m, ring, o] of [[SHEET, rect(c0 + 0.1, 1.15, c1 - 0.1, 2.68), 0.012], [BLUE, disc(c0 + 0.44, 1.62, 0.3), 0.024], [ORANGE, disc(c0 + 0.8, 2.1, 0.2), 0.024], [STAR, star(c0 + 0.42, 2.32, 0.2), 0.036]] as const) { g.use(m); sheet(g, s, ring, [], o); } } // the column between the doors: a poster for the games
  // canopy: joints of its sheets, lamps below, legs of the name
  g.use(SEAM); for (let k = 1; k < 9; k++) { const u = lerp(-SPAN, SPAN, k / 9); g.quad(DRUM.p(u - 0.012, 4.04, 0.012), DRUM.p(u + 0.012, 4.04, 0.012), DRUM.p(u + 0.012, 4.7, 0.032), DRUM.p(u - 0.012, 4.7, 0.032)); } g.use(GLOW); for (let k = 0; k < 9; k++) { const x = lerp(-731.6, -745.9, k / 8); g.quad(P(x - 0.32, 3.852, -442.1), P(x + 0.32, 3.852, -442.1), P(x + 0.32, 3.852, -441.8), P(x - 0.32, 3.852, -441.8)); }
  g.use(NAME); for (let k = 0; k < 12; k++) { const a = lerp(at(-731.9), at(-746.8), k / 12), c = lerp(at(-731.9), at(-746.8), (k + 1) / 12); g.quad(DRUM.p(a, 5.9, -0.14), DRUM.p(c, 5.9, -0.14), DRUM.p(c, 5.98, -0.14), DRUM.p(a, 5.98, -0.14)); g.quad(DRUM.p(a, 5.98, -0.14), DRUM.p(c, 5.98, -0.14), DRUM.p(c, 5.98, -0.3), DRUM.p(a, 5.98, -0.3)); g.quad(DRUM.p(a, 5.9, -0.3), DRUM.p(c, 5.9, -0.3), DRUM.p(c, 5.9, -0.14), DRUM.p(a, 5.9, -0.14)); g.quad(DRUM.p(c, 5.9, -0.3), DRUM.p(a, 5.9, -0.3), DRUM.p(a, 5.98, -0.3), DRUM.p(c, 5.98, -0.3)); }
  g.use(STEEL); for (let k = 0; k < 8; k++) { const u = lerp(at(-732.2), at(-746.5), k / 7); beam(g, DRUM.p(u, 4.95, -0.24), DRUM.p(u, 5.9, -0.24), 0.05, 0.05, [1, 0, 0], false); }
  const sky = rich(-443.05); for (const [x, y, r] of [[-740.35, 8.55, 0.5], [-741.4, 8.95, 0.32], [-742.2, 8.85, 0.2]] as const) { g.use(STAR); boss(g, sky, star(U(x), y, r), 0, 0.09); sheet(g, sky.back(0), star(sky.len - U(x), y, r, -0.12), []); g.use(STEEL); beam(g, sky.p(U(x), 7, 0.03), sky.p(U(x), y - r * 0.3, -0.03), 0.035, 0.035, [1, 0, 0], false); }
  // pylon: ribs, joints, a knob on top, on both sides the name aslant
  const rib = rich(zf); g.use(SILVER); for (let k = 0; k < 4; k++) { const u = U(lerp(xa - 0.1, xb + 0.1, k / 3)); slab(g, rib, u - 0.05, y0, u + 0.05, y1 - 0.15, 0, 0.07, 'b'); } g.cylinder(P(-739.3, y1, -442.55), P(-739.3, y1 + 0.25, -442.55), 0.2, 0.2, 14); g.ellipsoid(P(-739.3, y1 + 0.32, -442.55), [0.2, 0.2, 0.2], 14, 8);
  g.use(SEAM); for (let y = 6.4; y < y1; y += 1.32) { const x = lerp(foot, head, (y - y0) / (y1 - y0)), k = (z: number, r: number): number => x + (r - x) * ((z - zb) / (zf - zb)) + 0.012, za = zb - 0.02, zz = zf + 0.02; g.quad(P(k(za, xa), y - 0.013, za), P(k(zz, xa), y - 0.013, zz), P(k(zz, xa), y + 0.013, zz), P(k(za, xa), y + 0.013, za)); }
  for (const [s, x] of [[1, -738.45], [-1, -740.3]] as const) { const t = 0.72, z = s > 0 ? -441.05 : -443.05, up: V3 = [0, Math.sin(t), -s * Math.cos(t)], sign = new Plane(P(x, s > 0 ? 14.6 : 16.6, z), s > 0 ? up : [0, -Math.sin(t), Math.cos(t)], [0, Math.cos(t), s * Math.sin(t)]); fit(g, sign, 'script', 'Theatre', 0, 0.1, 0.95, 3.1, { face: NAME, side: RED, depth: 0.1, d: 0.06 }); g.use(STAR); for (const [u, v, r] of [[0.5, 1.5, 0.3], [1.15, 1.75, 0.2], [1.6, 1.8, 0.13]] as const) { const l = star(u, v, r); for (let i = 0; i < 10; i++) { const a = l[i]!, c = l[(i + 1) % 10]!; g.quad(sign.p(u, v, 0.14), sign.p(a[0], a[1], 0.14), sign.p(c[0], c[1], 0.14), sign.p(c[0], c[1], 0.14)); } } g.use(STEEL); for (const v of [0.35, 0.8]) beam(g, sign.p(1.5, v, -0.2), sign.p(1.5, v, 0.08), 0.05, 0.05, [0, 1, 0], false); }
  // balcony: bars of its glass, a railing, two lamps
  g.use(SILVER); for (const u of [h0, U(-737.2), U(-740.6), h1 - 0.1]) slab(g, f, u, 13.95, u + 0.1, 19.8, -2.1, -2.02, 'tb'); for (const v of [15.9, 18]) slab(g, f, h0, v, h1, v + 0.1, -2.1, -2.03, 'lr'); g.use(STEEL); for (let k = 0; k < 5; k++) beam(g, f.p(h0, 14.15 + k * 0.2, -0.16), f.p(h1, 14.15 + k * 0.2, -0.16), k === 4 ? 0.06 : 0.03, k === 4 ? 0.06 : 0.03, [0, 1, 0], false); for (let k = 0; k <= 6; k++) { const u = lerp(h0 + 0.03, h1 - 0.03, k / 6); beam(g, f.p(u, 13.95, -0.16), f.p(u, 14.98, -0.16), 0.04, 0.04, [1, 0, 0], false); } g.use(GLOW); for (const x of [-736, -742]) g.cylinder(P(x, 19.72, -439.6), P(x, 19.8, -439.6), 0.16, 0.16, 14);
  const word = (t: string, y: number): Geo => letters(g, o, 'black', t, U(-739.35), y, 0.84, { center: true, face: OPAL, d: 0.075, tol: 0.02, sx: 0.72 }); word('WHERE', 26.35); word('ESCAPE', 25.15); word('BEGINS', 23.95); letters(g, o, 'geo', 'CINEPLEX', U(-739.35), 22.25, 0.42, { center: true, face: OPAL, d: 0.075, tol: 0.02 });
}

/** The lantern on the corner, and the cube on it: red sheets, four by four on every side, in frames of steel; the two picture walls have been dark for years. */
function corner(g: Geo, hi: boolean): void {
  const f = rich(ZT), a = 0.1, x1 = X0 - 0.1, sill = COR + 0.15, knee = 15.75, xt = x1 - 3, yt = under(xt), z0 = SCOTIA.z1, j = F(x1, z0, x1, ZT), side = (y: number): number => XB - (y - YB) * K; behind(g, hi);
  sheet(g, f, [[a, sill], [U(XC), sill], [U(XC), YB + (XB - XC) / K], [U(XB), YB], [U(xt), yt], [a, knee]], [], 0, [0, -FLOOR]); sheet(g, j, rect(0, sill, j.len, knee), [], 0, [0, -FLOOR]); g.quad(P(x1, knee, z0), P(x1, knee, ZT), P(xt, yt, ZT), P(xt, yt, z0), [[0, knee - FLOOR], [j.len, knee - FLOOR], [j.len, yt - FLOOR], [0, yt - FLOOR]]);
  g.use(SILVER); const b = F(-707.7, z0 + 0.03, x1, z0 + 0.03), v = (x: number): number => x + 707.7; sheet(g, b, [[v(x1), COR], [v(x1), knee], [v(xt), yt], [v(XB), YB], [v(side(TOP)), TOP], [0, TOP], [0, COR]]); sweep(g, R(SCOTIA.x1, z0, SCOTIA.x1, SCOTIA.z0, XC, SCOTIA.z0), false, [[0, 13.38], [0.2, 13.38], [0.2, 13.98], [0.34, 14.08], [0.34, sill], [-0.24, sill]]);
  // cube
  const at = (s: number, p: V3, q: V3): V3 => [N[0] + p[0] * s - OX, N[1] + p[1] * s, N[2] + p[2] * s - OZ].map((k, i) => k + q[i]!) as V3, no: V3 = [0, 0, 0], q = S / 4;
  /** origin, right, up (outside in front), a dark or clear field in cells */ const sides: [V3, V3, V3, [number, number, number, number]?, number?][] = [[at(0, E1, no), E1, E2, [0, 0, 2, 2], LED], [at(0, E1, no), E3, E1, [1, 1, 3, 2], LED], [at(0, E1, no), E2, E3, [2, 1, 3, 3], GL.clear], [at(S, E3, no), E2, E1], [at(S, E2, no), E1, E3], [at(S, E1, no), E3, E2]];
  for (const [o, u, w, field, dark] of sides) {
    const p = new Plane(o, u, w), strip = (u0: number, v0: number, u1: number, v1: number, d: number): void => { g.quad(p.p(u0, v0, d), p.p(u1, v0, d), p.p(u1, v1, d), p.p(u0, v1, d)); if (u1 - u0 > v1 - v0) { g.quad(p.p(u0, v1, d), p.p(u1, v1, d), p.p(u1, v1, 0), p.p(u0, v1, 0)); g.quad(p.p(u0, v0, 0), p.p(u1, v0, 0), p.p(u1, v0, d), p.p(u0, v0, d)); } else { g.quad(p.p(u0, v0, 0), p.p(u0, v0, d), p.p(u0, v1, d), p.p(u0, v1, 0)); g.quad(p.p(u1, v0, d), p.p(u1, v0, 0), p.p(u1, v1, 0), p.p(u1, v1, d)); } };
    g.use(SHEET); g.quad(p.p(0, 0), p.p(S, 0), p.p(S, S), p.p(0, S)); if (field) { g.use(dark!); const [i, k, m, n] = field; g.quad(p.p(i * q, k * q, 0.035), p.p(m * q, k * q, 0.035), p.p(m * q, n * q, 0.035), p.p(i * q, n * q, 0.035)); }
    g.use(STEEL); if (!hi) { for (const c of [q, 2 * q, 3 * q]) { g.quad(p.p(c - 0.15, 0, 0.07), p.p(c + 0.15, 0, 0.07), p.p(c + 0.15, S, 0.07), p.p(c - 0.15, S, 0.07)); g.quad(p.p(0, c - 0.15, 0.09), p.p(S, c - 0.15, 0.09), p.p(S, c + 0.15, 0.09), p.p(0, c + 0.15, 0.09)); } continue; }
    const cut = (c: number, lo: number, hi_: number, from: number, to: number): [number, number][] => (field && c > lo && c < hi_ ? [[0, from], [to, 4]] : [[0, 4]]) as [number, number][]; for (let c = 0; c <= 4; c++) { const e0 = c === 0 ? 0 : c * q - 0.14, e1 = c === 4 ? S : c * q + 0.14, r = c === 0 || c === 4 ? 0.09 : 0.06; for (const [s, t] of cut(c, field?.[0] ?? 0, field?.[2] ?? 0, field?.[1] ?? 0, field?.[3] ?? 0)) if (t > s) strip(e0, s * q, e1 + (c === 0 ? 0.08 : 0), t * q, r); for (const [s, t] of cut(c, field?.[1] ?? 0, field?.[3] ?? 0, field?.[0] ?? 0, field?.[2] ?? 0)) if (t > s) strip(s * q + (r > 0.08 ? 0.22 : 0), e0, t * q - (r > 0.08 ? 0.22 : 0), e1 + (c === 0 ? 0.08 : 0), r - 0.012); }
  }
  if (!hi) return;
  // bars of the lantern: ribs that rise and lean back to the cube, level bars, uprights towards Richmond Street
  g.use(SILVER); for (let k = 0; k < 4; k++) { const z = lerp(z0 + 0.12, ZT + 0.02, k / 3), w = k === 3 ? 0.26 : 0.17; beam(g, P(x1 + 0.04, sill, z), P(x1 + 0.04, knee, z), w, 0.16, [1, 0, 0], false); beam(g, P(x1 + 0.04, knee, z), P(xt + 0.04, yt, z), w, 0.16, [1, 0, 0]); } for (const [x, y] of [[x1, sill + 0.04], [x1, knee], [lerp(x1, xt, 0.5), lerp(knee, yt, 0.5)], [xt, yt]] as const) beam(g, P(x + 0.03, y, z0), P(x + 0.03, y, ZT), 0.1, 0.1, [0, 1, 0], false);
  for (const x of [-697.7, -699.2, -701, XB, XC]) { const y = x === XC ? YB + (XB - XC) / K : x > xt ? lerp(knee, yt, (x1 - x) / 3) : under(x); slab(g, f, U(x) - 0.05, sill, U(x) + 0.05, y, 0, 0.09, 'tb'); } for (const y of [sill, knee, 17.1]) { const l = y > knee ? U(lerp(x1, xt, (y - knee) / (yt - knee))) : a, r = y > YB ? U(XB + (y - YB) / K) : U(XC); slab(g, f, l, y, r, y + 0.1, 0, 0.08, 'lr'); if (y > YB) slab(g, f, U(side(y)), y, U(XC), y + 0.1, 0, 0.08, 'lr'); }
}

/** The shop on the corner: brick piers on granite feet, silver frames and tall glass between them, boards with names on both streets; a small one hangs from each outer pier. */
function shop(g: Geo, hi: boolean): void {
  const n = F(SCOTIA.x1, SCOTIA.z0, XC, SCOTIA.z0), j = F(SCOTIA.x1, SCOTIA.z1, SCOTIA.x1, SCOTIA.z0);
  for (const [f, k0, k1, s0, s1, sk] of [[n, 0, 1.55, 7.45, n.len, 'l'], [j, j.len - 1.55, j.len, 0, 1.3, 'r']] as const) {
    const north = f === n; for (const [a, b, skip] of [[k0, k1, sk], [s0, s1, '']] as const) { const x0 = skip === 'l' ? a - 0.22 : a, x1 = skip === 'r' ? b + 0.22 : b; for (const [m, y0, y1, d, e] of [[PLINTH, 0.1, 0.95, 0.3, 0.08], [M.concrete, 0.95, 3.1, 0.24, 0.02], [BRICK, 3.1, 8.3, 0.22, 0], [ZINC, 8.3, 8.75, 0.235, 0.015], [BRICK, 8.75, 12.9, 0.22, 0], [ZINC, 12.9, 13.38, 0.235, 0.015]] as const) { g.use(m); slab(g, f, skip === 'l' ? x0 - e : x0, y0, skip === 'r' ? x1 + e : x1, y1, 0, d, `${skip}${y0 > 0.95 ? 'tb' : 'b'}`); } }
    const u0 = north ? k1 : s1, u1 = north ? s0 : k0; g.use(GL.lobby); sheet(g, f, rect(u0, 5, u1, 13.38), [], 0.03);
    // boards, from the top: the shop on the corner, the house, the shop upstairs
    const b0 = u0 - 0.75, b1 = u1 + 0.55, board = (y0: number, y1: number, m: number): void => { g.use(m); slab(g, f, b0, y0, b1, y1, 0.3, 0.6); g.quad(f.p(b1, y0, 0.3), f.p(b0, y0, 0.3), f.p(b0, y1, 0.3), f.p(b1, y1, 0.3)); }; board(10.65, 13.95, BOARD); board(9.5, 10.5, BOARD); board(8.35, 9.4, FROST); const c = (b0 + b1) / 2, w = b1 - b0;
    if (hi) { fit(g, f, 'script', 'Michaels', b0 + 0.45, 11.75, 1.5, w - 1.1, { face: NAME, side: RED, depth: 0.16, d: 0.64 }); fit(g, f, 'geo', 'the arts and crafts store', b0 + 0.55, 11.0, 0.42, w - 1.1, { face: NAME, side: RED, depth: 0.05, d: 0.61 }); fit(g, f, 'sans', 'RIOCAN HALL', b0 + 0.5, 9.72, 0.58, w - 1, { face: DARK, side: DARK, depth: 0.08, d: 0.61 }); fit(g, f, 'geo', 'Marshalls', c - 2.3, 8.62, 0.56, 4.6, { face: BLUE, side: BLUE, depth: 0.04, d: 0.61 }); } else { g.use(NAME); sheet(g, f, rect(b0 + 0.6, 11.9, b1 - 0.6, 12.9), [], 0.62); }
    if (!hi) continue; g.use(SILVER); for (const [a, b] of [[u0, u0 + 0.5], [u1 - 0.5, u1]] as const) slab(g, f, a, 0.12, b, 13.38, 0, 0.12, 'tb'); const m0 = u0 + 0.5, m1 = u1 - 0.5; for (let i = 1; i < 4; i++) { const u = lerp(m0, m1, i / 4); slab(g, f, u - 0.04, 5, u + 0.04, 13.38, 0.03, 0.12, 'tb'); } for (const v of [4.92, 6.3, 7.7, 9.5]) slab(g, f, m0, v, m1, v + 0.09, 0.03, 0.11, 'lr');
    // lamps like bowls on the piers, a blade with the name on the outer one
    for (const u of [(k0 + k1) / 2, (s0 + s1) / 2]) { g.use(DARK); beam(g, f.p(u, 4.15, 0.22), f.p(u, 4.15, 0.55), 0.06, 0.06); const p = f.p(u, 4.1, 0.55); g.cylinder(p, [p[0], 4.42, p[2]], 0.1, 0.3, 16); g.use(GLOW); g.disc([p[0], 4.425, p[2]], [0, 1, 0], 0.27, 16); }
    const u = north ? s1 - 0.3 : s0 + 0.3, h = f.p(u, 5, 0.25), t = f.p(u, 5, 1.05); g.use(RED); beam(g, [h[0], 6.1, h[2]], [t[0], 6.1, t[2]], 0.12, 2.2); for (const s of [-1, 1]) { const o = f.p(u + s * 0.07, 5.12, s > 0 ? 0.86 : 0.44), sign = new Plane(o, [0, 1, 0], s > 0 ? [-f.nx, 0, -f.nz] : [f.nx, 0, f.nz]); fit(g, sign, 'script', 'Michaels', 0, 0, 0.42, 1.95, { face: OPAL, d: 0 }); }
  }
}
/** John Street: over brick piers and shop glass a long storey of pale green glass that leans out over the pavement on slanted struts, circles printed on it, the name on the edge of its roof. */
function john(g: Geo, hi: boolean): void {
  const y0 = 12.1, y1 = 20, o: V3 = P(-698.2, y0, -394), U_ = v3.norm(v3.sub(P(-696.3, y0, -432), o)), L = 38.03, lean = v3.sub(P(-696.1, y1, -394), o), V_ = v3.norm(v3.sub(lean, U_.map((k) => k * (lean[0] * U_[0] + lean[1] * U_[1] + lean[2] * U_[2])) as V3)), H = 8.17, p = new Plane(o, U_, V_), q = (m: number, v0: number, v1: number, d = 0): void => { g.use(m); g.quad(p.p(0, v0, d), p.p(L, v0, d), p.p(L, v1, d), p.p(0, v1, d)); };
  q(SILVER, 0, 0.35); q(GREEN, 0.35, 1.45); q(GL.dim, 1.45, 5.85); q(GREEN, 5.85, 6.95); q(SILVER, 6.95, H); const wall = (z: number): number => (z > -427.2 ? lerp(-697.1, -700.95, (z + 427.2) / 35.19) : -697.1), a = p.p(0, 0), b = p.p(L, 0), c = p.p(L, H), d = p.p(0, H), back = (y: number, z: number, x = -707.7): V3 => P(x, y, z), zs = a[2] + OZ, zn = b[2] + OZ, wn = c[2] + OZ, ws = d[2] + OZ;
  // underside, roof, both ends
  g.use(SILVER); g.quad(b, a, back(y0, zs, wall(zs) - 0.3), back(y0, zn, wall(zn) - 0.3)); g.use(ROOF); g.quad(d, c, [back(c[1], wn)[0], c[1], c[2]], [back(d[1], ws)[0], d[1], d[2]]); g.use(SILVER); g.quad(b, back(y0, zn), [back(c[1], wn)[0], c[1], c[2]], c); g.quad(back(y0, zs), a, d, [back(d[1], ws)[0], d[1], d[2]]);
  // struts: from the piers, out to the storey, up its face; between them the bars of the glass
  const major = [0.4, 9.7, 19.0, 28.4, L - 0.35]; for (const u of major) { const t = p.p(u, 0, 0.1), z = t[2] + OZ - 2.2, x = wall(z) + 0.3; beam(g, P(x, 4.9, z), t, hi ? 0.24 : 0.3, 0.3, [1, 0, 0], false); if (hi) beam(g, t, p.p(u, H, 0.1), 0.2, 0.24, U_, false); }
  if (!hi) { g.use(NAME); const f = F(-696.2, -406, -695.2, -426.5); g.quad(f.p(0, 20.2), f.p(12.5, 20.2), f.p(12.5, 21.2), f.p(0, 21.2)); g.quad(f.p(12.5, 20.2), f.p(0, 20.2), f.p(0, 21.2), f.p(12.5, 21.2)); return; }
  for (let u = 1.95; u < L - 1; u += 1.87) if (!major.some((m) => Math.abs(m - u) < 0.5)) beam(g, p.p(u, 0.35, 0.03), p.p(u, 6.95, 0.03), 0.07, 0.07, U_, false); for (const v of [0.35, 1.45, 2.55, 3.65, 4.75, 5.85, 6.95]) beam(g, p.p(0, v, 0.03), p.p(L, v, 0.03), 0.07, 0.08, V_, false);
  g.use(FROST); const ring = (u: number, v: number, r0: number, r1: number): void => { const m = r1 > 0.6 ? 24 : 14; for (let i = 0; i < m; i++) { const s = (i * TAU) / m, t = ((i + 1) * TAU) / m, e = (r: number, w: number): V3 => p.p(u + Math.cos(w) * r, v + Math.sin(w) * r, 0.025); g.quad(e(r0, s), e(r1, s), e(r1, t), e(r0, t)); } };
  for (const [u, v, r] of [[4.2, 3.0, 1.15], [6.6, 3.9, 1.3], [11.6, 3.7, 1.45], [15.4, 3.2, 1.2], [21.2, 4.1, 1.45], [20.6, 2.5, 0.75], [25.4, 3.8, 1.55], [26.2, 2.2, 0.6]] as const) { ring(u, v, r * 0.86, r); if (r > 0.7) ring(u, v, r * 0.56, r * 0.72); ring(u, v, 0, r * 0.3); } for (const [u, v, r] of [[2.7, 3.9, 0.42], [3.1, 2.4, 0.3], [8.4, 2.6, 0.36], [9.4, 4.6, 0.42], [13.4, 4.9, 0.36], [17.0, 2.4, 0.34], [18.4, 4.6, 0.45], [23.1, 2.9, 0.4], [27.6, 5.1, 0.42], [28.9, 3.9, 0.5]] as const) ring(u, v, 0, r);
  // the name stands on the edge of the roof, on legs, with a back of its own
  const f = F(-696.15, -406.2, -695.15, -427), e = 20.35; fit(g, f, 'black', 'Scotiabank', 0, e, 1.05, 11.8, { face: NAME, side: RED, depth: 0.16, d: 0 }); fit(g, f, 'script', 'Theatre', 12.2, e + 0.05, 1.7, 7.6, { face: NAME, side: RED, depth: 0.16, d: 0 }); g.use(NAME); slab(g, f, -0.3, e - 0.12, 20, e - 0.03, 0, 0.12, ''); g.use(STEEL); for (let k = 0; k < 9; k++) { const u = lerp(0.2, 19.5, k / 8); beam(g, f.p(u, 19.9, -0.04), f.p(u, e + 0.6, -0.04), 0.06, 0.06, [1, 0, 0], false); beam(g, f.p(u, e + 0.4, -0.04), f.p(u, 19.95, -1), 0.05, 0.05, [1, 0, 0], false); }
  for (const [u, v, r] of [[11.7, 22.5, 0.62], [12.8, 23.2, 0.4], [13.6, 23.4, 0.26]] as const) { g.use(STAR); boss(g, f, star(u, v, r), 0, 0.1); const k = f.back(0); sheet(g, k, star(k.len - u, v, r, -0.12)); g.use(STEEL); beam(g, f.p(u, e + 0.6, -0.04), f.p(u, v, -0.04), 0.045, 0.045, [1, 0, 0], false); }
}

function build(hi: boolean): Geo {
  const g = new Geo(); tube(g, hi); entrance(g, hi); corner(g, hi); shop(g, hi); john(g, hi); return clean(g);
}

export const scotiabankTheatre: LandmarkDef = {
  id: 'scotiabank-theatre', name: 'Scotiabank Theatre', blurb: 'Cinema of 1999, first called the Paramount. Its escalators climb along Richmond Street inside a slanted tube of glass, from the doors in the middle of the block up to the red cube over the corner of John Street.', x: OX, z: OZ, yaw: 0,
  clear: [[-741.3, -406.2, -741.3, -405, -740.1, -405, -740.1, -406.2]], view: lookFrom(-708, -459, -727, -441),
  build() {
    const o = { name: 'RioCan Hall', trim: SCOTIA.trim, glass: [104, 118, 124] as [number, number, number], groundH: 4, bayW: 3.5, seed: 13562, tier: 1 as const, use: 3 };
    const house = rec([SCOTIA.xw, ZR, SCOTIA.xw, -440.91, -789.56, -440.91, -789.83, -347.85, -764.42, -347.79, -764.37, -365.11, -707.84, -364.98, -707.7, ZR], COR, TOP - 0.2, FacadeStyle.Blank, { ...o, wall: [196, 198, 201], floorH: 3.8 }), john = rec([-707.75, -432.55, -707.84, -364.98, -702.14, -364.96, -702.26, -392.02, -700.95, -392.01, -697.15, -427.2, -697.15, -432.55], COR, 19.6, FacadeStyle.ModernPodium, { ...o, wall: [150, 152, 152], floorH: 5.4 });
    const lights: PropLight[] = [-732.5, -736, -741, -745].map((x) => ({ pos: P(x, 3.7, -442), color: [1, 0.9, 0.76], intensity: 24, range: 10, dir: [0, -1, 0], cone: 1.4 })); lights.push({ pos: P(-739, 7.6, -445.2), color: [1, 0.3, 0.24], intensity: 26, range: 13 }, { pos: P(-714, 9, -444.4), color: [0.8, 0.86, 1], intensity: 40, range: 18 });
    const post = (x: number, z: number, r: number): number[] => [x - r, z - r, x - r, z + r, x + r, z + r, x + r, z - r];
    return { geo: build(true), far: build(false), buildings: [house, john], lights, solid: [[SCOTIA.xw, ZD, SCOTIA.xw, -438, XF, -438, XF, ZD], [XF, ZB, XF, -438, SCOTIA.xs, -438, SCOTIA.xs, ZB], [-730.26, ZP, -730.26, ZD, XF, ZD, XF, ZP], [XE, ZP, XE, ZD, -747.24, ZD, -747.24, ZP], ...COLUMNS.map((x) => post(x, ZC, 0.42))] };
  },
};
