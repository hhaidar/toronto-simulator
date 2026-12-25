/**
 * Tree skeletons. Broad-leaved crowns: a trunk and scaffold limbs laid out by species rules, then space colonisation
 * towards attraction points gathered in foliage masses, so branches end where leaves need them and no two limbs cross
 * the same space. Conifers: whorled branches on a straight leader. Radii follow the pipe model.
 */
import { rng, v3, type V3 } from '../../core/geo.ts';

export interface Node {
  p: V3;
  parent: number;
  /** Growth direction. */ d: V3;
  kids: number[];
  /** Radius in metres. */ r: number;
  /** Supported shoot tips (pipe model). */ tips: number;
}
/** A foliage mass: leaves inside share a common centre so light models it as one rounded volume. */
export interface Clump { c: V3; r: number }

export interface Skeleton {
  nodes: Node[];
  clumps: Clump[];
  height: number;
  /** Centre that leaf normals fan out from. */ centre: V3;
  /** Signed depth inside the crown, 0 at the envelope, 1 at the axis. */ depth(p: V3): number;
}

export interface Habit {
  height: number; clear: number; radius: number;
  /** Foliage of young trees: share of the leaf cards of the species and their size. */ cards?: number; leaf?: number;
  /** Crown radius fraction against crown height, [t, fraction] pairs. */ profile: [number, number][];
  /** Trunk radius at breast height. */ trunkR: number;
  /** Height at which the leader dissolves into limbs, as a fraction of the total height. */ leader: number;
  /** Scaffold limbs: count, angle from vertical (bottom, top) in degrees, length as fraction of the crown radius. */
  limbs: number; limbAngle: [number, number]; limbLen: number;
  /** Upward pull on limbs (+) or arching over (-), and how crooked they are. */ lift: number; crook: number;
  /** Foliage masses: count, radius in metres, vertical squash. */ clumps: number; clumpR: [number, number]; flat: number;
  /** Colonisation: pull of the previous direction 0..1, cosine of the sharpest bend per step, vertical pull on twigs. */ inertia: number; straight: number; twigLift: number;
  /** Several stems from the ground (birch). */ stems?: number;
  /** Trunk lean / sweep in metres. */ sweep: number;
}

/** Turn `d` towards `axis` until their dot product is at least `min`. */
function bound(d: V3, axis: V3, min: number): V3 {
  const c = v3.dot(d, axis);
  if (c >= min) return d;
  const side = v3.norm(v3.sub(d, v3.scale(axis, c)));
  return v3.norm(v3.add(v3.scale(axis, min), v3.scale(side, Math.sqrt(1 - min * min))));
}

const DEG = Math.PI / 180, TAU = Math.PI * 2, GOLD = 2.39996323;

export function curve(points: [number, number][], t: number): number {
  if (t <= points[0]![0]) return points[0]![1];
  for (let i = 1; i < points.length; i++) {
    const [a, va] = points[i - 1]!, [b, vb] = points[i]!;
    if (t <= b) { const k = (t - a) / (b - a), s = k * k * (3 - 2 * k); return va + (vb - va) * (0.5 * k + 0.5 * s); }
  }
  return points[points.length - 1]![1];
}

export function growBroadleaf(h: Habit, seed: number): Skeleton {
  const r = rng(seed), nodes: Node[] = [];
  const add = (p: V3, parent: number, d: V3): number => { nodes.push({ p, parent, d, kids: [], r: 0, tips: 0 }); if (parent >= 0) nodes[parent]!.kids.push(nodes.length - 1); return nodes.length - 1; };
  const phase = [r() * TAU, r() * TAU, r() * TAU], base = h.clear * 0.92, top = h.height;
  const sweepA = r() * TAU, axis = (y: number): V3 => { const t = y / top, s = h.sweep * (Math.sin(t * 2.6 + phase[0]!) - Math.sin(phase[0]!)) * 0.6; return [Math.cos(sweepA) * s, y, Math.sin(sweepA) * s]; };
  /** Crown radius at height y in direction a. */
  const env = (y: number, a: number) => { const t = (y - base) / (top - base); return t < 0 || t > 1 ? 0 : h.radius * curve(h.profile, t) * (1 + 0.1 * Math.sin(a + phase[1]!) + 0.07 * Math.sin(2 * a + phase[2]!)); };
  const rel = (p: V3) => { const c = axis(p[1]), dx = p[0] - c[0], dz = p[2] - c[2], q = Math.hypot(dx, dz); return q / Math.max(0.05, env(p[1], Math.atan2(dz, dx))); };

  // --- foliage masses, spread by best-candidate sampling near the crown surface
  const clumps: Clump[] = [];
  for (let i = 0; i < h.clumps; i++) {
    let best: Clump | undefined, bd = -1;
    for (let k = 0; k < 26; k++) {
      const t = 0.04 + 0.92 * r(), y = base + t * (top - base), a = r() * TAU, cr = h.clumpR[0] + (h.clumpR[1] - h.clumpR[0]) * r(), R = env(y, a), q = Math.max(0, R - cr * 0.62) * (i % 5 === 4 ? r() * 0.7 : 0.8 + 0.2 * r()), c = axis(y), p: V3 = [c[0] + Math.cos(a) * q, Math.min(y, top - cr * h.flat * 0.8), c[2] + Math.sin(a) * q];
      if (R < cr * 0.85 && k < 20) continue;
      let d = 1e9; for (const o of clumps) d = Math.min(d, Math.hypot(p[0] - o.c[0], (p[1] - o.c[1]) * 1.25, p[2] - o.c[2]));
      if (d > bd) { bd = d; best = { c: p, r: cr }; }
    }
    clumps.push(best!);
  }
  const attract: V3[] = [];
  for (const c of clumps) {
    const n = Math.round(15 + 26 * c.r * c.r);
    for (let i = 0; i < n; i++) {
      const u = r() * 2 - 1, a = r() * TAU, s = Math.sqrt(1 - u * u), q = Math.cbrt(0.12 + 0.88 * r()) * c.r, p: V3 = [c.c[0] + Math.cos(a) * s * q, c.c[1] + u * q * h.flat, c.c[2] + Math.sin(a) * s * q];
      if (p[1] > base * 0.98 && p[1] < top && rel(p) < 1.06) attract.push(p);
    }
  }

  // --- trunk(s) and scaffold limbs
  const D = 0.26, stems = h.stems ?? 1;
  for (let s = 0; s < stems; s++) {
    const a = sweepA + (s * TAU) / stems + r() * 0.5, lean = stems > 1 ? 0.17 + 0.08 * r() : 0, hs = top * h.leader * (s ? 0.86 + 0.1 * r() : 1), off = stems > 1 ? 0.13 : 0;
    let id = add([Math.cos(a) * off, 0, Math.sin(a) * off], -1, [0, 1, 0]);
    const n = Math.ceil(hs / D), trunk = [id], wob = [r() * TAU, r() * TAU];
    for (let i = 1; i <= n; i++) {
      const y = (i / n) * hs, c = axis(y), w = 0.05 * h.crook * 4, q = off + lean * y * (1 - 0.35 * (y / hs));
      const p: V3 = [c[0] + Math.cos(a) * q + w * Math.sin(y * 1.7 + wob[0]!) * Math.min(1, y / 2), y, c[2] + Math.sin(a) * q + w * Math.sin(y * 1.4 + wob[1]!) * Math.min(1, y / 2)];
      id = add(p, id, v3.norm(v3.sub(p, nodes[id]!.p))); trunk.push(id);
    }
    const m = Math.max(2, Math.round(h.limbs / stems)), a0 = r() * TAU;
    for (let i = 0; i < m; i++) {
      const t = m > 1 ? i / (m - 1) : 0, y = h.clear + (hs - h.clear) * (0.02 + 0.9 * t ** 1.15), from = trunk[Math.min(trunk.length - 2, Math.max(1, Math.round((y / hs) * n)))]!;
      const ang = (h.limbAngle[0] + (h.limbAngle[1] - h.limbAngle[0]) * t + (r() - 0.5) * 14) * DEG, az = a0 + i * GOLD + (r() - 0.5) * 0.5;
      let d: V3 = [Math.sin(ang) * Math.cos(az), Math.cos(ang), Math.sin(ang) * Math.sin(az)], p = nodes[from]!.p, last = from;
      const L = h.limbLen * h.radius * (1 - 0.35 * t) * (0.85 + 0.3 * r()), k = Math.max(2, Math.round(L / D)), tw = r() * TAU;
      for (let j = 0; j < k; j++) {
        const f = j / k, side: V3 = [-Math.sin(az), 0, Math.cos(az)], w = h.crook * Math.sin(j * 1.15 + tw);
        d = v3.norm([d[0] + side[0] * w * 0.3, d[1] + (h.lift > 0 ? h.lift * (1 - 0.5 * f) : h.lift * f) + h.crook * 0.22 * Math.cos(j * 1.7 + tw), d[2] + side[2] * w * 0.3]);
        const q = v3.add(p, v3.scale(d, D));
        if (rel(q) > 0.8 || q[1] > top * 0.93) break;
        p = q; last = add(p, last, d);
      }
    }
  }

  /** Limbs do not turn back towards the trunk: remove most of any inward component. */
  const outward = (d: V3, p: V3, k: number): V3 => {
    const c = axis(p[1]), ox = p[0] - c[0], oz = p[2] - c[2], l = Math.hypot(ox, oz); if (l < 0.35) return d;
    const m = (d[0] * ox + d[2] * oz) / l, w = k * Math.min(1, (l - 0.35) / 0.8);
    return m < 0 ? v3.norm([d[0] - (ox / l) * m * w, d[1], d[2] - (oz / l) * m * w]) : d;
  };

  // --- space colonisation
  const A = attract.length, near = new Int32Array(A).fill(-1), nd = new Float32Array(A).fill(1e9), alive = new Uint8Array(A).fill(1);
  const minY = h.clear * 0.85, KILL = 0.42 ** 2, REACH = 4.5 ** 2, acc = new Map<number, V3>(), stuck = new Set<number>();
  let first = 0;
  for (let it = 0; it < 90 && nodes.length < 3800; it++) {
    const fresh: number[] = []; // x, y, z and index of every node added since the last round
    for (; first < nodes.length; first++) { const p = nodes[first]!.p; if (p[1] >= minY) fresh.push(p[0], p[1], p[2], first); }
    for (let a = 0; a < A; a++) {
      if (!alive[a]) continue;
      const [x, y, z] = attract[a]!; let best = nd[a]!, at = near[a]!;
      for (let k = 0; k < fresh.length; k += 4) { const dx = fresh[k]! - x, dy = fresh[k + 1]! - y, dz = fresh[k + 2]! - z, d = dx * dx + dy * dy + dz * dz; if (d < best) { best = Math.fround(d); at = fresh[k + 3]!; } }
      nd[a] = best; near[a] = at; if (best < KILL) alive[a] = 0;
    }
    acc.clear();
    for (let a = 0; a < A; a++) {
      if (!alive[a] || nd[a]! > REACH) continue;
      const i = near[a]!; if (stuck.has(i)) continue;
      const u = v3.norm(v3.sub(attract[a]!, nodes[i]!.p)), s = acc.get(i);
      if (s) { s[0] += u[0]; s[1] += u[1]; s[2] += u[2]; } else acc.set(i, u);
    }
    if (!acc.size) break;
    for (const [i, s] of acc) {
      const n = nodes[i]!, u = v3.norm(s), w = h.inertia * (n.kids.length ? 0.45 : 1);
      const d = v3.norm([u[0] * (1 - w) + n.d[0] * w + (r() - 0.5) * 0.24, u[1] * (1 - w) + n.d[1] * w + h.twigLift + (r() - 0.5) * 0.2, u[2] * (1 - w) + n.d[2] * w + (r() - 0.5) * 0.24]);
      // a leading shoot bends a little at a time, a new side shoot may leave at up to ~75 degrees
      const g = bound(outward(d, n.p, n.kids.length ? 0.5 : 0.92), n.d, n.kids.length ? 0.26 : h.straight);
      if (n.kids.length > 2 || n.kids.some((k) => v3.dot(nodes[k]!.d, g) > 0.9)) { stuck.add(i); continue; }
      const q = v3.add(n.p, v3.scale(g, D * (0.85 + 0.3 * r())));
      if (rel(q) > 1.12 || q[1] > top + 0.1) { stuck.add(i); continue; }
      add(q, i, g);
    }
  }

  pipe(nodes, h.trunkR, 0.0052);
  const cy = base + (top - base) * 0.42, centre = axis(cy);
  return { nodes, clumps, height: top, centre, depth: (p) => 1 - Math.min(1, Math.max(rel(p), Math.abs(p[1] - (base + top) / 2) / ((top - base) / 2) * 0.96)) };
}

/** Pipe model: cross-section grows with the number of shoots carried; the exponent is solved to hit the trunk size. */
export function pipe(nodes: Node[], trunkR: number, tipR: number): void {
  for (let i = nodes.length - 1; i >= 0; i--) { const n = nodes[i]!; let t = n.kids.length ? 0.1 : 1; for (const k of n.kids) t += nodes[k]!.tips; n.tips = t; }
  const roots = nodes.filter((n) => n.parent < 0), most = Math.max(...roots.map((n) => n.tips)), e = Math.log(trunkR / tipR) / Math.log(most);
  for (const n of nodes) n.r = tipR * n.tips ** e;
}

/** Split a skeleton into chains that follow the thickest child; each starts inside its parent limb. */
export interface Chain { p: V3[]; r: number[]; /** Skeleton node of every point. */ id: number[]; level: number; parent: number; kids: number[] }
export function chains(nodes: Node[]): Chain[] {
  const out: Chain[] = [], todo: { from: number; first: number; level: number; parent: number }[] = [];
  nodes.forEach((n, i) => { if (n.parent < 0) todo.push({ from: -1, first: i, level: 0, parent: -1 }); });
  while (todo.length) {
    const { from, first, level, parent } = todo.pop()!, c: Chain = { p: [], r: [], id: [], level, parent, kids: [] }, me = out.length;
    if (from >= 0) { c.p.push(nodes[from]!.p); c.r.push(Math.min(nodes[from]!.r * 0.9, nodes[first]!.r * 1.7)); c.id.push(from); }
    let i = first;
    for (;;) {
      const n = nodes[i]!, before = c.r.at(-1) ?? 0; c.p.push(n.p); c.r.push(before > 0.02 ? Math.max(n.r, before * 0.84) : n.r); c.id.push(i); // no sudden shoulders at a fork
      if (!n.kids.length) break;
      let best = n.kids[0]!, bs = -1;
      for (const k of n.kids) { const s = nodes[k]!.r * (0.55 + 0.45 * v3.dot(nodes[k]!.d, n.d)); if (s > bs) { bs = s; best = k; } }
      for (const k of n.kids) if (k !== best) todo.push({ from: i, first: k, level: level + 1, parent: me });
      i = best;
    }
    if (parent >= 0) out[parent]!.kids.push(me);
    out.push(c);
  }
  return out;
}
