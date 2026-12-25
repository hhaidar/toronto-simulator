/** What the rides of the fair are put together from: lattice masts, strips of light, seats with people in them, decks with steps, barriers. All in metres; a front looks to -z. */
import { Geo, m4, v3, type V3 } from '../../core/geo.ts';
import { F, LIT } from './mats.ts';
import { TAU, alive, bar, one, pick, sitter } from './rides.ts';

export const at = (a: V3, b: V3, t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
/** Point on a circle round the upright axis. */ export const ring = (a: number, r: number, y: number): V3 => [Math.cos(a) * r, y, Math.sin(a) * r];
type Pattern = keyof typeof LIT;
/** A strip of light from a to b whose pattern counts `u0` to `u1` lamps along it. */
export function strip(g: Geo, a: V3, b: V3, r: number, mat: number, how: Pattern, u0: number, u1: number, n = 4): void {
  const from = g.vertexCount; g.use(mat); g.cylinder(a, b, r, r, n, false); const uv = g.uv; for (let i = from; i < g.vertexCount; i++) { uv[i * 2] = (i - from) % 2 ? u1 : u0; uv[i * 2 + 1] = LIT[how]; }
}
/** A row of round lamps, `step` metres apart; the pattern counts them from `from` on. Returns how many there were. */
export function row(g: Geo, a: V3, b: V3, step: number, r: number, mats: readonly number[], how: Pattern, from: number, fine: boolean): number {
  const n = Math.max(1, Math.round(v3.len(v3.sub(b, a)) / step)); for (let i = 0; i < n; i++) { const c = at(a, b, (i + 0.5) / n), k = g.vertexCount; g.use(mats[i % mats.length]!); if (fine) g.ellipsoid(c, [r, r, r], 5, 3); else g.box(c[0], c[1], c[2], r * 1.7, r * 1.7, r * 1.7); const uv = g.uv; for (let v = k; v < g.vertexCount; v++) { uv[v * 2] = from + i; uv[v * 2 + 1] = LIT[how]; } } return n;
}
/** Square lattice from a to b, `w` wide: four tubes and a zigzag on every side. */
export function truss(g: Geo, a: V3, b: V3, w: number, legs: number, web: number, hi: boolean, r = 0.07, bay = 1.3): void {
  const d = v3.norm(v3.sub(b, a)), side = Math.abs(d[1]) > 0.9 ? ([1, 0, 0] as V3) : v3.norm(v3.cross(d, [0, 1, 0])), up = v3.norm(v3.cross(side, d)), L = v3.len(v3.sub(b, a)), n = Math.max(1, Math.round(L / (hi ? bay * w : 3.2 * w))), P = (t: number, s: number, q: number): V3 => { const c = at(a, b, t); return [c[0] + (side[0] * s + up[0] * q) * w / 2, c[1] + (side[1] * s + up[1] * q) * w / 2, c[2] + (side[2] * s + up[2] * q) * w / 2]; };
  g.use(legs); for (const s of [-1, 1]) for (const q of [-1, 1]) bar(g, P(0, s, q), P(1, s, q), r, hi ? 7 : 3); g.use(web); for (let i = 0; i < n; i++) { const t0 = i / n, t1 = (i + 1) / n, f = i % 2 ? 1 : -1; for (const s of [-1, 1]) { bar(g, P(t0, s, -f), P(t1, s, f), r * 0.55, hi ? 5 : 3); bar(g, P(t0, -f, s), P(t1, f, s), r * 0.55, hi ? 5 : 3); } if (hi && i % 2) for (const s of [-1, 1]) { bar(g, P(t0, s, -1), P(t0, s, 1), r * 0.5, 4); bar(g, P(t0, -1, s), P(t0, 1, s), r * 0.5, 4); } }
}
/** Seat with a high back and shoulder bars, hips `y` above the ground; it looks to -z. Somebody sits in most of them. */
export function harnessed(g: Geo, m: number[], seed: number, shell: number, bow: number, hi: boolean, full = 0.85): void {
  const o = new Geo(); o.use(shell); if (hi) { o.bevelBox(0, 0.42, 0.2, 0.5, 1.15, 0.16, 0.04); o.bevelBox(0, -0.1, -0.02, 0.5, 0.16, 0.5, 0.04); for (const s of [-1, 1]) o.box(s * 0.25, 0.1, 0, 0.05, 0.34, 0.42); } else { o.box(0, 0.4, 0.2, 0.5, 1.15, 0.16); o.box(0, -0.1, -0.02, 0.5, 0.16, 0.5); }
  if (hi) { o.use(bow); for (const s of [-1, 1]) o.tube([[s * 0.15, 0.95, 0.16], [s * 0.16, 0.98, -0.06], [s * 0.15, 0.6, -0.24], [s * 0.1, 0.2, -0.27]], 0.045, 6, true); } if (pick(seed + 0.9) < full) sitter(o, [0, 0.03, 0.02], 0, seed, !hi, pick(seed + 0.77) > 0.35); g.append(o, m);
}
/** Deck on low legs with a skirt, a step along the front, a rail on the other three sides. */
export function deck(g: Geo, w: number, d: number, h: number, skirt: number, hi: boolean, rail = true): void {
  g.use(F.deck); g.box(0, h - 0.04, 0, w, 0.08, d); g.use(skirt); g.box(0, h / 2 - 0.04, 0, w - 0.1, h - 0.08, d - 0.1, 'yY'); g.use(F.deck); const n = Math.max(1, Math.round(h / 0.2)); for (let i = 1; i < n; i++) g.box(0, ((h * i) / n) / 2, -d / 2 - 0.3 * (n - i) + 0.15, 3.4, (h * i) / n, 0.3);
  if (rail) for (const [a, b] of [[[-w / 2, -d / 2], [-w / 2, d / 2]], [[-w / 2, d / 2], [w / 2, d / 2]], [[w / 2, d / 2], [w / 2, -d / 2]], [[w / 2, -d / 2], [1.9, -d / 2]], [[-1.9, -d / 2], [-w / 2, -d / 2]]] as const) fence(g, [a[0]!, h, a[1]!], [b[0]!, h, b[1]!], hi);
}
/** Rail of tubes, 1.07 m high. */
export function fence(g: Geo, a: V3, b: V3, hi: boolean, mat: number = F.steel): void {
  const L = v3.len(v3.sub(b, a)); if (L < 0.4) return; const n = Math.max(1, Math.round(L / 2.1)); g.use(mat); for (let i = 0; i <= n; i++) { const p = at(a, b, i / n); bar(g, p, [p[0], p[1] + 1.07, p[2]], 0.026, hi ? 6 : 3); } for (const y of hi ? [0.3, 0.68, 1.06] : [1.06]) bar(g, [a[0], a[1] + y, a[2]], [b[0], b[1] + y, b[2]], 0.021, hi ? 5 : 3);
}
/** Barrier as they stand about at every event: 2.2 m, on two feet, along x. */
export function barrier(hi: boolean): Geo {
  const g = new Geo(); g.use(F.steel); for (const s of [-1, 1]) { bar(g, [s * 1.08, 0.04, 0], [s * 1.08, 1.08, 0], 0.02, hi ? 7 : 3); g.box(s * 0.82, 0.02, 0, 0.05, 0.04, 0.6); } for (const y of [0.18, 1.08]) bar(g, [-1.08, y, 0], [1.08, y, 0], 0.02, hi ? 7 : 3); const n = hi ? 17 : 6; for (let i = 1; i < n; i++) bar(g, [-1.08 + (2.16 * i) / n, 0.18, 0], [-1.08 + (2.16 * i) / n, 1.08, 0], hi ? 0.008 : 0.012, hi ? 4 : 3); return g;
}
/** A queue between barriers in front of a ride: `n` lanes of `len` metres along x, before z = 0. */
export function pens(g: Geo, len: number, n: number, z: number, hi: boolean): void { for (let i = 0; i <= n; i++) { const q = z - i * 1.05, gap = i % 2 ? 1 : -1, open = i > 0 && i < n; fence(g, [open && gap < 0 ? -len / 2 + 1.1 : -len / 2, 0, q], [open && gap > 0 ? len / 2 - 1.1 : len / 2, 0, q], hi); } }
/** The box from which a ride is run, with somebody in it who looks to -z. */
export function booth(g: Geo, m: number[], body: number, seed: number, hi: boolean): void {
  const o = new Geo(); o.use(body); o.box(0, 0.5, 0, 1.4, 1.0, 1.2); o.use(F.white); for (const x of [-0.66, 0.66]) for (const z of [-0.56, 0.56]) o.box(x, 1.55, z, 0.07, 1.1, 0.07); o.use(body); o.box(0, 2.16, 0, 1.6, 0.12, 1.4); o.use(F.black); o.box(0, 1.04, -0.35, 1.2, 0.08, 0.4); if (hi) { for (let i = 0; i < 5; i++) { o.use([F.bRed, F.bGreen, F.bWarm][i % 3]!); o.ellipsoid([-0.4 + i * 0.2, 1.1, -0.35], [0.03, 0.03, 0.03], 6, 4); } } const p = new Geo(); operator(p, seed, hi); o.append(p, m4.translate(0, 0.12, 0.15)); g.append(o, m);
}
/** Somebody who runs a ride: polo shirt, lanyard, one hand on the desk. They look to -z. */
export function operator(g: Geo, seed: number, hi: boolean): void {
  const from = g.vertexCount, n = hi ? 10 : 5, k = hi ? 7 : 4, skin = one(F.skin, seed + 0.4); g.use(one([F.navy, F.red, F.black], seed)); g.ellipsoid([0, 1.2, 0], [0.2, 0.33, 0.13], n, k); g.ellipsoid([0, 1.38, 0], [0.21, 0.1, 0.11], n, k); g.use(F.shorts); g.ellipsoid([0, 0.94, 0], [0.17, 0.13, 0.13], n, k); for (const s of [-1, 1]) { g.cylinder([s * 0.09, 0.95, 0], [s * 0.1, 0.5, 0], 0.09, 0.07, k, false); g.use(skin); g.cylinder([s * 0.1, 0.5, 0], [s * 0.1, 0.08, 0], 0.052, 0.04, k, false); g.use(F.shoe); g.ellipsoid([s * 0.1, 0.05, -0.05], [0.05, 0.05, 0.13], k, 4); g.use(F.shorts); }
  g.use(skin); g.cylinder([0, 1.42, 0], [0, 1.55, 0], 0.05, 0.05, k, false); g.ellipsoid([0, 1.65, -0.01], [0.083, 0.115, 0.1], n, k); g.cylinder([-0.21, 1.4, 0], [-0.27, 1.1, -0.05], 0.045, 0.038, k, true); g.cylinder([-0.27, 1.1, -0.05], [-0.15, 1.12, -0.36], 0.037, 0.03, k, true); g.cylinder([0.21, 1.4, 0], [0.25, 0.86, -0.03], 0.045, 0.032, k, true); g.use(one(F.hair, seed)); g.ellipsoid([0, 1.7, 0.02], [0.092, 0.095, 0.1], n, k); if (hi) { g.use(F.yellow); g.tube([[-0.07, 1.46, -0.06], [0, 1.15, -0.135], [0.07, 1.46, -0.06]], 0.008, 4, false); g.use(F.white); g.box(0, 1.1, -0.142, 0.06, 0.09, 0.006); } alive(g, from);
}
/** Loose circle of `n` posts and rails with a gap of `gap` metres to the front. */
export function round(g: Geo, r: number, gap: number, hi: boolean, y = 0): void { const n = Math.round((r * TAU) / 2.4), half = Math.asin(Math.min(0.9, gap / 2 / r)); for (let i = 0; i < n; i++) { const a = -Math.PI / 2 + half + ((TAU - 2 * half) * i) / n, b = a + (TAU - 2 * half) / n; fence(g, ring(a, r, y), ring(b, r, y), hi); } }
/** Quads round an upright axis between two rings of height. */
export function skirt(g: Geo, n: number, r0: number, y0: number, r1: number, y1: number, mat: (k: number) => number, both = false): void { for (let k = 0; k < n; k++) { const a = (k / n) * TAU, b = ((k + 1) / n) * TAU; g.use(mat(k)); g.quad(ring(b, r0, y0), ring(a, r0, y0), ring(a, r1, y1), ring(b, r1, y1)); if (both) g.quad(ring(a, r0, y0), ring(b, r0, y0), ring(b, r1, y1), ring(a, r1, y1)); } }
