/**
 * Stone parts the classical fronts have in common: sash windows, Corinthian capitals of pilasters, brackets, finials, shells, garlands. `classic(S)` binds
 * them to the stones of one building.
 */
import type { Geo, V3 } from '../../core/geo.ts';
import { Face, TAU, band, inset, lerp, rect, reveal, sheet, slab } from './kit.ts';
import { litGlass } from './mats.ts';

export interface Stone { /** walls */ stone: number; /** mouldings, weathered */ worn: number; /** carving in the shade, soot */ soot: number; /** window frames */ frame: number }
export interface SashSpec { /** width of the architrave */ frame?: number; /** height of frieze and cornice above the opening */ hood?: number; sill?: boolean; mat?: number; seed?: number; /** glazing bars: panes across, panes up in each half */ panes?: [number, number]; /** recess of the glass */ depth?: number }

export const hash = (a: number, b: number): number => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };

/** Curling leaf out of the plane of a face: up along the bell of the capital, over, and down to its tip, so the tips catch the light. */
export function leaf(g: Geo, P: (a: number, v: number, o: number) => V3, a: number, v: number, w: number, h: number, o: number): void {
  g.quad2(P(a - w, v, o + 0.02), P(a + w, v, o + 0.02), P(a + w * 0.86, v + h * 0.94, o + 0.06), P(a - w * 0.86, v + h * 0.94, o + 0.06));
  g.quad2(P(a - w * 0.5, v + h * 0.78, o + 0.06 + h * 0.34), P(a + w * 0.5, v + h * 0.78, o + 0.06 + h * 0.34), P(a + w * 0.86, v + h * 0.94, o + 0.06), P(a - w * 0.86, v + h * 0.94, o + 0.06));
}
/** Brackets (or dentils) under a cornice along an open or closed path, `step` apart. */
export function modillions(g: Geo, path: number[], closed: boolean, y: number, d0: number, d1: number, h: number, w: number, step: number, skip = 't'): void {
  const n = path.length / 2; for (let i = 0; i < (closed ? n : n - 1); i++) { const j = (i + 1) % n, f = Face.from(path[i * 2]!, path[i * 2 + 1]!, path[j * 2]!, path[j * 2 + 1]!, y); if (f.len < step) continue; const k = Math.max(1, Math.round(f.len / step)); for (let q = 0; q < k; q++) { const u = ((q + 0.5) / k) * f.len; slab(g, f, u - w / 2, 0, u + w / 2, h, d0, d1, skip); } }
}
/** Half a lump of stone standing out of a face at depth d: ru wide, rv high, rd deep (half sizes). All carving is made of these; 3n triangles. */
export function lump(g: Geo, f: Face, u: number, v: number, d: number, ru: number, rv: number, rd: number, n = 6): void {
  const at = (a: number, e: number): number => { const x = Math.cos(a) * Math.cos(e), y = Math.sin(a) * Math.cos(e), z = Math.sin(e), k = Math.hypot(x / ru, y / rv, z / rd), nu = x / ru / k, nv = y / rv / k, nd = z / rd / k; return g.v(f.p(u + x * ru, v + y * rv, d + z * rd), [f.ux * nu + f.nx * nd, nv, f.uz * nu + f.nz * nd], u + x * ru, v + y * rv); };
  const row = (e: number): number[] => Array.from({ length: n }, (_, i) => at((i / n) * TAU, e)), a = row(0), b = row(0.95), top = at(0, Math.PI / 2); for (let i = 0; i < n; i++) { const j = (i + 1) % n; g.tri(a[i]!, a[j]!, b[j]!); g.tri(a[i]!, b[j]!, b[i]!); g.tri(b[i]!, b[j]!, top); }
}
/** Hanging carved garland of fruit and leaves, w wide, from v1 down to v0, on the plane d. Lumps, not a copy of any carving. */
export function garland(g: Geo, f: Face, uc: number, v0: number, v1: number, w: number, d: number): void {
  const n = Math.max(3, Math.round((v1 - v0) / (w * 0.62))); for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, k = 0.55 + 0.45 * Math.sin(Math.PI * Math.min(1, t * 1.25 + 0.1)), s = i % 2 ? 1 : -1, v = lerp(v1, v0, t), r = w * 0.5 * k; lump(g, f, uc + s * w * 0.12 * k, v, d, r, ((v1 - v0) / n) * 0.72, r * 0.6); }
}

export function classic(S: Stone) {
  /** Sash window in its stone frame; `hood` puts a frieze and cornice above. */
  function sash(g: Geo, f: Face, uc: number, w: number, v0: number, v1: number, hi: boolean, o: SashSpec = {}): void {
    const { frame = 0.2, hood = 0, sill = true, mat = S.stone, seed = uc, panes = [3, 2], depth: D = 0.24 } = o, loop = rect(uc - w / 2, v0, uc + w / 2, v1), glass = litGlass(hash(seed, v0)); if (!hi) { g.use(glass); sheet(g, f, loop, [], 0.04); if (hood) { g.use(mat); slab(g, f, uc - w / 2 - 0.35, v1 + hood - 0.2, uc + w / 2 + 0.35, v1 + hood, 0, 0.3); } return; }
    g.use(mat); reveal(g, f, loop, 0, -D); g.use(glass); sheet(g, f, loop, [], -D); g.use(S.frame); band(g, f, loop, inset(loop, 0.07), 0.05 - D); const vm = (v0 + v1) / 2, q = (u0: number, a: number, u1: number, b: number, d = 0.03) => g.quad(f.p(u0, a, d - D), f.p(u1, a, d - D), f.p(u1, b, d - D), f.p(u0, b, d - D)); q(uc - w / 2, vm - 0.035, uc + w / 2, vm + 0.035, 0.06);
    for (let i = 1; i < panes[0]; i++) { const u = uc - w / 2 + (w * i) / panes[0]; q(u - 0.013, v0, u + 0.013, v1); } for (let i = 1; i < panes[1] * 2; i++) { if (i === panes[1]) continue; const v = lerp(v0, v1, i / (panes[1] * 2)); q(uc - w / 2, v - 0.013, uc + w / 2, v + 0.013); }
    g.use(mat); if (frame) { for (const s of [-1, 1]) { const a = uc + s * (w / 2 + frame / 2); slab(g, f, a - frame / 2, v0, a + frame / 2, v1 + frame, 0, 0.07, 'tb'); } slab(g, f, uc - w / 2, v1, uc + w / 2, v1 + frame, 0, 0.07, 'lr'); }
    if (sill) slab(g, f, uc - w / 2 - frame - 0.06, v0 - 0.16, uc + w / 2 + frame + 0.06, v0, 0, 0.16, 'lr'); if (hood) { slab(g, f, uc - w / 2 - frame + 0.02, v1 + frame, uc + w / 2 + frame - 0.02, v1 + hood - 0.2, 0, 0.09, 'tb'); g.use(S.worn); slab(g, f, uc - w / 2 - frame - 0.12, v1 + hood - 0.2, uc + w / 2 + frame + 0.12, v1 + hood, 0, 0.3); }
  }
  /** Flat Corinthian capital of a pilaster, w wide, standing d in front of the wall. */
  function capital(g: Geo, f: Face, uc: number, w: number, v: number, h: number, d: number, hi: boolean, mat = S.worn, /** knobs at its two corners */ knobs = true): void {
    g.use(mat); const k = w / 2, e = Math.min(0.1, w * 0.12); g.quad(f.p(uc - k, v, d), f.p(uc + k, v, d), f.p(uc + k + e, v + h * 0.84, d + e * 1.2), f.p(uc - k - e, v + h * 0.84, d + e * 1.2));
    for (const s of [-1, 1]) { const a = f.p(uc + s * k, v, d), b = f.p(uc + s * k, v, 0), c = f.p(uc + s * (k + e), v + h * 0.84, 0), q = f.p(uc + s * (k + e), v + h * 0.84, d + e * 1.2); if (s > 0) g.quad(a, b, c, q); else g.quad(b, a, q, c); } slab(g, f, uc - k - e * 1.6, v + h * 0.84, uc + k + e * 1.6, v + h, 0, d + e * 1.8); if (!hi) return;
    const P = (a: number, y: number, o: number): V3 => f.p(a, y, d + o); for (const [n, y, o] of [[4, 0, 0], [3, 0.36, 0.045]] as const) for (let i = 0; i < n; i++) leaf(g, P, uc + (i - (n - 1) / 2) * (w / n) * 1.05, v + h * y, (w / n) * 0.42, h * 0.42, o * Math.min(1, h)); if (!knobs) return; const z = Math.min(0.17, h * 0.2); for (const s of [-1, 1]) { const c = f.p(uc + s * (k + e * 0.4), v + h * 0.72, d + e * 1.7); g.box(c[0], c[1], c[2], z, z * 1.1, z); }
  }
  /** Stone finial: pedestal, leaves, spike. */
  function finial(g: Geo, x: number, y: number, z: number, h: number, w: number, hi: boolean): void { g.use(S.worn); g.box(x, y + h * 0.17, z, w, h * 0.34, w, 'y'); if (hi) g.lathe(x, z, [[w * 0.5, y + h * 0.34], [w * 0.62, y + h * 0.46], [w * 0.36, y + h * 0.6], [w * 0.3, y + h * 0.62], [w * 0.4, y + h * 0.7], [w * 0.16, y + h * 0.86], [0, y + h]], 6); else g.lathe(x, z, [[w * 0.5, y + h * 0.34], [0, y + h]], 4); }
  /** Shell or palmette: five leaves spreading from a point. */
  function anthemion(g: Geo, f: Face, uc: number, v: number, h: number, d: number, mat = S.soot): void { g.use(mat); for (let i = -2; i <= 2; i++) { const a = i * 0.52, c = Math.cos(a), s = Math.sin(a), w = h * 0.19; g.quad2(f.p(uc + s * h * 0.15 - c * w * 0.5, v + c * h * 0.15 + s * w * 0.5, d), f.p(uc + s * h * 0.15 + c * w * 0.5, v + c * h * 0.15 - s * w * 0.5, d), f.p(uc + s * h + c * w, v + c * h - s * w, d + 0.06), f.p(uc + s * h - c * w, v + c * h + s * w, d + 0.06)); } }
  /** Panel of scrolls and leaves in low relief between u0 and u1, h high around v: a wave of lumps about the middle. */
  function scrolls(g: Geo, f: Face, u0: number, u1: number, v: number, h: number, d: number, mat = S.stone): void {
    g.use(mat); const L = u1 - u0, n = Math.max(2, Math.round(L / (h * 1.15))), a = L / n; for (let i = 0; i < n; i++) { const u = u0 + (i + 0.5) * a, s = i % 2 ? 1 : -1, r = Math.min(a, h) * 0.36; lump(g, f, u, v + s * h * 0.06, d, r, r, h * 0.14, 9); for (const q of [-1, 1]) lump(g, f, u + q * a * 0.42, v - q * s * h * 0.16, d, a * 0.22, h * 0.17, h * 0.12, 6); }
  }
  return { sash, capital, finial, anthemion, scrolls };
}

