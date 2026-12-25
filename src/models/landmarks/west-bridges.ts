/**
 * Three bridges over the railway west of Spadina Avenue, where it lies in its cut (floor at bedAt(x), about −7 m; the land on both sides is level):
 *   Garrison Crossing (Pedelta, 2019): two spans of stainless steel, each hung from one triangular arch that leans outwards, the one this way, the other that way.
 *   Puente de Luz (Francisco Gazitúa, 2012): the yellow bridge from Front Street to CityPlace, with a ramp along the railway at either end.
 *   Sir Isaac Brock Bridge: the Warren trusses that carry Bathurst Street, built for a railway in 1903, moved here in 1916.
 * Plans from OpenStreetMap and air photos. Guessed: heights of the arches (9.4 m) and trusses (8.4 m), the pier and the ribs of the yellow bridge, the colour of the trusses.
 */
import { Geo, m4, v3, type V2, type V3 } from '../../core/geo.ts';
import { defineMaterial, Emit } from '../../core/materials.ts';
import { bedAt } from '../../shared/rail.ts';
import { Face, beam, clean, lerp, lookFrom, rail, slab } from './kit.ts';
import { L, M } from './mats.ts';
import type { LandmarkBuild, LandmarkDef } from './types.ts';

const mat = (n: string, color: V3, rough: number, o: object = {}) => defineMaterial(`lm.wb.${n}`, { color, rough, ...o });
const STAINLESS = mat('stainless', [0.7, 0.71, 0.71], 0.36, { metal: 0.9, tex: 'metal_brushed' }), TOP = mat('top', [0.66, 0.6, 0.5], 0.9, { tex: 'concrete' }), GLOW = mat('glow', [0.9, 0.86, 0.76], 0.5, { emissive: [1, 0.86, 0.64], emit: 6, channel: Emit.Night, noSnow: true });
const YELLOW = mat('yellow', [0.94, 0.71, 0.03], 0.42, { coat: 0.25 }), TRUSS = mat('truss', [0.17, 0.205, 0.205], 0.55, { metal: 0.25 }), PLATE = mat('plate', [0.14, 0.17, 0.17], 0.55, { metal: 0.25 });
const flat = (p: V3[]): number[] => p.flatMap((q) => [q[0], q[2]]);

// ---------------------------------------------------------------- Garrison Crossing

/** One span from a to b; the arch stands on the right-hand side and leans that way. `vee` = the pier like a V near its end. */
function span(g: Geo, lo: boolean, a: V2, b: V2, vee: boolean): void {
  const f = Face.from(a[0], a[1], b[0], b[1]), len = f.len, W = 2.75, y = 0.12, H = 9.4, tilt = 0.29, P = (u: number, d: number, h: number): V3 => f.p(u, h, d), floor = Math.min(bedAt(a[0]), -1);
  const sec: V2[] = [[-W, y], [-W, y - 0.3], [-1, -0.85], [1.7, -0.85], [W, y - 0.3], [W, y]]; g.use(TOP).quad(P(0, W - 0.12, y), P(len, W - 0.12, y), P(len, -W + 0.12, y), P(0, -W + 0.12, y)); g.use(STAINLESS); for (let i = 0; i + 1 < sec.length; i++) { const [d0, h0] = sec[i]!, [d1, h1] = sec[i + 1]!; g.quad(P(len, d0, h0), P(0, d0, h0), P(0, d1, h1), P(len, d1, h1)); } for (const s of [-1, 1]) slab(g, s > 0 ? f : f.back(), 0, y - 0.02, len, y + 0.14, W - 0.14, W + 0.03);
  if (!lo) for (let u = 2; u < len - 1; u += 2.6) beam(g, P(u, -W + 0.05, y - 0.32), P(u, -1, -0.8), 0.06, 0.3); // ribs on one side of the box
  // arch
  const n = lo ? 8 : 24, u0 = len * 0.03, u1 = len * 0.97, C = (t: number, s: number, o: number): V3 => { const h = 4 * t * (1 - t) * H + 0.15; return P(lerp(u0, u1, t), W + 0.1 + h * Math.sin(tilt) + s * Math.cos(tilt) + o * Math.sin(tilt), h * Math.cos(tilt) - s * Math.sin(tilt) + o * Math.cos(tilt)); }, k = (t: number) => 0.34 + 0.16 * Math.abs(2 * t - 1);
  const rows: V3[][] = []; for (let i = 0; i <= n; i++) { const t = i / n, w = k(t); rows.push([C(t, -w, 0.3), C(t, w, 0.3), C(t, 0, -0.42)]); } for (let i = 0; i < n; i++) for (let j = 0; j < 3; j++) { const q = (j + 1) % 3; g.quad(rows[i]![j]!, rows[i]![q]!, rows[i + 1]![q]!, rows[i + 1]![j]!); }
  for (const e of [0, n]) { const r = rows[e]!; if (e) g.face3(r[0]!, r[1]!, r[2]!); else g.face3(r[0]!, r[2]!, r[1]!); g.use(M.concrete); const p = P(e ? u1 : u0, W + 0.1, 0); g.box(p[0], floor / 2, p[2], 1.3, -floor + 0.3, 1.6); g.use(STAINLESS); }
  // hangers in a net
  const m = lo ? 7 : 15; for (let i = 1; i < m; i++) { const t = i / m, top = C(t, 0, -0.4); if (top[1] < 1.6) continue; const u = lerp(u0, u1, t); for (const s of lo ? [0] : [-1, 1]) { const q = P(Math.max(1, Math.min(len - 1, u + s * 1.75)), W - 0.02, y + 0.1); beam(g, q, top, lo ? 0.07 : 0.045, lo ? 0.07 : 0.045, [1, 0, 0], false); } }
  // railings lean outwards, with a line of light below the handrail
  if (!lo) for (const s of [-1, 1]) { const e = s > 0 ? f : f.back(), np = Math.round(len / 2.2); for (let i = 0; i <= np; i++) { const u = 0.15 + ((len - 0.3) * i) / np; beam(g, e.p(u, y, W - 0.12), e.p(u, y + 1.42, W + 0.16), 0.05, 0.09, [e.ux, 0, e.uz]); } for (const [h, d] of [[1.42, 0.16], [1.2, 0.115], [0.98, 0.07], [0.76, 0.03], [0.54, -0.02], [0.32, -0.06]] as const) beam(g, e.p(0.1, y + h, W + d), e.p(len - 0.1, y + h, W + d), h > 1.4 ? 0.09 : 0.022, h > 1.4 ? 0.06 : 0.022, [0, 1, 0], false); g.use(GLOW); g.quad(e.p(0.1, y + 1.03, W - 0.06).map((v, i) => v + (i === 1 ? 0.05 : 0)) as V3, e.p(len - 0.1, y + 1.08, W - 0.06), e.p(len - 0.1, y + 1.05, W - 0.02), e.p(0.1, y + 1.05, W - 0.02)); g.use(STAINLESS); }
  g.use(M.concrete); for (const u of vee ? [0] : [0, len]) { const p = P(u, 0, 0); g.box(p[0], floor / 2 - 0.45, p[2], 5.4, -floor - 0.9, 1.6); } if (vee) for (const s of [-1, 1]) beam(g, P(len * 0.93, s * 0.3, floor), P(len * 0.93 + s * 1.6, s * 1.2, -0.85), 0.9, 0.7, [1, 0, 0]);
}
const NA: V2 = [-2351, 117.7], NB: V2 = [-2333, 67.7], SA: V2 = [-2329.9, 201.9], SB: V2 = [-2326, 255.2];
function garrison(): LandmarkBuild {
  const OX = -2338, OZ = 160, make = (lo: boolean): Geo => {
    const g = new Geo(); span(g, lo, NA, NB, false); span(g, lo, SA, SB, true);
    // lookout at the southern end: a small place with a bench
    const r = [-2322.9, 260, -2318.4, 259.7, -2316.7, 253.6, -2323.3, 254]; g.use(TOP).extrude(r, 0, 0.17); if (!lo) { rail(g, [[-2322.6, 0.17, 254.15], [-2317, 0.17, 253.8], [-2318.6, 0.17, 259.5]], 1.2, { metal: STAINLESS, bars: 4, every: 2 }); const f = Face.from(-2321.6, 258.8, -2319.4, 258.6, 0.17); g.use(M.wood); slab(g, f, 0, 0.4, f.len, 0.46, -0.22, 0.22, ''); g.use(STAINLESS); for (const u of [0.25, f.len - 0.25]) slab(g, f, u - 0.04, 0, u + 0.04, 0.4, -0.2, 0.2, 'tb'); }
    return clean(g).transformed(m4.translate(-OX, 0, -OZ));
  };
  const side = (a: V2, b: V2): number[][] => { const f = Face.from(a[0], a[1], b[0], b[1]); return [flat([f.p(0, 0, 3), f.p(f.len, 0, 3), f.p(f.len, 0, 2.6), f.p(0, 0, 2.6)]), flat([f.p(f.len, 0, -3), f.p(0, 0, -3), f.p(0, 0, -2.6), f.p(f.len, 0, -2.6)])]; };
  return { geo: make(false), far: make(true), solid: [...side(NA, NB), ...side(SA, SB)] };
}

// ---------------------------------------------------------------- Puente de Luz

const DECK_Y = 3.3, N0: V3 = [-1561, 0.15, 191], N1: V3 = [-1494.7, DECK_Y, 187.6], S1: V3 = [-1493.7, DECK_Y, 291.6], S0: V3 = [-1561, 0.15, 296.3];
/** A length of the yellow bridge: deck on two pipes, ribs on both sides that open like a hand. */
function yellow(g: Geo, lo: boolean, a: V3, b: V3, high: number, main: boolean): void {
  const f = Face.from(a[0], a[2], b[0], b[2]), len = f.len, Y = (u: number) => lerp(a[1], b[1], u / len), P = (u: number, d: number, h: number): V3 => f.p(u, Y(u) + h, d), W = 2.35, wave = (u: number) => (main ? high + 1.5 * Math.sin((Math.PI * u) / len) ** 2 : high), n = Math.max(2, Math.round(len / (lo ? 13 : 2.6)));
  g.use(TOP).quad(P(0, W, 0), P(len, W, 0), P(len, -W, 0), P(0, -W, 0)); g.quad(P(0, -W, -0.18), P(len, -W, -0.18), P(len, W, -0.18), P(0, W, -0.18)); g.use(YELLOW); for (const s of [-1, 1]) { beam(g, P(0, s * (W + 0.08), -0.08), P(len, s * (W + 0.08), -0.08), 0.18, 0.34); if (main || !lo) beam(g, P(0, s * 1.2, main ? -1.15 : -0.35), P(len, s * 1.2, main ? -1.15 : -0.35), 0.32, 0.32); }
  for (const s of [-1, 1]) { let last: V3 | null = null, low: V3 | null = null; for (let i = 0; i <= n; i++) { const u = (len * i) / n, h = wave(u), top = P(u, s * (W + 0.32 + 0.16 * h), h), knee = P(u, s * (W + 0.5), h * 0.42); if (!lo) { if (main) { const foot = P(u, s * 1.2, -1.15); beam(g, foot, P(u, s * (W + 0.1), -0.1), 0.1, 0.12, [f.ux, 0, f.uz]); if (s > 0) beam(g, foot, P(u, -1.2, -1.15), 0.1, 0.1, [0, 1, 0], false); if (i < n) beam(g, foot, P(u + len / n, s * 1.2, -0.2), 0.08, 0.08, [0, 1, 0], false); } beam(g, P(u, s * (W + 0.1), -0.1), knee, 0.11, 0.15, [f.ux, 0, f.uz], false); beam(g, knee, top, 0.09, 0.12, [f.ux, 0, f.uz]); }
      const mid = P(u, s * (W + 0.42), 1.1); if (last) { beam(g, last, top, lo ? 0.2 : 0.14, lo ? 0.2 : 0.14, [0, 1, 0], false); beam(g, low!, mid, 0.08, 0.08, [0, 1, 0], false); if (!lo) for (const q of [0.3, 0.55, 0.8]) beam(g, v3.lerp(P(u - len / n, s * (W + 0.1), 0), low!, q), v3.lerp(P(u, s * (W + 0.1), 0), mid, q), 0.03, 0.03, [0, 1, 0], false); } last = top; low = mid; } }
  if (!main) { g.use(M.concrete); const q = lerp(0, len, 0.42); for (const s of [-1, 1]) { const e = s > 0 ? f : f.back(), y = (u: number) => Y(s > 0 ? u : len - u) - 0.18, u0 = s > 0 ? 0 : len - q, u1 = s > 0 ? q : len; g.quad(e.p(u0, 0, 2), e.p(u1, 0, 2), e.p(u1, y(u1), 2), e.p(u0, y(u0), 2)); if (s > 0) g.quad(f.p(q, 0, 2), f.p(q, 0, -2), f.p(q, Y(q) - 0.18, -2), f.p(q, Y(q) - 0.18, 2)); } g.use(YELLOW); for (let u = q + 7; u < len - 1; u += 8) for (const s of [-1, 1]) beam(g, f.p(u, 0, s * 0.7), P(u, s * 1.2, -0.35), 0.24, 0.24, [1, 0, 0]); }
}
function puente(): LandmarkBuild {
  const OX = -1520, OZ = 240, make = (lo: boolean): Geo => {
    const g = new Geo(); yellow(g, lo, N1, S1, 2.5, true); yellow(g, lo, N0, [N1[0] - 2.4, DECK_Y, N1[2] + 0.1], 1.35, false); yellow(g, lo, S0, [S1[0] - 2.4, DECK_Y, S1[2] + 0.2], 1.35, false);
    // corners, and what carries the span: concrete at the rims of the cut, a pair of yellow posts between the tracks
    for (const [x, z] of [[N1[0], N1[2]], [S1[0], S1[2]]] as const) { g.use(TOP).box(x, DECK_Y - 0.09, z, 5.2, 0.19, 5.2); g.use(M.concrete).box(x, DECK_Y / 2 - 0.6, z, 3.4, DECK_Y + 1, 2.2, 'yY'); }
    if (!lo) for (const p of [[[-1497.1, 185.1], [-1492.2, 185.1], [-1492.2, 187.8]], [[-1491.2, 291.4], [-1491.2, 294.1], [-1496.2, 294.1]]]) rail(g, p.map(([x, z]): V3 => [x!, DECK_Y, z!]), 1.3, { metal: STAINLESS, bars: 4, every: 1.6 }); // round the outside of both corners: Commons, "Puente De Luz" by Francisco Gazitua, 2025-08-25 02
    const f = Face.from(N1[0], N1[2], S1[0], S1[2]), u = 62, floor = Math.min(bedAt(-1494), -1); g.use(YELLOW); for (const s of [-1, 1]) for (const d of [-1.6, 1.6]) beam(g, f.p(u, floor + 1, s * 0.5), f.p(u + d, DECK_Y - 1.3, s * 1.2), 0.34, 0.34, [1, 0, 0]); g.use(M.concrete); const p = f.p(u, 0, 0); g.box(p[0], floor + 0.5, p[2], 2.6, 1.1, 2, 'y');
    return clean(g).transformed(m4.translate(-OX, 0, -OZ));
  };
  const ramp = (a: V3, b: V3): number[] => { const f = Face.from(a[0], a[2], b[0], b[2]); return flat([f.p(0.5, 0, 2.8), f.p(f.len + 2, 0, 2.8), f.p(f.len + 2, 0, -2.8), f.p(0.5, 0, -2.8)]); };
  return { geo: make(false), far: make(true), solid: [ramp(N0, N1), ramp(S0, S1)] };
}

// ---------------------------------------------------------------- Sir Isaac Brock Bridge

function brock(): LandmarkBuild {
  const OX = -1777.7, OZ = 236, Z0 = 204.6, Z1 = 267.6, HX = 7.25, n = 8, dz = (Z1 - Z0) / n, LOW = 0.55, HIGH = 8.4, make = (lo: boolean): Geo => {
    const g = new Geo(), z = (i: number) => Z0 + i * dz - OZ, up: V3 = [1, 0, 0]; g.use(TRUSS);
    for (const s of [-1, 1]) {
      const x = s * HX, B = (i: number): V3 => [x, LOW, z(i)], T = (i: number): V3 => [x, HIGH, z(i)]; beam(g, B(0), B(n), 0.42, 0.55); beam(g, T(1), T(n - 1), 0.5, 0.5); beam(g, B(0), T(1), 0.46, 0.5, up); beam(g, B(n), T(n - 1), 0.46, 0.5, up);
      for (let i = 1; i < n; i++) { if (i % 2 === 0) { beam(g, B(i), T(i - 1), 0.34, 0.4, up); beam(g, B(i), T(i + 1), 0.34, 0.4, up); } if (!lo) beam(g, B(i), T(i), 0.26, 0.3, up); }
      if (!lo) { g.use(PLATE); for (let i = 0; i <= n; i++) { g.box(x, LOW + 0.18, z(i), 0.48, 1.1, i % 2 ? 0.9 : 1.6); if (i && i < n) g.box(x, HIGH - 0.2, z(i), 0.55, 1, i % 2 ? 1.6 : 0.9); } g.use(TRUSS); for (const y of [0.95, 1.25]) beam(g, [s * (HX - 0.32), y, z(0)], [s * (HX - 0.32), y, z(n)], 0.06, 0.12); }
    }
    for (let i = 1; i < n; i++) { const a: V3 = [-HX, HIGH, z(i)], b: V3 = [HX, HIGH, z(i)]; beam(g, a, b, 0.3, 0.36); if (i < n - 1 && !lo) { beam(g, a, [HX, HIGH, z(i + 1)], 0.16, 0.18); beam(g, b, [-HX, HIGH, z(i + 1)], 0.16, 0.18); } if (lo) continue; const y = HIGH - (i === 1 || i === n - 1 ? 1.35 : 0.95); beam(g, [-HX, y, z(i)], [HX, y, z(i)], 0.2, 0.22); for (let k = 0; k < 8; k++) beam(g, [lerp(-HX, HX, k / 8), k % 2 ? HIGH - 0.1 : y, z(i)], [lerp(-HX, HX, (k + 1) / 8), k % 2 ? y : HIGH - 0.1, z(i)], 0.1, 0.12, [0, 0, 1], false); for (const s of [-1, 1]) beam(g, [s * HX, y - 1.1, z(i)], [s * (HX - 1.5), y, z(i)], 0.14, 0.18, [0, 0, 1], false); }
    // below the street: cross girders and what the trusses rest on
    if (!lo) for (let i = 0; i <= n; i++) beam(g, [-9.6, -1.53, z(i)], [9.6, -1.53, z(i)], 0.4, 0.71); g.use(M.concrete); const floor = Math.min(bedAt(OX), -1); for (const e of [z(0) - 0.7, z(n) + 0.7]) g.box(0, floor / 2 - 1, e, 19.4, -floor - 2, 1.5); if (!lo) { g.use(L.frameDark); for (const s of [-1, 1]) for (const e of [0, n]) g.box(s * HX, 0.12, z(e), 0.8, 0.3, 0.9); }
    return clean(g);
  };
  return { geo: make(false), far: make(true), solid: [-1, 1].map((s) => { const x = OX + s * HX; return [x - 0.25, Z0 - 0.3, x - 0.25, Z1 + 0.3, x + 0.25, Z1 + 0.3, x + 0.25, Z0 - 0.3]; }) };
}

const strip = (x0: number, z0: number, x1: number, z1: number, w: number): number[] => { const f = Face.from(x0, z0, x1, z1); return flat([f.p(0, 0, w), f.p(f.len, 0, w), f.p(f.len, 0, -w), f.p(0, 0, -w)]); };
export const WEST_BRIDGES: LandmarkDef[] = [
  { id: 'garrison-crossing', name: 'Garrison Crossing', blurb: 'Two stainless steel arches that lean away from each other over the railway', x: -2338, z: 160, yaw: 0, clear: [], rails: 'feet', bare: [strip(...NA, ...NB, 5), strip(...SA, ...SB, 5)], view: lookFrom(-2338, 194, -2328, 225), build: garrison },
  { id: 'puente-de-luz', name: 'Puente de Luz', blurb: 'The yellow Bridge of Light by the Chilean artist Francisco Gazitúa', x: -1520, z: 240, yaw: 0, clear: [], rails: 'feet', bare: [strip(N0[0], N0[2], N1[0] + 3, N1[2], 3.4), strip(S0[0], S0[2], S1[0] + 3, S1[2], 3.4), strip(N1[0], N1[2], S1[0], S1[2], 4)], view: lookFrom(-1528, 302, -1494, 262), build: puente },
  { id: 'bathurst-bridge', name: 'Sir Isaac Brock Bridge', blurb: 'Steel trusses of 1903 that carry Bathurst Street over the railway', x: -1777.7, z: 236, yaw: 0, clear: [], rails: 'feet', view: lookFrom(-1786, 290, -1777, 250), build: brock },
];
