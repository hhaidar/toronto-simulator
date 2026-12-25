/**
 * Draws what tools/data/supports.ts worked out: the columns under canopies, overhanging floors and bridges, and the rods that hold thin
 * canopies from above. Every column is built at its own height, so that no texture is stretched, and merged with its neighbours. Runs in the
 * extras worker; the rays get plain boxes.
 */
import { Geo, m4, type V2, type V3 } from '../core/geo.ts';
import { defineMaterial, M } from '../core/materials.ts';
import { PrimKind, primFlags, type PrimList } from '../render/bvh.ts';
import type { StreetsFile } from '../shared/city-types.ts';
import { POST, type Pillar, type Rod } from './supports-types.ts';

export interface SupportTile { x: number; z: number; lods: Geo[] }
export const SUPPORT_LODS = { lodDist: [42, 150], maxDist: 900, shadow: 170 };
const TILE = 64;

const S = {
  steel: defineMaterial('pillar.steel', { color: [0.47, 0.49, 0.51], rough: 0.42, metal: 0.4 }), dark: defineMaterial('pillar.dark', { color: [0.078, 0.08, 0.086], rough: 0.4, metal: 0.2 }),
  concrete: defineMaterial('pillar.concrete', { color: [0.6, 0.59, 0.56], rough: 0.86, tex: 'concrete_wall' }), skirt: defineMaterial('pillar.skirt', { color: [0.2, 0.2, 0.205], rough: 0.45, tex: 'granite' }), brickDark: defineMaterial('pillar.brickDark', { color: [0.3, 0.17, 0.13], rough: 0.9, tex: 'brick_dark' }),
};
/** What the shaft is made of, and what its foot and head. */
const SKIN: Record<number, [body: number, trim: number]> = {
  [POST.SteelWhite]: [M.paintWhite, M.paintWhite], [POST.Steel]: [S.steel, S.steel], [POST.SteelDark]: [S.dark, S.dark], [POST.ConcretePale]: [M.concreteWhite, S.skirt], [POST.Concrete]: [S.concrete, S.skirt], [POST.ConcreteDark]: [M.concreteDark, S.skirt],
  [POST.Limestone]: [M.limestone, M.limestone], [POST.Sandstone]: [M.sandstone, M.limestone], [POST.Granite]: [M.granite, M.granite], [POST.BrickRed]: [M.brickRed, M.limestone], [POST.BrickBuff]: [M.brickBuff, M.limestone], [POST.BrickDark]: [S.brickDark, M.limestone],
};
const crease = (...p: V2[]): V2[] => p.flatMap((q) => [q, q]);

/** Steel: base plate with four bolts, weld, collar and head plate. */
function steel(g: Geo, x: number, z: number, r: number, y0: number, y1: number, lod: number): void {
  if (lod === 2) { g.cylinder([x, y0, z], [x, y1, z], r, r, 6, false); return; } const p = r + 0.075;
  if (lod === 1) { g.lathe(x, z, [[p, y0], ...crease([p, y0 + 0.025], [r, y0 + 0.03]), [r, y1]], 10); return; }
  const segs = r > 0.13 ? 18 : 13; g.lathe(x, z, [[p - 0.004, y0], ...crease([p, y0 + 0.004], [p, y0 + 0.018], [p - 0.004, y0 + 0.022], [r + 0.016, y0 + 0.022], [r, y0 + 0.042], [r, y1 - 0.19], [r + 0.016, y1 - 0.186], [r + 0.016, y1 - 0.152], [r, y1 - 0.148], [r, y1 - 0.022], [p, y1 - 0.022]), [p, y1]], segs);
  for (let k = 0; k < 4; k++) { const a = 0.785 + k * 1.5708, bx = x + Math.cos(a) * (r + 0.046), bz = z + Math.sin(a) * (r + 0.046); g.cylinder([bx, y0 + 0.022, bz], [bx, y0 + 0.036, bz], 0.014, 0.014, 6, 'top'); g.cylinder([bx, y0 + 0.036, bz], [bx, y0 + 0.052, bz], 0.007, 0.007, 5, 'top'); }
}

/** Concrete: a skirting against scuffs, a fine joint wherever the formwork ended, and a shadow gap under the ceiling. */
function concrete(g: Geo, x: number, z: number, r: number, y0: number, y1: number, lod: number, body: number, trim: number): void {
  if (lod === 2) { g.use(body).cylinder([x, y0, z], [x, y1, z], r, r, 7, false); return; } const segs = lod ? 12 : 26, s = r + 0.018;
  g.use(trim).lathe(x, z, [[s, y0], ...crease([s, y0 + 0.115]), [r - 0.002, y0 + 0.12]], segs); if (lod) { g.use(body).lathe(x, z, [[r, y0 + 0.1], [r, y1]], segs); return; }
  const from = y0 + 0.115, to = y1 - 0.035, n = Math.max(1, Math.round((to - from) / 2.7)), rows: V2[] = [[r, from]]; for (let k = 1; k < n; k++) { const y = from + ((to - from) * k) / n; rows.push(...crease([r, y - 0.007], [r - 0.009, y - 0.003], [r - 0.009, y + 0.003], [r, y + 0.007])); }
  g.use(body).lathe(x, z, [...rows, ...crease([r, to], [r - 0.035, to]), [r - 0.035, y1]], segs);
}

/** Stone and brick: a square pier on a plinth, with a cap that steps out twice. Stone is laid in blocks. */
function pier(g: Geo, r: number, y0: number, y1: number, lod: number, body: number, trim: number, blocks: boolean): void {
  const w = r * 2, box = (y: number, h: number, size: number, b: number) => (lod ? g.box(0, y + h / 2, 0, size, h, size, 'y') : g.bevelBox(0, y + h / 2, 0, size, h, size, b)); if (lod === 2) { g.use(body); box(y0, y1 - y0, w, 0); return; }
  g.use(trim); box(y0, 0.34, w + 0.12, 0.014); box(y0 + 0.34, 0.07, w + 0.06, 0.02); box(y1 - 0.25, 0.08, w + 0.06, 0.02); box(y1 - 0.17, 0.17, w + 0.14, 0.014); const from = y0 + 0.41, to = y1 - 0.25, n = blocks && !lod ? Math.max(1, Math.round((to - from) / 0.92)) : 1; g.use(body); for (let k = 0; k < n; k++) box(from + ((to - from) * k) / n, (to - from) / n, w, blocks ? 0.011 : 0.006);
}

/** A stainless rod with a plate at each end and a turnbuckle to tighten it. */
function rod(g: Geo, [x0, y0, z0, x1, y1, z1]: Rod, lod: number): void {
  const a: V3 = [x0, y0, z0], b: V3 = [x1, y1, z1], at = (t: number): V3 => [x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, z0 + (z1 - z0) * t]; g.use(M.steel); if (lod === 2) { g.cylinder(a, b, 0.02, 0.02, 3, false); return; } g.cylinder(a, b, 0.014, 0.014, lod ? 4 : 8, false); if (lod) return;
  const h = Math.hypot(x1 - x0, z1 - z0) || 1, ux = (x1 - x0) / h, uz = (z1 - z0) / h; g.bevelBox(x0, y0 + 0.012, z0, 0.13, 0.024, 0.13, 0.004).cylinder(a, at(0.03), 0.026, 0.02, 8).cylinder(at(0.2), at(0.26), 0.024, 0.024, 8).cylinder([x1 - ux * 0.03, y1, z1 - uz * 0.03], [x1 + ux * 0.05, y1, z1 + uz * 0.05], 0.075, 0.075, 12);
}

export function buildSupports(s: Pick<StreetsFile, 'pillars' | 'piers' | 'rods'>): SupportTile[] {
  const tiles = new Map<string, SupportTile>(), at = (x: number, z: number): SupportTile => { const i = Math.floor(x / TILE), j = Math.floor(z / TILE), k = `${i},${j}`; let t = tiles.get(k); if (!t) tiles.set(k, (t = { x: (i + 0.5) * TILE, z: (j + 0.5) * TILE, lods: [new Geo(), new Geo(), new Geo()] })); return t; };
  for (const [x, z, r, y0, y1, kind, yaw] of [...(s.pillars ?? []), ...(s.piers ?? [])]) {
    const t = at(x, z), [body, trim] = SKIN[kind] ?? SKIN[POST.Concrete]!; t.lods.forEach((g, lod) => {
      if (kind <= POST.SteelDark) steel(g.use(body), x - t.x, z - t.z, r, y0, y1, lod); else if (kind <= POST.ConcreteDark) concrete(g, x - t.x, z - t.z, r, y0, y1, lod, body, trim);
      else { const p = new Geo(); pier(p, r, y0, y1, lod, body, trim, kind <= POST.Granite); g.append(p, m4.trs([x - t.x, 0, z - t.z], yaw)); }
    });
  }
  for (const q of s.rods ?? []) { const t = at(q[0], q[2]); t.lods.forEach((g, lod) => rod(g, [q[0] - t.x, q[1], q[2] - t.z, q[3] - t.x, q[4], q[5] - t.z], lod)); }
  return [...tiles.values()];
}

/** Four sides of a box per column for shadows, reflections and bounced light. Thin posts are left out, nobody would miss them there. */
export function supportPrims(s: Pick<StreetsFile, 'pillars' | 'piers'>, prims: PrimList): void {
  for (const [x, z, r, y0, y1, kind, yaw] of [...(s.pillars ?? []), ...(s.piers ?? [])]) {
    if (r < 0.15) continue; const h = kind > POST.ConcreteDark ? r : r * 0.886, flags = primFlags(true, PrimKind.Mesh, (SKIN[kind] ?? SKIN[POST.Concrete]!)[0]);
    for (let k = 0; k < 4; k++) { const a = yaw + k * 1.5707963, nx = Math.sin(a), nz = Math.cos(a), tx = nz, tz = -nx; prims.push(x + nx * h - tx * h, y0, z + nz * h - tz * h, tx * h * 2, 0, tz * h * 2, 0, y1 - y0, 0, flags, 0); }
  }
}
