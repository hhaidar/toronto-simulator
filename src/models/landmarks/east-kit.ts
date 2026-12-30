/**
 * Plain walls with rows of windows, roofs with eaves, chimneys, glazed fronts: what the landmarks between downtown and the Don are made of (distillery-*.ts, corktown.ts, regent-park.ts, west-don.ts, queen-east.ts).
 * Everything stands on a Face, so walls may run at any angle. `hi` = seen from the pavement; without it the same shape for far away and for the rays: no holes in the wall, a pane laid on it instead.
 */
import { Geo, rng, type V2, type V3 } from '../../core/geo.ts';
import { defineMaterial, Emit, M } from '../../core/materials.ts';
import { arch, beam, clamp, clean, Face, rect, reveal, ringOffset, sheet, skirt, slab, sweep } from './kit.ts';
import { type CutName, letters, lettersWidth } from './letters.ts';
import { GL, L, litGlass } from './mats.ts';
import type { Piece } from './types.ts';

export const EK = {
  /** red brick of Gooderham and Worts, cleaned */ brick: defineMaterial('east.brick', { color: [0.475, 0.225, 0.16], rough: 0.9, tex: 'brick_red' }),
  /** the same behind a hundred years of coal */ sooty: defineMaterial('east.brick.dark', { color: [0.335, 0.165, 0.125], rough: 0.92, tex: 'brick_red' }),
  /** arches, corbels and courses, a shade darker than the wall */ rubbed: defineMaterial('east.brick.rubbed', { color: [0.4, 0.17, 0.115], rough: 0.88, tex: 'brick_red' }),
  buff: defineMaterial('east.brick.buff', { color: [0.66, 0.565, 0.42], rough: 0.9, tex: 'brick_buff' }), brown: defineMaterial('east.brick.brown', { color: [0.33, 0.225, 0.17], rough: 0.9, tex: 'brick_dark' }),
  /** Kingston limestone in courses, rock-faced */ lime: defineMaterial('east.limestone', { color: [0.52, 0.51, 0.475], rough: 0.93, tex: 'brick_buff', texSize: 6.4 }), /** the same, dressed: quoins, heads, sills */ ashlar: defineMaterial('east.limestone.dressed', { color: [0.605, 0.59, 0.545], rough: 0.88, tex: 'limestone' }),
  stone: defineMaterial('east.stone', { color: [0.63, 0.59, 0.51], rough: 0.87, tex: 'limestone' }),
  /** the green of all the woodwork of the Distillery */ green: defineMaterial('east.paint.green', { color: [0.045, 0.125, 0.085], rough: 0.55 }), greenPlank: defineMaterial('east.planks.green', { color: [0.06, 0.15, 0.105], rough: 0.65, tex: 'wood_planks' }),
  cream: defineMaterial('east.paint.cream', { color: [0.74, 0.7, 0.6], rough: 0.6 }), black: defineMaterial('east.paint.black', { color: [0.03, 0.03, 0.032], rough: 0.5 }), red: defineMaterial('east.paint.red', { color: [0.46, 0.05, 0.045], rough: 0.5 }), gold: defineMaterial('east.paint.yellow', { color: [0.84, 0.62, 0.05], rough: 0.5 }),
  oak: defineMaterial('east.oak', { color: [0.29, 0.17, 0.095], rough: 0.65, tex: 'wood_planks' }), tar: defineMaterial('east.roof.tar', { color: [0.2, 0.2, 0.2], rough: 0.95, tex: 'roof_gravel' }), tin: defineMaterial('east.roof.tin', { color: [0.24, 0.255, 0.265], rough: 0.55, metal: 0.35 }), shingle: defineMaterial('east.roof.shingle', { color: [0.155, 0.15, 0.15], rough: 0.94, tex: 'roof_gravel', texSize: 1.6 }),
  iron: defineMaterial('east.iron', { color: [0.055, 0.055, 0.058], rough: 0.55, metal: 0.4 }), rust: defineMaterial('east.corten', { color: [0.31, 0.145, 0.075], rough: 0.85 }), zinc: defineMaterial('east.zinc', { color: [0.42, 0.44, 0.455], rough: 0.45, metal: 0.45 }),
  concrete: defineMaterial('east.concrete', { color: [0.6, 0.6, 0.585], rough: 0.88, tex: 'concrete_wall' }), white: defineMaterial('east.metal.white', { color: [0.8, 0.81, 0.81], rough: 0.5 }), /** glass printed white, for guards */ frit: defineMaterial('east.glass.frit', { color: [0.7, 0.75, 0.76], rough: 0.18, noSnow: true }),
  setts: defineMaterial('east.setts', { color: [0.335, 0.19, 0.145], rough: 0.92, tex: 'pavers_brick' }), lamp: defineMaterial('east.lamp', { color: [0.85, 0.75, 0.55], rough: 0.4, emissive: [1, 0.78, 0.46], emit: 6, channel: Emit.Night }),
};

let fine: Geo | null = null;
/** Where the small things go that are only seen from nearby: bars, sills, arches, teeth, railings. */
export const small = (g: Geo): Geo => fine ?? g;
/** Builds a model three times over: the thing itself, the small things on it (a `Piece` of the landmark), and the far one. */
export function threefold(draw: (g: Geo, hi: boolean) => void): { geo: Geo; fine: Geo; far: Geo } { const geo = new Geo(), far = new Geo(), f = new Geo(); fine = f; try { draw(geo, true); } finally { fine = null; } draw(far, false); return { geo: clean(geo), fine: clean(f), far: clean(far) }; }
/** The piece the small things make. */
export const near = (id: string, lod: Geo, maxDist = 130): Piece[] => [{ id: `${id}-fine`, lods: [lod], maxDist, at: [[0, 0, 0, 0]] }];

export type Fill = 'sash' | 'planks' | 'glazed' | 'louvres' | 'blind' | 'void';
/** One opening of a wall: middle, width, foot, springing (of a flat head its top), and how far the head rises above that. */
export interface Open {
  u: number; w: number; v0: number; v1: number; rise?: number; fill?: Fill; /** panes across, panes up */ panes?: readonly [number, number];
  /** stone under it */ sill?: boolean; /** height of the arch or lintel over it, 0 = none */ head?: number; glass?: number; frame?: number; depth?: number; seg?: number; /** colour of plank doors */ leaf?: number; /** nothing shines in it at night */ dark?: boolean;
}
/** What a wall is made of: `head` = arches and lintels, `sill`, `frame` = woodwork. */
export interface Coat { wall: number; head: number; sill: number; frame: number }
export const BRICK: Coat = { wall: EK.brick, head: EK.rubbed, sill: EK.ashlar, frame: EK.green };

export const loopOf = (o: Open): V2[] => (o.rise ? arch(o.u - o.w / 2, o.v0, o.u + o.w / 2, o.v1, o.rise, o.seg ?? (o.rise > o.w * 0.35 ? 8 : 3)) : rect(o.u - o.w / 2, o.v0, o.u + o.w / 2, o.v1));
/** A row of equal openings, their middles from u0 to u1. */
export const row = (n: number, u0: number, u1: number, o: Omit<Open, 'u'>, skip: readonly number[] = []): Open[] => Array.from({ length: n }, (_, i) => ({ ...o, u: n > 1 ? u0 + ((u1 - u0) * i) / (n - 1) : (u0 + u1) / 2 })).filter((_, i) => !skip.includes(i));
/** Whether a light burns behind a window is drawn from where it is. */
const glow = (f: Face, o: Open): number => { const p = f.p(o.u, o.v0), s = Math.sin(p[0] * 12.9 + p[1] * 37.7 + p[2] * 78.2) * 43758.5; return litGlass(s - Math.floor(s)); };

/** Arch of brick or stone round the head of an opening, or a flat lintel: t high, standing proud by d. */
export function header(g: Geo, f: Face, o: Open, t: number, d: number): void {
  if (!o.rise) { const a = o.u - o.w / 2 - t * 0.55, b = o.u + o.w / 2 + t * 0.55; g.quad(f.p(a, o.v1, d), f.p(b, o.v1, d), f.p(b, o.v1 + t, d), f.p(a, o.v1 + t, d)); return; }
  const w = o.w / 2, r = o.rise, R = (w * w + r * r) / (2 * r), cy = o.v1 + r - R, a = Math.asin(clamp(w / R, -1, 1)), half = r > w ? Math.PI - a : a, n = o.seg ?? (r > o.w * 0.35 ? 8 : 3), P = (q: number, i: number): V2 => { const s = half - (2 * half * i) / n; return [o.u + Math.sin(s) * q, cy + Math.cos(s) * q]; };
  for (let i = 0; i < n; i++) { const A = P(R, i + 1), B = P(R, i), C = P(R + t, i), D = P(R + t, i + 1); g.quad(f.p(...A, d), f.p(...B, d), f.p(...C, d), f.p(...D, d)); }
}
/** Stone under a window: level on top, its face runs back to the wall below. */
export function ledge(g: Geo, f: Face, u0: number, u1: number, v: number, h = 0.14, d = 0.065): void { g.quad(f.p(u0, v, d), f.p(u1, v, d), f.p(u1, v, 0), f.p(u0, v, 0)); g.quad(f.p(u0, v - h, 0), f.p(u1, v - h, 0), f.p(u1, v, d), f.p(u0, v, d)); }
/** Flat strip in front of a wall: enough for bars, stiles and hinges that nobody sees from the side. */
const strip = (g: Geo, f: Face, u0: number, v0: number, u1: number, v1: number, d: number): void => { g.quad(f.p(u0, v0, d), f.p(u1, v0, d), f.p(u1, v1, d), f.p(u0, v1, d)); };
/** Plank doors in an opening: leaves, ledges and long iron hinges. */
function planks(g: Geo, f: Face, o: Open, loop: V2[], d: number): void {
  g.use(o.leaf ?? EK.greenPlank); sheet(g, f, loop, [], -d); g = small(g); const a = o.u - o.w / 2, b = o.u + o.w / 2, h = o.v1 - o.v0; g.use(o.frame ?? EK.green);
  strip(g, f, o.u - 0.05, o.v0, o.u + 0.05, o.v1 + (o.rise ?? 0) * 0.98, -d + 0.03); for (const v of h > 1.6 ? [0.12, 0.55, 0.92] : [0.2, 0.85]) strip(g, f, a, o.v0 + h * v - 0.07, b, o.v0 + h * v + 0.07, -d + 0.022);
  if (o.v0 > 4) return; g.use(EK.iron); for (const v of [0.12, 0.92]) for (const s of [0, 1]) strip(g, f, s ? b - o.w * 0.34 : a, o.v0 + h * v - 0.03, s ? b : a + o.w * 0.34, o.v0 + h * v + 0.03, -d + 0.04);
}
/** Shop doors: glass in a frame from the ground up, a light above. */
function glazed(g: Geo, f: Face, o: Open, loop: V2[], d: number, frame: number): void {
  g.use(o.glass ?? GL.lobby); sheet(g, f, loop, [], -d); g = small(g); g.use(frame); const a = o.u - o.w / 2, b = o.u + o.w / 2, n = Math.max(1, o.panes?.[0] ?? Math.round(o.w / 1.05)), top = Math.min(o.v1, o.v0 + 2.3), up = o.v1 + (o.rise ?? 0);
  for (let i = 0; i <= n; i++) { const u = clamp(a + ((b - a) * i) / n, a + 0.045, b - 0.045); strip(g, f, u - 0.05, o.v0, u + 0.05, i && i < n ? up - 0.02 : o.v1, -d + 0.04); }
  strip(g, f, a, o.v0, b, o.v0 + 0.28, -d + 0.032); if (up - top > 0.25) strip(g, f, a, top, b, top + 0.09, -d + 0.045); strip(g, f, a, o.v1 - 0.07, b, o.v1, -d + 0.032);
  g.use(L.brass); for (let i = 0; i < n; i++) { const u = a + ((b - a) * (i + (i % 2 ? 0.14 : 0.86))) / n; strip(g, f, u - 0.02, o.v0 + 0.85, u + 0.02, o.v0 + 1.25, -d + 0.09); }
}
/** Fills one opening that is already cut out of its wall. */
export function filled(g: Geo, f: Face, o: Open, C: Coat): void {
  const s = small(g), loop = loopOf(o), d = o.depth ?? 0.2, fill = o.fill ?? 'sash', frame = o.frame ?? C.frame;
  if (fill === 'sash') { // flat frame and bars close before the pane: dozens of these stand in one wall
    const high = o.v0 > 4.2, [px, py] = o.panes ?? [3, 3], nx = high ? Math.min(px, 2) : px, ny = high ? Math.max(Math.min(py, 2), py - 1) : py, a = o.u - o.w / 2, b = o.u + o.w / 2, top = o.v1 + (o.rise ?? 0), t = 0.065, e = 0.018, q = -d + 0.025; g.use(C.wall); reveal(g, f, loop, 0, -d); g.use(o.glass ?? (o.dark ? GL.dark : glow(f, o))); sheet(g, f, loop, [], -d); s.use(frame); for (const [x0, y0, x1, y1] of [[a, o.v0, a + t, o.v1], [b - t, o.v0, b, o.v1], ...(high ? [] : [[a + t, o.v0, b - t, o.v0 + t * 1.3]]), ...(o.rise ? [] : [[a + t, o.v1 - t, b - t, o.v1]])] as [number, number, number, number][]) s.quad(f.p(x0, y0, q), f.p(x1, y0, q), f.p(x1, y1, q), f.p(x0, y1, q));
    for (let i = 1; i < nx; i++) { const u = a + ((b - a) * i) / nx, x = Math.abs(u - o.u) / (o.w / 2), h = top - (o.rise ?? 0) * x * x - t; s.quad(f.p(u - e, o.v0 + t, q), f.p(u + e, o.v0 + t, q), f.p(u + e, h, q), f.p(u - e, h, q)); }
    for (let j = 1; j < ny; j++) { const v = o.v0 + ((o.v1 + (o.rise ?? 0) * 0.5 - o.v0) * j) / ny, k = j * 2 === ny ? e * 1.9 : e; s.quad(f.p(a + t, v - k, q), f.p(b - t, v - k, q), f.p(b - t, v + k, q), f.p(a + t, v + k, q)); }
  }
  else { g.use(C.wall); reveal(g, f, loop, 0, -d); if (fill === 'planks') planks(g, f, o, loop, d); else if (fill === 'glazed') glazed(g, f, o, loop, d, frame); else if (fill === 'blind') sheet(g, f, loop, [], -d); else if (fill === 'louvres') { g.use(EK.black); sheet(g, f, loop, [], -d); s.use(frame); const n = Math.max(2, Math.round((o.v1 - o.v0) / 0.28)); for (let i = 0; i < n; i++) { const v = o.v0 + ((o.v1 - o.v0) * (i + 0.5)) / n; s.quad(f.p(o.u - o.w / 2, v - 0.1, -0.05), f.p(o.u + o.w / 2, v - 0.1, -0.05), f.p(o.u + o.w / 2, v + 0.08, -d + 0.01), f.p(o.u - o.w / 2, v + 0.08, -d + 0.01)); } } }
  if (o.sill ?? (fill === 'sash' || fill === 'louvres')) { s.use(C.sill); ledge(s, f, o.u - o.w / 2 - 0.09, o.u + o.w / 2 + 0.09, o.v0); }
  const t = o.head ?? (o.rise ? 0.24 : 0.22); if (t > 0) { s.use(C.head); header(s, f, o, t, 0.016); }
}
/** A wall of any outline with its openings. */
export function facade(g: Geo, hi: boolean, f: Face, outline: V2[], opens: readonly Open[], C: Coat, d = 0): void {
  if (d) f = new Face(f.p(0, 0, d), f.ux, f.uz, f.len); g.use(C.wall);
  if (!hi) { sheet(g, f, outline); for (const o of opens) { if (o.fill === 'blind') continue; const a = o.u - o.w / 2, b = o.u + o.w / 2, t = o.v1 + (o.rise ?? 0) * 0.7; g.use(o.fill === 'planks' ? (o.leaf ?? EK.greenPlank) : o.fill === 'void' ? EK.black : o.glass ?? (o.dark ? GL.dark : glow(f, o))); g.quad(f.p(a, o.v0, 0.02), f.p(b, o.v0, 0.02), f.p(b, t, 0.02), f.p(a, t, 0.02)); } return; }
  sheet(g, f, outline, opens.map(loopOf)); for (const o of opens) filled(g, f, o, C);
}
/** The same for a plain upright wall over the whole face. */
export const front = (g: Geo, hi: boolean, f: Face, v0: number, v1: number, opens: readonly Open[], C: Coat): void => facade(g, hi, f, rect(0, v0, f.len, v1), opens, C);
/** Walls round a ring; `opens[i]` = the openings of its edge i, null = no wall there. */
export function block(g: Geo, hi: boolean, ring: readonly number[], v0: number, v1: number, opens: readonly (readonly Open[] | null | undefined)[], C: Coat): Face[] { const F = Face.ring([...ring]); F.forEach((f, i) => { if (opens[i] !== null) front(g, hi, f, v0, v1, opens[i] ?? [], C); }); return F; }

// ---------------------------------------------------------------- roofs

export interface Roof { roof: number; /** fascia, soffit, verge */ edge: number; /** eaves */ over?: number; /** overhang at the gables, in front and behind */ verge?: number; back?: number; t?: number }
/** Gabled roof with thickness and overhangs: the gable stands on the face from u0 to u1, the ridge runs back into the building for `deep`. Closed on all sides. */
export function gableRoof(g: Geo, f: Face, u0: number, u1: number, eave: number, ridge: number, deep: number, s: Roof): void {
  const { over = 0.4, verge = 0.25, back = verge, t = 0.2 } = s, um = (u0 + u1) / 2, k = (ridge - eave) / ((u1 - u0) / 2), a = u0 - over, b = u1 + over, y = eave - over * k, F = verge, B = -deep - back, P = (u: number, v: number, d: number): V3 => f.p(u, v, d);
  g.use(s.roof); g.quad(P(a, y + t, B), P(a, y + t, F), P(um, ridge + t, F), P(um, ridge + t, B)); g.quad(P(b, y + t, F), P(b, y + t, B), P(um, ridge + t, B), P(um, ridge + t, F));
  g.use(s.edge); g.quad(P(a, y, F), P(a, y, B), P(um, ridge, B), P(um, ridge, F)); g.quad(P(b, y, B), P(b, y, F), P(um, ridge, F), P(um, ridge, B)); g.quad(P(a, y, B), P(a, y, F), P(a, y + t, F), P(a, y + t, B)); g.quad(P(b, y, F), P(b, y, B), P(b, y + t, B), P(b, y + t, F));
  g.quad(P(a, y, F), P(um, ridge, F), P(um, ridge + t, F), P(a, y + t, F)); g.quad(P(um, ridge, F), P(b, y, F), P(b, y + t, F), P(um, ridge + t, F)); g.quad(P(um, ridge, B), P(a, y, B), P(a, y + t, B), P(um, ridge + t, B)); g.quad(P(b, y, B), P(um, ridge, B), P(um, ridge + t, B), P(b, y + t, B));
}
/** Roof with four slopes over a ring of four corners, the ridge along its longer sides: level eaves, closed below. */
export function hipRoof(g: Geo, ring: readonly number[], eave: number, top: number, s: Roof & { /** length of a level top, as part of the half width */ flat?: number }): void {
  const { over = 0.45, t = 0.22, flat = 0 } = s, o = ringOffset([...ring], over), q = (i: number): V2 => [o[(i % 4) * 2]!, o[(i % 4) * 2 + 1]!], L = (i: number): number => Math.hypot(q(i + 1)[0] - q(i)[0], q(i + 1)[1] - q(i)[1]), w = Math.min(L(0), L(1)), in_ = (w / 2) * (1 - flat);
  g.use(s.edge); g.cap(o, eave, false); g.extrude(o, eave, eave + t, { top: false }); g.use(s.roof); const inner = ringOffset(o, -in_); skirt(g, o, eave + t, inner, top); if (flat > 0) g.cap(inner, top);
}
const turned = (r: number[]): number[] => { const o: number[] = []; for (let i = r.length - 2; i >= 0; i -= 2) o.push(r[i]!, r[i + 1]!); return o; };
/** Flat roof behind a parapet: the wall outside is there already, up to y + h. */
export function flatRoof(g: Geo, ring: readonly number[], y: number, h: number, t: number, wall: number, cope: number, roof: number = EK.tar, holes: number[][] = []): void {
  const r = [...ring], i = ringOffset(r, -t); g.use(roof); g.cap(h > 0 ? i : r, y, true, holes); if (h <= 0) return; g.use(wall); for (const f of Face.ring(i)) { const b = f.back(); g.quad(b.p(0, y), b.p(b.len, y), b.p(b.len, y + h), b.p(0, y + h)); }
  g.use(cope); const o = ringOffset(r, 0.05), j = turned(ringOffset(r, -t - 0.04)); g.extrude(o, y + h, y + h + 0.09, { holes: [j] }); g.cap(o, y + h, false, [j]);
}
/** Roof falling gently from one side to the other behind a parapet that follows it: `y` gives its height at a point; the walls outside reach y + h. */
export function shedRoof(g: Geo, ring: readonly number[], y: (x: number, z: number) => number, h: number, t: number, wall: number, cope: number, roof: number = EK.tar): void {
  const r = [...ring], i = ringOffset(r, -t), o = ringOffset(r, 0.05), n = r.length / 2, P = (q: number[], k: number, e: number): V3 => { const x = q[(k % n) * 2]!, z = q[(k % n) * 2 + 1]!; return [x, y(x, z) + e, z]; }; g.use(roof); g.cap(i, y);
  for (let k = 0; k < n; k++) { g.use(wall); g.quad(P(i, k + 1, 0), P(i, k, 0), P(i, k, h), P(i, k + 1, h)); g.use(cope); g.quad(P(o, k, h + 0.08), P(o, k + 1, h + 0.08), P(i, k + 1, h + 0.08), P(i, k, h + 0.08)); g.quad(P(o, k, h - 0.02), P(o, k + 1, h - 0.02), P(o, k + 1, h + 0.08), P(o, k, h + 0.08)); g.quad(P(i, k + 1, h - 0.02), P(i, k, h - 0.02), P(i, k, h + 0.08), P(i, k + 1, h + 0.08)); }
}
/** Square chimney, a little narrower at the top, with a corbelled crown. */
export function stack(g: Geo, hi: boolean, x: number, z: number, y0: number, y1: number, w0: number, w1: number, wall: number, band: number, yaw = 0, crown = 1): void {
  const c = Math.cos(yaw), s = Math.sin(yaw), R = (w: number): number[] => [[-1, -1], [-1, 1], [1, 1], [1, -1]].flatMap(([a, b]) => [x + ((a! * c + b! * s) * w) / 2, z + ((-a! * s + b! * c) * w) / 2]), k = w1 * 0.16 * crown, h = Math.min((y1 - y0) * 0.12, w1 * 1.3) * crown, body = y1 - h;
  g.use(wall); skirt(g, R(w0), y0, R(w1), body); if (!hi) { g.extrude(R(w1 + k * 1.6), body, y1); g.cap(R(w1 + k * 1.6), body, false); return; }
  let y = body, w = w1; for (const [q, e, m] of [[0.7, 0.14, band], [1.3, 0.16, band], [1.9, 0.38, wall], [2.6, 0.12, band], [1.9, 0.2, wall]] as const) { const v = w1 + k * q, y2 = y + h * e; g.use(m); if (v > w) g.cap(R(v), y, false, [R(w)]); else g.cap(R(w), y, true, [R(v)]); g.extrude(R(v), y, y2, { top: false }); y = y2; w = v; }
  g.use(band); g.cap(R(w), y, true, [R(w1 * 0.62)]); g.use(EK.black); g.cap(R(w1 * 0.62), y - 0.02);
}

/** Floors that stand out beyond the glass of a tower, one above the other: slab with its soffit, a guard at the edge. `ring(k)` = outline of floor k, `core` = the wall behind them. */
export function decks(g: Geo, hi: boolean, core: readonly number[], n: number, y0: number, step: number, ring: (k: number) => number[], guard: (k: number) => number, slabs: number, t = 0.24, h = 1.05): void {
  const hole = [...core]; for (let k = 0; k < n; k++) { const r = ring(k), y = y0 + k * step, F = Face.ring(r); g.use(slabs); for (const f of F) g.quad(f.p(0, y - t), f.p(f.len, y - t), f.p(f.len, y), f.p(0, y)); if (!hi) continue; g.cap(r, y - t, false, k ? [hole] : []); g.cap(r, y, true, [hole]); g.use(guard(k)); for (const f of Face.ring(ringOffset(r, -0.05))) g.quad(f.p(0, y), f.p(f.len, y), f.p(f.len, y + h), f.p(0, y + h)); for (const f of Face.ring(ringOffset(r, -0.06))) g.quad(f.p(f.len, y), f.p(0, y), f.p(0, y + h), f.p(f.len, y + h)); }
}

// ---------------------------------------------------------------- details

/** Course of projecting bricks round a ring or along a path, `n` steps, going out by p. */
export const corbel = (g: Geo, path: readonly number[], closed: boolean, y: number, n: number, p: number, h: number, mat: number): void => { g.use(mat); sweep(g, [...path], closed, Array.from({ length: n }, (_, i): V2[] => [[(p * (i + 1)) / n, (h * i) / n], [(p * (i + 1)) / n, (h * (i + 1)) / n]]).flat().concat([[0, h]]), y, !closed); };
/** Brick piers with their middles at `u`, from v0 up to the frieze that joins them under the eaves (v1), and small corbels below it. */
export function piers(g: Geo, hi: boolean, f: Face, u: readonly number[], v0: number, v1: number, w: number, d: number, mat: number, o: { frieze?: number; step?: number; foot?: number } = {}): void {
  if (!hi) return; const { frieze = 0.5, step = 1.9, foot = 0 } = o, v = v1 - frieze; g.use(mat); for (const c of u) { const a = clamp(c - w / 2, 0, f.len - w); slab(g, f, a, v0, a + w, v, 0, d, frieze > 0 ? 'tb' : 'b'); if (foot > 0) { slab(g, f, a - 0.04, v0, a + w + 0.04, foot, 0, d + 0.05, 'b'); } }
  if (frieze > 0) { slab(g, f, 0, v, f.len, v1, 0, d); if (step > 0) { const q = small(g); q.use(mat); teeth(q, f, 0.1, f.len - 0.1, v - 0.28, 0.28, step * 0.5, step, d); } }
}
/** Wall that stands up above a roof behind it, with the slopes of a gable: front, back and the coping. */
export function parapetGable(g: Geo, hi: boolean, f: Face, opens: readonly Open[], C: Coat, eave: number, ridge: number, up: number, t = 0.45, cope: number = C.sill): void {
  const L = f.len, m = L / 2; facade(g, hi, f, [[0, 0], [L, 0], [L, eave + up], [m, ridge + up], [0, eave + up]], opens, C); g.use(C.wall);
  g.quad(f.p(m, ridge - 0.3, -t), f.p(0, eave - 0.3, -t), f.p(0, eave + up, -t), f.p(m, ridge + up, -t)); g.quad(f.p(L, eave - 0.3, -t), f.p(m, ridge - 0.3, -t), f.p(m, ridge + up, -t), f.p(L, eave + up, -t)); for (const [u, a, b] of [[0, 0, -t], [L, -t, 0]] as const) if (u) g.quad(f.p(u, eave - 0.3, b), f.p(u, eave - 0.3, a), f.p(u, eave + up, a), f.p(u, eave + up, b)); else g.quad(f.p(u, eave - 0.3, b), f.p(u, eave - 0.3, a), f.p(u, eave + up, a), f.p(u, eave + up, b));
  g.use(cope); const k = [f.nx * 0.001, 1, f.nz * 0.001] as V3; beam(g, f.p(-0.08, eave + up + 0.05, -t / 2), f.p(m, ridge + up + 0.07, -t / 2), t + 0.16, 0.14, k); beam(g, f.p(L + 0.08, eave + up + 0.05, -t / 2), f.p(m, ridge + up + 0.07, -t / 2), t + 0.16, 0.14, k);
}
/** Row of little brick teeth under a cornice. */
export function teeth(g: Geo, f: Face, u0: number, u1: number, v: number, h: number, w: number, step: number, d: number): void { const n = Math.max(1, Math.round((u1 - u0) / step)); for (let i = 0; i < n; i++) { const u = u0 + ((u1 - u0) * (i + 0.5)) / n, a = u - w / 2, b = u + w / 2, A = f.p(a, v, 0), B = f.p(b, v, 0), C = f.p(b, v + h, d), D = f.p(a, v + h, d); g.quad(A, B, C, D); g.face3(f.p(a, v + h, 0), A, D); g.face3(B, f.p(b, v + h, 0), C); } }
/** Corner stones, long and short by turns, on both sides of the corner at u = 0 of `f` (`e` = the wall that ends there). */
export function quoins(g: Geo, e: Face, f: Face, v0: number, v1: number, h: number, mat: number, long = 0.55, short = 0.32, d = 0.02): void { g.use(mat); const n = Math.round((v1 - v0) / h); for (let i = 0; i < n; i++) { const a = v0 + ((v1 - v0) * i) / n + 0.012, b = v0 + ((v1 - v0) * (i + 1)) / n - 0.012, w = i % 2 ? long : short, q = i % 2 ? short : long, L = e.len; g.quad(f.p(-d, a, d), f.p(w, a, d), f.p(w, b, d), f.p(-d, b, d)); g.quad(e.p(L - q, a, d), e.p(L + d, a, d), e.p(L + d, b, d), e.p(L - q, b, d)); } }
/** Rainwater pipe down a wall. */
export function pipe(g: Geo, f: Face, u: number, v0: number, v1: number, mat: number = EK.iron): void { g.use(mat); slab(g, f, u - 0.055, v0, u + 0.055, v1, 0.02, 0.13, 'tb'); slab(g, f, u - 0.12, v1 - 0.3, u + 0.12, v1, 0, 0.2); }
export interface Lettering { cut?: CutName; /** colour of the letters */ face?: number; /** board behind them; without it they stand on the wall */ board?: number; edge?: number; pad?: number; d?: number; track?: number; sx?: number; depth?: number }
/** Name of a house or a shop: letters of height h with their middle at u and their foot at v, on a board if there is one. */
export function sign(g: Geo, hi: boolean, f: Face, u: number, v: number, t: string, h: number, o: Lettering = {}): void {
  const { cut = 'sans', face = EK.cream, board, edge, pad = h * 0.55, d = board === undefined ? 0.02 : 0.16, track = 0.03, sx = 1, depth = 0 } = o, w = lettersWidth(cut, t, h, track, sx) / 2 + pad * 1.3;
  if (board !== undefined) { if (edge !== undefined && hi) { small(g).use(edge); slab(small(g), f, u - w - 0.05, v - pad - 0.05, u + w + 0.05, v + h + pad + 0.05, 0, d - 0.03); } g.use(board); slab(g, f, u - w, v - pad, u + w, v + h + pad, 0, d); } if (hi) letters(small(g), f, cut, t, u, v, h, { center: true, d: d + 0.008, depth, face, side: face, track, sx, tol: h > 0.7 || cut === 'caslon' || cut === 'roman' ? 0.025 : 0.075 });
}
/** Beam with a pulley over a loading door. */
export function hoist(g: Geo, f: Face, u: number, v: number, out = 1.3): void { g.use(EK.iron); beam(g, f.p(u, v, -0.1), f.p(u, v, out), 0.13, 0.22); slab(g, f, u - 0.07, v - 0.42, u + 0.07, v - 0.1, out - 0.32, out - 0.12); }
/** Wall lamp on a bracket; returns where its light is. */
export function lantern(g: Geo, hi: boolean, f: Face, u: number, v: number): V3 { if (hi) { g.use(EK.iron); beam(g, f.p(u, v + 0.34, 0), f.p(u, v + 0.34, 0.42), 0.04); slab(g, f, u - 0.1, v + 0.26, u + 0.1, v + 0.32, 0.3, 0.5); g.use(EK.lamp); const p = f.p(u, v + 0.08, 0.4); g.cylinder([p[0], p[1] - 0.12, p[2]], [p[0], p[1] + 0.18, p[2]], 0.06, 0.09, 6); } return f.p(u, v, 0.55); }
/** Striped or plain awning over a shop front. */
export function awning(g: Geo, f: Face, u0: number, u1: number, v: number, out: number, drop: number, a: number, b = a, stripe = 0.5): void { const n = a === b ? 1 : Math.max(1, Math.round((u1 - u0) / stripe)); for (let i = 0; i < n; i++) { const p = u0 + ((u1 - u0) * i) / n, q = u0 + ((u1 - u0) * (i + 1)) / n; g.use(i % 2 ? b : a); g.quad2(f.p(p, v - drop, out), f.p(q, v - drop, out), f.p(q, v, 0.02), f.p(p, v, 0.02)); g.quad2(f.p(p, v - drop - 0.22, out), f.p(q, v - drop - 0.22, out), f.p(q, v - drop, out), f.p(p, v - drop, out)); } }

// ---------------------------------------------------------------- glazed fronts

export interface Grid { frame: number; /** pane by column and row, counted from the lower left */ glass?: (i: number, j: number) => number; /** glass behind the face */ deep?: number; bar?: number; /** how far the bars stand out */ out?: number }
/** Glazed field of nx by ny panes; `rows` gives their heights instead of an even division. The bars stand in front of the glass. */
export function panes(g: Geo, hi: boolean, f: Face, u0: number, v0: number, u1: number, v1: number, nx: number, ny: number, s: Grid): void {
  const { deep = 0.12, bar = 0.06, out = 0.05 } = s, r = rng(Math.round(Math.abs(f.o[0] * 13 + f.o[2] * 7 + u0 * 31 + v0 * 17)) + 1), pick = s.glass ?? ((): number => litGlass(r()));
  if (!hi) { nx = Math.min(nx, Math.max(1, Math.round((u1 - u0) / 6))); ny = Math.min(ny, Math.max(1, Math.round((v1 - v0) / 4))); }
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = u0 + ((u1 - u0) * i) / nx, b = u0 + ((u1 - u0) * (i + 1)) / nx, c = v0 + ((v1 - v0) * j) / ny, d = v0 + ((v1 - v0) * (j + 1)) / ny; g.use(pick(i, j)); g.quad(f.p(a, c, -deep), f.p(b, c, -deep), f.p(b, d, -deep), f.p(a, d, -deep)); }
  if (!hi) return; g.use(s.frame); if (v0 > 0 && v0 < 0.3) strip(g, f, u0, 0, u1, v0 + 0.01, -deep + out * 0.7); const h = bar / 2; for (let i = 0; i <= nx; i++) { const u = clamp(u0 + ((u1 - u0) * i) / nx, u0 + h, u1 - h); slab(g, f, u - h, v0, u + h, v1, -deep, -deep + out, 'tb'); } for (let j = 0; j <= ny; j++) { const v = clamp(v0 + ((v1 - v0) * j) / ny, v0 + h, v1 - h); slab(g, f, u0, v - h, u1, v + h, -deep, -deep + out * 0.8, 'lr'); }
}
/** Hole of a glazed field: the wall's edge back to the glass. */
export const lining = (g: Geo, f: Face, u0: number, v0: number, u1: number, v1: number, deep: number, mat: number): void => { g.use(mat); reveal(g, f, rect(u0, v0, u1, v1), 0, -deep); };
/** Box standing on the ground or on a roof, turned with a face: from u0 to u1, v0 to v1, d0 (behind) to d1. All six sides unless skipped (l r t b f k: front, back). */
export function cube(g: Geo, f: Face, u0: number, v0: number, u1: number, v1: number, d0: number, d1: number, mat: number, skip = ''): void { g.use(mat); slab(g, f, u0, v0, u1, v1, d0, d1, skip); if (!skip.includes('k')) g.quad(f.p(u1, v0, d0), f.p(u0, v0, d0), f.p(u0, v1, d0), f.p(u1, v1, d0)); }

/** A bay that steps forward under a gable of its own, whose roof runs back into the one behind it. */
export function bay(g: Geo, hi: boolean, f: Face, u0: number, u1: number, out: number, eave: number, ridge: number, deep: number, opens: readonly Open[], C: Coat, r: Roof): Face {
  const b = f.sub(u0, u1, 0, out), w = u1 - u0; facade(g, hi, b, [[0, 0], [w, 0], [w, eave], [w / 2, ridge], [0, eave]], opens, C); cheeks(g, f, u0, u1, 0, eave, out, C.wall); gableRoof(g, b, 0, w, eave, ridge, out + deep, r); return b;
}
/** The two sides of something that stands forward of a wall. */
export function cheeks(g: Geo, f: Face, u0: number, u1: number, v0: number, v1: number, out: number, mat: number): void { g.use(mat); g.quad(f.p(u0, v0, 0), f.p(u0, v0, out), f.p(u0, v1, out), f.p(u0, v1, 0)); g.quad(f.p(u1, v0, out), f.p(u1, v0, 0), f.p(u1, v1, 0), f.p(u1, v1, out)); }
/** Door of a fire hall, set back in an opening of the wall: panels, one row of them glass. */
export function bayDoor(g: Geo, hi: boolean, f: Face, u0: number, u1: number, v1: number, deep: number, mat: number): void {
  const b = f.sub(0, f.len, 0, -deep); g.use(mat); strip(g, b, u0, 0.02, u1, v1, 0); if (!hi) return; const q = small(g), n = Math.round(v1 / 0.62), h = v1 / n, m = 4, w = (u1 - u0) / m; q.use(EK.iron); for (let i = 1; i < n; i++) strip(q, b, u0, h * i - 0.015, u1, h * i + 0.015, 0.006); q.use(GL.dim); for (const j of [2, 3]) for (let k = 0; k < m; k++) strip(q, b, u0 + w * k + 0.12, h * j + 0.09, u0 + w * (k + 1) - 0.12, h * (j + 1) - 0.09, 0.008);
}
/** Wall over a front of glass that sits back: its lower edge, and a post at every end so that nobody looks behind the panes. */
export function overhang(g: Geo, f: Face, u0: number, u1: number, v: number, back: number, wall: number, post: number): void { g.use(wall); g.quad(f.p(u0, v, -back), f.p(u1, v, -back), f.p(u1, v, 0), f.p(u0, v, 0)); for (const u of [u0, u1 - 0.16]) cube(g, f, u, 0, u + 0.16, v, -back - 0.06, 0.004, post, 'bt'); }
/** Rings a little wider than the walls: outlines of the map lie up to a metre beside the survey. For `clear`. */
export const wide = (rings: readonly number[][], world: (r: number[]) => number[], by = 1.6): number[][] => rings.map((r) => world(ringOffset(r, by)));
/** Ring of world corners as metres from the landmark's origin. */
export const from = (ox: number, oz: number) => (...p: number[]): number[] => p.map((v, i) => v - (i % 2 ? oz : ox));
export { clean, M };
