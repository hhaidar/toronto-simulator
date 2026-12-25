/**
 * Oakham House at Gould and Church Street: the yellow brick house the architect William Thomas built for himself in 1848, two pointed gables with tracery to Church Street, and the
 * red brick wing of about 1900 along Gould Street, with stepped gables, slate roofs and a dark oriel over a pointed door. Beside it the glass front of the Student Campus Centre under its wide
 * brown roof (2005). Plans and heights after the City's 3D massing model, fronts after photographs (docs/credits/landmarks.md).
 */
import { Geo, type V2 } from '../../core/geo.ts';
import { defineMaterial, M } from '../../core/materials.ts';
import { arch, beam, clean, Face, gableSlopes, lookFrom, rect, reveal, sheet, slab, sweep, text, window } from './kit.ts';
import { hall } from './halls.ts';
import { GL, L, litGlass } from './mats.ts';
import { leaves, site } from './tmu-kit.ts';
import type { LandmarkDef } from './types.ts';

const RED = defineMaterial('lm.oakham.red', { color: [0.42, 0.235, 0.175], rough: 0.92, tex: 'brick_red' }), YELLOW = defineMaterial('lm.oakham.yellow', { color: [0.6, 0.5, 0.33], rough: 0.93, tex: 'brick_buff' }), SAND = defineMaterial('lm.oakham.sand', { color: [0.62, 0.555, 0.43], rough: 0.9, tex: 'limestone' }), RUST = defineMaterial('lm.oakham.rust', { color: [0.4, 0.26, 0.205], rough: 0.9, tex: 'limestone' });
const COPE = defineMaterial('lm.oakham.cope', { color: [0.2, 0.17, 0.16], rough: 0.85 }), SASH = defineMaterial('lm.oakham.sash', { color: [0.045, 0.045, 0.045], rough: 0.55 }), GREEN = defineMaterial('lm.oakham.green', { color: [0.035, 0.085, 0.065], rough: 0.5 }), OAK = defineMaterial('lm.oakham.door', { color: [0.42, 0.25, 0.11], rough: 0.6, tex: 'wood_planks' }), LANTERN = defineMaterial('lm.oakham.lantern', { color: [0.9, 0.8, 0.6], rough: 0.4, emissive: [1, 0.78, 0.46], emit: 5, noSnow: true });
const EAVE = 10.8, FLAT = 14.3, S = site(572, -1094), { F, R } = S;

/** Sash window with its stone sill and head; its place in the wall is left open by the caller. */
function sash(g: Geo, hi: boolean, f: Face, q: V2[], wall: number, trim: number, pick: number, bars = 0): void {
  const u0 = q[0]![0], u1 = q[1]![0], v0 = q[0]![1], v1 = Math.max(...q.map((p) => p[1])); if (!hi) { g.use(litGlass(pick)); sheet(g, f, q, [], 0.03); return; }
  window(g, f, q, { glass: litGlass(pick), frame: SASH, depth: 0.2, t: 0.07, transoms: [0.5], mullions: bars, bar: 0.045 }, wall); g.use(trim); slab(g, f, u0 - 0.12, v0 - 0.16, u1 + 0.12, v0 - 0.006, -0.02, 0.1); if (q.length === 4) slab(g, f, u0 - 0.18, v1, u1 + 0.18, v1 + 0.24, 0, 0.035);
}
const block = (g: Geo, f: Face, u0: number, v0: number, u1: number, v1: number, d0: number, d1: number): void => { slab(g, f, u0, v0, u1, v1, d0, d1); g.quad(f.p(u1, v0, d0), f.p(u0, v0, d0), f.p(u0, v1, d0), f.p(u1, v1, d0)); };
/** Wall with a pointed gable, stone coping with shoulders, a finial. `rise` above `ve`; back side of the coping stands on the roof. */
function gable(g: Geo, hi: boolean, f: Face, u0: number, u1: number, v0: number, ve: number, vp: number, holes: V2[][], wall: number, cope: number, top = true): void {
  const um = (u0 + u1) / 2, lo = [[u0, v0], [u1, v0], [u1, ve], [um, vp], [u0, ve]] as V2[]; g.use(wall); sheet(g, f, lo, holes); if (!hi) return; const w = (u1 - u0) / 2, k = (vp - ve) / w;
  g.use(cope); for (const s of [-1, 1]) { const e = s < 0 ? u0 : u1, a = um + s * w * 0.52, va = ve + k * w * 0.48; beam(g, f.p(e - s * 0.02, ve + 0.12, -0.12), f.p(um, vp + 0.12, -0.12), 0.42, 0.2); block(g, f, e - 0.24, ve - 0.3, e + 0.24, ve + 0.32, -0.3, 0.13); block(g, f, a - 0.2, va - 0.1, a + 0.2, va + 0.42, -0.3, 0.11); }
  if (top) { const p = f.p(um, vp, -0.12); block(g, f, um - 0.17, vp - 0.12, um + 0.17, vp + 0.42, -0.29, 0.06); g.lathe(p[0], p[2], [[0.1, vp + 0.42], [0.07, vp + 0.6], [0.2, vp + 0.78], [0.2, vp + 0.92], [0.05, vp + 1.05], [0.12, vp + 1.2], [0.01, vp + 1.5]], 8); }
}
function chimney(g: Geo, hi: boolean, x0: number, z0: number, x1: number, z1: number, y0: number, y1: number, m: number): void {
  const r = R(x0, z0, x0, z1, x1, z1, x1, z0); g.use(m); g.extrude(r, y0, y1, { top: true, bottom: false }); if (hi) { for (const v of [y1 - 0.5, y1 - 0.2]) sweep(g, r, true, [[0, v], [0.1, v + 0.03], [0.1, v + 0.16], [0, v + 0.19]]); g.use(SASH); for (const t of [0.3, 0.7]) g.lathe((x0 + (x1 - x0) * t) - 572, (z0 + z1) / 2 + 1094, [[0.13, y1], [0.11, y1 + 0.45], [0.001, y1 + 0.451]], 6); }
}

function house(hi: boolean): Geo {
  const g = new Geo(), pick = (i: number): number => Math.abs(Math.sin(i * 12.9898 + 4.1) * 43.7) % 1;
  // ---- red wing: the wide gable, then the range with a narrow gable, a dormer and the bay of the door
  const W = F(562.6, -1105.5, 556.7, -1105.5), N = F(574.5, -1103.5, 562.6, -1103.5), side = F(556.7, -1105.5, 556.7, -1086.5);
  const wq = [rect(0.75, 2.3, 1.75, 4.7), rect(2.45, 2.3, 3.45, 4.7), rect(4.15, 2.3, 5.15, 4.7), rect(0.95, 6.6, 1.95, 9), rect(3.95, 6.6, 4.95, 9), rect(1.8, 9.9, 2.85, 12.1), rect(3.05, 9.9, 4.1, 12.1)]; gable(g, hi, W, 0, 5.9, 0.9, EAVE, 15.2, hi ? wq : [], RED, COPE); for (const [i, q] of wq.entries()) sash(g, hi, W, q, RED, RUST, pick(i));
  const nq = [rect(5.95, 2.3, 6.85, 4.7), rect(7.2, 2.3, 8.1, 4.7), rect(5.95, 6.5, 6.85, 8.8), rect(7.2, 6.5, 8.1, 8.8), rect(10.5, 2.3, 11.3, 4.7), rect(10.5, 6.5, 11.3, 8.8)], door = arch(1.95, 0.6, 3.85, 2.5, 1.25, 8), up = rect(2.4, 10.2, 3.4, 12.6), or = rect(1.75, 5.9, 4.05, 9.3), dm = rect(6.4, 10.2, 7.7, 12.6), nar = rect(10.55, 10.3, 11.2, 12.7);
  g.use(RED); sheet(g, N, rect(0, 0.9, 11.9, EAVE), hi ? [...nq, door, or, ...[up, dm, nar].map((q) => rect(q[0]![0], q[0]![1], q[1]![0], EAVE))] : []); for (const [i, q] of nq.entries()) sash(g, hi, N, q, RED, RUST, pick(i + 9));
  // gables rising out of the range: the bay of the door, the dormer, the narrow one
  for (const [u0, u1, ve, vp, q, back] of [[0, 5.8, 11.4, 15.8, up, 5], [5.95, 8.15, 12.5, 14.4, dm, 3.4], [10.15, 11.6, 13.1, 14.9, nar, 3.6]] as const) {
    gable(g, hi, N, u0, u1, EAVE, ve, vp, hi ? [rect(q[0]![0], EAVE, q[1]![0], q[2]![1])] : [], RED, COPE); sash(g, hi, N, q as V2[], RED, RUST, pick(u0 * 3)); g.use(L.slateRoof); gableSlopes(g, N, u0, u1, ve, vp - ve, -0.05, -back); { const um = (u0 + u1) / 2; g.quad(N.p(u1, ve, -back), N.p(u0, ve, -back), N.p(um - 0.01, vp, -back), N.p(um + 0.01, vp, -back)); g.quad(N.p(u1, EAVE, -back), N.p(u0, EAVE, -back), N.p(u0, ve, -back), N.p(u1, ve, -back)); } g.use(hi ? L.slateRoof : RED); for (const u of [u0 + 0.012, u1]) { const a = N.p(u, EAVE, 0), b = N.p(u, EAVE, -back), c = N.p(u, ve, -back), d = N.p(u, ve, 0); if (u < u1) g.quad(b, a, d, c); else g.quad(a, b, c, d); }
  }
  if (hi) {
    g.use(OAK); sheet(g, N, door, [], -0.42); g.use(RUST); reveal(g, N, door, 0, -0.42, true); slab(g, N, 1.95, 0.45, 3.85, 0.6, -0.42, 0.02); g.use(GL.warm); sheet(g, N, arch(2.4, 2.62, 3.4, 2.75, 0.62, 6), [], -0.39); g.use(COPE); slab(g, N, 2.88, 0.62, 2.92, 2.6, -0.42, -0.39, 'tb'); slab(g, N, 1.95, 2.52, 3.85, 2.62, -0.42, -0.36, 'lr');
    // hood over the door and lanterns beside it
    g.use(RUST); const outer = arch(1.6, 2.4, 4.2, 2.5, 1.65, 8).slice(2), inner = arch(1.95, 2.4, 3.85, 2.5, 1.25, 8).slice(2); for (let i = 0; i + 1 < outer.length; i++) { const a = outer[i]!, b = outer[i + 1]!, c = inner[i + 1]!, d = inner[i]!; g.quad(N.p(a[0], a[1], 0.1), N.p(b[0], b[1], 0.1), N.p(c[0], c[1], 0.1), N.p(d[0], d[1], 0.1)); g.quad(N.p(a[0], a[1], 0.1), N.p(a[0], a[1], 0), N.p(b[0], b[1], 0), N.p(b[0], b[1], 0.1)); }
    for (const u of [1.2, 4.6]) { g.use(SASH); slab(g, N, u - 0.05, 2.4, u + 0.05, 2.75, 0, 0.18); g.use(LANTERN); slab(g, N, u - 0.1, 2.05, u + 0.1, 2.4, 0.06, 0.28); }
    // oriel: three sides on a tapering foot, battlements on top
    const O = (d: number, t: number): number[] => { const a = N.p(1.75 - t, 0, 0), b = N.p(2.25 - t * 0.5, 0, d), c = N.p(3.55 + t * 0.5, 0, d), e = N.p(4.05 + t, 0, 0); return [e[0], e[2], c[0], c[2], b[0], b[2], a[0], a[2]]; };
    const tier = (a: number, ya: number, b: number, yb: number, m: number): void => { g.use(m); const p = O(0.85 * a, a > 1 ? 0.1 : (a - 1) * 0.5), q = O(0.85 * b, b > 1 ? 0.1 : (b - 1) * 0.5); for (let i = 0; i < 3; i++) g.quad([p[i * 2 + 2]!, ya, p[i * 2 + 3]!], [p[i * 2]!, ya, p[i * 2 + 1]!], [q[i * 2]!, yb, q[i * 2 + 1]!], [q[i * 2 + 2]!, yb, q[i * 2 + 3]!]); };
    tier(0.12, 4.95, 0.7, 5.5, COPE); tier(0.7, 5.5, 1.12, 5.9, COPE); tier(1.12, 5.9, 1.12, 6.1, COPE); tier(1, 6.1, 1, 6.9, COPE); tier(1, 6.9, 1, 8.7, GL.dim); tier(1, 8.7, 1, 9, COPE); tier(1.12, 9, 1.12, 9.35, COPE); { const p = O(0.85 * 1.12, 0.1); g.use(COPE); g.cap(p, 6.1); g.cap(p, 9.35); g.cap(p, 9, false); for (let i = 0; i < 3; i++) { const q = Face.from(p[i * 2 + 2]!, p[i * 2 + 3]!, p[i * 2]!, p[i * 2 + 1]!), w = Face.from(O(0.85, 0)[i * 2 + 2]!, O(0.85, 0)[i * 2 + 3]!, O(0.85, 0)[i * 2]!, O(0.85, 0)[i * 2 + 1]!), n = i === 1 ? 3 : 2; for (let k = 0; k < n + 1; k++) { const u = (q.len * k) / n; slab(g, q, Math.max(0, u - 0.12), 9.35, Math.min(q.len, u + 0.12), 9.65, -0.12, 0, 'b'); } for (let k = 0; k <= n; k++) { const u = (w.len * k) / n; slab(g, w, Math.max(0, u - 0.05), 6.9, Math.min(w.len, u + 0.05), 8.7, -0.05, 0.03, 'tb'); } slab(g, w, 0, 8.05, w.len, 8.13, 0, 0.03, 'lr'); } }
  }
  g.use(RED); sheet(g, side, rect(0, 0.9, 19, EAVE), hi ? [rect(3, 10, 4, EAVE), ...[13.5, 16.5].map((u) => rect(u, 6.6, u + 1, 9))] : []); const S1 = F(556.7, -1086.5, 562.6, -1086.5), sq = [rect(1.4, 2.4, 2.4, 4.7), rect(3.5, 2.4, 4.5, 4.7), rect(1.4, 6.6, 2.4, 8.9), rect(3.5, 6.6, 4.5, 8.9)]; gable(g, hi, S1, 0, 5.9, 0.9, EAVE, 15.2, hi ? sq : [], RED, COPE, false); for (const [i, q] of sq.entries()) sash(g, hi, S1, q, RED, RUST, pick(i + 20)); if (hi) for (const u of [13.5, 16.5]) sash(g, hi, side, rect(u, 6.6, u + 1, 9), RED, RUST, pick(u));
  g.use(L.slateRoof); gableSlopes(g, W, 0, 5.9, EAVE, 4.4, -0.05, -18.95);
  // dormer above the glass link
  { const f = side, q = rect(3, 10, 4, 12.3); gable(g, hi, f, 2.4, 4.6, EAVE, 12.4, 14, hi ? [rect(3, EAVE, 4, 12.3)] : [], RED, COPE); sash(g, hi, f, q, RED, RUST, 0.8); g.use(L.slateRoof); gableSlopes(g, f, 2.4, 4.6, 12.4, 1.6, -0.05, -2.6); g.use(RED); g.quad(f.p(2.4, EAVE, -2.6), f.p(2.4, EAVE, 0), f.p(2.4, 12.4, 0), f.p(2.4, 12.4, -2.6)); g.quad(f.p(4.6, EAVE, 0), f.p(4.6, EAVE, -2.6), f.p(4.6, 12.4, -2.6), f.p(4.6, 12.4, 0)); }
  g.use(RED); sheet(g, F(562.6, -1103.5, 562.6, -1105.5), rect(0, 0.05, 2, EAVE)); sheet(g, F(562.6, -1086.5, 562.6, -1090), rect(0, 0.05, 3.5, EAVE));
  // back of the range, its roof, low parts behind
  const B = F(562.6, -1090, 588.1, -1090), bq = [2, 5, 8, 12.4, 14.8, 18, 21, 23.4].map((u) => rect(u, 8.5, u + 1, 10.2)); g.use(RED); sheet(g, B, rect(0, 0.05, 11.9, EAVE), hi ? bq.filter((q) => q[1]![0] < 11.8) : []); g.use(YELLOW); sheet(g, B, rect(11.9, 0.05, 25.5, EAVE), hi ? bq.filter((q) => q[0]![0] > 11.95) : []); for (const [i, q] of bq.entries()) if (q[1]![0] < 11.8 || q[0]![0] > 11.95) sash(g, hi, B, q, q[0]![0] < 11.8 ? RED : YELLOW, q[0]![0] < 11.8 ? RUST : SAND, pick(i + 31));
  const roof = (x0: number, x1: number): void => { g.use(L.slateRoof); const f = F(x1, -1103.5, x0, -1103.5), b = F(x0, -1090, x1, -1090); for (const q of [f, b]) g.quad(q.p(0, EAVE, -0.02), q.p(q.len, EAVE, -0.02), q.p(q.len, FLAT, -3.3), q.p(0, FLAT, -3.3)); g.cap(R(x0, -1100.2, x0, -1093.3, x1, -1093.3, x1, -1100.2), FLAT); }; roof(559.6, 574.5);
  const yard = F(574.5, -1090, 574.5, -1103.5); g.use(RED); sheet(g, yard, [[0, EAVE - 0.02], [13.5, EAVE - 0.02], [10.2, FLAT], [3.3, FLAT]]); g.use(YELLOW); for (const u of [0, 8.3]) sheet(g, F(574.5, -1103.5, 574.5, -1090), [[u, EAVE - 0.02], [u + 5.2, EAVE - 0.02], [u + 2.6, 15]]);
  g.use(YELLOW); for (const [x0, z0, x1, z1, y] of [[563.5, -1090, 577.8, -1083.5, 8.1], [577.8, -1090, 585, -1083.6, 6.2]] as const) { for (const [ax, az, bx, bz] of [[x0, z1, x1, z1], [x1, z1, x1, z0], [x0, z0, x0, z1]] as const) sheet(g, F(ax, az, bx, bz), rect(0, 0.05, Math.hypot(bx - ax, bz - az), y), []); g.use(M.concrete); g.cap(R(x0, z0, x0, z1, x1, z1, x1, z0), y - 0.004); g.use(YELLOW); }
  if (hi) { for (const [f, u0, n] of [[F(563.5, -1083.5, 577.8, -1083.5), 1.6, 4], [F(577.8, -1083.6, 585, -1083.6), 1.4, 2]] as const) for (let i = 0; i < n; i++) for (const v of f.len > 10 ? [1.6, 5] : [2]) { g.use(litGlass(pick(i + v))); sheet(g, f, rect(u0 + i * 3.4, v, u0 + 1.3 + i * 3.4, v + 2.1), [], 0.012); g.use(SAND); slab(g, f, u0 - 0.1 + i * 3.4, v - 0.15, u0 + 1.4 + i * 3.4, v, 0, 0.08); } }

  // ---- yellow house: long side to Gould Street, two gables to Church Street
  const G = F(588.1, -1103.5, 574.5, -1103.5), E = F(588.1, -1090, 588.1, -1103.5), gq = [rect(6.5, 7.3, 7.3, 9.6), rect(7.9, 7.3, 8.7, 9.6), rect(2.6, 7.3, 3.5, 9.6), rect(2.6, 2.4, 3.5, 5), rect(11.4, 7.3, 12.2, 9.6), rect(11.4, 2.4, 12.2, 5)];
  g.use(YELLOW); sheet(g, G, rect(0, 0.9, 13.6, EAVE), hi ? gq : []); for (const [i, q] of gq.entries()) sash(g, hi, G, q, YELLOW, SAND, pick(i + 41));
  // window bay in dark green
  { const u0 = 5.6, u1 = 9.6, d = 1.1, y0 = 1.7, y1 = 5.4; g.use(GREEN); const p = (u: number, v: number, q: number) => G.p(u, v, q), pts: [number, number][] = [[u0, 0], [u0 + 0.7, d], [u1 - 0.7, d], [u1, 0]]; for (let i = 0; i < 3; i++) { const [a, da] = pts[i]!, [b, db] = pts[i + 1]!, w = Face.from(p(a, 0, da)[0], p(a, 0, da)[2], p(b, 0, db)[0], p(b, 0, db)[2]); g.use(SAND); sheet(g, w, rect(0, 0.05, w.len, y0)); g.use(GREEN); if (hi) { const n = i === 1 ? 3 : 1, holes = Array.from({ length: n }, (_, k) => rect(0.12 + (w.len * k) / n, y0 + 0.35, (w.len * (k + 1)) / n - 0.12, y1 - 0.5)); sheet(g, w, rect(0, y0, w.len, y1), holes); for (const q of holes) { g.use(GREEN); reveal(g, w, q, 0, -0.1); g.use(GL.warm); sheet(g, w, q, [], -0.1); g.use(GREEN); slab(g, w, q[0]![0], y0 + 2.2, q[1]![0], y0 + 2.28, -0.1, -0.02, 'lr'); } slab(g, w, -0.05, y1 - 0.12, w.len + 0.05, y1 + 0.1, -0.05, 0.12); } else sheet(g, w, rect(0, y0, w.len, y1)); } g.use(GREEN); g.quad(p(u0, y1 + 0.1, 0), p(u0 + 0.7, y1 + 0.1, d), p(u1 - 0.7, y1 + 0.1, d), p(u1, y1 + 0.1, 0)); }
  // tracery: a tall pointed window with two lights, square ones above
  for (const [a, b] of [[0, 5.2], [8.3, 13.5]] as const) {
    const um = (a + b) / 2, big = arch(um - 1.15, 1.9, um + 1.15, 4.2, 1.35, 8), pair = [rect(um - 1.1, 6.9, um - 0.15, 9.3), rect(um + 0.15, 6.9, um + 1.1, 9.3)], eye = arch(um - 0.4, 11, um + 0.4, 12, 0.6, 6); gable(g, hi, E, a, b, 0.9, EAVE, 15, hi ? [big, ...pair, eye] : [], YELLOW, SAND);
    g.use(L.slateRoof); gableSlopes(g, E, a, b, EAVE, 4.2, -0.05, -13.6); for (const [i, q] of pair.entries()) sash(g, hi, E, q, YELLOW, SAND, pick(a + i + 50));
    if (hi) { g.use(SAND); reveal(g, E, big, 0, -0.3); reveal(g, E, eye, 0, -0.25); g.use(GL.warm); sheet(g, E, big, [], -0.3); g.use(GL.dark); sheet(g, E, eye, [], -0.25); g.use(SAND); slab(g, E, um - 0.07, 1.9, um + 0.07, 4.5, -0.3, -0.1, 'tb'); slab(g, E, um - 1.15, 3.1, um + 1.15, 3.2, -0.3, -0.14, 'lr'); for (const s of [-1, 1]) { const l = arch(um + s * 0.6 - 0.5, 4, um + s * 0.6 + 0.5, 4.1, 0.75, 6).slice(2); for (let i = 0; i + 1 < l.length; i++) { const [p, q] = [l[i]!, l[i + 1]!]; beam(g, E.p(p[0], p[1], -0.2), E.p(q[0], q[1], -0.2), 0.1, 0.1); } } slab(g, E, um - 1.4, 1.7, um + 1.4, 1.9, -0.02, 0.14); const h = arch(um - 1.35, 4, um + 1.35, 4.2, 1.6, 10).slice(2); for (let i = 0; i + 1 < h.length; i++) beam(g, E.p(h[i]![0], h[i]![1], 0.03), E.p(h[i + 1]![0], h[i + 1]![1], 0.03), 0.18, 0.16); } else { g.use(GL.dim); sheet(g, E, rect(um - 1.1, 1.9, um + 1.1, 5), [], 0.03); }
  }
  { const d = arch(5.95, 0.6, 7.55, 2.6, 1.15, 8), w = rect(6.2, 6.9, 7.3, 9.3); g.use(YELLOW); sheet(g, E, rect(5.2, 0.9, 8.3, EAVE), hi ? [d, w] : []); if (hi) { g.use(SAND); reveal(g, E, d, 0, -0.5, true); g.use(OAK); sheet(g, E, d, [], -0.5); const h = arch(5.75, 2.4, 7.75, 2.6, 1.35, 8).slice(2); g.use(SAND); for (let i = 0; i + 1 < h.length; i++) beam(g, E.p(h[i]![0], h[i]![1], 0.05), E.p(h[i + 1]![0], h[i + 1]![1], 0.05), 0.24, 0.2); slab(g, E, 5.55, 5.3, 7.95, 5.55, 0, 0.12); g.use(SASH); slab(g, E, 6.73, 0.62, 6.77, 3.4, -0.5, -0.46, 'tb'); } sash(g, hi, E, w, YELLOW, SAND, 0.75);
    g.use(L.slateRoof); g.quad(E.p(5, EAVE - 0.05, 0.1), E.p(8.5, EAVE - 0.05, 0.1), E.p(10.3, FLAT - 0.6, -3), E.p(3.2, FLAT - 0.6, -3)); g.cap(R(574.5, -1100.3, 574.5, -1093.2, 585.1, -1093.2, 585.1, -1100.3), FLAT - 0.6); if (hi) { g.use(SAND); for (const [i, v] of [0.05, 0.23, 0.42].entries()) slab(g, E, 5.7 - 0.3 * (2 - i), v, 7.8 + 0.3 * (2 - i), v + 0.183, -0.5, 1.2 - i * 0.35, 'b'); } }
  // eaves with their gutters, where no gable stands in the way
  for (const [f, a, b] of [[N, 8.17, 10.13], [F(588.1, -1103.5, 574.5, -1103.5), 0.26, 13.6], [B, 0, 25.2]] as const) { g.use(L.slateRoof); g.quad(f.p(a, EAVE - 0.17, 0.18), f.p(b, EAVE - 0.17, 0.18), f.p(b, EAVE + 0.012, -0.02), f.p(a, EAVE + 0.012, -0.02)); if (hi) { g.use(COPE); slab(g, f, a, EAVE - 0.31, b, EAVE - 0.166, 0, 0.192); } }
  // foot of rough stone, bands
  for (const [f, m, gaps] of [[W, RUST, []], [N, RUST, [[1.95, 3.85]]], [side, RUST, []], [S1, RUST, []], [G, SAND, [[5.6, 9.6]]], [E, SAND, [[5.95, 7.55]]]] as [Face, number, [number, number][]][]) {
    let a = 0; g.use(m); for (const [b, c] of [...gaps, [f.len, f.len] as [number, number]]) { if (hi) { slab(g, f, a - (a || f === N ? 0 : 0.1), 0.05, b + (b === f.len && f !== G && f !== N ? 0.1 : 0), 0.9, 0, 0.1, 'b'); if (f === W) { g.use(GL.dark); for (const u of [1.25, 2.95, 4.65]) sheet(g, f, rect(u - 0.45, 0.3, u + 0.45, 0.75), [], 0.106); g.use(m); } } else sheet(g, f, rect(a, 0.05, b, 0.9)); a = c; }
    if (hi) { g.use(m); if (f === W || f === N || f === side || f === S1) { let q = -0.06; for (const [b, c] of f === N ? [[1.6, 4.2], [f.len, f.len]] : [[f.len, f.len]] as [number, number][]) { if (b! - q > 0.05) slab(g, f, q, 6, b === f.len ? b + 0.06 : b!, 6.16, 0, 0.09); q = c!; } } else { slab(g, f, -0.06, 6.3, f.len + 0.06, 6.46, 0, 0.09); } }
  }
  chimney(g, hi, 573.3, -1102.4, 574.7, -1101.4, EAVE + 0.4, 16.6, YELLOW); chimney(g, hi, 584.6, -1102.6, 586, -1101.6, EAVE + 0.4, 16.2, YELLOW); chimney(g, hi, 558.1, -1093.8, 559.1, -1092.4, 12.4, 17, RED); chimney(g, hi, 570.4, -1096.6, 572.2, -1095.4, 13.5, 16.6, RED);
  if (hi) {
    // downpipes; landing and ramp to the door
    g.use(SASH); for (const [f, u] of [[N, 5.87], [N, 9.7], [G, 13.45], [G, 0.5]] as const) slab(g, f, u - 0.05, 0.9, u + 0.05, EAVE - 0.2, 0.01, 0.12, 'tb'); g.use(M.concrete); slab(g, N, 1.4, 0.05, 4.4, 0.45, 0, 1.7, 'b'); { const a = 4.4, b = 11.4, h = 0.45; g.quad(N.p(a, h, 1.7), N.p(b, 0.06, 1.7), N.p(b, 0.06, 0.4), N.p(a, h, 0.4)); g.quad(N.p(a, 0.05, 1.7), N.p(b, 0.05, 1.7), N.p(b, 0.06, 1.7), N.p(a, h, 1.7)); }
    g.use(SASH); const rail = (u0: number, v0: number, u1: number, v1: number, d: number): void => { const n = Math.max(1, Math.round((u1 - u0) / 1.5)); for (let i = 0; i <= n; i++) { const t = i / n, u = u0 + (u1 - u0) * t, v = v0 + (v1 - v0) * t; beam(g, N.p(u, v, d), N.p(u, v + 0.95, d), 0.04, 0.04, [1, 0, 0]); } for (const h of [0.5, 0.95]) beam(g, N.p(u0, v0 + h, d), N.p(u1, v1 + h, d), 0.04, 0.04); }; rail(4.4, 0.45, 11.3, 0.08, 1.66); rail(1.45, 0.45, 4.4, 0.45, 1.66);
    text(g, F(574.5, -1103.5, 562.6, -1103.5), 'OAKHAM HOUSE', 2.9, 4.72 - 0.25, 0.2, { weight: 0.18, depth: 0.02, d: 0.001, center: true, face: SAND, side: SAND });
  }
  return clean(g);
}

// ---------------------------------------------------------------- Student Campus Centre

const C = site(555, -1082), WOOD = defineMaterial('lm.scc.soffit', { color: [0.27, 0.165, 0.12], rough: 0.6, tex: 'wood_planks' }), EDGE = defineMaterial('lm.scc.edge', { color: [0.24, 0.17, 0.145], rough: 0.5, metal: 0.4 }), PANEL = defineMaterial('lm.scc.panel', { color: [0.5, 0.46, 0.4], rough: 0.85, tex: 'brick_buff' });
function centre(hi: boolean): Geo {
  const g = new Geo(), { F, R } = C, low = R(535, -1101, 535, -1080.1, 550.55, -1080.1, 550.55, -1057.75, 576.95, -1057.75, 576.95, -1079.5, 574.95, -1079.5, 574.95, -1083.4, 563.45, -1083.4, 563.45, -1086.45, 556.65, -1086.45, 556.65, -1103.4, 547.5, -1103.4, 547.5, -1103.9, 538, -1103.9, 538, -1101);
  // glass front: hall over two storeys, a clerestory, the wide roof
  const front: [Face, string][] = [[F(556.65, -1103.4, 547.5, -1103.4), 'sccA'], [F(547.5, -1103.9, 538, -1103.9), 'sccB'], [F(538, -1101, 535, -1101), '']];
  for (const [f, h] of front) {
    if (hi && h) { for (const [k, a, b] of [[0, 0.15, 4.6], [1, 5.1, 9.2]] as const) { g.use(hall(`${h}${k}` as never)); sheet(g, f, rect(0, a, f.len, b)); } g.use(L.alu); for (const [a, b] of [[0.05, 0.15], [4.6, 5.1], [9.2, 9.7]] as const) sheet(g, f, rect(0, a, f.len, b)); const n = Math.round(f.len / 1.55); for (let i = 0; i <= n; i++) { const u = (f.len * i) / n; slab(g, f, u - 0.045, 0.05, u + 0.045, 9.7, 0, 0.14, 'b'); } for (const v of [0.95, 3, 6.6]) slab(g, f, 0, v - 0.035, f.len, v + 0.035, 0, 0.09, 'lr'); } else { g.use(GL.lobby); sheet(g, f, rect(0, 0.05, f.len, 9.7)); }
  }
  g.use(L.alu); sheet(g, F(547.5, -1103.4, 547.5, -1103.9), rect(0, 0.05, 0.5, 9.7)); sheet(g, F(538, -1103.9, 538, -1101), rect(0, 0.05, 2.9, 9.7));
  if (hi) { const f = front[1]![0]; leaves(g, f.sub(0, f.len, 0.16, 0.15), 3.2, 6.3, 2.75, 3, L.alu, L.frameDark); g.use(EDGE); slab(g, f, 2.6, 2.98, 6.9, 3.16, 0, 1.5); text(g, f, 'STUDENT CAMPUS CENTRE', 4.75, 3.5, 0.3, { weight: 0.16, depth: 0.05, d: 0.15, center: true, face: L.steelWhite, side: L.steelWhite }); }
  // sides and back: brick with bands of windows
  const walls: [number, number, number, number][] = [[535, -1101, 535, -1080.1], [535, -1080.1, 550.55, -1080.1], [550.55, -1080.1, 550.55, -1057.75], [550.55, -1057.75, 576.95, -1057.75], [576.95, -1057.75, 576.95, -1079.5], [576.95, -1079.5, 574.95, -1079.5], [574.95, -1079.5, 574.95, -1083.4], [574.95, -1083.4, 563.45, -1083.4]];
  for (const [i, w] of walls.entries()) { const f = F(...w), holes = f.len < 5 ? [] : [rect(1, 1, f.len - 1, 3.6), rect(1, 5.6, f.len - 1, 8.2)]; g.use(PANEL); sheet(g, f, rect(0, 0.05, f.len, 9.7), hi ? holes : []); for (const [k, q] of holes.entries()) { if (!hi) { g.use(k ? GL.cool : GL.lobby); sheet(g, f, q, [], 0.03); continue; } g.use(L.alu); reveal(g, f, q, 0, -0.18); g.use(k ? (i % 2 ? GL.cool : GL.dim) : GL.lobby); sheet(g, f, q, [], -0.18); g.use(L.alu); const n = Math.round((f.len - 2) / 1.5); for (let j = 1; j < n; j++) { const u = 1 + ((f.len - 2) * j) / n; slab(g, f, u - 0.035, q[0]![1], u + 0.035, q[2]![1], -0.18, -0.1, 'tb'); } } }
  g.use(M.concrete); g.cap(low, 9.7);
  const top: [number, number, number, number][] = [[535.6, -1100.4, 551.6, -1080.6], [551.2, -1080.2, 576.3, -1058.4]]; for (const [x0, z0, x1, z1] of top) { const r = R(x0, z0, x0, z1, x1, z1, x1, z0); for (const f of Face.ring(r)) { g.use(GL.cool); sheet(g, f, rect(0, 9.7, f.len, 12.7)); if (hi) { g.use(L.alu); const n = Math.max(1, Math.round(f.len / 1.55)); for (let i = 0; i <= n; i++) slab(g, f, (f.len * i) / n - 0.04, 9.7, (f.len * i) / n + 0.04, 12.7, 0, 0.09, 'tb'); slab(g, f, 0, 11.2, f.len, 11.27, 0, 0.06, 'lr'); } } }
  for (const [x0, z0, x1, z1] of [[534.2, -1105.4, 553.4, -1080], [550.7, -1079.9, 577, -1057.8]] as const) { const o = R(x0, z0, x0, z1, x1, z1, x1, z0), q = 0.9, i = R(x0 + q, z0 + q, x0 + q, z1 - q, x1 - q, z1 - q, x1 - q, z0 + q); g.use(WOOD); g.cap(i, 12.7, false); g.use(EDGE); for (let k = 0; k < 4; k++) { const a = k * 2, b = ((k + 1) % 4) * 2; g.quad([i[a]!, 12.7, i[a + 1]!], [i[b]!, 12.7, i[b + 1]!], [o[b]!, 13.15, o[b + 1]!], [o[a]!, 13.15, o[a + 1]!]); } g.extrude(o, 13.15, 13.45, { top: false, bottom: false }); g.use(M.concrete); g.cap(o, 13.45); }
  return clean(g);
}

const box = (x: number, z: number, r = 1): number[] => [x - r, z - r, x - r, z + r, x + r, z + r, x + r, z - r];
export const tmuOakham: LandmarkDef = {
  id: 'tmu-oakham', name: 'Oakham House', blurb: 'The architect William Thomas built the yellow brick house for his family in 1848. The red wing beside it came about 1900, when it was a home for boys. Today students meet here.', x: 572, z: -1094, yaw: 0,
  clear: [box(565.6, -1098.1), box(575.9, -1085.6)], view: lookFrom(558, -1124, 569, -1104), build: () => ({ geo: house(true), far: house(false), solid: [[556.7, -1105.5, 556.7, -1086.5, 563.5, -1086.5, 563.5, -1083.5, 577.8, -1083.5, 585, -1083.6, 585, -1090, 588.1, -1090, 588.1, -1103.5, 562.6, -1103.5, 562.6, -1105.5]] }),
};
export const tmuCampusCentre: LandmarkDef = {
  id: 'tmu-scc', name: 'Student Campus Centre', blurb: 'Glass hall of the student union on Gould Street, opened in 2005 beside Oakham House.', x: 555, z: -1082, yaw: 0,
  clear: [box(557.6, -1081.8), box(553.9, -1095.5)], view: lookFrom(540, -1126, 545, -1104), build: () => ({ geo: centre(true), far: centre(false), solid: [[535, -1101, 535, -1080.1, 550.55, -1080.1, 550.55, -1057.75, 576.95, -1057.75, 576.95, -1079.5, 574.95, -1079.5, 574.95, -1083.4, 563.45, -1083.4, 563.45, -1086.45, 556.65, -1086.45, 556.65, -1103.4, 547.5, -1103.4, 547.5, -1103.9, 538, -1103.9, 538, -1101]] }),
};
