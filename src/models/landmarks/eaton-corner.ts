/**
 * South-west corner of Yonge and Dundas: the entrance drum of the Eaton Centre under a folded wall of lamps on its white lattice tower,
 * H&M's wing, the bank in its black frame, the white screen with the two red squares, and the glass boxes of the north block along
 * Yonge Street. Behind them the white-banded tower at 1 Dundas Street West. Ground floors with their shops: square-plan.ts.
 */
import { Geo, type V2, type V3 } from '../../core/geo.ts';
import { defineMaterial } from '../../core/materials.ts';
import type { ScreenPanel } from '../../world/screens.ts';
import { D2R, Face, beam, boss, circle, clean, doors, lookFrom, rail, rect, reveal, sheet, shift, slab, sweep } from './kit.ts';
import { letters, lettersWidth, peaks } from './letters.ts';
import { FacadeStyle, PANES, rec } from './facade.ts';
import { GL, L, M } from './mats.ts';
import { AZURE_BOX, CASE, INK, PathSheet, box, fit, ledWall, lit, name, paint, prism, wrapPanels } from './signage.ts';
import { DRUM, ONE_DUNDAS_RING } from './square-plan.ts';
import type { LandmarkDef } from './types.ts';

const OX = 284, OZ = -940, W = (r: readonly number[]): number[] => shift([...r], -OX, -OZ), wall = (ax: number, az: number, bx: number, bz: number): Face => Face.from(ax - OX, az - OZ, bx - OX, bz - OZ), P = (x: number, y: number, z: number): V3 => [x - OX, y, z - OZ];
const WHITE = defineMaterial('lm.ec.white', { color: [0.79, 0.8, 0.8], rough: 0.42 }), CREAM = defineMaterial('lm.ec.cream', { color: [0.72, 0.69, 0.62], rough: 0.6 }), JOINT = defineMaterial('lm.ec.joint', { color: [0.46, 0.47, 0.48], rough: 0.7 }), POST = defineMaterial('lm.ec.post', { color: [0.83, 0.84, 0.83], rough: 0.42, coat: 0.2 });
const GUARD = defineMaterial('lm.ec.guard', { color: [0.42, 0.52, 0.49], rough: 0.12, noSnow: true }), FIN = defineMaterial('lm.ec.fin', { color: [0.68, 0.69, 0.69], rough: 0.4, metal: 0.55 }), FILM = defineMaterial('lm.ec.film', { color: [0.025, 0.09, 0.28], rough: 0.07, glass: true, noSnow: true }), REDFACE = lit('uniqlo', [0.72, 0.03, 0.035], 0.9), DISC = lit('bmo', [0.7, 0.05, 0.07], 1.2), METRO = paint('metro', [0.62, 0.03, 0.04], 0.35), YELLOW = lit('ec.line1', [0.95, 0.72, 0.05], 1);

const arc = (cx: number, cz: number, r: number, a0: number, a1: number, n: number): number[] => { const o: number[] = []; for (let i = 0; i <= n; i++) { const a = (a0 + ((a1 - a0) * i) / n) * D2R; o.push(cx + Math.cos(a) * r, cz + Math.sin(a) * r); } return o; };
/** Front half of the drum, south to north. */
const bow = (r: number, n: number, half = 66): number[] => arc(DRUM.x, DRUM.z, r, half, -half, n);
/** The folded wall of lamps: two faces and a narrow one between them. */
const FOLD = [285.4, -934.8, 291.35, -947.1, 291.35, -948.8, 285.7, -961], LED0 = 15.05, LED1 = 43.8, LED_LIST = 14;
/** Board on H&M's wing. */
const WING = { z0: -957.3, z1: -966.7, x: 286.06, y0: 5.85, y1: 10.5, list: 44 };
/** Glass boxes on Yonge Street: from–to, both with the white base below. */
const BOXES: [number, number][] = [[-816.7, -843.4], [-857.9, -895], [-900.4, -916.4]];
const E = wall(294.5, -816.7, 294.5, -918.6), SCREEN = wall(293.9, -919.4, 284.3, -928.35), WINGE = wall(285.9, -956.3, 285.9, -970.7), WINGN = wall(283.9, -972.7, 244.5, -972.7), SIDE = wall(285.9, -930, 285.9, -938.9);

/** Entrance drum: glass bow with its slanting tubes, black band with the name, cream drum on top; doors and the subway's sign below. */
function drum(g: Geo, hi: boolean): void {
  const n = hi ? 22 : 8, sw = (m: number, r: number, prof: [number, number][]) => { g.use(m); sweep(g, W(bow(r, n)), false, prof, 0, true); }, B = new PathSheet(W(bow(10.12, 28)));
  sw(WHITE, 9.3, [[0, 4.5], [1, 4.5], [1.08, 4.56], [1.08, 4.86], [0.8, 4.9], [0, 4.9]]); sw(GUARD, 10.05, [[0, 6.05], [0.22, 6.05], [0.22, 7.12], [0, 7.12]]); sw(L.alu, 10.05, [[0.2, 7.12], [0.3, 7.12], [0.3, 7.2], [0, 7.2]]); sw(WHITE, 10.05, [[0, 10.02], [0.14, 10.02], [0.14, 10.42], [0, 10.42]]);
  sw(CASE, 10.02, [[0, 10.42], [0.26, 10.42], [0.26, 12.45], [0, 12.45]]); sw(CREAM, 10.02, [[0, 12.45], [0.1, 12.45], [0.1, 14.1], [0.18, 14.16], [0.18, 14.4], [-0.6, 14.4]]); g.use(M.galvanised); g.cap(W(bow(9.6, n, 90)), 14.35);
  const s = new PathSheet(W(bow(10.29, 28))), m = s.len / 2, w = name(g, hi, s, 'slab', 'CF', m - 8.1, 11.02, 0.95, INK.white, { d: 0.01, depth: 0.06 }); fit(g, hi, s, 'geo', 'Toronto Eaton Centre', m - 7.75 + w, m + 8.2, 11.02, 0.95, INK.white, { d: 0.01, depth: 0.06, sx: 1.1 });
  if (hi) { // mullions, and the tubes one sees through the glass
    g.use(L.alu); for (let i = 0; i <= 18; i++) { const u = (B.len * i) / 18; for (const [a, b] of [[4.9, 6.05], [7.2, 10.05]] as const) beam(g, B.p(u, a, 0.02), B.p(u, b, 0.02), 0.06, 0.09, [0, 0, 1], false); } for (const v of [8.6]) { g.use(L.alu); sweep(g, W(bow(10.14, n)), false, [[0, v], [0.05, v], [0.05, v + 0.06], [0, v + 0.06]], 0, false); }
    g.use(POST); for (let i = 0; i < 6; i++) { const u = B.len * (0.08 + i * 0.168), v = u + B.len * 0.084; beam(g, B.p(u, 7.2, 0.06), B.p(v, 10, 0.06), 0.17, 0.1, [0, 1, 0], false); beam(g, B.p(v, 10, 0.06), B.p(u + B.len * 0.168, 7.2, 0.06), 0.17, 0.1, [0, 1, 0], false); }
    // three pairs of doors
    for (const k of [1, 2, 3, 4]) { const q = arc(DRUM.x, DRUM.z, 9.3, 64.5, -64.5, 6), f = wall(q[k * 2]!, q[k * 2 + 1]!, q[k * 2 + 2]!, q[k * 2 + 3]!); doors(g, f, 0.35, f.len - 0.35, 2.55, 3, { frame: L.alu, glass: GL.lobby, pull: L.alu, d: 0.06, rail: 0.07 }); g.use(WHITE); slab(g, f, 0, 2.55, f.len, 2.85, 0.02, 0.16); }
  }
  // subway sign over the doors
  const f = wall(291.75, -945.2, 291.75, -950.6); box(g, hi, f, 0, 3.55, 5.4, 4.3, -0.12, 0.12, INK.black); if (hi) { g.use(METRO); boss(g, f, circle(0.55, 3.93, 0.27, 16), 0.09, 0.115); g.use(INK.white); g.quad(f.p(0.35, 3.89, 0.12), f.p(0.75, 3.89, 0.12), f.p(0.75, 3.97, 0.12), f.p(0.35, 3.97, 0.12)); letters(g, f, 'sans', 'TMU', 1.1, 3.75, 0.36, { d: 0.1, depth: 0.01, face: INK.white }); g.use(YELLOW); boss(g, f, circle(2.6, 3.93, 0.24, 16), 0.09, 0.115); letters(g, f, 'sans', '1', 2.6, 3.8, 0.27, { d: 0.12, center: true, face: INK.black }); letters(g, f, 'sans', 'Eaton Centre', 3.05, 3.82, 0.24, { d: 0.1, depth: 0.01, face: INK.white, sx: 0.94 }); for (const u of [0.4, 5]) { g.use(CASE); beam(g, f.p(u, 4.3, 0), f.p(u, 4.6, 0), 0.05, 0.05, [0, 0, 1], false); } }
}

/** White lattice tower with the folded board. */
function media(g: Geo, hi: boolean): void {
  ledWall(g, hi, W(FOLD), LED0, LED1, LED_LIST, 0.7, 0.2); const A = [287, -939.9] as const, B = [289, -944.1] as const, C = [289, -952] as const, D = [287, -956.8] as const, Q = [277.4, -948.3] as const, T = (p: readonly [number, number], y: number): V3 => P(p[0], y, p[1]), b = (a: V3, c: V3, r = 0.13) => beam(g, a, c, r * 2, r * 2, [0, 1, 0], false);
  g.use(POST); for (const [p, y] of [[A, 57.6], [B, 53], [C, 53], [D, 57.6], [Q, 58.5]] as const) if (hi) g.cylinder(T(p, 11.6), T(p, y), 0.27, 0.24, 8); else beam(g, T(p, 11.6), T(p, y), 0.44, 0.44, [0, 0, 1], false);
  const levels = hi ? [14.7, 20, 25.5, 31, 36.5, 42, 46.6, 49.8, 52.6] : [46.6, 52.6]; for (const [k, y] of levels.entries()) { const loop = [A, B, C, D, Q]; loop.forEach((p, i) => b(T(p, y), T(loop[(i + 1) % 5]!, y))); if (!hi) continue; const z = levels[k + 1]; if (!z) continue; loop.forEach((p, i) => { const q = loop[(i + 1) % 5]!; b(T((i + k) % 2 ? p : q, y), T((i + k) % 2 ? q : p, z), 0.09); }); }
  for (const [p, q] of [[A, B], [D, C], [A, Q], [D, Q]] as const) b(T(p, 57.4), T(q, 52.8), 0.11);
  if (hi) { // arms that hold the board, and a catwalk with its rail behind the upper edge
    g.use(POST); const f: [number, number][] = [[285.9, -936.3], [288.2, -941], [290.4, -945.6], [290.5, -950.4], [288.4, -954.8], [286.2, -959.6]]; for (const y of [17, 25.5, 34, 42]) f.forEach((p, i) => b(T(p, y), T(i < 2 ? A : i === 2 ? B : i === 3 ? C : D, y), 0.1)); g.use(M.galvanised); prism(g, W([285, -936.2, 290.2, -947, 290.2, -949, 285.2, -959.8, 284.4, -959.4, 289.2, -948.8, 289.2, -947.2, 284.2, -936.6]), 42.95, 43.05); rail(g, [P(284.3, 43.05, -936.6), P(289.2, 43.05, -947.2), P(289.2, 43.05, -948.8), P(284.5, 43.05, -959.4)], 1.9, { every: 2, metal: POST });
    g.use(M.galvanised); g.box(289 - OX, 48.6, -948 - OZ, 1.5, 0.14, 7.6); g.use(POST); rail(g, [P(289.7, 48.7, -944.3), P(289.7, 48.7, -951.8)], 1.1, { every: 1.5, metal: POST }); }
}

/** Low buildings left and right of the drum: H&M's white wing with its board, the glass link to the bank. */
function wings(g: Geo, hi: boolean): void {
  const r = W([244.5, -972.7, 244, -971.1, 261.9, -953.4, 262, -947.4, 250.8, -936.6, 250.4, -928.4, 284.5, -928.4, 285.9, -930, 285.9, -970, ...arc(283.2, -970, 2.7, 0, -90, hi ? 6 : 2)]), front = r.slice(14), N = WINGN, e = WINGE, s = SIDE; g.use(WHITE); g.extrude(r, 4.74, 11.4, { top: false, bottom: true }); g.use(M.galvanised); g.cap(r, 11.4); g.use(WHITE); sweep(g, front, false, [[0, 11.05], [0.28, 11.1], [0.28, 11.95], [-0.5, 11.95], [-0.5, 11.35]], 0, true); sweep(g, front, false, [[0, 4.74], [0.2, 4.74], [0.2, 5.05], [0, 5.1]], 0, true);
  if (hi) { g.use(JOINT); for (const v of [7.4, 9.3]) for (const f of [N, e]) g.quad(f.p(f === N ? 0.8 : 1, v - 0.012, 0.005), f.p(f.len - 0.6, v - 0.012, 0.005), f.p(f.len - 0.6, v + 0.012, 0.005), f.p(f === N ? 0.8 : 1, v + 0.012, 0.005)); for (let u = 2; u < 39; u += 2.4) g.quad(N.p(u - 0.012, 5.1, 0.005), N.p(u + 0.012, 5.1, 0.005), N.p(u + 0.012, 11.05, 0.005), N.p(u - 0.012, 11.05, 0.005)); }
  // glazing between white piers, south of the drum and on Dundas Street
  const bays = (f: Face, u0: number, u1: number, k: number) => { for (let i = 0; i < k; i++) { const a = u0 + ((u1 - u0) * i) / k + 0.3, b = u0 + ((u1 - u0) * (i + 1)) / k - 0.3, q = rect(a, 6.2, b, 10.4); g.use(GL.cool); if (!hi) { sheet(g, f, q, [], 0.02); continue; } g.use(L.panelGrey); boss(g, f, rect(a - 0.12, 6.08, b + 0.12, 10.52), 0, 0.12, [q]); reveal(g, f, q, 0.12, 0.02); g.use(GL.cool); sheet(g, f, q, [], 0.02); g.use(L.alu); const m = Math.max(1, Math.round((b - a) / 1.5)); for (let j = 1; j < m; j++) slab(g, f, a + ((b - a) * j) / m - 0.03, 6.2, a + ((b - a) * j) / m + 0.03, 10.4, 0.02, 0.1, 'tb'); slab(g, f, a, 8.9, b, 8.96, 0.02, 0.09, 'lr'); } };
  bays(s, 0.2, 8.4, 2); bays(N, 20.4, 38.6, 5);
  { const { z0, z1, x, y0, y1, list } = WING; ledWall(g, hi, [x + 0.28 - OX, z0 - OZ, x + 0.28 - OX, z1 - OZ], y0, y1, list, 0.26, 0.1); } if (hi) { fit(g, hi, N, 'black', 'H&M', 6.2, 10.2, 7, 2, INK.red, { d: 0.02 }); fit(g, hi, N, 'geo', 'CF Toronto Eaton Centre', 21, 38, 5.2, 0.62, INK.black, { d: 0.22 }); }
  // red letters on the roof of the wing
  const q = wall(285.3, -966.6, 285.3, -970.2); fit(g, hi, q, 'black', 'H&M', 0, 3.4, 13, 1.7, INK.red, { d: 0, depth: 0.18 }); if (hi) { g.use(POST); for (const u of [0.4, 1.7, 3]) { beam(g, q.p(u, 11.9, 0), q.p(u, 14.4, -0.02), 0.07, 0.07, [0, 0, 1], false); beam(g, q.p(u, 13.7, -0.05), q.p(u, 11.6, -1.4), 0.05, 0.05, [0, 1, 0], false); } beam(g, q.p(0, 13, -0.06), q.p(3.4, 13, -0.06), 0.07, 0.07, [0, 1, 0], false); }
  // glass roof of the hall behind, machines
  g.use(GL.cool); const a = [261.4, -946.8], b = [251, -936.4], c = [268.6, -918.8], d = [279.2, -929.2], m0 = [256.2, -941.6], m1 = [273.9, -924], v = (p: number[], y: number): V3 => P(p[0]!, y, p[1]!); g.quad2(v(a, 14.9), v(d, 14.9), v(m1, 21.4), v(m0, 21.4)); g.quad2(v(b, 14.9), v(m0, 21.4), v(m1, 21.4), v(c, 14.9)); g.use(WHITE); prism(g, W([...a, ...b, ...c, ...d]), 11.3, 14.95, false, false); g.use(L.panelGrey); g.face3(v(b, 14.9), v(a, 14.9), v(m0, 21.4)); g.face3(v(d, 14.9), v(c, 14.9), v(m1, 21.4));
  if (hi) { g.use(POST); for (let i = 0; i <= 8; i++) { const t = i / 8, L3 = (p: number[], q2: number[], y: number): V3 => P(p[0]! + (q2[0]! - p[0]!) * t, y, p[1]! + (q2[1]! - p[1]!) * t); beam(g, L3(a, d, 14.95), L3(m0, m1, 21.45), 0.12, 0.12, [0, 1, 0], false); beam(g, L3(b, c, 14.95), L3(m0, m1, 21.45), 0.12, 0.12, [0, 1, 0], false); } beam(g, v(m0, 21.45), v(m1, 21.45), 0.2, 0.2, [0, 1, 0], false); }
  g.use(M.galvanised); for (const [x, z, w, h, t] of [[276, -966, 6, 2.2, 4], [267, -963, 5, 1.8, 7], [279, -960.6, 2.6, 1.5, 2.6]] as const) g.box(x - OX, 11.4 + h / 2, z - OZ, w, h, t, 'y');
}

/** The bank's two storeys of blue film in a black frame that runs round the slanting corner. */
function bank(g: Geo, hi: boolean): void {
  const path = W([294.5, -913.8, 294.5, -918.6, 292.9, -920.3, 284.4, -928.4]), s = new PathSheet(path), T = 0.62, R = 1.1, y1 = 9.95, FR = INK.black, end = s.len, d = 0.34; g.use(FILM); for (const [a, b] of [[0.2, 4.8], [4.8, 7.13], [7.13, end - 0.15]] as const) { const k = hi ? Math.max(1, Math.round((b - a) / 1.55)) : 1; for (let i = 0; i < k; i++) { const u = a + ((b - a) * i) / k, w = a + ((b - a) * (i + 1)) / k; g.use(FILM); g.quad2(s.p(u, 5.1, 0.06), s.p(w, 5.1, 0.06), s.p(w, y1 - T + 0.1, 0.06), s.p(u, y1 - T + 0.1, 0.06)); if (hi) { g.use(CASE); beam(g, s.p(u, 5.1, 0.1), s.p(u, y1 - T, 0.1), 0.07, 0.1, [0, 0, 1], false); } } }
  g.use(CASE); if (hi) for (const v of [5.12, 7.2]) for (const [a, b] of [[0.2, 4.8], [4.8, 7.13], [7.13, end - 0.15]] as const) beam(g, s.p(a, v, 0.1), s.p(b, v, 0.1), 0.1, 0.09, [0, 1, 0], false);
  // frame: up one side, over the top with round corners, down the other
  const n = hi ? 6 : 2, edge: [number, number, number, number][] = [[0, 0.15, T, 0.15]]; for (let i = 0; i <= n; i++) { const a = (i / n) * (Math.PI / 2); edge.push([R - Math.cos(a) * R, y1 - R + Math.sin(a) * R, T + R - Math.cos(a) * R, y1 - T - R + Math.sin(a) * R]); } for (const u of [4.8, 7.13]) edge.push([u, y1, u, y1 - T]); for (let i = n; i >= 0; i--) { const a = (i / n) * (Math.PI / 2); edge.push([end - R + Math.cos(a) * R, y1 - R + Math.sin(a) * R, end - T - R + Math.cos(a) * R, y1 - T - R + Math.sin(a) * R]); } edge.push([end, 0.15, end - T, 0.15]);
  g.use(FR); for (let i = 0; i + 1 < edge.length; i++) { const [a, b, c, e] = edge[i]!, [a2, b2, c2, e2] = edge[i + 1]!; g.quad2(s.p(a, b, d), s.p(c, e, d), s.p(c2, e2, d), s.p(a2, b2, d)); g.quad2(s.p(a, b, -0.1), s.p(a, b, d), s.p(a2, b2, d), s.p(a2, b2, -0.1)); g.quad2(s.p(c, e, d), s.p(c, e, 0), s.p(c2, e2, 0), s.p(c2, e2, d)); }
  for (const u of [1.5, 9.4]) { const w = name(g, hi, s, 'roman', 'BMO', u, 8.3, 0.62, INK.white, { d: 0.14, depth: 0.05 }), c = u + w + 0.62; g.use(DISC); const D3 = (r: number, a: number): V3 => s.p(c + Math.cos(a) * r, 8.62 + Math.sin(a) * r, 0.2), k = hi ? 18 : 8; for (let i = 0; i < k; i++) g.face3(D3(0, 0), D3(0.5, (i / k) * 2 * Math.PI), D3(0.5, ((i + 1) / k) * 2 * Math.PI)); if (hi) peaks(g, INK.white, (x, y) => s.p(c + x * 0.5, 8.62 + y * 0.5, 0.21)); }
}

/** White folded screen with the two red squares. */
function screen(g: Geo, hi: boolean): void {
  const f = SCREEN, y0 = 10.6, y1 = 33.5, T = 1.25, a = 1.65, b = f.len - 1.65, u0 = 16.3, u1 = 31.8, q = rect(a, u0, b, u1); g.use(WHITE);
  sheet(g, f, rect(0, y0, f.len, y1), [q], 0); reveal(g, f, q, 0, -0.38); sheet(g, f, q, [], -0.38); const k = f.back(-T); g.quad(k.p(0, y0, 0), k.p(0, y1, 0), k.p(f.len, y1, 0), k.p(f.len, y0, 0)); g.quad(k.p(f.len, y0, 0), k.p(f.len, y1, 0), f.p(f.len, y1), f.p(f.len, y0)); g.quad(f.p(0, y1), f.p(f.len, y1), k.p(f.len, y1), k.p(0, y1)); g.quad(k.p(0, y0), k.p(f.len, y0), f.p(f.len, y0), f.p(0, y0));
  // its return along Yonge Street
  const r = wall(293.9, -916.4, 293.9, -919.4); g.use(WHITE); slab(g, r, 0, y0, r.len, y1, -T, 0); if (hi) { g.use(JOINT); for (const u of [3.5, 6.35, 9.2]) for (const [c, d, e] of [[y0, u0, 0.004], [u0, u1, -0.376], [u1, y1, 0.004]] as const) g.quad(f.p(u - 0.012, c, e), f.p(u + 0.012, c, e), f.p(u + 0.012, d, e), f.p(u - 0.012, d, e)); for (let v = 19.4; v < 31; v += 3.1) g.quad(f.p(a, v - 0.012, -0.376), f.p(b, v - 0.012, -0.376), f.p(b, v + 0.012, -0.376), f.p(a, v + 0.012, -0.376)); for (const v of [12.8, 14.6]) g.quad(f.p(0, v - 0.012, 0.004), f.p(f.len, v - 0.012, 0.004), f.p(f.len, v + 0.012, 0.004), f.p(0, v + 0.012, 0.004)); }
  const S = 2.35, v = 25.6; for (const u of [3.3, 6.35]) box(g, hi, f, u, v, u + S, v + S, -0.36, -0.12, REDFACE, REDFACE, 0.02); if (!hi) return; const o = { d: -0.14, depth: 0.03 }; fit(g, hi, f, 'black', 'UNI', 6.75, 8.3, v + 1.33, 0.62, INK.white, o); fit(g, hi, f, 'black', 'QLO', 6.75, 8.3, v + 0.42, 0.62, INK.white, o);
  // the same name in katakana, stroke by stroke
  g.use(INK.white); const st = (x: number, y: number, c: number, d: number) => slab(g, f, 3.3 + x, v + y, 3.3 + c, v + d, -0.15, -0.11); st(0.42, 1.8, 0.95, 1.93); st(0.82, 1.4, 0.95, 1.8); st(0.32, 1.28, 1.1, 1.41); st(1.36, 1.78, 1.9, 1.91); st(1.28, 1.28, 2, 1.41); st(0.45, 0.8, 1.02, 0.93); st(0.89, 0.42, 1.02, 0.8); st(0.55, 0.36, 0.89, 0.49); st(0.42, 0.62, 0.55, 0.93); st(1.32, 0.36, 1.94, 0.49); st(1.32, 0.82, 1.94, 0.95); st(1.32, 0.49, 1.45, 0.82); st(1.81, 0.49, 1.94, 0.82);
}

/** Yonge Street: white base with the shop signs, glass boxes with fins, the set-back storey with its round corner and the bank's sign on top. */
function block(g: Geo, hi: boolean): void {
  const at = (z: number) => -816.7 - z; for (const [z0, z1] of BOXES) { const a = at(z0), b = at(z1), last = z1 === -916.4, y0 = last ? 9.95 : 5.1; g.use(WHITE); slab(g, E, a || -0.012, y0, last ? at(-918.6) : b, 17.2, -4.2, -0.02); slab(g, E, a, 16.75, b, 17.35, -0.1, 0.16);
    const F = E.sub(a, b, 17.3), n = Math.round(F.len / (hi ? 1.55 : 6.2)); g.use(FIN); for (let i = 0; i <= n; i++) { const u = (F.len * i) / n; slab(g, F, Math.max(0, u - 0.04), 0, Math.min(F.len, u + 0.04), 16, 0, 0.36, 'b'); } if (hi) for (const v of [5.25, 10.6]) slab(g, F, 0, v, F.len, v + 0.12, 0, 0.16, 'lr'); slab(g, F, 0, 15.85, F.len, 16.15, -0.3, 0.42);
    if (hi) { g.use(JOINT); for (const v of [y0 + 1.4, 9.95 + 1.4, 14.6]) g.quad(E.p(a, v - 0.012, -0.014), E.p(b, v - 0.012, -0.014), E.p(b, v + 0.012, -0.014), E.p(a, v + 0.012, -0.014)); } }
  // tall windows in the base where the stores have opened it to the street
  const show = (u0: number, u1: number, v0: number, v1: number, k: number) => { const q = rect(u0, v0, u1, v1); g.use(L.frameDark); boss(g, E, rect(u0 - 0.16, v0 - 0.16, u1 + 0.16, v1 + 0.16), -0.02, 0.14, [q]); if (hi) reveal(g, E, q, 0.14, 0.01); g.use(GL.lobby); sheet(g, E, q, [], 0.01); if (!hi) return; g.use(L.frameDark); for (let i = 1; i < k; i++) { const u = u0 + ((u1 - u0) * i) / k; slab(g, E, u - 0.035, v0, u + 0.035, v1, 0.01, 0.1, 'tb'); } slab(g, E, u0, (v0 + v1) / 2 - 0.04, u1, (v0 + v1) / 2 + 0.04, 0.01, 0.09, 'lr'); };
  show(8.4, 26.6, 6.6, 12.6, 9); show(42, 62, 6.6, 14.4, 10); show(82.2, 93.8, 11.2, 15.4, 6); fit(g, hi, E, 'geo', 'EATALY', 12.2, 22.8, 13.5, 1.7, INK.red, { d: -0.02, depth: 0.14, track: 0.06 }); fit(g, hi, E, 'light', 'SIMONS', 64.5, 76.5, 9.2, 1.9, INK.black, { d: -0.02, depth: 0.14, track: 0.18 }); fit(g, hi, E, 'geo', 'CF Toronto Eaton Centre', 28.2, 39.8, 5.55, 0.62, INK.white, { d: 0.42, depth: 0.05 });
  // mall entrance between the boxes: doors under a dark canopy
  g.use(CASE); slab(g, E, 27.4, 5.1, 40.6, 6.6, -4, 0.4); slab(g, E, 27.6, 3.5, 40.4, 3.75, 0, 2.2); if (hi) { doors(g, E, 29.4, 38.6, 2.6, 8, { frame: L.alu, glass: GL.lobby, pull: L.alu, d: 0.06, transom: 0, lite: true }); g.use(L.alu); for (const u of [28.4, 34, 39.6]) beam(g, E.p(u, 5.6, 0.4), E.p(u, 3.72, 2.05), 0.05, 0.05, [0, 1, 0], false); g.use(CASE); slab(g, E, 78.6, 5.1, 83.5, 6.4, -4, -0.05); }
  // roof sign of the bank on the round corner: a blue box on a steel frame, a good step back from the edge
  const c = wall(289.1, -917.25, 283.2, -922.85), y = 39.05, w = lettersWidth('roman', 'BMO', 1.6, 0, 1.05), m = w + 1.45, u0 = -0.6, u1 = m + 1.55, v0 = y - 0.62, v1 = y + 2.12, face = rect(u0, v0, u1, v1), k = hi ? 30 : 12;
  g.use(AZURE_BOX); boss(g, c, face, -0.02, 0); g.use(CASE); boss(g, c, face, -0.34, -0.02, [], false); sheet(g, c.back(-0.34), face.map(([u, v]): V2 => [1 - u, v]));
  name(g, hi, c, 'roman', 'BMO', 0, y, 1.6, L.letterWhite, { d: 0.01, depth: 0.12, side: L.panelGrey, sx: 1.05 }); g.use(DISC); boss(g, c, circle(m, y + 0.76, 1.08, k), 0.01, 0.13); if (hi) peaks(g, INK.white, (px, py) => c.p(m + px * 1.08, y + 0.76 + py * 1.08, 0.14));
  if (hi) { g.use(POST); for (let i = 0; i < 5; i++) { const u = u0 + 0.4 + ((u1 - u0 - 0.8) * i) / 4; beam(g, c.p(u, 37.6, -0.42), c.p(u, v1 - 0.2, -0.42), 0.1, 0.1, [0, 0, 1], false); beam(g, c.p(u, v1 - 0.6, -0.42), c.p(u, 37.6, -2.1), 0.08, 0.08, [0, 1, 0], false); } beam(g, c.p(u0, v0 + 0.3, -0.42), c.p(u1, v0 + 0.3, -0.42), 0.1, 0.1, [0, 1, 0], false); beam(g, c.p(u0, v1 - 0.3, -0.42), c.p(u1, v1 - 0.3, -0.42), 0.1, 0.1, [0, 1, 0], false); }
  g.use(M.galvanised); for (const [bx, bz, bw, bh, bd] of [[260, -900, 14, 3, 9], [243, -870, 9, 2.4, 14], [268, -850, 10, 3.2, 8], [215, -906, 26, 7.4, 40]] as const) g.box(bx - OX, 37.7 + bh / 2, bz - OZ, bw, bh, bd, 'y');
}

export const EATON_PANELS: ScreenPanel[] = [...wrapPanels(FOLD.slice(0, 4), LED0, LED1, LED_LIST, 1), ...wrapPanels(FOLD.slice(4), LED0, LED1, LED_LIST, 1), ...wrapPanels([WING.x, WING.z0, WING.x, WING.z1], WING.y0, WING.y1, WING.list, 1)];
function records() {
  const teal: [number, number, number] = [70, 104, 112], grey: [number, number, number] = [150, 152, 152], o = { use: 3, seed: 23, glass: teal, trim: [176, 178, 178] as [number, number, number] }, back = [187.9, -928.4, 190, -876.8, 228.9, -876.8, 228.5, -816.7, 290.4, -816.7, 290.4, -921, ...arc(282.4, -921, 8, 22, 62, 3), 279.5, -928.4];
  return [
    rec(ONE_DUNDAS_RING, 8.6, 114.5, FacadeStyle.ConcreteSlab, { wall: [236, 238, 238], glass: [50, 60, 68], trim: [214, 217, 218], floorH: 3.92, bayW: 3.2, tier: 1, use: 0, seed: 6, skin: { win: [1, 1.05] } }), rec([214.3, -959.4, 214.2, -947.5, 238, -947.4, 238.1, -959.3], 114.5, 122.5, FacadeStyle.Mechanical, { wall: [206, 208, 208], tier: 2, seed: 3 }),
    rec(arc(DRUM.x, DRUM.z, 10.05, 180, -165, 23), 4.8, 10.45, FacadeStyle.GlassCurtain, { ...o, wall: [120, 124, 126], glass: [62, 82, 92], floorH: 5, bayW: 1.5, tier: 1, skin: PANES }),
    rec(back, 5.1, 33.4, FacadeStyle.ModernPodium, { ...o, wall: grey, floorH: 5.5, bayW: 3.6, tier: 1 }), rec(back, 33.4, 37.7, FacadeStyle.GlassCurtain, { ...o, wall: [170, 176, 178], glass: [78, 108, 116], floorH: 4, bayW: 1.5, tier: 1 }),
    ...BOXES.map(([z0, z1], i) => rec([290.4, z0, 294.42, z0, 294.42, i === 2 ? z1 + 3.6 : z1, ...(i === 2 ? [290.6, z1] : [290.4, z1])], 17.2, 33.35, FacadeStyle.GlassCurtain, { ...o, wall: [180, 184, 186], floorH: 5.35, bayW: 1.55, tier: 1, seed: 30 + i })),
  ];
}
function build() {
  const hi = new Geo(), lo = new Geo(); for (const [g, h] of [[hi, true], [lo, false]] as const) { drum(g, h); media(g, h); wings(g, h); bank(g, h); screen(g, h); block(g, h); }
  return { geo: clean(hi), far: clean(lo), buildings: records(), solid: [], lights: [{ pos: P(292, 4.3, -947.9), color: [1, 0.9, 0.76] as [number, number, number], intensity: 30, range: 13, dir: [0.4, -0.9, 0] as V3, cone: 1.35 }, { pos: P(295.6, 3.3, -850.7), color: [1, 0.9, 0.76] as [number, number, number], intensity: 22, range: 11, dir: [0.3, -0.95, 0] as V3, cone: 1.35 }] };
}
export const eatonCorner: LandmarkDef = {
  id: 'eaton-corner', name: 'CF Toronto Eaton Centre, Dundas entrance', blurb: 'The north door of the Eaton Centre: a glass drum under a folded wall of lamps on a white lattice tower, and the white-banded office tower at 1 Dundas Street West behind it.',
  x: OX, z: OZ, yaw: 0, clear: [], view: lookFrom(345, -944, 286, -942), build,
};
