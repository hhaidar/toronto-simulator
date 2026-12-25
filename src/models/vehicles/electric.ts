/**
 * The two shapes most electric cars here have: a low saloon and a round-backed crossover. No grille, a glass roof in one sweep with the screens,
 * handles that lie flush, smooth covers on the wheels, black trim instead of chrome.
 */
import { Geo, type V2 } from '../../core/geo.ts';
import { type Body, buildBody, type Look, shut, type Side } from './kit/body.ts';
import type { CarDef } from './kit/carshell.ts';
import { grille, lamp, skirt, trimmings, wheels } from './kit/features.ts';
import { VM } from './kit/mats.ts';
import { mix, ramp, ribbon, vault } from './kit/math.ts';
import { stopLamp, type WheelStyle } from './kit/parts.ts';
import type { Patch } from './kit/patch.ts';
import { cladding } from './suv.ts';

const SALOON: CarDef = {
  len: 4.72, zF: -1.515, zR: 1.36, tyreR: 0.335, tyreW: 0.225, track: 0.8, archR: 0.38,
  half: [[-2.36, 0.875], [-1.95, 0.905], [-1.515, 0.922], [-0.6, 0.908], [0.3, 0.908], [1.36, 0.925], [1.9, 0.905], [2.36, 0.865]],
  crease: [[-2.36, 0.64], [-1.95, 0.7], [-1.5, 0.755], [-0.5, 0.79], [0.5, 0.815], [1.5, 0.845], [2.36, 0.865]],
  belt: [[-2.36, 0.88], [-1.4, 0.905], [-0.9, 0.915], [0, 0.937], [1, 0.968], [1.8, 1.01], [2.36, 1.03]],
  sill: 0.18, ledge: [[-1.6, 0], [-1.2, 0.016], [-0.8, 0.026], [0.8, 0.03], [1.3, 0.05], [1.7, 0.09], [2.1, 0.09], [2.36, 0.08]],
  ledgeSoft: [[-1.2, 0.03], [0.9, 0.026], [1.35, 0.06], [1.8, 0.13], [2.36, 0.13]],
  glass: [0.4, 0.36], flare: [0.02, 0.19], creaseSoft: 0.022, barrel: 0.09, hollow: 0.01,
  lower: [[-2.36, 0.655], [-2.2, 0.735], [-2.0, 0.795], [-1.6, 0.868], [-1.25, 0.922], [-0.9, 0.96], [0, 1.0], [1.5, 1.055], [1.9, 1.08], [2.15, 1.088], [2.3, 1.09], [2.36, 1.085]],
  crown: [[-2.36, 0.15], [-1.8, 0.11], [-1.0, 0.09], [1.4, 0.06], [2.36, 0.06]],
  screen: { a: [-1.33, 0.922], b: [-0.3, 1.392], sag: 0.032, bow: 0.33 },
  roof: vault([0.15, 1.443], [[-0.6, 9.5], [-0.2, 5], [0, 1.6], [0.15, 0], [0.5, -2.6], [0.8, -5.4], [1.1, -9.7], [1.4, -15], [1.7, -20.5], [2, -24], [2.3, -25]]), roofCrown: 0.065,
  back: { bow: 0.22, over: [0.7, 1.4] },
  nose: [[0.12, -2.19], [0.2, -2.265], [0.3, -2.322], [0.4, -2.35], [0.5, -2.36], [0.58, -2.35], [0.66, -2.312], [0.73, -2.235], [0.8, -2.11], [0.88, -1.92], [0.98, -1.62]],
  tail: [[0.15, 2.17], [0.24, 2.24], [0.34, 2.298], [0.44, 2.342], [0.54, 2.36], [0.64, 2.354], [0.74, 2.325], [0.84, 2.288], [0.94, 2.28], [1.02, 2.296], [1.07, 2.31], [1.2, 2.26]],
  noseBow: [0.2, 0.34], tailBow: [0.15, 0.3], cornerF: [0.46, 0.58], cornerR: [0.4, 0.5],
  edgeIn: [[-2.36, 0.22], [-1.7, 0.17], [-1.1, 0.09], [-0.6, 0.08], [0.3, 0.13], [1.2, 0.12], [1.9, 0.12], [2.36, 0.11]],
  edgeDown: [[-2.36, 0.12], [-1.7, 0.12], [-1.1, 0.08], [-0.6, 0.075], [0.3, 0.08], [1.2, 0.085], [1.9, 0.085], [2.36, 0.07]],
  fan: { x: 0.45, zf: -1.93, zr: 1.84, rf: 0.5, rr: 0.5 },
};
const CROSSOVER: CarDef = {
  len: 4.75, zF: -1.505, zR: 1.385, tyreR: 0.356, tyreW: 0.245, track: 0.825, archR: 0.408,
  half: [[-2.375, 0.895], [-1.95, 0.932], [-1.505, 0.952], [-0.5, 0.938], [0.4, 0.938], [1.385, 0.956], [1.9, 0.932], [2.375, 0.88]],
  crease: [[-2.375, 0.75], [-1.95, 0.81], [-1.5, 0.862], [-0.5, 0.895], [0.5, 0.922], [1.5, 0.955], [2.375, 0.975]],
  belt: [[-2.375, 1.0], [-1.4, 1.022], [-0.9, 1.03], [0, 1.052], [1, 1.088], [1.7, 1.135], [2.375, 1.16]],
  sill: 0.235, ledge: [[-1.6, 0], [-1.2, 0.015], [-0.8, 0.025], [0.8, 0.03], [1.4, 0.05], [1.9, 0.09], [2.375, 0.08]],
  ledgeSoft: [[-1.2, 0.03], [0.9, 0.026], [1.5, 0.06], [2.0, 0.12], [2.375, 0.12]],
  glass: [0.35, 0.3], flare: [0.022, 0.2], creaseSoft: 0.024, barrel: 0.095, hollow: 0.012,
  lower: [[-2.375, 0.8], [-2.2, 0.876], [-2.0, 0.93], [-1.6, 1.0], [-1.25, 1.048], [-0.9, 1.08], [0, 1.1], [1.6, 1.14], [2.0, 1.165], [2.2, 1.172], [2.375, 1.168]],
  crown: [[-2.375, 0.14], [-1.8, 0.1], [-1.0, 0.08], [1.4, 0.06], [2.375, 0.06]],
  screen: { a: [-1.33, 1.045], b: [-0.34, 1.565], sag: 0.034, bow: 0.32 },
  roof: vault([0.2, 1.627], [[-0.6, 10], [-0.2, 5], [0.05, 1.6], [0.2, 0], [0.6, -3], [0.9, -6.5], [1.2, -12], [1.5, -19], [1.8, -26], [2.1, -30], [2.4, -30.5]]), roofCrown: 0.062,
  back: { bow: 0.2, over: [0.9, 1.6] },
  nose: [[0.2, -2.2], [0.28, -2.272], [0.4, -2.336], [0.52, -2.368], [0.62, -2.375], [0.72, -2.352], [0.8, -2.3], [0.88, -2.2], [0.96, -2.03], [1.05, -1.78]],
  tail: [[0.2, 2.18], [0.3, 2.25], [0.42, 2.318], [0.54, 2.362], [0.64, 2.375], [0.74, 2.362], [0.84, 2.325], [0.95, 2.29], [1.06, 2.288], [1.13, 2.306], [1.25, 2.26]],
  noseBow: [0.19, 0.32], tailBow: [0.15, 0.28], cornerF: [0.44, 0.56], cornerR: [0.4, 0.48],
  edgeIn: [[-2.375, 0.21], [-1.7, 0.16], [-1.1, 0.09], [-0.6, 0.08], [0.3, 0.13], [1.2, 0.125], [1.9, 0.12], [2.375, 0.12]],
  edgeDown: [[-2.375, 0.12], [-1.7, 0.12], [-1.1, 0.08], [-0.6, 0.075], [0.3, 0.085], [1.2, 0.09], [1.9, 0.085], [2.375, 0.075]],
  fan: { x: 0.45, zf: -1.94, zr: 1.86, rf: 0.5, rr: 0.5 },
};

/** The rare third one: a long hood, a roof that starts to fall right behind the windscreen, haunches over the rear wheels. */
const FASTBACK: CarDef = {
  ...CROSSOVER, len: 4.71, zF: -1.505, zR: 1.475, tyreR: 0.362, archR: 0.412,
  half: [[-2.355, 0.9], [-1.95, 0.93], [-1.505, 0.946], [-0.5, 0.922], [0.4, 0.918], [1.0, 0.934], [1.475, 0.956], [1.95, 0.93], [2.355, 0.87]],
  crease: [[-2.355, 0.79], [-1.95, 0.85], [-1.5, 0.892], [-0.5, 0.902], [0.4, 0.912], [1.0, 0.95], [1.5, 0.985], [2.355, 0.98]],
  belt: [[-2.355, 1.02], [-1.4, 1.04], [-0.9, 1.045], [0, 1.058], [0.8, 1.078], [1.4, 1.13], [1.9, 1.17], [2.355, 1.18]],
  lower: [[-2.355, 0.86], [-2.2, 0.926], [-2.0, 0.965], [-1.6, 1.022], [-1.2, 1.062], [-0.9, 1.085], [0, 1.1], [1.6, 1.15], [2.0, 1.178], [2.2, 1.186], [2.355, 1.18]],
  screen: { a: [-1.2, 1.065], b: [-0.2, 1.56], sag: 0.034, bow: 0.32 },
  roof: vault([0.2, 1.607], [[-0.5, 10], [-0.1, 5], [0.1, 1.6], [0.2, 0], [0.5, -2.8], [0.8, -6.2], [1.1, -10.5], [1.4, -15.5], [1.7, -20.5], [2, -24.5], [2.3, -25.5]]),
  back: { bow: 0.2, over: [0.8, 1.5] },
  nose: [[0.2, -2.19], [0.28, -2.258], [0.4, -2.318], [0.52, -2.346], [0.66, -2.355], [0.78, -2.338], [0.86, -2.29], [0.93, -2.19], [0.99, -2.02], [1.05, -1.8]],
  tail: [[0.2, 2.18], [0.3, 2.245], [0.42, 2.305], [0.54, 2.345], [0.64, 2.355], [0.76, 2.34], [0.86, 2.31], [0.97, 2.285], [1.08, 2.29], [1.15, 2.305], [1.25, 2.25]],
  cornerF: [0.42, 0.54], fan: { x: 0.45, zf: -1.94, zr: 1.88, rf: 0.5, rr: 0.5 },
};

/** Where things are on nose and tail: how much higher than on the saloon. */
interface Cut { up: number; tall: number }
function nose(b: Body, p: Patch, side: Side, { up }: Cut): void {
  const near = !b.lod, s = b.s, F = (l: V2[]) => b.front(l.map(([x, y]) => [x, y + up] as V2)), cy = (u: number) => b.crestU(u);
  // a smooth face: all the air it needs goes in through one slot down in the bumper
  if (b.lod < 2) {
    if (near) skirt(b, p, -0.05, s.uz(-1.88, 0.25), (u) => 0.232 + up * 0.8 + 0.015 * ramp(0.7, 1.1, u));
    grille(b, p, (near ? [[0, 0.285], [0.42, 0.288], [0.56, 0.305], [0.585, 0.33], [0.5, 0.368], [0.4, 0.378], [0, 0.382]] : [[0, 0.285], [0.56, 0.31], [0.5, 0.375], [0, 0.382]]).map(([x, y]) => [x!, y! + up] as V2), [{ y: 0.33 + up, h: 0.012, x: 0.52, mat: VM.trim, in: 0.012 }], { depth: 0.04, wall: VM.trim });
    if (near) p.region({ poly: F([[0.715, 0.325], [0.748, 0.33], [0.782, 0.415], [0.776, 0.44], [0.745, 0.42]]), mat: VM.gloss, inset: 0.016, wall: VM.gap });
  } else p.region({ poly: F([[-0.1, 0.28], [0.56, 0.3], [0.5, 0.38], [-0.1, 0.385]]), mat: VM.gap });
  const u0 = s.ux(0.46, 0.62 + up), u1 = s.uz(-1.72, 0.74 + up), at = lamp(b, p, side, {
    u0, u1, base: VM.housing, top: (u, t) => cy(u) - mix(0.042, 0.016, t), h: (t) => mix(0.05, 0.088, ramp(0, 0.5, t)) * (1 - ramp(0.55, 1.03, t)) + 0.01 * (1 - t),
    glow: [{ t: [0.04, 0.86], f: [0.76, 0.92], f1: [0.6, 0.9], mat: VM.head, n: 7 }, { t: [0.62, 0.84], f: [0.14, 0.44], mat: 'blink', n: 2 }],
    eyes: [[0.3, 0.38, 0.026], [0.48, 0.4, 0.028]], block: { t: [0.06, 0.62], f: [0.15, 0.9], mat: VM.head },
  });
  if (near) shut(p, [at((s.uz(-1.95, 0.7 + up) - u0) / (u1 - u0), -0.06), ...b.side([[-1.9, 0.62 + up], [-1.83, 0.6 + up], [-1.74, 0.592 + up]])]);
}
function tail(b: Body, p: Patch, side: Side, { up, tall }: Cut): void {
  const { lod, s } = b, near = !lod, R = (l: V2[]) => b.rear(l.map(([x, y]) => [x, y + up] as V2)), cy = (u: number) => b.crestU(u), k = 1 + tall;
  if (lod < 2) p.region({ poly: R(near ? [[0.84, 0.05], [0.835, 0.29], [0.72, 0.31], [0.6, 0.34], [0.5, 0.4], [0.3, 0.41], [-0.08, 0.412], [-0.08, 0.05]] : [[0.83, 0.05], [0.8, 0.29], [0.5, 0.4], [-0.1, 0.41], [-0.1, 0.05]]), mat: VM.trim });
  // the lamp is an arrow head: it comes round the corner in a point and ends on the lid
  const u0 = s.uz(1.83, 0.9 + up), u1 = s.ux(0.47, 0.88 + up, true), at = lamp(b, p, side, {
    u0, u1, base: near ? VM.red2 : VM.tail, top: (u, t) => cy(u) - mix(0.05, 0.09, ramp(0, 0.7, t)), h: (t) => (0.012 + 0.125 * ramp(-0.05, 0.6, t)) * k,
    glow: [{ t: [0.12, 0.96], f: [0.78, 0.9], mat: VM.tail, n: 6 }, { t: [0.88, 0.96], f: [0.12, 0.78], mat: VM.tail, n: 1 }, { t: [0.4, 0.88], f: [0.1, 0.22], mat: VM.tail, n: 3 }, { t: [0.5, 0.66], f: [0.32, 0.68], mat: 'blink', n: 1 }, { t: [0.68, 0.85], f: [0.32, 0.68], mat: VM.back, n: 1 }],
    block: { t: [0.15, 1], f: [0, 1], mat: VM.tail },
  });
  if (!near) return;
  p.region({ poly: R([[-0.08, 0.735], [0.19, 0.735], [0.225, 0.755], [0.24, 0.87], [0.2, 0.886], [-0.08, 0.886]]), mat: b.lid, inset: 0.028, wall: b.lid });
  p.region({ poly: R([[0.8, 0.43], [0.8, 0.452], [0.64, 0.45], [0.62, 0.436]]), mat: VM.red2 });
  p.region({ poly: R([[0.3, 0.235], [0.27, 0.35], [-0.08, 0.35], [-0.08, 0.235]]), mat: VM.gap, inset: 0.025, wall: VM.trim });
  shut(p, [at((s.uz(2.02, 0.9 + up) - u0) / (u1 - u0), -0.05), ...b.side([[1.98, 0.75 + up], [1.88, 0.69 + up], [1.74, 0.665 + up]])]);
}
/** Front and rear of the third one: a closed shield with a groove round it, tail lamps of three upright bars. */
function shield(b: Body, p: Patch, side: Side): void {
  const near = !b.lod, s = b.s, cy = (u: number) => b.crestU(u);
  if (b.lod < 2) {
    if (near) { skirt(b, p, -0.05, s.uz(-1.88, 0.25), (u) => 0.3 + 0.015 * ramp(0.7, 1.1, u)); shut(p, b.front([[-0.02, 0.595], [0.36, 0.6], [0.455, 0.64], [0.515, 0.735], [0.5, 0.795], [0.45, 0.822]]), 0.009); }
    grille(b, p, near ? [[0, 0.35], [0.5, 0.352], [0.62, 0.375], [0.66, 0.41], [0.56, 0.462], [0.46, 0.478], [0, 0.482]] : [[0, 0.35], [0.62, 0.375], [0.56, 0.47], [0, 0.482]], [{ y: 0.41, h: 0.013, x: 0.56, mat: VM.trim, in: 0.012 }], { depth: 0.04, wall: VM.trim });
  } else p.region({ poly: b.front([[-0.1, 0.35], [0.62, 0.38], [0.5, 0.48], [-0.1, 0.485]]), mat: VM.gap });
  const u0 = s.ux(0.5, 0.79), u1 = s.uz(-1.74, 0.9), at = lamp(b, p, side, {
    u0, u1, base: VM.housing, top: (u, t) => cy(u) - mix(0.05, 0.022, t), h: (t) => mix(0.105, 0.075, t) * (1 - ramp(0.7, 1.03, t)) + 0.01 * (1 - t),
    glow: [{ t: [0.05, 0.2], f: [0.12, 0.9], mat: VM.head, n: 1 }, { t: [0.25, 0.38], f: [0.12, 0.9], mat: VM.head, n: 1 }, { t: [0.6, 0.86], f: [0.2, 0.62], mat: 'blink', n: 2 }], eyes: [[0.5, 0.5, 0.03]], block: { t: [0.05, 0.6], f: [0.12, 0.9], mat: VM.head },
  });
  if (near) shut(p, [at((s.uz(-1.95, 0.86) - u0) / (u1 - u0), -0.06), ...b.side([[-1.9, 0.79], [-1.83, 0.765], [-1.74, 0.755]])]);
}
function bars(b: Body, p: Patch, side: Side): void {
  const { lod, s } = b, near = !lod, R = (l: V2[]) => b.rear(l), cy = (u: number) => b.crestU(u);
  if (lod < 2) p.region({ poly: R(near ? [[0.84, 0.05], [0.835, 0.42], [0.72, 0.44], [0.6, 0.47], [0.5, 0.53], [0.3, 0.54], [-0.08, 0.542], [-0.08, 0.05]] : [[0.83, 0.05], [0.8, 0.42], [0.5, 0.53], [-0.1, 0.54], [-0.1, 0.05]]), mat: VM.trim });
  const u0 = s.uz(2.0, 1.02), u1 = s.ux(0.4, 1.0, true), g = (a: number, z: number): { t: V2; f: V2; mat: number; n: number } => ({ t: [a, z], f: [0.1, 0.92], mat: VM.tail, n: 1 }), at = lamp(b, p, side, {
    u0, u1, base: VM.housing, top: (u, t) => cy(u) - mix(0.062, 0.085, t), h: (t) => mix(0.12, 0.165, ramp(0, 0.4, t)) - 0.05 * ramp(0.8, 1, t),
    glow: [g(0.12, 0.27), g(0.38, 0.53), g(0.64, 0.79), { t: [0.86, 0.95], f: [0.2, 0.55], mat: 'blink', n: 1 }], block: { t: [0.12, 0.8], f: [0.1, 0.9], mat: VM.tail },
  });
  if (!near) return;
  p.region({ poly: R([[-0.08, 0.83], [0.19, 0.83], [0.225, 0.85], [0.24, 0.985], [0.2, 1.0], [-0.08, 1.0]]), mat: b.lid, inset: 0.028, wall: b.lid });
  p.region({ poly: R([[0.82, 0.56], [0.82, 0.585], [0.68, 0.58], [0.66, 0.565]]), mat: VM.red2 }); p.region({ poly: R([[0.62, 0.41], [0.62, 0.45], [0.46, 0.455], [0.46, 0.415]]), mat: VM.back });
  shut(p, [at((s.uz(2.08, 1.02) - u0) / (u1 - u0), -0.05), ...b.side([[2.0, 0.85], [1.94, 0.8], [1.86, 0.78]])]);
}
/** Handles that lie in the door, and the little black wedge with the camera behind the front wheel. */
function flush(b: Body, p: Patch, z: number[]): void {
  if (b.lod) return; const y = (q: number) => b.cs.creaseY(q) + 0.047, bar = (q: number, l: number, h: number): V2[] => [[q - l, y(q) - h], [q + l, y(q) - h * 0.8], [q + l + 0.008, y(q)], [q + l, y(q) + h], [q - l, y(q) + h * 0.8], [q - l - 0.008, y(q)]];
  for (const q of z) p.region({ poly: b.side(bar(q, 0.108, 0.0155)), mat: VM.gap }).region({ poly: b.side(bar(q, 0.104, 0.0115)), mat: VM.gloss });
  const c = b.d.zF + b.d.archR + 0.035, h = b.cs.creaseY(c) - 0.01; p.region({ poly: b.side([[c, h], [c + 0.15, h + 0.012], [c + 0.13, h + 0.03], [c + 0.02, h + 0.03]]), mat: VM.gloss });
}
/** One dark pane from screen to screen; `beams`: where it is divided. */
function roof(k: Look, b: Body, p: Patch, beams: number[]): void {
  const n = [7, 3, 1][b.lod]!, m = [8, 4, 2][b.lod]!, sc = k.screen!, bl = k.backlight!, bow = b.d.screen.bow * 0.8, bowR = b.d.back!.bow * 0.8, side = (z: number) => b.crestX(z) - 0.05;
  const front = (x: number) => sc.z1 + bow * x * x - 0.012, back = (x: number) => bl.z0 - bowR * x * x + 0.012; let z0 = front(0.55), z1 = back(0.55); for (let i = 0; i < 8; i++) { z0 = front(side(z0)); z1 = back(side(z1)); }
  const o: V2[] = []; for (let i = 0; i <= n; i++) { const x = mix(-0.08, side(z0), i / n); o.push([x, front(Math.max(0, x))]); } for (let i = 1; i < m; i++) { const z = mix(z0, z1, i / m); o.push([side(z), z]); } for (let i = n; i >= 0; i--) { const x = mix(-0.08, side(z1), i / n); o.push([x, back(Math.max(0, x))]); }
  p.region({ poly: o, mat: VM.gloss }); if (!b.lod) for (const z of beams) p.region({ poly: ribbon([[-0.08, z], [side(z) * 0.5, z + 0.004], [side(z), z + 0.014]], 0.01), mat: VM.gap });
}

const LOW: Cut = { up: 0, tall: 0 }, HIGH: Cut = { up: 0.115, tall: 0.12 };
export const ELECTRIC_LOOK: Look = {
  def: SALOON, ends: 0.055, low: { chin: 0.165, tail: 0.2 }, paint: { body: VM.paint },
  window: { frame: 0.032, rear: [[1.6, 0], [1.54, 0.34], [1.16, 1]], pillars: [[0.12, 0.08, 0.1], [1.05, 0.03, -0.3]], trim: VM.gloss },
  doors: [
    [[-0.92, 0.91], [-0.945, 0.82], [-0.95, 0.68], [-0.935, 0.52], [-0.9, 0.38], [-0.84, 0.25], [-0.6, 0.245], [-0.3, 0.243], [0, 0.242], [0.4, 0.242], [0.78, 0.245], [0.9, 0.275], [0.94, 0.36], [0.965, 0.5], [1.02, 0.63], [1.11, 0.74], [1.22, 0.83], [1.275, 0.91], [1.285, 0.978]],
    [[0.125, 0.94], [0.132, 0.82], [0.135, 0.66], [0.132, 0.46], [0.125, 0.245]],
  ],
  hood: { face: [[0, 0.62], [0.25, 0.619], [0.46, 0.622], [0.6, 0.645], [0.7, 0.68]], top: [[0.735, -1.95], [0.768, -1.7], [0.785, -1.45], [0.782, -1.3], [0.768, -1.18]] },
  trunk: { face: [[0, 0.71], [0.25, 0.71], [0.44, 0.714], [0.54, 0.75], [0.58, 0.84], [0.6, 0.93], [0.61, 0.98]], top: [[0.64, 2.12], [0.66, 2.0], [0.668, 1.92]] },
  screen: { pillar: 0.042, z0: -1.27, z1: -0.29, cowl: 0.07 }, backlight: { pillar: 0.05, z0: 0.96, z1: 1.95 },
  belt(b, p, side) { nose(b, p, side, LOW); tail(b, p, side, LOW); flush(b, p, [-0.08, 1.02]); }, over(b, p) { roof(this, b, p, [0.16]); },
};
export const CROSSOVER_LOOK: Look = {
  def: CROSSOVER, ends: 0.055, low: { chin: 0.215, tail: 0.25 }, paint: { body: VM.paint },
  window: { frame: 0.036, rear: [[1.84, 0.02], [1.78, 0.3], [1.4, 1]], pillars: [[0.13, 0.085, 0.09], [1.06, 0.06, -0.24]], trim: VM.gloss },
  doors: [
    [[-0.91, 1.024], [-0.935, 0.93], [-0.94, 0.78], [-0.928, 0.6], [-0.89, 0.45], [-0.83, 0.33], [-0.6, 0.326], [-0.2, 0.324], [0.3, 0.324], [0.76, 0.326], [0.88, 0.355], [0.925, 0.45], [0.955, 0.58], [1.02, 0.72], [1.13, 0.85], [1.23, 0.945], [1.27, 1.02], [1.28, 1.098]],
    [[0.135, 1.054], [0.142, 0.93], [0.145, 0.75], [0.142, 0.55], [0.135, 0.326]],
  ],
  hood: { face: [[0, 0.755], [0.25, 0.754], [0.46, 0.756], [0.6, 0.778], [0.7, 0.81]], top: [[0.745, -1.95], [0.78, -1.7], [0.8, -1.45], [0.798, -1.3], [0.785, -1.18]] },
  trunk: { face: [[0, 0.79], [0.25, 0.79], [0.46, 0.795], [0.56, 0.835], [0.6, 0.93], [0.62, 1.02], [0.63, 1.07]], top: [[0.665, 2.12], [0.69, 1.98], [0.7, 1.7], [0.668, 1.35]] },
  screen: { pillar: 0.046, z0: -1.27, z1: -0.33, cowl: 0.07 }, backlight: { pillar: 0.056, z0: 1.3, z1: 2.08 },
  belt(b, p, side) { if (b.lod < 2) cladding(b, p, b.lod ? 0.036 : 0.03, 0.285); else p.region({ poly: b.side([[-1.9, 0.1], [1.85, 0.1], [1.85, 0.3], [-1.9, 0.3]]), mat: VM.trim }); nose(b, p, side, HIGH); tail(b, p, side, HIGH); flush(b, p, [-0.08, 1.02]); }, over(b, p) { roof(this, b, p, [1.12]); },
};
export const FASTBACK_LOOK: Look = {
  ...CROSSOVER_LOOK, def: FASTBACK, low: { chin: 0.225, tail: 0.25 },
  window: { frame: 0.034, rear: [[1.7, 0.02], [1.62, 0.32], [1.1, 1]], pillars: [[0.2, 0.085, 0.09], [1.06, 0.05, -0.3]], trim: VM.gloss },
  doors: [
    [[-0.86, 1.04], [-0.885, 0.94], [-0.89, 0.78], [-0.878, 0.6], [-0.84, 0.45], [-0.78, 0.33], [-0.5, 0.326], [-0.1, 0.324], [0.3, 0.324], [0.86, 0.326], [0.96, 0.355], [1.0, 0.45], [1.03, 0.58], [1.08, 0.72], [1.16, 0.85], [1.22, 0.945], [1.25, 1.02], [1.26, 1.094]],
    [[0.205, 1.06], [0.212, 0.93], [0.215, 0.75], [0.212, 0.55], [0.205, 0.326]],
  ],
  hood: { face: [[0, 0.825], [0.25, 0.825], [0.46, 0.828], [0.6, 0.845], [0.7, 0.875]], top: [[0.745, -1.95], [0.78, -1.7], [0.8, -1.4], [0.798, -1.2], [0.785, -1.06]] },
  trunk: { face: [[0, 0.79], [0.25, 0.79], [0.46, 0.795], [0.56, 0.83], [0.6, 0.86]], top: [[0.665, 2.12], [0.69, 1.98], [0.7, 1.6], [0.668, 1.2]] },
  screen: { pillar: 0.046, z0: -1.14, z1: -0.19, cowl: 0.07 }, backlight: { pillar: 0.06, z0: 1.12, z1: 2.06 },
  belt(b, p, side) { if (b.lod < 2) cladding(b, p, b.lod ? 0.042 : 0.036, 0.31); else p.region({ poly: b.side([[-1.9, 0.1], [1.9, 0.1], [1.9, 0.32], [-1.9, 0.32]]), mat: VM.trim }); shield(b, p, side); bars(b, p, side); flush(b, p, [0.0, 1.0]); }, over(b, p) { roof(this, b, p, [0.95]); },
};

export function electric(lod: number): Geo {
  const g = new Geo(), b = buildBody(ELECTRIC_LOOK, lod, g), wheel: WheelStyle = { r: 0.335, w: 0.225, rim: 0.24, kind: 'aero', dark: true };
  wheels(b, g, wheel);
  trimmings(b, g, { body: VM.paint, reg: 'GVEL 260', mirror: { z: -0.74, y: 0.945, size: [0.195, 0.125, 0.12] }, handles: { z: [], up: 0 }, plateF: 0.485, plateR: 0.81, sink: 0.006, wipers: { z0: -1.27, bow: 0.33, x: [[-0.6, 0.31], [0, 0.69]], blade: [0.61, 0.51] } });
  const foot = b.s.over(0, 1.9); stopLamp(g, foot.p, foot.n, 0.3, lod); return g;
}
export function crossover(lod: number): Geo {
  const g = new Geo(), b = buildBody(CROSSOVER_LOOK, lod, g), wheel: WheelStyle = { r: 0.356, w: 0.245, rim: 0.254, kind: 'aero', dark: true };
  wheels(b, g, wheel);
  trimmings(b, g, { body: VM.paint, reg: 'GVBT 718', mirror: { z: -0.74, y: 1.06, size: [0.205, 0.135, 0.125] }, handles: { z: [], up: 0 }, plateF: 0.6, plateR: 0.925, sink: 0.006, wipers: { z0: -1.27, bow: 0.32, x: [[-0.61, 0.32], [0, 0.71]], blade: [0.61, 0.51] } });
  const foot = b.s.over(0, 1.36); stopLamp(g, foot.p, foot.n, 0.3, lod); return g;
}
export function fastback(lod: number): Geo {
  const g = new Geo(), b = buildBody(FASTBACK_LOOK, lod, g), wheel: WheelStyle = { r: 0.362, w: 0.24, rim: 0.258, kind: 'five', dark: true };
  wheels(b, g, wheel);
  trimmings(b, g, { body: VM.paint, reg: 'GVHK 352', mirror: { z: -0.66, y: 1.075, size: [0.2, 0.13, 0.12] }, handles: { z: [], up: 0 }, plateF: 0.545, plateR: 0.915, sink: 0.006, wipers: { z0: -1.14, bow: 0.32, x: [[-0.61, 0.32], [0, 0.71]], blade: [0.61, 0.51] } });
  const foot = b.s.over(0, 1.18); stopLamp(g, foot.p, foot.n, 0.3, lod); return g;
}
