/** Plain walls with framed windows for the university's quieter houses: flat or segmental heads, bars, sills, a rim of cut stone. */
import type { Geo, V2 } from '../../core/geo.ts';
import { arch, band, type Face, inset, lerp, rect, reveal, sheet, slab } from './kit.ts';
import { hash } from './masonry.ts';
import { litGlass } from './mats.ts';

/** Middle, width, sill, head (springing of a curved one). */
export interface Light { u: number; w: number; v: number; t: number; /** height of the curve */ rise?: number; /** panes across, bars at these heights 0..1 */ nx?: number; bars?: readonly number[]; glass?: number; rim?: number }
export interface Skin { wall: number; frame: number; trim: number; /** glass lies this far back */ deep?: number; /** width of frame and bars */ thick?: number }

export const loopOf = (p: Light, n = 8): V2[] => (p.rise ? arch(p.u - p.w / 2, p.v, p.u + p.w / 2, p.t, p.rise, n) : rect(p.u - p.w / 2, p.v, p.u + p.w / 2, p.t));
/** Row of equal windows: `n` of them in bays between u0 and u1. */
export const row = (u0: number, u1: number, n: number, p: Omit<Light, 'u'>): Light[] => Array.from({ length: n }, (_, i) => ({ ...p, u: lerp(u0, u1, (i + 0.5) / n) }));

export function lights(g: Geo, hi: boolean, f: Face, out: V2[], list: readonly Light[], s: Skin, holes: V2[][] = []): void {
  const D = s.deep ?? 0.2, T = s.thick ?? 0.07, loops = list.map((p) => loopOf(p)); g.use(s.wall); sheet(g, f, out, hi ? [...loops, ...holes] : []);
  list.forEach((p, i) => {
    const l = loops[i]!, a = p.u - p.w / 2, b = p.u + p.w / 2, top = p.t + (p.rise ?? 0), glass = p.glass ?? litGlass(hash(p.u * 1.3 + f.o[0], p.v + f.o[2])); if (!hi) { g.use(glass); g.quad(f.p(a, p.v, 0.03), f.p(b, p.v, 0.03), f.p(b, top - (p.rise ?? 0) * 0.3, 0.03), f.p(a, top - (p.rise ?? 0) * 0.3, 0.03)); return; }
    g.use(p.rim ? s.trim : s.wall); reveal(g, f, l, 0, -D); g.use(glass); sheet(g, f, l, [], -D); g.use(s.frame); band(g, f, l, inset(l, T), 0.05 - D);
    const bar = (u0: number, v0: number, u1: number, v1: number): void => { slab(g, f, u0, v0, u1, v1, -D, 0.045 - D, 'lrtb'); }, w = p.w / 2, up = (u: number): number => (p.rise ? p.t + p.rise * (1 - ((u - p.u) / w) ** 2) : p.t);
    for (let k = 1; k < (p.nx ?? 1); k++) { const u = lerp(a, b, k / p.nx!); bar(u - T * 0.4, p.v, u + T * 0.4, up(u)); } for (const q of p.bars ?? []) { const v = lerp(p.v, p.t, q); bar(a, v - T * 0.4, b, v + T * 0.4); }
    g.use(s.trim); slab(g, f, a - (p.rim ?? 0) - 0.04, p.v - 0.14, b + (p.rim ?? 0) + 0.04, p.v, 0, 0.09); if (p.rim && !p.rise) { const r = p.rim; band(g, f, rect(a - r, p.v, b + r, p.t + r), rect(a, p.v, b, p.t), 0.02); }
  });
}
