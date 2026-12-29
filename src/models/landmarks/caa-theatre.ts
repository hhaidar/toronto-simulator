/**
 * CAA Theatre, 651 Yonge Street, until 2017 the Panasonic Theatre: a dwelling house of 1911 turned into a cinema in 1919 (the Victory, later the Embassy, the Astor, the Showcase, the Festival, the New Yorker). In 2005 all but the
 * front was pulled down and a new house for 700 people built behind it. A screen of perforated metal with a poster as high as the house hangs before the old front; below it runs the kinked blue canopy
 * of today. Outline and heights follow OpenStreetMap and the City's survey, the front photographs. The poster is an invented one in plain colours (docs/credits/north-yorkville.md).
 */
import { Geo, type V2, type V3 } from '../../core/geo.ts';
import { defineMaterial, Emit, M } from '../../core/materials.ts';
import { FacadeStyle } from '../../shared/city-types.ts';
import { CH } from './church-kit.ts';
import { steelDoor } from './door-kit.ts';
import { rec } from './facade.ts';
import { beam, boss, clean, doors, Face, lookFrom, rect, reveal, ringRect, sheet, shift, slab, sweep, TAU } from './kit.ts';
import { letters } from './letters.ts';
import { GL, L } from './mats.ts';
import type { LandmarkDef } from './types.ts';

const OX = 305.9, OZ = -2348.05, W = 7.75, l = 2 * W, TOP = 12.1, IN = 11.2, BACK = 41.7, HOUSE = 17.4, G = 0.15;
const RIB = defineMaterial('lm.caa.rib', { color: [0.42, 0.43, 0.44], rough: 0.6, metal: 0.25 }), SCRIM = defineMaterial('lm.caa.scrim', { color: [0.36, 0.37, 0.38], rough: 0.55, metal: 0.4 }), BLUE = defineMaterial('lm.caa.blue', { color: [0.015, 0.12, 0.42], rough: 0.35, emissive: [0.05, 0.2, 0.9], emit: 0.7, channel: Emit.Night }), PLUM = defineMaterial('lm.caa.strip', { color: [0.3, 0.02, 0.06], rough: 0.4, emissive: [0.6, 0.05, 0.1], emit: 0.6, channel: Emit.Night }), LIT = defineMaterial('lm.caa.letters', { color: [0.93, 0.93, 0.92], rough: 0.4, emissive: [1, 1, 1], emit: 3, channel: Emit.Night });
const POSTER = [[0.56, 0.7, 0.8], [0.42, 0.58, 0.72], [0.74, 0.82, 0.86], [0.88, 0.8, 0.62]].map((color, i) => defineMaterial(`lm.caa.poster.${i}`, { color: color as V3, rough: 0.7, emissive: color as V3, emit: 0.35, channel: Emit.Night })), CASE = defineMaterial('lm.caa.case', { color: [0.3, 0.29, 0.28], rough: 0.3, emissive: [1, 0.9, 0.75], emit: 1.2, channel: Emit.Night });
/** Front edge of the canopy, seen from the street: distance from the north end, distance from the wall. It bends three quarters along. */
const EDGE: V2[] = [[0.15, 0.55], [11.7, 1.75], [l - 0.1, 0.75]];
/** The doors stand back between these two places. */
const R0 = 3.6, R1 = 12.4, RD = -2.2, RH = 3.55;

function canopy(g: Geo, f: Face, hi: boolean): void {
  const v0 = 3.62, vm = 4.02, v1 = 5.12, at = ([u, d]: V2, v: number, o = 0): V3 => f.p(u, v, d + o), wall = (p: V2): V2 => [p[0], 0]; for (let i = 0; i + 1 < EDGE.length; i++) { const a = EDGE[i]!, b = EDGE[i + 1]!; g.use(PLUM); g.quad(at(a, v0, -0.12), at(b, v0, -0.12), at(b, vm, -0.12), at(a, vm, -0.12)); g.use(BLUE); g.quad(at(a, vm), at(b, vm), at(b, v1), at(a, v1)); g.use(L.panelGrey); g.quad(at(a, v1), at(b, v1), at(wall(b), v1), at(wall(a), v1)); g.use(L.frameDark); g.quad(at(wall(a), v0), at(wall(b), v0), at(b, v0), at(a, v0)); g.quad(at(a, vm, -0.13), at(b, vm, -0.13), at(b, vm), at(a, vm)); }
  g.use(BLUE); for (const [p, s] of [[EDGE[0]!, 1], [EDGE[2]!, -1]] as const) { const q = [at(wall(p), v0), at(p, v0), at(p, v1), at(wall(p), v1)]; if (s > 0) g.quad(q[0]!, q[1]!, q[2]!, q[3]!); else g.quad(q[1]!, q[0]!, q[3]!, q[2]!); } if (!hi) return;
  const w = (i: number): Face => { const a = at(EDGE[i]!, 0), b = at(EDGE[i + 1]!, 0); return Face.from(a[0], a[2], b[0], b[2]); }, one = w(0), two = w(1);
  g.use(L.alu); for (const q of [one, two]) for (const v of [vm, v1 - 0.05]) slab(g, q, 0, v, q.len, v + 0.05, 0, 0.03, 'lr');
  const name = (q: Face, u: number, h: number): void => { const o = (r: number): V2[] => Array.from({ length: 28 }, (_, i): V2 => [u + Math.cos((i / 28) * TAU) * r * 1.62, 4.57 + Math.sin((i / 28) * TAU) * r]); g.use(LIT); boss(g, q, o(h), 0, 0.05); letters(g, q, 'black', 'CAA', u, 4.57 - h * 0.34, h * 0.7, { center: true, d: 0.06, face: BLUE, tol: 0.02 }); }; name(one, 6.05, 0.4); letters(g, one, 'sans', 'Theatre', 6.95, 4.36, 0.44, { depth: 0.04, face: LIT, side: LIT, tol: 0.02 }); name(two, 1.0, 0.3); letters(g, two, 'sans', 'Theatre', 1.65, 4.41, 0.33, { depth: 0.04, face: LIT, side: LIT, tol: 0.02 });
  letters(g, one.sub(0, one.len, 0, -0.12), 'sans', 'mirvish.com', 8.3, 3.73, 0.19, { d: 0.012, face: LIT, tol: 0.03 });
  g.use(M.lampWarm); for (let i = 0; i < 9; i++) { const u = 1.2 + i * 1.35, p = f.p(u, v0 - 0.01, 0.35 + (u < 11.7 ? u * 0.05 : 0.3)); g.disc(p, [0, -1, 0], 0.08, 8); }
  // floodlights on bent arms, turned back at the poster
  g.use(L.frameDark); for (let i = 0; i < 6; i++) { const u = 1.9 + i * 2.35, d = u < 11.7 ? 0.5 + u * 0.09 : 1.3; g.tube([f.p(u, v1, d - 0.25), f.p(u, v1 + 0.5, d), f.p(u, v1 + 0.62, d + 0.35)], 0.025, 5); const p = f.p(u, v1 + 0.62, d + 0.35); g.box(p[0], p[1], p[2], 0.16, 0.18, 0.42); }
}
function front(g: Geo, hi: boolean): void {
  const f = Face.from(0, -W, 0, W), hole = rect(R0, 0, R1, RH); g.use(CH.buff); sheet(g, f, rect(0, 0, l, TOP), [hole]); reveal(g, f, hole, 0, RD, true); g.use(M.concrete); g.quad(f.p(R0, G + 0.01, 0), f.p(R1, G + 0.01, 0), f.p(R1, G + 0.01, RD), f.p(R0, G + 0.01, RD)); const in0 = f.sub(R0, R1, G, RD), w = R1 - R0; g.use(L.panelGrey); sheet(g, in0, rect(0, 0, w, RH - G)); g.use(L.panelWhite); g.quad(f.p(R0, RH, RD), f.p(R1, RH, RD), f.p(R1, RH, 0), f.p(R0, RH, 0)); // recess with four doors between two poster cases
  g.use(GL.lobby); sheet(g, in0, rect(2.5, 0, 6.3, 2.9), [], 0.03); if (hi) { doors(g, in0.sub(0, w, 0, 0.04), 2.5, 6.3, 2.9, 4, { frame: L.alu, glass: GL.lobby, pull: L.brass, transom: 0.6 }); g.use(L.frameDark); for (const u of [0.5, 6.9]) { slab(g, in0, u, 0.75, u + 1.45, 2.75, 0, 0.09); g.use(CASE); sheet(g, in0, rect(u + 0.08, 0.83, u + 1.37, 2.67), [], 0.1); g.use(L.frameDark); } }
  // piers of white tiles beside the recess, a steel door in the northern one
  g.use(L.panelWhite); for (const [a, b] of [[0.12, R0 - 0.02], [R1 + 0.02, l - 0.12]] as const) slab(g, f, a, 0.9, b, RH - 0.05, 0, 0.05); g.use(L.graniteDark); for (const [a, b] of [[0.12, R0 - 0.02], [R1 + 0.02, l - 0.12]] as const) slab(g, f, a, 0, b, 0.9, 0, 0.07); if (!hi) return; steelDoor(g, f.sub(0, l, 0, 0.09), 0.5, 1.55, G, 2.35, { leaf: L.panelGrey }); for (const [a, b] of [[1.95, 3.25], [R1 + 0.7, R1 + 2.3]] as const) { g.use(L.frameDark); slab(g, f, a, 1.05, b, 2.85, 0.05, 0.14); g.use(CASE); sheet(g, f, rect(a + 0.07, 1.12, b - 0.07, 2.78), [], 0.15); }
}
/** The screen before the old front, its frame, and the poster. */
function screen(g: Geo, hi: boolean): void {
  const f = Face.from(0, -W, 0, W), a = 0.35, b = l - 0.35, v0 = 5.35, v1 = 11.75; g.use(CH.stone); slab(g, f, 0, TOP - 0.02, l, TOP + 0.28, -0.4, 0.18); g.use(SCRIM); slab(g, f, a, v0, b, v1, 0.34, 0.4); g.use(L.frameDark); slab(g, f, a, v0, b, v1, 0, 0.3); if (hi) { g.use(L.alu); for (let i = 0; i <= 8; i++) { const u = a + ((b - a) * i) / 8; slab(g, f, u - 0.02, v0, u + 0.02, v1, 0.4, 0.42, 'tb'); } for (let i = 0; i <= 4; i++) { const v = v0 + ((v1 - v0) * i) / 4; slab(g, f, a, v - 0.02, b, v + 0.02, 0.4, 0.42, 'lr'); } }
  const p0 = 1.15, p1 = l - 1.15, q0 = 6.15, q1 = 11.45, d = 0.5; g.use(L.frameDark); slab(g, f, p0 - 0.08, q0 - 0.08, p1 + 0.08, q1 + 0.08, 0.42, d); g.use(POSTER[0]!); sheet(g, f, rect(p0, q0, p1, q1), [], d + 0.02); if (!hi) return; g.use(POSTER[1]!); sheet(g, f, [[p0, q0], [p1, q0], [p1, q0 + 2.6], [p1 - 3.4, q0 + 1.5], [p1 - 7, q0 + 2.2], [p0 + 3, q0 + 1.1], [p0, q0 + 1.7]], [], d + 0.04); g.use(POSTER[2]!); sheet(g, f, [[p0, q0], [p1, q0], [p1, q0 + 1], [p1 - 5, q0 + 0.6], [p0 + 4, q0 + 0.9], [p0, q0 + 0.4]], [], d + 0.06); g.use(POSTER[3]!); sheet(g, f, Array.from({ length: 28 }, (_, i): V2 => [p0 + 3.4 + Math.cos((i / 28) * TAU) * 0.95, q0 + 3.75 + Math.sin((i / 28) * TAU) * 0.95]), [], d + 0.04);
}
/** The new house: a box of ribbed metal, with plant on its roof. */
function house(g: Geo, hi: boolean): void {
  g.use(CH.buff); for (const f of [Face.from(0, W, IN, W), Face.from(IN, -W, 0, -W)]) sheet(g, f, rect(0, 0, IN, TOP)); g.use(M.concrete); g.cap(ringRect(0, -W, IN, W), TOP - 0.05); const r = ringRect(IN, -W, BACK, W); g.use(RIB); g.extrude(r, 0, HOUSE, { bottom: false, topMat: M.concrete }); g.use(L.panelGrey); sweep(g, r, true, [[0, HOUSE - 0.2], [0.12, HOUSE - 0.2], [0.12, HOUSE + 0.35], [-0.25, HOUSE + 0.35], [-0.25, HOUSE]]);
  if (hi) { g.use(L.panelGrey); for (const [i, f] of Face.ring(r).entries()) { const n = Math.round(f.len / 0.75), lo = i === 0 ? TOP : i === 1 ? 7 : 0; for (let k = 0; k <= n; k++) { const u = Math.min(f.len - 0.05, Math.max(0.05, (f.len * k) / n)); slab(g, f, u - 0.05, lo, u + 0.05, HOUSE - 0.2, 0, 0.07, 'tb'); } for (const v of [12.6, 15]) slab(g, f, 0, v, f.len, v + 0.06, 0, 0.09, 'lr'); } }
  g.use(L.panelGrey); g.box(19, HOUSE + 1.1, -2, 7, 2.2, 5, 'y'); g.box(31, HOUSE + 0.8, 2.5, 5, 1.6, 4, 'y'); if (hi) { g.use(L.frameDark); beam(g, [16, HOUSE + 0.4, 3], [28, HOUSE + 0.4, 3], 0.5, 0.5); }
}
function build(hi: boolean): Geo { const g = new Geo(); front(g, hi); screen(g, hi); canopy(g, Face.from(0, -W, 0, W), hi); house(g, hi); return clean(g); }

export const caaTheatre: LandmarkDef = {
  id: 'caa-theatre', name: 'CAA Theatre', blurb: 'A cinema of 1919, long the New Yorker, then the Panasonic Theatre. In 2005 a new house was built behind the old front, which today hides behind a metal screen.', x: OX, z: OZ, yaw: 0,
  clear: [ringRect(305.5, -2355.95, 349.1, -2332.7)], view: lookFrom(289, -2341, 306, -2348),
  build() {
    // number 649 next door is one outline with the theatre in the survey, so it comes back here: three storeys of buff brick and a long low wing
    const next = rec([305.72, -2340.18, 305.67, -2333.8, 316.49, -2333.55, 348.96, -2332.82, 349.01, -2340.15], 0, 12, FacadeStyle.BrickVictorian, { osm: 'w122082975', wall: [176, 161, 137], glass: [80, 92, 94], trim: [89, 84, 79], floorH: 3.6, groundH: 4.6, bayW: 2.1, use: 3, seed: 6490, frontage: [0] });
    return { geo: build(true), far: build(false), buildings: [next], lights: [{ pos: [-1.2, 3.4, -1], color: [1, 0.88, 0.7], intensity: 60, range: 12, dir: [0, -1, 0], cone: 1.4 }, { pos: [-2.4, 5.7, 0], color: [1, 0.95, 0.88], intensity: 70, range: 11, dir: [0.7, 0.7, 0], cone: 1.3 }], solid: [ringRect(-RD, -W, BACK, W), ringRect(0, -W, -RD, -W + R0), ringRect(0, -W + R1, -RD, W)].map((r) => shift(r, OX, OZ)) };
  },
};
