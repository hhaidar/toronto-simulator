/**
 * Fort York, where Toronto began: seven buildings of 1813 to 1815 and one of 1814 rebuilt, on a level parade behind earth ramparts. The stone wall holds
 * the bank on its inner side, outside there is only grass (photographs and the air photo of 2023 show it so). Ground: src/shared/fort-ground.ts, which
 * also tells a walker how high they stand. Outlines from OpenStreetMap, heights from the City's survey. Known guesses: the back sides of the
 * barracks, the insides of the gates, the height of the flagpole, the well house.
 */
import { Geo, m4, rng, v3, type V2, type V3 } from '../../core/geo.ts';
import { defineMaterial, Emit } from '../../core/materials.ts';
import { EDGE, HALF, PARADE as P, RUNS, WAY_EAST, WAY_WEST, fortHeight, near, toWall } from '../../shared/fort-ground.ts';
import { Face, beam, ccw, clean, lerp, lookFrom, pathOffset, rect, reveal, ringOffset, sheet, slab, steps, window } from './kit.ts';
import { GL, M } from './mats.ts';
import type { LandmarkBuild, LandmarkDef, PropLight } from './types.ts';

const OX = -1966, OZ = 336;
const mat = (n: string, color: V3, rough: number, o: object = {}) => defineMaterial(`lm.fy.${n}`, { color, rough, ...o });
export const RUBBLE = mat('rubble', [0.55, 0.51, 0.435], 0.92, { tex: 'limestone', texSize: 1.25 });
const COPE = mat('cope', [0.6, 0.575, 0.51], 0.9, { tex: 'limestone', texSize: 1.9 }), BRICK = mat('brick', [0.55, 0.29, 0.2], 0.92, { tex: 'brick_red' }), SHINGLE = mat('shingle', [0.37, 0.325, 0.275], 0.93, { tex: 'wood_planks', texSize: 1.3 });
const CLAP = mat('clapboard', [0.71, 0.695, 0.635], 0.85, { tex: 'wood_planks', texSize: 1.5 }), BLUE = mat('clapboard.blue', [0.555, 0.625, 0.665], 0.85, { tex: 'wood_planks', texSize: 1.5 }), TIMBER = mat('timber', [0.43, 0.405, 0.365], 0.9, { tex: 'wood_planks', texSize: 1.6 });
const GREEN = mat('green', [0.075, 0.165, 0.155], 0.55), CREAM = mat('cream', [0.78, 0.765, 0.69], 0.6), IRON = mat('iron', [0.045, 0.045, 0.05], 0.55, { metal: 0.5 }), SHEET = mat('sheet', [0.74, 0.765, 0.75], 0.5, { metal: 0.3 }), COPPER = mat('copper', [0.36, 0.5, 0.42], 0.7, { metal: 0.2 });
const PATH = mat('path', [0.5, 0.455, 0.385], 0.95, { tex: 'asphalt' }), PAVE = mat('pave', [0.56, 0.545, 0.505], 0.9, { tex: 'concrete' }), PAD = mat('pad', [0.5, 0.31, 0.24], 0.92, { tex: 'pavers_brick' }), DARK = mat('slit', [0.03, 0.03, 0.03], 0.9), GRAVEL = mat('gravel', [0.5, 0.47, 0.42], 0.97, { tex: 'roof_gravel' });
const flagOf = (n: string, c: V3) => mat(`flag.${n}`, c, 0.75, { translucent: 0.4, wind: 0.2 }), FB = flagOf('blue', [0.02, 0.09, 0.36]), FW = flagOf('white', [0.9, 0.9, 0.88]), FR = flagOf('red', [0.75, 0.05, 0.12]);
const LANTERN = mat('lantern', [0.9, 0.82, 0.66], 0.5, { emissive: [1, 0.74, 0.42], emit: 7, channel: Emit.Night, noSnow: true });

/** Quads between two lines of points; the texture lies in world axes, so that ribbons of the same stuff join without a seam. */
function strip(g: Geo, a: V3[], b: V3[]): void { for (let i = 0; i + 1 < a.length; i++) { const q = [a[i]!, a[i + 1]!, b[i + 1]!, b[i]!] as const; g.quad(...q, q.map((p) => [p[0], p[2]] as V2) as [V2, V2, V2, V2]); } }
/** Level path of a width w along a line. */
function trail(g: Geo, p: number[], w: number, y = P + 0.03): void { const l = pathOffset(p, -w / 2), r = pathOffset(p, w / 2), at = (q: number[]): V3[] => { const o: V3[] = []; for (let i = 0; i < q.length; i += 2) o.push([q[i]!, y, q[i + 1]!]); return o; }; strip(g, at(r), at(l)); }
/** Boards run along a wall, not up: exchange the axes of the texture. */
function turn(g: Geo, from: number, ...mats: number[]): void { for (let i = from; i < g.vertexCount; i++) if (mats.includes(g.mat[i]!)) { const u = g.uv[i * 2]!; g.uv[i * 2] = g.uv[i * 2 + 1]!; g.uv[i * 2 + 1] = u; } }

// ---------------------------------------------------------------- ground

/** The slopes round the fort: lines from the wall out to the level ground, cut at the distances where the slope changes. */
function slopes(g: Geo, lo: boolean): void {
  const step = lo ? 15 : 3.6, E = EDGE, n = E.length / 2, S: number[] = [0]; for (let i = 0; i < n; i++) { const j = (i + 1) % n; S.push(S[i]! + Math.hypot(E[j * 2]! - E[i * 2]!, E[j * 2 + 1]! - E[i * 2 + 1]!)); } const all = S[n]!;
  const edge = (s: number): V2 => { s = ((s % all) + all) % all; let i = 0; while (i < n - 1 && s > S[i + 1]!) i++; const j = (i + 1) % n, t = (s - S[i]!) / (S[i + 1]! - S[i]!); return [lerp(E[i * 2]!, E[j * 2]!, t), lerp(E[i * 2 + 1]!, E[j * 2 + 1]!, t)]; };
  const hit = (x: number, z: number, dx: number, dz: number): number => { let best = 1e9, s = 0; for (let i = 0; i < n; i++) { const j = (i + 1) % n, ax = E[i * 2]! - x, az = E[i * 2 + 1]! - z, ex = E[j * 2]! - E[i * 2]!, ez = E[j * 2 + 1]! - E[i * 2 + 1]!, D = dx * ez - dz * ex; if (Math.abs(D) < 1e-9) continue; const t = (ax * ez - az * ex) / D, q = (ax * dz - az * dx) / D; if (t > 0 && t < best && q >= 0 && q <= 1) { best = t; s = lerp(S[i]!, S[i + 1]!, q); } } return s; };
  type Col = { line: V2[]; s: number; fixed?: boolean }; const cols: Col[] = [];
  RUNS.forEach((run, r) => {
    const p = run.flatMap((q) => [q.x, q.z]), o = pathOffset(p, HALF), N = run.map((_, i): V2 => { const x = o[i * 2]! - p[i * 2]!, z = o[i * 2 + 1]! - p[i * 2 + 1]!, l = Math.hypot(x, z); return [x / l, z / l]; });
    const put = (x: number, z: number, d: V2) => cols.push({ line: [[x, z]], s: hit(x, z, d[0], d[1]) });
    for (let i = 0; i + 1 < run.length; i++) {
      const ax = o[i * 2]!, az = o[i * 2 + 1]!, bx = o[i * 2 + 2]!, bz = o[i * 2 + 3]!, L = Math.hypot(bx - ax, bz - az), m = Math.max(1, Math.round(L / step)), f: V2 = [-(bz - az) / L, (bx - ax) / L];
      if (lo && i && L < 3) continue; for (let q = i ? 0 : 1; q < m; q++) { const t = q / m, w = 1 - Math.abs(2 * t - 1), k = N[i]!, e = N[i + 1]!; put(lerp(ax, bx, t), lerp(az, bz, t), [lerp(lerp(k[0], e[0], t), f[0], w), lerp(lerp(k[1], e[1], t), f[1], w)]); }
    }
    // at the gate: the end of the bank, the two edges of the way, the end of the bank on the other side
    const next = RUNS[1 - r]!, w = r ? WAY_WEST : WAY_EAST, e = p.length - 2, no = pathOffset(next.flatMap((q) => [q.x, q.z]), HALF), A: V2 = [o[e]!, o[e + 1]!], B: V2 = [no[0]!, no[1]!], mid: number[] = w.flatMap((q) => [q[0]!, q[1]!]);
    const side = (from: V2, sgn: number, more: number): V2[] => { const q = pathOffset(mid, 1).map((v, i) => mid[i]! + (v - mid[i]!) * sgn * (w[i >> 1]![3]! + more)), l: V2[] = [from]; for (let i = 2; i < q.length; i += 2) l.push([q[i]!, q[i + 1]!]); return l; };
    if (r) for (const [from, sgn, more] of [[A, 1, 0.35], [A, 1, 0], [B, -1, 0], [B, -1, 0.35]] as const) { const l = side(from, sgn, more), z = l[l.length - 1]!; cols.push({ line: l, s: hit(z[0] + 4, z[1], -1, 0), fixed: true }); }
    else { const L = Math.hypot(B[0] - A[0], B[1] - A[1]), d: V2 = [-(B[1] - A[1]) / L, (B[0] - A[0]) / L], u: V2 = [(B[0] - A[0]) / L, (B[1] - A[1]) / L]; for (const [q, more] of [[A, -0.35], [A, 0], [[(A[0] + B[0]) / 2, (A[1] + B[1]) / 2], 0], [B, 0], [B, 0.35]] as [V2, number][]) { const a: V2 = [q[0] + d[0] * 0.3 + u[0] * more, q[1] + d[1] * 0.3 + u[1] * more], b: V2 = [a[0] + d[0] * 3.6, a[1] + d[1] * 3.6]; cols.push({ line: [q, a, b], s: hit(b[0], b[1], d[0], d[1]) }); } }
  });
  // the outer ends in order, so that no two lines cross
  const m = cols.length; for (let i = 1; i < m; i++) { while (cols[i]!.s < cols[i - 1]!.s - all / 2) cols[i]!.s += all; while (cols[i]!.s > cols[i - 1]!.s + all / 2) cols[i]!.s -= all; }
  const up: number[] = [], down: number[] = []; for (let i = 0; i < m; i++) up.push(Math.max(cols[i]!.s, i ? up[i - 1]! : -1e9)); for (let i = m - 1; i >= 0; i--) down[i] = Math.min(cols[i]!.s, i < m - 1 ? down[i + 1]! : 1e9);
  cols.forEach((c, i) => { if (!c.fixed) c.line.push(edge((up[i]! + down[i]!) / 2)); });
  const D = lo ? [HALF, 3.6, 7.2, 12.4, 26, 30] : [HALF, 2, 3.6, 5.4, 7.2, 8.8, 10.6, 12.4, 19, 26, 30], R = D.length + (lo ? 1 : 4), pts: V3[][] = Array.from({ length: R }, () => []);
  for (const c of cols) {
    const L = [0]; for (let i = 1; i < c.line.length; i++) L.push(L[i - 1]! + Math.hypot(c.line[i]![0] - c.line[i - 1]![0], c.line[i]![1] - c.line[i - 1]![1])); const len = L[L.length - 1]!;
    const at = (s: number): V2 => { let i = 1; while (i < L.length - 1 && s > L[i]!) i++; const t = (s - L[i - 1]!) / Math.max(1e-6, L[i]! - L[i - 1]!), a = c.line[i - 1]!, b = c.line[i]!; return [lerp(a[0], b[0], t), lerp(a[1], b[1], t)]; };
    const s: number[] = [0], road: number[] = [], off = (q: number) => { const e = near(1, ...at(q)); return e[0] - e[2]; }; let j = 1, last = 0;
    for (let q = 0.8; q < len - 1.5; q += 0.8) { const e = toWall(...at(q)); while (j < D.length && e >= D[j]!) { let a = q - 0.8, b = q; for (let k = 0; k < 6; k++) { const m = (a + b) / 2; if (toWall(...at(m)) >= D[j]!) b = m; else a = m; } s.push(b); j++; } }
    if (!lo && !c.fixed && c.line[0]![0] > -1870 && c.line[0]![0] < -1830) for (let q = 4; q < Math.min(len - 1.5, 26); q += 0.4) { const e = off(q); if (q > 4 && e <= 0 !== last <= 0) { let a = q - 0.4, b = q; for (let k = 0; k < 6; k++) { const m = (a + b) / 2; if (off(m) <= 0 === last <= 0) a = m; else b = m; } road.push(last <= 0 ? a : b); } last = e; }
    const have = s.length, rest = R - have; for (let i = 1; i <= rest; i++) s.push(lerp(s[have - 1]!, len, i / rest)); for (const q of road) { let b = 1; for (let i = 1; i < R - 1; i++) if (Math.abs(s[i]! - q) < Math.abs(s[b]! - q)) b = i; s[b] = q; } s.sort((a, b) => a - b);
    s.forEach((q, i) => { const p = at(q); pts[i]!.push([p[0], i === R - 1 ? 0.1 : fortHeight(...p) ?? 0.15, p[1]]); });
  }
  g.use(M.grass); const at = (i: number, j: number) => pts[Math.max(0, Math.min(R - 1, j))]![(i + m) % m]!, base = g.vertexCount;
  for (let j = 0; j < R; j++) for (let i = 0; i < m; i++) { const p = at(i, j), c = v3.cross(v3.sub(at(i, j + 1), at(i, j - 1)), v3.sub(at(i + 1, j), at(i - 1, j))), n = v3.norm(c); g.v(p, n[1] > 0.05 ? n : [0, 1, 0], p[0], p[2]); }
  for (let j = 0; j + 1 < R; j++) for (let i = 0; i < m; i++) { const i1 = (i + 1) % m, a = base + j * m + i, b = base + j * m + i1, c = base + (j + 1) * m + i1, d = base + (j + 1) * m + i; if (Math.max(at(i, j)[1], at(i + 1, j)[1], at(i + 1, j + 1)[1], at(i, j + 1)[1]) < 0.151) continue; g.tri(a, c, b); g.tri(a, d, c); }
}
/** Stone wall that holds the bank: its inner face, the coping, a lip over the grass. */
function walls(g: Geo, lo: boolean, solid: number[][]): void {
  for (const run of RUNS) {
    const use = lo ? run.filter((q, i) => i === 0 || i === run.length - 1 || Math.hypot(q.x - run[i - 1]!.x, q.z - run[i - 1]!.z) > 2) : run, p = use.flatMap((q) => [q.x, q.z]), I = pathOffset(p, -HALF), O = pathOffset(p, HALF), at = (r: number[], y: (i: number) => number): V3[] => use.map((_, i) => [r[i * 2]!, y(i), r[i * 2 + 1]!]);
    const T = (i: number) => P + use[i]!.top, Ii = pathOffset(p, -HALF - 0.05), face = (a: V3[], b: V3[], c: number) => { g.use(c); let u = 0; for (let i = 0; i + 1 < a.length; i++) { const L = Math.hypot(a[i + 1]![0] - a[i]![0], a[i + 1]![2] - a[i]![2]); g.quad(a[i + 1]!, a[i]!, b[i]!, b[i + 1]!, [[u + L, a[i + 1]![1]], [u, a[i]![1]], [u, b[i]![1]], [u + L, b[i + 1]![1]]]); u += L; } };
    face(at(I, () => P - 0.05), at(I, (i) => T(i) - 0.13), RUBBLE); if (!lo) { face(at(I, (i) => T(i) - 0.13), at(Ii, (i) => T(i) - 0.13), COPE); face(at(Ii, (i) => T(i) - 0.13), at(Ii, T), COPE); }
    g.use(COPE); strip(g, at(O, T), at(lo ? I : Ii, T)); face(at(O, T).reverse(), at(O, (i) => T(i) - 0.3).reverse(), COPE);
    const back: number[] = []; for (let i = I.length - 2; i >= 0; i -= 2) back.push(I[i]!, I[i + 1]!); solid.push([...O, ...back]);
    for (const e of [0, use.length - 1]) { const a = use[e]!, b = use[e ? e - 1 : 1]!, L = Math.hypot(a.x - b.x, a.z - b.z), ux = (a.x - b.x) / L, uz = (a.z - b.z) / L, f = new Face([a.x, 0, a.z], ux, uz, 1); g.use(RUBBLE); slab(g, f, -0.4, P - 0.4, 0.2, T(e) + 0.25, -0.55, 0.55, ''); g.use(COPE); slab(g, f, -0.48, T(e) + 0.25, 0.28, T(e) + 0.38, -0.63, 0.63); g.quad(f.p(0.28, T(e) + 0.25, -0.63), f.p(-0.48, T(e) + 0.25, -0.63), f.p(-0.48, T(e) + 0.38, -0.63), f.p(0.28, T(e) + 0.38, -0.63)); g.use(RUBBLE); g.quad(f.p(0.2, P - 0.4, -0.55), f.p(-0.4, P - 0.4, -0.55), f.p(-0.4, T(e) + 0.25, -0.55), f.p(0.2, T(e) + 0.25, -0.55)); }
  }
  // the banks end at the ways in low walls
  for (const [ax, az, bx, bz, top] of [[-2072.2, 344.3, -2078.4, 345.55, 1.5], [-2071.3, 348.9, -2077.5, 350.15, 1.5], [-1861.3, 302.1, -1858, 299.95, 0.9], [-1858.6, 305.6, -1855.3, 303.45, 1.1]] as const) {
    const d = Math.hypot(bx - ax, bz - az), f = Face.from(ax, az, bx, bz), y0 = P + top, y1 = P + top - 0.35, low = 0.9; for (const s of [1, -1]) { const w = s > 0 ? f : f.back(), a = s > 0 ? y0 : y1, b = s > 0 ? y1 : y0; g.use(RUBBLE); g.quad(w.p(0, low, 0.26), w.p(d, low, 0.26), w.p(d, b, 0.26), w.p(0, a, 0.26)); }
    g.use(COPE); g.quad(f.p(0, y0, 0.32), f.p(d, y1, 0.32), f.p(d, y1, -0.32), f.p(0, y0, -0.32)); for (const s of [1, -1]) { const w = s > 0 ? f : f.back(), a = s > 0 ? y0 : y1, b = s > 0 ? y1 : y0; g.quad(w.p(0, a - 0.12, 0.32), w.p(d, b - 0.12, 0.32), w.p(d, b, 0.32), w.p(0, a, 0.32)); }
    g.use(RUBBLE); g.quad(f.p(d, low, 0.26), f.p(d, low, -0.26), f.p(d, y1, -0.26), f.p(d, y1, 0.26)); solid.push([...f.p(0, 0, 0.3), ...f.p(d, 0, 0.3), ...f.p(d, 0, -0.3), ...f.p(0, 0, -0.3)].filter((_, i) => i % 3 !== 1));
  }
}
function paths(g: Geo, lo: boolean): void {
  const inner = RUNS.flatMap((run) => pathOffset(run.flatMap((q) => [q.x, q.z]), -HALF)); g.use(M.grass).cap(inner, P);
  for (const [a, b] of [[0, 1], [1, 0]] as const) { const p = RUNS[a]!, q = RUNS[b]!, i = pathOffset(p.flatMap((k) => [k.x, k.z]), -HALF), o = pathOffset(p.flatMap((k) => [k.x, k.z]), HALF), i1 = pathOffset(q.flatMap((k) => [k.x, k.z]), -HALF), o1 = pathOffset(q.flatMap((k) => [k.x, k.z]), HALF), e = i.length - 2; strip(g, [[o[e]!, P, o[e + 1]!], [o1[0]!, P, o1[1]!]], [[i[e]!, P, i[e + 1]!], [i1[0]!, P, i1[1]!]]); }
  g.use(PATH); for (const w of [WAY_WEST, WAY_EAST]) { // out of the gates
    const mid = w.flatMap((q) => [q[0]!, q[1]!]), q = pathOffset(mid, 1), L: V3[] = [], R: V3[] = []; for (let i = 0; i < w.length; i++) for (let k = 0; k < (i < w.length - 1 && !lo ? 3 : 1); k++) { const t = k / 3, j = Math.min(w.length - 1, i + 1), v = (f: (n: number) => number) => lerp(f(i), f(j), t), h = v((n) => w[n]![3]! + 0.02), x = v((n) => mid[n * 2]!), z = v((n) => mid[n * 2 + 1]!), nx = v((n) => q[n * 2]! - mid[n * 2]!), nz = v((n) => q[n * 2 + 1]! - mid[n * 2 + 1]!), y = v((n) => w[n]![2]!) + 0.03; R.push([x + nx * h, y, z + nz * h]); L.push([x - nx * h, y, z - nz * h]); } strip(g, R, L);
  }
  trail(g, [-2071.75, 346.6, -2062.5, 344.9, -2050.8, 342.7, -2027.9, 337.4, -2022.1, 336.4, -1951, 327.5, -1942, 326.4, -1934.1, 327.2, -1923.7, 324.5, -1899.4, 318.4, -1872.4, 310.9, -1866.6, 308.2, -1859.95, 303.85], 4.6);
  trail(g, [-1903, 319.4, -1898.6, 322.4, -1895.4, 327.4, -1892.2, 333, -1888, 337, -1882, 338.8, -1876, 337.4, -1871, 333, -1868.6, 327, -1869.3, 320.5, -1870.6, 315, -1869, 309.5], 3.4); trail(g, [-1878.5, 337.6, -1874.8, 339.6, -1871.6, 341.6], 3);
  trail(g, [-2053.2, 343, -2054.6, 330, -2057.6, 312, -2058.8, 300, -2057, 289.6, -2060.9, 285.6, -2061.4, 280, -2058.4, 273.2, -2054, 270.6, -2048, 271.4], 2); trail(g, [-2052.4, 343, -2050.4, 352, -2046.4, 374], 2.4); trail(g, [-2057, 288.6, -2047, 293.7], 1.8);
  trail(g, [-2024.6, 292.6, -2015, 297.6, -2008, 301, -1996, 304, -1985, 306.6, -1976, 307.8, -1969, 310, -1962, 314, -1956, 318, -1953.4, 323, -1950, 326.6], 1.8); trail(g, [-1979, 306.8, -1975, 299, -1970.4, 291.4, -1966, 289.2, -1958, 293, -1943, 301.4, -1935, 305.8, -1929.2, 311, -1926.4, 316.4, -1925.2, 323], 1.4);
  g.use(PAVE).cap([-2071.5, 344.6, -2071, 348.8, -2061.2, 354, -2059.2, 364, -2057.6, 363.6, -2060.6, 349, -2060.6, 342, -2063.4, 332.2, -2067.4, 331.8, -2069.6, 344], P + 0.045);
  g.use(PAD).cap([-2071.8, 276.6, -2093.7, 293.9, -2087.9, 301.2, -2066, 283.9], P + 0.03); for (const q of [[-2002.8, 287.2, -1999.4, 290.6, -1988.8, 281.6, -1992.4, 278.4], [-1960.6, 384.6, -1957.4, 386.2, -1954.6, 383.6, -1958.4, 380.4], [-1939.9, 376.6, -1946.2, 376, -1945.6, 381.4, -1940.5, 381.4]]) g.cap(ccw(q), P + 0.03);
  if (lo) return; for (const [x, z] of [[-1967, 306.4], [-1957.4, 312], [-1948, 317.3], [-1938.6, 322.8]]) g.cap(ccw([x! - 1.1, z! - 0.6, x! + 0.9, z! + 0.5, x! + 0.1, z! + 2, x! - 1.9, z! + 0.9]), P + 0.035);
  g.use(GRAVEL).cap(ccw([-2136, 266, -2106, 262, -2092, 268, -2095, 276, -2116, 284, -2134, 286]), 0.3);
}

// ---------------------------------------------------------------- buildings

interface Hole { u: number; w: number; v: number; h: number; kind: 'door' | 'sash' | 'slit' | 'shutter' }
const door = (u: number, w = 1.15, h = 2.1): Hole => ({ u, w, v: 0.15, h, kind: 'door' }), sash = (u: number, v = 0.85, w = 0.95, h = 1.35): Hole => ({ u, w, v, h, kind: 'sash' });
/** Windows every `every` metres along a wall, none where a door is. */
const row = (len: number, every: number, doors: number[], v = 0.85): Hole[] => { const n = Math.max(1, Math.round(len / every)), o: Hole[] = doors.map((u) => door(u)); for (let i = 0; i < n; i++) { const u = ((i + 0.5) * len) / n; if (doors.every((d) => Math.abs(d - u) > 1.35)) o.push(sash(u, v)); } return o; };
/** Fill the openings of a wall that has its holes. */
function fill(g: Geo, f: Face, holes: Hole[], wall: number, trim: number, r: () => number, lo: boolean): void {
  for (const h of holes) {
    const l = rect(h.u - h.w / 2, h.v, h.u + h.w / 2, h.v + h.h); const lit = r();
    if (h.kind === 'slit') { g.use(DARK); sheet(g, f, l, [], lo ? 0.02 : -0.14); if (!lo) { g.use(wall); reveal(g, f, l, 0, -0.14); } continue; }
    if (h.kind === 'sash') { if (lo) { g.use(GL.dark); sheet(g, f, l, [], 0.02); continue; } window(g, f, l, { glass: lit < 0.7 ? GL.dark : GL.dim, frame: CREAM, depth: 0.13, t: 0.05, mullions: 2, transoms: [0.25, 0.5, 0.75], bar: 0.028 }, wall); }
    else if (h.kind === 'door') { g.use(trim); if (lo) { sheet(g, f, l, [], 0.02); continue; } sheet(g, f, l, [], -0.12); g.use(wall); reveal(g, f, l, 0, -0.12); g.use(trim); for (const v of [0.35, 1.1, h.h - 0.35]) slab(g, f, h.u - h.w / 2 + 0.12, h.v + v - 0.08, h.u + h.w / 2 - 0.12, h.v + v + 0.08, -0.12, -0.08); g.use(IRON); slab(g, f, h.u + h.w / 2 - 0.2, h.v + 0.95, h.u + h.w / 2 - 0.12, h.v + 1.05, -0.12, -0.05); g.use(COPE); steps(g, f, h.u - h.w / 2 - 0.2, h.u + h.w / 2 + 0.2, 0, 1, 0.15, 0.45); }
    else { g.use(trim); if (lo) { sheet(g, f, l, [], 0.02); continue; } slab(g, f, h.u - h.w / 2, h.v, h.u + h.w / 2, h.v + h.h, 0, 0.06); g.use(IRON); for (const v of [0.2, 0.8]) slab(g, f, h.u - h.w / 2 + 0.05, h.v + h.h * v - 0.025, h.u + h.w / 2 - 0.1, h.v + h.h * v + 0.025, 0.06, 0.075, 'lr'); }
    if (h.kind !== 'shutter') { g.use(trim); const b = h.v + h.h; slab(g, f, h.u - h.w / 2 - 0.1, h.v, h.u - h.w / 2, b, 0, 0.035, 'b'); slab(g, f, h.u + h.w / 2, h.v, h.u + h.w / 2 + 0.1, b, 0, 0.035, 'b'); slab(g, f, h.u - h.w / 2 - 0.1, b, h.u + h.w / 2 + 0.1, b + 0.11, 0, 0.045); if (h.kind === 'sash') slab(g, f, h.u - h.w / 2 - 0.12, h.v - 0.07, h.u + h.w / 2 + 0.12, h.v, 0, 0.09); }
  }
}
interface House { eave: number; ridge: number; wall: number; roof?: number; trim?: number; holes: Hole[][]; /** along the ridge, or a little beside it */ chimneys?: number[]; over?: number; base?: number; gutter?: boolean; y?: number; stack?: number }
/** House with a gable roof over four corners, counter-clockwise from above, its first side a long one. */
function house(g: Geo, lo: boolean, q: number[], o: House, r: () => number): void {
  const F = Face.ring(q, o.y ?? P), f = F[0]!, L = f.len, W = F[1]!.len, { eave, ridge, wall, roof = SHINGLE, trim = GREEN, over = 0.32, base = 0 } = o, from = g.vertexCount;
  F.forEach((s, i) => { const hs = o.holes[i] ?? [], out: V2[] = i % 2 ? [[0, -0.3], [s.len, -0.3], [s.len, eave], [s.len / 2, ridge], [0, eave]] : rect(0, -0.3, s.len, eave); g.use(wall); sheet(g, s, out, lo ? [] : hs.filter((h) => h.kind !== 'shutter').map((h) => rect(h.u - h.w / 2, h.v, h.u + h.w / 2, h.v + h.h))); fill(g, s, hs, wall, trim, r, lo); if (base && !lo) { g.use(RUBBLE); let u = 0; for (const h of [...hs.filter((h) => h.kind === 'door').sort((a, b) => a.u - b.u), null]) { const e = h ? h.u - h.w / 2 - 0.1 : s.len; slab(g, s, u, -0.3, e, base, 0, 0.05); if (h) u = h.u + h.w / 2 + 0.1; } } });
  const k = (ridge - eave) / (W / 2), e = lo ? 0.2 : 0.28, t = 0.09, at = (side: number, u: number, d: number, up: number): V3 => { const s = side ? -W - d : d; return f.p(u, eave - d * k + up, s); }; // d = distance outside the wall on that side
  for (const s of [0, 1]) { const A = at(s, s ? L + e : -e, over, t), B = at(s, s ? -e : L + e, over, t), C = at(s, s ? -e : L + e, -W / 2, t), D = at(s, s ? L + e : -e, -W / 2, t); g.use(roof).quad(A, B, C, D); if (lo) continue; g.use(TIMBER); const a = at(s, s ? L + e : -e, over, -0.07), b = at(s, s ? -e : L + e, over, -0.07), c = at(s, s ? -e : L + e, 0, -0.07), d = at(s, s ? L + e : -e, 0, -0.07); g.quad(a, b, B, A); g.quad(d, c, b, a); const c1 = at(s, s ? -e : L + e, -W / 2, -0.07), d1 = at(s, s ? L + e : -e, -W / 2, -0.07); g.quad(b, c1, C, B); g.quad(d1, a, A, D); const w0 = at(s, s ? L : 0, over, -0.07), w1 = at(s, s ? L : 0, -W / 2, -0.07), v0 = at(s, s ? 0 : L, over, -0.07), v1 = at(s, s ? 0 : L, -W / 2, -0.07); g.quad(d1, w1, w0, a); g.quad(b, v0, v1, c1); if (o.gutter && !s) { g.use(SHEET); g.tube([at(0, -e, over + 0.06, -0.02), at(0, L + e, over + 0.06, -0.02)], 0.055, 6); for (const u of [0.35, L - 0.35]) g.tube([at(0, u, over + 0.05, -0.08), f.p(u, eave - 0.35, 0.07), f.p(u, 0.1, 0.07)], 0.035, 5, false); } }
  for (const u of o.chimneys ?? []) { const c = f.p(u, 0, -W / 2), h = o.stack ?? 1.05; g.use(BRICK); const p = new Face([c[0], (o.y ?? P) + ridge, c[2]], f.ux, f.uz, 1), ring = (a: number, b: number): number[] => [p.p(-a, 0, b), p.p(a, 0, b), p.p(a, 0, -b), p.p(-a, 0, -b)].flatMap((v) => [v[0], v[2]]); const y = p.o[1]; g.extrude(ring(0.36, 0.3), y - 0.5, y + h, { top: true }); if (!lo) { g.extrude(ring(0.42, 0.36), y + h - 0.2, y + h - 0.06); g.use(DARK).cap(ring(0.2, 0.14), y + h + 0.012); } }
  turn(g, from, CLAP, BLUE);
}
/** Blockhouse: two storeys of squared logs under clapboards, the upper one reaching out all round, with loopholes; a hipped roof. `q` = edge of the roof. */
function blockhouse(g: Geo, lo: boolean, q: number[], apex: number, way: { side: number; u: number }, stair: { side: number; u: number }, smoke: V2[], solid: number[][], r: () => number): void {
  const from = g.vertexCount, up = ringOffset(q, -0.42), low = ringOffset(q, -1.02), y1 = 2.75, y2 = 5.35, E = Face.ring(q, P), U = Face.ring(up, P), Lw = Face.ring(low, P); solid.push(ringOffset(low, 0.08));
  Lw.forEach((f, i) => { const hs: Hole[] = []; if (way.side === i) hs.push(door(way.u, 1.3, 2.05)); for (let u = 1.5; u < f.len - 1; u += 2.35) if (!hs.length || Math.abs(u - hs[0]!.u) > 1.2) hs.push({ u, w: 0.3, v: 1.45, h: 0.34, kind: 'slit' }); g.use(CLAP); sheet(g, f, rect(0, 0, f.len, y1 + 0.1), lo ? [] : hs.map((h) => rect(h.u - h.w / 2, h.v, h.u + h.w / 2, h.v + h.h))); fill(g, f, hs, CLAP, GREEN, r, lo); });
  if (!lo) { g.use(RUBBLE).extrude(ringOffset(low, 0.1), P - 0.6, P + 0.28); g.use(TIMBER); for (const f of Lw) for (const u of [0, f.len]) slab(g, f, u - 0.09, 0.28, u + 0.09, y1, 0, 0.04, 'tb'); }
  U.forEach((f, i) => { const hs: Hole[] = [], n = Math.max(2, Math.round(f.len / 4.2)); if (stair.side === i) hs.push({ ...door(stair.u, 0.95, 1.95), v: y1 + 0.12 }); for (let j = 0; j < n; j++) { const u = ((j + 0.5) * f.len) / n; if (!hs.some((h) => h.kind === 'door' && Math.abs(h.u - u) < 1.3)) hs.push({ u, w: 0.8, v: y1 + 0.85, h: 0.95, kind: 'sash' }); if (j) hs.push({ u: (j * f.len) / n, w: 0.26, v: y1 + 1.15, h: 0.34, kind: 'slit' }); } g.use(CLAP); sheet(g, f, rect(0, y1, f.len, y2 + 0.1), lo ? [] : hs.map((h) => rect(h.u - h.w / 2, h.v, h.u + h.w / 2, h.v + h.h))); fill(g, f, hs.filter((h) => h.kind !== 'door'), CLAP, GREEN, r, lo); for (const h of hs) if (h.kind === 'door') { g.use(GREEN); sheet(g, f, rect(h.u - h.w / 2, h.v, h.u + h.w / 2, h.v + h.h), [], lo ? 0.02 : -0.08); } });
  g.use(TIMBER).cap(up, P + y1, false, []); if (!lo) for (const f of U) for (let u = 0.7; u < f.len; u += 1.9) slab(g, f, u - 0.11, y1 - 0.24, u + 0.11, y1, -0.6, 0.1, 't'); // ends of the beams that carry the upper floor
  // roof
  const f = E[0]!, L = f.len, W = E[1]!.len, k = Math.min(L, W) / 2, a = f.p(k, apex, -W / 2), b = f.p(L - k, apex, -W / 2), ye = y2 - 0.05, c = [f.p(0, ye), f.p(L, ye), f.p(L, ye, -W), f.p(0, ye, -W)] as const; g.use(SHINGLE); if (v3.len(v3.sub(a, b)) < 0.6) for (let i = 0; i < 4; i++) g.face3(c[i]!, c[(i + 1) % 4]!, v3.lerp(a, b, 0.5)); else { g.quad(c[0], c[1], b, a); g.face3(c[1], c[2], b); g.quad(c[2], c[3], a, b); g.face3(c[3], c[0], a); }
  if (!lo) { g.use(TIMBER); for (const e of E) { slab(g, e, 0, ye - 0.14, e.len, ye, -0.1, 0, 't'); g.quad(e.p(0.05, ye - 0.14, -0.5), e.p(e.len - 0.05, ye - 0.14, -0.5), e.p(e.len, ye - 0.14, 0), e.p(0, ye - 0.14, 0)); } }
  for (const [x, z] of smoke) { g.use(BRICK); g.box(x, P + (y2 + apex + 1) / 2, z, 0.62, apex + 1 - y2, 0.62, 'y'); if (!lo) { g.box(x, P + apex + 0.9, z, 0.74, 0.14, 0.74); } }
  // outside stair to the upper floor
  const s = U[stair.side]!.sub(stair.u - 0.7, stair.u + 0.7), n = 17, rise = (y1 + 0.12) / n, land = 1.2, tr = 0.28; g.use(TIMBER); slab(g, s, 0, y1, 1.4, y1 + 0.12, 0, land); if (lo) g.quad(s.p(0, 0, land + n * tr), s.p(1.4, 0, land + n * tr), s.p(1.4, y1, land), s.p(0, y1, land)); else {
    for (let i = 0; i < n - 1; i++) slab(g, s, 0.05, (n - 2 - i) * rise + rise - 0.05, 1.35, (n - 2 - i) * rise + rise, land + i * tr, land + (i + 1) * tr + 0.02); for (const u of [0.02, 1.38]) { beam(g, s.p(u, y1 - 0.02, land), s.p(u, 0.02, land + (n - 1) * tr), 0.06, 0.28); for (const d of [0.12, land, land + 2.3, land + (n - 1) * tr]) { const y = d <= land ? y1 + 0.12 : Math.max(0, y1 + 0.12 - ((d - land) / tr) * rise); beam(g, s.p(u, d <= land ? 0 : y - 0.1, d), s.p(u, y + 1, d), 0.09, 0.09, [1, 0, 0]); } beam(g, s.p(u, y1 + 1.12, 0.05), s.p(u, y1 + 1.12, land), 0.07, 0.07); beam(g, s.p(u, y1 + 1.12, land), s.p(u, 1.02, land + (n - 1) * tr), 0.07, 0.07); beam(g, s.p(u, y1 + 0.62, land), s.p(u, 0.52, land + (n - 1) * tr), 0.05, 0.05); } }
  solid.push([...s.p(0, 0, land + n * tr), ...s.p(1.4, 0, land + n * tr), ...s.p(1.4, 0, 0), ...s.p(0, 0, 0)].filter((_, i) => i % 3 !== 1)); turn(g, from, CLAP);
}

// ---------------------------------------------------------------- guns, gates, small things

/** Muzzle-loader on a garrison carriage, or (`slide`) high up on a traversing platform that runs on a ring of stone. */
function gun(g: Geo, lo: boolean, x: number, z: number, dir: V2, slide = false): void {
  const f = new Face([x, P + 0.03, z], -dir[1], dir[0], 1), l = Math.hypot(...dir), D = new Face(f.o, f.ux / l, f.uz / l, 1), at = (d: number, v: number, u = 0) => D.p(u, v, d), lift = slide ? 1.05 : 0, y = 0.92 + lift, seg = lo ? 6 : 12; // d = forwards
  g.use(IRON); g.cylinder(at(-1.05, y - 0.02), at(-0.35, y), 0.215, 0.2, seg); g.cylinder(at(-0.35, y), at(0.4, y + 0.02), 0.185, 0.165, seg, false); g.cylinder(at(0.4, y + 0.02), at(1.5, y + 0.06), 0.155, 0.115, seg, false); g.cylinder(at(1.5, y + 0.06), at(1.66, y + 0.065), 0.125, 0.155, seg, false); g.cylinder(at(1.66, y + 0.065), at(1.7, y + 0.066), 0.155, 0.13, seg); if (!lo) { g.cylinder(at(-1.26, y - 0.03), at(-1.05, y - 0.02), 0.075, 0.06, 8); g.cylinder(at(-0.36, y), at(-0.3, y), 0.215, 0.215, seg); g.cylinder(at(0.02, y, -0.32), at(0.02, y, 0.32), 0.06, 0.06, 8); g.use(DARK).disc(at(1.703, y + 0.066), [dir[0] / l, 0, dir[1] / l], 0.075, 10); }
  g.use(TIMBER); for (const u of [-0.26, 0.26]) { for (const [d0, d1, h] of [[-0.95, -0.55, 0.52], [-0.55, -0.15, 0.68], [-0.15, 0.5, 0.86]] as const) { const p = D.sub(u - 0.055, u + 0.055, lift); slab(g, p, 0, 0.24, 0.11, h, d0, d1, lo ? 'b' : ''); g.quad(p.p(0.11, 0.24, d0), p.p(0, 0.24, d0), p.p(0, h, d0), p.p(0.11, h, d0)); } }
  for (const d of [-0.7, 0.26]) { beam(g, at(d, 0.24 + lift, -0.52), at(d, 0.24 + lift, 0.52), 0.14, 0.14); for (const u of [-0.44, 0.44]) g.cylinder(at(d, 0.2 + lift, u - 0.05), at(d, 0.2 + lift, u + 0.05), 0.2, 0.2, lo ? 6 : 10); }
  if (slide) { for (const u of [-0.42, 0.42]) { beam(g, at(1.7, 0.72, u), at(-3.6, 1.05, u), 0.2, 0.3); for (const d of [1.5, -3.3]) beam(g, at(d, 0.02, u), at(d, 0.8, u), 0.16, 0.16, [1, 0, 0]); } for (const d of [1.2, -1.2, -3.2]) beam(g, at(d, 0.75, -0.6), at(d, 0.75, 0.6), 0.18, 0.18); beam(g, at(-3.3, 0.35, -0.8), at(-3.3, 0.35, 0.8), 0.14, 0.14); g.use(IRON); for (const u of [-0.72, 0.72]) g.cylinder(at(-3.38, 0.17, u), at(-3.22, 0.17, u), 0.17, 0.17, 10); }
}
/** The flag of 1801 on a pole with a topmast. */
function union(g: Geo, lo: boolean, x: number, z: number, H: number): void {
  g.use(CREAM); g.cylinder([x, P, z], [x, P + H * 0.62, z], 0.13, 0.1, lo ? 5 : 10); g.cylinder([x + 0.17, P + H * 0.55, z], [x + 0.17, P + H, z], 0.075, 0.045, lo ? 5 : 8); g.use(TIMBER); for (const y of [0.56, 0.615]) g.box(x + 0.085, P + H * y, z, 0.42, 0.14, 0.26); g.use(PAD).cylinder([x, P, z], [x, P + 0.35, z], 0.62, 0.56, lo ? 6 : 12); if (!lo) g.use(CREAM).ellipsoid([x + 0.17, P + H + 0.06, z], [0.1, 0.1, 0.1], 8, 6);
  const h = 2.2, w = 2 * h, D: V2 = [0.86, 0.5], y0 = P + H - h - 0.35, n = lo ? 2 : 10, at = (u: number, v: number, s: number): V3 => { const r = Math.sin(u * 7.5 + v) * 0.1 * h * u ** 0.7 + s; return [x + 0.22 + D[0] * u * w - D[1] * r, y0 + v * h - 0.2 * h * u * u, z + D[1] * u * w + D[0] * r]; };
  const band = (m: number, k: number, u0: number, u1: number, lowr: (u: number) => number, high: (u: number) => number) => { g.use(m); for (let i = 0; i < n; i++) { const a = lerp(u0, u1, i / n), b = lerp(u0, u1, (i + 1) / n), c = (v: number) => Math.max(0, Math.min(1, v)), q: [number, number][] = [[a, c(lowr(a))], [b, c(lowr(b))], [b, c(high(b))], [a, c(high(a))]], uv = q.map(([u]) => [u, u] as V2) as [V2, V2, V2, V2]; for (const s of [1, -1]) { const p = q.map(([u, v]) => at(u, v, s * k * 0.012)) as [V3, V3, V3, V3]; if (s > 0) g.quad(p[1], p[0], p[3], p[2], [uv[1], uv[0], uv[3], uv[2]]); else g.quad(...p, uv); } } };
  band(FB, 0.2, 0, 1, () => 0, () => 1); for (const s of [0, 1]) for (const [m, k, t] of [[FW, 1, 0.112], [FR, 2, 0.038]] as const) { const c = (u: number) => (s ? 1 - u : u); band(m, k, 0, 1, (u) => c(u) - t, (u) => c(u) + t); } band(FW, 3, 0, 1, () => 1 / 3, () => 2 / 3); band(FW, 3.2, 5 / 12, 7 / 12, () => 0, () => 1); band(FR, 4, 0, 1, () => 0.4, () => 0.6); band(FR, 4.2, 0.45, 0.55, () => 0, () => 1);
}
/** Leaf of a gate: grey planks, straps and bolts of iron, a row of spikes. Hinge at `a`, reaching towards `b`. */
function leaf(g: Geo, lo: boolean, a: V2, b: V2, w: number, h: number, y: number): void {
  const f = Face.from(a[0], a[1], b[0], b[1], y), u0 = 0.05, u1 = w; g.use(TIMBER); const from = g.vertexCount; for (const s of [f, f.back()]) { const k = s === f ? 0 : f.len - u1, e = s === f ? u1 : f.len - u0; slab(g, s, s === f ? u0 : k, 0.08, e, h, 0, 0.06); } turn(g, from, TIMBER); if (lo) return;
  for (const s of [f, f.back()]) { const A = s === f ? u0 : f.len - u1, B = s === f ? u1 : f.len - u0; g.use(IRON); for (const v of [0.5, 1.35, 2.2]) slab(g, s, A + 0.06, v - 0.045, B - 0.12, v + 0.045, 0.06, 0.078, 'lr'); for (let v = 0.28; v < h - 0.1; v += 0.42) for (let u = A + 0.16; u < B; u += 0.36) slab(g, s, u - 0.022, v - 0.022, u + 0.022, v + 0.022, 0.06, 0.085); } for (let u = u0 + 0.1; u < u1; u += 0.17) { const p = f.p(u, h, 0); g.cylinder(p, [p[0], p[1] + 0.2, p[2]], 0.018, 0.002, 4, false); }
  g.use(TIMBER); const p = f.p(-0.12, 0, 0); g.box(p[0], y + (h + 0.35) / 2 - 0.2, p[2], 0.3, h + 0.75, 0.3); g.use(COPPER); g.cylinder([p[0], y + h + 0.17, p[2]], [p[0], y + h + 0.42, p[2]], 0.25, 0.02, 4);
}
/** Pointed logs side by side. */
function palisade(g: Geo, lo: boolean, p: number[], h: number): void { g.use(TIMBER); for (let i = 0; i + 3 < p.length; i += 2) { const L = Math.hypot(p[i + 2]! - p[i]!, p[i + 3]! - p[i + 1]!), n = Math.max(1, Math.round(L / (lo ? 0.9 : 0.24))), r = lo ? 0.42 : 0.115; for (let k = 0; k <= n; k++) { const x = lerp(p[i]!, p[i + 2]!, k / n), z = lerp(p[i + 1]!, p[i + 3]!, k / n), y = (fortHeight(x, z) ?? 0.15) - 0.1, t = P + h + Math.sin(k * 2.4 + i) * 0.05; g.cylinder([x, y, z], [x, t - 0.24, z], r, r, lo ? 4 : 6, false); g.cylinder([x, t - 0.24, z], [x, t, z], r, 0.015, lo ? 4 : 6, false); } } }

function build(): LandmarkBuild {
  const solid: number[][] = [], loose: [number, number, number][] = [], lights: PropLight[] = [];
  const make = (lo: boolean): Geo => {
    const g = new Geo(), r = rng(1812), S: number[][] = []; slopes(g, lo); walls(g, lo, S); paths(g, lo);
    const part = (o: V2, u: V2, u0: number, u1: number, v0: number, v1: number, deep = false): number[] => { const c = (a: number, b: number): V2 => [o[0] + u[0] * a + u[1] * b, o[1] + u[1] * a - u[0] * b]; return (deep ? [c(u1, v0), c(u1, v1), c(u0, v1), c(u0, v0)] : [c(u0, v0), c(u1, v0), c(u1, v1), c(u0, v1)]).flat(); };
    const put = (q: number[], o: House) => { house(g, lo, q, o, r); S.push(ringOffset(q, 0.06)); };
    // Blue Barracks: officers' quarters of 1814 in blue-grey clapboard, two kitchens behind
    { const o: V2 = [-1970.7, 302.7], u: V2 = [0.8655, 0.501], D = [5.4, 16.2, 27.3, 37.6]; put(part(o, u, 0, 43.9, 0, 9.3), { eave: 2.65, ridge: 5.25, wall: BLUE, base: 0.25, holes: [row(43.9, 2.7, D), [sash(2.6), sash(6.7), { ...sash(4.65, 3.1, 0.8, 0.9) }], row(43.9, 3.6, [11, 21.5]), [sash(2.6), sash(6.7), { ...sash(4.65, 3.1, 0.8, 0.9) }]], chimneys: [3.2, 9.4, 14, 20, 24.8, 30.6, 35.4, 40.8] }); for (const [a, b] of [[24.6, 30.1], [35.4, 40.9]] as const) put(part(o, u, a, b, 6.5, 14.5, true), { eave: 2.65, ridge: 4.25, wall: BLUE, base: 0.25, holes: [[sash(5.6)], [door(1.6), sash(3.9)], [sash(2.4)], []] }); }
    // officers' brick barracks and mess of 1815
    { const o: V2 = [-2060, 283], u: V2 = [0.877, 0.481]; put(part(o, u, 0, 35, 0, 10.6), { eave: 3.05, ridge: 6.3, wall: BRICK, base: 0.35, gutter: true, holes: [row(35, 2.5, [8.75, 26.2], 0.95), [sash(3), sash(7.6), sash(5.3, 3.6, 0.8, 1)], row(35, 5, [11.6]), [sash(3), sash(7.6), sash(5.3, 3.6, 0.8, 1)]], chimneys: [2.8, 9.2, 14.2, 22.8], stack: 1.4 }); for (const [a, b, d] of [[3.5, 9.6, 15.2], [13.5, 20.6, 15.6], [23.4, 34.9, 15.6]] as const) put(part(o, u, a, b, 7, d, true), { eave: 3.05, ridge: b - a > 9 ? 5.9 : 5, wall: BRICK, base: 0.35, holes: [[sash(d - 9)], [door((b - a) / 2 - 1.2), sash((b - a) / 2 + 1.2)], [sash(3)], []] }); }
    // soldiers' barracks of 1815: one with the canteen, one with the shop; small canopies of glass at the doors today
    for (const [q, D] of [[[-2055, 340.1, -2061.3, 309, -2068.4, 310.4, -2062.1, 341.5], [5.7, 16.4, 26.6]], [[-2047.3, 376.5, -2053.6, 346.3, -2060.8, 347.8, -2054.5, 378], [5.1, 18.4, 25]]] as [number[], number[]][]) {
      const f = Face.from(q[0]!, q[1]!, q[2]!, q[3]!, P); put(q, { eave: 2.6, ridge: 4.95, wall: BRICK, base: 0.3, gutter: true, holes: [row(f.len, 2.55, D), [sash(2), sash(5.2)], row(f.len, 5.2, []), [sash(2), sash(5.2)]], chimneys: [1.2, f.len / 2, f.len * 0.68, f.len - 1.2] });
      for (const u of D) { g.use(GL.rail); const a = f.p(u - 0.75, 2.42, 0.15), b = f.p(u + 0.75, 2.42, 0.15), c = f.p(u + 0.75, 2.62, 1.95), d = f.p(u - 0.75, 2.62, 1.95); g.quad2(a, b, c, d); if (!lo) { g.use(SHEET); for (const e of [-0.6, 0.6]) { beam(g, f.p(u + e * 0.7, 0, 1.45), f.p(u + e, 2.57, 1.6), 0.06, 0.06, [1, 0, 0]); beam(g, f.p(u + e, 2.4, 0.05), f.p(u + e, 2.6, 1.95), 0.05, 0.08); } } }
    }
    // magazines: brick of 1814 (white metal roof in 2023), stone of 1815
    put([-2017.8, 354.8, -2020.4, 341.4, -2030.4, 343.4, -2027.8, 356.7], { eave: 2.95, ridge: 6.3, wall: BRICK, roof: SHEET, base: 0.35, holes: [[3.4, 6.8, 10.2].map((u) => ({ u, w: 0.22, v: 1.2, h: 0.6, kind: 'slit' as const })), [], [3.4, 6.8, 10.2].map((u) => ({ u, w: 0.22, v: 1.2, h: 0.6, kind: 'slit' as const })), [door(5.1, 1.2, 2)]] });
    put([-1887, 332.6, -1874.2, 328.6, -1877.4, 318.7, -1890.1, 322.7], { eave: 4.15, ridge: 7.05, wall: RUBBLE, trim: IRON, over: 0.25, holes: [[3, 6.6, 10.2].map((u) => ({ u, w: 0.2, v: 1.5, h: 0.7, kind: 'slit' as const })), [{ u: 5.2, w: 0.8, v: 4, h: 0.9, kind: 'shutter' }], [3, 6.6, 10.2].map((u) => ({ u, w: 0.2, v: 1.5, h: 0.7, kind: 'slit' as const })), [door(5.2, 1.3, 2.1), { u: 5.2, w: 0.8, v: 4, h: 0.9, kind: 'shutter' }]] });
    blockhouse(g, lo, [-1952.5, 345.8, -1933.4, 343.1, -1935.4, 329.8, -1954.5, 332.6], 8.2, { side: 2, u: 14.2 }, { side: 1, u: 7.6 }, [[-1945.5, 333]], S, r); blockhouse(g, lo, [-1868.1, 352, -1854.7, 349.4, -1857.3, 336.6, -1870.7, 339.2], 8.6, { side: 3, u: 2.1 }, { side: 1, u: 6.4 }, [[-1864.6, 339.6], [-1861, 345.2]], S, r);
    // well house, store behind the mess, sheds in the ditch
    { const q = [-2025.1, 369.1, -2022, 368.2, -2023, 365.2, -2026, 366.1], y = P, c: V3 = [-2024, y + 3.5, 367.15], e = ringOffset(q, 0.35); g.use(SHINGLE); for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; g.face3([e[i * 2]!, y + 2.2, e[i * 2 + 1]!], [e[j * 2]!, y + 2.2, e[j * 2 + 1]!], c); g.use(TIMBER); g.face3([e[j * 2]!, y + 2.2, e[j * 2 + 1]!], [e[i * 2]!, y + 2.2, e[i * 2 + 1]!], c); beam(g, [q[i * 2]!, y, q[i * 2 + 1]!], [q[i * 2]!, y + 2.3, q[i * 2 + 1]!], 0.14, 0.14, [1, 0, 0]); beam(g, [q[i * 2]!, y + 2.2, q[i * 2 + 1]!], [q[j * 2]!, y + 2.2, q[j * 2 + 1]!], 0.12, 0.14); g.use(SHINGLE); } g.use(RUBBLE).cylinder([-2024, y, 367.15], [-2024, y + 0.85, 367.15], 0.85, 0.85, lo ? 6 : 14); g.use(DARK).disc([-2024, y + 0.855, 367.15], [0, 1, 0], 0.6, lo ? 6 : 12); if (!lo) loose.push([-2024, 367.15, 0.95]); }
    { const q = ccw([-2034.6, 266.3, -2037.5, 272.2, -2019.5, 281.2, -2016.5, 275.3]); g.use(M.concreteWhite).extrude(q, 0.6, P + 2.1, { top: false }); g.extrude(ringOffset(q, 0.12), P + 2.1, P + 2.3, { top: true, bottom: true }); g.use(M.concrete).cap(ringOffset(q, -0.35), P + 2.312); S.push(q); }
    put([-2106.1, 276, -2093.4, 271.1, -2095.7, 265.2, -2108.4, 270.1], { y: 0.3, eave: 3, ridge: 3.6, wall: TIMBER, holes: [[door(3, 2.4, 2.4), door(9, 2.4, 2.4)]] }); put([-2134.7, 283.2, -2125.2, 276, -2129.1, 269.6, -2139.6, 275.3], { y: 0.25, eave: 3.4, ridge: 5.6, wall: SHEET, roof: SHEET, trim: SHEET, holes: [[door(3.5, 3, 2.9)]] });
    // gates: both stand open by day
    leaf(g, lo, [-2071.9, 344.75], [-2067.9, 343.7], 2.25, 2.65, P); leaf(g, lo, [-2071.1, 348.45], [-2067.3, 350.1], 2.25, 2.65, P); leaf(g, lo, [-1861.25, 302.6], [-1864.6, 304.9], 2, 2.4, P); leaf(g, lo, [-1858.9, 305.25], [-1861.4, 308.3], 2, 2.4, P);
    palisade(g, lo, [-1871, 349.6, -1869.95, 353.9], 2.3); palisade(g, lo, [-1854.3, 345.6, -1853.4, 350.8], 2.3);
    // guns: two in the round battery, two behind the north wall, two high ones in the western bastions, two on the grass
    for (const [x, z, dx, dz, s] of [[-1959.3, 383.4, -0.62, 0.78, 0], [-1941.6, 379.3, 1, 0.06, 0], [-1999.7, 286.6, -0.63, -0.77, 0], [-1992.9, 281, -0.63, -0.77, 0], [-2004.4, 380.5, -0.3, 0.95, 0], [-1999.6, 379.2, -0.3, 0.95, 0], [-2097.3, 306.4, -0.62, 0.78, 1], [-2070.7, 400.1, -0.55, 0.83, 1]] as const) { gun(g, lo, x, z, [dx, dz], !!s); if (!lo) loose.push([x, z, s ? 1.1 : 0.85]); }
    g.use(COPE); for (const [x, z, a0, a1] of [[-2099, 308, -1.95, 0.2], [-2071.9, 401.7, -1.75, 0]] as const) { const n = lo ? 6 : 16, a: V3[] = [], b: V3[] = []; for (let i = 0; i <= n; i++) { const t = lerp(a0, a1, i / n); a.push([x + Math.cos(t) * 5.65, P + 0.06, z + Math.sin(t) * 5.65]); b.push([x + Math.cos(t) * 5.2, P + 0.06, z + Math.sin(t) * 5.2]); } strip(g, b, a); }
    // timber cheeks of the gun openings
    g.use(TIMBER); for (const [x, z, dx, dz] of [[-1960.7, 385.35, -0.62, 0.78], [-1938.67, 379.3, 1, 0.06], [-1994.5, 278.6, -0.63, -0.77], [-2001.5, 284.35, -0.63, -0.77]] as const) for (const s of [1, -1]) { const c = Math.cos(0.42 * s), n = Math.sin(0.42 * s), ex = dx * c - dz * n, ez = dx * n + dz * c, sx = -dz * s, sz = dx * s, a: V3 = [x + sx * 0.75 - dx * 0.5, P + 0.72, z + sz * 0.75 - dz * 0.5]; beam(g, a, [a[0] + ex * 3.3, P + 0.3, a[2] + ez * 3.3], 0.26, 0.85); }
    union(g, lo, -1952.8, 374.4, 19); if (!lo) loose.push([-1952.8, 374.4, 0.65]);
    if (!lo) { // tables on the floor of the lost barracks, benches, the beds of the neighbourhood's gardeners below the north wall
      for (let i = 0; i < 6; i++) for (const s of [0, 1]) { const x = -2085.6 + i * 2.95 + s * 5.2, z = 291.3 - i * 2.45 + s * 4.3; for (const [a, h, w] of [[0, 0.74, 0.7], [-0.62, 0.44, 0.26], [0.62, 0.44, 0.26]] as const) { const f = Face.from(x, z, x + 0.77, z - 0.64, P + 0.03); g.use(TIMBER); slab(g, f, -0.9, h - 0.05, 0.9, h, a - w / 2, a + w / 2, ''); g.quad(f.p(0.9, h - 0.05, a - w / 2), f.p(-0.9, h - 0.05, a - w / 2), f.p(-0.9, h, a - w / 2), f.p(0.9, h, a - w / 2)); if (!a) for (const u of [-0.6, 0.6]) { beam(g, f.p(u, 0, -0.6), f.p(u, 0.7, -0.15), 0.08, 0.08); beam(g, f.p(u, 0, 0.6), f.p(u, 0.7, 0.15), 0.08, 0.08); beam(g, f.p(u, 0.4, -0.7), f.p(u, 0.4, 0.7), 0.06, 0.08); } } loose.push([x, z, 0.95]); }
      for (const [x, z, a] of [[-2050.6, 290.6, 0.5], [-2044.8, 293.6, 0.5], [-2052.4, 299.3, 0.1], [-2019.2, 339.7, -0.15], [-2020.4, 362, -0.2], [-1964.4, 313.1, 0.5], [-1950, 330.4, -0.1], [-1870.4, 304.7, -0.1], [-1892, 332.6, 1.2], [-1871.6, 337.4, 1.2]] as const) { const f = new Face([x, P, z], Math.cos(a), Math.sin(a), 1); g.use(TIMBER); for (const d of [-0.16, 0, 0.16]) { slab(g, f, -0.85, 0.42, 0.85, 0.46, d - 0.065, d + 0.065); } g.use(IRON); for (const u of [-0.62, 0.62]) slab(g, f, u - 0.04, 0, u + 0.04, 0.42, -0.2, 0.2, 'tb'); loose.push([x, z, 0.5]); }
      for (const [x, z] of [[-1959.5, 290.5], [-1956.6, 292.5], [-1953.2, 294.4], [-1949.6, 296.2], [-1952.8, 288.6], [-1950, 290.4], [-1947, 292], [-1943, 292.8], [-1939.8, 292.6], [-1936.4, 292.4], [-1933, 292.2], [-1929.6, 291.8], [-1926.4, 290.8], [-1923.4, 290.2]]) { const y = fortHeight(x! + 10, z! - 1.5) ?? 0.15; g.use(TIMBER).box(x! + 10, y + 0.1, z! - 1.5, 2.5, 0.75, 2.3, 'yY'); g.use(M.soil).box(x! + 10, y + 0.34, z! - 1.5, 2.36, 0.1, 2.16, 'yxXzZ'); }
      for (const [x, y, z] of [[-2070.6, P + 2.4, 344.2], [-2052.2, P + 2.25, 352.1], [-2057.5, P + 2.25, 324.4], [-1954, P + 2.2, 331.2]] as const) { g.use(IRON).box(x, y + 0.2, z, 0.2, 0.04, 0.2); g.use(LANTERN).box(x, y, z, 0.15, 0.3, 0.15); }
    }
    if (!lo) solid.push(...S.map(ccw)); return clean(g).transformed(m4.translate(-OX, 0, -OZ));
  };
  for (const [x, y, z] of [[-2070.4, P + 2.3, 344.6], [-2051.7, P + 2.2, 352], [-2057, P + 2.2, 324.3], [-1954, P + 2.1, 330.8]] as const) lights.push({ pos: [x - OX, y, z - OZ], color: [1, 0.72, 0.42], intensity: 22, range: 9 });
  const geo = make(false); return { geo, far: make(true), solid, loose, lights };
}

export const fortYork: LandmarkDef = {
  id: 'fort-york', name: 'Fort York', blurb: 'Where Toronto began in 1793: ramparts, blockhouses and barracks from the War of 1812', x: OX, z: OZ, yaw: 0, clear: [EDGE], bare: [EDGE], view: lookFrom(-2104, 352.6, -2060, 344), build,
};
