/**
 * What the houses round 420 Adelaide Street West have on their walls, after photographs (docs/credits/places-adelaide.md): the orange joints of 410, the open frame on the roof of
 * Brant Park and its blank wall, the brick band and raking piers of the Lofts 399, the tiled front of 391. Front to -Z; the origin is the middle of that wall on the
 * pavement. Placed by tools/data/adelaide-blocks.ts.
 */
import { defineMaterial } from '../../core/materials.ts';
import type { Kit, PropSpec } from './kit.ts';
import { face, type C3 } from './oldroofs.ts';

const mat = (n: string, color: C3, rough = 0.85, o: Record<string, unknown> = {}): number => defineMaterial(`ab.${n}`, { color, rough, ...o });
const JOINT = mat('joint', [0.44, 0.19, 0.11], 0.85), WHITE = mat('white', [0.8, 0.79, 0.76], 0.75, { tex: 'plaster' }), SEAM = mat('seam', [0.62, 0.61, 0.59], 0.85), CHAR = mat('brick', [0.4, 0.39, 0.385], 0.9, { tex: 'brick_dark' }), GREY = mat('grey', [0.52, 0.51, 0.5], 0.9, { tex: 'concrete_wall' }), COURSE = mat('course', [0.37, 0.36, 0.355], 0.9), CONCRETE = mat('concrete', [0.6, 0.59, 0.56], 0.88, { tex: 'concrete' }), DARK = mat('dark', [0.06, 0.06, 0.065], 0.5), STEEL = mat('letters', [0.82, 0.82, 0.8], 0.45);
const BEIGE = mat('beige', [0.74, 0.65, 0.5], 0.9, { tex: 'plaster' }), TILE = mat('tile', [0.3, 0.215, 0.185], 0.4), GROUT = mat('grout', [0.44, 0.38, 0.34], 0.9), SASH = mat('sash', [0.62, 0.61, 0.58], 0.6), CAP = mat('cap', [0.42, 0.17, 0.12], 0.8), PANE = mat('pane', [0.17, 0.2, 0.21], 0.12, { emissive: [1, 0.78, 0.5], emit: 0.3, channel: 1, noSnow: true });

/** 410: four thin joints in every band between the ribbons of windows; w = length of the wall, `rows` = heights. */
const joints = (w: number, rows: readonly number[]): PropSpec => ({ lodDist: [60, 180], maxDist: 420, solid: 0, build(k) { k.mat(JOINT); for (const y of rows) if (k.near) k.slab(0, y - 0.028, y + 0.028, -0.02, w, 0.06, 0, 'Z'); else face(k, 0, y - 0.04, -0.035, w, 0.08); } });
export const ab_joints = joints(45.9, JOINTS()), ab_joints_side = joints(24.7, JOINTS());
/** Storeys of 410 as tools/data/adelaide-blocks.ts gives them to the wall shader. */
function JOINTS(): number[] { const G = 4.3, F = (22.12 - 1 - G) / 5, out: number[] = [21.2, 21.65]; for (let s = 0; s < 5; s++) for (const t of [-0.2, 0.25, 0.7, 1.15]) if (s || t > 0) out.push(G + s * F + t); return out; }

/** Brant Park: the frame goes on for two more storeys round a glazed top that stands back; w = length of the wall, n = its bays. */
const frame = (w: number, n: number): PropSpec => ({ lodDist: [120, 380], maxDist: 1600, solid: 0, build(k) {
  const y0 = 29.1, y1 = 35.35, t = 0.44, b = w / n; k.mat(WHITE); for (let i = 0; i <= n; i++) { const x = -w / 2 + i * b + (i ? (i === n ? -t / 2 : 0) : t / 2); k.slab(x, y0, y1 - 0.7, 0.02, t, 0.5, 0, 'yY'); if (k.mid) k.slab(x, y1 - 0.7, y1 - 0.25, 1.15, 0.3, 1.9, 0, 'zZ'); } k.slab(0, y1 - 0.7, y1, 0.02, w, 0.5, 0, '');
} });
export const ab_frame = frame(74.14, 20), ab_frame_side = frame(22.2, 6);
/** The wall of Brant Park towards its lower neighbour: plain, with its joints. */
export const ab_blank: PropSpec = { lodDist: [80, 250], maxDist: 1600, solid: 0, build(k) { const w = 21.2, y = 35.5; k.mat(WHITE).slab(0, 0, y, -0.17, w, 0.36, 0, 'yZ'); if (!k.mid) return; k.mat(SEAM); for (let v = 4.6; v < y - 1; v += 3.1) face(k, 0, v, -0.355, w, 0.04); } };

/** Lofts 399: wall of grey brick at its east end, as the house steps back. */
export const ab_end: PropSpec = { lodDist: [80, 250], maxDist: 1600, solid: 0, build(k) { k.mat(GREY).slab(0, 0, 26.5, -0.12, 27.2, 0.26, 0, 'yZ').slab(1.95, 26.5, 34.4, -0.12, 23.3, 0.26, 0, 'yZ'); if (k.mid) { k.mat(COURSE); for (let v = 1.5; v < 34; v += 1.5) face(k, v > 26.5 ? 1.95 : 0, v, -0.256, v > 26.5 ? 23.3 : 27.2, 0.035); } if (k.near) { k.mat(DARK); face(k, 7.4, 17.5, -0.262, 0.5, 2.6); } } };
/** The same: brick band over the ground floor on raking piers, the canopy with its name in plain letters. */
export const ab_lofts: PropSpec = { lodDist: [45, 140], maxDist: 700, solid: 0, build(k) {
  const w = 56, y0 = 3.55, y1 = 4.7; k.mat(CHAR).slab(0, y0, y1, -0.42, w, 0.84, 0, 'Z'); if (!k.mid) return; k.mat(CONCRETE); k.slab(0, y1, y1 + 0.12, -0.45, w, 0.94, 0, 'Z');
  for (let i = 0; i <= 8; i++) { const x = -26.6 + i * 6.65; if (Math.abs(x - 6.65) < 1) continue; const f = 0.42, a = 0.2; k.prism('x', [[-0.75, 0], [-0.75 + a + 0.25, 0], [-0.05, y0], [-0.62, y0]], x - f / 2, x + f / 2); }
  k.mat(DARK).slab(6.65, 3.05, 3.95, -1.1, 7.6, 1.5, 0.01, 'Z'); if (k.near) { k.mat(DARK); face(k, 6.65, 0.15, -0.03, 3.6, 2.8); k.mat(PANE); for (const s of [-1, 1]) face(k, 6.65 + s * 0.88, 0.3, -0.045, 1.6, 2.5); }
  k.mat(STEEL); letters(k, 'LOFTS 399', 6.65, 3.3, 0.4, -1.862);
} };
/** 391: brown tiles with one wide window under a plain beige wall with a red coping. */
export const ab_tiles: PropSpec = { lodDist: [30, 100], maxDist: 420, solid: 0, build(k) {
  const w = 19.1, h = 5.3; k.mat(BEIGE); face(k, 0, 2.95, -0.03, w, h - 2.95); k.mat(CAP).slab(0, h - 0.05, h + 0.22, -0.02, w, 0.16, 0, ''); k.mat(TILE).slab(0, 0, 2.95, -0.04, w, 0.1, 0, 'Zy'); if (!k.mid) return;
  k.mat(GROUT); if (k.near) { for (let v = 0.3; v < 2.9; v += 0.15) face(k, 0, v, -0.094, w, 0.012); }
  for (const [x, l] of [[4.6, 5.6], [-3.4, 4.4]] as const) { k.mat(SASH).slab(x, 0.95, 2.6, -0.07, l + 0.16, 0.1, 0.005, 'Z'); k.mat(PANE); face(k, x, 1.03, -0.125, l, 1.49); k.mat(SASH); for (let i = 1; i < 3; i++) k.slab(x - l / 2 + (i * l) / 3, 1.03, 2.52, -0.13, 0.06, 0.03, 0, 'Z'); }
  k.mat(DARK).slab(-7.6, 0.02, 2.3, -0.08, 1.05, 0.08, 0.005, 'Z');
} };

/** Plain letters out of bars, for the few that are needed; x grows to the viewer's left. */
const STROKES: Record<string, [number, number, number, number][]> = { L: [[0, 0, 0, 1], [0, 0, 1, 0]], O: [[0, 0, 0, 1], [1, 0, 1, 1], [0, 0, 1, 0], [0, 1, 1, 1]], F: [[0, 0, 0, 1], [0, 1, 1, 1], [0, 0.55, 0.8, 0.55]], T: [[0.5, 0, 0.5, 1], [0, 1, 1, 1]], S: [[0, 0, 1, 0], [1, 0, 1, 0.5], [0, 0.5, 1, 0.5], [0, 0.5, 0, 1], [0, 1, 1, 1]], 3: [[0, 0, 1, 0], [1, 0, 1, 1], [0.2, 0.5, 1, 0.5], [0, 1, 1, 1]], 9: [[0, 0, 1, 0], [1, 0, 1, 1], [0, 0.5, 1, 0.5], [0, 0.5, 0, 1], [0, 1, 1, 1]] };
function letters(k: Kit, t: string, x: number, y: number, h: number, z: number): void {
  const w = h * 0.62, step = h * 0.92, r = h * 0.09, x0 = x + ((t.length - 1) * step) / 2; [...t].forEach((c, i) => { const cx = x0 - i * step; for (const [a, b, d, e] of STROKES[c] ?? []) { const ax = cx + w / 2 - a * w, dx = cx + w / 2 - d * w; face(k, (ax + dx) / 2, y + b * h - (b === e ? r : 0), z, Math.abs(ax - dx) + 2 * r, Math.abs(e - b) * h + (b === e ? 2 * r : 0)); } });
}
