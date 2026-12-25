/**
 * St. Basil's church on Bay and St. Joseph Street (William Hay, 1856; tower 1895) in yellow brick: a steep front with a round window over four lancets, the tower beside it under a
 * green copper spire, and Odette Hall that joins it from the east. Turned with the old lot lines, 16 degrees off the grid. Plan from the survey, front and tower after the photographs.
 */
import { Geo, type V3 } from '../../core/geo.ts';
import { defineMaterial, M } from '../../core/materials.ts';
import { CAMPUS, gable, op, pier, slates, steep, stonewall, type Op } from './campus-mullions.ts';
import { coping, facet } from './church-kit.ts';
import { beam, Face, ringRect, slab, sweep } from './kit.ts';
import { GL } from './mats.ts';
import type { Dress } from './church-kit.ts';
import type { LandmarkBuild, LandmarkDef } from './types.ts';

const B = {
  brick: defineMaterial('basil.brick', { color: [0.525, 0.468, 0.365], rough: 0.92, tex: 'brick_buff', texSize: 2.8 }),
  stone: defineMaterial('basil.stone', { color: [0.46, 0.4, 0.315], rough: 0.88, tex: 'limestone' }),
  slate: defineMaterial('basil.slate', { color: [0.215, 0.22, 0.235], rough: 0.76, tex: 'brick_dark', texSize: 4.2 }),
  copper: defineMaterial('basil.copper', { color: [0.36, 0.585, 0.475], rough: 0.62, tex: 'copper_patina' }),
  slat: defineMaterial('basil.louvre', { color: [0.13, 0.12, 0.11], rough: 0.8 }),
  tracery: defineMaterial('basil.tracery', { color: [0.6, 0.58, 0.53], rough: 0.7 }),
} as const;
const T: Dress = { wall: B.brick, trim: B.stone, roof: B.slate, metal: B.copper };
const X = 305.9, Z = 396.65, YAW = -0.289, AP = 23, EV = 13.6;
const world = (r: number[]): number[] => { const c = Math.cos(YAW), s = Math.sin(YAW), o: number[] = []; for (let i = 0; i < r.length; i += 2) o.push(X + r[i]! * c + r[i + 1]! * s, Z - r[i]! * s + r[i + 1]! * c); return o; };
const lancetOp = (c: number, w: number, v: number, t: number, o: Partial<Op> = {}): Op => op(c, w, v, t, { k: 1, r: 0.12, plain: true, ...o });

function front(g: Geo, hi: boolean): void {
  const f = Face.from(-6.4, 0, 6.4, 0), m = 6.4, big: Op[] = [];
  for (const c of [2.1, 3.7, 9.1, 10.7]) big.push(lancetOp(c, 0.72, 2.9, 4.5, { label: true })); for (const c of [4.35, 5.72, 7.08, 8.45]) big.push(lancetOp(c, 0.62, 8.1, 11, {})); for (const [c, t] of [[5.6, 18.9], [6.4, 19.4], [7.2, 18.9]] as const) big.push(lancetOp(c, 0.36, 17.8, t, {}));
  gable(g, hi, f, T, 0, f.len, 0, EV, AP, 0, hi ? big : big.slice(4, 8), { roof: false, tip: 0 }); if (!hi) { g.use(GL.dark); const o: V3[] = Array.from({ length: 8 }, (_, i) => f.p(m + Math.cos((i / 8) * 6.2832) * 1.75, 13.6 + Math.sin((i / 8) * 6.2832) * 1.75, 0.05)); for (let i = 1; i < 7; i++) g.face3(o[0]!, o[i]!, o[i + 1]!); return; }
  // the great arch: two mouldings, the round window with its spokes inside
  const arc = (r: number, d: number, n = 12): V3[] => { const R = r * 1.62, y0 = 12.1, h = Math.sqrt(R * R - (R - r) ** 2), out: V3[] = []; for (let i = 0; i <= n; i++) { const t = (i / n) * Math.asin(h / R); out.push(f.p(m + r - R + Math.cos(t) * R, y0 + Math.sin(t) * R, d)); } for (let i = n - 1; i >= 0; i--) { const t = (i / n) * Math.asin(h / R); out.push(f.p(m - r + R - Math.cos(t) * R, y0 + Math.sin(t) * R, d)); } return out; };
  g.use(B.stone); for (const [a, b, d] of [[3.15, 3.5, 0.2], [2.72, 2.95, 0.11]] as const) { const p = arc(a, d), q = arc(b, d), p0 = arc(a, 0), q0 = arc(b, 0); for (let i = 0; i + 1 < p.length; i++) { g.quad(q[i]!, q[i + 1]!, p[i + 1]!, p[i]!); g.quad(q0[i]!, q0[i + 1]!, q[i + 1]!, q[i]!); g.quad(p[i]!, p[i + 1]!, p0[i + 1]!, p0[i]!); } } for (const s of [-1, 1]) slab(g, f, m + s * 3.32 - 0.18, 7.6, m + s * 3.32 + 0.18, 12.1, 0, 0.2, 'tb');
  const C = 13.75, R = 2.05, N = 24, ring = (r: number, d: number): V3[] => Array.from({ length: N + 1 }, (_, i) => f.p(m + Math.cos((i / N) * 6.2832) * r, C + Math.sin((i / N) * 6.2832) * r, d)); const glass = ring(R, 0.03), mid = f.p(m, C, 0.03); g.use(GL.warm); for (let i = 0; i < N; i++) g.face3(mid, glass[i]!, glass[i + 1]!);
  g.use(B.tracery); const band = (a: number, b: number, d: number): void => { const p = ring(a, d), q = ring(b, d), q0 = ring(b, 0), p0 = ring(a, 0); for (let i = 0; i < N; i++) { g.quad(p[i]!, q[i]!, q[i + 1]!, p[i + 1]!); g.quad(q[i]!, q0[i]!, q0[i + 1]!, q[i + 1]!); g.quad(p0[i]!, p[i]!, p[i + 1]!, p0[i + 1]!); } }; band(R - 0.08, R + 0.12, 0.16); band(0.34, 0.5, 0.14); for (let i = 0; i < 8; i++) { const t = (i / 8) * 6.2832; beam(g, f.p(m + Math.cos(t) * 0.45, C + Math.sin(t) * 0.45, 0.06), f.p(m + Math.cos(t) * R, C + Math.sin(t) * R, 0.06), i % 2 ? 0.07 : 0.12, 0.1, [0, 0, 1], false); }
  g.use(B.stone); for (const [v, a, b] of [[7.3, 1, 11.8], [5.9, 1, 11.8], [2.3, 0.9, 11.9], [11.75, 3, 9.8]] as const) slab(g, f, a, v, b, v + 0.22, 0, 0.13); pier(g, true, f, T, 5.85, 6.95, 0, [[4, 0.95], [6.6, 0.5]]); for (const [a, b] of [[-0.35, 0.95], [11.85, 12.95]] as const) pier(g, true, f, T, a, b, 0, [[4.4, 1.7], [9.2, 1.1], [12.6, 0.6]]);
  cross(g, 0, AP + 0.2, -0.1, 1.5); for (const s of [-1, 1]) { const q = f.p(m + s * 6.3, EV, 0.1); g.use(B.stone).box(q[0], q[1], q[2], 0.9, 0.7, 0.7); }
}
function cross(g: Geo, x: number, y: number, z: number, h: number): void { g.use(B.stone); g.box(x, y + h * 0.14, z, h * 0.22, h * 0.3, h * 0.22); g.box(x, y + h * 0.62, z, h * 0.11, h * 0.76, h * 0.11); g.box(x, y + h * 0.7, z, h * 0.55, h * 0.11, h * 0.11); }

function tower(g: Geo, hi: boolean): void {
  const x0 = 6.4, x1 = 12.1, z0 = -5.7, z1 = 0.05, y1 = 23.6, r = ringRect(x0, z0, x1, z1), L = x1 - x0, m = L / 2;
  Face.ring(r).forEach((f, i) => { const bel = [lancetOp(m - 0.78, 0.98, 16.4, 20.1, { label: true, fill: B.slat, deep: 0.3 }), lancetOp(m + 0.78, 0.98, 16.4, 20.1, { label: true, fill: B.slat, deep: 0.3 })], ops: Op[] = i === 1 || i === 2 ? [...(i === 1 ? [lancetOp(m, 0.95, 3.6, 5.8, { label: true })] : []), lancetOp(m, 0.95, 8.2, 10.2, { label: true }), ...[-1.35, -0.45, 0.45, 1.35].map((o) => lancetOp(m + o, 0.52, 12.8, 14.6, { fill: B.brick, deep: 0.16 })), ...bel] : bel; stonewall(g, hi, f, T, [i === 1 || i === 2 ? 0 : i === 0 ? 10 : 8, y1], ops, 300 + i); if (!hi) return;
    g.use(B.slat); for (const o of [-0.78, 0.78]) for (let k = 0; k < 9; k++) { const v = 16.6 + k * 0.44, h = v > 20 ? 0.3 : 0.44; g.quad(f.p(m + o - h, v, -0.06), f.p(m + o + h, v, -0.06), f.p(m + o + h, v + 0.2, -0.26), f.p(m + o - h, v + 0.2, -0.26)); }
    g.use(B.stone); for (const v of i === 0 || i === 3 ? [15.7] : [15.7, 11.9, 7]) slab(g, f, 0, v, f.len, v + 0.2, 0, 0.13, 'lr'); g.use(B.brick); for (let u = 0.35; u < f.len - 0.2; u += 0.42) slab(g, f, u - 0.1, 22.1, u + 0.1, 22.5, 0, 0.12, 'b'); slab(g, f, 0, 22.5, f.len, 22.9, 0, 0.14, 'lr'); for (const [a, b] of [[0, 1], [f.len - 1, f.len]] as const) pier(g, true, f, T, a, b, i === 0 || i === 3 ? 13 : 0, i === 0 || i === 3 ? [[19.8, 0.35]] : [[5.2, 1.25], [11.6, 0.85], [19.8, 0.45]]); });
  g.use(B.stone); sweep(g, r, true, [[0, 23.1], [0.3, 23.45], [0.3, 23.7], [-0.2, 23.7]], 0, false);
  // the copper spire: eight sides on a square foot that flares out, four brick dormers, a dark band of louvres high up
  const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, tip = 45.6, h = m + 0.42, oct = (q: number, y: number): V3[] => Array.from({ length: 8 }, (_, i): V3 => { const t = Math.PI / 8 + (i * Math.PI) / 4; return [cx + (Math.cos(t) * q) / Math.cos(Math.PI / 8), y, cz - (Math.sin(t) * q) / Math.cos(Math.PI / 8)]; }), foot: V3[] = [[cx + h, 23.7, cz - h], [cx - h, 23.7, cz - h], [cx - h, 23.7, cz + h], [cx + h, 23.7, cz + h]], c0: V3 = [cx, 26, cz];
  const lo = oct(2.32, 27.2), a = oct(1.98, 28.8), b = oct(0.92, 37.6), c = oct(0.84, 38.5), t = oct(0.09, tip); g.use(B.copper); for (let i = 0; i < 4; i++) { const F0 = foot[i]!, F1 = foot[(i + 1) % 4]!, k = i * 2, p = lo[k]!, q = lo[(k + 1) % 8]!; facet(g, c0, F0, F1, q); facet(g, c0, F0, q, p); facet(g, c0, F1, q, lo[(k + 2) % 8]!); }
  const up = (A: V3[], D: V3[]): void => { for (let i = 0; i < 8; i++) facet(g, c0, A[i]!, A[(i + 1) % 8]!, D[(i + 1) % 8]!, D[i]!); }; up(lo, a); up(a, b); g.use(B.slat); up(b, c); g.use(B.copper); up(c, t); if (!hi) return; up(oct(0.98, 38.4), oct(0.8, 38.75)); up(oct(1, 37.45), oct(0.9, 37.7));
  for (let i = 0; i < 4; i++) { const dx = [0, -1, 0, 1][i]!, dz = [-1, 0, 1, 0][i]!, f = Face.from(cx + dx * 2.6 - dz * 0.62, cz + dz * 2.6 + dx * 0.62, cx + dx * 2.6 + dz * 0.62, cz + dz * 2.6 - dx * 0.62); gable(g, true, f, { ...T, roof: B.copper }, 0, f.len, 24.6, 27.2, 28.3, 1.3, [lancetOp(f.len / 2, 0.56, 25.2, 26.5, { fill: B.slat, deep: 0.2 })]); g.use(B.brick); for (const e of [Face.from(...f.p(0, 0, -1.2).filter((_, j) => j !== 1) as [number, number], ...f.p(0, 0).filter((_, j) => j !== 1) as [number, number]), Face.from(...f.p(f.len, 0).filter((_, j) => j !== 1) as [number, number], ...f.p(f.len, 0, -1.2).filter((_, j) => j !== 1) as [number, number])]) g.quad(e.p(0, 24.4), e.p(e.len, 24.4), e.p(e.len, 27.2), e.p(0, 27.2)); }
  g.use(B.copper).lathe(cx, cz, [[0.1, tip - 0.1], [0.2, tip + 0.1], [0.1, tip + 0.3], [0, tip + 0.32]], 8); g.use(B.slat).box(cx, tip + 1.2, cz, 0.12, 2.1, 0.12); g.box(cx, tip + 1.5, cz, 1.1, 0.12, 0.12);
}
/** The gabled porch on the tower's east side, with its steps. */
function porch(g: Geo, hi: boolean): void {
  const f = Face.from(13.6, -0.6, 13.6, -5); gable(g, hi, f, T, 0, f.len, 0, 5.6, 9, 1.7, [op(f.len / 2, 2.1, 0.55, 3.3, { k: 1, r: 0.3, label: true, fill: CAMPUS.oak, deep: 0.9, sill: false, plain: true })]); for (const s of [Face.from(12.1, -0.6, 13.6, -0.6), Face.from(13.6, -5, 12.1, -5)]) stonewall(g, hi, s, T, [0, 5.6]); if (!hi) return; pier(g, true, f, T, -0.1, 0.65, 0, [[3, 0.7], [5, 0.35]]); pier(g, true, f, T, f.len - 0.65, f.len + 0.1, 0, [[3, 0.7], [5, 0.35]]); cross(g, 13.6, 9.2, -2.8, 1); g.use(M.concrete); for (let i = 0; i < 3; i++) slab(g, f, 0.7 - i * 0.2, 0, f.len - 0.7 + i * 0.2, 0.54 - i * 0.18, -0.9, 0.35 + i * 0.34);
}
function nave(g: Geo, hi: boolean): void {
  const N = -51, W0 = 12.2; // aisle walls, their flatter roofs, then the steep roof of the nave
  for (const s of [-1, 1]) { const x = s * 8.1, spans: [number, number][] = s < 0 ? [[-51, -20], [-11.4, -7]] : [[-51, -32.4], [-18.6, -5.7]]; for (const [a, b] of spans) { const f = s < 0 ? Face.from(x, a, x, b) : Face.from(x, b, x, a), n = Math.max(1, Math.round(f.len / 5)), w = f.len / n, ops: Op[] = []; for (let k = 0; k < n; k++) for (const o of n > 1 ? [-0.6, 0.6] : [0]) ops.push(lancetOp((k + 0.5) * w + o, 0.6, 6.4, 9.2, { label: k % 2 === 0 }), lancetOp((k + 0.5) * w + o, 0.7, 1.6, 2.6, { k: 0.5 })); stonewall(g, hi, f, T, [0, W0], hi ? ops : ops.filter((_, i) => i % 4 === 0), 500 + a); if (hi) { for (let k = n > 1 ? 1 : 9; k < n; k++) pier(g, true, f, T, k * w - 0.4, k * w + 0.4, 0, [[5, 1], [10.2, 0.55]]); g.use(B.stone); slab(g, f, 0, 4.9, f.len, 5.1, 0, 0.1, 'lr'); g.use(B.slat); slab(g, f, 0, W0 - 0.1, f.len, W0 + 0.12, -0.1, 0.42, 'lr'); } }
    const q: V3[] = [[x + s * 0.4, W0, N], [x + s * 0.4, W0, -6.9], [s * 5.6, 15.4, -6.9], [s * 5.6, 15.4, N]]; if (s < 0) slates(g, B.slate, q[0]!, q[1]!, q[2]!, q[3]!); else slates(g, B.slate, q[1]!, q[0]!, q[3]!, q[2]!); }
  steep(g, hi, T, [-5.6, N, 5.6, -0.4], 15.4, AP - 0.3, 'z', [0, 0], 0); g.use(B.brick); for (const s of [-1, 1]) { const f = s < 0 ? Face.from(-6.4, -7, -6.4, 0) : Face.from(6.4, 0, 6.4, -7); g.quad(f.p(0, 0), f.p(f.len, 0), f.p(f.len, EV), f.p(0, EV)); const u = s * 6.5, q: V3[] = [[u, EV, -7], [u, EV, -0.3], [s * 5.5, 15.4, -0.3], [s * 5.5, 15.4, -7]]; if (s < 0) slates(g, B.slate, q[0]!, q[1]!, q[2]!, q[3]!); else slates(g, B.slate, q[1]!, q[0]!, q[3]!, q[2]!); g.use(B.brick); const h = s < 0 ? Face.from(-8.1, -7, -6.4, -7) : Face.from(6.4, -7, 8.1, -7); g.quad(h.p(0, 0), h.p(h.len, 0), h.p(h.len, W0), h.p(0, W0)); facet(g, [s * 6, 13, -20], [s * 8.5, W0, -6.92], [s * 5.4, W0, -6.92], [s * 5.4, 15.5, -6.92]); } { const h = Face.from(-8.1, -20, -8.1, -11.4); g.quad(h.p(0, 7), h.p(h.len, 7), h.p(h.len, W0), h.p(0, W0)); }
  // north end, the little dormers, the gabled porch on the west side
  const e = Face.from(8.1, N, -8.1, N); stonewall(g, hi, e, T, [[0, 0], [16.2, 0], [16.2, W0], [13.7, 15.4], [8.1, AP - 0.3], [2.5, 15.4], [0, W0]], [lancetOp(6.3, 1.1, 6, 11, {}), lancetOp(8.1, 1.2, 6, 12.6, {}), lancetOp(9.9, 1.1, 6, 11, {})], 610); if (hi) coping(g, e, 2.5, 15.4, 8.1, AP - 0.1, 13.7, B.stone, { w: 0.5, t: 0.2 });
  if (hi) for (const s of [-1, 1]) for (let k = 0; k < 4; k++) { const z = -13 - k * 9.4, x = s * 4.35; const f = s < 0 ? Face.from(x, z - 0.5, x, z + 0.5) : Face.from(x, z + 0.5, x, z - 0.5); gable(g, true, f, { ...T, wall: B.slat }, 0, 1, 16.7, 17.7, 18.5, 1.6, [], { cope: B.slat }); }
  const f = Face.from(-13, -20, -13, -11.4); gable(g, hi, f, T, 0, f.len, 0, 8, 13.6, 7.5, [op(f.len / 2, 1.9, 0.4, 3, { k: 1, r: 0.3, label: true, fill: CAMPUS.oak, deep: 0.7, sill: false, plain: true }), lancetOp(f.len / 2, 0.7, 6.6, 9, { label: true })]); for (const [a, b] of [[Face.from(-8, -20, -13, -20), 1], [Face.from(-13, -11.4, -8, -11.4), 2]] as const) stonewall(g, hi, a, T, [0, 8], [lancetOp(a.len / 2, 0.8, 2.6, 5.4, { label: true })], 620 + b); if (hi) { cross(g, -13, 13.8, -15.7, 1.1); for (const u of [0.1, f.len - 0.9]) pier(g, true, f, T, u, u + 0.8, 0, [[4, 1], [7, 0.5]]); }
}
/** Odette Hall: three storeys of yellow brick with cross gables, a tall pointed window towards Bay Street. */
function odette(g: Geo, hi: boolean): void {
  const x0 = 8.1, x1 = 49.8, z0 = -32.2, z1 = -18.7, E = 13.4, top = 21.2; for (const [f, s] of [[Face.from(x0, z1, x1, z1), 1], [Face.from(x1, z0, x0, z0), 2]] as const) { const ops: Op[] = []; for (let u = 3; u < f.len - 1.6; u += 3.45) for (const [v, t] of [[1.6, 3.4], [5.5, 7.6], [9.6, 11.4]] as const) ops.push(op(u, 1.3, v, t, { n: 2, r: 0.14, plain: true, lite: true })); stonewall(g, hi, f, T, [0, E], hi ? ops : ops.filter((_, i) => i % 3 === 1), 700 + s); for (const c of [21.3, 37.3]) { const u = s === 1 ? c - x0 : x1 - c; gable(g, hi, f, T, u - 3.1, u + 3.1, E - 0.1, E + 0.6, 18.6, 5.2, [op(u, 1.5, E + 0.9, E + 2.6, { n: 2, k: 1, r: 0.14, plain: true })], { d: 0.05 }); } if (hi) { g.use(B.stone); slab(g, f, 0, 4.6, f.len, 4.8, 0, 0.1, 'lr'); } }
  steep(g, hi, T, [x0 - 2, z0, x1 - 0.1, z1], E, top, 'x', [0, 0]); const f = Face.from(x1, z1, x1, z0), m = f.len / 2; gable(g, hi, f, T, 0, f.len, 0, E, top + 0.25, 0, [op(m, 2.6, 1, 13.6, { k: 0.75, n: 3, x: [0.25, 0.5, 0.75], r: 0.3, plain: true })], { roof: false }); if (hi) { g.use(B.stone); for (const s of [-1, 1]) slab(g, f, m + s * 3.4 - 1.1, 0, m + s * 3.4 + 1.1, 11.4, 0, 0.18, 'b'); }
}
function model(hi: boolean): Geo { const g = new Geo(); front(g, hi); tower(g, hi); porch(g, hi); nave(g, hi); odette(g, hi); return g; }

export const stBasils: LandmarkDef = {
  id: 'st-basils', name: "St. Basil's Church", blurb: 'The church of St. Michael\'s College, in yellow brick since 1856. Its green spire was added in 1895.',
  x: X, z: Z, yaw: YAW, clear: [world([-9.5, -52.5, -9.5, 0.6, 12.9, 0.6, 14, -18, 50.4, -18, 50.4, -33, 9, -33, 9, -52.5])], view: { x: 303, z: 428, yaw: -0.15 },
  build(): LandmarkBuild { return { geo: model(true), far: model(false), solid: [world([-8.4, -51, -8.4, -20.2, -13, -20.2, -13, -11.2, -8.4, -11.2, -6.6, 0.2, 12.3, 0.2, 13.7, -0.6, 13.7, -5, 8.4, -5.9, 8.4, -18.6, 49.9, -18.6, 49.9, -32.3, 8.4, -32.3, 8.4, -51])], lights: [{ pos: [15.4, 3.6, -2.8], color: [1, 0.8, 0.55], intensity: 7, range: 11 }, { pos: [0, 5, 6], color: [1, 0.82, 0.58], intensity: 9, range: 14 }] }; },
};
