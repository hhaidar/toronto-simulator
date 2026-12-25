/**
 * What stands between and above the tracks west of the stadium: signal gantries, light masts and relay huts. (The yellow footbridge over them, Puente de Luz, is in
 * west-bridges.ts.) Model axes = world axes; y = 0 is the street, the tracks lie in their cut at CUT_H (src/shared/rail.ts).
 */
import { Geo, type V2, type V3 } from '../../core/geo.ts';
import { defineMaterial, Emit } from '../../core/materials.ts';
import { CUT_H } from '../../shared/rail.ts';
import { steelDoor } from './door-kit.ts';
import { beam, clean, Face, lerp } from './kit.ts';
import { M } from './mats.ts';
import type { LandmarkDef, PropLight } from './types.ts';

const m = (n: string, color: V3, rough: number, o: object = {}) => defineMaterial(`lm.ry.${n}`, { color, rough, ...o });
const GALV = m('galvanised', [0.56, 0.58, 0.59], 0.5, { metal: 0.55 }), BLACK = m('backplate', [0.02, 0.02, 0.022], 0.6);
const HUT = m('hut', [0.62, 0.62, 0.57], 0.55, { metal: 0.2 }), HUT_DOOR = m('hut.door', [0.36, 0.38, 0.37], 0.55, { metal: 0.3 }), LAMP = m('flood', [0.8, 0.8, 0.78], 0.3, { emissive: [1, 0.9, 0.74], emit: 26, channel: Emit.Night, noSnow: true });
const lens = (n: string, c: V3) => m(`lens.${n}`, [c[0] * 0.4 + 0.02, c[1] * 0.4 + 0.02, c[2] * 0.4 + 0.02], 0.25, { emissive: c, emit: 9, channel: Emit.Always, noSnow: true }), RED = lens('red', [1, 0.06, 0.03]), GREEN = lens('green', [0.05, 1, 0.5]), AMBER = lens('amber', [1, 0.5, 0.05]), DARK = m('lens.off', [0.03, 0.03, 0.035], 0.2);

/** Origin of the model. */
const OX = -1240, OZ = 240, P = (x: number, y: number, z: number): V3 => [x - OX, y, z - OZ];

// ---- between the tracks ----
/** Three lamps under each other on a dark plate; `d` = the way it looks along x. */
function head(g: Geo, x: number, y: number, z: number, d: number, on: number, hi: boolean): void {
  const c = P(x, y, z); g.use(BLACK).box(c[0], c[1], c[2], 0.07, 1.62, 0.66); if (!hi) { g.use(on); g.disc([c[0] + d * 0.05, c[1] + (on === RED ? -0.48 : on === AMBER ? 0 : 0.48), c[2]], [d, 0, 0], 0.13, 6); return; }
  [GREEN, AMBER, RED].forEach((k, i) => { const h = c[1] + 0.48 - i * 0.48; g.use(k === on ? k : DARK).disc([c[0] + d * 0.075, h, c[2]], [d, 0, 0], 0.115, 14); g.use(BLACK); for (let q = 0; q < 6; q++) { const a = 0.2 + (q / 6) * 2.74, b = 0.2 + ((q + 1) / 6) * 2.74, R = 0.15, A: V3 = [c[0] + d * 0.04, h + Math.sin(a) * R, c[2] + Math.cos(a) * R], B: V3 = [c[0] + d * 0.04, h + Math.sin(b) * R, c[2] + Math.cos(b) * R], e = d * 0.28; g.quad2(A, B, [B[0] + e, B[1], B[2]], [A[0] + e, A[1], A[2]]); } });
}
/** Steel truss across the tracks from z0 to z1 with a walkway, `heads` = z, way it looks, lamp that burns. */
function gantry(g: Geo, x: number, z0: number, z1: number, heads: readonly (readonly [number, number, number])[], hi: boolean): void {
  const y0 = CUT_H, y = CUT_H + 6.9, h = 1.05, w = 0.9, n = Math.max(3, Math.round((z1 - z0) / 1.15)); g.use(GALV);
  for (const z of [z0, z1]) { for (const s of [-1, 1]) beam(g, P(x + s * w * 0.5, y0, z), P(x + s * w * 0.5, y + h, z), 0.2, 0.2); if (hi) for (let i = 0; i < 6; i++) { const a = lerp(y0 + 0.3, y - 0.2, i / 6), b = lerp(y0 + 0.3, y - 0.2, (i + 1) / 6), s = i & 1 ? 1 : -1; beam(g, P(x - s * w * 0.5, a, z), P(x + s * w * 0.5, b, z), 0.07); } g.use(M.concrete); g.box(x - OX, y0 + 0.18, z - OZ, 1.7, 0.5, 0.9, 'y'); g.use(GALV); }
  for (const s of [-1, 1]) for (const v of [0, h]) beam(g, P(x + s * w * 0.5, y + v, z0), P(x + s * w * 0.5, y + v, z1), 0.11, 0.11);
  for (let i = 0; i < n; i++) { const a = lerp(z0, z1, i / n), b = lerp(z0, z1, (i + 1) / n), up = i & 1; for (const s of [-1, 1]) beam(g, P(x + s * w * 0.5, y + (up ? h : 0), a), P(x + s * w * 0.5, y + (up ? 0 : h), b), 0.06); if (hi) beam(g, P(x - w * 0.5, y, a), P(x + w * 0.5, y, b), 0.05); }
  g.quad(P(x - w * 0.42, y + 0.09, z0), P(x - w * 0.42, y + 0.09, z1), P(x + w * 0.42, y + 0.09, z1), P(x + w * 0.42, y + 0.09, z0)); g.quad(P(x + w * 0.42, y + 0.04, z0), P(x + w * 0.42, y + 0.04, z1), P(x - w * 0.42, y + 0.04, z1), P(x - w * 0.42, y + 0.04, z0));
  for (const [z, d, on] of heads) { head(g, x + d * (w * 0.5 + 0.32), y + 0.35, z, d, on, hi); g.use(GALV); beam(g, P(x + d * w * 0.5, y + 0.2, z), P(x + d * (w * 0.5 + 0.3), y + 0.2, z), 0.08); }
}
/** Pole with a ring of floodlights, about 9 m above the street and 16 m above the tracks. */
function mast(g: Geo, x: number, z: number, hi: boolean): void {
  const y = 8.6; g.use(M.concrete).cylinder(P(x, CUT_H, z), P(x, CUT_H + 0.7, z), 0.42, 0.42, hi ? 16 : 6, 'top'); g.use(GALV).cylinder(P(x, CUT_H + 0.6, z), P(x, y, z), 0.2, 0.1, hi ? 12 : 5, false); if (hi) { g.cylinder(P(x, y - 0.12, z), P(x, y - 0.04, z), 0.55, 0.55, 14); g.cylinder(P(x, y - 0.04, z), P(x, y + 0.5, z), 0.05, 0.03, 6); }
  for (let i = 0; i < 4; i++) { const a = 0.6 + i * 1.571, c = Math.cos(a), s = Math.sin(a), q = P(x + c * 0.62, y - 0.3, z + s * 0.62), t: V3 = [q[0] + c * 0.24, q[1] - 0.3, q[2] + s * 0.24]; g.use(GALV).cylinder(q, [lerp(q[0], t[0], 0.9), lerp(q[1], t[1], 0.9), lerp(q[2], t[2], 0.9)], 0.15, 0.24, hi ? 12 : 5, 'bottom'); g.use(LAMP).disc([lerp(q[0], t[0], 0.86), lerp(q[1], t[1], 0.86), lerp(q[2], t[2], 0.86)], [c * 0.62, -0.78, s * 0.62], 0.215, hi ? 12 : 5); }
}
/** Steel hut for the signalling, `l` metres along the tracks. */
function hut(g: Geo, x: number, z: number, l: number, hi: boolean): void {
  const w = 2.9, h = 2.8, y = CUT_H + 0.35, X = x - OX, Z = z - OZ; g.use(M.concrete).box(X, CUT_H + 0.17, Z, l + 0.5, 0.36, w + 0.5, 'y'); g.use(HUT); if (!hi) { g.box(X, y + h / 2, Z, l, h, w, 'y'); return; } g.bevelBox(X, y + h / 2, Z, l, h, w, 0.03); g.box(X, y + h + 0.05, Z, l + 0.24, 0.1, w + 0.24);
  for (let i = 1; i < l / 0.6; i++) for (const s of [-1, 1]) g.box(X - l / 2 + i * 0.6, y + h / 2, Z + s * (w / 2 + 0.012), 0.05, h - 0.1, 0.03); for (const s of [-1, 1]) { const c = X + l * 0.28, f = Face.from(c - s * 0.53, Z + s * (w / 2 + 0.03), c + s * 0.53, Z + s * (w / 2 + 0.03)); steelDoor(g, f, 0, f.len, y - 0.02, y + 2.12, { leaf: HUT_DOOR }); } g.use(GALV).box(X - l * 0.3, y + 1.5, Z + w / 2 + 0.22, 1, 0.8, 0.4);
}

// Every post stands where the tracks leave room for it (at least 2.2 m from the middle of the next one).
const GANTRIES: readonly (readonly [number, number, number, readonly (readonly [number, number, number])[]])[] = [
  [-1166, 248.6, 285.6, [[257.6, 1, RED], [261.9, 1, GREEN], [266.5, 1, RED], [270.5, -1, RED], [275, -1, GREEN]]], [-1078, 228.4, 246.6, [[232.8, 1, GREEN], [237.2, -1, RED], [241.3, -1, RED]]], [-1587, 246.6, 265, [[251.4, 1, RED], [256.2, -1, GREEN], [260.4, -1, RED]]],
];
const MASTS: readonly V2[] = [[-1165, 218], [-1245, 219.7], [-1330, 224.9], [-1415, 229.4], [-1505, 232.9], [-1060, 250.5], [-955, 257.2]], HUTS: readonly (readonly [number, number, number])[] = [[-1016, 253.2, 11.5], [-1003.5, 253.2, 7.4], [-1132, 249, 5.4], [-1312, 238.6, 4.6]];

function build(hi: boolean): Geo {
  const g = new Geo(); for (const [x, a, b, heads] of GANTRIES) gantry(g, x, a, b, heads, hi); for (const [x, z] of MASTS) mast(g, x, z, hi); for (const [x, z, l] of HUTS) hut(g, x, z, l, hi); return clean(g);
}

export const railyard: LandmarkDef = {
  id: 'railyard', name: 'The rail corridor', blurb: 'Signal gantries, light masts and relay huts over the tracks into Union Station', x: OX, z: OZ, yaw: 0, clear: [], rails: 'all', view: { x: -1432, z: 181, yaw: 1.72 },
  build() {
    const lights: PropLight[] = MASTS.map(([x, z]) => ({ pos: P(x, 8.1, z), color: [1, 0.9, 0.74], intensity: 900, range: 58, dir: [0, -1, 0], cone: 1.25 }));
    return { geo: build(true), far: build(false), lights, solid: [] };
  },
};
