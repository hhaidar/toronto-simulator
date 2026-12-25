/**
 * One of the three equal sides of Robarts Library, x to the right along the side, z outwards from the middle of the triangle, y up. Everything stands twice, mirrored
 * at the middle of the side. From the middle to the tip: banded pier, three hanging bays (low, high, low), pier, bay, stair tower, bay, pier, three bays, pier, a tall
 * slot of glass, the big bay beside the tip, and the pier that carries the beak. Measured on photographs from three streets, see docs/credits/landmarks.md.
 */
import { Geo, rng, type V2, type V3 } from '../../core/geo.ts';
import { defineMaterial } from '../../core/materials.ts';
import { Face, rect, reveal, sheet, sweep, wall, window as pane } from './kit.ts';
import { GL, L, litGlass } from './mats.ts';

export const ROB = {
  /** poured in lifts, warm and pale */ concrete: defineMaterial('robarts.concrete', { color: [0.66, 0.638, 0.575], rough: 0.92, tex: 'concrete' }),
  /** the smooth boxes at the foot of the bays, caps, bands */ smooth: defineMaterial('robarts.smooth', { color: [0.7, 0.68, 0.622], rough: 0.88, tex: 'plaster' }),
  /** grey panels with fine upright ribs */ ribs: defineMaterial('robarts.ribs', { color: [0.43, 0.424, 0.392], rough: 0.94, tex: 'metal_corrugated', texSize: 3.2 }),
  /** shadow in the joints between two lifts */ seam: defineMaterial('robarts.seam', { color: [0.27, 0.25, 0.22], rough: 0.95 }),
  /** blinds behind the glass */ blind: defineMaterial('robarts.blind', { color: [0.5, 0.47, 0.4], rough: 0.2, noSnow: true }),
  soffit: defineMaterial('robarts.soffit', { color: [0.53, 0.49, 0.42], rough: 0.95, tex: 'concrete' }),
} as const;
/** Heights over the street: roof, foot of the beam round it, upper and lower edge of the band over the entrance floors, sill of the low windows, height of one lift. */
export const TOP = 58.3, BEAM = 56.1, BAND = [11.7, 13.3] as const, SILL = 5, LIFT = 0.655;

type Path = V2[];
/** Place by the distance along the axis of the nearest tip and off that axis, towards this side. */
export const tip = (R: number, l: number): V2 => [0.866 * R - 0.5 * l, 0.5 * R + 0.866 * l];
const flat = (p: Path): number[] => p.flatMap((q) => q), flip = (p: Path): Path => [...p].reverse().map(([x, z]) => [-x, z] as V2);
/** Walls over an open line on the ground, the outside on the right. */
export function curtain(g: Geo, p: readonly number[], y0: number, y1: number): Geo { for (let i = 0; i + 3 < p.length; i += 2) { const f = Face.from(p[i]!, p[i + 1]!, p[i + 2]!, p[i + 3]!); g.quad(f.p(0, y0), f.p(f.len, y0), f.p(f.len, y1), f.p(0, y1), [[0, y0], [f.len, y0], [f.len, y1], [0, y1]]); } return g; }
/** Between two such lines at two heights. */
function shed(g: Geo, a: Path, ya: number, b: Path, yb: number): void { for (let i = 0; i + 1 < a.length; i++) { const p = (q: V2, y: number): V3 => [q[0], y, q[1]]; g.quad(p(a[i]!, ya), p(a[i + 1]!, ya), p(b[i + 1]!, yb), p(b[i]!, yb)); } }
/** The joints between the lifts of concrete, drawn a finger in front of the wall. */
export function seams(g: Geo, p: number[], y0: number, y1: number, step = LIFT): void { g.use(ROB.seam); for (let k = Math.ceil((y0 + 0.2) / step); k * step < y1 - 0.15; k++) sweep(g, p, false, [[0.014, -0.022], [0.014, 0.022]], k * step, false); }

/** Joints of the panels in the ordinary bays. */ const ROWS = [31.8, 34.35, 36.9, 39.45, 42, 44.55, 47.1, 49.65, 52.25];
interface Bay { /** outline of the hanging part, and of the pier under it */ up: Path; low: Path; /** head and foot of the box, foot of the slope, head of the ribbed part, cap over it */ box: readonly [number, number]; foot: number; head: number; cap?: number; rows: readonly number[]; /** height of the pale strips */ strip: number; /** which stretch of the outline has the window */ win: number; slots?: boolean }

function bay(g: Geo, hi: boolean, b: Bay, dark: number, rnd: () => number): void {
  const p = flat(b.up), [bt, bb] = b.box;
  // ribbed panels between pale strips
  const cuts = hi ? b.rows.filter((y) => y > bt + 0.5 && y < b.head - 0.4) : [], from = [bt, ...cuts.map((y) => y + b.strip / 2)], to = [...cuts.map((y) => y - b.strip / 2), b.head];
  for (let i = 0; i + 1 < b.up.length; i++) {
    const f = Face.from(b.up[i]![0], b.up[i]![1], b.up[i + 1]![0], b.up[i + 1]![1]), mid = b.slots && i === b.win && hi, w = f.len, seg = p.slice(i * 2, i * 2 + 4);
    if (!mid) { from.forEach((y, k) => curtain(g.use(ROB.ribs), seg, y, to[k]!)); cuts.forEach((y) => curtain(g.use(ROB.smooth), seg, y - b.strip / 2, y + b.strip / 2)); }
    else for (const [u0, u1] of [[0, 0.3], [0.86, w - 0.86], [w - 0.3, w]] as const) { const s = flat([[f.p(u0, 0)[0], f.p(u0, 0)[2]], [f.p(u1, 0)[0], f.p(u1, 0)[2]]]); from.forEach((y, k) => curtain(g.use(ROB.ribs), s, y, to[k]!)); cuts.forEach((y) => curtain(g.use(ROB.smooth), s, y - b.strip / 2, y + b.strip / 2)); }
    if (mid) for (const u of [0.3, w - 0.86]) { const o = u < 1 ? 0 : 0.42, l = rect(u + (o ? 0 : 0.14), bt, u + (o || 0.56), b.head); g.use(ROB.smooth); wall(g, f, u + o, bt, u + o + 0.14, b.head, [], ROB.smooth); g.use(ROB.ribs); reveal(g, f, l, 0, -0.16); g.use(dark); sheet(g, f, l, [], -0.16); }
    // the box: a tall window in smooth concrete
    if (i === b.win && !hi) { curtain(g.use(ROB.smooth), seg, bb, bt); g.use(GL.dim); sheet(g, f, rect(0.34, bb + 0.95, w - 0.3, bt - 0.7), [], 0.05); }
    else if (i === b.win) { const hole = rect(0.34, bb + 0.95, w - 0.3, bt - 0.7); wall(g, f, 0, bb, w, bt, [hole], ROB.smooth); pane(g, f, hole, { glass: rnd() < 0.45 ? GL.warm : GL.dim, frame: L.frameDark, depth: 0.22, t: 0.07, transoms: b.cap && !b.slots ? [0.5] : [0.25, 0.5, 0.75], bar: 0.07 }, ROB.smooth, !hi); } else curtain(g.use(ROB.smooth), seg, bb, bt);
  }
  if (b.cap) curtain(g.use(ROB.smooth), p, b.head, b.cap); const y = b.cap ?? b.head; if (y < BEAM - 0.2) g.use(ROB.smooth).cap(p, y);
  g.use(ROB.soffit); shed(g, b.low, b.foot, b.up, bb); g.use(ROB.concrete); if (hi) { curtain(g, flat(b.low), BAND[1], b.foot); curtain(g, flat(b.low), 0, BAND[0]); } else curtain(g, flat(b.low.slice(1, -1)), 0, b.foot);
}

const BACK = 30.25;
const low3 = (c: number, s: 1 | -1): Bay => { const up: Path = [[c + 2.4, BACK], [c + 2.4, 32.3], [c + 4.6, 32.3], [c + 4.95, 31.7], [c + 4.95, BACK]], low: Path = [[c + 2.5, BACK], [c + 2.5, 31], [c + 4.5, 31], [c + 4.75, 30.6], [c + 4.75, BACK]], m = (p: Path): Path => (s > 0 ? p : [...p].reverse().map(([x, z]) => [2 * c - x, z] as V2)); return { up: m(up), low: m(low), box: [28.1, 20.3], foot: 18.8, head: 55.7, rows: ROWS, strip: 0.09, win: s > 0 ? 1 : 2 }; };
const high = (c: number): Bay => ({ up: [[c - 2, BACK], [c - 2, 32.13], [c - 1.5, 33], [c + 1.5, 33], [c + 2, 32.13], [c + 2, BACK]], low: [[c - 1.75, BACK], [c - 1.75, 30.9], [c - 1.4, 31.3], [c + 1.4, 31.3], [c + 1.75, 30.9], [c + 1.75, BACK]], box: [31.8, 23.9], foot: 22.2, head: 52.7, cap: 53.9, rows: ROWS, strip: 0.09, win: 2, slots: true });
/** Beside the tip: two faces, one along the side, one towards the tip. */
const big: Bay = { up: [[36.9, 28.1], [36.9, 30.1], [39.8, 30.1], tip(49.5, 4.2)], low: [[37.2, 28.28], [37.75, 28.6], tip(47.2, 5.9), tip(47.2, 4.2)], box: [32.2, 28], foot: 24.8, head: 51.6, cap: 53.6, rows: [36.1, 40, 43.9, 47.8], strip: 0.62, win: 1 };
/** Banded piers of the full height. */
const PIERS: Path[] = [
  [[10.9, BACK], [10.9, 31.15], [11.9, 31.15], [11.9, BACK]], [[22.3, BACK], [22.3, 31.15], [23.3, 31.15], [23.3, BACK]],
  [[33.05, BACK], [33.05, 31.1], [34.5, 31.1], tip(45.4, 7.2), tip(44.8, 7.2)],
  [tip(44.8, 5.9), tip(47.2, 5.9), tip(47.2, 1.3), tip(48.2, 1.3)],
  [[40.7, 26.6], [40.7, 28.4], [42.6, 28.4], tip(51.1, 2.55), tip(48.2, 1.3), [40.7, 26.6]],
];
const TOWER: Path = [[15, 29.7], [16, 31.6], [13.5, 35.95], [13.72, 36.2], [19.58, 36.2], [19.8, 35.95], [17.35, 31.6], [18.4, 29.7]];
/** Outline of the roof over one side, from tip to tip. */
export const ROOF_SIDE: Path = [[-42.6, 28.4], [-36.75, 28.4], [-35.05, 31.35], [35.05, 31.35], [36.75, 28.4], [42.6, 28.4]];
/** The band over the entrance floors follows it more closely. */
const BELT: Path = [[0, 31.45], [34.6, 31.45], [36.2, 28.65], [42.72, 28.65], tip(51.3, 0)];

/** The beak over the tip: half of it, from the pier to the edge. */
function beak(g: Geo, hi: boolean, s: 1 | -1): void {
  const a: V2 = [42.6, 28.4], b: V2 = [49.36, 28.4], P = s > 0 ? [a, b] : flip([a, b]), f = Face.from(P[0]![0], P[0]![1], P[1]![0], P[1]![1]), W = f.len, U = (u: number): number => (s > 0 ? u : W - u), low = (u: number): number => 29 + (2.7 * u) / W;
  const field = (mat: number, u0: number, u1: number, v0: (u: number) => number, v1: number, d = 0): void => { const l: V2[] = [[U(u0), v0(u0)], [U(u1), v0(u1)], [U(u1), v1], [U(u0), v1]]; g.use(mat); sheet(g, f, s > 0 ? l : [l[1]!, l[0]!, l[3]!, l[2]!], [], d); };
  const G0 = 4.62, G1 = W - 0.07, lim = (u: number): number => low(u) + 0.95, rows = [36.1, 40, 43.9, 47.8], top = 51.7;
  { const l: V2[] = [[U(0), low(0)], [U(W), low(W)], [U(W), lim(W)], [U(0), lim(0)]]; g.use(ROB.concrete); sheet(g, f, s > 0 ? l : [l[1]!, l[0]!, l[3]!, l[2]!]); }
  const y0 = [0, ...rows.map((y) => y + 0.31)], y1 = [...rows.map((y) => y - 0.31), top - 1.25];
  if (!hi) { field(ROB.ribs, 0, G0, lim, top - 1.25); field(ROB.smooth, 0, G0, () => top - 1.25, top); field(GL.dim, G0, W, lim, top); return; }
  y0.forEach((y, k) => { field(ROB.ribs, 0.12, 4.5, k ? () => y : lim, y1[k]!, -0.03); if (k < rows.length) field(ROB.smooth, 0, 4.5, () => y1[k]!, y0[k + 1]!); field(ROB.smooth, 0, 0.12, k ? () => y : lim, y1[k]!); });
  field(ROB.smooth, 0, G0, () => top - 1.25, top); field(ROB.smooth, 4.5, G0, lim, top - 1.25, 0.02);
  // the glass at the edge: dark, a pale strip in front of every floor
  y0.forEach((y, k) => { field(k % 2 ? GL.dim : GL.dark, G0, G1, k ? () => y + 0.25 : lim, y1[k]! - 0.1); if (k < rows.length) { field(ROB.blind, G0, G1, () => y1[k]! - 0.1, y0[k + 1]! + 0.25); field(L.frameDark, G0, G1, () => rows[k]! - 1.75, rows[k]! - 1.68, 0.02); } });
  field(GL.dark, G0, G1, () => top - 1.25, top); field(L.alu, G1, W, lim, top);
}

/** Near or far model of a side; `lines` takes the joints of the concrete. */
export function side(g: Geo, hi: boolean, lines?: Geo): void {
  const rnd = rng(1973);
  // ---- glass behind everything: floor by floor, some of it lit, blinds down in some rooms
  const back = (x0: number, z0: number, x1: number, z1: number, y0: number, y1: number, n: number): void => { for (let k = 0; k < n; k++) { const r = rnd(); curtain(g.use(r < 0.26 ? ROB.blind : litGlass(r * 0.95)), [x0, z0, x1, z1], y0 + ((y1 - y0) * k) / n, y0 + ((y1 - y0) * (k + 1)) / n); } };
  const cols = hi ? [-33.1, -22.8, -16.6, -11.4, 0, 11.4, 16.6, 22.8, 33.1] : [-33.1, 0, 33.1]; for (let i = 0; i + 1 < cols.length; i++) { back(cols[i]!, BACK, cols[i + 1]!, BACK, BAND[1], BEAM, hi ? 12 : 2); back(cols[i]!, BACK, cols[i + 1]!, BACK, SILL, BAND[0], 1); }
  curtain(g.use(ROB.concrete), [-33.1, 30.65, 33.1, 30.65], 0, SILL); { const f = Face.from(-33.1, 30.65, 33.1, 30.65); g.quad(f.p(0, SILL), f.p(f.len, SILL), f.p(f.len, SILL, -0.4), f.p(0, SILL, -0.4)); }
  for (const s of [1, -1] as const) {
    const m = (p: Path): Path => (s > 0 ? p : flip(p)), pier = (p: Path, y0: number, y1: number): void => { curtain(g.use(ROB.concrete), flat(m(p)), y0, y1); if (lines) seams(lines, flat(m(p)), y0, y1); };
    for (const p of PIERS) { if (hi) { pier(p, BAND[1], BEAM); pier(p, 0, BAND[0]); } else pier(p, 0, BEAM); }
    // ---- the slot of glass beside the big bay, one over the other, and the window under the beak
    const S0 = tip(44.8, 7.2), S1 = tip(44.8, 5.9), sl = m([S0, S1]), W0 = tip(48.2, 1.3), W1 = tip(48.2, 0), wl = m([W0, W1]), q = (p: Path, y0: number, y1: number, n: number): void => back(p[0]![0], p[0]![1], p[1]![0], p[1]![1], y0, y1, n), stone = (p: Path, y0: number, y1: number): void => { curtain(g.use(ROB.concrete), flat(p), y0, y1); };
    q(sl, 21.4, BEAM, hi ? 13 : 2); stone(sl, 19.1, 21.4); q(sl, SILL, 19.1, 2); stone(sl, 0, SILL); q(wl, 21.7, BEAM, hi ? 6 : 2); stone(wl, 20.3, 21.7); q(wl, SILL, 20.3, hi ? 4 : 1); stone(wl, 0, SILL);
    if (hi) for (const [p, ys] of [[sl, [23.5, 25.6, 27.7, 29.8, 33, 36, 39, 42, 45, 48, 51, 54]], [wl, [9, 16.5, 23.7, 25.7]]] as const) { const f = Face.from(p[0]![0], p[0]![1], p[1]![0], p[1]![1]); g.use(L.frameDark); for (const y of ys) wall(g, f, 0, y - 0.05, f.len, y + 0.05, [], L.frameDark, 0.04); for (const u of p === wl ? [s > 0 ? f.len - 0.07 : 0, s > 0 ? 0 : f.len - 0.1] : [0, f.len - 0.1]) wall(g, f, u, SILL, u + 0.1, p === wl ? 27.9 : BEAM, [], L.frameDark, 0.05); }
    // ---- hanging bays
    const mb = (b: Bay): Bay => (s > 0 ? b : { ...b, up: flip(b.up), low: flip(b.low), win: b.up.length - 2 - b.win });
    for (const b of [low3(5.7, -1), high(5.7), low3(5.7, 1), low3(16.65, -1), low3(16.65, 1), low3(28.2, -1), high(28.2), low3(28.2, 1), big]) { const B = mb(b); bay(g, hi, B, GL.dark, rnd); if (lines) { seams(lines, flat(B.low), BAND[1], b.foot); seams(lines, flat(B.low), 0, BAND[0]); } }
    // ---- stair tower
    pier(TOWER, 0, 60.9); g.use(ROB.concrete).cap(flat(m(TOWER)), 60.9);
    // ---- band over the entrance floors
    const belt = m(BELT); curtain(g.use(ROB.concrete), flat(belt), BAND[0], BAND[1]); { const r = [...BELT, tip(48, 0), tip(44.5, 5), [33, 30.2], [0, 30.2]].flatMap((p) => [s * p[0]!, p[1]!]); g.cap(r, BAND[1]); g.use(ROB.soffit).cap(r, BAND[0], false); } if (lines) seams(lines, flat(belt), BAND[0], BAND[1], 0.533);
    // ---- the beak, the slope under it from its edge down to the head of the window
    beak(g, hi, s); const e: V3 = [tip(56.95, 0)[0], 31.7, tip(56.95, 0)[1]], c: V3 = [42.6, 29, 28.4], h: V3 = [W0[0], 27.8, W0[1]], h0: V3 = [W1[0], 27.8, W1[1]], M = (p: V3): V3 => [s * p[0], p[1], p[2]]; g.use(ROB.soffit);
    for (const t of [[e, c, h], [e, h, h0]] as const) { if (s > 0) g.face3(M(t[0]), M(t[1]), M(t[2])); else g.face3(M(t[0]), M(t[2]), M(t[1])); }
    { const r = [[42.6, 28.4], tip(56.95, 0), tip(48.2, 0), tip(48.2, 2.5)].flatMap((p) => [s * p[0]!, p[1]!]); g.use(ROB.smooth).cap(r, 51.7); }
  }
}
