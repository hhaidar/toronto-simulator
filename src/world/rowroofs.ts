/**
 * Roofs of old houses in a row (BuildingRec.row): one ridge along the street, behind it a flat rear wing, and on the street side a small pointed gable for every
 * house that has one, with painted boards along its edges and a window. The parts say what they are, city_mat.wgsl paints them.
 */
import earcut from 'earcut';
import type { BuildingRec } from '../shared/city-types.ts';
import { barOn } from './covers.ts';

/** What a triangle is; the numbers stand in city_mat.wgsl too. */
export const PART = { Roof: 0, /** wall of a gable in the first, second or third colour */ Wall: 1, Boards: 4, Pane: 5 } as const;
/** How a part is told to the shader: the wall number of a roof is -(building + 1) - part * PART_STEP. */
export const PART_STEP = 0.08;
/** The highest such a roof rises above the eaves, metres. */
export const RISE = 3.4;
export interface RowRoof { eave: number; /** x, y, z of three corners each */ tris: number[]; /** PART of every triangle */ parts: number[]; /** from this triangle on they are only drawn, no ray meets them */ solid: number }

/** The part of a ring where a <= v <= b; `f` tells v. */
function between(ring: number[], f: (x: number, z: number) => number, a: number, b: number): number[] {
  let r = ring; for (const [lim, s] of [[a, 1], [b, -1]] as const) {
    if (!Number.isFinite(lim)) continue; const o: number[] = [], n = r.length / 2;
    for (let i = 0; i < n; i++) { const j = (i + 1) % n, x0 = r[i * 2]!, z0 = r[i * 2 + 1]!, x1 = r[j * 2]!, z1 = r[j * 2 + 1]!, d0 = (f(x0, z0) - lim) * s, d1 = (f(x1, z1) - lim) * s; if (d0 >= 0) o.push(x0, z0); if (d0 * d1 < 0) { const t = d0 / (d0 - d1); o.push(x0 + (x1 - x0) * t, z0 + (z1 - z0) * t); } } r = o;
  } return r;
}

export function rowRoof(b: BuildingRec): RowRoof | null {
  const q = b.row, r = b.outer, n = r.length / 2; if (!q || !b.roof || b.holes?.length || q.e >= n || barOn(b)) return null; // (a terrace needs a flat roof)
  const j = (q.e + 1) % n, x0 = r[q.e * 2]!, z0 = r[q.e * 2 + 1]!, dx0 = r[j * 2]! - x0, dz0 = r[j * 2 + 1]! - z0, L = Math.hypot(dx0, dz0); if (L < 2.4) return null;
  const dx = dx0 / L, dz = dz0 / L, U = (x: number, z: number) => (x - x0) * dx + (z - z0) * dz, V = (x: number, z: number) => (x - x0) * dz - (z - z0) * dx; // V counts from the front into the house
  let D = 0; for (let i = 0; i < n; i++) D = Math.max(D, V(r[i * 2]!, r[i * 2 + 1]!)); if (D < 3) return null;
  const M = Math.min(D, q.deep ?? 8.4), H = M / 2, rise = Math.min(H * 0.8, RISE, (b.y1 - b.y0) * 0.45), eave = b.y1 - rise * 0.55, over = 0.32, top = eave + 0.015, h = (v: number) => top + rise * Math.max(0, 1 - Math.abs(v - H) / H);
  const tris: number[] = [], parts: number[] = [], P = (u: number, y: number, v: number): number[] => [x0 + dx * u + dz * v, y, z0 + dz * u - dx * v];
  const tri = (part: number, a: number[], c: number[], d: number[]) => { tris.push(...a, ...c, ...d); parts.push(part); }, quad = (part: number, a: number[], c: number[], d: number[], e: number[]) => { tri(part, a, c, d); tri(part, a, d, e); };
  /** A piece of the plan lifted to the height of the roof; faces up. */
  const lift = (ring: number[]): void => { const t = earcut(ring, [], 2); for (let i = 0; i < t.length; i += 3) { let [a, c, d] = [t[i]!, t[i + 1]!, t[i + 2]!]; const X = (k: number) => ring[k * 2]!, Z = (k: number) => ring[k * 2 + 1]!, s = (X(c) - X(a)) * (Z(d) - Z(a)) - (X(d) - X(a)) * (Z(c) - Z(a)); if (Math.abs(s) < 0.02) continue; if (s > 0) [c, d] = [d, c]; const p = (k: number) => [X(k), h(V(X(k), Z(k))), Z(k)]; tri(PART.Roof, p(a), p(c), p(d)); } };
  const homeAt = (u: number): number => Math.max(0, Math.min(q.n - 1, Math.floor((u / L) * q.n))), colour = (i: number): number => PART.Wall + (i % 3);
  const strips: [number, number][] = [[-Infinity, H], [H, M]]; if (D > M + 0.05) strips.push([M, Infinity]);
  for (const [a, c] of strips) { const ring = between(r, V, a, c); if (ring.length < 6) continue; lift(ring); if (a >= M) continue;
    // where the outline cuts the slopes there is a wall up to the roof
    for (let i = 0, m = ring.length / 2; i < m; i++) { const k = (i + 1) % m, ax = ring[i * 2]!, az = ring[i * 2 + 1]!, cx = ring[k * 2]!, cz = ring[k * 2 + 1]!, va = V(ax, az), vc = V(cx, cz); if (Math.abs(va - vc) < 0.05) continue; const wall = colour(homeAt((U(ax, az) + U(cx, cz)) / 2)); quad(wall, [ax, eave - 0.02, az], [cx, eave - 0.02, cz], [cx, h(vc), cz], [ax, h(va), az]); }
  }
  // the slope reaches out over the wall of the front, between the gables
  const sl = rise / H, w = L / q.n, gables = q.gables ?? (1 << q.n) - 1;
  const own: { u: number; hw: number; gh: number }[] = []; for (let i = 0; i < q.n; i++) if ((gables >> i) & 1) { const hw = Math.min(w * 0.4, 1.95), gh = Math.min(rise * 0.97, hw * 1.32); own.push({ u: (i + 0.5) * w, hw, gh }); const k = gh / rise * H, v = -0.06, out = -0.3, wide = hw + 0.28, low = top - 0.28 * (gh / hw), u = (i + 0.5) * w;
    tri(colour(i), P(u - hw, eave - 0.3, v), P(u + hw, eave - 0.3, v), P(u, top + gh, v)); tri(colour(i), P(u - hw, eave - 0.3, v), P(u - hw, top, v), P(u, top + gh, v)); tri(colour(i), P(u + hw, eave - 0.3, v), P(u + hw, top, v), P(u, top + gh, v));
    for (const s of [-1, 1]) { const apex = P(u, top + gh + 0.05, out), back = P(u, top + gh + 0.05, k + 0.2), foot = P(u + s * wide, low + 0.05, out), end = P(u + s * wide, low + 0.05, 0.05); quad(PART.Roof, foot, apex, back, end); } }
  let from = -0.05; for (const u1 of [...own.map((g) => g.u - g.hw - 0.1), L + 0.05]) { if (u1 - from > 0.1) quad(PART.Roof, P(from, top - over * sl, -over), P(u1, top - over * sl, -over), P(u1, top, 0), P(from, top, 0)); const g = own.find((q) => Math.abs(q.u - q.hw - 0.1 - u1) < 1e-6); if (g) from = g.u + g.hw + 0.1; }
  const solid = parts.length;
  for (const { u, hw, gh } of own) { // boards under the edges and an attic window: too thin for rays
    const f = -0.31, hang = 0.2, wide = hw + 0.28, low = top - 0.28 * (gh / hw); for (const s of [-1, 1]) quad(PART.Boards, P(u, top + gh + 0.05, f), P(u + s * wide, low + 0.05, f), P(u + s * wide, low + 0.05 - hang, f), P(u, top + gh + 0.05 - hang * 1.35, f));
    const ww = hw * 0.26, y0 = top + 0.12, y1 = top + gh * 0.46; quad(PART.Boards, P(u - ww - 0.09, y0 - 0.1, -0.085), P(u + ww + 0.09, y0 - 0.1, -0.085), P(u + ww + 0.09, y1 + 0.1, -0.085), P(u - ww - 0.09, y1 + 0.1, -0.085)); for (const s of [-1, 1]) quad(PART.Pane, P(u + (s < 0 ? -ww : 0.02), y0, -0.095), P(u + (s < 0 ? -0.02 : ww), y0, -0.095), P(u + (s < 0 ? -0.02 : ww), y1, -0.095), P(u + (s < 0 ? -ww : 0.02), y1, -0.095)); }
  return { eave, tris, parts, solid };
}
