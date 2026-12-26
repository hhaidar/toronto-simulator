/**
 * The steel bridge of 1911 that carries Queen Street over the Don: two green trusses beside the roadway, sidewalks outside them, the yellow boards that keep the poles of the streetcars in place, and over its
 * western gate the arch with the clock and the line about the river ("Time and a clock", Eldon Garnet, 1996). The street on it is a street like any other. Place after the map (© OpenStreetMap contributors, ODbL),
 * proportions after photographs.
 */
import { defineMaterial, M } from '../core/materials.ts';
import type { V3 } from '../core/geo.ts';
import { Site, type Column, type Place } from './spans.ts';

const GREEN = defineMaterial('queen.green', { color: [0.185, 0.32, 0.265], rough: 0.55 }), YELLOW = defineMaterial('queen.yellow', { color: [0.6, 0.5, 0.2], rough: 0.7 });
/** From the first foot of the trusses to the last, along the middle of the street; how far they stand from it; panels; middle of the upper chord. */
const LINE = { from: [-1926, 3781.53], to: [-1881, 3781.18] } as const, SIDE = 7.2, N = 8, TOP = 7.0;
/** Strokes of the letters in a box 0.6 wide and 1 high: x, y, x, y … per stroke. */
const FACE: Record<string, number[][]> = {
  T: [[0, 1, 0.6, 1], [0.3, 0, 0.3, 1]], H: [[0, 0, 0, 1], [0.6, 0, 0.6, 1], [0, 0.52, 0.6, 0.52]], I: [[0, 0, 0, 1]], S: [[0.58, 0.86, 0.42, 1, 0.16, 1, 0.02, 0.82, 0.1, 0.6, 0.5, 0.42, 0.58, 0.2, 0.44, 0, 0.16, 0, 0, 0.14]],
  R: [[0, 0, 0, 1, 0.42, 1, 0.58, 0.88, 0.58, 0.64, 0.42, 0.52, 0, 0.52], [0.3, 0.52, 0.6, 0]], V: [[0, 1, 0.3, 0, 0.6, 1]], E: [[0.56, 1, 0, 1, 0, 0, 0.56, 0], [0, 0.52, 0.46, 0.52]], P: [[0, 0, 0, 1, 0.42, 1, 0.58, 0.88, 0.58, 0.62, 0.42, 0.5, 0, 0.5]],
  N: [[0, 0, 0, 1, 0.6, 0, 0.6, 1]], O: [[0.18, 0, 0, 0.22, 0, 0.78, 0.18, 1, 0.42, 1, 0.6, 0.78, 0.6, 0.22, 0.42, 0, 0.18, 0]], A: [[0, 0, 0.3, 1, 0.6, 0], [0.12, 0.36, 0.48, 0.36]], D: [[0, 0, 0, 1, 0.34, 1, 0.6, 0.74, 0.6, 0.26, 0.34, 0, 0, 0]],
};
const TEXT = 'THIS RIVER I STEP IN IS NOT THE RIVER I STAND IN';

export function queenBridge(at: Place, columns: Column[]): void {
  const s = new Site(LINE, at), P = s.L / N, node = (k: number, up: boolean, o: number): V3 => [k * P, up ? TOP : 0.2, o];
  /** Two flanges with a zigzag between them, `deep` across; `flat`: the zigzag lies along the bridge, else across it. */
  const laced = (a: V3, b: V3, deep: number, flat: boolean, step = 0.62): void => {
    const d: V3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d), e = d.map((v) => v / l) as V3, c: V3 = flat ? (Math.abs(e[1]) > 0.9 ? [1, 0, 0] : [-e[1], e[0], 0]) : Math.abs(e[1]) > 0.5 ? [0, 0, 1] : [0, 1, 0], q = (t: number, k: number): V3 => [a[0] + d[0] * t + c[0] * k, a[1] + d[1] * t + c[1] * k, a[2] + d[2] * t + c[2] * k], n = Math.max(2, Math.round(l / step));
    for (const k of [-1, 1]) s.bar(GREEN, q(0, (k * deep) / 2), q(1, (k * deep) / 2), 0.13, 0.13); for (let i = 0; i < n; i++) { const k = i & 1 ? 1 : -1; s.bar(GREEN, q(i / n, (k * deep) / 2), q((i + 1) / n, (-k * deep) / 2), 0.055, 0.055); }
  };
  for (const side of [-1, 1]) {
    const o = side * SIDE, half = N / 2;
    s.bar(M.concrete, [-0.6, 0.1, o], [s.L + 0.6, 0.1, o], 0.72, 0.34); s.bar(GREEN, node(1, true, o), node(N - 1, true, o), 0.46, 0.4);
    for (const [k, t] of [[0, 1], [N, N - 1]] as const) { for (const w of [-0.2, 0.2]) laced([k * P, 0.15, o + w], [t * P, TOP, o + w], 0.5, true); s.bar(GREEN, [k * P - 0.4, 0.35, o], [k * P + 0.4, 0.35, o], 0.62, 0.5); }
    for (let k = 1; k < N; k++) for (const w of [-0.17, 0.17]) laced([k * P, 0.15, o + w], [k * P, TOP - 0.2, o + w], 0.34, true, 0.5);
    for (let k = 1; k < N - 1; k++) { const down = k < half; for (const w of [-0.15, 0.15]) s.bar(GREEN, node(down ? k : k + 1, true, o + w), node(down ? k + 1 : k, false, o + w), 0.09, 0.26); }
    for (let k = 0; k <= N; k++) columns.push([...s.xz(k * P, o), 0.34, 1]);
  }
  for (let k = 1; k < N; k++) {
    laced([k * P, TOP - 0.42, -SIDE], [k * P, TOP - 0.42, SIDE], k === 1 || k === N - 1 ? 1.05 : 0.7, false, 0.7);
    for (const side of [-1, 1]) { const q = (u: number): V3 => [k * P, TOP - 0.8 - 1.5 * (1 - Math.sin(u)), side * (SIDE - 0.2 - 1.5 * (1 - Math.cos(u)))]; for (let i = 0; i < 4; i++) s.bar(GREEN, q((i / 4) * (Math.PI / 2)), q(((i + 1) / 4) * (Math.PI / 2)), 0.12, 0.12); }
    if (k < N - 1) { s.bar(GREEN, node(k, true, -SIDE), node(k + 1, true, SIDE), 0.12, 0.12); s.bar(GREEN, node(k, true, SIDE), node(k + 1, true, -SIDE), 0.12, 0.12); }
  }
  for (const o of [-2.3, -0.9, 0.9, 2.3]) s.bar(YELLOW, [P - 1.2, TOP - 1.12, o], [s.L - P + 1.2, TOP - 1.12, o], 0.1, 0.3); for (let t = P; t < s.L - P; t += P / 2) for (const o of [-1.6, 1.6]) s.bar(YELLOW, [t, TOP - 1.04, o - 0.7], [t, TOP - 1.04, o + 0.7], 0.12, 0.1);

  // ---- the arch over the western gate, to be read by who comes from downtown
  const t = P - 0.12, base = TOP + 0.5, HIGH = 0.74, bell = (o: number): number => { const u = Math.abs(o) / (SIDE * 0.74); return u < 1 ? 1.55 * Math.cos((u * Math.PI) / 2) ** 2 : 0; }, n = 40, o = (i: number): number => -SIDE + (2 * SIDE * i) / n;
  for (const side of [-1, 1]) s.bar(GREEN, [t + 0.1, TOP - 0.3, side * SIDE], [t + 0.1, base + HIGH + 0.12, side * SIDE], 0.5, 0.56);
  for (const up of [0, HIGH]) for (let i = 0; i < n; i++) s.bar(GREEN, [t, base + up + bell(o(i)), o(i)], [t, base + up + bell(o(i + 1)), o(i + 1)], 0.09, 0.16);
  const run = [0]; for (let i = 1; i <= n; i++) run.push(run[i - 1]! + Math.hypot(o(i) - o(i - 1), bell(o(i)) - bell(o(i - 1)))); const wide = (c: string): number => (c === ' ' ? 0.55 : c === 'I' ? 0.3 : 0.9), all = [...TEXT].reduce((a, c) => a + wide(c), 0), em = (run[n]! - 0.75) / all;
  let along = 0.4; for (const c of TEXT) {
    const w = wide(c) * em, m = along + (c === 'I' ? 0.1 : 0.12) * em; along += w; if (c === ' ') continue; const i = Math.max(0, run.findIndex((v) => v > m + w * 0.35) - 1), f = (m - run[i]!) / (run[i + 1]! - run[i]!), dx = o(i + 1) - o(i), dy = bell(o(i + 1)) - bell(o(i)), l = Math.hypot(dx, dy), ox = o(i) + dx * f, oy = base + bell(o(i)) + dy * f, tall = HIGH * 0.66;
    const p = (x: number, y: number): V3 => [t, oy + 0.13 + (y * tall * dx) / l + (x * em * dy) / l, ox + (x * em * dx) / l - (y * tall * dy) / l];
    for (const q of FACE[c]!) for (let k = 2; k < q.length; k += 2) s.bar(M.steelDark, p(q[k - 2]!, q[k - 1]!), p(q[k]!, q[k + 1]!), 0.05, 0.05);
  }
  // the clock: a ring with twelve lines, two hands, spokes to the hub
  const cy = base + 1.55 - 1.0, ring = (r: number, a: number): V3 => [t - 0.02, cy + r * Math.cos(a), r * Math.sin(a)]; for (let i = 0; i < 32; i++) { const a = (i / 32) * Math.PI * 2, b = ((i + 1) / 32) * Math.PI * 2; s.bar(M.galvanised, ring(0.79, a), ring(0.79, b), 0.1, 0.24); s.bar(GREEN, ring(0.94, a), ring(0.94, b), 0.16, 0.07); s.bar(GREEN, ring(0.65, a), ring(0.65, b), 0.16, 0.05); }
  for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; s.bar(M.steelDark, [t - 0.09, ring(0.71, a)[1], ring(0.71, a)[2]], [t - 0.09, ring(0.87, a)[1], ring(0.87, a)[2]], 0.02, 0.045); } for (const a of [0, Math.PI / 2, Math.PI, Math.PI * 1.5]) s.bar(M.galvanised, ring(0.1, a), ring(0.66, a), 0.04, 0.04);
  for (const [a, r, w] of [[0.95, 0.42, 0.07], [4.3, 0.6, 0.05]] as const) s.bar(M.steelDark, [t - 0.12, cy, 0], [t - 0.12, ring(r, a)[1], ring(r, a)[2]], 0.03, w); s.bar(M.steelDark, [t - 0.16, cy, -0.09], [t - 0.16, cy, 0.09], 0.12, 0.18);
}
