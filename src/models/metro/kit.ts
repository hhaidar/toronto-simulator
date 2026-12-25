/**
 * Kit for what lies below ground. Frame of a station: x = metres to the right of its middle, seen the way trains to Finch run, y = height,
 * z = metres BACK along the tracks (z = -s of shared/metro.ts). What is to be seen goes into pieces of BIN metres, so that only what lies in the
 * picture is drawn; what light and mirrors see goes into `rays`, much coarser.
 */
import earcut from 'earcut';
import { Geo, v3, type V2, type V3 } from '../../core/geo.ts';
import type { LampRow } from '../../render/metro.ts';
import { flightRun, metroLocal, type MetroFlight, type MetroStation } from '../../shared/metro.ts';
import { S } from '../../world/metro-surfaces.ts';
import { Face } from '../landmarks/kit.ts';
import { letters, lettersWidth, type CutName, type LetterOpts, type Sheet } from '../landmarks/letters.ts';

export { Face, letters, lettersWidth };
export const Geo_ = (): Geo => new Geo();
export type { CutName, LetterOpts, Sheet, V2, V3 };
export const BIN = 24;
/** Something in the way: round, or with x1, z1 a bar from one end to the other. */
export interface Block { x: number; z: number; r: number; y0: number; y1: number; x1?: number; z1?: number }
/** Where somebody may wait, and which way they look (0 = the way trains to Finch run). */
export interface Perch { x: number; y: number; z: number; yaw: number; sit?: boolean; lean?: boolean; track?: number }
export interface Wall { f: Face; y0: number; y1: number; kind: number; /** corners at u = 0 and at the far end: 1 an outer one, -1 an inner one */ m0: number; m1: number }

export class Site {
  readonly parts = new Map<string, { g: Geo; far: number }>(); readonly rays = new Geo(); readonly rows: LampRow[] = []; readonly blocks: Block[] = []; readonly perches: Perch[] = []; readonly screens: { x: number; y: number; z: number; yaw: number; track: number }[] = [];
  /** Things on walls that want room beside them: maps, machines. */ readonly marks: { x: number; z: number; r: number }[] = []; /** Rows of gates: their middle and which way the street is. */ readonly gates: { x: number; z: number; yaw: number; w: number }[] = [];
  readonly walls: Wall[]; readonly flights: Flight[];
  constructor(readonly st: MetroStation) {
    const l = (x: number, z: number): V2 => { const [s, t] = metroLocal(st, x, z); return [t, -s]; };
    const w = st.walls.map((q) => ({ a: l(q[0], q[1]), b: l(q[2], q[3]), y0: q[4], y1: q[5], kind: q[6] })), near = (p: V2, q: V2) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 0.04;
    const turn = (p: { a: V2; b: V2 }, q: { a: V2; b: V2 } | undefined) => { if (!q) return 0; const ax = p.b[0] - p.a[0], az = p.b[1] - p.a[1], bx = q.b[0] - q.a[0], bz = q.b[1] - q.a[1]; return Math.tan(Math.max(-1.2, Math.min(1.2, Math.atan2(ax * bz - az * bx, ax * bx + az * bz) / 2))); };
    this.walls = w.map((q) => { const on = (o: (typeof w)[number]) => o !== q && Math.abs(o.y0 - q.y0) < 0.01; return { f: Face.from(q.b[0], q.b[1], q.a[0], q.a[1], q.y0), y0: q.y0, y1: q.y1, kind: q.kind, m0: turn(q, w.find((o) => on(o) && near(o.a, q.b))), m1: turn(w.find((o) => on(o) && near(o.b, q.a)) ?? q, q) }; });
    this.flights = st.flights.map((f) => new Flight(f, l));
  }
  /** The piece around z. `level` keeps storeys apart, nobody sees what is in it from further than `far` metres. */
  g(z: number, level = 'p', far = 260): Geo { const k = `${level}|${far}|${Math.floor(z / BIN)}`; let q = this.parts.get(k); if (!q) this.parts.set(k, (q = { g: new Geo(), far })); return q.g; }
  /** Outlines of a floor in this frame, counter-clockwise from above, holes the other way round. */
  poly(p: { outer: number[]; holes?: number[][] }): { outer: V2[]; holes: V2[][] } { const r = (o: number[]) => Array.from({ length: o.length / 2 }, (_, i) => { const [s, t] = metroLocal(this.st, o[i * 2]!, o[i * 2 + 1]!); return [t, -s] as V2; }); return { outer: r(p.outer), holes: (p.holes ?? []).map(r) }; }
}

/** A stair in the frame of the station: d metres down from its top edge, c to the right of that. */
export class Flight {
  readonly x: number; readonly z: number; readonly dx: number; readonly dz: number; readonly w: number; readonly run: number;
  constructor(readonly f: MetroFlight, l: (x: number, z: number) => V2) { const a = l(f.x, f.z), b = l(f.x + f.dx, f.z + f.dz); this.x = a[0]; this.z = a[1]; this.dx = b[0] - a[0]; this.dz = b[1] - a[1]; this.w = f.width / 2; this.run = flightRun(f); }
  p(d: number, c: number, y: number): V3 { return [this.x + this.dx * d - this.dz * c, y, this.z + this.dz * d + this.dx * c]; }
  /** The wall on one side, seen from the stair: u runs to the reader's right. Give its place along the stair with `u(d)`. */
  side(right: boolean, out = 0): { f: Face; u: (d: number) => number } { const w = this.w + out, a = this.p(right ? this.run : 0, right ? w : -w, 0), b = this.p(right ? 0 : this.run, right ? w : -w, 0), f = Face.from(a[0], a[2], b[0], b[2]); return { f, u: (d) => (right ? this.run - d : d) }; }
  /** Upright plane across the stair at d, seen from below. */ across(d: number, y = 0): Face { const a = this.p(d, this.w, y), b = this.p(d, -this.w, y); return Face.from(a[0], a[2], b[0], b[2]); }
  y(d: number): number { const p = this.f.profile; for (let i = 1; i < p.length; i++) if (d <= p[i]![0]) { const [a, ya] = p[i - 1]!, [b, yb] = p[i]!; return ya + ((yb - ya) * Math.max(0, d - a)) / (b - a); } return p[p.length - 1]![1]; }
}

// ---------------------------------------------------------------- surfaces
/** A flat outline with holes on a sheet; uv in metres of the sheet, moved by (uo, vo). */
export function plate(g: Geo, f: Sheet, loop: V2[], holes: V2[][] = [], d = 0, uo = 0, vo = 0): Geo {
  const pts = [...loop], at: number[] = []; for (const h of holes) { at.push(pts.length); pts.push(...h); } const t = earcut(pts.flat(), at, 2), n = v3.norm(v3.sub(f.p(0, 0, d + 1), f.p(0, 0, d))), b = g.vertexCount; for (const [u, v] of pts) g.v(f.p(u, v, d), n, u + uo, v + vo);
  for (let i = 0; i < t.length; i += 3) { const [p, q, r] = [t[i]!, t[i + 1]!, t[i + 2]!], A = pts[p]!, B = pts[q]!, C = pts[r]!; if ((B[0] - A[0]) * (C[1] - A[1]) - (C[0] - A[0]) * (B[1] - A[1]) > 0) g.tri(b + p, b + q, b + r); else g.tri(b + p, b + r, b + q); } return g;
}
/** Floor (up) or ceiling out of an outline in x, z. uv = place in the station. */
export function deck(g: Geo, p: { outer: V2[]; holes: V2[][] }, y: number, up: boolean): Geo {
  const pts = [...p.outer], at: number[] = []; for (const h of p.holes) { at.push(pts.length); pts.push(...h); } const t = earcut(pts.flat(), at, 2), b = g.vertexCount; for (const [x, z] of pts) g.v([x, y, z], [0, up ? 1 : -1, 0], x, -z);
  for (let i = 0; i < t.length; i += 3) { const [q, r, s] = [t[i]!, t[i + 1]!, t[i + 2]!], A = pts[q]!, B = pts[r]!, C = pts[s]!, c = (B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0]); /* seen from above, z down the page: clockwise there is upwards */ if (c < 0 === up) g.tri(b + q, b + r, b + s); else g.tri(b + q, b + s, b + r); } return g;
}
interface Run { /** bend of the normals */ smooth?: boolean; /** where the texture starts across */ v0?: number; uo?: number; m0?: number; m1?: number }
const bends = (p: V2[], smooth: boolean): [V2, V2][] => { const n = p.slice(1).map((q, i) => { const a = q[0] - p[i]![0], b = q[1] - p[i]![1], l = Math.hypot(a, b) || 1; return [b / l, -a / l] as V2; }); return n.map((m, i) => { const mix = (o: V2 | undefined): V2 => { if (!smooth || !o || o[0] * m[0] + o[1] * m[1] < 0.6) return m; const x = o[0] + m[0], y = o[1] + m[1], l = Math.hypot(x, y) || 1; return [x / l, y / l]; }; return [mix(n[i - 1]), mix(n[i + 1])]; }); };
/** Runs a moulding along a wall; `pts` = [out of the wall, height] from the floor upwards. The texture starts anew where the surface changes. */
export function prof(g: Geo, f: Face, u0: number, u1: number, pts: V2[], mat: number | number[], o: Run = {}): Geo {
  const { smooth = false, uo = 0, m0 = 0, m1 = 0 } = o, N = bends(pts, smooth); let v = o.v0 ?? 0;
  for (let i = 0; i + 1 < pts.length; i++) {
    const m = Array.isArray(mat) ? mat[i]! : mat; if (i && Array.isArray(mat) && mat[i - 1] !== m) v = 0; const [dA, vA] = pts[i]!, [dB, vB] = pts[i + 1]!, l = Math.hypot(dB - dA, vB - vA), w = v + l; if (m < 0 || l < 1e-5) { v = w; continue; } g.use(m);
    const [a, b] = N[i]!, q = (u: number, d: number, y: number, k: V2, tv: number) => g.v(f.p(u, y, d), [f.nx * k[0], k[1], f.nz * k[0]], u + uo, tv), i0 = q(u0 - m0 * dA, dA, vA, a, v); q(u1 + m1 * dA, dA, vA, a, v); q(u1 + m1 * dB, dB, vB, b, w); q(u0 - m0 * dB, dB, vB, b, w); g.tri(i0, i0 + 1, i0 + 2).tri(i0, i0 + 2, i0 + 3); v = w;
  }
  return g;
}
/** The same along the tracks: `pts` = [x, y], and whoever follows them has the room on the left (floors to +x, right walls up, ceilings to -x). Goes into the pieces of the site. */
export function sweep(site: Site, level: string, pts: V2[], mat: number | number[], s0: number, s1: number, o: Run & { far?: number; rays?: boolean } = {}): void {
  const N = bends(pts, o.smooth ?? false).map(([a, b]) => [[-a[0], -a[1]], [-b[0], -b[1]]] as [V2, V2]);
  const strip = (g: Geo, a: number, b: number) => { let v = o.v0 ?? 0; for (let i = 0; i + 1 < pts.length; i++) { const m = Array.isArray(mat) ? mat[i]! : mat; if (i && Array.isArray(mat) && mat[i - 1] !== m) v = 0; const A = pts[i]!, B = pts[i + 1]!, l = Math.hypot(B[0] - A[0], B[1] - A[1]), w = v + l; if (m < 0 || l < 1e-5) { v = w; continue; } g.use(m); const [n, q] = N[i]!, k = g.v([A[0], A[1], -a], [n[0], n[1], 0], a, v); g.v([B[0], B[1], -a], [q[0], q[1], 0], a, w); g.v([B[0], B[1], -b], [q[0], q[1], 0], b, w); g.v([A[0], A[1], -b], [n[0], n[1], 0], b, v); g.tri(k, k + 1, k + 2).tri(k, k + 2, k + 3); v = w; } };
  for (const [a, b] of bins(s0, s1)) strip(site.g(-(a + b) / 2, level, o.far), a, b); if (o.rays) strip(site.rays, s0, s1);
}
/** Cuts a length along the tracks where one piece ends and the next begins. */
export function bins(s0: number, s1: number, off = 0): [number, number][] { const out: [number, number][] = []; for (let a = s0; a < s1 - 1e-6;) { const b = Math.min(s1, (Math.floor((a + off) / BIN + 1e-6) + 1) * BIN - off); out.push([a, b]); a = b; } return out; }
/** A wall in pieces: calls `draw` for every stretch of it, with the piece it belongs to. */
export function along(site: Site, level: string, f: Face, draw: (g: Geo, u0: number, u1: number, first: boolean, last: boolean) => void, u0 = 0, u1 = f.len, far?: number): void {
  if (Math.abs(f.uz) < 0.9) { draw(site.g(f.p((u0 + u1) / 2, 0)[2], level, far), u0, u1, true, true); return; } // across the tracks: in one piece
  const cut = [u0]; for (let k = -12; k < 12; k++) { const u = (k * BIN - f.o[2]) / f.uz; if (u > u0 + 0.5 && u < u1 - 0.5) cut.push(u); } cut.push(u1); cut.sort((a, b) => a - b); for (let i = 1; i < cut.length; i++) draw(site.g(f.p((cut[i - 1]! + cut[i]!) / 2, 0)[2], level, far), cut[i - 1]!, cut[i]!, i === 1, i === cut.length - 1);
}
/** Mirrors a line of [x, y] to the other side, still with the room on the left. */
export const flip = (p: V2[]): V2[] => p.map(([x, y]) => [-x, y] as V2).reverse();
export const quarter = (cx: number, cy: number, rx: number, ry: number, a0: number, a1: number, n: number): V2[] => Array.from({ length: n + 1 }, (_, i) => { const a = ((a0 + ((a1 - a0) * i) / n) * Math.PI) / 180; return [cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]; });

/** What a wall is made of, from the floor up: the skirting, then courses up to a height each. */
export interface WallLook { /** height, how far it stands out, surface, radius of the cove at the floor */ base: [number, number, number, number]; courses: [to: number, surface: number, d?: number][] }
export function wallLine(w: WallLook, h: number): { pts: V2[]; mats: number[]; ray: V2[]; rayMat: number[] } {
  const [bh, bd, bm, r] = w.base, pts: V2[] = r > 0 ? quarter(bd + r, r, r, r, 270, 180, 4) : [[bd, 0]], mats: number[] = pts.slice(1).map(() => bm); pts.push([bd, bh - 0.006], [bd - 0.006, bh], [0, bh]); mats.push(bm, bm, bm); let y = bh, d = 0;
  for (const [to, m, e = 0] of w.courses) { const t = Math.min(to, h); if (t <= y + 0.004) break; if (e !== d) { pts.push([e, y]); mats.push(m); d = e; } pts.push([d, t]); mats.push(m); y = t; } if (y < h - 0.004) { const m = mats[mats.length - 1]!; pts.push([d, h]); mats.push(m); }
  const big = w.courses.slice().sort((a, b) => b[0] - a[0])[0]![1], main = w.courses.reduce((a, c, i) => { const s = c[0] - (i ? w.courses[i - 1]![0] : bh); return s > a[0] ? [s, c[1]] : a; }, [0, big] as [number, number])[1]; return { pts, mats, ray: [[0, 0], [0, h]], rayMat: [main] };
}

// ---------------------------------------------------------------- things
export const pipe = (g: Geo, a: V3, b: V3, r: number, seg = 6): Geo => g.cylinder(a, b, r, r, seg, false);
/** A tube through points with round bends; for handrails and hoses. */
export function tube(g: Geo, pts: V3[], r: number, seg = 8, bend = r * 2.2): Geo {
  const line: V3[] = [pts[0]!]; for (let i = 1; i + 1 < pts.length; i++) { const a = pts[i - 1]!, b = pts[i]!, c = pts[i + 1]!, p = v3.sub(a, b), q = v3.sub(c, b), k = Math.min(bend, v3.len(p) * 0.45, v3.len(q) * 0.45), A = v3.add(b, v3.scale(v3.norm(p), k)), C = v3.add(b, v3.scale(v3.norm(q), k)); for (let j = 0; j <= 4; j++) { const t = j / 4; line.push(v3.add(v3.add(v3.scale(A, (1 - t) ** 2), v3.scale(b, 2 * t * (1 - t))), v3.scale(C, t * t))); } } line.push(pts[pts.length - 1]!);
  return g.tube(line, r, seg, false);
}
/** Pipes that run along the tracks under a ceiling, with their clamps. */
export function conduit(site: Site, x: number, y: number, s0: number, s1: number, r = 0.014, level = 'p', clamp = 1.52, mat: number = S.conduit): void {
  for (const [a, b] of bins(s0, s1)) { pipe(site.g(-(a + b) / 2, level, 70).use(mat), [x, y, -a], [x, y, -b], r); } if (clamp) for (let s = s0 + 0.4; s < s1; s += clamp) site.g(-s, level, 24).use(S.steelGrey).box(x, y + r * 0.7, -s, r * 4.6, r * 1.6, 0.03, 'Y');
}
/** Box on a face with rounded front edges. */
export function board(g: Geo, f: Face, u0: number, v0: number, u1: number, v1: number, d0: number, d1: number, front: number, side: number, b = 0.003): Geo {
  g.use(front); const q = (a: V3, c: V3, e: V3, h: V3) => g.quad(a, c, e, h); q(f.p(u0 + b, v0 + b, d1), f.p(u1 - b, v0 + b, d1), f.p(u1 - b, v1 - b, d1), f.p(u0 + b, v1 - b, d1)); g.use(side);
  const ring = (d: number, i: number): V3[] => [f.p(u0 + i, v0 + i, d), f.p(u1 - i, v0 + i, d), f.p(u1 - i, v1 - i, d), f.p(u0 + i, v1 - i, d)], A = ring(d1, b), B = ring(d1 - b, 0), C = ring(d0, 0); for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; q(B[i]!, B[j]!, A[j]!, A[i]!); q(C[i]!, C[j]!, B[j]!, B[i]!); } return g;
}
/** Text on a face, its middle at u. */
export const line = (g: Geo, f: Sheet, cut: CutName, t: string, u: number, v: number, h: number, mat: number, o: LetterOpts = {}): Geo => letters(g, f, cut, t, u, v, h, { center: true, d: 0.002, face: mat, tol: 0.012, ...o });

/** Steps of a stair. */
export interface StairLook { tread: number; riser: number; nosing: number; /** how wide the strip on the edge is */ strip: number }
export function steps(site: Site, q: Flight, k: StairLook, level: string): void {
  const g = site.g(q.p(q.run / 2, 0, 0)[2], level), P = q.f.profile, L = (d: number, y: number) => [q.p(d, -q.w, y), q.p(d, q.w, y)] as [V3, V3], b = 0.007, lip = 0.022; let part = 0;
  const strip = (a: [V3, V3], c: [V3, V3], v: number) => g.quad(a[1], a[0], c[0], c[1], [[q.w * 2, v], [0, v], [0, v + 0.3], [q.w * 2, v + 0.3]]); // (a = lower or front edge)
  for (let i = 1; i < P.length; i++) {
    const [d0, y0] = P[i - 1]!, [d1, y1] = P[i]!; if (y0 === y1) { g.use(k.tread); strip(L(d1, y1), L(d0, y0), 0); site.rays.use(k.tread); { const A = L(d1, y1), B = L(d0, y0); site.rays.quad(A[1], A[0], B[0], B[1]); } continue; } const n = q.f.steps[part++]!, h = (y0 - y1) / n;
    for (let j = 0; j < n; j++) { const e = d0 + j * 0.3, y = y0 - j * h, z = y - h, back = e + 0.3, t = j ? y : y + 0.0015; // edge of this step, the tread below it, the edge after that; the first strip lies on a floor
      g.use(k.nosing); strip(L(e + lip - b, t), L(e - k.strip, t), 0); strip(L(e + lip, y - b), L(e + lip - b, t), 0); strip(L(e + lip, y - 0.03), L(e + lip, y - b), 0); strip(L(e, y - 0.03), L(e + lip, y - 0.03), 0); g.use(k.riser); strip(L(e, z), L(e, y - 0.03), 0); g.use(k.tread); strip(L(back - (j < n - 1 ? k.strip : 0), z), L(e, z), 0); }
    site.rays.use(k.tread); { const A = L(d1, y1), B = L(d0, y0); site.rays.quad(A[1], A[0], B[0], B[1]); }
  }
}
/** Handrails on both sides of a stair, on brackets. */
export function rails(site: Site, q: Flight, level: string, o: { mat?: number; h?: number; off?: number; from?: number; to?: number } = {}): void {
  const { mat = S.stainless, h = 0.9, off = 0.075, from = -0.3, to = q.run + 0.3 } = o, g = site.g(q.p(q.run / 2, 0, 0)[2], level, 60); const P = q.f.profile.filter(([d]) => d > from && d < to);
  for (const c of [-q.w + off, q.w - off]) { const pts: V3[] = [[from, q.y(from)] as V2, ...P, [to, q.y(to)] as V2].map(([d, y]) => q.p(d, c, y + h)); const out = c < 0 ? c - off + 0.01 : c + off - 0.01, end = (p: V3, d: number): V3 => { const w = q.p(d, out, 0); return [w[0], p[1], w[2]]; }; g.use(mat); tube(g, [end(pts[0]!, from), ...pts, end(pts[pts.length - 1]!, to)], 0.021, 8, 0.05); for (let d = 0.5; d < q.run; d += 1.25) { const y = q.y(d) + h; tube(g, [q.p(d, out, y - 0.075), q.p(d, c, y - 0.075), q.p(d, c, y - 0.015)], 0.007, 5, 0.02); } }
}
