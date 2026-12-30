/** Ambulance: a cutaway van cab in front of a wide, round-cornered patient box. */
import { Geo, m4, type V2, type V3 } from '../../core/geo.ts';
import { M } from '../../core/materials.ts';
import { buildBody, type Look, pair, shut, type Side, warp } from './kit/body.ts';
import { crate, type View } from './kit/crate.ts';
import { sign, trimmings, wheelOf } from './kit/features.ts';
import { VM } from './kit/mats.ts';
import { rounded } from './kit/math.ts';
import { mount, plate, type WheelStyle } from './kit/parts.ts';
import type { Patch } from './kit/patch.ts';
import { slab } from './kit/slab.ts';
import { box } from './kit/transit.ts';
import { VAN_LOOK, VAN_TRIM, vanDoor, vanNose } from './van.ts';

/** Shift from van coordinates; box ends; axles. */
const DZ = -0.385, Z0 = -0.99, Z1 = 3.34, ZF = -2.34, ZR = 1.66, LOW = 0.42, TOP = 2.78;

const { rim: _rim, ...VAN_BASE } = VAN_LOOK;
const CAB: Look = {
  ...VAN_BASE, paint: { body: VM.white }, arches: ['F'], cut: { R: -0.42 },
  belt(b, p, side) {
    vanNose(b, p, side, VM.trim); vanDoor(b, p, side);
    if (b.lod) return;
    // warning lamps in the grille and on the wings, blue flash along the door
    p.region({ poly: b.front(rounded([[0.14, 0.73], [0.36, 0.73], [0.36, 0.83], [0.14, 0.83]], 0.015, 0.03)), mat: M.beacon, inset: -0.012, wall: VM.trim });
    p.region({ poly: b.side([[-2.28, 0.86], [-2.13, 0.86], [-2.13, 0.95], [-2.28, 0.95]]), mat: M.beacon, inset: -0.012, wall: VM.trim });
    p.region({ poly: b.side([[-1.49, 0.72], [-0.6, 0.72], [-0.6, 0.86], [-1.4, 0.86]]), mat: VM.blue });
    p.region({ poly: b.side([[-1.38, 0.885], [-0.6, 0.885], [-0.6, 0.925], [-1.34, 0.925]]), mat: VM.yellow });
    sign(b, p, side, '418', -1.04, 1.13, 0.13, VM.navy, 0.18, 0.95);
  },
};

const MODULE = slab({
  zf: -0.4, zr: 2.7, fx: 0.6, fr: 0.5, sill: LOW, waist: 1.4, lean: 0, tuck: 0, soft: 0.2, half: 1.1, top: TOP, crown: 0.012, nose: Z0, tail: Z1,
  cornerF: [0.16, 0.16], cornerR: [0.12, 0.12], edgeIn: 0.15, edgeDown: 0.15, wheel: { zF: -50, zR: ZR, r: 0.38, w: 0.42, track: 0.86, arch: 0.46 },
});
/** Livery and fittings of the patient box. */
function livery(b: View, p: Patch, side: Side): void {
  const near = b.lod === 0, far = b.lod === 2, S = (l: V2[]) => b.side(l), R = (l: V2[]) => b.rear(l), F = (l: V2[]) => b.front(l), E = -0.08;
  // blue wedge with a white sliver, green diagonal behind it, yellow reflective band low down
  p.region({ poly: S([[0.12, 2.12], [2.42, LOW - 0.1], [1.5, LOW - 0.1], [-0.4, 2.12]]), mat: VM.teal });
  const zb = far ? Z0 + 0.13 : -0.96;
  p.region({ poly: S([[-0.56, 2.36], [0.98, LOW - 0.1], [zb, LOW - 0.1], [zb, 1.55]]), mat: VM.blue });
  if (!far) p.region({ poly: S([[-0.2, 1.42], [0.34, 0.62], [-0.52, 0.62]]), mat: VM.white });
  if (!far) p.region({ poly: S(box(2.14, Z1 - 0.16, 0.62, 0.8)), mat: VM.yellow }).region({ poly: S(box(-0.96, 1.19, 0.5, 0.575)), mat: VM.yellow });
  // red lamps along the top edge
  for (const z of far ? [2.96] : [-0.72, 1.86, 2.96]) p.region({ poly: S(box(z - 0.07, z + 0.07, 2.36, 2.56)), mat: M.beacon, inset: near ? -0.022 : 0, wall: VM.trim });
  // tail: doors with windows, chevrons, lamps
  if (far) {
    p.region({ poly: R([[E, 1.6], [0.62, 1.6], [0.62, 2.1], [E, 2.1]]), mat: VM.glass });
    p.region({ poly: R([[0.8, 0.8], [0.97, 0.8], [0.97, 1.2], [0.8, 1.2]]), mat: VM.tail });
    return;
  }
  for (let i = 0; i < 3; i++) p.region({ poly: R([[E + i * 0.3, 0.52], [E + 0.15 + i * 0.3, 0.52], [E + 0.41 + i * 0.3, 0.98], [E + 0.26 + i * 0.3, 0.98]].map(([x, y]) => [Math.min(0.78, x!), y!] as V2)), mat: i % 2 ? VM.yellow : VM.blue });
  p.region({ poly: R(near ? rounded([[0.07, 1.5], [0.6, 1.5], [0.6, 2.12], [0.07, 2.12]], 0.05, 0.05) : [[0.07, 1.5], [0.6, 1.5], [0.6, 2.12], [0.07, 2.12]]), mat: near ? VM.gloss : VM.glass });
  p.region({ poly: R([[0.86, 0.86], [1.0, 0.86], [1.0, 1.26], [0.86, 1.26]]), mat: near ? VM.red2 : VM.tail, inset: near ? -0.015 : 0, wall: VM.trim });
  for (const x of [0.88]) p.region({ poly: R([[x - 0.1, 2.4], [x + 0.08, 2.4], [x + 0.08, 2.54], [x - 0.1, 2.54]]), mat: M.beacon, inset: near ? -0.022 : 0, wall: VM.trim });
  // brow above the cab: red and clear flashers
  const brow = near ? [[E, 0.1, M.beacon], [0.14, 0.34, VM.lens], [0.38, 0.58, M.beacon], [0.62, 0.82, VM.lens]] as const : [[E, 0.1, M.beacon], [0.38, 0.58, M.beacon]] as const;
  for (const [x0, x1, m] of brow) p.region({ poly: F(box(x0, x1, 2.49, 2.6)), mat: m, inset: near ? -0.022 : 0, wall: VM.trim });
  if (!near) return;
  p.region({ poly: R(rounded([[0.095, 1.525], [0.575, 1.525], [0.575, 2.095], [0.095, 2.095]], 0.035, 0.05)), mat: VM.glass });
  for (const [y0, y1, m] of [[1.08, 1.24, VM.tail], [0.98, 1.06, side > 0 ? VM.blinkR : VM.blinkL], [0.88, 0.96, VM.back]] as const) p.region({ poly: R([[0.875, y0], [0.985, y0], [0.985, y1], [0.875, y1]]), mat: m, inset: -0.015, wall: VM.gap });
  if (side > 0) shut(p, R([[0.01, 0.5], [0.01, 2.3]]), 0.012);
  shut(p, R([[E, 2.3], [0.78, 2.3], [0.78, 0.5], [E, 0.5]]), 0.01);
  // the latch: a paddle in a dish on the door that opens first; hinges, a sheet of steel against feet and stretchers
  if (side > 0) p.region({ poly: R(rounded(box(0.055, 0.175, 1.1, 1.32), 0.025, 0.03)), mat: VM.steel, inset: 0.02, wall: VM.chrome }).region({ poly: R(box(0.08, 0.15, 1.15, 1.27)), mat: VM.trim, inset: -0.004, wall: VM.trim });
  for (const y of [0.66, 1.4, 2.16]) p.region({ poly: R(box(0.735, 0.825, y - 0.05, y + 0.05)), mat: VM.steel, inset: -0.008, wall: VM.gap });
  p.region({ poly: R(box(E, 0.79, 0.43, 0.49)), mat: VM.steel, inset: -0.004, wall: VM.gap });
  p.region({ poly: R(box(E, 0.2, 2.42, 2.45)), mat: VM.stop, inset: -0.012, wall: VM.trim });
  // side: entry door with a window on the kerb side, lockers on the other
  if (side > 0) {
    shut(p, S([[-0.78, 0.5], [-0.78, 2.26], [0.06, 2.26], [0.06, 0.5], [-0.78, 0.5]]), 0.01);
    p.region({ poly: S(rounded(box(-0.62, -0.1, 1.62, 2.12), 0.05, 0.05)), mat: VM.gloss }).region({ poly: S(rounded(box(-0.595, -0.125, 1.645, 2.095), 0.035, 0.05)), mat: VM.glass });
    p.region({ poly: S(box(-0.08, -0.01, 1.12, 1.3)), mat: VM.chrome, inset: -0.018, wall: VM.trim });
  } else shut(p, S([[-0.78, 0.5], [-0.78, 1.5], [0.1, 1.5], [0.1, 0.5], [-0.78, 0.5]]), 0.01);
  shut(p, S([[2.26, 0.9], [2.26, 1.75], [3.1, 1.75], [3.1, 0.9], [2.26, 0.9]]), 0.009);
  // latches of the lockers
  for (const [z, y] of side > 0 ? [[3.0, 1.32]] as const : [[3.0, 1.32], [0.0, 1.0]] as const) p.region({ poly: S(rounded(box(z - 0.055, z + 0.055, y - 0.05, y + 0.05), 0.02, 0.03)), mat: VM.steel, inset: 0.012, wall: VM.chrome }).region({ poly: S(box(z - 0.03, z + 0.03, y - 0.022, y + 0.022)), mat: VM.trim, inset: -0.003, wall: VM.trim });
  sign(b, p, side, 'AMBULANCE', 2.02, 2.06, 0.21, VM.navy, 0.19, 0.95);
}
const BOX: Look = {
  def: MODULE, low: { chin: LOW, tail: LOW }, paint: { body: VM.white }, arches: ['R'], plain: true, rows: [0.5], pitch: 0.9, upper: 0.6, pitchTop: 1.2, span: 1.1, ends: 0.4,
  rim: { in: [0.03, 0.1], down: [0.04, 0.11] }, posts: { at: ['F', 'R'], z: [0.15, 0.07], x: [0.14, 0.05] }, belt: livery,
};
const FRONT: WheelStyle = { r: 0.38, w: 0.23, rim: 0.215, kind: 'steel' }, REAR: WheelStyle = { r: 0.38, w: 0.44, rim: 0.215, kind: 'dually' };

export function ambulance(lod: number): Geo {
  const cab = new Geo(), b = buildBody(CAB, lod, cab), near = lod === 0;
  // lower roof than the van: the box towers over the cab
  const low = ([x, y, z]: V3): V3 => [x, y < 1.32 ? y : 1.32 + (y - 1.32) * 0.77, z];
  trimmings(b, cab, { ...VAN_TRIM, bent: low, body: VM.white, reg: 'AH 41806', mirror: { z: -1.42, y: 1.36, size: [0.24, 0.36, 0.15], mat: VM.trim }, plateR: 0.84, sink: 1 });
  warp(cab, low);
  const g = new Geo().append(cab, m4.translate(0, 0, DZ));
  if (lod < 2) buildBody(BOX, lod, g); else crate(g, lod, { half: 1.1, z0: Z0, z1: Z1, y0: LOW, y1: TOP + 0.01, r: 0.13, lip: 0, mat: VM.white }, livery);
  const wf = wheelOf(FRONT, lod), wr = wheelOf(REAR, lod);
  for (const s of [1, -1] as const) {
    mount(g, wf, lod < 2 ? 0.87 : 0.905, FRONT.r, ZF, s, true, FRONT.r);
    mount(g, wr, lod < 2 ? 0.865 : 0.9, REAR.r, ZR, s, false, REAR.r);
  }
  if (lod === 2) return g;
  // steps, rear bumper, flares over the rear wheels
  g.use(VM.steel);
  if (near) g.bevelBox(0, 0.42, 3.38, 1.9, 0.1, 0.2, 0.02); else g.box(0, 0.42, 3.38, 1.9, 0.1, 0.2, 'z');
  pair(g, (q) => { q.use(VM.steel); if (near) q.bevelBox(0.95, 0.38, -1.42, 0.2, 0.05, 0.84, 0.012); else q.box(0.95, 0.38, -1.42, 0.2, 0.05, 0.84, 'x'); });
  if (near) {
    pair(g, (q) => {
      const n = 10, r0 = 0.462, r1 = 0.53, y = 0.392, P = (a: number, r: number, x: number): V3 => [x, y + Math.sin(a) * r, ZR + Math.cos(a) * r];
      q.use(VM.trim);
      for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI, c = ((i + 1) / n) * Math.PI; q.quad(P(a, r0, 1.135), P(a, r1, 1.125), P(c, r1, 1.125), P(c, r0, 1.135)); q.quad(P(a, r1, 1.125), P(a, r1 + 0.012, 1.098), P(c, r1 + 0.012, 1.098), P(c, r1, 1.125)); }
    });
    g.use(VM.trim).bevelBox(0, TOP + 0.05, 1.5, 0.9, 0.12, 0.7, 0.03);
    // the step to climb in by has a rough mat, its ends buffers; a lamp bar over the plate
    g.use(VM.trim).box(0, 0.472, 3.385, 1.1, 0.008, 0.15); for (const s of [1, -1]) g.use(VM.trim).bevelBox(s * 0.78, 0.43, 3.485, 0.16, 0.1, 0.05, 0.012); g.use(VM.trim).box(0, 0.752, Z1 + 0.012, 0.22, 0.026, 0.03);
  }
  plate(g, [0, 0.66, Z1 + 0.006], [0, 0, 1], 'AH 41806', lod);
  return g;
}
export const ambulanceLods = () => [0, 1, 2].map(ambulance);
