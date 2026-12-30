/** Wheels of the finest level (fine.ts): tyres with grooves, shoulder blocks and raised figures, spokes with a cross-section, drilled discs, nuts and valves. Axis X, outer face towards +X, like `wheel` in parts.ts. */
import { Geo, v3, type V2, type V3 } from '../../../core/geo.ts';
import type { CarDef } from './carshell.ts';
import { FM, VM } from './mats.ts';
import { mix } from './math.ts';
import { revolve, strokes, type WheelStyle } from './parts.ts';

const TAU = Math.PI * 2;
/** Radially outwards, and the way round, at an angle. */
const out = (a: number): V3 => [0, Math.sin(a), Math.cos(a)], round = (a: number): V3 => [0, Math.cos(a), -Math.sin(a)];
const point = (x: number, r: number, a: number): V3 => [x, Math.sin(a) * r, Math.cos(a) * r];

/** The size as it stands on the side of a tyre: width in millimetres, height of the side in per cent of it, rim in inches. */
export function sizeOf(s: WheelStyle): string { const w = Math.round((s.w * 1000 - 5) / 10) * 10 + 5, h = Math.max(25, Math.min(85, Math.round(((s.r - s.rim) * 1000) / w / 0.05) * 5)); return `${w} ${h} R${Math.round((s.rim * 2 - 0.012) / 0.0254)}`; }

function tyre(g: Geo, s: WheelStyle, bead: number): void {
  const { r, w } = s, hw = w / 2, n = 40, truck = s.kind === 'dually' || s.kind === 'hub', sides = truck ? 0.94 : 0.9;
  // across the tread: ribs between grooves that go all the way round
  const grooves = w > 0.27 ? 5 : 4, half = 0.0048 + 0.004 * Number(truck), deep = 0.0085, a0 = -hw * 0.72, a1 = hw * 0.72, crown = (x: number): number => r - 0.0035 * (x / hw) ** 2 - 0.022 * Math.max(0, Math.abs(x / hw) - 0.72) ** 2 * 12;
  let from = -hw * sides; const rib = (x0: number, x1: number): void => { g.use(FM.tread); revolve(g, [[x0, crown(x0)], [x1, crown(x1)]], n); };
  for (let i = 0; i < grooves; i++) { const x = mix(a0, a1, (i + 0.5) / grooves); rib(from, x - half); g.use(VM.gap); revolve(g, [[x - half, crown(x - half)], [x - half * 0.5, r - deep], [x + half * 0.5, r - deep], [x + half, crown(x + half)]], n, false); from = x + half; }
  rib(from, hw * sides);
  // slits in the shoulders, set slightly askew, and shorter ones in the ribs
  g.use(VM.gap); const m = truck ? 34 : 46, slit = (x0: number, x1: number, a: number, lean: number, wide: number): void => { const P = (x: number, t: number): V3 => { const q = (x - x0) / (x1 - x0); return point(x, crown(x) + 0.0006, a + (lean * q + t * wide) / r); }; const A = P(x0, -1), B = P(x1, -1), C = P(x1, 1), D = P(x0, 1); if (v3.dot(v3.cross(v3.sub(B, A), v3.sub(D, A)), out(a)) > 0) g.quad(A, B, C, D); else g.quad(D, C, B, A); };
  for (let i = 0; i < m; i++) { const a = (i / m) * TAU; slit(hw * 0.7, hw * sides, a, 0.012, 0.0021); slit(-hw * sides, -hw * 0.7, a + 0.05, 0.012, 0.0021); if (i % 2 === 0) slit(-hw * 0.14, hw * 0.14, a, 0.016, 0.0012); }
  // the side: shoulder, belly, the rib that keeps the rim off the kerb, bead; behind it a plain one
  g.use(VM.rubber); const belly = mix(bead, r, 0.52);
  revolve(g, [[hw * sides, crown(hw * sides)], [hw * 0.955, r - 0.013], [hw * 0.985, mix(bead, r, 0.8)], [hw, belly], [hw * 0.985, mix(bead, r, 0.3)], [hw * 0.965, mix(bead, r, 0.17)], [hw * 0.97, mix(bead, r, 0.13)], [hw * 0.945, mix(bead, r, 0.05)], [hw * 0.87, bead]], n);
  revolve(g, [[-hw * 0.5, 0], [-hw * 0.56, bead * 0.55], [-hw * 0.8, bead * 0.9], [-hw * 0.98, belly], [-hw * 0.95, r - 0.016], [-hw * sides, crown(hw * sides)]], n);
  // fine rings on the shoulder, and the figures twice
  g.use(FM.letter); for (const k of [0.74, 0.7]) { const q = mix(bead, r, k); revolve(g, [[hw * 0.991, q + 0.0012], [hw * 0.996 + 0.0007, q], [hw * 0.993, q - 0.0012]], n); }
  const h = Math.min(0.02, (r - bead) * 0.2), rm = mix(bead, r, 0.47), size = sizeOf(s);
  for (const [text, at, k] of [[size, Math.PI / 2, 1], [size, -Math.PI / 2, 1], ['TUBELESS RADIAL', 0.25, 0.55], ['M S', Math.PI, 0.8]] as const) for (const q of strokes(text, h * k, 0.17, 0.86)) {
    const P = q.map(([x, y]) => point(hw + 0.0009 - 0.012 * ((y + rm - belly) / (r - bead)) ** 2, rm + y, at + x / rm)) as [V3, V3, V3, V3]; if (v3.cross(v3.sub(P[1], P[0]), v3.sub(P[3], P[0]))[0] > 0) g.quad(...P); else g.quad(P[3], P[2], P[1], P[0]);
  }
}
/** One spoke from the hub to the rim: a flat face with bevelled edges and deep sides, wider where it grows out of either. */
function spoke(g: Geo, s: { a0: number; a1: number; r0: number; r1: number; x0: number; x1: number; w0: number; w1: number; deep: number; dish: number; face: number; side: number }): void {
  const n = 7, rows: { p: V3[]; t: number }[] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, a = mix(s.a0, s.a1, t * t * (3 - 2 * t)), q = mix(s.r0, s.r1, t), w = mix(s.w0, s.w1, t) + 0.01 * Math.max(0, (t - 0.82) / 0.18) ** 2 + 0.007 * Math.max(0, (0.2 - t) / 0.2) ** 2, x = mix(s.x0, s.x1, t * t) - s.dish * Math.sin(t * Math.PI), e = Math.min(0.0045, w * 0.3);
    const P = (side: number, back: number): V3 => v3.add(point(x - back, q, a), v3.scale(round(a), side)); rows.push({ t, p: [P(-w * 0.86, s.deep), P(-w, e), P(-w + e, 0), P(w - e, 0), P(w, e), P(w * 0.86, s.deep)] });
  }
  for (let k = 0; k < 5; k++) { g.use(k === 0 || k === 4 ? s.side : s.face); for (let i = 0; i < n; i++) { const A = rows[i]!.p[k]!, B = rows[i + 1]!.p[k]!, C = rows[i + 1]!.p[k + 1]!, D = rows[i]!.p[k + 1]!, m = rows[i]!.p, N = v3.cross(v3.sub(B, A), v3.sub(D, A)), away = v3.sub(v3.scale(v3.add(A, D), 0.5), v3.add(v3.scale(v3.add(m[2]!, m[3]!), 0.5), [-s.deep * 0.6, 0, 0])); if (v3.dot(N, away) > 0) g.quad(A, B, C, D); else g.quad(D, C, B, A); } }
}
function nuts(g: Geo, x: number, r: number, n: number, size: number, high: number, mat: number, turn = 0): void { g.use(mat); for (let i = 0; i < n; i++) { const a = (i / n) * TAU + turn; g.cylinder(point(x - 0.004, r, a), point(x + high, r, a), size, size * 0.86, 6, 'top'); } }

export function wheelFine(s: WheelStyle): Geo {
  const g = new Geo(), { r, w, rim } = s, hw = w / 2, bead = rim + 0.004, metal = s.own ? (s.dark ? VM.rimDark : VM.rim) : s.dark ? VM.alloyDark : VM.alloy, spin = (p: V2[], n: number, smooth = true): void => revolve(g, p, n, smooth); tyre(g, s, bead);
  if (s.kind === 'steel' || s.kind === 'dually' || s.kind === 'hub') {
    const wide = s.kind === 'dually', x = wide ? hw * 0.2 : hw * 0.62, dish = wide ? -0.055 : 0.012, holes = wide ? 8 : s.cap ? 5 : 10, k = s.cap ? 2.3 : 1;
    const face: V2[] = [[hw * 0.9, bead], [hw * 0.935, rim + 0.001], [hw * 0.925, rim - 0.006], [hw * 0.84, rim - 0.013], [x - 0.02, rim * 0.9], [x - 0.035, rim * 0.8], [x - 0.002, rim * 0.7], [x + 0.012, rim * 0.6], [x + dish * 0.6, rim * 0.46], [x + dish, rim * 0.37]]; g.use(metal); spin(face, 40);
    /** How far out the dish stands at a radius. */ const stands = (q: number): number => { for (let i = 3; i + 1 < face.length; i++) { const [xa, ra] = face[i]!, [xb, rb] = face[i + 1]!; if (q <= ra && q >= rb) return mix(xa, xb, (ra - q) / (ra - rb)); } return x; };
    for (let i = 0; i < holes; i++) { // round-cornered openings with a rolled edge
      const a = (i / holes) * TAU, mid = rim * 0.7, ring = (q: number, up: number): V3[] => Array.from({ length: 14 }, (_, j) => { const b = (j / 14) * TAU, c = Math.cos(b), t = Math.sin(b), u = Math.sign(c) * Math.abs(c) ** 0.62 * 0.0225 * k * q, v = Math.sign(t) * Math.abs(t) ** 0.62 * 0.0175 * q; const c0 = v3.add(v3.scale(out(a), mid + v), v3.scale(round(a), u)); return [stands(Math.hypot(c0[1], c0[2])) + up, c0[1], c0[2]] as V3; }), A = ring(1.16, 0.0005), B = ring(1.0, 0.0035);
      g.use(metal); for (let j = 0; j < 14; j++) { const c = (j + 1) % 14, q = [A[j]!, A[c]!, B[c]!, B[j]!] as [V3, V3, V3, V3]; if (v3.cross(v3.sub(q[1], q[0]), v3.sub(q[3], q[0]))[0] > 0) g.quad(...q); else g.quad(q[3], q[2], q[1], q[0]); }
      g.use(VM.gap); const o: V3 = [stands(mid) + 0.0045, ...v3.scale(out(a), mid).slice(1)] as V3, M = ring(0.55, 0.004); for (let j = 0; j < 14; j++) { const c = (j + 1) % 14, q = [B[j]!, B[c]!, M[c]!, M[j]!] as [V3, V3, V3, V3]; if (v3.cross(v3.sub(q[1], q[0]), v3.sub(q[3], q[0]))[0] > 0) g.quad(...q); else g.quad(q[3], q[2], q[1], q[0]); if (v3.cross(v3.sub(M[j]!, o), v3.sub(M[c]!, o))[0] > 0) g.face3(o, M[j]!, M[c]!); else g.face3(o, M[c]!, M[j]!); }
    }
    if (s.kind === 'hub') { g.use(VM.alloy); spin([[x + dish, rim * 0.38], [x + 0.022, rim * 0.355], [x + 0.03, rim * 0.32], [x + 0.034, rim * 0.12], [x + 0.034, 0]], 28); nuts(g, x + 0.03, rim * 0.24, 10, 0.011, 0.018, VM.steel); }
    else { g.use(wide ? VM.steel : s.cap ? VM.alloy : metal); spin([[x + dish, rim * 0.38], [x + 0.03, rim * 0.255], [x + 0.034, rim * 0.24], [x + 0.05, rim * 0.19], [x + 0.054, rim * 0.16], [x + 0.054, 0]], 26); if (!s.cap) nuts(g, x + (wide ? -0.02 : 0.018), rim * (wide ? 0.31 : 0.285), wide ? 8 : 5, 0.0115, wide ? 0.026 : 0.024, VM.steel, 0.3); }
    g.use(VM.rubber).cylinder(point(x - 0.02, rim * 0.86, 0.45), point(x + 0.022, rim * 0.83, 0.45), 0.0042, 0.0034, 6, 'top'); return g;
  }
  // rim: flange, step, barrel; behind the spokes the drilled disc on its hat, a dust shield, and dark
  g.use(s.kind === 'aero' ? VM.alloy : metal); spin([[hw * 0.86, bead], [hw * 0.905, rim + 0.0015], [hw * 0.9, rim - 0.004], [hw * 0.865, rim - 0.009], [hw * 0.86, rim - 0.015]], 44);
  const lip = hw * 0.83;
  if (s.kind === 'aero') { const blade = s.own ? VM.rimDark : VM.alloyDark; // a cover: broad blades, swept back, with real slots between them
    const m = 7, back = lip - 0.026, slope = (q: number): number => mix(hw * 0.7, hw * 0.8, Math.max(0, Math.min(1, (q - 0.34) / 0.52))); g.use(VM.gap); spin([[back, rim - 0.012], [back, rim * 0.2]], 24, false);
    g.use(blade); spin([[hw * 0.86, rim - 0.015], [hw * 0.8, rim * 0.875]], 44); spin([[slope(0.4), rim * 0.4], [hw * 0.7, rim * 0.33], [hw * 0.71, rim * 0.21], [hw * 0.72, rim * 0.2], [hw * 0.72, rim * 0.17], [hw * 0.712, rim * 0.16], [hw * 0.712, 0]], 32);
    for (let i = 0; i < m; i++) { const n = 7, step = TAU / m, A = (i / m) * TAU, edge = (t: number): [number, number, number] => { const q = mix(0.4, 0.875, t), turn = A + 0.3 * t; return [q, turn, turn + step * mix(0.74, 0.66, t)]; };
      for (let j = 0; j < n; j++) for (let c = 0; c < 4; c++) { const P = (u: number, v: number): V3 => { const [q, b0, b1] = edge(u); return point(slope(q) - 0.0045 * v * v, rim * q, mix(b0, b1, v)); }, Q = [P(j / n, c / 4), P((j + 1) / n, c / 4), P((j + 1) / n, (c + 1) / 4), P(j / n, (c + 1) / 4)] as [V3, V3, V3, V3]; g.use(blade); if (v3.cross(v3.sub(Q[1], Q[0]), v3.sub(Q[3], Q[0]))[0] > 0) g.quad(...Q); else g.quad(Q[3], Q[2], Q[1], Q[0]); }
      for (const v of [0, 1]) for (let j = 0; j < n; j++) { const P = (u: number, d: number): V3 => { const [q, b0, b1] = edge(u); return point(slope(q) - 0.0045 * v - d, rim * q, v ? b1 : b0); }, Q = [P(j / n, 0), P((j + 1) / n, 0), P((j + 1) / n, 0.024), P(j / n, 0.024)] as [V3, V3, V3, V3]; g.use(v ? blade : VM.alloy); const N = v3.cross(v3.sub(Q[1], Q[0]), v3.sub(Q[3], Q[0])), a = edge(j / n)[v ? 2 : 1], away = v3.scale(round(a), v ? -1 : 1); if (v3.dot(N, away) < 0) g.quad(...Q); else g.quad(Q[3], Q[2], Q[1], Q[0]); } }
    return g;
  }
  g.use(VM.alloyDark); spin([[hw * 0.855, rim - 0.015], [hw * 0.45, rim - 0.024], [hw * 0.4, rim - 0.034], [-hw * 0.4, rim - 0.036]], 40); g.use(VM.gap); spin([[-hw * 0.4, rim - 0.03], [-hw * 0.34, 0]], 18, false);
  const d0 = hw * 0.02, d1 = d0 + 0.02, outer = rim * 0.76, inner = rim * 0.44; g.use(FM.iron); spin([[d0, outer], [d1, outer]], 40, false); g.use(FM.disc); spin([[d1, outer], [d1, inner]], 40, false); g.use(FM.iron); spin([[d1, inner], [d1 + 0.016, rim * 0.39], [d1 + 0.02, rim * 0.1]], 28, false);
  g.use(VM.gap); for (let i = 0; i < 36; i++) { const a = (i / 36) * TAU, q = mix(inner, outer, [0.24, 0.52, 0.8][i % 3]!), e = 0.0034; const P = (u: number, v: number): V3 => v3.add(point(d1 + 0.0006, q + v, a), v3.scale(round(a), u)); const Q = [P(-e, -e), P(e, -e), P(e, e), P(-e, e)] as [V3, V3, V3, V3]; if (v3.cross(v3.sub(Q[1], Q[0]), v3.sub(Q[3], Q[0]))[0] > 0) g.quad(...Q); else g.quad(Q[3], Q[2], Q[1], Q[0]); }
  const xh = hw * 0.74, rh = rim * 0.2, one = (a0: number, a1: number, w0: number, w1: number, deep: number, two = false): void => spoke(g, { a0, a1, r0: rh * 0.92, r1: rim - 0.011, x0: xh, x1: lip, w0, w1, deep, dish: 0.012, face: two ? VM.alloy : metal, side: two || s.dark ? VM.alloyDark : metal });
  if (s.kind === 'multi') for (let i = 0; i < 10; i++) one((i / 10) * TAU, (i / 10) * TAU, 0.0125, 0.0155, 0.032);
  else if (s.kind === 'twin') for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU; one(a - 0.12, a - 0.2, 0.0115, 0.0145, 0.034); one(a + 0.12, a + 0.2, 0.0115, 0.0145, 0.034); }
  else for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU; one(a, a + 0.1, 0.025, 0.036, 0.038, s.polished ?? !!s.dark); }
  // hub with its nuts in a ring of pockets, a plain cap, a valve
  g.use(metal); spin([[xh - 0.03, rh * 1.42], [xh - 0.004, rh * 1.32], [xh + 0.001, rh * 1.22], [xh + 0.002, rh * 0.66]], 30); g.use(VM.gap); for (let i = 0; i < 5; i++) { const c = point(xh + 0.0026, rh * 0.95, ((i + 0.5) / 5) * TAU); g.disc(c, [1, 0, 0], 0.0095, 12); } nuts(g, xh + 0.003, rh * 0.95, 5, 0.0072, 0.004, VM.steel, TAU / 10);
  g.use(VM.chrome); spin([[xh + 0.002, rh * 0.66], [xh + 0.0065, rh * 0.63], [xh + 0.0065, rh * 0.57]], 26); g.use(s.centre ?? VM.alloyDark); spin([[xh + 0.0065, rh * 0.57], [xh + 0.0085, rh * 0.3], [xh + 0.009, 0]], 26);
  g.use(VM.rubber).cylinder(point(lip - 0.03, rim * 0.9, TAU * 0.13), point(lip - 0.002, rim * 0.87, TAU * 0.13), 0.004, 0.0032, 6, 'top'); return g;
}
/** Which wheels leave a view of the brakes behind them. */
export const open = (s: WheelStyle): boolean => s.kind === 'multi' || s.kind === 'twin' || s.kind === 'five';
/**
 * A brake caliper over the edge of the disc; it stands still while the wheel turns round it. In front it sits on top, where steering hardly moves the wheel sideways: farther back the spokes
 * would sweep through it.
 */
export function caliper(g: Geo, d: CarDef, s: WheelStyle, track: number, front: boolean, mat: number): void {
  const z = front ? d.zF : d.zR, hw = s.w / 2, mid = front ? Math.PI / 2 - 0.25 : Math.PI - 0.35, x0 = track - hw * 0.12, x1 = track + hw * 0.02 + 0.02 + 0.016, P = (a: number, k: number, x: number): V3 => [x, s.r + Math.sin(a) * s.rim * k, z + Math.cos(a) * s.rim * k], n = 7, half = 0.4;
  const rows = Array.from({ length: n + 1 }, (_, i) => { const t = i / n, a = mid - half + 2 * half * t, e = Math.min(1, Math.min(t, 1 - t) * 6 + 0.35), lo = mix(0.62, 0.5, e), x = mix(x1 - 0.012, x1, e); return [P(a, lo, x - 0.006), P(a, lo + 0.03, x), P(a, 0.72, x), P(a, 0.8, x - 0.007), P(a, 0.815, x0)]; });
  g.use(mat); for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++) { const Q = [rows[i]![k]!, rows[i + 1]![k]!, rows[i + 1]![k + 1]!, rows[i]![k + 1]!] as [V3, V3, V3, V3], N = v3.cross(v3.sub(Q[1], Q[0]), v3.sub(Q[3], Q[0])), c = v3.sub(Q[0], P(mid, 0.6, x0)); if (v3.dot(N, c) > 0) g.quad(...Q); else g.quad(Q[3], Q[2], Q[1], Q[0]); }
  for (const i of [0, n]) { const R = rows[i]!, w = i ? 1 : -1, c = P(i ? mid + half : mid - half, 0.62, x0), N0: V3 = [0, w * Math.cos(mid), -w * Math.sin(mid)]; for (let k = 0; k < 4; k++) { const N = v3.cross(v3.sub(R[k]!, c), v3.sub(R[k + 1]!, c)); if (v3.dot(N, N0) > 0) g.face3(c, R[k]!, R[k + 1]!); else g.face3(c, R[k + 1]!, R[k]!); } }
  for (const a of [mid - 0.17, mid + 0.17]) { g.cylinder(P(a, 0.635, x1 - 0.004), P(a, 0.635, x1 + 0.003), s.rim * 0.075, s.rim * 0.068, 14, 'top'); } g.use(VM.steel); for (const a of [mid - half * 0.86, mid + half * 0.86]) g.cylinder(P(a, 0.7, x1 - 0.01), P(a, 0.7, x1 + 0.001), 0.006, 0.006, 6, 'top');
}
