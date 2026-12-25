/**
 * Room under construction: geometry, material table, painted atlas, seeded randomness.
 * Room space: x 0..w left→right as seen from the street, y 0..h up, z 0 at the window to −d at the back wall.
 * Furniture is authored around its own origin with its front towards +Z (the viewer) and placed with `at`.
 */
import { Geo, m4, rng, v3, type V2, type V3 } from '../../../src/core/geo.ts';
import type { InteriorLayerName, LayerMeta } from './layers.ts';
import type { TexName } from '../../../src/core/materials.ts';
import type { Ride } from '../../../src/shared/rides.ts';
import { F, ZONE, type GpuMat } from './tracer.ts';

export type Layer = InteriorLayerName | TexName;
export type Rgb3 = [number, number, number];
export interface Rect { x: number; y: number; w: number; h: number; mean: Rgb3 }
export interface Spec {
  /** Albedo as #rrggbb (the mean albedo when a layer or art is used). */ c?: string;
  /** Roughness, metalness. */ r?: number; m?: number;
  layer?: Layer; /** tile size override in metres */ size?: number; /** quarter turn */ turn?: boolean; bump?: number;
  art?: Rect;
  /** Radiance in scene units (1 ≈ 200 cd/m²). */ glow?: Rgb3; /** emission shows the art */ screen?: boolean;
  /** Only a light, reflects nothing. */ lamp?: boolean; /** inner / outer half angle in degrees */ beam?: [number, number]; both?: boolean;
  /** Share of light passing diffusely through (shades, curtains, leaves). */ trans?: number; glass?: boolean; /** single leaves: seen from the side, a cloud of them is no solid lump */ thin?: boolean;
  /** Skylights and windows further back: how bright it is by day under a sky of brightness 1. Its glow or art is the view at night. */ day?: number;
}

export const lin = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
export const hex = (s: string): Rgb3 => [1, 3, 5].map((i) => lin(parseInt(s.slice(i, i + 2), 16) / 255)) as Rgb3;
const lum = (c: Rgb3) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];

/** Black-body colour, linear sRGB, luminance 1. */
export function kelvin(t: number): Rgb3 {
  const i = 1000 / t;
  const x = t < 4000 ? -0.2661239 * i ** 3 - 0.234358 * i ** 2 + 0.8776956 * i + 0.17991 : -3.0258469 * i ** 3 + 2.1070379 * i ** 2 + 0.2226347 * i + 0.24039;
  const y = t < 2222 ? -1.1063814 * x ** 3 - 1.3481102 * x ** 2 + 2.18555832 * x - 0.20219683 : t < 4000 ? -0.9549476 * x ** 3 - 1.37418593 * x ** 2 + 2.09137015 * x - 0.16748867 : 3.081758 * x ** 3 - 5.8733867 * x ** 2 + 3.75112997 * x - 0.37001483;
  const X = x / y, Z = (1 - x - y) / y;
  const c: Rgb3 = [3.2406 * X - 1.5372 - 0.4986 * Z, -0.9689 * X + 1.8758 + 0.0415 * Z, 0.0557 * X - 0.204 + 1.057 * Z].map((v) => Math.max(0.004, v)) as Rgb3;
  const l = lum(c); return c.map((v) => v / l) as Rgb3;
}

/** The pictures are taken from the pavement: this far from the window, at eye height, in front of the middle. The same numbers are in rooms.wgsl. */
export { EYE_Y, EYE_Z, eyeZ } from '../../../src/shared/rooms.ts';
/** Things that run along the room continue this far in front of the window plane, so the view never shows a cut end. */
export const OUT = 2.2;

/** Timber photographs and the direction their grain runs in the picture. */
const TIMBER: Partial<Record<Layer, 'u' | 'v'>> = { veneer: 'v', wood_grey: 'u', walnut: 'u', walnut_dark: 'u', cherry: 'u', maple: 'u' };

/** Geometry in which timber is cut properly: the grain follows the longer side of every board, and each board shows another piece of the photograph. */
export class Joinery extends Geo {
  private cur = 0;
  constructor(readonly room: Room) { super(); }
  override use(m: number): this { this.cur = m; return super.use(m); }
  override quad(a: V3, b: V3, c: V3, d: V3, uv?: [V2, V2, V2, V2]): this {
    if (uv || !this.room.grain.has(this.cur)) return super.quad(a, b, c, d, uv);
    const len = (p: V3, q: V3) => v3.len(v3.sub(q, p)), w = len(a, b), h = len(a, d), m = this.cur, i = this.room.boards++, u0 = ((i * 0.618034) % 1) * 3, v0 = ((i * 0.754878) % 1) * 3;
    super.use(this.room.grained(m, h > w * 1.02 ? 'v' : 'u')); super.quad(a, b, c, d, [[u0, v0], [u0 + w, v0], [u0 + len(d, c), v0 + len(b, c)], [u0, v0 + h]]); super.use(m); return this;
  }
}

/** Where a living person can be in this room at run time (the pictures themselves are empty of people). */
export type SpotKind = 'stand' | 'browse' | 'queue' | 'talk' | 'sit' | 'table' | 'stool' | 'drink' | 'dance' | 'counter' | 'work' | 'lean' | 'look' | 'phone' | 'play' | 'walk' | 'order' | 'wait' | 'read' | 'guard' | 'run';
export interface Spot { kind: SpotKind; /** metres from the left, height of the floor under the feet, metres behind the window */ x: number; y: number; z: number; /** 0 = looks to the street, positive turns to the viewer's right */ yaw: number; staff?: boolean; /** clothes: 'chef', 'medical', 'security' */ role?: string; /** only at these hours: from, to, from, to … */ when?: number[]; /** for walkers: their way, x, height, metres behind the window; a fourth number = metres a second from there on (below 0.8 standing, on an escalator), a fifth = seconds they stop there, a sixth what they do meanwhile (0 look, 1 talk over a counter, 2 phone, 3 hands on something, 4 arms folded). x below -50 or above 50 = beyond the left or right end of the front. The end behind the glass is at the doors of the building. */ path?: number[][] }

export class Room {
  /** Grain direction of the timber materials, and how many boards have been cut so far. */
  readonly grain = new Map<number, 'u' | 'v'>(); boards = 0;
  g: Geo = new Joinery(this);
  readonly mats: GpuMat[] = [];
  readonly layers: Layer[] = [];
  readonly canvas: HTMLCanvasElement;
  readonly ctx: CanvasRenderingContext2D;
  readonly r: () => number;
  ambient: Rgb3 = [0.02, 0.026, 0.036];
  readonly spots: Spot[] = [];
  /** Exposure trim in stops. */ ev = 0;
  /** false: has lettering that must stay readable, never shown mirrored. */ mirror = true;
  /** The red, green and blue parts of its light swell and fade independently at run time. */ pulse = false;
  /** A hall without side walls: the city repeats it to the left and right without a gap, so it is built with its neighbours (the same things again at -w and +w, see `again` in hall.ts). */ open = false;
  /** Stands in the city once, in its true size: one picture and a mesh, nothing is fitted to a front. */ whole = false;
  /** Sides that are glass, too ('l', 'r'): the wall there is only a picture of the dark outside, the mesh of the room is open. */ sides = '';
  /** What a building has only one of, however long its hall is (the desk with the porter): x and z of a point of it, and its height if it hangs on a wall. */ once: [number, number, number?][] = [];
  /** Screens whose pictures the city moves (`roomShow` in rooms.wgsl): metres from the left wall, above the floor, behind the glass, and their width. */ readonly shows: [number, number, number, number][] = [];
  /** Escalators whose steps the city moves (src/shared/rides.ts, `ride` in hall.ts). */ readonly rides: Ride[] = [];
  /** Where people come in, metres from the left: a building puts its doors there. Keep the floor behind it free. */ way?: number;
  /** Real height where the hall goes on above the upper edge of the picture; h is what the glass front of the building shows of it. */ top?: number;
  private cache = new Map<string, number>();
  private shelfX = 4; private shelfY = 4; private shelfH = 0;
  private wbRgb: Rgb3;

  constructor(readonly w: number, readonly h: number, readonly d: number, seed: number, /** colour temperature that reads as white */ readonly wb: number, private meta: Record<string, LayerMeta>, atlas = 4096) {
    this.r = rng(seed); this.wbRgb = kelvin(wb);
    this.canvas = document.createElement('canvas'); this.canvas.width = this.canvas.height = atlas;
    this.ctx = this.canvas.getContext('2d')!; this.ctx.fillStyle = '#808080'; this.ctx.fillRect(0, 0, atlas, atlas);
  }

  /** Lamp colour for a colour temperature after white balance, luminance 1. */
  white(k: number): Rgb3 { const a = kelvin(k), c = a.map((v, i) => v / this.wbRgb[i]!) as Rgb3, l = lum(c); return c.map((v) => v / l) as Rgb3; }
  /** Radiance of a surface of `area` m² giving off `lm` lumens. */
  lumens(lm: number, area: number, k: number, beam?: [number, number]): Rgb3 {
    const s = beam ? Math.sin(((beam[0] + beam[1]) / 2 / 180) * Math.PI) ** 2 : 1, L = lm / (Math.PI * area * s) / 200;
    return this.white(k).map((v) => v * L) as Rgb3;
  }

  mat(s: Spec): number {
    const key = JSON.stringify(s), old = this.cache.get(key); if (old !== undefined) return old;
    const c = hex(s.c ?? '#ffffff'), meta = s.layer ? this.meta[s.layer] : undefined;
    if (s.layer && !meta) throw new Error(`no layer ${s.layer}`);
    let layer = -1;
    if (s.layer) { layer = this.layers.indexOf(s.layer); if (layer < 0) layer = this.layers.push(s.layer) - 1; }
    const flags = (s.glass ? F.GLASS : 0) | (s.art && !s.screen ? F.ART : 0) | (s.screen ? F.EMTEX : 0) | (s.turn ? F.SWAP : 0) | (s.both ? F.TWOSIDED : 0) | (s.beam ? F.BEAM : 0) | (s.lamp ? F.LAMP : 0) | (s.day ? F.DAY : 0) | (s.thin ? F.THIN : 0);
    const base = meta ? (c.map((v, i) => v / Math.max(0.004, meta.mean[i]!)) as Rgb3) : c, n = this.canvas.width, a = s.art;
    this.mats.push({
      base: s.c === undefined && meta ? [1, 1, 1] : base, rough: s.r ?? (meta ? meta.rough : 0.6), metal: s.m ?? 0, emit: s.glow ?? [0, 0, 0],
      rect: a ? [a.x / n, a.y / n, a.w / n, a.h / n] : [0, 0, 1, 1], layer, metres: s.size ?? meta?.metres ?? 1, bump: s.bump ?? 1, flags, trans: s.trans ?? 0,
      b0: s.day ?? (s.beam ? Math.cos((s.beam[0] * Math.PI) / 180) : 1), b1: s.beam ? Math.cos((s.beam[1] * Math.PI) / 180) : 0, roughMean: meta?.rough ?? 0.5, emitMean: s.screen && a ? Math.max(0.01, lum(a.mean)) : 1,
    });
    const id = this.mats.length - 1, run = s.layer && TIMBER[s.layer]; this.cache.set(key, id); if (run) this.grain.set(id, s.turn ? (run === 'u' ? 'v' : 'u') : run); return id;
  }
  private turns = new Map<number, number>();
  /** The same timber with its grain along u or v; anything else is returned unchanged. */
  grained(m: number, along: 'u' | 'v'): number {
    const k = this.grain.get(m); if (!k || k === along) return m;
    let t = this.turns.get(m); if (t === undefined) { t = this.mats.push({ ...this.mats[m]!, flags: this.mats[m]!.flags ^ F.SWAP }) - 1; this.turns.set(m, t); } return t;
  }

  /** Paint a picture into the atlas; the painter works in pixels from the top left. */
  paint(w: number, h: number, fn: (c: CanvasRenderingContext2D, w: number, h: number) => void): Rect {
    const n = this.canvas.width, pad = 4;
    if (this.shelfX + w + pad > n) { this.shelfX = pad; this.shelfY += this.shelfH + pad; this.shelfH = 0; }
    if (this.shelfY + h + pad > n) throw new Error('painted atlas is full');
    const x = this.shelfX, y = this.shelfY, c = this.ctx;
    c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip(); c.translate(x, y); fn(c, w, h); c.restore();
    const px = c.getImageData(x, y, w, h).data, m: Rgb3 = [0, 0, 0], st = Math.max(1, Math.floor((w * h) / 4000)); let k = 0;
    for (let i = 0; i < w * h; i += st) { for (let q = 0; q < 3; q++) m[q]! += lin(px[i * 4 + q]! / 255); k++; }
    this.shelfX += w + pad; this.shelfH = Math.max(this.shelfH, h);
    return { x, y, w, h, mean: m.map((v) => v / k) as Rgb3 };
  }

  private readonly base = this.g; private things = 0; /** What `again` is building right now. */ twin: Geo | null = null;
  /** Everything placed at once is one thing (`part` of its corners, 0 = the house itself): where a shop is wider than its room, things move apart and keep their shape. */
  private one(keep: Geo, from: number): void { if (keep !== this.base && keep !== this.twin) return; const id = ++this.things; for (let i = from; i < keep.part.length; i++) keep.part[i] = id; }
  /** Build something around its own origin and place it. */
  at(x: number, y: number, z: number, yaw: number, fn: (g: Geo) => void, scale: number | V3 = 1): this {
    const keep = this.g, g = new Joinery(this); this.g = g; fn(g); this.g = keep;
    const s = typeof scale === 'number' ? m4.scale(scale) : m4.scale(...scale);
    const from = keep.part.length; keep.append(g, m4.mul(m4.translate(x, y, z), m4.mul(m4.rotY(yaw), s))); this.one(keep, from); return this;
  }
  /** Same with a full rotation: yaw, then pitch about x, then roll about z (radians). */
  tilt(x: number, y: number, z: number, yaw: number, pitch: number, roll: number, fn: (g: Geo) => void): this {
    const keep = this.g, g = new Joinery(this); this.g = g; fn(g); this.g = keep;
    const from = keep.part.length; keep.append(g, m4.mul(m4.translate(x, y, z), m4.mul(m4.rotY(yaw), m4.mul(m4.rotX(pitch), m4.rotZ(roll))))); this.one(keep, from); return this;
  }

  // ---- what stands in front of what
  private mark(zone: number, fn: () => void): this { const a = this.g.vertexCount; fn(); const m = this.g.mat; for (let i = a; i < m.length; i++) if (m[i]! < ZONE) m[i]! += zone * ZONE; return this; }
  /**
   * Window display, and furniture or goods that stand free within about 2.5 m of the window. They become a layer of their own: passing
   * by, one sees them move in front of the room, and the room behind them is complete. Call it at the top level, not inside `at`.
   */
  front(fn: () => void): this { return this.mark(1, fn); }
  /**
   * What belongs to a wall, the floor or the ceiling and should still be there where the view from the middle of the street is blocked:
   * pictures, mirrors, panels, rugs, posters, and of shelves on a wall (up to 35 cm deep) the back, the boards and the goods. Not their
   * end panels, and nothing that hides much of the wall behind it.
   */
  fixed(fn: () => void): this { return this.mark(2, fn); }
  /** A place for a living person. z counts metres behind the window (positive). */
  spot(kind: SpotKind, x: number, z: number, yaw = 0, o: { y?: number; staff?: boolean; role?: string; when?: number[] } = {}): this { this.spots.push({ kind, x, y: o.y ?? 0, z, yaw, ...(o.staff ? { staff: true } : {}), ...(o.role ? { role: o.role } : {}) }); return this; }

  /** Somebody walks here now and then: through these places (from the left, height, metres behind the window; with a fourth number they stand and are carried on at that speed). It begins and ends where nobody sees it: in a door, round a corner. */
  walk(path: number[][], o: { staff?: boolean; role?: string; when?: number[] } = {}): this { const [a] = path; this.spots.push({ kind: 'walk', x: a![0]!, y: a![1]!, z: a![2]!, yaw: 0, path, ...o }); return this; }

  /** Stand-ins at all spots, for the preview only. */
  figures(): void {
    for (const s of this.spots) this.at(s.x, s.y, -s.z, s.yaw, (g) => {
      const low = s.kind === 'sit' || s.kind === 'table', seat = low ? 0.45 : s.kind === 'stool' ? 0.75 : 0, top = seat ? seat + 0.88 : 1.72;
      g.use(this.mat({ c: s.staff ? '#d8402c' : '#2c6fd8', r: 0.9 })).cylinder([0, seat, 0], [0, top - 0.24, 0], 0.17, 0.19, 14); if (seat) g.box(0, seat + 0.07, 0.24, 0.32, 0.14, 0.46); g.use(this.mat({ c: '#f2d8c0', r: 0.9 })).box(0, top - 0.12, 0.02, 0.17, 0.23, 0.2); g.use(this.mat({ c: '#ffffff', r: 0.9 })).box(0, top - 0.12, 0.13, 0.1, 0.06, 0.03);
    });
  }

  // ---- randomness
  rand(a: number, b: number) { return a + (b - a) * this.r(); }
  int(a: number, b: number) { return a + Math.floor(this.r() * (b - a + 1)); }
  pick<T>(l: readonly T[]): T { return l[Math.floor(this.r() * l.length)]!; }
  /** Nudge a colour a little, so no two objects are identical. */
  vary(c: string, k = 0.1): string {
    const f = 1 + this.rand(-k, k); return '#' + [1, 3, 5].map((i) => Math.max(0, Math.min(255, Math.round(parseInt(c.slice(i, i + 2), 16) * f * (1 + this.rand(-k, k) * 0.25)))).toString(16).padStart(2, '0')).join('');
  }

  // ---- the box itself
  shell(m: { floor: number; ceil: number; left: number; right: number; back: number }): this { return this.fixed(() => this.box(m)); }
  private box(m: { floor: number; ceil: number; left: number; right: number; back: number }): this {
    const { w, h, d, g } = this;
    g.use(m.floor).quad([0, 0, 0], [w, 0, 0], [w, 0, -d], [0, 0, -d]);
    g.use(m.ceil).quad([0, h, -d], [w, h, -d], [w, h, 0], [0, h, 0]);
    g.use(m.back).quad([0, 0, -d], [w, 0, -d], [w, h, -d], [0, h, -d]);
    g.use(m.left).quad([0, 0, 0], [0, 0, -d], [0, h, -d], [0, h, 0]);
    g.use(m.right).quad([w, 0, -d], [w, 0, 0], [w, h, 0], [w, h, -d]);
    return this;
  }
  /** Skirting board, and optionally a cornice, around the three walls. */
  trim(mat: number, base = 0.1, crown = 0, crownDepth = 0.08): this { return this.fixed(() => this.mould(mat, base, crown, crownDepth)); }
  private mould(mat: number, base: number, crown: number, crownDepth: number): this {
    const { w, h, d, g } = this; g.use(mat);
    const run = (y0: number, y1: number, t: number) => { g.box(w / 2, (y0 + y1) / 2, -d + t / 2, w, y1 - y0, t); for (const x of [t / 2, w - t / 2]) g.box(x, (y0 + y1) / 2, (OUT - d) / 2, t, y1 - y0, d + OUT); };
    if (base > 0) { run(0, base, 0.014); run(base, base + 0.012, 0.008); }
    if (crown > 0) { run(h - crown, h - crown * 0.55, crownDepth * 0.35); run(h - crown * 0.55, h - crown * 0.25, crownDepth * 0.65); run(h - crown * 0.25, h, crownDepth); }
    return this;
  }
  /** Box along the depth of the room, from the back wall out past the window. */
  along(x: number, y: number, sx: number, sy: number, back = this.d): this { this.g.box(x, y, (OUT - back) / 2, sx, sy, back + OUT); return this; }
  /** Framed wall panels. side: 'l' | 'r' | 'b'. */
  panels(side: 'l' | 'r' | 'b', from: number, to: number, y0: number, y1: number, n: number, mat: number, rail = 0.05, t = 0.018, gap = 0.12): this { return this.fixed(() => this.wainscot(side, from, to, y0, y1, n, mat, rail, t, gap)); }
  private wainscot(side: 'l' | 'r' | 'b', from: number, to: number, y0: number, y1: number, n: number, mat: number, rail: number, t: number, gap: number): this {
    const step = (to - from) / n; this.g.use(mat);
    for (let i = 0; i < n; i++) this.onWall(side, from + step * (i + 0.5), 0, (g) => {
      const a = step - gap * 2 + gap, x = a / 2; g.use(mat);
      g.box(0, y0 + rail / 2, t / 2, a, rail, t); g.box(0, y1 - rail / 2, t / 2, a, rail, t); g.box(-x + rail / 2, (y0 + y1) / 2, t / 2, rail, y1 - y0 - rail * 2, t); g.box(x - rail / 2, (y0 + y1) / 2, t / 2, rail, y1 - y0 - rail * 2, t);
    });
    return this;
  }
  /** Work on a wall as if it faced the viewer: x along the wall (left→right when looking at it), y up, z out of it. `s` = distance along it (from the window for side walls, from the left for the back). */
  onWall(side: 'l' | 'r' | 'b', s: number, y: number, fn: (g: Geo) => void): this {
    const was = this.side; this.side = side; if (side === 'b') this.at(s, y, -this.d, 0, fn); else this.at(side === 'l' ? 0 : this.w, y, -s, side === 'l' ? Math.PI / 2 : -Math.PI / 2, fn); this.side = was; return this;
  }
  /** The wall that is being worked on inside onWall(). */ side?: 'l' | 'r' | 'b';
}
