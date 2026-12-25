/**
 * The McDonald's at 160 Spadina Avenue, north-west corner of Queen and Spadina: two storeys of brick painted charcoal between two white bands, a black
 * band with the name, a red block on the roof at the corner. The house of the city stands behind it (`houses` in tools/data/places/queen-west.ts makes it
 * plain) and brings the shop fronts with their doors and the counter inside; this is all that stands in front of its walls. Names are in plain type, where the real
 * ones carry the arches stands the name. Measures from photographs of 2018, 2023 and 2024: docs/credits/places-queen-west.md.
 */
import { Geo, type V2, type V3 } from '../../core/geo.ts';
import { defineMaterial } from '../../core/materials.ts';
import type { RGB } from '../../shared/city-types.ts';
import { steelDoor } from './door-kit.ts';
import { FacadeStyle, PANES, rec, type BuildingRec } from './facade.ts';
import { Face, beam, clean, lookFrom, rect, reveal, sheet, slab, sweep } from './kit.ts';
import { GL, L, M } from './mats.ts';
import { bars } from './openings.ts';
import { CASE, INK, fit, lit, name, paint } from './signage.ts';
import type { LandmarkDef, PropLight } from './types.ts';

const OX = -1158, OZ = -558;
/** Outline of the house in the data of the city (way 122204949): west end of the Queen Street front, the corner, north end of the Spadina front, back. */
const W: V2 = [-1165.59, -552.88], C: V2 = [-1151.73, -552.65], N: V2 = [-1151.57, -562.65], B: V2 = [-1165.3, -563.07];
export const QUEEN_SPADINA_RING: number[] = [...B, ...W, ...C, ...N];
const Q = Face.from(W[0] - OX, W[1] - OZ, C[0] - OX, C[1] - OZ), S = Face.from(C[0] - OX, C[1] - OZ, N[0] - OX, N[1] - OZ);

const BRICK = defineMaterial('lm.qs.brick', { color: [0.262, 0.266, 0.28], rough: 0.8, tex: 'brick_dark' }), TILE = defineMaterial('lm.qs.tile', { color: [0.2, 0.135, 0.115], rough: 0.32 }), JOINT = paint('qs.joint', [0.09, 0.065, 0.06], 0.7), SEAM = paint('qs.seam', [0.17, 0.17, 0.175], 0.5), SHUTTER = defineMaterial('lm.qs.shutter', { color: [0.27, 0.16, 0.145], rough: 0.55 });
const RED = paint('qs.red', [0.72, 0.1, 0.12], 0.42), BLOCK = lit('qs.block', [0.8, 0.1, 0.11], 1.15, [0.95, 0.07, 0.06]), LINE = lit('qs.line', [0.95, 0.9, 0.78], 6, [1, 0.8, 0.5]), LAMP = lit('qs.lamp', [0.95, 0.93, 0.88], 14, [1, 0.88, 0.68]);

/** The painted brick stands this far in front of the house, the glass upstairs just behind it. */
const T = 0.2, PANE = 0.03, ROOF = 7.8, LOW: V2 = [4.1, 4.5], HIGH: V2 = [6.2, 6.6], /** the brick and the bands end here on Spadina */ END = 7.7;
/** Along Queen Street everything is measured from the corner, as on Spadina. */
const q = (s: number): number => Q.len - s;
/** Plan path along both fronts, from s on Queen Street round the corner to u on Spadina. */
const path = (s: number, u: number): number[] => [Q.p(q(s), 0), Q.p(Q.len, 0), S.p(u, 0)].flatMap((p) => [p[0], p[2]]);
/** Windows upstairs: from, to (from the corner), lights side by side. */
const QUEEN: [number, number, number][] = [[1.3, 3.95, 3], [5.25, 6.05, 1], [7.2, 9.8, 3]], SPADINA: [number, number, number][] = [[0.8, 2.95, 3], [3.95, 6.05, 3]], /** way in for deliveries */ BACK: V2 = [12.2, 13.35];

/** Brick with its windows; the wall west of the bands comes down to the pavement. */
function walls(g: Geo, hi: boolean): void {
  const upper = (f: Face, u0: number, u1: number, wins: V2[][], n: number[]): void => {
    g.use(BRICK); sheet(g, f, rect(u0, LOW[0], u1, ROOF), wins, T);
    wins.forEach((h, i) => { if (!hi) return; g.use(BRICK); reveal(g, f, h, T, PANE); const lay = f.sub(0, f.len, 0, PANE); bars(g, lay, h, n[i]!, [], L.frameDark, 0.07, 0.055, 0); });
  };
  upper(Q, 0, Q.len + T, QUEEN.map(([a, b]) => rect(q(b), LOW[1], q(a), HIGH[0])), QUEEN.map((w) => w[2])); upper(S, -T, END, SPADINA.map(([a, b]) => rect(a, LOW[1], b, HIGH[0])), SPADINA.map((w) => w[2]));
  g.use(BRICK); const back = rect(q(BACK[1]), 0.1, q(BACK[0]), 2.92); sheet(g, Q, [[0, 0.1], [q(BACK[1]), 0.1], [q(BACK[1]), 2.92], [q(BACK[0]), 2.92], [q(BACK[0]), 0.1], [q(11.7), 0.1], [q(11.7), LOW[0]], [0, LOW[0]]], [], T); if (hi) reveal(g, Q, back, T, 0.02, true);
  // pier between the windows and the roller door, and the end of the bands on Spadina
  slab(g, Q, q(7.2), 0.1, q(6.84), 3.1, 0, T, 'tb'); g.quad(S.p(END, LOW[0], T), S.p(END, LOW[0], 0), S.p(END, ROOF, 0), S.p(END, ROOF, T)); if (hi) slab(g, Q, q(6.84), 0.1, q(1.95), 1.08, 0.02, T - 0.03, 'b');
  if (hi) steelDoor(g, Q, q(BACK[1]) + 0.05, q(BACK[0]) - 0.05, 0.1, 2.5, { leaf: L.frameDark, frame: CASE, pane: 'slot' }); else { g.use(L.frameDark); slab(g, Q, q(BACK[1]) + 0.05, 0.1, q(BACK[0]) - 0.05, 2.5, 0, 0.05, 'b'); }
  // coping, and the chimney
  g.use(M.steelDark); sweep(g, path(Q.len, END), false, [[T, ROOF - 0.05], [T + 0.04, ROOF - 0.05], [T + 0.04, ROOF + 0.09], [-0.3, ROOF + 0.09], [-0.3, ROOF - 0.05]], 0, true);
  g.use(BRICK); const c0 = Q.p(q(10.9), 0, 0.02 + T), c1 = Q.p(q(9.65), 0, 0.02 + T), c2 = Q.p(q(9.65), 0, -0.72), c3 = Q.p(q(10.9), 0, -0.72); g.extrude([c0, c1, c2, c3].flatMap((p) => [p[0], p[2]]), ROOF - 0.1, 9.25);
}
/** The two white bands, the lower one down to the pavement in the west, the upper one a roof with lamps under it, deeper on Spadina. */
function bands(g: Geo, hi: boolean): void {
  const out = T + 0.2; g.use(L.panelWhite); sweep(g, path(11.7, END), false, [[0, LOW[0]], [out, LOW[0]], [out, LOW[1]], [0, LOW[1]]], 0, true);
  slab(g, Q, q(11.7), 0.1, q(11.48), LOW[0], 0, out, 'tb'); slab(g, S, 7.4, LOW[1], END, HIGH[0], 0, out, 'tb');
  const dq = T + 0.36, ds = T + 0.62, west = q(11.95), a = (v: number): V3 => Q.p(west, v, 0), b = (v: number): V3 => Q.p(west, v, dq), e = (v: number): V3 => Q.p(Q.len + ds, v, dq), i = (v: number): V3 => Q.p(Q.len, v, 0), m = (v: number): V3 => S.p(END + 0.02, v, ds), k = (v: number): V3 => S.p(END + 0.02, v, 0), [y0, y1] = HIGH;
  g.quad(b(y0), e(y0), e(y1), b(y1)); g.quad(e(y0), m(y0), m(y1), e(y1)); g.quad(a(y0), b(y0), b(y1), a(y1)); g.quad(m(y0), k(y0), k(y1), m(y1)); g.quad(b(y1), e(y1), i(y1), a(y1)); g.quad(e(y1), m(y1), k(y1), i(y1)); g.quad(a(y0), i(y0), e(y0), b(y0)); g.quad(i(y0), k(y0), m(y0), e(y0));
  if (!hi) return; g.use(LAMP); for (const p of SPOTS) { const [x, , z] = p; g.quad([x - 0.08, y0 - 0.006, z - 0.08], [x + 0.08, y0 - 0.006, z - 0.08], [x + 0.08, y0 - 0.006, z + 0.08], [x - 0.08, y0 - 0.006, z + 0.08]); }
  // joints between the white panels
  g.use(JOINT); for (const v of [LOW, HIGH]) { const d = v === LOW ? out : dq, end = v === LOW ? 11.7 : 11.95; for (let s = 2.2; s < end - 0.4; s += 2.44) slab(g, Q, q(s) - 0.006, v[0], q(s) + 0.006, v[1], d, d + 0.004, 'lrtb'); const o = v === LOW ? out : ds; for (let u = 1.8; u < END - 0.4; u += 2.44) slab(g, S, u - 0.006, v[0], u + 0.006, v[1], o, o + 0.004, 'lrtb'); }
}
/** Lamps under the upper band. */
const SPOTS: V3[] = [...[4.6, 6.6, 10.4].map((s) => Q.p(q(s), HIGH[0], T + 0.2)), ...[0.4, 3.4, 6.7].map((u) => S.p(u, HIGH[0], T + 0.36))];

/** What frames the ground floor: black band with the names, red stripe and red post, the tiled post at the corner, roller door, the dark way in at 160. */
function street(g: Geo, hi: boolean): void {
  const d = T + 0.08, r = T + 0.11; g.use(CASE); slab(g, Q, q(11.48), 3.1, Q.len + d, LOW[0], 0, d, 't'); slab(g, S, -d, 3.4, 7.4, LOW[0], 0, d, 't'); slab(g, Q, q(11.48), 0.1, q(9.9), 3.1, 0, T, 'tb'); if (hi) { g.use(SEAM); for (const v of [1.1, 2.1]) slab(g, Q, q(11.48), v - 0.005, q(9.9), v + 0.005, T, T + 0.003, 'lr'); slab(g, Q, q(10.69) - 0.005, 0.24, q(10.69) + 0.005, 3.1, T, T + 0.003, 'tb'); slab(g, Q, q(11.48), 0.1, q(9.9), 0.24, T, T + 0.012, 'b'); }
  g.use(RED); slab(g, S, -r, 3.1, 7.4, 3.4, 0, r); slab(g, Q, q(0.72), 3.1, Q.len + r, 3.4, 0, r); slab(g, S, 7.4, 0.1, END, LOW[0], 0, T + 0.14, 'tb');
  const t = T - 0.02; g.use(TILE); slab(g, Q, q(0.68), 0.1, Q.len + t, 3.1, 0, t, 'tb'); slab(g, S, -t, 0.1, 0.68, 3.1, 0, t, 'tb');
  g.use(SHUTTER); if (!hi) slab(g, Q, q(9.9), 0.1, q(7.2), 3.1, 0, 0.06, 'tblr'); else for (let i = 0; i < 12; i++) slab(g, Q, q(9.9), 0.15 + i * 0.246, q(7.2), 0.15 + i * 0.246 + 0.226, 0.01, 0.07, 'lr');
  // 160: a dark front, set back
  g.use(CASE); slab(g, S, END, 2.62, S.len, 3.12, 0, 0.1, 'lr'); g.use(GL.dark); sheet(g, S, rect(END, 0.1, S.len, ROOF), [], 0.03); g.use(L.frameDark); for (const u of [END + 0.05, 8.78, S.len - 0.05]) slab(g, S, u - 0.05, 0.1, u + 0.05, ROOF, 0.03, 0.09, 'tb'); for (const v of [0.2, 3.95, 5.7, ROOF - 0.06]) slab(g, S, END, v - 0.06, S.len, v + 0.06, 0.03, 0.08, 'lr');
  name(g, hi, S, 'sans', '160', 8.18, 2.76, 0.24, L.panelWhite, { d: 0.1, depth: 0.012, center: true });
  // the names; the accent is set by hand, the type has none
  fit(g, hi, S, 'black', "McDonald's", 0.8, 4.4, 3.47, 0.55, INK.white, { d, depth: 0.09, track: -0.02 }); const w = fit(g, hi, Q, 'geo', 'McCafe', q(2.5), q(0.95), 3.44, 0.42, INK.white, { d, depth: 0.07 }), x = q(2.5) + (q(0.95) - q(2.5) + w) / 2; if (hi) { g.use(INK.white); g.quad(Q.p(x - 0.17, 3.83, d + 0.07), Q.p(x - 0.11, 3.83, d + 0.07), Q.p(x - 0.03, 3.95, d + 0.07), Q.p(x - 0.1, 3.95, d + 0.07)); }
  if (hi) { g.use(JOINT); for (const v of [0.72, 1.32, 1.92, 2.52]) { slab(g, Q, q(0.68), v, Q.len + t, v + 0.012, t, t + 0.004, 'lrtb'); slab(g, S, -t, v, 0.68, v + 0.012, t, t + 0.004, 'lrtb'); } }
  // small signs across the pavement, one on either street
  for (const [f, u] of [[Q, q(9.75)], [S, 7.55]] as const) {
    const p0 = f.p(u, 0, T + 0.2), p1 = f.p(u, 0, T + 1.12), side = Face.from(p0[0], p0[2], p1[0], p1[2]), v0 = 3.38, v1 = 4.42, h = 0.09; g.use(CASE); beam(g, f.p(u, 3.9, 0), f.p(u, 3.9, T + 0.2), 0.08, 0.3, [0, 1, 0], false);
    for (const s of [side.sub(0, side.len, 0, 0), side.back(0)]) { g.use(BLOCK); slab(g, s, 0, v0, s.len, v1, -h, h, 'lrtb'); fit(g, hi, s, 'black', "McDonald's", 0.07, s.len - 0.07, 3.84, 0.13, INK.yellow, { d: h, depth: 0.015 }); }
    g.use(RED); for (const [a, b] of [[side.p(0, v0, -h), side.p(0, v0, h)], [side.p(side.len, v0, h), side.p(side.len, v0, -h)]] as const) g.quad(a, b, [b[0], v1, b[2]], [a[0], v1, a[2]]); g.quad(side.p(0, v1, h), side.p(side.len, v1, h), side.p(side.len, v1, -h), side.p(0, v1, -h)); g.quad(side.p(0, v0, -h), side.p(side.len, v0, -h), side.p(side.len, v0, h), side.p(0, v0, h));
  }
}
/** The red block on the roof with a line of light along its edge, and the aerials behind it. */
function block(g: Geo, hi: boolean): void {
  const y0 = HIGH[1], y1 = 9.3, d = T + 0.06, lq = 2.8, ls = 2.4, at = (s: number, u: number): V2 => { const a = Q.p(q(s), 0, d), b = S.p(u, 0, d), c = Q.p(Q.len, 0, 0); return [a[0] + b[0] - c[0], a[2] + b[2] - c[2]]; };
  const ring = [...at(lq, ls), ...at(lq, 0), ...at(0, 0), ...at(0, ls)]; g.use(BLOCK); g.extrude(ring, y0, y1); if (hi) { g.use(LINE); sweep(g, [...at(lq, 0), ...at(0, 0), ...at(0, ls)], false, [[0.0, y1 - 0.02], [0.05, y1 - 0.02], [0.05, y1 + 0.05], [-0.05, y1 + 0.05]], 0, true); }
  const f = Face.from(...at(lq, 0), ...at(0, 0)), s = Face.from(...at(0, 0), ...at(0, ls)); for (const w of [f, s]) { fit(g, hi, w, 'black', "McDonald's", 0.2, w.len - 0.2, 7.75, 0.5, INK.yellow, { d: 0, depth: 0.08 }); if (!hi) continue; g.use(RED); for (const k of [1, 2]) { const u = (w.len * k) / 3; slab(g, w, u - 0.008, y0, u + 0.008, y1, 0, 0.004, 'lrtb'); } }
  const [x, z] = at(2.1, 2.9); for (const [i, dx, dz] of [[0, 0, 0], [1, 0.75, 0.1], [2, 1.5, -0.05]] as const) { g.use(M.galvanised); if (hi) g.cylinder([x + dx, ROOF - 0.2, z + dz], [x + dx, 10.5 - i * 0.2, z + dz], 0.045, 0.045, 6, 'top'); g.use(L.panelGrey); g.box(x + dx, 9.75 - i * 0.2, z + dz + 0.1, 0.28, 1.25, 0.12); }
}

/** Behind every window a leaf of glass in front of the wall of the house: one bay, so that its edges lie behind the brick. */
function records(): BuildingRec[] {
  const leaf = (f: Face, u0: number, u1: number, seed: number): BuildingRec => rec([[u0, -0.4], [u0, PANE], [u1, PANE], [u1, -0.4]].flatMap(([u, d]) => { const p = f.p(u!, 0, d!); return [p[0] + OX, p[2] + OZ]; }), LOW[0], 6.95, FacadeStyle.GlassCurtain, { wall: [74, 75, 78], glass: [58, 60, 62], trim: [40, 36, 34], use: 3, floorH: 2.3, bayW: u1 - u0, tier: 2, seed, skin: PANES });
  return [...QUEEN.map(([a, b], i) => leaf(Q, q(b + 0.4), q(a - 0.4), 160 + i)), ...SPADINA.map(([a, b], i) => leaf(S, a - 0.4, b + 0.4, 170 + i))];
}
function build() {
  const hi = new Geo(), lo = new Geo(); for (const [g, h] of [[hi, true], [lo, false]] as const) for (const part of [walls, bands, street, block]) part(g, h);
  const wash = (p: V3): PropLight => ({ pos: [p[0], p[1] - 0.05, p[2]], color: [1, 0.86, 0.66], intensity: 9, range: 6, dir: [0, -1, 0], cone: 1.25 });
  return { geo: clean(hi), far: clean(lo), buildings: records(), solid: [], lights: [SPOTS[1]!, SPOTS[3]!, SPOTS[5]!].map(wash) };
}
export const queenSpadina: LandmarkDef = {
  id: 'queen-spadina', name: "McDonald's, Queen and Spadina", blurb: 'Two storeys of charcoal brick on the north-west corner of Queen and Spadina, open day and night. A cinema stood here until 1972.',
  x: OX, z: OZ, yaw: 0, clear: [], view: lookFrom(-1137, -536, -1153, -556), build,
};
