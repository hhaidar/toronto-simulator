/** Turns the smoothed weather state into a cloud recipe: every number here is a continuous function of EnvState, so weather morphs instead of switching. */
import { smoothstep, type EnvState } from '../../shared/env.ts';

export interface Recipe {
  base: number; top: number; dMax: number;
  /** Cumulus: field threshold, profile gain, height cost, dome exponent. */ cu: [number, number, number, number];
  /** Sheet: field threshold, gain, thickness as a fraction of the shell, base relief in metres. */ st: [number, number, number, number];
  baseRamp: number; soft: number; gradient: number;
  eroC: [number, number, number, number]; eroS: [number, number, number, number];
  sigma: number; q: number; tauDeck: number;
  powder: number; diffuse: number; up: number; down: number;
  /** 0 open sky .. 1 closed deck. */ deck: number;
  /** How strongly lumps in the underside of a deck show. */ mottle: number;
  /** How much red the depth of a storm swallows. */ slate: number;
  /** Extra aerosol extinction per km from rain, snow or mist. */ rainHaze: number;
  /** Aerosol extinction per km of the clear atmosphere. */ mie: number;
  cirrus: number; cirrusTau: number;
  /** Curtains of rain in the distance, 0..1. */ curtain: number;
  fogOD: number; lake: number;
  /** False when nothing can be in the shell, so the march is skipped. */ any: boolean;
}

const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const sat = (x: number) => Math.min(1, Math.max(0, x));
/** Piecewise linear curve through [x, y] pairs. */
export function curve(x: number, pts: readonly (readonly [number, number])[]): number {
  if (x <= pts[0]![0]) return pts[0]![1];
  for (let i = 1; i < pts.length; i++) {
    const [x1, y1] = pts[i]!, [x0, y0] = pts[i - 1]!;
    if (x <= x1) return y0 + (y1 - y0) * ((x - x0) / (x1 - x0));
  }
  return pts[pts.length - 1]![1];
}

export function recipe(e: EnvState): Recipe {
  const c = sat(e.cloud), r = sat(e.rain), n = sat(e.snow);
  // snow clouds are bright and featureless however hard it blows
  const s = sat(e.storm) * (1 - 0.8 * smoothstep(0, 0.5, n));
  const sheet = smoothstep(0.45, 0.92, c);
  const wet = Math.max(r, n * 0.6);
  const base = Math.max(480, mix(1250, 950, sheet) - 260 * wet - 260 * s);
  const thickCu = curve(c, [[0, 700], [0.2, 1100], [0.35, 1500], [0.6, 1500], [1, 1300]]);
  const thick = mix(thickCu, 1500, sheet) + 1500 * s;
  const deck = smoothstep(0.80, 0.98, c);
  const humid = smoothstep(14, 30, e.temperature);
  return {
    base, top: base + thick, dMax: 62000,
    cu: [curve(c, [[0, 1.3], [0.08, 0.90], [0.14, 0.42], [0.25, 0.08], [0.35, 0.03], [0.5, -0.18], [0.7, -0.52], [0.85, -0.25], [1, 0.22]]) - 0.16 * s - 0.105, 2.6, mix(mix(3.3, 5.0, sheet), 3.0, s), mix(1.6, 2.4, sheet)],
    st: [curve(c, [[0.35, 1.6], [0.5, 0.95], [0.7, 0.62], [0.82, 0.30], [0.88, -0.18], [0.93, -0.32], [1, -0.55]]), mix(3.2, 2.2, sheet), mix(0.42, 0.62, s), mix(60, 210, sheet) + 330 * s],
    baseRamp: mix(45, 200, sheet) + 80 * s, soft: mix(0.055, 0.17, sheet) * mix(1, 0.7, s), gradient: mix(420, 120, sheet),
    eroC: [0.50, 0.82, 0.54, 0.34], eroS: [mix(0.55, 0.42, sheet), 0.26 + 0.10 * s, 0.14 + 0.20 * s, 0.06 + 0.08 * s],
    sigma: mix(0.078, 0.045, sheet) + 0.125 * s + 0.028 * r * (1 - s), q: mix(4.2, 9.5, sheet),
    tauDeck: 16 + 26 * wet * (1 - n * 0.75) + 105 * s,
    powder: mix(0.85, 0.35, sheet), diffuse: mix(0.27, 0.27, sheet), up: mix(0.62, 0.85, sheet), down: mix(0.20, 0.80, sheet),
    deck, mottle: sheet * (1.7 + 3.3 * s) * (1 - 0.75 * n) * (1 - 0.35 * r * (1 - s)), rainHaze: 0.16 * r + 0.42 * n + 0.10 * s + 0.035 * (1 - sheet),
    slate: s * s,
    mie: 0.030 + 0.030 * humid + 0.02 * c + 0.03 * wet,
    cirrus: curve(c, [[0, 0.60], [0.1, 0.57], [0.36, 0.36], [0.6, 0.26], [1, 0.1]]) * (1 - deck), cirrusTau: 0.62,
    curtain: deck * smoothstep(0.35, 0.9, r + 0.4 * s) * (1 - smoothstep(0, 0.3, n)),
    fogOD: 4.6 * Math.pow(sat(e.fog), 2.1), lake: 0.006 + 0.010 * humid + 0.02 * wet,
    any: c > 0.085,
  };
}
