/**
 * Low roofs with wide eaves for the houses of the suburbs (BuildingRec.eaves): hipped or with gables, over any outline with right angles. Every rectangle that fits into the outline and cannot
 * grow any further carries a roof of its own, and the highest of them is the one that is seen: that gives the valleys between two wings by itself. Boards along the edges, the closed underside
 * of the eaves, dormers and a low chimney come with it. The parts say what they are, city_mat.wgsl paints them (rowroofs.ts).
 */
import type { BuildingRec, Eaves } from '../shared/city-types.ts';
import { PART, type RowRoof } from './rowroofs.ts';

/** Sides that `Eaves.g` can name: whoever looks out of the front has the right side at the end of the first wall. */
export const SIDE = { Front: 1, Right: 2, Back: 4, Left: 8 } as const;
/** Height of the boards along the edge of a roof, and how far a roof reaches out over a gable at most. */
export const BOARD = 0.17, RAKE = 0.5;

type Pt = [u: number, v: number];
/** l(u, v) = a u + b v + c */ type Line = [a: number, b: number, c: number];
interface Rect { u0: number; v0: number; u1: number; v1: number }
/** Such a rectangle with its eaves: the slopes that rise from its sides, where it ends without one, and which of its sides are gables. */
interface Wing { wall: Rect; out: Rect; slopes: { side: number; l: Line }[]; ends: Line[]; gables: number; /** all sides without a slope: gables, and where a higher wall stands */ shut: number }

const val = (l: Line, p: Pt): number => l[0] * p[0] + l[1] * p[1] + l[2], sub = (a: Line, b: Line): Line => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
/** The part of a convex outline where l >= 0. */
function clip(p: Pt[], l: Line): Pt[] {
  const o: Pt[] = []; for (let i = 0; i < p.length; i++) { const a = p[i]!, b = p[(i + 1) % p.length]!, x = val(l, a), y = val(l, b); if (x >= -1e-7) o.push(a); if ((x > 1e-7 && y < -1e-7) || (x < -1e-7 && y > 1e-7)) { const t = x / (x - y); o.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); } } return o;
}
const area = (p: Pt[]): number => { let s = 0; for (let i = 0; i < p.length; i++) { const a = p[i]!, b = p[(i + 1) % p.length]!; s += a[0] * b[1] - b[0] * a[1]; } return Math.abs(s / 2); };
const lines = (l: number[]): number[] => { const o: number[] = []; for (const v of l.sort((a, b) => a - b)) if (!o.length || v - o.at(-1)! > 0.02) o.push(v); return o; };
const inside = (p: Pt[], u: number, v: number): boolean => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const a = p[i]!, b = p[j]!; if (a[1] > v !== b[1] > v && u < ((b[0] - a[0]) * (v - a[1])) / (b[1] - a[1]) + a[0]) c = !c; } return c; };

/** An outline with right angles as a board of squares: lines across, lines along, and which squares belong to it. */
interface Board { us: number[]; vs: number[]; has(i: number, j: number): boolean }
function boardOf(p: Pt[]): Board { const us = lines(p.map((q) => q[0])), vs = lines(p.map((q) => q[1])), w = us.length - 1, on = new Uint8Array(Math.max(0, w * (vs.length - 1))); for (let j = 0; j + 1 < vs.length; j++) for (let i = 0; i < w; i++) on[j * w + i] = inside(p, (us[i]! + us[i + 1]!) / 2, (vs[j]! + vs[j + 1]!) / 2) ? 1 : 0; return { us, vs, has: (i, j) => i >= 0 && j >= 0 && i < w && j + 1 < vs.length && on[j * w + i] === 1 }; }
/** All rectangles of filled squares that cannot grow, with the sides of each that lie on the edge of the outline as a whole. */
export function wings(p: Pt[]): (Rect & { free: number })[] {
  const { us, vs, has } = boardOf(p), out: (Rect & { free: number })[] = [], full = (i0: number, j0: number, i1: number, j1: number): boolean => { for (let j = j0; j < j1; j++) for (let i = i0; i < i1; i++) if (!has(i, j)) return false; return true; }, bare = (i0: number, j0: number, i1: number, j1: number): boolean => { for (let j = j0; j < j1; j++) for (let i = i0; i < i1; i++) if (has(i, j)) return false; return true; };
  for (let j0 = 0; j0 + 1 < vs.length; j0++) for (let j1 = j0 + 1; j1 < vs.length; j1++) for (let i0 = 0; i0 + 1 < us.length; i0++) for (let i1 = i0 + 1; i1 < us.length; i1++) {
    if (!full(i0, j0, i1, j1) || full(i0 - 1, j0, i0, j1) || full(i1, j0, i1 + 1, j1) || full(i0, j0 - 1, i1, j0) || full(i0, j1, i1, j1 + 1)) continue;
    out.push({ u0: us[i0]!, v0: vs[j0]!, u1: us[i1]!, v1: vs[j1]!, free: (bare(i0, j0 - 1, i1, j0) ? SIDE.Front : 0) | (bare(i1, j0, i1 + 1, j1) ? SIDE.Right : 0) | (bare(i0, j1, i1, j1 + 1) ? SIDE.Back : 0) | (bare(i0 - 1, j0, i0, j1) ? SIDE.Left : 0) });
  } return out;
}

/** The highest point of such a roof above the tops of the walls. */
export const ridgeOf = (e: Eaves, ring: Pt[]): number => Math.max(0, ...wings(ring).map((r) => { const w = wingOf(r, r.free, e); return Math.max(...facesOf([w]).flatMap((f) => f.p.map((q) => val(f.l, q)))); })) + BOARD;

function wingOf(r: Rect, free: number, e: Eaves): Wing {
  const ACROSS = SIDE.Left | SIDE.Right, ALONG = SIDE.Front | SIDE.Back, inner = (e.x ?? 0) & free, want = (e.g ?? 0) & free, two = (want & ACROSS) !== 0 && (want & ALONG) !== 0, way = inner ? (inner & ACROSS ? ACROSS : ALONG) : two ? (r.u1 - r.u0 >= r.v1 - r.v0 ? ACROSS : ALONG) : ACROSS | ALONG, g = (want & way & ~inner) | inner, rake = Math.min(e.o, RAKE), by = (s: number): number => (inner & s ? 0 : g & s ? rake : e.o);
  const out: Rect = { u0: r.u0 - by(SIDE.Left), v0: r.v0 - by(SIDE.Front), u1: r.u1 + by(SIDE.Right), v1: r.v1 + by(SIDE.Back) }, all: [number, Line][] = [[SIDE.Front, [0, 1, -out.v0]], [SIDE.Right, [-1, 0, out.u1]], [SIDE.Back, [0, -1, out.v1]], [SIDE.Left, [1, 0, -out.u0]]];
  return { wall: r, out, slopes: all.filter(([s]) => !(g & s)).map(([side, l]) => ({ side, l: l.map((v) => v * e.p) as Line })), ends: all.filter(([s]) => g & s).map(([, l]) => l), gables: g & ~inner, shut: g };
}
/** What is seen of the slopes of several wings: outlines without dents, each with its height above the edge of the roof as a line. */
function facesOf(all: Wing[]): { p: Pt[]; l: Line }[] {
  const out: { p: Pt[]; l: Line }[] = [];
  all.forEach((w, n) => { for (const { side, l } of w.slopes) {
    let whole: Pt[] = [[w.out.u0, w.out.v0], [w.out.u1, w.out.v0], [w.out.u1, w.out.v1], [w.out.u0, w.out.v1]]; for (const o of w.slopes) if (o.side !== side) whole = clip(whole, sub(o.l, l)); if (whole.length < 3) continue; let left = [whole];
    all.forEach((o, m) => { if (m === n) return; const next: Pt[][] = []; // what the other wing covers goes away: it is where all of its lines are higher
      for (const p of left) { let rest = p; for (const d of [...o.slopes.map((s) => sub(s.l, l)), ...o.ends]) { if (rest.length < 3) break; const v = rest.map((q) => val(d, q)); if (v.every((x) => Math.abs(x) < 1e-6)) { if (m < n) continue; next.push(rest); rest = []; break; } const low = clip(rest, [-d[0], -d[1], -d[2]]); if (low.length > 2 && area(low) > 0.004) next.push(low); rest = clip(rest, d); } } left = next; });
    for (const p of left) if (p.length > 2 && area(p) > 0.004) out.push({ p, l });
  } }); return out;
}

/** Boards, undersides and chimneys can be left out for whoever only wants the slopes. */
export function lowRoof(b: BuildingRec): RowRoof | null {
  const e = b.eaves, r = b.outer, n = r.length / 2; if (!e || n < 3) return null;
  const x0 = r[0]!, z0 = r[1]!; let k = 1; while (k + 1 < n && Math.abs((r[k * 2]! - x0) * (r[k * 2 + 3]! - z0) - (r[k * 2 + 1]! - z0) * (r[k * 2 + 2]! - x0)) < 0.03 * Math.hypot(r[k * 2 + 2]! - x0, r[k * 2 + 3]! - z0) && Math.hypot(r[k * 2 + 2]! - x0, r[k * 2 + 3]! - z0) > Math.hypot(r[k * 2]! - x0, r[k * 2 + 1]! - z0)) k++;
  const L = Math.hypot(r[k * 2]! - x0, r[k * 2 + 1]! - z0); if (L < 0.05) return null; const dx = (r[k * 2]! - x0) / L, dz = (r[k * 2 + 1]! - z0) / L; // the first wall runs along the front, in as many pieces as it likes
  const ring: Pt[] = e.ring ? Array.from({ length: e.ring.length / 2 }, (_, i) => [e.ring![i * 2]!, e.ring![i * 2 + 1]!]) : Array.from({ length: n }, (_, i) => { const x = r[i * 2]! - x0, z = r[i * 2 + 1]! - z0; return [x * dx + z * dz, x * dz - z * dx]; });
  const at = (u: number, v: number, y: number): number[] => [x0 + dx * u + dz * v, y, z0 + dz * u - dx * v], y1 = b.y1, edge = y1 + BOARD, all = wings(ring).map((q) => wingOf(q, q.free, e)); if (!all.length) return null;
  const tris: number[] = [], parts: number[] = [], tri = (part: number, a: number[], c: number[], d: number[]): void => { tris.push(...a, ...c, ...d); parts.push(part); }, quad = (part: number, a: number[], c: number[], d: number[], f: number[]): void => { tri(part, a, c, d); tri(part, a, d, f); };
  const heightAt = (u: number, v: number): number => Math.max(0, ...all.map((w) => (w.ends.some((l) => val(l, [u, v]) < -1e-6) ? 0 : Math.min(...w.slopes.map((s) => val(s.l, [u, v]))))));
  for (const { p, l } of facesOf(all)) for (let i = 1; i + 1 < p.length; i++) { const [a, c, d] = [p[0]!, p[i]!, p[i + 1]!], up = (q: Pt): number[] => at(q[0], q[1], edge + val(l, q)), s = (c[0] - a[0]) * (d[1] - a[1]) - (d[0] - a[0]) * (c[1] - a[1]); if (Math.abs(s) < 0.004) continue; tri(PART.Roof, up(a), up(s > 0 ? d : c), up(s > 0 ? c : d)); }
  // gables: the wall under the slopes, one piece from the tops of the walls to the ridge
  const wall = e.boards ? PART.Boards : PART.Wall + (e.tone ?? 0), gables: { w: Wing; side: number; P: (t: number, out: number, y: number) => number[]; a: number; c: number; reach: number }[] = [];
  for (const w of all) for (const side of [SIDE.Front, SIDE.Right, SIDE.Back, SIDE.Left]) if (w.gables & side) { const q = w.wall, flat = side === SIDE.Front || side === SIDE.Back, s = side === SIDE.Front || side === SIDE.Left ? -1 : 1, line = side === SIDE.Front ? q.v0 : side === SIDE.Back ? q.v1 : side === SIDE.Left ? q.u0 : q.u1; gables.push({ w, side, P: (t, out, y) => (flat ? at(t, line + s * out, y) : at(line + s * out, t, y)), a: flat ? q.u0 : q.v0, c: flat ? q.u1 : q.v1, reach: Math.min(e.o, RAKE) }); }
  const under = (g: (typeof gables)[number], t: number): number => { const m = (g.a + g.c) / 2; return edge + e.p * (e.o + Math.min(t - g.a, g.c - t, m - g.a)); };
  for (const g of gables) { const m = (g.a + g.c) / 2, top = under(g, m) - 0.03, side = under(g, g.a) - 0.03; quad(wall, g.P(g.a, 0, y1 - 0.01), g.P(g.c, 0, y1 - 0.01), g.P(g.c, 0, side), g.P(g.a, 0, side)); tri(wall, g.P(g.a, 0, side), g.P(g.c, 0, side), g.P(m, 0, top)); }
  // the chimney goes through the slopes and ends above the ridge
  if (e.stack) { const [u, v, w, d, over] = e.stack as [number, number, number, number, number], y0 = Math.max(y1, edge + heightAt(u, v) - 0.6), top = edge + Math.max(heightAt(u, v) + 0.7, over), c: Pt[] = [[u - w / 2, v - d / 2], [u + w / 2, v - d / 2], [u + w / 2, v + d / 2], [u - w / 2, v + d / 2]]; for (let i = 0; i < 4; i++) { const a = c[i]!, f = c[(i + 1) % 4]!; quad(PART.Wall, at(a[0], a[1], y0), at(f[0], f[1], y0), at(f[0], f[1], top), at(a[0], a[1], top)); } quad(PART.Pane, at(...c[0]!, top), at(...c[3]!, top), at(...c[2]!, top), at(...c[1]!, top)); }
  // dormers of a house with rooms under its roof: a small gable with a window that looks to the front
  for (const [u, wide] of pairs(e.dorm ?? [])) {
    const hw = wide / 2, f = 0.75, base = edge + heightAt(u, f) - 0.12, sill = base + 0.18, eave = base + 1.32, top = eave + hw * 0.62, back = (y: number): number => { let v = f; while (v < 9 && edge + heightAt(u, v) < y) v += 0.05; return v; }, over = 0.18;
    quad(PART.Wall, at(u - hw, f, base), at(u + hw, f, base), at(u + hw, f, eave), at(u - hw, f, eave)); tri(PART.Wall, at(u - hw, f, eave), at(u + hw, f, eave), at(u, f, top)); for (const s of [-1, 1]) { tri(PART.Boards, at(u + s * hw, f, base), at(u + s * hw, back(eave), eave), at(u + s * hw, f, eave)); const lo = eave - over * 0.62 + 0.04; quad(PART.Roof, at(u + s * (hw + over), f - 0.22, lo), at(u, f - 0.22, top + 0.04), at(u, back(top) + 0.2, top + 0.04), at(u + s * (hw + over), back(lo) + 0.1, lo)); }
    const w = hw * 0.62; quad(PART.Boards, at(u - w - 0.08, f - 0.02, sill - 0.08), at(u + w + 0.08, f - 0.02, sill - 0.08), at(u + w + 0.08, f - 0.02, eave - 0.02), at(u - w - 0.08, f - 0.02, eave - 0.02)); for (const s of [-1, 1]) quad(PART.Pane, at(u + (s < 0 ? -w : 0.03), f - 0.03, sill), at(u + (s < 0 ? -0.03 : w), f - 0.03, sill), at(u + (s < 0 ? -0.03 : w), f - 0.03, eave - 0.1), at(u + (s < 0 ? -w : 0.03), f - 0.03, eave - 0.1));
  }
  const solid = parts.length;
  // the closed underside: under all wings, up to their eaves, but not out over a gable
  const flat = all.map((w): Rect => ({ u0: w.shut & SIDE.Left ? w.wall.u0 : w.out.u0, v0: w.shut & SIDE.Front ? w.wall.v0 : w.out.v0, u1: w.shut & SIDE.Right ? w.wall.u1 : w.out.u1, v1: w.shut & SIDE.Back ? w.wall.v1 : w.out.v1 }));
  const within = (l: Rect[], u: number, v: number): boolean => l.some((q) => u > q.u0 && u < q.u1 && v > q.v0 && v < q.v1), y = y1 - 0.012; flat.forEach((q, i) => { const [a, c, d, f] = [at(q.u0, q.v0, y - i * 0.004), at(q.u1, q.v0, y - i * 0.004), at(q.u1, q.v1, y - i * 0.004), at(q.u0, q.v1, y - i * 0.004)]; quad(PART.Boards, a, c, d, f); });
  // boards along the eaves, where no other wing takes over
  const outs = all.map((w) => w.out), us = lines(outs.flatMap((q) => [q.u0, q.u1])), vs = lines(outs.flatMap((q) => [q.v0, q.v1])); all.forEach((w, i) => { const q = w.out; for (const { side } of w.slopes) { const flatWay = side === SIDE.Front || side === SIDE.Back, k = side === SIDE.Front ? q.v0 : side === SIDE.Back ? q.v1 : side === SIDE.Left ? q.u0 : q.u1, s = side === SIDE.Front || side === SIDE.Left ? -1 : 1, [lo, hi] = flatWay ? [q.u0, q.u1] : [q.v0, q.v1], cut = (flatWay ? us : vs).filter((t) => t > lo - 0.01 && t < hi + 0.01); let from: number | null = null;
    const put = (a: number, c: number): void => { const P = (t: number, h: number): number[] => (flatWay ? at(t, k + s * 0.004, h) : at(k + s * 0.004, t, h)); quad(PART.Boards, P(a, y1 - 0.03), P(c, y1 - 0.03), P(c, edge + 0.004), P(a, edge + 0.004)); };
    for (let j = 0; j + 1 < cut.length; j++) { const m = (cut[j]! + cut[j + 1]!) / 2, [pu, pv] = flatWay ? [m, k + s * 0.03] : [k + s * 0.03, m], [iu, iv] = flatWay ? [m, k - s * 0.03] : [k - s * 0.03, m], open = !within(outs, pu, pv) && !all.some((o, m2) => m2 < i && within([o.out], iu, iv) && sameEdge(o, side, k)); if (open && from === null) from = cut[j]!; if ((!open || j + 2 === cut.length) && from !== null) { put(from, open ? cut[j + 1]! : cut[j]!); from = null; } } } });
  // boards along the slopes of a gable, and the underside of what reaches out over it
  for (const g of gables) { const m = (g.a + g.c) / 2, lo = g.a - e.o, hi = g.c + e.o, h = (t: number): number => edge + e.p * Math.min(t - lo, hi - t), f = g.reach; for (const [a, c] of [[lo, m], [m, hi]] as const) { quad(PART.Boards, g.P(a, f + 0.004, h(a) - BOARD), g.P(c, f + 0.004, h(c) - BOARD), g.P(c, f + 0.004, h(c) + 0.004), g.P(a, f + 0.004, h(a) + 0.004)); quad(PART.Boards, g.P(a, 0, h(a) - BOARD + 0.02), g.P(c, 0, h(c) - BOARD + 0.02), g.P(c, f, h(c) - BOARD + 0.02), g.P(a, f, h(a) - BOARD + 0.02)); } }
  return { eave: y1, tris, parts, solid };
}
const pairs = (l: number[]): [number, number][] => Array.from({ length: l.length >> 1 }, (_, i) => [l[i * 2]!, l[i * 2 + 1]!]);
/** Has another wing the same edge there? One of the two boards is enough. */
const sameEdge = (o: Wing, side: number, k: number): boolean => o.slopes.some((s) => s.side === side) && Math.abs((side === SIDE.Front ? o.out.v0 : side === SIDE.Back ? o.out.v1 : side === SIDE.Left ? o.out.u0 : o.out.u1) - k) < 0.01;
