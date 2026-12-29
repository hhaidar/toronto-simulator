/**
 * Plane geometry for the streets bake. Everything is world metres (x east, z south) in flat arrays.
 * Boolean work runs on a 1 cm integer grid, so what is written with two decimals is exactly what was computed.
 */
import { ClipType, EndType, FillRule, JoinType, PolyTree64, area as area64, booleanOpWithPolyTree, difference, inflatePaths, intersect, rectClip, simplifyPaths, union as union64, type Path64, type Rect64, type Paths64, type PolyPath64 } from 'clipper2-ts';
import earcut, { deviation, flatten } from 'earcut';
import type { Poly } from '../../src/shared/city-types.ts';
import { BAND } from '../../src/shared/core.ts';

export type Paths = Paths64;
export type Line = number[];
export const SC = 100;
const NZ = FillRule.NonZero;

// ---------------------------------------------------------------- polygon sets

export const toPath = (r: Line): Path64 => { const o: Path64 = []; for (let i = 0; i < r.length; i += 2) o.push({ x: Math.round(r[i]! * SC), y: Math.round(r[i + 1]! * SC) }); return o; };
export const fromPath = (p: Path64): Line => { const o: Line = new Array(p.length * 2); for (let i = 0; i < p.length; i++) { o[i * 2] = p[i]!.x / SC; o[i * 2 + 1] = p[i]!.y / SC; } return o; };
/** Polygons given as [outer, ...holes] (any winding) to a clipper set with consistent winding. */
export function polySet(polys: Line[][]): Paths {
  const out: Paths = [];
  for (const p of polys) p.forEach((r, i) => { const q = toPath(r); if (q.length < 3) return; const pos = area64(q) > 0; out.push(pos === (i === 0) ? q : q.reverse()); });
  return union64(out, NZ);
}
export const union = (...s: Paths[]): Paths => union64(s.flat(), NZ);
/** On a sheet that is nearly ten kilometres long most questions are about a street corner: only what lies near both sides of one goes into the clipper there. (Elsewhere everything does, so that nothing comes out differently.) */
const box = (a: Paths): [number, number, number, number] => { let l = Infinity, t = Infinity, r = -Infinity, b = -Infinity; for (const p of a) for (const q of p) { if (q.x < l) l = q.x; if (q.x > r) r = q.x; if (q.y < t) t = q.y; if (q.y > b) b = q.y; } return [l, t, r, b]; };
function local(a: Paths, [l, t, r, b]: readonly [number, number, number, number]): Paths { const m = 2 * SC, [al, at, ar, ab] = box(a), L = l - m, T = t - m, R = r + m, B = b + m; if (R <= al || L >= ar || B <= at || T >= ab) return []; const near = a.filter((p) => { for (const q of p) if (q.x > L && q.x < R && q.y > T && q.y < B) return true; const [l, t, r, b] = box([p]); return l < R && r > L && t < B && b > T; }); return (R - L) * (B - T) > 0.06 * (ar - al) * (ab - at) ? near : rectClip({ left: L, top: T, right: R, bottom: B } as Rect64, a); }
export const diff = (a: Paths, ...b: Paths[]): Paths => { if (!a.length) return []; const c = b.flat(); return difference(a, BAND && c.length ? local(c, box(a)) : c, NZ); };
export const inter = (a: Paths, b: Paths): Paths => { if (!a.length || !b.length) return []; if (!BAND) return intersect(a, b, NZ); const p = local(a, box(b)); if (!p.length) return []; const q = local(b, box(p)); return q.length ? intersect(p, q, NZ) : []; };
export const offset = (a: Paths, d: number, join: 'round' | 'miter' | 'bevel' = 'round', arcTol = 0.03): Paths =>
  a.length ? inflatePaths(a, d * SC, join === 'round' ? JoinType.Round : join === 'miter' ? JoinType.Miter : JoinType.Bevel, EndType.Polygon, 2, arcTol * SC) : [];
/** Remove everything thinner than 2r. */
export const opening = (a: Paths, r: number, join: 'round' | 'miter' = 'round'): Paths => inter(offset(offset(a, -r, 'miter'), r + 0.01, join), a);
/** Fill every gap thinner than 2r. */
export const closing = (a: Paths, r: number, join: 'round' | 'miter' = 'miter'): Paths => union(offset(offset(a, r, join), -r, 'miter'), a);
export const setArea = (a: Paths): number => a.reduce((s, p) => s + area64(p), 0) / (SC * SC);
export const rect = (x0: number, z0: number, x1: number, z1: number): Paths => polySet([[[x0, z0, x1, z0, x1, z1, x0, z1]]]);
export const disc = (x: number, z: number, r: number, n = 24): Paths => { const o: Line = []; for (let i = 0; i < n; i++) o.push(x + r * Math.cos((i / n) * 2 * Math.PI), z + r * Math.sin((i / n) * 2 * Math.PI)); return polySet([[o]]); };
export function buffer(lines: Line[], half: number, end: 'butt' | 'round' | 'square' = 'butt', join: 'round' | 'miter' = 'round'): Paths {
  const p = lines.map(toPath).filter((q) => q.length > 1);
  if (!p.length) return [];
  return union64(inflatePaths(p, half * SC, join === 'round' ? JoinType.Round : JoinType.Miter, end === 'butt' ? EndType.Butt : end === 'round' ? EndType.Round : EndType.Square, 2, 0.03 * SC), NZ);
}
/** Drop vertices that move the outline by less than `tol`, then repair. Holes and islands below `minArea` m² vanish. */
export function tidy(a: Paths, tol: number, minArea = 0): Paths {
  let s = union64(simplifyPaths(a, tol * SC, true), NZ);
  if (minArea > 0) s = s.filter((p) => Math.abs(area64(p)) > minArea * SC * SC);
  return s;
}
export const dropSmall = (a: Paths, outer: number, hole = outer): Paths => a.filter((p) => { const q = area64(p) / (SC * SC); return q > 0 ? q > outer : -q > hole; });

/** Split into polygons with holes, wound as the schema wants (outer: negative shoelace = CCW from above). */
export function toPolys(a: Paths, minArea = 0.05): Poly[] {
  return treePolys(a, minArea).flatMap((p) => (sound(p) ? [p] : BAND ? halved(p, minArea) : healed(p, minArea)));
}
const sizeOf = (q: Poly): number => Math.abs(shoelace(q.outer)) - (q.holes ?? []).reduce((s, h) => s + Math.abs(shoelace(h)), 0), kept = (l: Poly[], all: number): boolean => l.reduce((s, q) => s + sizeOf(q), 0) > all - 0.4 - all * 1e-4;
/** One hairline crossing among two hundred thousand points is no reason to leave out a whole quarter's streets (the north of the city lost all its lanes that way): where mending as a whole does not help, a square of a few centimetres is laid over every crossing. */
function healed(p: Poly, minArea: number): Poly[] {
  const m = mend(p, minArea), all = sizeOf(p); if (kept(m, all)) return m; let s = polySet([[p.outer, ...(p.holes ?? [])]]);
  for (let n = 0; n < 40; n++) { const l = treePolys(s, minArea), at = l.flatMap((q) => [q.outer, ...(q.holes ?? [])].flatMap((r) => { const c = selfCross(r); return c ? [c] : []; })), r = 0.03 + 0.01 * (n >> 2); if (!at.length) { if (l.every(sound)) return l; break; } s = union(s, ...at.map(([x, z]) => rect(x - r, z - r, x + r, z + r))); }
  const l = halved(p, minArea); if (!kept(l, all)) console.warn(`  ${(all - l.reduce((n, q) => n + sizeOf(q), 0)).toFixed(1)} m² around ${p.outer[0]!.toFixed(0)}, ${p.outer[1]!.toFixed(0)} cannot be mended and are left out`); return l;
}
/** What cannot be mended as a whole (gardens around a hundred houses, say) is cut in two, and again, rather than left out. */
function halved(p: Poly, minArea: number): Poly[] {
  const m = mend(p, minArea); if (kept(m, sizeOf(p))) return m;
  let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity; for (let i = 0; i < p.outer.length; i += 2) { x0 = Math.min(x0, p.outer[i]!); x1 = Math.max(x1, p.outer[i]!); z0 = Math.min(z0, p.outer[i + 1]!); z1 = Math.max(z1, p.outer[i + 1]!); } if (Math.max(x1 - x0, z1 - z0) < 3) return m;
  const s = polySet([[p.outer, ...(p.holes ?? [])]]), x = Math.round((x0 + x1) / 2), z = Math.round((z0 + z1) / 2), wide = x1 - x0 > z1 - z0; return [rect(x0 - 1, z0 - 1, wide ? x : x1 + 1, wide ? z1 + 1 : z), rect(wide ? x : x0 - 1, wide ? z0 - 1 : z, x1 + 1, z1 + 1)].flatMap((r) => toPolys(inter(s, r), minArea));
}
/** No ring crosses itself, and the triangulation covers exactly the polygon. */
export function sound(p: Poly): boolean {
  const rings = [p.outer, ...(p.holes ?? [])];
  if (rings.some((r) => selfCross(r))) return false;
  const { vertices, holes } = flatten(rings.map((r) => Array.from({ length: r.length / 2 }, (_, i) => [r[i * 2]!, r[i * 2 + 1]!])));
  const want = rings.reduce((s, r) => s - shoelace(r), 0);
  return deviation(vertices, holes, 2, earcut(vertices, holes, 2)) * want < 0.02;
}
/** Rounding to the grid can leave hairline crossings and holes touching the outline. Cut them open by a centimetre or two. */
function mend(p: Poly, minArea: number): Poly[] {
  const s: Paths = polySet([[p.outer, ...(p.holes ?? [])]]);
  const cut = (d: number, tol: number) => union64(simplifyPaths(inflatePaths(inflatePaths(s, -d, JoinType.Miter, EndType.Polygon), d, JoinType.Miter, EndType.Polygon), tol, true), NZ);
  let last: Poly[] = [p];
  for (const t of [() => s, () => union64(simplifyPaths(s, 1, true), NZ), () => cut(1, 0), () => cut(2, 1), () => cut(3, 1), () => cut(4, 2), () => cut(6, 2), () => cut(9, 3), () => cut(14, 4)]) {
    last = treePolys(t(), minArea); if (last.every(sound)) return last;
  }
  return last.filter(sound);
}
function treePolys(a: Paths, minArea: number): Poly[] {
  const tree = new PolyTree64();
  booleanOpWithPolyTree(ClipType.Union, a, null, tree, NZ);
  const out: Poly[] = [];
  const walk = (n: PolyPath64) => {
    for (let i = 0; i < n.count; i++) {
      const c = n.child(i);
      if (!c.isHole) {
        const outer = ring(c.poly!, true);
        const holes: Line[] = [];
        for (let j = 0; j < c.count; j++) { const h = ring(c.child(j).poly!, false); if (h.length >= 6 && Math.abs(shoelace(h)) > Math.min(minArea, 0.1)) holes.push(h); } // (something else fills every hole)
        if (outer.length >= 6 && Math.abs(shoelace(outer)) > minArea) out.push(holes.length ? { outer, holes } : { outer });
      }
      walk(c);
    }
  };
  walk(tree);
  return out;
}
function ring(p: Path64, outer: boolean): Line {
  const r = fromPath(p);
  // drop exact duplicates and collinear spikes left on the integer grid
  for (let again = true; again && r.length > 6;) {
    again = false;
    for (let i = 0; i < r.length; i += 2) {
      const n = r.length, a = (i + n - 2) % n, b = (i + 2) % n;
      const cr = (r[i]! - r[a]!) * (r[b + 1]! - r[i + 1]!) - (r[i + 1]! - r[a + 1]!) * (r[b]! - r[i]!);
      const dt = (r[i]! - r[a]!) * (r[b]! - r[i]!) + (r[i + 1]! - r[a + 1]!) * (r[b + 1]! - r[i + 1]!);
      if (Math.abs(cr) < 1e-9 && dt <= 0) { r.splice(i, 2); again = true; break; }
    }
  }
  return shoelace(r) < 0 === outer ? r : reverse(r);
}
/** Do two edges of the ring properly cross, and where? Sweep over x keeps this fast for rings with thousands of points. */
export function selfCross(r: number[]): [number, number] | null {
  const n = r.length / 2, seg = Array.from({ length: n }, (_, i) => { const j = (i + 1) % n, x0 = r[i * 2]!, x1 = r[j * 2]!; return { i, lo: Math.min(x0, x1), hi: Math.max(x0, x1) }; }).sort((a, b) => a.lo - b.lo);
  const side = (ax: number, az: number, bx: number, bz: number, cx: number, cz: number) => (bx - ax) * (cz - az) - (bz - az) * (cx - ax);
  let live: typeof seg = [];
  for (const s of seg) {
    live = live.filter((q) => q.hi >= s.lo);
    const i = s.i * 2, j = ((s.i + 1) % n) * 2;
    for (const q of live) {
      if (Math.abs(q.i - s.i) <= 1 || Math.abs(q.i - s.i) === n - 1) continue;
      const k = q.i * 2, l = ((q.i + 1) % n) * 2;
      const a = side(r[i]!, r[i + 1]!, r[j]!, r[j + 1]!, r[k]!, r[k + 1]!), b = side(r[i]!, r[i + 1]!, r[j]!, r[j + 1]!, r[l]!, r[l + 1]!);
      const c = side(r[k]!, r[k + 1]!, r[l]!, r[l + 1]!, r[i]!, r[i + 1]!), d = side(r[k]!, r[k + 1]!, r[l]!, r[l + 1]!, r[j]!, r[j + 1]!);
      if (a * b < -1e-9 && c * d < -1e-9) { const t = a / (a - b); return [r[k]! + (r[l]! - r[k]!) * t, r[k + 1]! + (r[l + 1]! - r[k + 1]!) * t]; }
    }
    live.push(s);
  }
  return null;
}

export const shoelace = (r: Line): number => { let s = 0; for (let i = 0, n = r.length; i < n; i += 2) { const j = (i + 2) % n; s += r[i]! * r[j + 1]! - r[j]! * r[i + 1]!; } return s / 2; };
export const polysToSet = (p: Poly[]): Paths => polySet(p.map((q) => [q.outer, ...(q.holes ?? [])]));

/** Group a set into its connected pieces, each a set of outer + holes. */
export function pieces(a: Paths): Paths[] {
  return toPolys(a, 0).map((p) => polySet([[p.outer, ...(p.holes ?? [])]]));
}

// ---------------------------------------------------------------- lines

export const reverse = (p: Line): Line => { const o: Line = []; for (let i = p.length - 2; i >= 0; i -= 2) o.push(p[i]!, p[i + 1]!); return o; };
export const lineLen = (p: Line): number => { let s = 0; for (let i = 2; i < p.length; i += 2) s += Math.hypot(p[i]! - p[i - 2]!, p[i + 1]! - p[i - 1]!); return s; };
/** Point and unit direction at distance s along the line (clamped). */
export function pointAt(p: Line, s: number): { x: number; z: number; dx: number; dz: number } {
  let acc = 0;
  for (let i = 2; i < p.length; i += 2) {
    const ax = p[i - 2]!, az = p[i - 1]!, dx = p[i]! - ax, dz = p[i + 1]! - az, l = Math.hypot(dx, dz);
    if (l < 1e-9) continue;
    if (s <= acc + l || i === p.length - 2) { const t = Math.max(0, Math.min(1, (s - acc) / l)); return { x: ax + dx * t, z: az + dz * t, dx: dx / l, dz: dz / l }; }
    acc += l;
  }
  return { x: p[0]!, z: p[1]!, dx: 1, dz: 0 };
}
export function slice(p: Line, s0: number, s1: number): Line {
  const L = lineLen(p); s0 = Math.max(0, s0); s1 = Math.min(L, s1);
  if (s1 <= s0) return [];
  const a = pointAt(p, s0), out: Line = [a.x, a.z];
  let acc = 0;
  for (let i = 2; i < p.length; i += 2) {
    acc += Math.hypot(p[i]! - p[i - 2]!, p[i + 1]! - p[i - 1]!);
    if (acc > s0 + 1e-6 && acc < s1 - 1e-6) out.push(p[i]!, p[i + 1]!);
  }
  const b = pointAt(p, s1); out.push(b.x, b.z);
  return out;
}
export function resample(p: Line, step: number): Line {
  const L = lineLen(p), n = Math.max(1, Math.round(L / step)), out: Line = [];
  for (let i = 0; i <= n; i++) { const q = pointAt(p, (L * i) / n); out.push(q.x, q.z); }
  return out;
}
/** Parallel line, d metres to the RIGHT of travel (negative = left). Mitred, with sharp corners limited. */
export function parallel(p: Line, d: number): Line {
  const n = p.length / 2, out: Line = [];
  if (n < 2) return out;
  const nx: number[] = [], nz: number[] = [];
  for (let i = 0; i < n - 1; i++) { const dx = p[i * 2 + 2]! - p[i * 2]!, dz = p[i * 2 + 3]! - p[i * 2 + 1]!, l = Math.hypot(dx, dz) || 1; nx.push(-dz / l); nz.push(dx / l); }
  for (let i = 0; i < n; i++) {
    const a = Math.max(0, i - 1), b = Math.min(n - 2, i);
    let mx = nx[a]! + nx[b]!, mz = nz[a]! + nz[b]!; const m = Math.hypot(mx, mz);
    if (m < 1e-6) { mx = nx[b]!; mz = nz[b]!; } else { mx /= m; mz /= m; }
    const c = Math.max(0.5, mx * nx[b]! + mz * nz[b]!);
    out.push(p[i * 2]! + (mx * d) / c, p[i * 2 + 1]! + (mz * d) / c);
  }
  return out;
}
/** Douglas-Peucker on an open line. */
export function simplifyLine(p: Line, tol: number): Line {
  const n = p.length / 2;
  if (n < 3) return p.slice();
  const keep = new Uint8Array(n); keep[0] = keep[n - 1] = 1;
  const st: [number, number][] = [[0, n - 1]];
  while (st.length) {
    const [a, b] = st.pop()!;
    let md = 0, mi = -1;
    for (let i = a + 1; i < b; i++) { const d = segDist(p[i * 2]!, p[i * 2 + 1]!, p[a * 2]!, p[a * 2 + 1]!, p[b * 2]!, p[b * 2 + 1]!); if (d > md) { md = d; mi = i; } }
    if (md > tol) { keep[mi] = 1; st.push([a, mi], [mi, b]); }
  }
  const out: Line = [];
  for (let i = 0; i < n; i++) if (keep[i]) out.push(p[i * 2]!, p[i * 2 + 1]!);
  return out;
}
export function segDist(x: number, z: number, ax: number, az: number, bx: number, bz: number): number {
  const dx = bx - ax, dz = bz - az, l = dx * dx + dz * dz;
  const t = l > 0 ? Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l)) : 0;
  return Math.hypot(x - ax - dx * t, z - az - dz * t);
}
/** Closest point of a line: distance, arc length and signed side (+ = right of travel). */
export function project(p: Line, x: number, z: number): { d: number; s: number; side: number; x: number; z: number } {
  let best = { d: Infinity, s: 0, side: 0, x: p[0]!, z: p[1]! }, acc = 0;
  for (let i = 2; i < p.length; i += 2) {
    const ax = p[i - 2]!, az = p[i - 1]!, dx = p[i]! - ax, dz = p[i + 1]! - az, l2 = dx * dx + dz * dz, l = Math.sqrt(l2);
    if (l2 > 0) {
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2)), qx = ax + dx * t, qz = az + dz * t, d = Math.hypot(x - qx, z - qz);
      if (d < best.d) best = { d, s: acc + t * l, side: ((x - ax) * -dz + (z - az) * dx) / l, x: qx, z: qz };
    }
    acc += l;
  }
  return best;
}
export const yawOf = (dx: number, dz: number): number => Math.atan2(-dx, -dz);
export const r2 = (v: number): number => { const q = Math.round(v * 100) / 100; return q === 0 ? 0 : q; };
export const r3 = (v: number): number => { const q = Math.round(v * 1000) / 1000; return q === 0 ? 0 : q; };
export const roundLine = (p: Line): Line => p.map(r2);

/** Two infinite lines (point + direction); null when nearly parallel. */
export function meet(ax: number, az: number, adx: number, adz: number, bx: number, bz: number, bdx: number, bdz: number): [number, number] | null {
  const det = adx * bdz - adz * bdx;
  if (Math.abs(det) < 0.05) return null;
  const t = ((bx - ax) * bdz - (bz - az) * bdx) / det;
  return [ax + adx * t, az + adz * t];
}

// ---------------------------------------------------------------- spatial index over ring boundaries

/** Boundary segments of a polygon set in a hash grid: inside test, nearest edge, ray casts. */
export class Field {
  private cell = 8;
  private grid = new Map<number, number[]>();
  private rows = new Map<number, number[]>();
  readonly seg: number[] = [];
  constructor(set: Paths, readonly rowH = 4) {
    for (const p of set) for (let i = 0; i < p.length; i++) { const a = p[i]!, b = p[(i + 1) % p.length]!; this.add(a.x / SC, a.y / SC, b.x / SC, b.y / SC); }
  }
  /** Field over open lines: only near(), ray() and crosses() make sense. */
  static lines(ls: Line[]): Field { const f = new Field([]); for (const l of ls) for (let i = 2; i < l.length; i += 2) f.add(l[i - 2]!, l[i - 1]!, l[i]!, l[i + 1]!); return f; }
  private key = (i: number, j: number) => (i + 5000) * 10007 + (j + 5000);
  private add(ax: number, az: number, bx: number, bz: number): void {
    const id = this.seg.length / 4, c = this.cell;
    this.seg.push(ax, az, bx, bz);
    const i0 = Math.floor(Math.min(ax, bx) / c), i1 = Math.floor(Math.max(ax, bx) / c), j0 = Math.floor(Math.min(az, bz) / c), j1 = Math.floor(Math.max(az, bz) / c);
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
      // long diagonal segments: only the cells the segment really passes near
      if ((i1 - i0) * (j1 - j0) > 8 && segDist((i + 0.5) * c, (j + 0.5) * c, ax, az, bx, bz) > c * 0.75) continue;
      const k = this.key(i, j), g = this.grid.get(k); if (g) g.push(id); else this.grid.set(k, [id]);
    }
    if (az !== bz) for (let j = Math.floor(Math.min(az, bz) / this.rowH); j <= Math.floor(Math.max(az, bz) / this.rowH); j++) { const g = this.rows.get(j); if (g) g.push(id); else this.rows.set(j, [id]); }
  }
  /** Even-odd inside test (sets coming out of clipper never self-overlap). */
  inside(x: number, z: number): boolean {
    const row = this.rows.get(Math.floor(z / this.rowH));
    if (!row) return false;
    let c = false; const s = this.seg;
    for (const id of row) { const az = s[id * 4 + 1]!, bz = s[id * 4 + 3]!; if (az > z !== bz > z) { const ax = s[id * 4]!, bx = s[id * 4 + 2]!; if (x < ((bx - ax) * (z - az)) / (bz - az) + ax) c = !c; } }
    return c;
  }
  /** Distance to the nearest boundary within r (Infinity if none), with the closest point. */
  near(x: number, z: number, r: number): { d: number; x: number; z: number; seg: number } {
    const c = this.cell, s = this.seg, out = { d: Infinity, x, z, seg: -1 };
    for (let i = Math.floor((x - r) / c); i <= Math.floor((x + r) / c); i++) for (let j = Math.floor((z - r) / c); j <= Math.floor((z + r) / c); j++) {
      const g = this.grid.get(this.key(i, j)); if (!g) continue;
      for (const id of g) {
        const ax = s[id * 4]!, az = s[id * 4 + 1]!, dx = s[id * 4 + 2]! - ax, dz = s[id * 4 + 3]! - az, l = dx * dx + dz * dz;
        const t = l > 0 ? Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l)) : 0, qx = ax + dx * t, qz = az + dz * t, d = Math.hypot(x - qx, z - qz);
        if (d < out.d && d <= r) { out.d = d; out.x = qx; out.z = qz; out.seg = id; }
      }
    }
    return out;
  }
  /** First boundary hit along a ray, or Infinity. */
  ray(x: number, z: number, dx: number, dz: number, max: number): number {
    const c = this.cell, s = this.seg; let best = Infinity;
    const x1 = x + dx * max, z1 = z + dz * max;
    for (let i = Math.floor(Math.min(x, x1) / c); i <= Math.floor(Math.max(x, x1) / c); i++) for (let j = Math.floor(Math.min(z, z1) / c); j <= Math.floor(Math.max(z, z1) / c); j++) {
      const g = this.grid.get(this.key(i, j)); if (!g) continue;
      for (const id of g) {
        const ax = s[id * 4]!, az = s[id * 4 + 1]!, ex = s[id * 4 + 2]! - ax, ez = s[id * 4 + 3]! - az, den = dx * ez - dz * ex;
        if (Math.abs(den) < 1e-12) continue;
        const t = ((ax - x) * ez - (az - z) * ex) / den, u = ((ax - x) * dz - (az - z) * dx) / den;
        if (t >= 0 && t <= max && u >= -1e-9 && u <= 1 + 1e-9 && t < best) best = t;
      }
    }
    return best;
  }
  /** Does the segment a-b cross any boundary? */
  crosses(ax: number, az: number, bx: number, bz: number): boolean {
    const l = Math.hypot(bx - ax, bz - az);
    return l > 1e-6 && this.ray(ax, az, (bx - ax) / l, (bz - az) / l, l) <= l;
  }
  /** Signed clearance: positive inside the set, negative outside, capped at r. */
  depth(x: number, z: number, r: number): number { const d = Math.min(r, this.near(x, z, r).d); return this.inside(x, z) ? d : -d; }
}

/** Points in a hash grid for spacing checks. */
export class PointGrid<T> {
  private g = new Map<number, { x: number; z: number; v: T }[]>();
  constructor(private c: number) {}
  private k = (i: number, j: number) => (i + 9000) * 20011 + (j + 9000);
  add(x: number, z: number, v: T): void { const k = this.k(Math.floor(x / this.c), Math.floor(z / this.c)), a = this.g.get(k); if (a) a.push({ x, z, v }); else this.g.set(k, [{ x, z, v }]); }
  *within(x: number, z: number, r: number): Generator<{ x: number; z: number; v: T; d: number }> {
    for (let i = Math.floor((x - r) / this.c); i <= Math.floor((x + r) / this.c); i++) for (let j = Math.floor((z - r) / this.c); j <= Math.floor((z + r) / this.c); j++) {
      const a = this.g.get(this.k(i, j)); if (!a) continue;
      for (const p of a) { const d = Math.hypot(p.x - x, p.z - z); if (d <= r) yield { ...p, d }; }
    }
  }
  nearest(x: number, z: number, r: number): { x: number; z: number; v: T; d: number } | null {
    let b: { x: number; z: number; v: T; d: number } | null = null;
    for (const p of this.within(x, z, r)) if (!b || p.d < b.d) b = p;
    return b;
  }
  any(x: number, z: number, r: number): boolean { for (const _ of this.within(x, z, r)) return true; return false; }
}

export const median = (a: number[]): number => { if (!a.length) return NaN; const b = a.slice().sort((p, q) => p - q); return b[b.length >> 1]!; };
export const quantile = (a: number[], q: number): number => { if (!a.length) return NaN; const b = a.slice().sort((p, r) => p - r); return b[Math.min(b.length - 1, Math.floor(q * b.length))]!; };
export const clamp = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v));
