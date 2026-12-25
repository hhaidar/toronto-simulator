/**
 * Low-floor articulated streetcar in three building blocks: cab section, middle section, tail section (the cab turned
 * round, single-ended: doors stay on the right). Every section is 6.04 m between couplings, so five make 30.2 m.
 */
import { Geo, m4, type V2, type V3, v3 } from '../../core/geo.ts';
import { type Body, buildBody, endFrame, type Look, pair, shut, type Side } from './kit/body.ts';
import { asked, BLIND, board, sheet, SHOW, written } from './kit/blinds.ts';
import { blink, circle } from './kit/features.ts';
import { VM } from './kit/mats.ts';
import { inset, mix, ramp, through, rounded } from './kit/math.ts';
import { barProfile, mount, pod, strokes, sweep } from './kit/parts.ts';
import type { Patch } from './kit/patch.ts';
import { slab } from './kit/slab.ts';
import { box, clear, door, joint } from './kit/transit.ts';

export const SECTION = 6.04;
const H = SECTION / 2, CUT = H - 0.27;
/** Livery lines above the rail: skirt bottom, skirt top, window sill, window head, top band. */
const LOW = 0.17, SKIRT = 0.766, SILL = 1.156, HEAD = 2.8, BAND = 3.18, ROOF = 3.6;
/** Raking of the lamp panel in front of the windscreen. */
const LEDGE = 0.155;

const CAB = slab({
  zf: -1.9, zr: 6, fx: 0.6, fr: 1, sill: LOW, waist: SILL, lean: 0.03, tuck: 0.03,
  half: [[-3.1, 1.17], [-2.6, 1.205], [-2.0, 1.25], [-1.4, 1.27], [6, 1.27]], top: ROOF, crown: 0.02,
  nose: [[0.1, -2.7], [0.2, -2.735], [0.35, -2.768], [0.6, -2.785], [1.0, -2.79], [1.4, -2.77], [2.2, -2.702], [3.0, -2.632], [3.7, -2.57]],
  tail: 7, noseBow: [0.11, 0.09], cornerF: [0.45, 0.42], cornerR: [0.1, 0.1],
  edgeIn: [[-3, 0.86], [-2.6, 0.86], [-2.0, 0.64], [-1.5, 0.46], [6, 0.46]], edgeDown: [[-3, 0.54], [-2.6, 0.54], [-2.0, 0.45], [-1.5, 0.38], [6, 0.38]],
  relief: { front: (_, y) => -LEDGE * ramp(1.196, 1.15, y) },
});
const MID = slab({
  zf: -6, zr: 6, sill: LOW, waist: SILL, lean: 0.03, tuck: 0.03, half: 1.27, top: ROOF, crown: 0.02,
  nose: -7, tail: 7, cornerF: [0.1, 0.1], cornerR: [0.1, 0.1], edgeIn: 0.46, edgeDown: 0.38,
});

/** Window and door openings between the livery lines. */
const window = (b: Body, p: Patch, z0: number, z1: number, hopper = false) => clear(b, p, z0, z1, SILL + 0.05, HEAD - 0.05, hopper ? 2.42 : 0);
const entrance = (b: Body, p: Patch, z0: number, z1: number, leaves: number) => door(b, p, z0, z1, LOW + 0.015, HEAD - 0.035, { leaves, up: [0.86, HEAD - 0.12], low: [0.36, 0.78] });
/** Red skirt, black window band and red eaves shared by all sections; `z0` = where they start behind the cab. */
function bands(b: Body, p: Patch): void {
  const a = b.uA - 0.1, z = b.uB + 0.1;
  p.region({ poly: box(a, z, 0, SKIRT), mat: VM.red }).region({ poly: box(a, z, SILL, HEAD), mat: VM.gloss }).region({ poly: box(a, z, BAND, 5), mat: VM.red });
}
/** Access panels, joints, markers along the lower side. */
function trimSide(b: Body, p: Patch, joints: number[], top: number[]): void {
  if (b.lod) return;
  for (const z of joints) joint(b, p, z, LOW, SILL);
  for (const z of top) joint(b, p, z, HEAD, 3.42);
}

interface CabKind { tail: boolean; doorSide: Side }
function mask(b: Body, p: Patch, side: Side, k: CabKind): void {
  const near = b.lod === 0, far = b.lod === 2, F = (l: V2[]) => b.front(l), S = (l: V2[]) => b.side(l), E = -0.1, end = b.uB + 0.1, seg = near ? 0.12 : 0.4;
  const pick = (l: V2[], n = 4) => (far ? l.filter((_, i) => i === 0 || i === l.length - 1 || i % n === 0) : l);
  const curve = (l: V2[]) => (far ? l : through(l, near ? seg : 0.3));
  const cols0 = (y: number, u: number): V2[] => Array.from({ length: far ? 0 : near ? 13 : 5 }, (_, i) => [((i + (near ? 0.5 : 0.6)) * b.s.u2) / (near ? 13 : 5), y] as V2).filter((c) => c[0] < u - 0.05);
  // red skirt sweeping down into the chin
  const sweepLow = S(curve(pick([[-1.0, SKIRT], [-1.2, 0.762], [-1.4, 0.715], [-1.66, 0.62], [-2.0, 0.485], [-2.35, 0.395], [-2.62, 0.35]])));
  if (k.tail) p.region({ poly: box(E, end, 0, SKIRT), mat: VM.red }); // the tail is red down to the rail
  else p.region({ poly: [[end, 0], [end, SKIRT], ...sweepLow, ...F(near ? [[0.95, 0.33], [0.8, 0.32], [0.6, 0.312], [0.4, 0.306], [0.2, 0.303], [E, 0.302]] : far ? [[E, 0.31]] : [[0.5, 0.312], [E, 0.31]]), [E, 0]], mat: VM.red });
  // red cap: eaves line curving down round the windscreen
  const eaves = S(curve(pick([[-2.14, HEAD], [-2.07, 2.895], [-2.0, 2.97], [-1.92, 3.04], [-1.83, 3.1], [-1.7, 3.15], [-1.5, 3.178], [-1.3, BAND]], 4)));
  const brow = [...F(near ? [[E, 2.985], [0.18, 2.983], [0.35, 2.975], [0.5, 2.963], [0.65, 2.945], [0.78, 2.923], [0.9, 2.895]] : [[E, 2.985], [0.6, 2.95]]), ...S(near ? [[-2.34, 2.855], [-2.24, 2.82]] : [])];
  p.region({ poly: k.tail ? box(E, end, BAND, 5) : [...brow, ...eaves, [end, BAND], [end, 5], [E, 5]], mat: VM.red }); // at the tail the white band runs round above the window
  // black band behind the white pillar, then the cab window
  const rear: V2[] = curve([[-2.42, SILL], [-2.33, 1.55], [-2.225, 1.92], [-2.07, 2.42], [-1.98, 2.62], [-1.88, 2.73], [-1.74, 2.785], [-1.58, HEAD]]);
  p.region({ poly: [...S(pick(rear, 5)), [end, HEAD], [end, SILL]], mat: VM.gloss });
  // wraparound windscreen
  const post = S(pick(curve([[-2.56, 1.2], [-2.5, 1.5], [-2.41, 1.82], [-2.31, 2.16], [-2.235, 2.44], [-2.18, 2.64], [-2.14, HEAD]]), 5));
  const screen: V2[] = [[E, 1.2], ...cols0(1.2, post[0]![0]), ...post, ...brow.slice(1).reverse(), [E, 2.985]];
  p.region({ poly: screen, mat: far && !k.tail ? VM.glass : VM.gloss });
  const cabWin: V2[] = [[-2.35, SILL + 0.05], [-2.265, 1.55], [-2.16, 1.9], [-2.005, 2.4], [-1.92, 2.58], [-1.82, 2.68], [-1.68, 2.74], [-1.22, 2.75], [-1.22, SILL + 0.05]];
  if (!k.tail) p.region({ poly: S(near ? [...curve(cabWin.slice(0, 7)), ...cabWin.slice(7)] : far ? [cabWin[0]!, cabWin[4]!, cabWin[7]!, cabWin[8]!] : [cabWin[0]!, cabWin[3]!, cabWin[5]!, cabWin[7]!, cabWin[8]!]), mat: VM.glass });
  // lamp panel and bumper, both proud of the white shell
  const pan = (y0: number, y1: number, za: number, zb: number): V2[] => { const [a, c] = S([[za, y0], [zb, y1]]) as [V2, V2]; return [[E, y0], ...cols0(y0, a[0]), a, c, ...cols0(y1, c[0]).reverse(), [E, y1]]; };
  p.region({ poly: pan(far && !k.tail ? 0.64 : 0.885, 1.15, -2.53, -2.6), mat: k.tail ? VM.white : VM.red, inset: near ? -0.012 : 0, wall: VM.gap });
  if (!far) p.region({ poly: pan(0.64, 0.876, -2.49, -2.5), mat: VM.red, inset: -0.07, wall: VM.red });
  if (far) { if (k.tail) p.region({ poly: F([[E, 1.2], [0.6, 1.2], [0.6, 2.95], [E, 2.985]]), mat: VM.glass }); p.region({ poly: F([[0.62, 0.95], [1.0, 0.95], [1.0, 1.1], [0.62, 1.1]]), mat: k.tail ? VM.tail : VM.head }); return; }
  p.region({ poly: pan(1.15, 1.2, -2.6, -2.6), mat: VM.gap });
  if (!near) {
    p.region({ poly: inset(screen, 0.05), mat: VM.glass });
    for (const x of [0.7, 0.93]) p.region({ poly: F([[x - 0.08, 0.94], [x + 0.08, 0.94], [x + 0.08, 1.09], [x - 0.08, 1.09]]), mat: k.tail ? VM.tail : VM.head });
    return;
  }
  // glass: full width in front, a smaller pane in a black surround at the tail
  p.region({ poly: k.tail ? F([[E, 1.42], [0.7, 1.42], [0.78, 1.5], [0.8, 2.5], [0.72, 2.58], [E, 2.6]]) : inset(screen, 0.035), mat: VM.glass });
  // two markers on the cap, blue in front and red behind
  p.region({ poly: circle(b.s.ux(0.84, 3.2), 3.2, 0.036, 9, 0.034), mat: k.tail ? VM.tail : VM.marker, inset: 0.005, wall: VM.trim });
  // lamps: two round units, LED bar, amber side strip
  for (const [x, m] of [[0.7, k.tail ? VM.tail : VM.head], [0.94, k.tail ? VM.tail : VM.head]] as const) {
    const u = b.s.ux(x, 1.02);
    p.region({ poly: circle(u, 1.02, 0.078, 14, 0.076), mat: VM.chrome, inset: 0.0, wall: VM.gap });
    p.region({ poly: circle(u, 1.02, 0.064, 12, 0.062), mat: VM.housing, inset: 0.02, wall: VM.chrome });
    if (k.tail) p.region({ poly: circle(u, 1.02, 0.056, 10, 0.054), mat: m, inset: 0.012, wall: VM.gap });
    else for (const [dx, dy] of [[-0.024, -0.02], [0.024, -0.02], [-0.024, 0.022], [0.024, 0.022]] as const) p.region({ poly: circle(u + dx, 1.02 + dy, 0.019, 6, 0.018), mat: m, inset: 0.014, wall: VM.gap });
  }
  p.region({ poly: F(box(0.24, 0.58, 1.004, 1.036)), mat: k.tail ? VM.red2 : VM.head, inset: -0.006, wall: VM.gap });
  p.region({ poly: [...F([[1.05, 1.006]]), ...S([[-2.57, 1.006], [-2.575, 1.034]]), ...F([[1.05, 1.034]])], mat: blink(side), inset: -0.006, wall: VM.gap });
  // coupler flap, bolts, joints in the white apron
  shut(p, F([[E, 0.68], [0.3, 0.68], [0.3, 0.84], [E, 0.84]]), 0.005);
  shut(p, F([[0.99, 0.36], [0.985, 0.64]]), 0.007);
  p.region({ poly: circle(0.5, 0.575, 0.016, 6), mat: VM.gap });
}

/** Everything a car has written on it. What the displays and the numbers say, every car knows itself, see kit/blinds.ts; the tail is built the other way round and turned later. */
function writing(b: Body, g: Geo, k: CabKind): void {
  const lod = b.lod, ahead = (x: number, y: number) => (u: number, v: number) => { const X = x - u, h = b.s.face(Math.abs(X), y + v); return X < 0 ? { p: [-h.p[0], h.p[1], h.p[2]] as V3, n: [-h.n[0], h.n[1], h.n[2]] as V3 } : h; };
  sheet(g, ahead(0, 2.745), ...board('end'), SHOW.End, BLIND.led, [0.005, 0.009, 0.028][lod], [8, 4, 2][lod]); if (lod === 2) return;
  const car = k.tail ? SHOW.CarRear : SHOW.Car, word = (h: number): V2 => [h * 2.9, h * 1.16];
  sheet(g, ahead(0, k.tail ? 3.09 : 3.14), ...word(0.15), car, k.tail ? BLIND.onWhite : BLIND.onRed, k.tail ? 0.013 : 0.021, 4, 0.15); // (the shell between its rings lies a little outside of the face)
  if (!k.tail) sheet(g, ahead(0.6, 1.44), ...board('run'), SHOW.Run, BLIND.led, 0.006, 2);
  else {
    written(g, ahead(0, 0.757), asked('We stop. You stop.', 0.115), VM.white, 0.086); // on the bumper, which stands proud of the shell
    for (const [y, h] of [[0.857, 0.012], [0.657, 0.012]] as const) for (let i = 0; i < 6; i++) { const w = 1.42 / 6, x = (i - 2.5) * w; written(g, ahead(-x, y), [[[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]]], VM.white, 0.084); }
    for (const x of [-0.704, 0.704]) written(g, ahead(x, 0.757), [[[-0.006, -0.1], [0.006, -0.1], [0.006, 0.1], [-0.006, 0.1]]], VM.white, 0.084);
    for (const [s, y] of [['DO NOT PASS', 1.45], ['OPEN DOORS', 1.34]] as const) written(g, ahead(-0.53, y), strokes(s, 0.075, 0.2, 0.8, 0.95), VM.white, 0.012);
  }
  for (const s of [1, -1] as const) sheet(g, beside(b, s, -2.06, 1.05), ...word(0.085), car, BLIND.onWhite, 0.004, 1, 0.085);
  if (!k.tail) { sheet(g, beside(b, 1, 0.66, 2.655), ...board('side'), SHOW.Side, BLIND.led, 0.006); sheet(g, beside(b, -1, 0.84, 2.655), ...board('side'), SHOW.Side, BLIND.led, 0.006); }
}
/** Place on a flank for `sheet`: s = 1 on the right. */
const beside = (b: Body, s: Side, z: number, y: number) => (u: number, v: number) => { const h = b.s.flank(z - s * u, y + v); return { p: [h.p[0] * s, h.p[1], h.p[2]] as V3, n: [h.n[0] * s, h.n[1], h.n[2]] as V3 }; };

/** Bellows: ribbed half drum round the coupling point, so curves never open a gap. `into` = z direction of this section. */
function bellows(g: Geo, zc: number, into: Side, r: number, lod: number): void {
  const far = lod === 2, y0 = 0.3, y1 = far ? 3.38 : 3.16, y2 = 3.4, a0 = (66 * Math.PI) / 180, a1 = (112 * Math.PI) / 180, n = lod === 0 ? 26 : lod === 1 ? 4 : 1;
  const P = (i: number, y: number, k: number, s: number): V3 => { const a = mix(a0, a1, i / n), q = (r - (i % 2 && n > 1 ? (lod ? 0.03 : 0.055) : 0)) * k; return [s * Math.sin(a) * q, y, zc + into * Math.cos(a) * q]; };
  g.use(VM.trim);
  for (const s of [1, -1])
    for (let i = 0; i < n; i++) {
      const q = (ya: number, ka: number, yb: number, kb: number) => { const A = P(i, ya, ka, s), B = P(i + 1, ya, ka, s), C = P(i + 1, yb, kb, s), D = P(i, yb, kb, s); if (s * into > 0) g.quad(A, B, C, D); else g.quad(B, A, D, C); };
      q(y0, 1, y1, 1);
      if (!far) q(y1, 1, y2, 0.86);
    }
  // roof of the gangway; far away it ends exactly on the corners of the wall
  const m = lod ? 3 : 8, kr = far ? r : r * 0.87, ring: V3[] = Array.from({ length: m + 1 }, (_, i) => { const a = far ? [-a1, -a0, a0, a1][i]! : mix(-a1, a1, i / m); return [Math.sin(a) * kr, far ? y1 : y2 - 0.004, zc + into * Math.cos(a) * kr]; });
  const c: V3 = [0, ring[0]![1] + 0.02, zc + into * 0.3];
  for (let i = 0; i < m; i++) if (into < 0) g.face3(c, ring[i + 1]!, ring[i]!); else g.face3(c, ring[i]!, ring[i + 1]!);
  for (let i = 0; i < 1; i++) { const a = ring[m]!, d = ring[0]!; if (into < 0) g.face3(c, d, a); else g.face3(c, a, d); }
}

/** Steel wheels just visible under the skirt, with the track brake between them. */
function truck(g: Geo, z: number, lod: number): void {
  if (lod === 2) return;
  const w = new Geo().use(VM.steel), r = 0.3, n = lod ? 8 : 14;
  for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2, c = ((i + 1) / n) * Math.PI * 2, q = (t: number, x: number): V3 => [x, Math.sin(t) * r, Math.cos(t) * r]; w.quad(q(a, -0.05), q(c, -0.05), q(c, 0.05), q(a, 0.05)); w.face3([0.05, 0, 0], q(a, 0.05), q(c, 0.05)); }
  for (const s of [1, -1] as const) {
    for (const d of [-0.92, 0.92]) mount(g, w, 0.747, r, z + d, s, false, r);
    if (!lod) g.use(VM.gap).box(s * 0.747, 0.12, z, 0.08, 0.1, 1.0, 'Y');
  }
}
/** Roof plant: fairing with chamfered edges, fan grilles, cable duct. */
function plant(g: Geo, z0: number, z1: number, w: number, h: number, lod: number, fans = 0): void {
  const y = ROOF - 0.03, zc = (z0 + z1) / 2, l = z1 - z0;
  g.use(VM.charcoal);
  if (lod) g.box(0, y + h / 2, zc, w, h, l, 'y'); else g.bevelBox(0, y + h / 2, zc, w, h, l, 0.05);
  if (lod) return;
  for (let i = 0; i < fans; i++) { const z = mix(z0, z1, (i + 0.5) / fans); g.use(VM.gap).disc([0, y + h + 0.004, z], [0, 1, 0], Math.min(0.3, w * 0.32), 12); g.use(VM.trim).box(0, y + h + 0.012, z, 0.62, 0.012, 0.03).box(0, y + h + 0.012, z, 0.03, 0.013, 0.62); }
  g.use(VM.trim);
  for (const s of [1, -1]) for (let i = 0; i < 3; i++) g.box(s * (w / 2 + 0.003), y + h * 0.5, mix(z0 + 0.25, z1 - 0.25, i / 2), 0.012, h * 0.42, Math.min(0.36, l * 0.2), s > 0 ? 'x' : 'X');
}
/** Single-arm pantograph at working height. */
function pantograph(g: Geo, z: number, lod: number): void {
  const y = ROOF + 0.2, segs = lod ? 4 : 6, foot: V3 = [0, y + 0.08, z - 0.5], knee: V3 = [0, y + 0.92, z + 0.72], head: V3 = [0, 5.44, z - 0.42];
  if (lod === 2) { g.use(VM.trim).box(0, 5.46, head[2], 1.6, 0.05, 0.3, 'xXy'); g.face3(foot, knee, [0.09, foot[1], foot[2]]).face3(knee, foot, [0.09, foot[1], foot[2]]).face3(knee, head, [0.09, knee[1], knee[2]]).face3(head, knee, [0.09, knee[1], knee[2]]); return; }
  g.use(VM.trim);
  for (const s of [1, -1]) { g.box(s * 0.42, y - 0.04, z, 0.07, 0.07, 1.5); for (const d of [-0.62, 0.62]) g.use(VM.red2).cylinder([s * 0.42, ROOF - 0.02, z + d], [s * 0.42, y - 0.07, z + d], 0.05, 0.04, segs, false).use(VM.trim); }
  g.box(0, y - 0.04, z - 0.5, 0.9, 0.07, 0.08).box(0, y - 0.04, z + 0.6, 0.9, 0.07, 0.08);
  g.use(VM.red).tube([foot, knee], 0.045, segs).use(VM.steel).tube([[0.1, y + 0.02, z - 0.2], [0.05, knee[1] + 0.02, knee[2] + 0.12]], 0.014, 4, false);
  g.use(VM.red);
  for (const s of [1, -1]) g.tube([[s * 0.03, knee[1], knee[2]], [s * 0.3, head[1], head[2]]], 0.02, segs, false);
  g.use(VM.trim).cylinder([-0.12, knee[1], knee[2]], [0.12, knee[1], knee[2]], 0.05, 0.05, segs);
  // pan head: two carbon strips on a frame with down-turned horns
  for (const d of [-0.16, 0.16]) { g.use(VM.steel); g.tube([[-0.82, 5.33, head[2] + d], [-0.7, 5.45, head[2] + d], [-0.55, 5.5, head[2] + d], [0.55, 5.5, head[2] + d], [0.7, 5.45, head[2] + d], [0.82, 5.33, head[2] + d]], 0.018, segs - 1); g.use(VM.gap).box(0, 5.525, head[2] + d, 1.05, 0.03, 0.05); }
  g.use(VM.steel).box(-0.3, 5.47, head[2], 0.03, 0.03, 0.34).box(0.3, 5.47, head[2], 0.03, 0.03, 0.34);
}

const COMMON = { paint: { body: VM.white }, low: { chin: LOW, tail: LOW }, arches: [], plain: true, rows: [0.5], pitch: 99, upper: 0.4, span: 1.5, ends: 0.16 } satisfies Partial<Look>;
const roofRed = (b: Body, p: Patch) => { p.region({ poly: [[-1, -9], [3, -9], [3, 9], [-1, 9]], mat: VM.red }); const a = b.cut.F !== undefined ? b.cut.F - 0.1 : -1.05; p.region({ poly: [[-0.2, a], [0.72, a], [0.72, 9], [-0.2, 9]], mat: VM.charcoal }); };

function cab(lod: number, k: CabKind): Geo {
  const g = new Geo(), near = lod === 0;
  const look: Look = {
    ...COMMON, def: CAB, cut: { R: CUT }, pitchTop: near ? 0.16 : 0.45,
    belt(b, p, side) {
      mask(b, p, side, k);
      if (lod < 2) {
        // extra points where the cap turns over, so the big red forehead stays smooth
        const f: V2[] = [];
        for (let i = 0; i < (near ? 13 : 5); i++) for (const y of near ? [3.07, 3.17, 3.27, 3.37] : [3.15, 3.32]) f.push([mix(0, b.s.u2, (i + 0.5) / (near ? 13 : 5)), y]);
        p.fill(f, near ? 0.045 : 0.1);
      }
      const D = side === k.doorSide, e = CUT;
      if (lod === 2) { p.region({ poly: b.side(box(k.tail ? -1.5 : D ? 0.05 : -1.05, e + 0.1, SILL + 0.06, HEAD - 0.06)), mat: VM.glass }); if (D) p.region({ poly: b.side(box(-1.07, -0.1, LOW + 0.02, HEAD - 0.06)), mat: VM.glass }); return; }
      if (k.tail) window(b, p, -1.86, D ? -1.14 : -0.6);
      if (D) { entrance(b, p, -1.07, -0.1, 1); window(b, p, 0.0, 1.32, true); }
      else { window(b, p, k.tail ? -0.54 : -1.08, 0.3); window(b, p, 0.36, 1.32, true); }
      window(b, p, 1.38, e - 0.06, true);
      trimSide(b, p, D ? [-1.12, 0.0, 1.35] : [-1.12, 0.33, 1.35], [-1.3, 0.15, 1.7]);
    },
    over(b, p) {
      roofRed(b, p);
      if (near) p.region({ poly: [[-0.2, -1.45], [0.5, -1.45], [0.72, -1.2], [0.72, -1.05], [-0.2, -1.05]], mat: VM.charcoal });
    },
  };
  const b = buildBody(look, lod, g);
  endFrame(b, g, CUT, 1, VM.trim);
  bellows(g, H, -1, 1.165, lod);
  writing(b, g, k);
  truck(g, 0.35, lod);
  plant(g, -0.75, 1.0, 1.36, 0.24, lod, 2);
  if (!k.tail) pantograph(g, 1.85, lod); else plant(g, 1.25, 2.55, 1.2, 0.2, lod);
  if (near) {
    pair(g, (q) => {
      // camera pods that replace the mirrors
      const m = b.s.flank(-1.5, 2.86).p;
      q.use(VM.white); pod(q, [[-0.2, 0.001], [-0.18, 0.03], [-0.08, 0.05], [0.06, 0.05], [0.12, 0.034], [0.125, 0.001]].map(([z, r]) => ({ c: [m[0] + 0.03, 2.86 - Math.abs(z!) * 0.12, -1.5 + z!] as V3, r: [r! * 1.1, r!] as V2, e: 2.6 })), 8);
    });
    if (!k.tail) {
      // single pantograph wiper parked across the screen
      const at = (x: number, y: number, up: number): V3 => { const h = b.s.face(Math.abs(x), y), n: V3 = [x < 0 ? -h.n[0] : h.n[0], h.n[1], h.n[2]]; return v3.add([x, h.p[1], h.p[2]], v3.scale(n, up)); };
      g.use(VM.trim);
      sweep(g, [at(-0.05, 1.24, 0.03), at(-0.28, 1.52, 0.05), at(-0.5, 1.82, 0.045)], [0, 0, -1], barProfile(0.03, 0.022), {});
      sweep(g, [at(-0.22, 1.36, 0.016), at(-0.44, 1.76, 0.02), at(-0.68, 2.14, 0.016)], [0, 0, -1], barProfile(0.02, 0.03), {});
    }
  }
  return g;
}

export const streetcarFront = (lod: number): Geo => cab(lod, { tail: false, doorSide: 1 });
/** Tail: the cab shell turned round, with its door moved so it stays on the vehicle's right. */
export const streetcarRear = (lod: number): Geo => cab(lod, { tail: true, doorSide: -1 }).transformed(m4.rotY(Math.PI));
export function streetcarMid(lod: number): Geo {
  const g = new Geo(), look: Look = {
    ...COMMON, def: MID, cut: { F: -CUT, R: CUT }, pitchTop: 9, upper: 9,
    belt(b, p, side) {
      bands(b, p);
      const e = CUT, D = side > 0;
      if (lod === 2) { p.region({ poly: b.side(box(-e - 0.1, e + 0.1, SILL + 0.06, HEAD - 0.06)), mat: VM.glass }); if (D) p.region({ poly: b.side(box(-0.7, 0.7, LOW + 0.02, HEAD - 0.06)), mat: VM.glass }); return; }
      if (D) { entrance(b, p, -0.72, 0.72, 2); window(b, p, -e + 0.06, -0.78, true); window(b, p, 0.78, e - 0.06, true); }
      else { window(b, p, -e + 0.06, -0.95, true); window(b, p, -0.89, 0.89); window(b, p, 0.95, e - 0.06, true); }
      trimSide(b, p, D ? [-1.75, 1.75] : [-1.8, -0.92, 0.92, 1.8], D ? [-1.0, 1.0] : [-0.92, 0.92]);
    },
    over: roofRed,
  };
  const b = buildBody(look, lod, g);
  endFrame(b, g, CUT, 1, VM.trim); endFrame(b, g, -CUT, -1, VM.trim);
  if (lod < 2) for (const [s, z] of [[1, -1.735], [-1, -1.82]] as const) sheet(g, beside(b, s, z, 2.655), ...board('side'), SHOW.Side, BLIND.led, 0.006); // lit in the middle one of the three only
  bellows(g, H, -1, 1.165, lod); bellows(g, -H, 1, 1.19, lod);
  truck(g, 0, lod);
  plant(g, -2.35, -0.55, 1.3, 0.22, lod, 0); plant(g, -0.2, 2.3, 1.36, 0.27, lod, 3);
  return g;
}
/** Whole car for previews, straight track. */
export function streetcar(lod: number): Geo {
  const g = new Geo();
  [streetcarFront, streetcarMid, streetcarMid, streetcarMid, streetcarRear].forEach((f, i) => g.append(f(lod), m4.translate(0, 0, (i - 2) * SECTION)));
  return g;
}
const lods = (f: (lod: number) => Geo) => [0, 1, 2].map(f);
export const streetcarLods = () => [streetcarFront, streetcarMid, streetcarRear].flatMap(lods);
