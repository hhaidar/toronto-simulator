/** Mid-size three-box saloon: the fleet's reference body. */
import { Geo, type V2 } from '../../core/geo.ts';
import { type Body, brim, buildBody, flap, type Look, rounds, shut, type Side } from './kit/body.ts';
import { type Door, hang } from './kit/doors.ts';
import { REAR_DOOR } from '../../shared/cab.ts';
import type { CarDef } from './kit/carshell.ts';
import { circle, grille, lamp, sign, skirt, trimmings, wheels } from './kit/features.ts';
import { flankNumber, INK, ON } from './kit/fleet.ts';
import { FINE } from './kit/fine.ts';
import { VM } from './kit/mats.ts';
import { mix, ramp, vault } from './kit/math.ts';
import { pod, type Ring, stopLamp, type WheelStyle } from './kit/parts.ts';
import type { Patch } from './kit/patch.ts';

export const SEDAN: CarDef = {
  len: 4.86, zF: -1.47, zR: 1.34, tyreR: 0.335, tyreW: 0.22, track: 0.795, archR: 0.385,
  half: [[-2.43, 0.87], [-2.0, 0.9], [-1.47, 0.917], [-0.6, 0.906], [0.3, 0.904], [1.34, 0.918], [1.9, 0.902], [2.43, 0.868]],
  crease: [[-2.43, 0.735], [-2.0, 0.782], [-1.47, 0.825], [-0.5, 0.858], [0.5, 0.884], [1.5, 0.912], [2.43, 0.938]],
  belt: [[-2.43, 0.95], [-1.4, 0.955], [-0.9, 0.957], [0, 0.977], [1, 1.012], [1.8, 1.05], [2.43, 1.07]],
  creaseSoft: 0.01, lean: 0.42, undercut: [0.009, 0.2], swage: { line: [[-1.1, 0.3], [-0.5, 0.325], [0.3, 0.37], [0.95, 0.43]], deep: 0.022, over: 0.3, lip: 0.038 }, rocker: [0.25, 0.008],
  sill: 0.19, ledge: [[-1.6, 0], [-1.2, 0.016], [-0.8, 0.026], [0.8, 0.03], [1.3, 0.05], [1.7, 0.085], [2.1, 0.08], [2.43, 0.07]],
  ledgeSoft: [[-1.2, 0.03], [0.9, 0.026], [1.35, 0.06], [1.8, 0.12], [2.43, 0.12]],
  glass: [0.38, 0.34], flare: [0.017, 0.17],
  lower: [[-2.43, 0.79], [-2.3, 0.835], [-2.1, 0.872], [-1.8, 0.914], [-1.5, 0.948], [-1.2, 0.978], [-0.9, 1.005], [0, 1.04], [1.5, 1.1], [1.85, 1.118], [2.1, 1.124], [2.3, 1.136], [2.43, 1.146]],
  crown: [[-2.43, 0.1], [-1.8, 0.1], [-1.0, 0.1], [1.4, 0.06], [2.43, 0.05]],
  screen: { a: [-1.22, 0.975], b: [-0.28, 1.4], sag: 0.018, bow: 0.34 },
  roof: vault([0.3, 1.449], [[-0.6, 9.5], [-0.2, 5], [0.05, 1.8], [0.3, 0], [0.7, -2.4], [1, -6.5], [1.15, -12], [1.3, -18], [1.5, -23], [1.7, -25], [2.2, -25.5]]), roofCrown: 0.06,
  back: { bow: 0.26, over: [0.8, 1.3] },
  nose: [[0.12, -2.3], [0.2, -2.365], [0.235, -2.388], [0.3, -2.4], [0.42, -2.417], [0.54, -2.428], [0.585, -2.43], [0.62, -2.418], [0.68, -2.404], [0.74, -2.385], [0.8, -2.34], [0.9, -2.2], [1.0, -1.9]],
  tail: [[0.15, 2.235], [0.24, 2.3], [0.36, 2.352], [0.42, 2.38], [0.45, 2.402], [0.54, 2.409], [0.558, 2.424], [0.66, 2.43], [0.7, 2.426], [0.715, 2.41], [0.745, 2.358], [0.77, 2.342], [0.86, 2.346], [0.96, 2.36], [1.04, 2.382], [1.09, 2.404], [1.12, 2.41], [1.25, 2.36]],
  crisp: [0.01, 0.007],
  noseBow: [0.15, 0.24], tailBow: [0.1, 0.17], cornerF: [0.34, 0.46], cornerR: [0.26, 0.36],
  edgeIn: [[-3, 0.085], [-2.43, 0.09], [-2.1, 0.13], [-1.7, 0.15], [-1.1, 0.09], [-0.6, 0.07], [0.3, 0.15], [1.2, 0.12], [1.8, 0.11], [2.1, 0.06], [2.43, 0.034], [3, 0.032]],
  edgeDown: [[-3, 0.055], [-2.43, 0.06], [-2.1, 0.09], [-1.7, 0.11], [-1.1, 0.08], [-0.6, 0.07], [0.3, 0.1], [1.2, 0.1], [1.8, 0.085], [2.1, 0.05], [2.43, 0.03], [3, 0.028]],
  fan: { x: 0.45, zf: -1.95, zr: 1.86, rf: 0.5, rr: 0.5 },
  relief: {
    top: (x, z) => 0.012 * ramp(hoodLine(z) + 0.035, hoodLine(z) - 0.035, x) * ramp(-2.4, -2.15, z) * ramp(-1.05, -1.25, z),
    // the edge of the bumper runs on round the corner to the wheel
    side: (z, y) => (z > 1.72 && y > 0.4 && y < 0.8 ? 0.012 * ramp(1.74, 2.1, z) * ramp(0.735, 0.705, y) * ramp(0.42, 0.6, y) : 0),
  },
};
/** Raised centre panel of the hood: half width at z. */
function hoodLine(z: number) { return 0.52 + 0.11 * (z + 1.3); }

function nose(b: Body, p: Patch, side: Side): void {
  const near = b.lod === 0, s = b.s, F = (l: V2[]) => b.front(l), cy = (u: number) => b.crestU(u);
  if (near) skirt(b, p, -0.05, s.uz(-1.86, 0.25), (u) => 0.236 + 0.02 * ramp(0.7, 1.1, u));
  rounds(b, p, false, -1.98, near ? [0.575, 0.625] : []);
  if (b.lod < 2) {
    // slim upper grille between the lamps, wide mouth with bars below the edge of the bumper
    grille(b, p, near ? [[0, 0.64], [0.4, 0.64], [0.47, 0.668], [0.49, 0.72], [0.3, 0.726], [0, 0.728]] : [[0, 0.64], [0.46, 0.645], [0.49, 0.72], [0, 0.728]],
      [{ y: 0.67, h: 0.014, x: 0.455, mat: VM.gloss, in: 0.012 }, { y: 0.71, h: 0.014, x: 0.486, rise: -0.003, mat: VM.bright, in: 0.001 }], { depth: 0.04, wall: VM.gloss });
    grille(b, p, near ? [[0, 0.272], [0.36, 0.273], [0.56, 0.28], [0.62, 0.3], [0.61, 0.4], [0.55, 0.5], [0.5, 0.536], [0.3, 0.544], [0, 0.546]] : [[0, 0.274], [0.6, 0.29], [0.54, 0.525], [0, 0.546]],
      [[0.335, 0.604], [0.4, 0.592], [0.465, 0.56]].map(([y, x]) => ({ y: y!, h: 0.018, x: x!, rise: 0.004, mat: VM.trim, in: 0.02 })), { depth: 0.06 });
  } else p.region({ poly: F([[-0.1, 0.28], [0.6, 0.29], [0.54, 0.54], [-0.1, 0.55]]), mat: VM.gap });
  if (near) {
    // corner pockets: a deep upright slot that leads the air round the wheel, with a slim fog lamp across its foot
    p.region({ poly: F([[0.7, 0.3], [0.79, 0.312], [0.842, 0.35], [0.852, 0.46], [0.852, 0.55], [0.835, 0.562], [0.81, 0.5], [0.78, 0.41], [0.71, 0.365]]), mat: VM.trim, inset: 0.034, wall: VM.gloss });
    p.region({ poly: F([[0.722, 0.32], [0.785, 0.33], [0.8, 0.345], [0.785, 0.356], [0.722, 0.346]]), mat: VM.lens, inset: 0.02, wall: VM.gap });
  } else if (b.lod === 1) p.region({ poly: F([[0.71, 0.305], [0.835, 0.335], [0.848, 0.55], [0.765, 0.39]]), mat: VM.trim });
  // headlamp: swept band wrapping the corner
  const u0 = s.ux(0.505, 0.72), u1 = s.uz(-1.76, 0.82);
  const at = lamp(b, p, side, {
    u0, u1, base: VM.housing,
    top: (u, t) => cy(u) - mix(0.022, 0.012, t), h: (t) => mix(0.09, 0.128, ramp(0, 0.4, t)) * (1 - ramp(0.5, 1.02, t)) + 0.012 * (1 - t),
    glow: [{ t: [0.05, 0.86], f: [0.8, 0.92], f1: [0.72, 0.9], mat: VM.head, n: 6 }, { t: [0.6, 0.84], f: [0.24, 0.56], mat: 'blink', n: 2 }],
    eyes: [[0.17, 0.4, 0.036], [0.36, 0.4, 0.036]], block: { t: [0.08, 0.5], f: [0.12, 0.85], mat: VM.head },
  });
  if (near) shut(p, [at((s.uz(-1.985) - u0) / (u1 - u0), -0.05), ...b.side([[-1.9, 0.712], [-1.8, 0.698], [-1.69, 0.692]])]);
}

function tail(b: Body, p: Patch, side: Side): void {
  const { lod, s } = b, near = lod === 0, R = (l: V2[]) => b.rear(l), cy = (u: number) => b.crestU(u);
  if (near) brim(b, p, false, true, 0.72, [0.02]);
  rounds(b, p, true, 1.8, near ? [0.448, 0.54, 0.56, 0.698, 0.722, 0.752] : b.paint === VM.paint ? [0.7, 0.75] : [0.725]);
  if (near) {
    // black lower valance, set back a little, with a finned diffuser, corner slots, reflectors, exhaust finishers
    p.region({ poly: R([[0.84, 0.1], [0.835, 0.3], [0.76, 0.335], [0.66, 0.43], [0.3, 0.436], [-0.08, 0.436], [-0.08, 0.1]]), mat: VM.trim, inset: 0.012, wall: VM.gap });
    p.region({ poly: R([[0.36, 0.235], [0.31, 0.365], [-0.08, 0.365], [-0.08, 0.235]]), mat: VM.gap, inset: 0.045, wall: VM.trim });
    p.region({ poly: R([[0.62, 0.268], [0.6, 0.33], [0.42, 0.335], [0.41, 0.268]]), mat: VM.gap, inset: 0.024, wall: VM.chrome });
    p.region({ poly: R([[0.845, 0.385], [0.848, 0.505], [0.832, 0.52], [0.81, 0.45], [0.72, 0.432], [0.755, 0.385]]), mat: VM.gloss, inset: 0.016, wall: VM.gap });
    p.region({ poly: R([[0.838, 0.4], [0.832, 0.424], [0.755, 0.42], [0.768, 0.4]]), mat: VM.red2, inset: 0.008, wall: VM.gap });
  } else if (lod === 1) p.region({ poly: R([[0.82, 0.1], [0.8, 0.3], [0.66, 0.43], [-0.1, 0.436], [-0.1, 0.1]]), mat: VM.trim }); else p.region({ poly: R([[0.8, 0.1], [0.72, 0.42], [-0.1, 0.43], [-0.1, 0.1]]), mat: VM.trim });
  // lamps: from a point on the quarter panel to the boot lid
  const u0 = s.uz(1.93, 0.95), u1 = s.ux(0.35, 0.9, true);
  const at = lamp(b, p, side, {
    u0, u1, base: near ? VM.red2 : VM.tail, top: (u, t) => cy(u) - mix(0.05, 0.078, ramp(0, 0.8, t)), h: (t) => 0.012 + 0.135 * ramp(-0.05, 0.42, t) - 0.03 * ramp(0.5, 1, t),
    glow: [{ t: [0.2, 0.96], f: [0.7, 0.88], mat: VM.tail, n: 6 }, { t: [0.34, 0.6], f: [0.14, 0.5], mat: VM.tail }, { t: [0.62, 0.76], f: [0.14, 0.5], mat: 'blink', n: 1 }, { t: [0.78, 0.95], f: [0.14, 0.5], mat: VM.back, n: 1 }],
    block: { t: [0.2, b.lid === b.paint ? 1 : 0.64], f: [0, 1], mat: VM.tail },
  });
  if (!near) return;
  // gloss bar joining the lamps, plate recess below it
  p.region({ poly: R([[0.352, 0.945], [0.352, 0.985], [0.2, 0.99], [-0.08, 0.992], [-0.08, 0.95], [0.2, 0.949]]), mat: VM.gloss });
  p.region({ poly: R([[-0.08, 0.776], [0.2, 0.776], [0.235, 0.796], [0.255, 0.918], [0.215, 0.936], [-0.08, 0.936]]), mat: b.lid, inset: 0.034, wall: b.lid });
  shut(p, [at((s.uz(2.03, 0.9) - u0) / (u1 - u0), -0.04), ...b.side([[1.97, 0.8], [1.86, 0.745], [1.72, 0.722], [1.54, 0.712]])]);
}

export const SEDAN_LOOK: Look = {
  def: SEDAN, low: { chin: 0.175, tail: 0.215 }, paint: { body: VM.paint },
  window: { frame: 0.05, rear: [[1.45, 0], [1.405, 0.36], [1.1, 1]], pillars: [[0.13, 0.085, 0.1], [1.0, 0.026, -0.3]], trim: VM.bright },
  doors: [
    [[-0.865, 0.95], [-0.895, 0.86], [-0.905, 0.72], [-0.895, 0.55], [-0.86, 0.4], [-0.8, 0.262], [-0.6, 0.257], [-0.3, 0.255], [0, 0.254], [0.4, 0.254], [0.76, 0.257], [0.88, 0.285], [0.92, 0.36], [0.945, 0.5], [1.0, 0.64], [1.09, 0.76], [1.19, 0.86], [1.235, 0.95], [1.24, 1.015]],
    [[0.135, 0.98], [0.142, 0.86], [0.145, 0.7], [0.142, 0.5], [0.135, 0.257]],
  ],
  hood: { face: [[0, 0.742], [0.25, 0.741], [0.49, 0.737], [0.6, 0.75], [0.7, 0.785]], top: [[0.735, -1.95], [0.762, -1.7], [0.778, -1.45], [0.778, -1.25], [0.765, -1.1]] },
  trunk: { face: [[0, 0.76], [0.25, 0.76], [0.42, 0.76], [0.53, 0.78], [0.575, 0.85], [0.595, 0.95], [0.61, 1.03]], top: [[0.63, 2.1], [0.655, 1.95], [0.668, 1.78]] },
  screen: { pillar: 0.055, z0: -1.16, z1: -0.27, cowl: 0.075 },
  backlight: { pillar: 0.075, z0: 1.04, z1: 1.79 },
  ditch: true, frameSeam: 0.026, pitch: 0.24, pitchTop: 0.24, upper: 0.075, ends: 0.15,
  belt(b, p, side) { nose(b, p, side); tail(b, p, side); if (side < 0 && !b.lod) flap(b, p, 1.6, 0.925, 0.14, 0.13, b.paint); },
  over(b, p) { if (!b.lod) brim(b, p, true, true, 0.7, FINE.on ? [0.022, 0.06] : [0.03]); if (!b.lod) brim(b, p, true, false, 0.7, FINE.on ? [0.035, 0.1] : [0.06]); if (!b.lod) for (const o of [-0.045, 0.045]) p.line([-2.24, -2.0, -1.75, -1.5, -1.28].map((z) => [hoodLine(z) + o, z])); },
};
export const SEDAN_WHEEL: WheelStyle = { r: 0.335, w: 0.22, rim: 0.234, kind: 'multi', own: true };

/** The saloon in any livery; `body` is the shell colour used for fittings. */
export function saloon(lod: number, look: Look = SEDAN_LOOK, wheel = SEDAN_WHEEL, reg = 'CLTV 417'): { g: Geo; b: Body; /** Indices of the bare body. */ skin: number } {
  const g = new Geo(), b = buildBody(look, lod, g), skin = g.idx.length;
  wheels(b, g, wheel);
  trimmings(b, g, {
    body: look.paint.body, reg, mirror: { z: -0.7, y: 0.985, size: [0.2, 0.135, 0.12], round: 12 }, handles: { z: [-0.06, 1.0], up: 0.034 },
    plateF: 0.47, plateR: 0.856, sink: 0.012, wipers: { z0: -1.16, bow: 0.34, x: [[-0.57, 0.32], [-0.01, 0.67]] }, fin: 0.92,
  });
  const foot = b.s.over(0, 1.725); stopLamp(g, foot.p, foot.n, 0.26, lod); // on the parcel shelf
  return { g, b, skin };
}
export const sedan = (lod: number): Geo => saloon(lod).g;

/** City cab: orange with green hood and boot lid, as the local fleets wear it, and a lit sign on the roof. */
const TAXI_LOOK: Look = {
  ...SEDAN_LOOK, paint: { body: VM.orange, hood: VM.teal, trunk: VM.teal }, window: { ...SEDAN_LOOK.window!, trim: VM.gloss }, spare: true, span: 0.3, pitch: 0.42, pitchTop: 0.42, upper: 0.08, rows: [0.1, 0.4, 0.75],
  belt(b, p, side) {
    SEDAN_LOOK.belt!(b, p, side);
    if (b.lod) return;
    sign(b, p, side, 'TAXI', side > 0 ? 0.56 : 0.6, 0.66, 0.15, VM.white, 0.18, 0.92);
  },
};
/** The rear doors: along the shut-lines, up the middle of the pillars and the seam above the windows. */
const REAR = (b: Body): Omit<Door, 'side'> => { const top = (z: number, down = 0): V2 => [z, b.crestY(z) - 0.026 - down]; return {
  outline: [[0.136, 0.257], [0.142, 0.5], [0.145, 0.7], [0.142, 0.86], [0.136, 0.98], [0.14, 1.03], [0.158, 1.3], top(0.162), top(0.3), top(0.395), top(0.6), top(0.752), top(0.938), top(0.953, 0.042), [0.997, 1.045], [1.24, 1.022], [1.235, 0.95], [1.19, 0.86], [1.09, 0.76], [1.0, 0.64], [0.945, 0.5], [0.92, 0.36], [0.88, 0.285], [0.76, 0.257], [0.4, 0.254]],
  hinge: REAR_DOOR.hinge, swing: REAR_DOOR.swing, from: 0.5, deep: [0.04, 0.085, 1.0], rest: [0.62, 0.42, 0.72],
}; };
export function taxi(lod: number): Geo {
  const { g, b, skin } = saloon(lod, TAXI_LOOK, { ...SEDAN_WHEEL, kind: 'steel', own: false }, 'CLTX 903'), z = 0.02, y = b.s.over(0, z).p[1];
  if (!lod) flankNumber(g, b, -1.018, 0.735, 0.08, 3, INK.own, ON.taxi); // every cab has its own
  if (lod === 2) { g.use(VM.roofSign).box(0, y + 0.07, z, 0.4, 0.15, 0.13, 'y'); return g; }
  const door = { ...REAR(b), ...(lod ? {} : { panel: [0.6, 0.86] as const }) }; hang(g, [{ ...door, side: 1 }, { ...door, side: -1 }], skin);
  const ring = (h: number, x: number, d: number, e = 3.2): Ring => ({ c: [0, y + h, z], r: [x, d], a: [1, 0, 0], b: [0, 0, 1], e });
  // magnetic foot, tapering lamp box, orange cap
  const rows = [ring(-0.012, 0.23, 0.08), ring(0.018, 0.225, 0.075), ring(0.026, 0.2, 0.062), ring(0.115, 0.165, 0.045), ring(0.14, 0.155, 0.038), ring(0.15, 0.12, 0.02), ring(0.151, 0.001, 0.001)];
  pod(g, lod ? [rows[0]!, rows[2]!, rows[4]!, rows[6]!] : rows, lod ? 6 : 12, (_, j) => (lod ? (j ? VM.roofSign : VM.trim) : j < 2 ? VM.trim : j < 3 ? VM.roofSign : VM.orange));
  return g;
}
export const taxiLods = () => [0, 1, 2].map(taxi);
export const sedanLods = () => [0, 1, 2].map(sedan);
