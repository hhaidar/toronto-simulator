/**
 * Soldiers' Tower (Sproatt & Rolph, 1924; the screen of names beside it 1949): 43.6 m of grey-brown rubble and limestone over an arch that people walk through. Plan from the
 * parts of the map, every height from a frontal photograph whose camera was worked out. Heads and shields are plain blocks, the names on the walls are not written.
 */
import { Geo, type V2, type V3 } from '../../core/geo.ts';
import { defineMaterial } from '../../core/materials.ts';
import { CAMPUS, GREY, op, stonewall, type Op } from './campus-mullions.ts';
import { buttress, gablet, hood, lancet, pinnacle, type Dress } from './church-kit.ts';
import { Face, TAU, band, ccw, circle, hands, lerp, reveal, ringRect, sheet, shift, slab, sweep } from './kit.ts';
import { M } from './mats.ts';
import type { LandmarkBuild, LandmarkDef } from './types.ts';

const X = -250.9, Z = 529.8, H = 4.63, C = H, W = H * 2, K = 0.82, PASS = 4;
const GILT = defineMaterial('campus.gilt', { color: [0.62, 0.47, 0.2], rough: 0.42, metal: 0.75 }), LOUVRE = defineMaterial('campus.louvre', { color: [0.075, 0.075, 0.08], rough: 0.9 }), PAVE = defineMaterial('campus.flags', { color: [0.5, 0.49, 0.46], rough: 0.92, tex: 'pavers_granite' });
/** The upper half: buttresses all of cut stone. */ const PALE: Dress = { ...GREY, wall: CAMPUS.lime };

/** Skeleton dial: two rings, twelve strokes, the hands of the city's clock. */
function dial(g: Geo, f: Face): void {
  const y = 22, n = 24, bar = (a: number, r0: number, r1: number, w0: number, w1: number, d: number): void => { const s = Math.sin(a), c = Math.cos(a), P = (r: number, e: number): V3 => f.p(C + s * r + c * e, y + c * r - s * e, d); g.quad(P(r0, -w0), P(r0, w0), P(r1, w1), P(r1, -w1)); };
  g.use(GILT); for (const [a, b] of [[2, 1.93], [1.5, 1.45]] as const) band(g, f, circle(C, y, a, n), circle(C, y, b, n), 0.14); for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU, k = [3, 1, 2, 3, 2, 1, 2, 3, 3, 2, 1, 2][i]!; for (let j = 0; j < k; j++) { const e = (j - (k - 1) / 2) * 0.1; bar(a + e / 1.7, 1.47, 1.95, 0.033, 0.038, 0.142); } }
  hands(g, f, C, y, () => bar(0, -0.3, 1.1, 0.1, 0.05, 0.2), () => bar(0, -0.4, 1.75, 0.075, 0.035, 0.23)); g.disc(f.p(C, y, 0.24), f.n, 0.16, 8); g.cylinder(f.p(C, y, 0), f.p(C, y, 0.23), 0.07, 0.07, 6, false);
}

function face(g: Geo, hi: boolean, f: Face, i: number): void {
  const NS = i % 2 === 1, slit = (u: number, v: number): Op => op(u, 0.34, v, v + 1, { k: 1, r: 0.17, sill: false, plain: true, fill: LOUVRE }), belfry = op(C, 2.36, 26.4, 28.75, { k: 0.84, n: 4, cusp: true, r: 0.36, label: true, fill: LOUVRE, deep: 0.55, sill: false }), low = op(C, 2.8, 9.2, 13, { k: 0.92, n: 4, x: [0.36, 0.76], cusp: true, r: 0.34, label: true, deep: 0.55, sill: false });
  const gate = op(C, 6.1, 0, 2.9, { k: K, r: 0, open: true, deep: 0.38, sill: false }), ops: Op[] = [belfry, low, ...[[2.52, 17.4], [6.74, 17.4], [2.52, 22.8], [6.74, 22.8]].map(([u, v]) => slit(u!, v!))]; stonewall(g, hi, f, GREY, [0, 34], NS ? [gate, ...ops] : ops, 77 + i);
  if (NS) { // the arch: three orders of limestone, each a step further in; the vault runs through to the other side
    const L0 = (w: number, n = hi ? 6 : 3): V2[] => lancet(C, w, 0, 2.9, K, n); g.use(CAMPUS.lime); if (!hi) { sheet(g, f, L0(6.1, 1), [L0(PASS, 1)], 0); reveal(g, f, L0(PASS, 1), 0, -W / 2, true); }
    else { hood(g, f, C, 6.1, 2.9, K, 0, 0.3, 0.14, 0, 6); let d = -0.38; for (const [a, b] of [[6.1, 5.35], [5.35, 4.65], [4.65, PASS]] as const) { sheet(g, f, L0(a), [L0(b)], d); reveal(g, f, L0(b), d, d - 0.34, true); d -= 0.34; } g.use(CAMPUS.pale); reveal(g, f, L0(PASS), d, -W / 2, true); g.use(CAMPUS.lime); for (const u of [C - PASS / 2, C + PASS / 2]) slab(g, f, u - 0.07, 2.72, u + 0.07, 2.95, -W / 2, d); }
  }
  if (hi) { // sills that slope, courses, the frieze of lozenges, the dial
    g.use(CAMPUS.lime); for (const [w, a, b, o] of [[2.8, 9.2, 8.15, 0.5], [2.36, 26.4, 25.6, 0.9]] as const) g.quad(f.p(C - w / 2 - o, b, 0.16), f.p(C + w / 2 + o, b, 0.16), f.p(C + w / 2, a, -0.3), f.p(C - w / 2, a, -0.3));
    for (const [v, p, h] of [[7.95, 0.16, 0.35], [25.2, 0.2, 0.45], [31.75, 0.14, 0.25], [33.35, 0.32, 0.65]] as const) { slab(g, f, 1.4, v, W - 1.4, v + h * 0.6, 0, p); g.quad(f.p(1.4, v + h * 0.6, p), f.p(W - 1.4, v + h * 0.6, p), f.p(W - 1.4, v + h, 0), f.p(1.4, v + h, 0)); }
    g.quad(f.p(1.4, 32, 0.02), f.p(W - 1.4, 32, 0.02), f.p(W - 1.4, 33.35, 0.02), f.p(1.4, 33.35, 0.02)); for (let k = 0; k < 9; k++) for (const v of [32.42, 32.92]) { const u = 1.72 + (k + (v > 32.6 ? 0.5 : 0)) * 0.69; if (u > W - 1.65) continue; g.use(LOUVRE); g.quad(f.p(u - 0.2, v, 0.03), f.p(u, v - 0.17, 0.03), f.p(u + 0.2, v, 0.03), f.p(u, v + 0.17, 0.03)); }
    if (NS) dial(g, f);
  }
  // pierced parapet with battlements
  g.use(CAMPUS.lime); const t = 0.36; if (!hi) { slab(g, f, 1, 34, W - 1, 36.3, -t, 0, 'b'); const b = f.back(-t); g.quad(b.p(1, 34), b.p(W - 1, 34), b.p(W - 1, 36.3), b.p(1, 36.3)); return; }
  for (const b of [f, f.back(-t)]) { const m = 4, w = (W - 2.2) / m, holes: V2[][] = [], out: V2[] = [[1.1, 34], [W - 1.1, 34]]; for (let k = 0; k < m; k++) for (const [e, h] of [[0.28, 0], [0.68, 0]] as const) { void h; const c = 1.1 + (k + e + 0.02) * w; holes.push(lancet(c, 0.36, 34.35, 34.95, 1, 2)); } for (let k = m; k >= 0; k--) { const c = 1.1 + k * w, a = Math.max(1.1, c - 0.42), e = Math.min(W - 1.1, c + 0.42); out.push([e, 35.95], [e, 36.65], [a, 36.65], [a, 35.95]); } sheet(g, b, out, holes); if (b === f) for (const l of holes) reveal(g, f, l, 0, -t); }
  const w = (W - 2.2) / 4; for (let k = 0; k <= 4; k++) { const c = 1.1 + k * w, a = Math.max(1.1, c - 0.42), e = Math.min(W - 1.1, c + 0.42); slab(g, f, a - 0.05, 36.65, e + 0.05, 36.8, -t - 0.05, 0.06); g.quad(f.p(a, 35.95, -t), f.p(a, 35.95, 0), f.p(a, 36.65, 0), f.p(a, 36.65, -t)); g.quad(f.p(e, 35.95, 0), f.p(e, 35.95, -t), f.p(e, 36.65, -t), f.p(e, 36.65, 0)); if (k < 4) slab(g, f, e, 35.85, 1.1 + (k + 1) * w - 0.42, 35.97, -t - 0.04, 0.05); } slab(g, f, 1.1, 35.35, W - 1.1, 35.5, 0, 0.06);
}

/** Two buttresses at every end of a face; the lower half of rubble, the upper of limestone, a little gable at each step. */
function ribs(g: Geo, hi: boolean, f: Face): void {
  for (const u of [0.72, W - 0.72]) {
    if (hi) { g.use(CAMPUS.lime); slab(g, f, u - 0.75, 0, u + 0.75, 1.5, 0, 1.75, 'tb'); const a = [u - 0.75, 1.5, 1.75] as const, b = [u - 0.62, 2.2, 1.52] as const; g.quad(f.p(a[0], a[1], a[2]), f.p(2 * u - a[0], a[1], a[2]), f.p(2 * u - b[0], b[1], b[2]), f.p(b[0], b[1], b[2])); for (const s of [-1, 1]) { const p = f.p(u + s * 0.75, 1.5, 1.75), q = f.p(u + s * 0.62, 2.2, 1.52), r = f.p(u + s * 0.62, 2.2, 0), o = f.p(u + s * 0.75, 1.5, 0); if (s > 0) g.quad(p, o, r, q); else g.quad(o, p, q, r); } }
    buttress(g, f, u - 0.6, u + 0.6, 0, [{ y: 13.6, p: 1.5, gable: 1.7 }, { y: 18.4, p: 1.3, gable: 1.7 }], GREY, hi); buttress(g, f, u - 0.5, u + 0.5, hi ? 18.2 : 14, [{ y: 28.8, p: 0.98, gable: 1.6 }, { y: 32.7, p: 0.78, gable: 1.7 }], PALE, hi);
    if (hi) { g.use(CAMPUS.rubble); for (const [a, b, p] of [[20.4, 28.2, 0.985], [30.6, 32.4, 0.785]] as const) for (const s of [-1, 1]) { const x = u + s * 0.505, d0 = 0.12, d1 = p - 0.2; if (s > 0) g.quad(f.p(x, a, d1), f.p(x, a, d0), f.p(x, b, d0), f.p(x, b, d1)); else g.quad(f.p(x, a, d0), f.p(x, a, d1), f.p(x, b, d1), f.p(x, b, d0)); } const p = f.p(u, 0, 0.42); pinnacle(g, true, p[0], p[2], 0.17, 33.6, 35.7, 38, CAMPUS.lime, CAMPUS.lime); }
  }
}

/** The screen with the names of the second war: three arches towards the lane, a wall with a small gate from there to the tower. World metres less the origin. */
function screen(g: Geo, hi: boolean): void {
  const x1 = -261.5 - X, x0 = x1 - 2.8, z0 = 533.6 - Z, z1 = 549.6 - Z, f = Face.from(x1, z1, x1, z0), T = GREY, y = 5.5, n = 3, w = (f.len - 1.6) / n; const arches = Array.from({ length: n }, (_, i) => op(0.8 + (i + 0.5) * w, 3.5, 0, 2.7, { k: 0.86, open: true, deep: 0.55, r: 0.3, plain: true, sill: false }));
  stonewall(g, hi, f, T, [0, y], arches, 5); if (hi) { g.use(CAMPUS.lime); for (const a of arches) { const l = lancet(a.c, 3.5, 0, 2.7, 0.86, 6); sheet(g, f, l, [], -2.1); reveal(g, f, l, -0.55, -2.1, true); for (const v of [0.5, 1.9, 3.3]) slab(g, f, a.c - 1.45, v, a.c + 1.45, v + 0.05, -2.1, -2.06); } g.use(PAVE).cap(ringRect(x1 - 2.1, z0 + 0.8, x1, z1 - 0.8), 0.19); }
  const r = ringRect(x0, z0, x1, z1); for (const [i, e] of Face.ring(r).entries()) if (i !== 2) stonewall(g, hi, e, T, [0, y]); g.use(CAMPUS.lime); sweep(g, r, true, [[0, y - 0.35], [0.12, y - 0.25], [0.12, y], [0.2, y], [0.2, y + 0.3], [-0.25, y + 0.55]], 0, false); g.cap(ccw(ringRect(x0 + 0.25, z0 + 0.25, x1 - 0.25, z1 - 0.25)), y + 0.55);
  if (hi) for (const u of [0.4, 0.8 + w, 0.8 + 2 * w, f.len - 0.4]) { buttress(g, f, u - 0.34, u + 0.34, 0, [{ y: 1.1, p: 0.85, slope: 0.3 }, { y: 3.9, p: 0.62, gable: 0.9 }], T, true); void gablet; }
  const a = Face.from(x1, z0 + 0.95, -H, z0 + 0.95), h = 4.4, gate = op(a.len * 0.62, 1.5, 0, 1.75, { rise: 0.62, r: 0.32, open: true, deep: 0.55, label: true, sill: false }); for (const [q, o] of [[a, gate], [a.back(-0.55), { ...gate, c: a.len - gate.c, deep: 0.01 }]] as const) stonewall(g, hi, q, T, [0, h], [o], 8); g.use(CAMPUS.lime); slab(g, a, 0, h, a.len, h + 0.25, -0.68, 0.13);
}

function model(hi: boolean): Geo {
  const g = new Geo(), ring = ringRect(-H, -H, H, H); Face.ring(ring).forEach((f, i) => { face(g, hi, f, i); ribs(g, hi, f); });
  g.use(M.steelDark).cap(ring, 34.05); for (const x of [-1, 1]) for (const z of [-1, 1]) { const px = x * 3.72, pz = z * 3.72; pinnacle(g, hi, px, pz, hi ? 0.62 : 0.6, 33.4, 37.6, 43.6, CAMPUS.lime, CAMPUS.lime); if (hi) for (const a of [-1, 1]) for (const b of [-1, 1]) pinnacle(g, true, px + a * 0.72, pz + b * 0.72, 0.17, 33.4, 38.1, 40.7, CAMPUS.lime, CAMPUS.lime); }
  if (hi) { g.use(PAVE).cap(ringRect(-PASS / 2 - 1, -H, PASS / 2 + 1, H), 0.175); g.use(M.steelDark).cylinder([0, 5.2, 0], [0, 5.9, 0], 0.02, 0.02, 4, false); g.lathe(0, 0, [[0.05, 4.4], [0.24, 4.55], [0.28, 5.05], [0.05, 5.25]], 6); g.use(M.lampWarm).cylinder([0, 4.56, 0], [0, 5.04, 0], 0.2, 0.22, 6, false); }
  screen(g, hi); return g;
}

export const soldiersTower: LandmarkDef = {
  id: 'soldiers-tower', name: "Soldiers' Tower", blurb: 'The university built it in 1924 for its dead of the First World War. A carillon of 51 bells hangs behind the tall windows, and the lane to Hart House runs through its arch.',
  x: X, z: Z, yaw: 0, clear: [shift(ringRect(-H - 1.8, -H - 1.8, H + 1.6, H + 1.8), X, Z), [-264.4, 533.5, -264.4, 549.7, -261.2, 549.7, -261.2, 533.5]], view: { x: -249.9, z: 588, yaw: 0.02 },
  build(): LandmarkBuild {
    const at = (r: number[]): number[] => shift(ccw(r), X, Z), P = PASS / 2, B = H + 1.5; void lerp;
    return { geo: model(true), far: model(false), solid: [at(ringRect(-B, -H, -P, H)), at(ringRect(P, -H, B, H)), at(ringRect(-H, -B, -P - 0.6, B)), at(ringRect(P + 0.6, -B, H, B)), [-264.3, 533.6, -264.3, 549.6, -261.5, 549.6, -261.5, 533.6]], lights: [{ pos: [0, 4.3, 0], color: [1, 0.8, 0.55], intensity: 30, range: 11 }, { pos: [0, 24, 9.5], dir: [0, 0.35, -1], cone: 1, color: [1, 0.86, 0.66], intensity: 60, range: 26 }] };
  },
};
