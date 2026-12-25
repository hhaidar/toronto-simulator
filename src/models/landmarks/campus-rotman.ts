/**
 * Rotman School of Management on St. George Street: the school of 1995 (Zeidler) in red brick, pale stone and grey zinc under standing-seam roofs, and beside it the addition
 * of 2012 (KPMB): the brick house of 1890 it was built around, a dark glass hall that floats over the pavement, and a tower of mirror glass set back on a black tray.
 */
import { Geo, type V3 } from '../../core/geo.ts';
import { defineMaterial, Emit, M } from '../../core/materials.ts';
import { panes, plain } from './campus-modern.ts';
import { op, stonewall } from './campus-mullions.ts';
import { facet, type Dress } from './church-kit.ts';
import { beam, ccw, Face, lerp, ringRect, shift, slab, sweep } from './kit.ts';
import { GL, litGlass } from './mats.ts';
import type { LandmarkBuild, LandmarkDef } from './types.ts';

const R = {
  brick: defineMaterial('rotman.brick', { color: [0.4, 0.245, 0.19], rough: 0.9, tex: 'brick_red', texSize: 2.6 }),
  stone: defineMaterial('rotman.stone', { color: [0.68, 0.645, 0.57], rough: 0.86, tex: 'limestone' }),
  zinc: defineMaterial('rotman.zinc', { color: [0.335, 0.375, 0.395], rough: 0.46, metal: 0.55 }),
  seam: defineMaterial('rotman.roof', { color: [0.47, 0.505, 0.525], rough: 0.4, metal: 0.6 }),
  black: defineMaterial('rotman.black', { color: [0.035, 0.038, 0.042], rough: 0.32, metal: 0.4 }),
  mirror: defineMaterial('rotman.mirror', { color: [0.31, 0.39, 0.47], rough: 0.06, metal: 0.86 }),
  tint: defineMaterial('rotman.mirror.tint', { color: [0.215, 0.28, 0.345], rough: 0.06, metal: 0.86 }),
  glow: defineMaterial('rotman.mirror.lit', { color: [0.285, 0.36, 0.435], rough: 0.06, metal: 0.84, emissive: [1, 0.88, 0.68], emit: 0.5, channel: Emit.Interior }),
  house: defineMaterial('rotman.house', { color: [0.205, 0.118, 0.092], rough: 0.92, tex: 'brick_red', texSize: 2.4 }),
  trim: defineMaterial('rotman.house.stone', { color: [0.235, 0.15, 0.12], rough: 0.9, tex: 'limestone' }),
  slate: defineMaterial('rotman.house.slate', { color: [0.2, 0.205, 0.21], rough: 0.8, tex: 'brick_dark', texSize: 4 }),
  lamp: defineMaterial('rotman.lamp', { color: [0.8, 0.72, 0.55], rough: 0.5, emissive: [1, 0.83, 0.55], emit: 1.6 }),
} as const;
const X = -441, Z = 290, H: Dress = { wall: R.house, trim: R.trim, roof: R.slate, metal: R.zinc, frame: R.zinc };
const lid = (g: Geo, r: number[], y: number, mat: number): void => { g.use(mat); sweep(g, r, true, [[0, y - 0.35], [0.14, y - 0.35], [0.14, y + 0.2], [-0.3, y + 0.2], [-0.3, y]], 0, false); g.use(M.concreteDark).cap(r, y + 0.02); };
/** Strip of zinc windows that stands out from the wall. */
function strip(g: Geo, hi: boolean, f: Face, u0: number, u1: number, v0: number, v1: number, n: number, seed: number, d = 0.35): void {
  const q = f.sub(u0, u1, 0, d), L = u1 - u0; panes(g, hi, q, 0.12, L - 0.12, v0 + 0.15, v1 - 0.15, -0.05, n, R.zinc, seed, { w: 0.08, cross: v1 - v0 > 3.6 ? [0.33, 0.66] : [0.5], out: 0.07 }); g.use(R.zinc); if (!hi) return; slab(g, q, 0, v0, L, v0 + 0.15, -d, 0.05); slab(g, q, 0, v1 - 0.15, L, v1, -d, 0.05); slab(g, q, 0, v0, 0.12, v1, -d, 0.02, 'tb'); slab(g, q, L - 0.12, v0, L, v1, -d, 0.02, 'tb');
}
/** Brick wall with a stone foot and bands of stone. */
function brick(g: Geo, hi: boolean, f: Face, y1: number, bands: readonly number[] = [5.4]): void { g.use(R.brick); plain(g, f, 0, y1); g.use(R.stone); slab(g, f, 0, 0, f.len, 1.5, 0, 0.08, 'b'); if (hi) for (const v of bands) slab(g, f, 0, v, f.len, v + 0.55, 0, 0.05); }
/** Roof of standing seams between four corners: the lower edge a to b, the upper edge d to c. */
function seams(g: Geo, hi: boolean, a: V3, b: V3, c: V3, d: V3): void { g.use(R.seam); g.quad2(a, b, c, d); if (!hi) return; const n = Math.round(Math.hypot(b[0] - a[0], b[2] - a[2]) / 1.5); for (let i = 0; i <= n; i++) { const t = i / n, p: V3 = [lerp(a[0], b[0], t), lerp(a[1], b[1], t) + 0.05, lerp(a[2], b[2], t)], q: V3 = [lerp(d[0], c[0], t), lerp(d[1], c[1], t) + 0.05, lerp(d[2], c[2], t)]; beam(g, p, q, 0.05, 0.1, [0, 1, 0], false); } }

function school(g: Geo, hi: boolean): void {
  // the block along the street
  const m = ringRect(-22, -42, 11.5, 2), [w, s] = Face.ring(m) as [Face, Face]; brick(g, hi, w, 12.6); brick(g, hi, s, 12.6, [5.4, 9.2]); lid(g, m, 12.6, R.zinc);
  g.use(R.zinc); slab(g, w, 5, 9.3, w.len, 12.4, 0, 0.12); strip(g, hi, w, 5.4, 31, 9.7, 12, 18, 3, 0.4); for (let i = 0; i < 6; i++) { const u = 8 + i * 4; g.use(GL.dark); if (hi) { panes(g, true, w, u - 0.6, u + 0.6, 2, 8.6, 0.11, 1, R.zinc, i, { cross: [0.25, 0.5, 0.75], w: 0.1 }); } else plain(g, w, 2, 8.6, u - 0.6, u + 0.6, 0.11); }
  // zinc corner towards the house, its windows in three rows
  { const c = ringRect(-22.9, -9.5, -8, 2.7), F = Face.ring(c); for (const i of [0, 1, 3]) { const f = F[i]!; g.use(i === 1 ? R.brick : R.zinc); plain(g, f, 1.5, 12.9); g.use(R.stone); plain(g, f, 0, 1.5); if (i === 3) continue; for (const [v0, v1] of [[2, 4.6], [5.6, 8.2], [9.7, 12.2]] as const) strip(g, hi, f, 0.3, i ? 8.4 : f.len - 0.3, v0, v1, i ? 6 : 9, 20 + v0 + i, 0.22); } lid(g, c, 12.9, R.zinc); }
  // north wing: the glazed stair at the street end, the roof that rises to the north, the canopy over the door
  { const r = ringRect(-16, -58, 11.5, -42), F = Face.ring(r); brick(g, hi, F[3]!, 17); brick(g, hi, F[0]!, 17); brick(g, hi, F[1]!, 17); for (const [v0, v1] of [[6.4, 8.6], [10.2, 12.4], [14, 16.4]] as const) { strip(g, hi, F[3]!, 2, 25, v0, v1, 16, 40 + v0); strip(g, hi, F[1]!, 2, 25, v0, v1, 16, 44 + v0); } panes(g, hi, F[0]!, 1, 15, 2.8, 16.6, 0.3, 8, R.zinc, 50, { cross: [0.15, 0.3, 0.45, 0.6, 0.75, 0.9], w: 0.1 }); g.use(R.zinc); for (const u of [0.85, 15]) slab(g, F[0]!, u, 2.8, u + 0.15, 16.6, 0, 0.36); slab(g, F[0]!, 0.85, 2.4, 15.15, 2.8, 0, 0.42); slab(g, F[0]!, 0.85, 16.6, 15.15, 16.9, 0, 0.42);
    seams(g, hi, [-16.6, 16.9, -41.4], [12, 16.9, -41.4], [12, 21, -52], [-16.6, 21, -52]); seams(g, hi, [12, 17.6, -58.4], [-16.6, 17.6, -58.4], [-16.6, 21, -52], [12, 21, -52]); g.use(R.zinc); for (const x of [-16, 11.5]) { const p: V3[] = [[x, 16.9, -42], [x, 21, -52], [x, 17.6, -58], [x, 16.9, -58]]; facet(g, [0, 17, -50], p[0]!, p[1]!, p[2]!, p[3]!); }
    const z0 = -48.6, z1 = -44.6; g.use(GL.rail); g.quad2([-27, 3.3, z1], [-16, 4.6, z1], [-16, 4.6, z0], [-27, 3.3, z0]); g.use(R.zinc); for (const z of [z0, z1]) beam(g, [-27, 3.2, z], [-16, 4.5, z], 0.14, 0.34, [0, 1, 0]); if (hi) for (let i = 0; i <= 6; i++) { const x = -27 + (i * 11) / 6; g.box(x, 3.32 + (i * 1.3) / 6, (z0 + z1) / 2, 0.12, 0.2, 4); } for (const x of [-26.4, -21]) g.box(x, 1.7, (z0 + z1) / 2, 0.22, 3.4, 0.22, 'yY'); const d = Face.from(-16, -48.6, -16, -44.6); panes(g, hi, d, 0, 4, 0.1, 2.4, 0.1, 4, R.zinc, 52, { cross: [0.8], w: 0.1 }); }
  // the long range to the east and the high block to the south
  { const r = ringRect(11.5, -58, 23, 2), F = Face.ring(r); for (const f of F) brick(g, hi, f, 18.4, [5.4, 13]); for (const [v0, v1] of [[2, 4.4], [6.6, 9], [10, 12.4], [14.4, 17.4]] as const) { strip(g, hi, F[2]!, 2, 28.5, v0, v1, 16, 60 + v0); strip(g, hi, F[2]!, 31.5, 58, v0, v1, 16, 64 + v0); } strip(g, hi, F[0]!, 17, 40, 14.4, 17.4, 14, 70); seams(g, hi, [11, 18.6, -58.4], [11, 18.6, 2.4], [18.6, 21.6, 2.4], [18.6, 21.6, -58.4]); seams(g, hi, [23.4, 18.6, 2.4], [23.4, 18.6, -58.4], [18.6, 21.6, -58.4], [18.6, 21.6, 2.4]); g.use(R.zinc); for (const z of [-58, 2]) facet(g, [17, 19, -28], [11.4, 18.4, z], [23, 18.4, z], [18.6, 21.6, z]); }
  { const r = ringRect(-13, -15.5, 11.5, 1.4), F = Face.ring(r); g.use(R.zinc); for (const f of F) plain(g, f, 12.6, 20); strip(g, hi, F[0]!, 1, 7, 13.6, 18.6, 5, 80, 0.25); strip(g, hi, F[1]!, 1.5, 10, 13.6, 18.8, 6, 81, 0.25); strip(g, hi, F[1]!, 12, 23, 14, 16.4, 8, 82, 0.25); strip(g, hi, F[3]!, 2, 22, 15, 18, 12, 83, 0.2); g.use(R.zinc); if (hi) for (const f of F) for (let u = 0.6; u < f.len; u += 1.2) slab(g, f, u - 0.02, 12.8, u + 0.02, 20, 0, 0.04, 'tb'); lid(g, r, 20, R.zinc); }
  if (hi) { const c: V3 = [-3, 17.4, -28]; g.use(GL.rail); for (const [a, b] of [[[-8, 12.7, -33], [-8, 12.7, -23]], [[-8, 12.7, -23], [2, 12.7, -23]], [[2, 12.7, -23], [2, 12.7, -33]], [[2, 12.7, -33], [-8, 12.7, -33]]] as [V3, V3][]) { g.use(GL.rail); facet(g, [-3, 12, -28], a, b, c); g.use(R.zinc); beam(g, a, c, 0.1, 0.14, [0, 1, 0], false); } }
}
/** The brick house: a broad gable to the street with a row of small windows, a lower wing beside it, a tall chimney. */
function house(g: Geo, hi: boolean): void {
  const x0 = -22.7, x1 = -13.6, z0 = 11.3, z1 = 20.7, f = Face.from(x0, z0, x0, z1), m = f.len / 2, e = 7.4, top = 13.2; const w = (c: number, v: number, t: number, wd: number, k = 0): ReturnType<typeof op> => op(c, wd, v, t, { ...(k ? { rise: k } : {}), n: wd > 1.2 ? 2 : 1, x: [0.5], r: 0.22, plain: true, lite: true, deep: 0.2 });
  stonewall(g, hi, f, H, [[0, 0], [f.len, 0], [f.len, e], [m, top], [0, e]], [w(2.1, 4.6, 6.4, 1.1, 0.5), w(4.5, 4.7, 5.8, 0.9), w(6.9, 4.5, 6.3, 1.5, 0.6), w(2.3, 1.1, 2.9, 1.2), w(6.6, 1, 2.7, 1.7, 0.7), op(m, 3.2, 8.4, 9.7, { n: 4, r: 0.2, plain: true, lite: true, deep: 0.2 })], 90);
  for (const [k, q] of [Face.from(x0, z1, x1, z1), Face.from(x1, z0, x0, z0)].entries()) stonewall(g, hi, q, H, [0, e], [w(2.6, 4.4, 6.4, 1.6), w(6.4, 4.4, 6.4, 1.2), w(2.6, 1, 2.9, 1.3), w(6.4, 1, 2.9, 1.3)], 91 + k); { const q = Face.from(x1, z1, x1, z0); g.use(R.house); plain(g, q, 0, e); g.face3(q.p(0, e), q.p(q.len, e), q.p(m, top)); }
  const c = (z0 + z1) / 2, o = 0.7, k = (top - e) / m; g.use(R.slate); g.quad2([x0 - 0.5, e - o * k + 0.15, z1 + o], [x1 + 0.2, e - o * k + 0.15, z1 + o], [x1 + 0.2, top + 0.15, c], [x0 - 0.5, top + 0.15, c]); g.quad2([x1 + 0.2, e - o * k + 0.15, z0 - o], [x0 - 0.5, e - o * k + 0.15, z0 - o], [x0 - 0.5, top + 0.15, c], [x1 + 0.2, top + 0.15, c]); g.use(R.zinc); for (const s of [-1, 1]) beam(g, [x0 - 0.42, e - o * k - 0.02, c + s * (m + o)], [x0 - 0.42, top - 0.02, c], 0.14, 0.42, [0, 1, 0]);
  if (hi) { g.use(R.slate); slab(g, f, -0.1, e - 0.25, f.len + 0.1, e + 0.05, 0, 0.45); }
  const r = ringRect(-13.7, 20.7, -6, 26.3), F = Face.ring(r); for (const [i, q] of F.entries()) if (i !== 3) stonewall(g, hi, q, H, [0, 6.2], i === 0 ? [w(1.5, 3.9, 5.4, 0.7, 0.35), w(3.9, 3.9, 5.4, 0.7, 0.35), op(3.6, 2.6, 0.9, 2.8, { n: 3, x: [0.5], r: 0.3, plain: true, lite: true })] : [w(2.4, 1, 2.8, 1.4)], 95 + i); g.use(R.slate); g.quad2([-14.1, 6.1, 26.7], [-5.6, 6.1, 26.7], [-5.6, 9.6, 21.4], [-14.1, 9.6, 21.4]); g.quad2([-14.1, 9.6, 21.4], [-5.6, 9.6, 21.4], [-5.6, 9, 20.6], [-14.1, 9, 20.6]); g.use(R.house); for (const x of [-13.7, -6]) facet(g, [-10, 6, 23], [x, 6.1, 26.4], [x, 9.55, 21.4], [x, 6.1, 20.6]); g.box(-13.4, 5.8, 25.6, 1, 11.6, 1.3, 'y'); if (hi) { g.use(R.trim); g.box(-13.4, 11.3, 25.6, 1.25, 0.25, 1.55); }
}
/** Curtain wall of tall sheets: some mirror, some clear with a lit room behind; now and then a narrow sheet. */
function curtain(g: Geo, hi: boolean, f: Face, v0: number, v1: number, nv: number, seed: number, dark: boolean): void {
  const h = (v1 - v0) / nv; if (!hi) { g.use(dark ? GL.dark : R.mirror); plain(g, f, v0, v1); if (!dark) for (let k = 0; k < nv; k++) panes(g, false, f, 0.4, f.len - 0.4, v0 + (k + 0.55) * h, v0 + (k + 0.95) * h, 0.04, 12, R.black, seed + k); return; }
  for (let k = 0; k < nv; k++) { let u = 0, i = 0; while (u < f.len - 0.01) { const s = Math.sin(seed * 3.7 + k * 17.3 + i * 41.9) * 43758.5, t = s - Math.floor(s), w = Math.min(f.len - u, t > 0.62 ? 0.75 : 1.5), a = v0 + k * h, b = a + h; g.use(dark ? litGlass(0.12 + t * 0.8) : t < 0.07 ? GL.dim : t < 0.26 ? R.tint : t < 0.55 ? R.glow : R.mirror); plain(g, f, a, b, u, u + w); g.use(R.black); plain(g, f, a, b, u - 0.02, u + 0.03, 0.012); u += w; i++; } g.use(R.black); plain(g, f, v0 + k * h - 0.05, v0 + k * h + 0.09, 0, f.len, 0.02); } g.use(R.black); slab(g, f, 0, v1 - 0.1, f.len, v1 + 0.25, -0.05, 0.05);
}
function addition(g: Geo, hi: boolean): void {
  // the hall that floats over the pavement
  const b = ringRect(-23, 31.6, -7, 62.4), F = Face.ring(b), y = 4.5, t = 13.1; F.forEach((f, i) => { if (i !== 2) { curtain(g, hi, f, y, t, 2, 200 + i, true); g.use(R.black); if (hi) { slab(g, f, -0.1, y - 0.35, f.len + 0.1, y, -0.05, 0.12); slab(g, f, -0.1, t, f.len + 0.1, t + 0.35, -0.05, 0.12); } } }); g.use(R.black).quad([-23, y, 62.4], [-23, y, 31.6], [-7, y, 31.6], [-7, y, 62.4]); g.use(M.concreteDark).cap(b, t + 0.1);
  const q = ringRect(-19.6, 33, -7, 61); for (const [i, f] of Face.ring(q).entries()) if (i !== 2) panes(g, hi, f, 0, f.len, 0, y, 0, Math.round(f.len / 1.8), R.black, 210 + i, { w: 0.07 }); if (hi) { g.use(R.lamp); for (let i = 0; i < 9; i++) { const z = 34 + i * 3.3; g.box(-21.4, y - 0.03, z, 2.2, 0.06, 0.12, 'Y'); } }
  // black tray and the tower on it
  const tr = ccw([-6.6, 6.7, 24, 6.7, 24, 50.8, 10, 50.8, 10, 66, -7, 66, -7, 31.6]), top = 17.2; for (const [i, f] of Face.ring(ringRect(-6.6, 6.7, 24, 50.8)).entries()) curtain(g, hi, f, 0.2, 16, 4, 220 + i, true); for (const [i, f] of Face.ring(ringRect(-7, 50.8, 10, 66)).entries()) if (i !== 3) curtain(g, hi, f, 0.2, 16, 4, 226 + i, true); g.use(R.black); sweep(g, tr, true, [[0, 16], [0.9, 16], [0.9, top], [0, top]], 0, false); g.cap(tr, top); if (hi) { g.use(R.lamp); for (let i = 0; i < 14; i++) g.box(-7.1, 15.97, 9 + i * 3, 0.7, 0.05, 0.1, 'Y'); }
  const T = ccw([-5.6, 8.6, 20, 8.6, 20, 39.6, 8, 39.6, 8, 47.6, -5.6, 47.6]); for (const [i, f] of Face.ring(T).entries()) curtain(g, hi, f, top, 38.4, 5, 230 + i, false); g.use(M.concreteDark).cap(T, 38.4); const E = ringRect(20, 11, 24, 39.6); for (const [i, f] of Face.ring(E).entries()) if (i) curtain(g, hi, f, top, 34.5, 4, 240 + i, false); g.use(M.concreteDark).cap(E, 34.5); g.use(R.zinc); g.box(6, 39.4, 24, 14, 2, 16, 'y');
  // glass between the old school and the new
  const L = ringRect(-2, 2, 12, 6.7), G = Face.ring(L); for (const i of [0, 2]) curtain(g, hi, G[i]!, 0.2, 14, 3, 250 + i, true); g.use(R.zinc).cap(L, 14);
}
function model(hi: boolean): Geo { const g = new Geo(); school(g, hi); house(g, hi); addition(g, hi); return g; }

export const rotman: LandmarkDef = {
  id: 'rotman-school', name: 'Rotman School of Management', blurb: 'The business school: brick and zinc of 1995, and since 2012 a tower of mirror glass that stands behind an old brick house.',
  x: X, z: Z, yaw: 0, clear: [shift([-23.6, -43, -23.6, 3.4, -23.8, 10.5, -23.8, 62.9, -8, 62.9, -8, 66.8, 10.8, 66.8, 10.8, 51.6, 24.8, 51.6, 24.8, 6, 24, 3, 24, -58.8, -17, -58.8, -17, -43], X, Z)], view: { x: -480, z: 334, yaw: -1.1 },
  build(): LandmarkBuild { return { geo: model(true), far: model(false), solid: [[-22.9, -42, -22.9, 2.7, -2, 2.7, -2, 6.7, -6.6, 6.7, -6.6, 11.3, -22.7, 11.3, -22.7, 20.7, -13.9, 20.7, -13.9, 26.3, -6.6, 26.3, -6.6, 33, -19.6, 33, -19.6, 61, -7, 61, -7, 66, 10, 66, 10, 50.8, 24, 50.8, 24, 6.7, 12, 6.7, 12, 2, 23, 2, 23, -58, -16, -58, -16, -42]].map((r) => shift(ccw([...r]), X, Z)), lights: [{ pos: [-21.6, 3.9, 47], color: [1, 0.86, 0.62], intensity: 12, range: 15 }] }; },
};
