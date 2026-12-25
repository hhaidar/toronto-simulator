/**
 * Massey College (Ron Thom, 1963): four quiet ranges of tawny brick round a court with a pool and a bell tower. Towards Hoskin Avenue a garden wall, a blank wall and above it
 * the lantern of the dining hall, a cage of thin limestone fins with small pinnacles. Sides that no photograph shows repeat the court's rhythm.
 */
import { Geo } from '../../core/geo.ts';
import { defineMaterial, M } from '../../core/materials.ts';
import { panes, plain } from './campus-modern.ts';
import { CAMPUS } from './campus-mullions.ts';
import { ccw, Face, lerp, ringRect, shift, skirt, slab, sweep } from './kit.ts';
import { GL } from './mats.ts';
import type { LandmarkBuild, LandmarkDef } from './types.ts';

const Q = {
  brick: defineMaterial('massey.brick', { color: [0.455, 0.372, 0.3], rough: 0.92, tex: 'brick_buff', texSize: 3 }),
  lime: defineMaterial('massey.limestone', { color: [0.6, 0.555, 0.47], rough: 0.86, tex: 'limestone' }),
  bar: defineMaterial('massey.bar', { color: [0.1, 0.095, 0.09], rough: 0.5, metal: 0.3 }),
  cope: defineMaterial('massey.coping', { color: [0.23, 0.225, 0.215], rough: 0.6, metal: 0.4 }),
  pool: defineMaterial('massey.pool', { color: [0.07, 0.1, 0.065], rough: 0.06, metal: 0.1, noSnow: true }),
} as const;
const X = -386, Z = 338, H = 10.5;
const OUT = ccw([-21.6, -44, 15.6, -43.3, 15.7, -38.1, 22.4, -38.2, 21.2, 37.7, 17.8, 37.6, 17.6, 41.5, 5, 41.6, 5, 40, -8.5, 40.1, -8.6, 43.3, -21, 43]), COURT = ccw([-11.4, -32.9, -11.3, 26.7, 8.1, 26.5, 8.2, 23.6, 11.2, 23.5, 11.6, 4.2, 7.2, 4.2, 7.1, -24.3, 10.2, -24.3, 10.1, -32.8]);

/** Brick piers with tall strips of windows between them, three storeys behind limestone fins. */
function range(g: Geo, hi: boolean, f: Face, seed: number, gate = -1): void {
  g.use(Q.brick); if (f.len < 6) { plain(g, f, 0, H); return; } const n = Math.round((f.len - 2) / 5.8), w = (f.len - 2) / n; plain(g, f, 0, H, 0, 2);
  for (let k = 0; k < n; k++) { const u = 2 + k * w, a = u, b = u + w - 2.4, d = -0.5; g.use(Q.brick); plain(g, f, 0, H, b, u + w);
    if (k === gate) { g.use(Q.brick); plain(g, f, 3.4, H, a, b); g.use(GL.dark); plain(g, f, 0, 3.4, a, b, -1.4); if (hi) { g.use(Q.bar); for (let i = 0; i <= 14; i++) slab(g, f, lerp(a, b, i / 14) - 0.03, 0, lerp(a, b, i / 14) + 0.03, 3.2, -0.3, -0.24, 'tb'); for (const v of [0.4, 1.6, 2.9]) slab(g, f, a, v, b, v + 0.08, -0.3, -0.22, 'lr'); g.use(Q.lime); slab(g, f, a - 0.1, 3.4, b + 0.1, 3.75, 0, 0.12); } continue; }
    g.use(Q.lime); plain(g, f, 0, H, a, b, d); if (hi) { g.use(Q.brick); g.quad(f.p(a, 0, 0), f.p(a, 0, d), f.p(a, H, d), f.p(a, H, 0)); g.quad(f.p(b, 0, d), f.p(b, 0, 0), f.p(b, H, 0), f.p(b, H, d)); }
    for (let s = 0; s < 3; s++) { const v = 0.95 + s * 3.35; if (hi) panes(g, true, f, a + 0.1, b - 0.1, v, v + 2.15, d + 0.04, 4, Q.bar, seed + k * 7 + s, { w: 0.07, cross: [0.3] }); else { g.use(GL.dark); plain(g, f, v, v + 2.15, a + 0.1, b - 0.1, d + 0.04); } }
    if (hi) { g.use(Q.lime); for (const i of [0, 2, 4]) { const c = lerp(a + 0.13, b - 0.13, i / 4); slab(g, f, c - 0.11, 0, c + 0.11, H - 0.12, d, -0.12, 'tb'); } }
  }
}
/** The cage of the lantern: tall lights over two rows of small ones, a fin at every post, pinnacles between the bays. */
function lantern(g: Geo, hi: boolean, x0: number, z0: number, x1: number, z1: number, v0: number, v1: number, bay: number): void {
  Face.ring(ringRect(x0, z0, x1, z1)).forEach((f, i) => { const n = Math.max(2, Math.round(f.len / bay)), w = f.len / n; g.use(Q.lime); plain(g, f, v0, v1 + 0.1); g.use(GL.dark); if (!hi) { plain(g, f, v0 + 0.4, v1 - 0.8, 0.4, f.len - 0.4, 0.02); return; }
    for (let k = 0; k < n; k++) { const a = k * w + 0.32, b = (k + 1) * w - 0.32; panes(g, true, f, a, b, v0 + 1.45, v1 - 0.85, 0.02, 4, Q.lime, i * 17 + k, { w: 0.1, out: 0.14 }); for (const v of [v0 + 0.15, v0 + 0.8]) panes(g, true, f, a, b, v, v + 0.5, 0.02, 4, Q.lime, i * 11 + k + v, { w: 0.1, out: 0.2 }); g.use(Q.lime); for (let j = 1; j < 4; j++) { const u = lerp(a, b, j / 4); slab(g, f, u - 0.055, v0, u + 0.055, v1 + 0.1, 0, 0.27, 'tb'); const p = f.p(u, v1 + 0.29, 0.13); g.box(p[0], p[1], p[2], 0.2, 0.42, 0.2); } }
    g.use(Q.lime); for (let k = 0; k <= n; k++) { const u = Math.min(f.len - 0.14, Math.max(0.14, k * w)); slab(g, f, u - 0.2, v0, u + 0.2, v1 + 0.1, 0, 0.42, 'tb'); { const p = f.p(u, v1 + 0.25, 0.21); g.box(p[0], p[1], p[2], 0.42, 0.34, 0.42); } if (k && k < n) { const p = f.p(u, 0, 0.21), sq = (h: number): number[] => ringRect(p[0] - h, p[2] - h, p[0] + h, p[2] + h); skirt(g, sq(0.21), v1 + 0.4, sq(0.03), v1 + 1.75); for (const t of [0.3, 0.6]) skirt(g, sq(lerp(0.27, 0.15, t)), v1 + 0.4 + t * 1.2, sq(lerp(0.12, 0.05, t)), v1 + 0.62 + t * 1.2); } } slab(g, f, 0, v0 + 1.28, f.len, v0 + 1.42, 0, 0.2, 'lr');
  }); g.use(Q.cope).cap(ringRect(x0, z0, x1, z1), v1);
}
function tower(g: Geo, hi: boolean): void { // stands in the pool
  const x = -8.2, z = 17.5; g.use(Q.brick); g.box(x, 5.9, z, 4.4, 11.8, 4.2, 'y'); g.box(x - 1.6, 5.4, z - 1.9, 2, 10.8, 2.6, 'y'); g.box(x + 0.4, 9.2, z + 0.2, 2.5, 18.4, 2.6, 'y'); g.box(x + 1.9, 8.8, z - 0.9, 0.7, 17.6, 1.6, 'y'); g.use(Q.lime); g.box(x + 0.4, 20.6, z + 0.2, 1.5, 0.3, 1.7); if (!hi) { g.box(x + 0.4, 20.4, z + 0.2, 1.7, 4, 1.8, 'y'); return; }
  [[-0.75, -0.85, 21.8], [0.75, -0.85, 22.6], [0.75, 0.85, 23.6], [-0.75, 0.85, 21.2], [0, -0.95, 21.4], [0.85, 0, 22.9]].forEach(([a, b, t]) => g.box(x + 0.4 + a!, (18 + t!) / 2, z + 0.2 + b!, 0.26, t! - 18, 0.3, 'y')); g.use(Q.cope).lathe(x + 0.4, z + 0.2, [[0.42, 18.75], [0.36, 18.95], [0.24, 19.3], [0.2, 19.55], [0, 19.62]], 10);
  g.use(Q.bar); for (const f of [Face.from(x + 1.65, z - 1.12, x - 0.85, z - 1.12), Face.from(x - 0.85, z - 1.1, x - 0.85, z + 1.5)]) for (let i = 0; i < 12; i++) { const t = (i / 12) * 6.2832, p = f.p(f.len / 2 + Math.cos(t) * 0.62, 17.2 + Math.sin(t) * 0.62, 0.05); g.box(p[0], p[1], p[2], 0.1, 0.1, 0.1); }
}
function model(hi: boolean): Geo {
  const g = new Geo(); Face.ring(OUT).forEach((f, i) => { const mid = f.p(f.len / 2, 0); if (mid[2] > 36) { g.use(Q.brick); plain(g, f, 0, H); return; } range(g, hi, f, i * 5 + 3, mid[0] > 20 ? 6 : -1); });
  Face.ring(COURT).forEach((f, i) => { const b = f.back(0), m = f.p(f.len / 2, 0); if (m[2] > 23 && f.len > 12) { g.use(Q.brick); plain(g, b, 3.4, H); panes(g, hi, b, 0.4, b.len - 0.4, 0.5, 3.4, -0.6, 9, Q.bar, 77, { w: 0.09 }); g.use(Q.lime); slab(g, b, 0, 3.3, b.len, 3.6, 0, 1.6); g.use(Q.brick); slab(g, b, 0, 0, b.len, 0.5, -0.6, 0.4); return; } range(g, hi, b, i * 9 + 40); });
  g.use(Q.cope).cap(OUT, H, true, [COURT]); g.use(Q.cope); if (hi) { sweep(g, OUT, true, [[0, H - 0.12], [0.07, H - 0.12], [0.07, H + 0.12], [-0.25, H + 0.12], [-0.25, H]], 0, false); Face.ring(COURT).forEach((f) => slab(g, f.back(0), 0, H - 0.12, f.len, H + 0.12, -0.2, 0.07)); }
  // towards Hoskin Avenue: the garden wall, the dark slit, the blank wall, the lantern
  lantern(g, hi, -11, 28.3, 9.3, 37.4, H, 14.3, 3.4); lantern(g, hi, 14.7, 18.9, 20.3, 24.1, H - 0.1, 13.6, 2.8); g.use(Q.brick).box(-3, 14.9, 32, 1.4, 1.2, 1.4, 'y'); g.use(Q.cope).box(-3, 15.55, 32, 1.8, 0.14, 1.8);
  const s = Face.from(-8.6, 41.9, 5.1, 41.6); g.use(Q.brick); plain(g, s, 4.4, H + 0.05); g.use(GL.dark); plain(g, s, 3.2, 4.4, 0, s.len, -0.6); g.use(Q.lime); slab(g, s, 0, 4.25, s.len, 4.42, -0.6, 0.1, 'lr'); g.use(Q.cope); g.quad(s.p(0, H + 0.05, 0), s.p(s.len, H + 0.05, 0), s.p(s.len, H + 0.05, -2), s.p(0, H + 0.05, -2)); const w = Face.from(-21.2, 45.4, 17.8, 44.6); g.use(Q.brick); slab(g, w, 0, 0, w.len, 3.1, -0.3, 0); const b = w.back(-0.3); plain(g, b, 0, 3.1); g.use(Q.lime); slab(g, w, -0.05, 3.1, w.len + 0.05, 3.22, -0.36, 0.06);
  // the court
  g.use(M.concrete).cap(COURT, 0.2); g.use(CAMPUS.lawn); g.cap(ringRect(-3, -30, 6, -20), 0.23); g.cap(ringRect(-10, -16, -5, -2), 0.23); g.use(Q.pool).cap(ringRect(-10.6, 12, 6.8, 23.4), 0.16 + 0.1); g.use(Q.lime); if (hi) sweep(g, ringRect(-10.6, 12, 6.8, 23.4), true, [[0.35, 0.18], [0.35, 0.36], [0, 0.36], [0, 0.2]], 0, false); tower(g, hi); return g;
}

export const massey: LandmarkDef = {
  id: 'massey-college', name: 'Massey College', blurb: 'A college for graduates, turned inwards round a court with a pool since 1963. From Hoskin Avenue you see its lantern of thin stone fins.',
  x: X, z: Z, yaw: 0, clear: [shift([-21.6, -44, -21, 43, -8.6, 43.3, 5, 41.6, 17.6, 41.5, 21.2, 37.7, 22.4, -38.2, 15.7, -38.1, 15.6, -43.3], X, Z)], view: { x: -384, z: 405, yaw: 0 },
  build(): LandmarkBuild { return { geo: model(true), far: model(false), solid: [shift(OUT, X, Z), shift([-21.2, 45.1, -21.2, 45.45, 17.8, 44.65, 17.8, 44.3], X, Z)], lights: [{ pos: [-2, 3, 24], color: [1, 0.72, 0.42], intensity: 10, range: 13 }] }; },
};
