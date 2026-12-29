/** Five-door compact hatchback. */
import { Geo, type V2 } from '../../core/geo.ts';
import { type Body, brim, buildBody, flap, type Look, rounds, shut, type Side } from './kit/body.ts';
import type { CarDef } from './kit/carshell.ts';
import { circle, grille, lamp, skirt, trimmings, wheels } from './kit/features.ts';
import { VM } from './kit/mats.ts';
import { mix, ramp, vault } from './kit/math.ts';
import type { WheelStyle } from './kit/parts.ts';
import type { Patch } from './kit/patch.ts';

export const HATCH: CarDef = {
  len: 4.27, zF: -1.3, zR: 1.32, tyreR: 0.322, tyreW: 0.21, track: 0.77, archR: 0.37,
  half: [[-2.135, 0.838], [-1.75, 0.868], [-1.3, 0.887], [-0.5, 0.874], [0.4, 0.874], [1.32, 0.892], [1.75, 0.876], [2.135, 0.83]],
  crease: [[-2.135, 0.735], [-1.7, 0.78], [-1.3, 0.815], [-0.5, 0.848], [0.5, 0.878], [1.4, 0.908], [2.135, 0.925]],
  belt: [[-2.135, 0.92], [-1.2, 0.948], [-0.8, 0.955], [0, 0.978], [1, 1.018], [1.6, 1.065], [2.135, 1.09]],
  sill: 0.185, ledge: [[-1.5, 0], [-1.1, 0.014], [-0.7, 0.024], [0.8, 0.028], [1.3, 0.045], [1.8, 0.06], [2.135, 0.06]],
  ledgeSoft: [[-1.1, 0.03], [0.9, 0.026], [1.4, 0.05], [2.135, 0.08]],
  glass: [0.35, 0.3], flare: [0.017, 0.17],
  creaseSoft: 0.01, lean: 0.4, undercut: [0.009, 0.2], swage: { line: [[-1.0, 0.3], [-0.4, 0.322], [0.3, 0.37], [0.9, 0.44]], deep: 0.021, over: 0.28, lip: 0.036 }, rocker: [0.245, 0.008],
  lower: [[-2.135, 0.798], [-1.97, 0.85], [-1.75, 0.893], [-1.4, 0.94], [-1.1, 0.968], [-0.85, 0.986], [0, 1.0], [2.135, 1.05]],
  crown: [[-2.135, 0.1], [-1.6, 0.1], [-0.9, 0.1], [2.135, 0.05]],
  screen: { a: [-1.14, 0.955], b: [-0.24, 1.4], sag: 0.018, bow: 0.33 },
  roof: vault([0.3, 1.467], [[-0.6, 10], [-0.2, 5.5], [0.05, 2], [0.3, 0], [0.8, -1.7], [1.3, -3.3], [1.85, -5], [2.2, -6]]), roofCrown: 0.06,
  nose: [[0.12, -2.01], [0.2, -2.07], [0.235, -2.092], [0.3, -2.104], [0.42, -2.12], [0.54, -2.132], [0.58, -2.135], [0.612, -2.123], [0.68, -2.11], [0.74, -2.09], [0.8, -2.045], [0.88, -1.92], [0.98, -1.64]],
  tail: [[0.15, 1.99], [0.25, 2.045], [0.36, 2.085], [0.44, 2.1], [0.458, 2.116], [0.56, 2.13], [0.62, 2.135], [0.662, 2.13], [0.678, 2.114], [0.704, 2.072], [0.73, 2.058], [0.84, 2.052], [0.95, 2.046], [1.02, 2.034], [1.055, 2.016], [1.14, 1.965], [1.22, 1.905], [1.282, 1.872], [1.292, 1.873], [1.328, 1.912], [1.36, 1.934], [1.395, 1.93], [1.45, 1.9], [1.53, 1.82]],
  crisp: [0.01, 0.008],
  noseBow: [0.15, 0.25], tailBow: [0.1, 0.17], cornerF: [0.34, 0.45], cornerR: [0.25, 0.34],
  edgeIn: [[-3, 0.085], [-2.135, 0.09], [-1.8, 0.13], [-1.5, 0.135], [-1.0, 0.09], [-0.5, 0.075], [0.3, 0.13], [1.2, 0.12], [1.6, 0.11], [2.135, 0.08], [3, 0.08]],
  edgeDown: [[-3, 0.055], [-2.135, 0.06], [-1.8, 0.09], [-1.5, 0.1], [-1.0, 0.08], [-0.5, 0.07], [0.3, 0.095], [1.2, 0.09], [1.6, 0.08], [2.135, 0.06], [3, 0.06]],
  fan: { x: 0.43, zf: -1.7, zr: 1.66, rf: 0.48, rr: 0.48 },
  relief: {
    top: (x, z) => 0.012 * ramp(hoodLine(z) + 0.035, hoodLine(z) - 0.035, x) * ramp(-2.1, -1.85, z) * ramp(-0.98, -1.16, z),
    // the edge of the bumper runs on round the corner to the wheel
    side: (z, y) => (z > 1.55 && y > 0.4 && y < 0.75 ? 0.012 * ramp(1.58, 1.88, z) * ramp(0.7, 0.672, y) * ramp(0.42, 0.58, y) : 0),
  },
};
/** Raised centre panel of the hood: half width at z. */
function hoodLine(z: number) { return 0.5 + 0.11 * (z + 1.2); }

function nose(b: Body, p: Patch, side: Side): void {
  const near = b.lod === 0, s = b.s, F = (l: V2[]) => b.front(l), cy = (u: number) => b.crestU(u);
  if (near) skirt(b, p, -0.05, s.uz(-1.68, 0.25), (u) => 0.232 + 0.02 * ramp(0.7, 1.1, u));
  if (near) rounds(b, p, false, -1.7, [0.57, 0.618]);
  if (b.lod < 2) {
    // slim gloss bar between the lamps, tall mouth in the bumper
    p.region({ poly: F(near ? [[-0.08, 0.652], [0.3, 0.654], [0.45, 0.664], [0.47, 0.716], [0.3, 0.725], [-0.08, 0.727]] : [[-0.1, 0.652], [0.45, 0.662], [0.47, 0.716], [-0.1, 0.727]]), mat: VM.gloss, ...(near ? { inset: 0.01, wall: VM.gap } : {}) });
    if (near) p.region({ poly: F([[-0.08, 0.676], [0.3, 0.678], [0.458, 0.686], [0.461, 0.697], [0.3, 0.69], [-0.08, 0.688]]), mat: VM.chrome });
    grille(b, p, near ? [[0, 0.268], [0.4, 0.27], [0.54, 0.285], [0.59, 0.32], [0.55, 0.44], [0.5, 0.525], [0.4, 0.545], [0, 0.55]] : [[0, 0.27], [0.57, 0.29], [0.52, 0.53], [0, 0.55]],
      [[0.325, 0.575], [0.38, 0.556], [0.435, 0.538], [0.49, 0.512]].map(([y, x]) => ({ y: y!, h: 0.016, x: x!, rise: 0.003, mat: VM.trim, in: 0.02 })), { depth: 0.055, wall: VM.gloss });
    if (near) {
      // corner pockets that open towards the wheel, a round fog lamp in each
      p.region({ poly: F([[0.655, 0.3], [0.755, 0.31], [0.805, 0.345], [0.82, 0.43], [0.815, 0.5], [0.79, 0.505], [0.7, 0.44], [0.645, 0.36]]), mat: VM.trim, inset: 0.03, wall: VM.gloss });
      p.region({ poly: circle(s.ux(0.728, 0.365), 0.365, 0.034, 10, 0.03), mat: VM.lens, inset: 0.014, wall: VM.chrome });
    } else p.region({ poly: F([[0.655, 0.305], [0.8, 0.335], [0.815, 0.5], [0.68, 0.41]]), mat: VM.trim });
  } else p.region({ poly: F([[-0.1, 0.27], [0.58, 0.29], [0.52, 0.54], [-0.1, 0.55]]), mat: VM.gap });
  const u0 = s.ux(0.488, 0.7), u1 = s.uz(-1.5, 0.78);
  const at = lamp(b, p, side, {
    u0, u1, base: VM.housing, top: (u, t) => cy(u) - mix(0.04, 0.018, t), h: (t) => mix(0.088, 0.142, ramp(0, 0.42, t)) * (1 - ramp(0.5, 1.02, t)) + 0.012 * (1 - t),
    glow: [{ t: [0.05, 0.44], f: [0.8, 0.92], mat: VM.head, n: 3 }, { t: [0.4, 0.46], f: [0.12, 0.8], mat: VM.head, n: 1 }, { t: [0.58, 0.8], f: [0.4, 0.82], mat: 'blink', n: 2 }],
    eyes: [[0.17, 0.42, 0.04], [0.52, 0.42, 0.034]], block: { t: [0.06, 0.52], f: [0.12, 0.85], mat: VM.head },
  });
  if (near) shut(p, [at((s.uz(-1.74, 0.72) - u0) / (u1 - u0), -0.05), ...b.side([[-1.68, 0.685], [-1.6, 0.67], [-1.52, 0.665]])]);
}

function tail(b: Body, p: Patch, side: Side): void {
  const { lod, s } = b, near = lod === 0, R = (l: V2[]) => b.rear(l);
  rounds(b, p, true, 1.6, near ? [0.448, 0.59, 0.655, 0.682, 0.728] : [0.655, 0.71]);
  if (near) {
    // black lower part with the reflectors in it, a finned middle, exhaust finishers
    p.region({ poly: R([[0.83, 0.1], [0.825, 0.33], [0.77, 0.37], [0.7, 0.438], [0.3, 0.442], [-0.08, 0.442], [-0.08, 0.1]]), mat: VM.trim, inset: 0.01, wall: VM.gap });
    p.region({ poly: R([[0.33, 0.238], [0.29, 0.355], [-0.08, 0.355], [-0.08, 0.238]]), mat: VM.gap, inset: 0.035, wall: VM.trim });
    p.region({ poly: R([[0.6, 0.262], [0.58, 0.318], [0.42, 0.322], [0.41, 0.262]]), mat: VM.gap, inset: 0.02, wall: VM.chrome });
    p.region({ poly: R([[0.75, 0.35], [0.705, 0.395], [0.53, 0.398], [0.52, 0.366], [0.7, 0.35]]), mat: VM.red2 });
  } else p.region({ poly: R(lod ? (lod === 1 ? [[0.82, 0.1], [0.81, 0.33], [0.7, 0.43], [-0.1, 0.44], [-0.1, 0.1]] : [[0.8, 0.1], [0.72, 0.42], [-0.1, 0.43], [-0.1, 0.1]]) : []), mat: VM.trim });
  const g: V2[] = [[-0.08, 1.055], [0.4, 1.053], [0.6, 1.063], [0.625, 1.1], [0.56, 1.245], [0.52, 1.272], [0.3, 1.28], [-0.08, 1.282]];
  if (near) { p.region({ poly: R(g), mat: VM.gloss }); p.region({ poly: R([[-0.08, 1.073], [0.4, 1.071], [0.575, 1.081], [0.592, 1.11], [0.535, 1.232], [0.5, 1.252], [0.3, 1.26], [-0.08, 1.262]]), mat: VM.glass }); }
  else p.region({ poly: R(lod === 1 ? [g[0]!, g[2]!, g[3]!, g[4]!, g[7]!] : [g[0]!, g[3]!, g[5]!, g[7]!]), mat: VM.glass });
  const u0 = s.uz(1.83, 0.9), u1 = s.ux(0.4, 0.9, true);
  lamp(b, p, side, {
    u0, u1, base: near ? VM.red2 : VM.tail, top: (_, t) => 1.0 - 0.012 * ramp(0.2, 1, t), h: (t) => 0.05 + 0.115 * ramp(0, 0.35, t) - 0.055 * ramp(0.5, 0.75, t),
    glow: [{ t: [0.1, 0.96], f: [0.74, 0.88], mat: VM.tail, n: 5 }, { t: [0.4, 0.54], f: [0.14, 0.74], mat: VM.tail, n: 1 }, { t: [0.77, 0.95], f: [0.16, 0.6], mat: VM.tail, n: 1 }, { t: [0.2, 0.37], f: [0.2, 0.6], f1: [0.16, 0.58], mat: 'blink', n: 1 }, { t: [0.59, 0.74], f: [0.16, 0.6], mat: VM.back, n: 1 }],
    block: { t: [0.05, 1], f: [0, 1], mat: VM.tail },
  });
  if (lod < 2) for (const y of near ? [1.03, 1.365] : [1.3, 1.355]) p.line(R([[-0.08, y], [0.2, y], [0.4, y], [0.56, y]])); // the lip of the roof needs edges of its own, or it is hit here and missed there
  if (!near) return;
  rounds(b, p, true, 1.71, [1.293, 1.326]);
  p.region({ poly: R([[-0.08, 1.34], [0.13, 1.34], [0.13, 1.353], [-0.08, 1.354]]), mat: VM.stop });
  p.region({ poly: R([[-0.08, 0.738], [0.2, 0.738], [0.235, 0.756], [0.255, 0.892], [0.215, 0.91], [-0.08, 0.91]]), mat: b.paint, inset: 0.028, wall: b.paint });
  shut(p, R([[-0.08, 0.713], [0.3, 0.713], [0.57, 0.716], [0.64, 0.765], [0.66, 0.87]]));
  shut(p, b.side([[1.95, 0.85], [1.92, 0.765], [1.83, 0.716], [1.68, 0.695]]));
}

export const HATCH_LOOK: Look = {
  def: HATCH, low: { chin: 0.165, tail: 0.205 }, paint: { body: VM.paint },
  window: { frame: 0.05, rear: [[1.6, 0.05], [1.57, 0.34], [1.34, 1]], pillars: [[0.12, 0.08, 0.1], [0.98, 0.05, -0.2]], trim: VM.gloss },
  doors: [
    [[-0.76, 0.95], [-0.785, 0.86], [-0.795, 0.72], [-0.785, 0.55], [-0.75, 0.38], [-0.69, 0.256], [-0.5, 0.25], [-0.2, 0.248], [0.3, 0.248], [0.74, 0.25], [0.86, 0.275], [0.905, 0.36], [0.94, 0.5], [1.0, 0.63], [1.1, 0.77], [1.19, 0.88], [1.215, 0.96], [1.22, 1.03]],
    [[0.12, 0.98], [0.127, 0.86], [0.13, 0.7], [0.127, 0.5], [0.12, 0.25]],
  ],
  hood: { face: [[0, 0.745], [0.25, 0.744], [0.475, 0.738], [0.57, 0.752], [0.66, 0.775]], top: [[0.7, -1.72], [0.73, -1.5], [0.745, -1.3], [0.742, -1.1], [0.732, -1.0]] },
  screen: { pillar: 0.055, z0: -1.07, z1: -0.23, cowl: 0.075 },
  ditch: true, frameSeam: 0.026, upper: 0.07, ends: 0.14,
  belt(b, p, side) { nose(b, p, side); tail(b, p, side); if (side > 0 && !b.lod) flap(b, p, 1.56, 0.92, 0.14, 0.13, b.paint); },
  over(b, p) { if (b.lod) return; brim(b, p, true, false, 0.66, [0.05]); for (const o of [-0.045, 0.045]) p.line([-1.95, -1.7, -1.45, -1.2].map((z) => [hoodLine(z) + o, z])); },
};
export const HATCH_WHEEL: WheelStyle = { r: 0.322, w: 0.21, rim: 0.222, kind: 'five', own: true };

export function hatch(lod: number): Geo {
  const g = new Geo(), b = buildBody(HATCH_LOOK, lod, g);
  wheels(b, g, HATCH_WHEEL);
  trimmings(b, g, {
    body: VM.paint, reg: 'BXPT 835', mirror: { z: -0.62, y: 0.978, size: [0.195, 0.135, 0.12], round: 14 }, handles: { z: [-0.06, 0.98], up: 0.034 },
    plateF: 0.44, plateR: 0.824, sink: 0.012, wipers: { z0: -1.07, bow: 0.33, x: [[-0.55, 0.31], [-0.02, 0.64]], blade: [0.61, 0.48] }, fin: 1.6,
  });
  return g;
}
export const hatchLods = () => [0, 1, 2].map(hatch);
