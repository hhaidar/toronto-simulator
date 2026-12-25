/**
 * Paints and small shapes for the insides of the everyday cars: bodies with round edges, rings, plates, lettering, vents, knobs, dials, screens. Everything is drawn in a frame of its own
 * (`m`): x to the right, y up, z towards whoever looks at it. Corners are shared wherever a surface is round, because a cabin has some hundred of these parts.
 */
import { type Geo, type M4, m4, type V2, type V3 } from '../../core/geo.ts';
import { defineMaterial, Emit, type MatDef } from '../../core/materials.ts';
import { strokes } from '../../models/vehicles/kit/parts.ts';
import { at, C, DIAL, mix, REST, strip, SWEEP } from '../cockpit.ts';

/** Nothing large here is smoother than 0.63: below that every pixel sends out a ray of its own for what it mirrors, and the mirror image inside a cabin is wrong anyway. */
const mat = (name: string, color: V3, rough: number, more: Partial<MatDef> = {}): number => defineMaterial(`cockpit.family.${name}`, { color, rough, noSnow: true, ...more });
const glow = (name: string, color: V3, emissive: V3, emit: number): number => mat(name, color, 0.66, { emissive, emit, channel: Emit.Always });
export const F = {
  coal: mat('coal', [0.155, 0.156, 0.162], 0.86), ash: mat('ash', [0.255, 0.252, 0.25], 0.8), warm: mat('warm', [0.43, 0.405, 0.378], 0.82), pale: mat('pale', [0.6, 0.575, 0.54], 0.84),
  felt: mat('felt', [0.74, 0.725, 0.695], 0.95), teal: mat('teal', [0.17, 0.37, 0.4], 0.64), faded: mat('faded', [0.63, 0.595, 0.525], 0.88), dusty: mat('dusty', [0.5, 0.47, 0.415], 0.88), worn: mat('worn', [0.4, 0.395, 0.385], 0.96),
  hide: mat('hide', [0.68, 0.585, 0.465], 0.68), cocoa: mat('cocoa', [0.2, 0.155, 0.125], 0.82), walnut: mat('walnut', [0.31, 0.195, 0.125], 0.64), grain: mat('grain', [0.2, 0.12, 0.075], 0.66),
  thread: mat('thread', [0.74, 0.7, 0.63], 0.9), rubber: mat('rubber', [0.085, 0.085, 0.087], 0.92), bead: mat('bead', [0.55, 0.37, 0.21], 0.64), paper: mat('paper', [0.86, 0.85, 0.81], 0.95), grip: mat('grip', [0.095, 0.094, 0.096], 0.66),
  amber: glow('amber', [0.85, 0.45, 0.12], [1, 0.5, 0.12], 0.7), tint: glow('tint', [0.16, 0.24, 0.27], [0.2, 0.42, 0.48], 0.22), art: glow('art', [0.72, 0.36, 0.24], [0.9, 0.42, 0.26], 0.26), panel: glow('panel', [0.07, 0.08, 0.095], [0.1, 0.13, 0.17], 0.14), green: glow('green', [0.2, 0.75, 0.3], [0.25, 1, 0.4], 0.9),
} as const;

// ------------------------------------------------------------------------------------------------ bodies
const put = (g: Geo, m: M4, x: number, y: number, z: number, a: number, b: number, c: number): number => {
  const l = 1 / (Math.sqrt(a * a + b * b + c * c) || 1); a *= l; b *= l; c *= l;
  return g.v([m[0]! * x + m[4]! * y + m[8]! * z + m[12]!, m[1]! * x + m[5]! * y + m[9]! * z + m[13]!, m[2]! * x + m[6]! * y + m[10]! * z + m[14]!], [m[0]! * a + m[4]! * b + m[8]! * c, m[1]! * a + m[5]! * b + m[9]! * c, m[2]! * a + m[6]! * b + m[10]! * c]);
};
/** Triangles of a box with cut edges: three corners at each of its eight, one for each face, so that light runs round the edges. */
const BRICK = ((): number[] => {
  const o: number[] = [], id = (x: number, y: number, z: number, face: number): number => (x * 4 + y * 2 + z) * 3 + face, quad = (keep: boolean, a: number, b: number, c: number, d: number): void => { if (keep) o.push(a, b, c, a, c, d); else o.push(a, c, b, a, d, c); };
  for (const s of [0, 1]) { const p = s === 1; quad(p, id(s, 0, 1, 0), id(s, 0, 0, 0), id(s, 1, 0, 0), id(s, 1, 1, 0)); quad(p, id(0, s, 1, 1), id(1, s, 1, 1), id(1, s, 0, 1), id(0, s, 0, 1)); quad(p, id(0, 0, s, 2), id(1, 0, s, 2), id(1, 1, s, 2), id(0, 1, s, 2)); }
  for (const s of [0, 1]) for (const t of [0, 1]) { const p = s === t; quad(p, id(s, t, 1, 0), id(s, t, 0, 0), id(s, t, 0, 1), id(s, t, 1, 1)); quad(p, id(0, s, t, 1), id(0, s, t, 2), id(1, s, t, 2), id(1, s, t, 1)); quad(p, id(t, 0, s, 2), id(t, 0, s, 0), id(t, 1, s, 0), id(t, 1, s, 2)); }
  for (const x of [0, 1]) for (const y of [0, 1]) for (const z of [0, 1]) { const a = id(x, y, z, 0), b = id(x, y, z, 1), c = id(x, y, z, 2); if ((x + y + z) & 1) o.push(a, b, c); else o.push(a, c, b); }
  return o;
})();
/** A box whose edges are cut and look round. */
export function brick(g: Geo, m: M4, u: number, v: number, w: number, sx: number, sy: number, sz: number, b: number, material: number): void {
  g.use(material); const x = sx / 2, y = sy / 2, z = sz / 2, k = Math.min(b, x * 0.95, y * 0.95, z * 0.95), o = g.vertexCount;
  for (const i of [-1, 1]) for (const j of [-1, 1]) for (const l of [-1, 1]) { put(g, m, u + x * i, v + (y - k) * j, w + (z - k) * l, i, 0, 0); put(g, m, u + (x - k) * i, v + y * j, w + (z - k) * l, 0, j, 0); put(g, m, u + (x - k) * i, v + (y - k) * j, w + z * l, 0, 0, l); }
  for (let i = 0; i < BRICK.length; i += 3) g.tri(o + BRICK[i]!, o + BRICK[i + 1]!, o + BRICK[i + 2]!);
}
const pow = (v: number, p: number): number => (v < 0 ? -Math.pow(-v, p) : Math.pow(v, p));
/** A cushion: a body whose outline (`e`) and whose sides (`f`) are anything between a box (0.2) and an ellipsoid (1). `from` 0 leaves out the half that looks away. */
export function pillow(g: Geo, m: M4, u: number, v: number, w: number, sx: number, sy: number, sz: number, material: number, o: { e?: number; f?: number; seg?: number; rings?: number; from?: number } = {}): void {
  const { e = 0.42, f = 0.5, seg = 20, rings = 7, from = -1 } = o, base = g.use(material).vertexCount;
  for (let i = 0; i <= rings; i++) { const p = mix(from, 1, i / rings) * (Math.PI / 2), c = Math.max(0, Math.cos(p)), s = Math.sin(p), r = Math.pow(c, f), q = Math.pow(c, 2 - f), z = pow(s, f), n = pow(s, 2 - f);
    for (let j = 0; j <= seg; j++) { const a = (j / seg) * 2 * Math.PI, x = Math.cos(a), y = Math.sin(a); put(g, m, u + (sx / 2) * r * pow(x, e), v + (sy / 2) * r * pow(y, e), w + (sz / 2) * z, (q * pow(x, 2 - e)) / sx, (q * pow(y, 2 - e)) / sy, n / sz || (s < 0 ? -1e-3 : 1e-3)); } }
  for (let i = 0; i < rings; i++) for (let j = 0; j < seg; j++) { const a = base + i * (seg + 1) + j, d = a + seg + 1; g.tri(a, a + 1, d + 1).tri(a, d + 1, d); }
}
/** A skin over rows of points, each row running to the right (or, `closed`, once around) and the rows upwards. A row given twice makes an edge. */
export function skin(g: Geo, m: M4 | null, rows: readonly V3[][], material: number, closed = false): void {
  const nv = rows.length, nu = rows[0]!.length, base = g.use(material).vertexCount, cols = closed ? nu : nu - 1, M = m ?? ONE;
  for (let j = 0; j < nv; j++) { const row = rows[j]!, up = rows[Math.min(nv - 1, j + 1)]!, down = rows[Math.max(0, j - 1)]!;
    for (let i = 0; i <= cols; i++) { const k = closed ? i % nu : i, p = row[k]!, a = row[closed ? (k + 1) % nu : Math.min(nu - 1, k + 1)]!, b = row[closed ? (k + nu - 1) % nu : Math.max(0, k - 1)]!, c = up[k]!, d = down[k]!, ux = a[0] - b[0], uy = a[1] - b[1], uz = a[2] - b[2], vx = c[0] - d[0], vy = c[1] - d[1], vz = c[2] - d[2]; let x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; if (x * x + y * y + z * z < 1e-18) { x = 0; y = 1; z = 0; } put(g, M, p[0], p[1], p[2], x, y, z); } }
  for (let j = 0; j < nv - 1; j++) for (let i = 0; i < cols; i++) { const a = base + j * (cols + 1) + i, d = a + cols + 1; g.tri(a, a + 1, d + 1).tri(a, d + 1, d); }
}
export const ONE = m4.identity();
/** Turned on a lathe around z: [radius, height] from the foot up and in to the middle; twice the same makes an edge. */
export function turned(g: Geo, m: M4, u: number, v: number, prof: readonly V2[], seg: number, material: number): void {
  const n = prof.length, base = g.use(material).vertexCount, same = (a: V2, b: V2): boolean => a[0] === b[0] && a[1] === b[1];
  for (let j = 0; j < n; j++) { const p = prof[j]!, a = j && !same(prof[j - 1]!, p) ? prof[j - 1]! : p, b = j < n - 1 && !same(prof[j + 1]!, p) ? prof[j + 1]! : p, dr = b[0] - a[0], dz = b[1] - a[1], none = dr === 0 && dz === 0 ? 1 : 0; for (let i = 0; i <= seg; i++) { const t = (i / seg) * 2 * Math.PI, c = Math.cos(t), s = Math.sin(t); put(g, m, u + p[0] * c, v + p[0] * s, p[1], dz * c, dz * s, none - dr); } }
  for (let j = 0; j < n - 1; j++) { if (same(prof[j]!, prof[j + 1]!)) continue; for (let i = 0; i < seg; i++) { const a = base + j * (seg + 1) + i, d = a + seg + 1; g.tri(a, a + 1, d + 1).tri(a, d + 1, d); } }
}
/** A round bar through points of the frame. */
export function rod(g: Geo, m: M4, pts: V3[], r: number | ((t: number) => number), material: number, seg = 8, caps = true): void { g.use(material).tube(pts.map((p) => m4.point(m, p)), r, seg, caps); }

// ------------------------------------------------------------------------------------------------ flat things
/** A rectangle with round corners, counter-clockwise. */
export function outline(w: number, h: number, r: number, k = 4): V2[] { const o: V2[] = []; r = Math.min(r, w / 2, h / 2); for (let q = 0; q < 4; q++) { const cx = (w / 2 - r) * (q === 0 || q === 3 ? 1 : -1), cy = (h / 2 - r) * (q < 2 ? 1 : -1); for (let i = 0; i <= k; i++) { const a = (q + i / k) * (Math.PI / 2); o.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]); } } return o; }
export function plate(g: Geo, m: M4, u: number, v: number, w: number, h: number, r: number, material: number, lift = 0, k = 4): void { const o = outline(w, h, r, k), c = put(g.use(material), m, u, v, lift, 0, 0, 1); for (const [x, y] of o) put(g, m, u + x, v + y, lift, 0, 0, 1); for (let i = 0; i < o.length; i++) g.tri(c, c + 1 + i, c + 1 + ((i + 1) % o.length)); }
/** A frame around a rectangle with round corners: its section as [outwards, height], from the foot outside up and inwards. */
export function ring(g: Geo, m: M4, u: number, v: number, w: number, h: number, r: number, section: readonly V2[], material: number, k = 4): void { skin(g, m, section.map(([d, z]) => outline(w + 2 * d, h + 2 * d, Math.max(0.0005, r + d), k).map(([x, y]): V3 => [u + x, v + y, z])), material, true); }
/** The section of a rounded frame `t` wide and `d` high. */
export const bead = (t: number, d: number): V2[] => [[t, -d], [t, d * 0.55], [t * 0.8, d], [t * 0.25, d], [0, d * 0.5], [0, -d]];
export function tile(g: Geo, m: M4, u: number, v: number, w: number, h: number, material: number, lift: number): void { const o = put(g.use(material), m, u - w / 2, v - h / 2, lift, 0, 0, 1); put(g, m, u + w / 2, v - h / 2, lift, 0, 0, 1); put(g, m, u + w / 2, v + h / 2, lift, 0, 0, 1); put(g, m, u - w / 2, v + h / 2, lift, 0, 0, 1); g.tri(o, o + 1, o + 2).tri(o, o + 2, o + 3); }
/** Lettering, its middle at (u, v), `h` high; ° . : and - are added to what the vehicles know. */
export function words(g: Geo, m: M4, s: string, u: number, v: number, h: number, material: number, lift = 0.0008, sx = 1): void {
  g.use(material); const T = 0.82, w = ((s.length - 1) * T + 0.6) * sx * h;
  for (const q of strokes(s, h, 0.15, T, sx)) { const [a, b, c, d] = q as [V2, V2, V2, V2], ccw = (b[0] - a[0]) * (d[1] - a[1]) - (b[1] - a[1]) * (d[0] - a[0]) > 0, l = ccw ? [a, b, c, d] : [d, c, b, a], o = g.vertexCount; for (const p of l) put(g, m, u + p[0], v + p[1], lift, 0, 0, 1); g.tri(o, o + 1, o + 2).tri(o, o + 2, o + 3); }
  [...s].forEach((c, i) => { const x = u - w / 2 + (i * T + 0.3) * sx * h; if (c === '.' || c === ':') tile(g, m, x, v - h * 0.42, h * 0.17, h * 0.17, material, lift); if (c === ':') tile(g, m, x, v + h * 0.15, h * 0.17, h * 0.17, material, lift); if (c === '-') tile(g, m, x, v, h * 0.4, h * 0.14, material, lift); if (c === '/') strip(g, m, x - h * 0.2, v - h * 0.5, x + h * 0.2, v + h * 0.5, h * 0.13, material, lift); if (c === '°') arc(g, m, x - h * 0.1, v + h * 0.36, h * 0.13, 0, 2 * Math.PI, h * 0.1, material, lift, 8); });
}
/** Part of a circle as a line `t` wide. */
export function arc(g: Geo, m: M4, u: number, v: number, r: number, a0: number, a1: number, t: number, material: number, lift: number, n = 12): void { const o = g.use(material).vertexCount; for (let i = 0; i <= n; i++) { const a = mix(a0, a1, i / n), c = Math.cos(a), s = Math.sin(a); put(g, m, u + c * (r + t / 2), v + s * (r + t / 2), lift, 0, 0, 1); put(g, m, u + c * (r - t / 2), v + s * (r - t / 2), lift, 0, 0, 1); } for (let i = 0; i < n; i++) { const k = o + i * 2; if (a1 > a0) g.tri(k, k + 2, k + 3).tri(k, k + 3, k + 1); else g.tri(k, k + 3, k + 2).tri(k, k + 1, k + 3); } }
/** Small pictures on switches, `s` high. */
export type Sign = 'dot' | 'bar' | 'fan' | 'glass' | 'seat' | 'ring' | 'play' | 'home' | 'phone' | 'note' | 'plus' | 'minus' | 'up' | 'snow' | 'hazard' | 'lock';
export function sign(g: Geo, m: M4, u: number, v: number, s: number, kind: Sign, material: number = C.mark, lift = 0.0008): void {
  const L = (a: number, b: number, c: number, d: number, w = 0.13): void => strip(g, m, u + a * s, v + b * s, u + c * s, v + d * s, w * s, material, lift), tri = (a: number, b: number, c: number, d: number, e: number, f: number): void => { const p = (x: number, y: number): V3 => m4.point(m, [u + x * s, v + y * s, lift]); g.use(material).face3(p(a, b), p(c, d), p(e, f)); };
  switch (kind) {
    case 'dot': tile(g, m, u, v, s * 0.4, s * 0.4, material, lift); break; case 'bar': tile(g, m, u, v, s, s * 0.22, material, lift); break; case 'plus': L(-0.35, 0, 0.35, 0); L(0, -0.35, 0, 0.35); break; case 'minus': L(-0.35, 0, 0.35, 0); break; case 'up': tri(-0.35, -0.25, 0.35, -0.25, 0, 0.35); break; case 'play': tri(-0.25, -0.38, 0.4, 0, -0.25, 0.38); break;
    case 'fan': for (let i = 0; i < 3; i++) { const a = (i * 2 * Math.PI) / 3; L(0, 0, Math.cos(a) * 0.45, Math.sin(a) * 0.45, 0.24); } break; case 'snow': for (let i = 0; i < 3; i++) { const a = (i * Math.PI) / 3, x = Math.cos(a) * 0.45, y = Math.sin(a) * 0.45; L(-x, -y, x, y, 0.09); } break;
    case 'glass': arc(g, m, u, v - 0.35 * s, 0.75 * s, 2.3, 0.84, 0.1 * s, material, lift, 6); L(-0.45, -0.3, -0.5, 0.2, 0.1); L(0.45, -0.3, 0.5, 0.2, 0.1); L(-0.45, -0.3, 0.45, -0.3, 0.1); for (const x of [-0.2, 0, 0.2]) L(x, -0.2, x, 0.15, 0.07); break;
    case 'seat': L(-0.2, 0.45, -0.1, -0.25, 0.18); L(-0.1, -0.25, 0.35, -0.25, 0.18); break; case 'ring': arc(g, m, u, v, 0.36 * s, 0, 2 * Math.PI, 0.12 * s, material, lift, 12); break; case 'home': tri(-0.45, 0, 0.45, 0, 0, 0.45); tile(g, m, u, v - 0.2 * s, 0.6 * s, 0.42 * s, material, lift); break;
    case 'phone': arc(g, m, u + 0.1 * s, v + 0.1 * s, 0.4 * s, 2.5, 4.6, 0.17 * s, material, lift, 6); break; case 'note': L(-0.1, -0.35, -0.1, 0.4, 0.09); L(-0.1, 0.4, 0.3, 0.25, 0.14); tile(g, m, u - 0.2 * s, v - 0.35 * s, 0.26 * s, 0.2 * s, material, lift); break;
    case 'hazard': L(-0.42, -0.32, 0.42, -0.32, 0.11); L(0.42, -0.32, 0, 0.42, 0.11); L(0, 0.42, -0.42, -0.32, 0.11); break; case 'lock': tile(g, m, u, v - 0.15 * s, 0.6 * s, 0.45 * s, material, lift); arc(g, m, u, v + 0.05 * s, 0.2 * s, 0, Math.PI, 0.1 * s, material, lift, 6); break;
  }
}
/** A seam: short stitches along a line on a surface that looks along `n`. */
export function stitches(g: Geo, line: readonly V3[], n: V3, material: number = F.thread, long = 0.0055, gap = 0.0045, wide = 0.0013): void {
  g.use(material); let from = 0; for (let i = 0; i + 1 < line.length; i++) { const a = line[i]!, b = line[i + 1]!, dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], l = Math.sqrt(dx * dx + dy * dy + dz * dz); if (l < 1e-6) continue; const x = dx / l, y = dy / l, z = dz / l; let sx = n[1] * z - n[2] * y, sy = n[2] * x - n[0] * z, sz = n[0] * y - n[1] * x; const k = wide / 2; sx *= k; sy *= k; sz *= k;
    for (; from < l; from += long + gap) { const t = Math.min(l, from + long), P = (d: number, s: number): number => g.v([a[0] + x * d + sx * s + n[0] * 0.0008, a[1] + y * d + sy * s + n[1] * 0.0008, a[2] + z * d + sz * s + n[2] * 0.0008], n), o = P(from, -1); P(t, -1); P(t, 1); P(from, 1); g.tri(o, o + 1, o + 2).tri(o, o + 2, o + 3); } from -= l; }
}

// ------------------------------------------------------------------------------------------------ fittings
/** A button or a row of them, with small marks that are lit at night. */
export function keys(g: Geo, m: M4, u: number, v: number, w: number, h: number, step: number, marks: readonly (Sign | '')[], material: number, o: { size?: number; deep?: number; lit?: number } = {}): void { const d = o.deep ?? 0.006; marks.forEach((s, i) => { const x = u + (i - (marks.length - 1) / 2) * step; brick(g, m, x, v, 0, w, h, d * 2, 0.0014, material); if (s) sign(g, m, x, v, o.size ?? h * 0.5, s, o.lit ?? C.mark, d + 0.0005); }); }
/** A knob to turn, with a mark that says how far. */
export function knob(g: Geo, m: M4, u: number, v: number, r: number, h: number, side: number, cap: number, turn = 0.6): void {
  turned(g, m, u, v, [[r * 1.22, 0], [r * 1.22, 0.0015], [r * 1.05, 0.0025], [r * 1.05, 0.0025], [r, h * 0.85], [r * 0.93, h], [r * 0.86, h]], 24, side); turned(g, m, u, v, [[r * 0.86, h], [r * 0.8, h - 0.0008], [0, h - 0.0006]], 24, cap); const c = -Math.sin(turn), s = Math.cos(turn); strip(g, m, u + c * r * 0.45, v + s * r * 0.45, u + c * r * 0.84, v + s * r * 0.84, r * 0.11, C.mark, h + 0.0004);
}
/** A long low vent: blades behind a frame, a slide to turn them. */
export function louvre(g: Geo, m: M4, w: number, h: number, blades: number, frame: number | null, blade: number = C.hard, slide: number = C.satin): void {
  plate(g, m, 0, 0, w, h, 0.004, C.gap, -0.012); const n = Math.round(w / 0.022); for (let i = 1; i < n; i++) brick(g, m, mix(-w / 2, w / 2, i / n), 0, -0.007, 0.0016, h, 0.009, 0.0005, C.soft);
  for (let i = 0; i < blades; i++) { const b = m4.mul(m, at(0, mix(-h / 2, h / 2, (i + 0.5) / blades), 0, 0.3)); brick(g, b, 0, 0, 0, w, 0.0022, 0.011, 0.0008, blade); } brick(g, m, w * 0.12, 0, 0.004, 0.012, h * 0.34, 0.01, 0.002, slide); if (frame !== null) ring(g, m, 0, 0, w, h, 0.004, bead(0.0035, 0.006), frame, 2);
}
/** A round vent: a ball with blades in a collar. */
export function eye(g: Geo, m: M4, r: number, collar: number, ball: number = C.hard, tilt = 0.2): void {
  turned(g, m, 0, 0, [[r * 1.2, -0.012], [r * 1.2, 0.004], [r * 1.14, 0.0075], [r * 1.03, 0.0075], [r * 0.98, 0.002], [r * 0.95, -0.012]], 32, collar); turned(g, m, 0, 0, [[r * 0.98, -0.01], [0, -0.012]], 24, C.gap); const q = m4.mul(m, at(0, 0, 0, tilt)); turned(g, q, 0, 0, [[r * 0.95, -0.01], [r * 0.95, 0.001], [r * 0.9, 0.003], [r * 0.82, 0.001], [r * 0.8, -0.008]], 28, ball);
  for (let i = -2; i <= 2; i++) { const y = i * r * 0.31, l = Math.sqrt(Math.max(0, 0.68 - (y / r) ** 2)) * r * 2; brick(g, q, 0, y, -0.001, l, 0.0024, 0.009, 0.0008, ball); } turned(g, q, 0, 0, [[r * 0.2, -0.004], [r * 0.2, 0.004], [r * 0.15, 0.0055], [0, 0.0055]], 12, collar);
}
/** The face of a round dial: marks, figures, the red part. `end` is what the last mark stands for, `step` the distance between two figures. The needle comes from outside. */
export function gauge(g: Geo, p: V3, r: number, o: { end: number; step: number; small: number; red?: number; unit: string; size?: number; bezel?: number; ink?: number; face?: number; deep?: number }): M4 {
  const m = at(p[0], p[1], p[2], DIAL - Math.PI / 2), ink = o.ink ?? C.mark, size = o.size ?? r * 0.17, d = o.deep ?? 0; turned(g, m, 0, 0, [[r * 1.12, -0.001], [0, -0.001]], 40, o.face ?? C.face); if (d) turned(g, m, 0, 0, [[r * 1.1, d], [r * 1.05, d * 0.5], [r * 1.03, 0]], 36, C.gap); turned(g, m, 0, 0, [[r * 1.17, d - 0.004], [r * 1.17, d + 0.002], [r * 1.14, d + 0.0035], [r * 1.09, d + 0.002], [r * 1.07, d - 0.001]], 40, o.bezel ?? C.satin);
  for (let v = 0, i = 0; v <= o.end + 1e-6; v += o.small, i++) { const a = Math.PI / 2 + REST - (SWEEP * v) / o.end, c = Math.cos(a), s = Math.sin(a), big = Math.abs(v / o.step - Math.round(v / o.step)) < 1e-3, red = o.red !== undefined && v >= o.red - 1e-6, r0 = r * (big ? 0.85 : 0.92); strip(g, m, c * r0, s * r0, c * r, s * r, big ? 0.0017 : 0.0009, red ? C.redline : ink, 0.0006); if (big) words(g, m, String(Math.round(v)), c * r * 0.69, s * r * 0.69, size, red ? C.redline : ink, 0.0006, String(Math.round(v)).length > 2 ? 0.82 : 1); }
  if (o.unit) words(g, m, o.unit, 0, -r * 0.42, r * 0.11, ink, 0.0006); return m;
}
/** A cup of coffee with a lid, standing at p. */
export function coffee(g: Geo, p: V3, high = 0.105): void { const m = m4.mul(m4.translate(...p), m4.rotX(-Math.PI / 2)), r = high * 0.37; turned(g, m, 0, 0, [[r * 0.72, 0], [r * 0.95, high * 0.9]], 22, F.paper); turned(g, m, 0, 0, [[r * 0.81, high * 0.26], [r * 0.945, high * 0.72], [r * 0.93, high * 0.725]], 22, F.bead); turned(g, m, 0, 0, [[r * 1.02, high * 0.9], [r * 1.04, high * 0.93], [r * 0.98, high * 0.96], [r * 0.94, high], [r * 0.86, high], [r * 0.82, high * 0.975], [0, high * 0.975]], 22, C.soft); tile(g, m, 0, r * 0.55, r * 0.3, r * 0.12, C.gap, high * 0.98); }
/** The seam on the inside of a steering wheel: `n` stitches at the radius `r`, `up` above its plane; `slant` 0 = across, 1 = laced. */
export function strokesOnRim(g: Geo, m: M4, r: number, up: number, material: number, n: number, slant = 0.25): void { for (let i = 0; i < n; i++) { const a = (i / n) * 2 * Math.PI, d = (slant * Math.PI) / n, r1 = r + 0.0045, z1 = up + 0.0035; strip(g, m4.mul(m, m4.rotZ(a)), r * Math.cos(d), -r * Math.sin(d), r1 * Math.cos(d), r1 * Math.sin(d), 0.0014, material, (up + z1) / 2 + 0.0012); } }
