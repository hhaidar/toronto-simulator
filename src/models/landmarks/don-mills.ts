/**
 * Don Mills: the front building of the Ontario Science Centre (Raymond Moriyama, 1969; dome of 1996, glass hall of 2006), closed since 2024, and the square of the Shops at Don Mills with its fountain and the clock
 * tower on which small houses grow. Outlines after OpenStreetMap, heights and shapes read off photographs (docs/credits/landmarks.md). The buildings of the Science Centre down in the valley are ordinary ones.
 */
import { Geo, m4, rng, type V3 } from '../../core/geo.ts';
import { defineMaterial, Emit, M } from '../../core/materials.ts';
import { ccw, Face, ringCircle, ringOffset, ringRect, shift, skirt, TAU } from './kit.ts';
import { letters, type Sheet } from './letters.ts';
import { L } from './mats.ts';
import type { LandmarkBuild, LandmarkDef, Piece } from './types.ts';

const DM = {
  concrete: defineMaterial('donmills.concrete', { color: [0.5, 0.485, 0.45], rough: 0.9, tex: 'concrete_wall' }), rib: defineMaterial('donmills.rib', { color: [0.42, 0.405, 0.375], rough: 0.92, tex: 'concrete' }), dome: defineMaterial('donmills.dome', { color: [0.78, 0.79, 0.81], rough: 0.27, metal: 0.95 }),
  white: defineMaterial('donmills.white', { color: [0.82, 0.825, 0.83], rough: 0.45 }), glass: defineMaterial('donmills.glass', { color: [0.06, 0.13, 0.15], rough: 0.05, glass: true, noSnow: true, emissive: [0.9, 0.95, 1], emit: 0.4, channel: Emit.Interior }),
  basin: defineMaterial('donmills.basin', { color: [0.05, 0.05, 0.053], rough: 0.18, tex: 'granite' }), water: defineMaterial('donmills.water', { color: [0.1, 0.14, 0.14], rough: 0.05, coat: 0.5, noSnow: true }),
  spray: defineMaterial('donmills.spray', { color: [0.93, 0.95, 0.98], rough: 0.25, translucent: 0.12, emissive: [0.8, 0.92, 1], emit: 0.4, channel: Emit.Always, noSnow: true, atlas: 'spray' }), dial: defineMaterial('donmills.dial', { color: [0.9, 0.9, 0.87], rough: 0.4, emissive: [1, 0.96, 0.86], emit: 1.6, channel: Emit.Night }),
} as const;

// ---- the Science Centre
const X = 1160, Z = -2095, at = (r: number[]): number[] => ccw(shift(r, -X, -Z));
const OUTLINE = [1156.8, -2175.4, 1157, -2162.6, 1168.5, -2162.8, 1169.3, -2126.3, 1176.7, -2123.7, 1184, -2118.1, 1190.3, -2109, 1192.7, -2100.4, 1190.3, -2095.7, 1194.4, -2087.7, 1194.1, -2080.2, 1191.2, -2074.5, 1185.1, -2069.9, 1177.6, -2068.5, 1174.6, -2061.9, 1171.1, -2058.5, 1171.4, -2040.6, 1160.3, -2040.5, 1160.3, -2035.7, 1141.6, -2035.4, 1141.6, -2040.1, 1130.3, -2039.4, 1127.2, -2162, 1138.4, -2162.4, 1138.1, -2175, 1156.8, -2175.4];
const BODY = at([1170.8, -2070.5, 1171.1, -2058.5, 1171.4, -2040.6, 1160.3, -2040.5, 1160.3, -2035.7, 1141.6, -2035.4, 1141.6, -2040.1, 1130.3, -2039.4, 1127.2, -2162, 1168.5, -2162.8, 1169.3, -2126.3, 1170, -2098.4]), NORTH = at([1156.8, -2175.4, 1157, -2161.5, 1138.4, -2161.2, 1138.1, -2175]), BLOCK = at([1173.6, -2089.8, 1173.9, -2081.2, 1168.1, -2079.3, 1156, -2075.4, 1155.7, -2089.4]);
/** Middle and radius of the drum and of the dome on it. */ const CX = 1179.3 - X, CZ = -2084 - Z, DRUM = 16.4, DOME = 13.4, EDGE = 6.6;
/** Foot of the glass hall from its north end to where it meets the drum; its roof climbs to the north. */
const GLASS = [1169.3, -2126.3, 1173.4, -2125.2, 1176.7, -2123.7, 1180.6, -2121.2, 1184, -2118.1, 1187.4, -2114.2, 1190.3, -2109, 1191.8, -2104.9, 1192.7, -2100.4, 1190.3, -2095.7].map((v, i) => v - (i % 2 ? Z : X)), WEST = 1169.6 - X, climb = (z: number): number => 7.4 + Math.max(0, Math.min(1, (-2097 - Z - z) / 29)) * 6.6;

/** The lawn before its doors lies lower than Don Mills Road, and behind it the ground falls away: how high its floor is, and how far below that the foundations reach. */ const FLOOR = -2.8, DEEP = -9, settled = (g: Geo): Geo => g.transformed(m4.translate(0, FLOOR, 0));
function centre(hi: boolean): Geo {
  const g = new Geo(), seg = hi ? 48 : 18; for (const r of [BODY, NORTH, ringCircle(CX, CZ, DRUM, seg), ccw([...GLASS, WEST, -2097 - Z])]) g.use(DM.concrete).extrude(r, DEEP, 0.02, { top: false }); g.use(DM.concrete).extrude(BODY, 0, 9, { topMat: M.concrete }); g.extrude(NORTH, 0, 10, { topMat: M.concrete }); g.extrude(BLOCK, 6, 15, { topMat: M.concrete });
  if (hi) { // ribs of the cast walls, a dark band of windows under the edge of the roof
    for (const f of [...Face.ring(BODY), ...Face.ring(NORTH)]) { if (f.len < 9 || f.p(f.len / 2, 0, 1)[0] > 10.5 && f.p(f.len / 2, 0, 1)[2] < 28 && f.p(f.len / 2, 0, 1)[2] > -32) continue; const n = Math.round(f.len / 1.5); g.use(DM.rib); for (let i = 0; i < n; i++) { const u = ((i + 0.5) * f.len) / n; g.quad(f.p(u - 0.2, 0.3, 0.02), f.p(u + 0.2, 0.3, 0.02), f.p(u + 0.2, 6.3, 0.02), f.p(u - 0.2, 6.3, 0.02)); } g.use(DM.glass).quad(f.p(0.6, 6.7, 0.02), f.p(f.len - 0.6, 6.7, 0.02), f.p(f.len - 0.6, 8, 0.02), f.p(0.6, 8, 0.02)); }
    g.use(DM.rib); const inner = ringOffset(BODY, -0.4); skirt(g, BODY, 9, BODY, 9.5); skirt(g, inner.slice(), 9.5, inner.slice(), 9.02); g.cap(BODY, 9.5, true, [inner]); g.use(M.galvanised); const r = rng(1969); for (let i = 0; i < 9; i++) g.box(-26 + r() * 26, 9.8, -58 + i * 12.5, 2.5 + r() * 4, 1.6, 2.5 + r() * 3, 'y');
  }
  // the drum, the flat ring that hangs out over it, the dome
  g.use(DM.concrete).extrude(ringCircle(CX, CZ, DRUM, seg), 0, EDGE, { top: false }); g.use(DM.white); const rim = ringCircle(CX, CZ, DRUM + 2.1, seg); g.extrude(rim, EDGE + 0.25, EDGE + 0.7, { top: false }); skirt(g, ringCircle(CX, CZ, DRUM, seg), EDGE - 0.3, rim, EDGE + 0.25); skirt(g, rim, EDGE + 0.7, ringCircle(CX, CZ, DOME, seg), EDGE + 1.5);
  g.use(DM.dome).lathe(CX, CZ, Array.from({ length: hi ? 13 : 6 }, (_, i, l = hi ? 12 : 5): [number, number] => { const t = ((1 - i / l) * Math.PI) / 2; return [Math.max(0.001, DOME * Math.sin(t)), EDGE + 1.45 + 7.6 * Math.cos(t)]; }), seg);
  // the hall of glass and the white wall behind it, which climbs with its roof and carries the name
  const n = GLASS.length / 2, P = (i: number, k: number): V3 => { const x = GLASS[i * 2]!, z = GLASS[i * 2 + 1]!, out = 1.5 * k; return [x + (out * (x - 8)) / 24, climb(z) * k, z]; }; g.use(DM.glass); for (let i = n - 1; i > 0; i--) g.quad(P(i, 0), P(i - 1, 0), P(i - 1, 1), P(i, 1)); const lid: number[] = []; for (let i = 0; i < n; i++) { const q = P(i, 1); lid.push(q[0], q[2]); } lid.push(WEST, -2097 - Z, WEST, GLASS[1]!); g.use(DM.white).cap(lid, (_, z) => climb(z) + 0.02); g.cap(lid, (_, z) => climb(z) - 0.25, false);
  const z0 = -2095.5 - Z, z1 = -2128 - Z, lo = 8.6, up = 17, w = 0.5; for (const s of [1, -1]) { const x = WEST + s * w, a: V3 = [x, 0, z0], b: V3 = [x, 0, z1], c: V3 = [x, up, z1], d: V3 = [x, lo, z0]; if (s > 0) g.quad(a, b, c, d); else g.quad(b, a, d, c); } g.quad([WEST - w, lo, z0], [WEST + w, lo, z0], [WEST + w, up, z1], [WEST - w, up, z1]); g.quad([WEST + w, 0, z1], [WEST - w, 0, z1], [WEST - w, up, z1], [WEST + w, up, z1]);
  if (!hi) return g; const slope = (up - lo) / (z0 - z1), k = Math.hypot(1, slope), sign: Sheet = { p: (u, v, d = 0) => [WEST + w + d, lo - 2.1 + (u * slope + v) / k, z0 - (u - v * slope) / k] }; letters(g, sign, 'roman', 'ONTARIO SCIENCE CENTRE', 7, 0.15, 1.12, { depth: 0.12, d: 0.05, face: L.frameDark, tol: 0.03, track: 0.05 });
  // two arches of lattice from a mast before the dome to the block behind it
  g.use(L.steelWhite); const arc = (t: number, dy: number): V3 => [CX + 10 - 22 * t, 1.5 + dy + 15.6 * Math.sin(0.62 + t * 1.5), CZ + 9 - 11 * t]; for (const dy of [0, 1.5]) g.tube(Array.from({ length: 15 }, (_, i) => arc(i / 14, dy)), 0.11, 6); for (let i = 0; i < 14; i++) g.tube([arc(i / 14, i & 1 ? 1.5 : 0), arc((i + 1) / 14, i & 1 ? 0 : 1.5)], 0.055, 4, false); const m = arc(0, 0); g.cylinder([m[0] + 7.6, 0, m[2] + 8], [m[0] + 7.6, 14, m[2] + 8], 0.28, 0.2, 10); g.tube([[m[0] + 7.6, 13.6, m[2] + 8], arc(0, 1.5)], 0.09, 5, false); g.tube([[m[0] + 7.6, 11.6, m[2] + 8], arc(0, 0)], 0.09, 5, false);
  return g;
}
/** The grid of the curved glass, drawn from nearby. */
function grid(): Geo { const g = new Geo().use(L.alu), n = GLASS.length / 2; for (let i = 0; i < n; i++) { const x = GLASS[i * 2]!, z = GLASS[i * 2 + 1]!, top = climb(z), out = (k: number, y: number): V3 => [x + (1.5 * k * (x - 8)) / 24 + 0.06, y, z]; g.tube([out(0, 0), out(1, top)], 0.075, 4, false); } for (let y = 1.4; y < 13.5; y += 1.4) for (let i = 0; i + 1 < n; i++) { const q = (j: number): V3 | null => { const x = GLASS[j * 2]!, z = GLASS[j * 2 + 1]!, k = y / climb(z); return k > 1 ? null : [x + (1.5 * k * (x - 8)) / 24 + 0.06, y, z]; }, a = q(i), b = q(i + 1); if (a && b) g.tube([a, b], 0.05, 4, false); } return g; }

export const scienceCentre: LandmarkDef = {
  id: 'science-centre', name: 'Ontario Science Centre', blurb: 'Concrete halls that climb down into the valley, by Raymond Moriyama, with a silver dome for films out in front. Its doors have been closed since June 2024.',
  x: X, z: Z, yaw: 0, clear: [ccw(OUTLINE)], view: { x: 1228, z: -2122, yaw: 2.25 },
  build(): LandmarkBuild { const pieces: Piece[] = [{ id: 'science-grid', lods: [settled(grid())], maxDist: 260, at: [[0, 0, 0, 0]] }]; return { geo: settled(centre(true)), far: settled(centre(false)), pieces, solid: [ccw(OUTLINE)], loose: [[X + CX + 17.6, Z + CZ + 17, 0.32]], lights: [{ pos: [22, 5.2 + FLOOR, -24], color: [0.95, 0.97, 1], intensity: 26, range: 18 }] }; },
};

// ---- the square of the Shops: a dandelion of water in a black basin, and the clock
const SX = 1222, SZ = -4149, TOWER: [number, number] = [9.2, 11.4];
function square(hi: boolean): Geo {
  const g = new Geo(), seg = hi ? 40 : 14; g.use(DM.basin).extrude(ringCircle(0, 0, 4.6, seg), 0, 0.72, { top: false }); g.cap(ringCircle(0, 0, 4.6, seg), 0.72, true, [ringCircle(0, 0, 4.15, seg)]); g.use(DM.water).cap(ringCircle(0, 0, 4.15, seg), 0.66); g.use(M.steel).cylinder([0, 0.6, 0], [0, 3.1, 0], 0.09, 0.07, 8, false); g.ellipsoid([0, 3.15, 0], [0.24, 0.24, 0.24], hi ? 12 : 6, hi ? 8 : 4);
  // spokes in all directions, a small disc of spray at the end of each
  const N = hi ? 130 : 26; for (let i = 0; i < N; i++) { const y = 1 - (2 * (i + 0.5)) / N; if (y < -0.72) continue; const r = Math.sqrt(1 - y * y), t = i * 2.39996, d: V3 = [Math.cos(t) * r, y, Math.sin(t) * r], e: V3 = [d[0] * 1.75, 3.15 + d[1] * 1.75, d[2] * 1.75]; if (hi) { g.use(M.steel); g.tube([[d[0] * 0.2, 3.15 + d[1] * 0.2, d[2] * 0.2], e], 0.011, 3, false); } g.use(DM.spray); const u: V3 = [-Math.sin(t), 0, Math.cos(t)], v: V3 = [-d[0] * y, r, -d[2] * y], s = hi ? 0.21 : 0.55, c = (a: number, b: number): V3 => [e[0] + (u[0] * a + v[0] * b) * s, e[1] + (u[1] * a + v[1] * b) * s, e[2] + (u[2] * a + v[2] * b) * s]; g.quad(c(1, -1), c(-1, -1), c(-1, 1), c(1, 1)); }
  // the clock tower: a white mast, four dials, houses of all sizes growing out of its head like a burst
  const [x, z] = TOWER; g.use(L.steelWhite); for (const [a, b] of [[0.55, 0.55], [-0.55, 0.55], [0.55, -0.55], [-0.55, -0.55]] as const) g.box(x + a, 4.4, z + b, 0.22, 8.8, 0.22, 'y'); if (hi) for (let y = 1.2; y < 8.6; y += 1.2) { g.box(x, y, z + 0.55, 1, 0.1, 0.1); g.box(x, y, z - 0.55, 1, 0.1, 0.1); g.box(x + 0.55, y, z, 0.1, 0.1, 1); g.box(x - 0.55, y, z, 0.1, 0.1, 1); }
  g.box(x, 9.7, z, 1.8, 1.8, 1.8); for (const f of Face.ring(ringRect(x - 0.9, z - 0.9, x + 0.9, z + 0.9))) { const ring = (r: number, d: number): V3[] => Array.from({ length: 20 }, (_, i) => f.p(0.9 + Math.cos((i / 20) * TAU) * r, 9.7 + Math.sin((i / 20) * TAU) * r, d)); const dial = ring(0.74, 0.03); g.use(DM.dial); for (let i = 1; i < 19; i++) g.face3(dial[0]!, dial[i]!, dial[i + 1]!); if (hi) { g.use(L.frameDark); for (const [t, l, w] of [[0.9, 0.42, 0.05], [-0.72, 0.62, 0.035]] as const) { const c = Math.cos(t), s = Math.sin(t), q = (a: number, b: number): V3 => f.p(0.9 + s * a - c * b, 9.7 + c * a + s * b, 0.045); g.quad(q(0, w), q(0, -w), q(l, -w), q(l, w)); } } }
  const r = rng(2010); g.use(L.steelWhite); for (let i = 0; i < 22; i++) { const y = 0.98 - (1.3 * i) / 22, q = Math.sqrt(1 - y * y), t = i * 2.39996, d: V3 = [Math.cos(t) * q, y, Math.sin(t) * q], far = 1.5 + r() * 1.3, s = 0.34 + r() * 0.4, c: V3 = [x + d[0] * far, 11.4 + d[1] * far, z + d[2] * far]; if (hi) g.tube([[x, 11.2, z], c], 0.045, 4, false); g.box(c[0], c[1], c[2], s, s, s * 1.3); const h = s / 2, k = s * 0.65; g.quad([c[0] + h, c[1] + h, c[2] + k], [c[0] + h, c[1] + h, c[2] - k], [c[0], c[1] + h * 2, c[2] - k], [c[0], c[1] + h * 2, c[2] + k]); g.quad([c[0] - h, c[1] + h, c[2] - k], [c[0] - h, c[1] + h, c[2] + k], [c[0], c[1] + h * 2, c[2] + k], [c[0], c[1] + h * 2, c[2] - k]); g.face3([c[0] - h, c[1] + h, c[2] + k], [c[0] + h, c[1] + h, c[2] + k], [c[0], c[1] + h * 2, c[2] + k]); g.face3([c[0] + h, c[1] + h, c[2] - k], [c[0] - h, c[1] + h, c[2] - k], [c[0], c[1] + h * 2, c[2] - k]); }
  return g;
}
export const shopsAtDonMills: LandmarkDef = {
  id: 'shops-at-don-mills', name: 'Shops at Don Mills', blurb: 'Streets of shops laid out like a small town, where Canada\'s first planned suburb had its mall. On the square stand a dandelion of water and a clock tower that sprouts houses.', x: SX, z: SZ, yaw: 0, clear: [],
  bare: [shift(ringCircle(0, 0, 7.5, 20), SX, SZ), shift(ringCircle(TOWER[0], TOWER[1], 3, 12), SX, SZ)], view: { x: 1236, z: -4118, yaw: 0.25 },
  build(): LandmarkBuild { const [x, z] = TOWER; return { geo: square(true), far: square(false), solid: [shift(ringCircle(0, 0, 4.6, 20), SX, SZ), shift(ringRect(x - 0.75, z - 0.75, x + 0.75, z + 0.75), SX, SZ)], lights: [{ pos: [0, 1, 0], color: [0.85, 0.93, 1], intensity: 20, range: 12 }] }; },
};
export const DON_MILLS = [scienceCentre, shopsAtDonMills];
