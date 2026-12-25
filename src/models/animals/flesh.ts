/**
 * Flesh and bones: the kit every animal is modelled with.
 *
 * A body is a set of lofts, oval sections along a curve from tail to head, from hip to toe. Every section says which joints carry it, so the skin
 * follows the skeleton; every loft owns a rectangle of the coat, the page on which tools/nature/coats.ts paints fur and feathers. Wings are sheets,
 * bushy tails get single hairs. Metres, facing -Z, standing on y = 0, the animal's right is +X.
 */
import { rng } from '../../core/geo.ts';

export type V3 = [number, number, number];
export type Rgba = [r: number, g: number, b: number, rough: number];
/** One section: centre, half width, half height above and below it, and which joint of the loft's chain carries it (1.5 = half way between two). */
export interface Ring { x?: number; y: number; z: number; w: number; h: number; d?: number; k: number; /** turned about the curve */ lean?: number; /** 2 = oval, more = boxier */ e?: number }
/** A point of the skin while it is painted. `t` 0..1 along the loft, `a` 0..1 around it from the belly over the right side, `up` 0 belly … 1 back; `l`, `r` the first two in metres. */
export interface Spot { t: number; a: number; up: number; l: number; r: number; x: number; y: number; z: number; coat: number }
export type Paint = (q: Spot) => Rgba;
/** `segs` and `cuts`: corners around and sections along it, per level of detail; levels beyond the list do without it. `fine`: texels compared with the rest. */
export interface Loft { name: string; rings: Ring[]; chain: string[]; segs: number[]; cuts: number[]; paint: Paint; mirror?: boolean; fine?: number }
/** A spread wing on the right: stations from shoulder to tip with leading and trailing edge. Painted above and below. */
export interface Station { x: number; y: number; lead: number; trail: number; k: number }
export interface Sheet { name: string; at: Station[]; chain: string[]; thick: number; camber: number; cuts: number[]; chord: number[]; over: Paint; under: Paint; /** feathers that stand apart at the tip and along the trailing edge, 0..1 */ comb?: number }
/** Hairs or tufts on a loft: how many per level, between which `t`, how long, how far they stand off (0 flat … 1 straight up). */
export interface Hair { on: string; count: number[]; from: number; to: number; len: [number, number]; wide: number; lift: number; paint: (tip: number, q: Spot) => Rgba; /** where it grows, everywhere if absent */ only?: (q: Spot) => boolean; /** lies towards the start of the loft, as the coat of a dog does: away from the nose */ back?: boolean }

const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);
const norm = (a: V3): V3 => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
export const mixC = (a: Rgba, b: Rgba, t: number): Rgba => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t), mix(a[3], b[3], t)];
export const ease = (a: number, b: number, v: number): number => { const t = clamp01((v - a) / (b - a)); return t * t * (3 - 2 * t); };

// ---------------------------------------------------------------------------------------------------------------- bones

export class Rig {
  readonly names: string[] = []; readonly up: number[] = []; readonly at: V3[] = [];
  joint(name: string, parent: string | null, x: number, y: number, z: number): this { this.up.push(parent === null ? -1 : this.of(parent)); this.names.push(name); this.at.push([x, y, z]); return this; }
  /** The same on both sides: `nameR` at +x and `nameL` at -x. The parent may be one of a pair too. */
  pair(name: string, parent: string, x: number, y: number, z: number): this { const two = this.names.includes(`${parent}R`); for (const s of ['R', 'L'] as const) this.joint(name + s, two ? parent + s : parent, s === 'R' ? x : -x, y, z); return this; }
  of(name: string): number { const i = this.names.indexOf(name); if (i < 0) throw new Error(`no joint ${name}`); return i; }
}

type M3 = number[]; // row major
const eye = (): M3 => [1, 0, 0, 0, 1, 0, 0, 0, 1];
const mul = (a: M3, b: M3): M3 => { const o = new Array<number>(9); for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) o[r * 3 + c] = a[r * 3]! * b[c]! + a[r * 3 + 1]! * b[3 + c]! + a[r * 3 + 2]! * b[6 + c]!; return o; };
const apply = (m: M3, v: V3): V3 => [m[0]! * v[0] + m[1]! * v[1] + m[2]! * v[2], m[3]! * v[0] + m[4]! * v[1] + m[5]! * v[2], m[6]! * v[0] + m[7]! * v[1] + m[8]! * v[2]];
/** Nod (x: nose up is positive), turn (y: to its left is positive), roll (z), in this order from the outside: turn · nod · roll. */
const euler = (x: number, y: number, z: number): M3 => { const cx = Math.cos(x), sx = Math.sin(x), cy = Math.cos(y), sy = Math.sin(y), cz = Math.cos(z), sz = Math.sin(z); return mul(mul([cy, 0, sy, 0, 1, 0, -sy, 0, cy], [1, 0, 0, 0, cx, -sx, 0, sx, cx]), [cz, -sz, 0, sz, cz, 0, 0, 0, 1]); };
/** The shortest rotation that takes direction a to direction b. */
const swing = (a: V3, b: V3): M3 => {
  const u = norm(a), v = norm(b), c = u[0] * v[0] + u[1] * v[1] + u[2] * v[2], w = cross(u, v); if (c < -0.9999) return [1, 0, 0, 0, -1, 0, 0, 0, -1]; const k = 1 / (1 + c);
  return [w[0] * w[0] * k + c, w[0] * w[1] * k - w[2], w[0] * w[2] * k + w[1], w[1] * w[0] * k + w[2], w[1] * w[1] * k + c, w[1] * w[2] * k - w[0], w[2] * w[0] * k - w[1], w[2] * w[1] * k + w[0], w[2] * w[2] * k + c];
};

/** One posture. Turn joints against their parent, or set them against the ground, then read the skinning matrices. */
export class Pose {
  private readonly rot: M3[]; private readonly free: boolean[]; private readonly off: V3[]; private readonly big: V3[];
  private world: { r: M3; p: V3; s: V3 }[] = []; private fresh = false;
  constructor(readonly rig: Rig) { const n = rig.names.length; this.rot = Array.from({ length: n }, eye); this.free = new Array<boolean>(n).fill(false); this.off = Array.from({ length: n }, (): V3 => [0, 0, 0]); this.big = Array.from({ length: n }, (): V3 => [1, 1, 1]); }
  /** Turn against the parent. */ bend(name: string, x: number, y = 0, z = 0): this { const i = this.rig.of(name); this.rot[i] = euler(x, y, z); this.free[i] = false; this.fresh = false; return this; }
  /** Turn against the ground, whatever the parent does. */ set(name: string, x: number, y = 0, z = 0): this { const i = this.rig.of(name); this.rot[i] = euler(x, y, z); this.free[i] = true; this.fresh = false; return this; }
  /** Shift. */ move(name: string, x: number, y: number, z: number): this { this.off[this.rig.of(name)] = [x, y, z]; this.fresh = false; return this; }
  /** Stretch it and all that hangs on it; a wing that is not in use shrinks to nothing. */ size(name: string, x: number, y = x, z = x): this { this.big[this.rig.of(name)] = [x, y, z]; this.fresh = false; return this; }
  private solve(): void {
    if (this.fresh) return; const g = this.rig; this.world = [];
    for (let i = 0; i < g.names.length; i++) {
      const u = g.up[i]!, a = g.at[i]!, o = this.off[i]!; if (u < 0) { this.world.push({ r: this.rot[i]!, p: [a[0] + o[0], a[1] + o[1], a[2] + o[2]], s: this.big[i]! }); continue; }
      const W = this.world[u]!, b = g.at[u]!, s = W.s, m = this.big[i]!, d = apply(W.r, [(a[0] - b[0]) * s[0] + o[0], (a[1] - b[1]) * s[1] + o[1], (a[2] - b[2]) * s[2] + o[2]]);
      this.world.push({ r: this.free[i] ? this.rot[i]! : mul(W.r, this.rot[i]!), p: [W.p[0] + d[0], W.p[1] + d[1], W.p[2] + d[2]], s: [s[0] * m[0], s[1] * m[1], s[2] * m[2]] });
    }
    this.fresh = true;
  }
  /** Where a joint is now. */ where(name: string): V3 { this.solve(); return [...this.world[this.rig.of(name)]!.p]; }
  /** Where a point of the resting skin that belongs to a joint is now. */ carry(name: string, x: number, y: number, z: number): V3 { this.solve(); const i = this.rig.of(name), w = this.world[i]!, a = this.rig.at[i]!, d = apply(w.r, [(x - a[0]) * w.s[0], (y - a[1]) * w.s[1], (z - a[2]) * w.s[2]]); return [w.p[0] + d[0], w.p[1] + d[1], w.p[2] + d[2]]; }
  /** Bring joint `end` to a point by turning the two bones above it. `knee` +1 lets the joint in the middle give way backwards, -1 forwards. */
  reach(top: string, mid: string, end: string, to: V3, knee: number): this {
    const g = this.rig, T = g.of(top), M = g.of(mid), E = g.of(end), h = this.where(top), A: V3 = [g.at[M]![0] - g.at[T]![0], g.at[M]![1] - g.at[T]![1], g.at[M]![2] - g.at[T]![2]], B: V3 = [g.at[E]![0] - g.at[M]![0], g.at[E]![1] - g.at[M]![1], g.at[E]![2] - g.at[M]![2]];
    const la = Math.hypot(...A), lb = Math.hypot(...B), d: V3 = [to[0] - h[0], to[1] - h[1], to[2] - h[2]], full = (la + lb) * 0.998, L = Math.max(Math.abs(la - lb) + 1e-4, Math.min(full, Math.hypot(...d))), u = norm(d);
    const c = (la * la + L * L - lb * lb) / (2 * la * L), s = Math.sqrt(Math.max(0, 1 - c * c)), back = norm(cross([-knee, 0, 0], u)), dirA: V3 = [u[0] * c + back[0] * s, u[1] * c + back[1] * s, u[2] * c + back[2] * s], dirB: V3 = [u[0] * L - dirA[0] * la, u[1] * L - dirA[1] * la, u[2] * L - dirA[2] * la];
    this.rot[T] = swing(A, dirA); this.free[T] = true; this.rot[M] = swing(B, dirB); this.free[M] = true; this.fresh = false; return this;
  }
  /** Three rows of four per joint, from the resting skin to this posture. */
  write(out: Float32Array, o: number): void {
    this.solve(); const g = this.rig;
    for (let i = 0; i < g.names.length; i++) { const { r, p, s } = this.world[i]!, a = g.at[i]!; for (let k = 0; k < 3; k++) { const x = r[k * 3]! * s[0], y = r[k * 3 + 1]! * s[1], z = r[k * 3 + 2]! * s[2], q = o + i * 12 + k * 4; out[q] = x; out[q + 1] = y; out[q + 2] = z; out[q + 3] = p[k]! - x * a[0] - y * a[1] - z * a[2]; } }
  }
}

/** `secs`: how long one round takes; `stride`: metres covered by one round instead, for legs that must not slide. */
export interface Clip { name: string; frames: number; secs: number; stride: number; first: number }

// ----------------------------------------------------------------------------------------------------------------- skin

/** Interleaved, 24 bytes a corner: position f32 × 3, normal i8 × 4, place on the coat u16 × 2, two joints and the share of the first u8 × 4. */
export interface SkinMesh { data: ArrayBuffer; n: number; idx: Uint16Array; tris: number }
interface Chart { x: number; y: number; w: number; h: number; at: (u: number, v: number) => Spot; paint: Paint }
export const PAGE = 512, PAD = 3;

const spline = (a: number, b: number, c: number, d: number, t: number): number => b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));

export class Flesh {
  readonly lofts: Loft[] = []; readonly sheets: Sheet[] = []; readonly hairs: Hair[] = [];
  private charts: Map<string, Chart> | null = null;
  constructor(readonly rig: Rig, /** texels per metre of the coat */ readonly density: number) {}
  loft(l: Loft): this { this.lofts.push(l); return this; }
  sheet(s: Sheet): this { this.sheets.push(s); return this; }
  hair(h: Hair): this { this.hairs.push(h); return this; }

  /** All numbers of a section between two rings. */
  private section(l: Loft, t: number): { x: number; y: number; z: number; w: number; h: number; d: number; k: number; lean: number; e: number } {
    const R = l.rings, n = R.length - 1, s = clamp01(t) * n, i = Math.min(n - 1, Math.floor(s)), f = s - i, q = (j: number) => R[Math.max(0, Math.min(n, j))]!, g = (v: (r: Ring) => number) => spline(v(q(i - 1)), v(q(i)), v(q(i + 1)), v(q(i + 2)), f);
    return { x: g((r) => r.x ?? 0), y: g((r) => r.y), z: g((r) => r.z), w: Math.max(0, g((r) => r.w)), h: Math.max(0, g((r) => r.h)), d: Math.max(0, g((r) => r.d ?? r.h)), k: mix(q(i).k, q(i + 1).k, f), lean: g((r) => r.lean ?? 0), e: mix(q(i).e ?? 2, q(i + 1).e ?? 2, f) };
  }
  /** Position of a point of a loft; `out` > 0 lifts it off the skin. */
  private point(l: Loft, t: number, a: number): V3 {
    const c = this.section(l, t), E = 0.004, p = this.section(l, Math.max(0, t - E)), q = this.section(l, Math.min(1, t + E)), T = norm([q.x - p.x, q.y - p.y, q.z - p.z]);
    let R = norm([1 - T[0] * T[0], -T[0] * T[1], -T[0] * T[2]]); if (Math.abs(T[0]) > 0.98) R = [0, 0, T[0] > 0 ? 1 : -1]; const U = cross(R, T), th = (a - 0.25) * Math.PI * 2, cs = Math.cos(th), sn = Math.sin(th), pw = 2 / c.e;
    const X = Math.sign(cs) * Math.abs(cs) ** pw * c.w, Y = Math.sign(sn) * Math.abs(sn) ** pw * (sn > 0 ? c.h : c.d), cl = Math.cos(c.lean), sl = Math.sin(c.lean), rx = X * cl - Y * sl, uy = X * sl + Y * cl;
    return [c.x + R[0] * rx + U[0] * uy, c.y + R[1] * rx + U[1] * uy, c.z + R[2] * rx + U[2] * uy];
  }
  private normal(l: Loft, t: number, a: number): V3 {
    const e = 0.006, g = 0.01, t0 = Math.max(0, t - e), t1 = Math.min(1, t + e), p = this.point(l, t0, a), q = this.point(l, t1, a), r = this.point(l, t, a - g), s = this.point(l, t, a + g), n = cross([q[0] - p[0], q[1] - p[1], q[2] - p[2]], [s[0] - r[0], s[1] - r[1], s[2] - r[2]]);
    if (Math.hypot(...n) < 1e-13) { const c = this.section(l, t0), d = this.section(l, t1), k = t < 0.5 ? -1 : 1; return norm([(d.x - c.x) * k, (d.y - c.y) * k, (d.z - c.z) * k]); } return norm(n);
  }
  private wing(s: Sheet, u: number, v: number, side: 1 | -1): V3 {
    const S = s.at, n = S.length - 1, f = clamp01(u) * n, i = Math.min(n - 1, Math.floor(f)), t = f - i, q = (j: number) => S[Math.max(0, Math.min(n, j))]!, g = (c: (r: Station) => number) => spline(c(q(i - 1)), c(q(i)), c(q(i + 1)), c(q(i + 2)), t), lead = g((r) => r.lead), trail = g((r) => r.trail), chord = trail - lead;
    const bow = s.camber * chord * 4 * v * (1 - v) * (1 - 0.5 * v), th = s.thick * (1 - u * 0.75) * Math.sqrt(Math.max(0, v)) * (1 - v) * 2.6 + 0.0008; return [g((r) => r.x), g((r) => r.y) + bow + side * th, lead + chord * v];
  }

  /** How far out the right side of a loft is at a height and a depth: seats eyes and ears on the head. */
  side(name: string, y: number, z: number): number { const l = this.lofts.find((q) => q.name === name)!; let best = 1e9, x = 0; for (let i = 0; i <= 240; i++) for (let j = 1; j < 40; j++) { const p = this.point(l, i / 240, j / 80), d = (p[1] - y) ** 2 + (p[2] - z) ** 2; if (d < best) { best = d; x = p[0]; } } return x; }

  /** Rectangles on the coat, the same for the painter and the mesh. */
  private layout(): Map<string, Chart> {
    if (this.charts) return this.charts; const list: { name: string; w: number; h: number; at: Chart['at']; paint: Paint }[] = [], D = this.density;
    for (const l of this.lofts) {
      let len = 0, round = 0; for (let i = 0; i < 24; i++) { const a = this.section(l, i / 24), b = this.section(l, (i + 1) / 24); len += Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z); round = Math.max(round, Math.PI * (a.w + (a.h + a.d) / 2)); }
      list.push({ name: l.name, w: Math.max(6, Math.round(len * D * (l.fine ?? 1))), h: Math.max(6, Math.round(round * D * (l.fine ?? 1))), paint: l.paint, at: (t, a) => { const p = this.point(l, t, a); return { t, a, up: 1 - Math.abs(2 * a - 1), l: t * len, r: a * round, x: p[0], y: p[1], z: p[2], coat: 0 }; } });
    }
    for (const s of this.sheets) for (const [side, paint] of [[1, s.over], [-1, s.under]] as const) { const chord = Math.max(...s.at.map((q) => q.trail - q.lead)), span = s.at[s.at.length - 1]!.x - s.at[0]!.x; list.push({ name: `${s.name}${side}`, w: Math.round(span * D), h: Math.round(chord * D), paint, at: (u, v) => { const p = this.wing(s, u, v, side); return { t: u, a: v, up: v, l: u * span, r: v * chord, x: p[0], y: p[1], z: p[2], coat: 0 }; } }); }
    this.hairs.forEach((h, i) => { const l = this.lofts.find((q) => q.name === h.on)!; list.push({ name: `hair${i}`, w: 24, h: 48, paint: (q) => h.paint(q.t, { ...q, t: q.a }), at: (tip, t) => { const c = this.section(l, t); return { t: tip, a: t, up: 0.5, l: 0, r: 0, x: c.x, y: c.y, z: c.z, coat: 0 }; } }); });
    const out = new Map<string, Chart>(); let x = 0, y = 0, row = 0;
    for (const q of list.sort((a, b) => b.h - a.h)) { const w = q.w + 2 * PAD, h = q.h + 2 * PAD; if (x + w > PAGE) { x = 0; y += row; row = 0; } if (y + h > PAGE || w > PAGE) throw new Error(`${q.name}: the coat is full (${q.w} x ${q.h}); lower the density`); out.set(q.name, { x: x + PAD, y: y + PAD, w: q.w, h: q.h, at: q.at, paint: q.paint }); x += w; row = Math.max(row, h); }
    return (this.charts = out);
  }
  /** Rows of the page in use, 0..1: tells how well the density fits. */ get full(): number { let y = 0; for (const c of this.layout().values()) y = Math.max(y, c.y + c.h); return y / PAGE; }

  /** The coat as PAGE x PAGE texels: colour as the screen shows it, roughness in alpha. Bun only; the browser loads the finished picture. */
  coat(which: number): Uint8Array {
    const px = new Uint8Array(PAGE * PAGE * 4), sum = [0, 0, 0, 0, 0];
    for (const c of this.layout().values()) for (let j = -PAD; j < c.h + PAD; j++) for (let i = -PAD; i < c.w + PAD; i++) {
      const q = c.at(clamp01((i + 0.5) / c.w), clamp01((j + 0.5) / c.h)); q.coat = which; const p = c.paint(q), o = ((c.y + j) * PAGE + c.x + i) * 4; for (let k = 0; k < 4; k++) { const v = Math.round(clamp01(p[k]!) * 255); px[o + k] = v; sum[k]! += v; } if (px[o + 3] === 0) px[o + 3] = 1; sum[4]!++;
    }
    for (let o = 0; o < px.length; o += 4) if (!px[o + 3]) for (let k = 0; k < 4; k++) px[o + k] = sum[k]! / sum[4]!; return px;
  }

  mesh(lod: number): SkinMesh {
    const P: number[] = [], N: number[] = [], U: number[] = [], J: number[] = [], I: number[] = [], C = this.layout(), g = this.rig;
    const bones = (chain: string[], k: number, left: boolean): [number, number, number] => { const i = Math.max(0, Math.min(chain.length - 1, Math.floor(k))), f = Math.min(1, k - i), nm = (j: number) => { const c = chain[Math.min(chain.length - 1, j)]!; return g.of(left && c.endsWith('R') ? c.slice(0, -1) + 'L' : c); }; return [nm(i), nm(i + 1), 1 - f]; };
    const put = (p: V3, n: V3, c: Chart, u: number, v: number, b: [number, number, number], left: boolean): number => { P.push(left ? -p[0] : p[0], p[1], p[2]); N.push(left ? -n[0] : n[0], n[1], n[2]); U.push((c.x + u * c.w) / PAGE, (c.y + v * c.h) / PAGE); J.push(b[0], b[1], Math.round(b[2] * 255), 0); return P.length / 3 - 1; };
    const face = (a: number, b: number, c: number, left: boolean) => { if (left) I.push(a, c, b); else I.push(a, b, c); };
    for (const l of this.lofts) {
      const segs = l.segs[lod], cuts = l.cuts[lod]; if (!segs || !cuts) continue; const c = C.get(l.name)!;
      for (const left of l.mirror ? [false, true] : [false]) {
        const base = P.length / 3; for (let i = 0; i <= cuts; i++) { const t = i / cuts, s = this.section(l, t), b = bones(l.chain, s.k, left); for (let j = 0; j <= segs; j++) { const a = j / segs; put(this.point(l, t, a), this.normal(l, t, a), c, t, a, b, left); } }
        for (let i = 0; i < cuts; i++) for (let j = 0; j < segs; j++) { const a = base + i * (segs + 1) + j, b = a + segs + 1; if (i > 0 || this.section(l, 0).w > 1e-4) face(a, b + 1, a + 1, left); if (i < cuts - 1 || this.section(l, 1).w > 1e-4) face(a, b, b + 1, left); }
      }
    }
    for (const s of this.sheets) {
      const cuts = s.cuts[lod], ch = s.chord[lod]; if (!cuts || !ch) continue;
      for (const left of [false, true]) for (const side of [1, -1] as const) {
        const c = C.get(`${s.name}${side}`)!, base = P.length / 3, E = 0.01;
        for (let i = 0; i <= cuts; i++) for (let j = 0; j <= ch; j++) {
          const u = i / cuts, v = j / ch, st = s.at, f = u * (st.length - 1), q = Math.min(st.length - 2, Math.floor(f)), k = mix(st[q]!.k, st[q + 1]!.k, f - q), p = this.wing(s, u, v, side), a = this.wing(s, Math.max(0, u - E), v, side), b = this.wing(s, Math.min(1, u + E), v, side), d = this.wing(s, u, Math.max(0, v - E), side), e = this.wing(s, u, Math.min(1, v + E), side);
          const n = norm(cross([e[0] - d[0], e[1] - d[1], e[2] - d[2]], [b[0] - a[0], b[1] - a[1], b[2] - a[2]])); if (s.comb && j === ch && lod === 0) p[2] -= (i & 1) * s.comb * 0.012 * (0.4 + u); put(p, [n[0] * side, n[1] * side, n[2] * side], c, u, v, bones(s.chain, k, left), left);
        }
        for (let i = 0; i < cuts; i++) for (let j = 0; j < ch; j++) { const a = base + i * (ch + 1) + j, b = a + ch + 1; const f = (x: number, y: number, z: number) => face(x, y, z, left !== (side < 0)); f(a, a + 1, b + 1); f(a, b + 1, b); }
      }
    }
    this.hairs.forEach((h, i) => {
      const n = h.count[lod]; if (!n) return; const l = this.lofts.find((q) => q.name === h.on)!, c = C.get(`hair${i}`)!, R = rng(71 + i * 13), fat = lod ? 1.9 * lod : 1;
      for (let q = 0; q < n; q++) {
        const t = mix(h.from, h.to, (q + R()) / n), a = R(), p = this.point(l, t, a), nn = this.normal(l, t, a), e = this.point(l, Math.min(1, t + 0.02), a), o = h.back ? -1 : 1, along = norm([(e[0] - p[0]) * o, (e[1] - p[1]) * o, (e[2] - p[2]) * o]), s: Spot = { t, a, up: 1 - Math.abs(2 * a - 1), l: 0, r: 0, x: p[0], y: p[1], z: p[2], coat: 0 }, tw = R() - 0.5, len = mix(h.len[0], h.len[1], R()); if (h.only && !h.only(s)) continue;
        const lift = h.lift * (0.6 + 0.8 * R()), side = norm(cross(nn, along)), d = norm([along[0] * (1 - lift) + nn[0] * lift + side[0] * tw * 0.5, along[1] * (1 - lift) + nn[1] * lift + side[1] * tw * 0.5, along[2] * (1 - lift) + nn[2] * lift + side[2] * tw * 0.5]), w = (h.wide * fat) / 2, b = bones(l.chain, this.section(l, t).k, false), soft = norm([nn[0] + d[0] * 0.3, nn[1] + d[1] * 0.3, nn[2] + d[2] * 0.3]);
        const lo: V3 = [p[0] - nn[0] * 0.001, p[1] - nn[1] * 0.001, p[2] - nn[2] * 0.001], A = put([lo[0] - side[0] * w, lo[1] - side[1] * w, lo[2] - side[2] * w], soft, c, 0, t, b, false), B = put([lo[0] + side[0] * w, lo[1] + side[1] * w, lo[2] + side[2] * w], soft, c, 0, t, b, false), T = put([p[0] + d[0] * len, p[1] + d[1] * len, p[2] + d[2] * len], soft, c, 1, t, b, false); I.push(A, B, T);
      }
    });
    const n = P.length / 3, data = new ArrayBuffer(n * 24), F = new Float32Array(data), B = new Int8Array(data), S = new Uint16Array(data), W = new Uint8Array(data);
    for (let i = 0; i < n; i++) { F.set([P[i * 3]!, P[i * 3 + 1]!, P[i * 3 + 2]!], i * 6); for (let k = 0; k < 3; k++) B[i * 24 + 12 + k] = Math.round(N[i * 3 + k]! * 127); S[i * 12 + 8] = Math.round(U[i * 2]! * 65535); S[i * 12 + 9] = Math.round(U[i * 2 + 1]! * 65535); for (let k = 0; k < 4; k++) W[i * 24 + 20 + k] = J[i * 4 + k]!; }
    return { data, n, idx: new Uint16Array(I), tris: I.length / 3 };
  }
}

/** A finished animal: skins per level of detail and all its movements, frame after frame, twelve numbers per joint. */
export interface Creature { id: string; joints: number; flesh: Flesh; clips: Clip[]; frames: Float32Array; /** how many coats it comes in */ coats: number; /** where a lead is hooked in, carried by the joint `neck` */ hook?: V3 }
export class Moves {
  /** To try a posture before it goes into a movement. */ pose(): Pose { return new Pose(this.rig); }
  readonly clips: Clip[] = []; private readonly parts: Float32Array[] = []; private total = 0;
  constructor(readonly rig: Rig) {}
  /** `f` sets the posture for a moment t (0..1) of the movement. */
  add(name: string, frames: number, pace: { secs?: number; stride?: number }, f: (p: Pose, t: number) => void): this {
    const n = this.rig.names.length * 12, out = new Float32Array(frames * n); for (let i = 0; i < frames; i++) { const p = new Pose(this.rig); f(p, i / frames); p.write(out, i * n); }
    this.clips.push({ name, frames, secs: pace.secs ?? 0, stride: pace.stride ?? 0, first: this.total }); this.parts.push(out); this.total += frames; return this;
  }
  done(): Float32Array { const out = new Float32Array(this.parts.reduce((s, p) => s + p.length, 0)); let o = 0; for (const p of this.parts) { out.set(p, o); o += p.length; } return out; }
}
