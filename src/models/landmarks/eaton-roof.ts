/**
 * The Eaton Centre above the street fronts: glass vault of the galleria from Trinity Way to Queen Street, garage with its louvres and the round ramp,
 * parking on the roof, and the office tower at 250 Yonge Street (1991): dark mirror glass in a white grid, a white banded drum at its corner, all of it
 * standing on round columns over the shops. The fronts themselves are in eaton-yonge.ts.
 */
import { Geo, type V3 } from '../../core/geo.ts';
import { defineMaterial, Emit } from '../../core/materials.ts';
import type { RGB } from '../../shared/city-types.ts';
import { FacadeStyle, rec, type BuildingRec } from './facade.ts';
import { Face, beam, clean, lerp, lookFrom, rail, rect, ringCircle, sheet, slab, sweep } from './kit.ts';
import { L, M } from './mats.ts';
import { CASE, INK, name, paint } from './signage.ts';
import { Drum } from './letters.ts';
import type { LandmarkDef } from './types.ts';
import { BODY, Q, Y } from './yonge-plan.ts';

const OX = 262, OZ = -690, W = (r: readonly number[]): number[] => r.map((v, i) => (i % 2 ? v - OZ : v - OX)), face = (ax: number, az: number, bx: number, bz: number): Face => Face.from(ax - OX, az - OZ, bx - OX, bz - OZ), P = (x: number, y: number, z: number): V3 => [x - OX, y, z - OZ];
const VAULT = defineMaterial('lm.er.vault', { color: [0.2, 0.33, 0.36], rough: 0.09, glass: true, emissive: [1, 0.88, 0.7], emit: 0.55, channel: Emit.Interior }), CROWN = defineMaterial('lm.er.crown', { color: [0.42, 0.5, 0.54], rough: 0.2, glass: true, emissive: [1, 0.9, 0.74], emit: 0.7, channel: Emit.Interior }), SKY = defineMaterial('lm.er.skylight', { color: [0.12, 0.2, 0.21], rough: 0.08, glass: true, emissive: [1, 0.88, 0.7], emit: 0.4, channel: Emit.Interior });
const DECK = defineMaterial('lm.er.deck', { color: [0.3, 0.295, 0.285], rough: 0.92, tex: 'concrete' }), DARK = paint('er.dark', [0.045, 0.048, 0.052], 0.9), SLOT = paint('er.slot', [0.5, 0.51, 0.51], 0.6), LINE = paint('er.line', [0.78, 0.78, 0.74], 0.8);
/** Deck on the roof, axis and half width of the vault, its spring and rise. */
const ROOF = 24.8, FOOT = 16.4, V = { x: 244.4, half: 8.9, y: 21.6, rise: 6.9, z0: -816.6, z1: -557.1 } as const, C = { x: 283.5, z: -797.2, r: 8.8 } as const, RAMP = { x: 279.2, z: -716, r: 13.3 } as const, WING = 285.5, NORTH = -729.5;

/** Barrel of glass between white ribs and purlins, a paler band along the crown, a curved ladder for the window cleaners. */
function galleria(g: Geo, hi: boolean): void {
  const n = hi ? 12 : 6, end = 1.17, at = (k: number, up = 0): [number, number] => { const a = lerp(-end, end, k); return [V.x + Math.sin(a) * (V.half + up), V.y + Math.cos(a) * (V.rise + up)]; }, S = (k: number, z: number, up = 0): V3 => { const [x, y] = at(k, up); return P(x, y, z); }, L0 = V.z1 - V.z0, bays = hi ? 31 : 8;
  for (let i = 0; i < n; i++) { const a = i / n, b = (i + 1) / n; g.use(hi && (i === n / 2 - 1 || i === n / 2) ? CROWN : VAULT); for (let k = 0; k < (hi ? 8 : 2); k++) { const z = V.z0 + (L0 * k) / (hi ? 8 : 2), y = V.z0 + (L0 * (k + 1)) / (hi ? 8 : 2); g.quad(S(a, y), S(b, y), S(b, z), S(a, z)); } }
  g.use(L.steelWhite); const strip = (z: number, w: number, up: number): void => { for (let i = 0; i < n; i++) { const a = i / n, b = (i + 1) / n; g.quad(S(a, z + w, up), S(b, z + w, up), S(b, z - w, up), S(a, z - w, up)); } };
  for (let k = 0; k <= bays; k++) { const z = V.z0 + (L0 * k) / bays; strip(z, hi ? 0.17 : 0.3, 0.07); if (hi && k < bays) for (const q of [1 / 3, 2 / 3]) strip(z + (L0 * q) / bays, 0.045, 0.035); }
  if (hi) for (let i = 1; i < n; i++) { const [x, y] = at(i / n, 0.04), [p, q] = at(i / n + 0.004, 0.04), l = Math.hypot(p - x, q - y), ux = ((p - x) / l) * 0.05, uy = ((q - y) / l) * 0.05; for (let k = 0; k < 8; k++) { const z = V.z0 + (L0 * k) / 8, z2 = V.z0 + (L0 * (k + 1)) / 8; g.quad(P(x - ux, y - uy, z2), P(x + ux, y + uy, z2), P(x + ux, y + uy, z), P(x - ux, y - uy, z)); } }
  // end wall over Queen Street, kerbs along the deck
  const f = face(V.x - V.half, V.z1, V.x + V.half, V.z1), head = Array.from({ length: n + 1 }, (_, i): [number, number] => { const [x, y] = at(1 - i / n); return [x - V.x + V.half, y]; }); g.use(VAULT); sheet(g, f, [[head[n]![0], FOOT], [head[0]![0], FOOT], ...head], []); g.use(L.steelWhite); for (let i = 0; i < n; i++) { const a = head[i]!, b = head[i + 1]!; beam(g, f.p(a[0], a[1], 0.05), f.p(b[0], b[1], 0.05), 0.24, 0.24, [f.nx, 0, f.nz], false); } if (hi) for (let i = 1; i < 7; i++) { const u = V.half * 2 * (i / 7), y = V.y + V.rise * Math.sqrt(1 - ((u - V.half) / V.half) ** 2); slab(g, f, u - 0.05, FOOT, u + 0.05, y, 0, 0.12, 'tb'); } if (hi) for (const v of [18.6, 20.8, 23]) slab(g, f, 0.7, v - 0.05, 2 * V.half - 0.7, v + 0.05, 0, 0.1, 'lr');
  g.use(L.panelWhite); for (const s of [-1, 1]) g.box(V.x + s * 8.25 - OX, ROOF + 0.3, (V.z0 + V.z1) / 2 - OZ, 0.35, 0.6, L0, 'y'); if (hi) { g.use(L.panelGrey); for (const dz of [-0.35, 0.35]) for (let i = 0; i < n; i++) beam(g, S(i / n, -735 + dz, 0.5), S((i + 1) / n, -735 + dz, 0.5), 0.08, 0.16, [0, 1, 0], false); for (let i = 0; i <= 24; i++) beam(g, S(i / 24, -735.35, 0.5), S(i / 24, -734.65, 0.5), 0.05, 0.05, [0, 1, 0], false); }
}
/** Louvred garage below the tower, its columns and the white beam that carries the glass. */
function garage(g: Geo, hi: boolean): void {
  const f = face(WING, NORTH, WING, -791), len = f.len; g.use(DARK); sheet(g, f, rect(0, 10.3, len, 23.4), [], 0.03);
  for (let k = 0; k < 5; k++) { const v = 10.5 + k * 2.6; g.use(L.panelWhite); slab(g, f, 0, v, len, v + 1.55, 0.03, 0.22); if (hi) { g.use(SLOT); for (let i = 1; i < 6; i++) g.quad(f.p(0, v + i * 0.26, 0.224), f.p(len, v + i * 0.26, 0.224), f.p(len, v + i * 0.26 + 0.07, 0.224), f.p(0, v + i * 0.26 + 0.07, 0.224)); g.use(L.panelWhite); } }
  if (hi) { g.use(L.panelWhite); for (let i = 0; i <= 10; i++) slab(g, f, (len * i) / 10 - 0.12, 10.3, (len * i) / 10 + 0.12, 23.4, 0.03, 0.27, 'tb'); }
  g.use(L.steelWhite); const s = hi ? 16 : 6; for (const z of [-732.6, -745, -757.5, -770, -782.5, -792.6]) { const base = z > -764.9 ? (z > -752.2 ? 10.4 : 8.4) : 10.7; g.cylinder(P(290.7, base, z), P(290.7, 22.2, z), 0.6, 0.6, s, false); if (hi) { g.lathe(290.7 - OX, z - OZ, [[0.6, 21.6], [0.78, 21.75], [0.78, 22], [1.15, 22.6], [1.15, 23.3]], 12); g.lathe(290.7 - OX, z - OZ, [[0.85, base], [0.85, base + 0.3], [0.6, base + 0.42]], 12); } }
  // underside and edge of the tower, white copings on its steps
  g.use(L.panelWhite); g.cap(W([WING, C.z, WING, NORTH, 287.4, NORTH, 290.8, -730.8, 292, -734, 292, C.z]), 23.3, false); sweep(g, W([252.7, NORTH, 287.4, NORTH, 290.8, -730.8, 292, -734, 292, -796.6]), false, [[0, 23.3], [0.3, 23.3], [0.3, 24.95], [0, 24.95]], 0, true);
  for (const [r, y] of [[L2, 35.15], [L1, 42.7], [MAIN, 144.1], [PENT, 150.6]] as const) { const w = W(r); sweep(g, w, true, [[0.12, y - 0.15], [0.14, y + 0.55], [-0.35, y + 0.55], [-0.35, y]], 0); }
}
const MAIN = [256.5, -805.7, 249.7, -803.3, 248.6, -790.2, 248.8, -755, 250.2, -752, 253.4, -750.8, 286.4, -750.8, 290.2, -752.2, 292, -755.6, 292, C.z, C.x, C.z, C.x, -805.7], PENT = [253, -790, 253, -766.5, 288, -766.5, 288, -790], L1 = [249, -755.6, 249, -741.7, 287.4, -741.7, 290.8, -743, 292, -746.2, 292, -755.6], L2 = [252.7, -746.2, 252.7, NORTH, 287.4, NORTH, 290.8, -730.8, 292, -734, 292, -746.2];
/** Drum at the corner: glass foot, white ceiling, top with its rail. */
function drum(g: Geo, hi: boolean): void {
  const s = hi ? 28 : 12, x = C.x - OX, z = C.z - OZ; g.use(L.panelWhite); g.disc([x, 12.75, z], [0, -1, 0], C.r + 0.05, s); g.lathe(x, z, [[C.r + 0.02, 12.7], [C.r + 0.14, 12.75], [C.r + 0.14, 13.1], [C.r + 0.02, 13.15]], s); g.lathe(x, z, [[C.r + 0.02, 150.7], [C.r + 0.14, 150.8], [C.r + 0.14, 152.4], [C.r - 0.3, 152.4], [C.r - 0.3, 150.8]], s); g.use(M.concrete); g.disc([x, 150.85, z], [0, 1, 0], C.r - 0.3, s); if (!hi) return;
  g.use(L.steelWhite); for (const a of [-1.1, -0.35, 0.4]) { const c = Math.cos(a) * 6.9, t = Math.sin(a) * 6.9; g.cylinder([x + c, 9.4, z + t], [x + c, 12.7, z + t], 0.28, 0.28, 10, false); }
}
/** Round ramp down from the roof: banded drum of the city's shader below, wall, road and hub on top. */
function ramp(g: Geo, hi: boolean): void {
  const x = RAMP.x - OX, z = RAMP.z - OZ, s = hi ? 40 : 14, ring = (r: number, a0: number, a1: number, n: number): number[] => Array.from({ length: n + 1 }, (_, i) => { const a = lerp(a0, a1, i / n); return [x + Math.cos(a) * r, z + Math.sin(a) * r]; }).flat();
  g.use(L.panelWhite); const o = ring(RAMP.r, 2.2, -2.2, Math.round(s * 0.7)); sweep(g, o, false, [[0, ROOF - 0.05], [0.08, ROOF], [0.08, ROOF + 1.25], [-0.22, ROOF + 1.25], [-0.22, ROOF + 0.05]], 0, true); g.use(DECK); const A = ring(4.3, Math.PI, -Math.PI, s), B = ring(RAMP.r - 0.2, Math.PI, -Math.PI, s); for (let i = 0; i < s; i++) g.quad([A[i * 2]!, ROOF + 0.06, A[i * 2 + 1]!], [B[i * 2]!, ROOF + 0.06, B[i * 2 + 1]!], [B[i * 2 + 2]!, ROOF + 0.06, B[i * 2 + 3]!], [A[i * 2 + 2]!, ROOF + 0.06, A[i * 2 + 3]!]);
  g.use(L.panelWhite); g.lathe(x, z, [[4.3, ROOF], [4.3, ROOF + 3.8], [3.95, ROOF + 3.8], [3.95, ROOF + 0.4]], hi ? 24 : 10); g.use(DARK); g.disc([x, ROOF + 0.5, z], [0, 1, 0], 3.96, 16); if (!hi) return;
  g.use(L.panelGrey); g.box(x - 0.6, ROOF + 2.6, z + 0.4, 3.2, 4.2, 2.4, 'y'); const d = new Drum(x, z, 0, 4.32, -0.2); g.use(INK.red); for (let i = 0; i < 6; i++) g.quad(d.p(-1.9 + i * 0.62, ROOF + 1.35, 0), d.p(-1.9 + (i + 1) * 0.62, ROOF + 1.35, 0), d.p(-1.9 + (i + 1) * 0.62, ROOF + 2.35, 0), d.p(-1.9 + i * 0.62, ROOF + 2.35, 0)); name(g, hi, d, 'sans', 'OUT', 0, ROOF + 1.55, 0.6, INK.white, { d: 0.02, depth: 0.02, center: true });
  for (const r of [8.6]) { const q = ring(r, 1.9, -1.9, 22), pts: V3[] = []; for (let i = 0; i < q.length; i += 2) pts.push([q[i]!, ROOF + 0.06, q[i + 1]!]); rail(g, pts, 0.95, { every: 2.4, r: 0.04, bars: 1, metal: L.steelWhite }); }
}
/** Parking on the roof: parapet to Yonge Street, lamps, painted stalls; glass strips over the hall behind the doors at Trinity Way. */
function deck(g: Geo, hi: boolean): void {
  g.use(L.panelWhite); sweep(g, W([271, -588.9, 288.2, -588.9, 288.2, -701.9]), false, [[0.06, ROOF - 0.6], [0.06, ROOF + 1.15], [-0.2, ROOF + 1.15], [-0.2, ROOF]], 0, true); g.use(DECK); g.quad(P(253.6, ROOF + 0.03, -589.2), P(287.9, ROOF + 0.03, -589.2), P(287.9, ROOF + 0.03, NORTH), P(253.6, ROOF + 0.03, NORTH));
  g.use(L.panelWhite); for (const [x0, x1] of [[260.4, 263], [265, 267.6], [269.6, 272.2]] as const) { g.box((x0 + x1) / 2 - OX, 16.7, -811.4 - OZ, x1 - x0 + 0.4, 0.5, 9.6, 'Yy'); g.use(SKY); g.quad(P(x0, 17, -806.8), P(x1, 17, -806.8), P(x1, 17, -816), P(x0, 17, -816)); g.use(L.panelWhite); g.quad(P(x0 - 0.2, 16.95, -806.6), P(x1 + 0.2, 16.95, -806.6), P(x1 + 0.2, 16.95, -816.2), P(x0 - 0.2, 16.95, -816.2)); }
  if (!hi) return; g.use(LINE); const y = ROOF + 0.035, bar = (x0: number, z0: number, x1: number, z1: number): void => { g.quad(P(x0, y, z1), P(x1, y, z1), P(x1, y, z0), P(x0, y, z0)); };
  for (let z = -594; z > -698; z -= 2.75) { bar(282.6, z - 0.05, 287.6, z + 0.05); if (z < -600) bar(266.2, z - 0.05, 276.2, z + 0.05); bar(255.4, z - 0.05, 260.4, z + 0.05); } bar(271.15, -697.5, 271.25, -600.2);
  g.use(L.steelWhite); for (const [x, z] of [[271.2, -598], [271.2, -622], [271.2, -646], [271.2, -670], [271.2, -694], [257, -720]] as const) { g.cylinder(P(x, ROOF, z), P(x, ROOF + 7.4, z), 0.11, 0.07, 8, false); g.box(x - OX, ROOF + 0.3, z - OZ, 0.5, 0.6, 0.5, 'y'); for (const s of [-1, 1]) { beam(g, P(x, ROOF + 7.3, z), P(x + s * 1.1, ROOF + 7.5, z), 0.06, 0.06, [0, 1, 0], false); g.use(M.lampWhite); g.quad(P(x + s * 1.35 - 0.28, ROOF + 7.42, z - 0.16), P(x + s * 1.35 + 0.28, ROOF + 7.42, z - 0.16), P(x + s * 1.35 + 0.28, ROOF + 7.42, z + 0.16), P(x + s * 1.35 - 0.28, ROOF + 7.42, z + 0.16)); g.use(CASE); g.box(x + s * 1.35 - OX, ROOF + 7.5, z - OZ, 0.62, 0.12, 0.36, 'y'); g.use(L.steelWhite); } }
}

function records(): BuildingRec[] {
  const white: RGB = [212, 212, 208], glass: RGB = [84, 104, 112], o = { wall: white, glass, trim: [170, 172, 170] as RGB, use: 3, tier: 1 as const }, blank = { ...o, wall: [186, 187, 184] as RGB };
  const tower = { wall: [70, 80, 90] as RGB, glass: [78, 92, 106] as RGB, trim: [226, 229, 230] as RGB, floorH: 4, bayW: 1.55, use: 0, tier: 1 as const, skin: { mull: 'wide', gloss: 5, spandrel: 0.5 } as const };
  const low = [...BODY.slice(0, 44), 288.2, Q.corner, 288.2, NORTH, WING, NORTH, WING, Q.way, 273.3, Q.way, 273.3, -816.9];
  return [
    rec(low, 5.2, 16.44, FacadeStyle.ConcreteSlab, { ...o, floorH: 3.75, bayW: 4, seed: 111, skin: { win: [1, 1.3] } }),
    // over it the garage: west of the galleria, under its glass, towards Yonge Street
    rec([234.9, -804, 218.1, -803.9, 218.2, -794.4, 207.2, -794.4, 207.4, -779.4, 204, -779.3, 204.1, -741.4, 207.4, -741.4, 207.6, -730.6, 234.9, -730.7, 235.1, -693.5, 226.6, -693.5, 226.7, -682.2, 211.9, -682.1, 211.8, -675, 228.3, -675.1, 228.3, -662, 204.8, -661.8, 200.2, -657.8, 200.3, -597.7, 195.7, -594.5, 195.9, -568.4, 212, -552.7, 211.3, -551.1, 235.6, -550.37, 235.6, -804], 16.44, ROOF, FacadeStyle.ConcreteSlab, { ...o, floorH: 4.18, bayW: 4, seed: 112, skin: { win: [1, 1.7] } }),
    rec([235.6, -817, 235.6, -550.37, 242.1, -550.17, 242.4, -557.4, 253.4, -557.4, 253.4, -817], 16.44, ROOF, FacadeStyle.Blank, { ...blank, tier: 2, seed: 113 }),
    rec([253.4, -817, 253.4, -571.3, 271, -571.4, 271, -588.8, 288.2, -588.9, 288.2, NORTH, WING, NORTH, WING, Q.way, 259.6, Q.way, 259.7, -817], 16.44, ROOF, FacadeStyle.ConcreteSlab, { ...o, floorH: 4.18, bayW: 4, tier: 2, seed: 114, skin: { win: [1, 1.7] } }),
    rec(ringCircle(RAMP.x, RAMP.z, RAMP.r, 28), 10.4, ROOF - 0.02, FacadeStyle.ConcreteSlab, { ...o, floorH: 3.6, bayW: 3, tier: 2, seed: 115, skin: { win: [1, 1.7] } }),
    rec([Y.in, Q.slateN, Y.in, Q.slate, Y.deep, Q.slate, Y.deep, Q.slateN], 7.5, 10.4, FacadeStyle.Blank, { ...blank, wall: [74, 80, 88], tier: 2, seed: 116 }), rec([Y.in, Q.way, Y.in, Q.slateN, 294.6, Q.slateN, 294.6, -798, 292.6, -803, 288.3, -804.8], 5.2, 9.3, FacadeStyle.Blank, { ...blank, wall: [70, 48, 36], tier: 2, seed: 117 }),
    rec(ringCircle(C.x, C.z, 6.2, 20), 9.3, 12.75, FacadeStyle.GlassCurtain, { ...tower, floorH: 3.45, bayW: 1.6, seed: 118 }), rec(ringCircle(C.x, C.z, C.r, 28), 12.8, 150.8, FacadeStyle.ConcreteSlab, { ...tower, wall: [236, 238, 238], glass: [58, 70, 80], trim: [90, 96, 102], bayW: 1.95, seed: 119, skin: { win: [1, 1.95] } }),
    rec(MAIN, ROOF, 144.1, FacadeStyle.GlassCurtain, { ...tower, name: '250 Yonge Street', seed: 120 }), rec(PENT, 144.1, 150.6, FacadeStyle.GlassCurtain, { ...tower, seed: 121 }), rec(L1, ROOF, 42.7, FacadeStyle.GlassCurtain, { ...tower, seed: 122 }), rec(L2, ROOF, 35.15, FacadeStyle.GlassCurtain, { ...tower, seed: 123 }),
  ];
}
function build() {
  const hi = new Geo(), lo = new Geo(); for (const [g, h] of [[hi, true], [lo, false]] as const) for (const part of [galleria, garage, drum, ramp, deck]) part(g, h);
  return { geo: clean(hi), far: clean(lo), buildings: records(), solid: [], lights: [] };
}
export const eatonRoof: LandmarkDef = {
  id: 'eaton-roof', name: 'Galleria and 250 Yonge Street', blurb: 'The glass vault of Zeidler’s galleria of 1977 runs from Trinity Way to Queen Street between parking decks; beside it the dark glass tower with its white banded corner drum.',
  x: OX, z: OZ, yaw: 0, clear: [], view: { x: 312, z: -640, yaw: 0.6 }, build,
};
void lookFrom;
