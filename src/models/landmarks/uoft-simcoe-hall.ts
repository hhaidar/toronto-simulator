/**
 * Simcoe Hall of 1924, the university's head office, built against the back of Convocation Hall: two storeys of yellow brick under a low roof of slate, on the
 * corner of the circle a front of stone set at an angle, with paired pilasters, a window in three parts, a gable and a flagpole. Points are given in the frame of the hall next
 * door, whose origin lies DX, DZ away.
 */
import { Geo, type V2, type V3 } from '../../core/geo.ts';
import { Face, arch, archivolt, band, ccw, clean, column, inset, lerp, lookFrom, pathOffset, rect, reveal, ringRect, sheet, slab, worldRing } from './kit.ts';
import { classic, lump, modillions } from './masonry.ts';
import { GL, L, litGlass } from './mats.ts';
import { HALL, mould, oaken, quoins, sashes, strip, type Win } from './uoft-brick.ts';
import type { LandmarkDef } from './types.ts';

const OX = -391, OZ = 804, DX = 39, DZ = 15, E = HALL, S = (p: number[]): number[] => p.map((v, i) => v + (i % 2 ? DZ : DX)), F = (ax: number, az: number, bx: number, bz: number): Face => Face.from(ax + DX, az + DZ, bx + DX, bz + DZ);
const EAVE = 11.52, DECK = 12.95, STRING = 6.35, FOOT = 1.05, C = classic({ stone: E.stone, worn: E.soot, soot: E.soot, frame: E.sash });
/** What only somebody close by can see. */ let X = new Geo();

/** Outside of the building from the corner beside Convocation Hall's round bay, along the circle, round the west side, to the south-east corner. The front at the corner stands before the third edge. */
const P = S([-11.5, -24.5, -36.2, -24.5, -43.2, -32.2, -43.2, -47.8, -59.5, -47.8, -59.5, 26.6, -42.9, 26.6, -42.9, 22.4, -20.8, 22.4, -20.8, 15.9]);
/** Its edge along Convocation Hall. */
const BACK = S([-21.3, 15.8, -21.3, 8.8, -26.2, 8.8, -26.2, -8.9, -21.3, -8.9, -21.3, -15.8, -17.6, -15.7, -11.5, -19]);

const low = (u: number): Win => ({ u, w: 1.15, v: 2.95, t: 5.35, panes: [3, 4], rim: 0.14 }), high = (u: number): Win => ({ u, w: 1.15, v: 7.55, t: 9.6, panes: [3, 4], rim: 0.14 }), round = (u: number): Win => ({ u, w: 1.38, v: 7, t: 9.02, round: true, panes: [3, 6], rim: 0.2 });
function range(g: Geo, hi: boolean, f: Face, us: readonly number[], up: (u: number) => Win, seed: number, extra: Win[] = [], holes: V2[][] = [], skip: readonly number[] = []): void {
  sashes(g, X, hi, f, rect(0, 0.1, f.len, 11), [...us.flatMap((u, i) => (skip.includes(i) ? [up(u)] : [low(u), up(u)])), ...extra], E.brick, seed, holes);
}

/** Shallow niche with a round head: in it a window with a flat head, or nothing but brick; some have a rim of stone. */
function niche(g: Geo, hi: boolean, f: Face, u: number, seed: number, o: { blind?: boolean; rim?: number; w?: number; v?: number; t?: number } = {}): V2[] {
  const { blind = false, rim = 0, w = 1.24, v = 7.1, t = 9 } = o, l = arch(u - w / 2, v, u + w / 2, t, w / 2, hi ? 10 : 4), q = f.sub(0, f.len, 0, hi ? -0.13 : 0.03), p: Win[] = blind ? [] : [{ u, w: w - 0.1, v: v + 0.02, t: t + 0.02, panes: [3, 4], rim: 0, sill: false }];
  if (hi) { g.use(E.brick); reveal(g, f, l, 0, -0.13); sashes(g, X, hi, q, l, p, E.brick, seed); } else for (const e of p) { g.use(litGlass(seed % 1)); sheet(g, q, rect(e.u - e.w / 2, e.v, e.u + e.w / 2, e.t)); }
  g.use(E.stone); if (rim) archivolt(g, f, u, t, w / 2, rim, 0.05, hi ? 10 : 4, v, true); if (hi || rim) slab(g, f, u - w / 2 - 0.2, v - 0.15, u + w / 2 + 0.2, v, 0, 0.1); return l;
}
/** The way over to the Myhal Centre: a tube of glass between floors of dark metal. */
function bridge(g: Geo, hi: boolean): void {
  const x0 = -67.1, x1 = -59.5, a = -46.65, b = -43.9, v0 = 5.75, v1 = 9.7; for (const f of [F(x1, a, x0, a), F(x0, b, x1, b)]) { g.use(GL.clear); g.quad(f.p(0, v0 + 0.32, -0.06), f.p(f.len, v0 + 0.32, -0.06), f.p(f.len, v1 - 0.12, -0.06), f.p(0, v1 - 0.12, -0.06)); g.use(E.lead); slab(g, f, 0, v0, f.len, v0 + 0.32, -0.2, 0, 'lrb'); slab(g, f, 0, v1 - 0.12, f.len, v1, -0.2, 0, 'lrt'); if (hi) { g.use(E.iron); for (let i = 1; i < 6; i++) slab(g, f, i * 1.2 - 0.025, v0 + 0.32, i * 1.2 + 0.025, v1 - 0.12, -0.06, 0.01, 'tb'); } }
  g.use(E.lead); const [A, B] = [S([x0, a]), S([x1, b])] as [[number, number], [number, number]]; g.cap(ringRect(A[0], A[1], B[0], B[1]), v1); g.quad([A[0], v0, A[1]], [B[0], v0, A[1]], [B[0], v0, B[1]], [A[0], v0, B[1]]);
}

/** The front at the corner: stone, 10.5 m wide, standing out from the ranges on both sides. */
function front(g: Geo, hi: boolean): void {
  const f = F(-33.35, -27.25, -40.85, -34.75), W = f.len, m = W / 2; g.use(E.brick);
  const door: V2[] = arch(m - 1.05, 0.62, m + 1.05, 3.45, 1.05, hi ? 14 : 5), mid = arch(m - 0.76, 6.62, m + 0.76, 9.45, 0.76, hi ? 14 : 5), side = [-1, 1].map((s) => rect(m + s * 1.88 - 0.46, 6.62, m + s * 1.88 + 0.46, 9.45));
  sheet(g, f, [[0, 0.1], [W, 0.1], [W, 11.3], [0, 11.3]], hi ? [door, mid, ...side] : []);
  for (const [a, b] of [[f.p(0, 0, -4.2), f.p(0, 0, 0)], [f.p(W, 0, 0), f.p(W, 0, -4.2)]] as const) { const q = Face.from(a[0], a[2], b[0], b[2]); sheet(g.use(E.brick), q, rect(0, 0.1, q.len, 11.3)); }
  if (!hi) { g.use(GL.dim); sheet(g, f, mid, [], 0.05); for (const q of side) sheet(g, f, q, [], 0.05); g.use(E.green); sheet(g, f, door, [], 0.05); }
  else {
    for (const q of [mid, ...side]) { g.use(E.stone); reveal(g, f, q, 0, -0.24); g.use(litGlass(q[0]![0] % 1)); sheet(g, f, q, [], -0.24); g.use(E.sash); band(g, f, q, inset(q, 0.08), -0.18); const [a, v0] = q[0]!, b = q[1]![0], bar = (u0: number, y0: number, u1: number, y1: number, d: number) => X.quad(f.p(u0, y0, d), f.p(u1, y0, d), f.p(u1, y1, d), f.p(u0, y1, d)); X.use(E.sash); bar(a, 7.98, b, 8.06, -0.17); for (let k = 1; k < 6; k++) if (k !== 3) bar(a, lerp(v0, 9.45, k / 6) - 0.014, b, lerp(v0, 9.45, k / 6) + 0.014, -0.2); for (let k = 1; k < 3; k++) bar(lerp(a, b, k / 3) - 0.014, v0, lerp(a, b, k / 3) + 0.014, q === mid ? 10.05 : 9.45, -0.2); }
    g.use(E.stone); archivolt(g, f, m, 9.45, 0.76, 0.24, 0.08, 14, 9.45, true); slab(g, f, m - 2.6, 6.4, m + 2.6, 6.62, 0, 0.16); for (const s of [-1, 1]) for (const [u, w] of [[1.12, 0.36], [2.52, 0.3]] as const) { slab(g, f, m + s * u - w / 2, 6.62, m + s * u + w / 2, 9.45, 0, 0.07, 'tb'); slab(g, f, m + s * u - w / 2 - 0.04, 9.28, m + s * u + w / 2 + 0.04, 9.45, 0, 0.12); }
    // the door: two leaves under a fan of glass
    reveal(g, f, door, 0, -0.45); oaken(g, X, true, f, m - 1.05, m + 1.05, 0.62, 3.35, -0.45, 2, E.green); g.use(E.sash); slab(g, f, m - 1.05, 3.33, m + 1.05, 3.47, -0.45, -0.36, 'lr'); g.use(GL.warm); sheet(g, f, arch(m - 1.05, 3.47, m + 1.05, 3.47, 1.05, 14).slice(2), [], -0.45);
    X.use(E.sash); for (let k = 1; k < 8; k++) { const a = (k / 8) * Math.PI, cs = Math.cos(a), sn = Math.sin(a), e = 0.018; X.quad(f.p(m + cs * 0.3 + sn * e, 3.47 + sn * 0.3 - cs * e, -0.43), f.p(m + cs * 1.05 + sn * e, 3.47 + sn * 1.05 - cs * e, -0.43), f.p(m + cs * 1.05 - sn * e, 3.47 + sn * 1.05 + cs * e, -0.43), f.p(m + cs * 0.3 - sn * e, 3.47 + sn * 0.3 + cs * e, -0.43)); } for (const r of [0.3, 0.72]) archivolt(X, f, m, 3.47, r, 0.035, -0.425, 12);
  }
  // paired pilasters from the ground to the entablature
  for (const u of [0.72, 2.12, W - 2.12, W - 0.72]) { const w = 1.02; g.use(E.stone); slab(g, f, u - w / 2 - 0.05, 0.1, u + w / 2 + 0.05, FOOT, 0, 0.3, 'b'); slab(g, f, u - w / 2, FOOT, u + w / 2, 9.15, 0, 0.17, 'tb'); if (hi) { slab(g, f, u - w / 2 - 0.04, FOOT, u + w / 2 + 0.04, FOOT + 0.18, 0, 0.23, 'b'); C.capital(X, f, u, w, 9.15, 0.6, 0.17, true); } else { g.use(E.soot); slab(g, f, u - w / 2 - 0.08, 9.15, u + w / 2 + 0.08, 9.75, 0, 0.25); } }
  // entablature and gable
  const path = [f.p(0, 0, -4), f.p(0, 0, 0), f.p(W, 0, 0), f.p(W, 0, -4)].flatMap((p) => [p[0], p[2]]); const A = 9.75;
  mould(g, path, false, hi ? [[0, A], [0.2, A], [0.2, A + 0.16], [0.24, A + 0.18], [0.24, A + 0.34], [0.32, A + 0.42], [0.2, A + 0.45], [0.2, 10.82], [0.27, 10.86], [0.27, 11.04], [0.6, 11.08], [0.62, 11.22], [0.74, 11.4], [0.76, EAVE - 0.02], [0, EAVE + 0.02]] : [[0, A], [0.24, A], [0.24, 10.9], [0.7, 11.1], [0.76, EAVE - 0.02], [0, EAVE + 0.02]], E.stone);
  if (hi) { X.use(E.stone); modillions(X, path, false, 10.86, 0.27, 0.42, 0.17, 0.12, 0.25); }
  const rise = 2.1, y0 = EAVE + 0.02, half = m + 0.76, k = rise / half, back = -9, apex = y0 + rise; g.use(E.stone); sheet(g, f, [[0, y0], [W, y0], [m, y0 + k * m]], [], 0.2);
  for (const s of [-1, 1]) { const e = m + s * half, line = (d: number, h: number): [V3, V3] => [f.p(e, y0 + h, d), f.p(m, apex + h, d)], q = (a: [V3, V3], b: [V3, V3]): void => { if (s < 0) g.quad(a[0], a[1], b[1], b[0]); else g.quad(a[1], a[0], b[0], b[1]); }; g.use(E.stone); q(line(0.2, -0.34), line(0.36, -0.3)); q(line(0.36, -0.3), line(0.36, -0.12)); q(line(0.36, -0.12), line(0.7, -0.08)); q(line(0.7, -0.08), line(0.78, 0.2)); g.use(E.slate); q(line(0.78, 0.2), line(back, 0.2)); if (hi) { X.use(E.stone); const L0 = Math.hypot(half, rise), n = Math.round(L0 / 0.27); for (let i = 3; i < n - 1; i++) { const t = (i + 0.5) / n, u = lerp(e, m, t), v = y0 + rise * t - 0.3; slab(X, f, u - 0.06, v, u + 0.06, v + 0.17, 0.36, 0.5, 't'); } } }
  { const b = f.p(0, 0, back), a = f.p(W, 0, back), q = Face.from(a[0], a[2], b[0], b[2]); g.use(E.slate); sheet(g, q, [[m - half, y0 + 0.2], [m + half, y0 + 0.2], [m, apex + 0.2]], [], 0); }
  if (hi) { X.use(E.stone); lump(X, f, m, 12.35, 0.2, 0.5, 0.62, 0.22, 10); for (const s of [-1, 1]) for (let i = 0; i < 5; i++) lump(X, f, m + s * (0.75 + i * 0.36), 12.1 - i * 0.075, 0.2, 0.25, 0.2 - i * 0.022, 0.13, 7); }
  // porch before the door: a column on each side, a rounded gable over them, steps
  const top = 5.12, D = 1.05; for (const s of [-1, 1]) { const u = m + s * 1.72; g.use(E.stone); slab(g, f, u - 0.36, 0.1, u + 0.36, FOOT, 0, D, 'b'); const p = f.p(u, 0, 0.72); column(g, p[0], p[2], FOOT, 4.55, 0.2, { capital: 'corinthian', segs: hi ? 14 : 6, lo: !hi }); slab(g, f, u - 0.22, FOOT, u + 0.22, 4.55, 0, 0.12, 'tb'); }
  g.use(E.stone); slab(g, f, m - 2.02, 4.55, m + 2.02, top - 0.14, 0, 0.98); slab(g, f, m - 2.16, top - 0.14, m + 2.16, top, 0, D + 0.08); { const n = hi ? 14 : 6, w = 2.16, h = 0.98, R = (w * w + h * h) / (2 * h), a0 = Math.asin(w / R), pt = (r: number, i: number): V2 => { const a = lerp(-a0, a0, i / n); return [m + Math.sin(a) * r, top + h - R + Math.cos(a) * r]; }, face: V2[] = []; for (let i = n; i >= 0; i--) { const p = pt(R - 0.26, i); if (p[1] > top) face.push(p); } face.push([m - 1.6, top], [m + 1.6, top]); sheet(g, f, face, [], 0.7); for (let i = 0; i < n; i++) { const a = pt(R, i), b = pt(R, i + 1), e = pt(R - 0.26, i), d = pt(R - 0.26, i + 1), q = (p: V2, z: number): V3 => f.p(p[0], p[1], z); g.use(E.stone); g.quad(q(e, D + 0.1), q(d, D + 0.1), q(b, D + 0.1), q(a, D + 0.1)); g.quad(q(e, 0.7), q(d, 0.7), q(d, D + 0.1), q(e, D + 0.1)); g.use(E.lead); g.quad(q(a, D + 0.1), q(b, D + 0.1), q(b, 0), q(a, 0)); } }
  if (hi) { X.use(E.stone); for (let i = 0; i < 16; i++) { const u = m - 1.95 + i * 0.26; slab(X, f, u - 0.05, top - 0.28, u + 0.05, top - 0.14, 0.98, 1.09, 't'); } } g.use(E.stone); for (let i = 1; i < 4; i++) slab(g, f, m - 2.75, 0.1, m + 2.75, 0.1 + i * 0.13, 0, 2.75 - i * 0.34, 'lrb'); slab(g, f, m - 2.75, 0.1, m + 2.75, 0.62, -0.45, 1.4, 'lrb'); for (const s of [-1, 1]) { const a = m + s * 3.08; slab(g, f, a - 0.34, 0.1, a + 0.34, 0.86, 0, 2.6, 'b'); slab(g, f, a - 0.4, 0.86, a + 0.4, 0.94, 0, 2.66); }
  if (hi) { const u = m + 1.5, at = (d: number, v: number): V3 => f.p(u, v, d); X.use(E.iron); X.tube([at(1.5, 0.62), at(1.5, 1.5), at(1.75, 1.52), at(3.1, 1.03), at(3.1, 0.15)], 0.021, 6); }
  // flagpole on the gable
  const t = f.p(m, 0, 0.1), H = 21.4; g.use(L.steelWhite); g.lathe(t[0], t[2], [[0.07, apex - 0.2], [0.06, apex + 3], [0.035, H]], hi ? 8 : 4); if (hi) { g.use(L.brass); g.ellipsoid([t[0], H + 0.08, t[2]], [0.1, 0.1, 0.1], 8, 6); g.use(E.lead); g.lathe(t[0], t[2], [[0, apex + 0.55], [0.3, apex + 0.55], [0.3, apex + 0.62], [0.05, apex + 1.05]], 4); }
}

/** Iron post with a lantern of six panes, left and right of the door. */
function lantern(o: Geo, x: number, y: number, z: number): void {
  const g = new Geo();
  g.use(E.iron); g.lathe(x, z, [[0.2, 0.12], [0.2, 0.3], [0.13, 0.42], [0.12, 0.95], [0.06, 1.05], [0.045, 2.9], [0.07, 2.95], [0.05, 3.05], [0.12, 3.16]], 10); g.box(x, 2.72, z, 0.6, 0.035, 0.035); g.use(L.led); g.lathe(x, z, [[0.13, 3.17], [0.19, 3.62]], 6); g.use(E.iron); g.lathe(x, z, [[0.24, 3.62], [0.22, 3.68], [0.07, 3.86], [0.03, 3.9], [0, 4]], 6); for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; g.tube([[x + Math.cos(a) * 0.133, 3.16, z + Math.sin(a) * 0.133], [x + Math.cos(a) * 0.196, 3.63, z + Math.sin(a) * 0.196]], 0.011, 4); } o.append(g, [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, y, 0, 1]);
}
const POSTS: readonly V3[] = [-3.08, 3.08].map((s) => F(-33.35, -27.25, -40.85, -34.75).p(5.303 + s, 0.82, 2.05));

function build(hi: boolean): Geo {
  if (hi) X = new Geo(); const g = new Geo();
  // towards the circle: seven windows wide, a small door in the middle
  { const f = F(-11.5, -24.5, -36.2, -24.5), us = [-13, -16.38, -19.76, -23.14, -26.52, -29.9, -33.28].map((x) => -11.5 - x), u = us[3]!, hole = rect(u - 0.62, 0.35, u + 0.62, 3.25); range(g, hi, f, us, high, 3, [{ u, w: 1, v: 4.55, t: 5.6, panes: [3, 2], rim: 0.12 }], hi ? [hole] : [], [3]); g.use(E.stone); if (hi) { reveal(g, f, hole, 0, -0.3); oaken(g, X, true, f, u - 0.62, u + 0.62, 0.35, 3.25, -0.3, 1, E.green); g.use(E.stone); for (const s of [-1, 1]) { slab(g, f, u + s * 0.86 - 0.24, 0.1, u + s * 0.86 + 0.24, 3.45, 0, 0.12, 'b'); } slab(g, f, u - 1.1, 3.25, u + 1.1, 3.72, 0, 0.16); slab(g, f, u - 1.24, 3.72, u + 1.24, 3.9, 0, 0.34); slab(g, f, u - 1.1, 0.1, u + 1.1, 0.35, -0.3, 0.9, 'b'); } else { g.use(E.green); sheet(g, f, hole, [], 0.05); } }
  // north of the front, looking over the circle too: four tall windows with round heads
  const wallOf = (f: Face): V2[] => rect(0, 0.1, f.len, 11), plain = (p: Win): Win => ({ ...p, rim: 0 }), NE = F(-43.2, -32.2, -43.2, -47.8), NN = F(-43.2, -47.8, -59.5, -47.8); range(g, hi, NE, [3.8, 7.1, 10.4, 13.7], round, 5);
  { const us = [2.2, 5.18, 8.15, 11.12, 14.1], n = us.map((u, i) => niche(g, hi, NN, u, i, { blind: true, rim: 0.2, w: 1.38, t: 9.02 })); sashes(g, X, hi, NN, wallOf(NN), us.map(low), E.brick, 7, hi ? n : []); }
  // west side: the council chamber behind arched windows, a long plain range a little further back, the south end
  const N = F(-59.5, -47.8, -59.5, -29.2), M = F(-59.4, -29.2, -59.4, 18.4), E1 = F(-59.5, 18.4, -59.5, 26.6), E2 = F(-59.5, 26.6, -42.9, 26.6), E3 = F(-42.9, 26.6, -42.9, 22.4), bays = Array.from({ length: 15 }, (_, i) => ((i + 0.5) * M.len) / 15);
  sashes(g, X, hi, N, wallOf(N), [5.1, 8.2, 11.3, 14.4].flatMap((u) => [low(u), round(u)]), E.brick, 11); sashes(g, X, hi, M, wallOf(M), bays.flatMap((u) => [plain(low(u)), plain(high(u))]), E.brick, 13);
  for (const [f, us, shut] of [[E1, [2.9, 4.8], 9], [E2, [2.72, 4.6, 7.36, 9.24, 12.06, 13.94], 4], [E3, [1.25, 3.05], 9]] as const) { const n = us.map((u, i) => niche(g, hi, f, u, u * 3.3, { blind: i >= shut })); sashes(g, X, hi, f, wallOf(f), us.map((u) => plain({ ...low(u), w: 1.14 })), E.brick, 17, hi ? n : []); }
  if (hi) for (const [f, ends] of [[NN, [0, 1]], [NE, [1]], [N, [0, 1]], [E1, [0, 1]], [E2, [0, 1]], [E3, [0]]] as const) for (const e of ends) quoins(g, f, e ? f.len - 1.05 : 0, e ? f.len : 1.05, FOOT + 0.05, 10.6, 21, 0.06, E.brick);
  bridge(g, hi); g.use(E.green); slab(g, N, 1.75, 1.5, 2.75, 3.7, 0, 0.05, ''); g.use(E.stone); slab(g, N, 1.5, 0.1, 3, 1.5, 0, 1.4, 'b'); for (let i = 0; i < 7; i++) slab(g, N, 3, 0.1, 3 + (7 - i) * 0.29, 0.3 + i * 0.2, 0, 1.4, 'lb'); if (hi) { g.use(E.iron); for (const v of [0.5, 0.98]) g.tube([N.p(1.55, 1.5 + v, 0.05), N.p(1.55, 1.5 + v, 1.34), N.p(3, 1.5 + v, 1.34), N.p(5, 0.15 + v, 1.34)], 0.02, 5); }
  range(g, hi, F(-42.9, 22.4, -20.8, 22.4), [2.4, 5.85, 9.3, 12.75, 16.2, 19.65], high, 19); range(g, hi, F(-20.8, 22.4, -20.8, 15.9), [2, 4.6], high, 23);
  mould(g, P, false, [[0.1, 0.1], [0.1, FOOT - 0.08], [0, FOOT]], E.stone); mould(g, P, false, hi ? [[0, STRING], [0.07, STRING + 0.03], [0.09, STRING + 0.17], [0, STRING + 0.22]] : [[0, STRING], [0.09, STRING + 0.1], [0, STRING + 0.22]], E.soot);
  mould(g, P, false, hi ? [[0, 10.62], [0.05, 10.65], [0.05, 10.9], [0.12, 10.95], [0.12, 11.02], [0.4, 11.06], [0.42, 11.2], [0.56, 11.42], [0.56, EAVE], [0, EAVE + 0.04]] : [[0, 10.62], [0.1, 11], [0.56, 11.2], [0.56, EAVE], [0, EAVE + 0.04]], E.soot);
  // low slates round a flat roof
  const inner = pathOffset(P, -2.7); g.use(E.slate); strip(g, pathOffset(P, 0.5), EAVE + 0.02, inner, DECK); g.use(E.roof); g.cap(ccw([...inner, ...BACK]), DECK);
  // roof over the great chamber in the middle, some boxes of the machinery
  const [cx, cz] = S([-34.6, -10]) as [number, number]; g.use(E.lead); g.box(cx, DECK + 0.85, cz, 6.8, 1.7, 6.8, 'by'); g.use(E.slate); g.lathe(cx, cz, [[5.1, DECK + 1.68], [0, DECK + 3.7]], 4, [Math.PI / 4, Math.PI * 2.25]); g.use(E.roof); for (const [x, z, w, h, d] of [[-52, 4, 5, 2.4, 7], [-51, -30, 3.4, 1.5, 3.4], [-34, 13, 4, 1.8, 3]] as const) { const [a, b] = S([x, z]) as [number, number]; g.box(a, DECK + h / 2, b, w, h, d, 'y'); g.cap(ringRect(a - w / 2, b - d / 2, a + w / 2, b + d / 2), DECK + h); }
  front(g, hi); for (const p of POSTS) if (hi) lantern(g, p[0], p[1], p[2]); return clean(g);
}

const W = worldRing(OX, OZ, 0);
export const simcoeHall: LandmarkDef = {
  id: 'uoft-simcoe-hall', name: 'Simcoe Hall', blurb: 'The president of the university works behind this stone front of 1924.', x: OX, z: OZ, yaw: 0,
  clear: [W(ccw([...P, ...BACK]))], view: lookFrom(-368, 765, -389, 788),
  build() {
    const geo = build(true), fine = clean(X); return { geo, far: build(false), pieces: [{ id: 'uoft-simcoe-fine', lods: [fine], maxDist: 120, at: [[0, 0, 0, 0]] }], lights: POSTS.map((p) => ({ pos: [p[0], 3.4 + p[1], p[2]] as V3, color: [1, 0.8, 0.55] as V3, intensity: 16, range: 11 })),
      solid: [W(ccw([...P, ...BACK])), W(ccw([[-33.35, -27.25], [-40.85, -34.75], [-43.8, -31.8], [-36.3, -24.3]].flatMap(([x, z]) => [x! + DX, z! + DZ])))] };
  },
};
