/** What stands on the roofs of condos, offices and hospitals and shows from the CN Tower: pools, beds, pergolas, cranes for the window cleaners, helipads, red lamps. */
import { SOCK } from '../../shared/flags.ts';
import { defineMaterial, Emit } from '../../core/materials.ts';
import { m4, type V2, type V3 } from '../../core/geo.ts';
import type { Kit, PropSpec } from './kit.ts';
import { P } from './mats.ts';

const T = {
  // from the shallow end to the deep one, where fewer lamps are
  water: [0, 1, 2, 3, 4, 5].map((i) => { const t = i / 5; return defineMaterial(`roof.pool.${i}`, { color: [0.09 - 0.05 * t, 0.46 - 0.14 * t, 0.52 - 0.09 * t], rough: 0.08, coat: 1, emissive: [0.07 - 0.04 * t, 0.62 - 0.12 * t, 0.76 - 0.06 * t], emit: 0.62 - 0.3 * t, channel: Emit.Night }); }),
  deck: defineMaterial('roof.deck', { color: [0.5, 0.385, 0.27], rough: 0.75, tex: 'wood_planks', texSize: 2 }),
  leaf: defineMaterial('roof.leaf', { color: [0.13, 0.2, 0.065], rough: 0.95 }), leafPale: defineMaterial('roof.leaf.pale', { color: [0.26, 0.3, 0.12], rough: 0.95 }), leafDark: defineMaterial('roof.leaf.dark', { color: [0.075, 0.125, 0.05], rough: 0.95 }),
  corten: defineMaterial('roof.corten', { color: [0.31, 0.15, 0.085], rough: 0.85 }), pad: defineMaterial('roof.pad', { color: [0.15, 0.155, 0.16], rough: 0.85 }), padLine: defineMaterial('roof.pad.line', { color: [0.82, 0.82, 0.8], rough: 0.7 }), padRed: defineMaterial('roof.pad.red', { color: [0.6, 0.07, 0.06], rough: 0.7 }),
  rim: defineMaterial('roof.pad.lamp', { color: [0.08, 0.4, 0.2], rough: 0.4, emissive: [0.1, 1, 0.4], emit: 9, channel: Emit.Night, noSnow: true }),
};
/** Uneven heap of leaves: a low dome with a ragged rim. */
function shrub(k: Kit, x: number, y: number, z: number, r: number, h: number, mat: number, seed: number): void {
  const g = k.g, n = k.pick(9, 7, 5), m = k.pick(3, 2, 1), R = (i: number, j: number) => 1 + 0.2 * Math.sin(seed * 9.1 + i * 2.3 + j * 4.1) + 0.1 * Math.sin(seed * 3.3 + i * 5.7), b = g.use(mat).vertexCount;
  g.v([x, y + h, z], [0, 1, 0], 0, 0); for (let j = 1; j <= m; j++) for (let i = 0; i <= n; i++) { const a = ((i % n) / n) * Math.PI * 2 + seed, t = (j / m) * 1.5, q = Math.sin(t) * r * R(i % n, j), Y = Math.cos(t) * h; g.v([x + Math.cos(a) * q, y + Math.max(0, Y), z + Math.sin(a) * q], [Math.cos(a) * Math.sin(t), 0.35 + Math.cos(t), Math.sin(a) * Math.sin(t)], i, j); }
  for (let i = 0; i < n; i++) g.tri(b, b + 2 + i, b + 1 + i); for (let j = 1; j < m; j++) for (let i = 0; i < n; i++) { const p = b + 1 + (j - 1) * (n + 1) + i, q = p + n + 1; g.tri(p, p + 1, q + 1); g.tri(p, q + 1, q); }
}

/** The surface of the pool: strips that darken towards the deep end. */
function water(k: Kit, x0: number, x1: number, y: number, z0: number, z1: number, n: number): void { for (let i = 0; i < n; i++) { const a = x0 + ((x1 - x0) * i) / n, b = x0 + ((x1 - x0) * (i + 1)) / n; k.mat(T.water[Math.round((i * 5) / Math.max(1, n - 1))]!).g.quad([a, y, z1], [b, y, z1], [b, y, z0], [a, y, z0]); } }
/** Pool in a timber deck, 13 × 6.6 m, with a row of loungers along +Z and a rail around it. */
export const roof_pool: PropSpec = {
  lodDist: [45, 260], maxDist: 2800, solid: 0,
  build(k) {
    const L = 13, D = 6.6, H = 0.42, x0 = -5.1, x1 = 5.1, z0 = -2.55, z1 = 1.05, e = 0.3;
    if (!k.mid) { k.mat(T.deck).slab(0, 0, H - 0.06, 0, L, D, 0, 'y'); k.mat(P.white).slab(0, H - 0.2, H - 0.02, (z0 + z1) / 2, x1 - x0 + 2 * e, z1 - z0 + 2 * e, 0, 'y'); water(k, x0, x1, H + 0.03, z0, z1, 2); k.mat(P.clothCream); for (let i = 0; i < 6; i++) k.slab(-4.6 + i * 1.84, H - 0.06, H + 0.3, 2.3, 0.7, 1.5, 0, 'y'); return; }
    k.mat(T.deck); for (const [a, b, c, d] of [[-L / 2, L / 2, z1 + e, D / 2], [-L / 2, L / 2, -D / 2, z0 - e], [-L / 2, x0 - e, z0 - e, z1 + e], [x1 + e, L / 2, z0 - e, z1 + e]] as const) k.slab((a + b) / 2, 0, H, (c + d) / 2, b - a, d - c, 0, 'y');
    k.mat(P.white); for (const [a, b, c, d] of [[x0 - e, x1 + e, z1, z1 + e], [x0 - e, x1 + e, z0 - e, z0], [x0 - e, x0, z0, z1], [x1, x1 + e, z0, z1]] as const) k.slab((a + b) / 2, H - 0.12, H + 0.035, (c + d) / 2, b - a, d - c, 0.012);
    water(k, x0, x1, H - 0.09, z0, z1, 6);
    if (k.near) { k.mat(P.stainless); for (const x of [x1 - 0.9, x1 - 0.35]) k.tube(k.fillet([[x, H - 0.3, z1 - 0.25], [x, H + 0.75, z1 - 0.2], [x, H + 0.75, z1 + 0.3], [x, H, z1 + 0.34]], 0.2, 4), 0.022, 7); k.mat(P.white); for (let i = 0; i < 4; i++) k.g.quad([x0, H - 0.085, z0 + 0.5 + i * 0.8], [x0 + 0.9, H - 0.085, z0 + 0.5 + i * 0.8], [x0 + 0.9, H - 0.085, z0 + 0.35 + i * 0.8], [x0, H - 0.085, z0 + 0.35 + i * 0.8]); }
    for (let i = 0; i < 6; i++) { // loungers, heads away from the water
      const x = -4.6 + i * 1.84, f = 1.5; k.mat(P.greyLight).box(x, H + 0.26, f + 0.62, 0.66, 0.05, 1.24, 0.008); if (k.near) for (const [a, b] of [[-0.29, 0.1], [0.29, 0.1], [-0.29, 1.15], [0.29, 1.15]] as V2[]) k.box(x + a, H + 0.12, f + b, 0.04, 0.24, 0.04, 0);
      k.mat(P.clothCream).box(x, H + 0.32, f + 0.6, 0.6, 0.07, 1.2, 0.02); k.at(m4.mul(m4.translate(x, H + 0.3, f + 1.22), m4.rotX(-0.72)), (q) => q.box(0, 0.03, 0.34, 0.6, 0.07, 0.72, 0.02));
    }
    k.mat(P.pole); const rail = (a: V3, b: V3) => k.g.tube([a, b], 0.022, k.pick(6, 4, 3), false), R = [[-L / 2 + 0.05, -D / 2 + 0.05], [L / 2 - 0.05, -D / 2 + 0.05], [L / 2 - 0.05, D / 2 - 0.05], [-L / 2 + 0.05, D / 2 - 0.05]] as V2[]; R.forEach((a, i) => { if (i === 2) return; const b = R[(i + 1) % 4]!, n = Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / k.pick(1.6, 3.2, 9)); for (const y of k.near ? [H + 0.12, H + 0.62, H + 1.15] : [H + 1.15]) rail([a[0], y, a[1]], [b[0], y, b[1]]); for (let j = 0; j <= n; j++) rail([a[0] + ((b[0] - a[0]) * j) / n, H, a[1] + ((b[1] - a[1]) * j) / n], [a[0] + ((b[0] - a[0]) * j) / n, H + 1.15, a[1] + ((b[1] - a[1]) * j) / n]); });
  },
};

/** Raised bed in weathering steel, 4.4 × 1.5 m, with shrubs and grasses. */
export const roof_bed: PropSpec = {
  lodDist: [40, 200], maxDist: 2000, solid: 0,
  build(k) {
    const L = 4.4, D = 1.5, H = 0.6; k.mat(T.corten).slab(0, 0, H, 0, L, D, 0.01, k.mid ? 'yY' : 'y'); if (k.mid) { k.mat(P.mulch).g.quad([-L / 2 + 0.05, H - 0.07, D / 2 - 0.05], [L / 2 - 0.05, H - 0.07, D / 2 - 0.05], [L / 2 - 0.05, H - 0.07, -D / 2 + 0.05], [-L / 2 + 0.05, H - 0.07, -D / 2 + 0.05]); }
    const n = k.pick(8, 6, 3), M = [T.leaf, T.leafPale, T.leafDark]; for (let i = 0; i < n; i++) shrub(k, -L / 2 + (L * (i + 0.5)) / n, H - 0.08, 0.22 * Math.sin(i * 2.4), Math.min(0.72, (L / n) * 0.72), 0.42 + 0.36 * Math.abs(Math.sin(i * 1.7 + 0.6)), M[(i * 2) % 3]!, i + 1);
    if (k.near) for (let i = 0; i < 5; i++) k.plant('grass', -1.8 + i * 0.9, H - 0.08, 0.35 * Math.cos(i * 2.1), 0.7, 2, i);
  },
};

/** Timber pergola on steel posts, 4.4 × 3.4 m, with a sofa and a low table below. */
export const pergola: PropSpec = {
  lodDist: [45, 220], maxDist: 2000, solid: 0,
  build(k) {
    const L = 4.4, D = 3.4, H = 2.7; k.mat(P.charcoal); for (const x of [-L / 2 + 0.1, L / 2 - 0.1]) for (const z of [-D / 2 + 0.1, D / 2 - 0.1]) k.box(x, H / 2, z, 0.12, H, 0.12, 0.008); for (const z of [-D / 2 + 0.1, D / 2 - 0.1]) k.box(0, H + 0.09, z, L + 0.3, 0.18, 0.1, 0.008); for (const x of [-L / 2 + 0.1, L / 2 - 0.1]) k.box(x, H + 0.05, 0, 0.1, 0.16, D - 0.2, 0.008);
    k.mat(P.slat); const n = k.pick(16, 11, 6), w = k.pick(0.07, 0.1, 0.2); for (let i = 0; i < n; i++) k.box(-L / 2 + (L * (i + 0.5)) / n, H + 0.24, 0, w, 0.12, D + 0.35, 0.004);
    k.mat(P.greyLight).box(0, 0.22, D / 2 - 0.65, 2.7, 0.34, 0.85, 0.03).box(0, 0.5, D / 2 - 0.3, 2.7, 0.5, 0.18, 0.03).box(-L / 2 + 0.75, 0.22, 0, 0.85, 0.34, 1.5, 0.03); if (!k.mid) return; k.mat(P.clothCream); for (const x of [-0.85, 0, 0.85]) k.box(x, 0.45, D / 2 - 0.68, 0.8, 0.14, 0.72, 0.04); k.mat(P.slat).box(0.15, 0.34, -0.25, 1.1, 0.06, 0.7, 0.01); for (const [x, z] of [[-0.3, -0.5], [0.6, -0.5], [-0.3, 0], [0.6, 0]] as V2[]) k.mat(P.charcoal).box(x, 0.16, z, 0.05, 0.32, 0.05, 0);
  },
};

/** Crane for the window cleaners: a turret on rails, its arm folded over the roof, 9 m long towards -Z. */
export const roof_crane: PropSpec = {
  lodDist: [70, 260], maxDist: 2600, solid: 0,
  build(k) {
    k.mat(P.galv); for (const x of [-0.9, 0.9]) k.box(x, 0.12, 0, 0.14, 0.14, 7.5, 0.01); if (k.mid) for (let i = -3; i <= 3; i++) k.mat(P.concrete).box(0, 0.05, i * 1.15, 2.3, 0.1, 0.24, 0.01);
    k.mat(P.greyLight).box(0, 0.42, 0.9, 2.2, 0.34, 2.6, 0.02).box(0, 1.35, 0.9, 1.5, 1.55, 1.9, 0.03).box(0, 1.55, 2.35, 1.5, 1.0, 1.0, 0.03); k.mat(P.yellow).box(0, 2.3, -2.6, 0.34, 0.42, 8.2, 0.02).box(0, 2.3, -6.7, 2.4, 0.2, 0.24, 0.015).box(0, 2.3, 1.3, 0.5, 0.5, 1.4, 0.02);
    if (k.mid) { k.mat(P.stainless); for (const x of [-1.1, 1.1]) k.g.tube([[x, 2.2, -6.7], [x, 1.05, -6.7]], 0.014, 4, false); } k.mat(P.grey).box(0, 0.72, -6.7, 2.6, 0.62, 0.62, 0.02, 'Y'); k.mat(P.charcoal).box(0, 1.5, -0.08, 0.9, 0.7, 0.03, 0);
  },
};

/** Red lamp on a pole, for whoever flies at night: a slow pulse, twenty a minute. */
export const roof_light: PropSpec = {
  lodDist: [60, 420], maxDist: 6000, solid: 0,
  build(k) {
    const w = k.pick(0.16, 0.2, 0.5); if (k.mid) { k.mat(P.dark).slab(0, 0, 0.06, 0, 0.4, 0.4, 0.01, 'y'); k.mat(P.galv).cyl([0, 0, 0], [0, 1.5, 0], 0.035, 0.035, 8, false).box(0, 1.52, 0, 0.3, 0.08, 0.3, 0.01); } else k.mat(P.dark).box(0, 0.75, 0, 0.1, 1.5, 0.1, 0, 'yY');
    if (k.mid) k.mat(P.beacon).turn(0, 0, [[w, 1.56], [w * 1.12, 1.7], [w, 1.88], [0, 1.98]], 14); else k.mat(P.beacon).box(0, 1.56 + w, 0, w * 2, w * 2, w * 2, 0, 'y');
  },
};

/** Helipad on a grid of steel, 24 m across: red ring, white H on a cross, green lamps on the rim, a net outside it, a ramp towards +Z. */
export const helipad: PropSpec = {
  lodDist: [120, 420], maxDist: 4000, solid: 0,
  build(k) {
    const R = 12, H = 2.6, oct = (r: number): V2[] => Array.from({ length: 8 }, (_, i) => { const a = ((i + 0.5) / 8) * Math.PI * 2, q = r / Math.cos(Math.PI / 8); return [Math.cos(a) * q, Math.sin(a) * q]; }), flat = m4.mul(m4.translate(0, H, 0), m4.rotX(-Math.PI / 2));
    k.mat(P.greyLight).prism('y', oct(R), H - 0.42, H, { crease: 10 }); k.at(flat, (q) => { q.mat(T.pad).poly(oct(R - 0.12), 0.012); const n = q.pick(48, 32, 20); q.mat(T.padLine).ring(0, 0, R - 0.95, R - 0.6, 0.024, n); q.mat(T.padRed).ring(0, 0, 5.1, 5.75, 0.024, n);
      q.mat(T.padLine).rect(-4.4, -1.45, 8.8, 2.9, 0.024).rect(-1.45, -4.4, 2.9, 8.8, 0.026); q.mat(T.padRed).rect(-1.15, -1.7, 0.5, 3.4, 0.04).rect(0.65, -1.7, 0.5, 3.4, 0.04).rect(-0.66, -0.25, 1.32, 0.5, 0.042); });
    k.mat(P.galv); for (const [x, z] of [[-7.5, -7.5], [0, -8.5], [7.5, -7.5], [-8.5, 0], [0, 0], [8.5, 0], [-7.5, 7.5], [0, 8.5], [7.5, 7.5]] as V2[]) k.box(x, (H - 0.42) / 2, z, 0.35, H - 0.42, 0.35, 0.01, 'yY'); if (k.mid) for (const s of [-8, 0, 8]) k.box(0, H - 0.62, s, 18, 0.4, 0.2, 0, 'Y').box(s, H - 0.62, 0, 0.2, 0.4, 18, 0, 'Y');
    const o = oct(R), w = oct(R + 1.5); k.mat(P.grey); for (let i = 0; i < 8; i++) { const j = (i + 1) % 8, a = o[i]!, b = o[j]!, c = w[j]!, d = w[i]!; k.g.tube([[d[0], H - 0.12, d[1]], [c[0], H - 0.12, c[1]]], 0.05, k.pick(5, 4, 3), false); const m = k.pick(6, 3, 1); for (let q = 0; q <= m; q++) { const t = q / m; k.g.tube([[a[0] + (b[0] - a[0]) * t, H - 0.3, a[1] + (b[1] - a[1]) * t], [d[0] + (c[0] - d[0]) * t, H - 0.12, d[1] + (c[1] - d[1]) * t]], 0.03, 3, false); } }
    k.mat(T.rim); for (let i = 0; i < 8; i++) for (const t of [0.25, 0.75]) { const a = o[i]!, b = o[(i + 1) % 8]!, x = (a[0] + (b[0] - a[0]) * t) * 0.985, z = (a[1] + (b[1] - a[1]) * t) * 0.985; k.box(x, H + 0.07, z, k.pick(0.18, 0.22, 0.34), 0.14, k.pick(0.18, 0.22, 0.34), 0, 'y'); }
    k.mat(P.greyLight).at(m4.mul(m4.translate(0, H - 0.14, R - 0.05), m4.rotX(0.2)), (q) => q.box(0, 0, 6.2, 2.4, 0.16, 12.6, 0.01)); if (k.mid) for (const x of [-1.15, 1.15]) k.at(m4.mul(m4.translate(x, H - 0.14, R - 0.05), m4.rotX(0.2)), (q) => q.mat(P.galv).box(0, 1.0, 6.2, 0.05, 0.05, 12.6, 0).box(0, 0.5, 6.2, 0.04, 0.04, 12.6, 0));
    // the pole of the wind sock, which world/flags.ts draws
    k.mat(P.galv).cyl([SOCK[0], H - 0.3, SOCK[2]], [SOCK[0], SOCK[1], SOCK[2]], 0.06, 0.05, 8, false);
  },
};
