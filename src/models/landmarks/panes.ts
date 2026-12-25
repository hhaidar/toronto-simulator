/**
 * Clear glass in front of rooms that are really built. A landmark hands such panes over as a mesh of their own (`panes` in LandmarkBuild) with what `pane` returns as material and
 * pane numbers as uv: u and v grow by 1 from joint to joint. src/world/clearglass.ts draws them over the finished picture: nothing behind them blurs, and they cost no rays.
 * They stay out of `far`: daylight gets in.
 */
type RGB = readonly [number, number, number];
/** A street the glass looks out on, along the front from its left to its right end as seen from there, world x and z: what stands opposite is mirrored. */
export type Street = readonly [x0: number, z0: number, x1: number, z1: number];
export interface Pane {
  /** Usual width and height of a pane, half the width of the joints beside and above it, metres. */ size: readonly [number, number]; joint: readonly [number, number];
  /** sRGB: what the joints are made of, the shade of the glass itself. */ metal: RGB; tint: RGB;
  /** How much it mirrors straight on (coated double glazing 0.15), how much of what is behind gets through. */ mirror: number; clear: number;
  /** No two panes hang quite the same (radians), and each is a little cushioned. */ tilt?: number; bulge?: number;
  street?: Street; /** Behind it lies a dark shaft: from in there it mirrors nothing. */ dark?: boolean;
}
const kinds: Pane[] = [];
/** Register at module scope. */
export const pane = (p: Pane): number => kinds.push(p) - 1;
export const paneKinds = (): readonly Pane[] => kinds;
