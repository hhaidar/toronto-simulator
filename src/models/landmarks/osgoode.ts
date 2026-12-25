/**
 * Osgoode Hall, home of the Law Society of Ontario and the Court of Appeal: the brick east wing of 1832 and its twin of 1846 with
 * their Ionic porticoes, the stone front that Cumberland and Storm set between them in 1860, and the cast-iron fence of 1867 round the
 * lawn with its narrow gates, which are said to keep out cows. The courts at the back go to the facade shader.
 */
import { Geo, rng, type V2, type V3 } from '../../core/geo.ts';
import { defineMaterial, Emit } from '../../core/materials.ts';
import { archivolt, arch, beam, boss, clean, doors, Face, hip, lookFrom, PROFILE, rect, sheet, shift, slab, steps, sweep, TAU, window } from './kit.ts';
import { arcade, dentils, joints, order, pediment, pilaster, spans } from './classic.ts';
import { FacadeStyle, rec } from './facade.ts';
import { RoofKind } from '../../shared/city-types.ts';
import { ARM, GATE_X, GATE_Z, HALF, LEAF, STEM } from '../../shared/cow-gates.ts';
import { hall } from './halls.ts';
import { GL, L, litGlass, M } from './mats.ts';
import type { LandmarkDef, PropLight } from './types.ts';

const OX = -196, OZ = -613, R = (...r: number[]): number[] => shift(r, -OX, -OZ), P = (x: number, y: number, z: number): V3 => [x - OX, y, z - OZ];
const F = (ax: number, az: number, bx: number, bz: number): Face => Face.from(ax - OX, az - OZ, bx - OX, bz - OZ);
const BRICK = defineMaterial('lm.osg.brick', { color: [0.52, 0.385, 0.32], rough: 0.88, tex: 'brick_red' }), STONE = defineMaterial('lm.osg.stone', { color: [0.8, 0.745, 0.63], rough: 0.85, tex: 'limestone' }), CUT = defineMaterial('lm.osg.cut', { color: [0.8, 0.745, 0.63], rough: 0.85, tex: 'plaster' }), RUST = defineMaterial('lm.osg.rusticated', { color: [0.73, 0.67, 0.555], rough: 0.92, tex: 'plaster' });
const JOINT = defineMaterial('lm.osg.joint', { color: [0.47, 0.42, 0.34], rough: 0.95 }), IRON = defineMaterial('lm.osg.iron', { color: [0.13, 0.135, 0.14], rough: 0.5, noSnow: true }), CURB = defineMaterial('lm.osg.curb', { color: [0.6, 0.57, 0.5], rough: 0.9, tex: 'limestone' }), OAK = defineMaterial('lm.osg.oak', { color: [0.27, 0.17, 0.1], rough: 0.5, coat: 0.3, tex: 'wood_planks' }), GRAVEL = defineMaterial('lm.osg.gravel', { color: [0.52, 0.5, 0.47], rough: 0.95, tex: 'roof_gravel' });
const LAMP = defineMaterial('lm.osg.lantern', { color: [0.78, 0.76, 0.7], rough: 0.35, emissive: [1, 0.78, 0.5], emit: 4.5, channel: Emit.Night, noSnow: true });
const GLOBE = defineMaterial('lm.osg.globe', { color: [0.93, 0.92, 0.88], rough: 0.25, emissive: [1, 0.85, 0.62], emit: 9, channel: Emit.Night, noSnow: true });
/** Courses round the building: band over the ground floor, entablature, main cornice. */
const BAND: V2[] = [[0, 5.46], [0.16, 5.5], [0.2, 5.8], [0.05, 5.86], [0.05, 6.26], [0.14, 6.32], [0.14, 6.5], [-0.35, 6.5]], ENT: V2[] = [[0, 13], [0.03, 13], [0.03, 13.26], [0.08, 13.28], [0.08, 13.36], [0.006, 13.38], [0.006, 13.6], [0.1, 13.62], [0.1, 13.78], [0.42, 13.84], [0.42, 13.96], [0.5, 14.02], [0.5, 14.08], [-0.2, 14.14]], ENT_LO: V2[] = [[0, 13], [0.05, 13.6], [0.46, 13.85], [0.46, 14.1], [-0.2, 14.14]];

type Rnd = () => number;
/** Sash window with stone sill and head; `hood` 1 = a little cornice on top, 2 = round head with an archivolt. */
function win(g: Geo, hi: boolean, f: Face, u: number, v: number, w: number, h: number, wall: number, rnd: Rnd, hood: 0 | 1 | 2 = 0, bars = 2): V2[] {
  const l = hood === 2 ? arch(u - w / 2, v, u + w / 2, v + h - w / 2, w / 2, 8) : rect(u - w / 2, v, u + w / 2, v + h);
  window(g, f, l, { glass: litGlass(rnd()), frame: L.frameWhite, depth: 0.2, t: 0.07, mullions: bars, transoms: hood === 2 ? [0.33, 0.66, 1] : [0.25, 0.5, 0.75], bar: 0.035 }, wall, !hi); if (!hi) return l;
  g.use(STONE); slab(g, f, u - w / 2 - 0.16, v - 0.18, u + w / 2 + 0.16, v, 0, 0.12, 'lr'); if (hood === 2) { archivolt(g, f, u, v + h - w / 2, w / 2, 0.2, 0.05, 10, v, true); return l; }
  slab(g, f, u - w / 2 - 0.14, v + h, u + w / 2 + 0.14, v + h + 0.26, 0, 0.05, 'lr'); if (hood) { slab(g, f, u - w / 2 - 0.14, v, u - w / 2, v + h, 0, 0.04, 'tb'); slab(g, f, u + w / 2, v, u + w / 2 + 0.14, v + h, 0, 0.04, 'tb'); slab(g, f, u - w / 2 - 0.26, v + h + 0.26, u + w / 2 + 0.26, v + h + 0.42, 0, 0.2); } return l;
}
/** Arch stones with a keystone. */
const arches = (g: Geo, f: Face, open: [number, number][], spring: number): void => { for (const [a, b] of open) { const c = (a + b) / 2, r = (b - a) / 2; g.use(RUST); archivolt(g, f, c, spring, r, 0.36, 0.05, 10, spring, true); g.use(STONE); slab(g, f, c - 0.2, spring + r - 0.02, c + 0.2, spring + r + 0.46, 0, 0.14); } };

/** One of the two brick wings; cx = middle of its portico, hw = half its width, zw/ze = where its west and east walls end. */
function wing(g: Geo, hi: boolean, cx: number, hw: number, zw: number, ze: number, seed: number): void {
  const x0 = cx - hw, x1 = cx + hw, S = -602, rnd = rng(seed), AX = [-8.05, -3.4, 0.05, 3.5, 8.05].map((a) => a + hw), front = F(x0, S, x1, S);
  const fh: V2[][] = []; AX.forEach((u, i) => { if (i !== 2) fh.push(win(g, hi, front, u, 1.5, 1.15, 2.2, BRICK, rnd)); fh.push(win(g, hi, front, u, 7.15, 1.25, 2.95, BRICK, rnd, 1), win(g, hi, front, u, 11.05, 1.2, 1.7, BRICK, rnd)); }); const dl = arch(AX[2]! - 0.85, 0.15, AX[2]! + 0.85, 3.1, 0.85, 8); fh.push(dl);
  g.use(BRICK); sheet(g, front, rect(0, 0.1, front.len, 14), hi ? fh : []);
  if (hi) { window(g, front, dl, { glass: GL.warm, frame: L.frameWhite, depth: 0.35, t: 0.08, mullions: 2, transoms: [] }, STONE); doors(g, front, AX[2]! - 0.75, AX[2]! + 0.75, 2.9, 2, { frame: OAK, glass: OAK, pull: L.brass, d: -0.26, rail: 0.1, panel: 0.9 }); }
  for (const f of [F(x0, zw, x0, S), F(x1, S, x1, ze)]) { const n = Math.max(2, Math.round(f.len / 3.9)), hs: V2[][] = []; if (hi) for (let i = 0; i < n; i++) { const u = ((i + 0.5) / n) * f.len; hs.push(win(g, hi, f, u, 1.5, 1.15, 2.2, BRICK, rnd), win(g, hi, f, u, 7.15, 1.2, 2.7, BRICK, rnd), win(g, hi, f, u, 11.05, 1.15, 1.7, BRICK, rnd)); } g.use(BRICK); sheet(g, f, rect(0, 0.1, f.len, 14), hs); }
  // stone round the brick: plinth, band, cornice
  const body = R(x0, zw, x0, S, x1, S, x1, ze); g.use(STONE); if (hi) { sweep(g, body, false, PROFILE.plinth(0.12, 0.75), 0.1); sweep(g, body, false, [[0, 5.5], [0.12, 5.56], [0.12, 5.9], [0, 6]]); } sweep(g, body, false, hi ? PROFILE.cornice(0.55, 0.62) : PROFILE.course(0.5, 0.6), 13.42);
  // open arcade in front of the ground floor, standing out in the middle to carry the columns
  const A = -600.1, B = -598.2, line = R(cx - 10.4, S, cx - 10.4, A, cx - 5.75, A, cx - 5.75, B, cx + 5.75, B, cx + 5.75, A, cx + 10.4, A, cx + 10.4, S);
  const parts: [Face, [number, number][]][] = [[F(cx - 10.4, S, cx - 10.4, A), []], [F(cx - 10.4, A, cx - 5.75, A), [[1, 3.65]]], [F(cx - 5.75, A, cx - 5.75, B), []], [F(cx - 5.75, B, cx + 5.75, B), [[1.1, 3.6], [4.6, 7], [8.05, 10.45]]], [F(cx + 5.75, B, cx + 5.75, A), []], [F(cx + 5.75, A, cx + 10.4, A), [[1, 3.65]]], [F(cx + 10.4, A, cx + 10.4, S), []]];
  for (const [f, o] of parts) { g.use(RUST); if (hi) { arcade(g, f, 0.1, 5.5, o, 3.45, { t: 0.95 }); joints(g, f, spans(f.len, o), 0.6, 3.4, 0.47, JOINT); joints(g, f, [[0, f.len]], 4.86, 5.4, 0.27, JOINT); arches(g, f, o, 3.45); g.use(STONE); for (const [a, b] of spans(f.len, o)) { slab(g, f, a, 0.1, b, 0.5, 0, 0.09, 'b'); if (o.length) slab(g, f, a, 3.3, b, 3.48, 0, 0.07); } } else sheet(g, f, [...spans(f.len, o).flatMap(([a, b]) => [[a, 0.1], [b, 0.1], [b, 3.9], [Math.min(f.len, b), 3.9]] as V2[]), [f.len, 5.5], [0, 5.5]]); }
  g.use(STONE); sweep(g, line, false, hi ? BAND : [[0.05, 5.5], [0.1, 6.5], [-0.35, 6.5]]); g.cap(line, 5.5, false); g.cap(line, 6.42);
  for (const k of [-5.2, -1.65, 1.75, 5.25]) order(g, cx + k - OX, B - 0.5 - OZ, 6.5, 13, 0.36, { lo: !hi }); const top = R(cx - 5.75, S, cx - 5.75, B, cx + 5.75, B, cx + 5.75, S); g.use(STONE); if (hi) for (const k of [-5.25, -1.7, 1.75, 5.25]) pilaster(g, front, hw + k, 6.5, 13, 0.62, 0.14, false);
  sweep(g, top, false, hi ? ENT : ENT_LO); g.cap(top, 13, false); const pf = F(cx - 5.75, B, cx + 5.75, B); if (hi) { dentils(g, pf, 0, pf.len, 13.63, 0.14, 0.2); g.use(STONE); } pediment(g, pf, 0, pf.len, 14.1, 2.75, 9, { stone: STONE, roof: L.slateRoof }, { lo: !hi });
  g.use(L.slateRoof); hip(g, x0 - OX - 0.5, Math.min(zw, ze) - OZ - 0.2, x1 - OX + 0.5, S - OZ + 0.5, 14.06, 3.9, 0.24); g.use(BRICK); for (const s of [-1, 1]) { const p = P(cx + s * 7.4, 0, -611.4); g.box(p[0], 16.9, p[2], 0.95, 6, 1.7, 'y'); g.use(STONE); g.box(p[0], 20, p[2], 1.2, 0.35, 1.95); g.use(BRICK); }
}

const CX = -195.9, Z = -613.7;
function centre(g: Geo, hi: boolean): void {
  const x0 = -213.2, x1 = -178.7, f = F(x0, Z, x1, Z), U = (x: number) => x - x0, rnd = rng(1860), hs: V2[][] = [], side = [-210, -205.6, -186.3, -182.1].map(U), mid = [CX - 3.25, CX, CX + 3.25].map(U);
  for (const u of side) hs.push(win(g, hi, f, u, 1.5, 1.5, 3, STONE, rnd, 2, 1), win(g, hi, f, u, 7.4, 2, 4.75, STONE, rnd, 2, 3)); for (const u of mid) { hs.push(win(g, hi, f, u, 7.4, 1.9, 4.6, STONE, rnd, 2, 3)); const l = arch(u - 0.95, 0.5, u + 0.95, 3.35, 0.95, 8); hs.push(l); if (hi) { window(g, f, l, { glass: GL.warm, frame: L.frameWhite, depth: 0.4, t: 0.09, mullions: 3, transoms: [] }, STONE); doors(g, f.sub(0, f.len, 0.5), u - 0.85, u + 0.85, 2.75, 2, { frame: OAK, glass: OAK, pull: L.brass, d: -0.3, rail: 0.12, panel: 0.8 }); } }
  g.use(CUT); sheet(g, f, rect(0, 0.1, f.len, 18.1), hi ? hs : []); if (hi) { const s = spans(f.len, [[side[0]! - 0.95, side[0]! + 0.95], [side[1]! - 0.95, side[1]! + 0.95], [U(-202.8), U(-189)], [side[2]! - 0.95, side[2]! + 0.95], [side[3]! - 0.95, side[3]! + 0.95]]); joints(g, f, s, 0.7, 5.4, 0.47, JOINT, { up: 1.05 }); }
  // portico: three arches, six columns, a pediment
  const a = CX - 6.9, b = CX + 6.9, D = -611.75, line = R(x0, Z, a, Z, a, D, b, D, b, Z, x1, Z), pf = F(a, D, b, D), open: [number, number][] = [[2.55, 4.75], [5.8, 8.05], [9.1, 11.3]], box = R(a, Z, a, D, b, D, b, Z); g.use(RUST);
  if (hi) { arcade(g, pf, 0.1, 5.5, open, 3.75, { t: 0.95 }); joints(g, pf, spans(pf.len, open), 0.6, 3.7, 0.47, JOINT); arches(g, pf, open, 3.75); g.use(STONE); for (const [q, r] of spans(pf.len, open)) { slab(g, pf, q, 3.58, r, 3.78, 0, 0.07); slab(g, pf, q, 0.5, r, 0.85, 0, 0.09, 'b'); } } else sheet(g, pf, rect(0, 0.1, pf.len, 5.5)); g.use(RUST); for (const q of [F(a, Z, a, D), F(b, D, b, Z)]) sheet(g, q, rect(0, 0.1, q.len, 5.5));
  g.use(STONE); sweep(g, line, false, hi ? BAND : [[0.05, 5.5], [0.1, 6.5], [-0.35, 6.5]]); g.cap(box, 5.5, false); g.cap(box, 6.42); for (const x of [-202.3, -200.75, -197.5, -194.25, -191.05, -189.5]) order(g, x - OX, D - 0.5 - OZ, 6.5, 13, 0.37, { lo: !hi });
  g.use(STONE); if (hi) for (const u of [0.55, 5.4, U(-202.4), U(-189.4), U(-184.2), f.len - 0.5]) pilaster(g, f, u, 6.5, 13, 0.78, 0.17); sweep(g, line, false, hi ? ENT : ENT_LO); g.cap(box, 13, false); if (hi) { dentils(g, pf, 0, pf.len, 13.63, 0.14, 0.2); dentils(g, f, 0.4, U(a), 13.63, 0.14, 0.2); dentils(g, f, U(b), f.len - 0.4, 13.63, 0.14, 0.2); }
  pediment(g, pf, 0, pf.len, 14.1, 2.85, 1.95, { stone: STONE, roof: L.slateRoof }, { lo: !hi }); if (hi) { g.use(JOINT); g.disc(pf.p(pf.len / 2, 15.05, -0.1), pf.n, 0.5, 18); g.use(STONE); archivolt(g, pf, pf.len / 2, 15.05, 0.46, 0.16, 0.02, 10, 15.05, true); }
  // attic with sunk panels, balustrade with vases
  const top = R(x0, -627.4, x0, Z, x1, Z, x1, -627.4); g.use(STONE); for (const q of [F(x0, -627.4, x0, Z), F(x1, Z, x1, -627.4), F(x1, -627.4, x0, -627.4)]) sheet(g, q, rect(0, 13, q.len, 18.1)); sweep(g, top, true, hi ? PROFILE.cornice(0.5, 0.6) : PROFILE.course(0.45, 0.6), 17.5); g.use(GRAVEL); g.cap(top, 18.02);
  if (hi) for (const u of [...side, ...mid]) boss(g, f, rect(u - 1.3, 15, u + 1.3, 16.7), 0, 0.06, [rect(u - 1.08, 15.22, u + 1.08, 16.48)]);
  g.use(STONE); const bal = f.sub(0, f.len, 18.1, -0.32), piers = [0.3, 5.4, 10.4, 17.3, 24.2, 29.1, f.len - 0.3]; slab(g, bal, 0, 0, f.len, 0.14, -0.3, 0.02, 'lr'); slab(g, bal, 0, 0.74, f.len, 0.92, -0.32, 0.04, 'lr');
  if (hi) { g.use(hall('osgoodeBalusters')); for (const d of [0, 1]) { const w = d ? bal.back(0.28) : bal; g.quad(w.p(0, 0.13, -0.08), w.p(f.len, 0.13, -0.08), w.p(f.len, 0.75, -0.08), w.p(0, 0.75, -0.08), [[0, 0], [f.len, 0], [f.len, 0.62], [0, 0.62]]); } g.use(STONE); }
  for (const u of piers) { const p = bal.p(u, 0.5, -0.14); g.box(p[0], p[1] + 0.02, p[2], 0.62, 1.04, 0.42, 'y'); if (hi) g.lathe(p[0], p[2], [[0.2, 19.12], [0.1, 19.22], [0.12, 19.3], [0.27, 19.5], [0.3, 19.72], [0.16, 19.86], [0.19, 19.9], [0.05, 20.05], [0, 20.12]], 10); }
  // terrace and steps, two lamps
  g.use(STONE); g.extrude(R(a, Z, a, D, -201.8, D, -201.8, -606.6, -190, -606.6, -190, D, b, D, b, Z), 0.1, 0.5); const t = F(-201.8, -606.6, -190, -606.6); steps(g, t, 0, t.len, 0.1, 3, 0.1333, 0.38); if (!hi) return;
  for (const x of [-201.2, -190.6]) { const p = P(x, 0.5, -607.3); g.use(STONE); g.box(p[0], 0.8, p[2], 0.55, 0.6, 0.55, 'y'); g.use(IRON); g.lathe(p[0], p[2], [[0.2, 1.1], [0.09, 1.25], [0.06, 1.5], [0.045, 3.1], [0.12, 3.18], [0.12, 3.24]], 8); g.use(GLOBE); g.ellipsoid([p[0], 3.46, p[2]], [0.23, 0.24, 0.23], 10, 7); }
}

// ---------------------------------------------------------------- the fence of 1867
/** Runs of the fence on the plan, from gate to gate. */
const RUNS: number[][] = [
  [-282.9, -589.6, -282.5, GATE_Z, GATE_X[0] - HALF, GATE_Z], [GATE_X[0] + HALF, GATE_Z, GATE_X[1] - HALF, GATE_Z], [GATE_X[1] + HALF, GATE_Z, -130.7, GATE_Z, -130.4, -588.7],
  [-282.95, -596.5, -283.2, -648, -279.9, -648, -280, -660.4, -283.1, -660.4, -283.3, -694.2, -279.9, -694.3, -279.8, -699.4, -243, -699.4],
];
/** Width of a leaf as its picture is drawn (hall.wgsl). */
const WIDE = 1.24;
/** Something cast, drawn on a pane: seen from both sides, near by on two panes a little apart, so that it has a thickness. */
function cast(g: Geo, hi: boolean, m: 'osgoodeFence' | 'osgoodeLeaf' | 'osgoodeCrest' | 'osgoodeCarving', f: Face, u0: number, v0: number, u1: number, v1: number, a0: number, b0: number, thick = 0.04): void {
  g.use(hall(m)); const w = u1 - u0, h = v1 - v0, e = f.back(), c0 = m === 'osgoodeLeaf' || m === 'osgoodeCarving' ? a0 : -a0 - w; for (const d of hi && thick ? [-thick / 2, thick / 2] : [0]) {
    g.quad(f.p(u0, v0, d), f.p(u1, v0, d), f.p(u1, v1, d), f.p(u0, v1, d), [[a0, b0], [a0 + w, b0], [a0 + w, b0 + h], [a0, b0 + h]]);
    g.quad(e.p(f.len - u1, v0, d), e.p(f.len - u0, v0, d), e.p(f.len - u0, v1, d), e.p(f.len - u1, v1, d), [[c0, b0], [c0 + w, b0], [c0 + w, b0 + h], [c0, b0 + h]]);
  }
}
/** A post of a gate: carved pedestal, fluted column, panelled block, and on top a lantern or a pointed cap. */
function gatePost(g: Geo, hi: boolean, x: number, z: number, lantern: boolean): void {
  const [px, , pz] = P(x, 0, z), box = (w: number, y0: number, y1: number): Geo => g.box(px, (y0 + y1) / 2, pz, w, y1 - y0, w); g.use(CURB); box(0.64, 0.08, 0.2); box(0.56, 0.2, 0.62); box(0.64, 0.62, 0.72);
  g.use(IRON); box(0.68, 0.72, 0.78); if (!hi) { box(0.2, 0.78, 3.46); if (lantern) { g.use(LAMP); box(0.38, 3.97, 4.5); g.use(IRON); g.lathe(px, pz, [[0.28, 4.5], [0, 4.8]], 4); } return; }
  g.use(JOINT); g.box(px, 0.41, pz, 0.36, 0.28, 0.564); g.box(px, 0.41, pz, 0.564, 0.28, 0.36); for (const q of [Face.from(px - 0.18, pz + 0.285, px + 0.18, pz + 0.285), Face.from(px + 0.18, pz - 0.285, px - 0.18, pz - 0.285), Face.from(px + 0.285, pz + 0.18, px + 0.285, pz - 0.18), Face.from(px - 0.285, pz - 0.18, px - 0.285, pz + 0.18)]) { g.use(hall('osgoodeCarving')); g.quad(q.p(0, 0.27), q.p(0.36, 0.27), q.p(0.36, 0.55), q.p(0, 0.55), [[0.44, 1.18], [0.8, 1.18], [0.8, 1.46], [0.44, 1.46]]); g.use(CURB); for (const [u0, v0, u1, v1] of [[-0.02, 0.25, 0.38, 0.27], [-0.02, 0.55, 0.38, 0.57], [-0.02, 0.27, 0, 0.55], [0.36, 0.27, 0.38, 0.55]] as const) slab(g, q, u0, v0, u1, v1, -0.01, 0.012); }
  g.use(IRON); g.lathe(px, pz, [[0.2, 0.78], [0.2, 0.82], [0.15, 0.87], [0.125, 0.94], [0.112, 0.97], [0.108, 1.44], [0.13, 1.47], [0.12, 1.52], [0.13, 1.57], [0.105, 1.6], [0.098, 2.06], [0.115, 2.09], [0.11, 2.13], [0.14, 2.27], [0.14, 2.3]], 18);
  for (let k = 0; k < 12; k++) { const a = (k / 12) * TAU, c = Math.cos(a), n = Math.sin(a); beam(g, [px + c * 0.108, 0.98, pz + n * 0.108], [px + c * 0.099, 2.05, pz + n * 0.099], 0.016, 0.016, [c, 0, n], false); }
  box(0.27, 2.3, 2.62); box(0.33, 2.62, 2.66); box(0.38, 2.66, 2.76); box(0.31, 2.76, 2.82); box(0.25, 2.82, 3.34); for (const y of [2.86, 3.26]) box(0.275, y, y + 0.035); box(0.31, 3.34, 3.46);
  if (!lantern) { g.lathe(px, pz, [[0.2, 3.46], [0.2, 3.5], [0.03, 3.68], [0.06, 3.73], [0, 3.8]], 4); return; }
  g.lathe(px, pz, [[0.15, 3.46], [0.08, 3.52], [0.05, 3.6], [0.095, 3.68], [0.05, 3.77], [0.045, 3.85], [0.1, 3.91], [0.17, 3.95], [0.17, 3.98], [0, 3.98]], 12); const at = (k: number, r: number, y: number): V3 => { const a = ((k + 0.5) / 6) * TAU; return [px + Math.cos(a) * r, y, pz + Math.sin(a) * r]; };
  for (let k = 0; k < 6; k++) { g.use(LAMP).quad(at(k + 1, 0.15, 3.98), at(k, 0.15, 3.98), at(k, 0.255, 4.5), at(k + 1, 0.255, 4.5)); g.use(IRON); beam(g, at(k, 0.153, 3.98), at(k, 0.26, 4.5), 0.024); beam(g, at(k, 0.26, 4.5), at(k + 1, 0.26, 4.5), 0.03, 0.04); }
  g.lathe(px, pz, [[0.285, 4.5], [0.29, 4.54], [0.2, 4.62], [0.075, 4.69], [0.035, 4.71], [0.05, 4.76], [0, 4.82]], 6);
}
/** An open leaf of cast iron from its hinge to its tip, in a frame of bars. */
function leaf(g: Geo, hi: boolean, hx: number, hz: number, tx: number, tz: number): void {
  const a = P(hx, 0, hz), b = P(tx, 0, tz), f = Face.from(a[0], a[2], b[0], b[2], 0.22); cast(g, hi, 'osgoodeLeaf', f, 0, 0, f.len, 2.36, (WIDE - f.len) / 2, 0, 0.035); if (!hi) return; g.use(IRON);
  for (const u of [0, f.len]) beam(g, f.p(u, -0.03), f.p(u, 2.4), 0.05); for (const [v, h] of [[0.01, 0.05], [0.62, 0.07], [2.045, 0.04], [2.37, 0.05]] as const) beam(g, f.p(0, v), f.p(f.len, v), 0.045, h);
}
/** A spear, foot to tip. */
const spear = (g: Geo, x: number, z: number, y0: number, y1: number): void => { g.box(x, (y0 + y1) / 2 - 0.09, z, 0.018, y1 - y0 - 0.18, 0.018, 'y'); g.lathe(x, z, [[0.02, y1 - 0.2], [0.012, y1 - 0.18], [0.028, y1 - 0.12], [0, y1]], 4); };
/** One of the two gates on Queen Street: posts with lanterns, arcade and crest between them, two leaves that stand open, spears in the middle. */
function gate(g: Geo, hi: boolean, cx: number): void {
  const [ox, , oz] = P(cx, 0, GATE_Z), f = Face.from(ox - HALF, oz, ox + HALF, oz); for (const s of [-1, 1]) gatePost(g, hi, cx + s * HALF, GATE_Z, true);
  cast(g, hi, 'osgoodeCrest', f, 0.1, 2.78, f.len - 0.1, 4.08, 0.1 - HALF, 0, 0.05); g.use(IRON); g.box(ox, 2.71, oz, HALF * 2 - 0.3, 0.13, 0.17); g.box(ox, 3.4, oz, HALF * 2 - 0.26, 0.11, 0.17); if (hi) { g.box(ox, 2.66, oz, HALF * 2 - 0.3, 0.05, 0.12); g.box(ox, 3.45, oz, HALF * 2 - 0.26, 0.03, 0.22); g.lathe(ox, oz, [[0.03, 3.88], [0.04, 3.94], [0.11, 3.97], [0.075, 4.01], [0.06, 4.05], [0.12, 4.1], [0.135, 4.15], [0.115, 4.17], [0.12, 4.21], [0.09, 4.2], [0, 4.14]], 12); for (let k = 0; k < 6; k++) { const q = (k / 6) * TAU, c = Math.cos(q), n = Math.sin(q); beam(g, [ox + c * 0.115, 4.18, oz + n * 0.115], [ox + c * 0.16, 4.3, oz + n * 0.16], 0.035, 0.022, [c, 0, n]); beam(g, [ox + c * 0.15 - n * 0.045, 4.275, oz + n * 0.15 + c * 0.045], [ox + c * 0.15 + n * 0.045, 4.275, oz + n * 0.15 - c * 0.045], 0.022); g.ellipsoid([ox + c * 0.163, 4.325, oz + n * 0.163], [0.022, 0.032, 0.022], 6, 5); } g.lathe(ox, oz, [[0.03, 4.12], [0.02, 4.26], [0.045, 4.31], [0.02, 4.35], [0, 4.42]], 8); }
  for (const s of [-1, 1]) leaf(g, hi, cx + s * LEAF.hinge[0], GATE_Z + LEAF.hinge[1], cx + s * LEAF.tip[0], GATE_Z + LEAF.tip[1]); g.use(IRON); g.box(ox, 1.39, oz, 0.075, 2.52, 0.075, 'y'); if (!hi) return;
  const line = (ax: number, az: number, bx: number, bz: number): void => {
    const l = Face.from(ax, az, bx, bz, 0.2); cast(g, hi, 'osgoodeLeaf', l, 0, 0, l.len, 0.52, 0, 0.04, 0.03); g.use(IRON); for (const [v, h] of [[0.01, 0.045], [0.53, 0.045], [1.28, 0.03]] as const) beam(g, l.p(0, v), l.p(l.len, v), 0.035, h);
    const n = Math.round(l.len / 0.135); for (let k = 1; k < n; k++) { const c = l.p((k / n) * l.len, 0); spear(g, c[0], c[2], 0.73, 1.78); }
  };
  line(ox, oz, ox, oz - STEM); line(ox - ARM, oz - STEM, ox, oz - STEM); line(ox, oz - STEM, ox + ARM, oz - STEM); for (const u of [-ARM, 0, ARM]) g.lathe(ox + u, oz - STEM, [[0.06, 0.17], [0.045, 0.24], [0.028, 0.3], [0.026, 1.46], [0.042, 1.5], [0.024, 1.55], [0.036, 1.72], [0, 1.9]], 8);
}
/** Stone base, iron sill and cornice right through, small columns and spears drawn on a pane, a big column on a pedestal every ten of them. */
function fence(g: Geo, hi: boolean): void {
  for (const r of RUNS) {
    const l = R(...r); g.use(CURB); sweep(g, l, false, [[0.17, 0.08], [0.17, 0.58], [0.21, 0.6], [0.21, 0.69], [-0.21, 0.69], [-0.21, 0.6], [-0.17, 0.58], [-0.17, 0.08]]); g.use(IRON); sweep(g, l, false, hi ? [[0.11, 0.69], [0.11, 0.73], [0.07, 0.75], [-0.07, 0.75], [-0.11, 0.73], [-0.11, 0.69]] : [[0.1, 0.69], [0.08, 0.75], [-0.08, 0.75], [-0.1, 0.69]]);
    sweep(g, l, false, hi ? [[0.03, 2.62], [0.06, 2.64], [0.085, 2.68], [0.12, 2.7], [0.12, 2.74], [0.08, 2.77], [-0.08, 2.77], [-0.12, 2.74], [-0.12, 2.7], [-0.085, 2.68], [-0.06, 2.64], [-0.03, 2.62], [0.03, 2.62]] : [[0.05, 2.62], [0.12, 2.72], [0.08, 2.77], [-0.08, 2.77], [-0.12, 2.72], [-0.05, 2.62], [0.05, 2.62]]);
    let s = 0; for (let i = 0; i + 3 < l.length; i += 2) {
      const f = Face.from(l[i]!, l[i + 1]!, l[i + 2]!, l[i + 3]!, 0.74), n = Math.max(1, Math.round(f.len / 3.3)); cast(g, hi, 'osgoodeFence', f, 0, 0, f.len, 2.32, s, 0, 0); s += f.len; if (!hi) continue;
      for (let k = i === 0 ? 0 : 1; k <= n; k++) {
        const [x, , z] = f.p((k / n) * f.len, 0), box = (w: number, y0: number, y1: number): Geo => g.box(x, (y0 + y1) / 2, z, w, y1 - y0, w); if (k === 0 && r[1] === GATE_Z || k === n && i + 5 > l.length && r[r.length - 1] === GATE_Z) continue; // a gate has posts of its own
        g.use(CURB); box(0.5, 0.08, 0.6); box(0.56, 0.6, 0.7); g.use(IRON); box(0.58, 0.7, 0.75); g.lathe(x, z, [[0.12, 0.75], [0.1, 0.82], [0.075, 0.9], [0.07, 1.46], [0.09, 1.52], [0.068, 1.58], [0.062, 2.12], [0.09, 2.28]], 10); box(0.18, 2.28, 2.62); box(0.27, 2.62, 2.79); box(0.17, 2.79, 2.97); g.lathe(x, z, [[0.13, 2.97], [0.04, 3.06], [0.055, 3.11], [0, 3.17]], 4);
      }
    }
  }
  for (const x of GATE_X) gate(g, hi, x);
  // the drive from University Avenue: posts with pointed caps, wide leaves; beside it a gate for people on foot
  for (const z of [-590, -594.4]) gatePost(g, hi, -282.9, z, false); leaf(g, hi, -282.6, -590.3, -281.37, -590.15); leaf(g, hi, -282.6, -594.1, -281.37, -594.25); leaf(g, hi, -282.7, -596.3, -281.48, -596.1);
}

function build(hi: boolean): Geo {
  const g = new Geo(); wing(g, hi, -223.45, 11, -621.4, -613, 1846); wing(g, hi, -168.95, 10.8, -613.7, -613.4, 1832); centre(g, hi); fence(g, hi);
  g.use(BRICK); g.extrude(R(-221.2, -627.1, -221.2, -613, -213.1, -613, -213.1, -627.1), 13, 16.2, { bottom: false, topMat: GRAVEL }); return clean(g);
}

const REAR = [-234.5, -621.4, -234.5, -631.7, -239.3, -631.8, -239, -646.6, -236.1, -646.5, -236.1, -658.1, -238.7, -658.1, -238.7, -664, -241.4, -664.1, -241.1, -682.3, -237.9, -682.3, -237.9, -685.3, -240, -685.4, -239.9, -698.2, -201.9, -697.8, -201.9, -700.2, -186.7, -700.1, -186.7, -697.9, -176.1, -697.8, -176.4, -636.3, -169, -636.3, -168.8, -661.4, -165.7, -661.4, -165.6, -665.3, -170.6, -665.4, -170.8, -697.6, -140, -697.7, -140, -694.2, -133.8, -694.2, -133.6, -660.5, -135.4, -660.5, -135.4, -648.5, -132.2, -648.5, -132, -612.8, -153.1, -612.7, -153.1, -613.4, -158.3, -613.4, -158.3, -615.5, -178.7, -615.6, -178.7, -627.3, -213.2, -627.4, -221.1, -627.1, -221.2, -621.5];
const COURT = [-221.7, -676.4, -205, -676.5, -205, -666.2, -202.3, -666.2, -202.2, -659.8, -221.7, -659.7], buff = { wall: [186, 160, 122] as [number, number, number], glass: [58, 66, 70] as [number, number, number], trim: [214, 203, 178] as [number, number, number], use: 4 as const, seed: 1860, groundH: 4.8, floorH: 4.6, bayW: 3.9 };
const strip = (ax: number, az: number, bx: number, bz: number, w = 0.28): number[] => { const l = Math.hypot(bx - ax, bz - az), nx = (-(bz - az) / l) * w, nz = ((bx - ax) / l) * w; return [ax - nx, az - nz, bx - nx, bz - nz, bx + nx, bz + nz, ax + nx, az + nz]; };
export const osgoode: LandmarkDef = {
  id: 'osgoode-hall', name: 'Osgoode Hall', blurb: 'Home of the Law Society of Ontario since 1832 and of the Court of Appeal. The narrow gates in the iron fence of 1867 are said to have been made to keep cows off the lawn.', x: OX, z: OZ, yaw: 0,
  clear: [[-246, -701, -246, -594, -128, -594, -128, -701]], view: lookFrom(-213, -556, -196, -613),
  build() {
    const lights: PropLight[] = []; for (const x of [-226.9, -219.9, -172.4, -165.4]) lights.push({ pos: P(x, 6.9, -599.6), color: [1, 0.82, 0.58], intensity: 70, range: 15, dir: [0, 0.95, -0.3], cone: 1.1 }); for (const x of [-199.1, -192.7]) lights.push({ pos: P(x, 6.9, -612.9), color: [1, 0.84, 0.62], intensity: 70, range: 14, dir: [0, 1, 0], cone: 1.1 });
    for (const x of [-207.8, -184.2]) lights.push({ pos: P(x, 0.6, -609.5), color: [1, 0.82, 0.6], intensity: 170, range: 26, dir: [0, 0.93, -0.36], cone: 0.95 }); for (const x of [-201.2, -190.6]) lights.push({ pos: P(x, 3.46, -607.3), color: [1, 0.8, 0.55], intensity: 14, range: 11 }); lights.push({ pos: P(CX, 4.9, -612.7), color: [1, 0.8, 0.55], intensity: 9, range: 9 });
    for (const x of GATE_X) for (const s of [-1, 1]) lights.push({ pos: P(x + s * HALF, 4.25, GATE_Z), color: [1, 0.8, 0.55], intensity: 26, range: 11 });
    return {
      geo: build(true), far: build(false), lights,
      buildings: [
        { ...rec(REAR, 0, 14.6, FacadeStyle.LimestoneClassic, { ...buff, hall: 'bankhall' }), holes: [COURT] },
        rec([-169, -661.4, -169, -616, -145, -616, -145, -661.4], 14.6, 18.6, FacadeStyle.LimestoneClassic, { ...buff, roof: RoofKind.Hip }), rec([-170.8, -697.6, -170.8, -663.8, -140, -663.8, -140, -697.6], 14.6, 19.4, FacadeStyle.LimestoneClassic, { ...buff, roof: RoofKind.Hip, seed: 7 }),
        rec([-205, -697.8, -205, -666.2, -176.3, -666.2, -176.3, -697.8], 14.6, 17.8, FacadeStyle.LimestoneClassic, { ...buff, seed: 9 }), rec([-240, -698, -240, -686, -207, -686, -207, -698], 14.6, 17.6, FacadeStyle.LimestoneClassic, { ...buff, seed: 11 }), rec([-192.5, -665.6, -192.5, -651.5, -176.4, -651.5, -176.4, -665.6], 14.6, 19.8, FacadeStyle.LimestoneClassic, { ...buff, seed: 12, roof: RoofKind.Mansard }),
      ],
      solid: [REAR, [-234.5, -621.5, -234.5, -602, -212.4, -602, -212.4, -613.7, -179.8, -613.7, -179.8, -602, -158.1, -602, -158.1, -613.7, -158.1, -628, -234.5, -628], ...[-223.45, -168.95].map((c) => [c - 10.5, -602.2, c - 10.5, -600, c - 5.9, -600, c - 5.9, -598.1, c + 5.9, -598.1, c + 5.9, -600, c + 10.5, -600, c + 10.5, -602.2]), [-203.2, -614, -203.2, -605.3, -188.6, -605.3, -188.6, -614],
        ...RUNS.flatMap((r) => { const o: number[][] = []; for (let i = 0; i + 3 < r.length; i += 2) if (Math.hypot(r[i + 2]! - r[i]!, r[i + 3]! - r[i + 1]!) > 2.4) o.push(strip(r[i]!, r[i + 1]!, r[i + 2]!, r[i + 3]!)); return o; })],
    };
  },
};
