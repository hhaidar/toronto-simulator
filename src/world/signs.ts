/**
 * Shopfront signs, blades, awnings, canopies, lamps and window vinyls as world-space geometry.
 *
 * Atlas convention: the `signs*.webp` pages are bound as an sRGB texture array with straight (not premultiplied) alpha.
 * u = page + x / pageSize, v = y / pageSize measured from the TOP edge of the image, so row 0 of the bitmap is v = 0.
 * Lit faces multiply their emission by the atlas colour. Artwork and layout come from `bun tools/signs/build.ts`.
 */
import { Geo, v3, type V2, type V3 } from '../core/geo.ts';
import { defineMaterial, Emit, type MatDef } from '../core/materials.ts';
import type { BuildingRec, BuildingsFile } from '../shared/city-types.ts';
import { liftAt } from '../shared/rise.ts';
import type { Glazing } from './fronts.ts';

export interface AtlasRect { page: number; x: number; y: number; w: number; h: number }
export interface SignsFile {
  pages: string[]; pageSize: number;
  signs: (AtlasRect & { shop: number; style: 'fascia' | 'letters' | 'blade'; lit: boolean })[];
  /** Pictures for the signs of the streets by their order (see roadsigns-types.ts), with their real size in metres. */ road?: Record<string, AtlasRect & { mw: number; mh: number }>;
  /** Shared pictures (window stickers, notices …) with their real size in metres. */
  extras?: Record<string, AtlasRect & { mw: number; mh: number }>;
  /** Atlas rects used by `parts`, flat [page, x, y, w, h, …]. */ rects?: number[];
  /** House numbers on the glass over the doors, flat [shop, rect, width, height in cm, …]. */ numbers?: number[];
  /** Placed pieces, see `Part`. Without them every entry of `signs` gets a plain default mount. */ parts?: number[][];
  /** Importance of each shop's spot: 0 lanes … 3 main shopping strips, 4 famous corners. */ ranks?: number[];
  /** Detail level each rank is built with, chosen to stay inside the triangle budget. */ detail?: number[];
  /** `shopStamp` of the buildings file this layout belongs to. */ stamp?: number;
}

/**
 * Piece layout. Positions and sizes are centimetres, z / depth millimetres; u runs along the wall from the edge's first
 * vertex, y is height above the street, z is the distance from the wall.
 */
export const Part = {
  /** rect, u, y, w, h, z, d, face, body, frame   */ Box: 0,
  /** rect, u, y, w, h, z, d, slices, face, ret   */ Cut: 1,
  /** u, y, w, h, z, d, body, profile             */ Slab: 2,
  /** rect, u, y, w, h, d, shape, face, body, hang, gap */ Blade: 3,
  /** u, w, y, drop, proj, val, cloth, edge, form, text, tw, th, on, lit */ Awning: 4,
  /** u, w, y, proj, h, body, rods, text, tw, th, face */ Canopy: 5,
  /** u, w, y, proj, h, front, side, body         */ Marquee: 6,
  /** y, reach, kind, body, u…                    */ Lamps: 7,
  /** rect, u, y, w, h, face                      */ Vinyl: 8,
} as const;

// ---- materials -------------------------------------------------------------------------------------------------------
const W: [number, number, number] = [1, 1, 1], WARM: [number, number, number] = [1, 0.86, 0.66], GLOW: [number, number, number] = [1, 0.9, 0.74];
const FACE_DEFS = {
  /** enamel, unlit */ paint: { color: W, rough: 0.42 },
  /** painted board under its own lamps */ lamp: { color: W, rough: 0.6, emissive: WARM, emit: 1.9, channel: Emit.Night },
  /** backlit plastic */ acrylic: { color: W, rough: 0.26, emissive: [1, 0.97, 0.92], emit: 3.6, channel: Emit.Night },
  /** lamp-filled letters */ bulb: { color: W, rough: 0.4, emissive: [1, 0.84, 0.56], emit: 7, channel: Emit.Night },
  /** wall wash behind neon tubes */ neonback: { color: W, rough: 0.5, emissive: W, emit: 6, channel: Emit.Neon },
  /** cut-out letters without light */ flat: { color: W, rough: 0.45 },
  /** trimless LED channel letters */ led: { color: W, rough: 0.3, emissive: W, emit: 6.5, channel: Emit.Night },
  /** contour-cut lightbox */ cloud: { color: W, rough: 0.28, emissive: W, emit: 4.6, channel: Emit.Night },
  metal: { color: W, rough: 0.32, metal: 1 },
  gilt: { color: W, rough: 0.3, metal: 0.85, emissive: WARM, emit: 1.1, channel: Emit.Night },
  /** light washing a pale panel behind halo-lit letters, close to them; same colour as the panel, so unseen by day */ glow: { color: W, rough: 0.5, emissive: GLOW, emit: 3.4, channel: Emit.Night },
  neon: { color: W, rough: 0.25, emissive: W, emit: 16, channel: Emit.Neon },
  print: { color: W, rough: 0.85 },
  vinyl: { color: W, rough: 0.35 },
  /** small OPEN signs, lit day and night */ open: { color: W, rough: 0.3, emissive: W, emit: 4, channel: Emit.Always },
  cloth: { color: W, rough: 0.88, translucent: 0.55 },
  /** vinyl awning with tubes behind it */ clothlit: { color: W, rough: 0.6, translucent: 0.4, emissive: W, emit: 1.6, channel: Emit.Night },
  /** sides of cut-out letters: the letter colour, darkened */ retdark: { color: [0.2, 0.2, 0.21], rough: 0.5 },
  retlight: { color: [0.62, 0.62, 0.64], rough: 0.5 },
  retmetal: { color: [0.5, 0.5, 0.52], rough: 0.36, metal: 1 },
  /** the same light further out, and both again on dark panels, which need far more light to show it */ glowfar: { color: W, rough: 0.5, emissive: GLOW, emit: 1.1, channel: Emit.Night },
  glowdark: { color: W, rough: 0.48, emissive: GLOW, emit: 46, channel: Emit.Night },
  glowdarkfar: { color: W, rough: 0.48, emissive: GLOW, emit: 13, channel: Emit.Night },
} satisfies Record<string, MatDef>;
export type Face = keyof typeof FACE_DEFS;
export const FACES = Object.keys(FACE_DEFS) as Face[];
const FACE = Object.fromEntries(FACES.map((k) => [k, defineMaterial(`sign.${k}`, { ...(FACE_DEFS[k] as MatDef), atlas: 'signs', noSnow: k !== 'cloth' && k !== 'clothlit' })])) as Record<Face, number>;

/** Cabinet, fascia-panel and bracket finishes: [sRGB hex, roughness, extras]. */
export const BODY = {
  black: ['#17171a', 0.42], gloss: ['#0b0b0d', 0.16, { coat: 0.6 }], charcoal: ['#33353a', 0.5], bronze: ['#3a2e26', 0.38, { metal: 0.6 }], white: ['#dddcd7', 0.45], cream: ['#dccfb0', 0.55], alu: ['#c2c5c8', 0.36, { metal: 0.9, tex: 'metal_brushed' }], grey: ['#6f7275', 0.5],
  red: ['#9c1c21', 0.42], oxblood: ['#4a1719', 0.42], green: ['#17603a', 0.42], forest: ['#1b3829', 0.45], navy: ['#17263f', 0.42], blue: ['#1a4c88', 0.42], teal: ['#1a5356', 0.45], yellow: ['#d29a22', 0.45], orange: ['#bb551c', 0.45], pink: ['#d99aa1', 0.5], plum: ['#42203b', 0.45], sage: ['#87987f', 0.55],
  walnut: ['#5b3a25', 0.5, { tex: 'wood_planks', texSize: 1.4 }], cedar: ['#a4693c', 0.55, { tex: 'wood_planks', texSize: 1.4 }], brass: ['#b98d43', 0.3, { metal: 1 }], corten: ['#7a4326', 0.8, { tex: 'plaster', texSize: 1.6 }], stone: ['#a79f8f', 0.7, { tex: 'limestone' }], winegloss: ['#380d14', 0.16, { coat: 0.6 }], greengloss: ['#0d2b1c', 0.16, { coat: 0.6 }],
} satisfies Record<string, [string, number] | [string, number, Partial<MatDef>]>;
export type Body = keyof typeof BODY;
export const BODIES = Object.keys(BODY) as Body[];
const unhex = (h: string): [number, number, number] => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255) as [number, number, number];
const BODY_ID = Object.fromEntries(BODIES.map((k) => { const [c, rough, more] = BODY[k] as [string, number, Partial<MatDef>?]; return [k, defineMaterial(`sign.body.${k}`, { color: unhex(c), rough, ...more })]; })) as Record<Body, number>;
const LENS = defineMaterial('sign.lens', { color: [0.95, 0.92, 0.85], rough: 0.3, emissive: [1, 0.84, 0.6], emit: 16, channel: Emit.Night, noSnow: true });
const SOFFIT = defineMaterial('sign.soffit', { color: [0.86, 0.83, 0.76], rough: 0.5, emissive: [1, 0.86, 0.62], emit: 5, channel: Emit.Night, noSnow: true });
/** Materials cut out by alpha: leave them out of ray-tracing structures that cannot test alpha. */
export const SIGN_CUTOUT_MATS: ReadonlySet<number> = new Set(Object.values(FACE));
/** The same finishes for signs that do not belong to a shop. */
export const SIGN_FACE: Readonly<Record<Face, number>> = FACE;

/** Band above the glazing that signs live in, matching the storefronts drawn by the facade shader. */
export function signBand(groundH: number, roof = Infinity): { y0: number; y1: number } {
  return { y0: Math.min(groundH - 0.75, 3.1), y1: Math.min(groundH, roof - 0.12) };
}

// ---- drawing in wall space ---------------------------------------------------------------------------------------------
/** x along the wall (to the viewer's right), y up, z out of the wall. */
class Pen {
  private ox = 0; private oz = 0; private rx = 1; private rz = 0;
  constructor(readonly g: Geo, readonly rects: ArrayLike<number>, readonly ps: number) {}
  frame(x: number, z: number, dx: number, dz: number): this { this.ox = x; this.oz = z; this.rx = dx; this.rz = dz; return this; }
  /** From here on everything belongs to a shop whose signs hang level, see `Hang`; null: as the wall runs. */
  hang: Hang | null = null;
  p(x: number, y: number, z: number): V3 { const X = this.ox + this.rx * x - this.rz * z, Z = this.oz + this.rz * x + this.rx * z; return [X, this.hang ? this.hang.y(X, y, Z) : y, Z]; }
  dir(x: number, y: number, z: number): V3 { return [this.rx * x - this.rz * z, y, this.rz * x + this.rx * z]; }
  quad(a: V3, b: V3, c: V3, d: V3, uv?: [V2, V2, V2, V2]): void { this.g.quad(this.p(...a), this.p(...b), this.p(...c), this.p(...d), uv); }
  /** Part of picture `r`: f = 0..1 across, t = 0..1 upwards. */
  uv(r: number, f: number, t: number): V2 { const q = r * 5, R = this.rects; return [R[q]! + (R[q + 1]! + f * R[q + 3]!) / this.ps, (R[q + 2]! + (1 - t) * R[q + 4]!) / this.ps]; }
  /** Picture on a quad given bottom-left, bottom-right, top-right, top-left as the viewer sees it. */
  pic(r: number, a: V3, b: V3, c: V3, d: V3, f0 = 0, f1 = 1, t0 = 0, t1 = 1): void { this.quad(a, b, c, d, [this.uv(r, f0, t0), this.uv(r, f1, t0), this.uv(r, f1, t1), this.uv(r, f0, t1)]); }
  /** Faces: f front, k back, l left, r right, t top, b bottom. */
  box(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, faces: string): void {
    for (const c of faces) switch (c) {
      case 'f': this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]); break;
      case 'k': this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]); break;
      case 'l': this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]); break;
      case 'r': this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]); break;
      case 't': this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]); break;
      case 'b': this.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]); break;
    }
  }
  /** Constant section along the wall from a [z, y] profile listed top to bottom, with capped ends. */
  moulding(x0: number, x1: number, prof: V2[]): void {
    for (let i = 1; i < prof.length; i++) { const [za, ya] = prof[i - 1]!, [zb, yb] = prof[i]!; this.quad([x0, yb, zb], [x1, yb, zb], [x1, ya, za], [x0, ya, za]); }
    for (const [x, s] of [[x0, -1], [x1, 1]] as const) {
      const n = this.dir(s, 0, 0), i0 = this.g.v(this.p(x, prof[0]![1], prof[prof.length - 1]![0]), n); prof.forEach(([z, y]) => this.g.v(this.p(x, y, z), n, z, y));
      for (let i = 1; i < prof.length; i++) { if (s < 0) this.g.tri(i0, i0 + i + 1, i0 + i); else this.g.tri(i0, i0 + i, i0 + i + 1); }
    }
  }
  tube(path: V3[], r: number, sides: number): void { this.g.tube(path.map((q) => this.p(...q)), r, sides, false); }
}

type P = number[];
/** A sign is screwed on with a spirit level, however the street in front of it climbs. A long one would leave its place above the windows at the ends: more than so many metres it does not move, the rest of the slope stays. */
const ENDS = 0.22;
/** Everything that hangs at a shop is lifted by the land under the middle of the shop (`tile`: where the tile of the signs has its zero), so that signs, awnings and lamps of one shop stay together. Null on level ground, and where the house stands level anyway. */
export class Hang {
  private constructor(private readonly tx: number, private readonly tz: number, private readonly h: number, private readonly share: number) {}
  static at(x: number, z: number, dx: number, dz: number, half: number, tx: number, tz: number): Hang | null {
    const up = (u: number): number => liftAt(x + dx * u - dz * 0.1, HUNG, z + dz * u + dx * 0.1), h = up(0), most = Math.max(Math.abs(up(-half) - h), Math.abs(up(half) - h)); return most < 0.015 ? null : new Hang(tx, tz, h, Math.min(1, ENDS / most));
  }
  y(x: number, y: number, z: number): number { return y + (this.h - liftAt(x + this.tx, y, z + this.tz)) * this.share; }
}
/** Height at which most of it hangs. */ const HUNG = 3.4;
const cm = (p: P, i: number) => p[i]! / 100, mm = (p: P, i: number) => p[i]! / 1000;
const body = (i: number) => BODY_ID[BODIES[i]!], face = (i: number) => FACE[FACES[i]!];

function box(q: Pen, p: P, det: number): void {
  const [, , rect, , , , , , , fc, bd, frame] = p, u = cm(p, 3), y = cm(p, 4), w = cm(p, 5), h = cm(p, 6), z0 = mm(p, 7), z1 = z0 + mm(p, 8), x0 = u - w / 2, x1 = u + w / 2, y0 = y - h / 2, y1 = y + h / 2;
  q.g.use(body(bd!)); const rim = frame === 0 || det === 0 ? 0 : frame === 1 ? 0.028 : 0.05;
  q.box(x0, x1, y0, y1, z0, z1, det === 0 ? 'lrb' : 'lrbt');
  let z = z1;
  if (rim && det >= 2) { // raised frame: outer lip, front, inner step
    const e = frame === 1 ? 0.012 : 0.03, a = frame === 1 ? rim : rim * 0.45, X = [x0, x1] as const, Y = [y0, y1] as const;
    const ring = (i0: number, z2: number, i1: number, z3: number) => {
      q.quad([X[0] + i0, Y[0] + i0, z2], [X[1] - i0, Y[0] + i0, z2], [X[1] - i1, Y[0] + i1, z3], [X[0] + i1, Y[0] + i1, z3]); q.quad([X[0] + i1, Y[1] - i1, z3], [X[1] - i1, Y[1] - i1, z3], [X[1] - i0, Y[1] - i0, z2], [X[0] + i0, Y[1] - i0, z2]);
      q.quad([X[0] + i0, Y[0] + i0, z2], [X[0] + i1, Y[0] + i1, z3], [X[0] + i1, Y[1] - i1, z3], [X[0] + i0, Y[1] - i0, z2]); q.quad([X[1] - i1, Y[0] + i1, z3], [X[1] - i0, Y[0] + i0, z2], [X[1] - i0, Y[1] - i0, z2], [X[1] - i1, Y[1] - i1, z3]);
    };
    if (frame === 1) { ring(0, z1, a, z1); ring(a, z1, a + 0.004, z1 - e); z = z1 - e; } else { ring(0, z1, a, z1 + e); ring(a, z1 + e, rim, z1 + 0.004); z = z1 + 0.004; }
  } else if (rim) { q.box(x0, x1, y0, y1, z0, z1, 'f'); z = z1 + 0.006; }
  q.g.use(face(fc!)); q.pic(rect!, [x0 + rim, y0 + rim, z], [x1 - rim, y0 + rim, z], [x1 - rim, y1 - rim, z], [x0 + rim, y1 - rim, z]);
}
function cut(q: Pen, p: P, det: number): void {
  const [, , rect, , , , , , , slices, fc, ret] = p, u = cm(p, 3), y = cm(p, 4), w = cm(p, 5), h = cm(p, 6), z0 = mm(p, 7), d = mm(p, 8), x0 = u - w / 2, x1 = u + w / 2, y0 = y - h / 2, y1 = y + h / 2;
  const lay = (z: number) => q.pic(rect!, [x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]), n = det === 0 ? 0 : det === 1 ? Math.min(slices!, 2) : slices! ? slices! + 2 : 0;
  if (n) { q.g.use(FACE[ret === 1 ? 'retlight' : ret === 2 ? 'retmetal' : 'retdark']); for (let i = 0; i < n; i++) lay(z0 + (d * i) / n); }
  q.g.use(face(fc!)); lay(z0 + d);
}
function slab(q: Pen, p: P, det: number): void {
  const u = cm(p, 2), y = cm(p, 3), w = cm(p, 4), h = cm(p, 5), z0 = mm(p, 6), d = mm(p, 7), x0 = u - w / 2, x1 = u + w / 2, y0 = y - h / 2, y1 = y + h / 2;
  q.g.use(body(p[8]!));
  if (p[9] === 1 && det > 0) { const z = z0 + d; q.moulding(x0, x1, det > 1 ? [[z0, y1], [z, y1 - 0.01], [z, y1 - h * 0.22], [z0 + d * 0.66, y1 - h * 0.45], [z0 + d * 0.4, y1 - h * 0.72], [z0 + d * 0.32, y0], [z0, y0]] : [[z0, y1], [z, y1], [z, y1 - h * 0.25], [z0 + d * 0.36, y0], [z0, y0]]); return; }
  q.box(x0, x1, y0, y1, z0, z0 + d, det > 1 ? 'flrbt' : 'flrb');
}
function blade(q: Pen, p: P, det: number): void {
  const [, , rect, , , , , , shape, fc, bd, hang] = p, x = cm(p, 3), y = cm(p, 4), w = cm(p, 5), h = cm(p, 6), d = mm(p, 7), gap = cm(p, 12), z0 = gap, z1 = gap + w, y0 = y - h / 2, y1 = y + h / 2, xa = x - d / 2, xb = x + d / 2;
  const g = q.g, round = shape === 1, face_ = q.dir(1, 0, 0), loose = det > 0 && d < 0.08 && hang! < 2; // thin boards on hooks swing, boxes with lamps in them are bolted on
  if (loose) g.beginPart({ kind: 'hang', pivot: q.p(x, y1 + 0.055, z0 + w / 2), radius: Math.atan2(face_[2], face_[0]) });
  g.use(body(bd!));
  if (round) { // rim; the round outline of the faces comes from the picture
    const n = det > 1 ? 24 : det ? 11 : 8, R = w / 2 - 0.004, zc = gap + R;
    for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2, b = ((i + 1) / n) * Math.PI * 2, A: V2 = [zc + Math.cos(a) * R, y + Math.sin(a) * R], B: V2 = [zc + Math.cos(b) * R, y + Math.sin(b) * R]; q.quad([xa, A[1], A[0]], [xb, A[1], A[0]], [xb, B[1], B[0]], [xa, B[1], B[0]]); }
  } else { q.box(xa, xb, y0, y1, z0, z1, det ? 'fktb' : 'fb'); if (d > 0.1 && det > 1) q.box(xa - 0.006, xb + 0.006, y0 - 0.006, y0 + 0.02, z0 - 0.006, z1 + 0.006, 'lrfb'); }
  const e = round ? 0.002 : d > 0.1 ? 0.0 : 0; g.use(face(fc!));
  q.pic(rect!, [xb + e, y0, z1], [xb + e, y0, z0], [xb + e, y1, z0], [xb + e, y1, z1]); q.pic(rect!, [xa - e, y0, z0], [xa - e, y0, z1], [xa - e, y1, z1], [xa - e, y1, z0]);
  if (!det) return;
  g.use(BODY_ID[hang === 3 ? 'alu' : 'black']);
  if (hang === 0 || hang === 1) {
    const yb = y1 + 0.055, r = 0.014, k = det > 1 ? 4 : 3;
    if (det > 1) for (const f of [0.18, 0.82]) { const z = z0 + w * f; q.box(x - 0.006, x + 0.006, y1 - (round ? h * (0.5 - Math.sqrt(0.25 - (f - 0.5) ** 2)) + 0.02 : 0), yb, z - 0.012, z + 0.012, 'lrfk'); }
    if (loose) g.endPart(); q.tube([[x, yb, 0.02], [x, yb, z1 + 0.03]], r, k); q.box(x - 0.045, x + 0.045, yb - 0.1, yb + 0.1, 0.02, 0.034, det > 1 ? 'flrtb' : 'f');
    if (hang === 1 && det) { const n = det > 1 ? 7 : 2, R = Math.min(0.34, w * 0.5), path: V3[] = []; for (let i = 0; i <= n; i++) { const a = (i / n) * Math.PI / 2; path.push([x, yb + R - Math.sin(a) * R, 0.025 + (1 - Math.cos(a)) * R * 1.5]); } q.tube(path, 0.009, 3); if (det > 1) q.tube(Array.from({ length: 9 }, (_, i): V3 => { const a = i * 0.72, s = 0.075 * (1 - i / 10); return [x, yb + 0.085 + Math.sin(a) * s, 0.13 + R * 0.12 + Math.cos(a) * s]; }), 0.006, 3); }
  } else if (hang === 2) q.box(x - d * 0.35, x + d * 0.35, y0 + h * 0.12, y1 - h * 0.12, 0.02, z0, 'lrtb');
  else for (const f of h > 1.5 ? [0.16, 0.84] : [0.5]) q.box(x - 0.03, x + 0.03, y0 + h * f - 0.035, y0 + h * f + 0.035, 0.02, z0, 'lrtb');
}
function awning(q: Pen, p: P, det: number): void {
  const u = cm(p, 2), w = cm(p, 3), y = cm(p, 4), drop = cm(p, 5), proj = cm(p, 6), val = cm(p, 7), cloth = p[8]!, edge = p[9]!, form = p[10]!, text = p[11]!, tw = cm(p, 12), th = cm(p, 13), on = p[14]!, x0 = u - w / 2, x1 = u + w / 2, g = q.g;
  const n = Math.max(1, Math.round(w / 1.12)), rows = form === 1 ? (det > 1 ? 6 : det ? 4 : 2) : det > 1 ? 4 : det ? 2 : 1, sag = 0.05, Z = 0.03;
  const prof = (t: number): V2 => (form === 1 ? [Z + proj * Math.sin((t * Math.PI) / 2), y - drop * (1 - Math.cos((t * Math.PI) / 2))] : [Z + proj * t, y - drop * t - sag * Math.sin(Math.PI * t) * (form === 2 ? 0.6 : 1)]);
  const norm = (t: number): V2 => { const a = prof(Math.max(0, t - 0.02)), b = prof(Math.min(1, t + 0.02)), dz = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dz, dy) || 1; return [-dy / l, dz / l]; };
  g.use(FACE[p[15] ? 'clothlit' : 'cloth']);
  for (let c = 0; c < n; c++) {
    const xa = x0 + (w * c) / n, xb = x0 + (w * (c + 1)) / n; let prev = -1;
    for (let r = 0; r <= rows; r++) { // each bay bellies a little between the ribs
      const t = r / rows, [z, yy] = prof(t), [nz, ny] = norm(t), k = 0.2 * Math.sin(Math.PI * Math.min(0.95, Math.max(0.12, t))), i = g.v(q.p(xa, yy, z), v3.norm(q.dir(-k, ny, nz)), ...q.uv(cloth, 0.003, 1 - t)); g.v(q.p(xb, yy, z), v3.norm(q.dir(k, ny, nz)), ...q.uv(cloth, 0.997, 1 - t));
      if (prev >= 0) g.tri(i, i + 1, prev + 1).tri(i, prev + 1, prev); prev = i;
    }
  }
  const [zf, yf] = prof(1), hv = edge >= 0 ? 0.26 * (val / 0.24) : val, side = Math.min(0.997, ((zf - Z) * n) / w); // (the cloth goes on around the corner: its stripes are as wide at the sides as in front)
  if (det) g.beginPart({ kind: 'skirt', pivot: q.p(u, yf, zf) }); // the edge that hangs down, with what is written on it, flaps in the wind
  for (let c = 0; c < n; c++) { const xa = x0 + (w * c) / n, xb = x0 + (w * (c + 1)) / n; q.pic(edge >= 0 ? edge : cloth, [xa, yf - hv, zf], [xb, yf - hv, zf], [xb, yf, zf], [xa, yf, zf], 0.003, 0.997, edge >= 0 ? 0 : 0.01, edge >= 0 ? 1 : 0.2); }
  if (det && form !== 2) { q.pic(cloth, [x0, yf - val, Z], [x0, yf - val, zf], [x0, yf, zf], [x0, yf, Z], 0.003, side, 0.02, 0.2); q.pic(cloth, [x1, yf - val, zf], [x1, yf - val, Z], [x1, yf, Z], [x1, yf, zf], side, 0.003, 0.02, 0.2); }
  if (text >= 0 && on === 0) { g.use(FACE.print); q.pic(text, [u - tw / 2, yf - val / 2 - th / 2, zf + 0.008], [u + tw / 2, yf - val / 2 - th / 2, zf + 0.008], [u + tw / 2, yf - val / 2 + th / 2, zf + 0.008], [u - tw / 2, yf - val / 2 + th / 2, zf + 0.008]); g.use(FACE[p[15] ? 'clothlit' : 'cloth']); }
  if (det) g.endPart();
  if (form !== 2) for (const [x, s] of [[x0, -1], [x1, 1]] as const) { // side wings
    const nn = q.dir(s, 0, 0), m = form === 1 ? rows : 1, i0 = g.v(q.p(x, yf, Z), nn, ...q.uv(cloth, 0.003, 0.3));
    for (let r = 0; r <= m; r++) { const [z, yy] = prof(r / m); g.v(q.p(x, yy, z), nn, ...q.uv(cloth, 0.003 + ((side - 0.003) * (z - Z)) / (zf - Z), 0.9 - 0.6 * (r / m))); }
    for (let r = 1; r <= m; r++) { if (s > 0) g.tri(i0, i0 + r + 1, i0 + r); else g.tri(i0, i0 + r, i0 + r + 1); }
  }
  if (text >= 0 && on !== 0) {
    g.use(FACE.print);
    { const L = Math.hypot(drop, proj), k = det > 1 ? 4 : 2, t0 = 0.5 - th / L / 2, t1 = 0.5 + th / L / 2; for (let i = 0; i < k; i++) { const a = t0 + ((t1 - t0) * i) / k, b = t0 + ((t1 - t0) * (i + 1)) / k, A = prof(a), B = prof(b), na = norm(a), nb = norm(b), o = 0.014; q.pic(text, [u - tw / 2, B[1] + nb[1] * o, B[0] + nb[0] * o], [u + tw / 2, B[1] + nb[1] * o, B[0] + nb[0] * o], [u + tw / 2, A[1] + na[1] * o, A[0] + na[0] * o], [u - tw / 2, A[1] + na[1] * o, A[0] + na[0] * o], 0, 1, 1 - (i + 1) / k, 1 - i / k); } }
  }
  if (det > 1) { g.use(BODY_ID.alu); q.tube([[x0, yf - 0.012, zf - 0.02], [x1, yf - 0.012, zf - 0.02]], 0.012, 3); for (const x of [x0 + 0.02, x1 - 0.02]) q.tube([[x, yf - 0.02, 0.03], [x, yf - 0.02, zf - 0.02]], 0.01, 3); }
}
function canopy(q: Pen, p: P, det: number): void {
  const u = cm(p, 2), w = cm(p, 3), y = cm(p, 4), proj = cm(p, 5), h = cm(p, 6), text = p[9]!, tw = cm(p, 10), th = cm(p, 11), x0 = u - w / 2, x1 = u + w / 2, y0 = y - h / 2, y1 = y + h / 2, zf = 0.02 + proj;
  q.g.use(body(p[7]!)); q.box(x0, x1, y0, y1, 0.02, zf, 'flrtb'); if (det > 1) q.box(x0 - 0.02, x1 + 0.02, y1 - 0.05, y1 + 0.012, 0.02, zf + 0.02, 'flrtb');
  q.g.use(SOFFIT); const n = det > 1 ? Math.max(2, Math.round(w / 1.3)) : 1; for (let i = 0; i < n; i++) { const c = x0 + (w * (i + 0.5)) / n, s = det > 1 ? 0.09 : w * 0.36, yb = y0 - 0.005; q.quad([c - s, yb, zf * 0.55 - 0.09], [c + s, yb, zf * 0.55 - 0.09], [c + s, yb, zf * 0.55 + 0.09], [c - s, yb, zf * 0.55 + 0.09]); }
  if (p[8] && det) { q.g.use(BODY_ID.alu); for (const x of [x0 + 0.18, x1 - 0.18]) q.tube([[x, y1, zf - 0.2], [x, y1 + proj * 0.62, 0.02]], 0.014, 3); }
  if (text >= 0) { const lay = (z: number) => q.pic(text, [u - tw / 2, y - th / 2, z], [u + tw / 2, y - th / 2, z], [u + tw / 2, y + th / 2, z], [u - tw / 2, y + th / 2, z]); if (det) { q.g.use(FACE.retdark); lay(zf + 0.024); if (det > 1) lay(zf + 0.034); } q.g.use(face(p[12]!)); lay(zf + 0.045); }
}
function marquee(q: Pen, p: P, det: number): void {
  const u = cm(p, 2), w = cm(p, 3), y = cm(p, 4), proj = cm(p, 5), h = cm(p, 6), x0 = u - w / 2, x1 = u + w / 2, y0 = y - h / 2, y1 = y + h / 2, zf = 0.02 + proj;
  q.g.use(body(p[9]!)); q.box(x0, x1, y0, y1, 0.02, zf, 't'); if (det) { q.box(x0 - 0.03, x1 + 0.03, y1, y1 + 0.07, 0.02, zf + 0.03, 'flrtb'); q.box(x0 - 0.03, x1 + 0.03, y0 - 0.06, y0, 0.02, zf + 0.03, 'flrt'); }
  q.g.use(SOFFIT); q.box(x0, x1, y0 - 0.055, y1, 0.02, zf, 'b');
  q.g.use(FACE.acrylic); q.pic(p[7]!, [x0, y0, zf], [x1, y0, zf], [x1, y1, zf], [x0, y1, zf]); q.pic(p[8]!, [x0, y0, 0.02], [x0, y0, zf], [x0, y1, zf], [x0, y1, 0.02]); q.pic(p[8]!, [x1, y0, zf], [x1, y0, 0.02], [x1, y1, 0.02], [x1, y1, zf]);
}
function lamps(q: Pen, p: P, det: number): void {
  const y = cm(p, 2), reach = cm(p, 3), bar = p[4] === 1, g = q.g; if (!det) return;
  for (let i = 6; i < p.length; i++) {
    const x = cm(p, i);
    if (bar) { // slim LED bar on two arms, one entry per bar
      g.use(body(p[5]!)); q.box(x - 0.45, x + 0.45, y + 0.05, y + 0.09, reach - 0.03, reach + 0.03, 'flrtk'); g.use(LENS); q.box(x - 0.44, x + 0.44, y + 0.052, y + 0.09, reach - 0.026, reach + 0.026, 'b'); g.use(body(p[5]!)); q.tube([[x, y + 0.02, 0.02], [x, y + 0.08, reach]], 0.01, 3); continue;
    }
    const s = det > 1 ? 9 : 4, neck: V3 = [x, y + 0.1, reach], mouth: V3 = [x, y - 0.045, reach - 0.055], ax = v3.norm(v3.sub(mouth, neck)); g.use(body(p[5]!));
    q.tube(det > 1 ? [[x, y, 0.02], [x, y + 0.09, 0.05], [x, y + 0.2, reach * 0.4], [x, y + 0.2, reach * 0.78], neck] : [[x, y + 0.04, 0.02], neck], 0.0125, det > 1 ? 5 : 3);
    const at = q.p(...neck), end = q.p(...mouth); g.cylinder(at, end, 0.03, 0.115, s, false); if (det > 1) { g.disc(at, q.dir(...v3.scale(ax, -1)), 0.03, s); q.box(x - 0.035, x + 0.035, y - 0.04, y + 0.04, 0.02, 0.032, 'flrtb'); }
    g.use(LENS).disc(v3.sub(end, v3.scale(q.dir(...ax), 0.008)), q.dir(...ax), 0.105, s);
  }
}
function vinyl(q: Pen, p: P, det: number): void {
  if (!det) return; const u = cm(p, 3), y = cm(p, 4), w = cm(p, 5), h = cm(p, 6), z = 0.022; q.g.use(face(p[7]!)); q.pic(p[2]!, [u - w / 2, y - h / 2, z], [u + w / 2, y - h / 2, z], [u + w / 2, y + h / 2, z], [u - w / 2, y + h / 2, z]);
}
const DRAW = [box, cut, slab, blade, awning, canopy, marquee, lamps, vinyl];

/** Default mounts for files that only carry the contract fields. */
function plainParts(b: BuildingsFile, s: SignsFile): { parts: number[][]; rects: number[] } {
  const parts: number[][] = [], rects: number[] = [];
  for (const q of s.signs) {
    const shop = b.shops[q.shop]; if (!shop) continue; const r = rects.push(q.page, q.x, q.y, q.w, q.h) / 5 - 1, band = signBand(b.buildings[shop.b]!.groundH), W0 = shop.u1 - shop.u0, u = ((shop.u0 + shop.u1) / 2) * 100, a = q.w / q.h;
    if (q.style === 'blade') { const h = Math.min(0.8, 0.8 / a); parts.push([Part.Blade, q.shop, r, (shop.u0 + 0.2) * 100, 330, h * a * 100, h * 100, 50, 0, FACES.indexOf(q.lit ? 'acrylic' : 'paint'), 0, 0, 12]); continue; }
    const h = Math.min((band.y1 - band.y0) * 0.75, 0.95, (W0 - 0.2) / a), dims = [u, ((band.y0 + band.y1) / 2) * 100, h * a * 100, h * 100];
    if (q.style === 'fascia') parts.push([Part.Box, q.shop, r, ...dims, 30, 120, FACES.indexOf(q.lit ? 'acrylic' : 'paint'), BODIES.indexOf('charcoal'), 1]); else parts.push([Part.Cut, q.shop, r, ...dims, 25, 60, 2, FACES.indexOf(q.lit ? 'led' : 'flat'), 0]);
  }
  return { parts, rects };
}

export interface SignOptions {
  /** Leave out signs on these buildings (for example ones replaced by a landmark). */ skip?: (b: BuildingRec, index: number) => boolean;
  /** Force one detail level: 0 far, 1 street, 2 close-up. */ detail?: number;
}
/** Fingerprint of the shop list: signs.json refers to shops by index, so it must be rebuilt whenever buildings.json is. */
export function shopStamp(b: BuildingsFile): number {
  let h = 2166136261; for (const s of b.shops) { h = Math.imul(h ^ (s.b * 64 + s.e), 16777619); h = Math.imul(h ^ Math.round(s.u0 * 100), 16777619); h = Math.imul(h ^ s.name.length, 16777619); } return h >>> 0;
}
let warned = false;
type Emitter = (shop: number, x: number, z: number) => { g: Geo; dx: number; dz: number } | null;
/** Stickers and OPEN signs hang inside the window: fronts.ts places them, the facade shader draws them. Metal plates stay on the wall. */
const behindGlass = (p: P): boolean => p[0] === Part.Vinyl && (FACES[p[7]!] === 'vinyl' || FACES[p[7]!] === 'open');
/** What the shop fronts need to know from the sign maker. */
export function glazingOf(s: SignsFile): Glazing {
  const out: Glazing = { stickers: Object.fromEntries(Object.entries(s.extras ?? {}).map(([k, r]) => [k, { rect: [r.page, r.x, r.y, r.w, r.h], w: r.mw, h: r.mh }])), boards: new Map(), numbers: new Map(), pageSize: s.pageSize };
  const n = s.numbers ?? [], q = s.rects ?? []; for (let i = 0; i < n.length; i += 4) { const r = n[i + 1]! * 5; out.numbers.set(n[i]!, { rect: [q[r]!, q[r + 1]!, q[r + 2]!, q[r + 3]!, q[r + 4]!], w: n[i + 2]! / 100, h: n[i + 3]! / 100 }); }
  for (const p of s.parts ?? []) {
    if (p[0] === Part.Slab) out.boards.set(p[1]!, BODY[BODIES[p[8]!]!][0]); else if (p[0] === Part.Box && !out.boards.has(p[1]!)) out.boards.set(p[1]!, BODY[BODIES[p[10]!]!][0]);
  }
  return out;
}
function emit(b: BuildingsFile, s: SignsFile, o: SignOptions, to: Emitter): void {
  if (!warned && s.stamp !== undefined && s.stamp !== shopStamp(b)) { warned = true; console.warn('signs.json belongs to an older buildings.json: run `bun tools/signs/build.ts`'); }
  const { parts, rects } = s.parts && s.rects ? { parts: s.parts, rects: s.rects } : plainParts(b, s), pens = new Map<Geo, Pen>(), skipped = new Map<number, boolean>(), lv = s.detail ?? [1, 1, 1, 1, 2]; let of = -1, hang: Hang | null = null;
  for (const p of parts) {
    const shop = b.shops[p[1]!]; if (!shop || behindGlass(p)) continue;
    if (o.skip) { let k = skipped.get(shop.b); if (k === undefined) skipped.set(shop.b, (k = o.skip(b.buildings[shop.b]!, shop.b))); if (k) continue; }
    const r = b.buildings[shop.b]!.outer, m = r.length / 2, i = shop.e, j = (i + 1) % m, x = r[i * 2]!, z = r[i * 2 + 1]!, dx = r[j * 2]! - x, dz = r[j * 2 + 1]! - z, L = Math.hypot(dx, dz) || 1, c = (shop.u0 + shop.u1) / 2 / L;
    const t = to(p[1]!, x + dx * c, z + dz * c); if (!t) continue; let pen = pens.get(t.g); if (!pen) pens.set(t.g, (pen = new Pen(t.g, rects, s.pageSize)));
    const det = o.detail ?? lv[s.ranks?.[p[1]!] ?? 1] ?? 1; if (p[1] !== of) { of = p[1]!; const half = (shop.u1 - shop.u0) / 2; hang = Hang.at(x + dx * c, z + dz * c, dx / L, dz / L, half, t.dx, t.dz); }
    pen.hang = hang; DRAW[p[0]!]!(pen.frame(x - t.dx, z - t.dz, dx / L, dz / L), p, det);
  }
}

/** All shopfront signs, blades, awnings, canopies as one mesh in world space (materials with atlas:'signs'). */
export function buildSigns(b: BuildingsFile, s: SignsFile, o: SignOptions = {}): Geo {
  const g = new Geo(), t = { g, dx: 0, dz: 0 };
  emit(b, s, o, () => t); return g;
}

export interface SignTile { x: number; z: number; /** close-up, street and far versions; vertices are relative to (x, 0, z) */ lods: [Geo, Geo, Geo] }
/** Every `of`th column of tiles, from the `nth` on: for whoever has no room for the whole city at once, as the shapes take five times as much while they are built as they do packed. */
export type Columns = readonly [nth: number, of: number];
export const inColumns = (i: number, [nth, of]: Columns): boolean => ((i % of) + of) % of === nth;
/** The same signs cut into square tiles with three levels of detail, for culling and closer looks. */
export function buildSignTiles(b: BuildingsFile, s: SignsFile, o: SignOptions & { size?: number; columns?: Columns } = {}): SignTile[] {
  const size = o.size ?? 120, columns = o.columns ?? [0, 1], tiles = new Map<string, SignTile>();
  for (const lod of [0, 1, 2] as const) emit(b, s, { ...o, detail: 2 - lod }, (_shop, x, z) => {
    const i = Math.floor(x / size), j = Math.floor(z / size), k = `${i},${j}`; if (!inColumns(i, columns)) return null; let t = tiles.get(k); if (!t) tiles.set(k, (t = { x: (i + 0.5) * size, z: (j + 0.5) * size, lods: [new Geo(), new Geo(), new Geo()] })); return { g: t.lods[lod], dx: t.x, dz: t.z };
  });
  return [...tiles.values()];
}
