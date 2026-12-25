/**
 * Bahen Centre (Diamond and Schmitt, 2002) on St. George Street: a base of long buff bricks over a glazed ground floor, above it nine storeys whose windows sit in a grid of concrete,
 * a glass box over the entrance beside the old library, the wing with the round tower behind, and the tall chimney of the steam plant. Street front after photographs, courtyard side plainer.
 */
import { Geo } from '../../core/geo.ts';
import { defineMaterial, M } from '../../core/materials.ts';
import { jamb, panes, plain } from './campus-modern.ts';
import { ccw, Face, lerp, rail, ringRect, shift, slab, sweep } from './kit.ts';
import { GL, litGlass } from './mats.ts';
import type { LandmarkBuild, LandmarkDef } from './types.ts';

const B = {
  brick: defineMaterial('bahen.brick', { color: [0.64, 0.6, 0.505], rough: 0.9, tex: 'brick_buff', texSize: 3.6 }),
  frame: defineMaterial('bahen.concrete', { color: [0.55, 0.525, 0.48], rough: 0.88, tex: 'concrete', texSize: 4 }),
  wall: defineMaterial('bahen.wall', { color: [0.62, 0.6, 0.55], rough: 0.88, tex: 'concrete', texSize: 5 }),
  bar: defineMaterial('bahen.bar', { color: [0.42, 0.44, 0.44], rough: 0.45, metal: 0.4 }),
  violet: defineMaterial('bahen.violet', { color: [0.095, 0.07, 0.215], rough: 0.2 }),
  dark: defineMaterial('bahen.dark', { color: [0.1, 0.1, 0.105], rough: 0.5, metal: 0.2 }),
  stack: defineMaterial('bahen.chimney', { color: [0.545, 0.42, 0.3], rough: 0.92, tex: 'brick_buff', texSize: 3 }),
} as const;
const X = -546, Z = 890, TOP = 38, BASE = 13;
const mod = (n: number): number => { const s = Math.sin(n * 12.9898) * 43758.5453; return s - Math.floor(s); };

/** Windows in a grid of concrete: fins between them, floors that stand out a little further. In every window a narrow light, a row on top and one violet pane. */
function grid(g: Geo, hi: boolean, f: Face, u0: number, u1: number, v0: number, v1: number, nu: number, nv: number, seed: number, rich = true): void {
  if (!hi) { g.use(B.frame); plain(g, f, v0 - 0.2, v1 + 0.2, u0, u1, 0.05); for (let k = 0; k < nv; k++) panes(g, false, f, u0 + 0.3, u1 - 0.3, lerp(v0, v1, (k + 0.12) / nv), lerp(v0, v1, (k + 0.9) / nv), 0.1, nu * 2, B.bar, seed + k); return; }
  const w = (u1 - u0) / nu, h = (v1 - v0) / nv; for (let k = 0; k < nv; k++) for (let i = 0; i < nu; i++) { const a = u0 + i * w + 0.15, b = a + w - 0.3, c = v0 + k * h + 0.18, d = c + h - 0.36, t = lerp(c, d, 0.76); g.use(litGlass(mod(seed + k * 31 + i * 7.3))); plain(g, f, c, d, a, b, 0.03); g.use(B.bar); const z = 0.075, L = lerp(a, b, 0.24); plain(g, f, t - 0.04, t + 0.04, a, b, z); plain(g, f, c, d, L - 0.04, L + 0.04, z); if (!rich) continue; const s = d - t - 0.04, e = b - 0.04 - s; plain(g, f, t + 0.04, d, e - 0.06, e, z); g.use(B.violet); plain(g, f, t + 0.06, d - 0.02, e + 0.02, b - 0.06, 0.06); }
  g.use(B.frame); for (let i = 0; i <= nu; i++) slab(g, f, u0 + i * w - 0.15, v0, u0 + i * w + 0.15, v1, 0, 0.42, 'tb'); for (let k = 0; k <= nv; k++) slab(g, f, u0 - 0.35, v0 + k * h - 0.18, u1 + 0.35, v0 + k * h + 0.18, 0, 0.55);
}
/** Roof with a low rim. */
function lid(g: Geo, r: number[], y: number, mat: number = B.frame): void { g.use(mat); sweep(g, r, true, [[0, y - 0.1], [0.08, y - 0.1], [0.08, y + 0.35], [-0.35, y + 0.35], [-0.35, y]], 0, false); g.use(M.concreteDark).cap(r, y + 0.02); }

function tower(g: Geo, hi: boolean): void {
  const [w, s, e, n] = Face.ring(ringRect(-47, -14, 37, 10)) as [Face, Face, Face, Face];
  g.use(B.brick); plain(g, e, 0, TOP); plain(g, w, 0, TOP); plain(g, s, 0, TOP); plain(g, n, 0, TOP); grid(g, hi, e, 0.5, 21.2, BASE + 0.4, 33.4, 7, 5, 3);
  grid(g, hi, s, 47.5, 83, BASE + 0.4, 33.4, 11, 5, 40); grid(g, hi, n, 5, 47, 5, 33, 13, 7, 80, false); grid(g, hi, n, 51, 82, 5, 33, 9, 7, 120, false); grid(g, hi, w, 3, 21, 5, 33, 6, 7, 160, false);
  lid(g, ringRect(-47, -14, 37, 10), TOP); g.use(B.dark); for (const f of Face.ring(ringRect(-40, -9, 22, 5))) { plain(g, f, TOP, TOP + 3.6); if (hi) { g.use(B.bar); for (let v = TOP + 0.6; v < TOP + 3.4; v += 0.5) slab(g, f, 0, v, f.len, v + 0.1, 0, 0.08, 'lr'); g.use(B.dark); } } g.use(M.concreteDark).cap(ringRect(-40, -9, 22, 5), TOP + 3.6);
  // the stair at the north-east corner behind a free wall of concrete with cut openings
  const q = Face.from(37, -14.4, 37, -20.4), box = ringRect(29, -20.4, 36.4, -14); g.use(B.wall); for (const f of Face.ring(box)) plain(g, f, 20, TOP + 0.6); g.use(M.concreteDark).cap(box, TOP + 0.6); if (!hi) return; g.use(B.wall); const o = q.back(-0.6); for (const [u0, u1, v0, v1] of [[0, 1.1, 20, TOP + 2.2], [5, 6, 20, TOP + 2.2], [1.1, 5, 20, 24], [1.1, 5, 25.2, 29.4], [1.1, 5, 30.6, 34.6], [1.1, 5, TOP + 0.9, TOP + 2.2]] as const) { plain(g, q, v0, v1, u0, u1); g.quad(o.p(6 - u1, v0), o.p(6 - u0, v0), o.p(6 - u0, v1), o.p(6 - u1, v1)); } jamb(g, q, 1.1, 5, 24, 25.2, 0.6); jamb(g, q, 1.1, 5, 29.4, 30.6, 0.6); jamb(g, q, 1.1, 5, 34.6, TOP + 0.9, 0.6);
  for (const u of [0, 6]) { const d = u ? -1 : 1; if (d < 0) g.quad(q.p(6, 20, 0), q.p(6, 20, -0.6), q.p(6, TOP + 2.2, -0.6), q.p(6, TOP + 2.2, 0)); else g.quad(q.p(0, 20, -0.6), q.p(0, 20, 0), q.p(0, TOP + 2.2, 0), q.p(0, TOP + 2.2, -0.6)); } g.quad(q.p(0, TOP + 2.2, 0), q.p(6, TOP + 2.2, 0), q.p(6, TOP + 2.2, -0.6), q.p(0, TOP + 2.2, -0.6)); g.use(GL.dark); plain(g, q, 24, 35, 1.2, 4.9, -0.59);
}
/** The brick base along the street, its ground floor set back behind columns. */
function base(g: Geo, hi: boolean): void {
  const x0 = 37, x1 = 47, z0 = -28, z1 = 16, y = 3.7, r = ringRect(x0, z0, x1, z1), e = Face.from(x1, z1, x1, z0), s = Face.from(x0, z1, x1, z1), n = Face.from(x1, z0, x0, z0), holes: [number, number, number, number, number, number[]][] = [[6.2, 11.4, 4.6, 11.8, 3, [0.09, 0.18, 0.27, 0.36, 0.45, 0.54, 0.63, 0.72, 0.81, 0.9]], [14.9, 16, 9.2, 12.6, 1, [0.5]], [18.2, 20.4, 5.4, 7.9, 1, []]];
  g.use(B.brick); plain(g, s, y, BASE); plain(g, n, y, BASE); if (!hi) { plain(g, e, y, BASE); for (const [a, b, c, d] of holes) { g.use(GL.dark); plain(g, e, c, d, a, b, 0.03); } g.use(GL.dark); plain(g, e, 5.3, 8.7, 23, 39.6, 0.03); }
  else { // brick round the openings, column by column
    const cuts = [0, 6.2, 11.4, 14.9, 16, 16.4, 20.4, e.len]; for (let i = 0; i + 1 < cuts.length; i++) { const a = cuts[i]!, b = cuts[i + 1]!, h = holes.find((q) => q[0] >= a - 0.01 && q[1] <= b + 0.01); if (!h) { plain(g, e, y, BASE, a, b); continue; } plain(g, e, y, h[2], a, b); plain(g, e, h[3], BASE, a, b); if (h[0] > a) plain(g, e, h[2], h[3], a, h[0]); }
    for (const [a, b, c, d, k, x] of holes) { panes(g, true, e, a, b, c, d, -0.5, k, B.bar, a, { cross: x, w: 0.07, out: x.length > 5 ? 0.18 : 0.06 }); g.use(B.brick); jamb(g, e, a, b, c, d, 0.5); } grid(g, true, e, 23, 39.6, 5.3, 8.7, 5, 1, 9); }
  lid(g, r, BASE, B.brick); g.use(B.dark).quad([x0, y, z1], [x0, y, z0], [x1, y, z0], [x1, y, z1]); const b = ringRect(x0 + 0.1, z0 + 2, x1 - 2.6, z1 - 0.6); for (const f of Face.ring(b).slice(1)) panes(g, hi, f, 0, f.len, 0, y, 0, Math.max(3, Math.round(f.len / 1.9)), B.dark, 12, { w: 0.09, cross: [0.72] }); g.use(B.wall); if (hi) for (let u = 2; u < 44; u += 6.6) g.cylinder([x1 - 0.75, 0, z1 - u], [x1 - 0.75, y, z1 - u], 0.36, 0.36, 12, false);
  if (hi) { g.use(M.concrete); slab(g, e, 11, 0, 43, 0.5, -2.4, -0.1, 'b'); rail(g, [[x1 - 0.2, 0.5, z1 - 11], [x1 - 0.2, 0.5, z0 + 1]], 1.05, { every: 2.2, metal: B.bar, glass: GL.rail }); }
  // the glass box over the way in, between the brick and the old library
  const q = Face.from(x1 + 0.6, 24.6, x1 + 0.6, z1), c = Face.from(x0 + 4, 24.6, x1 + 0.6, 24.6); panes(g, hi, q, 0, q.len, y, 13.4, 0, 5, B.bar, 5, { cross: [0.34, 0.67], w: 0.06 }); panes(g, hi, c, 0, c.len, y, 13.4, 0, 4, B.bar, 6, { cross: [0.34, 0.67], w: 0.06 }); g.use(B.bar); const t = ringRect(x0 + 4, z1, x1 + 0.6, 24.6); g.cap(t, 13.4); g.quad([x0 + 4, y, 24.6], [x0 + 4, y, z1], [x1 + 0.6, y, z1], [x1 + 0.6, y, 24.6]); panes(g, hi, Face.from(x1 - 2, 24.6, x1 - 2, z1), 0, 8.6, 0, y, 0, 3, B.dark, 7, { cross: [0.65], w: 0.09 }); g.use(B.wall); for (const f of [Face.from(x0 + 4, z1, x0 + 4, 24.6), Face.from(x1 + 0.6, z1, x1 - 0.1, z1)]) plain(g, f, y, 13.4); if (hi) g.cylinder([x1 + 0.1, 0, 24.1], [x1 + 0.1, y, 24.1], 0.2, 0.2, 10, false);
}
/** The lower parts to the north, the wing behind with its round tower, the glass hall along the old library. */
function rest(g: Geo, hi: boolean): void {
  { const r = ringRect(13, -29, 37, -14), F = Face.ring(r); g.use(B.brick); for (const f of F) plain(g, f, 0, 20); grid(g, hi, F[2]!, 0.4, 14.6, 14.4, 18.8, 4, 1, 21); grid(g, hi, F[3]!, 1, 14, 5, 19, 4, 3, 22, false); lid(g, r, 20); }
  { const r = ringRect(16.4, -56.4, 40, -46.8), F = Face.ring(r); g.use(B.brick); for (const f of F) plain(g, f, 0, 20.6); for (const [i, n] of [[1, 6], [3, 6], [2, 2], [0, 2]] as const) grid(g, hi, F[i]!, 1.4, F[i]!.len - 1.4, 4.2, 19.6, n, 4, 30 + i, false); lid(g, r, 20.6); const k = ringRect(16.4, -46.8, 22, -29), K = Face.ring(k); g.use(B.wall); for (const i of [0, 2]) { plain(g, K[i]!, 0, 20); grid(g, hi, K[i]!, 1.5, 16.3, 4.2, 19, 4, 4, 36 + i, false); } lid(g, k, 20); }
  { const r = ringRect(1.6, 10, 41.1, 24.7), F = Face.ring(r); for (const i of [0, 1]) { const f = F[i]!; panes(g, hi, f, 0, f.len, 0.1, 12, 0, Math.round(f.len / 1.9), B.bar, 41 + i, { cross: [0.25, 0.5, 0.75], w: 0.08 }); g.use(B.wall); slab(g, f, 0, 12, f.len, 12.4, -0.2, 0.15); } g.use(GL.warm); g.cap(r, 12.2); if (hi) { g.use(B.bar); for (let u = 0.6; u < 39; u += 2.3) g.box(1.6 + u, 12.3, 17.4, 0.16, 0.24, 14.4); } }
  const W = ccw([-47.6, 10, -47.6, 36.4, -18, 36.4, -18, 40, 1.6, 40, 1.6, 10]), H = 32; for (const [i, f] of Face.ring(W).entries()) { g.use(B.brick); plain(g, f, 0, H); if (f.len < 10) continue; const n = Math.round((f.len - 2) / 3.5); grid(g, hi, f, 1, f.len - 1, 5, H - 2.6, n, 6, 50 + i * 9, false); } lid(g, W, H); g.use(B.brick); const S = ringRect(-47.6, 36.4, -21, 45.4); for (const [i, f] of Face.ring(S).entries()) { g.use(B.brick); plain(g, f, 0, 20); if (i < 3) grid(g, hi, f, 1, f.len - 1, 5, 19, Math.max(2, Math.round(f.len / 3.6)), 3, 70 + i, false); } lid(g, S, 20);
  const n = hi ? 20 : 8, cx = -11.2, cz = 45, R = 10, P: number[] = []; for (let i = 0; i <= n; i++) { const t = lerp(-0.12, 1.12, i / n) * Math.PI; P.push(cx - Math.cos(t) * R, cz + Math.sin(t) * R); } for (let i = 0; i < n; i++) { const f = Face.from(P[i * 2]!, P[i * 2 + 1]!, P[i * 2 + 2]!, P[i * 2 + 3]!); g.use(B.brick); plain(g, f, 0, 35); for (let k = 0; k < 7; k++) if (i > n * 0.12 && i < n * 0.86) { const v = 5.6 + k * 4.05; if (hi) panes(g, true, f, 0, f.len, v, v + 2.1, 0.04, 1, B.bar, i * 3 + k); else { g.use(GL.dark); plain(g, f, v, v + 2.1, 0, f.len, 0.04); } } } g.use(B.brick); plain(g, Face.from(P[n * 2]!, P[n * 2 + 1]!, P[0]!, P[1]!), 31, 35); lid(g, ccw(P), 35);
}
/** Chimney of the steam plant: brick, tapering, with bands and a lamp ring on top. */
function chimney(g: Geo, hi: boolean): void { const x = -36.6, z = -26.6; g.use(B.stack).cylinder([x, 0, z], [x, 91, z], 2.9, 2.05, hi ? 20 : 8, false); g.use(B.dark).cylinder([x, 91, z], [x, 91.9, z], 2.2, 2.2, hi ? 20 : 8, 'top'); if (!hi) return; for (const y of [30, 60, 86]) { const r = lerp(2.9, 2.05, y / 91); g.use(B.dark).cylinder([x, y, z], [x, y + 0.35, z], r + 0.06, r + 0.06, 20, 'top'); } g.use(B.bar); g.box(x + 2.7, 45, z, 0.12, 88, 0.5); }
function model(hi: boolean): Geo { const g = new Geo(); tower(g, hi); base(g, hi); rest(g, hi); chimney(g, hi); return g; }

const FOOT = [[-47.6, -14, -47.6, 45.4, -21, 45.4, -20, 50, -16, 54, -11, 55, -6, 54, -2.4, 50, -1.5, 40, 1.6, 40, 1.6, 24.6, 45, 24.6, 45, 15.4, 44.4, 15.4, 44.4, -26, 37, -26, 37, -29, 13, -29, 13, -14], ringRect(16.4, -56.4, 40, -46.8), ringRect(16.4, -46.8, 22, -29), ringRect(-39.5, -29.5, -33.7, -23.7)];
export const bahen: LandmarkDef = {
  id: 'bahen-centre', name: 'Bahen Centre', blurb: 'Computers, mathematics and engineering under one roof since 2002, wrapped round the old library and two older houses.',
  x: X, z: Z, yaw: 0, clear: [shift([-48.6, -15, -48.6, 46, -22, 46, -20, 54, -11, 56, -3, 54, 0, 41, 2, 41, 2, 25, 48.4, 25, 48.2, -29, 38, -29, 38, -30, 23, -30, 23, -46, 41, -46, 41, -57, 15.6, -57, 15.6, -30, 12, -30, 12, -15], X, Z)], view: { x: -484, z: 868, yaw: 1.95 },
  build(): LandmarkBuild { return { geo: model(true), far: model(false), solid: FOOT.map((r) => shift(ccw([...r]), X, Z)), lights: [{ pos: [45.6, 3.2, 20.5], color: [1, 0.9, 0.74], intensity: 9, range: 13 }] }; },
};
