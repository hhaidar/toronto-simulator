/**
 * Our Lady of Mount Carmel on St. Patrick Street: the church of St. Patrick's parish from 1870 until it built the larger one behind, today a Chinese Catholic parish. Yellow brick under slate,
 * one tall spire before the middle of the east gable, a red door under a crocketed gable, a statue in a niche. Outline, eaves, ridge and the tip of the spire follow the City's survey of 2026,
 * the rest photographs; the west end and the north side are a guess (docs/credits/churches-west.md).
 */
import { Geo, type V2, type V3 } from '../../core/geo.ts';
import { CH, buttress, chevron, corbels, cross, door, facet, hood, hoop, knob, lancet, pierced, plinth, slope, spire, win, type Dress, type Hole, type Win } from './church-kit.ts';
import { Face, beam, clean, lookFrom, rect, ringRect, sheet, slab, text } from './kit.ts';
import { clasp } from './st-andrews.ts';
import type { LandmarkDef, Piece, PropLight } from './types.ts';

const OX = -508, OZ = -1111, F = (ax: number, az: number, bx: number, bz: number): Face => Face.from(ax - OX, az - OZ, bx - OX, bz - OZ), P = (x: number, y: number, z: number): V3 => [x - OX, y, z - OZ], RR = (x0: number, z0: number, x1: number, z1: number): number[] => ringRect(x0 - OX, z0 - OZ, x1 - OX, z1 - OZ);
/** Brick, and the grey-brown stone of its mouldings. */
const BRICK = CH.buff, EDGE = CH.soot, T: Dress = { wall: BRICK, trim: CH.stone, roof: CH.slate, metal: CH.lead };
const light = (c: number, w: number, v0: number, vs: number, o: Partial<Win> = {}): Win => win(c, w, v0, vs, { k: 1.15, label: 0, bars: 3, depth: 0.36, ...o });
const over = (g: Geo, f: Face, q: Win, t = 0.16): void => { g.use(EDGE); hood(g, f, q.c, q.w, q.vs, q.k, 0.1, 0.1 + t, 0.1, 0, 3); };
const course = (g: Geo, f: Face, u0: number, u1: number, v: number, h = 0.2, d = 0.14): void => { g.use(EDGE); slab(g, f, u0, v, u1, v + h, 0, d, 'lr'); };

// ---- tower ------------------------------------------------------------------------------------------------------------------------
const CX = -494.9, CZ = -1111.1, H = 2.55, TOP = 33;
function tower(g: Geo, hi: boolean): void {
  const x = CX - OX, z = CZ - OZ, L = H * 2, c = H; clasp(g, x, z, H, H, 0.98, hi ? [{ y: 8.4, p: 0.55, slope: 0.5 }, { y: 16.6, p: 0.4, slope: 1.1 }, { y: 24.2, p: 0.2, slope: 0.4 }, { y: TOP, p: 0.08 }] : [{ y: 16.6, p: 0.48, slope: 0.9 }, { y: TOP, p: 0.12 }], BRICK, EDGE);
  for (const f of Face.ring(ringRect(x - H, z - H, x + H, z + H))) {
    const east = f.nx > 0.5, west = f.nx < -0.5, side = !east && !west, bell = win(c, 1.95, 24.3, 27.7, { fill: 'louvres', lights: 2, k: 1, label: 0, depth: 0.45, sill: false }), wins: Win[] = side ? [light(c, 0.72, 10, 14.4, { bars: 4 }), light(c, 0.72, 2.6, 5, { bars: 2 })] : [], holes: Hole[] = [bell, ...(west ? [] : [-0.95, 0, 0.95].map((o) => light(c + o, 0.46, 21, 22.2, { fill: 'blind', depth: 0.22, sill: false }))), ...wins];
    if (east) holes.push(door(c, 2.1, 3.5, { sill: 0.6, orders: 2, head: 'oak', door: CH.scarlet, label: 0, tread: 0.32 }), win(c, 1.05, 14.1, 18.3, { fill: 'blind', k: 1, label: 0, depth: 0.55, sill: false }));
    pierced(g, f, hi, T, rect(0, west ? 13 : 0, L, TOP), holes); if (west && !hi) continue; g.use(EDGE); hood(g, f, c, 1.95, 27.7, 1, 0.12, 0.34, 0.14, 0, hi ? 4 : 2); course(g, f, 0.7, L - 0.7, 23.7, 0.26, 0.18); course(g, f, -0.1, L + 0.1, TOP - 0.3, 0.3, 0.2); if (!hi) continue;
    // a small gable at the head of every buttress, a larger one over the bells
    for (const u of [0.42, L - 0.42]) chevron(g, f, u, 1.05, 16.3, 17.9, 0.17, 0.52, EDGE); if (west) continue; for (const q of wins) over(g, f, q); chevron(g, f, c, 3.2, 29, 32.6, 0.18, 0.16, EDGE);
    for (const v of [11.55, 12.5]) course(g, f, 0.9, L - 0.9, v, 0.2, 0.13); course(g, f, 0.9, L - 0.9, 20.4, 0.18, 0.13); if (!east) continue;
    // the statue on its bracket, under a pointed canopy
    g.use(EDGE); hood(g, f, c, 1.05, 18.3, 1, 0.02, 0.2, 0.16, 0, 4); chevron(g, f, c, 1.7, 18.9, 20.35, 0.15, 0.2, EDGE); { const p = f.p(c, 0, 0.05); g.use(CH.stone); g.lathe(p[0], p[2], [[0.12, 12.75], [0.3, 13.2], [0.34, 13.5], [0.55, 13.85], [0.55, 14.05], [0, 14.06]], 8); g.lathe(p[0], p[2], [[0.32, 14.06], [0.37, 14.5], [0.28, 15.9], [0.34, 16.35], [0.13, 16.65], [0.18, 16.9], [0.15, 17.12], [0, 17.25]], 8); }
    // door: painted boards with scrolls of iron, a gable with crockets and a white cross over it
    const w = 1.02, d = -0.72; g.use(CH.scarlet); g.quad(f.p(c - w, 0.68, d), f.p(c + w, 0.68, d), f.p(c + w, 3.3, d), f.p(c - w, 3.3, d)); g.use(CH.iron); slab(g, f, c - 0.012, 0.68, c + 0.012, 3.3, d, d + 0.01, 'lrtb'); for (const s of [-1, 1]) for (const v of [1.15, 2.75]) { slab(g, f, s < 0 ? c - w : c + 0.12, v - 0.03, s < 0 ? c - 0.12 : c + w, v + 0.03, d, d + 0.02, 'lrtb'); for (const o of [0.32, 0.7]) for (const y of [-0.17, 0.17]) hoop(g, f, c + s * o, v + y, 0.1, 0.145, d + 0.02, 6); }
    g.use(BRICK); g.face3(f.p(c - 1.75, 6.1, 0.42), f.p(c + 1.75, 6.1, 0.42), f.p(c, 9.1, 0.42)); g.use(EDGE); g.quad(f.p(c - 1.75, 6.1, 0), f.p(c + 1.75, 6.1, 0), f.p(c + 1.75, 6.1, 0.42), f.p(c - 1.75, 6.1, 0.42)); chevron(g, f, c, 3.9, 6, 9.4, 0.24, 0.64, EDGE); for (const s of [-1, 1]) for (const t of [0.2, 0.42, 0.64, 0.84]) { const p = f.p(c + s * 1.98 * (1 - t), 0, 0.5); knob(g, p[0], p[2], 6.05 + 3.4 * t, 0.36); } { const p = f.p(c, 0, 0.45); knob(g, p[0], p[2], 9.35, 1.1); } cross(g, f, c, 6.6, 0.45, 1.4, CH.stone, { t: 0.15 });
  }
  // stumps at the corners, the broached spire with four small gables
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const px = x + sx * (H - 0.34), pz = z + sz * (H - 0.34); g.use(BRICK); g.box(px, TOP + 0.6, pz, 0.72, 1.3, 0.72, 'yY'); g.use(EDGE); g.cylinder([px, TOP + 1.2, pz], [px, TOP + 2.5, pz], 0.56, 0.02, 4, false); }
  spire(g, hi, { x, z, a: 2.42, y0: TOP, y1: 57.5, mat: CH.slate, trim: CH.lead, rings: [45.5], lucarnes: [[TOP + 1.9, 1.05, 2, 1.7]], broach: [H + 0.1, 2.4], cross: 1.5 });
}

// ---- nave -------------------------------------------------------------------------------------------------------------------------
const RIDGE = 16, EAVE = 9, NZ = -1119.4, SZ = -1101.55, MZ = -1111.05;
/** Row of small arches in the brick that climbs with a gable from its foot a to its head b. */
export function climb(g: Geo, f: Face, a: V2, b: V2, wall: number, step: number): void { g.use(wall); beam(g, f.p(a[0], a[1] - 0.42, 0.05), f.p(b[0], b[1] - 0.42, 0.05), 0.2, 0.34, [0.001, 1, 0], false); const n = Math.round(Math.abs(b[0] - a[0]) / step); for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, c = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t - 1.55; g.use(CH.dusk); sheet(g, f, lancet(c, step * 0.64, y, y + 0.42, 0.8, 2), [], 0.012); g.use(wall); hood(g, f, c, step * 0.64, y + 0.42, 0.8, 0, 0.1, 0.09, 0, 2); } }
/** Half of the east gable beside the tower: coping, and a row of small arches that climbs with it. `out` = the end at the eave is on the left. */
function wing(g: Geo, hi: boolean, f: Face, left: boolean, top: number, holes: Win[]): void {
  const L = f.len, a = left ? 0 : L, b = left ? L : 0, v = (t: number): number => EAVE + (top - EAVE) * t, U = (t: number): number => a + (b - a) * t; pierced(g, f, hi, T, left ? [[0, 0], [L, 0], [L, top], [0, EAVE]] : [[0, 0], [L, 0], [L, EAVE], [0, top]], holes); g.use(EDGE); beam(g, f.p(U(-0.06), v(-0.06) + 0.08, -0.12), f.p(U(1), v(1) + 0.08, -0.12), 0.62, 0.22, [0.001, 1, 0], hi); if (!hi) return;
  climb(g, f, [U(0), v(0)], [U(1), v(1)], BRICK, 0.72);
  for (const q of holes) over(g, f, q); g.use(EDGE); const c0 = Math.min(...holes.map((q) => q.c - q.w / 2)) - 0.25, c1 = Math.max(...holes.map((q) => q.c + q.w / 2)) + 0.25; slab(g, f, c0, 1.95, c1, 2.18, 0, 0.18); plinth(g, f, 0, L, 1, BRICK, 0.12); buttress(g, f, left ? 0 : L - 0.7, left ? 0.7 : L, 0, [{ y: 3.6, p: 0.85, slope: 0.5 }, { y: 6.9, p: 0.45, slope: 0.7 }], { ...T, trim: EDGE }, true);
}
function nave(g: Geo, hi: boolean): void {
  const s = F(-495.8, SZ, -495.8, -1108.4), n = F(-494.4, -1113.8, -494.4, NZ), up = (z: number): number => RIDGE - (Math.abs(z - MZ) * (RIDGE - EAVE)) / (z > MZ ? SZ - MZ : MZ - NZ); wing(g, hi, s, true, up(-1108.4), [light(3, 0.72, 2.2, 5.5), light(4.7, 0.72, 2.2, 6.7)]); wing(g, hi, n, false, up(-1113.8), [light(1.35, 0.72, 2.2, 6.2), light(2.45, 0.76, 2.2, 7), light(3.55, 0.72, 2.2, 5.8)]);
  // long sides: lancets in pairs between buttresses
  const S = F(-523.8, SZ, -495.8, SZ), N = F(-494.4, NZ, -523.9, NZ), bay = 4.6; for (const f of [S, N]) { const south = f === S, us = south ? [11.6, 16.2, 20.8] : [2.6, 7.2, 11.8, 16.4, 21, 25.6], fine = hi && south; pierced(g, f, fine, T, rect(0, 0, f.len, EAVE), us.flatMap((u, i) => [-0.66, 0.66].map((o) => light(u + o, 0.86, 1.9, 6.1, { glass: i % 2 ? CH.amber : CH.blue })))); for (const u of us) for (const q of [u - bay / 2, ...(u === us[us.length - 1] ? [u + bay / 2] : [])]) buttress(g, f, q - 0.32, q + 0.32, 0, [{ y: 3.6, p: 0.75, slope: 0.4 }, { y: 6.4, p: 0.4, slope: 0.7 }], { ...T, trim: EDGE }, false); if (hi) { corbels(g, f, 0, f.len, EAVE - 0.35, south ? 0.62 : 1.24, BRICK, { arched: true, h: 0.5, d: 0.14 }); if (south) { for (const u of us) for (const o of [-0.66, 0.66]) over(g, f, light(u + o, 0.86, 1.9, 6.1), 0.12); plinth(g, f, 0, f.len, 1, BRICK, 0.12); } } }
  // porch on the south side near the tower
  { const z = SZ + 1.5, f = F(-503.1, z, -497.5, z), m = f.len / 2, q = door(m, 1.5, 2.7, { sill: 0.3, orders: 1, head: 'glass', door: CH.stone, label: 0 }); pierced(g, f, hi, T, [[0, 0], [f.len, 0], [f.len, 4.2], [m, 8.6], [0, 4.2]], [q]); g.use(BRICK); for (const [a, b] of [[F(-503.1, SZ, -503.1, z), 0], [F(-497.5, z, -497.5, SZ), 1]] as const) { void b; g.quad(a.p(0, 0), a.p(a.len, 0), a.p(a.len, 4.2), a.p(0, 4.2)); } slope(g, hi, P(-503.4, 3.75, z + 0.25), P(-503.4, 3.75, SZ), P(-500.3, 8.65, SZ), P(-500.3, 8.65, z + 0.25), CH.slate); slope(g, hi, P(-497.2, 3.75, SZ), P(-497.2, 3.75, z + 0.25), P(-500.3, 8.65, z + 0.25), P(-500.3, 8.65, SZ), CH.slate); if (hi) chevron(g, f, m, f.len + 0.7, 3.75, 8.75, 0.2, 0.27, EDGE); }
  // roof: two long slopes, three short ones over the end of the choir
  const o = 0.35, d = (RIDGE - EAVE) / (SZ - MZ) * o; slope(g, hi, P(-523.8, EAVE - d, SZ + o), P(-496, EAVE - d, SZ + o), P(-496, RIDGE, MZ), P(-523.8, RIDGE, MZ), CH.slate, { gutter: EDGE }); slope(g, hi, P(-494.6, EAVE - d, NZ - o), P(-523.8, EAVE - d, NZ - o), P(-523.8, RIDGE, MZ), P(-494.6, RIDGE, MZ), CH.slate, { gutter: EDGE });
  const E: V2[] = [[-523.8, NZ], [-523.9, -1116.8], [-527.9, -1113.7], [-527.9, -1107.3], [-523.8, -1104.3], [-523.8, SZ]]; for (let i = 0; i + 1 < E.length; i++) { const [a, b] = [E[i]!, E[i + 1]!], f = F(a[0], a[1], b[0], b[1]); pierced(g, f, false, T, rect(0, 0, f.len, EAVE), f.len > 4 ? [light(f.len / 2, 1, 2.6, 6.2)] : []); g.use(CH.slate); if (i > 0 && i < 4) facet(g, P(-520, 5, MZ), f.p(-0.1, EAVE - 0.3, 0.35), f.p(f.len + 0.1, EAVE - 0.3, 0.35), P(-523.8, RIDGE, MZ)); else { const t: V3 = P(-523.8, RIDGE, MZ); g.use(BRICK); g.face3(f.p(0, EAVE), f.p(f.len, EAVE), t); } }
  for (const x of [-503, -512.5]) { const p = P(x, 0, MZ + 1.2); g.use(CH.oak); g.cylinder([p[0], 14.6, p[2]], [p[0], 16, p[2]], 0.3, 0.3, 8, false); g.cylinder([p[0], 16, p[2]], [p[0], 16.55, p[2]], 0.5, 0.12, 8, 'top'); }
  // low sacristy at the south-west corner
  const y = F(-523.6, -1096.55, -514.45, -1096.55); g.use(BRICK); g.extrude(RR(-523.6, SZ, -514.45, -1096.55), 0, 5.7, { bottom: false, topMat: CH.lead }); course(g, y, -0.1, y.len + 0.1, 5.6, 0.25, 0.14); g.use(CH.blue); for (const u of [2, 4.6, 7.2]) sheet(g, y, lancet(u, 0.9, 1.6, 3.4, 1, 2), [], 0.02);
}

/** Two black boards beside the door; the letters are ours, plain. */
function boards(): Geo { const g = new Geo(), f = F(CX + H + 0.56, CZ + 3.1, CX + H + 0.56, CZ - 3.1), L = f.len; for (const c of [0.58, L - 0.58]) { g.use(CH.iron); slab(g, f, c - 0.38, 0.75, c + 0.38, 4.05, 0, 0.06); } const t = { center: true, face: CH.amber, weight: 0.17, d: 0.065, depth: 0 }; ['OUR', 'LADY', 'OF', 'MOUNT', 'CARMEL', 'CHURCH'].forEach((s, i) => text(g, f, s, L - 0.58, 3.2 - i * 0.42, s.length > 5 ? 0.115 : 0.135, t)); for (const [i, s] of ['OPEN', 'FOR', 'PRAYER', 'DAILY'].entries()) text(g, f, s, 0.58, 3 - i * 0.42, s.length > 5 ? 0.115 : 0.135, t); for (const c of [0.58, L - 0.58]) cross(g, f, c, 3.5, 0.08, 0.42, CH.amber); return clean(g); }
const PIECES = (): Piece[] => [{ id: 'mount-carmel-boards', lods: [boards()], maxDist: 80, at: [[0, 0, 0, 0]] }];
function build(hi: boolean): Geo { const g = new Geo(); tower(g, hi); nave(g, hi); return clean(g); }

export const mountCarmel: LandmarkDef = {
  id: 'mount-carmel', name: 'Our Lady of Mount Carmel', blurb: 'Built in 1870 for the Irish parish of St. Patrick\'s, later the church of Italian and now of Chinese Catholics. Its slate spire once stood high over the whole ward.', x: OX, z: OZ, yaw: 0,
  clear: [ringRect(-529, -1121, -490, -1097)], view: lookFrom(-466, -1098, -497, -1110),
  build() {
    const f = F(CX + H, CZ + H, CX + H, CZ - H), lights: PropLight[] = [{ pos: f.p(H, 5.4, 1), color: [1, 0.8, 0.55], intensity: 14, range: 9 }];
    return { geo: build(true), far: build(false), pieces: PIECES(), lights, solid: [RR(-498, -1114.2, -491.8, -1108), RR(-523.9, -1119.4, -496, -1101.5), RR(-527.9, -1114, -523.8, -1107), RR(-523.6, -1101.5, -514.4, -1096.5), RR(-503.1, -1101.6, -497.5, -1100)].map((r) => r.map((v, i) => v + (i % 2 ? OZ : OX))) };
  },
};
