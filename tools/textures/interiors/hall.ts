/**
 * What the great halls are made of: stone cut into slabs, lift doors, escalators, lounge chairs, lanterns, trees.
 * Local frames as in kit.ts: stands on y = 0, front towards +Z. A hall has no side walls, the city repeats it to the left and right,
 * so everything in it is built by `again`, together with its neighbours.
 */
import { m4, v3, type Geo, type V2, type V3 } from '../../../src/core/geo.ts';
import { RIDE, rideAt, rideFaces, rideLength, stepFaces, type Ride, type RideFace, type RideStuff } from '../../../src/shared/rides.ts';
import * as K from './kit.ts';
import * as P from './paint.ts';
import { Joinery, type Rect, type Rgb3, type Room } from './scene.ts';

const PI = Math.PI, TAU = PI * 2, T = P.tools;
type M = number;
type Ctx = CanvasRenderingContext2D;

/** Built once, then repeated to the left and right. At `z` metres behind the glass the picture takes in 1 + z / 4 widths, so what stands far back needs more neighbours. */
export function again(R: Room, z: number, fn: (g: Geo) => void): void {
  const keep = R.g, g = new Joinery(R), n = Math.max(1, Math.ceil(z / 8 - 0.05)); R.g = R.twin = g; fn(g); R.g = keep; R.twin = null; for (let i = -n; i <= n; i++) { const from = keep.part.length; keep.append(g, m4.translate(i * R.w, 0, 0)); if (i) for (let k = from; k < keep.part.length; k++) keep.part[k] = -1; } // -1: a neighbour, not in the mesh of the hall
}
/** Surface that does nothing but shine, `L` × 200 cd/m². */
export const shine = (R: Room, k: number, L: number): M => R.mat({ c: '#000000', glow: R.white(k).map((v) => v * L) as Rgb3, lamp: true });
export const lit = (R: Room, art: Rect, nits: number, r = 0.2): M => R.mat({ c: '#0a0a0a', r, art, screen: true, glow: [nits / 200, nits / 200, nits / 200] });

// ---------------------------------------------------------------- stone

export interface Cut { /** columns, rows */ n: [number, number]; gap?: number; joint?: M; /** every second slab mirrored, like the pages of a book */ book?: boolean; /** every second row shifted by this share of a slab */ bond?: number; proud?: number }
/** Cladding on a plane: every slab comes from another place of the block. `o` lower left corner, `u` to the right, `v` up (unit vectors), W × H metres. */
export function clad(R: Room, ms: readonly M[], o: V3, u: V3, v: V3, W: number, H: number, c: Cut): void {
  const g = R.g, q = v3.cross(u, v), [nx, ny] = c.n, w = W / nx, h = H / ny, e = (c.gap ?? 0.006) / 2, z = c.joint === undefined ? 0 : (c.proud ?? 0.004), at = (a: number, b: number, k: number): V3 => [0, 1, 2].map((i) => o[i]! + u[i]! * a + v[i]! * b + q[i]! * k) as V3;
  if (c.joint !== undefined) g.use(c.joint).quad(at(0, 0, 0), at(W, 0, 0), at(W, H, 0), at(0, H, 0));
  for (let j = 0; j < ny; j++) {
    const s = j % 2 ? (c.bond ?? 0) * w : 0; let a0 = 0, b0 = 0;
    for (let i = s > 0 ? -1 : 0; i < nx; i++) {
      const x0 = Math.max(0, i * w + s), x1 = Math.min(W, (i + 1) * w + s), back = c.book && i & 1; if (x1 - x0 < 0.02) continue; if (!back) { a0 = R.rand(0, 7); b0 = R.rand(0, 7); }
      const U = (x: number) => a0 + (back ? w - (x - i * w - s) : x - i * w - s);
      g.use(R.pick(ms)).quad(at(x0 + e, j * h + e, z), at(x1 - e, j * h + e, z), at(x1 - e, (j + 1) * h - e, z), at(x0 + e, (j + 1) * h - e, z), [[U(x0), b0], [U(x1), b0], [U(x1), b0 + h], [U(x0), b0 + h]]);
    }
  }
}
const X: V3 = [1, 0, 0], Y: V3 = [0, 1, 0], Z: V3 = [0, 0, 1], X_: V3 = [-1, 0, 0], Z_: V3 = [0, 0, -1];
/** Slabs on a wall facing the street, from x0 to x1 and y0 to y1. */
export const face = (R: Room, ms: readonly M[], x0: number, x1: number, y0: number, y1: number, z: number, c: Cut) => clad(R, ms, [x0, y0, z], X, Y, x1 - x0, y1 - y0, c);
/** … on a wall that runs into the depth, from z0 (near) to z1; it looks to the right (+1) or to the left. */
export const flank = (R: Room, ms: readonly M[], x: number, z0: number, z1: number, y0: number, y1: number, look: 1 | -1, c: Cut) => clad(R, ms, look > 0 ? [x, y0, z0] : [x, y0, z1], look > 0 ? Z_ : Z, Y, z0 - z1, y1 - y0, c);
/** … on the floor, from x0 to x1 and z0 (near) to z1. */
export const pave = (R: Room, ms: readonly M[], x0: number, x1: number, z0: number, z1: number, y: number, c: Cut) => clad(R, ms, [x0, y, z0], X, Z_, x1 - x0, z0 - z1, c);
/** … under a ceiling. */
export const soffit = (R: Room, ms: readonly M[], x0: number, x1: number, z0: number, z1: number, y: number, c: Cut) => clad(R, ms, [x0, y, z1], X, Z, x1 - x0, z0 - z1, c);
/** Square pier clad on four sides, its middle at (x, z). */
export function pier(R: Room, ms: readonly M[], x: number, z: number, sx: number, sz: number, y0: number, y1: number, rows: number, joint?: M, cols = 1): void {
  const c: Cut = { n: [cols, rows], joint, gap: 0.008 }; face(R, ms, x - sx / 2, x + sx / 2, y0, y1, z + sz / 2, c); clad(R, ms, [x + sx / 2, y0, z - sz / 2], X_, Y, sx, y1 - y0, c); flank(R, ms, x - sx / 2, z + sz / 2, z - sz / 2, y0, y1, -1, c); flank(R, ms, x + sx / 2, z + sz / 2, z - sz / 2, y0, y1, 1, c);
}
/** Floor of large irregular slabs with fine joints. The pattern closes after the width of the hall. */
export function crazy(R: Room, ms: readonly M[], joint: M, z0: number, z1: number, cell: number, gap = 0.014, y = 0): void {
  const g = R.g, W = R.w, nx = Math.max(2, Math.round(W / cell)), nz = Math.max(2, Math.round((z0 - z1) / cell)) + 2, sx = W / nx, sz = (z0 - z1) / (nz - 2), pts: V2[] = [];
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) pts.push([(i + 0.5 + (j & 1) * 0.5 + R.rand(-0.38, 0.38)) * sx, z0 + sz - (j + 0.5 + R.rand(-0.38, 0.38)) * sz]);
  g.use(joint).quad([0, y - 0.004, z0], [W, y - 0.004, z0], [W, y - 0.004, z1], [0, y - 0.004, z1]);
  for (const [px, pz] of pts) {
    let poly: V2[] = [[px - W, z1], [px + W, z1], [px + W, z0], [px - W, z0]];
    for (const [qx, qz] of pts) for (const k of [-W, 0, W]) {
      const dx = qx + k - px, dz = qz - pz, l = Math.hypot(dx, dz); if (l < 1e-6 || l > cell * 4) continue; const nxx = dx / l, nzz = dz / l, lim = l / 2 - gap / 2, side = (p: V2) => (p[0] - px) * nxx + (p[1] - pz) * nzz - lim, out: V2[] = [];
      for (let i = 0; i < poly.length; i++) { const a = poly[i]!, b = poly[(i + 1) % poly.length]!, sa = side(a), sb = side(b); if (sa <= 0) out.push(a); if (sa < 0 !== sb < 0 && sa !== sb) { const t = sa / (sa - sb); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); } } poly = out; if (poly.length < 3) break;
    }
    if (poly.length < 3) continue; g.use(R.pick(ms)); const du = R.rand(0, 7), dv = R.rand(0, 7), a = R.rand(0, TAU), c = Math.cos(a), s = Math.sin(a), id = poly.map(([x, z]) => g.v([x, y, z], [0, 1, 0], du + x * c - z * s, dv + x * s + z * c)); for (let i = 1; i < id.length - 1; i++) g.tri(id[0]!, id[i + 1]!, id[i]!);
  }
}

// ---------------------------------------------------------------- arches

/** Wall W × H facing +z with an arched opening w × h in the middle of its foot; the opening is `deep` metres deep. */
export function archWall(g: Geo, m: M, W: number, H: number, w: number, h: number, deep = 0, reveal = m, y0 = 0, n = 28): void {
  const r = w / 2, c = h - r, pt = (i: number): V2 => { const a = PI - (i / n) * PI; return [Math.cos(a) * r, c + Math.sin(a) * r]; }, q = (a: V2, b: V2, d: V2, e: V2) => g.quad([a[0], a[1], 0], [b[0], b[1], 0], [d[0], d[1], 0], [e[0], e[1], 0], [a, b, d, e]);
  g.use(m); q([-W / 2, y0], [-r, y0], [-r, H], [-W / 2, H]); q([r, y0], [W / 2, y0], [W / 2, H], [r, H]); for (let i = 0; i < n; i++) { const a = pt(i), b = pt(i + 1); q(a, b, [b[0], H], [a[0], H]); }
  if (deep > 0) { g.use(reveal); let l = 0; const p: V2[] = [[-r, y0], ...Array.from({ length: n + 1 }, (_, i) => pt(i)), [r, y0]]; for (let i = 0; i < p.length - 1; i++) { const a = p[i]!, b = p[i + 1]!, s = Math.hypot(a[0] - b[0], a[1] - b[1]); if (s < 1e-6) continue; g.quad([a[0], a[1], 0], [a[0], a[1], -deep], [b[0], b[1], -deep], [b[0], b[1], 0], [[0, l], [deep, l], [deep, l + s], [0, l + s]]); l += s; } }
}
/** Moulding around an arched opening w × h: `prof` = [out from the edge, out of the wall] pairs, from the edge outwards. */
export function archMould(g: Geo, m: M, w: number, h: number, prof: V2[], y0 = 0, n = 28): void {
  const r = w / 2, c = h - r; g.use(m); const row = (o: number, z: number): V3[] => [[-r - o, y0, z], ...Array.from({ length: n + 1 }, (_, i) => { const a = PI - (i / n) * PI; return [Math.cos(a) * (r + o), c + Math.sin(a) * (r + o), z] as V3; }), [r + o, y0, z]];
  for (let k = 0; k < prof.length - 1; k++) { const a = row(...prof[k]!), b = row(...prof[k + 1]!); for (let i = 0; i < a.length - 1; i++) if (v3.len(v3.sub(a[i]!, a[i + 1]!)) > 1e-6) g.quad(a[i]!, a[i + 1]!, b[i + 1]!, b[i]!); }
}

// ---------------------------------------------------------------- doors, lifts, stairs

const arrow = (R: Room, up: boolean, on: boolean) => P.draw(R, 40, 40, (c, w, h) => { T.fill(c, '#070708', w, h); c.fillStyle = on ? '#ffb347' : '#4a3a24'; c.beginPath(); const s = up ? 1 : -1; c.moveTo(w / 2, h * (0.5 - 0.32 * s)); c.lineTo(w * 0.84, h * (0.5 + 0.26 * s)); c.lineTo(w * 0.16, h * (0.5 + 0.26 * s)); c.fill(); });
/** Lift: two leaves set back in a metal reveal, a lantern above, call buttons at its right. For onWall, or placed with `at`. */
export function lift(R: Room, o: { leaf: M; frame: M; w?: number; h?: number; k?: number; call?: boolean; on?: boolean }): void {
  const g = R.g, w = o.w ?? 1.2, h = o.h ?? 2.45, t = 0.09; g.use(o.frame); for (const s of [-1, 1]) g.bevelBox(s * (w / 2 + 0.06), (h + 0.12) / 2, 0.02, 0.12, h + 0.12, t, 0.006); g.bevelBox(0, h + 0.06, 0.02, w, 0.12, t, 0.006);
  for (const s of [-1, 1]) { g.use(o.leaf).box((s * w) / 4, h / 2, 0.004, w / 2 - 0.005, h, 0.012); } g.use(K.common(R).black).box(0, h / 2, 0.002, 0.012, h, 0.01); g.use(o.frame).box(0, 0.004, 0.03, w, 0.008, 0.07);
  g.use(K.common(R).black).box(0, h + 0.34, 0.014, 0.5, 0.2, 0.028); [-1, 1].forEach((s) => { g.use(lit(R, arrow(R, s < 0, !!o.on && s < 0), 420)); K.card(g, s * 0.11, h + 0.34, 0.0285, 0.15, 0.15); });
  if (o.call !== false) { g.use(o.frame).bevelBox(w / 2 + 0.36, 1.12, 0.008, 0.1, 0.26, 0.014, 0.003); g.use(shine(R, o.k ?? 3400, 2.5)); for (const s of [-1, 1]) g.disc([w / 2 + 0.36, 1.12 + s * 0.05, 0.016], [0, 0, 1], 0.018, 14); }
}
/** Escalator going up towards −z; its lower comb at the origin, on the floor. Shape and steps come from src/shared/rides.ts; every face is there once and none lies in the plane of another. */
export function escalator(R: Room, rise: number, o: { steel?: M; clad?: M; light?: { k: number; lm: number } } = {}): void {
  const g = R.g, C = K.common(R), steel = o.steel ?? R.mat({ layer: 'metal_brushed', c: '#b4b7ba', m: 1, r: 0.3 }), of: Record<RideStuff, M> = { steel, rubber: C.rubber, comb: R.mat({ c: '#c9a020', r: 0.45 }), plate: R.mat({ c: '#8e9194', m: 0.7, r: 0.42 }), clad: o.clad ?? R.mat({ c: '#aeb0b2', r: 0.45 }), skirt: R.mat({ c: '#4a4c4f', m: 0.5, r: 0.4 }), glass: R.mat({ c: '#e6f2ee', glass: true }), step: R.mat({ c: '#54575b', m: 0.6, r: 0.5 }) }, edge = R.mat({ c: '#c79a1c', r: 0.5 });
  const put = (q: RideFace) => { g.use(of[q.of]); if (q.of === 'glass') g.quad2(...q.p); else g.quad(...q.p, q.uv); }; for (const q of rideFaces(rise)) put(q);
  for (let s = 0; s < rideLength(rise) + RIDE.pitch; s += RIDE.pitch) { for (const q of stepFaces(rise, s)) put(q); const [a, y] = rideAt(rise, s); g.use(edge).quad([-RIDE.half, y + RIDE.lift + 0.002, -a], [RIDE.half, y + RIDE.lift + 0.002, -a], [RIDE.half, y + RIDE.lift + 0.002, -a - 0.03], [-RIDE.half, y + RIDE.lift + 0.002, -a - 0.03]); }
  if (o.light) for (const x of [-1, 1]) for (let i = 0; i < 12; i++) { const at = (k: number): V3 => { const [a, y] = rideAt(rise, (rideLength(rise) * k) / 12); return [x * (RIDE.half - 0.03), y + RIDE.lift + 0.12, -a]; }; K.led(R, at(i), at(i + 1), { w: 0.012, lm: o.light.lm, k: o.light.k, n: [-x, 0, 0] }); }
}
/** The same, whose steps the city moves as soon as the hall stands there as a mesh: in that mesh it is left out (`part` -1), in the picture it stands still. */
export function ride(R: Room, r: Ride, o: Parameters<typeof escalator>[2] = {}): void { R.rides.push(r); const g = R.g, from = g.part.length; R.at(r.at[0], r.at[1], -r.at[2], r.yaw + PI, () => escalator(R, r.rise, o)); for (let i = from; i < g.part.length; i++) g.part[i] = -1; }
/** Revolving door: a drum of curved glass with a dark canopy, four wings with push bars, a mat. Its middle at the origin. */
export function revolver(R: Room, r: number, h: number, m: M, o: { turn?: number; lm?: number; k?: number } = {}): void {
  const g = R.g, C = K.common(R), glass = R.mat({ c: '#dfe9e6', glass: true }), a0 = 0.62; g.use(m); g.lathe(0, 0, [[r + 0.06, h], [r + 0.06, h + 0.42]], 48); g.disc([0, h, 0], [0, -1, 0], r + 0.06, 48); g.disc([0, h + 0.42, 0], [0, 1, 0], r + 0.06, 48); g.lathe(0, 0, [[r + 0.05, 0], [r + 0.05, 0.06], [r - 0.05, 0.06]], 48);
  for (const s of [0, PI]) { const n = 16, p = (i: number): V2 => { const a = s + a0 + ((PI - 2 * a0) * i) / n; return [Math.cos(a) * r, Math.sin(a) * r]; }; g.use(glass); for (let i = 0; i < n; i++) { const a = p(i), b = p(i + 1); g.quad([a[0], 0.06, a[1]], [b[0], 0.06, b[1]], [b[0], h, b[1]], [a[0], h, a[1]]); } g.use(m); for (const i of [0, n]) { const q = p(i); g.cylinder([q[0], 0, q[1]], [q[0], h, q[1]], 0.035, 0.035, 10, false); } }
  R.at(0, 0, 0, o.turn ?? 0.5, (q) => { q.use(m).cylinder([0, 0, 0], [0, h, 0], 0.045, 0.045, 14, false); for (let i = 0; i < 4; i++) R.at(0, 0, 0, (i * PI) / 2, (p) => { p.use(m); for (const y of [0.09, h - 0.05]) p.box(r / 2, y, 0, r - 0.08, y < 1 ? 0.18 : 0.09, 0.04); p.box(r - 0.07, h / 2, 0, 0.05, h, 0.04); p.use(C.steel).box(r / 2, 1.05, 0.05, r - 0.3, 0.05, 0.02); p.use(glass).box(r / 2, h / 2, 0, r - 0.1, h - 0.2, 0.008, 'xXyYz'); }); });
  g.use(R.mat({ c: '#1b1c1d', r: 0.95 })).cylinder([0, 0, 0], [0, 0.012, 0], r - 0.03, r - 0.03, 40, 'top'); if (o.lm) for (const [x, z] of [[0.5, 0.3], [-0.5, 0.3], [0, -0.55]] as const) K.downlight(R, x * r, z * r, { lm: o.lm, k: o.k ?? 3500, y: h, trim: m });
}

// ---------------------------------------------------------------- furniture

/** Quilted leather cushion lying flat, its middle at the origin. */
export function quilt(g: Geo, w: number, d: number, t: number, nx: number, nz: number, n = 4, puff = 0.016): void {
  const e = 0.03; g.surface(nx * n, nz * n, (u, v) => { const a = Math.abs(Math.sin(u * nx * PI)), b = Math.abs(Math.sin(v * nz * PI)), k = Math.min(1, Math.min(u, 1 - u) * (w / e)), l = Math.min(1, Math.min(v, 1 - v) * (d / e)); return [(u - 0.5) * w, t / 2 - puff + puff * Math.pow(a * b, 0.42) - 0.02 * (1 - Math.sqrt(k * (2 - k)) * Math.sqrt(l * (2 - l))), (0.5 - v) * d]; }, { uv: (u, v) => [u * w, v * d] });
  g.box(0, -0.018, 0, w, t - 0.036, d, 'Y');
}
/** Low armless lounge chair: two quilted cushions on crossed chrome bars. */
export function lounge(R: Room, hide: M, metal: M): void {
  const g = R.g; R.tilt(0, 0.375, 0.04, 0, -0.13, 0, (q) => quilt(q.use(hide), 0.74, 0.68, 0.11, 5, 5)); R.tilt(0, 0.615, -0.315, 0, 1.25, 0, (q) => quilt(q.use(hide), 0.74, 0.62, 0.11, 5, 5));
  g.use(metal); for (const s of [-1, 1]) { const x = s * 0.33; K.bent(g, [[x, 0.86, -0.45], [x, 0.62, -0.37], [x, 0.34, -0.2], [x, 0.17, 0.08], [x, 0.0, 0.35]], 0.014, 7, 5); K.bent(g, [[x, 0.385, 0.37], [x, 0.29, 0.06], [x, 0.17, -0.14], [x, 0.0, -0.4]], 0.014, 7, 5); } for (const [y, z] of [[0.83, -0.44], [0.36, 0.33], [0.29, -0.2]] as const) K.rod(g, [-0.33, y, z], [0.33, y, z], 0.01, 6);
}
/** Backless leather daybed on steel legs, long side towards +z. */
export function daybed(R: Room, hide: M, metal: M, w = 1.95, d = 0.92): void {
  const g = R.g; R.at(0, 0.385, 0, 0, (q) => quilt(q.use(hide), w, d, 0.13, Math.round(w / 0.14), Math.round(d / 0.14), 3, 0.012)); g.use(metal); for (const z of [-1, 1]) g.box(0, 0.295, z * (d / 2 - 0.03), w, 0.045, 0.025); for (const s of [-1, 1]) { g.box(s * (w / 2 - 0.1), 0.295, 0, 0.03, 0.04, d - 0.06); for (const z of [-1, 1]) { K.rod(g, [s * (w / 2 - 0.25), 0.28, z * (d / 2 - 0.05)], [s * (w / 2 - 0.08), 0, z * (d / 2 - 0.05)], 0.014, 8); K.rod(g, [s * (w / 2 - 0.08), 0.28, z * (d / 2 - 0.05)], [s * (w / 2 - 0.25), 0, z * (d / 2 - 0.05)], 0.014, 8); } }
}
/** Low square-cut sofa on a thin steel frame. */
export function settee(R: Room, cloth: M, metal: M, w: number, o: { d?: number; back?: boolean; seats?: number } = {}): void {
  const g = R.g, d = o.d ?? 0.82, n = o.seats ?? Math.max(1, Math.round(w / 0.75)), s = (w - 0.06) / n; g.use(metal); for (const x of [-1, 1]) for (const z of [-1, 1]) g.box(x * (w / 2 - 0.02), 0.13, z * (d / 2 - 0.02), 0.025, 0.26, 0.025); for (const z of [-1, 1]) g.box(0, 0.25, z * (d / 2 - 0.02), w, 0.025, 0.025);
  g.use(cloth); for (let i = 0; i < n; i++) K.soft(g, -w / 2 + 0.03 + s * (i + 0.5), 0.345, o.back === false ? 0 : 0.07, s - 0.008, 0.17, o.back === false ? d - 0.04 : d - 0.18, 0.028, 0.006, 6); if (o.back !== false) { K.soft(g, 0, 0.5, -d / 2 + 0.09, w - 0.04, 0.42, 0.15, 0.03, 0.004, 6); for (const x of [-1, 1]) K.soft(g, x * (w / 2 - 0.07), 0.44, 0.02, 0.11, 0.3, d - 0.1, 0.028, 0.003, 6); }
}
/** Low table: a sheet of glass or stone on a steel frame. */
export function lowTable(R: Room, top: M, metal: M, w: number, d: number, h = 0.4): void { const g = R.g; g.use(metal); for (const x of [-1, 1]) { for (const z of [-1, 1]) g.box(x * (w / 2 - 0.02), h / 2, z * (d / 2 - 0.02), 0.022, h, 0.022); g.box(x * (w / 2 - 0.02), h - 0.012, 0, 0.022, 0.024, d - 0.04); } for (const z of [-1, 1]) g.box(0, h - 0.012, z * (d / 2 - 0.02), w - 0.04, 0.024, 0.022); g.use(top).bevelBox(0, h + 0.009, 0, w, 0.018, d, 0.004); }
/** Free-standing reception counter, `len` along x. The staff stands or sits behind it (−z). */
export function desk(R: Room, len: number, o: { front: (g: Geo, w: number, h: number) => void; top: M; body: M; plinth?: M; h?: number; d?: number; screens?: [number, number][]; line?: { k: number; lm: number }; bouquet?: number; chairs?: boolean }): void {
  const g = R.g, C = K.common(R), h = o.h ?? 1.08, d = o.d ?? 0.8; g.use(o.plinth ?? C.black).box(0, 0.05, -0.02, len - 0.12, 0.1, d - 0.1); g.use(o.body); for (const s of [-1, 1]) g.box(s * (len / 2 - 0.03), h / 2 + 0.02, -0.04, 0.06, h - 0.16, d - 0.04); g.box(0, 0.74, -0.2, len - 0.12, 0.035, d - 0.36); g.box(0, h / 2, 0.24, len - 0.12, h - 0.2, 0.02, 'Z');
  R.at(0, 0.1, d / 2 - 0.02, 0, (q) => o.front(q, len, h - 0.15)); g.use(o.top).bevelBox(0, h - 0.025, d / 2 - 0.19, len + 0.05, 0.05, 0.42, 0.006); if (o.line) { K.led(R, [-len / 2 + 0.05, 0.102, d / 2 - 0.06], [len / 2 - 0.05, 0.102, d / 2 - 0.06], { w: 0.016, lm: o.line.lm, k: o.line.k, n: v3.norm([0, -1, 0.5]) }); K.led(R, [-len / 2 + 0.1, h - 0.055, 0.2], [len / 2 - 0.1, h - 0.055, 0.2], { w: 0.014, lm: o.line.lm, k: o.line.k, n: v3.norm([0, -1, -0.7]) }); }
  for (const [x, yaw] of o.screens ?? []) { R.at(x, 0.758, -0.16, PI + yaw, () => K.monitor(R, P.screen(R, R.pick(['mail', 'dash', 'login', 'map']), 160, 96), { w: 0.54, h: 0.31, lift: 0.4 })); R.at(x, 0.76, -0.36, PI + yaw, (q) => { q.use(C.black).box(0, 0.006, 0, 0.4, 0.012, 0.13); }); R.at(x + 0.42, 0.76, -0.25, 0.2, () => K.papers(R, 0, 0, 0, 2)); }
  if (o.chairs) for (const [x, yaw] of o.screens ?? []) R.at(x + 0.05, 0, -1.0, yaw, (q) => K.officeChair(q, C.charcoal, C.charcoal, C.black, C.chrome));
  if (o.bouquet !== undefined) R.at(o.bouquet, h, d / 2 - 0.2, 0, () => bouquet(R, 0.95));
}
/** Tall glass vase with branches, lilies and greens: what stands on the counter of a bank tower, new every Monday. */
export function bouquet(R: Room, h: number, cols: string[] = ['#efe9dc', '#e9dfe0', '#d98fa5', '#f3efe6'], vase?: M): void {
  const g = R.g, H = h * 0.38; g.use(vase ?? R.mat({ c: '#cfe0da', glass: true })); K.turn(g, 0, 0, 0, [[0.075, 0], [0.082, 0.01], [0.085, H * 0.5], [0.1, H]], 20); g.use(R.mat({ c: '#7f9a78', r: 0.1 })).cylinder([0, 0.01, 0], [0, H * 0.7, 0], 0.076, 0.079, 18, 'top');
  for (let i = 0; i < 46; i++) {
    const a = i * 2.4 + R.rand(-0.3, 0.3), t = R.rand(0.12, 0.62) * (i % 5 ? 1 : 0.5), l = h * R.rand(0.42, 0.74) * (i % 5 ? 1 : 1.18), d: V3 = [Math.cos(a) * Math.sin(t), Math.cos(t), Math.sin(a) * Math.sin(t)], p: V3 = [Math.cos(a) * 0.04, H * 0.9, Math.sin(a) * 0.04], e = v3.add(p, v3.scale(d, l)); g.use(R.mat({ c: i % 5 ? '#4d6b36' : '#6a5236', r: 0.6 })); K.rod(g, p, e, i % 5 ? 0.003 : 0.005, 5);
    if (i % 5 === 0) { for (let k = 0; k < 9; k++) { const q = v3.lerp(p, e, 0.35 + k * 0.075); g.use(R.mat({ c: R.pick(['#e9d9dd', '#f1e9e4', '#d9a9b8']), r: 0.8, trans: 0.2, thin: true })).ellipsoid([q[0] + R.rand(-0.02, 0.02), q[1], q[2] + R.rand(-0.02, 0.02)], [0.018, 0.014, 0.018], 6, 4); } continue; }
    if (i % 3 === 0) { for (let k = 0; k < 3; k++) { g.use(R.mat({ c: R.pick(['#3f6a35', '#5a8248', '#6f9350']), r: 0.45, trans: 0.2, thin: true })); K.leaf(g, v3.lerp(p, e, 0.5 + k * 0.22), a + k * 2.1, 0.5, 0.17, 0.055, 0.8, { n: 3 }); } continue; }
    const col = R.pick(cols); for (let k = 0; k < 6; k++) { g.use(R.mat({ c: R.vary(col, 0.05), r: 0.7, trans: 0.25, thin: true })); K.leaf(g, e, a + (k * TAU) / 6, 0.75, 0.095, 0.05, 0.9, { n: 3 }); } g.use(R.mat({ c: '#d9b03a', r: 0.7 })).ellipsoid(v3.add(e, [0, 0.015, 0]), [0.012, 0.02, 0.012], 6, 4);
  }
}
/** A leaf of two triangles, folded along its rib: for crowns of a thousand. */
export function leafy(g: Geo, p: V3, yaw: number, up: number, len: number, wid: number): void {
  const c = Math.cos(yaw), s = Math.sin(yaw), e = Math.cos(up), f = Math.sin(up), tip: V3 = [p[0] + c * e * len, p[1] + f * len, p[2] - s * e * len], m = v3.lerp(p, tip, 0.42), k = wid / 2, l: V3 = [m[0] + s * k - c * f * k * 0.4, m[1] + e * k * 0.4, m[2] + c * k + s * f * k * 0.4], r: V3 = [m[0] - s * k - c * f * k * 0.4, m[1] + e * k * 0.4, m[2] - c * k + s * f * k * 0.4];
  g.face3(p, tip, l); g.face3(p, r, tip); g.face3(p, l, tip); g.face3(p, tip, r);
}
const GREENS = ['#2f5230', '#3d6638', '#4d7a41', '#28472b', '#5c8a4a'];
/** Low bush or a clump of leaves: `n` leaves in a flat ball of radius r. */
export function shrub(R: Room, x: number, y: number, z: number, r: number, h: number, n = 150, cols = GREENS): void { const g = R.g, ms = cols.map((q) => R.mat({ c: q, r: 0.45, trans: 0.2, thin: true })); for (let i = 0; i < n; i++) { const a = R.rand(0, TAU), t = Math.sqrt(R.r()), u = R.r(); g.use(ms[i % ms.length]!); leafy(g, [x + Math.cos(a) * r * t * 0.8, y + h * u * (1 - 0.5 * t * t), z + Math.sin(a) * r * t * 0.8], -a + R.rand(-0.9, 0.9), R.rand(-0.1, 0.9), R.rand(0.1, 0.2), R.rand(0.04, 0.07)); } }
/** Broad-leaved tree in a tub: a slim trunk that forks, its leaves in clouds round the ends of the branches. */
export function tree(R: Room, h: number, o: { pot?: M; r?: number; ph?: number; square?: boolean; crown?: number; leaves?: number; cols?: string[] } = {}): void {
  const g = R.g, r = o.r ?? 0.42, ph = o.ph ?? 0.62, C = K.common(R), pot = o.pot ?? C.black, bark = R.mat({ c: '#6b5a45', r: 0.9 }); g.use(pot); if (o.square) { for (const s of [-1, 1]) { g.box(s * (r - 0.015), ph / 2, 0, 0.03, ph, r * 2); g.box(0, ph / 2, s * (r - 0.015), r * 2 - 0.06, ph, 0.03); } g.use(C.soil).box(0, ph - 0.05, 0, r * 2 - 0.06, 0.02, r * 2 - 0.06, 'y'); } else { K.turn(g, 0, 0, 0, [[r * 0.82, 0], [r, ph], [r * 0.93, ph], [r * 0.92, ph - 0.06]], 32); g.use(C.soil).cylinder([0, ph - 0.06, 0], [0, ph - 0.05, 0], r * 0.92, r * 0.92, 24, 'top'); }
  g.use(bark); const f: V3 = [R.rand(-0.08, 0.08), ph + (h - ph) * 0.38, R.rand(-0.08, 0.08)]; K.bent(g, [[0, ph - 0.06, 0], [0.04, ph + (h - ph) * 0.2, -0.02], f], (t) => 0.045 - 0.014 * t, 8, 4); const c = o.crown ?? h * 0.24, tips: V3[] = [];
  for (let i = 0; i < 11; i++) { const a = i * 2.4 + R.rand(-0.3, 0.3), q = i < 8 ? R.rand(0.45, 0.8) : R.rand(0.05, 0.3), e: V3 = [Math.cos(a) * c * q, ph + (h - ph) * (i < 8 ? R.rand(0.56, 0.82) : R.rand(0.84, 0.95)), Math.sin(a) * c * q]; g.use(bark); K.bent(g, [f, [(f[0] + e[0]) * 0.42, (f[1] + e[1]) / 2, (f[2] + e[2]) * 0.42], e], (t) => 0.02 - 0.014 * t, 5, 3); tips.push(e); }
  const ms = (o.cols ?? GREENS).map((q) => R.mat({ c: q, r: 0.42, trans: 0.22, thin: true })), k = c * 0.5; for (let i = 0; i < (o.leaves ?? 1300); i++) { const t = tips[i % tips.length]!, d = v3.norm([R.rand(-1, 1), R.rand(-0.75, 1), R.rand(-1, 1)]), q = v3.scale(d, k * Math.pow(R.r(), 0.4)); g.use(ms[Math.floor(R.r() * ms.length)]!); leafy(g, [t[0] + q[0], t[1] + q[1] * 0.72, t[2] + q[2]], Math.atan2(-d[2], d[0]) + R.rand(-0.7, 0.7), R.rand(-0.95, 0.35), R.rand(0.1, 0.17), R.rand(0.045, 0.07)); }
}
/** Upright slab with a picture on its front: directory, digital screen. */
export function totem(R: Room, art: Rect, m: M, o: { w?: number; h?: number; nits?: number; foot?: boolean } = {}): void { const g = R.g, w = o.w ?? 0.72, h = o.h ?? 2.05; g.use(m).bevelBox(0, h / 2, 0, w, h, 0.09, 0.006); if (o.foot !== false) g.bevelBox(0, 0.01, 0, w + 0.12, 0.02, 0.36, 0.004); g.use(lit(R, art, o.nits ?? 260, 0.08)); K.card(g, 0, h * 0.53, 0.0462, w - 0.05, h * 0.88); }
/** List of floors and tenants, only bars where the small print would be. */
export const directory = (R: Room, title: string, o: { bg?: string; ink?: string; accent?: string; w?: number; h?: number } = {}): Rect => P.draw(R, o.w ?? 240, o.h ?? 620, (c: Ctx, w, h) => {
  const bg = o.bg ?? '#0b0d10', ink = o.ink ?? '#e9e6dd', ac = o.accent ?? '#d8a24a'; T.fill(c, bg, w, h); T.fit(c, title, w / 2, h * 0.06, w * 0.78, h * 0.05, T.SANS, ink, 600); c.fillStyle = ac; c.fillRect(w * 0.11, h * 0.1, w * 0.78, 2); const n = Math.round(h / 24);
  for (let i = 0; i < n - 5; i++) { const y = h * 0.135 + i * 24, k = i % 9 === 8; if (y > h * 0.93) break; if (k) { c.fillStyle = ac; c.globalAlpha = 0.6; c.fillRect(w * 0.11, y, w * 0.78, 1); c.globalAlpha = 1; continue; } T.text(c, String(n * 2 - i * 2), w * 0.11, y, 13, T.SANS, ac, 'left', 600); c.fillStyle = ink; c.globalAlpha = 0.85; let x = w * 0.28; for (let q = R.int(1, 3); q > 0; q--) { const l = R.rand(18, 46); c.fillRect(x, y - 4, Math.min(l, w * 0.9 - x), 7); x += l + 6; if (x > w * 0.8) break; } c.globalAlpha = 1; }
});
/** Octagonal lantern on a chain: bronze ribs, opal glass, a pierced crown. Its lower tip at y. */
export function lantern(R: Room, x: number, y: number, z: number, r: number, h: number, o: { metal: M; k?: number; lm?: number; top: number }): void {
  const g = R.g, pr = (k: number): V2[] => [[r * 0.3 * k, h * 0.12], [r * 0.86 * k, h * 0.24], [r * k, h * 0.34], [r * k, h * 0.7], [r * 0.8 * k, h * 0.78]], L = R.lumens(o.lm ?? 6500, TAU * r * h * 0.62, o.k ?? 2900); g.use(R.mat({ c: '#000000', glow: L, lamp: true })); K.turn(g, x, y, z, pr(0.965), 8);
  g.use(o.metal); for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; g.tube(pr(1).map(([q, v]) => [x + Math.cos(a) * q, y + v, z - Math.sin(a) * q] as V3), r * 0.045, 5); } for (const [v, k] of [[0.34, 1], [0.7, 1], [0.52, 1], [0.24, 0.86]] as const) g.lathe(x, z, [[r * k * 1.0, y + h * v - 0.02], [r * k * 1.06, y + h * v], [r * k * 1.0, y + h * v + 0.02]], 8);
  K.turn(g, x, y, z, [[0, 0], [r * 0.12, h * 0.03], [r * 0.06, h * 0.07], [r * 0.34, h * 0.12]], 12); K.turn(g, x, y, z, [[r * 0.84, h * 0.77], [r * 0.9, h * 0.8], [r * 0.5, h * 0.86], [r * 0.42, h * 0.92], [r * 0.16, h * 0.96], [r * 0.1, h]], 16); for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; g.ellipsoid([x + Math.cos(a) * r * 0.86, y + h * 0.83, z - Math.sin(a) * r * 0.86], [r * 0.07, h * 0.045, r * 0.07], 7, 6); }
  const n = Math.max(3, Math.round((o.top - y - h) / 0.32)); for (let i = 0; i < n; i++) { const a = y + h + ((o.top - y - h) * i) / n, b = y + h + ((o.top - y - h) * (i + 1)) / n; K.rod(g, [x, a, z], [x, b, z], 0.011, 5); if (i % 2) g.ellipsoid([x, a, z], [0.03, 0.05, 0.03], 7, 5); }
}

// ---------------------------------------------------------------- old banking halls

/** Band of carved stone: a vine that winds through leaves and grapes, light and shade painted on. The picture closes left and right. */
export const vine = (R: Room, w: number, h: number, stone: string, n = 4): Rect => P.draw(R, w, h, (c) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(stone.slice(i, i + 2), 16)) as [number, number, number], tone = (k: number) => `rgb(${[r, g, b].map((v) => Math.min(255, Math.round(v * k))).join(',')})`, L = w / n; T.fill(c, tone(0.8), w, h); c.lineCap = 'round';
  const layer = (dx: number, dy: number, k: number) => {
    c.save(); c.translate(dx, dy); c.strokeStyle = c.fillStyle = tone(k); c.lineWidth = h * 0.055; c.beginPath(); for (let x = -L; x <= w + L; x += 3) { const y = h * (0.5 + 0.24 * Math.sin((x / L) * TAU)); if (x < -L + 1) c.moveTo(x, y); else c.lineTo(x, y); } c.stroke();
    for (let i = -1; i <= n * 2; i++) { const x = (i * L) / 2 + L / 4, s = i & 1 ? 1 : -1, y = h * (0.5 + s * 0.02); c.lineWidth = h * 0.04; c.beginPath(); for (let t = 0; t < 5; t += 0.15) { const q = h * 0.2 * (1 - t / 5.6); c.lineTo(x + Math.cos(t * 1.25 + 1) * q, y + s * Math.sin(t * 1.25 + 1) * q); } c.stroke(); for (let k = 0; k < 5; k++) { const a = k * 1.25 + 0.4; c.beginPath(); c.ellipse(x + Math.cos(a) * h * 0.27, y + s * Math.sin(a) * h * 0.25, h * 0.085, h * 0.04, s * a, 0, TAU); c.fill(); } }
    for (const y of [0.05, 0.95]) { c.lineWidth = h * 0.05; c.beginPath(); c.moveTo(-9, h * y); c.lineTo(w + 9, h * y); c.stroke(); } c.restore();
  };
  layer(h * 0.02, h * 0.03, 0.46); layer(0, 0, 1.02); layer(-h * 0.008, -h * 0.012, 1.18);
});
/** Barrel vault along x with sunk panels in two steps and a rosette in each; springs at y0 on both sides of zc, half as wide as rz, ry high. */
export function coffers(R: Room, x0: number, x1: number, y0: number, zc: number, rz: number, ry: number, nx: number, na: number, m: { rib: M; step: M; field: M; rose: M }, a0 = 0.06): void {
  const g = R.g, W = (x1 - x0) / nx, len = PI * Math.sqrt((rz * rz + ry * ry) / 2), hA = (len * (1 - (2 * a0) / PI)) / na, P0 = (x: number, t: number, d: number): V3 => { const a = a0 + (PI - 2 * a0) * t, c = Math.cos(a), s = Math.sin(a), l = Math.hypot(c / rz, s / ry); return [x, y0 + s * ry + ((s / ry) / l) * d, zc + c * rz + ((c / rz) / l) * d]; };
  const ring = (xa: number, xb: number, ta: number, tb: number, d: number, i: number, k: number, dd: number) => { // frame between two rectangles; k = inset, dd = how much deeper the inner one lies
    const kt = (k / hA) * (tb - ta) , o = [[xa, ta], [xb, ta], [xb, tb], [xa, tb]] as const, q = [[xa + k, ta + kt], [xb - k, ta + kt], [xb - k, tb - kt], [xa + k, tb - kt]] as const; g.use(i); for (let e = 0; e < 4; e++) { const f = (e + 1) % 4; g.quad(P0(...o[f]!, d), P0(...o[e]!, d), P0(...q[e]!, d + dd), P0(...q[f]!, d + dd), [[1, 0], [0, 0], [0, 1], [1, 1]].map(([a, b]) => [a! * (e & 1 ? hA : W), b!] as V2) as [V2, V2, V2, V2]); }
  };
  for (let i = 0; i < nx; i++) for (let j = 0; j < na; j++) {
    const xa = x0 + i * W, ta = j / na, tb = (j + 1) / na, e = Math.min(W, hA), k1 = e * 0.12, k2 = e * 0.1, f = (tb - ta) / hA; ring(xa, xa + W, ta, tb, 0, m.rib, k1, 0); ring(xa + k1, xa + W - k1, ta + k1 * f, tb - k1 * f, 0, m.step, 0.02, 0.14); const u = k1 + 0.02; ring(xa + u, xa + W - u, ta + u * f, tb - u * f, 0.14, m.rib, k2, 0); const v = u + k2; ring(xa + v, xa + W - v, ta + v * f, tb - v * f, 0.14, m.step, 0.02, 0.13);
    const w = v + 0.02, c = P0(xa + W / 2, (ta + tb) / 2, 0.27), n = v3.norm(v3.sub(P0(xa + W / 2, (ta + tb) / 2, 0), c)); g.use(m.field).quad(P0(xa + W - w, ta + w * f, 0.27), P0(xa + w, ta + w * f, 0.27), P0(xa + w, tb - w * f, 0.27), P0(xa + W - w, tb - w * f, 0.27));
    g.use(m.rose); const s = (e / 2 - w) * 0.72, t1: V3 = [1, 0, 0], t2 = v3.cross(n, t1); for (let q = 0; q < 6; q++) { const a = (q * TAU) / 6, p = v3.add(c, v3.add(v3.scale(t1, Math.cos(a) * s * 0.55), v3.scale(t2, Math.sin(a) * s * 0.55))); g.cylinder(p, v3.add(p, v3.scale(n, 0.06)), s * 0.42, s * 0.16, 6, 'top'); } g.cylinder(c, v3.add(c, v3.scale(n, 0.11)), s * 0.34, s * 0.12, 8, 'top');
  }
}
/** Lamp with a green glass shade on a brass stem, as on every bank clerk's desk. */
export function bankerLamp(R: Room, lm = 260): void {
  const g = R.g, C = K.common(R); g.use(C.brass); K.turn(g, 0, 0, 0, [[0.085, 0], [0.085, 0.012], [0.03, 0.026], [0.011, 0.05], [0.009, 0.2], [0.02, 0.22], [0.009, 0.24], [0.009, 0.33]], 18); g.use(R.mat({ c: '#1f6a43', r: 0.12, trans: 0.4 })); g.surface(16, 7, (u, v) => { const a = (v - 0.5) * PI * 0.94; return [(u - 0.5) * 0.27, 0.315 + Math.cos(a) * 0.055, Math.sin(a) * 0.075]; });
  g.use(R.mat({ c: '#e9e6da', r: 0.5 })); g.surface(4, 7, (u, v) => { const a = (0.5 - v) * PI * 0.94; return [(u - 0.5) * 0.268, 0.314 + Math.cos(a) * 0.052, Math.sin(a) * 0.072]; }); g.use(shine(R, 2700, lm / (PI * 0.2 * PI * 0.024) / 200)); g.tube([[-0.1, 0.33, 0], [0.1, 0.33, 0]], 0.012, 8);
}
/** Strip of mosaic: lozenges in warm colours between dark lines. */
export const mosaic = (R: Room, w: number, h: number, n: number, cols = ['#b9622e', '#1d1b1a', '#d9c49a', '#8a3a24']): Rect => P.draw(R, w, h, (c) => {
  T.fill(c, '#cdb891', w, h); const s = w / n; for (let i = 0; i < n; i++) { const x = (i + 0.5) * s, y = h / 2; for (const [k, q] of [[0.5, cols[1]!], [0.42, cols[i % 2 ? 0 : 3]!], [0.27, cols[2]!], [0.15, cols[1]!]] as const) { c.fillStyle = q; c.beginPath(); c.moveTo(x - s * k, y); c.lineTo(x, y - h * k * 0.76); c.lineTo(x + s * k, y); c.lineTo(x, y + h * k * 0.76); c.fill(); } } c.fillStyle = cols[1]!; for (const y of [0, 0.06, 0.9, 0.96]) c.fillRect(0, h * y, w, h * 0.04); c.strokeStyle = 'rgba(60,45,30,.28)'; c.lineWidth = 1; for (let x = 0; x < w; x += 5) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); } for (let y = 0; y < h; y += 5) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); }
});

// ---------------------------------------------------------------- stairs and balconies

/** Glass balustrade from a to b, both on the floor or on a flight of stairs, with a steel handrail. */
export function rail(R: Room, a: V3, b: V3, m: { pane: M; steel: M }, o: { h?: number; posts?: number } = {}): void {
  const g = R.g, h = o.h ?? 1.06, l = Math.hypot(b[0] - a[0], b[2] - a[2]), n = o.posts ?? Math.max(1, Math.round(l / 1.3)), up = (p: V3, y: number): V3 => [p[0], p[1] + y, p[2]]; g.use(m.pane).quad2(up(a, 0.07), up(b, 0.07), up(b, h - 0.05), up(a, h - 0.05)); g.use(m.steel); K.rod(g, up(a, h), up(b, h), 0.023, 9); for (let i = 0; i <= n; i++) { const p = v3.lerp(a, b, i / n); g.box(p[0], p[1] + h / 2, p[2], 0.022, h, 0.022); }
}
/** Flight of stairs that climbs along x from the origin: `rise` high, `run` long, `w` wide (along z, its middle at 0). */
export function stairs(R: Room, w: number, rise: number, run: number, n: number, m: { tread: M; side: M; pane: M; steel: M }, o: { closed?: boolean } = {}): void {
  const g = R.g, r = rise / n, t = run / n; for (let i = 0; i < n; i++) { g.use(m.tread).box((i + 0.5) * t + 0.012, (i + 1) * r - 0.024, 0, t + 0.025, 0.048, w - 0.06); if (o.closed) g.use(m.side).box(i * t + 0.01, (i + 0.5) * r, 0, 0.012, r, w - 0.06); }
  g.use(m.side); for (const s of [-1, 1]) { const z = (s * w) / 2, k = 0.03, lo = (x: number) => (x / run) * rise - 0.2, hi = (x: number) => (x / run) * rise + 0.16; for (const q of [-k, k]) g.quad2([0, Math.max(0, lo(0)), z + q], [run, lo(run), z + q], [run, hi(run), z + q], [0, hi(0), z + q]); g.quad2([0, hi(0), z - k], [run, hi(run), z - k], [run, hi(run), z + k], [0, hi(0), z + k]); g.quad2([0, lo(0), z - k], [run, lo(run), z - k], [run, lo(run), z + k], [0, lo(0), z + k]); rail(R, [0.05, 0.12, z], [run, rise + 0.12, z], m, { h: 0.95, posts: 4 }); }
}
/** Boards laid across a wall with gaps between them, from x0 to x1 and y0 to y1. */
export function boards(g: Geo, m: M, x0: number, x1: number, y0: number, y1: number, z: number, pitch = 0.13, t = 0.035): void { const n = Math.max(1, Math.round((y1 - y0) / pitch)), p = (y1 - y0) / n; g.use(m); for (let i = 0; i < n; i++) g.box((x0 + x1) / 2, y0 + (i + 0.5) * p, z + t / 2, x1 - x0, p * 0.78, t, 'xXz'); }
