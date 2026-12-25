/**
 * Keeps layers of clothing apart. The avatars wear a jacket over trousers with a few millimetres between them; simplifying either
 * one, or bending the hips, lets the lower layer poke through. Covered parts are therefore sunk until a gap remains.
 */
import { basis, directions, rasterise } from './raster.ts';
import { coincident } from './rig.ts';
import { type Mesh, skinPoints } from './skin.ts';
import type { V3 } from './math.ts';

/**
 * New positions in which every movable vertex lying less than `gap` metres under an outer layer is sunk to that depth, but never
 * past a third of its limb. A lining closer than `lining` metres does not count as the other side of the limb.
 */
export function tuck(m: Pick<Mesh, 'positions' | 'indices'>, cover: number[], movable: (v: number) => boolean, gap: number, lining: number): Float32Array {
  const P = m.positions.slice(), spots = coincident(m.positions), spot = new Int32Array(P.length / 3); spots.forEach((g, i) => g.forEach((v) => (spot[v] = i)));
  // outward direction per spot, from the faces around it
  const dir = new Float64Array(spots.length * 3), used = new Uint8Array(spots.length);
  const corner = (t: number, k: number) => m.indices[t * 3 + k]!, at = (v: number): V3 => [P[v * 3]!, P[v * 3 + 1]!, P[v * 3 + 2]!];
  const face = (t: number) => { const a = at(corner(t, 0)), b = at(corner(t, 1)), c = at(corner(t, 2)), u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]] as V3, w = [c[0] - a[0], c[1] - a[1], c[2] - a[2]] as V3; return { a, u, w, n: [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]] as V3 }; };
  for (const t of cover) { const { n } = face(t); for (let k = 0; k < 3; k++) { const s = spot[corner(t, k)]!; used[s] = 1; for (let i = 0; i < 3; i++) dir[s * 3 + i]! += n[i]!; } }
  const moved = new Float64Array(spots.length), CELL = 0.06, room = new Float64Array(spots.length).fill(-1);
  // several rounds, because sinking a collar brings it close to the neck below
  for (let round = 0; round < 4; round++) {
    const grid = new Map<number, number[]>(), key = (x: number, y: number, z: number) => (x + 64) * 65536 + (y + 64) * 256 + z + 64, cell = (v: number) => Math.floor(v / CELL);
    const faces = cover.map(face);
    faces.forEach((f, i) => {
      const p = [f.a, [f.a[0] + f.u[0], f.a[1] + f.u[1], f.a[2] + f.u[2]], [f.a[0] + f.w[0], f.a[1] + f.w[1], f.a[2] + f.w[2]]] as V3[], lo = [0, 1, 2].map((k) => cell(Math.min(...p.map((q) => q[k]!)))), hi = [0, 1, 2].map((k) => cell(Math.max(...p.map((q) => q[k]!))));
      for (let x = lo[0]!; x <= hi[0]!; x++) for (let y = lo[1]!; y <= hi[1]!; y++) for (let z = lo[2]!; z <= hi[2]!; z++) { const k = key(x, y, z), g = grid.get(k); if (g) g.push(i); else grid.set(k, [i]); }
    });
    /** Distance from o along d to the nearest face that looks the same way as d and lies further than `from`, or `far`. */
    const ray = (o: V3, d: V3, far: number, from = 4e-4): number => {
      const tried = new Set<number>(); let near = far;
      for (let h = 0; ; h = Math.min(far, h + CELL / 2)) {
        for (const i of grid.get(key(cell(o[0] + d[0] * h), cell(o[1] + d[1] * h), cell(o[2] + d[2] * h))) ?? []) {
          if (tried.has(i)) continue; tried.add(i);
          const { a, u, w, n } = faces[i]!, den = n[0] * d[0] + n[1] * d[1] + n[2] * d[2], ln = Math.hypot(...n); if (den < 0.35 * ln) continue;
          const q: V3 = [o[0] - a[0], o[1] - a[1], o[2] - a[2]], x = -(n[0] * q[0] + n[1] * q[1] + n[2] * q[2]) / den; if (x < from || x >= near) continue;
          const p: V3 = [q[0] + d[0] * x, q[1] + d[1] * x, q[2] + d[2] * x], uu = u[0] * u[0] + u[1] * u[1] + u[2] * u[2], uw = u[0] * w[0] + u[1] * w[1] + u[2] * w[2], ww = w[0] * w[0] + w[1] * w[1] + w[2] * w[2], pu = p[0] * u[0] + p[1] * u[1] + p[2] * u[2], pw = p[0] * w[0] + p[1] * w[1] + p[2] * w[2], D = uu * ww - uw * uw;
          const b = (ww * pu - uw * pw) / D, c = (uu * pw - uw * pu) / D; if (b < -0.02 || c < -0.02 || b + c > 1.02) continue;
          near = x;
        }
        if (h >= far || h >= near) return near;
      }
    };
    const push = new Float64Array(spots.length); let any = false;
    spots.forEach((g, s) => {
      if (!used[s] || !g.every(movable)) return;
      const l = Math.hypot(dir[s * 3]!, dir[s * 3 + 1]!, dir[s * 3 + 2]!); if (l < 1e-12) return;
      const d: V3 = [dir[s * 3]! / l, dir[s * 3 + 1]! / l, dir[s * 3 + 2]! / l], o = at(g[0]!), near = ray(o, d, gap); if (near >= gap) return;
      if (room[s]! < 0) room[s] = Math.min(1.6 * gap, ray(o, [-d[0], -d[1], -d[2]], 0.15, Math.max(4e-4, lining)) / 3);
      const need = Math.min(gap - near, room[s]! - moved[s]!); if (need > 2e-4) { push[s] = need; any = true; }
    });
    if (!any) break;
    spots.forEach((g, s) => { if (!push[s]) return; const l = Math.hypot(dir[s * 3]!, dir[s * 3 + 1]!, dir[s * 3 + 2]!); moved[s]! += push[s]!; for (const v of g) for (let k = 0; k < 3; k++) P[v * 3 + k]! -= (dir[s * 3 + k]! / l) * push[s]!; });
  }
  return P;
}

/** Triangles worth keeping: seen well enough themselves, or touching one that is, so that no slit opens at the rim of a belt. */
export function keepShown(m: Pick<Mesh, 'positions' | 'indices'>, tris: number[], shown: (t: number) => boolean): number[] {
  const spot = new Int32Array(m.positions.length / 3); coincident(m.positions).forEach((g, i) => g.forEach((v) => (spot[v] = i)));
  const hot = new Set<number>(); for (const t of tris) if (shown(t)) for (let k = 0; k < 3; k++) hot.add(spot[m.indices[t * 3 + k]!]!);
  return tris.filter((t) => shown(t) || [0, 1, 2].some((k) => hot.has(spot[m.indices[t * 3 + k]!]!)));
}

/** Share of a triangle's outer side that can be seen on average, 0..1, given its visible pixels over `shots` evenly spread views. */
export function visibleShare(m: Pick<Mesh, 'positions' | 'indices'>, t: number, pixels: number, pxPerMetre: number, shots: number): number {
  const [a, b, c] = [0, 1, 2].map((k) => { const v = m.indices[t * 3 + k]! * 3; return [m.positions[v]!, m.positions[v + 1]!, m.positions[v + 2]!]; }) as [number[], number[], number[]], u = b.map((x, i) => x - a[i]!), w = c.map((x, i) => x - a[i]!);
  const area = Math.hypot(u[1]! * w[2]! - u[2]! * w[1]!, u[2]! * w[0]! - u[0]! * w[2]!, u[0]! * w[1]! - u[1]! * w[0]!) / 2;
  return pixels / Math.max(1, (area * pxPerMetre ** 2 * shots) / 4);
}

/**
 * Compares a simplified mesh with its source from many sides and in several poses. Returns the simplified triangles that show up
 * where the source shows some other garment (`part` numbers), i.e. lower layers poking through upper ones, provided that the
 * picture gets better without them: what is behind must be the right garment and not a hole. For pokes that have to stay because
 * the triangle is needed elsewhere, `hold` counts how often each source vertex belonged to the layer that should have covered it.
 */
export function poking(src: { mesh: Pick<Mesh, 'positions' | 'joints' | 'weights' | 'indices'>; tris: number[]; part: (t: number) => number }, lod: Mesh, part: (t: number) => number, poses: Float32Array[], views: number, pxPerMetre: number, slack: number, soft: (t: number) => boolean): { gone: Set<number>; hold: Map<number, number> } {
  const idx = Uint32Array.from(src.tris.flatMap((t) => [0, 1, 2].map((k) => src.mesh.indices[t * 3 + k]!))), n = lod.indices.length / 3, good = new Uint32Array(n), bad = new Uint32Array(n), r = Math.ceil(slack * pxPerMetre), mine = Int32Array.from({ length: n }, (_, t) => part(t)), theirs = src.tris.map((t) => src.part(t));
  const shots = poses.flatMap((M) => {
    const p = skinPoints(M, src.mesh), q = skinPoints(M, lod), lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
    for (let k = 0; k < p.length; k++) { lo[k % 3] = Math.min(lo[k % 3]!, p[k]!); hi[k % 3] = Math.max(hi[k % 3]!, p[k]!); }
    const c = lo.map((v, k) => (v + hi[k]!) / 2), S = Math.ceil(Math.hypot(...lo.map((v, k) => hi[k]! - v)) * pxPerMetre);
    return directions(views).filter((d) => Math.abs(d[1]!) < 0.6).map((d) => { // people are looked at from about their own height
      const { right, up } = basis(d), see = (gone?: Set<number>) => rasterise(q, lod.indices, right, up, d, c, pxPerMetre, S, S, (t) => !soft(t) && !gone?.has(t), false).tri;
      return { S, see, was: see(), real: rasterise(p, idx, right, up, d, c, pxPerMetre, S, S, undefined, false).tri };
    });
  });
  /** 1 = the source shows this garment here (or within the slack), 0 = another one, -1 = the source shows nothing nearby */
  const judge = (real: Int32Array, S: number, o: number, id: number): number => {
    if (real[o]! >= 0 && theirs[real[o]!] === id) return 1;
    const x = o % S, y = (o / S) | 0; let edge = false;
    for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { const X = x + i, Y = y + j, s = X < 0 || Y < 0 || X >= S || Y >= S ? -1 : real[Y * S + X]!; if (s < 0) edge = true; else if (theirs[s] === id) return 1; }
    return edge ? -1 : 0;
  };
  for (const { S, was, real } of shots) for (let o = 0; o < S * S; o++) { const t = was[o]!; if (t < 0) continue; const v = judge(real, S, o, mine[t]!); if (v > 0) good[t]!++; else if (v === 0) bad[t]!++; }
  const gone = new Set<number>(); for (let t = 0; t < n; t++) if (bad[t]! > 4 && bad[t]! > good[t]! * 0.25) gone.add(t);
  const hold = new Map<number, number>();
  const missed = (S: number, real: Int32Array, now: Int32Array) => { for (let o = 0; o < S * S; o++) { const t = now[o]!; if (t < 0 || real[o]! < 0 || judge(real, S, o, mine[t]!) !== 0) continue; for (let k = 0; k < 3; k++) { const v = idx[real[o]! * 3 + k]!; hold.set(v, (hold.get(v) ?? 0) + 1); } } };
  if (!gone.size) { for (const { S, was, real } of shots) missed(S, real, was); return { gone, hold }; }
  // second look without them
  const gain = new Float64Array(n);
  for (const { S, was, real, see } of shots) {
    const now = see(gone);
    for (let o = 0; o < S * S; o++) {
      const t = was[o]!; if (t < 0 || !gone.has(t)) continue;
      const before = judge(real, S, o, mine[t]!), after = now[o]! >= 0 ? judge(real, S, o, mine[now[o]!]!) : judge(real, S, o, -2) < 0 ? 1 : -3; // a hole inside the outline is worst
      gain[t]! += (after < 0 && after > -3 ? 1 : after) - (before < 0 ? 1 : before);
    }
  }
  for (const t of gone) if (gain[t]! <= 0) gone.delete(t);
  for (const { S, real, see } of shots) missed(S, real, see(gone));
  return { gone, hold };
}
