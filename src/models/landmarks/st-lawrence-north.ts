/**
 * St. Lawrence Market North, opened 2025 (Rogers Stirk Harbour + Partners with Adamson): two long glass bars under planted barrel roofs with a glazed
 * street between them that opens the view from Front Street to the cupola of St. Lawrence Hall. The bars stand on oval concrete columns over the open
 * market floor; pleated orange screens keep the sun off their sides. Plan and heights from the city model, faces from photographs. The market floor is
 * the city's own record (grounds.ts), the curtain walls go to the facade shader. Model axes: x along Front Street, z towards the lake.
 */
import { Geo, type V2, type V3 } from '../../core/geo.ts';
import { defineMaterial, Emit } from '../../core/materials.ts';
import { FacadeStyle, rec } from './facade.ts';
import { NORTH as K } from './grounds.ts';
import { Face, beam, clean, lerp, lookFrom, rect, ringRect, sheet, slab, worldRing } from './kit.ts';
import { letters, lettersWidth } from './letters.ts';
import { GL, L, M } from './mats.ts';
import type { LandmarkDef, PropLight } from './types.ts';

const m = (n: string, color: V3, rough: number, o: object = {}) => defineMaterial(`lm.sn.${n}`, { color, rough, ...o });
const ORANGE = m('orange', [0.76, 0.36, 0.11], 0.5, { coat: 0.15 }), SHADE = m('orange.dark', [0.68, 0.3, 0.09], 0.6), BLACK = m('louvre', [0.075, 0.082, 0.088], 0.5, { metal: 0.3 }), STEEL = m('steel', [0.8, 0.81, 0.8], 0.45), SOFFIT = m('soffit', [0.72, 0.7, 0.66], 0.7), POST = m('concrete', [0.6, 0.585, 0.55], 0.85, { tex: 'concrete_wall' });
const PLANTS = m('sedum', [0.4, 0.44, 0.28], 0.95, { tex: 'grass' }), EDGE = m('roof.edge', [0.62, 0.64, 0.64], 0.45, { metal: 0.4 }), GLASS = m('glass.roof', [0.12, 0.16, 0.18], 0.08, { glass: true, noSnow: true, emissive: [1, 0.88, 0.68], emit: 0.55, channel: Emit.Interior }), LAMP = m('lamp', [0.6, 0.6, 0.57], 0.4, { emissive: [1, 0.88, 0.68], emit: 7, channel: Emit.Night, noSnow: true });

/** Half width of the upper floors, of the glazed street; ends of the bars and of the street; underside and top of the walls. */
const { hx: HX, cx: CX, zn: ZN, zs: ZS, cn: CN, cs: CS } = K, Y0 = 5.77, Y1 = 20.62, FL = (Y1 - Y0) / 4, SCREEN = 16.7;
/** Barrel roof of the western bar: circle through both edges; the eastern one is its mirror image. */
const RX = -12.28, RY = 12.385, R = 12.2, T0 = -0.8295, T1 = 0.6832, RN = -31.65, RS = 35.89, TH = 0.7;
const columns: V2[] = [...[-1, 1].flatMap((s) => [-30.9, -21.9, -12.9, -3.85, 5.15, 14.15, 23.2, 32.2].map((z): V2 => [s * 20.12, z])), [-5.5, 32.2], [5.5, 32.2], [-5.5, -30.9], [5.5, -30.9]];

/** Strip of a barrel between two angles; `s` = −1 west, 1 east (mirrored), `under` turns it over. */
function barrel(g: Geo, side: number, r: number, a0: number, a1: number, n: number, z0: number, z1: number, under = false): void {
  const s = -side; for (let i = 0; i <= n; i++) { const t = lerp(a0, a1, i / n), x = s * (RX + r * Math.sin(t)), y = RY + r * Math.cos(t), k = under ? -1 : 1, nr: V3 = [s * Math.sin(t) * k, Math.cos(t) * k, 0], a = g.v([x, y, z0], nr, z0, r * t); g.v([x, y, z1], nr, z1, r * t); if (i) { if (under === s > 0) g.tri(a - 2, a, a + 1).tri(a - 2, a + 1, a - 1); else g.tri(a - 2, a + 1, a).tri(a - 2, a - 1, a + 1); } }
}
/** Outline of the wall under a barrel on a gable face: `uc` its axis on that face, `flip` −1 where the outer edge lies on the right. */
const under = (uc: number, r: number, n: number, flip: number): V2[] => { const p: V2[] = []; for (let i = 0; i <= n; i++) { const t = lerp(-0.765, T1 - 0.02, i / n); p.push([uc + flip * r * Math.sin(t), RY + r * Math.cos(t)]); } if (flip < 0) p.reverse(); return [[p[0]![0], Y1 - 0.02], [p[n]![0], Y1 - 0.02], ...p.reverse()]; };

function bar(g: Geo, s: number, hi: boolean): void {
  const n = hi ? 16 : 5; // planted roof between metal edges, white underside where it stands out
  g.use(PLANTS); barrel(g, s, R, T0 + 0.09, T1 - 0.09, n, RN + 0.8, RS - 0.8); g.use(EDGE); barrel(g, s, R + 0.03, T0, T0 + 0.09, 1, RN, RS); barrel(g, s, R + 0.03, T1 - 0.09, T1, 1, RN, RS); barrel(g, s, R + 0.03, T0 + 0.09, T1 - 0.09, n, RN, RN + 0.8); barrel(g, s, R + 0.03, T0 + 0.09, T1 - 0.09, n, RS - 0.8, RS); g.use(SOFFIT); barrel(g, s, R - TH, T0, T1, n, ZS, RS, true);
  const P = (r: number, t: number, z: number): V3 => [-s * (RX + r * Math.sin(t)), RY + r * Math.cos(t), z]; g.use(STEEL); for (const [z, d] of [[RS, 1], [RN, -1]] as const) for (let i = 0; i < n; i++) { const a = lerp(T0, T1, i / n), b = lerp(T0, T1, (i + 1) / n), q: [V3, V3, V3, V3] = [P(R - TH, a, z), P(R - TH, b, z), P(R + 0.03, b, z), P(R + 0.03, a, z)]; if (s * d < 0) g.quad(...q); else g.quad(q[1], q[0], q[3], q[2]); }
  for (const [t, d] of [[T0, -1], [T1, 1]] as const) { const q: [V3, V3, V3, V3] = [P(R - TH, t, RS), P(R - TH, t, RN), P(R + 0.03, t, RN), P(R + 0.03, t, RS)]; if (s * d < 0) g.quad(...q); else g.quad(q[1], q[0], q[3], q[2]); }
  // gables: glass towards Front Street, dark metal towards the Hall
  const south = Face.from(-HX, ZS, HX, ZS), north = Face.from(HX, ZN, -HX, ZN);  g.use(GLASS); sheet(g, south, under(HX - s * RX, R - TH - 0.02, hi ? 12 : 4, -s), [], -0.1); g.use(BLACK); sheet(g, north, under(HX + s * RX, R - TH + 0.3, hi ? 12 : 4, s), [], 0.02);
  const x0 = s < 0 ? -HX : CX, x1 = s < 0 ? -CX : HX, w = x1 - x0; g.use(BLACK); const nb = Face.from(x1, ZN, x0, ZN); slab(g, nb, 0, Y0, w, Y1, 0, 0.12, 'b'); if (hi) for (let i = 1; i < 40; i++) { const v = lerp(Y0, Y1, i / 40); g.quad(nb.p(0.2, v, 0.2), nb.p(w - 0.2, v, 0.2), nb.p(w - 0.2, v + 0.2, 0.13), nb.p(0.2, v + 0.2, 0.13)); }
  // Front Street: white steel frame with sun blades in front of the glass, floor by floor
  const sf = Face.from(x0, ZS, x1, ZS); g.use(STEEL); for (const u of [0.1, w - 0.1]) slab(g, sf, u - 0.18, Y0, u + 0.18, Y1, 0, 0.35, 'b'); for (let k = 0; k <= 4; k++) slab(g, sf, 0, Y0 + k * FL - 0.16, w, Y0 + k * FL + 0.16, 0, k ? 0.35 : 0.3, 'lr');
  if (hi) { const c = 10; for (let i = 1; i < c; i++) { const u = (i / c) * w, x = lerp(x0, x1, i / c) + s * RX, t = Math.asin(Math.max(-1, Math.min(1, x / (R - TH)))); slab(g, sf, u - 0.04, Y0, u + 0.04, RY + (R - TH) * Math.cos(t) - 0.05, 0.02, 0.24, 'tb'); } for (let k = 0; k < 4; k++) for (const j of [0.62, 0.76, 0.9]) { const v = Y0 + (k + j) * FL; g.quad(sf.p(0.3, v, 0.72), sf.p(w - 0.3, v, 0.72), sf.p(w - 0.3, v + 0.1, 0.3), sf.p(0.3, v + 0.1, 0.3)); g.quad(sf.p(w - 0.3, v, 0.72), sf.p(0.3, v, 0.72), sf.p(0.3, v + 0.1, 0.3), sf.p(w - 0.3, v + 0.1, 0.3)); } }
  // long side: pleated screen, a field of flat panels at the north end, a band of windows under the eaves
  const f = s < 0 ? Face.from(-HX, ZN, -HX, ZS) : Face.from(HX, ZS, HX, ZN), at = (z: number) => (s < 0 ? z - ZN : ZS - z), span = (a: number, b: number): [number, number] => (s < 0 ? [at(a), at(b)] : [at(b), at(a)]), flat = -20.2, [p0, p1] = span(flat, ZS - 0.15), [q0, q1] = span(ZN, flat);
  if (hi) { const c = 30, d = (p1 - p0) / c; for (let i = 0; i < c; i++) { const a = p0 + i * d, b = a + d * 0.42, e = a + d; g.use(SHADE); g.quad(f.p(a, Y0 - 0.1, 0.18), f.p(b, Y0 - 0.1, 0.72), f.p(b, SCREEN, 0.72), f.p(a, SCREEN, 0.18)); g.use(ORANGE); g.quad(f.p(b, Y0 - 0.1, 0.72), f.p(e, Y0 - 0.1, 0.18), f.p(e, SCREEN, 0.18), f.p(b, SCREEN, 0.72)); g.face3(f.p(a, SCREEN, 0.18), f.p(b, SCREEN, 0.72), f.p(e, SCREEN, 0.18)); g.face3(f.p(b, Y0 - 0.1, 0.72), f.p(a, Y0 - 0.1, 0.18), f.p(e, Y0 - 0.1, 0.18)); } } else { g.use(ORANGE); g.quad(f.p(p0, Y0 - 0.1, 0.45), f.p(p1, Y0 - 0.1, 0.45), f.p(p1, SCREEN, 0.45), f.p(p0, SCREEN, 0.45)); }
  g.use(BLACK); slab(g, f, q0, Y0, q1, Y1, 0, 0.1, 'b'); g.use(ORANGE); const cols = 3, rows = 4, cw = (q1 - q0) / cols, ch = (SCREEN - Y0) / rows; if (hi) for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) slab(g, f, q0 + i * cw + 0.05, Y0 + j * ch + 0.05, q0 + (i + 1) * cw - 0.05, Y0 + (j + 1) * ch - 0.05, 0.1, 0.24); else g.quad(f.p(q0, Y0, 0.12), f.p(q1, Y0, 0.12), f.p(q1, SCREEN, 0.12), f.p(q0, SCREEN, 0.12));
  const post = at(flat); slab(g, f, post - 0.25, SCREEN, post + 0.25, Y1 - 0.1, 0, 0.3, 'b'); g.use(BLACK); slab(g, f, p0, SCREEN - 0.04, p1, SCREEN + 0.12, 0, 0.2, 'lr'); if (hi) for (let i = 1; i < 30; i++) { const u = lerp(p0, p1, i / 30); slab(g, f, u - 0.045, SCREEN + 0.1, u + 0.045, Y1 - 0.3, 0, 0.12, 'tb'); }
  // skylights: pairs of glass drums on the crown
  if (hi) for (const z of [-13.2, -3.6, 5.8, 15.2]) for (const o of [-1.7, 1.7]) { const x = o - s * RX, y = RY + Math.sqrt(R * R - o * o) - 0.12; g.use(STEEL); g.lathe(x, z, [[1.12, y], [1.12, y + 0.4], [1, y + 0.42]], 12); g.use(GLASS); g.lathe(x, z, [[1, y + 0.42], [1, y + 1.15], [0, y + 1.42]], 12); }
}

/** Glazed street between the bars, its roof, the link to the Hall, the name over the entrance. */
function middle(g: Geo, hi: boolean): void {
  const e = 3.9, y1 = 21.67, y2 = 22.37, y3 = 23.17, w = 2 * CX; g.use(EDGE); g.cap(ringRect(-CX, CN, CX, CS), y1); g.use(GLASS); g.quad([-e, y2, CN], [-e, y2, CS], [0, y3, CS], [0, y3, CN]); g.quad([e, y2, CS], [e, y2, CN], [0, y3, CN], [0, y3, CS]);
  for (const s of [-1, 1]) { const f = s < 0 ? Face.from(-e, CN, -e, CS) : Face.from(e, CS, e, CN); g.use(GLASS); g.quad(f.p(0, y1), f.p(f.len, y1), f.p(f.len, y2), f.p(0, y2)); if (hi) { g.use(STEEL); for (let i = 0; i <= 26; i++) { const z = lerp(CN + 0.05, CS - 0.05, i / 26); beam(g, [s * (e + 0.02), y2 + 0.02, z], [0, y3 + 0.02, z], 0.09, 0.1, [0, 1, 0], false); slab(g, f, (i / 26) * (f.len - 0.1), y1, (i / 26) * (f.len - 0.1) + 0.1, y2, 0, 0.06, 'tb'); } slab(g, f, 0, y2 - 0.08, f.len, y2 + 0.06, 0, 0.1); } }
  for (const [f, k] of [[Face.from(-CX, CS, CX, CS), 1], [Face.from(CX, CN, -CX, CN), 0]] as const) { g.use(GLASS); sheet(g, f, [[CX - e, y1], [CX + e, y1], [CX + e, y2], [CX, y3], [CX - e, y2]], [], 0); g.use(STEEL); for (const s of [-1, 1]) beam(g, f.p(CX + s * e, y2, 0.05), f.p(CX, y3, 0.05), 0.14, 0.16, [0, 1, 0], false); if (!k) continue; slab(g, f, 0, y1 - 0.3, w, y1, 0, 0.3, 'lr'); if (!hi) continue; for (let i = 1; i < 6; i++) slab(g, f, (i / 6) * w - 0.05, Y0, (i / 6) * w + 0.05, y1 - 0.3, 0, 0.22, 'tb'); for (let i = 0; i < 5; i++) slab(g, f, 0, Y0 + i * 3.71 - 0.1, w, Y0 + i * 3.71 + 0.1, 0, 0.26, 'lr'); }
  // over the entrance: thin steel canopy with the name
  const c = Face.from(-CX, ZS - 3.4, CX, ZS - 3.4, 0); g.use(STEEL); g.box(0, 4.92, ZS - 5, w, 0.24, 3.3); if (hi) { g.use(SOFFIT); for (let i = 0; i < 9; i++) g.box(0, 4.77, ZS - 6.4 + i * 0.36, w - 0.3, 0.06, 0.1, 'Y'); for (const s of [-1, 1]) beam(g, [s * 3.6, 5.04, ZS - 3.6], [s * 3.6, 8.4, CS + 0.2], 0.07, 0.07, [0, 0, 1], false); const t = 'ST. LAWRENCE MARKET NORTH', h = 0.42, sx = Math.min(1, (w - 1) / lettersWidth('sans', t, h, 0.04)); g.use(STEEL); letters(g, c, 'sans', t, CX - (lettersWidth('sans', t, h, 0.04) * sx) / 2, 5.1, h, { depth: 0.08, d: -0.1, track: 0.04, sx, face: L.letterWhite, side: STEEL }); }
  // glass bridge to St. Lawrence Hall
  const z0 = K.link, l = 1.62; g.use(EDGE); g.box(0, 9.2, (z0 + CN) / 2, 2 * l + 0.2, 0.2, CN - z0); g.box(0, 5.87, (z0 + CN) / 2, 2 * l + 0.2, 0.24, CN - z0); g.use(GL.cool); g.quad([-l, 5.98, z0], [-l, 5.98, CN], [-l, 9.1, CN], [-l, 9.1, z0]); g.quad([l, 5.98, CN], [l, 5.98, z0], [l, 9.1, z0], [l, 9.1, CN]);
}

/** Concrete: oval columns with spreading heads under an edge beam round the upper floors. */
function legs(g: Geo, hi: boolean): void {
  g.use(POST); const N = hi ? 12 : 6, oval = (x: number, z: number, a: number, b: number, y: number): V3[] => Array.from({ length: N }, (_, i) => { const t = (i / N) * Math.PI * 2; return [x + Math.cos(t) * a, y, z - Math.sin(t) * b] as V3; });
  for (const [x, z] of columns) g.loft([oval(x, z, 0.56, 0.36, 0.1), oval(x, z, 0.52, 0.33, 3.9), oval(x, z, 0.62, 0.42, 4.6), oval(x, z, 0.92, 0.72, 5.32)], { closed: true });
  for (const s of [-1, 1]) g.box(s * 20.12, 5.55, (ZN + ZS) / 2, 1.44, 0.46, ZS - ZN); for (const z of [ZS - 0.72, ZN + 0.72]) for (const s of [-1, 1]) g.box((s * (20.12 + 4.8)) / 2, 5.55, z, 20.12 - 4.8 - 1.4, 0.46, 1.44, 'xX');
  if (!hi) return; g.use(LAMP); for (const s of [-1, 1]) for (let i = 0; i < 7; i++) g.box(s * 19.05, 5.72, -26.4 + i * 9.02, 0.16, 0.06, 1.5, 'Y'); for (const s of [-1, 1]) for (const x of [9, 16]) g.box(s * x, 5.72, 31, 1.5, 0.06, 0.16, 'Y');
}

function build(hi: boolean): Geo { const g = new Geo(); for (const s of [-1, 1]) bar(g, s, hi); middle(g, hi); legs(g, hi); return clean(g); }

const W = worldRing(K.ox, K.oz, K.yaw), curtain = (r: number[], y1: number, seed: number) => rec(W(r), Y0, y1, FacadeStyle.GlassCurtain, { wall: [58, 62, 66], glass: [104, 126, 134], trim: [40, 43, 46], floorH: FL, bayW: 1.6, use: 1, seed });
const lamp = (x: number, z: number): PropLight => ({ pos: [x, 5.5, z], color: [1, 0.86, 0.66], intensity: 13, range: 9, dir: [0, -1, 0], cone: 0.2 });
export const stLawrenceNorth: LandmarkDef = {
  id: 'st-lawrence-market-north', name: 'St. Lawrence Market North', blurb: 'The fifth market on this corner since 1803 opened in 2025. Farmers sell on the ground floor every Saturday, courtrooms sit above, and the glass street in the middle frames the cupola of St. Lawrence Hall.',
  x: K.ox, z: K.oz, yaw: K.yaw, clear: [], view: lookFrom(762, -14, 784, -60),
  build: () => ({ geo: build(true), far: build(false), buildings: [curtain(ringRect(-HX, ZN, -CX, ZS), Y1, 4711), curtain(ringRect(CX, ZN, HX, ZS), Y1, 4712), curtain(ringRect(-CX, CN, CX, CS), 21.67, 4713)],
    lights: [...[-1, 1].flatMap((s) => [-22, -4, 14].map((z) => lamp(s * 19.4, z))), lamp(-12, 31), lamp(12, 31), lamp(0, 28.6)], solid: columns.map(([x, z]) => W(ringRect(x - 0.6, z - 0.4, x + 0.6, z + 0.4))) }),
};
