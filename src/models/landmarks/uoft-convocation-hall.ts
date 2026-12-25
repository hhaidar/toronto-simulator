/**
 * Convocation Hall of 1907, after the Sorbonne: a round hall under a shallow copper dome, three round bays in square pavilions, and between them two quarter circles of
 * six Ionic columns each. Dark brick over a banded ground floor, everything that carries rain painted white. x is east, z south, the middle of the dome is C;
 * angles count from the east over the north.
 */
import { Geo, type M4, type V2, type V3 } from '../../core/geo.ts';
import { Face, TAU, band, ccw, circle, clean, column, lerp, lookFrom, rect, reveal, ringCircle, ringRect, sheet, slab, sweep, worldRing } from './kit.ts';
import { lump } from './masonry.ts';
import { GL, L } from './mats.ts';
import { HALL, arcs, bend, mould, oaken, quoins, sashes, strip, type Win } from './uoft-brick.ts';
import type { LandmarkDef } from './types.ts';

const OX = -352, OZ = 819, CX = -5.4, F = Face.from, E = HALL;
/** Wall behind the columns, columns, outer face of what they carry. */
const RW = 20.2, RC = 24.1, RE = 24.7, FLOOR = 0.5, SILL = 0.95, BAND = 3.95, ARCH = 10.55, EAVE = 12.62, LEDGE = 13.6, ATTIC = 16.4;
const COLUMNS = [17.7, 28.62, 39.54, 50.46, 61.38, 72.3], GAPS = [23.16, 34.08, 45, 55.92, 66.84];
const at = (a: number, r: number): [number, number] => [CX + Math.cos((a * Math.PI) / 180) * r, -Math.sin((a * Math.PI) / 180) * r];
/** Flat piece of a round wall, from the angle a to b. */
const piece = (a: number, b: number, r: number): Face => F(...at(a, r), ...at(b, r));
/** What only somebody close by can see. */ let X = new Geo();

/** Middle and radius of the three bays: x, z, r, and the angle they look at. */
const BAYS = [[19.35, 0, 3.75, 0], [-5.4, -24.7, 3.8, 90], [-5.4, 24.7, 3.8, 270]] as const;
const bay = ([x, z, r, a]: (typeof BAYS)[number], d: number, n: number, half = 87): number[] => arcs(x, z, r + d, a - half, a + half, n);
/** Outline of the mouldings that crown the ground floor and the columns: from the west end of the south side round to the west end of the north side. */
const outer = (n: number, bays: boolean): number[] => [-11.4, 18.9, -11.4, 24.9, ...(bays ? bay(BAYS[2], 0, n >> 1) : []), 0.7, 24.9, 0.7, 23.93, ...arcs(CX, 0, RE, -75.6, -14.4, n), 18.53, 6.1, 19.6, 6.1, ...(bays ? bay(BAYS[0], 0, n >> 1) : []), 19.6, -6.1, 18.53, -6.1, ...arcs(CX, 0, RE, 14.4, 75.6, n), 0.7, -23.93, 0.7, -24.9, ...(bays ? bay(BAYS[1], 0, n >> 1) : []), -11.4, -24.9, -11.4, -18.9];
/** Outline of the hall itself, which stands out above the porticos. */
const inner = (n: number): number[] => [0.7, 24.9, 0.7, 19.27, ...arcs(CX, 0, RW, -72, -18, n), 13.85, 6.1, 19.6, 6.1, 19.6, -6.1, 13.85, -6.1, ...arcs(CX, 0, RW, 18, 72, n), 0.7, -19.27, 0.7, -24.9, -11.4, -24.9, -11.4, -19.28, ...arcs(CX, 0, 20.1, 109, 128, n >> 1), -21.3, -15.8, -21.3, -8.9, -26.2, -8.9, -26.2, 8.8, -21.3, 8.8, -21.3, 15.8, ...arcs(CX, 0, 20.1, 232, 251, n >> 1), -11.4, 19.28, -11.4, 24.9];

/** Hood on two brackets over one of the great doors: a stone arch, not half a circle but flatter, blank stone within. */
function hood(g: Geo, hi: boolean, f: Face, u: number, v: number): void {
  const w = 1.5, rise = 0.98, t = 0.26, n = hi ? 12 : 5, d = 0.55, P = (q: number, i: number): V2 => { const R = (w * w + rise * rise) / (2 * rise), a0 = Math.asin(w / R), a = lerp(-a0, a0, i / n), r = R - q; return [u + Math.sin(a) * r, v + rise - R + Math.cos(a) * r]; };
  g.use(E.stone); const fill: V2[] = [[u - w, v - 0.36], [u + w, v - 0.36]]; for (let i = n; i >= 0; i--) fill.push(P(t, i)); sheet(g, f, fill, [], 0.06);
  for (let i = 0; i < n; i++) { const a = P(0, i), b = P(0, i + 1), c = P(t, i + 1), e = P(t, i), q = (p: V2, z: number): V3 => f.p(p[0], p[1], z); g.quad(q(e, d), q(c, d), q(b, d), q(a, d)); g.quad(q(a, d), q(b, d), q(b, 0), q(a, 0)); g.quad(q(e, 0.06), q(c, 0.06), q(c, d), q(e, d)); }
  for (const s of [-1, 1]) { const c = u + s * (w - 0.17), a = Math.min(c - 0.19, c + 0.19); slab(g, f, a - 0.1, v - 0.2, a + 0.48, v + 0.02, 0, d + 0.03); if (hi) { slab(g, f, a, v - 0.55, a + 0.38, v - 0.2, 0, 0.44); slab(g, f, a + 0.03, v - 0.95, a + 0.35, v - 0.55, 0, 0.26); slab(g, f, a + 0.06, v - 1.12, a + 0.32, v - 0.95, 0, 0.13); } else slab(g, f, a, v - 1, a + 0.38, v - 0.2, 0, 0.3); }
}

/** Wall behind the columns: five gaps wide, great doors in the three middle ones, a window over each. s = 1 north, -1 south. */
function behind(g: Geo, hi: boolean, s: 1 | -1): void {
  const from = g.vertexCount; GAPS.forEach((c, i) => {
    const door = i > 0 && i < 4, cuts = [i ? -5.46 : -5.6, -3.4, 3.4, i < 4 ? 5.46 : 5.6]; for (let k = 0; k < 3; k++) {
      const a = c + cuts[k]!, b = c + cuts[k + 1]!, f = s > 0 ? piece(a, b, RW) : piece(-b, -a, RW), m = f.len / 2, w: Win[] = k === 1 ? [{ u: m, w: 0.92, v: 6.45, t: 8.4, panes: [2, 4], hood: i === 0 ? 0 : undefined }] : [], hole = k === 1 && door ? rect(m - 0.95, FLOOR, m + 0.95, 3.5) : undefined;
      sashes(g, X, hi, f, rect(0, BAND + 0.28, f.len, 10.9), w, E.calm, i * 3 + s); g.use(E.buff); sheet(g, f, rect(0, FLOOR, f.len, BAND), hole ? [hole] : []);
      if (hole) { g.use(E.stone); reveal(g, f, hole, 0.05, -0.3); for (const q of [-1, 1]) { const u = m + q * 1.07; slab(g, f, u - 0.12, FLOOR, u + 0.12, 3.5, 0, 0.05, 'b'); } oaken(g, X, hi, f, m - 0.95, m + 0.95, FLOOR, 3.5, -0.3); if (hi) hood(X, true, f, m, 4.32); else hood(g, false, f, m, 4.32); }
      else if (hi) { g.use(E.stone); for (const v of [1.72, 2.45, 3.18]) slab(g, f, 0, v, f.len, v + 0.07, 0, 0.03, 'lr'); slab(g, f, 0, FLOOR, f.len, SILL, 0, 0.07, 'lrb'); }
      if (!door || k !== 1) { g.use(E.stone); slab(g, f, 0, BAND, f.len, BAND + 0.28, 0, 0.12, 'lr'); } else sheet(g.use(E.stone), f, rect(0, BAND, f.len, BAND + 0.28));
    }
  }); bend(g, from, CX, 0);
}

/** Portico: two steps, six columns on square blocks, the ceiling behind them, a lead roof. */
function portico(g: Geo, hi: boolean, s: 1 | -1): void {
  const n = hi ? 22 : 8, A = (r: number): number[] => (s > 0 ? arcs(CX, 0, r, 14.4, 75.6, n) : arcs(CX, 0, r, -75.6, -14.4, n)), wall = s > 0 ? arcs(CX, 0, RW, 17.6, 72.4, n) : arcs(CX, 0, RW, -72.4, -17.6, n), t = new Geo();
  t.use(E.stone); for (const [r, y0, y1] of [[25.35, 0, 0.32], [24.98, 0.32, FLOOR]] as const) sweep(t, A(r), false, [[0, y0], [0, y1]], 0, false); strip(t, A(25.35), 0.32, A(24.98), 0.32); strip(t, A(24.98), FLOOR, wall, FLOOR);
  t.use(E.stone); strip(t, A(RE - 1.2), ARCH, A(RE), ARCH); { const b = A(RE - 1.2), q: number[] = []; for (let i = b.length - 2; i >= 0; i -= 2) q.push(b[i]!, b[i + 1]!); sweep(t, q, false, [[0, ARCH], [0, 10.88]], 0, false); } t.use(E.calm); strip(t, wall, 10.88, A(RE - 1.2), 10.88);
  t.use(E.lead); strip(t, A(RE + 1.08), EAVE, wall, 13.1); g.append(t.smooth(13));
  for (const a of COLUMNS) { const [x, z] = at(s * a, RC); if (hi) { const q = new Geo(); q.use(E.soot); q.box(0, 0.33, 0, 1.56, 0.66, 1.56, 'y'); q.use(E.soot); q.quad([-0.78, 0.66, 0.78], [0.78, 0.66, 0.78], [0.78, 0.66, -0.78], [-0.78, 0.66, -0.78]); q.use(E.shaft); column(q, 0, 0, 0.66, ARCH - FLOOR - 0.62, 0.56, { capital: 'none', segs: 20, plinth: 0.9 }); const fine = new Geo(); volutes(q, fine, ARCH - FLOOR - 0.62, 0.47); const c = Math.cos(((s * a - 90) * Math.PI) / 180), d = Math.sin(((s * a - 90) * Math.PI) / 180); const M: M4 = [c, 0, -d, 0, 0, 1, 0, 0, d, 0, c, 0, x, FLOOR, z, 1]; g.append(q, M); X.append(fine, M); } else { g.use(E.soot); g.box(x, FLOOR + 0.33, z, 1.5, 0.66, 1.5, 'y'); g.use(E.shaft); g.lathe(x, z, [[0.56, FLOOR + 0.66], [0.47, ARCH - 0.6]], 7); g.use(E.soot); g.box(x, ARCH - 0.3, z, 1.35, 0.6, 1.3); } }
  for (const a of [28.6, 61.4]) { const [x, z] = at(s * a, 22.2); X.use(E.iron).cylinder([x, 10.88, z], [x, 10.35, z], 0.15, 0.15, 12); X.use(L.led).disc([x, 10.345, z], [0, -1, 0], 0.11, 10); }
}
/** Ionic capital, 0.62 high on a shaft of radius r, with a scroll at each of its four corners: egg and dart below, a thin slab with hollow sides on top. */
function volutes(g: Geo, x: Geo, y: number, r: number): void {
  g.use(E.soot); g.lathe(0, 0, [[r, y - 0.02], [r * 1.08, y + 0.02], [r * 1.02, y + 0.08], [r * 1.24, y + 0.26], [r * 1.16, y + 0.48]], 16); g.extrude(corners(r * 1.62, r * 0.2, r * 1.2), y + 0.48, y + 0.62, { bottom: true, top: false });
  for (let i = 0; i < 4; i++) { const a = (i + 0.5) * Math.PI * 0.5, c = Math.cos(a), s = Math.sin(a), d = r * 1.5, v = y + 0.27, R = 0.215, w = 0.1, p = (q: number, t: number): V3 => [c * d + s * q * t, v, s * d - c * q * t]; x.use(E.soot); x.cylinder(p(1, -w - 0.03), p(1, w + 0.03), R, R, 14, false); for (const q of [-1, 1]) { const f = q < 0 ? F(c * d - s * w - c, s * d + c * w - s, c * d - s * w + c, s * d + c * w + s) : F(c * d + s * w + c, s * d - c * w + s, c * d + s * w - c, s * d - c * w - s), o = circle(1, v, R, 14); sheet(x, f, o, [], 0); band(x, f, o, circle(1, v, R - 0.045, 14), 0.03); band(x, f, circle(1, v - 0.01, 0.12, 12), circle(1, v - 0.01, 0.08, 12), 0.03); lump(x, f, 1, v, 0, 0.045, 0.045, 0.05, 6); } }
  for (const [a, b] of [[0, 1], [1, 0], [0, -1], [-1, 0]] as const) { const f = F(a * r * 1.1 - b, b * r * 1.1 + a, a * r * 1.1 + b, b * r * 1.1 - a); lump(x, f, 1, y + 0.47, 0, 0.13, 0.1, 0.12, 7); }
}
/** Square with cut corners and sides that swing in. */
const corners = (k: number, e: number, c: number): number[] => [-k, -k + e, -c, 0, -k, k - e, -k + e, k, 0, c, k - e, k, k, k - e, c, 0, k, -k + e, k - e, -k, 0, -c, -k + e, -k];

/** Square front between its corners, with the bay before it. */
function pavilion(g: Geo, hi: boolean, k: number): void {
  const B = BAYS[k]!, [bx, bz, br, ba] = B, n = hi ? 14 : 6, half = k ? 6.05 : 6.1, gap = k ? 3.73 : 3.68, q = k === 0 ? F(19.6, 6.1, 19.6, -6.1) : k === 1 ? F(0.7, -24.9, -11.4, -24.9) : F(-11.4, 24.9, 0.7, 24.9);
  for (const s of [-1, 1]) { const u0 = s < 0 ? 0 : half + gap, u1 = s < 0 ? half - gap : 2 * half; lower(g, hi, q, u0, u1); g.use(E.brick); sheet(g, q, rect(u0, BAND + 0.28, u1, ARCH)); if (hi) quoins(g, q, s < 0 ? 0 : 2 * half - 1.25, s < 0 ? 1.25 : 2 * half, BAND + 0.3, ARCH, 9); }
  // the round bay: five pieces, the window in the middle one, and in the east in both beside it
  const from = g.vertexCount, cut = [-88, -58, -27, -14.2, 14.2, 27, 58, 88]; for (let i = 0; i < 7; i++) { const framed = i > 1 && i < 5, steps = framed ? 1 : 3; for (let j = 0; j < steps; j++) { const p = (t: number): [number, number] => { const a = ((ba + lerp(cut[i]!, cut[i + 1]!, t)) * Math.PI) / 180; return [bx + Math.cos(a) * br, bz - Math.sin(a) * br]; }, f = F(...p(j / steps), ...p((j + 1) / steps)), w: Win[] = i === 3 ? [{ u: f.len / 2, w: 1.62, v: 4.5, t: 7.2, panes: [4, 5], rim: 0, sill: false }, { u: f.len / 2, w: 1.56, v: 8.72, t: 9.92, panes: [4, 3], rim: 0, sill: false }] : []; g.use(E.buff); sheet(g, f, rect(0, SILL, f.len, BAND)); sashes(g, X, hi, f, rect(0, BAND + 0.28, f.len, ARCH), w, framed ? E.stone : E.brick, k * 5 + i); if (hi && i === 3) { g.use(E.sash); const c = f.len / 2; for (const [a, b] of [[4.5, 7.2], [8.72, 9.92]] as const) slab(g, f, c - 0.06, a, c + 0.06, b, -0.2, -0.05, 'tb'); slab(g, f, c - 0.81, 6.35, c + 0.81, 6.47, -0.2, -0.045, 'lr'); } } } bend(g, from, bx, bz, i2(hi));
  { const p = bay(B, 0, n, 88); mould(g, p, false, [[0.13, 0.05], [0.13, SILL - 0.06], [0, SILL]], E.stone); mould(g, p, false, [[0, BAND], [0.13, BAND + 0.03], [0.13, BAND + 0.24], [0, BAND + 0.28]], E.stone); if (hi) { courses((v0, v1) => mould(g, p, false, [[0.036, v0], [0.078, v0 + 0.015], [0.078, v1 - 0.015], [0.036, v1]], E.buff), (v) => mould(g, p, false, [[0.037, v - 0.045], [0.037, v + 0.045]], E.joint)); frame(g, B); } }
  // low wall above the moulding, with its white cap
  const p = bay(B, -0.3, n, 90); mould(g, p, false, [[0, EAVE], [0, 13.35]], E.brick); mould(g, p, false, [[0, 13.35], [0.08, 13.4], [0.1, 13.55], [0.26, 13.62], [0.26, 13.78], [0, 13.86]], E.white); const lid = bay(B, -0.28, n, 90); g.use(E.lead).cap(ccw(lid), 13.85);
}
/** Ground floor in four broad courses with a dark groove between each two. */
const courses = (course: (v0: number, v1: number) => void, groove: (v: number) => void): void => { const V = [SILL, 1.71, 2.46, 3.21, BAND]; for (let i = 0; i < 4; i++) { course(V[i]! + (i ? 0.035 : 0), V[i + 1]! - (i < 3 ? 0.035 : 0)); if (i) groove(V[i]!); } };
/** Ledges of the tall frame of stone round the two windows of a bay: a sill on two brackets, a shelf between the windows, a small hood over the upper one. */
function frame(g: Geo, B: (typeof BAYS)[number]): void {
  for (const [half, P] of [[28, [[0, 8.16], [0.12, 8.2], [0.3, 8.38], [0.36, 8.42], [0.36, 8.54], [0, 8.6]]], [28, [[0.14, 4.02], [0.3, 4.04], [0.3, 4.22], [0, 4.27]]], [15.5, [[0, 10.12], [0.1, 10.14], [0.16, 10.26], [0.16, 10.34], [0, 10.38]]], [17, [[0, 7.42], [0.07, 7.43], [0.07, 7.6], [0, 7.62]]]] as [number, V2[]][]) {
    mould(g, bay(B, 0, 6, half), false, P, E.stone); g.use(E.stone); for (const s of [-1, 1]) { const a = ((B[3] + s * half) * Math.PI) / 180, at = ([d, v]: V2): [number, number, number] => [B[0] + Math.cos(a) * (B[2] + d), v, B[1] - Math.sin(a) * (B[2] + d)]; for (let i = 1; i + 1 < P.length; i++) { g.face3(at(P[0]!), at(P[i]!), at(P[i + 1]!)); g.face3(at(P[0]!), at(P[i + 1]!), at(P[i]!)); } }
  }
  for (const v of [8.16, 4.02]) for (const s of [-1, 1]) { const a = B[3] + s * 21; mould(g, arcs(B[0], B[1], B[2], a - 3, a + 3, 1), false, [[0, v - 0.3], [0.16, v - 0.26], [0.22, v - 0.02], [0.22, v + 0.02]], E.stone); }
}
const i2 = (hi: boolean): number => (hi ? 18 : 30);
/** Banded ground floor of light brick over a stone foot. */
function lower(g: Geo, hi: boolean, f: Face, u0: number, u1: number): void {
  g.use(E.stone); slab(g, f, u0, 0.05, u1, SILL, 0, 0.14, 'b'); g.use(E.buff); sheet(g, f, rect(u0, SILL, u1, BAND)); g.use(E.stone); slab(g, f, u0, BAND, u1, BAND + 0.28, 0, 0.14); if (hi) courses((v0, v1) => { g.use(E.buff); slab(g, f, u0, v0, u1, v1, 0, 0.05); }, (v) => { g.use(E.joint); sheet(g, f, rect(u0, v - 0.04, u1, v + 0.04), [], 0.012); });
}
/** Side of a pavilion under the portico, a single door and a window in it. */
function cheek(g: Geo, hi: boolean, f: Face): void {
  const m = f.len * 0.46, hole = rect(m - 0.55, FLOOR, m + 0.55, 3); g.use(E.buff); sheet(g, f, rect(0, FLOOR, f.len, BAND), [hole]); g.use(E.stone); reveal(g, f, hole, 0.05, -0.22); for (const s of [-1, 1]) slab(g, f, m + s * 0.65 - 0.1, FLOOR, m + s * 0.65 + 0.1, 3, 0, 0.05, 'b'); slab(g, f, m - 0.75, 3, m + 0.75, 3.35, 0, 0.05); slab(g, f, m - 0.95, 3.35, m + 0.95, 3.6, 0, 0.3); slab(g, f, 0, BAND, f.len, BAND + 0.28, 0, 0.12); oaken(g, X, hi, f, m - 0.55, m + 0.55, FLOOR, 3, -0.22, 1);
  sashes(g, X, hi, f, rect(0, BAND + 0.28, f.len, 10.9), [{ u: m, w: 0.92, v: 6.45, t: 8.4, panes: [2, 4] }], E.calm, f.o[0]);
}

/** Square of carved stone with a round window in it: a ring held by scrolls. */
function cartouche(g: Geo, hi: boolean, f: Face, u: number, v: number, open: boolean): void {
  const s = 0.86, r = 0.42; if (!hi) { g.use(E.stone); slab(g, f, u - s, v - s, u + s, v + s, 0, 0.07); if (open) { g.use(GL.dim); sheet(g, f, circle(u, v, r, 6), [], 0.1); } return; }
  const hole = circle(u, v, r, 16); g.use(E.stone); slab(g, f, u - s, v - s, u + s, v + s, 0, 0.05); if (open) { g.use(GL.dim); sheet(g, f, hole, [], 0.056); g.use(E.sash); for (const e of [0, 1]) slab(X, f, u - (e ? 0.02 : r), v - (e ? r : 0.02), u + (e ? 0.02 : r), v + (e ? r : 0.02), 0.056, 0.075, 'lrtb'); }
  X.use(E.stone); band(X, f, circle(u, v, r + 0.17, 16), hole, 0.15); reveal(X, f, hole, 0.15, 0.056); { const o = circle(u, v, r + 0.17, 16); for (let i = 0; i < 16; i++) { const a = o[i]!, b = o[(i + 1) % 16]!; X.quad(f.p(b[0], b[1], 0.15), f.p(a[0], a[1], 0.15), f.p(a[0], a[1], 0.05), f.p(b[0], b[1], 0.05)); } }
  for (const a of [-1, 1]) for (const b of [-1, 1]) { lump(X, f, u + a * 0.64, v + b * 0.62, 0.05, 0.17, 0.17, 0.12, 8); lump(X, f, u + a * 0.36, v + b * 0.72, 0.05, 0.16, 0.08, 0.09, 6); lump(X, f, u + a * 0.74, v + b * 0.3, 0.05, 0.08, 0.16, 0.09, 6); } lump(X, f, u, v + 0.7, 0.05, 0.16, 0.13, 0.13, 7);
}
/** Upper part of the hall, seen above the porticos: a string of white, five round windows between flat strips, a white moulding. */
function attic(g: Geo, hi: boolean): void {
  const n = hi ? 20 : 8, P = inner(n); mould(g, P, true, [[0, 12.3], [0, ATTIC + 0.05]], E.brick); mould(g, P, true, hi ? [[0, LEDGE], [0.06, LEDGE + 0.04], [0.09, LEDGE + 0.16], [0.17, LEDGE + 0.2], [0.17, LEDGE + 0.3], [0, LEDGE + 0.34]] : [[0.1, LEDGE], [0.1, LEDGE + 0.3], [0, LEDGE + 0.34]], E.white);
  mould(g, P, true, hi ? [[0, ATTIC], [0.1, ATTIC + 0.05], [0.12, ATTIC + 0.22], [0.36, ATTIC + 0.3], [0.52, ATTIC + 0.34], [0.52, ATTIC + 0.54], [0.62, ATTIC + 0.68], [0.62, ATTIC + 0.8], [-0.45, ATTIC + 0.86]] : [[0, ATTIC], [0.55, ATTIC + 0.34], [0.62, ATTIC + 0.8], [-0.45, ATTIC + 0.86]], E.white);
  for (const s of [1, -1]) { for (const c of GAPS) { const f = s > 0 ? piece(c - 3, c + 3, RW - 0.02) : piece(-c - 3, -c + 3, RW - 0.02); cartouche(g, hi, f, f.len / 2, 15.08, true); } for (const c of COLUMNS) { const f = piece(s * c - 1.08, s * c + 1.08, RW); g.use(E.brick); slab(g, f, 0, LEDGE + 0.34, f.len, ATTIC - 0.22, -0.02, 0.14, 'b'); g.use(E.white); slab(g, f, -0.04, ATTIC - 0.22, f.len + 0.04, ATTIC + 0.02, -0.02, 0.19, 't'); } }
  for (const f of [F(0.7, -24.9, -11.4, -24.9), F(-11.4, 24.9, 0.7, 24.9), F(19.6, 6.1, 19.6, -6.1)]) for (const u of [1.75, f.len - 1.75]) cartouche(g, hi, f, u, 15.15, false);
  g.use(E.roof); const ring = ccw(inner(n)); g.cap(ring, ATTIC + 0.84, true, [ringCircle(CX, 0, 15.2, 40)]);
  for (const [x, z] of [[-1.5, -20.6], [-9.3, -20.6], [9.8, -11.5], [9.8, 11.5], [-1.5, 20.6], [-9.3, 20.6]] as const) { g.use(E.white); g.lathe(x, z, hi ? [[1.25, ATTIC + 0.84], [1.25, ATTIC + 1.1], [1.1, ATTIC + 1.14], [0.8, ATTIC + 1.36], [0.42, ATTIC + 1.47], [0, ATTIC + 1.5]] : [[1.25, ATTIC + 0.84], [1.2, ATTIC + 1.1], [0, ATTIC + 1.5]], hi ? 18 : 6); }
}
/** Copper dome with standing seams over a dark drum, on its crown a flat cone of glass and lead. */
const DOME: V2[] = [[14.55, 19.78], [13.9, 20.42], [12.9, 21.15], [11.6, 21.92], [10, 22.72], [8.1, 23.52], [6.4, 24.18], [4.95, 24.7]];
function dome(g: Geo, hi: boolean): void {
  const n = hi ? 72 : 20; g.use(E.dark); g.lathe(CX, 0, [[15.35, ATTIC + 0.8], [15.35, 18.5]], n); g.use(E.copper); g.lathe(CX, 0, hi ? [[15.35, 18.42], [15.72, 18.44], [15.76, 18.52], [15.74, 18.66], [15.5, 18.72], [15.42, 19.12], [15.08, 19.18], [15.02, 19.6], [14.72, 19.68], [14.55, 19.78]] : [[15.35, 18.42], [15.75, 18.5], [15.45, 19.1], [14.55, 19.78]], n); g.lathe(CX, 0, hi ? DOME : DOME.filter((_, i) => i % 2 === 0 || i === 7), n);
  g.lathe(CX, 0, [[4.95, 24.7], [5.15, 24.72], [5.15, 24.92], [4.95, 24.98]], hi ? 48 : 12); g.use(E.lead); g.lathe(CX, 0, [[4.95, 24.98], [0.35, 26.42], [0, 26.5]], hi ? 32 : 8); if (!hi) return;
  for (let i = 0; i < 72; i++) { const a = ((i + 0.5) / 72) * TAU, c = Math.cos(a), s = Math.sin(a), e = 0.03; g.use(E.dark); { const p = (r: number, y: number, k: number): V3 => [CX + c * r - s * k, y, -(s * r + c * k)]; g.quad(p(15.46, 17.24, -0.05), p(15.46, 17.24, 0.05), p(15.46, 18.42, 0.05), p(15.46, 18.42, -0.05)); g.quad(p(15.34, 17.24, -0.05), p(15.46, 17.24, -0.05), p(15.46, 18.42, -0.05), p(15.34, 18.42, -0.05)); g.quad(p(15.46, 17.24, 0.05), p(15.34, 17.24, 0.05), p(15.34, 18.42, 0.05), p(15.46, 18.42, 0.05)); g.use(E.copper); for (let k = 0; k + 1 < DOME.length; k++) { const [r0, y0] = DOME[k]!, [r1, y1] = DOME[k + 1]!; g.quad(p(r0, y0 - 0.01, -e), p(r0 + 0.045, y0 + 0.07, 0), p(r1 + 0.03, y1 + 0.075, 0), p(r1, y1 - 0.01, -e)); g.quad(p(r0 + 0.045, y0 + 0.07, 0), p(r0, y0 - 0.01, e), p(r1, y1 - 0.01, e), p(r1 + 0.03, y1 + 0.075, 0)); } } }
  g.use(E.lead); for (let i = 0; i < 24; i++) { const a = (i / 24) * TAU, c = Math.cos(a), s = Math.sin(a), p = (r: number, y: number, k: number): V3 => [CX + c * r - s * k, y, -(s * r + c * k)]; g.quad(p(4.9, 24.97, -0.05), p(4.9, 25.07, 0), p(0.3, 26.52, 0), p(0.3, 26.42, -0.02)); g.quad(p(4.9, 25.07, 0), p(4.9, 24.97, 0.05), p(0.3, 26.42, 0.02), p(0.3, 26.52, 0)); }
}
function bench(x: number, z: number, a: number): void { // black slats on two sled feet, looking away from the wall
  const c = Math.cos(a), s = Math.sin(a), q = new Geo(); q.use(E.iron); for (let i = 0; i < 17; i++) { const u = -0.92 + i * 0.115; q.box(u, 0.44, 0.02, 0.05, 0.02, 0.42); q.box(u, 0.66, -0.225, 0.05, 0.42, 0.02); } for (const u of [-0.9, 0, 0.9]) { q.box(u, 0.215, 0.18, 0.05, 0.43, 0.05); q.box(u, 0.43, -0.23, 0.05, 0.86, 0.05); q.box(u, 0.415, -0.02, 0.05, 0.03, 0.4); } q.box(0, 0.87, -0.225, 1.95, 0.05, 0.05); q.box(0, 0.44, 0.22, 1.95, 0.05, 0.04); X.append(q, [c, 0, s, 0, 0, 1, 0, 0, -s, 0, c, 0, x, FLOOR, z, 1]);
}

function build(hi: boolean): Geo {
  if (hi) X = new Geo(); const g = new Geo(), n = hi ? 22 : 8, full = outer(n, true); for (const s of [1, -1] as const) { behind(g, hi, s); portico(g, hi, s); } for (const k of [0, 1, 2]) pavilion(g, hi, k);
  cheek(g, hi, F(0.7, -19.27, 0.7, -23.93)); cheek(g, hi, F(18.53, -6.1, 13.85, -6.1)); cheek(g, hi, F(13.85, 6.1, 18.53, 6.1)); cheek(g, hi, F(0.7, 23.93, 0.7, 19.27));
  for (const f of [F(0.7, -23.93, 0.7, -24.9), F(19.6, -6.1, 18.53, -6.1), F(18.53, 6.1, 19.6, 6.1), F(0.7, 24.9, 0.7, 23.93)]) { lower(g, hi, f, 0, f.len); g.use(E.brick); sheet(g, f, rect(0, BAND + 0.28, f.len, ARCH)); if (hi) quoins(g, f, 0, f.len, BAND + 0.3, ARCH, 9); }
  for (const f of [F(-11.4, -24.9, -11.4, -18.9), F(-11.4, 18.9, -11.4, 24.9)]) { lower(g, hi, f, 0, f.len); g.use(E.brick); sheet(g, f, rect(0, BAND + 0.28, f.len, ARCH)); }
  // what the columns and the bays carry: two stone fasciae, a frieze, the great white moulding
  mould(g, full, false, hi ? [[-0.12, ARCH], [0, ARCH], [0, 10.82], [0.05, 10.84], [0.05, 11.1], [0.1, 11.13], [0.16, 11.24], [0.16, 11.3], [0, 11.32], [0, 11.96]] : [[-0.12, ARCH], [0, ARCH], [0.05, 11.2], [0, 11.96]], E.stone);
  mould(g, full, false, hi ? [[0, 11.94], [0.12, 11.97], [0.16, 12.06], [0.32, 12.12], [0.86, 12.15], [0.86, 12.34], [0.95, 12.37], [1.08, 12.54], [1.1, EAVE], [-0.34, EAVE + 0.06]] : [[0, 11.94], [0.86, 12.15], [1.1, EAVE], [-0.34, EAVE + 0.06]], E.white);
  attic(g, hi); dome(g, hi);
  // west side, over the roofs of the neighbour, and the chimney
  g.use(E.brick); g.box(-22.3, 18.6, -5.2, 1.5, 6, 1.5, 'y'); g.use(E.stone); g.box(-22.3, 21.5, -5.2, 1.8, 0.35, 1.8, ''); g.use(E.brick); g.box(-22.3, 21.95, -5.2, 1.5, 0.55, 1.5, 'b');
  g.use(E.brick); mould(g, [-11.4, -18.9, ...arcs(CX, 0, 20.1, 110, 127, 4), -21.3, -15.8], false, [[0, 0.1], [0, 12.35]], E.brick); mould(g, [-21.3, 15.8, ...arcs(CX, 0, 20.1, 233, 250, 4), -11.4, 18.9], false, [[0, 0.1], [0, 12.35]], E.brick);
  if (hi) for (const s of [1, -1]) { const [x, z] = at(s * 23.2, 20.8); bench(x, z, ((s * 23.2 + 90) * Math.PI) / 180); }
  mould(g, [-21.3, -15.8, -21.3, -8.9, -26.2, -8.9, -26.2, 8.8, -21.3, 8.8, -21.3, 15.8], false, [[0, 0.1], [0, 12.35]], E.brick);
  return clean(g);
}

const W = worldRing(OX, OZ, 0), B = (x0: number, z0: number, x1: number, z1: number): number[] => W(ringRect(x0, z0, x1, z1));
export const convocationHall: LandmarkDef = {
  id: 'uoft-convocation-hall', name: 'Convocation Hall', blurb: 'Round hall of 1907 under a copper dome, where the university hands out its degrees.', x: OX, z: OZ, yaw: 0,
  clear: [W(ccw([-26.4, 25.2, -11.4, 29.4, 1.4, 29.4, 20, 18, 24.5, 7, 24.5, -7, 20, -18, 1.4, -29.4, -11.4, -29.4, -26.4, -17]))],
  view: lookFrom(-306, 790, -340, 815),
  build() {
    const c: V3 = [1, 0.79, 0.54], down = (s: number, a: number): { pos: V3; color: V3; intensity: number; range: number; dir: V3; cone: number } => { const [x, z] = at(s * a, 22.2); return { pos: [x, 10.2, z], color: c, intensity: 34, range: 16, dir: [0, -1, 0], cone: 1 }; };
    const geo = build(true), fine = clean(X), posts = [1, -1].flatMap((s) => COLUMNS.map((a) => { const [x, z] = at(s * a, RC); return B(x - 0.62, z - 0.62, x + 0.62, z + 0.62); }));
    return { geo, far: build(false), pieces: [{ id: 'uoft-conv-fine', lods: [fine], maxDist: 130, at: [[0, 0, 0, 0]] }], lights: [down(1, 28.6), down(1, 61.4), down(-1, 28.6), down(-1, 61.4)], solid: [W(ccw([...arcs(CX, 0, 20.2, -72, 72, 22), 0.7, -28, -5.4, -28.6, -11.4, -28, -11.4, -19, -21.3, -15.8, -26.2, -8.9, -26.2, 8.8, -21.3, 15.8, -11.4, 19, -11.4, 28, -5.4, 28.6, 0.7, 28])), B(13, -6.1, 19.7, 6.1), W(ccw(ringCircle(19.35, 0, 3.85, 14))), ...posts] };
  },
};

