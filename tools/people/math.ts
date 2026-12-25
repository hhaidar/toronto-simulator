/** Small vector / quaternion helpers for the people pipeline. Quaternions are [x, y, z, w]. */
export type V3 = [number, number, number];
export type Q4 = [number, number, number, number];

export const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const mul = (a: V3, s: number): V3 => [a[0] * s, a[1] * s, a[2] * s];
export const mad = (a: V3, b: V3, s: number): V3 => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s];
export const dot = (a: V3, b: V3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const len = (a: V3): number => Math.hypot(a[0], a[1], a[2]);
export const dist = (a: V3, b: V3): number => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
export const norm = (a: V3): V3 => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
export const lerp3 = (a: V3, b: V3, t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export const clamp = (v: number, lo: number, hi: number): number => (v < lo ? lo : v > hi ? hi : v);
export const smooth = (t: number): number => { const x = clamp(t, 0, 1); return x * x * (3 - 2 * x); };

export const qid = (): Q4 => [0, 0, 0, 1];
export const qmul = (a: Q4, b: Q4): Q4 => [
  a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
  a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
  a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
  a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2],
];
export const qinv = (q: Q4): Q4 => [-q[0], -q[1], -q[2], q[3]];
export const qnorm = (q: Q4): Q4 => { const l = Math.hypot(q[0], q[1], q[2], q[3]) || 1; return [q[0] / l, q[1] / l, q[2] / l, q[3] / l]; };
export const qrot = (q: Q4, v: V3): V3 => {
  const tx = 2 * (q[1] * v[2] - q[2] * v[1]), ty = 2 * (q[2] * v[0] - q[0] * v[2]), tz = 2 * (q[0] * v[1] - q[1] * v[0]);
  return [
    v[0] + q[3] * tx + q[1] * tz - q[2] * ty,
    v[1] + q[3] * ty + q[2] * tx - q[0] * tz,
    v[2] + q[3] * tz + q[0] * ty - q[1] * tx,
  ];
};
export const qaxis = (axis: V3, angle: number): Q4 => { const a = norm(axis), s = Math.sin(angle / 2); return [a[0] * s, a[1] * s, a[2] * s, Math.cos(angle / 2)]; };
export const qdot = (a: Q4, b: Q4): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];
/** Angle between two orientations, radians. */
export const qangle = (a: Q4, b: Q4): number => 2 * Math.acos(clamp(Math.abs(qdot(a, b)), 0, 1));
export function slerp(a: Q4, b: Q4, t: number): Q4 {
  let d = qdot(a, b);
  const s = d < 0 ? -1 : 1; d *= s;
  let wa = 1 - t, wb = t;
  if (d < 0.9995) { const th = Math.acos(d), si = Math.sin(th); wa = Math.sin((1 - t) * th) / si; wb = Math.sin(t * th) / si; }
  return qnorm([a[0] * wa + b[0] * wb * s, a[1] * wa + b[1] * wb * s, a[2] * wa + b[2] * wb * s, a[3] * wa + b[3] * wb * s]);
}
/** Shortest rotation taking unit vector a to unit vector b. */
export function qbetween(a: V3, b: V3): Q4 {
  const d = dot(a, b);
  if (d < -0.999999) { const ax = Math.abs(a[0]) < 0.9 ? cross(a, [1, 0, 0]) : cross(a, [0, 1, 0]); return qaxis(ax, Math.PI); }
  const c = cross(a, b);
  return qnorm([c[0], c[1], c[2], 1 + d]);
}
/** Normalised weighted average of nearby orientations. */
export function qmean(qs: Q4[], ws?: number[]): Q4 {
  const r = qs[0]!; const o: Q4 = [0, 0, 0, 0];
  qs.forEach((q, i) => { const s = (qdot(q, r) < 0 ? -1 : 1) * (ws ? ws[i]! : 1); for (let k = 0; k < 4; k++) o[k]! += q[k]! * s; });
  return qnorm(o);
}
/** Rotation vector (axis × angle) of a quaternion, and back. */
export const qlog = (q: Q4): V3 => { const s = q[3] < 0 ? -1 : 1, v: V3 = [q[0] * s, q[1] * s, q[2] * s], l = len(v); if (l < 1e-9) return [2 * v[0], 2 * v[1], 2 * v[2]]; return mul(v, (2 * Math.atan2(l, q[3] * s)) / l); };
export const qexp = (v: V3): Q4 => { const a = len(v); return a < 1e-9 ? qnorm([v[0] / 2, v[1] / 2, v[2] / 2, 1]) : qaxis(v, a); };

/** Rotation matrix rows from a quaternion: [r00 r01 r02 r10 r11 r12 r20 r21 r22]. */
export function qmat(q: Q4): number[] {
  const [x, y, z, w] = q;
  return [1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w), 2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w), 2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)];
}
