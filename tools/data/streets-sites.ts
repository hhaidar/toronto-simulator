/**
 * Things that take room away from the pavement: stairs to the subway, fenced building sites with their cranes, and the
 * terraces of cafés. Stairs and sites are laid out before the walking lines, so people go round them; terraces after.
 */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { BuildingsFile, ShopKind } from '../../src/shared/city-types.ts';
import { METRO_OPEN, type MetroFile, type MetroStation } from '../../src/shared/metro.ts';
import type { PropId } from '../../src/shared/prop-ids.ts';
import type { Crosswalk } from './streets-cross.ts';
import type { CityFeature } from './streets-fetch.ts';
import type { Network } from './streets-graph.ts';
import { areas, type Ground } from './streets-ground.ts';
import type { Osm } from './streets-osm.ts';
import { RISING } from '../../src/models/props/rising-plan.ts';
import { Field, PointGrid, diff, offset, polySet, setArea, toPolys, union, yawOf, type Paths } from './streets-geom.ts';
import { downtown } from '../../src/shared/sheets.ts';

/** Rectangle about a centre; (dx, dz) points along its length. */
export const box = (x: number, z: number, dx: number, dz: number, halfLen: number, halfWide: number): Paths => {
  const c = (a: number, b: number): [number, number] => [x + dx * halfLen * a - dz * halfWide * b, z + dz * halfLen * a + dx * halfWide * b];
  return polySet([[[...c(-1, -1), ...c(1, -1), ...c(1, 1), ...c(-1, 1)]]]);
};

// ---------------------------------------------------------------- subway stairs

/** Half size of the `subway_entrance` prop with a little air around it. */
const STAIR_L = 2.75, STAIR_W = 1.05;
export interface Stairs { x: number; z: number; yaw: number; /** the mapped entrance */ node: number; /** what it stands on, and what it keeps people from walking on */ body: Paths; block: Paths; /** stairs that really lead down (metro.json): the app builds them, no model is put there */ real?: true }

/** Entrances in the pavement (most others are doors in buildings): parallel to the kerb, steps leading down towards the junction. */
export function subwayStairs(o: Osm, net: Network, g: Ground, walks: Crosswalk[]): Stairs[] {
  const out: Stairs[] = [], roadF = new Field(g.road), wallF = new Field(g.buildings), paved = diff(union(g.sidewalk, g.plaza), offset(g.buildings, 0.2)), ends = walks.flatMap((c) => [c.L, c.R]);
  o.nodes.forEach((n, node) => {
    const t = n.tags; if (t.railway !== 'subway_entrance' || /^-/.test(t.level ?? '') || /^-/.test(t.layer ?? '') || /via PATH/.test(t.name ?? '') || wallF.inside(n.x, n.z) || wallF.near(n.x, n.z, 1).d < 0.6) return;
    const k = roadF.near(n.x, n.z, 16); if (k.d > 15 || out.some((q) => Math.hypot(q.x - n.x, q.z - n.z) < 14)) return;
    const s = roadF.seg, i = k.seg * 4, l = Math.hypot(s[i + 2]! - s[i]!, s[i + 3]! - s[i + 1]!) || 1; let ax = (s[i + 2]! - s[i]!) / l, az = (s[i + 3]! - s[i + 1]!) / l;
    // open away from the junction: the platforms are below it
    let J = net.nodes[0]!, jd = Infinity; for (const q of net.nodes) { const d = Math.hypot(q.x - k.x, q.z - k.z); if (q.ground && d < jd) { jd = d; J = q; } }
    if (ax * (k.x - J.x) + az * (k.z - J.z) < 0) { ax = -ax; az = -az; }
    let nx = -az, nz = ax; if (roadF.inside(k.x + nx * 0.3, k.z + nz * 0.3)) { nx = -nx; nz = -nz; }
    for (const slide of [0, 1.5, 3, 4.5, 6, 8, 10, 12, 14, -1.5, -3]) {
      const q = roadF.near(k.x + ax * slide + nx * 1.6, k.z + az * slide + nz * 1.6, 6); if (q.d > 5) continue;
      const cx = q.x + nx * (STAIR_W + 0.5), cz = q.z + nz * (STAIR_W + 0.5), body = box(cx, cz, ax, az, STAIR_L, STAIR_W);
      if (setArea(diff(body, paved)) > 0.05 || ends.some((e) => Math.abs((e[0] - cx) * ax + (e[1] - cz) * az) < STAIR_L + 2 && Math.abs((e[0] - cx) * nx + (e[1] - cz) * nz) < 3.5)) continue;
      // two people must still get past between the parapet and the nearest wall
      let pass = 9; for (const a of [-1, -0.5, 0, 0.5, 1]) { const x = cx + ax * STAIR_L * a + nx * STAIR_W, z = cz + az * STAIR_L * a + nz * STAIR_W; pass = Math.min(pass, wallF.ray(x, z, nx, nz, 9)); } if (pass < 1.7) continue;
      const w = STAIR_W + 0.7; out.push({ x: cx, z: cz, yaw: yawOf(ax, az), node, body, block: box(cx - nx * (w - STAIR_W), cz - nz * (w - STAIR_W), ax, az, STAIR_L, w) }); break;
    }
  });
  return out;
}

/** The parapet round an opening with stairs, and how much of the pavement before its upper end stays free for those who come and go. */
const PARAPET = 0.25, APRON = 1.6;
/** Stations that are open, laid out by tools/data/metro.ts, which has to run first. */
const openStations = (): MetroStation[] => { const p = join(import.meta.dir, '../../public/data/metro.json'); return existsSync(p) ? (JSON.parse(readFileSync(p, 'utf8')) as MetroFile).stations.filter((s) => METRO_OPEN.includes(s.id)) : []; };
/** Their openings in the pavement. */
export const realPits = (): number[][] => openStations().flatMap((s) => s.entrances.map((e) => e.pit));
export function realStairs(): Stairs[] {
  return openStations().flatMap((s) => s.entrances.map((e): Stairs => {
    const f = s.flights[e.flight]!, l = f.open / 2, x = f.x + f.dx * l, z = f.z + f.dz * l; return { x, z, yaw: yawOf(f.dx, f.dz), node: -1, real: true, body: box(x + f.dx * (PARAPET / 2), z + f.dz * (PARAPET / 2), f.dx, f.dz, l + PARAPET / 2, f.width / 2 + PARAPET), block: box(x, z, f.dx, f.dz, l + 0.6, f.width / 2 + 0.7) };
  }));
}
/** Where no pole, tree or bin may stand: the opening and the way to its first step. */
export const apron = (s: Stairs): Paths => union(offset(s.body, 0.35), offset(s.block, APRON - 0.7));

// ---------------------------------------------------------------- building sites

type Put = [id: PropId, x: number, z: number, yaw: number];
const PANEL = 2.4;

/** Fenced, but nothing is going up: the store yard of the towers at One Yonge. */
const STORES: [number, number][] = downtown([[419, 454]]);
/** Painted hoarding around every empty site, a gate with barriers, and a crane where there is room for one. */
export function buildSites(sites: Paths[], built: BuildingsFile | undefined, road: Field): Put[] {
  const out: Put[] = [], tall = built ? new Field(union(polySet(built.buildings.filter((b) => b.y1 > 44).map((b) => [b.outer])))) : null;
  for (const site of sites) for (const poly of toPolys(site, 200)) {
    const r = poly.outer, n = r.length / 2, inside = new Field(site);
    // lorries come in from the street: the longest side that has one in front of it
    let gate = 0, best = 0;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, dx = r[j * 2]! - r[i * 2]!, dz = r[j * 2 + 1]! - r[i * 2 + 1]!, L = Math.hypot(dx, dz) || 1, mx = (r[i * 2]! + r[j * 2]!) / 2, mz = (r[i * 2 + 1]! + r[j * 2 + 1]!) / 2;
      const street = road.near(mx, mz, 14).d < 14 && Math.min(road.ray(mx, mz, -dz / L, dx / L, 9), road.ray(mx, mz, dz / L, -dx / L, 9)) < 9, score = L * (street ? 10 : 1); if (score > best) { best = score; gate = i; }
    }
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, x0 = r[i * 2]!, z0 = r[i * 2 + 1]!, L = Math.hypot(r[j * 2]! - x0, r[j * 2 + 1]! - z0); if (L < 0.7) continue;
      const dx = (r[j * 2]! - x0) / L, dz = (r[j * 2 + 1]! - z0) / L, m = Math.max(1, Math.round(L / PANEL)), step = L / m;
      let ox = -dz, oz = dx; if (inside.inside(x0 + dx * L / 2 + ox * 0.2, z0 + dz * L / 2 + oz * 0.2)) { ox = -ox; oz = -oz; }
      const open = i === gate && m > 6 ? m >> 1 : -1;
      for (let k = 0; k < m; k++) {
        const s = (k + 0.5) * step, x = x0 + dx * s, z = z0 + dz * s; if (k === open || k === open + 1) continue;
        // neighbouring panels overlap a little; a finger's breadth between them keeps their faces apart
        const lift = -0.12 + (k & 1) * 0.02; out.push(['hoarding', x + ox * lift, z + oz * lift, yawOf(ox, oz)]);
      }
      if (open >= 0) {
        const s = (open + 1) * step, x = x0 + dx * s, z = z0 + dz * s; for (const a of [-1.15, 1.15]) out.push(['barrier', x + dx * a - ox * 0.5, z + dz * a - oz * 0.5, yawOf(ox, oz)]);
        for (const a of [-2.9, -1.4, 1.5, 3]) out.push(['cone', x + dx * a + ox * 0.55, z + dz * a + oz * 0.55, a]);
      }
    }
    if (setArea(site) < 480 || !tall || STORES.some(([x, z]) => inside.inside(x, z))) continue;
    // the crane stands deep inside the site and is parked where its jib is clear of the towers
    let cx = 0, cz = 0, room = 0; for (let i = 0; i < r.length; i += 2) { cx += r[i]! / n; cz += r[i + 1]! / n; }
    { const mx = cx, mz = cz; for (let a = -40; a <= 40; a += 2) for (let b = -40; b <= 40; b += 2) if (inside.inside(mx + a, mz + b)) { const d = inside.near(mx + a, mz + b, 30).d; if (d > room + 0.01) { room = d; cx = mx + a; cz = mz + b; } } }
    if (room < 5) continue;
    for (let k = 0; k < 24; k++) {
      const a = 0.35 + k * 2.618, fx = -Math.sin(a), fz = -Math.cos(a); let clear = !tall.inside(cx, cz);
      for (let s = -18; s <= 54 && clear; s += 2) for (const w of [-3, 0, 3]) if (tall.inside(cx + fx * s - fz * w, cz + fz * s + fx * w)) clear = false;
      if (clear) { out.push(['tower_crane', cx, cz, a]); break; }
    }
  }
  return out;
}

/** The same boards right in front of the ground floor of towers that are going up; the pavement keeps its width. */
export function boards(road: Field, wall: Field): Put[] {
  const out: Put[] = [];
  for (const { foot: r } of RISING) for (let i = 0; i < r.length; i += 2) {
    const j = (i + 2) % r.length, L = Math.hypot(r[j]! - r[i]!, r[j + 1]! - r[i + 1]!), m = Math.round(L / PANEL); if (m < 1) continue; const dx = (r[j]! - r[i]!) / L, dz = (r[j + 1]! - r[i + 1]!) / L, nx = -dz, nz = dx;
    for (let k = 0; k < m; k++) {
      const s = ((k + 0.5) * L) / m, x = r[i]! + dx * s, z = r[i + 1]! + dz * s, d = wall.ray(x + nx * 3, z + nz * 3, -nx, -nz, 6), off = 3.1 - d + (k & 1) * 0.02;
      if (d < 6 && Math.abs(3 - d) < 1.2 && road.ray(x + nx, z + nz, nx, nz, 14) < 14) out.push(['hoarding', x + nx * off, z + nz * off, yawOf(nx, nz)]);
    }
  }
  return out;
}

const BAY = 2.1;
/** Covered walkways along the street fronts of buildings that are really going up. (The map still calls Celeste at Richmond and George a building site; its scaffolds are gone.) */
export function scaffolds(o: Osm, road: Field, wall: Field, free: (x: number, z: number, r: number, wall: number) => boolean): Put[] {
  const out: Put[] = [], fronts = [...areas(o, (t) => t.building === 'construction').filter((a) => a.id !== 'w1531245402').map((a) => a.set), ...RISING.filter((r) => r.foot.length).map((r) => polySet([[r.foot]]))];
  for (const a of fronts) for (const { outer: r } of toPolys(a, 100)) for (let i = 0; i < r.length; i += 2) {
    const j = (i + 2) % r.length, L = Math.hypot(r[j]! - r[i]!, r[j + 1]! - r[i + 1]!), m = Math.floor((L - 0.6) / BAY); if (m < 3) continue;
    // rings run counter-clockwise seen from above: outside is on the right
    const dx = (r[j]! - r[i]!) / L, dz = (r[j + 1]! - r[i + 1]!) / L, nx = -dz, nz = dx; let row: Put[] = [];
    const flush = () => { if (row.length >= 3) out.push(...row); row = []; };
    // one straight row, as far out as the wall sticks out
    const at = (k: number): [number, number] => { const s = L / 2 + (k - (m - 1) / 2) * BAY; return [r[i]! + dx * s, r[i + 1]! + dz * s]; };
    let face = -Infinity; for (let k = 0; k < m; k++) { const [x, z] = at(k), d = wall.ray(x + nx * 3, z + nz * 3, -nx, -nz, 6); if (d < 6) face = Math.max(face, 3 - d); } if (face < -2 || face > 2.5) continue;
    for (let k = 0; k < m; k++) {
      const [bx, bz] = at(k), x = bx + nx * (face + 0.95), z = bz + nz * (face + 0.95);
      if (road.ray(x, z, nx, nz, 14) < 14 && [-0.55, 0.55].every((s) => free(x + dx * s, z + dz * s, 0.8, 0.02))) row.push(['scaffold', x, z, yawOf(nx, nz)]); else flush();
    }
    flush();
  }
  return out;
}

// ---------------------------------------------------------------- cafés

const FOOD = new Set<ShopKind>(['cafe', 'restaurant', 'fastfood', 'bar', 'bakery']);
export interface Kit {
  /** Is a round thing of radius r clear here of roads, walls, other things and of the walking lines' full width? */
  free(x: number, z: number, r: number, wall: number): boolean;
  put(id: PropId, x: number, z: number, yaw: number, r?: number): void;
  R(): number;
}

/** Licensed terraces from the City's register, set out in front of the shop they belong to; chalk boards at some other doors. */
export function terraces(licences: CityFeature[], b: BuildingsFile, k: Kit): number {
  interface Front { b: number; x: number; z: number; dx: number; dz: number; nx: number; nz: number; w: number; used: boolean }
  const fronts: Front[] = [], grid = new PointGrid<number>(16);
  for (const s of b.shops) {
    if (!FOOD.has(s.kind)) continue; const r = b.buildings[s.b]?.outer; if (!r) continue; const n = r.length / 2, i = s.e % n, j = (i + 1) % n;
    const x0 = r[i * 2]!, z0 = r[i * 2 + 1]!, L = Math.hypot(r[j * 2]! - x0, r[j * 2 + 1]! - z0); if (L < 1.5) continue;
    // rings run counter-clockwise seen from above, so outside is on the right of the edge
    const dx = (r[j * 2]! - x0) / L, dz = (r[j * 2 + 1]! - z0) / L, u = (s.u0 + s.u1) / 2, x = x0 + dx * u, z = z0 + dz * u;
    grid.add(x, z, fronts.length); fronts.push({ b: s.b, x, z, dx, dz, nx: -dz, nz: dx, w: s.u1 - s.u0, used: false });
  }
  let tables = 0;
  const terrace = (f: Front): number => {
    const half = Math.max(2.2, Math.min(5.5, f.w / 2)); let made = 0;
    for (const off of [1.12, 1.5]) {
      for (let s = -half + 1; s <= half - 0.8; s += 2.25) {
        const x = f.x + f.dx * s + f.nx * off, z = f.z + f.dz * s + f.nz * off; if (!k.free(x, z, 0.92, 0.05)) continue;
        k.put('patio_set', x, z, yawOf(f.nx, f.nz) + (k.R() - 0.5) * 0.5, 1.0); if (made % 2 === 0 || k.R() < 0.4) k.put('patio_umbrella', x, z, k.R() * 0.4, 0); made++;
      }
      if (made) break;
    }
    return made;
  };
  for (const c of licences) {
    const p = c.pts?.[0]; if (!p) continue;
    // the register gives the middle of the lot: the terrace belongs to the nearest food shop that has none yet
    const near = [...grid.within(p[0], p[1], 34)].filter((q) => !fronts[q.v]!.used).sort((q, r) => q.d - r.d || q.v - r.v);
    for (const q of near.slice(0, 5)) { const made = terrace(fronts[q.v]!); if (made) { fronts[q.v]!.used = true; tables += made; break; } }
  }
  const board = new Set<number>(); // one to a building
  for (const f of fronts) {
    if (k.R() > (f.used ? 0.6 : 0.25) || board.has(f.b)) continue; const s = (k.R() < 0.5 ? -1 : 1) * Math.min(1.6, f.w * 0.3), x = f.x + f.dx * s + f.nx * 0.55, z = f.z + f.dz * s + f.nz * 0.55;
    if (k.free(x, z, 0.32, 0.02)) { k.put('sandwich_board', x, z, yawOf(f.dx, f.dz) + (k.R() - 0.5) * 0.5, 0.35); board.add(f.b); }
  }
  return tables;
}
