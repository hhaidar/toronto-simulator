/** Plant and structures on flat roofs. */
import { m4, type V2, type V3 } from '../../core/geo.ts';
import { Kit, type PropSpec } from './kit.ts';
import { poster } from './lettering.ts';
import { P } from './mats.ts';

const TAU = Math.PI * 2;

/** Louvred opening in the drawing plane, centred, blades tipped out by `d`. */
function louvre(q: Kit, w: number, h: number, n: number, mat: number, d = 0.03, x = 0, y = 0): void {
  q.mat(P.plastic).rect(x - w / 2, y - h / 2, w, h); if (!q.mid) return;
  const m = q.near ? n : Math.max(3, Math.ceil(n / 3)), p = h / m; q.mat(mat); for (let i = 0; i < m; i++) { const b = y - h / 2 + i * p; q.g.quad([x - w / 2, b + p * 0.12, d], [x + w / 2, b + p * 0.12, d], [x + w / 2, b + p * 0.82, 0.004], [x - w / 2, b + p * 0.82, 0.004]); }
}
/** Draw on the four walls of a box footprint: f(kit, width, side) with side 0 = -Z, 1 = +X, 2 = +Z, 3 = -X. */
function walls(k: Kit, sx: number, sz: number, y: number, f: (q: Kit, w: number, side: number) => void): void {
  for (let s = 0; s < 4; s++) k.at(m4.mul(m4.translate(s === 1 ? sx / 2 : s === 3 ? -sx / 2 : 0, y, s === 0 ? -sz / 2 : s === 2 ? sz / 2 : 0), m4.rotY(s === 0 ? Math.PI : s === 1 ? Math.PI / 2 : s === 2 ? 0 : -Math.PI / 2)), (q) => f(q, s % 2 ? sz : sx, s));
}
/** Axial fan seen from above: throat, guard and, up close, turning blades. Top of the ring at y. */
function fan(k: Kit, x: number, y: number, z: number, r: number, h: number, mat: number, blades = 4): void {
  k.mat(mat).turn(x, z, [[r * 1.06, y - h], [r * 1.06, y - 0.03], [r * 1.09, y - 0.02], [r * 1.09, y], [r, y]], 22); k.mat(P.plastic).turn(x, z, [[r, y], [r * 0.98, y - Math.min(h, 0.16)], [0, y - Math.min(h, 0.16)]], 22);
  if (!k.near) return;
  k.g.beginPart({ kind: 'spin', pivot: [x, 0, z] }); k.mat(P.grey); for (let i = 0; i < blades; i++) { const a = (i / blades) * TAU, p = (q: number, t: number, dy: number): V3 => [x + Math.cos(a + t) * q, y - 0.09 + dy, z + Math.sin(a + t) * q]; k.g.quad2(p(r * 0.18, 0.5, 0.03), p(r * 0.94, 0.3, 0.035), p(r * 0.94, -0.18, -0.03), p(r * 0.18, -0.5, -0.03)); }
  k.cyl([x, y - 0.13, z], [x, y - 0.045, z], r * 0.2, r * 0.18, 10, 'top'); k.g.endPart();
  k.at(m4.mul(m4.translate(x, y + 0.012, z), m4.rotX(-Math.PI / 2)), (q) => { q.mat(P.dark); for (const t of [0.3, 0.53, 0.76, 0.99]) q.ring(0, 0, r * t - 0.006, r * t + 0.006, 0, 22); for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI + 0.3, c = Math.cos(a) * r, s = Math.sin(a) * r; q.stroke([[-c, -s], [c, s]], 0.012, 0.003); } });
}

export const ac_unit: PropSpec = {
  lodDist: [28, 90], maxDist: 700, solid: 0.9,
  build(k) {
    const W = 1.5, D = 1.05, B = 0.16, H = 1.22;
    if (k.mid) for (const x of [-0.55, 0.55]) k.mat(P.greyWood).plank(x, B / 2, 0, 0.14, B, D + 0.3, x, 0.006); else k.mat(P.dark).box(0, B / 2, 0, 1.2, B, 0.9);
    k.mat(P.greyLight).box(0, B + (H - B) / 2, 0, W, H - B, D, 0.012); fan(k, 0.26, H + 0.07, 0, 0.43, 0.07, P.charcoal);
    walls(k, W, D, 0, (q, w, s) => { q.move(0, 0, 0.0045, (f) => { if (s === 0) louvre(f, 0.86, 0.86, 22, P.grey, 0.014, -0.24, 0.7); else if (s < 3) louvre(f, w - 0.16, 0.86, 22, P.grey, 0.014, 0, 0.7); else if (f.near) f.mat(P.grey).stroke([[-w / 2 + 0.05, 0.22], [w / 2 - 0.05, 0.22], [w / 2 - 0.05, 1.16], [-w / 2 + 0.05, 1.16]], 0.008, 0, true); }); });
    if (!k.near) return;
    k.front(-0.49, 0.72, -D / 2 - 0.004, (q) => { q.mat(P.grey).stroke([[-0.2, -0.46], [0.2, -0.46], [0.2, 0.42], [-0.2, 0.42]], 0.007, 0, true); q.mat(P.white).rect(-0.13, 0.12, 0.24, 0.17); q.mat(P.ink).print(-0.12, 0.28, 0.22, 0.15, 7, 5, 0.004); q.mat(P.yellow).rect(-0.13, 0.0, 0.1, 0.08); q.mat(P.charcoal).box(0.1, -0.2, 0.01, 0.1, 0.04, 0.022, 0.006); });
    k.mat(P.plastic).tube(k.fillet([[-W / 2 + 0.02, 0.42, 0.1], [-W / 2 - 0.16, 0.42, 0.1], [-W / 2 - 0.16, 0.0, 0.1]], 0.09, 4), 0.032, 8); k.mat(P.galv).tube(k.fillet([[-W / 2 + 0.02, 0.62, -0.16], [-W / 2 - 0.1, 0.62, -0.16], [-W / 2 - 0.1, 0.0, -0.16]], 0.07, 4), 0.017, 7);
  },
};

export const ac_large: PropSpec = {
  lodDist: [45, 140], maxDist: 1400, solid: 2.4,
  build(k) {
    const L = 5.2, D = 2.2, B = 0.36, H = 2.12;
    k.mat(P.dark).slab(0, 0, B, 0, L - 0.3, D - 0.25, 0, 'yY'); k.mat(P.greyLight).box(0, B + (H - B) / 2, 0, L, H - B, D, 0.02).box(0, B + 0.03, 0, L + 0.05, 0.08, D + 0.05, 0.01);
    // coil end with three fans, filter end with a rain hood
    for (const [x, z] of k.mid ? [[1.05, -0.5], [1.05, 0.5], [2.05, -0.5], [2.05, 0.5]] as V2[] : [[1.55, 0]] as V2[]) fan(k, x, H + 0.13, z, k.mid ? 0.41 : 0.8, 0.13, P.grey);
    walls(k, L, D, 0, (q, w, s) => q.move(0, 0, 0.005, (f) => {
      if (s === 1) louvre(f, w - 0.3, 1.36, 24, P.grey, 0.02, 0, 1.26); else if (s !== 3) { const m = s === 0 ? -1 : 1; louvre(f, 1.75, 1.36, 24, P.grey, 0.02, m * 1.6, 1.26); if (f.mid) { f.mat(P.grey); for (const x of [0.55, -0.45, -1.45]) f.stroke([[m * x, B + 0.1], [m * x, H - 0.04]], 0.012); } if (f.near) { for (const x of [0.4, -0.6]) for (const y of [0.85, 1.7]) f.mat(P.charcoal).box(m * x, y, 0.014, 0.05, 0.15, 0.03, 0.006); f.mat(P.white).rect(m * -0.95 - 0.16, 1.45, 0.32, 0.2, 0); f.mat(P.ink).print(m * -0.95 - 0.14, 1.63, 0.28, 0.16, 6, 3, 0.004); } }
    }));
    for (const s of [-1, 1]) k.mat(P.greyLight).prism('x', [[s * (D / 2), 1.92], [s * (D / 2 + 0.5), 1.42], [s * (D / 2 + 0.5), 1.36], [s * (D / 2), 1.36]], -2.45, -1.6, { bevel: 0.006, crease: 10 });
    // ducts off the end, down through the roof; gas line and conduit
    k.mat(P.galv).prism('z', [[-L / 2 + 0.02, 1.82], [-L / 2 - 0.6, 1.82], [-L / 2 - 0.86, 1.66], [-L / 2 - 0.92, 1.4], [-L / 2 - 0.92, 0], [-L / 2 - 0.3, 0], [-L / 2 - 0.3, 1.06], [-L / 2 + 0.02, 1.06]], -0.75, 0.35, { bevel: 0.008, crease: 50 });
    if (k.mid) { for (const y of [0.3, 0.95]) k.box(-L / 2 - 0.61, y, -0.2, 0.68, 0.045, 1.16, 0.005); k.mat(P.yellow).tube(k.fillet([[-0.2, 0.62, D / 2], [-0.2, 0.62, D / 2 + 0.22], [-0.2, 0.1, D / 2 + 0.22], [2.3, 0.1, D / 2 + 0.22]], 0.08, 3), 0.028, 8, true); for (const x of [0.6, 1.8]) k.mat(P.greyWood).box(x, 0.036, D / 2 + 0.22, 0.12, 0.07, 0.26, 0.004); }
  },
};

/** Turbine ventilator: spinning vaned head on a flashed pipe, 1.45 m tall. */
export const vent: PropSpec = {
  lodDist: [26, 85], maxDist: 520, solid: 0.35,
  build(k) {
    k.mat(P.dark).turn(0, 0, [[0.4, 0], [0.4, 0.03], [0.24, 0.1], [0.215, 0.14]], 14); k.mat(P.galv).cyl([0, 0.08, 0], [0, 0.95, 0], 0.205, 0.205, 14, false).turn(0, 0, [[0.21, 0.92], [0.29, 0.95], [0.29, 0.985], [0.2, 0.985]], 14);
    if (k.mid) k.mat(P.plastic).turn(0, 0, [[0.17, 0.985], [0.215, 1.12], [0.21, 1.26], [0.14, 1.38]], k.pick(10, 12, 12)); else k.mat(P.galv).g.lathe(0, 0, [[0.2, 0.985], [0.29, 1.13], [0.28, 1.26], [0.2, 1.38]], 6);
    k.g.beginPart({ kind: 'spin', pivot: [0, 0, 0] }); const n = k.pick(16, 9, 0), R = (t: number) => 0.21 + 0.1 * Math.sin(t * Math.PI) ** 0.8; k.mat(P.galv);
    for (let i = 0; i < n; i++) { const a = (i / n) * TAU, w = (TAU / n) * 0.72, m = k.pick(4, 2, 1), g = k.g, b = g.vertexCount; for (let j = 0; j <= m; j++) { const t = j / m, y = 0.99 + 0.4 * t, r = R(t); for (const [q, o] of [[a, 1], [a + w, 0.86]] as const) g.v([Math.cos(q) * r * o, y, Math.sin(q) * r * o], [Math.cos(a + w * 0.9), 0.5 * (t - 0.5), Math.sin(a + w * 0.9)], q * r, y); } for (let j = 0; j < m; j++) { const c = b + j * 2; g.tri(c, c + 2, c + 3); g.tri(c, c + 3, c + 1); } }
    k.turn(0, 0, [[0.225, 1.375], [0.22, 1.4], [0.13, 1.435], [0, 1.45]], 14); k.g.endPart();
  },
};

export const cooling_tower: PropSpec = {
  lodDist: [55, 170], maxDist: 1800, solid: 1.9,
  build(k) {
    const W = 3.2, Y0 = 0.32, Y1 = 2.95, h = W / 2;
    for (const x of k.mid ? [-1.2, 0, 1.2] : [0]) k.mat(P.dark).box(x, Y0 / 2, 0, k.mid ? 0.16 : 2.6, Y0, W - 0.1, 0.01); k.mat(P.galv).slab(0, Y0, Y0 + 0.55, 0, W, W, 0.015).slab(0, Y0 + 0.55, Y1, 0, W - 0.12, W - 0.12, 0.015).slab(0, Y1 - 0.08, Y1 + 0.03, 0, W + 0.04, W + 0.04, 0.012);
    walls(k, W - 0.12, W - 0.12, 0, (q, w, s) => q.move(0, 0, 0.005, (f) => { if (s % 2) louvre(f, w - 0.25, 1.85, 16, P.greyLight, 0.075, 0, 1.92); else if (f.mid) { f.mat(P.grey); for (let i = -3; i <= 3; i++) f.box(i * 0.42, 1.92, 0.012, 0.05, 1.95, 0.03, 0); } }));
    // fan stack
    k.mat(P.greyLight).turn(0, 0, [[1.3, Y1 + 0.03], [1.22, Y1 + 0.16], [1.17, Y1 + 0.4], [1.24, 3.76], [1.24, 3.8], [1.19, 3.8]], 30); k.mat(P.plastic).turn(0, 0, [[1.19, 3.8], [1.12, Y1 + 0.42], [1.14, Y1 + 0.06], [0, Y1 + 0.06]], 30);
    if (k.near) {
      k.g.beginPart({ kind: 'spin', pivot: [0, 0, 0] }); k.mat(P.grey); for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU, p = (r: number, t: number, y: number): V3 => [Math.cos(a + t) * r, y, Math.sin(a + t) * r]; k.g.quad2(p(0.2, 0.55, 3.5), p(1.08, 0.13, 3.46), p(1.08, -0.13, 3.36), p(0.2, -0.55, 3.32)); } k.cyl([0, 3.28, 0], [0, 3.55, 0], 0.22, 0.2, 12, 'top'); k.g.endPart();
      k.mat(P.galv); for (const a of [0.4, 0.4 + Math.PI / 2]) k.g.tube([[Math.cos(a) * 1.2, 3.83, Math.sin(a) * 1.2], [-Math.cos(a) * 1.2, 3.83, -Math.sin(a) * 1.2]], 0.025, 5); k.at(m4.mul(m4.translate(0, 3.815, 0), m4.rotX(-Math.PI / 2)), (q) => { for (const r of [0.45, 0.8, 1.12]) q.ring(0, 0, r - 0.012, r + 0.012, 0, 26); });
    }
    if (!k.mid) return;
    // ladder, rail and riser pipe
    k.mat(P.galv); for (const x of [0.9, 1.3]) k.tube([[x, 0, -h - 0.16], [x, Y1 + 1.0, -h - 0.16], [x, Y1 + 1.0, -h + 0.35]], 0.02, 5); for (let i = 0; i < k.pick(10, 5, 0); i++) k.g.tube([[0.9, 0.35 + i * k.pick(0.29, 0.58, 1), -h - 0.16], [1.3, 0.35 + i * k.pick(0.29, 0.58, 1), -h - 0.16]], 0.013, 4, false);
    k.mat(P.greenPipe).tube(k.fillet([[-0.7, 0.62, h - 0.05], [-0.7, 0.62, h + 0.3], [-0.7, 2.7, h + 0.3], [-0.7, 2.7, h - 0.08]], 0.24, 4), 0.12, 12); k.tube(k.fillet([[0.5, 0.55, h - 0.05], [0.5, 0.55, h + 0.36], [0.5, 0.0, h + 0.36]], 0.22, 4), 0.14, 12); if (k.near) for (const y of [1.2, 2.1]) k.mat(P.galv).cyl([-0.7, y, h + 0.3], [-0.7, y + 0.05, h + 0.3], 0.17, 0.17, 14);
  },
};

/** Old timber tank on steel legs. */
export const water_tank: PropSpec = {
  lodDist: [55, 170], maxDist: 1800, solid: 1.9,
  build(k) {
    const R = 1.62, Y0 = 2.25, Y1 = 4.85, F = 1.15;
    k.mat(P.rust); for (const x of [-F, F]) for (const z of [-F, F]) { k.box(x, Y0 / 2, z, 0.14, Y0, 0.14, 0.006); if (k.mid) k.box(x, 0.02, z, 0.36, 0.04, 0.36, 0.004); }
    for (const s of [-1, 1]) { k.box(s * F, Y0 - 0.09, 0, 0.12, 0.2, 2 * F + 0.5, 0.006).box(0, Y0 - 0.09, s * F, 2 * F + 0.5, 0.2, 0.12, 0.006); if (k.mid) for (const d of [-1, 1]) { k.g.tube([[s * F, 0.2, d * F], [s * F, Y0 - 0.2, -d * F]], 0.022, 4, false); k.g.tube([[d * F, 0.2, s * F], [-d * F, Y0 - 0.2, s * F]], 0.022, 4, false); } }
    if (k.mid) for (let i = -4; i <= 4; i++) k.mat(P.greyWood).box(i * 0.36, Y0 + 0.05, 0, 0.12, 0.12, 2 * Math.sqrt(R * R - (i * 0.36) ** 2) + 0.1, 0);
    k.mat(P.greyWood).turn(0, 0, [[R, Y0 + 0.11], [R * 0.985, Y1]], 26); k.g.disc([0, Y0 + 0.11, 0], [0, -1, 0], R, k.seg(26));
    k.mat(P.rust); for (let i = 0; i < k.pick(8, 4, 2); i++) { const t = (i + 0.4) / k.pick(8, 4, 2), y = Y0 + 0.15 + (Y1 - Y0 - 0.25) * t ** 1.15, r = R * (1 - 0.015 * t) + 0.014; const h = k.pick(0.022, 0.03, 0.035); k.turn(0, 0, [[r, y - h], [r, y + h]], 26); }
    k.mat(P.dark).turn(0, 0, [[R + 0.1, Y1 - 0.05], [R + 0.11, Y1 + 0.02], [0.18, Y1 + 0.78], [0.1, Y1 + 0.9], [0, Y1 + 0.93]], 26);
    k.mat(P.galv).cyl([0, 0, 0], [0, Y0 + 0.1, 0], 0.09, 0.09, 10, false); if (!k.mid) return;
    const z = -R - 0.1; for (const x of [-0.2, 0.2]) k.g.tube([[x, 0, z - 0.06], [x, Y1 + 0.05, z - 0.02], [x, Y1 + 0.3, -R + 0.25]], 0.018, 4, false); for (let i = 0; i < k.pick(16, 8, 0); i++) k.g.tube([[-0.2, 0.3 + i * k.pick(0.29, 0.58, 1), z - 0.05], [0.2, 0.3 + i * k.pick(0.29, 0.58, 1), z - 0.05]], 0.012, 4, false);
  },
};

/** Three-sided lattice mast with sector panels and an obstruction light, 9.6 m. */
export const antenna: PropSpec = {
  lodDist: [60, 200], maxDist: 2200, solid: 0.5,
  build(k) {
    const H = 8.2, T = k.pick(1, 1.3, 2), c = (i: number, y: number): V3 => { const a = (i / 3) * TAU + Math.PI / 6, r = 0.32 - 0.14 * (y / H); return [Math.cos(a) * r, y, Math.sin(a) * r]; };
    k.mat(P.concrete).slab(0, 0, 0.14, 0, 1.1, 1.1, 0.02, 'y'); k.mat(P.galv); for (let i = 0; i < 3; i++) k.g.tube([c(i, 0.1), c(i, H)], 0.026 * T, k.pick(6, 4, 3), false);
    const n = k.pick(16, 11, 6); for (let j = 0; j < n; j++) for (let i = 0; i < 3; i++) { const a = 0.2 + ((H - 0.2) * j) / n, b = 0.2 + ((H - 0.2) * (j + 1)) / n; k.g.tube([c(i + (j % 2), a), c(i + 1 - (j % 2), b)], 0.012 * T, 3, false); if (k.near) k.g.tube([c(i, b), c(i + 1, b)], 0.01, 3, false); }
    // sector antennas on stand-off arms, microwave drum, whip
    for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU - Math.PI / 2; k.move(0, 0, 0, (q) => { q.mat(P.white).box(0, 7.1, -0.62, 0.28, 1.5, 0.12, 0.03); if (q.mid) { q.mat(P.galv).cyl([0, 6.2, -0.5], [0, 8.0, -0.5], 0.03, 0.03, 8); for (const y of [6.6, 7.6]) q.g.tube([[0, y, -0.1], [0, y, -0.55]], 0.024, 5, false); } if (q.near) { q.mat(P.grey).box(0, 6.45, -0.42, 0.22, 0.32, 0.1, 0.01); q.mat(P.plastic).tube([[0.05, 6.35, -0.6], [0.05, 6.15, -0.52], [0.03, 5.6, -0.24]], 0.012, 5); } }, a); }
    k.mat(P.white).at(m4.mul(m4.translate(0.36, 4.7, -0.18), m4.rotX(-Math.PI / 2)), (q) => q.turn(0, 0, [[0.3, 0], [0.3, 0.16], [0.24, 0.2], [0, 0.22]], 18)); if (k.mid) k.at(m4.mul(m4.translate(0.36, 4.7, -0.18), m4.rotX(Math.PI / 2)), (q) => q.mat(P.grey).turn(0, 0, [[0.3, 0], [0.14, 0.08], [0, 0.1]], 18)); if (k.mid) k.mat(P.galv).g.tube([[0.12, 4.7, 0], [0.36, 4.7, -0.1]], 0.025, 5, false);
    k.mat(P.white).g.tube([[0, H - 0.2, 0], [0, 9.3, 0]], 0.02 * T, k.pick(6, 4, 3), false); k.mat(P.dark).cyl([0, 9.3, 0], [0, 9.38, 0], 0.07, 0.07, 10); k.mat(P.beacon).turn(0, 0, [[0.06, 9.38], [0.075, 9.46], [0.06, 9.56], [0, 9.6]], 12); if (k.mid) k.mat(P.grey).box(0.0, 0.62, 0.44, 0.6, 0.9, 0.3, 0.02);
  },
};

/** 1.8 m dish on a ballasted frame, tipped up towards -Z. */
export const dish: PropSpec = {
  lodDist: [30, 100], maxDist: 900, solid: 0.8,
  build(k) {
    const R = 0.92, D = 0.24, C: V3 = [0, 1.32, 0];
    k.mat(P.galv); for (const x of [-0.6, 0.6]) k.box(x, 0.05, 0.05, 0.08, 0.08, 1.7, 0.006); for (const z of [-0.65, 0.75]) k.box(0, 0.05, z, 1.3, 0.08, 0.08, 0.006); if (k.mid) for (const x of [-0.6, 0.6]) for (const z of [-0.45, 0.55]) k.mat(P.concreteDark).box(x, 0.17, z, 0.38, 0.18, 0.36, 0.012);
    k.mat(P.galv).cyl([0, 0.05, 0.12], [0, 1.2, 0.12], 0.065, 0.065, 12, 'top'); if (k.mid) for (const [x, z] of [[-0.6, 0.72], [0.6, 0.72], [0, -0.62]] as V2[]) k.g.tube([[x, 0.09, z], [0, 0.92, 0.12]], 0.022, 5, false);
    k.at(m4.mul(m4.translate(...C), m4.rotX(-Math.PI / 2 + 0.62)), (q) => { // bowl opens along local +Y
      const n = q.pick(6, 3, 2), prof = (o: number): V2[] => Array.from({ length: n + 1 }, (_, i) => { const r = (R * i) / n; return [r, D * (r / R) ** 2 + o]; });
      q.mat(P.white); q.g.lathe(0, 0, prof(0).reverse().concat().map(([r, y]): V2 => [r, y]), q.seg(28)); q.mat(P.greyLight); q.g.lathe(0, 0, prof(-0.02), q.seg(28)); q.mat(P.white).torus([0, D - 0.008, 0], [0, 1, 0], R, 0.014, 28, 5);
      q.mat(P.galv).box(0, -0.1, 0, 0.42, 0.18, 0.42, 0.02); const f: V3 = [0, 0.72, 0]; if (q.mid) for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU + Math.PI / 2; q.g.tube([[Math.cos(a) * R * 0.94, D * 0.9, Math.sin(a) * R * 0.94], [Math.cos(a) * 0.05, f[1], Math.sin(a) * 0.05]], 0.012, 5, false); } q.mat(P.grey).cyl([0, 0.6, 0], [0, 0.82, 0], 0.045, 0.07, 12); if (!q.mid) q.g.tube([[0, 0, 0], f], 0.02, 3, false);
    });
  },
};

/** Stair head house with a steel door towards -Z. */
export const stair_bulkhead: PropSpec = {
  lodDist: [45, 150], maxDist: 1500, solid: 2.2,
  build(k) {
    const W = 3.2, D = 4.4, H = 2.75; k.mat(P.stucco).slab(0, 0, H, 0, W, D, 0.01, 'yY'); k.mat(P.dark).slab(0, 0, 0.22, 0, W + 0.03, D + 0.03, 0.004, 'yY').slab(0, H - 0.1, H - 0.02, 0, W - 0.2, D - 0.2, 0, 'xXzZy');
    k.mat(P.greyLight); for (const s of [-1, 1]) k.box(s * (W / 2 - 0.02), H + 0.02, 0, 0.18, 0.1, D + 0.1, 0.01).box(0, H + 0.02, s * (D / 2 - 0.02), W + 0.1, 0.1, 0.18, 0.01);
    k.front(0.3, 0, -D / 2 - 0.006, (q) => {
      q.mat(P.charcoal).box(0, 1.1, 0.012, 1.12, 2.2, 0.05, 0.008); q.mat(P.grey).box(0, 1.1, 0.034, 0.95, 2.06, 0.03, 0.006); if (!q.mid) return;
      q.mat(P.stainless).box(0.38, 1.02, 0.062, 0.035, 0.2, 0.03, 0.006); q.move(0, 0.38, 0.05, (l) => louvre(l, 0.56, 0.36, 9, P.grey, 0.016)); q.mat(P.concrete).box(0, 0.05, 0.32, 1.4, 0.1, 0.62, 0.01); q.mat(P.yellow).rect(-0.14, 1.5, 0.28, 0.18, 0.052);
      if (q.near) { q.mat(P.ink).print(-0.12, 1.665, 0.24, 0.14, 4, 3, 0.056); for (const y of [0.4, 1.1, 1.85]) q.mat(P.galv).cyl([-0.49, y - 0.06, 0.05], [-0.49, y + 0.06, 0.05], 0.014, 0.014, 7); }
      q.mat(P.charcoal).box(0, 2.42, 0.05, 0.16, 0.12, 0.1, 0.01); q.mat(P.globe).box(0, 2.35, 0.1, 0.22, 0.13, 0.13, 0.02);
    });
    if (k.mid) { walls(k, W, D, 0, (q, w, s) => { if (s === 1) q.move(0.7, 1.95, 0.006, (f) => { f.mat(P.grey).box(0, 0, 0.0, 0.9, 0.6, 0.03, 0.006); f.move(0, 0, 0.02, (l) => louvre(l, 0.78, 0.48, 9, P.grey, 0.03)); }); }); k.mat(P.greyLight).cyl([-W / 2 - 0.05, 0.12, 1.6], [-W / 2 - 0.05, H - 0.1, 1.6], 0.045, 0.045, 9, false); k.mat(P.galv).turn(0.6, 0.9, [[0.16, H - 0.05], [0.16, H + 0.4], [0.26, H + 0.42], [0.2, H + 0.52], [0, H + 0.58]], 14); }
  },
};

/** Roof billboard, 10 × 3.5 m face towards -Z, lit from arms along its foot. */
export const billboard: PropSpec = {
  lodDist: [60, 200], maxDist: 2500, solid: 0,
  lights: [{ pos: [0, 3.2, -3.2], color: [1, 0.96, 0.9], intensity: 14, range: 18 }],
  build(k) {
    const W = 10, H = 3.5, Y = 1.5, T = k.pick(1, 1.2, 1.7);
    k.mat(P.dark).box(0, Y + H / 2, 0, W, H, 0.16, 0.02); k.front(0, Y, -0.085, (q) => { q.mat(P.greyLight).stroke([[-W / 2 + 0.05, 0.05], [W / 2 - 0.05, 0.05], [W / 2 - 0.05, H - 0.05], [-W / 2 + 0.05, H - 0.05]], 0.1, 0.012, true); poster(q, -W / 2 + 0.1, 0.1, W - 0.2, H - 0.2, 0, true, 0.004); });
    // trestles behind
    const xs = k.mid ? [-4.2, -1.4, 1.4, 4.2] : [-3.6, 3.6], b = (a: V3, c: V3, r: number) => k.mat(P.dark).g.tube([a, c], r * T, k.pick(5, 4, 3), false);
    for (const x of xs) { k.mat(P.dark).box(x, (Y + H) / 2 - 0.1, 0.16, 0.14, Y + H - 0.2, 0.16, 0.008); b([x, 4.6, 0.22], [x, 0.1, 2.6], 0.05); if (k.mid) { b([x, 0.14, 0.2], [x, 0.14, 2.6], 0.05); b([x, 2.4, 0.22], [x, 0.14, 2.55], 0.035); b([x, 2.4, 0.22], [x, 2.45, 1.38], 0.035); k.mat(P.concreteDark).box(x, 0.1, 2.6, 0.6, 0.2, 0.5, 0.01); } }
    if (k.mid) for (let i = 0; i < 3; i++) { b([xs[i]!, 0.3, 0.3], [xs[i + 1]!, 4.4, 0.3], 0.028); b([xs[i + 1]!, 0.3, 0.3], [xs[i]!, 4.4, 0.3], 0.028); }
    // catwalk and lamps
    k.mat(P.galv).box(0, Y - 0.12, -0.55, W, 0.05, 0.75, 0.006); if (k.near) { for (let i = 0; i <= 7; i++) k.g.tube([[-W / 2 + 0.05 + i * 1.414, Y - 0.1, -0.9], [-W / 2 + 0.05 + i * 1.414, Y + 0.45, -0.9]], 0.018, 4, false); k.g.tube([[-W / 2, Y + 0.45, -0.9], [W / 2, Y + 0.45, -0.9]], 0.018, 5, false); }
    if (k.mid) for (const x of [-3.75, -1.25, 1.25, 3.75]) { k.mat(P.charcoal).tube(k.fillet([[x, Y - 0.1, -0.2], [x, Y - 0.12, -1.55], [x, Y + 0.05, -1.75]], 0.2, 3), 0.025, 6); k.at(m4.mul(m4.translate(x, Y + 0.1, -1.78), m4.rotX(0.75)), (q) => { q.mat(P.charcoal).box(0, 0, 0, 0.5, 0.11, 0.22, 0.02); q.mat(P.led).box(0, 0.062, 0, 0.42, 0.014, 0.16, 0, 'y'); }); }
  },
};
