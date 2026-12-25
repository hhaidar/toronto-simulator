/**
 * Stations with a platform between the tracks: those under University Avenue, and Union with a second platform beside. What they share: tracks behind the edges with
 * a wall of panels on the far side, a roof that can be cut open where stairs come through, boxes round those stairs, columns, ends.
 */
import { S } from '../../world/metro-surfaces.ts';
import { ROUND } from '../../shared/metro.ts';
import { bins, board, deck, Face, Flight, pipe, plate, rails, Site, steps, sweep, type V2, type Wall } from './kit.ts';
import { trays, wing } from './parts.ts';
import { stairSide, wall, type Look } from './ways.ts';

export interface Panels { /** below the height of the platform */ low: number; /** heights over the platform */ courses: [to: number, surface: number][]; /** above them */ over: number }
/** Heights over the platform: of the ceiling over the tracks, the same as in the tunnels. */ export const LOW = 3.0;
const BACK = 0.4; // how far the wall under an edge stands back: room to get out of the way

/** A face of `len` metres round the middle (x, z) that looks to (nx, nz). */
export const facingTo = (x: number, z: number, nx: number, nz: number, len: number, y: number): Face => { const l = Math.hypot(nx, nz), ux = nz / l, uz = -nx / l; return new Face([x - (ux * len) / 2, y, z - (uz * len) / 2], ux, uz, len); };
const turned = (p: V2[], x: number, dir: 1 | -1): V2[] => (dir > 0 ? p.map(([a, b]) => [x + a, b] as V2) : p.map(([a, b]) => [x - a, b] as V2).reverse());
/** Edge of a platform at x; `dir`: the side on which one stands. */
export function edge(site: Site, x: number, dir: 1 | -1): void {
  const { platform: y, bed, half: H } = site.st, strip: V2[] = [[0.002, y + 0.001], [0.006, y + 0.006], [0.606, y + 0.006], [0.612, y]], face: V2[] = [[BACK, bed], [BACK, y - 0.32], [0, y - 0.28], [0, y - 0.016], [0.014, y + 0.002], [0.05, y + 0.002]], m = [S.concreteDark, S.concreteDark, S.edge, S.edge, S.edge];
  sweep(site, 'p', turned(strip, x, dir), S.studs, -H, H, { smooth: true }); sweep(site, 'p', turned(face, x, dir), dir > 0 ? m : [...m].reverse(), -H, H); const r = site.rays, q = (a: number, b: number, v: number) => r.quad([Math.min(x + dir * a, x + dir * b), v, H], [Math.max(x + dir * a, x + dir * b), v, H], [Math.max(x + dir * a, x + dir * b), v, -H], [Math.min(x + dir * a, x + dir * b), v, -H]); r.use(S.studs); q(0, 0.61, y + 0.008); r.use(S.concreteDark);
  for (const [a, v0, v1] of [[BACK, bed, y - 0.3], [0, y - 0.3, y]] as const) plate(r, facingTo(x + dir * a, 0, -dir, 0, 2 * H, 0), [[0, v0], [2 * H, v0], [2 * H, v1], [0, v1]]); r.quad([Math.min(x, x + dir * BACK), y - 0.3, -H], [Math.max(x, x + dir * BACK), y - 0.3, -H], [Math.max(x, x + dir * BACK), y - 0.3, H], [Math.min(x, x + dir * BACK), y - 0.3, H]);
  // where the platform ends, the gap under it does too
  for (const e of [-1, 1]) for (const g of [site.g(-e * H), r]) plate(g.use(S.concreteDark), facingTo(x + (dir * BACK) / 2, -e * (H - 0.01), 0, e, BACK, 0), [[0, bed], [BACK, bed], [BACK, y - 0.28], [0, y - 0.28]]);
}
/** The part of a line of [x, y], going to smaller x, between two places. */
export function clip(p: V2[], m: number[], x0: number, x1: number): [V2[], number[]] {
  const out: V2[] = [], mats: number[] = []; for (let i = 0; i + 1 < p.length; i++) { const [xa, ya] = p[i]!, [xb, yb] = p[i + 1]!, at = (x: number): V2 => [x, ya + ((yb - ya) * (x - xa)) / (xb - xa || 1)], a = Math.min(xa, x1), b = Math.max(xb, x0); if (xa === xb ? xa > x1 || xa < x0 : a <= b) continue; const A: V2 = xa === xb ? [xa, ya] : at(a), B: V2 = xa === xb ? [xb, yb] : at(b); if (!out.length) out.push(A); out.push(B); mats.push(m[i]!); } return [out, mats];
}
/** Ceiling over a platform: `pts` from the right to the left. `cuts`: stairs that come through it, [s0, s1, x0, x1]. */
export function roof(site: Site, pts: V2[], mats: number[], cuts: [number, number, number, number][], level = 'p'): void {
  const H = site.st.half, at = [...new Set([-H, H, ...cuts.flatMap((c) => [c[0], c[1]])])].filter((s) => s >= -H && s <= H).sort((a, b) => a - b), L = pts[pts.length - 1]![0], R = pts[0]![0], y = site.st.platform, up = (p: V2[]): V2[] => p.map(([x, v]) => [x, v + y]);
  for (let i = 0; i + 1 < at.length; i++) { const a = at[i]!, b = at[i + 1]!, c = cuts.find((q) => q[0] < b - 0.01 && q[1] > a + 0.01), o = { smooth: true, rays: true }; if (!c) sweep(site, level, up(pts), mats, a, b, o); else for (const [x0, x1] of [[c[3], R], [L, c[2]]] as const) if (x1 - x0 > 0.05) { const [p, m] = clip(pts, mats, x0, x1); if (p.length > 1) sweep(site, level, up(p), m, a, b, o); } }
}
/** Floor, far wall and ceiling of a track whose middle is at x: from the edge of the platform to `wall`. */
export function trackRoom(site: Site, inner: number, outer: number, k: Panels | null, over: number): void {
  const { platform: y, bed, half: H } = site.st, E = H + 14, e = Math.sign(outer - inner), top = y + LOW, a = Math.min(inner, outer), b = Math.max(inner, outer), o = { rays: true }, T = 0.05; // the panels stand out a little
  sweep(site, 'p', [[a - (e > 0 ? BACK : 0), bed], [b + (e > 0 ? 0 : BACK), bed]], S.slab, -E, E, o); sweep(site, 'p', [[b + 0.1, top], [a - 0.1, top]], over, -E, E, o); if (!k) return;
  const p: V2[] = [[0, bed], [0, y - 0.2], [T, y - 0.2]], m = [k.low, S.steelGrey]; let v = y - 0.2; for (const [to, s] of k.courses) { p.push([T, y + to]); m.push(s); v = y + to; } p.push([0, v], [0, top]); m.push(S.steelGrey, k.over); const q: V2[] = p.map(([d, h]) => [outer - e * d, h]); sweep(site, 'p', e > 0 ? q : q.reverse(), e > 0 ? m : m.reverse(), -E, E, o);
}
/** What closes a station at both ends: concrete beside the tracks behind the platforms, and the rim of the tunnels, which are 4.1 m wide. */
export function ends(site: Site, tracks: [middle: number, x0: number, x1: number][]): void {
  const { platform: y, bed, half: H } = site.st, E = H + 14, top = y + LOW + 0.05; for (const w of site.walls) { if (w.kind !== 0 || Math.abs(w.y0 - bed) > 0.01 || w.f.len > 20) continue; const L = w.f.len, f = new Face([w.f.o[0], 0, w.f.o[2]], w.f.ux, w.f.uz, L); for (const g of [site.g(w.f.p(L / 2, 0)[2]), site.rays]) plate(g.use(S.concrete), f, [[0, bed], [L, bed], [L, top], [0, top]], [], 0, 0, -bed); }
  for (const e of [-1, 1]) for (const [m, x0, x1] of tracks) for (const [a, b] of [[m - 2.05, x0], [x1, m + 2.05]] as const) if (b - a > 0.02) for (const g of [site.g(-e * E), site.rays]) plate(g.use(S.concreteDark), facingTo((a + b) / 2, -e * E, 0, -e, b - a, 0), [[0, bed], [b - a, bed], [b - a, top], [0, top]]);
}
/** Walls that stand on the platforms, up to the ceiling. */
export function platformWallsOf(site: Site, look: Look, height: (w: Wall) => number, skip: (w: Wall) => boolean = () => false): void { for (const w of site.walls) if (w.kind === 0 && Math.abs(w.y0 - site.st.platform) < 0.01 && !skip(w)) wall(site, w, look.wall, height(w), 'p'); }

/** The box round a stair that comes down onto the platform: its sides, its back under the landing and what is over the opening at its foot. `h`: to the ceiling, `head`: height of the opening. */
export const SHELL = 0.1;
export function stairBox(site: Site, q: Flight, look: Look, h: number, head: number | null, sides: [left: boolean, right: boolean] = [true, true]): void {
  const y = site.st.platform, w = q.w + SHELL, L = q.run, mk = (f: Face, m0 = 0, m1 = 0): Wall => ({ f, y0: y, y1: y + h, kind: 0, m0, m1 }), at = (d: number, c: number) => q.p(d, c, y), nx = -q.dz, nz = q.dx;
  for (const e of [-1, 1]) { if (!sides[e < 0 ? 0 : 1]) continue; const m = at(L / 2, e * w); wall(site, mk(facingTo(m[0], m[2], e * nx, e * nz, L, y), e > 0 ? 1 : 0, e > 0 ? 0 : 1), look.wall, h, 'p'); }
  const b = at(0, 0); wall(site, mk(facingTo(b[0], b[2], -q.dx, -q.dz, 2 * w, y), 1, 1), look.wall, h, 'p'); const c = at(L, 0), f = facingTo(c[0], c[2], q.dx, q.dz, 2 * w, y), H = head ?? h, main = look.wall.courses.reduce((a, r) => (r[0] > a[0] ? r : a))[1];
  for (const g of [site.g(c[2]), site.rays]) plate(g.use(main), f, [[0, 0], [SHELL, 0], [SHELL, H], [2 * w - SHELL, H], [2 * w - SHELL, 0], [2 * w, 0], [2 * w, h], [0, h]]); for (const u of [SHELL, 2 * w - SHELL]) board(site.g(c[2]), f, u - 0.03, 0.02, u + 0.03, H, -0.02, 0.012, S.stainless, S.stainless);
}
/** Square columns in tiles, two rows of them. `at`: where there is room. */
export function pillars(site: Site, look: Look, xs: number[], w: number, d: number, pitch: number, h: number, at: (x: number, s: number) => boolean, each?: (x: number, s: number, i: number) => void): void {
  const y = site.st.platform, n = Math.floor((site.st.half - 2) / pitch); for (let i = -n; i <= n; i++) for (const x of xs) { const s = i * pitch; if (!at(x, s)) continue; for (const [nx, nz, l, o] of [[1, 0, d, w / 2], [-1, 0, d, w / 2], [0, 1, w, d / 2], [0, -1, w, d / 2]] as const) wall(site, { f: facingTo(x + nx * o, -s + nz * o, nx, nz, l, y), y0: y, y1: y + h, kind: 0, m0: 1, m1: 1 }, look.wall, h, 'p'); const r = Math.min(w, d) / 2, k = Math.max(w, d) / 2 - r; site.blocks.push({ x: x - (w > d ? k : 0), z: -s - (d > w ? k : 0), x1: x + (w > d ? k : 0), z1: -s + (d > w ? k : 0.001), r, y0: y, y1: y + 2.5 }); each?.(x, s, i); }
}
/** The lamps over an edge, `x` from the middle; they light from wall to wall. */
export function edgeLamp(site: Site, x: number, h: number, room: [number, number], drop = 0): void { const y = site.st.platform, L = site.st.half - 0.6; wing(site, x, y + h, -L, L, [site.st.bed - 0.1, y + 4.2, room[0] - x, room[1] - x], [30, 30]); if (drop) for (const [a, b] of bins(-L, L)) for (let s = Math.ceil(a / 2.44) * 2.44; s < b; s += 2.44) pipe(site.g(-s, 'p', 50).use(S.steelGrey), [x, y + h, -s], [x, y + h + drop, -s], 0.008); }
/** Lamps across the middle of a platform, a row of them in every stretch without stairs. */
export function middleLamps(site: Site, x: number, h: number, room: [number, number], stretches: [number, number][], beat = 3.66): void { const y = site.st.platform; for (const [a, b] of stretches) if (b - a > 2.6) trays(site, [x, y + h, -a - 0.4], [x, y + h, -b + 0.4], [y - 0.1, y + h + 0.1, x - room[1], x - room[0]], [5, 5], { level: 'p', beat, w: 0.26 }); }
/** What is left of a platform between things that stand on it. */
export function between(H: number, cuts: [number, number][]): [number, number][] { const out: [number, number][] = []; let a = -H; for (const [p, q] of [...cuts].sort((m, n) => m[0] - n[0])) { if (p > a) out.push([a, p]); a = Math.max(a, q); } if (a < H) out.push([a, H]); return out; }

/** Stair in a well: open to the hall above. The hall's floor is at `p`; `head`: height of the opening at its foot. */
export function wellStair(site: Site, q: Flight, k: number, look: Look, p: number, head: number): void {
  const lv = `d${k}`, foot = site.st.platform, lo = q.f.profile.map(([d, y]) => [d, y - 0.32] as V2); steps(site, q, look.stair, lv); for (const right of [true, false]) stairSide(site, q, right, look.hall, lo, [[0, p], [q.run, p]], foot + look.hall.base[0], lv);
  const m = q.p(q.run, 0, 0), f = facingTo(m[0], m[2], -q.dx, -q.dz, 2 * q.w, 0); for (const g of [site.g(m[2], lv), site.rays]) plate(g.use(look.hall.courses[look.hall.courses.length - 1]![1]), f, [[0, foot + head], [2 * q.w, foot + head], [2 * q.w, p], [0, p]]); rails(site, q, lv, { mat: look.rail });
}
/** Railing round an opening in the floor of a hall: posts, a rail, glass. */
export function balustrades(site: Site, floor: number, level = 'h'): void {
  for (const w of site.walls) { if (w.kind !== 1 || Math.abs(w.y0 - floor) > 0.01) continue; const f = w.f, L = f.len, n = Math.max(1, Math.round(L / 1.2)), g = site.g(f.p(L / 2, 0)[2], level, 90); g.use(S.stainless); for (let i = 0; i <= n; i++) { const p = f.p((L * i) / n, 0); g.cylinder([p[0], floor, p[2]], [p[0], floor + 1.05, p[2]], 0.02, 0.02, 8, false); } const a = f.p(0, 0), b = f.p(L, 0); pipe(g, [a[0], floor + 1.07, a[2]], [b[0], floor + 1.07, b[2]], 0.024, 9); for (const v of [0.12, 0.35, 0.58, 0.81]) pipe(g, [a[0], floor + v, a[2]], [b[0], floor + v, b[2]], 0.009, 6); }
}
/** The outline of a bored tunnel round x, from its foot on the right over its top to its foot on the left. */
export function ringOf(site: Site, x: number, n = 24): V2[] { const { rail, bed } = site.st, low = Math.asin((bed - rail - ROUND.mid) / ROUND.r); return Array.from({ length: n + 1 }, (_, i) => { const a = low + ((Math.PI - 2 * low) * i) / n; return [x + ROUND.r * Math.cos(a), rail + ROUND.mid + ROUND.r * Math.sin(a)] as V2; }); }
export function floors(site: Site, look: Look): void { for (const a of site.st.areas) if (a.kind === 'platform') { const p = site.poly(a.poly); for (const g of [site.g(0, 'floor', 400), site.rays]) deck(g.use(look.floor), p, a.y, true); } }
