/** Compact crossover, and the larger police utility vehicle derived from it. */
import { Geo, type V2, type V3 } from '../../core/geo.ts';
import { arch, type Body, brim, buildBody, flap, keyed, type Look, rounds, shut, type Side, warp } from './kit/body.ts';
import type { CarDef } from './kit/carshell.ts';
import { hang } from './kit/doors.ts';
import { circle, grille, lamp, lightBar, sign, skirt, trimmings, wheelOf, wheels } from './kit/features.ts';
import { VM } from './kit/mats.ts';
import { FINE } from './kit/fine.ts';
import { Curve, mix, ramp, vault } from './kit/math.ts';
import { barProfile, mount, strokes, sweep, text, type WheelStyle } from './kit/parts.ts';
import type { Patch } from './kit/patch.ts';
import { REAR_DOOR } from '../../shared/cab.ts';

export const SUV: CarDef = {
  len: 4.7, zF: -1.43, zR: 1.29, tyreR: 0.355, tyreW: 0.235, track: 0.805, archR: 0.412,
  half: [[-2.35, 0.885], [-1.95, 0.915], [-1.43, 0.93], [-0.5, 0.913], [0.4, 0.913], [1.29, 0.934], [1.85, 0.916], [2.35, 0.872]],
  crease: [[-2.35, 0.84], [-1.95, 0.885], [-1.43, 0.92], [-0.5, 0.95], [0.5, 0.978], [1.5, 1.01], [2.35, 1.03]],
  belt: [[-2.35, 1.02], [-1.4, 1.068], [-0.9, 1.078], [0, 1.1], [1, 1.136], [1.7, 1.176], [2.35, 1.2]],
  sill: 0.27, ledge: [[-1.6, 0], [-1.2, 0.015], [-0.8, 0.025], [0.8, 0.03], [1.4, 0.04], [1.9, 0.05], [2.35, 0.05]],
  ledgeSoft: [[-1.2, 0.03], [0.9, 0.026], [1.5, 0.045], [2.35, 0.07]],
  glass: [0.31, 0.26], flare: [0.02, 0.2], barrel: 0.09,
  creaseSoft: 0.01, undercut: [0.01, 0.22], swage: { line: [[-1.1, 0.46], [-0.4, 0.485], [0.4, 0.53], [0.9, 0.58]], deep: 0.023, over: 0.27, lip: 0.04 },
  lower: [[-2.35, 0.978], [-2.2, 1.022], [-2.0, 1.052], [-1.6, 1.088], [-1.25, 1.11], [-1.0, 1.122], [0, 1.13], [2.35, 1.16]],
  crown: [[-2.35, 0.08], [-1.8, 0.08], [-1.0, 0.08], [2.35, 0.05]],
  screen: { a: [-1.24, 1.098], b: [-0.36, 1.6], sag: 0.02, bow: 0.3 },
  roof: vault([0.35, 1.697], [[-0.7, 9], [-0.25, 4.5], [0.05, 1.6], [0.35, 0], [1, -1.2], [1.6, -2.3], [2.1, -3.4], [2.4, -4]]), roofCrown: 0.055,
  nose: [[0.2, -2.19], [0.28, -2.25], [0.33, -2.285], [0.45, -2.322], [0.54, -2.346], [0.57, -2.35], [0.595, -2.336], [0.75, -2.326], [0.88, -2.312], [0.94, -2.288], [1.0, -2.21], [1.07, -2.02], [1.13, -1.76]],
  tail: [[0.2, 2.18], [0.3, 2.245], [0.42, 2.302], [0.55, 2.324], [0.566, 2.34], [0.62, 2.349], [0.7, 2.35], [0.735, 2.345], [0.75, 2.326], [0.775, 2.29], [0.8, 2.276], [0.92, 2.272], [1.03, 2.276], [1.06, 2.292], [1.075, 2.297], [1.15, 2.284], [1.2, 2.25], [1.25, 2.208], [1.35, 2.137], [1.45, 2.062], [1.5, 2.037], [1.515, 2.04], [1.56, 2.085], [1.6, 2.1], [1.64, 2.092], [1.72, 2.0]],
  crisp: [0.01, 0.008],
  noseBow: [0.12, 0.2], tailBow: [0.1, 0.15], cornerF: [0.3, 0.4], cornerR: [0.22, 0.3],
  edgeIn: [[-3, 0.075], [-2.35, 0.08], [-2, 0.12], [-1.7, 0.13], [-1.1, 0.09], [-0.6, 0.08], [0.3, 0.14], [1.2, 0.14], [1.7, 0.13], [2.35, 0.09], [3, 0.09]],
  edgeDown: [[-3, 0.05], [-2.35, 0.055], [-2, 0.085], [-1.7, 0.1], [-1.1, 0.08], [-0.6, 0.075], [0.3, 0.1], [1.2, 0.1], [1.7, 0.095], [2.35, 0.065], [3, 0.065]],
  fan: { x: 0.45, zf: -1.86, zr: 1.8, rf: 0.5, rr: 0.5 }, header: 0.08,
  relief: {
    top: (x, z) => 0.016 * ramp(0.605 + 0.05 * z, 0.535 + 0.05 * z, x) * ramp(-2.3, -2.05, z) * ramp(-1.1, -1.3, z),
    // the edge of the bumper runs on round the corner to the wheel
    side: (z, y) => (z > 1.66 && y > 0.4 && y < 0.82 ? 0.012 * ramp(1.68, 2.05, z) * ramp(0.765, 0.735, y) * ramp(0.42, 0.6, y) : 0),
  },
};

/** Black mouldings round the arches and along the sill. */
export function cladding(b: Body, p: Patch, w: number, y: number): void {
  const { d } = b, n = b.lod ? 8 : 12, r = b.side(arch(b, d.zF, w, n, 0.2, 0.2)), q = b.side(arch(b, d.zR, w, n, 0.2, 0.2)), in1 = b.side(arch(b, d.zF, -0.05, 6, 0.2, 0.2)), in2 = b.side(arch(b, d.zR, -0.05, 6, 0.2, 0.2));
  p.region({ poly: [...b.side([[d.zF, 0.15], [d.zR, 0.15]]), ...b.side([[d.zR, y + 0.02], [0, y], [d.zF, y + 0.01]])], mat: VM.trim });
  p.region({ poly: [...r, ...in1.reverse()], mat: VM.trim }).region({ poly: [...q, ...in2.reverse()], mat: VM.trim });
}

/** `plain`: a black mesh instead of bright bars. */
function nose(b: Body, p: Patch, side: Side, plain = false): void {
  const near = b.lod === 0, s = b.s, F = (l: V2[]) => b.front(l), cy = (u: number) => b.crestU(u);
  if (b.lod === 2) {
    p.region({ poly: F([[-0.1, 0.6], [0.4, 0.6], [0.48, 0.86], [-0.1, 0.87]]), mat: VM.gap });
  } else {
    skirt(b, p, -0.05, s.uz(-1.8, 0.4), (u) => 0.47 + 0.02 * ramp(0.6, 1.2, u)); if (near) rounds(b, p, false, -1.9, [0.562, 0.602]);
    if (near) p.region({ poly: F([[-0.08, 0.255], [0.44, 0.255], [0.5, 0.29], [0.46, 0.345], [0.3, 0.352], [-0.08, 0.352]]), mat: VM.steel });
    // upper grille with a bright frame, lower mouth in the bumper
    grille(b, p, near ? [[0, 0.612], [0.3, 0.613], [0.415, 0.622], [0.475, 0.68], [0.515, 0.8], [0.525, 0.9], [0.3, 0.911], [0, 0.914]] : [[0, 0.612], [0.42, 0.622], [0.52, 0.898], [0, 0.912]],
      [0.65, 0.7, 0.75, 0.8, 0.85].map((y, i) => ({ y, h: 0.02, x: 0.43 + i * 0.017, rise: 0.003, mat: plain ? VM.trim : VM.gloss, in: 0.014 })), { depth: 0.05, wall: plain ? VM.trim : VM.chrome });
    if (near) {
      p.region({ poly: F([[-0.08, 0.892], [0.3, 0.89], [0.523, 0.88], [0.525, 0.896], [0.3, 0.905], [-0.08, 0.907]]), mat: plain ? VM.gloss : VM.chrome, inset: 0.001, wall: VM.gap });
      grille(b, p, [[0, 0.385], [0.42, 0.387], [0.5, 0.4], [0.47, 0.455], [0.3, 0.47], [0, 0.472]], [{ y: 0.424, h: 0.012, x: 0.47, mat: VM.trim, in: 0.012 }], { depth: 0.06 });
      // corner pockets: a deep slot that opens outwards, a fog lamp at its foot
      p.region({ poly: F([[0.63, 0.49], [0.8, 0.49], [0.85, 0.52], [0.86, 0.63], [0.85, 0.71], [0.825, 0.715], [0.79, 0.62], [0.66, 0.575]]), mat: VM.trim, inset: 0.034, wall: VM.gloss });
      p.region({ poly: F([[0.67, 0.515], [0.8, 0.518], [0.815, 0.535], [0.8, 0.552], [0.67, 0.545]]), mat: VM.lens, inset: 0.02, wall: VM.gap });
    } else if (!plain) p.region({ poly: F([[0.64, 0.5], [0.845, 0.5], [0.845, 0.71], [0.76, 0.59]]), mat: VM.trim });
  }
  const u0 = s.ux(0.538, 0.88), u1 = s.uz(-1.82, 0.93);
  const at = lamp(b, p, side, {
    u0, u1, base: VM.housing, top: (u, t) => cy(u) - mix(0.042, 0.03, t), h: (t) => 0.1 + 0.03 * ramp(0, 0.5, t) - 0.105 * ramp(0.6, 1, t),
    glow: [{ t: [0.03, 0.9], f: [0.74, 0.92], f1: [0.66, 0.9], mat: VM.head, n: 6 }, { t: [0.62, 0.84], f: [0.16, 0.52], f1: [0.2, 0.5], mat: 'blink', n: 2 }],
    eyes: [[0.16, 0.36, 0.034], [0.42, 0.36, 0.036]], block: { t: [0.06, 0.55], f: [0.1, 0.9], mat: VM.head },
  });
  if (near) shut(p, [at((s.uz(-1.93, 0.8) - u0) / (u1 - u0), -0.05), ...b.side([[-1.9, 0.8], [-1.84, 0.735], [-1.77, 0.705]])]);
}

function tail(b: Body, p: Patch, side: Side, plain = false): void {
  const { lod, s } = b, near = lod === 0, R = (l: V2[]) => b.rear(l);
  if (lod < 2) skirt(b, p, s.uz(1.7, 0.4), s.uEnd + 0.06, (u) => 0.46 + 0.092 * ramp(s.uEnd - 1.02, s.uEnd - 0.72, u));
  if (lod < 2) { rounds(b, p, true, 1.74, near ? [0.585, 0.732, 0.752, 0.785] : plain ? [] : [0.735, 0.785]); for (const y of near ? [1.045, 1.07] : plain ? [1.58] : [1.58]) p.line(R([[-0.08, y], [0.25, y - 0.002], [0.5, y - 0.01]])); if (near || !plain) rounds(b, p, true, 1.93, near ? [1.515, 1.55, 1.6] : [1.515]); }
  // tailgate glass under the spoiler
  const g: V2[] = [[-0.08, 1.212], [0.4, 1.21], [0.64, 1.222], [0.665, 1.26], [0.6, 1.46], [0.56, 1.496], [0.3, 1.503], [-0.08, 1.505]];
  if (near) { p.region({ poly: R(g), mat: VM.gloss }); p.region({ poly: R([[-0.08, 1.232], [0.4, 1.23], [0.61, 1.242], [0.63, 1.27], [0.575, 1.445], [0.54, 1.472], [0.3, 1.48], [-0.08, 1.482]]), mat: VM.glass }); }
  else p.region({ poly: R(lod === 1 ? [g[0]!, g[2]!, g[3]!, g[4]!, g[7]!] : [g[0]!, g[3]!, g[5]!, g[7]!]), mat: VM.glass });
  const u0 = s.uz(1.93, 1.05), u1 = s.ux(0.42, 1.05, true);
  lamp(b, p, side, {
    u0, u1, base: near ? VM.red2 : VM.tail, top: (_, t) => 1.165 - 0.016 * t, h: (t) => 0.02 + 0.15 * ramp(-0.05, 0.4, t) - 0.055 * ramp(0.45, 0.62, t),
    glow: [{ t: [0.16, 0.97], f: [0.76, 0.9], mat: VM.tail, n: 6 }, { t: [0.3, 0.52], f: [0.12, 0.62], mat: VM.tail, n: 2 }, { t: [0.62, 0.78], f: [0.14, 0.6], mat: 'blink', n: 1 }, { t: [0.8, 0.95], f: [0.14, 0.6], mat: VM.back, n: 1 }],
    block: { t: [0.15, 1], f: [0, 1], mat: VM.tail },
  });
  if (!near) return;
  p.region({ poly: R([[-0.08, 1.548], [0.15, 1.547], [0.15, 1.562], [-0.08, 1.563]]), mat: VM.stop });
  p.region({ poly: R([[0.41, 1.07], [0.41, 1.1], [-0.08, 1.105], [-0.08, 1.075]]), mat: VM.chrome });
  p.region({ poly: R([[-0.08, 0.84], [0.21, 0.84], [0.25, 0.86], [0.27, 1.025], [0.23, 1.044], [-0.08, 1.044]]), mat: b.paint, inset: 0.026, wall: b.paint });
  p.region({ poly: R([[-0.08, 0.27], [0.44, 0.27], [0.49, 0.3], [0.45, 0.385], [-0.08, 0.39]]), mat: VM.steel });
  p.region({ poly: R([[0.58, 0.47], [0.79, 0.478], [0.8, 0.508], [0.58, 0.502]]), mat: VM.red2 });
  // tailgate cut and bumper seam
  shut(p, R([[-0.08, 0.79], [0.3, 0.79], [0.6, 0.794], [0.68, 0.85], [0.71, 1.0]]));
  shut(p, b.side([[2.12, 0.99], [2.07, 0.86], [1.97, 0.785], [1.8, 0.748], [1.69, 0.735]]));
}

const DOORS: V2[][] = [
  [[-0.905, 1.072], [-0.93, 0.97], [-0.938, 0.8], [-0.925, 0.6], [-0.89, 0.45], [-0.83, 0.372], [-0.6, 0.368], [-0.2, 0.366], [0.3, 0.366], [0.7, 0.368], [0.82, 0.39], [0.86, 0.47], [0.905, 0.6], [0.985, 0.76], [1.1, 0.9], [1.17, 1.0], [1.19, 1.14]],
  [[0.125, 1.104], [0.132, 0.95], [0.135, 0.75], [0.132, 0.55], [0.125, 0.368]],
];
/** Hangs the two rear doors into a finished body: along the shut-lines, up the middle of the pillars and the seam above the windows. `full` is what stretched it, `skin` how many indices are the body itself, `floor` the height of the floor inside, `back` the far edge of the window frame from the top down, as z and height of the finished car. */
export function rearDoors(g: Geo, b: Body, skin: number, full: (p: V3) => V3, floor: number, back: readonly V2[], /** a lining in plastic and cloth, or all black */ soft = true): void {
  const at = (z: number, y: number): V2 => { const p = full([0, y, z]); return [p[2], p[1]]; }, top = (z: number): V2 => at(z, b.crestY(z) - 0.026), B = (z: number, up = 0): V2 => at(z, b.cs.beltY(z) + up), [h] = at(0.13, 0), sill = B(0.6)[1], out = b.s.flank(0.14, 0.75).p[0];
  const outline = [at(0.127, 0.368), at(0.132, 0.55), at(0.135, 0.75), at(0.132, 0.95), B(0.126, -0.01), at(0.126, 1.3), top(0.128), top(0.3), top(0.5), top(0.7), ...back, B(1.19, 0.006), at(1.17, 1.0), at(1.1, 0.9), at(0.985, 0.76), at(0.905, 0.6), at(0.86, 0.47), at(0.82, 0.39), at(0.7, 0.368), at(0.3, 0.366)];
  const door = { outline, hinge: [full([out, 0, 0])[0] - 0.045, h + 0.016] as const, swing: REAR_DOOR.swing, from: 0.55, deep: [0.045, 0.09, sill - 0.012] as const, rest: [h + 0.47, 0.44, floor + 0.42] as const, step: [floor, 0.13] as const, ...(b.lod || !soft ? {} : { panel: [sill - 0.4, sill - 0.13] as const }) };
  hang(g, [{ ...door, side: 1 }, { ...door, side: -1 }], skin);
}
export const SUV_LOOK: Look = {
  def: SUV, low: { chin: 0.235, tail: 0.27 }, paint: { body: VM.paint },
  window: { frame: 0.056, rear: [[1.86, 0.06], [1.83, 0.34], [1.6, 1]], pillars: [[0.125, 0.09, 0.08], [1.03, 0.075, -0.12]], trim: VM.gloss },
  doors: DOORS,
  hood: { face: [[0, 0.93], [0.25, 0.929], [0.53, 0.92], [0.62, 0.935], [0.7, 0.956]], top: [[0.752, -1.9], [0.778, -1.65], [0.792, -1.4], [0.79, -1.2], [0.782, -1.1]] },
  screen: { pillar: 0.06, z0: -1.17, z1: -0.34, cowl: 0.08 },
  frameSeam: 0.028, upper: 0.075, ends: 0.15, pitch: 0.24, pitchTop: 0.24,
  belt(b, p, side) {
    if (b.lod < 2) cladding(b, p, b.lod ? 0.05 : 0.044, 0.335); else p.region({ poly: b.side([[-1.9, 0.1], [1.85, 0.1], [1.85, 0.36], [-1.9, 0.36]]), mat: VM.trim });
    nose(b, p, side); tail(b, p, side);
    if (side > 0 && !b.lod) flap(b, p, 1.62, 1.03, 0.15, 0.14, b.paint);
  },
  over(b, p) { if (!b.lod) brim(b, p, true, false, 0.72, [0.05]); },
};
export const SUV_WHEEL: WheelStyle = { r: 0.355, w: 0.235, rim: 0.243, kind: 'twin', own: true };

/** Rails along the roof from z0 to z1: a bar that keeps its distance from the roof all the way, and at each end a short foot that bends down onto it. */
export function rails(b: Body, g: Geo, z0: number, z1: number, x: number, mat: number, w = 0.03): void {
  if (b.lod > 1) return;
  const foot: V2[] = b.lod ? [[0, -0.008], [0.07, 0.046]] : [[0, -0.008], [0.03, 0.022], [0.075, 0.041], [0.14, 0.047]], end = foot[foot.length - 1]![0], n = b.lod ? 2 : 4;
  const l: V2[] = [...foot.map(([d, h]) => [z0 + d, h] as V2), ...Array.from({ length: n - 1 }, (_, i) => [mix(z0 + end, z1 - end, (i + 1) / n), foot[foot.length - 1]![1]] as V2), ...foot.map(([d, h]) => [z1 - d, h] as V2).reverse()];
  g.use(mat); for (const s of [1, -1]) sweep(g, l.map(([z, h]) => [s * x, b.s.over(x, z).p[1] + h, z] as V3), [0, 1, 0], barProfile(w, 0.024, b.lod ? 0 : 0.007), { flat: false });
}

export function suv(lod: number): Geo {
  const g = new Geo(), b = buildBody(SUV_LOOK, lod, g);
  wheels(b, g, SUV_WHEEL);
  rails(b, g, -0.12, 1.72, 0.55, VM.trim);
  trimmings(b, g, {
    body: VM.paint, reg: 'DKRM 260', mirror: { z: -0.76, y: 1.108, size: [0.21, 0.155, 0.13], round: 12 }, handles: { z: [-0.05, 0.98], up: 0.036 },
    plateF: 0.53, plateR: 0.942, sink: 0.014, wipers: { z0: -1.17, bow: 0.3, x: [[-0.59, 0.33], [0, 0.71]], blade: [0.66, 0.53] }, fin: 1.66,
  });
  return g;
}
export const suvLods = () => [0, 1, 2].map(suv);

/**
 * Patrol car as it has been painted here since 2017: dark metallic grey, white doors with pale streaks and black letters, a white number behind them,
 * light bar, push bar, black steel wheels with bright caps. The same body stretched to full size.
 */
const PATROL: Look = {
  ...SUV_LOOK, spare: true, span: 0.3, pitch: 0.42, pitchTop: 0.36, rows: [0.1, 0.45, 0.8], upper: 0.12, ends: 0.18, frameSeam: 0,
  belt(b, p, side) {
    const near = !b.lod, S = (l: V2[]) => b.side(l), B = (z: number) => b.cs.beltY(z) + 0.002, o = DOORS[0]!, rail = (z: number) => b.crestY(z) - 0.05;
    // both doors up to the windows; far away their corners are enough
    const edge = near ? o : [0, 2, 4, 6, 9, 11, 13, 16].map((i) => o[i]!), zs = near ? [1.0, 0.75, 0.5, 0.25, 0, -0.25, -0.5, -0.75] : [0.5, -0.2];
    p.region({ poly: S([...edge.slice(0, -1), [1.19, B(1.19)], ...zs.map((z) => [z, B(z)] as V2), [-0.905, B(-0.905)]]), mat: VM.white });
    for (const [y, w] of near ? ([[0.965, 0.05], [0.85, 0.07]] as const) : []) p.region({ poly: S([[1.02, y], [0.45, y - 0.11], [-0.2, y - 0.3 - w * 0.3], [-0.72, y - 0.5 - w], [-0.4, y - 0.5 - w], [0.15, y - 0.29 - w * 0.9], [0.6, y - 0.13 - w * 0.5]]), mat: VM.ash });
    if (near) for (const l of DOORS) shut(p, S(keyed(b, l, this.rows)));
    if (b.lod < 2) cladding(b, p, b.lod ? 0.06 : 0.056, 0.43); else p.region({ poly: S([[-1.9, 0.1], [1.85, 0.1], [1.85, 0.4], [-1.9, 0.4]]), mat: VM.trim });
    // the pillar behind the rear door is painted
    p.region({ poly: S([[1.06, B(1.06)], [1.27, B(1.27)], [1.12, rail(1.12)], [0.93, rail(0.93)]]), mat: b.paint });
    nose(b, p, side, true); tail(b, p, side, true);
    if (b.lod < 2) sign(b, p, side, 'POLICE', -0.02, 0.71, 0.19, VM.gloss, 0.27, 1.22);
    if (near) sign(b, p, side, UNIT, 1.62, 1.0, 0.1, VM.white, 0.2, 1);
  },
  over(b, p, side) {
    SUV_LOOK.over!(b, p, side);
    // on the hood, for whoever sees it in the mirror or stands in front of it
    if (!b.lod) for (const q of strokes('POLICE', 0.17, 0.24, 0.84, 1.15)) { const l = q.map(([x, v]) => [-side * x, -1.86 + v] as V2); if (l.some((v) => v[0] > -0.02)) p.region({ poly: l, mat: VM.white }); }
  },
};
/** Invented, like every number in this city. */
const UNIT = '1417';
export function police(lod: number): Geo {
  const g = new Geo(), b = buildBody(PATROL, lod, g), skin = g.idx.length;
  // full-size proportions: longer wheelbase and nose
  const zz = new Curve([[-2.6, -2.79], [-2.35, -2.525], [-1.43, -1.605], [-0.6, -0.72], [0.4, 0.4], [1.29, 1.415], [2.35, 2.525], [2.6, 2.79]], 0.1), full = ([x, y, z]: V3): V3 => [x * 1.045, y * 1.045, zz.at(z)];
  trimmings(b, g, {
    bent: full,
    body: VM.paint, reg: 'CMPB 158', mirror: { z: -0.76, y: 1.108, size: [0.21, 0.155, 0.13], mat: VM.trim, round: 12 }, handles: { z: [-0.05, 0.98], up: 0.036, mat: VM.trim },
    plateF: 0.5, plateR: 0.942, sink: 0.012, wipers: { z0: -1.17, bow: 0.3, x: [[-0.59, 0.33], [0, 0.71]], blade: [0.66, 0.53] },
  });
  lightBar(g, b.s.over(0, 0.1).p[1] + 0.03, 0.1, 1.16, lod);
  if (!lod) {
    // push bar: two broad uprights with rubber faces, cross tubes, hoops round the corners; roof number for the helicopter
    g.use(VM.trim);
    for (const s of [1, -1]) {
      sweep(g, [[s * 0.33, 0.36, -2.37], [s * 0.33, 0.42, -2.46], [s * 0.33, 0.6, -2.5], [s * 0.33, 0.84, -2.48], [s * 0.32, 0.99, -2.42], [s * 0.31, 1.03, -2.33]], [0, 0, -1], barProfile(0.06, 0.11, 0.02), {});
      sweep(g, [[s * 0.34, 0.95, -2.42], [s * 0.6, 0.94, -2.37], [s * 0.74, 0.88, -2.27], [s * 0.77, 0.7, -2.23], [s * 0.74, 0.52, -2.25], [s * 0.6, 0.45, -2.36], [s * 0.34, 0.44, -2.44]], (i) => (i < 2 ? [0, 1, 0] : i < 5 ? [s, 0, 0] : [0, -1, 0]), barProfile(0.04, 0.04, FINE.on ? 0.012 : 0), {});
    }
    for (const y of [0.5, 0.9]) g.tube([[-0.31, y, -2.46], [0.31, y, -2.46]], 0.022, 6, false);
    g.use(VM.white);
    text(g, UNIT, [0, b.s.over(0, 1.05).p[1] + 0.012, 1.05], [1, 0, 0], v3up(b, 1.05), 0.3, 0.17, 0.82);
  }
  warp(g, full); if (lod < 2) rearDoors(g, b, skin, full, 0.5, [[0.99, 1.672], [1.035, 1.6], [1.066, 1.52], [1.087, 1.44], [1.108, 1.36], [1.132, 1.28], [1.153, 1.21]]);
  const style: WheelStyle = { r: 0.375, w: 0.245, rim: 0.232, kind: 'steel', dark: true, cap: true }, w = wheelOf(style, lod), x = lod < 2 ? 0.845 : 0.875;
  for (const s of [1, -1] as const) { mount(g, w, x, style.r, -1.605, s, true, style.r); mount(g, w, x, style.r, 1.415, s, false, style.r); }
  return g;
}
const v3up = (b: Body, z: number): [number, number, number] => { const n = b.s.over(0, z).n; return [0, n[2], -n[1]]; };
export const policeLods = () => [0, 1, 2].map(police);
