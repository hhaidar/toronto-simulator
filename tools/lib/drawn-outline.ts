/**
 * Level buildings (src/shared/level.ts) get their outlines from the city's footprints, but a landmark is drawn with cornices, roofs, bays and signs that reach further out. Whatever of it hung outside its outline
 * stood on the street and not with the house: signs and cornices tore where the outline ran through them. So here an outline follows what is drawn: each of its edges moves out as far as the landmark needs,
 * up to the next house, and what stands further out, such as a tower beside a hall, gets an outline of its own.
 */
import type { Geo } from '../../src/core/geo.ts';

type Ring = readonly number[];
/** Landmarks as they stand in the world: x, y, z of points along all edges of their triangles, no two of them further apart than `STEP`. */
export interface Placed { id: string; pts: Float32Array; /** x and z from, to */ box: [number, number, number, number] }
const STEP = 1.5, /** Metres that an edge moves out at most, the first time and after that. */ REACH = [3.4, 0.8, 0.8], /** Air between the drawn wall and the outline. */ AIR = 0.12, /** What would shift by less than this stays as it is. */ SEEN = 0.08, /** An edge moves out by more than a metre only if so much of its length asks for that. */ SPARSE = 0.2, /** Squares of this size sort what stands further out. */ GRID = 1.5;

export function placed(id: string, g: Geo, at: { x: number; z: number; yaw: number }, over: number): Placed {
  const c = Math.cos(at.yaw), s = Math.sin(at.yaw), out: number[] = [], seen = new Set<string>(), put = (x: number, y: number, z: number): void => { const k = `${Math.round(x * 5)},${Math.round(y * 2)},${Math.round(z * 5)}`; if (y < over || seen.has(k)) return; seen.add(k); out.push(at.x + c * x + s * z, y, at.z - s * x + c * z); };
  for (let t = 0; t < g.idx.length; t += 3) for (let e = 0; e < 3; e++) { const a = g.idx[t + e]! * 3, b = g.idx[t + ((e + 1) % 3)]! * 3; if (g.pos[a + 1]! < over && g.pos[b + 1]! < over) continue; const n = Math.max(1, Math.ceil(Math.hypot(g.pos[b]! - g.pos[a]!, g.pos[b + 2]! - g.pos[a + 2]!) / STEP)); for (let k = 0; k <= n; k++) put(...([0, 1, 2].map((q) => g.pos[a + q]! + ((g.pos[b + q]! - g.pos[a + q]!) * k) / n) as [number, number, number])); }
  const box: Placed['box'] = [1e9, 1e9, -1e9, -1e9]; for (let i = 0; i < out.length; i += 3) { box[0] = Math.min(box[0], out[i]!); box[1] = Math.min(box[1], out[i + 2]!); box[2] = Math.max(box[2], out[i]!); box[3] = Math.max(box[3], out[i + 2]!); }
  return { id, pts: Float32Array.from(out), box };
}

const inside = (r: Ring, x: number, z: number): boolean => { let c = false; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if (r[i + 1]! > z !== r[j + 1]! > z && x < ((r[j]! - r[i]!) * (z - r[i + 1]!)) / (r[j + 1]! - r[i + 1]!) + r[i]!) c = !c; return c; };
/** Which share of what is drawn of a landmark stands inside these rings. */
export function partOf(m: Placed, rings: readonly Ring[]): number { const p = m.pts; if (!p.length) return 0; let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9, n = 0; for (const r of rings) for (let i = 0; i < r.length; i += 2) { x0 = Math.min(x0, r[i]!); x1 = Math.max(x1, r[i]!); z0 = Math.min(z0, r[i + 1]!); z1 = Math.max(z1, r[i + 1]!); } if (m.box[0] > x1 || m.box[2] < x0 || m.box[1] > z1 || m.box[3] < z0) return 0; for (let i = 0; i < p.length; i += 3) if (p[i]! > x0 && p[i]! < x1 && p[i + 2]! > z0 && p[i + 2]! < z1 && rings.some((r) => inside(r, p[i]!, p[i + 2]!))) n++; return n / (p.length / 3); }
/** Points around a ring, no two further apart than half a metre. */
const along = (r: Ring): number[] => { const o: number[] = []; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) { const n = Math.max(1, Math.ceil(Math.hypot(r[i]! - r[j]!, r[i + 1]! - r[j + 1]!) * 2)); for (let k = 0; k < n; k++) o.push(r[j]! + ((r[i]! - r[j]!) * k) / n, r[j + 1]! + ((r[i + 1]! - r[j + 1]!) * k) / n); } return o; };
const tenth = (v: number): number => Math.round(v * 10) / 10;

/** An outline whose edges each move out by an amount of their own. Outer rings run so that (dz, -dx) of an edge points out of the house. */
function moved(r: Ring, by: readonly number[]): number[] {
  const n = r.length / 2, o: number[] = []; for (let i = 0; i < n; i++) {
    const p = (i + n - 1) % n, q = (i + 1) % n, x = r[i * 2]!, z = r[i * 2 + 1]!; let ax = x - r[p * 2]!, az = z - r[p * 2 + 1]!, bx = r[q * 2]! - x, bz = r[q * 2 + 1]! - z; const la = Math.hypot(ax, az) || 1, lb = Math.hypot(bx, bz) || 1; ax /= la; az /= la; bx /= lb; bz /= lb;
    const s = by[p]!, t = by[i]!, c = ax * bz - az * bx; if (Math.abs(c) > 0.25) { const v = (t - s * (ax * bx + az * bz)) / c; o.push(x + az * s + ax * v, z - ax * s + az * v); } else { o.push(x + az * s, z - ax * s); if (Math.abs(s - t) > 0.05) o.push(x + bz * t, z - bx * t); }
  } return o.map(tenth);
}
function hull(p: readonly (readonly [number, number])[]): number[] {
  const s = [...p].sort((a, b) => a[0] - b[0] || a[1] - b[1]), half = (l: typeof s): typeof s => { const o: typeof s = []; for (const q of l) { while (o.length > 1 && (o.at(-1)![0] - o.at(-2)![0]) * (q[1] - o.at(-2)![1]) - (o.at(-1)![1] - o.at(-2)![1]) * (q[0] - o.at(-2)![0]) <= 0) o.pop(); o.push(q); } o.pop(); return o; }; return [...half(s), ...half([...s].reverse())].flat();
}

/**
 * `rings`: outlines of one level building, h metres above the shore, level from `high` on. `marks`: the landmarks that belong to it. `others`: houses that do not. `land`: height of the land. Returns the outlines and
 * how many of the points that matter still lie outside.
 */
export function follow(rings: readonly Ring[], b: { h: number; low: number; high: number; top: number }, marks: readonly Placed[], others: readonly Ring[], land: (x: number, z: number) => number): { rings: number[][]; left: number } {
  const need: [number, number][] = []; for (const m of marks) for (let i = 0; i < m.pts.length; i += 3) { const y = m.pts[i + 1]!, x = m.pts[i]!, z = m.pts[i + 2]!; if (y <= b.low || y > b.top) continue; if (Math.min(1, (y - b.low) / (b.high - b.low)) * Math.abs(b.h - land(x, z)) > SEEN) need.push([x, z]); }
  const wall = others.flatMap(along), out = (l: readonly Ring[]): [number, number][] => need.filter(([x, z]) => !l.some((r) => inside(r, x, z)));
  let now: number[][] = rings.map((r) => [...r]);
  for (const reach of REACH) {
    const rest = out(now); if (!rest.length) break;
    now = now.map((r) => {
      const n = r.length / 2, by = Array.from({ length: n }, (_, i) => {
        const q = (i + 1) % n, x0 = r[i * 2]!, z0 = r[i * 2 + 1]!, l = Math.hypot(r[q * 2]! - x0, r[q * 2 + 1]! - z0) || 1, dx = (r[q * 2]! - x0) / l, dz = (r[q * 2 + 1]! - z0) / l; const used = new Set<number>(); let far = 0, near = 0, most = reach;
        for (const [x, z] of rest) { const t = (x - x0) * dx + (z - z0) * dz, d = (x - x0) * dz - (z - z0) * dx; if (t < -0.6 || t > l + 0.6 || d <= 0 || d > reach) continue; far = Math.max(far, d + AIR); if (d < 1) near = Math.max(near, d + AIR); else used.add(Math.floor(t / STEP)); }
        if (used.size < Math.ceil(l / STEP) * SPARSE) far = near; // a canopy or a bay by itself, see below
        if (far) for (let k = 0; k < wall.length; k += 2) { const t = (wall[k]! - x0) * dx + (wall[k + 1]! - z0) * dz, d = (wall[k]! - x0) * dz - (wall[k + 1]! - z0) * dx; if (t > -1 && t < l + 1 && d > -0.2) most = Math.min(most, Math.max(0, d - AIR)); }
        return Math.min(far, most);
      }); return by.some((v) => v > 0.02) ? moved(r, by) : r;
    });
  }
  // what stands further out, in heaps, each with the piece of wall behind it
  const wallOf = ([x, z]: readonly [number, number]): [number, number] => { let best = 1e9, X = x, Z = z; for (const r of now) for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) { const ax = r[j]!, az = r[j + 1]!, ex = r[i]! - ax, ez = r[i + 1]! - az, l = Math.hypot(ex, ez) || 1, t = Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / (l * l))), px = ax + ex * t, pz = az + ez * t, d = Math.hypot(px - x, pz - z); if (d < best) { best = d; X = px - (ez / l) * 0.3; Z = pz + (ex / l) * 0.3; } } return best < 2.5 ? [X, Z] : [x, z]; };
  const rest = out(now), heap = new Map<string, [number, number][]>(); for (const p of rest) { const k = `${Math.floor(p[0] / GRID)},${Math.floor(p[1] / GRID)}`; (heap.get(k) ?? heap.set(k, []).get(k)!).push(p); }
  while (heap.size) {
    const [k0] = heap.keys(), todo = [k0!], pts: [number, number][] = []; while (todo.length) { const k = todo.pop()!, l = heap.get(k); if (!l) continue; heap.delete(k); for (const p of l) pts.push(p); const [i, j] = k.split(',').map(Number) as [number, number]; for (let u = -1; u <= 1; u++) for (let v = -1; v <= 1; v++) todo.push(`${i + u},${j + v}`); }
    if (pts.length < 6) continue; const wide = [...pts, ...pts.map(wallOf)].flatMap(([x, z]) => [[x - 0.2, z - 0.2], [x + 0.2, z - 0.2], [x + 0.2, z + 0.2], [x - 0.2, z + 0.2]] as [number, number][]), r = hull(wide).map(tenth); let clear = r.length >= 6; for (let k = 0; clear && k < wall.length; k += 2) if ([-0.7, 0.7].every((u) => inside(r, wall[k]! + u, wall[k + 1]!) && inside(r, wall[k]!, wall[k + 1]! + u))) clear = false; /* (a bridge ends in the wall of the other house) */ if (clear) now.push(r);
  }
  return { rings: now, left: out(now).length };
}
