/**
 * Turns the baked BuildingsFile into everything the renderer needs: GPU records for the facade shader, chunked raster
 * meshes, ray-tracing primitives and a height field of the skyline.
 */
import earcut from 'earcut';
import { LEAN } from '../shared/device.ts';
import { WORLD, worldGrid } from '../shared/geo-ref.ts';
import { SHEET } from '../shared/sheets.ts';
import { FacadeStyle, RoofKind, type BuildingRec, type BuildingsFile, type RGB } from '../shared/city-types.ts';
import { PART_STEP, rowRoof } from './rowroofs.ts';
import { lowRoof } from './lowroofs.ts';
import type { PlacedShop } from './fronts.ts';
import { packSkin } from '../shared/skin.ts';
import { groundFloor, packFloor } from './backs.ts';
import { balconiesOf, packBalconies } from './trim-boxes.ts';
import { glazedGround, planLobbies, type Lobby } from './lobbies.ts';
import { PrimKind, PrimList, primFlags } from '../render/bvh.ts';
import { coverOf, crests } from './covers.ts';

const rgb = (c: RGB) => (c[0] & 255) | ((c[1] & 255) << 8) | ((c[2] & 255) << 16);

/** The height field: metres per texel, columns, rows. */
export const { cell: HF_TEXEL, w: HF_W, h: HF_H } = worldGrid(SHEET.texel?.[LEAN ? 1 : 0] ?? (LEAN ? 2.5 : 1.25));

/** Numbers per wall in `CityData.walls`; the struct is in facade.wgsl. */
export const WALL_WORDS = 10;

export interface CityMesh { positions: Float32Array; indices: Uint32Array; min: [number, number, number]; max: [number, number, number]; /** Blocks on the horizon, outside the modelled square. */ far: boolean }
export interface CityData {
  /** The modelled city, without the far ones. */ buildings: BuildingRec[];
  bldg: ArrayBuffer; walls: ArrayBuffer;
  /** In the order the walls refer to them. */ shops: PlacedShop[];
  /** Glazed ground floors without shops, in the order the walls refer to them. */ lobbies: Lobby[];
  wallCount: number;
  /** xyz + id: id >= 0 is a wall, id < 0 is the roof of building -id-1. Split into spatial chunks for culling. */
  chunks: CityMesh[];
  /** Highest solid point over each texel of WORLD. */
  height: Float32Array;
  /** What another thread needs to have the same list of buildings, see `sameCity`. */ roll: CityRoll;
}
/** `kept`: numbers of the buildings in the file that are left. `eaves`: where the walls of each building of the city end, NaN where they go all the way up. `shops`: numbers in the file, in the order of `CityData.shops`. */
export interface CityRoll { kept: Uint32Array<ArrayBuffer>; eaves: Float64Array<ArrayBuffer>; shops: Uint32Array<ArrayBuffer>; /** numbers in `CityData.buildings`, in the order of `CityData.lobbies` */ lobbies: Uint32Array<ArrayBuffer> }

/** Where the walls of a level top end. A slice of a larger tower may end below `y1`, which it shares with the others for the sake of the storeys. */
const lidOf = (b: BuildingRec): number => (b.crest ? b.crest[1]! : b.y1);
/** Height of the walkable surface of a flat roof, which lies behind a parapet. */
export const roofLevel = (b: BuildingRec): number => lidOf(b) - (lidOf(b) > b.y1 - 0.02 && b.tier !== 2 && b.y1 - b.y0 > 4.5 && !b.roof ? 0.85 : 0);

/** Outline of the top: the walls may lean. */
export const roofRing = (b: BuildingRec): number[] => (b.crest ? b.crest.filter((_, i) => i % 3 !== 1) : b.outer);
/** Which way a sloping top looks (unit normal); null = it lies level. */
export function slopeOf(b: BuildingRec): [number, number, number] | null {
  const c = b.crest; if (!c || c.every((v, i) => i % 3 !== 1 || Math.abs(v - c[1]!) < 0.02)) return null;
  let x = 0, y = 0, z = 0; for (let i = 0, j = c.length - 3; i < c.length; j = i, i += 3) { x += (c[j + 1]! - c[i + 1]!) * (c[j + 2]! + c[i + 2]!); y += (c[j + 2]! - c[i + 2]!) * (c[j]! + c[i]!); z += (c[j]! - c[i]!) * (c[j + 1]! + c[i + 1]!); }
  const l = Math.hypot(x, y, z) * (y < 0 ? -1 : 1) || 1; return [x / l, y / l, z / l];
}
/** From this steepness on a sloping top is glazed like the walls. */ const GLAZED = 0.975;

const COATS = ['paint', 'render', 'boards'] as const;
/** Which house of a row a wall belongs to, as one of its three colours; 3 = the front they share. */
function homeOf(b: BuildingRec, e: number): number {
  const q = b.row!, r = b.outer, n = r.length / 2, at = (i: number) => [r[(i % n) * 2]!, r[(i % n) * 2 + 1]!] as const; if (e === q.e) return 3; const [ax, az] = at(q.e), [bx, bz] = at(q.e + 1), [cx, cz] = at(e), [dx, dz] = at(e + 1), l = Math.hypot(bx - ax, bz - az) || 1, u = (((cx + dx) / 2 - ax) * (bx - ax) + ((cz + dz) / 2 - az) * (bz - az)) / (l * l);
  return Math.max(0, Math.min(q.n - 1, Math.floor(u * q.n))) % 3;
}

/** Splits a pitched building into walls up to the eaves and a roof surface [x, y, z, …] in triangles. Null = keep it flat. */
function pitchedRoof(b: BuildingRec): { eave: number; tris: number[]; parts?: number[]; solid?: number } | null {
  if (b.eaves) return lowRoof(b); if (b.row) return rowRoof(b);
  const r = b.outer, n = r.length / 2; if (!b.roof || b.holes?.length || n < 3) return null;
  let area = 0, cx = 0, cz = 0; for (let i = 0, j = n - 1; i < n; j = i++) { area += r[j * 2]! * r[i * 2 + 1]! - r[i * 2]! * r[j * 2 + 1]!; cx += r[i * 2]! / n; cz += r[i * 2 + 1]! / n; } area = Math.abs(area) / 2;
  // tightest bounding rectangle over the edge directions
  let best = Infinity, ax = 1, az = 0, U = 1, V = 1, mu = 0, mv = 0;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n; let dx = r[j * 2]! - r[i * 2]!, dz = r[j * 2 + 1]! - r[i * 2 + 1]!; const l = Math.hypot(dx, dz); if (l < 0.5) continue; dx /= l; dz /= l; let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9;
    for (let k = 0; k < n; k++) { const u = r[k * 2]! * dx + r[k * 2 + 1]! * dz, v = -r[k * 2]! * dz + r[k * 2 + 1]! * dx; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); }
    const a = (u1 - u0) * (v1 - v0); if (a < best) { best = a; const long = u1 - u0 >= v1 - v0; ax = long ? dx : -dz; az = long ? dz : dx; U = (long ? u1 - u0 : v1 - v0) / 2; V = (long ? v1 - v0 : u1 - u0) / 2; }
  }
  let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9; const uv: [number, number][] = [];
  for (let k = 0; k < n; k++) { const u = r[k * 2]! * ax + r[k * 2 + 1]! * az, v = -r[k * 2]! * az + r[k * 2 + 1]! * ax; uv.push([u, v]); u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); } mu = (u0 + u1) / 2; mv = (v0 + v1) / 2;
  const at = (u: number, v: number): [number, number] => [u * ax - v * az, u * az + v * ax], tris: number[] = [], H = b.y1 - b.y0;
  const quad = (a: number[], c: number[], d: number[], e: number[]) => { tris.push(...a, ...c, ...d); if (Math.hypot(d[0]! - e[0]!, d[1]! - e[1]!, d[2]! - e[2]!) > 0.02) tris.push(...a, ...d, ...e); };
  if (b.roof === RoofKind.Gable || b.roof === RoofKind.Hip) {
    if (area / best < 0.74 || V < 1.2) return null;
    const rise = Math.min(V * 0.78, H * 0.45, 6), eave = b.y1 - rise * 0.55, over = 0.35;
    const ridge = uv.map(([u, v]) => { const q = u - mu, lim = Math.max(0, U - V); return b.roof === RoofKind.Hip ? [mu + Math.max(-lim, Math.min(lim, q)), mv] : [u, mv + (v - mv) * 0]; });
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, P = [i, j].map((k) => { const [u, v] = uv[k]!, [ru, rv] = ridge[k]!, l = Math.hypot(u - ru!, v - rv!) || 1, s = 1 + over / l, [x, z] = at(ru! + (u - ru!) * s, rv! + (v - rv!) * s); return [x, eave - (rise * over) / Math.max(l, 1), z]; }), R = [i, j].map((k) => { const [x, z] = at(ridge[k]![0]!, ridge[k]![1]!); return [x, eave + rise, z]; });
      const across = Math.abs(uv[j]![0] - uv[i]![0]) < Math.abs(uv[j]![1] - uv[i]![1]);
      if (b.roof === RoofKind.Gable && across) { const e0 = at(...uv[i]!), e1 = at(...uv[j]!); quad([e0[0], eave - 0.3, e0[1]], [e1[0], eave - 0.3, e1[1]], R[1]!, R[0]!); } else quad(P[0]!, P[1]!, R[1]!, R[0]!);
    }
    return { eave, tris };
  }
  const rad = Math.sqrt(area / Math.PI), prof: [number, number][] = b.roof === RoofKind.Dome ? Array.from({ length: 8 }, (_, i) => { const a = (i / 7) * Math.PI * 0.5; return [Math.cos(a), Math.sin(a) * rad * 0.8] as [number, number]; }) : [[1.02, -0.05], [1 - Math.min(0.45, 1.1 / rad), 3], [1 - Math.min(0.6, 1.5 / rad), 3.25], [0, 3.35]];
  const top = prof[prof.length - 1]![1], eave = Math.max(b.y0 + 3, b.y1 - top);
  for (let k = 0; k + 1 < prof.length; k++) for (let i = 0; i < n; i++) { const j = (i + 1) % n, q = (v: number, l: number) => [cx + (r[v * 2]! - cx) * prof[l]![0], eave + prof[l]![1], cz + (r[v * 2 + 1]! - cz) * prof[l]![0]]; quad(q(i, k), q(j, k), q(j, k + 1), q(i, k + 1)); }
  return { eave, tris };
}

/** The survey marks walls along a street only. Miesian towers, high-rises on a plaza and halls that stand in a park or a square have a glazed lobby on every side. */
const lobbyAllRound = (b: BuildingRec) => b.y0 < 1 && b.tier === 0 && (b.style === FacadeStyle.SteelGridDark || (!b.frontage.length && (b.y1 > 30 || (!!b.hall && b.hall !== 'church')) && b.groundH > 3.2 && b.style !== FacadeStyle.Blank && b.style !== FacadeStyle.BrickHouse && b.style !== FacadeStyle.Mechanical));

const allRound = (b: BuildingRec): BuildingRec => ({ ...b, frontage: Array.from({ length: b.outer.length / 2 }, (_, e) => e) });
/** With walls that end at the eaves of a pitched roof, or as a flat one that could not get such a roof. */
const upTo = (b: BuildingRec, eave: number): BuildingRec => (eave === eave ? { ...b, y1: eave } : b.roof ? { ...b, roof: RoofKind.Flat } : b);

/** The buildings and shops of a city that another thread has built from the same file; `extra` as there. `first`: BuildingsFile.first of that city. */
export function sameCity(file: BuildingsFile, { kept, eaves, shops }: CityRoll, extra: readonly BuildingRec[], first = file.first): Pick<CityData, 'buildings' | 'shops'> {
  const src = file.buildings, own = Array.from(kept, (i) => src[i]!), after = first === undefined ? -1 : kept.findIndex((i) => i >= first), cut = after < 0 ? own.length : after, buildings = [...own.slice(0, cut), ...extra, ...own.slice(cut)].map((b, i) => upTo(lobbyAllRound(b) ? allRound(b) : b, eaves[i]!));
  return { buildings, shops: Array.from(shops, (i) => ({ s: file.shops[i]!, i, b: src[file.shops[i]!.b]! })) };
}

export function buildCity(file: BuildingsFile, prims: PrimList, opts: { skip?: (b: BuildingRec, i: number) => boolean; extra?: BuildingRec[]; /** drawn, but too far away for rays, shadows and collisions */ far?: BuildingRec[]; /** start from this height field (ground, decks) */ height?: Float32Array } = {}): CityData {
  const src = file.buildings, list: BuildingRec[] = [], kept: number[] = [], remap = new Int32Array(src.length).fill(-1), first = file.first ?? src.length;
  src.forEach((b, i) => { if (i === first && opts.extra) list.push(...opts.extra); if (!opts.skip?.(b, i)) { remap[i] = list.length; list.push(b); kept.push(i); } });
  if (first >= src.length && opts.extra) list.push(...opts.extra); const near = list.length; if (opts.far) list.push(...opts.far);
  list.forEach((b, i) => { if (lobbyAllRound(b)) list[i] = allRound(b); });
  const roofs = list.map((b, i) => { const p = pitchedRoof(b); list[i] = upTo(b, p ? p.eave : NaN); return p; });

  // shops per (building, edge)
  const byEdge = new Map<string, PlacedShop[]>(), shops: PlacedShop[] = [];
  file.shops.forEach((s, i) => {
    const b = remap[s.b]!; if (b < 0) return;
    const k = `${b}:${s.e}`, l = byEdge.get(k), p = { s, i, b: src[s.b]! }; if (l) l.push(p); else byEdge.set(k, [p]);
  });

  // walls are numbered by building and edge, as tools/data/extras/site.ts counts them too; tops that lie on their backs come after all of them
  let wallTotal = 0;
  for (const b of list) wallTotal += b.outer.length / 2 + (b.holes?.reduce((n, h) => n + h.length / 2, 0) ?? 0);
  let lid = wallTotal; for (const b of list) if (b.crest) wallTotal++;
  const bldg = new ArrayBuffer(list.length * 48), bf = new Float32Array(bldg), bu = new Uint32Array(bldg);
  const walls = new ArrayBuffer(Math.max(1, wallTotal) * WALL_WORDS * 4), wf = new Float32Array(walls), wu = new Uint32Array(walls);
  const height = opts.height ?? new Float32Array(HF_W * HF_H);

  const CH = 320, { w: nx, h: nz } = worldGrid(CH, 200);
  const chunkOf = (x: number, z: number) => Math.max(0, Math.min(nx - 1, Math.floor((x - WORLD.minX + 200) / CH))) + nx * Math.max(0, Math.min(nz - 1, Math.floor((z - WORLD.minZ + 200) / CH)));
  const parts = new Map<number, { p: number[]; i: number[] }>(), real = prims, none = new PrimList();
  let wid = 0; const lobbies: Lobby[] = [], plans: [word: number, first: number, n: number][] = [];
  // which parts have a roof right beneath a point? Bridges and storeys that stick out over the pavement have none.
  const CELL = 48, below = new Map<number, number[]>(), cell = (i: number, j: number): number => (i + 2048) * 4096 + j + 2048;
  list.forEach((b, i) => { let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9; const r = b.outer; for (let k = 0; k < r.length; k += 2) { x0 = Math.min(x0, r[k]!); x1 = Math.max(x1, r[k]!); z0 = Math.min(z0, r[k + 1]!); z1 = Math.max(z1, r[k + 1]!); } for (let a = Math.floor(x0 / CELL); a <= Math.floor(x1 / CELL); a++) for (let c = Math.floor(z0 / CELL); c <= Math.floor(z1 / CELL); c++) { const k = cell(a, c), l = below.get(k); if (l) l.push(i); else below.set(k, [i]); } });
  const inside = (r: readonly number[], x: number, z: number): boolean => { let c = false; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if (r[i + 1]! > z !== r[j + 1]! > z && x < ((r[j]! - r[i]!) * (z - r[i + 1]!)) / (r[j + 1]! - r[i + 1]!) + r[i]!) c = !c; return c; };
  const roofed = (bi: number, y: number, x: number, z: number): boolean => (below.get(cell(Math.floor(x / CELL), Math.floor(z / CELL))) ?? []).some((i) => { const q = list[i]!; return i !== bi && q.y0 < y - 0.3 && q.y1 > y - 1 && inside(q.outer, x, z); });
  /** Does another house stand at this place between these two heights? */
  const beside = (bi: number, lo: number, hi: number, x: number, z: number): boolean => (below.get(cell(Math.floor(x / CELL), Math.floor(z / CELL))) ?? []).some((i) => { const q = list[i]!; return i !== bi && q.y0 < hi - 0.1 && q.y1 > lo + 0.1 && inside(q.outer, x, z); });

  // only the highest part of a building wears its lit crown
  const crest = crests(list).walls;

  list.forEach((b, bi) => {
    let cx = 0, cz = 0; const n0 = b.outer.length / 2;
    for (let i = 0; i < n0; i++) { cx += b.outer[i * 2]! / n0; cz += b.outer[i * 2 + 1]! / n0; }
    const o = bi * 12;
    bu[o] = rgb(b.wall); bu[o + 1] = rgb(b.glass); bu[o + 2] = (rgb(b.trim) | (b.hall === 'church' ? 1 << 24 : 0) | ((b.coat ? COATS.indexOf(b.coat) + 1 : 0) << 25) | (Math.min(15, b.row?.n ?? 0) << 27)) >>> 0;
    bu[o + 3] = ((b.style & 15) | ((b.use & 15) << 4) | ((b.tier & 3) << 8) | ((b.roof & 7) << 10) | (coverOf(b, crest(b) - b.y1) << 13) | ((b.seed & 0xffff) << 16)) >>> 0;
    bf[o + 4] = b.y0; bf[o + 5] = b.y1; bf[o + 6] = b.floorH; bf[o + 7] = b.groundH; bf[o + 8] = b.bayW;
    bu.set(packSkin(b, b.tier < 2 && b.y1 > crest(b) - 2), o + 9);
    prims = bi < near ? real : none; const key = bi < near ? chunkOf(cx, cz) : -1 - (Math.floor(cx / 900) + 50) - 200 * (Math.floor(cz / 900) + 50); let part = parts.get(key);
    if (!part) parts.set(key, (part = { p: [], i: [] }));
    const P = part.p, I = part.i;
    const tri3 = (a: readonly number[], c: readonly number[], d: readonly number[], kind: number, id: number): void => { const ux = c[0]! - a[0]!, uy = c[1]! - a[1]!, uz = c[2]! - a[2]!, vx = d[0]! - a[0]!, vy = d[1]! - a[1]!, vz = d[2]! - a[2]!; if (Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) > 0.02) prims.push(a[0]!, a[1]!, a[2]!, ux, uy, uz, vx, vy, vz, primFlags(false, kind), id); };
    /** A wall whose top is not straight above its foot. The longer one of its two ends gives its line on the plan, so that no part of it lies beyond the first or last bay. */
    const leaning = (e: number, j: number, w: number): void => {
      const r = b.outer, c = b.crest, f = b.foot, A = [r[e * 2]!, f ? f[e]! : b.y0, r[e * 2 + 1]!], B = [r[j * 2]!, f ? f[j]! : b.y0, r[j * 2 + 1]!], C = c ? c.slice(j * 3, j * 3 + 3) : [B[0]!, b.y1, B[2]!], D = c ? c.slice(e * 3, e * 3 + 3) : [A[0]!, b.y1, A[2]!];
      const low = Math.hypot(B[0]! - A[0]!, B[2]! - A[2]!), high = Math.hypot(C[0]! - D[0]!, C[2]! - D[2]!), [p, s] = high > low ? [D, C] : [A, B], L = Math.max(low, high), q = w * WALL_WORDS; if (L < 0.02 || (D[1]! - A[1]! < 0.02 && C[1]! - B[1]! < 0.02)) return;
      const dx = (s[0]! - p[0]!) / L, dz = (s[2]! - p[2]!) / L, u = [0, 1, 2].map((i) => C[i]! - A[i]!), v = [0, 1, 2].map((i) => D[i]! - B[i]!), nx = u[1]! * v[2]! - u[2]! * v[1]!, ny = u[2]! * v[0]! - u[0]! * v[2]!, nz = u[0]! * v[1]! - u[1]! * v[0]!, lean = (ny / (Math.hypot(nx, ny, nz) || 1)) * (nz * dx - nx * dz < 0 ? -1 : 1);
      wf[q] = p[0]!; wf[q + 1] = p[2]!; wf[q + 2] = dx; wf[q + 3] = dz; wf[q + 4] = L; wf[q + 9] = lean;
      const k = P.length / 4; for (const g of [A, B, C, D]) P.push(g[0]!, g[1]!, g[2]!, w); I.push(k, k + 1, k + 2, k, k + 2, k + 3);
      if ([0, 1, 2].every((i) => Math.abs(D[i]! - A[i]! - C[i]! + B[i]!) < 0.01)) prims.push(A[0]!, A[1]!, A[2]!, B[0]! - A[0]!, B[1]! - A[1]!, B[2]! - A[2]!, D[0]! - A[0]!, D[1]! - A[1]!, D[2]! - A[2]!, primFlags(true, PrimKind.Wall), w); else { tri3(A, B, C, PrimKind.Wall, w); tri3(A, C, D, PrimKind.Wall, w); }
    };
    /** A top that slopes: a glazed wall lying on its back where it is steep, gravel where it is not. */
    const sloping = ([nx, ny, nz]: readonly [number, number, number]): void => {
      const c = b.crest!, m = c.length / 3, ring = roofRing(b), steep = ny < GLAZED, k = P.length / 4, tri = earcut(ring, [], 2); let id = -bi - 1;
      if (steep) { const h = Math.hypot(nx, nz), dx = nz / h, dz = -nx / h, along = Array.from({ length: m }, (_, i) => ring[i * 2]! * dx + ring[i * 2 + 1]! * dz), lo = Math.min(...along), at = along.indexOf(lo), q = (id = lid++) * WALL_WORDS; wf[q] = ring[at * 2]!; wf[q + 1] = ring[at * 2 + 1]!; wf[q + 2] = dx; wf[q + 3] = dz; wf[q + 4] = Math.max(...along) - lo; wu[q + 5] = bi; wf[q + 9] = ny; }
      for (let i = 0; i < m; i++) P.push(c[i * 3]!, c[i * 3 + 1]!, c[i * 3 + 2]!, id);
      for (let t = 0; t < tri.length; t += 3) {
        let [i0, i1, i2] = [tri[t]!, tri[t + 1]!, tri[t + 2]!]; const g = (i: number) => c.slice(i * 3, i * 3 + 3); if ((ring[i1 * 2]! - ring[i0 * 2]!) * (ring[i2 * 2 + 1]! - ring[i0 * 2 + 1]!) - (ring[i2 * 2]! - ring[i0 * 2]!) * (ring[i1 * 2 + 1]! - ring[i0 * 2 + 1]!) > 0) [i1, i2] = [i2, i1];
        const [p, q, s] = [g(i0), g(i1), g(i2)]; I.push(k + i0, k + i1, k + i2); tri3(p, q, s, steep ? PrimKind.Wall : PrimKind.Roof, steep ? id : bi); rasterTri(height, p[0]!, p[1]!, p[2]!, q[0]!, q[1]!, q[2]!, s[0]!, s[1]!, s[2]!);
      }
    };

    const rings = [b.outer, ...(b.holes ?? [])], plan = bi < near && glazedGround(b) ? planLobbies(b, (e) => byEdge.get(`${bi}:${e}`)) : null;
    rings.forEach((r, ri) => {
      const n = r.length / 2;
      for (let e = 0; e < n; e++) {
        const j = (e + 1) % n, x0 = r[e * 2]!, z0 = r[e * 2 + 1]!, x1 = r[j * 2]!, z1 = r[j * 2 + 1]!;
        const L = Math.hypot(x1 - x0, z1 - z0), w = wid++, q = w * WALL_WORDS;
        wf[q] = x0; wf[q + 1] = z0; wf[q + 2] = L > 0 ? (x1 - x0) / L : 1; wf[q + 3] = L > 0 ? (z1 - z0) / L : 0; wf[q + 4] = L; wu[q + 5] = bi;
        const front = ri === 0 && b.frontage.includes(e);
        const here = front ? byEdge.get(`${bi}:${e}`) : undefined, start = shops.length;
        if (here) shops.push(...here.sort((a, c) => a.s.u0 - c.s.u0).slice(0, 63));
        wu[q + 6] = ((front ? 1 : 0) | (ri === 0 ? packBalconies(balconiesOf(b, e, L)) : 0) | (ri === 0 && b.row ? homeOf(b, e) << 29 : 0)) >>> 0; wu[q + 7] = shops.length > start ? ((start << 6) | (shops.length - start)) >>> 0 : packFloor(ri === 0 ? groundFloor(b, e, L, front) : null); const l = ri === 0 ? plan?.get(e)?.slice(0, 63) : undefined; if (l) { plans.push([q + 8, lobbies.length, l.length]); lobbies.push(...l); }
        if (ri === 0 && (b.crest || b.foot)) { leaning(e, j, w); continue; }
        if (L < 0.02 || b.y1 <= b.y0) continue;
        const k = P.length / 4;
        // a parapet that stands against a house next door, as high or higher: from the roof one would see both in one plane, so it stands a little further in
        const edge = roofs[bi] ? b.y1 : roofLevel(b), ox = -(z1 - z0) / L, oz = (x1 - x0) / L, flush = edge < b.y1 - 0.1 && edge > b.y0 && [0.5, 0.12, 0.88].some((t) => beside(bi, edge, b.y1, x0 + (x1 - x0) * t + ox * 0.15, z0 + (z1 - z0) * t + oz * 0.15)), top = flush ? edge : b.y1;
        P.push(x0, b.y0, z0, w, x1, b.y0, z1, w, x1, top, z1, w, x0, top, z0, w);
        I.push(k, k + 1, k + 2, k, k + 2, k + 3);
        if (flush) { const ix = ox * -0.04, iz = oz * -0.04, m = k + 4; P.push(x0 + ix, edge - 0.05, z0 + iz, w, x1 + ix, edge - 0.05, z1 + iz, w, x1 + ix, b.y1, z1 + iz, w, x0 + ix, b.y1, z0 + iz, w); I.push(m, m + 1, m + 2, m, m + 2, m + 3); }
        if (b.y0 > 2 && [0.2, 0.8].some((t) => roofed(bi, b.y0, x0 + (x1 - x0) * t + ((z1 - z0) / L) * 0.3, z0 + (z1 - z0) * t - ((x1 - x0) / L) * 0.3))) { // stands on another roof: reach down behind its parapet, a little inside so that flush walls do not fight
          const ix = ((z1 - z0) / L) * 0.04, iz = (-(x1 - x0) / L) * 0.04, m = P.length / 4; P.push(x0 + ix, b.y0 - 1, z0 + iz, w, x1 + ix, b.y0 - 1, z1 + iz, w, x1 + ix, b.y0, z1 + iz, w, x0 + ix, b.y0, z0 + iz, w); I.push(m, m + 1, m + 2, m, m + 2, m + 3);
        }
        prims.push(x0, b.y0, z0, x1 - x0, 0, z1 - z0, 0, b.y1 - b.y0, 0, primFlags(true, PrimKind.Wall), w);
      }
    });
    const pitched = roofs[bi];
    if (pitched) {
      const t = pitched.tris, k = P.length / 4; for (let i = 0; i < t.length; i += 3) { P.push(t[i]!, t[i + 1]!, t[i + 2]!, -bi - 1 - (pitched.parts?.[Math.floor(i / 9)] ?? 0) * PART_STEP); I.push(k + i / 3); }
      for (let i = 0; i < (pitched.solid === undefined ? t.length : pitched.solid * 9); i += 9) { prims.push(t[i]!, t[i + 1]!, t[i + 2]!, t[i + 3]! - t[i]!, t[i + 4]! - t[i + 1]!, t[i + 5]! - t[i + 2]!, t[i + 6]! - t[i]!, t[i + 7]! - t[i + 1]!, t[i + 8]! - t[i + 2]!, primFlags(false, PrimKind.Roof), bi); rasterTri(height, t[i]!, t[i + 1]!, t[i + 2]!, t[i + 3]!, t[i + 4]!, t[i + 5]!, t[i + 6]!, t[i + 7]!, t[i + 8]!); }
      return;
    }
    const slope = slopeOf(b); if (slope) { sloping(slope); return; }
    const top = roofLevel(b), rim = lidOf(b);
    // roof cap
    const flat = roofRing(b).slice(), hi: number[] = [];
    for (const h of b.holes ?? []) { hi.push(flat.length / 2); flat.push(...h); }
    const tri = earcut(flat, hi, 2), k = P.length / 4, under = b.y0 > 2.5 ? flat.length / 2 : 0; // raised parts also need a soffit
    for (let i = 0; i < flat.length; i += 2) P.push(flat[i]!, top, flat[i + 1]!, -bi - 1);
    const foot = b.crest ? b.outer : flat; if (under) for (let i = 0; i < flat.length; i += 2) P.push(foot[i]!, b.y0, foot[i + 1]!, -bi - 1);
    for (let t = 0; t < tri.length; t += 3) {
      let a = tri[t]!, c = tri[t + 1]!, d = tri[t + 2]!;
      const ax = flat[a * 2]!, az = flat[a * 2 + 1]!, bx = flat[c * 2]!, bz = flat[c * 2 + 1]!, dx = flat[d * 2]!, dz = flat[d * 2 + 1]!;
      if ((bx - ax) * (dz - az) - (dx - ax) * (bz - az) > 0) { const s = c; c = d; d = s; }
      I.push(k + a, k + c, k + d); if (under) I.push(k + under + a, k + under + d, k + under + c);
      prims.push(ax, top, az, bx - ax, 0, bz - az, dx - ax, 0, dz - az, primFlags(false, PrimKind.Roof), bi);
      rasterTri(height, ax, rim, az, bx, rim, bz, dx, rim, dz);
    }
  });

  for (const [word, first, n] of plans) wu[word] = (((shops.length + first) << 6) | n) >>> 0; // their records follow those of the shops
  const chunks: CityMesh[] = [];
  for (const [key, { p, i }] of parts) {
    const min: [number, number, number] = [Infinity, Infinity, Infinity], max: [number, number, number] = [-Infinity, -Infinity, -Infinity];
    for (let v = 0; v < p.length; v += 4) for (let q = 0; q < 3; q++) { const c = p[v + q]!; if (c < min[q]!) min[q] = c; if (c > max[q]!) max[q] = c; }
    chunks.push({ positions: new Float32Array(p), indices: new Uint32Array(i), min, max, far: key < 0 });
  }
  const number = new Map(list.map((b, i) => [b, i])); return { buildings: list.slice(0, near), bldg, walls, shops, lobbies, wallCount: wid, chunks, height, roll: { kept: new Uint32Array(kept), eaves: Float64Array.from({ length: near }, (_, i) => roofs[i]?.eave ?? NaN), shops: Uint32Array.from(shops, (p) => p.i), lobbies: Uint32Array.from(lobbies, (l) => number.get(l.b)!) } };
}

/** Max-blend a triangle into the height field (conservative enough at 1.25 m texels). */
/** Writes a triangle into the height field, where it is higher than what is there; with `dig` in any case. */
export function rasterTri(h: Float32Array, ax: number, ay: number, az: number, bx: number, by: number, bz: number, cx: number, cy: number, cz: number, dig = false): void {
  const T = HF_TEXEL, ox = WORLD.minX, oz = WORLD.minZ;
  const det = (bx - ax) * (cz - az) - (cx - ax) * (bz - az);
  if (Math.abs(det) < 1e-6) return;
  const x0 = Math.max(0, Math.floor((Math.min(ax, bx, cx) - ox) / T - 0.5)), x1 = Math.min(HF_W - 1, Math.ceil((Math.max(ax, bx, cx) - ox) / T - 0.5));
  const z0 = Math.max(0, Math.floor((Math.min(az, bz, cz) - oz) / T - 0.5)), z1 = Math.min(HF_H - 1, Math.ceil((Math.max(az, bz, cz) - oz) / T - 0.5));
  const E = 1e-3, A = cz - az, B = bz - az, C = A - B, wide = x1 - x0 > 3, a = wide && Math.abs(A) > 1e-6, b = wide && Math.abs(B) > 1e-6, c = wide && Math.abs(C) > 1e-6, d = det > 0;
  for (let j = z0; j <= z1; j++) {
    const z = oz + (j + 0.5) * T, q = z - az; let lo = -Infinity, hi = Infinity, x: number; // where the row enters the triangle and leaves it; the test below still decides, a square more on either side
    if (a) { x = ((cx - ax) * q - E * det) / A; if (A > 0 === d) { if (x > lo) lo = x; } else if (x < hi) hi = x; }
    if (b) { x = ((bx - ax) * q + E * det) / B; if (B > 0 !== d) { if (x > lo) lo = x; } else if (x < hi) hi = x; }
    if (c) { x = ((1 + E) * det - q * (bx - cx)) / C; if (C > 0 !== d) { if (x > lo) lo = x; } else if (x < hi) hi = x; }
    const from = Math.max(x0, Math.ceil((lo + ax - ox) / T - 0.5) - 1), to = Math.min(x1, Math.floor((hi + ax - ox) / T - 0.5) + 1);
    for (let i = from; i <= to; i++) {
      const x = ox + (i + 0.5) * T;
      const u = ((x - ax) * (cz - az) - (cx - ax) * (z - az)) / det, v = ((bx - ax) * (z - az) - (x - ax) * (bz - az)) / det;
      if (u < -1e-3 || v < -1e-3 || u + v > 1.001) continue;
      const y = ay + u * (by - ay) + v * (cy - ay), k = j * HF_W + i;
      if (dig || y > h[k]!) h[k] = y;
    }
  }
}
