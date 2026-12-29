/**
 * Ontario Institute for Studies in Education, 252 Bloor Street West: Kenneth R. Cooper's concrete of 1968 to 1970. Five huge boxes with a skin like corduroy hang over an open hall of ribbed pillars,
 * behind them a slab of twelve storeys whose windows stand in pairs like opened books, each pair on a pyramid of precast concrete. Outline after OpenStreetMap, heights after the City's survey and
 * photographs (docs/credits/north-museums.md); the north end and the ground floor of the long sides are a guess.
 */
import { Geo, type V2, type V3 } from '../../core/geo.ts';
import { defineMaterial, M } from '../../core/materials.ts';
import { panes, plain } from './campus-modern.ts';
import { facet } from './church-kit.ts';
import { Face, ccw, clean, doors, lerp, lookFrom, rail, ringRect, shift, slab, steps, text } from './kit.ts';
import { hash } from './masonry.ts';
import { GL, L, litGlass } from './mats.ts';
import type { LandmarkBuild, LandmarkDef } from './types.ts';

const OX = -678, OZ = -2690, F = (ax: number, az: number, bx: number, bz: number, y = 0): Face => Face.from(ax - OX, az - OZ, bx - OX, bz - OZ, y);
const RIB = defineMaterial('oise.ribbed', { color: [0.455, 0.415, 0.345], rough: 0.95, tex: 'concrete_wall' }), GROOVE = defineMaterial('oise.groove', { color: [0.315, 0.285, 0.235], rough: 1 }), CAST = defineMaterial('oise.precast', { color: [0.56, 0.535, 0.48], rough: 0.88, tex: 'concrete_wall' }), DUSK = defineMaterial('oise.precast.dark', { color: [0.42, 0.4, 0.355], rough: 0.9, tex: 'concrete_wall' });
const BRICK = defineMaterial('oise.paving', { color: [0.33, 0.175, 0.135], rough: 0.85, tex: 'brick_dark' }), ROSE = defineMaterial('oise.letters', { color: [0.72, 0.36, 0.27], rough: 0.4, metal: 0.4 }), SOFFIT = defineMaterial('oise.soffit', { color: [0.62, 0.6, 0.55], rough: 0.9 });
/** Heights: floor behind the steps, underside and top of the boxes, top of the slab, storeys of the slab. */ const FLOOR = 0.75, UNDER = 5.6, POD = 18.13, TOP = 47.53, N = 9, SH = 3.12;
/** Setback of the hall behind the boxes; planes of the podium. */ const SET = 4.6, XW = -690.98, XE = -658.35, ZS = -2633.25, ZM = -2699;

/** Boxes of ribbed panels along a face, three panels high, their edges bevelled, dark gaps between them. */
function boxes(g: Geo, hi: boolean, f: Face, n: number, y0: number, rows: number, dense = 1): void {
  const w = f.len / n, gap = 0.26, bev = 0.42, back = 0.55; g.use(L.stoneDark); plain(g, f.sub(0, f.len, 0, -back), y0, POD - 0.3);
  for (let i = 0; i < n; i++) {
    const a = i * w + (i ? gap : 0), b = (i + 1) * w - (i < n - 1 ? gap : 0), a1 = a + (i ? bev : 0), b1 = b - (i < n - 1 ? bev : 0); g.use(RIB); plain(g, f, y0, POD, a1, b1); if (i) g.quad(f.p(a, y0, -back), f.p(a1, y0, 0), f.p(a1, POD, 0), f.p(a, POD, -back)); if (i < n - 1) g.quad(f.p(b1, y0, 0), f.p(b, y0, -back), f.p(b, POD, -back), f.p(b1, POD, 0)); if (hi) g.quad(f.p(a1, POD, 0), f.p(b1, POD, 0), f.p(b, POD, -back), f.p(a, POD, -back)); if (hi || y0) g.quad(f.p(a, y0, -back), f.p(b, y0, -back), f.p(b1, y0, 0), f.p(a1, y0, 0));
    if (!hi) continue; g.use(GROOVE); const k = Math.round((b1 - a1) / (0.19 / dense)); for (let j = 0; j < k; j++) { const u = lerp(a1, b1, (j + 0.5) / k); plain(g, f, y0 + 0.02, POD - 0.03, u - 0.032, u + 0.032, 0.02); } for (let r = 1; r < rows; r++) { const y = lerp(y0, POD, r / rows); plain(g, f, y - 0.03, y + 0.03, a1, b1, 0.045); }
  }
}
/** Square pillar with ribs on all four sides. */
function pillar(g: Geo, hi: boolean, x: number, z: number, y0: number, s = 1.05): void { const r = shift(ringRect(x - s / 2, z - s / 2, x + s / 2, z + s / 2), -OX, -OZ); g.use(RIB); g.extrude(r, y0, UNDER, { top: false }); if (!hi) return; g.use(GROOVE); for (const f of Face.ring(r)) for (let i = 0; i < 5; i++) plain(g, f, y0, UNDER, (i + 0.5) * s / 5 - 0.032, (i + 0.5) * s / 5 + 0.032, 0.02); }

function podium(g: Geo, hi: boolean): void {
  const s = F(XW, ZS, XE, ZS), e = F(XE, ZS, XE, -2701), w = F(XW, ZM, XW, ZS); boxes(g, hi, s, 5, UNDER, 3); boxes(g, hi, w, 10, UNDER, 3, 0.55); boxes(g, hi, e, 10, UNDER, 3, 0.55);
  // north part: the same skin down to the ground
  const n = [F(XE, -2701, -670.8, -2701), F(-670.8, -2701, -670.8, -2744.7), F(-670.8, -2744.7, -709.75, -2744.7), F(-709.75, -2744.7, -709.75, ZM), F(-709.75, ZM, XW, ZM)]; for (const f of n) boxes(g, hi, f, Math.max(1, Math.round(f.len / 6.7)), 0, 4, 0.4);
  g.use(M.concrete); g.cap(shift(ccw([XW, ZS, XE, ZS, XE, -2701, -670.8, -2701, -670.8, -2744.7, -709.75, -2744.7, -709.75, ZM, XW, ZM]), -OX, -OZ), POD - 0.3); g.use(SOFFIT); g.cap(shift(ringRect(XW, ZM, XE, ZS), -OX, -OZ), UNDER + 0.03, false);
  // hall: dark frames, set back behind two rows of pillars; long sides of brick and glass
  const z = ZS - SET, xw = XW + 2.2, xe = XE - 2.2, h = F(xw, z, xe, z), H = UNDER; panes(g, hi, h, 0, h.len, FLOOR, H, 0, 20, L.frameDark, 13, { w: 0.09, out: 0.08 }); g.use(L.bronze); slab(g, h, 0, 3.42, h.len, 3.92, 0, 0.14, 'lr');
  if (hi) { g.use(L.steelWhite); const at = (t: string, u: number, k = 0.22): void => { text(g, h, t, u, 3.56, k, { d: 0.16, weight: 0.12, track: 0.2, center: true }); }; at('252 Bloor Street West', 3.6); at('Ontario Institute for Studies in Education', 11.4, 0.2); at('Institut d\'Etudes Pedagogiques de l\'Ontario', 20.2, 0.2); for (const u of [2.7, 5.7, 14.1]) doors(g, h.sub(0, h.len, FLOOR, 0.1), u - 1.35, u + 1.35, 2.35, 3, { frame: L.frameDark, glass: GL.lobby, pull: L.alu }); }
  for (const f of [F(xw, ZM, xw, z), F(xe, z, xe, -2701)]) { g.use(BRICK); plain(g, f, 0, 1.6); panes(g, hi, f, 0, f.len, 1.6, H, 0, 22, L.frameDark, 77, { w: 0.09 }); } g.use(BRICK); plain(g, F(XW, ZM, xw, ZM), 0, H); plain(g, F(xe, -2701, XE, -2701), 0, H);
  for (let i = 0; i <= 5; i++) { const x = lerp(XW + 1.1, XE - 1.1, i / 5); pillar(g, hi, x, ZS - 1, 0); if (i % 5 === 0) for (let k = 1; k <= 9; k++) pillar(g, hi, x, ZS - 1 - k * 6.75, 0, 0.9); }
  // floor of red brick, steps between low planters
  g.use(BRICK); g.cap(shift(ringRect(XW, z - 0.05, XE, ZS), -OX, -OZ), FLOOR); for (const f of [F(XW, z - 0.05, XW, ZS), F(XE, ZS, XE, z - 0.05), F(XW, ZS, XE, ZS)]) plain(g, f, 0, FLOOR); { const a = F(xw, z - 0.05, XW, z - 0.05), b = F(XE, z - 0.05, xe, z - 0.05); plain(g, a, 0, FLOOR); plain(g, b, 0, FLOOR); }
  for (const [u0, u1] of STEPS) { g.use(BRICK); steps(g, s, u0, u1, 0, 5, FLOOR / 5, 0.36, 0, true); if (hi) rail(g, [s.p(u0 + 0.25, FLOOR, -0.5), s.p(u0 + 0.25, FLOOR, 0), s.p(u0 + 0.25, 0.05, 1.75)], 0.9, { metal: L.alu, bars: 1, every: 1.6, r: 0.022 }); }
  for (const [u0, u1] of TROUGHS) { const a = s.p(u0, 0, 2.15), b = s.p(u1, 0, -0.35), t = 0.18, r = ringRect(a[0], b[2], b[0], a[2]), q = ringRect(a[0] + t, b[2] + t, b[0] - t, a[2] - t); g.use(M.concrete); for (const f of Face.ring(r)) g.quad(f.p(0, 0), f.p(f.len, 0), f.p(f.len - t, 1.15, -t), f.p(t, 1.15, -t)); g.use(M.grass); g.cap(q, 1.15); if (hi) { g.use(M.concrete); for (const f of Face.ring(q)) slab(g, f, 0, 1.15, f.len, 1.25, -0.16, 0); } }
  // letters on the western box, sign of folded metal at its corner
  g.use(ROSE); text(g, s, 'OISE', 0.6, UNDER + 0.75, 1.6, { d: 0.12, depth: hi ? 0.14 : 0, weight: 0.17 }); const q = F(XW - 0.5, -2630.4, XW + 0.62, -2630.1); g.use(L.bronze); for (const f of [q, F(XW + 0.62, -2630.1, XW + 0.5, -2630.9), F(XW + 0.5, -2630.9, XW - 0.5, -2630.4)]) plain(g, f, 0, 4.6); { const k = q.p(q.len, 4.6), b = F(XW + 0.5, -2630.9, XW, -2630.4).p(0, 4.6); g.face3(q.p(0, 4.6), k, b); } if (hi) { g.use(SOFFIT); for (const [i, c] of [...'OISE'].entries()) text(g, q, c, q.len / 2, 3.6 - i * 0.75, 0.6, { center: true, d: 0.025, weight: 0.14 }); }
}
const STEPS: readonly (readonly [number, number])[] = [[1.9, 5.2], [12, 17.4], [21.6, 26.4]], TROUGHS: readonly (readonly [number, number])[] = [[0.1, 1.9], [5.2, 12], [17.4, 21.6], [26.4, 32.5]];

/** A pair of windows that meet at a fin, on their pyramid; u0 to u1, foot v. */
function pair(g: Geo, f: Face, u0: number, u1: number, v: number, seed: number): void {
  const m = (u0 + u1) / 2, s = v + 1.18, t = v + SH - 0.12, B = -0.62, P = (u: number, y: number, d: number): V3 => f.p(u, y, d), a = P(u0, s, B), c = P(m, s, 0), b = P(u1, s, B), lo = -0.34; g.use(litGlass(hash(seed, u0))); g.quad(a, c, P(m, t, 0), P(u0, t, B)); g.use(litGlass(hash(seed + 5, u1))); g.quad(c, b, P(u1, t, B), P(m, t, 0));
  g.use(CAST); g.face3(P(u0, v, lo), c, a); g.face3(P(u1, v, lo), b, c); g.use(DUSK); g.face3(P(u0, v, lo), P(u1, v, lo), c); g.use(CAST); facet(g, null, P(u0, t, B), P(m, t, 0), P(u1, t, B)); g.quad(P(u0, t, B), P(u1, t, B), P(u1, v + SH, lo), P(u0, v + SH, lo)); slab(g, f, m - 0.07, s - 0.1, m + 0.07, t + 0.06, -0.1, 0.2);
}
function tower(g: Geo, hi: boolean): void {
  const R = shift(ccw([-694.2, -2743.5, -694.2, -2700.3, -686.5, -2700.3, -686.5, -2639.9, -663.15, -2639.9, -663.15, -2700.9, -670.8, -2700.9, -670.8, -2743.5]), -OX, -OZ), y0 = POD - 0.3, y1 = y0 + N * SH, pier = 1.5;
  for (const [k, f] of Face.ring(R).entries()) {
    if (f.len < 9) { g.use(RIB); plain(g, f, y0, TOP + 0.3); g.use(L.stoneDark); plain(g, f, y0 + 1, TOP - 2, f.len * 0.42, f.len * 0.58, 0.03); if (hi) { g.use(GROOVE); for (let u = 0.3; u < f.len; u += 0.42) if (Math.abs(u - f.len / 2) > f.len * 0.1) plain(g, f, y0, TOP, u - 0.05, u + 0.05, 0.02); } continue; }
    const n = Math.round((f.len - pier) / 7.35), w = (f.len - pier) / n; for (let i = 0; i <= n; i++) { const a = i * w, b = a + pier; g.use(CAST); slab(g, f, a, y0, b, TOP + 0.55, -0.7, 0.42, 'b'); if (hi) { g.use(DUSK); for (let j = 1; j <= N; j++) plain(g, f, y0 + j * SH - 0.02, y0 + j * SH + 0.02, a, b, 0.445); for (const u of [a + 0.3, b - 0.3]) plain(g, f, y0, TOP + 0.4, u - 0.03, u + 0.03, 0.44); } if (i === n) break;
      const q0 = b, q1 = a + w, m = (q0 + q1) / 2, core = f.len > 50 && i === (k % 2 ? 4 : 3); g.use(CAST); slab(g, f, q0, y1, q1, TOP, -0.7, 0.3, 'lr'); if (hi) { g.use(DUSK); plain(g, f, TOP - 0.62, TOP - 0.54, q0, q1, 0.33); }
      if (core) { g.use(RIB); plain(g, f, y0, y1, q0, q1, 0.1); g.use(L.stoneDark); plain(g, f, y0 + 1, y1 - 1, m - 0.6, m + 0.6, 0.13); if (hi) { g.use(GROOVE); for (let u = q0 + 0.2; u < q1; u += 0.4) if (Math.abs(u - m) > 0.75) plain(g, f, y0, y1, u - 0.05, u + 0.05, 0.12); } continue; }
      if (hi) { for (let j = 0; j < N; j++) { pair(g, f, q0, m - 0.12, y0 + j * SH, i * 7 + j * 3 + k * 11); pair(g, f, m + 0.12, q1, y0 + j * SH, i * 5 + j * 13 + k * 17); } g.use(CAST); slab(g, f, m - 0.12, y0, m + 0.12, y1, -0.7, -0.2, 'tb'); }
      else { g.use(DUSK); plain(g, f, y0, y1, q0, q1, -0.3); for (let j = 0; j < N; j++) { g.use(litGlass(hash(i * 3 + j, k + j * 5))); plain(g, f, y0 + j * SH + 1.2, y0 + (j + 1) * SH - 0.15, q0 + 0.1, q1 - 0.1, -0.24); } }
    }
  }
  g.use(M.concrete); g.cap(R, TOP - 0.2); g.use(L.panelGrey); const p = shift(ccw([-678.7, -2700.85, -678.6, -2682.55, -671.3, -2682.6, -671.3, -2688.7, -664, -2688.75, -664, -2700.85]), -OX, -OZ); g.extrude(p, TOP - 0.2, 52.03, { topMat: M.concrete }); if (hi) { g.use(L.frameDark); for (const f of Face.ring(p)) if (f.len > 6) for (let v = TOP + 0.8; v < 51.4; v += 0.42) plain(g, f, v, v + 0.16, 0.5, f.len - 0.5, 0.03); }
}
function model(hi: boolean): Geo { const g = new Geo(); podium(g, hi); tower(g, hi); return clean(g); }

export const oise: LandmarkDef = {
  id: 'oise', name: 'Ontario Institute for Studies in Education', blurb: 'Teachers of the whole province are trained here, over the platforms of St. George station. The concrete of 1969 is meant to be touched: its ribs are as deep as a finger.', x: OX, z: OZ, yaw: 0,
  clear: [[-710.2, -2745.2, -710, -2698.6, -691.8, -2698.6, -691.4, -2632.8, -657.9, -2632.9, -658.2, -2701.4, -670.3, -2701.4, -670.4, -2745.2]], bare: [ringRect(-692, -2634, -658, -2630)], view: lookFrom(-694, -2611, -680, -2640),
  build(): LandmarkBuild {
    const z = ZS - SET, box = ([a, b]: readonly [number, number]): number[] => ringRect(XW + a, ZS - 0.35, XW + b, ZS + 2.15), at = (i: number): V2 => [lerp(XW + 1.1, XE - 1.1, i / 5), ZS - 1];
    return { geo: model(true), far: model(false), solid: [ccw([XW + 2.2, z, XE - 2.2, z, XE - 2.2, -2701, -670.8, -2701, -670.8, -2744.7, -709.75, -2744.7, -709.75, ZM, XW + 2.2, ZM]), ...TROUGHS.map(box), ...[0, 1, 2, 3, 4, 5].map((i) => { const [x, y] = at(i); return ringRect(x - 0.53, y - 0.53, x + 0.53, y + 0.53); }), ...[0, 5].flatMap((i) => Array.from({ length: 8 }, (_, k) => { const [x, y] = at(i); return ringRect(x - 0.45, y - 0.45 - (k + 1) * 6.75, x + 0.45, y + 0.45 - (k + 1) * 6.75); }))],
      loose: [[XW, -2630.5, 0.6]], lights: [4, 12, 20, 28].map((u) => ({ pos: [XW + u - OX, 5.3, ZS - 2.4 - OZ] as V3, color: [1, 0.88, 0.7] as [number, number, number], intensity: 11, range: 10 })) };
  },
};
