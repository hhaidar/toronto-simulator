/**
 * Parts of old houses that several streets share: slate mansards over a rectangle or any outline, round-headed dormers, arcs of brick. Front to -Z.
 */
import type { Kit } from './kit.ts';
import { rng, type V2, type V3 } from '../../core/geo.ts';
import { defineMaterial } from '../../core/materials.ts';

export type C3 = [number, number, number]; export const TAU = Math.PI * 2, mat = (n: string, color: C3, rough = 0.85, o: Record<string, unknown> = {}): number => defineMaterial(`kw.${n}`, { color, rough, ...o });
export const SLATES = [mat('slate.a', [0.2, 0.21, 0.225], 0.72), mat('slate.b', [0.25, 0.26, 0.272], 0.74), mat('slate.c', [0.165, 0.175, 0.19], 0.7)], TIMBER = mat('timber', [0.085, 0.09, 0.1], 0.72), FLATROOF = mat('flat', [0.27, 0.27, 0.27], 0.95, { tex: 'roof_gravel' }), GLASS = mat('dormer.pane', [0.1, 0.12, 0.12], 0.62, { emissive: [1, 0.74, 0.44], emit: 0.35, channel: 1, noSnow: true });

/** A rectangle that looks at the street: all that is left of a box from far away. */
export const face = (k: Kit, x: number, y: number, z: number, w: number, h: number): void => { k.g.quad([x + w / 2, y, z], [x - w / 2, y, z], [x - w / 2, y + h, z], [x + w / 2, y + h, z]); };
/** A steep slope of slates between two level lines (left to right as seen from outside), in courses whose joints are staggered. */
export function slates(k: Kit, a: V3, b: V3, c: V3, d: V3, seed: number, tones: readonly number[] = SLATES): void {
  if (!k.near) { k.mat(tones[0]!); k.g.quad(a, b, c, d); return; }
  const R = rng(seed), H = Math.hypot(d[0] - a[0], d[1] - a[1], d[2] - a[2]), rows = Math.max(3, Math.round(H / 0.42)), at = (u: number, v: number): V3 => [0, 1, 2].map((i) => { const l = a[i]! + (d[i]! - a[i]!) * v, r = b[i]! + (c[i]! - b[i]!) * v; return l + (r - l) * u; }) as unknown as V3;
  for (let j = 0; j < rows; j++) { const v0 = j / rows, v1 = (j + 1) / rows, L = Math.hypot(b[0] - a[0], b[2] - a[2]), n = Math.max(2, Math.round(L / 1.1)), off = (j % 2) * 0.5 + (R() - 0.5) * 0.3; let u0 = 0, last = -1; for (let i = 0; i <= n && u0 < 1; i++) { const u1 = Math.min(1, Math.max(u0 + 0.004, (i + 1 - off) / n)); let t = Math.floor(R() * 3); if (t === last) t = (t + 1) % 3; last = t; k.mat(tones[t]!); k.g.quad(at(u0, v0), at(u1, v0), at(u1, v1), at(u0, v1)); u0 = u1; } }
}
/** Mansard over a rectangle: middle x, front z, width, depth, foot and height; `lean` = how far its head stands back. */
export function mansard(k: Kit, x: number, z: number, W: number, D: number, y: number, h: number, lean: number, seed: number, tones: readonly number[] = SLATES): void {
  const o = 0.16, x0 = x - W / 2 - o, x1 = x + W / 2 + o, z0 = z - o, z1 = z + D + o, X0 = x0 + lean, X1 = x1 - lean, Z0 = z0 + lean, Z1 = z1 - lean, t = y + h;
  slates(k, [x1, y, z0], [x0, y, z0], [X0, t, Z0], [X1, t, Z0], seed, tones); slates(k, [x0, y, z0], [x0, y, z1], [X0, t, Z1], [X0, t, Z0], seed + 1, tones); slates(k, [x1, y, z1], [x1, y, z0], [X1, t, Z0], [X1, t, Z1], seed + 2, tones); slates(k, [x0, y, z1], [x1, y, z1], [X1, t, Z1], [X0, t, Z1], seed + 3, tones);
  k.mat(FLATROOF); k.g.quad([X0, t, Z0], [X0, t, Z1], [X1, t, Z1], [X1, t, Z0]); k.mat(TIMBER); if (!k.mid) { k.g.quad([x1, y - 0.26, z0 - 0.03], [x0, y - 0.26, z0 - 0.03], [x0, y + 0.02, z0 - 0.03], [x1, y + 0.02, z0 - 0.03]); return; }
  const curb = (a: number, b: number, c: number, d: number, yy: number, s: number, w: number): void => { k.slab((a + b) / 2, yy, yy + s, c, b - a + w, w, 0.01).slab((a + b) / 2, yy, yy + s, d, b - a + w, w, 0.01).slab(a, yy, yy + s, (c + d) / 2, w, d - c - w, 0.01).slab(b, yy, yy + s, (c + d) / 2, w, d - c - w, 0.01); };
  curb(X0, X1, Z0, Z1, t - 0.06, 0.24, 0.26); curb(x0 + 0.1, x1 - 0.1, z0 + 0.1, z1 - 0.1, y - 0.26, 0.28, 0.42);
  if (k.mid) for (let i = 0, n = Math.round(W / 0.78); i <= n; i++) k.slab(x - W / 2 + (i / n) * W, y - 0.52, y - 0.24, z - 0.14, 0.1, 0.22, 0.01); // brackets under the cornice
}
/** Old panes with pale blinds behind them, as in the photograph of the hotel. */
export const PANES = mat('panes', [0.4, 0.42, 0.33], 0.3);
/** Dormer with a round-headed window under a hood of its own, on a slope that leans back by `lean` over `h`. */
export function dormer(k: Kit, x: number, y: number, z: number, slope: number): void {
  const w = 1.12, H = 2.05, deep = (H + 0.75) * slope + 0.25; if (!k.mid) { k.mat(TIMBER).slab(x, y, y + H + 0.3, z + deep / 2, w + 0.36, deep, 0, 'yZ'); return; } k.mat(TIMBER).slab(x, y, y + H, z + deep / 2, w + 0.36, deep, 0.01, 'Y'); k.prism('z', [[x - w / 2 - 0.38, y + H], [x + w / 2 + 0.38, y + H], [x + w / 2 + 0.38, y + H + 0.14], [x, y + H + 0.68], [x - w / 2 - 0.38, y + H + 0.14]], z - 0.14, z + deep);
  k.front(x, y, z - 0.012, (f) => { const r = 0.42, s = 1.36, n = f.pick(12, 6, 4), o: V2[] = [[-r, 0.24], [r, 0.24]]; for (let i = 0; i <= n; i++) o.push([Math.cos((i / n) * Math.PI) * r, s + Math.sin((i / n) * Math.PI) * r]); f.mat(PANES).poly(o, 0); if (f.mid) { f.mat(TIMBER); for (const u of f.near ? [-0.2, 0, 0.2] : [0]) f.rect(u - 0.012, 0.24, 0.024, s + Math.sqrt(r * r - u * u) - 0.26, 0.008); for (const v of f.near ? [0.52, 0.8, 1.08, 1.36] : [0.98]) f.rect(-r, v, r * 2, 0.024, 0.008); if (f.near) f.stroke(o, 0.07, 0.03, true); } });
}
/** Mansard over any outline, seen from above, its corners in the order that has the house on the right hand side of every edge; the head stands back by `lean`. */
export function mansardOver(k: Kit, ring: V2[], y: number, h: number, lean: number, seed: number, tones: readonly number[] = SLATES): void {
  const n = ring.length, set = (d: number): V2[] => ring.map((p, i) => { const a = ring[(i + n - 1) % n]!, b = ring[(i + 1) % n]!, la = Math.hypot(p[0] - a[0], p[1] - a[1]), lb = Math.hypot(b[0] - p[0], b[1] - p[1]), n0: V2 = [-(p[1] - a[1]) / la, (p[0] - a[0]) / la], n1: V2 = [-(b[1] - p[1]) / lb, (b[0] - p[0]) / lb], q = d / Math.max(0.3, 1 + n0[0] * n1[0] + n0[1] * n1[1]); return [p[0] + (n0[0] + n1[0]) * q, p[1] + (n0[1] + n1[1]) * q]; });
  const low = set(-0.16), top = set(lean), t = y + h; for (let i = 0; i < n; i++) { const j = (i + 1) % n, a = low[i]!, b = low[j]!, c = top[j]!, d = top[i]!; slates(k, [b[0], y, b[1]], [a[0], y, a[1]], [d[0], t, d[1]], [c[0], t, c[1]], seed + i, tones);
    if (!k.mid) continue; k.mat(TIMBER); for (const [p, q, yy, s, w] of [[a, b, y - 0.26, 0.28, 0.4], [d, c, t - 0.06, 0.2, 0.24]] as const) { const L = Math.hypot(q[0] - p[0], q[1] - p[1]); k.move((p[0] + q[0]) / 2, yy, (p[1] + q[1]) / 2, (f) => f.slab(0, 0, s, 0, L + w * 0.7, w, 0.01), -Math.atan2(q[1] - p[1], q[0] - p[0])); } }
  k.mat(FLATROOF).prism('y', top, t - 0.05, t);
}
/** An arc of bricks over an opening, `r` higher in the middle than at its ends. */
export const arc = (f: Kit, x: number, y: number, half: number, r: number, w: number, z: number): void => { const n = f.pick(10, 4, 2), o: V2[] = []; for (let i = 0; i <= n; i++) { const u = (i / n) * 2 - 1; o.push([x + u * half, y + r * (1 - u * u)]); } f.stroke(o, w, z); };
