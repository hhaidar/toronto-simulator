/**
 * Ways along which something runs at the fair: coaster cars, logs, chairs of the cable car, a little train, bumper cars. A way is a line through points; what runs on it is as fast as the hills let it be.
 * `where` says where somebody is so many seconds after the start. The cars themselves are instances that src/world/fair.ts moves; the models draw track and posts from the same points.
 */
import type { V3 } from '../../core/geo.ts';

/** x, y, z, turned by (0 looks to -z), nose up. */ export type Pose = [x: number, y: number, z: number, yaw: number, pitch: number];
export interface Way { /** The line, evenly spaced, closed. */ line: V3[]; /** Metres between two of its points. */ step: number; long: number; /** Seconds for a whole round. */ time: number; /** Metres along the line at every tenth of a second. */ at: Float32Array; /** Chairs that hang from a cable do not tip. */ level: boolean }
const G = 9.81, TICK = 0.1;

/** Closed line through points, smooth, one point every `step` metres. */
export function through(points: readonly V3[], step: number): V3[] {
  const n = points.length, fine: V3[] = []; for (let i = 0; i < n; i++) { const [a, b, c, d] = [points[(i + n - 1) % n]!, points[i]!, points[(i + 1) % n]!, points[(i + 2) % n]!]; const far = (p: V3, q: V3): number => Math.max(1e-3, Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) ** 0.5), t1 = far(a, b), t2 = t1 + far(b, c), t3 = t2 + far(c, d); // centripetal: no loops at close points
    for (let k = 0; k < 24; k++) { const t = t1 + ((t2 - t1) * k) / 24, mix = (p: V3, q: V3, s: number, e: number): V3 => { const f = (t - s) / (e - s); return [p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f, p[2] + (q[2] - p[2]) * f]; }, A = mix(a, b, 0, t1), B = mix(b, c, t1, t2), C = mix(c, d, t2, t3); fine.push(mix(mix(A, B, 0, t2), mix(B, C, t1, t3), t1, t2)); } }
  let L = 0; const len = [0]; for (let i = 0; i < fine.length; i++) { const p = fine[i]!, q = fine[(i + 1) % fine.length]!; L += Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]); len.push(L); }
  const m = Math.max(8, Math.round(L / step)), out: V3[] = []; let j = 0; for (let i = 0; i < m; i++) { const s = (i / m) * L; while (len[j + 1]! < s) j++; const f = (s - len[j]!) / Math.max(1e-6, len[j + 1]! - len[j]!), p = fine[j]!, q = fine[(j + 1) % fine.length]!; out.push([p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f, p[2] + (q[2] - p[2]) * f]); } return out;
}
/** `pace`: metres a second at the place `s` (0 to 1 of the line) where a chain or brakes hold the car, or 0 where it rolls freely. Without it everything runs at one speed. */
export function way(points: readonly V3[], step: number, pace: number | ((s: number, p: V3) => number), level = false): Way {
  const line = through(points, step), n = line.length; let long = 0; for (let i = 0; i < n; i++) { const p = line[i]!, q = line[(i + 1) % n]!; long += Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]); } const d = long / n, V = new Float32Array(n);
  let v = typeof pace === 'number' ? pace : 1.5; for (let r = 0; r < 2; r++) for (let i = 0; i < n; i++) { const held = typeof pace === 'number' ? pace : pace(i / n, line[i]!), fall = line[(i + n - 1) % n]![1] - line[i]![1]; if (held > 0) v += Math.max(-0.9 * d, Math.min(0.5 * d, held - v)); else v = Math.sqrt(Math.max(2.2, v * v + 2 * G * fall - 0.16 * d * (1 + 0.03 * v * v))); V[i] = v; }
  let time = 0; for (let i = 0; i < n; i++) time += (2 * d) / (V[i]! + V[(i + 1) % n]!); const m = Math.ceil(time / TICK), at = new Float32Array(m + 1); let t = 0, k = 1; for (let i = 0; i < n; i++) { const dt = (2 * d) / (V[i]! + V[(i + 1) % n]!); while (k <= m && (k * time) / m <= t + dt + 1e-9) { at[k] = (i + ((k * time) / m - t) / dt) * d; k++; } t += dt; } at[m] = long; return { line, step: d, long, time, at, level };
}
/** Where one is `t` seconds after the start of the line; `back` metres behind that, for the cars of a train. */
export function where(w: Way, t: number, out: Pose, back = 0): Pose {
  const u = (((t / w.time) % 1) + 1) % 1, f = u * (w.at.length - 1), i = Math.min(w.at.length - 2, Math.floor(f)); return along(w, w.at[i]! + (w.at[i + 1]! - w.at[i]!) * (f - i) - back, out);
}
export function along(w: Way, s: number, out: Pose): Pose {
  const n = w.line.length, f = ((((s / w.step) % n) + n) % n), i = Math.floor(f) % n, k = f - Math.floor(f), a = w.line[(i + n - 1) % n]!, b = w.line[i]!, c = w.line[(i + 1) % n]!, d = w.line[(i + 2) % n]!; for (let q = 0; q < 3; q++) out[q] = b[q]! + (c[q]! - b[q]!) * k;
  const dx = (c[0] - a[0]) * (1 - k) + (d[0] - b[0]) * k, dy = (c[1] - a[1]) * (1 - k) + (d[1] - b[1]) * k, dz = (c[2] - a[2]) * (1 - k) + (d[2] - b[2]) * k; out[3] = Math.atan2(-dx, -dz); out[4] = w.level ? 0 : Math.atan2(dy, Math.hypot(dx, dz)); return out;
}

/** Track of the wild mouse, 34 by 14 m: station in front, a chain at the back up to 11 m, hairpins to and fro at the top, then three drops. */
function mouse(): V3[] {
  const o: V3[] = [[9, 1.3, -6], [2, 1.2, -6], [-6, 1.2, -6], [-13, 1.2, -6], [-16.3, 1.2, -3.4], [-16.8, 1.2, 0.5], [-16.0, 1.25, 4.2], [-12.6, 1.6, 6], [-8, 3.4, 6], [0, 6.7, 6], [8, 10.0, 6], [11.2, 11.0, 6]]; let y = 11.0, x = 14.8, up = false;
  for (let i = 0; i < 7; i++) { const z0 = up ? -3.0 : 3.0, z1 = -z0; if (!i) o.push([13.9, y, 5.2], [x, y, 3.2]); else o.push([x, y, z0]); o.push([x, y - 0.06, z1]); if (i < 6) { const e = z1 + Math.sign(z1) * 1.25; o.push([x - 0.8, y - 0.1, e], [x - 2.6, y - 0.14, e]); } y -= 0.2; x -= 3.4; up = !up; }
  x += 3.4; o.push([x - 0.7, y, -4.4], [x - 2.9, y - 0.05, -4.6], [x - 4.9, y - 0.1, -3.4], [x - 5.2, y - 0.2, -1.8], [x - 4.2, y - 0.4, -0.5], [-8.6, 7.7, 0], [-4, 3.6, 0], [-1, 2.9, 0], [2.4, 4.6, 0], [4.4, 5.0, 0], [7.4, 2.7, 0], [10, 1.9, 0], [13, 2.6, -0.4], [15.6, 2.7, -2.0], [15.2, 2.3, -4.8], [12.6, 1.8, -6]); return o;
}
export const MOUSE = way(mouse(), 0.5, (_, p) => (p[2] > 5.4 && p[0] > -13.5 && p[0] < 11.6 ? 2.3 : p[2] < -5.2 && p[1] < 1.9 ? (p[0] > -8 && p[0] < 4 ? 0.9 : 1.9) : p[1] > 9.4 && p[0] > -8 ? 3.6 : p[1] < 1.35 && p[0] < -12 ? 1.6 : 0));
/** Family coaster with a dragon for a train, 38 by 17 m: up at the back, down through a helix and over two humps. */
export const DRAGON = way([[7, 1.35, -7], [0, 1.3, -7], [-8, 1.3, -7], [-14, 1.4, -5.8], [-17.2, 1.6, -1], [-16.2, 2.0, 4.6], [-11.6, 3.0, 7], [-4, 5.4, 7], [4, 7.8, 7], [10, 8.5, 7], [14.6, 8.4, 6.3], [16.8, 8.0, 4.4], [14.8, 7.3, 2.8], [10, 5.6, 2.9], [5.6, 4.9, 3], [1.6, 5.7, 3], [-2.6, 6.3, 3], [-7, 6.1, 3], [-10, 5.5, 0], [-7, 4.9, -3], [-4, 4.3, 0], [-7, 3.6, 3], [-10, 3.0, 0], [-7, 2.4, -3], [-2, 1.9, -3], [3, 3.3, -3], [7.4, 2.1, -3], [12, 1.8, -3], [14.6, 1.8, -4.2], [14.4, 1.7, -6.2], [12, 1.5, -7]] as V3[], 0.6, (_, p) => (p[2] > 6.6 && p[0] > -13 && p[0] < 11 ? 2.4 : p[2] < -6.4 && p[1] < 1.6 ? 1.2 : p[1] < 2.2 && p[0] < -13 ? 1.8 : 0));
/** Water chute, 44 by 15 m: two hills and two splashes, 11 m the higher one. */
export const FLUME = way([[10, 1.3, -6], [2, 1.25, -6], [-8, 1.25, -6], [-16, 1.25, -6], [-20.4, 1.25, -3.8], [-20.8, 1.3, 0.4], [-18.6, 1.4, 3.6], [-15, 2.2, 4], [-8, 5.4, 4], [-5.2, 6.1, 4], [-3.4, 5.6, 4], [2.4, 1.8, 4], [5, 1.35, 4], [9, 1.3, 4], [11.6, 1.3, 2.8], [11.6, 1.3, 0.6], [9, 1.35, -0.6], [5, 1.8, -0.6], [-3, 6.2, -0.6], [-11, 10.6, -0.6], [-14.2, 11.1, -0.2], [-15.6, 11.1, 1.0], [-14.8, 11.0, 6.0], [-12.6, 11.0, 7.0], [-9.6, 11.0, 7.1], [0, 11.0, 7.1], [4, 10.9, 7.1], [6, 10.2, 7.1], [15, 1.9, 7.1], [17, 1.35, 7.1], [19.6, 1.3, 6.4], [21, 1.3, 3], [20.8, 1.3, -2.4], [18.6, 1.3, -5.4], [15, 1.3, -6]] as V3[], 0.6, (s, p) => { const climb = (p[2] < 4.3 && p[2] > 3.6 && p[0] < -5.2 && p[1] > 1.45) || (p[2] < -0.4 && p[2] > -0.8 && p[1] > 1.4 && p[0] < 6); return climb ? 1.7 : p[1] > 2 && p[1] < 10.7 ? 0 : s >= 0 && p[2] < -5.6 ? 0.8 : 1.9; });
/** Little train round a lawn of plastic flowers, 15 by 9 m; small coaster for children, 17 by 9 m. */
export const TRAIN = way([[-4, 0.3, -4], [-6.6, 0.3, -2.8], [-7.2, 0.3, 0], [-6.4, 0.3, 2.9], [-3.6, 0.3, 4], [0, 0.3, 3.0], [3.6, 0.3, 4], [6.4, 0.3, 2.9], [7.2, 0.3, 0], [6.6, 0.3, -2.8], [4, 0.3, -4], [0, 0.3, -4]] as V3[], 0.4, 1.3);
export const WORM = way([[3, 0.75, -4], [-3, 0.75, -4], [-6.6, 0.8, -3], [-8, 1.0, 0], [-6.6, 1.6, 3], [-3, 2.4, 4], [2, 2.9, 4], [5.6, 2.7, 3.8], [6.9, 2.3, 2.4], [5.6, 1.7, 1.1], [2, 1.5, 1], [-1.5, 1.9, 1], [-4, 1.5, 0.9], [-5.2, 1.35, -0.2], [-4, 1.3, -1.3], [-1, 1.7, -1.5], [2.5, 1.2, -1.5], [5.8, 1.1, -1.6], [7.2, 0.95, -2.8], [5.8, 0.8, -4]] as V3[], 0.4, (_, p) => (p[0] < -6 || (p[2] > 2.6 && p[0] < 2) ? 1.8 : p[1] < 0.8 ? 1.0 : 0));
/** Three waves down to the ground, for those who slide on a mat: x is across, the way runs along x from the top at the left. Height of the slide at x. */
export const SLIDE = { from: -11.5, to: 13.5, top: 8.6 } as const;
export function slope(x: number): number { const u = Math.max(0, Math.min(1, (x - SLIDE.from) / (SLIDE.to - 2.5 - SLIDE.from))); return SLIDE.top * (1 - u) + 0.62 * Math.sin(u * Math.PI * 6) * (u < 1 ? 1 : 0) * Math.min(1, 6 * u) * Math.min(1, 6 * (1 - u)) + 0.28; }
