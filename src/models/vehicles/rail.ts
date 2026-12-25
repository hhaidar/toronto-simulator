/** Commuter railway: bi-level coach with sloped ends and the matching diesel locomotive, green and white. */
import { Geo, type V2, type V3 } from '../../core/geo.ts';
import { type Body, buildBody, type Look, pair, shut, type Side } from './kit/body.ts';
import { circle } from './kit/features.ts';
import { flankNumber, INK, noseNumber, ON } from './kit/fleet.ts';
import { VM } from './kit/mats.ts';
import { clamp, mix, rounded } from './kit/math.ts';
import { mount, revolve } from './kit/parts.ts';
import type { Patch } from './kit/patch.ts';
import { slab, type SlabDef } from './kit/slab.ts';
import { box, joint, lay, softBox } from './kit/transit.ts';

/** Top of the green band of the locomotive. */
const GREEN = 2.02;
/** Couplers and bellows reach this far past the nominal ends: cars run 0.55 m apart. */
export const REACH = 0.275;

function railWheel(r: number, lod: number): Geo {
  const g = new Geo(), n = lod ? 8 : 16;
  g.use(VM.steel); revolve(g, [[-0.066, r], [0.066, r], [0.066, r * 0.86]], n, false);
  g.use(VM.trim); revolve(g, lod ? [[0.066, r * 0.86], [0.04, 0]] : [[0.066, r * 0.86], [0.03, r * 0.78], [0.03, r * 0.3], [0.07, 0]], n, false);
  return g;
}
/** Two-axle truck: wheels, outside frames, axle boxes, springs. */
export function truck(g: Geo, lod: number, zc: number, base: number, r: number): void {
  if (lod === 2) { g.use(VM.gap).box(0, r * 0.98, zc, 2.3, r * 1.96, base + r * 1.7, 'Y'); return; }
  const near = !lod, w = railWheel(r, lod);
  for (const e of [-0.5, 0.5]) for (const s of [1, -1] as const) mount(g, w, 0.78, r, zc + e * base, s, false, r);
  g.use(VM.gap).box(0, r + 0.33, zc, 2.0, 0.6, near ? 1.1 : 1.5, 'Y');
  for (const s of [1, -1]) {
    const x = s * 1.03, y = r + 0.12;
    g.use(VM.trim);
    if (!near) { g.box(x, y, zc, 0.16, 0.24, base + 0.8); continue; }
    g.bevelBox(x, y + 0.02, zc, 0.15, 0.2, base + 0.75, 0.025);
    for (const e of [-0.5, 0.5]) { g.box(x + s * 0.03, r, zc + e * base, 0.2, 0.26, 0.3, s > 0 ? 'x' : 'X'); g.cylinder([x + s * 0.12, r, zc + e * base], [x + s * 0.16, r, zc + e * base], 0.085, 0.07, 7, 'top'); }
    g.use(VM.gap); for (const e of [-0.24, 0.24]) g.cylinder([x, r - 0.16, zc + e], [x, 1.05, zc + e], 0.1, 0.1, 9, false);
    g.use(VM.trim).box(x, r - 0.17, zc, 0.22, 0.09, 0.85);
    g.cylinder([x + s * 0.08, y + 0.16, zc - base * 0.34], [x + s * 0.08, y + 0.02, zc - 0.36], 0.035, 0.035, 7);
  }
}
export function coupler(g: Geo, z: number, y: number, lod: number): void {
  if (lod === 2) return;
  const s = Math.sign(z);
  z += s * REACH;
  g.use(VM.gap).box(0, y, z - s * 0.35, 0.16, 0.18, 0.7, s > 0 ? 'z' : 'Z');
  g.use(VM.trim);
  if (lod) { g.box(0, y, z - s * 0.1, 0.28, 0.3, 0.2); return; }
  g.bevelBox(0, y, z - s * 0.1, 0.3, 0.32, 0.2, 0.05);
  for (const x of [0.42, -0.42]) g.tube([[x, y + 0.12, z - s * 0.6], [x * 1.02, y - 0.12, z - s * 0.16], [x * 1.05, y - 0.32, z - s * 0.2]], 0.024, 6);
}

// --- coach -------------------------------------------------------------------------------------------------------------
export const CL = 25.91, CE = CL / 2 - 0.3, TRUCK = 9.75;
/** The floor drops to platform height between the trucks. */
export const drop = (z: number) => mix(0.42, 1.04, clamp((Math.abs(z) - 7.25) / 0.6));
/** Rows of windows: heights, middle of the first one, distance, width, how many. */
const UP = [3.44, 4.18, -7.08, 1.77, 1.42, 9] as const, LO = [1.26, 2, -2.655, 1.77, 1.42, 4] as const, DOOR = 5.4;
export const COACH_DEF: SlabDef = {
  zf: -12.1, zr: 12.1, fx: 0.7, fr: 0.5, sill: 0.42, waist: 2.8, lean: 0.16, tuck: 0, soft: 0.4, half: 1.49,
  top: [[-12.7, 4.2], [-12.2, 4.27], [-9.2, 4.84], [9.2, 4.84], [12.2, 4.27], [12.7, 4.2]], crown: 0.05,
  nose: -CE, tail: CE, cornerF: [0.2, 0.2], cornerR: [0.2, 0.2], edgeIn: 0.42, edgeDown: 0.3,
};
const COACH = slab(COACH_DEF);
/** Two green bands with white between them; the windows are cut into them one by one. */
/** `front`: from where the flank is flat, for the bands of the far level; `curved`: windows ahead of it are part of the skin at the middle level too. */
export function coachSide(b: Body, p: Patch, front = -11.78, curved = -99): void {
  const near = b.lod === 0, far = b.lod === 2, S = (l: V2[]) => b.side(l), e = 11.78, hem = [-e, -7.85, -7.25, 7.25, 7.85, e], top: V2[] = [[-e, 2.96], [e, 2.96], ...[e, 9.2, -9.2, -e].map((z): V2 => [z, b.crestY(z) - 0.12])];
  if (far) { lay(b, top.map(([z, y]): V2 => [Math.max(z, front), y]), VM.green, 0.03); for (const [z0, z1] of [[front, -7.55], [-7.55, 7.55], [7.55, e]] as const) lay(b, box(z0, z1, drop((z0 + z1) / 2) + 0.18, 2.14), VM.green, 0.01); }
  else p.region({ poly: S([...hem.map((z): V2 => [z, drop(z) + 0.18]), [e, 2.14], [-e, 2.14]]), mat: VM.green }).region({ poly: S(top), mat: VM.green });
  const win = (z0: number, z1: number, y0: number, y1: number, r = 0.11) => {
    const o = (d: number) => box(z0 - d, z1 + d, y0 - d, y1 + d); if (!near && (far || z0 > curved)) { lay(b, far ? o(0.02).map(([z, y]): V2 => [Math.max(z, front), y]) : o(0.02), VM.glass, far ? 0.045 : 0.014); return; } // (flat panes in front of a flank that curves a little)
    if (!near) { p.region({ poly: S(o(0.02)), mat: VM.glass }); return; }
    p.region({ poly: S(rounded(o(0.045), r + 0.03, 0.05)), mat: VM.gloss }).region({ poly: S(rounded(o(0), r, 0.05)), mat: VM.glass });
  };
  for (const c of [-DOOR, DOOR]) {
    if (far) { lay(b, box(c - 0.72, c + 0.72, 0.46, 2.56), VM.white, 0.025); lay(b, box(c - 0.46, c + 0.46, 1.3, 2.34), VM.glass, 0.045); continue; }
    p.region({ poly: S(box(c - 0.74, c + 0.74, 0.46, 2.58)), mat: VM.gap, inset: near ? 0.03 : 0, wall: VM.gap });
    for (const h of [-0.355, 0.355]) {
      p.region({ poly: S(softBox(box(c + h - 0.335, c + h + 0.335, 0.5, 2.54), 0.04, near)), mat: VM.white, inset: near ? 0.03 : 0 });
      if (near) p.region({ poly: S(rounded(box(c + h - 0.18, c + h + 0.18, 1.28, 2.36), 0.09, 0.05)), mat: VM.gloss, inset: 0.03 }).region({ poly: S(rounded(box(c + h - 0.145, c + h + 0.145, 1.32, 2.32), 0.07, 0.05)), mat: VM.glass, inset: 0.03 });
      else lay(b, box(c + h - 0.16, c + h + 0.16, 1.3, 2.34), VM.glass, 0.014);
    }
  }
  for (const [y0, y1, z, step, w, n] of [UP, LO]) for (let i = 0; i < n; i++) win(z + i * step - w / 2, z + i * step + w / 2, y0, y1);
  for (const s of [-1, 1]) for (const [c, w] of far ? [[9.48, 4.12] as const] : [[7.92, 1], [9.48, 1.42], [11.04, 1]] as const) win(s * c - w / 2, s * c + w / 2, 2.05, 2.79);
}
/** What only shows from near: vents, buttons and lamps by the doors. */
export function coachTrim(b: Body, p: Patch, vents: readonly number[] = [-10.9, 10.9]): void {
  const S = (l: V2[]) => b.side(l);
  // mesh columns along the kink where the roof starts to slope
  for (const z of [-9.2, 9.2]) p.line(S([3.02, 3.5, b.crestY(z) - 0.13].map((y): V2 => [z, y])));
  for (const z of vents) { p.region({ poly: S(box(z - 0.32, z + 0.32, 3.3, 3.72)), mat: VM.gap, inset: 0.012, wall: VM.green }); for (let y = 3.33; y < 3.7; y += 0.09) p.region({ poly: S(box(z - 0.3, z + 0.3, y, y + 0.055)), mat: VM.green, inset: 0.004, wall: VM.gap }); }
  for (const z of [-DOOR, DOOR]) { p.region({ poly: S(box(z - 0.98, z - 0.9, 1.5, 1.66)), mat: VM.trim, inset: -0.012, wall: VM.trim }); p.region({ poly: S(circle(0, 0, 0.045, 8).map(([x, y]): V2 => [z + 0.96 + x, 2.42 + y])), mat: VM.housing, inset: -0.012, wall: VM.trim }); }
}
/** Its number, twice on every side. */
export const coachNumber = (g: Geo, b: Body, digits: number): void => { for (const z of [-9.48, 9.48]) flankNumber(g, b, z, 1.745, 0.17, digits, INK.white, ON.green); };
export function coachEnd(b: Body, p: Patch, rear: boolean, lamp: number = VM.tail): void {
  const near = b.lod === 0, far = b.lod === 2, Q = (l: V2[]) => (rear ? b.rear(l) : b.front(l)), E = -0.1;
  if (far) {
    // one straight mesh edge down each upright corner, from the seam vertex to the sill
    const at = rear ? b.uB - 1.18 : 1.18, c = b.crest.reduce((m, h) => (Math.abs(h.u - at) < Math.abs(m.u - at) ? h : m));
    p.line([c.p[1], 2.8, GREEN, b.low(c.u)].map((y): V2 => [c.u, y]));
    if (!rear) return;
  }
  p.region({ poly: Q([[E, 1.12], [0.5, 1.12], [0.5, 3.24], [E, 3.24]]), mat: VM.gap });
  if (far) return;
  p.region({ poly: Q([[E, 1.98], [0.26, 1.98], [0.26, 2.86], [E, 2.86]]), mat: VM.glass });
  if (rear) p.region({ poly: Q(near ? circle(1.12, 3.5, 0.075, 10) : box(1.05, 1.19, 3.43, 3.57)), mat: lamp, inset: near ? -0.02 : 0, wall: VM.trim });
  if (near) for (const x of [0.78, 1.2]) p.region({ poly: Q(box(x - 0.02, x + 0.02, 1.2, 1.9)), mat: VM.steel, inset: -0.03, wall: VM.steel });
}
const COACH_LOOK: Look = {
  def: COACH, low: { chin: 1.04, tail: 1.04, at: drop, keys: [-7.85, -7.25, 7.25, 7.85] }, paint: { body: VM.white }, arches: [], plain: true, noFloor: true,
  rows: [0.5], pitch: 2.4, upper: 1.2, pitchTop: 3, span: 2.6, ends: 0.6, rim: { in: [0.12], down: [0.12] }, posts: { at: ['F', 'R'], z: [0.2, 0.09], x: [0.19, 0.08] },
  belt(b, p, side) { coachSide(b, p); if (!b.lod) coachTrim(b, p); coachEnd(b, p, false); coachEnd(b, p, true); },
};
export function trainCoach(lod: number): Geo {
  const g = new Geo(), near = !lod, b = buildBody(COACH_LOOK, lod, g); if (near) coachNumber(g, b, 4);
  for (const s of [-1, 1]) {
    truck(g, lod, s * TRUCK, 2.6, 0.42);
    coupler(g, (s * CL) / 2, 0.88, lod);
    // gangway bellows, belly over the trucks
    g.use(VM.rubber);
    const to = CL / 2 + REACH + 0.01, d = to - CE + 0.02, q = s > 0 ? 'z' : 'Z';
    if (lod === 2) { g.box(0, 2.24, s * (to - d / 2), 1.26, 2.26, d, 'yzZ'); continue; }
    for (const x of [0.56, -0.56]) g.box(x, 2.18, s * (to - d / 2), 0.14, 2.2, d, q);
    g.box(0, 3.3, s * (to - d / 2), 1.26, 0.14, d, q);
    g.use(VM.trim).box(0, 1.12, s * (to - d / 2), 0.98, 0.05, d, q);
    g.use(VM.gap).box(0, 1.05, s * 10.2, 2.9, 0.06, 4.8, 'Y');
  }
  if (lod < 2) { g.use(VM.gap).box(0, 0.6, 0, 2.86, 0.34, 14.4, 'Y'); for (const z of [-6.6, -2.2, 2.2, 6.6]) g.use(VM.trim).box(0, 0.36, z, 2.2, 0.2, 1.7, 'Y'); }
  if (near) for (const z of [-7.4, -2.6, 2.6, 7.4]) g.use(VM.white).box(0, 4.86, z, 1.3, 0.09, 1.5, 'y').use(VM.gap).box(0, 4.908, z, 0.9, 0.006, 1.1, 'yxXzZ');
  return g;
}

// --- locomotive --------------------------------------------------------------------------------------------------------
const LL = 20.7, LE = LL / 2 - 0.32;
const LOCO = slab({
  zf: -7.9, zr: 9.4, fx: 0.55, fr: 1.5, rr: 0.8, sill: 1.04, waist: 3.0, lean: 0.075, tuck: 0, soft: 0.4, half: [[-10, 1.5], [-8.6, 1.555], [10, 1.555]],
  top: [[-10.2, 4.05], [-9.2, 4.28], [-8.4, 4.46], [-7.4, 4.56], [9.9, 4.56], [10.4, 4.54]], crown: 0.05,
  nose: [[0.9, -LE + 0.04], [1.2, -LE], [1.9, -LE + 0.01], [2.35, -LE + 0.09], [2.7, -LE + 0.24], [3.0, -LE + 0.47], [3.5, -LE + 0.92], [4.0, -LE + 1.38], [4.5, -LE + 1.8]], tail: LE,
  noseBow: [0.32, 0.22], cornerF: [0.55, 0.62], cornerR: [0.12, 0.12], edgeIn: 0.46, edgeDown: 0.34,
});
function locoFace(b: Body, p: Patch, side: Side): void {
  const near = b.lod === 0, far = b.lod === 2, F = (l: V2[]) => b.front(l), S = (l: V2[]) => b.side(l), E = -0.1;
  // wrap-round windscreen
  p.region({ poly: [...F([[E, 2.84]]), ...S([[-8.95, 2.84], [-8.35, 3.68]]), ...F([[E, 3.72]])], mat: far ? VM.glass : VM.gloss });
  if (far) { p.region({ poly: F(box(0.05, 0.32, 2.3, 2.52)), mat: VM.head }); return; }
  const w = [...F([[0.045, 2.91]]), ...S([[-9.12, 2.91], [-8.6, 3.61]]), ...F([[0.045, 3.65]])];
  p.region({ poly: near ? rounded(w, 0.05, 0.05) : w, mat: VM.glass });
  if (!near) { p.region({ poly: F(box(0.07, 0.29, 2.31, 2.52)), mat: VM.head }).region({ poly: F(box(0.95, 1.12, 1.36, 1.52)), mat: VM.head }); return; }
  p.region({ poly: F(rounded([[-0.4, 2.27], [0.36, 2.27], [0.36, 2.56], [-0.4, 2.56]], 0.05, 0.04)), mat: VM.housing });
  const eye = (x: number, y: number, r: number) => { const u = b.s.ux(x, y); p.region({ poly: circle(u, y, r, 12), mat: VM.chrome, inset: 0.012, wall: VM.gap }).region({ poly: circle(u, y, r * 0.74, 10), mat: VM.head, inset: 0.012 }); };
  eye(0.17, 2.415, 0.1); eye(1.02, 1.44, 0.1);
  // number boards, anti-climber, red marker
  p.region({ poly: F(box(0.5, 1.0, 2.33, 2.52)), mat: VM.gap });
  p.region({ poly: F([[E, 1.0], [1.5, 1.0], [1.5, 1.16], [E, 1.16]]), mat: VM.trim, inset: -0.03, wall: VM.trim });
  p.region({ poly: F(box(0.62, 0.74, 1.4, 1.48)), mat: VM.stop, inset: -0.012, wall: VM.trim }); // (red when it pushes and this is the end of the train)
}
function locoSide(b: Body, p: Patch, side: Side): void {
  const near = b.lod === 0, far = b.lod === 2, S = (l: V2[]) => b.side(l), e = b.uB + 0.1;
  p.region({ poly: box(-0.1, e, 0, GREEN), mat: VM.green });
  // sash rising behind the cab
  p.region({ poly: S([[-6.0, GREEN - 0.1], [-4.5, GREEN - 0.1], [-2.6, 4.7], [-4.1, 4.7]]), mat: VM.green });
  if (!far) p.region({ poly: box(-0.1, e, GREEN + 0.07, GREEN + 0.12), mat: VM.green });
  // air intakes and radiators
  const louvre = (z0: number, z1: number, y0: number, y1: number) => {
    p.region({ poly: S(softBox(box(z0, z1, y0, y1), 0.05, near)), mat: VM.gap, inset: near ? 0.03 : 0, wall: VM.trim });
    if (near) for (let y = y0 + 0.07; y < y1 - 0.05; y += 0.115) p.region({ poly: S(box(z0 + 0.05, z1 - 0.05, y, y + 0.05)), mat: VM.trim, inset: 0.008, wall: VM.gap });
  };
  louvre(-1.7, 1.5, 3.1, 3.85); louvre(4.5, 8.7, 2.75, 3.85);
  if (far) { p.region({ poly: S(box(-8.0, -7.25, 2.9, 3.58)), mat: VM.glass }); return; }
  p.region({ poly: S(softBox(box(-8.05, -7.2, 2.84, 3.64), 0.05, near)), mat: VM.gloss }).region({ poly: S(softBox(box(-8.0, -7.25, 2.89, 3.59), 0.035, near)), mat: VM.glass });
  if (!near) return;
  // cab door with its steps
  shut(p, S([[-6.95, 1.2], [-6.95, 3.62], [-6.3, 3.62], [-6.3, 1.2], [-6.95, 1.2]]), 0.014);
  p.region({ poly: S(rounded(box(-6.82, -6.43, 2.75, 3.4), 0.05, 0.05)), mat: VM.gloss }).region({ poly: S(rounded(box(-6.79, -6.46, 2.78, 3.37), 0.035, 0.05)), mat: VM.glass });
  for (const y of [1.14, 1.46]) p.region({ poly: S(box(-6.9, -6.35, y, y + 0.2)), mat: VM.gap, inset: 0.12, wall: VM.trim });
  for (const z of [-3.6, -2.4, -1.2, 0, 1.2, 2.4, 3.6]) joint(b, p, z, 1.1, GREEN - 0.04, 0.012);
  for (const z of [2.6, 3.9]) joint(b, p, z, GREEN + 0.2, 4.05, 0.012);
  p.region({ poly: S(box(-9.05, -8.75, 1.35, 1.42)), mat: VM.amber, inset: -0.008, wall: VM.trim });
}
function locoTail(b: Body, p: Patch): void {
  const near = b.lod === 0, Q = (l: V2[]) => b.rear(l), E = -0.1;
  if (b.lod === 2) return;
  p.region({ poly: Q([[E, 1.14], [0.42, 1.14], [0.42, 3.1], [E, 3.1]]), mat: VM.gap });
  p.region({ poly: Q(near ? circle(1.12, 1.62, 0.085, 10) : box(1.02, 1.22, 1.54, 1.7)), mat: VM.red2, inset: near ? -0.02 : 0, wall: VM.trim });
}
const LOCO_LOOK: Look = {
  def: LOCO, low: { chin: 1.04, tail: 1.04 }, paint: { body: VM.white }, arches: [], plain: true, noFloor: true,
  rows: [0.3, 0.7], pitch: 1.6, upper: 0.7, pitchTop: 2, span: 2.2, ends: 0.3, rim: { in: [0.12], down: [0.12] },
  belt(b, p, side) { locoSide(b, p, side); locoFace(b, p, side); locoTail(b, p); },
};
export function trainLoco(lod: number): Geo {
  const g = new Geo(), near = !lod, far = lod === 2, b = buildBody(LOCO_LOOK, lod, g);
  if (!far) flankNumber(g, b, 3.25, 2.85, 0.46, 3, INK.green, ON.white); if (near) for (const x of [0.75, -0.75]) noseNumber(g, b, x, 2.425, 0.13, 3, INK.white, ON.black);
  for (const s of [-1, 1]) truck(g, lod, s * 6.5, 2.74, 0.51);
  coupler(g, -LL / 2, 0.86, lod); coupler(g, LL / 2, 0.86, lod);
  // frame, tank, pilot
  g.use(VM.gap);
  if (far) g.box(0, 0.68, 0, 2.7, 0.76, 6.4, 'Y');
  else {
    g.box(0, 0.96, 0.7, 2.96, 0.2, 18.4, 'Y');
    g.use(VM.trim); if (near) g.bevelBox(0, 0.6, 0, 2.76, 0.72, 6.3, 0.18); else g.box(0, 0.6, 0, 2.7, 0.72, 6.3, 'Y');
  }
  const f = b.s.face(0, 1.1).p[2], h = b.s.face(1.2, 1.1).p[2];
  g.use(VM.trim);
  for (const s of [1, -1]) {
    const A = (y: number, d = 0): V3 => [0, y, f - 0.02 + d], C = (y: number, d = 0): V3 => [1.38 * s, y, h + 0.02 + d];
    if (s > 0) g.quad(C(0.24, 0.1), A(0.24, 0.05), A(1.06), C(1.06)); else g.quad(A(0.24, 0.05), C(0.24, 0.1), C(1.06), A(1.06));
  }
  if (far) return g;
  // roof: radiator fans, exhaust, horn, aerials
  const top = (z: number) => b.s.over(0, z).p[1], n = near ? 20 : 9;
  for (const z of [5.2, 6.6, 8.0]) {
    g.use(VM.trim).cylinder([0, 4.5, z], [0, 4.64, z], 0.56, 0.54, n, false).use(VM.gap).disc([0, 4.625, z], [0, 1, 0], 0.54, n);
    if (near) { g.use(VM.trim); for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI, c = Math.cos(a) * 0.54, t = Math.sin(a) * 0.54; g.tube([[c, 4.64, z + t], [-c, 4.64, z - t]], 0.012, 4, false); } }
  }
  g.use(VM.trim);
  if (!near) { g.box(0, 4.6, -0.2, 1.1, 0.16, 1.5, 'y'); return g; }
  g.bevelBox(0, 4.6, -0.2, 1.1, 0.16, 1.5, 0.04).bevelBox(0, 4.58, -4.6, 1.5, 0.12, 1.8, 0.04);
  g.use(VM.steel);
  for (const [i, x] of [-0.16, 0, 0.16].entries()) g.cylinder([x, top(-7) + 0.12, -6.7], [x, top(-7) + 0.12, -7.05 - i * 0.05], 0.022, 0.07, 10, false);
  g.use(VM.trim).box(0, top(-7) + 0.06, -6.75, 0.42, 0.08, 0.06);
  g.use(VM.white).ellipsoid([0.62, top(-7.6), -7.6], [0.14, 0.1, 0.14], 10, 5);
  // grab rails by the cab door, on the nose and along the hood; wipers
  pair(g, (q) => {
    q.use(VM.steel);
    for (const z of [-7.02, -6.23]) q.tube([[1.55, 1.3, z], [1.61, 1.36, z], [1.61, 2.5, z], [1.55, 2.56, z]], 0.014, 6, false);
    const at = (x: number, y: number, o: number): V3 => { const t = b.s.face(x, y); return [t.p[0] + t.n[0] * o, t.p[1] + t.n[1] * o, t.p[2] + t.n[2] * o]; };
    q.tube([at(0.45, 2.1, -0.01), at(0.47, 2.1, 0.06), at(0.75, 2.1, 0.065), at(1.03, 2.1, 0.06), at(1.05, 2.1, -0.01)], 0.013, 6, false);
    q.tube([[1.55, 1.24, 3.9], [1.6, 1.26, 3.9], [1.6, 1.26, 8.9], [1.55, 1.24, 8.9]], 0.013, 5, false);
    q.use(VM.trim).tube([at(0.5, 2.86, 0.02), at(0.62, 3.1, 0.035), at(0.72, 3.36, 0.02)], 0.009, 4, false).tube([at(0.7, 3.02, 0.012), at(0.74, 3.55, 0.012)], 0.009, 4, false);
  });
  return g;
}
export const trainCoachLods = () => [0, 1, 2].map(trainCoach);
export const trainLocoLods = () => [0, 1, 2].map(trainLoco);
