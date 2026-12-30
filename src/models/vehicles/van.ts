/** Medium-roof delivery van with barn doors and shelves full of cartons; its cab also carries the ambulance body. */
import { Geo, type V2, type V3, v3 } from '../../core/geo.ts';
import { type Body, buildBody, flap, type Look, MX, shut, type Side } from './kit/body.ts';
import { type Carton, cartons, lining } from './kit/cargo.ts';
import { type Door, hang } from './kit/doors.ts';
import type { CarDef } from './kit/carshell.ts';
import { circle, grille, lamp, trimmings, type Trimmings, wheels } from './kit/features.ts';
import { VM } from './kit/mats.ts';
import { mix, ramp, rounded } from './kit/math.ts';
import { plate, type WheelStyle } from './kit/parts.ts';
import { type Hit, Patch } from './kit/patch.ts';

export const VAN: CarDef = {
  len: 5.95, zF: -1.955, zR: 1.705, tyreR: 0.35, tyreW: 0.23, track: 0.87, archR: 0.415,
  half: [[-2.975, 0.92], [-2.5, 0.965], [-1.955, 0.995], [-0.8, 0.995], [1.7, 0.995], [2.975, 0.98]],
  crease: [[-2.975, 0.92], [-1.9, 1.0], [-0.6, 1.04], [2.975, 1.05]], belt: [[-2.975, 1.25], [-1.6, 1.3], [2.975, 1.32]],
  creaseSoft: 0.03, lean: 0.05, sill: 0.34, tuck: 0.03, barrel: 0.05, hollow: 0, ledge: [[-2.975, 0], [-1.7, 0.008], [2.975, 0.008]], ledgeSoft: [[-2.975, 0.06], [2.975, 0.05]],
  glass: [0.09, 0.045], flare: [0.02, 0.16],
  lower: [[-2.975, 1.0], [-2.8, 1.09], [-2.5, 1.195], [-2.2, 1.27], [-1.9, 1.325], [-1.5, 1.36], [2.975, 1.36]], crown: [[-2.975, 0.12], [-2.2, 0.08], [2.975, 0.05]],
  screen: { a: [-2.06, 1.31], b: [-1.05, 2.27], sag: 0.03, bow: 0.22 },
  roof: [[-1.4, 2.2], [-1.0, 2.38], [-0.5, 2.49], [0.2, 2.53], [2.2, 2.53], [2.975, 2.5]], roofCrown: 0.035,
  nose: [[0.2, -2.83], [0.3, -2.89], [0.45, -2.955], [0.55, -2.975], [0.68, -2.97], [0.8, -2.95], [0.92, -2.9], [1.02, -2.82], [1.12, -2.68], [1.22, -2.5], [1.32, -2.38], [2.6, -2.2]],
  tail: [[0.3, 2.87], [0.42, 2.945], [0.5, 2.972], [0.62, 2.972], [0.68, 2.93], [0.9, 2.938], [1.5, 2.928], [2.2, 2.885], [2.6, 2.85]],
  noseBow: [0.17, 0.16], tailBow: [0.02, 0.015], cornerF: [0.38, 0.5], cornerR: [0.12, 0.14],
  edgeIn: [[-2.975, 0.2], [-2.2, 0.14], [-1.6, 0.1], [-1.0, 0.14], [0, 0.18], [2.975, 0.16]], edgeDown: [[-2.975, 0.12], [-2.2, 0.1], [-1.6, 0.09], [-1.0, 0.15], [0, 0.2], [2.975, 0.17]],
  fan: { x: 0.5, zf: -2.4, zr: 2.52, rf: 0.5, rr: 0.5 }, header: 0.15,
};

/** What is pressed into the sheet metal of the flanks (z, y from, z, y to) and stands up on the roof (x), and how wide the slopes at their edges are: those catch the light. Only near, where the edges have lines of their own in the mesh, and one halfway down, where it is steepest: without that the light would not see the slope. */
const PANELS = [[-0.43, 1.38, 0.65, 2.1], [0.87, 1.38, 2.58, 2.1]] as const, RIBS = [0.14, 0.4, 0.65], SLOPE = 0.045, RIB = [0.024, 0.046, -0.5, 2.66] as const;
const PRESSED: CarDef = { ...VAN, relief: {
  side(z, y) { let d = 0; for (const [z0, y0, z1, y1] of PANELS) { const a = Math.abs(z - (z0 + z1) / 2) - (z1 - z0) / 2 + 0.1, b = Math.abs(y - (y0 + y1) / 2) - (y1 - y0) / 2 + 0.1, out = Math.hypot(Math.max(a, 0), Math.max(b, 0)) + Math.min(0, Math.max(a, b)) - 0.1; d -= 0.02 * ramp(0, -SLOPE, out); } return d; },
  roof(x, z) { let h = 0; for (const c of RIBS) h += 0.014 * ramp(RIB[1], RIB[0], Math.abs(Math.abs(x) - c)); return h * ramp(RIB[2], RIB[2] + 0.12, z) * ramp(RIB[3], RIB[3] - 0.12, z); },
} };
export function vanNose(b: Body, p: Patch, side: Side, bumper: number = VM.trim): void {
  const near = b.lod === 0, far = b.lod === 2, s = b.s, F = (l: V2[]) => b.front(l), E = -0.08, cy = (u: number) => b.crestU(u);
  // unpainted bumper, wide grille above it, tall lamps sweeping back
  p.region({ poly: [[E, 0], ...b.side([[-2.33, 0.2], [-2.35, 0.6]]), ...F(far ? [[E, 0.64]] : [[0.72, 0.655], [0.3, 0.645], [E, 0.645]])], mat: bumper });
  const u0 = s.ux(0.5, 0.88), u1 = s.uz(-2.3, 1.08);
  if (far) p.region({ poly: F([[E, 0.7], [0.46, 0.7], [0.46, 0.86], [E, 0.87]]), mat: VM.gap });
  else grille(b, p, near ? [[0, 0.685], [0.4, 0.69], [0.47, 0.72], [0.48, 0.84], [0.43, 0.875], [0, 0.882]] : [[0, 0.69], [0.47, 0.7], [0.47, 0.87], [0, 0.88]],
    [0.72, 0.76, 0.8].map((y) => ({ y, h: 0.016, x: 0.455, mat: VM.trim, in: 0.008 })), { depth: 0.03, wall: VM.gloss });
  lamp(b, p, side, {
    u0, u1, base: VM.housing, top: (u, t) => cy(u) - mix(0.075, 0.05, t), h: (t) => mix(0.1, 0.21, ramp(0, 0.5, t)) * (1 - 0.8 * ramp(0.62, 1.02, t)),
    glow: [{ t: [0.05, 0.86], f: [0.86, 0.95], mat: VM.head, n: 5 }, { t: [0.66, 0.86], f: [0.2, 0.7], mat: 'blink', n: 2 }],
    eyes: [[0.27, 0.46, 0.04], [0.5, 0.42, 0.042]], block: { t: [0.08, 0.6], f: [0.12, 0.85], mat: VM.head },
  });
  if (!near) return;
  grille(b, p, [[0, 0.33], [0.5, 0.335], [0.55, 0.36], [0.53, 0.45], [0, 0.455]], [{ y: 0.385, h: 0.012, x: 0.52, mat: VM.trim, in: 0.01 }], { depth: 0.04 });
  p.region({ poly: circle(s.ux(0.72, 0.41), 0.41, 0.04, 10, 0.034), mat: VM.lens, inset: 0.01, wall: VM.chrome });
  shut(p, b.side([[-2.35, 0.62], [-2.36, 0.72], [-2.39, 0.84]]));
}
/** Door glass and shut-lines of the front cabin. */
export function vanDoor(b: Body, p: Patch, side: Side): void {
  const near = b.lod === 0, far = b.lod === 2;
  const w: V2[] = far ? [[-1.6, 1.38], [-0.68, 1.33], [-0.68, 1.97], [-1.08, 1.97]] : [[-1.63, 1.4], [-1.45, 1.345], [-0.68, 1.33], [-0.665, 1.95], [-0.72, 1.985], [-1.02, 1.985], [-1.12, 1.94], [-1.38, 1.69]];
  p.region({ poly: b.side(near ? rounded(w, 0.03, 0.04) : w), mat: far ? VM.glass : VM.gloss });
  if (far) return;
  const v: V2[] = [[-1.575, 1.41], [-1.44, 1.368], [-0.705, 1.355], [-0.695, 1.94], [-0.73, 1.96], [-1.0, 1.96], [-1.09, 1.92], [-1.35, 1.67]];
  p.region({ poly: b.side(v), mat: VM.glass });
  if (!near) return;
  shut(p, b.side([[-1.66, 1.4], [-1.665, 1.2], [-1.64, 1.02], [-1.57, 0.86], [-1.5, 0.66], [-1.48, 0.46], [-1.42, 0.4], [-0.66, 0.4], [-0.6, 0.46], [-0.585, 1.0], [-0.595, 1.94], [-0.66, 2.035], [-1.04, 2.04], [-1.16, 1.985], [-1.32, 1.83]]));
}
/** Opening for the barn doors, right half as seen from behind: from the middle round the hinge side and back, `d` metres inside the frame. */
const opening = (lod: number, d: number, x0: number): V2[] => (lod ? [[x0, 0.668 + d], [0.79 - d, 0.668 + d], [0.785 - d, 2.34 - d], [x0, 2.35 - d]] : [[x0, 0.668 + d], [0.715 - d, 0.668 + d], [0.762 - d, 0.686 + d], [0.785 - d, 0.735 + d], [0.79 - d, 0.9], [0.79 - d, 1.5], [0.785 - d, 2.2], [0.766 - d, 2.295 - d], [0.72 - d, 2.337 - d], [x0, 2.35 - d]]);
const HINGES = [0.86, 1.36, 2.12];
/** What is pressed into each barn door: a big field where others have a window, a lower one that carries the plate (x from, y from, x to, y to), and how deep. */
const FIELDS = [[0.1, 1.45, 0.69, 2.2], [0.24, 0.77, 0.7, 1.26]] as const, SUNK = 0.016;
const field = ([x0, y0, x1, y1]: (typeof FIELDS)[number], d: number): V2[] => rounded([[x0 + d, y0 + d], [x1 - d, y0 + d], [x1 - d, y1 - d], [x0 + d, y1 - d]], 0.075 - d * 0.8, 0.06);
const sunk = (x: number, y: number): number => { let d = 0; for (const [x0, y0, x1, y1] of FIELDS) { const a = Math.abs(x - (x0 + x1) / 2) - (x1 - x0) / 2 + 0.075, b = Math.abs(y - (y0 + y1) / 2) - (y1 - y0) / 2 + 0.075; d += SUNK * ramp(0, -SLOPE, Math.hypot(Math.max(a, 0), Math.max(b, 0)) + Math.min(0, Math.max(a, b)) - 0.075); } return d; };
/** A hinge as it lies on the sheet, from the edge of the door to `x1`: a strap that gets narrower. */
const strap = (x0: number, x1: number, y: number): V2[] => [[x0, y - 0.024], [x1, y - 0.013], [x1, y + 0.013], [x0, y + 0.024]];
function tail(b: Body, p: Patch, side: Side): void {
  const near = b.lod === 0, far = b.lod === 2, R = (l: V2[]) => b.rear(l), E = -0.08;
  p.region({ poly: [...R([[E, 0.1]]), ...b.side(far ? [[2.4, 0.1], [2.4, 0.64]] : [[2.4, 0.1], [2.4, 0.56], [2.2, 0.6], [2.2, 0.7], [2.72, 0.7]]), ...R([[0.83, 0.66], [E, 0.66]])], mat: VM.trim });
  const l: V2[] = [...R([[0.84, 0.92], [0.84, 1.48]]), ...b.side([[2.77, 1.48], [2.78, 0.92]])];
  p.region({ poly: l, mat: near ? VM.red2 : VM.tail, inset: near ? -0.008 : 0, wall: VM.gap });
  if (lod1(b)) p.region({ poly: R(opening(1, 0, E)), mat: VM.gap, hole: true });
  if (!near) return;
  const L = (y0: number, y1: number, m: number) => p.region({ poly: [...R([[0.858, y0], [0.858, y1]]), ...b.side([[2.8, y1], [2.8, y0]])], mat: m, inset: -0.008, wall: VM.gap });
  L(1.25, 1.46, VM.tail); L(1.1, 1.22, side > 0 ? VM.blinkR : VM.blinkL); L(0.95, 1.07, VM.back);
  // rows round the upright corner, above and below the lamp: too few, and its outline has notches
  { const c = b.cols.filter((u) => u > b.s.u3 && u < b.s.u4), us = [b.s.u3, ...c.filter((_, i) => i % 2 === 0), b.s.u4]; for (const y of [0.79, 1.6, 1.8, 2.06]) p.line(us.map((u): V2 => [u, y])); }
  // frame of the barn doors with the fixed halves of their hinges, high brake lamp
  shut(p, R(opening(0, 0, E)), 0.009);
  for (const y of HINGES) p.region({ poly: R([[0.79, y - 0.024], [0.828, y - 0.024], [0.828, y + 0.024], [0.79, y + 0.024]]), mat: VM.trim, inset: -0.012, wall: VM.trim });
  p.region({ poly: R(opening(0, 0, E)), mat: VM.gap, hole: true });
  p.region({ poly: R([[E, 2.4], [0.16, 2.4], [0.16, 2.43], [E, 2.43]]), mat: VM.stop });
  // the bumper: a step to climb in by, reflectors at its ends
  p.region({ poly: R([[E, 0.565], [0.5, 0.565], [0.53, 0.59], [0.53, 0.625], [E, 0.625]]), mat: VM.gap, inset: 0.014, wall: VM.plastic });
  p.region({ poly: R([[0.6, 0.47], [0.8, 0.47], [0.8, 0.505], [0.6, 0.505]]), mat: VM.red2, inset: -0.004, wall: VM.gap });
}

export const VAN_LOOK: Look = {
  def: VAN, low: { chin: 0.24, tail: 0.36 }, paint: { body: VM.paint }, pitch: 0.42, upper: 0.2, pitchTop: 0.42, rows: [0.2, 0.5, 0.8], rim: { z0: -0.95, z1: 9, in: [0.035, 0.09, 0.17], down: [0.045, 0.11] }, posts: { at: ['R'], z: [0.17], x: [0.13] },
  hood: { face: [[0, 0.935], [0.25, 0.932], [0.44, 0.93], [0.6, 0.97], [0.68, 1.0]], top: [[0.76, -2.45], [0.82, -2.2], [0.85, -2.0]] },
  screen: { pillar: 0.075, z0: -1.94, z1: -1.09, cowl: 0.11, frit: 0.045 },
  belt(b, p, side) {
    const near = b.lod === 0, S = (l: V2[]) => b.side(l);
    vanNose(b, p, side); vanDoor(b, p, side); tail(b, p, side);
    // rubbing strip and sill
    if (b.lod < 2) for (const [z0, z1] of [[-1.46, -0.61], [-0.57, 1.2]] as const) p.region({ poly: S([[z0, 0.6], [z1, 0.6], [z1, 0.7], [z0, 0.7]]), mat: VM.trim, inset: near ? -0.01 : 0, wall: VM.trim });
    if (!near) return;
    // edges of the pressed panels, sliding door with its rail on the kerb side
    for (const [z0, y0, z1, y1] of PANELS) for (const d of [0, SLOPE / 2, SLOPE]) { const l = rounded([[z0 + d, y0 + d], [z1 - d, y0 + d], [z1 - d, y1 - d], [z0 + d, y1 - d]], 0.1 - d, 0.08); p.line(S([...l, l[0]!])); }
    if (side > 0) {
      shut(p, S([[-0.53, 0.4], [-0.53, 2.22], [-0.47, 2.27], [0.68, 2.27], [0.74, 2.22], [0.74, 0.46], [0.68, 0.4], [-0.53, 0.4]]), 0.008);
      p.region({ poly: S([[0.75, 1.19], [2.5, 1.19], [2.5, 1.215], [0.75, 1.215]]), mat: VM.gap, inset: 0.012, wall: VM.gap });
    } else { flap(b, p, -0.36, 0.98, 0.19, 0.19, b.paint); shut(p, S([[0.8, 0.42], [0.8, 2.3]]), 0.006); }
  },
};
const NEAR: Look = { ...VAN_LOOK, def: PRESSED, span: 0.5, rim: { z0: -0.95, z1: 9, in: [0.035, 0.12], down: [0.045, 0.11] },
  over(b, p) { const [a, w, z0, z1] = RIB, Z = [z0, z0 + 0.12, 0.2, 1.4, z1 - 0.12, z1]; for (const c of RIBS) { for (const o of [-w, -(a + w) / 2, -a, a, (a + w) / 2, w]) p.line(Z.map((z) => [c + o, z])); for (const z of [z0, z0 + 0.12, z1 - 0.12, z1]) p.line([-w, -a, a, w].map((o) => [c + o, z])); } },
};
const lod1 = (b: Body) => b.lod === 1;

/** Cartons on two shelves along the left wall and on the floor. */
const LOAD: Carton[] = [
  [-0.64, 1.23, 0.1, 0.34, 0.3, 0.46], [-0.64, 1.23, 0.68, 0.32, 0.36, 0.5], [-0.65, 1.23, 1.26, 0.32, 0.24, 0.44], [-0.63, 1.23, 1.94, 0.34, 0.34, 0.5], [-0.63, 1.77, 0.3, 0.32, 0.28, 0.6], [-0.64, 1.77, 1.0, 0.3, 0.34, 0.4], [-0.62, 1.77, 2.0, 0.34, 0.26, 0.42],
  [0.5, 0.655, 0.1, 0.6, 0.52, 0.5], [0.52, 1.175, 0.08, 0.5, 0.4, 0.42], [0.42, 0.655, 0.8, 0.42, 0.36, 0.5], [0.44, 1.015, 0.82, 0.36, 0.24, 0.4], [-0.58, 0.655, 0.5, 0.42, 0.42, 0.8], [0.4, 0.655, 1.62, 0.36, 0.28, 0.46],
];
/** The hold seen through the open doors, and the two doors on their hinges. */
function doors(b: Body, g: Geo): void {
  const { lod, s } = b, near = lod === 0, skin = (d: number, f: 1 | -1) => (u: number, y: number): Hit => { const q = s.belt(u, y); return { p: v3.sub(q.p, v3.scale(q.n, d)), n: v3.scale(q.n, f) }; };
  if (lod < 2) {
    lining(g, { x: 0.85, xt: 0.775, z0: -0.28, z1: 2.87, zt: 2.79, y0: 0.655, y1: 2.37, floor: VM.trim });
    cartons(g, lod, near ? LOAD : [[-0.62, 0.9, 1.1, 0.4, 1.1, 2.0], [0.45, 0.655, 0.4, 0.6, 0.8, 1.2]]);
  }
  if (near) {
    for (const q of [1, -1]) {
      g.use(VM.lining).box(q * 0.735, 0.79, 1.705, 0.23, 0.27, 0.86, q > 0 ? 'yX' : 'yx');
      // return of the door frame
      const l = b.rear(opening(0, 0, 0)), o = l.map(([u, y]) => skin(0, 1)(u, y!).p), i = l.map(([u, y]) => skin(0.16, 1)(u, y!).p); g.use(VM.paint); // (so deep that it reaches into the lining: else there is daylight in the gap)
      for (let k = 0; k + 1 < l.length; k++) { const e = [o[k]!, o[k + 1]!, i[k + 1]!, i[k]!].map(([x, y, z]) => [q * x, y, z] as [number, number, number]); if (q > 0) g.quad(e[0]!, e[1]!, e[2]!, e[3]!); else g.quad(e[1]!, e[0]!, e[3]!, e[2]!); }
    }
    g.use(VM.alloy); for (const y of [1.215, 1.755]) g.box(-0.63, y, 1.08, 0.38, 0.03, 2.5, 'x'); for (const z of [-0.14, 1.08, 2.31]) g.box(-0.455, 1.22, z, 0.03, 1.13, 0.03, 'yY');
    g.use(VM.saloon).box(0.1, 2.36, 1.6, 0.12, 0.02, 0.5, 'Y');
  }
  const lie = (u: number, y: number): V3 => { const q = s.belt(u, y); return v3.sub(q.p, v3.scale(q.n, sunk(Math.abs(q.p[0]), y))); };
  const pressed = (u: number, y: number): Hit => { const e = 2e-3, n = v3.norm(v3.cross(v3.sub(lie(u + e, y), lie(u - e, y)), v3.sub(lie(u, y + e), lie(u, y - e)))); return { p: lie(u, y), n: v3.dot(n, s.belt(u, y).n) < 0 ? v3.scale(n, -1) : n }; };
  const hinge = s.face(0.79, 1.5, true).p[2], lo = s.face(0, 0.68, true).p[2] + 0.018, hi = lo - 0.044; // from afar a flat pane just outside the tail, which bulges by a centimetre there because it has so few corners
  if (lod === 2) g.use(VM.gap).quad([-0.78, 0.68, lo], [0.78, 0.68, lo], [0.78, 2.33, hi], [-0.78, 2.33, hi]);
  for (const q of [1, -1] as const) {
    g.beginPart({ kind: 'swing', pivot: [q * 0.8, 0, hinge], radius: q * 1.75 });
    if (lod === 2) { const a = q > 0 ? 0 : -0.785, c = q > 0 ? 0.785 : 0; g.use(VM.paint).quad([a, 0.67, lo + 0.01], [c, 0.67, lo + 0.01], [c, 2.34, hi + 0.01], [a, 2.34, hi + 0.01]); g.endPart(); continue; }
    const h = new Geo(), l = b.rear(opening(lod, near ? 0.005 : 0, near ? 0.005 : 0)), R = (v: V2[]) => b.rear(v), edge = l.map((v) => ({ q: v })), out = new Patch(near ? pressed : skin(0, 1), edge), inn = new Patch(skin(0.045, -1), edge);
    if (near) {
      for (const f of FIELDS) for (const d of [0, SLOPE / 2, SLOPE]) { const e = field(f, d); out.line(R([...e, e[0]!])); }
      for (const y of HINGES) out.region({ poly: R(strap(0.785, 0.7, y)), mat: VM.trim, inset: -0.012, wall: VM.trim });
      if (q > 0) { // a dish for the fingers with the handle across it, the lock beside it
        out.region({ poly: R(rounded([[0.045, 0.98], [0.195, 0.98], [0.195, 1.12], [0.045, 1.12]], 0.03, 0.03)), mat: VM.paint, inset: 0.024, wall: VM.paint });
        out.region({ poly: R([[0.075, 0.965], [0.115, 0.965], [0.115, 1.135], [0.075, 1.135]]), mat: VM.trim, inset: -0.006, wall: VM.trim });
        out.region({ poly: circle(s.ux(0.12, 1.185, true), 1.185, 0.013, 6), mat: VM.chrome });
      } else out.region({ poly: R([[0.36, 1.055], [0.57, 1.055], [0.57, 1.085], [0.36, 1.085]]), mat: VM.trim, inset: -0.014, wall: VM.trim }); // lamps of the plate
      inn.region({ poly: R(rounded([[0.09, 0.84], [0.68, 0.84], [0.67, 2.14], [0.09, 2.15]], 0.05, 0.06)), mat: VM.lining, inset: 0.008, wall: VM.paint });
    }
    out.build(h, VM.paint, near ? 1e-3 : 4e-3, near ? 0.007 : 0.02); inn.build(h, VM.paint, near ? 1e-3 : 4e-3, near ? 0.007 : 0.02);
    if (near) { const o = l.map(([u, y]) => skin(0, 1)(u, y).p), i = l.map(([u, y]) => skin(0.045, 1)(u, y).p); h.use(VM.paint); for (let k = 0; k < l.length; k++) { const n = (k + 1) % l.length; h.quad(i[k]!, i[n]!, o[n]!, o[k]!); } }
    g.append(h, q > 0 ? undefined : MX);
    if (q < 0) { const c = s.face(0.465, 0.96, true); plate(g, [-0.465, 0.96, c.p[2] - SUNK + 0.005], v3.norm([0, c.n[1], c.n[2]]), VAN_TRIM.reg, lod); }
    g.endPart();
  }
}
/** The front doors: along the shut-lines, with the mirrors on them. */
const FRONT: Omit<Door, 'side'> = {
  outline: [[-1.48, 0.46], [-1.5, 0.66], [-1.57, 0.86], [-1.64, 1.02], [-1.665, 1.2], [-1.66, 1.4], [-1.32, 1.83], [-1.16, 1.985], [-1.04, 2.04], [-0.66, 2.035], [-0.595, 1.94], [-0.585, 1.0], [-0.6, 0.46], [-0.66, 0.4], [-1.42, 0.4]],
  hinge: [0.965, -1.63], swing: 1.06, from: 0.6, deep: [0.05, 0.09, 1.345], rest: [-1.02, 0.42, 1.06], takes: [[-1.75, 1.2], [-1.75, 1.8], [-1.35, 1.9], [-0.6, 1.9], [-0.6, 0.45], [-1.45, 0.45]], step: [0.78, 0.26],
};
export const VAN_WHEEL: WheelStyle = { r: 0.35, w: 0.23, rim: 0.213, kind: 'steel' };
export const VAN_TRIM: Trimmings = {
  body: VM.paint, reg: 'BN 71463', mirror: { z: -1.5, y: 1.36, size: [0.2, 0.33, 0.14], mat: VM.trim }, handles: { z: [-0.74], up: 0.05, mat: VM.trim },
  plateF: 0.56, plateR: 0.84, sink: -0.004, wipers: { z0: -1.94, bow: 0.22, x: [[-0.74, 0.25], [-0.02, 0.75]], blade: [0.7, 0.6] },
};
export function van(lod: number): Geo {
  const g = new Geo(), b = buildBody(lod ? VAN_LOOK : NEAR, lod, g), skin = g.idx.length;
  wheels(b, g, VAN_WHEEL);
  trimmings(b, g, { ...VAN_TRIM, sink: 1, handles: { z: [-0.74, -0.38], up: 0.05, mat: VM.trim } });
  doors(b, g); // (before the cabin doors, which are missing from afar: every level counts its moving parts in the same order)
  if (lod < 2) { const door = lod ? FRONT : { ...FRONT, panel: [0.86, 1.2] as const }; hang(g, [{ ...door, side: 1 }, { ...door, side: -1 }], skin); }
  return g;
}
export const vanLods = () => [0, 1, 2].map(van);
