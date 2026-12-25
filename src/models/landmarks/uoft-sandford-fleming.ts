/**
 * Sandford Fleming Building, 10 King's College Road, 1907 (Darling and Pearson, first for physics, burned out in 1977 and built up again inside its walls). Towards the street a round front
 * for the great lecture theatre: a banded ground floor of stone with three doors, above it pairs of Ionic columns between tall windows, a deep cornice and an attic of yellow brick; long
 * wings on both sides. At the corner to the circle a low hall with a row of little square windows between pilasters and a porch of stone; towards Convocation Hall wide windows under low
 * arches. After photographs of 2008, 2011 and 2018. Heights come from measuring those of 2011 and 2018 against the plan; the City's survey gives the same for the roof. South and west are guessed.
 */
import { Geo } from '../../core/geo.ts';
import { defineMaterial } from '../../core/materials.ts';
import { order } from './classic.ts';
import { Face, clean, lerp, lookFrom, rect, reveal, sheet, slab, steps } from './kit.ts';
import { GL } from './mats.ts';
import type { LandmarkDef } from './types.ts';
import { HALL, arcs, mould, oaken, strip } from './uoft-brick.ts';
import { lights, loopOf, row, type Light, type Skin } from './uoft-walls.ts';

const OX = -355, OZ = 895, m = defineMaterial, at = (p: readonly number[]): number[] => p.map((v, i) => v - (i % 2 ? OZ : OX)), F = (a: number, b: number, c: number, d: number): Face => Face.from(a - OX, b - OZ, c - OX, d - OZ);
const C = { buff: m('lm.sf.buff', { color: [0.56, 0.5, 0.36], rough: 0.9, tex: 'brick_buff' }), stone: m('lm.sf.stone', { color: [0.6, 0.575, 0.53], rough: 0.85, tex: 'concrete' }), foot: m('lm.sf.foot', { color: [0.42, 0.405, 0.375], rough: 0.95, tex: 'granite' }), white: m('lm.sf.white', { color: [0.76, 0.75, 0.715], rough: 0.65 }), plant: m('lm.sf.plant', { color: [0.13, 0.135, 0.15], rough: 0.6, metal: 0.3 }), roof: m('lm.sf.roof', { color: [0.4, 0.395, 0.38], rough: 0.95, tex: 'concrete' }) };
const OLD: Skin = { wall: C.buff, frame: C.white, trim: C.white, deep: 0.28, thick: 0.13 }, SMALL: Skin = { ...OLD, thick: 0.05, deep: 0.24 }, BASE: Skin = { ...SMALL, wall: C.stone };
/** Heights: stone foot, end of the banded floor, ledge above it, feet and heads of the columns, top of the cornice, of the attic, of the storey of machines. */
const FOOT = 1.85, BAND = 5.7, LEDGE = 6.45, HEAD = 15.05, CORN = 16.75, ATTIC = 18.6, PLANT = 21;
/** Middle of the round front, radius of its wall, line of the wings beside it. */
const BX = -336.2, BZ = 894.8, RW = 9.75, WING = -334.3, end = (r: number): number => (Math.acos((WING - BX) / r) * 180) / Math.PI, arc = (r: number, n: number): number[] => at(arcs(BX, BZ, r, -end(r), end(r), n));
const CROWN: V2[] = [[0, HEAD], [0.08, HEAD + 0.02], [0.08, HEAD + 0.3], [0.14, HEAD + 0.34], [0.14, HEAD + 0.72], [0.24, HEAD + 0.8], [0.26, HEAD + 1], [0.74, HEAD + 1.06], [0.76, HEAD + 1.32], [0.9, HEAD + 1.56], [0.9, CORN - 0.06], [0, CORN]], CROWN_LO: V2[] = [[0, HEAD], [0.14, HEAD + 0.72], [0.26, HEAD + 1], [0.9, HEAD + 1.5], [0.9, CORN - 0.06], [0, CORN]];
type V2 = [number, number];

/** Courses of the banded ground floor: stone in front of narrow dark joints. */
const banded = (g: Geo, f: Face, u0: number, u1: number, v0: number, v1: number, free: readonly (readonly [number, number, number])[] = []): void => {
  const n = Math.round((v1 - v0) / 0.55), h = (v1 - v0) / n; for (let i = 0; i < n; i++) { const a = v0 + i * h, b = a + h; let u = u0; const run = (to: number): void => { if (to - u < 0.05) return; g.use(C.stone); slab(g, f, u, a + (i ? 0.035 : 0), to, b - (i < n - 1 ? 0.035 : 0), 0, 0.05); if (i) { g.use(HALL.joint); sheet(g, f, rect(u, a - 0.04, to, a + 0.04), [], 0.012); } }; for (const [l, r, t] of free) if (a < t) { run(l); u = r; } run(u1); }
};

/** The part of 1907 towards Convocation Hall: north, west and south side. */
function hall(g: Geo, hi: boolean): void {
  const sides = [F(-348.1, 863.7, -386, 863.7), F(-386, 863.7, -386.9, 926.6), F(-386.9, 926.6, -348.1, 926.65)];
  sides.forEach((f, i) => {
    const n = Math.round(f.len / 4.6), W = (w: number, v: number, t: number, rise: number): Light[] => row(0.5, f.len - 0.5, n, { w, v, t, rise, nx: 3, bars: v < 2 ? [0.52] : [0.74] });
    lights(g, hi, f, rect(0, 0, f.len, HEAD + 0.1), [...W(2.75, 0.3, 3.85, 0.7), ...W(2.75, LEDGE + 0.05, 8.95, 0.55), ...W(2.75, 11.2, 13.75, 0.55)], OLD); g.use(C.white); slab(g, f, 0, BAND, f.len, LEDGE, 0, 0.12); if (hi) { g.use(C.buff); for (let k = 0; k <= n; k++) { const u = lerp(0.5, f.len - 0.5, k / n); slab(g, f, Math.max(0, u - 0.55), LEDGE, Math.min(f.len, u + 0.55), HEAD, 0, 0.1, 'b'); } }
    const k0 = i === 0 ? -0.5 : 0.5, k1 = i === 2 ? 0.4 : 0.5; lights(g, hi, f.sub(0, f.len, 0, -0.5), rect(k0, CORN - 0.1, f.len - k1, ATTIC), row(0.6, f.len - 0.6, n, { w: 3.1, v: CORN + 0.15, t: ATTIC - 0.5, nx: 3, glass: GL.dim }), OLD);
  });
}

/** The round front. */
function bow(g: Geo, hi: boolean): void {
  const wall = new Geo(), P = (a: number, r: number): V2 => { const q = at(arcs(BX, BZ, r, a, a, 1)); return [q[0]!, q[1]!]; }, T = (a: number, r: number): number => Math.max(-end(r), Math.min(end(r), a)), between = (a: number, b: number, r: number): Face => { const p = P(T(a, r), r), q = P(T(b, r), r); return Face.from(p[0], p[1], q[0], q[1]); };
  const wins = [-61, -30.5, 0, 30.5, 61], half = 7.6, RB = 10.6, base = 6.4;
  // ground floor: banded stone, three doors
  for (let i = 0; i < wins.length; i++) {
    const a = wins[i]!, open = Math.abs(a) < 40, d = 6.6, f = between(a - d, a + d, RB), c = f.len / 2, w = 1.76, hole = rect(c - w / 2, 0.16, c + w / 2, 2.68); wall.use(C.stone); sheet(wall, f, rect(0, 0, f.len, BAND), hi && open ? [hole] : []);
    if (open) { if (hi) { g.use(C.stone); reveal(g, f, hole, 0, -0.55); oaken(g, g, hi, f, c - w / 2, c + w / 2, 0.16, 2.68, -0.55); g.use(C.stone); for (const s of [-1, 1]) slab(g, f, c + s * (w / 2 + 0.25) - 0.25, 0, c + s * (w / 2 + 0.25) + 0.25, 3.55, 0, 0.14, 'tb'); slab(g, f, c - w / 2, 2.68, c + w / 2, 3.55, 0, 0.14, 'lrt'); slab(g, f, c - w / 2 - 0.62, 3.55, c + w / 2 + 0.62, 3.72, 0, 0.26, ''); slab(g, f, c - w / 2 - 0.75, 3.72, c + w / 2 + 0.75, 3.95, 0, 0.44, ''); g.use(C.foot); slab(g, f, c - w / 2 - 0.3, 0.02, c + w / 2 + 0.3, 0.16, -0.55, 0.45, 'b'); } else { g.use(HALL.oak); sheet(g, f, hole, [], 0.03); } } else if (hi) { g.use(C.foot); slab(g, f, 0, 0.02, f.len, FOOT, 0, 0.12, 'b'); }
    if (hi) banded(g, f, 0, f.len, FOOT, BAND, open ? [[c - w / 2 - 0.5, c + w / 2 + 0.5, 3.6]] : []);
    const b = wins[i + 1] ?? 90, ends: [number, number][] = i === 0 ? [[-90, a - d], [a + d, (a + b) / 2], [(a + b) / 2, b - d]] : i === wins.length - 1 ? [[a + d, 90]] : [[a + d, (a + b) / 2], [(a + b) / 2, b - d]];
    for (const [p, q] of ends) { if (T(q, RB) - T(p, RB) < 0.3) continue; const e = between(p, q, RB); wall.use(C.stone); sheet(wall, e, rect(0, 0, e.len, BAND)); if (hi) { g.use(C.foot); slab(g, e, 0, 0.02, e.len, FOOT, 0, 0.12, 'b'); banded(g, e, 0, e.len, FOOT, BAND); } }
  }
  // upper floors: a tall window with its frame of stone in every bay, a small one under it
  for (let i = 0; i <= wins.length; i++) {
    const a = wins[i], left = i === 0 ? -90 : wins[i - 1]! + half, right = a === undefined ? 90 : a - half, mid = (left + right) / 2; for (const [p, q] of [[left, mid], [mid, right]] as const) { if (T(q, RW) - T(p, RW) < 0.3) continue; const e = between(p, q, RW); wall.use(C.buff); sheet(wall, e, rect(0, base, e.len, HEAD + 0.1)); } if (a === undefined) continue;
    const f = between(a - half, a + half, RW), c = f.len / 2, w = 1.7, v = 9.35, t = 12.7; lights(g, hi, f, rect(0, base, f.len, HEAD + 0.1), [{ u: c, w, v, t, nx: 4, bars: [0.17, 0.34, 0.51, 0.73, 0.87] }, { u: c, w: 0.52, v: 6.95, t: 7.5, nx: 2, bars: [0.5] }], SMALL); if (!hi) continue;
    g.use(C.white); slab(g, f, c - 0.05, v, c + 0.05, v + 0.73 * (t - v), -0.24, -0.1, 'tb'); slab(g, f, c - w / 2, v + 0.73 * (t - v) - 0.07, c + w / 2, v + 0.73 * (t - v) + 0.07, -0.24, -0.1, 'lr');
    g.use(C.stone); for (const s of [-1, 1]) slab(g, f, c + s * (w / 2 + 0.2) - 0.2, v, c + s * (w / 2 + 0.2) + 0.2, t, 0, 0.1, 'tb'); slab(g, f, c - w / 2 - 0.52, t, c + w / 2 + 0.52, t + 0.55, 0, 0.1, ''); slab(g, f, c - w / 2 - 0.32, t + 0.55, c + w / 2 + 0.32, t + 0.8, 0, 0.18, ''); slab(g, f, c - 1.24, t + 0.8, c + 1.24, t + 1.02, 0, 0.42, ''); slab(g, f, c - w / 2 - 0.5, v - 0.2, c + w / 2 + 0.5, v, 0, 0.24, ''); slab(g, f, c - w / 2 - 0.3, v - 0.55, c + w / 2 + 0.3, v - 0.2, 0, 0.1, ''); slab(g, f, c - 0.62, v - 1.1, c + 0.62, v - 0.55, 0, 0.14, ''); slab(g, f, c - 0.42, 6.75, c + 0.42, 6.95, 0, 0.08, '');
  }
  g.append(wall.smooth(20));
  for (const a of [-73.5, -45.75, -15.25, 15.25, 45.75, 73.5]) for (const s of [-3.9, 3.9]) { const q = P(a + s, 10.02); g.use(C.stone); order(g, q[0], q[1], LEDGE, HEAD, 0.4, { lo: !hi, cap: 'ionic', flutes: 0 }); }
}

/** One wing beside the round front, seen from the street: windows in three rows over a foot with cellar windows. */
function wing(g: Geo, hi: boolean, f: Face, n: number, door: number | null): void {
  const u0 = 0.5, u1 = f.len - 0.4, w = 1.36, bars = [0.25, 0.5, 0.75], dw = 1.5, hole = door === null ? null : rect(door - dw / 2, 1.3, door + dw / 2, 3.9), free = (l: Light[]): Light[] => l.filter((q) => door === null || Math.abs(q.u - door) > 1.7);
  const cellar = free(row(u0, u1, n, { w: 1.2, v: 0.35, t: 1.2, nx: 3, bars: [0.5], glass: GL.dim })), low = free(row(u0, u1, n, { w: 1.25, v: 2.75, t: 5.15, nx: 3, bars })); lights(g, hi, f, rect(0, 0, f.len, BAND + 0.1), [...cellar, ...low], BASE, hole ? [hole] : []);
  lights(g, hi, f, rect(0, BAND + 0.1, f.len, HEAD + 0.1), [...row(u0, u1, n, { w, v: 7.45, t: 10.45, nx: 3, bars: [0.2, 0.4, 0.6, 0.8] }), ...row(u0, u1, n, { w, v: 11.95, t: 14.35, nx: 3, bars })], SMALL);
  if (hi) { banded(g, f, 0, f.len, FOOT, 2.75, door === null ? [] : [[door - 1.35, door + 1.35, 9]]); for (const q of row(u0, u1, n, { w: 0, v: 0, t: 0 })) for (const [v, t] of [[7.45, 10.45], [11.95, 14.35]] as const) { g.use(C.stone); slab(g, f, q.u - w / 2 - 0.18, v - 0.2, q.u + w / 2 + 0.18, v, 0, 0.12, ''); for (const s of [-1, 1]) slab(g, f, q.u + s * (w / 2 + 0.08) - 0.08, v, q.u + s * (w / 2 + 0.08) + 0.08, t, 0, 0.05, 'tb'); slab(g, f, q.u - w / 2 - 0.16, t, q.u + w / 2 + 0.16, t + 0.3, 0, 0.07, ''); } }
  if (hole && door !== null) { if (hi) { g.use(C.stone); reveal(g, f, hole, 0, -0.5); oaken(g, g, hi, f, door - dw / 2, door + dw / 2, 1.3, 3.9, -0.5); g.use(C.stone); for (const s of [-1, 1]) slab(g, f, door + s * 1.05 - 0.3, 1.3, door + s * 1.05 + 0.3, 4.3, 0, 0.5, 'b'); slab(g, f, door - 1.5, 4.3, door + 1.5, 4.75, 0, 0.66, ''); g.use(C.foot); slab(g, f, door - 1.4, 0.05, door + 1.4, 1.3, 0, 1.3, 'b'); steps(g, f, door - 1.4, door + 1.4, 0.15, 7, (1.3 - 0.15) / 7, 0.3, 1.3); } else { g.use(HALL.oak); sheet(g, f, hole, [], 0.03); } }
}

/** The low hall at the corner, with its porch. */
function corner(g: Geo, hi: boolean): void {
  const N = F(-334.3, 859.3, -348.1, 859.3), E = F(-334.3, 873.1, -334.3, 859.3), T0 = 9.7, T1 = 10.9, TOP = 11.9, W = F(-348.1, 859.3, -348.1, 863.7);
  for (const [f, us, low] of [[N, [2.5, 5.05, 7.6, 10.15, 12.7], []], [E, [1.5, 3.9, 6.3, 8.7, 11.1], [2.4, 4.3, 6.2]]] as const) {
    lights(g, hi, f, rect(0, 0, f.len, 4.9), low.map((u) => ({ u, w: 0.8, v: 2.6, t: 4, nx: 2, bars: [0.5] })), BASE); lights(g, hi, f, rect(0, 4.9, f.len, T0 + 0.1), us.map((u) => ({ u, w: 0.98, v: 8.5, t: 9.2, nx: 3, bars: [0.5] })), SMALL); g.use(C.stone); slab(g, f, 0, 4.62, f.len, 4.95, 0, 0.1, ''); if (!hi) continue;
    banded(g, f, 0, f.len, 0.4, 2.6); banded(g, f, low.length ? 7.2 : 0, f.len, 2.6, 4.6); g.use(C.stone); us.forEach((u, i) => { const next = us[i + 1]; if (next !== undefined) { const q = (u + next) / 2; slab(g, f, q - 0.33, 5.15, q + 0.33, T0, 0, 0.12, 'tb'); slab(g, f, q - 0.4, 4.95, q + 0.4, 5.15, 0, 0.17, 'b'); } for (const s of [-1, 1]) { slab(g, f, u + s * 0.6 - 0.11, 8.42, u + s * 0.6 + 0.11, 9.28, 0, 0.07); slab(g, f, u + s * 0.76 - 0.06, 9, u + s * 0.76 + 0.06, 9.4, 0, 0.066); } slab(g, f, u - 0.7, 9.2, u + 0.7, 9.42, 0, 0.074); slab(g, f, u - 0.66, 8.3, u + 0.66, 8.5, 0, 0.09); }); g.use(C.buff); const k = 11, h = (T0 - 4.95) / k; for (const u of f === N ? [0.62] : [13.18]) for (let i = 0; i < k; i++) slab(g, f, u - 0.6, 4.95 + i * h + 0.04, u + 0.6, 4.95 + (i + 1) * h - 0.04, 0, 0.09);
  }
  g.use(C.buff); sheet(g, W, rect(0, 0, W.len, T0 + 0.1)); const path = at([-334.3, 873.1, -334.3, 859.3, -348.1, 859.3, -348.1, 863.7]), back = at([-334.75, 873.1, -334.75, 859.75, -347.65, 859.75, -347.65, 863.7]); mould(g, path, false, hi ? [[0, T0], [0.1, T0 + 0.02], [0.1, T0 + 0.26], [0.16, T0 + 0.3], [0.16, T0 + 0.6], [0.26, T0 + 0.72], [0.55, T0 + 0.84], [0.62, T1 - 0.05], [0, T1]] : [[0, T0], [0.16, T0 + 0.6], [0.6, T1 - 0.05], [0, T1]], C.white); strip(g.use(C.white), path, T1 - 0.02, back, T1 - 0.02); g.use(C.buff); strip(g, back, T1 - 0.05, back, TOP - 0.1); mould(g, back, false, [[0, TOP - 0.14], [0.1, TOP - 0.12], [0.1, TOP], [-0.3, TOP]], C.white); g.use(C.roof); g.cap(at([-347.7, 859.7, -347.7, 873.1, -334.7, 873.1, -334.7, 859.7]), TOP - 0.03);
  // the porch: stone, its door under a round arch faces the street
  const p = [F(-333.4, 862.2, -333.4, 855.7), F(-333.4, 855.7, -338.9, 855.7), F(-338.9, 855.7, -338.9, 859.3), F(-334.3, 862.2, -333.4, 862.2)], H = 6.05, d: Light = { u: 3.1, w: 1.7, v: 0.9, t: 3.75, rise: 0.85 }; p.forEach((f, i) => { g.use(C.stone); sheet(g, f, rect(0, 0, f.len, H), hi && i === 0 ? [loopOf(d, 12)] : []); if (hi && f.len > 1) banded(g, f, 0, f.len, 0.9, H - 0.05, i ? [] : [[d.u - 1.25, d.u + 1.25, 5]]); });
  const f = p[0]!; if (hi) { g.use(C.stone); reveal(g, f, loopOf(d, 12), 0, -0.45); g.use(GL.lobby); sheet(g, f, loopOf(d, 12), [], -0.45); oaken(g, g, hi, f.sub(0, f.len, 0, 0.03), d.u - 0.85, d.u + 0.85, 0.9, 3.75, -0.45); g.use(C.stone); for (const s of [-1, 1]) slab(g, f, d.u + s * 1.05 - 0.2, 0, d.u + s * 1.05 + 0.2, 4.9, 0, 0.12, 't'); slab(g, f, d.u - 0.2, 4.55, d.u + 0.2, 5.1, 0, 0.16, ''); g.use(C.foot); slab(g, f, d.u - 1.3, 0.05, d.u + 1.3, 0.9, 0, 0.9, 'b'); steps(g, f, d.u - 1.3, d.u + 1.3, 0.15, 5, 0.15, 0.3, 0.9); } else { g.use(HALL.oak); sheet(g, f, loopOf(d, 3), [], 0.03); }
  mould(g, at([-334.3, 862.2, -333.4, 862.2, -333.4, 855.7, -338.9, 855.7, -338.9, 859.3]), false, [[0, H - 0.15], [0.1, H - 0.1], [0.34, H + 0.1], [0.38, H + 0.4], [0.05, H + 0.55]], C.stone); g.use(C.roof); g.cap(at([-339, 855.6, -339, 859.35, -334.35, 859.35, -334.35, 862.3, -333.3, 862.3, -333.3, 855.6]), H + 0.53);
}

function build(hi: boolean): Geo {
  const g = new Geo(), n = hi ? 24 : 9, south = BZ + RW * Math.sin((end(RW) * Math.PI) / 180), north = BZ - RW * Math.sin((end(RW) * Math.PI) / 180); hall(g, hi); bow(g, hi); wing(g, hi, F(WING, 931.4, WING, south), 8, 16); wing(g, hi, F(WING, north, WING, 873.1), 3, null); corner(g, hi);
  { const f = F(-349, 931.4, WING, 931.4), q = F(-349, 926.6, -349, 931.4); lights(g, hi, f, rect(0, 0, f.len, HEAD + 0.1), [2.75, 7.45, 11.95].flatMap((v) => row(0.6, f.len - 0.6, 4, { w: 1.36, v, t: v + 2.4, nx: 3, bars: [0.33, 0.66] })), SMALL); g.use(C.buff); sheet(g, q, rect(0, 0, q.len, HEAD + 0.1)); }
  g.use(C.buff); for (const f of [F(WING, 873.1, -348.1, 873.1), F(-348.1, 873.1, -348.1, 863.7)]) sheet(g, f, rect(0, 4, f.len, HEAD + 0.1)); if (hi) { g.use(C.stone); slab(g, F(WING, 873.1, -348.1, 873.1), 0, 11.6, 1.1, HEAD, 0, 0.08, 'b'); }
  // round the ground floor's ledge, the great cornice and the attic behind it
  const ledge = (r: number): number[] => [...at([WING, 931.4]), ...arc(r, n), ...at([WING, 873.1])]; mould(g, ledge(10.6), false, hi ? [[0, BAND - 0.02], [0.06, BAND], [0.06, BAND + 0.4], [0.14, BAND + 0.46], [0.2, LEDGE - 0.1], [0.2, LEDGE], [0.05, LEDGE + 0.03]] : [[0, BAND], [0.2, LEDGE - 0.1], [0.05, LEDGE]], C.stone); g.use(C.stone); { const a = arcs(BX, BZ, 10.7, -end(10.7), end(10.7), n), b = arcs(BX, BZ, RW - 0.1, -end(RW - 0.1), end(RW - 0.1), n); strip(g, at(a), LEDGE + 0.01, at(b), LEDGE + 0.01); }
  const round = (x: number, d: number, r: number): number[] => { const q = (Math.acos((x - BX) / r) * 180) / Math.PI; return [...at([-348.1 + d, 863.7 + d, -386 + d, 863.7 + d, -386.9 + d, 926.6 - d, -349 + d, 926.6 - d, -349 + d, 931.4 - d, x, 931.4 - d]), ...at(arcs(BX, BZ, r, -q, q, n)), ...at([x, 873.1 + d, -348.1 + d, 873.1 + d])]; };
  { const a = arcs(BX, BZ, 10.42, -end(10.42), end(10.42), n), b = arcs(BX, BZ, RW - 0.1, -end(RW - 0.1), end(RW - 0.1), n); g.use(C.stone); strip(g, at(b), HEAD + 0.01, at(a), HEAD + 0.01); } mould(g, round(WING, 0, 10.42), true, hi ? CROWN : CROWN_LO, C.white);
  const top = round(WING - 0.5, 0.5, RW + 0.05), t = [...at([-386 + 0.5, 864.2, -386.9 + 0.5, 926.1])]; g.use(C.white); strip(g, [...round(WING, 0, 10.42), ...round(WING, 0, 10.42).slice(0, 2)], CORN - 0.02, [...top, ...top.slice(0, 2)], CORN - 0.02); const drum = new Geo(); drum.use(C.buff); strip(drum, top.slice(6), CORN - 0.1, top.slice(6), ATTIC - 0.2); strip(drum, [...top.slice(-2), ...top.slice(0, 2)], CORN - 0.1, [...top.slice(-2), ...top.slice(0, 2)], ATTIC - 0.2); g.append(drum.smooth(16)); mould(g, top, true, hi ? [[0, ATTIC - 0.22], [0.08, ATTIC - 0.2], [0.16, ATTIC - 0.08], [0.16, ATTIC + 0.04], [-0.35, ATTIC + 0.05]] : [[0, ATTIC - 0.22], [0.16, ATTIC - 0.08], [0.16, ATTIC + 0.04], [-0.35, ATTIC + 0.05]], C.white);
  g.use(C.roof); { const y = ATTIC + 0.02, x = WING - 0.5, q = (Math.acos((x - BX) / RW) * 180) / Math.PI; g.cap([t[0]!, t[1]!, t[2]!, t[3]!, ...at([-347.6, 926.1, -347.6, 864.2])], y); g.cap(at([-347.6, 873.6, -347.6, 930.9, x, 930.9, x, 873.6]), y); g.cap(at(arcs(BX, BZ, RW, -q, q, n)), y); g.cap(at([-348.5, 926.1, -348.5, 930.9, -347.6, 930.9, -347.6, 926.1]), y); }
  if (hi) { const rail = round(WING, 0, 10.42); g.use(C.white); for (let i = 0; i + 1 < rail.length / 2; i++) { const f = Face.from(rail[i * 2]!, rail[i * 2 + 1]!, rail[i * 2 + 2]!, rail[i * 2 + 3]!), k = Math.max(1, Math.round(f.len / 0.95)); for (let j = 0; j < k; j++) { const u = ((j + 0.5) * f.len) / k; slab(g, f, u - 0.13, HEAD + 0.86, u + 0.13, HEAD + 1.07, 0.2, 0.66, 't'); } } }
  // the storey of machines, dark metal in upright ribs
  g.use(C.plant); for (const f of Face.ring(at([-381, 869, -381.6, 921, -352.5, 921, -352.5, 869]))) { sheet(g, f, rect(0, ATTIC, f.len, PLANT)); if (hi) { const k = Math.round(f.len / 0.9); for (let i = 0; i < k; i++) slab(g, f, ((i + 0.4) * f.len) / k, ATTIC, ((i + 0.55) * f.len) / k, PLANT, 0, 0.07, 'tb'); slab(g, f, 0, PLANT - 0.12, f.len, PLANT + 0.05, 0, 0.12); } } g.cap(at([-381, 869, -381.6, 921, -352.5, 921, -352.5, 869]), PLANT);
  return clean(g);
}

const w = (x0: number, z0: number, x1: number, z1: number): number[] => [x0, z0, x0, z1, x1, z1, x1, z0];
export const sandfordFleming: LandmarkDef = {
  id: 'uoft-sandford-fleming', name: 'Sandford Fleming Building', blurb: 'Built for physics in 1907, with a lecture theatre behind the round front. Engineers moved in; after a great fire in 1977 they built it up again inside the old walls.', x: OX, z: OZ, yaw: 0,
  clear: [[-387.5, 862.5, -387.5, 928, -324, 933, -323.5, 884, -333.5, 872.9, -347, 872.9, -347, 862.5], [-349, 855, -349, 872.9, -333, 872.9, -333, 855]], view: lookFrom(-296, 868, -330, 893),
  build: () => ({ geo: build(true), far: build(false), solid: [w(-386.9, 863.7, -348.1, 926.65), w(-349, 873.1, WING, 931.4), arcs(BX, BZ, 10.75, -end(10.75), end(10.75), 10), w(-348.1, 859.3, -334.3, 873.1), w(-338.9, 855.7, -333.4, 862.2)] }),
};
