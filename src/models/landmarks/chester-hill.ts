/**
 * The Chester Hill Lookout, where Chester Hill Road ends high over the Don Valley: a half round wall of rough grey stone with square piers and black railings, and the sun with the signs of the zodiac that is
 * painted on the asphalt. Place and outline after OpenStreetMap (src/shared/lookout.ts), sizes and details read off photographs (docs/credits/landmarks.md).
 */
import { Geo, type V3 } from '../../core/geo.ts';
import { defineMaterial, M } from '../../core/materials.ts';
import { CURB_H } from '../../shared/geo-ref.ts';
import { CHESTER } from '../../shared/lookout.ts';
import { Face, ccw, TAU } from './kit.ts';
import type { LandmarkBuild, LandmarkDef, Piece } from './types.ts';

const CH = {
  stone: defineMaterial('lm.ch.stone', { color: [0.6, 0.585, 0.54], rough: 0.93, tex: 'limestone', texSize: 1.3 }), cope: defineMaterial('chester.cope', { color: [0.66, 0.64, 0.585], rough: 0.88, tex: 'concrete', texSize: 1.6 }),
  // worn paint: the grain of the asphalt shows through
  pale: defineMaterial('chester.pale', { color: [0.425, 0.42, 0.355], rough: 0.93, tex: 'asphalt', texSize: 1.2 }), red: defineMaterial('chester.red', { color: [0.245, 0.2, 0.19], rough: 0.94, tex: 'asphalt', texSize: 1.2 }), blue: defineMaterial('chester.blue', { color: [0.17, 0.215, 0.285], rough: 0.94, tex: 'asphalt', texSize: 1.2 }),
  lid: defineMaterial('chester.lid', { color: [0.2, 0.16, 0.145], rough: 0.75, metal: 0.4 }),
} as const;
const { x: X, z: Z, wall: R, disc: D, from: A0, to: A1 } = CHESTER, PANELS = 7, G = CURB_H, LOW = G + 0.62, TOP = G + 1.14, PIER = 0.6, HEAD = G + 1.3, /** so deep the wall goes on below the ground behind it */ FOOT = -2.4;
const at = (r: number, a: number): [number, number] => [Math.cos(a) * r, Math.sin(a) * r], arc = (r: number, a: number, b: number, n: number): number[] => Array.from({ length: n + 1 }, (_, i) => at(r, a + ((b - a) * i) / n)).flat(), pierAt = (k: number): number => A0 + ((A1 - A0) * k) / PANELS;
const curved = (r0: number, r1: number, a: number, b: number, n: number): number[] => { const back = arc(r0, a, b, n), o: number[] = []; for (let i = back.length - 2; i >= 0; i -= 2) o.push(back[i]!, back[i + 1]!); return ccw([...arc(r1, a, b, n), ...o]); };

function wall(hi: boolean): Geo {
  const g = new Geo(), n = hi ? 5 : 2;
  for (let k = 0; k < PANELS; k++) { const a = pierAt(k), b = pierAt(k + 1); g.use(CH.stone).extrude(curved(R - 0.17, R + 0.17, a, b, n), FOOT, LOW - 0.07, { top: false }); g.use(CH.cope).extrude(curved(R - 0.18, R + 0.18, a, b, n), LOW - 0.07, LOW); }
  for (let k = 0; k <= PANELS; k++) {
    const a = pierAt(k), [cx, cz] = at(R, a), ux = Math.cos(a), uz = Math.sin(a), sq = (h: number): number[] => ccw([[1, 1], [1, -1], [-1, -1], [-1, 1]].flatMap(([p, q]) => [cx + ux * p! * h - uz * q! * h, cz + uz * p! * h + ux * q! * h])), hood = sq(PIER / 2 + 0.07); g.use(CH.stone).extrude(sq(PIER / 2), FOOT, HEAD, { top: false });
    g.use(CH.cope).extrude(hood, HEAD, HEAD + 0.13, { top: false, bottom: true }); const tip: V3 = [cx, HEAD + 0.36, cz]; for (let i = 0; i < 4; i++) { const p = (j: number): V3 => [hood[(j % 4) * 2]!, HEAD + 0.13, hood[(j % 4) * 2 + 1]!], A = p(i), B = p(i + 1), nx = A[0] + B[0] - 2 * cx, nz = A[2] + B[2] - 2 * cz, L = Math.hypot(nx, nz), N: V3 = [(nx / L) * 0.55, 0.835, (nz / L) * 0.55], ids = [A, B, tip].map((q) => g.v(q, N, q[0], q[2])); g.tri(ids[0]!, ids[1]!, ids[2]!); }
    // the fourth one has a smooth stone with a ring cut into it, towards the street
    if (hi && k === 3) { const f = new Face([cx - ux * (PIER / 2 + 0.012), 0, cz - uz * (PIER / 2 + 0.012)], -uz, ux, 1), s = 0.2, y = G + 0.86; g.use(CH.cope).quad(f.p(-s, y - s), f.p(s, y - s), f.p(s, y + s), f.p(-s, y + s)); g.use(CH.stone).tube(Array.from({ length: 21 }, (_, i): V3 => f.p(Math.cos((i / 20) * TAU) * 0.12, y + Math.sin((i / 20) * TAU) * 0.14, 0.004)), 0.012, 4, false); }
  }
  return g;
}
/** Railings between the piers: a rail in the middle, twice as many bars below it as above, leaves bent out of flat iron beside each pier; at both ends they sweep up to the height of a door. */
function rails(): Geo {
  const g = new Geo().use(M.paintBlack), half = (PIER / 2 + 0.03) / R;
  for (let k = 0; k < PANELS; k++) {
    const a = pierAt(k) + half, b = pierAt(k + 1) - half, end = k === 0 ? 0 : k === PANELS - 1 ? 1 : -1, len = (b - a) * R, P = (u: number, y: number, r = 0): V3 => { const [x, z] = at(R + r, a + (b - a) * u); return [x, y, z]; };
    const top = (u: number): number => { if (end < 0) return TOP; const t = end ? 1 - u : u; return TOP + 0.98 * (t < 0.12 ? 1 : 0.5 + 0.5 * Math.cos(Math.min(1, (t - 0.12) / 0.75) * Math.PI)); }, line = (f: (u: number) => number, r: number, n = 14): void => { g.tube(Array.from({ length: n + 1 }, (_, i) => P(i / n, f(i / n))), r, 5); };
    line(() => LOW + 0.05, 0.016, 8); line(() => (LOW + 0.05 + TOP) / 2, 0.013, 8); line(top, 0.021, 18); if (end >= 0) line((u) => top(u) - 0.13, 0.015, 18);
    const n = Math.round(len / 0.085); for (let i = 1; i < n; i++) { const u = i / n, side = Math.min(u, 1 - u) * len; if (side < 0.34 && i % 2) continue; const y = i % 2 ? (LOW + 0.05 + TOP) / 2 : top(u) - 0.015, q = P(u, 0); g.cylinder([q[0], LOW + 0.04, q[2]], [q[0], y, q[2]], 0.008, 0.008, 4, false); }
    for (const s of [0, 1]) for (let j = 0; j < 4; j++) { const out = (0.1 + j * 0.085) / len, high = TOP - 0.05 - j * 0.045; g.tube(Array.from({ length: 7 }, (_, i): V3 => { const t = i / 6, u = 0.02 / len + out * t ** 2.2; return P(s ? 1 - u : u, LOW + 0.06 + (high - LOW - 0.06) * Math.sin((t * Math.PI) / 2), j % 2 ? 0.02 : -0.02); }), 0.014, 4); }
    if (end >= 0) { const q = P(end, 0); g.box(q[0], (LOW + top(end)) / 2, q[2], 0.07, top(end) - LOW + 0.04, 0.07); }
  }
  return g;
}

/** The street lamp behind the wall, at the northern end: a black post with a lantern like a flat drum. */
const LAMP = { r: R + 0.95, a: pierAt(6.42), h: 6.3 } as const;
function lamp(hi: boolean): Geo {
  const g = new Geo().use(M.paintBlack), [x, z] = at(LAMP.r, LAMP.a), n = hi ? 24 : 10, c = (y0: number, r0: number, y1: number, r1: number, m = n, caps: 'top' | 'bottom' | false = false): void => { g.cylinder([x, y0, z], [x, y1, z], r0, r1, m, caps); };
  c(FOOT, 0.09, 0.9, 0.09, hi ? 12 : 6); c(0.9, 0.09, 0.98, 0.066, hi ? 12 : 6); c(0.98, 0.066, LAMP.h - 0.62, 0.052, hi ? 12 : 6); c(LAMP.h - 0.62, 0.052, LAMP.h - 0.42, 0.2, hi ? 12 : 6); c(LAMP.h - 0.42, 0.46, LAMP.h - 0.12, 0.5); c(LAMP.h - 0.12, 0.5, LAMP.h, 0.4, n, 'top'); c(LAMP.h - 0.42, 0.2, LAMP.h - 0.415, 0.46);
  g.use(M.lampWarm).cylinder([x, LAMP.h - 0.425, z], [x, LAMP.h - 0.42, z], 0.42, 0.42, n, 'bottom'); return g;
}

/** Signs of the zodiac as strokes in a field of 2 by 2, read by somebody who stands at the rim and looks to the middle, from Aries on. */
const ring = (x: number, y: number, r: number, a = 0, b = TAU, n = 12): number[] => Array.from({ length: n + 1 }, (_, i) => { const t = a + ((b - a) * i) / n; return [x + r * Math.cos(t), y + r * Math.sin(t)]; }).flat(), P1 = Math.PI;
const SIGNS: number[][][] = [
  [[0, -0.9, 0, 0.1, ...ring(0.42, 0.25, 0.42, P1, -0.6, 9)], [0, 0.1, ...ring(-0.42, 0.25, 0.42, 0, P1 + 0.6, 9)]], [ring(0, -0.35, 0.5), ring(0, 0.72, 0.58, P1 + 0.1, TAU - 0.1, 8)], [[-0.35, -0.7, -0.35, 0.7], [0.35, -0.7, 0.35, 0.7], ring(0, 1.55, 1.05, P1 * 1.25, P1 * 1.75, 6), ring(0, -1.55, 1.05, P1 * 0.25, P1 * 0.75, 6)],
  [ring(-0.45, 0.2, 0.22), ring(0.1, -0.1, 0.8, P1 * 0.85, P1 * 0.2, 8), ring(0.45, -0.2, 0.22), ring(-0.1, 0.1, 0.8, -P1 * 0.15, -P1 * 0.8, 8)], [ring(-0.45, -0.25, 0.25), [-0.25, -0.1, -0.45, 0.4, ...ring(0, 0.4, 0.45, P1, 0, 8), 0.3, -0.4, ...ring(0.52, -0.5, 0.22, P1, TAU, 5)]], [[-0.8, 0.6, -0.65, 0.7, -0.6, -0.6], [-0.6, 0.55, -0.35, 0.7, -0.2, 0.5, -0.2, -0.6], [-0.2, 0.55, 0.05, 0.7, 0.2, 0.5, 0.2, -0.5, 0.6, -0.9], [0.2, 0.3, 0.55, 0.45, 0.6, 0.1, 0.05, -0.8]],
  [[-0.8, -0.6, 0.8, -0.6], [-0.8, -0.25, -0.3, -0.25, ...ring(0, 0.1, 0.42, P1 * 1.25, -P1 * 0.25, 10), 0.8, -0.25]], [[-0.8, 0.6, -0.65, 0.7, -0.6, -0.6], [-0.6, 0.55, -0.35, 0.7, -0.2, 0.5, -0.2, -0.6], [-0.2, 0.55, 0.05, 0.7, 0.2, 0.5, 0.2, -0.45, 0.4, -0.65, 0.8, -0.4], [0.6, -0.35, 0.82, -0.38, 0.8, -0.6]], [[-0.7, -0.7, 0.7, 0.7], [0.15, 0.7, 0.7, 0.7, 0.7, 0.15], [-0.5, 0.1, 0.1, -0.5]],
  [[-0.8, 0.7, -0.5, 0.1, -0.3, -0.5, -0.05, 0.4, 0.2, 0.55, 0.3, 0.1, 0.15, -0.6, -0.1, -0.85], ring(0.5, -0.25, 0.26)], [[-0.85, 0.15, -0.5, 0.45, -0.25, 0.15, 0.1, 0.45, 0.35, 0.15, 0.7, 0.45, 0.85, 0.3], [-0.85, -0.4, -0.5, -0.1, -0.25, -0.4, 0.1, -0.1, 0.35, -0.4, 0.7, -0.1, 0.85, -0.25]], [ring(-1.1, 0, 0.8, -0.95, 0.95, 8), ring(1.1, 0, 0.8, P1 - 0.95, P1 + 0.95, 8), [-0.5, 0, 0.5, 0]],
];
/** The painted sun: a ring of dark asphalt in its middle, twelve long rays, straight and wavy in turn, blue between them, a sign in each gap, and a border like a cord. */
function sun(): Geo {
  const g = new Geo(), way = Math.atan2(0.184, 0.983), y0 = 0.012, inner = 0.36 * D, rim = 0.857 * D;
  const fill = (ringPts: number[], y: number): void => { g.cap(ccw(ringPts), y); }, stroke = (l: number[], w: number, y = y0 + 0.006): void => { for (let i = 2; i < l.length; i += 2) { const ax = l[i - 2]!, az = l[i - 1]!, dx = l[i]! - ax, dz = l[i + 1]! - az, L = Math.hypot(dx, dz) || 1, nx = (-dz / L) * w * 0.5, nz = (dx / L) * w * 0.5, ex = (dx / L) * w * 0.3, ez = (dz / L) * w * 0.3; fill([ax - ex + nx, az - ez + nz, ax - ex - nx, az - ez - nz, l[i]! + ex - nx, l[i + 1]! + ez - nz, l[i]! + ex + nx, l[i + 1]! + ez + nz], y); } };
  const circle = (r: number, w: number): void => { g.use(CH.pale); const n = 64; for (let i = 0; i < n; i++) fill(curved(r - w / 2, r + w / 2, (i / n) * TAU, ((i + 1) / n) * TAU, 1), y0 + 0.006); };
  /** Both edges of a ray whose middle is at `a`: `bend` lets it swing to the side on its way out. */ const ray = (a: number, r1: number, half: number, bend: number): number[] => { const n = 12, l: number[] = [], r: number[] = []; for (let i = 0; i <= n; i++) { const t = i / n, rr = inner + 0.05 + (r1 - inner - 0.05) * t, w = half * inner * (1 - t) ** (bend ? 0.8 : 1), s = bend * Math.sin(t * TAU * 0.95) * 0.17 * (0.4 + t); const [px, pz] = at(rr, a); l.push(px - Math.sin(a) * (s + w), pz + Math.cos(a) * (s + w)); r.push(px - Math.sin(a) * (s - w), pz + Math.cos(a) * (s - w)); } const o = [...l]; for (let i = r.length - 2; i >= 0; i -= 2) o.push(r[i]!, r[i + 1]!); return o; };
  g.use(CH.blue); for (let i = 0; i < 24; i++) { const a = way + ((i + 0.5) * TAU) / 24, w = TAU / 48; fill([...at(inner + 0.06, a - w), ...at(0.6 * D, a - w * 0.96), ...at(0.68 * D, a), ...at(0.6 * D, a + w * 0.96), ...at(inner + 0.06, a + w)], y0); }
  for (let i = 0; i < 24; i++) { const long = i % 2 === 0, bent = i % 4 === 0 ? 0 : i % 8 < 4 ? 1 : -1, o = ray(way + (i * TAU) / 24, long ? rim - 0.05 : 0.63 * D, long ? 0.19 : 0.12, bent); g.use(CH.red); fill(o, y0 + 0.003); g.use(CH.pale); stroke([...o, o[0]!, o[1]!], 0.035); }
  for (const [r, w] of [[inner, 0.035], [inner - 0.09, 0.03], [rim, 0.04], [rim + 0.08, 0.03], [D - 0.08, 0.03], [D, 0.04]] as const) circle(r, w);
  g.use(CH.red); for (let i = 0; i < 72; i++) { const a = (i / 72) * TAU, w = TAU / 72 / 3.2; fill([...at(rim + 0.13, a - w), ...at(D - 0.13, a - w + 0.03), ...at(D - 0.13, a + w + 0.03), ...at(rim + 0.13, a + w)], y0); } g.use(CH.pale); for (let i = 0; i < 72; i++) { const a = ((i + 0.5) / 72) * TAU; stroke([...at(rim + 0.14, a), ...at(D - 0.14, a + 0.03)], 0.028); }
  // the signs run against the clock, as seen from above; Aries lies left of the ray that points down the street, for whoever comes from there
  g.use(CH.pale); SIGNS.forEach((s, i) => { const a = way - ((i + 0.5) * TAU) / 12, [cx, cz] = at(0.745 * D, a), k = 0.27; for (const l of s) stroke(l.map((_, j) => { const u = l[j & ~1]! * k, v = l[j | 1]! * k; return j & 1 ? cz - Math.sin(a) * v + -Math.cos(a) * u : cx - Math.cos(a) * v + Math.sin(a) * u; }), 0.036); });
  g.use(CH.lid); const lid = (r: number, a: number, s: number): void => { const [x, z] = at(r, a); g.cylinder([x, 0, z], [x, y0 + 0.012, z], s, s, 24, 'top'); }; lid(0.8, way + 2.3, 0.4); lid(0.12, way, 0.26); const [bx, bz] = at(D + 0.62, way), c = Math.cos(way), s = Math.sin(way); fill([[-0.5, -0.55], [-0.5, 0.55], [0.5, 0.55], [0.5, -0.55]].flatMap(([u, v]) => [bx + u! * c - v! * s, bz + u! * s + v! * c]), y0); lid(D + 0.62, way, 0.36);
  return g;
}

const world = (r: number[]): number[] => ccw(r.map((v, i) => v + (i % 2 ? Z : X)));
export const chesterHill: LandmarkDef = {
  id: 'chester-hill', name: 'Chester Hill Lookout', blurb: 'The end of a quiet street high over the Don Valley. Below run the parkway and the river, to the south the Prince Edward Viaduct crosses the valley, and behind it stands the whole skyline. A sun with the signs of the zodiac is painted on the asphalt.',
  x: X, z: Z, yaw: 0, clear: [], bare: [[...CHESTER.edge]], view: { x: -1753.6, z: 1118.2, yaw: 2.2 },
  build(): LandmarkBuild {
    const pieces: Piece[] = [{ id: 'chester-rails', lods: [rails()], maxDist: 260, at: [[0, 0, 0, 0]] }, { id: 'chester-sun', lods: [sun()], maxDist: 140, at: [[0, 0, 0, 0]] }, { id: 'chester-lamp', lods: [lamp(true), lamp(false)], maxDist: 600, at: [[0, 0, 0, 0]] }], [lx, lz] = at(LAMP.r, LAMP.a);
    return { geo: wall(true), far: wall(false), pieces, lights: [{ pos: [lx, LAMP.h - 0.5, lz], color: [1, 0.86, 0.66], intensity: 24, range: 24, dir: [0, -1, 0], cone: 1.35 }], solid: [...Array.from({ length: PANELS }, (_, k) => world(curved(R - 0.2, R + 0.2, pierAt(k), pierAt(k + 1), 3))), ...Array.from({ length: PANELS + 1 }, (_, k) => { const [x, z] = at(R, pierAt(k)); return world([x - 0.34, z - 0.34, x - 0.34, z + 0.34, x + 0.34, z + 0.34, x + 0.34, z - 0.34]); })] };
  },
};
