/**
 * What stands on Yonge–Dundas Square besides its big pieces: the open stair to TMU station, flowerpots with small round trees, low benches
 * (parasols and garden chairs come and go with the season: shared/landmark-tables.ts), the painted hoarding on the Dundas Street side, the barriers, the name plinth and the store container in front of the stage,
 * the red kiosk in the south-west and the poles of the Downtown Yonge district. All in the model coordinates of dundas-square.ts.
 */
import { Geo, rng, v3, type V2, type V3 } from '../../core/geo.ts';
import { defineMaterial } from '../../core/materials.ts';
import { cellSize, cellUV } from '../trees/atlas.ts';
import { D2R, Face, TAU, beam, boss, ccw, circle, lerp, rail, sheet, slab } from './kit.ts';
import { letters, type Sheet } from './letters.ts';
import { Emit, GL, L, M } from './mats.ts';
import { INK, lit, paint } from './signage.ts';
import { BENCHES, POT, POTS, SEAT_H } from './square-seats.ts';

/** Model origin of the square. */
export const OX = 356, OZ = -948;
export const X = (x: number): number => x - OX, Z = (z: number): number => z - OZ;
/** Height of the paving, which the ground shader draws (style 5 in src/world/ground.ts). */
export const PAVE = 0.151;

const STONE = defineMaterial('lm.sq.stone', { color: [0.2, 0.195, 0.2], rough: 0.32, coat: 0.25, tex: 'granite', noSnow: true }), TREAD = defineMaterial('lm.sq.tread', { color: [0.3, 0.295, 0.29], rough: 0.7, tex: 'granite', noSnow: true });
const HOLE = defineMaterial('lm.sq.hole', { color: [0.02, 0.02, 0.022], rough: 0.9, noSnow: true }), MAT = defineMaterial('lm.sq.mat', { color: [0.11, 0.11, 0.115], rough: 0.85 }), LINE = defineMaterial('lm.sq.line', { color: [0.86, 0.66, 0.06], rough: 0.6 });
const STEEL = defineMaterial('lm.sq.steel', { color: [0.66, 0.665, 0.67], rough: 0.3, metal: 0.85, noSnow: true }), TUBE = defineMaterial('lm.sq.tube', { color: [1, 0.95, 0.8], rough: 0.4, emissive: [1, 0.86, 0.52], emit: 7, channel: Emit.Always, noSnow: true });
const POT_RED = defineMaterial('lm.sq.pot', { color: [0.72, 0.07, 0.05], rough: 0.38, coat: 0.3 }), SOIL = defineMaterial('lm.sq.soil', { color: [0.12, 0.085, 0.06], rough: 0.95 }), BARK = defineMaterial('lm.sq.bark', { color: [0.3, 0.24, 0.18], rough: 0.9, tex: 'bark' });
const LEAF = defineMaterial('lm.sq.leaf', { color: [0.92, 1, 0.82], rough: 0.8, atlas: 'leaves', translucent: 0.4, wind: 0.03 }), PALE = defineMaterial('lm.sq.bench', { color: [0.66, 0.645, 0.61], rough: 0.8, tex: 'concrete' });
const BLACK = paint('gloss', [0.02, 0.02, 0.023], 0.22), MESH = paint('mesh', [0.04, 0.042, 0.05], 0.9), NAVY = paint('navy', [0.045, 0.055, 0.13], 0.7);
/** Printed colours of the square's own graphics, dark to light. */
const HUES = [paint('hue.blue', [0.07, 0.16, 0.62], 0.55), paint('hue.violet', [0.3, 0.09, 0.5], 0.55), paint('hue.magenta', [0.66, 0.06, 0.4], 0.55), paint('hue.red', [0.8, 0.09, 0.1], 0.55), paint('hue.orange', [0.93, 0.36, 0.08], 0.55)];
const FOLIAGE = [paint('leaf.gold', [0.95, 0.68, 0.08], 0.75), paint('leaf.lime', [0.5, 0.7, 0.13], 0.75), paint('leaf.pink', [0.88, 0.25, 0.45], 0.75), paint('leaf.sky', [0.3, 0.68, 0.85], 0.75), paint('leaf.orange', [0.92, 0.4, 0.1], 0.75), paint('leaf.white', [0.9, 0.88, 0.82], 0.75)], WALL = [paint('wall.teal', [0.03, 0.27, 0.32], 0.8), paint('wall.plum', [0.24, 0.07, 0.27], 0.8), paint('wall.blue', [0.05, 0.13, 0.36], 0.8)];
const WHITE = paint('white.flat', [0.9, 0.9, 0.89], 0.6), CRATE = defineMaterial('lm.sq.crate', { color: [0.8, 0.805, 0.8], rough: 0.5 }), KIOSK = defineMaterial('lm.sq.kiosk', { color: [0.6, 0.03, 0.035], rough: 0.18, coat: 0.6 }), CREAM = defineMaterial('lm.sq.cream', { color: [0.78, 0.77, 0.73], rough: 0.6 });
const DISC = lit('yonge', [0.03, 0.22, 0.62], 0.9), TTC = lit('ttc', [0.78, 0.04, 0.05], 1.5), ONE = lit('line1', [0.98, 0.72, 0.05], 1.5);

/** Flat print on a sheet, few triangles. */
const print = (g: Geo, f: Sheet, t: string, u: number, v: number, h: number, face: number, d: number, tol = 0.03, cut: 'black' | 'sans' | 'geo' = 'black') => letters(g, f, cut, t, u, v, h, { center: true, d, face, tol });

// ---- the stair to the subway ---------------------------------------------------------------------------------------------------------
/** Opening in the paving, world coordinates; people walk in from the south. */
export const STAIR = { x0: 329.95, x1: 334.25, zN: -978.9, zS: -973.1 };
/** Black band of the subway: TTC, name of the station, line 1, PATH. `h` = its height; 5.6 h long. */
export function transitBand(g: Geo, f: Face, u: number, v: number, h: number, d: number, station = 'TMU'): void {
  g.use(BLACK); slab(g, f, u, v, u + h * 5.6, v + h, 0, d); const m = v + h * 0.5, at = (a: number) => u + a * h;
  g.use(TTC); boss(g, f, [[at(0.35), m - 0.05 * h], [at(0.55), m - 0.26 * h], [at(1.15), m - 0.26 * h], [at(1.35), m - 0.05 * h], [at(1.35), m + 0.24 * h], [at(0.35), m + 0.24 * h]], d - 0.004, d + 0.01); print(g, f, 'TTC', at(0.85), m - 0.09 * h, h * 0.27, INK.white, d + 0.014, 0.02);
  print(g, f, station, at(2.25), m - (station.length > 4 ? 0.15 : 0.2) * h, h * (station.length > 4 ? 0.31 : 0.4), INK.white, d + 0.006, 0.02, 'sans'); g.use(ONE); sheet(g, f, circle(at(3.35), m, h * 0.25, 18), [], d + 0.006); print(g, f, '1', at(3.35), m - 0.15 * h, h * 0.3, INK.black, d + 0.012, 0.02);
  [...'PATH'].forEach((c, i) => print(g, f, c, at(4.05 + i * 0.37), m - 0.11 * h, h * 0.24, [INK.red, INK.orange, INK.blue, INK.yellow][i]!, d + 0.006, 0.02));
}
function stair(g: Geo, hi: boolean): void {
  const a = X(STAIR.x0), b = X(STAIR.x1), n = Z(STAIR.zN), s = Z(STAIR.zS), P = PAVE, w = b - a; if (!hi) { g.use(HOLE); g.cap(ccw([a, n, a, s, b, s, b, n]), P + 0.004); g.use(BLACK); g.box((a + b) / 2, P + 0.5, n - 0.12, w, 1, 0.1, 'y'); return; }
  const N = 17, rise = 0.172, run = 0.3, z0 = s - 0.25, low = P - N * rise, nn = n - 3.8, top = -0.62; // the hall under Dundas Street begins below the band
  const W = Face.from(a, s, a, nn), E = Face.from(b, nn, b, s), F = Face.from(a, n, b, n), B = Face.from(a, nn, b, nn), flat = (z1: number, z2: number, y: number) => g.quad([a, y, z1], [b, y, z1], [b, y, z2], [a, y, z2]);
  g.use(STONE); for (const f of [W, E]) g.quad(f.p(0, low), f.p(f.len, low), f.p(f.len, P), f.p(0, P)); g.quad(B.p(0, low), B.p(w, low), B.p(w, top), B.p(0, top)); g.use(M.concrete); g.quad([a, top, nn], [b, top, nn], [b, top, n - 0.25], [a, top, n - 0.25]);
  g.use(TREAD); flat(s, z0, P); for (let i = 0; i < N; i++) { const z = z0 - run * i, y = P - rise * i; g.quad([b, y - rise, z], [a, y - rise, z], [a, y, z], [b, y, z]); flat(z, i === N - 1 ? nn : z - run, y - rise); } g.use(LINE); for (const i of [0, N]) flat(z0 - run * i + 0.07, z0 - run * i + 0.01, P - rise * i + 0.005); g.use(STEEL); for (let i = 1; i < N; i++) flat(z0 - run * i + 0.045, z0 - run * i + 0.01, P - rise * i + 0.005);
  g.use(TUBE); for (const u of [1.9, 3.9]) { slab(g, W, u, -0.5, u + 1.15, -0.41, 0, 0.06); slab(g, E, E.len - u - 1.15, -0.5, E.len - u, -0.41, 0, 0.06); } for (const x of [lerp(a, b, 0.28), lerp(a, b, 0.72)]) for (const z of [n - 0.9, n - 2.4]) g.box(x, top - 0.03, z, 1.2, 0.06, 0.09, 'Y'); g.use(GL.lobby); slab(g, B, w - 2.1, low + 0.1, w - 0.4, low + 1.75, 0, 0.02); g.use(STEEL); slab(g, B, w - 1.28, low + 0.1, w - 1.22, low + 1.75, 0.02, 0.05);
  // band over the way in, granite kerb with a steel and glass guard on three sides
  g.use(STONE); slab(g, F, 0, top, w, P, -0.25, 0); transitBand(g, F, w / 2 - 1.62, top + 0.06, 0.58, 0.05); const y1 = P + 0.2, k = 0.17;
  g.use(TREAD); g.box(a - k / 2, P + 0.1, (s + n - 0.25) / 2, k, 0.2, s - n + 0.25, 'Y'); g.box(b + k / 2, P + 0.1, (s + n - 0.25) / 2, k, 0.2, s - n + 0.25, 'Y'); g.box((a + b) / 2, P + 0.1, n - 0.125 - 0.04, w + 2 * k, 0.2, 0.33, 'Y');
  rail(g, [[a - k / 2, y1, s - 0.06], [a - k / 2, y1, n - 0.16], [b + k / 2, y1, n - 0.16], [b + k / 2, y1, s - 0.06]], 0.95, { every: 1.3, r: 0.026, glass: GL.rail, metal: STEEL });
  const m = X(331.35); for (const x of [a + 0.09, m, b - 0.09]) { const end = z0 - run * N; g.use(STEEL); g.tube([[x, P + 0.93, s + 0.1], [x, P + 0.93, z0], [x, low + 0.93, end], [x, low + 0.93, end - 0.35]], 0.022, 7); g.use(LINE); g.tube([[x, P + 0.93, s + 0.12], [x, P + 0.93, s - 0.2]], 0.026, 7); if (x !== m) continue; g.use(STEEL); g.box(x, P + 0.52, s + 0.02, 0.07, 1.04, 0.1, 'y'); for (const i of [5, 11, N]) { const z = z0 - run * i + 0.12, y = P - rise * i; g.box(x, y + 0.44, z, 0.045, 0.95, 0.045, 'yY'); } }
  g.use(LINE); flat(s + 0.11, s + 0.05, P + 0.006); g.use(MAT); flat(s + 1.25, s + 0.14, P + 0.005);
}
/** Sign of the subway at the kerb. */
function subwayPole(g: Geo, hi: boolean, x: number, z: number): void {
  g.use(STEEL); g.cylinder([x, 0.15, z], [x, 3.55, z], 0.045, 0.045, hi ? 10 : 4, 'top'); g.use(TTC); g.box(x, 3.02, z, 0.12, 0.62, 0.86); g.use(BLACK); g.box(x, 2.52, z, 0.11, 0.34, 0.86); if (!hi) return;
  for (const f of [Face.from(x + 0.06, z + 0.43, x + 0.06, z - 0.43), Face.from(x - 0.06, z - 0.43, x - 0.06, z + 0.43)]) { print(g, f, 'TTC', 0.43, 2.9, 0.27, INK.white, 0.004, 0.02); print(g, f, 'TMU', 0.43, 2.44, 0.17, INK.white, 0.0, 0.02, 'sans'); }
}

// ---- pots, benches, parasols, chairs ---------------------------------------------------------------------------------------------------
/** Round crown of leaf cards that point outwards. */
function crown(g: Geo, x: number, y: number, z: number, r: number, n: number): void {
  const [cw, ch] = cellSize('boxwood'), [u0, v0, u1, v1] = cellUV('boxwood'), k = r / ch; g.use(LEAF);
  for (let i = 0; i < n; i++) {
    const h = 1 - (2 * (i + 0.5)) / n, a = i * 2.39996, c = Math.sqrt(1 - h * h), d: V3 = [c * Math.cos(a), h * 0.92, c * Math.sin(a)], s = v3.norm(v3.cross(d, [Math.cos(i * 1.7), Math.sin(i * 2.3), Math.sin(i * 1.1)])), w = cw * k * 1.05, at = (t: number, e: number): V3 => [x + d[0] * t + s[0] * e, y + d[1] * t + s[1] * e, z + d[2] * t + s[2] * e];
    const q = ([[r * 0.08, -w, u0, v1], [r * 0.08, w, u1, v1], [r, w, u1, v0], [r, -w, u0, v0]] as const).map(([t, e, u, v]) => { const p = at(t, e / 2); return g.v(p, v3.norm([p[0] - x, p[1] - y + 0.15 * r, p[2] - z]), u, v); }); g.tri(q[0]!, q[1]!, q[2]!); g.tri(q[0]!, q[2]!, q[3]!);
  }
}
function pots(g: Geo, hi: boolean): void {
  POTS.forEach(([wx, wz], i) => {
    const x = X(wx), z = Z(wz), top = 2.32 + 0.16 * Math.sin(i * 2.1), r = 0.56 + 0.05 * Math.cos(i * 3.3); g.use(POT_RED); g.lathe(x, z, hi ? [[0.36, PAVE], [0.38, 0.17], [0.52, 0.86], [0.59, 0.87], [0.6, 0.89], [0.6, 1.09], [0.58, 1.11], [0.53, 1.11], [0.52, 1.0]] : [[0.38, PAVE], [0.58, 1.11], [0.3, 1.11]], hi ? 20 : 6);
    if (hi) { g.use(SOIL); g.disc([x, POT.soil, z], [0, 1, 0], 0.525, 16); } g.use(BARK); g.cylinder([x, 1, z], [x + 0.03, top - 0.2, z], 0.03, 0.022, hi ? 7 : 3, false); crown(g, x, top, z, r, hi ? 40 : 7);
  });
}
function benches(g: Geo, hi: boolean): void {
  for (const [wx, wz] of BENCHES) { const x = X(wx), z = Z(wz), y = PAVE + SEAT_H; if (!hi) { g.use(PALE); g.box(x, (PAVE + y) / 2, z, 0.6, SEAT_H, 2.2, 'y'); continue; } g.use(L.frameDark); for (const o of [-0.8, 0.8]) g.box(x, PAVE + 0.05, z + o, 0.42, 0.1, 0.24, 'yY'); g.use(PALE); g.bevelBox(x, (PAVE + 0.1 + y) / 2, z, 0.6, SEAT_H - 0.1, 2.2, 0.03); }
}

// ---- in front of the stage ---------------------------------------------------------------------------------------------------------------
const FENCE = { x: 366.7, z0: -956.9, z1: -933.2 }, PLINTH = { x: 365.2, z: -952.7, l: 3.4, w: 1.0 }, CRATE_AT = [372.2, -953.7, 378.26, -951.26] as const, HOARD = [358.2, -976.5, 378, -961.2] as const;
function barriers(g: Geo, hi: boolean): void {
  const f = Face.from(X(FENCE.x), Z(FENCE.z0), X(FENCE.x), Z(FENCE.z1)), n = 10, w = f.len / n, H = PAVE + 1.12; if (!hi) { g.use(NAVY); const q = [f.p(0, 0.3), f.p(f.len, 0.3), f.p(f.len, H), f.p(0, H)] as const; g.quad2(...q); return; }
  const blob = (u: number, v: number, r: number, k: number, a: number): V2[] => Array.from({ length: k }, (_, i) => { const t = a + (i / k) * TAU, q = r * (k === 8 && i % 2 ? 0.42 : 1); return [u + Math.cos(t) * q, v + Math.sin(t) * q * 0.9]; });
  for (let i = 0; i < n; i++) {
    const u0 = i * w + 0.03, u1 = (i + 1) * w - 0.03, mid = (u0 + u1) / 2, lo = PAVE + 0.14; g.use(MESH); g.quad(f.p(u1, lo, -0.014), f.p(u0, lo, -0.014), f.p(u0, H, -0.014), f.p(u1, H, -0.014)); g.use(i % 2 ? MESH : NAVY); g.quad(f.p(u0, lo, 0.014), f.p(u1, lo, 0.014), f.p(u1, H - 0.03, 0.014), f.p(u0, H - 0.03, 0.014));
    g.use(L.frameDark); for (const u of [u0, u1]) beam(g, f.p(u, PAVE, 0), f.p(u, H, 0), 0.04, 0.04, [f.nx, 0, f.nz], false); beam(g, f.p(u0, H, 0), f.p(u1, H, 0), 0.04, 0.04); beam(g, f.p(u0, lo, 0), f.p(u1, lo, 0), 0.03, 0.03, [0, 1, 0], false); for (const u of [u0 + 0.35, u1 - 0.35]) beam(g, f.p(u, PAVE + 0.012, -0.3), f.p(u, PAVE + 0.012, 0.3), 0.06, 0.02);
    if (i % 2) { print(g, f, 'sankofa', mid, lo + 0.5, 0.25, WHITE, 0.02, 0.035); print(g, f, 'square', mid, lo + 0.17, 0.25, WHITE, 0.02, 0.035); continue; }
    g.use(HUES[0]!); sheet(g, f, blob(u0 + 0.36, lo + 0.34, 0.31, 14, 0.2), [], 0.018); g.use(HUES[3]!); sheet(g, f, blob(u1 - 0.36, lo + 0.62, 0.3, 8, 0.3), [], 0.018); g.use(HUES[1]!); sheet(g, f, blob(mid - 0.25, lo + 0.68, 0.17, 12, 0), [], 0.018); g.use(WHITE); for (const [du, dv, a] of [[-0.1, 0.22, 0.4], [0.18, 0.5, 1.1], [0.42, 0.2, 0.1], [-0.62, 0.72, 0.8]] as const) sheet(g, f, blob(mid + du, lo + dv, 0.062, 4, a), [], 0.022);
  }
}
function plinth(g: Geo, hi: boolean): void {
  const x = X(PLINTH.x), z = Z(PLINTH.z), r = PLINTH.w / 2, h = PLINTH.l / 2 - r, ring: number[] = [], out: number[] = [], n = hi ? 10 : 3; for (const [c, a] of [[h, 0], [-h, Math.PI]] as const) for (let i = 0; i <= n; i++) { const t = a + (i / n) * Math.PI, C = Math.cos(t), S = Math.sin(t); ring.push(x + C * r, z + c + S * r); out.push(x + C * (r + 0.05), z + c + S * (r + 0.05)); }
  g.use(BLACK); g.extrude(ccw(ring), 0.24, 1.32); g.extrude(ccw(out), 0.15, 0.26); if (!hi) return; const f = Face.from(x - r, z - h, x - r, z + h), b = Face.from(x + r, z + h, x + r, z - h); for (const q of [f, b]) { letters(g, q, 'black', 'sankofa', h, 0.78, 0.36, { center: true, d: 0.002, depth: 0.016, face: INK.white, side: INK.white, tol: 0.03 }); letters(g, q, 'black', 'square', h, 0.4, 0.36, { center: true, d: 0.002, depth: 0.016, face: INK.white, side: INK.white, tol: 0.03 }); }
}
/** Store of the events team: a white twenty-foot container. */
function crate(g: Geo, hi: boolean): void {
  const [x0, z0, x1, z1] = CRATE_AT, a = X(x0), b = X(x1), c = Z(z0), d = Z(z1), H = 2.72; g.use(CRATE); if (!hi) { g.box((a + b) / 2, (0.15 + H) / 2, (c + d) / 2, b - a, H - 0.15, d - c, 'y'); return; }
  g.box((a + b) / 2, (0.24 + H) / 2, (c + d) / 2, b - a - 0.09, H - 0.28, d - c - 0.09); for (const x of [a + 0.06, b - 0.06]) for (const z of [c + 0.06, d - 0.06]) g.box(x, (0.15 + H) / 2, z, 0.14, H - 0.15, 0.14, 'y'); for (const z of [c + 0.05, d - 0.05]) for (const y of [0.26, H - 0.07]) g.box((a + b) / 2, y, z, b - a, 0.14, 0.11); for (const x of [a + 0.05, b - 0.05]) for (const y of [0.26, H - 0.07]) g.box(x, y, (c + d) / 2, 0.11, 0.14, d - c);
  for (const f of [Face.from(a, d, b, d), Face.from(b, c, a, c)]) for (let i = 0; i < 20; i++) { const u = 0.28 + i * ((f.len - 0.56) / 19.5); slab(g, f, u, 0.33, u + 0.15, H - 0.14, -0.05, -0.012, 'tb'); } const w = Face.from(a, c, a, d); g.use(STEEL); for (const u of [0.45, 0.85, 1.6, 2.0]) { beam(g, w.p(u, 0.3, 0.01), w.p(u, H - 0.1, 0.01), 0.035, 0.035, [w.nx, 0, w.nz], false); g.box(w.p(u, 0, 0)[0], 1.25, w.p(u, 0, 0)[2] + 0.1, 0.05, 0.05, 0.24); } g.use(L.frameDark); slab(g, w, 1.21, 0.33, 1.23, H - 0.14, -0.05, -0.04);
}
/** Hoarding of painted boards: big leaves on both sides, ballast behind it. */
function hoarding(g: Geo, hi: boolean): void {
  const [x0, z0, x1, z1] = HOARD, F = Face.from(X(x0), Z(z0), X(x1), Z(z1)), n = 10, w = F.len / n, H = PAVE + 2.44, R = rng(31);
  if (!hi) { WALL.forEach((m, i) => { g.use(m); g.quad2(F.p((F.len * i) / 3, PAVE), F.p((F.len * (i + 1)) / 3, PAVE), F.p((F.len * (i + 1)) / 3, H), F.p((F.len * i) / 3, H)); }); return; }
  const leaf: V2[] = [[0, -0.5], [0.2, -0.24], [0.27, 0.02], [0.17, 0.3], [0, 0.5], [-0.17, 0.3], [-0.27, 0.02], [-0.2, -0.24]], side = (f: Face, from: number) => { for (let i = 0; i < n; i++) { const u0 = i * w, col = WALL[(i + from) % 3]!; g.use(col); g.quad(f.p(u0, PAVE + 0.04, 0.03), f.p(u0 + w, PAVE + 0.04, 0.03), f.p(u0 + w, H, 0.03), f.p(u0, H, 0.03));
    for (let c = 0; c < 6; c++) { const cu = u0 + ((c % 3) + 0.5 + (R() - 0.5) * 0.16) * (w / 3), cv = PAVE + 0.66 + Math.floor(c / 3) * 1.17 + (R() - 0.5) * 0.12, a = R() * TAU, k = 0.92 + R() * 0.22, m = Math.floor(R() * 6), T = ([p, q]: V2): V2 => [cu + (p * Math.cos(a) - q * Math.sin(a)) * k * 0.88, cv + (p * Math.sin(a) + q * Math.cos(a)) * k]; g.use(FOLIAGE[m]!); sheet(g, f, leaf.map(T), [], 0.034); g.use(FOLIAGE[(m + 1 + Math.floor(R() * 4)) % 6]!); sheet(g, f, ([[-0.012, -0.42], [0.012, -0.42], [0.012, 0.4], [-0.012, 0.4]] as V2[]).map(T), [], 0.039); for (const s of [-1, 1]) for (const v of [-0.16, 0.08]) sheet(g, f, (s > 0 ? [[0.01, v], [0.19, v + 0.13], [0.185, v + 0.155], [0.01, v + 0.03]] : [[-0.01, v + 0.03], [-0.185, v + 0.155], [-0.19, v + 0.13], [-0.01, v]] as V2[]).map((p) => T(p as V2)), [], 0.039); } } };
  const back = F.back(0); side(F, 0); side(back, 1); g.use(L.panelGrey); slab(g, F, 0, PAVE + 0.03, F.len, H + 0.02, -0.02, 0.02, 'b');
  for (let i = 0; i <= n; i++) { const u = Math.min(F.len - 0.05, Math.max(0.05, i * w)); g.use(L.frameWhite); slab(g, F, u - 0.045, PAVE, u + 0.045, H + 0.05, -0.05, 0.05, 'b'); if (i % 2 === 0) { beam(g, F.p(u, PAVE + 1.7, 0.05), F.p(u, PAVE + 0.3, 0.75), 0.05, 0.05, [0, 1, 0], false); g.use(M.concrete); slab(g, F, Math.max(0, u - 0.4), PAVE, Math.min(F.len, u + 0.4), PAVE + 0.34, 0.55, 0.98, 'b'); } }
}

// ---- kiosk, columns, poles -------------------------------------------------------------------------------------------------------------------
/** Ticket kiosk like a folded box: leaning red walls under a pale creased roof. */
const KIOSK_AT = [321.1, -930.1, 325.0, -928.3] as const;
function kiosk(g: Geo, hi: boolean): void {
  const [x0, z0, x1, z1] = KIOSK_AT, B: V2[] = [[X(x0), Z(z0)], [X(x0), Z(z1)], [X(x1), Z(z1)], [X(x1), Z(z0)]], T: V2[] = [[X(x0) - 0.45, Z(z0) - 0.55], [X(x0) - 0.35, Z(z1) + 0.25], [X(x1) + 0.3, Z(z1) + 0.2], [X(x1) + 0.5, Z(z0) - 0.4]], y0 = PAVE, y1 = 2.5, at = (i: number, u: number, t: number, d = 0): V3 => { const j = (i + 1) % 4, bx = lerp(B[i]![0], B[j]![0], u), bz = lerp(B[i]![1], B[j]![1], u), tx = lerp(T[i]![0], T[j]![0], u), tz = lerp(T[i]![1], T[j]![1], u), dx = B[j]![0] - B[i]![0], dz = B[j]![1] - B[i]![1], l = Math.hypot(dx, dz); return [lerp(bx, tx, t) + (-dz / l) * d, lerp(y0, y1, t), lerp(bz, tz, t) + (dx / l) * d]; };
  for (let i = 0; i < 4; i++) { /* the walls lean and twist a little: in small pieces, so that window and bars lie on the wall and not half behind it */ const p = (u0: number, u1: number, t0: number, t1: number, d = 0) => { const n = hi ? Math.ceil((u1 - u0) / 0.11) : 1, m = hi ? Math.ceil((t1 - t0) / 0.11) : 1; for (let a = 0; a < n; a++) for (let b = 0; b < m; b++) { const ua = lerp(u0, u1, a / n), ub = lerp(u0, u1, (a + 1) / n), ta = lerp(t0, t1, b / m), tb = lerp(t0, t1, (b + 1) / m); g.quad(at(i, ua, ta, d), at(i, ub, ta, d), at(i, ub, tb, d), at(i, ua, tb, d)); } }; g.use(BLACK); p(0, 1, 0, 0.07, 0.01); g.use(KIOSK); p(0, 1, 0.0, 1); if (!hi) continue; g.use(BLACK); const n = i % 2 ? 4 : 2; for (let k = 1; k < n; k++) p(k / n - 0.004, k / n + 0.004, 0.07, 1, 0.006); if (i === 3 || i === 0) { g.use(GL.lobby); p(i ? 0.29 : 0.2, i ? 0.71 : 0.8, 0.4, 0.84, 0.02); g.use(L.alu); p(i ? 0.27 : 0.18, i ? 0.73 : 0.82, 0.37, 0.4, 0.05); p(i ? 0.27 : 0.18, i ? 0.73 : 0.82, 0.84, 0.87, 0.03); p(0.495, 0.505, 0.4, 0.84, 0.025); } }
  // roof: a wide creased sheet with a thin edge
  const O = T.map(([x, z], i): V2 => [x + [-0.6, -0.5, 0.45, 0.5][i]!, z + [-0.75, 0.3, 0.3, -0.6][i]!]), E = [2.62, 2.78, 2.56, 2.46], r0: V3 = [lerp(O[0]![0], O[3]![0], 0.32), 3.3, lerp(O[0]![1], O[1]![1], 0.55)], r1: V3 = [lerp(O[0]![0], O[3]![0], 0.78), 3.0, lerp(O[3]![1], O[2]![1], 0.6)], c = (i: number, dy = 0): V3 => [O[i]![0], E[i]! + dy, O[i]![1]]; g.use(CREAM);
  g.face3(c(0), c(1), r0); g.face3(c(1), c(2), r0); g.face3(c(2), r1, r0); g.face3(c(2), c(3), r1); g.face3(c(3), c(0), r1); g.face3(c(0), r0, r1); for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; g.quad(c(i, -0.14), c(j, -0.14), c(j), c(i)); } g.quad(c(3, -0.14), c(2, -0.14), c(1, -0.14), c(0, -0.14));
}
/** Printed sleeve round the foot of a column: bands of colour that climb round it. */
export function sleeve(g: Geo, hi: boolean, x: number, z: number, r: number, y0: number, y1: number, seed: number): void {
  const k = 5, per = hi ? 4 : 1, rows = hi ? 5 : 1, turn = 1.9 * (seed % 2 ? 1 : -1), R = r + 0.012, P = (i: number, j: number): V3 => { const a = -((i / (k * per)) * TAU + seed * 1.3 + (turn * j) / rows + 0.35 * Math.sin((j / rows) * 5 + seed)); return [x + Math.cos(a) * R, lerp(y0, y1, j / rows), z + Math.sin(a) * R]; }; const c = (i: number, j: number): V3 => { const p = P(i, j); return v3.norm([p[0] - x, 0, p[2] - z]); };
  for (let b = 0; b < k; b++) { g.use(HUES[(b * 2 + seed) % 5]!); for (let i = b * per; i < (b + 1) * per; i++) for (let j = 0; j < rows; j++) { const q = ([[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]] as const).map(([m, n]) => g.v(P(m, n), c(m, n), m * 0.2, n * 0.5)); g.tri(q[0]!, q[1]!, q[2]!); g.tri(q[0]!, q[2]!, q[3]!); } }
}
/** Black pole with five round signs that spell the street's name, letter by letter, from top to bottom. */
function yongePole(g: Geo, hi: boolean, wx: number, wz: number, yaw: number): void {
  const x = X(wx), z = Z(wz), H = 5.35, s = Math.sin(yaw), c = Math.cos(yaw); g.use(L.frameDark); g.cylinder([x, 0.15, z], [x, H, z], 0.075, 0.06, hi ? 10 : 4, 'top'); if (hi) g.lathe(x, z, [[0.17, 0.15], [0.17, 0.22], [0.1, 0.42], [0.075, 0.44]], 12);
  [...'Yonge'].forEach((t, i) => { const y = 4.92 - i * 0.62, f = new Face([x - s * 0.11 - c * 0.36, y, z - c * 0.11 + s * 0.36], c, -s, 0.72); for (const q of [f, f.back(-0.22)]) { g.use(DISC); if (!hi) { sheet(g, q, circle(0.36, 0, 0.29, 6), [], 0); continue; } boss(g, q, circle(0.36, 0, 0.29, 18), -0.05, 0); print(g, q, t, 0.36, t === 'g' ? -0.02 : -0.11, 0.24, INK.white, 0.005, 0.03, 'geo'); } });
}

/** Everything of this file. */
export function things(g: Geo, hi: boolean): void {
  stair(g, hi); subwayPole(g, hi, X(328.6), Z(-982.5)); pots(g, hi); benches(g, hi);
  barriers(g, hi); plinth(g, hi); crate(g, hi); hoarding(g, hi); kiosk(g, hi); for (const [x, z, a] of [[284.6, -997.4, 0], [296.4, -1008.6, 90], [314.4, -1000.6, 0], [313.4, -984.6, 90]] as const) yongePole(g, hi, x, z, a * D2R);
}
/** World outlines nobody walks through, and the opening of the stair. */
export const THINGS_SOLID: number[][] = (() => {
  const ring = (x: number, z: number, r: number) => Array.from({ length: 8 }, (_, i) => [x + Math.cos((-i / 8) * TAU) * r, z + Math.sin((-i / 8) * TAU) * r]).flat(), box = (x0: number, z0: number, x1: number, z1: number) => [x0, z0, x0, z1, x1, z1, x1, z0], [hx0, hz0, hx1, hz1] = HOARD, l = Math.hypot(hx1 - hx0, hz1 - hz0), nx = -(hz1 - hz0) / l, nz = (hx1 - hx0) / l;
  return [box(STAIR.x0 - 0.2, STAIR.zN - 0.35, STAIR.x1 + 0.2, STAIR.zS), ring(328.6, -982.5, 0.3), box(FENCE.x - 0.3, FENCE.z0, FENCE.x + 0.3, FENCE.z1), box(PLINTH.x - 0.6, PLINTH.z - 1.75, PLINTH.x + 0.6, PLINTH.z + 1.75), box(...CRATE_AT),
    ccw([hx0 - nx * 0.1, hz0 - nz * 0.1, hx1 - nx * 0.1, hz1 - nz * 0.1, hx1 + nx, hz1 + nz, hx0 + nx, hz0 + nz]), box(KIOSK_AT[0] - 0.4, KIOSK_AT[1] - 0.5, KIOSK_AT[2] + 0.4, KIOSK_AT[3] + 0.2), ...[[284.6, -997.4], [296.4, -1008.6], [314.4, -1000.6], [313.4, -984.6]].map(([x, z]) => ring(x!, z!, 0.2))];
})();
export const STAIR_PIT: number[] = [STAIR.x0, STAIR.zN, STAIR.x0, STAIR.zS, STAIR.x1, STAIR.zS, STAIR.x1, STAIR.zN];
