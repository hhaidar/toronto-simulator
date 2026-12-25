/**
 * Construction in the street (sim/works.ts): barrels, signs, fences, a trench with its shoring, the covered walkway along a wall, a small
 * excavator and the tools. Built in a worker of its own and only once somebody gets near a site, see world/works.ts.
 */
import { m4, type V2, type V3 } from '../../core/geo.ts';
import { barrier, cone } from './construction.ts';
import { bothSides, ngon, stripes, type Kit, type PropSpec } from './kit.ts';
import { text } from './lettering.ts';
import { P } from './mats.ts';
import { W } from './works-mats.ts';
import { BREAKER, DIGGER, RAMS, SHOVEL } from './works-size.ts';

const spec = (build: (k: Kit) => void, lodDist: number[] = [22, 66], maxDist = 340): PropSpec => ({ lodDist, maxDist, solid: 0, build });
/** Between about -0.9 and 0.9, without a pattern that one would see. */
const lumpy = (x: number, z: number, s: number): number => Math.sin(x * 3.1 + s) * Math.cos(z * 2.7 - s * 1.3) * 0.5 + Math.sin(x * 7.3 - z * 5.9 + s * 2.1) * 0.25 + Math.sin(x * 13.7 + z * 11.1 + s * 0.7) * 0.13;
const some = (i: number, s: number): number => { const v = Math.sin(i * 91.7 + s * 47.3) * 43758.5453; return v - Math.floor(v); };

/** Something poured onto the ground: rx by rz metres from the middle to the edge, h high, with pieces that rolled away. */
function heap(k: Kit, m: number, rx: number, rz: number, h: number, seed: number, lump: number, loose: number, size: number): void {
  const at = (a: number, v: number): V3 => { const e = 1 + 0.09 * Math.sin(a * 2 + seed) + 0.06 * Math.sin(a * 5 + seed * 3), x = Math.cos(a) * rx * e * v, z = Math.sin(a) * rz * e * v, y = h * (0.42 * (1 - v) + 0.58 * (0.5 + 0.5 * Math.cos(Math.PI * v))); return [x, v > 0.99 ? -0.01 : Math.max(0.004, y * (1 + lump * lumpy(x * 1.4, z * 1.4, seed)) + 0.03 * (1 - v) * lumpy(x * 5, z * 5, seed)), z]; };
  k.mat(m).g.surface(k.pick(30, 16, 9), k.pick(11, 6, 3), (u, v) => at(-u * Math.PI * 2, 1 - v), { uv: (u, v) => { const p = at(-u * Math.PI * 2, 1 - v); return [p[0], p[2]]; } });
  if (k.mid) for (let i = 0; i < (k.near ? loose : loose >> 2); i++) { const a = some(i, seed) * 7, v = 0.82 + 0.42 * some(i, seed + 1), q = size * (0.45 + 0.8 * some(i, seed + 2)), p = at(a, Math.min(0.97, v)); k.ball([p[0] * (v > 1 ? v : 1), Math.max(0, p[1]) + q * 0.35, p[2] * (v > 1 ? v : 1)], [q, q * 0.72, q * (0.7 + 0.5 * some(i, 5))], 7, 5); }
}

/** Orange drum with white bands, on a ring of old tyres; some carry a flasher. */
function drum(k: Kit, lit: boolean): void {
  const r = (y: number): number => 0.258 - 0.05 * y; k.mat(P.rubber).turn(0, 0, [[0.355, 0], [0.365, 0.03], [0.335, 0.085], [0.27, 0.1]], 24);
  k.mat(W.bright).turn(0, 0, [[r(0.06), 0.06], [r(0.36), 0.36], [r(0.38) + 0.008, 0.38], [r(0.4), 0.4], [r(0.66), 0.66], [r(0.68) + 0.008, 0.68], [r(0.7), 0.7], [r(0.97), 0.97], [0.19, 1.01], [0.1, 1.022], [0.0001, 1.022]], 24);
  k.mat(P.reflective); for (const [a, b] of [[0.17, 0.33], [0.45, 0.61], [0.75, 0.91]] as const) k.turn(0, 0, [[r(a) + 0.003, a], [r(b) + 0.003, b]], 24);
  if (k.near) k.mat(P.black).torus([0, 1.02, 0], [0, 0, 1], 0.075, 0.014, 12, 6, 0, Math.PI); if (!lit) return;
  k.mat(P.yellow).box(0, 1.1, 0, 0.17, 0.15, 0.09, 0.014).cyl([0, 1.17, 0], [0, 1.19, 0], 0.05, 0.05, 12); k.at(m4.mul(m4.translate(0, 1.265, 0), m4.rotX(Math.PI / 2)), (q) => { q.mat(P.yellow).cyl([0, -0.026, 0], [0, 0.026, 0], 0.098, 0.098, 18, false); q.mat(W.amber).dome([0, 0.026, 0], [0, 1, 0], 0.092, 0.02, 18, 2).dome([0, -0.026, 0], [0, -1, 0], 0.092, 0.02, 18, 2); });
}
export const w_barrel = spec((k) => drum(k, false)), w_barrel_lit = spec((k) => drum(k, true)), w_cone = cone, w_barrier = barrier;
/** What flashes of `w_barrel_lit`, of the arrow board and of the beacon on the van: models of their own, which know when. */
export const w_lamp = spec((k) => { k.at(m4.mul(m4.translate(0, 1.265, 0), m4.rotX(Math.PI / 2)), (q) => q.mat(W.flash).dome([0, 0.028, 0], [0, 1, 0], 0.093, 0.021, 14, 2).dome([0, -0.028, 0], [0, -1, 0], 0.093, 0.021, 14, 2)); }, [14, 50], 340);

/** Where the lamps of the arrow board sit, metres to the right of its middle and up from it as drivers see them: they send you to the left. */
const ARROW: V2[] = [[-0.98, 0], [-0.76, 0.21], [-0.76, -0.21], [-0.54, 0.42], [-0.54, -0.42], [-0.6, 0], [-0.24, 0], [0.12, 0], [0.48, 0], [0.84, 0]]; const BOARD = 2.32;
export const w_arrow = spec((k) => {
  // a trailer: frame, axle, drawbar towards the site, box with the batteries, mast
  k.mat(W.sign); for (const x of [-0.62, 0.62]) k.box(x, 0.5, 0.1, 0.07, 0.09, 1.9, 0.008); for (const z of [-0.82, 0.1, 1.0]) k.box(0, 0.5, z, 1.3, 0.08, 0.07, 0.008); for (const s of [-1, 1]) k.at(m4.mul(m4.translate(s * 0.31, 0.5, 1.62), m4.rotY(s * 0.46)), (q) => q.box(0, 0, 0, 0.06, 0.08, 1.4, 0.008));
  k.box(0, 0.84, 0.3, 0.98, 0.58, 0.66, 0.02); if (k.near) { k.mat(P.black).rect(-0.36, 0.7, 0.72, 0.012, 0.632).box(0.3, 0.86, 0.636, 0.09, 0.03, 0.016, 0.004); k.mat(P.steel).cyl([0, 0.5, 2.18], [0, 0.43, 2.18], 0.05, 0.05, 10); }
  for (const s of [-1, 1]) { k.at(m4.mul(m4.translate(s * 0.86, 0.32, 0.1), m4.rotZ(Math.PI / 2)), (q) => { q.mat(P.rubber).turn(0, 0, [[0.19, -0.09], [0.29, -0.09], [0.32, -0.05], [0.32, 0.05], [0.29, 0.09], [0.19, 0.09]], 22); q.mat(P.white).cyl([0, -0.07, 0], [0, 0.07, 0], 0.19, 0.19, 16); }); k.mat(W.sign).prism('x', [[-0.36, 0.64], [-0.26, 0.74], [0.46, 0.74], [0.56, 0.64], [0.54, 0.62], [0.44, 0.71], [-0.25, 0.71], [-0.34, 0.62]], s * 0.86 - 0.11, s * 0.86 + 0.11); }
  k.mat(P.galv); if (k.mid) for (const [x, z] of [[-0.62, -0.95], [0.62, -0.95], [-0.62, 1.05], [0.62, 1.05]] as V2[]) { k.cyl([x, 0.02, z], [x, 0.66, z], 0.025, 0.025, 8); k.box(x, 0.012, z, 0.16, 0.024, 0.16, 0.003); }
  for (const x of [-0.5, 0.5]) k.box(x, 1.55, -0.12, 0.08, 2.1, 0.08, 0.008); k.mat(P.black).box(0, BOARD, -0.2, 2.46, 1.24, 0.07, 0.012); if (k.near) k.mat(P.galv).box(0, BOARD + 0.62, -0.2, 2.46, 0.03, 0.09, 0.004).box(0, BOARD - 0.62, -0.2, 2.46, 0.03, 0.09, 0.004);
  k.front(0, BOARD, -0.2, (q) => { if (q.near) { q.mat(P.plastic); for (const [x, y] of ARROW) q.ring(x, y, 0.066, 0.088, 0.052, 16); } q.mat(W.amber); for (const [x, y] of ARROW) q.dot(x, y, 0.066, 0.0375, 14); });
  k.at(m4.mul(m4.translate(0, BOARD + 0.86, 0.06), m4.rotX(0.5)), (q) => { q.mat(P.galv).box(0, 0, 0, 1.72, 0.035, 0.82, 0.004); q.mat(P.glass).box(0, 0.02, 0, 1.66, 0.008, 0.76, 0); if (q.near) { q.mat(P.greyLight); for (let i = 1; i < 6; i++) q.box(-0.83 + i * 0.277, 0.0255, 0, 0.006, 0.002, 0.76, 0); } });
});
export const w_arrow_lamps = spec((k) => { k.front(0, BOARD, -0.2, (q) => { q.mat(W.flash); for (const [x, y] of ARROW) q.dot(x, y, 0.064, 0.0405, 12); }); }, [40], 340);
export const w_beacon = spec((k) => { k.mat(P.black).box(0, 0.02, 0, 0.98, 0.04, 0.24, 0.008).box(0, 0.085, 0, 0.24, 0.09, 0.2, 0.012); k.mat(W.amber); for (const s of [-1, 1]) k.box(s * 0.3, 0.085, 0, 0.34, 0.088, 0.2, 0.02); });
export const w_beacon_lamps = spec((k) => { k.mat(W.flash); for (const s of [-1, 1]) k.box(s * 0.3, 0.085, 0, 0.346, 0.094, 0.206, 0.02, 'Y'); }, [14, 50], 340);

/** Orange diamond on a folding stand, held down by a sandbag, with two small flags on top. The symbol is drawn in the middle, 0.9 wide. */
function diamond(k: Kit, draw: (q: Kit) => void): void {
  const y = 1.33; for (const s of [-1, 1]) { k.mat(P.galv); k.tube([[s * 0.42, 0.02, 0.3], [0, 0.62, 0.05]], 0.016, 6); k.tube([[s * 0.42, 0.02, -0.32], [0, 0.62, 0.02]], 0.016, 6); } k.box(0, 1.2, 0.045, 0.035, 1.5, 0.03, 0.004); if (k.near) k.box(0, y, 0.03, 0.9, 0.03, 0.02, 0.003);
  k.at(m4.mul(m4.translate(0, y, 0.012), m4.rotZ(Math.PI / 4)), (q) => q.mat(P.greyLight).prism('z', q.rr(0.9, 0.9, 0.05), -0.006, 0.006)); k.front(0, y, 0.006, (q) => { q.at(m4.rotZ(Math.PI / 4), (f) => { f.mat(P.black).poly(f.rr(0.885, 0.885, 0.045), 0.002); f.mat(W.sign).poly(f.rr(0.85, 0.85, 0.035), 0.0035); }); q.mat(P.black).move(0, 0, 0.0055, draw); });
  if (!k.mid) return; k.mat(P.greyLight).ball([0.3, 0.09, -0.12], [0.2, 0.085, 0.13], 11, 7);
  for (const s of [-1, 1]) { const a: V3 = [s * 0.03, y + 0.6, 0.04], b: V3 = [s * 0.4, y + 1.02, 0.04]; k.mat(P.greyWood).tube([a, b], 0.009, 5); k.mat(W.bright); const c: V3 = [s * 0.74, y + 0.8, 0.07], d: V3 = [s * 0.41, y + 0.63, 0.05]; k.g.quad(b, [a[0] + (b[0] - a[0]) * 0.35, a[1] + (b[1] - a[1]) * 0.35, 0.04], d, c); k.g.quad(c, d, [a[0] + (b[0] - a[0]) * 0.35, a[1] + (b[1] - a[1]) * 0.35, 0.04], b); }
}
export const w_dig = spec((k) => diamond(k, (q) => q.at(m4.trs([0.02, 0.02, 0], 0, 0.76), (f) => { // a man with a shovel at a heap
  f.dot(-0.02, 0.34, 0.07).stroke([[-0.07, 0.24], [-0.19, -0.03]], 0.13).stroke([[-0.17, -0.03], [-0.17, -0.22], [-0.27, -0.42]], 0.07).stroke([[-0.21, -0.02], [-0.03, -0.17], [-0.05, -0.42]], 0.07).stroke([[-0.05, 0.22], [0.07, 0.05], [0.16, 0.1]], 0.05).stroke([[-0.1, 0.2], [-0.04, 0.0], [0.06, -0.04]], 0.05);
  f.stroke([[0.17, 0.2], [0.0, -0.26]], 0.03).poly([[0.05, -0.23], [-0.03, -0.2], [-0.02, -0.38], [0.05, -0.36]]).poly([[0.1, -0.42], [0.46, -0.42], [0.36, -0.26], [0.27, -0.19], [0.18, -0.27]]); })));
export const w_merge = spec((k) => diamond(k, (q) => { q.stroke([[-0.2, -0.3], [-0.2, 0.3]], 0.055).stroke([[0.25, -0.27], [0.25, -0.12], [0.04, 0.12], [0.04, 0.31]], 0.055); for (const y of [-0.3, -0.13]) q.stroke([[0.02, y], [0.02, y + 0.1]], 0.045); }));

/** Open trench, 8.4 m long, the excavator stands at its near end (+Z). What is under the ground is drawn by uber.wgsl; steel sheets keep the earth back, a ladder leads down. */
export const TRENCH = { long: 8.4, wide: 1.1 } as const;
export const w_trench = spec((k) => {
  const L = TRENCH.long / 2, w = TRENCH.wide / 2, y = 0.016; k.mat(W.pit).g.quad([-w, y, L], [w, y, L], [w, y, -L], [-w, y, -L], [[0, 0], [2 * w, 0], [2 * w, 2 * L], [0, 2 * L]]);
  k.mat(W.patch); for (const s of [-1, 1]) k.box(s * (w + 0.03), 0.009, 0, 0.06, 0.026, 2 * L + 0.12, 0, 'yY').g.quad([s * (w + 0.03) - 0.03, 0.022, L + 0.06], [s * (w + 0.03) + 0.03, 0.022, L + 0.06], [s * (w + 0.03) + 0.03, 0.022, -L - 0.06], [s * (w + 0.03) - 0.03, 0.022, -L - 0.06]); k.box(0, 0.009, -L - 0.03, 2 * w, 0.026, 0.06, 0, 'y');
  // sheets with ribs, and the props between them
  const a = -L + 0.12, b = L - 2.9; for (const s of [-1, 1]) { k.mat(W.shore).box(s * (w - 0.035), 0.19, (a + b) / 2, 0.05, 0.4, b - a, 0.006); if (k.mid) for (let i = 0; i <= 9; i++) k.box(s * (w - 0.075), 0.17, a + 0.06 + ((b - a - 0.12) * i) / 9, 0.03, 0.34, 0.07, 0.004); }
  k.mat(P.wornIron); for (const z of [a + 0.55, (a + b) / 2, b - 0.45]) { k.cyl([-w + 0.07, 0.2, z], [w - 0.07, 0.2, z], 0.05, 0.05, 12, false); if (k.near) for (const s of [-1, 1]) k.cyl([s * (w - 0.07), 0.2, z], [s * (w - 0.13), 0.2, z], 0.075, 0.075, 12); }
  k.mat(P.galv); for (const s of [-1, 1]) k.box(s * 0.19 + 0.05, 0.42, a + 1.52, 0.03, 1.2, 0.055, 0.004); if (k.mid) for (let i = 0; i < 4; i++) k.cyl([-0.14, 0.02 + i * 0.29, a + 1.52], [0.24, 0.02 + i * 0.29, a + 1.52], 0.014, 0.014, 6, false);
  if (k.mid) { k.mat(W.clay); for (let i = 0; i < k.pick(46, 12, 0); i++) { const q = 0.02 + 0.045 * some(i, 1), s = some(i, 2) < 0.6 ? -1 : 1; k.ball([s * (w + 0.12 + 0.42 * some(i, 3) ** 2), q * 0.4, -L + 2 * L * some(i, 4)], [q, q * 0.7, q * 1.15], 6, 4); } }
});
/** Steel plate over the part that is done, with cold asphalt along its edges. */
export const w_plate = spec((k) => {
  k.mat(W.plate).slab(0, 0.004, 0.032, 0, 1.52, 2.4, 0.005, 'y'); if (k.near) { k.mat(W.hollow); for (const z of [-0.9, 0.9]) k.g.quad([-0.05, 0.0325, z + 0.025], [0.05, 0.0325, z + 0.025], [0.05, 0.0325, z - 0.025], [-0.05, 0.0325, z - 0.025]); }
  k.mat(W.patch); for (const s of [-1, 1]) k.at(m4.rotY(s > 0 ? 0 : Math.PI), (q) => q.g.surface(q.pick(12, 5, 2), 2, (u, v) => [0.8 - 1.6 * u, 0.033 * (1 - v * v), 1.19 + v * (0.24 + 0.05 * Math.sin(u * 21))], { uv: (u, v) => [u * 1.6, v * 0.3], flip: false }));
});
export const w_earth = spec((k) => heap(k, W.clay, 0.92, 1.45, 0.92, 3.1, 0.2, 34, 0.07)), w_gravel = spec((k) => heap(k, W.stones, 1.1, 1.15, 0.68, 1.7, 0.1, 42, 0.035));
/** New water pipes on two timbers. */
export const w_pipes = spec((k) => {
  const L = 2.75, r = 0.105; for (const z of [-1.9, 1.9]) k.mat(W.lumber).plank(0, 0.045, z, 0.62, 0.09, 0.09, z); if (k.near) for (const z of [-1.9, 1.9]) for (const s of [-1, 1]) k.mat(W.lumber).prism('z', [[s * 0.23, 0.09], [s * 0.31, 0.09], [s * 0.3, 0.17]], z - 0.045, z + 0.045);
  for (const [x, y, d] of [[-0.112, 0.09 + r, 1], [0.112, 0.09 + r, -1], [0, 0.09 + r * 2.73, 1]] as const) k.move(x, y, 0, (q) => { q.mat(W.pvc).cyl([0, 0, -L * d], [0, 0, L * d], r, r, 18, false).cyl([0, 0, (L - 0.22) * d], [0, 0, L * d], r + 0.014, r + 0.014, 18, false); for (const s of [-1, 1]) { q.mat(W.hollow).g.disc([0, 0, s * (L - 0.02)], [0, 0, s], r - 0.004, q.seg(16)); q.mat(W.pvc).at(s > 0 ? m4.translate(0, 0, L) : m4.trs([0, 0, -L], Math.PI), (e) => e.ring(0, 0, r - 0.016, s === d ? r + 0.014 : r, 0, 18)); } if (q.near) { q.mat(P.white); for (let i = 0; i < 6; i++) q.box(0, r + 0.0005, -2.2 + i * 0.85, 0.02, 0.001, 0.3, 0); } });
});
export const w_barrow = spec((k) => {
  // tray with a load of earth, the wheel in front, two handles
  const lo: V3[] = [[-0.19, 0.38, -0.3], [0.19, 0.38, -0.3], [0.19, 0.36, 0.2], [-0.19, 0.36, 0.2]], hi: V3[] = [[-0.33, 0.68, -0.55], [0.33, 0.68, -0.55], [0.3, 0.62, 0.42], [-0.3, 0.62, 0.42]], g = k.mat(P.blue).g; g.quad(lo[0]!, lo[1]!, lo[2]!, lo[3]!); for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; g.quad(lo[i]!, hi[i]!, hi[j]!, lo[j]!); g.quad(lo[j]!, hi[j]!, hi[i]!, lo[i]!); } k.tube([...hi, hi[0]!], 0.011, 6);
  k.mat(W.clay).move(0, 0.55, -0.07, (q) => q.at(m4.scale(0.31, 0.24, 0.31), (e) => heap(e, W.clay, 0.92, 1.35, 1, 5, 0.25, 0, 0)));
  k.mat(W.handle); for (const s of [-1, 1]) k.tube(k.fillet([[s * 0.06, 0.2, -0.72], [s * 0.2, 0.35, -0.2], [s * 0.26, 0.56, 0.95]], 0.2), 0.018, 6); k.mat(P.black); for (const s of [-1, 1]) { k.tube([[s * 0.21, 0.4, 0.12], [s * 0.22, 0.015, 0.22], [s * 0.225, 0.42, 0.38]], 0.012, 6); if (k.near) k.tube([[s * 0.245, 0.51, 0.74], [s * 0.262, 0.565, 0.98]], 0.023, 8, true); }
  k.at(m4.mul(m4.translate(0, 0.195, -0.72), m4.rotZ(Math.PI / 2)), (q) => { q.mat(P.rubber).turn(0, 0, [[0.115, -0.04], [0.18, -0.038], [0.195, 0], [0.18, 0.038], [0.115, 0.04]], 18); q.mat(P.red).cyl([0, -0.03, 0], [0, 0.03, 0], 0.116, 0.116, 14); });
});
/** Orange plastic fence between two steel posts, 2.4 m along x. */
export const w_mesh = spec((k) => {
  const sag = (u: number): number => 0.045 * Math.sin(Math.PI * u) + 0.012 * Math.sin(u * 19); k.mat(P.rust).box(-1.2, 0.62, 0, 0.032, 1.24, 0.032, 0.003); if (k.mid) k.box(-1.2, 0.01, 0, 0.26, 0.02, 0.26, 0.003);
  k.mat(W.mesh).g.surface(k.pick(12, 6, 2), k.pick(2, 1, 1), (u, v) => [1.2 - 2.4 * u, 0.07 + (0.98 - sag(u)) * v, -0.02 - 0.05 * Math.sin(u * 9.4) * Math.sin(v * 3.1) - 0.02 * Math.sin(u * Math.PI)], { uv: (u, v) => [2.4 * u, 0.98 * v] });
  if (k.mid) k.mat(W.bright).tube(k.path(10, (u) => [1.2 - 2.4 * u, 1.05 - sag(u), -0.02 - 0.02 * Math.sin(u * Math.PI)]), 0.008, 5);
});
/** Covered way along a wall: legs left and right, a rail towards the street, a roof of planks. One bay is 2.4 m along x and 2.3 m deep, the street is at -Z. `end` -1 / 1 = nothing follows on that side. */
function bay(k: Kit, end: number): void {
  const X = 1.2, Z = 1.1, H = 2.72, r = k.pick(0.026, 0.026, 0.034), legs = end > 0 ? [-X, X] : [-X];
  for (const x of legs) { for (const z of [-Z, Z]) { k.mat(P.galv).cyl([x, 0.03, z], [x, H, z], r, r, 10, 'top'); if (k.mid) { k.box(x, 0.034, z, 0.15, 0.012, 0.15, 0); k.mat(W.lumber).plank(x, 0.014, z, 0.26, 0.028, 0.26, x + z, 0.003); } if (z < 0) { k.mat(W.sign).cyl([x, 0.35, z], [x, 1.4, z], r + 0.022, r + 0.022, 10, false); if (k.mid) for (const y of [0.55, 0.85, 1.15]) k.mat(P.reflective).cyl([x, y, z], [x, y + 0.12, z], r + 0.024, r + 0.024, 10, false); } } k.mat(P.galv).box(x, H + 0.06, 0, 0.07, 0.13, 2 * Z + 0.24, 0.006); if (k.mid) for (const s of [-1, 1]) k.tube([[x, H - 0.5, s * Z], [x, H, s * (Z - 0.5)]], 0.018, 6); }
  k.mat(P.galv); for (const y of [0.52, 1.04]) k.tube([[-X, y, -Z], [X, y, -Z]], r * 0.85, 7); k.tube([[-X, 1.04, Z], [X, 1.04, Z]], r * 0.85, 7); if (k.mid) k.tube([[-X, 0.2, Z + 0.03], [X, 2.1, Z + 0.03]], 0.017, 6);
  // joists and the deck, painted boards in front of it
  k.mat(W.lumber); for (const z of k.mid ? [-0.95, -0.48, 0, 0.48, 0.95] : [0]) k.plank(0, H + 0.17, z, 2.4, 0.1, 0.05, z, 0.003); k.mat(P.ply).box(0, H + 0.24, 0, 2.4, 0.03, 2.5, 0.002); if (k.mid) for (let i = 0; i < 4; i++) k.mat(W.lumber).plank(0, H + 0.277, 0.42 + i * 0.24, 2.4, 0.042, 0.23, i, 0.003);
  k.mat(W.hoard).box(0, H + 0.42, -Z - 0.17, 2.4, 0.86, 0.022, 0.003); if (end) k.box(end * (X + 0.012), H + 0.42, 0, 0.022, 0.86, 2 * Z + 0.36, 0.003); k.mat(P.white).box(0, H + 0.865, -Z - 0.17, 2.4, 0.035, 0.075, 0.004); if (end) k.box(end * (X + 0.012), H + 0.865, 0, 0.075, 0.035, 2 * Z + 0.36, 0.004);
  if (k.near) { k.mat(W.lumber); for (const x of [-0.8, 0.8]) k.plank(x, H + 0.42, -Z - 0.14, 0.09, 0.84, 0.04, x, 0.003); }
  // a lamp under the roof, for the evening
  k.mat(P.galv).box(0, H + 0.105, 0, 0.62, 0.035, 0.1, 0.004); k.mat(P.led).box(0, H + 0.082, 0, 0.56, 0.02, 0.07, 0.004);
  if (end) k.at(m4.trs([end * (X + 0.024), H + 0.42, 0], end > 0 ? Math.PI / 2 : -Math.PI / 2), (q) => { q.mat(P.yellow).box(0, 0, 0.002, 1.5, 0.42, 0.006, 0.002); q.mat(P.black).stroke([[-0.735, -0.195], [0.735, -0.195], [0.735, 0.195], [-0.735, 0.195]], 0.014, 0.0055, true); text(q, 'WALKWAY OPEN', 0, 0.03, 0.095, { align: 'c', z: 0.0055, weight: 1.2, keep: true }); text(q, 'WATCH YOUR STEP', 0, -0.115, 0.07, { align: 'c', z: 0.0055, weight: 1.1, keep: true }); });
  else k.front(0, H + 0.42, -Z - 0.181, (q) => { q.mat(P.white); text(q, 'NORTH SHORE BUILDERS', 0, -0.075, 0.13, { align: 'c', z: 0.002, weight: 1.15, keep: true }); });
}
export const w_walkway = spec((k) => bay(k, 0), [20, 64], 420), w_walkway_end = spec((k) => bay(k, -1), [20, 64], 420), w_walkway_tail = spec((k) => bay(k, 1), [20, 64], 420);
/** One bay of the scaffold above: 2.4 m along x, 1.3 deep, 2 m high, a net towards the street (-Z). */
export const w_lift = spec((k) => {
  const X = 1.2, Z = 0.6, r = k.pick(0.024, 0.024, 0.034); k.mat(P.galv); for (const x of [-X, X]) { for (const z of [-Z, Z]) k.cyl([x, 0, z], [x, 2, z], r, r, 9, 'top'); for (const y of k.mid ? [0.12, 0.6, 1.08, 1.56, 1.96] : [1.96]) k.tube([[x, y, -Z], [x, y, Z]], r * 0.75, 6); }
  for (const y of k.mid ? [0.5, 1.0, 1.96] : [1.96]) k.tube([[-X, y, -Z], [X, y, -Z]], r * 0.8, 7); k.tube([[-X, 1.96, Z], [X, 1.96, Z]], r * 0.8, 7); if (k.mid) { k.tube([[-X, 0.1, -Z - 0.03], [X, 1.9, -Z - 0.03]], 0.016, 6); k.tube([[X, 0.1, -Z - 0.05], [-X, 1.9, -Z - 0.05]], 0.016, 6); }
  k.mat(W.lumber); for (let i = 0; i < k.pick(4, 4, 1); i++) k.plank(0, 0.03, k.mid ? -0.42 + i * 0.28 : 0, 2.4, 0.042, k.mid ? 0.27 : 1.1, i, 0.003); if (k.mid) k.plank(0, 0.14, -Z + 0.03, 2.4, 0.18, 0.03, 7, 0.003);
  const nx = k.pick(14, 7, 2), ny = k.pick(5, 3, 1); k.mat(P.net).g.surface(nx, ny, (u, v) => [X - 2 * X * u, 2 * v, -Z - 0.07 - Math.sin(v * Math.PI) * (0.045 + 0.03 * Math.sin(u * 19 + v * 2.2) + 0.02 * Math.sin(u * 37 - v * 3))], { uv: (u, v) => [0.12 * Math.sin(Math.PI * u) * Math.sin(Math.PI * v), 0] });
}, [20, 64], 420);

/** Open manhole: the frame, the cover next to it, a folding guard around it. */
export const w_hole = spec((k) => {
  k.mat(W.shaft).g.disc([0, 0.018, 0], [0, 1, 0], 0.335, k.pick(28, 16, 10)); { const g = k.g, n = g.uv.length / 2; for (let i = 0; i < n; i++) { g.uv[i * 2] = g.pos[i * 3]!; g.uv[i * 2 + 1] = g.pos[i * 3 + 2]!; } }
  k.mat(P.wornIron).turn(0, 0, [[0.43, 0], [0.42, 0.022], [0.345, 0.024], [0.335, 0.018]], 28); k.move(-0.42, 0, 0.98, (q) => /* where the tent is open */ { q.mat(P.wornIron).turn(0, 0, [[0.34, 0.004], [0.345, 0.036], [0.33, 0.042], [0.0001, 0.042]], 26); if (q.near) { q.mat(P.castIron); for (const r of [0.11, 0.2, 0.28]) q.g.lathe(0, 0, [[r + 0.012, 0.043], [r - 0.012, 0.043]], 26); q.mat(W.hollow); for (const s of [-1, 1]) q.box(s * 0.25, 0.043, 0, 0.06, 0.002, 0.03, 0); } });
  const S = 0.56, y1 = 0.98; for (const [x, z] of [[-S, -S], [S, -S], [S, S], [-S, S]] as V2[]) k.mat(W.sign).cyl([x, 0, z], [x, y1, z], 0.016, 0.016, 8, 'top'); for (const y of [0.45, y1 - 0.02]) { k.mat(W.sign); k.tube([[S, y, S], [S, y, -S], [-S, y, -S], [-S, y, S]], 0.014, 7); }
  for (const [x, z, a] of [[0, -S, 0], [-S, 0, Math.PI / 2], [S, 0, -Math.PI / 2]] as const) k.at(m4.trs([x, 0.74, z], a), (q) => { q.mat(P.reflective).box(0, 0, 0, 1.06, 0.19, 0.012, 0.002); bothSides(q, 0, 0, 0, 0.0068, (f) => { f.mat(P.red); stripes(f, 1.05, 0.18, f.pick(0.22, 0.22, 0.4), 0); }); });
});
/** Tent over the manhole, open to the back (+Z), where the van stands. */
export const w_tent = spec((k) => {
  const w = 1.02, h = 1.86, top = 2.22, g = k.g, n = k.pick(8, 4, 1); k.mat(W.tent);
  const wall = (a: V2, b: V2): void => { const nx = b[1] - a[1], nz = a[0] - b[0], l = Math.hypot(nx, nz); g.surface(n, n, (u, v) => { const e = Math.sin(Math.PI * u) * Math.sin(Math.PI * v) * (0.035 + 0.012 * Math.sin(u * 17 + v * 5)); /* (nothing at the top, where the roof hangs over it) */ return [a[0] + (b[0] - a[0]) * u + (nx / l) * e, 0.02 + (h - 0.02) * v, a[1] + (b[1] - a[1]) * u + (nz / l) * e]; }, { uv: (u, v) => [0, v] }); }; wall([w, -w], [-w, -w]); wall([-w, -w], [-w, w]); wall([w, w], [w, -w]);
  k.mat(W.tentTop); const c: V3[] = [[-w, h, w], [w, h, w], [w, h, -w], [-w, h, -w]]; for (let i = 0; i < 4; i++) { const a = c[i]!, b = c[(i + 1) % 4]!; g.quad(a, b, [b[0] * 0.02, top, b[2] * 0.02], [a[0] * 0.02, top, a[2] * 0.02]); g.quad([a[0] * 1.02, h - 0.16, a[2] * 1.02], [b[0] * 1.02, h - 0.16, b[2] * 1.02], [b[0] * 1.005, h + 0.005, b[2] * 1.005], [a[0] * 1.005, h + 0.005, a[2] * 1.005]); }
  k.mat(P.galv); for (const [x, z] of [[-w, -w], [w, -w], [w, w], [-w, w]] as V2[]) k.cyl([x * 0.985, 0, z * 0.985], [x * 0.985, h, z * 0.985], 0.014, 0.014, 7, false); k.tube([[-w * 0.985, h - 0.01, w * 0.985], [w * 0.985, h - 0.01, w * 0.985]], 0.012, 6);
});
/** Drum with cable, standing on its flanges; its axle lies along z. */
export const w_reel = spec((k) => {
  const R = 0.56, y = R; k.move(0, y, 0, (q) => { for (const s of [-1, 1]) { q.mat(P.greyWood).prism('z', ngon(R, q.pick(28, 14, 9)), s * 0.3 - 0.03, s * 0.3 + 0.03, { bevel: 0.004 }); if (q.near) { q.at(m4.trs([0, 0, s * 0.332], s > 0 ? 0 : Math.PI), (f) => { f.mat(P.greyWood); for (let i = -4; i < 5; i++) { const h = Math.sqrt(R * R - (i * 0.12) ** 2) - 0.02; f.rect(i * 0.12 - 0.056, -h, 0.112, h * 2); } f.mat(P.castIron).dot(0, 0, 0.075, 0.002, 14); f.mat(W.hollow).dot(0, 0, 0.035, 0.003, 12); }); } } q.mat(P.plastic).cyl([0, 0, -0.27], [0, 0, 0.27], 0.42, 0.42, 26, false); if (q.near) for (let i = 0; i < 9; i++) q.torus([0, 0, -0.24 + i * 0.06], [0, 0, 1], 0.42, 0.03, 26, 5); });
  if (k.mid) { k.mat(P.plastic).tube(k.path(16, (t) => [0.42 - 0.5 * t + 0.04 * Math.sin(t * 9), Math.max(0.03, y * (1 - t * 3.2)), 0.1 + 0.3 * t]), 0.028, 7); k.mat(W.lumber); for (const s of [-1, 1]) k.prism('z', [[s * 0.2, 0], [s * 0.36, 0], [s * 0.34, 0.09]], -0.36, 0.36); }
});
export const w_generator = spec((k) => {
  k.mat(P.black); for (const s of [-1, 1]) k.tube(k.fillet([[s * 0.24, 0.03, -0.34], [s * 0.24, 0.55, -0.34], [s * 0.24, 0.55, 0.34], [s * 0.24, 0.03, 0.34], [s * 0.24, 0.03, -0.34]], 0.07), 0.014, 7); for (const z of [-0.3, 0.3]) for (const y of [0.03, 0.55]) k.cyl([-0.24, y, z], [0.24, y, z], 0.013, 0.013, 7, false);
  k.mat(P.red).box(0, 0.47, 0, 0.42, 0.14, 0.52, 0.035); k.mat(W.frame).box(0, 0.22, -0.12, 0.34, 0.3, 0.3, 0.02).cyl([0, 0.22, 0.05], [0, 0.22, 0.3], 0.14, 0.14, 16); k.mat(P.greyLight).box(-0.215, 0.3, 0.1, 0.03, 0.2, 0.3, 0.006); if (k.near) { k.mat(P.plastic); for (const [y, z] of [[0.34, 0.04], [0.34, 0.16], [0.24, 0.04]] as V2[]) k.box(-0.232, y, z, 0.012, 0.055, 0.055, 0.004); k.mat(P.castIron).cyl([0.2, 0.3, -0.2], [0.2, 0.3, 0.02], 0.06, 0.06, 12); }
});
/** What one sees of an open `utility_box` (furniture.ts): both doors swung aside, behind them rows of terminals and a bundle of wires. Stands where the box stands. */
export const w_cabinet = spec((k) => {
  const w = 0.355, y0 = 0.16, y1 = 1.24, z = -0.262, h = y1 - y0, y = (y0 + y1) / 2; k.mat(W.hollow).box(0, y, z + 0.004, 2 * w, h, 0.012, 0, 'z'); k.mat(P.greyLight).box(0, y + 0.03, z - 0.004, 2 * w - 0.07, h - 0.16, 0.008, 0.002);
  if (k.mid) for (let j = 0; j < 4; j++) { const v = y1 - 0.2 - j * 0.235; k.mat(P.plastic).box(-0.03, v, z - 0.026, 0.5, 0.085, 0.036, 0.004); if (k.near) { for (let i = 0; i < 11; i++) k.mat(i % 4 === 3 ? W.pvc : i % 5 === 1 ? P.red : P.white).box(-0.25 + i * 0.044, v + 0.004, z - 0.047, 0.03, 0.05, 0.008, 0.001); k.mat(P.led).box(0.2, v + 0.024, z - 0.046, 0.008, 0.008, 0.004, 0); } }
  if (k.near) for (let i = 0; i < 9; i++) { const a = -0.24 + i * 0.056, v = y1 - 0.25 - (i % 3) * 0.235; k.mat([P.red, W.pvc, P.yellow, P.white, P.black][i % 5]!).tube([[a, v, z - 0.03], [a + 0.03, v - 0.07, z - 0.07 - 0.02 * some(i, 1)], [0.29, v - 0.1 + 0.03 * some(i, 2), z - 0.045], [0.3 - 0.008 * (i % 3), y0 + 0.05, z - 0.03]], 0.0055, 5); }
  for (const s of [-1, 1]) k.at(m4.mul(m4.translate(s * (w + 0.012), y, z - 0.012), m4.rotY(s * (1.95 + 0.12 * s))), (q) => { q.mat(P.greyGreen).box(s * -0.18, 0, 0, 0.352, h, 0.022, 0.003); if (q.near) { q.mat(P.galv).box(s * -0.3, 0.02, 0.018, 0.02, 0.62, 0.014, 0.002); q.mat(P.paper).box(s * -0.15, 0.2, 0.0125, 0.15, 0.2, 0.002, 0); } });
}, [14, 45], 200);
/** The folding guard around whoever kneels before it: 1.9 m wide and 1.75 deep, open towards the box (+Z). */
export const w_guard = spec((k) => {
  const X = 0.95, Z = 0.875, H = 1.0; for (const [x, z] of [[-X, -Z], [X, -Z], [X, Z], [-X, Z]] as V2[]) { k.mat(W.sign).cyl([x, 0, z], [x, H, z], 0.017, 0.017, 8, 'top'); if (k.near) k.mat(P.black).cyl([x, 0, z], [x, 0.03, z], 0.026, 0.026, 8, 'top'); }
  for (const y of [0.42, H - 0.02]) k.mat(W.sign).tube([[X, y, Z], [X, y, -Z], [-X, y, -Z], [-X, y, Z]], 0.014, 7);
  for (const [x, z, a, l] of [[0, -Z, 0, 1.8], [-X, 0, Math.PI / 2, 1.65], [X, 0, -Math.PI / 2, 1.65]] as const) k.at(m4.trs([x, 0.75, z], a), (q) => { q.mat(P.reflective).box(0, 0, 0, l, 0.19, 0.012, 0.002); bothSides(q, 0, 0, 0, 0.0068, (f) => { f.mat(W.sign); stripes(f, l - 0.01, 0.18, f.pick(0.22, 0.22, 0.4), 0); }); });
}, [18, 60], 220);
/** An open bag with tools and a coil of cable next to it. */
export const w_tools = spec((k) => {
  k.mat(P.black).slab(0, 0, 0.2, 0, 0.44, 0.24, 0.03, 'y'); k.mat(W.hollow).box(0, 0.2, 0, 0.38, 0.006, 0.18, 0); k.mat(P.orange).box(0, 0.1, -0.122, 0.3, 0.1, 0.006, 0.002); if (!k.mid) return;
  k.mat(P.black).tube(k.path(10, (t) => [-0.13 + 0.26 * t, 0.2 + 0.13 * Math.sin(Math.PI * t), -0.1]), 0.012, 6); for (const [x, h, m] of [[-0.12, 0.13, P.red], [-0.05, 0.16, P.steel], [0.03, 0.11, P.yellow], [0.1, 0.17, P.steel]] as const) k.mat(m).cyl([x, 0.18, 0.02], [x + 0.03, 0.2 + h, 0.03], 0.012, 0.014, 7);
  k.mat(W.pvc); for (let i = 0; i < k.pick(4, 2, 1); i++) k.torus([0.42, 0.02 + i * 0.022, 0.05], [0, 1, 0], 0.13 + 0.008 * (i % 2), 0.012, 18, 5);
}, [12, 36], 110);

// ---- the excavator: base, turning house, boom, stick, bucket. Front to -Z; see digging() in sim/works.ts for how it moves -------------------------------

const stadium = (l: number, r: number, n: number): V2[] => { const o: V2[] = []; for (const s of [1, -1]) for (let i = 0; i <= n; i++) { const a = (s > 0 ? -0.5 : 0.5) * Math.PI + (Math.PI * i) / n; o.push([s * l + Math.cos(a) * r, r + Math.sin(a) * r]); } return o; };
export const w_ex_base = spec((k) => {
  for (const s of [-1, 1]) { const x = s * 0.62; k.mat(W.track).prism('x', stadium(0.74, 0.235, k.pick(10, 6, 3)), x - 0.15, x + 0.15, { bevel: 0.012 }); if (k.near) for (let i = 0; i < 40; i++) { const L = 4 * 0.74 + 2 * Math.PI * 0.235, q = (i / 40) * L; let z = 0, y = 0, a = 0; if (q < 1.48) { z = -0.74 + q; y = 0; a = 0; } else if (q < 1.48 + Math.PI * 0.235) { const t = (q - 1.48) / 0.235; z = 0.74 + Math.sin(t) * 0.235; y = 0.235 - Math.cos(t) * 0.235; a = -t; } else if (q < 2.96 + Math.PI * 0.235) { z = 0.74 - (q - 1.48 - Math.PI * 0.235); y = 0.47; a = Math.PI; } else { const t = (q - 2.96 - Math.PI * 0.235) / 0.235; z = -0.74 - Math.sin(t) * 0.235; y = 0.235 + Math.cos(t) * 0.235; a = Math.PI - t; } k.at(m4.mul(m4.translate(x, y, z), m4.rotX(a)), (b) => b.box(0, 0.002, 0, 0.29, 0.03, 0.04, 0.004)); }
    k.at(m4.trs([x + s * 0.152, 0.235, 0], (s * Math.PI) / 2), (q) => { q.mat(W.frame).poly([[-0.74, -0.12], [0.74, -0.12], [0.74, 0.12], [-0.74, 0.12]], -0.03).mat(W.machine); for (const z of [-0.74, 0.74]) { q.dot(z, 0, 0.15, 0.004, 18); if (q.near) q.mat(W.frame).dot(z, 0, 0.06, 0.008, 12).mat(W.machine); } if (q.mid) for (const z of [-0.36, 0, 0.36]) q.mat(W.frame).dot(z, -0.1, 0.075, 0.002, 12).mat(W.machine); q.rect(-0.5, 0.0, 1.0, 0.075, 0.003); }); }
  k.mat(W.frame).box(0, 0.32, 0, 1.0, 0.2, 0.8, 0.02).cyl([0, 0.4, 0], [0, 0.56, 0], 0.4, 0.4, 24, false); // the blade at the back
  k.mat(W.machine).prism('x', [[1.2, 0.05], [1.26, 0.03], [1.3, 0.16], [1.29, 0.34], [1.25, 0.41], [1.22, 0.4], [1.25, 0.3], [1.25, 0.16]], -0.77, 0.77); for (const s of [-1, 1]) k.at(m4.mul(m4.translate(s * 0.34, 0.24, 0.82), m4.rotX(0.12)), (q) => q.box(0, 0, 0, 0.09, 0.11, 0.86, 0.01));
}, [16, 55]);
export const w_ex_house = spec((k) => { // its origin lies on the ground, on the axis of the house
  const Y = DIGGER.pivot, tail = (r: number, n: number): V2[] => [[-0.72, -0.62], [0.72, -0.62], [0.74, 0.1], ...Array.from({ length: n + 1 }, (_, i): V2 => { const a = (i / n) * Math.PI; return [Math.cos(a) * r, 0.18 + Math.sin(a) * (r - 0.02)]; }), [-0.74, 0.1]]; const n = k.pick(14, 7, 4);
  k.mat(W.frame).prism('y', tail(0.74, n), Y + 0.02, Y + 0.13, { bevel: 0.01 }); k.mat(W.machine).prism('y', tail(0.755, n).filter((p) => p[1] > 0.05), Y + 0.13, Y + 0.58, { bevel: 0.03 }); k.mat(W.frame).prism('y', tail(0.73, n).filter((p) => p[1] > 0.3), Y + 0.58, Y + 0.64, { bevel: 0.02 });
  k.mat(W.frame).box(0, Y + 0.125, -0.28, 1.36, 0.03, 0.66, 0.004); if (k.near) { k.mat(W.hollow); for (let i = 0; i < 6; i++) k.at(m4.trs([-0.735, Y + 0.26 + i * 0.04, 0.32], -Math.PI / 2 - 0.22), (q) => q.rect(-0.15, 0, 0.3, 0.018, 0.03)); k.front(0, 0, 0, () => 0); k.move(0, Y + 0.35, 0.925, (q) => { q.mat(P.black); text(q, 'NS 35', 0, -0.05, 0.12, { align: 'c', z: 0.004, weight: 1.3, keep: true }); }); }
  // seat, levers, a roof on four posts
  k.mat(W.seat).box(-0.12, Y + 0.5, 0.3, 0.48, 0.12, 0.46, 0.04).box(-0.12, Y + 0.86, 0.5, 0.46, 0.62, 0.1, 0.04); k.mat(W.frame).box(-0.12, Y + 0.28, 0.32, 0.38, 0.34, 0.36, 0.01); if (k.mid) for (const s of [-1, 1]) { k.mat(W.frame).box(-0.12 + s * 0.31, Y + 0.6, 0.18, 0.1, 0.16, 0.4, 0.02); k.mat(P.plastic).tube([[-0.12 + s * 0.31, Y + 0.68, 0.0], [-0.12 + s * 0.3, Y + 0.84, -0.03]], 0.011, 6).ball([-0.12 + s * 0.3, Y + 0.86, -0.034], [0.022, 0.034, 0.022], 9, 6); k.mat(P.plastic).tube([[-0.12 + s * 0.08, Y + 0.13, -0.42], [-0.12 + s * 0.08, Y + 0.66, -0.3]], 0.012, 6); }
  k.mat(W.frame); for (const s of [-1, 1]) { k.tube(k.fillet([[s * 0.62, Y + 0.13, -0.56], [s * 0.63, Y + 1.3, -0.5], [s * 0.6, Y + 1.88, -0.4]], 0.3), 0.028, 9); k.tube([[s * 0.58, Y + 0.6, 0.66], [s * 0.58, Y + 1.88, 0.6]], 0.028, 9); if (k.mid) k.tube([[s * 0.625, Y + 0.72, -0.53], [s * 0.6, Y + 0.72, 0.62]], 0.016, 7); }
  k.mat(W.machine).at(m4.translate(0, 0, 0.1), (q) => q.prism('y', q.rr(1.36, 1.44, 0.14, 5), Y + 1.87, Y + 1.94, { bevel: 0.02 })); k.mat(P.black); if (k.mid) for (const s of [-1, 1]) { k.box(s * 0.45, Y + 1.82, -0.6, 0.14, 0.09, 0.07, 0.01); k.mat(P.greyLight).box(s * 0.45, Y + 1.82, -0.638, 0.11, 0.065, 0.006, 0).mat(P.black); }
  // the swing post that carries the boom
  const [fz, fy] = DIGGER.foot; k.mat(W.machine).box(0, Y + 0.12, -0.74, 0.3, 0.3, 0.3, 0.02).prism('x', [[-fz - 0.09, fy - 0.12], [-fz + 0.06, Y - 0.12], [-0.8, Y - 0.14], [-0.8, Y + 0.28], [-fz + 0.09, fy + 0.1], [-fz - 0.05, fy + 0.11]], -0.15, 0.15, { bevel: 0.012 }); k.mat(P.steel).cyl([-0.17, fy, -fz], [0.17, fy, -fz], 0.04, 0.04, 12);
  const [rz, ry] = RAMS.lift; for (const s of [-1, 1]) k.mat(W.machine).prism('x', [[-rz - 0.045, ry - 0.03], [-rz - 0.03, ry + 0.045], [-1.02, ry + 0.14], [-0.94, ry - 0.12]], s * 0.075 - 0.014, s * 0.075 + 0.014); k.mat(P.steel).cyl([-0.1, ry, -rz], [0.1, ry, -rz], 0.022, 0.022, 10);
}, [16, 55]);
/** A ram in two parts: the barrel from its pin forward, the rod from the other pin back into it. */
export const w_ex_ram = spec((k) => { const l = RAMS.barrel; k.mat(W.frame).cyl([0, 0, 0.03], [0, 0, -l], 0.041, 0.041, 14).cyl([0, 0, -l + 0.07], [0, 0, -l - 0.012], 0.047, 0.047, 14).cyl([-0.05, 0, 0], [0.05, 0, 0], 0.045, 0.045, 14); if (k.mid) k.mat(P.steel).tube([[0, 0.045, -0.08], [0, 0.056, -0.12], [0, 0.056, -l + 0.1], [0, 0.04, -l + 0.06]], 0.008, 6); }, [16, 55]);
export const w_ex_rod = spec((k) => { k.mat(W.rod).cyl([0, 0, 0], [0, 0, RAMS.rod], 0.023, 0.023, 12, false); k.mat(W.frame).cyl([-0.05, 0, 0], [0.05, 0, 0], 0.036, 0.036, 14); }, [16, 55]);
export const w_ex_boom = spec((k) => {
  const L = DIGGER.boom, side: V2[] = [[0.09, -0.07], [-0.04, -0.1], [-0.5, 0.2], [-0.95, 0.27], [-L - 0.05, -0.07], [-L - 0.09, 0.0], [-L - 0.05, 0.07], [-1.0, 0.47], [-0.52, 0.43], [-0.02, 0.11], [0.07, 0.08]]; k.mat(W.machine).prism('x', side, -0.082, 0.082, { bevel: 0.012 }); k.mat(P.steel).cyl([-0.1, 0, -L], [0.1, 0, -L], 0.036, 0.036, 12);
  // where its two rams are pinned, hoses
  const [, , hz, hy] = RAMS.lift, [gz, gy] = RAMS.pull; for (const s of [-1, 1]) { const x = s * 0.066; k.mat(W.machine).prism('x', [[-hz + 0.1, hy + 0.05], [-hz + 0.04, hy - 0.045], [-hz - 0.04, hy - 0.045], [-hz - 0.1, hy + 0.06]], x - 0.01, x + 0.01).prism('x', [[-gz + 0.12, gy - 0.14], [-gz + 0.04, gy + 0.045], [-gz - 0.04, gy + 0.045], [-gz - 0.12, gy - 0.13]], x - 0.01, x + 0.01); } k.mat(P.steel).cyl([-0.085, hy, -hz], [0.085, hy, -hz], 0.02, 0.02, 10).cyl([-0.085, gy, -gz], [0.085, gy, -gz], 0.02, 0.02, 10);
  if (k.mid) { k.mat(P.rubber); for (const x of [-0.05, 0.05]) k.tube(k.fillet([[x, 0.05, 0.12], [x, 0.36, -0.2], [x, 0.54, -0.6], [x * 1.4, 0.49, -1.1], [x * 1.6, 0.24, -1.7]], 0.2), 0.014, 6); }
  if (k.near) for (const s of [-1, 1]) k.at(m4.trs([s * 0.0835, 0.31, -0.72], (s * Math.PI) / 2), (q) => q.mat(P.black).rect(-0.16, -0.03, 0.32, 0.05, 0));
}, [16, 55]);
export const w_ex_stick = spec((k) => {
  const S = DIGGER.stick; k.mat(W.machine).prism('x', [[-0.06, 0.3], [0.05, 0.3], [0.11, 0.0], [0.08, -S + 0.05], [0.04, -S - 0.05], [-0.04, -S - 0.05], [-0.07, -S + 0.05], [-0.1, -0.05]], -0.068, 0.068, { bevel: 0.01 }); k.mat(P.steel).cyl([-0.085, -S, 0], [0.085, -S, 0], 0.03, 0.03, 10).cyl([-0.085, 0.27, 0], [0.085, 0.27, 0], 0.028, 0.028, 10);
  k.mat(W.frame).cyl([0, 0.12, -0.15], [0, -0.45, -0.17], 0.042, 0.042, 12); k.mat(W.rod).cyl([0, -0.44, -0.17], [0, -0.86, -0.17], 0.022, 0.022, 10, false); if (k.mid) { k.mat(W.machine).box(0, 0.12, -0.1, 0.09, 0.1, 0.1, 0.008); k.mat(W.frame).tube([[0, -0.86, -0.17], [0, -S + 0.12, -0.02]], 0.02, 6); }
}, [16, 55]);
export const w_ex_bucket = spec((k) => { // hangs from its pin with the mouth towards the machine
  const w = 0.23, back: V2[] = [[0.05, -0.02], [-0.1, 0.02], [-0.2, -0.08], [-0.25, -0.22], [-0.21, -0.36], [-0.11, -0.45], [0.02, -0.5]]; k.mat(W.frame).bar('x', back, 0.022, -w, w); for (const s of [-1, 1]) k.prism('x', [[0.05, -0.02], [-0.1, 0.02], [-0.2, -0.08], [-0.25, -0.22], [-0.21, -0.36], [-0.11, -0.45], [0.02, -0.5], [0.09, -0.36], [0.11, -0.16]], s * w - 0.009, s * w + 0.009);
  k.mat(P.wornIron); for (let i = 0; i < k.pick(4, 4, 1); i++) k.prism('x', [[-0.02, -0.475], [0.03, -0.515], [0.1, -0.545], [0.03, -0.485]], k.mid ? -w + 0.03 + i * 0.133 - 0.02 : -w, k.mid ? -w + 0.03 + i * 0.133 + 0.02 : w); k.mat(W.machine); for (const x of [-0.09, 0.09]) k.prism('x', [[-0.13, -0.02], [0.05, -0.06], [0.05, 0.05], [-0.02, 0.06], [-0.13, 0.05]], x - 0.012, x + 0.012); k.mat(P.steel).cyl([-0.11, 0, 0], [0.11, 0, 0], 0.028, 0.028, 10);
}, [16, 55]);
/** What is in the bucket, in the same place. */
export const w_ex_load = spec((k) => { k.mat(W.clay).ball([0, -0.27, 0.0], [0.215, 0.2, 0.185], 14, 9); for (let i = 0; i < k.pick(9, 4, 0); i++) k.ball([(some(i, 1) - 0.5) * 0.36, -0.12 - 0.3 * some(i, 2), 0.13 + 0.05 * some(i, 3)], 0.05 + 0.03 * some(i, 4), 7, 5); }, [12, 40]);

// ---- in people's hands ------------------------------------------------------------------------------------------------------------------------

export const w_shovel = spec((k) => { const L = SHOVEL; k.mat(W.handle).cyl([0, 0, 0], [0, -L + 0.4, 0], 0.017, 0.019, 9); k.mat(P.wornIron).cyl([0, -L + 0.5, 0], [0, -L + 0.28, 0.0], 0.022, 0.02, 9); k.g.surface(k.pick(6, 3, 1), k.pick(5, 2, 1), (u, v) => { const w = 0.115 * (v < 0.25 ? 0.55 + 1.8 * v : 1) * (1 - 0.75 * Math.max(0, v - 0.55) ** 2 * 4); return [(1 - 2 * u) * w, -L + 0.3 * (1 - v), -0.012 + 0.03 * (1 - (1 - 2 * u) ** 2) + 0.01 * v]; }).surface(k.pick(6, 3, 1), k.pick(5, 2, 1), (u, v) => { const w = 0.115 * (v < 0.25 ? 0.55 + 1.8 * v : 1) * (1 - 0.75 * Math.max(0, v - 0.55) ** 2 * 4); return [(1 - 2 * u) * w, -L + 0.3 * (1 - v), -0.01 + 0.03 * (1 - (1 - 2 * u) ** 2) + 0.01 * v]; }, { flip: true }); }, [10, 30], 120);
export const w_breaker = spec((k) => { const H = BREAKER; k.mat(P.steel).cyl([0, 0, 0], [0, 0.42, 0], 0.006, 0.016, 8); k.mat(W.frame).cyl([0, 0.4, 0], [0, 0.56, 0], 0.036, 0.045, 12); k.mat(W.machine).turn(0, 0, [[0.05, 0.54], [0.068, 0.58], [0.068, 0.9], [0.085, 0.94], [0.085, 1.03], [0.05, 1.07]], 16); k.mat(W.frame).box(0, H - 0.04, 0, 0.16, 0.06, 0.1, 0.012); for (const s of [-1, 1]) { k.tube([[s * 0.06, H - 0.04, 0], [s * 0.17, H - 0.01, 0]], 0.014, 7); k.mat(P.rubber).cyl([s * 0.15, H - 0.005, 0], [s * 0.29, H, 0], 0.019, 0.019, 10); k.mat(W.frame); } k.mat(P.orange).tube(k.path(14, (t) => [0.05 + 0.25 * t, Math.max(0.015, 1.0 - 2.6 * t + 0.5 * Math.sin(t * 3)), 0.06 + 0.9 * t * t]), 0.011, 6); }, [10, 30], 120);
/** STOP and SLOW on a pole, 2.1 m from the ground (the origin). Those in front read SLOW. */
export const w_paddle = spec((k) => { const y = 1.86, oct = ngon(0.245, 8, Math.PI / 8); k.mat(P.greyWood).cyl([0, 0, 0], [0, y + 0.1, 0], 0.014, 0.014, 9); k.mat(P.greyLight).prism('z', oct.map(([a, b]): V2 => [a, b + y]), -0.018, 0.018); k.front(0, y, -0.0185, (q) => { q.mat(W.sign).poly(oct, 0.001); q.mat(P.black).stroke(ngon(0.224, 8, Math.PI / 8), 0.014, 0.002, true); text(q, 'SLOW', 0, -0.055, 0.11, { align: 'c', z: 0.002, weight: 1.3, keep: true }); }); k.move(0, y, 0.0185, (q) => { q.mat(W.stop).poly(oct, 0.001); q.mat(P.white).stroke(ngon(0.224, 8, Math.PI / 8), 0.014, 0.002, true); text(q, 'STOP', 0, -0.055, 0.11, { align: 'c', z: 0.002, weight: 1.3, keep: true }); }); }, [12, 40], 160);
/** Hard hat in the colour of the instance; its origin is that of the bicycle helmet (helmet.ts), in the middle of the head. */
export const w_hat = spec((k) => {
  const A = 0.112, B = 0.14, H = 0.142, y0 = 0.018, n = k.pick(20, 12, 7), m = k.pick(6, 3, 2), at = (a: number, v: number, e: number): V3 => { const c = Math.cos(v * Math.PI * 0.5) ** 0.8, rib = 0.004 * Math.max(0, 1 - Math.abs(Math.sin(a)) * 5) * Math.sin(v * Math.PI); return [Math.sin(a) * (A + e) * c, y0 + (H + e) * Math.sin(v * Math.PI * 0.5) + rib, -Math.cos(a) * (B + e) * c]; };
  k.mat(W.hat).g.surface(n, m, (u, v) => at(-u * Math.PI * 2, v, 0)); k.g.surface(n, 1, (u, v) => { const a = -u * Math.PI * 2, f = Math.max(0, Math.cos(a)) ** 1.5, e = (0.014 + 0.05 * f) * (1 - v); return [Math.sin(a) * (A + e), y0 - 0.006 * (1 - v) - 0.012 * f * (1 - v), -Math.cos(a) * (B + e)]; }); k.g.surface(n, 1, (u, v) => { const a = -u * Math.PI * 2, f = Math.max(0, Math.cos(a)) ** 1.5, e = (0.014 + 0.05 * f) * v; return [Math.sin(a) * (A + e), y0 - 0.008 * v - 0.012 * f * v - 0.002, -Math.cos(a) * (B + e)]; }); if (k.near) k.mat(W.strap).tube([[-0.1, 0.02, 0.0], [-0.088, -0.07, -0.01]], 0.003, 4).tube([[0.1, 0.02, 0.0], [0.088, -0.07, -0.01]], 0.003, 4);
}, [9, 28], 110);
