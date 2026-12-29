/**
 * Four Seasons Hotel and Private Residences, 60 Yorkville Avenue at Bay Street (architectsAlliance with Page + Steele / IBI Group, 2012): a tower of 204 metres and one of 95, both of large flat planes of
 * blue-grey glass that part at the corners, where stacks of balconies sit in dark slots, and that rise above the roofs as screens. At their feet a base of dark stone, a glass canopy, and the forecourt by
 * Claude Cormier: a carpet of red and grey setts, a cast-iron fountain twelve metres high and a garden whose paths curl like the petals of a rose, with Linda Covit's wall of cut roses. The glass is
 * drawn by the facade shader, here is what a house of its kind does not have. Outline and heights follow OpenStreetMap and the City's survey, all else photographs (docs/credits/north-yorkville.md).
 */
import { Geo, type V2, type V3 } from '../../core/geo.ts';
import { defineMaterial, Emit, M } from '../../core/materials.ts';
import { FacadeStyle, type BuildingRec } from '../../shared/city-types.ts';

import { flagOnPole } from './dress.ts';
import { rec } from './facade.ts';
import { beam, circle, clean, D2R, doors, Face, lookFrom, rect, reveal, ringRect, sheet, shift, slab, sweep, TAU } from './kit.ts';
import { hash } from './masonry.ts';
import { GL, L } from './mats.ts';
import { canopy } from './openings.ts';
import type { LandmarkDef } from './types.ts';

const OX = 104.5, OZ = -2834, STONE = defineMaterial('lm.fsh.stone', { color: [0.165, 0.17, 0.18], rough: 0.55, tex: 'granite' }), BLACK = defineMaterial('lm.fsh.black', { color: [0.03, 0.032, 0.035], rough: 0.55 }), SCREEN = defineMaterial('lm.fsh.screen', { color: [0.33, 0.42, 0.48], rough: 0.08, glass: true, noSnow: true }), SLOT = defineMaterial('lm.fsh.slot', { color: [1, 0.86, 0.62], rough: 0.4, emissive: [1, 0.8, 0.5], emit: 5, channel: Emit.Night });
const RED = defineMaterial('lm.fsh.iron', { color: [0.36, 0.025, 0.03], rough: 0.28 }), SETT = [[0.6, 0.585, 0.56], [0.72, 0.7, 0.67], [0.2, 0.16, 0.16], [0.36, 0.13, 0.12], [0.47, 0.25, 0.23]].map((color, i) => defineMaterial(`lm.fsh.sett.${i}`, { color: color as V3, rough: 0.85, tex: 'concrete' })), PATH = defineMaterial('lm.fsh.path', { color: [0.68, 0.655, 0.59], rough: 0.9, tex: 'concrete' }), HEDGE = defineMaterial('lm.fsh.hedge', { color: [0.12, 0.19, 0.075], rough: 1, tex: 'grass' }), WATER = defineMaterial('lm.fsh.water', { color: [0.1, 0.16, 0.18], rough: 0.06, glass: true });
/** Tall tower with its lower, wider part; long house to Scollard Street; tower in the east. Main levels: head of the stone base, ledge, roofs. */
const LOW = [-17.6, -25, 17.9, 15.2] as const, HIGH = [-17.1, -15.8, 17.4, 14.7] as const, POD = [-18.3, -50.5, 31.1, -20.2] as const, EAST = [40.9, -44.6, 63.5, -22.2] as const, BASE = 9.2, LEDGE = 79.2, SHAFT = 80.7, ROOF = 196.8, POD_TOP = 35.6, EROOF = 94.8, EBASE = 5.6;
/** The corners of the towers are cut back: along x, along z. */
const CX = 3.1, CZ = 4.4, G = 0.15;
type Box = readonly [number, number, number, number];
const ringOf = ([x0, z0, x1, z1]: Box): number[] => ringRect(x0, z0, x1, z1), inner = ([x0, z0, x1, z1]: Box, d: number): Box => [x0 + d, z0 + d, x1 - d, z1 - d];
/** Outline with a notch at every corner; its walls 1, 5, 9, 13 … are the large planes. */
const notched = ([x0, z0, x1, z1]: Box): number[] => [x0 + CX, z0, x0 + CX, z0 + CZ, x0, z0 + CZ, x0, z1 - CZ, x0 + CX, z1 - CZ, x0 + CX, z1, x1 - CX, z1, x1 - CX, z1 - CZ, x1, z1 - CZ, x1, z0 + CZ, x1 - CX, z0 + CZ, x1 - CX, z0];

/** Balconies in the four slots, one at every floor, with a guard of glass. */
function balconies(g: Geo, hi: boolean, b: Box, y0: number, y1: number, floor: number): void {
  const [x0, z0, x1, z1] = b, every = hi ? 1 : 4; for (let k = 1, y = y0 + floor; y < y1 - 1; k++, y += floor) { if (k % every) continue; for (const [sx, sz] of [[-1, 1], [1, 1], [1, -1], [-1, -1]] as const) { const X = sx < 0 ? x0 + 0.12 : x1 - 0.12, Z = sz < 0 ? z0 + 0.12 : z1 - 0.12, xi = X - sx * (CX - 0.1), zi = Z - sz * (CZ - 0.1), [a, c, d, e] = [Math.min(X, xi), Math.min(Z, zi), Math.max(X, xi), Math.max(Z, zi)]; g.use(L.panelGrey); if (!hi) { g.quad([a, y, e], [d, y, e], [d, y, c], [a, y, c]); continue; } g.box((a + d) / 2, y - 0.1, (c + e) / 2, d - a, 0.2, e - c, (sx < 0 ? 'x' : 'X') + (sz < 0 ? 'z' : 'Z')); g.use(GL.rail); const fz = sz > 0 ? Face.from(a, e, d, e) : Face.from(d, c, a, c), fx = sx > 0 ? Face.from(d, e, d, c) : Face.from(a, c, a, e); for (const f of [fz, fx]) { sheet(g, f, rect(0, y, f.len, y + 1.05), [], -0.02); sheet(g, f.back(-0.06), rect(0, y, f.len, y + 1.05)); } } }
}
/** Screens: the four planes of a tower go on above its roof, `ys` high in the order west, south, east, north. */
function screens(g: Geo, hi: boolean, b: Box, y: number, ys: readonly number[]): void {
  Face.ring(ringOf(b)).forEach((f, i) => { const c = i % 2 ? CX : CZ, u0 = c, u1 = f.len - c, top = ys[i]!; g.use(SCREEN); slab(g, f, u0, y, u1, top, -0.25, 0); sheet(g, f.back(-0.25), rect(f.len - u1, y, f.len - u0, top)); if (!hi) return; g.use(L.alu); slab(g, f, u0, top, u1, top + 0.12, -0.32, 0.07); const n = Math.round((u1 - u0) / 3); for (let k = 0; k <= n; k++) { const u = u0 + ((u1 - u0) * k) / n; slab(g, f, u - 0.04, y, u + 0.04, top, 0, 0.12, 'tb'); if (k < n) { const q = f.p(u + (u1 - u0) / n / 2, top - 0.6, -0.3), r = f.p(u + (u1 - u0) / n / 2, y, -2.4); beam(g, r, q, 0.09, 0.14, [0, 1, 0], false); } } });
}
/** Base of dark stone: courses, narrow slots of light at random, tall windows where told. */
function stone(g: Geo, hi: boolean, f: Face, y1: number, holes: readonly (readonly [number, number, number, number])[], slots: number, seed: number): void {
  const q = holes.map(([a, b, c, d]) => rect(a, b, c, d)); g.use(STONE); sheet(g, f, rect(0, 0, f.len, y1), q); for (const [a, b, c, d] of holes) { const h = rect(a, b, c, d); g.use(STONE); reveal(g, f, h, 0, -0.5, b < 0.3); g.use(GL.lobby); sheet(g, f, h, [], -0.5); if (!hi) continue; g.use(L.frameDark); const n = Math.max(1, Math.round((c - a) / 1.6)); for (let i = 0; i <= n; i++) { const u = a + ((c - a) * i) / n; slab(g, f, Math.max(a, u - 0.04), b, Math.min(c, u + 0.04), d, -0.5, -0.36, 'tb'); } if (d - b > 4) slab(g, f, a, 3.1, c, 3.2, -0.5, -0.38, 'lr'); }
  if (!hi) return; g.use(BLACK); for (let v = 1.35; v < y1 - 0.4; v += 1.3) { let u = 0; for (const [a, b, c, d] of [...holes].sort((p, r) => p[0] - r[0])) if (v > b - 0.05 && v < d + 0.05) { if (a > u) slab(g, f, u, v, a, v + 0.03, 0, 0.02, 'lr'); u = c; } if (u < f.len) slab(g, f, u, v, f.len, v + 0.03, 0, 0.02, 'lr'); }
  for (let i = 0; i < slots; i++) { const u = 0.8 + hash(seed, i) * (f.len - 1.6), v = 1.8 + hash(i, seed + 3) * (y1 - 4.3); if (holes.some(([a, b, c, d]) => u > a - 0.5 && u < c + 0.5 && v > b - 1.7 && v < d + 0.3)) continue; g.use(SLOT); slab(g, f, u - 0.06, v, u + 0.06, v + 1.5, 0, 0.03); }
}
function mainTower(g: Geo, hi: boolean): void {
  const F = Face.ring(ringOf(LOW)); // west (Bay Street), south (Yorkville Avenue), east (forecourt), north
  stone(g, hi, F[0]!, BASE, [[24, 0.15, 31, 6.2], [32, 0.15, 38.6, 6.2], [15, 0.9, 21, 6.2]], 14, 3); stone(g, hi, F[1]!, BASE, [[1.6, 0.15, 8.6, 6.2], [10, 0.15, 17, 6.2], [20, 1.2, 22.2, 8], [27, 1.2, 29.2, 8]], 10, 7); stone(g, hi, F[2]!, BASE, [[3, 0.15, 5.6, 8.2], [8, 0.15, 10.6, 8.2], [15.2, 0.15, 24.8, 5.2]], 20, 11); g.use(STONE); sheet(g, F[3]!, rect(0, 0, F[3]!.len, BASE));
  // hotel entrance under its canopy
  const e = F[2]!; canopy(g, hi, e, 13, 27, 5.45, 7.6, 7, 1.9, L.alu); if (hi) { doors(g, e.sub(0, e.len, G, -0.42), 17.4, 22.6, 2.9, 4, { frame: L.bronze, glass: GL.lobby, pull: L.brass, lite: true }); g.use(L.alu); for (let k = 0; k < 12; k++) beam(g, e.p(13.2, 5.52, 0.6 + k * 0.6), e.p(26.8, 5.52, 0.6 + k * 0.6), 0.05, 0.05, [0, 1, 0], false); }
  // terrace of glass on top of the base, dark ledge where the shaft begins
  g.use(L.alu); sweep(g, ringOf(LOW), true, [[0, BASE - 0.1], [0.14, BASE - 0.1], [0.14, BASE + 0.12], [0, BASE + 0.12]]); g.use(BLACK); g.extrude(ringOf(inner(HIGH, 0.7)), LEDGE - 0.1, SHAFT, { bottom: false }); g.use(L.panelGrey); sweep(g, ringOf(LOW), true, [[0, LEDGE - 0.25], [0.2, LEDGE - 0.25], [0.2, LEDGE + 0.1], [-0.3, LEDGE + 0.1]]); if (hi) { g.use(GL.rail); for (const f of F) { sheet(g, f, rect(0.2, LEDGE + 0.1, f.len - 0.2, LEDGE + 1.2), [], -0.15); sheet(g, f.back(-0.18), rect(0.2, LEDGE + 0.1, f.len - 0.2, LEDGE + 1.2)); } }
  balconies(g, hi, HIGH, SHAFT, ROOF, FLOOR); g.use(BLACK); g.cap(notched(inner(HIGH, 0.05)), ROOF + 0.05); screens(g, hi, HIGH, ROOF, [201.8, 203.6, 201.8, 200.9]); g.use(L.panelGrey); g.extrude(ringRect(-6.2, -13.6, 7.4, 7.6), ROOF, 203.4, { bottom: false }); if (hi) { g.use(BLACK); for (const f of Face.ring(ringRect(-6.2, -13.6, 7.4, 7.6))) for (let v = ROOF + 1; v < 203; v += 0.7) slab(g, f, 0.4, v, f.len - 0.4, v + 0.25, 0, 0.05, 'lr'); }
}
const FLOOR = (ROOF - SHAFT) / 35;
/** Long house between Bay Street and the lane: a glass box over the stone, under a heavy black roof that stands out. */
function podium(g: Geo, hi: boolean): void {
  const F = Face.ring(ringOf(POD)); stone(g, hi, F[0]!, BASE, [[2, 0.15, 13, 5.4], [15, 0.15, 26, 5.4]], 8, 17); stone(g, hi, F[3]!, BASE, [[3, 0.15, 9, 5], [12, 0.15, 24, 5], [30, 0.15, 36, 4.4]], 14, 19); stone(g, hi, F[2]!, BASE, [[8, 0.15, 15, 4.6]], 12, 23); stone(g, hi, F[1]!, BASE, [], 0, 29); const s = Face.from(LOW[2], POD[3], POD[2], POD[3]); g.use(BLACK); if (hi) for (const u of [2.2, 6.4, 10.4]) { g.use(SLOT); slab(g, s, u, 3, u + 0.12, 4.6, 0, 0.03); }
  g.use(L.alu); for (const f of [F[0]!, F[2]!, F[3]!]) slab(g, f, 0, BASE - 0.1, f.len, BASE + 0.12, 0, 0.14); g.use(BLACK); const o = 1.3, r = ringRect(POD[0] - 0.9, POD[1] - o, POD[2] + o, POD[3] - 5.2); g.extrude(r, POD_TOP, POD_TOP + 1.4, { topMat: M.concreteDark });
}
function eastTower(g: Geo, hi: boolean): void {
  const [x0, z0, x1, z1] = EAST, b = inner(EAST, 1.7), F = Face.ring(ringOf(b)); for (const [i, f] of F.entries()) { g.use(GL.lobby); sheet(g, f, rect(0, G, f.len, EBASE - 0.3)); if (!hi) continue; g.use(L.frameDark); const n = Math.round(f.len / 1.9); for (let k = 0; k <= n; k++) { const u = (f.len * k) / n; slab(g, f, Math.max(0, u - 0.045), G, Math.min(f.len, u + 0.045), EBASE - 0.3, 0, 0.14, 'tb'); } slab(g, f, 0, 3.05, f.len, 3.17, 0, 0.12, 'lr'); slab(g, f, 0, 0, f.len, 0.35, 0, 0.16, 'lrb'); if (i === 1) doors(g, f.sub(0, f.len, G, 0.16), f.len / 2 - 1.9, f.len / 2 + 1.9, 2.8, 4, { frame: L.bronze, glass: GL.lobby, pull: L.brass, lite: true }); }
  g.use(L.panelWhite); g.extrude(ringOf(EAST), EBASE - 0.3, EBASE + 0.05); for (const x of [x0 + 0.5, x1 - 0.5]) for (let k = 0; k < 5; k++) g.box(x, (EBASE - 0.3) / 2, z0 + 0.6 + (k * (z1 - z0 - 1.2)) / 4, 0.75, EBASE - 0.3, 0.75, 'yY'); for (const x of [x0 + 7.5, x1 - 7.5]) g.box(x, (EBASE - 0.3) / 2, z1 - 0.5, 0.75, EBASE - 0.3, 0.75, 'yY');
  balconies(g, hi, EAST, EBASE, EROOF, EFLOOR); g.use(BLACK); g.cap(notched(inner(EAST, 0.05)), EROOF + 0.05); screens(g, hi, EAST, EROOF, [97.6, 98.4, 97.6, 97]); g.use(L.panelGrey); g.box(52, EROOF + 1.4, -34, 9, 2.8, 11, 'y');
}
const EFLOOR = (EROOF - EBASE) / 27;

/** The fountain: three bowls on a fluted stem, all of red cast iron, in a round basin. */
const FX = 34.5, FZ = -10.5;
function fountain(g: Geo, hi: boolean): void {
  const n = hi ? 24 : 8, P = (r: number, y: number): V2 => [r, y]; g.use(RED); g.lathe(FX, FZ, hi ? [P(2.35, G), P(2.35, 0.3), P(2.2, 0.38), P(2.2, 0.72), P(2.38, 0.8), P(2.38, 0.92), P(2.05, 0.92), P(2.05, 0.6)] : [P(2.35, G), P(2.35, 0.92), P(2, 0.92)], n); g.use(WATER); g.disc([FX, 0.74, FZ], [0, 1, 0], 2.06, n); g.use(RED);
  const bowl = (y: number, r: number): V2[] => [P(r * 0.13, y - r * 0.36), P(r * 0.38, y - r * 0.33), P(r * 0.66, y - r * 0.2), P(r * 0.78, y - r * 0.06), P(r, y), P(r, y + 0.07), P(r * 0.74, y + 0.02), P(r * 0.5, y - r * 0.08), P(0.22 * Math.min(1, r), y - r * 0.08)]; const stem: V2[] = [P(1.05, 0.7), P(1.05, 0.95), P(0.85, 1), P(0.85, 1.2), P(0.62, 1.3), P(0.7, 1.55), P(0.5, 1.8), P(0.36, 2.05), P(0.32, 4.2)]; if (hi) g.lathe(FX, FZ, stem, 16); else g.lathe(FX, FZ, [P(1, 0.7), P(0.4, 1.9), P(0.32, 4.4)], 6);
  for (const [y, r, s, t] of [[5.1, 2.55, 0.3, 7.6], [8, 1.35, 0.2, 9.6], [9.9, 0.72, 0.13, 10.9], [11.1, 0.42, 0.08, 11.3]] as const) { g.use(RED); g.lathe(FX, FZ, hi ? bowl(y, r) : [P(r * 0.13, y - r * 0.36), P(r, y), P(0.1, y + 0.02)], hi ? n : 7); if (hi) g.lathe(FX, FZ, [P(s * 1.9, y - r * 0.1), P(s * 1.9, y + 0.12), P(s * 1.2, y + 0.22), P(s * 1.45, y + 0.5), P(s, y + 0.75), P(s * 0.85, t - 0.08)], 10); else g.lathe(FX, FZ, [P(s * 1.4, y), P(s, t)], 4); if (hi && r > 1) { g.use(WATER); g.disc([FX, y + 0.01, FZ], [0, 1, 0], r * 0.72, n); g.use(RED); for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU, c = Math.cos(a), e = Math.sin(a); g.ellipsoid([FX + c * r * 0.98, y + 0.05, FZ + e * r * 0.98], [r * 0.085, 0.06, r * 0.085], 5, 3); } } } g.use(RED); g.lathe(FX, FZ, [P(0.09, 11.2), P(0.2, 11.45), P(0.1, 11.75), P(0.14, 11.85), P(0, 12.15)], hi ? 8 : 4);
}
/** Carpet of setts: a pale field with a net of lines, a dark border with flowers whose edge curls. */
const CARPET = [18.3, -18.6, 41.2, 17.5] as const;
function carpet(g: Geo, hi: boolean): void {
  const [x0, z0, x1, z1] = CARPET, w = x1 - x0, d = z1 - z0, f = (u: number, v: number, y: number): V3 => [x0 + u, y, z1 - v], poly = (p: V2[], y: number): void => { const q: number[] = []; for (const [u, v] of p) { const a = f(u, v, y); q.push(a[0], a[2]); } g.cap(q, y); }; g.use(SETT[2]!); g.extrude(ringOf(CARPET), G - 0.1, G + 0.03, { bottom: false }); if (!hi) { g.use(SETT[0]!); g.cap(ringRect(x0 + 4, z0 + 4, x1 - 3.5, z1 - 5), G + 0.06); return; }
  const edge = (t: number, base: number, s: number): number => base + 0.75 * Math.sin(t * 0.95 + s) + 0.4 * Math.sin(t * 2.3 + s * 2), P: V2[] = []; for (let u = 4; u <= w - 4; u += 0.8) P.push([u, edge(u, 5, 1)]); for (let v = 5; v <= d - 4.5; v += 0.8) P.push([w - edge(v, 3.4, 2), v]); for (let u = w - 4; u >= 4; u -= 0.8) P.push([u, d - edge(u, 3.4, 3)]); for (let v = d - 4.5; v >= 5; v -= 0.8) P.push([edge(v, 3.6, 4), v]); g.use(SETT[0]!); poly(P, G + 0.05);
  g.use(SETT[1]!); const a0 = 5.2, a1 = w - 5, b0 = 6.6, b1 = d - 5.2; for (const s of [1, -1]) for (let k = -14; k < 26; k++) { const c = k * 1.7, pts: V2[] = []; for (const u of [a0, a1]) { const v = s * (u - a0) + b0 + c; if (v >= b0 && v <= b1) pts.push([u, v]); } for (const v of [b0, b1]) { const u = s * (v - b0 - c) + a0; if (u > a0 && u < a1) pts.push([u, v]); } if (pts.length < 2) continue; const [p, q] = pts as [V2, V2], L0 = Math.hypot(q[0] - p[0], q[1] - p[1]); if (L0 < 0.6) continue; const nx = (-(q[1] - p[1]) / L0) * 0.06, nv = ((q[0] - p[0]) / L0) * 0.06, y = G + (s > 0 ? 0.071 : 0.076), A = f(p[0] + nx, p[1] + nv, y), B = f(q[0] + nx, q[1] + nv, y), C = f(q[0] - nx, q[1] - nv, y), D = f(p[0] - nx, p[1] - nv, y); const up = (B[2] - A[2]) * (D[0] - A[0]) - (B[0] - A[0]) * (D[2] - A[2]); if (up > 0) g.quad(A, B, C, D); else g.quad(D, C, B, A); }
  const spots: V2[] = []; for (let u = 1.8; u < w - 1; u += 3.1) spots.push([u, 2.1], [u + 0.6, d - 1.7]); for (let v = 5; v < d - 3; v += 3.1) spots.push([1.7, v], [w - 1.7, v + 0.8]); spots.forEach(([u, v], i) => { const n = 5 + (i % 3), r = 0.85 + hash(i, 5) * 0.45, t0 = hash(i, 9) * TAU; for (const [m, k, y] of [[3, 1, G + 0.05], [4, 0.62, G + 0.07], [1, 0.28, G + 0.09]] as const) { g.use(SETT[m]!); poly(Array.from({ length: n * 4 }, (_, j): V2 => { const t = t0 + (j / (n * 4)) * TAU, q = r * k * (0.78 + 0.22 * Math.cos(j * (Math.PI / 2))); return [u + Math.cos(t) * q, v + Math.sin(t) * q]; }), y); } });
}
/** The rose garden: beds between paths of pale stone that curl round one another. `d` = from the middle, along x and z. */
const GX = 55.2, GZ = -2.2, BEDS: readonly (readonly [r: number, w: number, a0: number, a1: number, off: number])[] = [[2.6, 2.1, 20, 250, 0], [5.9, 1.9, -60, 75, 0.3], [6, 1.9, 100, 245, -0.2], [9.3, 1.8, -20, 60, 0.2], [9.2, 2, 78, 165, 0], [9.3, 1.8, 185, 280, 0.2], [9.3, 1.8, 298, 330, 0], [12.4, 1.6, 5, 78, 0.2], [12.4, 1.6, 98, 172, 0.2], [12.4, 1.6, 190, 262, 0.2], [12.4, 1.6, 282, 350, 0.2]];
/** Circles along the hedges for whoever walks there. */
const BUSHES = BEDS.flatMap(([r, w, a0, a1, off]) => { const n = Math.max(2, Math.round(((a1 - a0) * D2R * r) / 1.5)); return Array.from({ length: n + 1 }, (_, i) => { const t = i / n, a = (a0 + (a1 - a0) * t) * D2R, R = r + off * Math.sin(t * Math.PI); return [OX + GX + Math.cos(a) * R * 0.96, OZ + GZ - Math.sin(a) * R * 1.24, i % n ? w * 0.45 : 0.35] as const; }); });
function garden(g: Geo, hi: boolean): void {
  g.use(PATH); g.extrude(ringRect(42, -19.6, 68.6, 15.6), G - 0.1, G + 0.03, { bottom: false }); const SX = 0.96, SZ = 1.24; for (const [r, w, a0, a1, off] of BEDS) {
    const n = hi ? Math.max(4, Math.round((a1 - a0) / 14)) : 3, at = (i: number, k: number, y: number): V3 => { const t = i / n, a = (a0 + (a1 - a0) * t) * D2R, taper = Math.sqrt(Math.max(0.05, 1 - (2 * t - 1) ** 4)), R = r + off * Math.sin(t * Math.PI) + (k * w * taper) / 2; return [GX + Math.cos(a) * R * SX, y, GZ - Math.sin(a) * R * SZ]; }, wob = (i: number): number => 0.92 + 0.14 * Math.sin(i * 2.4 + r);
    for (let i = 0; i < n; i++) { g.use(M.soil); if (hi) g.quad(at(i, 1.25, G + 0.05), at(i + 1, 1.25, G + 0.05), at(i + 1, -1.25, G + 0.05), at(i, -1.25, G + 0.05)); g.use(HEDGE); const [y, z] = [wob(i), wob(i + 1)]; g.quad(at(i, 1, G), at(i + 1, 1, G), at(i + 1, 0.8, z), at(i, 0.8, y)); g.quad(at(i, 0.8, y), at(i + 1, 0.8, z), at(i + 1, -0.8, z), at(i, -0.8, y)); g.quad(at(i, -0.8, y), at(i + 1, -0.8, z), at(i + 1, -1, G), at(i, -1, G)); } g.quad(at(0, -1, G), at(0, 1, G), at(0, 0.8, wob(0)), at(0, -0.8, wob(0))); g.quad(at(n, 1, G), at(n, -1, G), at(n, -0.8, wob(n)), at(n, 0.8, wob(n)));
  }
  // wall of steel sheets with roses cut into them, lit from behind
  const f = Face.from(68.9, -20, 68.9, -5.4), h = 3.1; g.use(L.panelGrey); slab(g, f, 0, 0, f.len, h, -0.12, 0, 'b'); sheet(g, f.back(-0.12), rect(0, 0, f.len, h)); if (!hi) return; g.use(BLACK); for (let u = 2.08; u < f.len; u += 2.09) slab(g, f, u - 0.01, G, u + 0.01, h, 0, 0.012, 'tb'); g.use(SLOT);
  for (const [c, v, R, s] of [[2.3, 1.9, 0.95, 0], [5.9, 1.35, 0.8, 1], [9.4, 2.0, 0.9, 2], [12.6, 1.4, 0.85, 3]] as const) { let p: V2 | null = null; for (let i = 0; i <= 44; i++) { const t = i / 44, a = s + t * TAU * 2.7, r = R * (0.12 + 0.88 * t) * (1 + 0.1 * Math.sin(a * 2.5)), q: V2 = [c + Math.cos(a) * r, v + Math.sin(a) * r]; if (p) { const l = Math.hypot(q[0] - p[0], q[1] - p[1]), x = (-(q[1] - p[1]) / l) * 0.018, y = ((q[0] - p[0]) / l) * 0.018; g.quad(f.p(p[0] - x, p[1] - y, 0.014), f.p(q[0] - x, q[1] - y, 0.014), f.p(q[0] + x, q[1] + y, 0.014), f.p(p[0] + x, p[1] + y, 0.014)); } p = q; } }
}
function court(g: Geo, hi: boolean): void {
  carpet(g, hi); fountain(g, hi); garden(g, hi); if (!hi) return; for (const x of [21.4, 25]) flagOnPole(g, x, G, 18.9, 11.5, 1.35, [1, 0], 'canada'); for (const [x, z] of [[41.6, 12], [41.6, 7], [41.6, 2], [41.6, -3], [41.6, -8], [41.6, -13], [30, 17.9], [34.5, 17.9], [39, 17.9]] as const) { g.use(L.frameDark); g.box(x, G + 0.4, z, 0.16, 0.8, 0.16, 'y'); g.use(SLOT); g.box(x, G + 0.72, z, 0.18, 0.08, 0.18, 'yY'); }
}
function build(hi: boolean): Geo { const g = new Geo(); mainTower(g, hi); podium(g, hi); eastTower(g, hi); court(g, hi); return clean(g); }

const world = (r: number[]): number[] => shift(r, OX, OZ);
/** The glass walls, for the facade shader. */
function glass(): BuildingRec[] {
  const o: Partial<BuildingRec> = { name: 'Four Seasons Hotel', wall: [98, 108, 116], glass: [120, 146, 164], trim: [150, 156, 160], bayW: 1.5, use: 2, tier: 1, bare: true }, plane = { mull: 'thin', gloss: 6, spandrel: 0.18, bal: 'none' } as const;
  return [rec(world(ringOf(LOW)), BASE, LEDGE, FacadeStyle.GlassCurtain, { ...o, floorH: (LEDGE - BASE) / 20, seed: 601, skin: { ...plane, fins: [0.22, 2] } }), rec(world(notched(HIGH)), SHAFT, ROOF, FacadeStyle.GlassCurtain, { ...o, floorH: FLOOR, seed: 602, use: 1, skin: { ...plane, fins: [0.18, 2] } }), rec(world(ringRect(-10, -20, 11.5, HIGH[1] + 0.02)), LEDGE, ROOF, FacadeStyle.GlassCurtain, { ...o, glass: [84, 98, 108], floorH: FLOOR, seed: 603, use: 1, skin: { ...plane, spandrel: 0.45 } }),
    rec(world(ringRect(POD[0], POD[1], POD[2], LOW[1])), BASE, POD_TOP, FacadeStyle.GlassCurtain, { ...o, floorH: (POD_TOP - BASE) / 6, bayW: 1.8, seed: 604, skin: { ...plane, gloss: 4 } }), rec(world(ringRect(LOW[2], LOW[1], POD[2], POD[3])), BASE, POD_TOP - 6, FacadeStyle.GlassCurtain, { ...o, floorH: (POD_TOP - BASE) / 6, bayW: 1.8, seed: 605, skin: { ...plane, gloss: 4 } }), rec(world(notched(EAST)), EBASE, EROOF, FacadeStyle.GlassCurtain, { ...o, name: 'Four Seasons Private Residences', floorH: EFLOOR, seed: 606, use: 1, skin: { ...plane, fins: [0.18, 2] } })];
}

export const fourSeasonsHotel: LandmarkDef = {
  id: 'four-seasons-hotel', name: 'Four Seasons Hotel', blurb: 'The house from which the hotel company of Isadore Sharp, founded in Toronto in 1961, shows itself to the world. The red fountain before it takes its colour from the doors of the fire station next door.', x: OX, z: OZ, yaw: 0,
  clear: [ringRect(85.5, -2885.2, 136.3, -2818.2), ringRect(145, -2879.2, 168.5, -2855.5)], bare: [ringRect(122.6, -2853, 146, -2814.5), ringRect(146, -2854, 173.8, -2818)], view: lookFrom(152, -2806, 130, -2842),
  build() {
    const lights = [{ pos: [22, 5, -4.8] as V3, color: [1, 0.84, 0.6] as V3, intensity: 90, range: 15, dir: [0, -1, 0] as V3, cone: 1.4 }, { pos: [FX + 1.9, 1.1, FZ + 1.9] as V3, color: [1, 0.72, 0.5] as V3, intensity: 60, range: 12, dir: [-0.35, 0.87, -0.35] as V3, cone: 1.1 }, { pos: [66.8, 0.6, -12.5] as V3, color: [0.75, 0.78, 1] as V3, intensity: 45, range: 11, dir: [0.9, 0.44, 0] as V3, cone: 1.3 }];
    return { geo: build(true), far: build(false), lights, buildings: glass(), loose: [...BUSHES, [OX + 21.4, OZ + 18.9, 0.15], [OX + 25, OZ + 18.9, 0.15]], solid: [ringOf(LOW), ringOf(POD), ringOf(inner(EAST, 1.7)), circle(0, 0, 2.4, 12).reverse().flatMap(([a, b]) => [FX + a, FZ + b]), ringRect(68.7, -20, 69, -5.4)].map(world) };
  },
};
