/**
 * Walls of the large buildings round College and Carlton Streets: rows of plain windows cut into them, shop fronts between piers at the pavement. Shared by Maple Leaf Gardens,
 * College Park, the police headquarters, the Palm House and the Keg Mansion. `hi` = the model from nearby; without it the openings are panes on a flat wall.
 */
import type { Geo } from '../../core/geo.ts';
import { plain } from './campus-modern.ts';
import { doors, Face, rect, sheet, slab } from './kit.ts';
import { hash } from './masonry.ts';
import { GL, L, litGlass } from './mats.ts';

/** Height of the pavement in front of the doors. */
export const PAVE = 0.15;
/** An opening: left, sill, right, head. */
export type Hole = [number, number, number, number];
export interface Fill { /** window frames */ frame: number; /** stone or brick of the jambs, the wall's own by default */ jamb?: number; depth?: number; /** panes across and up */ nu?: number; nv?: number; /** glass, by lot if left out */ glass?: number; seed?: number; bar?: number; /** height of a projecting sill, 0 = none */ sill?: number; /** material of the sill */ stone?: number }

/** Walls that look one way: 's' and 'n' at z = `at` from x = a to b, 'e' and 'w' at x = `at` from z = a to b (a < b). */
export const side = (way: 's' | 'n' | 'e' | 'w', at: number, a: number, b: number): Face => (way === 's' ? Face.from(a, at, b, at) : way === 'n' ? Face.from(b, at, a, at) : way === 'e' ? Face.from(at, b, at, a) : Face.from(at, a, at, b));
/** Openings of the same width round several axes, in several rows. */
export const grid = (axes: readonly number[], w: number, rows: readonly (readonly [number, number])[]): Hole[] => axes.flatMap((c) => rows.map(([a, b]): Hole => [c - w / 2, a, c + w / 2, b]));

/** What is in an opening: jambs, glass, glazing bars. Whoever stands below sees no sill that lies higher than the eye, so it has no face there. */
export function pane(g: Geo, hi: boolean, f: Face, [a, v0, b, v1]: Hole, o: Fill & { wall: number }): void {
  const { frame, jamb = o.wall, depth: D = 0.3, nu = 2, nv = 2, seed = 0, bar = 0.05, sill = 0 } = o; g.use(o.glass ?? litGlass(hash(a + seed, v0 + f.o[0] + f.o[2]))); if (!hi) { plain(g, f, v0, v1, a, b, 0.09); return; }
  plain(g, f, v0, v1, a, b, -D); g.use(jamb); g.quad(f.p(a, v0, 0), f.p(a, v0, -D), f.p(a, v1, -D), f.p(a, v1, 0)); g.quad(f.p(b, v0, -D), f.p(b, v0, 0), f.p(b, v1, 0), f.p(b, v1, -D)); g.quad(f.p(a, v1, -D), f.p(b, v1, -D), f.p(b, v1, 0), f.p(a, v1, 0)); if (v0 < 9) g.quad(f.p(a, v0, 0), f.p(b, v0, 0), f.p(b, v0, -D), f.p(a, v0, -D));
  g.use(frame); const z = 0.03 - D; for (let i = 0; i <= nu; i++) { const u = a + ((b - a) * i) / nu, l = i ? (i < nu ? bar / 2 : bar) : 0, r = i < nu ? (i ? bar / 2 : bar) : 0; plain(g, f, v0, v1, u - l, u + r, z); } for (let i = 0; i <= nv; i++) { const v = v0 + ((v1 - v0) * i) / nv, l = i ? (i < nv ? bar / 2 : bar) : 0, r = i < nv ? (i ? bar / 2 : bar) : 0; plain(g, f, v - l, v + r, a, b, z + 0.004); }
  if (sill) { g.use(o.stone ?? jamb); slab(g, f, a - 0.12, v0 - sill, b + 0.12, v0, 0, 0.1, 'lr'); }
}
/** Wall between two heights with its windows. */
export function windows(g: Geo, hi: boolean, f: Face, u0: number, v0: number, u1: number, v1: number, wall: number, holes: readonly Hole[], o: Fill, d = 0): void {
  g.use(wall); sheet(g, f, rect(u0, v0, u1, v1), hi ? holes.map((h) => rect(...h)) : [], d); const q = d ? f.sub(0, f.len, 0, d) : f; for (const h of holes) pane(g, hi, q, h, { wall, ...o });
}

export interface Bay { u0: number; u1: number; /** head */ h: number; kind: 'shop' | 'doors' | 'gate' | 'open'; /** sill of a shop window */ foot?: number; /** panes or leaves */ n?: number }
/** The foot of a wall up to v1, piers and lintels between openings that reach the pavement: shop windows, doors, a gate for cars; 'open' leaves the hole to the caller. */
export function street(g: Geo, hi: boolean, f: Face, v1: number, bays: readonly Bay[], wall: number, o: { frame: number; glass?: number; depth?: number; u0?: number; u1?: number; pull?: number; jamb?: number }): void {
  const { frame, glass = GL.lobby, depth: D = 0.35, u0 = 0, u1 = f.len, pull = L.alu, jamb = wall } = o; let u = u0; g.use(wall); if (!hi) { plain(g, f, 0, v1, u0, u1); for (const b of bays) { if (b.kind === 'open') continue; g.use(b.kind === 'gate' ? L.frameDark : glass); plain(g, f, PAVE, b.h, b.u0, b.u1, 0.09); } return; }
  for (const b of bays) { g.use(wall); if (b.u0 - u > 0.01) plain(g, f, 0, v1, u, b.u0); if (v1 - b.h > 0.01) plain(g, f, b.h, v1, b.u0, b.u1); u = b.u1; } if (u1 - u > 0.01) plain(g, f, 0, v1, u, u1);
  for (const b of bays) {
    if (b.kind === 'open') continue; const { h, kind, foot = 0.55, n = Math.max(1, Math.round((b.u1 - b.u0) / 1.7)) } = b, back = kind === 'gate' ? 3 : D; g.use(jamb); for (const [x, s] of [[b.u0, 1], [b.u1, -1]] as const) { const p = s > 0 ? [0, -back] : [-back, 0]; g.quad(f.p(x, 0, p[0]!), f.p(x, 0, p[1]!), f.p(x, h, p[1]!), f.p(x, h, p[0]!)); } g.quad(f.p(b.u0, h, -back), f.p(b.u1, h, -back), f.p(b.u1, h, 0), f.p(b.u0, h, 0));
    if (kind === 'gate') { g.use(L.frameDark); plain(g, f, 0, h, b.u0, b.u1, -back); g.use(frame); for (let v = 0.4; v < h; v += 0.45) plain(g, f, v, v + 0.05, b.u0, b.u1, 0.02 - back); continue; }
    if (kind === 'doors') { const w = (b.u1 - b.u0) / n; doors(g, f.sub(0, f.len, PAVE), b.u0, b.u1, h - PAVE, Math.max(2, Math.round(w > 1.2 ? n * 2 : n)), { frame, glass, pull, d: -D, transom: h > 2.9 ? h - PAVE - 2.3 : 0, lite: true }); continue; }
    g.use(jamb); plain(g, f, 0, foot, b.u0, b.u1, -0.06); g.quad(f.p(b.u0, foot, -0.06), f.p(b.u1, foot, -0.06), f.p(b.u1, foot, -D), f.p(b.u0, foot, -D)); g.use(glass); plain(g, f, foot, h, b.u0, b.u1, -D); g.use(frame); const z = -D;
    for (let i = 0; i <= n; i++) { const x = b.u0 + ((b.u1 - b.u0) * i) / n, l = i ? 0.04 : 0, r = i < n ? 0.04 : 0; slab(g, f, x - l, foot, x + r, h, z, z + 0.07, 'tb'); } for (const v of [foot, h - 0.75, h - 0.08]) slab(g, f, b.u0, v, b.u1, v + 0.08, z, z + 0.06, 'lr');
  }
}
