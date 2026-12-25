/**
 * Boston ivy for old walls, in pieces that look towards -z and are turned in the plane of the wall by whoever places them (src/world/ivy.ts):
 * a dense patch, a loose one for the edge, a shoot that runs ahead, and the woody stems at the foot. Origin in the middle, growing towards +y.
 */
import { STUFF, unit, type Green, type Rgb, type V } from './kit.ts';

const GOLD = 2.39996, wood: Rgb = [0.3, 0.24, 0.19];
/** Leaves of one wall differ, in October most of all: deep red, rust, some still green, a few gone yellow. */
const hue = (g: Green, s: number): Rgb => { const k = g.rnd(), c: Rgb = s === 0 ? [0.36, 0.5, 0.18] : s === 1 ? (k < 0.8 ? [0.175, 0.315, 0.11] : [0.24, 0.39, 0.13]) : k < 0.46 ? [0.37, 0.07, 0.055] : k < 0.76 ? [0.47, 0.205, 0.085] : k < 0.93 ? [0.27, 0.32, 0.12] : [0.55, 0.41, 0.15], l = 1 + g.rnd(-0.2, 0.16); return [c[0] * l, c[1] * l, c[2] * l]; };
const leaf = (g: Green, s: number, x: number, y: number, z: number, long: number, k: number, light = 1): void => { const c = hue(g, s), d = unit([g.rnd(-0.55, 0.55), -1, -g.rnd(0.1, 0.55)]); g.leaf([x, y + long * 0.4, z], d, [0, 0.35, -1], long, long * 0.54 * k, { shape: g.detail === 0 ? 'lobed' : 'heart', segs: 5, bend: -0.35, col: c, tip: [c[0] * 1.12, c[1] * 1.12, c[2] * 1.12], ao: [0.5 * light, light], sway: [0.05, 0.25] }); };
const vine = (g: Green, path: V[], r: number): void => g.stem(path, [r, r * 0.6], wood, { ao: [0.75, 1], sway: [0, 0] });

/** Closed cover, 75 cm wide; in autumn a third of it has already come down. */
export const ivy = (g: Green, s: number): void => {
  for (let i = 0; i < (g.detail === 2 ? 0 : 5); i++) { const x = g.rnd(-0.3, 0.3); vine(g, [[x, -0.36, -0.012], [x + g.rnd(-0.08, 0.08), 0, -0.014], [x + g.rnd(-0.16, 0.16), 0.36, -0.012]], 0.0035); } if (s === 3) return;
  const m = g.few(s === 2 ? 82 : 116, 11); for (let i = 0; i < m.n; i++) { const t = (i + 0.5) / m.n, a = i * GOLD, r = 0.37 * Math.sqrt(t); leaf(g, s, Math.sin(a) * r, Math.cos(a) * r, -g.rnd(0.025, 0.085) * (1 - 0.4 * t), 0.092 * m.k * g.rnd(0.65, 1.2), 1); }
};
/** The edge: single leaves on thin stems, most of the wall shows. */
export const ivyLoose = (g: Green, s: number): void => {
  const tips: V[][] = []; for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.283 + g.rnd(-0.4, 0.4), long = g.rnd(0.26, 0.42), x = g.rnd(-0.05, 0.05), path: V[] = [[x, -0.1, -0.01], [x + Math.sin(a) * long * 0.5 + g.rnd(-0.03, 0.03), Math.cos(a) * long * 0.45, -0.012], [x + Math.sin(a) * long, Math.cos(a) * long, -0.01]]; tips.push(path); if (g.detail < 2) vine(g, path, 0.0026); } if (s === 3) return;
  const m = g.few(s === 2 ? 22 : 33, 5); for (let i = 0; i < m.n; i++) { const p = tips[i % 6]!, t = 0.15 + 0.85 * g.rnd(), q = t < 0.5 ? 0 : 1, f = t < 0.5 ? t * 2 : t * 2 - 1, A = p[q]!, B = p[q + 1]!; leaf(g, s, A[0] + (B[0] - A[0]) * f + g.rnd(-0.05, 0.05), A[1] + (B[1] - A[1]) * f + g.rnd(-0.05, 0.05), -g.rnd(0.014, 0.04), 0.078 * Math.min(m.k, 2) * g.rnd(0.6, 1.15), 1); }
};
/** One long shoot that feels its way up the mortar, leaves left and right, smaller towards the tip. */
export const ivyShoot = (g: Green, s: number): void => {
  const w = [0, 0.02, -0.025, 0.015, 0.03], at = (t: number): V => { const f = Math.min(3.999, t * 4), i = Math.floor(f), k = f - i; return [w[i]! + (w[i + 1]! - w[i]!) * k, -0.08 + 0.86 * t, -0.01]; }; vine(g, g.detail === 2 ? [at(0), at(1)] : [at(0), at(0.25), at(0.5), at(0.75), at(1)], 0.0028); if (g.detail < 2) vine(g, [at(0.42), [0.08, 0.42, -0.012], [0.13, 0.56, -0.01]], 0.002); if (s === 3) return;
  const m = g.few(s === 2 ? 11 : 17, 4); for (let i = 0; i < m.n; i++) { const t = (i + 0.5) / m.n, p = at(t), side = i & 1 ? 1 : -1, small = 1 - 0.62 * t; leaf(g, s, p[0] + side * 0.034 * small, p[1], -0.022, 0.08 * small * Math.min(m.k, 1.8) * g.rnd(0.8, 1.15), 1); } if (g.detail < 2) for (let i = 0; i < 4; i++) leaf(g, s, 0.08 + 0.017 * i + (i & 1 ? 0.02 : -0.02), 0.42 + 0.045 * i, -0.02, 0.05 - 0.007 * i, 1);
};
/** Old stems at the foot, thick as a thumb, wound around each other. A piece is as long as one step of growth (30 cm) and fits the next one. */
export const ivyWood = (g: Green, _s: number): void => {
  const n = g.detail === 2 ? 1 : 3; for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * 0.021, ph = i * 2.4 + 0.6, at = (t: number): V => [x + 0.006 * Math.sin(t * 6.283 + ph), -0.165 + 0.33 * t, -0.015 - 0.004 * Math.cos(t * 6.283 + ph)]; g.stem(g.detail ? [at(0), at(0.5), at(1)] : [0, 0.25, 0.5, 0.75, 1].map(at), [0.0135 - 0.0025 * i, 0.0125 - 0.0025 * i], [0.27, 0.215, 0.17], { sides: 6, ao: [0.8, 0.9], sway: [0, 0] }); }
};
