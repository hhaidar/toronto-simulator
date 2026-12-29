/**
 * St. Lawrence Centre for the Arts, Front and Scott Streets: raw concrete of 1970 in large panels with the holes of its formwork, almost without windows. A canopy runs round the corner over a lobby of glass and
 * walls of dark ribbed panels; a bench of windows and a deep slot cut into the concrete above it, a roof light leans over the edge, a sign in teal hangs at the corner, a painting on the wall along Scott Street.
 * Outline and heights from the City's 3-D massing of 2026, everything else after street pictures of 2026 (docs/credits/landmarks.md). The painting, the bills and what stands in the lobby are our own.
 *
 * Heights (`v`) count from Front Street; the land falls by a metre and a half towards The Esplanade, where the walls reach further down.
 */
import { Geo, m4, type V2, type V3 } from '../../core/geo.ts';
import { defineMaterial, Emit } from '../../core/materials.ts';
import { landBase, riseAt } from '../../shared/rise.ts';
import { levelled } from '../../shared/level.ts';
import { FJ, joints } from './front-john.ts';
import { clean, Face, lerp, lookFrom, pathOffset, rect, reveal, sheet, slab } from './kit.ts';
import { letters, lettersWidth, type Sheet } from './letters.ts';
import { GL } from './mats.ts';
import { settle } from './on-land.ts';
import { pane } from './panes.ts';
import type { LandmarkBuild, LandmarkDef, PropLight } from './types.ts';

const m = (id: string, color: V3, rough: number, o: object = {}): number => defineMaterial(`lm.stlc.${id}`, { color, rough, ...o }), room = { emissive: [1, 0.86, 0.66] as V3, channel: Emit.Interior, noSnow: true };
const M = {
  conc: m('concrete', [0.505, 0.5, 0.475], 0.93, { tex: 'concrete' }), roof: m('roof', [0.36, 0.35, 0.33], 0.95, { tex: 'roof_gravel' }), hole: m('hole', [0.24, 0.23, 0.21], 0.95), under: m('soffit', [0.56, 0.55, 0.51], 0.85, { noSnow: true }), slot: m('slot', [0.11, 0.105, 0.1], 0.9, { noSnow: true }), rim: m('canopy', [0.62, 0.61, 0.57], 0.5, { metal: 0.3 }), dark: m('metal', [0.115, 0.125, 0.14], 0.42, { metal: 0.45 }),
  rib: m('ribbed', [0.052, 0.042, 0.035], 0.6), milk: m('milk', [0.62, 0.65, 0.62], 0.35, { emissive: [1, 0.93, 0.8], emit: 0.55, channel: Emit.Night }), column: m('column', [0.72, 0.71, 0.67], 0.8, { tex: 'concrete' }), teal: m('teal', [0.02, 0.23, 0.26], 0.42, { emissive: [0.05, 0.62, 0.68], emit: 0.13, channel: Emit.Night }), letter: m('letters', [0.74, 0.74, 0.72], 0.32, { metal: 0.6 }), glow: m('letters.lit', [0.86, 0.88, 0.86], 0.45, { emissive: [0.9, 1, 1], emit: 1.4, channel: Emit.Night }), red: m('letters.red', [0.62, 0.07, 0.06], 0.45, { emissive: [1, 0.16, 0.1], emit: 1.4, channel: Emit.Night }),
  wall: m('lobby.wall', [0.66, 0.62, 0.55], 0.9, { ...room, tex: 'plaster', emit: 0.26 }), wood: m('lobby.wood', [0.3, 0.19, 0.11], 0.6, { ...room, emit: 0.16 }), floor: m('lobby.floor', [0.3, 0.27, 0.25], 0.5, { ...room, emit: 0.1 }), ceiling: m('lobby.ceiling', [0.6, 0.58, 0.53], 0.95, { ...room, emit: 0.22 }), carpet: m('lobby.red', [0.42, 0.05, 0.05], 0.85, { ...room, emit: 0.1 }), lamp: m('lamp', [0.5, 0.48, 0.44], 0.5, { emissive: [1, 0.86, 0.62], emit: 6, channel: Emit.Interior }),
  bill: m('bill', [0.78, 0.74, 0.64], 0.55, { emissive: [1, 0.93, 0.8], emit: 0.5, channel: Emit.Night }), plum: m('bill.plum', [0.24, 0.06, 0.12], 0.55, { emissive: [0.8, 0.2, 0.35], emit: 0.25, channel: Emit.Night }), sea: m('bill.sea', [0.04, 0.2, 0.24], 0.55, { emissive: [0.15, 0.7, 0.8], emit: 0.25, channel: Emit.Night }),
  sky: m('paint.sky', [0.78, 0.34, 0.1], 0.85), dusk: m('paint.dusk', [0.42, 0.09, 0.1], 0.85), sun: m('paint.sun', [0.9, 0.62, 0.16], 0.85), hill: m('paint.hill', [0.2, 0.1, 0.17], 0.85), leaf: m('paint.leaf', [0.08, 0.27, 0.12], 0.85), lake: m('paint.lake', [0.05, 0.24, 0.3], 0.85), pink: m('paint.pink', [0.72, 0.22, 0.27], 0.85),
} as const;
const ZERO = 3.7, DEEP = -2.4, CANOPY = { lo: 4.02, hi: 4.55, out: 1.75 } as const, TOP = 10.4, LOW = 4.9;
/** The same `v` lies at the same height all round the building, however the land falls. */
export function fit(x: number, v: number, z: number): number {
  if (landBase() === null) return v; const h = riseAt(x, z), Y = v + ZERO; let a = Y - Math.max(h, ZERO) - 0.6, b = Y - Math.min(h, ZERO) + 0.6; for (let i = 0; i < 24; i++) { const c = (a + b) / 2; if (c + levelled(x, c, z, h) < Y) a = c; else b = c; } return (a + b) / 2;
}
/** Front Street from east to west, Scott Street from north to south. */
const F = Face.from(489.7, 62.36, 431.81, 79.28), W = Face.from(431.81, 79.28, 432.13, 109.47), REST: readonly number[] = [432.13, 109.47, 433.57, 114.43, 432.18, 114.44, 432.21, 117.78, 434.45, 117.45, 435.97, 122.62, 447.85, 122.49, 448.55, 119.89, 475.06, 119.61, 475.39, 121.85, 490.28, 117.5, 489.7, 62.36];
/** Along the front: end of the glass, the dark box, the porch with the doors, windows of milky glass, the open corner; how far porch and corner go in; end of the high concrete, end of the low parapet on Scott Street. */
const U = { glass: 30.4, box: 31, porch: 34.3, milk: 48.6, corner: 56.4 } as const, IN = 4, CORNER = 3.4, HIGH = 54, LOWS = 6, GLASS_D = -1.25, BACK = -8;
const WIN: readonly V2[] = [[2.2, 5.9], [6.9, 10.6], [11.6, 15.3], [16.3, 20], [21, 24.7]], COLUMNS: readonly (readonly [number, number])[] = [...[3.2, 8.6, 14, 19.4, 24.8].map((u) => [u, -0.55] as const), [41.5, -0.62], [59.35, -0.95]];
const SHOP = pane({ size: [2.2, 3.7], joint: [0.03, 0.04], metal: [0.09, 0.09, 0.09], tint: [0.8, 0.86, 0.84], mirror: 0.07, clear: 0.85, tilt: 0.002, street: [489, 30, 440, 45] });

/** Holes of the formwork, four to a panel. */
function ties(g: Geo, f: Face, u0: number, v0: number, u1: number, v1: number, skip: readonly (readonly [number, number, number, number])[] = []): void { g.use(M.hole); for (let v = v0 + 0.55; v < v1 - 0.2; v += 1.24) for (let u = u0 + 0.6; u < u1 - 0.2; u += 1.22) if (!skip.some(([a, b, c, d]) => u > a - 0.1 && u < c + 0.1 && v > b - 0.1 && v < d + 0.1)) sheet(g, f, [[u - 0.024, v - 0.024], [u + 0.024, v - 0.024], [u + 0.024, v + 0.024], [u - 0.024, v + 0.024]], [], 0.003); }
/** Ribs of the dark panels. */
function ribbed(g: Geo, f: Face, u0: number, v0: number, u1: number, v1: number, d: number, hi: boolean): void { g.use(M.rib); sheet(g, f, rect(u0, v0, u1, v1), [], d); if (hi) { const n = Math.round((u1 - u0) / 0.24); for (let i = 0; i < n; i++) { const u = lerp(u0, u1, (i + 0.5) / n); slab(g, f, u - 0.055, v0, u + 0.055, v1, d, d + 0.045, 'tb'); } } }
const ROWS = [5.05, 7.45, 8.95] as const;

function front(g: Geo, hi: boolean): void {
  // the concrete over the canopy
  const holes = WIN.map(([a, b]): V2[] => rect(a, 5.35, b, 7.2)), small = [rect(28.9, 5.4, 29.8, 7), rect(49.4, 5.4, 50.3, 7)], slot = rect(30.9, 6.1, 48.9, 7.45); g.use(M.conc); sheet(g, F, [[0, CANOPY.lo], [HIGH, CANOPY.lo], [HIGH, TOP], [0, TOP]], [...holes, ...small, slot]);
  if (hi) { for (const h of [...holes, ...small]) reveal(g, F, h, 0, -0.32); reveal(g, F, slot, 0, -1.5); } g.use(M.slot); sheet(g, F, slot, [], hi ? -1.5 : -0.02);
  g.use(GL.dim); for (const h of holes) sheet(g, F, h, [], hi ? -0.32 : 0.001); g.use(GL.dark); for (const h of small) sheet(g, F, h, [], hi ? -0.32 : 0.001);
  if (hi) {
    g.use(FJ.black); for (const [a, b] of WIN) { for (let i = 0; i <= 4; i++) { const u = lerp(a, b, i / 4); slab(g, F, u - 0.035, 5.35, u + 0.035, 7.2, -0.32, -0.22, 'tb'); } for (const v of [5.35, 6.72, 7.14]) slab(g, F, a, v, b, v + 0.06, -0.32, -0.23, 'lr'); } for (const h of small) { const [a, b] = [h[0]!, h[2]!]; sheet(g, F, rect(a[0], a[1], b[0], b[1]), [rect(a[0] + 0.07, a[1] + 0.07, b[0] - 0.07, b[1] - 0.07)], -0.27); }
    const cut = [...WIN.map(([a, b]) => [a, 5.35, b, 7.2] as const), [28.9, 5.4, 29.8, 7] as const, [49.4, 5.4, 50.3, 7] as const, [30.9, 6.1, 48.9, 7.45] as const]; joints(g, F, 0, 7.45, HIGH, TOP, 4.9, [8.95]); for (const [a, b] of [[0, 28.9], [50.3, HIGH]] as const) joints(g, F, a, CANOPY.hi, b, 5.35, 4.7, [5.05]); ties(g, F, 0, 7.6, HIGH, TOP - 0.1, cut); ties(g, F, 50.6, 5.2, HIGH, 7.4);
    g.use(M.conc); slab(g, F, 1.2, 5.08, 28.4, 5.3, 0, 0.3); slab(g, F, 0, TOP - 0.02, HIGH, TOP + 0.1, -0.35, 0.05);
    g.use(M.rim); slab(g, F, U.box - 0.2, 5.02, 49, 5.98, 0, 0.12); letters(g, F, 'geo', 'ST. LAWRENCE CENTRE FOR THE ARTS', 32.6, 5.18, 0.62, { face: M.glow, side: M.letter, d: 0.13, depth: 0.09, tol: 0.02, sx: Math.min(1, 15.9 / lettersWidth('geo', 'ST. LAWRENCE CENTRE FOR THE ARTS', 0.62)) }); letters(g, F, 'geo', 'CANADIAN STAGE COMPANY', 11.6, 7.72, 0.74, { face: M.letter, side: M.letter, d: 0.05, depth: 0.1, tol: 0.02 });
  }
  // west of it a parapet that slopes towards the corner, dark metal behind it
  const f = F, w = W, top = (u: number): number => lerp(6.3, 5.35, (u - HIGH) / (F.len - HIGH)), side = (s: number): number => lerp(5.35, 6.3, s / LOWS); g.use(M.conc); sheet(g, f, [[HIGH, CANOPY.lo], [f.len, CANOPY.lo], [f.len, top(f.len)], [HIGH, top(HIGH)]]); sheet(g, w, [[0, CANOPY.lo], [LOWS, CANOPY.lo], [LOWS, side(LOWS)], [0, side(0)]]);
  const inner = (u: number, v: number): V3 => f.p(u, v, -2.6), corner = inner(f.len - 2.6, 0), S = (s: number, v: number): V3 => w.p(s, v, -2.6); g.quad2(f.p(HIGH, 5.6, 0), f.p(f.len, 5.2, 0), [corner[0], 5.2, corner[2]], inner(HIGH, 5.6)); g.quad2(f.p(f.len, 5.2, 0), w.p(LOWS, 5.6, 0), S(LOWS, 5.6), [corner[0], 5.2, corner[2]]);
  g.quad2(f.p(HIGH, 5.4, 0), inner(HIGH, 5.4), inner(HIGH, TOP), f.p(HIGH, TOP, 0)); g.quad2(w.p(LOWS, 5.4, 0), S(LOWS, 5.4), S(LOWS, TOP), w.p(LOWS, TOP, 0));
  g.use(M.dark); g.quad2(inner(HIGH, 5), [corner[0], 5, corner[2]], [corner[0], 9.6, corner[2]], inner(HIGH, 9.6)); g.quad2([corner[0], 5, corner[2]], S(LOWS, 5), S(LOWS, 9.6), [corner[0], 9.6, corner[2]]); if (hi) { const a = Face.from(...((p) => [p[0], p[2]] as const)(inner(HIGH, 0)), corner[0], corner[2]), b = Face.from(corner[0], corner[2], S(LOWS, 0)[0], S(LOWS, 0)[2]); for (const q of [a, b]) for (let u = 0.6; u < q.len; u += 1.2) slab(g, q, u - 0.02, 5.2, u + 0.02, 9.6, 0, 0.05, 'tb'); }
}

/** Everything round the other sides: concrete with its joints, the slot of glass and the painting on Scott Street. */
function sides(g: Geo, hi: boolean): void {
  const gap = rect(12.6, DEEP, 15.9, 8.2), P = [17.2, 3.1, 29.6, 9.3] as const; g.use(M.conc); sheet(g, W, [[CORNER, DEEP], [W.len, DEEP], [W.len, TOP], [LOWS, TOP], [LOWS, CANOPY.lo], [CORNER, CANOPY.lo]], [gap]); if (hi) { reveal(g, W, gap, 0, -0.9); joints(g, W, LOWS, CANOPY.hi, 12.6, TOP, 3.3, [5.8, 7.05, 8.3, 9.55]); joints(g, W, CORNER, -0.6, 12.6, CANOPY.lo, 3.1, [0.8, 2.05, 3.3]); joints(g, W, 15.9, -0.8, W.len, TOP, 4.8, [0.8, 2.05, 9.55]); ties(g, W, 6.2, 4.8, 12.4, TOP); ties(g, W, 16, 0, W.len, 3.1); }
  g.use(GL.dim); sheet(g, W, rect(12.6, 2.6, 15.9, 8.2), [], hi ? -0.9 : 0); g.use(M.rib); sheet(g, W, rect(12.6, DEEP, 15.9, 2.6), [], hi ? -0.9 : 0); if (hi) { g.use(FJ.black); for (const u of [13.7, 14.8]) slab(g, W, u - 0.04, 2.6, u + 0.04, 8.2, -0.9, -0.78, 'tb'); for (const v of [2.6, 4, 5.4, 6.8]) slab(g, W, 12.6, v - 0.04, 15.9, v + 0.04, -0.9, -0.8, 'lr'); g.use(M.bill); sheet(g, W, rect(13.1, -0.1, 15.4, 2.2), [], -0.88); g.use(M.plum); sheet(g, W, rect(13.25, 0.9, 15.25, 2.05), [], -0.87); }
  painting(g, W, P, hi);
  for (let i = 0; i + 3 < REST.length; i += 2) { const f = Face.from(REST[i]!, REST[i + 1]!, REST[i + 2]!, REST[i + 3]!); g.use(M.conc); sheet(g, f, rect(0, DEEP, f.len, TOP)); if (hi && f.len > 6) joints(g, f, 0, -1.4, f.len, TOP, 4.8, [0.8, 2.05, 3.3, 5.8, 8.3]); }
  // the low part towards The Esplanade, the round of the auditorium, the stage tower with a roof that leans on its north side
  const box = (r: readonly number[], lo: number, hiV: number): void => { for (const f of Face.ring([...r])) { g.use(M.conc); sheet(g, f, rect(0, lo, f.len, hiV)); if (hi && f.len > 8) joints(g, f, 0, lo, f.len, hiV, 4.8, [lo + 2.5, lo + 5, lo + 7.5, lo + 10]); } g.use(M.roof).cap([...r], hiV); };
  box([434.45, 117.45, 432.21, 117.78, 432.33, 128.95, 446.15, 126.25, 447.27, 130.07, 475.39, 121.85, 475.06, 119.61, 448.55, 119.89], DEEP, LOW); if (hi) { const s = Face.from(447.27, 130.07, 475.39, 121.85); g.use(FJ.tub); for (const u of [5, 15.6]) { slab(g, s, u, DEEP, u + 3.4, 1.5, 0, 0.05); } }
  box([490.12, 102.56, 474.82, 102.7, 455.73, 102.92, 455.54, 85.18, 462.3, 80.81, 468.77, 79.07, 474.82, 78.85, 480.47, 80, 485.79, 82.45, 489.95, 85.65], TOP, 14); box([490.12, 102.56, 455.73, 102.92, 455.9, 119.81, 475.06, 119.61, 490.28, 117.5], TOP, 23.8);
  // roof: gravel, the roof light with its upright glass to the street
  g.use(M.roof).cap([F.p(0, 0)[0], F.p(0, 0)[2], F.p(HIGH, 0)[0], F.p(HIGH, 0)[2], F.p(HIGH, 0, -2.6)[0], F.p(HIGH, 0, -2.6)[2], F.p(F.len - 2.6, 0, -2.6)[0], F.p(F.len - 2.6, 0, -2.6)[2], W.p(LOWS, 0, -2.6)[0], W.p(LOWS, 0, -2.6)[2], W.p(LOWS, 0)[0], W.p(LOWS, 0)[2], ...REST.slice(0, -2)], TOP - 0.02);
  g.use(M.rim); for (const [x, z, w, h, d] of [[447, 88, 4.2, 1.9, 2.6], [441, 101, 3, 1.5, 3], [446.5, 108, 5, 2.3, 3.2], [470, 112, 6, 2, 3.4]] as const) g.box(x, (x > 455 ? 23.8 : TOP) + h / 2 - 0.05, z, w, h, d);
  const n = Face.from(483.9, 70.9, 460.8, 70.9), r = 14.5; g.use(GL.dark); sheet(g, n, rect(0, TOP, n.len, r)); g.use(M.dark); g.quad2([460.8, r, 70.9], [483.9, r, 70.9], [483.9, TOP, 75.9], [460.8, TOP, 75.9]); for (const x of [460.8, 483.9]) g.quad2([x, TOP, 70.9], [x, r, 70.9], [x, TOP, 75.9], [x, TOP, 75.9]); if (hi) { g.use(M.rim); for (let i = 0; i <= 14; i++) { const u = (i / 14) * n.len; slab(g, n, Math.max(0, u - 0.05), TOP, Math.min(n.len, u + 0.05), r, 0, 0.1, 'tb'); } for (const v of [TOP + 0.05, 12.4, r - 0.12]) slab(g, n, 0, v, n.len, v + 0.1, 0, 0.09, 'lr'); }
}
/** A lake in the evening, on boards before the concrete. */
function painting(g: Geo, f: Face, [u0, v0, u1, v1]: readonly [number, number, number, number], hi: boolean): void {
  const w = u1 - u0, h = v1 - v0, q = (a: number, b: number): V2 => [u0 + a * w, v0 + b * h], arc = (a0: number, a1: number, base: number, tall: number, n = hi ? 14 : 6): V2[] => { const l: V2[] = [q(a0, base)]; l.push(q(a1, base)); for (let i = 1; i < n; i++) { const t = 1 - i / n; l.push(q(lerp(a0, a1, t), base + tall * Math.sin(Math.PI * t))); } return l; }, put = (mat: number, l: V2[], d: number): void => { g.use(mat); sheet(g, f, l, [], d); };
  g.use(M.sky); slab(g, f, u0, v0, u1, v1, 0, 0.06); put(M.dusk, [q(0, 0.8), q(0.3, 0.84), q(0.62, 0.78), q(1, 0.86), q(1, 1), q(0, 1)], 0.064); put(M.sun, arc(0.56, 0.78, 0.42, 0.3), 0.064); put(M.hill, arc(-0, 0.42, 0.38, 0.2), 0.068); put(M.hill, arc(0.66, 1, 0.38, 0.13), 0.068); put(M.lake, [q(0, 0), q(1, 0), q(1, 0.4), q(0, 0.4)], 0.072); put(M.leaf, arc(0.2, 0.86, 0, 0.2), 0.08); put(M.pink, arc(0, 0.26, 0, 0.13), 0.084); put(M.pink, arc(0.78, 1, 0, 0.1), 0.084); if (!hi) return;
  for (const [a, s] of [[0.05, 0.3], [0.11, 0.38], [0.17, 0.27], [0.86, 0.32], [0.93, 0.4]] as const) { put(M.leaf, [q(a - 0.028, 0.38), q(a + 0.028, 0.38), q(a, 0.38 + s)], 0.088); put(M.hill, [q(a - 0.005, 0.33), q(a + 0.005, 0.33), q(a + 0.005, 0.39), q(a - 0.005, 0.39)], 0.087); } for (let i = 0; i < 7; i++) put(M.sun, [q(0.58 + 0.02 * (i % 3), 0.24 + i * 0.022), q(0.76 - 0.015 * (i % 2), 0.24 + i * 0.022), q(0.75 - 0.015 * (i % 2), 0.247 + i * 0.022), q(0.59 + 0.02 * (i % 3), 0.247 + i * 0.022)], 0.076);
  put(M.dusk, [q(0.36, 0.3), q(0.4, 0.26), q(0.5, 0.26), q(0.54, 0.3), q(0.5, 0.285), q(0.4, 0.285)], 0.09); for (let i = 0; i < 9; i++) put(M.sun, arc(0.235 + i * 0.066, 0.285 + i * 0.066, 0.01 + 0.09 * Math.sin((i + 0.5) / 9 * Math.PI), 0.07, 8), 0.088);
}

/** Canopy round the corner: a rim of pale metal, slats below, lamps between them. */
function canopy(g: Geo, hi: boolean): void {
  const e = W.p(11.4, 0), at = [F.p(0, 0), F.p(F.len, 0), e], path = at.flatMap((p) => [p[0], p[2]]), out = pathOffset(path, CANOPY.out), { lo, hi: up } = CANOPY; const pt = (r: number[], i: number, v: number): V3 => [r[i * 2]!, v, r[i * 2 + 1]!];
  for (let i = 0; i < 2; i++) { g.use(M.rim).quad2(pt(out, i, lo + 0.1), pt(out, i + 1, lo + 0.1), pt(out, i + 1, up), pt(out, i, up)); g.use(M.conc).quad2(pt(path, i, up + 0.12), pt(path, i + 1, up + 0.12), pt(out, i + 1, up), pt(out, i, up)); g.use(M.under).quad2(pt(path, i, lo), pt(path, i + 1, lo), pt(out, i + 1, lo + 0.1), pt(out, i, lo + 0.1)); }
  for (const i of [0, 2]) g.use(M.rim).quad2(pt(path, i, lo), pt(out, i, lo + 0.1), pt(out, i, up), pt(path, i, up + 0.12)); if (!hi) return; const L = [F.len, 11.4];
  for (let i = 0; i < 2; i++) { const a = pt(path, i, lo), b = pt(path, i + 1, lo), c = pt(out, i, lo + 0.1), d = pt(out, i + 1, lo + 0.1), n = Math.round(L[i]! / 1.22); for (let k = 1; k < n; k++) { const t = k / n, p = [lerp(a[0], b[0], t), lerp(a[2], b[2], t)], q = [lerp(c[0], d[0], t), lerp(c[2], d[2], t)], dx = (b[0] - a[0]) / L[i]! * 0.02, dz = (b[2] - a[2]) / L[i]! * 0.02; g.use(FJ.joint).quad2([p[0]! - dx, lo - 0.004, p[1]! - dz], [p[0]! + dx, lo - 0.004, p[1]! + dz], [q[0]! + dx, lo + 0.096, q[1]! + dz], [q[0]! - dx, lo + 0.096, q[1]! - dz]); if (k % 3 === 1) g.use(FJ.spot).disc([(p[0]! + q[0]!) / 2 + dx * 28, lo + 0.04, (p[1]! + q[1]!) / 2 + dz * 28], [0, -1, 0], 0.09, 10); } }
}

/** The storey below the canopy: lobby behind glass, the dark box with its bill, a porch with the main doors, milky windows, the open corner. */
function street(g: Geo, glass: Geo | null, hi: boolean): void {
  const H = CANOPY.lo + 0.02, D = -0.9, face = (u0: number, u1: number, d: number): Face => F.sub(u0, u1, 0, d), wall = (u: number, d0: number, d1: number): Face => { const a = F.p(u, 0, d0), b = F.p(u, 0, d1); return Face.from(a[0], a[2], b[0], b[2]); };
  g.use(M.slot).quad2(F.p(0, H, 0.02), F.p(U.glass, H, 0.02), F.p(U.glass, H, GLASS_D), F.p(0, H, GLASS_D)); g.use(M.under); g.quad2(F.p(U.glass, H, 0), F.p(U.milk, H, 0), F.p(U.milk, H, -IN), F.p(U.glass, H, -IN)); g.quad2(F.p(U.corner, H, 0), F.p(F.len, H, 0), F.p(F.len, H, -CORNER), F.p(U.corner, H, -CORNER));
  // lobby
  const a = 0.5, b = U.glass; if (glass) { glass.use(SHOP).quad(F.p(a, 0.16, GLASS_D), F.p(b, 0.16, GLASS_D), F.p(b, H, GLASS_D), F.p(a, H, GLASS_D), [[0, 0], [13, 0], [13, 1], [0, 1]]); lobby(g, a, b, H); } else { g.use(GL.lobby); sheet(g, F, rect(a, 0.16, b, H), [], GLASS_D); } g.use(M.conc); slab(g, F, a, D, b, 0.17, GLASS_D - 0.2, GLASS_D + 0.06); slab(g, F, 0, D, a, H, BACK, 0);
  // dark box and the walls of the porch
  ribbed(g, face(U.box, U.porch, 0.12), 0, D, U.porch - U.box, H, 0, hi); ribbed(g, wall(U.box, GLASS_D - 0.1, 0.12), 0, D, 1.47, H, 0, hi); ribbed(g, wall(U.porch, 0.12, -IN), 0, D, IN + 0.12, H, 0, hi); ribbed(g, face(U.glass, U.box, GLASS_D - 0.05), 0, D, U.box - U.glass, H, 0, false); ribbed(g, face(U.porch, U.milk, -IN), 0, D, U.milk - U.porch, H, 0, hi);
  ribbed(g, wall(U.milk, -IN, 0.02), 0, D, IN + 0.02, H, 0, hi); ribbed(g, face(U.milk, U.corner, 0.02), 0, D, U.corner - U.milk, H, 0, hi); ribbed(g, wall(U.corner, 0.02, -CORNER), 0, D, CORNER + 0.02, H, 0, hi); ribbed(g, face(U.corner, F.len, -CORNER), 0, D, F.len - U.corner, H, 0, hi);
  g.use(M.milk); slab(g, F, U.milk + 0.7, 1.05, U.corner - 0.5, 2.95, 0.02, 0.08); g.use(GL.lobby); slab(g, F, U.porch + 2.6, 0.16, U.milk - 2.2, 2.5, -IN, -IN + 0.07); slab(g, F, U.corner + 0.35, 0.16, F.len - 0.4, 2.5, -CORNER, -CORNER + 0.07); if (!hi) return;
  g.use(FJ.black); for (let i = 0; i <= 6; i++) { const u = lerp(U.milk + 0.7, U.corner - 0.5, i / 6); slab(g, F, u - 0.045, 1, u + 0.045, 3, 0.02, 0.13); } for (const v of [1, 2.92]) slab(g, F, U.milk + 0.66, v, U.corner - 0.46, v + 0.08, 0.02, 0.13);
  for (let v = 3.12; v < 3.7; v += 0.11) slab(g, F, U.milk + 0.7, v, U.corner - 0.5, v + 0.045, 0.06, 0.13); const doors = (u0: number, u1: number, d: number, n: number): void => { for (let i = 0; i <= n; i++) { const u = lerp(u0, u1, i / n); g.use(FJ.black); slab(g, F, u - 0.055, 0.15, u + 0.055, 2.55, d + 0.02, d + 0.13); if (i < n) { const h = i % 2 ? u + 0.16 : lerp(u0, u1, (i + 1) / n) - 0.16; g.use(FJ.pipe).tube([F.p(h, 0.85, d + 0.08), F.p(h, 0.85, d + 0.16), F.p(h, 1.5, d + 0.16), F.p(h, 1.5, d + 0.08)], 0.016, 6); } } g.use(FJ.black); slab(g, F, u0 - 0.05, 2.47, u1 + 0.05, 2.62, d, d + 0.14); slab(g, F, u0, 0.15, u1, 0.38, d + 0.05, d + 0.1); };
  doors(U.porch + 2.6, U.milk - 2.2, -IN, 8); doors(U.corner + 0.35, F.len - 0.4, -CORNER, 3); const t = 'ST. LAWRENCE CENTRE FOR THE ARTS'; letters(g, F, 'geo', t, (U.porch + U.milk) / 2 + 0.2, 2.95, 0.36, { center: true, face: M.red, side: M.rib, d: -IN + 0.07, depth: 0.04, tol: 0.03, sx: Math.min(1, 9.4 / lettersWidth('geo', t, 0.36)) });
  bill(g, F, 31.55, 0.72, 33.75, 3.3, 0.17, M.plum, ['A WINTER', 'EVENING']); const s = wall(U.porch, 0.12, -IN); bill(g, s, 0.75, 0.9, 2.15, 2.95, 0.05, M.sea, ['TWO', 'HOUSES']); bill(g, s, 2.4, 0.9, 3.8, 2.95, 0.05, M.plum, ['THE', 'FERRY']);
  g.use(M.column); for (const [u, d] of COLUMNS) { const p = F.p(u, 0, d); g.cylinder([p[0], D, p[2]], [p[0], H, p[2]], 0.31, 0.31, 20, false); }
}
function bill(g: Geo, f: Face, u0: number, v0: number, u1: number, v1: number, d: number, tone: number, [a, b]: readonly [string, string]): void {
  g.use(FJ.black); slab(g, f, u0, v0, u1, v1, d - 0.12, d); g.use(M.bill); sheet(g, f, rect(u0 + 0.09, v0 + 0.09, u1 - 0.09, v1 - 0.09), [], d + 0.004); g.use(tone); sheet(g, f, rect(u0 + 0.09, lerp(v0, v1, 0.36), u1 - 0.09, v1 - 0.09), [], d + 0.007); const c = (u0 + u1) / 2, vm = lerp(v0, v1, 0.68), n = 20; g.use(M.bill); sheet(g, f, Array.from({ length: n }, (_, i): V2 => [c + Math.cos((i / n) * 6.2832) * 0.36, vm + Math.sin((i / n) * 6.2832) * 0.36]), [], d + 0.01); g.use(tone); sheet(g, f, Array.from({ length: n }, (_, i): V2 => [c + 0.14 + Math.cos((i / n) * 6.2832) * 0.33, vm + 0.07 + Math.sin((i / n) * 6.2832) * 0.33]), [], d + 0.013);
  const h = 0.2; for (const [w, v] of [[a, lerp(v0, v1, 0.24)], [b, lerp(v0, v1, 0.24) - 0.31]] as const) letters(g, f, 'geo', w, c, v, h, { center: true, face: FJ.ink, d: d + 0.008, tol: 0.04, sx: Math.min(1, (u1 - u0 - 0.4) / lettersWidth('geo', w, h)) });
}
/** What one sees through the glass: a warm wall with two ways into the house, a counter, benches, round lamps. */
function lobby(g: Geo, u0: number, u1: number, H: number): void {
  const b = GLASS_D - 0.06, back = F.sub(u0, u1, 0, BACK), L = u1 - u0; g.use(M.floor).quad2(F.p(u0, 0.165, b), F.p(u1, 0.165, b), F.p(u1, 0.165, BACK), F.p(u0, 0.165, BACK)); g.use(M.ceiling).quad2(F.p(u0, H - 0.02, b), F.p(u1, H - 0.02, b), F.p(u1, H - 0.02, BACK), F.p(u0, H - 0.02, BACK));
  g.use(M.wall); sheet(g, back, rect(0, 0.16, L, H)); for (const u of [u0, u1]) g.quad2(F.p(u, 0.16, b), F.p(u, 0.16, BACK), F.p(u, H, BACK), F.p(u, H, b)); g.use(M.wood); for (const [a, c] of [[1.2, 7], [11.4, 17.6], [22, 28.6]] as const) slab(g, back, a, 0.16, c, 3.2, 0, 0.06); g.use(M.slot); for (const u of [8.4, 19]) sheet(g, back, rect(u, 0.16, u + 1.9, 2.5), [], 0.02); g.use(M.carpet); for (const u of [8.4, 19]) g.quad2(back.p(u, 0.172, 0), back.p(u + 1.9, 0.172, 0), back.p(u + 1.9, 0.172, 5), back.p(u, 0.172, 5));
  g.use(M.wood); slab(g, back, 12.4, 0.16, 16.6, 1.18, 1.6, 2.2); g.use(M.bill); slab(g, back, 12.3, 1.18, 16.7, 1.24, 1.5, 2.3); g.use(M.carpet); for (const u of [2, 23.4]) { slab(g, back, u, 0.35, u + 4, 0.62, 2.4, 3.1); slab(g, back, u, 0.16, u + 4, 0.35, 2.5, 3); } g.use(M.lamp); for (let i = 0; i < 9; i++) { const p = back.p(1.8 + i * 3.3, H - 0.55, 3.4); g.lathe(p[0], p[2], [[0.001, p[1] - 0.19], [0.13, p[1] - 0.135], [0.19, p[1]], [0.13, p[1] + 0.135], [0.02, p[1] + 0.19]], 14); }
}
/** The sign at the corner: a board on two arms that stands along the line between both streets, so that it is read from either. */
function banner(g: Geo, hi: boolean): void {
  const c = F.p(F.len, 0), dx = F.nx + W.nx, dz = F.nz + W.nz, l = Math.hypot(dx, dz), ex = dx / l, ez = dz / l, half = 0.21, a0 = 1.5, a1 = 4.1; const P = (a: number, v: number, s: number): V3 => [c[0] + ex * a - ez * s, v, c[2] + ez * a + ex * s], lean = (a: number): number => (a - a0) * 0.3;
  g.use(M.teal); for (const s of [half, -half]) g.quad2(P(a0, 5.3, s), P(a1, 5.3 + lean(a1), s), P(a1, 9.1 + lean(a1), s), P(a0, 9.1, s)); for (const [p, q] of [[[a0, 5.3], [a1, 5.3 + lean(a1)]], [[a0, 9.1], [a1, 9.1 + lean(a1)]], [[a0, 5.3], [a0, 9.1]], [[a1, 5.3 + lean(a1)], [a1, 9.1 + lean(a1)]]] as const) g.quad2(P(p[0], p[1], -half), P(q[0], q[1], -half), P(q[0], q[1], half), P(p[0], p[1], half));
  g.use(FJ.black); for (const v of [6.1, 8.2]) { const p = P(-2, v, 0), q = P(a0 + 0.1, v, 0); g.cylinder(p, q, 0.075, 0.075, 10, false); } if (!hi) return;
  // set upright: the lines climb along the board
  for (const s of [1, -1]) { const at = (row: number): Sheet => ({ p: (u, v, d = 0) => { const a = s > 0 ? a0 + row - v : a1 - row + v; return P(a, 5.62 + lean(a) + u, s * (half + d)); } }); letters(g, at(1.15), 'geo', 'ST. LAWRENCE CENTRE', 0, 0, 0.36, { face: M.glow, d: 0.012, tol: 0.03, sx: 3.1 / lettersWidth('geo', 'ST. LAWRENCE CENTRE', 0.36) }); letters(g, at(1.72), 'geo', 'FOR THE ARTS', 0, 0, 0.36, { face: M.glow, d: 0.012, tol: 0.03, sx: 3.1 / lettersWidth('geo', 'ST. LAWRENCE CENTRE', 0.36) }); }
}
/** Paving under the canopy. Heights over the land. */
function ground(g: Geo): void {
  const y = 0.157; g.use(FJ.sett); const q = (u0: number, u1: number, d: number): void => { for (let u = u0; u < u1 - 0.01; u += 5) { const e = Math.min(u1, u + 5); g.quad(F.p(u, y, 0), F.p(u, y, d), F.p(e, y, d), F.p(e, y, 0)); } }; q(0, U.glass, GLASS_D); q(U.porch, U.milk, -IN); q(U.corner, F.len, -CORNER);
}

const OX = 461, OZ = 92, home = (g: Geo, land = true): Geo => (land ? settle(g, (x, v, z) => fit(x, v, z) - v) : g).transformed(m4.translate(-OX, 0, -OZ));
let corners = 0;
function shape(hi: boolean, glass: Geo | null): Geo { const g = new Geo(); front(g, hi); sides(g, hi); canopy(g, hi); street(g, glass, hi); banner(g, hi); clean(g); if (hi) corners = g.pos.length; const o = home(g); if (hi) { const s = new Geo(); ground(s); o.append(home(clean(s), false)); } return o; }
function build(): LandmarkBuild {
  const glass = new Geo(), geo = shape(true, glass), lights: PropLight[] = [], lamp = (p: V3, intensity: number, range: number, color: V3 = [1, 0.84, 0.62]): void => void lights.push({ pos: [p[0] - OX, fit(p[0], p[1], p[2]), p[2] - OZ], color, intensity, range });
  for (const u of [5, 15, 25]) lamp(F.p(u, 3.2, -4), 24, 11); for (const u of [38, 45]) lamp(F.p(u, 3.4, -1.6), 18, 9); lamp(F.p(58.4, 3.3, -1.4), 16, 9); lamp(F.p(52, 3.4, 1.2), 12, 8);
  const xz = (u: number, d: number): [number, number] => { const p = F.p(u, 0, d); return [p[0], p[2]]; }, walls = (u0: number, u1: number, d: number, n: number): number[][] => Array.from({ length: n }, (_, i) => [...xz(lerp(u0, u1, i / n), d), ...xz(lerp(u0, u1, (i + 1) / n), d), -0.6, 3.6]), s0 = W.p(CORNER, 0);
  return {
    corners, geo, far: shape(false, null), panes: home(glass), lights,
    solid: [[...xz(0, GLASS_D), ...xz(U.glass, GLASS_D), ...xz(U.box, GLASS_D), ...xz(U.box, 0.12), ...xz(U.porch, 0.12), ...xz(U.porch, -IN), ...xz(U.milk, -IN), ...xz(U.milk, 0.1), ...xz(U.corner, 0.1), ...xz(U.corner, -CORNER), ...xz(F.len - 0.05, -CORNER), s0[0], s0[2], ...REST.slice(0, 10), 432.33, 128.95, 446.15, 126.25, 447.27, 130.07, 475.39, 121.85, 490.28, 117.5]],
    shut: [...walls(0, U.glass, GLASS_D, 8), ...walls(U.porch, U.milk, -IN + 0.1, 4), ...walls(U.corner, F.len, -CORNER + 0.1, 1)], loose: COLUMNS.map(([u, d]) => [...xz(u, d), 0.33] as const),
  };
}
export const artsCentre: LandmarkDef = {
  id: 'arts-centre', name: 'St. Lawrence Centre for the Arts', blurb: 'Theatre and concert hall of 1970 in raw concrete, home of the Canadian Stage Company, with a long canopy over Front Street.', x: OX, z: OZ, yaw: 0, late: true,
  clear: [[491, 61, 430.5, 78.5, 430.5, 131.5, 448, 131.5, 491, 119]], bare: [[491, 60, 430.5, 77.5, 430.5, 84, 491, 66.5]], view: lookFrom(440, 48, 460, 76), build,
};
