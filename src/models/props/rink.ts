/** Round the ice of City Hall in winter: rubber mats to walk on in skates, benches, a rack of rental skates, the machine that smooths the ice; for the skate trail of The Bentway a hut that lends skates, and frames to hold on to. */
import { rng, type V3 } from '../../core/geo.ts';
import { defineMaterial, Emit } from '../../core/materials.ts';
import type { Kit, PropSpec } from './kit.ts';
import { P } from './mats.ts';

const MAT = defineMaterial('rink.mat', { color: [0.13, 0.13, 0.135], rough: 0.92, noSnow: true }), BODY = defineMaterial('rink.body', { color: [0.86, 0.88, 0.9], rough: 0.36, coat: 0.3 }), BLUE = defineMaterial('rink.blue', { color: [0.04, 0.2, 0.5], rough: 0.36, coat: 0.3 }), BOOT = defineMaterial('rink.boot', { color: [0.07, 0.07, 0.08], rough: 0.45 }), BOOT2 = defineMaterial('rink.boot.white', { color: [0.85, 0.84, 0.82], rough: 0.5 });

export const rink_mat: PropSpec = { lodDist: [14], maxDist: 140, solid: 0, build(k) { k.mat(MAT).slab(0, 0, 0.014, 0, 2.4, 1.2, 0, 'y'); if (k.near) for (let i = 0; i < 24; i++) k.slab(-1.15 + i * 0.1, 0.014, 0.018, 0, 0.05, 1.16, 0, 'y'); } };

/** A pair of skates standing side by side, toes to -Z. */
function skates(k: Kit, x: number, y: number, z: number, white: boolean, yaw = 0): void {
  k.move(x, y, z, (q) => { for (const s of [-0.055, 0.055]) { q.mat(P.stainless).box(s, 0.014, 0, 0.004, 0.028, 0.27, 0); q.mat(P.black).box(s, 0.045, 0.01, 0.03, 0.036, 0.23, 0); q.mat(white ? BOOT2 : BOOT).prism('x', [[-0.135, 0.062], [0.115, 0.062], [0.12, 0.2], [0.105, 0.31], [0.0, 0.31], [-0.02, 0.2], [-0.06, 0.145], [-0.13, 0.12]], s - 0.038, s + 0.038, { bevel: 0.01 }); } }, yaw);
}
export const rink_bench: PropSpec = {
  lodDist: [12, 40], maxDist: 170, solid: 0.6,
  build(k) {
    for (const z of [-0.13, 0, 0.13]) k.mat(P.slat).plank(0, 0.45, z, 2, 0.045, 0.115, z * 9); for (const x of [-0.8, 0.8]) k.mat(P.charcoal).box(x, 0.21, 0, 0.06, 0.42, 0.36, 0.008); if (k.near) { skates(k, 0.55, 0, -0.42, true, 0.5); skates(k, -0.2, 0.472, 0, false, 2.6); }
  },
};
export const skate_rack: PropSpec = {
  lodDist: [11, 36], maxDist: 120, solid: 0.7,
  build(k) { for (const y of [0.12, 0.55, 0.98, 1.41]) k.mat(P.greyWood).plank(0, y, 0, 1.9, 0.03, 0.34, y); for (const x of [-0.95, 0.95]) k.mat(P.greyWood).slab(x, 0, 1.75, 0, 0.04, 0.36, 0.003); if (!k.mid) return; for (let r = 0; r < 4; r++) for (let i = 0; i < 7; i++) if (k.near) skates(k, -0.78 + i * 0.26, 0.135 + r * 0.43, 0, (r * 3 + i * 5) % 4 === 0); else k.mat(BOOT).box(-0.78 + i * 0.26, 0.29 + r * 0.43, 0, 0.17, 0.24, 0.24, 0); },
};
export const ice_resurfacer: PropSpec = {
  lodDist: [16, 60], maxDist: 320, solid: 1.5,
  build(k) {
    // tank for the shaved ice in front, seat behind it, conditioner dragging at the back (+Z)
    k.mat(BODY).prism('x', [[-1.95, 0.55], [-1.9, 1.75], [-1.75, 1.92], [0.15, 1.98], [0.3, 1.86], [0.3, 0.55]], -0.98, 0.98, { bevel: 0.03 }).mat(BLUE).slab(0, 0.42, 0.72, -0.82, 2.0, 2.3, 0.02).slab(0, 0.42, 1.15, 0.95, 1.9, 1.35, 0.03);
    for (const s of [-1, 1]) for (const z of [-1.2, 0.85]) { k.mat(P.rubber).cyl([s * 0.72, 0.36, z], [s * 1.0, 0.36, z], 0.36, 0.36, 24); if (k.mid) k.mat(P.greyLight).cyl([s * 1.0, 0.36, z], [s * 1.012, 0.36, z], 0.2, 0.18, 18); }
    k.mat(P.charcoal).slab(0, 0.06, 0.4, 1.78, 2.13, 0.42, 0.015); if (!k.mid) return;
    k.mat(P.black).slab(0.1, 1.15, 1.3, 0.92, 0.5, 0.46, 0.03).box(0.1, 1.55, 1.18, 0.5, 0.5, 0.09, 0.03); k.mat(P.charcoal).tube([[0.1, 1.15, 0.45], [0.1, 1.55, 0.6]], 0.025, 8).torus([0.1, 1.57, 0.62], [0, 0.85, 0.5], 0.17, 0.014, 20, 6);
    k.mat(P.stainless).tube(k.fillet([[-0.9, 0.7, 2.0], [-0.9, 1.2, 1.9], [0.9, 1.2, 1.9], [0.9, 0.7, 2.0]], 0.08), 0.022, 8).tube([[-0.92, 1.15, 0.4], [-0.92, 1.62, 0.4], [-0.92, 1.62, 1.5], [-0.92, 1.15, 1.5]], 0.018, 7);
    if (!k.near) return; for (const s of [-1, 1]) { k.mat(P.boxWhite).cyl([s * 0.72, 1.45, -1.93], [s * 0.72, 1.45, -1.965], 0.075, 0.075, 16); k.mat(P.red).box(s * 0.8, 1.02, 1.63, 0.16, 0.08, 0.02, 0.004); }
    k.mat(P.hazard).cyl([-0.75, 1.98, -0.1], [-0.75, 2.1, -0.1], 0.06, 0.05, 14); for (const s of [-1, 1]) for (let i = 0; i < 3; i++) k.mat(BLUE).box(s * 0.985, 1.05 + i * 0.17, -0.85, 0.008, 0.07, 1.5 - i * 0.25, 0.002);
    const R = rng(8), snow = defineMaterial('rink.shavings', { color: [0.9, 0.93, 0.96], rough: 0.7 }); k.mat(snow); for (let i = 0; i < 9; i++) k.ball([(R() - 0.5) * 1.5, 1.9 + R() * 0.05, -1.5 + R() * 1.4], [0.25 + R() * 0.2, 0.1 + R() * 0.08, 0.22 + R() * 0.15] as V3, 9, 6);
  },
};
const HUT_WALL = defineMaterial('rink.hut', { color: [0.76, 0.77, 0.77], rough: 0.66 }), SHUTTER = defineMaterial('rink.shutter', { color: [0.06, 0.2, 0.46], rough: 0.64 }), HUT_IN = defineMaterial('rink.hut.in', { color: [0.62, 0.52, 0.4], rough: 0.8, emissive: [1, 0.74, 0.46], emit: 1.3, channel: Emit.Night, noSnow: true }), AID = defineMaterial('rink.aid', { color: [0.03, 0.17, 0.5], rough: 0.64 });
/** Plain white hut, 6 by 2.5 m; the counter looks to -Z, its shutter stands open above it. */
export const skate_hut: PropSpec = {
  lodDist: [16, 55], maxDist: 260, solid: 0, lights: [{ pos: [0, 2.0, -1.9], color: [1, 0.8, 0.55], intensity: 14, range: 6 }],
  build(k) {
    const W = 3, D = 1.25, H = 2.6, open = 1.7, y0 = 1.02, y1 = 2.1; k.mat(P.charcoal).slab(0, 0, 0.1, 0, W * 2 - 0.1, D * 2 - 0.1, 0);
    k.mat(HUT_WALL).slab(0, 0.1, H, D - 0.05, W * 2, 0.1, 0.01).slab(-W + 0.05, 0.1, H, 0, 0.1, D * 2 - 0.2, 0).slab(W - 0.05, 0.1, H, 0, 0.1, D * 2 - 0.2, 0); // back and sides
    for (const s of [-1, 1]) k.slab(s * (W + open) / 2, 0.1, H, -D + 0.05, W - open, 0.1, 0.01); k.slab(0, 0.1, y0, -D + 0.05, open * 2, 0.1, 0).slab(0, y1, H, -D + 0.05, open * 2, 0.1, 0);
    k.mat(P.charcoal).slab(0, H, H + 0.09, 0, W * 2 + 0.24, D * 2 + 0.24, 0.02); k.mat(P.stainless).slab(0, y0, y0 + 0.04, -D - 0.08, open * 2, 0.42, 0.006);
    k.mat(HUT_IN).slab(0, y0 - 0.1, y1 + 0.2, D - 0.42, W * 2 - 0.3, 0.03, 0); k.mat(SHUTTER).box(0, y1 + 0.33, -D - 0.42, open * 2, 0.04, 0.95, 0.006); if (!k.mid) return;
    k.mat(P.charcoal); for (const s of [-1, 1]) k.tube([[s * (open - 0.06), y1 + 0.3, -D - 0.8], [s * (open - 0.06), y1 - 0.25, -D]], 0.013, 6); k.mat(SHUTTER).slab(W - 0.65, 0.12, 2.12, -D - 0.006, 0.86, 0.02, 0.004); k.mat(P.stainless).box(W - 0.98, 1.08, -D - 0.035, 0.03, 0.14, 0.04, 0.004);
    k.mat(P.greyWood); for (const y of [1.25, 1.6, 1.95]) k.slab(0, y, y + 0.03, D - 0.56, open * 2 + 0.6, 0.26, 0); if (k.near) for (let r = 0; r < 2; r++) for (let i = 0; i < 12; i++) skates(k, -1.75 + i * 0.32, 1.28 + r * 0.35, D - 0.55, (r * 3 + i * 5) % 4 === 0, 3.14);
  },
};
/** Something to hold on to for whoever stands on the ice for the first time: a frame of pipe on two runners, one pushes it towards -Z. */
export const skate_aid: PropSpec = {
  lodDist: [10, 30], maxDist: 110, solid: 0,
  build(k) { k.mat(AID); const n = k.pick(8, 6, 4); for (const s of [-0.29, 0.29]) k.tube([[s, 0.03, -0.42], [s, 0.03, 0.4], [s * 0.94, 0.8, 0.16]], 0.019, n).tube([[s, 0.03, -0.38], [s * 0.94, 0.8, 0.16]], 0.017, n); k.tube([[-0.273, 0.8, 0.16], [0.273, 0.8, 0.16]], 0.021, n).tube([[-0.29, 0.05, -0.36], [0.29, 0.05, -0.36]], 0.017, n).tube([[-0.28, 0.42, -0.1], [0.28, 0.42, -0.1]], 0.016, n); },
};
