/** Parts shared by the big buildings around Yonge and Bloor Street: storeys of windows set back between bands of concrete, and glazed ground floors. */
import type { Geo } from '../../core/geo.ts';
import { defineMaterial, Emit } from '../../core/materials.ts';
import { plain } from './campus-modern.ts';
import { ccw, doors, type Face, lerp, shift, slab } from './kit.ts';
import { GL, L, litGlass } from './mats.ts';
import { hash } from './masonry.ts';

/** Tinted glass of one building: dark, or with more or less light behind it after dark. */
export function tinted(name: string, color: [number, number, number], light: [number, number, number] = [1, 0.84, 0.6]): (r: number) => number {
  const [off, low, on] = [0, 0.3, 1].map((emit, i) => defineMaterial(`${name}.${i}`, { color, rough: 0.05, glass: true, noSnow: true, ...(emit ? { emissive: light, emit, channel: Emit.Interior } : {}) })) as [number, number, number];
  return (r) => (r < 0.56 ? off : r < 0.76 ? low : on);
}
/** Outline from the map, in the metres of the model and walked the way `Face.ring` wants it. */
export const local = (x: number, z: number) => (r: number[]): number[] => ccw(shift(r, -x, -z));

export interface Rows {
  /** Lower and upper edge of the glass above the floor. */ sill: number; head: number;
  /** How far the glass lies behind the face, and how far the bands between stand out of it. */ deep: number; out?: number;
  /** The upper side of a band falls by so much towards the street. */ slope?: number;
  wall: number; bar: number; glass?: (r: number) => number;
  /** Openings along the wall and the panes in each. */ bays: readonly (readonly [number, number])[]; n: number; w?: number;
  /** Panes that are lit together: 1 = each bay for itself, 0 = whole storeys. */ mix?: number; seed: number;
  /** From afar: into how many lengths of glass a storey is cut. */ far?: number;
}
/** `n` storeys of windows, one above the other, all along a face. What stands between the bays, and at both ends, is left to the caller (`piers`), from behind the glass to the front. */
export function rows(g: Geo, hi: boolean, f: Face, v0: number, step: number, n: number, o: Rows): void {
  const { out = 0, slope = 0, glass = litGlass, w = 0.07, mix = 0.6, far = 2 } = o, D = -o.deep, W = f.len; let a = v0;
  for (let i = 0; i < n; i++) {
    const s = v0 + i * step + o.sill, t = v0 + i * step + o.head, floor = hash(o.seed, i); g.use(o.wall); if (s - slope - a > 0.02) plain(g, f, a, s - slope, 0, W, out);
    if (hi) { g.quad(f.p(0, s - slope, out), f.p(W, s - slope, out), f.p(W, s, D), f.p(0, s, D)); g.quad(f.p(0, t, D), f.p(W, t, D), f.p(W, t, out), f.p(0, t, out)); o.bays.forEach(([p, q], k) => { g.use(glass(lerp(floor, hash(o.seed + k * 7, i + 3), mix))); plain(g, f, s, t, p, q, D); }); }
    else { if (slope) plain(g, f, s - slope, s, 0, W, out); for (let k = 0; k < far; k++) { g.use(glass(lerp(floor, hash(o.seed + k * 7, i + 3), mix))); plain(g, f, s, t, (W * k) / far, (W * (k + 1)) / far, out); } }
    a = t;
  }
  g.use(o.wall); if (v0 + n * step - a > 0.02) plain(g, f, a, v0 + n * step, 0, W, out); if (!hi) return;
  g.use(o.bar); for (const [p, q] of o.bays) for (let k = 0; k <= o.n; k++) { const u = lerp(p + w / 2, q - w / 2, k / o.n); slab(g, f, u - w / 2, v0 + o.sill, u + w / 2, v0 + (n - 1) * step + o.head, D, D + 0.06, 'tb'); }
}
/** Upright strips of wall from d0 to d1: `at` gives their edges. */
export function piers(g: Geo, f: Face, at: readonly (readonly [number, number])[], v0: number, v1: number, d0: number, d1: number, skip = 'b'): void { for (const [a, b] of at) slab(g, f, a, v0, b, v1, d0, d1, skip); }
/** The gaps between `n` equal bays with piers of width w, and the bays themselves; `e` = width of the piers at both ends. */
export function split(len: number, n: number, w: number, e = w): { piers: [number, number][]; bays: [number, number][] } {
  const b = (len - 2 * e - (n - 1) * w) / n, bays = Array.from({ length: n }, (_, i): [number, number] => [e + i * (b + w), e + i * (b + w) + b]);
  return { bays, piers: [[0, e], ...bays.slice(1).map(([u]): [number, number] => [u - w, u]), [len - e, len]] };
}
export interface Shop { /** panes */ n: number; bar: number; glass?: number; /** heights of cross bars, 0 to 1 */ cross?: number[]; w?: number; /** doors: from, to, leaves, height */ doors?: readonly (readonly [number, number, number, number?])[]; /** height of the kick plate */ foot?: number }
/** Glazed front with light behind it and doors in it, at depth d. */
export function shopfront(g: Geo, hi: boolean, f: Face, u0: number, u1: number, v0: number, v1: number, d: number, o: Shop): void {
  const { glass = GL.lobby, cross = [], w = 0.07, foot = 0.12 } = o; g.use(glass); plain(g, f, v0, v1, u0, u1, d); if (!hi) return; g.use(o.bar);
  for (let i = 0; i <= o.n; i++) { const u = lerp(u0 + w / 2, u1 - w / 2, i / o.n); if (!(o.doors ?? []).some(([a, b]) => u > a + 0.05 && u < b - 0.05)) slab(g, f, u - w / 2, v0, u + w / 2, v1, d, d + 0.08, 'tb'); else slab(g, f, u - w / 2, v0 + 2.5, u + w / 2, v1, d, d + 0.08, 'tb'); }
  for (const t of [...cross, 1]) { const v = lerp(v0, v1, t); slab(g, f, u0, v - w, u1, v, d, d + 0.07, 'lr'); } let u = u0;
  for (const [a, b] of [...(o.doors ?? []), [u1, u1] as const]) { if (foot && a - u > 0.1) slab(g, f, u, v0, a, v0 + foot, d, d + 0.09, 'b'); u = b; }
  for (const [a, b, leaves, h = 2.4] of o.doors ?? []) doors(g, f.sub(a, b, v0, d + 0.1), 0, b - a, h, leaves, { frame: o.bar, glass, pull: L.alu, lite: leaves > 3 });
}
/** Flat roof at height y behind a parapet that stands h above it. */
export function roof(g: Geo, r: number[], y: number, h: number, wall: number, floor: number, t = 0.3): void { g.use(floor).cap(inner(r, t), y); g.use(wall); const n = r.length / 2, q = inner(r, t); for (let i = 0; i < n; i++) { const j = (i + 1) % n, a = [r[i * 2]!, r[i * 2 + 1]!], b = [r[j * 2]!, r[j * 2 + 1]!], c = [q[j * 2]!, q[j * 2 + 1]!], d = [q[i * 2]!, q[i * 2 + 1]!]; g.quad([a[0]!, y, a[1]!], [b[0]!, y, b[1]!], [b[0]!, y + h, b[1]!], [a[0]!, y + h, a[1]!]); g.quad([a[0]!, y + h, a[1]!], [b[0]!, y + h, b[1]!], [c[0]!, y + h, c[1]!], [d[0]!, y + h, d[1]!]); g.quad([c[0]!, y, c[1]!], [d[0]!, y, d[1]!], [d[0]!, y + h, d[1]!], [c[0]!, y + h, c[1]!]); } }
const inner = (r: number[], t: number): number[] => { const n = r.length / 2, o: number[] = []; for (let i = 0; i < n; i++) { const p = (i + n - 1) % n, k = (i + 1) % n, x = r[i * 2]!, z = r[i * 2 + 1]!, u: [number, number] = [x - r[p * 2]!, z - r[p * 2 + 1]!], v: [number, number] = [r[k * 2]! - x, r[k * 2 + 1]! - z], lu = Math.hypot(...u), lv = Math.hypot(...v), a: [number, number] = [-u[1] / lu, u[0] / lu], b: [number, number] = [-v[1] / lv, v[0] / lv], s = t / Math.max(0.3, 1 + a[0] * b[0] + a[1] * b[1]); o.push(x - (a[0] + b[0]) * s, z - (a[1] + b[1]) * s); } return o; };
