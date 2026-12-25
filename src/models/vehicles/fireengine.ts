/**
 * Fire engine: a flat-fronted cab for the whole crew, its roof stepped down in front for the light bar, a pump panel, and lockers behind roller shutters.
 * Red with an amber band that starts in a chequer, as the ones in this city; it says no more than FIRE.
 */
import { Geo, type V2, type V3, v3 } from '../../core/geo.ts';
import { M } from '../../core/materials.ts';
import { type Body, buildBody, type Look, pair, shut, type Side } from './kit/body.ts';
import { crate, type View } from './kit/crate.ts';
import { blink, circle, faceSign, grille, sign, wheelOf, wipe } from './kit/features.ts';
import { VM } from './kit/mats.ts';
import { mix, rounded } from './kit/math.ts';
import { barProfile, handle, mount, plate, pod, sweep, type WheelStyle } from './kit/parts.ts';
import type { Patch } from './kit/patch.ts';
import { slab } from './kit/slab.ts';
import { box } from './kit/transit.ts';

const ZF = -2.72, ZR = 2.42, R = 0.5, HALF = 1.2, SILL = 0.54;
/** Cab from its nose to its back wall; the body behind it. */
const NOSE = -4.18, BACK = -0.94, B = { z0: -0.9, z1: 4.5, top: 2.66 };
/** The amber band. */
const Y0 = 1.27, Y1 = 1.5;
const FRONT: WheelStyle = { r: R, w: 0.32, rim: 0.3, kind: 'hub' }, REAR: WheelStyle = { r: R, w: 0.58, rim: 0.3, kind: 'dually' };

const CAB = slab({
  zf: -3.5, zr: -1.5, fx: 0.6, fr: 0.6, sill: SILL, waist: 1.55, lean: 0.045, tuck: 0.01, soft: 0.12, half: HALF,
  top: [[-4.4, 2.43], [-4.0, 2.505], [-3.45, 2.533], [-3.3, 2.58], [-3.0, 2.83], [-2.86, 2.882], [-2.6, 2.897], [-0.5, 2.9]], crown: 0.022,
  nose: [[0.3, -4.15], [0.6, NOSE], [1.5, NOSE], [1.7, -4.165], [2.4, -4.03], [2.8, -3.93]], tail: BACK + 0.12, noseBow: [0.05, 0.05], cornerF: [0.24, 0.24], cornerR: [0.05, 0.05], edgeIn: 0.12, edgeDown: 0.12,
  wheel: { zF: ZF, zR: ZR, r: R, w: 0.32, track: 1.0, arch: 0.6 },
});
const HOLD = slab({
  zf: -0.3, zr: 3.9, fx: 0.6, fr: 0.5, sill: SILL, waist: 1.6, half: HALF + 0.02, top: B.top, crown: 0, nose: B.z0, tail: B.z1, cornerF: [0.04, 0.04], cornerR: [0.04, 0.04], edgeIn: 0.04, edgeDown: 0.04,
  wheel: { zF: -50, zR: ZR, r: R, w: 0.58, track: 0.9, arch: 0.6 },
});

/** Amber and red squares, three rows high, thinning out. */
function chequer(b: View, p: Patch, z: number, dir: 1 | -1): void {
  const q = (Y1 - Y0) / 3; for (let i = 0; i < 5; i++) for (let k = 0; k < 3; k++) if ((i + k) % 2 === 0) { const a = z + dir * i * q, c = a + dir * q; p.region({ poly: b.side(box(Math.min(a, c), Math.max(a, c), Y0 + k * q, Y0 + (k + 1) * q)), mat: VM.band }); }
}
function face(b: Body, p: Patch, side: Side): void {
  const near = !b.lod, F = (l: V2[]) => b.front(l), S = (l: V2[]) => b.side(l), E = -0.08;
  if (b.lod === 2) {
    p.region({ poly: [...F([[E, 1.62]]), ...S([[-3.9, 1.62]]), ...S([[-3.88, 2.36]]), ...F([[E, 2.38]])], mat: VM.glass });
    p.region({ poly: F([[E, 0.86], [0.42, 0.86], [0.42, 1.5], [E, 1.5]]), mat: VM.steel }); p.region({ poly: F([[0.6, 0.92], [0.98, 0.92], [0.98, 1.1], [0.6, 1.1]]), mat: VM.head }); return;
  }
  // two panes in black rubber that reach round the corners
  p.region({ poly: [...F([[E, 1.585]]), ...S([[-3.93, 1.585]]), ...S([[-3.9, 2.38]]), ...F([[E, 2.41]])], mat: VM.gloss });
  const w = [...F([[0.022, 1.625]]), ...S([[-3.965, 1.625]]), ...S([[-3.935, 2.34]]), ...F([[0.022, 2.37]])]; p.region({ poly: near ? rounded(w, [0.04, 0.07, 0.07, 0.04], 0.04) : w, mat: VM.glass });
  grille(b, p, [[0, 0.84], [0.42, 0.84], [0.42, 1.5], [0, 1.5]], [], { depth: 0.012, wall: VM.chrome, mat: VM.chrome });
  p.region({ poly: F([[E, 0.885], [0.375, 0.885], [0.375, 1.455], [E, 1.455]]), mat: VM.gap, inset: near ? 0.04 : 0, wall: VM.chrome });
  // two stacked frames a side: warning lamp and indicator above, headlights below
  for (const [y, h] of [[1.2, 0.17], [0.96, 0.17]] as const) p.region({ poly: F(near ? rounded([[0.55, y], [1.0, y], [1.0, y + h], [0.55, y + h]], 0.02, 0.03) : [[0.55, y], [1.0, y], [1.0, y + h], [0.55, y + h]]), mat: near ? VM.chrome : y > 1.1 ? M.beacon : VM.head, inset: near ? -0.018 : 0, wall: VM.chrome });
  if (!near) return;
  for (let i = 0; i < 8; i++) p.region({ poly: F([[E, 0.925 + i * 0.067], [0.36, 0.925 + i * 0.067], [0.36, 0.952 + i * 0.067], [E, 0.952 + i * 0.067]]), mat: VM.steel, inset: 0.02, wall: VM.gap });
  for (const [x0, x1, y, m] of [[0.575, 0.775, 1.222, M.beacon], [0.795, 0.975, 1.222, blink(side)], [0.575, 0.765, 0.982, VM.head], [0.785, 0.975, 0.982, VM.head]] as const) p.region({ poly: F(box(x0, x1, y, y + 0.126)), mat: m, inset: -0.012, wall: VM.gap });
  p.region({ poly: F(box(1.02, 1.12, 1.47, 1.55)), mat: VM.amber, inset: -0.02, wall: VM.trim });
}
function cabSide(b: Body, p: Patch, side: Side): void {
  const near = !b.lod, S = (l: V2[]) => b.side(l), soft = (l: V2[], r: number) => S(near ? rounded(l, r, 0.04) : l);
  // band, with the chequer in front of it
  p.region({ poly: S(box(-3.5, BACK + 0.02, Y0, Y1)), mat: VM.band }); if (near) chequer(b, p, -3.5, -1);
  const panes: V2[][] = [[[-3.68, 1.66], [-3.0, 1.66], [-3.0, 2.38], [-3.6, 2.38]], box(-2.72, -2.36, 1.66, 2.52), box(-2.08, -1.34, 1.66, 2.52)];
  if (b.lod === 2) { p.region({ poly: S([[-3.68, 1.64], [-1.34, 1.64], [-1.34, 2.44], [-3.6, 2.38]]), mat: VM.glass }); return; }
  for (const l of panes) p.region({ poly: soft(l.map(([z, y], i): V2 => [z + (i === 0 || i === 3 ? -0.03 : 0.03), y + (i < 2 ? -0.03 : 0.03)]), 0.05), mat: VM.gloss }).region({ poly: soft(l, 0.035), mat: VM.glass });
  if (!near) return;
  // doors: the front one is cut round the wheel, both open at their rear edge
  const arc = Array.from({ length: 6 }, (_, i): V2 => { const a = mix(Math.PI - 0.55, 0.62, i / 5); return [ZF + Math.cos(a) * 0.66, R + Math.sin(a) * 0.66]; });
  shut(p, S([[-3.78, 0.62], [-3.78, 1.6], [-3.68, 2.46], [-2.9, 2.46], [-2.9, 1.15]]), 0.009); shut(p, S([[-3.78, 0.62], [-3.34, 0.62], ...arc.slice(0, 4)]), 0.009);
  shut(p, S([[-2.12 + 0.02, 0.62], [-2.13, 1.6], [-2.13, 2.6], [-1.29, 2.6], [-1.29, 0.62], [-2.1, 0.62]]), 0.009);
  sign(b, p, side, 'FIRE', -2.5, (Y0 + Y1) / 2, 0.15, VM.engine, 0.2, 1.1); sign(b, p, side, '339', -2.54, 2.05, 0.13, VM.white, 0.17, 0.9);
  p.region({ poly: S(box(-3.98, -3.86, 0.72, 0.84)), mat: M.beacon, inset: -0.016, wall: VM.chrome }); p.region({ poly: S(box(-2.62, -2.46, 1.56, 1.6)), mat: blink(side), inset: -0.01, wall: VM.trim });
  p.region({ poly: S(box(-1.74, -1.6, 2.68, 2.78)), mat: M.beacon, inset: -0.016, wall: VM.chrome });
}
const CAB_LOOK: Look = {
  def: CAB, low: { chin: 0.5, tail: SILL }, paint: { body: VM.engine }, arches: ['F'], plain: true, rows: [0.3, 0.65], pitch: 0.6, upper: 0.4, pitchTop: 0.2, span: 0.5, ends: 0.3,
  rim: { in: [0.03, 0.1], down: [0.04, 0.1] }, cut: { R: BACK }, belt(b, p, side) { face(b, p, side); cabSide(b, p, side); },
};

/** Lockers: from, to, lower edge. The middle one sits above the wheel. */
const LOCKERS: [number, number, number][] = [[-0.06, 1.62, 0.68], [1.74, 3.1, 1.24], [3.22, 4.38, 0.68]], TOP = 2.32;
function hold(b: View, p: Patch, side: Side): void {
  const near = b.lod === 0, S = (l: V2[]) => b.side(l), Q = (l: V2[]) => b.rear(l), E = -0.08;
  if (b.lod === 2) { // from afar: one long shutter with the band across it
    p.region({ poly: S(box(-0.8, 4.38, 0.8, TOP)), mat: VM.alloy }).region({ poly: S(box(-0.06, 4.38, Y0, Y1)), mat: VM.band });
    p.region({ poly: Q(box(E, 0.6, 0.72, 1.94)), mat: VM.alloy }).region({ poly: Q(box(0.9, 1.14, 0.98, 1.5)), mat: VM.tail }).region({ poly: Q(box(0.9, 1.14, 2.26, 2.46)), mat: M.beacon }); return;
  }
  // the pump: a panel of bright steel right behind the cab
  p.region({ poly: S(box(-0.86, -0.16, 0.62, 2.32)), mat: VM.steel, inset: near ? 0.05 : 0, wall: VM.trim });
  for (const [z0, z1, y] of LOCKERS) {
    if (!near) { p.region({ poly: S(box(z0, z1, y, TOP)), mat: VM.alloy }).region({ poly: S(box(z0, z1, Y0, Y1)), mat: VM.band }); continue; } const w = { inset: 0.035, wall: VM.trim };
    p.region({ poly: S(box(z0, z1, y, Y0)), mat: VM.alloy, ...w }); p.region({ poly: S(box(z0, z1, Math.max(y, Y0), Y1)), mat: VM.band, ...w }); p.region({ poly: S(box(z0, z1, Y1, TOP)), mat: VM.alloy, ...w });
  }
  // the back: chevrons either side of a big shutter
  const c = near ? 5 : 3, h = (B.top - 0.7) / c; for (let i = 0; i < c; i++) { const y = 0.66 + i * h; p.region({ poly: Q([[0.66, y + 0.26], [0.66, y + 0.26 + h * 0.5], [HALF - 0.03, y + h * 0.5], [HALF - 0.03, y]].map(([x, q]): V2 => [x!, Math.min(B.top - 0.06, q!)])), mat: VM.yellow }); }
  p.region({ poly: Q([[E, 0.72], [0.6, 0.72], [0.6, 1.94], [E, 1.94]]), mat: VM.alloy, inset: near ? 0.035 : 0, wall: VM.trim });
  p.region({ poly: Q(box(0.92, 1.12, 0.98, 1.5)), mat: near ? VM.trim : VM.tail, inset: near ? -0.012 : 0, wall: VM.trim });
  p.region({ poly: Q(box(0.92, 1.12, 2.28, 2.44)), mat: M.beacon, inset: near ? -0.024 : 0, wall: VM.trim });
  if (!near) return;
  for (const [y0, y1, m] of [[1.33, 1.48, VM.tail], [1.17, 1.3, blink(side)], [1.0, 1.14, VM.back]] as const) p.region({ poly: Q(box(0.94, 1.1, y0, y1)), mat: m, inset: -0.024, wall: VM.gap });
  for (const [z, y] of [[0.8, 2.5], [4.2, 2.5], [1.68, 0.86]] as const) p.region({ poly: S(box(z - 0.09, z + 0.09, y - 0.055, y + 0.055)), mat: M.beacon, inset: -0.02, wall: VM.chrome });
  p.region({ poly: S(box(4.4, 4.46, 0.6, 0.66)), mat: VM.tail, inset: -0.012, wall: VM.trim });
}
const HOLD_LOOK: Look = {
  def: HOLD, low: { chin: SILL, tail: SILL }, paint: { body: VM.engine }, arches: ['R'], plain: true, rows: [0.5], pitch: 1, upper: 0.7, pitchTop: 1.4, span: 1.3, ends: 0.5,
  rim: { in: [0.05], down: [0.05] }, belt: hold,
};

/** Slats of the shutters, the bars by which they are pulled down, and what one works the pump with. */
function fittings(g: Geo): void {
  const X = HALF + 0.02;
  pair(g, (q) => {
    const bar = (z0: number, z1: number, y0: number, y1: number, x: number) => q.quad([x, y0, z1], [x, y0, z0], [x, y1, z0], [x, y1, z1]);
    q.use(VM.gap); for (const [z0, z1, y] of LOCKERS) for (let h = y + 0.09; h < TOP - 0.03; h += 0.09) bar(z0, z1, h, h + 0.012, X - 0.03);
    q.use(VM.chrome); for (const [z0, z1, y] of LOCKERS) q.box(X - 0.012, y + 0.05, (z0 + z1) / 2, 0.03, 0.03, (z1 - z0) * 0.8, 'x');
    q.use(VM.chrome); for (const [z0, z1] of LOCKERS) for (const z of [z0, z1]) q.box(X - 0.005, (0.68 + TOP) / 2, z, 0.02, TOP - 0.68, 0.03, 'xyY');
    // gauges, valves, two outlets with caps and the big inlet
    const P = X - 0.05, dial = (y: number, z: number, r: number) => { q.use(VM.chrome).cylinder([P, y, z], [P + 0.03, y, z], r, r, r > 0.06 ? 10 : 7, 'top'); q.use(VM.white).cylinder([P + 0.026, y, z], [P + 0.0345, y, z], r * 0.82, r * 0.82, r > 0.06 ? 10 : 7, 'top'); q.use(VM.gap).quad([P + 0.039, y - 0.004, z + r * 0.1], [P + 0.039, y - 0.004, z - r * 0.6], [P + 0.039, y + 0.004, z - r * 0.6], [P + 0.039, y + 0.004, z + r * 0.1]); };
    dial(2.02, -0.66, 0.085); dial(2.02, -0.42, 0.085); for (let i = 0; i < 3; i++) dial(1.76, -0.72 + i * 0.2, 0.055);
    for (let i = 0; i < 5; i++) q.use(i % 2 ? VM.red : VM.blue).box(P + 0.02, 1.52, -0.75 + i * 0.12, 0.03, 0.07, 0.05, 'x');
    q.use(VM.chrome); for (const [y, z, r] of [[1.2, -0.66, 0.06], [1.2, -0.36, 0.06], [0.86, -0.5, 0.105]] as const) { q.cylinder([P, y, z], [P + 0.09, y, z], r, r, 9, false); q.cylinder([P + 0.075, y, z], [P + 0.115, y, z], r * 1.2, r * 1.14, 8, 'top'); }
    // tread plate to step on, and the ring over the wheel
    q.use(VM.steel).box(X - 0.02, 0.6, -0.51, 0.16, 0.03, 0.78, '').box(1.13, 0.5, -1.72, 0.2, 0.04, 0.84, '');
    for (const [za, y, x] of [[ZF, R, HALF + 0.008], [ZR, R, X + 0.006]] as const) { const n = 9, r0 = 0.6, r1 = 0.655, at = (a: number, r: number, o: number): V3 => [x + o, y + Math.sin(a) * r, za + Math.cos(a) * r]; q.use(VM.chrome); for (let i = 0; i < n; i++) { const a = mix(0.05, Math.PI - 0.05, i / n), c = mix(0.05, Math.PI - 0.05, (i + 1) / n); q.quad(at(a, r0, 0.004), at(a, r1, 0), at(c, r1, 0), at(c, r0, 0.004)); q.quad(at(a, r0, -0.05), at(a, r0, 0.004), at(c, r0, 0.004), at(c, r0, -0.05)); } }
    // rails beside the doors
    q.use(VM.chrome); for (const z of [-2.82, -1.2]) q.tube([[HALF - 0.01, 1.62, z], [HALF + 0.055, 1.66, z], [HALF + 0.03, 2.2, z], [HALF - 0.04, 2.24, z]], 0.014, 4);
    q.use(VM.trim).box(1.0, 0.36, ZR + 0.78, 0.6, 0.5, 0.014, '').box(1.0, 0.4, ZF + 0.66, 0.36, 0.42, 0.014, '');
  });
  // slats of the shutter at the back
  g.use(VM.gap); for (let h = 0.81; h < 1.92; h += 0.09) g.quad([-0.6, h, B.z1 - 0.03], [0.6, h, B.z1 - 0.03], [0.6, h + 0.012, B.z1 - 0.03], [-0.6, h + 0.012, B.z1 - 0.03]); g.use(VM.chrome).box(0, 0.78, B.z1 - 0.012, 0.9, 0.03, 0.03, 'z');
}
/** On the roof: the hose under its cover, and the ladder on its brackets. */
function roof(g: Geo, lod: number): void {
  if (lod === 2) { g.use(VM.trim).box(-0.1, B.top + 0.05, 2.3, 1.5, 0.12, 3.7, 'Y'); return; }
  g.use(VM.trim).bevelBox(-0.22, B.top + 0.06, 2.35, 1.5, 0.16, 3.9, 0.05); g.use(VM.engine); if (!lod) g.bevelBox(0, B.top + 0.09, -0.42, 2.2, 0.22, 0.84, 0.03); else g.box(0, B.top + 0.09, -0.42, 2.2, 0.22, 0.84, 'Y');
  g.use(VM.alloy); for (const s of [-1, 1]) g.box(0.88 + s * 0.2, B.top + 0.27, 2.2, 0.035, 0.08, 4.3, lod ? 'zZy' : '');
  const n = lod ? 5 : 15; for (let i = 0; i < n; i++) g.box(0.88, B.top + 0.27, 0.2 + (i * 4.0) / (n - 1), 0.37, 0.03, 0.03, 'xX'); if (lod) return;
  g.use(VM.steel); for (const z of [0.7, 2.2, 3.7]) g.box(0.88, B.top + 0.11, z, 0.5, 0.24, 0.05, 'Y');
}
/** Low light bar, red with clear flashers between. */
function bar(g: Geo, y: number, z: number, lod: number): void {
  if (lod === 2) { g.use(M.beacon).box(0, y + 0.07, z, 1.75, 0.13, 0.3, 'yX'); return; }
  g.use(VM.trim).box(0, y + 0.01, z, 1.68, 0.05, 0.24, 'Y'); const X = [-0.88, -0.62, -0.42, -0.14, 0.14, 0.42, 0.62, 0.88], m = [M.beacon, VM.lens, M.beacon, VM.trim, M.beacon, VM.lens, M.beacon], ring = (x: number, k = 1) => ({ c: [x, y + 0.095, z] as V3, r: [0.06 * k, 0.15 * k] as V2, a: [0, 1, 0] as V3, b: [0, 0, 1] as V3, e: 3 });
  pod(g, [ring(X[0]!, 0.001), ring(X[0]!, 0.75), ...X.slice(1, -1).map((x) => ring(x)), ring(X[7]!, 0.75), ring(X[7]!, 0.001)], lod ? 5 : 10, (_, j) => m[Math.max(0, Math.min(6, j - 1))]!);
}

export function fireengine(lod: number): Geo {
  const g = new Geo(), near = lod === 0, far = lod === 2, b = buildBody(CAB_LOOK, lod, g);
  if (far) crate(g, lod, { half: HALF + 0.02, z0: B.z0, z1: B.z1, y0: SILL, y1: B.top, r: 0.05, lip: 0, mat: VM.engine }, hold); else buildBody(HOLD_LOOK, lod, g);
  g.use(VM.engine); { const y = 2.86, Q = (x: number, h: number): V3 => [x, h, BACK - 0.004]; g.quad(Q(-1.12, 1.6), Q(1.12, 1.6), Q(1.09, y - 0.14), Q(-1.09, y - 0.14)).quad(Q(-1.09, y - 0.14), Q(1.09, y - 0.14), Q(0.95, y), Q(-0.95, y)); } // back wall of the cab, above the body
  const wf = wheelOf(FRONT, lod), wr = wheelOf(REAR, lod); for (const s of [1, -1] as const) { mount(g, wf, far ? 1.05 : 1.01, R, ZF, s, true, R); mount(g, wr, far ? 0.95 : 0.915, R, ZR, s, false, R); }
  roof(g, lod); bar(g, 2.52, -3.72, lod);
  // the bumper stands well in front: red with amber ends, tread plate on top, and the plate
  const zb = -4.46; g.use(VM.engine); if (near) g.bevelBox(0, 0.65, zb, 2.36, 0.26, 0.5, 0.03); else g.box(0, 0.65, zb, 2.36, 0.26, 0.5, 'z');
  if (!far) { for (const s of [-1, 1]) g.use(VM.band).quad([s * 0.95 - 0.2, 0.585, zb - 0.254], [s * 0.95 - 0.2, 0.715, zb - 0.254], [s * 0.95 + 0.2, 0.715, zb - 0.254], [s * 0.95 + 0.2, 0.585, zb - 0.254]); g.use(VM.steel).box(0, 0.785, zb + 0.03, 1.9, 0.02, 0.4, 'Y'); g.box(0, 0.47, B.z1 + 0.14, 2.3, 0.05, 0.32, near ? '' : 'z'); }
  plate(g, [0.5, 0.64, zb - 0.256], [0, 0, -1], 'BF 31 927', lod); plate(g, [-0.76, 0.62, B.z1 + 0.012], [0, 0, 1], 'BF 31 927', lod); if (far) return g;
  // mirrors on arms in front of the doors
  pair(g, (q) => {
    const x = 1.36, z = -3.98; q.use(VM.chrome);
    if (near) { q.tube([[HALF - 0.14, 2.3, -3.86], [x, 2.34, z], [x, 1.6, z], [HALF - 0.1, 1.56, -3.88]], 0.014, 4); q.bevelBox(x + 0.02, 2.05, z - 0.02, 0.21, 0.42, 0.09, 0.03).bevelBox(x + 0.02, 1.71, z - 0.02, 0.2, 0.18, 0.09, 0.03); q.use(VM.mirror).quad([x - 0.07, 1.86, z + 0.027], [x + 0.11, 1.86, z + 0.027], [x + 0.11, 2.24, z + 0.027], [x - 0.07, 2.24, z + 0.027]); for (const h of [-2.98, -1.38]) { const f = b.s.flank(h, 1.16); handle(q, f.p, f.n, 0.16, VM.trim, lod); } }
    else q.box(x + 0.02, 1.95, z, 0.2, 0.62, 0.08).box(1.22, 2.32, z + 0.05, 0.26, 0.03, 0.03);
  });
  if (!near) return g;
  fittings(g);
  const at = (x: number, h: number, up: number): V3 => { const q = b.s.face(Math.abs(x), h), n: V3 = [x < 0 ? -q.n[0] : q.n[0], q.n[1], q.n[2]]; return v3.add([x, q.p[1], q.p[2]], v3.scale(n, up)); }; g.use(VM.trim);
  for (const s of [-1, 1]) { sweep(g, [at(s * 0.52, 1.56, 0.014), at(s * 0.4, 1.78, 0.034), at(s * 0.3, 1.98, 0.022)], [0, 0, -1], barProfile(0.02, 0.016), {}); sweep(g, [at(s * 0.42, 1.68, 0.016), at(s * 0.3, 1.98, 0.018), at(s * 0.18, 2.28, 0.016)], [0, 0, -1], barProfile(0.022, 0.016), {}); }
  g.use(VM.amber); for (const x of [-0.8, -0.2, 0, 0.2, 0.8]) { const y = b.s.face(Math.abs(x), 2.44); g.box(x, 2.45, y.p[2] - 0.004, 0.08, 0.035, 0.04, 'Z'); }
  return g;
}
