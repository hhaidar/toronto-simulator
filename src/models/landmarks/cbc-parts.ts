/** Pieces the Canadian Broadcasting Centre repeats: the emblem, the frame with its windows, grids of thin bars, dishes, painted quarter circles, the seated figure. */
import { Geo, m4, rng, type V2, type V3 } from '../../core/geo.ts';
import { defineMaterial } from '../../core/materials.ts';
import { C, DEEP, H, HP, P, ROWS } from './cbc-plan.ts';
import { D2R, Face, TAU, boss, lerp, rect, reveal, sheet, slab } from './kit.ts';
import type { Sheet } from './letters.ts';

/** Round mark of the broadcaster in a plain drawing of our own: a disc in a close ring of eight equal segments with rounded heads. */
export function gem(g: Geo, hi: boolean, f: Face, u: number, v: number, r: number, mat: number, d = 0.02, depth = 0): void {
  const at = (a: number, q: number): V2 => [u + Math.cos(a) * q * r, v + Math.sin(a) * q * r], put = (l: V2[]) => { if (depth && hi) boss(g, f, l, d, d + depth); else sheet(g, f, l, [], d + depth); }, n = hi ? 4 : 1, m = hi ? 20 : 8; g.use(mat);
  put(Array.from({ length: m }, (_, i) => at((i / m) * TAU, 0.33))); const w = 0.355, gap = 0.02; // sides of a segment run beside the ray between two of them
  for (let k = 0; k < 8; k++) { const c = (k / 8) * TAU, side = (q: number, s: number): V2 => at(c + s * (TAU / 16 - Math.asin(gap / q)), q), L: V2[] = [side(0.4, 1), at(c, 0.4), side(0.4, -1)]; for (let i = 0; i <= n * 2; i++) { const t = -1 + i / n; L.push(at(c + t * w, 0.78 + 0.22 * Math.sqrt(Math.max(0, 1 - t * t)))); } put(L); }
}
/** Bow through points: `n` steps between two of them. */
export const bow = (q: readonly (readonly [number, number])[], n = 4): V2[] => { const o: V2[] = [], at = (i: number) => q[Math.max(0, Math.min(q.length - 1, i))]!; for (let i = 0; i + 1 < q.length; i++) for (let k = 0; k < n; k++) { const t = k / n, [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)], f = (j: 0 | 1) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t); o.push([f(0), f(1)]); } o.push([...at(q.length - 1)] as V2); return o; };

/** Opening of the frame: from, to, row, what fills it: four windows, two one above the other, nothing. */
export type Bay = readonly [u0: number, u1: number, row: number, kind: 'win' | 'half' | 'open'];
/** Bays between the piers a and b (numbers count towards the start or the end of the face, `at` gives the middle of a pier along it). */
export const bays = (at: (k: number) => number, ks: readonly number[], rows: readonly number[], kind: Bay[3] = 'win'): Bay[] => ks.flatMap((k) => { const p = at(k), q = at(k + 1), a = Math.min(p, q) + HP, b = Math.max(p, q) - HP; return rows.map((r): Bay => [a, b, r, kind]); });

/** Four windows behind a cross of red metal; the narrow lights lie at the outer edges. */
function windows(g: Geo, hi: boolean, f: Face, [u0, u1, row, kind]: Bay): void {
  const [v0, v1] = ROWS[row]!, um = (u0 + u1) / 2, vm = (v0 + v1) / 2, bw = 0.33, bh = 0.31, out = -0.1, cols: V2[] = kind === 'half' ? [[u0, u1]] : [[u0, um - bw], [um + bw, u1]]; g.use(C.cross);
  if (!hi) { sheet(g, f, rect(u0, vm - bh, u1, vm + bh), [], out); if (kind === 'win') sheet(g, f, rect(um - bw, v0, um + bw, v1), [], out + 0.02); return; }
  if (kind === 'win') slab(g, f, um - bw, v0, um + bw, v1, -DEEP, out, 'tb'); for (const [a, b] of cols) slab(g, f, a, vm - bh, b, vm + bh, -DEEP, out - 0.02, 'lr');
  g.use(C.frame); cols.forEach(([a, b], i) => { const us = kind === 'half' ? [0.24, 0.72] : i ? [0.32, 0.79] : [0.21, 0.68]; ([[v0, vm - bh, 0.15, 0.7], [vm + bh, v1, 0.31, 0.85]] as const).forEach(([c, d, p, q]) => { for (const t of us) { const u = lerp(a, b, t); slab(g, f, u - 0.035, c, u + 0.035, d, -DEEP, -DEEP + 0.08, 'tb'); } for (const t of [p, q]) { const v = lerp(c, d, t); g.quad(f.p(a, v - 0.03, -DEEP + 0.065), f.p(b, v - 0.03, -DEEP + 0.065), f.p(b, v + 0.03, -DEEP + 0.065), f.p(a, v + 0.03, -DEEP + 0.065)); } }); });
}
/** Joints between the panels: upright and level lines a finger wide. */
export function lines(g: Geo, f: Face, us: readonly [number, number, number][], vs: readonly [number, number, number][], d = 0.006, w = 0.02): void {
  g.use(C.joint); for (const [u, a, b] of us) g.quad(f.p(u - w, a, d), f.p(u + w, a, d), f.p(u + w, b, d), f.p(u - w, b, d)); for (const [v, a, b] of vs) g.quad(f.p(a, v - w, d), f.p(b, v - w, d), f.p(b, v + w, d), f.p(a, v + w, d));
}
/** Stretch of the concrete frame over the arcade from u = a to b: panels with openings, a parapet as thick as a pier; what is open shows the frame from behind too. */
export function frame(g: Geo, hi: boolean, f: Face, a: number, b: number, list: readonly Bay[], o: { ends?: string; foot?: number } = {}): void {
  const { ends = 'lr', foot = H.soffit } = o, T = HP * 2, loop = ([u0, u1, r]: Bay) => rect(u0, ROWS[r]![0], u1, ROWS[r]![1]), K = f.back(-T), L = f.len, m = (u: number) => L - u; g.use(C.con);
  sheet(g, f, rect(a, foot, b, H.top), list.map(loop)); g.quad(f.p(a, H.top), f.p(b, H.top), f.p(b, H.top, -T), f.p(a, H.top, -T)); g.quad(K.p(m(b), H.terrace), K.p(m(a), H.terrace), K.p(m(a), H.top), K.p(m(b), H.top));
  if (ends.includes('l')) g.quad(f.p(a, foot, -T), f.p(a, foot), f.p(a, H.top), f.p(a, H.top, -T)); if (ends.includes('r')) g.quad(f.p(b, foot), f.p(b, foot, -T), f.p(b, H.top, -T), f.p(b, H.top));
  const edge = [foot, 15.915, 25.055, 34.205, H.terrace];
  for (const q of list) { const [u0, u1, r, kind] = q; if (kind === 'open') { g.use(C.con); reveal(g, f, loop(q), 0, -T); sheet(g, K, rect(m(u1 + HP), edge[r]!, m(u0 - HP), edge[r + 1]!), [rect(m(u1), ROWS[r]![0], m(u0), ROWS[r]![1])]); continue; } if (hi) { g.use(C.con); reveal(g, f, loop(q), 0, -DEEP); } windows(g, hi, f, q); }
  if (!hi) return;
  // joints: across every pier at a quarter of the module, up the beams at a third of a bay
  const holes = list.map((q) => [q[0], ROWS[q[2]]![0], q[1], ROWS[q[2]]![1]] as const), up: [number, number, number][] = [], level: [number, number, number][] = [[43.92, a, b]], us = [...new Set(list.flatMap((q) => [q[0], q[1]]).map((u) => +u.toFixed(3)))].sort((p, q) => p - q), solid: V2[] = []; let from = a; for (let i = 0; i < us.length; i += 2) { if (us[i]! - from > 0.2) solid.push([from, us[i]!]); from = us[i + 1] ?? b; } if (b - from > 0.2) solid.push([from, b]);
  for (const [p, q] of solid) for (let v = 9.4; v < 42; v += P / 4) level.push([v, p, q]);
  for (let i = 0; i < us.length; i += 2) for (const t of [0, 1 / 3, 2 / 3, 1]) { const u = lerp(us[i]!, us[i + 1] ?? b, t), hits = holes.filter((h) => h[0] <= u + 0.01 && h[2] >= u - 0.01); up.push([u, 42.65, H.top]); const vs = [foot, 7.46, 15.22, 16.61, 24.36, 25.75, 33.51, 34.9]; for (let j = 0; j < 8; j += 2) if (hits.length) up.push([u, vs[j]!, vs[j + 1]!]); }
  lines(g, f, up, level);
}
/** Thin level bars across a glass wall every `every` metres. */
export function rungs(g: Geo, f: Face, v0: number, v1: number, every: number, lean = 0, mat = C.frame): void { g.use(mat); const n = Math.round((v1 - v0) / every); for (let i = 0; i <= n; i++) { const v = v0 + (i / n) * (v1 - v0), d = 0.03 - lean * (v - v0); g.quad(f.p(0, v - 0.035, d), f.p(f.len, v - 0.035, d), f.p(f.len, v + 0.035, d), f.p(0, v + 0.035, d)); } }

/** Level bars of an office front, on the lines of its shader: `at` shares of every storey. */
export function storeys(g: Geo, f: Face, v0: number, v1: number, floorH: number, at: readonly number[], lean = 0, w = 0.035): void { const n = Math.round((v1 - v0) / floorH); for (let i = 0; i < n; i++) for (const t of at) { const v = v0 + (i + t) * floorH, d = 0.03 - lean * (v - v0); g.quad(f.p(0, v - w, d), f.p(f.len, v - w, d), f.p(f.len, v + w, d), f.p(0, v + w, d)); } }

/** Satellite dish (the far one lies a little behind the near one, or its shadow would fall into the bowl): middle of the bowl, radius, where it looks (degrees to the east of south, over the horizon), height of the roof it stands on. */
export function dish(g: Geo, hi: boolean, x: number, y: number, z: number, r: number, az: number, el: number, base: number): void {
  const seg = hi ? 18 : 8, B: V2[] = hi ? [[0, 0], [0.42, 0.048], [0.74, 0.147], [1, 0.27]] : [[0, -0.1], [0.96, 0.17]], q = new Geo(); q.use(C.dish).lathe(0, 0, B, seg); q.lathe(0, 0, B.map(([a, b]): V2 => [a, b + 0.012]).reverse(), seg);
  if (hi) { q.lathe(0, 0, [[1, 0.27], [1.012, 0.277], [1, 0.284]], seg); q.use(C.frame); for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU + 0.5; q.tube([[Math.cos(a) * 0.88, 0.22, Math.sin(a) * 0.88], [Math.cos(a) * 0.07, 0.95, Math.sin(a) * 0.07]], 0.014, 4, false); } q.use(C.white).cylinder([0, 0.86, 0], [0, 1.02, 0], 0.085, 0.06, 8); q.use(C.grey).cylinder([0, -0.2, 0], [0, 0.02, 0], 0.13, 0.2, 8, 'bottom'); }
  const m = m4.mul(m4.translate(x, y, z), m4.mul(m4.rotY(az * D2R), m4.mul(m4.rotX((90 - el) * D2R), m4.scale(r)))); g.append(q, m); const b = m4.point(m, [0, -0.2, 0]); g.use(C.grey).cylinder([b[0], base, b[2]], [b[0], b[1] + 0.1, b[2]], r * 0.13, r * 0.09, hi ? 8 : 4, false); if (!hi) return;
  const s: V3 = [Math.cos(az * D2R), 0, -Math.sin(az * D2R)], back: V3 = [-Math.sin(az * D2R), 0, -Math.cos(az * D2R)]; for (const e of [-1, 0, 1]) g.tube([[b[0] + s[0] * e * r * 0.75 + back[0] * r * (e ? 0.1 : 0.9), base, b[2] + s[2] * e * r * 0.75 + back[2] * r * (e ? 0.1 : 0.9)], [b[0], b[1] - 0.05, b[2]]], 0.045 + r * 0.012, 5, false);
}
/** Lattice mast in red and white. */
export function mast(g: Geo, hi: boolean, x: number, z: number, y0: number, y1: number, w = 0.5): void {
  const n = Math.max(2, Math.round((y1 - y0) / 1.5)); if (!hi) { g.use(C.red).cylinder([x, y0, z], [x, y1, z], w * 0.25, w * 0.2, 3, false); return; }
  const at = (i: number, k: number): V3 => { const a = (k / 3) * TAU, r = w * 0.58; return [x + Math.cos(a) * r, lerp(y0, y1, i / n), z + Math.sin(a) * r]; }; for (let i = 0; i < n; i++) { g.use(Math.floor(i / 2) % 2 ? C.white : C.red); for (let k = 0; k < 3; k++) { g.tube([at(i, k), at(i + 1, k)], 0.03, 3, false); g.tube([at(i, k), at(i + 1, k + 1)], 0.018, 3, false); } }
  g.use(C.white).cylinder([x, y1, z], [x, y1 + 1.6, z], 0.03, 0.02, 4, 'top');
}

const INKS = ([['teal', [0.1, 0.5, 0.56]], ['orange', [0.85, 0.33, 0.1]], ['red', [0.72, 0.1, 0.1]], ['yellow', [0.88, 0.68, 0.17]], ['black', [0.07, 0.07, 0.085]], ['sky', [0.3, 0.66, 0.74]]] as const).map(([k, c]) => defineMaterial(`lm.cbc.mural.${k}`, { color: [...c], rough: 0.64 }));
/** Wall of painted squares, each with a quarter or a half of a circle in it. */
export function mural(g: Geo, hi: boolean, f: Face, u0: number, v0: number, u1: number, v1: number, size: number, seed: number, d = 0.02): void {
  const nu = Math.max(1, Math.round((u1 - u0) / size)), nv = Math.max(1, Math.round((v1 - v0) / size)), R = rng(seed), a = (u1 - u0) / nu, b = (v1 - v0) / nv;
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
    const p = Math.floor(R() * 6), q = (p + 1 + Math.floor(R() * 5)) % 6, k = Math.floor(R() * 4), half = R() < 0.35, u = u0 + i * a, v = v0 + j * b; g.use(INKS[p]!); g.quad(f.p(u, v, d), f.p(u + a, v, d), f.p(u + a, v + b, d), f.p(u, v + b, d));
    const n = hi ? 7 : 2, turn = (x: number, y: number): V2 => [[x, y], [1 - y, x], [1 - x, 1 - y], [y, 1 - x]][k] as V2, L: V2[] = half ? Array.from({ length: n + 1 }, (_, i): V2 => { const t = (i / n) * Math.PI; return turn(0.5 + Math.cos(t) * 0.5, Math.sin(t) * 0.5); }) : [turn(0, 0), ...Array.from({ length: n + 1 }, (_, i): V2 => { const t = (i / n) * (Math.PI / 2); return turn(Math.cos(t), Math.sin(t)); })];
    g.use(INKS[q]!); sheet(g, f, L.map(([x, y]): V2 => [u + x * a, v + y * b]), [], d + 0.006);
  }
}

/** Slatted bench and on it a man in bronze, wrapped in his coat, legs crossed, one hand at his cap. `f` runs along the front edge of the seat, from the left as one stands before it. */
export function sitter(g: Geo, hi: boolean, f: Face): void {
  const W = f.len, p = (u: number, v: number, d: number): V3 => f.p(u, v, d); g.use(C.slat); if (!hi) { slab(g, f, 0, 0.4, W, 0.48, -0.46, 0); slab(g, f, 0, 0.55, W, 0.98, -0.56, -0.5); }
  else {
    for (let i = 0; i < 4; i++) slab(g, f, 0, 0.41, W, 0.455, -0.115 * i - 0.1, -0.115 * i); for (let i = 0; i < 4; i++) slab(g, f, 0, 0.545 + i * 0.125, W, 0.65 + i * 0.125, -0.53 - i * 0.018, -0.49 - i * 0.018); const b = f.back(-0.49); for (let i = 0; i < 4; i++) slab(g, b, 0, 0.545 + i * 0.125, W, 0.65 + i * 0.125, 0.012 + i * 0.018, 0.045 + i * 0.018);
    g.use(C.black); for (const u of [0.32, W - 0.32]) { g.tube([p(u, 0, -0.04), p(u, 0.4, -0.08)], 0.035, 5, false); g.tube([p(u, 0, -0.52), p(u, 0.42, -0.45), p(u, 1.04, -0.565)], 0.035, 5); g.tube([p(u, 0.38, -0.04), p(u, 0.38, -0.5)], 0.03, 5); }
  }
  // the man sits right of the middle, bent forward and turned a little to his right
  const c = W * 0.62, n = hi ? 9 : 5, limb = (q: V3[], r: number[]): void => { g.tube(q.map((k) => p(c + k[0], k[1], k[2])), (t) => { const e = t * (r.length - 1), i = Math.min(r.length - 2, Math.floor(e)); return lerp(r[i]!, r[i + 1]!, e - i); }, n); }, ball = (q: V3, r: V3, s = n + 3) => { const k = p(c + q[0], q[1], q[2]); g.ellipsoid(k, [r[0], r[1], r[2]], s, hi ? 8 : 4); }; g.use(C.bronze);
  limb([[0.14, 0.44, -0.3], [0.13, 0.62, -0.33], [0.07, 0.86, -0.26], [0.01, 1.05, -0.17], [-0.04, 1.14, -0.12]], [0.24, 0.235, 0.24, 0.185, 0.085]); limb([[0.2, 0.3, -0.12], [0.17, 0.5, -0.17]], [0.225, 0.2]);
  limb([[0.13, 0.53, -0.2], [-0.05, 0.6, 0.02], [-0.2, 0.62, 0.2], [-0.27, 0.42, 0.26], [-0.34, 0.2, 0.33]], [0.13, 0.115, 0.092, 0.08, 0.062]); limb([[0.02, 0.5, -0.22], [-0.03, 0.51, 0.02], [0.02, 0.49, 0.2], [0.1, 0.28, 0.2], [0.16, 0.08, 0.2]], [0.125, 0.11, 0.09, 0.076, 0.06]); if (!hi) { ball([-0.09, 1.27, -0.08], [0.11, 0.14, 0.12]); return; }
  limb([[-0.33, 0.21, 0.33], [-0.42, 0.13, 0.41], [-0.5, 0.1, 0.48]], [0.055, 0.056, 0.04]); limb([[0.16, 0.07, 0.17], [0.19, 0.05, 0.3], [0.2, 0.045, 0.42]], [0.055, 0.055, 0.042]);
  // arms: the left one over the knees, the right one up at the peak of the cap
  limb([[0.21, 1.02, -0.2], [0.24, 0.82, -0.06], [0.08, 0.7, 0.06], [-0.08, 0.7, 0.13]], [0.095, 0.085, 0.07, 0.05]); limb([[-0.16, 1, -0.17], [-0.24, 0.83, 0.02], [-0.24, 1, 0.07], [-0.2, 1.21, 0.06]], [0.092, 0.08, 0.068, 0.045]); ball([-0.18, 1.27, 0.05], [0.042, 0.06, 0.04], 8);
  // collar, head, hair, cap with its peak
  limb([[-0.13, 1.09, -0.02], [0.02, 1.13, -0.1], [0.08, 1.12, -0.2]], [0.05, 0.075, 0.055]); ball([-0.09, 1.27, -0.075], [0.088, 0.122, 0.105]); limb([[-0.115, 1.26, 0.02], [-0.135, 1.245, 0.045]], [0.026, 0.014]); ball([-0.05, 1.27, -0.135], [0.1, 0.1, 0.085]); ball([-0.075, 1.372, -0.085], [0.125, 0.045, 0.14]); ball([-0.13, 1.352, 0.04], [0.085, 0.016, 0.075]);
}
/** Is a point of the plan inside a convex ring? Part of a line inside it. */
export function within(r: readonly number[], a: V2, dir: V2): V2 | null {
  let t0 = -1e6, t1 = 1e6; const n = r.length / 2, cx = r.reduce((s, v, i) => s + (i % 2 ? 0 : v), 0) / n, cz = r.reduce((s, v, i) => s + (i % 2 ? v : 0), 0) / n;
  for (let i = 0; i < n; i++) { const j = (i + 1) % n, x = r[i * 2]!, z = r[i * 2 + 1]!, ex = r[j * 2]! - x, ez = r[j * 2 + 1]! - z; let nx = -ez, nz = ex; if ((cx - x) * nx + (cz - z) * nz < 0) { nx = -nx; nz = -nz; } const den = dir[0] * nx + dir[1] * nz, d = (a[0] - x) * nx + (a[1] - z) * nz; if (Math.abs(den) < 1e-9) { if (d < 0) return null; continue; } const t = -d / den; if (den > 0) t0 = Math.max(t0, t); else t1 = Math.min(t1, t); }
  return t1 - t0 > 0.02 ? [t0, t1] : null;
}
/** What is left of a ring on the side of a line where p·n > c (or < c with `sign` -1). */
export function cut(r: readonly number[], n: V2, c: number, sign = 1): number[] {
  const o: number[] = [], m = r.length / 2, s = (i: number) => (r[(i % m) * 2]! * n[0] + r[(i % m) * 2 + 1]! * n[1] - c) * sign; for (let i = 0; i < m; i++) { const a = s(i), b = s(i + 1), j = (i + 1) % m; if (a >= 0) o.push(r[i * 2]!, r[i * 2 + 1]!); if (a >= 0 !== b >= 0) { const t = a / (a - b); o.push(lerp(r[i * 2]!, r[j * 2]!, t), lerp(r[i * 2 + 1]!, r[j * 2 + 1]!, t)); } } return o;
}
/** Writing that runs up a wall instead of along it. */
export const upright = (f: Sheet, u: number, v: number): Sheet => ({ p: (a, b, d = 0) => f.p(u - b, v + a, d) });
