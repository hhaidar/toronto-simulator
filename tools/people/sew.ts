/** What cab.ts, police.ts and coat.ts sew with: sheets of cloth, hair or leather that are added to a finished body, places for them in its picture, and noise for their threads. */
import type { MeshData } from './format.ts';
import type { V3 } from './math.ts';
import { rasterise } from './raster.ts';

/** Colour in linear light. */ export type C3 = [number, number, number];
/** Side of a picture, pixels. */ const S = 1024;

export const step = (a: number, b: number, x: number): number => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, bump = (x: number, w: number): number => Math.exp(-(x * x) / (w * w)), lum = (r: number, g: number, b: number): number => 0.2126 * r + 0.7152 * g + 0.0722 * b, fract = (x: number): number => x - Math.floor(x);
export const rnd = (a: number, b: number, c = 0): number => { let h = Math.imul(a ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(b + 0x165667b1, 0xc2b2ae35) ^ Math.imul(c + 0x5bd1e995, 0x27d4eb2f); h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d); h = Math.imul(h ^ (h >>> 12), 0x297a2d39); return ((h ^ (h >>> 15)) >>> 0) / 4294967296; };
export const noise = (x: number, y: number, z = 0): number => { const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), f = (t: number) => t * t * (3 - 2 * t), u = f(x - i), v = f(y - j), w = f(z - k); let s = 0; for (let q = 0; q < 8; q++) s += rnd(i + (q & 1), j + ((q >> 1) & 1), k + (q >> 2)) * (q & 1 ? u : 1 - u) * (q & 2 ? v : 1 - v) * (q & 4 ? w : 1 - w); return s * 2 - 1; };
/** Smooth through points [x, y]. */ export const curve = (p: readonly (readonly [number, number])[]) => (x: number): number => { if (x <= p[0]![0]) return p[0]![1]; for (let i = 1; i < p.length; i++) if (x <= p[i]![0]) { const [x0, y0] = p[i - 1]!, [x1, y1] = p[i]!, h = x1 - x0, t = (x - x0) / h, sl = (k: number) => { const a = p[Math.max(0, k - 1)]!, b = p[Math.min(p.length - 1, k + 1)]!; return ((b[1] - a[1]) / (b[0] - a[0])) * h; }, s0 = sl(i - 1), s1 = sl(i); return (2 * t ** 3 - 3 * t * t + 1) * y0 + (t ** 3 - 2 * t * t + t) * s0 + (3 * t * t - 2 * t ** 3) * y1 + (t ** 3 - t * t) * s1; } return p.at(-1)![1]; };
export const share = (l: MeshData, i: number, b: ReadonlySet<number>): number => { let s = 0; for (let k = 0; k < 4; k++) if (b.has(l.joints[i * 4 + k]!)) s += l.weights[i * 4 + k]!; return s / 255; };

/** Outermost hit of a ray with some triangles, and the corner next to it. */
export function ray(P: Float32Array, tris: number[], o: V3, d: V3): { t: number; v: number } {
  let best = 0, at = -1; for (let i = 0; i < tris.length; i += 3) { const [a, b, c] = [0, 1, 2].map((k) => tris[i + k]! * 3) as V3, e1 = [P[b]! - P[a]!, P[b + 1]! - P[a + 1]!, P[b + 2]! - P[a + 2]!] as V3, e2 = [P[c]! - P[a]!, P[c + 1]! - P[a + 1]!, P[c + 2]! - P[a + 2]!] as V3, h: V3 = [d[1] * e2[2] - d[2] * e2[1], d[2] * e2[0] - d[0] * e2[2], d[0] * e2[1] - d[1] * e2[0]], D = e1[0] * h[0] + e1[1] * h[1] + e1[2] * h[2]; if (Math.abs(D) < 1e-12) continue; const s: V3 = [o[0] - P[a]!, o[1] - P[a + 1]!, o[2] - P[a + 2]!], u = (s[0] * h[0] + s[1] * h[1] + s[2] * h[2]) / D; if (u < 0 || u > 1) continue; const q: V3 = [s[1] * e1[2] - s[2] * e1[1], s[2] * e1[0] - s[0] * e1[2], s[0] * e1[1] - s[1] * e1[0]], v = (d[0] * q[0] + d[1] * q[1] + d[2] * q[2]) / D; if (v < 0 || u + v > 1) continue; const t = (e2[0] * q[0] + e2[1] * q[1] + e2[2] * q[2]) / D; if (t > best) { best = t; at = [1 - u - v, u, v].reduce((w, x, k, l) => (x > l[w]! ? k : w), 0); at = [a, b, c][at]! / 3; } }
  return { t: best, v: at };
}

/** Corners, triangles and normals of a sheet, added to a body. */
export class Sheet {
  readonly pos: number[] = []; readonly nor: number[] = []; readonly uv: number[] = []; readonly jo: number[] = []; readonly we: number[] = []; readonly ix: number[] = [];
  /** `fine`: the mesh whose corners the sheets name to move like them; `bone`: what moves whatever names none */ constructor(private readonly l: MeshData, private readonly fine: MeshData, private readonly bone: number) {}
  add(cols: number, rows: number, at: (i: number, j: number) => { p: V3; uv: [number, number]; like?: number; /** four bones and how much of each, out of 255, instead of `like` */ hangs?: { j: number[]; w: number[] } }, middle: (p: V3) => V3, round: boolean, /** how far the normals turn to straight away from the middle */ even = 0): void {
    const first = this.l.positions.length / 3 + this.pos.length / 3, W = cols + 1, q: ReturnType<typeof at>[] = []; for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) q.push(at(i, j)); const sum = q.map((): V3 => [0, 0, 0]);
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) for (const t of [[j * W + i, j * W + i + 1, (j + 1) * W + i], [j * W + i + 1, (j + 1) * W + i + 1, (j + 1) * W + i]] as const) { const [a, b, c] = t.map((k) => q[k]!.p) as [V3, V3, V3], u: V3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v: V3 = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], n: V3 = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; if (Math.hypot(...n) < 1e-9) continue; for (const k of t) for (let e = 0; e < 3; e++) sum[k]![e]! += n[e]!; this.ix.push(...t.map((k) => first + k)); }
    if (round) for (let j = 0; j <= rows; j++) for (let e = 0; e < 3; e++) { const v = sum[j * W]![e]! + sum[j * W + cols]![e]!; sum[j * W]![e] = v; sum[j * W + cols]![e] = v; }
    // the way round is the same for all of them: outwards at most corners means outwards
    let vote = 0; q.forEach((c, k) => { const o = middle(c.p); vote += Math.sign(sum[k]![0] * (c.p[0] - o[0]) + sum[k]![1] * (c.p[1] - o[1]) + sum[k]![2] * (c.p[2] - o[2])); }); const s = vote < 0 ? -1 : 1; if (s < 0) for (let i = this.ix.length - 1; i > 0; i -= 3) { if (this.ix[i]! < first) break; const h = this.ix[i]!; this.ix[i] = this.ix[i - 1]!; this.ix[i - 1] = h; }
    q.forEach((c, k) => { const n0 = Math.hypot(...sum[k]!) || 1, o = middle(c.p), d: V3 = [c.p[0] - o[0], c.p[1] - o[1], c.p[2] - o[2]], dl = Math.hypot(...d) || 1, v = sum[k]!.map((x, e) => (x / n0) * s * (1 - even) + (d[e]! / dl) * even), n = Math.hypot(...v) || 1; this.pos.push(...c.p); this.nor.push(v[0]! / n, v[1]! / n, v[2]! / n); this.uv.push(...c.uv); if (c.hangs) { this.jo.push(...c.hangs.j); this.we.push(...c.hangs.w); } else if (c.like === undefined || c.like < 0) { this.jo.push(this.bone, 0, 0, 0); this.we.push(255, 0, 0, 0); } else for (let e = 0; e < 4; e++) { this.jo.push(this.fine.joints[c.like * 4 + e]!); this.we.push(this.fine.weights[c.like * 4 + e]!); } });
  }
  done(indices: ArrayLike<number>): MeshData {
    const l = this.l, f = (a: Float32Array, b: number[]) => { const o = new Float32Array(a.length + b.length); o.set(a); o.set(b, a.length); return o; }, u = (a: Uint8Array, b: number[]) => { const o = new Uint8Array(a.length + b.length); o.set(a); o.set(b, a.length); return o; }, all = { positions: f(l.positions, this.pos), normals: f(l.normals, this.nor), uvs: f(l.uvs, this.uv), joints: u(l.joints, this.jo), weights: u(l.weights, this.we) }, I = [...Array.from(indices), ...this.ix], at = new Map<number, number>(), order: number[] = []; const ix = Uint32Array.from(I, (v) => { let k = at.get(v); if (k === undefined) { at.set(v, (k = order.length)); order.push(v); } return k; });
    const pick = <T extends Float32Array | Uint8Array>(a: T, k: number): T => { const o = new (a.constructor as new (n: number) => T)(order.length * k); order.forEach((v, i) => { for (let c = 0; c < k; c++) o[i * k + c] = a[v * k + c]!; }); return o; }; return { positions: pick(all.positions, 3), normals: pick(all.normals, 3), uvs: pick(all.uvs, 2), joints: pick(all.joints, 4), weights: pick(all.weights, 4), indices: ix };
  }
}

/** Where in the picture a point of the surface lies. */
export function nearest(l: MeshData, p: V3, tris: number[]): [number, number] | null {
  let best = 1e-5, uv: [number, number] | null = null; const P = l.positions; for (let i = 0; i < tris.length; i += 3) { const [a, b, c] = [tris[i]!, tris[i + 1]!, tris[i + 2]!], e1 = [0, 1, 2].map((k) => P[b * 3 + k]! - P[a * 3 + k]!), e2 = [0, 1, 2].map((k) => P[c * 3 + k]! - P[a * 3 + k]!), w = [0, 1, 2].map((k) => p[k]! - P[a * 3 + k]!), dot = (x: number[], y: number[]) => x[0]! * y[0]! + x[1]! * y[1]! + x[2]! * y[2]!, d11 = dot(e1, e1), d12 = dot(e1, e2), d22 = dot(e2, e2), D = d11 * d22 - d12 * d12; if (D < 1e-16) continue; const u = (d22 * dot(w, e1) - d12 * dot(w, e2)) / D, v = (d11 * dot(w, e2) - d12 * dot(w, e1)) / D; if (u < -0.01 || v < -0.01 || u + v > 1.01) continue; const r = w.map((x, k) => x - u * e1[k]! - v * e2[k]!), q = dot(r, r); if (q < best) { best = q; uv = [0, 1].map((k) => l.uvs[a * 2 + k]! * (1 - u - v) + l.uvs[b * 2 + k]! * u + l.uvs[c * 2 + k]! * v) as [number, number]; } }
  return uv;
}

/** A free rectangle of the picture, upright or lying. */
export interface Patch { x: number; y: number; w: number; h: number; turned: boolean }
/** Pixels at the edge of a patch that only go on with its colour: wear.webp is four times as coarse. */ export const RIM = 5;
export const spotOf = (p: Patch, u: number, v: number): [number, number] => { const U = RIM + u * ((p.turned ? p.h : p.w) - 2 * RIM), V = RIM + v * ((p.turned ? p.w : p.h) - 2 * RIM); return p.turned ? [(p.x + V) / S, (p.y + U) / S] : [(p.x + U) / S, (p.y + V) / S]; };
export function free(used: Uint8Array, sizes: readonly (readonly [number, number])[]): Patch {
  const sum = new Int32Array((S + 1) * (S + 1)); for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) sum[(y + 1) * (S + 1) + x + 1] = used[y * S + x]! + sum[y * (S + 1) + x + 1]! + sum[(y + 1) * (S + 1) + x]! - sum[y * (S + 1) + x]!;
  for (const [a, b] of sizes) for (const turned of [false, true]) { const w = turned ? b : a, h = turned ? a : b; for (let y = 0; y + h <= S; y += 2) for (let x = 0; x + w <= S; x += 2) if (sum[(y + h) * (S + 1) + x + w]! - sum[y * (S + 1) + x + w]! - sum[(y + h) * (S + 1) + x]! + sum[y * (S + 1) + x]! === 0) { for (let Y = y; Y < y + h; Y++) used.fill(1, Y * S + x, Y * S + x + w); return { x, y, w, h, turned }; } }
  throw new Error('no room in the picture');
}

/** Where the pictures of the far body lie, front and back, see far.ts. */ export const FAR = { x: 816, y: 836 };
/** The far body `f` keeps its corners and is photographed again from the near one, front and back, in the pose of far.ts: legs apart, each turned around its hip. Returns how many pixels its corners are off at most. */
export function again(f: MeshData, big: MeshData, bones: readonly string[], hip: readonly V3[], out: Float32Array, alpha: Uint8Array): number {
  const half = 104, LEGS = ['L', 'R'].map((q) => new Set(bones.flatMap((n, i) => (new RegExp(`^(thigh|calf|foot|toe)${q}`).test(n) ? [i] : [])))), isBack = (i: number): boolean => f.uvs[i * 2]! * S > FAR.x + half, apart = (l: MeshData): Float32Array => { const o = Float32Array.from(l.positions); for (let i = 0; i < o.length / 3; i++) { const x = l.positions[i * 3]!, y = l.positions[i * 3 + 1]!; let dx = 0, dy = 0; for (const [k, set] of LEGS.entries()) { const w = share(l, i, set), a = k ? 0.2 : -0.2, h = hip[k]!, X = x - h[0], Y = y - h[1]; dx += w * (X * Math.cos(a) - Y * Math.sin(a) - X); dy += w * (X * Math.sin(a) + Y * Math.cos(a) - Y); } o[i * 3] = x + dx; o[i * 3 + 1] = y + dy; } return o; };
  const line = (list: number[], x: (i: number) => number, y: (i: number) => number): [number, number] => { const n = list.length, mx = list.reduce((t, i) => t + x(i), 0) / n, my = list.reduce((t, i) => t + y(i), 0) / n; let a = 0, b = 0; for (const i of list) { a += (x(i) - mx) * (y(i) - my); b += (x(i) - mx) ** 2; } return [a / b, my - (a / b) * mx]; };
  const star = apart(big), F = apart(f), SS = 5; let off = 0;
  for (const back of [false, true]) {
    const l = Array.from({ length: F.length / 3 }, (_, i) => i).filter((i) => isBack(i) === back), u = line(l, (i) => F[i * 3]!, (i) => f.uvs[i * 2]! * S), v = line(l, (i) => F[i * 3 + 1]!, (i) => f.uvs[i * 2 + 1]! * S); for (const i of l) off = Math.max(off, Math.abs(u[0] * F[i * 3]! + u[1] - f.uvs[i * 2]! * S), Math.abs(v[0] * F[i * 3 + 1]! + v[1] - f.uvs[i * 2 + 1]! * S));
    const x0 = FAR.x + (back ? half : 0), w = half, h = S - FAR.y, cx = (x0 + w / 2 - u[1]) / u[0], cy = (FAR.y + h / 2 - v[1]) / v[0], ix = big.indices, texel = (t: number, a: number, b: number): number => { const c = 1 - a - b, g = (k: number) => big.uvs[ix[t * 3]! * 2 + k]! * a + big.uvs[ix[t * 3 + 1]! * 2 + k]! * b + big.uvs[ix[t * 3 + 2]! * 2 + k]! * c; return Math.min(S - 1, (g(1) * S) | 0) * S + Math.min(S - 1, (g(0) * S) | 0); };
    const R = rasterise(star, ix, [Math.sign(u[0]), 0, 0], [0, 1, 0], [0, 0, back ? -1 : 1], [cx, cy, 0], Math.abs(u[0]) * SS, w * SS, h * SS, (t, a, b) => alpha[texel(t, a, b)]! > 127), sum = new Float32Array(w * h * 4);
    for (let o = 0; o < R.tri.length; o++) if (R.tri[o]! >= 0) { const q = texel(R.tri[o]!, R.b0[o]!, R.b1[o]!), d = (Math.floor(Math.floor(o / (w * SS)) / SS) * w + Math.floor((o % (w * SS)) / SS)) * 4; for (let c = 0; c < 3; c++) sum[d + c]! += out[q * 3 + c]!; sum[d + 3]!++; }
    let edge: number[] = []; for (let o = 0; o < w * h; o++) if (sum[o * 4 + 3]! > 0) { for (let c = 0; c < 3; c++) sum[o * 4 + c]! /= sum[o * 4 + 3]!; sum[o * 4 + 3] = 1; edge.push(o); }
    while (edge.length) { const next: number[] = []; for (const o of edge) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) { const X = (o % w) + a, Yo = Math.floor(o / w) + b, p = Yo * w + X; if (X < 0 || Yo < 0 || X >= w || Yo >= h || sum[p * 4 + 3]) continue; for (let c = 0; c < 4; c++) sum[p * 4 + c] = sum[o * 4 + c]!; next.push(p); } edge = next; }
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) out.set([sum[(y * w + x) * 4]!, sum[(y * w + x) * 4 + 1]!, sum[(y * w + x) * 4 + 2]!], ((FAR.y + y) * S + x0 + x) * 3);
  }
  return off;
}
