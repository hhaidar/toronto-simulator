/**
 * The bins on wheels that the City gives to houses and parks, in its own sizes: a wide collar on a narrower body, a channel in front with the bar that
 * the truck grips, two wheels at the back. The green one for kitchen waste is a make of its own, small and with a dial on its lid that raccoons cannot turn.
 */
import { Geo, m4, type V2, type V3 } from '../../core/geo.ts';
import { defineMaterial } from '../../core/materials.ts';
import { arrows, core, sack, word } from './bin-signs.ts';
import type { Kit, PropSpec } from './kit.ts';
import { P } from './mats.ts';

const TAU = Math.PI * 2;
const plastic = (name: string, color: V3, tint = false): number => defineMaterial(`cart.${name}`, { color, rough: 0.66, ...(tint ? { tint } : {}) });
/** Takes the colour of the place: the carts of shops and restaurants. */ const ANY = plastic('any', [0.95, 0.95, 0.95], true);
export const BLUE = plastic('blue', [0.05, 0.27, 0.6]), BLACK = plastic('black', [0.125, 0.13, 0.14]);
const GREEN = plastic('green', [0.17, 0.44, 0.17]), TYRE = defineMaterial('cart.tyre', { color: [0.1, 0.1, 0.102], rough: 0.8 }), HUB = defineMaterial('cart.hub', { color: [0.15, 0.15, 0.155], rough: 0.66 }), DARK = defineMaterial('cart.dark', { color: [0.04, 0.04, 0.045], rough: 0.9, noSnow: true });
export const LETTERS = defineMaterial('cart.letters', { color: [0.85, 0.86, 0.85], rough: 0.7 }), BAR = defineMaterial('cart.bar', { color: [0.78, 0.78, 0.76], rough: 0.64 });

/** A closed outline at one height: straight sides with round corners, the front (−Z) bowed by `bow`, in its middle a channel `deep` deep. Runs so that a loft from the ground up looks outwards. */
export interface Ring { y: number; hw: number; zf: number; zb: number; r: number; bow?: number; back?: number; deep?: number; /** half width of the channel */ slot?: number; /** height of the channel's floor, where the body is cut out between its feet */ lift?: number }
export function ring(q: Ring, n: { front: number; corner: number; end: number; slot?: boolean }): V3[] {
  const o: V3[] = [], { y, hw, zf, zb, r, bow = 0, back = 0 } = q, inn = hw - r, front = (x: number): number => zf + bow * (1 - (x / hw) ** 2), rear = (x: number): number => zb + back * (1 - (x / hw) ** 2), a = front(inn), b = rear(inn);
  if (n.slot) { const c = q.slot ?? 0.1, e = 0.012; for (const x of [inn, c + e, c, -c, -c - e, -inn]) { const low = Math.abs(x) <= c + 1e-6; o.push([x, y + (low ? (q.lift ?? 0) : 0), -(front(x) - (low ? (q.deep ?? 0) : 0))]); } } else for (let i = 0; i <= n.front; i++) { const x = inn - (2 * inn * i) / n.front; o.push([x, y, -front(x)]); }
  const turn = (cx: number, cz: number, from: number): void => { for (let i = 1; i <= n.corner; i++) { const t = from + (i / n.corner) * (TAU / 4); o.push([cx - Math.sin(t) * r, y, cz - Math.cos(t) * r]); } };
  turn(-inn, -(a - r), 0); for (let i = 1; i <= n.end; i++) o.push([-hw, y, -(a - r) + ((a + b - 2 * r) * i) / n.end]);
  turn(-inn, b - r, TAU / 4); const m = n.slot ? 2 : n.front; for (let i = 1; i <= m; i++) { const x = -inn + (2 * inn * i) / m; o.push([x, y, rear(x)]); }
  turn(inn, b - r, TAU / 2); for (let i = 1; i <= n.end; i++) o.push([hw, y, b - r - ((a + b - 2 * r) * i) / n.end]);
  turn(inn, -(a - r), (TAU * 3) / 4); o.pop(); return o;
}
/** Joins rings from the ground up to a wall and rounds it, except where it bends by more than `crease` degrees; `top` closes it at a height over (x, z). */
export function shell(k: Kit, mat: number, rings: V3[][], crease = 34, top?: (x: number, z: number) => number): void {
  const g = new Geo().use(mat); g.loft(rings, { closed: true }); if (top) g.cap(rings.at(-1)!.flatMap(([x, , z]) => [x, z]), top); k.g.append(g.smooth(crease)); k.mat(mat);
}

export interface Cart {
  /** Outer width, depth and height, metres: the City's own figures. */ size: V3; body: number; lid?: number;
  /** A dome over the lid instead of a flat one: with a round hole for cans and bottles or a wide mouth. */ dome?: 'round' | 'wide';
  /** Draws on the sides, in a plane whose origin is the middle of the collar. */ side?: (k: Kit) => void; /** Draws on the face of the hood, around its mouth. */ mouth?: (k: Kit) => void;
  /** Only the tub, open above, or only the lid, for a cart that somebody opens. */ part?: 'tub' | 'lid';
}
/** Large, as the figures of the outline below are meant; the others are stretched from it, but for their wheels. */
const LARGE: V3 = [0.678, 0.714, 1.031];
export const MEDIUM: V3 = [0.513, 0.584, 0.994], HUGE: V3 = [0.729, 0.857, 1.146];

function wheel(k: Kit, s: number, x: number, z: number, r: number): void {
  if (!k.mid) { const n = 6, g = k.mat(TYRE).g, b = g.vertexCount; for (let i = 0; i < n; i++) { const a = (i / n) * TAU; g.v([s * x, r + Math.sin(a) * r, z + Math.cos(a) * r], [s, 0, 0]); } for (let i = 1; i < n - 1; i++) if (s > 0) g.tri(b, b + i + 1, b + i); else g.tri(b, b + i, b + i + 1); return; }
  k.at([s, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, s * x, r, z, 1], (q) => {
    q.mat(TYRE).turnX([[r * 0.72, -0.046], [r * 0.94, -0.046], [r, -0.038], [r, -0.008], [r * 0.94, 0], [r * 0.72, 0]], 22); if (!q.near) { q.mat(HUB).at(m4.rotY(TAU / 4), (h) => h.dot(0, 0, r * 0.76, -0.004, 22)); return; }
    q.mat(HUB).at(m4.rotY(TAU / 4), (h) => { h.dot(0, 0, r * 0.74, -0.022, 20); h.prism('z', Array.from({ length: 12 }, (_, i): V2 => [Math.cos((i / 12) * TAU) * r * 0.24, Math.sin((i / 12) * TAU) * r * 0.24]), -0.022, 0.002, { bevel: 0.003 }); for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU + 0.3; h.at(m4.rotZ(a), (p) => p.box(r * 0.48, 0, -0.012, r * 0.56, r * 0.2, 0.018, 0.004)); } });
  });
}

/** One cart, its front to −Z, standing on y = 0. */
export function wheeled(k: Kit, o: Cart): void {
  const S: V3 = [o.size[0] / LARGE[0], o.size[1] / LARGE[1], o.size[2] / LARGE[2]], [sx, sz, sy] = S, lid = o.lid ?? o.body, R = 0.128 * Math.min(1.12, sy), rim = 0.905 * sy;
  if (!k.mid) { // tub, collar and lid: three boxes without the faces nobody sees
    const frus = (y0: number, w0: number, a0: number, b0: number, y1: number, w1: number, a1: number, b1: number, top: boolean): void => { const c = (y: number, w: number, a: number, b: number): V3[] => [[w, y, a], [-w, y, a], [-w, y, b], [w, y, b]], l = c(y0, w0, a0, b0), h = c(y1, w1, a1, b1); for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; k.g.quad(l[i]!, l[j]!, h[j]!, h[i]!); } if (top) k.g.quad(h[1]!, h[2]!, h[3]!, h[0]!); };
    if (o.dome) { k.mat(o.body); frus(0, 0.225 * sx, -0.23 * sz, 0.14 * sz, rim + 0.03, 0.33 * sx, -0.35 * sz, 0.28 * sz, false); k.mat(lid); frus(rim + 0.03, 0.3 * sx, -0.34 * sz, 0.26 * sz, rim + 0.262, 0.2 * sx, -0.3 * sz, -0.13 * sz, true); k.mat(DARK).front(0, rim + 0.145, -0.336 * sz, (q) => (o.dome === 'wide' ? q.rect(-0.19 * sx, -0.07, 0.38 * sx, 0.14) : q.rect(-0.05, -0.05, 0.1, 0.1))); return; }
    const hat = (): void => { k.mat(lid); frus(rim, 0.339 * sx, -0.362 * sz, 0.284 * sz, rim + 0.075, 0.29 * sx, -0.31 * sz, 0.25 * sz, true); }; if (o.part === 'lid') { hat(); return; }
    k.mat(o.body); frus(0, 0.225 * sx, -0.23 * sz, 0.14 * sz, 0.6 * sy, 0.285 * sx, -0.3 * sz, 0.25 * sz, false); frus(0.6 * sy, 0.306 * sx, -0.318 * sz, 0.262 * sz, rim, 0.318 * sx, -0.338 * sz, 0.272 * sz, false);
    if (o.part !== 'tub') hat();
    for (const s of [-1, 1]) wheel(k, s, 0.29 * sx, 0.2 * sz, R); return;
  }
  const n = { front: k.pick(4, 1, 1), corner: k.pick(4, 1, 1), end: k.pick(2, 1, 1), slot: k.near }, at = (y: number, hw: number, zf: number, zb: number, r = 0.055, deep = 0, lift = 0): V3[] => ring({ y: y * sy, hw: hw * sx, zf: zf * sz, zb: zb * sz, r: r * Math.min(sx, sz), deep: deep * sz, slot: 0.1 * sx, lift }, n);
  // the body: narrow at the feet, a shoulder at three fifths of its height, the collar above it, a flange under the lid
  if (o.part !== 'lid') shell(k, o.body, k.near ? [at(0, 0.205, 0.215, 0.09, 0.05, 0.045, 0.05), at(0.022, 0.222, 0.23, 0.108, 0.055, 0.046, 0.032), at(0.3, 0.245, 0.256, 0.205, 0.055, 0.046), at(0.5, 0.26, 0.276, 0.236, 0.055, 0.046), at(0.525, 0.262, 0.279, 0.239, 0.055, 0), at(0.578, 0.266, 0.284, 0.243, 0.055, 0), at(0.618, 0.295, 0.31, 0.258, 0.05, 0), at(0.635, 0.3, 0.314, 0.26, 0.05, 0), at(0.872, 0.313, 0.332, 0.27, 0.05, 0), at(0.878, 0.324, 0.344, 0.28, 0.055, 0), at(0.903, 0.326, 0.346, 0.282, 0.055, 0)] : [at(0, 0.215, 0.225, 0.1), at(0.3, 0.245, 0.256, 0.205), at(0.578, 0.266, 0.284, 0.243), at(0.625, 0.298, 0.312, 0.259), at(0.9, 0.318, 0.338, 0.274)], 34);
  // the lid: a skirt over the flange, a slope, a raised field that sheds the rain to the front
  const fall = (y: number) => (_x: number, z: number): number => (y + 0.026 * (z / (0.3 * sz))) * sy, tip = (l: V3[]): V3[] => l.map(([x, y, z]): V3 => [x, y + 0.026 * sy * (z / (0.3 * sz)) * Math.min(1, (y - rim) / (0.05 * sy)), z]);
  if (o.dome) dome(k, o.dome, lid, S, rim, o.mouth); else if (o.part !== 'tub') shell(k, lid, k.near ? [at(0.893, 0.332, 0.352, 0.284, 0.06), at(0.899, 0.339, 0.361, 0.287, 0.065), at(0.921, 0.339, 0.361, 0.287, 0.065), at(0.934, 0.329, 0.35, 0.28, 0.065), tip(at(0.966, 0.283, 0.292, 0.24, 0.05)), tip(at(0.968, 0.272, 0.28, 0.23, 0.05)), tip(at(0.988, 0.262, 0.268, 0.222, 0.045))] : [at(0.895, 0.337, 0.359, 0.286, 0.06), at(0.925, 0.336, 0.358, 0.285, 0.06), tip(at(0.98, 0.27, 0.278, 0.23, 0.05))], 30, fall(k.near ? 0.988 : 0.98)); if (o.part === 'lid') return;
  // hinge and handle at the back, wheels on their axle
  const hy = 0.925 * sy, hz = 0.287 * sz, hx = 0.2 * sx; k.mat(o.body).tube(k.fillet([[-hx, hy - 0.04, hz - 0.03], [-hx, hy, hz + 0.062 * sz], [hx, hy, hz + 0.062 * sz], [hx, hy - 0.04, hz - 0.03]], 0.03), 0.0145, 8);
  for (const s of [-1, 1]) wheel(k, s, 0.312 * sx, 0.2 * sz, R); k.mat(HUB).cyl([-0.3 * sx, R, 0.2 * sz], [0.3 * sx, R, 0.2 * sz], 0.011, 0.011, 6, false); k.mat(o.body).box(0, R + 0.02, 0.15 * sz, 0.4 * sx, 0.11, 0.1 * sz, 0.012);
  // the bar for the truck in its channel, the apron under the front of the lid
  const bz = -k.pick(0.248, 0.274, 0) * sz; k.mat(BAR).cyl([-0.108 * sx, 0.385 * sy, bz], [0.108 * sx, 0.385 * sy, bz], 0.0115, 0.0115, 10, false);
  if (!k.near) { k.mat(DARK).front(0, 0, -0.274 * sz, (q) => q.poly([[-0.09 * sx, 0.44 * sy], [0.09 * sx, 0.44 * sy], [0.09 * sx, 0.49 * sy], [-0.09 * sx, 0.49 * sy]])); if (o.side) sides(k, o, S); return; }
  k.mat(o.body).prism('z', [[-0.155 * sx, 0.882 * sy], [-0.118 * sx, 0.768 * sy], [0.118 * sx, 0.768 * sy], [0.155 * sx, 0.882 * sy]], -0.366 * sz, -0.3 * sz, { bevel: 0.008, crease: 30 }); k.mat(DARK).front(0, 0.774 * sy, -0.3705 * sz, (q) => { for (const x of [-0.088, -0.044, 0, 0.044, 0.088]) q.poly([[(x - 0.014) * sx, 0.012], [(x + 0.014) * sx, 0.012], [(x + 0.014) * sx, 0.05 * sy], [(x - 0.014) * sx, 0.05 * sy]]); });
  // a number and its stripes below the apron, worn white
  k.mat(LETTERS).front(0, 0.69 * sy, -0.3245 * sz, (q) => { q.print(-0.1 * sx, 0.012, 0.1 * sx, 0.02, 1, Math.round(o.size[1] * 1000), 0, 0.05); for (let i = 0; i < 9; i++) q.rect((0.012 + i * 0.009) * sx, -0.008, (i % 3 ? 0.003 : 0.0055) * sx, 0.02); });
  sides(k, o, S);
}
/** Words on both sides of the collar; it leans outwards by a hair. */
function sides(k: Kit, { side }: Cart, [sx, , sy]: V3): void { if (side) for (const s of [-1, 1]) k.at(m4.mul(m4.translate(s * (0.3075 * sx + 0.0045), 0.755 * sy, -0.025), m4.mul(m4.rotY((s * TAU) / 4), m4.rotX((0.0548 * sx) / sy))), (q) => side(q)); }

/** The hood of the park carts: steep in front where one throws things in, running out flat to the hinge. */
function dome(k: Kit, kind: 'round' | 'wide', mat: number, [sx, sz]: V3, rim: number, mouth?: (k: Kit) => void): void {
  const n = { front: k.pick(4, 1, 1), corner: k.pick(5, 2, 1), end: k.pick(2, 1, 1) }, at = (y: number, hw: number, zf: number, zb: number, r: number): V3[] => ring({ y: rim + y, hw: hw * sx, zf: zf * sz, zb: zb * sz, r: r * Math.min(sx, sz) }, n);
  shell(k, mat, k.near ? [at(-0.012, 0.332, 0.356, 0.284, 0.06), at(-0.004, 0.341, 0.367, 0.288, 0.065), at(0.024, 0.341, 0.367, 0.288, 0.065), at(0.04, 0.327, 0.352, 0.276, 0.065), at(0.05, 0.29, 0.336, 0.25, 0.07), at(0.09, 0.276, 0.331, 0.2, 0.075), at(0.15, 0.262, 0.325, 0.105, 0.08), at(0.205, 0.246, 0.319, 0.0, 0.08), at(0.238, 0.23, 0.31, -0.075, 0.075), at(0.256, 0.208, 0.292, -0.125, 0.065), at(0.263, 0.178, 0.266, -0.15, 0.05)] : [at(-0.01, 0.338, 0.364, 0.286, 0.06), at(0.03, 0.336, 0.362, 0.284, 0.06), at(0.05, 0.29, 0.336, 0.25, 0.07), at(0.15, 0.262, 0.325, 0.105, 0.08), at(0.225, 0.236, 0.314, -0.045, 0.075), at(0.262, 0.19, 0.275, -0.145, 0.05)], 34, () => rim + (k.near ? 0.263 : 0.262));
  // the mouth lies in the steep face, which leans back a little
  k.at(m4.mul(m4.translate(0, rim + 0.142, -0.3275 * sz), m4.mul(m4.rotY(Math.PI), m4.rotX(-0.11 * sz))), (q) => {
    if (kind === 'wide') { const h = q.rr(0.4 * sx, 0.152, 0.03, 4); mouth?.(q); if (q.near) q.mat(mat).prism('z', q.rr(0.425 * sx, 0.177, 0.04, 4), -0.02, 0.006, { bevel: 0.005 }); q.mat(DARK).poly(h, 0.0105); return; }
    if (q.near) q.mat(mat).torus([0, 0, 0.002], [0, 0, 1], 0.064, 0.008, 22, 6); q.mat(DARK).dot(0, 0, 0.061, 0.005, 22);
    for (const s of [-1, 1]) q.mat(LETTERS).rect(s * 0.142 * sx - 0.043, -0.072, 0.086, 0.14, 0.006); mouth?.(q);
  });
}

const CAPS = { align: 'c', weight: 1.15 } as const;
const sided = (sign: (k: Kit) => void, name: string, h: number, below = ''): ((k: Kit) => void) => (k) => { k.mat(LETTERS); sign(k); word(k, name, 0, -0.058, h, { ...CAPS, keep: true }); if (below) word(k, below, 0, -0.088, h * 0.62, CAPS); };

/** Outside shops and behind restaurants: any colour, and nothing on it but its number. */
export const cart: PropSpec = { lodDist: [12, 40], maxDist: 260, solid: 0.33, build(k) { wheeled(k, { size: LARGE, body: ANY }); } };
/** Recycling, the widest thing before most houses. */
export const cart_blue: PropSpec = { lodDist: [12, 40], maxDist: 260, solid: 0.33, build(k) { wheeled(k, { size: LARGE, body: BLUE, side: sided((q) => arrows(q, 0, 0.034, 0.056), 'RECYCLING ONLY', 0.031) }); } };
/** Garbage: people pay by size, so it is mostly the slim one. */
export const GARBAGE: Cart = { size: MEDIUM, body: BLACK, side: sided((q) => sack(q, 0, -0.012, 0.095), 'GARBAGE', 0.031) };
export const cart_black: PropSpec = { lodDist: [12, 40], maxDist: 260, solid: 0.27, build(k) { wheeled(k, GARBAGE); } };

/** The green bin, 48 × 61 × 97 cm: a round front, a lid that hangs over, and in the front of the lid the dial that locks it. */
export const cart_green: PropSpec = {
  lodDist: [12, 40], maxDist: 260, solid: 0.26,
  build(k) {
    const R = 0.12, top = 0.905; if (!k.mid) {
      const q = (y0: number, w0: number, a0: number, b0: number, y1: number, w1: number, a1: number, b1: number, cap: boolean): void => { const c = (y: number, w: number, a: number, b: number): V3[] => [[w * 0.62, y, a], [-w * 0.62, y, a], [-w, y, a * 0.55], [-w, y, b], [w, y, b], [w, y, a * 0.55]], l = c(y0, w0, a0, b0), h = c(y1, w1, a1, b1), g = k.g; for (let i = 0; i < 6; i++) { const j = (i + 1) % 6; g.quad(l[i]!, l[j]!, h[j]!, h[i]!); } if (cap) { g.quad(h[1]!, h[2]!, h[5]!, h[0]!); g.quad(h[2]!, h[3]!, h[4]!, h[5]!); } };
      k.mat(GREEN); q(0, 0.165, -0.185, 0.12, top, 0.22, -0.275, 0.235, false); q(top, 0.24, -0.305, 0.25, 0.965, 0.215, -0.275, 0.235, true); for (const s of [-1, 1]) wheel(k, s, 0.21, 0.175, R); return;
    }
    const n = { front: k.pick(6, 2, 1), corner: k.pick(5, 2, 1), end: k.pick(2, 1, 1) }, at = (y: number, hw: number, zf: number, zb: number, r: number, bow = 0.045): V3[] => ring({ y, hw, zf, zb, r, bow }, n);
    shell(k, GREEN, k.near ? [at(0, 0.15, 0.13, 0.085, 0.05), at(0.018, 0.163, 0.145, 0.1, 0.06), at(0.3, 0.182, 0.175, 0.165, 0.075), at(0.8, 0.21, 0.222, 0.222, 0.09), at(0.806, 0.22, 0.232, 0.23, 0.095), at(0.9, 0.225, 0.238, 0.235, 0.095)] : [at(0, 0.16, 0.14, 0.095, 0.06), at(0.3, 0.182, 0.175, 0.165, 0.075), at(0.8, 0.21, 0.222, 0.222, 0.09), at(0.9, 0.224, 0.237, 0.234, 0.095)]);
    // the lid with its skirt, a step up to the dotted field, a lower field with the words
    const rise = (z: number): number => 0.018 * (z / 0.25), up = (l: V3[]): V3[] => l.map(([x, y, z]): V3 => [x, y + rise(z), z]), Y = 0.948; shell(k, GREEN, k.near ? [at(0.882, 0.232, 0.247, 0.236, 0.1), at(0.888, 0.24, 0.258, 0.24, 0.105), at(0.915, 0.24, 0.258, 0.24, 0.105), at(0.93, 0.23, 0.248, 0.232, 0.1), up(at(0.944, 0.205, 0.226, 0.215, 0.09)), up(at(Y, 0.197, 0.218, 0.209, 0.085))] : [at(0.885, 0.239, 0.257, 0.239, 0.1), at(0.918, 0.238, 0.256, 0.238, 0.1), up(at(Y, 0.2, 0.22, 0.212, 0.085))], 30, (_x, z) => Y + rise(z));
    const slope = Math.atan(0.018 / 0.25), flat = (z: number, f: (q: Kit) => void): Kit => k.at(m4.mul(m4.translate(0, Y + rise(z), z), m4.mul(m4.rotX(-slope), m4.mul(m4.rotY(Math.PI), m4.rotX(-TAU / 4)))), f); // (seen from above by somebody in front of it)
    flat(-0.128, (q) => { q.mat(HUB).at(m4.rotX(TAU / 4), (d) => d.turn(0, 0, [[0.076, 0], [0.076, 0.012], [0.07, 0.017], [0.052, 0.018], [0.05, 0.009], [0, 0.009]], 24)); q.box(0, 0, 0.021, 0.022, 0.108, 0.026, 0.006); });
    k.mat(GREEN).tube(k.fillet([[-0.165, 0.9, 0.2], [-0.165, 0.945, 0.3], [0.165, 0.945, 0.3], [0.165, 0.9, 0.2]], 0.03), 0.0145, 8); for (const s of [-1, 1]) wheel(k, s, 0.222, 0.175, R); k.mat(HUB).cyl([-0.21, R, 0.175], [0.21, R, 0.175], 0.01, 0.01, 6, false); k.mat(GREEN).box(0, R + 0.02, 0.125, 0.3, 0.1, 0.08, 0.012);
    for (const s of [-1, 1]) k.at(m4.mul(m4.translate(s * 0.2055, 0.62, 0.02), m4.mul(m4.rotY((s * TAU) / 4), m4.rotX(0.056))), (q) => { q.mat(LETTERS); core(q, 0, 0.002, 0.115); word(q, 'ORGANICS', 0, -0.042, 0.03, { ...CAPS, keep: true }); });
    if (!k.near) return;
    flat(0.065, (q) => { q.mat(GREEN).prism('z', q.rr(0.27, 0.15, 0.018, 3), -0.004, 0.006, { bevel: 0.004 }); q.mat(LETTERS); word(q, 'ORGANICS ONLY', 0, 0.034, 0.0185, { ...CAPS, z: 0.0105 }); word(q, 'NO YARD WASTE', 0, 0.007, 0.0125, { ...CAPS, z: 0.0105 }); q.rect(-0.007, -0.036, 0.014, 0.03, 0.0105).poly([[-0.02, -0.034], [0, -0.06], [0.02, -0.034]], 0.0105); });
    k.mat(GREEN).box(0, 0.3, -0.2, 0.21, 0.022, 0.056, 0.007); for (const s of [-1, 1]) k.box(s * 0.095, 0.262, -0.198, 0.02, 0.07, 0.05, 0.006); k.mat(BAR).cyl([-0.088, 0.252, -0.212], [0.088, 0.252, -0.212], 0.0095, 0.0095, 8, false); k.mat(LETTERS).front(0, 0.845, -0.2855, (q) => q.print(-0.06, 0.01, 0.12, 0.018, 1, 5, 0, 0.05));
  },
};
