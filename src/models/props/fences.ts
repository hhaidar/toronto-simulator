/**
 * Fences one cannot see through, in bays of BAY metres along x that src/world/fences.ts stretches to fit, 1.8 m high (the low ones 1 m): boards along the back
 * lanes, gates in them, garden walls. The good side looks to -Z; origin at the ground in the middle of the bay.
 */
import { defineMaterial } from '../../core/materials.ts';
import { BAY, type SOLID_KINDS } from '../../world/fences-types.ts';
import type { Kit, PropSpec } from './kit.ts';
import { P } from './mats.ts';

/** Weathered cedar; every property has its own grey or stain. */
const BOARD = defineMaterial('fence.board', { color: [0.95, 0.95, 0.95], rough: 0.88, tex: 'wood_planks', texSize: 2, tint: true }), GAP = defineMaterial('fence.gap', { color: [0.06, 0.055, 0.05], rough: 1, noSnow: true });
const BRICK = defineMaterial('fence.brick', { color: [0.5, 0.27, 0.2], rough: 0.9, tex: 'brick_red' }), STONE = defineMaterial('fence.stone', { color: [0.66, 0.62, 0.54], rough: 0.88, tex: 'limestone' }), COPING = defineMaterial('fence.coping', { color: [0.7, 0.68, 0.63], rough: 0.85, tex: 'concrete', texSize: 1.4 });
const W = BAY / 2, jit = (i: number, k: number): number => { const v = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return v - Math.floor(v); };

/** Boards from x0 to x1: one by one near by, further off one sheet with dark joints. */
function boards(k: Kit, x0: number, x1: number, H: number, pitch: number, z: number): void {
  const n = Math.max(1, Math.round((x1 - x0) / pitch)), p = (x1 - x0) / n; k.mat(BOARD);
  if (k.near) { for (let i = 0; i < n; i++) { const h = H - 0.012 + 0.024 * jit(i, 1), y0 = 0.03 + 0.03 * jit(i, 2); k.plank(x0 + (i + 0.5) * p, (y0 + h) / 2, z + 0.004 * (jit(i, 3) - 0.5), p - 0.006, h - y0, 0.019, i, 0.002); } return; }
  k.plank((x0 + x1) / 2, H / 2 + 0.02, z, x1 - x0, H - 0.04, 0.019, 1, 0); if (!k.mid) return; k.mat(GAP);
  for (let i = 1; i < n; i++) for (const s of [-1, 1]) { const x = x0 + i * p, o = z + s * 0.0125, f = (q: Kit): void => { q.rect(-0.0045, 0.04, 0.009, H - 0.06); }; if (s < 0) k.front(x, 0, o, f); else k.move(x, 0, o, f); }
}
function posts(k: Kit, H: number, w = 0.09): void { if (!k.mid) return; k.mat(BOARD); for (const s of [-1, 1]) k.box(s * W, (H + 0.05) / 2, 0.055, w, H + 0.05, w, 0.004, 'Y'); for (const y of [0.32, H - 0.3]) k.box(0, y, 0.03, BAY - w, 0.09, 0.038, 0.003, 'xX'); }
const fence = (H: number, pitch: number): PropSpec => ({ lodDist: [13, 46], maxDist: 420, solid: 0, build: (k) => { posts(k, H); boards(k, -W, W, H, pitch, 0); } });
/** Two leaves for a car, with braces, strap hinges and a bolt on the side of the lane. */
const gate: PropSpec = { lodDist: [13, 46], maxDist: 420, solid: 0, build(k) {
  const H = 1.8; posts(k, H, 0.12); for (const s of [-1, 1]) boards(k, s < 0 ? -W + 0.07 : 0.012, s < 0 ? -0.012 : W - 0.07, H - 0.06, 0.15, 0); if (!k.mid) return;
  for (const s of [-1, 1]) { k.mat(P.black); for (const y of [0.34, H - 0.36]) k.box(s * (W - 0.26), y, -0.013, 0.4, 0.045, 0.005, 0); }
  k.mat(P.galv).box(0, 1.02, -0.016, 0.24, 0.035, 0.012, 0.002); if (k.near) k.mat(P.wornIron).box(0.03, 0.965, -0.024, 0.045, 0.06, 0.022, 0.005);
} };
const wall = (mat: number, H: number, T: number): PropSpec => ({ lodDist: [10, 60], maxDist: 420, solid: 0, build(k) { k.mat(mat).box(0, H / 2 - 0.04, 0, BAY, H - 0.08, T, 0, k.lod === 2 ? 'Y' : 'yY'); k.mat(COPING).box(0, H - 0.04, 0, BAY, 0.08, T + 0.07, k.near ? 0.012 : 0); } });

export const FENCE_SPECS: Record<(typeof SOLID_KINDS)[number], PropSpec> = { fence_board: fence(1.8, 0.145), fence_board_low: fence(1, 0.12), fence_gate: gate, wall_brick: wall(BRICK, 1, 0.24), wall_stone: wall(STONE, 1, 0.34) };
/** Heights the models are made for. */
export const FENCE_HEIGHT: Record<(typeof SOLID_KINDS)[number], number> = { fence_board: 1.8, fence_board_low: 1, fence_gate: 1.8, wall_brick: 1, wall_stone: 1 };
/** Cedar left to the weather, stains, now and then paint. */
export const STAINS: readonly number[] = [0x8b8f92, 0x7f878c, 0x6f7a82, 0x5a7088, 0x4e6a86, 0x4a5f76, 0x3d5168, 0x34404c, 0x66707a, 0x9a9da0, 0x54584a, 0x2f3a44];
