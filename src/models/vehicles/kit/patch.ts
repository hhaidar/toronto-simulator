/**
 * Trimmed-surface mesher. A patch is a 2-D domain mapped onto a smooth 3-D surface; outlines drawn in the domain (wheel
 * arches, windows, lamps, shut-lines) become exact mesh edges, may change material and may be sunk into the surface.
 */
import { Geo, v3, type V2, type V3 } from '../../../core/geo.ts';
import { cdt } from './cdt.ts';
import { inPoly } from './math.ts';

export interface Hit { p: V3; n: V3 }

export interface Region {
  poly: V2[];
  mat: number;
  /** Metres below the surrounding skin (negative = proud of it). */
  inset?: number;
  /** Material of the step between this region and shallower neighbours. */
  wall?: number;
  /** Leave the area open. */
  hole?: boolean;
  /** Only applies where the region underneath has this material (e.g. silhouettes confined to the glass). */
  on?: number;
}

export interface EdgePt { q: V2; hit?: Hit }

/** `inPoly` on x, y pairs in one flat array. */
function within(p: Float64Array, x: number, y: number): boolean {
  let c = false;
  for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
    const ay = p[i + 1]!, by = p[j + 1]!;
    if (ay > y !== by > y && x < ((p[j]! - p[i]!) * (y - ay)) / (by - ay) + p[i]!) c = !c;
  }
  return c;
}
/** One number per grid cell; cells reach ±65 000 in the second direction. */
const cellKey = (gx: number, gy: number) => gx * 131072 + gy;

export class Patch {
  /** Material of the shut-lines cut into this sheet, chosen by its body. */ seam?: number;
  private pts: number[] = [];
  private hits: (Hit | undefined)[] = [];
  private readonly grid = new Map<number, number>();
  /** Constraint edges with their kind: 0 region outline, 1 forced line, 2 patch boundary. Only outlines may be dropped. */
  private segs: [number, number, number][] = [];
  /** Vertices shared with a neighbouring patch. */ private fixed = new Set<number>();
  private readonly regions: Region[] = [];
  private readonly edge: V2[];
  private readonly soft: { q: V2; clear: number }[] = [];

  constructor(private readonly map: (a: number, b: number) => Hit, boundary: EdgePt[]) {
    this.edge = boundary.map((b) => b.q);
    const id = boundary.map((b) => this.pt(b.q, b.hit));
    id.forEach((a, i) => { this.fixed.add(a); this.seg(a, id[(i + 1) % id.length]!, 2); });
  }

  private pt(q: V2, hit?: Hit): number {
    const T = 4e-4, gx = Math.round(q[0] / T), gy = Math.round(q[1] / T);
    for (let i = -1; i <= 1; i++)
      for (let j = -1; j <= 1; j++) {
        const k = this.grid.get(cellKey(gx + i, gy + j));
        if (k !== undefined && Math.hypot(this.pts[k * 2]! - q[0], this.pts[k * 2 + 1]! - q[1]) < T) { if (hit && !this.hits[k]) this.hits[k] = hit; return k; }
      }
    const k = this.hits.length;
    this.pts.push(q[0], q[1]);
    this.hits.push(hit);
    this.grid.set(cellKey(gx, gy), k);
    return k;
  }
  private seg(a: number, b: number, kind = 0) { if (a !== b) this.segs.push([a, b, kind]); }

  /** Later regions win where they overlap. */
  region(r: Region): this {
    this.regions.push(r);
    const id = r.poly.map((q) => this.pt(q));
    id.forEach((a, i) => this.seg(a, id[(i + 1) % id.length]!));
    return this;
  }
  /** Force mesh edges along an open polyline (character lines). */
  line(l: V2[]): this {
    const id = l.map((q) => this.pt(q));
    for (let i = 0; i + 1 < id.length; i++) this.seg(id[i]!, id[i + 1]!, 1);
    return this;
  }
  /** Free interior points, dropped when closer than `clear` to any constraint. */
  fill(l: V2[], clear: number): this { for (const q of l) this.soft.push({ q, clear }); return this; }

  private at(k: number): Hit { return (this.hits[k] ??= this.map(this.pts[k * 2]!, this.pts[k * 2 + 1]!)); }

  /** Split constraints where they touch or cross. */
  private resolve() {
    const P = this.pts, lerpHit = (a: number, b: number, t: number): Hit | undefined => {
      const h = this.hits[a], g = this.hits[b];
      return h && g ? { p: v3.lerp(h.p, g.p, t), n: v3.norm(v3.lerp(h.n, g.n, t)) } : undefined;
    };
    for (let pass = 0; pass < 6; pass++) {
      const cuts = this.segs.map(() => [] as [number, number][]);
      let any = false;
      const S = this.segs, box = S.map(([a, b]) => [Math.min(P[a * 2]!, P[b * 2]!), Math.max(P[a * 2]!, P[b * 2]!), Math.min(P[a * 2 + 1]!, P[b * 2 + 1]!), Math.max(P[a * 2 + 1]!, P[b * 2 + 1]!)]);
      const order = S.map((_, i) => i).sort((i, j) => box[i]![0]! - box[j]![0]!);
      for (let oi = 0; oi < order.length; oi++) {
        const i = order[oi]!, [a, b] = S[i]!, bi = box[i]!;
        for (let oj = oi + 1; oj < order.length; oj++) {
          const j = order[oj]!, bj = box[j]!;
          if (bj[0]! > bi[1]! + 1e-4) break;
          if (bj[2]! > bi[3]! + 1e-4 || bj[3]! < bi[2]! - 1e-4) continue;
          const [c, d] = S[j]!;
          const ax = P[a * 2]!, ay = P[a * 2 + 1]!, bx = P[b * 2]!, by = P[b * 2 + 1]!, cx = P[c * 2]!, cy = P[c * 2 + 1]!, dx = P[d * 2]!, dy = P[d * 2 + 1]!;
          const touch = (k: number, x: number, y: number, e: number, x0: number, y0: number, x1: number, y1: number, s: number, f: number) => {
            if (k === e || k === f) return false;
            const ux = x1 - x0, uy = y1 - y0, L2 = ux * ux + uy * uy, t = ((x - x0) * ux + (y - y0) * uy) / L2;
            if (t <= 0 || t >= 1) return false;
            const dist = Math.abs((x - x0) * uy - (y - y0) * ux) / Math.sqrt(L2);
            if (dist > 3e-4) return false;
            cuts[s]!.push([t, k]); any = true;
            return true;
          };
          const t1 = touch(c, cx, cy, a, ax, ay, bx, by, i, b), t2 = touch(d, dx, dy, a, ax, ay, bx, by, i, b);
          const t3 = touch(a, ax, ay, c, cx, cy, dx, dy, j, d), t4 = touch(b, bx, by, c, cx, cy, dx, dy, j, d);
          if (t1 || t2 || t3 || t4 || a === c || a === d || b === c || b === d) continue;
          const den = (bx - ax) * (dy - cy) - (by - ay) * (dx - cx);
          if (Math.abs(den) < 1e-14) continue;
          const t = ((cx - ax) * (dy - cy) - (cy - ay) * (dx - cx)) / den, s = ((cx - ax) * (by - ay) - (cy - ay) * (bx - ax)) / den;
          if (t <= 0 || t >= 1 || s <= 0 || s >= 1) continue;
          const k = this.pt([ax + (bx - ax) * t, ay + (by - ay) * t], lerpHit(a, b, t) ?? lerpHit(c, d, s));
          cuts[i]!.push([t, k]); cuts[j]!.push([s, k]); any = true;
        }
      }
      const next: [number, number, number][] = [], seen = new Map<number, number>(), nk = P.length;
      S.forEach(([a, b, kind], i) => {
        const c = cuts[i]!.sort((p, q) => p[0] - q[0]), chain = [a, ...c.map((q) => q[1]), b];
        for (let k = 0; k + 1 < chain.length; k++) {
          const p = chain[k]!, q = chain[k + 1]!, key = p < q ? p * nk + q : q * nk + p;
          if (p === q) continue;
          const at = seen.get(key);
          if (at === undefined) { seen.set(key, next.length); next.push([p, q, kind]); } else if (kind > next[at]![2]) next[at]![2] = kind;
        }
      });
      this.segs = next;
      if (!any) break;
    }
  }

  /** Per region, a number shared by all regions of the same material and depth; 0 = plain skin. */
  private looks(base: number): number[] {
    const id = new Map<string, number>([[`${base}|0`, 0]]);
    return this.regions.map((r) => { const k = `${r.mat}|${r.inset ?? 0}`; let i = id.get(k); if (i === undefined) id.set(k, (i = id.size)); return i; });
  }

  /** Region index per triangle: -1 = plain skin, -2 = outside. */
  private classify(T: number[], base: number): Int32Array {
    const P = this.pts, R = this.regions, nr = R.length, nt = T.length / 3, cls = new Int32Array(nt);
    const edge = Float64Array.from(this.edge.flat()), polys = R.map((r) => Float64Array.from(r.poly.flat())), bb = new Float64Array(nr * 4);
    polys.forEach((q, r) => {
      let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
      for (let i = 0; i < q.length; i += 2) { const x = q[i]!, y = q[i + 1]!; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
      bb.set([x0, x1, y0, y1], r * 4);
    });
    for (let t = 0; t < nt; t++) {
      const [a, b, c] = [T[t * 3]!, T[t * 3 + 1]!, T[t * 3 + 2]!];
      const x = (P[a * 2]! + P[b * 2]! + P[c * 2]!) / 3, y = (P[a * 2 + 1]! + P[b * 2 + 1]! + P[c * 2 + 1]!) / 3;
      let k = within(edge, x, y) ? -1 : -2;
      if (k === -1)
        for (let r = 0; r < nr; r++) { // bottom to top, so that conditional regions see what lies beneath them
          if (x <= bb[r * 4]! || x >= bb[r * 4 + 1]! || y <= bb[r * 4 + 2]! || y >= bb[r * 4 + 3]!) continue;
          const on = R[r]!.on;
          if (on !== undefined && on !== (k < 0 ? base : R[k]!.mat)) continue;
          if (within(polys[r]!, x, y)) k = r;
        }
      cls[t] = k >= 0 && R[k]!.hole ? -2 : k;
    }
    return cls;
  }

  /** Drop outlines hidden under later regions, then vertices left over on straight runs, within `tol` metres. */
  private prune(base: number, tol: number) {
    const N = this.pts.length / 2, T = cdt(this.pts, this.segs.flatMap(([a, b]) => [a, b])), cls = this.classify(T, base), owner = new Map<number, number>();
    for (let t = 0; t < cls.length; t++) for (let e = 0; e < 3; e++) owner.set(T[t * 3 + e]! * N + T[t * 3 + ((e + 1) % 3)]!, t);
    const looks = this.looks(base), look = (t: number | undefined) => { const k = t === undefined ? -2 : cls[t]!; return k === -2 ? -1 : k < 0 ? 0 : looks[k]!; };
    let S = this.segs.filter(([a, b, kind]) => kind || look(owner.get(a * N + b)) !== look(owner.get(b * N + a)));
    // chains of vertices that carry nothing but a straight edge
    const at = new Map<number, number[]>();
    S.forEach(([a, b], i) => { for (const k of [a, b]) { const l = at.get(k); if (l) l.push(i); else at.set(k, [i]); } });
    const P = this.pts, loose = (k: number) => {
      const l = at.get(k)!;
      if (l.length !== 2 || this.fixed.has(k)) return false;
      const [s, t] = [S[l[0]!]!, S[l[1]!]!], a = s[0] === k ? s[1] : s[0], b = t[0] === k ? t[1] : t[0];
      if (s[2] !== t[2] || s[2] === 1) return false;
      const ux = P[k * 2]! - P[a * 2]!, uy = P[k * 2 + 1]! - P[a * 2 + 1]!, vx = P[b * 2]! - P[k * 2]!, vy = P[b * 2 + 1]! - P[k * 2 + 1]!, L = Math.hypot(ux, uy) * Math.hypot(vx, vy);
      return ux * vx + uy * vy > 0 && Math.abs(ux * vy - uy * vx) < 2e-3 * L;
    };
    const free = new Set([...at.keys()].filter(loose)), done = new Set<number>(), gone = new Set<number>(), extra: [number, number, number][] = [];
    for (const k0 of at.keys()) {
      if (free.has(k0)) continue;
      for (const s0 of at.get(k0)!) {
        if (done.has(s0)) continue;
        const run = [k0], used = [s0];
        let s = s0, k = S[s0]![0] === k0 ? S[s0]![1] : S[s0]![0];
        while (free.has(k)) { run.push(k); s = at.get(k)!.find((q) => q !== s)!; used.push(s); k = S[s]![0] === k ? S[s]![1] : S[s]![0]; }
        run.push(k);
        used.forEach((q) => done.add(q));
        if (run.length < 3) continue;
        used.forEach((q) => gone.add(q));
        const keep = [k0], rec = (i: number, j: number) => {
          const A = this.at(run[i]!), B = this.at(run[j]!), d = v3.sub(B.p, A.p), L = v3.len(d) || 1;
          let worst = 1, w = -1;
          for (let m = i + 1; m < j; m++) {
            const H = this.at(run[m]!), e = v3.sub(H.p, A.p), t = v3.dot(e, d) / (L * L), off = v3.len(v3.cross(e, d)) / L;
            // position within tol, shading within about two degrees per millimetre of it
            const bend = 1 - v3.dot(H.n, v3.norm(v3.lerp(A.n, B.n, t))), q = Math.max(off / tol, bend / (0.6 * tol));
            if (q > worst) { worst = q; w = m; }
          }
          if (w >= 0) { rec(i, w); rec(w, j); } else keep.push(run[j]!);
        };
        rec(0, run.length - 1);
        for (let i = 0; i + 1 < keep.length; i++) extra.push([keep[i]!, keep[i + 1]!, S[s0]![2]]);
      }
    }
    S = [...S.filter((_, i) => !gone.has(i)), ...extra];
    // compact
    const id = new Map<number, number>(), pts: number[] = [], hits: (Hit | undefined)[] = [], put = (k: number) => {
      let i = id.get(k);
      if (i === undefined) { i = hits.length; id.set(k, i); pts.push(P[k * 2]!, P[k * 2 + 1]!); hits.push(this.hits[k]); }
      return i;
    };
    this.segs = S.map(([a, b, h]) => [put(a), put(b), h]);
    this.fixed = new Set([...this.fixed].filter((k) => id.has(k)).map((k) => id.get(k)!));
    this.pts = pts; this.hits = hits;
    this.grid.clear();
    for (let k = 0; k < hits.length; k++) this.grid.set(cellKey(Math.round(pts[k * 2]! / 4e-4), Math.round(pts[k * 2 + 1]! / 4e-4)), k);
  }
  /** Subdivide long outline edges where the surface bends away from them, e.g. a livery band running round a corner. */
  private refine(tol: number, min: number) {
    const out: [number, number, number][] = [], P = this.pts;
    const split = (a: number, b: number, kind: number, depth: number) => {
      const A = this.at(a).p, B = this.at(b).p, d = v3.sub(B, A), L = v3.len(d);
      const u = P[b * 2]! - P[a * 2]!, w = P[b * 2 + 1]! - P[a * 2 + 1]!;
      if (kind === 2 || depth > 6 || Math.hypot(u, w) < min) { out.push([a, b, kind]); return; }
      let worst = tol, best = 0;
      for (const t of [0.5, 0.25, 0.75]) {
        const p = this.map(P[a * 2]! + u * t, P[a * 2 + 1]! + w * t).p, off = L > 1e-6 ? v3.len(v3.cross(v3.sub(p, A), d)) / L : v3.len(v3.sub(p, A));
        if (off > worst) { worst = off; best = t; }
      }
      if (!best) { out.push([a, b, kind]); return; }
      const k = this.pt([P[a * 2]! + u * best, P[a * 2 + 1]! + w * best]);
      if (k === a || k === b) { out.push([a, b, kind]); return; }
      split(a, k, kind, depth + 1); split(k, b, kind, depth + 1);
    };
    for (const [a, b, kind] of this.segs) split(a, b, kind, 0);
    this.segs = out;
  }

  /** `tol` = how far a simplified outline may leave the true surface, `bend` = when a long one is subdivided (m). */
  build(g: Geo, base: number, tol = 8e-4, bend = 0.007): this {
    this.resolve();
    this.prune(base, tol);
    this.refine(bend, 0.14 + tol * 14);
    const P = this.pts;
    // free points, kept clear of every constraint and of each other
    const cell = 0.12, near = new Map<number, number[]>();
    if (this.soft.length) this.segs.forEach(([a, b], i) => {
      const x0 = Math.min(P[a * 2]!, P[b * 2]!), x1 = Math.max(P[a * 2]!, P[b * 2]!), y0 = Math.min(P[a * 2 + 1]!, P[b * 2 + 1]!), y1 = Math.max(P[a * 2 + 1]!, P[b * 2 + 1]!);
      for (let gx = Math.floor(x0 / cell) - 1; gx <= Math.floor(x1 / cell) + 1; gx++)
        for (let gy = Math.floor(y0 / cell) - 1; gy <= Math.floor(y1 / cell) + 1; gy++) { const k = cellKey(gx, gy); let l = near.get(k); if (!l) near.set(k, (l = [])); l.push(i); }
    });
    for (const { q, clear } of this.soft) {
      if (!inPoly(this.edge, q[0], q[1])) continue;
      let ok = true;
      for (const i of near.get(cellKey(Math.floor(q[0] / cell), Math.floor(q[1] / cell))) ?? []) {
        const [a, b] = this.segs[i]!, ax = P[a * 2]!, ay = P[a * 2 + 1]!, ux = P[b * 2]! - ax, uy = P[b * 2 + 1]! - ay;
        const t = Math.max(0, Math.min(1, ((q[0] - ax) * ux + (q[1] - ay) * uy) / (ux * ux + uy * uy)));
        if (Math.hypot(q[0] - ax - ux * t, q[1] - ay - uy * t) < clear) { ok = false; break; }
      }
      if (ok) this.pt(q);
    }
    const T = cdt(P, this.segs.flatMap(([a, b]) => [a, b])), cls = this.classify(T, base), nt = cls.length, N = P.length / 2, owner = new Map<number, number>();
    for (let t = 0; t < nt; t++) for (let e = 0; e < 3; e++) owner.set(T[t * 3 + e]! * N + T[t * 3 + ((e + 1) % 3)]!, t);
    // the domain maps onto the skin without folds, so one sign orients the whole patch
    let vote = 0;
    for (let t = 0; t < nt; t++) {
      if (cls[t] === -2) continue;
      const [h0, h1, h2] = [this.at(T[t * 3]!), this.at(T[t * 3 + 1]!), this.at(T[t * 3 + 2]!)];
      vote += v3.dot(v3.cross(v3.sub(h1.p, h0.p), v3.sub(h2.p, h0.p)), h0.n);
    }
    const vid = new Map<number, number>(), looks = this.looks(base), nl = this.regions.length + 1;
    const vert = (k: number, r: number): number => {
      const reg = r >= 0 ? this.regions[r]! : undefined, mat = reg ? reg.mat : base, d = reg?.inset ?? 0, key = k * nl + (r < 0 ? 0 : looks[r]!);
      let i = vid.get(key);
      if (i === undefined) {
        const h = this.at(k);
        g.use(mat);
        i = g.v(d ? v3.sub(h.p, v3.scale(h.n, d)) : h.p, h.n, P[k * 2]!, P[k * 2 + 1]!);
        vid.set(key, i);
      }
      return i;
    };
    for (let t = 0; t < nt; t++) {
      if (cls[t] === -2) continue;
      const v = [T[t * 3]!, T[t * 3 + 1]!, T[t * 3 + 2]!], h = v.map((k) => this.at(k));
      if (v3.len(v3.cross(v3.sub(h[1]!.p, h[0]!.p), v3.sub(h[2]!.p, h[0]!.p))) < 1e-10) continue;
      const i = v.map((k) => vert(k, cls[t]!));
      if (vote >= 0) g.tri(i[0]!, i[1]!, i[2]!); else g.tri(i[0]!, i[2]!, i[1]!);
      // steps between depths
      for (let e = 0; e < 3; e++) {
        const a = v[e]!, b = v[(e + 1) % 3]!, o = owner.get(b * N + a);
        if (o === undefined || cls[o] === -2) continue;
        const di = cls[t]! >= 0 ? this.regions[cls[t]!]!.inset ?? 0 : 0, dj = cls[o]! >= 0 ? this.regions[cls[o]!]!.inset ?? 0 : 0;
        if (di <= dj + 1e-6) continue; // handled once, from the deeper side
        const low = cls[t]! >= 0 ? this.regions[cls[t]!]! : undefined, reg = low && (di > 0 || dj === 0) ? low : this.regions[cls[o]!]!, A = this.at(a), B = this.at(b), c = v3.lerp(h[0]!.p, v3.lerp(h[1]!.p, h[2]!.p, 0.5), 2 / 3);
        const a0 = v3.sub(A.p, v3.scale(A.n, dj)), a1 = v3.sub(A.p, v3.scale(A.n, di)), b0 = v3.sub(B.p, v3.scale(B.n, dj)), b1 = v3.sub(B.p, v3.scale(B.n, di));
        let n = v3.norm(v3.cross(v3.sub(b0, a0), A.n));
        if (v3.dot(n, v3.sub(c, A.p)) < 0) n = v3.scale(n, -1);
        g.use(reg.wall ?? reg.mat);
        const q = [g.v(a0, n, 0, 0), g.v(b0, n, v3.len(v3.sub(b0, a0)), 0), g.v(b1, n, v3.len(v3.sub(b0, a0)), di - dj), g.v(a1, n, 0, di - dj)];
        const w = v3.dot(v3.cross(v3.sub(b0, a0), v3.sub(b1, a0)), n);
        if (w >= 0) g.tri(q[0]!, q[1]!, q[2]!).tri(q[0]!, q[2]!, q[3]!); else g.tri(q[0]!, q[2]!, q[1]!).tri(q[0]!, q[3]!, q[2]!);
      }
    }
    return this;
  }
}
