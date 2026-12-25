/**
 * Varsity Centre on Bloor Street: the football field with its blue running track (1898, rebuilt 2007), the concrete stand along the arena with the press box on top, the masts, the score board.
 * The pavilion and the arena are in campus-varsity-halls.ts. Field, track and stand after the map and the photographs; the sheet has only bare ground here.
 */
import { Geo, type V3 } from '../../core/geo.ts';
import { defineMaterial, Emit, M } from '../../core/materials.ts';
import { halls } from './campus-varsity-halls.ts';
import { beam, ccw, Face, lerp, rail, ringRect, shift, slab } from './kit.ts';
import { letters, Plane } from './letters.ts';
import { GL, L } from './mats.ts';
import type { LandmarkBuild, LandmarkDef, Piece } from './types.ts';

const F = {
  turf: defineMaterial('varsity.turf', { color: [0.155, 0.235, 0.1], rough: 0.96, tex: 'grass', texSize: 2.2 }),
  lane: defineMaterial('varsity.lane', { color: [0.17, 0.27, 0.385], rough: 0.92 }),
  apron: defineMaterial('varsity.apron', { color: [0.075, 0.115, 0.215], rough: 0.92 }),
  zone: defineMaterial('varsity.endzone', { color: [0.045, 0.075, 0.175], rough: 0.96, tex: 'grass', texSize: 2.2 }),
  line: defineMaterial('varsity.line', { color: [0.86, 0.87, 0.87], rough: 0.9 }),
  gold: defineMaterial('varsity.goal', { color: [0.82, 0.6, 0.08], rough: 0.5 }),
  bench: defineMaterial('varsity.bench', { color: [0.66, 0.68, 0.7], rough: 0.42, metal: 0.55 }),
  blue: defineMaterial('varsity.blue', { color: [0.07, 0.16, 0.42], rough: 0.55 }),
  flood: defineMaterial('varsity.flood', { color: [0.86, 0.87, 0.88], rough: 0.3, emissive: [0.95, 0.97, 1], emit: 9, channel: Emit.Night, noSnow: true }),
  screen: defineMaterial('varsity.screen', { color: [0.03, 0.035, 0.045], rough: 0.35, emissive: [0.95, 0.75, 0.3], emit: 0.05, channel: Emit.Always, noSnow: true }),
} as const;
export const VX = -297.9, VZ = 106.2; const C = 42.2, R0 = 36.5, LANE = 1.22, HALF = 29.72, GOAL = 50.3, DEAD = 68.58;
/** Seats of the stand, from north to south: the gaps are stairs. */ const BANKS = [[-76, -67.1], [-65.8, -54.6], [-53.4, -43], [-41.8, -30.6], [-29.4, -19], [-17.8, -6.6], [-5.4, 5], [6.1, 17.4], [18.6, 29], [30.1, 41.4], [42.6, 53], [54.1, 65.4], [66.6, 75.5]] as const;
const ROWS = 17, SX = 53.3, DX = 0.84, SY = 2.2, DY = 0.45, N0 = -76, N1 = 75.5;

/** The track's rounded shape at distance r from its two centres, against the clock. */
const oval = (r: number, n: number): number[] => { const out: number[] = []; for (const s of [-1, 1]) for (let i = 0; i <= n; i++) { const t = (i / n) * Math.PI + (s > 0 ? Math.PI : 0); out.push(Math.cos(t) * r, s * C - Math.sin(t) * r); } return out; };
function hoop(g: Geo, a: number, b: number, n: number, y: number): void { const p = oval(a, n), q = oval(b, n), m = p.length / 2; for (let i = 0; i < m; i++) { const j = (i + 1) % m; g.quad([p[i * 2]!, y, p[i * 2 + 1]!], [q[i * 2]!, y, q[i * 2 + 1]!], [q[j * 2]!, y, q[j * 2 + 1]!], [p[j * 2]!, y, p[j * 2 + 1]!]); } }
const strip = (g: Geo, x0: number, z0: number, x1: number, z1: number, y: number): void => { g.quad([x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0]); };

function field(g: Geo, hi: boolean, ink: Geo): void {
  const n = hi ? 36 : 6; g.use(F.apron).cap(ccw(shift([-317, 15.4, -267.9, 15.7, -262.4, 22.3, -254.4, 30.4, -249.1, 30.4, -249.1, 180.6, -254.3, 182.8, -260, 186.4, -262.8, 181.4, -288, 197, -330, 196.3, -327.6, 186.8, -332.9, 182.2, -337, 186.5, -344.2, 187.8, -345.8, 165.4, -344.5, 45, -342.2, 44.8, -335.9, 34.3, -325.9, 24.7, -317, 19.5], -VX, -VZ)), 0.17);
  g.use(F.lane); hoop(g, R0, R0 + LANE * 8, n, 0.195);
  const core = oval(R0 - 0.6, n), green: number[] = []; for (let i = 0; i < core.length; i += 2) green.push(core[i]!, Math.max(-DEAD - 1.4, Math.min(DEAD + 1.4, core[i + 1]!))); g.use(F.turf).cap(green, 0.2);
  // end zones: cut corners, as on the map
  const cut = (s: number): number[] => ccw([-HALF, s * GOAL, HALF, s * GOAL, HALF, s * 62.6, 25.4, s * DEAD, -25.4, s * DEAD, -HALF, s * 62.6]); g.use(F.zone); for (const s of [-1, 1]) g.cap(cut(s), 0.225);
  if (!hi) return; const y = 0.25, w = 0.06; ink.use(F.line); for (let k = 0; k <= 8; k++) hoop(ink, R0 + LANE * k - 0.035, R0 + LANE * k + 0.035, n, 0.22);
  for (const s of [-1, 1]) { strip(ink, s * HALF - w, -62.6, s * HALF + w, 62.6, y); strip(ink, -25.4, s * DEAD - w, 25.4, s * DEAD + w, y); for (const e of [-1, 1]) { const a: V3 = [e * HALF, y, s * 62.6], b: V3 = [e * 25.4, y, s * DEAD]; beam(ink, a, b, 0.12, 0.004, [0, 1, 0], false); } }
  for (let k = -11; k <= 11; k++) { const z = (k * GOAL) / 11; strip(ink, -HALF, z - w, HALF, z + w, y); for (const s of [-1, 1]) strip(ink, s * 7.75 - 0.3, z + 2.2, s * 7.75 + 0.3, z + 2.3, y); }
  for (let k = -10; k <= 10; k += 2) { const z = (k * GOAL) / 11, t = String((11 - Math.abs(k)) * 5); for (const s of [-1, 1]) letters(ink, new Plane([s * 21.5, y - 0.004, z], [0, 0, -s], [-s, 0, 0]), 'geo', t, 0, 0, 1.9, { center: true, tol: 0.03 }); }
  ink.use(F.line); letters(ink, new Plane([0, y, -57.2], [1, 0, 0], [0, 0, -1]), 'geo', 'VARSITY BLUES', 0, 0, 5.2, { center: true, tol: 0.02 }); letters(ink, new Plane([0, y, 57.2], [-1, 0, 0], [0, 0, 1]), 'geo', 'VARSITY BLUES', 0, 0, 5.2, { center: true, tol: 0.02 });
  // the football pitch inside, drawn in yellow
  ink.use(F.gold); for (const s of [-1, 1]) { strip(ink, s * 32 - 0.05, -50.2, s * 32 + 0.05, 50.2, y); strip(ink, -20.1, s * 33.7 - 0.05, 20.1, s * 33.7 + 0.05, y); for (const e of [-1, 1]) strip(ink, e * 20.1 - 0.05, s > 0 ? 33.7 : -50.2, e * 20.1 + 0.05, s > 0 ? 50.2 : -33.7, y); } for (let i = 0; i < 24; i++) { const a = (i / 24) * 6.2832, b = ((i + 1) / 24) * 6.2832, P = (t: number, r: number): V3 => [Math.cos(t) * r, y + 0.004, -Math.sin(t) * r]; ink.quad(P(a, 9.1), P(a, 9.2), P(b, 9.2), P(b, 9.1)); }
}
function goals(g: Geo): void {
  for (const s of [-1, 1]) { const z = s * GOAL, b = s * (GOAL + 2); g.use(F.blue).cylinder([0, 0.2, b], [0, 2, b], 0.26, 0.26, 8, true); g.use(F.gold); g.cylinder([0, 2, b], [0, 2.6, b], 0.08, 0.08, 6, false); g.tube([[0, 2.5, b], [0, 2.95, b - s * 0.4], [0, 3.05, b - s * 1.1], [0, 3.05, z]], 0.08, 6); g.cylinder([-2.82, 3.05, z], [2.82, 3.05, z], 0.06, 0.06, 6, true); for (const e of [-1, 1]) g.cylinder([e * 2.82, 3.05, z], [e * 2.82, 12.2, z], 0.05, 0.05, 6, true); }
}

function stand(g: Geo, hi: boolean, seats: Geo): void {
  const X = (k: number): number => SX + k * DX, Y = (k: number): number => SY + k * DY, xe = X(ROWS), ye = Y(ROWS), n = hi ? ROWS : 1; g.use(M.concrete);
  if (hi) for (let k = 0; k < ROWS; k++) { const f = Face.from(X(k), N0, X(k), N1), v0 = k ? Y(k) : 1.5; g.quad(f.p(0, v0), f.p(f.len, v0), f.p(f.len, Y(k + 1)), f.p(0, Y(k + 1))); strip(g, X(k), N0, X(k + 1), N1, Y(k + 1)); }
  else { g.quad([SX, 1.5, N0], [SX, 1.5, N1], [SX, SY, N1], [SX, SY, N0]); g.use(F.bench); g.quad([SX, SY, N0], [SX, SY, N1], [xe, ye, N1], [xe, ye, N0]); g.use(M.concrete); }
  // under it: the sloping slab, the rakers on their columns, both ends with the stepped wall
  g.quad([xe, ye - 1, N0], [xe, ye - 1, N1], [SX, SY - 0.95, N1], [SX, SY - 0.95, N0]); const back = Face.from(xe, N1, xe, N0); g.quad(back.p(0, 0), back.p(back.len, 0), back.p(back.len, ye), back.p(0, ye)); if (hi) { const inn = back.back(-0.25); g.quad(inn.p(0, 0), inn.p(inn.len, 0), inn.p(inn.len, ye - 1), inn.p(0, ye - 1)); }
  for (const [z, s] of [[N0, -1], [N1, 1]] as const) for (let k = 0; k < n; k++) { const a = hi ? X(k) : SX, b = hi ? X(k + 1) : xe, lo = (x: number): number => lerp(SY - 0.95, ye - 1, (x - SX) / (xe - SX)), t = Y(k + 1) + (hi ? 0.95 : 0), u = hi ? t : ye; const A: V3 = [a, lo(a), z], B: V3 = [b, lo(b), z], D: V3 = [b, u, z], E: V3 = [a, hi ? t : SY, z]; if (s < 0) g.quad(B, A, E, D); else g.quad(A, B, D, E); if (!hi) continue; const w = z - s * 0.2, q = Y(k + 1), i = [a, b].map((x): V3[] => [[x, q, w], [x, t, w]]); if (s < 0) g.quad(i[0]![0]!, i[1]![0]!, i[1]![1]!, i[0]![1]!); else g.quad(i[1]![0]!, i[0]![0]!, i[0]![1]!, i[1]![1]!); strip(g, a, Math.min(z, w), b, Math.max(z, w), t); const f = Face.from(a, Math.min(z, w), a, Math.max(z, w)); g.quad(f.p(0, k ? Y(k) + 0.95 : 1.5), f.p(f.len, k ? Y(k) + 0.95 : 1.5), f.p(f.len, t), f.p(0, t)); }
  // the walk in front
  const deck = ringRect(48.9, N0, SX, N1); g.use(M.concrete).cap(deck, 1.5); const face = Face.from(48.9, N0, 48.9, N1); g.quad(face.p(0, 0), face.p(face.len, 0), face.p(face.len, 1.5), face.p(0, 1.5)); for (const f of [Face.from(SX, N0, 48.9, N0), Face.from(48.9, N1, SX, N1)]) g.quad(f.p(0, 0), f.p(f.len, 0), f.p(f.len, 1.5), f.p(0, 1.5));
  if (hi) {
    for (let i = 0; i <= 13; i++) { const z = i === 0 ? N0 + 0.35 : i === 13 ? N1 - 0.35 : (BANKS[i - 1]![1] + BANKS[i]![0]) / 2; g.use(M.concrete); beam(g, [54.2, 1.15, z], [67.2, 8, z], 0.5, 0.95); g.box(57.4, 1.4, z, 0.6, 2.8, 0.6, 'yY'); g.box(66.6, 3.8, z, 0.6, 7.6, 0.6, 'yY'); }
    seats.use(F.bench); for (const [a, b] of BANKS) for (let k = 0; k < ROWS; k++) { if (k > 10 && a > -18 && b < 13) continue; const x = X(k) + 0.42, y = Y(k + 1) + 0.42, f = Face.from(x, a + 0.1, x, b - 0.1); seats.quad(f.p(0, y - 0.1), f.p(f.len, y - 0.1), f.p(f.len, y), f.p(0, y)); strip(seats, x, a + 0.1, x + 0.28, b - 0.1, y); }
    seats.use(M.concrete); for (let i = 0; i < 12; i++) for (let k = 1; k < ROWS; k++) { const a = BANKS[i]![1] + 0.1, b = BANKS[i + 1]![0] - 0.1, x = X(k) - 0.4, y = Y(k) + DY / 2, f = Face.from(x, a, x, b); if (k > 11 && a > -18 && b < 13) continue; seats.quad(f.p(0, Y(k)), f.p(f.len, Y(k)), f.p(f.len, y), f.p(0, y)); strip(seats, x, a, X(k), b, y); }
    rail(g, [[SX, 1.5, N0 + 0.1], [49, 1.5, N0 + 0.1], [49, 1.5, N1 - 0.1], [SX, 1.5, N1 - 0.1]], 1.1, { every: 3, bars: 3, metal: M.galvanised }); rail(g, [[xe - 0.1, ye, N0 + 0.2], [xe - 0.1, ye, -18]], 1.1, { every: 3, bars: 3, metal: M.galvanised }); rail(g, [[xe - 0.1, ye, 12.6], [xe - 0.1, ye, N1 - 0.2]], 1.1, { every: 3, bars: 3, metal: M.galvanised });
  }
  // press box: a brick block, then the glazed gallery
  g.use(M.brickRed).box(65.1, 10.7, -14.9, 5.2, 7.4, 5.8, 'y'); g.use(L.frameWhite); g.box(65.2, 8.6, 0.2, 5, 3, 24.4, 'y'); g.box(65.2, 13.25, 0.2, 5.4, 0.5, 24.6); g.use(GL.dark); const pf = Face.from(62.7, -12, 62.7, 12.4); g.quad(pf.p(0, 10.1), pf.p(pf.len, 10.1), pf.p(pf.len, 13), pf.p(0, 13)); const ps = Face.from(62.7, 12.4, 67.7, 12.4); g.quad(ps.p(0, 10.1), ps.p(ps.len, 10.1), ps.p(ps.len, 13), ps.p(0, 13)); g.use(L.frameWhite); const pb = Face.from(67.7, 12.4, 67.7, -12); g.quad(pb.p(0, 10.1), pb.p(pb.len, 10.1), pb.p(pb.len, 13), pb.p(0, 13)); if (hi) for (let i = 0; i <= 16; i++) slab(g, pf, (i * pf.len) / 16 - 0.05, 10.1, (i * pf.len) / 16 + 0.05, 13, 0, 0.08, 'tb');
}
/** The end on Bloor Street: a red wall with the name under the first rows, dark ticket windows behind. */
function bloor(g: Geo, hi: boolean): void {
  g.use(M.brickRed); g.box(61.5, 1.65, -75.2, 5.2, 3.3, 0.5, 'y'); const f = Face.from(64.1, -75.45, 58.9, -75.45); if (hi) { g.use(L.letterWhite); letters(g, f, 'geo', 'VARSITY CENTRE', f.len / 2, 2.35, 0.46, { center: true, depth: 0.05, d: 0.02, tol: 0.02 }); g.use(GL.dark).box(55.6, 1.5, -73.5, 5.4, 2.6, 0.2, 'y'); g.use(M.concrete).box(55.6, 1.35, -72, 6.4, 2.7, 2.8, 'yY'); }
  // the wall towards the street and its corner by the college
  g.use(M.brickRed); const wall = shift([-341.9, 44, -335.9, 34, -325.9, 24.4, -317, 19.2, -317, 14.6, -268, 14.9], -VX, -VZ); for (let i = 0; i + 3 < wall.length; i += 2) { const a = Face.from(wall[i + 2]!, wall[i + 3]!, wall[i]!, wall[i + 1]!), t = i >= 8 ? 1.3 : 2.5; beam(g, a.p(-0.12, t / 2, -0.15), a.p(a.len + 0.12, t / 2, -0.15), 0.3, t); g.use(M.concrete); beam(g, a.p(-0.16, t + 0.06, -0.15), a.p(a.len + 0.16, t + 0.06, -0.15), 0.42, 0.12); g.use(M.brickRed); if (hi && i >= 8) rail(g, [[wall[i]!, t + 0.12, wall[i + 1]! + 0.15], [wall[i + 2]!, t + 0.12, wall[i + 3]! + 0.15]], 1.2, { every: 2.4, bars: 4, metal: L.frameDark }); }
}

function board(g: Geo, hi: boolean): void {
  const c = shift([-333.2, 28], -VX, -VZ), f = Face.from(c[0]! - 4.9, c[1]! + 4.4, c[0]! + 4.9, c[1]! - 4.4), W = f.len; g.use(M.galvanised); for (const u of [3, W - 3]) { const p = f.p(u, 0, -0.45); g.cylinder(p, [p[0], 5, p[2]], 0.3, 0.3, hi ? 10 : 4, false); }
  g.use(F.blue); slab(g, f, 0, 4.6, W, 12.4, -0.9, 0); g.use(F.screen); g.quad(f.p(2.6, 6, 0.03), f.p(W - 2.6, 6, 0.03), f.p(W - 2.6, 10.4, 0.03), f.p(2.6, 10.4, 0.03)); if (!hi) return; g.use(L.letterWhite); letters(g, f, 'geo', 'VARSITY STADIUM', W / 2, 11, 0.72, { center: true, d: 0.02, tol: 0.02 }); letters(g, f, 'geo', 'HOME OF THE VARSITY BLUES', W / 2, 5.1, 0.42, { center: true, d: 0.02, tol: 0.03 }); for (const u of [0.35, W - 2.25]) g.quad(f.p(u, 6, 0.03), f.p(u + 1.9, 6, 0.03), f.p(u + 1.9, 10.4, 0.03), f.p(u, 10.4, 0.03));
}
function masts(g: Geo, hi: boolean): void {
  const lamp = (x: number, y: number, z: number, s: number): void => { const w = 0.34, a: V3 = [x, y - 0.3, z - w], b: V3 = [x, y - 0.3, z + w], c: V3 = [x - s * 0.32, y + 0.3, z + w], d: V3 = [x - s * 0.32, y + 0.3, z - w]; g.use(F.flood); if (s > 0) g.quad(a, b, c, d); else g.quad(b, a, d, c); g.use(M.galvanised); if (s > 0) g.quad(b, a, d, c); else g.quad(a, b, c, d); };
  // racks over the stand, two posts each; the lamps look west
  for (const z of [-60, -30, 30, 60]) { g.use(M.galvanised); for (const e of [-1, 1]) g.cylinder([66.9, 0, z + e * 3], [66.9, 25.4, z + e * 3], 0.3, 0.2, hi ? 10 : 4, false); if (!hi) { g.use(F.flood).box(66.2, 24.6, z, 0.5, 1.9, 12); continue; } for (const y of [23.9, 25.3]) { g.use(M.galvanised).box(66.5, y, z, 0.16, 0.16, 12.4); for (let i = 0; i < 12; i++) lamp(66.25, y, z - 5.7 + i * 1.036, 1); } }
  // single masts along Devonshire Place
  for (const z of [-58, 0, 58]) { g.use(M.galvanised).cylinder([-49.3, 0, z], [-49.3, 31, z], 0.34, 0.18, hi ? 10 : 4, true); if (!hi) { g.use(F.flood).box(-49, 29.4, z, 0.5, 4, 4.4); continue; } for (let r = 0; r < 5; r++) { const y = 27.8 + r * 0.85; g.use(M.galvanised).box(-49, y, z, 0.12, 0.12, 4.4); for (let i = 0; i < 6; i++) lamp(-48.75, y, z - 1.9 + i * 0.76, -1); } }
}
function extras(g: Geo): void {
  // team benches in their shelters, jump pits, hurdles by the wall
  for (const z of [-14, 14]) { for (const u of [0, 4, 8, 12]) g.box(-34.9, 1.2, z - 6 + u, 1.5, 0.06, 0.06); g.use(L.panelWhite); g.quad2([-35.6, 0.2, z - 6], [-35.6, 0.2, z + 6], [-35.4, 2, z + 6], [-35.4, 2, z - 6]); g.quad2([-35.4, 2, z - 6], [-35.4, 2, z + 6], [-34, 2.35, z + 6], [-34, 2.35, z - 6]); g.use(F.blue).box(-34.9, 0.62, z, 0.4, 0.08, 11.4); g.use(M.galvanised); for (const u of [-5, 0, 5]) g.box(-34.9, 0.4, z + u, 0.3, 0.4, 0.06, 'yY'); }
  g.use(M.concrete); strip(g, -8, -DEAD - 9.4, 1, -DEAD - 6.6, 0.2); g.use(L.panelWhite); for (const s of [-1, 1]) { g.box(s * 3.66, 1.42, s * 47.2, 0.1, 2.44, 0.1, 'y'); } 
}

function model(hi: boolean): { geo: Geo; ink: Geo; seats: Geo } { const g = new Geo(), ink = new Geo(), seats = new Geo(); field(g, hi, ink); stand(g, hi, seats); bloor(g, hi); board(g, hi); masts(g, hi); if (hi) { goals(g); extras(g); } halls(g, hi); return { geo: g, ink, seats }; }

export const varsity: LandmarkDef = {
  id: 'varsity', name: 'Varsity Centre', blurb: 'The university has played football here since 1898. Eight blue lanes run round the field; the arena behind the stand is from 1926.',
  x: VX, z: VZ, yaw: 0, clear: [[-246, 29.1, -246, 181.7, -230.4, 181.9, -230.4, 185.2, -202.1, 185.6, -202, 174.9, -186.3, 175.2, -185.1, 94.9, -186.3, 89.2, -229.6, 88.7, -229.7, 29.4], [-346.6, 190.8, -346.5, 201.6, -284, 202.5, -279.7, 202.2, -231, 202.9, -230.7, 186.5, -247.6, 186.6, -254.1, 183.2, -262.7, 181.6, -288, 197.2, -329.9, 196.5]], view: { x: -283, z: 24, yaw: Math.PI },
  build(): LandmarkBuild {
    const { geo, ink, seats } = model(true), pieces: Piece[] = [{ id: 'varsity-lines', lods: [ink], maxDist: 260, at: [[0, 0, 0, 0]] }, { id: 'varsity-seats', lods: [seats], maxDist: 230, at: [[0, 0, 0, 0]] }], W = (r: number[]): number[] => shift(r, VX, VZ);
    return { geo, far: model(false).geo, pieces, solid: [W(ringRect(48.9, N0, 67.6, N1)), W(ringRect(67.6, -16.2, 112.8, 79.4)), W(ringRect(49.9, 80.8, 66.9, 97.3)), W([11.7, 94, 35.2, 76.4, 49.9, 81.9, 49.9, 97.3, 14.5, 95.7]), ...[-58, 0, 58].map((z) => W(ringRect(-49.7, z - 0.4, -48.9, z + 0.4)))],
      lights: [{ pos: [30, 15, -34], color: [0.95, 0.97, 1], intensity: 420, range: 60 }, { pos: [30, 15, 34], color: [0.95, 0.97, 1], intensity: 420, range: 60 }, { pos: [-30, 15, -34], color: [0.95, 0.97, 1], intensity: 420, range: 60 }, { pos: [-30, 15, 34], color: [0.95, 0.97, 1], intensity: 420, range: 60 }] };
  },
};
