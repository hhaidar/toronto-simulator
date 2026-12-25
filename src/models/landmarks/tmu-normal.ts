/**
 * What is left of the Toronto Normal School of 1851, the first college for teachers in the province: the middle of its front, by Cumberland and Ridout,
 * kept as a gate in the Quad when Kerr Hall took the place of the school. Limestone with four giant pilasters towards the clock tower; on the lawn side three deep
 * bays of brick, seen through its windows is the sky; a glazed porch leads down to the gymnasium under the lawn. After photographs (docs/credits/landmarks.md).
 */
import { Geo, type V2 } from '../../core/geo.ts';
import { defineMaterial, Emit } from '../../core/materials.ts';
import { beam, boss, circle, clean, type Face, lookFrom, PROFILE, rect, reveal, sheet, slab, steps, sweep, text } from './kit.ts';
import { GL, L } from './mats.ts';
import { leaves, site } from './tmu-kit.ts';
import type { LandmarkDef, PropLight } from './types.ts';

const X0 = 497, X1 = 512.3, ZS = -1170.4, ZN = -1174.55, OX = 504.65, OZ = -1172.5, { P, F, R } = site(OX, OZ), WIDE = X1 - X0;
const STONE = defineMaterial('lm.nsch.stone', { color: [0.7, 0.665, 0.58], rough: 0.9, tex: 'limestone' }), WORN = defineMaterial('lm.nsch.worn', { color: [0.5, 0.45, 0.365], rough: 0.95, tex: 'limestone' }), BRICK = defineMaterial('lm.nsch.brick', { color: [0.4, 0.305, 0.25], rough: 0.92, tex: 'brick_dark' });
const IRON = defineMaterial('lm.nsch.iron', { color: [0.04, 0.045, 0.045], rough: 0.5, metal: 0.4 }), GLOBE = defineMaterial('lm.nsch.globe', { color: [0.93, 0.93, 0.9], rough: 0.3, noSnow: true, emissive: [1, 0.94, 0.84], emit: 6, channel: Emit.Night }), PLATE = defineMaterial('lm.nsch.plate', { color: [0.12, 0.1, 0.08], rough: 0.4, metal: 0.6 });
/** Bays of the front, floor of the door, windows (half width, sill, top), top of the whole. */
const BAY = [3.0, 7.65, 12.3] as const, SILL = 1.35, UP: readonly [number, number, number] = [0.88, 6.7, 9.4], LOW: readonly [number, number, number] = [0.75, 2.2, 4.55], DOOR = 1.05, TOP = 13.4, PIL = [0.72, 5.325, 9.975, 14.58] as const;
const hole = (m: number, [w, a, b]: readonly [number, number, number]): V2[] => rect(m - w, a, m + w, b), door = rect(7.65 - DOOR, SILL, 7.65 + DOOR, 5.0);

/** Scroll that holds up a window or a door: q = which way it curls. */
const scroll = (u: number, v: number, w: number, h: number, q: number): V2[] => { const p: V2[] = ([[0, 0], [1, 0.02], [1.12, 0.12], [1.02, 0.24], [0.72, 0.3], [0.5, 0.4], [0.42, 0.62], [0.56, 0.78], [0.62, 0.9], [0.48, 1], [0.15, 1], [0, 0.94]] as V2[]).map(([a, b]) => [u + q * a * w, v + b * h]); return q > 0 ? p : p.reverse(); };

function front(g: Geo, hi: boolean, f: Face): void {
  const holes = [hole(BAY[0], UP), hole(BAY[1], UP), hole(BAY[2], UP), hole(BAY[0], LOW), hole(BAY[2], LOW), door]; g.use(STONE); sheet(g, f, rect(0, 0.05, WIDE, TOP - 0.05), holes); for (const q of holes) reveal(g, f, q, 0, -0.55); g.use(BRICK); for (const q of holes.slice(0, 5)) reveal(g, f, q, -0.55, -1.25);
  if (!hi) { g.use(STONE); for (const u of PIL) slab(g, f, u - 0.68, 0.05, u + 0.68, 11, 0, 0.3, 'tb'); slab(g, f, -0.3, 11, WIDE + 0.3, 12.2, 0, 0.32, 't'); slab(g, f, -0.7, 12.2, WIDE + 0.7, TOP, 0, 0.75); return; }
  // plinth, belt over the ground floor
  g.use(STONE); for (const [a, b] of [[1.37, 4.675], [10.625, 13.93]] as const) { slab(g, f, a, 0.05, b, 1.2, 0, 0.14, 'lrb'); slab(g, f, a, 1.2, b, 1.32, 0, 0.1, 'lrb'); slab(g, f, a, 5.05, b, 5.25, 0, 0.09, 'lr'); slab(g, f, a, 5.5, b, 5.72, 0, 0.2, 'lr'); slab(g, f, a, 5.72, b, 5.82, 0, 0.26, 'lr'); g.use(WORN); for (let u = a + 0.12; u < b - 0.1; u += 0.27) slab(g, f, u, 5.32, u + 0.14, 5.5, 0, 0.12, 't'); g.use(STONE); }
  // courses with open joints beside the lower windows
  for (const m of [BAY[0], BAY[2]]) for (const [a, b] of m < 8 ? [[1.42, m - 0.98], [m + 0.98, 4.625]] as const : [[10.675, m - 0.98], [m + 0.98, 13.88]] as const) for (let i = 0; i < 9; i++) { const v = 1.36 + i * 0.41; if (v + 0.38 < 5.05) slab(g, f, a, v, b, v + 0.375, 0, 0.045); }
  // upper windows: frame, gable on brackets, balusters under the outer ones, scrolls beside the middle one
  for (const [i, m] of BAY.entries()) {
    const [w, a, b] = UP; boss(g, f, rect(m - w - 0.2, a, m + w + 0.2, b + 0.2), 0, 0.09, [hole(m, UP)]); slab(g, f, m - w - 0.34, b + 0.42, m + w + 0.34, b + 0.6, 0, 0.3); boss(g, f, [[m - w - 0.34, b + 0.6], [m + w + 0.34, b + 0.6], [m, b + 1.18]], 0, 0.1); for (const q of [-1, 1]) { const A: V2 = [m + q * (w + 0.42), b + 0.62], B: V2 = [m, b + 1.24]; beam(g, f.p(A[0], A[1], 0.16), f.p(B[0], B[1], 0.16), 0.34, 0.12, [0, 1, 0]); slab(g, f, m + q * (w + 0.12) - 0.09, b + 0.2, m + q * (w + 0.12) + 0.09, b + 0.42, 0.09, 0.2, 't'); }
    if (i === 1) { for (const q of [-1, 1]) { const s = scroll(m + q * (w + 0.21), a + 0.02, 0.52, 1.55, q); boss(g, f, s, 0, 0.14); boss(g, f, circle(m + q * (w + 0.56), a + 0.26, 0.17, 10), 0.14, 0.18); } slab(g, f, 5.98, 5.82, 9.32, a - 0.001, 0, 0.12, 'lr'); continue; }
    const [c, d] = m < 8 ? [1.37, 4.675] : [10.625, 13.93]; slab(g, f, c, a - 0.16, d, a - 0.001, 0, 0.2, 'lr'); slab(g, f, c, 5.822, d, 5.95, 0, 0.16, 'lr'); for (const [p, q] of [[c, m - w], [m + w, d]] as const) slab(g, f, p, 5.95, q, a - 0.16, 0, 0.13, 'lrtb'); g.use(WORN); for (let k = 0; k < 7; k++) { const u = m - w + 0.12 + k * 0.253; slab(g, f, u - 0.045, 5.95, u + 0.045, a - 0.16, 0, 0.09, 'tb'); slab(g, f, u - 0.075, 6.1, u + 0.075, 6.32, 0.02, 0.12); } g.use(STONE);
  }
  // the door between fluted posts with brackets
  { const w = DOOR; boss(g, f, rect(7.65 - w - 0.32, SILL - 0.25, 7.65 + w + 0.32, 5.28), 0, 0.12, [door]); for (const q of [-1, 1]) { const u = 7.65 + q * (w + 0.5); slab(g, f, u - 0.13, SILL - 0.25, u + 0.13, 4.2, 0, 0.16, 'b'); boss(g, f, scroll(u - q * 0.13, 4.2, 0.24, 1.05, q), 0, 0.24); boss(g, f, circle(u, 5.44, 0.12, 8), 0.12, 0.17); } slab(g, f, 6.05, 5.28, 9.25, 5.6, 0, 0.12, 'lr'); slab(g, f, 5.98, 5.6, 9.32, 5.82, 0, 0.34); g.use(WORN); for (let u = 6.2; u < 9.1; u += 0.27) slab(g, f, u, 5.42, u + 0.14, 5.6, 0.12, 0.24, 't'); }
  // pilasters
  g.use(STONE); for (const u of PIL) { slab(g, f, u - 0.76, 0.05, u + 0.76, 1.2, 0, 0.4, 'b'); slab(g, f, u - 0.72, 1.2, u + 0.72, 1.36, 0, 0.35, 'b'); slab(g, f, u - 0.66, 1.36, u + 0.66, 10.25, 0, 0.3, 'tb'); slab(g, f, u - 0.7, 10.25, u + 0.7, 10.33, 0, 0.35); slab(g, f, u - 0.66, 10.33, u + 0.66, 10.62, 0, 0.3, 'tb'); slab(g, f, u - 0.74, 10.62, u + 0.74, 10.76, 0, 0.4); slab(g, f, u - 0.84, 10.76, u + 0.84, 11, 0, 0.5, 't'); for (const k of [-0.42, 0, 0.42]) boss(g, f, circle(u + k, 10.475, 0.1, 6), 0.3, 0.345); }
  // entablature round three sides: beam, frieze of three-part blocks with shields and lamps between them, cornice
  const path = R(X0, ZS - 1.25, X0, ZS, X1, ZS, X1, ZS - 1.25); sweep(g, path, false, [[0, 11], [0.3, 11], [0.3, 11.2], [0.36, 11.2], [0.36, 11.42], [0.42, 11.42], [0.42, 11.5], [0.3, 11.5], [0.3, 12.3], [0.4, 12.34], [0.4, 12.42], [0, 12.42]]); sweep(g, path, false, PROFILE.cornice(0.95, TOP - 12.42), 12.42);
  for (let i = 0; i < 11; i++) { const u = WIDE / 2 + (i - 5) * 1.44; g.use(STONE); for (const k of [-0.2, 0, 0.2]) slab(g, f, u + k - 0.075, 11.5, u + k + 0.075, 12.3, 0.3, 0.37, 'tb'); slab(g, f, u - 0.3, 11.31, u + 0.3, 11.42, 0.36, 0.41, 't'); if (i === 10) continue; const c = u + 0.72, y = 11.9; if (i % 2) { boss(g, f, [[c - 0.3, y - 0.02], [c - 0.18, y - 0.2], [c + 0.18, y - 0.2], [c + 0.34, y + 0.04], [c + 0.1, y + 0.02]], 0.3, 0.38); boss(g, f, [[c - 0.12, y + 0.05], [c + 0.1, y + 0.06], [c + 0.14, y + 0.2], [c - 0.02, y + 0.33], [c - 0.16, y + 0.18]], 0.3, 0.36); slab(g, f, c - 0.1, y - 0.29, c + 0.1, y - 0.2, 0.3, 0.37); } else for (const [r, d0, d1] of [[0.33, 0.3, 0.35], [0.22, 0.35, 0.39], [0.11, 0.39, 0.44]] as const) boss(g, f, circle(c, y, r, 14), d0, d1); }
  g.use(WORN); for (let u = 0.06; u < WIDE - 0.1; u += 0.32) slab(g, f, u, 12.44, u + 0.17, 12.58, 0.1, 0.5, 't');
  // tablets beside the door, name of the gymnasium
  g.use(PLATE); for (const u of [5.33, 9.97]) slab(g, f, u - 0.45, 2.45, u + 0.45, 3.35, 0.3, 0.33);
}

function build(hi: boolean): Geo {
  const g = new Geo(), f = F(X0, ZS, X1, ZS), n = F(X1, ZN, X0, ZN), deep = -(ZS - ZN - 1.25), bays = BAY.map((m, i) => ({ c: [11.94, 7.65, 3.36][i]!, m: WIDE - m })); front(g, hi, f);
  // lawn side: three deep bays of brick, holes right through
  const open = bays.map(({ c }) => rect(c - 1.5, 0.05, c + 1.5, 9.9)); g.use(BRICK); sheet(g, n, rect(0, 0.05, WIDE, TOP - 0.35), open); for (const q of open) reveal(g, n, q, 0, deep);
  for (const [i, { c, m }] of bays.entries()) sheet(g, n, rect(c - 1.5, 0.05, c + 1.5, 9.9), i === 1 ? [hole(m, UP)] : [hole(m, UP), hole(m, LOW)], deep);
  for (const [a, b, e] of [[ZN, ZS - 1.25, BRICK], [ZS - 1.25, ZS, STONE]] as const) { g.use(e); sheet(g, F(X0, a, X0, b), rect(0, 0.05, b - a, TOP - 0.2)); sheet(g, F(X1, b, X1, a), rect(0, 0.05, b - a, TOP - 0.2)); }
  g.use(hi ? PLATE : L.slateRoof); g.cap(R(X0, ZN, X0, ZS, X1, ZS, X1, ZN), TOP - 0.2); if (hi) { slab(g, n, -0.06, TOP - 0.36, WIDE + 0.06, TOP - 0.14, -0.01, 0.08); g.use(STONE); for (const { c } of bays) { const w = c === 7.65 ? 1.35 : 0.62; slab(g, n, c - w, 10.4, c + w, 11, 0, 0.05); slab(g, n, c - w + 0.09, 10.49, c + w - 0.09, 10.91, 0.05, 0.08); } for (const i of [0, 2]) { const { m } = bays[i]!; slab(g, n, m - 0.6, 5.35, m + 0.6, 5.95, deep, deep + 0.05); } }
  // glazed porch with a gable
  const px0 = 502.6, px1 = 506.7, z0 = -1186.4, z1 = ZN - deep, eave = 2.95, peak = 5.1, mid = (px0 + px1) / 2, W = F(px0, z0, px0, z1), E = F(px1, z1, px1, z0), N = F(px1, z0, px0, z0), D = z1 - z0, wide = px1 - px0; g.use(hi ? GL.lobby : GL.warm);
  for (const s of [W, E]) sheet(g, s, rect(0, 0.6, D, eave)); sheet(g, N, [[0, 0.6], [wide, 0.6], [wide, eave], [wide / 2, peak], [0, eave]]); g.use(hi ? GL.clear : GL.cool); for (const [a, b] of [[px0, 1], [px1, -1]] as const) { const p = [P(a, eave, z0), P(a, eave, z1), P(mid, peak, z1), P(mid, peak, z0)] as const; if (b > 0) g.quad(p[0], p[1], p[2], p[3]); else g.quad(p[3], p[2], p[1], p[0]); }
  g.use(STONE); for (const s of [W, E, N]) slab(g, s, 0, 0.05, s.len, 0.6, -0.1, 0.1, 'b'); if (!hi) return clean(g);
  g.use(L.frameWhite); const ribs = 8; for (const s of [W, E]) { for (let i = 0; i <= ribs; i++) { const u = (D * i) / ribs; slab(g, s, Math.max(0, u - 0.035), 0.6, Math.min(D, u + 0.035), eave, 0, 0.06, 'tb'); } slab(g, s, 0, 1.75, D, 1.81, 0, 0.05, 'lr'); slab(g, s, 0, eave - 0.08, D, eave + 0.05, 0, 0.1); }
  for (let i = 0; i <= ribs; i++) { const z = z0 + 0.03 + ((D - 0.06) * i) / ribs; for (const x of [px0, px1]) beam(g, P(x, eave + 0.03, z), P(mid, peak + 0.03, z), 0.07, 0.07, [0, 1, 0], false); } beam(g, P(mid, peak + 0.03, z0 - 0.05), P(mid, peak + 0.03, z1), 0.1, 0.1); for (const x of [px0, px1]) beam(g, P(x, eave, z0 - 0.04), P(mid, peak, z0 - 0.04), 0.1, 0.14); for (const u of [0.05, 1.03, 2.05, 3.07, 4.05]) slab(g, N, u - 0.035, 0.6, u + 0.035, Math.min(peak, eave + (1 - Math.abs(u - 2.05) / 2.05) * (peak - eave)), 0, 0.06, 'tb'); slab(g, N, 0, 1.75, wide, 1.81, 0, 0.05, 'lr'); slab(g, N, 0, eave - 0.05, wide, eave + 0.05, 0, 0.08);
  // low wall along the lawn, where people sit; lamps under the bays
  g.use(WORN); for (const [a, b] of [[496.2, px0 - 0.12], [px1 + 0.12, 512.68]] as const) g.extrude(R(a, z0 - 0.35, a, z0 + 0.2, b, z0 + 0.2, b, z0 - 0.35), 0.05, 0.72, { top: true, bottom: false }); for (const [a, b] of [[496.2, 496.75], [512.13, 512.68]] as const) g.extrude(R(a, z0 + 0.2, a, ZN + 0.4, b, ZN + 0.4, b, z0 + 0.2), 0.05, 0.72, { top: true, bottom: false }); g.use(IRON); for (const u of [1.05, WIDE - 1.05]) slab(g, n, u - 0.11, 3.9, u + 0.11, 4.15, 0, 0.18); g.use(GLOBE); for (const u of [1.05, WIDE - 1.05]) g.quad(n.p(u - 0.09, 3.895, 0.03), n.p(u + 0.09, 3.895, 0.03), n.p(u + 0.09, 3.895, 0.17), n.p(u - 0.09, 3.895, 0.17));
  // edging of the beds in front
  g.use(WORN); for (const [ax, az, bx, bz] of [[494.62, -1181, 494.1, -1167], [494.05, -1167, 503.2, -1166.66], [506, -1166.52, 512.1, -1166.3], [512.02, -1166.3, 512.28, -1170.2]] as const) beam(g, P(ax, 0.2, az), P(bx, 0.2, bz), 0.16, 0.14);
  // seven steps, stone cheeks with a globe on an iron post, rails; glass doors deep in the wall
  g.use(WORN); steps(g, f, 6.35, 8.95, 0.15, 7, (SILL - 0.156) / 7, 0.31); g.use(STONE); for (const u of [5.95, 9.35]) { slab(g, f, u - 0.4, 0.05, u + 0.4, 1.15, 0.36, 2.05, 'b'); slab(g, f, u - 0.46, 1.15, u + 0.46, 1.3, 0.36, 2.12, 'b'); }
  for (const u of [5.95, 9.35]) { const p = f.p(u, 0, 1.5); g.use(IRON); g.lathe(p[0], p[2], [[0.16, 1.3], [0.16, 1.36], [0.07, 1.42], [0.05, 1.6], [0.045, 2.5], [0.08, 2.56], [0.03, 2.62]], 8); g.use(GLOBE); g.lathe(p[0], p[2], [[0.05, 2.6], [0.14, 2.65], [0.2, 2.78], [0.2, 2.86], [0.14, 2.99], [0, 3.05]], 12); g.use(IRON); const a = u < 7 ? 6.45 : 8.85; beam(g, f.p(a, SILL + 0.9, 0.3), f.p(a, 1.15, 2.2), 0.045, 0.045); for (const [d, v] of [[0.35, SILL], [1.25, 0.66], [2.15, 0.16]] as const) beam(g, f.p(a, v, d), f.p(a, SILL + 0.9 - ((d - 0.3) / 1.9) * 1.1, d), 0.03, 0.03, [1, 0, 0]); }
  g.use(GL.lobby); sheet(g, f, door, [], -0.55); leaves(g, f.sub(0, f.len, SILL, -0.54), 7.65 - DOOR, 7.65 + DOOR, 2.3, 2, L.frameDark, L.alu); g.use(L.frameDark); slab(g, f, 7.65 - DOOR, SILL + 2.98, 7.65 + DOOR, SILL + 3.05, -0.54, -0.48, 'lr'); slab(g, f, 7.62, SILL + 2.3, 7.68, 5, -0.54, -0.49, 'tb');
  // the name on the porch
  text(g, N, 'RECREATION & ATHLETICS CENTRE', wide / 2, 2.72, 0.15, { weight: 0.1, face: L.frameDark, side: L.frameDark, depth: 0.01, d: 0.085, center: true });
  return clean(g);
}

export const tmuNormalSchool: LandmarkDef = {
  id: 'tmu-normal', name: 'Normal School front', blurb: 'All that stands of the first college for teachers in Ontario, opened in 1851. Its front was kept as a gate in the Quad of Kerr Hall; through the upper windows one sees the sky.', x: OX, z: OZ, yaw: 0,
  clear: ([[504.2, -1180.5], [504.9, -1172.9]] as const).map(([x, z]) => [x - 1.2, z - 1.2, x - 1.2, z + 1.2, x + 1.2, z + 1.2, x + 1.2, z - 1.2]), view: lookFrom(509.5, -1155.5, 504.6, -1170.4),
  build() {
    const lights: PropLight[] = ([[502.95, 2.8, -1168.9, 12, 7], [506.35, 2.8, -1168.9, 12, 7], [504.65, 2.7, -1183, 16, 6]] as const).map(([x, y, z, intensity, range]) => ({ pos: P(x, y, z), color: [1, 0.92, 0.8], intensity, range }));
    return { geo: build(true), far: build(false), lights, solid: [[X0, ZN, X0, ZS, X1, ZS, X1, ZN], [502.5, -1186.5, 502.5, ZN, 506.8, ZN, 506.8, -1186.5], [502.1, ZS, 502.1, ZS + 2.1, 507.2, ZS + 2.1, 507.2, ZS]] };
  },
};
