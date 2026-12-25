/** Pieces the parts of The Well have in common: materials, shop fronts, walls of piers, ribs, guards, footbridges, stairs and what stands in the lane. All in world metres; `settle` moves a finished mesh to the origin of its model. */
import { Geo, rng, type V2, type V3 } from '../../core/geo.ts';
import { defineMaterial, Emit } from '../../core/materials.ts';
import { HALLS, hall, type Hall, type HallName } from './halls.ts';
import { Face, beam, clean, doors, lerp, rail, rect, reveal, sheet, slab, steps } from './kit.ts';
import { GL, M } from './mats.ts';
import { CASE, INK, fit } from './signage.ts';

export const B = {
  brick: defineMaterial('lm.well.brick', { color: [0.5, 0.325, 0.27], rough: 0.88, tex: 'brick_red' }), dark: defineMaterial('lm.well.dark', { color: [0.33, 0.315, 0.305], rough: 0.84, tex: 'brick_dark' }), umber: defineMaterial('lm.well.umber', { color: [0.32, 0.215, 0.18], rough: 0.86, tex: 'brick_red' }),
  /** Glazed terracotta. */ cream: defineMaterial('lm.well.cream', { color: [0.84, 0.81, 0.735], rough: 0.64 }), joint: defineMaterial('lm.well.joint', { color: [0.58, 0.55, 0.48], rough: 0.8 }),
  rust: defineMaterial('lm.well.rust', { color: [0.54, 0.3, 0.215], rough: 0.64 }), shade: defineMaterial('lm.well.shade', { color: [0.28, 0.155, 0.115], rough: 0.7 }), crimson: defineMaterial('lm.well.crimson', { color: [0.53, 0.285, 0.205], rough: 0.64 }),
  /** Steel, aluminium and bronze as in mats.ts, but duller: at a roughness of 0.6 or less every pixel gets a reflection ray, and here they are whole walls. */
  black: defineMaterial('lm.well.black', { color: [0.085, 0.09, 0.092], rough: 0.64 }), silver: defineMaterial('lm.well.silver', { color: [0.7, 0.715, 0.73], rough: 0.64, metal: 0.25 }), white: defineMaterial('lm.well.white', { color: [0.86, 0.87, 0.865], rough: 0.64 }), bronze: defineMaterial('lm.well.bronze', { color: [0.15, 0.11, 0.08], rough: 0.64 }), grey: defineMaterial('lm.well.grey', { color: [0.6, 0.61, 0.61], rough: 0.68 }),
  /** Chairs of the terraces. */ seat: defineMaterial('lm.well.seat', { color: [0.2, 0.4, 0.56], rough: 0.64 }),
  pave: defineMaterial('lm.well.pave', { color: [0.47, 0.45, 0.43], rough: 0.86, tex: 'pavers_granite' }), soffit: defineMaterial('lm.well.soffit', { color: [0.6, 0.57, 0.52], rough: 0.64 }), /** Lamps let into ceilings, strips under them. */ glow: defineMaterial('lm.well.glow', { color: [0.9, 0.86, 0.78], rough: 0.4, emissive: [1, 0.8, 0.56], emit: 6, channel: Emit.Night, noSnow: true }),
};
const LEAF = [defineMaterial('lm.well.leaf', { color: [0.13, 0.215, 0.07], rough: 0.95, tex: 'grass' }), defineMaterial('lm.well.leaf.pale', { color: [0.25, 0.3, 0.115], rough: 0.95, tex: 'grass' })];
/** Clear glass that stands in the open. */
export const CLEAR_GLASS = hall('sail');

export function settle(g: Geo, ox: number, oz: number): Geo { for (let i = 0; i < g.pos.length; i += 3) { g.pos[i] = g.pos[i]! - ox; g.pos[i + 2] = g.pos[i + 2]! - oz; } return clean(g); }
/** Faces along an open path walked with the building on the left. */
export const facesOf = (p: readonly number[], y = 0): Face[] => { const o: Face[] = []; for (let i = 0; i + 3 < p.length; i += 2) o.push(Face.from(p[i]!, p[i + 1]!, p[i + 2]!, p[i + 3]!, y)); return o; };
export const turned = (p: readonly number[]): number[] => { const o: number[] = []; for (let i = p.length - 2; i >= 0; i -= 2) o.push(p[i]!, p[i + 1]!); return o; };
/** Inside of an opening between the depths d0 and d1, smooth where it bends. */
export function vault(g: Geo, f: Face, q: readonly V2[], d0: number, d1: number): void {
  const n = q.length, E = q.map((a, i): V2 => { const b = q[(i + 1) % n]!, l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(a[1] - b[1]) / l, (b[0] - a[0]) / l]; }); let s = 0;
  const at = (i: number, e: number): V3 => { const a = E[(i + n - 1) % n]!, b = E[i % n]!, m = a[0] * b[0] + a[1] * b[1] > 0.75 ? [a[0] + b[0], a[1] + b[1]] as V2 : E[e]!, l = Math.hypot(m[0], m[1]); return [(f.nz * m[0]) / l, m[1] / l, (-f.nx * m[0]) / l]; };
  q.forEach((a, i) => { const b = q[(i + 1) % n]!, L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 1e-4) return; const A = at(i, i), C = at(i + 1, i), k = g.v(f.p(a[0], a[1], d0), A, s, 0); g.v(f.p(b[0], b[1], d0), C, s + L, 0); g.v(f.p(b[0], b[1], d1), C, s + L, d0 - d1); g.v(f.p(a[0], a[1], d1), A, s, d0 - d1); g.tri(k, k + 1, k + 2); g.tri(k, k + 2, k + 3); s += L; });
}
/** Strip between two paths that run the same way: the front to the right, the back to the left. */
export const strip = (front: readonly number[], back: readonly number[]): number[] => [...front, ...turned(back)];

/** Glass front of a row of shops with the rooms of a hall behind it, a band above it up to the height `top` with the names, frames, a pair of doors where people walk in. */
export function shopfront(g: Geo, hi: boolean, id: HallName, top: number, names: readonly (string | null)[] = [], o: { frame?: number; size?: number; ink?: number; /** Where along the front a name stands, if not over the middle of its room: between two piers. */ spot?: readonly (readonly [number, number] | null)[] } = {}): Face {
  const q: Hall = HALLS[id], f = Face.from(q.from[0], q.from[1], q.to[0], q.to[1], q.floor), W = f.len, H = q.ceil - q.floor, T = top - q.floor, frame = o.frame ?? B.black, rooms = q.rooms ?? [];
  g.use(hall(id)); g.quad(f.p(0, 0), f.p(W, 0), f.p(W, H), f.p(0, H), [[0, 0], [W, 0], [W, H], [0, H]]); g.use(frame); if (T > H) slab(g, f, 0, H, W, T, -0.1, 0.13);
  rooms.forEach(([, a, b, door], i) => {
    const t = names[i]; if (t) { const [a, b] = o.spot?.[i] ?? [rooms[i]![1], rooms[i]![2]], h = o.size ?? 0.42, s = Math.min(h, (T - H) * 0.72); fit(g, hi, f, 'sans', t, a + 0.7, b - 0.7, H + (T - H - s) * 0.5, s, o.ink ?? INK.white, { d: 0.145, depth: 0, tol: 0.02 }); } if (!hi) return;
    g.use(frame); slab(g, f, a, 0, a + 0.22, H, 0, 0.13, 'tb'); if (i === rooms.length - 1) slab(g, f, b - 0.22, 0, b, H, 0, 0.13, 'tb'); slab(g, f, a + 0.22, 0, b - 0.22, 0.14, 0, 0.08, 'lrb'); if (H > 3.4) slab(g, f, a + 0.22, 2.7, b - 0.22, 2.78, 0, 0.06, 'lr');
    const n = Math.max(1, Math.round((b - a) / 2.4)); for (let k = 1; k < n; k++) { const u = lerp(a, b, k / n); if (door !== undefined && Math.abs(u - door) < 1.05) continue; slab(g, f, u - 0.035, 0.14, u + 0.035, H, 0, 0.08, 'tb'); }
    if (door !== undefined) doors(g, f, door - 0.95, door + 0.95, 2.7, 2, { frame, glass: hall(id), pull: B.silver, d: 0.04, lite: true });
  });
  return f;
}

/** Row of openings: from, to, share of a bay that is open, how thick the wall is there; bars side by side if it is a window. */
export interface Row { v0: number; v1: number; w: number; deep: number; bars?: number }
/** The same opening seen from behind a wall of this length. */
export const mirrored = (q: readonly V2[], len: number): V2[] => q.map(([u, v]): V2 => [len - u, v]).reverse();
/** Wall with `n` bays of openings one above the other. */
export function bays(g: Geo, hi: boolean, f: Face, n: number, v0: number, v1: number, mat: number, rows: readonly Row[], u0 = 0, u1 = f.len): void {
  const b = (u1 - u0) / n, at = (i: number, r: Row): V2[] => { const u = u0 + (i + 0.5) * b, w = (b * r.w) / 2; return rect(u - w, r.v0, u + w, r.v1); }, holes = rows.flatMap((r) => Array.from({ length: n }, (_, i) => ({ r, loop: at(i, r) })));
  g.use(mat); sheet(g, f, rect(0, v0, f.len, v1), holes.map((h) => h.loop)); if (!hi) return;
  // arcades: the side of the piers that faces whoever walks behind them
  for (const r of rows) if (r.deep > 0.8) sheet(g, f.back(-r.deep), rect(0, r.v0, f.len, r.v1 + 0.6), Array.from({ length: n }, (_, i) => mirrored(at(n - 1 - i, r), f.len)));
  for (const { r, loop } of holes) {
    g.use(mat); reveal(g, f, loop, 0, -r.deep); if (!r.bars) continue; const [a, , c] = loop as [V2, V2, V2]; g.use(B.black);
    for (let k = 0; k <= r.bars; k++) { const u = lerp(a[0] + 0.05, c[0] - 0.05, k / r.bars); slab(g, f, u - 0.05, a[1], u + 0.05, c[1], -r.deep, -r.deep + 0.1, 'tb'); } for (const v of [a[1] + 0.05, c[1] - 0.05]) slab(g, f, a[0], v - 0.05, c[0], v + 0.05, -r.deep, -r.deep + 0.08, 'lr');
  }
}
/** Upright metal ribs in front of a wall. */
export function ribs(g: Geo, hi: boolean, f: Face, u0: number, u1: number, v0: number, v1: number, step = 0.6, mat: number = B.rust, d = 0.32, back: number = B.shade): void {
  if (!hi) { g.use(mat); slab(g, f, u0, v0, u1, v1, -0.1, d * 0.7); return; } g.use(back); slab(g, f, u0, v0, u1, v1, -0.1, 0.04); g.use(mat); slab(g, f, u0, v0, u1, v0 + 0.14, 0.04, d + 0.03, 'lr'); slab(g, f, u0, v1 - 0.14, u1, v1, 0.04, d + 0.03, 'lr');
  const n = Math.max(1, Math.round((u1 - u0) / step)); for (let i = 0; i < n; i++) { const u = lerp(u0, u1, (i + 0.5) / n); slab(g, f, u - step * 0.13, v0 + 0.14, u + step * 0.13, v1 - 0.14, 0.04, d, 'tb'); }
}
/** Glass guard along the edge of a floor at height y. */
export function guard(g: Geo, hi: boolean, path: readonly number[], y: number, h = 1.1): void {
  const p: V3[] = []; for (let i = 0; i < path.length; i += 2) p.push([path[i]!, y, path[i + 1]!]); if (hi) { rail(g, p, h, { every: 1.9, r: 0.022, bars: 0, glass: CLEAR_GLASS, metal: CASE }); return; }
  g.use(GL.rail); for (let i = 0; i + 1 < p.length; i++) { const a = p[i]!, b = p[i + 1]!; g.quad2([a[0], y + h * 0.8, a[2]], [b[0], y + h * 0.8, b[2]], [b[0], y + h, b[2]], [a[0], y + h, a[2]]); }
}
export const post = (g: Geo, hi: boolean, x: number, z: number, y0: number, y1: number, r: number): void => { g.use(M.concrete).cylinder([x, y0, z], [x, y1, z], r, r, hi ? 14 : 5, false); };
/** Footbridge between two points, w metres wide, its floor at y: dark steel trusses with glass along both sides, boards below. */
export function bridge(g: Geo, hi: boolean, a: V2, b: V2, y: number, w: number): void {
  const f = Face.from(a[0], a[1], b[0], b[1], y), W = f.len, h = 1.15, n = Math.max(2, Math.round(W / 2.1)), e = w / 2; g.use(B.pave).quad(f.p(0, 0.008, e), f.p(W, 0.008, e), f.p(W, 0.008, -e), f.p(0, 0.008, -e)); g.use(M.wood).quad(f.p(0, -0.42, -e), f.p(W, -0.42, -e), f.p(W, -0.42, e), f.p(0, -0.42, e));
  for (const q of [f.sub(0, W, 0, e), f.back(-e)]) {
    g.use(B.black); slab(g, q, 0, -0.5, W, 0.02, -0.14, 0.06, 'lr'); if (!hi) { slab(g, q, 0, h - 0.12, W, h, -0.1, 0.04, 'lr'); continue; }
    beam(g, q.p(0, h - 0.05, -0.04), q.p(W, h - 0.05, -0.04), 0.14, 0.12, [0, 1, 0], false); for (let i = 0; i < n; i++) { const u0 = (i * W) / n, u1 = ((i + 1) * W) / n, up = i % 2 === 0; beam(g, q.p(u0, up ? 0 : h - 0.1, -0.04), q.p(u1, up ? h - 0.1 : 0, -0.04), 0.08, 0.1, [q.nx, 0, q.nz], false); if (i) slab(g, q, u0 - 0.04, 0, u0 + 0.04, h - 0.1, -0.08, 0, 'tb'); }
    g.use(CLEAR_GLASS); g.quad2(q.p(0, 0.05, -0.12), q.p(W, 0.05, -0.12), q.p(W, h - 0.1, -0.12), q.p(0, h - 0.1, -0.12)); g.use(B.black); slab(g, q.back(-0.14), 0, -0.02, W, 0.05, -0.02, 0, 'lr');
  }
}
/** Flight of stairs down from the head of an opening, seen from below: steps on the right, broad seats with boards on the left, rails. */
export function flight(g: Geo, hi: boolean, f: Face, low: number, up: number, run: number, split: number): void {
  const W = f.len; if (!hi) { g.use(B.pave); g.quad(f.p(0, low, run), f.p(W, low, run), f.p(W, up, 0), f.p(0, up, 0)); return; }
  g.use(M.concreteDark); steps(g, f, split, W, low, 34, (up - low) / 34, run / 34); const n = 12, r = (up - low) / n, t = run / n; g.use(M.concrete); steps(g, f, 0, split, low, n, r, t);
  for (let i = 0; i < n - 1; i++) { const d = run - (i + 1) * t, v = low + (i + 1) * r; g.use(M.wood); slab(g, f, 0.25, v, split - 0.25, v + 0.07, d + t * 0.35, d + t - 0.06, 'b'); }
  for (const [u, k] of [[split * 0.24, 2], [split * 0.7, 5], [split * 0.4, 8]] as const) { const p = f.p(u, 0, run - (k + 0.35) * t); tub(g, hi, p[0], low + (k + 1) * r, p[2], 0.42, 0.5, 0.5); }
  g.use(B.silver); for (const u of [split + 0.12, (split + W) / 2, W - 0.12]) { beam(g, f.p(u, up + 0.95, 0), f.p(u, low + 0.95, run), 0.05, 0.05, [0, 1, 0]); for (let k = 0; k <= 7; k++) { const p = f.p(u, 0, (run * k) / 7), v = lerp(up, low, k / 7); g.box(p[0], v + 0.47, p[2], 0.04, 0.96, 0.04, 'yY'); } }
}

// ---- what stands about -----------------------------------------------------------------------------------------------------------------------------------------
/** A mop of leaves round a dark core, r metres across the middle. */
function bush(g: Geo, x: number, y: number, z: number, r: number, h: number, seed: number): void {
  const R = rng(seed * 7919 + 11), n = 104, c0 = g.use(LEAF[0]!).vertexCount, unit = (v: V3): V3 => { const l = Math.hypot(...v) || 1; return [v[0] / l, v[1] / l, v[2] / l]; }; g.v([x, y + h * 0.62, z], [0, 1, 0]);
  for (let j = 1; j < 3; j++) for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2, e = j * 0.78; g.v([x + Math.cos(a) * Math.sin(e) * r * 0.62, y + Math.cos(e) * h * 0.62, z + Math.sin(a) * Math.sin(e) * r * 0.62], [Math.cos(a) * Math.sin(e), Math.cos(e), Math.sin(a) * Math.sin(e)], i * 0.3, j * 0.3); }
  for (let i = 0; i < 8; i++) { const k = (i + 1) % 8; g.tri(c0, c0 + 1 + k, c0 + 1 + i); g.tri(c0 + 1 + i, c0 + 1 + k, c0 + 9 + k); g.tri(c0 + 1 + i, c0 + 9 + k, c0 + 9 + i); }
  for (let i = 0; i < n; i++) {
    const a = i * 2.39996 + seed, e = Math.sqrt((i + 0.5) / n) * 1.52, c: V3 = [Math.sin(e) * Math.cos(a), Math.cos(e), Math.sin(e) * Math.sin(a)], k = 0.5 + 0.28 * R(), L = r * (0.34 + 0.3 * R()), w = L * (0.17 + 0.12 * R()), tw = (R() - 0.5) * 1.5, N = unit([c[0], c[1] + 0.55, c[2]]), d = unit([c[0] - c[2] * tw, c[1] * 0.8 + 0.4 - 0.6 * R(), c[2] + c[0] * tw]);
    const q = unit([d[1] * N[2] - d[2] * N[1], d[2] * N[0] - d[0] * N[2], d[0] * N[1] - d[1] * N[0]]), b: V3 = [x + c[0] * r * k, y + c[1] * h * k, z + c[2] * r * k], P = (t: number, o: number, drop: number): V3 => [b[0] + d[0] * L * t + q[0] * w * o, b[1] + d[1] * L * t + q[1] * w * o - drop * L, b[2] + d[2] * L * t + q[2] * w * o];
    g.use(LEAF[R() < 0.62 ? 0 : 1]!); const u = i * 0.37, f = g.v(b, N, u, 0); g.v(P(0.45, 1, 0.02), N, u + 0.1, 0.1); g.v(P(1, 0, 0.18), N, u, 0.25); g.v(P(0.45, -1, 0.02), N, u - 0.1, 0.1); g.tri(f, f + 1, f + 2); g.tri(f, f + 2, f + 3);
  }
}
/** Round planter with a bush. */
export function tub(g: Geo, hi: boolean, x: number, y: number, z: number, r = 0.65, h = 0.75, leaf = 1): void {
  g.use(CASE).cylinder([x, y, z], [x, y + h, z], r * 0.92, r, hi ? 12 : 6, 'top'); if (hi) { g.use(M.soil).disc([x, y + h + 0.004, z], [0, 1, 0], r * 0.9, 12); bush(g, x, y + h - 0.04, z, r * 1.15, leaf, Math.round(Math.abs(x * 7 + z * 3)) % 9); } else { g.use(M.grass); g.box(x, y + h + 0.25, z, r, 0.5, r, 'y'); }
}
/** Bench of boards on a dark plinth, turned by the direction (ux, uz). */
export function bench(g: Geo, x: number, y: number, z: number, ux: number, uz: number, len = 2.6): void {
  const f = Face.from(x - ux * len / 2, z - uz * len / 2, x + ux * len / 2, z + uz * len / 2, y); g.use(CASE); for (const q of [f.sub(0.1, len - 0.1, 0, 0.26), f.sub(0.1, len - 0.1).back(-0.26)]) slab(g, q, 0, 0, q.len, 0.4, 0, 0, 'lrtb'); g.use(M.wood); slab(g, f, 0, 0.4, len, 0.47, -0.32, 0.32); g.quad(f.p(len, 0.4, -0.32), f.p(0, 0.4, -0.32), f.p(0, 0.47, -0.32), f.p(len, 0.47, -0.32));
}
/** Clipped plants in black troughs along a path, breast high. */
export function hedge(g: Geo, path: readonly number[], y: number): void {
  for (const f of facesOf(path, y)) {
    g.use(CASE); slab(g, f, 0, 0, f.len, 0.42, -0.38, 0, 'lrt'); const h = f.back(-0.38); g.quad(h.p(f.len, 0), h.p(0, 0), h.p(0, 0.42), h.p(f.len, 0.42)); g.use(LEAF[0]!); const n = Math.max(2, Math.round(f.len / 0.55)), S: V2[] = [[0.03, 0.4], [0.05, 0.72], [-0.06, 0.92], [-0.32, 0.93], [-0.43, 0.7], [-0.41, 0.4]];
    const at = (i: number, k: number): V3 => { const [d, v] = S[k]!, r = Math.sin(i * 2.7 + k * 4.3) * 0.05 + Math.sin(i * 0.9 + k) * 0.03; return f.p(Math.min(f.len, (i / n) * f.len), v + (k > 0 && k < 5 ? r : 0), d + (d > -0.19 ? r : -r)); };
    for (let i = 0; i < n; i++) for (let k = 0; k + 1 < S.length; k++) g.quad(at(i, k), at(i + 1, k), at(i + 1, k + 1), at(i, k + 1)); for (const i of [0, n]) { const c = [0, 1, 2, 3, 4, 5].map((k) => at(i, k)); for (const [p, q, r, t] of [[0, 1, 4, 5], [1, 2, 3, 4]] as const) { if (i) g.quad(c[p]!, c[t]!, c[r]!, c[q]!); else g.quad(c[p]!, c[q]!, c[r]!, c[t]!); } }
  }
}
/** Table with two chairs. */
export function table(g: Geo, x: number, y: number, z: number, turn: number): void {
  const c = Math.cos(turn), s = Math.sin(turn); g.use(M.paintWhite).cylinder([x, y + 0.7, z], [x, y + 0.73, z], 0.38, 0.38, 10); g.use(CASE).cylinder([x, y, z], [x, y + 0.7, z], 0.035, 0.035, 5, false);
  for (const e of [-1, 1]) { const px = x + c * 0.72 * e, pz = z + s * 0.72 * e, f = Face.from(px + s * 0.2, pz - c * 0.2, px - s * 0.2, pz + c * 0.2, y); g.use(B.seat); g.box(px, y + 0.45, pz, 0.4, 0.04, 0.4); const b = e > 0 ? f.sub(0, f.len, 0, -0.2) : f.sub(0, f.len, 0, 0.2); g.quad2(b.p(0, 0.47), b.p(b.len, 0.47), b.p(b.len, 0.85), b.p(0, 0.85)); g.use(CASE); for (const [i, k] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) g.box(px + i * 0.17, y + 0.22, pz + k * 0.17, 0.03, 0.44, 0.03, 'yY'); }
}
/** Lamp on a pier that shines up and down. */
export function sconce(g: Geo, f: Face, u: number, v: number): void { g.use(CASE); slab(g, f, u - 0.07, v - 0.2, u + 0.07, v + 0.2, 0, 0.14); g.use(M.lampWarm); slab(g, f, u - 0.05, v + 0.2, u + 0.05, v + 0.215, 0.02, 0.12, 'lrb'); slab(g, f, u - 0.05, v - 0.215, u + 0.05, v - 0.2, 0.02, 0.12, 'lrt'); }
/** Lamps let into a ceiling along a path, every `every` metres. */
export function downlights(g: Geo, path: readonly number[], y: number, every: number, s = 0.11): void {
  g.use(B.glow); for (const f of facesOf(path)) { const n = Math.max(1, Math.round(f.len / every)); for (let i = 0; i < n; i++) { const p = f.p(((i + 0.5) / n) * f.len, 0); g.quad([p[0] - s, y, p[2] - s], [p[0] + s, y, p[2] - s], [p[0] + s, y, p[2] + s], [p[0] - s, y, p[2] + s]); } }
}
/** Black information pillar. */
export function pylon(g: Geo, hi: boolean, x: number, y: number, z: number, ux: number, uz: number, title = 'THE WELL'): void {
  const f = Face.from(x - ux * 0.45, z - uz * 0.45, x + ux * 0.45, z + uz * 0.45, y); g.use(CASE); for (const q of [f.sub(0, 0.9, 0, 0.13), f.back(-0.13)]) { g.use(CASE); slab(g, q, 0, 0, 0.9, 2.7, -0.13, 0); if (hi) fit(g, hi, q, 'sans', title, 0.1, 0.8, 2.3, 0.13, INK.white, { d: 0.006, depth: 0, tol: 0.02 }); }
}
