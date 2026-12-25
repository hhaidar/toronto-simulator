/**
 * The campus along Church Street in a simpler form. School of Interior Design: a brick house of three storeys whose north wall is painted dark blue. Sally Horsfall Eaton Centre with Eric Palin Hall (2002) on Gerrard Street: a concrete block of six storeys, glazed under wide eaves, with a
 * blue metal tower and a concrete one at the corner of the entrance. Plans and heights after the City's 3D massing model, the rest after photographs (docs/credits/landmarks.md).
 */
import { Geo } from '../../core/geo.ts';
import { defineMaterial, M } from '../../core/materials.ts';
import { clean, type Face, lookFrom, rect, reveal, sheet, slab, text } from './kit.ts';
import { hall } from './halls.ts';
import { GL, L, litGlass } from './mats.ts';
import { curtain, leaves, site, windows } from './tmu-kit.ts';
import type { LandmarkDef } from './types.ts';

const CONC = defineMaterial('lm.church.concrete', { color: [0.47, 0.435, 0.37], rough: 0.9, tex: 'concrete' }), JOINT = defineMaterial('lm.church.joint', { color: [0.2, 0.185, 0.16], rough: 0.95 }), INDIGO = defineMaterial('lm.she.blue', { color: [0.055, 0.125, 0.245], rough: 0.34, metal: 0.45, coat: 0.3 }), EDGE = defineMaterial('lm.she.edge', { color: [0.13, 0.17, 0.2], rough: 0.45, metal: 0.3 }), WAVES = defineMaterial('lm.she.waves', { color: [0.4, 0.41, 0.41], rough: 0.5, metal: 0.4, tex: 'metal_corrugated' });
const box = (x: number, z: number): number[] => [x - 0.8, z - 0.8, x - 0.8, z + 0.8, x + 0.8, z + 0.8, x + 0.8, z - 0.8];

const A = site(687, -1264);
/** Four walls of a tower with open joints every `dv` and every `du`. */
function clad(g: Geo, hi: boolean, faces: readonly Face[], y0: number, y1: number, mat: number, joint: number, du: number, dv: number): void { for (const f of faces) { g.use(mat); sheet(g, f, rect(0, y0, f.len, y1)); if (!hi) continue; g.use(joint); for (let v = y0 + dv; v < y1 - 0.3; v += dv) slab(g, f, 0, v - 0.015, f.len, v + 0.015, 0, 0.006, 'lr'); const n = Math.round(f.len / du); for (let i = 1; i < n; i++) slab(g, f, (f.len * i) / n - 0.015, y0, (f.len * i) / n + 0.015, y1, 0, 0.005, 'tb'); } }
function eaton(hi: boolean): Geo {
  const g = new Geo(), { F, R } = A, T = 23.8, G0 = 15.6, plate = (r: number[], y0: number, y1: number, mat = EDGE): void => { g.use(mat); g.extrude(r, y0, y1, { top: true, bottom: true }); };
  const north = F(700.8, -1293.9, 665.9, -1293.9), east = F(714.8, -1244.7, 714.8, -1284.2), south = F(667.3, -1235, 710.5, -1235), west = F(658.1, -1290.8, 658.1, -1244.5), rows = [[1.1, 2.1], [5.1, 2.1], [8.9, 2.1], [12.7, 2.1]] as const;
  // concrete storeys with windows between piers, over them two storeys of glass under the eaves
  for (const [f, glass] of [[north, true], [east, true], [south, false], [west, false]] as const) {
    windows(g, hi, f, { wall: CONC, y0: 0.05, y1: glass ? G0 : T, rows: glass ? rows : [...rows, [16.6, 2.1], [20.4, 2.1]], w: 2.4, gap: 0.65, depth: 0.45, bars: 1 }); if (!glass) continue;
    if (f === east) curtain(g, hi, f, G0, T - 0.3, 1.9, 1.15, 2.9, EDGE, L.alu); else curtain(g, hi, f, G0, T - 0.3, 3.95, 3.4, 1.45, EDGE, L.frameDark); if (hi) { g.use(CONC); const n = Math.round(f.len / 5.8); for (let i = 0; i <= n; i++) { const u = Math.min(f.len - 0.3, Math.max(0.3, (f.len * i) / n)); slab(g, f, u - 0.3, 0.05, u + 0.3, T - 0.3, 0.08, 0.5); } }
  }
  g.use(M.concrete); g.cap(R(658.1, -1293.9, 658.1, -1235, 714.8, -1235, 714.8, -1287.4, 709.9, -1287.4, 709.9, -1293.9), T - 0.02); plate(R(666, -1295.4, 666, -1291, 700.7, -1291, 700.7, -1295.4), T - 0.3, T); plate(R(711, -1284.1, 711, -1244.8, 716.2, -1244.8, 716.2, -1284.1), T - 0.3, T); if (hi) { g.use(L.panelGrey); g.extrude(R(674, -1276, 674, -1254, 698, -1254, 698, -1276), T - 0.32, T + 2.6, { top: true, bottom: false }); }
  // stair towers of concrete at the other corners
  for (const [x0, z0, x1, z1, y] of [[713.3, -1290.7, 716.3, -1284.2, 24.7], [713.3, -1244.7, 716.3, -1238.2, 24.7], [657.9, -1294.4, 665.9, -1290.8, 24.7], [657.9, -1244.5, 661.1, -1238, 24.7], [661.1, -1238, 667.3, -1230.8, 27.5]] as const) { const q = [F(x0, z0, x0, z1), F(x0, z1, x1, z1), F(x1, z1, x1, z0), F(x1, z0, x0, z0)]; clad(g, hi, q, 0.05, y, CONC, JOINT, 3, 4.05); g.use(M.concrete); g.cap(R(x0, z0, x0, z1, x1, z1, x1, z0), y); }
  clad(g, hi, [F(710.5, -1235, 710.5, -1240), F(710.5, -1240, 713.3, -1240)], 0.05, T - 0.3, CONC, JOINT, 2.8, 4);
  // blue tower, louvres on its upper corner; the deep recess beside it
  const B0 = 0.05, B1 = 27.6, n = F(710.7, -1297.1, 700.8, -1297.1); clad(g, hi, [n, F(710.7, -1287.4, 710.7, -1297.1), F(700.8, -1297.1, 700.8, -1287.4), F(700.8, -1287.4, 710.7, -1287.4)], B0, B1, INDIGO, EDGE, 1.65, 3.4); g.use(M.concrete); g.cap(R(700.8, -1297.1, 700.8, -1287.4, 710.7, -1287.4, 710.7, -1297.1), B1); g.use(EDGE); slab(g, n, 4.9, B0, 5.1, B1 + 0.1, 0, 0.12); if (hi) for (let v = 18.4; v < 26.4; v += 0.72) slab(g, n, 7.6, v, 10.4, v + 0.16, 0.01, 0.75); else slab(g, n, 7.6, 18.4, 10.4, 26.2, 0.01, 0.4);
  const back = F(713.3, -1287.4, 710.7, -1287.4), y = 12; g.use(WAVES); sheet(g, back, rect(0, 6.4, back.len, y)); curtain(g, hi, back, y, 24.9, 3.2, 2.5, 1.3, EDGE, L.frameDark); g.use(GL.dim); if (hi) { slab(g, back, 0.75, 8.6, 1.75, 9.9, 0.02, 0.05); } plate(R(710.72, -1294.6, 710.72, -1286.2, 718, -1286.2, 718, -1294.6), 25, 25.4);
  // the entrance: glass under a flat roof, a concrete wall over it
  const pav = [F(716.4, -1284.35, 716.4, -1297.6), F(716.4, -1297.6, 710.72, -1297.6)] as const; g.use(CONC); g.extrude(R(710.75, -1295.4, 710.75, -1287.42, 716, -1287.42, 716, -1295.4), 4.6, 6.4, { top: true, bottom: false }); plate(R(710.72, -1299, 710.72, -1284.35, 717.8, -1284.35, 717.8, -1299), 4.1, 4.62);
  for (const [i, f] of pav.entries()) { curtain(g, hi, f, 0.05, 3.3, 3.25, 3.25, 1.45, EDGE, L.frameDark, () => hall(i ? 'sheN' : 'sheE')); g.use(EDGE); slab(g, f, 0, 3.3, f.len, 4.11, 0, 0.08, 'lr'); if (hi) { const m = f.len / 2; text(g, f, 'SALLY HORSFALL EATON', m, 3.82, 0.17, { weight: 0.14, track: 0.12, depth: 0.02, d: 0.08, center: true, face: L.letterWhite, side: L.letterWhite }); text(g, f, 'Centre for Studies in Community Health', m, 3.44, 0.2, { weight: 0.15, depth: 0.02, d: 0.08, center: true, face: L.letterWhite, side: L.letterWhite }); } }
  if (hi) leaves(g, pav[0].sub(8.2, 12.8, 0.16, 0.09), 0.1, 4.6, 2.6, 4, L.frameDark, L.alu);
  return clean(g);
}
export const tmuEaton: LandmarkDef = {
  id: 'tmu-eaton', name: 'Sally Horsfall Eaton Centre', blurb: 'Nursing, social work and early childhood studies on Gerrard Street: a blue metal tower and a concrete one with a deep recess between them.', x: 687, z: -1264, yaw: 0,
  clear: [[709, -1268.9], [671.4, -1249.4], [664.2, -1234.4]].map(([x, z]) => box(x!, z!)), view: lookFrom(742, -1321, 712, -1292),
  build: () => ({ geo: eaton(true), far: eaton(false), solid: [[657.9, -1294.4, 657.9, -1238, 661.1, -1238, 661.1, -1230.8, 667.3, -1230.8, 667.3, -1235, 710.5, -1235, 710.5, -1240, 713.3, -1240, 713.3, -1238.2, 716.3, -1238.2, 716.4, -1297.6, 700.8, -1297.6, 700.8, -1294.4]], lights: [{ pos: A.P(717.2, 4, -1292), color: [1, 0.88, 0.7], intensity: 34, range: 11, dir: [0.2, -0.95, 0], cone: 1.4 }] }),
};

const D = site(574, -1042), TAN = defineMaterial('lm.sid.brick', { color: [0.45, 0.335, 0.235], rough: 0.92, tex: 'brick_buff' }), TRIM = defineMaterial('lm.sid.stone', { color: [0.6, 0.55, 0.46], rough: 0.88, tex: 'limestone' }), NAVY = defineMaterial('lm.sid.blue', { color: [0.016, 0.042, 0.22], rough: 0.7 }), RIM = defineMaterial('lm.sid.rim', { color: [0.78, 0.78, 0.75], rough: 0.6 });
function design(hi: boolean): Geo {
  const g = new Geo(), { F, R } = D, T = 11.93, E = F(592, -1026.45, 592, -1057.2), N = F(592, -1057.2, 556.6, -1057.2), S = F(556.6, -1026.45, 592, -1026.45), W = F(556.6, -1057.2, 556.6, -1026.45), bays = 10, w = E.len / bays, mid = Array.from({ length: bays }, (_, i) => (i + 0.5) * w);
  windows(g, hi, E, { wall: TAN, y0: 0.05, y1: T, rows: [[0.75, 2.9]], w: 2.35, gap: 0, at: mid, depth: 0.22, bars: 2, sill: 0.7, frame: L.frameWhite });
  // two upper storeys: pairs of sashes between flat piers of brick on stone bases
  for (const [v, t] of [[5.05, 2.25], [8.35, 2.05]] as const) for (const [i, u] of mid.entries()) { g.use(TRIM); slab(g, E, u - 1.2, v - 0.14, u + 1.2, v, 0, 0.09); slab(g, E, u - 1.2, v + t, u + 1.2, v + t + 0.2, 0, 0.06); g.use(L.frameWhite); slab(g, E, u - 1.12, v, u + 1.12, v + t, 0, 0.03); for (const s of hi ? [-0.56, 0.56] : [0]) { const b = hi ? 0.49 : 1.05; g.use(litGlass(Math.abs(Math.sin(i * 4.7 + v * 3.1 + s)))); for (const [p, q] of hi ? [[v + 0.07, v + t / 2 - 0.03], [v + t / 2 + 0.03, v + t - 0.07]] : [[v + 0.07, v + t - 0.07]]) sheet(g, E, rect(u + s - b, p!, u + s + b, q!), [], 0.036); } }
  g.use(TRIM); slab(g, E, 0, 4.1, E.len, 4.55, 0, 0.16); slab(g, E, 0, 10.75, E.len, 11.1, 0, 0.14); slab(g, E, 0, 11.6, E.len, T + 0.15, 0, 0.32); if (hi) for (let i = 0; i <= bays; i++) { const u = Math.min(E.len - 0.24, Math.max(0.24, i * w)); g.use(TAN); slab(g, E, u - 0.2, 4.55, u + 0.2, 10.75, 0, 0.1, 'b'); g.use(TRIM); slab(g, E, u - 0.24, 0.05, u + 0.24, 0.7, 0, 0.12, 'b'); }
  // the blue wall towards Gould Street: eight windows with broad white rims
  const holes = [5.75, 8.85].flatMap((v) => [3.6, 5.72, 7.84, 9.96].map((u) => rect(u, v, u + 1.36, v + 1.5))); g.use(NAVY); sheet(g, N, rect(0, 0.05, N.len, T + 0.15), hi ? holes : []); for (const [i, q] of holes.entries()) { const [a, b] = q[0]!, [e, t] = q[2]!; if (hi) { g.use(RIM); reveal(g, N, q, 0.05, -0.16); g.use(RIM); for (const r of [[a - 0.2, t, e + 0.2, t + 0.24], [a - 0.2, b - 0.2, e + 0.2, b], [a - 0.2, b, a, t], [e, b, e + 0.2, t]] as const) slab(g, N, ...r, 0, 0.05); } g.use(litGlass(Math.abs(Math.sin(i * 5.9)))); sheet(g, N, q, [], hi ? -0.16 : 0.03); if (hi) { g.use(L.frameWhite); slab(g, N, (a + e) / 2 - 0.04, b, (a + e) / 2 + 0.04, t, -0.16, -0.1, 'tb'); slab(g, N, a, (b + t) / 2 - 0.03, e, (b + t) / 2 + 0.03, -0.16, -0.11, 'lr'); } }
  g.use(TAN); for (const f of [S, W]) sheet(g, f, rect(0, 0.05, f.len, T + 0.15)); g.use(TRIM); g.cap(R(556.6, -1057.2, 556.6, -1026.45, 592, -1026.45, 592, -1057.2), T - 0.25); for (const f of [F(592, -1056.9, 592, -1026.45), F(556.6, -1056.9, 592, -1056.9)]) sheet(g, f, rect(0, T - 0.25, f.len, T + 0.15), [], -0.3); g.cap(R(556.6, -1057.2, 556.6, -1056.9, 592, -1056.9, 592, -1057.2), T + 0.15);
  if (hi) { leaves(g, E.sub(14.2, 16.6, 0.12, 0.02), 0.1, 2.3, 2.6, 2, L.frameDark, L.alu); }
  return clean(g);
}
export const tmuDesign: LandmarkDef = {
  id: 'tmu-design', name: 'School of Interior Design', blurb: 'A brick house of three storeys on Church Street. The wall towards Gould Street is painted dark blue.', x: 574, z: -1042, yaw: 0,
  clear: [box(574.3, -1041.8)], view: lookFrom(610, -1100, 588, -1050),
  build: () => ({ geo: design(true), far: design(false), solid: [[556.6, -1057.2, 556.6, -1026.45, 592, -1026.45, 592, -1057.2]] }),
};
