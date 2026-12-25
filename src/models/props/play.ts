/** Playgrounds and ball courts: powder-coated steel, coloured plastic. */
import type { V2 } from '../../core/geo.ts';
import type { PropSpec } from './kit.ts';
import { P } from './mats.ts';

/** Platform on four posts under a small roof, a slide in front (+z), an arched ladder behind. */
export const play_tower: PropSpec = {
  lodDist: [16, 48], maxDist: 240, solid: 0.95,
  build(k) {
    const H = 1.25, s = 0.62, run: V2[] = [[s - 0.04, H], [s + 0.22, H - 0.03], [s + 1.72, 0.44], [s + 2.02, 0.34], [s + 2.36, 0.32]];
    k.mat(P.teal); for (const x of [-s, s]) for (const z of [-s, s]) k.cyl([x, 0, z], [x, 2.62, z], 0.052, 0.052, 10, 'top');
    k.mat(P.charcoal).slab(0, H - 0.06, H, 0, 2 * s, 2 * s, 0.01);
    k.mat(P.red).prism('x', [[-0.88, 2.52], [0.88, 2.52], [0.88, 2.58], [0, 3.16], [-0.88, 2.58]], -0.84, 0.84, { bevel: 0.02 });
    // a closed side and an open one with bars
    k.mat(P.blue).box(-s, H + 0.42, 0, 0.03, 0.66, 2 * s - 0.12, 0.012); for (const y of [0.14, 0.76]) k.cyl([s, H + y, -s], [s, H + y, s], 0.02, 0.02, 6, false); if (k.mid) for (let i = 1; i < 6; i++) k.cyl([s, H + 0.14, -s + (i * s) / 3], [s, H + 0.76, -s + (i * s) / 3], 0.012, 0.012, 5, false);
    k.mat(P.yellow).bar('x', run, 0.03, -0.25, 0.25); for (const x of [-0.26, 0.26]) k.bar('x', run.map(([z, y]): V2 => [z, y + 0.075]), 0.19, x - 0.014, x + 0.014);
    k.mat(P.teal).cyl([0, 0, s + 2.1], [0, 0.32, s + 2.1], 0.035, 0.035, 6, false);
    const arc = (t: number): [number, number] => [H * 1.06 * Math.sin(t * 1.5708), -s - 1.05 * Math.cos(t * 1.5708)]; for (const x of [-0.3, 0.3]) k.tube(k.path(8, (t) => { const [y, z] = arc(t); return [x, y, z]; }), 0.024, 8);
    if (k.mid) for (let i = 1; i < 7; i++) { const [y, z] = arc(i / 7); k.cyl([-0.3, y, z], [0.3, y, z], 0.017, 0.017, 6, false); }
  },
};

/** Two seats on chains between two A-frames, 3.5 m long along x. */
export const play_swings: PropSpec = {
  lodDist: [16, 48], maxDist: 220, solid: 0.25,
  build(k) {
    const L = 1.6, H = 2.35; k.mat(P.teal).cyl([-L - 0.08, H, 0], [L + 0.08, H, 0], 0.046, 0.046, 10);
    for (const x of [-L, L]) for (const z of [-1, 1]) k.cyl([x + Math.sign(x) * 0.16, 0, z * 1.02], [x, H, z * 0.03], 0.038, 0.038, 8, false);
    for (const x of [-0.75, 0.75]) { k.g.beginPart({ kind: 'hang', pivot: [x, H, 0], radius: Math.PI / 2, rate: 2.3 }); k.mat(P.galv); for (const o of [-0.23, 0.23]) k.cyl([x + o, H, 0], [x + o, 0.5, 0], 0.008, 0.008, 4, false); k.mat(P.rubber).box(x, 0.49, 0, 0.5, 0.03, 0.17, 0.01); k.g.endPart(); }
  },
};

/** Basketball: the post stands behind the line, the ring hangs 1.55 m in front of it (-z). */
export const ball_hoop: PropSpec = {
  lodDist: [18, 60], maxDist: 260, solid: 0.16,
  build(k) {
    k.mat(P.galv).cyl([0, 0, 0], [0, 3.35, 0], 0.07, 0.06, 12, 'top'); for (const y of [3.12, 3.62]) k.cyl([0, Math.min(3.3, y), 0], [0, y, -1.12], 0.035, 0.035, 6, false);
    k.mat(P.white).box(0, 3.42, -1.15, 1.8, 1.05, 0.04, 0.008); k.mat(P.red); if (k.mid) for (const [x, y, w, h] of [[0, 3.6, 0.6, 0.05], [0, 3.17, 0.6, 0.05], [-0.28, 3.385, 0.05, 0.4], [0.28, 3.385, 0.05, 0.4]] as const) k.box(x, y, -1.172, w, h, 0.006, 0);
    k.mat(P.orange).torus([0, 3.05, -1.55], [0, 1, 0], 0.23, 0.011, 20, 6); k.box(0, 3.05, -1.25, 0.16, 0.03, 0.16, 0.004);
    if (k.near) { k.mat(P.white); for (let i = 0; i < 10; i++) { const a = i * 0.6283, b = a + 0.32; k.cyl([Math.cos(a) * 0.225, 3.04, -1.55 + Math.sin(a) * 0.225], [Math.cos(b) * 0.13, 2.62, -1.55 + Math.sin(b) * 0.13], 0.004, 0.004, 3, false); } }
  },
};
