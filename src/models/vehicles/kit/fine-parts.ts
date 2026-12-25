/** Small fittings of the finest level (fine.ts), in place of the plainer ones in parts.ts. */
import { Geo, v3, type V2, type V3 } from '../../../core/geo.ts';
import type { Body } from './body.ts';
import { turned } from './fine.ts';
import { FM, VM } from './mats.ts';
import { mix } from './math.ts';
import { barProfile, pod, type Ring, sweep } from './parts.ts';

const TAU = Math.PI * 2;
/** Something flat laid on the skin: a fan round `at`, `up` metres above it. `bend` turns its normals towards the middle (a hollow) or away from it (a bulge). */
export function patchOn(g: Geo, on: (a: number, b: number) => { p: V3; n: V3 }, out: V2[], mat: number, up: number, bend = 0, rings = 1): void {
  g.use(mat); const c = on(0, 0), o = g.v(v3.add(c.p, v3.scale(c.n, up)), c.n); let last: number[] = [];
  for (let r = 1; r <= rings; r++) {
    const row = out.map(([a, b]) => { const k = r / rings, h = on(a * k, b * k), away = v3.sub(h.p, c.p), l = v3.len(away) || 1, s = Math.sin(k * Math.PI * (bend < 0 ? 1 : 0.5)); return g.v(v3.add(h.p, v3.scale(h.n, up)), v3.norm(v3.add(h.n, v3.scale(away, (bend * s) / l)))); });
    row.forEach((v, i) => { const j = (i + 1) % row.length; if (r === 1) turned(g, o, v, row[j]!); else { turned(g, last[i]!, v, row[j]!); turned(g, last[i]!, row[j]!, last[j]!); } }); last = row;
  }
}
export const oval = (a: number, b: number, n = 20, e = 2): V2[] => Array.from({ length: n }, (_, i) => { const t = (i / n) * TAU, c = Math.cos(t), s = Math.sin(t); return [Math.sign(c) * Math.abs(c) ** (2 / e) * a, Math.sign(s) * Math.abs(s) ** (2 / e) * b]; });

/** A pull handle over the hollow for the fingers, with a gap where its lock sits on the driver's side. Runs along z. */
export function handleFine(g: Geo, b: Body, z: number, up: number, len: number, mat: number, lock: boolean): void {
  const s = b.s, y0 = b.cs.creaseY(z) + up, on = (a: number, c: number): { p: V3; n: V3 } => { const h = s.flank(z + a, y0 + c); return { p: h.p, n: h.n }; }, h = len / 2;
  patchOn(g, on, oval(h * 0.62, 0.03, 26, 2.6), b.paint, 0.0012, -0.75, 4);
  const lift = (t: number): number => 0.004 + 0.03 * Math.min(1, Math.min(t, 1 - t) * 5.5) ** 0.7, n = 14, path = Array.from({ length: n + 1 }, (_, i): V3 => { const t = i / n, q = on(mix(-h, h, t), -mix(-h, h, t) * 0.01); return v3.add(q.p, v3.scale(q.n, lift(t))); });
  g.use(mat); sweep(g, path, (i) => on(mix(-h, h, i / n), 0).n, (t) => { const e = Math.min(1, Math.min(t, 1 - t) * 6), w = (0.02 + 0.008 * e) / 2, k = 0.0065; return [[w * 0.7, -k], [w, -k * 0.3], [w * 0.92, k * 0.45], [w * 0.5, k * 0.9], [-w * 0.5, k * 0.9], [-w * 0.92, k * 0.45], [-w, -k * 0.3], [-w * 0.7, -k]]; }, { flat: false });
  g.use(VM.gap); for (const t of [0.13, 0.87]) { const q = on(mix(-h, h, t), 0), a = v3.add(q.p, v3.scale(q.n, lift(t) + 0.0062)), u = v3.norm(v3.cross(q.n, [0, 0, 1])), P = (i: number, j: number): V3 => v3.add(a, v3.add(v3.scale(u, i * 0.0118), [0, 0, j * 0.0008])); const m = [P(-1, -1), P(1, -1), P(1, 1), P(-1, 1)] as [V3, V3, V3, V3]; if (v3.dot(v3.cross(v3.sub(m[1], m[0]), v3.sub(m[3], m[0])), q.n) > 0) g.quad(...m); else g.quad(m[3], m[2], m[1], m[0]); }
  if (lock) { const q = on(h * 0.98, 0.0); g.use(VM.chrome).cylinder(v3.add(q.p, v3.scale(q.n, -0.002)), v3.add(q.p, v3.scale(q.n, 0.0035)), 0.0068, 0.0062, 16, 'top'); g.use(VM.gap).disc(v3.add(q.p, v3.scale(q.n, 0.0042)), q.n, 0.0018, 8); }
}

/** Door mirror for the right side at p: a painted cap over a black housing with a gap between them, the glass in its frame, a lit strip round the outer corner, a proper foot. */
export function mirrorFine(g: Geo, p: V3, size: V3, shell: number, blink: number): void {
  const [w, h, d] = size, c: V3 = [p[0] + w * 0.5 + 0.02, p[1] + h * 0.46, p[2]], ring = (dz: number, s: number, e: number, ox = 0): Ring => ({ c: [c[0] + ox, c[1], c[2] + dz], r: [w * 0.5 * s, h * 0.5 * s], e }), n = 30;
  g.use(shell); pod(g, [ring(-d * 0.6, 0.001, 2, 0.008), ring(-d * 0.592, 0.17, 2, 0.008), ring(-d * 0.565, 0.34, 2.1, 0.006), ring(-d * 0.51, 0.52, 2.2, 0.005), ring(-d * 0.42, 0.68, 2.4, 0.003), ring(-d * 0.3, 0.82, 2.55, 0.001), ring(-d * 0.15, 0.92, 2.7), ring(d * 0.02, 0.975, 2.85), ring(d * 0.12, 0.99, 2.9), ring(d * 0.125, 0.955, 2.9)], n);
  pod(g, [ring(d * 0.11, 0.95, 2.9), ring(d * 0.145, 0.95, 2.9), ring(d * 0.15, 0.985, 2.9), ring(d * 0.3, 1, 3), ring(d * 0.41, 0.985, 3), ring(d * 0.425, 0.95, 3.1), ring(d * 0.41, 0.9, 3.2), ring(d * 0.33, 0.885, 3.3)], n, () => VM.trim);
  const gz = c[2] + d * 0.37, at = (i: number, k: number): V3 => { const a = (i / n) * TAU, e = 2 / 3.4, co = Math.cos(a), si = Math.sin(a); return [c[0] + Math.sign(co) * Math.abs(co) ** e * w * 0.5 * k, c[1] + Math.sign(si) * Math.abs(si) ** e * h * 0.5 * k, gz]; };
  g.use(VM.mirror); const o = g.v([c[0], c[1], gz], [0, 0, 1]), rim = Array.from({ length: n }, (_, i) => g.v(at(i, 0.86), [0, 0, 1])); for (let i = 0; i < n; i++) g.tri(o, rim[i]!, rim[(i + 1) % n]!);
  g.use(VM.gloss); for (let i = 0; i < n; i++) g.quad([at(i, 0.86)[0], at(i, 0.86)[1], gz + 0.0004], [at(i, 0.905)[0], at(i, 0.905)[1], gz + 0.002], [at(i + 1, 0.905)[0], at(i + 1, 0.905)[1], gz + 0.002], [at(i + 1, 0.86)[0], at(i + 1, 0.86)[1], gz + 0.0004]);
  // foot: a plate on the door and an arm that thickens towards both ends
  g.use(VM.trim); const arm = Array.from({ length: 6 }, (_, i): V3 => { const t = i / 5; return [p[0] - 0.024 + t * 0.105, p[1] - 0.016 + 0.034 * t * t + h * 0.12 * t, p[2] + 0.012 * (1 - t)]; }); sweep(g, arm, [0, 1, 0], (t) => barProfile(d * (0.62 - 0.32 * Math.sin(t * Math.PI)), 0.036 - 0.01 * Math.sin(t * Math.PI), 0.008), { flat: false });
  // repeater
  const strip = Array.from({ length: 9 }, (_, i): V3 => { const a = mix(-1.32, -0.05, i / 8); return [c[0] + Math.cos(a) * w * 0.485, c[1] - h * 0.02, c[2] + Math.sin(a) * d * 0.5]; }); g.use(VM.gloss); sweep(g, strip, [0, 1, 0], barProfile(0.012, 0.017, 0.003), { flat: false }); g.use(blink); sweep(g, strip.slice(1).map((q) => [q[0] + 0.0014, q[1], q[2] - 0.0008]), [0, 1, 0], barProfile(0.012, 0.0095, 0.002), { flat: false });
}

/** Frame, screws and, at the back, the two small lamps that light the plate from above. The plate itself comes from parts.ts. */
export function plateFine(g: Geo, c: V3, n: V3, rear: boolean): void {
  const r = v3.norm(v3.cross([0, 1, 0], n)), u = v3.cross(n, r), P = (x: number, y: number, d: number): V3 => v3.add(c, v3.add(v3.add(v3.scale(r, x), v3.scale(u, y)), v3.scale(n, d))), w = 0.1525, h = 0.076, o = 0.0055;
  const bar = (x0: number, x1: number, y0: number, y1: number): void => { g.quad(P(x0, y0, 0.0085), P(x1, y0, 0.0085), P(x1, y1, 0.0085), P(x0, y1, 0.0085)); g.quad(P(x0, y1, 0.0085), P(x1, y1, 0.0085), P(x1, y1, -0.004), P(x0, y1, -0.004)); g.quad(P(x0, y0, -0.004), P(x1, y0, -0.004), P(x1, y0, 0.0085), P(x0, y0, 0.0085)); g.quad(P(x1, y0, 0.0085), P(x1, y0, -0.004), P(x1, y1, -0.004), P(x1, y1, 0.0085)); g.quad(P(x0, y0, -0.004), P(x0, y0, 0.0085), P(x0, y1, 0.0085), P(x0, y1, -0.004)); };
  g.use(VM.trim); bar(-w - o, w + o, h - 0.003, h + o); bar(-w - o, w + o, -h - o, -h + 0.004); bar(-w - o, -w + 0.003, -h, h); bar(w - 0.003, w + o, -h, h);
  for (const x of [-0.089, 0.089]) for (const y of [-0.0635, 0.0635]) { g.use(VM.steel); g.cylinder(P(x, y, 0.004), P(x, y, 0.0068), 0.0058, 0.0046, 10, 'top'); g.use(VM.gap); g.quad(P(x - 0.0036, y - 0.0006, 0.0071), P(x + 0.0036, y - 0.0006, 0.0071), P(x + 0.0036, y + 0.0006, 0.0071), P(x - 0.0036, y + 0.0006, 0.0071)); }
  if (rear) for (const x of [-0.07, 0.07]) { const A = P(x - 0.02, h + 0.012, 0.012), B = P(x + 0.02, h + 0.012, 0.012); g.use(VM.trim); sweep(g, [A, B], n, barProfile(0.012, 0.03, 0.003), {}); g.use(FM.white); g.quad(P(x - 0.015, h + 0.0055, 0.02), P(x + 0.015, h + 0.0055, 0.02), P(x + 0.015, h + 0.0055, 0.004), P(x - 0.015, h + 0.0055, 0.004)); }
}

/** The arm of a wiper with the cap over its nut, and the blade with the bow it hangs in. `on` gives points above the glass for a share of the way from the pivot to the tip; the blade begins at `from`, its arm ends in its middle. */
export function wiperFine(g: Geo, on: (t: number, side: number, up: number) => V3, from: number): void {
  g.use(VM.gap); const n = 8, mid = (1 + from) / 2, arm = Array.from({ length: n + 1 }, (_, i) => { const t = mix(0.01, mid, i / n); return on(t, mix(-1, 0.15, i / n), 0.014 + 0.005 * Math.sin((i / n) * Math.PI)); }), up: V3 = [0, 1, 0.4], along = (i: number, h: number): V3 => on(mix(from, 1, i / n), 0.2, h);
  sweep(g, arm, up, (t) => barProfile(mix(0.017, 0.0095, t ** 0.6), mix(0.0095, 0.0055, t), 0.0014), { flat: false }); const a = on(0.01, -1, 0.006), b = on(0.01, -1, 0.024); g.cylinder(a, b, 0.0145, 0.012, 16, 'top');
  sweep(g, Array.from({ length: n + 1 }, (_, i) => along(i, 0.004)), up, barProfile(0.0045, 0.008), {}); sweep(g, Array.from({ length: n + 1 }, (_, i) => along(i, 0.0095)), up, (t) => { const k = 1 - 0.45 * Math.abs(2 * t - 1) ** 2; return [[-0.0088 * k, -0.002], [0.0088 * k, -0.002], [0.002, 0.0046 * k], [-0.004, 0.0038 * k]]; }, { flat: false });
  const at = (d: number): V3 => on(mid + d, 0.2, 0.0125); pod(g, [{ c: at(-0.055), r: [0.0005, 0.0005] }, { c: at(-0.046), r: [0.0085, 0.0044], e: 3 }, { c: at(0), r: [0.0105, 0.0056], e: 3 }, { c: at(0.046), r: [0.0085, 0.0044], e: 3 }, { c: at(0.055), r: [0.0005, 0.0005] }], 8);
}
/** An aerial like a fin, on a rubber foot. */
export function finFine(g: Geo, b: Body, z0: number, mat: number): void {
  const top = (z: number): number => b.s.over(0, z).p[1], q = (dz: number, rx: number, ry: number, dy: number): Ring => ({ c: [0, top(z0 + dz) + dy, z0 + dz] as V3, r: [rx, ry] as V2, e: 2.1 });
  g.use(VM.trim); pod(g, [q(-0.097, 0.0005, 0.0005, 0), q(-0.092, 0.012, 0.004, 0), q(-0.05, 0.026, 0.0045, 0), q(0.02, 0.028, 0.0045, 0), q(0.074, 0.019, 0.0045, 0), q(0.082, 0.0005, 0.0005, 0)], 18);
  g.use(mat); pod(g, [q(-0.09, 0.0005, 0.001, 0.001), q(-0.082, 0.009, 0.007, 0.001), q(-0.06, 0.0165, 0.016, 0.002), q(-0.03, 0.0195, 0.027, 0.004), q(0.005, 0.0195, 0.039, 0.006), q(0.035, 0.0165, 0.047, 0.008), q(0.058, 0.0105, 0.05, 0.009), q(0.07, 0.0055, 0.047, 0.009), q(0.075, 0.0005, 0.002, 0.012)], 22);
}
/** A tail pipe: rolled lip, bright outside, sooty within. `c` the middle of its mouth, `r` half its width and height. */
export function pipe(g: Geo, c: V3, r: V2, o: { e?: number; long?: number; slant?: number; mat?: number } = {}): void {
  const n = 30, e = o.e ?? 2, L = o.long ?? 0.12, lean = o.slant ?? 0, ring = (dz: number, k: number, d = 0): V3[] => oval(r[0] * k - d, r[1] * k - d, n, e).map(([x, y]): V3 => [c[0] + x, c[1] + y, c[2] + dz + (y / r[1]) * lean]);
  const rows = [ring(-L, 1.0), ring(-0.012, 1.0), ring(-0.003, 1.0), ring(0.0015, 0.985), ring(0.003, 0.955), ring(0.0015, 0.925), ring(-0.004, 0.91)]; g.use(o.mat ?? VM.chrome);
  const skin = (A: V3[], B: V3[], inside: boolean): void => { for (let i = 0; i < n; i++) { const j = (i + 1) % n, N = (p: V3, q: V3, k: number): V3 => { const a = v3.sub(A[(k + 1) % n]!, A[(k + n - 1) % n]!), t = v3.sub(q, p); let m = v3.norm(v3.cross(a, t)); const away: V3 = [p[0] - c[0], p[1] - c[1], 0]; if (v3.dot(m, away) < 0 !== inside) m = v3.scale(m, -1); return m; }, a = g.v(A[i]!, N(A[i]!, B[i]!, i)), b = g.v(A[j]!, N(A[j]!, B[j]!, j)), d = g.v(B[j]!, N(A[j]!, B[j]!, j)), f = g.v(B[i]!, N(A[i]!, B[i]!, i)); turned(g, a, b, d); turned(g, a, d, f); } };
  for (let k = 0; k + 1 < rows.length; k++) skin(rows[k]!, rows[k + 1]!, k >= 4); g.use(FM.soot); skin(rows[6]!, ring(-L * 0.8, 0.9), true); g.use(VM.gap); const D = ring(-L * 0.8, 0.9), o0 = g.v([c[0], c[1], c[2] - L * 0.8], [0, 0, 1]), id = D.map((p) => g.v(p, [0, 0, 1])); for (let i = 0; i < n; i++) turned(g, o0, id[i]!, id[(i + 1) % n]!);
}
