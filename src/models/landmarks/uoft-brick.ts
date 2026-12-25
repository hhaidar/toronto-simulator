/**
 * Yellow brick, cleaned by 2025, with dressings of grey sandstone, as Darling and Pearson built round the west side of King's College Circle: walls straight or on a curve, white sashes
 * with many small panes, banded ground floors, mouldings painted white. Shared by Convocation Hall and Simcoe Hall.
 */
import { Geo, type V2 } from '../../core/geo.ts';
import { defineMaterial } from '../../core/materials.ts';
import { Face, arch, archivolt, band, inset, lerp, rect, reveal, sheet, slab, sweep } from './kit.ts';
import { hash } from './masonry.ts';
import { GL, litGlass } from './mats.ts';

const m = defineMaterial;
export const HALL = {
  brick: m('lm.uh.brick', { color: [0.6, 0.525, 0.4], rough: 0.92, tex: 'brick_buff' }), /** under the roof of the loggia */ calm: m('lm.uh.brick.dry', { color: [0.565, 0.505, 0.4], rough: 0.92, tex: 'brick_buff' }),
  /** the banded ground floor */ buff: m('lm.uh.brick.buff', { color: [0.59, 0.505, 0.39], rough: 0.9, tex: 'brick_buff' }), stone: m('lm.uh.stone', { color: [0.565, 0.515, 0.435], rough: 0.88, tex: 'limestone' }), soot: m('lm.uh.stone.soot', { color: [0.4, 0.375, 0.335], rough: 0.92, tex: 'limestone' }),
  /** shade between two courses */ joint: m('lm.uh.joint', { color: [0.2, 0.175, 0.14], rough: 0.95 }), shaft: m('lm.uh.shaft', { color: [0.55, 0.505, 0.435], rough: 0.88, tex: 'limestone' }), white: m('lm.uh.cornice', { color: [0.83, 0.82, 0.78], rough: 0.62 }), sash: m('lm.uh.sash', { color: [0.86, 0.86, 0.83], rough: 0.5 }),
  copper: m('lm.uh.copper', { color: [0.41, 0.5, 0.455], rough: 0.68, metal: 0.05, tex: 'copper_patina' }), dark: m('lm.uh.drum', { color: [0.075, 0.1, 0.095], rough: 0.4, metal: 0.4 }), lead: m('lm.uh.lead', { color: [0.33, 0.35, 0.36], rough: 0.55, metal: 0.35 }),
  slate: m('lm.uh.slate', { color: [0.21, 0.215, 0.225], rough: 0.78, tex: 'brick_dark', texSize: 5.2 }), roof: m('lm.uh.roof', { color: [0.36, 0.355, 0.34], rough: 0.95, tex: 'concrete' }),
  oak: m('lm.uh.oak', { color: [0.56, 0.285, 0.105], rough: 0.45, coat: 0.3, tex: 'wood_planks' }), green: m('lm.uh.door', { color: [0.05, 0.1, 0.078], rough: 0.62 }), iron: m('lm.uh.iron', { color: [0.03, 0.032, 0.035], rough: 0.5, metal: 0.4 }),
};
/** A window: middle, width, sill, head (or springing of a round head), panes across and up. */
export interface Win { u: number; w: number; v: number; t: number; round?: boolean; panes?: [number, number]; /** width of the stone about it */ rim?: number; sill?: boolean; deep?: number; /** straight ledge above it */ hood?: number; fill?: number }
const loopOf = (p: Win, n: number): V2[] => p.round ? arch(p.u - p.w / 2, p.v, p.u + p.w / 2, p.t, p.w / 2, n) : rect(p.u - p.w / 2, p.v, p.u + p.w / 2, p.t);

/** Wall with sashes in it. `x` takes what only somebody close by can see. */
export function sashes(g: Geo, x: Geo, hi: boolean, f: Face, out: V2[], wins: readonly Win[], mat: number, seed = 1, holes: V2[][] = []): void {
  g.use(mat); const N = hi ? 10 : 4, loops = wins.map((p) => loopOf(p, N)); if (!hi) { sheet(g, f, out); wins.forEach((p, i) => { g.use(HALL.stone); if (p.rim !== 0 && !p.round) slab(g, f, p.u - p.w / 2 - 0.16, p.v - 0.15, p.u + p.w / 2 + 0.16, p.t + 0.16, 0, 0.04, 'lrtb'); g.use(p.fill ?? litGlass(hash(seed + p.u, p.v))); sheet(g, f, loops[i]!, [], 0.07); }); return; }
  sheet(g, f, out, [...loops, ...holes]);
  wins.forEach((p, i) => {
    const l = loops[i]!, D = p.deep ?? 0.2, a = p.u - p.w / 2, b = p.u + p.w / 2, top = p.round ? p.t + p.w / 2 : p.t, [nx, ny] = p.panes ?? [3, 4], r = p.rim ?? 0.17; g.use(HALL.stone); reveal(g, f, l, 0, -D); g.use(p.fill ?? litGlass(hash(seed + p.u, p.v))); sheet(g, f, l, [], -D);
    const bar = (q: Geo, u0: number, v0: number, u1: number, v1: number, d: number) => q.quad(f.p(u0, v0, d - D), f.p(u1, v0, d - D), f.p(u1, v1, d - D), f.p(u0, v1, d - D)), vm = lerp(p.v, top, 0.5); g.use(HALL.sash); band(g, f, l, inset(l, 0.075), 0.05 - D); bar(g, a, vm - 0.035, b, vm + 0.035, 0.065); x.use(HALL.sash);
    for (let k = 1; k < nx; k++) { const u = lerp(a, b, k / nx), h = p.round ? p.t + Math.sqrt(Math.max(0, (p.w / 2) ** 2 - (u - p.u) ** 2)) : p.t; bar(x, u - 0.014, p.v, u + 0.014, h, 0.03); }
    for (let k = 1; k < ny; k++) { const v = lerp(p.v, top, k / ny); if (Math.abs(v - vm) < 0.05) continue; const e = p.round && v > p.t ? Math.sqrt(Math.max(0, (p.w / 2) ** 2 - (v - p.t) ** 2)) : p.w / 2; bar(x, p.u - e, v - 0.014, p.u + e, v + 0.014, 0.03); }
    g.use(HALL.stone); if (r) { if (p.round) { archivolt(g, f, p.u, p.t, p.w / 2, r, 0.05, N, p.v, true); } else { slab(g, f, a - r, p.v, a, top + r, 0, 0.05, 'b'); slab(g, f, b, p.v, b + r, top + r, 0, 0.05, 'b'); slab(g, f, a, top, b, top + r, 0, 0.05, 'lr'); } }
    if (p.sill !== false) slab(g, f, a - r - 0.05, p.v - 0.15, b + r + 0.05, p.v, 0, 0.12); if (p.hood) slab(g, f, a - r - 0.1, top + r, b + r + 0.1, top + r + p.hood, 0, 0.22);
  });
}
/** Moulding along a path; bends of a few degrees are shaded as one curve. */
export function mould(g: Geo, path: number[], closed: boolean, profile: V2[], mat: number, y = 0, crease = 13): void { const t = new Geo(); t.use(mat); sweep(t, path, closed, profile, y); g.append(t.smooth(crease)); }
/** Surface between two open lines with the same number of points, the first one lower or further out. */
export function strip(g: Geo, a: number[], ya: number, b: number[], yb: number): void { for (let i = 0; i + 3 < a.length; i += 2) g.quad([a[i]!, ya, a[i + 1]!], [a[i + 2]!, ya, a[i + 3]!], [b[i + 2]!, yb, b[i + 3]!], [b[i]!, yb, b[i + 1]!]); }
/** Corner strip of blocks of brick with a groove between them. */
export function quoins(g: Geo, f: Face, u0: number, u1: number, v0: number, v1: number, n: number, d = 0.055, mat = HALL.brick): void { g.use(mat); const h = (v1 - v0) / n; for (let i = 0; i < n; i++) slab(g, f, u0, v0 + i * h + 0.035, u1, v0 + (i + 1) * h - 0.035, 0, d); }
/** Arc of points about a middle, angles in degrees from the east over the north. */
export const arcs = (cx: number, cz: number, r: number, a0: number, a1: number, n: number): number[] => Array.from({ length: n + 1 }, (_, i) => { const a = (lerp(a0, a1, i / n) * Math.PI) / 180; return [cx + Math.cos(a) * r, cz - Math.sin(a) * r]; }).flat();
/** Whatever was built since `from` on walls round a middle is shaded as if it were bent, not a row of flat pieces. */
export function bend(g: Geo, from: number, cx: number, cz: number, turn = 7): void { const c = Math.cos((turn * Math.PI) / 180), P = g.pos, N = g.nrm; for (let i = from; i < g.vertexCount; i++) { const dx = P[i * 3]! - cx, dz = P[i * 3 + 2]! - cz, l = Math.hypot(dx, dz), s = (N[i * 3]! * dx + N[i * 3 + 2]! * dz) / l; if (Math.abs(s) > c) { const q = Math.sign(s) / l; N[i * 3] = dx * q; N[i * 3 + 1] = 0; N[i * 3 + 2] = dz * q; } } }
/** Double door of oak with small panes at the top, between u0 and u1. */
export function oaken(g: Geo, x: Geo, hi: boolean, f: Face, u0: number, u1: number, v0: number, v1: number, d: number, leaves = 2, mat = HALL.oak): void {
  g.use(mat); g.quad(f.p(u0, v0, d), f.p(u1, v0, d), f.p(u1, v1, d), f.p(u0, v1, d)); if (!hi) return; const w = (u1 - u0) / leaves, H = v1 - v0;
  for (let i = 0; i < leaves; i++) { const a = u0 + i * w, p = w * 0.13; for (const [y0, y1, c] of [[0.05, 0.27, 2], [0.32, 0.74, 3]] as const) for (let k = 0; k < c; k++) { const e = (w - 2 * p + p * 0.5) / c, s = a + p + k * e; g.use(mat); band(g, f, rect(s, v0 + H * y0, s + e - p * 0.5, v0 + H * y1), inset(rect(s, v0 + H * y0, s + e - p * 0.5, v0 + H * y1), 0.03), d + 0.012); } for (let k = 0; k < 2; k++) { const e = (w - 2 * p + p * 0.5) / 2, s = a + p + k * e; g.use(GL.warm); sheet(g, f, rect(s, v0 + H * 0.8, s + e - p * 0.5, v0 + H * 0.93), [], d + 0.006); } g.use(HALL.iron); const q = i % 2 ? a + 0.09 : a + w - 0.09; x.use(HALL.iron); slab(x, f, q - 0.02, v0 + 0.85, q + 0.02, v0 + 1.25, d, d + 0.07); if (i) { g.quad(f.p(a - 0.008, v0, d + 0.008), f.p(a + 0.008, v0, d + 0.008), f.p(a + 0.008, v1, d + 0.008), f.p(a - 0.008, v1, d + 0.008)); } }
}
