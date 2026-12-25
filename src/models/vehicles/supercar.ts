/**
 * A mid-engined sports car of our own drawing: the cabin far forward and barely higher than the wheels, a wedge of a nose, air for the engine through the
 * flanks behind the doors, the engine under a dark louvred cover. It belongs to no maker and wears no badge.
 */
import { Geo, type V2 } from '../../core/geo.ts';
import { type Body, buildBody, type Look, shut, type Side } from './kit/body.ts';
import type { CarDef } from './kit/carshell.ts';
import { circle, lamp, skirt, trimmings, wheels } from './kit/features.ts';
import { VM } from './kit/mats.ts';
import { mix, ramp, ribbon } from './kit/math.ts';
import { stopLamp, type WheelStyle } from './kit/parts.ts';
import type { Patch } from './kit/patch.ts';

const WEDGE: CarDef = {
  len: 4.58, zF: -1.27, zR: 1.42, tyreR: 0.348, tyreW: 0.29, track: 0.815, archR: 0.372,
  half: [[-2.29, 0.88], [-1.9, 0.94], [-1.27, 0.975], [-0.6, 0.938], [0.1, 0.94], [0.8, 0.978], [1.42, 0.996], [1.9, 0.98], [2.29, 0.935]],
  crease: [[-2.29, 0.54], [-1.9, 0.68], [-1.6, 0.775], [-1.27, 0.812], [-0.8, 0.79], [0.1, 0.79], [0.8, 0.845], [1.42, 0.9], [2.0, 0.89], [2.29, 0.87]],
  belt: [[-2.29, 0.7], [-1.6, 0.85], [-1.27, 0.87], [-0.85, 0.85], [0, 0.858], [0.6, 0.885], [1.2, 0.94], [1.8, 0.955], [2.29, 0.94]],
  sill: 0.135, tuck: 0.07, ledge: [[-1.3, 0], [-0.9, 0.02], [-0.5, 0.04], [0.3, 0.06], [0.8, 0.12], [1.3, 0.16], [2.0, 0.12], [2.29, 0.08]],
  ledgeSoft: [[-1.0, 0.03], [0.3, 0.035], [0.9, 0.08], [1.5, 0.13], [2.29, 0.12]],
  glass: [0.62, 0.5], flare: [0.03, 0.2], creaseSoft: 0.018, lean: 0.42, barrel: 0.12, hollow: 0.026,
  lower: [[-2.29, 0.485], [-2.12, 0.57], [-1.85, 0.65], [-1.55, 0.718], [-1.27, 0.768], [-0.95, 0.8], [-0.6, 0.82], [0.4, 0.85], [1.2, 0.9], [1.8, 0.94], [2.1, 0.965], [2.29, 0.97]],
  crown: [[-2.29, 0.1], [-1.95, 0], [-1.6, -0.08], [-1.27, -0.1], [-0.95, -0.04], [-0.7, 0.01], [0.4, 0.03], [1.42, -0.02], [2.29, 0.03]],
  screen: { a: [-1.03, 0.79], b: [-0.2, 1.125], sag: 0.028, bow: 0.4 },
  roof: [[-0.4, 1.115], [-0.1, 1.153], [0.12, 1.165], [0.4, 1.158], [0.8, 1.118], [1.2, 1.056], [1.6, 0.985]], roofCrown: 0.09,
  back: { a: [0.5, 1.15], b: [1.95, 0.945], sag: 0.03, bow: 0.12, soft: 0.2 },
  nose: [[0.1, -2.15], [0.17, -2.23], [0.26, -2.28], [0.34, -2.29], [0.41, -2.278], [0.47, -2.24], [0.54, -2.17], [0.62, -2.07], [0.7, -1.96], [0.8, -1.82], [0.95, -1.6]],
  tail: [[0.14, 2.06], [0.24, 2.13], [0.38, 2.19], [0.54, 2.232], [0.7, 2.25], [0.82, 2.262], [0.9, 2.28], [0.96, 2.29], [1.05, 2.24]],
  noseBow: [0.2, 0.26], tailBow: [0.12, 0.2], cornerF: [0.46, 0.56], cornerR: [0.32, 0.38],
  edgeIn: [[-2.29, 0.2], [-1.75, 0.15], [-1.27, 0.11], [-1.0, 0.09], [-0.6, 0.07], [0.3, 0.1], [0.9, 0.14], [1.6, 0.13], [2.29, 0.09]],
  edgeDown: [[-2.29, 0.09], [-1.75, 0.07], [-1.27, 0.06], [-1.0, 0.06], [-0.6, 0.06], [0.3, 0.07], [1.0, 0.09], [1.7, 0.08], [2.29, 0.05]],
  fan: { x: 0.52, zf: -1.86, zr: 1.86, rf: 0.5, rr: 0.44 },
};

function front(b: Body, p: Patch, side: Side): void {
  const near = !b.lod, s = b.s, F = (l: V2[]) => b.front(l), cy = (u: number) => b.crestU(u);
  // a splitter, and two mouths that feed the radiators, each with a blade of body colour across it
  if (b.lod < 2) {
    if (near) skirt(b, p, -0.05, s.uz(-1.66, 0.2), (u) => 0.155 + 0.01 * ramp(0.7, 1.1, u), VM.gloss);
    p.region({ poly: F(near ? [[0.24, 0.205], [0.6, 0.2], [0.79, 0.215], [0.83, 0.26], [0.8, 0.36], [0.72, 0.405], [0.46, 0.38], [0.33, 0.31]] : [[0.24, 0.205], [0.8, 0.21], [0.8, 0.38], [0.44, 0.37]]), mat: VM.gap, inset: near ? 0.07 : 0, wall: VM.trim });
    if (near) { p.region({ poly: F([[0.36, 0.285], [0.55, 0.292], [0.8, 0.305], [0.805, 0.328], [0.55, 0.315], [0.385, 0.309]]), mat: VM.gloss, inset: 0.02, wall: VM.gap }); p.region({ poly: F([[-0.08, 0.2], [0.17, 0.2], [0.24, 0.24], [0.2, 0.265], [-0.08, 0.262]]), mat: VM.gap, inset: 0.04, wall: VM.trim }); }
  } else p.region({ poly: F([[0.24, 0.2], [0.8, 0.21], [0.8, 0.38], [0.44, 0.37]]), mat: VM.gap });
  // narrow lamps drawn back along the wing, with a bright hook at their inner end
  const u0 = s.ux(0.52, 0.52), u1 = s.uz(-1.56, 0.7);
  lamp(b, p, side, {
    u0, u1, base: VM.housing, top: (u, t) => cy(u) - mix(0.03, 0.018, t), h: (t) => mix(0.05, 0.082, ramp(0, 0.35, t)) * (1 - ramp(0.45, 1.04, t)) + 0.006,
    glow: [{ t: [0.03, 0.82], f: [0.72, 0.92], f1: [0.55, 0.92], mat: VM.head, n: 7 }, { t: [0.03, 0.1], f: [0.1, 0.72], mat: VM.head, n: 1 }, { t: [0.5, 0.72], f: [0.12, 0.42], mat: 'blink', n: 2 }],
    eyes: [[0.22, 0.38, 0.022], [0.38, 0.38, 0.022]], block: { t: [0.04, 0.6], f: [0.12, 0.92], mat: VM.head },
  });
}
function flank(b: Body, p: Patch): void {
  const near = !b.lod;
  if (b.lod < 2) p.region({ poly: b.side(near ? [[-0.86, 0.12], [1.02, 0.12], [1.0, 0.2], [0.8, 0.225], [0.2, 0.2], [-0.84, 0.185]] : [[-0.86, 0.1], [1.02, 0.1], [0.98, 0.215], [-0.84, 0.185]]), mat: VM.gloss });
  // the big opening behind the door: its front edge lies in the door, its upper one runs up into the haunch
  p.region({ poly: b.side(near ? [[0.6, 0.36], [0.76, 0.33], [0.9, 0.4], [0.93, 0.55], [0.99, 0.7], [1.0, 0.775], [0.9, 0.79], [0.74, 0.735], [0.62, 0.6], [0.58, 0.46]] : [[0.6, 0.35], [0.9, 0.38], [1.0, 0.78], [0.74, 0.735]]), mat: VM.gap, inset: near ? 0.08 : 0, wall: VM.gloss });
  if (!near) return;
  p.region({ poly: b.side([[0.66, 0.5], [0.94, 0.565], [0.947, 0.588], [0.672, 0.525]]), mat: VM.gloss, inset: 0.03, wall: VM.gap });
  // vent behind the front wheel
  p.region({ poly: b.side([[-0.845, 0.4], [-0.77, 0.43], [-0.745, 0.6], [-0.775, 0.66], [-0.835, 0.62]]), mat: VM.gap, inset: 0.03, wall: VM.gloss });
  // where one takes hold of the door
  p.region({ poly: b.side([[0.27, 0.71], [0.45, 0.722], [0.44, 0.746], [0.285, 0.735]]), mat: VM.gap, inset: 0.015, wall: VM.gloss });
}
function rear(b: Body, p: Patch, side: Side): void {
  const near = !b.lod, s = b.s, R = (l: V2[]) => b.rear(l);
  // diffuser with fins, above it a black panel from corner to corner that lets the heat out and holds the lamps
  if (b.lod < 2) p.region({ poly: R(near ? [[0.86, 0.1], [0.83, 0.3], [0.62, 0.36], [0.5, 0.42], [-0.08, 0.42], [-0.08, 0.1]] : [[0.84, 0.1], [0.8, 0.31], [0.5, 0.42], [-0.1, 0.42], [-0.1, 0.1]]), mat: VM.trim });
  p.region({ poly: R(near ? [[0.86, 0.66], [0.84, 0.8], [0.7, 0.835], [-0.08, 0.84], [-0.08, 0.6], [0.5, 0.6], [0.72, 0.62]] : [[0.85, 0.66], [0.82, 0.82], [-0.1, 0.84], [-0.1, 0.6], [0.6, 0.6]]), mat: VM.gap, inset: near ? 0.03 : 0, wall: VM.gloss });
  const y = (u: number) => 0.815 - 0.012 * ramp(0, 0.4, u - s.uz(2.0, 0.8)), u0 = s.uz(2.02, 0.8), u1 = s.ux(0.24, 0.78, true);
  lamp(b, p, side, {
    u0, u1, base: near ? VM.housing : VM.tail, top: y, h: (t) => mix(0.055, 0.075, ramp(0.1, 0.4, t)) - 0.045 * ramp(0.62, 1, t),
    glow: [{ t: [0.03, 0.97], f: [0.62, 0.9], mat: VM.tail, n: 7 }, { t: [0.4, 0.47], f: [0.1, 0.62], mat: VM.tail, n: 1 }, { t: [0.14, 0.38], f: [0.14, 0.5], mat: 'blink', n: 2 }, { t: [0.49, 0.62], f: [0.12, 0.5], mat: VM.back, n: 1 }],
    block: { t: [0.05, 0.95], f: [0.1, 0.95], mat: VM.tail },
  });
  if (!near) return;
  for (const h of [0.64, 0.68]) p.region({ poly: R([[-0.08, h], [0.56, h], [0.55, h + 0.013], [-0.08, h + 0.013]]), mat: VM.trim, inset: 0.012, wall: VM.gap });
  for (const x of [0.2, 0.42, 0.64]) p.region({ poly: R([[x, 0.12], [x + 0.014, 0.12], [x + 0.014, 0.27], [x, 0.29]]), mat: VM.gloss });
  // two pipes, high up
  p.region({ poly: R(circle(0.36, 0.5, 0.062, 16)), mat: VM.steel, inset: 0.004, wall: VM.gap }).region({ poly: R(circle(0.36, 0.5, 0.051, 16)), mat: VM.gap, inset: 0.05, wall: VM.steel });
}
/** The cover of the engine: dark, with slats across it, and two openings in the front lid. */
function top(b: Body, p: Patch): void {
  const near = !b.lod, w = (z: number) => mix(0.5, 0.4, ramp(0.5, 1.75, z)), za = 0.52, zb = 1.78, n = [6, 3, 1][b.lod]!;
  const o: V2[] = [[-0.08, za]]; for (let i = 0; i <= n; i++) { const z = mix(za + 0.03, zb, i / n); o.push([w(z), z]); } o.push([-0.08, zb + 0.02]);
  p.region({ poly: o, mat: VM.gloss });
  if (b.lod < 2) p.region({ poly: near ? [[0.24, -1.72], [0.46, -1.62], [0.53, -1.42], [0.47, -1.4], [0.3, -1.52]] : [[0.24, -1.72], [0.46, -1.62], [0.5, -1.41], [0.3, -1.52]], mat: VM.gap, inset: near ? 0.035 : 0, wall: VM.gloss });
  if (!near) return;
  for (let i = 0; i < 6; i++) { const z = 0.8 + i * 0.155, x = w(z) - 0.06; p.region({ poly: [[-0.08, z], [x, z + 0.03], [x, z + 0.075], [-0.08, z + 0.05]], mat: VM.gap, inset: 0.018, wall: VM.trim }); }
  p.region({ poly: ribbon([[w(0.6) + 0.04, 0.6], [w(1.2) + 0.045, 1.2], [w(1.8) + 0.05, 1.86], [-0.08, 1.9]], 0.007), mat: VM.seam });
}

export const SUPERCAR_LOOK: Look = {
  def: WEDGE, ends: 0.055, upper: 0.05, low: { chin: 0.115, tail: 0.17 }, paint: { body: VM.paint },
  window: { frame: 0.026, rear: [[0.6, 0.05], [0.5, 0.5], [0.36, 1]], pillars: [], trim: VM.gloss },
  doors: [
    [[-0.66, 0.852], [-0.7, 0.76], [-0.715, 0.6], [-0.7, 0.42], [-0.64, 0.28], [-0.5, 0.235], [-0.1, 0.235], [0.4, 0.24], [0.5, 0.27], [0.555, 0.38], [0.57, 0.5], [0.6, 0.63], [0.66, 0.74], [0.67, 0.82], [0.63, 0.888]],
  ],
  hood: { face: [[0, 0.47], [0.2, 0.472], [0.38, 0.482], [0.46, 0.5]], top: [[0.5, -1.95], [0.58, -1.7], [0.64, -1.4], [0.66, -1.15], [0.64, -0.98]] },
  screen: { pillar: 0.044, z0: -0.98, z1: -0.2, cowl: 0.06 },
  belt(b, p, side) { front(b, p, side); flank(b, p); rear(b, p, side); }, over(b, p) { top(b, p); },
};

export function supercar(lod: number): Geo {
  const g = new Geo(), b = buildBody(SUPERCAR_LOOK, lod, g), wheel = (r: number, w: number): WheelStyle => ({ r, w, rim: r - 0.082, kind: 'twin', dark: true });
  wheels(b, g, wheel(0.336, 0.25), wheel(0.352, 0.315), 0.812, VM.yellow);
  trimmings(b, g, { body: VM.paint, reg: 'CWRX 604', mirror: { z: -0.45, y: 0.9, size: [0.2, 0.108, 0.115], mat: VM.gloss }, handles: { z: [], up: 0 }, plateF: 0.33, plateR: 0.5, sink: -0.002, wipers: { z0: -0.98, bow: 0.4, x: [[-0.5, 0.31], [0, 0.65]], blade: [0.6, 0.5] } });
  const foot = b.s.over(0, 1.84); stopLamp(g, foot.p, foot.n, 0.3, lod); return g;
}
