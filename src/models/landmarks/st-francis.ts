/**
 * St. Francis of Assisi, Grace Street at Mansfield Avenue, 1914-15, by Arthur W. Holmes: dark grey rock-faced stone from Port Arthur with pale smooth stone round every opening, a wheel window over a
 * statue of the saint, three wide portals on a broad flight of steps, and the tall tower at its south corner. Plan and heights after OpenStreetMap and the City's survey, the front after photographs
 * (docs/credits/north-west.md). The model stands square, x east and z south; `yaw` turns it.
 */
import { Geo, type V2, type V3 } from '../../core/geo.ts';
import { defineMaterial, M } from '../../core/materials.ts';
import { GREY, op, stonewall } from './campus-mullions.ts';
import { CH, battlement, buttress, coping, corbels, cross, door, hoop, oct, pierced, pinnacle, plinth, rose, slope, spire, win, type Dress, type Hole, type Win } from './church-kit.ts';
import { Face, band, beam, circle, clean, lookFrom, rail, rect, reveal, ringRect, sheet, slab, steps, worldRing } from './kit.ts';
import { GL } from './mats.ts';
import { lump } from './masonry.ts';
import type { LandmarkDef } from './types.ts';

/** Dark grey, rock-faced; Central Technical School wears it as well. */
export const FLINT = defineMaterial('lm.northwest.flint', { color: [0.32, 0.325, 0.32], rough: 0.93, tex: 'brick_buff', texSize: 6.4 });
const PALE = CH.stone, T: Dress = { ...GREY, wall: FLINT, trim: PALE, roof: CH.slate, metal: CH.lead };
/** Origin: foot of the front, below the ridge. */
const OX = -2407.14, OZ = -1468.8, YAW = -0.022, W = worldRing(OX, OZ, YAW), F = (ax: number, az: number, bx: number, bz: number): Face => Face.from(ax, az, bx, bz);
/** Half width of the nave, its end, eave and ridge; outer wall of the aisles, their eave and top; transept from X0 to X1, out to ZT; choir. */
const N = 6.6, NX = 38.4, E = 16.2, R = 23.3, A = 9.8, AE = 5.9, AT = 9.3, X0 = 22.3, X1 = 32.1, ZT = 11.5, TR = 21.6, CX = 47.1, C = 5.15, CE = 15.2, CR = 20.8;
/** Tower: from 0 to TS along x, from TZ0 to TZ1; top of its walls. Height of the floor above the street. */
const TS = 6.6, TZ0 = 5.7, TZ1 = 12.25, TOP = 29.9, FLOOR = 1.25;
const pointed = (c: number, w: number, v0: number, vs: number, o: Partial<Win> = {}): Win => win(c, w, v0, vs, { label: 0.3, bars: 4, depth: 0.28, lights: 2, head: 'foils', glass: CH.blue, ...o });

function front(g: Geo, hi: boolean): void {
  const L = TZ0 + N, f = F(0, -N, 0, TZ0), m = N, up = (u: number): number => R - ((R - E) * Math.abs(u - m)) / m, holes: Hole[] = [rose(m, 14.6, 1.95, { spokes: 12, ring: 0.5, glass: CH.blue }), pointed(m - 3.75, 1.75, 7.9, 12), pointed(m + 3.6, 1.45, 7.9, 11.4)];
  pierced(g, f, hi, T, [[0, FLOOR + 5.35], [L, FLOOR + 5.35], [L, up(L)], [m, R], [0, E]], [...holes, ...[-0.62, 0, 0.62].map((u) => win(m + u, 0.32, 18.7, 20.3 - Math.abs(u) * 0.6, { k: 0, fill: 'louvres', depth: 0.25, label: 0, sill: false }))]);
  // three portals stand on the landing: their wall counts from its floor
  const p = f.sub(0, L, FLOOR, 0), at = [m - 3.85, m, m + 3.75], low: Hole[] = at.map((c) => door(c, 2.05, 2.75, { sill: 0.17, orders: 1, head: 'glass', label: 0.34, k: 0.85, door: CH.oak, tread: 0.05 })); pierced(g, p, hi, T, rect(0, 0, L, 5.35), low);
  coping(g, f, -0.15, E + 0.02, m, R + 0.12, 2 * m + 0.15, PALE, { w: 0.6, t: 0.26, d: 0.14, caps: hi }); cross(g, f, m, R + 0.1, -0.1, 1.9, PALE, { t: 0.16 });
  // slim pinnacle at the north corner
  g.use(FLINT); g.box(0.35, (E + 1.2) / 2, -N - 0.05, 1.3, E + 1.2, 1.3, 'y'); pinnacle(g, hi, 0.35, -N - 0.05, 0.5, E + 1.1, 20.3, 23.6, PALE, PALE); if (hi) for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]] as const) { const x = 0.35 + a * 0.52, z = -N - 0.05 + b * 0.52; g.use(PALE); g.cylinder([x, E + 0.9, z], [x, 19.2, z], 0.16, 0.16, 4, false); g.cylinder([x, 19.2, z], [x, 20.1, z], 0.18, 0, 4, false); }
  landing(g, hi, f, m); if (!hi) return;
  // toothed stones beside the windows, tracery of six leaves in the heads of the portals, the saint in his gabled niche
  g.use(PALE); for (const q of holes.slice(1)) if (q.is === 'win') for (let i = 0; i < 9; i++) for (const s of [-1, 1]) { const w = i % 2 ? 0.46 : 0.3, u = q.c + (s * q.w) / 2, v = q.v0 + i * ((q.vs - q.v0) / 9); g.quad(f.p(s > 0 ? u : u - w, v, 0.02), f.p(s > 0 ? u + w : u, v, 0.02), f.p(s > 0 ? u + w : u, v + (q.vs - q.v0) / 9, 0.02), f.p(s > 0 ? u : u - w, v + (q.vs - q.v0) / 9, 0.02)); }
  for (const c of at) for (let i = 0; i < 6; i++) { const a = (i * Math.PI) / 3 + 0.52; hoop(g, p, c + Math.cos(a) * 0.36, 3.42 + Math.sin(a) * 0.36, 0.16, 0.24, -0.4, 6); }
  g.use(PALE); slab(g, f, m - 0.75, 7, m + 0.75, 7.3, 0, 0.4); for (const s of [-1, 1]) { slab(g, f, m + s * 0.58 - 0.14, 7.3, m + s * 0.58 + 0.14, 10.1, 0, 0.3, 'b'); beam(g, f.p(m + s * 0.85, 9.95, 0.2), f.p(m, 11.15, 0.2), 0.42, 0.24, [0.001, 1, 0]); } g.use(CH.dark); sheet(g, f, rect(m - 0.44, 7.3, m + 0.44, 10), [], 0.03); g.use(PALE); slab(g, f, m - 0.2, 7.3, m + 0.2, 7.5, 0.03, 0.34); const o = f.p(m, 0, 0.2); g.lathe(o[0], o[2], [[0.27, 7.5], [0.22, 8.2], [0.25, 8.75], [0.1, 9.02], [0, 9.05]], 8); lump(g, f, m, 9.18, 0.2, 0.13, 0.17, 0.13);
  g.use(CH.iron); for (const s of [m - 1.95, m + 1.88]) { slab(g, p, s - 0.03, 2.5, s + 0.03, 2.56, 0, 0.3); } g.use(M.lampWarm); for (const s of [m - 1.95, m + 1.88]) slab(g, p, s - 0.1, 2.06, s + 0.1, 2.46, 0.16, 0.36, '');
}
/** Landing before the portals, seven steps, side walls that slope with them, rails. */
function landing(g: Geo, hi: boolean, f: Face, m: number): void {
  const a = m - 5.9, b = m + 5.55, D = 1.5, n = 7, r = (FLOOR - 0.15) / n, t = 0.32, run = n * t; g.use(M.concrete); g.quad(f.p(a, FLOOR, D), f.p(b, FLOOR, D), f.p(b, FLOOR, -0.1), f.p(a, FLOOR, -0.1)); if (hi) steps(g, f, a, b, 0.15, n, r, t, D, false); else g.quad(f.p(a, 0.1, D + run), f.p(b, 0.1, D + run), f.p(b, FLOOR, D), f.p(a, FLOOR, D));
  for (const u of [a - 0.45, b]) { const q = (e: number, v: number, d: number): V3 => f.p(e, v, d), hw = FLOOR + 0.45, lo = 0.75, e = u + 0.45; g.use(FLINT); for (const [x, s] of [[u, -1], [e, 1]] as const) { const k: V3[] = [q(x, 0, 0), q(x, 0, D + run + 0.3), q(x, lo, D + run + 0.3), q(x, hw, D), q(x, hw, 0)]; if (s < 0) { g.quad(k[0]!, k[1]!, k[2]!, k[3]!); g.face3(k[0]!, k[3]!, k[4]!); } else { g.quad(k[1]!, k[0]!, k[3]!, k[2]!); g.face3(k[3]!, k[0]!, k[4]!); } } g.quad(q(u, 0, D + run + 0.3), q(e, 0, D + run + 0.3), q(e, lo, D + run + 0.3), q(u, lo, D + run + 0.3)); g.use(PALE); g.quad(q(u - 0.06, hw + 0.04, D), q(e + 0.06, hw + 0.04, D), q(e + 0.06, hw + 0.04, 0), q(u - 0.06, hw + 0.04, 0)); g.quad(q(u - 0.06, lo + 0.04, D + run + 0.35), q(e + 0.06, lo + 0.04, D + run + 0.35), q(e + 0.06, hw + 0.04, D), q(u - 0.06, hw + 0.04, D)); }
  if (hi) for (const u of [m - 1.95, m + 1.9]) rail(g, [f.p(u, FLOOR, D - 0.1), f.p(u, 0.15 + r, D + run - t * 0.6)], 0.92, { metal: CH.iron, r: 0.022, every: 1.2, bars: 2 });
}

function tower(g: Geo, hi: boolean): void {
  const ring = ringRect(0, TZ0, TS, TZ1), fs = Face.ring(ring); fs.forEach((f, i) => { // west, south, east, north
    const m = f.len / 2, belfry = [m - 0.95, m + 0.95].map((c) => win(c, 1.35, 23.7, 27.2, { fill: 'louvres', label: 0.26, depth: 0.55, k: 1 })), slits = [m - 0.5, m + 0.5].map((c) => win(c, 0.42, 17.6, 20, { k: 0.8, label: 0.12, depth: 0.3, glass: CH.dark, bars: 0 }));
    const low: Hole[] = i === 1 ? [door(m, 1.15, 2.3, { sill: 0.45, orders: 1, head: 'oak', panes: false, leaves: 1, label: 0.2 }), win(m, 0.42, 6.4, 8, { k: 0.8, label: 0.12, glass: CH.dark, bars: 0 }), win(m, 0.42, 11.4, 13, { k: 0.8, label: 0.12, glass: CH.dark, bars: 0 })] : i === 0 ? [win(m, 0.42, 5.4, 7, { k: 0.8, label: 0.12, glass: CH.dark, bars: 0 }), win(m, 0.42, 11.4, 13, { k: 0.8, label: 0.12, glass: CH.dark, bars: 0 })] : []; pierced(g, f, hi, T, rect(0, 0, f.len, TOP), [...low, ...slits, ...belfry]);
    for (const [u0, u1] of [[0, 0.95], [f.len - 0.95, f.len]] as const) if (i < 2 || (i === 2 && u0 === 0) || hi) buttress(g, f, u0, u1, i > 1 ? 17 : 0, i > 1 ? [{ y: 22.5, p: 0.12, slope: 0.3 }] : [{ y: 6, p: 0.6, slope: 0.4 }, { y: 16.6, p: 0.36, slope: 0.6 }, { y: 22.6, p: 0.12, slope: 0.3 }], T, hi);
    // everything about the bells is of smooth pale stone
    g.use(PALE); slab(g, f, 0, 22.95, f.len, 23.2, 0, 0.16, ''); if (hi) { band(g, f, rect(m - 1.95, 23.2, m + 1.95, 27.3), rect(m - 1.63, 23.5, m + 1.63, 27.2), 0.03); sheet(g, f, rect(m - 0.275, 23.7, m + 0.275, 27.2), [], 0.03); corbels(g, f, 0, f.len, TOP - 0.45, 0.62, PALE, { d: 0.16, h: 0.4, arched: true }); } else slab(g, f, 0, TOP - 0.4, f.len, TOP, 0, 0.2, 'b');
    const a = m - 1.7, b = m + 1.7; g.use(PALE); const o = f.sub(0, f.len, 0, 0.05); sheet(g, o, [[a, TOP - 0.2], [b, TOP - 0.2], [m, 32.2]], hi ? [circle(m, 30.55, 0.45, 10)] : []); sheet(g, f.back(-0.3), [[f.len - b, TOP], [f.len - a, TOP], [f.len - m, 32.2]], hi ? [circle(f.len - m, 30.55, 0.45, 10)] : []); coping(g, f, a - 0.1, TOP, m, 32.3, b + 0.1, PALE, { w: 0.5, t: 0.22, d: 0.14, caps: hi }); if (hi) { hoop(g, o, m, 30.55, 0.45, 0.62, 0.08, 10, 0); reveal(g, f, circle(m, 30.55, 0.45, 10), 0.05, -0.3); }
  });
  battlement(g, ring, TOP, { ...T, wall: PALE }, { low: 0.5, h: 0.35, w: 0.6, hi: false }); g.use(CH.lead); g.cap(ring, TOP + 0.05); const x = TS / 2, z = (TZ0 + TZ1) / 2; spire(g, hi, { x, z, a: 2.1, y0: TOP, y1: 36.1, mat: PALE, trim: PALE, crockets: 1 }); for (const a of [0.42, TS - 0.42]) for (const b of [TZ0 + 0.42, TZ1 - 0.42]) pinnacle(g, hi, a, b, 0.46, TOP - 0.4, 32.4, 35.4, PALE, PALE);
}
/** One long side: aisle under a lean-to roof, tall windows above it, the transept, the choir. s = 1 south, -1 north. */
function flank(g: Geo, hi: boolean, s: 1 | -1): void {
  const wall = (x0: number, z0: number, x1: number, z1: number): Face => (s > 0 ? F(x0, z0 * s, x1, z1 * s) : F(x1, z1 * s, x0, z0 * s)), start = s > 0 ? TS : 0, a = wall(6.3, A, X0, A), n = 4, st = (X0 - 6.3) / n, P = (x: number, y: number, z: number): V3 => [x, y, z * s];
  // aisle: three small windows in every bay, a lower row at the pavement
  const triple = Array.from({ length: n }, (_, i) => [-0.85, 0, 0.85].map((o) => pointed((i + 0.5) * st + o, 0.6, 2.9, 4.1, { lights: 1, label: 0.12, k: 0.9 }))).flat(); pierced(g, a, hi, T, rect(0, 0, a.len, AE), triple); if (hi) { plinth(g, a, 0, a.len, 1.7, FLINT, 0.12); g.use(GL.dim); for (let i = 0; i < n; i++) slab(g, a, (i + 0.5) * st - 0.55, 0.55, (i + 0.5) * st + 0.55, 1.2, 0.1, 0.135, 'lrtb'); for (let i = 1; i < n; i++) buttress(g, a, i * st - 0.35, i * st + 0.35, 0, [{ y: 4.6, p: 0.7, slope: 0.8 }], T, hi); }
  const w = wall(6.3, N, 6.3, A); g.use(FLINT); if (s < 0) { const q = F(6.3, -A, 6.3, -N); sheet(g, q, [[0, 0], [q.len, 0], [q.len, AT], [0, AE]]); } else void w; slope(g, hi, P(6.3, AE - 0.1, A + 0.2), P(X0, AE - 0.1, A + 0.2), P(X0, AT, N), P(6.3, AT, N), CH.slate, { gutter: CH.lead });
  // nave above it
  const c = wall(start, N, X0, N), sh = s > 0 ? 6.3 - start : 0, off = (i: number): number => (s > 0 ? 6.3 - start + (i + 0.5) * st : (i + 0.5) * st), top = Array.from({ length: n }, (_, i) => pointed(off(i), 1.6, 10.6, 13.3)); void sh; pierced(g, c, hi, T, rect(0, s > 0 ? AE : 0, c.len, E), [...top, ...(s < 0 ? [pointed(c.len - 3.2, 1.5, 7.9, 11.4)] : [])]);
  if (hi) for (let i = 0; i <= n; i++) buttress(g, c, off(i) - st / 2 - 0.3 + (i === 0 ? 0.3 : 0), off(i) - st / 2 + 0.3 - (i === n ? 0.3 : 0), AT - 0.6, [{ y: 14.4, p: 0.4, slope: 0.6 }], T, hi); g.use(PALE); slab(g, c, 0, E - 0.35, c.len, E, 0, 0.14, 'lr');
  slope(g, hi, P(0.1, E - 0.25, N + 0.23), P(NX, E - 0.25, N + 0.23), P(NX, R, 0), P(0.1, R, 0), CH.slate, { gutter: CH.lead });
  // transept with its gable, one great window, three doors' worth of windows at the foot
  const t = wall(X0, ZT, X1, ZT), m = t.len / 2; pierced(g, t, hi, T, [[0, 0], [t.len, 0], [t.len, E], [m, TR], [0, E]], [pointed(m, 3.9, 7.4, 11.8, { lights: 4, head: 'foils', label: 0.4 }), ...[-2.4, 0, 2.4].map((o) => pointed(m + o, 0.9, 2.6, 4.2, { lights: 1, label: 0.16 }))]); coping(g, t, -0.1, E, m, TR + 0.12, t.len + 0.1, PALE, { w: 0.55, t: 0.26, d: 0.14, caps: hi }); cross(g, t, m, TR + 0.1, -0.1, 1.3, PALE, { t: 0.14 });
  for (const [u0, u1] of [[0, 0.85], [t.len - 0.85, t.len]] as const) buttress(g, t, u0, u1, 0, [{ y: 5.4, p: 0.75, slope: 0.6 }, { y: 13.6, p: 0.42, slope: 0.9 }], T, hi); g.use(FLINT); for (const x of [X0, X1]) { const west = x === X0, q = west === s > 0 ? F(x, N * s, x, ZT * s) : F(x, ZT * s, x, N * s), good = west ? F(x, Math.min(N * s, ZT * s), x, Math.max(N * s, ZT * s)) : F(x, Math.max(N * s, ZT * s), x, Math.min(N * s, ZT * s)); void q; sheet(g, good, rect(0, 0, good.len, E)); }
  const xm = (X0 + X1) / 2, zi = N * (1 - (TR - E) / (R - E)) - 0.1; for (const e of [-1, 1]) { const x = xm + e * (m + 0.2), y = E - (0.2 * (TR - E)) / m; slope(g, hi, P(x, y, ZT - 0.3), P(x, y, N - 0.2), P(xm, TR, zi), P(xm, TR, ZT - 0.3), CH.slate, {}); }
  // rest of the nave, choir, chapel and vestry
  const r = wall(X1, N, NX, N); pierced(g, r, hi, T, rect(0, 0, r.len, E), [pointed(r.len / 2, 1.6, 10.8, 13.3)]); g.use(PALE); slab(g, r, 0, E - 0.35, r.len, E, 0, 0.14, 'lr'); const q = wall(NX, C, CX, C); pierced(g, q, hi, T, rect(0, 0, q.len, CE), [2.4, 6.3].map((u) => pointed(u, 1.5, 9.2, 12.3))); slope(g, hi, P(NX, CE - 0.25, C + 0.23), P(CX + 0.1, CE - 0.25, C + 0.23), P(CX + 0.1, CR, 0), P(NX, CR, 0), CH.slate, { gutter: CH.lead });
  const zv = s > 0 ? 13.6 : 12.5, v = Face.ring(s > 0 ? ringRect(X1, N, 47, zv) : ringRect(X1, -zv, 47, -N)); for (const [i, k] of v.entries()) { if (i === (s > 0 ? 3 : 1)) continue; stonewall(g, hi, k, T, [0, 6.9], k.len > 10 ? [1.5, 4.2, 6.9, 9.6, 12.7].flatMap((u) => [op(u, 1.1, 1.5, 3.2, { n: 2, r: 0.14, deep: 0.2, lite: true }), op(u, 1.1, 4.4, 6, { n: 2, r: 0.14, deep: 0.2, lite: true })]) : []); g.use(PALE); slab(g, k, -0.05, 6.9, k.len + 0.05, 7.15, -0.2, 0.1, ''); } g.use(CH.lead); g.cap(s > 0 ? ringRect(X1, N, 47, zv) : ringRect(X1, -zv, 47, -N), 7);
}
function back(g: Geo, hi: boolean): void {
  const e = F(NX, N, NX, -N), m = N; g.use(FLINT); sheet(g, e, [[0, 7], [e.len, 7], [e.len, E], [m, R], [0, E]]); coping(g, e, -0.1, E, m, R + 0.1, e.len + 0.1, PALE, { w: 0.5, t: 0.24, d: 0.1, caps: false }); const c = F(CX, C, CX, -C), q = c.len / 2; pierced(g, c, hi, T, [[0, 0], [c.len, 0], [c.len, CE], [q, CR], [0, CE]], [rose(q, 13.6, 1.6, { spokes: 0 })]); coping(g, c, -0.1, CE, q, CR + 0.1, c.len + 0.1, PALE, { w: 0.5, t: 0.24, d: 0.12, caps: hi });
  // porch in the corner of the north aisle
  const p = Face.ring(ringRect(6.3, -12, 12.3, -A)); p.forEach((f, i) => { if (i === 1) return; const h = 6.4; pierced(g, f, hi, T, rect(0, 0, f.len, h), i === 0 ? [door(f.len / 2, 1.1, 2.3, { orders: 0, head: 'oak', panes: false, leaves: 1, label: 0.2 })] : f.len > 4 ? [pointed(1.8, 0.8, 2.6, 4.2, { lights: 1, label: 0.14 }), pointed(4.2, 0.8, 2.6, 4.2, { lights: 1, label: 0.14 })] : []); g.use(PALE); slab(g, f, -0.05, h, f.len + 0.05, h + 0.25, -0.2, 0.1, ''); }); g.use(CH.lead); g.cap(ringRect(6.3, -12, 12.3, -A), 6.45);
}
function build(hi: boolean): Geo { const g = new Geo(); front(g, hi); tower(g, hi); flank(g, hi, 1); flank(g, hi, -1); back(g, hi); return clean(g); }

export const stFrancis: LandmarkDef = {
  id: 'st-francis', name: 'St. Francis of Assisi', blurb: 'The church of Little Italy, built of stone from Port Arthur by Irish parishioners. On Good Friday the whole street walks in its procession.', x: OX, z: OZ, yaw: YAW,
  clear: [W([-0.1, -14.4, -0.1, 14, 47.3, 14, 47.3, -14.4])], view: lookFrom(-2432, -1452, -2405, -1467),
  build: () => ({ geo: build(true), far: build(false), lights: [{ pos: [-1.6, 5.4, 0], color: [1, 0.8, 0.55], intensity: 12, range: 11, dir: [0.15, -1, 0], cone: 1.2 }, { pos: [-9, 0.6, 3], color: [1, 0.86, 0.66], intensity: 26, range: 34, dir: [0.55, 0.83, 0], cone: 0.7 }], solid: [W([0, -7.3, 0, TZ1, TS, TZ1, TS, A, X0, A, X0, ZT, X1, ZT, X1, 13.6, 47, 13.6, 47, -12.5, X1, -12.5, X1, -ZT, X0, -ZT, X0, -A, 12.3, -A, 12.3, -12, 6.3, -12, 6.3, -7.3])] }),
};
