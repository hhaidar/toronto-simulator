/**
 * Collegiate gothic, as the university built it between 1890 and 1940: walls of grey-brown rubble, everything around the openings of pale cut limestone with toothed
 * edges, windows of several narrow lights between stone posts, bays, gables with copings, steep slate roofs and tall chimneys. `hi` = the model from nearby, without
 * it the same outline in few triangles. Faces as in kit.ts: u to the right, v up, d outwards.
 */
import type { Geo, V2, V3 } from '../../core/geo.ts';
import { rng } from '../../core/geo.ts';
import { defineMaterial } from '../../core/materials.ts';
import { drip, hood, lancet, crown, type Dress } from './church-kit.ts';
import { Face, arch, beam, ccw, gableSlopes, lerp, rect, reveal, ringOffset, ringRect, sheet, skirt, slab, sweep, v3 } from './kit.ts';
import { L, litGlass } from './mats.ts';

export const CAMPUS = {
  /** rubble of the Credit Valley, grey with brown stones in it */ rubble: defineMaterial('campus.rubble', { color: [0.545, 0.505, 0.44], rough: 0.93, tex: 'brick_buff', texSize: 6.6 }),
  /** a paler, yellower mix */ pale: defineMaterial('campus.rubble.pale', { color: [0.61, 0.565, 0.475], rough: 0.93, tex: 'brick_buff', texSize: 6.6 }),
  /** limestone from Indiana, sawn */ lime: defineMaterial('campus.limestone', { color: [0.71, 0.675, 0.59], rough: 0.86, tex: 'limestone' }),
  slate: defineMaterial('campus.slate', { color: [0.265, 0.275, 0.285], rough: 0.76, tex: 'brick_dark', texSize: 4.6 }),
  /** leaded and iron windows */ lead: defineMaterial('campus.lead', { color: [0.13, 0.135, 0.135], rough: 0.55, metal: 0.3 }),
  copper: defineMaterial('campus.copper', { color: [0.36, 0.5, 0.43], rough: 0.66, tex: 'copper_patina' }),
  /** tall chimney shafts, stained by their smoke */ flue: defineMaterial('campus.flue', { color: [0.6, 0.51, 0.37], rough: 0.88, tex: 'limestone' }),
  /** as dark as the lawns of the ground outside */ lawn: defineMaterial('campus.lawn', { color: [0.165, 0.24, 0.095], rough: 0.96, tex: 'grass', texSize: 2.2 }),
  oak: defineMaterial('campus.oak', { color: [0.24, 0.135, 0.08], rough: 0.6, tex: 'wood_planks' }),
} as const;
/** The dress of Hart House, Trinity, Burwash and Emmanuel. */
export const GREY: Dress = { wall: CAMPUS.rubble, trim: CAMPUS.lime, roof: CAMPUS.slate, metal: CAMPUS.copper };

/** One opening: middle, width, sill, and where its head begins. */
export interface Op {
  c: number; w: number; v: number; t: number;
  /** pointed head, see `lancet`; without it the head is flat, or a low arch if there is a `rise` */ k?: number; rise?: number;
  /** lights side by side, and stone rails across them, 0..1 of the straight part */ n?: number; x?: readonly number[];
  /** little arches at the top of every light */ cusp?: boolean; /** cut stone round it, metres; toothed, unless `plain` */ r?: number; plain?: boolean; /** moulding over the head */ label?: boolean; sill?: boolean;
  fill?: number; deep?: number; /** nothing in it, only the reveal */ open?: boolean; /** seen from afar only: no lead */ lite?: boolean;
}
export const op = (c: number, w: number, v: number, t: number, o: Partial<Op> = {}): Op => ({ c, w, v, t, ...o });
const loopOf = (p: Op, hi: boolean): V2[] => p.k ? lancet(p.c, p.w, p.v, p.t, p.k, hi ? (p.w > 2.4 ? 6 : 4) : 1) : p.rise ? arch(p.c - p.w / 2, p.v, p.c + p.w / 2, p.t, p.rise, hi ? (p.w > 2.4 ? 10 : 6) : 3) : rect(p.c - p.w / 2, p.v, p.c + p.w / 2, p.t);
/** How far the head of an opening is above its straight part at a distance e from the middle. */
const headAt = (p: Op, e: number): number => { if (p.k) { const r = p.k * p.w, x = r - p.w / 2 + Math.abs(e); return Math.sqrt(Math.max(0, r * r - x * x)); } if (p.rise) { const w = p.w / 2, R = (w * w + p.rise * p.rise) / (2 * p.rise); return Math.sqrt(Math.max(0, R * R - e * e)) + p.rise - R; } return 0; };

/** A wall with its openings. `out` = its outline, or its foot and its top over the whole face. */
export function stonewall(g: Geo, hi: boolean, f: Face, T: Dress, out: V2[] | readonly [number, number], ops: readonly Op[] = [], seed = Math.round(f.o[0] * 13 + f.o[2] * 7) + 9000): void {
  const line = typeof out[0] === 'number' ? rect(0, out[0], f.len, out[1] as number) : (out as V2[]), rnd = rng(seed); g.use(T.wall);
  if (!hi) { sheet(g, f, line, ops.filter((p) => p.open).map((p) => loopOf(p, false))); for (const p of ops) { if (p.open || p.w * (p.t - p.v) < 1.3) continue; g.use(p.fill ?? litGlass(rnd())); sheet(g, f, loopOf(p, false), [], 0.07); } return; }
  const loops = ops.map((p) => loopOf(p, true));
  if (typeof out[0] === 'number' && ops.length > 7) { // a long wall goes piece by piece, cut where no opening is
    const q = ops.map((p, i) => ({ a: p.c - p.w / 2, b: p.c + p.w / 2, l: loops[i]! })).sort((a, b) => a.a - b.a); let u = 0, end = 0, hold: V2[][] = []; const put = (e: number): void => { sheet(g, f, rect(u, out[0] as number, e, out[1] as number), hold); u = e; hold = []; };
    for (const o of q) { if (hold.length >= 4 && o.a > end + 0.12) put((o.a + end) / 2); hold.push(o.l); end = Math.max(end, o.b); } put(f.len);
  } else sheet(g, f, line, loops);
  ops.forEach((p, i) => {
    const l = loops[i]!, D = -(p.deep ?? 0.3), a = p.c - p.w / 2, b = p.c + p.w / 2, r = p.r ?? 0.2, bar = (u0: number, v0: number, u1: number, v1: number, d: number): void => { g.quad(f.p(u0, v0, d), f.p(u1, v0, d), f.p(u1, v1, d), f.p(u0, v1, d)); };
    g.use(T.trim); reveal(g, f, l, 0, D);
    if (r) { // cut stone: legs with teeth, a lintel or a ring over the head
      const z = 0.018, n = p.plain ? 0 : Math.max(1, Math.round((p.t - p.v) / 0.7)), h = (p.t - p.v) / Math.max(1, n); bar(a - r, p.v, a, p.t, z); bar(b, p.v, b + r, p.t, z); for (let k = 0; k < n; k++) for (const [u0, u1] of [[a - r - 0.19, a - r], [b + r, b + r + 0.19]] as const) bar(u0, p.v + h * (k + 0.5), u1, p.v + h * (k + 1), z);
      if (p.k) hood(g, f, p.c, p.w, p.t, p.k, 0, r, z, z, 4); else if (p.rise) { const m = 8, P = (q: number, o: number): V3 => { const e = lerp(-p.w / 2, p.w / 2, q / m), k = (p.w / 2 + o) / (p.w / 2); return f.p(p.c + e * k, p.t + headAt(p, e) + o * (0.35 + 0.65 * (1 - Math.abs(q / m - 0.5) * 2)), z); }; for (let q = 0; q < m; q++) g.quad(P(q, 0), P(q + 1, 0), P(q + 1, r), P(q, r)); } else bar(a - r, p.t, b + r, p.t + r * 1.2, z);
    }
    if (p.label) { if (p.k) drip(g, f, p.c, p.w, p.t, p.k, r, r + 0.14, 0.12, 4); else { const v = p.t + (p.rise ?? 0) + r * 1.2; slab(g, f, a - r - 0.1, v, b + r + 0.1, v + 0.13, 0.018, 0.13); for (const u of [a - r - 0.1, b + r - 0.02]) slab(g, f, u, v - 0.4, u + 0.12, v, 0.018, 0.12, 't'); } }
    if (p.sill !== false && p.v > 0.6) slab(g, f, a - r - 0.04, p.v - 0.18, b + r + 0.04, p.v, 0, 0.09, 'lr');
    if (p.open) return; g.use(p.fill ?? litGlass(rnd())); sheet(g, f, l, [], D);
    const n = p.n ?? 1, w = p.w / n, t = Math.min(0.085, w * 0.12), dm = D + 0.16, top = p.k ? crown(p.w, p.k) : (p.rise ?? 0); g.use(T.frame ?? T.trim);
    for (let k = 1; k < n; k++) { const u = a + k * w; slab(g, f, u - t, p.v, u + t, p.t + headAt(p, u - p.c), D, dm, 'tb'); }
    for (const x of p.x ?? []) { const v = lerp(p.v, p.t, x); slab(g, f, a, v - t, b, v + t, D, dm - 0.01, 'lr'); }
    if (p.cusp) for (let k = 0; k < n; k++) for (const v of [p.t, ...(p.x ?? []).map((x) => lerp(p.v, p.t, x) - t)]) { const u0 = a + k * w + (k ? t : 0), u1 = a + (k + 1) * w - (k < n - 1 ? t : 0), m = (u0 + u1) / 2, c = w * 0.34, z = dm - 0.03; g.face3(f.p(u0, v, z), f.p(u0, v - c, z), f.p(m, v, z)); g.face3(f.p(u1, v, z), f.p(m, v, z), f.p(u1, v - c, z)); }
    if (top > 0.9 && n > 1) for (let k = 0; k < n; k++) hood(g, f, a + (k + 0.5) * w, w - t * 2, p.t - w * 0.1, 1, -0.02, t * 1.4, dm, dm, 2);
    // the lead between the panes: a few bars, only on windows large enough to show it
    g.use(CAMPUS.lead); const H = p.t - p.v; if (!p.lite && w > 0.45 && H > 1.2) { const m = Math.min(5, Math.round(H / 0.55)); for (let k = 1; k < m; k++) { const v = p.v + (H * k) / m; bar(a, v - 0.014, b, v + 0.014, D + 0.012); } }
  });
}

/** String courses, water table and eaves cornice along a ring or a path. */
export function strings(g: Geo, hi: boolean, T: Dress, path: number[], closed: boolean, o: { foot?: number; at?: readonly number[]; eave?: number } = {}): void {
  g.use(T.trim); if (o.foot) sweep(g, path, closed, hi ? [[0.2, 0], [0.2, o.foot - 0.16], [0, o.foot]] : [[0.2, 0], [0, o.foot]], 0.1, false); if (!hi) return;
  for (const y of o.at ?? []) sweep(g, path, closed, [[0, -0.13], [0.11, -0.05], [0.11, 0.03], [0, 0.13]], y, false); if (o.eave) sweep(g, path, closed, [[0, -0.32], [0.18, -0.1], [0.3, 0], [0.3, 0.12]], o.eave, false);
}

/** Canted or square bay on a wall: its outline from the left end to the right one, for walls, strings and battlements. */
export const bayPath = (f: Face, c: number, w: number, out: number, cant = out): number[] => [[c - w / 2, 0], [c - w / 2 + cant, out], [c + w / 2 - cant, out], [c + w / 2, 0]].flatMap(([u, d]) => { const p = f.p(u!, 0, d!); return [p[0], p[2]]; });
/** The faces of an open path. */
export const facesOf = (path: number[]): Face[] => Array.from({ length: path.length / 2 - 1 }, (_, i) => Face.from(path[i * 2]!, path[i * 2 + 1]!, path[i * 2 + 2]!, path[i * 2 + 3]!));

/** Parapet with merlons along an open path or a ring: its front, its back, its top. */
export function merlons(g: Geo, hi: boolean, T: Dress, path: number[], closed: boolean, y: number, o: { low?: number; h?: number; w?: number; t?: number } = {}): void {
  const { low = 0.55, h = 0.6, w = 0.95, t = 0.32 } = o, fs = closed ? Face.ring(path) : facesOf(path);
  if (hi) { g.use(T.trim); sweep(g, path, closed, [[0, -0.2], [0.12, -0.06], [0.12, 0.05], [0, 0.12]], y, false); }
  for (const f of fs) {
    const n = Math.max(1, Math.round(f.len / (w * 1.75))), s = f.len / n; g.use(T.wall); slab(g, f, 0, y, f.len, y + low, -t, 0, 'lrb'); const b = f.back(-t); g.quad(b.p(0, y), b.p(b.len, y), b.p(b.len, y + low), b.p(0, y + low));
    if (!hi) { g.quad(f.p(0, y + low, 0), f.p(f.len, y + low, 0), f.p(f.len, y + low + h * 0.55, 0), f.p(0, y + low + h * 0.55, 0)); g.quad(b.p(0, y + low, 0), b.p(b.len, y + low, 0), b.p(b.len, y + low + h * 0.55, 0), b.p(0, y + low + h * 0.55, 0)); continue; }
    for (let i = 0; i < n; i++) { const a = i * s + s * 0.21, e = a + s * 0.58; g.use(T.wall); slab(g, f, a, y + low, e, y + low + h, -t, 0, 'tb'); g.quad(f.p(e, y + low, -t), f.p(a, y + low, -t), f.p(a, y + low + h, -t), f.p(e, y + low + h, -t)); g.use(T.trim); slab(g, f, a - 0.04, y + low + h, e + 0.04, y + low + h + 0.12, -t - 0.04, 0.05); }
  }
}

/** Steep roof over a rectangle, its ridge along x or z; each end a hip, or open for a gable that is built elsewhere. `ends` = how far the ridge draws in at the lower and the upper end. */
export function steep(g: Geo, hi: boolean, T: Dress, [x0, z0, x1, z1]: readonly [number, number, number, number], y: number, top: number, along: 'x' | 'z', ends: readonly [number, number] = [0, 0], over = 0.35): void {
  const X = along === 'x', c = X ? (z0 + z1) / 2 : (x0 + x1) / 2, k = (top - y) / ((X ? z1 - z0 : x1 - x0) / 2), lo = y - over * k; if (X) { z0 -= over; z1 += over; if (ends[0]) x0 -= over; if (ends[1]) x1 += over; } else { x0 -= over; x1 += over; if (ends[0]) z0 -= over; if (ends[1]) z1 += over; }
  const P: V3 = X ? [x0 + ends[0], top, c] : [c, top, z0 + ends[0]], Q: V3 = X ? [x1 - ends[1], top, c] : [c, top, z1 - ends[1]], NW: V3 = [x0, lo, z0], SW: V3 = [x0, lo, z1], SE: V3 = [x1, lo, z1], NE: V3 = [x1, lo, z0];
  if (X) { slates(g, T.roof, SW, SE, Q, P); slates(g, T.roof, NE, NW, P, Q); if (ends[0]) slates(g, T.roof, NW, SW, P, P); if (ends[1]) slates(g, T.roof, SE, NE, Q, Q); } else { slates(g, T.roof, NW, SW, Q, P); slates(g, T.roof, SE, NE, P, Q); if (ends[0]) slates(g, T.roof, NE, NW, P, P); if (ends[1]) slates(g, T.roof, SW, SE, Q, Q); }
  if (!hi) return; g.use(T.metal); beam(g, P, Q, 0.2, 0.14, [0, 1, 0], false); if (ends[0]) for (const e of [NW, X ? SW : NE]) beam(g, e, P, 0.18, 0.12, [0, 1, 0], false); if (ends[1]) for (const e of [SE, X ? NE : SW]) beam(g, e, Q, 0.18, 0.12, [0, 1, 0], false);
}
/** Slope of slate: a and b on the eave, c above b, d above a. */
export function slates(g: Geo, mat: number, a: V3, b: V3, c: V3, d: V3): void {
  g.use(mat); const e = v3.norm(v3.sub(b, a)), n = v3.norm(v3.cross(v3.sub(b, a), v3.sub(d, a))), up = v3.cross(n, e), uv = (p: V3): V2 => [v3.dot(v3.sub(p, a), e), v3.dot(v3.sub(p, a), up)];
  if (v3.len(v3.sub(c, d)) < 0.01) { const i = g.vertexCount; for (const p of [a, b, c]) g.v(p, n, ...uv(p)); g.tri(i, i + 1, i + 2); } else g.quad(a, b, c, d, [uv(a), uv(b), uv(c), uv(d)]);
}

/** Gable standing in or on a wall, with a coping and a roof that runs `back` into the building. */
export function gable(g: Geo, hi: boolean, f: Face, T: Dress, u0: number, u1: number, v0: number, ve: number, va: number, back: number, ops: readonly Op[] = [], o: { d?: number; roof?: boolean; tip?: number; /** what the coping is made of, else the trim */ cope?: number } = {}): void {
  const m = (u0 + u1) / 2, q = f.sub(0, f.len, 0, o.d ?? 0), k = (va - ve) / (m - u0); stonewall(g, hi, q, T, [[u0, v0], [u1, v0], [u1, ve], [m, va], [u0, ve]], ops);
  g.use(T.wall); if ((o.d ?? 0) > 0.02 || o.roof !== false) for (const s of [0, 1]) { const u = s ? u1 : u0, d = o.roof === false ? -(o.d ?? 0) : -back; if (ve - v0 < 0.05) continue; if (s) g.quad(q.p(u, v0, 0), q.p(u, v0, d), q.p(u, ve, d), q.p(u, ve, 0)); else g.quad(q.p(u, v0, d), q.p(u, v0, 0), q.p(u, ve, 0), q.p(u, ve, d)); }
  if (o.roof === false) { const d = hi ? -0.32 : -0.06; g.use(T.wall).face3(q.p(u1, ve - 0.7, d), q.p(u0, ve - 0.7, d), q.p(m, va, d)); }
  if (o.roof !== false) { g.use(T.roof); gableSlopes(g, q, u0, u1, ve, va - ve - 0.14, -back, -0.12, 0.12); } if (!hi) return;
  g.use(o.cope ?? T.trim); for (const s of [-1, 1]) { const e = m + s * (m - u0 + 0.12), y = ve - 0.12 * k, a = q.p(e, y, 0.1), b = q.p(m, va, 0.1), c = q.p(m, va + 0.26, 0.1), d = q.p(e, y + 0.26, 0.1), A = q.p(e, y + 0.26, -0.32), B = q.p(m, va + 0.26, -0.32), G = q.p(e, y, -0.32), H = q.p(m, va, -0.32), lo = q.p(e, y, 0), hi2 = q.p(m, va, 0); if (s < 0) { g.quad(a, b, c, d); g.quad(d, c, B, A); g.quad(A, B, H, G); g.quad(lo, hi2, b, a); } else { g.quad(b, a, d, c); g.quad(c, d, A, B); g.quad(B, A, G, H); g.quad(hi2, lo, a, b); } }
  for (const s of [-1, 1]) slab(g, q, m + s * (m - u0) - 0.24, ve - 0.5, m + s * (m - u0) + 0.24, ve + 0.16, -0.36, 0.14); if (o.tip) { const p = q.p(m, 0, -0.1); g.lathe(p[0], p[2], [[0.2, va + 0.1], [0.13, va + o.tip * 0.45], [0.2, va + o.tip * 0.6], [0.02, va + o.tip]], 5); }
}

/** Chimney stack with a stone cap and pots. */
export function stack(g: Geo, hi: boolean, T: Dress, x: number, z: number, sx: number, sz: number, y0: number, y1: number, pots = 3): void {
  g.use(T.wall); g.box(x, (y0 + y1) / 2, z, sx, y1 - y0, sz, hi ? 'yY' : 'y'); if (!hi) return; g.use(T.trim); g.box(x, y1 - 0.75, z, sx + 0.16, 0.18, sz + 0.16); g.box(x, y1 + 0.1, z, sx + 0.3, 0.3, sz + 0.3); g.use(L.stoneDark); const X = sx > sz; for (let i = 0; i < pots; i++) { const t = (i + 0.5) / pots - 0.5; g.cylinder([x + (X ? t * sx : 0), y1 + 0.24, z + (X ? 0 : t * sz)], [x + (X ? t * sx : 0), y1 + 0.95, z + (X ? 0 : t * sz)], 0.17, 0.14, 7, 'top'); }
}

/** Buttress against a wall between u0 and u1: stages of [top, how far it stands out], each closed by a slope of cut stone. */
export function pier(g: Geo, hi: boolean, f: Face, T: Dress, u0: number, u1: number, y0: number, st: readonly (readonly [number, number])[]): void {
  let v = y0; const n = hi ? st.length : 1; for (let i = 0; i < n; i++) { const [y, p] = hi ? st[i]! : [st[st.length - 1]![0], st[0]![1] * 0.8], q = hi ? (st[i + 1]?.[1] ?? 0) : 0, h = (p - q) * 1.5; g.use(T.wall); slab(g, f, u0, v, u1, y, 0, p, 'tb'); g.use(T.trim); g.quad(f.p(u0, y, p), f.p(u1, y, p), f.p(u1, y + h, q), f.p(u0, y + h, q)); g.face3(f.p(u0, y, q), f.p(u0, y, p), f.p(u0, y + h, q)); g.face3(f.p(u1, y, p), f.p(u1, y, q), f.p(u1, y + h, q)); v = y; }
}
/** Toothed stones up both sides of a corner of a ring, at its point i. */
export function quoins(g: Geo, hi: boolean, T: Dress, ring: number[], i: number, y0: number, y1: number, s = 0.42): void {
  if (!hi) return; const n = ring.length / 2, p = (k: number): [number, number] => [ring[((k + n) % n) * 2]!, ring[((k + n) % n) * 2 + 1]!], a = Face.from(...p(i - 1), ...p(i)), b = Face.from(...p(i), ...p(i + 1)), m = Math.max(1, Math.round((y1 - y0) / 0.38)), h = (y1 - y0) / m; g.use(T.trim);
  for (let k = 0; k < m; k++) { const w = k % 2 ? s : s * 0.55, z = 0.016, v = y0 + k * h; g.quad(a.p(a.len - w, v, z), a.p(a.len, v, z), a.p(a.len, v + h, z), a.p(a.len - w, v + h, z)); const e = k % 2 ? s * 0.55 : s; g.quad(b.p(0, v, z), b.p(e, v, z), b.p(e, v + h, z), b.p(0, v + h, z)); }
}
/** Plain walls round a ring. */
export const ringWalls = (g: Geo, r: number[], y0: number, y1: number): void => { for (const f of Face.ring(r)) g.quad(f.p(0, y0), f.p(f.len, y0), f.p(f.len, y1), f.p(0, y1)); };
/** Four or five tall shafts of cut stone in a row on a rubble base, the way the college built its chimneys. Along x, or along z if `turn`. */
export function shafts(g: Geo, hi: boolean, T: Dress, x: number, z: number, y0: number, y1: number, y2: number, n = 4, turn = false): void {
  const L0 = n * 1.12 + 0.3, sx = turn ? 1.7 : L0, sz = turn ? L0 : 1.7; g.use(T.wall); g.box(x, (y0 + y1) / 2, z, sx, y1 - y0, sz, 'yY'); g.use(T.trim); if (hi) for (const a of [-1, 1]) for (const b of [-1, 1]) g.box(x + a * (sx / 2 - 0.12), (y0 + y1) / 2, z + b * (sz / 2 - 0.12), 0.28, y1 - y0, 0.28, 'yY');
  skirt(g, ringRect(x - sx / 2 - 0.12, z - sz / 2 - 0.12, x + sx / 2 + 0.12, z + sz / 2 + 0.12), y1, ringRect(x - sx / 2 + 0.2, z - sz / 2 + 0.35, x + sx / 2 - 0.2, z + sz / 2 - 0.35), y1 + 0.3); if (hi) sweep(g, ringRect(x - sx / 2, z - sz / 2, x + sx / 2, z + sz / 2), true, [[0, y1 - 0.18], [0.12, y1 - 0.12], [0.12, y1]], 0, false);
  g.use(CAMPUS.flue); if (!hi) { g.box(x, (y1 + y2) / 2 + 0.1, z, turn ? 0.85 : L0 - 0.7, y2 - y1 - 0.2, turn ? L0 - 0.7 : 0.85, 'y'); return; }
  for (let i = 0; i < n; i++) { const o = (i - (n - 1) / 2) * 1.12, a = turn ? x : x + o, b = turn ? z + o : z, sq = (h: number): number[] => ccw([a - h, b, a, b + h, a + h, b, a, b - h]); g.use(CAMPUS.flue); ringWalls(g, sq(0.6), y1 + 0.2, y2 - 0.3); skirt(g, sq(0.6), y2 - 0.3, sq(0.72), y2 - 0.12); ringWalls(g, sq(0.72), y2 - 0.12, y2 + 0.08); g.cap(sq(0.72), y2 + 0.08); }
}
export { ringOffset };
