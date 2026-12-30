/**
 * Builds a trimmed body (belt patch round the outside, top patch above the crest seam, arches, wells, belly) from a shell
 * and a page of feature outlines, at any level of detail: 0 near, 1 mid, 2 far.
 */
import { Geo, m4, v3, type V2, type V3 } from '../../../core/geo.ts';
import { carShell, type CarDef, type CarShell } from './carshell.ts';
import { FINE, finer, turned } from './fine.ts';
import { VM } from './mats.ts';
import { inset, mix, ribbon, rounded } from './math.ts';
import { Patch, type EdgePt, type Hit } from './patch.ts';
import type { Shell } from './shell.ts';

export type Side = 1 | -1;
export interface CrestPt extends Hit { u: number }

/** Shells and finely sampled roof seams, shared by all levels (and liveries) of one body. */
const shells = new WeakMap<CarDef, CarShell>(), seams = new WeakMap<CarShell, Map<string, CrestPt[]>>();
const shellOf = (d: CarDef): CarShell => { let s = shells.get(d); if (!s) shells.set(d, (s = carShell(d))); return s; };

/** Everything a feature callback needs: coordinates of a view are turned into the patch domain here. */
export class Body {
  readonly s: Shell;
  readonly d: CarDef;
  private readonly dense: CrestPt[];
  readonly crest: CrestPt[];
  /** Domain range covered: the whole outline unless an end is cut by a plane. */ readonly uA: number; readonly uB: number;
  /** Height of the lower body edge around the outline. */
  readonly low: (u: number) => number;
  /** Columns of the mesh of the side being built: lines along the body keep in step with them. */
  cols: number[] = [];
  /** Panels laid on the finished skin of the side being built. */
  readonly late: ((g: Geo) => void)[] = [];

  constructor(readonly cs: CarShell, readonly lod: number, low: Look['low'], span = 0.24, /** Colours of the body and of the boot lid. */ readonly paint: number = VM.paint, readonly lid: number = paint, readonly cut: { F?: number; R?: number } = {}) {
    const s = (this.s = cs.shell), d = (this.d = cs.def), n = d.len > 15 ? 520 : d.len > 5.5 ? 280 : 150;
    this.uA = cut.F === undefined ? 0 : s.uz(cut.F); this.uB = cut.R === undefined ? s.uEnd : s.uz(cut.R);
    const known = seams.get(cs) ?? new Map<string, CrestPt[]>(), key = `${this.uA}|${this.uB}`;
    seams.set(cs, known);
    let l = known.get(key);
    if (!l) known.set(key, (l = Array.from({ length: n + 1 }, (_, i) => { const u = mix(this.uA, this.uB, i / n); return { ...s.crest(u), u }; })));
    this.dense = l;
    this.crest = simplify(this.dense, [finer(0.0016), 0.005, d.len > 5.5 ? 0.03 : 0.026][lod]!, [finer(span), Math.max(0.5, span * 1.5), span > 1 ? 9 : 2.6][lod]!);
    const uF = s.u2 + d.zF - s.d.fan.zf, uR = s.u2 + d.zR - s.d.fan.zf;
    this.low = low.at ? (u) => low.at!(u < s.u2 ? -1e3 : u > s.u3 ? 1e3 : s.d.fan.zf + u - s.u2) : (u) => (u < uF ? low.chin : u > uR ? low.tail : d.sill);
  }

  /** Crest height / half width at side-view position z. */
  crestY(z: number) { return this.look(z)[1]; }
  crestX(z: number) { return this.look(z)[0]; }
  private look(z: number): V3 {
    const a = this.dense;
    let i = 0, j = a.length - 1;
    while (j - i > 1) { const m = (i + j) >> 1; if (a[m]!.p[2] < z) i = m; else j = m; }
    const p = a[i]!.p, q = a[j]!.p;
    return v3.lerp(p, q, Math.max(0, Math.min(1, (z - p[2]) / (q[2] - p[2] || 1))));
  }
  /** Crest height at domain position u. */
  crestU(u: number): number {
    const a = this.dense, t = Math.max(0, Math.min(a.length - 1.001, ((u - this.uA) / (this.uB - this.uA)) * (a.length - 1))), i = t | 0;
    return mix(a[i]!.p[1], a[i + 1]!.p[1], t - i);
  }
  /** Crest position where the nose (tail) seam passes half width x. */
  crestAt(x: number, rear = false): CrestPt {
    const a = this.dense, n = a.length;
    for (let i = 1; i < n; i++) {
      const p = a[rear ? n - i : i - 1]!, q = a[rear ? n - 1 - i : i]!;
      if (q.p[0] >= x) { const t = (x - p.p[0]) / (q.p[0] - p.p[0] || 1); return { p: v3.lerp(p.p, q.p, t), n: v3.norm(v3.lerp(p.n, q.n, t)), u: mix(p.u, q.u, t) }; }
    }
    return a[rear ? n - 1 : 0]!;
  }
  /** Side view (z, y) → domain. */
  side(l: V2[]): V2[] { return l.map(([z, y]) => [this.s.uz(z, y), y]); }
  /** Front view (x, y) → domain. Negative x continues past the centreline. */
  front(l: V2[]): V2[] { return l.map(([x, y]) => [this.s.ux(x, y), y]); }
  rear(l: V2[]): V2[] { return l.map(([x, y]) => [this.s.ux(x, y, true), y]); }
}

/** Douglas-Peucker on a 3-D polyline, plus a maximum span. */
export function simplify(a: CrestPt[], tol: number, span: number): CrestPt[] {
  const keep = new Uint8Array(a.length);
  const rec = (i: number, j: number) => {
    keep[i] = keep[j] = 1;
    if (j - i < 2) return;
    const p = a[i]!.p, d = v3.sub(a[j]!.p, p), L = v3.len(d) || 1;
    let far = 0, k = -1;
    for (let m = i + 1; m < j; m++) { const e = v3.len(v3.cross(v3.sub(a[m]!.p, p), d)) / L; if (e > far) { far = e; k = m; } }
    if (far > tol) { rec(i, k); rec(k, j); } else if (L > span) { const m = (i + j) >> 1; rec(i, m); rec(m, j); }
  };
  rec(0, a.length - 1);
  return a.filter((_, i) => keep[i]);
}

/** How far simplified outlines may leave the surface, and when long ones are subdivided, per level. */
const TOL = [0.0008, 0.004, 0.03], BEND = [0.007, 0.018, 0.13];
/** Mesh columns between a and b that line up with the vertices of the roof seam, roughly `pitch` apart: keeps edges from zigzagging. */
function along(seam: number[], a: number, b: number, pitch: number): number[] {
  const out: number[] = [], s = seam.filter((v) => v > a && v < b);
  let last = a;
  s.push(b);
  for (const v of s) {
    if (v < b && v - last < pitch * 0.75) continue;
    const n = Math.max(1, Math.round((v - last) / (pitch * 1.25)));
    for (let i = 1; i < n; i++) out.push(mix(last, v, i / n));
    if (v < b) out.push(v);
    last = v;
  }
  return out;
}
/** Heights of the mesh rows low on the doors of a body that has a character line there: along it, and along the edge of the sill. */
function ledges(b: Body, near: boolean, spare: boolean): ((z: number) => number)[] {
  const { d, cs } = b, w = d.swage!, up = (o: number) => (z: number) => cs.swageY!(z) + o;
  return near ? [...(d.rocker ? [() => d.rocker![0] - 0.006, () => d.rocker![0] + 0.012] : [() => d.sill + 0.06]), up(-0.005), up(w.lip * 0.5), up(w.lip * 1.05), ...(spare ? [up(mix(w.lip, w.over, 0.6))] : [up(mix(w.lip, w.over, 0.4)), up(mix(w.lip, w.over, 0.8))])] : spare ? [up(w.lip * 0.8)] : [up(w.lip * 0.4), up(w.lip * 1.3)];
}
/** Rows running round the nose or the tail from the flank (z, side view) to the middle, along edges that are pressed into it: without rows of their own these would come out soft. */
export function rounds(b: Body, p: Patch, rear: boolean, z: number, ys: readonly (number | ((t: number) => number))[]): void {
  if (b.lod === 2) return; const s = b.s, end = rear ? s.uEnd : 0;
  for (const h of ys) { const y = typeof h === 'number' ? () => h : h, u0 = s.uz(z, y(0)), us = b.cols.filter((u) => (u - u0) * (end - u) > 0 && Math.abs(u - u0) > 0.03).sort((a, c) => (a - c) * Math.sign(end - u0)); p.line([u0, ...us, end].map((u) => [u, y((u - u0) / (end - u0))] as V2)); }
}
/** Rows beside the edge where nose or tail turn into hood or boot lid, out to half width `x`: inboard of it on the upper sheet (`over`), below it on the other. A tight edge needs them, or its light wanders. */
export function brim(b: Body, p: Patch, over: boolean, rear: boolean, x: number, off: readonly number[]): void {
  if (b.lod === 2) return; const m = b.crest[b.crest.length >> 1]!.u, l = b.crest.filter((h) => h.p[0] <= x && h.u > m === rear); if (l.length < 2) return;
  for (const o of off) p.line(l.map((h) => { if (!over) return [h.u, h.p[1] - o]; const k = Math.hypot(h.n[0], h.n[2]) || 1; return [Math.max(0, h.p[0] - (h.n[0] / k) * o), h.p[2] - (h.n[2] / k) * o]; }));
}
/** Seam vertices that guide rows follow. */
const rim = (k: Look, b: Body): CrestPt[] => { const { z0, z1 } = k.rim!; return z0 === undefined ? b.crest : b.crest.filter((h) => h.p[2] >= z0 && h.p[2] <= z1!); };
/** Default mesh rows between sill (0) and crease (1). */
const ROWS = [0.075, 0.2, 0.4, 0.62, 0.82];

/** Thin dark shut-line: a gap of four millimetres and the rounded edges on either side of it. */
export const shut = (p: Patch, l: V2[], w = 0.006) => (FINE.on ? p.region({ poly: ribbon(l, w * 0.9), mat: VM.gap, inset: 0.009, wall: p.seam ?? VM.gap }) : p.region({ poly: ribbon(l, w), mat: p.seam ?? VM.gap }));
/** The same where part of the line runs along the edge between two patches or across it (`close`): a sunken gap would be open to the inside there, so it stays flat. */
function shutBy(p: Patch, l: V2[], close: (q: V2) => boolean, /** keeps it on this side of the edge */ keep = (q: V2): V2 => q): void {
  if (!FINE.on) { shut(p, l); return; }
  let run: V2[] = [keep(l[0]!)], flat = close(l[0]!); const end = (): void => { if (run.length > 1) { if (flat) p.region({ poly: ribbon(run, 0.0054), mat: VM.gap }); else shut(p, run); } };
  for (let i = 0; i + 1 < l.length; i++) { const a = l[i]!, c = l[i + 1]!, n = Math.max(1, Math.ceil(Math.hypot(c[0] - a[0], c[1] - a[1]) / 0.006)); for (let k = 1; k <= n; k++) { const q: V2 = [mix(a[0], c[0], k / n), mix(a[1], c[1], k / n)], was = flat; if (close(q) !== was) { run.push(keep(q)); end(); run = [keep(q)]; flat = !was; } else if (k === n || (flat && k % 3 === 0)) run.push(keep(q)); } }
  end();
}

/** Side-view line resampled so that it owns a vertex wherever it crosses a body line; otherwise shading kinks at the gap. */
export function keyed(b: Body, l: V2[], fr = ROWS): V2[] {
  const { d, cs } = b, ck = 1.4 * (d.creaseSoft ?? 0.014), out: V2[] = [l[0]!];
  const rows: ((z: number) => number)[] = [
    (z) => cs.beltY(z) + 0.008, (z) => cs.beltY(z) - 0.035, (z) => cs.creaseY(z) + ck, (z) => cs.creaseY(z) - ck,
    ...fr.map((f) => (z: number) => mix(d.sill, cs.creaseY(z), f)),
  ];
  for (let i = 0; i + 1 < l.length; i++) {
    const a = l[i]!, c = l[i + 1]!, cut: number[] = [];
    for (const r of rows) {
      const f0 = a[1] - r(a[0]), f1 = c[1] - r(c[0]);
      if (f0 * f1 < 0) { const t = f0 / (f0 - f1), L = Math.hypot(c[0] - a[0], c[1] - a[1]); if (t * L > 0.012 && (1 - t) * L > 0.012) cut.push(t); }
    }
    cut.sort((x, y) => x - y).forEach((t, k) => { if (!k || t - cut[k - 1]! > 0.02) out.push([mix(a[0], c[0], t), mix(a[1], c[1], t)]); });
    out.push(c);
  }
  return out;
}

/** Closed shut-line around a panel such as a fuel door. */
export const flap = (b: Body, p: Patch, z: number, y: number, w: number, h: number, mat: number, r = 0.03) => {
  const q = rounded([[z - w / 2, y - h / 2], [z + w / 2, y - h / 2], [z + w / 2, y + h / 2], [z - w / 2, y + h / 2]], r, 0.025);
  if (FINE.on) { // sunk a little at its front edge, where a finger pushes it
    p.region({ poly: b.side(q), mat: VM.gap, inset: 0.008, wall: p.seam ?? VM.gap }).region({ poly: b.side(inset(q, 0.0036)), mat }); return;
  }
  p.region({ poly: b.side(q), mat: p.seam ?? VM.gap }).region({ poly: b.side(inset(q, 0.004)), mat });
};

/** Keep the part of a polygon on the positive side of a line through `a` with normal `n`. */
export function clip(poly: V2[], a: V2, n: V2): V2[] {
  const out: V2[] = [], f = (p: V2) => (p[0] - a[0]) * n[0] + (p[1] - a[1]) * n[1];
  poly.forEach((p, i) => {
    const q = poly[(i + 1) % poly.length]!, d0 = f(p), d1 = f(q);
    if (d0 >= 0) out.push(p);
    if (d0 >= 0 !== d1 >= 0) { const t = d0 / (d0 - d1); out.push([mix(p[0], q[0], t), mix(p[1], q[1], t)]); }
  });
  return out;
}

/** Hood or boot lid: seam over the nose/tail (x, y) from the centreline to the crest, then in plan (x, z) away from it. */
export interface Lid { face: V2[]; top: V2[] }
export interface Look {
  def: CarDef;
  /** Lower edge ahead of the front and behind the rear axle (sill between them), or free: height over z with its corner points. */
  low: { chin: number; tail: number; at?: (z: number) => number; keys?: number[] };
  paint: { body: number; hood?: number; trunk?: number };
  /** Axles whose arches are cut into this shell. */ arches?: ('F' | 'R')[];
  /** Side windows. `rear` runs from the belt up: (z, fraction of the way to the roof rail). Pillars: [z at belt, width, lean dz/dy]. */
  window?: { frame: number; low?: number; front?: number; rear: V2[]; pillars: [number, number, number][]; trim: number; trimW?: number };
  /** Shut-lines in side view (z, y). */ doors?: V2[][];
  hood?: Lid; trunk?: Lid;
  /** Windscreen lying in the top patch (raked screens). */
  screen?: { /** plan-view width of the A-pillar */ pillar: number; z0: number; z1: number; cowl: number; frit?: number };
  backlight?: { pillar: number; z0: number; z1: number; frit?: number };
  ditch?: boolean;
  /** Seam between door frames and roof rail, metres above the glass outline. */ frameSeam?: number;
  /** Extra regions on nose / flank / tail of one side (+1 right, -1 left) and on the upper surfaces. */
  belt?(b: Body, p: Patch, side: Side): void;
  over?(b: Body, p: Patch, side: Side): void;
  /** Row heights for the interior mesh, as fractions sill → crease. */ rows?: number[];
  /** Column pitch on the flanks, on the top and across nose and tail (near level). */ pitch?: number; pitchTop?: number; ends?: number;
  /** Fewer rows low on the doors: for cars whose doors open, which cost enough already (not at the finest level). */ spare?: boolean;
  /** Row spacing above the crease outside the glasshouse. */ upper?: number; /** The same at mid range; large where the flank is flat. */ upperMid?: number;
  /** Skip the belly (when another shell provides it), or the crease lines on slab-sided bodies. */ noFloor?: boolean; plain?: boolean;
  /** Open ends cut square at these z, for coupled sections. */ cut?: { F?: number; R?: number };
  /** Longest unbroken stretch along the lower and the roof edge (near level). */ span?: number;
  /** Rounded arch return in body colour. */ lip?: number;
  /** Guide rows parallel to the roof seam (all round, or between z0 and z1), metres inboard and below it: clean strips round long edges. */
  rim?: { z0?: number; z1?: number; in: number[]; down: number[] }; // z1 past the tail: the rows run on round it
  /** Guide columns at upright corners: distances from the ends of the body along the flank and from the flank along nose and tail. */
  posts?: { z: number[]; x: number[]; at: ('F' | 'R')[] };
}

/** The bodies that were built last, the newest first, and how they were stretched afterwards: for whoever has to know where their panels are (src/damage/parts.ts). */ export const built: { look: Look; bent?: (p: V3) => V3 }[] = [];
export function buildBody(k: Look, lod: number, g: Geo): Body {
  built.unshift({ look: k }); built.length = Math.min(built.length, 2);
  const b = new Body(shellOf(k.def), lod, k.low, k.span, k.paint.body, k.paint.trunk, k.cut);
  for (const side of [1, -1] as const) {
    const h = new Geo();
    belt(k, b, h, side);
    over(k, b, h, side);
    if (FINE.on) lining(b, h);
    for (const f of b.late.splice(0)) f(h);
    g.append(h, side > 0 ? undefined : MX);
  }
  if (lod < 2 && !k.noFloor) floor(k, b, g);
  return b;
}
/** Something dark just below the edge where sides and top meet (finest level): the hair of daylight between two patches would show from close by. */
function lining(b: Body, g: Geo): void {
  g.use(VM.gap); let last: [number, number] | null = null; const pts = b.crest, step = 0.05; let far = step;
  for (let i = 0; i + 1 < pts.length; i++) {
    const p = pts[i]!.p, q = pts[i + 1]!.p, d = v3.sub(q, p), l = v3.len(d); if (l < 1e-5) continue; far += l; if (far < step && i + 2 < pts.length) continue; far = 0;
    const n = b.s.belt(pts[i]!.u, b.crestU(pts[i]!.u) - 0.001).n, side = v3.norm(v3.cross(n, d)), at = v3.add(p, v3.scale(n, -0.0055)), now: [number, number] = [g.v(v3.add(at, v3.scale(side, 0.008)), n), g.v(v3.add(at, v3.scale(side, -0.008)), n)];
    if (last) { turned(g, last[0], now[0], now[1]); turned(g, last[0], now[1], last[1]); } last = now;
  }
}
export const MX = m4.scale(-1, 1, 1);
/** Bend finished geometry through a smooth map; normals follow the local stretch along each axis. */
export function warp(g: Geo, f: (p: V3) => V3): Geo {
  const h = 1e-3; if (built[0]) built[0].bent = f;
  for (let i = 0; i < g.pos.length; i += 3) {
    const p: V3 = [g.pos[i]!, g.pos[i + 1]!, g.pos[i + 2]!], q = f(p), n: V3 = [0, 0, 0];
    for (let k = 0; k < 3; k++) { const e = [...p] as V3; e[k]! += h; n[k] = (g.nrm[i + k]! * h) / Math.max(1e-6, f(e)[k]! - q[k]!); g.pos[i + k] = q[k]!; }
    const u = v3.norm(n);
    for (let k = 0; k < 3; k++) g.nrm[i + k] = u[k]!;
  }
  return g;
}
/** Build fittings once per side in right-hand coordinates. */
export function pair(g: Geo, f: (g: Geo, side: Side) => void): void {
  for (const s of [1, -1] as const) { const t = new Geo(); f(t, s); g.append(t, s > 0 ? undefined : MX); }
}

/** Arch outline in side view, front-bottom → over the top → rear-bottom. */
export function arch(b: Body, za: number, grow: number, n: number, y0: number, y1: number): V2[] {
  const R = b.d.archR + grow, y = b.cs.archY, a0 = Math.PI - Math.asin((y0 - y) / R), a1 = Math.asin((y1 - y) / R);
  return Array.from({ length: n + 1 }, (_, i) => { const a = mix(a0, a1, i / n); return [za + Math.cos(a) * R, y + Math.sin(a) * R] as V2; });
}
const axles = (k: Look): { z: number; y0: number; y1: number }[] => (k.arches ?? ['F', 'R']).map((a) => (a === 'F' ? { z: k.def.zF, y0: k.low.chin, y1: k.def.sill } : { z: k.def.zR, y0: k.def.sill, y1: k.low.tail }));
/** x of the inner wall of the wheel wells. */
const wellX = (d: CarDef) => d.track - d.tyreW / 2 - 0.09;

function belt(k: Look, b: Body, g: Geo, side: Side): void {
  const { s, d, lod } = b, near = lod === 0, far = lod === 2, na = near ? (FINE.on ? 28 : 16) : 10;
  const uz = (z: number) => s.u2 + z - s.d.fan.zf;
  // lower outline with arches cut in
  const edge: EdgePt[] = [], arches: { z: number; hits: Hit[] }[] = [], fine = [finer(0.14), 0.34, 0.9][lod]!, step = Math.max(fine, (k.span ?? 0) * [0.7, 1.2, 6][lod]!);
  // Far away the side is flat between sill and seam. Give the sill the full width found a little higher up, or the body
  // tapers away from the wheels.
  const foot = (u: number): EdgePt => { const y = b.low(u); if (!far || k.plain) return { q: [u, y] }; const h = s.belt(u, y + 0.17); return { q: [u, y], hit: { p: [h.p[0], y, h.p[2]], n: h.n } }; };
  // long steps are fine along straight flanks, never round the ends
  const run = (u0: number, u1: number, close: boolean) => {
    const square = far && k.plain && !b.uA; // boxes: corners of sill and roof edge line up
    const stops = square ? [u0, ...[...b.crest.map((h) => h.u), ...(k.low.keys ?? []).map(uz)].sort((x, y) => x - y).filter((u, i, a) => u > u0 + 0.05 && u < u1 - 0.05 && u - (a[i - 1] ?? -9) > 0.02), u1] : [u0, ...[...(k.low.keys ?? []).map(uz), ...(near ? [] : far ? [(s.u1 + s.u2) / 2] : [s.u1, (s.u1 + s.u2) / 2]), s.u2, s.u3, ...(near ? [] : far ? [(s.u3 + s.u4) / 2] : [(s.u3 + s.u4) / 2, s.u4])].sort((x, y) => x - y).filter((u) => (k.span || far) && u > u0 + 0.05 && u < u1 - 0.05), u1];
    for (let j = 0; j + 1 < stops.length; j++) {
      const a = stops[j]!, c = stops[j + 1]!, m = (a + c) / 2, n = Math.max(1, Math.ceil((c - a) / (far ? 4 : k.span && m > s.u2 && m < s.u3 ? step : fine)));
      for (let i = 0; i < n; i++) { edge.push(foot(mix(a, c, i / n))); }
    }
    if (close) edge.push(foot(u1));
  };
  let from = b.uA;
  if (!far)
    for (const ax of axles(k)) {
      const a = arch(b, ax.z, 0, na, ax.y0, ax.y1).map(([z, y]) => [uz(z), y] as V2);
      const hits = a.map((q) => {
        const h = s.belt(q[0], q[1]), c: V3 = v3.norm([0, b.cs.archY - h.p[1], ax.z - h.p[2]]);
        return near ? { p: h.p, n: v3.norm(v3.add(h.n, v3.scale(c, 0.9))) } : h; // rolled lip
      });
      arches.push({ z: ax.z, hits });
      run(from, a[0]![0], false);
      a.forEach((q, i) => { if (i < na) edge.push({ q, hit: hits[i]! }); });
      from = a[na]![0];
      edge.push({ q: a[na]!, hit: hits[na]! });
      from += 1e-9;
    }
  const n0 = edge.length;
  run(from, b.uB, true);
  if (n0) edge.splice(n0, 1);
  const cr = b.crest, vert = (u: number, y0: number, y1: number) => { const n = Math.max(1, Math.round(Math.abs(y1 - y0) / [k.ends ?? 0.09, 0.24, k.ends ? 1.2 : 0.6][lod]!)); for (let i = 1; i < n; i++) edge.push({ q: [u, mix(y0, y1, i / n)] }); };
  // mid level: the centreline takes the rows of the columns next to it, otherwise it stands out as a ridge
  const rows = near ? k.rows ?? ROWS : k.plain ? [0.5] : [0.12, 0.5, 0.93];
  const ends = (u: number) => { const r = s.ray(u), z = r.o[1] + r.d[1] * 0.5, y0 = b.low(u), yt = b.crestU(u), yc = Math.min(b.cs.creaseY(z), yt - 0.03), l = rows.map((f) => mix(y0, yc, f)); if (yt - yc > 0.08) for (let y = yt - 0.05; y > yc; y -= 0.4) l.push(y); return l.sort((x, y) => x - y); };
  const even = lod === 1 && !k.plain;
  if (even && b.uB === s.uEnd) for (const y of ends(b.uB)) edge.push({ q: [b.uB, y] }); else vert(b.uB, b.low(b.uB), cr[cr.length - 1]!.p[1]);
  for (let i = cr.length - 1; i >= 0; i--) edge.push({ q: [cr[i]!.u, cr[i]!.p[1]], hit: cr[i]! });
  if (even && !b.uA) for (const y of ends(0).reverse()) edge.push({ q: [0, y] }); else vert(b.uA, cr[0]!.p[1], b.low(b.uA));

  const p = new Patch((u, y) => s.belt(u, y), edge); if (k.paint.body === VM.paint) p.seam = VM.seam;
  const w = k.window, zw0 = w ? d.screen.a[0] : 1e9, zw1 = w ? w.rear[0]![0] : -1e9;
  // free points: columns denser round the corners, rows following the body lines
  const cols: number[] = [], zl = axles(k), low = d.swage && !far && !k.plain ? ledges(b, near, !!k.spare && !FINE.on) : [], s0 = (zl[0]?.z ?? d.zF) + d.archR + (near ? 0.04 : 0.06), s1 = (zl[zl.length - 1]?.z ?? d.zR) - d.archR - (near ? 0.04 : 0.06);
  if (!far) {
    const add = (a: number, z: number, n: number) => { for (let i = 0; i < n; i++) cols.push(mix(a, z, (i + 0.5) / n)); }, m = near ? (FINE.on ? 11 : 7) : 3;
    const flat = Math.max(1, Math.round(s.u1 / (near ? finer(k.ends ?? 0.12) : 0.26)));
    const c0 = Math.max(b.uA, s.u2), c1 = Math.min(b.uB, s.u3);
    if (!b.uA) { add(0, s.u1, flat); add(s.u1, s.u2, m); }
    cols.push(...along(cr.map((h) => h.u), c0, c1, near ? finer(k.pitch ?? 0.2) : Math.max(k.spare ? 0.5 : 0.4, k.pitch ?? 0)));
    if (b.uB === s.uEnd) { add(s.u3, s.u4, m); add(s.u4, s.uEnd, flat); }
    b.cols = cols; const fill: V2[] = [];
    for (const u of cols) {
      const r = s.ray(u), z = r.o[1] + r.d[1] * 0.5, y0 = b.low(u), yt = b.crestU(u), yc = Math.min(b.cs.creaseY(z), yt - 0.03), yb = b.cs.beltY(z);
      // (along a character line the rows are lines of their own, further down)
      const from = low.length && z > s0 && z < s1 ? low[low.length - 1]!(z) : 0, to = yc - 0.3 * (d.undercut?.[1] ?? 0.1); if (from) for (const f of near ? [0.5] : []) fill.push([u, mix(from, to, f)]); else for (const f of rows) fill.push([u, mix(y0, yc, f)]);
      if (z > zw0 && z < zw1) { for (let y = yb + 0.05; y < yt - 0.03; y += near ? 0.12 : 0.3) fill.push([u, y]); if (!near) fill.push([u, yb - 0.03]); }
      else if (near) for (let y = yc + 0.05; y < yt - 0.02; y += k.upper ?? 0.055) fill.push([u, y]);
      else if (yt - yc > 0.08) for (let y = yt - 0.05; y > yc; y -= k.upperMid ?? 0.4) fill.push([u, y]);
    }
    p.fill(fill, near ? finer(0.032, 0.75) : 0.09);
  }
  // second ring round the arches: keeps the rolled lip shading narrow
  if (near) for (const a of axles(k)) p.line(arch(b, a.z, k.lip ?? 0.016, na, a.y0 + 0.002, a.y1 + 0.002).map(([z, y]) => [uz(z), y]));
  if (!far && k.rim) for (const o of near ? k.rim.down : k.plain ? [] : k.rim.down.slice(-1)) p.line(rim(k, b).map((h) => [h.u, h.p[1] - o]));
  if (k.posts && (near || (!far && !k.plain))) {
    const q = k.posts, ys = (y0: number, y1: number) => [0, 0.33, 0.66, 1].map((t) => mix(y0, y1, t));
    for (const e of q.at) {
      const R = e === 'R', ym = 0.5 * (b.low(R ? b.uB : 0) + b.crestU(R ? b.uB : 0)), end = b.s.face(0.3, ym, R).p[2], w = b.s.flank(end + (R ? -0.6 : 0.6), ym).p[0];
      const col = (u: (y: number) => number) => { const y0 = b.low(u(ym)) + 0.02, y1 = b.crestU(u(ym)) - 0.13; p.line(ys(y0, y1).map((y) => [u(y), y])); };
      for (const z of q.z) col((y) => s.uz(end + (R ? -z : z), y));
      for (const x of q.x) col((y) => s.ux(w - x, y, R));
    }
  }
  /** Rows along the lower character line, in step with the columns of the free points: clean strips, or the hollow of the doors would come out blotchy. */
  const ledge = (): void => { const zs = [s0, ...cols.map((u) => u - s.u2 + s.d.fan.zf).filter((z) => z > s0 + 0.05 && z < s1 - 0.05), s1]; for (const o of low) p.line(zs.map((z) => [uz(z), o(z)] as V2)); };
  const zA = axles(k)[0]?.z ?? d.zF, zB = axles(k)[axles(k).length - 1]?.z ?? d.zR;
  if (near && !k.plain) {
    // crease and window-sill rows are forced edges: they keep the highlight crisp
    const ck = d.creaseSoft ?? 0.014, z0 = Math.max(s.d.fan.zf - 0.1, zA - d.archR - 0.28), z1 = Math.min(s.d.fan.zr + 0.1, zB + d.archR + 0.35), nc = Math.round((z1 - z0) / finer(0.18));
    if (d.undercut) { const zs = [z0, ...cols.map((u) => u - s.u2 + s.d.fan.zf).filter((z) => z > z0 + 0.05 && z < z1 - 0.05 && z > s.d.fan.zf && z < s.d.fan.zr), z1]; for (const o of [...(k.spare && !FINE.on ? [] : [-0.3 * d.undercut[1]]), -1.4 * ck, 1.4 * ck]) p.line(zs.map((z) => [s.uz(z, 0.7), b.cs.creaseY(z) + o] as V2)); } else for (const o of [-1.4 * ck, 1.4 * ck]) p.line(Array.from({ length: nc + 1 }, (_, i) => { const z = mix(z0, z1, i / nc); return [s.uz(z, 0.7), b.cs.creaseY(z) + o] as V2; }));
    // the flank curves under just above the sill: even rows between the wheels keep the reflection in that bend straight
    const ns = Math.round((s1 - s0) / finer(0.15));
    if (low.length) ledge(); else if (ns > 2) for (const o of [0.06, 0.115, 0.165]) p.line(Array.from({ length: ns + 1 }, (_, i) => [uz(mix(s0, s1, i / ns)), d.sill + o] as V2));
    if (w) {
      const w0 = daylight(k, b)[0]![0] - 0.06, w1 = Math.min(zw1 + 0.12, s.d.fan.zr), nw = Math.max(2, Math.round((w1 - w0) / finer(0.17)));
      p.line(Array.from({ length: nw + 1 }, (_, i) => { const z = mix(w0, w1, i / nw); return [uz(z), b.cs.beltY(z) - 0.035] as V2; }));
    }
    for (const l of k.doors ?? []) shut(p, b.side(keyed(b, l, k.rows)));
    if (w && k.frameSeam) { const l = daylight(k, b), i = l.findIndex((q) => q[0] === w.rear[w.rear.length - 1]![0]); shut(p, b.side(l.slice(i).map(([z, y]) => [z, y + k.frameSeam!] as V2)), 0.0045); }
  } else if (lod === 1 && !k.plain) { if (low.length) ledge(); p.line(Array.from({ length: 9 }, (_, i) => { const z = mix(Math.max(s.d.fan.zf, zA - d.archR), Math.min(s.d.fan.zr, zB + d.archR), i / 8); return [uz(z), b.cs.creaseY(z)] as V2; })); }
  if (k.hood && !far) seam(k, b, p, k.hood.face, false, k.paint.hood);
  if (k.trunk) seam(k, b, p, k.trunk.face, true, k.paint.trunk);
  if (w) glasshouse(k, b, p, side);
  k.belt?.(b, p, side);
  p.build(g, k.paint.body, near ? finer(TOL[0]!) : TOL[lod], near ? finer(BEND[0]!) : BEND[lod]);

  // arch return flange, well liner, inner wall
  const xi = wellX(d);
  for (const { z: za, hits } of arches) {
    const ya = b.cs.archY, P = hits.map((h) => h.p);
    for (let i = 0; i + 1 < P.length; i++) {
      const p0 = P[i]!, p1 = P[i + 1]!, n = (q: V3): V3 => v3.norm([0, ya - q[1], za - q[2]]), dn = (q: V3, x: number): V3 => [x, q[1], q[2]];
      const strip = (x0: (q: V3) => number, x1: (q: V3) => number, m: number) => { g.use(m); const i0 = g.v(dn(p0, x0(p0)), n(p0)), i1 = g.v(dn(p1, x0(p1)), n(p1)), i2 = g.v(dn(p1, x1(p1)), n(p1)), i3 = g.v(dn(p0, x1(p0)), n(p0)); g.tri(i0, i1, i2).tri(i0, i2, i3); };
      if (near) strip((q) => q[0], (q) => q[0] - 0.022, k.paint.body);
      strip((q) => q[0] - (near ? 0.022 : 0), () => xi, VM.gap);
      g.use(VM.gap);
      const c = g.v([xi, d.sill, za], [1, 0, 0]);
      g.tri(c, g.v(dn(p0, xi), [1, 0, 0]), g.v(dn(p1, xi), [1, 0, 0]));
    }
  }
}

/** Panel gap crossing the nose or tail up to the crest; optionally recolours the lid above it. */
function seam(k: Look, b: Body, p: Patch, l0: V2[], rear: boolean, mat?: number): void {
  const l = b.lod === 2 ? [l0[0]!, l0[l0.length >> 1]!, l0[l0.length - 1]!] : l0, x = l[l.length - 1]![0], c = b.crestAt(x, rear), pts = [...(rear ? b.rear(l.slice(0, -1)) : b.front(l.slice(0, -1))), [c.u, c.p[1]] as V2];
  if (mat !== undefined && mat !== k.paint.body) {
    const s = rear ? b.s.uEnd + 0.06 : -0.06;
    p.region({ poly: [[s, pts[0]![1]], ...pts, [c.u, c.p[1] + 0.2], [s, c.p[1] + 0.2]], mat });
  }
  if (!b.lod) { const a = pts[0]!, z = pts[pts.length - 1]!, y = pts[pts.length - 2]!; shutBy(p, [[a[0] + (rear ? 0.02 : -0.02), a[1]], ...pts, [z[0] + (z[0] - y[0]) * 0.1, z[1] + (z[1] - y[1]) * 0.1 + 0.004]], ([u, h]) => h > b.crestU(u) - 0.02, ([u, h]) => [u, Math.min(h, b.crestU(u) - 0.0032)]); }
}

/** Side-window outline in side view: front corner, sill, rear corner(s), roof line back to the front. */
export function daylight(k: Look, b: Body): V2[] {
  const w = k.window!, lo = w.low ?? 0.008, B = (z: number) => b.cs.beltY(z) + lo, C = (z: number) => b.crestY(z) - w.frame;
  let z0 = b.d.screen.a[0] - 0.1; // front corner: where the pillar line meets the belt
  while (C(z0) < B(z0) + 0.022 && z0 < 0.5) z0 += 0.005;
  if (w.front !== undefined) z0 = Math.max(z0, w.front);
  const r0 = w.rear[0]!, r1 = w.rear[w.rear.length - 1]!, back = w.rear.map(([z, t]) => [z, mix(B(z), C(z), t)] as V2);
  const out: V2[] = [[z0, B(z0)]], n0 = Math.max(1, Math.round((r0[0] - z0) / [0.17, 0.45, 9][b.lod]!)), n1 = Math.max(1, Math.round((r1[0] - z0) / [0.13, 0.32, 0.9][b.lod]!));
  for (let i = 1; i < n0; i++) { const z = mix(z0, r0[0], i / n0); out.push([z, B(z)]); }
  out.push(...(b.lod === 2 ? [back[0]!, back[back.length - 1]!] : back));
  for (let i = n1 - 1; i >= 1; i--) { const z = mix(z0, r1[0], i / n1); out.push([z, C(z)]); }
  if (C(z0) > B(z0) + 0.004) out.push([z0, C(z0)]);
  return out;
}

function glasshouse(k: Look, b: Body, p: Patch, side: Side): void {
  const w = k.window!, near = b.lod === 0, raw = daylight(k, b), z0 = w.rear[0]![0];
  const put = (l: V2[], mat: number) => p.region({ poly: b.side(l), mat, ...(FINE.on ? (mat === VM.glass ? { inset: 0.0045, wall: VM.gap } : mat === w.trim ? { inset: -0.0022, wall: w.trim } : {}) : {}) });
  if (b.lod === 2) { put(raw, VM.glass); return; }
  const n0 = raw.findIndex((q) => q[0] === z0), r = raw.map((_, i) => (i >= n0 && i < n0 + w.rear.length ? 0.035 : 0)), out = near ? rounded(raw, r, 0.03) : raw, tw = w.trimW ?? 0.011;
  if (near) { put(out, w.trim); put(inset(out, tw), VM.gloss); } else put(out, VM.gloss);
  let rest = near ? inset(out, tw + 0.013) : inset(out, 0.02);
  for (const [z, wd, lean] of w.pillars) {
    if (!near && wd < 0.05) continue;
    const y = b.cs.beltY(z), pane = clip(rest, [z - wd / 2, y], [-1, lean]);
    if (pane.length > 2) put(pane, VM.glass);
    rest = clip(rest, [z + wd / 2, y], [1, -lean]);
  }
  if (rest.length > 2) put(rest, VM.glass);
}

function over(k: Look, b: Body, g: Geo, side: Side): void {
  const { s, d, lod } = b, near = lod === 0, cr = b.crest, za = cr[0]!.p[2], zb = cr[cr.length - 1]!.p[2];
  const edge: EdgePt[] = cr.map((h) => ({ q: [h.p[0], h.p[2]], hit: h }));
  // centreline, thinned like the crest
  const mid: CrestPt[] = Array.from({ length: 90 }, (_, i) => { const z = mix(zb, za, i / 89); return { ...s.over(0, z), u: z }; });
  const across = (z: number, from: number, to: number) => { const n = [6, 4, 2][lod]!; for (let i = 0; i <= n; i++) { const t = i / n, x = mix(from, to, from > to ? t * t : 1 - (1 - t) * (1 - t)); if (Math.abs(x - from) > 1e-6 || !from) if (Math.abs(x - to) > 1e-6 || !to) edge.push({ q: [x, z], hit: s.over(x, z) }); } };
  if (b.cut.R !== undefined) across(b.cut.R, cr[cr.length - 1]!.p[0], 0);
  simplify(mid, [finer(0.0018), 0.006, d.len > 5.5 ? 0.03 : 0.024][lod]!, [finer(k.span ?? 0.26), k.span ?? 0.55, 6][lod]!).slice(1, -1).forEach((h) => edge.push({ q: [0, h.p[2]] })); // (no `hit`: what crosses the centreline then lies on the sheet itself and not on the chord between two of these, which left a notch in the middle of every steep rear window)
  if (b.cut.F !== undefined) across(b.cut.F, 0, cr[0]!.p[0]);
  const p = new Patch((x, z) => s.over(x, z), edge), fill: V2[] = [], pitch = near ? finer(k.pitchTop ?? 0.18) : Math.max(0.4, k.span ?? 0); if (k.paint.body === VM.paint) p.seam = VM.seam;
  const cols = lod < 2 ? along(cr.map((h) => h.p[2]), za + 0.05, zb - 0.05, pitch) : [];
  for (const z of cols) { const w = b.crestX(z); for (const f of near ? (k.rim ? [0.3, 0.6] : [0.27, 0.54, 0.8, 0.93]) : [0.5]) fill.push([w * f, z]); }
  p.fill(fill, near ? finer(0.045, 0.75) : 0.12);
  if (lod < 2 && k.rim) for (const o of near ? k.rim.in : k.rim.in.slice(-1)) p.line(rim(k, b).map((h) => { const l = Math.hypot(h.n[0], h.n[2]) || 1; return [Math.max(0, h.p[0] - (h.n[0] / l) * o), h.p[2] - (h.n[2] / l) * o]; }));

  const sc = k.screen, bow = d.screen.bow, E = -0.08, st = [0.13, 0.35, 9][lod]!;
  const pane = (z0: number, z1: number, pillar: number, bw: number, frit: number) => {
    // outline: base arc, up the pillar, header arc
    const base = (x: number) => z0 + bw * x * x, head = (x: number) => z1 + bw * x * x * 0.8, edgeX = (z: number) => b.crestX(z) - pillar;
    let zs = z0, zt = z1;
    for (let i = 0; i < 12; i++) { zs = base(edgeX(zs)); zt = head(edgeX(zt)); }
    const xs = edgeX(zs), xt = edgeX(zt), o: V2[] = [[E, base(0)]], m = [5, 2, 1][lod]!, h = Math.max(1, Math.round(Math.abs(zt - zs) / st));
    for (let i = 1; i <= m; i++) o.push([(xs * i) / m, base((xs * i) / m)]);
    const c0 = o.length - 1;
    for (let i = 1; i <= h; i++) { const z = mix(zs, zt, i / h); o.push([edgeX(z), z]); }
    const c1 = o.length - 1;
    for (let i = m - 1; i >= 1; i--) o.push([(xt * i) / m, head((xt * i) / m)]);
    o.push([E, head(0)]);
    const poly = rounded(o, o.map((_, i) => (near && (i === c0 || i === c1) ? 0.05 : 0)), 0.03);
    if (near && FINE.on) p.region({ poly: inset(poly, -0.005).map(([x, z]) => [Math.min(x, b.crestX(z) - 0.012), z] as V2), mat: VM.gap, inset: 0.003, wall: VM.gap });
    if (lod < 2) p.region({ poly, mat: VM.gloss });
    p.region({ poly: lod === 2 ? poly : inset(poly, frit).map(([x, z]) => [x < 0.02 ? E : x, z] as V2), mat: VM.glass });
    return zt;
  };
  const cowlZ = (x: number) => (sc ? sc.z0 - sc.cowl + bow * x * x : 0);
  if (sc && sc.cowl > 0 && lod < 2) {
    const n = near ? 5 : 2, o: V2[] = [], xc = b.crestX(sc.z0) - 0.05;
    for (let i = 0; i <= n; i++) { const x = mix(E, xc, i / n); o.push([x, cowlZ(Math.max(0, x))]); }
    for (let i = n; i >= 0; i--) { const x = mix(E, xc - 0.01, i / n); o.push([x, sc.z0 + 0.05 + bow * x * x]); }
    p.region({ poly: o, mat: VM.trim });
  }
  const lid = (l0: Lid, rear: boolean, mat?: number) => {
    const l = lod === 2 ? { face: l0.face, top: [l0.top[l0.top.length - 1]!] } : l0, c = b.crestAt(l.face[l.face.length - 1]![0], rear), zc = rear ? zb + 0.2 : za - 0.2, q = l.top[l.top.length - 1]!;
    if (mat !== undefined && mat !== k.paint.body) {
      const e: V2[] = Array.from({ length: lod === 2 ? 2 : 6 }, (_, i) => { const x = mix(q[0], E, i / (lod === 2 ? 1 : 5)); return [x, rear ? q[1] : cowlZ(Math.max(0, x))]; });
      p.region({ poly: [[E, zc], [c.p[0], zc], [c.p[0], c.p[2]], ...l.top, ...e], mat });
    }
    if (near) shutBy(p, [[c.p[0], c.p[2] + (rear ? 0.004 : -0.004)], ...l.top], ([x, z]) => x > b.crestX(z) - 0.02 || Math.hypot(x - c.p[0], z - c.p[2]) < 0.025);
  };
  if (k.hood) lid(k.hood, false, k.paint.hood);
  if (k.trunk) lid(k.trunk, true, k.paint.trunk);
  const f = sc ? pane(sc.z0, sc.z1, sc.pillar, bow, near ? sc.frit ?? 0.032 : 0.03) : za, bl = k.backlight;
  const r = bl ? pane(bl.z1, bl.z0, bl.pillar, -(d.back?.bow ?? 0.2), near ? bl.frit ?? 0.03 : 0.03) : undefined;
  // the roof panel in clean strips along the car: left to themselves the triangles reach from its edge far across, and the crown shows them in every reflection
  if (near && !k.rim) for (const q of [0.54, 0.8]) p.line(cols.filter((z) => z > f + 0.04 && z < (r ?? zb - 0.12) - 0.04).map((z) => [b.crestX(z) * q, z] as V2));
  if (k.ditch && near) {
    let z1 = r !== undefined ? r - 0.02 : zb - 0.03; const n = 9; while (r === undefined && z1 > 0.5 && b.crestX(z1 - 0.04) - b.crestX(z1) > 0.011) z1 -= 0.02; // (where the edge of the roof turns inwards, the joint ends)
    p.region({ poly: ribbon(Array.from({ length: n + 1 }, (_, i) => { const z = mix(f + 0.02, z1, i / n); return [b.crestX(z) - (sc?.pillar ?? 0.06) * 0.86, z] as V2; }), 0.012), mat: VM.trim });
  }
  k.over?.(b, p, side);
  p.build(g, k.paint.body, near ? finer(TOL[0]!) : TOL[lod], near ? finer(BEND[0]!) : BEND[lod]);
}

/** Dark wall closing a square-cut end between the skin and an inner opening; dir = way it faces along z. It takes the same rows as the skin, or daylight shows along the edge. */
export function endFrame(b: Body, g: Geo, z: number, dir: Side, mat: number): void {
  const u = b.s.uz(z), y0 = b.low(u), yc = b.s.crest(u).p[1], xc = b.crestX(z), n = Math.max(1, Math.round((yc - y0) / [0.2, 0.24, 0.6][b.lod]!)), m = [6, 4, 2][b.lod]!, P: V3[] = [];
  for (let i = 0; i <= n; i++) P.push(b.s.belt(u, mix(y0, yc, i / n)).p);
  for (let i = 1; i <= m; i++) P.push(b.s.over(xc * (1 - (i / m) ** 2), z).p);
  g.use(mat);
  const depth = b.lod === 2 ? 0.3 : 0.2, mid = (P[0]![1] + P[P.length - 1]![1]) / 2, hx = Math.max(...P.map((p) => p[0])), hy = P[P.length - 1]![1] - mid, q = P.map((p): V3 => [p[0] * (1 - depth / hx), mid + (p[1] - mid) * (1 - depth / hy), z]);
  for (const s of [1, -1]) {
    const m = (p: V3): V3 => [p[0] * s, p[1], z];
    for (let i = 0; i + 1 < P.length; i++) { const a = m(P[i]!), c = m(P[i + 1]!), e = m(q[i + 1]!), f = m(q[i]!); if (s * dir > 0) g.quad(a, c, e, f); else g.quad(a, f, e, c); }
  }
}

/** Flat dark belly with notches for the wheels. */
function floor(k: Look, b: Body, g: Geo): void {
  const { s, d } = b, xi = wellX(d), R: V2[] = [], n = b.lod ? 5 : 9, uz = (z: number) => s.u2 + z - s.d.fan.zf;
  const at = (u: number): V2 => { const h = s.belt(u, b.low(u)); return [Math.max(0, h.p[0] - 0.006), h.p[2]]; };
  let from = 0;
  const run = (u0: number, u1: number, m: number) => { for (let i = 0; i <= m; i++) R.push(at(mix(u0, u1, i / m))); };
  from = b.uA;
  axles(k).forEach((a, i) => {
    const e = arch(b, a.z, 0, 1, a.y0, a.y1), z0 = e[0]![0], z1 = e[1]![0];
    run(from, uz(z0) - 1e-4, i ? 2 : n);
    R.push([xi, z0], [xi, z1]);
    from = uz(z1) + 1e-4;
  });
  run(from, b.uB, n);
  if (b.uA) R.unshift([0, b.cut.F!]); else R[0]![0] = 0;
  if (b.uB < s.uEnd) R.push([0, b.cut.R!]); else R[R.length - 1]![0] = 0;
  const ring = [...R, ...R.slice(1, -1).reverse().map(([x, z]) => [-x, z] as V2)].flat();
  const ax = axles(k), y = (_: number, z: number) => (ax.length && ax[0]!.z === d.zF && z < d.zF ? k.low.chin : z > d.zR ? k.low.tail : d.sill) + 0.004;
  g.use(VM.gap).cap(ring, y, false);
}
