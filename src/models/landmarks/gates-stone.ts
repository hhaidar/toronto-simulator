/** Stonework of the Princes' Gates: blocks of cast stone in the tones that eighty years of repairs have left, mouldings with eggs and dentils, columns, railings of wrought iron. */
import type { Geo, V2, V3 } from '../../core/geo.ts';
import { defineMaterial } from '../../core/materials.ts';
import { TAU, along, lerp, sweep, v3 } from './kit.ts';
import { hash } from './masonry.ts';
import type { Sheet } from './letters.ts';

const mat = (n: string, color: V3, rough: number, o: object = {}) => defineMaterial(`lm.pg.${n}`, { color, rough, ...o }), GRAIN = { tex: 'granite', texSize: 1.1 }, /** (the name makes it carved stone: isCarved in src/world/mats.ts) */ carved = (n: string, color: V3, rough: number) => defineMaterial(`carved.${n}`, { color, rough });
/** Cast stone with crushed granite in it: walls, blocks put in later, old blocks that have gone dark, joints. */
export const S = {
  wall: mat('stone', [0.765, 0.69, 0.58], 0.86, GRAIN), warm: mat('stone.warm', [0.735, 0.65, 0.53], 0.88, GRAIN), pale: mat('stone.pale', [0.82, 0.765, 0.665], 0.84, GRAIN), dark: mat('stone.dark', [0.67, 0.595, 0.49], 0.9, GRAIN),
  trim: mat('stone.trim', [0.8, 0.745, 0.65], 0.84, GRAIN), shaft: mat('stone.shaft', [0.835, 0.78, 0.68], 0.8, GRAIN), joint: mat('joint', [0.4, 0.35, 0.285], 0.95), soot: mat('stone.soot', [0.46, 0.4, 0.33], 0.92, GRAIN), cut: mat('letters', [0.37, 0.31, 0.24], 0.95),
  lead: mat('lead', [0.4, 0.42, 0.45], 0.55, { metal: 0.35 }), grey: mat('plinth.grey', [0.47, 0.475, 0.48], 0.75), iron: mat('iron', [0.035, 0.036, 0.04], 0.45, { metal: 0.4 }), pole: mat('pole', [0.86, 0.87, 0.87], 0.35, { metal: 0.3 }), steel: mat('steel', [0.68, 0.69, 0.7], 0.32, { metal: 0.9 }),
  bronze: mat('bronze', [0.23, 0.17, 0.11], 0.45, { metal: 0.8 }), door: mat('door', [0.16, 0.115, 0.075], 0.6),
  /** Carved: dirt lies in the folds. */ carved: carved('buff', [0.77, 0.7, 0.59], 0.86), white: carved('white', [0.85, 0.82, 0.755], 0.82), victory: carved('victory', [0.9, 0.89, 0.86], 0.62), rust: carved('rust', [0.56, 0.44, 0.31], 0.78),
} as const;

/** Tone of a block: most like the wall, many warmer, some new and pale, a few gone dark. */
const tone = (r: number): number => (r < 0.5 ? S.wall : r < 0.74 ? S.warm : r < 0.91 ? S.pale : S.dark);
export interface AshlarOpts { /** height of a course */ course?: number; /** mean length of a block */ len?: number; seed?: number; /** what an opening takes out of a course between two heights, [from, to] in u */ gap?: (v0: number, v1: number) => [V2, V2] | null; d?: number; /** one tone for all */ mat?: number; /** the wall is curved: no flat piece is longer than this */ bend?: number }
/** Wall of blocks laid in courses with thin dark joints between them. `hi` off: one plain surface. */
export function ashlar(g: Geo, f: Sheet, u0: number, v0: number, u1: number, v1: number, hi: boolean, o: AshlarOpts = {}): void {
  const n = Math.max(1, Math.round((v1 - v0) / (o.course ?? 0.62))), h = (v1 - v0) / n, len = o.len ?? 1.35, d = o.d ?? 0, seed = o.seed ?? 1, J = 0.0055;
  const piece = (a0: number, a1: number, b0: number, b1: number, y0: number, y1: number, m: number, out: number): void => { if (Math.max(b0 - a0, b1 - a1) < 0.02) return; const cuts = o.bend ? Math.ceil((b0 - a0) / o.bend) : 1; if (cuts > 1) { for (let i = 0; i < cuts; i++) piece(lerp(a0, b0, i / cuts), lerp(a1, b1, i / cuts), lerp(a0, b0, (i + 1) / cuts), lerp(a1, b1, (i + 1) / cuts), y0, y1, m, out); return; } g.use(m); const A = f.p(a0, y0, out), B = f.p(b0, y0, out), C = f.p(b1, y1, out), D = f.p(a1, y1, out), k = hash(a0 * 3.1 + seed, y0) * 7; g.quad(A, B, C, D, [[a0 + k, y0], [b0 + k, y0], [b1 + k, y1], [a1 + k, y1]]); };
  for (let c = 0; c < n; c++) {
    const y0 = v0 + c * h, y1 = y0 + h, gap = o.gap?.(y0, y1) ?? null, runs: [V2, V2][] = gap ? [[[u0, u0], gap[0]], [gap[1], [u1, u1]]] : [[[u0, u0], [u1, u1]]];
    for (const [a, b] of runs) { const L = Math.max(b[0] - a[0], b[1] - a[1]); if (L < 0.03) continue; if (!hi) { piece(a[0], a[1], b[0], b[1], y0, y1, S.wall, d); continue; }
      piece(a[0], a[1], b[0], b[1], y0, y1, S.joint, d - 0.012); const k = Math.max(1, Math.round(L / len)), shift = k > 1 ? (c % 2 ? 0.27 : -0.2) + (hash(c, seed) - 0.5) * 0.24 : 0, at = (i: number): number => (i <= 0 ? 0 : i >= k ? 1 : (i + shift) / k);
      for (let i = 0; i < k; i++) { const t0 = at(i), t1 = at(i + 1), r = hash(c * 7.3 + seed * 1.9, i * 3.7 + a[0]); piece(lerp(a[0], b[0], t0) + (i ? J : 0), lerp(a[1], b[1], t0) + (i ? J : 0), lerp(a[0], b[0], t1) - (i < k - 1 ? J : 0), lerp(a[1], b[1], t1) - (i < k - 1 ? J : 0), y0 + J, y1 - J, o.mat ?? tone(r), d); } }
  }
}

/** Places along a plan path, about `step` apart on every straight piece, looking outwards: [x, z, ux, uz, length of the piece]. */
export function stations(path: readonly number[], closed: boolean, step: number, out = 0): [number, number, number, number][] {
  const n = path.length / 2, r: [number, number, number, number][] = [];
  for (let i = 0; i < (closed ? n : n - 1); i++) { const j = (i + 1) % n, ax = path[i * 2]!, az = path[i * 2 + 1]!, dx = path[j * 2]! - ax, dz = path[j * 2 + 1]! - az, L = Math.hypot(dx, dz); if (L < step * 0.7) continue; const k = Math.max(1, Math.round(L / step)), ux = dx / L, uz = dz / L; for (let q = 0; q < k; q++) { const t = ((q + 0.5) / k) * L; r.push([ax + ux * t - uz * out, az + uz * t + ux * out, ux, uz]); } }
  return r;
}
/** Dentils: small blocks w wide, h high, standing out by `t` from the line `out` before the path. */
export function dentils(g: Geo, path: readonly number[], closed: boolean, y: number, out: number, w: number, h: number, t: number, step: number): void {
  for (const [x, z, ux, uz] of stations(path, closed, step, out)) { const P = (e: number, v: number, d: number): V3 => [x + ux * e - uz * d, y + v, z + uz * e + ux * d], a = -w / 2, b = w / 2; g.quad(P(a, 0, t), P(b, 0, t), P(b, h, t), P(a, h, t)); g.quad(P(a, 0, 0), P(a, 0, t), P(a, h, t), P(a, h, 0)); g.quad(P(b, 0, t), P(b, 0, 0), P(b, h, 0), P(b, h, t)); g.quad(P(a, 0, 0), P(b, 0, 0), P(b, 0, t), P(a, 0, t)); }
}
/** Eggs between darts on a quarter-round moulding. */
export function eggs(g: Geo, path: readonly number[], closed: boolean, y: number, out: number, h: number, step: number, n = 7): void {
  for (const [x, z, ux, uz] of stations(path, closed, step, out)) {
    const lump = (u: number, v: number, ru: number, rv: number, rd: number): void => { const at = (a: number, e: number): number => { const c = Math.cos(a) * Math.cos(e), s = Math.sin(a) * Math.cos(e), q = Math.sin(e), N = v3.norm([(c / ru) * ux - (q / rd) * uz, s / rv, (c / ru) * uz + (q / rd) * ux]); return g.v([x + ux * (u + c * ru) - uz * q * rd, y + v + s * rv, z + uz * (u + c * ru) + ux * q * rd], N, u, v); }, a = Array.from({ length: n }, (_, i) => at((i / n) * TAU, 0)), b = Array.from({ length: n }, (_, i) => at((i / n) * TAU, 0.85)), top = at(0, Math.PI / 2); for (let i = 0; i < n; i++) { const j = (i + 1) % n; g.tri(a[i]!, a[j]!, b[j]!); g.tri(a[i]!, b[j]!, b[i]!); g.tri(b[i]!, b[j]!, top); } };
    lump(0, h * 0.5, step * 0.27, h * 0.46, h * 0.36); const P = (e: number, v: number, d: number): V3 => [x + ux * e - uz * d, y + v, z + uz * e + ux * d]; for (const s of [-1, 1]) { const c = s * step * 0.5, w = step * 0.075; g.quad(P(c - w * 0.3, h * 0.05, 0.015), P(c, h * 0.05, 0.05), P(c, h * 0.95, 0.05), P(c - w, h * 0.95, 0.015)); g.quad(P(c, h * 0.05, 0.05), P(c + w * 0.3, h * 0.05, 0.015), P(c + w, h * 0.95, 0.015), P(c, h * 0.95, 0.05)); }
  }
}
/** Moulding along a path with the under side of what it carries: profile as in kit.sweep. */
export const course = (g: Geo, path: number[], closed: boolean, profile: V2[], y: number, m: number): void => { g.use(m); sweep(g, path, closed, profile, y, !closed); };

/** Shaft of drums with fine joints, swelling a little: from y0 to y1, radius r0 to r1. */
export function shaft(g: Geo, x: number, z: number, y0: number, y1: number, r0: number, r1: number, hi: boolean, drums: number, segs = 36): void {
  if (!hi) { g.lathe(x, z, [[r0, y0], [lerp(r0, r1, 0.5) + 0.012, (y0 + y1) / 2], [r1, y1]], 10); return; } const r = (t: number): number => lerp(r0, r1, t < 0.3 ? t * 0.35 : 0.105 + ((t - 0.3) / 0.7) * 0.895), J = 0.006;
  for (let i = 0; i < drums; i++) { const a = i / drums, b = (i + 1) / drums, A = lerp(y0, y1, a), B = lerp(y0, y1, b), p: V2[] = [[r(a) - J, A], [r(a), A + J]]; for (let k = 1; k < 3; k++) p.push([r(lerp(a, b, k / 3)), lerp(A, B, k / 3)]); p.push([r(b), B - J], [r(b) - J, B]); g.use(hash(i, x * 3.1 + z) < 0.24 ? S.trim : S.shaft); g.lathe(x, z, p, segs); }
}
/** Attic base of a column: plinth, two rolls with a hollow between them. */
export function base(g: Geo, x: number, z: number, y: number, r: number, h: number, hi: boolean): void {
  const w = r * 2.72; g.use(S.trim); g.box(x, y + h * 0.15, z, w, h * 0.3, w, 'y'); if (!hi) { g.lathe(x, z, [[r * 1.3, y + h * 0.3], [r, y + h]], 10); return; }
  const p: V2[] = [], roll = (c: number, R: number, y0: number, y1: number): void => { for (let i = 0; i <= 6; i++) { const a = -Math.PI / 2 + (i / 6) * Math.PI; p.push([c + Math.cos(a) * R, lerp(y0, y1, 0.5 + Math.sin(a) / 2)]); } }; roll(r * 1.24, r * 0.12, y + h * 0.3, y + h * 0.55); p.push([r * 1.17, y + h * 0.57], [r * 1.1, y + h * 0.65], [r * 1.12, y + h * 0.72]); roll(r * 1.12, r * 0.08, y + h * 0.73, y + h * 0.88); p.push([r * 1.05, y + h * 0.9], [r, y + h]); g.lathe(x, z, p, 36);
}
/** Doric column of the colonnades: low round foot, shaft of drums, ring, cushion, square slab. */
export function doric(g: Geo, x: number, z: number, y0: number, y1: number, r: number, hi: boolean): void {
  g.use(S.trim); const t = r * 0.8, hc = 0.62, b = y1 - hc; if (hi) g.lathe(x, z, [[r * 1.2, y0 - 0.3], [r * 1.2, y0 + 0.24], [r * 1.16, y0 + 0.28], [r * 1.02, y0 + 0.3]], 32); shaft(g, x, z, hi ? y0 + 0.3 : y0, b, r, t, hi, 4, 32); g.use(S.trim);
  if (hi) g.lathe(x, z, [[t, b], [t * 1.09, b + 0.02], [t * 1.09, b + 0.06], [t, b + 0.08], [t, b + 0.22], [t * 1.07, b + 0.24], [t * 1.07, b + 0.27], [t * 1.24, b + 0.36], [t * 1.34, b + 0.43]], 32); else g.lathe(x, z, [[t, b], [t * 1.3, b + 0.43]], 10); g.box(x, y1 - 0.095, z, t * 2.86, 0.19, t * 2.86);
}
/** Panel of wrought iron between two columns: bars with points, two rails, scrolls on top. `leaves`: it is a gate. */
export function ironwork(g: Geo, a: V2, b: V2, y: number, h: number, leaves: boolean, hi: boolean): void {
  g.use(S.iron); const L = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L, P = (u: number, v: number, d = 0): V3 => [a[0] + ux * u - uz * d, y + v, a[1] + uz * u + ux * d], bar = (u: number, v0: number, v1: number, r: number, tip = false): void => { g.cylinder(P(u, v0), P(u, v1), r, r, 4, false); if (tip) g.cylinder(P(u, v1), P(u, v1 + 0.12), r * 1.5, 0, 4, false); }, rail = (v: number, t = 0.022): void => { g.cylinder(P(0, v), P(L, v), t, t, 4, false); };
  for (const v of [0.18, 0.95, h - 0.28]) rail(v); const n = Math.max(2, Math.round(L / (hi ? 0.135 : 0.5))); for (let i = 0; i <= n; i++) bar((i / n) * L, 0.06, h - 0.02, i === 0 || i === n || (leaves && i === n >> 1) ? 0.032 : hi ? 0.0105 : 0.02, hi); if (!hi) return;
  const curl = (u: number, v: number, r: number, s: number, up: number): void => { g.tube(Array.from({ length: 11 }, (_, i) => { const t = i / 10, q = up + s * t * 5.6, R = r * (1 - 0.72 * t); return P(u + Math.cos(q) * R * s, v + Math.sin(q) * R); }), 0.011, 4, false); };
  for (let i = 0; i < 3; i++) { const u = ((i + 0.5) / 3) * L; for (const s of [-1, 1]) { curl(u + s * 0.13, h + 0.1, 0.13, s, 0.4); curl(u + s * 0.13, 0.56, 0.12, s, -0.6); } } g.cylinder(P(L / 2, h), P(L / 2, h + 0.42), 0.02, 0.006, 4, false);
}
/** Smooth line through a curved path as places with their direction: x, z, ux, uz at the part `t` of it. */
export const lineAt = (p: number[], t: number): [number, number, number, number] => { const q = along(p, t); return [q.x, q.z, q.dx, q.dz]; };
