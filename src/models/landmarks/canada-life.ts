/**
 * Canada Life Building, 330 University Avenue: the head office that Sproatt and Rolph built in 1931, the one piece of a grand avenue
 * in the Beaux-Arts manner that ever stood. Wings and setbacks with their hundreds of windows go to the facade shader (the south wing stays a
 * record of the city with its café, see grounds.ts); modelled are the rusticated base, the ten columns, the cornices, the crown and the weather
 * beacon of 1951, whose lamps are drawn by beaconAt in hall.wgsl.
 */
import { Geo, rng, type V2, type V3 } from '../../core/geo.ts';
import { defineMaterial, Emit, M } from '../../core/materials.ts';
import { arch, archivolt, beam, clean, doors, Face, lerp, lookFrom, rect, reveal, ringOffset, ringRect, sheet, shift, slab, sweep, text, window } from './kit.ts';
import { balusters, dentils, joints, order, pilaster, spans } from './classic.ts';
import { classic } from './masonry.ts';
import { plaque } from './dress.ts';
import { letters } from './letters.ts';
import { FacadeStyle, rec, type BuildingRec } from './facade.ts';
import { CANADA } from './grounds.ts';
import { CANADA_BEDS } from './beds.ts';
import { hall } from './halls.ts';
import { GL, L, litGlass } from './mats.ts';
import type { LandmarkDef, PropLight } from './types.ts';

const OX = -356.9, OZ = -649.75, R = (...r: number[]): number[] => shift(r, -OX, -OZ), sq = (r: number): number[] => ringRect(-r, -r, r, r);
const F = (ax: number, az: number, bx: number, bz: number): Face => Face.from(ax - OX, az - OZ, bx - OX, bz - OZ);
const STONE = defineMaterial('lm.cl.stone', { color: [0.75, 0.711, 0.625], rough: 0.86, tex: 'limestone' }), CUT = defineMaterial('lm.cl.cut', { color: [0.75, 0.711, 0.625], rough: 0.86, tex: 'plaster' }), SMOOTH = defineMaterial('lm.cl.smooth', { color: [0.77, 0.73, 0.645], rough: 0.82, tex: 'plaster' }), JOINT = defineMaterial('lm.cl.joint', { color: [0.43, 0.4, 0.335], rough: 0.95 }), PLINTH = defineMaterial('lm.cl.plinth', { color: [0.44, 0.425, 0.4], rough: 0.5, tex: 'granite' });
const CARVED = defineMaterial('lm.cl.carved', { color: [0.3, 0.27, 0.22], rough: 0.9 }), SPANDREL = defineMaterial('lm.cl.spandrel', { color: [0.25, 0.275, 0.215], rough: 0.55, metal: 0.25 }), LANTERN = defineMaterial('lm.cl.lantern', { color: [0.9, 0.85, 0.72], rough: 0.3, emissive: [1, 0.8, 0.53], emit: 8, channel: Emit.Night, noSnow: true }), STEEL = defineMaterial('lm.cl.steel', { color: [0.7, 0.71, 0.7], rough: 0.5, metal: 0.3 });
const S = classic({ stone: STONE, worn: SMOOTH, soot: CARVED, frame: L.bronze });

/** The portico: ends (south, north), its face, the wall behind the columns; ten columns `P` apart. */
const A = -632.6, B = -667.1, X = -342.75, W = -345.7, P = 3.655, axis = (i: number): number => 0.802 + P * i, bay = (i: number): number => axis(i + 0.5);
/** Heights: string course over the ground floor, foot and head of the columns, top of the entablature. */
const Y0 = 6, Y1 = 19, Y2 = 21;

function portico(g: Geo, hi: boolean): void {
  const f = F(X, A, X, B), len = f.len, line = R(-346.6, A, X, A, X, B, -346.6, B), HW = 1.035, H = 4.2, gates: [number, number][] = [3, 4, 5].map((i) => [bay(i) - HW, bay(i) + HW]), side = [0, 1, 2, 6, 7, 8].map((i) => rect(bay(i) - 0.95, 1.25, bay(i) + 0.95, 4.7));
  // ground floor: channelled stone, six barred windows, three ways into an open porch
  g.use(CUT); sheet(g, f, [[0, 0.1], ...gates.flatMap(([a, b]) => [[a, 0.1], [a, H], [b, H], [b, 0.1]] as V2[]), [len, 0.1], [len, 5.7], [0, 5.7]], hi ? side : []); for (const q of [F(-346.6, A, X, A), F(X, B, -346.6, B)]) { g.use(CUT); sheet(g, q, rect(0, 0.1, q.len, 5.7)); if (hi) joints(g, q, [[0, q.len]], 0.7, 5.6, 0.55, JOINT); g.use(PLINTH); slab(g, q, 0, 0.1, q.len, 0.72, 0, 0.07, 'b'); }
  const open: [number, number][] = [0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => (i > 2 && i < 6 ? gates[i - 3]! : [bay(i) - 0.95, bay(i) + 0.95])); if (hi) { joints(g, f, spans(len, open), 0.7, 4.2, 0.55, JOINT); joints(g, f, [[0, len]], 4.7, 5.65, 0.42, JOINT, { up: 1.4 }); }
  g.use(PLINTH); for (const [a, b] of spans(len, gates)) slab(g, f, a, 0.1, b, 0.72, 0, 0.07, 'b');
  side.forEach((l) => {
    if (!hi) { g.use(GL.dim); sheet(g, f, l, [], 0.03); return; } window(g, f, l, { glass: hall('canadaLobby'), frame: SPANDREL, depth: 0.42, t: 0.09, mullions: 1, transoms: [0.74], bar: 0.06 }, STONE); const a = l[0]![0], b = l[1]![0], m = (a + b) / 2;
    g.use(SPANDREL); for (let k = 1; k < 8; k++) { const u = lerp(a, b, k / 8); g.quad(f.p(u - 0.014, 1.25, -0.14), f.p(u + 0.014, 1.25, -0.14), f.p(u + 0.014, 3.8, -0.14), f.p(u - 0.014, 3.8, -0.14)); } for (const v of [1.4, 2.5, 3.62]) g.quad(f.p(a, v, -0.13), f.p(b, v, -0.13), f.p(b, v + 0.05, -0.13), f.p(a, v + 0.05, -0.13));
    g.use(SMOOTH); slab(g, f, a - 0.16, 1.05, b + 0.16, 1.25, 0, 0.14, 'lr'); slab(g, f, m - 0.2, 4.62, m + 0.2, 5.3, 0, 0.1);
  });
  for (const [a, b] of gates) { g.use(STONE); if (hi) { reveal(g, f, rect(a, 0.1, b, H), 0, -0.75, true); g.use(SMOOTH); slab(g, f, (a + b) / 2 - 0.24, H - 0.02, (a + b) / 2 + 0.24, H + 0.86, 0, 0.13); } else { g.use(GL.warm); sheet(g, f, rect(a, 0.1, b, H), [], -0.7); } }
  const back = X - W, ua = gates[0]![0] - 0.5, ub = gates[2]![1] + 0.5; if (hi) {
    const leaf = [3, 4, 5].map((i): V2[] => rect(bay(i) - 0.92, 0.17, bay(i) + 0.92, 3.95)); g.use(SMOOTH); sheet(g, f, rect(ua, 0.1, ub, 4.95), leaf, -back); g.quad(f.p(ua, 0.1, -0.7), f.p(ua, 0.1, -back), f.p(ua, 4.95, -back), f.p(ua, 4.95, -0.7)); g.quad(f.p(ub, 0.1, -back), f.p(ub, 0.1, -0.7), f.p(ub, 4.95, -0.7), f.p(ub, 4.95, -back)); g.quad(f.p(ua, 4.95, -back), f.p(ub, 4.95, -back), f.p(ub, 4.95, -0.7), f.p(ua, 4.95, -0.7));
    g.use(PLINTH); g.quad(f.p(ua, 0.17, 0), f.p(ub, 0.17, 0), f.p(ub, 0.17, -back - 0.3), f.p(ua, 0.17, -back - 0.3)); for (const l of leaf) { g.use(L.bronze); reveal(g, f, l, -back, -back - 0.18, true); doors(g, f.sub(0, len, 0.17), l[0]![0], l[1]![0], 3.78, 2, { frame: SPANDREL, glass: hall('canadaLobby'), pull: L.brass, d: -back - 0.18, rail: 0.1, panel: 0.42, transom: 0.95 }); }
    for (const u of [(gates[0]![1] + gates[1]![0]) / 2, (gates[1]![1] + gates[2]![0]) / 2]) { g.use(L.bronze); slab(g, f, u - 0.05, 2.35, u + 0.05, 3.5, 0, 0.09); const c = f.p(u, 0, 0.3); beam(g, f.p(u, 3.35, 0.05), f.p(u, 3.35, 0.3), 0.05, 0.05, [0, 1, 0], false); g.box(c[0], 3.28, c[2], 0.34, 0.07, 0.34); g.box(c[0], 2.52, c[2], 0.26, 0.06, 0.26); g.lathe(c[0], c[2], [[0.17, 3.3], [0.04, 3.5], [0, 3.58]], 6); g.use(LANTERN); g.box(c[0], 2.9, c[2], 0.26, 0.7, 0.26, 'yY'); }
    g.use(SMOOTH); slab(g, f, bay(4) - 0.72, 5.04, bay(4) + 0.72, 5.52, 0, 0.05); text(g, f, '330', bay(4), 5.12, 0.32, { center: true, d: 0.06, face: L.bronze, weight: 0.15 });
  }
  g.use(SMOOTH); sweep(g, line, false, hi ? [[0, 5.62], [0.1, 5.66], [0.1, 5.8], [0.22, 5.86], [0.22, Y0], [-0.4, Y0 + 0.02]] : [[0, 5.62], [0.2, 5.8], [0.2, Y0], [-0.4, Y0 + 0.02]]); g.cap(R(-346.6, B, -346.6, A, X, A, X, B), Y0);
  // behind the columns: tall openings through three floors, bronze between the panes
  const w = F(W, A, W, B), tall = [0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => rect(bay(i) - 1.05, Y0 + 0.85, bay(i) + 1.05, 17.95)), floors: [number, number][] = [[6.85, 9.55], [10.85, 13.65], [14.95, 17.95]];
  g.use(STONE); sheet(g, w, rect(0, Y0, len, Y1), hi ? tall : []); for (const q of [F(-346.6, A, W, A), F(W, B, -346.6, B)]) sheet(g, q, rect(0, Y0, q.len, Y1));
  tall.forEach((l) => {
    const a = l[0]![0], b = l[1]![0]; if (!hi) { g.use(GL.dim); sheet(g, w, l, [], 0.03); return; } g.use(STONE); reveal(g, w, l, 0, -0.32); g.use(SPANDREL); for (const [p, q] of [[9.55, 10.85], [13.65, 14.95]] as const) { slab(g, w, a, p, b, q, -0.32, -0.16, 'lr'); slab(g, w, a + 0.14, p + 0.16, b - 0.14, q - 0.16, -0.16, -0.12); slab(g, w, a + 0.75, p + 0.32, b - 0.75, q - 0.32, -0.12, -0.08); }
    for (const [p, q] of floors) { g.use(hall('canadaLife')); sheet(g, w, rect(a, p, b, q), [], -0.32); g.use(SPANDREL); for (const u of [a + 0.05, a + 0.7, b - 0.7, b - 0.05]) slab(g, w, u - 0.045, p, u + 0.045, q, -0.32, -0.25, 'tb'); slab(g, w, a, p + 1.75, b, p + 1.82, -0.32, -0.26, 'lr'); }
    g.use(SMOOTH); for (const u of [a - 0.1, b + 0.1]) slab(g, w, u - 0.1, Y0, u + 0.1, 18.15, 0, 0.06, 'tb'); slab(g, w, a, 17.95, b, 18.15, 0, 0.06, 'lr'); slab(g, w, a - 0.2, Y0, b + 0.2, Y0 + 0.85, 0, 0.1, 'b'); slab(g, w, (a + b) / 2 - 0.17, 17.9, (a + b) / 2 + 0.17, 18.5, 0, 0.12);
  });
  for (let i = 0; i < 10; i++) { g.use(SMOOTH); if (hi) pilaster(g, w, axis(i), Y0, Y1, 0.86, 0.13, false); g.use(STONE); const c = f.p(axis(i), 0, -0.9); order(g, c[0], c[2], Y0, Y1, 0.66, { axis: 'x', lo: !hi }); if (i < 9) balusters(g, hi, f, axis(i) + 0.88, axis(i + 1) - 0.88, Y0, -0.62, SMOOTH); }
  // entablature with the name of the company, then a parapet
  const e = 0.34, EL = R(-346.6, A - e, X - e, A - e, X - e, B + e, -346.6, B + e), ef = F(X - e, A - e, X - e, B + e); g.use(SMOOTH);
  sweep(g, EL, false, hi ? [[0, Y1], [0.006, 19.24], [0.04, 19.26], [0.04, 19.52], [0.1, 19.56], [0.1, 19.64], [0.004, 19.66], [0.004, 20.3], [0.1, 20.34], [0.1, 20.5], [0.42, 20.56], [0.42, 20.7], [0.56, 20.82], [0.56, 20.92], [-0.5, Y2]] : [[0, Y1], [0.02, 20.3], [0.5, 20.6], [0.55, 20.92], [-0.5, Y2]]);
  g.cap(R(-346.6, B + e, -346.6, A - e, X - e, A - e, X - e, B + e), Y1, false); g.cap(R(-346.6, B + 0.8, -346.6, A - 0.8, X - 0.8, A - 0.8, X - 0.8, B + 0.8), Y2 - 0.02); if (hi) { for (const q of [ef, F(-346.6, A - e, X - e, A - e), F(X - e, B + e, -346.6, B + e)]) dentils(g, q, 0.05, q.len - 0.05, 20.35, 0.16, 0.24, 0.42); letters(g, ef, 'roman', 'THE CANADA LIFE ASSURANCE COMPANY', ef.len / 2, 19.76, 0.44, { center: true, face: CARVED, d: 0.012, tol: 0.02, track: 0.16 }); }
  for (let i = 0; i < 10; i++) { const u = axis(i) - e; g.use(SMOOTH); slab(g, ef, u - 0.42, Y2 - 0.05, u + 0.42, Y2 + 1.05, -0.95, -0.3, 'b'); if (i < 9) balusters(g, hi, ef, u + 0.42, u + P - 0.42, Y2 - 0.02, -0.62, SMOOTH); }
}

/** Main cornice round the top of a tier, string course under its last floor. */
const tops = (g: Geo, hi: boolean, r: number[], y: number, low = 0): void => { g.use(SMOOTH); sweep(g, r, true, hi ? [[0, y - 0.98], [0.1, y - 0.94], [0.1, y - 0.8], [0.3, y - 0.64], [0.3, y - 0.46], [0.42, y - 0.36], [0.42, y - 0.26], [0.05, y - 0.2], [0.05, y + 0.04], [-0.34, y + 0.04], [-0.34, y - 0.8]] : [[0, y - 0.95], [0.38, y - 0.5], [0.05, y - 0.2], [0.05, y + 0.04], [-0.34, y + 0.04]]); if (hi && low) sweep(g, r, true, [[0, low], [0.13, low + 0.05], [0.13, low + 0.24], [0, low + 0.32]]); };

/** Top of the tower: three tall round-headed openings a side, an attic, a low metal roof. */
function crown(g: Geo, hi: boolean): void {
  const rnd = rng(97); for (const f of Face.ring(sq(5.95))) {
    const us = [2.55, 5.95, 9.35], loops = us.map((u) => arch(u - 0.95, 67.6, u + 0.95, 73.4, 0.95, hi ? 8 : 3)); g.use(STONE); sheet(g, f, rect(0, 65.1, f.len, 78), hi ? loops : []); loops.forEach((l) => { if (hi) window(g, f, l, { glass: rnd() < 0.5 ? GL.warm : GL.dim, frame: L.bronze, depth: 0.5, t: 0.09, mullions: 2, transoms: [0.25, 0.5, 0.78], bar: 0.06 }, STONE); else { g.use(GL.dim); sheet(g, f, l, [], 0.04); } });
    g.use(SMOOTH); for (const u of [0.75, 4.25, 7.65, 11.15]) pilaster(g, f, u, 66.1, 76, u > 1 && u < 11 ? 0.62 : 0.95, 0.2, false); if (!hi) continue; for (const u of us) { g.use(SMOOTH); archivolt(g, f, u, 73.4, 0.95, 0.2, 0.07, 8, 73.4, true); slab(g, f, u - 0.16, 74.25, u + 0.16, 74.95, 0, 0.14); slab(g, f, u - 1.1, 67.35, u + 1.1, 67.6, 0, 0.16, 'lr'); S.anthemion(g, f, u, 75.05, 0.55, 0.05, CARVED); } g.use(STONE);
  }
  g.use(SMOOTH); sweep(g, sq(5.95), true, hi ? [[0, 76], [0.24, 76.02], [0.24, 76.3], [0.3, 76.34], [0.3, 76.44], [0.12, 76.46], [0.12, 76.95], [0.24, 77], [0.62, 77.3], [0.62, 77.5], [0.74, 77.62], [0.74, 77.74], [0.02, 77.86], [0.02, 78.5], [-0.35, 78.5], [-0.35, 77.9]] : [[0, 76], [0.24, 76.3], [0.12, 76.9], [0.7, 77.4], [0.7, 77.74], [0.02, 77.86], [0.02, 78.5], [-0.35, 78.5]]); if (hi) for (const f of Face.ring(sq(5.95))) dentils(g, f, 0.1, f.len - 0.1, 77, 0.2, 0.42, 0.5);
  g.use(M.concreteDark); g.cap(sq(5.7), 77.95); for (const f of Face.ring(sq(4.75))) { const loops = [2, 4.75, 7.5].map((u) => rect(u - 0.55, 79.2, u + 0.55, 80.9)); g.use(STONE); sheet(g, f, rect(0, 77.9, f.len, 82), hi ? loops : []); for (const l of loops) { if (hi) window(g, f, l, { glass: litGlass(rnd()), frame: L.bronze, depth: 0.35, t: 0.07, mullions: 1, transoms: [] }, STONE); else { g.use(GL.dim); sheet(g, f, l, [], 0.03); } } }
  g.use(SMOOTH); sweep(g, sq(4.75), true, hi ? [[0, 81.3], [0.12, 81.35], [0.12, 81.55], [0.4, 81.75], [0.4, 82], [-0.3, 82.06]] : [[0, 81.3], [0.38, 81.8], [0.38, 82], [-0.3, 82.06]]); g.use(L.slateRoof); sweep(g, sq(0.001), true, [[4.5, 82.02], [3.42, 85.3], [0.01, 85.34]]);
  for (const [r, y, h, w] of [[7.05, 66.1, 2.9, 0.95], [5.35, 78.45, 2.2, 0.72]] as const) for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]] as const) S.finial(g, a * r, y - 0.1, b * r, h, w, hi);
}

/** Mast with its rings of lamps and the lamp on top. Far away the rings run together into one band. */
function beacon(g: Geo, hi: boolean): void {
  const y0 = 85.3, y1 = 96.1, half = (y: number): number => lerp(1, 0.5, (y - y0) / (y1 - y0)), at = (a: number, b: number, y: number, e = 0): V3 => [a * (half(y) + e), y, b * (half(y) + e)], sides: [number, number][] = [[1, 1], [1, -1], [-1, -1], [-1, 1]]; g.use(STEEL); g.box(0, y0 + 0.2, 0, 2.7, 0.4, 2.7, 'y');
  if (hi) for (let k = 0; k < 4; k++) {
    const [a, b] = sides[k]!, [c, d] = sides[(k + 1) % 4]!; beam(g, at(a, b, y0 + 0.3), at(a, b, y1), 0.12, 0.12, [1, 0, 0], false);
    for (let i = 0; i < 7; i++) { const p = lerp(y0 + 0.4, y1 - 0.1, i / 7), q = lerp(y0 + 0.4, y1 - 0.1, (i + 1) / 7); beam(g, at(a, b, q), at(c, d, q), 0.07, 0.07, [0, 1, 0], false); beam(g, i % 2 ? at(a, b, p) : at(c, d, p), i % 2 ? at(c, d, q) : at(a, b, q), 0.045, 0.045, [0, 1, 0], false); }
  }
  g.use(hall('beacon')); const n = hi ? 14 : 1, UV = (u: number, v0: number, v1: number): [V2, V2, V2, V2] => [[u, v0], [u, v0], [u, v1], [u, v1]];
  for (let k = 0; k < 4; k++) { const [a, b] = sides[k]!, [c, d] = sides[(k + 1) % 4]!; for (let i = 0; i < n; i++) { const p = hi ? lerp(y0 + 0.8, y1 - 0.45, i / (n - 1)) : y0 + 0.5, q = hi ? p + 0.2 : y1, v = (p - y0) / (y1 - y0), s = hi ? 1 : 0.55, m = (z: number, y: number): V3 => { const l = at(a, b, y, 0.09), r = at(c, d, y, 0.09); return [lerp(l[0], r[0], z), y, lerp(l[2], r[2], z)]; }; g.quad(m(0.5 - s / 2, p), m(0.5 + s / 2, p), m(0.5 + s / 2, q), m(0.5 - s / 2, q), UV(1, v, hi ? v : 1)); } }
  const r = 0.8, top = 97.8; for (const f of Face.ring(sq(r))) g.quad(f.p(0, y1), f.p(f.len, y1), f.p(f.len, top), f.p(0, top), UV(0.25, 0, 1)); g.quad([-r, top, r], [r, top, r], [r, top, -r], [-r, top, -r], UV(0.25, 0, 1)); g.quad([-r, y1, -r], [r, y1, -r], [r, y1, r], [-r, y1, r], UV(0.25, 0, 1)); if (!hi) return;
  g.use(STEEL); for (let k = 0; k < 4; k++) { const [a, b] = sides[k]!, [c, d] = sides[(k + 1) % 4]!, q = r + 0.02; beam(g, [a * q, y1 - 0.04, b * q], [a * q, top + 0.04, b * q], 0.07, 0.07, [1, 0, 0], false); for (const y of [y1, (y1 + top) / 2, top]) beam(g, [a * q, y, b * q], [c * q, y, d * q], 0.06, 0.06, [0, 1, 0], false); } g.cylinder([0, top, 0], [0, top + 1.6, 0], 0.025, 0.012, 5, 'top');
}

/** Tiers of the tower (world), south wing in grounds.ts. Behind the portico they keep clear of its glass (x = W - 0.32). */
const NW = [-376.9, -697, -376.9, -678, -369.7, -678, -369.7, -675.2, -363, -675.2, -363, -678.3, -345.7, -678.3, -345.7, -697], N2 = [-363, -678.3, -363, -659.3, -346.4, -659.3, -346.4, -678.3], S2 = [-362.7, -640, -362.7, -623.2, -346.4, -623.2, -346.4, -640], MID = [-375.6, -659.3, -375.6, -639.95, -346.2, -639.95, -346.2, -659.3], T4 = [-364.5, -657.35, -364.5, -642.15, -349.3, -642.15, -349.3, -657.35];
const TOP2 = 52.1, TOP3 = 56.2, TOP4 = 66.1;

function build(hi: boolean): Geo {
  const g = new Geo(); portico(g, hi); for (const [r, y] of [[NW, CANADA.up], [CANADA.ring, CANADA.up], [N2, TOP2], [S2, TOP2], [MID, TOP3]] as [number[], number][]) { const l = R(...r); tops(g, hi, l, y, y - 1 - 4.1 - 0.16); if (hi) { g.use(SMOOTH); sweep(g, l, true, [[0, 5.62], [0.13, 5.68], [0.13, 5.92], [0, Y0]]); } }
  tops(g, hi, R(...T4), TOP4); crown(g, hi); beacon(g, hi); for (const z of [-658.4, -641]) S.finial(g, -346.75 - OX, TOP3 - 0.05, z - OZ, 2.6, 0.9, hi);
  // flower beds along the wings, the plaque for a former president of the company
  for (const b of CANADA_BEDS) { const l = R(...b.ring); g.use(PLINTH); sweep(g, l, true, [[0, 0.1], [0, 0.55], [-0.24, 0.55], [-0.24, 0.4]]); g.use(M.soil); g.cap(ringOffset(l, -0.22), 0.46); } if (hi) plaque(g, F(-338.4, -601.5, -338.4, -602.4), ['GEORGE A. COX', '1840-1914']);
  return clean(g);
}

export const canadaLife: LandmarkDef = {
  id: 'canada-life', name: 'Canada Life Building', blurb: 'The lamp on its roof has told the weather since 1951: green for clear, red for cloudy, flashing red for rain, flashing white for snow. The lights below it run up when it gets warmer and down when it cools.', x: OX, z: OZ, yaw: 0,
  clear: [[-357, -652, -357, -648.5, -341, -648.5, -341, -652], [-362.5, -683, -362.5, -681, -360, -681, -360, -683]], view: lookFrom(-318, -626, -345, -653),
  build() {
    const lime = (r: number[], y0: number, y1: number, seed: number, o: Partial<BuildingRec> = {}): BuildingRec => rec(r, y0, y1, FacadeStyle.LimestoneClassic, { wall: CANADA.wall, trim: CANADA.trim, glass: [58, 68, 71], floorH: 4.1, groundH: Y0, bayW: 2.6, use: 0, seed, hall: 'foyer', ...o });
    const lights: PropLight[] = [bay(1), bay(3), bay(5), bay(7)].map((u) => { const f = F(X, A, X, B), p = f.p(u, 6.3, -2); return { pos: p, color: [1, 0.83, 0.6], intensity: 95, range: 19, dir: [0.12, 0.99, 0], cone: 1.05 }; });
    lights.push({ pos: [-344.6 - OX, 4.7, 0], color: [1, 0.82, 0.58], intensity: 24, range: 11, dir: [0, -1, 0], cone: 1.45 }); for (const [x, z] of [[1, 0], [0, 1], [-1, 0], [0, -1]] as const) lights.push({ pos: [x * 7, 66.5, z * 7], color: [1, 0.86, 0.64], intensity: 210, range: 26, dir: [-x * 0.14, 0.99, -z * 0.14], cone: 0.9 });
    return { geo: build(true), far: build(false), lights, buildings: [lime(NW, 0, CANADA.up, 3, { frontage: [6, 7] }), lime(N2, 0, TOP2, 5, { frontage: [2] }), lime(S2, 0, TOP2, 6, { frontage: [2] }), lime(MID, 0, TOP3, 8), lime(T4, TOP3 - 0.9, TOP4, 9, { bayW: 2.5 })],
      solid: [NW, N2, S2, MID, [X, B, -346.6, B, -346.6, A, X, A], ...CANADA_BEDS.map((b) => b.ring)] };
  },
};
