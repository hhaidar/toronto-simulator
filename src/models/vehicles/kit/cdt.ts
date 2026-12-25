/**
 * Small constrained Delaunay triangulator (incremental insertion + Sloan edge recovery). Input must be free of crossing
 * constraints and of points lying on constraints – patch.ts prepares that. Deterministic, no dependencies.
 */
export function cdt(xy: ArrayLike<number>, segs: ArrayLike<number>): number[] {
  const n = xy.length / 2;
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (let i = 0; i < n; i++) {
    const x = xy[i * 2]!, y = xy[i * 2 + 1]!;
    if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
  }
  const size = Math.max(x1 - x0, y1 - y0, 1e-6), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  const X = new Float64Array(n + 3), Y = new Float64Array(n + 3);
  for (let i = 0; i < n; i++) { X[i] = xy[i * 2]!; Y[i] = xy[i * 2 + 1]!; }
  X[n] = cx - 40 * size; Y[n] = cy - 25 * size;
  X[n + 1] = cx + 40 * size; Y[n + 1] = cy - 25 * size;
  X[n + 2] = cx; Y[n + 2] = cy + 50 * size;

  const T = new Int32Array((2 * n + 8) * 3), A = new Int32Array((2 * n + 8) * 3).fill(-1), vt = new Int32Array(n + 3);
  let nt = 0;
  const EPS = 1e-13 * size * size;
  const orient = (a: number, b: number, c: number) => (X[b]! - X[a]!) * (Y[c]! - Y[a]!) - (Y[b]! - Y[a]!) * (X[c]! - X[a]!);
  const inCircle = (a: number, b: number, c: number, p: number) => {
    const ax = X[a]! - X[p]!, ay = Y[a]! - Y[p]!, bx = X[b]! - X[p]!, by = Y[b]! - Y[p]!, qx = X[c]! - X[p]!, qy = Y[c]! - Y[p]!;
    const A2 = ax * ax + ay * ay, B2 = bx * bx + by * by, C2 = qx * qx + qy * qy;
    const det = ax * (by * C2 - B2 * qy) - ay * (bx * C2 - B2 * qx) + A2 * (bx * qy - by * qx);
    return det > 1e-12 * (A2 + B2 + C2) * (Math.abs(ax * by) + Math.abs(ay * bx) + Math.abs(bx * qy) + Math.abs(by * qx) + 1e-300);
  };
  const tri = (t: number, a: number, b: number, c: number, na: number, nb: number, nc: number) => {
    T[t * 3] = a; T[t * 3 + 1] = b; T[t * 3 + 2] = c;
    A[t * 3] = na; A[t * 3 + 1] = nb; A[t * 3 + 2] = nc;
    vt[a] = t; vt[b] = t; vt[c] = t;
  };
  const relink = (t: number, from: number, to: number) => {
    if (t < 0) return;
    for (let k = 0; k < 3; k++) if (A[t * 3 + k] === from) { A[t * 3 + k] = to; return; }
  };
  tri(nt++, n, n + 1, n + 2, -1, -1, -1);

  // insertion order: serpentine bins for short walks
  const bins = Math.max(1, Math.round(Math.sqrt(n / 4))), order = Array.from({ length: n }, (_, i) => i);
  const key = (i: number) => {
    const r = Math.min(bins - 1, Math.floor(((Y[i]! - y0) / size) * bins)), c = Math.min(bins - 1, Math.floor(((X[i]! - x0) / size) * bins));
    return r * bins + (r & 1 ? bins - 1 - c : c);
  };
  const keys = order.map(key);
  order.sort((a, b) => keys[a]! - keys[b]! || a - b);

  const stack: number[] = [];
  const legalise = (p: number) => {
    while (stack.length) {
      const t = stack.pop()!, o = A[t * 3]!;
      if (o < 0) continue;
      let j = 0;
      while (A[o * 3 + j] !== t) j++;
      const d = T[o * 3 + ((j + 2) % 3)]!, a = T[t * 3]!, b = T[t * 3 + 1]!;
      if (!inCircle(a, b, p, d)) continue;
      const n1 = A[t * 3 + 1]!, n2 = A[t * 3 + 2]!, m1 = A[o * 3 + ((j + 1) % 3)]!, m2 = A[o * 3 + ((j + 2) % 3)]!;
      tri(t, a, d, p, m1, o, n2);
      tri(o, d, b, p, m2, n1, t);
      relink(m1, o, t); relink(n1, t, o);
      stack.push(t, o);
    }
  };
  let last = 0;
  for (const p of order) {
    let t = last, edge = -1;
    for (let guard = 0; ; guard++) {
      edge = -1;
      let moved = false;
      for (let k = 0; k < 3; k++) {
        const q = orient(T[t * 3 + k]!, T[t * 3 + ((k + 1) % 3)]!, p);
        if (q < -EPS) { t = A[t * 3 + k]!; moved = true; break; }
        if (q <= EPS) edge = k;
      }
      if (!moved) break;
      if (t < 0 || guard > nt + 100) throw new Error('cdt: point location failed');
    }
    if (edge < 0) {
      const a = T[t * 3]!, b = T[t * 3 + 1]!, c = T[t * 3 + 2]!, na = A[t * 3]!, nb = A[t * 3 + 1]!, nc = A[t * 3 + 2]!, u = nt++, v = nt++;
      tri(t, a, b, p, na, u, v);
      tri(u, b, c, p, nb, v, t);
      tri(v, c, a, p, nc, t, u);
      relink(nb, t, u); relink(nc, t, v);
      stack.push(t, u, v);
    } else {
      const o = A[t * 3 + edge]!, a = T[t * 3 + edge]!, b = T[t * 3 + ((edge + 1) % 3)]!, c = T[t * 3 + ((edge + 2) % 3)]!;
      const nbc = A[t * 3 + ((edge + 1) % 3)]!, nca = A[t * 3 + ((edge + 2) % 3)]!;
      let j = 0;
      while (A[o * 3 + j] !== t) j++;
      const d = T[o * 3 + ((j + 2) % 3)]!, nad = A[o * 3 + ((j + 1) % 3)]!, ndb = A[o * 3 + ((j + 2) % 3)]!, u = nt++, v = nt++;
      tri(t, c, a, p, nca, o, u);
      tri(u, b, c, p, nbc, t, v);
      tri(o, a, d, p, nad, v, t);
      tri(v, d, b, p, ndb, u, o);
      relink(nbc, t, u); relink(ndb, o, v);
      stack.push(t, u, o, v);
    }
    legalise(p);
    last = vt[p]!;
  }

  // --- recover constraint edges -------------------------------------------------------------------------------------
  const N = n + 3, ek = (a: number, b: number) => (a < b ? a * N + b : b * N + a), fixed = new Set<number>();
  /** Triangle and slot k with T[k] = u, T[k+1] = v, or -1. */
  const findEdge = (u: number, v: number): number => {
    const s = vt[u]!;
    let t = s;
    do {
      const i = T[t * 3] === u ? 0 : T[t * 3 + 1] === u ? 1 : 2;
      if (T[t * 3 + ((i + 1) % 3)] === v) return t * 3 + i;
      t = A[t * 3 + ((i + 2) % 3)]!;
    } while (t !== s && t >= 0);
    return -1;
  };
  /** Flip the edge u-v (slot e as returned by findEdge); returns the new diagonal. */
  const flip = (e: number): [number, number] => {
    const t = (e / 3) | 0, k = e % 3, a = T[e]!, b = T[t * 3 + ((k + 1) % 3)]!, p = T[t * 3 + ((k + 2) % 3)]!;
    const o = A[e]!, n1 = A[t * 3 + ((k + 1) % 3)]!, n2 = A[t * 3 + ((k + 2) % 3)]!;
    let j = 0;
    while (A[o * 3 + j] !== t) j++;
    const d = T[o * 3 + ((j + 2) % 3)]!, m1 = A[o * 3 + ((j + 1) % 3)]!, m2 = A[o * 3 + ((j + 2) % 3)]!;
    tri(t, a, d, p, m1, o, n2);
    tri(o, d, b, p, m2, n1, t);
    relink(m1, o, t); relink(n1, t, o);
    return [p, d];
  };
  const crosses = (a: number, b: number, u: number, v: number) => {
    if (u === a || u === b || v === a || v === b) return false;
    return orient(a, b, u) > 0 !== orient(a, b, v) > 0 && orient(u, v, a) > 0 !== orient(u, v, b) > 0;
  };
  const insert = (a: number, b: number, depth = 0): void => {
    if (a === b || depth > 40) return;
    if (findEdge(a, b) >= 0) { fixed.add(ek(a, b)); return; }
    // first triangle around a whose opposite edge is crossed by a→b
    let t = vt[a]!, u = -1, v = -1;
    const s = t;
    do {
      const i = T[t * 3] === a ? 0 : T[t * 3 + 1] === a ? 1 : 2, p = T[t * 3 + ((i + 1) % 3)]!, q = T[t * 3 + ((i + 2) % 3)]!;
      const op = orient(a, b, p), oq = orient(a, b, q);
      const ahead = (r: number) => (X[r]! - X[a]!) * (X[b]! - X[a]!) + (Y[r]! - Y[a]!) * (Y[b]! - Y[a]!) > 0;
      if (Math.abs(op) <= EPS && ahead(p)) { insert(a, p, depth + 1); insert(p, b, depth + 1); return; }
      if (Math.abs(oq) <= EPS && ahead(q)) { insert(a, q, depth + 1); insert(q, b, depth + 1); return; }
      if (op < 0 && oq > 0) { u = p; v = q; break; }
      t = A[t * 3 + ((i + 2) % 3)]!;
    } while (t !== s && t >= 0);
    if (u < 0) return;
    const queue: [number, number][] = [[u, v]];
    // walk the corridor
    for (let guard = 0; guard < nt; guard++) {
      const e = findEdge(u, v), o = A[e]!;
      let j = 0;
      while (A[o * 3 + j] !== ((e / 3) | 0)) j++;
      const d = T[o * 3 + ((j + 2) % 3)]!;
      if (d === b) break;
      const od = orient(a, b, d);
      if (Math.abs(od) <= EPS) { insert(a, d, depth + 1); insert(d, b, depth + 1); return; }
      if (od > 0) v = d; else u = d;
      queue.push([u, v]);
    }
    const fresh: [number, number][] = [];
    for (let guard = 0; queue.length && guard < 20000; guard++) {
      const [p, q] = queue.shift()!, e = findEdge(p, q);
      if (e < 0) continue;
      const tt = (e / 3) | 0, w = T[tt * 3 + (((e % 3) + 2) % 3)]!, o = A[e]!;
      let j = 0;
      while (A[o * 3 + j] !== tt) j++;
      const d = T[o * 3 + ((j + 2) % 3)]!;
      // strictly convex quad p-d-q-w ?
      if (orient(p, d, w) > EPS && orient(d, q, w) > EPS) {
        const diag = flip(e);
        if (crosses(a, b, diag[0], diag[1])) queue.push(diag); else fresh.push(diag);
      } else queue.push([p, q]);
    }
    fixed.add(ek(a, b));
    for (let pass = 0, swapped = true; swapped && pass < 12; pass++) {
      swapped = false;
      for (let i = 0; i < fresh.length; i++) {
        const [p, q] = fresh[i]!;
        if (fixed.has(ek(p, q))) continue;
        const e = findEdge(p, q);
        if (e < 0) continue;
        const tt = (e / 3) | 0, w = T[tt * 3 + (((e % 3) + 2) % 3)]!, o = A[e]!;
        if (o < 0) continue;
        let j = 0;
        while (A[o * 3 + j] !== tt) j++;
        const d = T[o * 3 + ((j + 2) % 3)]!;
        if (inCircle(p, q, w, d) && orient(p, d, w) > EPS && orient(d, q, w) > EPS) { fresh[i] = flip(e); swapped = true; }
      }
    }
  };
  for (let i = 0; i < segs.length; i += 2) insert(segs[i]!, segs[i + 1]!);

  const out: number[] = [];
  for (let t = 0; t < nt; t++) if (T[t * 3]! < n && T[t * 3 + 1]! < n && T[t * 3 + 2]! < n) out.push(T[t * 3]!, T[t * 3 + 1]!, T[t * 3 + 2]!);
  return out;
}
