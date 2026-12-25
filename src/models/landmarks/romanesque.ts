/**
 * Romanesque in rock-faced sandstone, as it was built here in the 1880s and 90s: walls with round-arched openings between heavy mullions, round shafts of
 * two kinds of stone at the corners, clusters of engaged columns, friezes full of carving, slate roofs with copper hips, gabled stone dormers and round chimneys.
 * The carving is waves of knots and leaves out of a formula, no copy of any. Everything is bound to the materials of one building.
 */
import { rng, type Geo, type V2, type V3 } from '../../core/geo.ts';
import { Face, TAU, arch, archivolt, band, beam, boss, circle, gableSlopes, inset, lerp, rect, reveal, sheet, skirt, slab, sweep, v3 } from './kit.ts';
import { GL, litGlass } from './mats.ts';

export interface Skin { /** rock-faced walls */ stone: number; /** cut stone: sills, reveals, mouldings */ trim: number; /** carving and hoods, darker */ carve: number; /** window frames */ frame: number; slate: number; copper: number }
/** One opening: arched or square, middle, width, sill, springing or head. */
export interface Op {
  a: boolean; u: number; w: number; v: number; t: number; /** stone or wooden posts */ m?: number; /** rails, 0..1 of the straight part */ x?: number[]; /** ring of cut stone round the arch, and the hood outside it */ r?: number; h?: number;
  fill?: number; deep?: number; /** stone cross instead of a wooden frame */ cross?: boolean; /** without a sill of its own */ bare?: boolean; /** a doorway one can look through, so high; the glass begins above it */ open?: number;
}
export const A = (u: number, w: number, v: number, t: number, o: Partial<Op> = {}): Op => ({ a: true, u, w, v, t, ...o });
export const R = (u: number, w: number, v: number, t: number, o: Partial<Op> = {}): Op => ({ a: false, u, w, v, t, ...o });
export const each = (us: readonly number[], f: (u: number, i: number) => Op | Op[]): Op[] => us.flatMap(f);
/** Outline of a wall from v0 to v1 whose top is cut down to vn where dormers stand in it. */
export const notched = (len: number, v0: number, v1: number, vn: number, gaps: readonly (readonly [number, number])[]): V2[] => [[0, v0], [len, v0], [len, v1], ...[...gaps].reverse().flatMap(([a, b]): V2[] => [[b, v1], [b, vn], [a, vn], [a, v1]]), [0, v1]];
/** n places over the width w, evenly, e kept free at both ends. */
export const spread = (w: number, n: number, e = 0): number[] => Array.from({ length: n }, (_, i) => e + ((w - 2 * e) * (i + 0.5)) / n);

interface WallSpec { mat?: number; /** more holes, for fields of another stone that the caller fills */ cut?: V2[][]; seed?: number; /** outline, if it is no rectangle over the whole face */ out?: V2[]; u0?: number; u1?: number; /** painted-on openings, for walls nobody walks up to */ flat?: boolean; /** seen from the road only: no wooden frames, fewer corners in the arches */ plain?: boolean }

export function romanesque(S: Skin) {
  const loopOf = (p: Op, n: number): V2[] => { if (!p.a) return rect(p.u - p.w / 2, p.v, p.u + p.w / 2, p.t); const l = arch(p.u - p.w / 2, p.v, p.u + p.w / 2, p.t, p.w / 2, n); return p.t - p.v < 0.01 ? l.slice(2) : l; };

  /** Wall between v0 and v1 with its openings: reveals, glass, frames, sills, rings of voussoirs. */
  function wall(g: Geo, hi: boolean, f: Face, v0: number, v1: number, ops: Op[], o: WallSpec = {}): void {
    const mat = o.mat ?? S.stone, out = o.out ?? rect(o.u0 ?? 0, v0, o.u1 ?? f.len, v1), rnd = rng(o.seed ?? Math.round(f.o[0] * 13 + f.o[2] * 7 + v0 * 3) + 5000), flat = o.flat ?? false, plain = flat || (o.plain ?? false), segs = (w: number): number => (w > 3 ? 10 : plain ? (w > 2 ? 5 : 3) : w > 2.2 ? 7 : w > 1.5 ? 6 : 4); g.use(mat);
    if (!hi) { sheet(g, f, out); for (const p of ops) { if (p.w < 0.75) continue; g.use(p.fill ?? GL.dim); sheet(g, f, loopOf(p, 2), [], 0.13); } return; }
    const loops = ops.map((p) => loopOf(p, segs(p.w))); sheet(g, f, out, flat ? [] : o.cut ? [...loops, ...o.cut] : loops);
    ops.forEach((p, i) => {
      const L = loops[i]!, D = flat ? -0.03 : (p.deep ?? (p.w > 1.9 ? 0.46 : 0.32)), a = p.u - p.w / 2, b = p.u + p.w / 2, half = p.a && p.t - p.v < 0.01, n = segs(p.w), framed = p.w > 0.7 && !p.cross && !plain;
      const bar = (u0: number, v: number, u1: number, w: number, d: number) => g.quad(f.p(u0, v, d), f.p(u1, v, d), f.p(u1, w, d), f.p(u0, w, d));
      if (!flat) { g.use(S.trim); reveal(g, f, L, 0, -D, !half && ((!p.bare && p.v > 1 && p.w > 0.9) || p.v > 12)); } const above = p.open ? (l: V2[], e: number): V2[] => l.map(([u, v]): V2 => [u, Math.max(v, p.v + p.open! + e)]) : (l: V2[]): V2[] => l; if (framed) { g.use(S.frame); sheet(g, f, above(L, 0), [], -D); } g.use(p.fill ?? litGlass(rnd())); sheet(g, f, above(framed ? inset(L, 0.08) : L, 0.08), [], framed ? 0.02 - D : -D); g.use(S.frame);
      if (half) { for (let k = 1; k < 5; k++) { const q = (k / 5) * Math.PI, c = Math.cos(q), s = Math.sin(q), r = p.w / 2, e = 0.045, z = 0.06 - D; g.quad(f.p(p.u + c * r * 0.42 + s * e, p.t + s * r * 0.42 - c * e, z), f.p(p.u + c * r + s * e, p.t + s * r - c * e, z), f.p(p.u + c * r - s * e, p.t + s * r + c * e, z), f.p(p.u + c * r * 0.42 - s * e, p.t + s * r * 0.42 + c * e, z)); } archivolt(g, f, p.u, p.t, p.w * 0.19, 0.09, 0.06 - D, 8); }
      if (p.cross) g.use(S.trim); const e = p.cross ? 0.11 : 0.045, m = p.m ?? 0, dm = p.cross ? 0.16 - D : 0.055 - D;
      for (let k = 1; k <= m; k++) { const u = a + (p.w * k) / (m + 1), h = p.w / 2, top = p.a ? p.t + Math.sqrt(Math.max(0, h * h - (u - p.u) ** 2)) : p.t; if (p.cross) slab(g, f, u - e, p.v, u + e, top, -D, dm, 'tb'); else bar(u - e, p.v, u + e, top, dm); }
      for (const x of p.x ?? []) { const v = lerp(p.v, p.t, x); if (p.cross) slab(g, f, a, v - e, b, v + e, -D, dm, 'lr'); else bar(a, v - e, b, v + e, dm + 0.004); }
      if (p.r) { g.use(S.trim); archivolt(g, f, p.u, p.t, p.w / 2, p.r, 0.035, n); } if (p.h) { g.use(S.carve); archivolt(g, f, p.u, p.t, p.w / 2 + (p.r ?? 0), p.h, 0.13, n, p.t, true); }
      if (!p.a && p.w > 0.9 && !flat) { g.use(S.trim); bar(a - 0.22, p.t + 0.004, b + 0.22, p.t + 0.42, 0.03); }
      if (!p.bare && p.v > 1 && p.w > 0.9 && !flat) { g.use(S.trim); if (flat) bar(a - 0.16, p.v - 0.24, b + 0.16, p.v, 0.03); else slab(g, f, a - 0.16, p.v - 0.24, b + 0.16, p.v, -D, 0.12, 'lrb'); }
    });
  }

  /** Carved stone in low relief between two corners, h deep: knots and leaves in rows, sampled every `cell` metres. Its edge lies flat on the depth d. */
  function relief(g: Geo, f: Face, u0: number, v0: number, u1: number, v1: number, d: number, h: number, cell: number, knot = 0.8, mat = S.carve): void {
    const nu = Math.max(2, Math.round((u1 - u0) / cell)), nv = Math.max(2, Math.round((v1 - v0) / cell)), kv = Math.max(1, Math.round((v1 - v0) / knot)), ku = Math.max(1, Math.round((u1 - u0) / knot));
    const H = (s: number, t: number): number => { const y = t * kv, j = Math.min(kv - 1, Math.floor(y)), x = s * ku + (j % 2) * 0.5, i = Math.floor(x), a = x - i - 0.5, b = y - j - 0.5, r = Math.hypot(a, b), q = Math.atan2(b, a), e = Math.min(1, Math.min(s * ku, (1 - s) * ku, t * kv, (1 - t) * kv) * 5); return h * e * (0.62 * Math.max(0, 1 - r * 1.7) + 0.38 * (0.5 + 0.5 * Math.cos(q * 4 + r * 9 + ((i + j) % 2) * 3))); };
    g.use(mat); const base = g.vertexCount, E = 0.012; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const s = i / nu, t = j / nv, hu = (H(Math.min(1, s + E), t) - H(Math.max(0, s - E), t)) / (2 * E * (u1 - u0)), hv = (H(s, Math.min(1, t + E)) - H(s, Math.max(0, t - E))) / (2 * E * (v1 - v0)), l = Math.hypot(hu, hv, 1); g.v(f.p(lerp(u0, u1, s), lerp(v0, v1, t), d + H(s, t)), [(-f.ux * hu + f.nx) / l, -hv / l, (-f.uz * hu + f.nz) / l], lerp(u0, u1, s), lerp(v0, v1, t)); }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = base + j * (nu + 1) + i, b = a + 1, c = b + nu + 1, e = c - 1; if ((i + j) % 2) g.tri(a, b, c).tri(a, c, e); else g.tri(a, b, e).tri(b, c, e); }
  }

  /** Round shaft up a corner: courses of two stones in turn, growing out of a cone at its foot and closed by a stone cap. */
  function shaft(g: Geo, hi: boolean, x: number, z: number, y0: number, y1: number, r: number, o: { foot?: number; cap?: number; segs?: number; step?: number } = {}): void {
    const n = hi ? (o.segs ?? 8) : 4, foot = o.foot ?? 0, cap = o.cap ?? r * 1.5, a = y0 + foot; g.use(S.stone); if (foot) g.lathe(x, z, [[0.05, y0], [r * 0.55, y0 + foot * 0.45], [r * 1.12, a]], n); g.lathe(x, z, [[r, a], [r, y1]], n);
    g.use(S.trim); g.lathe(x, z, hi ? [[r, y1 - 0.15], [r * 1.16, y1], [r * 0.95, y1 + cap * 0.45], [r * 0.5, y1 + cap * 0.82], [0, y1 + cap]] : [[r, y1], [0, y1 + cap]], n); if (!hi || !o.step) return;
    for (let y = a + o.step * 0.4; y < y1 - o.step * 0.4; y += o.step) g.lathe(x, z, [[r + 0.035, y], [r + 0.035, y + o.step * 0.5]], n);
  }

  /** n engaged columns side by side round u, with one block below and one carved capital above. */
  function cluster(g: Geo, hi: boolean, f: Face, u: number, v0: number, v1: number, n: number, r: number, d = 0, cap = r * 2.2): void {
    const w = n * r * 2.25; g.use(S.trim); slab(g, f, u - w / 2 - 0.05, v0, u + w / 2 + 0.05, v0 + r * 1.3, d, d + r * 1.5, hi ? 'b' : 'lrb'); g.use(S.carve);
    const c0 = v1 - cap, q = (a: number, va: number, da: number, b: number, vb: number, db: number) => { g.quad(f.p(u - a, va, da), f.p(u + a, va, da), f.p(u + b, vb, db), f.p(u - b, vb, db)); g.quad(f.p(u - a, va, d), f.p(u - a, va, da), f.p(u - b, vb, db), f.p(u - b, vb, d)); g.quad(f.p(u + a, va, da), f.p(u + a, va, d), f.p(u + b, vb, d), f.p(u + b, vb, db)); }; q(w / 2 - 0.02, c0, d + r * 1.05, w / 2 + r * 0.45, v1 - cap * 0.25, d + r * 1.7); slab(g, f, u - w / 2 - r * 0.55, v1 - cap * 0.25, u + w / 2 + r * 0.55, v1, d, d + r * 1.85, 't');
    if (!hi) { g.use(S.trim); slab(g, f, u - w / 2, v0 + r, u + w / 2, c0, d, d + r, 'tb'); return; }
    g.use(S.trim); for (let i = 0; i < n; i++) { const uc = u + (i - (n - 1) / 2) * r * 2.25, b = g.vertexCount; for (let k = 0; k <= 4; k++) { const a = (k / 4) * Math.PI, c = -Math.cos(a), s = Math.sin(a), nn: V3 = [f.ux * c + f.nx * s, 0, f.uz * c + f.nz * s]; g.v(f.p(uc + c * r, v0 + r, d + s * r), nn, k * r, 0); g.v(f.p(uc + c * r, c0, d + s * r), nn, k * r, c0 - v0); } for (let k = 0; k < 4; k++) { const e = b + k * 2; g.tri(e, e + 2, e + 3).tri(e, e + 3, e + 1); } }
  }

  /** Round window: stone ring, glass, spokes. */
  function wheel(g: Geo, hi: boolean, f: Face, u: number, v: number, r: number, t: number, d: number, spokes: number, fill: number = GL.warm): void {
    const n = hi ? (r > 1.5 ? 20 : 14) : 8, o = circle(u, v, r + t, n), i = circle(u, v, r, n); if (!hi) { g.use(fill); sheet(g, f, i, [], d + 0.1); return; } g.use(S.trim); boss(g, f, o, d, d + 0.34, [], false); band(g, f, o, i, d + 0.34); reveal(g, f, i, d + 0.34, d + 0.1); g.use(fill); sheet(g, f, i, [], d + 0.1); g.use(S.trim);
    for (let k = 0; k < spokes; k++) { const a = ((k + 0.5) / spokes) * TAU, c = Math.cos(a), s = Math.sin(a), e = Math.min(0.075, r * 0.055), z = d + 0.2; g.quad(f.p(u + c * r * 0.26 + s * e, v + s * r * 0.26 - c * e, z), f.p(u + c * r + s * e, v + s * r - c * e, z), f.p(u + c * r - s * e, v + s * r + c * e, z), f.p(u + c * r * 0.26 - s * e, v + s * r * 0.26 + c * e, z)); }
    if (spokes) { band(g, f, circle(u, v, r * 0.34, 10), circle(u, v, r * 0.2, 10), d + 0.21); if (r > 1.5) band(g, f, circle(u, v, r * 0.74, 16), circle(u, v, r * 0.67, 16), d + 0.205); }
  }

  /** Slope of slate: a and b on the eave, c and d above them (one point if the slope ends in a tip). */
  const slope = (g: Geo, a: V3, b: V3, c: V3, d: V3, mat = S.slate): void => { g.use(mat); const e = v3.norm(v3.sub(b, a)), n = v3.norm(v3.cross(v3.sub(b, a), v3.sub(d, a))), up = v3.cross(n, e), uv = (p: V3): V2 => [v3.dot(v3.sub(p, a), e), v3.dot(v3.sub(p, a), up)]; if (v3.len(v3.sub(c, d)) < 0.01) { const i = g.vertexCount; for (const p of [a, b, c]) g.v(p, n, ...uv(p)); g.tri(i, i + 1, i + 2); } else g.quad(a, b, c, d, [uv(a), uv(b), uv(c), uv(d)]); };
  /** Copper over hips and ridges. */
  const hips = (g: Geo, lines: [V3, V3][], w = 0.26): void => { g.use(S.copper); for (const [a, b] of lines) beam(g, a, b, w, w * 0.62, [0, 1, 0], false); };
  const spike = (g: Geo, p: V3, h: number, r = 0.2): void => { g.use(S.copper); g.lathe(p[0], p[2], [[r, p[1] - 0.1], [r * 1.3, p[1] + h * 0.22], [r * 0.45, p[1] + h * 0.36], [r * 0.8, p[1] + h * 0.52], [0.02, p[1] + h]], 6); };
  /** Hipped roof over a rectangle with its ridge from (ax, az) to (bx, bz). */
  function hipped(g: Geo, hi: boolean, x0: number, z0: number, x1: number, z1: number, y: number, top: number, [ax, az, bx, bz]: [number, number, number, number], tip = 1.5): void {
    const P: V3 = [ax, top, az], Q: V3 = [bx, top, bz], NW: V3 = [x0, y, z0], SW: V3 = [x0, y, z1], SE: V3 = [x1, y, z1], NE: V3 = [x1, y, z0], X = Math.abs(bx - ax) > Math.abs(bz - az);
    if (X) { slope(g, SW, SE, Q, P); slope(g, NE, NW, P, Q); slope(g, NW, SW, P, P); slope(g, SE, NE, Q, Q); } else { slope(g, NW, SW, Q, P); slope(g, SE, NE, P, Q); slope(g, SW, SE, Q, Q); slope(g, NE, NW, P, P); }
    if (!hi) return; hips(g, [[NW, P], [SW, X ? P : Q], [SE, Q], [NE, X ? Q : P], [P, Q]]); if (tip) for (const p of v3.len(v3.sub(P, Q)) > 0.5 ? [P, Q] : [P]) spike(g, p, tip);
  }
  /** Gable of stone with a coping, standing on a face between u0 and u1; behind it a roof that runs `back` into the building. */
  function gable(g: Geo, hi: boolean, f: Face, u0: number, u1: number, v0: number, ve: number, va: number, back: number, ops: Op[], o: WallSpec & { d?: number; ball?: number; slate?: boolean } = {}): void {
    const um = (u0 + u1) / 2, q = f.sub(0, f.len, 0, o.d ?? 0), k = (va - ve) / (um - u0); wall(g, hi, q, v0, ve, ops, { ...o, out: [[u0, v0], [u1, v0], [u1, ve], [um, va], [u0, ve]] }); g.use(o.mat ?? S.stone);
    if (ve - v0 > 0.05) { g.quad(q.p(u0, v0, -back), q.p(u0, v0, 0), q.p(u0, ve, 0), q.p(u0, ve, -back)); g.quad(q.p(u1, v0, 0), q.p(u1, v0, -back), q.p(u1, ve, -back), q.p(u1, ve, 0)); }
    if (o.slate !== false) { g.use(S.slate); gableSlopes(g, q, u0, u1, ve, va - ve - 0.12, -back, -0.1, 0.14); } if (!hi) return;
    g.use(S.trim); for (const s of [-1, 1]) { const e = um + s * (um - u0 + 0.16), y = ve - 0.16 * k, a = q.p(e, y, 0.16), b = q.p(um, va, 0.16), c = q.p(um, va + 0.3, 0.16), d = q.p(e, y + 0.3, 0.16), A2 = q.p(e, y + 0.3, -0.3), B2 = q.p(um, va + 0.3, -0.3); const lo = q.p(e, y, -0.02), hi2 = q.p(um, va, -0.02); if (s < 0) { g.quad(a, b, c, d); g.quad(d, c, B2, A2); g.quad(lo, hi2, b, a); } else { g.quad(b, a, d, c); g.quad(c, d, A2, B2); g.quad(hi2, lo, a, b); } }
    if (o.ball) { const t = q.p(um, 0, -0.05), h = o.ball; g.lathe(t[0], t[2], [[h * 0.2, va + 0.1], [h * 0.2, va + 0.32 * h], [h * 0.36, va + 0.4 * h], [h * 0.36, va + 0.48 * h], [h * 0.22, va + 0.56 * h], [h * 0.3, va + 0.78 * h], [0.02, va + h]], 7); }
  }
  /** Round chimney: ribs up its shaft, rings, a crown. */
  function chimney(g: Geo, hi: boolean, x: number, z: number, y0: number, y1: number, r: number): void {
    const n = hi ? 14 : 7, h = y1 - y0; g.use(S.stone); g.lathe(x, z, [[r, y0], [r * 0.94, y1 - h * 0.14]], n); g.use(S.trim); g.lathe(x, z, [[r * 0.94, y1 - h * 0.14], [r * 1.12, y1 - h * 0.12], [r * 1.12, y1 - h * 0.09], [r * 0.98, y1 - h * 0.08], [r * 0.98, y1 - h * 0.035], [r * 1.16, y1 - h * 0.025], [r * 1.16, y1], [r * 0.8, y1]], n); if (!hi) return;
    for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU, c = Math.cos(a), s = Math.sin(a), q = r * 1.0; beam(g, [x + c * q, y0, z + s * q], [x + c * q * 0.95, y1 - h * 0.13, z + s * q * 0.95], r * 0.2, r * 0.16, [c, 0, s], false); } for (const k of [0.3, 0.62]) g.lathe(x, z, [[r * 0.98, y0 + h * k], [r * 1.12, y0 + h * k + 0.12], [r * 1.12, y0 + h * k + 0.45], [r * 0.98, y0 + h * k + 0.6]], n);
  }
  /** Square stack with ribs. */
  function stack(g: Geo, hi: boolean, x: number, z: number, sx: number, sz: number, y0: number, y1: number): void {
    g.use(S.stone); g.box(x, (y0 + y1 - 0.4) / 2, z, sx, y1 - y0 - 0.4, sz, 'yY'); g.use(S.trim); g.box(x, y1 - 0.45, z, sx + 0.4, 0.55, sz + 0.4); if (!hi) return; g.box(x, y1 - 1.5, z, sx + 0.22, 0.3, sz + 0.22); g.use(S.stone); for (const [nx, nz, w, d] of [[0, 1, sx, sz], [1, 0, sz, sx]] as const) for (const e of [-1, 1]) for (const k of [-0.24, 0.24]) g.box(x + nx * e * (d / 2 + 0.05) + nz * k * w, (y0 + y1 - 2) / 2, z + nz * e * (d / 2 + 0.05) + nx * k * w, nz ? 0.24 : 0.1, y1 - y0 - 2, nz ? 0.1 : 0.24, 'yY');
  }
  /** Gutter and cornice of an eave that dormers break through: between u0 and u1 of a face, without the stretches of `gaps` [from, to]. */
  function eave(g: Geo, hi: boolean, f: Face, y: number, gaps: readonly (readonly [number, number])[]): void { let u = 0; for (const [a, b] of [...gaps, [f.len, f.len] as const]) { if (a - u > 0.1) { const p = f.p(u, 0), q = f.p(a, 0); courses(g, hi, [p[0], p[2], q[0], q[2]], false, 0, [], y); } u = b; } }
  /** Mouldings round a ring: water table, strings, and under the eaves a cornice on blocks. */
  function courses(g: Geo, hi: boolean, ring: number[], closed: boolean, foot: number, strings: readonly number[], eave: number): void {
    g.use(S.trim); if (foot) sweep(g, ring, closed, hi ? [[0.26, 0], [0.26, foot - 0.2], [0, foot]] : [[0.26, 0], [0, foot]], 0.1, false); for (const y of strings) sweep(g, ring, closed, [[0, -0.22], [0.2, -0.06], [0, 0.22]], y, false);
    if (!eave) return; g.use(S.carve); sweep(g, ring, closed, hi ? [[0, -0.95], [0.14, -0.88], [0.16, -0.5], [0.46, -0.3], [0.48, 0]] : [[0, -0.9], [0.46, 0]], eave, false); g.use(S.copper); sweep(g, ring, closed, [[0.44, 0], [0.64, 0.05], [0.64, 0.25], [0.3, 0.29]], eave, false);
  }
  const pyramid = (g: Geo, ring: number[], y: number, tip: V3): void => { const n = ring.length / 2; for (let i = 0; i < n; i++) { const j = (i + 1) % n; slope(g, [ring[i * 2]!, y, ring[i * 2 + 1]!], [ring[j * 2]!, y, ring[j * 2 + 1]!], tip, tip); } };
  return { wall, relief, shaft, cluster, wheel, slope, hips, spike, hipped, gable, chimney, stack, courses, eave, pyramid, skirt };
}
