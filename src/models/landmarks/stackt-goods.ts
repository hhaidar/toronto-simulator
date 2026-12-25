/**
 * STACKT market, what the rooms are furnished with. Every thing goes twice: as a plain box of its size and colour into the walls and floors, which rays and feet know and which is what one
 * sees from across the lane (`core`), and with its details into the piece of the room, which is only drawn from close by (`fine`).
 */
import { Geo, v3, type V3 } from '../../core/geo.ts';
import { defineMaterial, Emit } from '../../core/materials.ts';
import { beam, Face, rect, sheet, slab } from './kit.ts';
import { L } from './mats.ts';
import { ART } from './stackt-art.ts';
import { framed } from './stackt-prints.ts';
import { FLOOR } from './stackt-plan.ts';
import { clump, GREEN } from './stackt-green.ts';

type C = [number, number, number];
const mat = (id: string, color: C, rough = 0.8, o: object = {}): number => defineMaterial(`lm.st.in.${id}`, { color, rough, noSnow: true, ...o }), tex = (t: string, texSize?: number): object => ({ tex: t, ...(texSize ? { texSize } : {}) });
export const IN = {
  white: mat('white', [0.86, 0.855, 0.835]), dark: mat('dark', [0.13, 0.135, 0.14]), green: mat('green', [0.13, 0.24, 0.19]), pink: mat('pink', [0.82, 0.58, 0.58]), /** with a little of the light that the strips throw back up */ ceil: mat('ceil', [0.88, 0.87, 0.85], 0.8, { emissive: [1, 0.9, 0.76], emit: 0.1, channel: Emit.Always }), /** the ceiling as rays see it, with the light of the strips on it */ lit: mat('lit', [0.88, 0.88, 0.87], 0.8, { emissive: [1, 0.9, 0.76], emit: 0.5, channel: Emit.Always }),
  wood: mat('wood', [0.55, 0.41, 0.27], 0.6, tex('wood_planks')), concrete: mat('concrete', [0.44, 0.435, 0.42], 0.42, tex('plaster')), pale: mat('pale', [0.78, 0.78, 0.76], 0.35), slate: mat('slate', [0.17, 0.17, 0.17], 0.45, tex('plaster')),
  oak: mat('oak', [0.6, 0.45, 0.29], 0.55), ply: mat('ply', [0.72, 0.59, 0.42], 0.6), black: mat('black', [0.05, 0.05, 0.055], 0.5), steel: mat('steel', [0.62, 0.63, 0.64], 0.35, { metal: 0.8 }), chrome: mat('chrome', [0.8, 0.8, 0.8], 0.15, { metal: 1 }), brass: mat('brass', [0.7, 0.54, 0.28], 0.3, { metal: 1 }), stone: mat('stone', [0.8, 0.79, 0.77], 0.3), mirror: mat('mirror', [0.9, 0.92, 0.92], 0.03, { metal: 1 }),
  tubes: mat('tubes', [0.92, 0.92, 0.9], 0.4, { emissive: [1, 0.94, 0.84], emit: 3.2, channel: Emit.Always }), bulb: mat('bulb', [0.95, 0.88, 0.7], 0.4, { emissive: [1, 0.8, 0.5], emit: 6, channel: Emit.Always }), neon: mat('neon', [0.9, 0.7, 0.72], 0.4, { emissive: [1, 0.35, 0.4], emit: 4, channel: Emit.Always }), chalk: mat('chalk', [0.07, 0.075, 0.075], 0.9),
  leaf: mat('leaf', [0.15, 0.34, 0.12], 0.85, { translucent: 0.3 }), fern: mat('fern', [0.24, 0.42, 0.17], 0.85, { translucent: 0.3 }), olive: mat('olive', [0.36, 0.42, 0.28], 0.85), pot: mat('pot', [0.56, 0.32, 0.22], 0.85), leather: mat('leather', [0.1, 0.075, 0.06], 0.5), glassware: mat('glassware', [0.5, 0.56, 0.52], 0.1), amber: mat('amber', [0.36, 0.2, 0.07], 0.15), cake: mat('cake', [0.62, 0.42, 0.22], 0.8), curtain: mat('curtain', [0.36, 0.33, 0.29], 0.95),
} as const;
/** Cloth: mostly dark and quiet, now and then one that is not. */
export const CLOTH = [mat('c0', [0.045, 0.045, 0.05], 0.95), mat('c1', [0.14, 0.145, 0.155], 0.95), mat('c2', [0.36, 0.36, 0.355], 0.95), mat('c3', [0.05, 0.062, 0.1], 0.95), mat('c4', [0.62, 0.54, 0.42], 0.95), mat('c5', [0.78, 0.76, 0.7], 0.95), mat('c6', [0.2, 0.22, 0.13], 0.95), mat('c7', [0.19, 0.23, 0.3], 0.95), mat('c8', [0.45, 0.16, 0.1], 0.95)] as const;
/** Paper and card: what covers, tins and boxes are printed in, all of it as if it had stood in the light for a while. */
export const PAPER = [mat('p0', [0.66, 0.61, 0.51]), mat('p1', [0.34, 0.15, 0.1]), mat('p2', [0.13, 0.2, 0.27]), mat('p3', [0.06, 0.06, 0.065]), mat('p4', [0.76, 0.74, 0.69]), mat('p5', [0.47, 0.34, 0.14]), mat('p6', [0.2, 0.24, 0.17]), mat('p7', [0.3, 0.3, 0.3])] as const;
/** Painted cupboards of the old games. */
export const PAINTED = [mat('g0', [0.07, 0.07, 0.08], 0.45), mat('g1', [0.28, 0.1, 0.08], 0.45), mat('g2', [0.1, 0.16, 0.25], 0.45), mat('g3', [0.42, 0.33, 0.17], 0.45)] as const;
export const BLOOM = [mat('b0', [0.86, 0.84, 0.78]), mat('b1', [0.8, 0.45, 0.5]), mat('b2', [0.87, 0.62, 0.2]), mat('b3', [0.5, 0.36, 0.62]), mat('b4', [0.72, 0.16, 0.16])] as const;
/** Fixed dice: the same goods on every visit. */
export const dice = (i: number): number => { const v = Math.sin(i * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v); };

/**
 * A garment on its hanger, seen from its edge: `at(du, v, dd)` along the rail, up, across it. The cloth is thickest in the middle, round at both edges, wavy at the hem and drawn together at
 * the shoulders.
 */
export function garment(g: Geo, m: number, at: (du: number, v: number, dd: number) => V3, w: number, long: number, thick: number, k: number): void {
  const M = 10, top = -0.06, ROWS: readonly (readonly [number, number, number])[] = [[-long, 1, 1.18], [-long * 0.5, 0.97, 1], [top - 0.085, 0.92, 1.05], [top, 0.2, 0.5]], id: number[][] = [];
  const pt = (i: number, j: number): V3 => { const [v, a, b] = ROWS[j]!, t = (i / M) * 6.2832, c = Math.cos(t), s = Math.sin(t), q = Math.sign(s) * Math.abs(s) ** 0.6; return at((thick / 2) * b * q + 0.007 * Math.sin(c * 5 + k) * (1 - j / 5), v, w * a * c); };
  g.use(m); for (let j = 0; j < ROWS.length; j++) id.push(Array.from({ length: M }, (_, i) => { const a = pt(i + 0.5, j), b = pt(i - 0.5, j), u = pt(i, Math.min(j + 1, ROWS.length - 1)), l = pt(i, Math.max(j - 1, 0)); return g.v(pt(i, j), v3.norm(v3.cross(v3.sub(a, b), v3.sub(u, l))), i / M, j / 3); }));
  for (let j = 0; j + 1 < ROWS.length; j++) for (let i = 0; i < M; i++) { const a = id[j]![i]!, b = id[j]![(i + 1) % M]!, c = id[j + 1]![(i + 1) % M]!, d = id[j + 1]![i]!; g.tri(a, b, c); g.tri(a, c, d); }
  g.use(IN.black).tube([at(0, top - 0.005, 0), at(0, -0.02, 0), at(0, 0.012, 0.012), at(0, 0.016, -0.008)], 0.0022, 3, false);
}

/** A room while it is being furnished: its four walls seen from inside, height 0 at the floor. */
export class Fit {
  readonly fine = new Geo(); private k = 0;
  constructor(readonly core: Geo, readonly x0: number, readonly z0: number, readonly x1: number, readonly z1: number, readonly y = FLOOR) {}
  /** Walls from the left end to the right end as seen from the middle of the room. */
  get e(): Face { return Face.from(this.x1, this.z0, this.x1, this.z1, this.y); } get w(): Face { return Face.from(this.x0, this.z1, this.x0, this.z0, this.y); } get s(): Face { return Face.from(this.x1, this.z1, this.x0, this.z1, this.y); } get n(): Face { return Face.from(this.x0, this.z0, this.x1, this.z0, this.y); }
  r(): number { return dice(++this.k + this.x0 * 3.1 + this.z0); }
  pick<T>(l: readonly T[]): T { return l[Math.floor(this.r() * l.length)]!; }
  cloth(): number { const q = this.r(); return CLOTH[q < 0.96 ? Math.floor((q / 0.96) * 8) : 8]!; }
  /** Plain box in both; the one that stays is a hair smaller, so that nothing flickers. */
  box(m: number, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): this { const e = 0.012; this.fine.use(m); this.fine.box((x0 + x1) / 2, this.y + (y0 + y1) / 2, (z0 + z1) / 2, x1 - x0, y1 - y0, z1 - z0, 'y'); this.core.use(m); this.core.box((x0 + x1) / 2, this.y + (y0 + y1) / 2, (z0 + z1) / 2, x1 - x0 - 2 * e, y1 - y0 - 2 * e, z1 - z0 - 2 * e, y0 < 0.05 ? 'y' : ''); return this; }
  bit(m: number, x: number, y: number, z: number, sx: number, sy: number, sz: number): this { this.fine.use(m); this.fine.box(x, this.y + y + sy / 2, z, sx, sy, sz, 'y'); return this; }
  pole(m: number, a: V3, b: V3, r = 0.015): this { const y = this.y; this.fine.use(m); this.fine.cylinder([a[0], a[1] + y, a[2]], [b[0], b[1] + y, b[2]], r, r, 5, false); return this; }
  /** On a wall: box from u0 to u1, v0 to v1, standing out by d0 … d1; `core` tells feet and rays of it. */
  on(f: Face, m: number, u0: number, v0: number, u1: number, v1: number, d1: number, d0 = 0, core = true): this { this.fine.use(m); slab(this.fine, f, u0, v0, u1, v1, d0, d1); if (core) { const e = 0.012; this.core.use(m); slab(this.core, f, u0 + e, v0 + e, u1 - e, v1 - e, d0, d1 - e); } return this; }

  /** Clothes on a rail before a wall. */
  rail(f: Face, u0: number, u1: number, d = 0.34, top = 1.62, long = 0.95): this {
    const y = top; this.core.use(CLOTH[1]); slab(this.core, f, u0 + 0.14, y - long * 0.66, u1 - 0.14, y - 0.2, d - 0.1, d + 0.1); this.fine.use(IN.black); beam(this.fine, f.p(u0, y, d), f.p(u1, y, d), 0.022); for (const u of [u0, u1]) { beam(this.fine, f.p(u, 0, d), f.p(u, y, d), 0.022, 0.022, [1, 0, 0], false); beam(this.fine, f.p(u, 0.012, d - 0.24), f.p(u, 0.012, d + 0.24), 0.022); }
    for (let u = u0 + 0.06; u < u1 - 0.05; u += 0.06 + 0.032 * this.r()) garment(this.fine, this.cloth(), (du, v, dd) => f.p(u + du, y + v, d + dd), 0.2 + 0.03 * this.r(), long * (0.72 + 0.28 * this.r()), 0.042 + 0.012 * this.r(), this.r() * 6);
    return this;
  }
  /** Boards on a wall with something on them; `what` draws one thing at a place on the board. */
  shelves(f: Face, u0: number, u1: number, vs: readonly number[], depth: number, what: (u: number, v: number, f: Face) => void, step = 0.32, board: number = IN.oak): this {
    for (const v of vs) { this.fine.use(board); slab(this.fine, f, u0, v - 0.03, u1, v, 0, depth); for (let u = u0 + step / 2; u < u1; u += step) if (this.r() < 0.9) what(u, v, f); }
    this.core.use(board); for (const v of vs) slab(this.core, f, u0 + 0.012, v - 0.026, u1 - 0.012, v - 0.004, 0, depth - 0.012); return this;
  }
  shoe(p: V3, yaw: number, m: number): void { const g = this.fine, c = Math.cos(yaw), s = Math.sin(yaw), q = (x: number, y: number, z: number): V3 => [p[0] + x * c + z * s, p[1] + y, p[2] - x * s + z * c]; for (const o of [-0.055, 0.055]) { g.use(CLOTH[5]); const w = 0.04, l = 0.14, B = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, zt: number): void => { const a = q(x0, y0, z1), b = q(x1, y0, z1), d = q(x1, y1, zt), e = q(x0, y1, zt), h = q(x1, y0, z0), i = q(x0, y0, z0), j = q(x0, y1, z0), k = q(x1, y1, z0); g.quad(a, b, d, e); g.quad(h, i, j, k); g.quad(i, a, e, j); g.quad(b, h, k, d); g.quad(e, d, k, j); }; B(o - w, o + w, 0, 0.03, -l, l, l); g.use(m); B(o - w, o + w, 0.03, 0.12, -l, l * 0.75, -0.02); } }
  jar(p: V3, r: number, h: number, m: number, lid?: number): void { const n = r > 0.08 ? 16 : 11, g = this.fine; g.use(m).cylinder(p, [p[0], p[1] + h, p[2]], r, r, n, 'top'); if (lid === undefined) return; g.use(lid).cylinder([p[0], p[1] + h, p[2]], [p[0], p[1] + h + 0.02, p[2]], r * 0.94, r * 0.94, n, 'top'); g.use(m === PAPER[4] || m === PAPER[0] || m === IN.white ? PAPER[7] : PAPER[4]).cylinder([p[0], p[1] + h * 0.25, p[2]], [p[0], p[1] + h * 0.7, p[2]], r + 0.0012, r + 0.0012, n, false); }
  bottle(p: V3, m: number): void { this.fine.use(m); this.fine.cylinder(p, [p[0], p[1] + 0.2, p[2]], 0.036, 0.036, 6, false); this.fine.cylinder([p[0], p[1] + 0.2, p[2]], [p[0], p[1] + 0.3, p[2]], 0.034, 0.013, 6, 'top'); }
  /** A plant in its pot: how high the pot, how far the leaves. */
  plant(x: number, y: number, z: number, h: number, r: number, m: number = IN.pot, bloom = -1): this {
    const Y = this.y + y, g = this.fine; g.use(m); g.cylinder([x, Y, z], [x, Y + h, z], h * 0.36, h * 0.48, 8, 'top'); if (h > 0.25) { this.core.use(m); this.core.box(x, Y + h * 0.5, z, h * 0.6, h * 0.9, h * 0.6); }
    const k = this.r() * 6, tall = this.r() < 0.35 && bloom < 0; clump(g, GREEN.room, tall ? 'grass' : 'boxwood', x, Y + h - 0.02, z, r * 1.75, 3, k, 0.18); clump(g, GREEN.room, 'boxwood', x + 0.02, Y + h - 0.02, z - 0.02, r * 1.3, 2, k + 1, 0.5);
    if (bloom >= 0) for (let i = 0; i < 8; i++) { const a = i * 2.4 + k, t = 0.25 + 0.65 * this.r(), e: V3 = [x + Math.cos(a) * r * t * 0.8, Y + h + r * (1.65 - t * 0.7), z + Math.sin(a) * r * t * 0.8]; g.use(BLOOM[(bloom + (i & 1)) % 5]!); g.ellipsoid(e, [r * 0.15, r * 0.12, r * 0.15], 5, 3); }
    return this;
  }
  /** Counter with a front, a top and a till. */
  counter(x0: number, z0: number, x1: number, z1: number, front: number, top: number = IN.stone, h = 0.98, till: [number, number] | null = null): this { this.box(front, x0, 0, z0, x1, h - 0.04, z1); this.fine.use(top); this.fine.box((x0 + x1) / 2, this.y + h - 0.02, (z0 + z1) / 2, x1 - x0 + 0.06, 0.04, z1 - z0 + 0.06); if (till) this.bit(IN.black, till[0], h, till[1], 0.14, 0.02, 0.14).bit(IN.black, till[0], h + 0.02, till[1], 0.24, 0.17, 0.03); return this; }
  table(x: number, z: number, sx: number, sz: number, h: number, top: number = IN.oak, leg: number = IN.black): this { this.core.use(top); this.core.box(x, this.y + h - 0.02, z, sx - 0.02, 0.03, sz - 0.02); this.bit(top, x, h - 0.04, z, sx, 0.04, sz); for (const a of [-1, 1]) for (const b of [-1, 1]) this.bit(leg, x + a * (sx / 2 - 0.05), 0, z + b * (sz / 2 - 0.05), 0.04, h - 0.04, 0.04); return this; }
  round(x: number, z: number, r: number, h: number, top: number = IN.oak): this { this.core.use(top); this.core.box(x, this.y + h - 0.03, z, r * 1.4, 0.03, r * 1.4); const Y = this.y; this.fine.use(top); this.fine.cylinder([x, Y + h - 0.03, z], [x, Y + h, z], r, r, 26, true); this.pole(IN.black, [x, 0, z], [x, h - 0.03, z], 0.025); this.fine.use(IN.black); this.fine.cylinder([x, Y, z], [x, Y + 0.015, z], r * 0.6, r * 0.6, 20, 'top'); return this; }
  stool(x: number, z: number, h = 0.45, m: number = IN.black): this { const Y = this.y; this.fine.use(m); this.fine.cylinder([x, Y + h - 0.04, z], [x, Y + h, z], 0.16, 0.16, 18, true); for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) this.pole(m, [x + a * 0.15, 0, z + b * 0.15], [x + a * 0.09, h - 0.03, z + b * 0.09], 0.011); return this; }
  /** Lamp on a cord. */
  pendant(x: number, z: number, y: number, r = 0.14, m: number = IN.black): this { this.pole(IN.black, [x, y + r, z], [x, 2.52, z], 0.004); const Y = this.y; this.fine.use(m); this.fine.lathe(x, z, [[r * 0.97, Y + y + 0.002], [r, Y + y], [r * 0.93, Y + y + r * 0.38], [r * 0.7, Y + y + r * 0.72], [r * 0.25, Y + y + r]], 20); this.fine.use(IN.bulb); this.fine.ellipsoid([x, Y + y + r * 0.35, z], [r * 0.4, r * 0.4, r * 0.4], 10, 7); return this; }
  /** Picture in a frame: what is on it is ours. */
  picture(f: Face, u: number, v: number, w: number, h: number, k: number): this {
    this.core.use(k % 2 ? ART.cream : ART.clay); slab(this.core, f, u - w / 2 + 0.02, v + 0.02, u + w / 2 - 0.02, v + h - 0.02, 0, 0.008); framed(this.fine, f, u, v, w, h, k, k % 3 ? IN.black : IN.oak, w < 0.9 && k % 2 ? 0.07 : 0); return this;
  }
  /** Black strip under the ceiling with spots. */
  track(x0: number, z0: number, x1: number, z1: number, n: number): this { const y = 2.5; this.fine.use(IN.black); beam(this.fine, [x0, this.y + y, z0], [x1, this.y + y, z1], 0.03); for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t; this.fine.use(IN.black); this.fine.cylinder([x, this.y + y - 0.03, z], [x + 0.05, this.y + y - 0.17, z + (i % 2 ? 0.06 : -0.06)], 0.035, 0.045, 7, false); this.fine.use(IN.bulb); this.fine.disc([x + 0.05, this.y + y - 0.168, z + (i % 2 ? 0.06 : -0.06)], [0, -1, 0], 0.04, 7); } return this; }
  /** Machine for coffee, seen by whoever works at it from +z: body, three groups with their handles, steam, cups warming on top. */
  espresso(x: number, z: number, y: number): this {
    const g = this.fine, Y = this.y + y; this.core.use(IN.steel); this.core.box(x, Y + 0.23, z, 0.84, 0.42, 0.44); g.use(IN.steel).bevelBox(x, Y + 0.33, z - 0.04, 0.9, 0.2, 0.46, 0.03); g.use(IN.black).box(x, Y + 0.15, z - 0.12, 0.84, 0.2, 0.26); g.use(IN.chrome).box(x, Y + 0.05, z + 0.02, 0.88, 0.05, 0.44); g.use(IN.black).box(x, Y + 0.077, z + 0.12, 0.8, 0.006, 0.2); for (const s of [-1, 1]) for (const e of [-0.16, 0.2]) g.use(IN.black).cylinder([x + s * 0.4, Y, z + e], [x + s * 0.4, Y + 0.03, z + e], 0.022, 0.022, 7, false);
    for (const o of [-0.27, 0, 0.27]) { g.use(IN.chrome).cylinder([x + o, Y + 0.17, z + 0.1], [x + o, Y + 0.235, z + 0.1], 0.036, 0.036, 9, true); g.use(IN.black).cylinder([x + o, Y + 0.185, z + 0.12], [x + o, Y + 0.17, z + 0.29], 0.013, 0.017, 6, true); g.use(IN.steel).box(x + o, Y + 0.35, z + 0.193, 0.13, 0.05, 0.008); } for (const s of [-1, 1]) this.pole(IN.chrome, [x + s * 0.43, y + 0.3, z + 0.16], [x + s * 0.46, y + 0.1, z + 0.24], 0.006); g.use(IN.chrome); for (const e of [-0.24, 0.14]) beam(g, [x - 0.42, Y + 0.49, z + e], [x + 0.42, Y + 0.49, z + e], 0.008);
    for (let i = 0; i < 20; i++) { const X = x - 0.36 + (i % 10) * 0.08, Z = z - 0.15 + (i > 9 ? 0.13 : 0); this.jar([X, Y + 0.43, Z], 0.031, i % 3 ? 0.055 : 0.11, IN.white); } return this;
  }
  /** Mill for the beans: foot, body, fork, the hopper with beans in it. */
  mill(x: number, z: number, y: number): this { const g = this.fine, Y = this.y + y; g.use(IN.black).bevelBox(x, Y + 0.03, z, 0.18, 0.06, 0.28, 0.012); g.bevelBox(x, Y + 0.2, z - 0.05, 0.14, 0.3, 0.16, 0.02); g.use(IN.steel).box(x, Y + 0.17, z + 0.09, 0.05, 0.012, 0.1); g.use(IN.black).cylinder([x, Y + 0.24, z + 0.04], [x, Y + 0.17, z + 0.09], 0.026, 0.018, 7, false); g.use(IN.leather).lathe(x, z - 0.05, [[0.04, Y + 0.35], [0.075, Y + 0.42], [0.08, Y + 0.45], [0, Y + 0.46]], 10); g.use(IN.glassware).lathe(x, z - 0.05, [[0.081, Y + 0.452], [0.088, Y + 0.53]], 10); g.use(IN.black).lathe(x, z - 0.05, [[0.092, Y + 0.53], [0.09, Y + 0.55], [0, Y + 0.555]], 10); this.core.use(IN.black); this.core.box(x, Y + 0.25, z, 0.13, 0.46, 0.2); return this; }
  /** Case with things from the oven: two boards in a frame of steel, open to whoever serves. */
  pastry(x: number, z: number, y: number, w: number, d = 0.44): this { const Y = this.y + y, g = this.fine; this.core.use(IN.steel); this.core.box(x, Y + 0.03, z, w - 0.02, 0.05, d - 0.02); g.use(IN.steel).box(x, Y + 0.025, z, w, 0.05, d); g.use(IN.black); for (const a of [-1, 1]) for (const b of [-1, 1]) g.box(x + a * (w / 2 - 0.008), Y + 0.2, z + b * (d / 2 - 0.008), 0.014, 0.3, 0.014, 'yY'); for (const v of [0.2, 0.355]) { g.use(v > 0.3 ? IN.black : IN.pale).box(x, Y + v, z, w, 0.012, d); } for (const [v, k] of [[0.05, 0], [0.206, 3]] as const) for (let i = 0; i < Math.floor(w / 0.12); i++) for (const e of [-0.11, 0.08]) { const X = x - w / 2 + 0.08 + i * 0.12, q = (i + k + (e > 0 ? 1 : 0)) % 4; g.use(q === 1 ? IN.leather : IN.cake); if (q === 2) g.cylinder([X, Y + v, z + e], [X, Y + v + 0.045, z + e], 0.034, 0.042, 8, 'top'); else g.ellipsoid([X, Y + v + 0.025, z + e], q === 3 ? [0.05, 0.03, 0.03] : [0.042, 0.03, 0.042], 7, 4); } return this; }
  /** Cooler of the room, high on a wall. */
  cooler(f: Face, u: number): this { return this.on(f, IN.white, u - 0.42, 2.1, u + 0.42, 2.38, 0.2, 0, false).on(f, IN.black, u - 0.38, 2.115, u + 0.38, 2.14, 0.205, 0.2, false); }
  mirror(f: Face, u0: number, v0: number, u1: number, v1: number): this { return this.on(f, IN.black, u0 - 0.03, v0 - 0.03, u1 + 0.03, v1 + 0.03, 0.025, 0, false).on(f, IN.mirror, u0, v0, u1, v1, 0.03, 0.025, false); }
  /** Somebody of plaster who wears what is for sale: no face. */
  dummy(x: number, z: number, yaw: number, m: number, n: number): this {
    const Y = this.y, g = this.fine, o = new Geo(), c = Math.cos(yaw), s = Math.sin(yaw), t = 0.66; g.use(IN.black); g.cylinder([x, Y, z], [x, Y + 0.02, z], 0.17, 0.17, 20, 'top'); this.pole(IN.steel, [x, 0, z], [x, 0.85, z], 0.014);
    o.use(n).lathe(0, 0, [[0.225, 0.7], [0.205, 0.86], [0.185, 0.98], [0.15, 1.07]], 20); o.use(m).lathe(0, 0, [[0.19, 0.95], [0.178, 1.02], [0.158, 1.1], [0.17, 1.2], [0.2, 1.32], [0.212, 1.41], [0.185, 1.465], [0.1, 1.5], [0.07, 1.515]], 20); o.use(IN.white).lathe(0, 0, [[0.062, 1.5], [0.056, 1.56], [0.058, 1.6], [0.04, 1.615], [0, 1.62]], 16);
    g.append(o, [c, 0, -s, 0, 0, 1, 0, 0, s * t, 0, c * t, 0, x, Y, z, 1]); this.core.use(m); this.core.box(x, Y + 1.1, z, 0.2, 0.7, 0.16); return this;
  }
}
export { L };
