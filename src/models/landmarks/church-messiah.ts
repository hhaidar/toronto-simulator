/**
 * Church of the Messiah, 240 Avenue Road at Dupont Street, Anglican (Gordon & Helliwell, 1891): rough pale limestone in the manner of an English town church. A gable with a small battlement between two eight-sided
 * turrets, a great six-light window over a low door, and on the corner a square tower with four clocks and a round-the-corner stair turret that climbs past its battlement. Outline and heights follow
 * OpenStreetMap and the City's survey, the two street fronts one photograph; south and west side are a guess (docs/credits/north-yorkville.md). The clocks run with the city.
 */
import { Geo, type V3 } from '../../core/geo.ts';
import { defineMaterial, Emit, M } from '../../core/materials.ts';
import { battlement, buttress, CH, coping, corbels, cross, door, gabled, hood, oct, octa, pierced, plinth, slope, win, type Dress, type Hole, type Win } from './church-kit.ts';
import { board } from './dress.ts';
import { beam, boss, circle, clean, Face, hands, lookFrom, rect, ringRect, sheet, shift, slab, TAU } from './kit.ts';
import { letters } from './letters.ts';
import { L } from './mats.ts';
import { pickets } from './storefront.ts';
import type { LandmarkDef } from './types.ts';

const OX = -333.1, OZ = -3573.7, SHINGLE = defineMaterial('lm.messiah.shingle', { color: [0.245, 0.185, 0.15], rough: 0.95 }), DIAL = defineMaterial('lm.messiah.dial', { color: [0.87, 0.87, 0.84], rough: 0.35, emissive: [1, 0.95, 0.84], emit: 1.4, channel: Emit.Night, noSnow: true }), SIGN = defineMaterial('lm.messiah.sign', { color: [0.12, 0.05, 0.16], rough: 0.5 });
const STONE = CH.grey, HI = CH.stone, T: Dress = { wall: STONE, trim: HI, roof: SHINGLE, metal: CH.lead }, G = 0.15;
/** Half width and length of the nave, eave, ridge; half the distance of the turrets; tower: east face, south face, width, foot of its battlement. */
const W = 7.6, NX = -13.8, EAVE = 7.4, RIDGE = 14, TU = 4.2, TE = -5.2, TS = -W, TW = 5.6, TOP = 17.75;
const pw = (c: number, w: number, v0: number, vs: number, o: Partial<Win> = {}): Win => win(c, w, v0, vs, { k: 0.72, glass: CH.blue, bars: 3, label: 0.18, depth: 0.35, ...o });

/** Small battlement round an eight-sided turret. */
function crownlet(g: Geo, hi: boolean, x: number, z: number, a: number, y: number, h = 0.95): void {
  if (!hi) { g.use(STONE); g.cylinder([x, y - 0.3, z], [x, y + h * 0.8, z], a * 1.2, a * 1.2, 6); return; }
  g.use(HI); oct(g, x, z, [[a, y - 0.35], [a + 0.16, y - 0.15], [a + 0.16, y + 0.05]]); g.use(STONE); oct(g, x, z, [[a + 0.12, y + 0.05], [a + 0.12, y + h * 0.5], [a - 0.18, y + h * 0.5], [a - 0.18, y + 0.1]]); g.use(M.concrete); g.cap(octa(x, z, a, y).flatMap((p) => [p[0], p[2]]), y + 0.1); const o = octa(x, z, a + 0.12, 0); if (hi) for (let i = 0; i < 8; i++) { const p = o[i]!, q = o[(i + 1) % 8]!, f = Face.from(p[0], p[2], q[0], q[2]), u0 = f.len * 0.24, u1 = f.len * 0.76; g.use(STONE); slab(g, f, u0, y + h * 0.5, u1, y + h, -0.3, 0, 'tb'); const b = f.back(-0.3); sheet(g, b, rect(f.len - u1, y + h * 0.5, f.len - u0, y + h)); g.use(HI); slab(g, f, u0 - 0.03, y + h, u1 + 0.03, y + h + 0.09, -0.33, 0.04); }
}
function front(g: Geo, hi: boolean): void {
  const f = Face.from(0, W, 0, -W), c = W, holes: Hole[] = [pw(c, 3.9, 4.35, 7.05, { lights: 6, head: 'foils', bars: 4, label: 0.24 }), door(c, 1.55, 1.62, { k: 0.72, sill: 0.45, orders: 1, door: CH.oak, head: 'oak', panes: false, out: 0.35, tread: 0.34 }), ...[-1.95, 1.95].map((d) => win(c + d, 0.6, 1.35, 2.2, { k: 0.72, fill: 'blind', label: 0.1, depth: 0.2 }))];
  pierced(g, f, hi, T, [[0, 0], [2 * W, 0], [2 * W, EAVE + 0.4], [c + TU, 10.7], [c + TU, 11.2], [c, 14.1], [c - TU, 11.2], [c - TU, 10.7], [0, EAVE + 0.4]], holes); coping(g, f, c - TU + 0.4, 11.15, c, 14.2, c + TU - 0.4, HI, { w: 0.5, t: 0.22, d: 0.12 });
  for (const s of [-1, 1]) { const u = c + s * TU, p = f.p(u, 0, 0.1); g.use(STONE); oct(g, p[0], p[2], [[0.98, 0], [0.98, 1.1], [0.8, 1.35], [0.8, 13.75]]); crownlet(g, hi, p[0], p[2], 0.8, 14); if (hi) { g.use(HI); for (const y of [4.1, 8.6, 11.4]) oct(g, p[0], p[2], [[0.8, y - 0.08], [0.9, y], [0.9, y + 0.12], [0.8, y + 0.22]]); }
    g.use(HI); beam(g, f.p(c + s * (TU + 0.75), 10.75, -0.13), f.p(c + s * (W + 0.1), EAVE + 0.5, -0.13), 0.5, 0.22, [0.001, 1, 0]); // outer pier with its gablets and a small eight-sided top
    const v = c + s * (W - 0.05); buttress(g, f, v - 0.55, v + 0.55, 0, [{ y: 3.6, p: 1.25, gable: 0.8 }, { y: 7.9, p: 0.7, gable: 0.8 }], T, hi); const q = f.p(v, 0, -0.1); g.use(STONE); oct(g, q[0], q[2], [[0.55, 7.4], [0.55, 10.9]]); crownlet(g, hi, q[0], q[2], 0.55, 11, 0.7); }
  if (!hi) return; plinth(g, f, 0, c - 1.35, 0.85, STONE); plinth(g, f, c + 1.35, 2 * W, 0.85, STONE); g.use(HI); g.quad(f.p(c - TU + 0.8, 4.12, 0.22), f.p(c + TU - 0.8, 4.12, 0.22), f.p(c + TU - 0.8, 4.42, 0), f.p(c - TU + 0.8, 4.42, 0)); slab(g, f, c - TU + 0.8, 3.98, c + TU - 0.8, 4.12, 0, 0.22, 'lrt'); hood(g, f, c, 3.9, 7.05, 0.72, 0.26, 0.42, 0.16); slab(g, f, 0.6, 3.98, c - TU - 0.8, 4.12, 0, 0.12); slab(g, f, c + TU + 0.8, 3.98, 2 * W - 0.6, 4.12, 0, 0.12);
  for (let i = 0; i < 4; i++) for (const s of [-1, 1]) { const x = 0.55 + i * 0.86, y = 14.25 - x * 0.755, a = c + s * x; g.use(HI); slab(g, f, a - 0.26, y - 0.1, a + 0.26, y + 0.52, -0.33, 0.06, 'b'); const b = f.back(-0.33); sheet(g, b, rect(2 * W - a - 0.26, y - 0.1, 2 * W - a + 0.26, y + 0.52)); } const t = f.p(c, 0, -0.13); g.use(CH.soot); g.lathe(t[0], t[2], [[0.16, 14.2], [0.1, 14.7], [0.24, 15], [0.1, 15.3], [0, 15.6]], 6);
}
function nave(g: Geo, hi: boolean): void {
  const n = Face.from(0, -W, NX, -W), s = Face.from(NX, W, 0, W), l = -NX, row = (cs: number[]): Win[] => cs.map((u) => pw(u, 1.15, 2.3, 5, { lights: 2, bars: 2, label: 0.14 })); pierced(g, n, hi, T, rect(0, 0, l, EAVE), row([2.8])); pierced(g, s, hi, T, rect(0, 0, l, EAVE), row([2.6, 6.2, 9.8])); for (const u of [0.6, 4.4, 8, 11.6]) buttress(g, s, u - 0.35, u + 0.35, 0, [{ y: 3, p: 0.8, slope: 0.5 }, { y: 5.6, p: 0.45, slope: 0.7 }], T, hi); if (hi) { plinth(g, s, 0, l, 0.85, STONE); plinth(g, n, 0, 5, 0.85, STONE); g.use(HI); slab(g, s, 0, EAVE - 0.35, l, EAVE - 0.1, 0, 0.14, 'lr'); }
  for (const q of [-1, 1]) slope(g, hi, [-0.35, EAVE - 0.2, q * (W + 0.25)], [NX - 1, EAVE - 0.2, q * (W + 0.25)], [NX - 1, RIDGE, 0], [-0.35, RIDGE, 0], SHINGLE, { gutter: CH.lead });
  g.use(STONE); sheet(g, Face.from(NX - 0.9, -W, NX - 0.9, W), gabled(0, 2 * W, EAVE - 0.4, EAVE, RIDGE - 0.05)); // the wider choir and vestries behind
  const z0 = -4, z1 = 11.35, x1 = -33.9, zc = 3.675, e = 7.2, R = 13.2, w = Face.from(x1, z0, x1, z1), so = Face.from(x1, z1, NX, z1), no = Face.from(NX, z0, x1, z0), ea = Face.from(NX, z1, NX, z0); pierced(g, w, hi, T, gabled(0, w.len, 0, e, R), [pw(w.len / 2, 3.2, 4.2, 7.4, { lights: 4 })]); pierced(g, so, hi, T, rect(0, 0, so.len, e), [2.6, 7.6, 12.6, 17.6].map((u) => pw(u, 1.3, 2.4, 4.9, { lights: 2, bars: 2 }))); g.use(STONE); sheet(g, no, rect(0, 0, no.len, e)); sheet(g, ea, gabled(0, ea.len, 0, e, R));
  coping(g, w, -0.3, e - 0.25, w.len / 2, R + 0.15, w.len + 0.3, HI, { w: 0.5, t: 0.25, d: 0.12 }); for (const q of [-1, 1]) slope(g, hi, [NX + 0.2, e - 0.2, zc + q * 7.95], [x1 + 0.1, e - 0.2, zc + q * 7.95], [x1 + 0.1, R, zc], [NX + 0.2, R, zc], SHINGLE, { gutter: CH.lead }); for (const u of [0.4, 5.1, 10.1, 15.1, 19.7]) buttress(g, so, u - 0.35, u + 0.35, 0, [{ y: 3, p: 0.7, slope: 0.5 }, { y: 5.6, p: 0.4, slope: 0.7 }], T, hi);
}
/** Parish hall along Dupont Street: a gable with a wide window, and a flat part behind it. */
function hall(g: Geo, hi: boolean): void {
  const z = -11.75, a = -14.6, b = -24, f = Face.from(a, z, b, z), l = f.len, c = l / 2, xm = (a + b) / 2, e = 6, R = 10.6; pierced(g, f, hi, T, gabled(0, l, 0, e, R), [pw(c, 3.4, 3.1, 6, { lights: 4, bars: 3 })]); coping(g, f, -0.25, e - 0.2, c, R + 0.14, l + 0.25, HI, { w: 0.5, t: 0.24, d: 0.12 }); for (const u of [0.4, l - 0.4]) buttress(g, f, u - 0.35, u + 0.35, 0, [{ y: 2.8, p: 0.7, slope: 0.5 }, { y: 4.9, p: 0.4, slope: 0.6 }], T, hi); if (hi) { plinth(g, f, 0, l, 0.8, STONE); cross(g, f, c, R + 0.2, -0.13, 0.9, HI); }
  g.use(STONE); sheet(g, Face.from(a, -W, a, z), rect(0, 0, -W - z, e)); for (const s of [-1, 1]) slope(g, hi, [xm + s * (c + 0.25), e - 0.2, z - 0.1], [xm + s * (c + 0.25), e - 0.2, -3], [xm, R, -3], [xm, R, z - 0.1], SHINGLE, { gutter: CH.lead });
  const r = ringRect(-33.9, z + 0.9, b + 0.02, -3.98); for (const [i, q] of Face.ring(r).entries()) if (i !== 1 && i !== 2) pierced(g, q, hi, T, rect(0, 0, q.len, 5.4), i === 3 ? [2.2, 5, 7.8].map((u) => win(u, 1, 1.7, 3.7, { k: 0, lights: 2, head: 'none', bars: 0, label: 0 })) : []); g.use(M.concrete); g.cap(r, 5.1); g.use(HI); for (const q of [Face.ring(r)[0]!, Face.ring(r)[3]!]) slab(g, q, 0, 5.4, q.len, 5.55, -0.35, 0.08); g.use(STONE); sheet(g, Face.from(b, z + 0.9, b, z).back(0), rect(0, 0, 0.9, e)); g.use(STONE); sheet(g, Face.from(b, z, b, -4), rect(0, 0, -4 - z, e));
}
function dial(g: Geo, f: Face, c: number, y: number, r: number): void {
  const d = 0.1; g.use(DIAL); boss(g, f, circle(c, y, r, 28), -0.2, d); g.use(CH.iron); const bar = (t: number, r0: number, r1: number, w0: number, w1: number, z: number): void => { const x = Math.sin(t), e = Math.cos(t), at = (p: number, w: number): V3 => f.p(c + x * p + e * w, y + e * p - x * w, z); g.quad(at(r0, -w0), at(r0, w0), at(r1, w1), at(r1, -w1)); }; for (let i = 0; i < 12; i++) for (const o of i % 3 ? [-0.025, 0.025] : [-0.045, 0, 0.045]) bar((i / 12) * TAU + o, r - 0.24, r - 0.06, 0.014, 0.018, d + 0.015); for (let i = 0; i < 4; i++) { const m = 7; for (let k = 0; k < m; k++) { const p = (q: number, R: number): V3 => { const t = ((i + (k + q) / m) / 4) * TAU; return f.p(c + Math.cos(t) * R, y + Math.sin(t) * R, d + 0.015); }; g.quad(p(0, r - 0.05), p(0, r - 0.01), p(1, r - 0.01), p(1, r - 0.05)); } } hands(g, f, c, y, () => bar(0, -0.1, 0.42, 0.045, 0.015, d + 0.03), () => bar(0, -0.12, 0.68, 0.034, 0.012, d + 0.045));
}
function tower(g: Geo, hi: boolean): void {
  const r = ringRect(TE - TW, TS - TW, TE, TS), F = Face.ring(r), m = TW / 2; // west, south, east, north
  F.forEach((f, i) => {
    const out = i > 1, low: Hole[] = i === 3 ? [-1.05, 1.05].map((d) => pw(m + d, 1.05, 1.6, 3.4, { k: 0.5, bars: 2, label: 0.16 })) : i === 2 ? [door(1.75, 1.3, 2.35, { k: 0.5, sill: 0.65, orders: 1, door: CH.oak, head: 'glass', tread: 0.32, out: 0.3 })] : []; const small = (i === 1 || !hi ? [] : [-1, 0, 1]).map((d) => win(m + d * 0.95, 0.5, 8.4, 9.4, { k: 0.5, bars: 1, label: 0.1, depth: 0.25 })); pierced(g, f, hi, T, rect(0, 0, TW, 11), [...low, ...small]); pierced(g, f, hi, T, rect(0, 11, TW, TOP), [win(m, 2.1, 12.1, 14.55, { k: 0.5, fill: 'louvres', label: 0.24, depth: 0.45 })]);
    if (hi) { corbels(g, f, 0, TW, 11.35, 0.46, HI, { round: true, d: 0.16, h: 0.5 }); dial(g, f, m, 13.25, 0.86); g.use(HI); for (const [v, h, d] of [[5.6, 0.2, 0.12], [7.9, 0.16, 0.1], [16.35, 0.18, 0.12], [TOP - 0.2, 0.24, 0.18]] as const) slab(g, f, 0, v, TW, v + h, 0, d, 'lr'); if (i === 3) plinth(g, f, 0, TW, 0.9, STONE); } else { g.use(HI); slab(g, f, 0, 10.9, TW, 11.5, 0, 0.16, 'lr'); g.use(DIAL); sheet(g, f, circle(m, 13.25, 0.86, 10), [], 0.09); }
    if (out) for (const u of i === 3 ? [TW - 0.42] : [0.42]) buttress(g, f, u - 0.42, u + 0.42, 0, [{ y: 3.4, p: 0.95, slope: 0.6 }, { y: 7.6, p: 0.6, slope: 0.8 }, { y: 11, p: 0.3, slope: 0.6 }], T, hi);
  });
  battlement(g, ringRect(TE - TW - 0.08, TS - TW - 0.08, TE + 0.08, TS + 0.08), TOP, T, { low: 0.45, h: 0.7, w: 0.8, t: 0.35, hi }); g.use(M.concrete); g.cap(ringRect(TE - TW, TS - TW, TE, TS), TOP + 0.05);
  // stair turret on the outer corner, higher than the tower
  const x = TE + 0.05, z = TS - TW - 0.05, a = 1.3; g.use(STONE); oct(g, x, z, [[1.5, 0], [1.5, 1], [a, 1.25], [a, 20.8]]); crownlet(g, hi, x, z, a, 20.9, 1.05); g.use(CH.lead); g.cylinder([x, 21, z], [x, 26, z], 0.05, 0.025, 6); if (!hi) return; g.ellipsoid([x, 26.05, z], [0.09, 0.09, 0.09], 6, 4); g.use(HI); for (const y of [5.6, 11.1, 16.4]) oct(g, x, z, [[a, y - 0.08], [a + 0.12, y], [a + 0.12, y + 0.14], [a, y + 0.24]]); g.use(CH.dark); for (const [nx, nz, ys] of [[1, 0, [3.2, 7.2, 13, 18.4]], [0, -1, [4.6, 9.2, 14.6, 18.4]]] as const) for (const y of ys) { const px = x + nx * (a + 0.02), pz = z + nz * (a + 0.02), f = nx ? Face.from(px, pz + 0.5, px, pz - 0.5) : Face.from(px + 0.5, pz, px - 0.5, pz); g.use(HI); slab(g, f, 0.32, y - 0.12, 0.68, y + 1.12, -0.02, 0.03); g.use(CH.dark); sheet(g, f, rect(0.41, y, 0.59, y + 1), [], 0.05); }
}
/** Low wall and fence along the avenue, the wooden cross, the sign. */
function garden(g: Geo): void {
  const x = 3.1; g.use(STONE); for (const [a, b] of [[-14.6, -10.9], [-8.7, -1.3], [1.3, W + 0.4]] as const) { g.box(x, 0.34, (a + b) / 2, 0.35, 0.56, b - a, 'y'); g.use(HI); g.box(x, 0.66, (a + b) / 2, 0.45, 0.08, b - a + 0.05); pickets(g, [[x, a + 0.1], [x, b - 0.1]], 0.7, 0.75, CH.iron, 0.17); g.use(STONE); }
  const t = 0.26; g.use(CH.oak); g.box(1.6, 3.1, 4.6, t, 6, t, 'y'); g.box(1.6, 4.75, 4.6, t * 0.9, t, 2.3); const b = Face.from(2.2, -2.2, 2.2, -5.2); g.use(CH.iron); for (const u of [0.2, 2.8]) { const p = b.p(u, 0, 0.05); g.cylinder([p[0], 0.1, p[2]], [p[0], 2.15, p[2]], 0.04, 0.04, 6); } board(g, b.sub(0, 3, 0, 0.08), 0, 1.15, 3, 2.05, SIGN, L.frameWhite, 0.07, 0.05); g.use(SIGN); sheet(g, b.back(0.07), rect(0, 1.15, 3, 2.05)); letters(g, b, 'roman', 'CHURCH OF THE', 1.5, 1.72, 0.17, { center: true, d: 0.18, face: L.letterWhite, tol: 0.02 }); letters(g, b, 'roman', 'MESSIAH', 1.5, 1.32, 0.27, { center: true, d: 0.18, face: L.letterWhite, tol: 0.02 });
}
function build(hi: boolean): Geo { const g = new Geo(); front(g, hi); nave(g, hi); hall(g, hi); tower(g, hi); if (hi) garden(g); return clean(g); }

export const churchMessiah: LandmarkDef = {
  id: 'church-of-the-messiah', name: 'Church of the Messiah', blurb: 'An Anglican church of 1891 in rough limestone. Its tower at Dupont Street has a clock on every side and a stair turret that looks over the battlement.', x: OX, z: OZ, yaw: 0,
  clear: [ringRect(-367.2, -3587.7, -332, -3562.1)], view: lookFrom(-314, -3590, -336, -3577),
  build() { const x = TE, z = TS - TW; return { geo: build(true), far: build(false), lights: [{ pos: [1.2, 3.4, 0], color: [1, 0.82, 0.58], intensity: 22, range: 9 }], solid: [ringRect(NX, -W, 0, W), ringRect(-33.9, -4, NX, 11.35), ringRect(-24, -11.75, -14.6, -4), ringRect(-33.9, -10.85, -24, -4), ringRect(TE - TW, TS - TW, TE, TS), ringRect(x - 1.4, z - 1.4, x + 1.4, z + 1.4), ringRect(2.9, -14.6, 3.3, -10.9), ringRect(2.9, -8.7, 3.3, -1.3), ringRect(2.9, 1.3, 3.3, W + 0.4)].map((r) => shift(r, OX, OZ)) }; },
};
