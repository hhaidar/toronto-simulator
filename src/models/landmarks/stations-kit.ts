/** Paints and small tools that the parts of a petrol station share: stations.ts builds with them, stations-isles.ts too. */
import { Geo, type V2, type V3 } from '../../core/geo.ts';
import { defineMaterial, Emit, M } from '../../core/materials.ts';
import { D2R, Face, ringRect } from './kit.ts';
import { letters, lettersWidth, type CutName, type Sheet } from './letters.ts';
import { L } from './mats.ts';
import type { Brand, Side } from './stations-plan.ts';

export type RGB1 = [number, number, number];
export const lit = (n: string, color: RGB1, glow: RGB1, emit: number, rough = 0.28, coat = 0.5): number => defineMaterial(`st.${n}`, { color, rough, coat, emissive: glow, emit, channel: Emit.Night });
export const paint = (n: string, color: RGB1, rough = 0.5, coat = 0): number => defineMaterial(`st.${n}`, { color, rough, coat });
export const RED = lit('red', [0.74, 0.045, 0.085], [1, 0.03, 0.05], 0.5), YELLOW = lit('yellow', [0.95, 0.72, 0.03], [1, 0.62, 0.03], 0.55), BLUE = lit('blue', [0.06, 0.17, 0.5], [0.1, 0.3, 1], 0.4), BAR = lit('bar', [0.8, 0.06, 0.05], [1, 0.05, 0.03], 2.4, 0.3), NEON = lit('neon', [0.95, 0.36, 0.2], [1, 0.2, 0.05], 7, 0.4, 0);
export const FACE = lit('face', [0.9, 0.9, 0.88], [1, 0.97, 0.92], 1.5, 0.35, 0.2), ORANGE = lit('orange', [0.92, 0.5, 0.05], [1, 0.45, 0.04], 0.9), GLOSS = L.steelWhite, SPLIT = paint('split', [0.3, 0.02, 0.035], 0.6), WHITE = paint('white', [0.86, 0.86, 0.845], 0.42, 0.2), GREY = paint('grey', [0.55, 0.56, 0.57], 0.5), DARK = paint('dark', [0.13, 0.135, 0.14], 0.45), INK = paint('ink', [0.06, 0.062, 0.07], 0.55), BLACK = M.plasticBlack;
export const SOFFIT = lit('soffit', [0.86, 0.865, 0.86], [1, 0.97, 0.92], 0.16, 0.45, 0), SEAM = lit('seam', [0.6, 0.61, 0.62], [1, 0.97, 0.92], 0.07, 0.6, 0), LAMP = defineMaterial('st.lamp', { color: [0.93, 0.93, 0.92], rough: 0.4, emissive: [1, 0.96, 0.9], emit: 17, channel: Emit.Night, noSnow: true });
export const LED = defineMaterial('st.led', { color: [0.55, 0.03, 0.02], rough: 0.5, emissive: [1, 0.09, 0.05], emit: 3.4, channel: Emit.Always, noSnow: true }), LCD = defineMaterial('st.lcd', { color: [0.42, 0.48, 0.42], rough: 0.25, emissive: [0.72, 0.86, 0.7], emit: 0.35, channel: Emit.Always, noSnow: true });
export const STUCCO = defineMaterial('st.stucco', { color: [0.84, 0.84, 0.815], rough: 0.85, tex: 'plaster' }), BRICK = defineMaterial('st.brick', { color: [0.84, 0.84, 0.82], rough: 0.7, tex: 'brick_buff' }), FLOOR = defineMaterial('st.floor', { color: [0.53, 0.52, 0.49], rough: 0.92, tex: 'concrete', texSize: 3.2 }), JOINT = paint('joint', [0.27, 0.265, 0.25], 0.95), LID = paint('lid', [0.2, 0.2, 0.205], 0.6), LINE = paint('line', [0.86, 0.68, 0.12], 0.8);
export const KERB = defineMaterial('st.kerb', { color: [0.6, 0.59, 0.565], rough: 0.9, tex: 'concrete' }), STONE = defineMaterial('st.stone', { color: [0.55, 0.5, 0.42], rough: 0.95, tex: 'rock' }), MULCH = defineMaterial('st.mulch', { color: [0.3, 0.155, 0.105], rough: 1, tex: 'soil' }), GRAVEL = defineMaterial('st.gravel', { color: [0.63, 0.61, 0.57], rough: 1, tex: 'ballast' }), ROOF = defineMaterial('st.roof', { color: [0.6, 0.6, 0.58], rough: 0.95, tex: 'roof_gravel' });
export const ICE = paint('ice', [0.12, 0.34, 0.68], 0.35, 0.3), FLUID = paint('fluid', [0.05, 0.27, 0.72], 0.2, 0.4), PICKET = paint('picket', [0.85, 0.85, 0.83], 0.75), PLANK = defineMaterial('st.plank', { color: [0.42, 0.31, 0.21], rough: 0.85, tex: 'wood_planks' }), MESH = paint('mesh', [0.36, 0.37, 0.38], 0.5);

/** What the companies differ in: colour of the edge of the roof, of the posts at the ends of the islands, of the band over the shop, of the pumps; ink of the name. */
export const LOOK: Record<Brand, { edge: number; bar: number; guard: number; band: number; low: number; name: string; ink: number; fuel: [string, number, number]; cut: CutName }> = {
  petro: { edge: RED, bar: NEON, guard: RED, band: RED, low: RED, name: 'PETRO-CANADA', ink: INK, fuel: ['ULTRA 94', ORANGE, INK], cut: 'narrow' },
  shell: { edge: YELLOW, bar: BAR, guard: YELLOW, band: YELLOW, low: YELLOW, name: 'Shell', ink: RED, fuel: ['V-POWER', RED, FACE], cut: 'black' },
  esso: { edge: RED, bar: RED, guard: GREY, band: RED, low: BLUE, name: 'ESSO', ink: RED, fuel: ['Synergy', RED, FACE], cut: 'black' },
};
/** Pavement, floor of the yard, top of the islands. */
export const G0 = 0.15, G1 = 0.157, G2 = 0.31;

/** A line of type set to fit a width, never higher than `high`; (u, v) = its middle on the base line. */
export function fit(g: Geo, f: Sheet, cut: CutName, t: string, u: number, v: number, wide: number, high: number, face: number, d = 0.006): number {
  const h = Math.min(high, wide / lettersWidth(cut, t, 1)); letters(g, f, cut, t, u, v, h, { center: true, face, d, tol: h < 0.2 ? 0.02 : 0.01 }); return h;
}
export const SEG: Record<string, string> = { 0: 'abcdef', 1: 'bc', 2: 'abdeg', 3: 'abcdg', 4: 'bcfg', 5: 'acdfg', 6: 'acdefg', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg' };
/** Figures of seven bars; (u, v) = lower left, h = their height. */
export function figures(g: Geo, f: Face, t: string, u: number, v: number, h: number, mat: number, d: number): void {
  const w = h * 0.52, b = h * 0.115, q = (u0: number, v0: number, u1: number, v1: number): void => { g.quad(f.p(u0, v0, d), f.p(u1, v0, d), f.p(u1, v1, d), f.p(u0, v1, d)); }; g.use(mat);
  for (const c of t) {
    if (c === '.') { q(u - h * 0.06, v, u + b - h * 0.06, v + b); u += h * 0.14; continue; } const m = h / 2, on = SEG[c] ?? '';
    const bars: Record<string, [number, number, number, number]> = { a: [b, h - b, w - b, h], b: [w - b, m + b * 0.6, w, h - b * 0.5], c: [w - b, b * 0.5, w, m - b * 0.6], d: [b, 0, w - b, b], e: [0, b * 0.5, b, m - b * 0.6], f: [0, m + b * 0.6, b, h - b * 0.5], g: [b, m - b / 2, w - b, m + b / 2] };
    for (const k of on) { const r = bars[k]!; q(u + r[0], v + r[1], u + r[2], v + r[3]); } u += h * 0.7;
  }
}
/** Rectangle with rounded corners, in the order of the kit. */
export function outline(x0: number, z0: number, x1: number, z1: number, r: number, n: number): number[] {
  if (r < 0.01) return ringRect(x0, z0, x1, z1); const o: number[] = [], arc = (x: number, z: number, a: number): void => { for (let i = 0; i <= n; i++) { const t = (a - (90 * i) / n) * D2R; o.push(x + Math.cos(t) * r, z + Math.sin(t) * r); } };
  arc(x0 + r, z0 + r, 270); arc(x0 + r, z1 - r, 180); arc(x1 - r, z1 - r, 90); arc(x1 - r, z0 + r, 0); return o;
}
export const smooth = (g: Geo, f: (q: Geo) => void, crease = 45): void => { const q = new Geo(); f(q); g.append(q.smooth(crease)); };
/** Four sides of a box round the z axis of an island: 0 west, 1 south, 2 east, 3 north. */
export const side = (x: number, z: number, a: number, b: number, s: Side, y = 0): Face => (s === 0 ? Face.from(x - a, z - b, x - a, z + b, y) : s === 1 ? Face.from(x - a, z + b, x + a, z + b, y) : s === 2 ? Face.from(x + a, z + b, x + a, z - b, y) : Face.from(x + a, z - b, x - a, z - b, y));
