/**
 * Lillian Massey building, Queen's Park at Bloor Street West: George Martell Miller's school of household science, opened in 1913, three storeys of Indiana limestone with giant Ionic columns between
 * heavy corners, a portico of four columns towards Queen's Park and little pediments on both side streets. Outline after OpenStreetMap, heights after the City's survey and photographs
 * (docs/credits/north-museums.md); the court and the back are a guess.
 */
import { Geo, m4, type V2, type V3 } from '../../core/geo.ts';
import { defineMaterial, M } from '../../core/materials.ts';
import { plain } from './campus-modern.ts';
import { CH, facet } from './church-kit.ts';
import { order } from './classic.ts';
import { Face, PROFILE, beam, ccw, clean, doors, lookFrom, rail, rect, reveal, ringRect, sheet, shift, slab, steps, sweep, text } from './kit.ts';
import { classic, lump } from './masonry.ts';
import { GL, L } from './mats.ts';
import type { LandmarkBuild, LandmarkDef } from './types.ts';

const OX = -290, OZ = -2567, STONE = defineMaterial('massey.stone', { color: [0.69, 0.645, 0.555], rough: 0.87, tex: 'limestone' }), WORN = defineMaterial('massey.stone.worn', { color: [0.57, 0.53, 0.45], rough: 0.9, tex: 'limestone' }), WOOD = defineMaterial('massey.frames', { color: [0.42, 0.355, 0.28], rough: 0.6 });
const C = classic({ stone: STONE, worn: WORN, soot: L.stoneDark, frame: WOOD });
/** Heights: top of the base, foot and top of the entablature, top of the attic. */ const FOOT = 1.15, ARCH = 9.2, CORN = 11.55, TOP = 14.9;
/** Street fronts in ring order; the corners in the west are deeper than the wings. */
const W0 = -11.3, W1 = -12.6, N = -27.6, S = 28.7, E = 22, JN = 0.3, P0 = 7.6;
/** Columns of the portico, from its middle. */ const AXES = [-5.5, -2.05, 2.05, 5.5];
const RING = ccw([W0, N, W0, -14.3, W1, -14.3, W1, 15.1, W0, 15.1, W0, S, W0 + P0, S, W0 + P0, S - JN, E - P0, S - JN, E - P0, S, E, S, E, 9, 4, 9, 4, -6.7, E, -6.7, E, N, E - P0, N, E - P0, N + JN, W0 + P0, N + JN, W0 + P0, N]);

interface Pane { u: number; w: number; v0: number; v1: number; hood?: number; frame?: number }
const FLOORS = [[2.05, 4.5], [6.05, 8.35], [12, 13.5]] as const;
/** One window in every storey of `on`, single or in three lights. */
const stackOf = (u: number, on: readonly number[], three = false): Pane[] => on.flatMap((i): Pane[] => { const [v0, v1] = FLOORS[i]!, h = i ? 0 : 0.62, w = i > 1 ? 1.05 : 1.2; return three ? [-1.28, 0, 1.28].map((o) => ({ u: u + o, w: o ? 0.62 : 1.25, v0, v1, frame: 0.12 })) : [{ u, w, v0, v1, hood: h, frame: i > 1 ? 0.12 : 0.2 }]; });
/** A wall with windows; `skip` = more holes, left to the caller. */
function walls(g: Geo, hi: boolean, f: Face, v0: number, v1: number, ps: readonly Pane[], skip: readonly V2[][] = [], u0 = 0, u1 = f.len): void {
  g.use(STONE); sheet(g, f, rect(u0, v0, u1, v1), hi ? [...ps.map((p) => rect(p.u - p.w / 2, p.v0, p.u + p.w / 2, p.v1)), ...skip] : [...skip]); for (const p of ps) C.sash(g, f, p.u, p.w, p.v0, p.v1, hi, { hood: hi ? p.hood ?? 0 : 0, frame: p.frame ?? 0.2, panes: [p.w > 1.1 ? 2 : 1, 1], depth: 0.3, seed: p.u * 3.1 + f.o[0] + f.o[2] * 1.7, sill: p.frame !== 0.12 || p.v0 > 11 });
}
/** Sill and hood that hold a window of three lights together. */
function triple(g: Geo, hi: boolean, f: Face, u: number, on: readonly number[]): void { if (hi) for (const i of on) { const [v0, v1] = FLOORS[i]!; g.use(STONE); slab(g, f, u - 1.85, v0 - 0.18, u + 1.85, v0, 0, 0.17); if (i === 0) { slab(g, f, u - 1.75, v1 + 0.12, u + 1.75, v1 + 0.45, 0, 0.09, 'tb'); g.use(WORN); slab(g, f, u - 1.95, v1 + 0.45, u + 1.95, v1 + 0.66, 0, 0.32); } if (i === 1) for (const s of [-1.6, 1.6]) slab(g, f, u + s - 0.12, v0 - 0.42, u + s + 0.12, v0 - 0.18, 0, 0.13); } }

/** Prototype of the giant order; its scrolls show towards the panel's viewer. */
const giant = (hi: boolean, r: number, y0: number, y1: number): Geo => { const g = new Geo(); g.use(STONE); if (hi) return order(g, 0, 0, y0, y1, r, { cap: 'ionic', axis: 'z', flutes: 0, taper: 0.86 }); g.cylinder([0, y0, 0], [0, y1 - 0.5, 0], r, r * 0.86, 6, false); g.box(0, y1 - 0.27, 0, r * 2.5, 0.54, r * 2.1, 'y'); return g; };
const stand = (g: Geo, proto: Geo, f: Face, u: number, d: number): void => { const p = f.p(u, 0, d); g.append(proto, m4.trs(p, Math.atan2(f.nx, f.nz))); };
/** Row of n windows set back behind n - 1 columns, between u0 and u1. */
function colonnade(g: Geo, hi: boolean, f: Face, u0: number, u1: number, n: number, col: Geo, door = -1): void {
  const D = 1.15, w = (u1 - u0) / n, b = f.sub(0, f.len, 0, -D), at = Array.from({ length: n }, (_, i) => u0 + (i + 0.5) * w); walls(g, hi, b, FOOT, ARCH, at.flatMap((u, i) => stackOf(u, i === door ? [1] : [0, 1])), door < 0 ? [] : [rect(at[door]! - 0.95, FOOT, at[door]! + 0.95, 4.5)], u0, u1);
  g.use(STONE); reveal(g, f, rect(u0, FOOT, u1, ARCH), 0, -D); for (let i = 1; i < n; i++) stand(g, col, f, u0 + i * w, -0.56);
  if (door >= 0) { const q = b.sub(0, b.len, 0, -0.3), u = at[door]!; g.use(STONE); reveal(g, b, rect(u - 0.95, FOOT, u + 0.95, 4.5), 0, -0.3); doors(g, q.sub(0, q.len, FOOT), u - 0.95, u + 0.95, 3.35, 2, { frame: L.frameDark, glass: GL.lobby, pull: L.brass, transom: 0.9, lite: true }); g.use(WORN); slab(g, b, u - 1.35, 4.62, u + 1.35, 4.9, 0, 0.36); g.use(STONE); steps(g, f, u - 1.7, u + 1.7, 0, 7, FOOT / 7, 0.3, 0.16); g.quad(f.p(u - 1.7, FOOT, 0.16), f.p(u + 1.7, FOOT, 0.16), f.p(u + 1.7, FOOT, -0.05), f.p(u - 1.7, FOOT, -0.05)); if (hi) for (const s of [-1.75, 1.75]) rail(g, [f.p(u + s, FOOT, 0.2), f.p(u + s, 0.05, 2.3)], 0.95, { metal: M.paintBlack, bars: 1, every: 1.1 }); }
}
/** Pediment on the main cornice, d in front of the wall, with a roof running back to it. */
function pediment(g: Geo, hi: boolean, f: Face, u0: number, u1: number, v: number, rise: number, d0: number, d: number, roof: number): void {
  const m = (u0 + u1) / 2, k = rise / (m - u0); g.use(STONE); g.face3(f.p(u0 + 0.3, v, d - 0.3), f.p(u1 - 0.3, v, d - 0.3), f.p(m, v + rise - 0.3 * k, d - 0.3)); g.use(roof); for (const s of [-1, 1]) { const e = m + s * (m - u0); facet(g, null, f.p(e, v + 0.3, d0), f.p(e, v + 0.3, d), f.p(m, v + rise + 0.3, d), f.p(m, v + rise + 0.3, d0)); }
  g.use(WORN); for (const s of [-1, 1]) { const e = m + s * (m - u0), P = (u: number, h: number, z: number): V3 => f.p(u, h, z), a = [P(e, v, d), P(m, v + rise, d), P(m, v + rise + 0.28, d), P(e, v + 0.28, d)] as const; if (s < 0) g.quad(...a); else g.quad(a[1], a[0], a[3], a[2]); const lo = [P(e, v, d - 0.32), P(m, v + rise, d - 0.32)] as const; facet(g, P(m, 100, d), lo[0], lo[1], a[1], a[0]); if (hi) { const t = f.p(e - s * 0.45, v + 0.45 * k - 0.24, d - 0.2), q = f.p(m, v + rise - 0.24, d - 0.2); beam(g, t, q, 0.2, 0.16, [0, 1, 0], false); } }
}

function west(g: Geo, hi: boolean, f: Record<'nw' | 'c' | 'sw', Face>, col: Geo): void {
  for (const [q, u0, u1, n] of [[f.nw, 1.75, f.nw.len - 0.4, 4], [f.sw, 0.4, f.sw.len - 1.75, 4]] as const) { const w = (u1 - u0) / n; walls(g, hi, q, 0, TOP, Array.from({ length: n }, (_, i) => stackOf(u0 + (i + 0.5) * w, [2])).flat(), [rect(u0, FOOT, u1, ARCH)]); colonnade(g, hi, q, u0, u1, n, col); }
  // the middle: windows of three lights on both sides of the portico, three axes behind its columns
  const c = f.c, m = c.len / 2, side = [3.9, c.len - 3.9], three = [m - 3.75, m, m + 3.75]; walls(g, hi, c, 0, TOP, [...side.flatMap((u) => stackOf(u, [0, 1, 2], true)), ...three.flatMap((u, i) => stackOf(u, i === 1 ? [1] : [0, 1]))], [rect(m - 1.05, FOOT, m + 1.05, 4.9)]); for (const u of side) triple(g, hi, c, u, [0, 1, 2]);
  if (hi) { g.use(STONE); for (const u of [0.75, 7.15, c.len - 7.15, c.len - 0.75]) { slab(g, c, u - 0.6, FOOT, u + 0.6, ARCH - 0.32, 0, 0.12, 'tb'); slab(g, c, u - 0.7, ARCH - 0.32, u + 0.7, ARCH, 0, 0.2); } }
  // door
  const b = c.sub(0, c.len, 0, -0.4); g.use(STONE); reveal(g, c, rect(m - 1.05, FOOT, m + 1.05, 4.9), 0, -0.4); g.use(CH.pine); plain(g, b, FOOT, 4, m - 1.05, m + 1.05); g.use(GL.warm); plain(g, b, 4, 4.9, m - 1.05, m + 1.05); if (hi) { g.use(CH.oak); for (const s of [-1, 1]) for (const [y0, y1] of [[1.4, 2.2], [2.35, 3.75]] as const) slab(g, b, m + s * 0.52 - 0.36, y0, m + s * 0.52 + 0.36, y1, 0, 0.035); slab(g, b, m - 1.05, 3.95, m + 1.05, 4.08, 0, 0.1, 'lr'); g.use(STONE); for (const s of [-1, 1]) { slab(g, c, m + s * 1.3 - 0.22, FOOT, m + s * 1.3 + 0.22, 5.1, 0, 0.12, 'b'); slab(g, c, m + s * 1.3 - 0.16, 4.75, m + s * 1.3 + 0.16, 5.25, 0.12, 0.4); } g.use(WORN); slab(g, c, m - 1.85, 5.25, m + 1.85, 5.5, 0, 0.55); }
  // portico: floor, steps between blocks, four columns, architrave with the name of the school, pediment
  const X = 2.95, H = 10.75, w = 12.2, a = m - w / 2, e = m + w / 2, at = AXES.map((k) => m + k), big = giant(hi, 0.64, FOOT + 0.05, H), Q = c.sub(0, c.len, 0, 0); g.use(STONE); slab(g, Q, a, 0, e, FOOT, 0, X - 0.95, 'b'); for (const u of at) { slab(g, Q, u - 0.95, 0, u + 0.95, FOOT + 0.05, X - 0.98, X + 0.45, 'b'); stand(g, big, Q, u, X - 0.55); } steps(g, Q, at[1]! + 0.95, at[2]! - 0.95, 0, 7, FOOT / 7, 0.32, X - 0.95, false); for (const [i, j] of [[0, 1], [2, 3]] as const) slab(g, Q, at[i]! + 0.95, 0, at[j]! - 0.95, FOOT, X - 0.95, X - 0.6, 'lrb');
  g.use(STONE); const z = X + 0.05, pth = [c.p(a, 0, 0), c.p(a, 0, z), c.p(e, 0, z), c.p(e, 0, 0)].flatMap((p) => [p[0], p[2]]); sweep(g, pth, false, hi ? [[0, 0], [0, 0.22], [0.06, 0.22], [0.06, 0.5], [0.13, 0.55], [0.02, 0.62], [0.02, 1.2], [0.2, 1.3], [0.55, 1.38], [0.55, 1.6], [0.66, 1.72], [0, 1.74]] : [[0, 0], [0.02, 1.25], [0.6, 1.4], [0.6, 1.74], [0, 1.74]], H, false); const s0 = c.p(a, H, z), s1 = c.p(e, H, z), s2 = c.p(e, H, 0), s3 = c.p(a, H, 0); facet(g, [s0[0], 100, s0[2]], s0, s1, s2, s3);
  pediment(g, hi, c, a - 0.66, e + 0.66, H + 1.74, 2.75, -0.05, z + 0.66, M.copper); if (!hi) return; g.use(L.stoneDark); text(g, c, 'Department of Household Science', m, H + 0.72, 0.36, { center: true, d: z + 0.045, weight: 0.12, track: 0.24 });
  { const q = c.sub(0, c.len, 0, z + 0.36), v = H + 2; g.use(STONE); lump(g, q, m, v + 1.15, 0, 0.36, 0.5, 0.16, 8); lump(g, q, m, v + 1.72, 0, 0.2, 0.2, 0.12, 6); for (const s of [-1, 1]) { lump(g, q, m + s * 0.75, v + 0.6, 0, 0.42, 0.13, 0.1, 6); lump(g, q, m + s * 1.35, v + 0.5, 0, 0.3, 0.1, 0.08, 6); } }
  for (const s of [-1, 1]) rail(g, [c.p(m + s * 0.98, FOOT, X - 0.9), c.p(m + s * 0.98, 0.05, X + 1.35)], 0.95, { metal: L.alu, bars: 0, every: 1.1 });
  // the ramp for wheelchairs goes down in front of the south half
  const r0 = e + 0.02, r1 = e + 17, d0 = 0.24, d1 = 1.66; g.use(M.concrete); const T = (u: number, d: number): V3 => c.p(u, FOOT * (1 - (u - r0) / (r1 - r0)), d), G = (u: number, d: number): V3 => c.p(u, 0, d); g.quad(T(r0, d1), T(r1, d1), T(r1, d0), T(r0, d0)); g.face3(G(r0, d1), G(r1, d1), T(r0, d1)); g.face3(G(r1, d0), G(r0, d0), T(r0, d0)); g.quad(G(r0, d0), G(r0, d1), T(r0, d1), T(r0, d0)); for (const d of [d0 + 0.06, d1 - 0.06]) rail(g, [T(r0, d), T(r1 - 0.2, d)], 1, { metal: L.steelWhite, bars: 2, every: 1.6, r: 0.022 });
}
/** A side street: corners with a pediment and windows of three lights, five axes with four columns between them. */
function flank(g: Geo, hi: boolean, [a, m, b]: readonly [Face, Face, Face], col: Geo, door: number): void {
  for (const q of [a, b]) { const u = q.len / 2; walls(g, hi, q, 0, TOP, stackOf(u, [0, 1], true)); triple(g, hi, q, u, [0, 1]); if (hi) { g.use(STONE); for (const c of [0.7, q.len - 0.7]) { slab(g, q, c - 0.58, FOOT, c + 0.58, ARCH - 0.32, 0, 0.12, 'tb'); slab(g, q, c - 0.68, ARCH - 0.32, c + 0.68, ARCH, 0, 0.2); } } pediment(g, hi, q, 0.05, q.len - 0.05, CORN - 0.02, 1.75, 0, 0.72, WORN); }
  const w = m.len / 5; walls(g, hi, m, 0, TOP, Array.from({ length: 5 }, (_, i) => stackOf((i + 0.5) * w, [2])).flat(), [rect(0.05, FOOT, m.len - 0.05, ARCH)]); colonnade(g, hi, m, 0.05, m.len - 0.05, 5, col, door);
}
function back(g: Geo, hi: boolean, fs: Face[]): void { for (const f of fs) { const n = Math.max(1, Math.round(f.len / 3.9)); walls(g, hi, f, 0, TOP, f.len < 5 ? [] : Array.from({ length: n }, (_, i) => stackOf(((i + 0.5) * f.len) / n, [0, 1, 2]).map((p) => ({ ...p, hood: 0, frame: 0 }))).flat()); } }

function model(hi: boolean): Geo {
  const g = new Geo(), F = Face.ring(RING), of = (x: number, z: number): Face => F.find((f) => Math.abs(f.o[0] - x) < 0.01 && Math.abs(f.o[2] - z) < 0.01)!, col = giant(hi, 0.56, FOOT, ARCH);
  west(g, hi, { nw: of(W0, N), c: of(W1, -14.3), sw: of(W0, 15.1) }, col); flank(g, hi, [of(W0, S), of(W0 + P0, S - JN), of(E - P0, S)], col, -1); flank(g, hi, [of(E, N), of(E - P0, N + JN), of(W0 + P0, N)], col, 2);
  back(g, hi, [of(E, S), of(E, 9), of(4, 9), of(4, -6.7), of(E, -6.7)]); g.use(STONE); for (const f of F) if (f.len < 2) plain(g, f, 0, TOP);
  // base, entablature and cornices run round the whole house
  const front = ccw([...RING]), run = (p: V2[], y: number, mat: number): void => { g.use(mat); sweep(g, front, true, p, y); }; run(hi ? [[0.16, 0], [0.16, FOOT - 0.14], [0.05, FOOT], [0, FOOT]] : [[0.16, 0], [0, FOOT]], 0, STONE); if (hi) { run([[0, 0], [0.05, 0], [0.05, 0.3], [0.1, 0.3], [0.1, 0.6], [0.18, 0.7], [0, 0.72]], ARCH, STONE); run(PROFILE.cornice(0.72, 0.8), CORN - 0.8, WORN); run(PROFILE.cornice(0.45, 0.55), TOP - 0.55, WORN); } else { run([[0, 0], [0.7, 0.35], [0.7, 0.7], [0, 0.75]], CORN - 0.75, WORN); run([[0, 0], [0.42, 0.25], [0.42, 0.5], [0, 0.55]], TOP - 0.55, WORN); }
  g.use(M.concrete); g.cap(front, TOP - 0.02); const up = (r: number[], y0: number, y1: number): void => { g.use(STONE); g.extrude(r, y0, y1, { topMat: M.concrete }); g.use(WORN); sweep(g, r, true, hi ? PROFILE.cornice(0.38, 0.45) : [[0, 0], [0.36, 0.2], [0.36, 0.45], [0, 0.46]], y1 - 0.45); }; up(ringRect(W1 - 0.02, -14.32, -4, 15.12), TOP - 0.6, TOP + 0.55); up(ringRect(W1 - 0.3, -6.7, -5, 7.5), CORN + 0.1, TOP + 1.1); return clean(g);
}

export const lillianMassey: LandmarkDef = {
  id: 'lillian-massey', name: 'Lillian Massey Building', blurb: 'Built in 1913 as the university’s school of household science, a gift of Lillian Massey Treble. For two decades people came here for clothes: a fashion shop had the ground floor.', x: OX, z: OZ, yaw: 0,
  clear: [[-306, -2595.2, -306, -2537.7, -267.6, -2537.8, -267.6, -2558.4, -285.2, -2558.4, -285.2, -2573.3, -267.5, -2573.3, -267.5, -2595.2]], view: lookFrom(-332, -2585, -304, -2567),
  build(): LandmarkBuild { const m = 0.4; return { geo: model(true), far: model(false), solid: [shift(RING, OX, OZ), ...AXES.map((k) => { const z = m + k; return shift(ringRect(W1 - 3.4, z - 0.95, W1 - 1.97, z + 0.95), OX, OZ); })], lights: [{ pos: [W1 - 1.6, 8.6, m], color: [1, 0.82, 0.58], intensity: 14, range: 14 }, { pos: [E / 4, 4.4, N - 1.2], color: [1, 0.85, 0.62], intensity: 8, range: 9 }] }; },
};
