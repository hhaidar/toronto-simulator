/**
 * What each rooftop bar has of its own: floor, pool, glazed pavilion, stall, canopy. Origin on the surface of the roof at the point `at` of its plan (src/world/roof-plans.ts), x east, z south.
 * The guard along the edge is the one every terrace gets (terraceGuard in src/world/trim.ts).
 */
import { defineMaterial, Emit } from '../../core/materials.ts';
import { Geo, m4, type V2, type V3 } from '../../core/geo.ts';
import type { Pane } from '../landmarks/panes.ts';
import { Kit, type PropSpec } from './kit.ts';
import { text } from './lettering.ts';
import { P } from './mats.ts';

const S = {
  water: Array.from({ length: 12 }, (_, i) => { const t = i / 11; return defineMaterial(`roofbar.water.${i}`, { color: [0.1, 0.46 - 0.03 * t, 0.53 - 0.02 * t], rough: 0.07, coat: 1, emissive: [0.1 - 0.06 * t, 0.62 - 0.1 * t, 0.74 - 0.04 * t], emit: 0.27 - 0.17 * t, channel: Emit.Night }); }),
  pale: defineMaterial('roofbar.tile.pale', { color: [0.74, 0.71, 0.66], rough: 0.8, tex: 'wood_planks', texSize: 2 }), brown: defineMaterial('roofbar.deck.brown', { color: [0.42, 0.29, 0.2], rough: 0.72, tex: 'wood_planks', texSize: 2 }),
  dark: defineMaterial('roofbar.deck.dark', { color: [0.24, 0.15, 0.115], rough: 0.7, tex: 'wood_planks', texSize: 2 }), barn: defineMaterial('roofbar.barn', { color: [0.63, 0.59, 0.54], rough: 0.95, tex: 'wood_planks', texSize: 2 }), grey: defineMaterial('roofbar.tile.grey', { color: [0.36, 0.355, 0.37], rough: 0.85, tex: 'concrete', texSize: 2 }),
  stone: defineMaterial('roofbar.stone', { color: [0.66, 0.65, 0.63], rough: 0.8, tex: 'pavers_granite', texSize: 2 }), orange: defineMaterial('roofbar.orange', { color: [0.86, 0.33, 0.13], rough: 0.6 }), teal: defineMaterial('roofbar.teal', { color: [0.05, 0.36, 0.37], rough: 0.6 }), coral: defineMaterial('roofbar.coral', { color: [0.93, 0.5, 0.33], rough: 0.7 }), rust: defineMaterial('roofbar.rust', { color: [0.62, 0.14, 0.06], rough: 0.75 }), night: defineMaterial('roofbar.night', { color: [0.1, 0.17, 0.24], rough: 0.8 }),
  /** Floors under a roof, where no snow lies. */ paleDry: defineMaterial('roofbar.tile.pale.dry', { color: [0.74, 0.71, 0.66], rough: 0.8, tex: 'wood_planks', texSize: 2, noSnow: true }), brownDry: defineMaterial('roofbar.deck.brown.dry', { color: [0.42, 0.29, 0.2], rough: 0.72, tex: 'wood_planks', texSize: 2, noSnow: true }), greyDry: defineMaterial('roofbar.tile.grey.dry', { color: [0.36, 0.355, 0.37], rough: 0.85, tex: 'concrete', texSize: 2, noSnow: true }),
  snow: defineMaterial('roofbar.snow', { color: [0.8, 0.83, 0.86], rough: 0.85 }),
  cable: defineMaterial('roofbar.chain', { color: [0.6, 0.62, 0.64], rough: 0.4, metal: 0.8 }), inside: defineMaterial('roofbar.inside', { color: [0.5, 0.42, 0.33], rough: 0.8, emissive: [1, 0.64, 0.32], emit: 0.9, channel: Emit.Night, noSnow: true }), lamp: defineMaterial('roofbar.lamp', { color: [0.9, 0.8, 0.6], rough: 0.4, emissive: [1, 0.68, 0.36], emit: 9, channel: Emit.Night, noSnow: true }),
};
/** Glass of the walls, and of the roofs, in which less of the sky shows. Not registered with the landmarks, whose glass comes from a worker: RoofBars.glazed puts these behind them. */
export const ROOF_PANES: readonly Pane[] = [{ size: [1.5, 2.6], joint: [0.025, 0.025], metal: [0.12, 0.125, 0.13], tint: [0.86, 0.93, 0.92], mirror: 0.08, clear: 0.9, tilt: 0.003, bulge: 0.002 }, { size: [1.5, 2.6], joint: [0.02, 0.02], metal: [0.12, 0.125, 0.13], tint: [0.7, 0.76, 0.76], mirror: 0.025, clear: 0.95 }];
type Box = readonly [x0: number, z0: number, x1: number, z1: number];

/** Floors: rectangles `up` metres thick, boards along x. */
export const floor = (k: Kit, mat: number, up: number, ...list: Box[]): void => { k.mat(mat); for (const [x0, z0, x1, z1] of list) k.slab((x0 + x1) / 2, 0, up, (z0 + z1) / 2, x1 - x0, z1 - z0, 0, 'y'); };
/** What remains of a rectangle around a pool with its rim. */
const around = ([x0, z0, x1, z1]: Box, [a, b, c, d]: Box, e = 0.3): Box[] => ([[x0, z0, x1, b - e], [x0, d + e, x1, z1], [x0, b - e, a - e, d + e], [c + e, b - e, x1, d + e]] as Box[]).filter((q) => q[2] - q[0] > 0.05 && q[3] - q[1] > 0.05);
/** The rim of a pool; the water itself is a model of its own, because in winter boards lie there. */
function rim(k: Kit, [x0, z0, x1, z1]: Box, up: number, mat: number, e = 0.3): void {
  k.mat(mat); for (const [a, b, c, d] of [[x0 - e, z1, x1 + e, z1 + e], [x0 - e, z0 - e, x1 + e, z0], [x0 - e, z0, x0, z1], [x1, z0, x1 + e, z1]] as const) k.slab((a + c) / 2, 0, up + 0.012, (b + d) / 2, c - a, d - b, 0, 'y');
  if (k.mid) { k.mat(P.stainless); for (const s of [0.5, 1.05]) k.tube(k.fillet([[x1 - s, up - 0.1, z1 - 0.3], [x1 - s, up + 0.72, z1 - 0.25], [x1 - s, up + 0.72, z1 + 0.32], [x1 - s, up, z1 + 0.36]], 0.2, 4), 0.022, 7); }
}
const water = ([x0, z0, x1, z1]: Box, up: number, more?: (k: Kit) => void): PropSpec => ({ lodDist: [60], maxDist: 2500, solid: 0, build(k) { const L = x1 - x0, lamps = Math.max(1, Math.round(L / 6)), n = lamps * 24; /* lit from lamps below the surface, brightest beside them */ for (let i = 0; i < n; i++) { const a = x0 + ((x1 - x0) * i) / n, b = x0 + ((x1 - x0) * (i + 1)) / n, y = up - 0.05; k.mat(S.water[Math.min(11, Math.floor(Math.abs(((i + 0.5) / 12) % 2 - 1) * 12))]!).g.quad([a, y, z1], [b, y, z1], [b, y, z0], [a, y, z0]); } more?.(k); } });
const boards = ([x0, z0, x1, z1]: Box, up: number): PropSpec => ({ lodDist: [60], maxDist: 2500, solid: 0, build(k) { k.mat(S.brown).slab((x0 + x1) / 2, up - 0.05, up + 0.01, (z0 + z1) / 2, x1 - x0, z1 - z0, 0, 'y'); } });

/** Frame of a glazed pavilion with a flat roof, or one with a ridge along z; `glassOf` has the panes for it. */
interface Hall { box: Box; high: number; /** how much higher the ridge is */ ridge?: number; /** metres between two posts */ step?: number }
const bays = (a: number, b: number, step: number): number[] => { const n = Math.max(1, Math.round((b - a) / step)); return Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n); };
function frame(k: Kit, { box: [x0, z0, x1, z1], high, ridge = 0, step = 2.5 }: Hall, mat = P.charcoal, wood = false): void {
  const w = 0.09, mx = (x0 + x1) / 2, Z = bays(z0, z1, step), X = bays(x0, x1, step); k.mat(mat);
  for (const x of [x0, x1]) { for (const z of Z) k.slab(x, 0, high, z, w, w, 0); k.box(x, high, (z0 + z1) / 2, 0.12, 0.16, z1 - z0 + w, 0); } for (const z of [z0, z1]) { for (const x of X.slice(1, -1)) k.slab(x, 0, high, z, w, w, 0); k.box(mx, high, z, x1 - x0 + w, 0.16, 0.12, 0); }
  if (ridge) { k.box(mx, high + ridge, (z0 + z1) / 2, 0.12, 0.14, z1 - z0 + w, 0); for (const z of Z) for (const x of [x0, x1]) k.g.tube([[x, high + 0.05, z], [mx, high + ridge, z]], 0.045, 4, false); for (const z of [z0, z1]) k.slab(mx, high, high + ridge, z, w, w, 0); return; }
  if (wood) k.mat(P.slat); for (const z of k.mid ? bays(z0, z1, 1.25) : Z) k.box(mx, high + 0.12, z, x1 - x0 + 0.3, 0.16, wood ? 0.1 : 0.06, 0);
}
function glassOf(g: Geo, { box: [x0, z0, x1, z1], high, ridge = 0, step = 2.5 }: Hall, y: number, open: string): void {
  g.use(0); const face = (p: V3[], n: V3, w: number, h: number) => { const uv = [[0, 0], [w, 0], [w, h], [0, h]] as const, q = p.map((v, i) => g.v(v, n, uv[i]![0], uv[i]![1])); g.tri(q[0]!, q[1]!, q[2]!); g.tri(q[0]!, q[2]!, q[3]!); }, nx = bays(x0, x1, step).length - 1, nz = bays(z0, z1, step).length - 1, t = y + high, mx = (x0 + x1) / 2;
  if (!open.includes('w')) face([[x0, y, z0], [x0, y, z1], [x0, t, z1], [x0, t, z0]], [-1, 0, 0], nz, 1); if (!open.includes('e')) face([[x1, y, z0], [x1, y, z1], [x1, t, z1], [x1, t, z0]], [1, 0, 0], nz, 1);
  if (!open.includes('n')) face([[x0, y, z0], [x1, y, z0], [x1, t, z0], [x0, t, z0]], [0, 0, -1], nx, 1); if (!open.includes('s')) face([[x0, y, z1], [x1, y, z1], [x1, t, z1], [x0, t, z1]], [0, 0, 1], nx, 1);
  g.use(1); if (ridge) { const l = Math.hypot(mx - x0, ridge), a: V3 = [-ridge / l, (mx - x0) / l, 0], b: V3 = [ridge / l, (mx - x0) / l, 0]; face([[x0, t, z0], [x0, t, z1], [mx, t + ridge, z1], [mx, t + ridge, z0]], a, nz, 2); face([[x1, t, z0], [x1, t, z1], [mx, t + ridge, z1], [mx, t + ridge, z0]], b, nz, 2); } else face([[x0, t + 0.05, z0], [x1, t + 0.05, z0], [x1, t + 0.05, z1], [x0, t + 0.05, z1]], [0, 1, 0], nx, nz);
}
/** Snow on the panes of a roof: a strip between every two bars, melted back from the warm frame, unevenly. */
const snowed = ({ box: [x0, z0, x1, z1], high, ridge = 0 }: Hall): PropSpec => ({ lodDist: [60], maxDist: 2500, solid: 0, build(k) {
  k.mat(S.snow); const Z = bays(z0, z1, 1.25), mx = (x0 + x1) / 2, odd = (n: number): number => (n * 0.6180339887) % 1, half = Math.hypot(mx - x0, ridge), tilt = Math.atan2(ridge, mx - x0);
  for (let i = 0; i + 1 < Z.length; i++) for (const s of [-1, 1]) {
    const z = (Z[i]! + Z[i + 1]!) / 2, d = Z[i + 1]! - Z[i]! - 0.12, n = i * 2 + (s > 0 ? 1 : 0) + 1, out = 0.12 + 0.5 * odd(n), mid = ridge ? 0.12 : 0, L = half - out - mid, thick = 0.045 + 0.035 * odd(n * 3);
    // measured from the middle of the roof outwards along the slope
    k.at(m4.mul(m4.translate(mx, high + 0.055 + ridge, 0), m4.rotZ(-s * tilt)), (q) => { q.box(s * (mid + L / 2), thick / 2 + 0.005, z, L, thick, d, 0.02); });
  }
} });
/** Lamps under a ceiling. */
const pendants = (k: Kit, y: number, list: readonly V2[]): void => { for (const [x, z] of list) { if (k.near) k.mat(P.charcoal).cyl([x, y, z], [x, y + 0.7, z], 0.006, 0.006, 4, false); k.mat(P.charcoal).turn(x, z, [[0.19, y - 0.12], [0.13, y], [0, y + 0.03]], 12); k.mat(S.lamp).ball([x, y - 0.1, z], 0.07, 8, 5); } };

/** The barn of The Porch: weathered boards, a gable, a bar in it that is open to -Z, the name in the gable. */
function barn(k: Kit, x: number, z: number): void {
  k.move(x, 0, z, (q) => {
    const W = 4.6, D = 2.4, H = 2.5, T = 4.3, h = W / 2, body: V2[] = [[-h, 0], [h, 0], [h, H], [0, T], [-h, H]]; q.mat(S.barn).prism('z', body, D / 2 - 0.06, D / 2); for (const s of [-1, 1]) q.box(s * (h - 0.04), H / 2, 0, 0.08, H, D, 0);
    q.front(0, 0, -D / 2, (c) => { c.mat(S.barn).poly([[-h, H - 0.25], [h, H - 0.25], [h, H], [0, T], [-h, H]], 0.0).rect(-h, 0, 0.35, H - 0.25).rect(h - 0.35, 0, 0.35, H - 0.25).rect(-h + 0.35, 0, W - 0.7, 0.98); }); q.mat(P.greyWood).box(0, 1.02, -D / 2 + 0.05, W - 0.5, 0.06, 0.62, 0.01);
    q.mat(S.inside).box(0, H / 2, D / 2 - 0.1, W - 0.2, H, 0.02, 0); q.mat(P.charcoal).slab(0, 0, 0.92, D / 2 - 0.34, W - 0.4, 0.4, 0); if (q.mid) for (let i = 0; i < 22; i++) q.mat([P.greenPipe, P.rust, P.slat, P.frost][i % 4]!).turn(-1.8 + i * 0.17, D / 2 - 0.3, [[0.04, 0.92], [0.04, 1.12], [0.014, 1.18], [0.014, 1.24], [0, 1.24]], 6);
    const l = Math.hypot(h, T - H) + 0.3, a = Math.atan2(T - H, h); q.mat(P.rust); for (const s of [-1, 1]) q.at(m4.mul(m4.translate(s * (h + 0.12) / 2, (H + T) / 2 - 0.02, 0), m4.rotZ(-s * a)), (c) => { c.box(0, 0.05, 0, l, 0.05, D + 0.5, 0); if (c.near) for (let i = -8; i <= 8; i++) c.box(0, 0.085, i * 0.17, l, 0.02, 0.04, 0); });
    // the sign, and the red wheel of light above it
    q.front(0, 3.08, -D / 2 - 0.05, (c) => { c.mat(P.black).rect(-1.12, -0.27, 2.24, 0.54); c.mat(P.boxGold); text(c, 'THE PORCH', 0, -0.15, 0.3, { align: 'c', weight: 1.5, z: 0.012, keep: true }); }); q.front(0, 3.85, -D / 2 - 0.12, (c) => { c.mat(P.boxRed).poly(Array.from({ length: 13 }, (_, i): V2 => { const t = (i / 12) * Math.PI; return [Math.cos(t) * 0.62, Math.sin(t) * 0.55]; }), 0); if (c.mid) { c.mat(P.boxWhite); for (let i = 1; i < 6; i++) { const t = (i / 6) * Math.PI; c.stroke([[0, 0.03], [Math.cos(t) * 0.6, Math.sin(t) * 0.53]], 0.03, 0.01); } } });
    q.mat(P.black).box(-h - 0.25, 2.2, -D / 2 + 0.1, 0.36, 0.56, 0.32, 0.02).box(h + 0.25, 2.2, -D / 2 + 0.1, 0.36, 0.56, 0.32, 0.02);
  });
}
/** The stall in the Sky Yard: orange corrugated sheet, a hatch towards -Z, its sign on a teal board. */
function shack(k: Kit): void {
  const W = 4.4, D = 2.2, H = 2.9, h = W / 2; k.mat(S.orange).slab(0, 0, 1.0, -D / 2 + 0.05, W, 0.1, 0).slab(0, 0, H, D / 2 - 0.05, W, 0.1, 0); for (const s of [-1, 1]) k.slab(s * (h - 0.05), 0, H, 0, 0.1, D, 0); if (k.near) for (let i = 0; i < 29; i++) k.box(-h + 0.08 + i * 0.151, 0.5, -D / 2 - 0.01, 0.06, 0.98, 0.03, 0);
  k.mat(P.greyWood).box(0, 1.03, -D / 2 - 0.05, W - 0.1, 0.05, 0.6, 0.01); k.mat(S.inside).box(0, 1.5, D / 2 - 0.12, W - 0.25, 2.6, 0.02, 0); if (k.mid) for (let i = 0; i < 20; i++) k.mat([P.greenPipe, P.rust, P.frost, P.slat][i % 4]!).turn(-1.7 + i * 0.18, D / 2 - 0.25, [[0.04, 1.35], [0.04, 1.55], [0.014, 1.62], [0.014, 1.68], [0, 1.68]], 6); k.mat(P.slat).box(0, 1.33, D / 2 - 0.25, W - 0.4, 0.04, 0.3, 0);
  k.mat(P.charcoal).at(m4.mul(m4.translate(0, H + 0.12, -0.15), m4.rotX(0.06)), (q) => q.box(0, 0, 0, W + 0.5, 0.07, D + 0.9, 0)); k.front(0, H - 0.27, -D / 2 - 0.1, (c) => { c.mat(S.teal).rect(-h, -0.25, W, 0.5); c.mat(P.boxWhite); text(c, 'DAIQUIRI SHACK', 0, -0.1, 0.2, { align: 'c', weight: 1.3, z: 0.012, keep: true }); });
}
/** White scaffolding with a roof of slats, as over the tables of the Sky Yard. */
function truss(k: Kit, [x0, z0, x1, z1]: Box, H: number): void {
  const t = (a: V3, b: V3, r = 0.03) => k.g.tube([a, b], r, k.pick(5, 4, 3), false), X = bays(x0, x1, 4.8), Z = bays(z0, z1, 4.3), d = 0.42; k.mat(P.whiteWood);
  for (const x of X) for (const z of Z) { if (x !== X[0] && x !== X.at(-1) && z !== Z[0] && z !== Z.at(-1)) continue; for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) t([x + a * d / 2, 0, z + b * d / 2], [x + a * d / 2, H, z + b * d / 2], 0.028); if (k.mid) for (let i = 0; i < 4; i++) { const y = (H * i) / 4, s = i & 1 ? 1 : -1; t([x - s * d / 2, y, z - d / 2], [x + s * d / 2, y + H / 4, z - d / 2], 0.016); t([x - s * d / 2, y, z + d / 2], [x + s * d / 2, y + H / 4, z + d / 2], 0.016); } }
  for (const x of X) { t([x, H, z0], [x, H, z1]); t([x, H + 0.5, z0], [x, H + 0.5, z1]); const n = k.pick(16, 8, 3); for (let i = 0; i < n; i++) t([x, H + (i & 1 ? 0.5 : 0), z0 + ((z1 - z0) * i) / n], [x, H + (i & 1 ? 0 : 0.5), z0 + ((z1 - z0) * (i + 1)) / n], 0.016); } for (const z of Z) { t([x0, H + 0.5, z], [x1, H + 0.5, z]); t([x0, H, z], [x1, H, z]); }
  const n = k.pick(40, 20, 8); for (let i = 0; i < n; i++) k.box((x0 + x1) / 2, H + 0.56, z0 + ((z1 - z0) * (i + 0.5)) / n, x1 - x0, 0.03, ((z1 - z0) / n) * 0.5, 0);
}
/** A painted wall: free shapes in the colours of the place. */
function mural(k: Kit, w: number, h: number): void {
  k.mat(S.night).box(0, h / 2, 0.06, w, h, 0.12, 0); k.front(0, 0, -0.002, (c) => {
    const blob = (x: number, y: number, a: number, b: number, s: number): V2[] => Array.from({ length: 18 }, (_, i) => { const t = (i / 18) * Math.PI * 2, r = 1 + 0.22 * Math.sin(t * 3 + s) + 0.12 * Math.sin(t * 5 + s * 2.3); return [Math.max(-w / 2, Math.min(w / 2, x + Math.cos(t) * a * r)), Math.max(0, Math.min(h, y + Math.sin(t) * b * r))]; }), L = [[-0.36, 0.42, 0.1, 0.42, S.coral, 1], [-0.2, 0.7, 0.13, 0.3, S.orange, 2.4], [-0.02, 0.3, 0.14, 0.34, S.rust, 0.4], [0.1, 0.74, 0.12, 0.3, S.coral, 3.7], [0.27, 0.4, 0.13, 0.44, S.orange, 5.1], [0.42, 0.72, 0.09, 0.3, S.teal, 1.9], [-0.44, 0.84, 0.07, 0.2, S.teal, 4.2], [0.2, 0.14, 0.08, 0.16, S.night, 2.9]] as const;
    L.forEach(([x, y, a, b, m, s], i) => c.mat(m).poly(blob(x * w, y * h, a * w, b * h, s), 0.004 + i * 0.003)); });
}
const terrace = (build: PropSpec['build']): PropSpec => ({ lodDist: [55, 220], maxDist: 2500, solid: 0, build });
const LAVELLE: Box = [-25, -6.4, 13, -3.0], LAVELLE_HALL: Hall = { box: [16.2, 1.6, 28.4, 11.4], high: 3.2 }, KOST: Box = [-13, 0.3, 9, 2.9], HARRIET: Box = [-14, 19, -7, 22.6], HARRIET_HALL: Hall = { box: [-1.2, -13.2, 5.6, 1.4], high: 3.3, step: 2.4 }, SKY: Box = [-8.6, -9.2, 6.0, 9.4], GUSTO: Box = [-5.38, -3.37, 5.42, 3.4];
/** BISHA on the bottom of its pool, to be read from the tables beside it. */
const bisha = (up: number) => (k: Kit): void => { k.at([-1, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 2.5, up - 0.044, 0.95, 1], (q) => { q.mat(S.night); text(q, 'BISHA', 0, 0, 1.0, { align: 'c', weight: 1.1, narrow: 1.1, keep: true }); }); };

export interface Stage { /** what always stands there */ solid: PropSpec; /** water in the warm months, boards over it in the cold ones */ pool?: [PropSpec, PropSpec]; /** clear panes, for a roof at height y */ glass?: (y: number) => Geo; /** what lies on them in winter */ snow?: PropSpec }
const paned = (h: Hall, open: string) => (y: number): Geo => { const g = new Geo(); glassOf(g, h, y, open); return g; };
export const STAGES: Readonly<Record<string, Stage>> = {
  lavelle: { solid: terrace((k) => { const up = 0.08; floor(k, S.pale, up, ...around([-27.4, -10.25, 24.2, -1.2], LAVELLE), [-5.0, -1.2, 24.2, 1.3], ...around([4.3, 1.3, 29.1, 12.0], LAVELLE_HALL.box, 0), [24.2, -10.0, 29.1, 1.3]); floor(k, S.paleDry, up, LAVELLE_HALL.box); rim(k, LAVELLE, up, P.greyWood); frame(k, LAVELLE_HALL); k.mat(P.greyLight).box(22.3, 3.33, 6.5, 12.6, 0.05, 1.6, 0); pendants(k, 2.5, [[18.5, 4], [22.3, 4], [26, 4], [18.5, 9], [22.3, 9], [26, 9]]); }), pool: [water(LAVELLE, 0.08), boards(LAVELLE, 0.08)], glass: paned(LAVELLE_HALL, 'w'), snow: snowed(LAVELLE_HALL) },
  kost: { solid: terrace((k) => { const up = 0.06; floor(k, S.stone, up, ...around([-18.1, -3.6, 18.9, 3.2], KOST)); rim(k, KOST, up, P.white); }), pool: [water(KOST, 0.06, bisha(0.06)), boards(KOST, 0.06)] },
  harriet: { solid: terrace((k) => { const up = 0.08; floor(k, S.brownDry, up, HARRIET_HALL.box); floor(k, S.brown, up, ...around([-1.3, -20.3, 5.9, 7.2], HARRIET_HALL.box, 0), [-17, -20.3, -1.3, -15.3], ...around([-15.8, 17.9, 3.4, 24.1], HARRIET), [-4.0, 7.2, 3.6, 17.9]); rim(k, HARRIET, up, P.greyLight); frame(k, HARRIET_HALL, P.charcoal, true); k.mat(P.slat).box(0.3, 2.95, -6, 0.5, 0.06, 9, 0); if (k.mid) for (let i = 0; i < 14; i++) k.plant('locust_b', 0.3 + 0.12 * Math.cos(i * 2.2), 2.35, -10.2 + i * 0.65, 0.6, 2, i, 0.1); pendants(k, 2.4, [[4.2, -11], [4.2, -8], [4.2, -5], [4.2, -2]]); }), pool: [water(HARRIET, 0.08), boards(HARRIET, 0.08)], glass: paned(HARRIET_HALL, 'sn'), snow: snowed(HARRIET_HALL) },
  porch: { solid: terrace((k) => { floor(k, P.greyWood, 0.35, [-9.0, -12.7, 8.2, 11.9]); k.move(0, 0.35, 0, (q) => barn(q, -5.4, 9.6)); }) },
  skyyard: { solid: terrace((k) => { floor(k, S.grey, 0.06, ...around([-9.4, -14.6, 11.2, 14.9], SKY, 0)); floor(k, S.greyDry, 0.06, SKY); k.at(m4.mul(m4.translate(0, 0.064, 0), m4.rotX(-Math.PI / 2)), (q) => { q.mat(S.teal).poly([[-9, 6], [-3, 9], [-5, 1]]).poly([[2, -2], [8, 1], [6, -8]]).poly([[-8, -13], [-2, -9], [-4, -14]]); q.mat(S.night).poly([[-2, 4], [4, 8], [5, 1]], 0.002).poly([[-9, -3], [-4, -2], [-6, -9]], 0.002); }); truss(k, SKY, 3.4); k.move(-1.3, 0.06, -9.9, (q) => mural(q, 14.6, 3.1), Math.PI); k.move(9.3, 0.06, -1.5, shack, Math.PI / 2); }) },
  valerie: { solid: terrace((k) => { floor(k, S.grey, 0.08, [-4.3, -20.6, 4.8, 3.6], [-28.3, -26.9, 4.8, -20.6]); }) },
  victor: { solid: terrace((k) => { floor(k, S.brown, 0.06, [11.2, -8.2, 19.6, -1.4]); }) },
  cana: { solid: terrace((k) => {
    floor(k, S.grey, 0.06, [-17.3, -15.4, 16.1, 17.9]); k.at(m4.mul(m4.translate(0, 0.064, 0), m4.rotX(-Math.PI / 2)), (q) => { q.mat(P.featherPurple); if (q.mid) for (let i = 0; i < 24; i++) for (let j = 0; j < 7; j++) q.ring(-10 + i * 0.86 + (j & 1) * 0.43, -3 + j * 0.74 - 3, 0.36, 0.4, 0, 6, 0, Math.PI * 2); });
    const box: Box = [-7, -14.6, 7, -7.4]; frame(k, { box, high: 3.3, step: 3.6 }, P.dark); k.mat(P.charcoal).box(0, 3.5, -11, 14.4, 0.1, 7.6, 0); k.mat(S.cable); const n = k.pick(70, 28, 0); for (let i = 0; i < n; i++) k.box(-7 + (14 * (i + 0.5)) / n, 2.65, -7.4, 0.012, 1.15 + 0.12 * Math.sin(i * 0.3), 0.012, 0); pendants(k, 2.7, [[-4.5, -10], [-1.5, -10], [1.5, -10], [4.5, -10]]);
  }) },
  chase: { solid: terrace((k) => { floor(k, S.dark, 0.1, [-22.8, -4.1, 22.3, 4.3]); const box: Box = [5.6, -4.0, 14.0, -0.4]; k.mat(S.dark).slab(9.8, 0, 2.9, -3.95, 8.4, 0.1, 0); for (const x of [5.65, 13.95]) k.slab(x, 0, 2.9, -2.6, 0.1, 2.8, 0); k.mat(P.charcoal).box(9.8, 2.98, -1.9, 9.4, 0.16, 5.0, 0); pendants(k, 2.6, [[box[0] + 1.4, -1.4], [9.8, -1.4], [box[2] - 1.4, -1.4]]); }) },
  /* walls, glass and lamps belong to the house: src/models/landmarks/food-west.ts */ gusto: { solid: terrace((k) => { const [x0, z0, x1, z1] = GUSTO; floor(k, S.brownDry, 0.06, GUSTO); k.mat(P.charcoal); for (const z of [z0 + 0.02, z1 - 0.02]) k.slab((x0 + x1) / 2, 0, 0.3, z, x1 - x0, 0.04, 0); for (const x of [x0 + 0.02, x1 - 0.02]) k.slab(x, 0, 0.3, (z0 + z1) / 2, 0.04, z1 - z0, 0); }) },
};
