/** Reusable feature outlines: lamps, grilles, glazing silhouettes, plus the small parts every road car carries. */
import { type Geo, type PartDef, v3, type V2, type V3 } from '../../../core/geo.ts';
import { M } from '../../../core/materials.ts';
import { type Body, type Look, pair, shut, type Side } from './body.ts';
import type { View } from './crate.ts';
import { FINE, lensOf } from './fine.ts';
import { extras } from './fine-extras.ts';
import { finFine, handleFine, mirrorFine, plateFine, wiperFine } from './fine-parts.ts';
import { FM, VM } from './mats.ts';
import { mix, ramp } from './math.ts';
import { barProfile, handle, mirror, mount, plate, pod, strokes, sweep, wheel, type WheelStyle } from './parts.ts';
import type { Patch } from './patch.ts';
import { caliper, open, wheelFine } from './wheel-fine.ts';

/** Closed outline between two curves over u: bottom edge forwards, top edge back. */
export function band(u0: number, u1: number, n: number, bot: (u: number, t: number) => number, top: (u: number, t: number) => number): V2[] {
  const o: V2[] = [];
  for (let i = 0; i <= n; i++) { const t = i / n, u = mix(u0, u1, t); o.push([u, bot(u, t)]); }
  for (let i = n; i >= 0; i--) { const t = i / n, u = mix(u0, u1, t), y = top(u, t); if (y - bot(u, t) > 1e-3) o.push([u, y]); }
  return o;
}
export const circle = (u: number, y: number, r: number, n = 10, ry = r): V2[] => Array.from({ length: n }, (_, i) => [u + Math.cos((i / n) * Math.PI * 2) * r, y + Math.sin((i / n) * Math.PI * 2) * ry]);
export const blink = (side: Side) => (side > 0 ? VM.blinkR : VM.blinkL);

/** Element inside a lamp: t range along the lamp, f range across it. */
export interface Glow { t: V2; f: V2; f1?: V2; mat: number | 'blink'; n?: number }
export interface LampStyle {
  /** Ends of the lamp in domain u. */ u0: number; u1: number;
  /** Top edge and height over (u, t). */ top(u: number, t: number): number; h(t: number): number;
  base: number; glow: Glow[]; /** projector / bulb discs [t, f, radius] */ eyes?: [number, number, number][];
  /** Mid level: one emissive block. */ block: { t: V2; f: V2; mat: number }; n?: number;
}
export function lamp(b: Body, p: Patch, side: Side, k: LampStyle): (t: number, f: number) => V2 {
  const near = b.lod === 0, bot = (u: number, t: number) => k.top(u, t) - k.h(t);
  const at = (t: number, f: number): V2 => { const u = mix(k.u0, k.u1, t); return [u, mix(bot(u, t), k.top(u, t), f)]; };
  const quad = (t: V2, f0: V2, f1: V2, n: number): V2[] => [...Array.from({ length: n + 1 }, (_, i) => at(mix(t[0], t[1], i / n), mix(f0[0], f1[0], i / n))), ...Array.from({ length: n + 1 }, (_, i) => at(mix(t[1], t[0], i / n), mix(f1[1], f0[1], i / n)))];
  if (b.lod === 2) { p.region({ poly: quad(k.block.t, k.block.f, k.block.f, 1), mat: k.block.mat }); return at; }
  if (near && FINE.on) { p.region({ poly: band(k.u0, k.u1, (k.n ?? 9) * 2, bot, k.top), mat: VM.gap, inset: 0.012 }); b.late.push(lensOf(b, at, k.base, k.glow.map((q) => ({ ...q, mat: q.mat === 'blink' ? blink(side) : q.mat })), k.eyes ?? [])); return at; }
  p.region({ poly: band(k.u0, k.u1, near ? k.n ?? 9 : 4, bot, k.top), mat: k.base, inset: near ? 0.004 : 0, wall: VM.gap });
  if (!near) { p.region({ poly: quad(k.block.t, k.block.f, k.block.f, 1), mat: k.block.mat }); return at; }
  for (const q of k.glow) p.region({ poly: quad(q.t, q.f, q.f1 ?? q.f, q.n ?? 3), mat: q.mat === 'blink' ? blink(side) : q.mat, inset: 0.004, wall: VM.gap });
  for (const [t, f, r] of k.eyes ?? []) {
    const [u, y] = at(t, f);
    p.region({ poly: circle(u, y, r, 12, r * 0.85), mat: VM.chrome, inset: 0.004, wall: VM.gap });
    p.region({ poly: circle(u, y, r * 0.84, 12, r * 0.71), mat: VM.gloss, inset: 0.009, wall: VM.chrome });
    p.region({ poly: circle(u, y, r * 0.6, 10, r * 0.51), mat: VM.head, inset: 0.005, wall: VM.gap });
  }
  return at;
}

/** Opening in the nose with horizontal bars. `out` is the right half outline in front view starting and ending at x = 0. */
export function grille(b: Body, p: Patch, out: V2[], bars: { y: number; h: number; x: number; rise?: number; mat: number; in: number }[], o: { depth?: number; wall?: number; mat?: number } = {}): void {
  const near = b.lod === 0, E = -0.08, f = out.map(([x, y]) => [x <= 0 ? E : x, y] as V2);
  p.region({ poly: b.front(f), mat: o.mat ?? VM.gap, inset: near ? o.depth ?? 0.04 : 0, wall: o.wall ?? VM.trim });
  if (!near) return;
  for (const q of bars) {
    const r = q.rise ?? 0, m = q.x * 0.55;
    p.region({ poly: b.front([[E, q.y], [m, q.y], [q.x, q.y + r], [q.x - q.h * 0.4, q.y + r + q.h], [m, q.y + q.h], [E, q.y + q.h]]), mat: q.mat, inset: q.in, wall: VM.gap });
  }
}
/** Black lower lip / valance: everything below y(u) between two u positions. */
export const skirt = (b: Body, p: Patch, u0: number, u1: number, y: (u: number) => number, mat: number = VM.trim) =>
  p.region({ poly: band(u0, u1, [9, 4, 2][b.lod]!, () => 0, y), mat });

/** Word painted on the flank, centred on side-view (z, y): it follows the skin and reads correctly on either side. */
export function sign(b: View, p: Patch, side: Side, s: string, z: number, y: number, h: number, mat: number, stroke = 0.17, sx = 1): void {
  for (const q of strokes(s, h, stroke, 0.84, sx)) p.region({ poly: b.side(q.map(([x, v]) => [z - side * x, y + v] as V2)), mat });
}
/** Word across the nose (or tail), centred on x = c at height y; both halves of the body draw their part of it. */
export function faceSign(b: View, p: Patch, side: Side, s: string, y: number, h: number, mat: number, o: { rear?: boolean; stroke?: number; sx?: number; track?: number; c?: number } = {}): void {
  for (const q of strokes(s, h, o.stroke ?? 0.17, o.track ?? 0.84, o.sx ?? 1)) {
    // seen from the front, reading runs towards -X
    const l = q.map(([x, v]) => [(o.rear ? 1 : -1) * side * (x + (o.c ?? 0)), y + v] as V2);
    if (l.every((v) => v[0] < -0.02)) continue;
    p.region({ poly: o.rear ? b.rear(l) : b.front(l), mat });
  }
}
/** Low-profile emergency light bar, centred on (0, y, z): coloured ends, clear middle. */
export function lightBar(g: Geo, y: number, z: number, w: number, lod: number): void {
  const x = w / 2, d = 0.15, seg = lod ? 5 : 10;
  if (lod === 2) { g.use(M.beacon).box(-x / 2, y + 0.06, z, x, 0.1, d * 2, 'yX').use(VM.beaconBlue).box(x / 2, y + 0.06, z, x, 0.1, d * 2, 'yx'); return; }
  g.use(VM.trim).bevelBox(0, y + 0.012, z, w * 0.94, 0.05, d * 1.7, 0.01);
  for (const s of [-1, 1]) g.box(s * x * 0.62, y - 0.02, z, 0.05, 0.06, 0.16, 'Y');
  // cross-section in y-z, lofted along x
  const ring = (px: number, k: number) => ({ c: [px, y + 0.082, z] as V3, r: [0.052 * k, d * (0.55 + 0.45 * k)] as V2, a: [0, 1, 0] as V3, b: [0, 0, 1] as V3, e: 2.8 });
  const xs = [-x, -x + 0.03, -x * 0.34, -x * 0.3, 0, x * 0.3, x * 0.34, x - 0.03, x], ks = [0.45, 1, 1, 1, 1, 1, 1, 1, 0.45], mats = [M.beacon, M.beacon, VM.trim, VM.lens, VM.lens, VM.trim, VM.beaconBlue, VM.beaconBlue];
  if (lod) { pod(g, [ring(-x, 1), ring(-x * 0.32, 1), ring(x * 0.32, 1), ring(x, 1)], seg, (_, j) => [M.beacon, VM.lens, VM.beaconBlue][j]!); return; }
  pod(g, [ring(-x, 0.001), ...xs.map((q, i) => ring(q, ks[i]!)), ring(x, 0.001)], seg, (_, j) => mats[Math.max(0, Math.min(7, j - 1))]!);
}

/** A wheel, on the vehicle the visitor drives with everything on it. */
export const wheelOf = (s: WheelStyle, lod: number): Geo => (FINE.on && !lod ? wheelFine(s) : wheel(s, lod));
/** Four wheels of a two-axle vehicle. */
export function wheels(b: Body, g: Geo, f: WheelStyle, r: WheelStyle = f, trackR = b.d.track, /** colour of the brake calipers */ calipers: number = FM.iron): void {
  const { d, lod } = b, fine = FINE.on && !lod, make = (s: WheelStyle): Geo => wheelOf(s, lod), wf = make(f), wr = r === f ? wf : make(r);
  if (fine) pair(g, (q) => { if (open(f)) caliper(q, d, f, d.track, true, calipers); if (open(r)) caliper(q, d, r, trackR, false, calipers); });
  // no arches are cut at far range: the discs sit just proud of the skin
  const x = (z: number, t: number, w: number) => (lod < 2 ? t : Math.max(t, b.s.flank(z, d.tyreR + 0.05).p[0] + 0.02 - w / 2));
  for (const s of [1, -1] as const) {
    mount(g, wf, x(d.zF, d.track, f.w), f.r, d.zF, s, true, f.r);
    mount(g, wr, x(d.zR, trackR, r.w), r.r, d.zR, s, false, r.r);
    if (lod < 2) continue;
    // a disc has no width: tyres as they show under the bumpers from in front and behind
    g.use(VM.rubber);
    for (const [z, t, q, e] of [[d.zF, d.track, f, -1], [d.zR, trackR, r, 1]] as const) {
      const o = s * (x(z, t, q.w) + q.w / 2 - 0.004), i = o - s * Math.min(q.w, 0.26), w = z + e * q.r * 0.5, h = q.r * 0.95, [a, c] = s * e > 0 ? [i, o] : [o, i];
      g.quad([a, 0.01, w], [c, 0.01, w], [c, h, w], [a, h, w]);
    }
  }
}

export interface Trimmings {
  body: number; reg: string;
  mirror: { z: number; y: number; size: V3; mat?: number; /** corners round its housing, near level */ round?: number };
  /** Handle positions along z, height above the crease, material. */ handles: { z: number[]; up: number; len?: number; mat?: number };
  /** Plate heights on nose and tail. */ plateF: number; plateR: number; /** Depth of the rear recess; 1 = no plate here (box bodies carry their own). */ sink?: number;
  /** Wipers: [foot of the arm, end of the blade] along the lower edge of the glass, first the driver's, which rests above the other one; parked at screen line z0. `blade` lengths in metres, if not BLADE. */ wipers?: { z0: number; bow: number; x: V2[]; blade?: V2 };
  fin?: number;
  /** What `warp` does to the finished body afterwards: wipers have to follow the glass as it is then. */ bent?: (p: V3) => V3;
}
/** How far up a wiper goes, radians. */
export const WIPE = 1.42;
/**
 * A wiper on the screen `over`, which gives point and normal for (x, z): it turns at `a` and rests with its end at `b`. In a plane it would leave the glass, which is
 * rounder across than from top to bottom: how far it has to rise and sink on its way is fitted here, so that it lies on the glass at every angle.
 */
type Over = (x: number, z: number) => { p: V3; n: V3 };
/** The plane in which a wiper turns: it touches the glass at `a`, u runs towards `b`, v up the glass; and how high the glass is above it, so far along u and v. */
function lay(over: Over, a: V2, b: V2, turn?: V3): { o: V3; n: V3; u: V3; v: V3; L: number; height: (p: number, q: number) => number; flat: (x: number, z: number) => V2 } {
  const at = over(a[0], a[1]), o = at.p, n = turn ?? at.n, d = v3.sub(over(b[0], b[1]).p, o), f = v3.sub(d, v3.scale(n, v3.dot(d, n))), L = v3.len(f), u = v3.scale(f, 1 / L), v = v3.cross(u, n);
  const height = (p: number, q: number): number => { let x = o[0] + u[0] * p + v[0] * q, z = o[2] + u[2] * p + v[2] * q, h = 0; for (let i = 0; i < 6; i++) { const r = v3.sub(over(x, z).p, o); h = v3.dot(r, n); x += (p - v3.dot(r, u)) * u[0] + (q - v3.dot(r, v)) * v[0]; z += (p - v3.dot(r, u)) * u[2] + (q - v3.dot(r, v)) * v[2]; } return h; };
  return { o, n, u, v, L, height, flat: (x, z) => { const r = v3.sub(over(x, z).p, o); return [v3.dot(r, u), v3.dot(r, v)]; } };
}
/**
 * A wiper that is straight, as it is in reality, whatever the curve of the glass: seen from in front its arm and its blade are lines. (Along the foot of the screen it would be bent like that,
 * and stand like a banana before the driver's eyes once it is up.) The arm turns at (x0, foot), the blade reaches from (x0, low) to (x1, high). Gives points for a share of the way from the
 * foot to the tip, for the side (-1 the foot of the arm … 0.2 the blade) and for a height above the glass.
 */
function straight(over: Over, x0: number, foot: number, low: number, x1: number, high: number): (t: number, side: number, up: number) => V3 {
  const P = lay(over, [x0, foot], [x1, high]), a = P.flat(x0, low), b = P.flat(x1, high);
  return (t, side, up) => { const k = 1 - Math.min(1, (side + 1) / 1.2), p = mix(a[0], b[0], t) - a[0] * k, q = mix(a[1], b[1], t) - a[1] * k; return v3.add(v3.add(P.o, v3.scale(P.u, p)), v3.add(v3.scale(P.v, q), v3.scale(P.n, P.height(p, q) + up))); };
}
/** Length of the blades in metres: 26 inches before the driver and 20 beside, as one buys them for a sedan. The arm holds its blade in the middle and turns below the glass. */
const BLADE: V2 = [0.66, 0.51];
export function wipe(over: Over, a: V2, b: V2): PartDef {
  // Next to its foot the glass may already bend into the cowl, so the wiper turns in a plane that lies along the glass it wipes. How that plane has to tilt and how the wiper rises on its
  // way come out of one sum of least squares; the second round is there because the first one has tilted the plane.
  let turn: V3 | undefined, p = lay(over, a, b), k = [0, 0, 0, 0];
  for (let round = 0; round < 3; round++) {
    const M = Array.from({ length: 4 }, () => [0, 0, 0, 0, 0]);
    for (let i = 1; i <= 8; i++) for (const share of [0.4, 0.7, 1]) {
      const t = (WIPE * i) / 8, r = p.L * share, s = Math.sin(t), c = Math.cos(t), y = p.height(r * c, r * s) - p.height(r, 0), row = [r * r * s * s, r * r * s * c, r * (c - 1), r * s, y];
      for (let m = 0; m < 4; m++) for (let q = 0; q < 5; q++) M[m]![q]! += row[m]! * row[q]!;
    }
    const size = round < 2 ? 4 : 2; // the last round leaves the plane as it is
    k = solve(M, size); if (round === 2) break;
    turn = v3.norm(v3.sub(p.n, v3.add(v3.scale(p.u, k[2]!), v3.scale(p.v, k[3]!)))); p = lay(over, a, b, turn);
  }
  return { kind: 'wipe', pivot: p.o, radius: p.n[0], rate: p.n[2], rise: [k[0]!, k[1]!] };
}
/** The first `n` unknowns of equations whose right side is the fifth column. */
function solve(M: number[][], n: number): number[] {
  const m = M.slice(0, n).map((r) => [...r.slice(0, n), r[4]!]);
  for (let i = 0; i < n; i++) { let top = i; for (let j = i + 1; j < n; j++) if (Math.abs(m[j]![i]!) > Math.abs(m[top]![i]!)) top = j; [m[i], m[top]] = [m[top]!, m[i]!]; for (let j = 0; j < n; j++) if (j !== i) { const f = m[j]![i]! / m[i]![i]!; for (let q = i; q <= n; q++) m[j]![q]! -= f * m[i]![q]!; } }
  return m.map((r, i) => r[n]! / r[i]!);
}
/** Mirrors, handles, plates, wipers, aerial. */
export function trimmings(b: Body, g: Geo, k: Trimmings): void {
  const { s, lod } = b;
  if (lod === 2) return;
  const m = s.flank(k.mirror.z, k.mirror.y), f = s.face(0, k.plateF), r = s.face(0, k.plateR, true);
  pair(g, (q, side) => {
    if (FINE.on && !lod) mirrorFine(q, [m.p[0], k.mirror.y, k.mirror.z], k.mirror.size, k.mirror.mat ?? k.body, blink(side)); else mirror(q, [m.p[0], k.mirror.y, k.mirror.z], k.mirror.size, k.mirror.mat ?? k.body, blink(side), lod, k.mirror.round);
    for (const z of k.handles.z) if (FINE.on && !lod) handleFine(q, b, z, k.handles.up, k.handles.len ?? 0.2, k.handles.mat ?? k.body, side < 0 && z === k.handles.z[0]); else { const h = s.flank(z, b.cs.creaseY(z) + k.handles.up); handle(q, h.p, h.n, k.handles.len ?? 0.2, k.handles.mat ?? k.body, lod); }
  });
  plate(g, [0, k.plateF, f.p[2] - 0.012], [0, 0, -1], k.reg, lod);
  // the recess behind the rear plate is only modelled close up; without it the plate stands clear of the curved skin
  let sink = k.sink ?? 0.014;
  if (lod && sink < 0.1) { sink = -0.008; for (const x of [0, 0.15]) for (const h of [-0.076, 0, 0.076]) sink = Math.min(sink, r.p[2] - (r.n[1] / r.n[2]) * h - s.face(x, k.plateR + h, true).p[2] - 0.008); }
  if (sink < 0.5) plate(g, [0, k.plateR, r.p[2] - sink], v3.norm([0, r.n[1], r.n[2]]), k.reg, lod, FINE.on ? FM.plate : VM.plate);
  if (lod) return;
  if (FINE.on) { plateFine(g, [0, k.plateF, f.p[2] - 0.012], [0, 0, -1], false); if (sink < 0.5) plateFine(g, [0, k.plateR, r.p[2] - sink], v3.norm([0, r.n[1], r.n[2]]), true); }
  const w = k.wipers, glass = (x: number, z: number): { p: V3; n: V3 } => { const h = s.over(x, z), f = k.bent; if (!f) return h; const p = f(h.p); return { p, n: v3.norm([0, 1, 2].map((i) => { const e = [...h.p] as V3; e[i]! += 1e-3; return (h.n[i]! * 1e-3) / Math.max(1e-6, f(e)[i]! - p[i]!); }) as V3) }; };
  if (w) for (const [i, [x0, x1]] of w.x.entries()) {
    const z0 = w.z0 + w.bow * x0 * x0, z1 = w.z0 + w.bow * x1 * x1, foot = z0 - 0.05, low = z0 + (i ? -0.018 : 0.012), high = z1 + (i ? 0.004 : 0.05), on = straight((x, z) => s.over(x, z), x0, foot, low, x1, high), from = Math.max(0.18, 1 - (w.blade ?? BLADE)[i]! / v3.len(v3.sub(on(1, 0.2, 0), on(0, 0.2, 0))));
    g.beginPart(wipe(glass, [x0, foot], [x1, high])); if (FINE.on) { wiperFine(g, on, from); g.endPart(); continue; } g.use(VM.gap); // (whatever has a sheen mirrors the sky in the rain: white blades before the driver's eyes)
    const mid = (1 + from) / 2; sweep(g, [on(from, 0.2, 0.007), on(mid, 0.2, 0.008), on(1, 0.2, 0.007)], [0, 1, 0.4], barProfile(0.0095, 0.011), {});
    sweep(g, [on(0.01, -1, 0.0145), on(mid, 0.15, 0.0165)], [0, 1, 0.4], barProfile(0.013, 0.007), {}); g.endPart();
  }
  if (FINE.on) extras(b, g, FINE.id, w);
  if (k.fin !== undefined && FINE.on) finFine(g, b, k.fin, k.body); else if (k.fin !== undefined) {
    const y = s.over(0, k.fin).p[1], z = k.fin, q = (dy: number, dz: number, rx: number, ry: number) => ({ c: [0, y + dy, z + dz] as V3, r: [rx, ry] as V2, e: 2 });
    g.use(k.body);
    pod(g, [q(-0.004, -0.09, 0.0005, 0.001), q(0.002, -0.05, 0.02, 0.02), q(0.01, 0.03, 0.018, 0.038), q(0.009, 0.072, 0.004, 0.038), q(0.009, 0.074, 0.0005, 0.001)], 8);
  }
}
export { ramp, shut };
