/**
 * The lanes of the Distillery District: old paving bricks from wall to wall, the clock, strings of lamps over Trinity Street, the sign at Cherry Street, barrels and benches, and the art that people come to be photographed with:
 * "Still Dancing" by Dennis Oppenheim, "I.T." by Michael Christian, the heart, LOVE with its padlocks, the sign of peace. Places from the map; sizes from what is written about them, shapes in our own simple words.
 */
import { Geo, type V2, type V3 } from '../../core/geo.ts';
import { defineMaterial, Emit } from '../../core/materials.ts';
import { cube, EK, from, near, sign, small, threefold } from './east-kit.ts';
import { beam, circle, clean, Face, lookFrom, sheet, slab, TAU } from './kit.ts';
import { letters } from './letters.ts';
import { GL, L } from './mats.ts';
import type { LandmarkDef, Piece, PropLight } from './types.ts';

const X = -2555, Z = 4475, at = from(X, Z), P = (x: number, z: number): V2 => at(x, z) as V2;
const COPPER = defineMaterial('east.copper', { color: [0.52, 0.27, 0.15], rough: 0.38, metal: 0.75 }), STEEL = defineMaterial('east.steel', { color: [0.5, 0.51, 0.52], rough: 0.4, metal: 0.7 }), HEART = defineMaterial('east.heart', { color: [0.6, 0.03, 0.035], rough: 0.35 }), LOCKS = defineMaterial('east.padlocks', { color: [0.42, 0.34, 0.2], rough: 0.45, metal: 0.5, tex: 'pavers_granite', texSize: 0.5 }), EYE = defineMaterial('east.eye', { color: [0.7, 0.05, 0.03], rough: 0.3, emissive: [1, 0.06, 0.03], emit: 5, channel: Emit.Always, noSnow: true });
const tube = (g: Geo, hi: boolean, n: number, r: number, f: (t: number) => V3): void => { const m = hi ? n : Math.max(5, n >> 1); g.tube(Array.from({ length: m + 1 }, (_, i) => f(i / m)), r, hi && r > 0.05 ? 5 : 3, false); };

/** Bricks over all the lanes; they run on below the houses. */
const LANES = [
  [-2566, 4418.9, -2566, 4462, -2574, 4462, -2574, 4497, -2584, 4532.2, -2552.5, 4542.6, -2521.6, 4542.6, -2483, 4543.4, -2483, 4541.6, -2450.6, 4541.6, -2450.6, 4511, -2388, 4511, -2388, 4470, -2362, 4470, -2362, 4456, -2483, 4456, -2483, 4443, -2546, 4443, -2546, 4418.9],
  [-2749.6, 4426.6, -2749.9, 4453.9, -2732.2, 4453.7, -2705.3, 4462.4, -2661.3, 4475.6, -2622.2, 4487.3, -2595, 4496.4, -2574, 4497, -2574, 4483, -2590, 4483, -2590, 4461, -2599.6, 4456.3, -2664.8, 4458.2, -2664.8, 4460.4, -2747, 4426.8],
].map((r) => at(...r));

function clock(g: Geo, hi: boolean): void {
  const [x, z] = P(-2565.7, 4501.4); g.use(EK.black); for (const [r, a, b] of [[0.36, 0.12, 0.5], [0.27, 0.5, 0.95]] as const) g.box(x, (a + b) / 2, z, r * 2, b - a, r * 2, 'y'); g.cylinder([x, 0.95, z], [x, 3.5, z], 0.13, 0.09, hi ? 8 : 4, false); g.box(x, 4.08, z, 1.06, 1.16, 1.06); const e = Face.from(x - 0.62, z + 0.62, x + 0.62, z + 0.62); cube(g, e, 0, 4.66, 1.24, 4.76, -1.24, 0, EK.black); g.lathe(x, z, [[0.6, 4.76], [0.2, 5.12], [0.07, 5.2], [0.07, 5.5], [0.001, 5.6]], 4); if (!hi) return;
  for (let i = 0; i < 4; i++) { const a = (i * TAU) / 4, f = new Face([x + Math.sin(a) * 0.535 - Math.cos(a) * 0.5, 0, z + Math.cos(a) * 0.535 + Math.sin(a) * 0.5], Math.cos(a), -Math.sin(a), 1), q = small(g), ray = (t: number, r0: number, r1: number, w: number, d: number): void => { const s = Math.sin(t), c = Math.cos(t), p = (r: number, o: number): V3 => f.p(0.5 + s * r + c * o, 4.08 + c * r - s * o, d); q.quad(p(r0, -w), p(r0, w), p(r1, w), p(r1, -w)); }; q.use(L.letterWhite); sheet(q, f, circle(0.5, 4.08, 0.44, 16), [], 0.012); q.use(EK.black); for (let k = 0; k < 12; k++) ray((k * TAU) / 12, 0.33, 0.41, k % 3 ? 0.012 : 0.024, 0.018); ray((10.17 * TAU) / 12, -0.05, 0.23, 0.022, 0.022); ray((2 * TAU) / 12, -0.06, 0.35, 0.015, 0.026); }
}
/** A still of copper, as high as the house beside it, whose pipes have begun to dance. */
function dancing(g: Geo, hi: boolean): void {
  const [x, z] = P(-2561.2, 4525.1); g.use(STEEL); g.cylinder([x, 0.1, z], [x, 0.32, z], 2.4, 2.4, hi ? 20 : 8, 'top'); g.use(COPPER); g.lathe(x, z, [[1.5, 0.32], [1.62, 0.6], [1.62, 4.6], [1.45, 5.3], [0.8, 6.3], [0.42, 7.2], [0.36, 10.6], [0.5, 10.9], [0.5, 11.3], [0.02, 11.65]], hi ? 18 : 7); g.use(STEEL); for (const y of [1.1, 3.9]) g.cylinder([x, y, z], [x, y + 0.16, z], 1.68, 1.68, hi ? 18 : 7, false);
  const loop = (a: number, s: number, m: number, r: number): void => { g.use(m); tube(g, hi, 22, r, (t) => { const R = 0.05 + 7.2 * Math.pow(t, 1.25) + Math.sin(t * TAU * 1.5) * 0.7 * Math.min(1, t * 6), w = a + s * t * 3.6; return [x + Math.sin(w) * R, 0.02 + (10.2 + 2.2 * Math.sin(t * TAU)) * (1 - t * t), z + Math.cos(w) * R]; }); }; loop(0.4, 1, STEEL, 0.19); loop(2.5, 1, COPPER, 0.19); loop(4.6, -1, STEEL, 0.19);
}
/** A globe of black mesh on three thin legs with knees; one red eye. */
function visitor(g: Geo, hi: boolean): void {
  const [x, z] = P(-2646.1, 4466.3), R = 1.55, Y = 10.5; g.use(EK.black); for (let i = 0; i < (hi ? 4 : 2); i++) { const a = (i * Math.PI) / (hi ? 4 : 2); tube(g, hi, 14, 0.045, (t) => [x + Math.sin(t * TAU) * R * Math.cos(a), Y + Math.cos(t * TAU) * R, z + Math.sin(t * TAU) * R * Math.sin(a)]); } for (const h of hi ? [-0.62, -0.2, 0.25, 0.66] : [0]) tube(g, hi, 14, 0.045, (t) => [x + Math.cos(t * TAU) * R * Math.sqrt(1 - h * h), Y + h * R, z + Math.sin(t * TAU) * R * Math.sqrt(1 - h * h)]);
  for (let i = 0; i < 3; i++) { const a = 0.5 + (i * TAU) / 3, q = (r: number, y: number): V3 => [x + Math.sin(a) * r, y, z + Math.cos(a) * r], J: V3[] = [q(0.7, Y - 1.35), q(3.3, 7.4), q(2.1, 3.4), q(3.9, 0.15)]; g.use(EK.black); for (let k = 0; k < 3; k++) { g.cylinder(J[k]!, J[k + 1]!, 0.17 - k * 0.035, 0.11 - k * 0.02, hi ? 7 : 3, false); if (hi && k) g.ellipsoid(J[k]!, [0.24, 0.24, 0.24], 7, 5); } g.box(J[3]![0], 0.16, J[3]![2], 0.55, 0.12, 0.55, 'y'); }
  g.use(EYE); g.ellipsoid([x - 0.55, Y, z + 1.25], [0.36, 0.36, 0.3], hi ? 10 : 5, hi ? 7 : 4);
}
function signs(g: Geo, hi: boolean): void {
  // LOVE: frames filled with the padlocks of visitors, open from both sides
  { const [x, z] = P(-2525.6, 4462.4), f = Face.from(x - 3.6, z + 0.2, x + 3.6, z + 0.2), t = 0.22; cube(g, f, 0, 0.1, 7.2, 0.4, -0.55, 0.12, EK.oak, 'b'); const q = new Geo(); if (hi) letters(q, f, 'black', 'LOVE', 3.05, 0.4, 1.9, { center: true, depth: t, d: -0.1 - t, face: LOCKS, side: STEEL, tol: 0.03 }); else { q.use(LOCKS); slab(q, f, 0.35, 0.4, 5.75, 2.3, -0.1 - t, -0.1); }
    const h = heart(1.6, hi ? 14 : 8).map(([u, v]): V2 => [6.45 + u * 0.72, 1.12 + v * 0.72]), d = -0.1; q.use(HEART); sheet(q, f, h, [], d); for (let i = 0; i < h.length; i++) { const a = h[i]!, b = h[(i + 1) % h.length]!; q.quad(f.p(b[0], b[1], d - t), f.p(a[0], a[1], d - t), f.p(a[0], a[1], d), f.p(b[0], b[1], d)); } backs(q, f, d, t); g.append(q); }
  // the red heart at Parliament Street, open so that two people can stand in it
  { const [x, z] = P(-2739.6, 4446.8), H = heart(4.3, hi ? 22 : 12), y = 0.42; g.use(HEART); for (const d of [-0.45, 0.45]) g.tube([...H, H[0]!, H[1]!].map(([u, v]): V3 => [x + u * 0.8 + d * 0.6, y + v + 1.72, z - u * 0.6 + d * 0.8]), 0.09, hi ? 4 : 3, false); if (hi) for (let i = 0; i < 22; i += 2) { const [u, v] = H[i]!; beam(g, [x + u * 0.8 - 0.27, y + v + 1.72, z - u * 0.6 - 0.36], [x + u * 0.8 + 0.27, y + v + 1.72, z - u * 0.6 + 0.36], 0.07); } g.use(EK.iron); g.box(x, 0.2, z, 1.5, 0.2, 1.5, 'y'); }
  // peace in steel
  { const [x, z] = P(-2607.3, 4484.2), R = 1.35, Y = 2.15; g.use(STEEL); tube(g, hi, 24, 0.11, (t) => [x + Math.sin(t * TAU) * R * 0.95, Y + Math.cos(t * TAU) * R, z + Math.sin(t * TAU) * R * 0.31]); for (const t of [0, Math.PI, 2.36, 3.93]) beam(g, [x, Y, z], [x + Math.sin(t) * R * 0.95, Y + Math.cos(t) * R, z + Math.sin(t) * R * 0.31], 0.13); g.box(x, 0.45, z, 1.1, 0.7, 0.7, 'y'); }
  // a millstone from the first mill of 1832 on its pedestal
  { const [x, z] = P(-2561.1, 4469.6); g.use(EK.ashlar); g.box(x, 0.42, z, 0.95, 0.64, 0.95, 'y'); g.use(EK.stone); g.cylinder([x, 0.74, z], [x, 1.02, z], 0.72, 0.72, hi ? 18 : 7, 'top'); g.use(EK.black); g.cylinder([x, 1.0, z], [x, 1.026, z], 0.12, 0.12, 8, 'top'); }
  // name of the district over the lane at Cherry Street
  { const f = Face.from(...(at(-2362, 4467.5, -2362, 4459) as [number, number, number, number])), w = f.len; for (const u of [0.15, w - 0.15]) { const p = f.p(u, 0, 0); g.use(EK.black); g.box(p[0], 2.75, p[2], 0.24, 5.3, 0.24, 'y'); g.box(p[0], 0.35, p[2], 0.5, 0.5, 0.5, 'y'); } g.use(EK.black); for (const v of [4.35, 5.25]) cube(g, f, 0.15, v, w - 0.15, v + 0.12, -0.08, 0.08, EK.black); if (hi) for (const s of [f, f.back(0)]) sign(g, hi, s, w / 2, 4.65, 'THE DISTILLERY DISTRICT', 0.38, { face: EK.cream, d: 0, cut: 'sans', track: 0.05 }); else { g.use(EK.black); slab(g, f, 0.6, 4.5, w - 0.6, 5.2, -0.03, 0.03); } }
}
/** Cut-out shapes are closed at the back as well: every triangle of the front again, turned round and moved by the thickness. */
function backs(q: Geo, f: Face, d: number, t: number): void {
  const n = q.idx.length, o = f.p(0, 0, d), v = (i: number): V3 => [q.pos[i * 3]!, q.pos[i * 3 + 1]!, q.pos[i * 3 + 2]!], on = (p: V3): boolean => Math.abs((p[0] - o[0]) * f.nx + (p[2] - o[2]) * f.nz) < 1e-3, back = (p: V3): V3 => [p[0] - f.nx * t, p[1], p[2] - f.nz * t];
  for (let i = 0; i < n; i += 3) { const a = v(q.idx[i]!), b = v(q.idx[i + 1]!), c = v(q.idx[i + 2]!); if (!on(a) || !on(b) || !on(c)) continue; q.use(q.mat[q.idx[i]!]!); q.face3(back(c), back(b), back(a)); }
}
/** Outline of a heart, counter-clockwise from its foot, h high. */
function heart(h: number, n: number): V2[] { return Array.from({ length: n }, (_, i): V2 => { const t = -Math.PI + (i * TAU) / n, s = h / 29; return [16 * Math.sin(t) ** 3 * -s, (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) * s] as V2; }).reverse(); }
/** Warm bulbs on cables from house to house. */
function strings(g: Geo): void {
  for (const [z, y0, y1] of [[4450.4, 6.4, 6.6], [4453.8, 6.7, 6.4], [4457.4, 6.4, 6.6], [4460.6, 6.6, 6.3], [4475.4, 6.9, 7.2], [4479, 7.2, 6.8], [4482.6, 6.8, 7.1]] as const) { const a = P(-2564.7, z), b = P(-2545.2, z + 0.9), n = 10, q = (i: number): V3 => { const t = i / n; return [a[0] + (b[0] - a[0]) * t, y0 + (y1 - y0) * t - 1.1 * 4 * t * (1 - t), a[1] + (b[1] - a[1]) * t]; }; g.use(EK.black); g.tube(Array.from({ length: n + 1 }, (_, i) => q(i)), 0.012, 3, true); for (let i = 1; i < n; i++) { const p = q(i); { g.use(EK.lamp); const c = (a: number): V3 => [p[0] + Math.cos(a) * 0.06, p[1] - 0.02, p[2] - Math.sin(a) * 0.06], A = c(0), B = c(TAU / 3), C = c((TAU * 2) / 3), D: V3 = [p[0], p[1] - 0.17, p[2]]; g.face3(A, B, C); g.face3(B, A, D); g.face3(C, B, D); g.face3(A, C, D); } } }
}
/** A lorry of the forties that will not drive again. */
function lorry(g: Geo): void {
  g.use(EK.rust); g.box(0, 0.78, 0.2, 1.05, 0.22, 4.9); g.box(0, 1.55, -0.55, 1.62, 1.32, 1.25, 'Y'); g.extrude([-0.7, -1.18, -0.7, 0.08, 0.7, 0.08, 0.7, -1.18], 2.21, 2.32); g.box(0, 1.22, -1.85, 0.98, 0.78, 1.42); g.box(0, 1.24, -2.6, 0.72, 0.72, 0.1); g.box(0, 1.12, 1.45, 1.9, 0.16, 2.6); for (const s of [-1, 1]) { g.box(s * 0.93, 1.42, 1.45, 0.05, 0.46, 2.6); g.box(s * 0.76, 0.98, -1.75, 0.42, 0.1, 1.25); g.box(s * 0.7, 0.6, -0.55, 0.36, 0.07, 1.2); } g.box(0, 1.42, 2.73, 1.9, 0.46, 0.05); g.use(GL.dark); g.box(0, 1.9, -1.185, 1.3, 0.44, 0.02); for (const s of [-1, 1]) g.box(s * 0.815, 1.88, -0.55, 0.02, 0.44, 0.72); g.use(EK.black); for (const [z, w] of [[-1.85, 0.2], [1.55, 0.34]] as const) for (const s of [-1, 1]) g.cylinder([s * 0.6, 0.5, z], [s * (0.6 + w), 0.5, z], 0.38, 0.38, 9); g.use(EK.cream); for (const s of [-1, 1]) g.ellipsoid([s * 0.5, 1.42, -2.56], [0.12, 0.12, 0.09], 7, 5);
}
const barrel = (): Geo => { const g = new Geo(); g.use(EK.oak); g.lathe(0, 0, [[0.25, 0], [0.33, 0.27], [0.33, 0.61], [0.25, 0.88]], 9); g.disc([0, 0.88, 0], [0, 1, 0], 0.25, 9); g.use(EK.iron); for (const [y, r] of [[0.08, 0.283], [0.27, 0.338], [0.56, 0.338], [0.755, 0.283]] as const) g.cylinder([0, y, 0], [0, y + 0.045, 0], r, r, 9, false); return clean(g); };
const bench = (): Geo => { const g = new Geo(); g.use(EK.oak); for (const z of [-0.17, 0, 0.17]) g.box(0, 0.45, z, 1.8, 0.05, 0.14); g.use(EK.iron); for (const x of [-0.7, 0.7]) { g.box(x, 0.21, 0, 0.06, 0.42, 0.42, 'y'); } return clean(g); };
const BARRELS: [number, number][] = [[-2564, 4450.6], [-2564, 4451.4], [-2563.4, 4451], [-2467.2, 4468.4], [-2466.4, 4468.4], [-2412, 4468], [-2411.2, 4467.8], [-2490, 4461.4]], BENCHES: [number, number, number][] = [[-2555.4, 4430, 1.57], [-2555.4, 4446.5, 1.57], [-2555.4, 4463, 1.57], [-2555.4, 4487, 1.57], [-2557, 4508, 1.57], [-2532, 4464.6, 0], [-2518.6, 4464.6, 0], [-2495, 4452, 0.4], [-2440, 4465, 0], [-2405, 4465, 0], [-2640, 4470.5, 0.32], [-2690, 4455, 0.32]];
export const distilleryLanes: LandmarkDef = {
  id: 'distillery-lanes', name: 'Distillery District', blurb: 'The largest group of Victorian industrial houses in North America, open to people on foot since 2003. No cars, brick underfoot, and much to photograph.', x: X, z: Z, yaw: 0, clear: [], view: lookFrom(-2556, 4419, -2556, 4500),
  build: () => {
    const m = threefold((g, hi) => { g.use(EK.setts); for (const r of LANES) g.cap(r, 0.158); clock(g, hi); dancing(g, hi); visitor(g, hi); signs(g, hi); if (hi) strings(small(g)); }), lights: PropLight[] = ([[4452, 5.6], [4459, 5.6], [4479, 6]] as const).map(([z, y]) => ({ pos: [0, y, z - Z] as V3, color: [1, 0.78, 0.5], intensity: 16, range: 14 }));
    const truck = new Geo(); lorry(truck); const put = (id: string, g: Geo, l: readonly (readonly [number, number, number])[]): Piece => ({ id: `distillery-${id}`, lods: [g], maxDist: 90, at: l.map(([x, z, a]) => [x - X, 0.158, z - Z, a] as const) });
    return { geo: m.geo, far: m.far, pieces: [...near('distillery-lanes', m.fine, 110), put('barrel', barrel(), BARRELS.map(([x, z]) => [x, z, 0] as const)), put('bench', bench(), BENCHES), put('lorry', clean(truck), [[-2537, 4540.6, 1.75]])], lights, solid: [],
      loose: [[-2565.7, 4501.4, 0.5], [-2561.2, 4525.1, 2.4], [-2739.6, 4446.8, 0.9], [-2607.3, 4484.2, 0.7], [-2561.1, 4469.6, 0.75], ...BARRELS.map(([x, z]) => [x, z, 0.34] as const), ...[0, 1, 2, 3, 4, 5, 6].map((i) => [-2528.9 + i * 1.1, 4462.4, 0.4] as const), ...[0, 1, 2].map((i) => { const a = 0.5 + (i * TAU) / 3; return [-2646.1 + Math.sin(a) * 3.9, 4466.3 + Math.cos(a) * 3.9, 0.35] as const; }), [-2362, 4467.35, 0.3], [-2362, 4459.15, 0.3], [-2539, 4540.4, 1], [-2537, 4540.6, 1], [-2535, 4540.9, 1]] };
  },
};
