/**
 * St. Stephen-in-the-Fields, Bellevue Avenue at College Street, by Thomas Fuller, 1858, when there were still fields around it; burned in 1865 and built again within its walls: dark red brick, a very
 * steep slate roof, low aisles with a row of little gables, and on the west front a strip between two buttresses that carries the bell. Plan after OpenStreetMap, heights after the City's survey,
 * the front and the side to College Street after photographs (docs/credits/north-west.md). The model stands square, x east and z south; `yaw` turns it.
 */
import { Geo, type V2, type V3 } from '../../core/geo.ts';
import { M } from '../../core/materials.ts';
import { GREY, gable, op, type Op } from './campus-mullions.ts';
import { CH, buttress, chevron, coping, cross, door, drip, facet, lancet, pierced, plinth, slope, win, type Dress, type Hole, type Win } from './church-kit.ts';
import { Face, clean, lerp, lookFrom, rect, reveal, sheet, slab, worldRing } from './kit.ts';
import { GL, L } from './mats.ts';
import type { LandmarkDef } from './types.ts';

/** Origin: south-west corner, where the front meets the south aisle. */
const OX = -1471.07, OZ = -1582.66, YAW = -0.0288, W = worldRing(OX, OZ, YAW), F = (ax: number, az: number, bx: number, bz: number): Face => Face.from(ax, az, bx, bz);
const STONE = L.stoneDark, T: Dress = { ...GREY, wall: CH.red, trim: STONE, roof: CH.slate, metal: CH.lead };
/** Aisles from ZN to N0 and from S0 to 0; the nave between them, its middle; eaves of aisles and nave, ridges of nave and choir; ends of nave, choir and vestry. */
const ZN = -18.44, N0 = -15.5, S0 = -3.4, ZM = (N0 + S0) / 2, LOW = 2.5, E = 5, R = 14.3, CR = 12, X1 = 25.6, X2 = 33.6, X3 = 36.08, HALF = (S0 - N0) / 2, K = (R - E) / HALF;
/** The strip in the middle of the front. */
const PX = -1.3, P0 = -12.6, P1 = -6.3, PM = -PX;
const pointed = (c: number, w: number, v0: number, vs: number, o: Partial<Win> = {}): Win => win(c, w, v0, vs, { label: 0.12, bars: 4, depth: 0.22, head: 'none', ...o });

function front(g: Geo, hi: boolean): void {
  // the nave's gable and the ends of the aisles behind the strip
  const f = F(0, ZN, 0, 0), a = N0 - ZN, b = S0 - ZN, m = (a + b) / 2; g.use(T.wall); sheet(g, f, [[a, 0], [b, 0], [b, E], [m, R], [a, E]]); const side: Hole[] = [door(1.35, 0.95, 1.95, { orders: 0, head: 'oak', door: CH.scarlet, panes: false, leaves: 1, sill: 0.25, label: 0.12 })];
  pierced(g, f, hi, T, [[0, 0], [a, 0], [a, E], [0, LOW]], side); pierced(g, f, hi, T, [[b, 0], [f.len, 0], [f.len, LOW], [b, E]], [pointed(b + 1.7, 0.6, 1.3, 2.3)]); coping(g, f, a - 0.1, E - 0.1, m, R + 0.12, b + 0.1, STONE, { w: 0.6, t: 0.26, d: 0.14, caps: hi });
  g.use(STONE); for (const [u0, v0, u1, v1] of [[-0.05, LOW + 0.05, a, E + 0.05], [b, E + 0.05, f.len + 0.05, LOW + 0.05]] as const) { const q = (u: number, v: number, d: number): V3 => f.p(u, v, d); g.quad(q(u0, v0 + 0.12, 0.12), q(u1, v1 + 0.12, 0.12), q(u1, v1 + 0.12, -0.4), q(u0, v0 + 0.12, -0.4)); g.quad(q(u0, v0 - 0.1, 0.12), q(u1, v1 - 0.1, 0.12), q(u1, v1 + 0.12, 0.12), q(u0, v0 + 0.12, 0.12)); }
  for (const u of [a - 0.35, b - 0.35]) buttress(g, f, u, u + 0.7, 0, [{ y: 2.3, p: 0.85, slope: 0.5 }, { y: 4.7, p: 0.5, slope: 0.9 }], T, hi); if (hi) { plinth(g, f, 1.95, a - 0.35, 0.6, T.wall, 0.12); plinth(g, f, b + 0.35, f.len, 0.6, T.wall, 0.12); }
  // the strip: door under a steep stone gable, a pair of lancets under one arch, a niche, the bell
  const p = F(PX, P0, PX, P1), w = p.len, c = w / 2, belly: V2[] = [[0, 0], [w, 0], [w, 9.5], [c + 1.7, 11.6], [c + 1.7, 15.4], [c + 1.1, 16.1], [c + 1.1, 18.3], [c, 20.6], [c - 1.1, 18.3], [c - 1.1, 16.1], [c - 1.7, 15.4], [c - 1.7, 11.6], [0, 9.5]], bell = lancet(c, 0.95, 16.35, 17.55, 1, hi ? 4 : 1);
  g.use(T.wall); const holes: Hole[] = [door(c, 1.75, 2.35, { orders: 2, head: 'oak', door: CH.scarlet, panes: false, sill: 0.31, label: 0.16 }), pointed(c - 0.72, 0.85, 6.3, 8.9), pointed(c + 0.72, 0.85, 6.3, 8.9), win(c, 0.5, 12.3, 13.3, { fill: 'blind', depth: 0.2, label: 0.1, bars: 0 })];
  pierced(g, p, hi, T, belly.filter(([, v]) => v < 16).concat([]) as V2[], holes); g.use(STONE); const head = rect(c - 1.1, 16.1, c + 1.1, 18.3).slice(0, 3).concat([[c, 20.6], [c - 1.1, 18.3]]) as V2[]; g.quad(p.p(c - 1.7, 15.4), p.p(c + 1.7, 15.4), p.p(c + 1.1, 16.1), p.p(c - 1.1, 16.1)); sheet(g, p, head, [bell]); const back = F(0.02, P1, 0.02, P0), mir = (l: V2[]): V2[] => l.map(([u, v]): V2 => [w - u, v]).reverse();
  sheet(g, back, mir(head), [mir(bell)]); g.use(T.wall); sheet(g, back, [[c - 1.7, 11], [c + 1.7, 11], [c + 1.7, 15.4], [c + 1.1, 16.1], [c - 1.1, 16.1], [c - 1.7, 15.4]]); g.use(STONE); reveal(g, p, bell, 0, PX - 0.02);
  // its two flanks, with the weathered shoulders
  for (let i = 1; i < belly.length; i++) { const [q, r] = [belly[i]!, belly[(i + 1) % belly.length]!]; if (i === belly.length) break; const flat = q[0] !== r[0]; g.use(flat || q[1] >= 16 ? STONE : T.wall); g.quad(p.p(q[0], q[1], flat && hi ? 0.1 : 0), p.p(q[0], q[1], PX - 0.02), p.p(r[0], r[1], PX - 0.02), p.p(r[0], r[1], flat && hi ? 0.1 : 0)); if (flat && hi) { const o = 0.16; g.quad(p.p(q[0], q[1] - o, 0.1), p.p(q[0], q[1], 0.1), p.p(r[0], r[1], 0.1), p.p(r[0], r[1] - o, 0.1)); g.quad(p.p(q[0], q[1] - o, 0), p.p(q[0], q[1] - o, 0.1), p.p(r[0], r[1] - o, 0.1), p.p(r[0], r[1] - o, 0)); } }
  for (const u of [0, w - 0.95]) buttress(g, p, u, u + 0.95, 0, [{ y: 3.4, p: 0.75, slope: 0.6 }, { y: 7.6, p: 0.42, slope: 1.2 }], T, hi); cross(g, p, c, 20.45, PX / 2, 1.15, CH.iron, { t: 0.07 }); if (!hi) return;
  // small parts: stone gable over the door, the arch that holds both lancets, courses, hinges, the bell
  chevron(g, p, c, 3.9, 3.35, 6, 0.24, 0.24, STONE); g.use(STONE); drip(g, p, c, 2.5, 8.75, 0.85, 0, 0.16, 0.12, 5); for (const [v, h, x] of [[6, 0.14, 1.25], [11.55, 0.18, 1.72], [15.25, 0.2, 1.78]] as const) slab(g, p, c - x, v, c + x, v + h, 0, 0.12); for (const v of [0.75, 1.5, 2]) for (const s of [-1, 1]) { g.use(CH.iron); slab(g, p, c + s * 0.44 - 0.34, 0.31 + v - 0.03, c + s * 0.44 + 0.34, 0.31 + v + 0.03, -0.72, -0.66); }
  const o = p.p(c, 0, PX / 2); g.use(L.bronze); g.lathe(o[0], o[2], [[0.36, 16.55], [0.3, 16.66], [0.2, 16.95], [0.16, 17.15], [0, 17.24]], 10); g.use(CH.iron); g.cylinder([o[0], 17.3, o[2] - 0.47], [o[0], 17.3, o[2] + 0.47], 0.04, 0.04, 4, false); g.use(CH.dark); g.cylinder([o[0], 16.4, o[2]], [o[0], 16.56, o[2]], 0.05, 0.05, 5); plinth(g, p, 0.95, c - 1.6, 0.6, T.wall, 0.12); plinth(g, p, c + 1.6, w - 0.95, 0.6, T.wall, 0.12);
}
/** Aisle with a row of steep little gables over its windows, buttresses between them, and the roofs above. */
function flank(g: Geo, hi: boolean, s: 1 | -1): void {
  const z = s > 0 ? 0 : ZN, zi = s > 0 ? S0 : N0, end = s > 0 ? X2 : 22.13, f = s > 0 ? F(0, z, end, z) : F(end, z, 0, z), n = s > 0 ? 7 : 5, step = f.len / n, X = (u: number): number => (s > 0 ? u : end - u);
  for (let i = 0; i < n; i++) { const c = (i + 0.5) * step, w = 2.5, last = s < 0 && i === 3, o: Op[] = last ? [op(c, 1.15, 0.2, 2.1, { k: 1, r: 0.16, deep: 0.24, fill: CH.scarlet, sill: false, lite: true })] : [op(c, 1.25, 1.2, 2.85, { k: 1, r: 0.16, deep: 0.22, n: 2, fill: i % 3 ? GL.dim : CH.blue, lite: true })]; gable(g, hi, f, T, c - w / 2, c + w / 2, 0, LOW + 0.35, 5.35, 3, o, { d: 0.1 }); if (hi && i) buttress(g, f, i * step - 0.24, i * step + 0.24, 0, [{ y: 1.9, p: 0.6, slope: 0.6 }], T, hi); }
  // walls and eaves only between the little gables, the roof above them in one piece
  const pt = (x: number, y: number, q: number): V3 => [x, y, q], k = (E - LOW) / Math.abs(z - zi), eave = z + s * 0.3, ye = LOW - 0.3 * k, zi2 = z - s * 0.5, yi = LOW + 0.5 * k, along = (a: number, b: number): [number, number] => [Math.min(X(a), X(b)), Math.max(X(a), X(b))];
  for (let i = 0; i <= n; i++) { const a = i ? (i - 0.5) * step + 1.25 : 0, b = i < n ? (i + 0.5) * step - 1.25 : f.len, [p, q] = along(a, b), l = Math.max(0.4, p); g.use(T.wall); sheet(g, f, rect(a, 0, b, LOW)); slope(g, hi, pt(l, ye, eave), pt(q, ye, eave), pt(q, yi, zi2), pt(l, yi, zi2), CH.slate, { gutter: CH.lead }); } slope(g, hi, pt(0.4, yi, zi2), pt(end, yi, zi2), pt(end, E, zi), pt(0.4, E, zi), CH.slate);
  // nave and choir: a row of paler slates, small dormers like arrowheads
  const zk = zi + s * 0.25; slope(g, hi, pt(0.4, E - 0.25 * K, zk), pt(X1, E - 0.25 * K, zk), pt(X1, R, ZM), pt(0.4, R, ZM), CH.slate, { bands: [0.3, 0.36, 0.62, 0.68], band: L.slateRoof }); const kc = (CR - E) / HALF; slope(g, hi, pt(X1, E - 0.25 * kc, zk), pt(X2 - 0.4, E - 0.25 * kc, zk), pt(X2 - 0.4, CR, ZM), pt(X1, CR, ZM), CH.slate);
  if (hi) for (let i = 0; i < 4; i++) { const x = 4.4 + i * 5.6, y = 7.7, q = ZM + s * (HALF - (y - E) / K), h = 1.05, b = ZM + s * (HALF - (y + h - E) / K), o = q + s * 0.12; g.use(CH.oak); facet(g, [x, y, ZM], pt(x - 0.62, y, o), pt(x + 0.62, y, o), pt(x, y + h, o)); g.use(CH.slate); for (const e of [-1, 1]) facet(g, null, pt(x + e * 0.72, y - 0.06, o + s * 0.08), pt(x, y + h + 0.08, o + s * 0.08), pt(x, y + h + 0.08, b - s * 0.05), pt(x + e * 0.72, y - 0.06, q - s * 0.1)); }
}
function east(g: Geo, hi: boolean): void {
  // the nave's back gable above the choir, the choir's end, the vestries at its sides
  const e = F(X1, S0, X1, N0), m = e.len / 2; g.use(T.wall); sheet(g, e, [[0, E], [e.len, E], [m, R]]); coping(g, e, -0.1, E - 0.05, m, R + 0.12, e.len + 0.1, STONE, { w: 0.5, t: 0.24, d: 0.1, caps: false });
  const q = F(X2, 0, X2, ZN); pierced(g, q, hi, T, [[0, 0], [q.len, 0], [q.len, LOW], [-N0, E], [-ZM, CR], [-S0, E], [0, LOW]], [pointed(-ZM, 2.9, 4.4, 7.1, { lights: 3, head: 'foils' })]); coping(g, q, -S0 - 0.1, E - 0.05, -ZM, CR + 0.12, -N0 + 0.1, STONE, { w: 0.5, t: 0.24, d: 0.12, caps: hi }); g.use(CH.slate); g.quad([X3 + 0.2, 2.4, 0.2], [X3 + 0.2, 2.4, -13.6], [X2, 3.9, -13.6], [X2, 3.9, 0.2]);
  g.use(T.wall); for (const f of [F(X2, 0, X3, 0), F(X3, 0, X3, -13.4), F(X3, -13.4, X2, -13.4)]) if (f.len > 5) pierced(g, f, hi, T, rect(0, 0, f.len, 2.55), [2.5, 6.7, 10.9].map((u) => pointed(u, 0.7, 1, 1.7))); else { const back = f.nz > 0; sheet(g, f, back ? [[0, 0], [f.len, 0], [f.len, 2.5], [0, 3.85]] : [[0, 0], [f.len, 0], [f.len, 3.85], [0, 2.5]]); }
  const x0 = 22.13, x1 = 33.39, z = -19.4, n = F(x1, z, x0, z); gable(g, hi, n, T, 2.2, 9, 0, 2.9, 7.6, 4.6, [op(5.6, 1.9, 1.7, 3.7, { k: 1, n: 2, r: 0.18, deep: 0.25, lite: true, fill: CH.blue })]); g.use(T.wall); sheet(g, n, rect(0, 0, 2.2, 2.6)); sheet(g, n, rect(9, 0, n.len, 2.6)); for (const f of [F(x1, N0, x1, z), F(x0, z, x0, ZN)]) sheet(g, f, f.len > 2 ? [[0, 0], [f.len, 0], [f.len, 2.6], [0, 5]] : rect(0, 0, f.len, 2.75)); g.use(CH.slate); const vy = (q: number): number => 2.5 + ((q - z + 0.2) * (E - 2.5)) / (N0 - z + 0.2); for (const [a, b, c, d] of [[x1 + 0.1, x1 - 2.2, z - 0.2, z + 0.4], [x1 - 9, x0 - 0.1, z - 0.2, z + 0.4], [x1 + 0.1, x0 - 0.1, z + 0.4, N0]] as const) g.quad([a, vy(c), c], [b, vy(c), c], [b, vy(d), d], [a, vy(d), d]);
  if (hi) { g.use(M.concrete); g.quad([-8, 0.165, -10.9], [-8, 0.165, -8], [PX - 1, 0.165, -8], [PX - 1, 0.165, -10.9]); const o: V3 = [30.4, 0, -4.4]; g.use(T.wall); g.box(o[0], 8, o[2], 0.75, 7, 0.95, 'yY'); g.use(STONE); g.box(o[0], 11.55, o[2], 0.95, 0.2, 1.15); }
}
function build(hi: boolean): Geo { const g = new Geo(); front(g, hi); flank(g, hi, 1); flank(g, hi, -1); east(g, hi); return clean(g); }

export const stStephenFields: LandmarkDef = {
  id: 'st-stephen-fields', name: 'St. Stephen-in-the-Fields', blurb: 'When Thomas Fuller drew it in 1858 it did stand in the fields; he went on to design the Parliament in Ottawa.', x: OX, z: OZ, yaw: YAW,
  clear: [W([-1.4, -19.5, -1.4, 0.1, 36.2, 0.1, 36.2, -19.5])], view: lookFrom(-1498, -1606, -1470, -1592),
  build: () => ({ geo: build(true), far: build(false), lights: [{ pos: [PX - 1.4, 4, ZM], color: [1, 0.78, 0.5], intensity: 8, range: 9, dir: [0.2, -1, 0], cone: 1.1 }], solid: [W([0, ZN, 0, 0, X3, 0, X3, -13.4, 33.39, -13.4, 33.39, -19.4, 22.13, -19.4, 22.13, ZN]), W([PX - 0.5, P0, PX - 0.5, P1, 0, P1, 0, P0])] }),
};
