/**
 * The finest level of all: the one vehicle that the visitor drives, which they have a few metres before them all the time. It is built by the same code as the near level of the
 * others; while `FINE.on` the kit takes smaller steps and adds what only shows from close by. Traffic and parked cars never get any of it.
 */
import { type Geo, v3, type V2, type V3 } from '../../../core/geo.ts';
import type { Body, Side } from './body.ts';
import { FM, VM } from './mats.ts';
import { mix } from './math.ts';

export const FINE = { on: false, /** kind of vehicle being built */ id: '' };
/** A step of the mesh, smaller on the finest level. */
export const finer = (v: number, k = 0.62): number => (FINE.on ? v * k : v);

/** Where the numbers for lamps.wgsl begin (v): cups of a reflector, bars of light, projectors, ribs. */
const CUPS = 64, BAR = 96, EYE = 128, RIBS = 160;
/** Width of a cup, metres. */ const CUP = 0.021;
const FINEST = new Map<number, number>([[VM.tail, FM.tail], [VM.stop, FM.stop], [VM.back, FM.back], [VM.head, FM.head], [VM.blinkL, FM.blinkL], [VM.blinkR, FM.blinkR]]);

export interface Quad { t: V2; f: V2; f1?: V2; mat: number }
/**
 * A lamp as one smooth lens: ribs of its housing all over, on them the lights (`glow`, ranges along and across the lamp) and projectors [t, f, radius]. `at` leads from (t, f) into the
 * domain of the body. It lies in a hollow that is a little larger, whose dark edge is the seal.
 */
export function lensOf(b: Body, at: (t: number, f: number) => V2, base: number, glow: Quad[], eyes: [number, number, number][]): (g: Geo) => void {
  const on = (t: number, f: number, up: number): { p: V3; n: V3 } => { const [u, y] = at(t, f), h = b.s.belt(u, y); return { p: v3.add(h.p, v3.scale(h.n, up)), n: h.n }; };
  const far = (a: V2, c: V2): number => v3.len(v3.sub(on(a[0], a[1], 0).p, on(c[0], c[1], 0).p));
  /** Metres along the lamp at height f. */ const long = (t0: number, t1: number, f: number): number => { let l = 0; for (let i = 0; i < 8; i++) l += far([mix(t0, t1, i / 8), f], [mix(t0, t1, (i + 1) / 8), f]); return l; };
  const sheet = (g: Geo, t: V2, f0: V2, f1: V2, up: number, uv: (a: number, b: number) => V2): void => {
    const n = Math.max(1, Math.ceil(long(t[0], t[1], (f0[0] + f1[1]) / 2) / 0.022)), m = Math.max(1, Math.ceil(far([t[1], f1[0]], [t[1], f1[1]]) / 0.024)), id: number[][] = [];
    for (let i = 0; i <= n; i++) { const row: number[] = []; for (let j = 0; j <= m; j++) { const a = i / n, c = j / m, h = on(mix(t[0], t[1], a), mix(mix(f0[0], f1[0], a), mix(f0[1], f1[1], a), c), up); row.push(g.v(h.p, h.n, ...uv(a, c))); } id.push(row); }
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) face(g, id[i]![j]!, id[i + 1]![j]!, id[i + 1]![j + 1]!, id[i]![j + 1]!);
  };
  return (g) => {
    const L = long(0, 1, 0.5), e = Math.min(0.02, 0.0035 / L), H = Math.max(0.02, far([0.5, 0], [0.5, 1])), v = 0.0035 / H; g.use(base === VM.red2 ? FM.red : FM.clear);
    sheet(g, [e, 1 - e], [v, 1 - v], [v, 1 - v], -0.0012, /* deep enough that no light on it is cut where the skin bends inwards */ (a, c) => [a * L, RIBS + c * H]);
    /** How many bars of tail light there are: with some, the larger fields next to them are for the brakes only. */ const slim = (q: Quad): boolean => { const f1 = q.f1 ?? q.f, w = long(q.t[0], q.t[1], (q.f[0] + q.f[1]) / 2), h = far([q.t[1], f1[0]], [q.t[1], f1[1]]); return Math.min(w, h) < 0.034 && Math.max(w, h) > 2.2 * Math.min(w, h); }, bars = glow.some((q) => q.mat === VM.tail && slim(q));
    for (const q of glow) {
      const f1 = q.f1 ?? q.f, w = long(q.t[0], q.t[1], (q.f[0] + f1[1]) / 2), h = far([mix(q.t[0], q.t[1], 0.5), (q.f[0] + f1[0]) / 2], [mix(q.t[0], q.t[1], 0.5), (q.f[1] + f1[1]) / 2]), thin = slim(q), n = Math.max(1, Math.round(w / CUP)), m = Math.max(1, Math.round(h / CUP));
      g.use(q.mat === VM.tail && bars && !thin ? FM.stop : FINEST.get(q.mat) ?? q.mat); sheet(g, q.t, q.f, f1, 0.0006, thin ? (w >= h ? (a, c) => [a * w, BAR + c] : (a, c) => [c * h, BAR + a]) : (a, c) => [a * n, CUPS + c * m]);
    }
    for (const [t, f, r] of eyes) { const [u, y] = at(t, f), R = r * 1.18, n = 28; g.use(FM.head); const P = (a: number, k: number): number => { const h = b.s.belt(u + Math.cos(a) * R * k, y + Math.sin(a) * R * k * 0.9); return g.v(v3.add(h.p, v3.scale(h.n, 0.0012)), h.n, Math.cos(a) * k, EYE + Math.sin(a) * k); }, o = P(0, 0), ring = Array.from({ length: n + 1 }, (_, i) => P((i / n) * Math.PI * 2, 1)); for (let i = 0; i < n; i++) turned(g, o, ring[i]!, ring[i + 1]!); }
  };
}
/** A triangle, the way round that its normals ask for. */
export function turned(g: Geo, a: number, b: number, c: number): void {
  const P = (i: number): V3 => [g.pos[i * 3]!, g.pos[i * 3 + 1]!, g.pos[i * 3 + 2]!], n: V3 = [g.nrm[a * 3]! + g.nrm[b * 3]! + g.nrm[c * 3]!, g.nrm[a * 3 + 1]! + g.nrm[b * 3 + 1]! + g.nrm[c * 3 + 1]!, g.nrm[a * 3 + 2]! + g.nrm[b * 3 + 2]! + g.nrm[c * 3 + 2]!];
  if (v3.dot(v3.cross(v3.sub(P(b), P(a)), v3.sub(P(c), P(a))), n) >= 0) g.tri(a, b, c); else g.tri(a, c, b);
}
export const face = (g: Geo, a: number, b: number, c: number, d: number): void => { turned(g, a, b, c); turned(g, a, c, d); };

/** Lamps that a body draws in its own way (round ones, blocks, strips): every coherent piece of a lamp material becomes a lens of the kind that fits its shape. */
export function optics(g: Geo): void {
  const n = g.mat.length, up = new Int32Array(n).map((_, i) => i), root = (i: number): number => { while (up[i] !== i) i = up[i] = up[up[i]!]!; return i; }, lamp = (m: number): boolean => FINEST.has(m) || m === VM.lens, seen = new Map<string, number>();
  for (let i = 0; i < n; i++) if (lamp(g.mat[i]!)) { const k = `${g.mat[i]}|${Math.round(g.pos[i * 3]! * 4000)}|${Math.round(g.pos[i * 3 + 1]! * 4000)}|${Math.round(g.pos[i * 3 + 2]! * 4000)}`, o = seen.get(k); if (o === undefined) seen.set(k, i); else up[root(i)] = root(o); }
  for (let i = 0; i < g.idx.length; i += 3) if (lamp(g.mat[g.idx[i]!]!)) { up[root(g.idx[i]!)] = root(g.idx[i + 1]!); up[root(g.idx[i + 1]!)] = root(g.idx[i + 2]!); }
  const all = new Map<number, number[]>(); for (let i = 0; i < n; i++) if (lamp(g.mat[i]!)) { const r = root(i), l = all.get(r); if (l) l.push(i); else all.set(r, [i]); }
  for (const l of all.values()) {
    const m = g.mat[l[0]!]!, N: V3 = [0, 0, 0]; for (const i of l) for (let k = 0; k < 3; k++) N[k]! += g.nrm[i * 3 + k]!; if (v3.len(N) < 0.6 * l.length) continue; // (something round all over: a tube, a bulb)
    const f = v3.norm(N), r = v3.norm(v3.cross([0, 1, 0], f)), u = v3.cross(f, r), at = (i: number): V2 => { const p: V3 = [g.pos[i * 3]!, g.pos[i * 3 + 1]!, g.pos[i * 3 + 2]!]; return [v3.dot(p, r), v3.dot(p, u)]; }; let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    for (const i of l) { const [x, y] = at(i); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } const w = x1 - x0, h = y1 - y0; if (w < 1e-3 || h < 1e-3) continue;
    const round = Math.abs(w - h) < 0.25 * Math.max(w, h) && l.length > 7, eye = round && w < 0.2 && (m === VM.head || m === VM.lens), slim = Math.min(w, h) < 0.034 && Math.max(w, h) > 2.2 * Math.min(w, h), nx = Math.max(1, Math.round(w / CUP)), ny = Math.max(1, Math.round(h / CUP)); if (m === VM.lens && !eye) continue;
    const to = m === VM.lens ? FM.fog : FINEST.get(m)!; for (const i of l) { const [x, y] = at(i), a = (x - x0) / w, c = (y - y0) / h, q: V2 = eye ? [a * 2 - 1, EYE + c * 2 - 1] : slim ? (w >= h ? [x - x0, BAR + c] : [y - y0, BAR + a]) : [a * nx, CUPS + c * ny]; g.mat[i] = to; g.uv[i * 2] = q[0]; g.uv[i * 2 + 1] = q[1]; }
  }
}
export type { Side };
