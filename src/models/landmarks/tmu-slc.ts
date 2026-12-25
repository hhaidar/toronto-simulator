/**
 * Student Learning Centre of Toronto Metropolitan University, Yonge and Gould Street (Snøhetta with Zeidler, 2015). A folded box of glass with a white
 * pattern burnt into it, lifted off the corner on leaning concrete columns; under it wide stairs and a soffit of folded blue metal that runs on into the
 * lobby. Corners, folds, levels and columns after the City's 3D massing model, the rest after photographs (docs/credits/landmarks.md).
 */
import { Geo, rng, v3, type V2, type V3 } from '../../core/geo.ts';
import { defineMaterial, Emit, M } from '../../core/materials.ts';
import { beam, clean, type Face, lerp, lookFrom, rail, rect, sheet, slab, text } from './kit.ts';
import { hall, type HallName } from './halls.ts';
import { GL, L, litGlass } from './mats.ts';
import { leaves, site } from './tmu-kit.ts';
import type { LandmarkDef, PropLight } from './types.ts';

const OX = 334, OZ = -1150, { P, F, R, plate } = site(OX, OZ);
/** What far models and rays see of the patterned glass; the clearer glass of the sides away from the sun. */
const FRIT = defineMaterial('lm.slc.frit', { color: [0.3, 0.335, 0.33], rough: 0.2, noSnow: true, emissive: [1, 0.95, 0.86], emit: 0.32, channel: Emit.Interior }), PALE = defineMaterial('lm.slc.pale', { color: [0.17, 0.2, 0.2], rough: 0.14, noSnow: true, emissive: [1, 0.95, 0.86], emit: 0.4, channel: Emit.Interior });
const blue = (n: string, color: [number, number, number]): number => defineMaterial(`lm.slc.blue.${n}`, { color, rough: 0.36, metal: 0.25, noSnow: true });
/** Painted aluminium that changes with the light: the three sides of every pyramid have their own tone. */
const BLUE = [blue('deep', [0.03, 0.085, 0.235]), blue('mid', [0.05, 0.17, 0.385]), blue('sky', [0.13, 0.32, 0.5]), blue('violet', [0.105, 0.135, 0.36])], SEAM = defineMaterial('lm.slc.seam', { color: [0.012, 0.016, 0.03], rough: 0.7, noSnow: true });
const STONE = defineMaterial('lm.slc.stone', { color: [0.56, 0.545, 0.51], rough: 0.85, tex: 'concrete' }), CAST = defineMaterial('lm.slc.cast', { color: [0.6, 0.585, 0.55], rough: 0.8, tex: 'concrete_wall' }), STEEL = defineMaterial('lm.slc.steel', { color: [0.62, 0.63, 0.64], rough: 0.34, metal: 0.85 }), EDGE = defineMaterial('lm.slc.edge', { color: [0.36, 0.39, 0.39], rough: 0.4, metal: 0.5 });
const INK = defineMaterial('lm.slc.letters', { color: [0.13, 0.14, 0.15], rough: 0.4, metal: 0.5 }), TINT = defineMaterial('lm.slc.tint', { color: [0.03, 0.075, 0.075], rough: 0.05, glass: true, noSnow: true, emissive: [0.9, 1, 0.95], emit: 0.1, channel: Emit.Interior }), GREEN = [defineMaterial('lm.slc.plants.a', { color: [0.07, 0.13, 0.035], rough: 0.95, tex: 'grass' }), defineMaterial('lm.slc.plants.b', { color: [0.12, 0.17, 0.05], rough: 0.95, tex: 'grass' }), defineMaterial('lm.slc.plants.c', { color: [0.17, 0.11, 0.06], rough: 0.95, tex: 'grass' })];
const TUBE = defineMaterial('lm.slc.tube', { color: [0.9, 0.9, 0.88], rough: 0.4, emissive: [1, 0.96, 0.88], emit: 5, channel: Emit.Night, noSnow: true });

/** Corners of the shell (world). South front: head and foot of the fold at the corner, foot of the raised corner, lowest edge, its cut corners. */
const S1: V3 = [317.9, 50.6, -1130.7], S2: V3 = [317.9, 26.9, -1128.7], S3: V3 = [322.1, 14.2, -1127.6], S4: V3 = [341.1, 6.3, -1127.2], S5: V3 = [349.7, 6.3, -1127.3], S6: V3 = [353.1, 16.6, -1128.2], S7: V3 = [353.1, 34.4, -1129.7], S8: V3 = [343.4, 50.6, -1131];
/** West front: where its six folds meet, its lowest corner, the edge in the north, the roof. */
const W0: V3 = [317.5, 26.9, -1144.7], W1: V3 = [316.8, 8.9, -1139.2], W2: V3 = [313.7, 10.3, -1170.8], W3: V3 = [313.7, 29.4, -1170.8], W4: V3 = [314.4, 48.4, -1163.4], N1: V3 = [320.8, 47.8, -1170.9];
const E1: V3 = [353.1, 6.3, -1131.5], E2: V3 = [353, 50.1, -1139.1], E3: V3 = [352.7, 48, -1175.6], K: V3 = [328.7, 10.7, -1138.9];
const LEVELS = [6.19, 11.14, 16.09, 21.04, 25.99, 35.89, 40.84, 45.79], ROOF = 45.8, PORCH = 3.14, GROUND = 0.15;

const cut = (p: V3[], y: number, up: boolean): V3[] => { const o: V3[] = []; for (let i = 0; i < p.length; i++) { const a = p[i]!, b = p[(i + 1) % p.length]!, s = up ? a[1] >= y : a[1] <= y, t = up ? b[1] >= y : b[1] <= y; if (s) o.push(a); if (s !== t) o.push(v3.lerp(a, b, (y - a[1]) / (b[1] - a[1]))); } return o; };
const area = (p: V3[]): number => { let s = 0; for (let i = 1; i + 1 < p.length; i++) s += v3.len(v3.cross(v3.sub(p[i]!, p[0]!), v3.sub(p[i + 1]!, p[0]!))) / 2; return s; };

/** Folded pane of the shell, cut at the floors: rooms of the storey behind each strip. `side`: which front it belongs to. */
function shell(g: Geo, hi: boolean, side: 'S' | 'W' | 'E', p: V3[], out: V3): void {
  if (!hi) { g.use(side === 'E' ? PALE : FRIT); plate(g, p, out); return; } const o = { S: [317.6, -1126.9], W: [313.4, -1171], E: [353.3, -1127] }[side]!, u = { S: [1, 0], W: [0.0753, 0.9972], E: [0, -1] }[side]!;
  for (let j = 0; j < 8; j++) { const lo = j ? LEVELS[j]! : 0, q = cut(j < 7 ? cut(p, LEVELS[j + 1]!, false) : p, lo, true); if (q.length < 3 || area(q) < 0.02) continue; g.use(hall(`slc${side}${j}` as HallName)); plate(g, q, out, (c) => [(c[0] - o[0]!) * u[0]! + (c[2] - o[1]!) * u[1]!, c[1] - LEVELS[j]!]); }
}
/** Folded metal: a net of triangles with a low pyramid hanging from each one. */
function folds(g: Geo, hi: boolean, a: V3, b: V3, c: V3, out: V3, n: number): void {
  let m = v3.norm(v3.cross(v3.sub(b, a), v3.sub(c, a))); if (v3.dot(m, out) < 0) m = v3.scale(m, -1); if (!hi) { g.use(BLUE[1]!); plate(g, [a, b, c], out); return; }
  g.use(SEAM); plate(g, [a, b, c], out); const at = (i: number, j: number): V3 => v3.add(v3.lerp(v3.lerp(a, b, i / n), v3.lerp(c, b, i / n), i === n ? 0 : j / (n - i)), v3.scale(m, 0.02));
  for (let i = 0; i < n; i++) for (let j = 0; j < n - i; j++) for (const t of j < n - i - 1 ? [[at(i, j), at(i + 1, j), at(i, j + 1)], [at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)]] : [[at(i, j), at(i + 1, j), at(i, j + 1)]]) {
    const mid = v3.scale(v3.add(v3.add(t[0]!, t[1]!), t[2]!), 1 / 3), q = t.map((v) => v3.lerp(v, mid, 0.045)), top = v3.add(v3.add(v3.scale(q[0]!, 0.5), v3.add(v3.scale(q[1]!, 0.3), v3.scale(q[2]!, 0.2))), v3.scale(m, 0.24)), odd = t[0]![1] === at(i + 1, j)[1] && t[0]![0] === at(i + 1, j)[0] ? 1 : 0;
    for (let k = 0; k < 3; k++) { g.use(BLUE[[[0, 1, 2], [1, 2, 3]][odd]![k]!]!); plate(g, [q[k]!, q[(k + 1) % 3]!, top], v3.add(v3.sub(mid, q[(k + 2) % 3]!), v3.scale(m, 0.6))); }
  }
}

function glass(g: Geo, hi: boolean): void {
  const s: V3 = [0, 0, 1], w: V3 = [-1, 0, 0], e: V3 = [1, 0, 0]; shell(g, hi, 'S', [S2, S3, S4, S5, S6, S7, S8, S1], s); shell(g, hi, 'W', [W0, S2, W1], w); shell(g, hi, 'W', [W0, S1, S2], w); shell(g, hi, 'W', [W0, W1, W2], w); shell(g, hi, 'W', [W0, W2, W3], w); shell(g, hi, 'W', [W0, W3, W4], w); shell(g, hi, 'W', [W0, W4, S1], w);
  shell(g, hi, 'S', [S7, E2, S8], [0.6, 0.4, 0.7]); shell(g, hi, 'W', [N1, W3, W4], [-0.7, 0.3, -0.6]); shell(g, hi, 'E', [S5, S6, E1], [0.7, -0.2, 0.6]); const e0: V3 = [353.1, 6.3, -1164.4], e1: V3 = [352.7, 6.3, -1175.6]; shell(g, hi, 'E', [E1, S6, S7, E2, E3, e1, e0], e);
  // north: plain bays, lighter pattern
  for (const [a, b, y0, y1, y2] of [[327.9, 313.7, 7.4, 45.8, 29.4], [352.7, 327.9, 3.4, 48, 47.8]] as const) {
    const z = a > 340 ? -1175.6 : -1170.9, f = F(a, z, b, z); if (a < 340) { g.use(hi ? EDGE : PALE); plate(g, [[327.9, y0, z], [313.7, y0, z], W3, N1, [327.9, 47.8, z]], [0, 0, -1]); } else { g.use(hi ? EDGE : PALE); sheet(g, f, rect(0, y0, f.len, y1)); } if (!hi) continue; const n = Math.round(f.len / 1.5);
    for (let i = 0; i < n; i++) for (let v = LEVELS[0]! + 2.475; v < y1 - 0.6; v += 2.475) { const u0 = (f.len * i) / n + 0.03, u1 = (f.len * (i + 1)) / n - 0.03, roof = a > 340 ? y1 : Math.min(47.6, lerp(47.8, y2, Math.max(0, (u1 - 7.1) / 7.1))); if (v + 2.4 > roof) continue; g.use((i * 7 + Math.round(v) * 5) % 11 < 3 ? PALE : litGlass(((i * 37 + Math.round(v * 13)) % 97) / 97)); sheet(g, f, rect(u0, v + 0.04, u1, v + 2.435), [], 0.02); }
  }
  g.use(hi ? EDGE : PALE); sheet(g, F(327.9, -1175.6, 327.9, -1170.9), rect(0, 7.4, 4.7, 47.8)); if (!hi) return;
  // caps along the folds
  g.use(EDGE); for (const [a, b] of [[S1, S2], [S2, S3], [S3, S4], [S4, S5], [S5, S6], [S6, S7], [S7, S8], [S8, S1], [S2, W1], [W1, W2], [W0, S2], [W0, S1], [W0, W1], [W0, W2], [W0, W3], [W0, W4], [W2, W3], [W3, W4], [W4, S1], [W3, N1], [N1, W4], [S7, E2], [E2, S8], [E2, E3], [E1, S6], [E1, S5]] as [V3, V3][]) beam(g, P(...a), P(...b), 0.1, 0.1, [0, 1, 0], false);
}

/** Soffit from the raised corner down to Gould Street and on over the lobby. */
function soffit(g: Geo, hi: boolean): void {
  const down: V3 = [0, -1, 0], a: V3 = [342.6, 7.4, -1138.7], b: V3 = [329.8, 10.4, -1140.2], c: V3 = [329.4, 10.4, -1144.9], d: V3 = [317.6, 9.6, -1146.6], w: V3 = [316.9, 9, -1139.4];
  folds(g, hi, S2, S3, W1, [-0.84, -0.24, 0.49], 13); folds(g, hi, K, W1, S3, down, 10); folds(g, hi, K, S3, S4, down, 14); folds(g, hi, S4, a, K, down, 11); folds(g, hi, K, a, b, down, 10); folds(g, hi, K, b, c, down, 4); folds(g, hi, K, c, d, down, 9); folds(g, hi, K, d, w, down, 9);
  g.use(hi ? CAST : M.concrete); plate(g, [S4, S5, E1, [353.1, 6.3, -1164.4], [349.9, 6.3, -1164.4], [350.6, 6.3, -1132.3], [343.1, 6.3, -1132.3]].map(([x, , z]): V3 => [x!, 6.26, z!]), down); plate(g, [S4, [343.1, 6.26, -1132.3], a], down);
  // the shell reaches out over the roof of the shops; glass set back under its edge
  plate(g, [W1, W2, [315.25, 10.3, -1170.8], [317.6, 8.95, -1138.6]], down); g.use(hi ? GL.cool : PALE); plate(g, [[315.25, 7.42, -1170.8], [317.6, 7.42, -1138.6], [317.6, 8.95, -1138.6], [315.25, 10.3, -1170.8]], [-1, 0, 0]);
}

/** Front edge of the stairs and the edge of the porch, west to east; the ways up between two landings. */
const LOW: V2[] = [[315.3, -1130.1], [343.6, -1127]], TOP: V2[] = [[317.35, -1137.7], [342.9, -1134.4]], stairAt = (e: number, t: number): V2 => [lerp(lerp(LOW[0]![0], LOW[1]![0], e), lerp(TOP[0]![0], TOP[1]![0], e), t), lerp(lerp(LOW[0]![1], LOW[1]![1], e), lerp(TOP[0]![1], TOP[1]![1], e), t)];
const RUNS: [number, number][] = [...Array.from({ length: 9 }, (_, i): [number, number] => [(0.4 * i) / 9, i + 1]), ...Array.from({ length: 9 }, (_, i): [number, number] => [0.6 + (0.4 * i) / 9, i + 10])], RISE = (PORCH - GROUND) / 18;

function stairs(g: Geo, hi: boolean): void {
  const steps: [number, number, number][] = hi ? RUNS.map(([t, k], i) => [t, i + 1 < RUNS.length ? RUNS[i + 1]![0] : 1.02, GROUND + RISE * k]) : [[0, 0.3, 0.9], [0.3, 0.7, 1.64], [0.7, 1.02, 2.6]]; g.use(hi ? STONE : M.concrete); let was = 0.05;
  for (const [t, next, y] of steps) { const a = stairAt(0, t), b = stairAt(1, t), c = stairAt(1, next), d = stairAt(0, next); g.quad(P(a[0], was, a[1]), P(b[0], was, b[1]), P(b[0], y, b[1]), P(a[0], y, a[1])); g.quad(P(a[0], y, a[1]), P(b[0], y, b[1]), P(c[0], y, c[1]), P(d[0], y, d[1])); g.quad(P(b[0], 0.05, b[1]), P(c[0], 0.05, c[1]), P(c[0], y, c[1]), P(b[0], y, b[1])); was = y; }
  const e = stairAt(1, 1), w = stairAt(0, 1); if (!hi) g.quad(P(w[0], was, w[1]), P(e[0], was, e[1]), P(e[0], PORCH, e[1]), P(w[0], PORCH, w[1])); g.cap(R(w[0], w[1], e[0], e[1], 342.5, -1138.7, 329.8, -1140.2, 329.4, -1144.9, 317.6, -1146.6), PORCH); sheet(g, F(e[0], e[1], 342.5, -1138.7), rect(0, 0.05, 4.33, PORCH)); if (!hi) return;
  // band of small knobs before the way down, rails, benches of concrete along the east side
  g.use(L.panelGrey); const k0 = stairAt(0.03, 1.03), k1 = stairAt(0.97, 1.03), k2 = stairAt(0.97, 1.11), k3 = stairAt(0.03, 1.11), up = PORCH + 0.006; g.quad(P(k0[0], up, k0[1]), P(k1[0], up, k1[1]), P(k2[0], up, k2[1]), P(k3[0], up, k3[1]));
  for (const e0 of [0.045, 0.24, 0.42, 0.78, 0.955]) for (const [t0, t1, y0, y1] of [[0, 0.4, GROUND, GROUND + RISE * 9], [0.6, 1, GROUND + RISE * 9, PORCH]] as const) { const a = stairAt(e0, t0), b = stairAt(e0, t1); rail(g, [P(a[0], y0 + RISE, a[1]), P(b[0], y1, b[1])], 0.92, { every: 1.4, r: 0.02, bars: 0, metal: STEEL }); }
  g.use(STONE); for (const [t, y] of [[0.47, GROUND + RISE * 9], [1.2, PORCH], [1.42, PORCH]] as const) { const a = stairAt(0.62, t), b = stairAt(0.94, t); beam(g, P(a[0], y + 0.24, a[1]), P(b[0], y + 0.24, b[1]), 0.62, 0.48); }
}

/** Glass and doors behind the porch, the portal with the name, the way in from Gould Street, columns. */
function lobby(g: Geo, hi: boolean): void {
  const door = F(317.6, -1146.6, 329.4, -1144.9), side = F(329.4, -1144.9, 329.8, -1140.2), front = F(329.8, -1140.2, 342.5, -1138.7), flank = F(342.5, -1138.7, 343.1, -1132.4), gould = F(343.1, -1132.4, 350.6, -1132.4), pass = F(350.6, -1132.4, 350, -1164.4);
  const pane = (f: Face, h: HallName, y0: number, a: number, b: number): void => { g.use(hi ? hall(h) : GL.cool); const o: V2[] = [[0, y0], [f.len, y0], [f.len, b], [0, a]]; sheet(g, f, o, [], 0, [0, hi ? -(h === 'slcFlank' || h === 'slcGould' ? GROUND : PORCH) : 0]); };
  pane(side, 'slcSide', PORCH, 10.4, 10.4); pane(front, 'slcLobby', PORCH, 10.4, 7.4); pane(flank, 'slcFlank', GROUND, 7.4, 6.26); pane(gould, 'slcGould', GROUND, 6.26, 6.26); pane(door, 'slcDoors', PORCH, 6.2, 6.2); g.use(TINT); sheet(g, door, [[0, 6.2], [door.len, 6.2], [door.len, 10.4], [0, 9.6]]);
  g.use(CAST); sheet(g, pass, rect(0, 0.05, pass.len, 6.26)); g.use(STEEL); slab(g, door, 0.1, 6.05, door.len + 0.2, 7.05, 0, 0.75); if (hi) { slab(g, door, 0.1, PORCH, 0.42, 6.05, 0, 0.75, 'tb'); slab(g, door, door.len - 0.12, PORCH, door.len + 0.2, 6.05, 0, 0.75, 'tb'); }
  // leaning columns: foot and head (west edge, south edge), width, depth
  g.use(CAST); for (const [x0, z0, x1, z1, y0, y1, w, d] of [[328.7, -1129.9, 324, -1130.5, 0.2, 13.35, 1.75, 0.8], [329.6, -1129.9, 331.7, -1129.9, 0.2, 11.1, 0.88, 0.8], [318.5, -1146.2, 319.1, -1141.7, 0.2, 9.8, 0.85, 0.7], [343.2, -1130.1, 343.1, -1131.1, 0.05, 6.3, 0.72, 0.8], [347.1, -1130, 348.5, -1130.8, 0.05, 6.3, 0.75, 0.8]] as const) {
    const q = (x: number, y: number, z: number): V3[] => [[x, y, z + d], [x + w, y, z + d], [x + w, y, z], [x, y, z]].map(([a, b, c]) => P(a!, b!, c!)), a = q(x0, y0, z0), b = q(x1, y1, z1); for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; g.quad(a[i]!, a[j]!, b[j]!, b[i]!); }
  }
  if (!hi) return; g.use(TUBE); slab(g, door, 0.5, 6.03, door.len - 0.3, 6.05, 0.3, 0.36); text(g, door, 'SHELDON & TRACY LEVY', 0.55, 6.62, 0.3, { weight: 0.13, face: INK, side: INK, depth: 0.05, d: 0.755 }); text(g, door, 'STUDENT LEARNING CENTRE', 0.55, 6.2, 0.3, { weight: 0.13, face: INK, side: INK, depth: 0.05, d: 0.755 });
  for (const u of [2.2, 6.3]) leaves(g, door.sub(0, door.len, PORCH + 0.01, 0.02), u, u + 3.6, 2.5, 4, EDGE, STEEL); leaves(g, gould.sub(0, gould.len, 0.16, 0.02), 1.9, 5.6, 2.5, 4, EDGE, STEEL);
  g.use(EDGE); for (const [f, y0, a, b] of [[front, PORCH, 10.35, 7.4], [flank, GROUND, 7.35, 6.2], [gould, GROUND, 6.26, 6.26], [side, PORCH, 10.35, 10.35]] as const) { const n = Math.max(2, Math.round(f.len / 1.55)); for (let i = 0; i <= n; i++) { const u = lerp(0.04, f.len - 0.04, i / n); if (f === gould && u > 1.95 && u < 5.5) continue; slab(g, f, u - 0.035, y0, u + 0.035, lerp(a, b, i / n), 0, 0.09, 'tb'); } slab(g, f, 0, y0 + 2.62, f.len, y0 + 2.7, 0, 0.1, 'lr'); slab(g, f, 0, y0, f.len, y0 + 0.12, 0, 0.09, 'lrb'); }
  for (let i = 0; i <= 8; i++) slab(g, door, lerp(0.05, door.len - 0.05, i / 8) - 0.03, 7.05, lerp(0.05, door.len - 0.05, i / 8) + 0.03, lerp(9.6, 10.35, i / 8), 0, 0.08, 'tb');
}

/** Shops along Yonge Street, with the planted wedge that comes down to the corner. */
function yonge(g: Geo, hi: boolean): void {
  const x = 314.12, f = F(x, -1175.4, x, -1137.8), y = 7.42, tip: V3 = [314.2, 0.15, -1129.4], in_: V3 = [315.2, 0.15, -1130.1], a: V3 = [x, y, -1137.8], b: V3 = [317.55, y, -1138.6];
  g.use(hi ? hall('slcShops') : GL.lobby); sheet(g, f, rect(0, 0.45, f.len, 3.4), [], 0, [0, -GROUND]); g.use(hi ? hall('slcOver') : GL.warm); sheet(g, f, rect(0, 3.85, f.len, 6.9), [], 0, [0, -3.75]); g.use(CAST); slab(g, f, 0, 0.05, f.len, 0.45, -0.1, 0.03, 'lrb'); slab(g, f, 0, 3.4, f.len, 3.85, -0.1, 0.1, 'lr'); slab(g, f, 0, 6.9, f.len, y, -0.1, 0.12, 'lr');
  // west face of the wedge, its planted roof, the planted wall over the stairs
  g.use(hi ? hall('slcShops') : GL.lobby); plate(g, [[x, 0.05, -1137.8], [x, 0.05, -1129.4], tip, a], [-1, 0, 0], (q) => [q[2] + 1175.4, q[1] - GROUND]); g.use(CAST); beam(g, P(x, 0.1, -1129.3), P(x, y - 0.1, -1137.8), 0.3, 0.42);
  g.use(GREEN[1]!); plate(g, [a, tip, in_, b], [0, 1, 0.7], (q) => [q[0], q[2]]); plate(g, [[x, 7.45, -1137.8], [317.55, 7.45, -1138.6], [317.6, 7.45, -1146.6], [315.25, 7.45, -1170.8], [x, 7.45, -1170.8]], [0, 1, 0], (q) => [q[0], q[2]]); const foot: V3 = [317.35, PORCH, -1137.7], wall: V3[] = [[in_[0], 0.05, in_[2]], [foot[0], 0.05, foot[2]], [317.6, 0.05, -1138.6], b, in_]; g.use(hi ? SEAM : GREEN[0]!); plate(g, wall, [1, 0, -0.3]);
  g.use(CAST); sheet(g, F(317.6, -1146.6, 317.5, -1138.6).back(), rect(0, PORCH, 8, 7.4)); sheet(g, F(327.9, -1175.6, x, -1175.6), rect(0, 0.05, 13.78, y)); sheet(g, F(327.9, -1175.6, 327.9, -1176), rect(0, 0.05, 0.4, y)); g.cap(R(x, -1175.6, x, -1170.8, 327.9, -1170.8, 327.9, -1175.6), y); sheet(g, F(352.7, -1175.6, 327.9, -1175.6), rect(0, 0.05, 24.8, 3.4)); sheet(g, F(350, -1164.4, 352.7, -1164.4), rect(0, 0.05, 2.7, 6.26)); sheet(g, F(352.7, -1164.4, 352.7, -1175.6), rect(0, 0.05, 11.2, 6.3)); if (!hi) return;
  const rnd = rng(341), up: V3 = v3.norm(v3.cross(v3.sub(b, in_), [0, 1, 0])), n0: V3 = up[0] > 0 ? up : v3.scale(up, -1); // plants on the wall: tufts of a few leaves, green and russet in patches
  for (let i = 0; i < 1500; i++) {
    const t = rnd(), q = v3.lerp(in_, [317.55, 0.15, -1138.6], t), h = 0.2 + rnd() * 7.1, stair = Math.max(0.35, (t - 0.02) * 3.35 + 0.3); if (h < stair || h > t * 7.25 - 0.08) continue; const patch = Math.sin(t * 9 + h * 0.7) + Math.sin(h * 1.9 - t * 4) + rnd() * 1.6; g.use(GREEN[patch > 1.7 ? 2 : patch > 0.6 ? 1 : 0]!);
    const a0 = rnd() * 6.283, w = 0.07 + rnd() * 0.07, l = 0.2 + rnd() * 0.24, side = v3.norm(v3.sub([317.55, 0, -1138.6], [in_[0], 0, in_[2]])), dir = v3.add(v3.scale(side, Math.cos(a0)), [0, Math.sin(a0) * 0.8 - 0.3, 0]), wide = v3.add(v3.scale(side, -Math.sin(a0)), [0, Math.cos(a0), 0]), foot0: V3 = v3.add([q[0], h, q[2]], v3.scale(n0, 0.015)), tipL = v3.add(v3.add(foot0, v3.scale(dir, l)), v3.scale(n0, 0.1 + rnd() * 0.12)), mid = v3.add(v3.add(foot0, v3.scale(dir, l * 0.5)), v3.scale(n0, 0.12)); g.quad2(P(...foot0), P(...v3.add(mid, v3.scale(wide, w))), P(...tipL), P(...v3.sub(mid, v3.scale(wide, w))));
  }
  g.use(EDGE); const n = 25; for (let i = 0; i <= n; i++) { const u = lerp(0.05, f.len - 0.05, i / n); slab(g, f, u - 0.035, 0.45, u + 0.035, 3.4, 0, 0.08, 'tb'); slab(g, f, u - 0.03, 3.85, u + 0.03, 6.9, 0, 0.07, 'tb'); } for (const u of [6, 19, 31]) { leaves(g, f.sub(0, f.len, 0.16, 0.035), u - 0.95, u + 0.95, 2.35, 2, EDGE, STEEL); }
  for (const u of [12.4, 25]) { g.use(CAST); slab(g, f, u - 0.25, 0.05, u + 0.25, 6.9, 0, 0.14, 'tb'); }
}

/** Roof with its house for the machines, and the bridge to the library. */
function top(g: Geo, hi: boolean): void {
  g.use(M.concrete); g.cap(R(314.8, -1161.2, 318.3, -1130.9, 343.4, -1131, 352.8, -1139, 352.7, -1175.5, 327.9, -1175.5, 327.9, -1170.8, 320.5, -1170.8), ROOF); g.use(L.panelGrey); g.extrude(R(328.2, -1175.3, 328.2, -1150.2, 338.5, -1140.8, 351.5, -1140.8, 351.5, -1175.3), ROOF, 51.8, { top: true, bottom: false }); if (hi) { g.use(EDGE); for (const f of [F(328.2, -1150.2, 338.5, -1140.8), F(338.5, -1140.8, 351.5, -1140.8), F(328.2, -1175.3, 328.2, -1150.2), F(351.5, -1140.8, 351.5, -1175.3)]) for (let v = 46.6; v < 51.3; v += 0.42) g.quad(f.p(0.3, v, 0.012), f.p(f.len - 0.3, v, 0.012), f.p(f.len - 0.3, v + 0.17, 0.012), f.p(0.3, v + 0.17, 0.012)); }
  // inside of the parapet
  g.use(EDGE); for (const [a, b] of [[S1, S8], [W4, S1], [N1, W4], [E2, E3], [S8, E2]] as [V3, V3][]) { const c = 1.05; g.quad(P(b[0] / c + 334 * (1 - 1 / c), ROOF, b[2] / c - 1150 * (1 - 1 / c)), P(a[0] / c + 334 * (1 - 1 / c), ROOF, a[2] / c - 1150 * (1 - 1 / c)), P(a[0], a[1], a[2]), P(b[0], b[1], b[2])); }
  const br = [F(353, -1141.9, 360.3, -1145.3), F(360.3, -1164.4, 352.7, -1164.4)]; for (const f of br) { g.use(EDGE); sheet(g, f, rect(0, 6.5, f.len, 16.4)); const n = 5; for (let i = 0; i < n; i++) for (const [v0, v1] of [[7.1, 10.9], [11.5, 15.9]] as const) { g.use(i % 2 ? GL.cool : GL.warm); sheet(g, f, rect((f.len * i) / n + 0.05, v0, (f.len * (i + 1)) / n - 0.05, v1), [], 0.02); } }
  const br0 = R(353, -1164.4, 353, -1141.9, 360.3, -1145.3, 360.3, -1164.4); g.use(EDGE); sheet(g, F(360.3, -1145.3, 360.3, -1164.4), rect(0, 6.5, 19.1, 16.4)); g.use(CAST); g.cap(br0, 6.5, false); g.use(M.concrete); g.cap(br0, 16.4);
}

function build(hi: boolean): Geo { const g = new Geo(); glass(g, hi); soffit(g, hi); stairs(g, hi); lobby(g, hi); yonge(g, hi); top(g, hi); return clean(g); }

export const tmuLearningCentre: LandmarkDef = {
  id: 'tmu-slc', name: 'Student Learning Centre', blurb: 'Eight floors of places to study at Toronto Metropolitan University, opened in 2015 where a famous record store once stood. Its white-patterned glass is lifted off the corner, over wide stairs and a ceiling of folded blue metal.', x: OX, z: OZ, yaw: 0,
  clear: ([[325, -1153], [316, -1148], [321, -1173.5], [315.5, -1138], [356.5, -1153.5], [340.5, -1157]] as const).map(([x, z]) => [x - 2.5, z - 2.5, x - 2.5, z + 2.5, x + 2.5, z + 2.5, x + 2.5, z - 2.5]), view: lookFrom(298, -1104, 330, -1140),
  build() {
    const lights: PropLight[] = ([[320.5, 8.6, -1141.5], [326.5, 9.6, -1141.5], [334, 9.2, -1137.6], [340, 6.8, -1135.4], [347, 5.9, -1129.6]] as const).map(([x, y, z]) => ({ pos: P(x, y, z), color: [1, 0.94, 0.84], intensity: 34, range: 12, dir: [0, -1, 0], cone: 1.45 }));
    for (const [x, z] of [[322.5, -1133.5], [332, -1132.6], [339, -1131.6]] as const) lights.push({ pos: P(x, 2.3, z), color: [0.86, 0.93, 1], intensity: 95, range: 18, dir: [0, 1, 0], cone: 1.25 });
    return { geo: build(true), far: build(false), lights, solid: [[314, -1175.6, 314, -1129.3, 315.3, -1130.1, 317.6, -1138.6, 317.6, -1146.6, 329.4, -1144.9, 329.8, -1140.2, 342.5, -1138.7, 343.1, -1132.4, 350.6, -1132.4, 350, -1164.4, 352.7, -1164.4, 352.7, -1175.6]] };
  },
};
