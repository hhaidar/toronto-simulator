/**
 * The Tenor, 10 Dundas Street East (2008, formerly Toronto Life Square): the north side of Yonge–Dundas Square. A bent wall of lamps
 * round the corner of Yonge Street, four printed banners in white frames, grey panels with bands of glass, a roof terrace, and the signs of
 * the shops at the places where they hang in 2026. The ground floor with its shops is part of the city data (square-plan.ts); the glass above
 * it is drawn by the facade shader, so there are rooms behind it. Axes follow the street grid; y 0 = road.
 */
import { Geo, type V3 } from '../../core/geo.ts';
import { defineMaterial } from '../../core/materials.ts';
import type { ScreenPanel } from '../../world/screens.ts';
import { D2R, Face, beam, boss, circle, clean, lookFrom, pathOffset, rail, ringCircle, sheet, shift, slab, smoothPath, sweep } from './kit.ts';
import { letters } from './letters.ts';
import { FacadeStyle, rec } from './facade.ts';
import { GL, L, M } from './mats.ts';
import { CASE, FRAME, INK, PathSheet, banner, box, fit, ledWall, lit, name, prism, rods, wrapPanels } from './signage.ts';
import type { LandmarkDef } from './types.ts';

const OX = 352, OZ = -1000, W = (r: number[]): number[] => shift(r, -OX, -OZ), wall = (ax: number, az: number, bx: number, bz: number): Face => Face.from(ax - OX, az - OZ, bx - OX, bz - OZ);
const PANEL = defineMaterial('lm.tn.panel', { color: [0.5, 0.505, 0.51], rough: 0.5, metal: 0.15 }), PALE = defineMaterial('lm.tn.pale', { color: [0.61, 0.61, 0.6], rough: 0.6 }), DARK = defineMaterial('lm.tn.dark', { color: [0.2, 0.205, 0.215], rough: 0.5, metal: 0.2 }), JOINT = defineMaterial('lm.tn.joint', { color: [0.27, 0.275, 0.28], rough: 0.7 });
const RIB = defineMaterial('lm.tn.rib', { color: [0.52, 0.52, 0.515], rough: 0.5, metal: 0.4, tex: 'metal_corrugated' }), SEAM = defineMaterial('lm.tn.seam', { color: [0.6, 0.61, 0.62], rough: 0.42, metal: 0.6 }), HOOD = defineMaterial('lm.tn.hood', { color: [0.075, 0.06, 0.055], rough: 0.55 });
const MINT = defineMaterial('lm.tn.mint', { color: [0.42, 0.76, 0.69], rough: 0.25, noSnow: true });
const RING = defineMaterial('lm.tn.ring', { color: [0.03, 0.15, 0.15], rough: 0.18, metal: 0.3 }), GREEN = lit('dollar', [0.02, 0.3, 0.12], 0.7), RED = lit('jack', [0.72, 0.06, 0.07], 1), CANOPY = GL.rail;

const arc = (cx: number, cz: number, r: number, a0: number, a1: number, n: number): number[] => { const o: number[] = []; for (let i = 0; i <= n; i++) { const a = (a0 + ((a1 - a0) * i) / n) * D2R; o.push(cx + Math.cos(a) * r, cz + Math.sin(a) * r); } return o; };
/** Yonge Street front, the round corner, and the first part of the Dundas front up to the round pilaster. */
const ROUND = (n: number): number[] => arc(320.7, -1008.3, 5.7, 180, 90, n), WEST = (n: number): number[] => [315, -1067, ...ROUND(n), 328, -1002.55];
/** Slanting front with the pod's side, and the corner at Victoria Street. */
const EAST = (n: number): number[] => [359.5, -1000.2, 366.5, -995.6, 367.6, -997.1, 386.2, -984.6, ...arc(389.6, -989, 5.55, 118, 2, n), 395, -988.9];
/** Line of the wall of lamps, measured from the air and from the square. */
const LEDS = [316, -1009.4, 318.4, -1007.1, 321.1, -1005, 324.3, -1003.25, 327.7, -1002.1, 331.6, -1001.45, 336, -1001.3, 342, -1001.3, 347.75, -1001.3], LED0 = 24.5, LED1 = 50.3, LED_LIST = 4;
const MAIN = wall(328.4, -1002.5, 349.1, -1002.4), SLANT = wall(367.6, -997.1, 386.2, -984.6), POD = wall(349.1, -1000.3, 359.5, -1000.2), PODSIDE = wall(359.5, -1000.2, 366.5, -995.6), UPPER = wall(359.5, -1002.4, 369.9, -1002.4), BEND = wall(369.9, -1002.4, 388.3, -989.5), SE = wall(390, -988.9, 400.4, -988.9), JACK = wall(316.5, -1007.7, 326.3, -1001.9);
const FORM = 48; // adverts that hang for a whole season: 48 + number of the advert

/** Hairline joints between cladding panels. */
function joints(g: Geo, f: Face, u0: number, v0: number, u1: number, v1: number, du: number, dv: number, d: number): void {
  g.use(JOINT); const n = Math.max(1, Math.round((u1 - u0) / du)), m = Math.max(1, Math.round((v1 - v0) / dv)), t = 0.014;
  for (let i = 1; i < n; i++) { const u = u0 + ((u1 - u0) * i) / n; g.quad(f.p(u - t, v0, d), f.p(u + t, v0, d), f.p(u + t, v1, d), f.p(u - t, v1, d)); } for (let i = 1; i < m; i++) { const v = v0 + ((v1 - v0) * i) / m; g.quad(f.p(u0, v - t, d), f.p(u1, v - t, d), f.p(u1, v + t, d), f.p(u0, v + t, d)); }
}
const panel = (g: Geo, hi: boolean, f: Face, m: number, u0: number, v0: number, u1: number, v1: number, d: number, du = 1.5, dv = 1.2): void => { g.use(m); slab(g, f, u0, v0, u1, v1, 0, d); if (hi && du) joints(g, f, u0, v0, u1, v1, du, dv, d + 0.005); };
/** Louvre wheel: a ring with six bent blades. */
function fan(g: Geo, f: Face, u: number, v: number, r: number, d: number): void {
  g.use(CASE); sheet(g, f, circle(u, v, r, 18), [], d + 0.02); g.use(L.alu); boss(g, f, circle(u, v, r + 0.05, 18), d, d + 0.07, [circle(u, v, r - 0.04, 18)]); for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2, P = (q: number, b: number, e: number): V3 => f.p(u + Math.cos(b) * q, v + Math.sin(b) * q, d + e); g.quad2(P(0.1, a, 0.09), P(r - 0.05, a - 0.1, 0.05), P(r - 0.05, a + 0.5, 0.12), P(0.1, a + 0.7, 0.05)); } g.use(PANEL); sheet(g, f, circle(u, v, 0.13, 8), [], d + 0.14);
}

/** Podium along Yonge Street and round the corner: bands between the storeys, seamed cornice, glass guard of the terrace, signs. */
function corner(g: Geo, hi: boolean): void {
  const p = W(WEST(hi ? 12 : 5)), S = new PathSheet(p), mid = 58.7 + (Math.PI * 5.7) / 4, F = Face.from(p[0]!, p[1]!, p[2]!, p[3]!), sw = (m: number, prof: [number, number][]) => { g.use(m); sweep(g, p, false, prof, 0, true); };
  sw(PANEL, [[0, 6.28], [0.3, 6.28], [0.3, 7.5], [0, 7.6]]); sw(PANEL, [[0, 10.9], [0.24, 10.9], [0.24, 13.15], [0, 13.25]]); sw(DARK, [[0, 16], [0.22, 16], [0.22, 17.3]]);
  sw(SEAM, [[0.2, 17.3], [1.1, 17.24], [1.2, 17.3], [1.2, 17.46], [0.25, 18.3], [0.1, 18.3]]);
  // glass guard of the terrace; its corner carries a film
  const a = mid - 21, b = S.len - 0.4, G = (u0: number, u1: number, m: number, d: number): void => { const n = Math.max(1, Math.round((u1 - u0) / (hi ? 1.55 : 6))); g.use(m); for (let i = 0; i < n; i++) { const q = u0 + ((u1 - u0) * i) / n, r = u0 + ((u1 - u0) * (i + 1)) / n; g.quad2(S.p(q, 18.3, d), S.p(r, 18.3, d), S.p(r, 20.05, d), S.p(q, 20.05, d)); } };
  G(0.2, a, CANOPY, 0.12); G(a, b, MINT, 0.12); if (hi) { g.use(L.alu); for (let u = 0.2; u < b; u += 1.55) beam(g, S.p(u, 18.2, 0.15), S.p(u, 20.1, 0.15), 0.05, 0.05, [0, 0, 1], false); } name(g, hi, S, 'black', 'HARD ROCK CAFE TORONTO', mid - 3.5, 18.72, 0.92, INK.black, { center: true, d: 0.15, depth: 0, track: 0.03 });
  // names round the corner, on rails in front of the bands
  name(g, hi, S, 'light', 'WINNERS', mid + 0.3, 11.75, 1.2, INK.white, { center: true, d: 0.62, track: 0.08 }); name(g, hi, S, 'sans', 'CINEPLEX', mid - 1, 16.2, 0.72, INK.white, { center: true, d: 0.42, track: 0.05, sx: 1.12 });
  const ring = (f: { p(u: number, v: number, d?: number): V3 }, u: number, v: number, w: number, h: number, d: number): void => { g.use(INK.gold); const n = 24, q = (k: number, e: number): V3 => { const t = (k / n) * Math.PI * 2; return f.p(u + Math.cos(t) * w * e, v + Math.sin(t) * h * e, d); }; for (const [e0, e1] of [[0.78, 1], [0.34, 0.5]] as const) for (let k = 0; k < n; k++) g.quad(q(k, e0), q(k, e1), q(k + 1, e1), q(k + 1, e0)); };
  if (hi) { ring(S, mid - 1, 17.5, 1.5, 0.42, 1.3); for (const v of [11.35, 11.62]) { g.use(SEAM); sweep(g, pathOffset(p.slice(2), 0.5), false, [[0, v], [0.07, v], [0.07, v + 0.07], [0, v + 0.07], [0, v]], 0, false); } }
  // chips and burgers at the corner: dark fascia that follows the curve
  const lo = 57.2, q: number[] = []; for (let i = 0; i <= (hi ? 14 : 5); i++) { const c = S.p(lo + ((S.len - 3.3 - lo) * i) / (hi ? 14 : 5), 0, 0); q.push(c[0], c[2]); } g.use(DARK); sweep(g, q, false, [[0, 4.35], [0.42, 4.35], [0.42, 6.05], [0, 6.05]], 0, true); name(g, hi, S, 'geo', 'SHAKE SHACK', mid, 4.72, 0.95, INK.white, { center: true, d: 0.43, track: 0.06 });
  const R = wall(320.9, -1002.6, 328, -1002.55); box(g, hi, R, 0.25, 11.2, 6, 13.75, 0.24, 0.6, INK.black); if (hi) { letters(g, R, 'black', 'The', 0.75, 12.95, 0.48, { d: 0.58, depth: 0.05, face: INK.white, side: CASE }); letters(g, R, 'black', 'ballroom', 0.55, 12.02, 0.8, { d: 0.58, depth: 0.05, face: INK.white, side: CASE, sx: 0.92 }); letters(g, R, 'black', 'BOWL', 4.02, 11.5, 0.36, { d: 0.58, depth: 0.05, face: INK.white, side: CASE }); } else name(g, hi, R, 'black', 'ballroom', 0.55, 12.02, 0.8, INK.white, { d: 0.55 });
  // piers along Yonge Street, canopy over the pavement
  for (let i = 0; i <= 8; i++) { const u = 0.55 + i * 7.18; g.use(PANEL); slab(g, F, u - 0.5, 6.3, u + 0.5, 17.3, 0, 0.42, 'tb'); }
  g.use(CANOPY); g.quad2(F.p(3, 5.05, 0.05), F.p(54, 5.05, 0.05), F.p(54, 4.72, 2.1), F.p(3, 4.72, 2.1)); g.use(L.alu); beam(g, F.p(3, 4.7, 2.1), F.p(54, 4.7, 2.1), 0.1, 0.16); beam(g, F.p(3, 5.02, 0.1), F.p(54, 5.02, 0.1), 0.1, 0.16); for (let i = 0; i <= 7; i++) { const u = 3.4 + i * 7.18; beam(g, F.p(u, 5, 0.1), F.p(u, 4.68, 2.12), 0.08, 0.14, [0, 1, 0], false); if (hi) beam(g, F.p(u, 6.9, 0.3), F.p(u, 4.75, 1.95), 0.05, 0.05, [0, 1, 0], false); }
}

/** Dundas front between the round pilaster and the tall banner. */
function main(g: Geo, hi: boolean): void {
  const f = MAIN, P = (m: number, u0: number, v0: number, u1: number, v1: number, d: number, du = 1.5, dv = 1.2) => panel(g, hi, f, m, u0, v0, u1, v1, d, du, dv);
  P(PANEL, 0, 6.28, 20.7, 7.6, 0.4, 2); P(PANEL, 3.4, 10.45, 20.7, 12.2, 0.2, 2); P(PANEL, 3.4, 15.4, 20.7, 16.8, 0.3, 2); P(DARK, 3.4, 20.3, 20.69, 21.5, 0.24, 2); P(PANEL, 0, 20.1, 3.4, 24.4, 0.2); P(RIB, 0.6, 7.6, 3.4, 20.1, 0.16, 0);
  for (const [a, b] of [[8.9, 10.2], [19.2, 20.7]] as const) P(PANEL, a, 7.6, b, 24.4, 0.42, 2); if (hi) for (const v of [9.05, 13.8, 18.75]) fan(g, f, 2.05, v, 0.8, 0.16);
  rods(g, f, 0.7, 5.6, [20.55, 21.05, 22.1], 0.72, 0.06, 2.45); rods(g, f, 0.6, 9.6, [15.55, 17.5], 0.6, 0.06, 0); if (hi) rods(g, f, 10.4, 19.4, [15.35, 15.75], 0.5, 0.05);
  // round pilaster from the pavement to the lamps
  const n = hi ? 20 : 8, x = 328.55 - OX, z = -1002.2 - OZ; g.use(PANEL); g.lathe(x, z, [[1.08, 0.15], [1.08, 1.1], [1, 1.16], [1, 1.16], [1, 24.4]], n); if (hi) { g.use(JOINT); for (let y = 2.4; y < 24; y += 1.24) g.lathe(x, z, [[1.004, y - 0.014], [1.004, y + 0.014]], n); }
  // over the main entrance: dark hood, cinema sign on its ledge
  g.use(HOOD); slab(g, f, 1.4, 4.2, 13.4, 6.28, 0, 0.34); if (hi) for (let u = 1.9; u < 13.3; u += 0.42) { g.use(CASE); slab(g, f, u, 4.24, u + 0.1, 6.24, 0.34, 0.39, 'tb'); } g.use(PANEL); slab(g, f, 1.2, 6.3, 13.6, 6.44, 0, 1);
  name(g, hi, f, 'light', 'ULTRA AVX', 1.5, 6.52, 0.5, INK.white, { d: 0.8, sx: 1.1 }); fit(g, hi, f, 'sans', 'CINEPLEX', 5.1, 10.95, 6.52, 0.95, INK.white, { d: 0.8, track: 0.04, sx: 1.14 }); name(g, hi, f, 'black', 'IMAX', 11.35, 6.52, 0.62, INK.sky, { d: 0.8, sx: 1.1 });
  box(g, hi, f, 1.4, 10.68, 9.9, 12.25, 0.3, 0.72, GREEN); fit(g, hi, f, 'black', 'DOLLARAMA', 1.75, 9.55, 11.02, 0.9, INK.yellow, { d: 0.69, depth: 0.08 });
  box(g, hi, f, 10.15, 10.4, 19.3, 11.85, 0.3, 0.72, INK.black); { const w = name(g, hi, f, 'black', 'LITTLE', 10.45, 10.72, 0.82, INK.orange, { d: 0.69, depth: 0.08, sx: 0.8 }); name(g, hi, f, 'black', 'CANADA', 10.62 + w, 10.72, 0.82, INK.red, { d: 0.69, depth: 0.08, sx: 0.8 }); }
  name(g, hi, f, 'sans', 'LOUNGE  RESTAURANT', 1.75, 17, 0.24, INK.white, { d: 0.62, depth: 0.04 }); fit(g, hi, f, 'narrow', 'SPRING', 1.75, 5.05, 15.9, 0.92, INK.white, { d: 0.62 }); fit(g, hi, f, 'narrow', 'SUSHI', 5.5, 8.5, 15.9, 0.92, INK.white, { d: 0.62 }); name(g, hi, f, 'sans', 'ALL YOU CAN EAT', 5.6, 15.62, 0.2, INK.white, { d: 0.62, depth: 0.03 });
  { const w = name(g, hi, f, 'black', 'The', 11.3, 20.82, 0.66, INK.white, { d: 0.3 }); const b = name(g, hi, f, 'black', 'B', 11.55 + w, 20.82, 0.7, INK.orange, { d: 0.3 }), e = name(g, hi, f, 'black', 'eer', 11.6 + w + b, 20.82, 0.66, INK.white, { d: 0.3 }); name(g, hi, f, 'black', 'Store', 11.85 + w + b + e, 20.82, 0.66, INK.white, { d: 0.3 }); }
  // film on the glass
  g.use(MINT); g.quad(f.p(10.25, 16.85, 0.05), f.p(19.15, 16.85, 0.05), f.p(19.15, 20.28, 0.05), f.p(10.25, 20.28, 0.05)); if (hi) { letters(g, f, 'geo', 'Hard Rock Cafe', 12.45, 18.75, 0.58, { center: true, d: 0.06, face: INK.black, sx: 0.72 }); letters(g, f, 'geo', 'TORONTO', 12.45, 17.75, 0.36, { center: true, d: 0.06, face: INK.black, track: 0.1 }); letters(g, f, 'black', 'COMING', 16.9, 18.85, 0.56, { center: true, d: 0.06, face: INK.black }); letters(g, f, 'black', 'SOON', 16.9, 17.95, 0.56, { center: true, d: 0.06, face: INK.black }); g.use(JOINT); for (let u = 12; u < 19; u += 1.8) slab(g, f, u - 0.03, 16.85, u + 0.03, 20.28, 0.05, 0.09, 'tb'); }
  // the wall behind the lamps, and the red box below them
  g.use(DARK); slab(g, f, 0, 24.4, 20.7, 49.2, 0, 0.1); const B = wall(317.7, -1010.4, 329, -1003.3); g.use(DARK); slab(g, B, 0, 18.2, B.len, 49.2, 0, 0.12); if (hi) joints(g, B, 0, 18.4, B.len, 24.3, 1.6, 1.3, 0.125);
  const j = JACK; box(g, hi, j, 0, 20.95, 11.2, 24.15, -0.7, 0.35, RED, FRAME, 0.3); for (const u of [1.5, 5.6, 9.7]) for (const v of [21.6, 23.5]) { g.use(CASE); beam(g, j.p(u, v, -0.7), j.p(u, v, -2.9), 0.12, 0.12, [0, 1, 0], false); }
  fit(g, hi, j, 'black', "JACK'S", 0.7, 7.45, 21.75, 1.6, INK.white, { d: 0.33, depth: 0.06 }); if (hi) for (const [i, t] of ['PARTY', 'THIS', 'WAY'].entries()) letters(g, j, 'sans', t, 7.75, 22.95 - i * 0.62, 0.45, { d: 0.33, depth: 0.05, face: INK.white, side: CASE, sx: 0.95 });
  if (hi) { g.use(INK.white); const y = 21.94; g.quad(j.p(9.15, y - 0.07, 0.39), j.p(9.9, y - 0.07, 0.39), j.p(9.9, y + 0.07, 0.39), j.p(9.15, y + 0.07, 0.39)); g.face3(j.p(9.85, y - 0.24, 0.39), j.p(10.35, y, 0.39), j.p(9.85, y + 0.24, 0.39)); }
}

/** The bent wall of lamps with the lattice girder along its top and the walk below it. */
function lamps(g: Geo, hi: boolean): void {
  const p = W(hi ? smoothPath(LEDS, 1.6) : LEDS), n = p.length / 2, back = pathOffset(p, -0.62), far = pathOffset(p, -1.5), P = (r: number[], i: number, y: number): V3 => [r[i * 2]!, y, r[i * 2 + 1]!]; ledWall(g, hi, p, LED0, LED1, LED_LIST);
  g.use(CASE); for (let i = 0; i + 1 < n; i++) g.quad2(P(back, i, LED0 - 0.14), P(back, i + 1, LED0 - 0.14), P(far, i + 1, LED0 - 0.14), P(far, i, LED0 - 0.14)); if (!hi) return;
  g.use(L.steelWhite); for (const y of [LED1 + 0.05, LED1 - 8.5, LED1 - 17]) for (let i = 0; i + 1 < n; i++) { beam(g, P(far, i, y), P(far, i + 1, y), 0.1, 0.1, [0, 1, 0], false); beam(g, P(back, i, y), P(i % 2 ? back : far, i + 1, y), 0.06, 0.06, [0, 1, 0], false); beam(g, P(i % 2 ? far : back, i, y), P(i % 2 ? back : far, i + 1, y), 0.06, 0.06, [0, 1, 0], false); }
  for (let i = 0; i < n; i += 3) beam(g, P(far, i, LED0 - 0.1), P(far, i, LED1 + 0.05), 0.12, 0.12, [0, 0, 1], false); g.use(M.lampWhite); for (let i = 2; i < n; i += 5) { const a = P(p, i, LED1 + 0.35); g.box(a[0], a[1], a[2], 0.3, 0.12, 0.3); }
}

/** Box with the tall banner, the narrow and the wide banner, the one round the corner, walls behind them. */
function upper(g: Geo, hi: boolean): void {
  prism(g.use(PANEL), W([348.1, -1009.7, 348.1, -1000.95, 359.3, -1000.95, 359.3, -1002.4, 358.6, -1002.4, 358.6, -1009.7]), 12.25, 54.2); BOARDS.length = 0;
  const T = wall(348, -1000.95, 359.4, -1000.95); BOARDS.push(banner(g, hi, T, 0, 12.35, 11.4, 54.1, 0, 0.42, FORM, OX, OZ, 0.42)); const U = UPPER, B = BEND, S = SE;
  // pod below it: panels with two windows
  const d = POD; panel(g, hi, d, PANEL, 0, 6.28, d.len, 9.35, 0.14, 1.7); panel(g, hi, d, PANEL, 0, 11.4, d.len, 12.3, 0.14, 1.7); for (const [a, b] of [[0, 0.9], [4.75, 5.65], [9.5, 10.4]] as const) { g.use(PANEL); slab(g, d, a, 9.3, b, 11.45, 0, 0.14, 'tb'); }
  // behind the narrow and the wide banner; grey bands between the storeys of glass
  panel(g, hi, U, DARK, -0.2, 25.9, 5.9, 49.2, 0.3, 0); panel(g, hi, U, PALE, -0.2, 17, 5.9, 25.9, 0.3, 1.5, 1.5); panel(g, hi, U, PANEL, 5.9, 28.7, U.len, 49.2, 0.12, 0); panel(g, hi, U, PALE, 5.9, 23.75, U.len, 24.95, 0.16, 1.4); panel(g, hi, U, PALE, 5.9, 19.3, U.len, 20.75, 0.16, 1.4);
  panel(g, hi, B, PANEL, 0, 28.7, B.len, 49.2, 0.12, 0); panel(g, hi, B, PALE, 0, 23.6, B.len, 24.85, 0.18, 1.7); panel(g, hi, B, PALE, 0, 19.2, B.len, 20.2, 0.18, 1.7); g.use(L.alu); for (const v of [26.6, 22.1]) if (hi) { beam(g, B.p(0, v, 0.06), B.p(B.len, v, 0.06), 0.06, 0.06, [0, 1, 0], false); beam(g, U.p(5.9, v, 0.06), U.p(U.len, v, 0.06), 0.06, 0.06, [0, 1, 0], false); }
  if (hi) for (const u of [8.4, 12.2, 16.1]) letters(g, B, 'black', 'DMZ', u, 22.35, 0.8, { d: 0.09, face: INK.sky });
  BOARDS.push(banner(g, hi, U, 0.45, 28.55, 9.35, 48.3, 0.3, 1.25, FORM + 6, OX, OZ, 0.32), banner(g, hi, B, 0.75, 28.7, 21.9, 48.45, 0.12, 1.25, FORM + 6, OX, OZ, 0.36), banner(g, hi, S, 0.75, 29, 10.2, 48.4, 0.1, 1.05, FORM, OX, OZ, 0.32)); for (const [f, a, b] of [[U, 1.5, 8.4], [B, 2, 20.5]] as const) for (const u of [a, (a + b) / 2, b]) { g.use(CASE); beam(g, f.p(u, 28.9, 0.2), f.p(u, 28.9, 1.2), 0.14, 0.14, [0, 1, 0], false); }
  // round column and the stair tower behind it
  const c = [389.35 - OX, -989 - OZ] as const, n = hi ? 20 : 8; g.use(PALE); g.lathe(c[0], c[1], [[1.05, 15.9], [1.05, 54.2], [1.05, 54.2], [0, 54.2]], n); if (hi) { g.use(JOINT); for (let y = 18.6; y < 54; y += 2.6) g.lathe(c[0], c[1], [[1.054, y - 0.015], [1.054, y + 0.015]], n); }
  prism(g.use(PALE), W([384.7, -992, 387.6, -989.9, 389.35, -988.9, 394.9, -988.92, 394.9, -995.9, 387.2, -995.9]), 49.2, 54.2);
  panel(g, hi, S, PALE, 0, 15.5, 3.9, 49.2, 0.1, 1.3, 1); panel(g, hi, S, PALE, 8.4, 15.5, S.len, 49.2, 0.1, 1, 1); panel(g, hi, S, PANEL, 3.9, 28.7, 8.4, 49.2, 0.1, 0); panel(g, hi, S, PALE, 3.9, 23.7, 8.4, 24.9, 0.1, 1.5); panel(g, hi, S, PALE, 3.9, 15.5, 8.4, 20.3, 0.1, 1.5);
  // on the roof: rails, cooling boxes, masts of the telephone companies
  if (hi) { for (const [x, z, w, h, e] of [[350.2, -1003.4, 1.6, 1.7, 1.4], [354.6, -1003, 1.8, 1.9, 1.5], [357.4, -1003.2, 1.1, 1.6, 1.3], [352.5, -1007, 3.4, 1.4, 2.4]] as const) { g.use(M.galvanised); g.bevelBox(x - OX, 54.2 + h / 2, z - OZ, w, h, e, 0.05); } rail(g, [[348.3, 54.2, -1009.5], [348.3, 54.2, -1001.2], [359.1, 54.2, -1001.2], [359.1, 54.2, -1002.6]].map(([x, y, z]) => [x! - OX, y!, z! - OZ] as V3), 1.05, { metal: L.alu, every: 1.9 }); g.use(M.galvanised); for (const [x, z] of [[393.7, -989.4], [394.6, -990.6], [394.6, -993]] as const) { g.cylinder([x - OX, 49.2, z - OZ], [x - OX, 53.4, z - OZ], 0.05, 0.05, 6); g.box(x - OX, 52.4, z - OZ + 0.2, 0.3, 1.7, 0.16); } }
  for (const [x0, z0, x1, z1, h] of [[331, -1014, 338, -1005.5, 1.5], [339.5, -1014, 346, -1005.5, 1.5], [363, -1009, 369, -1005, 1.8]] as const) { g.use(M.galvanised); g.box((x0 + x1) / 2 - OX, 48.35 + h / 2, (z0 + z1) / 2 - OZ, x1 - x0, h, z1 - z0, 'y'); }
}

/** Slanting front: glass storeys, names, terrace (tables, umbrellas and palms: shared/landmark-tables.ts), canopy over the pavement, round corner at Victoria Street. */
function slant(g: Geo, hi: boolean): void {
  const p = W(EAST(hi ? 12 : 5)), f = SLANT, q = PODSIDE, sw = (m: number, prof: [number, number][]) => { g.use(m); sweep(g, p, false, prof, 0, true); };
  sw(PANEL, [[0, 6.28], [0.26, 6.28], [0.26, 7.15], [0, 7.2]]); for (const v of hi ? [8.6, 9.75, 10.9, 12.05, 13.1] : [9.4, 11.6]) sw(L.alu, [[0, v], [0.11, v], [0.11, v + 0.1], [0, v + 0.1]]); sw(PALE, [[0, 13.95], [0.2, 13.95], [0.2, 16.05], [0, 16.05], [-0.25, 16.05], [-0.25, 15.6]]);
  { const S = new PathSheet(p), n = Math.round(S.len / (hi ? 1.7 : 7)); g.use(CANOPY); for (let i = 0; i < n; i++) g.quad2(S.p((S.len * i) / n, 16.05, 0.08), S.p((S.len * (i + 1)) / n, 16.05, 0.08), S.p((S.len * (i + 1)) / n, 17.05, 0.08), S.p((S.len * i) / n, 17.05, 0.08)); if (hi) { g.use(L.alu); for (let i = 0; i <= n; i++) beam(g, S.p((S.len * i) / n, 16, 0.1), S.p((S.len * i) / n, 17.1, 0.1), 0.04, 0.04, [0, 0, 1], false); } }
  name(g, hi, f, 'geo', 'DMZ', 9.6, 12.25, 1.15, INK.sky, { center: true, d: 0.13, depth: 0.05, track: 0.22, sx: 1.25 }); name(g, hi, f, 'light', 'WINNERS', 11.4, 9.75, 1.5, INK.white, { center: true, d: 0.55, track: 0.2, sx: 1.1 }); if (hi) rods(g, f, 5, 17.8, [9.55, 9.72], 0.55, 0.05);
  { const w = name(g, hi, f, 'black', "JACK ASTOR'S", 8.9, 14.55, 1.2, INK.red, { d: 0.32, depth: 0.14, sx: 0.8 }); if (hi) letters(g, f, 'sans', 'Bar and Grill', 9.4 + w, 14.75, 0.6, { d: 0.24, depth: 0.05, face: INK.white, side: CASE }); }
  name(g, hi, q, 'geo', 'be great.', 0.7, 11.95, 0.72, INK.green, { d: 0.2, depth: 0.03, track: 0.06 }); if (hi) letters(g, q, 'black', 'DMZ', 1.2, 14.55, 0.85, { d: 0.22, depth: 0.06, face: INK.sky, side: CASE });
  // canopy: glass on steel arms, hung from the wall
  const A = 0.4, B = 18.4; g.use(CANOPY); g.quad2(f.p(A, 4.75, 0.1), f.p(B, 4.75, 0.1), f.p(B, 4.4, 1.85), f.p(A, 4.4, 1.85)); g.use(L.alu); beam(g, f.p(A, 4.38, 1.87), f.p(B, 4.38, 1.87), 0.1, 0.15); beam(g, f.p(A, 4.73, 0.1), f.p(B, 4.73, 0.1), 0.1, 0.15); for (let i = 0; i <= 6; i++) { const u = A + ((B - A) * i) / 6; beam(g, f.p(u, 4.7, 0.08), f.p(u, 4.36, 1.9), 0.07, 0.13, [0, 1, 0], false); beam(g, f.p(u, 6.7, 0.24), f.p(u, 4.46, 1.6), 0.05, 0.05, [0, 1, 0], false); }
  // terrace; round the column a bar under a ring of dark glass on posts
  { const x = 389.35 - OX, z = -989 - OZ, n = hi ? 24 : 10; g.use(RING); g.lathe(x, z, [[1.1, 20.55], [3.25, 20.25], [3.3, 20.3], [3.3, 20.95], [3.2, 21], [1.1, 21.15]], n); if (hi) { g.use(L.alu); for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 + 0.2, X = x + Math.cos(a) * 3.05, Z = z + Math.sin(a) * 3.05; g.cylinder([X, 15.9, Z], [X, 20.35, Z], 0.05, 0.05, 6, false); } g.use(HOOD); g.lathe(x, z, [[2.3, 15.9], [2.3, 17], [2.45, 17.02], [2.45, 17.08], [1.1, 17.08]], n); } }
}

/** Boards for light and rays, filled while the model is built and known before it. */
const BOARDS: ScreenPanel[] = [];
/** What the facade shader draws: glass with rooms behind it, plain walls at the back. */
function records() {
  const grey: [number, number, number] = [126, 128, 129], glass: [number, number, number] = [58, 92, 104], trim: [number, number, number] = [160, 164, 166], big = { wall: grey, glass, trim, use: 3, seed: 11 }, w = WEST(6).slice(2);
  return [
    rec([315, -1067, ...w, 328, -1067], 7.2, 16.9, FacadeStyle.ModernPodium, { ...big, floorH: 4.6, bayW: 3.6, tier: 1 }),
    rec([317.7, -1010.4, 329, -1003.3, 329, -1016, 327.8, -1016.1], 16.9, 49.2, FacadeStyle.Blank, { ...big, wall: [66, 68, 71], tier: 1 }),
    rec([329, -1002.45, 359.5, -1002.35, 359.5, -1022.1, 361, -1022.1, 361.1, -1033.3, 351.4, -1033.3, 351.3, -1017.8, 327.9, -1018, 327.8, -1016.1, 329, -1016], 7.6, 49.2, FacadeStyle.ModernPodium, { ...big, floorH: 4.6, bayW: 3.2, tier: 1 }),
    rec([359.5, -1002.4, 369.9, -1002.4, 388.3, -989.5, 389.4, -988.9, 400.4, -988.9, 400.5, -999.1, 394.5, -999.1, 394.6, -1021.9, 359.5, -1022], 10.4, 49.2, FacadeStyle.ModernPodium, { ...big, floorH: 4.7, bayW: 3.4, tier: 1 }),
    rec([349.1, -1002.3, 349.1, -1000.3, 359.5, -1000.2, 359.5, -1002.3], 6.2, 12.3, FacadeStyle.ModernPodium, { ...big, floorH: 5.6, bayW: 5, tier: 1 }),
    rec([...EAST(6), 389.4, -988.9, 388.3, -989.5, 369.9, -1002.4, 359.5, -1002.4], 7, 15.9, FacadeStyle.ModernPodium, { ...big, floorH: 4.55, bayW: 3.4, tier: 1 }),
    rec([352.4, -1066.5, 328.1, -1066.9, 328, -1018, 351.3, -1017.8, 351.4, -1033.3, 361.1, -1033.3, 361, -1022.1, 394.6, -1021.9, 394.5, -999.1, 400.5, -999.1, 401.1, -1106.6, 382.7, -1106.7, 382.7, -1110.6, 367.1, -1110.7, 367.1, -1107.9, 353.2, -1108, 353.3, -1089.1, 352.6, -1089.1], 6.3, 32.4, FacadeStyle.ModernPodium, { ...big, wall: [150, 152, 153], floorH: 6.5, bayW: 7.6, tier: 1 }),
    rec([352.8, -1108, 352.4, -1066.5, 353.4, -1033.3, 361.1, -1033.3, 361, -1022.1, 394.6, -1021.9, 394.5, -999.1, 400.5, -999.1, 401.1, -1106.6, 382.7, -1106.7, 382.7, -1110.6, 367.1, -1110.7, 367.1, -1107.9], 32.4, 36.65, FacadeStyle.Blank, { ...big, wall: [158, 160, 161], tier: 1 }),
    rec([350.3, -1033.3, 350.3, -1013.3, 361, -1013.3, 361, -1033.3], 49.2, 54.2, FacadeStyle.Mechanical, { ...big, wall: [120, 122, 124], tier: 2 }),
  ];
}
function build() {
  const hi = new Geo(), lo = new Geo(); for (const [g, h] of [[hi, true], [lo, false]] as const) { corner(g, h); main(g, h); lamps(g, h); upper(g, h); slant(g, h); }
  return {
    geo: clean(hi), far: clean(lo), buildings: records(), solid: [ringCircle(328.55, -1002.2, 1.05, 10)],
    lights: [{ pos: [318 - OX, 4.2, -1003 - OZ] as V3, color: [1, 0.88, 0.72] as [number, number, number], intensity: 26, range: 13, dir: [-0.5, -0.8, 0.5] as V3, cone: 1.3 }, { pos: [335.5 - OX, 4.1, -1001.2 - OZ] as V3, color: [1, 0.84, 0.62] as [number, number, number], intensity: 34, range: 14, dir: [0, -0.95, 0.3] as V3, cone: 1.35 }, { pos: [377 - OX, 4.3, -989.3 - OZ] as V3, color: [1, 0.9, 0.75] as [number, number, number], intensity: 30, range: 14, dir: [0.2, -0.95, 0.25] as V3, cone: 1.35 }],
  };
}
/** The bent wall as four flat boards, the banners as they hang. */
export const TENOR_PANELS: ScreenPanel[] = (() => { upper(new Geo(), false); return [...wrapPanels(LEDS, LED0, LED1, LED_LIST, 4), ...BOARDS]; })();
export const tenor: LandmarkDef = {
  id: 'tenor', name: 'The Tenor, 10 Dundas East', blurb: 'Shops, twenty-four cinemas and lecture halls behind a bent wall of lamps and four building-high banners: the north side of Yonge–Dundas Square since 2008.',
  x: OX, z: OZ, yaw: 0, clear: [], view: lookFrom(343, -934, 352, -1000), build,
};
