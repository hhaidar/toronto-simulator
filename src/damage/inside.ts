/** What is behind a bumper, below a hood and in a trunk: only built once something is broken and lets one look in. */
import { Geo, type V3 } from '../core/geo.ts';
import { type Mesh, meshOf } from './crush.ts';
import { DM } from './mats.ts';
import { type Base, halfAt, lidAt, noseAt, OF, rimAt, tailAt } from './parts.ts';

const tagged = (g: Geo, of: number): Mesh => { const m = meshOf(g); m.of.fill(of); return m; };

/** A dark wall that follows the outline a hand's breadth behind the bumper, the beam in front of it, and what else hangs there. */
function behind(b: Base, rear: boolean, plain: boolean): Geo {
  const p = b.plan, H = p.hull, g = new Geo(), way = rear ? 1 : -1, end = (x: number): number => (rear ? tailAt(p, x) : noseAt(p, x)), top = (rear ? p.yR : p.yF) + 0.015, low = p.low + 0.02, axle = rear ? H.zR : H.zF, xc = H.hw - 0.24, pts: [number, number][] = [];
  const deep = rear ? 0.17 : 0.2; for (let i = 0; i <= 6; i++) { const x = (xc * i) / 6; pts.push([x * 0.97, end(x) - way * deep]); } const z0 = end(xc) - way * (deep + 0.02), z1 = axle + way * (H.arch - 0.02); for (let i = 1; i <= 4; i++) { const z = z0 + ((z1 - z0) * i) / 4; pts.push([Math.max(xc, halfAt(p, z) - 0.075), z]); }
  g.use(DM.dark); for (const s of [1, -1]) for (let i = 0; i + 1 < pts.length; i++) { const a = pts[i]!, c = pts[i + 1]!, A: V3 = [a[0] * s, low, a[1]], B: V3 = [c[0] * s, low, c[1]], C: V3 = [c[0] * s, top, c[1]], D: V3 = [a[0] * s, top, a[1]]; if ((s > 0) === rear) g.quad(A, B, C, D); else g.quad(B, A, D, C); }
  if (plain) return g;
  const y = (low + top) / 2 + 0.035, beam = (m: number, near: number, far: number, h: number, half: number, up = 0): void => { // bowed like the bumper before it
    g.use(m); const n = 8; for (let i = 0; i < n; i++) { const x0 = -half + (2 * half * i) / n, x1 = -half + (2 * half * (i + 1)) / n, f0 = end(x0) - way * near, f1 = end(x1) - way * near, b0 = end(x0) - way * far, b1 = end(x1) - way * far, l = y + up - h / 2, u = y + up + h / 2, Q = (a: V3, c: V3, d: V3, e: V3): void => { if (rear) g.quad(a, c, d, e); else g.quad(c, a, e, d); }; Q([x0, l, f0], [x1, l, f1], [x1, u, f1], [x0, u, f0]); Q([x0, u, f0], [x1, u, f1], [x1, u, b1], [x0, u, b0]); Q([x1, l, f1], [x0, l, f0], [x0, l, b0], [x1, l, b1]); }
    for (const s of [-1, 1]) { const x = s * half, f = end(x) - way * near, k = end(x) - way * far, l = y + up - h / 2, u = y + up + h / 2; if (s * way > 0) g.quad([x, l, f], [x, l, k], [x, u, k], [x, u, f]); else g.quad([x, l, k], [x, l, f], [x, u, f], [x, u, k]); }
  };
  const half = H.hw - 0.27; beam(DM.beam, 0.095, 0.15, 0.115, half); beam(DM.foam, 0.055, 0.095, 0.065, half - 0.06, 0.012);
  g.use(DM.beam); for (const s of [-1, 1]) g.box(s * half * 0.74, y, end(half * 0.74) - way * 0.19, 0.075, 0.1, 0.09); // the ends of the side members
  if (rear) { g.use(DM.cover); g.bevelBox(-half * 0.45, low + 0.09, end(0) - 0.155, 0.4, 0.1, 0.05, 0.015); return g; }
  // radiator with its frame, horns, the bottle for the washers in the right-hand corner, hoses
  const w = 0.44, r0 = low + 0.05, r1 = Math.max(r0 + 0.2, top - 0.03), z = end(0) + 0.175; g.use(DM.fins); g.quad([w, r0, z], [-w, r0, z], [-w, r1, z], [w, r1, z]); g.use(DM.cover); for (const s of [-1, 1]) g.box(s * (w + 0.02), (r0 + r1) / 2, z, 0.045, r1 - r0 + 0.03, 0.04); g.box(0, r1 + 0.008, z, 2 * w + 0.08, 0.03, 0.05); g.box(0, r0 - 0.008, z, 2 * w + 0.08, 0.03, 0.05);
  g.use(DM.beam); for (let i = 1; i < 7; i++) { const h = r0 + ((r1 - r0) * i) / 7; g.box(0, h, z - 0.004, 2 * w, 0.004, 0.008, 'xXZ'); }
  g.use(DM.cover); for (const [x, h] of [[0.52, 0.02], [0.6, -0.06]] as const) g.cylinder([x, y + h - 0.09, end(x) + 0.15], [x, y + h - 0.09, end(x) + 0.11], 0.042, 0.034, 12); const c = halfAt(p, H.zF - H.arch - 0.12) - 0.19; g.use(DM.bottle); g.bevelBox(c, low + 0.2, H.zF - H.arch - 0.13, 0.13, 0.22, 0.17, 0.03); g.use(DM.cover); g.tube([[c, low + 0.31, H.zF - H.arch - 0.13], [c - 0.05, top - 0.02, H.zF - H.arch - 0.08]], 0.014, 6); g.tube([[-0.5, y + 0.1, z + 0.01], [-0.6, y, z - 0.02], [-0.62, low + 0.1, z + 0.03]], 0.018, 7);
  return g;
}

/** Below the hood: aprons in the colour of the car, and an engine, or the box that electric cars have there. */
function bay(b: Base): Geo {
  const p = b.plan, h = p.hood!, g = new Geo(), z0 = noseAt(p, 0.3) + 0.16, wide = (z: number): number => { const l = h.top; let w = l[0]![0] - 0.02; for (const q of l) if (q[1] <= z) w = q[0]; return Math.min(w, halfAt(p, z) - 0.09) - 0.045; }, Y = (z: number): number => (lidAt(b, z) || p.hull.mid) - 0.035;
  const back = (x: number): number => h.end + h.bow * x * x + 0.03, z1 = back(wide(h.end)), n = 6, zs = Array.from({ length: n + 1 }, (_, i) => z0 + ((z1 - z0) * i) / n), deep = 0.4, rim = 0.09, lip = (z: number): number => (rimAt(b, Math.min(z, h.end - 0.04)) || Y(z)) - 0.02;
  for (const s of [1, -1]) for (let i = 0; i < n; i++) { const a = zs[i]!, c = zs[i + 1]!, xa = wide(a) * s, xc = wide(c) * s, Q = (y0: (z: number) => number, y1: (z: number) => number): void => { const A: V3 = [xa, y0(a), a], B: V3 = [xc, y0(c), c], C: V3 = [xc, y1(c), c], D: V3 = [xa, y1(a), a]; if (s > 0) g.quad(A, B, C, D); else g.quad(B, A, D, C); }; g.use(DM.inner); Q((z) => lip(z) - rim, lip); { const e = 0.05 * s, A: V3 = [xa, lip(a), a], B: V3 = [xc, lip(c), c], C: V3 = [xc + e, lip(c) + 0.004, c], D: V3 = [xa + e, lip(a) + 0.004, a]; if (s > 0) g.quad(A, B, C, D); else g.quad(B, A, D, C); } g.use(DM.dark); Q((z) => Y(z) - deep, (z) => lip(z) - rim); }
  for (let i = 0; i < n; i++) { const a = zs[i]!, c = zs[i + 1]!; g.use(DM.dark).quad([-wide(a), Y(a) - deep, a], [-wide(c), Y(c) - deep, c], [wide(c), Y(c) - deep, c], [wide(a), Y(a) - deep, a]); }
  { // the bulkhead, bowed like the lower edge of the windscreen
    const w1 = wide(z1), m = 8, f = Y(z1) - deep, y = (x: number): number => { const t = Math.min(1, Math.abs(x) / w1), c = lidAt(b, h.end - 0.05) + 0.004; return c + (rimAt(b, h.end + h.bow * w1 * w1 - 0.06) - c) * t * t; }; g.use(DM.dark);
    for (let i = 0; i < m; i++) { const x = -w1 + (2 * w1 * i) / m, X = x + (2 * w1) / m; g.quad([X, f, back(X)], [x, f, back(x)], [x, y(x), back(x)], [X, y(X), back(X)]); }
  }
  g.quad([-wide(z0), Y(z0) - deep, z0], [wide(z0), Y(z0) - deep, z0], [wide(z0), Y(z0) - 0.05, z0], [-wide(z0), Y(z0) - 0.05, z0]);
  g.use(DM.inner).box(0, Y(z0) - 0.045, z0 + 0.03, 2 * wide(z0), 0.05, 0.07); // the cross member that the latch sits on
  g.use(DM.beam).box(0, Y(z0) - 0.012, z0 + 0.03, 0.07, 0.03, 0.04);
  const L = h.end - z0, W = wide((z0 + z1) / 2), at = (t: number): number => z0 + L * t, top = (t: number, d = 0.05): number => Math.min(Y(at(t)), Y(at(t) - 0.15), Y(at(t) + 0.12)) - d;
  if (b.plan.quiet) { const t = 0.5, y = top(t, 0.045); g.use(DM.cover).bevelBox(0, y - 0.04, at(t), 2 * W * 0.92, 0.06, L * 0.72, 0.025); g.use(DM.carpet).box(0, y - 0.004, at(t) - L * 0.05, W * 1.15, 0.012, L * 0.42); g.use(DM.beam).cylinder([W * 0.72, y - 0.02, at(0.82)], [W * 0.72, y + 0.012, at(0.82)], 0.035, 0.03, 12); return g; }
  const t = 0.52, y = top(t, 0.06); g.use(DM.fins).bevelBox(0.02, y - 0.2, at(t), W * 1.0, 0.26, L * 0.5, 0.03); g.use(DM.cover).bevelBox(0.02, y - 0.05, at(t), W * 0.86, 0.09, L * 0.42, 0.028); for (const x of [-0.16, -0.02, 0.12]) g.box(x + 0.02, y - 0.002, at(t), 0.035, 0.012, L * 0.34); g.use(DM.beam).cylinder([0.02 + W * 0.3, y - 0.01, at(t) + L * 0.13], [0.02 + W * 0.3, y + 0.02, at(t) + L * 0.13], 0.03, 0.028, 12);
  const a = top(0.3, 0.075); g.use(DM.cover).bevelBox(-W * 0.72, a - 0.1, at(0.3), W * 0.46, 0.17, L * 0.26, 0.02); g.tube([[-W * 0.6, a - 0.04, at(0.42)], [-W * 0.55, a - 0.03, at(0.55)], [-W * 0.35, y - 0.06, at(0.6)]], 0.036, 9); g.bevelBox(W * 0.76, a - 0.09, at(0.34), W * 0.34, 0.18, L * 0.26, 0.012); g.use(DM.beam); for (const o of [-0.05, 0.05]) g.cylinder([W * 0.76 + o, a - 0.005, at(0.34)], [W * 0.76 + o, a + 0.014, at(0.34)], 0.01, 0.009, 8); g.use(DM.bottle).bevelBox(W * 0.8, a - 0.1, at(0.62), W * 0.26, 0.16, 0.13, 0.03);
  for (const s of [-1, 1]) { const zz = Math.min(h.end + 0.02, p.hull.zF + 0.05), q = Y(zz) - 0.1; g.use(DM.inner).cylinder([s * (W - 0.07), q - 0.2, zz], [s * (W - 0.07), q, zz], 0.115, 0.095, 16); g.use(DM.beam).cylinder([s * (W - 0.07), q, zz], [s * (W - 0.07), q + 0.018, zz], 0.045, 0.04, 12); }
  g.use(DM.cover).tube([[-W * 0.2, a - 0.13, z0 + 0.07], [-W * 0.12, y - 0.12, at(0.22)], [-W * 0.18, y - 0.1, at(0.32)]], 0.022, 7); return g;
}

function boot(b: Base): Geo {
  const p = b.plan, h = p.trunk!, g = new Geo(), z0 = h.end - 0.03, z1 = tailAt(p, 0.3) - 0.13, W = Math.min(...h.top.map((q) => q[0])) - 0.05, y1 = (rimAt(b, h.end + 0.05) || p.hull.mid) - 0.012, yc = (lidAt(b, h.end + 0.03) || p.hull.mid) - 0.01, y0 = Math.max(p.low + 0.16, y1 - 0.5), y2 = h.face[0]![1] - 0.01;
  g.use(DM.carpet); g.quad([-W, y0, z0], [-W, y0, z1], [W, y0, z1], [W, y0, z0]); for (const s of [1, -1]) { const A: V3 = [s * W, y0, z0], B: V3 = [s * W, y0, z1], C: V3 = [s * W, rimAt(b, z1 - 0.06) - 0.03, z1], D: V3 = [s * W, y1, z0]; if (s > 0) g.quad(A, B, C, D); else g.quad(B, A, D, C); } g.quad([-W, y0, z0], [0, y0, z0], [0, yc, z0], [-W, y1, z0]); g.quad([0, y0, z0], [W, y0, z0], [W, y1, z0], [0, yc, z0]); g.quad([W, y0, z1], [-W, y0, z1], [-W, y2, z1], [W, y2, z1]);
  g.use(DM.inner); g.box(0, y2 - 0.02, z1 + 0.05, 2 * W, 0.05, 0.12); g.use(DM.beam).box(0, y2 + 0.014, z1 + 0.05, 0.06, 0.025, 0.05); return g;
}

/** Everything that can come to light, for one level: `plain` leaves only the dark walls. */
export function insides(b: Base, plain: boolean): Mesh[] {
  if (!b.plan.ends) return []; const l = [tagged(behind(b, false, plain), OF.frontIn), tagged(behind(b, true, plain), OF.rearIn)]; if (!plain && b.plan.hood) l.push(tagged(bay(b), OF.hoodIn)); if (!plain && b.plan.trunk) l.push(tagged(boot(b), OF.trunkIn)); return l;
}
