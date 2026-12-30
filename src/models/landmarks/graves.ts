/**
 * Gravestones of the two old cemeteries above the Don: thirteen shapes as they were set between 1850 and our time, without names, in rows between the lanes and only where the ground is level, for a
 * landmark does not know the land it stands on. Lanes and outlines after OpenStreetMap (ODbL); which stone stands where is made up. tools/valley/groves.ts plants the old trees between them.
 */
import { Geo, rng, type V2, type V3 } from '../../core/geo.ts';
import { defineMaterial } from '../../core/materials.ts';
import { cross } from './church-kit.ts';
import { arch, clean, Face, inset, rect, slab } from './kit.ts';
import { LAWN, ringed, screen } from './strip-kit.ts';
import type { Piece } from './types.ts';

const m = (n: string, color: V3, rough: number, tex: 'marble' | 'limestone' | 'granite'): number => defineMaterial(`strip.grave.${n}`, { color, rough, tex });
const MARBLE = m('marble', [0.62, 0.615, 0.59], 0.85, 'marble'), LIME = m('limestone', [0.46, 0.445, 0.4], 0.92, 'limestone'), GREY = m('granite', [0.42, 0.425, 0.43], 0.6, 'granite'), ROSE = m('granite.rose', [0.43, 0.265, 0.23], 0.42, 'granite'), BLACK = m('granite.black', [0.1, 0.1, 0.108], 0.3, 'granite'), INK = defineMaterial('strip.grave.ink', { color: [0.2, 0.19, 0.18], rough: 0.95 });

/** A stone: how wide it is, from where on the plain model does, how far it is seen. It looks to +z and stands on y = 0. */
interface Stone { id: string; wide: number; near: number; far: number; draw(g: Geo, hi: boolean): void }
const front = (w: number, t: number): Face => Face.from(-w / 2, t / 2, w / 2, t / 2);
/** Lines of writing as one sees them from the lane: grey strokes, nothing to read. */
const lines = (g: Geo, f: Face, v1: number, w: number, n: number, d = 0.004): void => { g.use(INK); for (let i = 0; i < n; i++) { const k = w * (i ? 0.62 + 0.38 * Math.abs(Math.sin(i * 2.7)) : 0.9), h = i ? 0.022 : 0.045, v = v1 - i * 0.075; slab(g, f, f.len / 2 - k / 2, v, f.len / 2 + k / 2, v + h, d, d, 'lrtb'); } };
/** Upright slab with a round, flat-arched, pointed or level head, on a base or straight out of the lawn. */
function tablet(g: Geo, hi: boolean, mat: number, w: number, h: number, t: number, head: 'round' | 'low' | 'point' | 'level', base = 0): void {
  g.use(mat); if (base) g.box(0, base / 2 - 0.05, 0, w + 0.24, base + 0.1, t + 0.18, 'y'); const f = front(w, t), y = base - 0.1 * (base ? 0 : 1), n = hi ? 8 : 2, top = base + h, p: V2[] = head === 'point' ? [[0, y], [w, y], [w, top - w * 0.8], ...(hi ? [[w * 0.93, top - w * 0.42], [w * 0.76, top - w * 0.16]] as V2[] : []), [w / 2, top], ...(hi ? [[w * 0.24, top - w * 0.16], [w * 0.07, top - w * 0.42]] as V2[] : []), [0, top - w * 0.8]] : head === 'level' ? rect(0, y, w, top) : arch(0, y, w, top - (head === 'round' ? w * 0.499 : w * 0.16), head === 'round' ? w * 0.499 : w * 0.16, n);
  screen(g, f, p, [], t, -t / 2); if (!hi) return; if (head !== 'level' && mat !== GREY) { g.use(INK); const q = inset(p, 0.05); for (let i = 0; i < q.length; i++) { const a = q[i]!, b = q[(i + 1) % q.length]!, l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 0.02 || a[1] < y + 0.2 || b[1] < y + 0.2) continue; const x = (-(b[1] - a[1]) / l) * 0.008, z = ((b[0] - a[0]) / l) * 0.008; g.quad(f.p(a[0], a[1], 0.003), f.p(b[0], b[1], 0.003), f.p(b[0] + x, b[1] + z, 0.003), f.p(a[0] + x, a[1] + z, 0.003)); } }
  lines(g, f, top - (head === 'point' ? w * 0.62 : head === 'round' ? w * 0.42 : 0.2), w * 0.66, head === 'level' || head === 'low' ? 4 : 6);
}
/** Square blocks on top of each other, each [half width, height]; returns where the top is. */
const tower = (g: Geo, b: readonly V2[], y = -0.05): number => { for (const [r, h] of b) { g.box(0, y + h / 2, 0, r * 2, h, r * 2, 'y'); y += h; } return y; };
function obelisk(g: Geo, hi: boolean, mat: number, h: number): void {
  const r = h * 0.085, y = (g.use(mat), tower(g, hi ? [[r * 2.2, 0.27], [r * 1.75, 0.2], [r * 1.4, h * 0.2], [r * 1.6, 0.07]] : [[r * 2, 0.4], [r * 1.4, h * 0.23]])), a = r, b = r * 0.62, tip = h, k = tip - r * 1.5, ring = (q: number, v: number): V3[] => [[-q, v, q], [q, v, q], [q, v, -q], [-q, v, -q]], A = ring(a, y), B = ring(b, k);
  for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; g.quad(A[i]!, A[j]!, B[j]!, B[i]!); g.face3(B[i]!, B[j]!, [0, tip, 0]); } if (hi) lines(g, front(r * 2.8, r * 2.8), 0.4 + h * 0.15, r * 1.9, 5);
}
const STONES: readonly Stone[] = [
  { id: 'round', wide: 0.56, near: 24, far: 130, draw: (g, hi) => tablet(g, hi, MARBLE, 0.56, 0.92, 0.08, 'round') },
  { id: 'point', wide: 0.62, near: 24, far: 140, draw: (g, hi) => tablet(g, hi, MARBLE, 0.62, 1.15, 0.12, 'point', hi ? 0.16 : 0) },
  { id: 'lime', wide: 0.7, near: 24, far: 130, draw: (g, hi) => tablet(g, hi, LIME, 0.66, 1.0, 0.1, 'low') },
  { id: 'grey', wide: 1.1, near: 24, far: 140, draw: (g, hi) => tablet(g, hi, GREY, 0.86, 0.68, 0.2, 'low', 0.18) },
  { id: 'rose', wide: 1.4, near: 24, far: 150, draw: (g, hi) => tablet(g, hi, ROSE, 1.15, 0.85, 0.24, 'low', 0.26) },
  { id: 'black', wide: 1.2, near: 24, far: 140, draw: (g, hi) => tablet(g, hi, BLACK, 0.95, 0.75, 0.16, 'level', 0.17) },
  { id: 'desk', wide: 0.7, near: 18, far: 80, draw: (g) => { const f = front(0.62, 0.34), h = 0.34; g.use(GREY); g.quad(f.p(0, -0.05), f.p(0.62, -0.05), f.p(0.62, 0.1), f.p(0, 0.1)); g.quad(f.p(0, 0.1), f.p(0.62, 0.1), f.p(0.62, h, -0.22), f.p(0, h, -0.22)); g.quad(f.p(0, h, -0.22), f.p(0.62, h, -0.22), f.p(0.62, h, -0.34), f.p(0, h, -0.34)); g.quad(f.p(0.62, -0.05, -0.34), f.p(0, -0.05, -0.34), f.p(0, h, -0.34), f.p(0.62, h, -0.34)); for (const [u, s] of [[0, 1], [0.62, -1]] as const) { const q = [f.p(u, -0.05, -0.34), f.p(u, -0.05), f.p(u, 0.1), f.p(u, h, -0.22), f.p(u, h, -0.34)]; if (s < 0) q.reverse(); for (let i = 1; i < 4; i++) g.face3(q[0]!, q[i]!, q[i + 1]!); } } },
  { id: 'ledger', wide: 0.9, near: 18, far: 80, draw: (g) => { g.use(LIME); g.box(0, 0.05, 0.9, 0.86, 0.2, 1.86, 'y'); } },
  { id: 'cross', wide: 0.9, near: 30, far: 260, draw: (g, hi) => { g.use(LIME); const y = tower(g, hi ? [[0.45, 0.2], [0.34, 0.18], [0.24, 0.18]] : [[0.4, 0.5]]); cross(g, Face.from(-0.5, 0.07, 0.5, 0.07), 0.5, y - 0.02, 0, 1.35, LIME, { t: 0.15 }); } },
  { id: 'celtic', wide: 1, near: 34, far: 300, draw: (g, hi) => { g.use(GREY); const y = tower(g, hi ? [[0.5, 0.24], [0.38, 0.36]] : [[0.45, 0.55]]); const f = Face.from(-0.6, 0.1, 0.6, 0.1); if (hi) ringed(g, f, 0.6, y - 0.02, 0, 1.95, GREY, 0.2); else cross(g, f, 0.6, y - 0.02, 0, 1.95, GREY, { t: 0.2 }); } },
  { id: 'obelisk', wide: 1.1, near: 34, far: 380, draw: (g, hi) => obelisk(g, hi, GREY, 3.1) },
  { id: 'obelisk.rose', wide: 1.5, near: 40, far: 420, draw: (g, hi) => obelisk(g, hi, ROSE, 4.4) },
  { id: 'urn', wide: 0.95, near: 30, far: 300, draw: (g, hi) => { g.use(MARBLE); const y = tower(g, hi ? [[0.45, 0.24], [0.34, 0.2], [0.26, 0.82], [0.33, 0.09]] : [[0.4, 0.4], [0.27, 0.95]]); g.lathe(0, 0, hi ? [[0.13, y], [0.07, y + 0.1], [0.06, y + 0.16], [0.17, y + 0.32], [0.2, y + 0.48], [0.13, y + 0.6], [0.16, y + 0.64], [0.05, y + 0.76], [0, y + 0.84]] : [[0.08, y], [0.2, y + 0.45], [0, y + 0.8]], hi ? 9 : 5); if (hi) lines(g, front(0.52, 0.52), 1.02, 0.36, 5); } },
  { id: 'chest', wide: 1.3, near: 26, far: 170, draw: (g, hi) => { g.use(LIME); const z0 = -0.95, z1 = 0.95; g.box(0, 0.06, 0, 1.24, 0.22, 2.2, 'y'); g.box(0, 0.45, 0, 0.86, 0.6, 1.8, 'yY'); g.box(0, 0.81, 0, 1.08, 0.13, 2.04); if (hi) for (const x of [-0.43, 0.43]) for (const z of [z0 + 0.1, 0, z1 - 0.1]) g.box(x, 0.45, z, 0.1, 0.58, 0.16, 'yY'); } },
];
const SMALL = [0, 0, 0, 1, 1, 2, 2, 3, 3, 3, 4, 5, 6, 6, 7], TALL = [8, 8, 8, 9, 10, 10, 10, 11, 12, 12, 13, 13];

/** Where one stands: which stone, x, z, turn. */
export type Spot = readonly [kind: number, x: number, z: number, yaw: number];
/** A field of graves: level ground, which way the stones look, metres from row to row and from stone to stone, how many of the places are taken, how many of those carry a monument. */
export interface Plot { ring: number[]; yaw: number; row?: number; gap?: number; full?: number; rich?: number }
/** A cemetery as somebody has laid it out: `lanes` = half a width and a line, `rooms` = rings that stay free, `trunks` = x, z of old trees that stand where a stone would be. */
export interface Yard { plots: readonly Plot[]; lanes: readonly number[][]; rooms: readonly number[][]; trunks?: readonly (readonly [number, number])[]; seed: number }
export const inRing = (r: readonly number[], x: number, z: number): boolean => { let c = false; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if (r[i + 1]! > z !== r[j + 1]! > z && x < ((r[j]! - r[i]!) * (z - r[i + 1]!)) / (r[j + 1]! - r[i + 1]!) + r[i]!) c = !c; return c; };
/** Metres from a point to the edge of the nearest lane. */
export const toLane = (y: Yard, x: number, z: number): number => { let d = Infinity; for (const l of y.lanes) for (let i = 1; i + 3 < l.length; i += 2) { const ax = l[i]!, az = l[i + 1]!, dx = l[i + 2]! - ax, dz = l[i + 3]! - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))); d = Math.min(d, Math.hypot(x - ax - dx * t, z - az - dz * t) - l[0]!); } return d; };

export function sow(y: Yard): Spot[] {
  const out: Spot[] = []; y.plots.forEach((p, k) => {
    const r = rng(y.seed + k * 97), row = p.row ?? 3.6, gap = p.gap ?? 2.2, full = p.full ?? 0.52, rich = p.rich ?? 0.12, nx = Math.sin(p.yaw), nz = Math.cos(p.yaw), ux = nz, uz = -nx; let a0 = Infinity, a1 = -Infinity, b0 = Infinity, b1 = -Infinity;
    for (let i = 0; i < p.ring.length; i += 2) { const a = p.ring[i]! * ux + p.ring[i + 1]! * uz, b = p.ring[i]! * nx + p.ring[i + 1]! * nz; a0 = Math.min(a0, a); a1 = Math.max(a1, a); b0 = Math.min(b0, b); b1 = Math.max(b1, b); }
    for (let b = b0 + row * 0.6; b < b1; b += row) for (let a = a0 + r() * gap; a < a1; ) {
      const big = r() < rich, l = big ? TALL : SMALL, kind = l[Math.floor(r() * l.length)]!, w = STONES[kind]!.wide / 2, o = (r() - 0.5) * 0.3, x = a * ux + (b + o) * nx, z = a * uz + (b + o) * nz, there = r() < full; a += gap * (0.75 + r() * 0.55) + (big ? 1.3 : 0);
      if (!there || !inRing(p.ring, x, z) || y.rooms.some((q) => inRing(q, x, z)) || toLane(y, x, z) < w + 0.7) continue; const last = out[out.length - 1]; if (last && Math.hypot(last[1] - x, last[2] - z) < w + STONES[last[0]]!.wide / 2 + 0.25) continue;
      out.push([kind, x, z, p.yaw + (r() - 0.5) * 0.07 + (kind !== 7 && r() < 0.06 ? Math.PI : 0)]);
    }
  }); return y.trunks ? out.filter(([, x, z]) => !y.trunks!.some(([u, v]) => Math.hypot(u - x, v - z) < 1.1)) : out;
}
/** The stones as pieces of a landmark whose middle is at ox, oz, and what one bumps into. */
export function stones(at: readonly Spot[], ox: number, oz: number, tag: string): { pieces: Piece[]; loose: [number, number, number][] } {
  const pieces = STONES.flatMap((s, k): Piece[] => { const l = at.filter((q) => q[0] === k); if (!l.length) return []; const [hi, lo] = [true, false].map((near) => { const g = new Geo(); s.draw(g, near); return clean(g); }) as [Geo, Geo]; return [{ id: `grave.${tag}.${s.id}`, lods: lo.idx.length < hi.idx.length ? [hi, lo] : [hi], ...(lo.idx.length < hi.idx.length ? { lodDist: [s.near] } : {}), maxDist: s.far, at: l.map(([, x, z, yaw]) => [x - ox, LAWN, z - oz, yaw] as const) }]; });
  return { pieces, loose: at.filter((q) => q[0] !== 7).map(([k, x, z]) => [x, z, Math.min(0.55, STONES[k]!.wide * 0.42)]) };
}
export const STONE_KINDS = STONES;

