/**
 * Furniture of the bars and restaurants on roofs (src/world/roof-bars.ts): lounges, high tables, sunshades, bars, cabanas, a desk for the DJ. Seats fit the seated clips (people-assets.ts):
 * 0.45 high with the edge of a table 0.22 m before the hips, stools 0.75 with a top at 1.05. Colours that differ from place to place are the colour of the instance.
 */
import { defineMaterial, Emit, materialTable } from '../../core/materials.ts';
import { m4, type V2, type V3 } from '../../core/geo.ts';
import { Kit, type PropSpec } from './kit.ts';
import { P } from './mats.ts';
import { parasol } from './vendors.ts';

/** Take the colour of the instance. */
const CLOTH = defineMaterial('roofbar.cloth', { color: [1, 1, 1], rough: 0.92, tint: true }), CANVAS = defineMaterial('roofbar.canvas', { color: [1, 1, 1], rough: 0.85, tint: true, translucent: 0.4 }), SHELL = defineMaterial('roofbar.shell', { color: [1, 1, 1], rough: 0.5, tint: true });
const WICKER = defineMaterial('roofbar.wicker', { color: [0.13, 0.125, 0.12], rough: 0.8 }), LEAF = defineMaterial('roofbar.leaf', { color: [0.25, 0.35, 0.14], rough: 0.95 }), LOG = defineMaterial('roofbar.log', { color: [0.33, 0.19, 0.1], rough: 0.7 });
const CANDLE = defineMaterial('roofbar.candle', { color: [0.9, 0.7, 0.45], rough: 0.3, emissive: [1, 0.55, 0.18], emit: 8, channel: Emit.Night, noSnow: true }), GLOW = defineMaterial('roofbar.glow', { color: [0.6, 0.5, 0.36], rough: 0.4, emissive: [1, 0.62, 0.28], emit: 5, channel: Emit.Night, noSnow: true });
const FLAME = defineMaterial('roofbar.flame', { color: [0.9, 0.45, 0.1], rough: 0.6, emissive: [1, 0.36, 0.06], emit: 7, channel: Emit.Always, noSnow: true, translucent: 0.5 }), KEYS = defineMaterial('roofbar.keys', { color: [0.1, 0.12, 0.16], rough: 0.3, emissive: [0.25, 0.6, 1], emit: 3, channel: Emit.Always, noSnow: true });
const spec = (build: PropSpec['build'], lodDist = [12, 45], maxDist = 260): PropSpec => ({ lodDist, maxDist, solid: 0, build });

/** Metres from the middle of a table to the hips of whoever sits there. */ export const SEAT = { cafe: 0.62, high: 0.57, picnic: 0.6 } as const;

const chair = (k: Kit): void => {
  k.mat(P.charcoal); for (const x of [-0.19, 0.19]) for (const z of [-0.18, 0.19]) k.tube([[x, 0, z * 1.1], [x * 0.92, 0.44, z]], 0.012, 5);
  k.mat(SHELL); if (!k.mid) { k.box(0, 0.44, 0, 0.44, 0.04, 0.42, 0).box(0, 0.64, 0.21, 0.42, 0.36, 0.03, 0); return; }
  k.prism('y', k.rr(0.45, 0.43, 0.08, 2), 0.42, 0.455, { bevel: 0.008 }); k.at(m4.mul(m4.translate(0, 0.45, 0.2), m4.rotX(0.16)), (q) => q.box(0, 0.19, 0, 0.42, 0.36, 0.025, 0.01)); if (k.near) for (const s of [-1, 1]) k.tube(k.fillet([[s * 0.215, 0.45, -0.12], [s * 0.225, 0.65, -0.1], [s * 0.21, 0.67, 0.2]], 0.05, 3), 0.014, 5);
};
const around = (k: Kit, spots: readonly V2[], f: (q: Kit) => void): void => { for (const [x, z] of spots) k.move(x, 0, z, f, Math.atan2(x, z)); };
const foot = (k: Kit, top: number): void => { k.mat(P.charcoal).turn(0, 0, [[0.24, 0], [0.23, 0.015], [0.03, 0.05], [0.03, top - 0.04], [0.1, top - 0.02]], k.pick(14, 8, 5)); };
/** A few glasses and plates. */
const laid = (k: Kit, y: number, spots: readonly V2[]): void => { if (!k.near) return; spots.forEach(([x, z], i) => { if (i % 3) k.mat(P.white).turn(x, z, [[0.08, y + 0.001], [0.1, y + 0.012], [0, y + 0.008]], 10); k.mat(P.frost).turn(x + 0.12, z + 0.05, [[0.028, y], [0.033, y + 0.13]], 8).mat(i % 2 ? P.orange : P.clothRed).turn(x + 0.12, z + 0.05, [[0.025, y + 0.004], [0.029, y + 0.09], [0, y + 0.091]], 8); }); };

const cafe = (seats: 2 | 4): PropSpec => spec((k) => {
  foot(k, 0.73); k.mat(P.greyLight).box(0, 0.735, 0, 0.78, 0.03, 0.78, 0.008); const d = SEAT.cafe; around(k, seats === 4 ? [[d, 0], [-d, 0], [0, d], [0, -d]] : [[d, 0], [-d, 0]], chair); laid(k, 0.751, seats === 4 ? [[0.2, 0], [-0.2, -0.04], [0.02, 0.2], [-0.04, -0.2]] : [[0.18, 0], [-0.2, -0.04]]);
});
const stoolOf = (k: Kit): void => {
  k.mat(SHELL); if (k.mid) k.prism('y', k.rr(0.32, 0.32, 0.05, 2), 0.72, 0.75, { bevel: 0.006 }); else k.box(0, 0.735, 0, 0.32, 0.03, 0.32, 0);
  for (const x of [-1, 1]) for (const z of [-1, 1]) k.tube([[x * 0.12, 0.72, z * 0.12], [x * 0.19, 0, z * 0.19]], 0.013, 4); if (k.mid) { k.box(0, 0.3, -0.17, 0.3, 0.02, 0.02, 0).box(0, 0.3, 0.17, 0.3, 0.02, 0.02, 0).box(0, 0.88, 0.155, 0.3, 0.14, 0.018, 0.006); for (const x of [-0.13, 0.13]) k.box(x, 0.8, 0.155, 0.02, 0.18, 0.018, 0); }
};
const hi = spec((k) => { foot(k, 1.03); k.mat(P.white).box(0, 1.035, 0, 0.7, 0.03, 0.7, 0.008); const d = SEAT.high; around(k, [[d, 0], [-d, 0], [0, d], [0, -d]], stoolOf); laid(k, 1.051, [[0.18, 0], [-0.2, 0.04], [0, 0.18]]); });
/** High table for eight, 2.6 m along x. */
const long = spec((k) => {
  k.mat(P.black); for (const x of [-1.2, 1.2]) for (const z of [-0.28, 0.28]) k.slab(x, 0, 1.0, z, 0.05, 0.05, 0); k.box(0, 0.98, 0, 2.5, 0.05, 0.6, 0); k.mat(P.white).box(0, 1.03, 0, 2.6, 0.04, 0.7, 0.008);
  for (const x of [-0.99, -0.33, 0.33, 0.99]) for (const s of [-1, 1]) k.move(x, 0, s * SEAT.high, stoolOf, s > 0 ? 0 : Math.PI); laid(k, 1.051, [[-1, 0.16], [-0.35, -0.18], [0.3, 0.16], [0.95, -0.14], [-0.6, 0.14]]);
});
const picnic = spec((k) => {
  k.mat(P.slat); const n = k.pick(5, 3, 1), w = 0.76 / n; for (let i = 0; i < n; i++) k.plank(0, 0.73, -0.38 + w * (i + 0.5), 1.8, 0.04, w - (n > 1 ? 0.012 : 0), i); for (const s of [-1, 1]) k.plank(0, 0.435, s * 0.62, 1.8, 0.04, 0.28, s + 3);
  k.mat(P.charcoal); for (const x of [-0.68, 0.68]) { k.box(x, 0.4, 0, 0.05, 0.04, 1.4, 0).box(x, 0.69, 0, 0.05, 0.04, 0.72, 0); for (const s of [-1, 1]) { k.tube([[x, 0, s * 0.66], [x, 0.7, s * 0.26]], 0.024, 4); } } laid(k, 0.751, [[-0.5, 0.2], [0.45, 0.18], [-0.4, -0.2], [0.5, -0.2]]);
});
/** For two, or three who like each other; hips at z = 0. */
const sofa = spec((k) => {
  k.mat(WICKER).box(0, 0.17, 0.02, 2.1, 0.3, 0.86, 0.02).box(0, 0.45, 0.39, 2.1, 0.6, 0.12, 0.02); for (const s of [-1, 1]) k.box(s * 1.0, 0.36, 0.02, 0.1, 0.44, 0.86, 0.02);
  k.mat(CLOTH); for (const s of [-1, 1]) { k.box(s * 0.475, 0.385, -0.05, 0.93, 0.13, 0.7, 0.04); if (k.mid) k.at(m4.mul(m4.translate(s * 0.475, 0.44, 0.29), m4.rotX(0.18)), (q) => q.box(0, 0.19, 0, 0.9, 0.38, 0.13, 0.04)); }
});
const low = spec((k) => { k.mat(P.charcoal).box(0, 0.18, 0, 1.0, 0.3, 0.6, 0.01); k.mat(P.greyLight).box(0, 0.35, 0, 1.06, 0.035, 0.66, 0.006); laid(k, 0.368, [[-0.3, 0.1], [0.24, -0.14], [0.05, 0.16]]); });
/** Flames of a table with a fire in it. */
const flames = spec((k) => { const n = k.pick(9, 6, 3); k.mat(FLAME); for (let i = 0; i < n; i++) { const x = -0.34 + (0.68 * i) / (n - 1), h = 0.12 + 0.12 * Math.abs(Math.sin(i * 2.1)), a = i * 1.3; k.g.quad2([x - 0.05 * Math.cos(a), 0.37, -0.05 * Math.sin(a)], [x + 0.05 * Math.cos(a), 0.37, 0.05 * Math.sin(a)], [x + 0.012, 0.37 + h, 0.01], [x - 0.012, 0.37 + h, -0.01]); } });
const adiron = spec((k) => {
  k.mat(P.whiteWood); const n = k.pick(5, 3, 1), w = 0.54 / n, slats = (q: Kit, len: number) => { for (let i = 0; i < n; i++) q.box(-0.27 + w * (i + 0.5), 0, 0, w - (n > 1 ? 0.012 : 0), 0.022, len - Math.abs(i - (n - 1) / 2) * (len > 0.7 ? 0.05 : 0), 0.004); };
  k.at(m4.mul(m4.translate(0, 0.38, -0.08), m4.rotX(-0.14)), (q) => slats(q, 0.56)); k.at(m4.mul(m4.translate(0, 0.7, 0.38), m4.rotX(-1.22)), (q) => slats(q, 0.86)); for (const s of [-1, 1]) { k.box(s * 0.34, 0.58, -0.02, 0.13, 0.024, 0.74, 0.006).slab(s * 0.34, 0, 0.57, -0.32, 0.09, 0.03, 0); k.at(m4.mul(m4.translate(s * 0.28, 0.23, 0.1), m4.rotX(-0.24)), (q) => q.box(0, 0, 0, 0.03, 0.12, 0.95, 0)); }
});
const stump = spec((k) => { k.mat(LOG).turn(0, 0, [[0.23, 0], [0.21, 0.06], [0.2, 0.42], [0.21, 0.5], [0, 0.505]], k.pick(14, 9, 6)); });
const lounger = spec((k) => {
  k.mat(P.slat).box(0, 0.27, -0.2, 0.68, 0.05, 1.3, 0.008); if (k.mid) for (const x of [-0.3, 0.3]) for (const z of [-0.75, 0.4]) k.box(x, 0.13, z, 0.05, 0.26, 0.05, 0); k.mat(CLOTH).box(0, 0.33, -0.2, 0.62, 0.07, 1.26, 0.02); k.at(m4.mul(m4.translate(0, 0.32, 0.43), m4.rotX(-0.62)), (q) => { q.mat(P.slat).box(0, -0.02, 0.36, 0.68, 0.04, 0.74, 0.006); q.mat(CLOTH).box(0, 0.035, 0.36, 0.62, 0.07, 0.72, 0.02); });
});
/** A little house of slats with a gable, open to the front, a sofa in it: 3 × 2.3 m. */
const cabana = spec((k) => {
  const W = 3, D = 2.3, H = 2.15, T = 2.95, b = 0.07; k.mat(SHELL); for (const x of [-W / 2, W / 2]) { for (const z of [-D / 2, D / 2]) k.slab(x, 0, H, z, b, b, 0); k.box(x, H, 0, b, b, D, 0); }
  for (const z of [-D / 2, D / 2]) for (const s of [-1, 1]) k.g.tube([[s * W / 2, H, z], [0, T, z]], 0.04, 4, false);
  const n = k.pick(17, 9, 4), l = Math.hypot(W / 2, T - H), a = Math.atan2(T - H, W / 2); for (const s of [-1, 1]) k.at(m4.mul(m4.translate(s * W / 4, (H + T) / 2 + 0.04, 0), m4.rotZ(-s * a)), (q) => { for (let i = 0; i < n; i++) q.box(-l / 2 + (l * (i + 0.5)) / n, 0, 0, (l / n) * 0.56, 0.03, D + 0.1, 0); });
  const m = k.pick(14, 7, 3); for (let i = 0; i < m; i++) k.box(0, 0.12 + (H * (i + 0.5)) / m, D / 2, W, (H / m) * 0.5, 0.025, 0); k.move(0, 0, 0.35, (q) => sofa.build(q)); if (k.mid) for (const s of [-1, 1]) k.move(s * 1.25, 0, -0.55, (q) => q.mat(LOG).turn(0, 0, [[0.18, 0], [0.17, 0.42], [0, 0.43]], q.pick(12, 7, 5)));
}, [16, 60], 500);
/** Sunshade 3.3 m across. */
const shade = spec((k) => { k.mat(P.charcoal).cyl([0, 0, 0], [0, 2.85, 0], 0.03, 0.03, k.pick(8, 6, 4), false).turn(0, 0, [[0.3, 0], [0.3, 0.05], [0, 0.06]], k.pick(16, 9, 5)); parasol(k, { r: 1.65, y0: 2.28, y1: 2.86, n: 8, cloth: [CANVAS], vent: 0.3 }); }, [18, 60], 700);
const shut = spec((k) => { k.mat(P.charcoal).cyl([0, 0, 0], [0, 2.85, 0], 0.03, 0.03, k.pick(8, 6, 4), false).turn(0, 0, [[0.3, 0], [0.3, 0.05], [0, 0.06]], k.pick(16, 9, 5)); k.mat(CANVAS).turn(0, 0, [[0.04, 1.2], [0.17, 1.5], [0.12, 2.2], [0.03, 2.8]], k.pick(12, 8, 5)); k.mat(P.charcoal).torus([0, 1.8, 0], [0, 1, 0], 0.15, 0.014, 12, 4); }, [18, 60], 400);

const glass = (n: string, color: [number, number, number]): number => defineMaterial(`roofbar.bottle.${n}`, { color, rough: 0.12, coat: 1, noSnow: true }), AMBER = glass('amber', [0.42, 0.2, 0.07]), OLIVE = glass('olive', [0.13, 0.22, 0.1]), PALE = glass('pale', [0.6, 0.68, 0.68]), BOTTLES = [OLIVE, PALE, AMBER, glass('wine', [0.13, 0.05, 0.06]), PALE, AMBER];
/** Bar 4 m long, guests on the -Z side, whoever works there at +0.52 behind it; bottles at the back below a flat roof. */
const bar = spec((k) => {
  k.mat(SHELL).slab(0, 0.05, 1.0, 0.13, 3.8, 0.36, 0.01); k.mat(P.charcoal).slab(0, 0, 0.05, 0.13, 3.7, 0.3, 0); k.mat(P.greyWood).slab(0, 1.0, 1.05, -0.02, 4.0, 0.68, 0.01);
  k.mat(P.charcoal).slab(0, 0, 0.95, 1.5, 3.8, 0.42, 0.01); for (const x of [-1.95, 1.95]) for (const z of [-0.2, 1.68]) k.slab(x, 0, 2.55, z, 0.07, 0.07, 0); k.box(0, 2.6, 0.72, 4.4, 0.12, 2.6, 0.01);
  if (!k.mid) { k.mat(AMBER).box(0, 1.3, 1.6, 3.2, 0.3, 0.1, 0); return; } k.mat(P.slat).box(0, 1.42, 1.62, 3.6, 0.03, 0.24, 0).box(0, 1.86, 1.62, 3.6, 0.03, 0.24, 0);
  const n = k.pick(26, 13, 0); for (const [y, s] of [[0.95, 0], [1.435, 2], [1.875, 4]] as const) for (let i = 0; i < n; i++) { const r = k.pick(0.036, 0.055, 0.05), h = 0.26 + 0.05 * Math.sin(i * 2.7 + s); k.mat(BOTTLES[(i * 5 + s) % 6]!).turn(-1.7 + (3.4 * i) / (n - 1), 1.6, [[r, y], [r, y + h * 0.65], [0.013, y + h * 0.8], [0.013, y + h], [0, y + h]], k.pick(8, 5, 4)); }
  k.mat(P.stainless).box(-0.9, 1.2, 0.18, 0.4, 0.05, 0.06, 0.01); for (let i = 0; i < 4; i++) { k.cyl([-1.05 + i * 0.1, 1.05, 0.18], [-1.05 + i * 0.1, 1.38, 0.18], 0.014, 0.014, 6); } laid(k, 1.051, [[-1.4, -0.15], [-0.4, -0.12], [0.5, -0.16], [1.3, -0.1]]);
}, [16, 60], 400);
/** What glows about a bar in the evening: below its edge, behind the bottles, in the ceiling. */
const barglow = spec((k) => { k.mat(GLOW).box(0, 0.985, -0.09, 3.6, 0.02, 0.03, 0).box(0, 2.1, 1.7, 3.5, 0.02, 0.03, 0).box(0, 1.4, 1.7, 3.5, 0.015, 0.03, 0); for (const x of [-1.3, 0, 1.3]) k.mat(CANDLE).box(x, 2.53, 0.1, 0.12, 0.02, 0.12, 0); }, [30], 400);
const stools = spec((k) => { for (const x of BAR_STOOLS) k.move(x, 0, -SEAT.high - 0.02, stoolOf, Math.PI); });
export const BAR_STOOLS = [-1.5, -0.75, 0, 0.75, 1.5] as const;

const cabinet = (k: Kit, y: number, w: number, h: number, d: number): void => { k.mat(P.plastic).box(0, y + h / 2, 0, w, h, d, 0.02); if (k.mid) { k.mat(P.charcoal).cyl([0, y + h * 0.36, -d / 2], [0, y + h * 0.36, -d / 2 - 0.012], w * 0.36, w * 0.36, 16); k.mat(P.grey).dome([0, y + h * 0.36, -d / 2 - 0.012], [0, 0, -1], w * 0.12, 0.02, 10); k.mat(P.charcoal).box(0, y + h * 0.8, -d / 2 - 0.004, w * 0.5, h * 0.18, 0.01, 0); } };
/** Desk of the DJ, who stands at z = 0.5 and looks to -Z over it, two loudspeakers beside it. */
const dj = spec((k) => {
  k.mat(P.black).slab(0, 0, 1.0, 0.02, 1.9, 0.5, 0.01); k.mat(SHELL).box(0, 0.5, -0.24, 1.86, 0.92, 0.02, 0); k.mat(P.charcoal).slab(0, 1.0, 1.04, 0, 2.0, 0.62, 0.01); for (const x of [-0.58, 0.58]) { k.mat(P.black).box(x, 1.075, 0, 0.42, 0.07, 0.36, 0.01); if (k.mid) k.mat(P.stainless).cyl([x, 1.11, -0.02], [x, 1.125, -0.02], 0.13, 0.13, 20); }
  k.mat(P.black).box(0, 1.08, 0, 0.34, 0.08, 0.38, 0.01); k.mat(KEYS); if (k.near) for (let i = 0; i < 8; i++) k.box(-0.12 + (i % 4) * 0.08, 1.123, -0.08 + Math.floor(i / 4) * 0.12, 0.02, 0.006, 0.05, 0); else if (k.mid) k.box(0, 1.123, 0, 0.24, 0.006, 0.16, 0);
  for (const s of [-1, 1]) k.move(s * 1.75, 0, 0, (q) => { cabinet(q, 0.02, 0.62, 0.62, 0.62); q.mat(P.charcoal).cyl([0, 0.64, 0], [0, 1.25, 0], 0.02, 0.02, 7, false); cabinet(q, 1.25, 0.4, 0.68, 0.38); });
}, [16, 60], 300);
/** Loudspeaker on a post. */
const speaker = spec((k) => { k.mat(P.charcoal).slab(0, 0, 0.03, 0, 0.36, 0.36, 0).cyl([0, 0, 0], [0, 2.35, 0], 0.025, 0.025, 7, false); k.at(m4.mul(m4.translate(0, 2.3, -0.03), m4.rotX(-0.2)), (q) => cabinet(q, 0, 0.28, 0.42, 0.24)); }, [16, 50], 200);
/** Clipped hedge in a white box, 2.2 m. */
const hedge = spec((k) => { k.mat(P.whiteWood).slab(0, 0, 0.5, 0, 2.2, 0.5, 0.012); k.mat(LEAF).slab(0, 0.5, 1.22, 0, 2.08, 0.38, 0); if (k.near) for (let i = 0; i < 12; i++) for (const s of [-1, 1]) k.plant('boxwood', -0.98 + i * 0.178, 0.5, s * 0.16, 0.46, 1, 0.3 * s + i, 0); if (k.mid) for (let i = 0; i < 9; i++) k.plant('boxwood', -0.95 + i * 0.237, 0.86, 0.02, 0.42, 2, i * 1.7, 0.04); }, [14, 60], 500);
/** Tall pot with grasses and leaves. */
const pot = spec((k) => { k.mat(P.charcoal).turn(0, 0, [[0.2, 0], [0.29, 0.58], [0.26, 0.6], [0.25, 0.54], [0, 0.54]], k.pick(18, 10, 6)); if (k.mid) { for (let i = 0; i < k.pick(5, 2, 0); i++) k.plant(i % 2 ? 'accent' : 'grass', 0.12 * Math.cos(i * 1.26), 0.52, 0.12 * Math.sin(i * 1.26), 0.62, 2, i * 0.9, 0.16); k.plant('locust_a', 0, 0.75, 0, 0.95, k.pick(3, 2, 1), 0.4, 0); } else k.mat(LEAF).ball([0, 1.0, 0], [0.4, 0.5, 0.4], 6, 4); }, [14, 60], 400);
/** Post for strings of bulbs, 3 m. */
const mast = spec((k) => { k.mat(P.charcoal).slab(0, 0, 0.05, 0, 0.3, 0.3, 0).cyl([0, 0.04, 0], [0, 3.02, 0], 0.03, 0.024, k.pick(8, 5, 4)); }, [20, 60], 300);
const candle = spec((k) => { k.mat(CANDLE).cyl([0, 0, 0], [0, 0.09, 0], 0.034, 0.03, 8); }, [20], 130);

/** Models by the names in src/world/roof-plans.ts. */
/** The same surfaces for whatever stands under a roof: no snow lies on them. */
const DRY = new Map([P.charcoal, P.greyLight, P.clothRed, P.white, P.orange, P.greyWood, P.slat, P.stainless, P.black, P.plastic, P.grey, SHELL, WICKER, CLOTH].map((m) => { const { id, name, ...def } = materialTable()[m]!; return [id, defineMaterial(`${name}.dry`, { ...def, noSnow: true })]; }));
export const underRoof = (s: PropSpec): PropSpec => ({ ...s, build(k) { s.build(k); const { mat, vertexCount } = k.g; for (let i = 0; i < vertexCount; i++) mat[i] = DRY.get(mat[i]!) ?? mat[i]!; } });
export const ROOF_PROPS = { cafe: cafe(4), cafe2: cafe(2), hi, long, picnic, sofa, low, flames, adiron, stump, lounger, cabana, shade, shut, bar, barglow, stools, dj, speaker, hedge, pot, mast, candle } as const satisfies Record<string, PropSpec>;
export type RoofProp = keyof typeof ROOF_PROPS;

/** Drink in the hand of whoever stands about; origin in the fist, +Y up. */
export const tumbler = spec((k) => { k.mat(P.frost).turn(0, 0, [[0.029, -0.05], [0.034, 0.075]], 10).mat(P.orange).turn(0, 0, [[0.026, -0.045], [0.031, 0.045], [0, 0.046]], 10); if (k.near) k.mat(P.black).tube([[0.012, -0.03, 0], [-0.028, 0.12, 0]] as V3[], 0.003, 4); }, [6], 45);
