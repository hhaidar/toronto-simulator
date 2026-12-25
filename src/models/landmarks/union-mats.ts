/** Stones, metals and glass of Union Station, shared by its parts (union-station.ts, union-front.ts). The names of the stones stand in stone.ts, which gives them blocks, joints and weather. */
import { defineMaterial } from '../../core/materials.ts';
import type { Geo, V2 } from '../../core/geo.ts';
import { type Face, arch, reveal } from './kit.ts';
import { Emit } from './mats.ts';

export const U = {
  /** walls in blocks */ stone: defineMaterial('lm.us.limestone', { color: [0.7, 0.648, 0.566], rough: 0.88, tex: 'plaster' }),
  /** mouldings and pilasters */ smooth: defineMaterial('lm.us.limestone.smooth', { color: [0.715, 0.664, 0.584], rough: 0.84, tex: 'plaster' }),
  shaft: defineMaterial('lm.us.shaft', { color: [0.72, 0.668, 0.588], rough: 0.84, tex: 'plaster' }),
  /** feet of the columns: browner */ plinth: defineMaterial('lm.us.plinth', { color: [0.62, 0.553, 0.473], rough: 0.88, tex: 'plaster' }),
  /** wall along the ramps */ base: defineMaterial('lm.us.base', { color: [0.7, 0.665, 0.605], rough: 0.8, tex: 'plaster' }),
  paving: defineMaterial('lm.us.paving', { color: [0.4, 0.395, 0.38], rough: 0.8, tex: 'concrete' }),
  carve: defineMaterial('lm.us.carving', { color: [0.3, 0.27, 0.23], rough: 0.95 }),
  /** shade in the grooves of ornament */ fret: defineMaterial('lm.us.fret', { color: [0.42, 0.38, 0.315], rough: 0.92 }),
  /** Guastavino's thin tiles on the vaults of the porch */ tile: defineMaterial('lm.us.tile', { color: [0.47, 0.41, 0.34], rough: 0.86, tex: 'pavers_brick', texSize: 1.1 }),
  soffit: defineMaterial('lm.us.soffit', { color: [0.55, 0.505, 0.43], rough: 0.9 }),
  /** copper of windows and gates, gone green */ verdigris: defineMaterial('lm.us.verdigris', { color: [0.59, 0.735, 0.685], rough: 0.72, tex: 'copper_patina' }),
  verdigrisDark: defineMaterial('lm.us.verdigris.dark', { color: [0.15, 0.22, 0.2], rough: 0.8 }),
  bronze: defineMaterial('lm.us.bronze', { color: [0.13, 0.135, 0.11], rough: 0.45, metal: 0.55 }),
  /** Frosted globes and lamps along the wall. */ globe: defineMaterial('lm.us.globe', { color: [0.86, 0.85, 0.8], rough: 0.35, emissive: [1, 0.86, 0.62], emit: 9, channel: Emit.Night, noSnow: true }),
  /** Warm line of light along the hand rails of the ramps. */ line: defineMaterial('lm.us.line', { color: [0.8, 0.72, 0.55], rough: 0.4, emissive: [1, 0.72, 0.38], emit: 5, channel: Emit.Night, noSnow: true }),
} as const;

/** Round-headed opening around `uc`. The far model has fewer corners; its chords stay outside the true circle, or rays from the stone that one sees would start inside the wall. */
export function opening(uc: number, v0: number, vs: number, r: number, hi: boolean, near = 24, far = 8): V2[] { const R = hi ? r : r / Math.cos(Math.PI / (2 * far)); return arch(uc - R, v0, uc + R, vs, R, hi ? near : far); }
/** Its jambs and underside, shaded as one round surface. */
export function soffit(g: Geo, f: Face, loop: V2[], d0: number, d1: number, uc: number, vs: number): void {
  const k = g.vertexCount; reveal(g, f, loop, d0, d1, true); const a = f.p(uc, vs, 0), b = f.p(uc, vs, 1), n = [b[0] - a[0], b[1] - a[1], b[2] - a[2]] as const, P = g.pos, N = g.nrm;
  for (let i = k * 3; i < g.vertexCount * 3; i += 3) { if (P[i + 1]! < vs - 1e-3) continue; const x = a[0] - P[i]!, y = a[1] - P[i + 1]!, z = a[2] - P[i + 2]!, d = x * n[0] + y * n[1] + z * n[2], q = [x - d * n[0], y - d * n[1], z - d * n[2]] as const, l = Math.hypot(...q) || 1; N[i] = q[0] / l; N[i + 1] = q[1] / l; N[i + 2] = q[2] / l; }
}
