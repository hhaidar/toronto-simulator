/**
 * What belongs to the lifts up to the bars on the roofs (src/app/roof-lift.ts): the plate beside the door in the street and the doors at the top, against a wall or in a small house of their own.
 * Both look north at yaw 0, like all furniture; the plate hangs on the wall behind it (z = 0). Ours, not after a photograph.
 */
import { defineMaterial, Emit } from '../../core/materials.ts';
import type { Kit, PropSpec } from './kit.ts';
import { text } from './lettering.ts';
import { P } from './mats.ts';

const M = {
  plate: defineMaterial('rooflift.plate', { color: [0.075, 0.07, 0.066], rough: 0.42, metal: 0.35, noSnow: true }), rim: defineMaterial('rooflift.rim', { color: [0.6, 0.47, 0.3], rough: 0.34, metal: 0.9, noSnow: true }),
  name: defineMaterial('rooflift.name', { color: [0.93, 0.89, 0.8], rough: 0.5, emissive: [1, 0.86, 0.66], emit: 1.5, channel: Emit.Night, noSnow: true }), small: defineMaterial('rooflift.small', { color: [0.7, 0.62, 0.5], rough: 0.5, emissive: [1, 0.82, 0.58], emit: 0.7, channel: Emit.Night, noSnow: true }),
  open: defineMaterial('rooflift.open', { color: [0.07, 0.33, 0.17], rough: 0.4, emissive: [0.08, 0.6, 0.25], emit: 0.3, channel: Emit.Always, noSnow: true }), shut: defineMaterial('rooflift.shut', { color: [0.42, 0.1, 0.07], rough: 0.4, emissive: [1, 0.2, 0.1], emit: 0.35, channel: Emit.Always, noSnow: true }),
  leaf: defineMaterial('rooflift.leaf', { color: [0.6, 0.6, 0.59], rough: 0.36, metal: 0.9, tex: 'metal_brushed', texSize: 1.2, noSnow: true }), clad: defineMaterial('rooflift.clad', { color: [0.2, 0.205, 0.21], rough: 0.62, metal: 0.3 }), ring: defineMaterial('rooflift.ring', { color: [0.9, 0.85, 0.7], rough: 0.4, emissive: [1, 0.8, 0.5], emit: 1.6, channel: Emit.Always, noSnow: true }),
};

/** The name in one line. The lettering has no Ō and no Ñ, and leaves too much room around an apostrophe: those are drawn here. `s` as it is written, on the plate in capitals. */
function name(k: Kit, s: string, y: number, w: number): void {
  const step = (c: string) => (c === ' ' ? 3 : c === "'" ? 1.9 : c === 'I' ? 1.7 : c === '1' ? 3 : 5.7), all = [...s.normalize('NFC').toUpperCase()], bare = (c: string) => c.normalize('NFD')[0]!, long = all.reduce((a, c) => a + step(bare(c)), 0) - 1.7, h = Math.min(0.06, (w / (long * 0.82)) * 6), u = h / 6, n = u * 0.82; // (widths as in lettering.ts)
  k.mat(M.name); let x = (-long * n) / 2, run = '', from = x; const write = () => { if (run) text(k, run, from, y, h, { align: 'l', weight: 0.95, z: 0.006, keep: true }); run = ''; };
  for (const c of all) {
    const m = x + 2 * n, t = y + h * 1.2, marks = c.normalize('NFD'); if (c === "'") { write(); if (k.near) k.stroke([[x + 0.1 * n, y + h], [x + 0.1 * n, y + h * 0.72]], 0.9 * u, 0.006); x += step(c) * n; from = x; continue; }
    if (k.near && marks.includes('\u0304')) k.stroke([[m - 1.5 * n, t], [m + 1.5 * n, t]], 0.9 * u, 0.006); if (k.near && marks.includes('\u0303')) k.stroke([[m - 1.7 * n, t - 0.4 * u], [m - 0.7 * n, t + 0.4 * u], [m + 0.7 * n, t - 0.4 * u], [m + 1.7 * n, t + 0.4 * u]], 0.8 * u, 0.006); run += bare(c); x += step(bare(c)) * n;
  } write();
}
/** Name, floor, and whether they are open. */
export const plate = (title: string, floor: string, open: boolean): PropSpec => ({ lodDist: [16], maxDist: 75, solid: 0, build(k) {
  const W = 0.46, H = 0.52; k.mat(M.plate).box(0, 0, -0.022, W, H, 0.028, 0.004); k.front(0, 0, -0.036, (c) => {
    c.mat(M.rim); for (const [x, y, w, h] of [[-W / 2, H / 2 - 0.012, W, 0.012], [-W / 2, -H / 2, W, 0.012], [-W / 2, -H / 2, 0.012, H], [W / 2 - 0.012, -H / 2, 0.012, H]] as const) c.rect(x, y, w, h, 0.004);
    name(c, title, 0.08, W - 0.09); c.mat(M.rim).rect(-0.1, 0.045, 0.2, 0.005, 0.004); c.mat(M.small); text(c, 'ROOFTOP BAR', 0, -0.02, 0.032, { align: 'c', weight: 0.9, z: 0.005 }); text(c, floor, 0, -0.082, 0.032, { align: 'c', weight: 0.9, z: 0.005 });
    if (c.near) { c.mat(M.rim).ring(0, 0.21, 0.023, 0.028, 0.005).stroke([[-0.01, 0.207], [0, 0.219], [0.01, 0.207]], 0.005, 0.005).stroke([[0, 0.216], [0, 0.198]], 0.005, 0.005); }
    c.mat(open ? M.open : M.shut).rect(-W / 2 + 0.05, -H / 2 + 0.045, W - 0.1, 0.075, 0.005); c.mat(M.name); text(c, open ? 'OPEN' : 'CLOSED', 0, -H / 2 + 0.066, 0.034, { align: 'c', weight: 1.05, z: 0.01 });
  });
} });

/** Half the width of the frame, its height, and how far it stands out from the wall. */ const HALF = 0.92, TOP = 2.55, OUT = 0.28;
/** The doors up there. The frame stands before z = 0 where the wall is; `house` metres deep behind it if there is none. */
export const liftDoors = (house = 0): PropSpec => ({ lodDist: [30, 90], maxDist: 420, solid: 0, build(k) {
  const w = 0.56, h = 2.1; k.mat(M.clad); for (const s of [-1, 1]) k.slab((s * (HALF + w)) / 2, 0, TOP, -OUT / 2, HALF - w, OUT, 0.012); k.slab(0, h, TOP, -OUT / 2, w * 2, OUT, 0);
  k.mat(P.dark).slab(0, 0, 0.012, -0.12, w * 2, 0.34, 0); k.mat(M.leaf); for (const s of [-1, 1]) k.slab(s * (w / 2 + 0.002), 0.012, h, -0.07, w - 0.006, 0.05, 0.004); if (k.mid) for (const s of [-1, 1]) k.slab(s * (w + 0.018), 0, h + 0.036, -OUT - 0.004, 0.036, 0.03, 0.004); if (k.mid) k.box(0, h + 0.018, -OUT - 0.004, w * 2 + 0.072, 0.036, 0.03, 0.004);
  if (house) {
    k.mat(M.clad).slab(0, 0, TOP, house / 2, HALF * 2, house, 0.01).mat(P.charcoal).box(0, TOP + 0.05, house / 2 - 0.2, HALF * 2 + 0.24, 0.1, house + 0.62, 0.01);
    if (k.mid) { k.mat(P.dark); for (const s of [-1, 1]) for (let i = 0; i < Math.floor(house / 0.3); i++) k.slab(s * (HALF + 0.012), 0.08, TOP - 0.02, 0.2 + i * 0.3, 0.024, 0.05, 0); for (let i = -2; i <= 2; i++) k.slab(i * 0.36, 0.08, TOP - 0.02, house + 0.012, 0.05, 0.024, 0); }
  } else k.mat(P.charcoal).box(0, TOP + 0.03, -OUT / 2 - 0.03, HALF * 2 + 0.06, 0.06, OUT + 0.08, 0.008);
  k.front(0, 0, -OUT - 0.003, (c) => {
    c.mat(P.black).rect(-0.34, 2.24, 0.68, 0.2, 0.002); c.mat(M.name); text(c, 'ELEVATOR', 0.05, 2.305, 0.07, { align: 'c', weight: 1.1, z: 0.008, keep: true }); if (c.mid) c.stroke([[-0.29, 2.36], [-0.262, 2.32], [-0.234, 2.36]], 0.011, 0.008);
    if (c.mid) { c.mat(P.stainless).rect(0.67, 0.98, 0.13, 0.26, 0.002); c.mat(M.ring).ring(0.735, 1.11, 0.022, 0.03, 0.007); } // whoever wants to go down presses here
  });
  k.mat(M.ring).box(0, h - 0.012, -0.2, w * 1.5, 0.014, 0.05, 0); // light on the sill
} });
