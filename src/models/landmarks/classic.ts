/**
 * Classical fronts at a price that a whole row of them can pay: fluted columns whose flutes are only shaded, Ionic and Corinthian
 * capitals, arcades, pediments, dentils and joints of rustication. Faces and profiles come from kit.ts.
 */
import type { Geo, V2, V3 } from '../../core/geo.ts';
import { arch, beam, boss, type Face, gableSlopes, lerp, reveal, sheet, slab, TAU, v3 } from './kit.ts';
import { hall, type HallName } from './halls.ts';

/** Shaft with flutes: one flat strip each, its edges lit as if it were hollow. */
export function fluted(g: Geo, x: number, z: number, y0: number, y1: number, r0: number, r1: number, flutes = 20, segs = 2): Geo {
  const at = (t: number): number => lerp(r0, r1, t < 0.33 ? t * 0.35 : 0.1155 + ((t - 0.33) / 0.67) * 0.8845), lean = 0.75;
  for (let i = 0; i < flutes; i++) {
    const a = (i / flutes) * TAU, b = ((i + 1) / flutes) * TAU, k = g.vertexCount;
    for (let j = 0; j <= segs; j++) { const t = j / segs, r = at(t), y = lerp(y0, y1, t); g.v([x + Math.cos(b) * r, y, z + Math.sin(b) * r], [Math.cos(b - lean), 0, Math.sin(b - lean)], b * r0, y); g.v([x + Math.cos(a) * r, y, z + Math.sin(a) * r], [Math.cos(a + lean), 0, Math.sin(a + lean)], a * r0, y); }
    for (let j = 0; j < segs; j++) { const q = k + j * 2; g.tri(q, q + 1, q + 3).tri(q, q + 3, q + 2); }
  }
  return g;
}
export interface OrderSpec { /** Volutes look along this axis. */ axis?: 'x' | 'z'; cap?: 'ionic' | 'corinthian' | 'doric'; lo?: boolean; flutes?: number; taper?: number; base?: boolean }
/** Column of an order from y0 to y1; r = half its thickness at the foot. About 290 triangles, 60 when `lo`. */
export function order(g: Geo, x: number, z: number, y0: number, y1: number, r: number, o: OrderSpec = {}): Geo {
  const { axis = 'z', cap = 'ionic', lo = false, flutes = 16, taper = 0.85, base = true } = o, rt = r * taper, hc = cap === 'corinthian' ? r * 2.3 : r * 1.0, hb = base ? r * 0.85 : 0, a = y0 + hb, b = y1 - hc, n = lo ? 6 : 12, bx = (w: number, h: number, y: number, d = w) => g.box(x, y + h / 2, z, axis === 'z' ? w : d, h, axis === 'z' ? d : w);
  if (base) { bx(r * 2.66, hb * 0.42, y0); if (!lo) g.lathe(x, z, [[r * 1.3, y0 + hb * 0.42], [r * 1.34, y0 + hb * 0.58], [r * 1.13, y0 + hb * 0.72], [r * 1.18, y0 + hb * 0.88], [r * 1.02, y0 + hb]], n); }
  if (lo || !flutes) g.lathe(x, z, [[r, a], [rt, b]], lo ? 6 : 18); else fluted(g, x, z, a, b, r, rt, flutes);
  if (cap === 'corinthian') {
    if (lo) { g.lathe(x, z, [[rt, b], [rt * 1.5, y1 - hc * 0.1]], 6); bx(rt * 3, hc * 0.1, y1 - hc * 0.1); return g; }
    g.lathe(x, z, [[rt * 1.14, b], [rt * 1.04, b + hc * 0.06], [rt * 1.08, b + hc * 0.45], [rt * 1.5, b + hc * 0.9]], n); bx(rt * 3, hc * 0.1, y1 - hc * 0.1);
    for (let row = 0; row < 2; row++) for (let i = 0; i < 8; i++) { const t = ((i + row * 0.5) / 8) * TAU, c = Math.cos(t), s = Math.sin(t), w = rt * 0.38, h0 = b + hc * (0.06 + row * 0.3), h1 = h0 + hc * 0.36, P = (q: number, y: number, e: number): V3 => [x + c * q - s * e, y, z + s * q + c * e]; g.quad2(P(rt * 1.08, h0, w), P(rt * 1.08, h0, -w), P(rt * (1.34 + row * 0.12), h1, -w * 0.55), P(rt * (1.34 + row * 0.12), h1, w * 0.55)); }
    for (let i = 0; i < 4; i++) { const t = (i / 4 + 0.125) * TAU, q = rt * 1.62; g.box(x + Math.cos(t) * q, y1 - hc * 0.19, z + Math.sin(t) * q, rt * 0.42, hc * 0.17, rt * 0.42, 'yY'); }
    return g;
  }
  bx(rt * (cap === 'ionic' ? 2.75 : 2.85), hc * 0.24, y1 - hc * 0.24, rt * 2.6); if (lo) return g;
  if (cap === 'doric') { g.lathe(x, z, [[rt * 1.06, b], [rt * 1.06, b + hc * 0.3], [rt * 1.4, b + hc * 0.7], [rt * 1.4, y1 - hc * 0.24]], n); return g; }
  g.lathe(x, z, [[rt * 1.06, b], [rt * 1.06, b + hc * 0.16], [rt * 1.24, b + hc * 0.5], [rt * 1.24, y1 - hc * 0.24]], n);
  for (const s of [-1, 1]) { const y = b + hc * 0.42, q = (e: number): V3 => (axis === 'z' ? [x + s * rt * 1.22, y, z + e * rt * 1.18] : [x + e * rt * 1.18, y, z + s * rt * 1.22]); g.cylinder(q(-1), q(1), rt * 0.43, rt * 0.43, 8, true); }
  return g;
}

/** Wall with openings that reach the ground, round or flat on top; reveals `t` metres deep. */
export function arcade(g: Geo, f: Face, v0: number, v1: number, open: [number, number][], spring: number, o: { t?: number; rise?: number; seg?: number; d?: number } = {}): Geo {
  const { t = 0.6, rise, seg = 8, d = 0 } = o, out: V2[] = [[0, v0]];
  const loops = open.map(([a, b]) => arch(a, v0, b, spring, rise ?? (b - a) / 2, seg)); for (const l of loops) { out.push([l[0]![0], v0]); for (let i = l.length - 1; i > 1; i--) out.push(l[i]!); out.push([l[1]![0], v0]); }
  out.push([f.len, v0], [f.len, v1], [0, v1]); sheet(g, f, out.filter((p, i) => i === 0 || Math.hypot(p[0] - out[i - 1]![0], p[1] - out[i - 1]![1]) > 1e-4), [], d); for (const l of loops) reveal(g, f, l, d, d - t, true);
  return g;
}
/** Level joints of a rusticated wall between v0 and v1, only where there is wall. */
export function joints(g: Geo, f: Face, spans: [number, number][], v0: number, v1: number, step: number, mat: number, o: { h?: number; d?: number; up?: number } = {}): Geo {
  const { h = 0.028, d = 0.008, up = 0 } = o, q = (a: number, b: number, c: number, e: number) => g.quad(f.p(a, b, d), f.p(c, b, d), f.p(c, e, d), f.p(a, e, d)); g.use(mat);
  for (const [a, b] of spans) { let odd = 0; for (let v = v0 + step; v < v1 - 0.02; v += step) q(a, v - h / 2, b, v + h / 2); if (up) for (let v = v0; v < v1 - 0.02; v += step, odd ^= 1) { const n = Math.max(1, Math.round((b - a) / up)); for (let i = odd ? 0.5 : 1; i < n; i++) q(a + (i / n) * (b - a) - h / 2, v + h / 2, a + (i / n) * (b - a) + h / 2, Math.min(v1, v + step) - h / 2); } }
  return g;
}
export function dentils(g: Geo, f: Face, u0: number, u1: number, v: number, h: number, d: number, step = h * 1.9): Geo {
  const n = Math.max(1, Math.round((u1 - u0) / step)), w = ((u1 - u0) / n) * 0.55; for (let i = 0; i < n; i++) { const u = lerp(u0, u1, (i + 0.5) / n); slab(g, f, u - w / 2, v, u + w / 2, v + h, 0, d, 't'); } return g;
}
/** Triangle over a front: field set back, raking cornices, roof behind it. `back` = how far the roof runs in. */
export function pediment(g: Geo, f: Face, u0: number, u1: number, v: number, rise: number, back: number, m: { stone: number; field?: number; roof: number }, o: { t?: number; proj?: number; lo?: boolean; set?: number } = {}): Geo {
  const { t = 0.42, proj = 0.45, lo = false, set = 0.12 } = o, um = (u0 + u1) / 2; g.use(m.field ?? m.stone); sheet(g, f, [[u0, v], [u1, v], [um, v + rise]], [], -set); g.use(m.roof); gableSlopes(g, f, u0 - proj, u1 + proj, v + 0.12, rise + 0.2, proj, -back, 0);
  g.use(m.stone); if (lo) { g.quad(f.p(u0 - proj, v, proj), f.p(um, v + rise - 0.1, proj), f.p(um, v + rise + 0.32, proj), f.p(u0 - proj, v + 0.12, proj)); g.quad(f.p(um, v + rise - 0.1, proj), f.p(u1 + proj, v, proj), f.p(u1 + proj, v + 0.12, proj), f.p(um, v + rise + 0.32, proj)); return g; }
  for (const s of [-1, 1]) { const a = f.p(s < 0 ? u0 - proj : u1 + proj, v + 0.02, 0), b = f.p(um, v + rise + 0.1, 0), up: V3 = [0, 1, 0]; for (const [w, h, e, y] of [[proj, t * 0.4, proj / 2, 0], [proj * 0.55 + set, t * 0.5, proj * 0.275 - set / 2, -t * 0.42]] as const) { const k = (p: V3): V3 => [p[0] + f.nx * e, p[1] + y, p[2] + f.nz * e]; beam(g, k(a), k(b), w, h, up); } }
  return g;
}
/** Flat pilaster with a plain base and a scrolled head. */
export function pilaster(g: Geo, f: Face, u: number, v0: number, v1: number, w: number, d: number, hi = true): Geo {
  slab(g, f, u - w / 2, v0, u + w / 2, v1, 0, d, 'tb'); if (!hi) return g; slab(g, f, u - w * 0.62, v0, u + w * 0.62, v0 + w * 0.42, 0, d * 1.35, 'b'); slab(g, f, u - w * 0.66, v1 - w * 0.16, u + w * 0.66, v1, 0, d * 1.5, 't');
  for (const s of [-1, 1]) { const c = f.p(u + s * w * 0.48, v1 - w * 0.36, 0); g.cylinder(c, v3.add(c, v3.scale(f.n, d * 1.5)), w * 0.2, w * 0.2, 9, true); } return g;
}
/** Splits [0, len] at openings into the stretches of wall between them. */
export const spans = (len: number, open: readonly (readonly [number, number])[]): [number, number][] => { const o: [number, number][] = []; let u = 0; for (const [a, b] of open) { if (a - u > 0.05) o.push([u, a]); u = b; } if (len - u > 0.05) o.push([u, len]); return o; };

/** Low wall of stone balusters between a and b, 0.9 m high, `d` = its middle; the balusters are drawn on two panes (laceAt in hall.wgsl). */
export function balusters(g: Geo, hi: boolean, f: Face, a: number, b: number, v: number, d: number, mat: number, lace: HallName = 'osgoodeBalusters'): Geo {
  g.use(mat); if (!hi) return slab(g, f, a, v, b, v + 0.9, d - 0.14, d + 0.14, 'lr'); slab(g, f, a, v, b, v + 0.14, d - 0.14, d + 0.14, 'lr'); slab(g, f, a, v + 0.76, b, v + 0.9, d - 0.17, d + 0.17, 'lr'); const w = f.back(d), L = f.len;
  g.use(hall(lace)); for (const [q, s, t, e] of [[f, a, b, d], [w, L - b, L - a, 0]] as [Face, number, number, number][]) g.quad(q.p(s, v + 0.14, e), q.p(t, v + 0.14, e), q.p(t, v + 0.76, e), q.p(s, v + 0.76, e), [[s, 0], [t, 0], [t, 0.62], [s, 0.62]]); return g;
}
/** Joints of the radiating voussoirs over a flat-headed opening: `n` stones fan out from its head at v0 up to v1. */
export function voussoirs(g: Geo, f: Face, uc: number, half: number, v0: number, v1: number, n: number, mat: number, lean = 0.42, h = 0.028, d = 0.009): Geo {
  g.use(mat); for (let i = 0; i <= n; i++) { const u = uc + lerp(-half, half, i / n), k = u + (u - uc) * lean; g.quad(f.p(u - h / 2, v0, d), f.p(u + h / 2, v0, d), f.p(k + h / 2, v1, d), f.p(k - h / 2, v1, d)); } return g;
}
/** Festoon between two ribbons: leaves and fruit along a hanging curve, thickest in the middle. r = half its height there. About 36 triangles a lump. */
export function swag(g: Geo, f: Face, u0: number, u1: number, v: number, drop: number, r: number, d: number, n = 11): Geo {
  for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, k = 0.42 + 0.58 * Math.sin(Math.PI * t), w = (u1 - u0) / n; g.ellipsoid(f.p(lerp(u0, u1, t), v - drop * 4 * t * (1 - t) + (i % 2 ? r : -r) * 0.12, d + r * k * 0.2), [w * 0.8, r * k, r * k * 0.62], 6, 4); }
  for (const u of [u0, u1]) { g.ellipsoid(f.p(u, v + r * 0.2, d + r * 0.2), [r * 0.72, r * 0.72, r * 0.5], 6, 4); g.quad2(f.p(u - r * 0.5, v - drop * 1.25, d + r * 0.22), f.p(u + r * 0.5, v - drop * 1.1, d + r * 0.22), f.p(u + r * 0.22, v, d + r * 0.3), f.p(u - r * 0.22, v, d + r * 0.3)); } return g;
}
/** Oval shield in a moulded frame, w wide and h high. */
export function oval(g: Geo, f: Face, uc: number, vc: number, w: number, h: number, d: number, n = 18): Geo {
  const ring = (k: number): V2[] => Array.from({ length: n }, (_, i): V2 => [uc + Math.cos((i / n) * TAU) * w * 0.5 * k, vc + Math.sin((i / n) * TAU) * h * 0.5 * k]), t = Math.min(w, h); boss(g, f, ring(1), 0, d + t * 0.13, [ring(0.8)]); boss(g, f, ring(0.8), 0, d + t * 0.02); g.ellipsoid(f.p(uc, vc, d + t * 0.02), [w * 0.32, h * 0.32, t * 0.09], 12, 6); return g;
}
