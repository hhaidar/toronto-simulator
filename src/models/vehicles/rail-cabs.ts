/** Railway cars that have a driver's cab, and those that run with them: the cab car at the western end of the green and white trains, and the short train to the airport in silver, olive and orange. */
import { defineMaterial } from '../../core/materials.ts';
import { Geo, type V2 } from '../../core/geo.ts';
import { type Body, buildBody, type Look, pair, type Side } from './kit/body.ts';
import { circle } from './kit/features.ts';
import { flankNumber, INK, noseNumber, ON } from './kit/fleet.ts';
import { VM } from './kit/mats.ts';
import { rounded } from './kit/math.ts';
import type { Patch } from './kit/patch.ts';
import { slab, type SlabDef } from './kit/slab.ts';
import { box, joint, lay, softBox } from './kit/transit.ts';
import { CL, COACH_DEF, REACH, coachEnd, coachNumber, coachSide, coachTrim, coupler, drop, truck } from './rail.ts';

const E = -0.1;
/** Round lamp on the front: white light, or the red marker that shines when this is the end of the train. */
function eye(b: Body, p: Patch, x: number, y: number, r: number, mat: number, near: boolean): void {
  const u = b.s.ux(x, y); if (!near) { p.region({ poly: b.front(box(x - r * 0.9, x + r * 0.9, y - r * 0.9, y + r * 0.9)), mat }); return; }
  // (round on the surface, also where that turns towards the side)
  const [p0, p1] = [b.s.face(x - 0.02, y).p, b.s.face(x + 0.02, y).p], k = Math.abs(b.s.ux(x + 0.02, y) - b.s.ux(x - 0.02, y)) / Math.hypot(p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]), round = (q: number, n: number): V2[] => circle(0, y, q, n).map(([c, h]): V2 => [u + c * k, h]);
  p.region({ poly: round(r, 12), mat: VM.chrome, inset: 0.012, wall: VM.gap }).region({ poly: round(r * 0.76, 10), mat, inset: 0.012 });
}
/** Bellows and doorway at the end where the next car hangs on. */
function gangway(g: Geo, s: 1 | -1, end: number, lod: number): void {
  const to = CL / 2 + REACH + 0.01, d = to - end + 0.02, q = s > 0 ? 'z' : 'Z'; g.use(VM.rubber); if (lod === 2) { g.box(0, 2.24, s * (to - d / 2), 1.26, 2.26, d, 'yzZ'); return; }
  for (const x of [0.56, -0.56]) g.box(x, 2.18, s * (to - d / 2), 0.14, 2.2, d, q); g.box(0, 3.3, s * (to - d / 2), 1.26, 0.14, d, q); g.use(VM.trim).box(0, 1.12, s * (to - d / 2), 0.98, 0.05, d, q);
}

// --- cab car -----------------------------------------------------------------------------------------------------------
const CAB_DEF: SlabDef = {
  ...COACH_DEF, nose: [[0.42, -12.4], [0.95, -12.6], [1.3, -12.72], [2.3, -12.74], [2.65, -12.66], [3.1, -12.4], [3.7, -11.98], [4.3, -11.5]], noseBow: [0.24, 0.2], cornerF: [0.38, 0.42], zf: -9.6, fx: 0.55, fr: 0.9, edgeDown: [[-13, 0.12], [-11.6, 0.14], [-9.6, 0.3], [13, 0.3]],
  top: [[-12.7, 3.98], [-12, 4.2], [-11, 4.46], [-9.2, 4.84], [9.2, 4.84], [12.2, 4.27], [12.7, 4.2]],
}, CAB = slab(CAB_DEF), CAB_FAR = slab({ ...CAB_DEF, nose: [[0.42, -12.6], [2.6, -12.7], [4.3, -11.5]], top: [[-12.7, 3.98], [-9.2, 4.84], [9.2, 4.84], [12.7, 4.2]] });
const FLAT = -9.6;
/** High windscreen in a black mask that runs round the corners, green below, lamps at the corners and in the middle. */
function cabFace(b: Body, p: Patch, side: Side): void {
  const near = b.lod === 0, far = b.lod === 2, F = (l: V2[]) => b.front(l), S = (l: V2[]) => b.side(l);
  p.region({ poly: [...F([[E, 1.22]]), ...S(far ? [[FLAT, 1.22], [FLAT, 2.14]] : [[-11.78, 1.22], [-11.78, 2.14]]), ...F([[E, 2.14]])], mat: VM.green }); if (far) p.region({ poly: S([[-11.6, 2.96], [FLAT, 2.96], [FLAT, 4.4], [-11.1, 4.0]]), mat: VM.green });
  p.region({ poly: [...F([[E, 3.5]]), ...S([[-11.55, 3.5], [-10.7, 4.7]]), ...F([[E, 4.7]])], mat: VM.white });
  p.region({ poly: [...F([[E, 2.72]]), ...S([[-11.95, 2.72], [-11.5, 3.62]]), ...F([[E, 3.72]])], mat: far ? VM.glass : VM.gloss });
  if (far) { p.region({ poly: F(box(0.85, 1.15, 1.42, 1.66)), mat: VM.head }); return; }
  p.region({ poly: F(near ? rounded([[0.04, 2.8], [1.02, 2.8], [0.98, 3.6], [0.04, 3.64]], 0.05, 0.05) : [[0.04, 2.8], [1.02, 2.8], [0.98, 3.6], [0.04, 3.64]]), mat: VM.glass });
  eye(b, p, 1.0, 1.54, 0.1, VM.head, near); eye(b, p, 0.14, 2.44, 0.085, VM.head, near); p.region({ poly: F(box(0.93, 1.07, 1.78, 1.88)), mat: VM.stop, inset: near ? -0.012 : 0, wall: VM.trim });
  p.region({ poly: F([[E, 0.96], [1.45, 0.96], [1.45, 1.14], [E, 1.14]]), mat: VM.trim, inset: near ? -0.03 : 0, wall: VM.trim }); if (!near) return;
}
const CAB_LOOK: Look = {
  def: CAB, low: { chin: 0.96, tail: 1.04, at: (z) => (z < -11.9 ? 0.96 : drop(z)), keys: [-11.9, -7.85, -7.25, 7.25, 7.85] }, paint: { body: VM.white }, arches: [], plain: true, noFloor: true,
  rows: [0.5], pitch: 3.4, upper: 1.2, pitchTop: 3, span: 4.5, ends: 0.4, rim: { in: [0.12], down: [0.12] }, posts: { at: ['R'], z: [0.2, 0.09], x: [0.19, 0.08] },
  belt(b, p, side) { coachSide(b, p, b.lod === 2 ? FLAT : undefined, FLAT); if (!b.lod) coachTrim(b, p, []); cabFace(b, p, side); coachEnd(b, p, true, VM.red2); },
};
export function trainCab(lod: number): Geo {
  const g = new Geo(), near = !lod, b = buildBody(lod === 2 ? { ...CAB_LOOK, def: CAB_FAR } : CAB_LOOK, lod, g); for (const s of [-1, 1]) { truck(g, lod, s * 9.75, 2.6, 0.42); coupler(g, (s * CL) / 2, 0.88, lod); } gangway(g, 1, CL / 2 - 0.3, lod); if (near) { coachNumber(g, b, 3); noseNumber(g, b, 0.62, 2.44, 0.13, 3, INK.dark, ON.white); }
  if (lod < 2) { g.use(VM.gap); for (const s of [-1, 1]) g.box(0, 1.05, s * 10.2, 2.9, 0.06, 4.8, 'Y'); g.box(0, 0.6, 0, 2.86, 0.34, 14.4, 'Y'); for (const z of [-6.6, -2.2, 2.2, 6.6]) g.use(VM.trim).box(0, 0.36, z, 2.2, 0.2, 1.7, 'Y'); g.use(VM.gap).bevelBox(0, 0.62, -12.25, 2.5, 0.5, 0.5, 0.12); }
  if (!near) return g; for (const z of [-7.4, -2.6, 2.6, 7.4]) g.use(VM.white).box(0, 4.86, z, 1.3, 0.09, 1.5, 'y').use(VM.gap).box(0, 4.908, z, 0.9, 0.006, 1.1, 'yxXzZ');
  g.use(VM.steel); for (const [i, x] of [-0.16, 0, 0.16].entries()) g.cylinder([x, 4.86, -9.3], [x, 4.86, -9.65 - i * 0.05], 0.022, 0.07, 7, false); g.use(VM.trim).box(0, 4.8, -9.35, 0.42, 0.1, 0.06);
  pair(g, (q) => { const at = (x: number, y: number, o: number): [number, number, number] => { const t = b.s.face(x, y); return [t.p[0] + t.n[0] * o, t.p[1] + t.n[1] * o, t.p[2] + t.n[2] * o]; }; q.use(VM.trim).tube([at(0.3, 2.76, 0.02), at(0.5, 3.1, 0.035), at(0.62, 3.45, 0.02)], 0.011, 4, false); q.use(VM.steel).tube([at(0.4, 1.98, -0.01), at(0.42, 1.98, 0.06), at(0.8, 1.98, 0.06), at(0.82, 1.98, -0.01)], 0.013, 4, false); });
  return g;
}

// --- train to the airport ----------------------------------------------------------------------------------------------
const livery = (n: string, color: [number, number, number]) => defineMaterial(`vehicle.airport.${n}`, { color, rough: 0.03, body: true }), roofing = defineMaterial('vehicle.airport.roof', { color: [0.62, 0.63, 0.62], rough: 0.6 });
const OLIVE = livery('olive', [0.36, 0.33, 0.16]), CREAM = livery('cream', [0.74, 0.7, 0.45]), RUST = livery('rust', [0.78, 0.33, 0.07]), GREY = livery('grey', [0.6, 0.61, 0.62]);
/** Heights of the bands: olive below, a cream and an orange line, silver with the windows, olive below the roof. */
const LOW = 0.62, SKIRT = 1.42, SILL = 1.98, HEAD = 2.86, BAND = 3.36, FREE = 12.655;
const HULL: SlabDef = {
  zf: -11.2, zr: 12.1, fx: 0.7, fr: 0.5, sill: LOW, waist: 2.6, lean: 0.07, tuck: 0, soft: 0.5, half: 1.59, top: [[-12.7, 4.1], [12.7, 4.1]], crown: 0.05, nose: -FREE, tail: FREE, cornerF: [0.16, 0.16], cornerR: [0.16, 0.16], edgeIn: 0.42, edgeDown: 0.36,
};
const AIR_CAB: SlabDef = { ...HULL, nose: [[0.6, -12.6], [1.5, -12.78], [1.95, -12.66], [2.7, -12.08], [3.4, -11.44], [4.2, -10.6]], noseBow: [0.42, 0.34], cornerF: [0.42, 0.55], zf: -10.2, fx: 0.55, fr: 0.9, edgeDown: [[-13, 0.12], [-10.8, 0.14], [-9, 0.36], [13, 0.36]], top: [[-12.8, 3.3], [-11.8, 3.72], [-11, 3.98], [-10.4, 4.1], [12.7, 4.1]] }, HULL_CAB = slab(AIR_CAB), HULL_FAR = slab({ ...AIR_CAB, nose: [[0.6, -12.7], [1.95, -12.7], [4.2, -10.6]], top: [[-12.8, 3.3], [-10.6, 4.1], [12.7, 4.1]] }), HULL_MID = slab(HULL);
function airSide(b: Body, p: Patch, side: Side, cab: boolean): void {
  const near = b.lod === 0, far = b.lod === 2, S = (l: V2[]) => b.side(l), z0 = cab ? -11.05 : -13, e = 13, strip = (y0: number, y1: number, m: number, up: number, from = z0) => (far ? lay(b, box(cab ? -9 : -12.4, 12.4, y0, y1), m, up + 0.025) : p.region({ poly: S(box(from, e, y0, y1)), mat: m }));
  if (far && cab) p.region({ poly: S(box(-11.75, -9, LOW - 0.1, SKIRT)), mat: OLIVE }).region({ poly: S([[-10.5, BAND], [-9, BAND], [-9, 3.8], [-10.4, 3.8]]), mat: OLIVE });
  strip(LOW - 0.1, SKIRT, OLIVE, 0.01, cab ? -11.75 : -13); strip(SKIRT, SKIRT + 0.05, CREAM, 0.012, cab ? -11.75 : -13); strip(SKIRT + 0.09, SKIRT + 0.135, RUST, 0.012, cab ? -11.75 : -13); strip(BAND, 3.8, OLIVE, 0.012); strip(BAND - 0.085, BAND - 0.045, RUST, 0.012);
  const doors = cab ? [-7.6, 6.2] : [-5.6, 5.6], panes = cab ? [-10.15, -4.9, -3.15, -1.4, 0.35, 9.1, 10.85] : [-9.625, -7.875, -2.625, -0.875, 0.875, 2.625, 7.875, 9.625];
  for (const c of panes) {
    const w = cab && c < -10 ? 0.45 : 0.68, o = (d: number) => box(c - w - d, c + w + d, SILL - d, HEAD + d); if (!near) { if (!far && cab && c < -9) p.region({ poly: S(o(0.03)), mat: VM.glass }); else lay(b, o(0.03), VM.glass, far ? 0.045 : 0.014); continue; } // (the first one sits where the flank turns in)
    p.region({ poly: S(rounded(o(0.05), 0.14, 0.05)), mat: VM.gloss }).region({ poly: S(rounded(o(0), 0.11, 0.05)), mat: VM.glass });
  }
  for (const c of doors) {
    if (far) { lay(b, box(c - 0.7, c + 0.7, LOW + 0.3, 3.2), GREY, 0.045); lay(b, box(c - 0.5, c + 0.5, 1.75, 2.9), VM.glass, 0.06); continue; }
    p.region({ poly: S(box(c - 0.76, c + 0.76, LOW + 0.2, 3.24)), mat: VM.gap, inset: near ? 0.03 : 0, wall: VM.gap });
    for (const h of [-0.365, 0.365]) { p.region({ poly: S(softBox(box(c + h - 0.345, c + h + 0.345, LOW + 0.24, 3.2), 0.04, near)), mat: GREY, inset: near ? 0.03 : 0 }); if (near) p.region({ poly: S(rounded(box(c + h - 0.17, c + h + 0.17, 1.6, 2.95), 0.07, 0.05)), mat: VM.glass, inset: 0.03 }); else lay(b, box(c + h - 0.16, c + h + 0.16, 1.62, 2.93), VM.glass, 0.014); }
  }
  if (!near) return; for (const z of cab ? [2.6, 3.9] : []) joint(b, p, z, SKIRT + 0.2, BAND - 0.12, 0.01);
}
/** The front: a dark mask with a raked windscreen in three parts, silver below it, lamps in black fields at the corners. */
function airFace(b: Body, p: Patch, side: Side): void {
  const near = b.lod === 0, far = b.lod === 2, F = (l: V2[]) => b.front(l), S = (l: V2[]) => b.side(l);
  p.region({ poly: [...F([[E, 1.98]]), ...S([[-11.95, 1.98], [-11.05, 3.0], [-10.5, 3.9]]), ...F([[E, 3.92]])], mat: VM.charcoal });
  if (far) { p.region({ poly: F(box(E, 1.2, 2.12, 3.1)), mat: VM.glass }); p.region({ poly: F(box(0.98, 1.3, 1.62, 1.86)), mat: VM.head }); return; }
  const pane = (l: V2[]) => p.region({ poly: F(near ? rounded(l, 0.05, 0.05) : l), mat: VM.glass }); pane([[E, 2.1], [0.46, 2.1], [0.42, 3.12], [E, 3.14]]); pane([[0.53, 2.1], [1.22, 2.12], [1.02, 3.02], [0.49, 3.1]]);
  p.region({ poly: S([[-11.72, 2.1], [-11.02, 2.1], [-11.02, 2.86], [-11.18, 2.86]]), mat: VM.glass });
  p.region({ poly: F(near ? rounded(box(0.94, 1.36, 1.2, 1.9), 0.06, 0.05) : box(0.94, 1.36, 1.2, 1.9)), mat: VM.gloss }); eye(b, p, 1.14, 1.72, 0.095, VM.head, near); eye(b, p, 1.14, 1.42, 0.075, VM.stop, near);
  p.region({ poly: F(near ? circle(0.1, 3.48, 0.085, 10) : box(0.02, 0.18, 3.4, 3.56)), mat: VM.head }); p.region({ poly: F([[E, 0.96], [1.42, 0.96], [1.42, 1.1], [E, 1.1]]), mat: VM.trim, inset: near ? -0.03 : 0, wall: VM.trim });
}
function airEnd(b: Body, p: Patch, rear: boolean): void { if (b.lod === 2 && !rear) return; const Q = (l: V2[]) => (rear ? b.rear(l) : b.front(l)); p.region({ poly: Q([[E, 1.12], [0.5, 1.12], [0.5, 3.24], [E, 3.24]]), mat: VM.gap }); }
const airLook = (cab: boolean, far: boolean): Look => ({
  def: cab ? (far ? HULL_FAR : HULL_CAB) : HULL_MID, low: { chin: cab ? 0.9 : LOW, tail: LOW, at: (z) => (cab && z < -11.8 ? 0.9 : Math.abs(Math.abs(z) - 9.3) < 2.1 ? 1.0 : LOW), keys: [...(cab ? [-11.8] : []), -11.4, -7.2, 7.2, 11.4] }, paint: { body: GREY }, arches: [], plain: true, noFloor: true,
  rows: [0.5], pitch: 3.4, upper: 0.8, pitchTop: 3, span: 4.5, ends: cab ? 0.35 : 0.6, rim: { in: [0.12], down: [0.12] }, posts: { at: cab ? ['R'] : ['F', 'R'], z: [0.2, 0.09], x: [0.19, 0.08] },
  belt(b, p, side) { airSide(b, p, side, cab); if (cab) airFace(b, p, side); else airEnd(b, p, false); airEnd(b, p, true); },
});
function airCar(lod: number, cab: boolean): Geo {
  const g = new Geo(), near = !lod, far = lod === 2, b = buildBody(airLook(cab, far), lod, g); for (const s of [-1, 1] as const) { truck(g, lod, s * 9.3, 2.6, 0.43); coupler(g, (s * CL) / 2, 0.88, lod); if (!cab || s > 0) gangway(g, s, FREE, lod); }
  if (near) { flankNumber(g, b, cab ? 4.07 : 10.67, 1.725, 0.13, 4, INK.dark, ON.silver); if (cab) for (const x of [0.76, -0.76]) noseNumber(g, b, x, 2.9, 0.12, 4, INK.white, ON.mask); }
  if (!far) { g.use(VM.gap); g.box(0, 0.85, 0, 2.9, 0.5, 14.2, 'Y'); for (const s of [-1, 1]) g.box(0, 1.06, s * 9.5, 2.9, 0.06, 4.6, 'Y'); g.use(VM.trim); for (const z of [-5, -1.7, 1.8, 5.1]) g.box(0, 0.5, z, 2.5, 0.34, 2.4, 'Y'); if (cab) g.use(VM.gap).bevelBox(0, 0.66, -12.2, 2.4, 0.5, 0.6, 0.12); }
  // pale boxes of the machinery along the roof, with dark grilles between them
  const z0 = cab ? -9.6 : -11.6; g.use(roofing).box(0, 4.16, (z0 + 11.8) / 2, 2.1, 0.24, 11.8 - z0, 'y'); if (far) return g;
  for (let z = z0 + 1.2, i = 0; z < 11; z += 2.35, i++) { g.use(i % 3 === 1 ? VM.gap : roofing).box(0, 4.33, z, i % 2 ? 1.5 : 1.8, 0.12, 1.6, 'y'); if (near && i % 3 === 1) { g.use(VM.trim); for (let k = 0; k < 5; k++) g.box(0, 4.4, z - 0.6 + k * 0.3, 1.4, 0.02, 0.09, 'yzZ'); } }
  if (!near || !cab) return g; g.use(VM.trim); for (const x of [-0.24, -0.08, 0.08, 0.24]) g.cylinder([x, 4.36, -9.9], [x, 4.36, -10.25], 0.03, 0.08, 7, false);
  pair(g, (q) => { const at = (x: number, y: number, o: number): [number, number, number] => { const t = b.s.face(x, y); return [t.p[0] + t.n[0] * o, t.p[1] + t.n[1] * o, t.p[2] + t.n[2] * o]; }; q.use(VM.trim).tube([at(0.5, 2.02, 0.02), at(0.36, 2.4, 0.035), at(0.22, 2.72, 0.02)], 0.012, 4, false); });
  return g;
}
export const airportEnd = (lod: number): Geo => airCar(lod, true);
export const airportMid = (lod: number): Geo => airCar(lod, false);
