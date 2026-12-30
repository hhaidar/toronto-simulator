/**
 * The tall compact of the early 2000s, of which half the city's students and small families still drive one: a short bonnet that runs straight on into a steep windscreen,
 * a roof one can wear a hat under, a window line that kicks up at the rear door, and an upright tail whose window opens by itself. Nobody's in particular.
 */
import { Geo, type V2 } from '../../core/geo.ts';
import { defineMaterial } from '../../core/materials.ts';
import type { Tint } from '../../shared/paint.ts';
import { arch, type Body, brim, buildBody, flap, type Look, rounds, shut, type Side } from './kit/body.ts';
import type { CarDef } from './kit/carshell.ts';
import { circle, grille, lamp, skirt, trimmings, wheels } from './kit/features.ts';
import { VM } from './kit/mats.ts';
import { mix, ramp, vault } from './kit/math.ts';
import type { WheelStyle } from './kit/parts.ts';
import type { Patch } from './kit/patch.ts';

const t = (w: number, r: number, g: number, b: number): Tint => ({ rgb: [r, g, b], w });
/** sRGB; the weights add up to 64, the number of picks a palette has. More than one in four is red, the colour they are remembered in. */
export const TALLHATCH_TINTS: Tint[] = [
  t(11, 0.52, 0.03, 0.042), t(6, 0.4, 0.026, 0.038), t(13, 0.6, 0.615, 0.63), t(5, 0.33, 0.345, 0.36), t(4, 0.17, 0.18, 0.195), t(8, 0.024, 0.025, 0.028),
  t(7, 0.86, 0.87, 0.87), t(4, 0.04, 0.12, 0.33), t(3, 0.16, 0.27, 0.42), t(3, 0.045, 0.14, 0.1),
];
/** Bare plastic round the wheels and along the sills, bleached by twenty summers. */
const CLAD = defineMaterial('vehicle.cladding', { color: [0.235, 0.24, 0.246], rough: 0.62 });

export const TALLHATCH: CarDef = {
  len: 4.35, zF: -1.31, zR: 1.29, tyreR: 0.318, tyreW: 0.205, track: 0.765, archR: 0.368,
  half: [[-2.175, 0.825], [-1.8, 0.858], [-1.31, 0.88], [-0.5, 0.866], [0.4, 0.866], [1.29, 0.884], [1.75, 0.868], [2.175, 0.822]],
  crease: [[-2.175, 0.77], [-1.75, 0.815], [-1.31, 0.846], [-0.5, 0.874], [0.5, 0.902], [1.3, 0.934], [2.175, 0.952]],
  belt: [[-2.175, 0.95], [-1.3, 0.985], [-0.9, 0.995], [0, 1.008], [0.5, 1.022], [0.76, 1.07], [1.05, 1.142], [1.4, 1.18], [2.175, 1.195]],
  sill: 0.2, ledge: [[-1.6, 0], [-1.2, 0.014], [-0.8, 0.024], [0.8, 0.028], [1.3, 0.036], [1.8, 0.045], [2.175, 0.045]],
  ledgeSoft: [[-1.2, 0.03], [0.6, 0.026], [1.2, 0.04], [2.175, 0.06]],
  glass: [0.27, 0.24], flare: [0.02, 0.18], barrel: 0.085,
  // an older hand: rounder edges than the cars of today, a flat rubbing ledge instead of a sharp pressing
  creaseSoft: 0.013, lean: 0.36, undercut: [0.007, 0.2], swage: { line: [[-1.0, 0.36], [0, 0.375], [0.9, 0.4]], deep: 0.016, over: 0.27, lip: 0.045 }, rocker: [0.27, 0.007],
  lower: [[-2.175, 0.825], [-2.02, 0.878], [-1.8, 0.925], [-1.5, 0.975], [-1.2, 1.013], [-0.95, 1.036], [0, 1.05], [2.175, 1.1]],
  crown: [[-2.175, 0.11], [-1.6, 0.11], [-0.9, 0.1], [2.175, 0.05]],
  screen: { a: [-1.2, 1.005], b: [-0.3, 1.475], sag: 0.022, bow: 0.32 },
  roof: vault([0.35, 1.553], [[-0.6, 9.5], [-0.2, 5], [0.05, 1.8], [0.35, 0], [1, -1.3], [1.6, -2.5], [2.2, -3.8]]), roofCrown: 0.055,
  nose: [[0.13, -2.04], [0.22, -2.1], [0.34, -2.142], [0.46, -2.165], [0.548, -2.174], [0.578, -2.175], [0.606, -2.16], [0.68, -2.146], [0.76, -2.118], [0.83, -2.06], [0.91, -1.92], [1.01, -1.66]],
  tail: [[0.16, 2.03], [0.27, 2.09], [0.4, 2.138], [0.5, 2.158], [0.52, 2.17], [0.62, 2.175], [0.69, 2.172], [0.708, 2.156], [0.732, 2.118], [0.76, 2.106], [0.88, 2.1], [1.0, 2.09], [1.1, 2.066], [1.2, 2.025], [1.3, 1.975], [1.372, 1.938], [1.384, 1.939], [1.42, 1.978], [1.452, 2.004], [1.488, 2.01], [1.53, 1.986], [1.62, 1.88]],
  crisp: [0.012, 0.01],
  noseBow: [0.16, 0.27], tailBow: [0.11, 0.18], cornerF: [0.36, 0.46], cornerR: [0.25, 0.33],
  edgeIn: [[-3, 0.1], [-2.175, 0.11], [-1.8, 0.14], [-1.5, 0.14], [-1.0, 0.09], [-0.5, 0.08], [0.3, 0.13], [1.2, 0.13], [1.7, 0.12], [2.175, 0.09], [3, 0.09]],
  edgeDown: [[-3, 0.07], [-2.175, 0.075], [-1.8, 0.095], [-1.5, 0.1], [-1.0, 0.08], [-0.5, 0.075], [0.3, 0.1], [1.2, 0.095], [1.7, 0.085], [2.175, 0.065], [3, 0.065]],
  fan: { x: 0.43, zf: -1.72, zr: 1.7, rf: 0.48, rr: 0.46 }, header: 0.08,
  relief: { side: (z, y) => (z > 1.6 && y > 0.42 && y < 0.8 ? 0.012 * ramp(1.62, 1.9, z) * ramp(0.73, 0.7, y) * ramp(0.44, 0.6, y) : 0) },
};

function nose(b: Body, p: Patch, side: Side, clad: boolean): void {
  const near = b.lod === 0, s = b.s, F = (l: V2[]) => b.front(l), cy = (u: number) => b.crestU(u);
  if (!b.lod) rounds(b, p, false, -1.74, [0.565, 0.612]);
  if (b.lod < 2) {
    // a narrow grille between the lamps, bumper bar, wide mouth below
    grille(b, p, near ? [[0, 0.642], [0.3, 0.645], [0.43, 0.658], [0.46, 0.69], [0.448, 0.752], [0.3, 0.764], [0, 0.768]] : [[0, 0.642], [0.455, 0.658], [0.448, 0.752], [0, 0.768]], [{ y: 0.7, h: 0.02, x: 0.432, rise: 0.004, mat: b.paint, in: 0.008 }], { depth: 0.042, wall: VM.gloss });
    grille(b, p, near ? [[0, 0.27], [0.36, 0.272], [0.45, 0.29], [0.485, 0.36], [0.45, 0.45], [0.3, 0.466], [0, 0.47]] : [[0, 0.27], [0.465, 0.29], [0.45, 0.45], [0, 0.47]], [0.32, 0.37, 0.42].map((y) => ({ y, h: 0.014, x: 0.44, rise: 0.002, mat: VM.trim, in: 0.018 })), { depth: 0.055, wall: VM.trim });
    if (near) { p.region({ poly: F([[0.56, 0.3], [0.7, 0.305], [0.75, 0.34], [0.74, 0.415], [0.66, 0.43], [0.57, 0.42]]), mat: VM.trim, inset: 0.028, wall: VM.gap }); p.region({ poly: circle(s.ux(0.655, 0.362), 0.362, 0.045, 12, 0.041), mat: VM.lens, inset: 0.014, wall: VM.chrome }); } else if (!clad) p.region({ poly: F([[0.57, 0.305], [0.735, 0.32], [0.73, 0.42], [0.58, 0.42]]), mat: VM.trim });
  } else p.region({ poly: F([[-0.1, 0.27], [0.46, 0.28], [0.43, 0.44], [-0.1, 0.446]]), mat: VM.gap });
  // large lamps, drawn back along the wing
  const u0 = s.ux(0.488, 0.73), u1 = s.uz(-1.5, 0.84), at = lamp(b, p, side, {
    u0, u1, base: VM.housing, top: (u, t) => cy(u) - mix(0.036, 0.014, t), h: (t) => mix(0.115, 0.175, ramp(0, 0.38, t)) * (1 - ramp(0.42, 1.03, t)) + 0.014 * (1 - t),
    glow: [{ t: [0.08, 0.2], f: [0.2, 0.8], mat: VM.lens, n: 2 }, { t: [0.6, 0.82], f: [0.3, 0.84], mat: 'blink', n: 2 }], eyes: [[0.21, 0.5, 0.05], [0.44, 0.52, 0.058]], block: { t: [0.06, 0.56], f: [0.14, 0.86], mat: VM.head },
  });
  if (near) shut(p, [at((s.uz(-1.76, 0.76) - u0) / (u1 - u0), -0.05), ...b.side([[-1.72, 0.7], [-1.66, 0.668], [-1.6, 0.65]])]);
}

function tail(b: Body, p: Patch, side: Side, clad: boolean): void {
  const { lod, s } = b, near = lod === 0, R = (l: V2[]) => b.rear(l);
  rounds(b, p, true, 1.66, near ? [0.51, 0.62, 0.686, 0.712, 0.752] : [0.7]);
  // the window, a pane of its own in a black frame, with handle and wiper
  const g: V2[] = [[-0.08, 1.07], [0.4, 1.068], [0.6, 1.078], [0.622, 1.11], [0.575, 1.31], [0.54, 1.35], [0.3, 1.36], [-0.08, 1.362]];
  if (near) {
    p.region({ poly: R(g), mat: VM.gloss }); p.region({ poly: R([[-0.08, 1.1], [0.4, 1.098], [0.565, 1.106], [0.582, 1.13], [0.545, 1.3], [0.52, 1.326], [0.3, 1.336], [-0.08, 1.338]]), mat: VM.glass });
    p.region({ poly: R([[-0.08, 1.078], [0.06, 1.078], [0.07, 1.094], [-0.08, 1.094]]), mat: VM.trim });
  } else p.region({ poly: R(lod === 1 ? [g[0]!, g[2]!, g[3]!, g[4]!, g[7]!] : [g[0]!, g[3]!, g[5]!, g[7]!]), mat: VM.glass });
  // tall narrow lamps up the corners: red, amber, white
  const u0 = s.uz(1.93, 1.0), u1 = s.ux(0.655, 1.0, true); lamp(b, p, side, {
    u0, u1, base: near ? VM.red2 : VM.tail, top: (_, t) => 1.335 - 0.012 * t, h: (t) => 0.47 + 0.075 * t, n: 5,
    glow: [{ t: [0.16, 0.86], f: [0.56, 0.95], mat: VM.tail, n: 3 }, { t: [0.16, 0.86], f: [0.3, 0.5], mat: 'blink', n: 3 }, { t: [0.16, 0.86], f: [0.08, 0.25], mat: VM.back, n: 3 }], block: { t: [0.05, 0.95], f: [0.36, 0.98], mat: VM.tail },
  });
  if (lod < 2) for (const y of near ? [1.385, 1.418, 1.462] : [1.385, 1.45]) p.line(R([[-0.08, y], [0.2, y], [0.4, y], [0.52, y]])); // the lip of the roof needs edges of its own, or it is hit here and missed there
  if (!near) return;
  p.region({ poly: R([[-0.08, 1.428], [0.15, 1.426], [0.15, 1.441], [-0.08, 1.443]]), mat: VM.stop });
  p.region({ poly: R([[-0.08, 0.782], [0.21, 0.782], [0.25, 0.802], [0.265, 0.972], [0.225, 0.99], [-0.08, 0.99]]), mat: b.paint, inset: 0.028, wall: b.paint });
  p.region({ poly: R([[0.27, 0.995], [0.27, 1.018], [-0.08, 1.02], [-0.08, 0.997]]), mat: VM.trim });
  p.region({ poly: R(clad ? [[0.62, 0.455], [0.78, 0.46], [0.78, 0.49], [0.62, 0.487]] : [[0.6, 0.385], [0.77, 0.39], [0.77, 0.42], [0.6, 0.417]]), mat: VM.red2 });
  if (clad) p.region({ poly: R([[0.5, 0.25], [0.46, 0.345], [-0.08, 0.35], [-0.08, 0.25]]), mat: VM.gap, inset: 0.03, wall: VM.trim });
  // the gate stands on the bumper
  shut(p, R([[-0.08, 0.742], [0.3, 0.742], [0.58, 0.744], [0.635, 0.775], [0.65, 0.85]]));
  shut(p, b.side([[1.98, 0.845], [1.93, 0.765], [1.8, 0.735], [1.66, 0.72]]));
}
/** Grey plastic: both bumpers up to the middle, the arches, the sills. */
function cladding(b: Body, p: Patch): void {
  const { d, s, lod } = b;
  if (lod === 2) { p.region({ poly: b.side([[-1.95, 0.1], [1.95, 0.1], [1.95, 0.4], [-1.95, 0.4]]), mat: CLAD }); p.region({ poly: b.front([[-0.1, 0.1], [0.8, 0.1], [0.8, 0.46], [-0.1, 0.46]]), mat: CLAD }); p.region({ poly: b.rear([[0.8, 0.1], [0.8, 0.46], [-0.1, 0.46], [-0.1, 0.1]]), mat: CLAD }); return; }
  const n = lod ? 8 : 12, w = 0.05, ring = (z: number) => [...b.side(arch(b, z, w, n, 0.2, 0.2)), ...b.side(arch(b, z, -0.05, 6, 0.2, 0.2)).reverse()];
  skirt(b, p, -0.05, s.uz(-1.6, 0.35), (u) => 0.478 + 0.012 * ramp(0.7, 1.2, u), CLAD); skirt(b, p, s.uz(1.58, 0.4), s.uEnd + 0.06, () => 0.525, CLAD);
  p.region({ poly: b.side([[d.zF, 0.12], [d.zR, 0.12], [d.zR, 0.36], [0, 0.345], [d.zF, 0.35]]), mat: CLAD }).region({ poly: ring(d.zF), mat: CLAD }).region({ poly: ring(d.zR), mat: CLAD });
}

const look = (clad: boolean): Look => ({
  def: TALLHATCH, low: { chin: 0.175, tail: 0.215 }, paint: { body: VM.paint },
  window: { frame: 0.05, rear: [[1.72, 0.05], [1.7, 0.36], [1.5, 1]], pillars: [[0.1, 0.075, 0.08], [0.98, 0.06, -0.14]], trim: VM.gloss },
  doors: [
    [[-0.8, 0.99], [-0.825, 0.89], [-0.835, 0.74], [-0.825, 0.57], [-0.79, 0.41], [-0.73, 0.287], [-0.5, 0.281], [-0.2, 0.279], [0.3, 0.279], [0.72, 0.281], [0.83, 0.305], [0.875, 0.39], [0.91, 0.52], [0.985, 0.67], [1.09, 0.82], [1.16, 0.94], [1.18, 1.03], [1.185, 1.15]],
    [[0.1, 1.01], [0.107, 0.89], [0.11, 0.72], [0.107, 0.52], [0.1, 0.28]],
  ],
  hood: { face: [[0, 0.787], [0.25, 0.783], [0.45, 0.773], [0.52, 0.778], [0.585, 0.795]], top: [[0.7, -1.78], [0.725, -1.55], [0.735, -1.35], [0.73, -1.15], [0.715, -1.012]] },
  screen: { pillar: 0.055, z0: -1.13, z1: -0.29, cowl: 0.042 }, ditch: true, frameSeam: 0.026, upper: 0.07, ends: 0.14,
  belt(b, p, side) {
    if (clad) cladding(b, p); else { if (!b.lod) skirt(b, p, -0.05, b.s.uz(-1.7, 0.25), (u) => 0.235 + 0.015 * ramp(0.7, 1.1, u)); p.region({ poly: b.rear([[0.82, 0.1], [0.81, 0.33], [0.72, 0.365], [-0.08, 0.37], [-0.08, 0.1]]), mat: VM.trim, ...(b.lod ? {} : { inset: 0.01, wall: VM.gap }) }); }
    nose(b, p, side, clad); tail(b, p, side, clad); if (side < 0 && !b.lod) flap(b, p, 1.6, 0.96, 0.15, 0.14, b.paint);
  },
  over(b, p) { if (!b.lod) brim(b, p, true, false, 0.66, [0.05]); },
});
const PLAIN = look(false), CLADDED = look(true), WHEEL: WheelStyle = { r: 0.318, w: 0.205, rim: 0.215, kind: 'five', own: true }, CAPS: WheelStyle = { r: 0.318, w: 0.205, rim: 0.215, kind: 'steel', cap: true };

export function tallhatch(lod: number, clad = false): Geo {
  const g = new Geo(), b = buildBody(clad ? CLADDED : PLAIN, lod, g); wheels(b, g, clad ? CAPS : WHEEL);
  trimmings(b, g, {
    body: VM.paint, reg: 'AVKT 472', mirror: { z: -0.68, y: 1.025, size: [0.19, 0.14, 0.12], round: 14, mat: clad ? VM.trim : VM.paint }, handles: { z: [-0.09, 0.93], up: 0.03, mat: clad ? VM.trim : VM.paint },
    plateF: 0.53, plateR: 0.886, sink: 0.012, wipers: { z0: -1.13, bow: 0.32, x: [[-0.55, 0.31], [-0.02, 0.64]], blade: [0.61, 0.48] },
  });
  return g;
}
export const tallhatchClad = (lod: number): Geo => tallhatch(lod, true);
