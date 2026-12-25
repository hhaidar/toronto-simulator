/** Measurements taken from an avatar's mesh. */
import type { RawAvatar } from './fbx.ts';
import type { Sole } from './motion.ts';
import type { V3 } from './math.ts';

/**
 * Ground contact points of both shoes in the bind pose: the outline of everything near the ground, plus heel, ball (under the toe
 * joint) and toe tip on the centre line. Each point knows how much it follows the toe segment.
 */
export function solesOf(a: RawAvatar, scale: number): { L: Sole; R: Sole } {
  const one = (s: 'L' | 'R'): Sole => {
    const foot = a.bones.indexOf(`${s}_Foot`), toe = a.bones.indexOf(`${s}_Toe0`), low: { p: V3; toe: number }[] = [];
    for (let v = 0; v < a.vertexCount; v++) {
      let w = 0, t = 0; for (let k = 0; k < 4; k++) { const j = a.joints[v * 4 + k], q = a.weights[v * 4 + k]!; if (j === foot || j === toe) w += q; if (j === toe) t += q; }
      if (w > 0.5 && a.positions[v * 3 + 1]! < 0.035) low.push({ p: [a.positions[v * 3]!, a.positions[v * 3 + 1]!, a.positions[v * 3 + 2]!], toe: t / w });
    }
    const flat = low.filter((q) => q.p[1] < 0.012).map((q) => q.p), T = a.bindPos[toe]!, zMax = Math.max(...flat.map((p) => p[2])), zMin = Math.min(...flat.map((p) => p[2]));
    const mid = (sel: V3[]) => (Math.min(...sel.map((p) => p[0])) + Math.max(...sel.map((p) => p[0]))) / 2;
    const heel: V3 = [mid(flat.filter((p) => p[2] > zMax - 0.03)), 0, zMax], tip: V3 = [mid(flat.filter((p) => p[2] < zMin + 0.03)), 0, zMin];
    const near = flat.filter((p) => Math.abs(p[2] - T[2]) < 0.025), ball: V3 = [near.length > 1 ? mid(near) : T[0], 0, T[2]];
    // points that can become the lowest one when the shoe tips over: extreme in some downward direction
    const keep = new Map<number, { p: V3; toe: number }>(), c = ball;
    for (let tilt = 0; tilt <= 8; tilt++) for (let az = 0; az < 24; az++) {
      const t = tilt * 0.13, h = (az / 24) * Math.PI * 2, d = [Math.sin(t) * Math.cos(h), -Math.cos(t), Math.sin(t) * Math.sin(h)]; let best = -Infinity, bi = 0;
      low.forEach((q, i) => { const e = (q.p[0] - c[0]) * d[0]! + q.p[1] * d[1]! + (q.p[2] - c[2]) * d[2]!; if (e > best) { best = e; bi = i; } });
      keep.set(bi, low[bi]!);
    }
    const S = (p: V3): V3 => [p[0] * scale, p[1] * scale, p[2] * scale];
    return { heel: S(heel), ball: S(ball), tip: S(tip), pts: [...keep.values()].map((q) => ({ p: S(q.p), toe: q.toe })) };
  };
  return { L: one('L'), R: one('R') };
}
