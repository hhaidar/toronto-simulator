/**
 * What hangs on the walls of back lanes: steel doors, roller doors, meters, pipes, kitchen vents, lamps. The origin lies on the wall at the
 * ground (lamp and air conditioner: at their own middle), the model looks out of the wall to -Z.
 */
import { m4, type V2, type V3 } from '../../core/geo.ts';
import { defineMaterial, Emit } from '../../core/materials.ts';
import type { Kit, PropSpec } from './kit.ts';
import { P } from './mats.ts';

const DOOR = defineMaterial('lane.door', { color: [0.95, 0.95, 0.95], rough: 0.55, tint: true });
const SLAT = defineMaterial('lane.roller', { color: [0.95, 0.95, 0.95], rough: 0.46, metal: 0.25, tint: true });
const DUCT = defineMaterial('lane.duct', { color: [0.63, 0.645, 0.65], rough: 0.42, metal: 0.8 });
const GREASE = defineMaterial('lane.grease', { color: [0.16, 0.115, 0.07], rough: 0.35 });
const GAS = defineMaterial('lane.gas', { color: [0.57, 0.585, 0.57], rough: 0.55 }), GASPIPE = defineMaterial('lane.gaspipe', { color: [0.8, 0.62, 0.1], rough: 0.55 });
const LENS = defineMaterial('lane.lens', { color: [0.9, 0.89, 0.84], rough: 0.3, emissive: [1, 0.86, 0.66], emit: 26, channel: Emit.Night, noSnow: true });

/** Rows of ribs for a rolled steel curtain, as an outline in (z, y). */
const ribs = (y0: number, y1: number, pitch: number, z: number, d: number): V2[] => { const o: V2[] = [], n = Math.round((y1 - y0) / pitch), p = (y1 - y0) / n; for (let i = 0; i < n; i++) { const y = y0 + i * p; o.push([z, y + p * 0.04], [z - d * 0.85, y + p * 0.22], [z - d, y + p * 0.5], [z - d * 0.85, y + p * 0.78], [z, y + p * 0.96]); } return [[z + 0.012, y0], ...o, [z + 0.012, y1]]; };

export const back_door: PropSpec = {
  lodDist: [12, 45], maxDist: 170, solid: 0,
  build(k) {
    const W = 0.94, H = 2.08;
    k.mat(P.dark).box(-W / 2 - 0.035, H / 2 + 0.02, -0.032, 0.07, H + 0.09, 0.064, 0.006).box(W / 2 + 0.035, H / 2 + 0.02, -0.032, 0.07, H + 0.09, 0.064, 0.006).box(0, H + 0.05, -0.032, W + 0.14, 0.07, 0.064, 0.006);
    k.mat(DOOR).box(0, H / 2 + 0.015, -0.019, W, H, 0.03, 0.003, 'Z');
    if (!k.mid) return;
    k.mat(P.wornIron).box(0, 0.15, -0.036, W - 0.07, 0.24, 0.005, 0).box(W / 2 - 0.075, 1.03, -0.037, 0.06, 0.24, 0.008, 0.002); // kick plate, lock plate
    k.mat(P.concrete).slab(0, -0.03, 0.028, -0.2, 1.22, 0.4, 0.012);
    if (!k.near) return;
    k.mat(P.stainless).cyl([W / 2 - 0.075, 1.0, -0.04], [W / 2 - 0.075, 1.0, -0.085], 0.012, 0.012, 10).tube([[W / 2 - 0.075, 1.0, -0.085], [W / 2 - 0.1, 1.0, -0.092], [W / 2 - 0.19, 0.997, -0.09]], 0.0095, 8, true).cyl([W / 2 - 0.075, 1.11, -0.04], [W / 2 - 0.075, 1.11, -0.052], 0.021, 0.02, 14);
    for (const y of [0.24, 1.05, 1.86]) k.mat(P.dark).cyl([-W / 2 - 0.004, y - 0.055, -0.042], [-W / 2 - 0.004, y + 0.055, -0.042], 0.011, 0.011, 8); // hinges
    k.mat(P.black).cyl([0, 1.52, -0.034], [0, 1.52, -0.04], 0.011, 0.011, 10); // peephole
    k.front(0, 1.72, -0.036, (q) => { q.mat(P.cream).rect(-0.12, -0.035, 0.24, 0.07, 0.001).mat(P.ink).print(-0.105, 0.025, 0.21, 0.05, 2, 5, 0.004, 0.1); });
    k.mat(P.greyLight).box(-W / 2 - 0.19, 1.18, -0.02, 0.075, 0.12, 0.04, 0.006).mat(P.black).cyl([-W / 2 - 0.19, 1.19, -0.04], [-W / 2 - 0.19, 1.19, -0.045], 0.016, 0.016, 10); // bell
  },
};

export const roller_door: PropSpec = {
  lodDist: [14, 50], maxDist: 220, solid: 0,
  build(k) {
    const W = 2.62, H = 2.46;
    for (const s of [-1, 1]) { k.mat(P.greyLight).box(s * (W / 2 + 0.05), H / 2 + 0.05, -0.05, 0.1, H + 0.1, 0.1, 0.006); if (k.near) for (let y = 0.25; y < H; y += 0.55) k.bolt([s * (W / 2 + 0.075), y, -0.1], [0, 0, -1], 0.011, 0.008); }
    k.mat(SLAT); if (k.near) k.prism('x', ribs(0.1, H, 0.078, -0.024, 0.013), -W / 2, W / 2, { crease: 60, caps: false }); else k.box(0, (H + 0.1) / 2, -0.024, W, H - 0.1, 0.018, 0, 'Z');
    if (k.lod === 1) { k.mat(P.dark); for (let y = 0.33; y < H; y += 0.234) k.front(0, y, -0.0345, (q) => q.rect(-W / 2, -0.006, W, 0.012)); }
    k.mat(P.greyLight).box(0, 0.06, -0.03, W, 0.09, 0.045, 0.006); // foot bar
    k.mat(SLAT).prism('x', [[0, H - 0.02], [-0.27, H + 0.02], [-0.3, H + 0.06], [-0.3, H + 0.27], [-0.25, H + 0.33], [0, H + 0.35]], -W / 2 - 0.1, W / 2 + 0.1, { bevel: 0.006 }); // the box it rolls up into
    if (!k.near) return;
    k.mat(P.rubber).box(0, 0.012, -0.03, W, 0.024, 0.02, 0).mat(P.stainless).box(0.02, 0.36, -0.045, 0.12, 0.05, 0.02, 0.004).cyl([0.02, 0.36, -0.055], [0.02, 0.36, -0.075], 0.016, 0.016, 10);
    for (const x of [-0.85, 0.85]) k.mat(P.black).tube([[x - 0.07, 0.24, -0.04], [x - 0.06, 0.26, -0.075], [x + 0.06, 0.26, -0.075], [x + 0.07, 0.24, -0.04]], 0.007, 6);
  },
};

export const conduit: PropSpec = {
  lodDist: [12, 40], maxDist: 130, solid: 0,
  build(k) {
    k.mat(P.galv).tube(k.fillet([[-0.14, 0.02, -0.045], [-0.14, 1.12, -0.045]], 0.02), 0.024, 8, false).tube(k.fillet([[-0.14, 1.72, -0.045], [-0.14, 3.72, -0.045], [-0.14, 3.86, -0.045], [-0.14, 3.86, 0.03]], 0.1), 0.024, 8, false);
    k.mat(P.grey).box(-0.03, 1.42, -0.09, 0.42, 0.62, 0.18, 0.008);
    if (!k.mid) return;
    k.mat(P.greyLight).box(0.34, 1.52, -0.055, 0.2, 0.3, 0.11, 0.006).mat(P.galv).tube(k.fillet([[0.34, 1.66, -0.04], [0.34, 2.36, -0.04], [0.34, 2.36, 0.03]], 0.08), 0.014, 6, false).tube([[0.18, 1.5, -0.05], [0.24, 1.5, -0.05]], 0.014, 6, false);
    if (!k.near) return;
    for (const y of [0.5, 2.1, 2.8, 3.5]) k.mat(P.galv).box(-0.14, y, -0.02, 0.1, 0.022, 0.04, 0.003);
    k.mat(P.greyLight).cyl([-0.03, 1.52, -0.18], [-0.03, 1.52, -0.265], 0.082, 0.08, 20).mat(P.glass).dome([-0.03, 1.52, -0.265], [0, 0, -1], 0.078, 0.03, 18, 3); // the meter under its glass
    k.front(-0.03, 1.22, -0.1815, (q) => q.mat(P.yellow).rect(-0.07, -0.04, 0.14, 0.09).mat(P.ink).print(-0.058, 0.036, 0.116, 0.065, 3, 3, 0.004)); k.mat(P.red).box(0.455, 1.55, -0.07, 0.02, 0.13, 0.024, 0.004);
  },
};

export const gas_meter: PropSpec = {
  lodDist: [12, 40], maxDist: 130, solid: 0.28,
  build(k) {
    const n = 3; k.mat(GASPIPE).tube(k.fillet([[-0.72, 0.02, -0.16], [-0.72, 0.92, -0.16], [0.62, 0.92, -0.16]], 0.05), 0.021, 8, true).tube(k.fillet([[-0.72, 0.62, -0.16], [-0.72, 0.62, 0.03]], 0.02), 0.014, 6, false);
    for (let i = 0; i < n; i++) k.move(-0.38 + i * 0.43, 0, -0.17, (q) => {
      q.mat(GAS).box(0, 0.5, 0, 0.27, 0.32, 0.2, 0.03).box(0, 0.68, 0.005, 0.2, 0.07, 0.15, 0.015); if (!q.mid) return;
      q.mat(GASPIPE).tube([[-0.07, 0.7, 0], [-0.07, 0.92, 0.01]], 0.015, 6, false).tube(q.fillet([[0.07, 0.7, 0], [0.07, 0.8, 0], [0.07, 0.8, 0.2]], 0.04), 0.015, 6, false);
      q.mat(GAS).turn(0, 0, [[0, 0.33], [0.02, 0.33], [0.02, 0.34], [0, 0.34]], 6).cyl([0, 0.5, -0.095], [0, 0.5, -0.125], 0.098, 0.09, 20); if (!q.near) return;
      q.front(0, 0.585, -0.1035, (f) => f.mat(P.glass).rect(-0.075, -0.03, 0.15, 0.055, 0.002).mat(P.white).rect(-0.08, -0.034, 0.16, 0.063)); q.mat(GASPIPE).box(-0.07, 0.82, 0, 0.05, 0.035, 0.045, 0.006).box(-0.07, 0.82, -0.035, 0.018, 0.07, 0.012, 0.003);
    });
    k.at(m4.mul(m4.translate(-0.72, 0.74, -0.16), m4.rotX(-Math.PI / 2)), (q) => q.mat(GAS).turn(0, 0, [[0, -0.03], [0.085, -0.02], [0.1, 0], [0.085, 0.025], [0.045, 0.05], [0.03, 0.09], [0, 0.092]], 18)); // pressure regulator
    if (k.near) for (const x of [-0.6, 0.55]) k.mat(P.galv).box(x, 0.92, -0.07, 0.03, 0.03, 0.18, 0.003);
  },
};

export const vent_hood: PropSpec = {
  lodDist: [16, 55], maxDist: 260, solid: 0,
  build(k) {
    const w = 0.44, z = -0.3; k.mat(DUCT).prism('x', [[0.02, 2.62], [z, 2.62], [z - w / 2, 2.82], [z - w / 2, 3.12], [0.02, 3.12]], -w / 2, w / 2, { bevel: 0.006 });
    k.slab(0, 3.1, 5.7, z, w, w, 0.006); if (k.mid) for (let y = 3.7; y < 5.6; y += 0.62) k.slab(0, y, y + 0.032, z, w + 0.05, w + 0.05, 0.004);
    k.mat(DUCT).turn(0, z, k.pick<V2[]>([[0.2, 5.66], [0.2, 5.92], [0.34, 5.92], [0.34, 6.2], [0.31, 6.3], [0.12, 6.36], [0, 6.36]], [[0.2, 5.66], [0.34, 5.92], [0.34, 6.2], [0, 6.36]], [[0.3, 5.7], [0.32, 6.3], [0, 6.36]]), 20);
    if (!k.mid) return;
    for (const y of [3.4, 4.6]) k.mat(P.galv).box(-w / 2 - 0.02, y, -0.14, 0.03, 0.05, 0.32, 0.004).box(w / 2 + 0.02, y, -0.14, 0.03, 0.05, 0.32, 0.004);
    if (!k.near) return;
    k.front(0, 2.97, z - w / 2 - 0.002, (q) => { q.mat(P.stainless).rect(-0.14, -0.11, 0.28, 0.22, 0.002); }); k.mat(GREASE); for (const [x, l] of [[-0.12, 0.6], [-0.03, 0.95], [0.05, 0.42], [0.13, 0.7]] as const) k.front(x, 2.61 - l / 2, -0.003, (q) => q.poly([[-0.012, -l / 2], [0.004, -l / 2], [0.024, l / 2], [-0.026, l / 2]]));
  },
};

export const downpipe: PropSpec = {
  lodDist: [14, 45], maxDist: 150, solid: 0,
  build(k) {
    k.mat(DOOR).tube(k.fillet([[0, 3.86, -0.075], [0, 0.3, -0.075], [0, 0.14, -0.075], [0, 0.06, -0.22]], 0.08), 0.046, 10, false).prism('z', [[-0.055, 3.84], [0.055, 3.84], [0.15, 4.0], [0.15, 4.18], [-0.15, 4.18], [-0.15, 4.0]], -0.19, 0, { bevel: 0.005 });
    if (k.mid) k.box(0, 4.2, -0.1, 0.34, 0.03, 0.21, 0.005); if (k.near) for (const y of [0.7, 1.9, 3.1]) k.box(0, y, -0.055, 0.125, 0.028, 0.11, 0.004);
  },
};

export const wall_ac: PropSpec = {
  lodDist: [14, 45], maxDist: 170, solid: 0,
  build(k) {
    k.mat(P.cream).box(0, 0, -0.34, 0.82, 0.56, 0.3, 0.014); if (!k.mid) return;
    k.front(-0.1, 0, -0.4915, (q) => { q.mat(P.dark).dot(0, 0, 0.225, 0.001, 26); if (q.near) { q.mat(P.black).dot(0, 0, 0.05, 0.02, 12); q.mat(P.greyLight); for (let i = 0; i < 9; i++) q.ring(0, 0, 0.03 + i * 0.024, 0.034 + i * 0.024, 0.012, 26); for (let i = 0; i < 4; i++) { const a = (i * Math.PI) / 4; q.stroke([[-Math.cos(a) * 0.225, -Math.sin(a) * 0.225], [Math.cos(a) * 0.225, Math.sin(a) * 0.225]], 0.006, 0.0145); } } });
    for (const x of [-0.3, 0.3]) k.mat(P.galv).box(x, -0.3, -0.25, 0.035, 0.03, 0.5, 0.003).bar('x', [[-0.02, -0.62], [-0.44, -0.31]], 0.03, x - 0.004, x + 0.004).box(x, -0.46, -0.008, 0.035, 0.36, 0.012, 0.002);
    k.mat(P.white).tube(k.path(8, (t): V3 => [0.44 + 0.03 * Math.sin(t * 3), -0.12 - 0.5 * t, -0.3 + 0.3 * t]), 0.021, 6, false).tube([[0.4, -0.06, -0.3], [0.45, -0.1, -0.3]], 0.021, 6, true);
  },
};

export const wall_lamp: PropSpec = {
  lodDist: [12, 40], maxDist: 160, solid: 0, lights: [{ pos: [0, -0.08, -0.22], color: [1, 0.84, 0.62], intensity: 11, range: 13, dir: [0, -0.93, -0.37], cone: 1.35 }],
  build(k) {
    k.mat(P.charcoal).prism('x', [[0, -0.09], [-0.08, -0.09], [-0.2, 0.02], [-0.2, 0.06], [-0.04, 0.115], [0, 0.115]], -0.16, 0.16, { bevel: 0.008 });
    k.mat(LENS).at(m4.mul(m4.translate(0, -0.042, -0.142), m4.rotX(-0.74)), (q) => q.box(0, 0, 0, 0.25, 0.012, 0.13, 0.003)); if (k.near) k.mat(P.galv).tube([[0, 0.11, -0.03], [0, 0.42, -0.03], [0, 0.46, 0.02]], 0.011, 6, false);
  },
};
