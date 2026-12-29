/** What lies below the elevated roads and the railway: no tree may grow and nothing on a roof may stand up through them. */
import type { StreetsFile } from '../shared/city-types.ts';
import { WORLD } from '../shared/geo-ref.ts';
import { alongValley, VALLEY } from '../shared/valley.ts';

/** The city is asked in squares of this size: one that no edge of a deck comes closer to than SPARE has a single answer for all of it. */ const CELL = 16; export const SPARE = VALLEY ? 7 : 4;
const UNKNOWN = 0, NO = 1, YES = 2, EDGE = 3;

/** In the valley the raised roads and the parkway are not in the list of decks, only their middle lines are known: each becomes a strip as wide as the road. */
const strips = (s: StreetsFile): number[][] => !VALLEY ? [] : s.edges.filter((e) => e.elev && e.cls !== 'pedestrian' && alongValley(e.pts)).map((e) => {
  const n = e.pts.length / 2, w = e.width / 2 + 0.6, right: number[] = [], left: number[] = [];
  for (let i = 0; i < n; i++) { const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1), dx = e.pts[b * 2]! - e.pts[a * 2]!, dz = e.pts[b * 2 + 1]! - e.pts[a * 2 + 1]!, L = Math.hypot(dx, dz) || 1, x = e.pts[i * 2]!, z = e.pts[i * 2 + 1]!; right.push(x - (dz / L) * w, z + (dx / L) * w); left.unshift(x + (dz / L) * w, z - (dx / L) * w); }
  return [...right, ...left];
});
/** Is there a deck above this place, or within `r` metres of it? */
export function belowDecks(s: StreetsFile): (x: number, z: number, r?: number) => boolean {
  const list = [...s.decks.filter((d) => (d.kind === 'expressway' || d.kind === 'rail')).map((d) => [d.poly.outer, ...(d.poly.holes ?? [])]), ...strips(s).map((o) => [o])].map((rings) => {
    const o = rings[0]!; let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9; for (let i = 0; i < o.length; i += 2) { x0 = Math.min(x0, o[i]!); x1 = Math.max(x1, o[i]!); z0 = Math.min(z0, o[i + 1]!); z1 = Math.max(z1, o[i + 1]!); }
    return { x0, z0, x1, z1, rings };
  });
  const look = (x: number, z: number, r: number): boolean => {
    for (const d of list) {
      if (x < d.x0 - r || x > d.x1 + r || z < d.z0 - r || z > d.z1 + r) continue; let within = false;
      for (const o of d.rings) for (let i = 0, n = o.length, j = n - 2; i < n; j = i, i += 2) {
        const ax = o[j]!, az = o[j + 1]!, bx = o[i]!, bz = o[i + 1]!; if (az > z !== bz > z && x < ((ax - bx) * (z - bz)) / (az - bz) + bx) within = !within;
        if (r) { const dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))); if (Math.hypot(ax + dx * t - x, az + dz * t - z) < r) return true; }
      }
      if (within) return true;
    }
    return false;
  };
  const nx = Math.ceil((WORLD.maxX - WORLD.minX) / CELL), nz = Math.ceil((WORLD.maxZ - WORLD.minZ) / CELL), cells = new Uint8Array(nx * nz), col = (x: number) => Math.floor((x - WORLD.minX) / CELL), row = (z: number) => Math.floor((z - WORLD.minZ) / CELL);
  for (const d of list) for (const o of d.rings) for (let i = 0, n = o.length, j = n - 2; i < n; j = i, i += 2) {
    const i1 = Math.min(nx - 1, col(Math.max(o[j]!, o[i]!) + SPARE)), j1 = Math.min(nz - 1, row(Math.max(o[j + 1]!, o[i + 1]!) + SPARE)); for (let q = Math.max(0, row(Math.min(o[j + 1]!, o[i + 1]!) - SPARE)); q <= j1; q++) for (let p = Math.max(0, col(Math.min(o[j]!, o[i]!) - SPARE)); p <= i1; p++) cells[q * nx + p] = EDGE;
  }
  return (x, z, r = 0) => {
    const i = col(x), j = row(z); if (!(i >= 0 && j >= 0 && i < nx && j < nz && r <= SPARE)) return look(x, z, r);
    const k = j * nx + i, c = cells[k]!; if (c === EDGE) return look(x, z, r);
    if (c === UNKNOWN) return (cells[k] = look(WORLD.minX + (i + 0.5) * CELL, WORLD.minZ + (j + 0.5) * CELL, 0) ? YES : NO) === YES; return c === YES;
  };
}
