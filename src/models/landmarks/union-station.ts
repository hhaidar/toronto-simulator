/**
 * Union Station: the Beaux-Arts head house on Front Street with its 22 limestone columns, Great Hall, sunken forecourts
 * and the train shed behind with its floating glass roof. Plan and levels follow the City's 3-D survey.
 * Local frame: x along Front Street from the middle of the Great Hall, z towards the tracks.
 */
import { Geo, m4, type V2, type V3 } from '../../core/geo.ts';
import { Face, arch, archivolt, beam, boss, clean, hip, lerp, lookFrom, rect, reveal, ringRect, sheet, slab, sweep, worldRing } from './kit.ts';
import { Emit, GL, L, M } from './mats.ts';
import { defineMaterial } from '../../core/materials.ts';
import { TUB, TUBS } from './front-street.ts';
import { BACK, COLUMNS, PIT, RAMP, attic, frontLights, frontPieces, porch } from './union-front.ts';
import { END, GATE, HALL_LOOSE, HALL_PIT, HALL_SOLID, HIGH, HX, WELL, ZN, ZS, hallLights, hallPanes, hallPieces, hallShell } from './union-hall.ts';
import { U, opening } from './union-mats.ts';
import { PLAZA_SOLID, plazaPieces } from './union-plaza.ts';
import { HALVES, STRIPS, shedPieces } from './union-shed.ts';
import { wingRooms, wings } from './union-wings.ts';
import type { LandmarkDef, PropLight } from './types.ts';

const OX = -23.9, OZ = 203.5, YAW = -0.0085;
const { stone: STONE, smooth: SMOOTH, bronze: BRONZE } = U;
const HALLROOF = defineMaterial('lm.us.hall.roof', { color: [0.29, 0.285, 0.265], rough: 0.5, metal: 0.3 });
const RIB = defineMaterial('lm.us.hall.rib', { color: [0.2, 0.2, 0.19], rough: 0.5, metal: 0.3 });
const DECKROOF = defineMaterial('lm.us.roof', { color: [0.5, 0.475, 0.435], rough: 0.95, tex: 'roof_gravel' });
const SHED = [defineMaterial('lm.us.shed.pale', { color: [0.66, 0.65, 0.62], rough: 0.9, tex: 'concrete' }), defineMaterial('lm.us.shed.tar', { color: [0.2, 0.2, 0.205], rough: 0.95, tex: 'roof_gravel' }), defineMaterial('lm.us.shed.blue', { color: [0.44, 0.52, 0.58], rough: 0.5, metal: 0.3, tex: 'metal_corrugated' })];
const FRIT = defineMaterial('lm.us.shed.glass', { color: [0.6, 0.655, 0.64], rough: 0.3, coat: 0.7 });
const FRITIN = defineMaterial('lm.us.shed.ceiling', { color: [0.82, 0.85, 0.84], rough: 0.4, emissive: [0.92, 0.97, 1], emit: 0.5, channel: Emit.Night });
const STEEL = defineMaterial('lm.us.shed.steel', { color: [0.1, 0.12, 0.15], rough: 0.5, metal: 0.5 });
const PATINA = defineMaterial('lm.us.copper', { color: [0.5, 0.62, 0.53], rough: 0.7, tex: 'copper_patina' }), VENT = defineMaterial('lm.us.vent', { color: [0.13, 0.17, 0.155], rough: 0.6, metal: 0.3 }), PALE = defineMaterial('lm.us.skylight', { color: [0.7, 0.72, 0.69], rough: 0.6 });
const LOUVRE = defineMaterial('lm.us.louvre', { color: [0.4, 0.3, 0.17], rough: 0.6, metal: 0.4 }), SOLAR = defineMaterial('lm.us.solar', { color: [0.06, 0.09, 0.2], rough: 0.25, coat: 0.8 });
const TOP = 12.65, WING = 18.6, ATTIC = 20.5, HALL = 29.3;
const sq = (x: number, z: number, h: number) => ringRect(x - h, z - h, x + h, z + h);

const RING = [-114.4, -12.9, -114.4, 26.2, 114.4, 26.2, 114.4, -12.9, 114.9, -12.9, 114.9, -24.7, 99, -24.7, 99, -22.2, 39.6, -22.2, 39.6, -25.9, 23.7, -25.9, 23.7, -23.3, -23.7, -23.3, -23.7, -25.9, -39.6, -25.9, -39.6, -22.2, -99, -22.2, -99, -24.7, -114.9, -24.7, -114.9, -12.9];
/** Columns for the far model and for rays: they stand inside the ones that are drawn, so that no shadow of theirs lies on those. */
const FAR_COLUMN = (): Geo => { const g = new Geo(); g.use(SMOOTH); g.box(0, 0.8, 0, 1.76, 1.4, 1.76, 'y'); g.lathe(0, 0, [[0.78, 1.5], [0.65, 11.7], [0.88, 12.3]], 9); g.box(0, 12.48, 0, 1.96, 0.34, 1.96, 'Y'); return g; };

function head(g: Geo, hi: boolean): void {
  porch(g, hi); if (!hi) for (const [x, z] of COLUMNS) g.append(FAR_COLUMN(), m4.translate(x, 0, z));
  // ---- wings and end pavilions
  wings(g, hi);
  for (const s of [-1, 1]) {
    const e = s > 0 ? Face.from(114.9, -24.7, 99, -24.7) : Face.from(-99, -24.7, -114.9, -24.7), c = e.len / 2, a = arch(c - 1.7, 3.3, c + 1.7, 6.9, 1.7, hi ? 10 : 5), top = [-2.2, 0, 2.2].map((o) => rect(c + o - 0.72, 10.3, c + o + 0.72, 12.3)); g.use(STONE); sheet(g, e, rect(0, 0.1, e.len, TOP), hi ? [a, ...top] : []);
    if (hi) { grilleWindow(g, e, a, 0.7); top.forEach((h) => grilleWindow(g, e, h, 0.4)); g.use(SMOOTH); archivolt(g, e, c, 6.9, 1.7, 0.5, 0.05, 10, 3.3); slab(g, e, c - 2.4, 2.95, c + 2.4, 3.3, 0, 0.25); boss(g, e, rect(c - 3.3, 9.2, c + 3.3, 9.6), 0, 0.16); for (const u of [0.75, 2.85, e.len - 2.85, e.len - 0.75]) { slab(g, e, u - 0.74, 0.1, u + 0.74, 12.6, 0, 0.3, 'tb'); slab(g, e, u - 0.84, 11.9, u + 0.84, 12.6, 0.28, 0.42, 't'); slab(g, e, u - 0.84, 0.1, u + 0.84, 1.5, 0.28, 0.4, 'b'); } } else { g.use(GL.dim); for (const h of [a, ...top]) sheet(g, e, h, [], 0.14); }
    // returns
    for (const q of s > 0 ? [Face.from(99, -24.7, 99, -22.2), Face.from(114.4, -12.9, 114.9, -12.9), Face.from(114.9, -12.9, 114.9, -24.7)] : [Face.from(-99, -22.2, -99, -24.7), Face.from(-114.9, -12.9, -114.4, -12.9), Face.from(-114.9, -24.7, -114.9, -12.9)]) { g.use(STONE); const big = q.len > 5, h = big ? [rect(q.len / 2 - 1.8, 3.3, q.len / 2 + 1.8, 8.4), rect(q.len / 2 - 1.8, 10.3, q.len / 2 + 1.8, 12.3)] : []; sheet(g, q, rect(0, 0.1, q.len, TOP), hi ? h : []); if (hi) h.forEach((l) => grilleWindow(g, q, l, 0.5)); else { g.use(GL.dim); for (const l of h) sheet(g, q, l, [], 0.14); } if (hi && big) { g.use(SMOOTH); for (const u of [0.75, 2.9, q.len - 2.9, q.len - 0.75]) slab(g, q, u - 0.74, 0.1, u + 0.74, 12.6, 0, 0.3, 'tb'); } }
    // sunken forecourt: stone parapet and a low glass roof
    const x0 = s > 0 ? 42 : -104.3, x1 = s > 0 ? 95.2 : -44, m = ringRect(x0, -36.8, x1, -22.9); g.use(SMOOTH); sweep(g, m, true, hi ? [[0, 0.1], [0, 1.0], [0.07, 1.04], [0.07, 1.26], [-0.5, 1.3], [-0.5, 0.1]] : [[0, 0.1], [0, 1.28], [-0.5, 1.28]]); g.use(GL.clear); g.quad([x0 + 0.4, 1.02, -23.2], [x0 + 0.4, 0.82, -36.4], [x1 - 0.4, 0.82, -36.4], [x1 - 0.4, 1.02, -23.2]);
    if (hi) { g.use(L.panelGrey); const n = Math.round((x1 - x0) / 3.3); for (let i = 1; i < n; i++) { const x = lerp(x0, x1, i / n); g.quad([x - 0.05, 1.045, -23.2], [x - 0.05, 0.845, -36.4], [x + 0.05, 0.845, -36.4], [x + 0.05, 1.045, -23.2]); } g.use(SMOOTH); for (let i = 0; i <= 6; i++) { const x = lerp(x0 + 0.7, x1 - 0.7, i / 6); g.box(x, 0.78, -37.0, 1.3, 1.36, 0.9, 'y'); } }
  }
  const s = Face.from(-114.4, 26.2, 114.4, 26.2); g.use(STONE); sheet(g, s, rect(0, 0.1, s.len, TOP)); g.use(GL.dim); for (let i = 0; i < (hi ? 56 : 14); i++) for (const v of [8.4, 11]) { const p = 4 * (hi ? 1 : 4), u = 2.5 + i * p; g.quad(s.p(u, v, 0.13), s.p(u + 1.6 * (hi ? 1 : 4), v, 0.13), s.p(u + 1.6 * (hi ? 1 : 4), v + 1.7, 0.13), s.p(u, v + 1.7, 0.13)); }
  // ---- entablature all the way round, attic, inscription
  g.use(SMOOTH); sweep(g, RING, true, hi ? [[0, TOP], [0, 12.97], [0.035, 12.985], [0.035, 13.32], [0.07, 13.36], [0.1, 13.5], [0.1, 13.62], [0, 13.67], [0, 14.62], [0.05, 14.66], [0.09, 14.68], [0.12, 14.9], [0.2, 14.94], [0.62, 14.99], [0.62, 15.2], [0.67, 15.23], [0.71, 15.33], [0.8, 15.45], [0.8, 15.52], [-0.6, 15.66]] : [[0, TOP], [0, 14.7], [0.72, 15.1], [0.8, 15.52], [-0.6, 15.66]]);
  const W = 0.55, att = [-39.05, -14.2, 39.05, -14.2, 39.05, -25.35, 24.25, -25.35, 24.25, -22.75, -24.25, -22.75, -24.25, -25.35, -39.05, -25.35], cop = (h: number): V2[] => [[0, 15.5], [0, h - 0.75], [0.1, h - 0.7], [0.14, h - 0.35], [0.34, h - 0.28], [0.36, h], [-0.5, h], [-0.5, h - 0.8]];
  g.use(STONE); sweep(g, att, true, hi ? cop(ATTIC) : [[0, 15.5], [0, ATTIC - 0.4], [0.3, ATTIC], [-0.5, ATTIC], [-0.5, 19.7]]); g.use(DECKROOF); g.cap(att, 19.8);
  for (const e of [-1, 1]) {
    const X = (a: number, b: number) => [Math.min(e * a, e * b), Math.max(e * a, e * b)] as const, zA = -22.2 + W, zB = 26.2 - W, [c0, c1] = X(39.95, 90.4), court = ringRect(c0, -6.9, c1, 6.4), open = (r: number[]): number[] => (e > 0 ? [r[2]!, r[3]!, r[4]!, r[5]!, r[6]!, r[7]!, r[0]!, r[1]!] : [r[6]!, r[7]!, r[0]!, r[1]!, r[2]!, r[3]!, r[4]!, r[5]!]), [w0, w1] = X(39.05, 114.4 - W); g.use(STONE); sweep(g, open(ringRect(w0, zA, w1, zB)), false, hi ? cop(WING) : [[0, 15.5], [0, WING - 0.4], [0.3, WING], [-0.5, WING], [-0.5, 17.8]], 0, false);
    const [n0, n1] = e < 0 ? [-6.9, 6.4] : [WELL[1]!, WELL[3]!], deep = e < 0 ? 90.4 : 44.2; g.use(DECKROOF); g.cap([39.05, zA, 114.4 - W, zA, 114.4 - W, zB, 39.05, zB, 39.05, 14.6, 39.95, 14.6, 39.95, n1, deep, n1, deep, n0, 39.95, n0, 39.95, -14.2, 39.05, -14.2].map((v, i) => (i % 2 ? v : e * v)), 17.85);
    if (e < 0) { for (const q of Face.ring(court)) { if (q.p(0, 0)[0] > -40 && q.p(q.len, 0)[0] > -40) continue; const b = q.back(); g.use(STONE); sheet(g, b, rect(0, 9, b.len, 18.3)); g.use(GL.dim); for (let u = 1.6; u < b.len - 1.6; u += hi ? 3.6 : 12) for (const v of [10.2, 14]) { const k = hi ? 1.6 : 8; g.quad(b.p(u, v, 0.12), b.p(u + k, v, 0.12), b.p(u + k, v + 2.2, 0.12), b.p(u, v + 2.2, 0.12)); } } g.use(GL.clear); g.cap(court, 9.05); g.use(SMOOTH); sweep(g, open(court), false, [[-0.02, 17.8], [0.5, 17.85], [0.5, 18.3], [-0.02, 18.3]]); }
    // hipped roofs over the end pavilions: grey metal with two skylights in the west, green copper towards Bay Street
    const [p0, p1] = X(99.4, 114.5); g.use(STONE); const pr = ringRect(p0, -24.3, p1, -13.2); sweep(g, pr, true, hi ? cop(19.35) : [[0, 15.5], [0, 19], [0.3, 19.35], [-0.5, 19.35]]); g.use(e < 0 ? HALLROOF : PATINA); hip(g, p0 + 0.35, -23.95, p1 - 0.35, -13.55, 19.3, 3.1);
    if (e < 0) { const Y = (q: number) => 19.36 + (q * 3.1) / 5.2, a = p0 + 0.35, m = (p0 + p1) / 2; g.use(GL.dark); g.quad([a + 1.4, Y(1.4), -20], [a + 1.4, Y(1.4), -17.5], [a + 3.7, Y(3.7), -17.5], [a + 3.7, Y(3.7), -20]); g.quad([m - 0.4, Y(1.4), -14.95], [m + 2.1, Y(1.4), -14.95], [m + 2.1, Y(3.7), -17.25], [m - 0.4, Y(3.7), -17.25]); }
  }
  // the range behind the Great Hall
  const back = [-39.05, 26.2 - W, 39.05, 26.2 - W]; g.use(STONE); sweep(g, back, false, hi ? cop(WING) : [[0, 15.5], [0, WING - 0.4], [0.3, WING], [-0.5, WING], [-0.5, 17.4]], 0, false); g.use(DECKROOF); g.quad([-39.05, 17.5, 26.2 - W], [39.05, 17.5, 26.2 - W], [39.05, 17.5, 14.6], [-39.05, 17.5, 14.6]);
  if (hi) attic(g);
}
function grilleWindow(g: Geo, f: Face, l: V2[], d: number): void {
  const u0 = l[0]![0], u1 = l[1]![0], v0 = l[0]![1], v1 = Math.max(...l.map((p) => p[1])), vs = l[2]![1], n = Math.max(1, Math.round((u1 - u0) / 0.9)); g.use(SMOOTH); reveal(g, f, l, 0, -d); g.use(GL.dim); sheet(g, f, l, [], -d); g.use(BRONZE); const q = 0.05 - d;
  for (let i = 1; i < n; i++) { const u = lerp(u0, u1, i / n), t = l.length > 4 ? vs + Math.sqrt(Math.max(0, (v1 - vs) ** 2 - (u - (u0 + u1) / 2) ** 2)) : v1; g.quad(f.p(u - 0.04, v0, q), f.p(u + 0.04, v0, q), f.p(u + 0.04, t, q), f.p(u - 0.04, t, q)); } for (const k of [0.36, 0.72]) { const v = lerp(v0, vs, k); g.quad(f.p(u0, v - 0.045, q), f.p(u1, v - 0.045, q), f.p(u1, v + 0.045, q), f.p(u0, v + 0.045, q)); }
}

function hall(g: Geo, hi: boolean): void {
  hallShell(g, hi); const r = ringRect(-39.9, -14.2, 39.9, 14.6), F = Face.ring(r); // W S E N
  F.forEach((f, i) => { const end = i % 2 === 0, a = opening(f.len / 2, END.lo, END.spring, END.half, hi, 24, 8), up = Array.from({ length: 9 }, (_, k) => f.len / 2 + (k - 4) * HIGH.pitch), high = up.map((u) => rect(u - HIGH.half, HIGH.lo, u + HIGH.half, HIGH.hi)); g.use(STONE); sheet(g, f, rect(0, end ? 9 : 17.6, f.len, HALL - 1.2), end ? [a] : high);
    if (end) { if (!hi) return; const c = f.len / 2, d = -0.12; g.use(BRONZE); for (let k = 1; k < 12; k++) { const u = lerp(-END.half, END.half, k / 12), w = k % 4 ? 0.05 : 0.13; slab(g, f, c + u - w, END.lo, c + u + w, END.spring + Math.sqrt(END.half ** 2 - u * u), d - 0.06, d, 'tb'); } for (let v = END.lo + 1.02, n = 1; v < 21; v += 1.02, n++) { const h = Math.sqrt(END.half ** 2 - Math.max(0, v - END.spring) ** 2), w = n % 3 ? 0.035 : 0.12; slab(g, f, c - h, v - w, c + h, v + w, d - 0.06, d, 'lr'); } }
    else if (hi) for (const u of up) { g.use(SMOOTH); boss(g, f, rect(u - 1.6, 20.1, u + 1.6, HIGH.hi + 0.6), 0, 0.12, [rect(u - HIGH.half, HIGH.lo, u + HIGH.half, HIGH.hi)]); g.use(BRONZE); for (const k of [-0.33, 0.33]) slab(g, f, u + k * HIGH.half - 0.04, HIGH.lo, u + k * HIGH.half + 0.04, HIGH.hi, -0.2, -0.14, 'tb'); slab(g, f, u - HIGH.half, (HIGH.lo + HIGH.hi) / 2 - 0.04, u + HIGH.half, (HIGH.lo + HIGH.hi) / 2 + 0.04, -0.2, -0.14, 'lr'); } });
  g.use(SMOOTH); sweep(g, r, true, hi ? [[0, HALL - 1.2], [0.1, HALL - 1.15], [0.16, HALL - 0.8], [0.5, HALL - 0.65], [0.55, HALL - 0.1], [-0.3, HALL]] : [[0, HALL - 1.2], [0.55, HALL - 0.6], [0.55, HALL], [-0.3, HALL]]); g.use(HALLROOF); hip(g, -39.7, -14, 39.7, 14.4, HALL - 0.02, 5.1);
  if (hi) { g.use(RIB); const zc = 0.2, hw = 14.2, up = 5.1 / hw; for (let i = 1; i < 44; i++) { const x = lerp(-39.7, 39.7, i / 44), run = Math.min(hw, 39.7 - Math.abs(x)); for (const e of [-1, 1]) { const a: V3 = [x, HALL + 0.03, zc + e * hw], b: V3 = [x, HALL + 0.03 + run * up, zc + e * (hw - run)]; const w = 0.05; if (e > 0) g.quad([a[0] - w, a[1], a[2]], [a[0] + w, a[1], a[2]], [b[0] + w, b[1], b[2]], [b[0] - w, b[1], b[2]]); else g.quad([a[0] + w, a[1], a[2]], [a[0] - w, a[1], a[2]], [b[0] - w, b[1], b[2]], [b[0] + w, b[1], b[2]]); } } beam(g, [-25.5, HALL + 5.12, zc], [25.5, HALL + 5.12, zc], 0.5, 0.35); }
  const zc = 0.2, up = 5.1 / 14.2, at = (run: number) => HALL + run * up;
  for (const e of [-1, 1]) { const quad = (a: V3, b: V3, c: V3, d: V3): void => { if (e > 0) g.quad(a, b, c, d); else g.quad(b, a, d, c); };
    for (const x of [-28, -16.8, -5.6, 5.6, 16.8, 28]) { const w = 1.25, y0 = at(1.9), y1 = y0 + 1.15, z0 = zc + e * 12.3, z1 = zc + e * (14.2 - (y1 - HALL) / up); g.use(VENT); quad([x - w, y0, z0], [x + w, y0, z0], [x + w, y1, z0], [x - w, y1, z0]); const A: V3 = [x - w, y0, z0], B: V3 = [x - w, y1, z0], C: V3 = [x - w, y1, z1], D: V3 = [x + w, y0, z0], E: V3 = [x + w, y1, z0], F2: V3 = [x + w, y1, z1]; if (e > 0) { g.face3(A, B, C); g.face3(D, F2, E); } else { g.face3(A, C, B); g.face3(D, E, F2); } g.use(PALE); quad([x - w - 0.1, y1 + 0.04, z0 + e * 0.12], [x + w + 0.1, y1 + 0.04, z0 + e * 0.12], [x + w + 0.1, y1 + 0.04, z1], [x - w - 0.1, y1 + 0.04, z1]); }
    g.use(LOUVRE); for (const x of [-31.6, 31.6]) quad([x - 1.4, at(5) + 0.06, zc + e * 9.2], [x + 1.4, at(5) + 0.06, zc + e * 9.2], [x + 1.4, at(6.6) + 0.06, zc + e * 7.6], [x - 1.4, at(6.6) + 0.06, zc + e * 7.6]);
    for (const z of [-1.9, 1.9]) { const a = e * 34.7, b = e * 33.1, p: V3[] = [[a, at(5) + 0.06, zc + z + e * 1.2], [a, at(5) + 0.06, zc + z - e * 1.2], [b, at(6.6) + 0.06, zc + z - e * 1.2], [b, at(6.6) + 0.06, zc + z + e * 1.2]]; g.quad(p[0]!, p[1]!, p[2]!, p[3]!); } }
}

/** The rows of columns stand on the platforms, in the middle between two tracks of the survey; the last one bends with the tracks at the eastern end. */
const ROWS = [49, 64.6, 79.9, 96.1, 104.9], LAST = (x: number): number => (x < 85 ? 125.2 : x < 120 ? 122.7 : 120.4);
/** Long roofs over the tracks on steel columns, high enough for the double-deck trains, and the glass one floating above the middle bays. */
function shed(g: Geo, hi: boolean): void {
  const Y = 11.45;
  for (const [a, b] of HALVES) {
    for (const [z0, z1, m] of STRIPS) { const y = Y + 0.12, top = Y + 0.42, mid = (z0 + z1) / 2; g.use(SHED[m]!); if (hi) { g.quad([a, y, z1], [b, y, z1], [b, top, mid], [a, top, mid]); g.quad([a, top, mid], [b, top, mid], [b, y, z0], [a, y, z0]); } else g.quad([a, y, z1], [b, y, z1], [b, y, z0], [a, y, z0]);
      g.use(STEEL); g.quad([a, Y - 0.35, z0], [b, Y - 0.35, z0], [b, Y - 0.35, z1], [a, Y - 0.35, z1]); for (const q of [Face.from(a, z1, b, z1), Face.from(b, z0, a, z0), Face.from(a, z0, a, z1), Face.from(b, z1, b, z0)]) g.quad(q.p(0, Y - 0.35), q.p(q.len, Y - 0.35), q.p(q.len, y), q.p(0, y)); }
    if (hi) for (let i = 0, n = Math.round((b - a) / 17); i <= n; i++) { const x = lerp(a + 0.6, b - 0.6, i / n); beam(g, [x, Y - 0.6, 30.4], [x, Y - 0.6, 125.4], 0.3, 0.5, [0, 1, 0], false); }
    g.use(STEEL); for (const z of [30.4, 125.4]) beam(g, [a, Y - 0.2, z], [b, Y - 0.2, z], 0.25, 0.7, [0, 1, 0], false); const m = Math.round((b - a) / (hi ? 17 : 46)); for (let i = 0; i <= m; i++) for (const z of hi ? [...ROWS, 0] : [0]) { const x = lerp(a + 0.6, b - 0.6, i / m); g.box(x, (5.4 + Y - 0.3) / 2, z || LAST(x), 0.34, Y - 0.3 - 5.4, 0.34, 'yY'); }
  }
  const x0 = -42.4, x1 = 32, z0 = 27.4, z1 = 127, lo = 18.4, hiY = 20.2, r = ringRect(x0, z0, x1, z1); g.use(FRIT); g.cap(r, hiY); g.use(FRITIN); g.cap(r, lo, false); g.use(FRIT); sweep(g, r, true, [[0, lo], [0, hiY]]);
  if (hi) { g.use(STEEL); for (let i = 1; i < 8; i++) { const x = lerp(x0, x1, i / 8); g.quad([x - 0.1, hiY + 0.02, z0], [x - 0.1, hiY + 0.02, z1], [x + 0.1, hiY + 0.02, z1], [x + 0.1, hiY + 0.02, z0]); } for (let i = 1; i < 25; i++) { const z = lerp(z0, z1, i / 25); g.quad([x0, lo - 0.02, z + 0.04], [x0, lo - 0.02, z - 0.04], [x1, lo - 0.02, z - 0.04], [x1, lo - 0.02, z + 0.04]); } for (let i = 1; i < 19; i++) { const x = lerp(x0, x1, i / 19); g.quad([x - 0.04, lo - 0.025, z0], [x + 0.04, lo - 0.025, z0], [x + 0.04, lo - 0.025, z1], [x - 0.04, lo - 0.025, z1]); } for (const f of Face.ring(r)) for (let u = 3; u < f.len; u += 3) g.quad(f.p(u - 0.03, lo, 0.02), f.p(u + 0.03, lo, 0.02), f.p(u + 0.03, hiY, 0.02), f.p(u - 0.03, hiY, 0.02)); }
  g.use(STEEL); for (const z of ROWS) for (const x of [-33, -14.4, 4.1, 22.6]) for (const e of [-1, 1]) beam(g, [x, 5.6, z + 0.5 * e], [x + e * 2.6, lo, z], 0.36, 0.42, [0, 0, 1], false);
}

/** Link to the SkyWalk with its copper roof, a bridge over York Street that comes down to the ground only behind the eastern pavement; and the glazed hall on the far side. */
const LINK = { x0: -153.5, foot: -130.2, x1: -115.2, z0: 15.8, z1: 25.8, under: 4.75 };
function west(g: Geo, hi: boolean): void {
  const { x0, foot, x1, z0, z1, under } = LINK, a = ringRect(x0, z0, x1, z1); g.use(STONE); g.extrude(a, under, 10.6, { top: false, bottom: true }); g.extrude(ringRect(foot, z0, x1, z1), 0.1, under, { top: false }); g.use(SMOOTH); sweep(g, a, true, hi ? [[0, under], [0.1, under + 0.03], [0.1, 5.18], [0, 5.24]] : [[0, under], [0.1, under], [0, 5.24]]); g.use(M.copper); hip(g, -153.8, 15.5, -114.9, 26.1, 10.6, 2.6); for (const f of Face.ring(a)) { if (f.len < 20) continue; g.use(GL.lobby); for (let i = 0; i < 11; i++) { const u = 1.2 + i * 3.4; g.quad(f.p(u, 5.4, hi ? 0.03 : 0.14), f.p(u + 2.7, 5.4, hi ? 0.03 : 0.14), f.p(u + 2.7, 9.6, hi ? 0.03 : 0.14), f.p(u, 9.6, hi ? 0.03 : 0.14)); } }
  const b = ringRect(-178.6, 12.4, -153.5, 29.2); g.use(STONE); g.extrude(b, 0.1, 17.3, { topMat: DECKROOF }); g.use(SMOOTH); sweep(g, b, true, [[0, 16.2], [0.35, 16.5], [0.4, 17.3], [-0.4, 17.3]]); sweep(g, b, true, [[0, 5], [0.14, 5.1], [0.14, 5.5], [0, 5.6]]); for (const f of Face.ring(b)) for (let u = 1.7; u + 2.6 < f.len; u += 3.6) { g.use(GL.lobby); const d = hi ? 0.03 : 0.14; for (const [v0, v1] of [[0.3, 4.4], [6.4, 10], [11.2, 14.8]] as const) g.quad(f.p(u, v0, d), f.p(u + 2.4, v0, d), f.p(u + 2.4, v1, d), f.p(u, v1, d)); if (hi) { g.use(BRONZE); for (const [v0, v1] of [[0.3, 4.4], [6.4, 10], [11.2, 14.8]] as const) slab(g, f, u + 1.15, v0, u + 1.25, v1, d, d + 0.06, 'tb'); } }
}

/** What stands on the gravel: vents under small pyramids round the court of the west wing, rows of skylights and a copper penthouse on the east wing, solar panels behind the Great Hall. From the tower one looks straight down on it, so the far model has it too. */
function roofs(g: Geo, hi: boolean): void {
  const y = 17.85, pyr = (x: number, z: number, s: number, h: number): void => { const c: V3[] = [[x - s, y + 0.3, z + s], [x + s, y + 0.3, z + s], [x + s, y + 0.3, z - s], [x - s, y + 0.3, z - s]]; g.use(VENT); if (hi) g.box(x, y + 0.15, z, s * 2, 0.3, s * 2, 'yY'); for (let i = 0; i < 4; i++) g.face3(c[i]!, c[(i + 1) % 4]!, [x, y + 0.3 + h, z]); };
  for (const x of [-47.2, -54.5, -62, -69.4, -77, -84.6]) pyr(x, -18, 1.45, 2.1); for (const z of [-4.2, 2, 8.6, 14.8]) pyr(-108.5, z, 1.45, 2.1); pyr(-99, 19, 1.95, 2.8); pyr(-66, 15, 0.75, 1.1); g.use(VENT); for (const [x, z] of [[-96.8, 11.8], [-95.2, 13.6], [-96, -9.8]] as const) g.box(x, y + 0.75, z, 1.5, 1.5, 1.5, 'y');
  if (hi) { g.use(PALE); for (const [x0, z0, x1, z1] of [[-92.5, -12.2, -44, -11.7], [-92.5, 11.4, -42, 11.9], [-108, 22.2, -42, 22.7], [-95.4, -8, -94.9, 7.6]] as const) g.quad([x0, y + 0.02, z1], [x1, y + 0.02, z1], [x1, y + 0.02, z0], [x0, y + 0.02, z0]); }
  // (seen from the air a bar is thinner than a point of the picture: pale ones over black glass flickered there, so they are nearly as dark as the glass and lie on it)
  const lid = (x: number, z: number, sx: number, sz: number, h: number, bars: number): void => { g.use(PALE); g.box(x, y + h / 2, z, sx, h, sz, 'y'); const q = sz / 2 - 0.22, w = sx / 2 - 0.22, u = y + h + 0.02, flat = (a: number, b: number, v: number): void => { g.quad([x - w, v, z + b], [x + w, v, z + b], [x + w, v, z + a], [x - w, v, z + a]); }; g.use(GL.dark); flat(-q, q, u); if (hi) { g.use(VENT); for (let i = 1; i < bars; i++) { const m = lerp(-q, q, i / bars); flat(m - 0.07, m + 0.07, u + 0.02); } } };
  for (const x of [50, 58.7, 67.4, 76, 84.7, 93.4]) lid(x, -14, 2.7, 4.6, 0.55, 5); for (const x of [56, 64.7, 73.6, 82.3, 91]) lid(x, -2, 2.7, 4.6, 0.55, 5); for (const x of [42.8, 50.5, 58.7, 67]) lid(x, 10.6, 2.7, 4.6, 0.55, 5);
  g.use(PATINA); { const [a, z0, b, , , z1] = [WELL[0]!, WELL[1]!, WELL[4]!, 0, 0, WELL[3]!]; sweep(g, [a, z1, b, z1, b, z0, a, z0], false, [[0, 17.8], [0.3, 17.85], [0.3, 18.45], [-0.04, 18.45], [-0.04, 17.8]]); if (hi) for (let i = 1; i < 12; i++) { const z = lerp(z0, z1, i / 12); beam(g, [a, 18.4, z], [b, 18.4, z], 0.07, 0.12, [0, 1, 0], false); } }
  for (const z of [-3.4, 3.4, 9.8, 16.2]) { const x0 = 103, x1 = 110.5, h = 0.5, w = 1.15; g.use(PALE); g.box((x0 + x1) / 2, y + h / 2, z, x1 - x0, h, w * 2, 'yY'); const A: V3[] = [[x0, y + h, z + w], [x1, y + h, z + w], [x1, y + h, z - w], [x0, y + h, z - w]], R: V3[] = [[x0, y + h + 1, z], [x1, y + h + 1, z]]; g.use(GL.rail); g.quad(A[0]!, A[1]!, R[1]!, R[0]!); g.quad(A[2]!, A[3]!, R[0]!, R[1]!); g.use(PALE); g.face3(A[1]!, A[2]!, R[1]!); g.face3(A[3]!, A[0]!, R[0]!); if (hi) for (let i = 0; i <= 6; i++) { const x = lerp(x0 + 0.06, x1 - 0.06, i / 6); for (const e of [-1, 1]) { const a: V3 = [x, y + h + 0.03, z + e * (w + 0.02)], b: V3 = [x, y + h + 1.03, z]; beam(g, a, b, 0.09, 0.06, [1, 0, 0], false); } } }
  // penthouses: the long one with a glazed lantern under its own hipped roof, a small one against the pavilion
  g.use(PATINA); g.box(97, y + 1.4, -15.5, 4.6, 2.8, 4.6, 'y'); g.box(69, y + 1.5, 16, 9, 3, 6, 'y'); const p = ringRect(75, 9.5, 91, 19.5); g.extrude(p, y, y + 3, { topMat: DECKROOF }); sweep(g, p, true, [[0, y + 2.7], [0.3, y + 2.9], [0.3, y + 3.2], [-0.3, y + 3.2], [-0.3, y + 3]]); hip(g, 78.6, 10.6, 87.4, 18.4, y + 5.1, 1.9); const l = ringRect(79.4, 11.4, 86.6, 17.6); g.use(GL.dark); g.extrude(l, y + 3, y + 5.1, { top: false });
  if (hi) { g.use(PATINA); for (const f of Face.ring(l)) for (let i = 0, n = Math.round(f.len / 0.9); i <= n; i++) { const u = lerp(0.06, f.len - 0.06, i / n); slab(g, f, u - 0.06, y + 3, u + 0.06, y + 5.1, 0, 0.07, 'tb'); } for (const f of Face.ring(p)) for (let i = 1, n = Math.round(f.len / 1.6); i < n; i++) slab(g, f, (f.len * i) / n - 0.04, y, (f.len * i) / n + 0.04, y + 2.7, 0, 0.07, 'tb'); g.use(L.panelGrey); g.box(75, y + 1.7, 3.6, 3.6, 2.6, 3.2, 'y'); g.cylinder([76.8, y + 1.7, 3.8], [81, y + 1.7, 3.8], 0.55, 0.55, 8, false); g.cylinder([81, y + 1.7, 3.8], [81, y + 1.7, 9.6], 0.55, 0.55, 8, false); g.box(81, y + 0.6, 3.8, 0.5, 1.2, 0.5, 'yY'); }
  for (const [x0, x1] of [[-36.5, -2.5], [2.5, 36.5]] as const) for (const z of [17.4, 21]) { const a = 17.62, b = 18.35; g.use(SOLAR); g.quad([x0, a, z + 1.7], [x1, a, z + 1.7], [x1, b, z], [x0, b, z]); g.use(PALE); g.quad([x1, 17.5, z - 0.02], [x0, 17.5, z - 0.02], [x0, b, z - 0.02], [x1, b, z - 0.02]); g.face3([x0, 17.5, z], [x0, 17.6, z + 1.7], [x0, b, z]); g.face3([x1, 17.6, z + 1.7], [x1, 17.5, z], [x1, b, z]); if (hi) g.use(VENT); if (hi) for (let i = 1; i < 17; i++) { const x = lerp(x0, x1, i / 17); g.quad([x - 0.04, a + 0.02, z + 1.7], [x + 0.04, a + 0.02, z + 1.7], [x + 0.04, b + 0.02, z], [x - 0.04, b + 0.02, z]); } }
}
/** Round black tubs in the middle of Front Street. */
function tubs(g: Geo): void {
  const turn = worldRing(0, 0, -YAW); for (const [wx, wz] of TUBS) { const [x, z] = turn([wx - OX, wz - OZ]) as [number, number]; g.use(M.paintBlack); g.lathe(x, z, [[TUB.r - 0.13, 0.13], [TUB.r + 0.03, 0.96], [TUB.r + 0.03, 0.99], [TUB.r - 0.05, 0.99]], 11); g.use(M.soil); g.disc([x, TUB.soil, z], [0, 1, 0], TUB.r - 0.04, 11); }
}

function build(hi: boolean): Geo { const g = new Geo(); head(g, hi); hall(g, hi); shed(g, hi); west(g, hi); roofs(g, hi); if (hi) tubs(g); return clean(g); }
const world = worldRing(OX, OZ, YAW);

export const unionStation: LandmarkDef = {
  id: 'union-station', digs: true, name: 'Union Station',
  blurb: 'Canada’s busiest station, opened in 1927. Each of the 22 limestone columns along Front Street is twelve metres tall and weighs 75 tonnes.',
  x: OX, z: OZ, yaw: YAW, clear: [world([-181, -38.5, -181, 129, 178, 129, 178, 28, 116.5, 28, 116.5, -38.5])], view: lookFrom(14, 160, -40, 186),
  build() {
    const warm: [number, number, number] = [1, 0.8, 0.55], lights: PropLight[] = [...frontLights(warm), ...hallLights()]; for (const x of [-105, -72, -52, 0, 52, 72, 105]) lights.push({ pos: [x, 1.6, -37.5], color: warm, intensity: 45, range: 34, dir: [0, 0.62, 0.78], cone: 0.95 });
    const posts = COLUMNS.map(([x, z]) => world(sq(x, z, 0.93)));
    return { geo: build(true), far: build(false), panes: hallPanes(), pieces: [...frontPieces(), ...plazaPieces(), ...hallPieces(), ...shedPieces()], buildings: wingRooms(world), pits: [world(PIT), world(HALL_PIT)], lights, loose: [...TUBS.map(([x, z]): [number, number, number] => [x, z, TUB.r + 0.05]), ...HALL_LOOSE.map(([x, z, r]): [number, number, number] => { const p = world([x, z]); return [p[0]!, p[1]!, r]; })], solid: [world([-114.9, -24.7, -114.9, 28.5, 114.9, 28.5, 114.9, -24.7, 99, -24.7, 99, -22.2, 40.3, -22.2, 40.3, BACK, GATE + 3.1, BACK, GATE + 3.1, ZN, HX, ZN, HX, -8.2, HX + 2, -8.2, HX + 2, 8.6, HX, 8.6, HX, ZS, -HX, ZS, -HX, 8.6, -HX - 2, 8.6, -HX - 2, -8.2, -HX, -8.2, -HX, ZN, -GATE - 3.1, ZN, -GATE - 3.1, BACK, -40.3, BACK, -40.3, -22.2, -99, -22.2, -99, -24.7]), ...posts, world(ringRect(-RAMP.x1, -22.6, RAMP.x1, BACK)), ...[-1, 1].flatMap((s) => [[37.1, 40.3, -23.4, BACK], [22.9, 26.1, -23.4, -21.2], [22.9, 26.1, -18.4, BACK]].map(([a, b, c, d]) => world(ringRect(Math.min(s * a!, s * b!), c!, Math.max(s * a!, s * b!), d!)))), world(ringRect(42, -37.5, 95.2, -22)), world(ringRect(-104.3, -37.5, -44, -22)), world(ringRect(-178.6, 12.4, -153.5, 29.2)), world(ringRect(LINK.foot, LINK.z0, -114.5, 28)), ...PLAZA_SOLID.map(world), ...HALL_SOLID.map(world)] };
  },
};
