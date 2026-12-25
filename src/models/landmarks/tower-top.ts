/**
 * Inside the CN Tower: the cabin of the lift, the shaft it runs in and the main observation level. None of it is seen from outside, so it is built when somebody comes to the doors at the
 * foot (app/tower.ts), and drawn only for whoever is in there. Coordinates less the axis of the tower; heights of the cabin count from its floor, all others from the ground at the foot.
 * The plan is in shared/cn-deck.ts.
 */
import { Geo, v3, type V2, type V3 } from '../../core/geo.ts';
import { defineMaterial } from '../../core/materials.ts';
import { BACK, BENCHES, CABS, CEIL, COLUMNS, CORE, COUNTER, DECK, DOOR_H, FRONT, FULL, GATE, EDGE, GATES_OUT, GLASS_HIGH, GLASS_LOW, HALF, HEAD, LOW, LOW_CEIL, NOTCH, OUT, OUTER_RAIL, PANE_LOW, PANE_TOP, PAVE, RAIL, RIGHT, ROOF, ROOM, ROOMS, SCOPES, SCOPE_R, SILL, SILL_R, STAIRS, WELL, WINDOW, WALL_FOOT, WALL_TOP, fullGlass } from '../../shared/cn-deck.ts';
import { D2R, Face, beam, rect, sheet, slab } from './kit.ts';
import { Drum, letters, lettersWidth } from './letters.ts';
import { Emit, M } from './mats.ts';

const def = (n: string, o: Parameters<typeof defineMaterial>[1]) => defineMaterial(`lm.cd.${n}`, { noSnow: true, ...o });
const STONE = def('stone', { color: [0.46, 0.45, 0.43], rough: 0.4, tex: 'granite' }), BORDER = def('border', { color: [0.13, 0.13, 0.14], rough: 0.42, tex: 'granite' }), CARPET = def('carpet', { color: [0.12, 0.13, 0.155], rough: 0.96, tex: 'concrete', texSize: 0.7 }), CARPET_RED = def('carpet.red', { color: [0.3, 0.05, 0.055], rough: 0.96, tex: 'concrete', texSize: 0.7 });
const WALL = def('wall', { color: [0.76, 0.755, 0.735], rough: 0.8, tex: 'plaster' }), PANEL = def('panel', { color: [0.74, 0.735, 0.71], rough: 0.66 }), DARK = def('dark', { color: [0.06, 0.063, 0.07], rough: 0.7 }), SOFFIT = def('soffit', { color: [0.42, 0.425, 0.43], rough: 0.85 }), BAND = def('band', { color: [0.17, 0.175, 0.185], rough: 0.8 }), WOOD = def('wood', { color: [0.5, 0.345, 0.215], rough: 0.66, tex: 'wood_planks' }), CEILING = def('ceiling', { color: [0.7, 0.705, 0.7], rough: 0.85 }), SEAM = def('seam', { color: [0.3, 0.3, 0.3], rough: 0.85 });
const FRAME = def('frame', { color: [0.36, 0.365, 0.37], rough: 0.64, metal: 0.3 }), POST = def('post', { color: [0.74, 0.745, 0.745], rough: 0.65 }), PORTAL = def('portal', { color: [0.1, 0.1, 0.108], rough: 0.64 }), STEEL = def('steel', { color: [0.62, 0.63, 0.64], rough: 0.36, metal: 1, tex: 'metal_brushed' }), SATIN = def('satin', { color: [0.55, 0.56, 0.57], rough: 0.63, metal: 0.55, tex: 'metal_brushed' }), INK = def('ink', { color: [0.018, 0.018, 0.02], rough: 0.65 }), PALE = def('pale', { color: [0.85, 0.85, 0.83], rough: 0.65 }), PAVER = def('paver', { color: [0.6, 0.595, 0.58], rough: 0.9, tex: 'concrete' }), KERB = def('kerb', { color: [0.6, 0.57, 0.52], rough: 0.9, tex: 'concrete' }), WIRE = def('wire', { color: [0.66, 0.67, 0.68], rough: 0.65 }), RED = def('red', { color: [0.6, 0.045, 0.055], rough: 0.65 });
/** Lamps burn all day in here; at night they are turned down, for the sake of the view. */
const LAMP = def('lamp', { color: [0.9, 0.89, 0.86], rough: 0.5, emissive: [1, 0.93, 0.82], emit: 5.5, channel: Emit.Always }), GLOW = def('glow', { color: [0.8, 0.79, 0.75], rough: 0.6, emissive: [1, 0.9, 0.76], emit: 1.1, channel: Emit.Always }), LETTER = def('letter', { color: [0.9, 0.9, 0.88], rough: 0.6, emissive: [1, 0.98, 0.95], emit: 0.7, channel: Emit.Always });
/** The cabin and the doors: planks, sheets of dull steel, bossed leaves, tiles, and the panes in the floor as long as they are milky. */
const EDGE_STEEL = def('edge', { color: [0.55, 0.56, 0.57], rough: 0.58, metal: 0.75, tex: 'metal_brushed' }), PLANKS = def('planks', { color: [0.27, 0.15, 0.095], rough: 0.55, tex: 'wood_planks' }), SHEET = def('sheet', { color: [0.47, 0.475, 0.48], rough: 0.5, metal: 0.55, tex: 'metal_brushed' }), SHEET_LOW = def('sheet.low', { color: [0.2, 0.2, 0.205], rough: 0.55, metal: 0.45, tex: 'metal_brushed' }), LEAF = def('leaf', { color: [0.58, 0.59, 0.6], rough: 0.42, metal: 0.85, tex: 'metal_brushed' }), TILE = def('tile', { color: [0.075, 0.08, 0.09], rough: 0.3 }), MILK = def('milk', { color: [0.8, 0.82, 0.82], rough: 0.5 });
const DIGIT = def('digit', { color: [0.2, 0.03, 0.01], rough: 0.5, emissive: [1, 0.2, 0.06], emit: 6, channel: Emit.Always });
const SHAFT = def('shaft', { color: [0.42, 0.4, 0.37], rough: 0.92, tex: 'concrete_wall' }), RAILS = def('rails', { color: [0.36, 0.37, 0.38], rough: 0.64, metal: 0.7 }), BAR = def('bar', { color: [0.7, 0.71, 0.7], rough: 0.65, emissive: [1, 1, 1], emit: 0.35, channel: Emit.Night });

/** A flat piece through its corners that faces `to`; its picture lies on the ground plan, or runs along the wall. */
function face(g: Geo, p: V3[], to: V3): void {
  const n = v3.norm(v3.cross(v3.sub(p[1]!, p[0]!), v3.sub(p[2]!, p[0]!))), l = v3.dot(n, to) < 0 ? p.slice().reverse() : p, m = v3.dot(n, to) < 0 ? v3.scale(n, -1) : n, flat = Math.abs(m[1]) > 0.7, i = g.vertexCount;
  for (const q of l) g.v(q, m, flat ? q[0] : q[0] * -m[2] + q[2] * m[0], flat ? q[2] : q[1]); for (let k = 2; k < l.length; k++) g.tri(i, i + k - 1, i + k);
}
/** Out through the doors, to the right, up. */
const at = (R: number, T: number, y: number): V3 => [OUT[0] * R + RIGHT[0] * T, y, OUT[1] * R + RIGHT[1] * T], OUTW: V3 = [OUT[0], 0, OUT[1]], INW = v3.scale(OUTW, -1), SIDE: V3 = [RIGHT[0], 0, RIGHT[1]], LEFT = v3.scale(SIDE, -1), UP: V3 = [0, 1, 0], DOWN: V3 = [0, -1, 0];
/** A wall across the way out at `R`, u from left to right for somebody who comes from outside, looking out or in. */
const across = (R: number, w: number, y = 0): Face => { const a = at(R, -w, y), b = at(R, w, y); return Face.from(a[0], a[2], b[0], b[2], y); };
const pol = (r: number, a: number, y: number): V3 => [Math.cos(a * D2R) * r, y, Math.sin(a * D2R) * r];
/** Box along the way out: R, T, y from … to. */
function block(g: Geo, r0: number, r1: number, t0: number, t1: number, y0: number, y1: number, skip = ''): void {
  if (!skip.includes('R')) face(g, [at(r1, t0, y0), at(r1, t1, y0), at(r1, t1, y1), at(r1, t0, y1)], OUTW); if (!skip.includes('r')) face(g, [at(r0, t0, y0), at(r0, t1, y0), at(r0, t1, y1), at(r0, t0, y1)], INW);
  if (!skip.includes('T')) face(g, [at(r0, t1, y0), at(r1, t1, y0), at(r1, t1, y1), at(r0, t1, y1)], SIDE); if (!skip.includes('t')) face(g, [at(r0, t0, y0), at(r1, t0, y0), at(r1, t0, y1), at(r0, t0, y1)], LEFT);
  if (!skip.includes('Y')) face(g, [at(r0, t0, y1), at(r1, t0, y1), at(r1, t1, y1), at(r0, t1, y1)], UP); if (!skip.includes('y')) face(g, [at(r0, t0, y0), at(r1, t0, y0), at(r1, t1, y0), at(r0, t1, y0)], DOWN);
}

/** The two panes in the floor, one behind the other: between which distances from the axis, half their width. */
const LOOK = { rows: [[5.76, 6.1], [6.2, 6.54]], t: 0.41 } as const;
/** What one stands in: walls of steel, two panes in a floor of planks, glass to the front with the doors in it (`cabinLeaf`) and round the corners, the height above them. Its middle is at T = 0. */
export function cabin(): Geo {
  const g = new Geo(), W = HALF, B = BACK, F = FRONT, S = F - 0.38, E = 0.012, t = LOOK.t, [[r0, r1], [r2, r3]] = LOOK.rows, b0 = r0 - 0.1, b1 = r3 + 0.1, T = t + 0.1, lie = (a: number, b: number, c: number, d: number, y: number): void => face(g, [at(a, c, y), at(b, c, y), at(b, d, y), at(a, d, y)], UP);
  // planks round the frame of the panes; the frame, broad and screwed down; the beam that carries the floor between them
  g.use(PLANKS); lie(B, b0, -W, W, E); lie(b1, F - 0.05, -W, W, E); lie(b0, b1, -W, -T, E); lie(b0, b1, T, W, E);
  g.use(STEEL); lie(b0, r0, -T, T, E + 0.004); lie(r1, r2, -T, T, E + 0.004); lie(r3, b1, -T, T, E + 0.004); for (const s of [-1, 1]) { lie(b0, b1, s < 0 ? -T : t, s < 0 ? -t : T, E + 0.0045); } for (const [a, to] of [[b0, INW], [b1, OUTW]] as const) face(g, [at(a, -T, 0), at(a, T, 0), at(a, T, E + 0.004), at(a, -T, E + 0.004)], to); for (const s of [-1, 1]) face(g, [at(b0, s * T, 0), at(b1, s * T, 0), at(b1, s * T, E + 0.004), at(b0, s * T, E + 0.004)], s < 0 ? LEFT : SIDE);
  g.use(SATIN); for (const [a, b] of LOOK.rows) { face(g, [at(a, -t, E), at(a, t, E), at(a, t, -0.16), at(a, -t, -0.16)], OUTW); face(g, [at(b, -t, E), at(b, t, E), at(b, t, -0.16), at(b, -t, -0.16)], INW); for (const s of [-1, 1]) face(g, [at(a, t * s, E), at(b, t * s, E), at(b, t * s, -0.16), at(a, t * s, -0.16)], s < 0 ? SIDE : LEFT); }
  g.use(SEAM); for (const [a, b, n] of [[b0 + 0.05, b0 + 0.05, 6], [b1 - 0.05, b1 - 0.05, 6]] as const) for (let i = 0; i < n; i++) g.disc(at((a + b) / 2, -T + 0.05 + (i * (2 * T - 0.1)) / (n - 1), E + 0.006), UP, 0.009, 8); for (const s of [-1, 1]) for (let i = 1; i < 5; i++) g.disc(at(b0 + 0.05 + (i * (b1 - b0 - 0.1)) / 5, s * (T - 0.05), E + 0.0065), UP, 0.009, 8);
  // walls of brushed steel as far as the glass round the corner: a skirting, a darker half up to the handrail, joints between the sheets
  const run = (a: V3, b: V3): Face => Face.from(a[0], a[2], b[0], b[2]), back = across(B, W), left = run(at(S - 0.05, -W, 0), at(B, -W, 0)), right = run(at(B, W, 0), at(S - 0.05, W, 0));
  for (const f of [back, left, right]) {
    const L = f.len; g.use(SHEET_LOW); g.quad(f.p(0, 0.12), f.p(L, 0.12), f.p(L, 0.86), f.p(0, 0.86), [[0, 0.12], [L, 0.12], [L, 0.86], [0, 0.86]]); g.use(SHEET); g.quad(f.p(0, 0.86), f.p(L, 0.86), f.p(L, ROOF), f.p(0, ROOF), [[0, 0.86], [L, 0.86], [L, ROOF], [0, ROOF]]); g.use(STEEL); slab(g, f, 0, 0, L, 0.12, 0, 0.012, 'lrb'); slab(g, f, 0, 0.84, L, 0.88, 0, 0.012, 'lr');
    g.use(SEAM); g.quad(f.p(L / 2 - 0.004, 0.88, 0.003), f.p(L / 2 + 0.004, 0.88, 0.003), f.p(L / 2 + 0.004, ROOF, 0.003), f.p(L / 2 - 0.004, ROOF, 0.003));
    g.use(STEEL); g.tube([f.p(0.1, 0.97, 0.06), f.p(L - 0.08, 0.97, 0.06)], 0.019, 10); for (let i = 0; i < 3; i++) { const u = 0.16 + ((L - 0.32) * i) / 2; g.cylinder(f.p(u, 0.97, 0), f.p(u, 0.97, 0.06), 0.009, 0.009, 6, false); }
  }
  // ceiling with two fields of light
  g.use(CEILING); face(g, [at(B, -W, ROOF), at(F + 0.02, -W, ROOF), at(F + 0.02, W, ROOF), at(B, W, ROOF)], DOWN); g.use(LAMP); for (const s of [-1, 1]) face(g, [at(B + 0.3, s * 0.45 - 0.14, ROOF - 0.006), at(F - 0.45, s * 0.45 - 0.14, ROOF - 0.006), at(F - 0.45, s * 0.45 + 0.14, ROOF - 0.006), at(B + 0.3, s * 0.45 + 0.14, ROOF - 0.006)], DOWN);
  // the front: corner posts, another where the wall ends, a rail across the glass between them, the frame of the doors, the sill with its two grooves, a head with the display
  g.use(STEEL); for (const s of [-1, 1]) {
    block(g, F - 0.05, F + 0.02, s < 0 ? -W - 0.04 : W - 0.03, s < 0 ? -W + 0.03 : W + 0.04, 0, ROOF); block(g, S - 0.05, S, s < 0 ? -W - 0.04 : W - 0.012, s < 0 ? -W + 0.012 : W + 0.04, 0, ROOF); block(g, F - 0.04, F + 0.02, s * GATE + (s < 0 ? -0.05 : 0), s * GATE + (s < 0 ? 0 : 0.05), 0, DOOR_H);
    block(g, S, F - 0.05, s < 0 ? -W - 0.04 : W - 0.012, s < 0 ? -W + 0.012 : W + 0.04, 0, 0.1); g.tube([at(S - 0.02, s * (W - 0.045), 0.97), at(F - 0.03, s * (W - 0.045), 0.97)], 0.016, 8);
  }
  block(g, F - 0.05, F + 0.11, -W, W, 0, E + 0.004, 'y'); g.use(DARK); for (const r of [F + 0.018, F + 0.062]) lie(r, r + 0.02, -W, W, E + 0.0055);
  g.use(FRAME); block(g, F - 0.09, F + 0.02, -W - 0.04, W + 0.04, DOOR_H, ROOF, 'Y'); g.use(INK); const head = across(F - 0.09, W).back(); slab(g, head, W - 0.24, DOOR_H + 0.03, W + 0.24, DOOR_H + 0.23, 0, 0.008);
  letters(g, head, 'sans', 'm', W + 0.13, DOOR_H + 0.07, 0.085, { d: 0.009, face: DIGIT });
  // the panel with the buttons, where the wall ends beside the right doorpost for somebody who looks out
  { const f = run(at(S - 0.07, -W, 0), at(S - 0.31, -W, 0)); g.use(FRAME); slab(g, f, 0.02, 0.98, 0.2, 1.5, 0, 0.014); g.use(DIGIT); for (const [i, t] of ['346', '342', 'G'].entries()) { const w = lettersWidth('sans', t, 0.026); letters(g, f, 'sans', t, 0.13 - w / 2, 1.33 - i * 0.12, 0.026, { d: 0.016, face: INK }); } g.use(PALE); for (let i = 0; i < 3; i++) g.disc(f.p(0.065, 1.343 - i * 0.12, 0.018), f.n, 0.018, 12); }
  { const o = { face: DARK, d: 0.004, center: true, tol: 0.01 }; letters(g, back, 'sans', '346 m', W, 1.62, 0.2, o); letters(g, back, 'sans', 'Main observation level', W, 1.48, 0.052, o); }
  return g;
}
/** The panes in the floor while nobody is to look through them yet: milky at both ends of the ride. (At the foot the pavement lies right under the floor.) */
export function frost(): Geo { const g = new Geo(), t = LOOK.t; g.use(MILK); for (const [a, b] of LOOK.rows) face(g, [at(a, -t, 0.008), at(b, -t, 0.008), at(b, t, 0.008), at(a, t, 0.008)], UP); return g; }
/** One leaf of the cabin's doors, from u = 0 (where they meet) to its hinge side at +T: glass that nobody sees in a frame of steel, broad where the two meet. `s` = which of the two. */
export function cabinLeaf(s: 1 | -1): Geo {
  const g = new Geo(), F = FRONT + 0.03, w = GATE + 0.02, q = (a: number, b: number): [number, number] => (s > 0 ? [a, b] : [-b, -a]); g.use(EDGE_STEEL);
  for (const [a, b] of [[0.003, 0.1], [w - 0.03, w]] as const) block(g, F, F + 0.028, ...q(a, b), 0.02, DOOR_H); block(g, F, F + 0.028, ...q(0.1, w - 0.03), 0.02, 0.13); block(g, F, F + 0.028, ...q(0.1, w - 0.03), DOOR_H - 0.07, DOOR_H); g.use(INK); block(g, F + 0.002, F + 0.026, ...q(0, 0.003), 0.02, DOOR_H); return g;
}
/** The leaf at a floor, solid steel with rows of round bosses, as deep in the wall as SILL_R says. */
export function landingLeaf(s: 1 | -1, near = true): Geo {
  const g = new Geo(), w = GATE + 0.02, r = SILL_R; g.use(LEAF); block(g, r, r + 0.03, s > 0 ? 0.001 : -w, s > 0 ? w : -0.001, 0.005, DOOR_H + 0.03); if (!near) return g;
  for (let j = 0; j < 19; j++) for (let i = 0; i < 5; i++) { const T = s * (0.066 + i * 0.105), y = 0.12 + j * 0.112, k = 8, m = g.vertexCount; g.v(at(r + 0.0375, T, y), OUTW, T, y); for (let q = 0; q < k; q++) { const a = (q / k) * Math.PI * 2, c = Math.cos(a), e = Math.sin(a); g.v(at(r + 0.0302, T + c * 0.034, y + e * 0.034), v3.norm([OUTW[0] + (SIDE[0] * c) * 0.55, e * 0.55, OUTW[2] + (SIDE[2] * c) * 0.55]), T + c * 0.034, y + e * 0.034); } for (let q = 0; q < k; q++) g.tri(m, m + 1 + q, m + 1 + ((q + 1) % k)); }
  return g;
}
/** A stroke of a figure on the display, lying or standing. */
export function stroke(upright: boolean): Geo { const g = new Geo(), l = 0.0325, h = 0.0085; g.use(DIGIT); const p = (T: number, y: number) => at(0, T, y); face(g, upright ? [p(-h, -l), p(h, -l), p(h, l), p(-h, l)] : [p(-l, -h), p(l, -h), p(l, h), p(-l, h)], INW); return g; }
/** Where the strokes of three figures lie before the head of the cabin: middle (T, y) of each, from the left as read, and which figures light it. */
export const STROKES = ((): { T: number; y: number; upright: boolean; place: number; lit: number[] }[] => {
  const seg: [number, number, boolean, number[]][] = [[0, 2, false, [0, 2, 3, 5, 6, 7, 8, 9]], [0, 0, false, [2, 3, 4, 5, 6, 8, 9]], [0, -2, false, [0, 2, 3, 5, 6, 8, 9]], [-1, 1, true, [0, 4, 5, 6, 8, 9]], [1, 1, true, [0, 1, 2, 3, 4, 7, 8, 9]], [-1, -1, true, [0, 2, 6, 8]], [1, -1, true, [0, 1, 3, 4, 5, 6, 7, 8, 9]]];
  return [0, 1, 2].flatMap((place) => seg.map(([a, b, upright, lit]) => ({ T: 0.15 - place * 0.105 - a * 0.037, y: DOOR_H + 0.128 + b * 0.037, upright, place, lit }))).sort((a, b) => Number(a.upright) - Number(b.upright));
})();
export const STROKE_R = FRONT - 0.0995;

/** Where the shaft is closed, at the foot and under the pod: the wall with the doors as one sees it from the cabin, lamps that pass, the pit, the top. All the rest of it is part of the tower itself (tower-lifts.ts). */
export function shaft(): Geo {
  const g = new Geo(), H = WELL.half, R0 = WELL.back, R1 = 7, TOP = 349.6; g.use(SHAFT);
  { const a = 341.5; face(g, [at(R0, -H, a), at(R0, H, a), at(R0, H, TOP), at(R0, -H, TOP)], OUTW); for (const s of [-1, 1]) face(g, [at(R0, s * H, a), at(R1, s * H, a), at(R1, s * H, TOP), at(R0, s * H, TOP)], s < 0 ? SIDE : LEFT); }
  g.use(DARK); face(g, [at(R0, -H, -0.9), at(R1, -H, -0.9), at(R1, H, -0.9), at(R0, H, -0.9)], UP); face(g, [at(R0, -H, TOP), at(R1, -H, TOP), at(R1, H, TOP), at(R0, H, TOP)], DOWN);
  const inn = across(R1, H).back(), holes = (y: number): V2[][] => CABS.map((c) => rect(H - c - GATE, y - 0.02, H - c + GATE, y + DOOR_H)); g.use(SHAFT);
  sheet(g, inn, rect(0, -1, 2 * H, WELL.y0), holes(PAVE)); sheet(g, inn, rect(0, WELL.y1, 2 * H, TOP), holes(DECK)); face(g, [at(R1, -H, WELL.y0), at(7.2, -H, WELL.y0), at(7.2, H, WELL.y0), at(R1, H, WELL.y0)], UP); face(g, [at(R1, -H, WELL.y1), at(7.2, -H, WELL.y1), at(7.2, H, WELL.y1), at(R1, H, WELL.y1)], DOWN);
  g.use(LAMP); for (const y of [3.6, 6.2, 8.4, 329.5, 332.5, 335.5, 338.5, 341.5, 344.6]) for (const c of CABS) slab(g, inn, H - c - 0.42, y, H - c + 0.42, y + 0.07, 0, 0.03);
  g.use(RAILS); for (const [a, b] of [[341.5, TOP]] as const) { block(g, 5.7, 5.8, -0.05, 0.05, a, b, 'Yy'); for (const s of [-1, 1]) block(g, 5.735, 5.765, s < 0 ? -2.1 : 1.965, s < 0 ? -1.965 : 2.1, a, b, 'Yy'); }
  return g;
}
/** Doors in a wall as thick as this one: jambs and a lintel of steel that reach from its face back to the leaves, a sill of steel over the gap to the cabin. `f` looks out, its middle at u = `mid`. */
function portal(g: Geo, f: Face, mid: number, y: number, deep: number, call: number): void {
  for (const c of CABS) { const u = mid + c, h = y + DOOR_H; g.use(STEEL); slab(g, f, u - GATE - 0.1, y - 0.05, u - GATE, h + 0.1, -deep, 0.04); slab(g, f, u + GATE, y - 0.05, u + GATE + 0.1, h + 0.1, -deep, 0.04); slab(g, f, u - GATE, h, u + GATE, h + 0.1, -deep, 0.04, 'lr'); face(g, [f.p(u - GATE, y + 0.006, -deep - 0.07), f.p(u + GATE, y + 0.006, -deep - 0.07), f.p(u + GATE, y + 0.006, 0.02), f.p(u - GATE, y + 0.006, 0.02)], UP); g.use(DARK); for (const d of [0.02, -0.03]) face(g, [f.p(u - GATE, y + 0.008, -deep + d), f.p(u + GATE, y + 0.008, -deep + d), f.p(u + GATE, y + 0.008, -deep + d - 0.018), f.p(u - GATE, y + 0.008, -deep + d - 0.018)], UP); }
  // the plate beside the doors to call one, its lamp lit
  { const u = mid + call; g.use(STEEL); slab(g, f, u - 0.05, y + 0.98, u + 0.05, y + 1.3, 0, 0.02); g.use(DIGIT); g.disc(f.p(u, y + 1.22, 0.0215), f.n, 0.014, 12); g.use(INK); g.disc(f.p(u, y + 1.1, 0.0215), f.n, 0.02, 12); }
}

/** The same rooms in a few large pieces for the rays (they only know the coarse model of a landmark), or the light in there would be that of an open field. */
export function lightShell(g: Geo): void {
  const W = WELL.half, R0 = WELL.back; g.use(CARPET); field(g, 6.2, 13.9, 0, 360, DECK, true, 15); g.use(STONE); field(g, 13.9, 21.8, 0, 360, DECK, true, 7.5); g.use(CEILING); field(g, 6.2, 21.4, 0, 360, CEIL, false, 7.5); field(g, 6.4, WINDOW, 0, 360, LOW_CEIL, false, 15); g.use(CARPET); field(g, 6.4, WINDOW, 0, 360, LOW, true, 15); g.use(WALL); round(g, 21.4, HEAD, 21.4, CEIL, 0, 360, false, 7.5);
  for (let k = 0; k < 6; k++) { const m = NOTCH + k * 60, r = CORE / Math.cos(30 * D2R); face(g, [pol(r, m - 30, DECK), pol(r, m + 30, DECK), pol(r, m + 30, CEIL), pol(r, m - 30, CEIL)], pol(1, m, 0)); } g.use(WOOD); for (const q of ROOMS) { round(g, q.r1, DECK, q.r1, CEIL, q.a0, q.a1, true, 10); for (const [a, s] of [[q.a0, -1], [q.a1, 1]] as const) face(g, [pol(6.4, a, DECK), pol(q.r1, a, DECK), pol(q.r1, a, CEIL), pol(6.4, a, CEIL)], [-Math.sin(a * D2R) * s, 0, Math.cos(a * D2R) * s]); }
  g.use(SHAFT); for (let i = 0; i < 4; i++) { const a = -1 + i * 87.6, b = a + 87.6; face(g, [at(R0, -W, a), at(R0, W, a), at(R0, W, b), at(R0, -W, b)], OUTW); for (const s of [-1, 1]) face(g, [at(R0, s * W, a), at(WELL.pier, s * W, a), at(WELL.pier, s * W, b), at(R0, s * W, b)], s < 0 ? SIDE : LEFT); }
}

/** A field of a ring, level, seen from above or from below. */
function field(g: Geo, r0: number, r1: number, a0: number, a1: number, y: number, up: boolean, step = 4): void { const n = Math.max(1, Math.round((a1 - a0) / step)), to = up ? UP : DOWN; for (let i = 0; i < n; i++) { const a = a0 + ((a1 - a0) * i) / n, b = a0 + ((a1 - a0) * (i + 1)) / n; face(g, [pol(r0, a, y), pol(r1, a, y), pol(r1, b, y), pol(r0, b, y)], to); } }
/** A piece of a round wall between two heights, whose radius may change on the way up; `out`: it looks away from the axis. */
function round(g: Geo, r0: number, y0: number, r1: number, y1: number, a0: number, a1: number, out: boolean, step = 4): void { const n = Math.max(1, Math.round((a1 - a0) / step)); for (let i = 0; i < n; i++) { const a = a0 + ((a1 - a0) * i) / n, b = a0 + ((a1 - a0) * (i + 1)) / n, m = pol(out ? 1 : -1, (a + b) / 2, 0); face(g, [pol(r0, a, y0), pol(r0, b, y0), pol(r1, b, y1), pol(r1, a, y1)], m); } }
/** A post in a ring: from r0 to r1, `w` wide. */
function radial(g: Geo, r0: number, r1: number, a: number, w: number, y0: number, y1: number, lean = 0, skip = ''): void {
  const c = Math.cos(a * D2R), s = Math.sin(a * D2R), p = (r: number, e: number, y: number): V3 => [c * r - s * e, y, s * r + c * e], h = w / 2, io: V3 = [-c, 0, -s], q: V3 = [-s, 0, c];
  if (!skip.includes('i')) face(g, [p(r0, -h, y0), p(r0, h, y0), p(r0 + lean, h, y1), p(r0 + lean, -h, y1)], io); if (!skip.includes('o')) face(g, [p(r1, -h, y0), p(r1, h, y0), p(r1 + lean, h, y1), p(r1 + lean, -h, y1)], v3.scale(io, -1)); face(g, [p(r0, h, y0), p(r1, h, y0), p(r1 + lean, h, y1), p(r0 + lean, h, y1)], q); face(g, [p(r0, -h, y0), p(r1, -h, y0), p(r1 + lean, -h, y1), p(r0 + lean, -h, y1)], v3.scale(q, -1));
  if (!skip.includes('t')) face(g, [p(r0 + lean, -h, y1), p(r1 + lean, -h, y1), p(r1 + lean, h, y1), p(r0 + lean, h, y1)], UP);
}
const ringTube = (g: Geo, r: number, y: number, a0: number, a1: number, t: number, n = 8): void => { const m = Math.max(2, Math.round((a1 - a0) / 3)); g.tube(Array.from({ length: m + 1 }, (_, i) => pol(r, a0 + ((a1 - a0) * i) / m, y)), t, n); };

/** Round a pane one stands on: the edge of the floor it lies in, a frame of steel, beams under it, and dots that keep shoes from slipping. */
function pane(g: Geo, q: { a0: number; a1: number; r0: number; r1: number }, y: number, deep: number, na: number, nr: number): void {
  const { a0, a1, r0, r1 } = q; g.use(DARK); round(g, r0, y - deep, r0, y, a0, a1, true, 5); round(g, r1, y - deep, r1, y, a0, a1, false, 5); for (const [a, s] of [[a0, 1], [a1, -1]] as const) face(g, [pol(r0, a, y - deep), pol(r1, a, y - deep), pol(r1, a, y), pol(r0, a, y)], [-Math.sin(a * D2R) * s, 0, Math.cos(a * D2R) * s]);
  g.use(STEEL); for (const r of [r0, r1]) field(g, r - 0.05, r + 0.05, a0, a1, y + 0.004, true, 3); for (const a of [a0, a1]) radial(g, r0, r1, a, 0.1, y - 0.02, y + 0.004);
  g.use(SATIN); for (let i = 1; i < na; i++) { const a = a0 + ((a1 - a0) * i) / na; radial(g, r0, r1, a, 0.036, y - 0.12, y - 0.03); radialLine(g, r0, r1, a, 0.006, y + 0.002); } for (let k = 1; k < nr; k++) { const r = r0 + ((r1 - r0) * k) / nr; round(g, r - 0.018, y - 0.12, r - 0.018, y - 0.03, a0, a1, false, 3); round(g, r + 0.018, y - 0.12, r + 0.018, y - 0.03, a0, a1, true, 3); field(g, r - 0.018, r + 0.018, a0, a1, y - 0.03, true, 3); field(g, r - 0.006, r + 0.006, a0, a1, y + 0.002, true, 3); }
  g.use(WALL); const d = 0.0045; for (let i = 0; i < na; i++) for (let k = 0; k < nr; k++) for (let u = 0; u < 5; u++) for (let v = 0; v < 5; v++) { const a = a0 + ((a1 - a0) * (i + (u + 0.5) / 5)) / na, r = r0 + ((r1 - r0) * (k + (v + 0.5) / 5)) / nr, e = d / r / D2R; face(g, [pol(r - d, a - e, y + 0.001), pol(r + d, a - e, y + 0.001), pol(r + d, a + e, y + 0.001), pol(r - d, a + e, y + 0.001)], UP); }
}
/** The stairs between the levels: steps, sides, the opening in the floor with its railing. */
function stairs(g: Geo): void {
  const { a0, a1, r0, r1, n } = STAIRS, w = (a1 - a0) / n, H = DECK - LOW, steep = (a: number) => DECK - (H * Math.max(0, Math.min(1, (a - a0) / (a1 - a0)))), way = (a: number): V3 => [-Math.sin(a * D2R), 0, Math.cos(a * D2R)];
  for (let i = 0; i < n; i++) { const a = a0 + i * w, b = a + w, y = DECK - (H * (i + 1)) / n, up = y + H / n; g.use(STONE); field(g, r0, r1, a, b, y, true); g.use(BORDER); face(g, [pol(r0, a, y), pol(r1, a, y), pol(r1, a, up), pol(r0, a, up)], way(a)); g.use(STEEL); field(g, r0, r1, a, a + 0.16, y + 0.003, true); g.use(WALL); if (y > LOW + 0.01) { round(g, r0, LOW, r0, y, a, b, false); round(g, r1, LOW, r1, y, a, b, true); } }
  g.use(WALL); round(g, r0, LOW_CEIL, r0, DECK, a0, a1, true); round(g, r1, LOW_CEIL, r1, DECK, a0, a1, false); face(g, [pol(r0, a1, LOW_CEIL), pol(r1, a1, LOW_CEIL), pol(r1, a1, DECK), pol(r0, a1, DECK)], v3.scale(way(a1), -1)); face(g, [pol(r0, a0, LOW), pol(r1, a0, LOW), pol(r1, a0, DECK), pol(r0, a0, DECK)], v3.scale(way(a0), -1));
  // handrails on the way down, a railing round the opening above
  g.use(STEEL); for (const r of [r0 + 0.08, r1 - 0.08]) g.tube(Array.from({ length: 13 }, (_, i) => { const a = a0 + ((a1 - a0) * i) / 12; return pol(r, a, steep(a) + 0.93); }), 0.021, 8);
  for (const r of [r0 - 0.06, r1 + 0.06]) { ringTube(g, r, DECK + 1.06, a0, a1, 0.022); for (let i = 0; i <= 17; i++) { const a = a0 + ((a1 - a0) * i) / 17, p = pol(r, a, DECK); g.cylinder(p, [p[0], DECK + 1.05, p[2]], 0.011, 0.011, 6, false); } for (const h of [0.12, 0.36, 0.6, 0.84]) ringTube(g, r, DECK + h, a0, a1, 0.006, 5); }
  { const p = (r: number, y: number) => pol(r, a1 + 0.3, DECK + y); g.tube([p(r0 - 0.06, 1.06), p(r1 + 0.06, 1.06)], 0.022, 8); for (const h of [0.12, 0.36, 0.6, 0.84]) g.tube([p(r0 - 0.06, h), p(r1 + 0.06, h)], 0.006, 5); for (let i = 1; i < 6; i++) { const q = p(r0 + ((r1 - r0) * i) / 6, 0); g.cylinder(q, [q[0], DECK + 1.05, q[2]], 0.011, 0.011, 6, false); } }
}

/** The level below: the room with the glass floor, and the terrace round it behind its mesh. The tower itself has the ceiling, the struts and the floor of the terrace. */
export function lowerDeck(): Geo {
  const g = new Geo(), F = LOW, C = LOW_CEIL, W = WINDOW - 0.04, [A, B] = ROOM, S = STAIRS, Q = PANE_LOW, way = (a: number, s: number): V3 => [-Math.sin(a * D2R) * s, 0, Math.cos(a * D2R) * s]; stairs(g);
  // floor round the glass, ceiling round the stairs
  g.use(CARPET); field(g, 6.4, W, A, Q.a0, F, true, 4); field(g, 6.4, Q.r0, Q.a0, Q.a1, F, true, 4); field(g, Q.r1, W, Q.a0, Q.a1, F, true, 4); field(g, 6.4, W, Q.a1, B, F, true, 4); pane(g, Q, F, 0.16, 7, 3);
  g.use(CEILING); field(g, 6.4, W, A, S.a0, C, false, 3); field(g, 6.4, S.r0, S.a0, S.a1, C, false, 4); field(g, S.r1, W, S.a0, S.a1, C, false, 4); field(g, 6.4, W, S.a1, PANE_TOP.a0, C, false, 4); field(g, 6.4, PANE_TOP.r0, PANE_TOP.a0, PANE_TOP.a1, C, false, 4); field(g, PANE_TOP.r1, W, PANE_TOP.a0, PANE_TOP.a1, C, false, 4); field(g, 6.4, W, PANE_TOP.a1, B, C, false, 4);
  g.use(LAMP); for (let a = A + 4; a < B - 2; a += 6) for (const r of [9.4, 14.3]) if (!(r < 10 && a > 134 && a < 166)) g.disc(pol(r, a, C - 0.012), DOWN, 0.075, 12);
  // core, walls at both ends
  for (let k = 0; k < 6; k++) { const m = NOTCH + k * 60, r = CORE / Math.cos(30 * D2R), n: V3 = [Math.cos(m * D2R), 0, Math.sin(m * D2R)]; if (m > 215 || m < 60) continue; g.use(WALL); face(g, [pol(r, m - 30, F), pol(r, m + 30, F), pol(r, m + 30, C), pol(r, m - 30, C)], n); g.use(STEEL); face(g, [pol(r + 0.012, m - 30, F), pol(r + 0.012, m + 30, F), pol(r + 0.012, m + 30, F + 0.12), pol(r + 0.012, m - 30, F + 0.12)], n); }
  for (const [a, s] of [[A, 1], [B, -1]] as const) { g.use(WOOD); face(g, [pol(6.4, a, F), pol(W, a, F), pol(W, a, C), pol(6.4, a, C)], way(a, s)); }
  // the wall of windows to the terrace: posts, a rail, a head; doors stand open in two places
  const out = (a: number) => GATES_OUT.some(([p, q]) => a > p + 0.1 && a < q - 0.1); g.use(POST); for (let i = 0; i < 48; i++) { const a = i * 7.5, room = a > A && a < B; radial(g, W - 0.05, WINDOW + 0.03, a, 0.07, F, C + 0.2); if (!room) continue; radial(g, W - 0.12, W - 0.05, a, 0.07, F, C); if (!out(a + 3.75)) { g.use(FRAME); round(g, W - 0.08, F, W - 0.08, F + 0.09, a, a + 7.5, false); field(g, W - 0.08, W, a, a + 7.5, F + 0.09, true); g.use(STEEL); ringTube(g, W - 0.14, F + 1.02, a, a + 7.5, 0.018); g.use(POST); } }
  g.use(FRAME); round(g, W - 0.08, C - 0.5, W - 0.08, C, A, B, false); field(g, W - 0.08, W, A, B, C - 0.5, false); for (const [p, q] of GATES_OUT) { const a = (p + q) / 2; letters(g, new Drum(0, 0, 0, -(W - 0.08), a * D2R), 'sans', 'Outdoor terrace', 0, C - 0.33, 0.14, { center: true, d: 0.045, face: LETTER, tol: 0.015 }); g.use(STEEL); field(g, W - 0.1, WINDOW + 0.04, p, q, F + 0.006, true); // leaves, folded back against the glass outside
    for (const [e, s] of [[p, -1], [q, 1]] as const) { const lo = Math.min(e, e + s * 3.6), hi = Math.max(e, e + s * 3.6); g.use(FRAME); for (const [y0, y1] of [[0.02, 0.12], [2.6, 2.7]] as const) round(g, WINDOW + 0.07, F + y0, WINDOW + 0.07, F + y1, lo, hi, true); for (const t of [lo + 0.13, hi - 0.13]) radial(g, WINDOW + 0.04, WINDOW + 0.07, t, 0.07, F + 0.02, F + 2.7); } }
  // ---- terrace: slabs, the inside of the parapet, a handrail, the mesh that leans out, wires a hand apart
  g.use(PAVER); field(g, WINDOW + 0.02, EDGE, 0, 360, F + 0.005, true, 5); g.use(KERB); round(g, EDGE, F, EDGE, F + 0.3, 0, 360, false, 5); g.use(SEAM); for (let i = 0; i < 72; i++) radialLine(g, WINDOW + 0.02, EDGE, i * 5, 0.005, F + 0.009); field(g, 16.64, 16.65, 0, 360, F + 0.009, true, 5);
  g.use(STEEL); ringTube(g, OUTER_RAIL, F + 1.05, 0, 360, 0.024, 10); for (let i = 0; i < 72; i++) { const p = pol(OUTER_RAIL, i * 5, F); g.cylinder(p, [p[0], F + 1.04, p[2]], 0.014, 0.014, 6, false); }
  const m0: V2 = [18.13, F + 0.26], m1: V2 = [21.22, F + 3.12], at2 = (t: number, a: number, e = 0): V3 => { const r = m0[0] + (m1[0] - m0[0]) * t, c = Math.cos(a * D2R), s = Math.sin(a * D2R); return [c * r - s * e, m0[1] + (m1[1] - m0[1]) * t, s * r + c * e]; }, L = Math.hypot(m1[0] - m0[0], m1[1] - m0[1]);
  g.use(WIRE); for (let i = 0; i < 1080; i++) { const a = i / 3, big = i % 90 === 45, w = i % 15 ? 0.0028 : 0.022, c = Math.cos(a * D2R), s = Math.sin(a * D2R), inw: V3 = [-c, 0.9, -s]; if (!big) face(g, [at2(0, a, -w), at2(0, a, w), at2(1, a, w), at2(1, a, -w)], inw); }
  for (let k = 1; k * 0.115 < L; k++) { const t = (k * 0.115) / L, d = 0.0028 / L; for (let i = 0; i < 90; i++) { const a = i * 4, b = a + 4, m = (a + 2) * D2R; face(g, [at2(t - d, a), at2(t - d, b), at2(t + d, b), at2(t + d, a)], [-Math.cos(m), 0.9, -Math.sin(m)]); } }
  return g;
}

/** The main observation level: floor, core with the lift doors, windows all round, what stands there. */
export function deck(): Geo {
  const g = new Geo(), F = DECK, C = CEIL;
  // ---- floor: carpet round the core, polished stone where one walks along the windows, a dark border with the names of the winds
  const S = STAIRS, Q = PANE_TOP; g.use(CARPET); field(g, 6.2, 13.9, Q.a1 - 360, S.a0, F, true, 5);
  g.use(STEEL); field(g, 13.9, 13.95, 0, 360, F + 0.001, true, 5); field(g, 19.9, 19.94, 0, 360, F + 0.001, true, 5); g.use(STONE); field(g, 13.95, 19.9, 0, 360, F, true, 5); g.use(BORDER); field(g, 19.94, 21.9, 0, 360, F, true, 5);
  // round the stairs and the glass one looks down through
  g.use(CARPET); field(g, 6.2, S.r0, S.a0, S.a1, F, true, 4); field(g, S.r1, 13.9, S.a0, S.a1, F, true, 4); field(g, 6.2, 13.9, S.a1, Q.a0, F, true, 4); field(g, 6.2, Q.r0, Q.a0, Q.a1, F, true, 4); field(g, Q.r1, 13.9, Q.a0, Q.a1, F, true, 4); pane(g, Q, F, DECK - LOW_CEIL, 5, 3);
  g.use(CARPET_RED); field(g, 8.95, 13.4, NOTCH - 8, NOTCH + 8, F + 0.005, true, 4); g.use(SEAM); for (let i = 0; i < 24; i++) radialLine(g, 13.95, 19.9, i * 15 + 7.5, 0.006, F + 0.004);
  // ---- ceiling: pale panels between two rings of light, darker over the windows, so that the glass does not mirror it
  g.use(CEILING); field(g, 6.2, 14.6, 0, 360, C, false, 5); field(g, 14.75, 18.9, 0, 360, C, false, 5); g.use(SOFFIT); field(g, 19.05, 21.4, 0, 360, C, false, 5); g.use(LAMP); field(g, 14.6, 14.75, 0, 360, C + 0.02, false, 5); field(g, 18.9, 19.05, 0, 360, C + 0.02, false, 5);
  g.use(SEAM); for (let i = 0; i < 48; i++) radialLine(g, 7.6, 14.6, i * 7.5, 0.006, C - 0.004, false), radialLine(g, 14.75, 18.9, i * 7.5, 0.006, C - 0.004, false); for (const r of [10.6, 12.6, 16.8]) { g.use(SEAM); field(g, r - 0.005, r + 0.005, 0, 360, C - 0.004, false, 5); }
  g.use(LAMP); for (let i = 0; i < 30; i++) for (const r of [11.6, 16.8]) { const a = i * 12 + 3, p = pol(r, a, C - 0.012); g.disc(p, DOWN, 0.075, 12); }
  g.use(BAND); round(g, 21.36, HEAD, 21.36, C, 0, 360, false); field(g, 21.36, GLASS_HIGH + 0.02, 0, 360, HEAD, false);
  // ---- the core: six sides, the one towards the south-east with the two lifts
  for (let k = 0; k < 6; k++) {
    const m = (NOTCH + k * 60) * D2R, c = Math.cos(m), s = Math.sin(m), h = CORE * Math.tan(Math.PI / 6), f = Face.from(c * CORE - s * h, s * CORE + c * h, c * CORE + s * h, s * CORE - c * h, F), H = C - F, L = f.len;
    if (k) { g.use(WALL); g.quad(f.p(0, 0), f.p(L, 0), f.p(L, H), f.p(0, H)); g.use(STEEL); slab(g, f, 0, 0, L, 0.12, 0, 0.012, 'lrb'); continue; }
    g.use(SATIN); sheet(g, f, rect(0, 0, L, H), CABS.map((x) => rect(L / 2 + x - GATE, 0, L / 2 + x + GATE, DOOR_H)));
    // small dark tiles round the doors, their joints; the doors themselves deep in the wall
    { const a = L / 2 - 2.1, q = L / 2 + 2.1, top = 2.42, d = 0.006; g.use(TILE); sheet(g, f, rect(a, 0, q, top), CABS.map((x) => rect(L / 2 + x - GATE - 0.1, 0, L / 2 + x + GATE + 0.1, DOOR_H + 0.1)), d); g.use(SEAM); const clear = (u: number): boolean => CABS.every((x) => Math.abs(u - L / 2 - x) > GATE + 0.1);
      for (let i = 0; i <= 28; i++) { const u = a + i * 0.15, y = clear(u) ? 0 : DOOR_H + 0.1; g.quad(f.p(u - 0.0025, y, d + 0.002), f.p(u + 0.0025, y, d + 0.002), f.p(u + 0.0025, top, d + 0.002), f.p(u - 0.0025, top, d + 0.002)); }
      for (let j = 1; j <= 16; j++) { const y = j * 0.15; for (const [l, r] of y > DOOR_H + 0.1 ? [[a, q]] : [[a, L / 2 + CABS[0] - GATE - 0.1], [L / 2 + CABS[0] + GATE + 0.1, L / 2 + CABS[1] - GATE - 0.1], [L / 2 + CABS[1] + GATE + 0.1, q]]) g.quad(f.p(l!, y - 0.0025, d + 0.002), f.p(r!, y - 0.0025, d + 0.002), f.p(r!, y + 0.0025, d + 0.002), f.p(l!, y + 0.0025, d + 0.002)); } }
    portal(g, f, L / 2, 0, WALL_TOP - SILL_R - 0.03, 0);
    g.use(RED); slab(g, f, 0.4, 2.42, L - 0.4, 2.72, 0, 0.02); letters(g, f, 'sans', 'Elevators to the ground', L / 2, 2.51, 0.12, { center: true, d: 0.022, face: LETTER, tol: 0.01 });
    for (const e of [-1, 1]) { g.use(RED); slab(g, f, L / 2 + e * 3.1 - 0.62, 0.4, L / 2 + e * 3.1 + 0.62, 2.2, 0, 0.03); } const o = { d: 0.032, face: LETTER, center: true, tol: 0.01 };
    letters(g, f, 'sans', '346 m', L / 2 - 3.1, 1.62, 0.24, o); letters(g, f, 'sans', 'You are here', L / 2 - 3.1, 1.4, 0.075, o); letters(g, f, 'sans', '553.3 m', L / 2 + 3.1, 1.62, 0.2, o); letters(g, f, 'sans', 'Tip of the mast', L / 2 + 3.1, 1.4, 0.075, o); letters(g, f, 'sans', 'Opened 1976', L / 2 + 3.1, 1.1, 0.075, o); letters(g, f, 'sans', '58 seconds from the street', L / 2 - 3.1, 1.1, 0.058, o);
  }
  // ---- rooms nobody gets into: wood in upright boards, a dark base, doors
  for (const q of ROOMS) {
    const H = C, y0 = F + 0.14; g.use(DARK); round(g, q.r1 - 0.03, F, q.r1 - 0.03, y0, q.a0, q.a1, true); g.use(WOOD); const n = Math.round(((q.a1 - q.a0) * D2R * q.r1) / 0.62);
    for (let i = 0; i < n; i++) { const w = (q.a1 - q.a0) / n, a = q.a0 + i * w; round(g, q.r1, y0, q.r1, H, a + 0.03, a + w - 0.03, true, 9); } g.use(DARK); round(g, q.r1 - 0.012, y0, q.r1 - 0.012, H, q.a0, q.a1, true);
    for (const e of [0, 1]) { const a = e ? q.a1 : q.a0, s = e ? 1 : -1, to: V3 = [-Math.sin(a * D2R) * s, 0, Math.cos(a * D2R) * s]; g.use(WALL); face(g, [pol(6.4, a, F), pol(q.r1, a, F), pol(q.r1, a, C), pol(6.4, a, C)], to); }
  }
  for (const [a, t] of [[262, 'Washrooms'], [274, 'Toilettes'], [320, 'Staff only']] as const) { const d = new Drum(0, 0, F, ROOMS[0]!.r1, a * D2R); g.use(FRAME); bent(g, d, -0.55, 0.55, 0, 2.2, 0.02); g.use(SATIN); bent(g, d, -0.48, 0.48, 0.01, 2.13, 0.035); g.use(STEEL); g.cylinder(d.p(0.38, 0.9, 0.07), d.p(0.38, 1.3, 0.07), 0.012, 0.012, 6); letters(g, d, 'sans', t, 0, 2.28, 0.085, { center: true, d: 0.02, face: LETTER, tol: 0.01 }); }
  // large figures on red fields between the doors
  for (const [a, big, small] of [[290, '1976', 'the year it opened'], [303, '1,776', 'steps in the stairs']] as const) { const d = new Drum(0, 0, F, ROOMS[0]!.r1, a * D2R); g.use(RED); bent(g, d, -1.1, 1.1, 0.5, 2.3, 0.03); const o = { center: true, d: 0.035, face: LETTER, tol: 0.01 }; letters(g, d, 'sans', big, 0, 1.4, 0.4, o); letters(g, d, 'sans', small, 0, 1.14, 0.09, o); }
  counter(g); for (const b of BENCHES) bench(g, b.a0, b.a1, b.r0, b.r1);
  for (const a of COLUMNS.at) { const p = pol(COLUMNS.r, a, 0), z = COLUMNS.size; g.use(WALL); g.lathe(p[0], p[2], [[z, F + 0.14], [z, C]], 20); g.use(STEEL); g.lathe(p[0], p[2], [[z + 0.012, F], [z + 0.012, F + 0.14], [z + 0.012, F + 0.14], [z, F + 0.14]], 20); g.use(GLOW); g.lathe(p[0], p[2], [[z + 0.06, C - 0.07], [z + 0.06, C - 0.01]], 20); }
  windows(g); for (const a of SCOPES) scope(g, a); return g;
}
/** A hair of a joint from r0 to r1. */
function radialLine(g: Geo, r0: number, r1: number, a: number, w: number, y: number, up = true): void { const c = Math.cos(a * D2R), s = Math.sin(a * D2R), p = (r: number, e: number): V3 => [c * r - s * e, y, s * r + c * e]; face(g, [p(r0, -w), p(r1, -w), p(r1, w), p(r0, w)], up ? UP : DOWN); }
/** A raised field on a round wall. */
function bent(g: Geo, d: Drum, u0: number, u1: number, v0: number, v1: number, out: number): void {
  const n = Math.max(1, Math.ceil((u1 - u0) / 0.5)); for (let i = 0; i < n; i++) { const a = u0 + ((u1 - u0) * i) / n, b = u0 + ((u1 - u0) * (i + 1)) / n; g.quad(d.p(a, v0, out), d.p(b, v0, out), d.p(b, v1, out), d.p(a, v1, out)); g.quad(d.p(a, v1, out), d.p(b, v1, out), d.p(b, v1, 0), d.p(a, v1, 0)); g.quad(d.p(a, v0, 0), d.p(b, v0, 0), d.p(b, v0, out), d.p(a, v0, out)); }
  g.quad(d.p(u0, v0, 0), d.p(u0, v0, out), d.p(u0, v1, out), d.p(u0, v1, 0)); g.quad(d.p(u1, v0, out), d.p(u1, v0, 0), d.p(u1, v1, 0), d.p(u1, v1, out));
}

/** Uprights every four degrees as outside, glass that leans out: down to the floor, or on a low wall with a sill that says what one sees. A handrail all round. */
function windows(g: Geo): void {
  const F = DECK, H = HEAD, lean = GLASS_HIGH - GLASS_LOW, r = (y: number) => GLASS_LOW + (lean * (y - F)) / (H - F);
  for (let i = 0; i < 90; i++) { const a = i * 4, tall = fullGlass(a), y0 = tall ? F : SILL; g.use(POST); radial(g, r(y0) - 0.15, r(y0) + 0.02, a, 0.06, y0, H, lean * ((H - y0) / (H - F)), 'ot'); }
  for (let k = 0; k < FULL.length; k++) {
    const [a0, a1] = FULL[k]!, b1 = FULL[(k + 1) % FULL.length]![0] + (k === FULL.length - 1 ? 360 : 0); g.use(FRAME); round(g, GLASS_LOW - 0.14, F + 0.07, GLASS_LOW - 0.14, F, a0, a1, false); field(g, GLASS_LOW - 0.14, GLASS_LOW + 0.05, a0, a1, F + 0.07, true); round(g, r(H) - 0.12, H - 0.07, r(H) - 0.12, H, a0, a1, false); field(g, r(H) - 0.12, r(H), a0, a1, H - 0.07, false);
    // the low wall
    g.use(WALL); round(g, 21.4, F + 0.1, 21.4, SILL - 0.04, a1, b1, false); g.use(DARK); round(g, 21.43, F, 21.43, F + 0.1, a1, b1, false); g.use(BORDER); round(g, 21.36, SILL - 0.04, 21.36, SILL, a1, b1, false); field(g, 21.36, r(SILL) + 0.05, a1, b1, SILL, true); for (const [a, s] of [[a1, -1], [b1, 1]] as const) { g.use(WALL); face(g, [pol(21.36, a, F), pol(r(F) + 0.02, a, F), pol(r(SILL) + 0.02, a, SILL), pol(21.36, a, SILL)], [-Math.sin(a * D2R) * s, 0, Math.cos(a * D2R) * s]); }
  }
  g.use(STEEL); ringTube(g, RAIL, F + 1.02, 0, 360, 0.024, 10); for (let i = 0; i < 45; i++) { const a = i * 8, y = fullGlass(a) ? F + 0.92 : F + 0.6; g.tube([pol(fullGlass(a) ? r(y) - 0.12 : 21.41, a, y), pol(RAIL + 0.03, a, y), pol(RAIL, a, y + 0.03), pol(RAIL, a, F + 1.01)], 0.011, 6); }
  // over the glass: what lies out there
  for (const [a, t] of [[270, 'North   Downtown and Queen’s Park'], [325, 'North-east   Financial District and Don Valley'], [0, 'East   Old Town and the Beaches'], [45, 'South-east   Harbourfront and Lake Ontario'], [90, 'South   Toronto Islands'], [138, 'South-west   Island airport'], [180, 'West   Stadium and High Park'], [225, 'North-west   Queen West and Parkdale']] as const) letters(g, new Drum(0, 0, 0, -21.36, a * D2R + Math.PI) /* (read from inside: less than no radius, so it lies opposite) */, 'sans', t.replace('’', "'"), 0, HEAD + 0.15, 0.13, { center: true, d: 0.022, /* (the wall is flat between two posts, the line of type is round) */ face: LETTER, tol: 0.015 });
}
function bench(g: Geo, a0: number, a1: number, r0: number, r1: number): void {
  const F = DECK; g.use(DARK); round(g, r0 + 0.1, F, r0 + 0.1, F + 0.38, a0 + 0.5, a1 - 0.5, false, 3); round(g, r1 - 0.1, F, r1 - 0.1, F + 0.38, a0 + 0.5, a1 - 0.5, true, 3); g.use(WOOD); field(g, r0, r1, a0, a1, F + 0.46, true, 3); field(g, r0, r1, a0, a1, F + 0.38, false, 3); round(g, r0, F + 0.38, r0, F + 0.46, a0, a1, false, 3); round(g, r1, F + 0.38, r1, F + 0.46, a0, a1, true, 3);
  for (const [a, s] of [[a0, -1], [a1, 1]] as const) face(g, [pol(r0, a, F + 0.38), pol(r1, a, F + 0.38), pol(r1, a, F + 0.46), pol(r0, a, F + 0.46)], [-Math.sin(a * D2R) * s, 0, Math.cos(a * D2R) * s]); for (const [a, s] of [[a0 + 0.5, -1], [a1 - 0.5, 1]] as const) { g.use(DARK); face(g, [pol(r0 + 0.1, a, F), pol(r1 - 0.1, a, F), pol(r1 - 0.1, a, F + 0.38), pol(r0 + 0.1, a, F + 0.38)], [-Math.sin(a * D2R) * s, 0, Math.cos(a * D2R) * s]); }
}
/** The café: a counter of wood and stone, shelves and a lit menu behind it. */
function counter(g: Geo): void {
  const F = DECK, { a0, a1, r0, r1 } = COUNTER, R = ROOMS[0]!.r1; g.use(WOOD); round(g, r1 - 0.06, F + 0.1, r1 - 0.06, F + 1.04, a0, a1, true, 2); round(g, r0, F, r0, F + 1.04, a0, a1, false, 2); g.use(DARK); round(g, r1 - 0.12, F, r1 - 0.12, F + 0.1, a0, a1, true, 2); g.use(BORDER); field(g, r0 - 0.03, r1, a0 - 0.2, a1 + 0.2, F + 1.09, true, 2); round(g, r1, F + 1.04, r1, F + 1.09, a0 - 0.2, a1 + 0.2, true, 2); field(g, r0, r1, a0, a1, F + 1.04, false, 2);
  for (const [a, s] of [[a0, -1], [a1, 1]] as const) { g.use(WOOD); face(g, [pol(r0, a, F), pol(r1 - 0.06, a, F), pol(r1 - 0.06, a, F + 1.04), pol(r0, a, F + 1.04)], [-Math.sin(a * D2R) * s, 0, Math.cos(a * D2R) * s]); g.use(BORDER); face(g, [pol(r0, a, F + 1.04), pol(r1, a, F + 1.04), pol(r1, a, F + 1.09), pol(r0, a, F + 1.09)], [-Math.sin(a * D2R) * s, 0, Math.cos(a * D2R) * s]); }
  const d = new Drum(0, 0, F, R, ((a0 + a1) / 2) * D2R); g.use(DARK); bent(g, d, -2.6, 2.6, 0.9, 2.62, 0.02); g.use(GLOW); for (const u of [-1.7, 0, 1.7]) bent(g, d, u - 0.7, u + 0.7, 2.0, 2.5, 0.05); g.use(WOOD); for (const v of [1.1, 1.45, 1.8]) bent(g, d, -2.4, 2.4, v, v + 0.03, 0.24);
  const cups = [WALL, RED, STEEL, GLOW]; for (const v of [1.13, 1.48]) for (let i = 0; i < 26; i++) { const k = (i * 7 + (v > 1.3 ? 3 : 0)) % 11; if (k > 7) continue; const p = d.p(-2.25 + i * 0.18, v, 0.13); g.use(cups[k % 4]!); g.lathe(p[0], p[2], [[0.028, p[1]], [0.04, p[1] + 0.09 + (k % 3) * 0.05], [0.04, p[1] + 0.09 + (k % 3) * 0.05], [0, p[1] + 0.09 + (k % 3) * 0.05]], 8); }
  const o = { center: true, d: 0.055, face: DARK, tol: 0.015 }; letters(g, d, 'sans', 'Coffee', -1.7, 2.28, 0.13, o); letters(g, d, 'sans', 'Sandwiches', 0, 2.28, 0.12, o); letters(g, d, 'sans', 'Ice cream', 1.7, 2.28, 0.13, o);
  // the machine and the till
  { const p = pol(14.6, a0 + 5, F + 1.09), q = pol(14.62, a1 - 6, F + 1.09); g.use(STEEL); g.box(p[0], p[1] + 0.22, p[2], 0.5, 0.44, 0.5, 'y'); g.use(DARK); g.box(q[0], q[1] + 0.16, q[2], 0.26, 0.24, 0.26); }
}
/** A telescope on its post, looking down a little. */
function scope(g: Geo, a: number): void {
  const F = DECK, p = pol(SCOPE_R, a, 0), o = (r: number, y: number, e = 0): V3 => { const c = Math.cos(a * D2R), s = Math.sin(a * D2R); return [c * r - s * e, y, s * r + c * e]; }; g.use(DARK); g.lathe(p[0], p[2], [[0.16, F], [0.16, F + 0.025], [0.06, F + 0.05], [0.045, F + 0.08], [0.045, F + 1.12]], 14); g.use(SATIN);
  g.ellipsoid(o(SCOPE_R, F + 1.3), [0.15, 0.19, 0.15], 14, 10); for (const e of [-0.065, 0.065]) { g.use(SATIN); g.cylinder(o(SCOPE_R + 0.05, F + 1.33, e), o(SCOPE_R + 0.27, F + 1.29, e), 0.05, 0.056, 12); g.use(DARK); g.cylinder(o(SCOPE_R - 0.08, F + 1.355, e), o(SCOPE_R - 0.19, F + 1.375, e), 0.03, 0.036, 10); } g.use(DARK); g.box(p[0], F + 1.16, p[2], 0.1, 0.1, 0.1);
}

/** The way in at the foot, part of the tower itself: a frame of steel round both doors, a glass roof, the name, a sign by the path. `W` = half the width of the strip of glass above. */
export function entrance(g: Geo): void {
  const W = 1.98, R = WALL_FOOT, f = across(R, W), Y = PAVE, inn = 3.05; g.use(M.concreteWhite); g.quad(f.p(0, inn), f.p(2 * W, inn), f.p(2 * W, 9), f.p(0, 9)); g.use(SEAM); for (const y of [4.5, 6, 7.5]) slab(g, f, 0, y - 0.01, 2 * W, y + 0.01, 0, 0.004, 'lr');
  g.use(PORTAL); sheet(g, f, rect(0, 0, 2 * W, inn), CABS.map((c) => rect(W + c - GATE, Y - 0.02, W + c + GATE, Y + DOOR_H)));
  // light round the doors, day and night, and between them what waits up there
  g.use(LAMP); slab(g, f, 0.12, Y + 2.33, 2 * W - 0.12, Y + 2.4, 0, 0.03); for (const u of [0.12, 2 * W - 0.18]) slab(g, f, u, Y, u + 0.06, Y + 2.33, 0, 0.03); g.use(GLOW); slab(g, f, W - 0.31, Y + 0.75, W + 0.31, Y + 2.2, 0, 0.03);
  { const o = { center: true, d: 0.034, face: RED, tol: 0.01 }, k = { ...o, face: INK }; letters(g, f, 'sans', '346 m', W, Y + 1.87, 0.126, o); letters(g, f, 'sans', 'Observation', W, Y + 1.66, 0.06, k); letters(g, f, 'sans', 'Glass floor', W, Y + 1.53, 0.06, k); letters(g, f, 'sans', 'Terrace', W, Y + 1.4, 0.06, k); letters(g, f, 'sans', '58 seconds', W, Y + 1.12, 0.064, o); letters(g, f, 'sans', 'to the top', W, Y + 1.02, 0.05, k); letters(g, f, 'sans', 'Observation level', W, Y + 2.52, 0.17, { center: true, d: 0.006, face: LETTER, tol: 0.01 }); }
  g.use(BORDER); face(g, [at(R + 0.02, -W, Y + 0.012), at(R + 2.6, -W, Y + 0.012), at(R + 2.6, W, Y + 0.012), at(R + 0.02, W, Y + 0.012)], UP);
  portal(g, f, W, Y, WALL_FOOT - SILL_R - 0.03, 1.735);
  // roof of steel over the doors, its underside a field of light, the name along its edge
  const E = 2.35, y0 = 3.05, y1 = 3.42; g.use(FRAME); slab(g, f, -0.5, y0, 2 * W + 0.5, y1, 0, E, 'b'); g.use(SATIN); face(g, [f.p(-0.5, y0), f.p(2 * W + 0.5, y0), f.p(2 * W + 0.5, y0, E), f.p(-0.5, y0, E)], DOWN); g.use(LAMP); for (const u of [0.96, 3]) face(g, [f.p(u - 0.3, y0 - 0.006, 0.5), f.p(u + 0.3, y0 - 0.006, 0.5), f.p(u + 0.3, y0 - 0.006, 1.8), f.p(u - 0.3, y0 - 0.006, 1.8)], DOWN);
  g.use(RED); slab(g, f, -0.5, y1, 2 * W + 0.5, y1 + 0.05, 0, E + 0.02); letters(g, f, 'sans', 'CN Tower elevator', W, y0 + 0.09, 0.2, { center: true, d: E + 0.002, depth: 0.02, face: NAME, side: NAME });
  // the sign where the path begins, readable from both sides
  const p = at(20.5, -5.3, 0), q = at(20.5, -4.3, 0), s = Face.from(p[0], p[2], q[0], q[2]); g.use(FRAME); slab(g, s, 0, 0, 1, 2.5, -0.09, 0.09); slab(g, s.back(), 0, 0, 1, 2.5, -0.09, 0.09); for (const b of [s, s.back()]) { g.use(RED); slab(g, b, 0, 1.55, 1, 2.5, 0.09, 0.1); const o = { center: true, d: 0.103, face: NAME, tol: 0.01 }; letters(g, b, 'sans', 'Elevator', 0.5, 2.18, 0.12, o); letters(g, b, 'sans', 'Ascenseur', 0.5, 1.96, 0.105, o); letters(g, b, 'sans', '346 m', 0.5, 1.68, 0.12, o); }
}
const NAME = def('name', { color: [0.92, 0.92, 0.9], rough: 0.65, emissive: [1, 0.97, 0.92], emit: 3, channel: Emit.Night });
/** Where that sign stands, for whoever might walk into it. */ export const SIGN_AT = ((): [number, number] => { const p = at(20.5, -4.8, 0); return [p[0], p[2]]; })();
