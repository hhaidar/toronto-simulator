/**
 * What the cabins of modern.ts are made of: paints, cushions with round edges, plates, frames, seams, knobs and grilles. Metres; `m` puts something into the cabin that looks along its own +Z.
 * Large surfaces are duller than 0.62 on purpose: whatever is glossier sends a ray for every pixel, and the cabin itself is not among the things rays can hit, so a shiny dashboard would mirror the street through its own doors.
 */
import { Geo, m4, v3, type V2, type V3 } from '../../core/geo.ts';
import { defineMaterial, Emit, type MatDef } from '../../core/materials.ts';
import { text } from '../../models/vehicles/kit/parts.ts';
import { C, mix, strip } from '../cockpit.ts';

/** (The names begin like those of cockpit.ts: that is how world/mats.ts knows that no rain and no dust gets here.) */
const mat = (name: string, color: V3, rough: number, more: Partial<MatDef> = {}): number => defineMaterial(`cockpit.modern.${name}`, { color, rough, noSnow: true, ...more });
/** A picture on a screen: mostly paint, so that it is bright by day and only glows at night. */
const lit = (name: string, color: V3, glow: number): number => mat(`screen.${name}`, color, 0.66, { emissive: color, emit: glow, channel: Emit.Always });
export const M = {
  pale: mat('pale', [0.79, 0.765, 0.725], 0.72), felt: mat('felt', [0.36, 0.35, 0.34], 0.95), ash: mat('ash', [0.79, 0.67, 0.51], 0.68), grain: mat('ash.grain', [0.66, 0.52, 0.37], 0.72),
  blue: mat('blue', [0.155, 0.175, 0.205], 0.86), tweed: mat('tweed', [0.37, 0.39, 0.42], 0.97), night: mat('night', [0.135, 0.135, 0.145], 0.84), copper: mat('copper', [0.74, 0.42, 0.27], 0.63, { metal: 0.55 }),
  suede: mat('suede', [0.165, 0.165, 0.172], 1), accent: mat('accent', [0.9, 0.35, 0.035], 0.66), tan: mat('tan', [0.53, 0.315, 0.17], 0.68), cognac: mat('cognac', [0.33, 0.185, 0.1], 0.74), hide: mat('hide', [0.1, 0.1, 0.105], 0.68),
  walnut: mat('walnut', [0.27, 0.145, 0.075], 0.63), burr: mat('walnut.burr', [0.16, 0.08, 0.04], 0.63), carbon: mat('carbon', [0.075, 0.077, 0.082], 0.64), bottle: mat('bottle', [0.68, 0.8, 0.88], 0.2),
  lake: lit('lake', [0.5, 0.71, 0.86], 0.16), lawn: lit('lawn', [0.62, 0.8, 0.58], 0.15), amber: lit('amber', [0.96, 0.66, 0.24], 0.5),
  /** Small words beside the figures: bright enough to be read at night. */ label: lit('label', [0.5, 0.58, 0.72], 1.1), ink: lit('ink', [0.045, 0.05, 0.06], 0.3), card: lit('card', [0.13, 0.14, 0.16], 0.45),
  glow: mat('glow', [0.3, 0.5, 0.52], 0.6, { emissive: [0.12, 0.72, 0.8], emit: 1.1, channel: Emit.Night }), soft: mat('glow.white', [0.7, 0.68, 0.62], 0.6, { emissive: [1, 0.86, 0.68], emit: 0.9, channel: Emit.Night }),
} as const;

/** A direction, for matrices that only turn and shift. */ export const turnedBy = (m: number[], n: V3): V3 => [m[0]! * n[0] + m[4]! * n[1] + m[8]! * n[2], m[1]! * n[0] + m[5]! * n[1] + m[9]! * n[2], m[2]! * n[0] + m[6]! * n[1] + m[10]! * n[2]];
/** `m`, and then further by x, y, z, and round its own X, Y, Z. */ export const by = (m: number[], x: number, y: number, z: number, rx = 0, ry = 0, rz = 0): number[] => { let q = m4.mul(m, m4.translate(x, y, z)); if (ry) q = m4.mul(q, m4.rotY(ry)); if (rx) q = m4.mul(q, m4.rotX(rx)); if (rz) q = m4.mul(q, m4.rotZ(rz)); return q; };

/** A box with round edges: a globe pulled apart at its equators. Far fewer corners than a chamfered box, and light runs softly over it. */
export function pad(g: Geo, m: number[], sx: number, sy: number, sz: number, r: number | V3, material: number, k = 2): void {
  const h = [sx / 2, sy / 2, sz / 2], R = [0, 1, 2].map((i) => Math.min(typeof r === 'number' ? r : r[i]!, h[i]! * 0.999)), ids: number[][] = []; g.use(material);
  for (const up of [-1, 1]) for (let j = 0; j <= k; j++) {
    const p = (((up < 0 ? -1 : 0) + j / k) * Math.PI) / 2, cp = Math.cos(p), sp = Math.sin(p), row: number[] = [];
    for (let q = 0; q < 4; q++) for (let i = 0; i <= k; i++) {
      const a = ((q + i / k) * Math.PI) / 2, c = Math.cos(a) * cp, s = Math.sin(a) * cp, X = q === 0 || q === 3 ? 1 : -1, Z = q < 2 ? 1 : -1;
      row.push(g.v(m4.point(m, [X * (h[0]! - R[0]!) + R[0]! * c, up * (h[1]! - R[1]!) + R[1]! * sp, Z * (h[2]! - R[2]!) + R[2]! * s]), turnedBy(m, v3.norm([c / R[0]!, sp / R[1]!, s / R[2]!]))));
    }
    ids.push(row);
  }
  const n = 4 * (k + 1), w = k + 1, low = ids[0]!, top = ids[ids.length - 1]!;
  for (let j = 0; j + 1 < ids.length; j++) for (let i = 0; i < n; i++) { const a = ids[j]![i]!, b = ids[j]![(i + 1) % n]!, c = ids[j + 1]![(i + 1) % n]!, d = ids[j + 1]![i]!; g.tri(a, d, c).tri(a, c, b); }
  g.tri(top[0]!, top[3 * w]!, top[2 * w]!).tri(top[0]!, top[2 * w]!, top[w]!); g.tri(low[0]!, low[w]!, low[2 * w]!).tri(low[0]!, low[2 * w]!, low[3 * w]!);
}

/** A rectangle with round corners, counter-clockwise as one looks at it. */
export const outline = (w: number, h: number, r: number, k = 4): V2[] => { const out: V2[] = [], R = Math.min(r, w / 2, h / 2); for (let q = 0; q < 4; q++) for (let i = 0; i <= k; i++) { const a = ((q + i / k) * Math.PI) / 2; out.push([(q === 0 || q === 3 ? 1 : -1) * (w / 2 - R) + R * Math.cos(a), (q < 2 ? 1 : -1) * (h / 2 - R) + R * Math.sin(a)]); } return out; };
/** A flat convex shape, whichever way round. */
export function area(g: Geo, m: number[], pts: readonly Readonly<V2>[], material: number, lift: number): void { if (pts.length < 3) return; const n = turnedBy(m, [0, 0, 1]); let turn = 0; for (let i = 0; i < pts.length; i++) { const [a, b] = pts[i]!, [c, d] = pts[(i + 1) % pts.length]!; turn += a * d - b * c; } g.use(material); const ids = pts.map(([u, v]) => g.v(m4.point(m, [u, v, lift]), n, u, v)); for (let i = 1; i + 1 < ids.length; i++) if (turn > 0) g.tri(ids[0]!, ids[i]!, ids[i + 1]!); else g.tri(ids[0]!, ids[i + 1]!, ids[i]!); }
export const tile = (g: Geo, m: number[], u: number, v: number, w: number, h: number, r: number, material: number, lift: number): void => area(g, m, outline(w, h, r, 3).map(([x, y]): V2 => [x + u, y + v]), material, lift);
export const dot = (g: Geo, m: number[], u: number, v: number, r: number, material: number, lift: number, n = 14): void => area(g, m, Array.from({ length: n }, (_, i): V2 => [u + Math.cos((i / n) * 2 * Math.PI) * r, v + Math.sin((i / n) * 2 * Math.PI) * r]), material, lift);
/** A piece of a ring, flat, from angle to angle. */
export function arc(g: Geo, m: number[], u: number, v: number, r0: number, r1: number, a0: number, a1: number, material: number, lift: number, n = 16): void { const N = turnedBy(m, [0, 0, 1]); g.use(material); let p = -1, q = -1; for (let i = 0; i <= n; i++) { const a = mix(a0, a1, i / n), c = Math.cos(a), s = Math.sin(a), x = g.v(m4.point(m, [u + c * r0, v + s * r0, lift]), N), y = g.v(m4.point(m, [u + c * r1, v + s * r1, lift]), N); if (i) g.tri(p, q, y).tri(p, y, x); p = x; q = y; } }
/** A plate with round corners; its face lies at 0 and looks along +Z. */
export function slab(g: Geo, m: number[], w: number, h: number, r: number, d: number, b: number, material: number, face = material): void {
  const row = (q: number, z: number): V3[] => outline(w - 2 * q, h - 2 * q, Math.max(0.0005, r - q)).map(([x, y]): V3 => [x, y, z]); g.append(new Geo().use(material).loft([row(0, -d), row(0, -b), row(b * 0.3, -b * 0.3), row(b, 0)], { closed: true }), m); area(g, m, outline(w - 2 * b, h - 2 * b, Math.max(0.0005, r - b)), face, 0);
}
/** A frame around a hole, `t` wide, whose inside goes back by `d`. */
export function frame(g: Geo, m: number[], w: number, h: number, r: number, t: number, d: number, material: number): void { const b = Math.min(t * 0.3, 0.002), row = (q: number, z: number): V3[] => outline(w - 2 * q, h - 2 * q, Math.max(0.0005, r - q)).map(([x, y]): V3 => [x, y, z]); g.append(new Geo().use(material).loft([row(0, -d), row(0, -b), row(b, 0), row(t - b, 0), row(t, -b), row(t, -d)], { closed: true }), m); }

/** Words and figures, middle at (u, v). */ export const say = (g: Geo, m: number[], s: string, u: number, v: number, h: number, material: number, lift: number, stroke = 0.14): void => { g.use(material); text(g, s, m4.point(m, [u, v, lift]), turnedBy(m, [1, 0, 0]), turnedBy(m, [0, 1, 0]), h, stroke); };
/** The letters of km/h, which the font of the lorries does not have. */
export function kmh(g: Geo, m: number[], u: number, v: number, h: number, material: number, lift: number): void { const S = [[0, 0, 0, 1], [0, 0.28, 0.32, 0.64], [0.1, 0.38, 0.36, 0], [0.56, 0, 0.56, 0.66], [0.56, 0.6, 1.08, 0.6], [0.82, 0, 0.82, 0.6], [1.08, 0, 1.08, 0.64], [1.28, -0.1, 1.6, 1.04], [1.8, 0, 1.8, 1], [1.8, 0.6, 2.14, 0.6], [2.14, 0, 2.14, 0.64]] as const; for (const [a, b, c, d] of S) strip(g, m, u + (a - 1.07) * h, v + (b - 0.5) * h, u + (c - 1.07) * h, v + (d - 0.5) * h, h * 0.12, material, lift); }
/** A temperature: 21 with its small circle. */ export const degrees = (g: Geo, m: number[], t: string, u: number, v: number, h: number, material: number, lift: number): void => { say(g, m, t, u, v, h, material, lift); const r = h * 0.14; arc(g, m, u + (t.length * 0.41 + 0.12) * h, v + h * 0.36, r * 0.5, r, 0, 2 * Math.PI, material, lift, 10); };

/** Points along a line, so many metres apart, with the way it runs there. */
function* along(pts: V3[], step: number, long: number): Generator<[number, V3, V3]> { const S = [0]; for (let i = 1; i < pts.length; i++) S.push(S[i - 1]! + v3.len(v3.sub(pts[i]!, pts[i - 1]!))); let k = 1; const P = (s: number): V3 => { while (k > 1 && S[k - 1]! > s) k--; while (k < pts.length - 1 && S[k]! < s) k++; return v3.lerp(pts[k - 1]!, pts[k]!, (s - S[k - 1]!) / (S[k]! - S[k - 1]! || 1)); }; for (let s = step - long; s + long <= S[S.length - 1]!; s += step) yield [k - 1, P(s), P(s + long)]; }
type Up = V3 | ((i: number) => V3);
/** Thread, stitch by stitch, over a surface that looks along `up`. */
export function stitch(g: Geo, pts: V3[], up: Up, material: number, wide = 0.0018, long = 0.0085, gap = 0.0055): void { g.use(material); for (const [i, a, b] of along(pts, long + gap, long)) { const n = typeof up === 'function' ? up(i) : up, s = v3.scale(v3.norm(v3.cross(n, v3.sub(b, a))), wide / 2), l = v3.scale(n, 0.0013); g.quad(v3.add(v3.sub(a, s), l), v3.add(v3.sub(b, s), l), v3.add(v3.add(b, s), l), v3.add(v3.add(a, s), l)); } }
/** A line without gaps: a joint, a piping, a strip of light. */
export function line(g: Geo, pts: V3[], up: Up, wide: number, material: number, lift = 0.0009): void { g.use(material); let p = -1, q = -1; pts.forEach((a, i) => { const n = typeof up === 'function' ? up(i) : up, t = v3.sub(pts[Math.min(pts.length - 1, i + 1)]!, pts[Math.max(0, i - 1)]!), s = v3.scale(v3.norm(v3.cross(n, t)), wide / 2), c = v3.add(a, v3.scale(n, lift)), x = g.v(v3.sub(c, s), n), y = g.v(v3.add(c, s), n); if (i) g.tri(p, x, y).tri(p, y, q); p = x; q = y; }); }

/** Something round that stands on a surface, turned by hand: ribs around it if `ribs`, a face of its own, a mark. */
export function knob(g: Geo, m: number[], r: number, h: number, material: number, face: number, ribs = 0, mark = 0): void {
  const n = ribs ? ribs * 2 : 28, row = (q: number, z: number, rib: boolean): V3[] => Array.from({ length: n }, (_, i): V3 => { const a = (i / n) * 2 * Math.PI, k = q * (rib && i % 2 ? 0.955 : 1); return [Math.cos(a) * k, Math.sin(a) * k, z]; }), b = Math.min(r, h) * 0.12;
  g.append(new Geo().use(material).loft([row(r, 0, !!ribs), row(r, h - b, !!ribs), row(r - b * 0.4, h - b * 0.3, false), row(r - b * 1.4, h, false)], { closed: true }), m); dot(g, m, 0, 0, r - b * 1.4, face, h, 24); if (mark) strip(g, m, 0, r * 0.45, 0, r * 0.82, r * 0.09, mark, h + 0.0006);
}
/** A ring that lies on a surface like a wire. */ export const wire = (g: Geo, m: number[], r: number, t: number, material: number, z = 0, n = 36): void => { g.append(new Geo().use(material).tube(Array.from({ length: n + 1 }, (_, i): V3 => [Math.cos((i / n) * 2 * Math.PI) * r, Math.sin((i / n) * 2 * Math.PI) * r, z]), t, 6, false), m); };
/** An air vent: a frame, darkness, vanes across it and one upright that is moved by a small tab. */
export function grille(g: Geo, m: number[], w: number, h: number, r: number, vanes: number, rim: number, vane: number, tab = vane): void {
  area(g, m, outline(w - 0.004, h - 0.004, r), C.gap, -0.016); frame(g, m, w + 0.01, h + 0.01, r + 0.004, 0.006, 0.018, rim); for (let i = 0; i < vanes; i++) pad(g, by(m, 0, mix(-h / 2, h / 2, (i + 0.5) / vanes), -0.007, 0.32), w - 0.003, Math.min(0.0034, (h / vanes) * 0.3), 0.012, 0.0012, vane, 1); pad(g, by(m, w * 0.12, 0, -0.0035), 0.007, 0.011, 0.007, 0.002, tab, 1);
}
/** Small holes in rows, as over a loudspeaker. */
export function holes(g: Geo, m: number[], r: number, step: number, material: number): void { const n = Math.floor(r / step); for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) { const u = (i + (j % 2 ? 0.5 : 0)) * step, v = j * step * 0.87; if (Math.hypot(u, v) < r - step * 0.4) area(g, m, [[u - step * 0.24, v], [u, v - step * 0.24], [u + step * 0.24, v], [u, v + step * 0.24]], material, 0.0007); } }
/** A paper cup with a lid, standing on y = 0. */
export function cup(g: Geo, m: number[], paper: number, sleeve: number): void { const q = new Geo().use(paper).cylinder([0, 0, 0], [0, 0.098, 0], 0.027, 0.0385, 24, false).use(sleeve).cylinder([0, 0.03, 0], [0, 0.074, 0], 0.0312, 0.0363, 24, false).use(C.hard).cylinder([0, 0.096, 0], [0, 0.104, 0], 0.0405, 0.0395, 24).cylinder([0, 0.104, 0], [0, 0.112, 0], 0.034, 0.032, 24); q.use(C.gap).disc([0, 0.1125, -0.022], [0, 1, 0], 0.0035, 8); g.append(q, m); }
/** Water in a clear bottle with a plain label. */
export function bottle(g: Geo, m: number[]): void { g.append(new Geo().use(M.bottle).lathe(0, 0, [[0.026, 0], [0.031, 0.006], [0.031, 0.05], [0.0295, 0.055], [0.031, 0.06], [0.031, 0.125], [0.027, 0.15], [0.014, 0.172], [0.0125, 0.182]], 20).use(C.lit).cylinder([0, 0.066, 0], [0, 0.112, 0], 0.0316, 0.0316, 20, false).use(M.lake).cylinder([0, 0.074, 0], [0, 0.086, 0], 0.0319, 0.0319, 20, false).use(M.pale).cylinder([0, 0.18, 0], [0, 0.197, 0], 0.0142, 0.0138, 18), m); }
/** A telephone that lies on its back. */
export function phone(g: Geo, m: number[]): void { pad(g, by(m, 0, 0.004, 0), 0.072, 0.008, 0.15, [0.009, 0.003, 0.009], C.gloss, 2); }
/** The edges of a honeycomb in a box, `a` long. Only whole cells, and every edge once: a pattern that is cut off at the border looks like a mistake. */
export function comb(a: number, u0: number, v0: number, u1: number, v1: number): [V2, V2][] {
  const dx = a * 1.5, dy = a * Math.sqrt(3), n = Math.floor((u1 - u0 - 2 * a) / dx) + 1, m = Math.floor((v1 - v0) / dy), us = (u0 + u1) / 2 - ((n - 1) * dx) / 2, vs = (v0 + v1) / 2 - ((m - 1) * dy) / 2, seen = new Set<string>(), found: [V2, V2][] = [];
  for (let i = 0; i < n; i++) for (let j = 0; j < (i & 1 ? m - 1 : m); j++) for (let e = 0; e < 6; e++) { const at = (k: number): V2 => [us + i * dx + Math.cos((k * Math.PI) / 3) * a, vs + (j + (i & 1) / 2) * dy + Math.sin((k * Math.PI) / 3) * a], p = at(e), q = at(e + 1), key = `${Math.round((p[0] + q[0]) * 1e4)},${Math.round((p[1] + q[1]) * 1e4)}`; if (!seen.has(key)) { seen.add(key); found.push([p, q]); } }
  return found;
}
