/** Work sites: cones, barriers, hoarding, covered scaffolding and the tower crane. */
import { m4, type V2, type V3 } from '../../core/geo.ts';
import { bothSides, stripes, type PropSpec } from './kit.ts';
import { poster, text } from './lettering.ts';
import { P } from './mats.ts';

export const cone: PropSpec = {
  lodDist: [12, 36], maxDist: 150, solid: 0.17,
  build(k) {
    const r = (y: number) => 0.13 - 0.105 * ((y - 0.06) / 0.65);
    k.mat(P.rubber).prism('y', k.rr(0.37, 0.37, 0.05, 2), 0, 0.034, { bevel: 0.009 });
    k.mat(P.orange).turn(0, 0, [[0.158, 0.034], [0.15, 0.046], [r(0.06), 0.06], [r(0.71), 0.71], [0.017, 0.708]], 20);
    k.mat(P.plastic).g.disc([0, 0.7, 0], [0, 1, 0], 0.024, k.seg(12));
    for (const [a, b] of [[0.27, 0.37], [0.44, 0.59]] as const) k.mat(P.reflective).turn(0, 0, [[r(a) + 0.003, a], [r(b) + 0.003, b]], 20);
  },
};

/** Striped two-board barricade with a flasher and a sandbag on one foot. */
export const barrier: PropSpec = {
  lodDist: [15, 45], maxDist: 220, solid: 0.6,
  build(k) {
    for (const s of [-1, 1]) for (const d of [-1, 1]) k.at(m4.mul(m4.translate(s * 0.82, 1.0, d * 0.02), m4.rotX(-d * 0.3)), (q) => q.mat(P.galv).box(0, -0.52, 0, 0.045, 1.04, 0.022, 0.004));
    k.mat(P.galv); if (k.mid) for (const s of [-1, 1]) { k.box(s * 0.82, 0.24, 0, 0.03, 0.03, 0.46, 0.003); if (k.near) for (const d of [-1, 1]) k.box(s * 0.82, 0.008, d * 0.33, 0.07, 0.016, 0.07, 0.003); }
    // boards on the front pair of legs, and one on the back
    for (const [y, z, lean] of [[0.86, -0.088, 0.3], [0.48, -0.204, 0.3], [0.86, 0.088, -0.3]] as const) k.at(m4.mul(m4.translate(0, y, z), m4.rotX(lean)), (q) => {
      q.mat(P.reflective).box(0, 0, 0, 2.0, 0.2, 0.024, 0.004); bothSides(q, 0, 0, 0, 0.0165, (f) => { f.mat(P.orange); stripes(f, 1.99, 0.19, f.pick(0.3, 0.3, 0.5), 0); });
      if (q.near) for (const x of [-0.82, 0.82]) q.mat(P.galv).bolt([x, 0, z < 0 ? -0.021 : 0.021], [0, 0, z < 0 ? -1 : 1], 0.012, 0.01);
    });
    if (!k.mid) return;
    k.mat(P.yellow).box(0.82, 1.06, 0, 0.13, 0.11, 0.075, 0.012).cyl([0.82, 1.115, 0], [0.82, 1.13, 0], 0.05, 0.05, 14); k.at(m4.mul(m4.translate(0.82, 1.215, 0), m4.rotX(Math.PI / 2)), (q) => { q.mat(P.yellow).cyl([0, -0.03, 0], [0, 0.03, 0], 0.095, 0.095, 18, false); q.mat(P.hazard).dome([0, 0.03, 0], [0, 1, 0], 0.09, 0.022, 18, 2).dome([0, -0.03, 0], [0, -1, 0], 0.09, 0.022, 18, 2); });
    k.mat(P.paper).ball([-0.82, 0.075, -0.2], [0.23, 0.075, 0.13], 12, 7); if (k.near) k.ball([-0.6, 0.075, -0.2], [0.03, 0.05, 0.05], 7, 4);
  },
};

/** Site fence module; repeat every `HOARDING_LENGTH` metres along x. Painted side to -Z, props and ballast behind. */
export const HOARDING_LENGTH = 2.4;
export const hoarding: PropSpec = {
  lodDist: [18, 60], maxDist: 360, solid: 0.3,
  build(k) {
    const W = HOARDING_LENGTH, H = 2.42;
    for (const s of k.mid ? [-1, 1] : [0]) k.mat(P.greyLight).box(s * W / 4, 1.255, 0, s ? W / 2 - 0.005 : W, 2.33, 0.018, 0.002, 'Z');
    k.mat(P.ply).g.quad([-W / 2, 0.09, 0.0095], [W / 2, 0.09, 0.0095], [W / 2, 2.39, 0.0095], [-W / 2, 2.39, 0.0095]);
    k.mat(P.teal).box(0, 0.19, -0.014, W, 0.22, 0.016, 0.003, 'xX').box(0, H + 0.02, 0, W, 0.045, 0.15, 0.006, 'xX'); if (k.near) k.mat(P.plastic); k.g.quad([-W / 2, 0.0, 0.0], [-W / 2, 0.085, 0], [W / 2, 0.085, 0], [W / 2, 0, 0]);
    // timber behind
    for (const y of k.mid ? [0.35, 1.3, 2.25] : [1.3]) k.mat(P.ply).plank(0, y, 0.03, W, 0.09, 0.038, y, 0.003);
    for (const s of [-1, 1]) {
      k.mat(P.ply).plank(s * 0.6, 1.205, 0.07, 0.09, 2.37, 0.04, s + 2, 0.003); if (!k.mid) continue;
      const a: V2 = [0.1, 2.0], b: V2 = [1.12, 0.1]; k.at(m4.mul(m4.translate(s * 0.6, (a[1] + b[1]) / 2, (a[0] + b[0]) / 2), m4.rotX(-Math.atan2(b[0] - a[0], a[1] - b[1]))), (q) => q.mat(P.ply).plank(0, 0, 0, 0.038, Math.hypot(b[0] - a[0], a[1] - b[1]), 0.09, s, 0.003));
      k.mat(P.ply).plank(s * 0.6 + 0.045, 0.07, 0.6, 0.04, 0.09, 1.05, s, 0.003); k.mat(P.concrete).slab(s * 0.6, 0, 0.32, 1.16, 0.55, 0.36, 0.015);
    }
    // bills pasted over each other, a safety sign, screws
    k.front(0, 0, -0.013, (q) => {
      const bill = (x: number, y: number, w: number, h: number, kind: 0 | 1 | 2 | 3, turn: number, z: number) => q.at(m4.mul(m4.translate(x, y, z), m4.rotZ(turn)), (b) => { b.mat(P.paper).rect(-w / 2 - 0.02, -h / 2 - 0.02, w + 0.04, h + 0.04); poster(b, -w / 2, -h / 2, w, h, kind, false, 0.003); });
      bill(-0.8, 1.36, 0.62, 0.93, 1, 0.012, 0); bill(-0.13, 1.35, 0.62, 0.93, 3, -0.008, 0.0005); if (q.mid) { q.mat(P.paper).at(m4.mul(m4.translate(-0.45, 0.72, 0.022), m4.rotZ(-0.05)), (b) => b.rect(-0.1, -0.13, 0.21, 0.28)); }
      q.move(0.75, 1.42, 0, (s) => { s.mat(P.yellow).box(0, 0, 0.002, 0.6, 0.8, 0.005, 0); s.mat(P.ink).stroke([[-0.28, -0.38], [0.28, -0.38], [0.28, 0.38], [-0.28, 0.38]], 0.014, 0.0055, true); if (!s.mid) return; s.poly([[-0.13, 0.12], [0.13, 0.12], [0, 0.33]], 0.0055); s.mat(P.yellow).poly([[-0.085, 0.145], [0.085, 0.145], [0, 0.283]], 0.007); s.mat(P.ink).rect(-0.008, 0.19, 0.016, 0.05, 0.0085).rect(-0.008, 0.165, 0.016, 0.014, 0.0085); text(s, 'HARD HATS', 0, 0.0, 0.066, { align: 'c', z: 0.0055, weight: 1.2, keep: true }); text(s, 'REQUIRED', 0, -0.1, 0.066, { align: 'c', z: 0.0055, weight: 1.2, keep: true }); if (s.near) s.print(-0.22, -0.16, 0.44, 0.15, 4, 3, 0.0055); });
      if (q.near) { q.mat(P.castIron); for (const x of [-1.17, -0.03, 0.03, 1.17]) for (const y of [0.4, 0.86, 1.32, 1.78, 2.24]) q.dot(x, y, 0.006, 0.005, 6); }
    });
  },
};

/** One bay of the covered walkway: walk through along x under the deck, netting on the road side. Repeat every 2.1 m. */
export const SCAFFOLD_BAY = 2.1;
export const scaffold: PropSpec = {
  lodDist: [20, 70], maxDist: 420, solid: 0,
  build(k) {
    const X = SCAFFOLD_BAY / 2, Z = 0.75, D = 2.48, H = 4.45, r = 0.024, pipe = (a: V3, b: V3, q = r) => k.mat(P.galv).tube([a, b], k.pick(q, q, q * 1.3), 7);
    for (const x of [-X, X]) {
      for (const z of [-Z, Z]) { k.mat(P.galv).cyl([x, 0.02, z], [x, H, z], r, r, 9, 'top'); if (k.mid) { k.box(x, 0.028, z, 0.14, 0.012, 0.14, 0); k.mat(P.ply).box(x, 0.012, z, 0.24, 0.024, 0.24, 0.004); } if (k.near) k.mat(P.castIron).cyl([x, 0.13, z], [x, 0.17, z], 0.045, 0.045, 8); }
      for (const y of k.mid ? [D - 0.06, D - 0.42, 3.42, 4.3] : [D - 0.06, 4.3]) pipe([x, y, -Z], [x, y, Z]);
      if (k.mid) { pipe([x, D - 0.42, -0.28], [x, D - 0.06, -0.28]); pipe([x, D - 0.42, 0.28], [x, D - 0.06, 0.28]); }
    }
    for (const z of [-Z, Z]) for (const y of k.mid ? [D - 0.06, 3.0, 3.5, 4.3] : [D - 0.06, 4.3]) pipe([-X, y, z], [X, y, z]);
    // diagonal braces
    pipe([-X, 0.35, Z + 0.035], [X, 2.1, Z + 0.035], 0.018); if (k.mid) pipe([X, 0.35, Z + 0.06], [-X, 2.1, Z + 0.06], 0.018);
    pipe([-X, D + 0.1, -Z - 0.03], [X, 4.2, -Z - 0.03], 0.018);
    if (k.near) { k.mat(P.castIron); for (const x of [-X, X]) for (const z of [-Z, Z]) for (const y of [D - 0.06, 3.0, 3.5, 4.3]) k.box(x, y, z, 0.075, 0.075, 0.075, 0.012); }
    // deck and toe boards
    for (let i = 0; i < k.pick(5, 5, 1); i++) k.mat(P.greyWood).plank(0, D, k.mid ? -0.6 + i * 0.3 : 0, 2.08, 0.042, k.mid ? 0.285 : 1.48, i, 0.004); if (k.mid) for (const z of [-Z + 0.03, Z - 0.03]) k.mat(P.greyWood).plank(0, D + 0.12, z, 2.08, 0.18, 0.03, z, 0.004);
    // debris net tied to the outer face
    const nx = k.pick(18, 8, 2), ny = k.pick(6, 3, 1), tie = (t: number, n: number) => Math.abs(Math.sin(t * Math.PI * n)) ** 0.7, y0 = D - 0.2, y1 = H - 0.08;
    k.mat(P.net).g.surface(nx, ny, (u, v) => { const e = Math.sin(v * Math.PI), sag = 0.05 * tie(u, 4) * (v - 0.5) * 2; return [X - 2 * X * u, y0 + (y1 - y0) * v - (v > 0.5 ? sag : -sag * 0.6) - (v > 0.99 ? 0 : 0.012 * Math.sin(u * 17)), -Z - 0.045 - e * (0.05 + 0.032 * Math.sin(u * 23 + v * 2.2) + 0.022 * Math.sin(u * 41 - v * 3)) - 0.03 * (1 - v) * tie(u, 4)]; }, { uv: (u) => [0.15 * u, 0] });
    if (k.near) { k.mat(P.orange); for (const x of [-X, X]) for (const z of [-Z]) k.cyl([x, 0.35, z], [x, 1.35, z], 0.036, 0.036, 10, false); }
  },
};

/** Hammerhead crane, 53 m under the hook, 50 m jib towards -Z. */
export const tower_crane: PropSpec = {
  lodDist: [150, 480], maxDist: 4000, solid: 2.9,
  build(k) {
    const H = 53, h = 0.95, J = H + 1.9, T = 1.35, g = k.g, thick = k.pick(1, 1.25, 2.1), bar = (a: V3, b: V3, r: number, n = 3) => g.tube([a, b], r * thick, n, false);
    // footing and mast: four chords, zigzag lacing on every face
    k.mat(P.concrete).slab(0, 0, 0.9, 0, 5.6, 5.6, 0.04, 'y'); if (k.near) for (const x of [-1, 1]) for (const z of [-1, 1]) k.mat(P.castIron).slab(x * h, 0.9, 1.0, z * h, 0.55, 0.55, 0.01, 'y');
    k.mat(P.yellow); for (const x of [-h, h]) for (const z of [-h, h]) g.box(x, (H + 0.9) / 2, z, 0.17 * thick, H - 0.9, 0.17 * thick, 'yY');
    const n = k.pick(26, 18, 9), p = (H - 1.1) / n, C: V2[] = [[-h, -h], [h, -h], [h, h], [-h, h]];
    for (let i = 0; i < n; i++) for (let f = 0; f < 4; f++) { const a = C[f]!, b = C[(f + 1) % 4]!, y = 1 + i * p, [s, e] = (i + f) % 2 ? [a, b] : [b, a]; bar([s[0], y, s[1]], [e[0], y + p, e[1]], 0.045); if (k.near) bar([a[0], y + p, a[1]], [b[0], y + p, b[1]], 0.04); }
    if (k.near) { k.mat(P.galv); for (const x of [-0.2, 0.2]) bar([x, 1, 0.75], [x, H, 0.75], 0.022); for (let i = 0; i < 17; i++) g.box(0, 3.4 + i * 3, 0.1, 1.5, 0.05, 1.5, 'xXzZ'); } // ladder and landings
    // slewing ring, turntable, cat head
    k.mat(P.greyLight).cyl([0, H - 0.1, 0], [0, H + 0.35, 0], 1.45, 1.45, 20); g.beginPart({ kind: 'slew', pivot: [0, H, 0], level: [0, H, -51], rate: 0 }); k.mat(P.yellow).box(0, H + 0.95, 0, 2.0, 1.2, 2.0, 0.05);
    const A = H + 10.2; for (const x of [-0.75, 0.75]) for (const z of [-0.8, 0.8]) bar([x, H + 1.5, z], [x * 0.2, A, 0.25 + z * 0.15], 0.085, 4);
    for (let i = 0; i < k.pick(6, 3, 0); i++) { const c = k.near ? 1 : 2, a = (i * c) / 6, b = ((i + 1) * c) / 6, q = (t: number, x: number, z: number): V3 => [x * 0.75 * (1 - 0.8 * t), H + 1.5 + (A - H - 1.5) * t, z * 0.8 * (1 - 0.85 * t) + 0.25 * t], s = i % 2 ? 1 : -1; for (const w of [-1, 1]) { bar(q(a, w, s), q(b, w, -s), 0.035); bar(q(a, s, w), q(b, -s, w), 0.035); } }
    k.mat(P.steel).cyl([-0.35, A, 0.25], [0.35, A, 0.25], 0.22, 0.22, 10);
    // jib: triangular lattice, tapering to the tip
    const z0 = -1.0, z1 = -50, w = (z: number) => 0.68 * (z < -44 ? 0.75 : 1), top = (z: number) => J + T * (z < -38 ? 1 - 0.45 * ((-38 - z) / 12) : 1);
    k.mat(P.yellow); for (const s of [-1, 1]) g.box(s * 0.68, J, (z0 + z1) / 2, 0.13 * thick, 0.13 * thick, z0 - z1, 'z'); g.tube([[0, top(z0), z0 - 0.6], [0, top(-38), -38], [0, top(z1), z1 + 0.6]], 0.075 * thick, 4, false);
    const m = k.pick(25, 17, 9), d = (z0 - z1) / m; for (let i = 0; i < m; i++) { const a = z0 - i * d, b = a - d / 2, c = a - d; for (const s of [-1, 1]) { bar([s * 0.68, J, a], [0, top(b), b], 0.036); bar([0, top(b), b], [s * 0.68, J, c], 0.036); } if (k.mid) bar([(i % 2 ? 1 : -1) * 0.68, J, a], [(i % 2 ? -1 : 1) * 0.68, J, c], 0.034); if (k.near) bar([-0.68, J, c], [0.68, J, c], 0.034); }
    // counter-jib with walkway, winch, ballast
    const e = 15.5; for (const s of [-1, 1]) g.box(s * 0.75, J - 0.1, (1 + e) / 2, 0.16 * thick, 0.42, e - 1); k.mat(P.galv).box(0, J + 0.13, 4.6, 1.4, 0.05, 7.2, 0);
    if (k.near) for (const s of [-1, 1]) { bar([s * 0.98, J + 1.15, 1], [s * 0.98, J + 1.15, 11.5], 0.024); bar([s * 0.98, J + 0.65, 1], [s * 0.98, J + 0.65, 11.5], 0.02); for (let i = 0; i < 8; i++) bar([s * 0.98, J + 0.1, 1 + i * 1.5], [s * 0.98, J + 1.15, 1 + i * 1.5], 0.024); }
    k.mat(P.concrete); for (let i = 0; i < k.pick(5, 1, 1); i++) k.box(0, J - 0.75, k.near ? 12.75 + i * 0.52 : 13.8, 1.28, 2.5, k.near ? 0.48 : 2.56, 0.03);
    if (k.mid) { k.mat(P.steel).cyl([-0.55, J + 0.62, 9.7], [0.55, J + 0.62, 9.7], 0.42, 0.42, 14); k.mat(P.grey).box(0, J + 0.62, 8.4, 1.25, 0.95, 1.1, 0.03).box(-0.1, J + 1.0, 6.4, 0.8, 1.7, 0.9, 0.03); }
    // tie bars
    k.mat(P.yellow); bar([0, A, 0.25], [0, top(-17), -17], 0.05); bar([0, A, 0.25], [0, top(-36), -36], 0.05); for (const s of k.mid ? [-1, 1] : [0]) bar([s * 0.15, A, 0.25], [s * 0.75, J + 0.1, 13], 0.045);
    // operator's cab hangs beside the jib
    k.move(1.95, H + 1.05, -1.5, (c) => { c.mat(P.white).prism('x', [[-1.05, 0.55], [-0.85, -1.05], [0.85, -1.05], [0.85, 1.05], [-0.95, 1.05]], -0.62, 0.62, { bevel: 0.03, crease: 20 }); if (!c.mid) return; c.mat(P.glass); const f = 0.012; c.g.quad([0.54, -0.9, -0.88 - f - 0.02], [-0.54, -0.9, -0.88 - f - 0.02], [-0.54, 0.5, -1.055 - f], [0.54, 0.5, -1.055 - f]); for (const s of [-1, 1]) { const q: [V3, V3, V3, V3] = [[s * 0.632, -0.35, 0.35], [s * 0.632, -0.35, -0.85], [s * 0.632, 0.85, -0.92], [s * 0.632, 0.85, 0.35]]; if (s > 0) c.g.quad(...q); else c.g.quad(q[1], q[0], q[3], q[2]); } if (c.near) { c.mat(P.galv).box(0, -1.09, 0.1, 1.7, 0.05, 2.2, 0.01); for (const x of [-0.8, 0.8]) c.g.tube([[x, -1.05, -1.0], [x, 0, -1.0], [x, 0, 1.1]], 0.02, 4); } });
    // name board on the counter-jib and obstruction lights
    if (k.mid) for (const s of [-1, 1]) k.at(m4.mul(m4.translate(s * 0.84, J - 0.08, 7), m4.rotY((s * Math.PI) / 2)), (q) => { q.mat(P.white).box(0, 0, 0.0, 6.2, 0.74, 0.03, 0); q.mat(P.blue); text(q, 'NORTH SHORE BUILDERS', 0, -0.2, 0.4, { z: 0.02, align: 'c', weight: 1.2 }); });
    for (const [y, z] of [[A + 0.42, 0.25], [top(z1) + 0.3, z1 + 0.6], [J + 0.35, e - 0.1]] as V2[]) { k.mat(P.castIron).cyl([0, y - 0.35, z], [0, y - 0.1, z], 0.05, 0.05, 6, false); k.mat(P.beacon).ball([0, y, z], k.pick(0.13, 0.16, 0.24), 9, 6); }
    // trolley, falls and hook block
    const tz = -31, hy = 21; g.endPart().beginPart({ kind: 'fall', pivot: [0, J - 0.4, 0], level: [0, hy, 14], rate: 0 }); k.mat(P.greyLight).box(0, J - 0.3, tz, 1.5, 0.28, 1.7, 0.03); k.mat(P.dark); for (const x of k.mid ? [-0.28, 0.28] : [0]) for (const z of k.near ? [-0.3, 0.3] : [0]) g.tube([[x, J - 0.4, tz + z], [x * 0.7, hy + 1.1, tz + z * 0.5]], k.pick(0.016, 0.03, 0.06), 3, false);
    k.mat(P.red).box(0, hy + 0.75, tz, 0.62, 0.8, 0.34, 0.05); k.mat(P.castIron).cyl([0, hy + 0.36, tz], [0, hy + 0.1, tz], 0.07, 0.07, 8); if (k.mid) k.torus([0, hy - 0.12, tz], [0, 0, 1], 0.2, 0.05, 12, 5, -Math.PI * 0.85, Math.PI * 0.5); g.endPart();
  },
};
