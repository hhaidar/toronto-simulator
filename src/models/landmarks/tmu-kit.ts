/** What the buildings of Toronto Metropolitan University share: plans in world metres, flat plates, leaves of glass doors that let the room behind through. */
import { Geo, v3, type V2, type V3 } from '../../core/geo.ts';
import { Face, rect, reveal, sheet, slab } from './kit.ts';
import { GL, L, litGlass } from './mats.ts';

/** Everything in world metres, moved to the origin of the landmark. */
export function site(ox: number, oz: number): { P: (x: number, y: number, z: number) => V3; F: (ax: number, az: number, bx: number, bz: number) => Face; R: (...r: number[]) => number[]; plate: (g: Geo, p: V3[], out: V3, at?: (q: V3) => V2) => void } {
  const P = (x: number, y: number, z: number): V3 => [x - ox, y, z - oz];
  return {
    P, F: (ax, az, bx, bz) => Face.from(ax - ox, az - oz, bx - ox, bz - oz), R: (...r) => r.map((v, i) => v - (i % 2 ? oz : ox)),
    /** Flat polygon with straight sides, seen from the side `out` points to; uv by `at`. */
    plate(g, p, out, at = (q) => [q[0] + q[2], q[1]]) {
      if (p.length < 3) return; let n = v3.cross(v3.sub(p[1]!, p[0]!), v3.sub(p[2]!, p[0]!)); for (let i = 2; v3.len(n) < 1e-4 && i + 1 < p.length; i++) n = v3.cross(v3.sub(p[i]!, p[0]!), v3.sub(p[i + 1]!, p[0]!)); if (v3.len(n) < 1e-4) return;
      const flip = v3.dot(n, out) < 0, m = v3.norm(flip ? v3.scale(n, -1) : n), first = g.vertexCount;
      for (const q of p) g.v(P(...q), m, ...at(q)); for (let i = 1; i + 1 < p.length; i++) if (flip) g.tri(first, first + i + 1, first + i); else g.tri(first, first + i, first + i + 1);
    },
  };
}

/** Frames and pulls of a bank of glass doors on v = 0 of a face; the glass is the pane they stand in front of. */
export function leaves(g: Geo, f: Face, u0: number, u1: number, h: number, n: number, frame: number, pull: number, rl = 0.09): void {
  const w = (u1 - u0) / n; g.use(frame); for (let i = 0; i <= n; i++) { const u = Math.min(u1 - rl / 2, Math.max(u0 + rl / 2, u0 + i * w)); slab(g, f, u - rl * 0.62, 0, u + rl * 0.62, h, 0, 0.05, 'tb'); }
  slab(g, f, u0, 0.01, u1, 0.2, 0, 0.04, 'lrb'); slab(g, f, u0, h - rl, u1, h, 0, 0.055, 'lr'); g.use(pull); for (let i = 0; i < n; i++) { const c = i % 2 ? u0 + i * w + rl * 1.3 : u0 + (i + 1) * w - rl * 1.3; slab(g, f, c - 0.014, 0.85, c + 0.014, 1.35, 0.05, 0.08, 'tb'); }
}

export interface Rows { /** wall, reveal */ wall: number; trim?: number; /** the wall reaches from here to there; none is drawn if they are equal */ y0: number; y1: number; /** lower edge and height of each row of windows */ rows: readonly (readonly [number, number])[]; /** width of a window and of the wall between two; the rest goes to both ends */ w: number; gap: number; /** middles of the windows, if they do not stand at equal distances */ at?: readonly number[]; /** from, to along the wall */ u0?: number; u1?: number; depth?: number; /** upright bars in each window, a level one at this share of its height */ bars?: number; sill?: number; glass?: (row: number, k: number) => number; frame?: number }
/** Wall with rows of equal windows. The low version has flat panes, one to a row. */
export function windows(g: Geo, hi: boolean, f: Face, o: Rows): void {
  const u0 = o.u0 ?? 0, u1 = o.u1 ?? f.len, D = o.depth ?? 0.2, n = o.at?.length ?? Math.max(0, Math.floor((u1 - u0 - 0.4 + o.gap) / (o.w + o.gap))), a = (u0 + u1) / 2 - (n * (o.w + o.gap) - o.gap) / 2, pick = o.glass ?? ((r: number, k: number): number => litGlass(Math.abs(Math.sin(r * 7.13 + k * 3.71 + u0 + f.o[0])))), left = (k: number): number => (o.at ? o.at[k]! - o.w / 2 : a + k * (o.w + o.gap)), holes: V2[][] = [];
  if (hi) for (const [v, h] of o.rows) for (let k = 0; k < n; k++) holes.push(rect(left(k), v, left(k) + o.w, v + h)); g.use(o.wall); if (o.y1 > o.y0) sheet(g, f, rect(u0, o.y0, u1, o.y1), holes); if (!n) return;
  if (!hi) { for (const [r, [v, h]] of o.rows.entries()) { g.use(pick(r, 1)); if (o.at) { for (let k = 0; k < n; k++) sheet(g, f, rect(left(k), v, left(k) + o.w, v + h), [], 0.03); continue; } const m = Math.min(n, 3); for (let k = 0; k < m; k++) { const s = (n * (o.w + o.gap)) / m; sheet(g, f, rect(a + k * s, v, a + (k + 1) * s - o.gap, v + h), [], 0.03); } } return; }
  for (const [i, q] of holes.entries()) { const r = Math.floor(i / n), k = i % n, [p, v] = q[0]!, [e, t] = q[2]!; g.use(o.trim ?? o.wall); reveal(g, f, q, 0, -D); g.use(pick(r, k)); sheet(g, f, q, [], -D); g.use(o.frame ?? L.frameDark); const b = o.bars ?? 0; for (let j = 1; j <= b; j++) { const u = p + ((e - p) * j) / (b + 1); slab(g, f, u - 0.03, v, u + 0.03, t, -D, -D + 0.07, 'tb'); } if (o.sill) slab(g, f, p, v + (t - v) * o.sill - 0.03, e, v + (t - v) * o.sill + 0.03, -D, -D + 0.05, 'lr'); }
}
/** Curtain wall: bands of clear glass and of spandrels, with bars. `every` = height of a storey from `y0` on, `clear` = how much of it is clear. */
export function curtain(g: Geo, hi: boolean, f: Face, y0: number, y1: number, every: number, clear: number, w: number, spandrel: number, bar: number, glass: (row: number, k: number) => number = (r, k) => (Math.sin(r * 5.3 + k * 2.9 + f.o[0]) > -0.2 ? GL.cool : GL.dim)): void {
  for (let r = 0, v = y0; v < y1 - 0.2; r++, v += every) { const t = Math.min(y1, v + every), c = Math.min(t, v + clear), parts = Math.max(1, Math.round(f.len / (hi ? 6 : 14))); for (let k = 0; k < parts; k++) { g.use(glass(r, k)); sheet(g, f, rect((f.len * k) / parts, v, (f.len * (k + 1)) / parts, c)); } if (t > c) { g.use(spandrel); sheet(g, f, rect(0, c, f.len, t)); } if (hi) { g.use(bar); for (const q of [...(t > c ? [v, c] : [v]), ...(every > 3 && t > c ? [(v + c) / 2, (c + t) / 2] : [])]) slab(g, f, 0, q - 0.03, f.len, q + 0.03, 0, 0.06, 'lr'); } }
  if (hi) { g.use(bar); const n = Math.max(1, Math.round(f.len / w)); for (let i = 0; i <= n; i++) slab(g, f, (f.len * i) / n - 0.03, y0, (f.len * i) / n + 0.03, y1, 0, 0.08, 'tb'); }
}

/** A window of an uneven row: from the left, lower edge, width, height; `true` = louvres. */ export type Pane = readonly [u: number, v: number, w: number, h: number, vent?: boolean];
/** Wall whose windows do not follow a grid. */
export function uneven(g: Geo, hi: boolean, f: Face, wall: number, y0: number, y1: number, panes: readonly Pane[], depth: number, frame: number, vent: number, joints: readonly number[] = []): void {
  const q = panes.map(([u, v, w, h]) => rect(u, v, u + w, v + h)), glass = (i: number): number => (panes[i]![4] ? vent : litGlass(Math.abs(Math.sin(panes[i]![0] * 5.3 + panes[i]![1] * 2.7 + f.o[0])))); g.use(wall); sheet(g, f, rect(0, y0, f.len, y1), hi ? q : []);
  if (!hi) { for (let i = 0; i < q.length; i++) { g.use(glass(i)); sheet(g, f, q[i]!, [], 0.04); } return; }
  for (const [i, r] of q.entries()) { const [a, b] = r[0]!, [c, d] = r[2]!; g.use(wall); reveal(g, f, r, 0, -depth); g.use(glass(i)); sheet(g, f, r, [], -depth); g.use(frame); if (panes[i]![4]) { for (let v = b + 0.2; v < d - 0.1; v += 0.3) slab(g, f, a, v, c, v + 0.08, -depth, -depth + 0.05, 'lr'); continue; } if (c - a > 1.4) slab(g, f, (a + c) / 2 - 0.03, b, (a + c) / 2 + 0.03, d, -depth, -depth + 0.06, 'tb'); slab(g, f, a, b + 0.9, c, b + 0.95, -depth, -depth + 0.05, 'lr'); }
  g.use(frame); for (const v of joints) slab(g, f, 0, v - 0.012, f.len, v + 0.012, 0, 0.006, 'lr');
}
/** Uneven rows for walls no photograph shows: `rows` = lower edge and height. */
export function strewn(len: number, rows: readonly (readonly [number, number])[], seed: number): Pane[] {
  const out: Pane[] = [], dice = (a: number, b: number): number => { const s = Math.sin(a * 12.9898 + b * 78.233 + seed * 37.719) * 43758.5453; return s - Math.floor(s); };
  for (const [r, [v, h]] of rows.entries()) { let u = 0.5 + dice(r, 0) * 2.2; for (let i = 1; u < len - 1.6; i++) { const w = [0.95, 1.2, 1.2, 1.55, 2.3][Math.floor(dice(r, i) * 5)]!; if (u + w > len - 0.4) break; out.push([u, v, w, h]); u += w + 1.3 + dice(i, r + 9) * 3; } }
  return out;
}
