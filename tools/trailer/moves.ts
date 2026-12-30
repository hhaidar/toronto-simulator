/** How the camera of the trailer moves: smooth lines through points, speeds without a jerk, and looking at something. Metres, radians and shares of a shot from 0 to 1; before 0 and after 1 it goes on as it went. */
export type V3 = readonly [x: number, y: number, z: number];
/** `yaw` counter-clockwise from above, 0 looks along −z; `fov` from the bottom of the picture to its top, degrees; `roll` tips the picture to the left. */
export interface Eye { x: number; y: number; z: number; yaw: number; pitch: number; fov: number; roll?: number }

/** An even speed that gets going within the first `a` of the time and comes to rest within the last `b`. A cut in the middle of a movement needs neither. */
export function ease(s: number, a = 0, b = 0): number {
  const all = 1 - (a + b) / 2, soft = (u: number): number => u ** 3 - u ** 4 / 2;
  if (a > 0 && s < a) return (s <= 0 ? 0 : a * soft(s / a)) / all; if (b > 0 && s > 1 - b) return 1 - (s >= 1 ? 0 : b * soft((1 - s) / b)) / all; return (a / 2 + s - a) / all;
}
export const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
export const mix3 = (a: V3, b: V3, t: number): V3 => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
/** From 0 to 1 between two moments, soft at both. */
export const swell = (from: number, to: number, t: number): number => { const u = Math.max(0, Math.min(1, (t - from) / (to - from))); return u * u * (3 - 2 * u); };

/** One smooth line through all numbers (a natural cubic, evenly spaced); straight on beyond its ends. */
export function curve(...p: readonly number[]): (s: number) => number {
  const n = p.length - 1; if (n < 1) return () => p[0]!; const m = new Array<number>(n + 1).fill(0), c = new Array<number>(n + 1).fill(0), d = new Array<number>(n + 1).fill(0);
  for (let i = 1; i < n; i++) { const k = 4 - c[i - 1]!; c[i] = 1 / k; d[i] = (6 * (p[i + 1]! - 2 * p[i]! + p[i - 1]!) - d[i - 1]!) / k; } for (let i = n - 1; i > 0; i--) m[i] = d[i]! - c[i]! * m[i + 1]!;
  const slope = (i: number, u: number): number => p[i + 1]! - p[i]! - ((3 * (1 - u) ** 2 - 1) * m[i]!) / 6 + ((3 * u * u - 1) * m[i + 1]!) / 6;
  return (s) => { const t = s * n; if (t < 0) return p[0]! + t * slope(0, 0); if (t > n) return p[n]! + (t - n) * slope(n - 1, 1); const i = Math.min(n - 1, Math.floor(t)), u = t - i, v = 1 - u; return v * p[i]! + u * p[i + 1]! + ((v ** 3 - v) * m[i]! + (u ** 3 - u) * m[i + 1]!) / 6; };
}
/** The same through points in space. */
export function line(...p: readonly V3[]): (s: number) => V3 { const [x, y, z] = [0, 1, 2].map((k) => curve(...p.map((q) => q[k]!))) as [(s: number) => number, (s: number) => number, (s: number) => number]; return (s) => [x(s), y(s), z(s)]; }

/** Time that does not go evenly: seconds that have gone by in the city after `t` seconds of the film, where `pace` says how fast it goes (1 = as ever). */
export function clockOf(pace: (t: number) => number): (t: number) => number {
  const FINE = 240, sum: number[] = [0]; return (t) => { const u = Math.max(0, t) * FINE, i = Math.floor(u); for (let k = sum.length; k <= i + 1; k++) sum[k] = sum[k - 1]! + pace((k - 0.5) / FINE) / FINE; return sum[i]! + (sum[i + 1]! - sum[i]!) * (u - i) + (t < 0 ? t * pace(0) : 0); };
}

/** Standing at a point and looking at another. */
export function seeing(from: V3, to: V3, fov: number, roll = 0): Eye { const dx = to[0] - from[0], dy = to[1] - from[1], dz = to[2] - from[2]; return { x: from[0], y: from[1], z: from[2], yaw: Math.atan2(-dx, -dz), pitch: Math.atan2(dy, Math.hypot(dx, dz)), fov, roll }; }
export const facing = (from: V3, yaw: number, pitch: number, fov: number, roll = 0): Eye => ({ x: from[0], y: from[1], z: from[2], yaw, pitch, fov, roll });
/** A point on a circle round another: `deg` clockwise from the north of the map. */
export const round = (x: number, z: number, r: number, y: number, deg: number): V3 => { const t = (deg * Math.PI) / 180; return [x + Math.sin(t) * r, y, z - Math.cos(t) * r]; };
/** What lies `ahead`, `right` and `up` of something that stands or drives in a direction. */
export const beside = (o: { x: number; y: number; z: number; yaw: number }, ahead: number, right: number, up: number): V3 => { const s = Math.sin(o.yaw), c = Math.cos(o.yaw); return [o.x - s * ahead + c * right, o.y + up, o.z - c * ahead - s * right]; };
/** The hand that holds the camera: slow and slight, in metres or radians. */
export const hand = (t: number, seed: number, size: number): number => size * (0.6 * Math.sin(t * 2.1 + seed) + 0.3 * Math.sin(t * 3.7 + seed * 2.3) + 0.1 * Math.sin(t * 7.3 + seed * 5.1));
