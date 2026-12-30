/**
 * The white museum and the glass hall on Wynford Drive beside the Don Valley Parkway (Fumihiko Maki, Charles Correa, 2014), and the park with five black pools between them. Outlines after OpenStreetMap; the folds of
 * the walls, the cut in the roof, the entrance and the shape of the glass are read off photographs (docs/credits/landmarks.md).
 */
import { Geo, rng, type V3 } from '../../core/geo.ts';
import { CURB_H } from '../../shared/geo-ref.ts';
import { defineMaterial, Emit, M } from '../../core/materials.ts';
import { ccw, Face, ringCircle, ringOffset, ringRect, shift, skirt, TAU, worldRing } from './kit.ts';
import { letters, type Sheet } from './letters.ts';
import { GL, L } from './mats.ts';
import type { LandmarkBuild, LandmarkDef, Piece } from './types.ts';

const WY = {
  stone: defineMaterial('wynford.granite', { color: [0.8, 0.8, 0.785], rough: 0.42 }), joint: defineMaterial('wynford.joint', { color: [0.5, 0.5, 0.5], rough: 0.8 }), limestone: defineMaterial('wynford.limestone', { color: [0.76, 0.73, 0.66], rough: 0.7 }),
  metal: defineMaterial('wynford.dome', { color: [0.55, 0.545, 0.53], rough: 0.4, metal: 0.6 }), rim: defineMaterial('wynford.pool.rim', { color: [0.045, 0.047, 0.05], rough: 0.2, tex: 'granite' }), water: defineMaterial('wynford.pool.water', { color: [0.035, 0.05, 0.055], rough: 0.04, coat: 0.6, noSnow: true }),
  frost: defineMaterial('wynford.glass', { color: [0.42, 0.53, 0.6], rough: 0.14, metal: 0.35, noSnow: true, emissive: [0.92, 0.96, 1], emit: 0.55, channel: Emit.Interior }), seam: defineMaterial('wynford.glass.clear', { color: [0.12, 0.19, 0.23], rough: 0.05, glass: true, noSnow: true, emissive: [1, 0.95, 0.86], emit: 1.2, channel: Emit.Interior }),
  beam: defineMaterial('wynford.beam', { color: [0.33, 0.15, 0.09], rough: 0.6, tex: 'wood_planks', texSize: 2 }),
} as const;

// ---- the museum: +z looks at the pools, x runs to the right of whoever stands there
const X = 1965.95, Z = -2877.75, YAW = -0.868, A = 28.55, B = 42.1, /** where the walls bend, and their top */ WAIST = 5.6, TOP = 13.6;
/** How far the wall leans out at a height: inwards up to the waist, from there outwards. */
const lean = (v: number): number => (v <= WAIST ? (-1.5 * v) / WAIST : -1.5 + (2.6 * (v - WAIST)) / (TOP - WAIST));
/** The folded wall on side k (0 front, 1 right, 2 back, 3 left): u from its middle to the right. */
const fold = (k: number): Sheet & { half: number } => { const h = k & 1 ? B : A, o = k & 1 ? A : B; return { half: h, p(u: number, v: number, d = 0): V3 { const q = lean(v), s = u <= -h + 1e-3 ? -h - q : u >= h - 1e-3 ? h + q : u, e = o + q + d; return k === 0 ? [s, v, e] : k === 1 ? [e, v, -s] : k === 2 ? [-s, v, -e] : [-e, v, s]; } }; };
type Hole = [u0: number, u1: number, v0: number, v1: number, what: 'window' | 'hall' | 'cut'];
const CUT = { a: -17.1, b: -7, v: 8.7, deep: 22 }, HOLES: Hole[][] = [
  [[4, 12.3, 0, 10, 'hall'], [17.4, 24.5, 7, 9.9, 'window'], [19.5, 26, 0.3, 3.2, 'window'], [CUT.a, CUT.b, CUT.v, TOP, 'cut']],
  [[-38.5, -30, 0.3, 3.2, 'window'], [-37, -30.5, 6.6, 9.8, 'window'], [-14, -12.6, 6.4, 11.2, 'window'], [6, 14, 0.4, 3, 'window'], [26, 27.4, 6.4, 11.2, 'window']],
  [[-20, -12, 0.3, 3.4, 'window'], [4, 10, 0, 4.4, 'window'], [14, 20, 7, 9.6, 'window']],
  [[-30, -28.6, 6.4, 11.2, 'window'], [-8, 2, 0.4, 3, 'window'], [18, 19.4, 6.4, 11.2, 'window']],
];
const within = (k: number, u: number, v: number): boolean => HOLES[k]!.some(([a, b, c, d]) => u > a && u < b && v > c && v < d);

function wallOf(g: Geo, k: number): void {
  const f = fold(k), us = [...new Set([-f.half, f.half, ...HOLES[k]!.flatMap((h) => [h[0], h[1]])])].sort((a, b) => a - b), vs = [...new Set([0, WAIST, TOP, ...HOLES[k]!.flatMap((h) => [h[2], h[3]])])].sort((a, b) => a - b); g.use(WY.stone);
  for (let i = 0; i + 1 < us.length; i++) for (let j = 0; j + 1 < vs.length; j++) { const [a, b, c, d] = [us[i]!, us[i + 1]!, vs[j]!, vs[j + 1]!]; if (!within(k, (a + b) / 2, (c + d) / 2)) g.quad(f.p(a, c), f.p(b, c), f.p(b, d), f.p(a, d)); }
  for (const [a, b, c, d, what] of HOLES[k]!) {
    g.use(WY.stone); if (what === 'cut') { g.face3(f.p(a, c), f.p(a + 3.1, c), f.p(a, d)); g.face3(f.p(b - 2, c), f.p(b, c), f.p(b, d)); continue; }
    // the pane is flat, and the front edge of the stone around it follows the fold of the wall
    const deep = what === 'hall' ? -5 : -0.7, at = (u: number, v: number, e = 0): V3 => f.p(u, v, deep + e + lean(c) + ((lean(d) - lean(c)) * (v - c)) / (d - c) - lean(v)), bends = c < WAIST && d > WAIST ? [c, WAIST, d] : [c, d];
    for (let i = 1; i < bends.length; i++) { const p = bends[i - 1]!, q = bends[i]!; g.quad(f.p(a, p), at(a, p), at(a, q), f.p(a, q)); g.quad(at(b, p), f.p(b, p), f.p(b, q), at(b, q)); }
    g.quad(at(a, d), at(b, d), f.p(b, d), f.p(a, d)); if (c > 0.1) g.quad(f.p(a, c), f.p(b, c), at(b, c), at(a, c));
    g.use(what === 'hall' ? GL.lobby : GL.dim).quad(at(a, c), at(b, c), at(b, d), at(a, d)); g.use(L.frameDark); const n = Math.max(1, Math.round((b - a) / 2.05)), bar = (u0: number, u1: number, v0: number, v1: number, e = 0.03): void => { g.quad(at(u0, v0, e), at(u1, v0, e), at(u1, v1, e), at(u0, v1, e)); };
    for (let i = 0; i <= n; i++) { const u = a + ((b - a) * i) / n; bar(Math.max(a, u - 0.05), Math.min(b, u + 0.05), c, d); } for (const v of [c, d - 0.1]) bar(a, b, v, v + 0.1);
    if (what === 'hall') { // two pairs of doors in the middle with long handles, a floor of dark stone; and the canopy: a thin wedge that reaches out to the left
      for (const v of [2.55, 5.2]) bar(a, b, v, v + 0.14); const w = (b - a) / n; for (const i of [1, 2]) { const u = a + w * (i + 0.5); bar(u - 0.035, u + 0.035, c, 2.55); for (const e of [-0.13, 0.13]) { const p = at(u + e, 0.95, 0.08), q = at(u + e, 1.75, 0.08); g.use(L.alu).cylinder(p, q, 0.016, 0.016, 6, true); } g.use(L.frameDark); }
      g.use(WY.rim).quad([a, CURB_H + 0.008, B], [b, CURB_H + 0.008, B], [b, CURB_H + 0.008, B - 5], [a, CURB_H + 0.008, B - 5]);
      const lo = 4.5, P = (u: number, y: number, d: number): V3 => [u, y, B + d], q: [number, number][] = [[b, -5], [a, -5], [a - 5.5, 0.4], [b, 3.2]]; g.use(WY.metal); for (const [y, t] of [[lo, 0], [lo + 0.45, 1]] as const) { const r = q.map(([u, d]) => P(u, y, d)); if (t) g.quad(r[3]!, r[0]!, r[1]!, r[2]!); else g.quad(r[0]!, r[3]!, r[2]!, r[1]!); } for (const [i, j] of [[2, 3], [3, 0], [1, 2]] as const) g.quad(P(q[i]![0], lo, q[i]![1]), P(q[j]![0], lo, q[j]![1]), P(q[j]![0], lo + 0.45, q[j]![1]), P(q[i]![0], lo + 0.45, q[i]![1])); }
  }
}
/** The roof lies that much below the top of the walls; the roof of the hall for concerts is a crystal of three hexagons, each turned against the one below. */
const RIM = 0.7, DECK = TOP - RIM, DOME = { x: -12, z: B - CUT.deep - 10.4, rings: [[9, DECK, 1], [6.7, DECK + 3.1, 0], [3.3, DECK + 5.5, 1]] as const };
const back = (r: readonly number[]): number[] => { const o: number[] = []; for (let i = r.length - 2; i >= 0; i -= 2) o.push(r[i]!, r[i + 1]!); return o; };
function museum(hi: boolean): Geo {
  const g = new Geo(), o = lean(TOP), a = A + o, b = B + o, z1 = B - CUT.deep; for (let k = 0; k < 4; k++) wallOf(g, k);
  // the roof behind its rim, with the cut in front of the hall for concerts and the court in the middle
  const court = ccw(ringRect(-3, -17, 16, 2)), edge = ccw([-a, b, CUT.a, b, CUT.a, z1, CUT.b, z1, CUT.b, b, a, b, a, -b, -a, -b]), inner = ringOffset(edge, -0.8); g.use(WY.stone).cap(edge, TOP, true, [inner]); skirt(g, back(inner), DECK, back(inner), TOP); g.use(M.concrete).cap(inner, DECK, true, [court]);
  const floor = B + lean(CUT.v); g.use(WY.metal); g.quad([CUT.a, CUT.v, floor], [CUT.b, CUT.v, floor], [CUT.b, CUT.v, z1], [CUT.a, CUT.v, z1]); g.quad([CUT.a, CUT.v, z1], [CUT.b, CUT.v, z1], [CUT.b, TOP, z1], [CUT.a, TOP, z1]); g.use(WY.stone); g.quad([CUT.a + 3.1, CUT.v, floor], [CUT.a, CUT.v, z1], [CUT.a, TOP, z1], [CUT.a, TOP, b]); g.quad([CUT.b, CUT.v, z1], [CUT.b - 2, CUT.v, floor], [CUT.b, TOP, b], [CUT.b, TOP, z1]);
  { const rings = DOME.rings.map(([r, y, t]) => Array.from({ length: 6 }, (_, k): V3 => { const w = ((k + t / 2) / 6) * TAU; return [DOME.x + Math.cos(w) * r, y, DOME.z - Math.sin(w) * r]; })); g.use(WY.metal); for (let j = 0; j < 2; j++) { const lo = rings[j]!, up = rings[j + 1]!, t = DOME.rings[j]![2]; for (let k = 0; k < 6; k++) { const n = (k + 1) % 6, top = up[t ? n : k]!; g.face3(lo[k]!, lo[n]!, top); g.face3(lo[n]!, up[t ? (n + 1) % 6 : n]!, top); } } const r = rings[2]!; for (let k = 1; k < 5; k++) g.face3(r[0]!, r[k]!, r[k + 1]!); }
  if (hi) {
    g.use(GL.clear); for (const f of Face.ring(court.slice())) { const q = f.back(0); g.quad(q.p(0, 0.1), q.p(q.len, 0.1), q.p(q.len, DECK + 0.3), q.p(0, DECK + 0.3)); } g.use(M.limestone).cap(court, 0.12); { const c = ringOffset(court, 0.4); g.use(WY.stone).cap(c, DECK + 0.3, true, [court]); skirt(g, c, DECK, c, DECK + 0.3); }
    g.use(WY.metal); for (const [x, z, w, d] of [[19, -22, 9, 14], [-17, -26, 10, 16]] as const) g.box(x, DECK + 0.8, z, w, 1.6, d, 'y');
    // six-cornered skylights over the galleries at the back
    for (const [z, n, x0] of [[-37, 7, -15.6], [-32.4, 4, -7.8]] as const) for (let i = 0; i < n; i++) { const h = ringCircle(x0 + i * 5.2, z, 1.9, 6); g.use(WY.stone).extrude(h, DECK, DECK + 0.75, { top: false }); g.use(WY.frost).cap(h, DECK + 0.75); }
  }
  return g;
}
/** What is left of a line from `a` to `b` where the holes of the wall are cut out of it; `off` says which holes it meets and between which two places. */
const spare = (a: number, b: number, off: readonly (readonly [number, number])[]): [number, number][] => { let l: [number, number][] = [[a, b]]; for (const [p, q] of off) l = l.flatMap(([u, v]): [number, number][] => [[u, Math.min(v, p)], [Math.max(u, q), v]]).filter(([u, v]) => v - u > 0.03); return l; };
/** Joints between the slabs, seen from nearby only, and the name beside the entrance. */
function joints(): Geo {
  const g = new Geo().use(WY.joint), rows = 12, tall = TOP / rows; for (let k = 0; k < 4; k++) {
    const f = fold(k), n = Math.round((2 * f.half) / 2.4), w = (2 * f.half) / n;
    for (let j = 0; j < rows; j++) { const v = j * tall, t = v + tall, off = HOLES[k]!.filter(([, , c, d]) => v + 0.022 > c && v < d).map(([a, b]) => [a, b] as const); for (const [a, b] of spare(-f.half, f.half, off)) g.quad(f.p(a, v, 0.012), f.p(b, v, 0.012), f.p(b, v + 0.022, 0.012), f.p(a, v + 0.022, 0.012));
      for (let i = 0; i < n; i++) { const u = -f.half + i * w + (j & 1 ? w / 2 : w); if (u > f.half - 0.1) continue; const cut = HOLES[k]!.filter(([a, b]) => u + 0.011 > a && u - 0.011 < b).map(([, , c, d]) => [c, d] as const); for (const [p, q] of v < WAIST && t > WAIST ? [[v, WAIST], [WAIST, t]] as const : [[v, t]] as const) for (const [c, d] of spare(p, q, cut)) g.quad(f.p(u - 0.011, c, 0.012), f.p(u + 0.011, c, 0.012), f.p(u + 0.011, d, 0.012), f.p(u - 0.011, d, 0.012)); } }
  }
  letters(g, fold(0), 'roman', 'AGA KHAN MUSEUM', -9.4, 2.7, 0.42, { depth: 0.04, d: 0.03, face: L.frameDark, tol: 0.03, track: 0.1 }); return g;
}

const here = worldRing(X, Z, YAW), RING = ccw(ringRect(-A, -B, A, B));
export const wynfordMuseum: LandmarkDef = {
  id: 'aga-khan-museum', name: 'Aga Khan Museum', blurb: 'A white box whose walls fold inwards and out again to catch the light, by Fumihiko Maki. Inside are a thousand years of books, bowls and carpets; outside, five black pools.',
  x: X, z: Z, yaw: YAW, clear: [here(RING)], view: { x: 1893, z: -2808, yaw: -0.79 },
  build(): LandmarkBuild {
    const front = here(ccw([-A, -B, -A, B, 4, B, 4, B - 5, 12.3, B - 5, 12.3, B, A, B, A, -B]));
    return { geo: museum(true), far: museum(false), pieces: [{ id: 'wynford-joints', lods: [joints()], maxDist: 150, at: [[0, 0, 0, 0]] }], solid: [front], lights: [{ pos: [8.2, 4.2, B - 1.5], color: [1, 0.86, 0.66], intensity: 30, range: 18 }, ...[-22, -4, 20].map((x) => ({ pos: [x, 0.4, B + 5] as V3, color: [1, 0.93, 0.82] as [number, number, number], intensity: 46, range: 24, dir: [0, 0.72, -0.69] as V3, cone: 0.9 }))] };
  },
};

// ---- the glass hall and its low wings, world directions
const HX = 1849.2, HZ = -2764.1, R = 21.1, DRUM = 6.4, WING = 5.7;
const LOW = [1835.3, -2747.9, 1823.2, -2742.3, 1821.8, -2745.1, 1821.2, -2746.2, 1803.8, -2746.7, 1795, -2746.9, 1794.6, -2730, 1768.6, -2730.7, 1768.9, -2739.2, 1758.2, -2739.5, 1755.1, -2739.6, 1755.6, -2755.7, 1756.4, -2789.1, 1769.2, -2784.4, 1778, -2782.2, 1791.5, -2780.4, 1804.7, -2781.1, 1804.3, -2767.1, 1820, -2766.7, 1820.3, -2776.3, 1820.5, -2784.5, 1826.6, -2787.1, 1835.3, -2779.8, 1843, -2764];
const low = ccw(shift(LOW, -HX, -HZ));
/** Corners of the glass: three crowns of nine points, each turned by half a step against the one below, so that all panes are triangles. */
const crown = (i: number, r: number, y: number, dx = 0): V3[] => Array.from({ length: 9 }, (_, k): V3 => { const t = ((k + i / 2) / 9) * TAU; return [dx + Math.cos(t) * r, y, -Math.sin(t) * r]; }), CROWNS = [crown(0, 15.2, DRUM), crown(1, 9.4, 13.8, 0.6), crown(2, 2.9, 20.7, 1.4)];
const panes = function* (): Generator<[V3, V3, V3]> { for (let j = 0; j < 2; j++) { const lo = CROWNS[j]!, up = CROWNS[j + 1]!; for (let k = 0; k < 9; k++) { yield [lo[k]!, lo[(k + 1) % 9]!, up[k]!]; yield [lo[(k + 1) % 9]!, up[(k + 1) % 9]!, up[k]!]; } } };
function hall(hi: boolean): Geo {
  const g = new Geo(), r = rng(49); g.use(WY.limestone).extrude(ringCircle(0, 0, R, hi ? 48 : 20), 0, DRUM + 0.5, { top: false }); g.use(M.concrete).cap(ringCircle(0, 0, R, hi ? 48 : 20), DRUM); if (hi) { g.use(WY.limestone); skirt(g, ringCircle(0, 0, R - 0.4, 48).slice().reverse(), DRUM, ringCircle(0, 0, R - 0.4, 48).slice().reverse(), DRUM + 0.5); }
  let k = 0; for (const [a, b, c] of panes()) { g.use(k++ % 18 === 4 || k % 18 === 6 ? WY.seam : WY.frost).face3(a, b, c); } g.use(WY.seam); { const t = CROWNS[2]!; for (let i = 1; i < 8; i++) g.face3(t[0]!, t[i]!, t[i + 1]!); }
  g.use(WY.limestone).extrude(low, 0, WING, { topMat: M.concrete }); if (!hi) return g;
  for (const f of Face.ring(low)) { if (f.len < 5) continue; for (let u = 1.6; u < f.len - 2.4; u += 2.6 + r() * 3.4) { const w = 0.8 + r() * 1.2, v = r() < 0.4 ? 0.9 : 3.4, h = v < 1 ? 1.9 : 0.8, m = [f.p(u + w / 2, 1, 0.5)]; if (Math.hypot(m[0]![0], m[0]![2]) < R + 0.6) continue; g.use(r() < 0.5 ? GL.warm : GL.dim).quad(f.p(u, v, 0.02), f.p(u + w, v, 0.02), f.p(u + w, v + h, 0.02), f.p(u, v + h, 0.02)); g.use(L.frameDark); for (const q of [u, u + w - 0.05]) g.quad(f.p(q, v, 0.03), f.p(q + 0.05, v, 0.03), f.p(q + 0.05, v + h, 0.03), f.p(q, v + h, 0.03)); } }
  // the entrance on the court to the south under a row of deep beams
  const x0 = 1772 - HX, x1 = 1791 - HX, z = -2730.35 - HZ; g.use(GL.lobby).quad([x0 + 6, 0.05, z + 0.03], [x1 - 6, 0.05, z + 0.03], [x1 - 6, 2.9, z + 0.03], [x0 + 6, 2.9, z + 0.03]); g.use(WY.beam); for (let x = x0; x <= x1 + 0.01; x += 1.55) g.box(x, WING - 0.55, z + 4.1, 0.24, 0.8, 8.2); g.use(L.frameDark).box((x0 + x1) / 2, WING - 0.08, z + 8, x1 - x0 + 0.6, 0.16, 0.3); for (const x of [x0 + 0.2, x1 - 0.2]) g.cylinder([x, 0, z + 8], [x, WING - 0.1, z + 8], 0.13, 0.13, 10, false);
  return g;
}
export const wynfordHall: LandmarkDef = {
  id: 'ismaili-centre', name: 'Ismaili Centre', blurb: 'A cone of frosted glass on a round wall of limestone, by Charles Correa. It glows over the parkway at night, and doubles itself in the pools of the park by day.',
  x: HX, z: HZ, yaw: 0, clear: [shift(low, HX, HZ), shift(ringCircle(0, 0, R + 0.2, 24), HX, HZ)], view: { x: 1899, z: -2812, yaw: 0.8 },
  build(): LandmarkBuild {
    const bars = new Geo().use(L.alu); for (const t of panes()) for (const [a, b] of [[t[0], t[1]], [t[1], t[2]]] as const) bars.tube([a, b], 0.07, 4, false); const thin: Piece = { id: 'wynford-bars', lods: [bars], maxDist: 420, at: [[0, 0, 0, 0]] };
    return { geo: hall(true), far: hall(false), pieces: [thin], solid: [shift(low, HX, HZ), shift(ringCircle(0, 0, R, 24), HX, HZ)], loose: [[1772.2, -2722.35, 0.2], [1790.8, -2722.35, 0.2]], lights: [{ pos: [1781.5 - HX, 4.4, -2727 - HZ], color: [1, 0.85, 0.64], intensity: 26, range: 16 }] };
  },
};

// ---- the pools between the two
const POOLS = [[1907, -2864, 1921.9, -2846.2, 1911.4, -2837.2, 1896.5, -2855.1], [1932.5, -2834.1, 1921.4, -2824.9, 1930.4, -2814.2, 1941.3, -2823.6], [1908.9, -2833.5, 1917.7, -2823, 1898.5, -2806.7, 1889.7, -2817.3], [1869.6, -2832.2, 1883.8, -2815.4, 1873.8, -2807, 1859.6, -2823.8], [1895.7, -2802.4, 1885.1, -2793.6, 1894, -2783.4, 1904.5, -2791.8]].map(ccw), PX = 1900, PZ = -2820, FULL = 0.42;
export const wynfordPools: LandmarkDef = {
  id: 'wynford-pools', name: 'Aga Khan Park', blurb: 'Five square pools of black granite, filled to the brim, in a garden laid out in four quarters.', x: PX, z: PZ, yaw: 0, clear: [], bare: POOLS, view: { x: 1886, z: -2838, yaw: -2.6 },
  build(): LandmarkBuild { const g = new Geo(); for (const p of POOLS) { const r = shift(p, -PX, -PZ), i = ringOffset(r, -0.4); g.use(WY.rim).extrude(r, 0, FULL, { top: false }); g.cap(r, FULL, true, [i]); g.use(WY.water).cap(i, FULL - 0.015); } return { geo: g, far: g, solid: POOLS }; },
};
export const WYNFORD = [wynfordMuseum, wynfordHall, wynfordPools];
