/**
 * What stands before the narrow old houses of Adelaide Street West and Richmond Street West, after the photographs in the City's heritage reports of 2017
 * (docs/credits/places-adelaide.md): the bay window over two storeys under each gable, beside it the front door with its steps. Front to -Z; the origin is the middle of
 * the house on the pavement. Placed by tools/data/adelaide-street.ts, which gives it the colour of the wall.
 */
import type { V2 } from '../../core/geo.ts';
import { defineMaterial } from '../../core/materials.ts';
import type { Kit, PropSpec } from './kit.ts';
import { P } from './mats.ts';
import { face, type C3 } from './oldroofs.ts';

const mat = (n: string, color: C3, rough = 0.85, o: Record<string, unknown> = {}): number => defineMaterial(`ar.${n}`, { color, rough, ...o });
const WALL = mat('wall', [1, 1, 1], 0.9, { tint: true, tex: 'brick_buff' }), STONE = mat('stone', [0.6, 0.57, 0.5], 0.9, { tex: 'limestone' }), FRAME = mat('frame', [0.74, 0.73, 0.69], 0.7), DOOR = mat('door', [0.1, 0.1, 0.11], 0.55), PANE = mat('pane', [0.1, 0.12, 0.12], 0.25, { emissive: [1, 0.8, 0.54], emit: 0.32, channel: 1, noSnow: true }), BOARD = mat('board', [0.8, 0.79, 0.76], 0.8), CAP = mat('cap', [0.17, 0.175, 0.185], 0.8);
/** Half the width of the bay at the wall and in front, how far it stands out. */
const B = 1.12, F = 0.68, D = 0.62;
/** `top` = eaves of the house, `low` = height of its ground floor. */
const bay = (top: number, low: number): PropSpec => ({ lodDist: [30, 90], maxDist: 420, solid: 0, build(k) {
  const ring: V2[] = [[B, 0], [F, -D], [-F, -D], [-B, 0]], rows: [number, number][] = [[1.15, low - 0.55], [low + 0.75, top - 0.6]], H = top - 0.1;
  k.mat(WALL); for (let i = 0; i < 3; i++) { const a = ring[i]!, b = ring[i + 1]!; k.g.quad([a[0], 0, a[1]], [b[0], 0, b[1]], [b[0], H, b[1]], [a[0], H, a[1]]); }
  k.mat(CAP).prism('y', k.mid ? [[B + 0.1, 0.02], [F + 0.08, -D - 0.12], [-F - 0.08, -D - 0.12], [-B - 0.1, 0.02]] : ring, H - 0.02, H + 0.14);
  /** One of the three sides, as a front of its own. */
  const side = (i: number, f: (g: Kit, w: number) => void): void => { const a = ring[i]!, b = ring[i + 1]!, w = Math.hypot(b[0] - a[0], b[1] - a[1]); k.move((a[0] + b[0]) / 2, 0, (a[1] + b[1]) / 2, (g) => f(g, w), Math.atan2(b[1] - a[1], a[0] - b[0]) * 1); };
  if (!k.mid) { k.mat(PANE); for (const [y0, y1] of rows) face(k, 0, y0, -D - 0.02, F * 1.5, y1 - y0); }
  else { for (let i = 0; i < 3; i++) side(i, (g, w) => { const n = i === 1 ? 0.96 : 0.5; for (const [y0, y1] of rows) { g.mat(PANE); face(g, 0, y0, -0.012, n, y1 - y0); g.mat(STONE).slab(0, y0 - 0.17, y0, -0.03, Math.min(w, n + 0.24), 0.1, 0, 'Z').slab(0, y1, y1 + 0.2, -0.02, Math.min(w, n + 0.24), 0.08, 0, 'Z'); g.mat(FRAME).slab(0, (y0 + y1) / 2 - 0.03, (y0 + y1) / 2 + 0.03, -0.025, n, 0.04, 0, 'ZxX'); if (g.near) for (const s of [-1, 1]) g.slab(s * (n / 2 - 0.03), y0, y1, -0.025, 0.06, 0.04, 0, 'ZyY'); } });
    k.mat(STONE).prism('y', [[B + 0.05, 0], [F + 0.03, -D - 0.06], [-F - 0.03, -D - 0.06], [-B - 0.05, 0]], 0, 0.62); if (k.near) k.mat(WALL).prism('y', [[B + 0.04, 0], [F + 0.03, -D - 0.05], [-F - 0.03, -D - 0.05], [-B - 0.04, 0]], low - 0.02, low + 0.12); }
  // the front door, three steps up, with a light above it and two thin rails
  const x = -1.8, y = 0.54; k.mat(DOOR); if (!k.mid) { face(k, x, y, -0.03, 0.95, 2.6); k.mat(STONE).slab(x, 0, y, -0.45, 1.2, 0.9, 0, 'yZ'); return; }
  k.slab(x, y, y + 2.08, -0.02, 0.9, 0.05, 0, 'Zy'); k.mat(PANE); face(k, x, y + 2.14, -0.035, 0.9, 0.46); k.mat(FRAME); for (const s of [-1, 1]) k.slab(x + s * 0.5, y, y + 2.72, -0.05, 0.1, 0.12, 0, 'Zy'); k.slab(x, y + 2.6, y + 2.74, -0.06, 1.2, 0.16, 0, 'Z').slab(x, y + 2.08, y + 2.14, -0.04, 0.9, 0.08, 0, 'ZxX');
  k.mat(STONE); for (let i = 0; i < 3; i++) k.slab(x, 0, y - i * 0.18, -0.35 - i * 0.28, 1.16, i ? 0.3 : 0.7, 0.008, 'yZ'); if (k.near) { k.mat(DOOR).slab(x, y + 0.2, y + 0.85, -0.05, 0.62, 0.012, 0.004).slab(x, y + 1.05, y + 1.85, -0.05, 0.62, 0.012, 0.004); k.mat(P.stainless).ball([x + 0.34, y + 1, -0.09], 0.028, 8, 6); }
  k.mat(P.black); for (const s of [-1, 1]) k.tube([[x + s * 0.56, y + 0.9, -0.05], [x + s * 0.56, y + 0.9, -0.55], [x + s * 0.56, 0.86, -1.12], [x + s * 0.56, 0, -1.12]], 0.018, 5);
} });
/** 506 Adelaide Street West: the small gabled hoods over the two windows of its top floor. */
export const ar_hoods: PropSpec = { lodDist: [30, 90], maxDist: 260, solid: 0, build(k) {
  for (const x of [-2.1, 2.1]) { k.mat(BOARD).prism('z', [[x - 0.78, 8.72], [x + 0.78, 8.72], [x, 9.3]], -0.34, 0); if (!k.mid) continue; k.mat(CAP); for (const s of [-1, 1]) k.g.quad([x + s * 0.92, 8.7, -0.42], [x, 9.4, -0.42], [x, 9.4, 0], [x + s * 0.92, 8.7, 0]); for (const s of [-1, 1]) k.g.quad([x, 9.4, -0.42], [x + s * 0.92, 8.7, -0.42], [x + s * 0.92, 8.7, 0], [x, 9.4, 0]); if (k.near) { k.mat(BOARD); for (const s of [-1, 1]) k.slab(x + s * 0.68, 8.45, 8.72, -0.15, 0.1, 0.28, 0.01, 'Z'); } }
} };
export const ar_bay = bay(7.05, 3.6), ar_bay_tall = bay(8.15, 3.95);
