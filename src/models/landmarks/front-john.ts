/**
 * 277 Front Street West at John Street, the office tower of the convention centre with The Pint at its feet: beige concrete with ribbons of dark glass and folded corners, a storey that is set back under it, a glass
 * roof on beige steel over the corner, long glass slopes along Front Street and along the walk to the CN Tower, steps up to a terrace with the tables of the pub, and the open glass roof that carries on south from there.
 * Outline and heights from the City's 3-D massing of 2026, everything else after street pictures of 2014 and 2026 (docs/credits/places-food.md). No brand artwork, the sign is a drawing of our own.
 *
 * Heights in here (`v`) count from DATUM for the whole corner, whatever the street does; `fit` turns them into heights over the land at each place, as the city wants them. The tower above stands level through its
 * entry in tools/data/land.ts. Built in world coordinates and moved to its origin at the end.
 */
import { Geo, m4, type V2, type V3 } from '../../core/geo.ts';
import { defineMaterial, Emit } from '../../core/materials.ts';
import { PINT } from '../../shared/eateries.ts';
import { landBase, riseAt } from '../../shared/rise.ts';
import { levelled } from '../../shared/level.ts';
import { BED, DATUM, FRONT_TUBS, PLANTED, STAIR, TUB_TOP } from '../../shared/the-pint.ts';
import { FacadeStyle, rec } from './facade.ts';
import { beam, ccw, clean, Face, lerp, lookFrom, rect, reveal, sheet, slab, steps, TAU } from './kit.ts';
import { letters, lettersWidth } from './letters.ts';
import { GL, L } from './mats.ts';
import { settle } from './on-land.ts';
import { pane } from './panes.ts';
import { patio, pub, pubShell } from './pint-room.ts';
import type { LandmarkBuild, LandmarkDef, PropLight } from './types.ts';

const m = (id: string, color: V3, rough: number, o: object = {}): number => defineMaterial(`lm.fj.${id}`, { color, rough, ...o });
export const FJ = {
  conc: m('concrete', [0.655, 0.612, 0.54], 0.92, { tex: 'concrete' }), shade: m('concrete.soffit', [0.52, 0.485, 0.425], 0.95, { tex: 'concrete', noSnow: true }), joint: m('joint', [0.34, 0.315, 0.275], 0.95), frame: m('frame', [0.6, 0.585, 0.54], 0.42, { metal: 0.35 }), steel: m('steel', [0.64, 0.6, 0.5], 0.5), white: m('white', [0.78, 0.77, 0.74], 0.8, { tex: 'plaster' }), hedge: m('hedge', [0.1, 0.17, 0.07], 0.95, { tex: 'grass' }), soil: m('soil', [0.17, 0.13, 0.095], 0.95),
  sett: m('setts', [0.5, 0.485, 0.455], 0.9, { tex: 'concrete' }), dark: m('setts.dark', [0.3, 0.295, 0.285], 0.9, { tex: 'concrete' }), step: m('steps', [0.53, 0.5, 0.45], 0.92, { tex: 'concrete' }), pipe: m('pipe', [0.72, 0.73, 0.73], 0.25, { metal: 0.95 }), black: m('black', [0.03, 0.03, 0.033], 0.45, { coat: 0.2 }), tub: m('tub', [0.075, 0.075, 0.08], 0.7),
  red: m('red', [0.62, 0.06, 0.06], 0.45, { emissive: [1, 0.12, 0.1], emit: 0.9, channel: Emit.Night }), pale: m('pale', [0.88, 0.88, 0.86], 0.45, { emissive: [1, 0.97, 0.92], emit: 1.8, channel: Emit.Night }), ink: m('ink', [0.025, 0.025, 0.028], 0.5), spot: m('spot', [0.9, 0.85, 0.72], 0.4, { emissive: [1, 0.82, 0.55], emit: 7, channel: Emit.Night }), warn: m('warn', [0.7, 0.06, 0.07], 0.5), cream: m('cream', [0.72, 0.68, 0.56], 0.85, { tex: 'plaster' }), pit: m('pit', [0.09, 0.088, 0.085], 0.95, { noSnow: true }), roofGlass: m('roof.glass', [0.2, 0.205, 0.2], 0.07, { glass: true }),
} as const;
/** Smoked glass of the canopy, clearer one before the pub. */
const SMOKED = pane({ size: [1.05, 1.6], joint: [0.03, 0.03], metal: [0.6, 0.57, 0.5], tint: [0.5, 0.5, 0.47], mirror: 0.085, clear: 0.42, tilt: 0.004 }), CLEAR = pane({ size: [1.6, 1.8], joint: [0.03, 0.03], metal: [0.6, 0.57, 0.5], tint: [0.84, 0.85, 0.81], mirror: 0.1, clear: 0.8, tilt: 0.003, street: [-694, 184, -694, 212] });

/** Moves the corners along the convention centre a little to the west. */
function eastwards(r: number[]): number[] { return r.map((v, i) => (i & 1 || v < -653.4 || r[i + 1]! < 160 ? v : v - 0.2)); }
/** Outline of the tower over its overhang: straight walls, folded corners. Towards the convention centre a hand's breadth narrower, since that stands on a height of its own. */
const TOWER = ccw(eastwards([-665.5, 222.45, -667.63, 220.3, -667.61, 218.17, -669.75, 218.16, -671.87, 216.01, -671.86, 213.88, -673.99, 213.87, -676.12, 211.72, -676.11, 209.59, -678.24, 209.58, -680.36, 207.43, -680.2, 176.14, -678.06, 174.02, -675.92, 174.03, -675.91, 171.9, -673.77, 169.77, -671.64, 169.78, -671.62, 167.65, -669.48, 165.53, -667.35, 165.54, -667.34, 163.41, -665.19, 161.28, -663.06, 161.29, -663.05, 159.16, -660.9, 157.04,
  -645.97, 157.12, -645.26, 157.83, -644.34, 156.92, -639.77, 156.94, -636.03, 160.72, -636.09, 173.52, -638.24, 175.65, -640.37, 175.64, -640.38, 177.77, -642.53, 179.89, -644.66, 179.88, -644.67, 182.01, -646.82, 184.14, -648.95, 184.13, -648.96, 186.26, -651.1, 188.38, -653.24, 188.37, -653.31, 201.88, -650.48, 204.74, -650.56, 220.39, -652.7, 222.51])), PENT = ccw([-668.48, 205.36, -672.62, 201.19, -672.5, 179.03, -662.52, 169.15, -652.59, 169.2, -649.76, 172.05, -649.78, 176.04, -660.83, 186.98, -660.87, 194.91, -660.24, 195.55, -660.28, 203.25, -662.45, 205.39]);
/** The overhang of the tower, the storey under it, the wall behind the terrace, eaves of the long glass slope, its upper edge; the roof. */
const OVER = 17.97, LOW = 14.17, BACK = -676.1, EAVE = 10.45, HEAD = 14.27, TOP = 65.47, F = STAIR.terrace, X = -680;
/** Where the pieces along the west side begin and end: canopy, tall panes, open part, pub, end. */
const Z = { canopy: 155.7, tall: 163.6, open: 168.5, pub: 186, end: 210 } as const;

/** Height over the land that somebody gives us who wants to be `v` over DATUM at x, z. */
export function fit(x: number, v: number, z: number): number {
  if (landBase() === null) return v; const h = riseAt(x, z), Y = v + DATUM, y = Y - h; if (y < 13) return y; let a = Y - Math.max(h, DATUM) - 0.5, b = Y - Math.min(h, DATUM) + 0.5; for (let i = 0; i < 24; i++) { const c = (a + b) / 2; if (c + levelled(x, c, z, h) < Y) a = c; else b = c; } return (a + b) / 2;
}
/** What is left of an outline east of a line x = at. */
function east(ring: readonly number[], at: number): number[] { const o: number[] = [], n = ring.length; for (let i = 0; i < n; i += 2) { const x = ring[i]!, z = ring[i + 1]!, X1 = ring[(i + 2) % n]!, Z1 = ring[(i + 3) % n]!; if (x >= at) o.push(x, z); if (x >= at !== X1 >= at) o.push(at, z + ((at - x) / (X1 - x)) * (Z1 - z)); } return o; }
/** Joints between the panels of a concrete wall. */
export function joints(g: Geo, f: Face, u0: number, v0: number, u1: number, v1: number, su: number, vs: readonly number[], d = 0): void { g.use(FJ.joint); const n = Math.max(1, Math.round((u1 - u0) / su)); for (let i = 1; i < n; i++) { const u = lerp(u0, u1, i / n); slab(g, f, u - 0.014, v0, u + 0.014, v1, d, d + 0.005, 'lrtb'); } for (const v of vs) if (v > v0 + 0.1 && v < v1 - 0.1) slab(g, f, u0, v - 0.014, u1, v + 0.014, d, d + 0.005, 'lrtb'); }
/** Glass between four corners, a b below from left to right as seen from outside, c d above b and a: panes n wide and k high, bars between them, or dim glass from afar. */
export function glazing(g: Geo, glass: Geo | null, a: V3, b: V3, c: V3, d: V3, n: number, k: number, o: { kind?: number; bar?: number; deep?: number; mat?: number; dim?: number; both?: boolean } = {}): void {
  const at = (s: number, t: number): V3 => [0, 1, 2].map((i) => lerp(lerp(a[i]!, b[i]!, s), lerp(d[i]!, c[i]!, s), t)) as V3, { bar = 0.07, deep = 0.12 } = o, x = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], y = [d[0] - a[0], d[1] - a[1], d[2] - a[2]], nn: V3 = [x[1]! * y[2]! - x[2]! * y[1]!, x[2]! * y[0]! - x[0]! * y[2]!, x[0]! * y[1]! - x[1]! * y[0]!], l = Math.hypot(...nn) || 1, up: V3 = [nn[0] / l, nn[1] / l, nn[2] / l];
  if (glass && o.dim === undefined) { glass.use(o.kind ?? SMOKED); glass.quad(a, b, c, d, [[0, 0], [n, 0], [n, k], [0, k]]); } else { g.use(o.dim ?? FJ.roofGlass); if (o.both === false) g.quad(a, b, c, d); else g.quad2(a, b, c, d); }
  if (!glass) return; g.use(o.mat ?? FJ.frame); for (let i = 0; i <= n; i++) beam(g, at(i / n, 0), at(i / n, 1), bar, deep, up, false); for (let j = 0; j <= k; j++) beam(g, at(0, j / k), at(1, j / k), bar * 0.8, deep * 0.8, up, false);
}
/** Lattice between two chords, as under the glass of the corner. */
export function truss(g: Geo, a0: V3, a1: V3, b0: V3, b1: V3, n: number, w: number): void { g.use(FJ.steel); const p = (a: V3, b: V3, t: number): V3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)]; beam(g, a0, a1, w * 1.3); beam(g, b0, b1, w * 1.3); for (let i = 0; i < n; i++) { beam(g, p(a0, a1, i / n), p(b0, b1, (i + 0.5) / n), w); beam(g, p(b0, b1, (i + 0.5) / n), p(a0, a1, (i + 1) / n), w); } }

/** The storey under the overhang, soffits, the bare concrete of the north-eastern corner, and what closes the building down to the ground. */
function base(g: Geo, hi: boolean): void {
  const low = east(TOWER, BACK), faces = Face.ring(low); g.use(FJ.shade).cap([...low], LOW, false); g.cap([...TOWER], OVER, false);
  for (const f of faces) {
    const set = Math.abs(f.nx + 1) < 0.01 && Math.abs(f.o[0] - BACK) < 0.05, bare = f.o[0] > -646.5 && f.o[2] < 175 && f.p(f.len, 0)[2] < 174, v0 = set ? HEAD : LOW; if (bare) continue; const h = set ? rect(0.05, 14.95, f.len - 0.05, 16.28) : rect(0.05, LOW + 1.66, f.len - 0.05, OVER - 0.3);
    g.use(FJ.conc); if (f.len < 0.4) { sheet(g, f, rect(0, v0, f.len, OVER)); continue; } sheet(g, f, rect(0, v0, f.len, OVER), [h]); if (hi) reveal(g, f, h, 0, -0.26); g.use(GL.dark); sheet(g, f, h, [], hi ? -0.26 : 0);
    if (hi) { const n = Math.max(1, Math.round(f.len / 1.5)); g.use(FJ.black); for (let i = 1; i < n; i++) { const u = (i / n) * f.len; slab(g, f, u - 0.03, h[0]![1], u + 0.03, h[2]![1], -0.26, -0.2, 'tb'); } }
  }
  // the slanting underside along the terrace
  g.use(FJ.conc); g.quad2([-680.2, OVER, 176.14], [-680.36, OVER, 207.43], [BACK, 16.3, 207.43], [BACK, 16.3, 176.14]); g.quad2([-680.2, OVER, 176.14], [BACK, 16.3, 176.14], [BACK, OVER, 174.02], [BACK, OVER, 174.02]); g.quad2([-680.36, OVER, 207.43], [BACK, OVER, 209.59], [BACK, 16.3, 207.43], [BACK, 16.3, 207.43]);
  // north-east: no windows, from the sidewalk to the roof, large panels
  const rows = Array.from({ length: 17 }, (_, i) => 4.4 + i * 3.8); for (const f of Face.ring(TOWER)) { const e = f.p(f.len, 0); if (f.o[0] < -646.2 || f.o[2] > 174 || e[2] > 174 || e[0] < -646.2) continue; const q = f.sub(-0.03, f.len + 0.03, 0, 0.07); g.use(FJ.conc); sheet(g, q, rect(0, -1, q.len, TOP + 0.04)); if (hi) joints(g, q, 0, 0, q.len, TOP, 3.2, rows); }
  const closed = (x0: number, z0: number, x1: number, z1: number, v0: number, v1: number, holes: V2[][] = [], d = 0): Face => { const f = Face.from(x0, z0, x1, z1); g.use(FJ.conc); sheet(g, f, rect(0, v0, f.len, v1), holes, d); if (hi && !holes.length) joints(g, f, 0, v0, f.len, v1, 3.4, [1.9, 5.6, 9.4], d); return f; };
  closed(-645.9, 157.05, -648.7, 157.05, -1, LOW); closed(-648.7, 157.05, -648.7, 163, -1, LOW); closed(-636.03, 173.5, -650.6, 188, -1, LOW); closed(BACK, 210, BACK, 211.72, -1, HEAD); { const f = Face.from(BACK, 211.7, -665.5, 222.4), h = rect(1.2, 1.6, f.len - 0.6, 5.6); closed(BACK, 211.7, -665.5, 222.4, -1, LOW, [h]); g.use(GL.lobby); sheet(g, f, h, [], hi ? -0.3 : 0); if (hi) { g.use(FJ.conc); reveal(g, f, h, 0, -0.3); joints(g, f, 0, 5.6, f.len, LOW, 3.4, [9.4]); g.use(FJ.frame); for (let i = 0; i <= 9; i++) { const u = lerp(1.2, f.len - 0.6, i / 9); slab(g, f, u - 0.035, 1.6, u + 0.035, 5.6, -0.3, -0.2, 'tb'); } slab(g, f, 1.2, 4.2, f.len - 0.6, 4.28, -0.3, -0.2, 'lr'); } }
  closed(-665.5, 222.4, -650.56, 222.4, -1, LOW);
  // behind the sidewalk: glass between piers under the concrete
  for (const [x0, z0, x1, z1, k] of [[-648.7, 160.2, -661.8, 160.2, 6], [-661.8, 160.2, -666.5, 164.2, 2], [-666.5, 164.2, -674.6, 166, 4]] as const) {
    const f = Face.from(x0, z0, x1, z1), h = rect(0.25, -0.6, f.len - 0.25, 4.3); g.use(FJ.shade); sheet(g, f, rect(0, -1, f.len, LOW), [h]); g.use(GL.lobby); sheet(g, f, h, [], hi ? -0.3 : 0); if (!hi) continue; g.use(FJ.shade); reveal(g, f, h, 0, -0.3); joints(g, f, 0, 4.3, f.len, LOW, 4, [9.4]);
    g.use(FJ.frame); for (let i = 0; i <= k * 2; i++) { const u = lerp(0.25, f.len - 0.25, i / (k * 2)); slab(g, f, u - 0.035, -0.6, u + 0.035, 4.3, -0.3, -0.2, 'tb'); } slab(g, f, 0.25, 2.5, f.len - 0.25, 2.58, -0.3, -0.2, 'lr');
  }
}

/** Pier with cut corners, its head wider and under the slope of the glass. */
function pier(g: Geo, x0: number, z0: number, x1: number, z1: number, v1: number, hi: boolean, c = 0.75): void {
  const ring = ccw([x0 + c, z0, x1 - c, z0, x1, z0 + c, x1, z1 - c, x1 - c, z1, x0 + c, z1, x0, z1 - c, x0, z0 + c]); g.use(FJ.conc); for (const f of Face.ring(ring)) { sheet(g, f, rect(0, -1, f.len, v1)); if (hi && f.len > 2) joints(g, f, 0, 0, f.len, v1, 2.4, [4.1, 7.9]); } g.cap([...ring], v1); if (v1 < 9) return; g.use(FJ.shade); const q = (r: number, v: number): V3[] => { const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, o: V3[] = []; for (let i = 0; i < ring.length; i += 2) o.push([cx + (ring[i]! - cx) * r, v, cz + (ring[i + 1]! - cz) * r]); return o; }, a = q(1.0, v1 - 0.9), b = q(1.22, v1); a.forEach((p, i) => { const j = (i + 1) % a.length; g.quad2(p, a[j]!, b[j]!, b[i]!); });
}

/** Glass and steel over the corner, with the sign, and the house front under it. */
function canopy(g: Geo, glass: Geo | null, hi: boolean): void {
  const R = -671.5, RV = 14.9, W = 7.7, N = Z.canopy, S = Z.tall;
  glazing(g, glass, [X, W, N], [X, W, S], [R, RV, S + 1], [R, RV, N + 1.6], 8, 5); // the long slope towards the west
  glazing(g, glass, [R, RV, S + 1], [R + 0.01, RV, N + 1.6], [-661.5, 12.7, N + 1.6], [-664.6, 13.4, S - 1.4], 6, 5); // over to the glass along Front Street
  glazing(g, glass, [X, 4.65, N], [X, 4.65, S], [X, W, S], [X, W, N], 8, 2); // upright below its eaves
  glazing(g, glass, [X, W, S], [R, RV, S], [BACK, HEAD, S + 0.02], [X, EAVE, S + 0.02], 4, 1); // up to the next slope
  // the arch towards the crossing: glass two metres deep between an outer and an inner edge
  const outer: V3[] = [[X, 4.65, N], [X, W, N], [-675.8, 11.3, N + 0.75], [R, RV, N + 1.6], [-671.2, 13.3, 156], [-670.8, 10.8, 154.4], [-670.5, 5, 153.35]], inner: V3[] = [[-678.3, 4.65, N + 0.15], [-678.3, 7.0, N + 0.2], [-675.3, 9.5, N + 0.95], [-672.1, 12.1, N + 1.75], [-671.5, 11.3, 156.7], [-671.2, 9.4, 155.9], [-671, 5, 155.2]];
  for (let i = 0; i + 1 < outer.length; i++) glazing(g, glass, inner[i]!, inner[i + 1]!, outer[i + 1]!, outer[i]!, i === 0 ? 2 : 3, 1);
  // the leg on the sidewalk side is closed towards Front Street
  glazing(g, glass, [-661.5, 5, 157], [-670.5, 5, 153.35], [-670.8, 10.8, 154.4], [-661.5, 12.7, N + 1.6], 5, 3); glazing(g, glass, [-661.5, 12.7, N + 1.6], [-670.8, 10.8, 154.4], [R, RV, N + 1.6], [R, RV, N + 1.6], 4, 2);
  if (!hi) { pier(g, -672.8, 158.4, -668.2, 162.8, 10.4, false); house(g, false); return; }
  g.use(FJ.frame); for (const l of [outer, inner]) for (let i = 0; i + 1 < l.length; i++) beam(g, l[i]!, l[i + 1]!, 0.2, 0.2); beam(g, [X, W, N], [X, W, S], 0.24, 0.24); beam(g, [X, 4.6, N], [X, 4.6, S], 0.3, 0.22); beam(g, [R, RV, N + 1.6], [R, RV, S + 1], 0.24, 0.24);
  // steel under the slope, spots on it
  for (let i = 0; i < 4; i++) { const z = N + 1.6 + i * 2.2; truss(g, [X + 0.15, W - 0.15, z], [R, RV - 0.2, z], [X + 1.2, W - 0.95, z], [R, RV - 1.7, z], 5, 0.07); if (i) g.use(FJ.steel); } truss(g, [R, RV - 1.7, N + 1.6], [R, RV - 1.7, S + 1], [R - 4.3, W + 2.0, N + 1.6], [R - 4.3, W + 2.0, S + 1], 6, 0.06); truss(g, inner[3]!, inner[6]!, [-671.0, 12.6, 156.6], [-670.75, 5, 154.2], 5, 0.06);
  g.use(FJ.steel); for (const z of [157.4, 160.2, 163]) { beam(g, [X + 0.1, 4.7, z], [-678.7, 3.3, z + 0.4], 0.1); beam(g, [X + 0.1, W - 0.2, z], [-677.4, 6.2, z], 0.08); }
  for (const [x, z, v] of [[-677.6, 157.6, 8.6], [-675.4, 159.4, 10.2], [-673.4, 157.8, 11.7], [-677.6, 162, 8.6], [-674.6, 163, 10.9], [-671.3, 161, 12.6]] as const) { g.use(FJ.frame).cylinder([x, v, z], [x, v - 0.34, z + 0.06], 0.085, 0.1, 10, false); g.use(FJ.spot).disc([x, v - 0.33, z + 0.06], [0, -1, 0.1], 0.085, 10); }
  pier(g, -672.8, 158.4, -668.2, 162.8, 10.4, true); house(g, true); sign(g);
}

/** The narrow front beside the steps: shop window, the way in with its round awning, the bill of fare. */
function house(g: Geo, hi: boolean): void {
  const x0 = STAIR.east, x1 = -674.6, z0 = 158.6, z1 = 166, w = Face.from(x0, z0 + 0.6, x0, z1), top = 8.0, win = rect(1.2, 1.5, 3.3, 4.5), door = rect(4.15, STAIR.landing, 5.85, 4.0), n = Face.from(x1, z0, x0 + 0.6, z0), c = Face.from(x0 + 0.6, z0, x0, z0 + 0.6), e = Face.from(x1, z1, x1, z0);
  g.use(FJ.conc); sheet(g, w, rect(0, -1, w.len, top), [win, door]); g.quad2(w.p(0, top), w.p(w.len, top), [x1, 11.7, z1], [x1, 11.7, z0]); sheet(g, n, [[0, -1], [n.len, -1], [n.len, top + 0.4], [0, 11.7]]); sheet(g, c, rect(0, -1, c.len, top)); sheet(g, e, rect(0, -1, e.len, 11.7));
  g.use(GL.lobby); sheet(g, w, win, [], hi ? -0.25 : 0); sheet(g, w, door, [], hi ? -0.35 : 0); if (!hi) return; g.use(FJ.conc); reveal(g, w, win, 0, -0.25); reveal(g, w, door, 0, -0.35, true); joints(g, w, 0, 0, w.len, top, 3.1, [4.9]); joints(g, n, 0, 0, n.len, 8, 2, [4.1, 7.9]);
  g.use(FJ.frame); slab(g, w, 2.22, 1.5, 2.28, 4.5, -0.25, -0.17, 'tb'); for (const u of [4.15, 4.97, 5.79]) slab(g, w, u, STAIR.landing, u + 0.06, 4.0, -0.35, -0.26, 'tb'); slab(g, w, 4.15, 3.72, 5.85, 3.8, -0.35, -0.26, 'lr'); g.use(FJ.pipe); for (const u of [4.88, 5.1]) g.tube([w.p(u, 2.5, -0.26), w.p(u, 2.5, -0.19), w.p(u, 3.1, -0.19), w.p(u, 3.1, -0.26)], 0.014, 6);
  // awning of black sheet metal over the door, open below
  const k = 10, q = (i: number, d: number, r = 0): V3 => { const a = Math.PI * (0.82 - (0.64 * i) / k); return w.p(5 + Math.cos(a) * (1.24 + r), 3.55 + Math.sin(a) * (0.98 + r), d); }; g.use(FJ.black); for (let i = 0; i < k; i++) { g.quad2(q(i, 0.03), q(i + 1, 0.03), q(i + 1, 0.95), q(i, 0.95)); g.quad2(q(i, 0.95, -0.02), q(i + 1, 0.95, -0.02), q(i + 1, 0.95, 0.26), q(i, 0.95, 0.26)); }
  letters(g, w, 'roman', 'PUBLIC HOUSE', 5, 4.545, 0.13, { center: true, face: FJ.pale, d: 0.965, tol: 0.03 });
  { const l = w.sub(0, w.len, 0, 0.012); g.use(FJ.ink); slab(g, l, 6.35, 2.5, 6.9, 3.6, 0, 0.09); g.use(FJ.pale); slab(g, l, 6.42, 2.58, 6.83, 3.52, 0.09, 0.094, 'lrtb'); g.use(FJ.joint); for (let i = 0; i < 9; i++) slab(g, l, 6.47, 2.68 + i * 0.09, 6.72 + ((i * 7) % 4) * 0.02, 2.7 + i * 0.09, 0.094, 0.096, 'lrtb'); }
  g.use(FJ.frame); slab(g, n, 0.9, 0, 1.8, 2.15, 0, 0.03);
}

/** The board on the glass: a disc, a glass in it, the name on a ribbon. */
function sign(g: Geo): void {
  const f = Face.from(X, 155.9, X, 159.8).sub(0, 3.9, 0, 0.16), c = 1.95, r = 1.02, v = 6.05, disc = (R: number, d: number, mat: number): void => { g.use(mat); sheet(g, f, Array.from({ length: 36 }, (_, i): V2 => [c + Math.cos((i / 36) * TAU) * R, v + Math.sin((i / 36) * TAU) * R]), [], d); };
  g.use(FJ.ink); for (let i = 0; i < 36; i++) { const p = (k: number, d: number): V3 => f.p(c + Math.cos((k / 36) * TAU) * (r + 0.07), v + Math.sin((k / 36) * TAU) * (r + 0.07), d); g.quad(p(i, 0), p(i + 1, 0), p(i + 1, 0.12), p(i, 0.12)); } disc(r + 0.07, 0.12, FJ.ink); disc(r, 0.124, FJ.pale); disc(r - 0.11, 0.128, FJ.red); disc(r - 0.24, 0.132, FJ.ink);
  g.use(FJ.pale); sheet(g, f, [[c - 0.42, v - 0.1], [c + 0.42, v - 0.1], [c + 0.55, v + 0.42], [c - 0.55, v + 0.42]], [], 0.136); g.use(FJ.ink); sheet(g, f, [[c - 0.36, v - 0.1], [c + 0.36, v - 0.1], [c + 0.45, v + 0.26], [c - 0.45, v + 0.26]], [], 0.14);
  const ribbon = (o: number, d: number, mat: number): void => { g.use(mat); for (const s of [-1, 1]) sheet(g, f, s < 0 ? [[0.02 - o, 5.0 - o], [0.75, 5.0 - o], [0.75, 5.62 + o], [0.02 - o, 5.62 + o], [0.22 - o, 5.31]] : [[3.15, 5.0 - o], [3.88 + o, 5.0 - o], [3.68 + o, 5.31], [3.88 + o, 5.62 + o], [3.15, 5.62 + o]], [], d); }; ribbon(0.03, 0.142, FJ.pale); ribbon(-0.015, 0.146, FJ.ink); g.use(FJ.pale); slab(g, f, 0.47, 5.06, 3.43, 5.78, 0.146, 0.19); g.use(FJ.ink); slab(g, f, 0.5, 5.09, 3.4, 5.75, 0.19, 0.194, 'lrtb');
  letters(g, f, 'geo', 'THE PINT', c, 5.24, 0.37, { center: true, face: FJ.pale, d: 0.2, sx: 2.55 / lettersWidth('geo', 'THE PINT', 0.37), tol: 0.02 }); g.use(FJ.ink); slab(g, f, 0.85, 4.74, 3.05, 5.04, 0, 0.14); letters(g, f, 'geo', 'PUBLIC HOUSE', c, 4.8, 0.17, { center: true, face: FJ.red, d: 0.146, sx: 1.95 / lettersWidth('geo', 'PUBLIC HOUSE', 0.17), tol: 0.03 });
}

/** Band of windows and glass slope over the way in on Front Street. */
function north(g: Geo, hi: boolean): void {
  const f = Face.from(-648.7, 157, -661.5, 157), w = f.len; g.use(FJ.conc); slab(g, f, 0, 4.75, w, 5.05, -3.2, 0.06); slab(g, f, 0, 7.35, w, 7.65, -0.4, 0.12); const h = rect(0.12, 5.05, w - 0.12, 7.35); g.use(GL.dim); sheet(g, f, h, [], -0.12); g.use(FJ.shade); g.quad2(f.p(0, 4.75, -3.2), f.p(w, 4.75, -3.2), f.p(w, 4.75, 0), f.p(0, 4.75, 0)); const side = Face.from(-661.5, 157, -661.5, 163); g.use(FJ.conc); sheet(g, side, [[0, 4.75], [6, 4.75], [6, 12.7], [0, 7.6]]);
  g.use(FJ.conc); sheet(g, Face.from(-648.7, 163, -663, 163), rect(0, 7, 14.3, LOW));
  glazing(g, hi ? new Geo() : null, [-648.7, 7.62, 157], [-661.5, 7.62, 157], [-661.5, 12.7, 163], [-648.7, 12.7, 163], 13, 3, { dim: FJ.roofGlass, both: false }); if (!hi) return;
  g.use(FJ.conc); for (let i = 0; i <= 5; i++) { const u = lerp(0.2, w - 0.2, i / 5); slab(g, f, u - 0.2, 5.05, u + 0.2, 7.35, -0.12, 0.1, 'tb'); } g.use(FJ.black); for (let i = 0; i < 20; i++) { const u = lerp(0.3, w - 0.3, i / 19); slab(g, f, u - 0.02, 5.05, u + 0.02, 7.35, -0.12, -0.07, 'tb'); }
}

/** The long glass slope along the terrace: tall panes with the way in to the tower, the open part with its two entrances, the end wall. */
function west(g: Geo, glass: Geo | null, hi: boolean): void {
  const f = Face.from(X, Z.tall, X, Z.end), U = (z: number): number => z - Z.tall; glazing(g, glass, [X, EAVE, Z.tall], [X, EAVE, Z.end], [BACK, HEAD, Z.end], [BACK, HEAD, Z.tall], hi ? 44 : 1, 2, { bar: 0.06 }); g.use(FJ.frame); slab(g, f, 0, EAVE - 0.22, U(Z.end), EAVE + 0.06, -0.12, 0.12);
  const end = Face.from(X, Z.end, BACK, Z.end); g.use(GL.dim); sheet(g, end, [[0, 1], [end.len, 1], [end.len, HEAD], [0, EAVE]]); if (hi) { g.use(FJ.frame); for (let i = 0; i <= 3; i++) { const u = (i / 3) * end.len; slab(g, end, u - 0.04, 1, u + 0.04, lerp(EAVE, HEAD, i / 3), 0, 0.08, 'tb'); } for (const v of [2.9, 6.7, EAVE]) slab(g, end, 0, v - 0.04, end.len, v + 0.04, 0, 0.07, 'lr'); }
  // tall panes over a porch of steel and glass
  const tall = U(Z.open); g.use(GL.dim); sheet(g, f, rect(0, STAIR.landing, tall, EAVE - 0.2)); if (hi) { g.use(FJ.frame); for (let i = 0; i <= 5; i++) { const u = (i / 5) * tall; slab(g, f, u - 0.035, STAIR.landing, u + 0.035, EAVE - 0.2, 0, 0.08, 'tb'); } for (const v of [4.6, 7.6]) slab(g, f, 0, v - 0.035, tall, v + 0.035, 0, 0.07, 'lr'); }
  const p = f.sub(0.9, 4.3, STAIR.landing, 1.35), P = p.len; g.use(FJ.frame); slab(g, p, 0, 2.45, P, 2.95, -1.35, 0.03); if (hi) { for (const u of [0, 1.66, 3.28]) slab(g, p, u, 0, u + 0.12, 2.45, -0.12, 0, 'tb'); glazing(g, glass, p.p(0.12, 0), p.p(1.66, 0), p.p(1.66, 2.45), p.p(0.12, 2.45), 2, 1, { kind: CLEAR }); glazing(g, glass, p.p(1.78, 0), p.p(3.28, 0), p.p(3.28, 2.45), p.p(1.78, 2.45), 2, 1, { kind: CLEAR }); for (const [a, b] of [[p.p(0.03, 0, -1.35), p.p(0.03, 0, 0)], [p.p(P - 0.03, 0, 0), p.p(P - 0.03, 0, -1.35)]] as const) glazing(g, glass, a, b, [b[0], b[1] + 2.45, b[2]], [a[0], a[1] + 2.45, a[2]], 1, 1, { kind: CLEAR }); letters(g, p, 'roman', 'TO THE TOWER', P / 2, 2.62, 0.2, { center: true, face: FJ.pale, d: 0.045, tol: 0.03 }); }
  // open part: posts, wall behind it, two dark entrances with red boxes over them
  const b = Face.from(BACK, Z.open, BACK, Z.pub), n0 = Face.from(X, Z.open, BACK, Z.open), s0 = Face.from(BACK, Z.pub, X, Z.pub), gates = [2.2, 9.6].map((u) => rect(u, F, u + 5.2, F + 3.6)); g.use(FJ.shade); sheet(g, b, rect(0, 1, b.len, HEAD), gates); g.use(FJ.conc); sheet(g, n0, [[0, 1], [n0.len, 1], [n0.len, HEAD], [0, EAVE]]); g.use(GL.dim); sheet(g, s0, [[0, F], [s0.len, F], [s0.len, EAVE], [0, HEAD]]); for (const q of gates) { g.use(GL.dark); sheet(g, b, q, [], hi ? -0.4 : 0); if (hi) { g.use(FJ.black); reveal(g, b, q, 0, -0.4, true); } }
  if (hi) {
    g.use(FJ.frame); for (const v of [F + 3.7, EAVE]) slab(g, s0, 0, v - 0.05, s0.len, v + 0.05, 0, 0.08, 'lr'); for (let i = 1; i < 3; i++) slab(g, s0, (i / 3) * s0.len - 0.04, F, (i / 3) * s0.len + 0.04, EAVE, 0, 0.08, 'tb'); for (let i = 1; i <= 3; i++) { const z = lerp(Z.open, Z.pub, i / 4); g.use(FJ.steel); beam(g, [X + 0.15, F, z], [X + 0.15, EAVE - 0.2, z], 0.2, 0.2); beam(g, [X + 0.15, EAVE - 0.3, z], [BACK, EAVE - 0.3, z], 0.12, 0.16); beam(g, [X + 0.15, EAVE - 1.5, z], [X + 1.6, EAVE - 0.3, z], 0.08); }
    gates.forEach((q, i) => { const [u] = q[0]!; g.use(FJ.frame); for (let k = 0; k <= 4; k++) slab(g, b, u + k * 1.3 - 0.03, F, u + k * 1.3 + 0.03, F + 3.6, -0.4, -0.32, 'tb'); slab(g, b, u, F + 2.35, u + 5.2, F + 2.42, -0.4, -0.32, 'lr'); g.use(FJ.red); slab(g, b, u + 0.5, F + 3.75, u + 4.7, F + 4.65, 0.05, 0.75); letters(g, b, 'geo', i ? 'AQUARIUM' : 'CN TOWER', u + 0.8, F + 4.03, 0.36, { face: FJ.pale, d: 0.756, tol: 0.03 }); g.use(FJ.pale); sheet(g, b, [[u + 4.05, F + 3.98], [u + 4.4, F + 4.21], [u + 4.05, F + 4.44]], [], 0.756); });
  }
}

/** Steps, landing, terrace and the planted wall beside them. */
function terrace(g: Geo, hi: boolean): void {
  const { west: x0, east: x1, foot, head, foot2, head2, south, kerb, landing, terrace: T, steps: n } = STAIR, w = x1 - x0, up = Face.from(x1, head, x0, head), up2 = Face.from(X, head2, x0, head2); g.use(FJ.step); steps(g, up, 0, w, kerb, n, (landing - kerb) / n, (head - foot) / n, 0, true); steps(g, up2, 0, X - x0, landing, n, (T - landing) / n, (head2 - foot2) / n, 0, true);
  g.use(FJ.sett); g.cap([x0, head, x0, foot2, X, foot2, X, Z.tall, x1, Z.tall, x1, head], landing); g.cap([x0, head2, x0, south, X, south, X, head2], T); g.cap([X, Z.open, X, Z.pub, BACK, Z.pub, BACK, Z.open], T); if (hi) { g.use(FJ.dark); for (const z of [161.6, 164.7, 173.4, 176.5]) g.cap([x0, z, x0, z + 0.4, X - 0.02, z + 0.4, X - 0.02, z], z < foot2 ? landing + 0.006 : T + 0.006); }
  // walls below the floors, to the south and between the second flight and the open part
  g.use(FJ.conc); const s = Face.from(x0, south, X, south); sheet(g, s, rect(0, -1, s.len, T)); const r = Face.from(X, Z.open, X, head2); slab(g, r, 0, landing, r.len, T + 1, -0.12, 0.12); sheet(g, Face.from(X + 0.12, head2, X + 0.12, Z.open), rect(0, landing, head2 - Z.open, T + 1));
  // the white wall with plants on it, higher with every floor, and the clipped trees at its foot
  for (const [z0, z1, v] of [...PLANTED, [171.2, 177.6, 3.7], [177.6, south, T + 0.12]] as const) { const f = Face.from(x0 - 0.7, z0, x0 - 0.7, z1); if (z0 === 171.2) { garage(g, f, v, hi); continue; } g.use(FJ.white); slab(g, f, 0, -1, f.len, v, -0.7, 0, 'b'); const back = Face.from(x0, z1, x0, z0); sheet(g, back, rect(0, 0, back.len, v)); if (z0 > 171) continue; if (!hi) { g.use(FJ.hedge); g.box(x0 - 0.35, v + 0.12, (z0 + z1) / 2, 0.6, 0.34, z1 - z0 - 0.3); continue; }
    g.use(FJ.soil); g.cap([x0 - 0.6, z0 + 0.1, x0 - 0.6, z1 - 0.1, x0 - 0.1, z1 - 0.1, x0 - 0.1, z0 + 0.1], v + 0.004); }
  // round rails of steel
  if (!hi) return; g.use(FJ.pipe); const pipe = (x: number, a: readonly [number, number], b: readonly [number, number], floor: number): void => { const q = (z: number, v: number): V3 => [x, v, z]; g.tube([q(a[0] - 0.3, a[1] + 0.35), q(a[0] - 0.42, a[1] + 0.62), q(a[0] - 0.3, a[1] + 0.9), q(b[0], b[1] + 0.9), q(b[0] + 0.3, b[1] + 0.9), q(b[0] + 0.36, floor)], 0.03, 8); g.tube([q(a[0] - 0.3, a[1] + 0.35), q(a[0], a[1] + 0.35)], 0.03, 8); g.tube([q(a[0], a[1]), q(a[0], a[1] + 0.98)], 0.03, 8); };
  for (const x of [x0 + 0.25, -682.4, x1 - 0.25]) pipe(x, [foot, kerb], [head, landing], landing); for (const x of [x0 + 0.25, X - 0.35]) pipe(x, [foot2, landing], [head2, T], T);
}

/** Way down to the garage under the terrace: a dark opening under a deep beam with its red board. */
function garage(g: Geo, f: Face, top: number, hi: boolean): void {
  const w = f.len, a = 0.35, b = w - 0.35, v = 2.72, D = -4.6; g.use(FJ.cream); slab(g, f, 0, v, w, top, -0.7, 0.05); g.use(FJ.white); slab(g, f, 0, -1, a, v, -0.7, 0, 'tb'); slab(g, f, b, -1, w, v, -0.7, 0, 'tb'); { const k = f.back(-0.7); g.use(FJ.white); sheet(g, k, rect(0, 2.7, w, top)); } if (!hi) { g.use(FJ.pit); sheet(g, f, rect(a, -1, b, v), [], -0.4); return; }
  g.use(FJ.pit); sheet(g, f, rect(a, -2, b, v), [], D); const P = (u: number, y: number, d: number): V3 => f.p(u, y, d); g.quad(P(a, -2, 0), P(a, -2, D), P(a, v, D), P(a, v, 0)); g.quad(P(b, -2, D), P(b, -2, 0), P(b, v, 0), P(b, v, D)); g.quad(P(a, v, D), P(b, v, D), P(b, v, 0), P(a, v, 0)); g.use(FJ.warn); slab(g, f, 1.0, v + 0.26, w - 1.0, v + 0.72, 0.05, 0.08); g.use(FJ.pale); g.disc(f.p(1.32, v + 0.49, 0.083), f.n, 0.15, 18); g.use(FJ.warn); slab(g, f, 1.22, v + 0.465, 1.42, v + 0.515, 0.085, 0.087, 'lrtb'); letters(g, f, 'geo', 'NO ENTRY  EXIT ONLY', w / 2 + 0.2, v + 0.4, 0.17, { center: true, face: FJ.pale, d: 0.086, tol: 0.03 });
  g.use(FJ.spot); for (const u of [w * 0.3, w * 0.7]) g.quad(P(u - 0.5, v - 0.01, -2.2), P(u + 0.5, v - 0.01, -2.2), P(u + 0.5, v - 0.01, -2), P(u - 0.5, v - 0.01, -2)); g.use(FJ.pipe); for (const u of [0.02, w - 0.02]) beam(g, P(u, top, -0.35), P(u, top + 0.01, -0.35), 0.02);
}

/** Glass roof on posts over the way south to the tower: its eaves, its ridge, how it closes at the end. */
function walk(g: Geo, glass: Geo | null, hi: boolean): void {
  const x0 = -679.8, x1 = -668.2, r = -674, z0 = 210, z1 = 234.4, z2 = 238.8, e = 10.47, v = 16.23; const n = hi ? 24 : 1;
  for (const [a, b, c, d] of [[[x0, e, z0], [x0, e, z1], [r, v, z1], [r, v, z0]], [[x1, e, z1], [x1, e, z0], [r, v, z0], [r, v, z1]], [[x0, e, z1], [r - 2.4, e, z2], [r, v, z1], [r, v, z1]], [[r - 2.4, e, z2], [r + 2.4, e, z2], [r, v, z1], [r, v, z1]], [[r + 2.4, e, z2], [x1, e, z1], [r, v, z1], [r, v, z1]]] as [V3, V3, V3, V3][]) glazing(g, hi ? glass : null, a, b, c, d, Math.max(1, Math.round((n * Math.hypot(b[0] - a[0], b[2] - a[2])) / 24.4)), hi ? 3 : 1, { bar: 0.09, mat: FJ.white });
  g.use(FJ.frame); for (const [a, b] of [[[x0, z0], [x0, z1]], [[x1, z0], [x1, z1]], [[x0, z1], [r - 2.4, z2]], [[r - 2.4, z2], [r + 2.4, z2]], [[r + 2.4, z2], [x1, z1]]] as const) beam(g, [a[0], e, a[1]], [b[0], e, b[1]], 0.3, 0.34); if (!hi) return; for (const z of [213.5, 220.5, 227.5, 234.2]) { for (const x of [x0 + 0.2, x1 - 0.2]) { g.use(FJ.steel); g.cylinder([x, 1, z], [x, e, z], 0.16, 0.16, 12, false); } beam(g, [x0, e + 0.05, z], [r, v - 0.15, z], 0.12, 0.2); beam(g, [r, v - 0.15, z], [x1, e + 0.05, z], 0.12, 0.2); beam(g, [x0, e, z], [x1, e, z], 0.1, 0.14); beam(g, [r, e, z], [r, v - 0.2, z], 0.08); }
}

/** What stands on the sidewalk itself and follows the street: tubs with flowers, rings for bicycles, trees in the bed beside the steps, a dark band in the paving. */
function sidewalk(g: Geo): void {
  const y = 0.155; g.use(FJ.sett); g.cap([-679.2, 155.4, -679.2, 158.6, -674.6, 158.6, -674.6, 166, -666.5, 164.2, -661.8, 160.2, -648.7, 160.2, -648.7, 155.4], y);
  for (const [x, z] of FRONT_TUBS) { g.use(FJ.tub); g.box(x, TUB_TOP / 2 + 0.07, z, 1.9, TUB_TOP - 0.14, 0.72); g.box(x, TUB_TOP - 0.02, z, 1.98, 0.08, 0.8, 'Y'); g.use(FJ.soil); g.box(x, TUB_TOP - 0.02, z, 1.86, 0.03, 0.68); }
  g.use(FJ.pipe); for (let i = 0; i < 5; i++) { const x = -667.4 - i * 1.25, z = 153.6; g.tube([[x, y, z - 0.32], [x, y + 0.62, z - 0.32], [x, y + 0.84, z - 0.2], [x, y + 0.9, z], [x, y + 0.84, z + 0.2], [x, y + 0.62, z + 0.32], [x, y, z + 0.32]], 0.026, 7, false); }
  const { x0, x1, z0, z1 } = BED; g.use(FJ.step); for (const [a, b, c, d] of [[x0 - 0.08, z0, x0 + 0.08, z1], [x0, z0 - 0.08, x1, z0 + 0.08], [x0, z1 - 0.08, x1, z1 + 0.08]] as const) g.box((a + c) / 2, 0.29, (b + d) / 2, c - a, 0.36, d - b); g.use(FJ.soil); g.cap([x0, z0, x0, z1, x1, z1, x1, z0], BED.y);
}

const OX = -680, OZ = 186, home = (g: Geo, land = true): Geo => (land ? settle(g, (x, y, z) => fit(x, y, z) - y) : g).transformed(m4.translate(-OX, 0, -OZ));
/** What was built in the measure of the pub's plan, floor at 0.15, put in its place. */
const seated = (g: Geo): Geo => home(g.transformed(m4.mul(m4.translate(PINT.wall[0], F - 0.15, PINT.wall[1]), m4.rotY(-Math.PI / 2))));
let corners = 0;
function shape(hi: boolean, glass: Geo | null): { o: Geo; panes: Geo | null } {
  const g = new Geo(); base(g, hi); canopy(g, glass, hi); north(g, hi); west(g, glass, hi); terrace(g, hi); walk(g, glass, hi); const shell = new Geo(), panes = glass ? new Geo() : null; pubShell(shell, panes, hi, CLEAR, FJ); clean(g); if (hi) corners = g.pos.length;
  const o = home(g).append(seated(clean(shell))); if (glass && panes) { const all = home(glass).append(seated(panes)); return { o: finish(o, hi), panes: all }; } return { o: finish(o, hi), panes: null };
}
function finish(o: Geo, hi: boolean): Geo { if (hi) { const s = new Geo(); sidewalk(s); o.append(home(clean(s), false)); } return o; }
function build(): LandmarkBuild {
  const { o: geo, panes } = shape(true, new Geo());
  const tower = { wall: [176, 165, 147], glass: [50, 54, 57], trim: [150, 141, 125], floorH: 3.8, bayW: 1.5, skin: { win: [1, 1.65] }, seed: 2759 } as const, lights: PropLight[] = [];
  const lamp = (x: number, v: number, z: number, intensity: number, range: number, color: V3 = [1, 0.8, 0.55]): void => void lights.push({ pos: [x - OX, fit(x, v, z), z - OZ], color, intensity, range }); lamp(-676.5, 7.2, 160, 34, 12); lamp(-671, 8.6, 157.4, 30, 12); lamp(-682, 4.6, 166.5, 16, 9); lamp(-678.2, 7.4, 177, 30, 11); lamp(-655, 4.2, 158.8, 18, 9, [1, 0.88, 0.7]); lamp(-676.4, 5.6, 192, 13, 9); lamp(-676.4, 5.6, 200, 13, 9); lamp(-671.6, 5.4, 197.5, 12, 8, [1, 0.62, 0.36]); lamp(-674, 9.6, 222, 26, 13);
  return {
    corners, geo, far: shape(false, null).o, panes: panes!, lights,
    buildings: [rec(TOWER, OVER, TOP, FacadeStyle.ConcreteSlab, { ...tower, wall: [...tower.wall], glass: [...tower.glass], trim: [...tower.trim], skin: { win: [...tower.skin.win] } }), rec(PENT, TOP, 70.5, FacadeStyle.Mechanical, { wall: [158, 149, 133] })],
    pieces: [{ id: 'pint.room', lods: [seated(pub(FJ))], lodDist: [], maxDist: 62, at: [[0, 0, 0, 0]] }, { id: 'pint.patio', lods: [seated(patio(true, FJ)), seated(patio(false, FJ))], lodDist: [26], maxDist: 170, at: [[0, 0, 0, 0]] }],
    solid: [
      ccw([-648.7, 160.2, -661.8, 160.2, -666.5, 164.2, -674.6, 166, -674.6, 158.6, -679.2, 158.6, -679.2, 163.6, -680, 163.6, -680, 168.5, BACK, 168.5, BACK, 186, -680, 186, -680, 210, BACK, 210, BACK, 211.7, -665.5, 222.4, -650.56, 222.4, -650.6, 188, -636.03, 173.5, -636.03, 160.72, -639.77, 157, -648.7, 157]),
      ccw([-672.8, 159.1, -672.1, 158.4, -668.9, 158.4, -668.2, 159.1, -668.2, 162.1, -668.9, 162.8, -672.1, 162.8, -672.8, 162.1]), [STAIR.west - 0.72, 156.6, STAIR.west - 0.72, STAIR.south, BACK, STAIR.south, BACK, 168, -679.2, 163.6, -679.2, 156.6], [-688.4, 156.6, -688.4, 169.8, -686.3, 169.8, -686.3, 156.6],
    ],
    shut: Array.from({ length: 8 }, (_, i) => { const a = PINT.wall[1] + i * 3, y = fit(PINT.wall[0], F, a + 1.5); return [PINT.wall[0], a, PINT.wall[0], a + 3, y, y + 3.4]; }),
    loose: [...[213.5, 220.5, 227.5, 234.2].flatMap((z) => [-679.6, -668.4].map((x) => [x, z, 0.18] as const)), ...FRONT_TUBS.flatMap(([x, z]) => [-0.55, 0.55].map((s) => [x + s, z, 0.42] as const)), ...Array.from({ length: 5 }, (_, i) => [-667.4 - i * 1.25, 153.6, 0.3] as const)],
  };
}
/** The tower stands level above its overhang (tools/data/land.ts): outline, height, where that begins and where it holds in full. */
export const FRONT_JOHN_LEVEL = { ring: TOWER, h: DATUM, low: 13.3, high: 17, top: 80 } as const;

export const frontJohn: LandmarkDef = {
  id: 'front-john', name: '277 Front Street West', blurb: 'The convention centre\'s office tower at John Street, with The Pint and its terrace behind the long glass front.', x: OX, z: OZ, yaw: 0, late: true,
  clear: [[-680.3, 157, -680.3, 222.4, -650.6, 222.4, -650.6, 188.4, -636.1, 173.6, -636.1, 157], [-679.9, 209.8, -679.9, 238.8, -668.2, 238.8, -668.2, 209.8]], bare: [[-688.6, 154.6, -688.6, 212, -676, 212, -676, 166, -648, 160, -648, 154.6]], view: lookFrom(-694, 143, -676, 162), build,
};
