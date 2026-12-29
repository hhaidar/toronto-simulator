/**
 * Masonic Temple, 888 Yonge Street on the corner of Davenport Road (William Sparling, 1917, opened 1918): an Italian palace of the lodges. Two storeys of pale limestone carry dark brown brick with tall
 * framed windows, a heavy stone cornice and a brick attic; the corner is rounded and all of stone. Later a concert hall and a television studio, now the house of Info-Tech.
 */
import { Geo, type V2, type V3 } from '../../core/geo.ts';
import { defineMaterial, Emit, M } from '../../core/materials.ts';
import { plain } from './campus-modern.ts';
import { dentils, pilaster } from './classic.ts';
import { arch, archivolt, beam, circle, clean, column, doors, Face, lerp, lookFrom, PROFILE, rail, rect, reveal, sheet, slab, steps, sweep, window } from './kit.ts';
import { Drum, letters, type Sheet } from './letters.ts';
import { GL, L, litGlass } from './mats.ts';
import { classic, hash, modillions } from './masonry.ts';
import { local, roof } from './north-yonge-parts.ts';
import type { LandmarkBuild, LandmarkDef } from './types.ts';

const X = 267, Z = -2943, loc = local(X, Z), T = {
  stone: defineMaterial('masonic.stone', { color: [0.735, 0.695, 0.61], rough: 0.88, tex: 'limestone' }),
  worn: defineMaterial('masonic.stone.worn', { color: [0.63, 0.59, 0.51], rough: 0.92, tex: 'limestone' }),
  soot: defineMaterial('masonic.stone.shade', { color: [0.48, 0.445, 0.38], rough: 0.95, tex: 'limestone' }),
  brick: defineMaterial('masonic.brick', { color: [0.3, 0.22, 0.165], rough: 0.92, tex: 'brick_red', texSize: 2.4 }),
  weave: defineMaterial('masonic.brick.pattern', { color: [0.19, 0.125, 0.1], rough: 0.92, tex: 'brick_dark' }),
  back: defineMaterial('masonic.brick.common', { color: [0.42, 0.29, 0.22], rough: 0.94, tex: 'brick_red', texSize: 2.6 }),
  frame: defineMaterial('masonic.frame', { color: [0.12, 0.1, 0.085], rough: 0.6 }),
  white: defineMaterial('masonic.letters', { color: [0.9, 0.9, 0.89], rough: 0.45, emissive: [1, 0.98, 0.95], emit: 1.6, channel: Emit.Night }),
} as const, K = classic({ stone: T.stone, worn: T.worn, soot: T.soot, frame: T.frame });
const V1 = 4.6, V2_ = 5.05, V3_ = 8.2, V4 = 9, E0 = 22.2, E1 = 24.5, ROOF = 26.1, TOP = 27.35, R = 4.2;

// the plan: Davenport Road, the round corner, Yonge Street, and then the back in its steps
const P = { x: 287.09 - X, z: -2926.08 - Z }, W: V2 = [246.38 - X, -2936.61 - Z], N: V2 = [287.26 - X, -2952.12 - Z];
const unit = (a: V2): V2 => { const l = Math.hypot(a[0] - P.x, a[1] - P.z); return [(a[0] - P.x) / l, (a[1] - P.z) / l]; }, a1 = unit(W), a2 = unit(N), half = Math.acos(a1[0] * a2[0] + a1[1] * a2[1]) / 2, tang = R / Math.tan(half);
const A: V2 = [P.x + a1[0] * tang, P.z + a1[1] * tang], B: V2 = [P.x + a2[0] * tang, P.z + a2[1] * tang], mid = unit([P.x + a1[0] + a2[0], P.z + a1[1] + a2[1]]), CX = P.x + (mid[0] * R) / Math.sin(half), CZ = P.z + (mid[1] * R) / Math.sin(half);
const T0 = Math.atan2(A[1] - CZ, A[0] - CX), T1 = Math.atan2(B[1] - CZ, B[0] - CX), TM = (T0 + T1) / 2, round = (n: number): number[] => Array.from({ length: n + 1 }, (_, i) => { const t = lerp(T0, T1, i / n); return [CX + Math.cos(t) * R, CZ + Math.sin(t) * R]; }).flat();
const REST = [282.43, -2953.4, 282.33, -2958.24, 274.41, -2958.09, 267.88, -2960.96, 260.31, -2963.25, 260.31, -2959.22, 253.07, -2961.12].map((v, i) => v - (i % 2 ? Z : X)), front = (n: number): number[] => [...W, ...round(n), ...N], whole = (n: number): number[] => [...front(n), ...REST];
const DAV = Face.from(...W, ...A), YON = Face.from(...B, ...N);

/** Window behind a lattice of crossed bars, as on the ground floor. */
function grille(g: Geo, hi: boolean, f: Face, u: number, w: number, v0: number, v1: number): void {
  g.use(T.stone); reveal(g, f, rect(u - w / 2, v0, u + w / 2, v1), 0, -0.3); g.use(litGlass(hash(u, v0))); plain(g, f, v0, v1, u - w / 2, u + w / 2, -0.3); if (!hi) return; g.use(T.frame); const s = 0.42, a = u - w / 2, b = u + w / 2, h = v1 - v0;
  for (let k = -Math.ceil(h / s); k < Math.ceil((w + h) / s); k++) for (const q of [1, -1]) { let u0 = a + k * s, p0 = v0, u1 = u0 + h, p1 = v1; if (u0 < a) { p0 += a - u0; u0 = a; } if (u1 > b) { p1 -= u1 - b; u1 = b; } if (p1 - p0 < 0.08) continue; const X0 = q > 0 ? u0 : a + b - u0, X1 = q > 0 ? u1 : a + b - u1; beam(g, f.p(X0, p0, -0.14), f.p(X1, p1, -0.14), 0.02, 0.03, f.n, false); }
  for (const c of [a, b - 0.06]) slab(g, f, c, v0, c + 0.06, v1, -0.3, -0.12, 'tb');
}
/** Panel of dark brick laid in diamonds, in a stone frame. */
function diamonds(g: Geo, hi: boolean, f: Face, u: number, w: number, v0: number, v1: number): void {
  g.use(T.weave); slab(g, f, u - w / 2, v0, u + w / 2, v1, 0, 0.03); if (!hi) return; g.use(T.worn); const n = 3, c = (v0 + v1) / 2, h = (v1 - v0) / 2 - 0.12, k = w / n / 2; for (let i = 0; i < n; i++) { const m = u - w / 2 + k * (2 * i + 1), q = (e: number): V2[] => [[m, c - h * e], [m + k * e * 0.92, c], [m, c + h * e], [m - k * e * 0.92, c]]; sheet(g, f, q(1), [q(0.82)], 0.05); g.use(T.stone); sheet(g, f, q(0.28), [], 0.05); g.use(T.worn); }
}
/** One street side: stone below, brick above; `us` are the middles of its bays. */
function side(g: Geo, hi: boolean, f: Face, us: readonly number[], yonge: boolean): void {
  const len = f.len, base: V2[][] = [], brick: V2[][] = [], small = (u: number, w: number, v0: number, v1: number): V2[] => rect(u - w / 2, v0, u + w / 2, v1);
  const mezz = Array.from({ length: yonge ? 7 : 14 }, (_, i) => ((i + 0.5) * len) / (yonge ? 7 : 14)), low = yonge ? [us[0]! - 0.4, us[2]! + 0.4] : us.filter((_, i) => i !== 3 && i !== 6), tall = (i: number): boolean => (yonge ? i !== 1 : i % 2 === 0);
  if (hi) { for (const u of low) base.push(small(u, yonge ? 1.2 : 2.3, 1.5, yonge ? 3.4 : 3.9)); mezz.forEach((u, i) => { if (i % 2 === 0) base.push(small(u, 1.25, 5.65, 7.55)); }); us.forEach((u, i) => { if (tall(i)) brick.push(small(u, 2.1, 10.4, 15)); brick.push(small(u, 1.9, 17.9, 20.4)); }); }
  const door = (u: number, w: number, h: number): void => { base.push(rect(u - w / 2, 0, u + w / 2, h)); }; if (hi && !yonge) { door(us[3]!, 2.3, 3.8); door(us[6]!, 1.9, 3.1); }
  const uc = us[1]!, arches = [-2.75, 0, 2.75].map((d): V2[] => arch(uc + d - 1, 0, uc + d + 1, 2.95, 1, hi ? 10 : 4)); if (yonge) base.push(...arches);
  const lo: [number, number] = [uc - 2.55, uc + 2.55], ven = [rect(lo[0] - 0.75, 10.4, lo[0] + 0.75, 14.2), arch(uc - 1.25, 10.4, uc + 1.25, 14.5, 1.25, hi ? 10 : 4), rect(lo[1] - 0.75, 10.4, lo[1] + 0.75, 14.2)]; if (yonge) brick.push(...ven);
  g.use(T.stone); sheet(g, f, rect(0, 0, len, V4), base); g.use(T.brick); sheet(g, f, rect(0, V4, len, E0), brick); plain(g, f, E1, ROOF); g.use(T.stone); plain(g, f, E0, E1);
  for (const u of low) if (hi && !yonge) grille(g, hi, f, u, 2.3, 1.5, 3.9); else if (!yonge) { g.use(GL.dim); plain(g, f, 1.5, 3.9, u - 1.15, u + 1.15, 0.03); } else K.sash(g, f, u, 1.2, 1.5, 3.4, hi, { hood: 0.75, frame: 0.18, panes: [2, 2] });
  mezz.forEach((u, i) => { if (i % 2 === 0) K.sash(g, f, u, 1.25, 5.65, 7.55, hi, { frame: 0.16, panes: [2, 1], sill: true }); else diamonds(g, hi, f, u, 1.9, 5.6, 7.6); });
  us.forEach((u, i) => {
    if (tall(i)) K.sash(g, f, u, 2.1, 10.4, 15, hi, { hood: 1.15, frame: 0.3, panes: [3, 2] }); else if (!yonge) { g.use(T.weave); plain(g, f, 10.4, 15, u - 1.05, u + 1.05, 0.03); if (hi) { g.use(T.stone); for (const s of [-1.2, 1.2]) slab(g, f, u + s - 0.15, 10.4, u + s + 0.15, 15.3, 0, 0.07, 'tb'); slab(g, f, u - 1.05, 15, u + 1.05, 15.3, 0, 0.07, 'lr'); slab(g, f, u - 1.4, 15.3, u + 1.4, 15.95, 0, 0.09, 'tb'); g.use(T.worn); slab(g, f, u - 1.5, 15.95, u + 1.5, 16.15, 0, 0.3); slab(g, f, u - 1.45, 10.2, u + 1.45, 10.4, 0, 0.18); } }
    if (hi || tall(i)) K.sash(g, f, u, 1.9, 17.9, 20.4, hi, { frame: 0.24, panes: [3, 1], mat: T.stone });
  });
  if (hi) { g.use(T.stone); for (const e of [0, 1]) for (let k = 0; k < 22; k++) { const v = V4 + 0.04 + k * 0.6, w = k % 2 ? 0.62 : 1; if (e) slab(g, f, len - w, v, len, v + 0.54, 0, 0.06); else slab(g, f, 0, v, w, v + 0.54, 0, 0.06); } for (const u of yonge ? [0.3, uc - 5.1, uc + 5.1, len - 0.3] : [0.3, ...us.slice(1).map((u) => u - len / 14), len - 0.3]) pilaster(g, f, u, 0.95, V1, 0.34, 0.12); dentils(g, f, 0, len, 23.28, 0.2, 0.3, 0.42); }
  if (!yonge) { // Davenport Road: the bronze door up five steps in the middle, a plain one with a ramp near the corner
    const u = us[3]!, q = us[6]!; if (!hi) { g.use(T.frame); plain(g, f, 0, 3.8, u - 1.15, u + 1.15, 0.03); plain(g, f, 0, 3.1, q - 0.95, q + 0.95, 0.03); return; }
    g.use(T.stone); reveal(g, f, rect(u - 1.15, 0, u + 1.15, 3.8), 0, -0.7); reveal(g, f, rect(q - 0.95, 0, q + 0.95, 3.1), 0, -0.9); const d = f.sub(u - 1.15, u + 1.15, 0.75); steps(g, f, u - 1.15, u + 1.15, 0, 5, 0.15, 0.17, -0.7, false); g.use(L.bronze); plain(g, d, 2.45, 3.05, 0, 2.3, -0.7); doors(g, d, 0.05, 2.25, 2.45, 2, { frame: L.bronze, glass: L.bronze, pull: L.brass, d: -0.7, rail: 0.2, panel: 0.8 }); const s = f.sub(q - 0.95, q + 0.95, 0.15); doors(g, s, 0, 1.9, 2.95, 2, { frame: T.frame, glass: GL.lobby, pull: L.alu, d: -0.9, transom: 0.6 });
    g.use(T.worn); slab(g, f, u - 1.7, 3.95, u + 1.7, 4.25, 0, 0.45); for (const k of [-1.45, 1.45]) slab(g, f, u + k - 0.16, 3.2, u + k + 0.16, 3.95, 0, 0.34); g.use(M.concrete); slab(g, f, q - 0.95, 0, q + 0.95, 0.15, -0.9, 0.16, 'b'); slab(g, f, q - 0.95, 0, q + 1.2, 0.15, 0.16, 1.2, 'b'); g.quad(f.p(q - 4.6, 0, 1.2), f.p(q - 0.95, 0.15, 1.2), f.p(q - 0.95, 0.15, 0.14), f.p(q - 4.6, 0, 0.14)); g.face3(f.p(q - 4.6, 0, 1.2), f.p(q - 0.95, 0, 1.2), f.p(q - 0.95, 0.15, 1.2)); rail(g, [f.p(q - 4.5, 0, 1.12), f.p(q - 1.1, 0.15, 1.12)], 1, { metal: M.paintBlack, bars: 2 });
    return;
  }
  // Yonge Street: three round arches on pairs of columns with the doors behind them, and the loggia above
  const D = -1.9; g.use(T.stone); for (const a of arches) reveal(g, f, a, 0, D, true); g.use(T.soot); plain(g, f, 2.6, 4.4, uc - 3.9, uc + 3.9, D); for (const d of [-2.75, 0, 2.75]) { const s = f.sub(uc + d - 1, uc + d + 1); if (hi) doors(g, s, 0, 2, 2.6, 2, { frame: T.frame, glass: GL.lobby, pull: L.brass, d: D + 0.02, rail: 0.13 }); else { g.use(GL.lobby); plain(g, s, 0, 2.6, 0, 2, D + 0.02); } g.use(GL.warm); const fan = arch(uc + d - 0.92, 2.7, uc + d + 0.92, 2.95, 0.92, hi ? 10 : 4); sheet(g, f, fan, [], D + 0.04); if (hi) { g.use(T.frame); for (const t of [0.25, 0.5, 0.75]) { const an = t * Math.PI; beam(g, f.p(uc + d, 2.8, D + 0.06), f.p(uc + d + Math.cos(an) * 0.9, 2.9 + Math.sin(an) * 0.9, D + 0.06), 0.03, 0.04, f.n, false); } g.use(T.worn); archivolt(g, f, uc + d, 2.95, 1, 0.24, 0.1, 10, 2.95, true); } }
  if (hi) { for (const d of [-4.12, -1.375, 1.375, 4.12]) { for (const k of d < -2 ? [0.12] : d > 2 ? [-0.12] : [-0.17, 0.17]) { const p = f.p(uc + d + k, 0, 0.2); column(g.use(T.stone), p[0], p[2], 0, 2.95, 0.13, { segs: 10, capital: 'corinthian', lo: true }); } g.use(T.stone); slab(g, f, uc + d - 0.4, 2.9, uc + d + 0.4, 3.05, 0, 0.4); } for (const u of [low[0]!, low[1]!, uc - 1.375, uc + 1.375]) { const v = Math.abs(u - uc) < 2 ? 3.75 : 4.38, r = 0.22; if (v > 4) continue; g.use(T.soot); sheet(g, f, circle(u, v, r, 14), [], 0.05); g.use(T.worn); sheet(g, f, circle(u, v, r + 0.08, 14), [circle(u, v, r, 14)], 0.06); } }
  g.use(T.stone); for (const [i, h] of ven.entries()) window(g, f, h, { glass: litGlass(0.3 + i * 0.3), frame: T.frame, depth: 1, mullions: i === 1 ? 2 : 1, transoms: [0.72] }, T.stone, !hi);
  if (hi) { for (const d of [-3.45, -1.55, 1.55, 3.45]) { const p = f.p(uc + d, 0, 0.12); column(g.use(T.stone), p[0], p[2], 10.4, 14.2, 0.17, { segs: 12, capital: 'corinthian', lo: true }); } g.use(T.stone); for (const [a, b] of [[uc - 3.75, uc - 1.25], [uc + 1.25, uc + 3.75]] as const) slab(g, f, a, 14.2, b, 14.6, 0, 0.36); archivolt(g, f, uc, 14.5, 1.25, 0.4, 0.2, 12, 14.5, true); g.use(T.worn); slab(g, f, uc - 3.9, 10.05, uc + 3.9, 10.4, 0, 0.45); slab(g, f, uc - 0.2, 15.65, uc + 0.2, 16.4, 0, 0.34);
    letters(g, f, 'sans', 'INFO', uc - 4.05, 25.2, 1.15, { depth: 0.12, d: 0.03, face: T.white, side: L.panelGrey, tol: 0.02 }); letters(g, f, 'sans', 'TECH', uc + 0.75, 25.2, 1.15, { depth: 0.12, d: 0.03, face: T.white, side: L.panelGrey, tol: 0.02 }); g.use(T.white); g.tube(Array.from({ length: 13 }, (_, i): V3 => f.p(uc - 0.33 + i * 0.065, 25.78 + Math.sin((i / 12) * Math.PI * 2) * 0.17, 0.12)), 0.075, 5); }
}
/** The round corner, all of stone: the name in an arch over a plaque, carving above it. */
function corner(g: Geo, hi: boolean): void {
  const n = hi ? 14 : 5, r = round(n), F = Array.from({ length: n }, (_, i) => Face.from(r[i * 2]!, r[i * 2 + 1]!, r[i * 2 + 2]!, r[i * 2 + 3]!)), D = new Drum(CX, CZ, 0, R, TM), curved = (u0: number, u1: number, v0: number, v1: number, d: number, mat: number, m = 8): void => { g.use(mat); for (let i = 0; i < m; i++) { const a = lerp(u0, u1, i / m), b = lerp(u0, u1, (i + 1) / m); g.quad(D.p(a, v0, d), D.p(b, v0, d), D.p(b, v1, d), D.p(a, v1, d)); g.quad(D.p(a, v1, d), D.p(b, v1, d), D.p(b, v1, 0), D.p(a, v1, 0)); g.quad(D.p(a, v0, 0), D.p(b, v0, 0), D.p(b, v0, d), D.p(a, v0, d)); } for (const [u, s] of [[u0, 1], [u1, -1]] as const) { const q: V3[] = [D.p(u, v0, 0), D.p(u, v0, d), D.p(u, v1, d), D.p(u, v1, 0)]; if (s > 0) g.quad(q[0]!, q[1]!, q[2]!, q[3]!); else g.quad(q[1]!, q[0]!, q[3]!, q[2]!); } };
  g.use(T.stone); g.loft([0, E1].map((y) => Array.from({ length: n + 1 }, (_, i): V3 => [r[i * 2]!, y, r[i * 2 + 1]!])), {}); g.use(T.brick); for (const f of F) plain(g, f, E1, ROOF); if (!hi) { curved(-1.1, 1.1, 11, 20, 0.08, T.soot, 2); return; }
  g.use(T.worn); for (let v = 0.95; v < E0; v += 0.62) { if (v > 4.4 && v < V4) continue; for (const f of F) slab(g, f, 0, v - 0.012, f.len, v + 0.012, 0, 0.006, 'lrtb'); }
  const bent: Sheet = { p: (u, v, d = 0) => D.p(u, v - u * u * 0.055, d) }; letters(g, bent, 'sans', 'MASONIC TEMPLE', 0, 6.75, 0.52, { center: true, depth: 0.06, d: 0.01, face: T.soot, side: T.soot, tol: 0.02, track: 0.04 }); curved(-0.9, 0.9, 1.9, 3.3, 0.06, T.worn); curved(-0.78, 0.78, 2, 3.2, 0.08, T.frame);
  curved(-1.35, 1.35, 10.6, 20.6, 0.1, T.worn); curved(-1.1, 1.1, 10.9, 20.3, 0.13, T.stone); const t = Face.from(...([D.p(-1, 0, 0.13), D.p(1, 0, 0.13)].flatMap((p) => [p[0], p[2]]) as [number, number, number, number])); for (let k = 0; k < 6; k++) K.scrolls(g, t, 0.35, 1.65, 11.8 + k * 1.5, 1.1, 0.16, T.worn); K.anthemion(g, t, 1, 20.8, 1, 0.3, T.stone); K.scrolls(g, t, -0.2, 2.2, 5.6, 0.5, 0.05, T.worn);
}
function make(hi: boolean): Geo {
  const g = new Geo(), dav = Array.from({ length: 7 }, (_, i) => ((i + 0.5) * DAV.len) / 7), yon = [0.17, 0.5, 0.83].map((t) => t * YON.len), n = hi ? 14 : 5, path = front(n), all = whole(n); side(g, hi, DAV, dav, false); side(g, hi, YON, yon, true); corner(g, hi);
  { const on = (f: Face, u: number): number[] => { const p = f.p(u, 0); return [p[0], p[2]]; }; g.use(T.worn); for (const q of [[...on(DAV, 0), ...on(DAV, dav[3]! - 1.15)], [...on(DAV, dav[3]! + 1.15), ...on(DAV, dav[6]! - 0.95)], [...on(DAV, dav[6]! + 0.95), ...round(n), ...on(YON, yon[1]! - 4.25)], [...on(YON, yon[1]! + 4.25), ...on(YON, YON.len)]]) sweep(g, q, false, PROFILE.plinth(0.14, 0.95)); } // the foot, broken off at the doors
  g.use(T.stone); if (hi) { sweep(g, path, false, PROFILE.string(0.2, V2_ - V1), V1); sweep(g, path, false, PROFILE.cornice(0.5, V4 - V3_), V3_); sweep(g, path, false, PROFILE.architrave(0.14, 0.5), E0); sweep(g, path, false, PROFILE.cornice(1, 1.05), E1 - 1.05); modillions(g, path, false, E1 - 0.62, 0.42, 0.82, 0.16, 0.22, 0.72); } else { for (const [p, v, h] of [[0.2, V1, 0.45], [0.5, V3_, 0.8], [1, E1 - 0.85, 0.85]] as const) sweep(g, path, false, PROFILE.course(p, h), v); }
  g.use(T.back); const rest = [...N, ...REST, ...W]; for (let i = 0; i + 3 < rest.length; i += 2) { const f = Face.from(rest[i]!, rest[i + 1]!, rest[i + 2]!, rest[i + 3]!); g.use(T.back); plain(g, f, 0, ROOF); if (f.len < 9 || !hi) continue; const m = Math.floor(f.len / 4.2); for (const v of [10.4, 14.6, 18.6]) for (let k = 0; k < m; k++) { const u = ((k + 0.5) * f.len) / m; g.use(litGlass(hash(u, v))); slab(g, f, u - 0.6, v, u + 0.6, v + 2, 0, 0.02, 'lrtb'); g.use(T.frame); slab(g, f, u - 0.6, v + 0.97, u + 0.6, v + 1.03, 0.02, 0.05, 'lr'); g.use(T.worn); slab(g, f, u - 0.75, v - 0.18, u + 0.75, v, 0, 0.12); } }
  roof(g, all, ROOF, 1.1, T.brick, M.concreteDark, 0.4); g.use(T.stone); sweep(g, path, false, [[0, TOP - 0.25], [0.12, TOP - 0.25], [0.12, TOP], [-0.45, TOP], [-0.45, TOP - 0.3]], 0);
  { const b = loc([260.6, -3003.66, 231.46, -3002.81, 232.03, -2983.17, 243.92, -2983.23, 244.04, -2978.14, 252.12, -2978.47, 252.03, -2980.67, 260.32, -2981.01]); g.use(T.back); for (const f of Face.ring(b)) plain(g, f, 0, 6.2); roof(g, b, 6.2, 0.6, T.back, M.concreteDark, 0.35); }
  if (hi) { for (const [x, z] of [[14.5, 10.5], [16, 6], [8, 9]] as const) { g.use(L.panelGrey); g.box(x, ROOF + 1.4, z, 0.35, 1.9, 0.2); g.use(L.alu).cylinder([x, ROOF, z], [x, ROOF + 3, z], 0.04, 0.04, 6); } g.use(M.concreteDark).extrude([-8, -10, -8, -2, 2, -2, 2, -10], ROOF, ROOF + 2.6, { bottom: false }); for (const [f, us] of [[DAV, [dav[0]! + 2.6, dav[2]! + 2.6, dav[4]! + 2.4]], [YON, [yon[1]! - 4.6, yon[1]! + 4.6]]] as const) for (const u of us) { g.use(T.frame); slab(g, f, u - 0.09, 2.6, u + 0.09, 3.3, 0.12, 0.3); g.use(L.letterWhite); slab(g, f, u - 0.07, 2.7, u + 0.07, 3.2, 0.3, 0.34); } }
  return clean(g);
}
/** Middle of the door with the ramp, along Davenport Road. */ const RAMP = (6.5 * DAV.len) / 7;
const at = (f: Face, u: number, v: number, d: number): V3 => f.p(u, v, d);
export const MASONIC_TEMPLE: LandmarkDef = {
  id: 'masonic-temple', name: 'Masonic Temple', blurb: 'Palace of the lodges, 1917, in limestone and dark brick with a rounded corner. As the Concert Hall it heard Led Zeppelin; today a research company works in it.', x: X, z: Z, yaw: 0,
  clear: [[246.2, -2936.5, 287.6, -2925.8, 287.8, -2952.5, 282.6, -2953.6, 282.5, -2958.4, 268, -2961.2, 260.5, -2963.5, 253, -2961.4], [231, -3004, 260.7, -3004, 260.7, -2978, 231, -2978]], view: lookFrom(311, -2903, 281, -2934),
  build: (): LandmarkBuild => ({
    geo: make(true), far: make(false), solid: [whole(6).map((v, i) => v + (i % 2 ? Z : X)), [260.6, -3003.66, 231.46, -3002.81, 232.03, -2983.17, 243.92, -2983.23, 244.04, -2978.14, 252.12, -2978.47, 252.03, -2980.67, 260.32, -2981.01], [-1, 1].flatMap((k) => (k < 0 ? [0.05, 1.25] : [1.25, 0.05]).flatMap((d) => { const p = DAV.p(k < 0 ? RAMP - 4.6 : RAMP + 1.2, 0, d); return [p[0] + X, p[2] + Z]; }))],
    lights: [{ pos: at(YON, YON.len / 2, 2.6, 1.6), color: [1, 0.82, 0.56], intensity: 14, range: 9 }, { pos: at(DAV, DAV.len / 2, 3.2, 1.4), color: [1, 0.82, 0.56], intensity: 8, range: 7 }, ...([[DAV, 0.25], [DAV, 0.8], [YON, 0.5]] as const).map(([f, t]) => ({ pos: at(f, f.len * t, 9.4, 1.6), color: [0.35, 0.5, 1] as [number, number, number], intensity: 26, range: 18, dir: [0, 1, 0] as V3, cone: 0.9 }))],
  }),
};
