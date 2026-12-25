/**
 * The grounds south of the Legislature: the long walk of pale slabs, iron lanterns, angled beds, the two tall guyed flagpoles, and the monuments of the park as plain
 * bronzes on their granite (postures only: no likeness, no names). Hedges, trees, lawns and the drive come from the map.
 */
import { Geo, m4, type V2, type V3 } from '../../core/geo.ts';
import { defineMaterial, Emit, M } from '../../core/materials.ts';
import { egg, limb, melt, type Solid } from '../sdf.ts';
import { flag } from './dress.ts';
import { TAU, beam, clean, lookFrom, ringRect, skirt, sweep } from './kit.ts';
import { L } from './mats.ts';
import { POLES, QUEENS_BEDS, WALK, WALK_HALF } from './queens-park-plan.ts';
import type { LandmarkDef, PropLight } from './types.ts';
import { figure, statue } from './university-avenue.ts';

const OX = -7, OZ = 850, sq = (r: number, x = 0, z = 0): number[] => ringRect(x - r, z - r, x + r, z + r), G = 0.15;
const GREY = defineMaterial('lm.qp.granite', { color: [0.6, 0.59, 0.57], rough: 0.6, tex: 'granite' }), PALE = defineMaterial('lm.qp.stone', { color: [0.74, 0.71, 0.65], rough: 0.8, tex: 'granite' }), PINK = defineMaterial('lm.qp.pavers', { color: [0.62, 0.52, 0.47], rough: 0.85, tex: 'pavers_granite' });
const SLAB = defineMaterial('lm.qp.slab', { color: [0.7, 0.67, 0.61], rough: 0.9, tex: 'concrete' }), JOINT = defineMaterial('lm.qp.joint', { color: [0.36, 0.34, 0.31], rough: 1 });
const IRON = defineMaterial('lm.qp.iron', { color: [0.045, 0.048, 0.05], rough: 0.45, metal: 0.4 }), LAMP = defineMaterial('lm.qp.lamp', { color: [0.8, 0.78, 0.72], rough: 0.35, emissive: [1, 0.84, 0.58], emit: 6, channel: Emit.Night, noSnow: true });

/** Somebody on a throne, looking along +z, 1.8 m tall if they stood up; the seat is 0.5 high. */
const seated: Solid = (x, y, z) => {
  const fold = 0.012 * Math.sin(Math.atan2(x, z - 0.3) * 9) * Math.max(0, 1 - y * 1.6); let d = melt(limb(x, y, z, [-0.1, 0.58, 0], [-0.12, 0.6, 0.42], 0.13, 0.11), limb(x, y, z, [0.1, 0.58, 0], [0.12, 0.6, 0.42], 0.13, 0.11), 0.12);
  d = melt(d, limb(x, y, z * 1.1, [0, 0.52, 0.42], [0, 0.04, 0.5], 0.2 + fold, 0.27 + fold), 0.1); d = melt(d, limb(x, y, z * 1.2, [0, 0.56, -0.04], [0, 1.0, -0.06], 0.18, 0.165), 0.1); d = melt(d, limb(x, y, z, [-0.17, 1.07, -0.05], [0.17, 1.07, -0.05], 0.075, 0.075), 0.1); d = melt(d, limb(x, y, z, [0, 1.08, -0.04], [0, 1.27, -0.02], 0.06, 0.05), 0.05); d = melt(d, egg(x, y, z, 0, 1.35, 0, 0.085, 0.115, 0.1), 0.03); d = melt(d, limb(x, y, z, [0, 1.43, -0.02], [0, 1.49, -0.02], 0.075, 0.085), 0.02);
  for (const s of [-1, 1]) { d = melt(d, limb(x, y, z, [s * 0.21, 1.05, -0.04], [s * 0.3, 0.82, 0.04], 0.07, 0.055), 0.05); d = melt(d, limb(x, y, z, [s * 0.3, 0.82, 0.04], [s * 0.27, 0.79, 0.32], 0.055, 0.04), 0.03); } return Math.max(d, 0.004 - y);
};
const ARMS = { down: [[[0.29, 1.12, -0.03], [0.24, 0.87, 0.12]], [[-0.3, 1.13, 0.05], [-0.12, 1.12, 0.22]]], open: [[[0.34, 1.16, 0.06], [0.44, 1.02, 0.28]], [[-0.28, 1.12, 0], [-0.26, 0.86, 0.08]]], lapel: [[[0.3, 1.13, 0.02], [0.13, 1.24, 0.2]], [[-0.29, 1.12, -0.02], [-0.25, 0.86, 0.1]]], wreath: [[[0.34, 1.55, 0.12], [0.3, 1.86, 0.2]], [[-0.3, 1.14, 0.04], [-0.24, 0.92, 0.2]]] } satisfies Record<string, [V3, V3][]>;

/** A standing figure with closed hands, thick enough for the coarse skin of a bronze seen from the lawn. */
const standing = (arms: [V3, V3][], coat = false, hat = false): Solid => { const f = figure(arms, coat, hat); return (x, y, z) => arms.reduce((d, [e, h]) => melt(melt(d, limb(x, y, z, e, h, 0.06, 0.058), 0.02), egg(x, y, z, h[0], h[1], h[2], 0.066, 0.075, 0.066), 0.02), f(x, y, z)); };

type Ped = (g: Geo, x: number, z: number, hi: boolean) => number;
/** Square pedestal: steps, plinth, die tapering from r0 to r1, cap. */
const block = (mat: number, steps: number, r0: number, r1: number, h: number): Ped => (g, x, z, hi) => {
  let y = 0.05; g.use(GREY); for (let i = 0; i < steps; i++) { g.extrude(sq(r0 + 0.35 + (steps - i) * 0.36, x, z), y, G + (i + 1) * 0.26, { bottom: false }); y = G + (i + 1) * 0.26; }
  g.use(mat); const c = sq(0.001, x, z), q = r0 * 0.12, P: V2[] = hi ? [[r0 + q * 2, y], [r0 + q * 2, y + h * 0.1], [r0 + q, y + h * 0.16], [r0, y + h * 0.18], [r1, y + h * 0.84], [r1 + q * 0.6, y + h * 0.87], [r1 + q * 1.8, y + h * 0.92], [r1 + q * 1.8, y + h * 0.98], [r1 + q, y + h]] : [[r0 + q * 2, y], [r0, y + h * 0.17], [r1, y + h * 0.86], [r1 + q * 1.8, y + h * 0.93], [r1 + q, y + h]];
  sweep(g, c, true, P, 0); g.cap(sq(r1 + q + 0.001, x, z), y + h); return y + h;
};
/** Round pedestal on a round step. */
const drum = (mat: number, r: number, h: number): Ped => (g, x, z, hi) => { const n = hi ? 18 : 8; g.use(GREY); g.lathe(x, z, [[r * 2.1, 0.05], [r * 2.1, 0.42], [r * 2.1, 0.42], [r * 1.4, 0.43]], n); g.use(mat); g.lathe(x, z, [[r * 1.45, 0.42], [r * 1.45, 0.75], [r * 1.05, 0.95], [r, 1.05], [r * 0.94, h - 0.35], [r * 1.2, h - 0.18], [r * 1.2, h], [r * 1.2, h], [0, h]], n); return h; };

/** Foot x, z in the sheet, pedestal, figure, its size, the way it turns, half size of the ring to walk round. */
const BRONZES: { x: number; z: number; ped: Ped; f: Solid; size: number; turn?: number; half: number; seat?: boolean }[] = [
  { x: -6.2, z: 929.4, ped: block(GREY, 3, 1.05, 0.85, 3.7), f: standing(ARMS.down, true), size: 1.55, half: 2.5 },
  { x: -60.9, z: 792.5, ped: block(GREY, 2, 0.85, 0.7, 2.6), f: standing(ARMS.lapel, true), size: 1.45, half: 2 },
  { x: 24.5, z: 764.3, ped: block(PALE, 2, 0.85, 0.7, 2.4), f: standing(ARMS.open, true), size: 1.4, half: 2 },
  { x: 39.1, z: 785.3, ped: block(GREY, 4, 1.35, 1.2, 2.7), f: seated, size: 1.65, half: 3.2, seat: true },
  { x: -22, z: 813.6, ped: drum(GREY, 0.75, 2.7), f: standing(ARMS.open, true), size: 1.45, half: 1.65 },
  { x: 8.1, z: 813.1, ped: block(PALE, 1, 0.95, 0.72, 2.9), f: standing(ARMS.down, true), size: 1.45, half: 1.7 },
  { x: 18.2, z: 898.8, ped: block(GREY, 2, 0.85, 0.75, 2.3), f: standing(ARMS.lapel, true, true), size: 1.4, half: 2 },
  { x: -40.5, z: 761, ped: block(GREY, 1, 1.25, 1.2, 1.3), f: seated, size: 1.5, half: 2, seat: true },
  { x: 90.8, z: 845.6, ped: block(GREY, 3, 1.0, 0.75, 5.2), f: standing(ARMS.wreath), size: 1.3, half: 2.4 },
];

function throne(g: Geo, x: number, y: number, z: number, s: number): void { g.use(L.bronze); g.box(x, y + 0.24 * s, z - 0.06 * s, 0.66 * s, 0.48 * s, 0.5 * s, 'y'); g.box(x, y + 0.75 * s, z - 0.3 * s, 0.7 * s, 1.5 * s, 0.12 * s, 'y'); for (const e of [-1, 1]) g.box(x + e * 0.34 * s, y + 0.62 * s, z - 0.02 * s, 0.09 * s, 0.28 * s, 0.56 * s); }

/** Iron lantern on a white stone foot. */
function lantern(g: Geo, hi: boolean, x: number, z: number): void {
  const n = hi ? 8 : 4; g.use(PALE); g.lathe(x, z, [[0.5, 0.05], [0.5, 0.36], [0.44, 0.42], [0, 0.42]], hi ? 12 : 5); g.use(IRON); g.lathe(x, z, hi ? [[0.24, 0.42], [0.24, 0.62], [0.17, 0.72], [0.15, 1.15], [0.19, 1.22], [0.09, 1.36], [0.075, 3.55], [0.13, 3.62], [0.08, 3.72], [0.17, 3.85]] : [[0.2, 0.42], [0.08, 1.3], [0.07, 3.7], [0.17, 3.85]], n);
  g.use(LAMP); g.lathe(x, z, [[0.15, 3.86], [0.25, 4.38]], 6); g.use(IRON); g.lathe(x, z, [[0.3, 4.38], [0.3, 4.43], [0.12, 4.66], [0.07, 4.7], [0.05, 4.82], [0, 4.95]], hi ? 6 : 4); if (hi) for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; beam(g, [x + Math.cos(a) * 0.155, 3.85, z - Math.sin(a) * 0.155], [x + Math.cos(a) * 0.258, 4.39, z - Math.sin(a) * 0.258], 0.022, 0.022, [0, 1, 0], false); }
}

/** Old gun on its iron carriage, muzzle to the south. */
function cannon(g: Geo, hi: boolean, x: number, z: number): void {
  const c = new Geo(), n = hi ? 12 : 6; c.use(IRON); c.lathe(0, 0, [[0, -1.35], [0.09, -1.3], [0.07, -1.2], [0.27, -1.12], [0.285, -0.6], [0.24, -0.55], [0.225, 0.1], [0.19, 0.15], [0.15, 1.25], [0.2, 1.42], [0.19, 1.5], [0.085, 1.5], [0.08, 1.2]], n); g.append(c, m4.mul(m4.translate(x, 1.2, z), m4.rotX(Math.PI / 2 - 0.06)));
  g.use(PALE); g.box(x, 0.24, z - 0.25, 1.5, 0.3, 2.5, 'y'); g.use(IRON); for (const s of [-1, 1]) { g.box(x + s * 0.33, 0.82, z - 0.25, 0.11, 0.55, 1.6, ''); for (const e of [-0.85, 0.35]) g.cylinder([x + s * 0.4 - 0.06, 0.6, z + e], [x + s * 0.4 + 0.06, 0.6, z + e], 0.21, 0.21, hi ? 12 : 6); } g.box(x, 0.68, z - 0.9, 0.62, 0.12, 0.14, ''); g.box(x, 0.68, z + 0.3, 0.62, 0.12, 0.14, '');
}

function build(hi: boolean): Geo {
  const g = new Geo(), X = (x: number): number => x - OX, Z = (z: number): number => z - OZ, up = (x: number, y: number, z: number): V3 => [X(x), y, Z(z)];
  // the walk: slabs two abreast with open joints, a wider floor of pink and grey setts before the steps
  g.use(SLAB); const across = (i: number, s: number, y: number): V3 => { const p = WALK[i]!; return up(p[0] + s, y, p[1]); }; for (let i = 0; i + 1 < WALK.length; i++) { if (i === 1) continue; g.quad(across(i, -WALK_HALF, 0.166), across(i + 1, -WALK_HALF, 0.166), across(i + 1, WALK_HALF, 0.166), across(i, WALK_HALF, 0.166)); }
  g.use(PINK); g.quad(up(-20, 0.172, 778.2), up(-20, 0.172, 783.2), up(5.5, 0.172, 783.2), up(5.5, 0.172, 778.2)); if (hi) { g.use(JOINT); for (let i = 0; i + 1 < WALK.length; i++) { if (i === 1) continue; const a = WALK[i]!, b = WALK[i + 1]!, l = b[1] - a[1], n = Math.round(l / 1.9); g.quad(across(i, -0.012, 0.171), across(i + 1, -0.012, 0.171), across(i + 1, 0.012, 0.171), across(i, 0.012, 0.171)); for (let k = 1; k < n; k++) { const t = k / n, x = a[0] + (b[0] - a[0]) * t, z = a[1] + l * t; if (z < 783.3) continue; g.quad(up(x - WALK_HALF, 0.17, z - 0.012), up(x - WALK_HALF, 0.17, z + 0.012), up(x + WALK_HALF, 0.17, z + 0.012), up(x + WALK_HALF, 0.17, z - 0.012)); } } }
  g.use(M.soil); for (const b of QUEENS_BEDS) for (const f of b.soil) g.cap(f.flatMap((p) => [X(p[0]), Z(p[2])]), 0.172);
  for (const z of [810, 824, 857, 890]) for (const s of [-1, 1]) lantern(g, hi, X(-6.85 + s * 2.95), Z(z));
  for (const b of BRONZES) { const x = X(b.x), z = Z(b.z), y = b.ped(g, x, z, hi); if (b.seat) throne(g, x, y, z, b.size); statue(g, hi, b.f, x, y, z, b.size, b.turn ?? 0, 0.074, 0.62, 2.05); }
  for (const [x, z] of [[-27.1, 785.6], [10.6, 784.7]] as const) cannon(g, hi, X(x), Z(z));
  // flagpoles, held by three wires
  for (const p of POLES) { const x = X(p.x), z = Z(p.z), H = 36.5; g.use(PALE); g.lathe(x, z, [[0.75, 0.05], [0.75, 0.55], [0.6, 0.65], [0, 0.65]], hi ? 12 : 5); g.use(L.steelWhite); g.lathe(x, z, [[0.2, 0.6], [0.2, 12], [0.15, 12.2], [0.14, 24], [0.09, 24.2], [0.06, H]], hi ? 9 : 4); g.use(L.brass); g.ellipsoid([x, H + 0.12, z], [0.17, 0.17, 0.17], hi ? 8 : 4, hi ? 6 : 3); g.use(L.steelWhite); for (let i = 0; i < 3; i++) { const a = 0.5 + (i / 3) * TAU; g.cylinder([x + Math.cos(a) * 9, 0.1, z + Math.sin(a) * 9], [x, 20, z], 0.014, 0.014, 3, false); } if (hi) flag(g, [x, H - 2.9, z], [1, 0], 2.7, p.kind); }
  // memorial wall of dark panels
  const wx = X(-43.4), wz = Z(836.6), c = Math.cos(0.43), s = Math.sin(0.43), at = (u: number, v: number, d: number): V3 => [wx + u * c - d * s, v, wz + u * s + d * c], bx = (u0: number, u1: number, y0: number, y1: number, d0: number, d1: number): void => { const r = [[u0, d0], [u0, d1], [u1, d1], [u1, d0]].flatMap(([u, d]) => { const p = at(u!, 0, d!); return [p[0], p[2]]; }); g.extrude(r, y0, y1, { bottom: false }); };
  g.use(PALE); bx(-13.5, 13.5, 0.05, 0.42, -0.75, 0.75); g.use(L.graniteDark); for (let i = 0; i < (hi ? 12 : 1); i++) { const w = hi ? 26 / 12 : 26; bx(-13 + i * w + 0.02, -13 + (i + 1) * w - 0.02, 0.42, 2.7, -0.3, 0.3); } g.use(GREY); bx(-13.2, 13.2, 2.7, 2.88, -0.42, 0.42);
  // stone pots before the steps
  for (const x of [-16.6, -14.2, -11.8, -2.6, -0.2, 2.2]) { const px = X(x), pz = Z(779.6); g.use(PALE); g.lathe(px, pz, [[0.26, 0.15], [0.3, 0.2], [0.42, 0.72], [0.47, 0.75], [0.47, 0.84], [0.4, 0.84], [0.38, 0.76], [0, 0.76]], hi ? 12 : 5); g.use(L.frameGreen); g.lathe(px, pz, [[0.38, 0.76], [0.44, 0.98], [0.3, 1.22], [0, 1.3]], hi ? 9 : 4); }
  void skirt; return clean(g);
}

const ring = (x: number, z: number, h: number): number[] => ringRect(x - h, z - h, x + h, z + h);
export const queensPark: LandmarkDef = {
  id: 'queens-park', name: 'Queen’s Park',
  blurb: 'The lawns before the Legislature, leased from the university since 1859. Every monument up the long walk is of somebody who once argued inside, or had people argue for them.',
  x: OX, z: OZ, yaw: 0, clear: [], bare: [WALK.flatMap(([x, z]) => [x - 4.2, z]).concat([...WALK].reverse().flatMap(([x, z]) => [x + 4.2, z])), [-21, 777, -21, 784, 6.5, 784, 6.5, 777], ...POLES.map((p) => ring(p.x, p.z, 6))],
  view: lookFrom(-7.2, 903, -7.2, 770),
  build() {
    const lights: PropLight[] = [810, 824, 857, 890].flatMap((z) => [-1, 1].map((s): PropLight => ({ pos: [-6.85 + s * 2.95 - OX, 4.1, z - OZ], color: [1, 0.82, 0.58], intensity: 9, range: 13 })));
    return { geo: build(true), far: build(false), lights, solid: [...BRONZES.map((b) => ring(b.x, b.z, b.half)), ...[[-27.1, 785.4], [10.6, 784.5]].map(([x, z]) => ringRect(x! - 0.8, z! - 1.4, x! + 0.8, z! + 1.6)), (() => { const c = Math.cos(0.43), s = Math.sin(0.43); return [[-13.5, -0.75], [-13.5, 0.75], [13.5, 0.75], [13.5, -0.75]].flatMap(([u, d]) => [-43.4 + u! * c - d! * s, 836.6 + u! * s + d! * c]); })()],
      loose: [...[810, 824, 857, 890].flatMap((z) => [-1, 1].map((s) => [-6.85 + s * 2.95, z, 0.5] as const)), ...POLES.map((p) => [p.x, p.z, 0.75] as const), ...[-16.6, -14.2, -11.8, -2.6, -0.2, 2.2].map((x) => [x, 779.6, 0.48] as const)] };
  },
};
