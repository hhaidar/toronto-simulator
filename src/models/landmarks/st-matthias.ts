/**
 * St. Matthias on Bellwoods Avenue, 1873, by Frank Darling: a small, steep-roofed brick church, red with bands and arch stones of yellow brick, a round window in the gable, wide eaves on
 * painted brackets and a shingled canopy over the door. Outline and levels follow OpenStreetMap and the City's survey of 2026, the west front one photograph; the long sides, the choir and
 * the north wing are a guess in the manner of the front (docs/credits/churches-west.md).
 */
import { Geo, type V2, type V3 } from '../../core/geo.ts';
import { M } from '../../core/materials.ts';
import { CH, cross, door, facet, lancet, pierced, rose, slope, win, type Dress, type Win } from './church-kit.ts';
import { Face, beam, clean, lookFrom, rect, ringRect, sheet, slab } from './kit.ts';
import type { LandmarkDef } from './types.ts';

const OX = -2306, OZ = -782, F = (ax: number, az: number, bx: number, bz: number): Face => Face.from(ax - OX, az - OZ, bx - OX, bz - OZ), P = (x: number, y: number, z: number): V3 => [x - OX, y, z - OZ], RR = (x0: number, z0: number, x1: number, z1: number): number[] => ringRect(x0 - OX, z0 - OZ, x1 - OX, z1 - OZ);
const RED = CH.red, PALE = CH.buff, WOOD = CH.plum, T: Dress = { wall: RED, trim: CH.buff, roof: CH.slate, metal: CH.plum };
const light = (c: number, w: number, v0: number, vs: number, o: Partial<Win> = {}): Win => win(c, w, v0, vs, { k: 0.5, label: 0, bars: 4, depth: 0.2, head: 'none', ...o });

/** Yellow stones in an arch, every second one left red, between two radii round (c, v). */
function stones(g: Geo, f: Face, c: number, v: number, r0: number, r1: number, n: number, d = 0.02): void { g.use(PALE); for (let i = 0; i < n; i += 2) { const p = (r: number, k: number): V3 => { const a = Math.PI - (Math.PI * k) / n; return f.p(c + Math.cos(a) * r, v + Math.sin(a) * r, d); }; g.quad(p(r0, i), p(r0, i + 1), p(r1, i + 1), p(r1, i)); } }
/** A band of yellow courses from u0 to u1, open where something cuts it. */
function band(g: Geo, f: Face, u0: number, u1: number, v: number, h: number, gaps: readonly (readonly [number, number])[] = [], d = 0.012): void { g.use(PALE); let u = u0; for (const [a, b] of [...gaps, [u1, u1] as const]) { if (a - u > 0.05) sheet(g, f, rect(u, v, a, v + h), [], d); u = b; } }

const X0 = -2323.7, XC = -2303, X1 = -2287.7, ZS = -768.9, ZN = -778.5, ZM = (ZS + ZN) / 2, E = 3.4, R = 9, CS = -768.1, CN = -780.8, CM = (CS + CN) / 2, CR = 10.2, WX0 = -2307.2, WX1 = -2297.7, WM = (WX0 + WX1) / 2, WZ = -798.6, WR = 8.6, OUT = 0.95;
function front(g: Geo, hi: boolean): void {
  const f = F(X0, ZN, X0, ZS), L = f.len, m = L / 2, k = (R - E) / m, side = [m - 3, m + 3], half = (v: number): number => (R - v) / k;
  pierced(g, f, hi, T, [[0, 0], [L, 0], [L, E], [m, R], [0, E]], [door(m, 1.75, 2.25, { k: 0.5, sill: 0.25, orders: 1, head: 'oak', door: CH.oak, label: 0, tread: 0, panes: false }), rose(m, 5.35, 0.98, { spokes: 0, ring: 0.1, depth: 0.22 }), ...side.map((u) => light(u, 0.84, 1.4, 3.65))]);
  if (!hi) { band(g, f, 0, L, 3.2, 0.2, [[m - 3.5, m - 2.5], [m + 2.5, m + 3.5]], 0.02); return; }
  // bands, chequer, arch stones
  for (const [v, h, gaps] of [[1.22, 0.16, [[m - 1.35, m + 1.35]]], [1.95, 0.15, [[m - 3.42, m - 2.58], [m - 1.35, m + 1.35], [m + 2.58, m + 3.42]]], [3.3, 0.15, [[m - 3.72, m - 2.28], [m + 2.28, m + 3.72]]], [4.6, 0.16, [[m - 1.18, m + 1.18]]], [5.3, 0.08, [[m - 1.55, m + 1.55]]], [5.54, 0.08, [[m - 1.55, m + 1.55]]], [6.98, 0.15, []], [7.86, 0.1, []]] as [number, number, [number, number][]][]) { const w = v < E ? m : half(v + h) - 0.05; band(g, f, m - w, m + w, v, h, gaps); }
  g.use(PALE); for (let u = 1.6; u < half(5.6); u += 0.26) for (const s of [-1, 1]) sheet(g, f, rect(m + s * u - 0.065, 5.38, m + s * u + 0.065, 5.54), [], 0.012);
  stones(g, f, m, 5.35, 1.08, 1.5, 23); g.use(PALE); for (const u of [m - 1.5, m + 1.29]) sheet(g, f, rect(u, 4.62, u + 0.21, 5.35), [], 0.02); for (const u of side) stones(g, f, u, 3.65, 0.44, 0.82, 15);
  // four slits in the peak, five little niches under the round window
  g.use(CH.dark); for (const u of [-0.48, -0.16, 0.16, 0.48]) sheet(g, f, rect(m + u - 0.07, 7.16, m + u + 0.07, 7.8 - Math.abs(u) * 0.35), [], 0.014); for (let i = -2; i <= 2; i++) sheet(g, f, lancet(m + i * 0.42, 0.22, 3.62, 4.12, 0.5, 5), [], 0.014); g.use(PALE); slab(g, f, m - 1.18, 3.42, m + 1.18, 3.56, 0, 0.09); sheet(g, f, rect(m - 1.18, 4.32, m + 1.18, 4.42), [], 0.02);
  // stepped yellow stones at the feet of the gable, sills
  for (const s of [0, 1]) for (const [v, w] of [[2.5, 0.5], [2.72, 0.8], [2.94, 1.05]] as const) sheet(g, f, rect(s ? L - w : 0, v, s ? L : w, v + 0.2), [], 0.014);
  // canopy on brackets
  const c0 = m - 1.55, c1 = m + 1.55, A = f.p(c0, 2.55, 1.35), B = f.p(c1, 2.55, 1.35), C = f.p(c1, 3.4, 0), D = f.p(c0, 3.4, 0); g.use(CH.honeystone); facet(g, null, A, B, C, D); g.use(WOOD); facet(g, f.p(m, 9, 1), f.p(c0, 2.47, 1.35), f.p(c1, 2.47, 1.35), f.p(c1, 3.32, 0), f.p(c0, 3.32, 0)); slab(g, f, c0, 2.44, c1, 2.56, 1.33, 1.41, ''); for (const u of [c0 + 0.04, c1 - 0.04]) { beam(g, f.p(u, 2.48, 1.35), f.p(u, 3.34, 0), 0.08, 0.1); beam(g, f.p(u, 1.75, 0.05), f.p(u, 2.42, 0.95), 0.1, 0.13); slab(g, f, u - 0.06, 1.6, u + 0.06, 3.2, 0, 0.1); slab(g, f, u - 0.05, 2.4, u + 0.05, 2.52, 0.1, 1.33, ''); }
}
/** Wide verge on brackets: boards along both slopes, painted timber beneath. */
function verge(g: Geo, hi: boolean, f: Face, r: number, foot: number, n = 3): void {
  const m = f.len / 2, k = (r - E) / m, o = foot; g.use(WOOD); for (const s of [-1, 1]) { beam(g, f.p(m + s * (m + o), E - o * k - 0.1, OUT), f.p(m, r - 0.1, OUT), 0.07, 0.28); if (!hi) continue; const inn = (u: number, d: number): V3 => f.p(m + s * u, r - u * k - 0.04, d); facet(g, f.p(m, 30, 0), inn(0, 0), inn(0, OUT), inn(m + o, OUT), inn(m + o, 0)); for (let i = 0; i < n; i++) { const u = m * (0.28 + (i * 0.68) / (n - 1)), v = r - u * k - 0.16; beam(g, f.p(m + s * u, v - 0.05, 0), f.p(m + s * u, v - 0.05, OUT), 0.12, 0.14); beam(g, f.p(m + s * u, v - 0.95, 0.06), f.p(m + s * u, v - 0.12, 0.72), 0.12, 0.13); slab(g, f, m + s * u - 0.06, v - 1.05, m + s * u + 0.06, v, 0, 0.1); g.use(PALE); slab(g, f, m + s * u - 0.1, v - 1.2, m + s * u + 0.1, v - 1.05, 0, 0.13, ''); g.use(WOOD); } }
}
function body(g: Geo, hi: boolean): void {
  const wall = (f: Face, us: readonly number[]): void => { pierced(g, f, hi, T, rect(0, 0, f.len, E), us.flatMap((u) => [light(u - 0.42, 0.6, 1.35, 2.55), light(u + 0.42, 0.6, 1.35, 2.55)])); if (hi) { band(g, f, 0, f.len, 1.12, 0.16); band(g, f, 0, f.len, 2.35, 0.14, us.map((u) => [u - 0.78, u + 0.78] as const)); for (const u of us) for (const s of [-0.42, 0.42]) stones(g, f, u + s, 2.55, 0.32, 0.56, 9); } }, every = (f: Face, n: number): number[] => Array.from({ length: n }, (_, i) => ((i + 0.5) * f.len) / n);
  const s = F(X0, ZS, XC, ZS), n = F(WX0, ZN, X0, ZN); wall(s, every(s, 5)); wall(n, every(n, 4)); const cs = F(XC, CS, X1, CS), cn = F(X1, CN, WX1, CN), ww = F(WX0, WZ, WX0, ZN), we = F(WX1, CN, WX1, WZ); wall(cs, every(cs, 4)); wall(cn, every(cn, 2)); wall(ww, every(ww, 4)); wall(we, every(we, 4));
  // east gable with a tall window of three lights, gable of the wing, gable of the choir above the nave
  const e = F(X1, CS, X1, CN), w = F(WX1, WZ, WX0, WZ), em = e.len / 2, wm = w.len / 2; pierced(g, e, hi, T, [[0, 0], [e.len, 0], [e.len, E], [em, CR], [0, E]], [light(em - 1.15, 0.8, 2.6, 4.9), light(em, 0.9, 2.6, 5.7), light(em + 1.15, 0.8, 2.6, 4.9)]); pierced(g, w, hi, T, [[0, 0], [w.len, 0], [w.len, E], [wm, WR], [0, E]], [light(wm - 1.3, 0.8, 1.4, 3.1), light(wm + 1.3, 0.8, 1.4, 3.1), rose(wm, 5.2, 0.6, { spokes: 0, ring: 0.1, depth: 0.2 })]); if (hi) { band(g, e, 0, e.len, 1.6, 0.16); band(g, w, 0, w.len, 1.18, 0.16); stones(g, w, wm, 5.2, 0.7, 1, 15); for (const [u, v, r] of [[em - 1.15, 4.9, 0.42], [em, 5.7, 0.47], [em + 1.15, 4.9, 0.42]] as const) stones(g, e, u, v, r, r + 0.3, 11); for (const u of [wm - 1.3, wm + 1.3]) stones(g, w, u, 3.1, 0.42, 0.74, 11); }
  const q = F(XC, CN, XC, CS), qm = q.len / 2; g.use(RED); sheet(g, q, [[0, 0], [q.len, 0], [q.len, E], [qm, CR], [0, E]]);
  // roofs with wide eaves
  const roof = (x0: number, x1: number, zn: number, zs: number, r: number): void => { const m = (zn + zs) / 2, o = 0.6, y = E - (o * (r - E)) / (zs - m); slope(g, hi, P(x0, y, zs + o), P(x1, y, zs + o), P(x1, r, m), P(x0, r, m), CH.slate, { gutter: CH.lead }); slope(g, hi, P(x1, y, zn - o), P(x0, y, zn - o), P(x0, r, m), P(x1, r, m), CH.slate, { gutter: CH.lead }); if (hi) { g.use(WOOD); for (const s of [-1, 1]) { const w = s < 0 ? zn : zs; facet(g, P(x0, 40, m), P(x0, y - 0.03, w + s * o), P(x1, y - 0.03, w + s * o), P(x1, E - 0.03, w), P(x0, E - 0.03, w)); } } };
  roof(X0 - OUT, XC, ZN, ZS, R); roof(XC - 0.3, X1 + 0.5, CN, CS, CR); { const o = 0.6, y = E - (o * (WR - E)) / (WX1 - WM), z1 = CM; slope(g, hi, P(WX0 - o, y, WZ - OUT), P(WX0 - o, y, z1), P(WM, WR, z1), P(WM, WR, WZ - OUT), CH.slate, { gutter: CH.lead }); slope(g, hi, P(WX1 + o, y, z1), P(WX1 + o, y, WZ - OUT), P(WM, WR, WZ - OUT), P(WM, WR, z1), CH.slate, { gutter: CH.lead }); if (hi) { g.use(WOOD); for (const [w, s] of [[WX0, -1], [WX1, 1]] as const) facet(g, P(WM, 40, WZ), P(w + s * o, y - 0.03, WZ - OUT), P(w + s * o, y - 0.03, ZN), P(w, E - 0.03, ZN), P(w, E - 0.03, WZ - OUT)); } }
}
function garden(g: Geo): void {
  // lawn, the path to the door, and the iron fence between the church and the house south of it
  g.use(M.grass); for (const r of [RR(-2330, -798.6, WX0, -779), RR(-2330, -779, X0, -775), RR(-2330, -772.3, X0, -768.6)]) g.cap(r, 0.17); const x0 = -2330 - OX, x1 = X0 - 0.2 - OX, z = -768.35 - OZ; g.use(CH.iron); for (const v of [0.27, 0.94]) g.box((x0 + x1) / 2, v, z, x1 - x0, 0.03, 0.03, 'xX'); for (let x = x0 + 0.06; x < x1; x += 0.16) { g.box(x, 0.62, z, 0.02, 0.98, 0.02, 'yY'); g.box(x, 1.16, z, 0.045, 0.1, 0.024, 'y'); }
}
function build(hi: boolean): Geo {
  const g = new Geo(); front(g, hi); body(g, hi); verge(g, hi, F(X0, ZN, X0, ZS), R, 0.6); verge(g, hi, F(WX1, WZ, WX0, WZ), WR, 0.6); if (hi) garden(g); const f = F(X0, ZN, X0, ZS); cross(g, f, f.len / 2, R - 0.05, OUT - 0.1, 1.35, WOOD, { t: 0.13 }); return clean(g);
}

export const stMatthias: LandmarkDef = {
  id: 'st-matthias', name: 'St. Matthias, Bellwoods', blurb: 'Frank Darling was a young man when he drew this little brick church in 1873; later he built banks all over Canada.', x: OX, z: OZ, yaw: 0,
  clear: [ringRect(-2324.2, -779.2, -2287, -767.7), ringRect(-2307.8, -799.2, -2297.2, -778)], view: lookFrom(-2334, -764, -2322, -774),
  build() { return { geo: build(true), far: build(false), solid: [RR(X0, ZN, XC, ZS), RR(XC, CN, X1, CS), RR(WX0, WZ, WX1, CN)].map((r) => r.map((v, i) => v + (i % 2 ? OZ : OX))) }; },
};
