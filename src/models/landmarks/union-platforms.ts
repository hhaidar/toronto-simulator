/**
 * Where the trains stop at Union Station:
 *   the low island platforms of tracks 4 to 27, grey with a yellow band along both edges, and what hangs from the train shed over them: dark signs with the numbers of the tracks and rows of bell-shaped lamps;
 *   the hall of the airport train west of the shed: dark cladding with upright fins over a wall of glass that stands right at the track. The floor behind the glass is as high as that of the cars.
 *   It stands between the SkyWalk and the viaduct like a bridge, so that the sidewalk below stays open.
 * Length and place of the platforms from OpenStreetMap; their edges keep 1.7 m from the middle of our tracks. Looks after photos on Wikimedia Commons (docs/credits/landmarks.md).
 * Guessed: how high the platforms are over the rails (18 cm; people say 5 to 7 inches), where exactly the signs and lamps hang and how many there are, the height of the hall (8.2 m over the rails), the lamps under it.
 */
import { Geo, type V3 } from '../../core/geo.ts';
import { defineMaterial } from '../../core/materials.ts';
import { RAIL_TOP } from '../../shared/rail.ts';
import type { PropLight } from '../props/types.ts';
import { hall as pane } from './halls.ts';
import { Face, beam, clean, lerp, lookFrom, sheet, slab, worldRing } from './kit.ts';
import { letters, lettersWidth } from './letters.ts';
import { L } from './mats.ts';
import type { LandmarkBuild, LandmarkDef } from './types.ts';

const mat = (n: string, color: V3, rough: number, o: object = {}) => defineMaterial(`lm.pf.${n}`, { color, rough, ...o });
const TOP = mat('top', [0.43, 0.43, 0.42], 0.92, { tex: 'concrete' }), KERB = mat('kerb', [0.56, 0.55, 0.52], 0.9, { tex: 'concrete' }), YELLOW = mat('yellow', [0.8, 0.56, 0.1], 0.75), BOARD = mat('board', [0.055, 0.065, 0.085], 0.45, { noSnow: true }), DIGIT = mat('digit', [0.9, 0.9, 0.88], 0.55);
/** The same where the roof keeps the snow off. */
const DRY = { top: mat('top.dry', [0.43, 0.43, 0.42], 0.92, { tex: 'concrete', noSnow: true }), kerb: mat('kerb.dry', [0.56, 0.55, 0.52], 0.9, { tex: 'concrete', noSnow: true }), yellow: mat('yellow.dry', [0.8, 0.56, 0.1], 0.75, { noSnow: true }) };
const BELL = mat('bell', [0.42, 0.42, 0.41], 0.45, { metal: 0.6, noSnow: true }), GLOW = mat('glow', [0.9, 0.82, 0.68], 0.5, { emissive: [1, 0.72, 0.4], emit: 14, noSnow: true });
const SLATE = mat('slate', [0.31, 0.33, 0.355], 0.62), FIN = mat('fin', [0.38, 0.4, 0.425], 0.55), RECESS = mat('recess', [0.18, 0.19, 0.205], 0.7), SOFFIT = mat('soffit', [0.8, 0.8, 0.78], 0.8), PALE = mat('column', [0.74, 0.735, 0.71], 0.75, { noSnow: true }), PANEL = mat('panel', [0.9, 0.9, 0.88], 0.5, { emissive: [1, 0.95, 0.86], emit: 6.5, noSnow: true }), ROOF = mat('roof', [0.36, 0.36, 0.35], 0.95);

/** Deck of the viaduct, top of the rails, top of a platform. */
const DECK = 5.5, RAILS = DECK + RAIL_TOP, PLATFORM = RAILS + 0.18;
/** The two tracks beside a platform, and along it: x, z of its northern and of its southern edge. */
const PLATFORMS: readonly (readonly [north: number, south: number, edges: readonly number[]])[] = [
  [4, 5, [-226.7, 242.25, 246.07, -218.7, 241.41, 245.73, -214.7, 241.11, 245.64, -208.8, 240.79, 245.56, -200.8, 240.59, 245.52, -188.8, 240.59, 245.59, -29.2, 241.29, 246.55, 116.4, 242.51, 247.42, 130.4, 242.71, 247.50, 140.4, 242.99, 247.56, 152.3, 243.55, 247.71, 158.3, 243.91, 247.85]],
  [6, 7, [-226.2, 249.49, 254.17, -216.2, 249.10, 254.07, -204.2, 248.94, 254.04, 138.3, 250.99, 256.06, 148.3, 251.08, 256.12, 158.3, 251.29, 256.18]],
  [8, 9, [-227.2, 257.63, 261.04, -203.2, 257.49, 261.16, 133.3, 259.47, 263.03, 167.4, 259.69, 263.34, 177.4, 259.81, 263.39]],
  [10, 11, [-227.1, 264.48, 269.55, -193.1, 264.65, 269.63, 137.6, 266.51, 271.56, 173.6, 266.81, 271.93, 193.7, 266.95, 272.03]],
  [12, 13, [-404.7, 271.73, 275.46, -386.7, 271.85, 275.61, -338.7, 272.45, 275.96, -310.7, 272.62, 276.23, -262.8, 272.91, 276.39, -192.8, 273.07, 276.74, 138.9, 275.01, 278.68, 172.9, 275.37, 278.98, 196.9, 275.49, 279.23, 210.9, 275.64, 279.39, 218.9, 275.83, 279.54, 228.9, 276.19, 279.86, 242.9, 276.96, 280.56, 250.9, 277.51, 281.07, 280.9, 279.79, 283.33, 316.8, 282.76, 286.16, 330.8, 283.91, 287.15]],
  [14, 15, [-227.2, 280.01, 284.37, 138.2, 282.11, 286.68, 186.1, 282.56, 286.82, 194.1, 282.64, 286.91]],
  [16, 17, [-406.1, 286.30, 290.76, -386.1, 286.41, 291.29, -358.1, 286.73, 291.55, -332.1, 287.13, 291.68, -312.1, 287.34, 291.78, -276.1, 287.54, 291.94, -238.1, 287.75, 291.89, -190.1, 288.02, 292.42, 144.0, 290.16, 294.53, 186.0, 290.26, 294.73, 198.0, 290.39, 294.82, 220.0, 290.84, 295.05, 234.0, 291.25, 295.44, 250.0, 291.83, 296.15, 266.0, 292.52, 296.84, 314.1, 294.73, 298.84, 328.1, 295.38, 299.33]],
  [18, 19, [-227.1, 295.46, 301.11, -189.1, 295.86, 301.33, 162.6, 298.06, 303.33, 194.6, 298.24, 303.64]],
  [20, 21, [-226.5, 304.56, 309.60, -204.5, 304.68, 309.91, -184.5, 304.80, 310.06, 119.9, 306.53, 311.74, 162.0, 306.76, 312.06, 194.0, 307.07, 312.27]],
  [24, 25, [-239.4, 317.47, 320.64, -235.4, 317.38, 321.21, -229.4, 317.27, 321.95, -221.4, 317.17, 322.68, -213.5, 317.14, 323.17, -209.5, 317.15, 323.32, -205.5, 317.29, 323.46, -199.5, 317.35, 323.58, -119.6, 317.70, 324.04, -73.7, 318.00, 324.27, -31.7, 318.27, 324.66, 14.2, 318.57, 324.77, 24.2, 318.64, 324.60, 34.2, 318.71, 324.24, 46.2, 318.83, 323.51, 66.1, 319.04, 321.95, 74.1, 319.13, 321.41, 82.1, 319.18, 321.00, 92.1, 319.22, 320.75]],
  [26, 27, [-245.0, 323.27, 325.96, -237.0, 324.48, 327.34, -231.0, 325.22, 328.28, -225.0, 325.85, 329.09, -221.0, 326.16, 329.61, -215.0, 326.53, 330.25, -207.0, 326.85, 331.00, -199.0, 327.03, 331.57, -187.1, 327.13, 332.19, -177.1, 327.18, 332.44, -167.1, 327.23, 332.54, -155.1, 327.30, 332.61, -147.1, 327.53, 332.66, -129.1, 327.43, 332.76, -75.2, 327.70, 332.95, -19.2, 328.18, 333.31, 0.7, 328.26, 333.28, 12.7, 328.25, 333.12, 24.7, 328.02, 332.89, 34.7, 327.66, 332.58, 40.7, 327.30, 332.31, 46.7, 326.92, 331.98, 58.7, 325.98, 331.23, 72.7, 324.96, 330.15, 80.7, 324.51, 329.45, 90.7, 324.20, 328.58, 98.6, 324.12, 327.89, 108.6, 324.20, 327.04]],
];

// ---------------------------------------------------------------- platforms

const PX = -35, PZ = 287;
/** Place of the shed (union-station.ts), whose beams are 17 m apart. In each half the signs hang from the third and the seventh, at the end of short arms, since the columns stand right below the beams. */
const inShed = worldRing(-23.9, 203.5, -0.0085), HALVES = [[-179, -41.6], [31.4, 176]] as const, beamsOf = ([a, b]: readonly [number, number]): number[] => { const n = Math.round((b - a) / 17); return Array.from({ length: n + 1 }, (_, i) => lerp(a + 0.6, b - 0.6, i / n)); };
const BEAMS = HALVES.flatMap((h) => [2, 6].map((i) => beamsOf(h)[i]!)), BEAM_Y = 10.85, ARM = 1.25;
/** From where to where there is a roof overhead, along the shed and across it, and the slots in it through which the engines once blew their smoke: nothing hangs from those. The roof ends over the platform of tracks 26 and 27, that of glass between the two halves a little further out. */
const ROOFED = [-179, 176, 125.4] as const, GLASS_ROOF = [-42.4, 32, 127] as const, CEILING = 11.1, SLOTS = [36.7, 43, 47.8, 54.9, 62, 67.8, 73.5, 79.5, 85.3, 91.3, 97.6, 103.8, 110.8, 118];
/** How far a place in the world lies from the front of the station, and the z of a line that keeps that distance. */
const depthAt = (x: number, z: number): number => z - 203.5 - 0.0085 * (x + 23.9), lineAt = (x: number, depth: number): number => 203.5 + depth + 0.0085 * (x + 23.9);
/** North and south edge of a platform where the shed has its `at`, and that place: x, z, z. */
function edgesAt(edges: readonly number[], at: number): V3 | null {
  let x = inShed([at, (edges[1]! + edges[2]!) / 2 - 203.5])[0]!; if (x < edges[0]! + 0.05 || x > edges[edges.length - 3]! - 0.05) return null;
  let i = 0; while (i + 6 < edges.length && edges[i + 3]! < x) i += 3; const t = (x - edges[i]!) / (edges[i + 3]! - edges[i]!); return [x, lerp(edges[i + 1]!, edges[i + 4]!, t), lerp(edges[i + 2]!, edges[i + 5]!, t)];
}
/** Middle of a platform where the shed has its `at`: world x and z, or nothing if the platform does not reach that far or lies outside. */
function middle(edges: readonly number[], at: number): [number, number] | null {
  const e = edgesAt(edges, at); if (!e || e[0] < edges[0]! + 4 || e[0] > edges[edges.length - 3]! - 4) return null; const z = (e[1] + e[2]) / 2; return depthAt(e[0], z) > ROOFED[2] - 0.6 ? null : [e[0], z];
}

function platform(g: Geo, edges: readonly number[]): void {
  const rows: V3[] = [], y = PLATFORM, joints = [ROOFED[0], GLASS_ROOF[0], GLASS_ROOF[1], ROOFED[1]].flatMap((at, i) => { const e = edgesAt(edges, at); return e && (i % 3 === 0 || depthAt(e[0], e[2]) > ROOFED[2]) ? [e] : []; });
  for (let i = 0; i < edges.length; i += 3) { // where the roof begins, ends or reaches further out the platform gets a joint
    const r: V3 = [edges[i]!, edges[i + 1]!, edges[i + 2]!], q = i ? [edges[i - 3]!, edges[i - 2]!, edges[i - 1]!] : r;
    for (const e of joints) if (e[0] > q[0]! + 0.05 && e[0] < r[0] - 0.05) rows.push(e);
    rows.push(r);
  }
  const n = rows.length, row = (i: number): V3 => [rows[i]![0] - PX, rows[i]![1] - PZ, rows[i]![2] - PZ], /** How far the roof reaches over the piece between two rows, seen from the front of the station: nothing keeps the snow off beyond. */ reach = (i: number): number => { const x = (rows[i]![0] + rows[i + 1]![0]) / 2, at = x + 23.9 + 0.0085 * ((rows[i]![1] + rows[i]![2]) / 2 - 203.5); return at < ROOFED[0] || at > ROOFED[1] ? 0 : at > GLASS_ROOF[0] && at < GLASS_ROOF[1] ? GLASS_ROOF[2] : ROOFED[2]; };
  /** Across the platform: kerb, yellow band, the middle, and the same again. */
  const across = [0, 0.16, 0.62], line = (r: V3, k: number): number => (k < 3 ? r[1] + across[k]! : r[2] - across[5 - k]!), open = [KERB, YELLOW, TOP, YELLOW, KERB], dry = [DRY.kerb, DRY.yellow, DRY.top, DRY.yellow, DRY.kerb];
  for (let i = 0; i + 1 < n; i++) {
    const a = row(i), b = row(i + 1), roof = reach(i), p = lineAt(a[0] + PX, roof) - PZ, q = lineAt(b[0] + PX, roof) - PZ;
    for (let k = 0; k < 5; k++) { // each strip is dry as far as the roof reaches
      const a0 = line(a, k), a1 = line(a, k + 1), b0 = line(b, k), b1 = line(b, k + 1), am = Math.min(Math.max(p, a0), a1), bm = Math.min(Math.max(q, b0), b1), part = (m: number, s: number, t: number, u: number, v: number): void => { if (t - s + v - u > 1e-3) g.use(m).quad([a[0], y, t], [b[0], y, v], [b[0], y, u], [a[0], y, s]); };
      part(dry[k]!, a0, am, b0, bm); part(open[k]!, am, a1, bm, b1);
    }
    g.use(KERB); g.quad([a[0], DECK, a[2]], [b[0], DECK, b[2]], [b[0], y, b[2]], [a[0], y, a[2]]); g.quad([b[0], DECK, b[1]], [a[0], DECK, a[1]], [a[0], y, a[1]], [b[0], y, b[1]]);
  }
  const a = row(0), b = row(n - 1); g.quad([a[0], DECK, a[1]], [a[0], DECK, a[2]], [a[0], y, a[2]], [a[0], y, a[1]]); g.quad([b[0], DECK, b[2]], [b[0], DECK, b[1]], [b[0], y, b[1]], [b[0], y, b[2]]);
}
/** A sign across the platform, readable from both sides: the track in the north and the one in the south. */
function numbers(g: Geo, north: number, south: number, edges: readonly number[]): void {
  for (const at of BEAMS) {
    const m = middle(edges, at); if (!m) continue; const x = m[0] - PX + ARM, c = m[1] - PZ, W = 1.25, y0 = PLATFORM + 3.05, y1 = y0 + 0.52;
    g.use(BOARD).box(x, (y0 + y1) / 2, c, 0.1, y1 - y0, W * 2); g.use(L.frameDark); for (const s of [-0.45, 0.45]) { beam(g, [x, y1 - 0.02, c + s], [x, BEAM_Y, c + s], 0.05, 0.05, [1, 0, 0], false); beam(g, [x - ARM, BEAM_Y, c + s], [x + 0.06, BEAM_Y, c + s], 0.06, 0.06); }
    for (const [f, l, r] of [[Face.from(x - 0.05, c - W, x - 0.05, c + W), north, south], [Face.from(x + 0.05, c + W, x + 0.05, c - W), south, north]] as const) { const h = 0.32, v = y0 + 0.1, o = { d: 0.006, face: DIGIT, tol: 0.02 }; letters(g, f, 'sans', String(l), 0.16, v, h, o); letters(g, f, 'sans', String(r), 2 * W - 0.16 - lettersWidth('sans', String(r), h), v, h, o); }
  }
}
/** Two bell-shaped lamps to every bay of the shed, over the middle of each platform; where they hang: world x and z, height of the rim. */
const RIM = PLATFORM + 4, BELLS: readonly V3[] = PLATFORMS.flatMap(([, , e]) => HALVES.flatMap((h) => { const b = beamsOf(h); return b.slice(1).flatMap((to, i) => [0.27, 0.77].map((k) => middle(e, lerp(b[i]!, to, k)))); })).flatMap((m): V3[] => {
  if (!m) return []; const across = depthAt(m[0], m[1]), slot = SLOTS.find((s) => Math.abs(s - across) < 0.6); return [[m[0], RIM, slot === undefined ? m[1] : m[1] + (across < slot ? slot - 0.6 : slot + 0.6) - across]];
});
/** The bulb: a flat lens that reaches 8 cm out of the bell, so that one sees it shine from the side too. */
const LENS = Array.from({ length: 9 }, (_, i) => [0.212 * Math.cos((i * Math.PI) / 4), 0.212 * Math.sin((i * Math.PI) / 4)] as const);
function bells(g: Geo): void {
  for (const [wx, y, wz] of BELLS) { const x = wx - PX, z = wz - PZ; g.use(BELL).cylinder([x, y, z], [x, y + 0.34, z], 0.23, 0.06, 8, false); g.use(L.frameDark); beam(g, [x, y + 0.33, z], [x, CEILING, z], 0.04, 0.04, [1, 0, 0], false); g.use(GLOW); for (let i = 0; i < 8; i++) { const [a, b] = LENS[i]!, [c, d] = LENS[i + 1]!; g.face3([x + a, y + 0.01, z + b], [x + c, y + 0.01, z + d], [x, y - 0.08, z]); } }
}
/** The light of the bells, which ends above the streets under the viaduct, and that of the pale ceiling in the middle of the shed, which glows at night. */
const LAMPS: PropLight[] = [
  ...BELLS.map(([x, y, z]): PropLight => ({ pos: [x - PX, y - 0.05, z - PZ], color: [1, 0.79, 0.53], intensity: 9, range: 10, dir: [0, -1, 0], cone: 1.38 })),
  ...[-35, -20, -5, 10, 25].flatMap((x) => [34, 46, 58, 70, 82, 94, 106, 118].map((z): PropLight => { const p = inShed([x, z]); return { pos: [p[0]! - PX, 18.1, p[1]! - PZ], color: [0.93, 0.97, 1], intensity: 95, range: 16, dir: [0, -1, 0], cone: 1.25 }; })),
];
function platforms(hi: boolean): Geo { const g = new Geo(); for (const [a, b, e] of PLATFORMS) { platform(g, e); if (hi) numbers(g, a, b, e); } if (hi) bells(g); return clean(g); }

// ---------------------------------------------------------------- hall of the airport train

const HX = -260, HZ = 236, BACK = 231.62;
/** Along the track: x and z of the glass, 1.93 m from the middle of the track. */
const GLASS: readonly number[] = [-312, 240.29, -270, 236.95, -250, 235.42, -234, 234.26, -222, 233.42, -210, 232.87];
/** Heights: below the floor (over the sidewalk), floor, top of the glass, ledge, roof; the block at the western end is higher and leans outwards. */
const UNDER = 4.75, FLOOR = RAILS + 1.2, HEAD = RAILS + 3.75, LEDGE = RAILS + 4.45, CREST = RAILS + 8.2, BLOCK = 12, /** where the bench behind the glass has its seat (halls.ts) */ SEAT = FLOOR + 0.46;

function hall(hi: boolean): Geo {
  const g = new Geo(), P = (i: number): [number, number] => [GLASS[i * 2]! - HX, GLASS[i * 2 + 1]! - HZ], n = GLASS.length / 2, back = BACK - HZ, x0 = P(0)[0], x1 = P(n - 1)[0], ring: number[] = [x0, back]; for (let i = 0; i < n; i++) ring.push(...P(i)); ring.push(x1, back);
  g.use(SLATE).extrude(ring, UNDER, FLOOR, { top: false, bottom: false }); g.use(SOFFIT).cap(ring, UNDER, false); // what carries it, pale from below
  g.use(PANEL); for (let i = 0; i + 1 < TUBE.length; i++) { const [a, c] = TUBE[i]!, [b, d] = TUBE[i + 1]!; beam(g, [a + 0.2 - HX, UNDER - 0.03, c - HZ], [b - 0.2 - HX, UNDER - 0.03, d - HZ], 0.44, 0.06, [0, 1, 0], false); }
  g.use(SLATE); for (const [a, b, c, d] of [[x0, back, ...P(0)], [...P(n - 1), x1, back]] as const) { const f = Face.from(a, b, c, d); g.quad(f.p(0, FLOOR), f.p(f.len, FLOOR), f.p(f.len, CREST), f.p(0, CREST)); }
  { const f = Face.from(x1, back, x0, back); g.quad(f.p(0, FLOOR), f.p(f.len, FLOOR), f.p(f.len, CREST), f.p(0, CREST)); }
  g.use(ROOF).cap(ring, CREST);
  let run = 0;
  for (let i = 0; i + 1 < n; i++) {
    const f = Face.from(...P(i), ...P(i + 1)), Q = (u: number, v: number, w: number, z: number, d = 0): void => { g.quad(f.p(u, v, d), f.p(w, v, d), f.p(w, z, d), f.p(u, z, d)); };
    g.use(pane('unionPearson')); sheet(g, f, [[0, FLOOR], [f.len, FLOOR], [f.len, HEAD], [0, HEAD]], [], 0, [run, -SEAT]); g.use(SLATE); Q(0, HEAD, f.len, LEDGE); g.use(RECESS); Q(0, LEDGE, f.len, CREST - 0.35); g.use(SLATE); Q(0, CREST - 0.35, f.len, CREST);
    if (!hi) { run += f.len; continue; }
    g.use(L.alu); slab(g, f, 0, LEDGE - 0.07, f.len, LEDGE + 0.05, 0, 0.09); slab(g, f, 0, FLOOR - 0.12, f.len, FLOOR, 0, 0.03);
    // posts of the glass, the fins above
    const m = Math.round(f.len / 1.5), q = Math.round(f.len / 1.3); g.use(L.frameDark); for (let k = 0; k <= m; k++) { const u = (f.len * k) / m; slab(g, f, Math.max(0, u - 0.035), FLOOR, Math.min(f.len, u + 0.035), HEAD, 0, 0.03, 'tb'); }
    g.use(L.frameDark); slab(g, f, 0, FLOOR + 2.15, f.len, FLOOR + 2.21, 0, 0.028, 'lr');
    g.use(FIN); for (let k = 0; k < q; k++) { const u = (f.len * (k + 0.22)) / q; if (run + u > BLOCK + 0.3) slab(g, f, u, LEDGE + 0.05, u + (f.len * 0.56) / q, CREST - 0.35, 0, 0.1, 'tb'); }
    run += f.len;
  }
  // the block at the western end, with the name in plain letters
  const f = Face.from(...P(0), ...P(1)), top = CREST + 0.45, a = f.p(-1.5, top, 0.14), b = f.p(BLOCK, top, 0.14), c = f.p(BLOCK, LEDGE, 0.14), d = f.p(0, LEDGE, 0.14), e: V3 = [x0 - 1.5, top, back], h: V3 = [x0, LEDGE, back], k: V3 = [b[0], top, back], m: V3 = [c[0], LEDGE, back];
  g.use(SLATE); g.quad(d, c, b, a); g.quad(h, d, a, e); g.quad(c, m, k, b); g.quad(m, h, e, k); g.quad(d, h, m, c); g.use(ROOF).quad(a, b, k, e);
  if (hi) for (const [t, v] of [['Union', 2.35], ['Pearson', 1.72], ['Express', 1.09]] as const) letters(g, f, 'sans', t, 5.2, LEDGE + v, 0.4, { d: 0.146, depth: 0.03, face: DIGIT, side: DIGIT, tol: 0.02 });
  // four pairs of columns on the sidewalk
  g.use(PALE); for (const [x, z] of POSTS) g.cylinder([x - HX, 0, z - HZ], [x - HX, UNDER, z - HZ], 0.32, 0.32, hi ? 14 : 6);
  return clean(g);
}
/** A line of light under the floor along the middle of the sidewalk, day and night, or it would be black there: world x and z of its joints; and where at night the lamps are that stand for it. */
const TUBE: readonly (readonly [number, number])[] = [[-311, 235.7], [-298, 235], [-285, 234.4], [-272, 234.05], [-259, 233.7], [-246, 233.3], [-233, 232.9], [-220, 232.5], [-211, 232.3]];
const UNDERLAMPS: readonly (readonly [number, number])[] = [[-304, 235.4], [-291, 234.6], [-278, 234.2], [-265, 233.9], [-252, 233.5], [-239, 233.1], [-226, 232.7]];
const POSTS: readonly (readonly [number, number])[] = [[-309, 232.7], [-309, 236.6], [-292, 232.7], [-292, 235.6], [-276, 233]];

const build = (make: (hi: boolean) => Geo, o: Partial<LandmarkBuild> = {}) => (): LandmarkBuild => ({ geo: make(true), far: make(false), solid: [], ...o });
export const UNION_PLATFORMS: LandmarkDef[] = [
  { id: 'union-platforms', name: 'Platforms of Union Station', blurb: 'Low platforms between the tracks: a step leads up into the GO trains, and most of them run through to the other side of the city.', x: PX, z: PZ, yaw: 0, clear: [], view: lookFrom(-168, 300, -100, 280), build: build(platforms, { lights: LAMPS }) },
  { id: 'union-pearson', name: 'Union Pearson Express', blurb: 'Since 2015 the airport train leaves from here every fifteen minutes; it takes 25 minutes to Pearson.', x: HX, z: HZ, yaw: 0, clear: [], view: lookFrom(-330, 262, -290, 238), build: build(hall, { lights: UNDERLAMPS.map(([x, z]): PropLight => ({ pos: [x - HX, UNDER - 0.1, z - HZ], color: [1, 0.94, 0.84], intensity: 6, range: 10, dir: [0, -1, 0], cone: 1.4 })), loose: POSTS.map(([x, z]): [number, number, number] => [x, z, 0.36]) }) },
];
