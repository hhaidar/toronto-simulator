/**
 * Princess of Wales Theatre, 300 King Street West (Lett/Smith, 1993), the last big theatre built in Toronto in the century. Three-part front: limestone
 * on granite at both ends, four storeys of glass between them with the lobby and its balconies behind, a band with the name over paired
 * glass doors, a canopy of steel and glass. On Pearl Street the fly tower wears a painted wall: an abstract of our own.
 */
import { Geo, rng, type V2 } from '../../core/geo.ts';
import { defineMaterial, M } from '../../core/materials.ts';
import { beam, clean, Face, lerp, lookFrom, rect, sheet, shift, slab, sweep, TAU, text, window } from './kit.ts';
import { joints } from './classic.ts';
import { letters } from './letters.ts';
import { GL, L } from './mats.ts';
import { banner, bill, block, DARK, GILT, GLOW, INKS, leaves, OPAL, pane, ROOF, row, STEEL } from './playhouse.ts';
import type { LandmarkDef, PropLight } from './types.ts';

const OX = -635.8, OZ = -197, R = (...r: number[]): number[] => shift(r, -OX, -OZ), F = (ax: number, az: number, bx: number, bz: number): Face => Face.from(ax - OX, az - OZ, bx - OX, bz - OZ);
const LIME = defineMaterial('lm.pw.limestone', { color: [0.76, 0.715, 0.62], rough: 0.8, tex: 'plaster' }), JOINT = defineMaterial('lm.pw.joint', { color: [0.52, 0.48, 0.41], rough: 0.95 }), BASE = defineMaterial('lm.pw.granite', { color: [0.33, 0.27, 0.25], rough: 0.32, tex: 'granite' }), BAND = defineMaterial('lm.pw.band', { color: [0.11, 0.095, 0.08], rough: 0.4, metal: 0.5 });
const BRICK = defineMaterial('lm.pw.brick', { color: [0.5, 0.4, 0.325], rough: 0.9, tex: 'brick_buff' });
const paint = (n: string, color: [number, number, number]): number => defineMaterial(`lm.pw.paint.${n}`, { color, rough: 0.75 });
const PAINTS = [paint('red', [0.72, 0.1, 0.08]), paint('blue', [0.07, 0.17, 0.5]), paint('yellow', [0.88, 0.66, 0.1]), paint('green', [0.06, 0.4, 0.27]), paint('pink', [0.86, 0.42, 0.48]), paint('orange', [0.86, 0.33, 0.07]), paint('cream', [0.86, 0.82, 0.7]), paint('sky', [0.32, 0.6, 0.74]), paint('black', [0.04, 0.04, 0.05])], GROUNDS = [PAINTS[6]!, paint('sand', [0.78, 0.66, 0.46]), paint('haze', [0.62, 0.72, 0.76]), paint('blush', [0.84, 0.68, 0.62])];

/** Front line, ends; the glass middle from C0 to C1 in five bays. */
const Z = -169.5, W = -660, E = -611.5, ZB = -184.8, C0 = 8.2, C1 = 40.3, BAY = (C1 - C0) / 5, axis = (i: number): number => C0 + BAY * i, TOP = 19.3, IN = 0.45;

function front(g: Geo, hi: boolean): void {
  const f = F(W, Z, E, Z), len = f.len, attic = 17.05;
  // glass: ground floor with doors in the three middle bays, bills in the outer ones, tall panes above the name band
  const q = f.sub(C0, C1, 0, -IN); if (hi) { pane(g, q, 'princess', 0, 0.15, q.len, 4.6); pane(g, q, 'princess', 0, 5.7, q.len, attic); } else { g.use(GL.warm); sheet(g, q, rect(0, 0.15, q.len, attic)); }
  g.use(BAND); slab(g, f, C0, 4.55, C1, 5.75, -IN, 0.1, 'lr'); g.use(STEEL); if (hi) for (const v of [9.95, 14.8]) slab(g, f, C0, v - 0.22, C1, v + 0.1, -IN, -0.22, 'lr');
  for (let i = 0; i <= 5; i++) { const u = axis(i), a = i ? u - 0.42 : u, b = i < 5 ? u + 0.42 : u; g.use(LIME); slab(g, f, a, 5.7, b, attic, -IN, 0, 'tb'); slab(g, f, a, 0.1, b, 4.6, -IN, 0, 'tb'); if (hi) { g.use(BASE); slab(g, f, a - 0.02, 0.1, b + 0.02, 1.1, -IN, 0.05, 'b'); if (i && i < 5) { g.use(LIME); slab(g, f, u - 0.62, attic - 0.45, u + 0.62, attic, -IN + 0.02, 0.12, 't'); slab(g, f, u - 0.52, 5.75, u + 0.52, 6.25, -IN + 0.02, 0.08, 'b'); } } }
  if (hi) {
    for (const i of [1, 2, 3]) { const c = axis(i + 0.5); leaves(g, f, c - 2.04, 4, { d: -IN, h: 2.6 }); g.use(STEEL); for (const s of [-1, 1]) slab(g, f, c + s * 2.1 - 0.05, 0.15, c + s * 2.1 + 0.05, 4.55, -IN, -IN + 0.12, 'tb'); slab(g, f, axis(i) + 0.42, 2.72, axis(i + 1) - 0.42, 2.8, -IN, -IN + 0.08, 'lr'); }
    bill(g, f.sub(0, len, 0, -IN + 0.06), axis(0) + 1.25, 0.95, 'sea', 'ochre', ['CYRANO DE', 'BERGERAC']); bill(g, f.sub(0, len, 0, -IN + 0.06), axis(0) + 3.55, 0.95, 'paper', 'red', ['THE', 'SEAGULL']); bill(g, f.sub(0, len, 0, -IN + 0.06), axis(4) + 1.45, 0.95, 'ochre', 'ink', ['HEDDA', 'GABLER']); bill(g, f.sub(0, len, 0, -IN + 0.06), axis(4) + 3.75, 0.95, 'plum', 'ochre', ['THE CHERRY', 'ORCHARD']);
    letters(g, f, 'roman', 'PRINCESS OF WALES THEATRE', (C0 + C1) / 2, 4.77, 0.74, { center: true, face: OPAL, side: STEEL, depth: 0.06, d: 0.1, tol: 0.025, track: 0.2 });
  }
  // limestone ends on granite: windows on the outer side, a tall banner on the inner one
  for (const s of [0, 1]) {
    const a = s ? C1 : 0, b = s ? len : C0, m = (u: number): number => (s ? len - u : u), lo = (u: number, w: number): number => (s ? len - u - w : u), wins: V2[][] = [rect(lo(1.1, 2.5), 1.45, lo(1.1, 2.5) + 2.5, 4.05), ...[6.5, 11.1, 14.6].map((v, k) => rect(lo(1.1, 2.5), v, lo(1.1, 2.5) + 2.5, v + (k === 1 ? 2.5 : 2.4)))];
    g.use(LIME); sheet(g, f, rect(a, 0.1, b, 17.6), hi ? wins : []); if (hi) { for (const [p, w] of [[a, lo(1.1, 2.5)], [lo(1.1, 2.5) + 2.5, b]] as [number, number][]) joints(g, f, [[p, w]], 1.1, 17.4, 0.92, JOINT, { up: 1.5 }); wins.forEach((l, k) => { window(g, f, l, { glass: k === 0 ? GL.warm : k === 2 ? GL.cool : GL.dim, frame: STEEL, depth: 0.34, t: 0.07, mullions: 1, transoms: [0.72], bar: 0.05 }, LIME); g.use(BASE); slab(g, f, l[0]![0] - 0.1, l[0]![1] - 0.12, l[1]![0] + 0.1, l[0]![1], 0, 0.09, 'lr'); }); } else for (const l of wins) { g.use(GL.dim); sheet(g, f, l, [], 0.03); }
    g.use(BASE); slab(g, f, a, 0.1, b, 1.1, 0, 0.06, 'b'); g.use(LIME); slab(g, f, a, 5.0, b, 5.3, 0, 0.1, 'lr'); const u = Math.min(m(4.6), m(7.4)); if (!hi) { g.use(INKS[s ? 'sea' : 'red']); sheet(g, f, rect(u, 6.4, u + 2.8, 15.8), [], 0.12); continue; }
    if (s) banner(g, f, u, 6.4, 2.8, 9.4, 'sea', 'ochre', 'paper', ['A NIGHT', 'IN VENICE'], 0.4, 'SPRING 2027'); else banner(g, f, u, 6.4, 2.8, 9.4, 'red', 'paper', 'paper', ['THE PIRATES', 'OF PENZANCE'], 0.3, 'NOW PLAYING');
  }
  // attic and flat steel cornice right across
  g.use(LIME); slab(g, f, C0, attic, C1, 17.6, -IN, 0, 'lr'); sheet(g, f, rect(0, 17.6, len, 18.9)); if (hi) { joints(g, f, [[0, len]], 17.6, 18.8, 0.6, JOINT, { up: 1.5 }); g.use(LIME); slab(g, f, 0, 17.5, len, 17.72, 0, 0.1, 'lr'); }
  const top = R(W, ZB, W, Z, E, Z, E, ZB); for (const p of [F(W, ZB, W, Z), F(E, Z, E, ZB), F(E, ZB, W, ZB)]) { g.use(p.len > 20 ? BRICK : LIME); sheet(g, p, rect(0, 0.1, p.len, 18.9)); } g.use(STEEL); sweep(g, R(W, ZB, W, Z, E, Z, E, ZB), true, [[0, 18.86], [0.5, 18.98], [0.5, 19.12], [0.44, TOP], [-0.35, TOP], [-0.35, 18.5]]); g.use(ROOF); g.cap(top, 18.55);
}

/** Steel and glass over the doors, hung from the piers. */
function canopy(g: Geo, hi: boolean): void {
  const f = F(W, Z, E, Z), a = 6.7, b = 41.5, y = 4.02, D = 2.3; g.use(STEEL); slab(g, f, a, y, b, y + 0.24, D - 0.1, D, ''); for (const u of [a + 0.05, b - 0.05]) slab(g, f, u - 0.05, y, u + 0.05, y + 0.24, 0.02, D - 0.1, 'b'); g.use(GL.rail); if (!hi) { g.quad2(f.p(a, y + 0.2, 0.02), f.p(b, y + 0.2, 0.02), f.p(b, y + 0.2, D), f.p(a, y + 0.2, D)); return; }
  const n = 22, U = (i: number): number => lerp(a, b, i / n); for (let i = 0; i < n; i++) g.quad2(f.p(U(i) + 0.03, y + 0.225, 0.04), f.p(U(i + 1) - 0.03, y + 0.225, 0.04), f.p(U(i + 1) - 0.03, y + 0.2, D - 0.02), f.p(U(i) + 0.03, y + 0.2, D - 0.02));
  for (let i = 1; i < n; i++) { g.use(STEEL); slab(g, f, U(i) - 0.035, y + 0.04, U(i) + 0.035, y + 0.2, 0.02, D - 0.1, 't'); if (i % 2) { g.use(GLOW); const p = f.p(U(i), y + 0.035, 1.25); g.quad([p[0] - 0.09, p[1], p[2] - 0.09], [p[0] + 0.09, p[1], p[2] - 0.09], [p[0] + 0.09, p[1], p[2] + 0.09], [p[0] - 0.09, p[1], p[2] + 0.09]); } }
  g.use(STEEL); for (let i = 0; i <= 5; i++) { const u = axis(i) + (i === 3 ? 0.27 : 0); beam(g, f.p(u, y + 0.22, D - 0.2), f.p(u, 7.6, 0.02), 0.05, 0.05, [0, 1, 0], false); slab(g, f, u - 0.11, 7.42, u + 0.11, 7.78, 0, 0.07, ''); slab(g, f, u - 0.08, y + 0.2, u + 0.08, y + 0.3, D - 0.32, D - 0.08, 'b'); }
}

/** Painted wall: arcs, cones and waves thrown over each other. Every shape lies 5 mm in front of the one before. */
function mural(g: Geo, f: Face, u0: number, v0: number, u1: number, v1: number): void {
  const rnd = rng(1993), clip = (p: V2): V2 => [Math.min(u1, Math.max(u0, p[0])), Math.min(v1, Math.max(v0, p[1]))]; let d = 0.02; const quad = (a: V2, b: V2, c: V2, e: V2): void => { const q = [a, b, c, e].map(clip) as [V2, V2, V2, V2]; let s = 0; for (let i = 0; i < 4; i++) { const m = q[i]!, n = q[(i + 1) % 4]!; s += m[0] * n[1] - n[0] * m[1]; } if (Math.abs(s) < 0.01) return; if (s < 0) q.reverse(); g.quad(...(q.map((p) => f.p(p[0], p[1], d)) as [ReturnType<Face['p']>, ReturnType<Face['p']>, ReturnType<Face['p']>, ReturnType<Face['p']>])); };
  const us = [u0, lerp(u0, u1, 0.24), lerp(u0, u1, 0.47), lerp(u0, u1, 0.78), u1], vs = [v0, lerp(v0, v1, 0.41), v1], bright = [0, 1, 2, 3, 4, 5, 7]; for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) { g.use(GROUNDS[(i * 3 + j * 2) % GROUNDS.length]!); sheet(g, f, rect(us[i]!, vs[j]!, us[i + 1]!, vs[j + 1]!), [], d); }
  for (let k = 0; k < 17; k++) { // nested arcs in three colours with a dark line between them
    const c: V2 = [lerp(u0, u1, (k + 0.2 + rnd() * 0.6) / 17), lerp(v0, v1, (k * 0.618 + rnd() * 0.2) % 1)], r = 2.8 + rnd() * 5.4, a0 = rnd() * TAU, a1 = a0 + 2 + rnd() * 3, t = r * (0.13 + rnd() * 0.08), n = Math.round((a1 - a0) * 5), arc = (p: number, q: number): void => { for (let i = 0; i < n; i++) { const A = lerp(a0, a1, i / n), B = lerp(a0, a1, (i + 1) / n), at = (e: number, s: number): V2 => [c[0] + Math.cos(e) * s, c[1] + Math.sin(e) * s]; quad(at(A, q), at(B, q), at(B, p), at(A, p)); } };
    d += 0.005; g.use(PAINTS[8]!); arc(r + 0.07, r - 3 * t - 0.07); const o = Math.floor(rnd() * 7); d += 0.005; for (let j = 0; j < 3; j++) { g.use(PAINTS[bright[(o + j * 2) % 7]!]!); arc(r - j * t, r - (j + 1) * t + 0.07); }
  }
  for (let k = 0; k < 13; k++) { // striped cones
    const c: V2 = [lerp(u0, u1, (k + rnd()) / 13), lerp(v0, v1, (k * 0.382 + rnd() * 0.3) % 1)], a = rnd() * TAU, h = 3.5 + rnd() * 5, w = 0.9 + rnd() * 1.3, dir: V2 = [Math.cos(a), Math.sin(a)], nor: V2 = [-dir[1], dir[0]]; for (let j = 0; j < 5; j++) { d += 0.001; g.use(j % 2 ? PAINTS[8]! : PAINTS[(k * 2 + j) % 8]!); const p = j / 5, q = (j + 1) / 5, at = (s: number, e: number): V2 => [c[0] + dir[0] * h * s + nor[0] * w * e * (1.02 - s), c[1] + dir[1] * h * s + nor[1] * w * e * (1.02 - s)]; quad(at(p, -1), at(p, 1), at(q, 1), at(q, -1)); }
  }
}

function build(hi: boolean): Geo {
  const g = new Geo(), wall = { wall: BRICK, seam: JOINT, line: 0, cope: STEEL }; front(g, hi); canopy(g, hi);
  block(g, hi, R(-651.8, -207.2, -651.8, ZB, -619.7, ZB, -619.7, -207.2), 7, TOP, wall, { skip: [1] }); block(g, hi, R(-659.6, -206, -659.6, ZB, -651.8, ZB, -651.8, -206), 0.1, 13, wall, { skip: [1, 2] }); block(g, hi, R(-619.7, -205.5, -619.7, ZB, E, ZB, E, -205.5), 0.1, 13, wall, { skip: [0, 1] });
  block(g, hi, R(-651.6, -224.7, -651.6, -207.2, -619.6, -207.2, -619.6, -224.7), 0.1, 30.7, wall, { piers: 0, seed: 4 }); block(g, hi, R(-659.5, -224.7, -659.5, -206, -651.6, -206, -651.6, -224.7), 0.1, 7.6, wall, { skip: [2], seed: 5, open: { 3: row(3, 1.3, 4.5, 1.6, 0.4, 7.5) } }); block(g, hi, R(-619.6, -224.7, -619.6, -205.5, E, -205.5, E, -224.7), 0.1, 7.6, wall, { skip: [0], seed: 6, open: { 3: row(3, 1.3, 4.5, 1.6, 0.6, 7.7) } });
  // Pearl Street: painted wall above, scene docks and stage door below
  const n = F(-619.6, -224.7, -651.6, -224.7), p = F(E, -224.7, -659.5, -224.7); if (hi) mural(g, n, 0.8, 7.2, 31.2, 29.2); else { g.use(PAINTS[6]!); sheet(g, n, rect(0.8, 7.2, 31.2, 29.2), [], 0.02); for (let i = 0; i < 24; i++) { g.use(PAINTS[(i * 5) % 9]!); const u = 1 + ((i * 7.3) % 26), v = 7.6 + ((i * 5.1) % 17); sheet(g, n, rect(u, v, u + 4, v + 3.6), [], 0.04 + i * 0.004); } }
  for (const [u, w, h] of [[14, 3.6, 4.6], [19.5, 3.6, 4.6], [3.4, 1.9, 2.3], [43, 1.9, 2.3]] as const) { g.use(w > 3 ? L.panelGrey : INKS.ink); slab(g, p, u, 0.12, u + w, h, 0, 0.08, 'b'); if (!hi) continue; g.use(DARK); slab(g, p, u - 0.12, h, u + w + 0.12, h + 0.16, 0, 0.16); if (w > 3) for (let v = 0.7; v < h - 0.2; v += 0.55) g.quad(p.p(u, v, 0.086), p.p(u + w, v, 0.086), p.p(u + w, v + 0.03, 0.086), p.p(u, v + 0.03, 0.086)); else { g.use(M.steel); for (const s of [-0.12, 0.12]) slab(g, p, u + w / 2 + s - 0.05, 1.05, u + w / 2 + s + 0.05, 1.12, 0.08, 0.15, ''); } }
  if (hi) { g.use(BAND); slab(g, p, 3.1, 2.95, 5.6, 3.4, 0, 0.12); text(g, p, 'STAGE DOOR', 4.35, 3.07, 0.2, { center: true, d: 0.128, face: GILT, weight: 0.15 }); } for (const [x, z, w, d, h, y] of [[-644, -196, 5.5, 3.2, 2.2, 18.6], [-634, -198, 5.5, 3.2, 2.2, 18.6], [-625.5, -194, 3, 3, 1.8, 18.6], [-655.6, -196, 3.5, 6, 1.7, 12.3], [-615.6, -195, 3.5, 6, 1.7, 12.3], [-630, -177, 7, 3.4, 2, 18.5]] as const) { g.use(M.galvanised); g.box(x - OX, y + h / 2, z - OZ, w, h, d, 'y'); if (hi) { g.use(M.steelDark); g.cylinder([x - OX, y + h, z - OZ], [x - OX, y + h + 0.3, z - OZ], 0.75, 0.75, 12, 'top'); } }
  return clean(g);
}

export const princessOfWales: LandmarkDef = {
  id: 'princess-of-wales', name: 'Princess of Wales Theatre', blurb: 'The last large theatre built in Toronto in the 20th century: 2,000 seats behind a glass lobby, opened in May 1993 for Miss Saigon.', x: OX, z: OZ, yaw: 0,
  clear: ([[-640.9, -195.4], [-655.4, -193.9], [-614.7, -193.4], [-654.6, -213.4], [-616.3, -216.4], [-635.8, -215.3]] as const).map(([x, z]) => [x - 0.6, z - 0.6, x - 0.6, z + 0.6, x + 0.6, z + 0.6, x + 0.6, z - 0.6]), view: lookFrom(-626, -151.5, -636, -170),
  build() {
    const f = F(W, Z, E, Z), lights: PropLight[] = [1, 2, 3].map((i) => ({ pos: f.p(axis(i + 0.5), 3.95, 1.3), color: [1, 0.84, 0.62], intensity: 24, range: 11, dir: [0, -1, 0], cone: 1.45 })); for (const u of [axis(0) + 2.4, axis(5) - 2.4]) lights.push({ pos: f.p(u, 3.95, 1.3), color: [1, 0.84, 0.62], intensity: 16, range: 9, dir: [0, -1, 0], cone: 1.45 });
    for (const u of [4, 44.5]) lights.push({ pos: f.p(u, 5.5, 1.1), color: [1, 0.88, 0.7], intensity: 130, range: 16, dir: [0, 0.985, -0.17 * f.nz], cone: 0.8 }); lights.push({ pos: F(E, -224.7, -659.5, -224.7).p(4.35, 3.7, 0.9), color: [1, 0.82, 0.6], intensity: 12, range: 8, dir: [0, -1, 0], cone: 1.4 });
    return { geo: build(true), far: build(false), lights, solid: [[W, -224.7, W, Z, E, Z, E, -224.7]] };
  },
};
