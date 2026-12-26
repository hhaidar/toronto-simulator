/**
 * CN Tower. Model origin = tower axis, +Z leg due grid south. Heights are metres above the plaza (tip 553.3).
 *
 * The shaft is a constant-section Y: 7 m thick legs with chamfered end faces whose reach follows the slip-form curve,
 * and three lift blocks at 7.5 m from the axis filling the notches. Radii of pods and mast follow the City's survey model.
 */
import { Geo, m4, rng, v3, type V2, type V3 } from '../../core/geo.ts';
import { Face, D2R, TAU, beam, clean, curve, doors, lerp, lookFrom, shift, slab } from './kit.ts';
import { Emit, GL, L, M } from './mats.ts';
import { defineMaterial } from '../../core/materials.ts';
import { GATES_OUT, WELL } from '../../shared/cn-deck.ts';
import { TOWER_BASE_LIGHTS, TOWER_BASE_SOLID, towerBase } from './tower-base.ts';
import { aheadOf, Bay, cab, cabFar, counterweight, lids, well } from './tower-lifts.ts';
import { entrance, lightShell, SIGN_AT } from './tower-top.ts';
import type { LandmarkDef } from './types.ts';

const OX = -609.85, OZ = 329.35;

/** Concrete of the shaft, grey with a touch of brown; every pour of the slip-form has weathered to its own shade. The first is the mean of all. */
const RAW: V3 = [0.535, 0.497, 0.44], SLIP = [1, 0.97, 1.03, 0.985, 1.015, 0.945, 1.01, 0.99].map((k, i) => defineMaterial(`lm.cn.concrete${i}`, { color: [RAW[0] * k, RAW[1] * k, RAW[2] * k], rough: 0.94, tex: 'concrete_wall' }));
/** Where work stopped, the seam is dark; patches where it was mended are paler; water has left long dark streaks. */
const SEAM = defineMaterial('lm.cn.seam', { color: [0.37, 0.34, 0.3], rough: 0.95, tex: 'concrete_wall' }), MENDED = [1.16, 1.28, 0.84].map((k, i) => defineMaterial(`lm.cn.mended${i}`, { color: [RAW[0] * k, RAW[1] * k, RAW[2] * k * 1.02], rough: 0.95, tex: 'concrete' })), STREAK = defineMaterial('lm.cn.streak', { color: [RAW[0] * 0.8, RAW[1] * 0.79, RAW[2] * 0.77], rough: 0.95, tex: 'concrete_wall' });
/** Surfaces that catch the programmable lights: a row of shades, brightest where the lamps stand. */
const lit = (n: string, o: { color: V3; rough: number; tex?: 'concrete_wall' }, emits: number[]) => emits.map((emit, i) => defineMaterial(`lm.cn.${n}.lit${i}`, { ...o, emissive: [1, 1, 1], emit, channel: Emit.Led }));
/** Core above the pod, floodlit from the roof below it. */
const CORE = lit('core', { color: RAW, rough: 0.94, tex: 'concrete_wall' }, [0.34, 0.27, 0.21, 0.165, 0.13, 0.1, 0.08, 0.065, 0.055, 0.05, 0.05, 0.055, 0.07]);
/** The white ring round the microwave dishes glows from its lower lip upwards. */
const RADOME = lit('radome', { color: [0.91, 0.915, 0.91], rough: 0.5 }, [0.95, 0.78, 0.62, 0.48, 0.37, 0.28, 0.21, 0.16]), RADOME_SEAM = defineMaterial('lm.cn.radome.seam', { color: [0.78, 0.79, 0.79], rough: 0.6 });
/** Ribbed aluminium of the bands, ribs a hand wide; the same in dark on the roof under the Edge Walk. */
const RIB = defineMaterial('lm.cn.rib', { color: [0.76, 0.765, 0.785], rough: 0.42, metal: 0.3, tex: 'metal_corrugated', texSize: 7.6 }), RIB_ROOF = defineMaterial('lm.cn.rib.roof', { color: [0.42, 0.425, 0.445], rough: 0.5, metal: 0.35, tex: 'metal_corrugated', texSize: 11 });
const RED = defineMaterial('lm.cn.red', { color: [0.62, 0.07, 0.11], rough: 0.5 });
const MAST = lit('mast', { color: [0.89, 0.89, 0.885], rough: 0.5 }, [0.42, 0.3, 0.22]);
/** Concrete rim of the lookout, its underside washed by lamps. */
const RIM = lit('rim', { color: [0.56, 0.522, 0.465], rough: 0.88 }, [0.1, 0.32]);
/** Grey panels between the white ring and the hole it leaves round the shaft; the ribbed wall inside the hole. */
const UNDER = defineMaterial('lm.cn.under', { color: [0.55, 0.555, 0.565], rough: 0.6, metal: 0.15 }), INNER = defineMaterial('lm.cn.inner', { color: [0.27, 0.225, 0.2], rough: 0.8, tex: 'metal_corrugated', texSize: 5, noSnow: true });
const MAST_GREY = defineMaterial('lm.cn.mast.grey', { color: [0.55, 0.56, 0.57], rough: 0.55 });
const MAST_RED = defineMaterial('lm.cn.mast.red', { color: [0.83, 0.18, 0.1], rough: 0.5 });
/** Windows of the pod: not every table has its lamp on. */
const PODGLASS = [0.6, 0.42, 0.26].map((emit, i) => defineMaterial(`lm.cn.podglass${i}`, { color: [0.035, 0.05, 0.075], rough: 0.05, glass: true, noSnow: true, emissive: [1, 0.8, 0.55], emit, channel: Emit.Interior }));
/** The glass before the lifts with its bars, as one ribbed surface for whoever is far away; from near it is clear, see tower-lifts.ts. */
const SHAFT_FAR = defineMaterial('lm.cn.shaft.far', { color: [0.4, 0.44, 0.465], rough: 0.4, tex: 'metal_corrugated', texSize: 28 * WELL.step, noSnow: true, emissive: [1, 1, 1], emit: 0.55, channel: Emit.Led });
const DARKVOID = defineMaterial('lm.cn.void', { color: [0.16, 0.155, 0.15], rough: 0.9, noSnow: true });
/** Reach of a leg's end face from the axis. */
export const legReach = curve([[0, 26.5], [15, 24.95], [30, 23.45], [60, 20.55], [100, 17.05], [150, 13.7], [200, 11.1], [250, 9.42], [300, 8.5], [333, 8.1], [345, 8.05]]);
const LEGS = [90, 330, 210]; /** The lifts that visitors ride in run beside this one, see shared/cn-deck.ts. */ const RIDE = 90;

/** Panes that people look out of: rays and the sun pass them from the inside, see landmarkPrims in app/world.ts. */
export const LOOKOUT: ReadonlySet<number> = new Set([...PODGLASS, SHAFT_FAR]);

/** Closed plan outline at a height, walking with the tower on the left. 24 points: per leg 6, per notch 2. */
function outline(y: number): V2[] {
  const r = legReach(y), o: V2[] = [];
  for (const a of LEGS) {
    const c = Math.cos(a * D2R), s = Math.sin(a * D2R), P = (al: number, ac: number): V2 => [c * al - s * ac, s * al + c * ac];
    const ch = Math.min(1.5, (r - 6.06) * 0.6);
    o.push(P(6.06, 3.5), P(r - ch, 3.5), P(r, 2.65), P(r, -2.65), P(r - ch, -3.5), P(6.06, -3.5));
    const m = (a - 60) * D2R, mc = Math.cos(m), ms = Math.sin(m); o.push([mc * 7.5 - ms * 2.7, ms * 7.5 + mc * 2.7], [mc * 7.5 + ms * 2.7, ms * 7.5 - mc * 2.7]);
  }
  return o;
}

function shaft(g: Geo, hi: boolean, panes: Geo): void {
  const rand = rng(1976), top = 341.6, ys: number[] = [0];
  while (ys[ys.length - 1]! < top) ys.push(Math.min(top, ys[ys.length - 1]! + (hi ? 1.3 + rand() * rand() * 5.4 : 38)));
  const n = ys.length - 1;
  let prev = -1;
  for (let i = 0; i < n; i++) {
    const a = outline(ys[i]!), b = outline(ys[i + 1]!); let k = Math.floor(rand() * 8); if (k === prev) k = (k + 1) % 8; prev = k; if (!hi) k = 0;
    for (let q = 0; q < 24; q++) {
      const j = (q + 1) % 24, side = q % 8; if (side === 6) continue; // lift glazing is built separately
      g.use(SLIP[k]!);
      const A = a[q]!, B = a[j]!, C = b[j]!, D = b[q]!, y0 = ys[i]!, y1 = ys[i + 1]!, w = Math.hypot(B[0] - A[0], B[1] - A[1]);
      g.quad([A[0], y0, A[1]], [B[0], y0, B[1]], [C[0], y1, C[1]], [D[0], y1, D[1]], [[0, y0], [w, y0], [w, y1], [0, y1]]);
    }
  }
  if (hi) { // what time has left on it: seams all the way round, mended places, streaks below them
    /** A flat piece on side q of the shaft from u0 to u1 (0..1 along it) and y0 to y1. */
    const on = (q: number, u0: number, u1: number, y0: number, y1: number, d: number): void => { const a = outline(y0), b = outline(y1), j = (q + 1) % 24, A = a[q]!, B = a[j]!, C = b[j]!, D = b[q]!, w = Math.hypot(B[0] - A[0], B[1] - A[1]), nx = (-(B[1] - A[1]) / w) * d, nz = ((B[0] - A[0]) / w) * d, P = (p: V2, e: V2, u: number, y: number): V3 => [p[0] + (e[0] - p[0]) * u + nx, y, p[1] + (e[1] - p[1]) * u + nz]; g.quad(P(A, B, u0, y0), P(A, B, u1, y0), P(D, C, u1, y1), P(D, C, u0, y1), [[u0 * w, y0], [u1 * w, y0], [u1 * w, y1], [u0 * w, y1]]); };
    const flat = Array.from({ length: 24 }, (_, q) => q).filter((q) => q % 8 !== 6), wide = flat.filter((q) => q % 8 === 0 || q % 8 === 4 || q % 8 === 2);
    g.use(SEAM); for (let y = 31; y < 330; y += 27 + rand() * 19) for (const q of flat) on(q, 0, 1, y, y + 0.09 + 0.08 * rand(), 0.012);
    for (let i = 0; i < 150; i++) { const q = wide[Math.floor(rand() * wide.length)]!, y = 6 + 318 * rand() * (0.45 + 0.55 * rand()), l = q % 8 === 2 ? 5.3 : legReach(y) - 6, w = Math.min(0.5, (0.35 + 1.5 * rand() * rand()) / l), u = 0.04 + rand() * (0.92 - w); g.use(MENDED[Math.floor(rand() * 3)]!); on(q, u, u + w, y, y + 0.3 + 0.9 * rand(), 0.016); }
    g.use(STREAK); for (let i = 0; i < 46; i++) { const q = wide[Math.floor(rand() * wide.length)]!, y = 12 + 300 * rand(), l = q % 8 === 2 ? 5.3 : legReach(y) - 6, w = Math.min(0.3, (0.12 + 0.5 * rand()) / l), u = 0.03 + rand() * (0.94 - w); on(q, u, u + w, y, y + 2.5 + 11 * rand() * rand(), 0.01); }
  }
  // lift blocks: concrete piers either side of a strip of glass that is set back between them
  for (const a of LEGS) {
    const own = a === RIDE, m = (a - 60) * D2R, c = Math.cos(m), s = Math.sin(m), f = Face.from(c * 7.5 - s * 2.7, s * 7.5 + c * 2.7, c * 7.5 + s * 2.7, s * 7.5 - c * 2.7), IN = WELL.pier - 7.5, gl = f.sub(0, f.len, 0, IN), bay = new Bay(a - 60), leg = LEGS.indexOf(a);
    const step = hi ? 4.9 : top; let k = 1;
    for (let y = 0; y < top - 1; y += step) {
      const y1 = Math.min(top, y + step); g.use(SLIP[hi ? (k++ * 5) % 8 : 0]!);
      g.quad(f.p(0, y), f.p(0.72, y), f.p(0.72, y1), f.p(0, y1)); g.quad(f.p(4.68, y), f.p(5.4, y), f.p(5.4, y1), f.p(4.68, y1));
      g.quad(f.p(0.72, y), f.p(0.72, y, IN), f.p(0.72, y1, IN), f.p(0.72, y1)); g.quad(f.p(4.68, y, IN), f.p(4.68, y), f.p(4.68, y1), f.p(4.68, y1, IN));
    }
    const V0 = WELL.y0, V1 = WELL.y1;
    if (hi) { // the shaft itself, behind clear glass; small floods up both edges of the strip, one every third bar
      well(g, panes, bay, a === RIDE); g.use(M.galvanised); for (let y = V0 + 2; y < 120; y += WELL.step * 3) for (const u of [0.42, 4.98]) { const p = f.p(u, y, 0.07); g.box(p[0], p[1], p[2], 0.15, 0.2, 0.15); }
    } else { g.use(SHAFT_FAR); g.quad(gl.p(0.72, V0), gl.p(4.68, V0), gl.p(4.68, V1), gl.p(0.72, V1), [[V0, 0], [V0, 3.96], [V1, 3.96], [V1, 0]]); g.use(L.led); for (const u of [0.86, 4.54]) g.quad(gl.p(u - 0.1, 11, 0.05), gl.p(u + 0.1, 11, 0.05), gl.p(u + 0.1, 327, 0.05), gl.p(u - 0.1, 327, 0.05)); }
    // six lifts on their way between the ground and the main level, two in each notch. The first two can be called and ridden in (app/tower.ts)
    for (const i of [0, 1]) (hi ? cab : cabFar)(g, bay, i, aheadOf(leg, i));
    // louvred plant opening right under the pod, blank concrete to the ground
    g.use(DARKVOID); g.quad(gl.p(0.72, 327.6), gl.p(4.68, 327.6), gl.p(4.68, top), gl.p(0.72, top)); if (own) { if (hi) entrance(g); else { g.use(SLIP[1]!); g.quad(f.p(0.72, 0), f.p(4.68, 0), f.p(4.68, 9), f.p(0.72, 9)); g.use(L.frameDark); slab(g, f, 0.22, 3.05, 5.18, 3.42, 0, 2.35, 'b'); } continue; }
    g.use(SLIP[1]!); g.quad(gl.p(0.72, 0), gl.p(4.68, 0), gl.p(4.68, 9), gl.p(0.72, 9));
    if (hi) { g.use(SLIP[2]!); slab(g, f, 0.4, 8.6, 5.0, 9, -0.3, 0.25); g.use(L.frameDark); slab(g, gl, 1.5, 0.1, 3.9, 3.2, 0, 0.1); if (a !== 210) doors(g, gl, 1.6, 3.8, 3.05, 2, { frame: L.alu, glass: GL.dim, pull: M.steel, d: 0.11, transom: 0.7 }); }
  }
}

const polar = (r: number, a: number, y: number): V3 => [Math.cos(a) * r, y, Math.sin(a) * r];

function mainPod(g: Geo, hi: boolean): void {
  const S = hi ? 96 : 48, H = (p: V2[]) => g.lathe(0, 0, p, S), HF = (p: V2[]) => g.lathe(0, 0, p, hi ? 48 : 20);
  // ---- underside: brackets fanning from the shaft up to a concrete ring, a ribbed wall inside the hole, grey panels out to the lip of the white ring
  if (hi) g.beginPart({ kind: 'lift', pivot: [0, 341.5, 0], radius: 0, rate: 0 }); // UNDERSIDE, up to the end of the white ring: taken away while somebody looks down through the glass floor
  g.use(DARKVOID); HF([[7.2, 341.5], [15.9, 341.5]]); g.use(INNER); HF([[15.9, 341.5], [15.9, 333.5]]);
  g.use(SLIP[2]!); HF([[13.9, 341.5], [13.9, 336.5], [13.9, 336.5], [14.9, 336.1], [14.9, 336.1], [14.9, 341.5]]);
  g.use(SLIP[1]!);
  for (let i = 0; i < 12; i++) {
    const a = ((i + 0.5) / 12) * TAU, w = 0.21, P = (r: number, y: number, e: number): V3 => { const q = polar(r, a, y); return [q[0] - Math.sin(a) * e, q[1], q[2] + Math.cos(a) * e]; };
    const A: [number, number][] = [[7.2, 330.4], [14, 336.6], [14, 341.5], [7.2, 341.5]];
    g.quad(P(...A[1]!, w), P(...A[2]!, w), P(...A[3]!, w), P(...A[0]!, w)); g.quad(P(...A[3]!, -w), P(...A[2]!, -w), P(...A[1]!, -w), P(...A[0]!, -w)); g.quad(P(...A[1]!, -w), P(...A[1]!, w), P(...A[0]!, w), P(...A[0]!, -w));
  }
  g.use(UNDER); H([[15.9, 333.5], [18.32, 333.2]]);
  if (hi) { g.use(MAST_GREY); for (let i = 0; i < 72; i++) { const a = (i / 72) * TAU, e = i % 6 ? 0.05 : 0.2, q = (r: number, y: number, s: number): V3 => { const p = polar(r, a, y); return [p[0] - Math.sin(a) * e * s, p[1] - 0.02, p[2] + Math.cos(a) * e * s]; }; g.quad(q(15.95, 333.5, -1), q(15.95, 333.5, 1), q(18.3, 333.2, 1), q(18.3, 333.2, -1)); } }
  g.use(L.led); H([[18.34, 333.12], [18.62, 333.32]]);
  // ---- the white ring, a tyre in cross-section
  const tyre: V2[] = [[18.5, 333.35], [18.75, 333.62], [19.3, 334.05], [19.95, 334.6], [20.5, 335.3], [20.92, 336.05], [21.15, 336.85], [21.2, 337.65], [21.1, 338.4], [20.85, 339.15], [20.45, 339.85], [19.9, 340.55], [19.2, 341.15], [18.35, 341.55], [17.6, 341.8]], tn = tyre.map((_, i) => { const a = tyre[Math.max(0, i - 1)]!, b = tyre[Math.min(tyre.length - 1, i + 1)]!, l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(b[1] - a[1]) / l, -(b[0] - a[0]) / l] as V2; });
  for (let k = 0; k + 1 < tyre.length; k++) { // one belt of quads after the other, with the round normals of the whole, so that the light can fade upwards without a step
    g.use(RADOME[Math.min(RADOME.length - 1, k >> 1)]!); const row = [0, 1].map((e) => Array.from({ length: S + 1 }, (_, i) => { const a = (i / S) * TAU, p = tyre[k + e]!, n = tn[k + e]!; return g.v(polar(p[0], a, p[1]), [Math.cos(a) * n[0], n[1], Math.sin(a) * n[0]], a * 20, p[1]); }));
    for (let i = 0; i < S; i++) { g.tri(row[0]![i + 1]!, row[0]![i]!, row[1]![i]!); g.tri(row[0]![i + 1]!, row[1]![i]!, row[1]![i + 1]!); }
  }
  if (hi) { g.use(RADOME_SEAM); for (let i = 0; i < 32; i++) { const a = (i / 32) * TAU; for (let k = 1; k < 12; k++) { const q = (p: V2, s: number): V3 => { const w = polar(p[0] + 0.012, a, p[1]); return [w[0] - Math.sin(a) * 0.03 * s, w[1], w[2] + Math.cos(a) * 0.03 * s]; }; g.quad(q(tyre[k]!, 1), q(tyre[k]!, -1), q(tyre[k + 1]!, -1), q(tyre[k + 1]!, 1)); } } }
  if (hi) g.endPart();
  // ---- open terrace, 342 m
  g.use(SLIP[2]!); H([[18.35, 341.8], [18.35, 342.5], [17.9, 342.5]]); g.use(DARKVOID); HF([[17.9, 342.2], [15.4, 342.2]]); g.use(PODGLASS[2]!); if (hi) for (let i = 0; i < 48; i++) { if (GATES_OUT.some(([a]) => Math.abs(a - i * 7.5) < 0.1)) continue; /* open doors, see tower-top.ts */ const a = i * 7.5 * D2R, b = (i + 1) * 7.5 * D2R; g.quad(polar(15.4, b, 342.2), polar(15.4, a, 342.2), polar(15.4, a, 345.5), polar(15.4, b, 345.5)); } else HF([[15.4, 342.2], [15.4, 345.5]]);
  g.use(RIM[1]!); H([[15.4, 345.5], [20.7, 345.5], [20.7, 345.5], [20.7, 345.05], [20.7, 345.05], [21.3, 345.02]]); g.use(RIM[0]!); H([[21.3, 345.02], [21.55, 345.1], [21.93, 345.92]]);
  const ns = 12; for (let i = 0; i < ns; i++) { const a = (i / ns) * TAU; g.use(SLIP[2]!); beam(g, polar(18.0, a, 342.4), polar(21.15, a, 345.35), 0.5, 0.62, polar(1, a, 0), false); }
  if (hi) { g.use(L.frameDark); for (let i = 0; i < 144; i++) if (i % 6) { const a = (i / 144) * TAU, q = (r: number, y: number, s: number): V3 => { const w = polar(r, a, y); return [w[0] - Math.sin(a) * 0.035 * s, w[1], w[2] + Math.cos(a) * 0.035 * s]; }; g.quad(q(18.15, 342.45, 1), q(18.15, 342.45, -1), q(21.25, 345.3, -1), q(21.25, 345.3, 1)); } g.use(MAST_GREY); for (const k of [0.34, 0.67]) g.tube(Array.from({ length: 49 }, (_, i) => polar(lerp(18.15, 21.25, k), (i / 48) * TAU, lerp(342.45, 345.3, k))), 0.04, 3, false); }
  // ---- the two glazed decks between ribbed bands
  g.use(RIB); H([[21.95, 345.92], [21.98, 346.75]]); H([[21.98, 348.55], [22.12, 350.85]]); H([[22.66, 353.35], [22.72, 355.05]]);
  g.use(L.frameDark); for (const [r0, y0, r1, y1] of [[21.98, 346.75, 21.84, 346.8], [21.84, 348.5, 21.98, 348.55], [22.12, 350.85, 21.98, 350.9], [22.5, 353.3, 22.66, 353.35]]) H([[r0!, y0!], [r1!, y1!]]);
  { const r = rng(351), w = hi ? 21.84 : 22.06; /* (rays know only the coarse one: it has to pass outside the leaning posts, or they glow with it at night) */ for (const [r0, y0, r1, y1] of [[w, 346.8, w, 348.5], [21.98, 350.9, 22.5, 353.3]] as const) for (let i = 0, k = 0, n = 0; i < S; i++) { if (!n--) { k = Math.floor(r() * 3); n = Math.floor(r() * (S / 14)); } const a = (i / S) * TAU, b = ((i + 1) / S) * TAU; g.use(PODGLASS[k]!); g.quad(polar(r0, b, y0), polar(r0, a, y0), polar(r1, a, y1), polar(r1, b, y1)); } }
  if (hi) { g.use(L.frameDark); for (let i = 0; i < 90; i++) { const a = (i / 90) * TAU; for (const [r0, y0, r1, y1] of [[21.84, 346.8, 21.84, 348.5], [21.98, 350.9, 22.5, 353.3]] as const) { const q = (r: number, y: number, s: number): V3 => { const w = polar(r + 0.07, a, y); return [w[0] - Math.sin(a) * 0.05 * s, w[1], w[2] + Math.cos(a) * 0.05 * s]; }; g.quad(q(r0, y0, 1), q(r0, y0, -1), q(r1, y1, -1), q(r1, y1, 1)); } } }
  g.use(MAST_GREY); H([[22.72, 355.05], [22.9, 355.1], [22.92, 355.35], [22.7, 355.42], [22.7, 355.42], [21.62, 355.3]]);
  // ---- Edge Walk: a stout pipe over the heads of the walkers, carried by raking arms; ribbed cone, red band, drum
  if (hi) {
    g.use(L.alu); g.tube(Array.from({ length: 73 }, (_, i) => polar(22.2, (i / 72) * TAU, 358.6)), 0.17, 6, true); g.tube(Array.from({ length: 73 }, (_, i) => polar(21.95, (i / 72) * TAU, 358.25)), 0.07, 4, false);
    for (let i = 0; i < 36; i++) { const a = (i / 36) * TAU; beam(g, polar(22.5, a, 355.35), polar(22.2, a, 358.9), 0.14, 0.2, polar(1, a, 0), true); beam(g, polar(22.35, a, 357.5), polar(20.6, a, 356.6), 0.08, 0.1, [0, 1, 0], false); }
  } else { g.use(L.alu); g.lathe(0, 0, [[22.15, 358.4], [22.2, 358.78]], 24); g.lathe(0, 0, [[21.95, 358.78], [21.9, 358.4]], 24); }
  g.use(RIB_ROOF); H([[21.62, 355.3], [16.35, 362.25]]); g.use(RED); H([[16.35, 362.25], [16.35, 363.4]]); g.use(L.frameDark); H([[16.35, 363.4], [16.66, 363.4]]);
  g.use(RIB); H([[16.66, 363.4], [16.66, 368.1]]); g.use(L.panelWhite); H([[16.8, 368.1], [16.8, 368.5], [16.8, 368.5], [16.4, 368.5], [16.4, 368.5], [16.4, 368.15]]); g.use(M.concrete); HF([[16.4, 368.15], [4.5, 368.15]]);
  g.use(L.led); H([[16.84, 368.16], [16.84, 368.4]]);
  // ---- lift machine rooms on the three notch faces, dishes and whips
  for (const a of LEGS) {
    const m = (a - 60) * D2R, c = Math.cos(m), s = Math.sin(m), F = (r: number, w: number) => Face.from(c * r - s * w, s * r + c * w, c * r + s * w, s * r - c * w);
    const block = (r: number, w: number, y0: number, y1: number, mat: number) => { const f = F(r, w); g.use(mat); slab(g, f, 0, y0, f.len, y1, 4 - r, 0); };
    block(7.5, 2.7, 368.1, 377, SLIP[2]!); block(8.8, 3.35, 377, 383.1, RIB); if (hi) { const f = F(8.8, 3.35); g.use(L.frameDark); slab(g, f, 0.5, 379.2, 1.5, 380.4, 0, 0.03); g.use(L.panelWhite); slab(g, f, -0.08, 382.8, f.len + 0.08, 383.2, -4, 0.08); }
  }
  if (hi) {
    const r = rng(360); g.use(L.panelWhite);
    for (let i = 0; i < 7; i++) { const a = 0.35 + i * 0.93, q = polar(13.5 + r() * 1.6, a, 368.15), rr = 0.5 + r() * 0.7; g.use(M.galvanised); g.cylinder(q, [q[0], q[1] + 1.7, q[2]], 0.09, 0.09, 5, false); g.use(L.panelWhite); const e = polar(1, a + r() - 0.5, 0); const c: V3 = [q[0], q[1] + 1.9, q[2]]; g.cylinder(c, v3.add(c, v3.scale(e, rr * 0.4)), rr * 0.35, rr, 14, 'top'); g.disc(c, v3.scale(e, -1), rr * 0.35, 8); g.cylinder(v3.add(c, v3.scale(e, rr * 0.4)), v3.add(c, v3.scale(e, rr * 0.4 + 0.02)), rr, rr * 0.6, 14, false); }
    g.use(M.galvanised); for (let i = 0; i < 14; i++) { const a = r() * TAU, q = polar(14 + r() * 1.8, a, 368.15); g.cylinder(q, [q[0], q[1] + 2.5 + r() * 4.5, q[2]], 0.05, 0.03, 4, false); }
    g.use(L.panelGrey); for (let i = 0; i < 6; i++) { const a = r() * TAU, q = polar(11.5, a, 368.15); g.box(q[0], q[1] + 0.7, q[2], 1.6, 1.4, 1.2, 'y'); }
  }
}

function upper(g: Geo, hi: boolean): void {
  // hexagonal core 368 → 443
  const rand = rng(447), y0 = 368.1, y1 = 443.2, n = 13, R = 5.51; let prev = -1;
  for (let i = 0; i < n; i++) {
    let k = Math.floor(rand() * 3); if (k === prev) k = (k + 1) % 3; prev = k; g.use(CORE[i]!); const a = lerp(y0, y1, i / n), b = lerp(y0, y1, (i + 1) / n);
    for (let q = 0; q < 6; q++) { const p0 = -q * 60 * D2R, p1 = -(q + 1) * 60 * D2R; g.quad(polar(R, p0, a), polar(R, p1, a), polar(R, p1, b), polar(R, p0, b), [[0, a], [R, a], [R, b], [0, b]]); }
  }
  if (hi) for (const a of LEGS) { const m = (a - 60) * D2R, c = Math.cos(m), s = Math.sin(m), f = Face.from(c * 4.78 - s, s * 4.78 + c, c * 4.78 + s, s * 4.78 - c); g.use(DARKVOID); slab(g, f, 0.7, 384.5, 1.3, 392, 0, 0.02); g.use(L.led); slab(g, f, 0.86, 394, 1.14, 441, 0, 0.1); }
  // SkyPod
  const S = hi ? 60 : 18, H = (p: V2[]) => g.lathe(0, 0, p, S);
  g.use(MAST_GREY); H([[5.3, 442.7], [6.9, 444.2], [7.5, 445.15]]); g.use(PODGLASS[1]!); H([[7.42, 445.15], [7.66, 446.35]]); g.use(RADOME[2]!); H([[7.86, 446.3], [7.92, 446.55], [7.86, 447.3]]);
  g.use(L.led); H([[7.55, 445.05], [7.72, 445.16]]);
  if (hi) {
    g.use(L.frameWhite); for (let i = 0; i < 48; i++) { const a = (i / 48) * TAU, q = (r: number, y: number, s: number): V3 => { const w = polar(r, a, y); return [w[0] - Math.sin(a) * 0.045 * s, w[1], w[2] + Math.cos(a) * 0.045 * s]; }; g.quad(q(7.48, 445.15, 1), q(7.48, 445.15, -1), q(7.74, 446.35, -1), q(7.74, 446.35, 1)); }
    // fluted white skirt: 24 petals closing onto the mast
    g.use(RADOME[3]!); const NP = 24;
    g.surface(NP * 4, 6, (u, v) => { const a = -u * TAU, k = Math.abs(Math.sin(u * NP * Math.PI)), t = Math.pow(v, 0.8), r = lerp(7.86, 4.02, t) + (1 - v) * 0.42 * (k - 0.6), y = lerp(447.25, 452.9, Math.pow(v, 1.05)) + (1 - v) * 0.5 * (k - 0.6); return polar(r, a, y); });
  } else { g.use(RADOME[3]!); H([[7.86, 447.3], [5.6, 450], [4.02, 452.9]]); }
  // antenna mast
  const T = hi ? 28 : 10, C = (mat: number, r0: number, a: number, r1: number, b: number) => { g.use(mat); g.lathe(0, 0, [[r0, a], [r1, b]], T); };
  const step = (a: number, b: number, r0: number, r1: number) => { C(L.frameDark, r0 + 0.14, a, r0 + 0.14, a + 0.75); C(L.frameDark, r0 + 0.14, a + 0.75, r1 + 0.05, a + 0.95); C(MAST_RED, r1 + 0.05, a + 0.95, r1 + 0.05, b); };
  C(MAST[0]!, 3.98, 452.6, 3.98, 490.4); step(490.4, 492.9, 3.98, 2.9); C(MAST_GREY, 2.92, 492.9, 2.92, 494.6); C(MAST[1]!, 2.9, 494.6, 2.9, 506.2); step(506.2, 508.9, 2.9, 1.38); C(MAST_GREY, 1.4, 508.9, 1.4, 510); C(MAST[1]!, 1.38, 510, 1.38, 527.2); step(527.2, 529.2, 1.38, 1.22); C(MAST_GREY, 1.24, 529.2, 1.24, 530.2); C(MAST[2]!, 1.22, 530.2, 1.22, 544.1); C(L.frameDark, 1.32, 544.1, 1.32, 544.9); C(L.frameDark, 1.32, 544.9, 0.82, 545.4); C(MAST_RED, 0.8, 545.4, 0.72, 552.4); g.use(MAST_RED); g.disc([0, 552.4, 0], [0, 1, 0], 0.72, T);
  if (hi) {
    g.use(MAST_GREY); for (const [a, b, r, d] of [[455.2, 490, 3.98, 2.42], [495, 506, 2.9, 2.42], [511, 527, 1.38, 2.0], [531.5, 544, 1.22, 2.0]] as const) for (let y = a; y < b; y += d) g.lathe(0, 0, [[r + 0.025, y], [r + 0.025, y + 0.07]], T);
    g.use(M.galvanised); for (let i = 0; i < 4; i++) { const p = polar(0.5, i * 1.57, 552.4); g.cylinder(p, [p[0], 553.3, p[2]], 0.04, 0.03, 4, false); }
  }
  g.use(L.led); for (const [r, a, b] of [[4.02, 453.2, 453.7], [2.95, 494.4, 494.7], [1.43, 509.8, 510.1]] as const) g.lathe(0, 0, [[r, a], [r + 0.03, b]], T);
  // aviation beacons
  g.use(M.beacon); g.ellipsoid([0, 553.0, 0], [0.32, 0.3, 0.32], hi ? 10 : 4, hi ? 6 : 2);
  for (const [r, y] of [[1.5, 528.2], [3.15, 507.3], [4.2, 491.4], [8.05, 447.6], [22.98, 355.6]] as V2[]) for (let i = 0; i < 3; i++) { const p = polar(r, i * TAU / 3 + 0.5, y); g.box(p[0], p[1], p[2], 0.26, 0.34, 0.26); }
  for (const y of [205, 268]) for (const a of LEGS) for (const e of [-1, 1]) { const r = legReach(y) + 0.12, c = Math.cos(a * D2R), q = Math.sin(a * D2R); g.box(c * r - q * 2.3 * e, y, q * r + c * 2.3 * e, 0.3, 0.4, 0.3); }
}

function build(hi: boolean, panes = new Geo()): Geo { const g = new Geo(); shaft(g, hi, panes); mainPod(g, hi); if (hi) LEGS.forEach((a, k) => [0, 1].forEach((i) => counterweight(g, new Bay(a - 60), i, aheadOf(k, i)))); if (hi) lids(g, LEGS.map((a) => new Bay(a - 60))); upper(g, hi); if (!hi) lightShell(g); g.append(towerBase(hi), m4.translate(-OX, 0, -OZ)); return clean(g); }

const W = (r: number[]) => shift(r, OX, OZ);
/** Its plain shape alone, around the place where it stands on the map of downtown: for whoever sees it from another part of the city (tower-tops.ts). */
export const cnTowerFar = (): { x: number; z: number; geo: Geo } => ({ x: OX, z: OZ, geo: build(false) });
export const cnTower: LandmarkDef = {
  id: 'cn-tower', name: 'CN Tower',
  blurb: 'Opened in 1976 as the tallest free-standing structure on Earth: 553.3 metres of slip-formed concrete, two pods and a mast lifted into place by helicopter.',
  x: OX, z: OZ, yaw: 0,
  clear: [[-684, 286, -684, 318, -662, 345, -640, 360, -606, 360, -583, 332, -553, 316, -553, 286]],
  view: lookFrom(-566, 402, OX, OZ),
  build() {
    const panes = new Geo(); return { geo: build(true, panes), panes, far: build(false), lights: TOWER_BASE_LIGHTS.map((l) => ({ ...l, pos: [l.pos[0] - OX, l.pos[1], l.pos[2] - OZ] })), solid: [W(outline(1).flat()), ...TOWER_BASE_SOLID], loose: [[OX + SIGN_AT[0], OZ + SIGN_AT[1], 0.42]] };
  },
};
