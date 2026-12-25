/**
 * The Bentway (2018, Ken Greenberg, PUBLIC WORK): the public space below the Gardiner Expressway. Three landmarks on one plan (src/shared/bentway-ground.ts):
 * the walk of boards beside the visitor centre of Fort York with lines of light along its edges, tall grass behind plates of rusting steel and benches; the skate trail in the shape of
 * an eight, one of its islands behind a wall of stacked timber; the Staging Grounds east of Dan Leckie Way, a raised way through river pebbles between tubs of corrugated steel.
 * After photographs of 2019 to 2024 (docs/credits/landmarks.md). The pillars belong to src/world/expressway.ts, whose deck lies about half as high as the real one; here are only the pipes
 * and lamps that hang on them. The paving is part of the ground, the plants come from src/world/planting.ts, those who skate from src/world/bentway.ts.
 * Left out: works of art that were there for one season, names of sponsors. Guessed: what grows on the island, how the trail runs further east than the photograph shows, the pictures on the panels.
 */
import { Geo, m4, rng, type V3 } from '../../core/geo.ts';
import { defineMaterial, Emit } from '../../core/materials.ts';
import { BORDERS, BOXES, CHAIRS, EARTH, ISLES, LEG, MATS, PEBBLES, RAISED, RAISED_H, RAISED_W, RINK_BEDS, ROW1, ROW2, ROW3, ROW4, STAGE_ROWS, STAND, STAND_SEATS, STEEL, stepped, TRAIL, TUBS, WALK_SEATS, WALK_UP, WALKS, type P2 } from '../../shared/bentway-ground.ts';
import { beam, clean, Face, lookFrom, sweep } from './kit.ts';
import { letters, lettersWidth } from './letters.ts';
import { M } from './mats.ts';
import type { LandmarkBuild, LandmarkDef, Piece, PropLight } from './types.ts';

const Y = 0.15, paint = (n: string, color: V3, rough = 0.6, o: object = {}) => defineMaterial(`lm.bw.${n}`, { color, rough, noSnow: true, ...o }), lit = (n: string, c: V3, emit: number, channel = Emit.Night) => defineMaterial(`lm.bw.${n}`, { color: [0.75, 0.76, 0.78], rough: 0.65, emissive: c, emit, channel, noSnow: true });
const RUST = paint('rust', [0.195, 0.108, 0.075], 0.9, { tex: 'plaster', texSize: 2.4, metal: 0.12 }), EARTHEN = paint('mulch', [0.2, 0.152, 0.112], 1, { tex: 'soil', noSnow: true }), PVC = paint('pipe', [0.74, 0.745, 0.735], 0.65), CLAMP = paint('clamp', [0.05, 0.05, 0.055], 0.7), HOUSING = paint('housing', [0.06, 0.06, 0.065], 0.65);
const MILD = lit('mild', [1, 0.86, 0.68], 26), LINE = lit('line', [0.86, 0.92, 1], 7), WARM = lit('lamp', [1, 0.66, 0.26], 34), RIM = lit('rim', [0.5, 0.95, 1], 5), EMBER = lit('ember', [1, 0.36, 0.08], 26);
const LOGS = ([[0.8, 0.65, 0.45], [0.72, 0.56, 0.36], [0.86, 0.73, 0.54], [0.58, 0.42, 0.26]] as V3[]).map((c, i) => paint(`log.${i}`, c, 0.74, { tex: 'wood_planks', texSize: 2, noSnow: true })), GAP = paint('log.gap', [0.25, 0.155, 0.08], 0.95), CURB_WOOD = paint('sill', [0.3, 0.215, 0.14], 0.85, { tex: 'wood_planks', texSize: 2, noSnow: true });
const SEAT = paint('seat', [0.42, 0.29, 0.19], 0.7, { tex: 'wood_planks', texSize: 2 }), FRAME = paint('frame', [0.5, 0.5, 0.5], 0.64, { metal: 0.7 }), MUSKOKA = paint('muskoka', [0.07, 0.185, 0.11], 0.64), POST = paint('post', [0.5, 0.37, 0.24], 0.82, { tex: 'wood_planks', texSize: 2 });
const TEAL = paint('teal', [0.035, 0.115, 0.13], 0.65), CAP = paint('cap', [0.86, 0.62, 0.06], 0.65), GREY = paint('deck', [0.36, 0.385, 0.385], 0.82, { tex: 'concrete', noSnow: true }), SIDE = paint('deck.side', [0.13, 0.135, 0.14], 0.8), TUB = paint('tub', [0.5, 0.7, 0.62], 0.65, { tex: 'metal_corrugated', texSize: 1 }), TUB_RIM = paint('tub.rim', [0.58, 0.76, 0.69], 0.65), YELLOW = paint('letters', [0.93, 0.68, 0.03], 0.64), INDIGO = paint('foot.a', [0.05, 0.1, 0.32], 0.7), VIOLET = paint('foot.b', [0.3, 0.29, 0.62], 0.7);

type Col = [number, number, number];
const VIO: Col = [0.62, 0.3, 1], BLU: Col = [0.16, 0.22, 1], PALE: Col = [0.86, 0.78, 1], SEA: Col = [0.12, 0.95, 0.72], ROSE: Col = [1, 0.14, 0.42], AMBER: Col = [1, 0.8, 0.56], ORANGE: Col = [1, 0.5, 0.17];
/** Directions at a bent: across the deck towards the south, along it towards the east. */
const dirs = (a: P2, b: P2) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = (b[0] - a[0]) / l, nz = (b[1] - a[1]) / l; return { nx, nz, ex: nz, ez: -nx }; };

/** Everything is written in world coordinates and moved to the landmark's own at the end. */
const moved = (g: Geo, ox: number, oz: number): Geo => clean(g).transformed(m4.translate(-ox, 0, -oz));
/** A plate of steel on edge round a bed, and its earth. */
function bed(g: Geo, ring: number[], lo: boolean, high = STEEL, earth = EARTH): void {
  g.use(RUST); sweep(g, ring, true, lo ? [[0, 0], [0, high]] : [[0, 0], [0, high], [-0.045, high], [-0.045, earth - 0.01]], Y); g.use(EARTHEN).cap(stepped(ring, -0.02), Y + earth);
}
/** Rainwater comes down the pillars in white pipes with black clamps, a tee on top. `s`: beside the middle of the pillar. */
function pipe(g: Geo, [x, z]: P2, d: ReturnType<typeof dirs>, s: number, side: number): void {
  const px = x + d.ex * side * (LEG + 0.1) + d.nx * s, pz = z + d.ez * side * (LEG + 0.1) + d.nz * s, R = 0.075; g.use(PVC); g.cylinder([px, Y + 0.25, pz], [px, 5.86, pz], R, R, 8, false); g.tube([[px, 5.62, pz], [px + d.nx * 0.45 * Math.sign(s || 1), 5.68, pz + d.nz * 0.45 * Math.sign(s || 1)]], 0.055, 6, true);
  g.use(CLAMP); for (const y of [0.9, 2.1, 3.3, 4.5, 5.5]) { g.cylinder([px, y, pz], [px, y + 0.07, pz], R + 0.014, R + 0.014, 8, true); beam(g, [px, y + 0.035, pz], [px - d.ex * side * 0.1, y + 0.035, pz - d.ez * side * 0.1], 0.06, 0.05, [0, 1, 0], false); }
}
/** A round floodlight on a bracket; `u` along the face of the pillar. */
function lamp(g: Geo, [x, z]: P2, d: ReturnType<typeof dirs>, side: number, u: number, y: number, mat: number, lo: boolean, r = 0.13): V3 {
  const f = side * (LEG + 0.24), px = x + d.ex * f + d.nx * u, pz = z + d.ez * f + d.nz * u, n: V3 = [d.ex * side * 0.88, -0.47, d.ez * side * 0.88]; if (!lo) { g.use(HOUSING); g.cylinder([px - n[0] * 0.12, y + 0.056, pz - n[2] * 0.12], [px + n[0] * 0.03, y - 0.014, pz + n[2] * 0.03], r * 0.8, r + 0.02, 10, 'bottom'); beam(g, [px - d.ex * side * 0.06, y + 0.03, pz - d.ez * side * 0.06], [px - d.ex * side * 0.26, y + 0.03, pz - d.ez * side * 0.26], 0.05, 0.05, [0, 1, 0], false); }
  g.use(mat).disc([px + n[0] * 0.034, y - 0.016, pz + n[2] * 0.034], n, r, lo ? 6 : 20); return [px + n[0] * 0.12, y - 0.06, pz + n[2] * 0.12];
}
const light = (o: V3, p: V3, color: Col, intensity: number, range: number, dir?: V3, cone?: number): PropLight => ({ pos: [p[0] - o[0], p[1], p[2] - o[2]], color, intensity, range, ...(dir ? { dir, cone } : {}) });

// ---- pieces that stand about ------------------------------------------------------------------------------------------------------------------------
/** Board with its grain along x. */
const board = (g: Geo, x: number, y: number, z: number, sx: number, sy: number, sz: number): void => { const from = g.vertexCount; g.box(x, y, z, sx, sy, sz); for (let i = from; i < g.vertexCount; i++) { const u = g.pos[i * 3]!, w = Math.abs(g.nrm[i * 3 + 1]!) > 0.7 ? g.pos[i * 3 + 2]! : g.pos[i * 3 + 1]!; g.uv[i * 2] = w * 0.8 + z * 3.1; g.uv[i * 2 + 1] = u + z * 5.3; } };
/** A bench of the walk: seat of boards on two hoops of flat steel, arms on both ends; one sits facing -Z. */
function bench(l: number): Geo {
  const g = new Geo(); g.use(SEAT); if (l < 2) for (const z of [-0.17, 0, 0.17]) board(g, 0, 0.445, z, 1.9, 0.045, 0.155); else board(g, 0, 0.445, 0, 1.9, 0.045, 0.5);
  g.use(FRAME); for (const s of [-1, 1]) { const x = s * 0.93; for (const z of [-0.24, 0.24]) g.box(x, 0.34, z, 0.045, 0.68, 0.03); g.box(x, 0.69, 0, 0.045, 0.03, 0.51); if (l < 2) g.box(x, 0.4, 0, 0.045, 0.04, 0.45); } if (l < 1) for (const z of [-0.23, 0.23]) g.box(0, 0.4, z, 1.84, 0.045, 0.025); return clean(g);
}
/** Broad green chairs for two beside the ice, slats all over, as they stand on the docks of the lakes; one sits facing -Z. */
function muskoka(l: number): Geo {
  const g = new Geo(); g.use(MUSKOKA); if (l > 1) { beam(g, [0, 0.36, -0.3], [0, 0.26, 0.26], 1.3, 0.04); beam(g, [0, 0.28, 0.24], [0, 0.98, 0.5], 1.24, 0.04, [0, 0, 1]); for (const s of [-1, 1]) g.box(s * 0.72, 0.3, 0, 0.1, 0.6, 0.62); return clean(g); }
  for (let i = 0; i < 6; i++) { const t = i / 5; g.box(0, 0.37 - 0.12 * t, -0.33 + 0.55 * t, 1.26, 0.025, 0.094); } for (let i = 0; i < 9; i++) { const x = -0.56 + i * 0.14; beam(g, [x, 0.25, 0.22], [x, 0.97 - 0.05 * Math.abs(i - 4) * 0.5, 0.5], 0.118, 0.022, [0, 0, 1]); }
  for (const s of [-1, 1]) { g.box(s * 0.7, 0.575, -0.04, 0.17, 0.028, 0.78); g.box(s * 0.7, 0.28, -0.34, 0.09, 0.56, 0.05); g.box(s * 0.7, 0.28, 0.24, 0.09, 0.56, 0.05); beam(g, [s * 0.645, 0.33, -0.36], [s * 0.645, 0.12, 0.42], 0.03, 0.12); } beam(g, [-0.62, 0.72, 0.42], [0.62, 0.72, 0.42], 0.03, 0.08); return clean(g);
}
/** Black box for shrubs beside the chairs, its earth comes with it. */
function box(l: number): Geo { const g = new Geo(); g.use(HOUSING); g.box(0, 0.3, 0, 1.5, 0.6, 0.55, l ? 'yY' : 'y'); g.use(EARTHEN).quad([-0.7, 0.606, 0.23], [0.7, 0.606, 0.23], [0.7, 0.606, -0.23], [-0.7, 0.606, -0.23]); return g; }
/** Pictures in the open: a panel on two posts, with fields of colour of our own. */
const INKS = ([[0.05, 0.075, 0.2], [0.09, 0.2, 0.42], [0.24, 0.46, 0.62], [0.72, 0.68, 0.6], [0.78, 0.36, 0.3], [0.62, 0.16, 0.26], [0.17, 0.09, 0.16], [0.87, 0.62, 0.3]] as V3[]).map((c, i) => paint(`ink.${i}`, c, 0.66));
function panel(l: number, k: number): Geo {
  const g = new Geo(), W = 2.3, H = 2, y0 = 0.62, n = l ? 6 : 36; g.use(POST); for (const s of [-1, 1]) g.box(s * 0.82, 1.2, 0.075, 0.1, 2.4, 0.09); g.use(HOUSING); g.box(0, y0 + H / 2, 0.012, W, H, 0.03);
  // hills one behind the other below bands of sky; what lies above each line, from the left edge to the right one
  const line = (i: number, u: number): number => i === 0 ? 0 : i === 1 ? 0.13 + 0.09 * Math.sin(u * 7 + k * 2.1) + 0.05 * Math.sin(u * 17 + k) : i === 2 ? 0.27 + 0.11 * Math.sin(u * 4.4 + k * 1.3 + 2) + 0.03 * Math.sin(u * 23 + k * 5) : i === 3 ? 0.45 + 0.1 * Math.sin(u * 3.1 + k * 2.7) + 0.035 * Math.sin(u * 14 + k) : i === 4 ? 0.62 + 0.03 * Math.sin(u * 3 + k) : i === 5 ? 0.75 + 0.03 * Math.sin(u * 2.3 + k * 3) : i === 6 ? 0.88 + 0.025 * Math.sin(u * 2.9 + k * 1.9) : 1, X = (u: number): number => W / 2 - 0.03 - (W - 0.06) * u, V = (v: number): number => y0 + 0.03 + (H - 0.06) * v;
  [6, 5, 4, 3, 2, 1, 0].forEach((ink, b) => { g.use(INKS[ink]!); for (let i = 0; i < n; i++) { const u0 = i / n, u1 = (i + 1) / n; g.quad([X(u0), V(line(b, u0)), -0.006], [X(u1), V(line(b, u1)), -0.006], [X(u1), V(line(b + 1, u1)), -0.006], [X(u0), V(line(b + 1, u0)), -0.006]); } });
  g.use(INKS[7]!).disc([X(0.28 + 0.13 * k), V(0.72), -0.011], [0, 0, -1], 0.24, l ? 8 : 28); return clean(g);
}
const turned = (dx: number, dz: number): number => Math.atan2(-dx, -dz);

// ---- the walk ---------------------------------------------------------------------------------------------------------------------------------------
const OX = -2300, OZ = 400;
/** Panels between the grasses: middle, turn, picture. */
const PANELS: readonly (readonly [number, number, number, number])[] = [[-2407.5, 376.9, turned(-0.28, -0.96), 0], [-2368.6, 385.9, turned(-0.42, -0.9), 1], [-2326.2, 395.2, turned(-0.36, -0.93), 2], [-2243.2, 409.2, turned(0.3, -0.95), 3]];

function buildWalk(): LandmarkBuild {
  const O: V3 = [OX, 0, OZ], lights: PropLight[] = [];
  const make = (lo: boolean): Geo => {
    const g = new Geo(); for (const b of BORDERS) bed(g, b.ring, lo);
    // along both edges a sill of steel with a line of light at its foot; the line pauses at every pillar
    for (const w of WALKS) for (const [side, l, row] of [[-1, w.north, ROW1], [1, w.south, ROW2]] as const) for (let i = 0; i + 1 < l.length; i++) {
      const a = l[i]!, b = l[i + 1]!, L = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L, nx = -uz * side, nz = ux * side, at = (s: number, o: number, y: number): V3 => [a[0] + ux * s + nx * o, Y + y, a[1] + uz * s + nz * o], U = WALK_UP / 1000, post = (p: P2): boolean => row.some((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) < 1.4), s0 = post(a) ? 0.95 : 0.1, s1 = L - (post(b) ? 0.95 : 0.1);
      const strip = (o0: number, o1: number, y0: number, y1: number, f: number, t: number): void => { const A = side > 0 ? [at(f, o0, y0), at(t, o0, y0), at(t, o0, y1), at(f, o0, y1)] : [at(t, o0, y0), at(f, o0, y0), at(f, o0, y1), at(t, o0, y1)]; g.quad(...(A.toReversed() as [V3, V3, V3, V3])); const B = side > 0 ? [at(f, o0, y1), at(t, o0, y1), at(t, o1, y1), at(f, o1, y1)] : [at(t, o0, y1), at(f, o0, y1), at(f, o1, y1), at(t, o1, y1)]; g.quad(...(B.toReversed() as [V3, V3, V3, V3])); };
      g.use(RUST); strip(0, 0.15, 0, STEEL + 0.01, 0, L); g.use(LINE); strip(-0.028, 0, U + 0.012, U + (lo ? 0.09 : 0.066), s0, s1);
    }
    if (lo) return moved(g, OX, OZ);
    // pipes down the pillars, lamps at their heads: violet, blue, nearly white from bay to bay
    ROW1.forEach((p, i) => { if (p[0] > -2222) return; const q = ROW2[i]!, d = dirs(p, q); pipe(g, p, d, 0.22, -1); pipe(g, q, d, -0.2, -1); pipe(g, ROW3[i]!, d, -0.2, -1); if (i % 2) pipe(g, ROW4[i]!, d, 0.2, -1);
      const c = [PALE, VIO, BLU, VIO, PALE, VIO, VIO, BLU, VIO, BLU][i % 10]!, c2 = i % 3 ? c : BLU;
      // the coloured lamps hang on one pillar and shine on the next, on its beam and the deck, not on the boards
      for (const [side, hue] of [[-1, c], [1, c2]] as const) { g.use(HOUSING); g.box(q[0] + d.ex * side * (LEG + 0.16), 4.7, q[1] + d.ez * side * (LEG + 0.16), 0.24, 0.3, 0.24); lights.push(light(O, [q[0] + d.ex * side * 5.5, 3, q[1] + d.ez * side * 5.5], hue, 92, 10, [-d.ex * side * 0.92, 0.392, -d.ez * side * 0.92], 0.95)); }
      const at = lamp(g, p, d, i % 2 ? 1 : -1, -0.34, 4.5, MILD, false, 0.09); lights.push(light(O, at, [1, 0.86, 0.68], 15, 8)); });
    return moved(g, OX, OZ);
  };
  const pieces: Piece[] = [{ id: 'bentway.bench', lods: [bench(0), bench(1), bench(2)], lodDist: [14, 45], maxDist: 170, at: WALK_SEATS.map(([x, z, yaw]) => [x - OX, Y + WALK_UP / 1000, z - OZ, yaw] as const) }, ...PANELS.map(([x, z, yaw, k]): Piece => ({ id: `bentway.panel.${k}`, lods: [panel(0, k), panel(1, k)], lodDist: [60], maxDist: 260, at: [[x - OX, Y, z - OZ, yaw]] }))];
  const loose = WALK_SEATS.flatMap(([x, z, yaw]) => [-0.6, 0, 0.6].map((s) => [x + Math.cos(yaw) * s, z - Math.sin(yaw) * s, 0.3] as const)), solid = PANELS.map(([x, z, yaw]) => { const c = Math.cos(yaw) * 1.15, s = -Math.sin(yaw) * 1.15, ox = Math.sin(yaw) * 0.09, oz = Math.cos(yaw) * 0.09; return [x - c - ox, z - s - oz, x - c + ox, z - s + oz, x + c + ox, z + s + oz, x + c - ox, z + s - oz]; });
  return { geo: make(false), far: make(true), pieces, solid, loose, lights };
}

// ---- the skate trail ----------------------------------------------------------------------------------------------------------------------------------
const RX = -2155, RZ = 420;

function buildRink(): LandmarkBuild {
  const O: V3 = [RX, 0, RZ], lights: PropLight[] = [], [low, long] = ISLES as [typeof ISLES[number], typeof ISLES[number]], T = 0.24, H = long.high;
  const make = (lo: boolean): Geo => {
    const g = new Geo(); bed(g, low.ring, lo, low.high, 0.07); for (const b of RINK_BEDS) bed(g, b.ring, lo);
    // the wall round the long island: stacked lengths of timber, seen here as one body, its single blocks come as a piece; earth behind it
    const ring = lo ? long.ring.filter((_, i) => (i >> 1) % 4 === 0) : long.ring; g.use(lo ? LOGS[1]! : GAP); sweep(g, ring, true, [[-0.012, 0], [-0.012, H - 0.03]], Y); g.use(LOGS[1]!); sweep(g, ring, true, [[0.012, H - 0.045], [0.012, H], [-T, H], [-T, 0.42]], Y); g.use(EARTHEN).cap(stepped(ring, -T + 0.01), Y + 0.46);
    if (!lo) { g.use(CURB_WOOD); sweep(g, TRAIL, true, [[0.13, 0], [0.13, 0.03], [0, 0.03], [0, 0.008]], Y); }
    ROW1.forEach((p, i) => { if (p[0] < -2222) return; const rows = [p, ROW2[i]!, ROW3[i]!, ROW4[i]!], d = dirs(p, rows[1]!); if (!lo) rows.forEach((q, k) => pipe(g, q, d, k % 2 ? -0.2 : 0.2, -1)); if (p[0] < -2200 || p[0] > -2095) return;
      // two warm floodlights one above the other on the pillars beside the ice, on both sides
      for (const [k, side, u] of [[0, -1, -0.32], [1, -1, 0.34], [2, -1, -0.32], [1, 1, 0.34], [2, 1, -0.3]] as const) { const at = lamp(g, rows[k]!, d, side, u, 4.35, WARM, lo); lamp(g, rows[k]!, d, side, u, 3.95, WARM, lo, 0.11); if (!lo && k !== 2) lights.push(light(O, at, AMBER, 18, 9)); }
      if (lo) return; const q = ROW2[i + 1] ?? ROW2[i]!, c = [SEA, BLU, VIO, ROSE, ROSE, VIO][Math.max(0, i - 11) % 6]!, r = ROW3[i]!, mx = (rows[1]![0] + r[0]) / 2 + (q[0] - rows[1]![0]) / 2, mz = (rows[1]![1] + r[1]) / 2 + (q[1] - rows[1]![1]) / 2; lights.push(light(O, [mx, 3, mz], c, 95, 11, [0, 1, 0], 1.15)); g.use(HOUSING); g.box((rows[1]![0] + r[0]) / 2, 5.87, (rows[1]![1] + r[1]) / 2, 0.3, 0.26, 0.3); });
    return moved(g, RX, RZ);
  };
  // blocks: courses of 9 cm, lengths between 25 and 60 cm, no joint above a joint for long
  const blocks = ((): Geo => {
    const g = new Geo(), r = rng(77), ring = long.ring, n = ring.length / 2, at: number[] = [0]; for (let i = 0; i < n; i++) at.push(at[i]! + Math.hypot(ring[((i + 1) % n) * 2]! - ring[i * 2]!, ring[((i + 1) % n) * 2 + 1]! - ring[i * 2 + 1]!)); /* the wall bends here: a block that lies across it bends along, or the wall behind it would show */ const bent = Array.from({ length: n }, (_, i) => { const q = (k: number, c: number): number => ring[((i + k + n) % n) * 2 + c]!, ax = q(0, 0) - q(-1, 0), az = q(0, 1) - q(-1, 1), bx = q(1, 0) - q(0, 0), bz = q(1, 1) - q(0, 1); return Math.abs(Math.atan2(ax * bz - az * bx, ax * bx + az * bz)) > 0.03; }); const L = at[n]!, courses = 13, h = (H - 0.05) / courses; let seg = 0;
    const p = (s: number, y: number, o: number): V3 => { while (seg < n - 1 && at[seg + 1]! < s) seg++; while (seg > 0 && at[seg]! > s) seg--; const j = (seg + 1) % n, k = (s - at[seg]!) / (at[seg + 1]! - at[seg]! || 1), dx = ring[j * 2]! - ring[seg * 2]!, dz = ring[j * 2 + 1]! - ring[seg * 2 + 1]!, l = Math.hypot(dx, dz) || 1; return [ring[seg * 2]! + dx * k + (-dz / l) * o, y, ring[seg * 2 + 1]! + dz * k + (dx / l) * o]; };
    for (let c = 0; c < courses; c++) { seg = 0; for (let s = 0; s < L;) { const l = s ? 0.24 + r() * 0.36 : 0.1 + r() * 0.45, e = s + l > L - 0.12 ? L : s + l, w = e - s, o = 0.002 + r() * 0.012, y0 = Y + c * h + 0.004, y1 = Y + (c + 1) * h - 0.004, cuts = [s + 0.004, ...at.filter((q, k) => bent[k % n] && q > s + 0.03 && q < e - 0.03), e - 0.004], v = Math.floor(r() * 17) / 9 + 0.006, u = r() * 2; g.use(LOGS[Math.floor(r() ** 1.4 * 4)]!); for (let k = 0; k + 1 < cuts.length; k++) { const a = p(cuts[k]!, y0, o), b = p(cuts[k + 1]!, y0, o), f = u + cuts[k]! - s, t = u + cuts[k + 1]! - s; g.quad(a, b, [b[0], y1, b[2]], [a[0], y1, a[2]], [[v, f], [v, t], [v + 0.098, t], [v + 0.098, f]]); } s = e; } } return g.transformed(m4.translate(-RX, 0, -RZ));
  })();
  const put = (l: readonly (readonly [number, number, number])[], y: number) => l.map(([x, z, yaw]) => [x - RX, Y + y, z - RZ, yaw] as const);
  const pieces: Piece[] = [{ id: 'bentway.logs', lods: [blocks], maxDist: 110, at: [[0, 0, 0, 0]] }, { id: 'bentway.muskoka', lods: [muskoka(0), muskoka(1), muskoka(2)], lodDist: [14, 40], maxDist: 170, at: put(CHAIRS, 0.005) }, { id: 'bentway.box', lods: [box(0), box(1)], lodDist: [40], maxDist: 200, at: put(BOXES, 0.005) }];
  const loose = [...CHAIRS, ...BOXES].flatMap(([x, z, yaw]) => [-0.5, 0, 0.5].map((s) => [x + Math.cos(yaw) * s, z - Math.sin(yaw) * s, 0.36] as const));
  return { geo: make(false), far: make(true), pieces, solid: [long.ring.filter((_, i) => (i >> 1) % 2 === 0)], loose, lights };
}

// ---- the Staging Grounds ------------------------------------------------------------------------------------------------------------------------------
const SX = -1520, SZ = 594;
/** Left and right edge of the raised way and its height, every metre or so. */
export const DECK = (() => {
  const L: { x: number; z: number; y: number; nx: number; nz: number }[] = [], len: number[] = [0]; RAISED.forEach((p, i) => { if (i) len.push(len[i - 1]! + Math.hypot(p[0] - RAISED[i - 1]![0], p[1] - RAISED[i - 1]![1])); }); const all = len.at(-1)!, slope = 4.2;
  const stops = new Set<number>([0, slope, all - slope, all, ...len]); for (let s = 0; s < all; s += 1.9) stops.add(s); const S = [...stops].sort((a, b) => a - b).filter((s, i, l) => !i || s - l[i - 1]! > 0.25 || len.includes(s));
  for (const s of S) { let i = 0; while (i < RAISED.length - 2 && len[i + 1]! <= s - 1e-6) i++; const at = len.findIndex((v) => Math.abs(v - s) < 1e-6), dir = (k: number): [number, number] => { const a = RAISED[k]!, b = RAISED[k + 1]!, l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; }, a = RAISED[i]!, b = RAISED[i + 1]!, t = (s - len[i]!) / (len[i + 1]! - len[i]!), d0 = dir(at > 0 ? at - 1 : i), d1 = dir(at >= 0 && at < RAISED.length - 1 ? at : i), k = 1 + d0[0] * d1[0] + d0[1] * d1[1]; L.push({ x: a[0] + (b[0] - a[0]) * t, z: a[1] + (b[1] - a[1]) * t, y: RAISED_H * Math.min(1, s / slope, (all - s) / slope), nx: -(d0[1] + d1[1]) / k, nz: (d0[0] + d1[0]) / k }); }
  return L;
})();
const edge = (o: number): V3[] => DECK.map((q) => [q.x + q.nx * o, Y + q.y + 0.012, q.z + q.nz * o]);
/** Rails of round pipe: posts, three pipes, yellow caps on some posts. */
function pipes(g: Geo, l: readonly V3[], lo: boolean, first = 0): void {
  if (l.length < 2) return; g.use(TEAL); for (const h of lo ? [1.05, 0.55] : [1.05, 0.56, 0.12]) { const q = l.map((p): V3 => [p[0], p[1] + h, p[2]]); if (lo) for (let i = 0; i + 1 < q.length; i++) beam(g, q[i]!, q[i + 1]!, 0.05, 0.05, [0, 1, 0], false); else g.tube(q, h > 1 ? 0.027 : 0.022, 6, true); }
  l.forEach((p, i) => { g.use(TEAL); if (lo) { g.box(p[0], p[1] + 0.52, p[2], 0.06, 1.1, 0.06, 'y'); return; } g.cylinder([p[0], p[1] - 0.1, p[2]], [p[0], p[1] + 1.11, p[2]], 0.03, 0.03, 8, true); for (const h of [1.05, 0.56]) g.cylinder([p[0], p[1] + h - 0.04, p[2]], [p[0], p[1] + h + 0.04, p[2]], 0.043, 0.043, 8, true); if ((i + first) % 3 === 0) { g.use(CAP); g.cylinder([p[0], p[1] + 1.09, p[2]], [p[0], p[1] + 1.15, p[2]], 0.037, 0.034, 8, 'top'); } });
}

function buildStage(): LandmarkBuild {
  const O: V3 = [SX, 0, SZ], lights: PropLight[] = [], half = RAISED_W / 2, [x0, z0, x1, z1] = STAND, open = (p: V3): boolean => p[0] > x0 - 0.2 && p[0] < x1 + 0.2, north = edge(-half + 0.06), south = edge(half - 0.06), first = south.findIndex(open), last = south.findLastIndex(open), west: V3[] = [...south.slice(0, first), [x0 + 0.06, Y + RAISED_H + 0.012, south[first]![2] - 0.05]], east: V3[] = [[x1 - 0.06, Y + RAISED_H + 0.012, south[last]![2] + 0.05], ...south.slice(last + 1)];
  const yard: V3[] = [[x0 + 0.06, 0, west.at(-1)![2]], [x0 + 0.06, 0, (z0 + z1) / 2 + 0.4], [x0 + 0.06, 0, z1 - 0.06], [(x0 * 2 + x1) / 3, 0, z1 - 0.06], [(x0 + x1 * 2) / 3, 0, z1 - 0.06], [x1 - 0.06, 0, z1 - 0.06], [x1 - 0.06, 0, (z0 + z1) / 2 + 0.4], [x1 - 0.06, 0, east[0]![2]]].map((p): V3 => [p[0]!, Y + RAISED_H + 0.012, p[2]!]);
  const make = (lo: boolean): Geo => {
    const g = new Geo(), A = edge(-half), B = edge(half); for (let i = 0; i + 1 < A.length; i++) { const a = A[i]!, b = A[i + 1]!, c = B[i + 1]!, d = B[i]!, f = (p: V3): V3 => [p[0], Y - 0.02, p[2]]; g.use(GREY); g.quad(d, c, b, a); g.use(SIDE); g.quad(f(d), f(c), c, d); g.quad(f(b), f(a), a, b); }
    g.use(GREY); const top = Y + RAISED_H + 0.008, zn = Math.min(south[first]![2], south[last]![2]) - 0.7; g.quad([x0, top, z1], [x1, top, z1], [x1, top, zn], [x0, top, zn]); g.use(SIDE); for (const [a, b] of [[[x0, z1], [x1, z1]], [[x1, z1], [x1, zn + 0.6]], [[x0, zn + 0.6], [x0, z1]]] as const) g.quad([a[0], Y - 0.02, a[1]], [b[0], Y - 0.02, b[1]], [b[0], top, b[1]], [a[0], top, a[1]]);
    pipes(g, north, lo); pipes(g, west, lo, 1); pipes(g, east, lo, 2); pipes(g, yard, lo, 1);
    // tubs of corrugated steel with a thread of light below their rims
    for (const [x, z, r, h] of TUBS) { const n = lo ? 10 : 28, ring = (q: number): number[] => Array.from({ length: n }, (_, i) => { const a = (-i / n) * Math.PI * 2; return [x + Math.cos(a) * q, z + Math.sin(a) * q]; }).flat(); g.use(TUB); { const from = g.vertexCount; g.cylinder([x, Y, z], [x, Y + h, z], r, r, n, false); for (let i = from; i < g.vertexCount; i++) { const a = Math.atan2(g.pos[i * 3 + 2]! - z, g.pos[i * 3]! - x), y = g.pos[i * 3 + 1]! - Y; g.uv[i * 2] = y; g.uv[i * 2 + 1] = a * r; } } g.use(EARTHEN).cap(ring(r - 0.03), Y + h - 0.1); if (lo) continue; g.use(TUB_RIM); g.lathe(x, z, [[r - 0.035, Y + h - 0.12], [r - 0.035, Y + h + 0.012], [r + 0.03, Y + h + 0.012], [r + 0.03, Y + h - 0.03], [r, Y + h - 0.03]], n); g.use(RIM); g.lathe(x, z, [[r + 0.006, Y + h - 0.052], [r + 0.012, Y + h - 0.032]], n); }
    // orange light up the pillars, from a small box at the foot of each
    for (const row of STAGE_ROWS) row.forEach((p, k) => { const d = dirs(row[3]!, row[0]!); for (const side of k === 1 || k === 2 ? [-1, 1] : [1]) { const x = p[0] + d.ex * side * (LEG + 0.55), z = p[1] + d.ez * side * (LEG + 0.55); if (!lo) { g.use(HOUSING); g.box(x, Y + 0.08, z, 0.26, 0.16, 0.2); lights.push(light(O, [x, 0.42, z], ORANGE, 46, 8.5, [-d.ex * side * 0.3, 0.954, -d.ez * side * 0.3], 0.95)); } g.use(EMBER); g.quad([x - 0.1, Y + 0.166, z + 0.07], [x + 0.1, Y + 0.166, z + 0.07], [x + 0.1, Y + 0.166, z - 0.07], [x - 0.1, Y + 0.166, z - 0.07]); } if (!lo && k < 3) pipe(g, p, d, 0.2, -1); });
    if (!lo) for (const k of [0.12, 0.38, 0.64, 0.9]) { const q = DECK[Math.round((DECK.length - 1) * k)]!; lights.push(light(O, [q.x, 2.7, q.z], [0.72, 0.95, 1], 13, 5, [0, -1, 0], 0.85)); }
    if (lo) return moved(g, SX, SZ);
    // letters on the beam beside the street, after the name of the whole; colours at the feet of the pillars west of it
    { const nx = -0.1882, nz = 0.9821, on = (o: number): [number, number] => [-1552.52 + nx * o + nz * 0.65, 596.72 + nz * o - nx * 0.65], f = Face.from(...on(15.45), ...on(-21.25), 0); letters(g, f, 'sans', 'staging grounds', 2.1 + lettersWidth('sans', 'the bentway', 0.62) + 0.5, 6.36, 0.62, { depth: 0.004, d: 0.014, face: YELLOW, tol: 0.02 }); }
    for (const [x, z, nx, nz, ...legs] of [[-1593.25, 587.69, -0.2411, 0.9705, -21.25, -9.75, -0.25, 10.5], [-1611.79, 582.61, -0.2901, 0.957, -21.25, -13.75, -1, 9]] as const) for (const o of legs) { const c = [x + nx * o, z + nz * o] as const, W = LEG + 0.012, q = (s: number, t: number, y: number): V3 => [c[0] + nz * s * W + nx * t * W, y, c[1] - nx * s * W + nz * t * W], F: [number, number, number, number][] = [[1, 1, 1, -1], [1, -1, -1, -1], [-1, -1, -1, 1], [-1, 1, 1, 1]]; for (const [a, b, s, t] of F) { const p0 = q(a, b, Y), p1 = q(s, t, Y), p2 = q(s, t, 1.1), p3 = q(a, b, 1.1), m: V3 = [(p0[0] + p1[0]) / 2, Y, (p0[2] + p1[2]) / 2]; g.use(VIOLET).face3(m, p2, p3); g.use(INDIGO).face3(p0, m, p3); g.face3(m, p1, p2); } }
    return moved(g, SX, SZ);
  };
  const pieces: Piece[] = [{ id: 'bentway.stand.bench', lods: [bench(0), bench(1), bench(2)], lodDist: [14, 45], maxDist: 170, at: STAND_SEATS.map(([x, z, yaw]) => [x - SX, Y + RAISED_H + 0.012, z - SZ, yaw] as const) }];
  // rails keep people on the way: thin walls along them
  const along = (l: readonly V3[]): number[][] => l.slice(1).map((b, i) => { const a = l[i]!, L = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1, nx = (-(b[2] - a[2]) / L) * 0.05, nz = ((b[0] - a[0]) / L) * 0.05; return [a[0] - nx, a[2] - nz, a[0] + nx, a[2] + nz, b[0] + nx, b[2] + nz, b[0] - nx, b[2] - nz]; });
  return { geo: make(false), far: make(true), pieces, solid: [...along(north), ...along(west), ...along(east), ...along(yard)], loose: [...TUBS.map(([x, z, r]) => [x, z, r + 0.05] as const), ...STAND_SEATS.flatMap(([x, z]) => [-0.6, 0, 0.6].map((s) => [x + s, z, 0.3] as const))], lights };
}

export const BENTWAY: readonly LandmarkDef[] = [
  { id: 'the-bentway', name: 'The Bentway', blurb: 'A walk of boards between tall grasses, below an expressway that nobody used to look at from here', x: OX, z: OZ, yaw: 0, clear: [], bare: [...WALKS.map((w) => w.ring), ...BORDERS.map((b) => b.ring)], view: lookFrom(-2349.5, 385.8, -2300, 396), build: buildWalk },
  { id: 'bentway-skate-trail', name: 'Bentway Skate Trail', blurb: 'An eight of ice between the pillars of the Gardiner, a track for wheels and walks from spring to autumn', x: RX, z: RZ, yaw: 0, clear: [], bare: [TRAIL, MATS], view: lookFrom(-2199, 416.6, -2160, 422), build: buildRink },
  { id: 'bentway-staging-grounds', name: 'Bentway Staging Grounds', blurb: 'A raised way over river pebbles that drink the rain of the expressway, between tubs of corrugated steel', x: SX, z: SZ, yaw: 0, clear: [], bare: [PEBBLES], view: lookFrom(-1503.2, 594.2, -1535, 600), build: buildStage },
];
