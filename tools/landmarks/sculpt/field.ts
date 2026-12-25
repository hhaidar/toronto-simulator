/**
 * Statues are modelled here as a sculptor builds them up from clay: rounded volumes that flow into each other, written as distances to their surface.
 * `mesh` lays a net over the whole and `simplify` thins it out. Everything is worked out beforehand (bake.ts); the page only fetches the result.
 * Metres; a figure looks along -z, so its right hand is at +x.
 */
import { MeshoptSimplifier } from 'meshoptimizer';

export type P3 = [number, number, number];
/** Distance from a point to a surface, below 0 inside. It may be too small, but not too large by more than a tenth. */
export type Dist = (x: number, y: number, z: number) => number;
/** `box`: nothing of it lies outside (x0, y0, z0, x1, y1, z1); `k`: how softly it flows into what was there before; `cut`: is taken away instead of added. */
export interface Part { d: Dist; box: number[]; k: number; cut?: boolean }

export const add = (a: P3, b: P3, s = 1): P3 => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s];
export const sub = (a: P3, b: P3): P3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const mix = (a: P3, b: P3, t: number): P3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export const dot = (a: P3, b: P3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: P3, b: P3): P3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const len = (a: P3): number => Math.hypot(a[0], a[1], a[2]);
export const norm = (a: P3): P3 => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
export const smin = (a: number, b: number, k: number): number => { if (k <= 0) return Math.min(a, b); const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
export const clamp = (x: number, a = 0, b = 1): number => (x < a ? a : x > b ? b : x);
export const smooth = (a: number, b: number, x: number): number => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
/** Value between knots [at, value], soft at every knot. */
export function curve(k: readonly (readonly [number, number])[]): (t: number) => number {
  return (t) => { let i = 0; while (i < k.length - 2 && t > k[i + 1]![0]) i++; const [a, u] = k[i]!, [b, w] = k[i + 1]!, h = b - a, q = clamp((t - a) / h), s0 = i ? (w - k[i - 1]![1]) / (b - k[i - 1]![0]) : (w - u) / h, s1 = i + 2 < k.length ? (k[i + 2]![1] - u) / (k[i + 2]![0] - a) : (w - u) / h, q2 = q * q, q3 = q2 * q; return (2 * q3 - 3 * q2 + 1) * u + (q3 - 2 * q2 + q) * h * s0 + (-2 * q3 + 3 * q2) * w + (q3 - q2) * h * s1; };
}
const boxOf = (pts: P3[], r: number): number[] => [0, 1, 2].map((i) => Math.min(...pts.map((p) => p[i]!)) - r).concat([0, 1, 2].map((i) => Math.max(...pts.map((p) => p[i]!)) + r));

/** Round limb from a to b that tapers from radius ra to rb. */
export function limb(a: P3, b: P3, ra: number, rb: number, k = 0): Part {
  const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2], l2 = bx * bx + by * by + bz * bz, rr = ra - rb, a2 = l2 - rr * rr, il2 = 1 / l2;
  return { k, box: boxOf([a, b], Math.max(ra, rb)), d: (x, y, z) => {
    const px = x - a[0], py = y - a[1], pz = z - a[2], yy = px * bx + py * by + pz * bz, zz = yy - l2, cx = px * l2 - bx * yy, cy = py * l2 - by * yy, cz = pz * l2 - bz * yy, x2 = cx * cx + cy * cy + cz * cz, y2 = yy * yy * l2, z2 = zz * zz * l2, kk = Math.sign(rr) * rr * rr * x2;
    if (Math.sign(zz) * a2 * z2 > kk) return Math.sqrt(x2 + z2) * il2 - rb;
    if (Math.sign(yy) * a2 * y2 < kk) return Math.sqrt(x2 + y2) * il2 - ra;
    return (Math.sqrt(x2 * a2 * il2) + yy * rr) * il2 - ra;
  } };
}
/** Limb through several points with a radius each. */
export const chain = (p: readonly (readonly [P3, number])[], k = 0, first = k): Part[] => p.slice(1).map((q, i) => limb(p[i]![0], q[0], p[i]![1], q[1], i ? k : first));

/** Axes of a body: columns of its own x, y, z in the world. */
export type Axes = [P3, P3, P3];
export const AXES: Axes = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
/** Turned about x (nod), then z (tilt), then y (turn), radians. */
export function turned(nod: number, tilt: number, turn: number, on: Axes = AXES): Axes {
  const r = (v: P3): P3 => { let [x, y, z] = v; [y, z] = [y * Math.cos(nod) - z * Math.sin(nod), y * Math.sin(nod) + z * Math.cos(nod)]; [x, y] = [x * Math.cos(tilt) - y * Math.sin(tilt), x * Math.sin(tilt) + y * Math.cos(tilt)]; [x, z] = [x * Math.cos(turn) + z * Math.sin(turn), -x * Math.sin(turn) + z * Math.cos(turn)]; return add(add(mul(on[0], x), on[1], y), on[2], z); };
  return [r([1, 0, 0]), r([0, 1, 0]), r([0, 0, 1])];
}
export const mul = (a: P3, s: number): P3 => [a[0] * s, a[1] * s, a[2] * s];
/** y axis along `up`, z axis as near to `back` as it can be. */
export function along(up: P3, back: P3): Axes { const y = norm(up), x = norm(cross(y, back)), z = cross(x, y); return [x, y, z]; }

export function egg(c: P3, r: P3, k = 0, ax: Axes = AXES): Part {
  const [X, Y, Z] = ax, R = Math.max(...r), m = Math.min(...r);
  return { k, box: boxOf([c], R), d: (x, y, z) => {
    const px = x - c[0], py = y - c[1], pz = z - c[2], u = px * X[0] + py * X[1] + pz * X[2], v = px * Y[0] + py * Y[1] + pz * Y[2], w = px * Z[0] + py * Z[1] + pz * Z[2];
    const k0 = Math.hypot(u / r[0], v / r[1], w / r[2]), k1 = Math.hypot(u / (r[0] * r[0]), v / (r[1] * r[1]), w / (r[2] * r[2])); return k1 < 1e-9 ? -m : (k0 * (k0 - 1)) / k1;
  } };
}
/** Block with half sizes h and rounded edges. */
export function block(c: P3, h: P3, round = 0.01, k = 0, ax: Axes = AXES): Part {
  const [X, Y, Z] = ax;
  return { k, box: boxOf([c], Math.hypot(...h) + round), d: (x, y, z) => {
    const px = x - c[0], py = y - c[1], pz = z - c[2], u = Math.abs(px * X[0] + py * X[1] + pz * X[2]) - h[0] + round, v = Math.abs(px * Y[0] + py * Y[1] + pz * Y[2]) - h[1] + round, w = Math.abs(px * Z[0] + py * Z[1] + pz * Z[2]) - h[2] + round;
    return Math.hypot(Math.max(u, 0), Math.max(v, 0), Math.max(w, 0)) + Math.min(Math.max(u, v, w), 0) - round;
  } };
}
/** Ring round `c` whose axis is ax[1]. */
export function ring(c: P3, R: number, r: number, k = 0, ax: Axes = AXES, squash = 1): Part {
  const [X, Y, Z] = ax;
  return { k, box: boxOf([c], R + r), d: (x, y, z) => { const px = x - c[0], py = y - c[1], pz = z - c[2], u = px * X[0] + py * X[1] + pz * X[2], v = px * Y[0] + py * Y[1] + pz * Y[2], w = px * Z[0] + py * Z[1] + pz * Z[2]; return Math.hypot(Math.hypot(u, w) - R, v / squash) * Math.min(1, squash) - r; } };
}
/**
 * Cloth or a trunk around a line that need not be straight: `at(t)` is its middle, `r(t, a)` its radius at the angle a (0 = +x, a quarter turn = +z), for t from 0 (bottom, y0) to 1 (top, y1).
 * `soft` is by how much the true distance may be smaller than the measured one, because of folds.
 */
export function drape(y0: number, y1: number, at: (t: number) => [number, number], r: (t: number, a: number) => number, R: number, k = 0, soft = 0.62): Part {
  const c0 = at(0), c1 = at(0.5), c2 = at(1);
  return { k, box: [Math.min(c0[0], c1[0], c2[0]) - R, y0 - 0.02, Math.min(c0[1], c1[1], c2[1]) - R, Math.max(c0[0], c1[0], c2[0]) + R, y1 + 0.02, Math.max(c0[1], c1[1], c2[1]) + R], d: (x, y, z) => {
    const t = clamp((y - y0) / (y1 - y0)), [cx, cz] = at(t), dx = x - cx, dz = z - cz, q = Math.hypot(dx, dz), side = (q - r(t, Math.atan2(dz, dx))) * soft, cap = Math.max(y0 - y, y - y1);
    return cap > 0 && side > 0 ? Math.hypot(side, cap) : Math.max(side, cap);
  } };
}

/** A figure: parts one after another, each flowing into those before it. Only parts near a point are asked. */
export function field(parts: Part[]): Dist {
  return (x, y, z) => {
    let d = 1e9;
    for (const p of parts) {
      const b = p.box, dx = Math.max(b[0]! - x, 0, x - b[3]!), dy = Math.max(b[1]! - y, 0, y - b[4]!), dz = Math.max(b[2]! - z, 0, z - b[5]!), far = Math.sqrt(dx * dx + dy * dy + dz * dz);
      if (p.cut) { if (far > p.k && far > 0) continue; d = -smin(-d, p.d(x, y, z), p.k); continue; }
      if (far > 0 && far >= d + p.k) continue; { const q = p.d(x, y, z); d = smin(d, far > q && far > 0 ? far : q, p.k); }
    }
    return d;
  };
}
/** Parts that can matter within `r` of a point, in their order. */
export function nearby(parts: Part[], x: number, y: number, z: number, r: number): Part[] {
  const far = parts.map((p) => { const b = p.box; return Math.hypot(Math.max(b[0]! - x, 0, x - b[3]!), Math.max(b[1]! - y, 0, y - b[4]!), Math.max(b[2]! - z, 0, z - b[5]!)); }), d = Math.abs(field(parts)(x, y, z));
  return parts.filter((p, i) => far[i]! <= d + 2 * r + p.k);
}
export const bounds = (parts: Part[]): number[] => { const b = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]; for (const p of parts) if (!p.cut) for (let i = 0; i < 3; i++) { b[i] = Math.min(b[i]!, p.box[i]!); b[i + 3] = Math.max(b[i + 3]!, p.box[i + 3]!); } return b; };

export interface Net { pos: Float32Array; nrm: Float32Array; idx: Uint32Array; /** 1 = open to the sky, 0 = deep in a fold */ open: Float32Array }
/** Net of cells `c` wide over the surface; only blocks of cells the surface may pass through are looked at. */
export function mesh(parts: Part[], c: number, floor = -1e9, clip?: number[]): Net {
  const on = (g: Dist): Dist => (floor > -1e8 ? (x, y, z) => Math.max(g(x, y, z), floor - y) : g), f = on(field(parts)), b = clip ?? bounds(parts), B = 8, n = [0, 1, 2].map((i) => Math.ceil((b[i + 3]! - b[i]! + 4 * c) / c / B) * B), o = [0, 1, 2].map((i) => b[i]! - 2 * c), [nx, ny, nz] = n as [number, number, number];
  const stride = nx + 1, layer = stride * (ny + 1), at = (i: number, j: number, k: number) => i + j * stride + k * layer, bx = nx / B, by = ny / B;
  const live: number[] = [], local: Dist[] = []; // blocks
  for (let k = 0; k < nz; k += B) for (let j = 0; j < ny; j += B) for (let i = 0; i < nx; i += B) if (Math.abs(f(o[0]! + (i + B / 2) * c, o[1]! + (j + B / 2) * c, o[2]! + (k + B / 2) * c)) < B * c * 1.05) { live.push(i, j, k); local.push(on(field(nearby(parts, o[0]! + (i + B / 2) * c, o[1]! + (j + B / 2) * c, o[2]! + (k + B / 2) * c, B * c)))); }
  // corner values, block by block with one row of neighbours
  const S = B + 1, pos: number[] = [], own: Dist[] = [], vert = new Map<number, number>(), blocks = new Map<number, Float32Array>(), key = (i: number, j: number, k: number) => i / B + (j / B) * bx + (k / B) * bx * by;
  for (let q = 0; q < live.length; q += 3) { const [i, j, k] = [live[q]!, live[q + 1]!, live[q + 2]!], v = new Float32Array(S * S * S), g = local[q / 3]!; for (let r = 0, w = 0; r < S; r++) for (let s = 0; s < S; s++) for (let t = 0; t < S; t++) v[w++] = g(o[0]! + (i + t) * c, o[1]! + (j + s) * c, o[2]! + (k + r) * c); blocks.set(key(i, j, k), v); }
  const E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]] as const;
  for (let q = 0; q < live.length; q += 3) { const [i, j, k] = [live[q]!, live[q + 1]!, live[q + 2]!], v = blocks.get(key(i, j, k))!;
    for (let r = 0; r < B; r++) for (let s = 0; s < B; s++) for (let t = 0; t < B; t++) {
      const w = t + s * S + r * S * S, g = [v[w]!, v[w + 1]!, v[w + S]!, v[w + S + 1]!, v[w + S * S]!, v[w + S * S + 1]!, v[w + S * S + S]!, v[w + S * S + S + 1]!]; let m = 0; for (let e = 0; e < 8; e++) if (g[e]! < 0) m |= 1 << e; if (!m || m === 255) continue;
      let x = 0, y = 0, z = 0, h = 0; for (const [a, d] of E) { const A = g[a]!, D = g[d]!; if (A < 0 === D < 0) continue; const u = A / (A - D); x += (a & 1) + ((d & 1) - (a & 1)) * u; y += ((a >> 1) & 1) + (((d >> 1) & 1) - ((a >> 1) & 1)) * u; z += (a >> 2) + ((d >> 2) - (a >> 2)) * u; h++; }
      vert.set(at(i + t, j + s, k + r), pos.length / 3); own.push(local[q / 3]!); pos.push(o[0]! + (i + t + x / h) * c, o[1]! + (j + s + y / h) * c, o[2]! + (k + r + z / h) * c);
    } }
  const idx: number[] = [], quad = (a?: number, b2?: number, d?: number, e?: number) => { if (a === undefined || b2 === undefined || d === undefined || e === undefined) return; idx.push(a, b2, d, a, d, e); };
  for (let q = 0; q < live.length; q += 3) { const [i, j, k] = [live[q]!, live[q + 1]!, live[q + 2]!], v = blocks.get(key(i, j, k))!;
    for (let r = 0; r < B; r++) for (let s = 0; s < B; s++) for (let t = 0; t < B; t++) {
      const w = t + s * S + r * S * S, a = v[w]! < 0, [X, Y, Z] = [i + t, j + s, k + r], g = (p: number, l: number, m: number) => vert.get(at(p, l, m));
      if (a !== v[w + 1]! < 0) { const l = [g(X, Y - 1, Z - 1), g(X, Y, Z - 1), g(X, Y, Z), g(X, Y - 1, Z)]; a ? quad(l[0], l[1], l[2], l[3]) : quad(l[3], l[2], l[1], l[0]); }
      if (a !== v[w + S]! < 0) { const l = [g(X - 1, Y, Z - 1), g(X - 1, Y, Z), g(X, Y, Z), g(X, Y, Z - 1)]; a ? quad(l[0], l[1], l[2], l[3]) : quad(l[3], l[2], l[1], l[0]); }
      if (a !== v[w + S * S]! < 0) { const l = [g(X - 1, Y - 1, Z), g(X, Y - 1, Z), g(X, Y, Z), g(X - 1, Y, Z)]; a ? quad(l[0], l[1], l[2], l[3]) : quad(l[3], l[2], l[1], l[0]); }
    } }
  return dress(own, Float32Array.from(pos), Uint32Array.from(idx), c);
}
/** Draws the corners of the net onto the surface and gives them their normals. */
export function dress(own: Dist[], pos: Float32Array, idx: Uint32Array, c: number): Net {
  const n = pos.length / 3, nrm = new Float32Array(n * 3), open = new Float32Array(n), e = c * 0.45;
  for (let i = 0; i < n; i++) {
    const f = own[i]!; let x = pos[i * 3]!, y = pos[i * 3 + 1]!, z = pos[i * 3 + 2]!, gx = 0, gy = 0, gz = 0;
    for (let q = 0; q < 2; q++) { gx = f(x + e, y, z) - f(x - e, y, z); gy = f(x, y + e, z) - f(x, y - e, z); gz = f(x, y, z + e) - f(x, y, z - e); const l = Math.hypot(gx, gy, gz) || 1, s = l / (2 * e); gx /= l; gy /= l; gz /= l; if (q) break; const d = clamp(f(x, y, z) / Math.max(0.35, s), -c * 0.6, c * 0.6); x -= gx * d; y -= gy * d; z -= gz * d; }
    pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z; nrm[i * 3] = gx; nrm[i * 3 + 1] = gy; nrm[i * 3 + 2] = gz;
    let o = 0, w = 0; for (const h of [1.5, 3, 6, 12]) { const k = 1 / h; o += k * clamp(f(x + gx * h * c, y + gy * h * c, z + gz * h * c) / (h * c)); w += k; } open[i] = o / w;
  }
  return { pos, nrm, idx, open };
}
/** Fewer triangles for the same form; keeps corners and normals of the original. */
export async function simplify(m: Net, triangles: number, error = 1): Promise<Net> {
  await MeshoptSimplifier.ready; if (m.idx.length / 3 <= triangles) return m; const [I] = MeshoptSimplifier.simplifyWithAttributes(m.idx, m.pos, 3, m.nrm, 3, [0.35, 0.35, 0.35], null, triangles * 3, error, []);
  const to = new Int32Array(m.pos.length / 3).fill(-1); let n = 0; for (const i of I) if (to[i] === -1) to[i] = n++; const o: Net = { pos: new Float32Array(n * 3), nrm: new Float32Array(n * 3), open: new Float32Array(n), idx: new Uint32Array(I.length) };
  to.forEach((k, i) => { if (k < 0) return; for (let a = 0; a < 3; a++) { o.pos[k * 3 + a] = m.pos[i * 3 + a]!; o.nrm[k * 3 + a] = m.nrm[i * 3 + a]!; } o.open[k] = m.open[i]!; }); for (let i = 0; i < I.length; i++) o.idx[i] = to[I[i]!]!; return o;
}
