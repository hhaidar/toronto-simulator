/** Walls of the university's gothic houses: rows of windows with stone mullions under a pointed or a flat head, gables between turrets, corbel tables, flat parapets. Put together from church-kit.ts. */
import { Geo, type V2 } from '../../core/geo.ts';
import { defineMaterial } from '../../core/materials.ts';
import { CH, coping, dormer, facet, gabled, oct, pierced, win, type Dress, type Hole, type Win } from './church-kit.ts';
import { Face, band, lerp, rect, slab } from './kit.ts';
import { hash } from './masonry.ts';
import { litGlass } from './mats.ts';

export const GO = {
  /** grey rubble from the Credit Valley, no two stones alike */ stone: defineMaterial('lm.kx.stone', { color: [0.425, 0.405, 0.365], rough: 0.94, tex: 'limestone' }), /** Indiana limestone about the openings */ trim: defineMaterial('lm.kx.trim', { color: [0.61, 0.57, 0.49], rough: 0.88, tex: 'limestone' }),
  slate: defineMaterial('lm.kx.slate', { color: [0.245, 0.29, 0.262], rough: 0.8, tex: 'brick_dark', texSize: 5.2 }), copper: defineMaterial('lm.kx.copper', { color: [0.36, 0.55, 0.46], rough: 0.62, metal: 0.1, tex: 'copper_patina' }), oak: defineMaterial('lm.kx.oak', { color: [0.2, 0.09, 0.06], rough: 0.55 }),
};
export const KNOX: Dress = { wall: GO.stone, trim: GO.trim, roof: GO.slate, metal: GO.trim };

/** Window with a flat head and stone mullions; `n` lights. */
export const flat = (c: number, v0: number, n: number, h = 1.75, light = 0.62): Win => win(c, n * light + 0.12, v0, v0 + h, { k: 0, lights: n, head: 'none', depth: 0.24, label: 0, bars: 0, glass: litGlass(hash(c * 3.1, v0)), sill: false });
/** Wall with openings; flat windows get a frame of cut stone flush with the rubble. */
export function walled(g: Geo, f: Face, hi: boolean, T: Dress, outline: V2[], holes: readonly Hole[]): void {
  pierced(g, f, hi, T, outline, holes); g.use(T.trim);
  for (const q of holes) if (q.is === 'win' && !q.k) { const a = q.c - q.w / 2, b = q.c + q.w / 2; if (hi) band(g, f, rect(a - 0.17, q.v0 - 0.2, b + 0.17, q.vs + 0.19), rect(a, q.v0, b, q.vs), 0.012); else slab(g, f, a - 0.17, q.v0 - 0.2, b + 0.17, q.vs + 0.19, 0, 0.03, 'lrtb'); }
}
/** Course that sheds the rain, and the row of carved heads below a parapet. */
export function string(g: Geo, f: Face, u0: number, u1: number, v: number, mat: number, h = 0.2, d = 0.13): void { g.use(mat); g.quad(f.p(u0, v, 0), f.p(u1, v, 0), f.p(u1, v + h * 0.45, d), f.p(u0, v + h * 0.45, d)); g.quad(f.p(u0, v + h * 0.45, d), f.p(u1, v + h * 0.45, d), f.p(u1, v + h, 0), f.p(u0, v + h, 0)); }
export function heads(g: Geo, f: Face, u0: number, u1: number, v: number, step: number, mat: number): void { string(g, f, u0, u1, v, mat, 0.3, 0.2); const n = Math.max(1, Math.round((u1 - u0) / step)); for (let i = 0; i < n; i++) { const u = lerp(u0, u1, (i + 0.5) / n); slab(g, f, u - 0.14, v - 0.16, u + 0.14, v + 0.2, 0.05, 0.27, ''); } }
/** Roof of slate over a rectangle with gables at its ends (their walls stand elsewhere). */
export function ridge(g: Geo, hi: boolean, alongX: boolean, mid: number, half: number, a: number, b: number, eave: number, top: number, T: Dress, over = 0.25): void {
  const drop = ((top - eave) / half) * over; for (const s of [-1, 1]) { const o = mid + s * (half + over), y = eave - drop; g.use(T.roof); if (alongX) facet(g, null, [a, y, o], [b, y, o], [b, top, mid], [a, top, mid]); else facet(g, null, [o, y, a], [o, y, b], [mid, top, b], [mid, top, a]); if (hi) { g.use(GO.copper); if (alongX) { g.box((a + b) / 2, y - 0.02, o, Math.abs(b - a), 0.14, 0.16, ''); } else g.box(o, y - 0.02, (a + b) / 2, 0.16, 0.14, Math.abs(b - a), ''); } }
  g.use(GO.copper); if (alongX) g.box((a + b) / 2, top + 0.02, mid, Math.abs(b - a), 0.16, 0.24, ''); else g.box(mid, top + 0.02, (a + b) / 2, 0.24, 0.16, Math.abs(b - a), '');
}
/** End wall under a gable with sloping stones on top; it stands above the roof behind it. */
export function gable(g: Geo, hi: boolean, f: Face, u0: number, u1: number, eave: number, top: number, T: Dress, holes: readonly Hole[]): void {
  walled(g, f, hi, T, gabled(u0, u1, 0, eave, top), holes); coping(g, f, u0 - 0.1, eave + 0.05, (u0 + u1) / 2, top + 0.12, u1 + 0.1, T.trim, { w: 0.62, t: 0.24, d: 0.14, caps: hi }); g.use(T.wall); const b = -0.45; for (const [p, q] of [[u0, (u0 + u1) / 2], [(u0 + u1) / 2, u1]] as const) { const h = (u: number): number => (u === (u0 + u1) / 2 ? top : eave); g.quad(f.p(q, h(q) - 2, b), f.p(p, h(p) - 2, b), f.p(p, h(p), b), f.p(q, h(q), b)); }
}
/** Eight-sided corner turret with a set-off, panels of pale stone in its upper part and a stone cap. */
export function turret(g: Geo, hi: boolean, x: number, z: number, a: number, top: number, off: number, T: Dress): void { if (!hi) { g.use(T.wall); g.box(x, top / 2, z, a * 1.9, top, a * 1.9, 'Y'); return; } g.use(T.wall); oct(g, x, z, [[a * 1.16, 0], [a * 1.16, off]]); g.use(T.trim); oct(g, x, z, [[a * 1.16, off], [a, off + 0.4]]); g.use(T.wall); oct(g, x, z, [[a, off + 0.4], [a, top - 1]]); g.use(T.trim); oct(g, x, z, [[a, top - 1], [a + 0.12, top - 0.88], [a + 0.12, top - 0.6], [a * 0.7, top - 0.1], [0, top]]); for (let i = 0; i < 4; i++) { const t = (i * Math.PI) / 2, c = Math.cos(t), s = Math.sin(t), f = Face.from(x + c * a - s * 0.21, z - s * a - c * 0.21, x + c * a + s * 0.21, z - s * a + c * 0.21, 0), q = f.nx * c - f.nz * s < 0 ? f.back() : f; slab(g, q, 0, off + 1, 0.42, top - 1.3, 0, 0.07); } }
/** Flat parapet with a coping, and the flat roof behind it. */
export function flatRoof(g: Geo, ring: number[], y: number, h: number, T: Dress, roof: number): void { parapet(g, ring, y, h, T); g.use(roof); g.cap(ring, y + 0.02); }
export function parapet(g: Geo, ring: number[], y: number, h: number, T: Dress): void { for (const f of Face.ring(ring)) { g.use(T.wall); g.quad(f.p(f.len, y, -0.4), f.p(0, y, -0.4), f.p(0, y + h, -0.4), f.p(f.len, y + h, -0.4)); g.use(T.trim); slab(g, f, -0.05, y + h, f.len + 0.05, y + h + 0.14, -0.46, 0.09); g.quad(f.p(f.len - 0.4, y + h, -0.46), f.p(0.4, y + h, -0.46), f.p(0.4, y + h + 0.14, -0.46), f.p(f.len - 0.4, y + h + 0.14, -0.46)); } }
/** Dormers with a hipped little roof of copper and slate, in a row. */
export function dormers(g: Geo, hi: boolean, f: Face, us: readonly number[], v0: number, pitch: number, T: Dress): void { for (const u of us) dormer(g, hi, f, { ...T, wall: GO.copper, metal: GO.copper }, u, 1.9, v0, v0 + 1.15, v0 + 1.95, pitch, [win(u, 1.3, v0 + 0.15, v0 + 1.05, { k: 0, lights: 2, head: 'none', depth: 0.1, label: 0, bars: 0, glass: litGlass(hash(u, v0)), sill: false })]); }
export { CH };
