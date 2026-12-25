/**
 * The Michael Lee-Chin Crystal, 2007 (Daniel Libeskind): prisms that lean into one another over the pavement of Bloor Street. Boards of anodised aluminium with
 * open joints run another way on every face; slots and windows cut across them. Behind the large panes stand real rooms: leaning white walls, floors, steel.
 */
import { Geo, rng, type V2, type V3 } from '../../core/geo.ts';
import { defineMaterial, Emit } from '../../core/materials.ts';
import { D2R, beam, clean, inset, v3 } from './kit.ts';
import { Facet, clip, fill, plate } from './facet.ts';
import { GL } from './mats.ts';
import { pane, type Street } from './panes.ts';
import { C, REST, SIDES, at, type Bars, type Corner, type Opening, type Side } from './rom-data.ts';

const shade = (k: string, v: number) => defineMaterial(`lm.rom.board.${k}`, { color: [0.79 * v, 0.775 * v, 0.76 * v], rough: 0.4, metal: 0.35 });
const BOARD = [shade('a', 1), shade('b', 1.045), shade('c', 0.955), shade('d', 1.09)], PLAIN = defineMaterial('lm.rom.board.far', { color: [0.71, 0.697, 0.683], rough: 0.44, metal: 0.32 });
const JOINT = defineMaterial('lm.rom.joint', { color: [0.045, 0.044, 0.045], rough: 0.9, noSnow: true }), SEAM = defineMaterial('lm.rom.seam', { color: [0.24, 0.236, 0.232], rough: 0.8, noSnow: true }), FRAME = defineMaterial('lm.rom.frame', { color: [0.13, 0.13, 0.138], rough: 0.42, metal: 0.4 }), SLIT = defineMaterial('lm.rom.slit', { color: [0.16, 0.2, 0.225], rough: 0.05, glass: true, noSnow: true }), BLACK = defineMaterial('lm.rom.black', { color: [0.06, 0.06, 0.066], rough: 0.3, noSnow: true });
/** Plaster and steel inside. The ground floor is lit in the evening, the galleries above lie dark. */
const inside = (k: string, c: V3, emit: number) => defineMaterial(`lm.rom.in.${k}`, { color: c, rough: 0.85, noSnow: true, emissive: [1, 0.86, 0.62], emit, channel: Emit.Interior });
export const IN = { white: inside('white', [0.8, 0.82, 0.8], 0.006), lit: inside('lit', [0.84, 0.84, 0.8], 0.62), ceiling: inside('ceiling', [0.7, 0.71, 0.69], 0.16), floor: inside('floor', [0.5, 0.5, 0.49], 0.22), upper: inside('upper', [0.42, 0.42, 0.41], 0.004), steel: inside('steel', [0.74, 0.78, 0.75], 0.012), lamp: inside('lamp', [0.95, 0.93, 0.86], 7) };
/** Bloor Street in front, from the left to the right end as seen from there: what stands opposite is mirrored. */
const BLOOR: Street = [-38, 21, -128, 21];
export const PANE = pane({ size: [1.21, 3.6], joint: [0.001, 0.001], metal: [0.09, 0.09, 0.095], tint: [0.42, 0.55, 0.53], mirror: 0.17, clear: 0.66, tilt: 0.006, bulge: 0.004, street: BLOOR });
/** The doors: clear all through. */
export const SHEER = pane({ size: [0.9, 3], joint: [0.001, 0.001], metal: [0.6, 0.6, 0.6], tint: [0.55, 0.62, 0.6], mirror: 0.09, clear: 0.86, tilt: 0.003, bulge: 0.002, street: BLOOR });
export const DARK = { frame: FRAME, black: BLACK };
/** Width of a board with its joint, the joint, and how long the pieces are. */
const W = 0.3025, GAP = 0.036, LONG = 9.6;

interface Cut { a: number; w: number; gap: number; len?: number; mat: (row: number, piece: number) => number }
/**
 * A face laid in parallel boards, whatever its outline and however the holes overlap: every board is cut where an edge crosses it. One wide board without a joint
 * fills the whole face. `rear` turns it round, for the walls seen from inside.
 */
export function cover(g: Geo, f: Facet, ring: V2[], holes: V2[][], d: number, o: Cut, rear = false): Geo {
  const c = Math.cos(o.a * D2R), s = Math.sin(o.a * D2R), polys = [ring, ...holes].map((l) => l.map(([u, v]): V2 => [c * u + s * v, c * v - s * u])), back = ([x, y]: V2): V3 => f.p(c * x - s * y, s * x + c * y, d);
  const E: { a: V2; b: V2; k: number }[] = []; polys.forEach((l, k) => l.forEach((p, i) => { const q = l[(i + 1) % l.length]!; if (Math.abs(p[1] - q[1]) > 1e-6) E.push(p[1] < q[1] ? { a: p, b: q, k } : { a: q, b: p, k }); }));
  const X = (e: { a: V2; b: V2 }, t: number): number => e.a[0] + ((e.b[0] - e.a[0]) * (t - e.a[1])) / (e.b[1] - e.a[1]), stops = polys.flat().map((p) => p[1]);
  for (let i = 0; i < E.length; i++) for (let j = 0; j < i; j++) { const p = E[i]!, q = E[j]!, lo = Math.max(p.a[1], q.a[1]), hi = Math.min(p.b[1], q.b[1]); if (hi - lo < 1e-5) continue; const x0 = X(p, lo) - X(q, lo), x1 = X(p, hi) - X(q, hi); if (x0 * x1 < 0) stops.push(lo + ((hi - lo) * x0) / (x0 - x1)); }
  stops.sort((a, b) => a - b); const [t0, t1] = [Math.min(...polys[0]!.map((p) => p[1])), Math.max(...polys[0]!.map((p) => p[1]))];
  for (let row = Math.floor(t0 / o.w); row * o.w < t1; row++) {
    const lo = row * o.w + o.gap / 2, hi = (row + 1) * o.w - o.gap / 2, cuts = [lo, ...stops.filter((t) => t > lo + 1e-3 && t < hi - 1e-3), hi], slip = o.len ? rng(row * 911 + 77)() * o.len : 0;
    for (let i = 0; i + 1 < cuts.length; i++) {
      const a = cuts[i]!, b = cuts[i + 1]!, m = (a + b) / 2; if (b - a < 2e-3) continue; const hit = E.filter((e) => e.a[1] < m && e.b[1] > m).map((e) => ({ e, x: X(e, m) })).sort((p, q) => p.x - q.x); const on = polys.map(() => false); let from: (typeof hit)[0] | null = null;
      for (const h of hit) {
        const was = on[0]! && !on.some((v, k) => k > 0 && v); on[h.e.k] = !on[h.e.k]; const is = on[0]! && !on.some((v, k) => k > 0 && v); if (!was && is) from = h; if (!was || is || !from) continue;
        const l0 = X(from.e, a), l1 = X(from.e, b), r0 = X(h.e, a), r1 = X(h.e, b); if ((r0 - l0 + r1 - l1) * (b - a) < 0.006) continue;
        const ends: [number, number][] = [[l0, l1]], first = o.len ? Math.ceil((Math.max(l0, l1) + 0.4 - slip) / o.len) : 0; if (o.len) for (let k = first; k * o.len + slip < Math.min(r0, r1) - 0.4; k++) ends.push([k * o.len + slip, k * o.len + slip]); ends.push([r0, r1]);
        for (let k = 0; k + 1 < ends.length; k++) { const p = ends[k]!, q = ends[k + 1]!; g.use(o.mat(row, first + k)); const A = back([p[0], a]), B = back([q[0], a]), D = back([q[1], b]), H = back([p[1], b]); if (rear) g.quad(B, A, H, D); else g.quad(A, B, D, H); }
      }
    }
  }
  return g;
}
const all = (mat: number): Cut => ({ a: 0, w: 400, gap: 0, mat: () => mat }), turned = (l: V2[]): V2[] => { let s = 0; l.forEach((p, i) => { const q = l[(i + 1) % l.length]!; s += p[0] * q[1] - q[0] * p[1]; }); return s < 0 ? l.slice().reverse() : l; };
/** Boards come four and four in one tone, as they came from the coil. */
const boards = (a: number, seed: number): Cut => ({ a, w: W, gap: GAP, len: LONG, mat: (row, piece) => { const r = rng((seed * 7919 + Math.floor(row / 4) * 31337 + piece * 613) | 0)(); return BOARD[r < 0.42 ? 0 : r < 0.66 ? 1 : r < 0.9 ? 2 : 3]!; } });

/** The part of a leaning strip of glazing bars that lies in a window. */
function bars(g: Geo, f: Facet, loop: V2[], b: Bars, t: number, d0: number, d1: number): void {
  const c = Math.cos(b.a * D2R), s = Math.sin(b.a * D2R), R = 60, off = loop.map(([u, v]) => c * v - s * u), lo = Math.ceil((Math.min(...off) + 0.1 - b.off) / b.step), hi = Math.floor((Math.max(...off) - 0.1 - b.off) / b.step);
  for (let k = lo; k <= hi; k++) { const at = b.off + k * b.step, P = (x: number, y: number): V2 => [c * x - s * y, s * x + c * y]; strip(g, f, loop, [P(-R, at - t / 2), P(R, at - t / 2), P(R, at + t / 2), P(-R, at + t / 2)], d0, d1); }
}
/** A flat bar behind and before the glass, cut to the window (which may be bent inwards at one corner). */
function strip(g: Geo, f: Facet, loop: V2[], l: V2[], d0: number, d1: number): void {
  const q = clip(l, hullOf(loop)); if (q.length < 3) return; g.use(FRAME); plate(g, f, q, d0, d1); fill(g, new Facet(q.map(([u, v]) => f.p(u, v, d0)), v3.scale(f.n, -1)));
}
const hullOf = (l: V2[]): V2[] => { const p = l.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]), half = (q: V2[]): V2[] => { const h: V2[] = []; for (const c of q) { while (h.length > 1 && (h[h.length - 1]![0] - h[h.length - 2]![0]) * (c[1] - h[h.length - 2]![1]) - (h[h.length - 1]![1] - h[h.length - 2]![1]) * (c[0] - h[h.length - 2]![0]) <= 0) h.pop(); h.push(c); } h.pop(); return h; }; return [...half(p), ...half(p.reverse())]; };
/** Raised frame round an opening: out from the boards, back to the glass. */
function frame(g: Geo, f: Facet, loop: V2[], t: number, out: number, back: number): V2[] {
  const inn = inset(loop, t); g.use(FRAME); loop.forEach((a, i) => { const j = (i + 1) % loop.length, b = loop[j]!, p = inn[i]!, q = inn[j]!, P = f.p.bind(f); if (Math.hypot(a[0] - b[0], a[1] - b[1]) < 1e-3) return;
    g.quad(P(...a, out), P(...b, out), P(...q, out), P(...p, out)); g.quad(P(...b, out), P(...a, out), P(...a, -0.08), P(...b, -0.08)); g.quad(P(...p, out), P(...q, out), P(...q, back), P(...p, back)); });
  return inn;
}

export interface Shell { g: Geo; panes: Geo; hi: boolean }
const facet = (s: Side): Facet => new Facet(s.ring.map(at), s.hint, at(s.o));
export const FACE = { EN: facet(SIDES.EN), NE: facet(SIDES.NE), NW: facet(SIDES.NW), W: facet(SIDES.W), S: facet(SIDES.S) };
export type FaceName = keyof typeof FACE;
/** Depth of the glass, of the lining of the walls. */
const DG = -0.12, DL = -0.75, /** glass of a slot: before the boards, deep in its frame */ DS = 0.02;
/** The outline of a layer behind the boards: it ends where it would come out through the next face. */
const CORNERS: Corner[][] = [...Object.values(SIDES).map((s) => s.ring), ...REST.map((r) => r[0])], PLANES: Facet[] = [...Object.values(FACE), ...REST.map(([k, h]) => new Facet(k.map(at), h))];
/** The faces that meet face i along an edge, turning away from it. */
const BESIDE: Facet[][] = PLANES.map((_, i) => PLANES.filter((q, j) => { const mine = CORNERS[i]!, side = (c: Corner): number => v3.dot(v3.sub(at(c), q.o), q.n); return j !== i && CORNERS[j]!.filter((c) => mine.includes(c)).length > 1 && mine.some((c) => side(c) < -0.6) && !mine.some((c) => side(c) > 0.6); }));
/** What is left of a polygon behind face i, or of a line, when all that comes nearer than `keep` to the faces beside it is taken away. */
export function inward(i: number, poly: V3[], keep: number): V3[] {
  for (const q of BESIDE[i]!) { const D = (p: V3): number => -keep - v3.dot(v3.sub(p, q.o), q.n), src = poly; poly = []; src.forEach((b, k) => { const a = src[(k || src.length) - 1]!, da = D(a), db = D(b); if (da >= 0 !== db >= 0) { const t = da / (da - db); poly.push(a.map((v, n) => v + (b[n]! - v) * t) as V3); } if (db >= 0) poly.push(b); }); }
  return poly;
}
const layer = (i: number, d: number, keep: number): V2[] => { const f = PLANES[i]!; return inward(i, f.pts.map(([u, v]) => f.p(u, v, d)), -keep).map((p) => f.uv(p)); };

function glaze(s: Shell, name: string, side: Side, f: Facet, o: Opening, i: number): void {
  const { g, panes, hi } = s, l = turned(o.l), door = name === 'NE' && i === 2; if (door) return;
  if (!hi) { g.use(o.kind === 'slot' ? SLIT : GL.dark); fill(g, f, l, o.kind === 'slot' ? 0.04 : 0.025); return; }
  if (o.kind === 'slot') {
    const wide = Math.min(...l.map((a, k) => { const b = l[(k + 1) % l.length]!; return Math.hypot(a[0] - b[0], a[1] - b[1]); })), inn = frame(g, f, l, Math.min(0.12, wide * 0.18), 0.16 + (i % 5) * 0.006, DS); g.use(SLIT); fill(g, f, inn, DS);
    // cross bars every few metres, as on the photographs
    const long = l.map((a, k): [number, V2, V2] => { const b = l[(k + 1) % l.length]!; return [Math.hypot(a[0] - b[0], a[1] - b[1]), a, b]; }).sort((a, b) => b[0] - a[0])[0]!, [L, a, b] = long, dir: V2 = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], n = Math.floor(L / 3.6);
    for (let k = 1; k <= n; k++) { const t = (L * k) / (n + 1), p: V2 = [a[0] + dir[0] * t, a[1] + dir[1] * t], e = 0.045, w = 2; strip(g, f, inn, [[p[0] - dir[0] * e + dir[1] * w, p[1] - dir[1] * e - dir[0] * w], [p[0] + dir[0] * e + dir[1] * w, p[1] + dir[1] * e - dir[0] * w], [p[0] + dir[0] * e - dir[1] * w, p[1] + dir[1] * e + dir[0] * w], [p[0] - dir[0] * e - dir[1] * w, p[1] - dir[1] * e + dir[0] * w]], DS, DS + 0.07); }
    return;
  }
  const inn = frame(g, f, l, 0.2, 0.1 + i * 0.006, DG - 0.02), dark = side.black?.map((q) => clip(turned(q), hullOf(inn))).filter((q) => q.length > 2) ?? [];
  for (const b of side.bars ?? []) bars(g, f, inn, b, b.step < 2 ? 0.075 : 0.085, DG - 0.1, DG + (b.step < 2 ? 0.024 : 0.019));
  for (const v of side.levels ?? []) strip(g, f, inn, [[-60, v - 0.06], [60, v - 0.06], [60, v + 0.06], [-60, v + 0.06]], DG - 0.09, DG + 0.014);
  for (const q of dark) { g.use(BLACK); fill(g, f, q, DG + 0.034); }
  const [b0, b1] = side.bars ?? []; if (!b0) return; const rad = b0.a * D2R, c = Math.cos(rad), si = Math.sin(rad), q = b1 ?? { a: b0.a + 90, step: 3.6, off: 0 }, cq = Math.cos(q.a * D2R), sq = Math.sin(q.a * D2R);
  const b = panes.vertexCount, tri = new Geo(); fill(tri, f, inn, DG); panes.use(PANE); for (let k = 0; k < tri.vertexCount; k++) { const u = tri.uv[k * 2]!, v = tri.uv[k * 2 + 1]!; panes.v([tri.pos[k * 3]!, tri.pos[k * 3 + 1]!, tri.pos[k * 3 + 2]!], f.n, (c * v - si * u - b0.off) / b0.step, (cq * v - sq * u - q.off) / q.step); } for (let k = 0; k < tri.idx.length; k += 3) panes.tri(b + tri.idx[k]!, b + tri.idx[k + 1]!, b + tri.idx[k + 2]!);
}

/** Dark strip along an arris where two faces meet. */
const ARRIS: [Corner, Corner, number?][] = [['e0', 'K2'], ['e0', 'v33'], ['e0', 'v3'], ['v33', 'v14'], ['v33', 'fE'], ['K2', 'fEN', 0.15], ['F', 'K', 0.14], ['F', 'T'], ['F', 'v20'], ['A', 'B'], ['A', 'v10'], ['B', 'D'], ['B', 'v31'], ['T', 't4'], ['K2', 'v20'], ['v3', 'v4'], ['A', 'v9'], ['v0', 'v6'], ['v0', 'v1'], ['v3', 'v30'], ['v18', 'v17']];

export function crystal(g: Geo, panes: Geo, hi: boolean): void {
  const s: Shell = { g, panes, hi }; let seed = 1;
  for (const [name, side] of Object.entries(SIDES)) {
    const f = FACE[name as FaceName], ring = f.pts, holes = side.open.filter((o) => o.kind === 'clear').map((o) => turned(o.l)), i = seed - 1; seed++;
    if (hi) {
      cover(g, f, layer(i, -0.05, -0.01), holes, -0.05, all(name === 'S' ? SEAM : JOINT)); const two = side.boards2 && turned(side.boards2.ring); cover(g, f, ring, two ? [...holes, two] : holes, 0, boards(side.boards, seed));
      if (two) cover(g, f, clip(two, hullOf(ring)), holes, 0, boards(side.boards2!.a, seed + 40)); const wall = layer(i, DL, DL), sill = (6.2 - f.o[1]) / f.V[1], part = (up: boolean): V2[] => clip(wall, up ? [[-99, sill], [99, sill], [99, 99], [-99, 99]] : [[-99, -99], [99, -99], [99, sill], [-99, sill]]); cover(g, f, part(true), holes, DL, all(IN.white), true); cover(g, f, part(false), holes, DL, all(IN.lit), true);
      for (const o of side.open) if (o.kind === 'clear') { const l = turned(o.l); g.use(IN.white); l.forEach((a, m) => { const b = l[(m + 1) % l.length]!; const q = inward(i, [f.p(...a, DG), f.p(...b, DG), f.p(...b, DL), f.p(...a, DL)], 0.06); for (let k = 1; k + 1 < q.length; k++) g.face3(q[0]!, q[k]!, q[k + 1]!); }); }
    } else cover(g, f, ring, [], 0, all(PLAIN));
    side.open.forEach((o, i) => glaze(s, name, side, f, o, i));
    if (hi) side.open.filter((o) => o.cap).forEach((o) => { const l = turned(o.l), top = l.slice().sort((a, b) => b[1] - a[1]).slice(0, 2).sort((a, b) => a[0] - b[0]), [a, b] = top as [V2, V2], low = l.filter((p) => !top.includes(p)), m: V2 = [(low[0]![0] + low[1]![0]) / 2 - (a[0] + b[0]) / 2, (low[0]![1] + low[1]![1]) / 2 - (a[1] + b[1]) / 2], L = Math.hypot(...m), k = 1.5 / L, e = 0.55 / L; g.use(FRAME); plate(g, f, turned([[a[0] + m[0] * k, a[1] + m[1] * k], [b[0] + m[0] * k, b[1] + m[1] * k], [b[0] - m[0] * e, b[1] - m[1] * e], [a[0] - m[0] * e, a[1] - m[1] * e]]), -0.3, 0.19); });
  }
  REST.forEach(([k, , a], r) => {
    const i = r + 5, f = PLANES[i]!, rear = r > 6; if (!hi) { cover(g, f, f.pts, [], 0, all(PLAIN)); return; }
    // the roofs behind are only seen from the towers around: boards of double width do there
    cover(g, f, layer(i, -0.05, -0.01), [], -0.05, all(SEAM)); cover(g, f, f.pts, [], 0, rear ? { ...boards(a, 40 + r), w: W * 2, gap: 0.05, len: 16 } : boards(a, 40 + r)); if (k.every((c) => C[c][2] < 70)) cover(g, f, layer(i, DL, DL), [], DL, all(IN.white), true);
  });
  if (hi) { g.use(FRAME); for (const [a, b, w = 0.09] of ARRIS) beam(g, at(a), at(b), w, w); }
}
export { clean };
