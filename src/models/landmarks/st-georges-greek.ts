/**
 * St. George's Greek Orthodox Church on Bond Street, built in 1897 by John Wilson Siddall as the synagogue of Holy Blossom: a Romanesque front of sandstone and tan brick between two
 * domed towers, a great arch with a mosaic of Saint George, behind it an eight-sided hall under a dome, its other walls rendered.
 * Model axes: x east, z south, origin in the middle. Plan, hall, domes and annex come from the City's survey, the storeys of the front are measured in two photographs (docs/credits/landmarks.md).
 */
import { Geo, type V2, type V3 } from '../../core/geo.ts';
import { CH, corbels, cross, dome, facet, hoop, lancet, oct, octa, pierced, win, type Dress } from './church-kit.ts';
import { Face, TAU, ccw, clean, doors, lookFrom, rect, reveal, ringRect, sheet, slab, steps } from './kit.ts';
import { GL } from './mats.ts';
import type { LandmarkDef } from './types.ts';

const OX = 530, OZ = -1038.3;
const T: Dress = { wall: CH.tan, trim: CH.honeystone, roof: CH.lead, metal: CH.tin, frame: CH.tin }, ROCK: Dress = { ...T, wall: CH.tawny }, ASHLAR: Dress = { ...T, wall: CH.honeystone }, PLAIN: Dress = { ...T, wall: CH.stucco };
/** Front plane, half its width; top of the towers' walls; sill of the doors, springing of the great arch and its middle along the front. */
const X = -15.5, W = 9.3, TOP = 12, SILL = 0.5, SPRING = 5.9, C = 9.3;
/** Eave of the hall, eight corners of it and of the flat middle of its roof. */
const HALL = 12.8, EIGHT = [-8.5, -5, -4.2, -9.3, 3.6, -9.3, 7.8, -5.2, 7.8, 5.1, 3.6, 9.3, -4.2, 9.3, -8.5, 5], INNER = [-4.6, -1.7, -2.1, -4.2, 1.5, -4.2, 2.7, -3.1, 2.7, 3.1, 1.5, 4.2, -2.1, 4.2, -4.6, 1.7];
/** Face w wide that touches a circle of radius r round (x, z) in the direction a. */
const tangent = (x: number, z: number, r: number, a: number, w: number): Face => { const c = Math.cos(a), s = Math.sin(a); return new Face([x + c * r - (s * w) / 2, 0, z + s * r + (c * w) / 2], s, -c, w); };

function build(hi: boolean): Geo {
  const g = new Geo(), f = Face.from(X, -W, X, W); front(g, hi, f);
  for (const s of [-1, 1]) tower(g, hi, s * 6.65);
  // sides of the front block, rendered, with a low iron rail on top
  for (const q of [Face.from(X, W, -9.7, W), Face.from(-9.7, -W, X, -W)]) { g.use(CH.stucco); sheet(g, q, rect(0, 0, q.len, TOP - 0.25)); rail(g, hi, q, 0.1, q.len - 0.1, TOP - 0.25, 0.5, 0.32); }
  for (const [z1, z0] of [[W, 5], [-5, -W]] as const) { g.use(CH.stucco); sheet(g, Face.from(-9.7, z1, -9.7, z0), rect(0, 0, z1 - z0, TOP - 0.25)); } g.use(CH.lead); g.quad([X, TOP - 0.25, -W], [X, TOP - 0.25, W], [-9.7, TOP - 0.25, W], [-9.7, TOP - 0.25, -W]);
  // the hall: three round-arched windows on every slanting side, a very flat roof, the dome on a low drum
  const ring = ccw(EIGHT); for (const q of Face.ring(ring)) {
    const slant = Math.abs(q.nx) > 0.3 && Math.abs(q.nz) > 0.3, east = q.nx > 0.3, c = q.len / 2; if (q.nx < -0.9) { g.use(CH.stucco); sheet(g, q, rect(0, TOP - 0.3, q.len, HALL)); continue; }
    pierced(g, q, hi, PLAIN, rect(0, 0, q.len, HALL), slant ? [...[-1, 0, 1].map((i) => win(c + i * 1.3, 0.82, 9.3, 11, { k: 0.5, bars: 2, label: 0, glass: CH.amber })), ...(east ? [-1.3, 0].map((d) => win(c + d, 0.75, 5.9, 7.8, { k: 0, bars: 4, label: 0, glass: CH.dark })) : [])] : []); g.use(CH.tin); slab(g, q, 0, HALL - 0.14, q.len, HALL + 0.06, -0.05, 0.14);
  }
  g.use(CH.lead); for (let i = 0; i < 16; i += 2) { const j = (i + 2) % 16; facet(g, null, [EIGHT[i]!, HALL, EIGHT[i + 1]!], [EIGHT[j]!, HALL, EIGHT[j + 1]!], [INNER[j]!, 13.3, INNER[j + 1]!], [INNER[i]!, 13.3, INNER[i + 1]!]); facet(g, null, [-1, 13.3, 0], [INNER[i]!, 13.3, INNER[i + 1]!], [INNER[j]!, 13.3, INNER[j + 1]!]); }
  g.quad([-9.7, HALL, -5], [-9.7, HALL, 5], [-8.5, HALL, 5], [-8.5, HALL, -5]); g.use(CH.stucco); for (const q of [Face.from(-9.7, 5, -8.5, 5), Face.from(-8.5, -5, -9.7, -5), Face.from(-9.7, -5, -9.7, 5)]) sheet(g, q, rect(0, TOP - 0.4, q.len, HALL));
  g.use(CH.tin); g.lathe(-1, 0, [[3, 13.2], [3, 14.2], [3.3, 14.24], [3.3, 14.36], [3.1, 14.4]], hi ? 24 : 10); g.use(CH.amber); for (let i = 0; i < 12; i++) sheet(g, tangent(-1, 0, 3.03, (i / 12) * TAU, 0.62), lancet(0.31, 0.62, 13.42, 13.8, 0.5, hi ? 3 : 1)); dome(g, hi, -1, 0, 14.34, 3.2, 2.3, CH.copper, 28); gilded(g, hi, -1, 16.55, 0);
  // the wing behind it between two stair turrets with pointed copper roofs
  g.use(CH.stucco); sheet(g, Face.from(11.2, 5, 11.2, -5), rect(0, 5.4, 10, 10)); for (const q of [Face.from(7.8, 5, 11.2, 5), Face.from(11.2, -5, 7.8, -5)]) sheet(g, q, rect(0, 5.4, q.len, 10)); g.use(CH.lead); g.quad([7.8, 10, -5], [7.8, 10, 5], [11.2, 10, 5], [11.2, 10, -5]);
  for (const z of [-5.05, 4.95]) { g.use(CH.stucco); oct(g, 9.9, z, [[1.55, 5.4], [1.55, 9.9]]); g.use(CH.copper); oct(g, 9.9, z, hi ? [[1.55, 9.8], [1.78, 9.86], [1.78, 9.98], [0.01, 12.13]] : [[1.78, 9.9], [0.01, 12.13]]); for (const a of [0, z < 0 ? -Math.PI / 2 : Math.PI / 2]) { g.use(CH.dark); sheet(g, tangent(9.9, z, 1.57, a, 0.5), rect(0, 7.6, 0.5, 8.9)); } }
  annex(g, hi); return clean(g);
}

/** Uprights between two bars, u0 to u1 along a face, foot v. */
function rail(g: Geo, hi: boolean, f: Face, u0: number, u1: number, v: number, h: number, step: number): void {
  g.use(CH.iron); if (!hi) { slab(g, f, u0, v + h - 0.08, u1, v + h, -0.1, 0, 'lr'); return; } for (const [a, b] of [[v + 0.06, v + 0.12], [v + h - 0.07, v + h]] as const) { slab(g, f, u0, a, u1, b, -0.09, -0.02, 'lr'); g.quad(f.p(u1, a, -0.09), f.p(u0, a, -0.09), f.p(u0, b, -0.09), f.p(u1, b, -0.09)); }
  const n = Math.round((u1 - u0) / step); for (let i = 0; i <= n; i++) { const u = u0 + ((u1 - u0 - 0.04) * i) / n, p = [f.p(u, v, -0.05), f.p(u + 0.04, v, -0.05), f.p(u + 0.04, v + h, -0.05), f.p(u, v + h, -0.05)] as const; g.quad(p[0], p[1], p[2], p[3]); g.quad(p[1], p[0], p[3], p[2]); }
}
/** Golden cross with widened ends, its broad side to the street. */
function gilded(g: Geo, hi: boolean, x: number, y: number, z: number): void {
  const f = Face.from(x, z - 1, x, z + 1); cross(g, f, 1, y, 0, 1.45, CH.brass, { t: 0.15 }); if (!hi) return; for (const [u, v] of [[1, y + 1.4], [0.57, y + 0.99], [1.43, y + 0.99]] as const) { slab(g, f, u - 0.12, v - 0.1, u + 0.12, v + 0.1, -0.09, 0.09); } g.ellipsoid([x, y, z], [0.2, 0.17, 0.2], 8, 5);
}

/** Drum and dome of a tower, standing back from the front. */
function tower(g: Geo, hi: boolean, z: number): void {
  const x = -12.6; g.use(CH.tin); oct(g, x, z, hi ? [[2.05, TOP - 0.3], [2.05, 14.05], [2.16, 14.1], [2.16, 14.35], [2.45, 14.62], [2.55, 14.66], [2.55, 14.86], [2.1, 15.02]] : [[2.05, TOP - 0.3], [2.05, 14.2], [2.55, 14.7], [2.55, 14.86], [2.1, 15.02]]);
  const ring = octa(x, z, 2.05, 0).flatMap((p) => [p[0], p[2]]); for (const f of Face.ring(ccw(ring))) for (const s of [-1, 1]) { const c = f.len / 2 + s * 0.4; g.use(CH.dark); sheet(g, f, lancet(c, 0.46, 12.35, 13.25, 0.5, hi ? 3 : 1), [], 0.012); if (!hi) continue; g.use(CH.tin); hoop(g, f, c, 13.25, 0.24, 0.37, 0.1, 6, 0, 0, Math.PI); for (let i = 0; i < 2; i++) { const u = c - 0.2 + i * 0.4; hoop(g, f, u, 13.82, 0.1, 0.17, 0.06, 3, 0.06, 0, Math.PI); } }
  if (hi) { const o = octa(x, z, 2.17, 0).flatMap((p) => [p[0], p[2]]); g.use(CH.iron); for (const f of Face.ring(ccw(o))) for (let i = 0; i < 6; i++) { const u = (f.len * (i + 0.5)) / 6; slab(g, f, u - 0.06, 14.36, u + 0.06, 14.6, 0, 0.2, 't'); } }
  dome(g, hi, x, z, 15, 2.05, 1.93, CH.copper, 20); gilded(g, hi, x, 16.85, z);
}

function front(g: Geo, hi: boolean, f: Face): void {
  for (const a of [0, 13.3]) { // a tower: stone storey with three slits, three tall round-arched windows in brick, corbel arches, piers with eight-sided caps
    const c = a + 2.65; pierced(g, f, hi, ROCK, rect(a, 0, a + 5.3, 2.2)); pierced(g, f, hi, ASHLAR, rect(a, 2.2, a + 5.3, 4), [-1, 0, 1].map((i) => win(c + i, 0.5, 2.5, 3.6, { k: 0, bars: 0, label: 0, depth: 0.34, sill: false, glass: CH.amber })));
    pierced(g, f, hi, T, rect(a, 4, a + 5.3, TOP), [-1, 0, 1].map((i) => win(c + i * 0.98, 0.58, 6, 9.9, { k: 0.5, bars: 4, label: 0.18, depth: 0.32, glass: CH.blue })));
    for (const u of [a, a + 4.35]) { g.use(CH.tawny); slab(g, f, u, 0, u + 0.95, 4, 0, 0.36, 'b'); g.use(CH.tan); slab(g, f, u, 4, u + 0.95, TOP, 0, 0.26, 'b'); const p = f.p(u + 0.475, 0, -0.2); g.use(CH.honeystone); oct(g, p[0], p[2], hi ? [[0.44, TOP - 0.05], [0.44, 12.95], [0.56, 13.08], [0.56, 13.25], [0.42, 13.4], [0.01, 13.46]] : [[0.5, TOP - 0.05], [0.5, 13.4], [0.01, 13.42]]); }
    g.use(CH.honeystone); slab(g, f, a + 0.95, TOP - 0.3, a + 4.35, TOP + 0.05, -0.6, 0.2, 'lr'); g.quad(f.p(a + 4.35, TOP - 0.3, -0.6), f.p(a + 0.95, TOP - 0.3, -0.6), f.p(a + 0.95, TOP + 0.05, -0.6), f.p(a + 4.35, TOP + 0.05, -0.6)); if (!hi) continue;
    corbels(g, f, a + 0.95, a + 4.35, TOP - 0.6, 0.57, CH.honeystone, { round: true, h: 0.5, d: 0.12 }); slab(g, f, a + 0.95, 3.95, a + 4.35, 4.1, 0, 0.12, 'lr'); g.use(CH.tan); for (const i of [-1.5, -0.5, 0.5, 1.5]) slab(g, f, c + i * 0.98 - 0.06, 4.1, c + i * 0.98 + 0.06, 5.85, 0, 0.07, 'b'); for (const u of [a + 1.02, a + 4.28]) { const p = f.p(u, 0, 0.06); g.cylinder([p[0], 4.1, p[2]], [p[0], TOP - 1.1, p[2]], 0.07, 0.07, 5, false); }
  }
  // the middle: arcade of five windows, arched panel and balustrade over the great arch
  const n = hi ? 9 : 4, arch = Array.from({ length: n * 2 + 1 }, (_, i): V2 => { const t = Math.PI * (1 - i / (n * 2)); return [C + Math.cos(t) * 2.6, SPRING + Math.sin(t) * 2.6]; });
  pierced(g, f, hi, T, [[5.3, SPRING], ...arch, [13.3, SPRING], [13.3, 12.2], [5.3, 12.2]], [-2, -1, 0, 1, 2].map((i) => win(C + i * 1.2, 0.74, 9.6, 10.75, { k: 0.5, bars: 1, label: 0.2, depth: 0.36, sill: false, glass: CH.amber })));
  for (const [a, b] of [[5.3, 6.7], [11.9, 13.3]] as const) { g.use(CH.tawny); sheet(g, f, rect(a, 0, b, 1.15)); g.use(CH.honeystone); sheet(g, f, rect(a, 1.15, b, SPRING)); }
  g.use(CH.honeystone); balustrade(g, hi, f, 5.3, 13.3, 12.2, 0.8); const B = -0.75, b = f.sub(0, f.len, 0, B);
  // the recess and what is in it: two doors, blind arches, five windows, the mosaic
  const edge = (r: number): V2[] => [[C - r, SILL], [C + r, SILL], ...[...arch].reverse().map(([u, v]): V2 => [C + ((u - C) * r) / 2.6, SPRING + ((v - SPRING) * r) / 2.6])]; g.use(CH.honeystone); reveal(g, f, edge(2.6), 0, B / 2, true); reveal(g, f, edge(2.25), B / 2, B, true); hoop(g, f, C, SPRING, 2.25, 2.6, B / 2, n * 2, B / 2, 0, Math.PI); for (const [u0, u1] of [[C - 2.6, C - 2.25], [C + 2.25, C + 2.6]] as const) sheet(g, f, rect(u0, SILL, u1, SPRING), [], B / 2);
  g.quad(f.p(C - 2.6, SILL, 0), f.p(C + 2.6, SILL, 0), f.p(C + 2.6, SILL, B - 0.3), f.p(C - 2.6, SILL, B - 0.3)); pierced(g, b, hi, ASHLAR, rect(C - 2.25, 3.1, C + 2.25, SPRING), [-2, -1, 0, 1, 2].map((i) => win(C + i * 0.87, 0.64, 4.32, 5.68, { k: 0, bars: 0, label: 0, depth: 0.2, sill: false, glass: CH.amber })));
  g.use(CH.honeystone); for (const [u0, u1] of [[C - 2.25, C - 2.075], [C - 0.325, C + 0.325], [C + 2.075, C + 2.25]] as const) sheet(g, b, rect(u0, SILL, u1, 3.1)); g.use(CH.brass); sheet(g, b, [...arch].reverse().map(([u, v]): V2 => [C + ((u - C) * 2.25) / 2.6, SPRING + ((v - SPRING) * 2.25) / 2.6]));
  for (const s of [-1, 1]) { const c = C + s * 1.2, u0 = c - 0.875, u1 = c + 0.875; if (!hi) { g.use(CH.oak); sheet(g, b, rect(u0, SILL, u1, 3.1)); continue; }
    g.use(CH.honeystone); reveal(g, b, rect(u0, SILL, u1, 3.1), 0, -0.24, true); g.use(CH.oak); sheet(g, b, rect(u0, SILL, u1, 2.86), [], -0.24); g.use(CH.iron); sheet(g, b, rect(u0, 2.84, u1, 3.1), [], -0.17); g.quad(b.p(u0, 2.84, -0.24), b.p(u1, 2.84, -0.24), b.p(u1, 2.84, -0.17), b.p(u0, 2.84, -0.17)); doors(g, b.sub(0, f.len, SILL, -0.21), u0 + 0.05, u1 - 0.05, 2.32, 2, { frame: CH.oak, glass: GL.warm, pull: CH.iron, d: 0, panel: 2.05, rail: 0.12, lite: true });
    g.use(CH.iron); for (const v of [0.95, 1.65, 2.35]) for (const [p, q] of [[u0 + 0.08, u0 + 0.6], [u1 - 0.6, u1 - 0.08]] as const) sheet(g, b, rect(p, v, q, v + 0.05), [], -0.165); }
  if (!hi) return;
  steps(g, f, C - 2.95, C + 2.95, 0.15, 2, (SILL - 0.15) / 2, 0.36, 0); g.use(CH.honeystone); slab(g, f, 5.3, 9.42, 13.3, 9.58, 0, 0.12, 'lr'); slab(g, f, 5.3, 5.8, C - 3.15, 5.97, 0, 0.1); slab(g, f, C + 3.15, 5.8, 13.3, 5.97, 0, 0.1); corbels(g, f, 5.3, 13.3, 12, 0.62, CH.honeystone, { round: true, h: 0.55, d: 0.14 });
  hoop(g, f, C, SPRING, 2.62, 3.15, 0.13, 20, 0, 0, Math.PI); g.use(CH.tawny); for (let i = 0; i < 26; i++) { const t = (Math.PI * (i + 0.5)) / 26, c = Math.cos(t), s = Math.sin(t), P = (r: number, o: number): V3 => f.p(C + c * r - s * o, SPRING + s * r + c * o, 0.142); g.quad(P(2.78, -0.09), P(3, -0.09), P(3, 0.09), P(2.78, 0.09)); }
  g.use(CH.honeystone); for (let i = 0; i < 6; i++) { const p = f.p(C + (i - 2.5) * 1.2, 0, 0.07); g.cylinder([p[0], 9.58, p[2]], [p[0], 10.6, p[2]], 0.075, 0.075, 5, false); g.cylinder([p[0], 10.6, p[2]], [p[0], 10.78, p[2]], 0.08, 0.15, 5, 'top'); }
  for (const s of [-1, 1]) for (const [r, d] of [[2.5, -0.1], [2.5, -0.27], [2.15, B + 0.12], [2.15, B + 0.28]] as const) { const p = f.p(C + s * r, 0, d); g.cylinder([p[0], SILL + 0.45, p[2]], [p[0], SPRING - 0.25, p[2]], 0.085, 0.085, 6, false); g.cylinder([p[0], SPRING - 0.28, p[2]], [p[0], SPRING, p[2]], 0.09, 0.15, 6, 'top'); g.cylinder([p[0], SILL, p[2]], [p[0], SILL + 0.46, p[2]], 0.15, 0.1, 6, 'top'); }
  for (const u of [-2.16, -0.2, 0, 0.2, 2.16]) { const p = b.p(C + u, 0, 0.12); g.cylinder([p[0], 1.05, p[2]], [p[0], 2.8, p[2]], 0.09, 0.09, 6, false); } slab(g, b, C - 0.325, SILL, C + 0.325, 1.08, 0, 0.24); slab(g, b, C - 0.36, 2.78, C + 0.36, 3.12, 0, 0.26); slab(g, b, C - 2.25, 3.12, C + 2.25, 3.3, 0, 0.12); corbels(g, b, C - 2.25, C + 2.25, 3.44, 0.4, CH.honeystone, { h: 0.16, d: 0.16 });
  for (let i = 0; i < 8; i++) { const c = C + (i - 3.5) * 0.55; hoop(g, b, c, 3.95, 0.17, 0.25, 0.05, 5, 0, 0, Math.PI, true); for (const s of [-1, 1]) slab(g, b, c + s * 0.21 - 0.04, 3.66, c + s * 0.21 + 0.04, 3.95, 0, 0.05, 'tb'); } slab(g, b, C - 2.25, 4.17, C + 2.25, 4.3, 0, 0.13, 'lr'); slab(g, b, C - 2.25, 5.74, C + 2.25, SPRING, 0, 0.13, 'lr');
  mosaic(g, b); for (const s of [-1, 1]) { const u = C + s * 2.85; g.use(CH.iron); slab(g, f, u - 0.05, 3.25, u + 0.05, 3.5, 0, 0.34); slab(g, f, u - 0.15, 3.2, u + 0.15, 3.28, 0.16, 0.46); slab(g, f, u - 0.12, 2.72, u + 0.12, 2.78, 0.19, 0.43); g.use(CH.amber); slab(g, f, u - 0.11, 2.78, u + 0.11, 3.2, 0.2, 0.42, 'tb'); }
}
/** Two rails with little posts between them, square gaps to see through. */
function balustrade(g: Geo, hi: boolean, f: Face, u0: number, u1: number, v: number, h: number): void {
  if (!hi) { slab(g, f, u0, v, u1, v + h, -0.4, 0.05, 'lrb'); return; } for (const [a, b] of [[v, v + 0.2], [v + h - 0.22, v + h]] as const) { slab(g, f, u0, a, u1, b, -0.35, 0.08, 'lr'); g.quad(f.p(u1, a, -0.35), f.p(u0, a, -0.35), f.p(u0, b, -0.35), f.p(u1, b, -0.35)); }
  const n = 16, w = (u1 - u0) / n; for (let i = 0; i <= n; i++) { const u = Math.min(u1 - 0.13, Math.max(u0 + 0.13, u0 + i * w)); slab(g, f, u - 0.13, v + 0.2, u + 0.13, v + h - 0.22, -0.28, 0, 'tb'); g.quad(f.p(u + 0.13, v + 0.2, -0.28), f.p(u - 0.13, v + 0.2, -0.28), f.p(u - 0.13, v + h - 0.22, -0.28), f.p(u + 0.13, v + h - 0.22, -0.28)); }
}
/** A plain drawing of our own of what the mosaic shows: hills, a rider on a white horse with a red cloak, the green dragon. In (u, v) from the middle of its foot. */
function mosaic(g: Geo, b: Face): void {
  const draw = (m: number, d: number, ...p: V2[]): void => { g.use(m); sheet(g, b, p.map(([u, v]): V2 => [C + u, SPRING + v]), [], d); };
  draw(CH.honeystone, 0.012, [-2.1, 0.02], [2.1, 0.02], [2.02, 0.42], [1.2, 0.34], [0.4, 0.5], [-0.5, 0.36], [-1.3, 0.5], [-2, 0.4]); draw(CH.sand, 0.018, [-1.95, 0.4], [-1.05, 0.4], [-1.5, 1.05]); draw(CH.lead, 0.018, [1.05, 0.4], [1.6, 0.4], [1.6, 1.05], [1.45, 1.05], [1.45, 0.9], [1.2, 0.9], [1.2, 1.15], [1.05, 1.15]);
  draw(CH.copper, 0.026, [-1, 0.1], [0.1, 0.06], [0.62, 0.2], [0.72, 0.42], [0.46, 0.34], [0, 0.24], [-0.6, 0.26]); draw(CH.stone, 0.034, [-0.72, 0.62], [-0.5, 0.36], [-0.42, 0.62], [0.12, 0.58], [0.42, 0.3], [0.38, 0.72], [0.62, 1.3], [0.82, 1.22], [0.6, 1.52], [0.42, 1.5], [0.16, 0.98], [-0.5, 1.02]);
  draw(CH.scarlet, 0.042, [-0.9, 1], [-0.16, 1.02], [0.06, 1.55], [-0.12, 1.62], [-0.5, 1.35]); draw(CH.blue, 0.05, [-0.16, 0.92], [0.12, 0.92], [0.14, 1.58], [-0.06, 1.6]); draw(CH.honeystone, 0.054, [-0.06, 1.6], [0.14, 1.58], [0.12, 1.82], [-0.04, 1.84]);
}
/** The low rendered building behind, its flat roof a terrace with a rail. */
function annex(g: Geo, hi: boolean): void {
  for (const [q, h, holes] of [[Face.from(3.6, W, 14.8, W), 5.5, []], [Face.from(14.8, W, 20.4, W), 8.2, []], [Face.from(20.4, -W, 14.8, -W), 8.2, [3]], [Face.from(14.8, -W, 3.6, -W), 5.5, [3, 7.5]], [Face.from(20.4, W, 20.4, -W), 8.2, [3, 7, 11, 15]]] as const) { pierced(g, q, hi, PLAIN, rect(0, 0, q.len, h), holes.map((u) => win(u, 1.7, 1.5, 2.9, { k: 0, bars: 0, label: 0, depth: 0.16, glass: CH.amber }))); if (hi) { g.use(CH.tin); slab(g, q, 0, h - 0.12, q.len, h + 0.05, -0.1, 0.1, 'lr'); if (h < 6) rail(g, hi, q, 0.2, q.len - 0.2, h + 0.05, 1, 0.3); } }
  g.use(CH.stucco); sheet(g, Face.from(14.8, -W, 14.8, W), rect(0, 5.4, 2 * W, 8.2)); g.use(CH.lead); g.quad([3.6, 5.5, -W], [3.6, 5.5, W], [14.8, 5.5, W], [14.8, 5.5, -W]); g.quad([14.8, 8.2, -W], [14.8, 8.2, W], [20.4, 8.2, W], [20.4, 8.2, -W]);
}

const R = (r: number[]): number[] => ccw(r.map((v, i) => v + (i % 2 ? OZ : OX)));
export const stGeorgesGreek: LandmarkDef = {
  id: 'st-georges-greek', name: "St. George's Greek Orthodox Church", x: OX, z: OZ, yaw: 0,
  blurb: 'Built in 1897 by John Wilson Siddall as the Holy Blossom synagogue, a Greek Orthodox church since 1937. Three copper domes, a Romanesque front of sandstone and brick, and inside walls covered with Byzantine paintings.',
  clear: [R(ringRect(-16, -9.8, 21, 9.8))], view: lookFrom(501, -1024, 517, -1036),
  build: () => ({
    geo: build(true), far: build(false),
    solid: [R([X, -W, X, -2.6, X + 0.95, -2.6, X + 0.95, 2.6, X, 2.6, X, W, -9.7, W, -9.7, -W]), R(ringRect(-9.8, -5, -8.4, 5)), R(EIGHT), R(ringRect(3.6, -W, 20.4, W))],
    lights: [{ pos: [X - 0.5, 3, -2.85], color: [1, 0.76, 0.46], intensity: 12, range: 9 }, { pos: [X - 0.5, 3, 2.85], color: [1, 0.76, 0.46], intensity: 12, range: 9 }],
  }),
};
