/** Things that stand in front of landmarks: flags, lattice railings, planters. Built to be cheap; street furniture proper lives in ../props. */
import type { Geo, V2, V3 } from '../../core/geo.ts';
import { defineMaterial } from '../../core/materials.ts';
import { Face, beam, boss, rect, sheet, slab, text } from './kit.ts';
import { L, M } from './mats.ts';
import { hang, type FlagKind } from '../../shared/flags.ts';

const POLE = defineMaterial('lm.flag.pole', { color: [0.78, 0.78, 0.76], rough: 0.4, metal: 0.4 });
const CEDAR = defineMaterial('lm.dress.cedar', { color: [0.62, 0.42, 0.24], rough: 0.8, tex: 'wood_planks' }), LEAVES = defineMaterial('lm.dress.leaves', { color: [0.17, 0.3, 0.1], rough: 0.95, tex: 'grass' });

/** A flag whose edge at the pole runs from `foot` upwards: Canada's, the City's or another of shared/flags.ts. h = height of the cloth. The cloth itself is drawn by world/flags.ts and flies by the wind of the city, so a way to fly (`_dir`) is no longer asked for. */
export function flag(g: Geo, foot: V3, _dir: V2, h: number, kind: FlagKind, up: V3 = [0, 1, 0], _droop = 0): void { hang(g, { at: [...foot], h, kind, up: [...up] }); }
/** Flag on a short upright pole, as on the terrace of the market. */
export function flagOnPole(g: Geo, x: number, y: number, z: number, H: number, h: number, dir: V2, kind: FlagKind): void { g.use(POLE); g.cylinder([x, y, z], [x, y + H, z], 0.035, 0.028, 6, 'top'); flag(g, [x, y + H - h - 0.08, z], dir, h, kind); }

/** Railing of crossed bars between posts with raking struts on the inner side (left of the walking direction). */
export function lattice(g: Geo, path: number[], y: number, h: number, metal: number, o: { cell?: number; post?: number; strut?: boolean; lo?: boolean } = {}): void {
  const { cell = 0.6, post = 2.4, strut = true, lo = false } = o; g.use(metal);
  for (let i = 0; i + 3 < path.length; i += 2) {
    const f = Face.from(path[i]!, path[i + 1]!, path[i + 2]!, path[i + 3]!, y), L = f.len; if (L < 0.05) continue;
    beam(g, f.p(0, h - 0.035, 0), f.p(L, h - 0.035, 0), 0.09, 0.07, [0, 1, 0], false); if (lo) continue;
    beam(g, f.p(0, 0.13, 0), f.p(L, 0.13, 0), 0.05, 0.05, [0, 1, 0], false); const n = Math.max(1, Math.round(L / cell)), c = L / n, w = 0.022;
    for (let k = 0; k < n; k++) for (const s of [0, 1]) { const a = (k + s) * c, b = (k + 1 - s) * c; g.quad2(f.p(a - w, 0.15, 0), f.p(a + w, 0.15, 0), f.p(b + w, h - 0.07, 0), f.p(b - w, h - 0.07, 0)); }
    const m = Math.max(1, Math.round(L / post)); for (let k = i ? 1 : 0; k <= m; k++) { const u = (k / m) * L, p = f.p(u, h / 2, 0); g.box(p[0], p[1], p[2], 0.075, h, 0.075, 'yY'); if (strut && L > 1.2) g.quad2(f.p(u, h * 0.62, -0.04), f.p(u, h * 0.5, -0.04), f.p(u, 0.02, -0.5), f.p(u, 0.14, -0.5)); }
  }
}
/** Same line as a wall for walkers: thin closed ring round a railing (local coordinates). */
export const railRing = (x0: number, z0: number, x1: number, z1: number, t = 0.07): number[] => { const l = Math.hypot(x1 - x0, z1 - z0) || 1, nx = (-(z1 - z0) / l) * t, nz = ((x1 - x0) / l) * t; return [x0 - nx, z0 - nz, x0 + nx, z0 + nz, x1 + nx, z1 + nz, x1 - nx, z1 - nz].reduce<number[]>((o, _, i, a) => (i % 2 ? o : [...o, a[i]!, a[i + 1]!]), []); };

/** Wooden box with something green in it. */
export function planter(g: Geo, x: number, y: number, z: number, s: number, h: number, leaf = 0.7, mat = CEDAR): void {
  g.use(mat); g.box(x, y + h / 2, z, s, h, s, 'yY'); g.use(M.soil); g.quad([x - s / 2, y + h - 0.05, z + s / 2], [x + s / 2, y + h - 0.05, z + s / 2], [x + s / 2, y + h - 0.05, z - s / 2], [x - s / 2, y + h - 0.05, z - s / 2]); g.use(LEAVES); if (leaf) g.ellipsoid([x, y + h + leaf * 0.32, z], [s * 0.52, leaf * 0.5, s * 0.52], 7, 5);
}
/** Flat signboard with a rim, standing `d` in front of the face. */
export function board(g: Geo, f: Face, u0: number, v0: number, u1: number, v1: number, field: number, rim: number, d = 0.1, t = 0.09): void { g.use(rim); slab(g, f, u0, v0, u1, v1, 0, d); g.use(field); sheet(g, f, [[u0 + t, v0 + t], [u1 - t, v0 + t], [u1 - t, v1 - t], [u0 + t, v1 - t]], [], d + 0.015); }

const PLAQUE = defineMaterial('lm.dress.plaque', { color: [0.05, 0.12, 0.3], rough: 0.45 });
/** Blue heritage plaque on its post: names in gold, small print below. `q` = a face as wide as the plaque (0.9 m) at pavement level. */
export function plaque(g: Geo, q: Face, lines: string[]): void {
  g.use(L.alu); { const p = q.p(q.len / 2, 0, -0.06); g.box(p[0], 1, p[2], 0.07, 1.8, 0.07, 'y'); } g.use(L.brass); boss(g, q, rect(0, 1.25, q.len, 2.05), -0.03, 0); boss(g, q.back(-0.03), rect(0, 1.25, q.len, 2.05), 0, 0.004); g.use(PLAQUE); sheet(g, q, rect(0.03, 1.28, q.len - 0.03, 2.02), [], 0.006);
  lines.forEach((t, i) => { const last = i === lines.length - 1; text(g, q, t, q.len / 2, 1.86 - i * 0.1, last ? 0.05 : 0.065, { center: true, weight: 0.13, d: 0.012, face: L.brass, sx: 0.8 }); }); const n = 8 - lines.length; g.use(L.brass); for (let i = 0; i < n; i++) slab(g, q, 0.1, 1.345 + (n - 1 - i) * 0.045, q.len - (i === n - 1 ? 0.4 : 0.1), 1.36 + (n - 1 - i) * 0.045, 0.006, 0.012, 'lrtb');
}
