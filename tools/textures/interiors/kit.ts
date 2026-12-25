/** Furniture, lamps, plants and small dressing for the rooms. Everything stands on y = 0 with its front towards +Z. */
import { Geo, v3, type V2, type V3 } from '../../../src/core/geo.ts';
import type { Rect, Room, Spec } from './scene.ts';

const TAU = Math.PI * 2;
type M = number;

// ---------------------------------------------------------------- shapes

/** Box with generously rounded edges and an optional pillowy bulge: cushions, mattresses, upholstery. */
export function soft(g: Geo, cx: number, cy: number, cz: number, sx: number, sy: number, sz: number, r = 0.04, puff = 0, n = 8): void {
  const h: V3 = [sx / 2, sy / 2, sz / 2]; r = Math.min(r, h[0] * 0.98, h[1] * 0.98, h[2] * 0.98);
  const warp = (t: number, half: number): number => { // more points where the edge is round
    const q = (r / half) * 0.5, k = t * n, e = 2; if (n < 5) return t;
    if (k <= e) return (k / e) * q; if (k >= n - e) return 1 - ((n - k) / e) * q; return q + ((k - e) / (n - 2 * e)) * (1 - 2 * q);
  };
  const pt = (x: number, y: number, z: number): V3 => {
    const p: V3 = [x, y, z], q = p.map((v, i) => Math.max(-(h[i]! - r), Math.min(h[i]! - r, v))) as V3, d = v3.sub(p, q), l = v3.len(d), m = l > 1e-9 ? v3.scale(d, 1 / l) : ([0, 0, 0] as V3);
    const u = 1 - (x / h[0]) ** 2, v = 1 - (y / h[1]) ** 2, w = 1 - (z / h[2]) ** 2, b = puff * (Math.abs(m[0]) * v * w + Math.abs(m[1]) * u * w + Math.abs(m[2]) * u * v);
    return [cx + q[0] + m[0] * (r + b), cy + q[1] + m[1] * (r + b), cz + q[2] + m[2] * (r + b)];
  };
  const face = (f: (u: number, v: number) => V3, a: number, b: number, ha: number, hb: number) => g.surface(n, n, (u, v) => f(warp(u, ha) * 2 - 1, warp(v, hb) * 2 - 1), { uv: (u, v) => [u * a, v * b] });
  face((u, v) => pt(u * h[0], v * h[1], h[2]), sx, sy, h[0], h[1]); face((u, v) => pt(-u * h[0], v * h[1], -h[2]), sx, sy, h[0], h[1]);
  face((u, v) => pt(h[0], v * h[1], -u * h[2]), sz, sy, h[2], h[1]); face((u, v) => pt(-h[0], v * h[1], u * h[2]), sz, sy, h[2], h[1]);
  face((u, v) => pt(u * h[0], h[1], -v * h[2]), sx, sz, h[0], h[2]); face((u, v) => pt(u * h[0], -h[1], v * h[2]), sx, sz, h[0], h[2]);
}
/** Scatter cushion standing on its edge, facing +Z. */
export function pillow(g: Geo, cx: number, cy: number, cz: number, w: number, h: number, t: number, n = 10): void {
  const f = (s: number) => (u: number, v: number): V3 => {
    const x = u * 2 - 1, y = v * 2 - 1, b = Math.pow(Math.max(0, 1 - x ** 4), 0.6) * Math.pow(Math.max(0, 1 - y ** 4), 0.6), k = 1 - 0.07 * (1 - x * x) * Math.abs(y) - 0, l = 1 - 0.07 * (1 - y * y) * Math.abs(x);
    return [cx + (s * x * w * l) / 2, cy + (y * h * k) / 2, cz + (s * b * t) / 2];
  };
  const uv = (u: number, v: number): V2 => [u * w, v * h];
  g.surface(n, n, f(1), { uv }); g.surface(n, n, f(-1), { uv });
}
export const rod = (g: Geo, a: V3, b: V3, r: number, segs = 8) => { g.cylinder(a, b, r, r, segs, true); };
/** Smooth tube through control points. */
export function bent(g: Geo, pts: V3[], r: number | ((t: number) => number), segs = 8, sub = 6): void {
  const out: V3[] = [], n = pts.length, P = (i: number) => pts[Math.max(0, Math.min(n - 1, i))]!;
  for (let i = 0; i < n - 1; i++) for (let k = 0; k < sub; k++) {
    const t = k / sub, a = P(i - 1), b = P(i), c = P(i + 1), d = P(i + 2);
    out.push([0, 1, 2].map((q) => 0.5 * (2 * b[q]! + (c[q]! - a[q]!) * t + (2 * a[q]! - 5 * b[q]! + 4 * c[q]! - d[q]!) * t * t + (3 * b[q]! - a[q]! - 3 * c[q]! + d[q]!) * t ** 3)) as V3);
  }
  out.push(P(n - 1)); g.tube(out, r, segs);
}
/** Turned object on the vertical axis at (x, z). */
export const turn = (g: Geo, x: number, y: number, z: number, prof: V2[], segs = 16) => { g.lathe(x, z, prof.map(([r, h]) => [r, y + h] as V2), segs); };
/** Vertical picture / screen facing +Z with uv 0..1. */
export const card = (g: Geo, cx: number, cy: number, z: number, w: number, h: number) => { g.quad([cx - w / 2, cy - h / 2, z], [cx + w / 2, cy - h / 2, z], [cx + w / 2, cy + h / 2, z], [cx - w / 2, cy + h / 2, z], [[0, 0], [1, 0], [1, 1], [0, 1]]); };
/** Horizontal picture facing up; the top of the picture points to −Z. */
export const mat = (g: Geo, cx: number, y: number, cz: number, w: number, d: number) => { g.quad([cx - w / 2, y, cz + d / 2], [cx + w / 2, y, cz + d / 2], [cx + w / 2, y, cz - d / 2], [cx - w / 2, y, cz - d / 2], [[0, 0], [1, 0], [1, 1], [0, 1]]); };
const sub = (r: Rect, cols: number, rows: number, i: number): [V2, V2, V2, V2] => { const c = i % cols, q = Math.floor(i / cols) % rows, a = c / cols, b = 1 - (q + 1) / rows, e = 0.012; void r; return [[a + e / cols, b + e / rows], [a + (1 - e) / cols, b + e / rows], [a + (1 - e) / cols, b + (1 - e) / rows], [a + e / cols, b + (1 - e) / rows]]; };
/** Carton whose front shows cell `i` of a sheet of printed designs; the other sides use `side`. */
export function carton(g: Geo, sheet: { rect: Rect; cols: number; rows: number; front: M; }, side: M, i: number, cx: number, y: number, cz: number, w: number, h: number, d: number): void {
  const t = sub(sheet.rect, sheet.cols, sheet.rows, i), x0 = cx - w / 2, x1 = cx + w / 2, z1 = cz + d / 2;
  g.use(side).box(cx, y + h / 2, cz, w, h, d, 'Zy'); g.use(sheet.front).quad([x0, y, z1], [x1, y, z1], [x1, y + h, z1], [x0, y + h, z1], t);
}
/** Tin or jar: printed wrap on the visible half, plain lid. */
export function tin(g: Geo, sheet: { rect: Rect; cols: number; rows: number; front: M }, lid: M, i: number, cx: number, y: number, cz: number, r: number, h: number, segs = 12): void {
  const t = sub(sheet.rect, sheet.cols, sheet.rows, i), [a, , c] = t; g.use(sheet.front);
  g.surface(segs, 1, (u, v) => { const k = -Math.PI * 0.62 + u * Math.PI * 1.24; return [cx + Math.sin(k) * r, y + v * h, cz + Math.cos(k) * r]; }, { uv: (u, v) => [a![0] + (c![0] - a![0]) * u, a![1] + (c![1] - a![1]) * v] });
  g.use(lid).cylinder([cx, y + h, cz], [cx, y + h + 0.006, cz], r * 0.97, r * 0.95, segs, 'top');
}

// ---------------------------------------------------------------- common materials

export function common(R: Room) {
  const m = (s: Spec) => R.mat(s);
  return {
    white: m({ c: '#e4e1da', r: 0.5 }), black: m({ c: '#17171a', r: 0.45 }), blackMatte: m({ c: '#1c1c1e', r: 0.85 }), charcoal: m({ c: '#35363a', r: 0.7 }),
    chrome: m({ c: '#d6d8da', m: 1, r: 0.14 }), steel: m({ c: '#b9bbbd', m: 1, r: 0.3 }), brass: m({ c: '#c9a24f', m: 1, r: 0.24 }), bronze: m({ c: '#6d5238', m: 1, r: 0.38 }), darkMetal: m({ c: '#2a2a2c', m: 0.6, r: 0.42 }),
    glass: m({ c: '#f3f8f6', glass: true }), porcelain: m({ c: '#ebe8e1', r: 0.18 }), soil: m({ c: '#2c2119', r: 1 }), paper: m({ c: '#ece7dc', r: 0.85 }), rubber: m({ c: '#101012', r: 0.8 }), terracotta: m({ c: '#a9653f', r: 0.85 }), cork: m({ c: '#b08a5c', r: 0.9 }),
  };
}
export type Common = ReturnType<typeof common>;

// ---------------------------------------------------------------- lamps

/** Recessed ceiling spot: a trim ring and a disc that throws a soft-edged cone. */
export function downlight(R: Room, x: number, z: number, o: { lm?: number; k?: number; r?: number; beam?: [number, number]; y?: number; trim?: M } = {}): void {
  const { lm = 900, k = 3000, r = 0.05, beam = [24, 48], y = R.h } = o, g = R.g;
  g.use(o.trim ?? R.mat({ c: '#dcd9d2', r: 0.5 }));
  g.lathe(x, z, [[r + 0.022, y - 0.001], [r + 0.022, y - 0.006], [r, y - 0.008], [r, y - 0.002]].reverse() as V2[], 20);
  g.use(R.mat({ c: '#000000', glow: R.lumens(lm, Math.PI * r * r, k, beam), beam, lamp: true })); g.disc([x, y - 0.0025, z], [0, -1, 0], r, 16);
}
/** Track head: a small can aimed along `dir`. */
export function spot(R: Room, p: V3, dir: V3, o: { lm?: number; k?: number; r?: number; beam?: [number, number]; body?: M } = {}): void {
  const { lm = 1100, k = 3000, r = 0.034, beam = [12, 26] } = o, g = R.g, d = v3.norm(dir), a = v3.add(p, v3.scale(d, -0.05)), b = v3.add(p, v3.scale(d, 0.1));
  g.use(o.body ?? R.mat({ c: '#1b1b1d', r: 0.5 })); g.cylinder(a, b, r + 0.006, r + 0.008, 14, 'bottom'); rod(g, [p[0], p[1] + 0.09, p[2]], p, 0.008, 6);
  g.use(R.mat({ c: '#000000', glow: R.lumens(lm, Math.PI * r * r, k, beam), beam, lamp: true })); g.disc(v3.add(p, v3.scale(d, 0.092)), d, r, 14);
}
export function track(R: Room, a: V3, b: V3, mat: M): void { R.g.use(mat).box((a[0] + b[0]) / 2, a[1], (a[2] + b[2]) / 2, Math.abs(a[0] - b[0]) + 0.035, 0.03, Math.abs(a[2] - b[2]) + 0.035); }
/** Metal dome or cone pendant, light only below. `prof` is the outer skin from the rim up. */
export function pendant(R: Room, x: number, y: number, z: number, o: { r?: number; h?: number; k?: number; lm?: number; outer?: M; inner?: M; shape?: 'dome' | 'cone' | 'bell'; cord?: M } = {}): void {
  const { r = 0.18, h = 0.2, k = 2800, lm = 800, shape = 'dome' } = o, g = R.g, C = { cord: o.cord ?? R.mat({ c: '#141414', r: 0.7 }) };
  const prof: V2[] = shape === 'cone' ? [[r, 0], [r * 0.24, h * 0.86], [r * 0.2, h]] : shape === 'bell' ? [[r, 0], [r * 0.93, h * 0.16], [r * 0.6, h * 0.5], [r * 0.34, h * 0.76], [r * 0.2, h]] : [0, 0.17, 0.34, 0.5, 0.66, 0.82, 0.95].map((t) => [r * Math.cos(t * Math.PI * 0.5), h * Math.sin(t * Math.PI * 0.5)] as V2);
  g.use(o.outer ?? R.mat({ c: '#1d1d1f', r: 0.35 })); turn(g, x, y, z, prof, 28); turn(g, x, y + h * 0.95, z, [[r * 0.2, 0], [0.024, 0.02], [0.02, 0.07], [0, 0.075]], 14);
  g.use(o.inner ?? R.mat({ c: '#e9e4d8', r: 0.5 })); turn(g, x, y, z, prof.map(([a, b]) => [Math.max(0, a - 0.004), b - 0.002] as V2).reverse(), 28);
  g.use(R.mat({ c: '#000000', glow: R.lumens(lm, 4 * Math.PI * 0.038 ** 2, k), lamp: true })); g.ellipsoid([x, y + h * 0.42, z], [0.038, 0.045, 0.038], 12, 8);
  g.use(C.cord); rod(g, [x, y + h, z], [x, R.h, z], 0.004, 5); g.cylinder([x, R.h - 0.02, z], [x, R.h - 0.001, z], 0.05, 0.05, 14, 'bottom');
}
/** Opal glass ball. */
export function globe(R: Room, x: number, y: number, z: number, o: { r?: number; k?: number; lm?: number; cord?: M | false; cap?: M } = {}): void {
  const { r = 0.12, k = 2800, lm = 700 } = o, g = R.g;
  g.use(R.mat({ c: '#000000', glow: R.lumens(lm, 4 * Math.PI * r * r, k), lamp: true })); g.ellipsoid([x, y, z], [r, r, r], 20, 14);
  if (o.cord !== false) { const c = o.cord ?? R.mat({ c: '#b98e45', m: 1, r: 0.3 }); g.use(o.cap ?? c); g.cylinder([x, y + r * 0.9, z], [x, y + r * 1.2, z], r * 0.4, r * 0.3, 14); g.use(c); rod(g, [x, y + r, z], [x, R.h, z], 0.006, 6); g.cylinder([x, R.h - 0.025, z], [x, R.h - 0.001, z], 0.055, 0.055, 16, 'bottom'); }
}
/** Bare filament bulb in amber glass. */
export function bulb(R: Room, x: number, y: number, z: number, o: { lm?: number; k?: number; to?: number; r?: number } = {}): void {
  const { lm = 220, k = 2200, r = 0.042 } = o, g = R.g; g.use(R.mat({ c: '#000000', glow: R.lumens(lm, 4 * Math.PI * r * r * 0.8, k), lamp: true }));
  g.lathe(x, z, [[0, y - r * 1.2], [r * 0.6, y - r], [r, y - r * 0.2], [r * 0.85, y + r * 0.6], [r * 0.4, y + r * 1.5]], 12); g.use(R.mat({ c: '#2a2119', r: 0.5 })); g.cylinder([x, y + r * 1.4, z], [x, y + r * 2.6, z], 0.018, 0.016, 10); if (o.to !== undefined) rod(g, [x, y + r * 2.4, z], [x, o.to, z], 0.0035, 5);
}
/** Fabric drum or empire shade, lit from inside; returns nothing, draws shade + bulb only. */
export function shade(R: Room, x: number, y: number, z: number, r0: number, r1: number, h: number, o: { k?: number; lm?: number; c?: string; trans?: number } = {}): void {
  const { k = 2700, lm = 700, c = '#efe3cc', trans = 0.42 } = o, g = R.g; g.use(R.mat({ c, r: 0.9, trans }));
  g.surface(28, 1, (u, v) => { const a = u * TAU, r = r0 + (r1 - r0) * v; return [x + Math.sin(a) * r, y + v * h, z + Math.cos(a) * r]; }, { uv: (u, v) => [u * TAU * r0, v * h] });
  g.use(R.mat({ c: '#c9b48c', r: 0.6 })); for (const [rr, yy] of [[r0, y], [r1, y + h]] as const) g.lathe(x, z, [[rr + 0.002, yy - 0.004], [rr + 0.003, yy + 0.004]], 28);
  g.use(R.mat({ c: '#000000', glow: R.lumens(lm, 4 * Math.PI * 0.035 ** 2, k), lamp: true })); g.ellipsoid([x, y + h * 0.45, z], [0.035, 0.045, 0.035], 10, 7);
}
export function tableLamp(R: Room, o: { h?: number; base?: M; shadeR?: number; shadeH?: number; k?: number; lm?: number; c?: string; body?: 'ball' | 'stick' | 'jug' } = {}): void {
  const { h = 0.5, shadeR = 0.16, shadeH = 0.2, body = 'jug' } = o, g = R.g, b = o.base ?? R.mat({ c: '#c9c1b2', r: 0.35 }), top = h - shadeH;
  g.use(b);
  if (body === 'stick') { turn(g, 0, 0, 0, [[0.075, 0], [0.075, 0.012], [0.02, 0.022], [0.008, 0.03], [0.008, top + 0.03]], 18); } else if (body === 'ball') turn(g, 0, 0, 0, [[0.05, 0], [0.05, 0.015], ...[0, 0.2, 0.4, 0.6, 0.8, 1].map((t) => [0.02 + 0.075 * Math.sin(Math.PI * (0.12 + t * 0.8)), 0.015 + t * (top - 0.05)] as V2), [0.01, top], [0.01, top + 0.04]], 22);
  else turn(g, 0, 0, 0, [[0.05, 0], [0.068, 0.02], [0.088, top * 0.35], [0.075, top * 0.62], [0.03, top * 0.86], [0.022, top * 0.94], [0.01, top], [0.01, top + 0.04]], 22);
  shade(R, 0, top, 0, shadeR, shadeR * 0.82, shadeH, o);
}
export function floorLamp(R: Room, o: { h?: number; k?: number; lm?: number; metal?: M; c?: string; arc?: boolean } = {}): void {
  const { h = 1.55 } = o, g = R.g, m = o.metal ?? R.mat({ c: '#b08a49', m: 1, r: 0.32 }); g.use(m);
  if (o.arc) { g.cylinder([0, 0, 0], [0, 0.03, 0], 0.16, 0.16, 24); bent(g, [[0, 0.03, 0], [0, h * 0.75, 0], [0.18, h * 1.12, 0], [0.6, h * 1.16, 0], [0.95, h * 0.98, 0]], 0.011, 8); pendantHead(R, 0.95, h * 0.86, 0, 0.17, o); return; }
  turn(g, 0, 0, 0, [[0.14, 0], [0.14, 0.018], [0.02, 0.03], [0.01, 0.04], [0.01, h - 0.14]], 22); shade(R, 0, h - 0.24, 0, 0.2, 0.16, 0.26, o);
}
/** Dome head without cord. */
function pendantHead(R: Room, x: number, y: number, z: number, r: number, o: { k?: number; lm?: number; metal?: M }): void {
  const g = R.g, prof: V2[] = [0, 0.2, 0.4, 0.6, 0.8, 0.96].map((t) => [r * Math.cos(t * Math.PI * 0.5), r * 0.8 * Math.sin(t * Math.PI * 0.5)] as V2);
  g.use(o.metal ?? R.mat({ c: '#b08a49', m: 1, r: 0.3 })); turn(g, x, y, z, prof, 24); g.use(R.mat({ c: '#ece6d8', r: 0.5 })); turn(g, x, y, z, prof.map(([a, b]) => [Math.max(0, a - 0.004), b - 0.002] as V2).reverse(), 24);
  g.use(R.mat({ c: '#000000', glow: R.lumens(o.lm ?? 700, 4 * Math.PI * 0.04 ** 2, o.k ?? 2700), lamp: true })); g.ellipsoid([x, y + r * 0.35, z], [0.04, 0.04, 0.04], 10, 8);
}
/** Straight LED profile: housing plus a glowing strip on the chosen side. */
export function led(R: Room, a: V3, b: V3, o: { w?: number; lm?: number; k?: number; n?: V3; house?: M } = {}): void {
  const { w = 0.02, lm = 900, k = 3000, n = [0, -1, 0] } = o, g = R.g, d = v3.sub(b, a), L = v3.len(d), t = v3.scale(d, 1 / L), s = v3.scale(v3.cross(n, t), w / 2);
  g.use(R.mat({ c: '#000000', glow: R.lumens(lm * L, w * L, k), lamp: true })); g.quad(v3.sub(a, s), v3.add(a, s), v3.add(b, s), v3.sub(b, s));
  const q = g.nrm.slice(-3) as unknown as V3; if (v3.dot(q, n) < 0) { g.idx = g.idx.slice(0, -6); const i = g.vertexCount - 4; g.tri(i, i + 2, i + 1).tri(i, i + 3, i + 2); for (let j = 0; j < 4; j++) for (let c = 0; c < 3; c++) g.nrm[(i + j) * 3 + c]! *= -1; }
  if (o.house !== undefined) { const c = v3.sub(v3.lerp(a, b, 0.5), v3.scale(n, 0.022)); g.use(o.house).box(c[0], c[1], c[2], Math.abs(d[0]) + (Math.abs(t[0]) > 0.5 ? 0.01 : Math.abs(n[0]) > 0.5 ? 0.04 : w + 0.012), Math.abs(d[1]) + (Math.abs(t[1]) > 0.5 ? 0.01 : Math.abs(n[1]) > 0.5 ? 0.04 : w + 0.012), Math.abs(d[2]) + (Math.abs(t[2]) > 0.5 ? 0.01 : Math.abs(n[2]) > 0.5 ? 0.04 : w + 0.012)); }
}
/** Hanging linear luminaire. */
export function linear(R: Room, cx: number, y: number, cz: number, len: number, along: 'x' | 'z', o: { lm?: number; k?: number; w?: number; h?: number; body?: M; up?: number; hung?: boolean } = {}): void {
  const { lm = 3200, k = 4000, w = 0.07, h = 0.08, up = 0 } = o, g = R.g, sx = along === 'x' ? len : w, sz = along === 'x' ? w : len; g.use(o.body ?? R.mat({ c: '#d9d9d6', r: 0.4 })).box(cx, y + h / 2, cz, sx, h, sz);
  const ex = sx - 0.012, ez = sz - 0.012, q = (yy: number, dn: boolean, f: number) => { g.use(R.mat({ c: '#000000', glow: R.lumens(f, ex * ez, k), lamp: true })); if (dn) g.quad([cx - ex / 2, yy, cz - ez / 2], [cx + ex / 2, yy, cz - ez / 2], [cx + ex / 2, yy, cz + ez / 2], [cx - ex / 2, yy, cz + ez / 2]); else g.quad([cx - ex / 2, yy, cz + ez / 2], [cx + ex / 2, yy, cz + ez / 2], [cx + ex / 2, yy, cz - ez / 2], [cx - ex / 2, yy, cz - ez / 2]); };
  q(y - 0.002, true, lm); if (up > 0) q(y + h + 0.002, false, up);
  if (o.hung !== false) { g.use(R.mat({ c: '#8a8a8a', r: 0.4 })); for (const s of [-0.4, 0.4]) rod(g, [cx + (along === 'x' ? s * len : 0), y + h, cz + (along === 'z' ? s * len : 0)], [cx + (along === 'x' ? s * len : 0), R.h, cz + (along === 'z' ? s * len : 0)], 0.0025, 4); }
}
/** Lay-in ceiling panel. */
export function panelLight(R: Room, cx: number, cz: number, w: number, d: number, o: { lm?: number; k?: number; frame?: M } = {}): void {
  const y = R.h - 0.004, g = R.g; g.use(R.mat({ c: '#000000', glow: R.lumens(o.lm ?? 3600, w * d, o.k ?? 4000), lamp: true })).quad([cx - w / 2, y, cz - d / 2], [cx + w / 2, y, cz - d / 2], [cx + w / 2, y, cz + d / 2], [cx - w / 2, y, cz + d / 2]);
  g.use(o.frame ?? R.mat({ c: '#d8d8d4', r: 0.5 })); for (const s of [-1, 1]) { g.box(cx + (s * w) / 2, y, cz, 0.022, 0.007, d + 0.022); g.box(cx, y, cz + (s * d) / 2, w, 0.007, 0.022); }
}
export function sconce(R: Room, o: { k?: number; lm?: number; metal?: M; kind?: 'updown' | 'globe' | 'shade' } = {}): void { // on a wall via onWall
  const g = R.g, m = o.metal ?? R.mat({ c: '#b98e45', m: 1, r: 0.3 }), k = o.k ?? 2700; g.use(m);
  if (o.kind === 'updown') { g.cylinder([0, -0.11, 0.07], [0, 0.11, 0.07], 0.045, 0.045, 18, false); g.box(0, 0, 0.015, 0.05, 0.1, 0.03); for (const s of [1, -1]) { g.use(R.mat({ c: '#000000', glow: R.lumens(o.lm ?? 300, Math.PI * 0.04 ** 2, k, [22, 46]), beam: [22, 46], lamp: true })); g.disc([0, s * 0.105, 0.07], [0, s, 0], 0.04, 14); } return; }
  g.cylinder([0, 0, 0], [0, 0, 0.015], 0.05, 0.05, 18); bent(g, [[0, 0, 0.015], [0, 0.0, 0.08], [0, 0.04, 0.12], [0, 0.09, 0.12]], 0.007, 7);
  if (o.kind === 'shade') shade(R, 0, 0.07, 0.12, 0.075, 0.05, 0.12, { k, lm: o.lm ?? 250 }); else { g.use(R.mat({ c: '#000000', glow: R.lumens(o.lm ?? 260, 4 * Math.PI * 0.06 ** 2, k), lamp: true })); g.ellipsoid([0, 0.15, 0.12], [0.06, 0.06, 0.06], 14, 10); }
}

// ---------------------------------------------------------------- tables and seats

export function roundTable(g: Geo, top: M, leg: M, o: { r?: number; h?: number; t?: number; foot?: 'disc' | 'cross' | 'legs' } = {}): void {
  const { r = 0.34, h = 0.74, t = 0.028, foot = 'disc' } = o; g.use(top); turn(g, 0, h - t, 0, [[0, 0], [r - 0.008, 0], [r - 0.008, 0], [r, 0.008], [r, t - 0.006], [r - 0.006, t], [r - 0.006, t], [0, t]], 36);
  g.use(leg); if (foot === 'legs') { for (let i = 0; i < 4; i++) { const a = Math.PI / 4 + (i * TAU) / 4; g.cylinder([Math.cos(a) * r * 0.9, 0, Math.sin(a) * r * 0.9], [Math.cos(a) * r * 0.6, h - t, Math.sin(a) * r * 0.6], 0.012, 0.018, 10); } return; }
  g.cylinder([0, 0.02, 0], [0, h - t, 0], 0.028, 0.028, 14, false); turn(g, 0, h - t - 0.02, 0, [[0.03, 0], [0.09, 0.018], [0.09, 0.02]], 16);
  if (foot === 'disc') turn(g, 0, 0, 0, [[r * 0.62, 0], [r * 0.62, 0.008], [r * 0.5, 0.016], [0.05, 0.024], [0.03, 0.05]], 28); else for (let i = 0; i < 4; i++) { const a = (i * TAU) / 4 + Math.PI / 4; bent(g, [[Math.cos(a) * 0.02, 0.09, Math.sin(a) * 0.02], [Math.cos(a) * r * 0.4, 0.06, Math.sin(a) * r * 0.4], [Math.cos(a) * r * 0.75, 0.015, Math.sin(a) * r * 0.75]], 0.017, 8, 4); }
}
export function boxTable(g: Geo, top: M, leg: M, w: number, d: number, o: { h?: number; t?: number; leg?: number; inset?: number; apron?: boolean; taper?: boolean } = {}): void {
  const { h = 0.74, t = 0.032, leg: l = 0.045, inset = 0.05 } = o; g.use(top).bevelBox(0, h - t / 2, 0, w, t, d, 0.005); g.use(leg); const x = w / 2 - inset - l / 2, z = d / 2 - inset - l / 2;
  for (const a of [-1, 1]) for (const b of [-1, 1]) if (o.taper) g.cylinder([a * (x + 0.03), 0, b * (z + 0.03)], [a * x, h - t, b * z], l * 0.3, l * 0.55, 10); else g.bevelBox(a * x, (h - t) / 2, b * z, l, h - t, l, 0.004);
  if (o.apron) { g.box(0, h - t - 0.035, z, x * 2, 0.07, 0.018); g.box(0, h - t - 0.035, -z, x * 2, 0.07, 0.018); g.box(x, h - t - 0.035, 0, 0.018, 0.07, z * 2); g.box(-x, h - t - 0.035, 0, 0.018, 0.07, z * 2); }
}
/** Bentwood café chair. */
export function bentwood(g: Geo, wood: M, seat: M): void {
  const y = 0.455; g.use(seat); turn(g, 0, y, 0, [[0, 0], [0.19, 0], [0.2, 0.012], [0.195, 0.026], [0.17, 0.03], [0, 0.026]], 26); g.use(wood); turn(g, 0, y - 0.03, 0, [[0.185, 0], [0.205, 0], [0.205, 0.034], [0.185, 0.034]], 26);
  for (const s of [-1, 1]) { g.cylinder([s * 0.2, 0, 0.2], [s * 0.15, y, 0.13], 0.012, 0.016, 9); bent(g, [[s * 0.21, 0, -0.23], [s * 0.17, y - 0.05, -0.16], [s * 0.185, 0.7, -0.21], [s * 0.13, 0.86, -0.245], [0, 0.9, -0.255]], 0.0135, 8, 6); bent(g, [[s * 0.1, y, -0.17], [s * 0.115, 0.66, -0.205], [s * 0.07, 0.78, -0.232], [0, 0.805, -0.236]], 0.009, 7, 5); }
  const ring: V3[] = []; for (let i = 0; i <= 20; i++) { const a = (i / 20) * TAU; ring.push([Math.cos(a) * 0.165, 0.22, Math.sin(a) * 0.165]); } g.tube(ring, 0.008, 6, false);
}
/** Moulded shell on four splayed legs. */
export function shellChair(g: Geo, shell: M, leg: M, o: { arms?: boolean } = {}): void {
  const f = (u: number, v: number): V3 => { // v: front edge → seat → back top
    const x = (u - 0.5) * 2, s = v < 0.5 ? v * 2 : 1, b = v < 0.5 ? 0 : (v - 0.5) * 2, w = (0.235 - 0.03 * (1 - s) + (o.arms ? 0.05 : 0) * Math.sin(Math.PI * Math.min(1, v * 1.2))) * (1 - 0.22 * b * b);
    const bend = b * 1.42, z = 0.21 - 0.36 * s - 0.1 * Math.sin(bend) * 0.9 - 0.05 * b, y = 0.44 - 0.025 * Math.sin(s * Math.PI) + 0.4 * b * (0.35 + 0.65 * b) + 0.0; const lift = x * x * (0.03 + 0.05 * Math.sin(Math.PI * Math.min(1, v * 1.4)));
    return [x * w, y + lift * (1 - b * 0.8), z + x * x * 0.05 * b];
  };
  g.use(shell); g.surface(12, 18, (u, v) => f(u, v), { flip: false }); g.surface(12, 18, (u, v) => { const p = f(1 - u, v); return [p[0], p[1] - 0.008, p[2] - (v > 0.5 ? 0.008 : 0)]; });
  g.use(leg); for (const a of [-1, 1]) for (const b of [-1, 1]) g.cylinder([a * 0.22, 0, b * 0.21 - 0.02], [a * 0.12, 0.42, b * 0.09 - 0.02], 0.011, 0.015, 9); rod(g, [-0.17, 0.24, 0.12], [0.17, 0.24, -0.16], 0.004, 5); rod(g, [0.17, 0.24, 0.12], [-0.17, 0.24, -0.16], 0.004, 5);
}
/** Upholstered dining chair with a gently curved back. */
export function dining(g: Geo, cloth: M, leg: M, o: { w?: number; back?: number } = {}): void {
  const w = o.w ?? 0.48, top = o.back ?? 0.84; g.use(cloth); soft(g, 0, 0.43, 0.01, w, 0.1, 0.46, 0.04, 0.012);
  const f = (s: number) => (u: number, v: number): V3 => { const x = (u - 0.5) * 2, e = Math.sqrt(Math.max(0, 1 - Math.pow(Math.abs(x), 6))) * Math.sqrt(Math.max(0, 1 - Math.pow(Math.abs(v * 2 - 1), 8))); return [s * x * w * 0.49, 0.44 + v * (top - 0.44), -0.2 - 0.07 * v + 0.045 * x * x + s * 0.03 * (0.25 + 0.75 * e)]; };
  g.surface(10, 10, f(1), { uv: (u, v) => [u * w, v * 0.4] }); g.surface(10, 10, f(-1), { uv: (u, v) => [u * w, v * 0.4] });
  g.use(leg); for (const a of [-1, 1]) { g.cylinder([a * w * 0.46, 0, 0.21], [a * w * 0.4, 0.39, 0.17], 0.011, 0.018, 9); g.cylinder([a * w * 0.46, 0, -0.27], [a * w * 0.4, 0.39, -0.18], 0.011, 0.018, 9); }
}
export function stool(g: Geo, seat: M, leg: M, o: { h?: number; r?: number; back?: boolean; pad?: boolean } = {}): void {
  const { h = 0.75, r = 0.17 } = o; g.use(seat); turn(g, 0, h - 0.045, 0, [[0, 0], [r * 0.94, 0], [r, 0.012], [r, 0.032], [r * 0.94, 0.045], [r * 0.6, o.pad ? 0.055 : 0.043], [0, o.pad ? 0.058 : 0.04]], 24); g.use(leg);
  const at = (t: number, i: number): V3 => { const a = Math.PI / 4 + (i * TAU) / 4, q = r * (1.18 - 0.42 * t); return [Math.cos(a) * q, t * (h - 0.045), Math.sin(a) * q]; };
  for (let i = 0; i < 4; i++) { g.cylinder(at(0, i), at(1, i), 0.011, 0.013, 8); rod(g, at(0.34, i), at(0.34, i + 1), 0.007, 6); }
  if (o.back) bent(g, [[-r, h - 0.02, 0], [-r * 1.02, h + 0.17, -r * 0.45], [0, h + 0.24, -r * 1.05], [r * 1.02, h + 0.17, -r * 0.45], [r, h - 0.02, 0]], 0.011, 8, 7);
}
/** Mesh-back task chair on a five-star base. */
export function officeChair(g: Geo, seat: M, mesh: M, frame: M, metal: M, o: { head?: boolean } = {}): void {
  g.use(metal); for (let i = 0; i < 5; i++) { const a = (i * TAU) / 5 + 0.3, c = Math.cos(a), s = Math.sin(a); g.cylinder([c * 0.03, 0.12, s * 0.03], [c * 0.3, 0.075, s * 0.3], 0.024, 0.014, 8); g.use(frame).cylinder([c * 0.3 - s * 0.02, 0.028, s * 0.3 + c * 0.02], [c * 0.3 + s * 0.02, 0.028, s * 0.3 - c * 0.02], 0.028, 0.028, 10); g.use(metal); }
  g.cylinder([0, 0.1, 0], [0, 0.42, 0], 0.026, 0.02, 12); g.use(frame).box(0, 0.42, -0.02, 0.2, 0.04, 0.3); g.use(seat); soft(g, 0, 0.475, 0.0, 0.5, 0.085, 0.48, 0.042, 0.012);
  const f = (s: number) => (u: number, v: number): V3 => { const x = (u - 0.5) * 2, w = 0.225 * (0.92 + 0.12 * Math.sin(v * Math.PI)) * Math.pow(1 - Math.pow(Math.abs(v * 2 - 1), 10), 0.4); return [s * x * w, 0.56 + v * 0.52, -0.25 - 0.08 * Math.sin(v * 2.2) + 0.03 * v + 0.06 * x * x + s * 0.006]; };
  g.use(mesh); g.surface(10, 12, f(1), { uv: (u, v) => [u * 0.45, v * 0.5] }); g.surface(10, 12, f(-1), { uv: (u, v) => [u * 0.45, v * 0.5] });
  g.use(frame); bent(g, [[0, 0.42, -0.12], [0, 0.45, -0.27], [0, 0.62, -0.335], [0, 0.85, -0.34]], 0.022, 8, 5); for (const s of [-1, 1]) { bent(g, [[s * 0.17, 0.42, 0], [s * 0.29, 0.43, -0.02], [s * 0.3, 0.55, -0.02], [s * 0.3, 0.65, -0.02]], 0.014, 7, 4); soft(g, s * 0.3, 0.665, 0.02, 0.08, 0.03, 0.25, 0.014, 0, 4); }
  if (o.head) { g.use(mesh); soft(g, 0, 1.2, -0.27, 0.28, 0.15, 0.05, 0.024, 0.01, 6); g.use(frame); rod(g, [0, 1.05, -0.33], [0, 1.18, -0.29], 0.01); }
}
/** Deep leather chair with a high padded back. */
export function executive(g: Geo, hide: M, metal: M, wood: M): void {
  g.use(metal); for (let i = 0; i < 5; i++) { const a = (i * TAU) / 5 + 0.2, c = Math.cos(a), s = Math.sin(a); g.cylinder([c * 0.03, 0.12, s * 0.03], [c * 0.33, 0.07, s * 0.33], 0.028, 0.016, 8); g.ellipsoid([c * 0.33, 0.032, s * 0.33], [0.03, 0.032, 0.03], 10, 7); } g.cylinder([0, 0.1, 0], [0, 0.42, 0], 0.03, 0.025, 12);
  g.use(hide); soft(g, 0, 0.49, 0.02, 0.56, 0.14, 0.54, 0.06, 0.02); for (let i = 0; i < 4; i++) soft(g, 0, 0.66 + i * 0.155, -0.24 - i * 0.022, 0.55 - i * 0.012, 0.165, 0.12, 0.055, 0.018, 7);
  for (const s of [-1, 1]) { g.use(wood); bent(g, [[s * 0.26, 0.46, -0.16], [s * 0.33, 0.56, -0.12], [s * 0.335, 0.68, 0.02], [s * 0.33, 0.6, 0.2], [s * 0.27, 0.48, 0.16]], 0.018, 8, 5); g.use(hide); soft(g, s * 0.335, 0.7, 0.03, 0.08, 0.04, 0.27, 0.018, 0, 5); }
}
/** Tub armchair: a padded wall around a seat cushion. */
export function tub(g: Geo, cloth: M, leg: M, o: { w?: number; h?: number; seat?: M } = {}): void {
  const w = o.w ?? 0.74, h = o.h ?? 0.72, R0 = w / 2, t = 0.1, n = 26, prof = (a: number): V2[] => { const k = 0.5 + 0.5 * Math.cos(a), y = 0.52 + (h - 0.52) * Math.pow(k, 0.8); return [[R0 - 0.03, 0.2], [R0, 0.26], [R0 + 0.015, y - 0.04], [R0 - 0.02, y], [R0 - t + 0.02, y], [R0 - t - 0.012, y - 0.05], [R0 - t, 0.3]]; };
  g.use(cloth); const rows: V3[][] = [], span = 1.95; for (let j = 0; j < 7; j++) { const row: V3[] = []; for (let i = 0; i <= n; i++) { const a = -span + (2 * span * i) / n, [r, y] = prof(a)[j]!; row.push([Math.sin(a) * r, y, -Math.cos(a) * r * 0.96]); } rows.push(row); } g.loft(rows, { flip: true });
  for (const s of [-1, 1]) { const p = prof(span), a = s * span; const pts = p.map(([r, y]) => [Math.sin(a) * r, y, -Math.cos(a) * r * 0.96] as V3); for (let i = 1; i < pts.length - 1; i++) if (s > 0) g.face3(pts[0]!, pts[i]!, pts[i + 1]!); else g.face3(pts[0]!, pts[i + 1]!, pts[i]!); }
  g.use(o.seat ?? cloth); soft(g, 0, 0.38, 0.03, w - 0.17, 0.16, w - 0.12, 0.055, 0.025); g.use(cloth); g.cylinder([0, 0.2, 0], [0, 0.32, 0], R0 - 0.05, R0 - 0.05, 26); g.use(leg); for (const a of [-1, 1]) for (const b of [-1, 1]) g.cylinder([a * R0 * 0.72, 0, b * R0 * 0.68], [a * R0 * 0.6, 0.22, b * R0 * 0.56], 0.012, 0.02, 9);
}
/** Track-arm sofa. */
export function sofa(g: Geo, cloth: M, leg: M, w: number, o: { d?: number; seats?: number; h?: number; arm?: number } = {}): void {
  const d = o.d ?? 0.9, n = o.seats ?? 3, h = o.h ?? 0.78, a = o.arm ?? 0.15, iw = w - a * 2, s = iw / n; g.use(cloth); soft(g, 0, 0.24, 0, w - 0.04, 0.18, d - 0.04, 0.03, 0); soft(g, 0, (h + 0.14) / 2, -d / 2 + 0.11, w - 0.02, h - 0.14, 0.2, 0.06, 0.006);
  for (const k of [-1, 1]) soft(g, k * (w / 2 - a / 2), 0.38, 0.0, a, 0.48, d, 0.05, 0.006);
  for (let i = 0; i < n; i++) { const x = -iw / 2 + s * (i + 0.5); soft(g, x, 0.4, 0.09, s - 0.008, 0.16, d - 0.27, 0.05, 0.022); soft(g, x, 0.62, -d / 2 + 0.27, s - 0.012, 0.36, 0.17, 0.065, 0.03); }
  g.use(leg); for (const p of [-1, 1]) for (const q of [-1, 1]) g.cylinder([p * (w / 2 - 0.1), 0, q * (d / 2 - 0.09)], [p * (w / 2 - 0.1), 0.16, q * (d / 2 - 0.09)], 0.014, 0.022, 9);
}
/** Banquette: long upholstered bench with a (channelled) back, authored along x. */
export function banquette(g: Geo, hide: M, plinth: M, w: number, o: { h?: number; d?: number; channels?: number; cap?: M } = {}): void {
  const h = o.h ?? 1.05, d = o.d ?? 0.56, n = o.channels ?? Math.round(w / 0.16), s = w / n; g.use(plinth).box(0, 0.14, 0.02 - 0.03, w, 0.28, d - 0.1); g.use(hide); const seats = Math.max(1, Math.round(w / 0.65)), sw = w / seats; for (let i = 0; i < seats; i++) soft(g, -w / 2 + sw * (i + 0.5), 0.375, 0.02, sw - 0.004, 0.17, d, 0.05, 0.02, 7);
  for (let i = 0; i < n; i++) soft(g, -w / 2 + s * (i + 0.5), 0.45 + (h - 0.45) / 2, -d / 2 + 0.07, s, h - 0.45, 0.13, Math.min(s * 0.45, 0.06), 0.0, 6);
  if (o.cap !== undefined) g.use(o.cap).bevelBox(0, h + 0.02, -d / 2 + 0.06, w, 0.035, 0.16, 0.006);
}

// ---------------------------------------------------------------- crockery, bottles, food

export const cup = (g: Geo, m: M, x: number, y: number, z: number, s = 1, handle = true) => { g.use(m); turn(g, x, y, z, ([[0.022, 0], [0.028, 0.004], [0.038, 0.03], [0.041, 0.062], [0.038, 0.062], [0.034, 0.03], [0.02, 0.01], [0, 0.009]] as V2[]).map(([a, b]) => [a * s, b * s]), 16); if (handle) { const p: V3[] = [[0.036, 0.05, 0], [0.056, 0.046, 0], [0.056, 0.024, 0], [0.034, 0.018, 0]]; bent(g, p.map((q) => [x + q[0] * s, y + q[1] * s, z + q[2] * s]), 0.0038 * s, 5, 3); } };
export const plate = (g: Geo, m: M, x: number, y: number, z: number, r = 0.13) => { g.use(m); turn(g, x, y, z, [[r * 0.55, 0], [r * 0.6, 0.004], [r, 0.016], [r, 0.019], [r * 0.62, 0.008], [0, 0.007]], 26); };
export function wineGlass(g: Geo, m: M, x: number, y: number, z: number, s = 1, wine?: M): void { g.use(m); turn(g, x, y, z, ([[0.033, 0], [0.033, 0.002], [0.005, 0.006], [0.0035, 0.05], [0.004, 0.085], [0.026, 0.105], [0.038, 0.14], [0.036, 0.175], [0.031, 0.2]] as V2[]).map(([a, b]) => [a * s, b * s]), 16); if (wine !== undefined) { g.use(wine); turn(g, x, y, z, ([[0.004, 0.087], [0.025, 0.106], [0.0365, 0.135], [0, 0.136]] as V2[]).map(([a, b]) => [a * s, b * s]), 14); } }
export const tumbler = (g: Geo, m: M, x: number, y: number, z: number, s = 1) => { g.use(m); turn(g, x, y, z, ([[0, 0.003], [0.028, 0.003], [0.031, 0.012], [0.036, 0.11]] as V2[]).map(([a, b]) => [a * s, b * s]), 14); };
export type BottleKind = 'wine' | 'burgundy' | 'spirit' | 'square' | 'round' | 'beer' | 'soda' | 'pump' | 'jar' | 'tube';
const PROFILE: Record<Exclude<BottleKind, 'square' | 'tube'>, V2[]> = {
  wine: [[0.034, 0], [0.037, 0.006], [0.037, 0.185], [0.03, 0.21], [0.0145, 0.235], [0.0135, 0.3]], burgundy: [[0.038, 0], [0.041, 0.006], [0.041, 0.15], [0.03, 0.195], [0.016, 0.235], [0.0135, 0.295]],
  spirit: [[0.038, 0], [0.041, 0.006], [0.041, 0.17], [0.038, 0.19], [0.016, 0.212], [0.015, 0.255]], round: [[0.035, 0], [0.055, 0.02], [0.062, 0.07], [0.05, 0.125], [0.018, 0.155], [0.016, 0.215]], beer: [[0.029, 0], [0.0305, 0.005], [0.0305, 0.125], [0.014, 0.18], [0.0125, 0.225]],
  soda: [[0.03, 0], [0.033, 0.01], [0.031, 0.07], [0.034, 0.13], [0.028, 0.17], [0.014, 0.198], [0.014, 0.212]], pump: [[0.028, 0], [0.03, 0.004], [0.03, 0.12], [0.024, 0.132], [0.011, 0.138], [0.01, 0.15]], jar: [[0.034, 0], [0.036, 0.004], [0.036, 0.045], [0.034, 0.048]],
};
/** Bottle with label band and closure. `body` may be tinted glass; `label` −1 leaves it plain. */
export function bottle(g: Geo, kind: BottleKind, body: M, label: M, cap: M, x: number, y: number, z: number, s = 1, segs = 12): void {
  if (kind === 'square') { g.use(body).bevelBox(x, y + 0.085 * s, z, 0.075 * s, 0.17 * s, 0.075 * s, 0.01 * s); g.cylinder([x, y + 0.17 * s, z], [x, y + 0.215 * s, z], 0.017 * s, 0.015 * s, 10, false); if (label >= 0) g.use(label).box(x, y + 0.075 * s, z + 0.0385 * s, 0.06 * s, 0.075 * s, 0.001, 'z'); g.use(cap).cylinder([x, y + 0.213 * s, z], [x, y + 0.245 * s, z], 0.018 * s, 0.018 * s, 10); return; }
  if (kind === 'tube') { g.use(body); g.surface(10, 4, (u, v) => { const a = u * TAU, w = 0.026 * s, d = (0.016 * (1 - v) + 0.002) * s; return [x + Math.sin(a) * w, y + 0.02 * s + v * 0.13 * s, z + Math.cos(a) * d]; }); g.use(cap).cylinder([x, y, z], [x, y + 0.022 * s, z], 0.017 * s, 0.017 * s, 10); return; }
  const p = PROFILE[kind], q = p.map(([a, b]) => [a * s, b * s] as V2), top = q[q.length - 1]!, rm = Math.max(...q.map((v) => v[0])); g.use(body); turn(g, x, y, z, [[0, 0.0005], ...q], segs);
  if (label >= 0) { const hh = top[1], a = kind === 'jar' ? 0.15 : 0.16, b = kind === 'jar' ? 0.8 : kind === 'round' ? 0.42 : 0.46, r = kind === 'round' ? rm * 1.0 : rm + 0.0008; g.use(label); turn(g, x, y, z, [[r * (kind === 'round' ? 0.93 : 1), hh * a], [r, hh * (a + b) / 2], [r * (kind === 'round' ? 0.97 : 1), hh * b]], segs); }
  g.use(cap); if (kind === 'pump') { g.cylinder([x, y + top[1], z], [x, y + top[1] + 0.02 * s, z], 0.011 * s, 0.009 * s, 9); g.box(x + 0.012 * s, y + top[1] + 0.03 * s, z, 0.045 * s, 0.009 * s, 0.013 * s); g.cylinder([x, y + top[1] + 0.018 * s, z], [x, y + top[1] + 0.028 * s, z], 0.0035 * s, 0.0035 * s, 6, false); } else if (kind === 'jar') g.cylinder([x, y + top[1], z], [x, y + top[1] + 0.018 * s, z], rm * 1.04, rm * 1.04, segs); else g.cylinder([x, y + top[1] * (kind === 'wine' || kind === 'burgundy' ? 0.84 : 0.97), z], [x, y + top[1] + (kind === 'spirit' || kind === 'round' ? 0.03 : 0.006) * s, z], top[0] * 1.14, top[0] * (kind === 'spirit' || kind === 'round' ? 1.3 : 1.1), 10, 'top');
}
export function croissant(R: Room, x: number, y: number, z: number, s = 1): void {
  const g = R.g, n = 11; R.at(x, y, z, R.rand(0, TAU), () => { R.g.use(R.mat({ c: R.vary('#b9742c', 0.12), r: 0.45 })); const pts: V3[] = []; for (let i = 0; i <= n; i++) { const t = i / n - 0.5; pts.push([t * 0.13 * s, 0.018 * s, -0.05 * s * (1 - 4 * t * t) + 0.03 * s]); } R.g.tube(pts, (t) => s * (0.006 + 0.022 * Math.pow(Math.sin(Math.PI * t), 0.7)) * (0.9 + 0.12 * Math.cos(t * n * Math.PI)), 9); }); void g;
}
export function muffin(R: Room, x: number, y: number, z: number, top = '#8a5328'): void { const g = R.g; g.use(R.mat({ c: '#e6d7bd', r: 0.9 })); turn(g, x, y, z, [[0.024, 0], [0.034, 0.04]], 14); g.use(R.mat({ c: R.vary(top, 0.12), r: 0.8 })); turn(g, x, y, z, [[0.034, 0.038], [0.041, 0.048], [0.036, 0.064], [0.018, 0.074], [0, 0.076]], 14); }
export function cake(R: Room, x: number, y: number, z: number, icing: string, r = 0.11, h = 0.08): void { const g = R.g; g.use(R.mat({ c: '#eeeae2', r: 0.2 })); turn(g, x, y, z, [[0.05, 0], [0.02, 0.012], [0.02, 0.05], [r + 0.03, 0.06], [r + 0.03, 0.068], [0, 0.066]], 28); g.use(R.mat({ c: icing, r: 0.4 })); turn(g, x, y + 0.068, z, [[r, 0], [r, h - 0.012], [r - 0.012, h], [0, h]], 30); g.use(R.mat({ c: '#a3202e', r: 0.3 })); for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; g.ellipsoid([x + Math.cos(a) * r * 0.75, y + 0.068 + h + 0.007, z + Math.sin(a) * r * 0.75], [0.011, 0.011, 0.011], 8, 6); } }
/** Heap of round fruit in a shallow box: a hexagonal-ish pile with jitter. */
export function fruit(R: Room, x: number, y: number, z: number, w: number, d: number, col: string[], r = 0.038, layers = 2, slope = 0): void {
  const g = R.g; for (let l = 0; l < layers; l++) { const nx = Math.floor(w / (r * 2.02)) - l, nz = Math.floor(d / (r * 1.85)) - l; for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const px = x + (i - (nx - 1) / 2) * r * 2.02 + (j % 2 ? r * 0.5 : -r * 0.5) + R.rand(-0.1, 0.1) * r, pz = z + (j - (nz - 1) / 2) * r * 1.85 + R.rand(-0.1, 0.1) * r; g.use(R.mat({ c: R.vary(R.pick(col), 0.1), r: 0.38 })); g.ellipsoid([px, y + r * (1 + l * 1.55) + R.rand(0, 0.15) * r + (z - pz) * slope, pz], [r, r * R.rand(0.88, 1), r], 9, 6); } }
}

// ---------------------------------------------------------------- books, pictures, paper

/** Row of books along x, spines to +Z, standing on y, between x0 and x1. */
export function books(R: Room, x0: number, x1: number, y: number, z: number, maxH: number, depth: number, pal: string[], o: { lean?: boolean; fill?: number } = {}): void {
  const g = R.g, end = x0 + (x1 - x0) * (o.fill ?? 1), base = R.rand(0.2, 0.25), pages = R.mat({ c: '#d3c8b0', r: 0.9 }); let x = x0, run = 0, h = 0, t = 0, c = '';
  const spine = () => fade(R.r() < 0.42 ? R.pick(CLOTH) : R.pick(pal), R.rand(0.1, 0.5));
  while (x < end - 0.012) {
    if (run > 0) run--; else { run = R.r() < 0.06 ? R.int(2, 4) : 0; h = Math.min(maxH - 0.012, Math.max(0.15, base + R.rand(-0.05, 0.065))); t = R.r() < 0.2 ? R.rand(0.034, 0.052) : R.rand(0.012, 0.03); c = spine(); }
    const w = Math.min(end - x, t), hh = Math.min(maxH - 0.008, h + R.rand(-0.003, 0.003)), d = depth * R.rand(0.74, 0.93), f = z - R.rand(0, 0.014), q = R.vary(c, 0.09), light = parseInt(q.slice(3, 5), 16) > 130; g.use(R.mat({ c: q, r: R.r() < 0.3 ? 0.35 : 0.7 }));
    if (w > 0.018) g.bevelBox(x + w / 2, y + hh / 2, f - d / 2, w - 0.0022, hh, d, 0.0035); else g.box(x + w / 2, y + hh / 2, f - d / 2, w - 0.0022, hh, d, 'yz'); g.use(pages).box(x + w / 2, y + hh + 0.0002, f - d / 2 - 0.003, w - 0.008, 0.0006, d - 0.012, 'y');
    if (w > 0.016 && R.r() < 0.8) { g.use(R.mat({ c: light ? R.pick(['#4a3f34', '#7a3028', '#2f3d4a']) : R.pick(['#c2ab74', '#d8cfb8', '#b7a98c']), r: 0.5 })); const k = hh * R.rand(0.2, 0.36); g.box(x + w / 2, y + hh * R.rand(0.56, 0.64), f + 0.0004, Math.min(0.012, w * 0.34), k, 0.0008, 'zxXyY'); if (R.r() < 0.4) for (const e of [0.09, 0.9]) g.box(x + w / 2, y + hh * e, f + 0.0004, w * 0.82, 0.0045, 0.0008, 'zxXyY'); }
    x += w;
  }
  if (o.lean && end + 0.1 < x1) { const k = R.rand(0.2, 0.26), w = 0.026, m = R.mat({ c: spine(), r: 0.6 }); R.tilt(end + 0.045, y, z - depth * 0.42, 0, 0, 0.28, (q) => q.use(m).bevelBox(-w / 2, k / 2, 0, w, k, depth * 0.8, 0.0035)); }
}
/** Book cloth and paper covers that turn up on every shelf. */
const CLOTH = ['#d8d1c2', '#e6e0d2', '#b9ae9b', '#8b8273', '#5b5147', '#2d2b2a', '#3a4650', '#6f7f86', '#54604f', '#6e3a30', '#a07c56', '#c4b79c'];
/** Take some of the shout out of a colour. */
const fade = (c: string, k: number) => '#' + [1, 3, 5].map((i, j) => Math.round(parseInt(c.slice(i, i + 2), 16) * (1 - k) + [122, 112, 100][j]! * k).toString(16).padStart(2, '0')).join('');
/** Books lying flat; returns the height of the pile. */
export function bookPile(R: Room, x: number, y: number, z: number, n: number, pal: string[]): number { let h = 0; for (let i = 0; i < n; i++) { const t = R.rand(0.018, 0.045), w = R.rand(0.2, 0.28), d = R.rand(0.15, 0.2); R.at(x, y + h, z, R.rand(-0.25, 0.25), (g) => { g.use(R.mat({ c: R.vary(R.pick(pal), 0.15), r: 0.55 })).box(0, 0.0015, 0, w, 0.003, d); g.box(0, t - 0.0015, 0, w, 0.003, d); g.box(0, t / 2, d / 2 - 0.001, w, t, 0.003); g.use(R.mat({ c: '#e2d9c3', r: 0.9 })).box(0, t / 2, -0.004, w - 0.01, t - 0.006, d - 0.01); }); h += t; } return h; }
/** Framed picture centred on the origin of a wall placement. */
export function frame(R: Room, art: Rect, w: number, h: number, o: { frame?: M; mount?: number; t?: number; depth?: number; glass?: boolean; y?: number } = {}): void {
  const { mount = 0.05, t = 0.02, depth = 0.025, y = 0 } = o, g = R.g, f = o.frame ?? R.mat({ c: '#1b1a19', r: 0.4 }); g.use(f); for (const s of [-1, 1]) { g.bevelBox((s * (w - t)) / 2, y, depth / 2, t, h, depth, 0.003); g.bevelBox(0, y + (s * (h - t)) / 2, depth / 2, w - t * 2, t, depth, 0.003); }
  if (mount > 0) { g.use(R.mat({ c: '#e9e5db', r: 0.9 })); card(g, 0, y, depth * 0.45, w - t * 2, h - t * 2); } g.use(R.mat({ art, r: o.glass === false ? 0.7 : 0.12 })); card(g, 0, y, depth * 0.45 + 0.0015, w - t * 2 - mount * 2, h - t * 2 - mount * 2);
}
export function papers(R: Room, x: number, y: number, z: number, n = 4, art?: Rect): void { for (let i = 0; i < n; i++) R.at(x + R.rand(-0.05, 0.05), y + 0.0015 * (i + 1), z + R.rand(-0.04, 0.04), R.rand(-0.35, 0.35), (g) => { g.use(art ? R.mat({ art, r: 0.85 }) : R.mat({ c: '#ebe8e0', r: 0.9 })); mat(g, 0, 0, 0, 0.21, 0.297); }); }

// ---------------------------------------------------------------- screens and desk things

export function monitor(R: Room, screen: Rect, o: { w?: number; h?: number; nits?: number; body?: M; stand?: boolean; lift?: number; curve?: number } = {}): void {
  const { w = 0.6, h = 0.34, nits = 260, lift = 0.42 } = o, g = R.g, b = o.body ?? R.mat({ c: '#1a1a1c', r: 0.4 }), L = nits / 200; g.use(b).bevelBox(0, lift, -0.012, w + 0.014, h + 0.014, 0.022, 0.005); g.use(R.mat({ c: '#050506', r: 0.18, art: screen, screen: true, glow: [L, L, L] })); card(g, 0, lift, 0.0005, w, h);
  if (o.stand !== false) { g.use(b).box(0, lift - h * 0.35, -0.05, 0.05, h * 0.9, 0.018); g.bevelBox(0, 0.006, -0.03, 0.24, 0.012, 0.18, 0.004); g.box(0, 0.12, -0.045, 0.05, 0.24, 0.016); }
}
export function laptop(R: Room, screen: Rect, o: { open?: number; c?: string; w?: number } = {}): void {
  const w = o.w ?? 0.33, d = w * 0.68, g = R.g, body = R.mat({ c: o.c ?? '#b4b6b9', m: 0.9, r: 0.34 }); g.use(body).bevelBox(0, 0.008, 0, w, 0.014, d, 0.004); g.use(R.mat({ c: '#1a1a1c', r: 0.6 })); mat(g, 0, 0.0158, -d * 0.12, w * 0.86, d * 0.46); g.use(R.mat({ c: '#9ea0a3', r: 0.35 })); mat(g, 0, 0.0158, d * 0.3, w * 0.34, d * 0.3);
  R.tilt(0, 0.014, -d / 2 + 0.004, 0, -(o.open ?? 0.28), 0, () => { const q = R.g; q.use(body).bevelBox(0, d / 2, -0.004, w, d, 0.007, 0.002); q.use(R.mat({ c: '#050506', r: 0.15, art: screen, screen: true, glow: [1.3, 1.3, 1.3] })); card(q, 0, d / 2 + 0.002, 0.0002, w * 0.95, d * 0.92); });
}
export function keyboard(R: Room, x: number, y: number, z: number, c = '#d8d8d6'): void { const g = R.g; g.use(R.mat({ c, r: 0.5 })).bevelBox(x, y + 0.009, z, 0.42, 0.016, 0.13, 0.003); g.use(R.mat({ c: c === '#d8d8d6' ? '#f0efec' : '#26262a', r: 0.6 })); for (let r = 0; r < 5; r++) g.box(x, y + 0.019, z - 0.048 + r * 0.024, 0.4, 0.004, 0.019, 'y'); g.use(R.mat({ c, r: 0.4 })); g.ellipsoid([x + 0.29, y + 0.012, z], [0.03, 0.016, 0.052], 12, 8); }
/** Anglepoise desk lamp. */
export function deskLamp(R: Room, o: { m?: M; k?: number; lm?: number } = {}): void {
  const g = R.g, m = o.m ?? R.mat({ c: '#1f1f22', r: 0.4 }); g.use(m); g.cylinder([0, 0, 0], [0, 0.025, 0], 0.09, 0.085, 22); rod(g, [0, 0.02, 0], [-0.12, 0.3, 0], 0.007); rod(g, [-0.12, 0.3, 0], [0.12, 0.48, 0], 0.007); g.ellipsoid([-0.12, 0.3, 0], [0.016, 0.016, 0.016], 8, 6);
  R.tilt(0.14, 0.46, 0, 0, 0, 0.35, (q) => { q.use(m); const p: V2[] = [[0.075, -0.07], [0.07, -0.05], [0.045, 0.01], [0.025, 0.045], [0, 0.05]]; q.lathe(0, 0, p, 20); q.use(R.mat({ c: '#efe9db', r: 0.5 })); q.lathe(0, 0, p.map(([a, b]) => [Math.max(0, a - 0.003), b - 0.002] as V2).reverse(), 20); q.use(R.mat({ c: '#000000', glow: R.lumens(o.lm ?? 500, 4 * Math.PI * 0.028 ** 2, o.k ?? 3000), lamp: true })); q.ellipsoid([0, -0.025, 0], [0.028, 0.03, 0.028], 10, 7); });
}
export function mug(R: Room, x: number, y: number, z: number, c?: string): void { cup(R.g, R.mat({ c: c ?? R.pick(['#e6e2d8', '#2f4f5e', '#b5452e', '#dcb14a', '#26272b', '#7d9a7c']), r: 0.25 }), x, y, z, 1.25); }
export function penCup(R: Room, x: number, y: number, z: number): void { const g = R.g; g.use(R.mat({ c: R.pick(['#2b2b2e', '#c9a24f', '#d9d4c8']), r: 0.4 })); turn(g, x, y, z, [[0, 0.001], [0.036, 0.001], [0.036, 0.1], [0.033, 0.1], [0.033, 0.01]], 16); for (let i = 0; i < 6; i++) { const a = R.rand(0, TAU); g.use(R.mat({ c: R.pick(['#d9a21b', '#1d3f8a', '#b3271e', '#202022', '#3a7a4a']), r: 0.45 })); rod(g, [x + Math.cos(a) * 0.012, y + 0.01, z + Math.sin(a) * 0.012], [x + Math.cos(a) * 0.036, y + R.rand(0.14, 0.18), z + Math.sin(a) * 0.036], 0.0035, 6); } }

// ---------------------------------------------------------------- plants

/** One curved blade of a leaf. dir = heading (yaw), up = starting elevation, droop bends it down along its length. */
export function leaf(g: Geo, p: V3, yaw: number, up: number, len: number, wid: number, droop: number, o: { n?: number; fold?: number; tip?: number; shape?: (t: number) => number } = {}): V3 {
  const n = o.n ?? 6, shape = o.shape ?? ((t: number) => Math.pow(Math.sin(Math.PI * Math.pow(t, 0.75)), 0.8)), fold = o.fold ?? 0.25, c = Math.cos(yaw), s = Math.sin(yaw); const mid: V3[] = [], ang: number[] = []; let x = 0, y = 0;
  for (let i = 0; i <= n; i++) { const a = up - droop * (i / n) ** 1.3; mid.push([x, y, 0]); ang.push(a); x += (Math.cos(a) * len) / n; y += (Math.sin(a) * len) / n; }
  const at = (u: number, v: number): V3 => { const k = Math.min(n - 1, Math.floor(v * n)), t = v * n - k, m = v3.lerp(mid[k]!, mid[k + 1]!, t), w = (wid / 2) * shape(Math.min(0.999, Math.max(0.001, v))), e = (u - 0.5) * 2, a = ang[k]!, lift = Math.abs(e) * w * fold; const X = m[0] - Math.sin(a) * lift, Y = m[1] + Math.cos(a) * lift, Z = e * w; return [p[0] + X * c + Z * s, p[1] + Y, p[2] - X * s + Z * c]; };
  g.surface(2, n, (u, v) => at(1 - u, v), { uv: (u, v) => [u * wid, v * len] }); return at(0.5, 1);
}
export function pot(g: Geo, m: M, soil: M, r = 0.16, h = 0.3, shape: 'cone' | 'cyl' | 'round' = 'cone'): number {
  g.use(m); if (shape === 'cyl') turn(g, 0, 0, 0, [[r * 0.98, 0], [r, 0.006], [r, h], [r - 0.012, h], [r - 0.012, h - 0.05]], 28); else if (shape === 'round') turn(g, 0, 0, 0, [[r * 0.55, 0], [r * 0.86, h * 0.18], [r, h * 0.45], [r * 0.93, h * 0.75], [r * 0.78, h], [r * 0.72, h], [r * 0.74, h - 0.05]], 28); else turn(g, 0, 0, 0, [[r * 0.66, 0], [r * 0.7, 0.006], [r * 0.96, h * 0.84], [r * 1.05, h * 0.84], [r * 1.05, h], [r * 0.95, h], [r * 0.92, h - 0.05]], 28);
  g.use(soil).disc([0, h - 0.04, 0], [0, 1, 0], r * 0.95, 20); return h - 0.04;
}
export type PlantKind = 'monstera' | 'fig' | 'snake' | 'palm' | 'fern' | 'pothos' | 'olive' | 'rubber' | 'succulent';
/** Plant growing from (0, y, 0). `h` is its approximate height. */
export function plant(R: Room, kind: PlantKind, y: number, h: number): void {
  const g = R.g, lf = (c: string, tr = 0.22, r = 0.4) => R.mat({ c: R.vary(c, 0.12), r, trans: tr, thin: true }), stem = R.mat({ c: '#5a6b35', r: 0.7 }), wood = R.mat({ c: '#6a5138', r: 0.9 });
  if (kind === 'snake') { const n = 14; for (let i = 0; i < n; i++) { const a = R.rand(0, TAU), q = R.rand(0.01, 0.06) * Math.sqrt(h), l = h * R.rand(0.6, 1); g.use(lf(i % 3 ? '#4b6b3c' : '#8c9a55', 0.05, 0.45)); leaf(g, [Math.cos(a) * q, y, Math.sin(a) * q], a + R.rand(-0.5, 0.5), 1.42 - R.rand(0, 0.22), l, 0.055 + 0.03 * h, R.rand(-0.05, 0.12), { n: 6, fold: 0.5, shape: (t) => (t < 0.7 ? 0.75 + 0.35 * t : 0.995 * Math.pow((1 - t) / 0.3, 0.7)) }); } return; }
  if (kind === 'rubber' || kind === 'fig') {
    // a few leaning stems of different height, bare below, leaves getting denser and more upright towards the tips
    const big = kind === 'fig', stems = h > 1 ? 3 : 2, a0 = R.rand(0, TAU); for (let q = 0; q < stems; q++) {
      const H = h * [1, 0.8, 0.6][q]! * R.rand(0.94, 1.04), a = a0 + q * 2.2, lean = (q ? 0.16 : 0.05) * h, pt = (t: number): V3 => [Math.cos(a) * (0.03 + lean * t * t) + 0.02 * Math.sin(t * 5 + q), y + H * t, Math.sin(a) * (0.03 + lean * t * t) + 0.02 * Math.cos(t * 4 + q)]; g.use(wood); bent(g, [pt(0), pt(0.33), pt(0.66), pt(0.95)], (t) => 0.013 * (1.2 - 0.65 * t), 7, 4);
      const n = Math.round((big ? 11 : 13) + H * 11); for (let i = 0; i < n; i++) { const t = 0.3 + 0.68 * Math.pow((i + 0.5) / n, 0.85), b = i * 2.39996 + q + R.rand(-0.5, 0.5), l = (big ? 0.25 : 0.21) * R.rand(0.7, 1.2) * Math.min(1.15, 0.72 + h * 0.25) * (t > 0.9 ? 0.75 : 1), up = -0.15 + 1.25 * Math.pow(t, 2.2) + R.rand(-0.3, 0.35), p = pt(t), s: V3 = [p[0] + Math.cos(b) * 0.05, p[1] + 0.02, p[2] - Math.sin(b) * 0.05]; g.use(stem); rod(g, p, s, 0.0035, 4); g.use(lf(R.r() < 0.25 ? (big ? '#5a8040' : '#3c5a38') : big ? '#3f642e' : '#2a4429', 0.18, 0.3)); leaf(g, s, b, up, l, l * (big ? 0.66 : 0.48) * R.rand(0.85, 1.1), R.rand(0.35, 1.2), { n: 5, fold: R.rand(0.1, 0.35), shape: (v) => Math.pow(Math.sin(Math.PI * Math.pow(v, big ? 1.25 : 0.95)), 0.7) }); }
    } return;
  }
  if (kind === 'monstera') {
    const n = Math.round(14 + h * 9);
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n, a = i * 2.39996 + R.rand(-0.3, 0.3), up = 0.5 + 0.95 * t, l = h * R.rand(0.45, 0.8) * (0.55 + 0.5 * t), ex = Math.cos(a), ez = -Math.sin(a), e: V3 = [ex * l * Math.cos(up) * 0.95, y + l * Math.sin(up), ez * l * Math.cos(up) * 0.95]; g.use(stem); bent(g, [[ex * 0.02, y, ez * 0.02], [ex * l * 0.2, y + l * Math.sin(up) * 0.55, ez * l * 0.2], e], 0.0055, 5, 4);
      const s = R.rand(0.2, 0.34) * Math.min(1.25, 0.7 + h * 0.4); g.use(lf('#3e7034', 0.25, 0.32)); for (const k of [-1, 1]) for (let q = 0; q < 5; q++) leaf(g, e, a + k * (0.32 + q * 0.42), 0.12 - q * 0.05, s * (1 - q * 0.1), s * 0.26, 0.75, { n: 4, fold: 0.1, shape: (v) => Math.pow(Math.sin(Math.PI * Math.min(0.98, 0.1 + v * 0.9)), 0.6) }); leaf(g, e, a, 0.05, s * 1.05, s * 0.5, 0.8, { n: 5 });
    } return;
  }
  if (kind === 'palm' || kind === 'fern') { const n = kind === 'palm' ? 13 : 26, L = kind === 'palm' ? h * 0.85 : h; for (let i = 0; i < n; i++) { const a = i * 2.39996 + R.rand(-0.25, 0.25), up = kind === 'palm' ? R.rand(0.85, 1.42) : R.rand(0.3, 1.25), dr = kind === 'palm' ? R.rand(0.9, 1.5) : R.rand(1.2, 1.9), l = L * R.rand(0.7, 1.05), seg = 12, c = Math.cos(a), s = Math.sin(a), pts: V3[] = []; let x = 0, yy = y; for (let k = 0; k <= seg; k++) { const q = up - dr * (k / seg) ** 1.4; pts.push([x * c, yy, -x * s]); x += (Math.cos(q) * l) / seg; yy += (Math.sin(q) * l) / seg; } g.use(stem); g.tube(pts, (t) => 0.006 * (1.1 - t), 5, false); g.use(lf(kind === 'palm' ? '#4f7f39' : '#56873a', 0.3, 0.45)); for (let k = kind === 'palm' ? 3 : 1; k <= seg; k++) for (const e of [-1, 1]) { const t = k / seg, ll = (kind === 'palm' ? 0.26 : 0.085) * h * Math.sin(Math.PI * Math.min(0.96, 0.14 + 0.82 * t)) + 0.01; for (const q of [0, 0.5]) { const p = v3.lerp(pts[k - 1]!, pts[k]!, q); leaf(g, p, a + e * 0.95, 0.15, ll, kind === 'palm' ? 0.026 : 0.02, 0.8, { n: 3, fold: 0.1 }); } } } return; }
  if (kind === 'pothos') { const n = 9; for (let i = 0; i < n; i++) { const a = R.rand(0, TAU), l = h * R.rand(0.5, 1), pts: V3[] = []; for (let k = 0; k <= 9; k++) { const t = k / 9; pts.push([Math.cos(a) * (0.05 + 0.1 * Math.sqrt(t)) + R.rand(-0.01, 0.01), y + 0.06 * Math.sin(t * 3) - l * t * t * 1.0, -Math.sin(a) * (0.05 + 0.1 * Math.sqrt(t))]); } g.use(stem); g.tube(pts, 0.0028, 4, false); for (let k = 1; k <= 9; k++) for (let q = 0; q < 2; q++) { g.use(lf(R.r() < 0.3 ? '#86a653' : '#4d8238', 0.28, 0.35)); leaf(g, v3.lerp(pts[k - 1]!, pts[k]!, q * 0.5), R.rand(0, TAU), 0.4, R.rand(0.06, 0.1), R.rand(0.05, 0.075), 1.1, { n: 3, shape: (v) => Math.pow(Math.sin(Math.PI * Math.pow(v, 0.6)), 0.75) }); } } return; }
  if (kind === 'olive') { g.use(wood); bent(g, [[0, y, 0], [0.03, y + h * 0.3, 0.02], [-0.02, y + h * 0.55, 0]], 0.014, 7, 4); for (let i = 0; i < 26; i++) { const a = i * 2.4, up = R.rand(0.2, 1.3), l = h * R.rand(0.22, 0.42), b: V3 = [-0.01, y + h * R.rand(0.42, 0.62), 0], e: V3 = [b[0] + Math.cos(a) * Math.cos(up) * l, b[1] + Math.sin(up) * l, b[2] - Math.sin(a) * Math.cos(up) * l]; g.use(wood); rod(g, b, e, 0.0035, 4); for (let k = 0; k < 16; k++) { g.use(lf('#7d8f64', 0.2, 0.55)); leaf(g, v3.lerp(b, e, 0.25 + (0.75 * k) / 16), a + (k % 2 ? 1 : -1) * R.rand(0.5, 1.2), up + R.rand(-0.4, 0.5), R.rand(0.05, 0.085), 0.016, 0.3, { n: 2 }); } } return; }
  for (let i = 0; i < 26; i++) { const t = i / 26, a = i * 2.39996; g.use(lf('#7fa07a', 0.05, 0.5)); leaf(g, [0, y + t * h * 0.2, 0], a, 0.25 + t * 1.1, h * (0.75 - 0.35 * t), h * 0.26, -0.3, { n: 3, fold: 0.5 }); }
}
export function potted(R: Room, kind: PlantKind, h: number, o: { pot?: M; r?: number; ph?: number; shape?: 'cone' | 'cyl' | 'round' } = {}): void { const y = pot(R.g, o.pot ?? R.mat({ c: '#d9d4c8', r: 0.5 }), R.mat({ c: '#2c2119', r: 1 }), o.r ?? 0.16, o.ph ?? 0.3, o.shape ?? 'cone'); plant(R, kind, y, h); }
export function vase(R: Room, x: number, y: number, z: number, m: M, h = 0.24, stems: 'none' | 'branches' | 'flowers' | 'dried' = 'none', cols: string[] = ['#d8a7a0', '#efe6d8', '#b5532f']): void {
  const g = R.g; g.use(m); const s = h / 0.24; turn(g, x, y, z, ([[0.035, 0], [0.06, 0.02], [0.075, 0.08], [0.06, 0.14], [0.028, 0.19], [0.024, 0.22], [0.032, 0.24], [0.026, 0.238], [0.02, 0.215]] as V2[]).map(([a, b]) => [a * s, b * s]), 22); if (stems === 'none') return;
  const n = stems === 'flowers' ? 13 : 9; for (let i = 0; i < n; i++) { const a = R.rand(0, TAU), up = R.rand(0.95, 1.45), l = h * R.rand(1.1, 1.9), e: V3 = [x + Math.cos(a) * Math.cos(up) * l, y + h * 0.9 + Math.sin(up) * l, z + Math.sin(a) * Math.cos(up) * l]; g.use(R.mat({ c: stems === 'dried' ? '#a88d5e' : stems === 'branches' ? '#5b4632' : '#5f7a3e', r: 0.8 })); bent(g, [[x, y + h * 0.8, z], v3.lerp([x, y + h * 0.8, z], [e[0], e[1] - 0.02, e[2]], 0.5), e], 0.0028, 4, 3); if (stems === 'flowers') { g.use(R.mat({ c: R.vary(R.pick(cols), 0.1), r: 0.8, trans: 0.2 })); for (let k = 0; k < 7; k++) leaf(g, e, (k / 7) * TAU, 0.55, 0.035, 0.03, 0.5, { n: 2 }); g.ellipsoid(e, [0.016, 0.014, 0.016], 8, 6); } else if (stems === 'dried') { g.use(R.mat({ c: R.vary('#d9c39a', 0.12), r: 1, trans: 0.3 })); g.ellipsoid([e[0], e[1] - 0.02, e[2]], [0.014, 0.075, 0.014], 7, 8); } else for (let k = 0; k < 6; k++) { g.use(R.mat({ c: R.vary('#6f8d55', 0.15), r: 0.6, trans: 0.25 })); leaf(g, v3.lerp([x, y + h, z], e, 0.35 + k * 0.12), R.rand(0, TAU), 0.5, 0.06, 0.032, 0.6, { n: 2 }); } }
}

// ---------------------------------------------------------------- soft goods

/** Curtain hanging in the plane z = 0 between x0 and x1, folds along x. */
export function curtain(g: Geo, m: M, x0: number, x1: number, y0: number, y1: number, o: { folds?: number; depth?: number; tie?: number } = {}): void {
  // uneven, rounded folds: each has its own width and depth, wanders a little on the way down and is pinched at the heading
  const w = Math.abs(x1 - x0), n = o.folds ?? Math.max(3, Math.round(w / 0.085)), d = o.depth ?? 0.045, q = Math.abs(x0 * 37.7 + x1 * 91.3), rnd = (i: number) => { const s = Math.sin(i * 91.7 + q * 13.1) * 43758.5453; return s - Math.floor(s); }, amp = (k: number) => { const i = Math.floor(k), f = smooth(k - i); return (0.5 + 0.8 * rnd(i)) * (1 - f) + (0.5 + 0.8 * rnd(i + 1)) * f; }; g.use(m);
  g.surface(n * 14, 16, (u, v) => { const k = n * (u + (0.3 / n) * Math.sin(TAU * u * 1.7 + q) + (0.22 / n) * Math.sin(TAU * u * 3.3 + q * 2.1)), a = amp(k + 40) * d * (v > 0.95 ? 1 - 0.45 * smooth((v - 0.95) / 0.05) : 1) * (1.12 - 0.22 * v), p = k * TAU + (0.35 + 0.3 * rnd(Math.floor(k) + 7)) * Math.sin(v * 2.3 + q) * (1 - v), t = o.tie ? 1 - o.tie * Math.exp(-(((v - 0.42) / 0.16) ** 2)) : 1; return [x0 + (x1 - x0) * u * t + Math.sin(p * 2 + 0.4) * a * 0.3, y0 + (y1 - y0) * v, (Math.sin(p) + 0.18 * Math.sin(p * 2 + 1.2)) * a]; }, { uv: (u, v) => [u * w * 1.8, v * (y1 - y0)] });
}
/** Garment on a hanger, hanging from y = 0 down, facing +Z; about 0.42 m wide. */
export function garment(R: Room, m: M, kind: 'shirt' | 'coat' | 'dress' | 'trousers' | 'knit', o: { hanger?: M; w?: number } = {}): void {
  const g = R.g, w = o.w ?? 0.21, len = kind === 'dress' ? 1.05 : kind === 'coat' ? 1.0 : kind === 'trousers' ? 0.62 : 0.68, ph = R.rand(0, TAU), k = R.rand(0.75, 1.3); g.use(o.hanger ?? R.mat({ c: '#b48a5a', r: 0.5 })); bent(g, [[-w * 0.92, -0.115, 0], [-0.03, -0.065, 0], [0, -0.055, 0], [0.03, -0.065, 0], [w * 0.92, -0.115, 0]], 0.0055, 5, 3); bent(g, [[0, -0.055, 0], [0, -0.015, 0], [0.012, 0.012, 0], [0, 0.028, 0], [-0.016, 0.014, 0]], 0.0018, 4, 4); g.use(m);
  if (kind === 'trousers') { for (const s of [-1, 1]) g.surface(16, 8, (u, v) => { const a = u * TAU, t = 1 - v; return [Math.sin(a) * w * 0.42 * (1 - 0.1 * t) + s * 0.006, -0.12 - t * len, Math.cos(a) * 0.012 + s * 0.012 + Math.sin(a * 2 + t * 4 + ph) * 0.003]; }, { uv: (u, v) => [u * 0.4, v * len] }); return; }
  const top = -0.07, prof = (t: number) => { const sh = Math.min(1, t / 0.07), b = kind === 'dress' ? (t < 0.38 ? 1 - 0.2 * Math.sin((t / 0.38) * Math.PI * 0.5) : 0.8 + 0.55 * (t - 0.38)) : kind === 'coat' ? 1 + 0.12 * t : 1 - 0.05 * Math.sin(t * Math.PI); return w * (0.3 + 0.7 * Math.pow(sh, 0.55)) * b; };
  const thick = kind === 'coat' ? 0.05 : kind === 'knit' ? 0.034 : 0.026;
  g.surface(22, 16, (u, v) => { const a = u * TAU, t = 1 - v, W = prof(t), f = 1 + 0.32 * Math.sin(a * 5 + ph + t * 1.5) * Math.min(1, t * 2.2) * k; return [Math.sin(a) * W, top - t * len + (t < 0.08 ? -0.045 * Math.abs(Math.sin(a)) * (W / w) : -0.045), Math.cos(a) * thick * Math.min(1, 0.35 + t * 5) * f]; }, { uv: (u, v) => [u * w * 4, v * len] });
  if (kind !== 'dress' || R.r() < 0.4) for (const s of [-1, 1]) { const L = kind === 'shirt' && R.r() < 0.4 ? 0.2 : 0.56, x = s * w * 0.95; g.tube([[x * 0.93, top - 0.075, 0], [x * 1.1, top - 0.16, 0.006], [x * 1.15, top - 0.1 - L * 0.6, 0.012], [x * 1.12, top - 0.1 - L, 0.018]], (t) => (kind === 'coat' ? 0.052 : 0.042) * (1 - 0.3 * t), 9); }
}
/** Neatly folded knitwear, `n` high. */
export function folded(R: Room, x: number, y: number, z: number, n: number, cols: string[], w = 0.28, d = 0.32): void { let h = y; for (let i = 0; i < n; i++) { const t = R.rand(0.028, 0.045), m = R.mat({ c: R.vary(R.pick(cols), 0.06), layer: 'fabric', r: 0.9 }); R.at(x + R.rand(-0.006, 0.006), h, z + R.rand(-0.008, 0.008), R.rand(-0.03, 0.03), (g) => { g.use(m); soft(g, 0, t / 2, 0, w * R.rand(0.95, 1.03), t, d, t * 0.48, 0.002, 6); g.use(m).box(0, t * 0.5, d / 2 + 0.0005, w * 0.92, 0.002, 0.002); }); h += t; } }
export function shoePair(R: Room, c: string, sole: string, heel = 0): void { for (const s of [-1, 1]) R.at(s * 0.055, 0, 0, s * -0.07, (g) => { g.use(R.mat({ c: sole, r: 0.7 })); const L = 0.27, prof = (t: number) => 0.036 * Math.pow(Math.sin(Math.PI * Math.min(0.985, 0.12 + 0.86 * t)), 0.55); g.surface(10, 12, (u, v) => { const a = u * TAU; return [Math.sin(a) * prof(v) * 1.06, 0.012 + heel * (1 - v) ** 2 + Math.cos(a) * 0.01, -L / 2 + v * L]; }); g.use(R.mat({ c, r: 0.4 })); g.surface(12, 14, (u, v) => { const a = (u - 0.5) * Math.PI * 1.02, h = (v < 0.42 ? 0.082 : 0.082 - 0.052 * smooth((v - 0.42) / 0.4)) * Math.pow(Math.sin(Math.PI * Math.min(0.97, 0.1 + 0.88 * v)), 0.35); return [Math.sin(a) * prof(v), 0.018 + heel * (1 - v) ** 2 + Math.cos(a) * h, -L / 2 + v * L]; }); if (heel > 0) { g.use(R.mat({ c, r: 0.4 })); g.cylinder([0, 0, -L / 2 + 0.035], [0, heel, -L / 2 + 0.03], 0.008, 0.018, 9); } }); }
const smooth = (x: number) => { const t = Math.max(0, Math.min(1, x)); return t * t * (3 - 2 * t); };
export function handbag(R: Room, c: string, w = 0.28, h = 0.21, d = 0.11): void { const g = R.g, m = R.mat({ c, layer: 'leather', r: 0.42 }); g.use(m); soft(g, 0, h / 2, 0, w, h, d, 0.03, 0.008, 7); for (const s of [-1, 1]) bent(g, [[-w * 0.28, h * 0.92, s * d * 0.3], [-w * 0.22, h * 1.5, s * d * 0.2], [w * 0.22, h * 1.5, s * d * 0.2], [w * 0.28, h * 0.92, s * d * 0.3]], 0.0065, 6, 6); g.use(R.mat({ c: '#c9a24f', m: 1, r: 0.25 })).box(0, h * 0.72, d / 2 + 0.006, 0.035, 0.022, 0.008); }
/** Dressed shop mannequin, 1.85 m, matte white with simple clothes. */
export function mannequin(R: Room, o: { skin?: M; top: M; bottom: M; coat?: M; dress?: boolean; pose?: number }): void {
  const g = R.g, skin = o.skin ?? R.mat({ c: '#d9d5cc', r: 0.45 }), p = o.pose ?? 0;
  const tubeOf = (rows: [number, number, number, number, number][], n = 20) => { const R2 = rows.map(([y, cx, cz, a, b]) => { const r: V3[] = []; for (let i = 0; i < n; i++) { const t = (i / n) * TAU; r.push([cx + Math.sin(t) * a, y, cz + Math.cos(t) * b]); } return r; }); g.loft(R2, { closed: true }); };
  g.use(skin); g.cylinder([0, 0, 0], [0, 0.012, 0], 0.19, 0.19, 28); tubeOf([[1.46, 0, 0.0, 0.05, 0.052], [1.53, 0, 0.012, 0.047, 0.05], [1.57, 0, 0.02, 0.055, 0.065], [1.62, 0, 0.022, 0.071, 0.086], [1.69, 0, 0.016, 0.076, 0.096], [1.75, 0, 0.008, 0.068, 0.085], [1.8, 0, 0, 0.042, 0.052], [1.815, 0, 0, 0.002, 0.002]]);
  for (const s of [-1, 1]) { const f = s * 0.03 * (p ? 1 : 0.4); g.use(o.dress ? skin : o.bottom); tubeOf([[0.09, s * 0.085, f * 1.5, 0.045, 0.052], [0.3, s * 0.086, f, 0.058, 0.066], [0.5, s * 0.087, f * 0.7, 0.062, 0.07], [0.75, s * 0.088, 0, 0.082, 0.092], [0.93, s * 0.08, -0.005, 0.092, 0.108], [1.0, s * 0.07, -0.005, 0.09, 0.105]], 14); g.use(skin); tubeOf([[0, s * 0.085, f * 1.5 + 0.05, 0.036, 0.095], [0.04, s * 0.085, f * 1.5 + 0.035, 0.036, 0.08], [0.1, s * 0.085, f * 1.5, 0.032, 0.036]], 12); }
  g.use(o.top); if (o.dress) tubeOf([[0.52, 0, 0, 0.27, 0.2], [0.62, 0, 0, 0.245, 0.18], [0.85, 0, 0, 0.19, 0.15], [1.06, 0, 0, 0.13, 0.105], [1.16, 0, 0, 0.135, 0.11], [1.3, 0, 0.005, 0.165, 0.125], [1.4, 0, 0, 0.175, 0.095], [1.46, 0, 0, 0.09, 0.07], [1.47, 0, 0, 0.055, 0.055]], 26); else tubeOf([[0.9, 0, 0, 0.178, 0.128], [0.98, 0, 0, 0.178, 0.13], [1.1, 0, 0, 0.152, 0.118], [1.28, 0, 0.005, 0.175, 0.128], [1.4, 0, 0, 0.19, 0.1], [1.455, 0, 0, 0.1, 0.075], [1.475, 0, 0, 0.057, 0.058]], 26);
  const arm = (s: number, m: M, r: number, end: number) => { g.use(m); g.tube([[s * 0.17, 1.41, 0], [s * 0.222, 1.33, -0.005], [s * 0.245, 1.12, -0.02 * p], [s * (0.25 - 0.03 * p), 0.95, 0.05 + 0.05 * p], [s * (0.235 - 0.06 * p), end, 0.1 + 0.08 * p]].slice(0, 5) as V3[], (t) => r * (1 - 0.28 * t), 11); }; for (const s of [-1, 1]) { arm(s, o.coat ?? o.top, o.coat !== undefined ? 0.062 : 0.05, 0.86); g.use(skin); g.ellipsoid([s * (0.232 - 0.06 * p), 0.8, 0.115 + 0.08 * p], [0.022, 0.06, 0.034], 10, 8); }
  if (o.coat !== undefined) { g.use(o.coat); for (const s of [-1, 1]) g.surface(14, 14, (u, v) => { const a = s * (0.16 + u * (Math.PI - 0.16)), t = 1 - v, y = 1.462 - t * 0.78, W = 0.2 + 0.035 * t, D = 0.135 + 0.04 * t, q = t < 0.12 ? 0.45 + (0.55 * t) / 0.12 : 1; return [Math.sin(a) * W * q, y - (t < 0.12 ? 0 : 0), Math.cos(a) * D * (0.6 + 0.4 * q)]; }, { flip: s < 0, uv: (u, v) => [u * 0.5, v * 0.8] }); }
}

// ---------------------------------------------------------------- storage

/** Open shelving. Returns the clear shelf levels [y, height] so callers can fill them. */
export function shelves(g: Geo, m: M, w: number, h: number, d: number, n: number, o: { t?: number; back?: M; sides?: boolean; y0?: number; top?: boolean } = {}): [number, number][] {
  const { t = 0.022, y0 = 0.06 } = o, out: [number, number][] = [], step = (h - y0 - t) / n; g.use(m); if (o.sides !== false) for (const s of [-1, 1]) g.box((s * (w - t)) / 2, h / 2, 0, t, h, d); for (let i = 0; i <= n; i++) { if (i === n && o.top === false) break; g.use(m).box(0, y0 + i * step + t / 2, 0, w - (o.sides === false ? 0 : t * 2), t, d - 0.004); if (i < n) out.push([y0 + i * step + t, step - t]); }
  if (o.back !== undefined) g.use(o.back).box(0, h / 2, -d / 2 + 0.004, w - t * 2, h, 0.006); return out;
}
/** Cabinet fronts: a run of `n` doors or drawers with a reveal, on a carcass. */
export function cabinet(g: Geo, m: M, handle: M | -1, cx: number, y: number, cz: number, w: number, h: number, d: number, n: number, o: { drawers?: number; shaker?: boolean; hv?: 'v' | 'h' | 'top'; gap?: number } = {}): void {
  const gap = o.gap ?? 0.004, z = cz + d / 2, dw = w / n, rows = o.drawers ?? 1, dh = h / rows; g.use(m).box(cx, y + h / 2, cz - 0.012, w, h, d - 0.024);
  for (let i = 0; i < n; i++) for (let j = 0; j < rows; j++) { const x = cx - w / 2 + dw * (i + 0.5), yy = y + dh * (j + 0.5), a = dw - gap, b = dh - gap; g.use(m); if (o.shaker) { const r = Math.min(0.07, b * 0.28); g.box(x, yy, z - 0.014, a, b, 0.012); for (const s of [-1, 1]) { g.box(x + (s * (a - r)) / 2, yy, z - 0.004, r, b, 0.009); g.box(x, yy + (s * (b - r)) / 2, z - 0.004, a - r * 2, r, 0.009); } } else g.bevelBox(x, yy, z - 0.01, a, b, 0.02, 0.0025); if (handle !== -1) { g.use(handle); const hv = o.hv ?? (rows > 1 ? 'h' : 'v'); if (hv === 'v') { const hx = x + (i % 2 ? -1 : 1) * (a / 2 - 0.045); rod(g, [hx, yy - 0.07, z + 0.025], [hx, yy + 0.07, z + 0.025], 0.0055, 7); for (const s of [-1, 1]) rod(g, [hx, yy + s * 0.055, z], [hx, yy + s * 0.055, z + 0.025], 0.004, 5); } else { const hy = hv === 'top' ? yy + b / 2 - 0.05 : yy + b * 0.2; rod(g, [x - 0.08, hy, z + 0.025], [x + 0.08, hy, z + 0.025], 0.0055, 7); for (const s of [-1, 1]) rod(g, [x + s * 0.065, hy, z], [x + s * 0.065, hy, z + 0.025], 0.004, 5); } } }
}
/** Panelled door in its casing, facing +Z. */
export function door(g: Geo, m: M, casing: M, metal: M, o: { w?: number; h?: number; panels?: number; glass?: M; swing?: number } = {}): void {
  const w = o.w ?? 0.86, h = o.h ?? 2.1; g.use(casing); for (const s of [-1, 1]) g.bevelBox(s * (w / 2 + 0.045), (h + 0.09) / 2, 0.012, 0.09, h + 0.09, 0.03, 0.004); g.bevelBox(0, h + 0.045, 0.012, w + 0.18, 0.09, 0.034, 0.004);
  if (o.glass !== undefined) { g.use(o.glass).box(0, h / 2 + 0.05, 0.008, w - 0.24, h - 0.4, 0.006); g.use(m); for (const s of [-1, 1]) { g.box(s * (w / 2 - 0.06), h / 2, 0.012, 0.12, h, 0.04); } g.box(0, 0.12, 0.012, w - 0.24, 0.24, 0.04); g.box(0, h - 0.07, 0.012, w - 0.24, 0.14, 0.04); } else { g.use(m).box(0, h / 2, 0.008, w, h, 0.016); const n = o.panels ?? 3, ph = (h - 0.12 * (n + 1)) / n; for (let i = 0; i < n; i++) { const y = 0.12 + i * (ph + 0.12); for (const s of [-1, 1]) { const pw = w / 2 - 0.16; g.box(s * (w / 4 - 0.01), y + ph / 2, 0.017, pw, ph, 0.006); g.bevelBox(s * (w / 4 - 0.01), y + ph / 2, 0.02, pw - 0.05, ph - 0.05, 0.012, 0.005); } } }
  g.use(metal); g.cylinder([w / 2 - 0.07, 1.0, 0.02], [w / 2 - 0.07, 1.0, 0.06], 0.011, 0.011, 10); rod(g, [w / 2 - 0.07, 1.0, 0.06], [w / 2 - 0.18, 1.0, 0.06], 0.009, 8); g.cylinder([w / 2 - 0.07, 1.0, 0.017], [w / 2 - 0.07, 1.0, 0.024], 0.026, 0.026, 14);
}
/** Round spiral duct with hangers along z. */
export function duct(R: Room, x: number, y: number, z0: number, z1: number, r: number, m: M): void { const g = R.g; g.use(m).cylinder([x, y, z0], [x, y, z1], r, r, 26, true); const L = Math.abs(z1 - z0), n = Math.floor(L / 1.1); for (let i = 0; i <= n; i++) { const z = z0 + ((z1 - z0) * (i + 0.35)) / (n + 0.7); g.use(m).cylinder([x, y, z - 0.02], [x, y, z + 0.02], r + 0.012, r + 0.012, 26, true); g.use(R.mat({ c: '#6d6d6d', m: 1, r: 0.4 })); for (const s of [-1, 1]) rod(g, [x + s * r * 0.75, y + r * 0.66, z], [x + s * r * 0.75, R.h, z], 0.003, 4); } }
