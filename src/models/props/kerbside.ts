/** Along the kerb and before the shops: arms of the neighbourhood banners, fruit stands, subway gratings, patio rails and heaters, a busker's things. */
import { m4, rng, type V2, type V3 } from '../../core/geo.ts';
import { defineMaterial, Emit } from '../../core/materials.ts';
import type { Kit, PropSpec } from './kit.ts';
import { text } from './lettering.ts';
import { P } from './mats.ts';

const TAU = Math.PI * 2;
const fruit = (n: string, color: [number, number, number], rough = 0.42): number => defineMaterial(`market.${n}`, { color, rough });
const ORANGE = fruit('orange', [0.84, 0.4, 0.07]), APPLE = fruit('apple', [0.5, 0.06, 0.06], 0.32), GREEN = fruit('green', [0.44, 0.6, 0.1], 0.3), LEMON = fruit('lemon', [0.86, 0.71, 0.15]), TOMATO = fruit('tomato', [0.66, 0.12, 0.05], 0.28), AUBERGINE = fruit('aubergine', [0.13, 0.04, 0.14], 0.16), LEAF = fruit('leaf', [0.15, 0.34, 0.07], 0.6), STALK = fruit('stalk', [0.82, 0.86, 0.7], 0.5), MANGO = fruit('mango', [0.88, 0.55, 0.12], 0.34), ONION = fruit('onion', [0.72, 0.47, 0.24], 0.4), TURF = fruit('turf', [0.05, 0.25, 0.1], 0.95);
const HEAT = defineMaterial('patio.heat', { color: [0.55, 0.32, 0.22], rough: 0.4, emissive: [1, 0.24, 0.05], emit: 5, channel: Emit.Night, noSnow: true }), CASE = defineMaterial('busker.lining', { color: [0.42, 0.06, 0.1], rough: 0.95 });

/** Two rods and their brackets on the back of a lamp pole; the origin is the axis of the pole at the middle of the banner, 1.95 m high. */
export const banner_arms: PropSpec = {
  lodDist: [16, 60], maxDist: 240, solid: 0,
  build(k) {
    for (const y of [0.957, -0.957]) {
      k.mat(P.greyLight).tube([[0, y, 0.1], [0, y, 0.835]], 0.0115, 8, true); if (!k.mid) continue;
      k.mat(P.charcoal).box(0, y, 0.148, 0.06, 0.1, 0.075, 0.008).cyl([0, y, 0.16], [0, y, 0.225], 0.02, 0.02, 10); if (k.near) for (const o of [-0.036, 0.036]) k.mat(P.galv).cyl([0, y + o - 0.008, 0], [0, y + o + 0.008, 0], 0.129, 0.129, 20, false);
    }
  },
};

/** Tiers of crates before a greengrocer's window, full to the brim. */
export const fruit_stand: PropSpec = {
  lodDist: [9, 32], maxDist: 170, solid: 0.42,
  build(k) {
    const W = 1.72, tilt = 0.36, C = Math.cos(tilt), Sn = Math.sin(tilt), R = rng(77);
    k.mat(TURF).prism('x', [[-0.42, 0.02], [0.4, 0.02], [0.4, 0.86], [0.02, 0.72], [0.02, 0.62], [-0.42, 0.45]], -W / 2, W / 2); if (k.mid) k.mat(P.greyWood).slab(0, 0, 0.42, -0.425, W, 0.02, 0.003);
    const goods: { m: number; r: number; long?: number }[] = [{ m: ORANGE, r: 0.041 }, { m: APPLE, r: 0.039 }, { m: AUBERGINE, r: 0.034, long: 2.3 }, { m: LEMON, r: 0.031, long: 1.25 }, { m: TOMATO, r: 0.036 }, { m: STALK, r: 0.03, long: 3 }, { m: MANGO, r: 0.045, long: 1.3 }, { m: GREEN, r: 0.039 }, { m: ONION, r: 0.037 }];
    for (let row = 0; row < 2; row++) for (let c = 0; c < 4; c++) {
      const g = goods[(row * 4 + c) % goods.length]!, w = 0.405, d = 0.4, x = -W / 2 + 0.215 + c * 0.43, y = row ? 0.86 : 0.61, z = row ? 0.2 : -0.2, M = m4.mul(m4.translate(x, y, z), m4.rotX(-tilt)); void C; void Sn;
      k.at(M, (q) => {
        q.mat(row ? P.greyWood : P.plastic); if (q.mid) { for (const s of [-1, 1]) q.box(s * (w / 2 - 0.006), -0.02, 0, 0.012, 0.13, d, 0.002).box(0, -0.02, s * (d / 2 - 0.006), w, 0.13, 0.012, 0.002); } else q.box(0, -0.02, 0, w, 0.13, d, 0);
        if (!q.near) { q.mat(g.m).box(0, 0.035, 0, w - 0.03, 0.05, d - 0.03, 0, 'y'); return; }
        q.mat(g.m).box(0, 0.012, 0, w - 0.02, 0.01, d - 0.02, 0, 'yxXzZ');
        const l = (g.long ?? 1) * g.r, nx = Math.max(1, Math.floor((w - 0.02) / (l * 1.9))), nz = Math.floor((d - 0.02) / (g.r * 1.85));
        for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const off = j % 2 && nx > 2 ? 0.5 : 0, u = (i + 0.5 + off * 0.5 - (off ? 0 : 0)) / (nx + 0.25), v = (j + 0.5) / nz, m = 0.03 * (1 - (2 * u - 1) ** 2) * (1 - (2 * v - 1) ** 2); half(q, [(u - 0.5) * (w - 0.03), 0.012 + m + R() * 0.008, (v - 0.5) * (d - 0.03)], [l, g.r, g.r]); if (g.m === STALK && i === 0) q.mat(LEAF).ball([w * 0.36, 0.05 + m, (v - 0.5) * (d - 0.03)], [0.075, 0.03, 0.034], 7, 4).mat(g.m); }
        // price card on a stick
        q.mat(P.white).box(0.08 - (c % 2) * 0.15, 0.13, -0.1, 0.12, 0.085, 0.003, 0); q.front(0.08 - (c % 2) * 0.15, 0.13, -0.1025, (f) => { f.mat(c % 3 ? P.ink : P.red); text(f, `${1 + ((row * 3 + c * 5) % 4)}.${c % 2 ? '99' : '49'}`, 0, -0.018, 0.045, { align: 'c', weight: 1.3 }); f.rect(-0.0225, -0.018, 0.007, 0.007); }); q.mat(P.greyWood).box(0.08 - (c % 2) * 0.15, 0.05, -0.098, 0.006, 0.1, 0.004, 0);
      });
    }
    if (k.near) for (const s of [-1, 1]) k.mat(P.greyWood).slab(s * (W / 2 - 0.03), 0, 0.5, -0.39, 0.045, 0.045, 0.004);
  },
};
/** Upper half of an ellipsoid with few triangles: one piece of fruit in a crate. */
function half(k: Kit, c: V3, r: V3): void {
  const n = 7, g = k.g, top = g.v([c[0], c[1] + r[1], c[2]], [0, 1, 0]), b = g.vertexCount; for (const [q, y] of [[0.74, 0.67], [1, 0.05]] as const) for (let i = 0; i < n; i++) { const a = (i / n) * TAU, x = Math.cos(a) * q, z = -Math.sin(a) * q, l = Math.hypot(x / r[0], y / r[1], z / r[2]); g.v([c[0] + x * r[0], c[1] + y * r[1], c[2] + z * r[2]], [x / r[0] / l, y / r[1] / l, z / r[2] / l]); }
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; g.tri(top, b + i, b + j); g.tri(b + i, b + n + i, b + n + j); g.tri(b + i, b + n + j, b + j); }
}

/** Steel grating over a ventilation shaft of the subway, let into the pavement. */
export const subway_grate: PropSpec = {
  lodDist: [7, 24], maxDist: 110, solid: 0,
  build(k) {
    const W = 3.6, D = 1.25, y = 0.006, up = (x0: number, z0: number, x1: number, z1: number, h: number) => k.g.quad([x0, h, z1], [x1, h, z1], [x1, h, z0], [x0, h, z0]);
    k.mat(P.wornIron); for (const s of [-1, 1]) { up(-W / 2, s * (D / 2 - 0.03) - 0.03, W / 2, s * (D / 2 - 0.03) + 0.03, y + 0.004); up(s * (W / 2 - 0.03) - 0.03, -D / 2, s * (W / 2 - 0.03) + 0.03, D / 2, y + 0.004); }
    if (!k.near) { k.mat(P.castIron); up(-W / 2 + 0.05, -D / 2 + 0.05, W / 2 - 0.05, D / 2 - 0.05, y); if (k.mid) { k.mat(P.wornIron); for (const x of [-0.6, 0.6]) up(x - 0.025, -D / 2, x + 0.025, D / 2, y + 0.004); } return; }
    k.mat(P.black); up(-W / 2 + 0.05, -D / 2 + 0.05, W / 2 - 0.05, D / 2 - 0.05, y - 0.004); k.mat(P.castIron);
    for (const x of [-0.6, 0.6]) up(x - 0.03, -D / 2, x + 0.03, D / 2, y + 0.004); for (let i = 1; i < 88; i++) { const x = -W / 2 + 0.04 + i * 0.04; up(x - 0.006, -D / 2 + 0.05, x + 0.006, D / 2 - 0.05, y + 0.002); } for (let j = 1; j < 11; j++) { const z = -D / 2 + 0.05 + j * 0.104; up(-W / 2 + 0.05, z - 0.004, W / 2 - 0.05, z + 0.004, y + 0.001); }
  },
};

/** Mushroom heater of a terrace; glows while people sit outside in the dark. */
export const patio_heater: PropSpec = {
  lodDist: [14, 45], maxDist: 220, solid: 0.26,
  build(k) {
    k.mat(P.stainless).turn(0, 0, k.pick<V2[]>([[0.23, 0], [0.235, 0.03], [0.2, 0.05], [0.2, 0.72], [0.16, 0.79], [0.032, 0.8], [0.032, 1.74]], [[0.23, 0], [0.2, 0.05], [0.2, 0.72], [0.032, 0.8], [0.032, 1.74]], [[0.21, 0], [0.2, 0.75], [0.03, 0.8], [0.03, 1.74]]), 22);
    k.mat(P.charcoal).turn(0, 0, [[0.05, 1.72], [0.1, 1.74], [0.1, 1.78]], 16).mat(HEAT).turn(0, 0, [[0.085, 1.78], [0.095, 1.86], [0.095, 1.96], [0.08, 2.0]], 16).mat(P.stainless).turn(0, 0, [[0.11, 2.0], [0.42, 2.02], [0.425, 2.035], [0.2, 2.11], [0, 2.14]], 26);
    k.mat(P.charcoal).turn(0, 0, [[0, 2.008], [0.11, 2.004], [0.41, 2.016]], 20); if (k.near) for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; k.mat(P.stainless).cyl([Math.cos(a) * 0.1, 1.76, Math.sin(a) * 0.1], [Math.cos(a) * 0.1, 2.01, Math.sin(a) * 0.1], 0.004, 0.004, 5, false); }
  },
};

/** One field of the rail around a terrace, 1.5 m, with a box of planting on every other one (see `seed`). */
export const patio_rail: PropSpec = {
  lodDist: [12, 40], maxDist: 170, solid: 0,
  build(k) {
    const W = 1.5; k.mat(P.black); for (const s of [-1, 1]) k.slab(s * (W / 2 - 0.02), 0, 0.97, 0, 0.04, 0.04, 0.005); k.box(0, 0.95, 0, W, 0.04, 0.045, 0.006).box(0, 0.16, 0, W, 0.03, 0.03, 0.004); if (!k.mid) { k.mat(P.black).box(0, 0.55, 0, W, 0.03, 0.02, 0); return; }
    for (let i = 1; i < 12; i++) k.mat(P.black).cyl([-W / 2 + (i * W) / 12, 0.17, 0], [-W / 2 + (i * W) / 12, 0.94, 0], 0.0075, 0.0075, 6, false); for (const s of [-1, 1]) k.box(s * (W / 2 - 0.02), 0.012, 0, 0.12, 0.018, 0.2, 0.003);
  },
};
export const patio_box: PropSpec = {
  lodDist: [12, 40], maxDist: 170, solid: 0,
  build(k) { k.mat(P.charcoal).slab(0, 0, 0.52, 0, 1.3, 0.34, 0.012); k.mat(P.mulch).slab(0, 0.48, 0.5, 0, 1.24, 0.28, 0, 'y'); if (!k.mid) { k.mat(LEAF).slab(0, 0.5, 0.82, 0, 1.2, 0.26, 0); return; } for (let i = 0; i < 4; i++) k.plant(i % 2 ? 'boxwood' : 'grass', -0.46 + i * 0.31, 0.49, 0, 0.44, 3, i, 0.05); },
};

const SEAT = defineMaterial('busker.seat', { color: [0.29, 0.17, 0.1], rough: 0.86 }), SHELL = defineMaterial('busker.case', { color: [0.1, 0.085, 0.075], rough: 0.78 });
/** What a street musician sets down, shown only while somebody plays (src/world/busker.ts). Faces the passers-by at -Z. */
export const busker_spot: PropSpec = {
  lodDist: [10, 34], maxDist: 130, solid: 0.45,
  build(k) {
    // amplifier, folding stool, microphone, and the open case with the day's coins
    k.move(0.62, 0, 0.25, (q) => { q.mat(P.black).slab(0, 0, 0.4, 0, 0.42, 0.26, 0.014); q.front(0, 0.18, -0.1315, (f) => { f.mat(P.charcoal).rect(-0.185, -0.15, 0.37, 0.28); if (f.near) { f.mat(P.greyLight); for (let i = 0; i < 6; i++) f.dot(-0.15 + i * 0.06, 0.17, 0.011, 0.004, 8); f.mat(P.cream).rect(-0.05, -0.12, 0.1, 0.02, 0.003); } }); }, 0.25);
    k.move(-0.1, 0, 0.2, (q) => { q.mat(SEAT).cyl([0, 0.5, 0], [0, 0.545, 0], 0.17, 0.16, 20); for (const a of [0.5, 2.6, 4.7]) q.mat(P.stainless).tube([[Math.cos(a) * 0.06, 0.5, Math.sin(a) * 0.06], [Math.cos(a) * 0.2, 0, Math.sin(a) * 0.2]], 0.01, 6); });
    k.move(-0.12, 0, -0.32, (q) => { q.mat(P.black).cyl([0, 0, 0], [0, 0.02, 0], 0.13, 0.12, 18).cyl([0, 0.02, 0], [0, 1.24, 0], 0.009, 0.009, 7, false).tube([[0, 1.24, 0], [0.02, 1.27, 0.2]], 0.008, 6); if (q.mid) q.mat(P.stainless).ball([0.02, 1.275, 0.22], [0.024, 0.024, 0.03], 9, 6); });
    const body: V2[] = [[-0.5, -0.17], [-0.2, -0.13], [0.0, -0.15], [0.24, -0.21], [0.42, -0.18], [0.5, -0.06], [0.5, 0.06], [0.42, 0.18], [0.24, 0.21], [0, 0.15], [-0.2, 0.13], [-0.5, 0.1]];
    k.move(0.05, 0, -0.88, (q) => { q.mat(SHELL).prism('y', body, 0, 0.12, { caps: false }); q.mat(CASE).at(m4.mul(m4.translate(0, 0.022, 0), m4.rotX(-Math.PI / 2)), (f) => f.poly(body.map(([x, z]): V2 => [x * 0.97, -z * 0.95]))); q.at(m4.mul(m4.translate(0, 0.12, 0.2), m4.rotX(1.95)), (f) => { f.mat(SHELL).prism('y', body.map(([x, z]): V2 => [x, z - 0.2]), 0, 0.03, {}); if (!f.mid) return; for (const [x, z, w, d, m] of [[-0.33, -0.2, 0.11, 0.07, P.yellow], [0.1, -0.24, 0.09, 0.09, P.red], [0.3, -0.16, 0.13, 0.05, P.cream], [0.33, -0.27, 0.07, 0.07, P.blue]] as const) for (const y of [-0.001, 0.031]) f.mat(m).box(x, y, z, w, 0.002, d, 0); }); if (!q.near) return; const R = rng(3); for (let i = 0; i < 26; i++) { const x = (R() - 0.5) * 0.7, z = (R() - 0.5) * 0.2, r = 0.012 + R() * 0.003; q.mat(R() < 0.6 ? P.stainless : P.yellow).cyl([x, 0.024, z], [x, 0.027, z], r, r, 9, 'top'); } for (const [x, z, a, c] of [[-0.12, 0.03, 0.4, P.blue], [0.14, -0.05, -0.7, P.green], [0.28, 0.06, 1.1, P.blue]] as const) q.move(x, 0.03, z, (f) => f.mat(c).box(0, 0, 0, 0.15, 0.003, 0.07, 0), a); }, 0.12);
  },
};

const PATHBOX = defineMaterial('path.box', { color: [0.085, 0.09, 0.1], rough: 0.38, coat: 0.25 }), SQUARES = [P.boxRed, P.boxGold, P.boxBlue, P.boxGreen];
/** Sign of the underground walkway, sticking out of a wall: origin on the wall at its middle height. Its two faces are sheets, see tools/data/extras/places.ts. */
export const path_blade: PropSpec = {
  lodDist: [16, 60], maxDist: 330, solid: 0,
  build(k) {
    k.mat(PATHBOX).box(0, 0, -0.68, 0.13, 0.4, 1.06, 0.012); k.mat(P.charcoal).box(0, 0, -0.07, 0.07, 0.24, 0.16, 0.006); if (!k.mid) return; k.box(0, 0, -0.008, 0.2, 0.34, 0.016, 0.004);
    SQUARES.forEach((m, i) => k.mat(m).box(0, 0.135 - i * 0.09, -1.2115, 0.085, 0.075, 0.006, 0)); // the end shows the four colours
  },
};
/** The same as a slab on the pavement before the entrance; faces to -Z and +Z. */
export const path_totem: PropSpec = {
  lodDist: [16, 60], maxDist: 330, solid: 0.33,
  build(k) {
    k.mat(P.stainless).slab(0, 0, 0.1, 0, 0.62, 0.22, 0.008); k.mat(PATHBOX).slab(0, 0.1, 2.62, 0, 0.58, 0.15, 0.016); if (!k.mid) return;
    for (const s of [-1, 1]) k.at(m4.rotY(s > 0 ? 0 : Math.PI), (q) => q.front(0, 0, -0.077, (f) => { SQUARES.forEach((m, i) => f.mat(m).rect(-0.24, 0.62 + i * 0.155, 0.125, 0.125)); f.mat(P.white); if (f.near) { f.print(-0.06, 1.18, 0.28, 0.5, 9, 7 + s, 0, 0.3); f.stroke([[0.02, 0.3], [0.12, 0.2], [0.02, 0.1]], 0.03).stroke([[-0.12, 0.2], [0.11, 0.2]], 0.03); } else f.rect(-0.06, 0.75, 0.24, 0.3); }));
  },
};
/** Frame of a snowflake of lights on a pole; origin in its middle, the arm goes to the pole at -Z. */
export const flake_frame: PropSpec = {
  lodDist: [14, 45], maxDist: 170, solid: 0,
  build(k) { k.mat(P.greyLight); for (let i = 0; i < 3; i++) k.at(m4.rotX((i * Math.PI) / 3), (q) => q.box(0, 0, 0, 0.012, 1.08, 0.012, 0)); if (!k.mid) return; for (let i = 0; i < 6; i++) k.at(m4.rotX((i * Math.PI) / 3), (q) => { for (const [y, l] of [[0.26, 0.17], [0.41, 0.115]] as const) for (const s of [-1, 1]) q.at(m4.mul(m4.translate(0, y, 0), m4.rotX(s * 0.95)), (f) => f.box(0, l / 2, 0, 0.01, l, 0.01, 0)); }); k.mat(P.galv).tube([[0, 0, 0], [0, 0, -0.72]], 0.014, 7); },
};

/** Rail of second-hand clothes before a shop: shirts, coats, a lot of denim. Front to -Z. */
const WEAR = ([['denim', [0.17, 0.25, 0.4]], ['denim.pale', [0.42, 0.52, 0.64]], ['black', [0.05, 0.05, 0.055]], ['red', [0.45, 0.09, 0.075]], ['olive', [0.25, 0.26, 0.14]], ['cream', [0.74, 0.68, 0.56]], ['leather', [0.24, 0.125, 0.07]], ['mustard', [0.62, 0.42, 0.1]], ['teal', [0.1, 0.34, 0.35]], ['plum', [0.3, 0.11, 0.22]], ['grey', [0.42, 0.42, 0.43]]] as [string, V3][]).map(([n, color]) => defineMaterial(`rack.${n}`, { color, rough: n === 'leather' ? 0.5 : 0.92 }));
export const clothes_rack: PropSpec = {
  lodDist: [9, 30], maxDist: 170, solid: 0.5,
  build(k) {
    const L = 1.5, H = 1.56, R = rng(91); k.mat(P.stainless); for (const s of [-1, 1]) { k.cyl([s * L / 2, 0.09, 0], [s * L / 2, H, 0], 0.0135, 0.0135, k.pick(10, 6, 4)); k.tube([[s * L / 2, 0.075, -0.24], [s * L / 2, 0.09, 0], [s * L / 2, 0.075, 0.24]], 0.0135, k.pick(8, 5, 3), true); if (k.near) for (const z of [-0.23, 0.23]) k.mat(P.rubber).cyl([s * L / 2 - 0.012, 0.03, z], [s * L / 2 + 0.012, 0.03, z], 0.03, 0.03, 12).mat(P.stainless); }
    k.cyl([-L / 2 - 0.03, H, 0], [L / 2 + 0.03, H, 0], 0.0135, 0.0135, k.pick(10, 6, 4)); if (k.mid) k.cyl([-L / 2, 0.16, 0], [L / 2, 0.16, 0], 0.01, 0.01, 6);
    const n = k.pick(23, 23, 8), step = (L - 0.12) / n;
    for (let i = 0; i < n; i++) {
      const x = -L / 2 + 0.06 + (i + 0.5) * step + (R() - 0.5) * 0.012, long = R() < 0.3 ? 0.98 + R() * 0.2 : 0.66 + R() * 0.16, w = 0.2 + R() * 0.035, thick = step * (0.42 + 0.2 * R()), m = WEAR[Math.floor(R() ** 1.3 * WEAR.length)]!, a = R() * TAU, yaw = (R() - 0.5) * 0.16; k.mat(m);
      if (!k.near) { k.move(x, 0, 0, (q) => q.prism('x', [[-0.05, H - 0.05], [-w, H - 0.13], [-w - 0.01, H - long], [w + 0.01, H - long], [w, H - 0.13], [0.05, H - 0.05]], -thick, thick), k.mid ? yaw : 0); continue; }
      // a flattened tube that falls in folds; sloping shoulders, open at the hem
      k.move(x, 0, 0, (q) => {
        q.g.surface(20, 7, (u, v): V3 => { const t = u * TAU, fall = Math.max(0, v - 0.12) / 0.88, sh = Math.min(1, v / 0.12), ww = 0.045 + (w - 0.045) * sh ** 0.75 + 0.015 * fall * Math.sin(a + 3 * fall); return [Math.sin(t) * thick * (0.55 + 0.45 * sh) * (1 + 0.55 * fall * Math.sin(5 * t + a) + 0.3 * fall * Math.sin(3 * t - a)), H - 0.045 - (v < 0.12 ? 0.09 * sh ** 1.6 : 0.09 + fall * (long - 0.135)) - 0.008 * fall * Math.sin(4 * t + a), -Math.cos(t) * ww]; });
        q.mat(P.black).cyl([0, H - 0.05, 0], [0, H + 0.018, 0], 0.0022, 0.0022, 4, false);
      }, yaw);
    }
    if (k.mid) { k.mat(P.paper).slab(0.42, H + 0.03, H + 0.25, 0, 0.32, 0.006, 0); k.mat(P.stainless).cyl([0.42, H, 0], [0.42, H + 0.04, 0], 0.006, 0.006, 5); if (k.near) { k.front(0.42, H + 0.14, -0.0045, (f) => { f.mat(P.red); text(f, 'VINTAGE', 0, 0.035, 0.05, { align: 'c', weight: 1.5 }); f.mat(P.ink); text(f, '$10', 0, -0.075, 0.075, { align: 'c', weight: 1.7 }); }); k.at(m4.trs([0.42, H + 0.14, 0.0045], Math.PI, 1), (f) => f.front(0, 0, 0, (q) => { q.mat(P.red); text(q, 'VINTAGE', 0, 0.035, 0.05, { align: 'c', weight: 1.5 }); q.mat(P.ink); text(q, '$10', 0, -0.075, 0.075, { align: 'c', weight: 1.7 }); })); } }
  },
};
