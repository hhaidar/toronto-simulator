/**
 * Planar geometry for the buildings bake. Rings are flat [x0,z0,x1,z1,…] in metres, not closed, and follow the project
 * convention: outer rings counter-clockwise seen from above (Σ(xᵢzⱼ − xⱼzᵢ) NEGATIVE), holes the opposite.
 */
import { booleanOpWithPolyTree, ClipType, EndType, FillRule, inflatePaths, JoinType, PolyTree64, type Path64, type Paths64 } from 'clipper2-ts';

export type Ring = number[];
export interface Shape { outer: Ring; holes: Ring[] }

// ---------------------------------------------------------------------------------------------------------- basics

/** Shoelace area; negative for a correctly oriented outer ring. */
export function signedArea(r: Ring): number {
  let a = 0;
  const n = r.length;
  for (let i = 0, j = n - 2; i < n; j = i, i += 2) a += r[j]! * r[i + 1]! - r[i]! * r[j + 1]!;
  return a / 2;
}
export const ringArea = (r: Ring) => Math.abs(signedArea(r));
export const shapeArea = (s: Shape) => ringArea(s.outer) - s.holes.reduce((a, h) => a + ringArea(h), 0);

export function reversed(r: Ring): Ring {
  const o: Ring = [];
  for (let i = r.length - 2; i >= 0; i -= 2) o.push(r[i]!, r[i + 1]!);
  return o;
}
export const asOuter = (r: Ring): Ring => (signedArea(r) > 0 ? reversed(r) : r);
export const asHole = (r: Ring): Ring => (signedArea(r) < 0 ? reversed(r) : r);

export function perimeter(r: Ring): number {
  let p = 0;
  for (let i = 0, n = r.length; i < n; i += 2) p += Math.hypot(r[(i + 2) % n]! - r[i]!, r[(i + 3) % n]! - r[i + 1]!);
  return p;
}

export function bounds(r: Ring): [number, number, number, number] {
  let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
  for (let i = 0; i < r.length; i += 2) { const x = r[i]!, z = r[i + 1]!; if (x < x0) x0 = x; if (x > x1) x1 = x; if (z < z0) z0 = z; if (z > z1) z1 = z; }
  return [x0, z0, x1, z1];
}

/** Area centroid. */
export function centroid(r: Ring): [number, number] {
  let a = 0, cx = 0, cz = 0;
  const n = r.length, ox = r[0]!, oz = r[1]!;
  for (let i = 0, j = n - 2; i < n; j = i, i += 2) {
    const x0 = r[j]! - ox, z0 = r[j + 1]! - oz, x1 = r[i]! - ox, z1 = r[i + 1]! - oz, c = x0 * z1 - x1 * z0;
    a += c; cx += (x0 + x1) * c; cz += (z0 + z1) * c;
  }
  if (Math.abs(a) < 1e-9) { let x = 0, z = 0; for (let i = 0; i < n; i += 2) { x += r[i]!; z += r[i + 1]!; } return [(x * 2) / n, (z * 2) / n]; }
  return [ox + cx / (3 * a), oz + cz / (3 * a)];
}

export function inRing(x: number, z: number, r: Ring): boolean {
  let c = false;
  for (let i = 0, n = r.length, j = n - 2; i < n; j = i, i += 2) {
    const zi = r[i + 1]!, zj = r[j + 1]!;
    if (zi > z !== zj > z && x < ((r[j]! - r[i]!) * (z - zi)) / (zj - zi) + r[i]!) c = !c;
  }
  return c;
}
export const inShape = (x: number, z: number, s: Shape) => inRing(x, z, s.outer) && !s.holes.some((h) => inRing(x, z, h));

/** A point certainly inside the shape: the middle of its widest scanline. */
export function interiorPoint(s: Shape): [number, number] {
  const [, z0, , z1] = bounds(s.outer);
  let best: [number, number] = centroid(s.outer), bw = -1;
  for (let k = 1; k < 16; k++) {
    const z = z0 + ((z1 - z0) * (k + 0.37)) / 16.7, xs = crossings([s.outer, ...s.holes], z);
    for (let i = 0; i + 1 < xs.length; i += 2) if (xs[i + 1]! - xs[i]! > bw) { bw = xs[i + 1]! - xs[i]!; best = [(xs[i]! + xs[i + 1]!) / 2, z]; }
  }
  return best;
}

/** Sorted x positions where the horizontal line at z crosses the rings. */
export function crossings(rings: Ring[], z: number): number[] {
  const xs: number[] = [];
  for (const r of rings)
    for (let i = 0, n = r.length, j = n - 2; i < n; j = i, i += 2) {
      const za = r[i + 1]!, zb = r[j + 1]!;
      if (za > z !== zb > z) xs.push(r[i]! + ((z - za) / (zb - za)) * (r[j]! - r[i]!));
    }
  return xs.sort((a, b) => a - b);
}

/** Distance from a point to a segment, plus the parameter (metres along it). */
export function pointSeg(px: number, pz: number, ax: number, az: number, bx: number, bz: number): { d: number; u: number } {
  const dx = bx - ax, dz = bz - az, L = Math.hypot(dx, dz) || 1e-9;
  const u = Math.min(L, Math.max(0, ((px - ax) * dx + (pz - az) * dz) / L));
  return { d: Math.hypot(px - ax - (dx * u) / L, pz - az - (dz * u) / L), u };
}

/** Parameter t in 0..1 along p→q where it crosses a→b, or -1. */
export function segHit(px: number, pz: number, qx: number, qz: number, ax: number, az: number, bx: number, bz: number): number {
  const rx = qx - px, rz = qz - pz, sx = bx - ax, sz = bz - az, d = rx * sz - rz * sx;
  if (Math.abs(d) < 1e-12) return -1;
  const t = ((ax - px) * sz - (az - pz) * sx) / d, u = ((ax - px) * rz - (az - pz) * rx) / d;
  return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? t : -1;
}

// --------------------------------------------------------------------------------------------------- simplification

/**
 * Reduce a closed ring: welds short edges, drops vertices closer than `tol` to the line through their neighbours
 * (Visvalingam-style, cheapest first, so corners survive), never below a triangle. `keep` marks untouchable vertices.
 */
export function simplifyRing(src: Ring, tol: number, minEdge = tol, keep?: (x: number, z: number) => boolean): Ring {
  const n = src.length / 2;
  const x: number[] = [], z: number[] = [], fix: boolean[] = [];
  for (let i = 0; i < n; i++) {
    const px = src[i * 2]!, pz = src[i * 2 + 1]!, k = x.length - 1;
    if (k >= 0 && Math.hypot(px - x[k]!, pz - z[k]!) < 0.02) continue;
    x.push(px); z.push(pz); fix.push(keep ? keep(px, pz) : false);
  }
  while (x.length > 1 && Math.hypot(x[0]! - x[x.length - 1]!, z[0]! - z[z.length - 1]!) < 0.02) { x.pop(); z.pop(); fix.pop(); }
  // original vertices swallowed by each current edge, so the error is measured against the source outline
  const own: number[][] = x.map(() => []);
  const cost = (i: number): number => {
    const m = x.length, a = (i + m - 1) % m, b = (i + 1) % m;
    if (fix[i]) return Infinity;
    const chord = Math.hypot(x[b]! - x[a]!, z[b]! - z[a]!);
    let d = pointSeg(x[i]!, z[i]!, x[a]!, z[a]!, x[b]!, z[b]!).d;
    for (const l of [own[a]!, own[i]!]) for (let k = 0; k < l.length; k += 2) d = Math.max(d, pointSeg(l[k]!, l[k + 1]!, x[a]!, z[a]!, x[b]!, z[b]!).d);
    // a spike folding back on itself is always removable
    if (chord < 0.05) return 0;
    const la = Math.hypot(x[i]! - x[a]!, z[i]! - z[a]!), lb = Math.hypot(x[b]! - x[i]!, z[b]! - z[i]!);
    return d <= tol ? d : Math.min(la, lb) < minEdge && d < tol * 2 ? d : Infinity;
  };
  for (; x.length > 3;) {
    let bi = -1, bc = Infinity;
    for (let i = 0; i < x.length; i++) { const c = cost(i); if (c < bc) { bc = c; bi = i; } }
    if (bi < 0 || bc === Infinity) break;
    const a = (bi + x.length - 1) % x.length;
    own[a]!.push(x[bi]!, z[bi]!, ...own[bi]!);
    x.splice(bi, 1); z.splice(bi, 1); fix.splice(bi, 1); own.splice(bi, 1);
  }
  const o: Ring = [];
  for (let i = 0; i < x.length; i++) o.push(x[i]!, z[i]!);
  return o;
}

/** Where the infinite lines a→b and c→d meet, or null when nearly parallel. */
function meet(ax: number, az: number, bx: number, bz: number, cx: number, cz: number, dx: number, dz: number): [number, number] | null {
  const rx = bx - ax, rz = bz - az, sx = dx - cx, sz = dz - cz, d = rx * sz - rz * sx;
  if (Math.abs(d) < 0.12 * Math.hypot(rx, rz) * Math.hypot(sx, sz)) return null;
  const t = ((cx - ax) * sz - (cz - az) * sx) / d;
  return [ax + rx * t, az + rz * t];
}

/**
 * Simplifies the way an architect would: jogs are flattened by sliding a wall into line with its neighbour, chamfers are
 * squared off and shallow bends straightened, always the change that moves the least area first. Right angles stay right.
 * Changes up to `free` m² are always made; bigger ones, up to `most` m², only while the ring has more corners than `allow`.
 */
export function squareUp(src: Ring, free: number, most: number, allow: number, shift = 2.4, fixed?: (x: number, z: number) => boolean): Ring {
  let r = src.slice();
  const banned = new Set<string>();
  /** Corners that touch a neighbour must stay where they are. */
  const still = (...c: (readonly [number, number])[]) => !!fixed && c.some(([x, z]) => fixed(x, z));
  const id = (i: number, op: number) => { const n = r.length, j = (i + 2) % n; return `${op}:${r[i]!.toFixed(2)},${r[i + 1]!.toFixed(2)},${r[j]!.toFixed(2)},${r[j + 1]!.toFixed(2)}`; };
  for (let guard = src.length * 2; guard > 0 && r.length > 8; guard--) {
    const n = r.length, cap = n / 2 > allow ? most : free;
    let best = cap, make: (() => Ring) | null = null, tag = '';
    const at = (i: number) => { const k = ((i % n) + n) % n; return [r[k]!, r[k + 1]!] as const; };
    const without = (drop: number[], move: [number, [number, number]][]): Ring => {
      const o: Ring = [];
      for (let k = 0; k < n; k += 2) { if (drop.includes(k)) continue; const m = move.find((q) => q[0] === k); if (m) o.push(m[1][0], m[1][1]); else o.push(r[k]!, r[k + 1]!); }
      return o;
    };
    const wrap = (i: number) => ((i % n) + n) % n;
    for (let i = 0; i < n; i += 2) {
      const [ax, az] = at(i - 2), [bx, bz] = at(i), [cx, cz] = at(i + 2), [dx, dz] = at(i + 4);
      // a bend at b
      const ab = Math.hypot(bx - ax, bz - az), bc = Math.hypot(cx - bx, cz - bz), cd = Math.hypot(dx - cx, dz - cz), tri = Math.abs((bx - ax) * (cz - az) - (cx - ax) * (bz - az)) / 2;
      const turn = ab * bc > 0 ? ((bx - ax) * (cx - bx) + (bz - az) * (cz - bz)) / (ab * bc) : 1;
      if (tri < best && (turn > 0.8 || tri < 0.05) && !banned.has(id(i, 0)) && !still([bx, bz])) { best = tri; tag = id(i, 0); make = () => without([wrap(i)], []); }
      if (bc < 1e-6 || ab < 1e-6 || cd < 1e-6) continue;
      // a bay or niche: a→b→c→d leaves a straight wall and comes back to it; a→b→c the same with a point
      const inLine = (px: number, pz: number, qx: number, qz: number) => {
        const [yx, yz] = at(i - 4), [wx, wz] = at(i + (qx === dx && qz === dz ? 6 : 4)), L = Math.hypot(qx - px, qz - pz);
        const side = (ux: number, uz: number, vx: number, vz: number) => { const m = Math.hypot(vx - ux, vz - uz); return m > 0.5 && L > 0.3 && ((vx - ux) * (qx - px) + (vz - uz) * (qz - pz)) / (m * L) > 0.985; };
        return side(yx, yz, px, pz) || side(qx, qz, wx, wz);
      };
      const quad = Math.abs((ax - cx) * (bz - dz) - (bx - dx) * (az - cz)) / 2;
      if (quad < best && Math.max(ab, cd) < shift * 1.6 && !banned.has(id(i, 4)) && !still([bx, bz], [cx, cz]) && inLine(ax, az, dx, dz)) { best = quad; tag = id(i, 4); make = () => without([wrap(i), wrap(i + 2)], []); }
      if (tri < best && Math.max(ab, bc) < shift * 1.8 && !banned.has(id(i, 5)) && !still([bx, bz]) && inLine(ax, az, cx, cz)) { best = tri; tag = id(i, 5); make = () => without([wrap(i)], []); }
      const cross = ((bx - ax) * (dz - cz) - (bz - az) * (dx - cx)) / (ab * cd), dot = ((bx - ax) * (dx - cx) + (bz - az) * (dz - cz)) / (ab * cd);
      if (Math.abs(cross) < 0.2 && dot > 0) { // a jog: b→c steps sideways between two parallel walls
        const off = Math.abs((cx - bx) * (dz - cz) - (cz - bz) * (dx - cx)) / cd;
        if (off > shift) continue;
        const [zx, zz] = at(i - 4), [ex, ez] = at(i + 6);
        const p = meet(zx, zz, ax, az, cx, cz, dx, dz), q = meet(dx, dz, ex, ez, ax, az, bx, bz);
        if (p && Math.hypot(p[0] - ax, p[1] - az) < off * 2.2 + 0.05 && ab * off < best && !banned.has(id(i, 1)) && !still([ax, az], [bx, bz], [cx, cz])) { best = ab * off; tag = id(i, 1); make = () => without([wrap(i), wrap(i + 2)], [[wrap(i - 2), p]]); }
        if (q && Math.hypot(q[0] - dx, q[1] - dz) < off * 2.2 + 0.05 && cd * off < best && !banned.has(id(i, 2)) && !still([bx, bz], [cx, cz], [dx, dz])) { best = cd * off; tag = id(i, 2); make = () => without([wrap(i), wrap(i + 2)], [[wrap(i + 4), q]]); }
      } else if (bc < 6 && dot > -0.35 && Math.min(ab, cd) > Math.max(2.5, bc * 1.4)) { // a chamfered corner between two real walls
        const x = meet(ax, az, bx, bz, cx, cz, dx, dz);
        if (!x) continue;
        const e1 = Math.hypot(x[0] - bx, x[1] - bz), e2 = Math.hypot(x[0] - cx, x[1] - cz);
        if (Math.max(e1, e2) > Math.max(1.2, bc * 1.3)) continue;
        const area = Math.abs((bx - x[0]) * (cz - x[1]) - (cx - x[0]) * (bz - x[1])) / 2;
        if (area < best && !banned.has(id(i, 3)) && !still([bx, bz], [cx, cz])) { best = area; tag = id(i, 3); make = () => without([wrap(i + 2)], [[wrap(i), x]]); }
      }
    }
    if (!make) break;
    const next = make().filter((_, k, o) => { const j = k - (k % 2), p = (j + o.length - 2) % o.length; return Math.hypot(o[j]! - o[p]!, o[j + 1]! - o[p + 1]!) > 0.02; });
    if (next.length < 6 || Math.sign(signedArea(next)) !== Math.sign(signedArea(r)) || !isSimple(next)) { banned.add(tag); continue; }
    r = next;
  }
  return r;
}

/** Drops needle points: corners whose two walls fold back on each other. */
export function despike(r: Ring, minAngle = 0.2): Ring {
  let o = r.slice();
  for (let again = true; again && o.length > 6;) {
    again = false;
    for (let i = 0; i < o.length; i += 2) {
      const n = o.length, p = (i + n - 2) % n, q = (i + 2) % n, ux = o[p]! - o[i]!, uz = o[p + 1]! - o[i + 1]!, vx = o[q]! - o[i]!, vz = o[q + 1]! - o[i + 1]!, L = Math.hypot(ux, uz) * Math.hypot(vx, vz);
      if (L > 0 && (ux * vx + uz * vz) / L < Math.cos(minAngle)) continue;
      const m = o.filter((_, k) => k !== i && k !== i + 1);
      if (!isSimple(m)) continue;
      o = m; again = true;
      break;
    }
  }
  return o;
}

/** True when no two non-adjacent edges cross or touch. */
export function isSimple(r: Ring): boolean {
  const n = r.length / 2;
  for (let i = 0; i < n; i++) {
    const a = i * 2, b = ((i + 1) % n) * 2;
    for (let j = i + 2; j < n; j++) {
      if (i === 0 && j === n - 1) continue;
      const c = j * 2, d = ((j + 1) % n) * 2;
      if (segHit(r[a]!, r[a + 1]!, r[b]!, r[b + 1]!, r[c]!, r[c + 1]!, r[d]!, r[d + 1]!) >= 0) return false;
    }
  }
  return true;
}

// --------------------------------------------------------------------------------------------------------- booleans

const K = 1000; // clipper works in whole millimetres
const toPath = (r: Ring): Path64 => { const p: Path64 = []; for (let i = 0; i < r.length; i += 2) p.push({ x: Math.round(r[i]! * K), y: Math.round(r[i + 1]! * K) }); return p; };
const toRing = (p: Path64): Ring => { const r: Ring = []; for (const q of p) r.push(q.x / K, q.y / K); return r; };
const pathsOf = (s: Shape[]): Paths64 => s.flatMap((q) => [toPath(q.outer), ...q.holes.map(toPath)]);

interface Node { poly?: Path64 | null; count: number; child(i: number): Node }

function run(op: ClipType, a: Paths64, b: Paths64 | null, rule: FillRule): Shape[] {
  const tree = new PolyTree64();
  booleanOpWithPolyTree(op, a, b, tree, rule);
  const out: Shape[] = [];
  const walk = (n: Node) => {
    for (let i = 0; i < n.count; i++) {
      const c = n.child(i), s: Shape = { outer: asOuter(toRing(c.poly!)), holes: [] };
      for (let j = 0; j < c.count; j++) { const h = c.child(j); s.holes.push(asHole(toRing(h.poly!))); walk(h); }
      if (s.outer.length >= 6) out.push(s);
    }
  };
  walk(tree as unknown as Node);
  return out;
}

export const unionShapes = (a: Shape[], b: Shape[] = []): Shape[] => run(ClipType.Union, pathsOf([...a, ...b]), null, FillRule.NonZero);
export const unionRings = (a: Ring[]): Shape[] => run(ClipType.Union, a.map((r) => toPath(asOuter(r))), null, FillRule.NonZero);
/** Rings of one source polygon in any orientation: nesting decides what is a hole. */
export const fromRings = (a: Ring[]): Shape[] => run(ClipType.Union, a.map(toPath), null, FillRule.EvenOdd);
export const subtract = (a: Shape[], b: Shape[]): Shape[] => (b.length ? run(ClipType.Difference, pathsOf(a), pathsOf(b), FillRule.NonZero) : a);
export const intersect = (a: Shape[], b: Shape[]): Shape[] => run(ClipType.Intersection, pathsOf(a), pathsOf(b), FillRule.NonZero);

/** Grow (d > 0) or shrink with mitred corners. */
export function offset(a: Shape[], d: number): Shape[] {
  const p = inflatePaths(pathsOf(a), d * K, JoinType.Miter, EndType.Polygon, 2.5);
  return run(ClipType.Union, p, null, FillRule.NonZero);
}
/** Fill gaps narrower than 2d. */ export const closeGaps = (a: Shape[], d: number) => offset(offset(a, d), -d);
/** Remove whiskers narrower than 2d. */ export const openThin = (a: Shape[], d: number) => offset(offset(a, -d), d);

// ----------------------------------------------------------------------------------------------------------- raster

/** Square grid over the modelled area; cells are addressed j*n+i with centres at x0+(i+½)c. */
export interface Grid { x0: number; z0: number; c: number; w: number; h: number }

/** Calls cb with every cell whose centre lies inside the rings (even-odd). */
export function rasterize(g: Grid, rings: Ring[], cb: (cell: number) => void): void {
  let lo = Infinity, hi = -Infinity;
  for (const r of rings) for (let i = 1; i < r.length; i += 2) { if (r[i]! < lo) lo = r[i]!; if (r[i]! > hi) hi = r[i]!; }
  const j0 = Math.max(0, Math.ceil((lo - g.z0) / g.c - 0.5)), j1 = Math.min(g.h - 1, Math.floor((hi - g.z0) / g.c - 0.5));
  for (let j = j0; j <= j1; j++) {
    const xs = crossings(rings, g.z0 + (j + 0.5) * g.c);
    for (let k = 0; k + 1 < xs.length; k += 2) {
      const i0 = Math.max(0, Math.ceil((xs[k]! - g.x0) / g.c - 0.5)), i1 = Math.min(g.w - 1, Math.floor((xs[k + 1]! - g.x0) / g.c - 0.5));
      for (let i = i0; i <= i1; i++) cb(j * g.w + i);
    }
  }
}

/** Stable 32-bit hash of any numbers, for per-building seeds. */
export function hash32(...v: number[]): number {
  let h = 0x811c9dc5;
  for (const x of v) { let k = Math.round(x * 100) | 0; k = Math.imul(k ^ (k >>> 15), 0x2c1b3c6d); h = Math.imul(h ^ k, 0x01000193); h ^= h >>> 13; }
  h = Math.imul(h ^ (h >>> 16), 0x45d9f3b);
  return (h ^ (h >>> 16)) >>> 0;
}
