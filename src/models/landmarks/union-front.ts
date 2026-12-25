/**
 * The front of Union Station on Front Street, after photographs (docs/credits/landmarks.md): the 22 columns on their chamfered blocks, the porch with its tiled vaults, the two ramps that lead
 * down behind the middle columns to the lower doors, the tall copper windows over them, the great copper gates at both ends, the carving of the entablature and the attic with its inscription.
 * Same frame as union-station.ts: x along Front Street, z towards the tracks. `porch` is part of the building; `frontPieces` are drawn only from nearby, or stand in many places.
 */
import { Geo, type V2, type V3 } from '../../core/geo.ts';
import { Face, TAU, arch, archivolt, band, beam, circle, doors, lerp, rect, reveal, ringRect, sheet, slab, sweep } from './kit.ts';
import { letters, lettersWidth } from './letters.ts';
import { lump, modillions } from './masonry.ts';
import { L } from './mats.ts';
import { hall as pane } from './halls.ts';
import { US } from './stone.ts';
import { U, opening, soffit } from './union-mats.ts';
import type { Piece, PropLight } from './types.ts';

/** Middles of the ten columns between the porticoes (both sides), of the four in front of each portico and of the two behind them. */
export const CX = [2.21, 6.63, 11.05, 15.47, 19.89], PX = [25.37, 29.18, 34.36, 38.2], QX = [29.18, 34.36];
export const COLUMNS: [number, number][] = [-1, 1].flatMap((s) => [...CX.map((x): [number, number] => [s * x, -22.4]), ...PX.map((x): [number, number] => [s * x, -24.95]), ...QX.map((x): [number, number] => [s * x, -22.35])]);
/** Wall behind the columns, upper edge of its foot, floor in front of the lower doors, where the ramps begin and end. */
export const BACK = -16.4, FOOT = 1.55, LOW = -1.9, RAMP = { x0: 5.2, x1: 21.6, z: -21.3 } as const;
const GROUND = 0.15, BAYS = [-17.68, -13.26, -8.84, -4.42, 0, 4.42, 8.84, 13.26, 17.68], /** the lower doors, each 2.6 m wide, at the back of a recess */ DOORS = [-4.42, 0, 4.42], ARCH = 31.75;
const TALL = [5.9, 12.25] as const, KEY = [4.86, 5.62] as const, SMALL = [1.75, 4] as const;
/** Height of the ramps at x. */
export const rampY = (x: number): number => { const a = Math.abs(x); return a <= RAMP.x0 ? LOW : a >= RAMP.x1 ? GROUND : lerp(LOW, GROUND, (a - RAMP.x0) / (RAMP.x1 - RAMP.x0)); };

// ---------------------------------------------------------------- columns

/** Block with cut corners. */
const chamfered = (h: number, c: number): number[] => [-h, -h + c, -h, h - c, -h + c, h, h - c, h, h, h - c, h, -h + c, h - c, -h, -h + c, -h];
const shaftR = (y: number): number => 0.8 - 0.13 * Math.pow(Math.max(0, (y - 2.2) / 9.5), 1.7);
/** Tuscan column, its foot at the origin: 0 with the short flutes under the capital, 1 without, 2 from across the square, 3 from afar. */
export function column(lod: number): Geo {
  const g = new Geo(), n = [44, 26, 14, 8][lod]!, near = lod < 2, ring = chamfered(0.93, 0.25), r = shaftR;
  g.use(U.plinth); sweep(g, ring, true, near ? [[0, 0.02], [0, 1.38], [-0.012, 1.42], [-0.05, 1.45], [-0.05, 1.55]] : [[0, 0.02], [0, 1.5], [-0.05, FOOT]]); g.cap(chamfered(0.88, 0.235), FOOT);
  g.use(U.shaft); const foot: V2[] = near ? [[0.865, FOOT], [0.88, 1.58], [0.88, 1.63], [0.865, 1.66], [0.835, 1.67], [0.812, 1.75], [r(1.95), 1.95]] : [[0.86, FOOT], [0.86, 1.66], [r(1.8), 1.8]], ys = near ? [3.6, 5, 6.4, 7.8, 9.2, 10.4, 11.3] : lod === 2 ? [6, 9.4, 11.6] : [11.7];
  g.lathe(0, 0, [...foot, ...ys.map((y): V2 => [r(y), y]), ...(lod === 0 ? [] : [[r(11.7), 11.72] as V2])], n);
  if (lod === 0) { // twenty short flutes, round at their lower ends
    const F = 20, y0 = 11.3, y1 = 11.72; g.surface(F * 6, 5, (u, v) => { const y = lerp(y0, y1, v), t = u * F, q = (t - Math.floor(t)) * 2 - 1, open = Math.max(0, 1 - q * q), deep = 0.05 * Math.sqrt(open) * Math.min(1, Math.max(0, (v - 0.12 - 0.42 * q * q) * 4.5)), a = u * TAU, R = r(y) + 0.012 * v - deep; return [Math.cos(a) * R, y, -Math.sin(a) * R]; }, { uv: (u, v) => [u * 4.2, v * 0.42] });
  }
  const cap: V2[] = near ? [[0.67, 11.72], [0.7, 11.735], [0.7, 11.775], [0.69, 11.79], [0.715, 11.8], [0.8, 11.88], [0.868, 11.98], [0.914, 12.09], [0.936, 12.2], [0.93, 12.27], [0.9, 12.31]] : lod === 2 ? [[0.69, 11.74], [0.86, 11.97], [0.93, 12.2], [0.9, 12.31]] : [[0.69, 11.7], [0.93, 12.26]];
  g.lathe(0, 0, cap, n); if (near) g.bevelBox(0, 12.48, 0, 2.02, 0.34, 2.02, 0.012); else g.box(0, 12.48, 0, 2.02, 0.34, 2.02);
  return g;
}

// ---------------------------------------------------------------- ornament

/** Carved wreath with a ribbon, r from its middle to the middle of the leaves. */
function wreath(g: Geo, f: Face, u: number, v: number, r: number, d: number, plain: boolean): void {
  if (plain) { const o = circle(u, v, r + 0.1, 14), i = circle(u, v, r - 0.09, 14); band(g, f, o, i, d + 0.06); reveal(g, f, i, d + 0.06, d); return; }
  const n = 15; for (const s of [-1, 1]) for (let i = 0; i < n; i++) for (const k of [-1, 1]) { // from the ribbon up on both sides, two leaves abreast
    const a = -Math.PI / 2 + s * (0.16 + (i / n) * (Math.PI - 0.2)), c = Math.cos(a), q = Math.sin(a), t: V2 = [-q * s, c * s], R = r + k * 0.055, P = (along: number, out: number, up: number): V3 => f.p(u + c * (R + out) + t[0] * along, v + q * (R + out) + t[1] * along, d + up);
    const tip = P(0.15, k * 0.05, 0.05), foot = P(-0.05, 0, 0.02), l = P(0.04, 0.05, 0.015), m = P(0.04, -0.05, 0.015), top = P(0.05, 0, 0.085); for (const [x, y, z] of [[foot, l, top], [l, tip, top], [tip, m, top], [m, foot, top]] as const) { if (s > 0) g.face3(x, y, z); else g.face3(y, x, z); }
  }
  for (const s of [-1, 1]) g.quad2(f.p(u + s * 0.02, v - r + 0.03, d + 0.05), f.p(u + s * 0.1, v - r + 0.05, d + 0.05), f.p(u + s * 0.21, v - r - 0.14, d + 0.02), f.p(u + s * 0.12, v - r - 0.13, d + 0.02)); lump(g, f, u, v - r, d + 0.02, 0.07, 0.05, 0.08, 6);
}
/** Row of eggs between darts. */
function eggs(g: Geo, f: Face, u0: number, u1: number, v: number, h: number, d: number, plain = false): void {
  const n = Math.max(1, Math.round((u1 - u0) / (h * 0.98))), w = (u1 - u0) / n; if (plain) { for (let i = 0; i < n; i++) { const u = u0 + (i + 0.5) * w; g.quad(f.p(u - w * 0.3, v - h * 0.42, d + 0.01), f.p(u + w * 0.3, v - h * 0.42, d + 0.01), f.p(u + w * 0.3, v + h * 0.4, d + h * 0.3), f.p(u - w * 0.3, v + h * 0.4, d + h * 0.3)); } return; } for (let i = 0; i < n; i++) { const u = u0 + (i + 0.5) * w; lump(g, f, u, v, d, w * 0.34, h * 0.46, h * 0.3, 6); if (i) { const a = u - w / 2; g.quad(f.p(a - 0.012, v - h * 0.45, d + 0.012), f.p(a + 0.012, v - h * 0.45, d + 0.012), f.p(a + 0.022, v + h * 0.45, d + 0.03), f.p(a - 0.022, v + h * 0.45, d + 0.03)); } }
}
/** One meander, one unit wide and one high: level and upright strips. */
const MEANDER: [number, number, number, number][] = [[0, 0, 1, 0.12], [0, 0.88, 1, 1], [0.08, 0.12, 0.2, 0.72], [0.2, 0.6, 0.62, 0.72], [0.5, 0.36, 0.62, 0.6], [0.36, 0.36, 0.5, 0.48], [0.8, 0.28, 0.92, 0.88], [0.2, 0.24, 0.8, 0.28 - 1e-3]];
/** Greek key in raised strips on any plane: P(u, v, d) as on a face. */
function fret(g: Geo, P: (u: number, v: number, d: number) => V3, u0: number, v0: number, u1: number, v1: number, up: number, plain = false): void {
  const h = v1 - v0, n = Math.max(1, Math.round((u1 - u0) / h)), w = (u1 - u0) / n; for (let i = 0; i < n; i++) for (const [a, b, c, e] of MEANDER) { const x0 = u0 + (i + a) * w, x1 = u0 + (i + c) * w, y0 = v0 + b * h, y1 = v0 + e * h; if (y1 - y0 < 0.01) continue; g.quad(P(x0, y0, up), P(x1, y0, up), P(x1, y1, up), P(x0, y1, up)); if (plain) continue; g.quad(P(x0, y0, 0), P(x1, y0, 0), P(x1, y0, up), P(x0, y0, up)); g.quad(P(x0, y1, up), P(x1, y1, up), P(x1, y1, 0), P(x0, y1, 0)); if (a > 0) g.quad(P(x0, y0, 0), P(x0, y0, up), P(x0, y1, up), P(x0, y1, 0)); if (c < 1) g.quad(P(x1, y0, up), P(x1, y0, 0), P(x1, y1, 0), P(x1, y1, up)); }
}
/** Frame of flat strips, t wide, on a face. */
function frame(g: Geo, f: Face, u0: number, v0: number, u1: number, v1: number, t: number, d0: number, d1: number): void { slab(g, f, u0, v0, u1, v0 + t, d0, d1); slab(g, f, u0, v1 - t, u1, v1, d0, d1); slab(g, f, u0, v0 + t, u0 + t, v1 - t, d0, d1, 'tb'); slab(g, f, u1 - t, v0 + t, u1, v1 - t, d0, d1, 'tb'); }
/** Oval shield in a frame of scrolls. What was carved on it is a railway's cipher, so it stays blank here. */
function cartouche(g: Geo, f: Face, u: number, v: number, w: number, h: number, d: number): void {
  const n = 28, loop = (k: number, q: number): V2[] => Array.from({ length: n }, (_, i) => { const a = (i / n) * TAU; return [u + Math.cos(a) * w * k, v + Math.sin(a) * h * q]; }), o = loop(1, 1), i = loop(0.8, 0.86); band(g, f, o, i, d + 0.12); reveal(g, f, i, d + 0.12, d + 0.03); for (let k = 0; k < n; k++) { const a = o[k]!, b = o[(k + 1) % n]!; g.quad(f.p(b[0], b[1], d + 0.12), f.p(a[0], a[1], d + 0.12), f.p(a[0], a[1], d), f.p(b[0], b[1], d)); } lump(g, f, u, v, d + 0.02, w * 0.76, h * 0.8, 0.12, 20);
  for (const s of [-1, 1]) { lump(g, f, u + s * w * 0.62, v + h * 0.98, d + 0.04, 0.13, 0.1, 0.1, 8); lump(g, f, u + s * w * 0.5, v - h * 1.0, d + 0.04, 0.11, 0.09, 0.1, 8); } lump(g, f, u, v + h * 1.06, d + 0.04, 0.16, 0.13, 0.13, 8);
}

// ---------------------------------------------------------------- the porch

const back = (): Face => Face.from(40.3, BACK, -40.3, BACK), at = (x: number): number => 40.3 - x;
const gate = (hi: boolean): V2[][] => [-ARCH, ARCH].map((x) => opening(at(x), GROUND, 7.6, 3.1, hi, 24, 8));

/** Tiled vault over one bay between z0 (street) and z1 (wall), sprung at y, `rise` high in the middle. */
function vault(g: Geo, x0: number, x1: number, z0: number, z1: number, y: number, rise: number, hi: boolean): void {
  const f = (u: number, v: number): V3 => { const a = u * 2 - 1, b = v * 2 - 1; return [lerp(x0, x1, u), y + rise * Math.sqrt(Math.max(0, 1 - b * b * 0.98)) + rise * 0.28 * (1 - a * a), lerp(z0, z1, v)]; }; g.surface(hi ? 6 : 2, hi ? 10 : 4, f, { uv: (u, v) => [lerp(x0, x1, u), lerp(z0, z1, v) * 1.1] });
}

/** Opening in the pavement behind the middle columns, where the ramps go down, with the recesses of the lower doors. */
export const PIT = [-RAMP.x1, RAMP.z, RAMP.x1, RAMP.z, RAMP.x1, BACK - 0.12, ...[...DOORS].reverse().flatMap((x) => [x + 1.3, BACK - 0.12, x + 1.3, BACK + 0.38, x - 1.3, BACK + 0.38, x - 1.3, BACK - 0.12]), -RAMP.x1, BACK - 0.12];

/** Building behind the columns. The far model has a plain wall with windows and gates, and no ramps. */
export function porch(g: Geo, hi: boolean): void {
  const f = back(), tall = BAYS.map((x) => rect(at(x) - 1.35, TALL[0], at(x) + 1.35, TALL[1])), small = BAYS.map((x) => rect(at(x) - 0.62, SMALL[0], at(x) + 0.62, SMALL[1])), gates = gate(hi), D = 0.42;
  g.use(U.stone); sheet(g, f, rect(0, hi ? FOOT : GROUND - 0.05, 80.6, 13.9), hi ? [...tall, ...small, ...[-ARCH, ARCH].map((x) => arch(at(x) - 3.1, FOOT, at(x) + 3.1, 7.6, 3.1, 24))] : gates);
  if (!hi) { g.use(pane('unionUpper')); for (const l of tall) sheet(g, f, l, [], 0.12); return; }
  // ---- tall windows: three lights, three times three panes; under each a panel with a key pattern and a small window behind a grille
  for (const [i, l] of tall.entries()) { const [u0, u1] = [l[0]![0], l[1]![0]]; g.use(U.smooth); reveal(g, f, l, 0, -D); g.use(pane('unionUpper')); sheet(g, f, l, [], -D); g.use(U.verdigris); frame(g, f, u0, TALL[0], u1, TALL[1], 0.1, -D, -D + 0.13); for (const k of [1, 2]) { const u = lerp(u0, u1, k / 3); slab(g, f, u - 0.05, TALL[0] + 0.1, u + 0.05, TALL[1] - 0.1, -D, -D + 0.11, 'tb'); } for (const k of [1, 2]) { const v = lerp(TALL[0], TALL[1], k / 3); slab(g, f, u0 + 0.1, v - 0.06, u1 - 0.1, v + 0.06, -D, -D + 0.12, 'lr'); }
    g.use(U.smooth); slab(g, f, u0 - 0.12, TALL[0] - 0.17, u1 + 0.12, TALL[0], 0, 0.13, ''); const s = small[i]!, [a, b] = [s[0]![0], s[1]![0]]; reveal(g, f, s, 0, -0.32); g.use(pane('unionUpper')); sheet(g, f, s, [], -0.32); g.use(U.verdigris); frame(g, f, a, SMALL[0], b, SMALL[1], 0.07, -0.32, -0.22); slab(g, f, (a + b) / 2 - 0.03, SMALL[0], (a + b) / 2 + 0.03, SMALL[1], -0.32, -0.23, 'tb'); slab(g, f, a, 2.95, b, 3.02, -0.32, -0.23, 'lr'); }
  // ---- pilasters between them, a band above
  g.use(U.smooth); for (const x of [-19.89, ...BAYS.map((b) => b + 2.21)]) { const u = at(x); slab(g, f, u - 0.5, FOOT, u + 0.5, 12.3, 0, 0.2, 'tb'); slab(g, f, u - 0.56, FOOT, u + 0.56, FOOT + 0.34, 0, 0.26, 'b'); slab(g, f, u - 0.56, 12.3, u + 0.56, 12.42, 0, 0.26, ''); slab(g, f, u - 0.6, 12.42, u + 0.6, 12.66, 0, 0.31, 't'); }
  slab(g, f, 0, 12.66, 80.6, 12.95, 0, 0.3, 'lr');
  // ---- its foot and the ramps
  const w = (x: number): number => RAMP.x1 - x, deep = LOW - 0.02, holes = DOORS.map((x) => rect(w(x) - 1.3, LOW, w(x) + 1.3, 0.55));
  /** The opening of a door in this wall. The outer two reach a little way up the ramps and have to stay above the lower edge of the wall there, or it closes over them. */
  const gap = (h: V2[]): V2[] => { const [a, b, c, d] = h as [V2, V2, V2, V2], sill = (u: number): V2 => [u, rampY(RAMP.x1 - u) - 0.005], bends = [w(RAMP.x0), w(-RAMP.x0)].filter((u) => u > a[0] && u < b[0]); return [sill(a[0]), ...bends.map(sill), sill(b[0]), c, d]; };
  const foot = Face.from(RAMP.x1, BACK - 0.12, -RAMP.x1, BACK - 0.12); g.use(U.base); sheet(g, foot, [[0, GROUND - 0.03], [w(RAMP.x0), deep], [w(-RAMP.x0), deep], [2 * RAMP.x1, GROUND - 0.03], [2 * RAMP.x1, FOOT], [0, FOOT]], holes.map(gap));
  for (const s of [-1, 1]) { const q = s > 0 ? Face.from(ARCH - 3.1, BACK - 0.12, RAMP.x1, BACK - 0.12) : Face.from(-RAMP.x1, BACK - 0.12, -ARCH + 3.1, BACK - 0.12), o = s > 0 ? Face.from(40.3, BACK - 0.12, ARCH + 3.1, BACK - 0.12) : Face.from(-ARCH - 3.1, BACK - 0.12, -40.3, BACK - 0.12); for (const k of [q, o]) { sheet(g, k, rect(0, 0.05, k.len, FOOT)); g.quad(k.p(0, FOOT), k.p(k.len, FOOT), k.p(k.len, FOOT, -0.12), k.p(0, FOOT, -0.12)); } } g.quad(foot.p(0, FOOT), foot.p(foot.len, FOOT), foot.p(foot.len, FOOT, -0.12), foot.p(0, FOOT, -0.12));
  g.use(U.base); for (const h of holes) { reveal(g, foot, h, 0, -0.5, true); g.use(U.paving); g.quad(foot.p(h[0]![0], LOW, 0), foot.p(h[1]![0], LOW, 0), foot.p(h[1]![0], LOW, -0.5), foot.p(h[0]![0], LOW, -0.5)); g.use(U.bronze); doors(g, foot.sub(h[0]![0], h[1]![0], LOW, -0.45), 0, 2.6, 2.45, 2, { frame: U.bronze, glass: pane('unionLow'), pull: L.brass, lite: true }); g.use(U.base); }
  const N = Face.from(-RAMP.x1, RAMP.z, RAMP.x1, RAMP.z); g.use(U.base); sheet(g, N, [[0, GROUND - 0.03], [RAMP.x1 - RAMP.x0, deep], [RAMP.x1 + RAMP.x0, deep], [2 * RAMP.x1, GROUND - 0.03], [2 * RAMP.x1, GROUND], [0, GROUND]].map(([u, v]): V2 => [u!, v!]));
  g.use(U.paving); const z0 = RAMP.z, z1 = BACK - 0.12; for (const [a, b] of [[-RAMP.x1, -RAMP.x0], [-RAMP.x0, RAMP.x0], [RAMP.x0, RAMP.x1]] as const) g.quad([a, rampY(a), z1], [b, rampY(b), z1], [b, rampY(b), z0], [a, rampY(a), z0], [[a, z1], [b, z1], [b, z0], [a, z0]]);
  // ---- soffits of the entablature, vaults
  const down = (x0: number, za: number, x1: number, zb: number, y: number): void => { g.quad([x0, y, za], [x1, y, za], [x1, y, zb], [x0, y, zb]); }, lintel = (x0: number, x1: number, za: number, zb: number): void => { down(x0, za, x1, zb, US.top); g.quad([x0, US.top, zb], [x1, US.top, zb], [x1, 13.85, zb], [x0, 13.85, zb]); };
  g.use(U.smooth); lintel(-23.7, 23.7, -23.3, -21.3); for (const s of [-1, 1]) { const a = Math.min(s * 23.7, s * 39.6), b = Math.max(s * 23.7, s * 39.6); lintel(a, b, -25.9, -23.9); lintel(a, b, -23.3, -21.3); g.quad([b, US.top, -23.3], [a, US.top, -23.3], [a, 13.1, -23.3], [b, 13.1, -23.3]); g.use(U.soffit); down(a, -23.9, b, -23.3, 13.1); g.use(U.smooth); }
  g.use(U.tile); down(-40.2, -23.2, 40.2, BACK, 13.8); // closes the ceiling: past the steep foot of a beam one would see the sky
  for (const x of BAYS) vault(g, x - 2.05, x + 2.05, -21.3, BACK - 0.28, 12.92, 0.62, true); for (const s of [-1, 1]) for (const [a, b] of [[20.13, 22.6], [23.9, 28.95], [29.4, 34.1], [34.6, 39.6]] as const) vault(g, Math.min(s * a, s * b), Math.max(s * a, s * b), -21.3, BACK - 0.28, 12.92, 0.62, true);
  g.use(U.smooth); for (const x of [-19.89, ...BAYS.map((b) => b + 2.21), ...[-1, 1].flatMap((s) => [s * 23.1, s * 29.18, s * 34.36, s * 39.9])]) { const h = Math.abs(x) > 22.5 && Math.abs(x) < 23.5 ? 0.85 : 0.24, n = 8; for (let i = 0; i < n; i++) { const Z = (t: number): number => lerp(-21.3, BACK, t / n), Y = (t: number): number => { const b = (t / n) * 2 - 1; return 12.82 + 0.6 * Math.sqrt(Math.max(0, 1 - b * b * 0.98)); }; g.quad([x - h, Y(i), Z(i)], [x + h, Y(i), Z(i)], [x + h, Y(i + 1), Z(i + 1)], [x - h, Y(i + 1), Z(i + 1)]); for (const e of [-1, 1]) { const X = x + e * h, p: V3[] = [[X, Y(i), Z(i)], [X, Y(i + 1), Z(i + 1)], [X, Y(i + 1) + 0.24, Z(i + 1)], [X, Y(i) + 0.24, Z(i)]]; if (e < 0) p.reverse(); g.quad(p[0]!, p[1]!, p[2]!, p[3]!); } } }
  // ---- piers: the outer ones close against the wings, the inner ones stand free
  for (const s of [-1, 1]) { const R = (a: number, b: number, z0: number, z1: number): number[] => ringRect(Math.min(s * a, s * b), z0, Math.max(s * a, s * b), z1); for (const r of [R(37.1, 40.3, -23.4, BACK), R(22.9, 26.1, -23.4, -21.2), R(22.9, 26.1, -18.4, BACK)]) { g.use(U.stone); g.extrude(r, FOOT, 13.1, { top: false }); g.use(U.plinth); sweep(g, r, true, [[0.07, 0.02], [0.07, 1.42], [0.03, 1.47], [0, FOOT]]); g.use(U.smooth); sweep(g, r, true, [[0, 11.7], [0.05, 11.72], [0.05, 11.82], [0, 11.84]]); sweep(g, r, true, [[0, 12.05], [0.05, 12.09], [0.12, 12.25], [0.14, 12.3], [0.14, 12.63], [0, US.top]]); } }
  // ---- gates: stone arch, copper frame with eleven lights, doors
  for (const [k, l] of gates.entries()) { const uc = at(k ? ARCH : -ARCH), u0 = uc - 3.1, u1 = uc + 3.1, d = -1.1; g.use(U.smooth); soffit(g, f, l, 0.12, d, uc, 7.6); archivolt(g, f, uc, 7.6, 3.1, 0.62, 0.07, 24, 7.6, true); archivolt(g, f, uc, 7.6, 3.6, 0.16, 0.13, 24, 7.6, true); for (const e of [-1, 1]) { const a = uc + e * 3.1, b = uc + e * 3.95; slab(g, f, Math.min(a, b), 7.2, Math.max(a, b), 7.62, 0, 0.16); slab(g, f, Math.min(a, b) - (e < 0 ? 0.05 : 0), 7.46, Math.max(a, b) + (e > 0 ? 0.05 : 0), 7.62, 0, 0.21); }
    g.use(U.verdigris); const o = arch(u0, 4.35, u1, 7.6, 3.1, 24), top = (u: number): number => 7.6 + Math.sqrt(Math.max(0, 3.1 ** 2 - (u - uc) ** 2)); band(g, f, o, arch(u0 + 0.13, 4.45, u1 - 0.13, 7.6, 2.97, 24), d + 0.2);
    for (let i = 1; i < 11; i++) { const u = lerp(u0, u1, i / 11), h = i === 3 || i === 8 ? 0.075 : 0.045; slab(g, f, u - h, 4.35, u + h, top(u), d, d + (h > 0.06 ? 0.22 : 0.17), 'tb'); } for (const v of [5.82, 7.02, 8.22, 9.4]) { const h = Math.sqrt(Math.max(0, 3.1 ** 2 - Math.max(0, v - 7.6) ** 2)); slab(g, f, uc - h, v - 0.075, uc + h, v + 0.075, d, d + 0.2, 'lr'); slab(g, f, uc - h, v - 0.02, uc + h, v + 0.02, d, d + 0.24, 'lr'); }
    // transom over the doors: soffit with lamps, frieze, cornice
    slab(g, f, u0, 2.86, u1, 3.02, d, d + 0.62, 'lr'); slab(g, f, u0, 3.02, u1, 3.68, d, d + 0.5, 'lrb'); slab(g, f, u0, 3.68, u1, 3.9, d, d + 0.55, 'lr'); slab(g, f, u0, 3.9, u1, 4.28, d, d + 0.36, 'lrb'); slab(g, f, u0, 4.28, u1, 4.4, d, d + 0.44, 'lr');
  }
}

/** Entablature and attic over the columns, as far as they belong to the building itself. */
export function attic(g: Geo): void {
  const f = Face.from(24.25, -22.75, -24.25, -22.75), D = 0.05; g.use(U.smooth); // the field with the inscription lies between two shields
  slab(g, f, 0, 15.6, f.len, 16.12, 0, 0.16, 'lrb'); slab(g, f, 0, 19.02, f.len, 19.2, 0, 0.1, 'lrt'); for (const u of [4.35, f.len - 4.35]) { frame(g, f, u - 0.95, 16.3, u + 0.95, 18.86, 0.09, 0, D); frame(g, f, u - 0.68, 16.56, u + 0.68, 18.6, 0.05, 0, 0.03); } for (const u of [5.6, f.len - 5.6]) slab(g, f, u - 0.03, 16.12, u + 0.03, 19.02, 0, D, 'tb');
  for (const s of [-1, 1]) { const q = Face.from(s > 0 ? 39.05 : -24.25, -25.35, s > 0 ? 24.25 : -39.05, -25.35), us = PX.map((x) => (s > 0 ? 39.05 - x : x - 24.25)).sort((a, b) => a - b); slab(g, q, 0, 15.6, q.len, 16.12, 0, 0.14, 'lrb'); slab(g, q, 0, 19.02, q.len, 19.2, 0, 0.1, 'lrt'); for (const u of us) slab(g, q, Math.max(0, u - 0.62), 16.12, Math.min(q.len, u + 0.62), 19.02, 0, 0.09, 'tb'); for (let i = 0; i < 3; i++) frame(g, q, us[i]! + 0.78, 16.32, us[i + 1]! - 0.78, 18.84, 0.07, 0, 0.035);
    for (const x of PX) { g.box(s * x, 15.79, -25.85, 1.5, 0.3, 0.9, 'y'); g.box(s * x, 15.97, -25.85, 1.62, 0.09, 1.02); } }
}

// ---------------------------------------------------------------- what is only drawn from nearby

/** `plain`: metres from where on a flatter version does, which `make` is asked for by its second argument. */
function section(id: string, x0: number, x1: number, cz: number, plain: number, maxDist: number, make: (g: Geo, plain: boolean) => void): Piece { const cx = (x0 + x1) / 2, lods = (plain ? [false, true] : [false]).map((l) => { const g = new Geo(); make(g, l); for (let i = 0, P = g.pos; i < P.length; i += 3) { P[i]! -= cx; P[i + 2]! -= cz; } return g; }); return { id, lods, ...(plain ? { lodDist: [plain] } : {}), maxDist, at: [[cx, 0, cz, 0]] }; }

/** Carving of the entablature and the attic: wreaths over the columns, eggs under the cornice, teeth under the cornice of the attic, keys on the soffits. */
function carving(s: -1 | 0 | 1): Piece {
  const [a, b] = s ? [Math.min(s * 23.7, s * 39.6), Math.max(s * 23.7, s * 39.6)] : [-23.7, 23.7], z = s ? -25.9 : -23.3, f = Face.from(b, z, a, z), us = s ? PX.map((x) => b - s * x) : [...CX, ...CX.map((x) => -x)].map((x) => b - x);
  return section(`union.carving.${s}`, a, b, z, 42, 170, (g, plain) => {
    g.use(U.smooth); for (const u of us) wreath(g, f, u, 14.13, 0.36, 0.005, plain); eggs(g, f, 0.05, f.len - 0.05, 14.79, 0.2, 0.1, plain); if (s) for (const q of [Face.from(a, -23.3, a, -25.9), Face.from(b, -25.9, b, -23.3)]) eggs(g, q, 0.05, q.len - 0.05, 14.79, 0.2, 0.1, plain);
    const t = Face.from(s ? (s > 0 ? 39.05 : -24.25) : 24.25, s ? -25.35 : -22.75, s ? (s > 0 ? 24.25 : -39.05) : -24.25, s ? -25.35 : -22.75), A = t.p(0, 0), B = t.p(t.len, 0); modillions(g, [A[0], A[2], B[0], B[2]], false, US.attic - 1.02, 0.02, 0.13, 0.2, 0.13, 0.235);
    // keys between the columns, seen from below: u to the west, v to the street
    const xs = s ? PX.map((x) => s * x).sort((p, q) => p - q) : [...CX.map((x) => -x), ...CX].sort((p, q) => p - q), zs = s ? [-24.95, -22.35] : [-22.4]; for (const zc of zs) { const row = zc === -22.35 ? QX.map((x) => s * x).sort((p, q) => p - q) : xs; for (let i = 0; i + 1 < row.length; i++) { const x0 = row[i]! + 1.12, x1 = row[i + 1]! - 1.12, P = (u: number, v: number, d: number): V3 => [x1 - u, US.top - 0.004 - d, zc + 0.5 - v]; if (x1 - x0 < 0.8) continue; g.use(U.fret); g.quad(P(0, 0, 0), P(x1 - x0, 0, 0), P(x1 - x0, 1, 0), P(0, 1, 0)); g.use(U.smooth); fret(g, P, 0.09, 0.09, x1 - x0 - 0.09, 0.91, 0.03, plain); for (const [u0, v0, u1, v1] of [[0, 0, x1 - x0, 0.05], [0, 0.95, x1 - x0, 1]] as const) g.quad(P(u0, v0, 0.034), P(u1, v0, 0.034), P(u1, v1, 0.034), P(u0, v1, 0.034)); } }
    if (!s) {
      cartouche(g, t, 1.95, 17.55, 0.62, 1.02, 0.02); cartouche(g, t, t.len - 1.95, 17.55, 0.62, 1.02, 0.02);
      const o = { face: U.carve, d: 0.012, center: true, tol: plain ? 0.04 : 0.012 }, m = t.len / 2, line = (w: string, u: number, v: number, h: number, wide: number): void => { const n = [...w].length - 1, W = lettersWidth('roman', w, h); letters(g, t, 'roman', w, u, v, h, { ...o, track: Math.max(0, (wide - W) / (n * h)) }); };
      line('UNION · STATION', m, 17.92, 0.84, 22); line('ERECTED · BY · THE · TORONTO · TERMINALS · RAILWAY · COMPANY', m, 17.22, 0.43, 22); line('ANNO · DOMINI · MCMXIX', m, 16.44, 0.5, 17.4); for (const e of [-1, 1]) { const u = m + e * 10.7; g.use(U.carve); band(g, t, rect(u - 0.24, 16.46, u + 0.24, 16.94), rect(u - 0.16, 16.54, u + 0.16, 16.86), 0.012); }
      for (const [i, w] of ['CANADIAN', 'PACIFIC', 'RAILWAY'].entries()) line(w, m - 15.1, 18.12 - i * 0.78, 0.5, [4.4, 3.4, 4.3][i]!); for (const [i, w] of ['GRAND', 'TRUNK', 'RAILWAY'].entries()) line(w, m + 15.1, 18.12 - i * 0.78, 0.5, [3.6, 3.3, 4.3][i]!);
    }
  });
}
/** Balusters, scrolls and garlands of the great gates, lamps under their transom, the globe before the arch. */
function gateWork(s: -1 | 1): Piece {
  return section(`union.gate.${s}`, s * ARCH - 3.1, s * ARCH + 3.1, BACK, 24, 75, (g, plain) => {
    const f = back(), uc = at(s * ARCH), u0 = uc - 3.1, u1 = uc + 3.1, d = -1.1; g.use(U.verdigris);
    for (let i = 0; i < 11; i++) { const a = lerp(u0, u1, i / 11) + 0.05, b = lerp(u0, u1, (i + 1) / 11) - 0.05; for (const k of [0.25, 0.5, 0.75]) { const u = lerp(a, b, k), p = f.p(u, 0, d + 0.1); if (plain) { g.quad(f.p(u - 0.02, 4.42, d + 0.1), f.p(u + 0.02, 4.42, d + 0.1), f.p(u + 0.02, 5.75, d + 0.1), f.p(u - 0.02, 5.75, d + 0.1)); continue; } g.lathe(p[0], p[2], [[0.03, 4.42], [0.03, 4.56], [0.012, 4.6], [0.02, 4.72], [0.013, 4.8], [0.02, 5.0], [0.011, 5.16], [0.024, 5.2], [0.011, 5.24], [0.02, 5.45], [0.012, 5.6], [0.026, 5.66], [0.026, 5.75]], 6); } const m = (a + b) / 2; for (const [v0, v1] of [[5.9, 6.94], [7.1, 8.14], [8.3, 9.32], [9.48, 10.6]] as const) { const t = 7.6 + Math.sqrt(Math.max(0, 3.0 ** 2 - (m - uc) ** 2)); if (t > v0 + 0.2) slab(g, f, m - 0.018, v0, m + 0.018, Math.min(t, v1), d, d + 0.1, 'tb'); } }
    // leaves and urns between little posts
    if (!plain) for (let i = 0; i < 8; i++) { const a = lerp(u0, u1, i / 8), b = lerp(u0, u1, (i + 1) / 8), m = (a + b) / 2, D = d + 0.36; slab(g, f, a - 0.02, 3.92, a + 0.02, 4.26, D, D + 0.035, 'tb'); lump(g, f, m, 4.06, D, 0.075, 0.1, 0.06, 8); lump(g, f, m, 4.2, D, 0.05, 0.035, 0.05, 6); for (const e of [-1, 1]) { band(g, f, circle(m + e * 0.2, 4.02, 0.075, 10), circle(m + e * 0.2, 4.02, 0.04, 10), D + 0.03); lump(g, f, m + e * 0.2, 4.02, D, 0.028, 0.028, 0.04, 6); lump(g, f, m + e * 0.29, 4.14, D, 0.05, 0.075, 0.04, 6); lump(g, f, m + e * 0.12, 4.1, D, 0.03, 0.07, 0.035, 6); lump(g, f, m + e * 0.33, 4.0, D, 0.035, 0.05, 0.03, 6); } }
    // garlands: five panels, three to a panel
    for (let i = 0; i < 5; i++) { const a = lerp(u0, u1, i / 5) + 0.05, b = lerp(u0, u1, (i + 1) / 5) - 0.05, D = d + 0.5; frame(g, f, a, 3.07, b, 3.64, 0.028, D, D + 0.025); if (!plain) for (let k = 0; k < 3; k++) { const u = lerp(a + 0.05, b - 0.05, (k + 0.5) / 3), v = 3.45, w = (b - a - 0.1) / 3; band(g, f, circle(u, v, 0.09, 12), circle(u, v, 0.062, 12), D + 0.03); reveal(g, f, circle(u, v, 0.062, 12), D + 0.03, D); lump(g, f, u, v, D, 0.024, 0.024, 0.03, 6); for (let j = -3; j <= 3; j++) { const t = j / 3; lump(g, f, u + t * w * 0.42, 3.2 + 0.15 * t * t, D, 0.036, 0.034 - 0.01 * Math.abs(t), 0.035, 5); } lump(g, f, u + w / 2, 3.42, D, 0.02, 0.07, 0.02, 5); } }
    eggs(g, f, u0 + 0.02, u1 - 0.02, 3.95, 0.07, d + 0.36, plain); g.use(U.globe); for (let i = 0; i < 5; i++) { const u = lerp(u0, u1, (i + 0.5) / 5), a = f.p(u - 0.2, 2.856, d + 0.44), b = f.p(u + 0.2, 2.856, d + 0.28); g.quad([Math.min(a[0], b[0]), 2.856, Math.min(a[2], b[2])], [Math.max(a[0], b[0]), 2.856, Math.min(a[2], b[2])], [Math.max(a[0], b[0]), 2.856, Math.max(a[2], b[2])], [Math.min(a[0], b[0]), 2.856, Math.max(a[2], b[2])]); }
  });
}
/** Globe lamp on its chain, the middle of the globe at the origin. */
function globe(lod: number): Geo { const g = new Geo(); g.use(U.globe); g.ellipsoid([0, 0, 0], [0.33, 0.33, 0.33], lod ? 8 : 20, lod ? 5 : 12); g.use(U.bronze); g.lathe(0, 0, [[0.14, 0.28], [0.17, 0.33], [0.12, 0.44], [0.03, 0.5], [0.018, 0.56], [0.018, 3.2]], lod ? 5 : 10); return g; }
/** Lamp on a pilaster: a copper box with a hood that throws its light down the wall. Its back is at z = 0. */
function wallLamp(lod: number): Geo { const g = new Geo(); g.use(U.verdigris); g.box(0, 0, 0.06, 0.2, 0.3, 0.12); g.box(0, 0.04, 0.26, 0.4, 0.26, 0.32, 'Y'); g.box(0, 0.19, 0.27, 0.46, 0.05, 0.4); if (!lod) { g.box(0, -0.07, 0.43, 0.42, 0.03, 0.02); for (const s of [-1, 1]) g.box(s * 0.2, 0.04, 0.43, 0.03, 0.24, 0.02); } g.use(U.globe); g.box(0, 0.02, 0.42, 0.34, 0.16, 0.01); g.quad([-0.17, -0.092, 0.12], [0.17, -0.092, 0.12], [0.17, -0.092, 0.4], [-0.17, -0.092, 0.4]); return g; }
/** Railing between two column blocks, 2.56 m wide: crossed bars in a frame. */
function railing(w: number, lod: number): Geo {
  const g = new Geo(), h = 1.07, lo = GROUND + 0.1, n = Math.round(w / 0.62); g.use(U.verdigrisDark); const bar = (a: V3, b: V3, t: number): void => { beam(g, a, b, t, t, Math.abs(b[1] - a[1]) > 0.9 * Math.hypot(b[0] - a[0], b[2] - a[2]) ? [0, 0, 1] : [0, 1, 0], false); }; for (const y of [lo, GROUND + h]) bar([-w / 2, y, 0], [w / 2, y, 0], 0.05); if (lod < 2) bar([-w / 2, GROUND + h - 0.14, 0], [w / 2, GROUND + h - 0.14, 0], 0.025);
  for (let i = 0; i <= n; i++) { const x = lerp(-w / 2 + 0.02, w / 2 - 0.02, i / n); bar([x, GROUND - 0.02, 0], [x, GROUND + h, 0], 0.035); if (i < n && lod < 2) { const q = lerp(-w / 2 + 0.02, w / 2 - 0.02, (i + 1) / n), t = GROUND + h - 0.14; bar([x, lo, 0], [q, t, 0], 0.02); bar([x, t, 0], [q, lo, 0], 0.02); if (!lod) { const m = (x + q) / 2; bar([m, lo, 0], [m, t, 0], 0.014); bar([x, (lo + t) / 2, 0], [q, (lo + t) / 2, 0], 0.014); } } }
  return g;
}
/** Bars and key panels of the tall windows, grilles of the small ones, hand rails with their line of light. */
function windowWork(): Piece {
  return section('union.windows', -23, 23, BACK, 40, 95, (g, plain) => {
    const f = back(); for (const x of BAYS) { const u0 = at(x) - 1.35, u1 = at(x) + 1.35, d = -0.42; g.use(U.verdigris); for (let k = 0; k < 9; k++) if (k % 3) { const v = lerp(TALL[0], TALL[1], k / 9); slab(g, f, u0 + 0.1, v - 0.02, u1 - 0.1, v + 0.02, d, d + 0.06, 'lr'); } for (let k = 1; k < 6; k += 2) { const u = lerp(u0, u1, k / 6); slab(g, f, u - 0.016, TALL[0] + 0.1, u + 0.016, TALL[1] - 0.1, d, d + 0.05, 'tb'); }
      g.use(U.fret); sheet(g, f, rect(u0 - 0.1, KEY[0], u1 + 0.1, KEY[1]), [], 0.004); g.use(U.smooth); frame(g, f, u0 - 0.1, KEY[0], u1 + 0.1, KEY[1], 0.07, 0, 0.05); fret(g, (u, v, q) => f.p(u, v, 0.005 + q), u0 + 0.02, KEY[0] + 0.12, u1 - 0.02, KEY[1] - 0.12, 0.035, plain);
      g.use(U.verdigrisDark); for (let k = 1; k < 8; k++) { const u = lerp(at(x) - 0.62, at(x) + 0.62, k / 8); slab(g, f, u - 0.012, SMALL[0], u + 0.012, SMALL[1], -0.12, -0.1, 'tb'); } for (const v of [2.2, 2.9, 3.6]) slab(g, f, at(x) - 0.62, v - 0.015, at(x) + 0.62, v + 0.015, -0.125, -0.095, 'lr'); }
    for (const [z, e] of [[BACK - 0.12, -1], [RAMP.z, 1]] as const) for (const s of [-1, 1]) { const Z = z + e * 0.09, P = (x: number, y: number): V3 => [s * x, rampY(x) + y, Z], ends = e < 0 ? [[RAMP.x1 - 0.3, 6]] : [[RAMP.x1 - 0.3, 0]]; for (const [x1, x0] of ends as [number, number][]) { const path = [P(x1, 0.92), P(Math.max(x0, RAMP.x0), 0.92), ...(x0 < RAMP.x0 ? [P(x0, 0.92)] : [])]; g.use(L.brass); g.tube(path, 0.024, 7); for (let x = x1 - 0.2; x > x0; x -= 1.6) beam(g, [s * x, rampY(x) + 0.9, Z], [s * x, rampY(x) + 0.84, z], 0.02, 0.02, [0, 1, 0], false); g.use(U.line); for (let i = 0; i + 1 < path.length; i++) { const a = path[i]!, b = path[i + 1]!, q = z + e * 0.012; const A: V3 = [a[0], a[1] - 0.11, q], B: V3 = [b[0], b[1] - 0.11, q], up = (p: V3): V3 => [p[0], p[1] + 0.035, q]; if ((B[0] - A[0]) * e > 0) g.quad(A, B, up(B), up(A)); else g.quad(B, A, up(A), up(B)); } } }
  });
}

const lampAt = [-19.89, ...BAYS.map((b) => b + 2.21)];
/** What burns in the porch at night: the globes before the gates, the lamps on the pilasters, the light that comes up the ramps from the lower doors, and spots between the columns that graze the shafts. */
export const frontLights = (warm: [number, number, number]): PropLight[] => [
  ...[-ARCH, ARCH].map((x): PropLight => ({ pos: [x, 10.2, -17.6], color: warm, intensity: 26, range: 17 })), ...lampAt.map((x): PropLight => ({ pos: [x, 4.1, BACK - 0.75], color: warm, intensity: 5, range: 6.5 })),
  ...DOORS.map((x): PropLight => ({ pos: [x, 0.1, BACK - 1.6], color: [1, 0.74, 0.46], intensity: 7, range: 8 })), ...[-15.47, -6.63, 6.63, 15.47].map((x): PropLight => ({ pos: [x, 12, -19.4], color: warm, intensity: 14, range: 14, dir: [0, -1, 0], cone: 1.25 })),
];
export function frontPieces(): Piece[] {
  const gaps = [...CX.map((x) => -x), ...CX].sort((a, b) => a - b), mid = gaps.slice(1).map((x, i) => (x + gaps[i]!) / 2);
  return [
    { id: 'union.column', lods: [0, 1, 2, 3].map(column), lodDist: [11, 32, 90], maxDist: 520, at: COLUMNS.map(([x, z], i) => [x, 0, z, (i % 4) * (Math.PI / 2)]) },
    carving(-1), carving(0), carving(1), gateWork(-1), gateWork(1), windowWork(),
    { id: 'union.globe', lods: [globe(0), globe(1)], lodDist: [30], maxDist: 260, at: [-ARCH, ARCH].map((x) => [x, 10.35, -17.4, 0]) },
    { id: 'union.lamp', lods: [wallLamp(0), wallLamp(1)], lodDist: [22], maxDist: 170, at: lampAt.map((x) => [x, 4.35, BACK - 0.2, Math.PI]) },
    { id: 'union.railing', lods: [0, 1, 2].map((l) => railing(2.56, l)), lodDist: [16, 45], maxDist: 190, at: mid.map((x) => [x, 0, -22.4, 0]) },
    { id: 'union.railing.end', lods: [0, 1, 2].map((l) => railing(2.08, l)), lodDist: [16, 45], maxDist: 190, at: [-1, 1].map((s) => [s * 21.86, 0, -22.4, 0]) },
  ];
}
