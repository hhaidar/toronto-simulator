/**
 * The lifts of the CN Tower as one sees them from outside: three shafts behind clear glass, one in every notch, with rails, ropes and concrete in them, and in each two cabins with a front
 * of glass that run by themselves. The cabin one rides in is a finer one (tower-top.ts); the numbers of both are in shared/cn-deck.ts. Model origin = axis of the tower.
 *
 * After photographs (docs/credits/landmarks.md): the notch is closed by large clear panes between dark bars every four feet, set back behind the concrete; at night the concrete inside glows
 * in the colours of the tower, with rails, bars and ropes dark before it.
 */
import { Geo, v3, type V3 } from '../../core/geo.ts';
import { defineMaterial } from '../../core/materials.ts';
import { AHEAD, BACK, CABS, DOOR_H, FRONT, GATE, HALF, HIGH, PAVE, ROOF, WELL } from '../../shared/cn-deck.ts';
import { D2R } from './kit.ts';
import { Emit } from './mats.ts';
import { pane } from './panes.ts';

const def = (n: string, o: Parameters<typeof defineMaterial>[1]) => defineMaterial(`lm.lift.${n}`, { noSnow: true, ...o });
/** The concrete of the shaft, washed by the programmable lights: the back wall, the sides. */
const show = (n: string, k: number, emit: number) => def(n, { color: [0.45 * k, 0.43 * k, 0.4 * k], rough: 0.92, tex: 'concrete_wall', emissive: [1, 1, 1], emit, channel: Emit.Led });
const WALLS = show('back', 1, 0.42), SIDES = show('side', 0.92, 0.95); /** Behind the pod nothing lights it. */ const BARE = def('bare', { color: [0.42, 0.4, 0.37], rough: 0.92, tex: 'concrete_wall' });
const RAILS = def('rails', { color: [0.13, 0.13, 0.135], rough: 0.5, metal: 0.55 }), ROPES = def('ropes', { color: [0.2, 0.195, 0.19], rough: 0.5, metal: 0.6, tex: 'metal_corrugated', texSize: 0.7 }), IRON = def('iron', { color: [0.3, 0.31, 0.32], rough: 0.6, metal: 0.4 }), PLATES = def('weight', { color: [0.17, 0.165, 0.16], rough: 0.7, metal: 0.3 });
/** The bars that hold the glass, and the lip along their lower edge. */
const BAR = def('bar', { color: [0.19, 0.195, 0.2], rough: 0.55, metal: 0.3 }), LIP = def('lip', { color: [0.66, 0.67, 0.67], rough: 0.5, metal: 0.3 });
/** The cabins: painted steel outside, brushed steel at the front, pale and dark panels inside, which their lamps light up after dark. */
const HULL = def('hull', { color: [0.24, 0.245, 0.25], rough: 0.55, metal: 0.4 }), STEEL = def('steel', { color: [0.6, 0.61, 0.62], rough: 0.4, metal: 0.9, tex: 'metal_brushed' });
const warm = (n: string, color: V3, emit: number) => def(n, { color, rough: 0.6, emissive: [1, 0.83, 0.62], emit, channel: Emit.Night });
const UPPER = warm('upper', [0.6, 0.595, 0.58], 0.95), LOWER = warm('lower', [0.3, 0.29, 0.28], 0.4), FLOOR = warm('floor', [0.24, 0.13, 0.08], 0.22), CEIL = warm('ceiling', [0.72, 0.715, 0.7], 0.8), LAMP = defineMaterial('lm.cl.lamp', { color: [0.95, 0.94, 0.9], rough: 0.6, emissive: [1, 0.88, 0.7], emit: 9, channel: Emit.Always });
/** All that is left of a cabin from afar. */ const GLINT = warm('glint', [0.66, 0.66, 0.64], 3.4);
/** One pane between two bars; from inside it mirrors nothing, for the shaft is dark. The upper part of every bar is drawn as its joint: that stays calm however far away it is, and the light lip shows below. */
const JOINT = 0.052, GLASS = pane({ size: [WELL.gap, WELL.step], joint: [0.006, JOINT], metal: [0.19, 0.195, 0.2], tint: [0.5, 0.56, 0.58], mirror: 0.09, clear: 0.86, tilt: 0.005, bulge: 0.002, dark: true });

const UP: V3 = [0, 1, 0], DOWN: V3 = [0, -1, 0];
/** Pieces in one of the notches: `R` out from the axis, `T` to the right of somebody who looks at it from outside. */
export class Bay {
  readonly out: V3; readonly inn: V3; readonly side: V3; readonly left: V3;
  constructor(deg: number) { const c = Math.cos(deg * D2R), s = Math.sin(deg * D2R); this.out = [c, 0, s]; this.inn = [-c, 0, -s]; this.side = [s, 0, -c]; this.left = [-s, 0, c]; }
  at(R: number, T: number, y: number): V3 { return [this.out[0] * R + this.side[0] * T, y, this.out[2] * R + this.side[2] * T]; }
  /** A flat piece that faces `to`, `uv` in metres. */
  face(g: Geo, p: V3[], to: V3): void {
    const n = v3.norm(v3.cross(v3.sub(p[1]!, p[0]!), v3.sub(p[2]!, p[0]!))), back = v3.dot(n, to) < 0, l = back ? p.slice().reverse() : p, m = back ? v3.scale(n, -1) : n, flat = Math.abs(m[1]) > 0.7, i = g.vertexCount;
    for (const q of l) g.v(q, m, flat ? q[0] : q[0] * -m[2] + q[2] * m[0], flat ? q[2] : q[1]); for (let k = 2; k < l.length; k++) g.tri(i, i + k - 1, i + k);
  }
  /** Upright across the way out, along it, and lying. */
  front(g: Geo, R: number, t0: number, t1: number, y0: number, y1: number, to: 1 | -1): void { this.face(g, [this.at(R, t0, y0), this.at(R, t1, y0), this.at(R, t1, y1), this.at(R, t0, y1)], to > 0 ? this.out : this.inn); }
  wall(g: Geo, T: number, r0: number, r1: number, y0: number, y1: number, to: 1 | -1): void { this.face(g, [this.at(r0, T, y0), this.at(r1, T, y0), this.at(r1, T, y1), this.at(r0, T, y1)], to > 0 ? this.side : this.left); }
  flat(g: Geo, y: number, r0: number, r1: number, t0: number, t1: number, to: 1 | -1): void { this.face(g, [this.at(r0, t0, y), this.at(r1, t0, y), this.at(r1, t1, y), this.at(r0, t1, y)], to > 0 ? UP : DOWN); }
  /** R, T, y from … to; `skip`: R r T t Y y, the farther and the nearer end of each. */
  block(g: Geo, r0: number, r1: number, t0: number, t1: number, y0: number, y1: number, skip = ''): void {
    if (!skip.includes('R')) this.front(g, r1, t0, t1, y0, y1, 1); if (!skip.includes('r')) this.front(g, r0, t0, t1, y0, y1, -1); if (!skip.includes('T')) this.wall(g, t1, r0, r1, y0, y1, 1);
    if (!skip.includes('t')) this.wall(g, t0, r0, r1, y0, y1, -1); if (!skip.includes('Y')) this.flat(g, y1, r0, r1, t0, t1, 1); if (!skip.includes('y')) this.flat(g, y0, r0, r1, t0, t1, -1);
  }
}

/** Heights of the steelwork: a beam between the cabins, brackets for the rails. Towards `THIN` the bars lose their depth: looking up from the foot their undersides would close the shaft, in specks as small as a pixel. */ const BEAM = 4 * WELL.step, HEAD = 341.6, THIN = 170;
/** Everything in one shaft that stands still. `panes`: where its glass goes; `inside`: with what only a visitor in the cabin gets to see. */
export function well(g: Geo, panes: Geo, b: Bay, inside: boolean): void {
  const { back, half: H, pier, gap: W, pane: P, step, y0, y1 } = WELL, rows = 44, row = (HEAD + 1) / rows, long = (f: (a: number, b: number) => void, n = 12): void => { for (let i = 0; i < n; i++) f(-1 + ((HEAD + 1) * i) / n, -1 + ((HEAD + 1) * (i + 1)) / n); };
  for (let i = 0; i < rows; i++) { const a = -1 + i * row, c = a + row; g.use(a > y1 - 3 ? BARE : WALLS); b.front(g, back, -H, H, a, c, 1); g.use(a > y1 - 3 ? BARE : SIDES); for (const s of [-1, 1] as const) { b.wall(g, s * H, back, pier, a, c, s > 0 ? -1 : 1); b.front(g, pier, s > 0 ? W : -H, s > 0 ? H : -W, a, c, -1); } }
  g.use(WALLS); b.flat(g, y0 - 0.003, pier, 7.5, -W, W, 1);
  // guide rails: one between the cabins for both of them, one on either side wall, held by brackets; ropes behind every cabin, a thin one for the governor beside them
  g.use(RAILS); long((a, c) => { b.block(g, 5.7, 5.8, -0.05, 0.05, a, c, 'Yy'); b.block(g, 5.735, 5.765, -0.085, 0.085, a, c, 'Yy'); for (const s of [-1, 1]) { const t = s * 1.965, u = s * 2.1; b.block(g, 5.735, 5.765, Math.min(t, u), Math.max(t, u), a, c, s > 0 ? 'YyT' : 'Yyt'); b.block(g, 5.68, 5.82, s > 0 ? 2.09 : -2.11, s > 0 ? 2.11 : -2.09, a, c, 'Yy'); } b.block(g, 6.45, 6.53, -0.04, 0.04, a, c, 'Yy'); });
  g.use(ROPES); for (const c of CABS) { b.front(g, back + 0.045, c - 0.3, c - 0.08, -1, HEAD, 1); b.front(g, back + 0.045, c + 0.08, c + 0.3, -1, HEAD, 1); const q = c + Math.sign(c) * 0.62; b.block(g, back + 0.03, back + 0.05, q - 0.01, q + 0.01, -1, HEAD, 'rYy'); } for (const s of [-1, 1]) b.wall(g, s * 2.24, 5.0, 5.22, -1, HEAD, s > 0 ? -1 : 1);
  g.use(IRON); for (let y = y0 + 1.2; y < y1; y += BEAM) {
    b.block(g, back, 6.45, -0.045, 0.045, y, y + 0.14, inside ? 'rR' : 'rRY'); for (const s of [-1, 1]) { b.block(g, 5.62, 5.88, s > 0 ? 2.11 : -H, s > 0 ? H : -2.11, y + 0.02, y + 0.12, (s > 0 ? 'T' : 't') + (inside ? '' : 'rY')); if (inside) b.block(g, 5.69, 5.81, s > 0 ? 0.0501 : -0.062, s > 0 ? 0.062 : -0.0501, y + 1.9, y + 2.25, s > 0 ? 't' : 'T'); }
  }
  // the bars before it, dark, with a light lip; the glass between them
  for (let y = y0; y < y1 - 1; y += step) { g.use(BAR); { const deep = Math.max(0, Math.min(1, (THIN - y) / 130)); b.block(g, P - 0.03 - 0.11 * deep, P - 0.02, -W, W, y, y + 0.15, (inside ? 'Tt' : 'TtrY') + (deep ? '' : 'Yy')); } g.use(LIP); b.front(g, P - 0.012, -W, W, y - 0.004, y + 0.044, 1); if (inside) b.flat(g, y - 0.004, P - 0.02, P - 0.012, -W, W, -1); }
  panes.use(GLASS); const bars = Math.round((y1 - y0) / step), each = 27; for (let i = 0; i < bars; i += each) { const n = Math.min(each, bars - i), a = y0 + i * step, c = Math.min(y1, a + n * step), k = panes.vertexCount; for (const [t, y] of [[-W, a], [W, a], [W, c], [-W, c]] as const) panes.v(b.at(P, t, y), b.out, t > 0 ? 2 : 0, (y - y0 - 0.15 + JOINT) / step); panes.tri(k, k + 2, k + 1); panes.tri(k, k + 3, k + 2); }
}
/** What closes the shafts at their upper end, or one would see the lamps of the deck through them. The cabin of a visitor goes right through it: then it is taken away (LID in cn-deck.ts). */
export function lids(g: Geo, bays: readonly Bay[]): void { g.beginPart({ kind: 'lift', pivot: [0, HEAD, 0], radius: 0, rate: 0 }); g.use(PLATES); for (const b of bays) b.flat(g, HEAD - 0.02, WELL.back, 7.4, -WELL.half, WELL.half, -1); g.endPart(); }
/** A cabin that goes by itself, the `i`-th of its shaft, `ahead` of the clock: a box of steel, open to the glass from floor to ceiling, doors with frames of steel in its front. */
export function cab(g: Geo, b: Bay, i: number, ahead: number): void {
  const m = CABS[i]!, W = HALF, X = W + 0.04, B = BACK, F = FRONT, y = PAVE, top = ROOF + 0.3, S = F - 0.38, t = (v: number): number => m + v; g.beginPart({ kind: 'lift', pivot: b.at(WELL.pane, m, y), radius: HIGH, rate: ahead });
  // outside: back, sides as far as their strip of glass, roof with its yoke, the pan under the floor
  g.use(HULL); b.front(g, B - 0.04, t(-X), t(X), y - 0.3, y + top, -1); for (const s of [-1, 1] as const) { b.wall(g, t(s * X), B - 0.04, S, y, y + ROOF, s); b.wall(g, t(s * X), B - 0.04, F, y - 0.3, y, s); b.wall(g, t(s * X), B - 0.04, F, y + ROOF, y + top, s); } b.flat(g, y + top, B - 0.04, F, t(-X), t(X), 1); b.flat(g, y - 0.3, B - 0.04, F, t(-X), t(X), -1);
  g.use(IRON); b.block(g, 5.64, 5.86, t(-X), t(X), y + top, y + top + 0.24, 'y'); b.block(g, 5.55, 5.95, t(-0.3), t(0.3), y + top + 0.24, y + top + 0.34, 'y'); for (const s of [-1, 1]) for (const q of [y - 0.42, y + top + 0.04]) b.block(g, 5.67, 5.83, t(s * 0.85 - 0.07), t(s * 0.85 + 0.07), q, q + 0.12); b.block(g, B + 0.2, B + 0.75, t(-0.7), t(-0.15), y + top, y + top + 0.35, 'y');
  // the front: a band under the floor and one over the doors, corner posts, the frames of both leaves with their wide meeting edge
  g.use(STEEL); b.front(g, F, t(-X), t(X), y - 0.3, y, 1); b.front(g, F, t(-X), t(X), y + DOOR_H, y + top, 1); for (const s of [-1, 1]) { b.block(g, F - 0.07, F, t(s > 0 ? W - 0.05 : -X), t(s > 0 ? X : -W + 0.05), y, y + DOOR_H, 'Yy'); b.block(g, S - 0.05, S, t(s > 0 ? W - 0.01 : -X), t(s > 0 ? X : -W + 0.01), y, y + ROOF, 'Yy'); b.block(g, F - 0.05, F, t(s > 0 ? GATE : -GATE - 0.05), t(s > 0 ? GATE + 0.05 : -GATE), y, y + DOOR_H, 'Yy'); }
  b.block(g, F + 0.01, F + 0.035, t(-0.1), t(0.1), y + 0.02, y + DOOR_H, 'yr'); b.front(g, F + 0.02, t(-GATE), t(GATE), y + 0.02, y + 0.13, 1); b.front(g, F + 0.02, t(-GATE), t(GATE), y + DOOR_H - 0.07, y + DOOR_H, 1);
  // inside
  g.use(FLOOR); b.flat(g, y, B, F, t(-W), t(W), 1); g.use(CEIL); b.flat(g, y + ROOF, B, F, t(-W), t(W), -1); g.use(LAMP); for (const s of [-1, 1]) b.flat(g, y + ROOF - 0.01, B + 0.3, F - 0.35, t(s * 0.45 - 0.14), t(s * 0.45 + 0.14), -1);
  for (const [mat, a, c] of [[LOWER, 0, 0.88], [UPPER, 0.88, ROOF]] as const) { g.use(mat); b.front(g, B, t(-W), t(W), y + a, y + c, 1); for (const s of [-1, 1] as const) b.wall(g, t(s * W), B, S - 0.05, y + a, y + c, s > 0 ? -1 : 1); }
  g.use(STEEL); b.block(g, B + 0.05, B + 0.09, t(-W + 0.1), t(W - 0.1), y + 0.95, y + 0.99); g.endPart();
}
/** The same from more than four hundred metres away, before the ribbed surface that stands for the glass there. */
export function cabFar(g: Geo, b: Bay, i: number, ahead: number): void {
  const m = CABS[i]!, X = HALF + 0.04, y = PAVE; g.beginPart({ kind: 'lift', pivot: b.at(WELL.pane, m, y), radius: HIGH, rate: ahead }); g.use(HULL); b.front(g, 7.13, m - X, m + X, y - 0.3, y, 1); b.front(g, 7.13, m - X, m + X, y + DOOR_H, y + ROOF + 0.3, 1); g.use(GLINT); b.front(g, 7.13, m - X, m + X, y, y + DOOR_H, 1); g.endPart();
}
/** What balances a cabin: a frame of iron plates in the gap by the side wall, up when the cabin is down. */
export function counterweight(g: Geo, b: Bay, i: number, ahead: number): void {
  const s = Math.sign(CABS[i]!), t0 = s > 0 ? 2.0 : -2.21, t1 = s > 0 ? 2.21 : -2.0, y = PAVE + 0.4; g.beginPart({ kind: 'lift', pivot: b.at(5.1, (t0 + t1) / 2, y), radius: HIGH, rate: (ahead + 0.5) % 1 });
  g.use(PLATES); for (let k = 0; k < 5; k++) b.block(g, 4.78, 5.46, t0 + 0.02, t1 - 0.02, y + 0.15 + k * 0.58, y + 0.15 + k * 0.58 + 0.56, k ? 'y' : ''); g.use(IRON); for (const r of [4.72, 5.46]) b.block(g, r, r + 0.06, t0, t1, y, y + 3.2, 'y'); b.block(g, 4.72, 5.52, t0, t1, y + 3.08, y + 3.24); b.block(g, 4.72, 5.52, t0, t1, y, y + 0.14); g.endPart();
}
/** How far a cabin is ahead of the others in its round. */
export const aheadOf = (leg: number, i: number): number => (leg / 6 + AHEAD[i]!) % 1;
