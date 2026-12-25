/**
 * The Spadina WaveDeck at the foot of Spadina Avenue (West 8 and DTAH, opened in the late summer of 2008): a wooden shore over the head of the slip. Seven beams of glued yellow cedar run its
 * whole length and swing up and down, each in a wave of its own; between them lie treads of ipe, a bench of 57 metres follows the edge above the water. The measures across the deck and the
 * heights at two of the eight steel beams come from the designers' own sections; how the waves run between them is read from photographs. The water below belongs to the lake (shared/slips.ts).
 */
import { Geo, type V3 } from '../../core/geo.ts';
import { defineMaterial, M } from '../../core/materials.ts';
import { DECK } from '../../shared/slips.ts';
import { clamp, lookFrom, ringRect, shift } from './kit.ts';
import type { LandmarkDef } from './types.ts';

const [X0, Z0, X1, Z1] = DECK, OX = (X0 + X1) / 2, OZ = (Z0 + Z1) / 2, W = X1 - X0, NORTH = Z0 - OZ, SOUTH = Z1 - OZ;
const IPE = defineMaterial('lm.wave.ipe', { color: [0.415, 0.375, 0.335], rough: 0.84, tex: 'wood_planks', texSize: 1.8 }), CEDAR = defineMaterial('lm.wave.cedar', { color: [0.475, 0.445, 0.4], rough: 0.88, tex: 'wood_planks', texSize: 1.8 });
const SLAT = defineMaterial('lm.wave.slat', { color: [0.4, 0.33, 0.275], rough: 0.74, tex: 'wood_planks', texSize: 1.8 }), IRON = defineMaterial('lm.wave.iron', { color: [0.13, 0.12, 0.115], rough: 0.75, metal: 0.4 });

/** Middle of the timbers from the street to the water, in metres from the outer face of the first one; how wide and how deep they are. */
const AT = [0.15, 1.45, 2.75, 4.05, 5.35, 6.65, 10.55], WIDE = 0.3, DEEP = 0.53;
/** Heights of the timbers above the roadway along the deck, from west to east. The columns at 0.556 and 0.895 are the drawn ones, 76.45 m above the sea being the pavement. */
const STOPS = [0, 0.1, 0.2, 0.33, 0.45, 0.556, 0.67, 0.78, 0.895, 1];
const WAVE = [
  [0.15, 0.15, 0.16, 0.17, 0.18, 0.18, 0.17, 0.14, 0.12, 0.15],
  [0.15, 0.18, 0.25, 0.34, 0.4, 0.4, 0.34, 0.25, 0.19, 0.15],
  [0.15, 0.19, 0.3, 0.47, 0.59, 0.61, 0.52, 0.33, 0.21, 0.15],
  [0.15, 0.2, 0.33, 0.58, 0.76, 0.8, 0.7, 0.42, 0.21, 0.15],
  [0.02, 0.05, 0.2, 0.55, 0.84, 0.92, 0.8, 0.45, 0.01, 0],
  [-0.1, -0.05, 0.1, 0.5, 0.82, 0.92, 0.8, 0.35, -0.11, -0.15],
  [-0.36, -0.33, -0.05, 0.45, 0.82, 0.93, 0.8, 0.25, -0.33, -0.37],
];
/** Smooth curve through the heights of a timber that never swings past them; x in the deck's own frame. */
function top(k: number, x: number): number {
  const y = WAVE[k]!, n = STOPS.length, t = clamp(x / W + 0.5); let i = 0; while (i < n - 2 && t > STOPS[i + 1]!) i++;
  const slope = (j: number): number => (y[j + 1]! - y[j]!) / (STOPS[j + 1]! - STOPS[j]!), bend = (j: number): number => { if (j <= 0 || j >= n - 1) return 0; const a = slope(j - 1), b = slope(j); return a * b <= 0 ? 0 : (2 * a * b) / (a + b); };
  const h = STOPS[i + 1]! - STOPS[i]!, s = (t - STOPS[i]!) / h, s2 = s * s, s3 = s2 * s;
  return (2 * s3 - 3 * s2 + 1) * y[i]! + (s3 - 2 * s2 + s) * h * bend(i) + (-2 * s3 + 3 * s2) * y[i + 1]! + (s3 - s2) * h * bend(i + 1);
}
/** A tread leans at most so much between its timbers; more than that is a step. */
const TILT = 0.07;
/** Height of tread k at its two timbers. */
const tread = (k: number, x: number): [number, number] => { const a = top(k, x), b = top(k + 1, x); return [Math.min(a, b + TILT), Math.min(b, a + TILT)]; };

/** Bench: where its slats lie, seen from the east: metres from the middle towards the water, height above the deck. */
const SLATS: [number, number][] = [[-0.35, 0.31], [-0.385, 0.365], [-0.335, 0.415], [-0.25, 0.425], [-0.165, 0.415], [-0.08, 0.405], [0.005, 0.405], [0.09, 0.415], [0.175, 0.43], [0.26, 0.44], [0.345, 0.43], [0.39, 0.38], [0.36, 0.325]];
const BENCH = SOUTH - 0.72;

/** Runs along the deck as strips: for each x the points of an open outline (y, z), lit smoothly along the way and flat across. */
function run(g: Geo, xs: readonly number[], outline: (x: number) => [number, number][], uv: (x: number, along: number) => [number, number]): void {
  let last: [number, number][] | null = null, lx = 0;
  for (const x of xs) {
    const o = outline(x); if (last) for (let i = 0; i + 1 < o.length; i++) {
      const a: V3 = [lx, last[i]![0], last[i]![1]], b: V3 = [x, o[i]![0], o[i]![1]], c: V3 = [x, o[i + 1]![0], o[i + 1]![1]], d: V3 = [lx, last[i + 1]![0], last[i + 1]![1]], w = Math.hypot(o[i + 1]![0] - o[i]![0], o[i + 1]![1] - o[i]![1]);
      g.quad(d, c, b, a, [uv(lx, w), uv(x, w), uv(x, 0), uv(lx, 0)]);
    }
    last = o; lx = x;
  }
}
const steps = (a: number, b: number, d: number): number[] => { const n = Math.max(1, Math.round((b - a) / d)); return Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n); };

/** Steps at both ends lead from the quay down to the walk along the water. */
const STAIR = 0.34, FLIGHT = [0.15, -0.03, -0.2];
/** Between which places along the deck a rail stands on the sixth timber. */
const RAILS: [number, number][] = [[-24.2, -9.4], [11.2, 26.4]];

function deck(hi: boolean): Geo {
  const g = new Geo(), xs = steps(-W / 2, W / 2, hi ? 0.92 : 3.7), z = (k: number, side: -1 | 1): number => NORTH + AT[k]! + (side * WIDE) / 2;
  // treads: boards from timber to timber, so their seams run towards the water
  g.use(IPE); for (let k = 0; k < 6; k++) run(g, xs, (x) => { const [a, b] = tread(k, x); return [[a - 0.004, z(k, 1)], [b - 0.004, z(k + 1, -1)]]; }, (x, w) => [x, w]);
  // timbers: the grain runs along them, one board of the picture is stretched over each
  g.use(CEDAR); for (let k = 0; k < 7; k++) {
    const last = k === 6, plank = (x: number, w: number): [number, number] => [0.012 + (w / 0.6) * 0.09 + k * 0.2, x];
    run(g, xs, (x) => { const y = top(k, x); return [[y - DEEP * (hi ? 1 : 0.7), z(k, -1)], [y, z(k, -1)]]; }, plank); run(g, xs, (x) => { const y = top(k, x); return [[y, z(k, -1)], [y, z(k, 1)]]; }, plank);
    run(g, xs, (x) => { const y = top(k, x); return [[y, z(k, 1)], [y - (last ? DEEP + 0.05 : DEEP), z(k, 1)]]; }, plank);
  }
  // below: a dark lid against the light, steel beams that rise and fall with the timbers, piles
  g.use(IRON); for (let k = 0; k < 6; k++) run(g, hi ? steps(-W / 2, W / 2, 3.7) : [-W / 2, 0, W / 2], (x) => [[top(k + 1, x) - DEEP + 0.02, z(k + 1, 1)], [top(k, x) - DEEP + 0.02, z(k, -1)]], (x, w) => [x, w]);
  for (let i = 0; i < 8; i++) {
    const x = (i - 3.67) * 6.6, z1 = NORTH + 7.55, y = top(5, x) - DEEP - 0.42; g.cylinder([x, -3.4, z1], [x, y, z1], 0.24, 0.24, hi ? 14 : 6, false); if (!hi) continue;
    const line: [number, number][] = [[0.3, 0], [4.05, 3], [7.3, 5], [10.4, 6]].map(([d, k]) => [top(k!, x) - DEEP + 0.03, NORTH + d!]); for (let j = 0; j < 3; j++) { const [ya, za] = line[j]!, [yb, zb] = line[j + 1]!; for (const s of [-1, 1]) { const q = x + s * 0.13; g.quad2([q, ya - 0.42, za], [q, yb - 0.42, zb], [q, yb, zb], [q, ya, za]); } g.quad([x - 0.13, ya - 0.42, za], [x + 0.13, ya - 0.42, za], [x + 0.13, yb - 0.42, zb], [x - 0.13, yb - 0.42, zb]); }
  }
  // steps at the ends
  g.use(M.concrete); for (const s of [-1, 1]) FLIGHT.forEach((y, i) => { const a = s * (W / 2 - i * STAIR), b = s * (W / 2 - (i + 1) * STAIR), z0 = z(5, 1), z1 = SOUTH - WIDE, foot = FLIGHT[i + 1] ?? top(6, b); g.box((a + b) / 2, (y + foot) / 2 - 0.1, (z0 + z1) / 2, STAIR, y - foot + 0.2, z1 - z0, s < 0 ? 'xyzZ' : 'XyzZ'); });
  bench(g, hi); if (hi) rails(g); return g;
}

function bench(g: Geo, hi: boolean): void {
  const L = 57 / 2; if (!hi) { g.use(SLAT); run(g, steps(-L, L, 3.7), (x) => { const y = top(6, x); return [[y + 0.3, BENCH - 0.38], [y + 0.42, BENCH - 0.34], [y + 0.43, BENCH + 0.34], [y + 0.3, BENCH + 0.38]]; }, (x, w) => [w, x]); return; }
  // eight lengths with a hand's breadth between them, thirteen slats each
  for (let q = 0; q < 8; q++) {
    const a = -L + (q * 2 * L) / 8 + 0.02, b = -L + ((q + 1) * 2 * L) / 8 - 0.02, xs = steps(a, b, 1.43); g.use(SLAT);
    SLATS.forEach(([dz, dy], i) => {
      const p = SLATS[Math.max(0, i - 1)]!, n = SLATS[Math.min(SLATS.length - 1, i + 1)]!, l = Math.hypot(n[0] - p[0], n[1] - p[1]), tz = (n[0] - p[0]) / l, ty = (n[1] - p[1]) / l, h = 0.034, t = 0.03, plank = (x: number, w: number): [number, number] => [0.01 + w * 0.9 + (i % 9) * 0.2, x];
      run(g, xs, (x) => { const y = top(6, x) + dy, c = BENCH + dz; return [[y - ty * h - tz * t, c - tz * h + ty * t], [y - ty * h, c - tz * h], [y + ty * h, c + tz * h], [y + ty * h - tz * t, c + tz * h + ty * t]]; }, plank);
    });
    for (const x of [a, b]) { const y = top(6, x), s = x === a ? -1 : 1, o: V3[] = SLATS.map(([dz, dy]) => [x, y + dy, BENCH + dz]), c: V3 = [x, y + 0.32, BENCH]; for (let i = 0; i + 1 < o.length; i++) if (s < 0) g.face3(c, o[i]!, o[i + 1]!); else g.face3(c, o[i + 1]!, o[i]!); }
    // feet: leaning plates of steel
    g.use(IRON); for (const x of steps(a + 0.35, b - 0.35, 1.6)) { const y = top(6, x); for (const s of [-1, 1]) { const q = x + s * 0.02; const f = [[q, y, BENCH + 0.02], [q, y, BENCH + 0.2], [q, y + 0.38, BENCH + 0.3], [q, y + 0.38, BENCH - 0.3]] as V3[]; if (s > 0) g.quad(f[1]!, f[0]!, f[3]!, f[2]!); else g.quad(f[0]!, f[1]!, f[2]!, f[3]!); } }
  }
}

function rails(g: Geo): void {
  g.use(M.steel); const z = NORTH + AT[5]! + WIDE / 2 + 0.03;
  for (const [a, b] of RAILS) { const xs = steps(a, b, 1.64), path: V3[] = xs.map((x) => [x, top(5, x) + 0.92, z]); path[0]![0] -= 0.3; path[path.length - 1]![0] += 0.3; g.tube(path, 0.021, 7); for (const x of xs) g.cylinder([x, top(5, x) - 0.2, z], [x, top(5, x) + 0.92, z], 0.019, 0.019, 6, false); }
  // two rails down each flight at the ends
  for (const s of [-1, 1]) for (const q of [NORTH + AT[5]! + 0.32, SOUTH - 1.55]) { const x0 = s * (W / 2 - 0.06), x1 = s * (W / 2 - STAIR * 3 - 0.1), y1 = top(6, x1); g.tube([[x0, 0.15, q], [x0, 1.05, q], [x1, y1 + 0.92, q], [x1, y1, q]], 0.021, 7); }
}

export const waveDeck: LandmarkDef = {
  id: 'spadina-wavedeck', name: 'Spadina WaveDeck', blurb: 'A wooden shore that swings like the lake below it: seven beams of cedar, each in a wave of its own, and a bench of 57 metres above the water. West 8 and DTAH laid it over the head of the slip in 2008.',
  x: OX, z: OZ, yaw: 0, clear: [], bare: [shift(ringRect(-W / 2, NORTH, W / 2, SOUTH), OX, OZ)], view: lookFrom(X1 + 3, Z1 + 9, OX, OZ),
  build: () => ({ geo: deck(true), far: deck(false), solid: [shift(ringRect(-W / 2 + 0.05, NORTH + 0.4, W / 2 - 0.05, SOUTH - 0.05), OX, OZ)] }),
};
