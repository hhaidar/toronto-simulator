/**
 * Fire Station 315 at 132 Bellevue Avenue, born in 1878 as No. 8 Hose Station: a red hall with dressings of yellow brick under a gable, and at its corner to College Street the tall tower of 1899 in
 * which the hoses hung to dry, with a dark metal storey for four clocks, an open lookout and a low copper roof. Burned in 1972 and built again after the old drawings, with a flat hall of three more
 * engine doors to the south. Plan after OpenStreetMap, heights after the City's survey, the rest after photographs (docs/credits/north-west.md). The model stands square, x into the street and z south; `yaw` turns it.
 */
import { Geo, type V2, type V3 } from '../../core/geo.ts';
import { defineMaterial, M } from '../../core/materials.ts';
import { GREY, op, quoins, stonewall, type Op } from './campus-mullions.ts';
import { CH, corbels, hoop, lancet, slope, type Dress } from './church-kit.ts';
import { flagOnPole } from './dress.ts';
import { Face, TAU, arch, beam, circle, clean, hands, lerp, lookFrom, rect, reveal, ringRect, sheet, skirt, slab, sweep, text, textWidth, worldRing } from './kit.ts';
import { GL, L } from './mats.ts';
import type { LandmarkDef } from './types.ts';

/** Origin: south-east corner of the old hall, on the pavement of Bellevue Avenue. */
const OX = -1514.72, OZ = -1592.78, YAW = -0.0463, W = worldRing(OX, OZ, YAW), F = (ax: number, az: number, bx: number, bz: number): Face => Face.from(ax, az, bx, bz);
const RED = CH.red, BUFF = CH.honeystone, ORANGE = defineMaterial('lm.f315.door', { color: [0.72, 0.33, 0.07], rough: 0.5 }), CLOCK = defineMaterial('lm.f315.clock', { color: [0.115, 0.15, 0.13], rough: 0.55, metal: 0.2 });
const T: Dress = { ...GREY, wall: RED, trim: BUFF, roof: CH.slate, metal: CH.copper, frame: M.paintWhite }, G = 0.15;
/** Old hall: length, depth, eave, ridge. */
const HX = -17.33, HZ = -8.57, E = 7.9, R = 10.7, M0 = HZ / 2;
/** Middle of the tower, half its foot, half its shaft; where foot, brick, clocks and lookout end. */
const TX = -1.95, TZ = -9.55, B = 2, S = 1.72, FOOT = 7.3, BRICK = 20.9, DIALS = 25, TOP = 30;
const sash = (c: number, w: number, v: number, t: number, o: Partial<Op> = {}): Op => op(c, w, v, t, { rise: w * 0.14, r: 0.2, deep: 0.16, x: [0.5], lite: true, ...o });
const sides = (h: number): Face[] => Face.ring(ringRect(TX - h, TZ - h, TX + h, TZ + h));

/** Engine door under a low arch: orange boards, two rows of small panes at the top. */
function engine(g: Geo, hi: boolean, f: Face, a: number, b: number, v: number, rise: number): void {
  g.use(ORANGE); const q = arch(a, G, b, v, rise, hi ? 10 : 4), D = hi ? -0.26 : 0.05; sheet(g, f, q, [], D); if (!hi) { g.use(GL.warm); sheet(g, f, rect(a + 0.2, v - 0.8, b - 0.2, v - 0.1), [], 0.08); return; }
  const n = 4, w = (b - a) / n; for (let i = 0; i < n; i++) { const p = a + i * w + 0.07, e = p + w - 0.14; g.use(ORANGE); slab(g, f, p, G + 0.12, e, G + 1.15, D, D + 0.05, 'b'); slab(g, f, p, G + 1.3, e, G + 2.1, D, D + 0.05, 'b'); g.use(GL.warm); for (let r = 0; r < 2; r++) for (let k = 0; k < 2; k++) sheet(g, f, rect(p + 0.04 + (k * (e - p)) / 2, v - 1.02 + r * 0.5, p - 0.04 + ((k + 1) * (e - p)) / 2, v - 0.6 + r * 0.5), [], D + 0.022); g.use(CLOCK); if (i) slab(g, f, a + i * w - 0.015, G, a + i * w + 0.015, v, D, D + 0.03, 'tb'); }
}
/** Keystone and springers of yellow brick over a low arch. */
function key(g: Geo, f: Face, c: number, v: number): void { g.use(BUFF); g.quad(f.p(c - 0.09, v - 0.03, 0.06), f.p(c + 0.09, v - 0.03, 0.06), f.p(c + 0.15, v + 0.36, 0.06), f.p(c - 0.15, v + 0.36, 0.06)); g.quad(f.p(c - 0.15, v + 0.36, 0.06), f.p(c + 0.15, v + 0.36, 0.06), f.p(c + 0.15, v + 0.36, 0), f.p(c - 0.15, v + 0.36, 0)); g.quad(f.p(c - 0.09, v - 0.03, 0), f.p(c - 0.09, v - 0.03, 0.06), f.p(c - 0.15, v + 0.36, 0.06), f.p(c - 0.15, v + 0.36, 0)); g.quad(f.p(c + 0.09, v - 0.03, 0.06), f.p(c + 0.09, v - 0.03, 0), f.p(c + 0.15, v + 0.36, 0), f.p(c + 0.15, v + 0.36, 0.06)); }

function hall(g: Geo, hi: boolean): void {
  // front to Bellevue Avenue: the gable, cut off by the tower on its right
  const f = F(0, 0, 0, TZ + B), L0 = f.len, m = -M0, up = (u: number): number => R - ((R - E) * Math.abs(u - m)) / m, a = 2.05, b = 5.85, v = 3.55, c = (a + b) / 2;
  const ops = [sash(1.12, 0.62, 1.15, 3.1), sash(6.72, 0.62, 1.15, 3.1), sash(c - 1.15, 1, 5.75, 7.5), sash(c + 1.15, 1, 5.75, 7.5)];
  stonewall(g, hi, f, T, [[0, 0], [L0, 0], [L0, up(L0)], [m, R], [0, E]], [...ops, { c, w: b - a, v: G, t: v, rise: 0.5, r: 0.3, deep: 0.26, fill: ORANGE, sill: false, lite: true }]); engine(g, hi, f, a, b, v, 0.5);
  g.use(BUFF); slab(g, f, 0, 0, 0.5, E, 0, 0.07, 'b'); slab(g, f, 0, 4.42, L0, 4.58, 0, 0.09, 'lr'); slab(g, f, 0, 5.36, L0, 5.5, 0, 0.09, 'lr'); if (hi) { for (const q of ops) key(g, f, q.c, q.t + q.rise!); key(g, f, c, v + 0.5); slab(g, f, 0, 0, a - 0.3, 0.7, 0, 0.1, 'b'); slab(g, f, b + 0.3, 0, L0, 0.7, 0, 0.1, 'b'); }
  // round window in the peak, the name on a white board
  g.use(GL.dim); sheet(g, f, circle(m, 9.02, 0.42, hi ? 16 : 6), [], 0.03); g.use(BUFF); if (hi) { hoop(g, f, m, 9.02, 0.42, 0.68, 0.09, 16, 0); g.use(M.paintWhite); slab(g, f, m - 0.02, 8.6, m + 0.02, 9.44, 0.03, 0.05, 'tb'); slab(g, f, m - 0.42, 9, m + 0.42, 9.04, 0.03, 0.05, 'lr'); }
  g.use(M.paintWhite); slab(g, f, 0.85, 4.62, 6.95, 5.32, 0, 0.11); if (hi) { const t = 'NO 8 HOSE STATION', h = 0.4, sx = 0.95, track = (5.5 / h - textWidth(t, 1, 0.19, 0, sx)) / 13; text(g, f, t, 3.9, 4.77, h, { center: true, weight: 0.19, sx, track, depth: 0.02, d: 0.112, face: M.paintBlack, side: M.paintBlack }); }
  // coping of yellow brick along both gables
  const k = (R - E) / m; for (const [q, u1] of [[f, L0], [F(HX, HZ, HX, 0), -HZ]] as const) { g.use(BUFF); beam(g, q.p(-0.12, E - 0.12 * k + 0.1, -0.14), q.p(m, R + 0.1, -0.14), 0.5, 0.3, [0.001, 1, 0]); beam(g, q.p(m, R + 0.1, -0.14), q.p(u1 + (u1 > 8 ? 0.12 : 0), R + 0.1 - (u1 + (u1 > 8 ? 0.12 : 0) - m) * k, -0.14), 0.5, 0.3, [0.001, 1, 0]); }
  // side to College Street, back gable, what shows above the low hall
  const n = F(TX - B, HZ, HX, HZ), us = [1.6, 4.3, 7, 9.7, 12.1], no = us.flatMap((u) => [sash(u, 1, 1.35, 3.3), sash(u, 1, 5.2, 7)]); stonewall(g, hi, n, T, [0, E], no); if (hi) for (const q of no) key(g, n, q.c, q.t + q.rise!);
  g.use(BUFF); for (const u of [2.95, 5.65, 8.35, 10.9]) slab(g, n, u - 0.24, 0, u + 0.24, E - 0.35, 0, 0.09, 'b'); slab(g, n, n.len - 0.5, 0, n.len, E - 0.35, 0, 0.09, 'b'); slab(g, n, 0, 4.2, n.len, 4.36, 0, 0.11, 'lr'); if (hi) { slab(g, n, 0, 0, n.len, 0.7, 0, 0.12, 'b'); corbels(g, n, 0, n.len, E - 0.32, 0.34, BUFF, { d: 0.1, h: 0.2 }); }
  const w = F(HX, HZ, HX, 0); stonewall(g, hi, w, T, [[0, 0], [w.len, 0], [w.len, E], [m, R], [0, E]], [sash(2.6, 1, 5.9, 7.5), sash(5.9, 1, 5.9, 7.5), sash(3, 1, 1.35, 3.3)]); const s = F(HX, 0, 0, 0); stonewall(g, hi, s, T, [0, E], [sash(13.6, 1, 6, 7.3), sash(9, 1, 6.2, 7.3), sash(4.4, 1, 6.2, 7.3)]);
  for (const o of [-1, 1]) { const z = o > 0 ? 0 : HZ, z1 = z + o * 0.22, y = E - 0.22 * k, A: V3 = [HX + 0.36, y, z1], C: V3 = [-0.36, y, z1]; slope(g, hi, A, C, [-0.36, R, M0], [HX + 0.36, R, M0], CH.slate, { gutter: CH.lead }); }
}

function tower(g: Geo, hi: boolean): void {
  // foot: corners clasped by stepped buttresses, orange door to Bellevue Avenue, sash to College Street, a round window above either
  sides(B).forEach((f, i) => { // west, south, east, north
    const m = f.len / 2, open = i === 2, seen = i > 1, ops: Op[] = !seen ? [] : open ? [{ c: m, w: 1.3, v: G, t: 2.55, k: 0.5, r: 0.24, deep: 0.3, fill: GL.warm, sill: false, lite: true }] : [sash(m, 1.1, 1.3, 3.2)]; stonewall(g, hi, f, T, [0, FOOT], ops); if (!seen && i) return;
    if (seen) { g.use(GL.dim); sheet(g, f, circle(m, 5.05, 0.5, hi ? 16 : 6), [], 0.03); g.use(BUFF); if (hi) hoop(g, f, m, 5.05, 0.5, 0.8, 0.1, 16, 0); }
    if (hi && open) { g.use(ORANGE); for (const s of [-1, 1]) { const a = m + (s < 0 ? -0.65 : 0.02), b = a + 0.63; slab(g, f, a, G, b, 2.5, -0.3, -0.24, 'lrb'); slab(g, f, a + 0.1, G + 0.15, b - 0.1, 1.15, -0.24, -0.2); } g.use(GL.warm); for (const s of [-0.55, 0.12]) sheet(g, f, rect(m + s, 1.35, m + s + 0.43, 2.35), [], -0.22); g.use(M.concrete); slab(g, f, m - 0.85, 0.02, m + 0.85, G, -0.3, 0.35); }
    g.use(BUFF); if (hi) { slab(g, f, 0, 3.95, f.len, 4.1, 0, 0.1, 'lr'); if (open) { slab(g, f, 0.4, 0, m - 0.9, 0.7, 0, 0.1, 'b'); slab(g, f, m + 0.9, 0, f.len - 0.4, 0.7, 0, 0.1, 'b'); } else slab(g, f, 0, 0, f.len, 0.7, 0, 0.1, 'b'); corbels(g, f, 0, f.len, 6.75, 0.36, BUFF, { d: 0.16, h: 0.42, round: true }); }
    for (const u of [0, f.len - 0.55]) { g.use(RED); slab(g, f, u, 0, u + 0.55, 3.4, 0, 0.3, 'tb'); slab(g, f, u, 3.4, u + 0.55, 6, 0, 0.16, 'tb'); g.use(CH.plum); g.quad(f.p(u, 3.4, 0.3), f.p(u + 0.55, 3.4, 0.3), f.p(u + 0.55, 3.75, 0.16), f.p(u, 3.75, 0.16)); g.quad(f.p(u, 6, 0.16), f.p(u + 0.55, 6, 0.16), f.p(u + 0.55, 6.35, 0), f.p(u, 6.35, 0)); for (const e of [u, u + 0.55]) { const q: V3[] = [f.p(e, 3.4, 0.16), f.p(e, 3.4, 0.3), f.p(e, 3.75, 0.16)], r: V3[] = [f.p(e, 6, 0), f.p(e, 6, 0.16), f.p(e, 6.35, 0)]; for (const t of [q, r]) if (e === u) g.face3(t[0]!, t[1]!, t[2]!); else g.face3(t[1]!, t[0]!, t[2]!); } }
  });
  g.use(CH.copper); const ring = (h: number): number[] => ringRect(TX - h, TZ - h, TX + h, TZ + h); skirt(g, ring(B + 0.2), FOOT - 0.02, ring(S), FOOT + 0.75); g.use(BUFF); for (const f of sides(B + 0.2)) slab(g, f, 0, FOOT - 0.2, f.len, FOOT - 0.02, -0.2, 0, 'lr');
  // shaft: three storeys between courses of rough brownstone; long oval lights, one round-headed sash, a pair of them
  const y1 = 11.5, y2 = 14.9, y3 = 18.6; sides(S).forEach((f) => {
    const m = f.len / 2, tall = (c: number, w: number, v: number, t: number): Op => op(c, w, v, t, { k: 0.5, r: 0.17, deep: 0.16, x: [0.5], lite: true }); stonewall(g, hi, f, T, [FOOT + 0.7, BRICK], [tall(m, 0.95, 12.15, 13.6), tall(m - 0.68, 0.66, 15.75, 17.35), tall(m + 0.68, 0.66, 15.75, 17.35)]);
    for (const s of [-1, 1]) { const c = m + s * 0.72, q = (r: number, h: number): V2[] => { const o: V2[] = [], n = hi ? 5 : 2; for (let i = 0; i <= n; i++) { const t = (i / n) * Math.PI; o.push([c + Math.cos(t) * r, 10.15 + h + Math.sin(t) * r]); } for (let i = 0; i <= n; i++) { const t = Math.PI + (i / n) * Math.PI; o.push([c + Math.cos(t) * r, 9.35 - h + Math.sin(t) * r]); } return o; }; if (hi) { g.use(BUFF); sheet(g, f, q(0.47, 0), [], 0.03); } g.use(GL.dim); sheet(g, f, q(0.27, 0), [], 0.055); } g.use(BUFF); if (hi) sheet(g, f, rect(0, 9.62, f.len, 9.88), [], 0.018);
    g.use(CH.plum); for (const y of [y1, y2, y3]) { slab(g, f, -0.05, y, f.len + 0.05, y + 0.24, 0, 0.1, 'lr'); if (hi) slab(g, f, -0.05, y - 0.1, f.len + 0.05, y, 0, 0.05, 'lr'); } if (hi) { corbels(g, f, 0, f.len, BRICK - 0.75, 0.42, RED, { d: 0.16, h: 0.4, round: true }); g.use(RED); slab(g, f, -0.2, BRICK - 0.55, f.len + 0.2, BRICK, 0, 0.2, 'lrb'); }
  });
  clocks(g, hi); lookout(g, hi);
}
/** The storey of dark painted metal with a dial on every side. */
function clocks(g: Geo, hi: boolean): void {
  const h = S + 0.2, y = (BRICK + DIALS) / 2 + 0.1, r = 1.14; sides(h).forEach((f) => {
    const m = f.len / 2; g.use(CLOCK); sheet(g, f, rect(0, BRICK, f.len, DIALS)); for (const u of [0, f.len - 0.34]) slab(g, f, u, BRICK + 0.4, u + 0.34, DIALS - 0.5, 0, 0.12, 'tb'); if (hi) for (const s of [-1, 1]) for (const t of [-1, 1]) slab(g, f, m + s * 1.2 - 0.12, y + t * 1.22 - 0.12, m + s * 1.2 + 0.12, y + t * 1.22 + 0.12, 0, 0.08);
    g.use(L.letterWhite); sheet(g, f, circle(m, y, r, hi ? 28 : 10), [], 0.05); if (!hi) return; g.use(CLOCK); hoop(g, f, m, y, r, r + 0.13, 0.12, 28, 0); g.use(CH.iron);
    const bar = (t: number, r0: number, r1: number, w0: number, w1: number, d: number): void => { const c = Math.sin(t), e = Math.cos(t), at = (p: number, w: number): V3 => f.p(m + c * p + e * w, y + e * p - c * w, d); g.quad(at(r0, -w0), at(r0, w0), at(r1, w1), at(r1, -w1)); };
    for (let i = 0; i < 12; i++) for (const o of i % 3 ? [-0.035, 0.035] : [-0.07, 0, 0.07]) bar((i / 12) * TAU + o, r - 0.34, r - 0.09, 0.018, 0.024, 0.066); hoop(g, f, m, y, r - 0.42, r - 0.39, 0.066, 24); hands(g, f, m, y, () => bar(0, -0.12, 0.58, 0.05, 0.02, 0.085), () => bar(0, -0.16, 0.94, 0.036, 0.014, 0.1));
  });
  g.use(CLOCK); const at = (e: number): number[] => ringRect(TX - e, TZ - e, TX + e, TZ + e), lip = hi ? [[0, -0.3], [0.12, -0.24], [0.34, -0.06], [0.34, 0.08], [0, 0.16]] : [[0, -0.3], [0.34, -0.02], [0, 0.16]]; sweep(g, at(h), true, lip as V2[], BRICK + 0.28, false); sweep(g, at(h), true, lip as V2[], DIALS + 0.02, false); if (hi) for (const f of sides(h)) for (const y0 of [BRICK - 0.02, DIALS - 0.28]) for (let i = 0; i < 8; i++) { const u = ((i + 0.5) * f.len) / 8; slab(g, f, u - 0.07, y0 - 0.12, u + 0.07, y0 + 0.16, 0, 0.24, 't'); } g.cap(at(h), DIALS + 0.18);
}
/** Open lookout: three round arches on every side over a white balustrade, a low copper roof and the flagpole. */
function lookout(g: Geo, hi: boolean): void {
  const h = S + 0.05, y0 = DIALS + 0.18, sp = 28.35, ye = TOP - 0.75, at = (e: number): number[] => ringRect(TX - e, TZ - e, TX + e, TZ + e); sides(h).forEach((f) => {
    const w = (f.len - 0.5) / 3, holes = [0, 1, 2].map((i) => arch(0.25 + i * w + 0.14, y0 + (hi ? 0.95 : 0), 0.25 + (i + 1) * w - 0.14, sp, undefined, hi ? 8 : 3)); g.use(CLOCK); if (!hi) { sheet(g, f, rect(0, y0, f.len, ye), holes); sheet(g, f.back(-0.25), rect(0.3, y0, f.len - 0.3, ye), holes); return; }
    const low = holes.map((q) => [[q[0]![0], y0], [q[1]![0], y0], ...q.slice(2)] as V2[]); sheet(g, f, rect(0, y0, f.len, ye), low); sheet(g, f.back(-0.28), rect(0.28, y0, f.len - 0.28, ye), low.map((q) => q.map(([u, v]): V2 => [f.len - u, v]).reverse())); for (const q of low) for (let i = 1; i < q.length; i++) { const [a, b] = [q[i]!, q[(i + 1) % q.length]!]; g.quad(f.p(a[0], a[1], -0.28), f.p(a[0], a[1], 0), f.p(b[0], b[1], 0), f.p(b[0], b[1], -0.28)); }
    slab(g, f, 0.2, sp - 0.05, 0.36, sp + 0.06, 0, 0.05); g.use(M.paintWhite); for (let i = 0; i < 3; i++) { const a = 0.25 + i * w + 0.14, b = a + w - 0.28; for (const [v, t] of [[y0 + 0.08, 0.09], [y0 + 0.88, 0.1]] as const) { slab(g, f, a, v, b, v + t, -0.2, -0.08, 'lr'); g.quad(f.p(b, v, -0.2), f.p(a, v, -0.2), f.p(a, v + t, -0.2), f.p(b, v + t, -0.2)); } for (let k = 0; k < 4; k++) { const u = lerp(a, b, (k + 0.5) / 4), p = f.p(u, 0, -0.14); g.cylinder([p[0], y0 + 0.17, p[2]], [p[0], y0 + 0.88, p[2]], 0.045, 0.045, 4, false); } }
  });
  g.use(CLOCK); g.cap(at(h - 0.05), ye - 0.02, false); sweep(g, at(h), true, hi ? [[0, -0.2], [0.12, -0.1], [0.42, 0.1], [0.42, 0.24], [0, 0.3]] : [[0, -0.2], [0.42, 0.2], [0, 0.3]], ye - 0.02, false); g.use(CH.copper); skirt(g, at(h + 0.42), ye + 0.22, at(0.12), TOP + 1.3); if (hi) { for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]] as const) beam(g, [TX + a * (h + 0.42), ye + 0.25, TZ + b * (h + 0.42)], [TX + a * 0.12, TOP + 1.33, TZ + b * 0.12], 0.1, 0.07, [0, 1, 0], false); flagOnPole(g, TX, TOP + 1.2, TZ, 6, 1.5, [1, 0], 'canada'); }
}

/** The hall of 1973: brick up to a dark band with the name, three glazed doors. */
function annex(g: Geo, hi: boolean): void {
  const H = 5.7, x1 = -2.96, z1 = 15.73, x0 = -26.62, f = F(x1, z1, x1, 4.08), p = 0.51, w = 3.2, D = -0.35, head = 4.1; g.use(RED); const ring = [x0, -1.92, x0, z1, x1, z1, x1, 4.08, -6.17, 4.08, -6.17, 0, HX, 0, HX, -1.92];
  Face.ring(ring).forEach((q, i) => { g.use(RED); if (i === 2) sheet(g, q, rect(0, 0, q.len, H), hi ? [0, 1, 2].map((k) => rect(p + k * (p + w), G, p + k * (p + w) + w, head)) : []); else if (i === 5 || i === 6) return; else if (i === 4) stonewall(g, hi, q, T, [0, H], [op(1.2, 1, G, 2.5, { r: 0, deep: 0.2, fill: GL.lobby, sill: false, lite: true }), op(2.9, 1.3, 1.3, 2.6, { r: 0, deep: 0.2, fill: GL.warm, lite: true, n: 2 })]); else stonewall(g, hi, q, T, [0, H], i === 0 || i === 1 ? Array.from({ length: 5 }, (_, k) => op(((k + 0.5) * q.len) / 5, 1.6, 2.4, 3.6, { r: 0, deep: 0.16, n: 2, lite: true })) : []); g.use(CH.tin); slab(g, q, 0, 4.62, q.len, H + 0.18, 0, 0.12, ''); });
  g.use(M.concreteDark); g.cap(ring, H - 0.02); g.use(CH.tin); for (const q of Face.ring(ring)) { const b = q.back(); g.quad(b.p(0, H - 0.05), b.p(b.len, H - 0.05), b.p(b.len, H + 0.18), b.p(0, H + 0.18)); }
  for (let k = 0; k < 3; k++) { const a = p + k * (p + w), b = a + w; g.use(GL.lobby); if (!hi) { sheet(g, f, rect(a, G, b, head), [], 0.05); continue; } g.use(L.frameDark); const loop = rect(a, G, b, head); reveal(g, f, loop, 0, D); g.use(GL.lobby); sheet(g, f, loop, [], D); g.use(L.frameDark); for (let i = 0; i <= 5; i++) { const v = lerp(G, head, i / 5); slab(g, f, a, Math.max(G, v - 0.05), b, Math.min(head, v + 0.05), D, D + 0.05, 'lr'); } for (let i = 0; i <= 4; i++) { const u = lerp(a, b, i / 4); slab(g, f, Math.max(a, u - 0.04), G, Math.min(b, u + 0.04), head, D, D + 0.045, 'tb'); } }
  if (!hi) return; const t = 'TORONTO FIRE STATION 315', h = 0.44, track = (9.2 / h - textWidth(t, 1, 0.18, 0, 1)) / 20; text(g, f, t, f.len / 2, 4.95, h, { center: true, weight: 0.18, track, depth: 0.03, d: 0.122, face: M.paintWhite, side: M.paintWhite }); g.use(M.concrete); g.quad([0.1, G + 0.012, z1], [0.1, G + 0.012, 4.08], [x1, G + 0.012, 4.08], [x1, G + 0.012, z1]);
}
function build(hi: boolean): Geo { const g = new Geo(); hall(g, hi); tower(g, hi); annex(g, hi); return clean(g); }

export const fire315: LandmarkDef = {
  id: 'fire-315', name: 'Fire Station 315', blurb: 'No. 8 Hose Station of 1878. The hoses hung to dry in the tall tower, and Kensington still tells the time by its four clocks.', x: OX, z: OZ, yaw: YAW,
  clear: [W([-26.7, 15.8, 0.1, 15.8, 0.1, -11.6, -4.2, -11.6, -4.2, -8.6, -17.4, -8.6, -17.4, -2, -26.7, -2])], view: lookFrom(-1484, -1614, -1518, -1596),
  build: () => ({ geo: build(true), far: build(false), lights: [{ pos: [0.9, 4.3, -3.95], color: [1, 0.78, 0.5], intensity: 9, range: 9, dir: [-0.2, -1, 0], cone: 1.1 }, { pos: [0.6, 3.6, TZ], color: [1, 0.78, 0.5], intensity: 6, range: 7 }], solid: [W([HX, HZ, HX, 0, 0, 0, 0, HZ]), W([TX - B - 0.2, TZ - B - 0.2, TX - B - 0.2, TZ + B, TX + B + 0.2, TZ + B, TX + B + 0.2, TZ - B - 0.2]), W([-26.62, -1.92, -26.62, 15.73, -2.96, 15.73, -2.96, 4.08, -6.17, 4.08, -6.17, 0, HX, 0, HX, -1.92])] }),
};
