/** Medium cab-over delivery truck with an insulated box: painted cab, white body, cooling unit over the cab, roll-up door with cartons behind it. */
import { Geo, type V2, type V3, v3 } from '../../core/geo.ts';
import { M } from '../../core/materials.ts';
import { type Body, buildBody, type Look, pair, shut, type Side } from './kit/body.ts';
import { crate, type View } from './kit/crate.ts';
import { type Carton, cartons, handTruck, lining } from './kit/cargo.ts';
import { type Door, hang } from './kit/doors.ts';
import { blink, circle, grille, wheelOf } from './kit/features.ts';
import { VM } from './kit/mats.ts';
import { mix, rounded } from './kit/math.ts';
import { barProfile, handle, mount, plate, pod, sweep, type WheelStyle } from './kit/parts.ts';
import type { Patch } from './kit/patch.ts';
import { slab } from './kit/slab.ts';
import { box } from './kit/transit.ts';

const ZF = -2.6, ZR = 1.8, R = 0.39, BACK = -2.06;
/** Load box. */
const B = { half: 1.2, z0: -1.9, z1: 3.68, y0: 1.0, y1: 3.36 };
/** Opening at the back; the curtain hangs behind it at `z`, goes up by `lift` and lies under the roof from `top` on. */
const DOOR = { x: 1.06, y0: B.y0 + 0.13, y1: B.y1 - 0.24, z: B.z1 - 0.08, top: B.y1 - 0.2, lift: 1.9 };

const CAB = slab({
  zf: -3.2, zr: -2.5, fx: 0.5, fr: 0.5, sill: 0.6, waist: 1.3, lean: 0.075, tuck: 0.02, soft: 0.12, half: [[-3.8, 0.985], [-3.3, 1.0], [-2, 1.0]],
  top: [[-3.8, 2.3], [-3.3, 2.38], [-2.7, 2.42], [-2, 2.42]], crown: 0.035,
  nose: [[0.3, -3.76], [0.42, -3.795], [0.6, -3.8], [0.9, -3.79], [1.2, -3.755], [1.45, -3.68], [1.8, -3.53], [2.2, -3.33], [2.6, -3.12]], tail: -1.95,
  noseBow: [0.1, 0.06], cornerF: [0.26, 0.28], cornerR: [0.05, 0.05], edgeIn: 0.2, edgeDown: 0.15,
  wheel: { zF: ZF, zR: ZR, r: R, w: 0.24, track: 0.86, arch: 0.49 },
});

function face(b: Body, p: Patch, side: Side): void {
  const near = b.lod === 0, far = b.lod === 2, F = (l: V2[]) => b.front(l), S = (l: V2[]) => b.side(l), E = -0.08;
  // windscreen in a black surround that runs into the pillars
  if (far) { // one band of glass around the corner
    p.region({ poly: [...F([[E, 1.36]]), ...S([[-3.5, 1.38], [-2.4, 1.38], [-2.4, 2.11], [-3.24, 2.13]]), ...F([[E, 2.2]])], mat: VM.glass });
    p.region({ poly: F([[E, 0.93], [0.56, 0.93], [0.56, 1.1], [E, 1.1]]), mat: VM.gap });
    p.region({ poly: F([[0.62, 0.72], [0.9, 0.72], [0.9, 0.9], [0.62, 0.9]]), mat: VM.head });
    p.region({ poly: [...F([[E, 0]]), ...S([[-3.12, 0.1], [-3.12, 0.6]]), ...F([[E, 0.62]])], mat: VM.trim });
    return;
  }
  p.region({ poly: [...F([[E, 1.36]]), ...S([[-3.5, 1.37]]), ...F([[0.905, 2.17], [E, 2.2]])], mat: VM.gloss });
  const w1 = [...F([[E, 1.42]]), ...S([[-3.545, 1.43]]), ...F([[0.85, 2.12], [E, 2.145]])];
  p.region({ poly: near ? rounded(w1, [0, 0.06, 0.06, 0], 0.04) : w1, mat: VM.glass });
  // bumper, lamps, grille
  p.region({ poly: [...F([[E, 0]]), ...S([[-3.11, 0.1], [-3.12, 0.6]]), ...F([[E, 0.62]])], mat: VM.trim, inset: near ? -0.022 : 0, wall: VM.trim });
  const l0 = b.s.ux(0.6, 0.8), l1 = b.s.uz(-3.4, 0.8), at = (t: number, y: number): V2 => [mix(l0, l1, t), y];
  p.region({ poly: near ? rounded([at(0, 0.68), at(1, 0.7), at(1.02, 0.9), at(0.02, 0.92)], 0.035, 0.03) : [at(0, 0.68), at(1, 0.7), at(1, 0.9), at(0, 0.92)], mat: VM.housing, inset: near ? 0.01 : 0, wall: VM.gap });
  if (!near) { p.region({ poly: [at(0.08, 0.72), at(0.55, 0.72), at(0.55, 0.88), at(0.08, 0.88)], mat: VM.head }); p.region({ poly: F([[E, 0.93], [0.56, 0.93], [0.56, 1.1], [E, 1.1]]), mat: VM.gap }); return; }
  for (const t of [0.2, 0.5]) p.region({ poly: circle(mix(l0, l1, t), 0.8, 0.078, 12), mat: VM.chrome, inset: 0.01 }).region({ poly: circle(mix(l0, l1, t), 0.8, 0.055, 10), mat: VM.head, inset: 0.01 });
  p.region({ poly: [at(0.72, 0.72), at(0.97, 0.73), at(0.97, 0.88), at(0.72, 0.895)], mat: blink(side), inset: 0.01 });
  grille(b, p, [[0, 0.72], [0.5, 0.72], [0.54, 0.75], [0.56, 1.05], [0.52, 1.1], [0, 1.1]], [0.79, 0.88, 0.97].map((y, i) => ({ y, h: i === 2 ? 0.03 : 0.018, x: 0.53, mat: i === 2 ? VM.chrome : VM.trim, in: 0.008 })), { depth: 0.03 });
  grille(b, p, [[0, 0.44], [0.4, 0.44], [0.44, 0.47], [0.44, 0.53], [0, 0.53]], [], { depth: 0.03 });
  p.region({ poly: circle(b.s.ux(0.7, 0.49), 0.49, 0.045, 10), mat: VM.lens, inset: 0, wall: VM.chrome });
  // vent slot under the screen
  p.region({ poly: F([[E, 1.255], [0.66, 1.255], [0.7, 1.275], [0.66, 1.295], [E, 1.295]]), mat: VM.gap, inset: 0.012, wall: VM.gap });
}
/** Edge of the cabin door over the wheel, from front to back. */
const ARC = Array.from({ length: 7 }, (_, i): V2 => { const a = mix(2.58, 1.02, i / 6); return [ZF + Math.cos(a) * 0.555, 0.39 + Math.sin(a) * 0.555]; });
/** The cabin doors: along the shut-lines. The mirrors stay on the pillar in front of them. */
const FRONT_DOOR: Omit<Door, 'side'> = {
  outline: [[-3.46, 0.67], [-3.52, 0.72], [-3.51, 1.36], [-3.4, 1.72], [-3.19, 2.2], [-2.36, 2.19], [-2.3, 2.12], [-2.31, 1.3], ...[...ARC].reverse()],
  hinge: [0.965, -3.48], swing: 1.06, from: 0.6, deep: [0.05, 0.09, 1.4], rest: [-2.82, 0.42, 1.13], takes: [[-3.3, 1.1], [-3.3, 1.35], [-2.3, 1.35], [-2.3, 1.1]], step: [0.86, 0.14],
};
function cabSide(b: Body, p: Patch, side: Side): void {
  const near = b.lod === 0, S = (l: V2[]) => b.side(l); if (b.lod === 2) return;
  const w: V2[] = [[-3.42, 1.4], [-2.4, 1.38], [-2.4, 2.1], [-3.2, 2.12]];
  p.region({ poly: S(near ? rounded(w, 0.05, 0.04) : w), mat: VM.gloss });
  const v: V2[] = [[-3.36, 1.435], [-2.435, 1.415], [-2.435, 2.065], [-3.17, 2.085]];
  p.region({ poly: S(near ? rounded(v, 0.035, 0.04) : v), mat: VM.glass });
  if (!near) return;
  // door, step well, side repeater
  shut(p, S([[-3.19, 2.2], [-3.4, 1.72], [-3.51, 1.36], [-3.52, 0.72], [-3.46, 0.67], ...ARC, [-2.31, 1.3], [-2.3, 2.12], [-2.36, 2.19], [-3.19, 2.2]]), 0.008);
  p.region({ poly: S(rounded(box(-3.46, -3.15, 0.46, 0.63), 0.02, 0.03)), mat: VM.gap, inset: 0.05, wall: VM.trim });
  p.region({ poly: S(rounded(box(-2.24, -2.13, 1.18, 1.24), 0.012, 0.02)), mat: blink(side), inset: -0.006, wall: VM.trim });
}
const LOOK: Look = {
  def: CAB, low: { chin: 0.4, tail: 0.62 }, paint: { body: VM.paint }, arches: ['F'], plain: true, rows: [0.25, 0.6], pitch: 0.4, upper: 0.22, pitchTop: 0.4, cut: { R: BACK },
  rim: { z0: -3.3, z1: BACK, in: [0.04, 0.11], down: [0.05, 0.11] },
  belt(b, p, side) { face(b, p, side); cabSide(b, p, side); },
};

/** Walls of the load box. */
function walls(v: View, p: Patch, side: Side): void {
  const near = v.lod === 0, far = v.lod === 2, S = (l: V2[]) => v.side(l), Q = (l: V2[]) => v.rear(l), E = -0.08, { z0, z1, y0, y1 } = B;
  // stripe in the colour of the cab, aluminium rails and rear frame
  p.region({ poly: S([[z0 + 0.06, 1.42], [z1 - 0.06, 1.42], [z1 - 0.06, 1.62], [z0 + 0.06, 1.62]]), mat: VM.paint });
  if (far) return;
  p.region({ poly: [[E, y0 - 0.1], [v.uB + 0.1, y0 - 0.1], [v.uB + 0.1, y0 + 0.1], [E, y0 + 0.1]], mat: VM.alloy, inset: near ? -0.006 : 0, wall: VM.alloy });
  if (near) p.region({ poly: [[E, y1 - 0.15], [v.uB + 0.1, y1 - 0.15], [v.uB + 0.1, y1], [E, y1]], mat: VM.alloy, inset: -0.006, wall: VM.alloy });
  p.region({ poly: Q([[E, y0 - 0.1], [1.14, y0 - 0.1], [1.14, y1], [E, y1]]), mat: VM.alloy, inset: near ? -0.006 : 0, wall: VM.alloy });
  p.region({ poly: Q([[E, DOOR.y0], [DOOR.x, DOOR.y0], [DOOR.x, DOOR.y1], [E, DOOR.y1]]), mat: VM.gap, hole: true });
  if (!near) return;
  // lamps in the sill, clearance lamps up high
  for (const [x0, x1, m] of [[0.94, 1.08, VM.tail], [0.8, 0.92, blink(side)], [0.68, 0.78, VM.back]] as const) p.region({ poly: Q(rounded(box(x0, x1, y0 - 0.01, y0 + 0.09), 0.02, 0.03)), mat: m, inset: -0.014, wall: VM.trim });
  for (const x of [1.04, 0.22]) p.region({ poly: Q(box(x - 0.05, x + 0.05, y1 - 0.13, y1 - 0.09)), mat: VM.tail, inset: -0.014, wall: VM.trim });
  p.region({ poly: Q(box(E, 0.05, y1 - 0.13, y1 - 0.09)), mat: VM.tail, inset: -0.014, wall: VM.trim });
  // side: red and white conspicuity tape, markers
  for (let i = 0; i < 7; i++) { const z = z0 + 0.22 + i * 0.79; for (const [o, m] of [[0, VM.red], [0.16, VM.white]] as const) p.region({ poly: S(box(z + o, z + o + 0.155, y0 + 0.025, y0 + 0.075)), mat: m, inset: -0.006 }); }
  for (const [z, y, m] of [[z0 + 0.14, y1 - 0.095, VM.amber], [z1 - 0.14, y1 - 0.095, VM.tail], [0.9, y0 + 0.05, VM.amber]] as const) p.region({ poly: S(box(z - 0.05, z + 0.05, y - 0.02, y + 0.02)), mat: m, inset: -0.014, wall: VM.trim });
}

/** What hangs under the box: frame with cross sills, shaft, axle and springs, fuel tank, battery box, silencer, side guards. One looks through between the wheels. */
function chassis(g: Geo, lod: number): void {
  const near = lod === 0, black = M.paintBlack;
  if (lod === 2) { g.use(VM.gap).box(0, 0.8, 0.8, 0.92, 0.2, 5.7, 'yYz'); return; }
  g.use(black);
  for (const s of [1, -1]) g.box(s * 0.42, 0.8, 0.78, 0.07, 0.2, 5.7, near ? '' : 'yY');
  // bumper bar on two brackets, step plate over it, half fenders
  g.use(VM.trim);
  if (near) { g.bevelBox(0, 0.5, 3.6, 2.1, 0.11, 0.1, 0.015); for (const s of [1, -1]) g.box(s * 0.62, 0.76, 3.58, 0.07, 0.46, 0.07, 'yY'); } else g.box(0, 0.5, 3.6, 2.1, 0.11, 0.1, 'yz');
  for (const s of [1, -1]) g.box(s * 0.99, 0.86, ZR, 0.36, 0.02, 1.0, near ? '' : 'yx');
  g.use(VM.alloy).box(0, 0.965, 3.74, 2.3, 0.06, 0.13, near ? '' : 'z');
  if (!near) {
    g.use(black).cylinder([-0.72, R, ZR], [0.72, R, ZR], 0.08, 0.08, 3, false);
    g.use(VM.alloy).box(-0.83, 0.63, -0.55, 0.48, 0.46, 1.1, 'yYX');
    g.use(VM.trim).box(0.86, 0.66, -0.75, 0.46, 0.42, 0.62, 'yYx');
    g.use(VM.alloy); for (const s of [1, -1]) for (const y of [0.5, 0.76]) { const x = s * 1.14, a: V3 = [x, y - 0.05, s * 1.5 - 0.28], b: V3 = [x, y - 0.05, -s * 1.5 - 0.28]; g.quad(a, b, [x, y + 0.05, b[2]], [x, y + 0.05, a[2]]); }
    g.use(VM.trim); for (const s of [1, -1]) g.box(s * 0.93, 0.53, 2.32, 0.54, 0.62, 0.014, 'xXyY');
    return;
  }
  // floor beams across the frame
  for (let i = 0; i < 9; i++) g.use(black).box(0, 0.948, -1.66 + i * 0.635, 2.3, 0.1, 0.05, 'Y');
  // gearbox, shaft, axle with its differential, leaf springs
  g.use(M.steelDark).bevelBox(0, 0.6, -1.78, 0.46, 0.4, 0.62, 0.08);
  g.use(black).cylinder([0, 0.6, -1.5], [0, R + 0.03, ZR - 0.18], 0.045, 0.045, 7, false).cylinder([-0.74, R, ZR], [0.74, R, ZR], 0.075, 0.075, 9, false);
  pod(g, [[-0.19, 0.01], [-0.13, 0.12], [0, 0.19], [0.13, 0.12], [0.19, 0.01]].map(([x, r]) => ({ c: [x!, R, ZR] as V3, r: [r!, r!] as V2, a: [0, 1, 0] as V3, b: [0, 0, 1] as V3 })), 9);
  for (const s of [1, -1]) sweep(g, [[s * 0.52, 0.68, ZR - 0.66], [s * 0.52, 0.55, ZR - 0.3], [s * 0.52, 0.51, ZR], [s * 0.52, 0.55, ZR + 0.3], [s * 0.52, 0.68, ZR + 0.66]], [0, 1, 0], (t) => barProfile(0.07, 0.03 + 0.06 * Math.sin(t * Math.PI)), {});
  // brushed fuel tank on the driver's side: dished ends, two straps on hangers, filler cap
  const T = { x: -0.83, y: 0.63, z0: -1.12, z1: 0.02, w: 0.25, h: 0.235 }, tank = (z: number, k: number) => ({ c: [T.x, T.y, z] as V3, r: [T.w * k, T.h * k] as V2, e: 5 });
  g.use(VM.alloy); pod(g, [tank(T.z0 - 0.012, 0.02), tank(T.z0 - 0.004, 0.82), tank(T.z0 + 0.02, 1), tank(T.z1 - 0.02, 1), tank(T.z1 + 0.004, 0.82), tank(T.z1 + 0.012, 0.02)], 16);
  for (const z of [-0.87, -0.24]) { const band = (dz: number) => ({ c: [T.x, T.y, z + dz] as V3, r: [T.w + 0.007, T.h + 0.007] as V2, e: 5 }); g.use(VM.trim); pod(g, [band(-0.025), band(0.025)], 16); g.use(black).box(-0.52, 0.8, z, 0.2, 0.07, 0.06, 'xX'); }
  g.use(VM.trim).cylinder([-1.0, 0.82, -1.0], [-1.045, 0.875, -1.0], 0.052, 0.052, 10, 'top'); g.use(VM.chrome).cylinder([-0.985, 0.8, -1.0], [-1.005, 0.826, -1.0], 0.058, 0.058, 10, false);
  // battery box with a lid and two latches, and the small tank with the blue cap behind it
  g.use(M.plasticBlack).bevelBox(0.86, 0.64, -0.78, 0.46, 0.4, 0.62, 0.025).bevelBox(0.86, 0.855, -0.78, 0.49, 0.05, 0.65, 0.016).bevelBox(0.87, 0.64, -0.2, 0.4, 0.36, 0.36, 0.05);
  g.use(VM.chrome); for (const z of [-0.95, -0.61]) g.box(1.096, 0.8, z, 0.014, 0.1, 0.035, 'x');
  g.use(VM.blue).cylinder([1.0, 0.8, -0.2], [1.045, 0.85, -0.2], 0.042, 0.042, 9, 'top');
  // silencer and tail pipe on the kerb side
  g.use(VM.steel).cylinder([0.68, 0.62, 0.12], [0.68, 0.62, 0.92], 0.115, 0.115, 13).tube([[0.68, 0.62, 0.9], [0.7, 0.61, 1.04], [0.82, 0.56, 1.14], [1.09, 0.5, 1.17]], 0.034, 7);
  // side guards on posts, mud flaps on hangers
  for (const s of [1, -1]) {
    g.use(VM.alloy); for (const y of [0.5, 0.76]) g.box(s * 1.14, y, -0.28, 0.03, 0.095, 3.0);
    g.use(black); for (const z of [-1.6, -0.55, 0.45, 1.06]) g.box(s * 1.105, 0.7, z, 0.035, 0.5, 0.05, 'Y');
    g.use(VM.trim).box(s * 0.93, 0.53, 2.32, 0.56, 0.62, 0.014).box(s * 0.86, 0.47, -2.14, 0.3, 0.44, 0.012); g.use(VM.alloy).box(s * 0.93, 0.852, 2.32, 0.6, 0.03, 0.035);
  }
}

/** Cartons for the round of the day: a wall of them in front, some left on the way to the door. */
const LOAD: Carton[] = [
  [-0.76, 1.13, -1.42, 0.68, 0.56, 0.66], [-0.05, 1.13, -1.4, 0.64, 0.64, 0.7], [0.68, 1.13, -1.42, 0.74, 0.5, 0.66], [-0.74, 1.69, -1.42, 0.6, 0.46, 0.6], [-0.08, 1.77, -1.42, 0.56, 0.42, 0.6], [0.66, 1.63, -1.42, 0.64, 0.52, 0.6], [-0.7, 2.15, -1.45, 0.52, 0.4, 0.5],
  [-0.8, 1.13, -0.62, 0.6, 0.48, 0.74], [-0.82, 1.61, -0.6, 0.52, 0.38, 0.56], [0.82, 1.13, -0.6, 0.58, 0.8, 0.72], [-0.84, 1.13, 0.2, 0.5, 0.36, 0.52], [0.86, 1.13, 0.22, 0.5, 0.42, 0.6], [-0.82, 1.13, 1.7, 0.48, 0.32, 0.5], [-0.86, 1.45, 1.68, 0.4, 0.26, 0.4], [0.3, 1.13, 0.1, 0.44, 0.3, 0.4],
];
/** The load box from inside, and the curtain in its door. */
function hold(g: Geo, lod: number): void {
  const near = lod === 0, { x, y0, y1, z, top, lift } = DOOR, back = (m: number, x0: number, x1: number, a: number, b: number, o: number) => g.use(m).quad([x0, a, B.z1 + o], [x1, a, B.z1 + o], [x1, b, B.z1 + o], [x0, b, B.z1 + o]);
  if (!near) for (const s of [1, -1]) back(VM.tail, s > 0 ? 0.82 : -1.06, s > 0 ? 1.06 : -0.82, y0 - 0.14, y0 - 0.02, 0.012);
  if (lod === 2) back(VM.gap, -x, x, y0, y1, 0.006);
  if (lod < 2) {
    lining(g, { x: 1.15, z0: B.z0 + 0.08, z1: z, y0, y1: B.y1 - 0.08 });
    cartons(g, lod, near ? LOAD : [[-0.4, y0, -1.42, 1.4, 1.0, 0.66], [0.72, y0, -0.9, 0.7, 0.9, 1.4]]);
    // sill, posts and header of the opening
    g.use(VM.alloy).quad([-x, y0, B.z1 + 0.006], [x, y0, B.z1 + 0.006], [x, y0, z], [-x, y0, z]).quad([-x, y1, z], [x, y1, z], [x, y1, B.z1 + 0.006], [-x, y1, B.z1 + 0.006]);
    g.quad([x, y0, z], [x, y0, B.z1 + 0.006], [x, y1, B.z1 + 0.006], [x, y1, z]).quad([-x, y0, B.z1 + 0.006], [-x, y0, z], [-x, y1, z], [-x, y1, B.z1 + 0.006]);
  }
  if (near) {
    // lashing rails and ribs on the walls, roof bows, cargo lamp, hand truck
    for (const s of [1, -1]) {
      const wall = (a: number, b: number, z0: number, z1: number, o: number) => { const X = s * (1.15 - o), q: [V3, V3, V3, V3] = [[X, a, z0], [X, a, z1], [X, b, z1], [X, b, z0]]; if (s > 0) g.quad(...q); else g.quad(q[1], q[0], q[3], q[2]); };
      g.use(VM.steel); for (const y of [1.78, 2.42]) wall(y, y + 0.1, B.z0 + 0.1, z - 0.04, 0.012);
      g.use(VM.alloy); for (let i = 0; i < 6; i++) wall(y0, B.y1 - 0.08, -0.95 + i * 0.86, -0.9 + i * 0.86, 0.007);
    }
    g.use(VM.alloy); for (let i = 0; i < 4; i++) g.box(0, B.y1 - 0.095, -0.6 + i * 0.9, 2.28, 0.03, 0.05, 'xXY');
    g.use(VM.saloon).box(0, B.y1 - 0.1, -1.5, 0.5, 0.03, 0.12, 'Y');
    handTruck(g, 1.04, y0, 2.62, 3.02, VM.red);
  }
  g.beginPart({ kind: 'roll', pivot: [0, top, z], radius: lift });
  const n = [7, 3, 1][lod]!, zf = lod === 2 ? B.z1 + 0.012 : z, yb = y0 + 0.012, yt = lod === 2 ? y1 : top, e = near ? 0.007 : 0, X = x + (lod === 2 ? 0 : 0.02);
  for (let i = 0; i < n; i++) {
    const a = mix(yb, yt, i / n), b = mix(yb, yt, (i + 1) / n);
    g.use(VM.white).quad([-X, a + (i ? e : 0), zf], [X, a + (i ? e : 0), zf], [X, b - e, zf], [-X, b - e, zf]);
    if (!near) continue;
    g.use(VM.gap).quad([-X, b - e, zf - 0.008], [X, b - e, zf - 0.008], [X, b + e, zf - 0.008], [-X, b + e, zf - 0.008]);
    g.use(VM.lining).quad([X, a, zf - 0.035], [-X, a, zf - 0.035], [-X, b, zf - 0.035], [X, b, zf - 0.035]);
  }
  if (near) {
    g.use(VM.trim).box(0, yb - 0.004, zf - 0.018, X * 2, 0.016, 0.036, 'xXY'); // rubber foot
    g.use(VM.steel).box(0.21, y0 + 0.21, zf + 0.012, 0.2, 0.07, 0.024, 'z'); g.use(VM.trim).box(0.21, y0 + 0.21, zf + 0.03, 0.13, 0.03, 0.014, 'z'); // latch
    g.use(VM.trim).quad2([-0.52, y0 + 0.06, zf + 0.008], [-0.49, y0 + 0.06, zf + 0.008], [-0.49, y0 + 0.34, zf + 0.008], [-0.52, y0 + 0.34, zf + 0.008]); // strap to pull it down
  }
  g.endPart();
}

const FRONT: WheelStyle = { r: R, w: 0.235, rim: 0.225, kind: 'steel' }, REAR: WheelStyle = { r: R, w: 0.5, rim: 0.225, kind: 'dually' };

export function boxtruck(lod: number): Geo {
  const g = new Geo(), near = lod === 0, far = lod === 2, b = buildBody(LOOK, lod, g), skin = g.idx.length;
  crate(g, lod, { ...B, r: 0.05, n: near ? 2 : 1, lip: far ? 0 : 0.04, mat: VM.white, floor: !far }, walls);
  // back of the cab
  if (!far) g.use(VM.gap).quad([0.97, 0.62, BACK], [-0.97, 0.62, BACK], [-0.9, 2.36, BACK], [0.9, 2.36, BACK]).quad([-0.97, 0.62, BACK], [0.97, 0.62, BACK], [0.9, 2.36, BACK], [-0.9, 2.36, BACK]);
  const wf = wheelOf(FRONT, lod), wr = wheelOf(REAR, lod);
  for (const s of [1, -1] as const) { mount(g, wf, far ? 0.9 : 0.855, R, ZF, s, true, R); mount(g, wr, 0.93, R, ZR, s, false, R); }
  // cooling unit
  const zu = B.z0 - 0.2;
  g.use(VM.white);
  if (near) g.bevelBox(0, 2.93, zu, 1.6, 0.6, 0.42, 0.06); else g.box(0, 2.93, zu, 1.56, 0.6, 0.4, far ? 'Zy' : 'Z');
  if (near) {
    g.use(VM.trim).box(0, 2.98, zu - 0.212, 1.3, 0.3, 0.012, 'Z');
    g.use(VM.gap); for (let i = 0; i < 5; i++) g.box(0, 2.87 + i * 0.056, zu - 0.222, 1.26, 0.022, 0.012, 'Z');
  }
  chassis(g, lod);
  hold(g, lod);
  if (far) return g;
  // mirrors: tall heads on tubular arms ahead of the doors
  pair(g, (q) => {
    const x = 1.2, z = -3.5, a = b.s.flank(-3.32, 2.02).p, c = b.s.flank(-3.46, 1.3).p;
    q.use(VM.trim);
    if (near) {
      q.tube([[a[0] - 0.02, 2.02, -3.32], [x - 0.02, 2.06, z], [x, 2.0, z], [x, 1.38, z], [x - 0.02, 1.32, z], [c[0] - 0.02, 1.26, -3.46]], 0.013, 5);
      q.bevelBox(x + 0.02, 1.76, z - 0.015, 0.2, 0.36, 0.075, 0.025).bevelBox(x + 0.02, 1.46, z - 0.015, 0.19, 0.17, 0.075, 0.025);
      q.use(VM.mirror); for (const [y, h] of [[1.76, 0.15], [1.46, 0.06]] as const) q.quad([x - 0.06, y - h, z + 0.026], [x + 0.1, y - h, z + 0.026], [x + 0.1, y + h, z + 0.026], [x - 0.06, y + h, z + 0.026]);
      const h = b.s.flank(-2.44, 1.24); handle(q, h.p, h.n, 0.17, VM.trim, lod);
      // grab handle behind the door
      q.use(VM.trim).tube([[0.985, 1.35, -2.2], [1.02, 1.4, -2.2], [1.0, 1.95, -2.2], [0.965, 2.0, -2.2]], 0.012, 5);
    } else q.box(x + 0.02, 1.68, z, 0.2, 0.55, 0.08).box(1.08, 2.04, z + 0.05, 0.24, 0.03, 0.03);
  });
  if (near) {
    const at = (x: number, h: number, up: number): V3 => { const q = b.s.face(Math.abs(x), h), n: V3 = [x < 0 ? -q.n[0] : q.n[0], q.n[1], q.n[2]]; return v3.add([x, q.p[1], q.p[2]], v3.scale(n, up)); };
    g.use(VM.trim);
    for (const x of [-0.72, 0.02]) {
      sweep(g, [at(x + 0.04, 1.36, 0.012), at(x + 0.3, 1.42, 0.03), at(x + 0.42, 1.47, 0.02)], [0, 0, -1], barProfile(0.018, 0.014), {});
      sweep(g, [at(x + 0.1, 1.435, 0.014), at(x + 0.4, 1.465, 0.018), at(x + 0.68, 1.47, 0.014)], [0, 0, -1], barProfile(0.014, 0.022), {});
    }
    // clearance lamps on the roof edge
    g.use(VM.amber);
    for (const x of [-0.7, -0.17, 0, 0.17, 0.7]) { const y = b.s.over(Math.abs(x), -3.22); g.bevelBox(x, y.p[1] + 0.012, -3.22, 0.09, 0.035, 0.045, 0.008); }
  }
  const door = lod ? FRONT_DOOR : { ...FRONT_DOOR, panel: [0.98, 1.27] as const }; hang(g, [{ ...door, side: 1 }, { ...door, side: -1 }], skin);
  const f = b.s.face(0, 0.52), pl = 'CE 58214';
  plate(g, [0, 0.52, f.p[2] - 0.03], [0, 0, -1], pl, lod);
  plate(g, [-0.42, 0.79, 3.64], [0, 0, 1], pl, lod); // on the end of the frame rail
  return g;
}
export const boxtruckLods = () => [0, 1, 2].map(boxtruck);
