/** Lamps, columns, benches, signs and all the other things that stand and hang in a station. Frame and pieces: kit.ts. */
import { m4, type M4 } from '../../core/geo.ts';
import { LAMP, S } from '../../world/metro-surfaces.ts';
import { bins, board, Face, Geo_, line, lettersWidth, pipe, plate, quarter, Site, tube, type CutName, type V2, type V3 } from './kit.ts';
import type { Geo } from '../../core/geo.ts';

type Room = [y0: number, y1: number, left: number, right: number];
const lit = (c: readonly number[], k: number): V3 => [c[0]! * k, c[1]! * k, c[2]! * k];
/** Linear colour of the light of our lamps. */ export const WHITE = [1, 0.967, 0.904], WARM = [1, 0.946, 0.853];

/** The long lamp over the edge of a platform: two rows of panes that lean a little outwards, a spine between them, frames every two feet. */
export function wing(site: Site, x: number, y: number, s0: number, s1: number, room: Room, ends: [number, number], level = 'p'): void {
  const G = S.steelGrey, L = S.lampPlatform, q: V2[] = [[0.165, 0], [0.165, -0.04], [0.142, -0.05], [0.028, -0.098], [0.026, -0.112], [-0.026, -0.112], [-0.028, -0.098], [-0.142, -0.05], [-0.165, -0.04], [-0.165, 0]], m = [G, G, L, G, G, G, L, G, G];
  for (const [a, b] of bins(s0, s1)) { const g = site.g(-(a + b) / 2, level); for (let i = 0; i + 1 < q.length; i++) { const A = q[i]!, B = q[i + 1]!; g.use(m[i]!).quad([x + A[0], y + A[1], -a], [x + B[0], y + B[1], -a], [x + B[0], y + B[1], -b], [x + A[0], y + A[1], -b], [[a, 0], [a, Math.hypot(B[0] - A[0], B[1] - A[1])], [b, Math.hypot(B[0] - A[0], B[1] - A[1])], [b, 0]]); }
    const f = site.g(-(a + b) / 2, level, 30); for (let k = Math.ceil(a / 0.61); k * 0.61 < b; k++) { const z = -k * 0.61; f.use(G); for (const [A, B] of [[[0.142, 0.056], [0.028, 0.104]], [[-0.028, 0.104], [-0.142, 0.056]]] as [V2, V2][]) f.quad([x + A[0], y - A[1], z + 0.009], [x + B[0], y - B[1], z + 0.009], [x + B[0], y - B[1], z - 0.009], [x + A[0], y - A[1], z - 0.009]); } }
  for (const [s, e] of [[s0, 1], [s1, -1]] as const) { const g = site.g(-s, level).use(G), pts = q.map((p) => [x + p[0], y + p[1], -s] as V3); for (let i = 1; i + 1 < pts.length; i++) if (e > 0) g.face3(pts[0]!, pts[i + 1]!, pts[i]!); else g.face3(pts[0]!, pts[i]!, pts[i + 1]!); }
  site.rays.use(L).quad([x + 0.15, y - 0.08, -s0], [x - 0.15, y - 0.08, -s0], [x - 0.15, y - 0.08, -s1], [x + 0.15, y - 0.08, -s1]);
  site.rows.push({ a: [x, y - 0.09, -s0], b: [x, y - 0.09, -s1], width: 0.27, color: lit(WHITE, LAMP), down: 0.86, room, ends });
}
/** Lamps in a line under a ceiling, each a tray with a milky cover, `beat` from one to the next. From p to q, which may slope. `w` wide, one or two tubes. */
export function trays(site: Site, p: V3, q: V3, room: Room, ends: [number, number], o: { level?: string; w?: number; beat?: number; power?: number; h?: number } = {}): void {
  const { level = 'h', w = 0.2, beat = 2.44, power = LAMP * 0.8, h = 0.085 } = o, L = Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]), n = Math.max(1, Math.round((L - 1.22) / beat) + 1), u: V3 = [(q[0] - p[0]) / L, (q[1] - p[1]) / L, (q[2] - p[2]) / L], k = Math.hypot(u[0], u[2]), r: V3 = [-u[2] / k, 0, u[0] / k], up: V3 = [-r[2] * u[1], k, r[0] * u[1]];
  const step = n > 1 ? (L - 1.22) / (n - 1) : 0, off = n > 1 ? 0 : (L - 1.22) / 2;
  for (let i = 0; i < n; i++) {
    const a = off + i * step, at = (l: number, c: number, y: number): V3 => [p[0] + u[0] * l + r[0] * c + up[0] * y, p[1] + u[1] * l + up[1] * y, p[2] + u[2] * l + r[2] * c + up[2] * y], g = site.g(at(a + 0.6, 0, 0)[2], level, 90), H: V2[] = [[w / 2, 0], [w / 2, -h * 0.35], [w / 2 - 0.012, -h * 0.8], [w / 2 - 0.04, -h], [-w / 2 + 0.04, -h], [-w / 2 + 0.012, -h * 0.8], [-w / 2, -h * 0.35], [-w / 2, 0]];
    for (let j = 0; j + 1 < H.length; j++) { const A = H[j]!, B = H[j + 1]!; g.use(j === 0 || j === H.length - 2 ? S.enamelWhite : S.lampSlim).quad(at(a + 0.02, A[0], A[1]), at(a + 0.02, B[0], B[1]), at(a + 1.2, B[0], B[1]), at(a + 1.2, A[0], A[1]), [[0.02, 0], [0.02, 0.1], [1.2, 0.1], [1.2, 0]]); }
    g.use(S.enamelWhite); for (const [e, s] of [[a, 1], [a + 1.22, -1]] as const) { const c = H.map((v) => at(e, v[0] * 1.03, v[1] * 1.04)), d = H.map((v) => at(e + s * 0.03, v[0] * 1.03, v[1] * 1.04)); for (let j = 1; j + 1 < c.length; j++) if (s > 0) g.face3(c[0]!, c[j + 1]!, c[j]!); else g.face3(c[0]!, c[j]!, c[j + 1]!); for (let j = 0; j + 1 < c.length; j++) if (s > 0) g.quad(c[j]!, c[j + 1]!, d[j + 1]!, d[j]!); else g.quad(d[j]!, d[j + 1]!, c[j + 1]!, c[j]!); }
    site.rays.use(S.lampSlim).quad(at(a, w / 2, -h), at(a, -w / 2, -h), at(a + 1.22, -w / 2, -h), at(a + 1.22, w / 2, -h));
  }
  const A = off, B = L - off; const E = (l: number): V3 => [p[0] + u[0] * l - up[0] * h * 1.05, p[1] + u[1] * l - up[1] * h * 1.05, p[2] + u[2] * l - up[2] * h * 1.05]; site.rows.push({ a: E(A), b: E(B), width: w * 1.05, color: lit(WARM, power), down: 0.7, room, ends, ...(n > 1 && step > 1.25 && { beat: [step, step - 1.22] as [number, number] }) });
}

/** Column of a riveted frame: two broad flanges, a web, angles in the corners and a flared foot. Its long side runs along the tracks. */
export function hColumn(site: Site, x: number, s: number, y0: number, y1: number, mat: number, o: { w?: number; d?: number; foot?: boolean; level?: string } = {}): void {
  const { w = 0.36, d = 0.6, foot = true, level = 'p' } = o, g = site.g(-s, level).use(mat), h = y1 - y0, y = (y0 + y1) / 2, t = 0.022, z = -s; for (const e of [-1, 1]) g.box(x, y, z + e * (d / 2 - t / 2), w, h, t, 'yY'); g.box(x, y, z, 0.018, h, d - 2 * t, 'yYzZ'); for (const e of [-1, 1]) g.box(x, y, z + e * d * 0.17, w * 0.8, h, 0.016, 'yY');
  if (foot) { const F = (a: V3, b: V3, c: V3, e: V3) => g.quad(a, b, c, e), W = w / 2, D = d / 2, k = 0.07, q = 0.12; F([x - W, y0, z + D + k], [x + W, y0, z + D + k], [x + W, y0 + q, z + D], [x - W, y0 + q, z + D]); F([x + W, y0, z - D - k], [x - W, y0, z - D - k], [x - W, y0 + q, z - D], [x + W, y0 + q, z - D]); for (const e of [-1, 1]) { const a: V3 = [x + e * W, y0, z + D + k], b: V3 = [x + e * W, y0, z - D - k], c: V3 = [x + e * W, y0 + q, z - D], v: V3 = [x + e * W, y0 + q, z + D]; if (e > 0) F(a, b, c, v); else F(b, a, v, c); } }
  site.rays.use(mat).box(x, y, z, w, h, d, 'yY');
}

/** Moves a small model, made round its own origin with its back at z = 0 and its front to +Z, to a place on a floor or a wall. */
export const put = (site: Site, m: Geo, x: number, y: number, z: number, yaw: number, level = 'p', far = 60): Geo => site.g(z, level, far).append(m, m4.trs([x, y, z], yaw) as M4);
/** Angle with which a thing stands with its back to this face. */ export const facing = (f: Face): number => Math.atan2(f.nx, f.nz);
/** A face of a small model that looks to +Z; u to the right, v up. */ export const front = (z = 0, x = 0, y = 0): Face => new Face([x, y, z], 1, 0, 1);

/** Bench of perforated steel with arms, `n` seats. Origin: floor, middle of the back. */
export function bench(n = 3): Geo {
  const g = Geo_(), w = 0.56, L = n * w, seat: V2[] = [[0.52, 0.395], [0.525, 0.425], [0.505, 0.445], [0.3, 0.43], [0.13, 0.425], [0.075, 0.445], [0.05, 0.5], [0.022, 0.66], [0.0, 0.83], [-0.012, 0.845], [-0.026, 0.84]], T = 0.012;
  const strip = (pts: V2[], flipped: boolean) => { let v = 0; for (let i = 0; i + 1 < pts.length; i++) { const [z0, y0] = pts[i]!, [z1, y1] = pts[i + 1]!, l = Math.hypot(z1 - z0, y1 - y0), a: V3 = [-L / 2, y0, z0 + 0.06], b: V3 = [L / 2, y0, z0 + 0.06], c: V3 = [L / 2, y1, z1 + 0.06], d: V3 = [-L / 2, y1, z1 + 0.06]; g.use(i < 2 || i > 7 ? S.steelGrey : S.mesh); if (flipped) g.quad(b, a, d, c, [[0, v], [L, v], [L, v + l], [0, v + l]]); else g.quad(a, b, c, d, [[0, v], [L, v], [L, v + l], [0, v + l]]); v += l; } };
  strip(seat, false); strip(seat.map(([z, y]) => [z - T, y - T * 0.8] as V2), true); g.use(S.steelGrey);
  for (const e of [-1, 1]) { const x = e * (L / 2 - 0.16); g.box(x, 0.2, 0.33, 0.04, 0.4, 0.05, 'Yy'); g.box(x, 0.395, 0.3, 0.05, 0.03, 0.46); g.box(x, 0.012, 0.3, 0.06, 0.024, 0.52); g.box(x, 0.62, 0.052, 0.04, 0.42, 0.03); }
  for (let i = 0; i <= n; i++) { const x = -L / 2 + i * w + (i === 0 ? 0.02 : i === n ? -0.02 : 0); tube(g, [[x, 0.43, 0.5], [x, 0.655, 0.51], [x, 0.665, 0.12], [x, 0.6, 0.085]], 0.013, 6, 0.06); } return g;
}
/** Station for rubbish and recycling: a stainless cabinet with three mouths and a sloping blue label. */
export function bins3(): Geo {
  const g = Geo_(); g.use(S.stainless).bevelBox(0, 0.5, 0.24, 1.02, 0.9, 0.44, 0.012); g.use(S.steelBlack).box(0, 0.03, 0.24, 0.94, 0.06, 0.38); g.use(S.stainless).quad([-0.51, 0.95, 0.46], [0.51, 0.95, 0.46], [0.51, 1.16, 0.2], [-0.51, 1.16, 0.2]).quad([0.51, 0.95, 0.02], [-0.51, 0.95, 0.02], [-0.51, 1.16, 0.2], [0.51, 1.16, 0.2]); g.face3([0.51, 0.95, 0.46], [0.51, 0.95, 0.02], [0.51, 1.16, 0.2]).face3([-0.51, 0.95, 0.02], [-0.51, 0.95, 0.46], [-0.51, 1.16, 0.2]);
  const k = Math.hypot(0.21, 0.26), P = { p: (u: number, v: number, d = 0): V3 => [u, 0.95 + (v * 0.21) / k + (d * 0.26) / k, 0.46 - (v * 0.26) / k + (d * 0.21) / k] }, C = [S.signBlue, S.signGreen, S.steelBlack], W = ['Papers', 'Bottles', 'Garbage']; for (let i = 0; i < 3; i++) { const u = (i - 1) * 0.33; g.use(C[i]!); plate(g, P, [[u - 0.155, 0.02], [u + 0.155, 0.02], [u + 0.155, 0.31], [u - 0.155, 0.31]], [], 0.003); g.use(S.black); plate(g, P, quarter(u, 0.12, 0.08, 0.065, 0, 337.5, 15), [], 0.005); line(g, P, 'sans', W[i]!, u, 0.235, 0.034, S.signWhite, { d: 0.006 }); }
  return g;
}
/** A round clock with hands, both sides, hanging from `drop` metres above its middle. */
export function clock(drop: number): Geo {
  const g = Geo_(), n = 28; for (const e of [1, -1]) { const f = new Face([0, 0, e * 0.055], e, 0, 1), ring = (r: number, k = n): V2[] => Array.from({ length: k }, (_, i) => [Math.cos((i / k) * Math.PI * 2) * r, Math.sin((i / k) * Math.PI * 2) * r]); g.use(S.dial); plate(g, f, ring(0.24)); } // marks and hands: metro.wgsl, by the clock of the city
  g.use(S.steelBlack); const c = 28; for (let i = 0; i < c; i++) { const a = (i / c) * Math.PI * 2, b = ((i + 1) / c) * Math.PI * 2, P = (t: number, r: number, z: number): V3 => [Math.cos(t) * r, Math.sin(t) * r, z]; g.quad(P(a, 0.265, 0.062), P(a, 0.265, -0.062), P(b, 0.265, -0.062), P(b, 0.265, 0.062)); for (const e of [1, -1]) { const q: [V3, V3, V3, V3] = [P(a, 0.238, e * 0.062), P(a, 0.265, e * 0.062), P(b, 0.265, e * 0.062), P(b, 0.238, e * 0.062)]; if (e > 0) g.quad(...q); else g.quad(q[1], q[0], q[3], q[2]); } }
  pipe(g, [0, 0.26, 0], [0, drop, 0], 0.013, 8); return g;
}

/** A sign that hangs from the ceiling, both sides the same. `t`: lines or a drawing function per side. */
export function hanging(w: number, h: number, drop: number, draw: (g: Geo, f: Face) => void, mat = S.glossBlack): Geo {
  const g = Geo_(), t = 0.05; for (const e of [1, -1]) { const f = new Face([0, 0, (e * t) / 2], e, 0, 1); board(g, f, -w / 2, -h / 2, w / 2, h / 2, -t / 2, 0, mat, S.steelBlack); draw(g, f); } for (const e of [-1, 1]) pipe(g.use(S.steelBlack), [e * (w / 2 - 0.18), h / 2, 0], [e * (w / 2 - 0.18), drop, 0], 0.012, 6); return g;
}
/** The yellow bullet of Line 1. */
export function bullet(g: Geo, f: Face, u: number, v: number, r: number, n = 1): void { g.use(S.lineYellow); plate(g, f, quarter(u, v, r, r, 0, 348.75, 31), [], 0.002); line(g, f, 'sans', String(n), u, v - r * 0.5, r * 1.02, S.black, { d: 0.004 }); }
/** An arrow; `a`: where it points, degrees from the right. */
export function arrow(g: Geo, f: Face, u: number, v: number, r: number, a: number, mat: number, d = 0.002): void { const c = Math.cos((a * Math.PI) / 180), s = Math.sin((a * Math.PI) / 180), P: V2[] = [[-1, -0.16], [0.35, -0.16], [-0.1, -0.62], [0.32, -0.62], [1, 0], [0.32, 0.62], [-0.1, 0.62], [0.35, 0.16], [-1, 0.16]]; g.use(mat); plate(g, f, P.map(([x, y]) => [u + (x * c - y * s) * r, v + (x * s + y * c) * r] as V2), [], d); }
/** Poster in a thin metal frame on a wall. `art` paints it. */
export function poster(g: Geo, f: Face, u: number, v: number, w: number, h: number, art: (g: Geo, f: Face, u: number, v: number, w: number, h: number) => void, paper: number = S.signWhite): void {
  board(g, f, u - 0.022, v - 0.022, u + w + 0.022, v + h + 0.022, 0, 0.018, S.steelGrey, S.steelGrey); g.use(paper); plate(g, f, [[u, v], [u + w, v], [u + w, v + h], [u, v + h]], [], 0.0195); art(g, f, u, v, w, h);
}
export const rectOn = (g: Geo, f: Face, mat: number, u0: number, v0: number, u1: number, v1: number, d = 0.021): void => { g.use(mat); plate(g, f, [[u0, v0], [u1, v0], [u1, v1], [u0, v1]], [], d); };
/** Lines of text under each other, starting at the left. */
export const block = (g: Geo, f: Face, cut: CutName, t: string[], u: number, v: number, h: number, gap: number, mat: number, d = 0.0215, center = false): void => t.forEach((q, i) => line(g, f, cut, q, u, v - i * gap, h, mat, { center, d }));
export const fits = (cut: CutName, t: string, h: number, w: number): number => Math.min(1, w / lettersWidth(cut, t, h));
/** No smoking: a red ring over a cigarette. */
export function noSmoking(g: Geo, f: Face, u: number, v: number, r: number, d = 0.004): void { const c = (k: number): V2[] => quarter(u, v, k, k, 0, 348.75, 31); g.use(S.black); plate(g, f, [[u - r * 0.62, v - r * 0.12], [u + r * 0.36, v - r * 0.12], [u + r * 0.36, v + r * 0.08], [u - r * 0.62, v + r * 0.08]], [], d - 0.001); plate(g, f, [[u + r * 0.42, v - r * 0.12], [u + r * 0.5, v - r * 0.12], [u + r * 0.5, v + r * 0.34], [u + r * 0.42, v + r * 0.34]], [], d - 0.001); g.use(S.red); plate(g, f, c(r), [c(r * 0.82).reverse()], d); const a = Math.PI * 0.75, C = Math.cos(a), N = Math.sin(a), k = r * 0.86, e = r * 0.075; plate(g, f, [[u + C * k - N * e, v + N * k + C * e], [u - C * k - N * e, v - N * k + C * e], [u - C * k + N * e, v - N * k - C * e], [u + C * k + N * e, v + N * k - C * e]], [], d + 0.0005); }
/** Mind the gap: a red triangle with somebody and a train. */
export function mindGap(g: Geo, f: Face, u: number, v: number, r: number, d = 0.004): void { const T = (k: number, o = 0): V2[] => [[u - k * 0.92, v - k * 0.62 + o], [u + k * 0.92, v - k * 0.62 + o], [u, v + k * 0.95 + o]]; g.use(S.red); plate(g, f, T(r), [T(r * 0.72, -r * 0.03).reverse()], d); const box = (a: number, b: number, c: number, e: number) => plate(g, f, [[u + a * r, v + b * r], [u + c * r, v + b * r], [u + c * r, v + e * r], [u + a * r, v + e * r]], [], d); g.use(S.black); box(0.06, -0.44, 0.44, -0.36); box(-0.5, -0.44, -0.06, -0.36); box(-0.24, -0.36, -0.16, -0.08); box(-0.12, -0.32, -0.04, -0.08); box(-0.26, -0.1, -0.02, 0.18); plate(g, f, quarter(u - r * 0.14, v + r * 0.28, r * 0.08, r * 0.08, 0, 330, 11), [], d); box(0.12, -0.34, 0.2, 0.2); }
/** Somebody in a wheelchair, white on blue. */
export function access(g: Geo, f: Face, u: number, v: number, a: number, d = 0.003): void { const p = (l: V2[]) => plate(g, f, l.map(([x, y]) => [u + x * a, v + y * a] as V2), [], d + 0.001); g.use(S.signBlue); plate(g, f, [[u - a / 2, v - a / 2], [u + a / 2, v - a / 2], [u + a / 2, v + a / 2], [u - a / 2, v + a / 2]], [], d); g.use(S.signWhite); const c = quarter(0, 0, 0.055, 0.055, 0, 330, 11).map(([x, y]) => [x - 0.07, y + 0.33] as V2); p(c); p([[-0.115, 0.25], [-0.03, 0.25], [-0.015, 0.03], [0.14, 0.03], [0.235, -0.2], [0.33, -0.17], [0.31, -0.11], [0.27, -0.12], [0.19, 0.11], [-0.02, 0.11], [-0.025, 0.155], [0.12, 0.155], [0.12, 0.2], [-0.03, 0.2], [-0.115, 0.05]]); const o: V2[] = [], i: V2[] = []; for (let k = 0; k <= 16; k++) { const t = ((120 + (k * 245) / 16) * Math.PI) / 180; o.push([Math.cos(t) * 0.265 - 0.045, Math.sin(t) * 0.265 - 0.13]); i.push([Math.cos(t) * 0.205 - 0.045, Math.sin(t) * 0.205 - 0.13]); } p([...o, ...i.reverse()]); }

/** Loudspeaker under a ceiling: a box with an oval grille. */
export function speaker(mat: number): Geo { const g = Geo_(); g.use(mat).bevelBox(0, -0.075, 0, 0.16, 0.13, 0.3, 0.006); g.use(S.mesh); g.disc([0, -0.1415, 0], [0, -1, 0], 0.055, 14); return g; }
/** Camera under a dome. */
export function dome(): Geo { const g = Geo_(); g.use(S.enamelWhite).cylinder([0, -0.06, 0], [0, 0, 0], 0.075, 0.08, 16, false); g.use(S.glossBlack).lathe(0, 0, quarter(0, -0.06, 0.066, 0.062, -90, 0, 5).map(([x, y]) => [x, y] as V2), 16); return g; }
/** Red bell of the fire alarm, or a break-glass box. */
export function bell(g: Geo, f: Face, u: number, v: number): void { g.use(S.red); const n = 18, C = (r: number, d: number, i: number) => f.p(u + Math.cos((i / n) * Math.PI * 2) * r, v + Math.sin((i / n) * Math.PI * 2) * r, d); for (let i = 0; i < n; i++) { g.quad(C(0.09, 0, i), C(0.09, 0, i + 1), C(0.085, 0.035, i + 1), C(0.085, 0.035, i)); g.quad(C(0.085, 0.035, i), C(0.085, 0.035, i + 1), C(0.03, 0.055, i + 1), C(0.03, 0.055, i)); } plate(g, f, quarter(u, v, 0.03, 0.03, 0, 340, 17), [], 0.055); }
