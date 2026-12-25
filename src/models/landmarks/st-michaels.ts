/**
 * St. Michael's Cathedral Basilica, 1845-48 by William Thomas (spire 1865, dormers 1891): yellow brick with stone tracery, a west tower with three belfry lights a side and
 * a slim metal spire, nave and aisles under one slate roof with nine dormers a side, gabled bays in the middle of both long sides, a great east window.
 * Model axes: x east, z south, origin in the middle of the nave. Bays, sills, arches, eaves, ridge, tower and spire come from the City's survey of 2026, the rest from photographs.
 */
import { Geo, type V2 } from '../../core/geo.ts';
import { CH, battlement, buttress, chevron, corbels, coping, cross, dormer, door, facet, gablet, gabled, oct, pierced, pinnacle, plinth, rose, slope, spire, square, win, type Dress, type Hole } from './church-kit.ts';
import { Face, beam, ccw, clean, lookFrom, rect, ringRect, shift, slab } from './kit.ts';
import type { LandmarkDef } from './types.ts';

const OX = 556.4, OZ = -760;
const T: Dress = { wall: CH.buff, trim: CH.stone, roof: CH.slate, metal: CH.lead }, PALE: Dress = { ...T, wall: CH.stone };
/** Body: west and east wall, half its width; eave and ridge; half width of the tower; front of the tower. */
const W = -27.4, E = 28.1, S = 13.2, EAVE = 12, RIDGE = 23.1, B = 4.05, F = -29.6, PITCH = (RIDGE - EAVE) / S;
/** Middles of the windows and of the dormers. */
const BAYS = [-25.23, -19.13, -13.02, -7.12, 5.88, 11.98, 18.08, 23.98], DORMERS = [-24.45, -18.35, -12.25, -6.2, -0.1, 6, 12.1, 18.2, 24.3];

function build(hi: boolean): Geo {
  const g = new Geo(), side = (s: 1 | -1, x0: number, x1: number, z: number): Face => s > 0 ? Face.from(x0, z, x1, z) : Face.from(x1, -z, x0, -z);
  for (const s of [1, -1] as const) { // the two long sides
    const f = side(s, W, E, S), U = (x: number): number => (s > 0 ? x - W : E - x), n = s > 0 ? 3 : 2;
    pierced(g, f, hi, T, rect(0, 0, f.len, EAVE), BAYS.map((x) => win(U(x), 2.42, 1.9, 6.68, { k: 1.2, lights: s > 0 ? 3 : 2, depth: 0.42, label: s > 0 ? 0.2 : 0, bars: s > 0 ? 3 : 1, head: s > 0 ? 'foils' : 'none' })));
    for (const x of [-22.2, -16.1, -10.1, 8.9, 15, 21]) { const u = U(x); buttress(g, f, u - 0.45, u + 0.45, 0, [{ y: 6.4, p: 1.15, slope: 0.5 }, { y: 12.1, p: 0.72 }], T, hi); const p = f.p(u, 0, 0.36); pinnacle(g, hi && n > 2, p[0], p[2], 0.36, 12.1, 13.3, 15.5, CH.buff, CH.stone); }
    for (const x of [W + 0.55, E - 0.55]) { const u = U(x); buttress(g, f, u - 0.55, u + 0.55, 0, [{ y: 5.8, p: 1.1, slope: 0.4 }, { y: 12.4, p: 0.75 }], T, hi); const p = f.p(u, 0, 0.3); pinnacle(g, hi, p[0], p[2], 0.45, 12.4, 14.4, 18, CH.buff, CH.stone); }
    if (hi) { plinth(g, f, 0, f.len, 0.7, CH.buff); for (const [a, b] of [[W + 1.1, -22.65], [-21.75, -16.55], [-15.65, -10.55], [-9.65, -4.4], [4.4, 8.45], [9.35, 14.55], [15.45, 20.55], [21.45, E - 1.1]] as const) corbels(g, f, Math.min(U(a), U(b)), Math.max(U(a), U(b)), EAVE - 0.47, s > 0 ? 0.8 : 1.2, CH.buff, { arched: s > 0, h: 0.55 }); }
    // roof, with rows of paler slates; dormers
    const zE = s * (S + 0.35), yE = EAVE - 0.35 * PITCH; slope(g, hi, [W, yE, zE], [E, yE, zE], [E, RIDGE, 0], [W, RIDGE, 0], CH.slate, { bands: s > 0 ? [0.12, 0.42, 0.72] : [], band: CH.lead, gutter: CH.copper });
    const q = side(s, W, E, 9.3); for (const x of DORMERS) dormer(g, hi, q, PALE, U(x), 2.7, 15.1, 16.9, 19, PITCH, [win(U(x), 1.9, 15.35, 16.35, { k: 0.95, lights: s > 0 ? 3 : 2, head: s > 0 ? 'wheel' : 'none', depth: 0.18, label: 0, bars: 0, sill: false })], { posts: s > 0 });
    // the gabled bay
    const zb = s > 0 ? 16.6 : 16.7, b = side(s, -3.7, 3.7, zb), holes: Hole[] = [rose(3.7, 9.95, 1.55, { ring: 0.34 }), door(3.7, 2, 4.05, { sill: 0.31, orders: 2, k: 1.1, label: 0.24 })];
    pierced(g, b, hi, T, gabled(0, 7.4, 0, EAVE, 17.2), holes); for (const x of [-3.7, 3.7]) { const near = Math.min(S * s, zb * s), far = Math.max(S * s, zb * s), r = x < 0 ? Face.from(x, near, x, far) : Face.from(x, far, x, near); pierced(g, r, hi, T, rect(0, 0, r.len, EAVE)); }
    const back = 8.6; g.use(CH.slate); for (const x of [-1, 1]) facet(g, null, [x * 3.75, EAVE, s * (zb - 0.3)], [0, 15.1, s * (zb - 0.3)], [0, 15.1, s * back], [x * 3.75, EAVE, s * S]); const k = b.back(-0.42); g.use(CH.buff); g.face3(k.p(0, EAVE), k.p(7.4, EAVE), k.p(3.7, 17.2)); coping(g, b, -0.1, EAVE + 0.1, 3.7, 17.35, 7.5, CH.stone, { w: 0.62, t: 0.26, d: 0.14, caps: hi });
    for (const u of [0.42, 6.98]) { buttress(g, b, u - 0.45, u + 0.45, 0, [{ y: 7.6, p: 0.9, gable: 0.9 }, { y: 12.1, p: 0.42 }], T, hi); const p = b.p(u, 0, 0.05); pinnacle(g, hi, p[0], p[2], 0.42, 12.1, 14, 17.2, CH.buff, CH.stone); }
    if (hi) { cross(g, b, 3.7, 17.3, -0.2, 1.6, CH.stone, { celtic: true }); g.use(CH.stone); slab(g, b, 0.9, 7.55, 6.5, 7.72, 0, 0.12); corbels(g, b, 0.95, 6.45, 7.3, 0.55, CH.buff, { arched: true, h: 0.4, d: 0.1 }); gablet(g, b, 3.2, 4.2, 14.4, 1, 0.42, 0, CH.stone, CH.stone, hi); g.use(CH.soot); slab(g, b, 3.4, 12.6, 4, 14.4, 0, 0.03); g.use(CH.stone); const p = b.p(3.7, 0, 0.25); g.lathe(p[0], p[2], [[0.05, 12], [0.3, 12.5], [0.2, 12.52], [0.21, 13.6], [0.1, 13.8], [0.12, 14], [0, 14.15]], 7); for (let i = 0; i < 5; i++) for (const m of [-1, 1]) { const u = 3.7 + m * (0.95 + i * 0.5), t = 16.4 - (0.95 + i * 0.5) * 1.41; slab(g, b, u - 0.06, t - 1.1, u + 0.06, t, 0, 0.12, 't'); } }
  }
  g.use(CH.lead); if (hi) beam(g, [W + 6, RIDGE + 0.05, 0], [E, RIDGE + 0.05, 0], 0.3, 0.2);
  // west end: aisle fronts under the roof's slope, stair turrets beside the tower
  for (const s of [1, -1] as const) {
    const a = s > 0 ? Face.from(W, 0, W, S) : Face.from(W, -S, W, 0), U = (z: number): number => (s > 0 ? z : z + S), top = (z: number): number => EAVE + (S - Math.abs(z)) * PITCH + 0.55, line: V2[] = s > 0 ? [[U(4), 0], [U(S), 0], [U(S), top(S)], [U(4), top(4)]] : [[U(-S), 0], [U(-4), 0], [U(-4), top(4)], [U(-S), top(S)]];
    pierced(g, a, hi, T, line, [door(U(s * 8.4), 1.24, 3.7, { orders: 1, sill: 0.62, k: 0.86 }), win(U(s * 8.4), 1.4, 6.94, 9.85, { lights: 2, k: 0.9, bars: 2 })]); const e = top(S), i = top(7); g.use(CH.stone); beam(g, [W - 0.05, e, s * (S + 0.2)], [W - 0.05, i + 0.1, s * 7], 0.62, 0.24, [0, 1, 0.001]); g.use(CH.buff); facet(g, [W - 9, 14, 0], [W + 0.3, EAVE - 0.4, s * S], [W + 0.3, top(S), s * S], [W + 0.3, top(4), s * 4], [W + 0.3, top(4) - 1, s * 4]);
    const z0 = s > 0 ? B : -6.85, z1 = s > 0 ? 6.85 : -B, r = ringRect(F, z0, W + 0.4, z1); for (const f of Face.ring(r)) { const front = f.nx < -0.5; pierced(g, f, hi, T, rect(0, 0, f.len, 21.2), front ? [win(f.len / 2, 0.6, 5.4, 7.6, { k: 1.2, bars: 1 }), win(f.len / 2, 0.6, 15.6, 17.8, { k: 1.2, bars: 1 })] : []); if (hi) { plinth(g, f, 0, f.len, 0.9, CH.buff); g.use(CH.stone); for (const y of [9, 13.4, 20.9]) slab(g, f, -0.08, y, f.len + 0.08, y + 0.3, 0, 0.12); } }
    g.use(CH.lead); g.quad([F, 21.2, z0], [F, 21.2, z1], [W + 0.4, 21.2, z1], [W + 0.4, 21.2, z0]); const f = Face.from(F, z0, F, z1); gablet(g, f, 0.1, f.len - 0.1, 21.2, 1.9, 0.02, -1.6, CH.buff, CH.stone, hi); { const k = f.back(-1.6); g.use(CH.buff); g.face3(k.p(0.1, 21.2), k.p(k.len - 0.1, 21.2), k.p(k.len / 2, 23.1)); }
    const x = F + 0.5, z = s * 6.35; g.use(CH.buff); oct(g, x, z, [[0.62, 20.6], [0.62, 21.4], [0.5, 21.6], [0.5, 23.9]]); if (hi) { g.use(CH.dark); for (const [nx, nz] of [[-1, 0], [0, 1], [1, 0], [0, -1]] as const) g.quad([x + nx * 0.51 - nz * 0.13, 22, z + nz * 0.51 + nx * 0.13].map(Number) as [number, number, number], [x + nx * 0.51 + nz * 0.13, 22, z + nz * 0.51 - nx * 0.13], [x + nx * 0.51 + nz * 0.13, 23.4, z + nz * 0.51 - nx * 0.13], [x + nx * 0.51 - nz * 0.13, 23.4, z + nz * 0.51 + nx * 0.13]); } g.use(CH.stone); oct(g, x, z, [[0.5, 23.9], [0.68, 24.1], [0.68, 24.35], [0.5, 24.4], [0.01, 27.2]]);
  }
  tower(g, hi); east(g, hi); return clean(g);
}

function tower(g: Geo, hi: boolean): void {
  const r = ringRect(F, -B, -21.6, B); for (const f of Face.ring(r)) {
    const west = f.nx < -0.5, c = f.len / 2, long = Math.abs(f.nx) > 0.5; pierced(g, f, hi, T, rect(0, long && !west ? 17 : 0, f.len, 29), [...(west ? [door(c, 2.2, 3.85, { orders: 3, sill: 0.62, k: 1.2, label: 0.3 }), win(c, 4.06, 9.1, 15.1, { k: 0.8, lights: 4, depth: 1, label: 0.34, bars: 4, head: 'wheel' })] : []), win(c, 1, 22.3, 24.2, { k: 1.1, lights: hi && west ? 2 : 1, bars: 1, label: 0.26 })]);
    for (const u of [0.62, f.len - 0.62]) buttress(g, f, u - 0.62, u + 0.62, west ? 0 : 17, west ? [{ y: 9, p: 0.75, slope: 0.4 }, { y: 20.9, p: 0.5, slope: 0.3 }, { y: 26, p: 0.3, slope: 0.35 }] : [{ y: 26, p: 0.3, slope: 0.35 }], T, hi);
    if (hi) { g.use(CH.stone); slab(g, f, 1.24, 20.9, f.len - 1.24, 21.15, 0, 0.14); slab(g, f, 1.24, 25.9, f.len - 1.24, 26.1, 0, 0.14); const n = 6, w = (f.len - 0.8) / n; for (let i = 0; i < n; i++) { const u = 0.4 + (i + 0.5) * w; g.use(CH.soot); slab(g, f, u - 0.22, 26.5, u + 0.22, 27.6, 0, 0.02, 'lrtb'); g.use(CH.stone); chevron(g, f, u, w, 27.4, 28.75, 0.15, 0.12, CH.stone); } }
    if (west) { const y = 14.9; g.use(CH.stone); for (const m of [-1, 1]) { beam(g, f.p(c + m * 2.75, y, 0.3), f.p(c, 21.6, 0.3), 0.5, 0.26, [0, 1, 0.001]); if (hi) for (let i = 1; i < 9; i++) { const u = c + m * 2.75 * (1 - i / 9), v = y + (6.7 * i) / 9; slab(g, f, u - 0.1 + m * 0.12, v + 0.05, u + 0.1 + m * 0.12, v + 0.38, 0.16, 0.42); } } if (hi) { g.use(CH.buff); g.quad(f.p(c - 0.7, 19.6, 0.16), f.p(c + 0.7, 19.6, 0.16), f.p(c, 21.3, 0.16), f.p(c, 21.3, 0.16)); } }
  }
  const h = 3.75, x = -25.6; g.use(CH.stone); const lo = r, up = square(x, 0, h); for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; g.quad([lo[i * 2]!, 29, lo[i * 2 + 1]!], [lo[j * 2]!, 29, lo[j * 2 + 1]!], [up[j * 2]!, 30.3, up[j * 2 + 1]!], [up[i * 2]!, 30.3, up[i * 2 + 1]!]); }
  for (const f of Face.ring(up)) { // belfry: three tall louvred lights under little gables
    const c = f.len / 2; pierced(g, f, hi, T, rect(0, 30.3, f.len, 38.2), [-1.88, 0, 1.88].map((d) => win(c + d, 0.98, 30.75, 34.6, { k: 0.95, fill: 'louvres', label: 0.12, depth: 0.4, sill: false }))); if (hi) { g.use(CH.stone); for (const d of [-1.88, 0, 1.88]) chevron(g, f, c + d, 1.86, 35, 37.2, 0.17, 0.16, CH.stone); for (const d of [-2.82, -0.94, 0.94, 2.82]) slab(g, f, c + d - 0.07, 30.4, c + d + 0.07, 35.1, 0, 0.14, 'b'); corbels(g, f, 0, f.len, 38, 0.6, CH.stone, { d: 0.2, h: 0.35 }); }
  }
  for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) { g.use(CH.stone); oct(g, x + i * h, j * h, [[0.42, 29.4], [0.4, 33.6], [0.3, 33.9], [0.3, 36], [0.01, 38]]); pinnacle(g, false, x + i * 3.3, j * 3.3, 0.24, 39.3, 41.3, 45.3, CH.stone, CH.lead); if (hi) for (const [a, b] of [[1.75, 3.4], [3.4, 1.75]] as const) pinnacle(g, false, x + i * a, j * b, 0.14, 39.4, 40.4, 42.6, CH.lead, CH.lead); }
  g.use(CH.stone); for (const f of Face.ring(square(x, 0, h + 0.28))) slab(g, f, 0, 38.2, f.len, 38.6, -0.4, 0, 'lr'); battlement(g, square(x, 0, h + 0.2), 38.6, PALE, { low: 0.75, h: 0, w: 0.8, t: 0.3, hi: false }); g.use(CH.lead); const q = square(x, 0, h + 0.1); g.quad([q[0]!, 39.1, q[1]!], [q[2]!, 39.1, q[3]!], [q[4]!, 39.1, q[5]!], [q[6]!, 39.1, q[7]!]);
  spire(g, hi, { x, z: 0, a: 2.4, y0: 39.1, y1: 77, mat: CH.lead, trim: CH.lead, rings: [52, 64], crockets: 1.9, lucarnes: [[40.2, 1.3, 2.4, 1.9], [54.2, 0.8, 1.6, 1.4]], cross: 2.1 });
}

function east(g: Geo, hi: boolean): void {
  const x = 30, c = 6.85, top = (z: number): number => EAVE + (S - Math.abs(z)) * PITCH + 0.5; const f = Face.from(x, c, x, -c); // chancel gable with the great window, a little in front of the aisles
  pierced(g, f, hi, T, [[0, 0], [2 * c, 0], [2 * c, top(c) + 0.3], [c, RIDGE + 0.9], [0, top(c) + 0.3]], [win(c, 5.9, 6.4, 13.3, { k: 1, lights: 5, depth: 0.6, label: 0.36, bars: 5, head: 'wheel' })]); coping(g, f, -0.1, top(c) + 0.35, c, RIDGE + 1.05, 2 * c + 0.1, CH.stone, { w: 0.6, d: 0.14, caps: hi }); if (hi) cross(g, f, c, RIDGE + 1.1, -0.2, 2, CH.stone, { celtic: true });
  const bk = f.back(-0.75); g.use(CH.buff); g.quad(bk.p(0, top(c) - 1), bk.p(2 * c, top(c) - 1), bk.p(2 * c, top(c) + 0.3), bk.p(c, RIDGE + 0.9)); g.face3(bk.p(0, top(c) - 1), bk.p(c, RIDGE + 0.9), bk.p(0, top(c) + 0.3)); g.use(CH.slate); for (const s of [-1, 1]) facet(g, null, [E, top(c) - 0.5, s * c], [x - 0.2, top(c) - 0.5, s * c], [x - 0.2, RIDGE, 0], [E, RIDGE, 0]);
  for (const s of [-1, 1] as const) {
    const side = s > 0 ? Face.from(E - 0.3, c, x, c) : Face.from(x, -c, E - 0.3, -c); pierced(g, side, hi, T, rect(0, 0, side.len, top(c) + 0.3)); const u = s > 0 ? 0.55 : 2 * c - 0.55; buttress(g, f, u - 0.55, u + 0.55, 0, [{ y: 7, p: 0.9, slope: 0.5 }, { y: 18, p: 0.5, slope: 0.4 }], T, hi); pinnacle(g, hi, x - 0.4, s * (c - 0.5), 0.5, 17.4, 20.6, 24.4, CH.buff, CH.stone);
    const a = s > 0 ? Face.from(E, S, E, c - 0.2) : Face.from(E, -c + 0.2, E, -S), L = a.len, out: V2[] = s > 0 ? [[0, 0], [L, 0], [L, top(c)], [0, top(S)]] : [[0, 0], [L, 0], [L, top(S)], [0, top(c)]]; pierced(g, a, hi, T, out, [win(s > 0 ? S - 9.05 : 9.05 - c + 0.2, 1.65, 5.94, 8.1, { lights: 2, k: 0.9, bars: 2 })]); g.use(CH.stone); beam(g, [E - 0.05, top(S), s * (S + 0.2)], [E - 0.05, top(c), s * c], 0.62, 0.24, [0, 1, 0.001]); g.use(CH.buff); facet(g, [E + 9, 14, 0], [E - 0.35, EAVE - 0.4, s * S], [E - 0.35, top(S), s * S], [E - 0.35, top(c), s * c], [E - 0.35, top(c) - 1.2, s * c]);
  }
  // sacristy and passage below the window
  const r = ringRect(E - 0.1, -14.2, 35.8, 6.9); for (const q of Face.ring(r)) if (q.nx > -0.5) { const n = Math.max(1, Math.round(q.len / 3.4)); pierced(g, q, hi, T, rect(0, 0, q.len, 4.3), Array.from({ length: n }, (_, i) => win(((i + 0.5) * q.len) / n, 0.7, 1.3, 2.6, { k: 0.5, lights: 1, bars: 2, label: 0.12 }))); if (hi) { g.use(CH.stone); slab(g, q, 0, 4.15, q.len, 4.35, 0, 0.14); } }
  g.use(CH.slate); const y0 = 4.3, y1 = 6.1, xm = 32, z0 = -14.4, z1 = 7.1, xe = 36.1, xw = E; facet(g, null, [xe, y0, z1], [xe, y0, z0], [xm, y1, z0 + 3], [xm, y1, z1 - 3]); facet(g, null, [xw, y0, z1], [xe, y0, z1], [xm, y1, z1 - 3]); facet(g, null, [xe, y0, z0], [xw, y0, z0], [xm, y1, z0 + 3]); facet(g, null, [xw, y0, z0], [xw, y0, z1], [xm, y1, z1 - 3], [xm, y1, z0 + 3]);
}

const at = (r: number[]): number[] => shift(ccw(r), OX, OZ);
export const stMichaels: LandmarkDef = {
  id: 'st-michaels', name: "St. Michael's Cathedral Basilica", x: OX, z: OZ, yaw: 0,
  blurb: 'Seat of the Roman Catholic archbishop, built from 1845 to plans by William Thomas in English Gothic; the spire of 1865 reaches 79 metres. The dormers were added in 1891 to let more light into the nave, and the whole church was restored until 2016.',
  clear: [at([-30, -14.9, 36, -14.9, 36, 13.6, -30, 13.6]), at([-4, 13, 4, 13, 4, 17, -4, 17]), at([-4, -17, 4, -17, 4, -14.5, -4, -14.5])],
  view: lookFrom(506, -722, 545, -760),
  build: () => ({
    geo: build(true), far: build(false), solid: [ringRect(W, -S, E, S), ringRect(F, -6.85, W + 0.5, 6.85), ringRect(-3.7, S - 0.5, 3.7, 16.6), ringRect(-3.7, -16.7, 3.7, -S + 0.5), ringRect(E - 0.5, -14.2, 35.8, 6.9)].map(at),
    lights: [{ pos: [F - 1.4, 3.4, 0], color: [1, 0.78, 0.5], intensity: 16, range: 11 }, { pos: [0, 3.2, 18], color: [1, 0.78, 0.5], intensity: 12, range: 9 }, { pos: [F - 9, 0.8, 7], color: [1, 0.82, 0.58], intensity: 130, range: 46, dir: [0.22, 0.95, -0.2], cone: 0.8 }, { pos: [F - 9, 0.8, -7], color: [1, 0.82, 0.58], intensity: 130, range: 46, dir: [0.22, 0.95, 0.2], cone: 0.8 }],
  }),
};
