/** Stations with two platforms outside the tracks: Queen, King and TMU. What they share: floors, edges, the bed with the wall and the columns in its middle, ends, stairs. */
import type { Geo } from '../../core/geo.ts';
import { S } from '../../world/metro-surfaces.ts';
import { dome, hColumn, put, speaker, wing } from './parts.ts';
import { bins, board, conduit, deck, Face, flip, plate, prof, Site, sweep, type V2 } from './kit.ts';
import { wall, type Look } from './ways.ts';

export interface SideLook extends Look {
  /** Half of the ceiling, from the wall on the right to the middle, over the platform: [x, height]; `mats` one per piece. */ vault: V2[]; vaultMats: number[];
  /** Where the ceiling meets the wall, over the platform. */ head: number;
  /** Lamp row: x, height of its back. */ lamp: [number, number];
  middle: { wall: number; /** top of the low wall over the rail */ top: number; column: number; pitch: number; /** underside of the girder, over the platform */ girder: number };
}
/** Edge of the platforms and foot of the wall under them. */ const EDGE = 3.9, BACK = 4.3;

/** Floors, tracks and ceiling. Returns the height of the platform and where its wall is. */
export function shell(site: Site, k: SideLook): { y: number; W: number } {
  const st = site.st, y = st.platform, W = st.platforms[1]!.t1, H = st.half, E = H + 14, bed = st.bed, up = ([a, b]: V2): V2 => [a, b + y];
  for (const a of st.areas) if (a.kind === 'platform') { const p = site.poly(a.poly); for (const g of [site.g(0, 'floor', 400), site.rays]) deck(g.use(k.floor), p, y, true); }
  // the edge: a strip with domes to warn the blind, a nosing, and room to get out of the way under it
  const strip: V2[] = [[EDGE + 0.002, y + 0.001], [EDGE + 0.006, y + 0.006], [EDGE + 0.606, y + 0.006], [EDGE + 0.612, y]], face: V2[] = [[BACK, bed], [BACK, y - 0.32], [EDGE, y - 0.28], [EDGE, y - 0.016], [EDGE + 0.014, y + 0.002], [EDGE + 0.05, y + 0.002]], fm = [S.concreteDark, S.concreteDark, S.edge, S.edge, S.edge];
  sweep(site, 'p', strip, S.studs, -H, H, { smooth: true }); sweep(site, 'p', flip(strip), S.studs, -H, H, { smooth: true }); sweep(site, 'p', face, fm, -H, H); sweep(site, 'p', flip(face), fm, -H, H); site.rays.use(S.studs); for (const e of [-1, 1]) site.rays.quad([e > 0 ? EDGE : -EDGE - 0.61, y + 0.008, H], [e > 0 ? EDGE + 0.61 : -EDGE, y + 0.008, H], [e > 0 ? EDGE + 0.61 : -EDGE, y + 0.008, -H], [e > 0 ? EDGE : -EDGE - 0.61, y + 0.008, -H]);
  site.rays.use(S.concreteDark); for (const e of [-1, 1]) { const f = e > 0 ? new Face([BACK, 0, -E], 0, 1, 2 * E) : new Face([-BACK, 0, E], 0, -1, 2 * E); plate(site.rays, f, [[0, bed], [2 * E, bed], [2 * E, y - 0.3], [0, y - 0.3]]); const h = e > 0 ? new Face([EDGE, 0, -H], 0, 1, 2 * H) : new Face([-EDGE, 0, H], 0, -1, 2 * H); plate(site.rays, h, [[0, y - 0.3], [2 * H, y - 0.3], [2 * H, y], [0, y]]); site.rays.quad([Math.min(e * EDGE, e * BACK), y - 0.3, -H], [Math.max(e * EDGE, e * BACK), y - 0.3, -H], [Math.max(e * EDGE, e * BACK), y - 0.3, H], [Math.min(e * EDGE, e * BACK), y - 0.3, H]); }
  // bed and the wall between the tracks
  const t = st.rail + k.middle.top, m = 0.31, floor: V2[] = [[-BACK, bed], [-m - 0.05, bed], [-m, bed + 0.05], [-m, t - 0.02], [-m + 0.02, t], [m - 0.02, t], [m, t - 0.02], [m, bed + 0.05], [m + 0.05, bed], [BACK, bed]]; sweep(site, 'p', floor, [S.slab, S.slab, k.middle.wall, k.middle.wall, k.middle.wall, k.middle.wall, k.middle.wall, S.slab, S.slab], -E, E, { smooth: true });
  { const c: V2[] = [[-BACK, bed], [-m, bed], [-m, t], [m, t], [m, bed], [BACK, bed]]; sweepRays(site, c, [S.slab, k.middle.wall, k.middle.wall, k.middle.wall, S.slab], -E, E); }
  // ceiling: over the platforms as long as they are, over the tracks as far as the tunnels
  const half = k.vault.map(up), cut = half.findIndex(([x]) => x <= BACK + 1e-6), track = half.slice(cut), plat = half.slice(0, cut + 1), tm = k.vaultMats.slice(cut), pm = k.vaultMats.slice(0, cut), o = { smooth: true, rays: true };
  const whole = [...track, ...flip(track).slice(1)], wm = [...tm, ...[...tm].reverse()]; sweep(site, 'p', whole, wm, -E, E, o); sweep(site, 'p', plat, pm, -H, H, o); sweep(site, 'p', flip(plat), [...pm].reverse(), -H, H, o);
  // behind the ends of the platforms: bare concrete up to the ceiling, then the mouths of the tunnels
  const top = track[0]![1] + 0.1; for (const e of [-1, 1]) for (const [a, b] of [[-E, -H], [H, E]] as const) { const f = e > 0 ? new Face([BACK, 0, -b], 0, 1, b - a) : new Face([-BACK, 0, -a], 0, -1, b - a); for (const g of [site.g(-(a + b) / 2), site.rays]) { plate(g.use(S.concrete), f, [[0, bed], [b - a, bed], [b - a, top], [0, top]], [], 0, 0, -bed); const far = Math.sign(a + b), x = Math.min(e * EDGE, e * BACK), c = far > 0 ? new Face([x + 0.4, 0, -H - 0.02], -1, 0, 0.4) : new Face([x, 0, H + 0.02], 1, 0, 0.4); plate(g, c, [[0, bed], [0.4, bed], [0.4, top], [0, top]], [], 0, 0, -bed); } }
  for (const e of [-1, 1]) { const f = new Face([-e * BACK, 0, -e * E], e, 0, 2 * BACK), g = site.g(-e * E); plate(g.use(S.concreteDark), f, [[BACK - 0.2, bed], [BACK + 0.2, bed], [BACK + 0.2, top], [BACK - 0.2, top]]); plate(g, f.back(), [[BACK - 1, st.rail + 4.05], ...track.filter(([x]) => x <= 1.001).map(([x, v]) => [BACK - x, v] as V2), ...track.filter(([x]) => x <= 1.001).map(([x, v]) => [BACK + x, v] as V2).reverse(), [BACK + 1, st.rail + 4.05]]); }
  return { y, W };
}
/** A coarse floor for rays. */
function sweepRays(site: Site, pts: V2[], mats: number[], s0: number, s1: number): void { pts.slice(1).forEach((b, i) => { const a = pts[i]!; site.rays.use(mats[i]!).quad([a[0], a[1], -s0], [b[0], b[1], -s0], [b[0], b[1], -s1], [a[0], a[1], -s1]); }); }

/** Columns between the tracks, the girder on them with its rack of cables, and what is screwed to them. */
export function columns(site: Site, k: SideLook, each?: (s: number, i: number) => void): void {
  const st = site.st, y = st.platform, t = st.rail + k.middle.top, n = Math.floor((st.half - 2) / k.middle.pitch), g1 = y + k.middle.girder, end = (n + 0.5) * k.middle.pitch;
  for (let i = -n; i <= n; i++) { const s = i * k.middle.pitch, g = site.g(-s); g.use(k.middle.wall).bevelBox(0, t + 0.055, -s, 0.62, 0.11, 1.25, 0.015); hColumn(site, 0, s, t + 0.11, g1 + 0.3, k.middle.column); site.blocks.push({ x: 0, z: -s - 0.3, x1: 0, z1: -s + 0.3, r: 0.25, y0: st.bed, y1: y + 2 }); each?.(s, i); }
  site.blocks.push({ x: 0, z: -st.half - 14, x1: 0, z1: st.half + 14, r: 0.31, y0: st.bed, y1: t });
  const c = k.middle.column; for (const [a, b] of bins(-end, end)) { const g = site.g(-(a + b) / 2), z = -(a + b) / 2, L = b - a; g.use(c); for (const e of [-1, 1]) { g.box(e * 0.17, g1 + 0.02, z, 0.05, 0.04, L); g.box(e * 0.19, g1 + 0.3, z, 0.02, 0.09, L); } g.box(0, g1 + 0.335, z, 0.44, 0.02, L); const f = site.g(z, 'p', 75).use(c); for (let s = Math.ceil(a / 0.14) * 0.14; s < b; s += 0.14) for (const e of [-1, 1]) f.box(e * 0.19, g1 + 0.16, -s, 0.012, 0.25, 0.022, 'yY'); }
  site.rays.use(c).box(0, g1 + 0.17, 0, 0.42, 0.34, 2 * end); for (const [x, v, r, m] of [[0.1, g1 + 0.07, 0.022, S.cable], [0.03, g1 + 0.07, 0.026, S.cable], [-0.06, g1 + 0.068, 0.02, S.cable], [-0.12, g1 + 0.06, 0.014, S.conduit], [0.25, g1 - 0.05, 0.016, S.cable], [-0.25, g1 - 0.05, 0.016, S.cable]] as const) conduit(site, x, v, -end, end, r, 'p', 0, m);
}

/** Walls of the platforms with their ends, and the bays in which the stairs arrive. */
export function platformWalls(site: Site, k: SideLook, y: number, W: number, tileW: number): void {
  const st = site.st;
  for (const w of site.walls) { if (w.kind !== 0 || Math.abs(w.y0 - y) > 0.01) continue; const onSide = Math.abs(w.f.uz) > 0.9 && Math.abs(Math.abs(w.f.o[0]) - W) < 0.05, end = Math.abs(w.f.uz) < 0.1 && Math.abs(Math.abs(w.f.o[2]) - site.st.half) < 0.05; wall(site, w, k.wall, onSide ? k.head : end ? k.vault.reduce((m, p) => Math.max(m, p[1]), 0) + 0.02 : 2.62, 'p', onSide ? (w.f.o[2] * w.f.uz) % tileW : 0); }
  for (const q of site.flights) {
    if (q.f.kind === 'platform' ? Math.abs(q.x) < W : st.passage !== null) continue; const e = Math.sign(q.x), way = Math.sign(q.dz), foot = q.p(q.run, 0, 0), g = site.g(foot[2]);
    if (q.f.kind === 'platform') { const z1 = foot[2] + way * 3.6; lintel(site, k, g, e, W, Math.min(foot[2], z1), Math.max(foot[2], z1), y, W + 2.55, tileW); continue; }
    // a stair straight from the street ends in a gap of the wall
    let a = -1e9, b = 1e9; for (const w of site.walls) if (w.kind === 0 && Math.abs(w.y0 - y) < 0.01 && Math.abs(w.f.uz) > 0.9 && Math.abs(w.f.o[0] - e * W) < 0.05) for (const u of [0, w.f.len]) { const z = w.f.p(u, 0)[2]; if (z < foot[2]) a = Math.max(a, z); else b = Math.min(b, z); }
    lintel(site, k, g, e, W, a, b, y, Math.abs(foot[0]) + 0.02, tileW);
  }
}
/** The wall goes on over an opening; behind it is a low ceiling as far as `back`. */
function lintel(site: Site, k: SideLook, g: Geo, e: number, W: number, a: number, b: number, y: number, back: number, tileW: number): void {
  const hi = y + 2.62, f = e > 0 ? new Face([W, y, a], 0, 1, b - a) : new Face([-W, y, b], 0, -1, b - a), uo = (f.o[2] * f.uz) % tileW, P: V2[] = [], M: number[] = []; let p = LINTEL; for (const [to, m] of k.wall.courses) { if (to <= LINTEL + 0.001) continue; const t = Math.min(to, k.head); if (t > p + 0.001) { P.push([0, p], [0, t]); M.push(m, -1); } p = Math.max(p, t); }
  for (const r of [g, site.rays]) { for (let i = 0; i < P.length; i += 2) prof(r, f, 0, b - a, [P[i]!, P[i + 1]!], M[i]!, { uo }); r.use(k.hallCeiling).quad(...under([Math.min(e * W, e * (W + 0.15)), Math.max(e * W, e * (W + 0.15))], a, b, y + LINTEL)); plate(r, f.back(-0.15), [[0, LINTEL], [b - a, LINTEL], [b - a, 2.62], [0, 2.62]]); if (back > W + 0.2) r.quad(...under([Math.min(e * (W + 0.15), e * back), Math.max(e * (W + 0.15), e * back)], a, b, hi)); }
  for (const u of [0, b - a]) board(g, f, u - 0.03, 0.02, u + 0.03, LINTEL, -0.02, 0.012, S.stainless, S.stainless);
}
const LINTEL = 2.32;
const under = ([x0, x1]: [number, number], a: number, b: number, y: number): [[number, number, number], [number, number, number], [number, number, number], [number, number, number]] => [[x0, y, a], [x1, y, a], [x1, y, b], [x0, y, b]];

/** Rows of lamps over both edges. Each lights the whole hall; what stands between is found by the rays. */
export function edgeLamps(site: Site, k: SideLook, y: number): void { const st = site.st, [x, h] = k.lamp, L = st.half - 0.6, far = st.platforms[1]!.t1 + 2.7; for (const e of [-1, 1]) { const out = far - x, across = x + far; wing(site, e * x, y + h, -L, L, [site.st.bed - 0.1, y + 3.2, e > 0 ? -across : -out, e > 0 ? out : across], [34, 34]); } }
/** Loudspeakers, cameras, pipes under the ceiling of a platform. `e` = side. */
export function ceilingThings(site: Site, e: number, y: number, box: number, o: { x: number; speakers: number; cameras: number[] }): void { const H = site.st.half; for (let s = -H + 4; s < H; s += o.speakers) put(site, speaker(box), e * o.x, y, -s, 0, 'p', 45); for (const s of o.cameras) put(site, dome(), e * (o.x + 0.55), y, -s, 0, 'p', 45); }
