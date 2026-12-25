/** Materials used by the landmarks. Shared basics come from M; only what the city does not already have is added here. */
import { defineMaterial, Emit, M } from '../../core/materials.ts';

export { M, Emit };

/** Glazing whose rooms may be lit after dark. Pick per window with `litGlass`. */
export const GL = {
  dark: defineMaterial('lm.glass.dark', { color: [0.05, 0.06, 0.07], rough: 0.05, glass: true, noSnow: true }),
  dim: defineMaterial('lm.glass.dim', { color: [0.06, 0.065, 0.07], rough: 0.05, glass: true, noSnow: true, emissive: [1, 0.72, 0.42], emit: 0.35, channel: Emit.Interior }),
  warm: defineMaterial('lm.glass.warm', { color: [0.07, 0.07, 0.065], rough: 0.05, glass: true, noSnow: true, emissive: [1, 0.76, 0.48], emit: 1.1, channel: Emit.Interior }),
  cool: defineMaterial('lm.glass.cool', { color: [0.07, 0.085, 0.09], rough: 0.05, glass: true, noSnow: true, emissive: [0.9, 0.95, 1], emit: 0.9, channel: Emit.Interior }),
  /** Entrance halls, shopfronts. */ lobby: defineMaterial('lm.glass.lobby', { color: [0.08, 0.085, 0.085], rough: 0.04, glass: true, noSnow: true, emissive: [1, 0.84, 0.62], emit: 1.7, channel: Emit.Interior }),
  /** Pale greenish structural glazing. */ clear: defineMaterial('lm.glass.clear', { color: [0.16, 0.2, 0.2], rough: 0.05, glass: true, noSnow: true, emissive: [1, 0.86, 0.66], emit: 0.8, channel: Emit.Interior }),
  /** Frameless guards and canopies: pale, see-through looking. */ rail: defineMaterial('lm.glass.rail', { color: [0.4, 0.48, 0.48], rough: 0.05, glass: true, noSnow: true }),
};
export const litGlass = (r: number): number => (r < 0.42 ? GL.dark : r < 0.66 ? GL.dim : r < 0.93 ? GL.warm : GL.cool);

export const L = {
  bronze: defineMaterial('lm.bronze', { color: [0.2, 0.14, 0.09], rough: 0.42, metal: 0.85 }),
  brass: defineMaterial('lm.brass', { color: [0.66, 0.555, 0.375], rough: 0.3, metal: 1 }),
  frameDark: defineMaterial('lm.frame.dark', { color: [0.09, 0.1, 0.1], rough: 0.5, metal: 0.4 }),
  frameWhite: defineMaterial('lm.frame.white', { color: [0.82, 0.82, 0.79], rough: 0.5 }),
  frameGreen: defineMaterial('lm.frame.green', { color: [0.12, 0.2, 0.16], rough: 0.55 }),
  alu: defineMaterial('lm.aluminium', { color: [0.76, 0.77, 0.78], rough: 0.38, metal: 0.8 }),
  panelWhite: defineMaterial('lm.panel.white', { color: [0.86, 0.86, 0.84], rough: 0.42 }),
  panelGrey: defineMaterial('lm.panel.grey', { color: [0.6, 0.61, 0.61], rough: 0.5, metal: 0.2 }),
  steelWhite: defineMaterial('lm.steel.white', { color: [0.87, 0.88, 0.87], rough: 0.4, coat: 0.25 }),
  slateRoof: defineMaterial('lm.roof.slate', { color: [0.25, 0.26, 0.28], rough: 0.8 }),
  graniteDark: defineMaterial('lm.granite.dark', { color: [0.2, 0.2, 0.21], rough: 0.32, tex: 'granite' }),
  stoneDark: defineMaterial('lm.stone.soffit', { color: [0.42, 0.39, 0.34], rough: 0.9, tex: 'limestone' }),
  letterWhite: defineMaterial('lm.letter.white', { color: [0.92, 0.92, 0.9], rough: 0.45, emissive: [1, 0.97, 0.92], emit: 3.2, channel: Emit.Night }),
  led: defineMaterial('lm.led', { color: [0.8, 0.8, 0.82], rough: 0.4, emissive: [1, 1, 1], emit: 5, channel: Emit.Led, noSnow: true }),
};
