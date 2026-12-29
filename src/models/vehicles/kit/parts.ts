/** Small fittings: sweeps, pods, wheels, plates, lettering, mirrors, handles. All built in model space, front = -Z. */
import { Geo, m4, v3, type V2, type V3 } from '../../../core/geo.ts';
import { GLYPH } from './glyphs.ts';
import { VM } from './mats.ts';
import { mix } from './math.ts';

/** Sweep a profile (CCW seen looking along the path) along a path. `flat` keeps profile edges crisp. */
export function sweep(g: Geo, path: V3[], up: V3 | ((i: number) => V3), prof: V2[] | ((t: number) => V2[]), o: { flat?: boolean; caps?: boolean; open?: boolean } = {}): void {
  const n = path.length, flat = o.flat ?? true, rows: { p: V3[]; n: V3[]; t: V3 }[] = [];
  for (let i = 0; i < n; i++) {
    const t = v3.norm(v3.sub(path[Math.min(n - 1, i + 1)]!, path[Math.max(0, i - 1)]!));
    let U = typeof up === 'function' ? up(i) : up;
    U = v3.norm(v3.sub(U, v3.scale(t, v3.dot(U, t))));
    const S = v3.cross(t, U), q = typeof prof === 'function' ? prof(i / (n - 1)) : prof, m = q.length;
    const P = q.map(([a, b]) => v3.add(path[i]!, v3.add(v3.scale(S, a), v3.scale(U, b))));
    const E = q.map((a, k) => { const b = q[(k + 1) % m]!, dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1; return v3.add(v3.scale(S, dy / l), v3.scale(U, -dx / l)); });
    rows.push({ p: P, n: flat ? E : E.map((e, k) => v3.norm(v3.add(e, E[(k + m - 1) % m]!))), t });
  }
  const m = rows[0]!.p.length, edges = o.open ? m - 1 : m;
  for (let k = 0; k < edges; k++) {
    const k1 = (k + 1) % m, id: [number, number][] = rows.map((r, i) => [g.v(r.p[k]!, r.n[k]!, i * 0.05, 0), g.v(r.p[k1]!, flat ? r.n[k]! : r.n[k1]!, i * 0.05, 0.02)]);
    for (let i = 0; i + 1 < n; i++) { const [a, b] = id[i]!, [c, d] = id[i + 1]!; g.tri(a, c, d).tri(a, d, b); }
  }
  if (o.caps ?? true)
    for (const [r, s] of [[rows[0]!, -1], [rows[n - 1]!, 1]] as const) {
      const nn = v3.scale(r.t, s), id = r.p.map((p) => g.v(p, nn));
      for (let k = 1; k + 1 < m; k++) if (s < 0) g.tri(id[0]!, id[k]!, id[k + 1]!); else g.tri(id[0]!, id[k + 1]!, id[k]!);
    }
}
/** Rectangle profile with chamfered corners, CCW. */
export const barProfile = (w: number, h: number, c = 0): V2[] => {
  const x = w / 2, y = h / 2;
  return c ? [[-x + c, -y], [x - c, -y], [x, -y + c], [x, y - c], [x - c, y], [-x + c, y], [-x, y - c], [-x, -y + c]] : [[-x, -y], [x, -y], [x, y], [-x, y]];
};

/** Closed organic form through superelliptic rings; the first and last ring may shrink to a point. */
export interface Ring { c: V3; /** half extents along a and b */ r: V2; a?: V3; b?: V3; /** 2 = ellipse, larger = boxier */ e?: number }
export function pod(g: Geo, rings: Ring[], segs = 10, mat?: (i: number, j: number) => number, crease = false): void {
  const rows = rings.map((q) => {
    const A = q.a ?? [1, 0, 0], B = q.b ?? [0, 1, 0], e = 2 / (q.e ?? 2);
    return Array.from({ length: segs }, (_, i): V3 => {
      const t = (i / segs) * Math.PI * 2, c = Math.cos(t), s = Math.sin(t);
      const x = Math.sign(c) * Math.pow(Math.abs(c), e) * q.r[0], y = Math.sign(s) * Math.pow(Math.abs(s), e) * q.r[1];
      return v3.add(q.c, v3.add(v3.scale(A, x), v3.scale(B, y)));
    });
  });
  // inside a sharp bend neighbouring rings would pass through each other: let them meet in one crease
  if (crease)
    for (let j = 0; j + 1 < rows.length; j++) {
      const t = v3.sub(rings[j + 1]!.c, rings[j]!.c);
      for (let i = 0; i < segs; i++) { const p = rows[j]![i]!, q = rows[j + 1]![i]!; if (v3.dot(v3.sub(q, p), t) <= 0) rows[j]![i] = rows[j + 1]![i] = v3.lerp(p, q, 0.5); }
    }
  // orientation from the enclosed volume
  let vol = 0;
  const o = rings[0]!.c;
  for (let j = 0; j + 1 < rows.length; j++)
    for (let i = 0; i < segs; i++) {
      const a = v3.sub(rows[j]![i]!, o), b = v3.sub(rows[j]![(i + 1) % segs]!, o), c = v3.sub(rows[j + 1]![(i + 1) % segs]!, o), d = v3.sub(rows[j + 1]![i]!, o);
      vol += v3.dot(a, v3.cross(b, c)) + v3.dot(a, v3.cross(c, d));
    }
  g.loft(rows, { closed: true, flip: vol < 0, ...(mat ? { mat } : {}) });
}

/** Organic limb: elliptical sections [x, y, z, half width, half depth] along a spine, rounded off at both ends. `side` = direction of the width. */
export function limb(g: Geo, s: [number, number, number, number, number][], segs: number, side: V3 = [1, 0, 0], e = 2, /** Ends hidden inside something else need no cap. */ open: [boolean, boolean] = [false, false]): void {
  const n = s.length, P = (i: number): V3 => [s[i]![0], s[i]![1], s[i]![2]], rings: Ring[] = [];
  const ring = (i: number, k: number, along: number): Ring => {
    const t = v3.norm(v3.sub(P(Math.min(n - 1, i + 1)), P(Math.max(0, i - 1)))), a = v3.norm(v3.sub(side, v3.scale(t, v3.dot(side, t))));
    return { c: v3.add(P(i), v3.scale(t, along)), r: [s[i]![3] * k, s[i]![4] * k], a, b: v3.cross(t, a), e };
  };
  const d0 = Math.min(s[0]![3], s[0]![4]), d1 = Math.min(s[n - 1]![3], s[n - 1]![4]);
  // the coarsest limbs are open tubes: their ends sit inside the body or a shoe
  if (segs < 4) { for (let i = 0; i < n; i++) rings.push(ring(i, 1.1, 0)); pod(g, rings, segs); return; }
  if (!open[0]) rings.push(ring(0, 0.01, -d0 * 0.62), ...(segs > 5 ? [ring(0, 0.68, -d0 * 0.45)] : []));
  for (let i = 0; i < n; i++) rings.push(ring(i, 1, 0));
  if (!open[1]) rings.push(...(segs > 5 ? [ring(n - 1, 0.68, d1 * 0.45)] : []), ring(n - 1, 0.01, d1 * 0.62));
  pod(g, rings, segs, undefined, true);
}

// --- lettering --------------------------------------------------------------------------------------------------------
/** Stroke quads of a word in the plane (x along the reading direction, y up), centred on the origin; h = cap height. The narrow I moves closer to its neighbours. */
export function strokes(s: string, h: number, stroke = 0.16, track = 0.82, sx = 1): V2[][] {
  const at: number[] = [], out: V2[][] = [], k = 1 - stroke;
  let x = 0; for (const c of s) { const cut = c === 'I' ? 0.18 : 0; at.push(x - cut); x += track - 2 * cut; }
  const w = (x - track + 0.6) * sx;
  [...s].forEach((c, i) => {
    for (const [x0, y0, x1, y1] of GLYPH[c] ?? []) {
      const ax = ((at[i]! + x0!) * sx - w / 2) * h, bx = ((at[i]! + x1!) * sx - w / 2) * h, ay = (y0! * k + stroke / 2 - 0.5) * h, by = (y1! * k + stroke / 2 - 0.5) * h;
      const dx = bx - ax, dy = by - ay, l = Math.hypot(dx, dy) || 1, ex = ((dx / l) * stroke * h) / 2, ey = ((dy / l) * stroke * h) / 2;
      out.push([[ax - ex + ey, ay - ey - ex], [bx + ex + ey, by + ey - ex], [bx + ex - ey, by + ey + ex], [ax - ex - ey, ay - ey + ex]]);
    }
  });
  return out;
}
/** Plain stroke text on a plane: `o` = centre, `r` = reading direction, `u` = up, h = cap height. */
export function text(g: Geo, s: string, o: V3, r: V3, u: V3, h: number, stroke = 0.16, track = 0.82, sx = 1): void {
  const n = v3.cross(r, u);
  for (const q of strokes(s, h, stroke, track, sx)) {
    const P = q.map(([x, y]) => v3.add(o, v3.add(v3.scale(r, x), v3.scale(u, y)))) as [V3, V3, V3, V3];
    if (v3.dot(v3.cross(v3.sub(P[1], P[0]), v3.sub(P[3], P[0])), n) > 0) g.quad(...P); else g.quad(P[3], P[2], P[1], P[0]);
  }
}

/** Licence plate (305 × 152 mm), centre c, facing n. What it says is drawn by plates.wgsl from the vehicle's own number; `s` selects the PURRARI vanity plate or shows whether it works for its living (two letters and five digits), is electric (GV and more) or neither. */
export function plate(g: Geo, c: V3, n: V3, s: string, lod: number, face = VM.plate): void {
  const r = v3.norm(v3.cross([0, 1, 0], n)), u = v3.cross(n, r), w = 0.1525, h = 0.076, P = (x: number, y: number, d: number): V3 => v3.add(c, v3.add(v3.add(v3.scale(r, x), v3.scale(u, y)), v3.scale(n, d))), k = s === 'PURRARI' ? -2 : /^GV/.test(s) ? 4 : /^[A-Z]{4}/.test(s) ? 0 : 2;
  g.use(face).quad(P(-w, -h, 0.004), P(w, -h, 0.004), P(w, h, 0.004), P(-w, h, 0.004), [[k, 0], [k + 1, 0], [k + 1, 1], [k, 1]]);
  if (lod) return;
  g.use(VM.gap);
  const e = 0.006, q = (a: V3, b: V3, cc: V3, d: V3) => g.quad(a, b, cc, d);
  q(P(-w - e, -h - e, 0), P(w + e, -h - e, 0), P(w, -h, 0.004), P(-w, -h, 0.004));
  q(P(w + e, -h - e, 0), P(w + e, h + e, 0), P(w, h, 0.004), P(w, -h, 0.004));
  q(P(w + e, h + e, 0), P(-w - e, h + e, 0), P(-w, h, 0.004), P(w, h, 0.004));
  q(P(-w - e, h + e, 0), P(-w - e, -h - e, 0), P(-w, -h, 0.004), P(-w, h, 0.004));
}

/** The brake lamp in the middle, on whatever lies at c facing n: a strip w wide in a black frame. */
export function stopLamp(g: Geo, c: V3, n: V3, w: number, lod: number): void {
  const r = v3.norm(v3.cross([0, 1, 0], n)), u = v3.cross(n, r), P = (x: number, y: number, d: number): V3 => v3.add(c, v3.add(v3.add(v3.scale(r, x), v3.scale(u, y)), v3.scale(n, d))), strip = (a: number, h: number, d: number) => g.quad(P(-a, -h, d), P(a, -h, d), P(a, h, d), P(-a, h, d));
  if (!lod) { g.use(VM.gloss); strip(w / 2 + 0.012, 0.015, 0.004); } g.use(VM.stop); strip(w / 2, 0.009, lod ? 0.006 : 0.007);
}

// --- wheels -----------------------------------------------------------------------------------------------------------
export interface WheelStyle {
  /** Tyre outer radius, section width, visible rim radius. */ r: number; w: number; rim: number;
  kind: 'multi' | 'twin' | 'five' | 'steel' | 'dually' | 'hub' | /** smooth cover with narrow slots */ 'aero';
  dark?: boolean;
  /** Every car has the finish that its buyer chose. */ own?: boolean;
  /** Machined spoke faces on dark five-spoke wheels. */ polished?: boolean;
  /** Colour of the centre cap, when different from the rim. */ centre?: number;
  /** Pressed wheels: a bright cap in the middle and five large openings. */ cap?: boolean;
}
/** Revolve a profile [axial x, radius] about the X axis; list it so that the outside is on the left when walking along it. */
export function revolve(g: Geo, prof: V2[], n: number, smooth = true): void {
  const N = prof.map((p, i) => {
    const a = prof[Math.max(0, i - 1)]!, b = prof[Math.min(prof.length - 1, i + 1)]!, dx = b[0] - a[0], dr = b[1] - a[1], l = Math.hypot(dx, dr) || 1;
    return [-dr / l, dx / l] as V2;
  });
  const put = (p: V2, q: V2, a: number) => { const c = Math.cos(a), t = Math.sin(a); return g.v([p[0], p[1] * t, p[1] * c], [q[0], q[1] * t, q[1] * c], a * p[1], p[0]); };
  for (let k = 0; k + 1 < prof.length; k++) {
    const p = prof[k]!, q = prof[k + 1]!, dx = q[0] - p[0], dr = q[1] - p[1], l = Math.hypot(dx, dr) || 1, f: V2 = [-dr / l, dx / l], id: [number, number][] = [];
    // no smoothing across an edge sharper than a right angle, and the way round comes from the face itself
    const soft = (m: V2) => (smooth && m[0] * f[0] + m[1] * f[1] > 0 ? m : f);
    for (let i = 0; i <= n; i++) { const a = -Math.PI / 2 + (i / n) * Math.PI * 2; id.push([put(p, soft(N[k]!), a), put(q, soft(N[k + 1]!), a)]); }
    for (let i = 0; i < n; i++) {
      const [a, b] = id[i]!, [c, d] = id[i + 1]!, P = (j: number): V3 => [g.pos[j * 3]!, g.pos[j * 3 + 1]!, g.pos[j * 3 + 2]!], t = -Math.PI / 2 + ((i + 0.5) / n) * Math.PI * 2, nn: V3 = [f[0], f[1] * Math.sin(t), f[1] * Math.cos(t)];
      const s1 = v3.dot(v3.cross(v3.sub(P(c), P(a)), v3.sub(P(d), P(a))), nn) + v3.dot(v3.cross(v3.sub(P(d), P(a)), v3.sub(P(b), P(a))), nn);
      const e1 = p[1] < 1e-5, e2 = q[1] < 1e-5;
      if (s1 >= 0) { if (!e1) g.tri(a, c, d); if (!e2) g.tri(a, d, b); } else { if (!e1) g.tri(a, d, c); if (!e2) g.tri(a, b, d); }
    }
  }
}
/** Wheel centred on the origin, axis X, outer face towards +X. */
export function wheel(s: WheelStyle, lod: number): Geo {
  const g = new Geo(), { r, w, rim } = s, hw = w / 2, seg = lod === 0 ? 22 : lod === 1 ? 14 : 8, metal = s.own ? (s.dark ? VM.rimDark : VM.rim) : s.dark ? VM.alloyDark : VM.alloy;
  const spin = (prof: V2[], n = seg, smooth = true) => revolve(g, prof, n, smooth);
  if (lod === 2) {
    const disc = (x: number, q: number, n: number, m: number) => { g.use(m); const P = (i: number): V3 => [x, Math.sin((i / n) * Math.PI * 2) * q, Math.cos((i / n) * Math.PI * 2) * q]; for (let i = 1; i + 1 < n; i++) g.face3(P(0), P(i + 1), P(i)); };
    disc(hw, r, 8, VM.rubber); disc(hw + 0.006, rim * 0.9, 5, s.own ? metal : s.dark ? VM.alloyDark : VM.steel);
    return g;
  }
  // tyre: tread, rounded shoulder, bulging sidewall, bead
  g.use(VM.rubber);
  const bead = rim + 0.004;
  if (lod === 0) spin([[-hw * 0.9, r - 0.012], [hw * 0.7, r], [hw * 0.92, r - 0.018], [hw, mix(bead, r, 0.5)], [hw * 0.86, bead]]);
  else spin([[-hw * 0.8, r], [hw * 0.74, r], [hw * 0.98, r - 0.035], [hw * 0.88, bead]]);
  if (lod === 0) spin([[-hw * 0.9, 0], [-hw * 0.9, r - 0.013]], 11, false); else spin([[-hw * 0.8, 0], [-hw * 0.8, r]], seg, false);
  if (s.kind === 'steel' || s.kind === 'dually' || s.kind === 'hub') {
    // pressed disc: rim lip, well, dished centre with hand holes, hub
    const out = s.kind === 'dually' ? hw * 0.2 : hw * 0.62, depth = s.kind === 'dually' ? -0.055 : 0.012;
    g.use(metal);
    if (lod === 0) spin([[hw * 0.92, rim - 0.001], [hw * 0.84, rim - 0.014], [out - 0.035, rim * 0.8], [out + 0.012, rim * 0.6], [out + depth, rim * 0.37]], 20);
    else spin([[hw * 0.88, bead], [out - 0.02, rim * 0.8], [out + depth, rim * 0.4], [out + 0.045, rim * 0.16], [out + 0.045, 0]], 9);
    if (lod) return g;
    if (s.kind === 'hub') {
      g.use(VM.alloy); spin([[out + depth, rim * 0.38], [out + 0.03, rim * 0.32], [out + 0.034, 0]], 14);
    } else {
      g.use(s.kind === 'dually' ? VM.steel : s.cap ? VM.alloy : metal);
      spin([[out + depth, rim * 0.38], [out + 0.034, rim * 0.24], [out + 0.052, rim * 0.18], [out + 0.052, 0]], 10);
    }
    const holes = s.kind === 'dually' ? 8 : s.cap ? 5 : 10, wide = s.cap ? 2.3 : 1;
    g.use(VM.gap);
    for (let i = 0; i < holes; i++) {
      const a = (i / holes) * Math.PI * 2, c = Math.cos(a), t = Math.sin(a), m = rim * 0.7, x0 = out - 0.0085;
      const e: V3 = [0, t, c], f: V3 = [0, c, -t], q = (u: number, v: number): V3 => v3.add([x0 + (v > 0 ? -0.014 : 0.013), 0, 0], v3.add(v3.scale(e, m + v), v3.scale(f, u)));
      g.quad(q(0.021 * wide, -0.017), q(0.024 * wide, 0.017), q(-0.024 * wide, 0.017), q(-0.021 * wide, -0.017));
    }
    if (s.kind === 'steel' && !s.cap) {
      g.use(VM.steel);
      for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2 + 0.3, m = rim * 0.27; g.cylinder([out + 0.022, Math.sin(a) * m, Math.cos(a) * m], [out + 0.045, Math.sin(a) * m, Math.cos(a) * m], 0.012, 0.009, 4, 'top'); }
    }
    return g;
  }
  if (s.kind === 'aero') {
    const n = lod ? 10 : 20, m = 7, xo = hw * 0.8, xi = hw * 0.7; g.use(VM.alloy); spin([[hw * 0.88, bead], [hw * 0.84, rim - 0.012]], seg);
    g.use(s.own ? VM.rimDark : VM.alloyDark); spin([[hw * 0.84, rim - 0.012], [xo, rim * 0.86], [xi, rim * 0.34], [xi + 0.006, rim * 0.2], [xi + 0.006, 0]], n); if (lod) return g;
    // slots, swept back, between broad flat blades; a light ring picks out the edge of each
    for (let i = 0; i < m; i++) { const a = (i / m) * Math.PI * 2, at = (q: number, t: number, d: number): V3 => { const c = a + t; return [mix(xi, xo, (q - 0.34) / 0.52) + d, Math.sin(c) * rim * q, Math.cos(c) * rim * q]; }; g.use(VM.gap).quad(at(0.42, 0.1, 0.0035), at(0.84, 0.34, 0.0035), at(0.84, -0.04, 0.0035), at(0.42, 0.0, 0.0035)); g.use(VM.alloy).quad(at(0.42, 0.0, 0.0045), at(0.84, -0.04, 0.0045), at(0.84, -0.085, 0.0045), at(0.42, -0.05, 0.0045)); }
    return g;
  }
  // alloy: lip, barrel, brake disc, spokes
  g.use(metal);
  if (lod === 0) {
    spin([[hw * 0.86, bead], [hw * 0.87, rim - 0.014]]);
    g.use(VM.alloyDark); spin([[hw * 0.84, rim - 0.014], [-hw * 0.35, rim - 0.035]], 16);
    g.use(VM.steel); spin([[hw * 0.12, rim * 0.72], [hw * 0.12, rim * 0.3]], 14, false);
    g.use(VM.gap); spin([[-hw * 0.35, rim - 0.03], [-hw * 0.3, 0]], 10, false);
  } else {
    spin([[hw * 0.88, bead], [hw * 0.84, rim - 0.018]]);
    g.use(VM.alloyDark); spin([[hw * 0.4, rim], [hw * 0.4, 0]], 12, false);
  }
  g.use(metal);
  const x1 = hw * 0.83, xh = hw * 0.74, rh = rim * 0.2, ro = rim - 0.008;
  const spoke = (a0: number, a1: number, wi: number, wo: number, d: number) => {
    const e = (a: number): V3 => [0, Math.sin(a), Math.cos(a)], f = (a: number): V3 => [0, Math.cos(a), -Math.sin(a)];
    const at = (t: number, s1: number, x: number): V3 => { const a = mix(a0, a1, t), rr = mix(rh, ro, t); return v3.add([x, 0, 0], v3.add(v3.scale(e(a), rr), v3.scale(f(a), s1 * mix(wi, wo, t)))); };
    const X = (t: number) => mix(xh, x1, t * t) - 0.012 * Math.sin(t * Math.PI);
    if (lod) { g.quad(at(0, 1, X(0)), at(1, 1, X(1)), at(1, -1, X(1)), at(0, -1, X(0))); return; }
    const ts = [0, 0.55, 1];
    for (let i = 0; i < 2; i++) {
      const t0 = ts[i]!, t1 = ts[i + 1]!;
      g.quad(at(t0, 0.72, X(t0)), at(t1, 0.72, X(t1)), at(t1, -0.72, X(t1)), at(t0, -0.72, X(t0)));
      g.quad(at(t0, 1, X(t0) - d), at(t1, 1, X(t1) - d), at(t1, 0.72, X(t1)), at(t0, 0.72, X(t0)));
      g.quad(at(t0, -0.72, X(t0)), at(t1, -0.72, X(t1)), at(t1, -1, X(t1) - d), at(t0, -1, X(t0) - d));
    }
  };
  const tau = Math.PI * 2;
  if (s.kind === 'multi') { const n = lod ? 5 : 10; for (let i = 0; i < n; i++) spoke((i / n) * tau, (i / n) * tau, lod ? 0.02 : 0.013, lod ? 0.036 : 0.017, 0.03); }
  else if (s.kind === 'twin') { for (let i = 0; i < 5; i++) { const a = (i / 5) * tau; if (lod) spoke(a, a, 0.03, 0.05, 0); else { spoke(a - 0.12, a - 0.2, 0.012, 0.015, 0.032); spoke(a + 0.12, a + 0.2, 0.012, 0.015, 0.032); } } }
  else for (let i = 0; i < 5; i++) { const a = (i / 5) * tau; spoke(a, a + (lod ? 0 : 0.1), 0.026, 0.038, 0.035); }
  spin(lod ? [[xh, rh * 1.25], [xh + 0.004, 0]] : [[xh - 0.02, rh * 1.3], [xh + 0.002, rh * 1.18], [xh + 0.004, rh * 0.62]], lod ? 8 : 12, false);
  if (!lod) { g.use(s.centre ?? VM.alloyDark); spin([[xh + 0.004, rh * 0.62], [xh + 0.009, 0]], 10, false); }
  return g;
}
/** Place a wheel; side +1 = right (outer face +X), -1 = left. */
export function mount(g: Geo, w: Geo, x: number, y: number, z: number, side: 1 | -1, steer: boolean, r: number): void {
  g.beginPart({ kind: steer ? 'steer' : 'wheel', pivot: [side * x, y, z], radius: r });
  g.append(w, side > 0 ? m4.translate(x, y, z) : m4.mul(m4.translate(-x, y, z), m4.scale(-1, 1, 1)));
  g.endPart();
}

/** Door mirror for the right side at p (inner end); mirror the result for the left. */
export function mirror(g: Geo, p: V3, size: V3, shell: number, blink: number, lod: number, round = 20): void {
  const [w, h, d] = size, c: V3 = [p[0] + w * 0.5 + 0.02, p[1] + h * 0.46, p[2]], seg = lod ? 6 : round;
  const ring = (dz: number, s: number, e: number, ox = 0): Ring => ({ c: [c[0] + ox, c[1], c[2] + dz], r: [w * 0.5 * s, h * 0.5 * s], e });
  // nose cap → rear lip → black bezel turning inwards
  const rings = lod
    ? [ring(-d * 0.52, 0.001, 2.4), ring(-d * 0.2, 0.92, 2.8), ring(d * 0.42, 1, 3.2)]
    : [ring(-d * 0.6, 0.001, 2, 0.008), ring(-d * 0.585, 0.24, 2.1, 0.007), ring(-d * 0.53, 0.46, 2.2, 0.005), ring(-d * 0.42, 0.68, 2.4, 0.003), ring(-d * 0.26, 0.85, 2.6, 0.001), ring(-d * 0.04, 0.96, 2.8), ring(d * 0.42, 1, 3), ring(d * 0.38, 0.88, 3.2)];
  g.use(shell); pod(g, rings, seg, lod ? undefined : (_, j) => (j >= 6 ? VM.trim : shell));
  // glass, set in a black bezel
  const gz = c[2] + d * (lod ? 0.42 : 0.37), k = lod ? 0.98 : 0.87, n = seg, rim: number[] = [];
  const face: V3 = [0, 0, 1]; g.use(lod ? VM.trim : VM.mirror);
  const o = g.v([c[0], c[1], gz], face);
  for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2, e = 2 / 3.4, co = Math.cos(a), si = Math.sin(a); rim.push(g.v([c[0] + Math.sign(co) * Math.pow(Math.abs(co), e) * w * 0.5 * k, c[1] + Math.sign(si) * Math.pow(Math.abs(si), e) * h * 0.5 * k, gz], face)); }
  for (let i = 0; i < n; i++) g.tri(o, rim[i]!, rim[(i + 1) % n]!);
  if (lod) return;
  // foot, and a repeater strip wrapping the outer corner
  g.use(VM.trim);
  sweep(g, [[p[0] - 0.03, p[1] - 0.012, p[2] + 0.01], [p[0] + 0.03, p[1] + 0.012, p[2] + 0.004], [p[0] + 0.07, p[1] + h * 0.18, p[2]]], [0, 1, 0], barProfile(d * 0.5, 0.032), { flat: true });
  g.use(blink);
  sweep(g, [[c[0] + w * 0.12, c[1] - h * 0.02, c[2] - d * 0.5], [c[0] + w * 0.34, c[1] - h * 0.02, c[2] - d * 0.33], [c[0] + w * 0.475, c[1] - h * 0.02, c[2] - d * 0.02]], [0, 1, 0], barProfile(0.012, 0.012), {});
}

/** Pull-type door handle, on a skin point with normal n, running along z. */
export function handle(g: Geo, p: V3, n: V3, len: number, mat: number, lod: number): void {
  if (lod) return;
  g.use(mat);
  const o = (z: number, out: number): V3 => [p[0] + n[0] * out, p[1] + n[1] * out - z * 0.01, p[2] + z];
  const h = len / 2;
  sweep(g, [o(-h, 0), o(-h * 0.86, 0.026), o(-h * 0.3, 0.034), o(h * 0.3, 0.034), o(h * 0.86, 0.027), o(h, 0)], n, (t) => { const e = Math.min(1, Math.min(t, 1 - t) * 5); const w = (0.021 + 0.007 * e) / 2; return [[w, -0.012], [w * 0.9, 0.003], [0, 0.007], [-w * 0.9, 0.003], [-w, -0.012]]; }, { flat: false, caps: false, open: true });
}
