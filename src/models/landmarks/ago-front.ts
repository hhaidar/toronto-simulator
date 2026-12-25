/**
 * The front of the Art Gallery of Ontario on Dundas Street West, measured from photographs: a band of glass on fir fins that hangs over the pavement and runs past the building at both
 * ends, the Galleria Italia above it (a real room: ribs, purlins, floor and plywood wall), the two sails that stand free over McCaul and Beverley, and the ground floor with its steps
 * and doors. Everything is walked from McCaul (east) to Beverley (west), which is from left to right for somebody in the street.
 */
import { Geo, type V2, type V3 } from '../../core/geo.ts';
import { defineMaterial, Emit } from '../../core/materials.ts';
import { beam, clamp, curve, evenPath, Face, lerp, rail, rect, sheet, shift, slab, smoothPath, v3 } from './kit.ts';
import { letters, lettersWidth } from './letters.ts';
import { hall } from './halls.ts';
import { GL, L } from './mats.ts';
import { pane, type Street } from './panes.ts';
import type { PropLight } from './types.ts';

export const OX = -690, OZ = -965, R = (...r: number[]): number[] => shift(r, -OX, -OZ), P = (x: number, y: number, z: number): V3 => [x - OX, y, z - OZ];
export const F = (ax: number, az: number, bx: number, bz: number): Face => Face.from(ax - OX, az - OZ, bx - OX, bz - OZ);
type RGB = [number, number, number];
const FIR = defineMaterial('lm.ago.fir', { color: [0.71, 0.55, 0.33], rough: 0.68, tex: 'wood_planks', texSize: 0.5, noSnow: true }), RIB = defineMaterial('lm.ago.rib', { color: [0.73, 0.575, 0.355], rough: 0.66, tex: 'wood_planks', texSize: 0.7, noSnow: true, emissive: [1, 0.6, 0.28], emit: 0.16, channel: Emit.Interior });
const PLY = defineMaterial('lm.ago.plywood', { color: [0.75, 0.63, 0.46], rough: 0.72, noSnow: true, emissive: [1, 0.62, 0.32], emit: 0.55, channel: Emit.Interior }), OAK = defineMaterial('lm.ago.oak', { color: [0.76, 0.6, 0.41], rough: 0.64, tex: 'wood_planks', texSize: 1.4, noSnow: true });
const CEILING = defineMaterial('lm.ago.ceiling', { color: [0.64, 0.42, 0.25], rough: 0.7, tex: 'wood_planks', texSize: 1.6, noSnow: true }), SLOT = defineMaterial('lm.ago.slot', { color: [0.1, 0.085, 0.07], rough: 0.9, noSnow: true });
export const STEEL = defineMaterial('lm.ago.steel', { color: [0.38, 0.43, 0.48], rough: 0.64, metal: 0.3 }), TUBE = defineMaterial('lm.ago.tube', { color: [0.73, 0.75, 0.76], rough: 0.63 }), CAP = defineMaterial('lm.ago.cap', { color: [0.62, 0.64, 0.65], rough: 0.35, metal: 0.75 });
export const PIER = defineMaterial('lm.ago.pier', { color: [0.62, 0.61, 0.58], rough: 0.8, tex: 'concrete' }), DOWN = defineMaterial('lm.ago.downlight', { color: [0.9, 0.88, 0.82], rough: 0.4, noSnow: true, emissive: [1, 0.88, 0.7], emit: 6, channel: Emit.Night });
const STEP = defineMaterial('lm.ago.step', { color: [0.7, 0.69, 0.66], rough: 0.85, tex: 'concrete' }), RED = defineMaterial('lm.ago.red', { color: [0.74, 0.06, 0.05], rough: 0.45, noSnow: true }), BRONZED = defineMaterial('lm.ago.door', { color: [0.55, 0.43, 0.3], rough: 0.38, metal: 0.8, noSnow: true });
const POSTER = ([[0.86, 0.1, 0.42], [0.42, 0.16, 0.56]] as RGB[]).map((c, i) => defineMaterial(`lm.ago.banner.${i}`, { color: c, rough: 0.63, noSnow: true }));
const DUNDAS: Street = [-584.7, -1012.5, -760.4, -1012.5], JOINT: RGB = [0.44, 0.49, 0.54], TINT: RGB = [0.58, 0.79, 0.73];
const BAND = pane({ size: [1.55, 2.4], joint: [0.03, 0.035], metal: JOINT, tint: TINT, mirror: 0.14, clear: 0.74, tilt: 0.006, bulge: 0.005, street: DUNDAS }), SHELL = pane({ size: [1.556, 2.56], joint: [0.03, 0.03], metal: JOINT, tint: TINT, mirror: 0.27, clear: 0.56, tilt: 0.007, bulge: 0.005, street: DUNDAS });
const SAIL = [0.93, 1.87, 2.8].map((h) => pane({ size: [1.5, h], joint: [0.05, 0.045], metal: [0.27, 0.31, 0.33], tint: TINT, mirror: 0.15, clear: 0.62, tilt: 0.006, bulge: 0.005, street: DUNDAS })), END = pane({ size: [1.5, 2.56], joint: [0.03, 0.03], metal: JOINT, tint: TINT, mirror: 0.12, clear: 0.84 });

// ---------------------------------------------------------------- lines
export const X0 = -618.4, LEN = 130.7; const X1 = X0 - LEN, COLS = 84, W = LEN / COLS, EAST = -584.7, WEST = -760.4, ROWS = 7;
/** Upper edge of the band on the plan: a slight bow along the hall, straight beyond it. */
const lineZ = (x: number): number => (x > X0 ? lerp(-1013.75, -1010.6, (x - X0) / (EAST - X0)) : x < X1 ? lerp(-1013.75, -1009.4, (x - X1) / (WEST - X1)) : bowed(X0 - x)), bowed = (u: number): number => -1013.75 - ((4 * u * (LEN - u)) / (LEN * LEN)) * 2.05;
/** A point u metres from the east end of the hall, `off` metres behind that edge. */
export const front = (u: number, y: number, off: number): V3 => P(X0 - u, y, bowed(u) + off);
const POSTS: number[] = [...Array.from({ length: 22 }, (_, i) => lerp(EAST, X0, i / 22)), ...Array.from({ length: COLS }, (_, i) => X0 - i * W), ...Array.from({ length: 9 }, (_, i) => lerp(X1, WEST, i / 8))], LAST = POSTS.length - 1;
const FOOT = curve([[WEST, 3.8], [-749, 3.85], [-720, 3.95], [-640, 3.95], [X0, 4.15], [EAST, 4.9]]), MID = curve([[WEST, 6.1], [-749, 6.5], [-725, 7], [-640, 7.05], [EAST, 7.05]]), TOP = curve([[WEST, 8.5], [-749, 8.3], [-720, 8.1], [-640, 8.1], [X0, 8.35], [EAST, 9.1]]);
/** Post i of the band at its foot (0), its joint (1) or its top (2), d metres further in. */
const bp = (i: number, row: number, d = 0): V3 => { const x = POSTS[i]!; return P(x, [FOOT, MID, TOP][row]!(x), lineZ(x) + 1.5 - 0.75 * row + d); };
/** North wall of the galleries, the back of the hall. */
const NORTH = [X0, -1005.2, -635.6, -1005.9, -651.2, -1006.7, -661.6, -1007.2, -692.7, -1007.1, -719.5, -1007, -731.9, -1006.2, -737.9, -1005.8, X1, -1005.2];
const wallZ = (x: number): number => { for (let i = 0; i + 3 < NORTH.length; i += 2) if (x <= NORTH[i]! && x >= NORTH[i + 2]!) return lerp(NORTH[i + 1]!, NORTH[i + 3]!, (NORTH[i]! - x) / (NORTH[i]! - NORTH[i + 2]!)); return -1005.2; };

/** Section of the hall, [metres behind the edge, height]: it leans in more towards both ends. */
const MIDDLE: V2[] = [[1.3, 7.05], [1.15, 9.7], [1.55, 12.4], [2.45, 15.2], [3.75, 18], [5.5, 20.5], [8.5, 22.2]], EASTERN: V2[] = [[1.4, 7.05], [2.2, 9.7], [3.1, 12.3], [4.1, 14.9], [5.3, 17.4], [6.8, 19.4], [8.5, 20.6]], WESTERN: V2[] = [[1.35, 7.05], [1.7, 9.7], [2.4, 12.3], [3.2, 14.9], [4.3, 17.5], [5.9, 20.1], [8.5, 22]];
const FINE = 4, SECTION: number[][] = Array.from({ length: COLS + 1 }, (_, i) => {
  const u = i * W, s = (t: number) => { const c = clamp(t, 0, 1); return c * c * (3 - 2 * c); }, a = 1 - s(u / 32), b = 1 - s((LEN - u) / 25), p = MIDDLE.flatMap((m, k) => [0, 1].map((q) => m[q]! + (EASTERN[k]![q]! - m[q]!) * a + (WESTERN[k]![q]! - m[q]!) * b));
  const path = evenPath(smoothPath(p, 0.2), 0.04), n = path.length / 2; return Array.from({ length: ROWS * FINE + 1 }, (_, j) => { const k = Math.min(n - 1, Math.round((j / (ROWS * FINE)) * (n - 1))); return [path[k * 2]!, path[k * 2 + 1]!]; }).flat();
});
/** Direction out of the glass of the hall at column i, s rows up; and the point there, d metres further in. */
const sn = (i: number, s: number): V3 => { const q = SECTION[i]!, j = Math.round(s * FINE), a = Math.max(0, j - 1), b = Math.min(ROWS * FINE, j + 1), o = q[b * 2]! - q[a * 2]!, y = q[b * 2 + 1]! - q[a * 2 + 1]!, l = Math.hypot(o, y); return [0, o / l, -y / l]; };
const sp = (i: number, s: number, d = 0): V3 => { const q = SECTION[i]!, j = Math.round(s * FINE), n = sn(i, s), p = front(i * W, q[j * 2 + 1]!, q[j * 2]!); return [p[0], p[1] - n[1] * d, p[2] - n[2] * d]; };

// ---------------------------------------------------------------- pieces
/** A bar that follows points: w wide, h deep along the normals. `skip`: 'f' the side towards the glass, 'b' the one behind. */
function member(g: Geo, p: V3[], n: V3[], w: number, h: number | ((t: number) => number), skip = '', caps = true): void {
  const m = p.length - 1, H = (k: number) => (typeof h === 'number' ? h : h(k / m)) / 2; let run = 0; const c: V3[][] = p.map((q, k) => { const d = v3.sub(p[Math.min(m, k + 1)]!, p[Math.max(0, k - 1)]!), s = v3.norm(v3.cross(d, n[k]!)); return ([[-1, -1], [1, -1], [1, 1], [-1, 1]] as const).map(([i, j]) => [0, 1, 2].map((a) => q[a]! + (s[a]! * i * w) / 2 + n[k]![a]! * j * H(k)) as V3); });
  for (let k = 0; k < m; k++) { const l = v3.len(v3.sub(p[k + 1]!, p[k]!)); for (let e = 0; e < 4; e++) { if ((e === 2 && skip.includes('f')) || (e === 0 && skip.includes('b'))) continue; const f = (e + 1) % 4, b = e % 2 ? 2 * H(k) : w; g.quad(c[k]![f]!, c[k]![e]!, c[k + 1]![e]!, c[k + 1]![f]!, [[b, run], [0, run], [0, run + l], [b, run + l]]); } run += l; }
  if (caps) { const a = c[0]!, b = c[m]!; g.quad(a[0]!, a[1]!, a[2]!, a[3]!); g.quad(b[1]!, b[0]!, b[3]!, b[2]!); }
}
/** A section [out to the street, up] carried along points. */
function strip(g: Geo, p: V3[], sec: V2[], caps = false): void {
  const q = (k: number, s: V2): V3 => [p[k]![0], p[k]![1] + s[1], p[k]![2] - s[0]]; for (let k = 0; k + 1 < p.length; k++) for (let j = 0; j + 1 < sec.length; j++) g.quad(q(k, sec[j]!), q(k + 1, sec[j]!), q(k + 1, sec[j + 1]!), q(k, sec[j + 1]!));
  if (caps) { const e = p.length - 1, [a, b, c, d] = sec as [V2, V2, V2, V2]; g.quad(q(0, d), q(0, a), q(0, b), q(0, c)); g.quad(q(e, a), q(e, d), q(e, c), q(e, b)); }
}
const box = (out: number, back: number, lo: number, hi: number): V2[] => [[out, lo], [out, hi], [-back, hi], [-back, lo], [out, lo]], every = (n: number, k: number): number[] => { const l: number[] = []; for (let i = 0; i < n; i += k) l.push(i); l.push(n); return l; };

// ---------------------------------------------------------------- the band over the pavement
function band(g: Geo, glass: Geo | null, hi: boolean): void {
  const some = every(LAST, hi ? 3 : 12), line = (row: number) => some.map((i) => bp(i, row)), N = v3.norm([0, 0.3, -1]);
  if (glass) { glass.use(BAND); for (let i = 0; i < LAST; i++) for (let j = 0; j < 2; j++) glass.quad(bp(i, j), bp(i + 1, j), bp(i + 1, j + 1), bp(i, j + 1), [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]]); }
  g.use(FIR); for (let i = 0; i <= LAST; i += hi ? 1 : 4) { const e = i === 0 || i === LAST; for (let j = 0; j < 2; j++) member(g, [bp(i, j, 0.22), bp(i, j + 1, 0.22)], [N, N], e ? 0.24 : hi ? 0.09 : 0.24, e ? 0.42 : 0.34, '', e); }
  strip(g, line(0), box(-0.05, 0.42, -0.02, 0.2), true); g.use(CAP); strip(g, line(0), box(0.05, 0.44, -0.16, -0.02), true); g.use(STEEL); strip(g, line(2), box(0.05, 0.4, -0.1, 0.07), true); strip(g, line(1), box(-0.05, 0.38, -0.07, 0.07));
  for (const i of [0, LAST]) for (let j = 0; j < 2; j++) member(g, [bp(i, j, -0.02), bp(i, j + 1, -0.02)], [N, N], 0.3, 0.1); // the free ends are capped in steel
  if (hi) { g.use(L.panelWhite); for (let i = 1; i < LAST; i++) { const p = bp(i, 1, -0.045); g.quad([p[0] + 0.07, p[1] - 0.12, p[2]], [p[0] - 0.07, p[1] - 0.12, p[2]], [p[0] - 0.07, p[1] + 0.12, p[2]], [p[0] + 0.07, p[1] + 0.12, p[2]]); } }
  // what carries the ends: a long steel beam behind the lower row, arms to it
  g.use(STEEL); for (const [a, b] of [[1, 24], [LAST - 9, LAST - 1]] as const) { const p = (i: number): V3 => { const q = bp(i, 1, 1.35); return [q[0], q[1] - 0.45, q[2]]; }; strip(g, every(b - a, 6).map((i) => p(a + i)), box(0.16, 0.16, -0.22, 0.22), true); if (hi) for (let i = a; i <= b; i += 2) { beam(g, p(i), bp(i, 1, 0.3), 0.1, 0.16); beam(g, p(i), bp(i, 0, 0.35), 0.08, 0.08); } }
}

// ---------------------------------------------------------------- the Galleria Italia
const FLOOR = 7.06, SOFF = 6.35, HEAD = 19.75;
function galleria(g: Geo, glass: Geo | null, hi: boolean): void {
  if (glass) {
    glass.use(SHELL); for (let j = 0; j < ROWS; j++) for (let i = 0; i < COLS; i++) glass.quad(sp(i, j), sp(i + 1, j), sp(i + 1, j + 1), sp(i, j + 1), [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]]);
    glass.use(END); for (const i of [0, COLS]) for (let j = 0; j < ROWS; j++) { const a = sp(i, j), b = sp(i, j + 1), z = wallZ(X0 - i * W) - OZ; if (b[2] < z - 0.1) glass.quad(a, [a[0], a[1], z], [b[0], b[1], z], b, [[0, j], [(z - a[2]) / 1.5, j], [(z - b[2]) / 1.5, j + 1], [0, j + 1]]); }
  }
  const S = hi ? every(ROWS, 0.5) : [0, 2, 4, 6, 7], at = (i: number, d: number, s = S) => s.map((k) => sp(i, k, d)), nr = (i: number, s = S) => s.map((k) => sn(i, k)), cols = every(COLS, hi ? 3 : 12);
  g.use(RIB); for (let i = 0; i <= COLS; i += hi ? 3 : 6) member(g, at(i, 0.72), nr(i), hi ? 0.28 : 0.4, (t) => lerp(0.92, 0.5, t), '', false);
  for (const [s, d, h] of [[1, 0.5, 0.36], [1.75, 0.5, 0.24], [3, 0.5, 0.36], [4, 0.5, 0.36], [5, 0.5, 0.36], [6, 0.45, 0.3]] as const) if (hi || s % 2 === 1) member(g, cols.map((i) => sp(i, s, d)), cols.map((i) => sn(i, s)), hi ? 0.13 : 0.3, h, '', false);
  if (hi) {
    g.use(FIR); const rows = every(ROWS, 1); for (let i = 0; i <= COLS; i++) member(g, at(i, 0.15, rows), nr(i, rows), 0.065, 0.2, 'f', false); for (let j = 1; j < ROWS; j++) member(g, cols.map((i) => sp(i, j, 0.13)), cols.map((i) => sn(i, j)), 0.075, 0.17, 'f', false);
    // the crown: a lattice of slats under the skylight
    const c = [4.25, 5.25, 6.25, 7]; for (let i = 0; i < COLS; i++) for (const f of [0.25, 0.75]) member(g, c.map((s) => v3.lerp(sp(i, s, 1.18), sp(i + 1, s, 1.18), f)), c.map((s) => sn(i, s)), 0.05, 0.16, 'f', false);
    g.use(TUBE); for (let i = 0; i <= COLS; i += 3) { const p = sp(i, 7, 0.25), z = wallZ(X0 - i * W) - OZ - 0.05; beam(g, [p[0], HEAD - 0.1, z], sp(i, 6.25, 0.6), 0.09, 0.09, [1, 0, 0], false); }
    g.use(STEEL); for (let i = 1; i < COLS; i += 3) { const p = sp(i, 0, 1.25); g.cylinder([p[0], FLOOR, p[2]], [p[0], FLOOR + 0.05, p[2]], 0.16, 0.16, 10, 'top'); }
    g.use(OAK); for (let i = 5; i < COLS; i += 12) { const p = P(X0 - i * W, FLOOR + 0.22, wallZ(X0 - i * W) - 0.9); g.box(p[0], p[1], p[2], 1.9, 0.44, 0.75); g.box(p[0], p[1] + 0.42, p[2] + 0.32, 1.9, 0.5, 0.12); }
  }
  // floor, back wall in sheets of plywood, the light strip above it, the outside of all that over the roofs behind
  const n = hi ? 28 : 7; for (let i = 0; i < n; i++) {
    const a = Math.round((i * COLS) / n), b = Math.round(((i + 1) * COLS) / n), xa = X0 - a * W, xb = X0 - b * W, za = wallZ(xa) - OZ - 0.06, zb = wallZ(xb) - OZ - 0.06, A = front(a * W, FLOOR, 1.32), B = front(b * W, FLOOR, 1.32), q = (t: number, y: number, d = 0): V3 => [lerp(A[0], B[0], t), y, lerp(za, zb, t) - d];
    g.use(OAK); g.quad(A, [A[0], FLOOR, za], [B[0], FLOOR, zb], B); g.use(hi ? SLOT : PLY); g.quad(q(0, FLOOR), q(1, FLOOR), q(1, HEAD), q(0, HEAD)); if (hi) { g.use(PLY); const e = 0.0025; for (let k = 0; k < 5; k++) g.quad(q(e, lerp(FLOOR, HEAD, k / 5) + 0.012, 0.02), q(1 - e, lerp(FLOOR, HEAD, k / 5) + 0.012, 0.02), q(1 - e, lerp(FLOOR, HEAD, (k + 1) / 5) - 0.012, 0.02), q(e, lerp(FLOOR, HEAD, (k + 1) / 5) - 0.012, 0.02)); }
    const ta = sp(a, 7), tb = sp(b, 7), low = xb > -652 || xa < -731 ? 12.6 : 19.2; g.use(L.panelWhite); g.quad(q(0, HEAD), q(1, HEAD), [B[0], tb[1], zb], [A[0], ta[1], za]); g.use(STEEL); g.quad([B[0], low, zb + 0.4], [A[0], low, za + 0.4], [A[0], ta[1] + 0.2, za + 0.4], [B[0], tb[1] + 0.2, zb + 0.4]);
  }
  g.use(CAP); strip(g, cols.map((i) => sp(i, 7)), [[0.12, -0.02], [0.12, 0.2], [-0.75, 0.2]]); g.use(STEEL); strip(g, cols.map((i) => front(i * W, 0, 0)), [[-0.8, SOFF], [-0.8, 6.98], [-1.34, 6.98], [-1.34, FLOOR + 0.12], [-1.5, FLOOR + 0.12], [-1.5, FLOOR]]);
  for (const e of [0, COLS]) { const x = X0 - e * W, f = e ? F(x, bowed(LEN) + 0.8, x, -1004.7) : F(x, -1004.7, x, bowed(0) + 0.8); g.use(STEEL); slab(g, f, 0, SOFF, f.len, FLOOR, -0.1, 0.04); const g0 = F(x, wallZ(x), x, wallZ(x) + 0.45); if (e) slab(g, g0, 0, 12.6, g0.len, 21.9, -0.1, 0.03); else slab(g, F(x, wallZ(x) + 0.45, x, wallZ(x)), 0, 12.6, 0.45, 20.6, -0.1, 0.03); }
  // underside over the pavement: fir with dark slots and small lamps
  for (let i = 0; i < n; i++) { const a = (i / n) * LEN, b = ((i + 1) / n) * LEN, A = front(a, SOFF, 0.8), B = front(b, SOFF, 0.8); g.use(CEILING); g.quad(A, [A[0], SOFF, wallZ(X0 - a) - OZ], [B[0], SOFF, wallZ(X0 - b) - OZ], B); }
  if (!hi) return; g.use(SLOT); for (let i = 1; i < 144; i++) { const u = (i / 144) * LEN, A = front(u, SOFF - 0.006, 0.86), z = wallZ(X0 - u) - OZ; g.quad([A[0] + 0.022, A[1], A[2]], [A[0] + 0.022, A[1], z], [A[0] - 0.022, A[1], z], [A[0] - 0.022, A[1], A[2]]); }
  g.use(DOWN); for (let i = 0; i < 28; i++) for (const o of [3, 6.3]) { const p = front((i + 0.5) * (LEN / 28) + 0.45, SOFF - 0.012, o); g.disc(p, [0, -1, 0], 0.085, 8); }
}

// ---------------------------------------------------------------- the sails
/** Glazing that stands free: columns from left to right with their upper and lower ends, rows counted from the top as the panes are. */
function sail(g: Geo, glass: Geo | null, hi: boolean, top: V3[], foot: V3[], belly: number, edge: 0 | 1, rails: readonly (readonly [i0: number, t0: number, i1: number, t1: number])[]): (i: number, t: number, d?: number) => V3 {
  const n = top.length - 1, D = [0, 0.93, 2.8, 5.6, 8.4, 11.2, 14, 16.8, 19.6], len = top.map((p, i) => v3.len(v3.sub(p, foot[i]!))), raw = (i: number, t: number): V3 => { const a = Math.min(n - 1, Math.floor(i)), p = v3.lerp(v3.lerp(top[a]!, top[a + 1]!, i - a), v3.lerp(foot[a]!, foot[a + 1]!, i - a), t), b = belly * (edge ? i / n : 1 - i / n) * 4 * t * (1 - t); return [p[0], p[1], p[2] - b]; };
  const N = (i: number, t: number): V3 => { const a = Math.max(0, i - 1), b = Math.min(n, i + 1), s = clamp(t, 0.03, 0.97); return v3.norm(v3.cross(v3.sub(raw(b, s), raw(a, s)), v3.sub(raw(i, s - 0.03), raw(i, s + 0.03)))); }, at = (i: number, t: number, d = 0): V3 => v3.sub(raw(i, t), v3.scale(N(i, t), d)), T = (i: number, d: number) => Math.min(1, d / len[i]!);
  const rows = D.length - 1; if (glass) for (let j = 0; j < rows; j++) for (let i = 0; i < n; i++) { const a = D[j]!, b = D[j + 1]!; if (a >= Math.max(len[i]!, len[i + 1]!)) continue; glass.use(SAIL[Math.min(j, 2)]!); const v = (k: number) => rows - j - (Math.min(len[k]!, b) - Math.min(len[k]!, a)) / (b - a); glass.quad(raw(i, T(i, b)), raw(i + 1, T(i + 1, b)), raw(i + 1, T(i + 1, a)), raw(i, T(i, a)), [[i, v(i)], [i + 1, v(i + 1)], [i + 1, rows - j], [i, rows - j]]); }
  const col = (i: number, d: number, w: number, h: number, skip = '') => { const t = [...D.map((q) => T(i, q)).filter((q) => q < 0.999), 1]; member(g, t.map((q) => at(i, q, d)), t.map((q) => N(i, q)), w, h, skip); }, all = every(n, hi ? 1 : 3);
  g.use(FIR); for (const i of hi ? all.slice(1, -1) : all) col(i, 0.2, hi ? 0.1 : 0.26, 0.34, hi ? 'f' : ''); for (const i of [0, n]) { g.use(FIR); col(i, 0.28, 0.26, 0.5); g.use(CAP); col(i, -0.03, 0.32, 0.1); }
  g.use(FIR); for (let j = 1; j < rows; j += hi ? 1 : 2) { const k = all.filter((i) => D[j]! < len[i]! - 0.1); if (k.length > 1) member(g, k.map((i) => at(i, T(i, D[j]!), 0.16)), k.map((i) => N(i, T(i, D[j]!))), hi ? 0.1 : 0.3, 0.38, hi ? 'f' : '', false); }
  // broad glulam timbers that climb across it towards the building, one along the top, the steel beam at the foot
  g.use(RIB); for (const [i0, t0, i1, t1] of [...rails, [0, 0.075, n, 0.075]]) { const m = every(hi ? 6 : 2, 1).map((q) => q / (hi ? 6 : 2)), I = (q: number) => lerp(i0!, i1!, q), T1 = (q: number) => lerp(t0!, t1!, q); member(g, m.map((q) => at(I(q), T1(q), 0.72)), m.map((q) => N(I(q), T1(q))), 0.42, 0.5); } g.use(CAP); member(g, all.map((i) => at(i, 0, 0.12)), all.map((i) => N(i, 0)), 0.12, 0.44); g.use(STEEL); member(g, all.map((i) => at(i, 1, 0.3)), all.map((i) => N(i, 1)), 0.34, 0.6);
  if (hi) { g.use(TUBE); for (let j = 2; j < rows; j++) for (let i = 0; i < n; i++) { const a = edge ? i : i + 1, b = edge ? i + 1 : i; if (D[j + 1]! < Math.min(len[a]!, len[b]!) + 1.4) beam(g, at(a, T(a, D[j + 1]!), 0.4), at(b, T(b, D[j]!), 0.4), 0.035, 0.035, N(i, T(i, D[j]!)), false); } }
  return at;
}
const EDGE = curve([[-619.6, -1010.9], [-617.5, -1009.2], [-614.4, -1007.4], [-611.4, -1006], [-608.4, -1005], [-605.3, -1004.2], [-602.3, -1003.2], [-599.2, -1002.1], [-596.2, -1000.9], [-593.2, -999.6], [-590.1, -998.2], [-587.1, -996.5]]), RIDGE = curve([[-619.6, 22.7], [-617.5, 22.7], [-608.4, 22.5], [-602.3, 22.4], [-599.2, 22.3], [-596.2, 22], [-593.2, 21.7], [-590.1, 21.1], [-587.1, 20.5]]);
function sails(g: Geo, glass: Geo | null, hi: boolean): void {
  const s = hi ? 0.3 : 0.4, k = (a: V3, b: V3, w = s) => beam(g, a, b, w, w);
  { const n = 22, x = (i: number) => lerp(-587.1, -619.6, i / n), top = Array.from({ length: n + 1 }, (_, i) => P(x(i), RIDGE(x(i)), EDGE(x(i)))), foot = Array.from({ length: n + 1 }, (_, i) => P(lerp(-584.8, -617.5, i / n), lerp(6.4, 7.7, i / n), lerp(-1007.8, -1012.4, i / n)));
    const at = sail(g, glass, hi, top, foot, 0.5, 0, [[0, 0.62, 5, 0.09], [0.6, 1, 9.5, 0.09], [4, 1, 12.6, 0.09], [7.6, 1, 15.4, 0.09], [11, 1, 18, 0.09], [14.4, 1, 20.6, 0.09], [17.8, 1, 22, 0.24]]);
    g.use(TUBE); k(at(0, 0.04, 1.35), at(0, 0.93, 1.35)); k(at(0, 0.05, 1.4), P(-594.6, 13.8, -994.6)); k(at(7, 0.42, 1.3), P(-598.4, 13.8, -999)); k(at(14, 0.42, 1.3), P(-607, 13.4, -1001.5)); g.use(STEEL); k(at(1, 0.98, 0.8), P(-591.7, 6.7, -999.6), 0.42); k(at(10, 0.98, 0.8), P(-600.4, 6.9, -1003), 0.34);
    if (hi) { g.use(L.panelWhite); slab(g, F(-591.6, -994.1, -591.6, -1000.7), 5, 6.1, 6.2, 7.3, 0, 0.09); const a = at(0, 1, -0.1); g.face3(a, [a[0] - 0.15, a[1] + 1.25, a[2] + 0.75], [a[0] - 0.1, a[1] - 0.15, a[2] + 1.1]); g.face3(a, [a[0] - 0.1, a[1] - 0.15, a[2] + 1.1], [a[0] - 0.15, a[1] + 1.25, a[2] + 0.75]); } }
  { const n = 9, top = Array.from({ length: n + 1 }, (_, i) => v3.lerp(P(-747.9, 24.9, -1012), P(-764.2, 23, -1007.2), i / n)), foot = Array.from({ length: n + 1 }, (_, i) => v3.lerp(P(-749.6, 7, -1012.6), P(-761.6, 5.5, -1007.6), i / n));
    const at = sail(g, glass, hi, top, foot, 0.35, 1, [[3.4, 1, 0, 0.36], [6.6, 1, 0.8, 0.09], [9, 0.86, 3.4, 0.09], [9, 0.45, 6, 0.09]]);
    g.use(TUBE); k(at(1, 0.12, 1.3), P(-752.6, 13, -1000.5)); k(at(1, 0.12, 1.3), P(-757.6, 13, -998.6)); k(at(8, 0.2, 1.3), at(8, 0.97, 1.3)); k(at(6, 0.46, 1.2), P(-757.8, 12.9, -1004)); g.use(STEEL); k(at(8, 0.97, 0.8), P(-758.4, 5.7, -1004.8), 0.4); k(at(4, 0.97, 0.8), P(-754, 6.4, -1005.1), 0.34);
    g.use(CAP); const e = bp(LAST, 0, 0.3); g.box(e[0] - 0.42, e[1] + 0.42, e[2] + 0.35, 0.6, 0.85, 0.6); if (hi) { g.use(L.panelWhite); slab(g, F(-758.5, -1004.7, -758.5, -975.2), -0.02, 4.9, 1.7, 6.5, 0, 0.05); } }
}

// ---------------------------------------------------------------- the ground floor
const PIER_U = Array.from({ length: 14 }, (_, i) => 4.7 + i * 9.33).filter((_, i) => i !== 7), PIER_OFF = 3.7, DECK = 0.75, DOOR: readonly [number, number] = [60.68, 79.34];
/** Steps up to the platform, its ends as ramps; [from, to] in metres along the hall. */
const RAISED: readonly [number, number] = [0, 116.6], EDGE_OFF = 5.3, RAMP = 8;
/** Beside McCaul: a covered yard for bicycles behind two columns, a wall, dark windows behind the ramp. */
export const YARD = { x: [-595.1, -603.9], front: [-1000.4, -1004.05], back: [-997.4, -1000.6], top: 4.95 } as const;
export const platform = (): number[] => { const l: number[] = [], n = 16, [a, b] = RAISED, at = (u: number, off: number) => { const p = front(u, 0, off); l.push(p[0] + OX, p[2] + OZ); }; for (let i = n; i >= 0; i--) at(lerp(a - RAMP, b + RAMP, i / n), i === 0 || i === n ? EDGE_OFF : 4.1); at(a - RAMP, 8.3); at(b + RAMP, 8.3); return l; };
export const pierRings = (): number[][] => PIER_U.map((u) => { const p = front(u, 0, PIER_OFF), x = p[0] + OX, z = p[2] + OZ, r = 0.46; return [x - r, z - r, x - r, z + r, x + r, z + r, x + r, z - r]; }).concat([[-597, -1003.6, 0.5], [-597.7, -1005.5, 0.32], [-605.9, -1010.4, 0.25]].map(([x, z, r]) => [x! - r!, z! - r!, x! - r!, z! + r!, x! + r!, z! + r!, x! + r!, z! - r!]));
function ground(g: Geo, hi: boolean, cast: (g: Geo, hi: boolean, f: Face, v0: number, v1: number, courses: number[]) => void): void {
  const [ua, ub] = RAISED, some = every(39, hi ? 3 : 13).map((i) => lerp(ua, ub, i / 39)), H = 6.32;
  g.use(STEP); strip(g, some.map((u) => front(u, 0, 0)), [[-4.1, 0.08], [-4.1, 0.3], [-4.5, 0.3], [-4.5, 0.45], [-4.9, 0.45], [-4.9, 0.6], [-EDGE_OFF, 0.6], [-EDGE_OFF, DECK], [-8.62, DECK]]);
  for (const [u, s] of [[ua, -1], [ub, 1]] as const) { const v = u + s * RAMP, a = front(u, DECK, EDGE_OFF), b = front(v, 0.15, EDGE_OFF), c = front(v, 0.15, 8.62), d = front(u, DECK, 8.62), low = (p: V3): V3 => [p[0], 0.08, p[2]], q = [4.1, 4.5, 4.9].map((o, i) => [front(u, 0.3 + 0.15 * i, o), front(u, 0.3 + 0.15 * i, o + 0.4)] as const); if (s > 0) { g.quad(a, d, c, b); g.quad(low(a), low(b), b, a); } else { g.quad(b, c, d, a); g.quad(low(b), low(a), a, b); } for (const [p, r] of q) if (s > 0) g.quad(low(r), low(p), p, r); else g.quad(low(p), low(r), r, p); if (hi) rail(g, s > 0 ? [front(u, DECK, EDGE_OFF + 0.12), front(v, 0.15, EDGE_OFF + 0.12)] : [front(v, 0.15, EDGE_OFF + 0.12), front(u, DECK, EDGE_OFF + 0.12)], 0.95, { every: 1.6, r: 0.022, bars: 1, metal: L.alu }); }
  // glass from the platform up to the fir ceiling, then a wall of cast stone towards Beverley
  const w = LEN / 42, k = hi ? 1 : 6, q = (u: number, y: number, d = 0) => front(u, y, 8.5 - d); g.use(hall('agoLobby')); for (let i = 0; i < 36; i += k) g.quad(q(i * w, DECK), q((i + k) * w, DECK), q((i + k) * w, H), q(i * w, H), [[i * w, 0], [(i + k) * w, 0], [(i + k) * w, H - DECK], [i * w, H - DECK]]);
  cast(g, hi, F(X0 - 36 * w, wallZ(X0 - 36 * w) - 0.06, X1, -1005.26), 0.1, H, [3.2]);
  { const { x: [xe, xw], front: [fe, fw], back: [be, bw], top } = YARD, back = F(xe, be, xw, bw), shop = F(-611, -1005.06, X0, -1005.26); cast(g, hi, F(xw, bw, xw, fw), 0.1, top, []); cast(g, hi, F(xe, fe, xe, be), 0.1, top, []); cast(g, hi, F(xw, fw - 0.03, -611, -1005.03), 0.1, top, [2.1]);
    g.use(GL.dark); sheet(g, back, rect(0, 0.1, back.len, top)); g.use(SLOT); g.quad(P(xe, top, fe), P(xe, top, be), P(xw, top, bw), P(xw, top, fw)); g.use(STEEL); if (hi) for (let i = 0; i <= 8; i++) slab(g, back, clamp((i / 8) * back.len, 0.04, back.len - 0.04) - 0.04, 0.1, clamp((i / 8) * back.len, 0.04, back.len - 0.04) + 0.04, top, 0, 0.09, 'tb');
    g.use(hall('agoShop')); g.quad(shop.p(0, 0.15), shop.p(shop.len, 0.15), shop.p(shop.len, 4.35), shop.p(0, 4.35), [[0, 0], [shop.len, 0], [shop.len, 4.2], [0, 4.2]]); cast(g, hi, shop, 4.35, top, []); }
  PIER_U.forEach((u, i) => { const p = front(u, 0, PIER_OFF), way = i === 6 || i === 7; g.use(PIER); g.box(p[0], (SOFF + 0.1) / 2, p[2], 0.9, SOFF - 0.1, 0.9, 'yY'); if (!hi || !(way || i % 3 === 1)) return; const f = new Face([p[0] + 0.45, 0, p[2] - 0.455], -1, 0, 0.9), m = POSTER[way ? 0 : i % 2]!; g.use(m); slab(g, f, 0.05, 1, 0.85, way ? 5.2 : 4.2, 0, 0.03); g.use(L.panelWhite); letters(g, f, 'black', 'AGO', 0.45, way ? 4.4 : 3.5, 0.24, { center: true, d: 0.034, tol: 0.02 }); });
  g.use(PIER); for (const [x, z, w, h] of [[-597, -1003.6, 0.95, 6.9], [-597.7, -1005.5, 0.6, 6.9], [-605.9, -1010.4, 0.45, 4.6]] as const) { const p = P(x, 0, z); g.box(p[0], h / 2 + 0.05, p[2], w, h - 0.1, w, 'yY'); }
  // the way in: red letters, three pairs of doors in bronze, the name in two languages over them
  const A = q(DOOR[0] + 0.45, 0), B = q(DOOR[1] - 0.45, 0), f = Face.from(A[0], A[2], B[0], B[2], DECK), pairs = [[4.6, 6.7], [7.5, 9.8], [10.6, 12.9]] as const; g.use(PIER); for (const u of [0, f.len]) slab(g, f, u - 0.45, 0, u + 0.45, H - DECK, -0.05, 0.12);
  g.use(L.frameDark); slab(g, f, 0.45, 2.62, f.len - 0.45, 3.42, 0, 0.1); if (!hi) { g.use(RED); slab(g, f, 0.8, 0.12, 4.3, 2.5, 0.05, 0.4); return; }
  g.use(BRONZED); for (const [a, b] of pairs) { slab(g, f, a - 0.12, 0, a, 2.62, 0, 0.14); slab(g, f, b, 0, b + 0.12, 2.62, 0, 0.14); slab(g, f, a, 2.42, b, 2.62, 0, 0.14); const h = (b - a) / 2; for (const s of [0, 1]) { const u = a + s * h; slab(g, f, u, 0, u + 0.09, 2.42, 0, 0.09); slab(g, f, u + h - 0.09, 0, u + h, 2.42, 0, 0.09); slab(g, f, u + 0.09, 0, u + h - 0.09, 0.22, 0, 0.09, 'lr'); slab(g, f, u + 0.09, 2.32, u + h - 0.09, 2.42, 0, 0.09, 'lr'); const c = s ? u + 0.16 : u + h - 0.16; slab(g, f, c - 0.02, 0.75, c + 0.02, 1.75, 0.12, 0.16); } }
  g.use(PIER); slab(g, f, 0.6, 0, 4.5, 0.12, 0.1, 0.75); g.use(RED); letters(g, f, 'black', 'AGO', 2.55, 0.12, 2.35, { center: true, d: 0.5, depth: 0.32, tol: 0.02, sx: 3.6 / lettersWidth('black', 'AGO', 2.35) }); g.use(L.letterWhite); letters(g, f, 'geo', 'ART GALLERY OF ONTARIO', 3.9, 2.79, 0.42, { center: true, d: 0.11, depth: 0.03, tol: 0.022, sx: 5.9 / lettersWidth('geo', 'ART GALLERY OF ONTARIO', 0.42) });
  { // (the lettering has no accents: they are set by hand)
    const t = 'MUSEE DES BEAUX-ARTS DE L ONTARIO', h = 0.42, sx = 9.1 / lettersWidth('geo', t, h), x = 7.55, w = (s: string) => lettersWidth('geo', s, h, 0, sx), e = x + w('MUS') + w('E') * 0.45, c = x + w('MUSEE DES BEAUX-ARTS DE L') + w('I') * 0.5, D = 0.14; letters(g, f, 'geo', t, x, 2.79, h, { d: 0.11, depth: 0.03, tol: 0.022, sx });
    g.quad(f.p(e - 0.01, 3.245, D), f.p(e + 0.05, 3.245, D), f.p(e + 0.12, 3.35, D), f.p(e + 0.03, 3.35, D)); g.quad(f.p(c, 3.08, D), f.p(c + 0.035, 3.08, D), f.p(c + 0.065, 3.21, D), f.p(c + 0.005, 3.21, D)); }
  for (const u of [66.2, 70.01, 73.8]) rail(g, [front(u, DECK, EDGE_OFF + 0.4), front(u, DECK, EDGE_OFF), front(u, 0.15, 4.1)], 0.92, { every: 1.7, r: 0.022, bars: 0, metal: L.alu });
}

/** All of it; `glass` takes the panes, those further back first. */
export function agoFront(g: Geo, hi: boolean, cast: Parameters<typeof ground>[2], glass: Geo | null = null): void { ground(g, hi, cast); galleria(g, glass, hi); sails(g, glass, hi); band(g, glass, hi); }
/** Warm light in the hall, lamps under the ceiling, light from below on the sails. */
export function frontLights(): PropLight[] {
  const l: PropLight[] = []; for (let i = 0; i < 11; i++) l.push({ pos: front(6 + i * 11.87, 15.6, 6), color: [1, 0.72, 0.42], intensity: 70, range: 17 }); for (let i = 0; i < 9; i++) l.push({ pos: front(8 + i * 14.3, SOFF - 0.1, 5.2), color: [1, 0.86, 0.66], intensity: 46, range: 13, dir: [0, -1, 0], cone: 1.25 });
  for (const [x, y, z] of [[-756.4, 6.8, -1006.6], [-592, 7.4, -1004.6], [-605, 8, -1007.4]] as const) l.push({ pos: P(x, y, z), color: [1, 0.78, 0.52], intensity: 90, range: 24, dir: v3.norm([0, 1, -0.05]), cone: 1.15 }); return l;
}
