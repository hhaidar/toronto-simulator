/**
 * Bends a body where it was hit. Everything depends on the place alone and not on the triangle, so that panels that touch keep touching: first the triangles in the way of a blow are cut
 * small enough to fold, by a rule that is the same for both neighbours of an edge, then every corner moves with what is around it, and its normal turns as the surface there does.
 */
import { Geo, type PartDef } from '../core/geo.ts';
import type { Blow } from './blow.ts';

const clamp = (x: number, a: number, b: number): number => (x < a ? a : x > b ? b : x);
export const smooth = (a: number, b: number, x: number): number => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const hash = (x: number, y: number, z: number): number => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1440662683); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
/** 0 to 1, soft. */
export function noise(x: number, y: number, z: number): number {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), f = (t: number) => t * t * t * (t * (t * 6 - 15) + 10), u = f(x - i), v = f(y - j), w = f(z - k), m = (a: number, b: number, t: number) => a + (b - a) * t;
  return m(m(m(hash(i, j, k), hash(i + 1, j, k), u), m(hash(i, j + 1, k), hash(i + 1, j + 1, k), u), v), m(m(hash(i, j, k + 1), hash(i + 1, j, k + 1), u), m(hash(i, j + 1, k + 1), hash(i + 1, j + 1, k + 1), u), v), w);
}
/** -1 to 1 with sharp ridges: sheet metal folds along lines. */
const ridges = (x: number, y: number, z: number): number => 1 - 2 * Math.abs(2 * noise(x, y, z) - 1);

/** Few long folds that run more or less across the way of the blow, flat sheet between them, and some small creases where they meet. `s` into the body, `t` sideways, `y` up. */
function folds(s: number, t: number, y: number, q: number): number { const u = s + 0.22 * (noise(t * 1.7 + q, y * 1.9, 5.5) - 0.5); return ridges(t * 1.1 - q, y * 1.5 + q, u * 4.4) + 0.5 * ridges(t * 2.6 + q, y * 3.1, u * 3.2 - q) + 0.16 * ridges(t * 7.5, y * 8 + q, u * 9); }

/** What the body is like around the blows. */
export interface Hull { /** Half width, half length, height of the shoulder. */ hw: number; hl: number; mid: number; /** Axles, which stay where they are, and the radius of the arches around them. */ zF: number; zR: number; arch: number }
export type V = [number, number, number];

/** Metres that a blow reaches into the body: at least so far that nothing turns inside out. */
export const reach = (b: Blow, H: Hull): number => { const ends = Math.abs(b.nz) > 0.7, room = ends ? (b.nz > 0 ? H.zF - b.z : b.z - H.zR) + 0.12 : 0.62 * H.hw; return Math.max(1.75 * b.d, Math.min(room, 0.34 + 1.5 * b.d)); };
/** How much of a blow arrives at a place (0 to 1) and how deep inside that is. */
function touch(b: Blow, x: number, y: number, z: number): [k: number, s: number] {
  const dx = x - b.x, dz = z - b.z, s = dx * b.nx + dz * b.nz, t = Math.abs(-dx * b.nz + dz * b.nx), soft = 0.16 + 0.75 * b.d; if (t > b.w + soft) return [0, s];
  const up = y - b.y, over = Math.abs(up) - b.h; return [(1 - smooth(b.w * 0.8, b.w + soft, t)) * (1 - smooth(0, up > 0 ? 0.3 + 0.35 * b.d : 0.34, over)), s];
}
/** Moves a place in the undamaged body to where it is now. */
export function moved(l: readonly Blow[], H: Hull, x: number, y: number, z: number, out: V): V {
  let ox = 0, oy = 0, oz = 0;
  for (const b of l) {
    const [k, s] = touch(b, x, y, z); if (k <= 0) continue; const t = -(x - b.x) * b.nz + (z - b.z) * b.nx; const L = reach(b, H), ends = Math.abs(b.nz) > 0.7, in_ = s <= 0 ? b.d - 0.82 * Math.max(s, -0.4) : b.d * (1 - smooth(0, L, s)); if (s >= L) continue;
    // folds: along the way of the blow the sheet goes to and fro, and it bulges out of the way
    const e = smooth(-0.02, 0.14 * L, s) * (1 - smooth(0.5 * L, L, s)), q = b.seed * 17, f = folds(s, t, y, q), a = Math.min(0.075, 0.24 * b.d) * k * e, push = in_ * k + a * 0.5 * f;
    ox += b.nx * push; oz += b.nz * push;
    if (ends) { const side = clamp(x / H.hw, -1, 1), up = clamp((y - H.mid * 0.62) / (H.mid * 0.6), -1, 1); ox += side * Math.abs(side) ** 3 * a * (0.7 + 0.9 * f); oy += up * Math.abs(up) ** 2 * a * (0.5 + 0.8 * f) - (1 - smooth(0, L, Math.max(0, s))) * k * b.d * 0.05; }
    else oy += a * 0.4 * f;
  }
  // several blows on one spot do not add up without end
  const m = Math.hypot(ox, oz), most = 0.85; if (m > most) { const g = most / m; ox *= g; oz *= g; }
  out[0] = x + ox; out[1] = Math.max(0.03, y + oy); out[2] = z + oz; return out;
}

/** Metres pressed in around a place, whatever its height. */
export const felt = (l: readonly Blow[], x: number, z: number, side: boolean): number => l.reduce((m, b) => (Math.abs(b.nx) > 0.7 === side ? Math.max(m, touch(b, x, b.y, z)[0] * b.d) : m), 0);
/** Is anything moved here? With some room around it. */
export function near(l: readonly Blow[], H: Hull, x: number, y: number, z: number, more: number): boolean {
  for (const b of l) { const dx = x - b.x, dz = z - b.z, s = dx * b.nx + dz * b.nz, t = Math.abs(-dx * b.nz + dz * b.nx), up = y - b.y; if (s > -0.5 && s < reach(b, H) + more && t < b.w + 0.16 + 0.75 * b.d + more && Math.abs(up) < b.h + 0.36 + 0.35 * b.d + more) return true; } return false;
}

/** The arrays of a model while it is taken apart. A corner belongs to one triangle or to many, as in the model. */
export interface Mesh { pos: number[]; nrm: number[]; uv: number[]; mat: number[]; part: number[]; idx: number[]; /** What every triangle belongs to, see parts.ts. */ of: number[]; moves: PartDef[] }
export const meshOf = (g: Geo): Mesh => ({ pos: Array.from(g.pos), nrm: Array.from(g.nrm), uv: Array.from(g.uv), mat: Array.from(g.mat), part: Array.from(g.part), idx: Array.from(g.idx), of: new Array(g.idx.length / 3).fill(0), moves: g.parts });
export const copyOf = (m: Mesh): Mesh => ({ pos: m.pos.slice(), nrm: m.nrm.slice(), uv: m.uv.slice(), mat: m.mat.slice(), part: m.part.slice(), idx: m.idx.slice(), of: m.of.slice(), moves: m.moves });
/** A new corner on the way from `a` to `b`. */
function between(m: Mesh, a: number, b: number, t: number): number {
  const i = m.mat.length; let l = 0; for (let k = 0; k < 3; k++) { m.pos.push(m.pos[a * 3 + k]! + (m.pos[b * 3 + k]! - m.pos[a * 3 + k]!) * t); const n = m.nrm[a * 3 + k]! + (m.nrm[b * 3 + k]! - m.nrm[a * 3 + k]!) * t; m.nrm.push(n); l += n * n; }
  l = Math.sqrt(l) || 1; for (let k = 0; k < 3; k++) m.nrm[i * 3 + k]! /= l; for (let k = 0; k < 2; k++) m.uv.push(m.uv[a * 2 + k]! + (m.uv[b * 2 + k]! - m.uv[a * 2 + k]!) * t); m.mat.push(m.mat[a]!); m.part.push(m.part[a]!); return i;
}
/** Cuts every edge that `at` says something about, at that share of its way. `at` sees the ends in an order that does not depend on the triangle. */
function split(m: Mesh, at: (a: number, b: number) => number): boolean {
  const mids = new Map<number, number>(), P = m.pos, n0 = m.mat.length, idx: number[] = [], of: number[] = []; let any = false;
  const mid = (a: number, b: number): number => {
    let s = a, e = b; for (let k = 0; k < 3; k++) { const d = P[a * 3 + k]! - P[b * 3 + k]!; if (d) { if (d > 0) { s = b; e = a; } break; } }
    const key = s * n0 + e, had = mids.get(key); if (had !== undefined) return had; const t = at(s, e), i = t > 0.001 && t < 0.999 ? between(m, s, e, t) : -1; mids.set(key, i); return i;
  };
  for (let t = 0; t < m.of.length; t++) {
    const a = m.idx[t * 3]!, b = m.idx[t * 3 + 1]!, c = m.idx[t * 3 + 2]!, ab = mid(a, b), bc = mid(b, c), ca = mid(c, a), o = m.of[t]!, put = (i: number, j: number, k: number): void => { idx.push(i, j, k); of.push(o); };
    const n = +(ab >= 0) + +(bc >= 0) + +(ca >= 0); if (!n) { put(a, b, c); continue; } any = true;
    const len = (i: number, j: number): number => (P[i * 3]! - P[j * 3]!) ** 2 + (P[i * 3 + 1]! - P[j * 3 + 1]!) ** 2 + (P[i * 3 + 2]! - P[j * 3 + 2]!) ** 2;
    if (n === 3) { put(a, ab, ca); put(ab, b, bc); put(ca, bc, c); put(ab, bc, ca); }
    else if (n === 1) { if (ab >= 0) { put(a, ab, c); put(ab, b, c); } else if (bc >= 0) { put(b, bc, a); put(bc, c, a); } else { put(c, ca, b); put(ca, a, b); } }
    else { const [p, q, r, pq, rp] = ab < 0 ? [c, a, b, ca, bc] : bc < 0 ? [a, b, c, ab, ca] : [b, c, a, bc, ab]; put(p, pq, rp); if (len(pq, r) < len(q, rp)) { put(pq, q, r); put(pq, r, rp); } else { put(pq, q, rp); put(q, r, rp); } } // (both edges at the corner p are cut)
  }
  m.idx = idx; m.of = of; return any;
}
/** Cuts all triangles along f = 0, within `where`. */
export function cut(m: Mesh, f: (x: number, y: number, z: number) => number, where: (x: number, y: number, z: number) => boolean): void {
  const P = m.pos; split(m, (a, b) => { if (m.part[a]) return 0; const x = P[a * 3]!, y = P[a * 3 + 1]!, z = P[a * 3 + 2]!, X = P[b * 3]!, Y = P[b * 3 + 1]!, Z = P[b * 3 + 2]!, u = f(x, y, z), v = f(X, Y, Z); if (u * v >= 0 || Math.abs(u) < 5e-4 || Math.abs(v) < 5e-4 || !where((x + X) / 2, (y + Y) / 2, (z + Z) / 2)) return 0; return u / (u - v); });
}
/** Cuts what lies in the way of the blows into pieces no longer than `size`. */
export function refineNear(m: Mesh, l: readonly Blow[], H: Hull, size: number, /** triangles: once there are so many, longer edges have to do */ most: number): void {
  const P = m.pos; for (const by of [3.4, 2.4, 1.7, 1.25, 1]) for (let k = 0; k < 6; k++) {
    if (m.of.length > most) return; const long = size * by; if (!split(m, (a, b) => {
      if (m.part[a]) return 0; const x = P[a * 3]!, y = P[a * 3 + 1]!, z = P[a * 3 + 2]!, X = P[b * 3]!, Y = P[b * 3 + 1]!, Z = P[b * 3 + 2]!, d = Math.hypot(X - x, Y - y, Z - z); if (d <= long) return 0;
      return near(l, H, (x + X) / 2, (y + Y) / 2, (z + Z) / 2, d / 2) ? 0.5 : 0;
    })) break;
  }
}
/** Moves all corners for which `free` holds through `f`; normals follow the surface. */
export function bend(m: Mesh, f: (x: number, y: number, z: number, out: V) => V, free: (v: number) => boolean): void {
  const h = 0.004, a: V = [0, 0, 0], b: V = [0, 0, 0], c: V = [0, 0, 0], d: V = [0, 0, 0];
  for (let v = 0; v < m.mat.length; v++) {
    if (!free(v)) continue; const i = v * 3, x = m.pos[i]!, y = m.pos[i + 1]!, z = m.pos[i + 2]!; f(x, y, z, a); f(x + h, y, z, b); f(x, y + h, z, c); f(x, y, z + h, d);
    if (a[0] === x && a[1] === y && a[2] === z && b[0] === x + h && c[1] === y + h && d[2] === z + h) continue;
    // columns of the derivative; a normal goes with its cofactors
    const xx = b[0] - a[0], xy = b[1] - a[1], xz = b[2] - a[2], yx = c[0] - a[0], yy = c[1] - a[1], yz = c[2] - a[2], zx = d[0] - a[0], zy = d[1] - a[1], zz = d[2] - a[2], n = m.nrm[i]!, o = m.nrm[i + 1]!, p = m.nrm[i + 2]!;
    const X = (yy * zz - yz * zy) * n + (zy * xz - zz * xy) * o + (xy * yz - xz * yy) * p, Y = (yz * zx - yx * zz) * n + (zz * xx - zx * xz) * o + (xz * yx - xx * yz) * p, Z = (yx * zy - yy * zx) * n + (zx * xy - zy * xx) * o + (xx * yy - xy * yx) * p, q = Math.hypot(X, Y, Z);
    m.pos[i] = a[0]; m.pos[i + 1] = a[1]; m.pos[i + 2] = a[2]; if (q > 1e-12) { m.nrm[i] = X / q; m.nrm[i + 1] = Y / q; m.nrm[i + 2] = Z / q; }
  }
}
/** Corners that triangles of different things share are doubled, so that each can go its own way. */
export function apart(m: Mesh): void {
  const own = new Int32Array(m.mat.length).fill(-1), more = new Map<number, number>();
  for (let t = 0; t < m.of.length; t++) for (let k = 0; k < 3; k++) { const v = m.idx[t * 3 + k]!, o = m.of[t]!; if (v >= own.length || own[v] === o) continue; if (own[v]! < 0) { own[v] = o; continue; } const key = v * 256 + o; let w = more.get(key); if (w === undefined) more.set(key, (w = between(m, v, v, 0))); m.idx[t * 3 + k] = w; }
}
/** Adds all of `o`. */
export function join(m: Mesh, o: Mesh): void { const n = m.mat.length; for (const k of ['pos', 'nrm', 'uv', 'mat', 'part', 'of'] as const) { const a = m[k], b = o[k]; for (let i = 0; i < b.length; i++) a.push(b[i]!); } for (let i = 0; i < o.idx.length; i++) m.idx.push(o.idx[i]! + n); }
/** Only the triangles for which `keep` holds, with the corners that they need. */
export function geoOf(m: Mesh, keep: (of: number, t: number) => boolean): Geo {
  const to = new Int32Array(m.mat.length).fill(-1), idx: number[] = []; let n = 0; for (let t = 0; t < m.of.length; t++) if (keep(m.of[t]!, t)) for (let k = 0; k < 3; k++) { const v = m.idx[t * 3 + k]!; if (to[v]! < 0) to[v] = n++; idx.push(to[v]!); }
  const g = new Geo(); g.more(n); const { pos, nrm, uv, mat, part } = g; for (let v = 0; v < to.length; v++) { const i = to[v]!; if (i < 0) continue; for (let k = 0; k < 3; k++) { pos[i * 3 + k] = m.pos[v * 3 + k]!; nrm[i * 3 + k] = m.nrm[v * 3 + k]!; } uv[i * 2] = m.uv[v * 2]!; uv[i * 2 + 1] = m.uv[v * 2 + 1]!; mat[i] = m.mat[v]!; part[i] = m.part[v]!; }
  g.idx = idx; g.parts = m.moves; return g;
}
