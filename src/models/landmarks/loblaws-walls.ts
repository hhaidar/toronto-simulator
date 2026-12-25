/** Walls of the old Loblaw Groceterias warehouse: stone piers with fluted tops, the stone ground storey under its row of brackets, dark brick with steel windows, caps like small towers on the parapet. Everything in the model's own frame, u along a wall, v up, d out of it. `x` = what is only drawn from nearby, null for the far model. */
import type { Geo, V2, V3 } from '../../core/geo.ts';
import { defineMaterial, Emit } from '../../core/materials.ts';
import { type Face, lerp, rect, sheet, slab } from './kit.ts';
import { ROWS, V, type Bay, type Pier } from './loblaws-plan.ts';

export const W = {
  brick: defineMaterial('lm.lob.brick', { color: [0.42, 0.355, 0.325], rough: 0.9, tex: 'brick_dark' }), fresh: defineMaterial('lm.lob.brick.new', { color: [0.4, 0.33, 0.3], rough: 0.88, tex: 'brick_dark' }),
  stone: defineMaterial('lm.lob.stone', { color: [0.61, 0.57, 0.505], rough: 0.86, tex: 'limestone' }), groove: defineMaterial('lm.lob.groove', { color: [0.36, 0.32, 0.27], rough: 0.95 }),
  sash: defineMaterial('lm.lob.sash', { color: [0.115, 0.12, 0.12], rough: 0.64 }), dark: defineMaterial('lm.lob.dark', { color: [0.13, 0.135, 0.14], rough: 0.64, metal: 0.2 }), silver: defineMaterial('lm.lob.silver', { color: [0.71, 0.725, 0.735], rough: 0.62, metal: 0.25 }),
  /** Fins and plates of the glass storeys, the metal under them. */ band: defineMaterial('lm.lob.band', { color: [0.07, 0.085, 0.1], rough: 0.06, glass: true, noSnow: true }), fin: defineMaterial('lm.lob.fin', { color: [0.6, 0.595, 0.575], rough: 0.6, metal: 0.12 }), soffit: defineMaterial('lm.lob.soffit', { color: [0.74, 0.725, 0.695], rough: 0.7, noSnow: true }),
  white: defineMaterial('lm.lob.white', { color: [0.84, 0.84, 0.82], rough: 0.64 }), roof: defineMaterial('lm.lob.roof', { color: [0.5, 0.49, 0.46], rough: 0.95, tex: 'roof_gravel' }), bronze: defineMaterial('lm.lob.bronze', { color: [0.3, 0.215, 0.125], rough: 0.62, metal: 0.5 }), /** Reliefs, letters and doors of the old doorway. */ gold: defineMaterial('lm.lob.gold', { color: [0.7, 0.53, 0.28], rough: 0.42, metal: 0.6, noSnow: true }),
  /** Screens around the machines on the roof. */ louvre: defineMaterial('lm.lob.louvre', { color: [0.23, 0.21, 0.195], rough: 0.75, metal: 0.1, tex: 'metal_corrugated' }),
  /** Cloth in the windows of the store. */ blind: defineMaterial('lm.lob.blind', { color: [0.66, 0.655, 0.62], rough: 0.8, noSnow: true }),
  /** Lamps let into the canopy and the soffits. */ glow: defineMaterial('lm.lob.glow', { color: [0.9, 0.88, 0.82], rough: 0.5, emissive: [1, 0.88, 0.7], emit: 5, channel: Emit.Night, noSnow: true }),
  /** Letters lit from inside. */ sign: defineMaterial('lm.lob.sign', { color: [0.9, 0.9, 0.87], rough: 0.5, emissive: [1, 0.96, 0.9], emit: 3, channel: Emit.Night }), red: defineMaterial('lm.lob.red', { color: [0.78, 0.05, 0.06], rough: 0.5, emissive: [1, 0.06, 0.05], emit: 2.4, channel: Emit.Night }), orange: defineMaterial('lm.lob.orange', { color: [0.86, 0.3, 0.04], rough: 0.5, emissive: [1, 0.32, 0.03], emit: 2.4, channel: Emit.Night }),
  /** Letters and boards by day dark or blue. */ ink: defineMaterial('lm.lob.ink', { color: [0.05, 0.05, 0.055], rough: 0.6 }), blue: defineMaterial('lm.lob.blue', { color: [0.05, 0.2, 0.52], rough: 0.5, emissive: [0.06, 0.25, 0.8], emit: 1.4, channel: Emit.Night }), board: defineMaterial('lm.lob.board', { color: [0.88, 0.88, 0.86], rough: 0.5, emissive: [1, 0.97, 0.92], emit: 1.5, channel: Emit.Night }),
};

/** Glass of an opening with the rooms of a hall behind it: its uv are metres from the left end of the wall and above the floor of the room. */
export function glaze(g: Geo, f: Face, mat: number, floor: number, u0: number, v0: number, u1: number, v1: number, d: number): void { g.use(mat); g.quad(f.p(u0, v0, d), f.p(u1, v0, d), f.p(u1, v1, d), f.p(u0, v1, d), [[u0, v0 - floor], [u1, v0 - floor], [u1, v1 - floor], [u0, v1 - floor]]); }
/** Flat bars in front of a pane: `cols` × `rows` lights inside a frame. One quad each: they are three centimetres thick and seen from the street. The level ones lie a little further in. */
export function lattice(g: Geo, f: Face, u0: number, v0: number, u1: number, v1: number, d: number, cols: number, rows: number, bar = 0.022, frame = 0.05): void {
  const q = (a: number, b: number, c: number, e: number): void => { g.quad(f.p(a, b, d), f.p(c, b, d), f.p(c, e, d), f.p(a, e, d)); };
  q(u0, v0, u0 + frame, v1); q(u1 - frame, v0, u1, v1); q(u0 + frame, v1 - frame, u1 - frame, v1);
  for (let i = 1; i < cols; i++) { const u = lerp(u0, u1, i / cols); q(u - bar, v0, u + bar, v1 - frame); }
  d -= 0.006; for (let i = 1; i < rows; i++) { const v = lerp(v0, v1, i / rows); q(u0 + frame, v - bar, u1 - frame, v + bar); }
}
/** A block that stands free above the wall: all four sides and the top. */
export function block(g: Geo, f: Face, u0: number, v0: number, u1: number, v1: number, d0: number, d1: number, open = 'b'): void { slab(g, f, u0, v0, u1, v1, d0, d1, open); g.quad(f.p(u1, v0, d0), f.p(u0, v0, d0), f.p(u0, v1, d0), f.p(u1, v1, d0)); }

const OUT = 0.42, SHAFT = 0.27, FOOT = 8.05;
/** Stone foot, brick shaft and stone cap of a pier between two bays. `foot`: down on the pavement (the shops), else it only starts above the ledge. */
export function pier(g: Geo, x: Geo | null, f: Face, q: Pier): void {
  const { u, w } = q, a = w / 2, s = a + 0.09, big = q.size === 1, ribs = big ? [-0.42, 0, 0.42] : [-0.24, 0, 0.24];
  g.use(W.stone); slab(g, f, u - s, 0.05, u + s, 7.3, 0, OUT, 'b'); if (x) { slab(g, f, u - s - 0.05, 0.05, u + s + 0.05, 0.62, 0, OUT + 0.05, 'b'); slab(g, f, u - s + 0.11, 7.3, u + s - 0.11, 7.72, 0, OUT - 0.05, 'b'); slab(g, f, u - s + 0.25, 7.72, u + s - 0.25, FOOT, 0, OUT - 0.1, 'b'); }
  else slab(g, f, u - s + 0.16, 7.3, u + s - 0.16, FOOT - 0.1, 0, OUT - 0.06, 'b');
  g.use(W.brick); slab(g, f, u - a, 7.3, u + a, V.cap, 0, SHAFT, 'bt');
  // the cap: shoulders, a taller middle
  g.use(W.stone); block(g, f, u - a - 0.08, V.cap, u + a + 0.08, 19.05, -0.4, SHAFT + 0.1, ''); block(g, f, u - a + 0.1, 19.05, u + a - 0.1, big ? 19.95 : 19.6, -0.3, SHAFT + 0.04); if (!x) return;
  if (big) block(g, f, u - 0.34, 19.95, u + 0.34, 20.28, -0.2, SHAFT);
  lamps(x, f, u);
  // flutes: three rounded ribs run over the stone, below and above; short level grooves beside them on the broad ones
  for (const r of ribs) { slab(g, f, u + r - 0.07, 5.1, u + r + 0.07, 7.62, OUT - 0.06, OUT + 0.055); slab(g, f, u + r - 0.06, V.cap + 0.35, u + r + 0.06, big ? 19.95 : 19.55, 0, SHAFT + 0.155, 'b'); }
  if (big) { x.use(W.groove); for (const k of [-1, 1]) for (let i = 0; i < 5; i++) slab(x, f, u + k * 0.84 - 0.13, 5.55 + i * 0.24, u + k * 0.84 + 0.13, 5.65 + i * 0.24, OUT, OUT + 0.006, 'lrtb'); }
}
/** Two dark tubes on a pier that light it up and down: over the ground storey and under the cap. */
export function lamps(x: Geo, f: Face, u: number): void { x.use(W.dark); slab(x, f, u - 0.065, 4.68, u + 0.065, 5.14, OUT + 0.07, OUT + 0.2); slab(x, f, u - 0.065, 16.35, u + 0.065, 16.85, SHAFT + 0.03, SHAFT + 0.16); }
/** A corner of the house: a square tower of stone, brick and stone around it. `c` = the corner itself, `ax`, `az` = towards the inside. */
export function corner(g: Geo, x: Geo | null, c: V2, ax: number, az: number, w: number): void {
  const ring = (o: number, i: number): number[] => { const x0 = c[0] - ax * o, x1 = c[0] + ax * i, z0 = c[1] - az * o, z1 = c[1] + az * i, a = Math.min(x0, x1), b = Math.max(x0, x1), e = Math.min(z0, z1), k = Math.max(z0, z1); return [a, e, a, k, b, k, b, e]; };
  g.use(W.stone); g.extrude(ring(OUT + 0.02, w + 0.14), 0.05, 7.45, { top: true }); g.extrude(ring(OUT - 0.08, w), 7.45, 8.1, { top: true }); g.use(W.brick); g.extrude(ring(SHAFT + 0.02, w), 8.1, V.cap, { top: false });
  g.use(W.stone); g.extrude(ring(SHAFT + 0.12, w + 0.08), V.cap, 19.4, { top: true, bottom: true }); g.extrude(ring(SHAFT + 0.04, w - 0.12), 19.4, 20.15, { top: true }); if (!x) return; g.extrude(ring(SHAFT - 0.22, w - 0.45), 20.15, 20.55, { top: true }); g.extrude(ring(OUT + 0.08, w + 0.2), 0.05, 0.62, { top: true });
}
/** Ribs and grooves on the sides of a corner that look at the street: u0–u1 = its width along this wall. */
export function cornerFace(g: Geo, f: Face, u0: number, u1: number): void {
  const m = (u0 + u1) / 2; g.use(W.stone); for (const r of [-0.3, 0, 0.3]) { slab(g, f, m + r - 0.09, 5.1, m + r + 0.09, 8.05, OUT - 0.12, OUT + 0.075); slab(g, f, m + r - 0.08, V.cap + 0.3, m + r + 0.08, 20.15, SHAFT, SHAFT + 0.2, 'b'); }
  g.use(W.groove); for (const k of [-1, 1]) for (let i = 0; i < 6; i++) { slab(g, f, m + k * 0.78 - 0.17, 5.5 + i * 0.26, m + k * 0.78 + 0.17, 5.61 + i * 0.26, OUT + 0.02, OUT + 0.026, 'lrtb'); if (i < 4) slab(g, f, m + k * 0.74 - 0.15, 17.75 + i * 0.26, m + k * 0.74 + 0.15, 17.86 + i * 0.26, SHAFT + 0.12, SHAFT + 0.126, 'lrtb'); }
}

/** Places of the windows of a bay. */
export function openings(b: Bay): [number, number][] { const L = b.u1 - b.u0, end = L < 5.05, gap = end ? 0.44 : 0.5, side = b.n === 2 ? 0.3 : end ? 0.16 : 0.29, w = (L - 2 * side - (b.n - 1) * gap) / b.n; return Array.from({ length: b.n }, (_, i) => { const a = b.u0 + side + i * (w + gap); return [a, a + w]; }); }
/** The three brick storeys of a bay with their windows. `rooms(row)` = glass and floor height of the room behind a row. */
export function storeys(g: Geo, x: Geo | null, f: Face, b: Bay, rooms: (row: number) => [number, number], high: boolean, blind: (row: number, i: number) => number): void {
  const O = openings(b), top = high ? V.high : V.wall, holes = ROWS.flatMap(([v0, v1]) => O.map(([a, c]) => rect(a, v0, c, v1))); g.use(W.brick);
  if (!x) { sheet(g, f, rect(b.u0, V.ledge - 0.1, b.u1, top)); ROWS.forEach(([v0, v1], r) => { const [m, fl] = rooms(r); for (const [a, c] of O) glaze(g, f, m, fl, a, v0, c, v1, 0.03); }); g.use(W.stone); block(g, f, b.u0, top, b.u1, top + 0.3, -0.35, 0.1); return; }
  sheet(g, f, rect(b.u0, V.ledge - 0.1, b.u1, top), holes); const D = -0.2;
  // reveals: like the bars of the sashes in one strip for a whole row or column, hidden behind the wall between the windows
  { const lo = ROWS[0]![0], hi = ROWS[ROWS.length - 1]![1], a = O[0]![0], c = O[O.length - 1]![1], w = (x: number, y: number, z: number, e: number): void => { g.quad(f.p(x, y, D), f.p(z, e, D), f.p(z, e, 0), f.p(x, y, 0)); }; for (const [p, q] of O) { w(p, lo, p, hi); w(q, hi, q, lo); } for (const [v0, v1] of ROWS) { w(c, v0, a, v0); w(a, v1, c, v1); } }
  ROWS.forEach(([v0, v1], r) => { const [m, fl] = rooms(r); O.forEach(([a, c], i) => { glaze(g, f, m, fl, a, v0, c, v1, D); const q = blind(r, i); if (q > 0) { g.use(W.blind); slab(g, f, a, v1 - q * (v1 - v0), c, v1, D, D + 0.012, 'lrt'); } }); });
  // bars of the sashes: 4 × 5 lights each. One strip runs through all windows of a row or a column, behind the brick between them
  x.use(W.sash); const q = (a: number, b: number, c: number, e: number, d: number): void => { x.quad(f.p(a, b, d), f.p(c, b, d), f.p(c, e, d), f.p(a, e, d)); }, lo = ROWS[0]![0], hi = ROWS[ROWS.length - 1]![1]; for (const [a, c] of O) for (let i = 0; i <= 4; i++) { const u = lerp(a, c, i / 4), h = i % 4 ? 0.022 : 0.05; q(i ? u - h : u, lo, i < 4 ? u + h : u, hi, D + 0.03); }
  for (const [v0, v1] of ROWS) for (let i = 1; i <= 5; i++) { const v = lerp(v0, v1, i / 5), h = i < 5 ? 0.022 : 0.05; q(O[0]![0], v - h, O[O.length - 1]![1], i < 5 ? v + h : v, D + 0.024); }
  // sills, ribs between the windows that end in little stone posts, a stone in the brick over each window
  ROWS.forEach(([v0], r) => { g.use(r ? W.brick : W.stone); slab(g, f, b.u0, v0 - 0.13, b.u1, v0, 0, 0.07, 'lr'); });
  for (let i = 1; i < b.n; i++) { const u = (O[i - 1]![1] + O[i]![0]) / 2; g.use(W.brick); slab(g, f, u - 0.11, V.ledge - 0.1, u + 0.11, top - 0.35, 0, 0.14, 'b'); g.use(W.stone); block(g, f, u - 0.14, top - 0.35, u + 0.14, top + 0.72, -0.2, 0.19, ''); }
  x.use(W.stone); for (const [a, c] of O) { const u = (a + c) / 2, v = top - 0.68; slab(x, f, u - 0.12, v - 0.13, u + 0.12, v + 0.13, 0, 0.02, 'lrtb'); }
  g.use(W.stone); block(g, f, b.u0, top, b.u1, top + 0.3, -0.35, 0.12);
}
/** Frieze with brackets and the ledge over the ground storey of a bay. */
export function ledge(g: Geo, x: Geo | null, f: Face, u0: number, u1: number): void {
  g.use(W.stone); if (!x) { slab(g, f, u0, V.open - 0.02, u1, V.ledge, 0, 0.24, 'lr'); return; }
  slab(g, f, u0, V.open - 0.02, u1, 6.06, 0, 0.13, 'lr'); slab(g, f, u0, 6.06, u1, 6.22, 0, 0.3, 'lr'); const a = (v: number, d: number): [V3, V3] => [f.p(u0, v, d), f.p(u1, v, d)], [p, q] = a(6.22, 0.3), [r, s] = a(V.ledge, 0.05); g.quad(p, q, s, r);
  x.use(W.stone); const n = Math.round((u1 - u0) / 0.72), w = (u1 - u0) / n; for (let i = 0; i < n; i++) { const u = u0 + (i + 0.5) * w; slab(x, f, u - 0.11, 5.72, u + 0.11, 6.06, 0.13, 0.25, 't'); }
}
/** Stone on both sides of an opening on the ground floor, from the pavement to the frieze (from afar the wall of the city behind it does). */
export function jambs(g: Geo, x: Geo | null, f: Face, b: Bay, w = 0.24, d = 0.16, head = V.open): [number, number] { g.use(W.stone); const lo = b.u0 + 0.13, hi = b.u1 - 0.13; if (x) slab(g, f, lo, 0.05, lo + w, head, 0, d, 'bl'); if (x) slab(g, f, hi - w, 0.05, hi, head, 0, d, 'br'); return [lo + w, hi - w]; }
