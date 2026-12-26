/**
 * Metro Toronto Convention Centre, North Building, along Front Street: a glass front that climbs back from the sidewalk at 45 degrees in steps, the highest in the middle. Boxes of glass hang over the way with dark
 * undersides, between them the wall stands back behind flagpoles; below runs a band of folded concrete, and under that a hall behind clear glass and round columns.
 * Outline, slopes and heights from the City's 3-D massing of 2026, everything else after street pictures of August 2026 (docs/credits/landmarks.md). What the posters say is our own.
 *
 * Heights (`v`) count from the DATUM of the corner at John Street (front-john.ts), whose `fit` turns them into heights over the land: the building stands level while the street falls by two and a half metres along it.
 */
import { Geo, m4, type V2, type V3 } from '../../core/geo.ts';
import { defineMaterial, Emit } from '../../core/materials.ts';
import { DATUM } from '../../shared/the-pint.ts';
import { landBase, riseAt } from '../../shared/rise.ts';
import { COLUMNS, COLUMN_Z, EAST, GLASS_Z, MIDDLE, TUB, TUBS, TUB_Z, WEST } from '../../shared/convention.ts';
import { addScreen, type ScreenPanel } from '../../world/screens.ts';
import { fit, FJ, glazing, joints, truss } from './front-john.ts';
import { beam, clean, Face, lerp, lookFrom, rect, sheet, slab } from './kit.ts';
import { letters, lettersWidth } from './letters.ts';
import { GL } from './mats.ts';
import { settle } from './on-land.ts';
import { pane } from './panes.ts';
import type { LandmarkBuild, LandmarkDef, PropLight } from './types.ts';

const m = (id: string, color: V3, rough: number, o: object = {}): number => defineMaterial(`lm.mtcc.${id}`, { color, rough, ...o }), room = { emissive: [1, 0.86, 0.66] as V3, channel: Emit.Interior, noSnow: true };
const M = {
  frame: m('frame', [0.63, 0.615, 0.575], 0.5, { metal: 0.25 }), mull: m('mullion', [0.13, 0.13, 0.125], 0.45, { metal: 0.4 }), under: m('underside', [0.13, 0.118, 0.1], 0.6, { noSnow: true }), column: m('column', [0.72, 0.7, 0.65], 0.75, { tex: 'concrete' }),
  wall: m('hall.wall', [0.7, 0.665, 0.6], 0.9, { ...room, tex: 'plaster', emit: 0.34 }), panel: m('hall.panel', [0.36, 0.25, 0.16], 0.7, { ...room, emit: 0.2 }), floor: m('hall.floor', [0.34, 0.31, 0.29], 0.55, { ...room, emit: 0.12 }), ceiling: m('hall.ceiling', [0.62, 0.6, 0.55], 0.95, { ...room, emit: 0.3 }), red: m('hall.red', [0.55, 0.07, 0.05], 0.5, { emissive: [1, 0.16, 0.1], emit: 0.12, channel: Emit.Interior }),
  lamp: m('lamp', [0.5, 0.48, 0.44], 0.5, { emissive: [1, 0.86, 0.62], emit: 6, channel: Emit.Interior }), teal: m('poster.teal', [0.05, 0.36, 0.38], 0.55, { emissive: [0.12, 0.8, 0.85], emit: 0.3, channel: Emit.Night }), sand: m('poster.sand', [0.86, 0.83, 0.76], 0.6, { emissive: [1, 0.95, 0.85], emit: 0.4, channel: Emit.Night }), navy: m('poster.navy', [0.05, 0.08, 0.2], 0.55, { emissive: [0.2, 0.3, 0.8], emit: 0.2, channel: Emit.Night }), rust: m('poster.rust', [0.62, 0.23, 0.09], 0.55, { emissive: [1, 0.4, 0.15], emit: 0.3, channel: Emit.Night }), blue: m('letters.blue', [0.06, 0.2, 0.5], 0.4, { ...room, emissive: [0.2, 0.5, 1], emit: 1.2 }),
} as const;
/** Glass over the slopes and boxes; clearer panes along the sidewalk. Both look out on the broadcasting centre. */
const across = [-430, 139, -650, 139] as const, HIGH = pane({ size: [1.45, 2.2], joint: [0.03, 0.03], metal: [0.34, 0.335, 0.32], tint: [0.55, 0.57, 0.56], mirror: 0.085, clear: 0.62, tilt: 0.003, street: across }), SLOPE = pane({ size: [1.45, 2.4], joint: [0.045, 0.035], metal: [0.33, 0.325, 0.31], tint: [0.5, 0.52, 0.52], mirror: 0.14, clear: 0.36, tilt: 0.0008 }), SHOP = pane({ size: [2, 2.4], joint: [0.02, 0.03], metal: [0.3, 0.3, 0.29], tint: [0.82, 0.87, 0.85], mirror: 0.05, clear: 0.88, tilt: 0.002, street: across });

/** One stretch of the front from its eastern to its western end. `lo` = underside of the box over the sidewalk (null: the wall stands on the band), `up` = where the upright glass ends and `top` = the way back from there. */
interface Bay { e: number; w: number; z: number; lo: number | null; top: readonly (readonly [z: number, v: number])[]; solid?: true }
const climb = (z: number, v: number, end: number): [number, number][] => [[z, v], [z + end - v, end]];
export const BAYS: readonly Bay[] = [
  { e: EAST, w: -465, z: 160.4, lo: null, top: [[160.4, 11.6], [164.5, 15.7], [164.5, 19.6], [170.9, 26]] }, { e: -465, w: -485, z: 156.2, lo: 9, top: climb(156.2, 11.6, 26), solid: true }, { e: -485, w: -499, z: 158.7, lo: null, top: climb(158.7, 14.3, 26) },
  { e: -499, w: -509, z: 155.8, lo: 9, top: climb(155.8, 11.6, 26) }, { e: -509, w: -528.4, z: 155.6, lo: 9, top: climb(155.6, 13.4, 28.8) }, { e: -528.4, w: -553.6, z: 155.5, lo: 13.3, top: climb(155.5, 15.6, 30.5) }, { e: -553.6, w: -573, z: 155.4, lo: 9, top: climb(155.4, 13.4, 28.8) }, { e: -573, w: -583, z: 155.2, lo: 9, top: climb(155.2, 11.6, 26) },
  { e: -583, w: -597, z: 158.1, lo: null, top: climb(158.1, 14.3, 26) }, { e: -597, w: -617, z: 154.9, lo: 9, top: climb(154.9, 11.6, 26), solid: true }, { e: -617, w: WEST, z: 158.8, lo: null, top: [[158.8, 11.6], [162.9, 15.7], [162.9, 19.6], [169.3, 26]] },
];
/** Top of the band, its lower edge, ceiling behind it; plane of the glass over it, wall at the back, roof of the halls behind. */
const BAND = 5, EDGE = 4.35, CEIL = 3.55, UP_Z = 161.5, BACK = 169.1, ROOF = 24, DEEP = -3.4;
const topAt = (b: Bay, z: number): number => { const t = b.top; if (z < b.z - 1e-6) return -1; for (let i = 1; i < t.length; i++) { const [a, p] = t[i - 1]!, [c, q] = t[i]!; if (z <= c && c > a) return lerp(p, q, (z - a) / (c - a)); } return z <= t[t.length - 1]![0] + 1e-6 ? t[t.length - 1]![1] : ROOF; }, lowAt = (b: Bay, z: number): number => (b.lo !== null && z < UP_Z - 1e-6 ? b.lo : BAND);
/** Side of a bay where it stands out from its neighbour: pieces between two depths, lower and upper edge at both. */
function cheeks(b: Bay, n: Bay | null): [z0: number, z1: number, a0: number, b0: number, a1: number, b1: number][] {
  const cuts = [...new Set([...b.top, ...(n?.top ?? [])].map(([z]) => z).concat(b.z, UP_Z, n?.z ?? b.z))].sort((p, q) => p - q).filter((z) => z >= b.z - 1e-6), out: [number, number, number, number, number, number][] = [], E = 1e-4;
  for (let i = 1; i < cuts.length; i++) { const z0 = cuts[i - 1]!, z1 = cuts[i]!; if (z1 - z0 < 0.05) continue; const p = z0 + E, q = z1 - E, t = [topAt(b, p), topAt(b, q)], l = [lowAt(b, p), lowAt(b, q)], there = n && topAt(n, p) > 0, u = there ? [topAt(n, p), topAt(n, q)] : null, k = there ? [lowAt(n, p), lowAt(n, q)] : null;
    if (!u || !k) { out.push([z0, z1, l[0]!, t[0]!, l[1]!, t[1]!]); continue; } if (t[0]! - u[0]! > 0.1 || t[1]! - u[1]! > 0.1) out.push([z0, z1, Math.max(l[0]!, u[0]!), t[0]!, Math.max(l[1]!, u[1]!), Math.max(t[1]!, u[1]!)]); if (k[0]! - l[0]! > 0.1) out.push([z0, z1, l[0]!, Math.min(t[0]!, k[0]!), l[1]!, Math.min(t[1]!, k[1]!)]); }
  return out;
}

/** Clear panes near by, dim glass from afar. No bars of its own on the slopes (`bar` 0): seen along the front they lie so close together that they flicker, and the panes draw their joints themselves. */
function win(g: Geo, glass: Geo | null, a: V3, b: V3, c: V3, d: V3, n: number, k: number, kind: number, dim: number, bar: number): void { if (glass && !bar) { glass.use(kind).quad(a, b, c, d, [[0, 0], [n, 0], [n, k], [0, k]]); return; } glazing(g, glass, a, b, c, d, n, k, { kind, mat: M.mull, bar, deep: bar * 1.8, both: false, ...(glass ? {} : { dim }) }); }

function upper(g: Geo, glass: Geo | null, hi: boolean): void {
  BAYS.forEach((b, i) => {
    const w = b.e - b.w, n = Math.round(w / 1.45), up = b.top[0]![1], f = Face.from(b.e, b.z, b.w, b.z), lo = b.lo, foot = lo === null ? BAND : lo + 0.66, tall = up - foot;
    win(g, glass, [b.e, foot, b.z], [b.w, foot, b.z], [b.w, up, b.z], [b.e, up, b.z], n, Math.max(1, Math.round(tall / 2.3)), HIGH, GL.dim, 0.06);
    b.top.forEach(([z, v], j) => { if (!j) return; const [y, p] = b.top[j - 1]!, l = Math.hypot(z - y, v - p); win(g, glass, [b.e, p, y], [b.w, p, y], [b.w, v, z], [b.e, v, z], n, Math.max(1, Math.round(l / 2.4)), SLOPE, FJ.roofGlass, 0); });
    if (lo !== null) { // the box: its underside, the beam round its foot, glass behind it down to the band
      g.use(M.under).quad([b.w, lo, UP_Z], [b.w, lo, b.z], [b.e, lo, b.z], [b.e, lo, UP_Z]); g.use(M.frame); slab(g, f, 0, lo, w, foot, -0.3, 0.05); if (hi) { g.use(M.floor).quad([b.w, foot, b.z], [b.w, foot, UP_Z], [b.e, foot, UP_Z], [b.e, foot, b.z]); g.use(M.ceiling).quad([b.e, lo, UP_Z], [b.w, lo, UP_Z], [b.w, foot, UP_Z], [b.e, foot, UP_Z]); }
      if (!b.solid) win(g, glass, [b.e, BAND, UP_Z], [b.w, BAND, UP_Z], [b.w, lo, UP_Z], [b.e, lo, UP_Z], n, Math.max(2, Math.round((lo - BAND) / 2.1)), HIGH, GL.dim, 0.06);
      if (hi) { g.use(FJ.joint); const k = Math.round(w / 2.9); for (let q = 1; q < k; q++) { const x = lerp(b.e, b.w, q / k); g.quad([x - 0.015, lo - 0.004, UP_Z], [x - 0.015, lo - 0.004, b.z], [x + 0.015, lo - 0.004, b.z], [x + 0.015, lo - 0.004, UP_Z]); } for (let q = 0; q < Math.floor(w / 5); q++) { const x = b.e - (q + 0.5) * (w / Math.floor(w / 5)), z = b.z + (UP_Z - b.z) * 0.36; g.use(M.frame).box(x, lo - 0.03, z, 0.46, 0.06, 0.3); g.use(FJ.spot).quad([x - 0.17, lo - 0.064, z + 0.1], [x - 0.17, lo - 0.064, z - 0.1], [x + 0.17, lo - 0.064, z - 0.1], [x + 0.17, lo - 0.064, z + 0.1]); } }
    }
    // edges of pale metal: eaves, ends, the pipe that runs along the top
    const [ez, ev] = b.top[b.top.length - 1]!; g.use(M.frame); if (hi) { slab(g, f, 0, up - 0.1, w, up + 0.12, -0.1, 0.1); for (const x of [b.e, b.w]) b.top.forEach(([z, v], j) => { if (j) beam(g, [x, b.top[j - 1]![1], b.top[j - 1]![0]], [x, v, z], 0.28, 0.24); }); for (const x of [b.e, b.w]) beam(g, [x, foot, b.z], [x, up, b.z], 0.26, 0.26); beam(g, [b.e, ev, ez], [b.w, ev, ez], 0.3, 0.3); g.use(FJ.pipe).tube([[b.e, ev + 0.55, ez - 0.2], [b.w, ev + 0.55, ez - 0.2]], 0.075, 7); for (let q = 0; q <= Math.round(w / 5); q++) { const x = lerp(b.e - 0.1, b.w + 0.1, q / Math.round(w / 5)); g.tube([[x, ev, ez], [x, ev + 0.55, ez - 0.2]], 0.035, 5, false); } } else slab(g, f, 0, up - 0.1, w, up + 0.12, 0, 0.1);
    g.use(M.frame); g.quad2([b.w, ev, ez], [b.e, ev, ez], [b.e, ROOF, ez + 0.2], [b.w, ROOF, ez + 0.2]);
    for (const [x, o, s] of [[b.e, BAYS[i - 1] ?? null, 1], [b.w, BAYS[i + 1] ?? null, -1]] as const) for (const [z0, z1, a0, b0, a1, b1] of cheeks(b, o)) {
      const q: [V3, V3, V3, V3] = s > 0 ? [[x, a1, z1], [x, a0, z0], [x, b0, z0], [x, b1, z1]] : [[x, a0, z0], [x, a1, z1], [x, b1, z1], [x, b0, z0]], tallest = Math.max(b0 - a0, b1 - a1); if ((i === 0 && s > 0) || (i === BAYS.length - 1 && s < 0)) { g.use(M.frame); g.quad2(...q); continue; }
      win(g, glass, ...q, Math.max(1, Math.round((z1 - z0) / 1.45)), Math.max(1, Math.round(tallest / 2.6)), HIGH, GL.dim, 0.06); if (hi && b.lo !== null && Math.abs(a0 - b.lo) < 0.01 && z1 < UP_Z + 0.01) { g.use(M.frame); beam(g, [x, a0 + 0.33, z0], [x, a1 + 0.33, z1], 0.3, 0.66); }
    }
  });
}

/** Folded concrete between the hall below and the glass above; where a box hangs right over it the concrete goes on up to its underside. */
function band(g: Geo, hi: boolean): void {
  BAYS.forEach((b, i) => {
    const z = b.lo === null ? b.z - 0.25 : 157, line: V2[] = b.solid ? [[GLASS_Z, CEIL], [158.7, EDGE + 0.2], [157.6, 6.1], [157.9, b.lo!]] : [[GLASS_Z, CEIL], [z + 0.75, CEIL + 0.42], [z, EDGE], [z + 0.1, BAND], [b.lo === null ? b.z : UP_Z, BAND]], w = b.e - b.w, k = Math.round(w / 2.9);
    for (let j = 1; j < line.length; j++) { const [p, u] = line[j - 1]!, [q, v] = line[j]!; g.use(j === 1 ? FJ.shade : FJ.conc).quad([b.e, u, p], [b.w, u, p], [b.w, v, q], [b.e, v, q]); if (hi && (j === 2 || j === 3) && z > 0) { g.use(FJ.joint); const o = 0.006; for (let n = 0; n <= k; n++) { const x = lerp(b.e, b.w, n / k); g.quad([x + 0.014, u - o, p - o], [x - 0.014, u - o, p - o], [x - 0.014, v, q - o], [x + 0.014, v, q - o]); } } }
    if (hi) for (let n = 0; n < Math.round(w / 3); n++) { const x = b.e - (n + 0.5) * (w / Math.round(w / 3)), [p, u] = line[0]!, [q, v] = line[1]!; g.use(FJ.spot).disc([x, lerp(u, v, 0.45) - 0.012, lerp(p, q, 0.45)], [0, -1, 0], 0.09, 10); }
    // ends towards a neighbour whose band runs elsewhere
    for (const [x, o] of [[b.e, BAYS[i - 1]], [b.w, BAYS[i + 1]]] as const) if (!o || o.solid !== b.solid || (o.lo === null) !== (b.lo === null) || (b.lo === null && Math.abs(o.z - b.z) > 0.1)) { const back = b.solid ? [[UP_Z, b.lo!], [UP_Z, CEIL]] : [[UP_Z, BAND], [UP_Z, CEIL]], ring = [...line, ...back].filter((p, n, l) => !n || Math.hypot(p[0]! - l[n - 1]![0]!, p[1]! - l[n - 1]![1]!) > 0.01), side = Face.from(x, 0, x, 1); g.use(FJ.conc); const pts = ring.map(([zz, v]): V2 => [zz!, v!]); sheet(g, side, pts); sheet(g, side.back(), pts.map(([u, v]): V2 => [1 - u, v]).reverse()); }
  });
}

/** Floor of the entrance hall over DATUM: it follows the sidewalk. */
const fitFloor = (x: number): number => (landBase() === null ? 0.16 : riseAt(x, 165) - DATUM + 0.16);
/** Rooms behind the glass: the upper hall under the slopes with its lattice beams, the entrance hall at the street. */
function inside(g: Geo): void {
  const back = Face.from(EAST, BACK, WEST, BACK), L = back.len; g.use(M.wall); sheet(g, back, rect(0, BAND, L, ROOF + 1.5)); g.use(M.floor).quad([WEST, BAND + 0.02, 158], [WEST, BAND + 0.02, BACK], [EAST, BAND + 0.02, BACK], [EAST, BAND + 0.02, 158]);
  for (const v of [10, 15.4]) { g.use(M.ceiling); slab(g, back, 0, v, L, v + 0.55, 0, 1.6); g.use(FJ.pipe).tube([[EAST, v + 1.55, BACK - 1.55], [WEST, v + 1.55, BACK - 1.55]], 0.03, 5); } for (let i = 0; i * 9.4 + 5 < L - 5; i++) for (const v of [BAND, 10.55]) { const u = 3 + i * 9.4 + (v > 6 ? 2 : 0); g.use(M.panel); slab(g, back, u, v, u + 3.6, v + 2.5, 0, 0.05); g.use(M.mull); slab(g, back, u + 1.78, v, u + 1.82, v + 2.5, 0.05, 0.06); }
  for (const b of BAYS) { const k = Math.max(2, Math.round((b.e - b.w) / 6.6)); for (let i = 0; i < k; i++) { const x = lerp(b.e, b.w, (i + 0.5) / k), s = b.top.length - 1, [z0, v0] = b.top[s - 1]!, [z1, v1] = b.top[s]!, end = Math.min(z1, BACK - 0.1), ve = v0 + (end - z0); truss(g, [x, v0 - 0.35, z0 + 0.35], [x, ve - 0.45, end], [x, v0 - 1.7, z0 + 1.2], [x, ve - 2.2, end], 7, 0.085); g.use(M.lamp); g.disc([x, lerp(v0 - 1.7, ve - 2.2, 0.55) - 0.1, lerp(z0 + 1.2, end, 0.55)], [0, -1, 0], 0.11, 8); if (i % 2 === 0 && !b.solid) { const z = 163.2; g.use(M.red).cylinder([x, BAND, z], [x, topAt(b, z) - 1.4, z], 0.16, 0.16, 10, false); } } }
  // entrance hall: ceiling with rows of lamps, wall with doors to the halls, posts
  const low = Face.from(EAST, 168.4, WEST, 168.4); g.use(M.wall); sheet(g, low, rect(0, DEEP, L, CEIL)); g.use(M.ceiling).quad([WEST, CEIL, 168.4], [WEST, CEIL, GLASS_Z], [EAST, CEIL, GLASS_Z], [EAST, CEIL, 168.4]); g.use(M.lamp); for (let x = EAST - 2.4; x > WEST + 1; x -= 4) for (const z of [163, 166]) g.quad([x - 0.45, CEIL - 0.02, z + 0.09], [x - 0.45, CEIL - 0.02, z - 0.09], [x + 0.45, CEIL - 0.02, z - 0.09], [x + 0.45, CEIL - 0.02, z + 0.09]);
  for (let i = 0; i < 23; i++) { const u = 4.4 + i * 8, x = EAST - u, t = i % 3; if (x < WEST + 4) break; g.use(M.panel); slab(g, low, u - 2.6, DEEP, u + 2.6, CEIL - 0.35, 0, 0.06); g.use(M.mull); if (t === 0) for (const o of [-1.05, 0, 1.05]) slab(g, low, u + o - 0.03, DEEP, u + o + 0.03, 1.55, 0.06, 0.09); g.use(t === 1 ? M.teal : M.navy); if (t) slab(g, low, u - 1.5, 0.45, u + 1.5, 2.05, 0.06, 0.12); if (t) { g.use(M.sand); for (let r = 0; r < 5; r++) slab(g, low, u - 1.3, 0.62 + r * 0.26, u + [0.9, 0.3, 1.1, 0.6, 0.1][(r + i) % 5]!, 0.71 + r * 0.26, 0.12, 0.123, 'lrtb'); } }
  g.use(M.mull); for (let x = EAST - 12; x > WEST + 8; x -= 16) for (const s of [-1, 1]) { const u = x + s * 1.1; g.box(u, fitFloor(x) + 0.5, 165.6, 0.9, 1.0, 1.9); }
  g.use(M.column); for (const x of COLUMNS) g.cylinder([x, DEEP, 164.4], [x, CEIL, 164.4], 0.3, 0.3, 14, false); letters(g, low, 'geo', 'REGISTRATION', EAST - (MIDDLE + 12), 2.35, 0.42, { center: true, face: M.blue, d: 0.03, tol: 0.03 }); letters(g, low, 'geo', 'HALLS A B C', EAST - (MIDDLE - 12), 2.35, 0.42, { center: true, face: M.blue, d: 0.03, tol: 0.03 });
}

/** The front along the sidewalk: glass, piers of concrete, round columns, the screens over the way in. */
function street(g: Geo, glass: Geo | null, hi: boolean): void {
  let from = EAST; const piers = [EAST - 0.6, ...[-465, -485, -499, -583, -597, -617], WEST + 0.6]; g.use(FJ.conc);
  for (const x of piers) { g.box(x, (DEEP + CEIL + 0.4) / 2, GLASS_Z - 0.2, 1.2, CEIL + 0.4 - DEEP, 0.9, 'y'); }
  for (const x of piers.slice(1)) { const a = from - (from === EAST ? 1.2 : 0.6), b = x + 0.6; win(g, glass, [a, DEEP, GLASS_Z], [b, DEEP, GLASS_Z], [b, CEIL, GLASS_Z], [a, CEIL, GLASS_Z], Math.max(1, Math.round((a - b) / 2)), 3, SHOP, GL.lobby, 0.05); from = x; if (x === piers[piers.length - 1]) break; }
  g.use(M.column); for (const x of COLUMNS) g.cylinder([x, DEEP, COLUMN_Z], [x, CEIL + 0.45, COLUMN_Z], 0.36, 0.36, hi ? 22 : 7, false);
  if (hi) { const f = Face.from(EAST, GLASS_Z, WEST, GLASS_Z); posters(g, f); }
  screens(g, hi);
}
/** Bills behind the glass at both ends, in two rows as the sidewalk lies low there. */
function posters(g: Geo, f: Face): void {
  const WORDS = [['BOOK FAIR', 'OCTOBER'], ['GARDEN SHOW', 'SPRING'], ['WELCOME', 'BIENVENUE'], ['SCIENCE WEEK', 'HALL B'], ['DESIGN DAYS', 'HALL C'], ['WINTER MARKET', 'HALL A'], ['HOME & BOAT', 'JANUARY'], ['FILM & SOUND', 'HALL B']] as const, B = f.sub(0, f.len, 0, -0.12), tones = [M.teal, M.navy, M.rust, M.teal, M.navy, M.teal, M.rust, M.navy] as const;
  const row = (e: number, w: number, v0: number, v1: number, at: number): void => { const n = Math.round((e - w) / 2.4); for (let i = 0; i < n; i++) { const u0 = EAST - lerp(e, w, i / n) + 0.09, u1 = EAST - lerp(e, w, (i + 1) / n) - 0.09, k = (i + at) % 8, [a, c] = WORDS[k]!, wide = u1 - u0, s = 0.34, fitW = (t: string, h: number): number => Math.min(1, (wide - 0.35) / lettersWidth('geo', t, h)); g.use(tones[k]!); slab(g, B, u0, v0, u1, v1, -0.02, 0); g.use(M.sand); sheet(g, B, [[u0, v0], [u1, v0], [u1, v0 + (v1 - v0) * 0.18], [u0, v0 + (v1 - v0) * 0.42]], [], 0.004); letters(g, B, 'geo', a, (u0 + u1) / 2, v1 - 0.62, s, { center: true, face: M.sand, d: 0.008, sx: fitW(a, s), tol: 0.03 }); letters(g, B, 'geo', c, (u0 + u1) / 2, v1 - 1.0, 0.2, { center: true, face: M.sand, d: 0.008, sx: fitW(c, 0.2), tol: 0.03 }); } };
  row(-465.8, -484.2, 1.35, 3.4, 0); row(-468.2, -481.8, -1.5, 1.1, 3); row(-597.8, -607, 1.35, 3.4, 5);
}
/** Two screens back to back in a dark housing that hangs from the highest box. Middle of each face, its turn; the housing is drawn about them. */
const APEX = [MIDDLE, 153.9] as const, WING = [3.15, 3.3] as const, SCREEN = { v0: 5.35, v1: 7.95, y: 7.77 } as const;
export const CONVENTION_PANELS: readonly ScreenPanel[] = [1, -1].map((s) => { const l = Math.hypot(...WING), nx = (s * WING[1]) / l, nz = -WING[0] / l; return { x: APEX[0] + (s * WING[0]) / 2 + nx * 0.13, y: SCREEN.y, z: APEX[1] + WING[1] / 2 + nz * 0.13, yaw: Math.atan2(-nx, -nz), w: l - 0.62, h: 2.35, bare: true, list: s > 0 ? 11 : 23 }; });
function screens(g: Geo, hi: boolean): void {
  const [ax, az] = APEX, [wx, wz] = WING, v0 = SCREEN.v0 - 0.12, v1 = SCREEN.v1 + 0.12; for (const s of [1, -1]) { const a: [number, number] = [ax + s * 0.12, az], b: [number, number] = [ax + s * wx, az + wz], c: [number, number] = [ax + s * 0.12, az + wz + 0.35]; g.use(FJ.black); const P = (p: readonly [number, number], v: number): V3 => [p[0], v, p[1]]; g.quad2(P(a, v0), P(b, v0), P(b, v1), P(a, v1)); g.quad2(P(b, v0), P(c, v0), P(c, v1), P(b, v1)); g.quad2(P(a, v0), P(c, v0), P(c, v1), P(a, v1)); for (const v of [v0, v1]) g.quad2(P(a, v), P(b, v), P(c, v), P(c, v)); if (hi) { for (const t of [0.3, 0.65]) g.use(FJ.spot).disc([lerp(a[0], b[0], t) + s * -0.1, v0 - 0.008, lerp(a[1], b[1], t) + 0.55], [0, -1, 0], 0.08, 8); const n = Math.hypot(wx, wz), nx = (s * wz) / n, nz = -wx / n; g.use(FJ.black); for (const [p, q] of [[v0, v0 + 0.16], [v1 - 0.16, v1]] as const) { const A = P(a, p), B = P(b, p), o = (k: V3, d: number, v: number): V3 => [k[0] + nx * d, v, k[2] + nz * d]; g.quad2(o(A, 0.16, p), o(B, 0.16, p), o(B, 0.16, q), o(A, 0.16, q)); g.quad2(o(A, 0, p), o(B, 0, p), o(B, 0.16, p), o(A, 0.16, p)); g.quad2(o(A, 0, q), o(B, 0, q), o(B, 0.16, q), o(A, 0.16, q)); } } }
  g.use(FJ.black).cylinder([ax, v0 + 0.3, az + 1.9], [ax, 13.3, az + 1.9], 0.17, 0.17, hi ? 14 : 5, false);
}
/** What stands on the ground itself: paving, planters, frames of the doors, racks for bicycles. Heights over the land. */
function ground(g: Geo): void {
  const y = 0.155; g.use(FJ.sett).cap([WEST, 154.8, WEST, GLASS_Z, EAST, GLASS_Z, EAST, 160.4, -465, 156, -485, 156], y); g.use(M.floor).cap([WEST, GLASS_Z, WEST, 168.4, EAST, 168.4, EAST, GLASS_Z], y + 0.005); g.use(FJ.dark); for (const x of COLUMNS) g.quad([x - 0.45, y + 0.006, GLASS_Z], [x + 0.45, y + 0.006, GLASS_Z], [x + 0.45, y + 0.006, 155], [x - 0.45, y + 0.006, 155]);
  for (const x of TUBS) { g.use(M.column); g.box(x, TUB.h / 2 + 0.08, TUB_Z, TUB.w, TUB.h - 0.14, TUB.d); g.box(x, TUB.h + 0.08, TUB_Z, TUB.w + 0.1, 0.16, TUB.d + 0.1, 'Y'); g.use(FJ.soil).box(x, TUB.h + 0.09, TUB_Z, TUB.w - 0.12, 0.05, TUB.d - 0.12); }
  const f = Face.from(EAST, GLASS_Z - 0.02, WEST, GLASS_Z - 0.02), door = (x: number, n: number): void => { const w = n * 1.02, u0 = EAST - x - w / 2; g.use(FJ.black); slab(g, f, u0 - 0.12, 2.42, u0 + w + 0.12, 2.66, -0.1, 0.12); for (let i = 0; i <= n; i++) { const u = u0 + (i * w) / n; slab(g, f, u - (i % 2 ? 0.05 : 0.08), y, u + (i % 2 ? 0.05 : 0.08), 2.45, -0.08, 0.09); } for (let i = 0; i < n; i++) { const u = u0 + (i * w) / n; slab(g, f, u + 0.05, y, u + w / n - 0.05, y + 0.22, -0.03, 0.03); g.use(FJ.pipe); const h = i % 2 ? u + 0.14 : u + w / n - 0.14; g.tube([f.p(h, 0.85, 0.03), f.p(h, 0.85, 0.1), f.p(h, 1.45, 0.1), f.p(h, 1.45, 0.03)], 0.016, 6); g.use(FJ.black); } };
  for (const x of [MIDDLE + 16.6, MIDDLE + 11, MIDDLE - 11, MIDDLE - 16.6]) door(x, 4); door(-492, 4); door(-590, 4); door(-457, 2); door(-626, 2);
  for (const p of CONVENTION_PANELS) addScreen(g, p);
  g.use(FJ.pipe); for (const c of [-503.5, -579]) for (let i = 0; i < 3; i++) { const x = c + i * 1.2, z = 157; g.tube([[x, y, z - 0.32], [x, y + 0.62, z - 0.32], [x, y + 0.84, z - 0.2], [x, y + 0.9, z], [x, y + 0.84, z + 0.2], [x, y + 0.62, z + 0.32], [x, y, z + 0.32]], 0.026, 7, false); }
}

const OX = MIDDLE, OZ = 160, home = (g: Geo, land = true): Geo => (land ? settle(g, (x, y, z) => fit(x, y, z) - y) : g).transformed(m4.translate(-OX, 0, -OZ));
let corners = 0;
function shape(hi: boolean, glass: Geo | null): Geo { const g = new Geo(); upper(g, glass, hi); band(g, hi); street(g, glass, hi); if (hi) inside(g); clean(g); if (hi) corners = g.pos.length; const o = home(g); if (hi) { const s = new Geo(); ground(s); o.append(home(clean(s), false)); } return o; }
function build(): LandmarkBuild {
  const glass = new Geo(), geo = shape(true, glass), lights: PropLight[] = [], lamp = (x: number, v: number, z: number, intensity: number, range: number, color: V3 = [1, 0.84, 0.62]): void => void lights.push({ pos: [x - OX, fit(x, v, z), z - OZ], color, intensity, range });
  for (const x of [-475, -509, -533, -549, -573, -607]) lamp(x, 2.9, 164, 26, 11); for (const x of [-519, MIDDLE, -563]) lamp(x, 8.4, 164.5, 34, 14); for (const x of [-492, -590]) lamp(x, 8.4, 163.5, 26, 12); lamp(MIDDLE, 12.4, 157.6, 22, 12, [1, 0.9, 0.74]);
  return {
    corners, geo, far: shape(false, null), panes: home(glass), lights,
    solid: [[EAST, GLASS_Z - 0.1, WEST, GLASS_Z - 0.1, WEST, 170, EAST, 170]],
    shut: Array.from({ length: 32 }, (_, i) => { const a = lerp(EAST, WEST, i / 32), b = lerp(EAST, WEST, (i + 1) / 32); return [a, GLASS_Z, b, GLASS_Z, -0.6, 3.4]; }),
    loose: [...COLUMNS.map((x) => [x, COLUMN_Z, 0.42] as const), ...TUBS.flatMap((x) => [-0.9, 0, 0.9].map((s) => [x + s, TUB_Z, 0.58] as const)), ...[-503.5, -579].flatMap((c) => [0, 1, 2].map((i) => [c + i * 1.2, 157, 0.3] as const))],
  };
}
export const conventionFront: LandmarkDef = {
  id: 'convention-front', name: 'Metro Toronto Convention Centre', blurb: 'The North Building climbs back from Front Street in slopes of glass, with boxes hanging over the sidewalk and a long entrance hall below.', x: OX, z: OZ, yaw: 0, late: true,
  clear: [[EAST + 0.1, 154.5, WEST - 1.8, 154.5, WEST - 1.8, 169.1, EAST + 0.1, 169.1]], bare: [[EAST, 154.4, WEST, 154.4, WEST, 169, EAST, 169]], view: lookFrom(-505, 138, -541, 158), build,
};
