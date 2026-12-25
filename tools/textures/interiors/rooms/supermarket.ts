/**
 * The big supermarket on the second floor of an old warehouse, and the hall below from which one rides up to it. Both are seen from the street: the store mostly from below, through two
 * rows of factory windows, so its ceiling, the lamps, the boards over the aisles and the gallery at the back matter as much as what stands on the floor.
 */
import type { Geo } from '../../../../src/core/geo.ts';
import type { LayerMeta } from '../layers.ts';
import { rideRun } from '../../../../src/shared/rides.ts';
import { Room, type Rect } from '../scene.ts';
import { exitSign } from '../offices.ts';
import * as K from '../kit.ts';
import * as F from '../fit.ts';
import * as P from '../paint.ts';
import * as H from '../hall.ts';
import { basketPile, cart, checkout, flowers, foodIcon, melons, snacks } from './daily.ts';
import { crate, spread } from './venues.ts';

type Meta = Record<string, LayerMeta>;
type M = number;
type Ctx = CanvasRenderingContext2D;
const PI = Math.PI, TAU = PI * 2, T = P.tools, { again, lit } = H;
const RED = '#c8321f', INK = '#26282a', PAPER = '#f3f0e8';

/** Words of our own drawing on a board, `h` pixels high. */
const words = (R: Room, s: string, w: number, h: number, bg: string, ink: string, weight = 700): Rect => P.draw(R, w, h, (c) => { T.fill(c, bg, w, h); T.fit(c, s, w / 2, h * 0.54, w * 0.88, h * 0.62, T.SANS, ink, weight); });
/** One board of a shelf, 4 m long, as the picture of what stands on it: runs of the same thing side by side, dark gaps above. */
const strip = (R: Room, kind: 'box' | 'bottle' | 'tin' | 'bag'): Rect => P.draw(R, 900, 88, (c, w, h) => {
  T.fill(c, T.grad(c, 0, 0, 0, h, ['#15130f', '#3a352d']), w, h); let x = 2;
  while (x < w - 8) {
    const col = R.pick(P.BOLD), two = R.pick(['#f6efdd', '#ffffff', '#f2c53a', '#1d2a3a', col]), W = { box: R.int(24, 44), bottle: R.int(15, 21), tin: 19, bag: R.int(34, 50) }[kind], tall = { box: R.rand(0.6, 0.93), bottle: R.rand(0.74, 0.95), tin: 0.42, bag: R.rand(0.62, 0.86) }[kind] * h, n = R.int(2, 6), rows = kind === 'tin' ? 2 : 1, word = R.pick(P.FOODS);
    for (let i = 0; i < n && x + W < w; i++, x += W + 1.5) for (let q = 0; q < rows; q++) {
      if (R.r() < 0.05) continue; const y = h - 1 - tall * (q + 1); c.save(); c.translate(x, y); c.fillStyle = col; if (kind === 'bottle') { c.fillRect(W * 0.32, 0, W * 0.36, tall * 0.25); c.beginPath(); c.ellipse(W / 2, tall * 0.36, W / 2, tall * 0.16, 0, 0, TAU); c.fill(); c.fillRect(0, tall * 0.36, W, tall * 0.64); c.fillStyle = two; c.fillRect(0, tall * 0.46, W, tall * 0.34); } else { c.fillRect(0, 0, W, tall); c.fillStyle = two; if (kind === 'box') c.fillRect(0, tall * 0.14, W, tall * 0.3); else if (kind === 'tin') c.fillRect(0, tall * 0.3, W, tall * 0.4); else { c.beginPath(); c.ellipse(W / 2, tall * 0.5, W * 0.36, tall * 0.24, 0, 0, TAU); c.fill(); } }
      if (kind !== 'tin' && kind !== 'bottle') T.fit(c, word, W / 2, tall * (kind === 'box' ? 0.3 : 0.5), W * 0.8, tall * 0.2, T.SANS, two === '#1d2a3a' ? '#ffffff' : '#20242b', 800); const s = c.createLinearGradient(0, 0, W, 0); s.addColorStop(0, 'rgba(0,0,0,.34)'); s.addColorStop(0.2, 'rgba(255,255,255,.1)'); s.addColorStop(0.8, 'rgba(0,0,0,.02)'); s.addColorStop(1, 'rgba(0,0,0,.4)'); c.fillStyle = s; c.fillRect(0, 0, W, tall); c.restore();
    }
    x += R.rand(1, 5);
  }
});
/** Long shelving, both sides stocked with painted goods: too far from the glass for anybody to tell. `z0` = the end towards the street. */
function aisle(R: Room, x: number, z0: number, len: number, h: number, art: readonly M[], m: { frame: M; back: M; rail: M }, seed: number): void {
  const n = 6, y0 = 0.14, step = (h - y0) / n, g = R.g; g.use(m.back).box(x, h / 2, z0 - len / 2, 0.05, h, len - 0.01, 'zy'); g.use(m.frame).box(x, y0 / 2, z0 - len / 2, 0.92, y0, len, 'y');
  for (const s of [-1, 1]) for (let i = 0; i < n; i++) {
    const y = y0 + i * step, d = i ? 0.38 : 0.45, X = x + s * d; g.use(m.frame).box(x + (s * d) / 2, y - 0.01, z0 - len / 2, d, 0.02, len, 'z'); g.use(m.rail).box(X + s * 0.003, y - 0.014, z0 - len / 2, 0.006, 0.036, len, 'z'); const k = Math.max(1, Math.round(len / 4)), l = len / k;
    for (let j = 0; j < k; j++) { const a = z0 - j * l, b = a - l, face = X - s * 0.03; g.use(art[(seed * 5 + i * 3 + j + (s > 0 ? 2 : 0)) % art.length]!); const [p, q] = s > 0 ? [a, b] : [b, a]; g.quad([face, y, p], [face, y, q], [face, y + step - 0.04, q], [face, y + step - 0.04, p], [[0, 0], [1, 0], [1, 1], [0, 1]]); }
  }
}
/** Table of vegetables in steps, to be looked at from all sides: `w` along the front, crates rising to the middle. */
function island(R: Room, w: number, kinds: readonly [string[], number][], wood: M, card: M, k: number): void {
  const g = R.g, n = Math.round(w / 0.6), cw = w / n; g.use(R.mat({ c: '#1f2122', r: 0.6 })).box(0, 0.05, 0, w - 0.12, 0.1, 1.4); for (const s of [-1, 1]) for (let j = 0; j < 2; j++) {
    const z = s * (0.6 - j * 0.42), y = 0.62 + j * 0.24; g.use(wood).box(0, y / 2 + 0.03, z, w, y - 0.08, 0.42); for (let i = 0; i < n; i++) { const [cols, r] = kinds[(i * 3 + j * 5 + k * 2 + (s > 0 ? 0 : 4)) % kinds.length]!; R.at(-w / 2 + cw * (i + 0.5), y, z, s > 0 ? 0 : PI, () => { if (s > 0) crate(R, 0, 0, 0, cw - 0.03, 0.4, 0.28, wood, cols, r); else { R.g.use(R.mat({ c: cols[0]!, r: 0.6 })).box(0, 0.08, 0, cw - 0.04, 0.12, 0.38); } if ((i + j) % 2 === 0 && s > 0) R.g.use(card).box(0, 0.05, 0.235, 0.14, 0.09, 0.004); }); }
  }
  g.use(wood).box(0, 0.62, 0, w, 1.02, 0.1);
}
const FRUIT: readonly [string[], number][] = [[['#c9302a', '#b8241f', '#d8553a'], 0.047], [['#e8893c', '#e07a24'], 0.05], [['#7a9a3a', '#93b04a'], 0.046], [['#e6c22c', '#efd04a'], 0.044], [['#5a2a4a', '#6d3558'], 0.052], [['#3f7a3a', '#2f6a30', '#5a9248'], 0.066], [['#d8432f', '#e0604a'], 0.042], [['#efe0b4', '#e0cf9a'], 0.055], [['#a9743c', '#b98550'], 0.05], [['#8fae5a', '#a9c070'], 0.06]];
/** Cash points one uses alone: a post with a screen, a scale, a bag on its hook; stands with the screen towards +z. */
function alone(R: Room, tint: M, art: Rect): void {
  const g = R.g, C = K.common(R), body = R.mat({ c: '#d9d8d2', r: 0.4 }); g.use(body).bevelBox(0, 0.42, 0, 0.56, 0.84, 0.46, 0.01); g.use(C.steel).bevelBox(0, 0.86, 0.02, 0.6, 0.03, 0.52, 0.004); g.use(body).bevelBox(0, 1.12, -0.16, 0.34, 0.5, 0.12, 0.01); R.tilt(0, 1.42, -0.08, 0, -0.22, 0, (q) => { q.use(C.black).bevelBox(0, 0, 0, 0.4, 0.3, 0.03, 0.006); q.use(lit(R, art, 260)); K.card(q, 0, 0, 0.0165, 0.36, 0.26); });
  g.use(C.steel); K.rod(g, [0.24, 0.87, -0.18], [0.24, 2.0, -0.18], 0.014); g.use(tint).bevelBox(0.24, 2.08, -0.18, 0.1, 0.16, 0.1, 0.01); g.use(C.steel).bevelBox(0.62, 0.34, 0, 0.56, 0.68, 0.46, 0.01); g.use(R.mat({ c: '#b58f5f', r: 0.9 })).box(0.62, 0.86, 0, 0.27, 0.34, 0.16, 'Y');
}

/** The store: vegetables and cash points along the windows, aisles that lead away from them, bakery, oven and delicatessen under a gallery with tables. */
export function supermarket(meta: Meta): Room {
  const R = new Room(15, 6.9, 22, 5521, 4050, meta), W = R.w, TOP = R.h, D = R.d, C = K.common(R); R.open = true; R.mirror = false;
  const floor = ['#a9a59c', '#a39f96', '#aeaaa1'].map((c) => R.mat({ layer: 'concrete_wall', c, r: 0.2, size: 5, bump: 0.12 })), joint = R.mat({ c: '#6d6a64', r: 0.9 }), slab = R.mat({ layer: 'concrete_wall', c: '#d3d0c8', r: 0.9, size: 4 }), white = R.mat({ c: '#e4e2db', r: 0.45 }), wall = R.mat({ c: '#d8d5cc', r: 0.85 }), dark = R.mat({ c: INK, r: 0.55 }), oak = R.mat({ layer: 'maple', c: '#c49b67', r: 0.5 }), wood = R.mat({ layer: 'oak_pale', c: '#a8794a', r: 0.65 }), steel = R.mat({ layer: 'metal_brushed', c: '#bfc1c2', m: 1, r: 0.3 }), duct = R.mat({ layer: 'metal_brushed', c: '#b9bbbb', m: 0.85, r: 0.42 }), pane = R.mat({ c: '#e6f2ee', glass: true }), red = R.mat({ c: RED, r: 0.45 }), card = R.mat({ c: PAPER, r: 0.7 }), tile = R.mat({ layer: 'tile_square', c: '#dcdad3', size: 1.6, r: 0.22 });
  const FRONT = -16.6, LOFT = 3.86, back = -D;
  R.fixed(() => again(R, D, (g) => {
    H.pave(R, floor, 0, W, 0, back, 0, { n: [3, 4], joint, gap: 0.008, proud: 0.001 }); g.use(R.mat({ layer: 'concrete_wall', c: '#efeee9', r: 0.9, size: 4 })).quad([0, TOP, back], [W, TOP, back], [W, TOP, 0], [0, TOP, 0]);
    g.use(tile).quad([0, 0, back], [W, 0, back], [W, LOFT, back], [0, LOFT, back]); g.use(wall).quad([0, LOFT, back], [W, LOFT, back], [W, TOP, back], [0, TOP, back]);
    // columns of the new frame, with the wide heads that old warehouses have
    for (const x of [3.75, 11.25]) for (const z of [-6.15, FRONT + 0.32]) { g.use(slab); K.turn(g, x, 0, z, [[0.29, 0], [0.29, TOP - 0.62], [0.34, TOP - 0.58], [0.78, TOP - 0.16], [0.78, TOP]], 22); g.use(dark).cylinder([x, 0, z], [x, 0.14, z], 0.3, 0.3, 22, false); g.use(red).cylinder([x, 2.35, z], [x, 2.5, z], 0.293, 0.293, 22, false); }
    // two ducts across, a pipe of the sprinklers
    for (const [z, y, r] of [[-3.9, 6.2, 0.36], [-11.2, 6.25, 0.32]] as const) { g.use(duct).cylinder([0, y, z], [W, y, z], r, r, 20, false); for (let i = 0; i < 10; i++) g.cylinder([(i + 0.5) * 1.5 - 0.02, y, z], [(i + 0.5) * 1.5 + 0.02, y, z], r + 0.02, r + 0.02, 20, false); for (let i = 0; i < 5; i++) { g.box(i * 3 + 1.5, y - r - 0.05, z, 0.6, 0.14, 0.32); g.use(dark).box(i * 3 + 1.5, y - r - 0.122, z, 0.54, 0.004, 0.26); g.use(duct).cylinder([i * 3 + 0.4, y, z], [i * 3 + 0.4, TOP, z], 0.008, 0.008, 4, false); } } g.use(red); for (const z of [-2.1, -8.4, -14.2]) g.cylinder([0, 6.68, z], [W, 6.68, z], 0.03, 0.03, 7, false);
    // light: long lines away from the windows
    for (let i = 0; i < 5; i++) for (const [z, l] of [[-3.5, 4.4], [-8.4, 4.8], [-13.4, 4.8]] as const) K.linear(R, 0.4 + i * 3, 5.45, z, l, 'z', { lm: 15000, up: 7600, k: 4300, w: 0.09, h: 0.07, body: white });
    // gallery at the back: slab, front with letters, balustrade, slats behind the tables
    g.use(slab).box(W / 2, LOFT - 0.16, (FRONT + back) / 2, W, 0.3, FRONT - back); g.use(oak).box(W / 2, LOFT - 0.2, FRONT + 0.03, W, 0.62, 0.06); for (let i = 0; i < 75; i++) g.box((i + 0.5) * 0.2, LOFT - 0.2, FRONT + 0.075, 0.06, 0.62, 0.03); g.use(white); for (let i = 0; i < 24; i++) { const x = (i + 0.5) * (W / 24); g.use(i % 4 === 3 ? white : wood).box(x, 5.4, back + 0.05, 0.36, 2.5, 0.06); }
    g.use(pane).quad2([0, LOFT + 0.06, FRONT - 0.06], [W, LOFT + 0.06, FRONT - 0.06], [W, LOFT + 1.02, FRONT - 0.06], [0, LOFT + 1.02, FRONT - 0.06]); g.use(steel); K.rod(g, [0, LOFT + 1.08, FRONT - 0.06], [W, LOFT + 1.08, FRONT - 0.06], 0.026, 9); for (let i = 0; i < 10; i++) g.box((i + 0.5) * 1.5, LOFT + 0.54, FRONT - 0.09, 0.03, 1.08, 0.03);
    for (let i = 0; i < 5; i++) K.globe(R, 1.5 + i * 3, 5.75, -18.3, { r: 0.17, k: 2900, lm: 1500 });
  }));
  // the counters under the gallery: a front of glass cases, ovens and shelves on tiles behind, warm lamps, a lit board
  const stand = (x: number, w: number, s: string, kind: 'bread' | 'cheese' | 'meat' | 'fish', bg: string) => R.at(x, 0, -18.1, 0, (g) => {
    g.use(dark).box(0, 0.06, 0, w - 0.1, 0.12, 0.84); g.use(kind === 'bread' ? oak : white).box(0, 0.45, 0, w, 0.66, 0.92); g.use(R.mat({ art: spread(R, kind), r: 0.5 })).quad([-w / 2 + 0.04, 0.82, 0.42], [w / 2 - 0.04, 0.82, 0.42], [w / 2 - 0.04, 1.02, -0.3], [-w / 2 + 0.04, 1.02, -0.3], [[0, 0], [1, 0], [1, 1], [0, 1]]); g.use(pane).quad([-w / 2, 0.78, 0.455], [w / 2, 0.78, 0.455], [w / 2, 1.3, 0.38], [-w / 2, 1.3, 0.38]); g.use(steel).box(0, 1.315, 0.06, w, 0.03, 0.66); for (const e of [-w / 2 + 0.01, w / 2 - 0.01]) g.box(e, 1.05, 0.06, 0.02, 0.5, 0.66); K.led(R, [-w / 2 + 0.05, 1.29, 0.34], [w / 2 - 0.05, 1.29, 0.34], { w: 0.025, lm: 520, k: 3500, n: [0, -1, -0.4] });
    g.use(R.mat({ c: bg, r: 0.5 })).box(0, 3.0, 0.36, w, 0.62, 0.08); g.use(lit(R, words(R, s, 560, 80, bg, '#fff8ea'), 260)); K.card(g, 0, 3.0, 0.4015, w * 0.94, 0.5); for (let i = 0; i < 3; i++) K.pendant(R, -w / 3 + (i * w) / 3, 2.05, 0.1, { r: 0.12, k: 2900, lm: 620, outer: dark, shape: 'dome' });
    // behind: a work table, an oven or shelves
    g.use(steel).box(0, 0.46, -3.45, w - 0.2, 0.9, 0.62); if (kind === 'bread' || kind === 'meat') { g.use(steel).bevelBox(-w / 4, 1.62, -3.4, 1.5, 1.35, 0.8, 0.02); for (const y of [1.3, 1.85]) { g.use(R.mat({ c: '#000000', glow: R.white(2300).map((v) => v * 2.2) as [number, number, number], lamp: true })); K.card(g, -w / 4, y, -2.988, 1.1, 0.26); g.use(dark).box(-w / 4, y - 0.18, -2.985, 1.2, 0.03, 0.03); } }
    for (let j = 0; j < 3; j++) { const y = 1.15 + j * 0.42; g.use(oak).box(w / 4, y, -3.6, w * 0.44, 0.03, 0.3); for (let q = -w * 0.21 + 0.1; q < w * 0.21 - 0.1; q += R.rand(0.17, 0.26)) { g.use(R.mat({ c: R.pick(kind === 'bread' ? ['#b9742f', '#c98a44', '#8a4f1e', '#d9a35c'] : ['#d9c9a8', '#8a4a20', '#e6c86a', '#d8dcdc']), r: 0.6 })).ellipsoid([w / 4 + q, y + 0.075, -3.6], [0.085, 0.062, 0.12], 7, 5); } }
  });
  again(R, 17, () => { stand(2.6, 4.6, 'BAKERY', 'bread', '#6b3f1d'); stand(7.6, 4.5, 'PIZZA & GRILL', 'meat', RED); stand(12.6, 4.6, 'DELI & CHEESE', 'cheese', '#2f4a3a'); });
  again(R, 19, (g) => { // tables along the balustrade
    for (let i = 0; i < 5; i++) { const x = 1.5 + i * 3; R.at(x, LOFT, -17.75, 0, (q) => { K.roundTable(q, oak, dark, { r: 0.36, h: 0.74 }); K.cup(q, C.porcelain, 0.12, 0.74, 0.05); if (i % 2) K.plate(q, C.porcelain, -0.12, 0.74, -0.02); }); for (const s of [-1, 1]) R.at(x + s * 0.68, LOFT, -17.75, s > 0 ? -PI / 2 : PI / 2, (q) => K.shellChair(q, i % 2 ? red : white, wood)); } g.use(white);
  });
  // aisles: painted goods on both sides, real ones on the ends that face the street, a numbered board over each way
  const art = (['box', 'bottle', 'box', 'tin', 'bag', 'box', 'bottle', 'box', 'tin', 'box', 'bag'] as const).map((k) => R.mat({ art: strip(R, k), r: 0.5 })), s1 = F.sheet(R, P.packaging(R, 12, 6, 72, 100, P.BOLD, P.FOODS), 12, 6), bars = F.sheet(R, P.packaging(R, 10, 3, 60, 44, P.BOLD, P.FOODS), 10, 3, 0.25), bags = snacks(R, 7, 2), rail = R.mat({ c: '#e9e5da', r: 0.5 }), grey = R.mat({ c: '#b9b9b2', r: 0.55 });
  again(R, 15, () => { for (let i = 0; i < 5; i++) aisle(R, 1.9 + i * 3, -7.6, 8, 2.1, art, { frame: white, back: grey, rail }, i); });
  again(R, 8, (g) => {
    for (let i = 0; i < 5; i++) R.at(1.9 + i * 3, 0, -7.59, 0, (q) => { q.use(white).box(0, 0.07, 0.24, 0.9, 0.14, 0.46); q.use(grey).box(0, 1.0, 0.012, 0.9, 1.9, 0.02); for (let j = 0; j < 4; j++) { const y = 0.14 + j * 0.44; q.use(white).box(0, y, 0.22, 0.9, 0.02, 0.42); F.stock(R, i % 2 ? bags : s1, -0.43, 0.43, y + 0.01, 0.38, 0.42, { kinds: i % 2 ? ['pouch'] : [(['carton', 'soda', 'tin'] as const)[(i + j) % 3]!], deep: 1, run: [3, 5], cols: ['#c9202a', '#e8a020', '#2c8a43', '#1f6fb5'] }); } q.use(red).box(0, 2.02, 0.23, 0.9, 0.24, 0.03); q.use(lit(R, words(R, ['2 FOR 5', 'NEW', 'SAVE', '3.49', 'FRESH'][i]!, 220, 58, RED, '#fff3dc', 900), 60)); K.card(q, 0, 2.02, 0.2465, 0.88, 0.22); });
    const names = [['PASTA', 'SAUCES', 'RICE'], ['CEREAL', 'COFFEE', 'TEA'], ['SOUP', 'BEANS', 'OIL'], ['SNACKS', 'DRINKS', 'NUTS'], ['BAKING', 'SPICES', 'HONEY']]; for (let i = 0; i < 5; i++) { const x = 0.4 + i * 3, a = P.draw(R, 300, 150, (c, w, h) => { T.fill(c, INK, w, h); c.fillStyle = RED; c.fillRect(0, 0, h * 0.72, h); T.fit(c, String(i + 1), h * 0.36, h * 0.53, h * 0.5, h * 0.76, T.SANS, '#ffffff', 800); names[i]!.forEach((q, j) => T.fit(c, q, h * 0.72 + (w - h * 0.72) / 2, h * (0.23 + j * 0.28), (w - h * 0.72) * 0.82, h * 0.2, T.SANS, '#f4f1e8', 600)); }); g.use(dark).box(x, 3.1, -7.9, 1.42, 0.72, 0.03); g.use(R.mat({ art: a, r: 0.6 })); K.card(g, x, 3.1, -7.884, 1.4, 0.7); g.use(steel); for (const s of [-0.6, 0.6]) K.rod(g, [x + s, 3.46, -7.9], [x + s, 5.45, -7.9], 0.004, 4); }
  });
  // vegetables: two tables, a board of leaves above, cartons of fruit in front
  const sign = P.draw(R, 760, 130, (c: Ctx, w, h) => { T.fill(c, '#2f5a34', w, h); c.fillStyle = '#efe8cf'; foodIcon(c, 0, h * 0.7, h * 0.5, h * 0.3); foodIcon(c, 0, w - h * 0.7, h * 0.5, h * 0.3); T.fit(c, 'FRUIT & VEGETABLES', w / 2, h * 0.54, w * 0.66, h * 0.5, T.SANS, '#f6f0dc', 700); });
  again(R, 6, (g) => { R.at(5.0, 0, -4.55, 0, () => island(R, 6.4, FRUIT, wood, card, 1)); g.use(R.mat({ c: '#2f5a34', r: 0.5 })).box(5.0, 3.15, -4.2, 5.2, 0.86, 0.06); g.use(R.mat({ art: sign, r: 0.5 })); K.card(g, 5.0, 3.15, -4.168, 5.0, 0.8); g.use(steel); for (const s of [-2.2, 2.2]) K.rod(g, [5 + s, 3.58, -4.2], [5 + s, 5.8, -4.2], 0.005, 4); for (let i = 0; i < 4; i++) K.pendant(R, 2.6 + i * 1.6, 2.45, -4.5, { r: 0.17, k: 3000, lm: 1500, outer: dark, shape: 'dome' }); });
  const till = words(R, '1', 60, 60, RED, '#ffffff', 900), till2 = words(R, '2', 60, 60, RED, '#ffffff', 900), one = P.screen(R, 'login', 60, 44);
  R.front(() => again(R, 3, () => {
    R.at(3.2, 0, -1.95, 0, () => island(R, 3.0, FRUIT, wood, card, 0)); R.at(6.7, 0, -2.05, 0, () => island(R, 2.4, FRUIT, wood, card, 3)); R.at(0.95, 0, -1.25, 0.1, () => melons(R)); for (let i = 0; i < 3; i++) R.at(0.62 + i * 0.3, 0, -2.45, i, () => flowers(R, [['#d83a56', '#f0a9b5', '#f7e3e3'], ['#e8b63a', '#f4e3a0', '#e07a2f'], ['#8a5ab0', '#c9a9dc', '#f2edf4']][i]!, 3));
    R.at(11.0, 0, -2.5, 0, () => checkout(R, s1, bars, RED, till, false)); R.at(12.75, 0, -2.5, 0, () => checkout(R, s1, bars, RED, till2, false)); for (let i = 0; i < 2; i++) R.at(9.05, 0, -1.2 - i * 0.28, 0, () => cart(R, RED)); R.at(9.75, 0, -1.1, 0.1, () => basketPile(R, 8, RED)); R.at(14.25, 0, -1.6, -PI / 2, () => alone(R, red, one)); R.at(14.25, 0, -3.1, -PI / 2, () => alone(R, red, one));
  }));
  R.at(4.35, 0, -9.4, PI, () => cart(R, RED)); R.at(9.65, 0, -11.2, 0.1, () => cart(R, RED));
  R.fixed(() => again(R, 9, () => exitSign(R, 14.2, -15.6, 3.3)));
  // who is there
  const staff = { staff: true }; R.spot('counter', 11.62, 2.65, -PI / 2, staff); R.spot('counter', 13.37, 2.65, -PI / 2, staff); R.spot('work', 8.3, 2.3, PI / 2, staff); R.spot('counter', 2.4, 19.3, 0, { staff: true, role: 'chef' }); R.spot('counter', 7.9, 19.3, 0.1, { staff: true, role: 'chef' }); R.spot('counter', 12.4, 19.3, 0, staff);
  R.spot('browse', 2.6, 0.75, PI); R.spot('browse', 4.1, 0.8, PI); R.spot('browse', 6.6, 0.8, PI); R.spot('browse', 3.6, 3.15, 0); R.spot('browse', 6.2, 3.25, 0); R.spot('browse', 4.9, 5.75, 0); R.spot('queue', 10.35, 2.5, PI / 2 + 0.3); R.spot('queue', 10.35, 3.5, 0); R.spot('queue', 10.4, 4.3, 0); R.spot('queue', 12.05, 2.6, PI / 2 + 0.3); R.spot('queue', 12.1, 3.6, 0); R.spot('play', 13.68, 1.6, PI / 2); R.spot('play', 13.68, 3.1, PI / 2);
  R.spot('browse', 4.05, 8.6, PI / 2 + 0.2); R.spot('browse', 9.4, 10.2, -PI / 2); R.spot('browse', 6.75, 9.3, -PI / 2); R.spot('browse', 12.6, 8.8, -PI / 2); R.spot('phone', 0.4, 9.7, 0.4); R.spot('order', 2.2, 17.05, PI); R.spot('order', 8.0, 17.05, PI); R.spot('queue', 12.8, 17.0, PI);
  for (let i = 0; i < 5; i++) for (const s of [-1, 1]) if ((i + s) % 3) R.spot('table', 1.5 + i * 3 + s * 0.7, 17.75, s > 0 ? -PI / 2 : PI / 2, { y: LOFT });
  R.walk([[-99, 0, 6.5], [99, 0, 6.5]]); R.walk([[99, 0, 6.9], [-99, 0, 6.9]]); R.walk([[-99, 0, 6.6], [3.4, 0, 6.8], [3.4, 0, 15.8], [99, 0, 16.3]]); R.walk([[99, 0, 16.2], [6.4, 0, 16.2], [6.4, 0, 6.9], [-99, 0, 6.7]]); R.walk([[-99, LOFT, 20.4], [99, LOFT, 20.4]], { when: [8, 21] });
  R.ambient = [0.05, 0.054, 0.06]; R.ev = 0.1; R.way = 9.0; return R;
}

/** The hall at street level: two escalators and a lift up to the store, trolleys, flowers, the counter where orders are picked up. */
export function storehall(meta: Meta): Room {
  const R = new Room(15, 5.4, 12, 5532, 3950, meta), W = R.w, D = R.d, C = K.common(R), g = R.g, RISE = 6.13, RUN = rideRun(RISE), HIGH = 9; R.whole = true; R.mirror = false; R.top = HIGH;
  const floor = ['#b5b1a8', '#aeaaa1', '#bab6ad'].map((c) => R.mat({ layer: 'terrazzo_fine', c, r: 0.14 })), joint = R.mat({ c: '#77736b', r: 0.8 }), white = R.mat({ c: '#e6e4dd', r: 0.5 }), wall = R.mat({ c: '#d9d5ca', r: 0.8 }), dark = R.mat({ c: INK, r: 0.5 }), oak = R.mat({ layer: 'maple', c: '#c49b67', r: 0.5 }), steel = R.mat({ layer: 'metal_brushed', c: '#bfc1c2', m: 1, r: 0.3 }), pane = R.mat({ c: '#e6f2ee', glass: true }), red = R.mat({ c: RED, r: 0.45 }), wood = R.mat({ layer: 'oak_pale', c: '#a8794a', r: 0.65 });
  const Z1 = -7.2, Z2 = -8.9, CUT = -5.9; // the two escalators; where the ceiling opens up to the store
  R.fixed(() => {
    H.pave(R, floor, 0, W, 0, -D, 0, { n: [6, 5], joint, gap: 0.006, proud: 0.001 }); g.use(white).quad([0, R.h, CUT], [W, R.h, CUT], [W, R.h, 0], [0, R.h, 0]); g.use(wall).quad([0, R.h, CUT], [W, R.h, CUT], [W, HIGH, CUT], [0, HIGH, CUT]); g.quad([0, HIGH, -D], [W, HIGH, -D], [W, HIGH, CUT], [0, HIGH, CUT]);
    // side walls, the back in tiles of wood with a picture of fruit as wide as the hall
    g.use(wall).quad([0, 0, 0], [0, 0, -D], [0, HIGH, -D], [0, HIGH, 0]); g.quad([W, 0, -D], [W, 0, 0], [W, HIGH, 0], [W, HIGH, -D]); g.use(oak).quad([0, 0, -D], [W, 0, -D], [W, HIGH, -D], [0, HIGH, -D]); const big = P.art(R, 'fruit', 1000, 330, ['#d8643c', '#e7b04a', '#7f9a4a', '#f0e8d6', '#b8322b', '#c9d2a8']); g.use(R.mat({ art: big, r: 0.6 })).quad([0.5, 3.2, -D + 0.05], [W - 0.5, 3.2, -D + 0.05], [W - 0.5, 7.9, -D + 0.05], [0.5, 7.9, -D + 0.05], [[0, 0], [1, 0], [1, 1], [0, 1]]); g.use(dark); g.box(W / 2, 3.17, -D + 0.05, W - 0.94, 0.06, 0.1); g.box(W / 2, 7.93, -D + 0.05, W - 0.94, 0.06, 0.1);
    // boards of maple on the wall behind the carts, three pictures on them
    g.use(oak); for (let i = 0; i < 34; i++) g.box(W - 0.02, 1.7, -0.5 - i * 0.15, 0.04, 3.4, 0.1);
    for (let i = 0; i < 3; i++) { const col = ['#e07a24', '#b8241f', '#5a9248'][i]!, a = P.draw(R, 300, 400, (c, w, h) => { T.fill(c, '#f1ead9', w, h); c.fillStyle = col; c.beginPath(); c.arc(w / 2, h * 0.42, w * 0.33, 0, TAU); c.fill(); c.fillStyle = '#3f7a3a'; c.beginPath(); c.ellipse(w * 0.6, h * 0.15, w * 0.14, w * 0.06, -0.5, 0, TAU); c.fill(); c.fillStyle = 'rgba(255,255,255,.35)'; c.beginPath(); c.arc(w * 0.4, h * 0.33, w * 0.07, 0, TAU); c.fill(); T.fit(c, ['FRESH TODAY', 'IN SEASON', 'GROWN NEARBY'][i]!, w / 2, h * 0.86, w * 0.84, h * 0.09, T.SANS, INK, 800); }); g.use(R.mat({ art: a, r: 0.5 })); const z = -1.35 - i * 1.65, X = W - 0.05; g.quad([X, 1.5, z + 0.6], [X, 1.5, z - 0.6], [X, 3.1, z - 0.6], [X, 3.1, z + 0.6], [[1, 0], [0, 0], [0, 1], [1, 1]]); }
    // light: lines in the ceiling, a bright edge around the opening
    for (const z of [-1.1, -2.7, -4.3]) K.linear(R, W / 2, R.h - 0.12, z, W - 1.2, 'x', { lm: 21000, k: 4000, w: 0.1, h: 0.1, body: white, hung: false }); K.led(R, [0.1, R.h + 0.25, CUT - 0.05], [W - 0.1, R.h + 0.25, CUT - 0.05], { w: 0.05, lm: 1400, k: 3500, n: [0, -0.6, -0.8] }); for (const x of [2.6, 6.2, 9.8, 13.2]) K.linear(R, x, 7.7, -8.6, 4.4, 'z', { lm: 9000, k: 4000, w: 0.1, h: 0.08, body: white, hung: false }); g.use(red).box(W / 2, R.h + 0.02, CUT + 0.03, W, 0.36, 0.06);
    exitSign(R, 13.9, -11.8, 2.75);
  });
  // up at x = 0.8, foot at the right
  const foot = 14.35; for (const [z, up] of [[Z1, 1], [Z2, -1]] as const) H.ride(R, { at: [foot, 0, -z], yaw: -PI / 2, rise: RISE, up }, { steel }); g.use(steel).box(foot - RUN - 0.55, RISE - 0.16, (Z1 + Z2) / 2 - 0.2, 1.1, 0.3, 4.4); g.use(pane).quad2([0, RISE + 0.05, CUT - 0.4], [foot - RUN - 0.05, RISE + 0.05, CUT - 0.4], [foot - RUN - 0.05, RISE + 1.02, CUT - 0.4], [0, RISE + 1.02, CUT - 0.4]);
  // boards over the way up, the lift behind, a counter for orders at the left
  const way = P.draw(R, 760, 120, (c, w, h) => { T.fill(c, INK, w, h); c.fillStyle = RED; c.fillRect(0, 0, h * 1.1, h); c.strokeStyle = '#ffffff'; c.lineWidth = 11; c.lineCap = 'round'; c.lineJoin = 'round'; c.beginPath(); c.moveTo(h * 0.77, h * 0.74); c.lineTo(h * 0.33, h * 0.28); c.moveTo(h * 0.67, h * 0.27); c.lineTo(h * 0.32, h * 0.27); c.lineTo(h * 0.32, h * 0.62); c.stroke(); T.fit(c, 'GROCERIES  UPSTAIRS', w * 0.57, h * 0.54, w * 0.76, h * 0.46, T.SANS, '#f6f2e8', 700); }); g.use(dark).box(10.4, 3.55, -6.05, 4.7, 0.78, 0.06); g.use(lit(R, way, 200)); K.card(g, 10.4, 3.55, -6.018, 4.6, 0.7); g.use(steel); for (const s of [-1.9, 1.9]) K.rod(g, [10.4 + s, 3.94, -6.05], [10.4 + s, R.h, -6.05], 0.008, 5);
  R.at(2.0, 0, -D + 0.02, 0, () => H.lift(R, { leaf: steel, frame: dark, w: 1.3, h: 2.4, k: 3600 })); R.at(4.2, 0, -D + 0.02, 0, () => H.lift(R, { leaf: steel, frame: dark, w: 1.3, h: 2.4, k: 3600, call: false }));
  R.onWall('l', 3.4, 0, (q) => { q.use(oak).box(0, 0.5, 1.35, 3.6, 1.0, 0.6); q.use(white).bevelBox(0, 1.02, 1.35, 3.7, 0.05, 0.7, 0.01); q.use(R.mat({ art: words(R, 'ORDER PICKUP', 420, 60, RED, '#fff6e6'), r: 0.5 })); K.card(q, 0, 0.52, 1.6525, 2.6, 0.36); R.at(-0.8, 1.045, 1.35, 0, () => F.till(R, P.screen(R, 'dash', 110, 76))); q.use(dark).box(0, 2.72, 0.06, 3.8, 0.5, 0.08); q.use(lit(R, words(R, 'PICKUP', 380, 60, INK, '#ffffff'), 260)); K.card(q, 0, 2.72, 0.1025, 3.0, 0.42); for (let j = 0; j < 4; j++) { q.use(white).box(0, 0.5 + j * 0.5, 0.2, 3.6, 0.03, 0.38); for (let i = 0; i < 9; i++) { if (R.r() < 0.25) continue; q.use(R.mat({ c: R.pick(['#b58f5f', '#a67f52', '#c8a377']), r: 0.9 })).box(-1.6 + i * 0.4 + R.rand(-0.03, 0.03), 0.68 + j * 0.5, 0.2, 0.28, R.rand(0.26, 0.34), 0.2, 'Y'); } } });
  R.front(() => {
    for (let i = 0; i < 7; i++) R.at(13.9, 0, -0.95 - i * 0.29, 0, () => cart(R, RED)); for (let i = 0; i < 5; i++) R.at(13.15, 0, -0.95 - i * 0.29, 0, () => cart(R, RED)); g.use(steel); K.rod(g, [12.75, 0.55, -0.5], [12.75, 0.55, -3.1], 0.022, 8); for (const z of [-0.5, -1.8, -3.1]) K.rod(g, [12.75, 0, z], [12.75, 0.55, z], 0.02, 8); R.at(12.2, 0, -1.0, 0.1, () => basketPile(R, 10, RED)); R.at(12.2, 0, -1.6, -0.06, () => basketPile(R, 7, RED));
    R.at(5.2, 0, -1.4, 0, (q) => { q.use(wood); q.box(0, 0.24, -0.3, 2.6, 0.48, 0.42); q.box(0, 0.12, 0.12, 2.6, 0.24, 0.42); const cols = [['#d83a56', '#f0a9b5', '#f7e3e3'], ['#e8b63a', '#f4e3a0', '#e07a2f'], ['#8a5ab0', '#c9a9dc', '#f2edf4'], ['#f2efe6', '#f7f2d8', '#cfe0b0'], ['#e0562f', '#f0b13a', '#b3271e']]; for (let i = 0; i < 6; i++) { R.at(-1.05 + i * 0.42, 0.48, -0.3, i, () => flowers(R, cols[i % 5]!, 3)); R.at(-1.05 + i * 0.42, 0.24, 0.12, i + 3, () => flowers(R, cols[(i + 2) % 5]!, 3)); } }); R.at(10.4, 0, -2.2, 0, () => island(R, 2.4, FRUIT, wood, R.mat({ c: PAPER, r: 0.7 }), 2)); R.at(3.0, 0, -1.2, 0.15, () => melons(R));
  });
  R.at(7.35, 0, -5.0, 0, () => H.totem(R, P.draw(R, 200, 560, (c, w, h) => { T.fill(c, PAPER, w, h); c.fillStyle = RED; c.fillRect(0, 0, w, h * 0.13); T.fit(c, 'STORE GUIDE', w / 2, h * 0.07, w * 0.8, h * 0.05, T.SANS, '#ffffff', 700); ([['M', 'SEATING'], ['2', 'GROCERIES'], ['2', 'BAKERY'], ['1', 'PHARMACY'], ['1', 'PICKUP']] as const).forEach(([a, b], i) => { const y = h * (0.24 + i * 0.13); T.fit(c, a, w * 0.16, y, w * 0.14, h * 0.07, T.SANS, RED, 800); T.fit(c, b, w * 0.6, y, w * 0.6, h * 0.045, T.SANS, INK, 600); }); }), dark, { nits: 190 }));
  R.spot('counter', 0.62, 3.0, PI / 2, { staff: true }); R.spot('guard', 8.4, 3.6, 0.3, { staff: true, role: 'security' }); R.spot('work', 9.0, 2.2, PI / 2, { staff: true }); R.spot('order', 2.5, 2.7, -PI / 2); R.spot('queue', 2.6, 3.9, -PI / 2 - 0.4); R.spot('browse', 4.8, 0.62, PI); R.spot('browse', 6.0, 0.66, PI); R.spot('browse', 10.2, 1.05, PI); R.spot('read', 7.35, 4.1, PI); R.spot('wait', 3.0, 10.6, PI); R.spot('phone', 6.4, 3.4, 0.5); R.spot('browse', 10.8, 3.4, 0);
  const arrive = 1.0, top = foot - RUN; R.walk([[8.0, 0, 0.3], [8.2, 0, 2.6], [11.6, 0, 5.2], [14.6, 0, 5.8], [14.75, 0, 7.2], [foot, 0, 7.2, 0.5], [top, RISE, 7.2], [arrive - 0.4, RISE, 7.2]]); R.walk([[arrive - 0.4, RISE, 8.9], [top, RISE, 8.9, 0.5], [foot, 0, 8.9], [14.75, 0, 8.6], [14.7, 0, 5.4], [11.8, 0, 4.7], [8.0, 0, 2.4], [7.6, 0, 0.3]]); R.walk([[7.8, 0, 0.3], [7.9, 0, 3.4], [3.0, 0, 5.4], [2.2, 0, 11.4]]);
  R.ambient = [0.05, 0.054, 0.06]; R.ev = 0; R.way = 7.8; return R;
}

export const ROOMS: Record<string, (meta: Meta) => Room> = { supermarket, storehall };
