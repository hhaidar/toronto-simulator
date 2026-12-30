/** Beach and harbour furniture. */
import { m4, type V2, type V3 } from '../../core/geo.ts';
import type { PropSpec } from './kit.ts';
import { text } from './lettering.ts';
import { P } from './mats.ts';
import { parasol } from './vendors.ts';

const TAU = Math.PI * 2;

/** The low slatted cottage chair, painted white, looking towards -Z. */
export const muskoka_chair: PropSpec = {
  lodDist: [12, 38], maxDist: 200, solid: 0.45,
  build(k) {
    k.mat(P.whiteWood); const b = 0.005, S = 0.27;
    // stringers run from the front legs down to the ground behind
    for (const s of [-1, 1]) {
      k.prism('x', [[-0.42, 0.24], [-0.42, 0.345], [-0.05, 0.27], [0.5, 0.075], [0.5, 0], [0.36, 0]], s * S - 0.0125, s * S + 0.0125, { bevel: 0.004 });
      k.slab(s * (S + 0.027), 0, 0.545, -0.385, 0.026, 0.11, b); if (k.mid) k.slab(s * (S + 0.027), 0.06, 0.545, 0.25, 0.026, 0.075, b);
      // broad arms with a rounded front, bracket below
      const a: V2[] = [[0.062, 0.36], [0.075, 0.1], [0.078, -0.36], ...(k.mid ? ([[0.06, -0.455], [0.02, -0.482], [-0.025, -0.482], [-0.06, -0.455]] as V2[]) : ([[0.07, -0.48], [-0.07, -0.48]] as V2[])), [-0.072, -0.36], [-0.055, 0.1], [-0.03, 0.36]];
      k.prism('y', a.map(([x, z]): V2 => [s * (S + 0.04 + x), z]), 0.545, 0.567, { bevel: 0.006 }); if (k.near) k.prism('x', [[-0.335, 0.4], [-0.33, 0.545], [-0.2, 0.545]], s * (S + 0.03) - 0.011, s * (S + 0.03) + 0.011, { bevel: 0.003 });
    }
    // seat slats follow a shallow curve
    const seat = (t: number): [number, number, number] => { const z = -0.425 + 0.5 * t; return [z, 0.362 - 0.03 * t - 0.105 * t ** 1.35 + (t < 0.05 ? -0.012 : 0), t < 0.05 ? -0.55 : 0.1 + 0.32 * t]; };
    const ns = k.pick(6, 6, 1); if (k.mid) for (let i = 0; i < ns; i++) { const [z, y, r] = seat(i / (ns - 1)); k.at(m4.mul(m4.translate(0, y, z), m4.rotX(r)), (q) => q.box(0, 0, 0, 2 * S + 0.03, 0.02, 0.084, b)); } else k.at(m4.mul(m4.translate(0, 0.29, -0.18), m4.rotX(0.25)), (q) => q.box(0, 0, 0, 0.56, 0.03, 0.52));
    // fan back
    k.at(m4.mul(m4.translate(0, 0.17, 0.085), m4.rotX(0.46)), (q) => {
      const n = 7; if (q.mid) for (let i = 0; i < n; i++) { const c = i - 3, L = 0.83 - 0.02 * c * c, w0 = 0.032, w1 = 0.039; q.at(m4.mul(m4.translate(c * 0.069, 0, 0), m4.rotZ(-c * 0.032)), (f) => f.prism('z', [[-w0, 0], [w0, 0], [w1, L - 0.03], ...(f.near ? ([[w1 * 0.66, L - 0.006], [0, L], [-w1 * 0.66, L - 0.006]] as V2[]) : ([[0, L]] as V2[])), [-w1, L - 0.03]], 0, 0.019, { bevel: 0.004 })); } else q.prism('z', [[-0.23, 0], [0.23, 0], [0.31, 0.62], [0.12, 0.83], [-0.12, 0.83], [-0.31, 0.62]], 0, 0.02);
      if (q.mid) q.box(0, 0.45, 0.032, 0.66, 0.06, 0.024, b).box(0, 0.12, 0.032, 0.5, 0.07, 0.024, b);
    });
  },
};

/** The permanent steel parasols by the lake: a shallow faceted cone on a slim mast. */
export const umbrella_yellow: PropSpec = {
  lodDist: [20, 65], maxDist: 420, solid: 0.12,
  build(k) {
    k.mat(P.galv).cyl([0, 0, 0], [0, 2.86, 0], 0.045, 0.036, 14, 'top'); if (k.mid) k.turn(0, 0, [[0.12, 0], [0.12, 0.015], [0.06, 0.03], [0.05, 0.08]], 16);
    parasol(k, { r: 1.42, y0: 2.44, y1: 2.95, n: 12, cloth: [P.shellYellow], frill: 0.045, bare: true });
    if (!k.mid) return; k.mat(P.shellYellow).turn(0, 0, [[0.09, 2.9], [0.07, 2.97], [0, 3.0]], 12);
    if (k.near) { k.mat(P.galv).torus([0, 2.66, 0], [0, 1, 0], 0.72, 0.011, 24, 4); for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU, c = Math.cos(a), s = Math.sin(a); k.tube([[c * 0.04, 2.36, s * 0.04], [c * 0.72, 2.655, s * 0.72], [c * 1.34, 2.45, s * 1.34]], 0.011, 5); } }
  },
};

/** Pink fibreglass parasol with a softly scalloped rim. */
export const umbrella_pink: PropSpec = {
  lodDist: [20, 65], maxDist: 420, solid: 0.12,
  build(k) {
    k.mat(P.white).cyl([0, 0, 0], [0, 2.72, 0], 0.05, 0.032, 14, false); if (k.mid) k.turn(0, 0, [[0.11, 0], [0.11, 0.014], [0.065, 0.03], [0.052, 0.09]], 16);
    const N = 9, R = 1.3, f = (u: number, v: number): V3 => { const a = u * TAU, lobe = 0.5 + 0.5 * Math.cos(a * N), t = v, r = R * t * (1 - 0.055 * (1 - lobe) * t ** 3), y = 2.94 - 0.4 * t ** 2.15 - (t > 0.93 ? (t - 0.93) * 0.9 : 0) - 0.045 * (1 - lobe) * t ** 4; return [Math.cos(a) * r, y, Math.sin(a) * r]; };
    k.mat(P.shellPink).g.surface(N * k.pick(6, 3, 2), k.pick(7, 4, 2), (u, v) => f(u, 0.02 + 0.98 * v), { uv: (u, v) => [u, v] }); if (!k.mid) return;
    k.dome([0, 2.935, 0], [0, 1, 0], 0.05, 0.04, 10, 1); k.mat(P.white).turn(0, 0, [[0.034, 2.45], [0.05, 2.62], [0.11, 2.78], [0.24, 2.9]], 14);
  },
};

export const picnic_table: PropSpec = {
  lodDist: [14, 42], maxDist: 220, solid: 0.85,
  build(k) {
    const L = 1.83; k.mat(P.greyWood);
    if (k.mid) { for (let i = 0; i < 5; i++) k.plank(0, 0.745, -0.296 + i * 0.148, L, 0.038, 0.138, i, 0.005); for (const s of [-1, 1]) for (let i = 0; i < 2; i++) k.plank(0, 0.44, s * (0.615 + i * 0.147), L, 0.038, 0.138, i + 6 + s, 0.005); }
    else { k.plank(0, 0.745, 0, L, 0.038, 0.73, 1); for (const s of [-1, 1]) k.plank(0, 0.44, s * 0.69, L, 0.038, 0.285, s + 2); }
    for (const x of [-0.62, 0.62]) {
      for (const s of [-1, 1]) { const a = Math.atan2(0.44, 0.7); k.at(m4.mul(m4.translate(x + s * 0.02, 0.365, s * 0.41), m4.rotX(-s * a)), (q) => { const w = 0.05, t = s * w * Math.tan(a); q.grain([0, 0, 0], [0.038, 0.85, 0.1], x + s, () => q.prism('x', [[-w, 0.415 + t], [w, 0.415 - t], [w, -0.431 - t], [-w, -0.431 + t]], -0.019, 0.019, { bevel: 0.004 })); }); }
      k.plank(x - 0.045, 0.38, 0, 0.038, 0.09, 1.5, x, 0.004); if (k.mid) k.plank(x - 0.045, 0.685, 0, 0.038, 0.085, 0.7, x + 1, 0.004);
      if (k.mid) { const s = Math.sign(x); k.at(m4.mul(m4.translate(x - s * 0.27, 0.555, 0), m4.rotZ(s * 0.98)), (q) => q.plank(0, 0, 0, 0.036, 0.6, 0.085, x, 0.004)); }
      if (k.near) { k.mat(P.galv); for (const s of [-1, 1]) for (const [y, z] of [[0.38, 0.42], [0.685, 0.24]] as const) k.bolt([x + 0.042, y, s * z], [1, 0, 0], 0.012, 0.008); k.mat(P.greyWood); }
    }
  },
};

/** Cast-iron mooring bollard on the dock wall. */
export const bollard_dock: PropSpec = {
  lodDist: [16, 50], maxDist: 220, solid: 0.24,
  build(k) { k.mat(P.castIron).turn(0, 0, [[0.225, 0], [0.225, 0.028], [0.145, 0.05], [0.118, 0.12], [0.11, 0.25], [0.125, 0.315], [0.182, 0.352], [0.192, 0.392], [0.165, 0.432], [0.09, 0.458], [0, 0.465]], 14); },
};

export const lifebuoy: PropSpec = {
  lodDist: [14, 42], maxDist: 220, solid: 0.14,
  build(k) {
    k.mat(P.white).slab(0, 0, 1.98, 0.055, 0.085, 0.07, 0.008); if (k.near) k.mat(P.galv).slab(0, 0, 0.012, 0.055, 0.22, 0.2, 0.003);
    k.mat(P.red).prism('z', k.rr(0.8, 0.98, 0.05, 3).map(([x, y]): V2 => [x, y + 1.3]), -0.012, 0.012, { bevel: 0.004 });
    const a = 0.27; for (let i = 0; i < 4; i++) { const c = (i / 4) * TAU + 0.785; k.mat(P.orange).torus([0, 1.23, -0.082], [0, 0, 1], 0.285, 0.062, k.near ? 7 : 8, 9, c + a, c + TAU / 4 - a); k.mat(P.reflective).torus([0, 1.23, -0.082], [0, 0, 1], 0.285, 0.064, k.near ? 3 : 4, 9, c - a, c + a); }
    if (k.mid) k.front(0, 1.69, -0.0165, (q) => { q.mat(P.white); text(q, 'LIFE RING', 0, 0, 0.066, { align: 'c', weight: 1.25, keep: true }); if (q.near) q.rect(-0.33, -0.022, 0.66, 0.008); });
    if (!k.near) return;
    k.mat(P.white); for (let i = 0; i < 4; i++) { const c = (i / 4) * TAU + 0.785, p = (t: number): V3 => { const q = c + 0.24 + (TAU / 4 - 0.48) * t, r = 0.352 + 0.045 * Math.sin(t * Math.PI); return [Math.cos(q) * r, 1.23 + Math.sin(q) * r, -0.082]; }; k.tube(k.path(5, p), 0.006, 4); }
    k.mat(P.galv); for (const s of [-1, 1]) k.tube([[s * 0.14, 1.505, -0.012], [s * 0.14, 1.495, -0.16], [s * 0.14, 1.535, -0.17]], 0.007, 5, true); k.mat(P.yellow).torus([0, 0.87, -0.045], [0, 0, 1], 0.075, 0.02, 14, 5).mat(P.stainless).box(0, 0.93, -0.03, 0.03, 0.05, 0.05, 0.004);
  },
};

/**
 * The bench of Queens Quay West (West 8 and DTAH, 2015), after photographs: long slats of ipe, nine across the seat and more that curl under at both sides, on two ribs of cast aluminium,
 * painted red, whose foot runs out to one side like a skate. Nobody has a back to lean on.
 */
export const quay_bench: PropSpec = {
  lodDist: [14, 45], maxDist: 220, solid: 0.6,
  build(k) {
    const W = 2.7, flat = [-0.272, -0.204, -0.136, -0.068, 0, 0.068, 0.136, 0.204, 0.272] as const, curl = [[0.33, 0.407, 0.95], [0.341, 0.346, 1.75], [0.308, 0.295, 2.45]] as const; k.mat(P.ipe);
    if (k.mid) {
      flat.forEach((z, i) => k.plank(0, 0.436, z, W, 0.032, 0.056, i, 0.006));
      for (const s of [1, -1]) curl.forEach(([z, y, a], i) => k.at(m4.mul(m4.translate(0, y, z * s), m4.rotX(a * s)), (q) => q.mat(P.ipe).plank(0, 0, 0, W, 0.028, 0.056, i + (s > 0 ? 9 : 12), 0.006)));
    } else k.plank(0, 0.43, 0, W, 0.044, 0.66, 1).plank(0, 0.36, 0.33, W, 0.13, 0.03, 2).plank(0, 0.36, -0.33, W, 0.13, 0.03, 3);
    // the rib: outside round under the slats, inside open; the leg goes down from its near side and runs out into the foot
    const rib: V2[] = [[-0.31, 0.418], [-0.326, 0.36], [-0.296, 0.308], [-0.235, 0.27], [-0.2, 0.225], [-0.135, 0], [0.285, 0], [0.285, 0.022], [0.09, 0.122], [-0.075, 0.27], [-0.105, 0.35], [-0.07, 0.388], [0.165, 0.388], [0.205, 0.33], [0.262, 0.302], [0.312, 0.34], [0.31, 0.418]];
    k.mat(P.red); for (const x of [-0.98, 0.98]) k.prism('x', rib, x - 0.035, x + 0.035, { bevel: k.near ? 0.006 : 0, crease: 50 });
  },
};

/** A seat cut out of one block of pale stone, for two, with no back to lean on: it lies on a dark plinth that is set back, and a groove runs round it below the edge. */
export const stone_bench: PropSpec = {
  lodDist: [14, 45], maxDist: 220, solid: 0.6,
  build(k) {
    const W = 1.86, D = 0.52, b = 0.014; k.mat(P.concreteDark).slab(0, 0, 0.07, 0, W - 0.16, D - 0.14, 0, 'yY');
    if (!k.near) { k.mat(P.stone).slab(0, 0.06, 0.445, 0, W, D, 0); return; }
    k.mat(P.stone).slab(0, 0.06, 0.352, 0, W, D, b).slab(0, 0.36, 0.445, 0, W, D, b).mat(P.concreteDark).slab(0, 0.345, 0.367, 0, W - 0.02, D - 0.02, 0, 'yY');
  },
};
