/** Brushes and cans for the street art: everything is drawn by code on a 2D canvas. Runs in the browser, see client.ts. */
import { rng } from '../../src/core/geo.ts';

export type G = OffscreenCanvasRenderingContext2D;
export type P2 = [number, number];
export type R = () => number;
export { rng };
export const TAU = Math.PI * 2;
export const canvas = (w: number, h: number): G => new OffscreenCanvas(w, h).getContext('2d')!;
export const pick = <T>(r: R, a: readonly T[]): T => a[Math.floor(r() * a.length) % a.length]!;
export const span = (r: R, a: number, b: number): number => a + (b - a) * r();
export const mix = (a: string, b: string, t: number): string => { const p = (s: string, i: number) => parseInt(s.slice(i, i + 2), 16); return `#${[1, 3, 5].map((i) => Math.round(p(a, i) + (p(b, i) - p(a, i)) * t).toString(16).padStart(2, '0')).join('')}`; };
export const alpha = (c: string, a: number): string => c + Math.round(Math.max(0, Math.min(1, a)) * 255).toString(16).padStart(2, '0');
export const at = (g: G, x: number, y: number, f: () => void, s = 1, rot = 0, sy = s): void => { g.save(); g.translate(x, y); if (rot) g.rotate(rot); g.scale(s, sy); f(); g.restore(); };

// ---- shapes -------------------------------------------------------------------------------------------------------------
/** Smooth curve through the points; `k` = 1 comes closest to circles. */
export function curve(p: readonly P2[], closed = true, k = 0.9): Path2D {
  k *= 0.56; const o = new Path2D(), n = p.length, q = (i: number): P2 => (closed ? p[(i + n) % n]! : p[Math.max(0, Math.min(n - 1, i))]!); o.moveTo(...p[0]!);
  for (let i = 0; i < (closed ? n : n - 1); i++) { const a = q(i - 1), b = q(i), c = q(i + 1), d = q(i + 2); o.bezierCurveTo(b[0] + ((c[0] - a[0]) * k) / 3, b[1] + ((c[1] - a[1]) * k) / 3, c[0] - ((d[0] - b[0]) * k) / 3, c[1] - ((d[1] - b[1]) * k) / 3, c[0], c[1]); }
  if (closed) o.closePath(); return o;
}
export const soft = (p: readonly P2[], closed = true): Path2D => curve(p, closed, 1);
export function poly(p: readonly P2[], closed = true): Path2D { const o = new Path2D(); p.forEach(([x, y], i) => (i ? o.lineTo(x, y) : o.moveTo(x, y))); if (closed) o.closePath(); return o; }
export function oval(x: number, y: number, rx: number, ry = rx, rot = 0): Path2D { const o = new Path2D(); o.ellipse(x, y, rx, ry, rot, 0, TAU); return o; }
export function star(x: number, y: number, r: number, n = 5, inner = 0.45, rot = -Math.PI / 2): Path2D { return poly(Array.from({ length: n * 2 }, (_, i): P2 => { const a = rot + (i * Math.PI) / n, q = i % 2 ? r * inner : r; return [x + Math.cos(a) * q, y + Math.sin(a) * q]; })); }
export interface Tube { path: Path2D; at(t: number): { x: number; y: number; nx: number; ny: number; w: number } }
/** A ribbon of changing width along a smooth line: tails, arms, hair, tentacles. */
export function tube(line: readonly P2[], w: (t: number) => number, n = 48): Tube {
  const q = (i: number): P2 => line[Math.max(0, Math.min(line.length - 1, i))]!, C: P2[] = [];
  for (let i = 0; i <= n; i++) { const s = (i / n) * (line.length - 1), k = Math.min(line.length - 2, Math.floor(s)), t = s - k, [a, b, c, d] = [q(k - 1), q(k), q(k + 1), q(k + 2)], f = (j: 0 | 1) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t); C.push([f(0), f(1)]); }
  const N = C.map((_, i): P2 => { const a = C[Math.max(0, i - 1)]!, b = C[Math.min(n, i + 1)]!, l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; });
  const L: P2[] = [], Q: P2[] = []; C.forEach((c, i) => { const h = w(i / n) / 2; L.push([c[0] + N[i]![0] * h, c[1] + N[i]![1] * h]); Q.unshift([c[0] - N[i]![0] * h, c[1] - N[i]![1] * h]); });
  return { path: poly([...L, ...Q]), at: (t) => { const i = Math.max(0, Math.min(n, Math.round(t * n))); return { x: C[i]![0], y: C[i]![1], nx: N[i]![0], ny: N[i]![1], w: w(t) }; } };
}

// ---- paint --------------------------------------------------------------------------------------------------------------
export const fill = (g: G, p: Path2D, c: string | CanvasGradient): void => { g.fillStyle = c; g.fill(p); };
export const ink = (g: G, p: Path2D, w: number, c: string): void => { g.lineJoin = g.lineCap = 'round'; g.strokeStyle = c; g.lineWidth = w; g.stroke(p); };
/** Contour that is heavier below and to the right, as a hand draws it. */
export const contour = (g: G, p: Path2D, w: number, c = '#15121c'): void => { ink(g, p, w, c); g.save(); g.translate(w * 0.28, w * 0.34); ink(g, p, w * 0.75, c); g.restore(); };
export const inside = (g: G, p: Path2D, f: () => void): void => { g.save(); g.clip(p); f(); g.restore(); };
export const blurred = (g: G, r: number, f: () => void): void => { g.save(); g.filter = `blur(${r}px)`; f(); g.restore(); };
/** Fill with soft light from the upper left and shade at the lower right: the look of a well handled can. */
export function vol(g: G, p: Path2D, base: string, light: string, dark: string, r = 14, k = 0.8): void {
  fill(g, p, base); inside(g, p, () => blurred(g, r * 0.7, () => { g.save(); g.translate(-r * 0.55, -r * 0.6); ink(g, p, r * 1.7, alpha(dark, k)); g.restore(); g.translate(r * 0.6, r * 0.65); ink(g, p, r * 1.1, alpha(light, k)); }));
}
export function fog(g: G, x: number, y: number, r: number, c: string, a = 0.6, ry = r): void { g.save(); g.translate(x, y); g.scale(1, ry / r); const q = g.createRadialGradient(0, 0, 0, 0, 0, r); q.addColorStop(0, alpha(c, a)); q.addColorStop(0.45, alpha(c, a * 0.62)); q.addColorStop(1, alpha(c, 0)); g.fillStyle = q; g.fillRect(-r, -r, 2 * r, 2 * r); g.restore(); }
export const ramp = (g: G, y0: number, y1: number, ...c: string[]): CanvasGradient => { const q = g.createLinearGradient(0, y0, 0, y1); c.forEach((s, i) => q.addColorStop(i / (c.length - 1), s)); return q; };
export const across = (g: G, x0: number, x1: number, ...c: string[]): CanvasGradient => { const q = g.createLinearGradient(x0, 0, x1, 0); c.forEach((s, i) => q.addColorStop(i / (c.length - 1), s)); return q; };
/** Fine drops around a place. */
export function specks(g: G, r: R, x: number, y: number, rad: number, n: number, c: string, s = 1.6): void { g.fillStyle = c; for (let i = 0; i < n; i++) { const a = r() * TAU, d = rad * Math.sqrt(r()) * (0.6 + 0.8 * r()), q = s * (0.35 + r() * r() * 1.6); g.beginPath(); g.arc(x + Math.cos(a) * d, y + Math.sin(a) * d, q, 0, TAU); g.fill(); } }
export function drip(g: G, x: number, y: number, len: number, w: number, c: string): void { g.strokeStyle = g.fillStyle = c; g.lineCap = 'round'; g.lineWidth = w; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + len); g.stroke(); g.beginPath(); g.ellipse(x, y + len, w * 0.75, w * 1.15, 0, 0, TAU); g.fill(); }
/** Raster of dots that shrink from one side to the other. */
export function halftone(g: G, x: number, y: number, w: number, h: number, step: number, c: string, size: (u: number, v: number) => number): void { g.fillStyle = c; for (let j = 0, q = y; q < y + h; j++, q += step * 0.87) for (let p = x + (j % 2 ? step / 2 : 0); p < x + w; p += step) { const s = size((p - x) / w, (q - y) / h) * step * 0.55; if (s > 0.6) { g.beginPath(); g.arc(p, q, s, 0, TAU); g.fill(); } } }
/** Stripes of light from one point. */
export function beams(g: G, x: number, y: number, r: number, n: number, c: string, rot = 0): void { g.fillStyle = c; for (let i = 0; i < n; i++) { const a = rot + (i / n) * TAU, b = a + Math.PI / n; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); g.lineTo(x + Math.cos(b) * r, y + Math.sin(b) * r); g.fill(); } }
/** Little sparkle on something shiny. */
export function glint(g: G, x: number, y: number, r: number, c = '#ffffff'): void { fog(g, x, y, r * 0.8, c, 0.8); fill(g, star(x, y, r, 4, 0.14), c); }
/** Last pass over a painting: rolled and sprayed paint is never quite even. */
export function weather(g: G, r: R, W: number, H: number, k = 1): void {
  g.save(); g.globalCompositeOperation = 'source-atop'; for (let i = 0; i < 46 * k; i++) fog(g, r() * W, r() * H, span(r, 30, 150), r() < 0.5 ? '#000000' : '#ffffff', 0.05 * k, span(r, 20, 90));
  for (let i = 0; i < 900 * k; i++) { g.fillStyle = r() < 0.5 ? `rgba(0,0,0,${0.05 + r() * 0.1})` : `rgba(255,255,255,${0.05 + r() * 0.1})`; const s = 0.5 + r() * 1.4; g.fillRect(r() * W, r() * H, s, s); } g.restore();
}

// ---- letters as outlines ------------------------------------------------------------------------------------------------
/** Outlines of a TrueType font, in em, y up. */
export interface Face { glyph(ch: string): { c: P2[][]; adv: number } }
export function parseTtf(buf: ArrayBuffer): Face {
  const d = new DataView(buf), T: Record<string, number> = {}; for (let i = 0, n = d.getUint16(4); i < n; i++) { const o = 12 + i * 16; T[String.fromCharCode(...[0, 1, 2, 3].map((k) => d.getUint8(o + k)))] = d.getUint32(o + 8); }
  const em = d.getUint16(T.head! + 18), long = d.getInt16(T.head! + 50) === 1, nh = d.getUint16(T.hhea! + 34); let cm = 0;
  for (let i = 0, n = d.getUint16(T.cmap! + 2); i < n; i++) { const o = T.cmap! + 4 + i * 8, p = T.cmap! + d.getUint32(o + 4); if (d.getUint16(p) === 4) cm = p; } if (!cm) throw new Error('no usable character map');
  const seg = d.getUint16(cm + 6) / 2, index = (u: number): number => { for (let i = 0; i < seg; i++) { if (u > d.getUint16(cm + 14 + i * 2)) continue; const s = d.getUint16(cm + 16 + seg * 2 + i * 2); if (u < s) return 0; const dl = d.getInt16(cm + 16 + seg * 4 + i * 2), ro = cm + 16 + seg * 6 + i * 2, r = d.getUint16(ro); if (!r) return (u + dl) & 0xffff; const g = d.getUint16(ro + r + (u - s) * 2); return g ? (g + dl) & 0xffff : 0; } return 0; };
  const loca = (i: number) => T.glyf! + (long ? d.getUint32(T.loca! + i * 4) : d.getUint16(T.loca! + i * 2) * 2);
  const outline = (id: number, depth = 0): P2[][] => {
    let o = loca(id); if (loca(id + 1) === o || depth > 4) return []; const nc = d.getInt16(o); o += 10;
    if (nc < 0) { const out: P2[][] = []; for (let more = true; more; ) { const f = d.getUint16(o), gi = d.getUint16(o + 2); o += 4; let x: number, y: number; if (f & 1) { x = d.getInt16(o); y = d.getInt16(o + 2); o += 4; } else { x = d.getInt8(o); y = d.getInt8(o + 1); o += 2; } let a = 1, b = 0, c = 0, e = 1; const F = () => { const v = d.getInt16(o) / 16384; o += 2; return v; }; if (f & 8) a = e = F(); else if (f & 64) { a = F(); e = F(); } else if (f & 128) { a = F(); b = F(); c = F(); e = F(); } for (const r of outline(gi, depth + 1)) out.push(r.map(([p, q]): P2 => [p * a + q * c + (f & 2 ? x / em : 0), p * b + q * e + (f & 2 ? y / em : 0)])); more = !!(f & 32); } return out; }
    const ends = Array.from({ length: nc }, (_, i) => d.getUint16(o + i * 2)); o += nc * 2; o += 2 + d.getUint16(o); const n = ends.at(-1)! + 1, fl: number[] = []; while (fl.length < n) { const f = d.getUint8(o++); fl.push(f); if (f & 8) for (let r = d.getUint8(o++); r > 0; r--) fl.push(f); }
    const co = (s: number, same: number) => { let v = 0; return fl.map((f) => { if (f & s) { const q = d.getUint8(o++); v += f & same ? q : -q; } else if (!(f & same)) { v += d.getInt16(o); o += 2; } return v / em; }); }, X = co(2, 16), Y = co(4, 32), out: P2[][] = []; let s = 0;
    for (const e of ends) {
      const m = e - s + 1, P = Array.from({ length: m }, (_, i) => ({ x: X[s + i]!, y: Y[s + i]!, on: !!(fl[s + i]! & 1) })), Q: typeof P = []; s = e + 1; if (m < 3) continue; P.forEach((p, i) => { Q.push(p); const q = P[(i + 1) % m]!; if (!p.on && !q.on) Q.push({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2, on: true }); });
      const k = Q.findIndex((p) => p.on), W = [...Q.slice(k), ...Q.slice(0, k)], r: P2[] = []; for (let i = 0; i < W.length; i++) { const p = W[i]!; if (p.on) { r.push([p.x, p.y]); continue; } const a = W[i - 1]!, b = W[(i + 1) % W.length]!; for (let j = 1; j < 7; j++) { const t = j / 7; r.push([(1 - t) ** 2 * a.x + 2 * t * (1 - t) * p.x + t * t * b.x, (1 - t) ** 2 * a.y + 2 * t * (1 - t) * p.y + t * t * b.y]); } } out.push(r);
    }
    return out;
  };
  return { glyph(ch) { const id = index(ch.codePointAt(0)!), k = Math.min(id, nh - 1); return { c: outline(id), adv: d.getUint16(T.hmtx! + k * 4) / em }; } };
}
/** More points on long straight edges, so that they can be bent. */
export const dense = (r: P2[], step = 0.03): P2[] => r.flatMap((p, i) => { const q = r[(i + 1) % r.length]!, n = Math.max(1, Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / step)); return Array.from({ length: n }, (_, k): P2 => [p[0] + ((q[0] - p[0]) * k) / n, p[1] + ((q[1] - p[1]) * k) / n]); });
export const shapeOf = (c: readonly P2[][]): Path2D => { const o = new Path2D(); for (const r of c) { r.forEach(([x, y], i) => (i ? o.lineTo(x, y) : o.moveTo(x, y))); o.closePath(); } return o; };
