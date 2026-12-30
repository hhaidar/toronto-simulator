/**
 * Outlines of houses as somebody in the street sees them: u runs along the front (to the right for whoever looks out of the house), v into the plot. The survey draws walls that are nearly at right angles;
 * here they are, so that a roof, a garage and a row of windows fit.
 */
import type { Line } from '../data/streets-geom.ts';
import { r2 } from '../data/streets-geom.ts';

export type Pt = [u: number, v: number];
/** Origin of u and v, and the direction of u; the front looks to (-dz, dx). */
export interface Frame { x: number; z: number; dx: number; dz: number }
export interface Box { u0: number; v0: number; u1: number; v1: number }

export const at = (f: Frame, u: number, v: number): [number, number] => [f.x + f.dx * u + f.dz * v, f.z + f.dz * u - f.dx * v];
export const uv = (f: Frame, x: number, z: number): Pt => [(x - f.x) * f.dx + (z - f.z) * f.dz, (x - f.x) * f.dz - (z - f.z) * f.dx];
/** The turn of a model that looks out of the front (0), to the right (1), out of the back (2), to the left (3) of whoever looks out of the house. */
export const yaw = (f: Frame, side = 0): number => Math.atan2(f.dz, -f.dx) + (side * Math.PI) / 2;
export const ringOf = (f: Frame, p: Pt[]): Line => p.flatMap(([u, v]) => at(f, u, v).map(r2));
export const boxOf = (p: Pt[]): Box => ({ u0: Math.min(...p.map((q) => q[0])), v0: Math.min(...p.map((q) => q[1])), u1: Math.max(...p.map((q) => q[0])), v1: Math.max(...p.map((q) => q[1])) });
export const boxRing = (b: Box): Pt[] => [[b.u0, b.v0], [b.u1, b.v0], [b.u1, b.v1], [b.u0, b.v1]];
export const areaOf = (p: Pt[]): number => { let s = 0; for (let i = 0; i < p.length; i++) { const a = p[i]!, b = p[(i + 1) % p.length]!; s += a[0] * b[1] - b[0] * a[1]; } return Math.abs(s / 2); };
export const within = (p: Pt[], u: number, v: number): boolean => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const a = p[i]!, b = p[j]!; if (a[1] > v !== b[1] > v && u < ((b[0] - a[0]) * (v - a[1])) / (b[1] - a[1]) + a[0]) c = !c; } return c; };

/** The direction that most of an outline's walls run in or stand across. */
export function grain(r: Line): [number, number] {
  let c = 0, s = 0; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) { const x = r[i]! - r[j]!, z = r[i + 1]! - r[j + 1]!, L = Math.hypot(x, z); if (L < 0.4) continue; const a = Math.atan2(z, x) * 4; c += Math.cos(a) * L * L; s += Math.sin(a) * L * L; } const a = Math.atan2(s, c) / 4; return [Math.cos(a), Math.sin(a)];
}

/** Lines across and along with the squares between them that belong to a house. */
export interface Squares { us: number[]; vs: number[]; on: boolean[][] }
/** Walks round the filled squares; the first wall is the foremost one of some length, seen from the street. */
export function trace({ us, vs, on }: Squares): Pt[] {
  const has = (i: number, j: number): boolean => on[j]?.[i] ?? false, next = new Map<string, [number, number][]>(), key = (i: number, j: number): string => `${i},${j}`, add = (a: number, b: number, c: number, d: number): void => { const k = key(a, b), l = next.get(k); if (l) l.push([c, d]); else next.set(k, [[c, d]]); };
  for (let j = 0; j < vs.length - 1; j++) for (let i = 0; i < us.length - 1; i++) if (has(i, j)) { if (!has(i, j - 1)) add(i, j, i + 1, j); if (!has(i + 1, j)) add(i + 1, j, i + 1, j + 1); if (!has(i, j + 1)) add(i + 1, j + 1, i, j + 1); if (!has(i - 1, j)) add(i, j + 1, i, j); }
  let best: Pt[] = []; while (next.size) {
    const k0 = [...next.keys()][0]!, ring: [number, number][] = []; let [i, j] = k0.split(',').map(Number) as [number, number], pi = i, pj = j; for (;;) { const k = key(i, j), l = next.get(k); if (!l) break; let n = 0; if (l.length > 1) n = l.findIndex(([a, b]) => (i - pi) * (b - j) - (j - pj) * (a - i) > 0); const [a, b] = l.splice(Math.max(0, n), 1)[0]!; if (!l.length) next.delete(k); ring.push([i, j]); pi = i; pj = j; i = a; j = b; if (key(i, j) === k0) break; }
    const p = clean(ring.map(([a, b]): Pt => [us[a]!, vs[b]!])); if (areaOf(p) > areaOf(best)) best = p;
  } return best;
}
/** Leaves out corners in the middle of a straight wall and turns the ring so that it begins with the front. */
export function clean(p: Pt[]): Pt[] {
  let q = p.filter((c, i) => { const a = p[(i + p.length - 1) % p.length]!; return Math.hypot(a[0] - c[0], a[1] - c[1]) > 0.01; }); q = q.filter((c, i) => { const a = q[(i + q.length - 1) % q.length]!, b = q[(i + 1) % q.length]!; return Math.abs((c[0] - a[0]) * (b[1] - c[1]) - (c[1] - a[1]) * (b[0] - c[0])) > 1e-4; }); if (q.length < 4) return q;
  let k = 0, best = -Infinity; q.forEach((c, i) => { const b = q[(i + 1) % q.length]!, L = b[0] - c[0]; if (Math.abs(b[1] - c[1]) > 0.01 || L < 0.5) return; const s = Math.min(L, 6) - c[1]; if (s > best) { best = s; k = i; } }); return [...q.slice(k), ...q.slice(0, k)];
}
/** An outline with right angles instead of the surveyed one; `off` = how much of the ground has changed hands. Lines nearer to each other than `tol` become one. */
export function squared(r: Line, f: Frame, tol = 0.85): { ring: Pt[]; off: number } | null {
  const p: Pt[] = Array.from({ length: r.length / 2 }, (_, i) => uv(f, r[i * 2]!, r[i * 2 + 1]!)), U: [number, number][] = [], V: [number, number][] = []; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const a = p[j]!, b = p[i]!, du = Math.abs(a[0] - b[0]), dv = Math.abs(a[1] - b[1]); if (dv < du * 0.4) V.push([(a[1] + b[1]) / 2, du]); else if (du < dv * 0.4) U.push([(a[0] + b[0]) / 2, dv]); }
  const b = boxOf(p), lines = (l: [number, number][], lo: number, hi: number): number[] => { const s = [...l]; for (const e of [lo, hi]) if (!s.some((q) => Math.abs(q[0] - e) < 0.6)) s.push([e, 0.6]); s.sort((x, y) => x[0] - y[0]); for (;;) { let k = -1, gap = tol; for (let i = 1; i < s.length; i++) if (s[i]![0] - s[i - 1]![0] < gap) { gap = s[i]![0] - s[i - 1]![0]; k = i; } if (k < 0) return s.map((q) => q[0]); const [x, y] = [s[k - 1]!, s[k]!], w = x[1] + y[1]; s.splice(k - 1, 2, [(x[0] * x[1] + y[0] * y[1]) / w, w]); } };
  const us = lines(U, b.u0, b.u1), vs = lines(V, b.v0, b.v1), N = 7, on = vs.slice(1).map((v1, j) => us.slice(1).map((u1, i) => { let n = 0; for (let a = 0; a < N; a++) for (let c = 0; c < N; c++) if (within(p, us[i]! + ((u1 - us[i]!) * (a + 0.5)) / N, vs[j]! + ((v1 - vs[j]!) * (c + 0.5)) / N)) n++; return n >= (N * N) / 2; }));
  thin({ us, vs, on }, 1.7); const ring = trace({ us, vs, on }); if (ring.length < 4) return null; const B = boxOf(ring); let bad = 0, all = 0; const st = 0.4; for (let u = Math.min(b.u0, B.u0); u < Math.max(b.u1, B.u1); u += st) for (let v = Math.min(b.v0, B.v0); v < Math.max(b.v1, B.v1); v += st) { const x = within(p, u, v); if (x) all++; if (x !== within(ring, u, v)) bad++; } return { ring, off: bad / Math.max(1, all) };
}
/** Takes away what is narrower than `least` in both of its rectangles: chimneys, bays, seams between two houses. */
function thin({ us, vs, on }: Squares, least: number): void {
  const n = us.length - 1, m = vs.length - 1, keep = on.map((l) => l.map(() => false)); for (let j0 = 0; j0 < m; j0++) for (let i0 = 0; i0 < n; i0++) for (let j1 = j0; j1 < m; j1++) for (let i1 = i0; i1 < n; i1++) { if (us[i1 + 1]! - us[i0]! < least || vs[j1 + 1]! - vs[j0]! < least) continue; let full = true; for (let j = j0; full && j <= j1; j++) for (let i = i0; full && i <= i1; i++) full = on[j]![i]!; if (full) for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) keep[j]![i] = true; } on.forEach((l, j) => l.forEach((_, i) => { l[i] = keep[j]![i]!; }));
}
/** A ring as squares again, cut along more lines if asked. */
export function squares(p: Pt[], u: number[] = [], v: number[] = []): Squares { const one = (l: number[]): number[] => { const o: number[] = []; for (const q of l.sort((a, b) => a - b)) if (!o.length || q - o.at(-1)! > 0.02) o.push(q); return o; }, us = one([...p.map((q) => q[0]), ...u]), vs = one([...p.map((q) => q[1]), ...v]); return { us, vs, on: vs.slice(1).map((v1, j) => us.slice(1).map((u1, i) => within(p, (us[i]! + u1) / 2, (vs[j]! + v1) / 2))) }; }
/** The largest rectangle in a ring. */
export function largest(p: Pt[]): Box { const { us, vs, on } = squares(p); let best: Box = { u0: 0, v0: 0, u1: 0, v1: 0 }, A = 0; for (let j0 = 0; j0 < vs.length - 1; j0++) for (let i0 = 0; i0 < us.length - 1; i0++) for (let j1 = j0; j1 < vs.length - 1; j1++) for (let i1 = i0; i1 < us.length - 1; i1++) { let full = true; for (let j = j0; full && j <= j1; j++) for (let i = i0; full && i <= i1; i++) full = on[j]![i]!; const a = (us[i1 + 1]! - us[i0]!) * (vs[j1 + 1]! - vs[j0]!); if (full && a > A) { A = a; best = { u0: us[i0]!, v0: vs[j0]!, u1: us[i1 + 1]!, v1: vs[j1 + 1]! }; } } return best; }
/** What is left of a ring without a rectangle, in pieces. */
export function rest(p: Pt[], b: Box): Pt[][] {
  const q = squares(p, [b.u0, b.u1], [b.v0, b.v1]), { us, vs, on } = q; on.forEach((l, j) => l.forEach((_, i) => { const u = (us[i]! + us[i + 1]!) / 2, v = (vs[j]! + vs[j + 1]!) / 2; if (u > b.u0 && u < b.u1 && v > b.v0 && v < b.v1) l[i] = false; })); const out: Pt[][] = [], seen = on.map((l) => l.map(() => false));
  on.forEach((l, j) => l.forEach((is, i) => { if (!is || seen[j]![i]) return; const part = on.map((k) => k.map(() => false)), todo: [number, number][] = [[i, j]]; seen[j]![i] = true; for (let c = todo.pop(); c; c = todo.pop()) { const [a, d] = c; part[d]![a] = true; for (const [e, g] of [[a + 1, d], [a - 1, d], [a, d + 1], [a, d - 1]] as const) if (on[g]?.[e] && !seen[g]![e]) { seen[g]![e] = true; todo.push([e, g]); } } out.push(trace({ us, vs, on: part })); })); return out.filter((r) => r.length >= 4);
}
/** The walls of a ring that look to the street, from left to right for whoever looks out. */
export const fronts = (p: Pt[]): { u0: number; u1: number; v: number }[] => p.flatMap((a, i) => { const b = p[(i + 1) % p.length]!; return Math.abs(a[1] - b[1]) < 0.01 && b[0] > a[0] ? [{ u0: a[0], u1: b[0], v: a[1] }] : []; }).sort((a, b) => a.u0 - b.u0);
