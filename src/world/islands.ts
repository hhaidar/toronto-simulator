/**
 * Islands in the road. The map of distances to the kerb (edges.ts) has a value every 1.25 m, too few for a median that is two metres wide: its gutter
 * would weave. So the road around every island gets a band whose vertices know their distance to the kerb exactly, and the paving on it stays plain.
 */
import type { Poly } from '../shared/city-types.ts';

/** Second value of such a vertex; no place in the city lies there. The first one: metres to the kerb. */
export const EXACT = -1e4;
/** How far the band reaches, or less where another kerb is close. */
const WIDE = [0.9, 0.68, 0.5];
/** Largest island, m². Beyond that it is a block. */
const MOST = 3200;

export interface Island { ring: number[]; box: [number, number, number, number]; /** outer edge of the band, one list of points for every corner of the ring; null = no room */ band: number[][] | null; wide: number }

const area = (r: readonly number[]): number => { let a = 0; for (let i = 0, n = r.length; i < n; i += 2) { const j = (i + 2) % n; a += r[i]! * r[j + 1]! - r[j]! * r[i + 1]!; } return a / 2; };

/** The outline moved out by w, corners rounded. The road lies on the right of the way the ring runs, as everywhere. null when it folds over itself. */
function around(r: readonly number[], w: number): number[][] | null {
  const n = r.length / 2, D: [number, number][] = [], out: number[][] = [];
  for (let i = 0; i < n; i++) { const j = (i + 1) % n, x = r[j * 2]! - r[i * 2]!, z = r[j * 2 + 1]! - r[i * 2 + 1]!, l = Math.hypot(x, z); if (l < 1e-3) return null; D.push([x / l, z / l]); }
  for (let i = 0; i < n; i++) {
    const [ax, az] = D[(i + n - 1) % n]!, [bx, bz] = D[i]!, x = r[i * 2]!, z = r[i * 2 + 1]!, turn = Math.atan2(ax * bz - az * bx, ax * bx + az * bz);
    if (turn <= 0.02) { const k = w / (1 + ax * bx + az * bz); if (!(k < w * 3)) return null; out.push([x + (az + bz) * k, z - (ax + bx) * k]); continue; }
    const m = Math.ceil(turn / 0.4), l: number[] = []; for (let q = 0; q <= m; q++) { const t = (turn * q) / m, c = Math.cos(t), s = Math.sin(t); l.push(x + (az * c + ax * s) * w, z + (az * s - ax * c) * w); } out.push(l);
  }
  for (let i = 0; i < n; i++) { const p = out[i]!, q = out[(i + 1) % n]!; if ((q[0]! - p.at(-2)!) * D[i]![0] + (q[1]! - p.at(-1)!) * D[i]![1] < 0.01) return null; }
  const f = out.flat(), m = f.length; for (let i = 0; i < m; i += 2) for (let j = i + 4; j < m; j += 2) { if (!i && j === m - 2) continue; if (cross(f[i]!, f[i + 1]!, f[(i + 2) % m]!, f[(i + 3) % m]!, f[j]!, f[j + 1]!, f[(j + 2) % m]!, f[(j + 3) % m]!)) return null; }
  return out;
}
const cross = (ax: number, az: number, bx: number, bz: number, cx: number, cz: number, dx: number, dz: number): boolean => {
  if (Math.max(ax, bx) < Math.min(cx, dx) || Math.max(cx, dx) < Math.min(ax, bx) || Math.max(az, bz) < Math.min(cz, dz) || Math.max(cz, dz) < Math.min(az, bz)) return false;
  const s = (px: number, pz: number, qx: number, qz: number, x: number, z: number) => (qx - px) * (z - pz) - (x - px) * (qz - pz); return s(ax, az, bx, bz, cx, cz) * s(ax, az, bx, bz, dx, dz) <= 0 && s(cx, cz, dx, dz, ax, az) * s(cx, cz, dx, dz, bx, bz) <= 0;
};
const apart = (px: number, pz: number, ax: number, az: number, bx: number, bz: number): number => { const dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(ax + dx * t - px, az + dz * t - pz); };

export function islands(road: readonly Poly[]): Island[] {
  const list: Island[] = [], B = 16, cells = new Map<number, number[]>(), key = (i: number, j: number) => i * 4096 + j, far = 2 * WIDE[0]! + 0.1;
  for (const p of road) for (const ring of p.holes ?? []) if (ring.length >= 6 && Math.abs(area(ring)) < MOST) { let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9; for (let i = 0; i < ring.length; i += 2) { x0 = Math.min(x0, ring[i]!); x1 = Math.max(x1, ring[i]!); z0 = Math.min(z0, ring[i + 1]!); z1 = Math.max(z1, ring[i + 1]!); } list.push({ ring, box: [x0, z0, x1, z1], band: null, wide: 0 }); }
  list.forEach(({ box: [x0, z0, x1, z1] }, k) => { for (let i = Math.floor((x0 - far) / B); i <= Math.floor((x1 + far) / B); i++) for (let j = Math.floor((z0 - far) / B); j <= Math.floor((z1 + far) / B); j++) { const c = cells.get(key(i, j)); if (c) c.push(k); else cells.set(key(i, j), [k]); } });
  // how close the next kerb comes; both may have a band
  const room = list.map(() => far); for (const p of road) for (const r of [p.outer, ...(p.holes ?? [])]) for (let i = 0, n = r.length; i < n; i += 2) {
    const j = (i + 2) % n, ax = r[i]!, az = r[i + 1]!, bx = r[j]!, bz = r[j + 1]!, seen = new Set<number>();
    for (let u = Math.floor(Math.min(ax, bx) / B); u <= Math.floor(Math.max(ax, bx) / B); u++) for (let v = Math.floor(Math.min(az, bz) / B); v <= Math.floor(Math.max(az, bz) / B); v++) for (const k of cells.get(key(u, v)) ?? []) {
      const q = list[k]!; if (seen.has(k) || q.ring === r) continue; seen.add(k); const [x0, z0, x1, z1] = q.box; if (Math.max(ax, bx) < x0 - far || Math.min(ax, bx) > x1 + far || Math.max(az, bz) < z0 - far || Math.min(az, bz) > z1 + far) continue;
      const o = q.ring; for (let e = 0, m = o.length; e < m; e += 2) { const f = (e + 2) % m; room[k] = Math.min(room[k]!, apart(o[e]!, o[e + 1]!, ax, az, bx, bz), apart(ax, az, o[e]!, o[e + 1]!, o[f]!, o[f + 1]!)); }
    }
  }
  list.forEach((q, k) => { for (const w of WIDE) if (w * 2 + 0.05 < room[k]!) { q.band = around(q.ring, w); if (q.band) { q.wide = w; break; } } }); return list;
}
