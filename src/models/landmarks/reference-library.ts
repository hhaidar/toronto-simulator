/**
 * Toronto Reference Library on Yonge Street at Asquith Avenue (Raymond Moriyama, 1977): a hill of orange brick whose storeys step back from the corner in bands of mirror glass, so that the street
 * keeps its light. In front of the corner stands the glass cube of the new entrance (Moriyama & Teshima, 2012). The glass of the terraces was renewed in 2026.
 */
import { Geo, type V2, type V3 } from '../../core/geo.ts';
import { defineMaterial, Emit, M } from '../../core/materials.ts';
import { plain } from './campus-modern.ts';
import { flagOnPole } from './dress.ts';
import { beam, circle, clean, Face, lerp, lookFrom, rect, ringRect, sheet, slab } from './kit.ts';
import { letters, Plane } from './letters.ts';
import { GL, L } from './mats.ts';
import { local, roof, shopfront } from './north-yonge-parts.ts';
import type { LandmarkBuild, LandmarkDef } from './types.ts';

const X = 352, Z = -2780, loc = local(X, Z), B = {
  brick: defineMaterial('reflib.brick', { color: [0.51, 0.3, 0.21], rough: 0.92, tex: 'brick_red', texSize: 2.4 }),
  coping: defineMaterial('reflib.coping', { color: [0.42, 0.225, 0.15], rough: 0.9, tex: 'brick_red' }),
  concrete: defineMaterial('reflib.concrete', { color: [0.66, 0.635, 0.58], rough: 0.88, tex: 'concrete_wall' }),
  band: defineMaterial('reflib.band', { color: [0.075, 0.07, 0.068], rough: 0.5, metal: 0.4 }),
  mirror: defineMaterial('reflib.mirror', { color: [0.36, 0.4, 0.42], rough: 0.05, metal: 0.82, emissive: [1, 0.84, 0.6], emit: 0.35, channel: Emit.Interior }),
  slope: defineMaterial('reflib.slope', { color: [0.24, 0.28, 0.3], rough: 0.06, metal: 0.75, emissive: [1, 0.84, 0.6], emit: 0.22, channel: Emit.Interior }),
  tan: defineMaterial('reflib.bronze', { color: [0.5, 0.385, 0.26], rough: 0.5, metal: 0.5 }),
  louvre: defineMaterial('reflib.louvre', { color: [0.15, 0.105, 0.08], rough: 0.7 }),
  grey: defineMaterial('reflib.metal', { color: [0.52, 0.53, 0.53], rough: 0.5, metal: 0.4 }),
  frame: defineMaterial('reflib.frame', { color: [0.8, 0.81, 0.81], rough: 0.42 }),
  fin: defineMaterial('reflib.fin', { color: [0.07, 0.072, 0.078], rough: 0.45 }),
  frost: defineMaterial('reflib.frosted', { color: [0.9, 0.93, 0.94], rough: 0.4, emissive: [1, 1, 1], emit: 0.9, channel: Emit.Night }),
  blue: defineMaterial('reflib.dots', { color: [0.02, 0.36, 0.72], rough: 0.4, emissive: [0.1, 0.5, 1], emit: 1, channel: Emit.Night }),
} as const;
const SOFF = 3.95, P1 = 11.34, X0 = 316.2 - X, X1 = 385.7 - X, Z0 = -2816.6 - Z, Z1 = -2747 - Z, OFF = X - Z; // OFF: x minus z of downtown is OFF more than here
const PODIUM = loc([307, -2816.7, 307, -2750.3, 309.3, -2750.3, 309.3, -2745.5, 319.3, -2745.5, 319.3, -2737.7, 403.8, -2737.7, 407.9, -2773.4, 406.1, -2775.3, 405.4, -2802.4, 383.6, -2802.4, 383.6, -2814, 345.2, -2814.2, 343, -2816.6, 334.7, -2816.6, 331.4, -2820.2, 319.6, -2823.1, 311.7, -2816.7]);
const GROUND = loc([310.6, -2814.5, 310.6, -2741.3, 401, -2741.3, 402.4, -2773.4, 402.4, -2802.4, 405.4, -2802.4, 405.4, -2814, 345.2, -2814.2, 343, -2816.6, 334.7, -2816.6, 331.4, -2820.2, 319.6, -2823.1, 311.7, -2816.7, 307, -2816.7, 307, -2814.5]);
const CUBE = loc([306.95, -2745.5, 306.95, -2737.7, 319.3, -2737.7, 319.3, -2745.5]);
const IN = 0.25; // the glass ends a little behind the outside of the walls
/** Where the diagonal of constant x − z meets the walls of the hill: first the end at Yonge Street or the north, then that at Asquith Avenue or the east. */
const ends = (s: number): [V2, V2] => { const k = s - OFF; return [k < X0 - Z0 ? [X0 + IN, X0 + IN - k] : [k + Z0 + IN, Z0 + IN], k < X1 - Z1 ? [k + Z1 - IN, Z1 - IN] : [X1 - IN, X1 - IN - k]]; };

/** Brick wall with narrow windows whose one cheek slants, as [middle, foot, head, width]. */
function brick(g: Geo, hi: boolean, f: Face, v0: number, v1: number, slits: readonly (readonly [number, number, number, number?])[]): void {
  g.use(B.brick); const O = slits.map(([u, a, b, w = 0.55]) => ({ u0: u - w / 2 - 0.45, u1: u + w / 2, a, b, w })); sheet(g, f, rect(0, v0, f.len, v1), hi ? O.map((o) => rect(o.u0, o.a, o.u1, o.b)) : []);
  for (const o of O) { if (!hi) { g.use(GL.dim); plain(g, f, o.a, o.b, o.u1 - o.w, o.u1, 0.03); continue; } const D = -0.6, m = o.u0 + 0.45; g.use(B.brick); g.quad(f.p(o.u0, o.a, 0), f.p(m, o.a, D), f.p(m, o.b, D), f.p(o.u0, o.b, 0)); g.quad(f.p(o.u1, o.a, D), f.p(o.u1, o.a, 0), f.p(o.u1, o.b, 0), f.p(o.u1, o.b, D)); g.quad(f.p(o.u0, o.a, 0), f.p(o.u1, o.a, 0), f.p(o.u1, o.a, D), f.p(m, o.a, D)); g.quad(f.p(m, o.b, D), f.p(o.u1, o.b, D), f.p(o.u1, o.b, 0), f.p(o.u0, o.b, 0)); g.use(GL.warm); plain(g, f, o.a, o.b, m, o.u1, D); g.use(B.band); slab(g, f, m, o.a, m + 0.05, o.b, D, D + 0.05, 'tb'); slab(g, f, m, (o.a + o.b) / 2 - 0.03, o.u1, (o.a + o.b) / 2 + 0.03, D, D + 0.05, 'lr'); }
}
const slits = (u: number, n: number, step: number, a: number, b: number): [number, number, number][] => Array.from({ length: n }, (_, i) => [u + i * step, a, b]);
/** The two lower storeys: brick over an open ground floor on round columns. */
function podium(g: Geo, hi: boolean): void {
  const F = Face.ring(PODIUM), T = P1 + 0.45; F.forEach((f, i) => {
    const w: (readonly [number, number, number, number?])[] = i === 0 ? [...[5, 6.6, 10.5, 12.1, 16, 17.6].flatMap((u) => [[u, 5.4, 6.8, 0.8], [u, 8.2, 9.6, 0.8]] as const), ...slits(25, 6, 2.5, 5.5, 9.6), ...slits(43, 6, 2.5, 5.5, 9.6)] : i === 5 ? [...slits(8, 3, 2.4, 5.5, 9.6), ...slits(18.5, 4, 2.4, 5.5, 9.6), ...slits(38, 3, 2.4, 5.5, 9.6), ...slits(50, 3, 2.4, 5.5, 9.6), ...slits(66, 4, 2.4, 5.5, 9.6)] : []; const metal = i === 6 || i === 7 || i === 8;
    if (i === 1 || i === 2 || i === 3) { if (i === 2) shopfront(g, hi, f, 0, f.len, SOFF, T, -0.2, { n: 3, bar: B.band, glass: GL.dim, cross: [0.33, 0.66], foot: 0 }); else { g.use(B.brick); plain(g, f, SOFF, T); } return; }
    if (metal) { g.use(B.grey); plain(g, f, SOFF + 0.6, T); g.use(B.band); slab(g, f, 0, SOFF - 0.1, f.len, SOFF + 0.6, 0, 0.05, 'lr'); if (f.len > 10) shopfront(g, hi, f, 2, f.len - 2, 7.4, 9, 0.03, { n: 12, bar: B.band, glass: GL.dim, foot: 0 }); return; }
    brick(g, hi, f, i === 0 || i === 4 || i === 5 ? SOFF : 0, T, w); g.use(B.coping); slab(g, f, -0.02, T - 0.3, f.len + 0.02, T, 0, 0.05, 'lr'); if (i === 0 || i === 5) { g.use(B.band); slab(g, f, 0, SOFF - 0.02, f.len, SOFF + 0.38, 0, 0.04, 'lr'); if (hi) for (let u = 6; u < f.len; u += 13) { g.use(B.fin).ellipsoid(f.p(u + 1.6, 4.9, 0.32), [0.24, 0.24, 0.24], 10, 7); beam(g, f.p(u + 1.6, 4.9, 0), f.p(u + 1.6, 4.9, 0.2), 0.08); } }
  }); roof(g, PODIUM, P1, 0.45, B.brick, M.concreteDark, 0.4); g.use(B.concrete).cap(PODIUM, SOFF, false).cap(CUBE, SOFF + 0.05, false);
  // the ground floor behind the columns
  Face.ring(GROUND).forEach((f, i) => { if (i > 3) { g.use(B.brick); if (i < 6 || i > 12) plain(g, f, 0, SOFF); else if (i === 6) plain(g, f, 0, 5.7, 0, 21.8); return; } /* the rest of the north side is the wall of the storeys above */ if (i === 3) { shopfront(g, hi, f, 0, f.len, 0, SOFF, 0, { n: 12, bar: B.band, glass: GL.clear, cross: [0.65] }); return; } const n = Math.round(f.len / 2.2); shopfront(g, hi, f, 0, f.len, 0, SOFF, 0, { n, bar: B.band, cross: [0.68], doors: i === 0 ? [[f.len - 8.9, f.len - 4.9, 4]] : i === 1 ? [[1.6, 3.6, 2]] : [] }); });
  if (hi) { g.use(B.concrete); for (const [x, z] of COLUMNS) g.cylinder([x - X, 0, z - Z], [x - X, SOFF, z - Z], 0.36, 0.36, 14, false); for (let k = 0; k < 6; k++) { g.box(308.1 - X, 0.25, -2811 + k * 10.4 - Z, 0.7, 0.5, 4.4, 'Y'); g.use(M.soil).box(308.1 - X, 0.5, -2811 + k * 10.4 - Z, 0.5, 0.04, 4.2, 'Y'); g.use(B.concrete); } } else { g.use(B.concrete); for (const [x, z] of COLUMNS.filter((_, i) => i % 2 === 0)) g.box(x - X, SOFF / 2, z - Z, 0.6, SOFF, 0.6, 'yY'); }
}
const COLUMNS: readonly (readonly [number, number])[] = [...Array.from({ length: 10 }, (_, i) => [308.3, -2809 + i * 6.45] as const), ...Array.from({ length: 12 }, (_, i) => [325 + i * 6.7, -2739.1] as const), ...Array.from({ length: 5 }, (_, i) => [404.6, -2799 + i * 5.6] as const)];
/** The glass cube at the corner, the dark fin with the name, the door below. */
function cube(g: Geo, hi: boolean): void {
  const F = Face.ring(CUBE).slice(0, 2), Y0 = 4, Y1 = 13.1, rows_ = 5, dy = (Y1 - Y0) / rows_; F.forEach((f, i) => {
    const n = i ? 5 : 3; g.use(B.frame); plain(g, f, Y0, Y0 + dy, 0, f.len, -0.02); g.use(GL.clear); plain(g, f, Y0 + dy, Y1, 0, f.len, -0.02); g.use(B.frame); if (hi) { for (let k = 0; k <= n; k++) { const u = lerp(0.11, f.len - 0.11, k / n); slab(g, f, u - 0.11, Y0, u + 0.11, Y1, -0.02, 0.12, 'tb'); if (k < n) { const m = u + (f.len - 0.22) / n / 2; slab(g, f, m - 0.03, Y0 + dy, m + 0.03, Y1, -0.02, 0.06, 'tb'); } } for (let k = 0; k <= rows_; k++) { const v = Y0 + k * dy, t = k && k < rows_ ? 0.08 : 0.16; slab(g, f, -0.1, v - t, f.len + 0.1, v + t, -0.02, 0.14); } } else for (const v of [Y0, Y1 - 0.3]) slab(g, f, 0, v, f.len, v + 0.3, -0.02, 0.1);
  });
  { const f = Face.from(319.3 - X, -2737.7 - Z, 319.3 - X, -2745.5 - Z); g.use(GL.clear); plain(g, f, P1, Y1, 0, f.len); const b = Face.from(319.3 - X, -2745.5 - Z, 306.95 - X, -2745.5 - Z); plain(g, b, P1 - 0.3, Y1); g.use(B.brick); plain(g, b, SOFF, P1, b.len - 2.4, b.len); }
  g.use(B.frame).cap(CUBE, Y1 + 0.16); const c = loc([309, -2745, 309, -2739.6, 318, -2739.6, 318, -2745]); for (const f of Face.ring(c)) { g.use(GL.clear); plain(g, f, Y1 + 0.16, Y1 + 1.5); g.use(B.frame); slab(g, f, -0.15, Y1 + 1.5, f.len + 0.15, Y1 + 1.7, 0, 0.15); } g.cap(c, Y1 + 1.7); const s = F[1]!;
  { const x = 306.55 - X, z = -2738.2 - Z, h = 14.6, r = ringRect(x, z, x + 1, z + 1); g.use(B.fin).extrude(r, 0, h, { bottom: false }); if (hi) for (const q of [Face.ring(r)[0]!, Face.ring(r)[1]!]) letters(g, new Plane(q.p(0.72, 0.4, 0), [0, 1, 0], [-q.ux, 0, -q.uz]), 'sans', 'TORONTO REFERENCE LIBRARY', 1.1, 0, 0.5, { d: 0.02, face: L.letterWhite, tol: 0.02 }); }
  if (!hi) return; letters(g, s, 'geo', 'tpl', 3.6, 7.1, 2.5, { depth: 0.04, d: 0.16, face: B.frost, tol: 0.01 }); g.use(B.blue); for (const v of [7.45, 8.95]) sheet(g, s, circle(8.6, v, 0.34, 20), [], 0.2);
  // revolving door and the strip with the address
  { const x = 311.6 - X, z = -2739.9 - Z; g.use(GL.clear).cylinder([x, 0, z], [x, 2.5, z], 1.15, 1.15, 16, false); g.use(L.alu).cylinder([x, 2.5, z], [x, 2.9, z], 1.22, 1.22, 16); for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2; g.box(x + Math.cos(a) * 1.17, 1.25, z + Math.sin(a) * 1.17, 0.06, 2.5, 0.06, 'yY'); } const w = Face.from(306.95 - X, -2752 - Z, 306.95 - X, -2745.4 - Z); g.use(B.fin); slab(g, w, 0.3, 3.1, 6.4, 3.75, -0.5, 0.05); letters(g, w, 'sans', '789 YONGE STREET', 3.35, 3.3, 0.3, { center: true, d: 0.06, face: L.letterWhite, tol: 0.03 }); }
}
/** One wall of glass across the hill, or the slope between two of them. */
function glassWall(g: Geo, hi: boolean, s: number, y0: number, y1: number, north: boolean): void { const [a, b] = ends(s), f = north ? Face.from(...b, ...a) : Face.from(...a, ...b); g.use(B.mirror); plain(g, f, y0, y1); if (!hi) return; g.use(B.band); const n = Math.round(f.len / 1.3); for (let i = 0; i <= n; i++) { const u = lerp(0.04, f.len - 0.04, i / n); slab(g, f, u - 0.035, y0, u + 0.035, y1, 0, 0.06, 'tb'); } g.use(B.tan); slab(g, f, 0, y0 - 0.2, f.len, y0 + 0.08, 0, 0.12, 'lr'); slab(g, f, 0, y1 - 0.15, f.len, y1 + 0.1, 0, 0.14, 'lr'); }
function incline(g: Geo, hi: boolean, s0: number, y0: number, s1: number, y1: number, mat: number, up = s1 > s0): void {
  const [a, b] = ends(s0), [c, d] = ends(s1), p = (q: V2, y: number): V3 => [q[0], y, q[1]]; g.use(mat); if (up) g.quad(p(a, y0), p(b, y0), p(d, y1), p(c, y1)); else g.quad(p(b, y0), p(a, y0), p(c, y1), p(d, y1)); if (!hi || Math.abs(y1 - y0) < 0.6) return; g.use(B.band); const n = Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 2.6), mix = (q: V2, r: V2, t: number): V2 => [lerp(q[0], r[0], t), lerp(q[1], r[1], t)]; for (let i = 0; i <= n; i++) beam(g, p(mix(a, b, i / n), y0 + 0.02), p(mix(c, d, i / n), y1 + 0.02), 0.07, 0.1, [0, 1, 0], false);
}
/** The hill: a section that climbs from the corner in three steps of mirror glass and falls the same way behind, between walls of brick. */
function hill(g: Geo, hi: boolean): void {
  // brick terrace at its foot
  const foot = loc([311.8, -2813, 311.8, -2761.2, 330.6, -2742.4, 374, -2742.4, 374, -2744.5, 386, -2744.5, 386, -2800, 372.5, -2813.4]); g.use(B.brick); for (const f of Face.ring(foot)) { plain(g, f, P1, 14.4); if (hi) { g.use(B.coping); slab(g, f, 0, 14.1, f.len, 14.4, 0, 0.05, 'lr'); g.use(B.brick); } } roof(g, foot, 13.6, 0.8, B.brick, M.concreteDark, 0.35);
  for (const [k, s] of [[3083, 3092.7, 3102.3], [3187, 3173.5, 3164]].entries()) { const n = k === 1; glassWall(g, hi, s[0]!, 13.4, 16.6, n); incline(g, hi, s[0]!, 16.6, s[1]!, 19.8, B.slope); glassWall(g, hi, s[1]!, 19.8, 22.9, n); incline(g, hi, s[1]!, 22.9, s[2]!, 25.7, B.slope); glassWall(g, hi, s[2]!, 25.7, 29, n); }
  // eaves of ribbed bronze and the flat top
  incline(g, false, 3102.3, 29, 3101.6, 32.7, B.tan, true); incline(g, false, 3164.2, 29, 3152, 29.3, M.concreteDark); incline(g, false, 3152.2, 29.3, 3151, 32.7, B.tan); { const [a, b] = ends(3101.6), [c, d] = ends(3151); g.use(M.concreteDark).cap([...a, ...b, X1 - IN, Z1 - IN, ...d, ...c, X0 + IN, Z0 + IN], 32.7); }
  if (hi) for (const [s0, s1] of [[3102.3, 3101.6], [3152.2, 3151]] as const) { const [a, b] = ends(s0), [c, d] = ends(s1), n = Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.9); g.use(B.coping); for (let i = 0; i <= n; i++) { const t = i / n; beam(g, [lerp(a[0], b[0], t), 29.1, lerp(a[1], b[1], t)], [lerp(c[0], d[0], t), 32.7, lerp(c[1], d[1], t)], 0.1, 0.12, [0, 1, 0], false); } }
  // the four walls, whose upper edge climbs with the steps; what stands above them is clad in bronze
  const W = Face.from(X0, Z0, X0, Z1), S = Face.from(X0, Z1, X1, Z1), E = Face.from(X1, Z1, X1, Z0), N = Face.from(X1, Z0, X0, Z0), len = W.len, at = (s: number): number => s - 3063.2; // metres from the corner at which a diagonal arrives
  const top = (d0: number, d1: number): V2[] => [[d0, 16.9], [d1, 31.2], [d1 + 1.2, 31.2], [d1 + 1.2, 27.7]];
  for (const [f, turned, off] of [[W, true, 0], [S, false, 0], [E, true, 1], [N, false, 1]] as const) { const d0 = off ? 3202.3 - 3187.6 : at(3080.5), d1 = off ? 3202.3 - 3160.5 : at(3106.5), T = top(d0, d1), L_ = f.len, u = (d: number): number => (turned ? L_ - d : d), poly: V2[] = [[u(d0), P1], ...T.map(([d, y]): V2 => [u(d), y]), [u(len), 27.7], [u(len), P1]]; g.use(B.brick); sheet(g, f, turned ? [...poly].reverse() : poly); for (const [k, q] of [[0, 1], [1, 2], [3, 4]] as const) { const e = [...T.map(([d, y]): V2 => [u(d), y]), [u(len), 27.7] as V2], a = e[k]!, b = e[q]!; g.use(B.coping); const [p, r] = a[0] < b[0] ? [a, b] : [b, a]; g.quad(f.p(p[0], p[1], 0.02), f.p(r[0], r[1], 0.02), f.p(r[0], r[1], -0.6), f.p(p[0], p[1], -0.6)); }
    { const [p, q, r] = off ? [37.6, 49.7, 50.9] : [38.7, 38.7, 38], c = ([[p, 27.5], [len, 27.5], [len, 32.7], [r, 32.7], [q, 29.3], [p, 29]] as V2[]).map(([d, y]): V2 => [u(d), y]); g.use(B.tan); sheet(g, f, turned ? c.reverse() : c, [], -IN); if (hi) { g.use(B.coping); for (let d = 52; d < len; d += 1.4) slab(g, f, u(d) - 0.05, 27.5, u(d) + 0.05, 32.7, -IN, 0.06 - IN, 'tb'); } g.use(B.coping); const [x, y] = [u(d1 + 1.2), u(len)].sort((a, b) => a - b) as [number, number]; g.quad(f.p(x, 27.7, 0), f.p(y, 27.7, 0), f.p(y, 27.7, -0.6), f.p(x, 27.7, -0.6)); }
    if (hi) { const back = f.back(-0.6), P: V2[] = [[u(d0), 13.6], ...T.map(([d, y]): V2 => [u(d), y])]; const q = P.map(([a, y]): V2 => [f.len - a, y]), poly2: V2[] = [q[0]!, q[1]!, q[2]!, q[3]!, [q[3]![0], 13.6]]; g.use(B.brick); sheet(g, back, poly2); for (const [d, a, b] of [[d0, P1, 16.9], [d1 + 1.2, 27.7, 31.2]] as const) g.quad2(f.p(u(d), a, 0), f.p(u(d), a, -0.6), f.p(u(d), b, -0.6), f.p(u(d), b, 0)); } }
  { const j = ringRect(374 - X, Z1, X1, -2742.4 - Z); g.use(B.brick).extrude(j, P1, 27.7, { bottom: false, topMat: M.concreteDark }); }
  // dark louvres round the plant on the roof, with bronze ends
  const R = loc([369.57, -2782.94, 344.28, -2757.85, 352.96, -2749.12, 352.08, -2747.4, 356.49, -2747.4, 356.5, -2752.39, 372.79, -2752.33, 377.23, -2747.86, 382.04, -2747.84, 382.12, -2770.31]); for (const f of Face.ring(R)) { const long = f.len > 14; g.use(long ? B.louvre : B.tan); plain(g, f, 32.7, 36.5); if (hi && long) { for (let v = 33; v < 36.4; v += 0.5) slab(g, f, 0, v, f.len, v + 0.1, 0, 0.12, 'lr'); g.use(B.tan); for (const u of [0, f.len - 0.8]) slab(g, f, u, 32.7, u + 0.8, 36.5, 0, 0.16, 'tb'); } } g.use(M.concreteDark).cap(R, 36.5);
}
/** The hall at the northeast corner: a roof of glass and metal that leans against the library, brick gable, columns below. */
function salon(g: Geo, hi: boolean): void {
  const x0 = 383.6 - X, x1 = 405.4 - X, z0 = -2814 - Z, z1 = -2802.4 - Z, lo = 5.7, up = 11.3; g.use(B.slope); g.quad([x1, lo, z0], [x0, lo, z0], [x0, up, z1], [x1, up, z1]); if (hi) { g.use(B.grey); for (let i = 0; i <= 12; i++) { const x = lerp(x0, x1, i / 12); beam(g, [x, lo + 0.04, z0], [x, up + 0.04, z1], 0.1, 0.12, [0, 1, 0], false); } }
  const e = Face.from(x1, z1, x1, z0); g.use(B.brick); sheet(g, e, [[0, SOFF], [e.len, SOFF], [e.len, lo + 0.15], [0, up + 0.15]], [], 0.02); g.use(B.coping); const a = e.p(0, up + 0.18, -0.14), b = e.p(e.len, lo + 0.18, -0.14); beam(g, a, b, 0.4, 0.14);
  if (hi) { letters(g, e, 'sans', 'THE BRAM & BLUMA APPEL SALON', 0.7, 5, 0.42, { d: 0.05, depth: 0.03, face: L.letterWhite, tol: 0.03, sx: 0.88 }); const f = Face.ring(GROUND)[5]!; g.use(B.concrete); slab(g, f, 0, 5.4, f.len, 5.72, 0, 0.15); }
}
function make(hi: boolean): Geo { const g = new Geo(); podium(g, hi); cube(g, hi); hill(g, hi); salon(g, hi); if (hi) for (const [x, z] of [[314.4, -2762.5], [320.6, -2756.4], [326.8, -2750.2]] as const) flagOnPole(g, x - X, 13.6, z - Z, 6, 1.2, [1, 0], x > 326 ? 'toronto' : x < 315 ? 'ontario' : 'canada'); return clean(g); }
const lamp = (x: number, y: number, z: number, i = 12, range = 10): NonNullable<LandmarkBuild['lights']>[number] => ({ pos: [x - X, y, z - Z], color: [1, 0.86, 0.64], intensity: i, range });
export const REFERENCE_LIBRARY: LandmarkDef = {
  id: 'reference-library', name: 'Toronto Reference Library', blurb: 'Raymond Moriyama let its storeys step back from the street, 1977. Behind the orange brick, galleries of books wind round a hall five floors high.', x: X, z: Z, yaw: 0,
  clear: [[306, -2824, 306, -2737, 409, -2737, 409, -2815, 384, -2815, 346, -2815, 332, -2824]], view: lookFrom(291, -2716, 330, -2762),
  build: (): LandmarkBuild => ({
    geo: make(true), far: make(false), solid: [GROUND.map((v, i) => v + (i % 2 ? Z : X)), [306.55, -2738.2, 306.55, -2737.2, 307.55, -2737.2, 307.55, -2738.2]], loose: COLUMNS.map(([x, z]) => [x, z, 0.4] as const),
    lights: [lamp(309, 3.4, -2740, 18, 12), lamp(309, 3.4, -2748, 12), lamp(309, 3.5, -2775), lamp(309, 3.5, -2798), lamp(345, 3.5, -2739.4), lamp(375, 3.5, -2739.4)],
  }),
};
