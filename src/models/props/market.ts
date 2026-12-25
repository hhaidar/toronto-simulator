/**
 * What the shops of Kensington Market put out on the pavement: cartons of greens and fruit, sacks of beans and nuts, fish on ice, buckets of flowers, rails and walls of
 * clothes, striped awnings over all of it; at the kerb painted posts and blue concrete blocks with plants, on the road a labyrinth of chalk and paint.
 * After photographs of 2017 to 2026 (docs/credits/kensington.md). Front to -Z; the origin of what hangs on a wall is in the wall. Placed by tools/data/market.ts.
 */
import { m4, rng, type V2, type V3 } from '../../core/geo.ts';
import { defineMaterial } from '../../core/materials.ts';
import type { Kit, PropSpec } from './kit.ts';
import { text } from './lettering.ts';
import { P } from './mats.ts';

const TAU = Math.PI * 2;
type C3 = [number, number, number];
const flat = (n: string, color: C3, rough = 0.85, o: Record<string, unknown> = {}): number => defineMaterial(`mk.${n}`, { color, rough, ...o });
/** Cloth of awnings: the coloured stripes take the colour of the instance. */
const CLOTH = flat('cloth', [1, 1, 1], 0.88, { tint: true, translucent: 0.35 }), PALE = flat('cloth.pale', [0.86, 0.84, 0.78], 0.88, { translucent: 0.35 });
const CARTON = flat('carton', [0.56, 0.41, 0.26], 0.92), PRINTS = [flat('carton.green', [0.13, 0.36, 0.17]), flat('carton.white', [0.82, 0.81, 0.76]), flat('carton.blue', [0.12, 0.26, 0.5]), flat('carton.yellow', [0.82, 0.62, 0.12]), flat('carton.red', [0.6, 0.12, 0.09])];
const TURF = flat('turf', [0.05, 0.24, 0.09], 0.95), JUTE = flat('jute', [0.55, 0.43, 0.28], 0.96), ICE = flat('ice', [0.86, 0.91, 0.94], 0.66, { translucent: 0.4 }), FISH = flat('fish', [0.5, 0.55, 0.58], 0.64), SNAPPER = flat('fish.red', [0.72, 0.3, 0.25], 0.64), SALMON = flat('fish.salmon', [0.88, 0.42, 0.26], 0.7);
const LETTUCE = flat('lettuce', [0.35, 0.56, 0.14], 0.8, { translucent: 0.3 }), KALE = flat('kale', [0.09, 0.25, 0.09], 0.85), CABBAGE = flat('cabbage', [0.6, 0.71, 0.4], 0.72), REDCAB = flat('cabbage.red', [0.3, 0.1, 0.25], 0.7), BROCCOLI = flat('broccoli', [0.12, 0.3, 0.12], 0.95), CARROT = flat('carrot', [0.88, 0.35, 0.05], 0.72), RADISH = flat('radish', [0.74, 0.07, 0.17], 0.68), PEPPER = [flat('pepper.red', [0.68, 0.05, 0.03], 0.64), flat('pepper.yellow', [0.92, 0.64, 0.04], 0.64), flat('pepper.green', [0.1, 0.36, 0.06], 0.64)];
const BANANA = flat('banana', [0.92, 0.74, 0.12], 0.72), PLANTAIN = flat('plantain', [0.32, 0.45, 0.1], 0.74), PINE = flat('pineapple', [0.64, 0.42, 0.11], 0.88), CROWN = flat('pineapple.crown', [0.16, 0.33, 0.14], 0.8), MELON = flat('melon', [0.13, 0.32, 0.09], 0.66), COCO = flat('coconut', [0.3, 0.18, 0.1], 0.96), YAM = flat('yam', [0.44, 0.22, 0.14], 0.94), AVOCADO = flat('avocado', [0.12, 0.17, 0.06], 0.84);
const BULK = ([['rice', [0.86, 0.83, 0.74]], ['lentil', [0.72, 0.31, 0.1]], ['bean', [0.27, 0.07, 0.06]], ['pea', [0.5, 0.56, 0.2]], ['almond', [0.52, 0.3, 0.15]], ['corn', [0.87, 0.64, 0.16]], ['turmeric', [0.82, 0.49, 0.03]], ['paprika', [0.6, 0.13, 0.04]]] as [string, C3][]).map(([n, c]) => flat(`bulk.${n}`, c, 0.95));
const PETALS = ([['pink', [0.89, 0.32, 0.5]], ['yellow', [0.96, 0.76, 0.1]], ['white', [0.92, 0.91, 0.87]], ['violet', [0.4, 0.2, 0.6]], ['red', [0.74, 0.04, 0.07]], ['orange', [0.93, 0.42, 0.07]]] as [string, C3][]).map(([n, c]) => flat(`petal.${n}`, c, 0.9, { translucent: 0.4 })), STEM = flat('stem', [0.18, 0.36, 0.13], 0.9);
const WEAR = ([['rose', [0.86, 0.36, 0.48]], ['sky', [0.34, 0.6, 0.78]], ['lemon', [0.9, 0.78, 0.26]], ['brick', [0.62, 0.17, 0.1]], ['sea', [0.05, 0.4, 0.38]], ['lilac', [0.55, 0.42, 0.7]], ['black', [0.045, 0.045, 0.05]], ['cream', [0.82, 0.76, 0.64]], ['tan', [0.5, 0.31, 0.16]], ['denim', [0.15, 0.24, 0.4]], ['forest', [0.1, 0.24, 0.14]], ['orange', [0.86, 0.4, 0.08]]] as [string, C3][]).map(([n, c]) => flat(`wear.${n}`, c, 0.93));
/** Work wear that is meant to be seen, and its silver bands. */
const HIVIS = [flat('hivis.orange', [1, 0.3, 0.03], 0.85), flat('hivis.lime', [0.72, 0.95, 0.08], 0.85)], BAND = flat('hivis.band', [0.74, 0.76, 0.76], 0.65);
const BLOCK = flat('block', [0.09, 0.33, 0.62], 0.86, { tex: 'concrete', texSize: 1.4 }), BLOCKBAND = flat('block.band', [0.83, 0.87, 0.88], 0.86, { tex: 'concrete', texSize: 1.4 });
const POST = flat('post', [1, 1, 1], 0.8, { tint: true }), CHALK = flat('chalk', [0.74, 0.74, 0.71], 0.97, { noSnow: true }), CHALKBLUE = flat('chalk.blue', [0.34, 0.5, 0.66], 0.97, { noSnow: true }), CHALKGOLD = flat('chalk.gold', [0.74, 0.62, 0.28], 0.97, { noSnow: true });

/** A round thing with few triangles, upper side only: what lies in a carton shows no more. */
function lump(k: Kit, c: V3, r: V3, n = 7): void {
  const g = k.g, top = g.v([c[0], c[1] + r[1], c[2]], [0, 1, 0]), b = g.vertexCount; for (const [q, y] of [[0.74, 0.67], [1, 0]] as const) for (let i = 0; i < n; i++) { const a = (i / n) * TAU, x = Math.cos(a) * q, z = -Math.sin(a) * q, l = Math.hypot(x / r[0], y / r[1], z / r[2]); g.v([c[0] + x * r[0], c[1] + y * r[1], c[2] + z * r[2]], [x / r[0] / l, y / r[1] / l, z / r[2] / l]); }
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; g.tri(top, b + i, b + j); g.tri(b + i, b + n + i, b + n + j); g.tri(b + i, b + n + j, b + j); }
}
/** Open carton of w x d with its flaps folded in; `print` is the coloured band on its sides. */
function carton(k: Kit, w: number, h: number, d: number, print: number): void {
  if (!k.near) { k.mat(CARTON).slab(0, 0, h, 0, w, d, 0, k.mid ? 'y' : 'yY'); if (k.mid) k.mat(print).slab(0, h * 0.25, h * 0.72, 0, w + 0.008, d + 0.008, 0, 'yY'); return; }
  k.mat(CARTON); for (const s of [-1, 1]) k.box(s * (w / 2 - 0.004), h / 2, 0, 0.008, h, d, 0).box(0, h / 2, s * (d / 2 - 0.004), w, h, 0.008, 0); k.slab(0, 0, 0.01, 0, w, d, 0, 'y');
  k.mat(print).box(0, h * 0.48, -d / 2 - 0.0015, w * 0.94, h * 0.5, 0.003, 0).box(0, h * 0.48, d / 2 + 0.0015, w * 0.94, h * 0.5, 0.003, 0); for (const s of [-1, 1]) k.box(s * (w / 2 + 0.0015), h * 0.48, 0, 0.003, h * 0.5, d * 0.9, 0);
  k.front(0, h * 0.48, -d / 2 - 0.0035, (f) => f.mat(P.paper).print(-w * 0.3, h * 0.16, w * 0.6, h * 0.3, 2, w * 97)); k.mat(P.black); for (const s of [-1, 1]) k.box(s * (w / 2 + 0.0035), h * 0.86, 0, 0.002, 0.025, 0.09, 0);
}
type Goods = { m: number; r: number; long?: number; high?: number; kind?: 'leaf' | 'bunch' | 'pine' | 'hand' };
/** Heaps the goods over an area of w x d at height y. */
function heap(k: Kit, g: Goods, w: number, y: number, d: number, R: () => number): void {
  k.mat(g.m); if (!k.near) { k.box(0, y + g.r * 0.7, 0, w * 0.94, g.r * 1.5, d * 0.94, 0, 'y'); return; } k.box(0, y - 0.004, 0, w * 0.98, 0.008, d * 0.98, 0, 'yxXzZ');
  const l = (g.long ?? 1) * g.r, nx = Math.max(1, Math.floor(w / (l * 1.85))), nz = Math.max(1, Math.floor(d / (g.r * 1.85)));
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
    const u = (i + 0.5 + (j % 2 && nx > 2 ? 0.2 : -0.05)) / nx - 0.5, v = (j + 0.5) / nz - 0.5, x = u * w * 0.94, z = v * d * 0.94, up = y + 0.05 * (1 - (2 * u) ** 2) * (1 - (2 * v) ** 2) + R() * 0.012;
    if (g.kind === 'leaf') { k.mat(g.m); for (let q = 0; q < 5; q++) { const a = q * 2.4 + R(), t = 0.35 * g.r; lump(k, [x + Math.cos(a) * t, up + q * 0.006, z + Math.sin(a) * t], [g.r * (0.5 + 0.35 * R()), g.r * (0.75 + 0.3 * R()), g.r * (0.5 + 0.35 * R())], 5); } }
    else if (g.kind === 'bunch') { k.mat(g.m); for (let q = 0; q < 4; q++) lump(k, [x - l * 0.3 + q * l * 0.08, up, z + (q - 1.5) * g.r * 0.42], [l * 0.7, g.r * 0.36, g.r * 0.24], 6); k.mat(KALE); lump(k, [x + l * 0.62, up + 0.004, z], [l * 0.5, g.r * 0.6, g.r * 0.9], 6); }
    else if (g.kind === 'pine') { k.mat(g.m).ball([x, up + g.r * 1.25, z], [g.r, g.r * 1.3, g.r], 9, 6).mat(CROWN); for (let q = 0; q < 6; q++) { const a = q * 1.05 + R(), t = g.r * 0.55; k.cyl([x, up + g.r * 2.3, z], [x + Math.cos(a) * t, up + g.r * (3.3 + 0.5 * R()), z + Math.sin(a) * t], 0.012, 0.002, 4, false); } }
    else if (g.kind === 'hand') { k.mat(g.m); for (let q = 0; q < 5; q++) { const o = (q - 2) * g.r * 0.55; k.tube(k.path(5, (t) => [x + o * (1 - 0.6 * t), up + 0.02 + 0.055 * Math.sin(t * Math.PI), z + (t - 0.5) * l * 1.7]), (t) => 0.019 * (0.45 + 0.75 * Math.sin(Math.min(1, t * 1.1 + 0.12) * Math.PI) ** 0.5), 5); } }
    else lump(k, [x, up, z], [l, g.r * (g.high ?? 1), g.r]);
  }
}
/** Price on a card, stuck into the goods. */
const price = (k: Kit, x: number, y: number, z: number, s: string, card = P.white): void => { if (!k.near) return; k.mat(card).box(x, y, z, 0.13, 0.09, 0.003, 0).mat(P.greyWood).box(x, y - 0.08, z + 0.003, 0.007, 0.12, 0.004, 0); k.front(x, y, z - 0.0025, (f) => { f.mat(card === P.white ? P.ink : P.paper); text(f, s, 0, -0.02, 0.046, { align: 'c', weight: 1.4 }); const o = s.indexOf('.'); if (o > 0) f.rect((o - (s.length - 1) / 2) * 0.046 - 0.0035, -0.02, 0.008, 0.008); }); };

/** Two sloping rows of cartons on a bench covered with green turf, full of `goods`; more of them on the ground before it. */
const stall = (goods: Goods[], seed: number): PropSpec => ({
  lodDist: [9, 30], maxDist: 170, solid: 0.5,
  build(k) {
    const W = 1.76, tilt = 0.3, R = rng(seed);
    k.mat(TURF).prism('x', [[-0.36, 0.02], [0.42, 0.02], [0.42, 0.8], [0.05, 0.68], [0.05, 0.56], [-0.36, 0.42]], -W / 2, W / 2); if (k.near) { k.mat(P.greyWood); for (const s of [-1, 1]) k.slab(s * (W / 2 + 0.02), 0, 0.84, 0.4, 0.045, 0.045, 0.003).slab(s * (W / 2 + 0.02), 0, 0.46, -0.34, 0.045, 0.045, 0.003); k.box(0, 0.36, -0.372, W, 0.14, 0.02, 0.003); }
    for (let row = 0; row < 2; row++) for (let c = 0; c < 4; c++) { const i = row * 4 + c, g = goods[i % goods.length]!, x = -W / 2 + 0.22 + c * 0.44; k.at(m4.mul(m4.translate(x, row ? 0.75 : 0.5, row ? 0.23 : -0.16), m4.rotX(-tilt)), (q) => { if (q.mid) carton(q, 0.42, 0.13, 0.4, PRINTS[(i * 3 + seed) % PRINTS.length]!); heap(q, g, 0.4, 0.11, 0.38, R); price(q, 0.07 - (c % 2) * 0.13, 0.27, -0.12, `${1 + ((i * 5 + seed) % 5)}.${i % 2 ? '99' : '49'}`, i % 3 === 1 ? P.red : P.white); }); }
    if (k.mid) for (let c = 0; c < 3; c++) k.move(-0.58 + c * 0.58 + (R() - 0.5) * 0.05, 0, -0.62, (q) => { carton(q, 0.5, 0.24, 0.36, PRINTS[(c + seed) % PRINTS.length]!); heap(q, goods[(c * 2 + 5) % goods.length]!, 0.48, 0.2, 0.34, R); }, (R() - 0.5) * 0.14);
  },
});
export const mk_greens = stall([{ m: LETTUCE, r: 0.085, kind: 'leaf' }, { m: PEPPER[0]!, r: 0.045, high: 1.1 }, { m: KALE, r: 0.075, kind: 'leaf' }, { m: CARROT, r: 0.05, long: 2, kind: 'bunch' }, { m: CABBAGE, r: 0.088 }, { m: PEPPER[1]!, r: 0.045, high: 1.1 }, { m: BROCCOLI, r: 0.07, kind: 'leaf' }, { m: RADISH, r: 0.045, long: 1.8, kind: 'bunch' }, { m: REDCAB, r: 0.08 }, { m: PEPPER[2]!, r: 0.044, high: 1.1 }], 3);
export const mk_tropic = stall([{ m: BANANA, r: 0.075, long: 1.3, kind: 'hand' }, { m: PINE, r: 0.07, kind: 'pine' }, { m: AVOCADO, r: 0.036, long: 1.35 }, { m: COCO, r: 0.058 }, { m: PLANTAIN, r: 0.075, long: 1.3, kind: 'hand' }, { m: MELON, r: 0.12, long: 1.25 }, { m: YAM, r: 0.04, long: 2.2 }, { m: PINE, r: 0.07, kind: 'pine' }], 8);

/** Cartons as they came off the van, stacked at the wall or the kerb. */
export const mk_cartons: PropSpec = {
  lodDist: [10, 32], maxDist: 170, solid: 0.45,
  build(k) {
    const R = rng(12); for (const [x, z, n, w] of [[-0.3, 0.05, 4, 0.5], [0.29, 0.02, 3, 0.52], [0.02, -0.42, 1, 0.5]] as const) for (let i = 0; i < n; i++) k.move(x + (R() - 0.5) * 0.05, i * 0.245, z + (R() - 0.5) * 0.04, (q) => { carton(q, w, 0.24, 0.36, PRINTS[(i * 2 + Math.round(x * 10) + 9) % PRINTS.length]!); if (i === n - 1) heap(q, n === 1 ? { m: CABBAGE, r: 0.08 } : n === 3 ? { m: LETTUCE, r: 0.08, kind: 'leaf' } : { m: CARTON, r: 0.02, long: 3 }, w * 0.95, 0.19, 0.34, R); }, (R() - 0.5) * 0.22);
  },
};
/** Sacks with rolled rims before a shop for spices, beans and nuts. */
export const mk_sacks: PropSpec = {
  lodDist: [10, 32], maxDist: 170, solid: 0.45,
  build(k) {
    const R = rng(5); if (k.mid) k.mat(P.greyWood).slab(0, 0.05, 0.09, 0, 1.76, 0.92, 0.003).slab(-0.7, 0, 0.05, 0, 0.09, 0.9, 0).slab(0.7, 0, 0.05, 0, 0.09, 0.9, 0);
    for (let row = 0; row < 2; row++) for (let i = 0; i < 4; i++) { const x = -0.66 + i * 0.44, z = row ? 0.22 : -0.22, h = (row ? 0.62 : 0.42) + R() * 0.03, r = 0.185, m = BULK[(row * 4 + i) % BULK.length]!; k.mat(JUTE).turn(x, z, [[r * 0.86, 0.09], [r * 1.06, 0.14], [r * 1.08, h * 0.6], [r, h - 0.03], [r * 1.07, h], [r * 1.02, h + 0.025], [r * 0.9, h + 0.005]], k.pick(14, 8, 5)); k.mat(m).dome([x, h - 0.012, z], [0, 1, 0], r * 0.92, 0.05, 14, 2); price(k, x + 0.03, h + 0.13, z - 0.06, `${2 + ((i * 3 + row) % 6)}.${i % 2 ? '99' : '50'}`); if (k.near && (i + row) % 3 === 0) k.mat(P.stainless).cyl([x - 0.06, h + 0.05, z], [x - 0.11, h + 0.14, z + 0.08], 0.008, 0.008, 6).ball([x - 0.04, h + 0.035, z - 0.03], [0.045, 0.03, 0.05], 8, 5); }
  },
};
/** Bed of ice with whole fish, on trestles. */
export const mk_fish: PropSpec = {
  lodDist: [9, 30], maxDist: 170, solid: 0.5,
  build(k) {
    const W = 1.8, R = rng(31), tilt = 0.24; k.mat(P.stainless); for (const s of [-1, 1]) for (const z of [-0.36, 0.36]) if (k.mid) k.cyl([s * (W / 2 - 0.06), 0, z], [s * (W / 2 - 0.06), z > 0 ? 0.86 : 0.7, z], 0.018, 0.018, 8);
    k.at(m4.mul(m4.translate(0, 0.76, 0), m4.rotX(-tilt)), (q) => {
      q.mat(P.stainless).box(0, 0, 0, W, 0.03, 0.86, 0.004); for (const s of [-1, 1]) q.box(0, 0.05, s * 0.43, W, 0.1, 0.012, 0).box(s * W / 2, 0.05, 0, 0.012, 0.1, 0.86, 0); q.mat(ICE).box(0, 0.045, 0, W - 0.02, 0.07, 0.84, 0, 'y'); if (!q.mid) { q.mat(FISH).box(-0.3, 0.09, 0, 0.9, 0.03, 0.6, 0, 'y'); return; }
      for (let i = 0; i < 13; i++) { const x = -W / 2 + 0.12 + i * 0.13, m = i < 5 ? FISH : i < 8 ? SNAPPER : i < 10 ? SALMON : FISH; q.move(x + (R() - 0.5) * 0.02, 0.085, (R() - 0.5) * 0.05, (f) => { f.mat(m); if (i >= 8 && i < 10) { for (const z of [-0.22, 0, 0.22]) f.box(0, 0.015, z, 0.11, 0.03, 0.19, 0.008); return; } for (const z of [-0.2, 0.2]) { const l = 0.17 + R() * 0.02; f.ball([0, 0.012, z], [0.042, 0.022, l], 8, 6); if (f.near) { f.prism('y', [[0, z + l * 0.86], [-0.045, z + l * 1.28], [0, z + l * 1.17], [0.045, z + l * 1.28]], 0.008, 0.013); f.mat(P.white).dome([0.02, 0.03, z - l * 0.72], [0.3, 1, 0], 0.008, 0.003, 8, 1).mat(m); } } }, (R() - 0.5) * 0.16 + 0.12); }
      if (q.near) { q.mat(ICE); for (let i = 0; i < 90; i++) q.box((R() - 0.5) * (W - 0.08), 0.084 + R() * 0.012, (R() - 0.5) * 0.8, 0.02 + R() * 0.02, 0.014, 0.02 + R() * 0.015, 0, 'y'); } for (const [i, s] of (['11.99', '14.99', '9.99'] as const).entries()) price(q, -0.55 + i * 0.52, 0.2, 0.3, s);
    });
  },
};
/** Buckets of cut flowers on two steps. */
export const mk_flowers: PropSpec = {
  lodDist: [10, 32], maxDist: 170, solid: 0.45,
  build(k) {
    const R = rng(44); k.mat(P.greyWood).slab(0, 0, 0.3, 0.22, 1.7, 0.4, 0.003);
    for (let row = 0; row < 2; row++) for (let i = 0; i < 4; i++) { const x = -0.63 + i * 0.42, z = row ? 0.22 : -0.2, y = row ? 0.3 : 0, m = PETALS[(i * 2 + row * 3) % PETALS.length]!; k.mat(i % 2 ? P.charcoal : P.galv).turn(x, z, [[0.1, y], [0.135, y + 0.29], [0.142, y + 0.3], [0.125, y + 0.285]], k.pick(14, 8, 5)); if (!k.mid) { k.mat(m).ball([x, y + 0.48, z], [0.18, 0.13, 0.18], 6, 4); continue; }
      k.plant('grass', x, y + 0.24, z, 0.34, k.pick(3, 2, 1), i, 0.15); const n = k.pick(17, 7, 1); for (let q = 0; q < n; q++) { const a = q * 2.4, t = 0.17 * Math.sqrt((q + 0.5) / n), h = y + 0.5 + 0.1 * R() - t * 0.35, b: V3 = [x + Math.cos(a) * t, h, z + Math.sin(a) * t]; if (k.near) k.mat(STEM).cyl([x + Math.cos(a) * 0.05, y + 0.25, z + Math.sin(a) * 0.05], b, 0.004, 0.004, 3, false); k.mat(m); const s = (0.028 + 0.014 * R()) * k.pick(1, 1.7, 1); lump(k, b, [s, s * 0.8, s], 6); } }
  },
};

/** One piece of clothing that hangs from (0, 0): shoulders along x, length `h`, flared by `flare`; sleeves of length `arm`. */
function garment(k: Kit, m: number, h: number, flare: number, arm: number, a: number, band = false): void {
  k.mat(m); const sh = 0.215, d = 0.055;
  if (!k.near) { k.prism('z', [[-0.07, 0], [-sh, -0.055], [-sh * 0.86, -0.3], [-sh * flare, -h], [sh * flare, -h], [sh * 0.86, -0.3], [sh, -0.055], [0.07, 0]], -d * 0.7, d * 0.7); }
  else k.g.surface(24, 9, (u, v): V3 => { const t = u * TAU, s = Math.min(1, v / 0.1), w = (0.07 + (sh - 0.07) * s ** 0.7) * (v < 0.1 ? 1 : v < 0.42 ? 1 - 0.14 * ((v - 0.1) / 0.32) : 0.86 + (flare - 0.86) * ((v - 0.42) / 0.58) ** 1.2), f = Math.max(0, v - 0.35), wave = 1 + f * (0.5 * Math.sin(6 * t + a) + 0.25 * Math.sin(9 * t - a)); return [Math.sin(t) * w, -h * v - 0.05 * s * Math.abs(Math.sin(t)) ** 2, -Math.cos(t) * d * (0.5 + 0.5 * s) * wave * (1 + 0.5 * f)]; });
  if (arm && k.mid) for (const s of [-1, 1]) k.tube(k.path(4, (t) => [s * (sh - 0.02 + 0.075 * t), -0.075 - arm * t, 0.012 * Math.sin(a + t * 3)]), (t) => 0.056 - 0.014 * t, 8);
  if (band && k.mid) { k.mat(BAND); for (const y of [-0.3, -0.46]) k.box(0, y, 0, sh * 1.85, 0.05, d * 2.35, 0.01); for (const s of [-1, 1]) k.box(s * 0.11, -0.17, 0, 0.05, 0.24, d * 2.3, 0.01); }
  if (k.near) k.mat(P.black).cyl([0, -0.01, 0], [0, 0.075, 0], 0.0025, 0.0025, 4, false);
}
/** A bar before the wall under the awning with clothes that face the street, one beside the other. */
const wall = (n: number, seed: number, one: (i: number, R: () => number) => Parameters<typeof garment> extends [Kit, ...infer Q] ? Q : never): PropSpec => ({
  lodDist: [11, 36], maxDist: 170, solid: 0,
  build(k) { const R = rng(seed), W = 1.8, y = 2.34; k.mat(P.wornIron).cyl([-W / 2, y, -0.16], [W / 2, y, -0.16], 0.012, 0.012, 7); if (k.mid) for (const s of [-1, 1]) k.cyl([s * (W / 2 - 0.05), y, 0], [s * (W / 2 - 0.05), y, -0.17], 0.01, 0.01, 6); for (let i = 0; i < n; i++) { const q = one(i, R); k.move(-W / 2 + ((i + 0.5) * W) / n, y - 0.07, -0.16 - (i % 2) * 0.05, (f) => garment(f, ...q), (R() - 0.5) * 0.5); } },
});
export const mk_dresses = wall(5, 6, (i, R) => [WEAR[[0, 4, 2, 5, 11][i]!]!, 0.95 + R() * 0.18, 1.35 + R() * 0.3, i % 2 ? 0 : 0.16, R() * 6]);
export const mk_jackets = wall(5, 9, (i, R) => [WEAR[[9, 8, 6, 10, 3][i]!]!, 0.66 + R() * 0.1, 0.95, 0.5, R() * 6]);
export const mk_tees = wall(6, 14, (i, R) => [WEAR[[6, 1, 7, 3, 2, 6][i]!]!, 0.66 + R() * 0.05, 0.9, 0.17, R() * 6]);
export const mk_hivis = wall(5, 21, (i, R) => [i === 3 ? WEAR[9]! : HIVIS[i % 2]!, 0.68 + R() * 0.06, 0.95, i % 2 ? 0 : 0.5, R() * 6, i !== 3]);
/** Rail on wheels with bright clothes: shirts of silk, dresses, a few coats. */
export const mk_rail: PropSpec = {
  lodDist: [9, 30], maxDist: 170, solid: 0.5,
  build(k) {
    const L = 1.6, H = 1.62, R = rng(27); k.mat(P.wornIron); for (const s of [-1, 1]) { k.cyl([s * L / 2, 0.08, 0], [s * L / 2, H, 0], 0.014, 0.014, 8).tube([[s * L / 2, 0.07, -0.25], [s * L / 2, 0.07, 0.25]], 0.014, 6, true); } k.cyl([-L / 2 - 0.05, H, 0], [L / 2 + 0.05, H, 0], 0.014, 0.014, 8);
    const n = k.pick(21, 16, 7); for (let i = 0; i < n; i++) { const x = -L / 2 + 0.07 + ((i + 0.5) * (L - 0.14)) / n, long = R() < 0.45 ? 1.02 + R() * 0.2 : 0.7 + R() * 0.14, a = R() * 6; k.at(m4.mul(m4.translate(x, H - 0.06, 0), m4.rotY(Math.PI / 2 + (R() - 0.5) * 0.24)), (q) => { q.mat(WEAR[Math.floor(R() * WEAR.length)]!); const w = 0.21, t = ((L - 0.14) / n) * 0.46; if (!q.near) { q.prism('z', [[-0.05, 0], [-w, -0.06], [-w - 0.02, -long], [w + 0.02, -long], [w, -0.06], [0.05, 0]], -t, t); return; }
      q.g.surface(16, 6, (u, v): V3 => { const p = u * TAU, s = Math.min(1, v / 0.12), f = Math.max(0, v - 0.2); return [Math.sin(p) * (0.05 + (w - 0.05) * s ** 0.7) * (1 + 0.12 * f), -long * v - 0.05 * s * Math.sin(p) ** 2, -Math.cos(p) * t * (0.5 + 0.5 * s) * (1 + f * (0.5 * Math.sin(5 * p + a) + 0.3 * Math.sin(3 * p - a)))]; }); q.mat(P.black).cyl([0, 0, 0], [0, 0.075, 0], 0.0025, 0.0025, 4, false); }); }
  },
};
/** Table with folded jeans, hats, boots and boxes of bits and pieces. */
export const mk_table: PropSpec = {
  lodDist: [9, 30], maxDist: 170, solid: 0.5,
  build(k) {
    const R = rng(63), W = 1.7; k.mat(P.greyWood); k.plank(0, 0.72, 0, W, 0.035, 0.78, 1); if (k.mid) for (const s of [-1, 1]) for (const z of [-0.33, 0.33]) k.slab(s * (W / 2 - 0.07), 0, 0.71, z, 0.045, 0.045, 0.003);
    for (let i = 0; i < 3; i++) for (let j = 0; j < k.pick(6, 3, 1); j++) { const n = k.pick(6, 3, 1); k.mat(WEAR[[9, 9, 6, 9, 8, 10][(i * 2 + j) % 6]!]!).box(-0.64 + i * 0.33, 0.74 + ((j + 0.5) * 0.21) / n, -0.16, 0.27 + R() * 0.02, 0.2 / n, 0.34, 0.012); } if (!k.mid) return;
    for (let i = 0; i < 4; i++) { const x = 0.32 + (i % 2) * 0.32, z = i < 2 ? -0.2 : 0.17, m = WEAR[[8, 7, 6, 3][i]!]!; k.mat(m).turn(x, z, [[0.165, 0.745], [0.17, 0.752], [0.095, 0.765], [0.088, 0.85], [0.05, 0.868], [0, 0.86]], 18).mat(P.black).cyl([x, 0.768, z], [x, 0.79, z], 0.097, 0.095, 18, false); }
    for (let i = 0; i < 4; i++) { const x = -0.7 + i * 0.22; k.mat(WEAR[i < 2 ? 8 : 6]!); for (const o of [-0.045, 0.045]) { k.box(x + o, 0.045, -0.2, 0.08, 0.09, 0.25, 0.02).cyl([x + o, 0.07, -0.12], [x + o, 0.34, -0.11], 0.047, 0.055, 10); } } k.move(0.5, 0, -0.05, (q) => carton(q, 0.5, 0.26, 0.4, PRINTS[1]!)); if (k.near) { k.mat(P.paper).slab(-0.31, 0.95, 1.13, -0.02, 0.3, 0.005, 0); k.front(-0.31, 1.03, -0.024, (f) => { f.mat(P.red); text(f, '2 FOR', 0, 0.015, 0.05, { align: 'c', weight: 1.5 }); f.mat(P.ink); text(f, '$30', 0, -0.065, 0.065, { align: 'c', weight: 1.7 }); }); k.mat(P.greyWood).slab(-0.31, 0.74, 0.96, -0.012, 0.012, 0.008, 0); }
  },
};

/** Striped awning, 2.4 m wide, on two struts: several stand side by side. Its cloth begins 2.78 m up at the wall. */
const awning = (deep: number, striped: boolean): PropSpec => ({
  lodDist: [14, 45], maxDist: 260, solid: 0,
  build(k) {
    const W = 2.4, n = striped ? k.pick(12, 12, 6) : k.pick(6, 3, 1), rows = k.pick(4, 2, 1), y0 = 2.78, fall = 0.55, top = (t: number): V2 => [-0.02 - deep * t, y0 - fall * t - 0.035 * Math.sin(Math.PI * t)], front = top(1), g = k.g, nz = -fall / Math.hypot(fall, deep), ny = deep / Math.hypot(fall, deep);
    for (let c = 0; c < n; c++) {
      k.mat(striped && c % 2 ? PALE : CLOTH); const xa = -W / 2 + (W * c) / n, xb = -W / 2 + (W * (c + 1)) / n, val = 0.22; for (let r = 0; r < rows; r++) { const a = top(r / rows), b = top((r + 1) / rows), v = [g.v([xa, a[1], a[0]], [0, ny, nz]), g.v([xb, a[1], a[0]], [0, ny, nz]), g.v([xb, b[1], b[0]], [0, ny, nz]), g.v([xa, b[1], b[0]], [0, ny, nz])]; g.tri(v[0]!, v[1]!, v[2]!); g.tri(v[0]!, v[2]!, v[3]!); const u = v.map((_, i) => { const p = [[xa, a], [xb, a], [xb, b], [xa, b]][i] as [number, V2]; return g.v([p[0], p[1][1] - 0.004, p[1][0]], [0, -ny, -nz]); }); g.tri(u[0]!, u[2]!, u[1]!); g.tri(u[0]!, u[3]!, u[2]!); }
      const steps = k.pick(6, 3, 1), base = g.vertexCount; for (const s of [1, -1]) for (let i = 0; i <= steps; i++) { const x = xa + ((xb - xa) * i) / steps, h = val * (0.72 + 0.28 * Math.sin((i / steps) * Math.PI)); g.v([x, front[1], front[0] - 0.002 * s], [0, 0, -s]); g.v([x, front[1] - h, front[0] - 0.002 * s - 0.01], [0, 0, -s]); } for (let i = 0; i < steps; i++) { const q = base + i * 2, p = q + (steps + 1) * 2; g.tri(q, q + 2, q + 3); g.tri(q, q + 3, q + 1); g.tri(p, p + 3, p + 2); g.tri(p, p + 1, p + 3); }
    }
    if (!k.mid) return; k.mat(P.wornIron).cyl([-W / 2, front[1], front[0] + 0.012], [W / 2, front[1], front[0] + 0.012], 0.013, 0.013, 6); for (const s of [-1, 1]) k.cyl([s * (W / 2 - 0.02), front[1], front[0] + 0.02], [s * (W / 2 - 0.02), 2.05, 0], 0.012, 0.012, 6);
  },
});
export const mk_awning = awning(1.55, true), mk_awning_plain = awning(1.35, false), mk_awning_small = awning(1.05, true);

/** Wooden post at the kerb of Baldwin Street, painted by hand: every one in its own colours. */
const post = (seed: number): PropSpec => ({
  lodDist: [14, 45], maxDist: 150, solid: 0.09,
  build(k) {
    const R = rng(seed), H = 1.02, r = 0.062, seg = k.pick(16, 8, 5); let y = 0; const cols = [POST, PALE, WEAR[Math.floor(R() * WEAR.length)]!, POST, PETALS[Math.floor(R() * PETALS.length)]!, WEAR[1 + Math.floor(R() * 4)]!];
    for (let i = 0; y < H - 0.02; i++) { const h = Math.min(H - y, 0.06 + R() * 0.2); k.mat(cols[(i + seed) % cols.length]!).turn(0, 0, [[r, y], [r, y + h]], seg); if (k.near && h > 0.14) { k.mat(cols[(i + seed + 2) % cols.length]!); for (let q = 0; q < 5; q++) { const a = (q / 5) * TAU; k.dome([Math.sin(a) * (r - 0.0015), y + h / 2, Math.cos(a) * (r - 0.0015)], [Math.sin(a), 0, Math.cos(a)], 0.024, 0.004, 10, 1); } } y += h; }
    k.mat(POST).turn(0, 0, [[r, H], [r * 0.8, H + 0.03], [0, H + 0.045]], seg);
  },
});
export const mk_post_a = post(1), mk_post_b = post(2), mk_post_c = post(4);
/** Blue concrete block with a pale band and a box of plants, as they close off the curb-lane cafés. */
export const mk_block: PropSpec = {
  lodDist: [15, 45], maxDist: 240, solid: 0.55,
  build(k) {
    const W = 1.8, D = 0.6; k.mat(BLOCK).slab(0, 0.09, 0.5, 0, W, D, 0.03, 'Y'); if (k.mid) for (const s of [-1, 1]) k.slab(s * (W / 2 - 0.3), 0, 0.09, 0, 0.56, D, 0.01); k.mat(BLOCKBAND).slab(0, 0.5, 0.62, 0, W, D, 0, 'yY').mat(BLOCK).slab(0, 0.62, 0.76, 0, W, D, 0.03, 'y');
    for (const s of [-1, 1]) { k.mat(P.charcoal).slab(s * 0.42, 0.76, 0.98, 0, 0.72, 0.34, 0.01); const n = k.pick(5, 3, 1); for (let i = 0; i < n; i++) k.plant(i % 2 ? 'accent' : 'boxwood', s * 0.42 - 0.26 + ((i + 0.5) * 0.52) / n, 0.95, 0, k.pick(0.34, 0.42, 0.7), k.pick(3, 2, 2), i * 1.3, 0.2); }
  },
};
/** Seven rings of a labyrinth, chalk and paint on the asphalt, 7.2 m across. Lies flat; the origin is its middle. */
export const mk_labyrinth: PropSpec = {
  lodDist: [30, 60], maxDist: 130, solid: 0,
  build(k) {
    k.at(m4.mul(m4.translate(0, 0.007, 0), m4.rotX(-Math.PI / 2)), (q) => {
      for (let i = 0; i < 7; i++) { const r = 0.55 + i * 0.44, gap = 0.36 / r, a = -Math.PI / 2 + (i % 2 ? -0.5 : 0.5) / r; q.mat(i === 6 ? CHALKBLUE : CHALK).ring(0, 0, r - 0.032, r + 0.032, 0, 64, a + gap, a + TAU - gap); }
      q.mat(CHALK); for (const [x, y0, y1] of [[-0.24, -3.19, -1.87], [0.24, -2.75, -0.99], [0, -3.6, -2.31]] as const) q.stroke([[x, y0], [x, y1]], 0.06); q.mat(CHALKGOLD).dot(0, 0, 0.16).ring(0, 0, 0.24, 0.28, 0, 24); for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; q.dot(Math.cos(a) * 0.36, Math.sin(a) * 0.36, 0.055, 0.0005, 10); }
    });
  },
};
