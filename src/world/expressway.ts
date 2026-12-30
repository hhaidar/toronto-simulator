/**
 * What holds the Gardiner up, what divides it and what lights it. Where bents, barriers and lamps stand is worked out beforehand, with everything in
 * view that a column could be in the way of (tools/data/viaduct.ts); here they only get their shape.
 */
import { Geo, m4 } from '../core/geo.ts';
import { defineMaterial, M } from '../core/materials.ts';
import type { PropSpec } from '../models/props/kit.ts';
import type { StreetsFile } from '../shared/city-types.ts';
import { within } from '../sim/util.ts';
import { VALLEY } from '../shared/valley.ts';
import { height, highMasts, parkwaySteel, YELLOW } from './parkway.ts';
import { highBridges, type Column } from './spans.ts';
import { queenBridge } from './queen-bridge.ts';
import { donBridges } from './don-bridges.ts';
import { railArches } from './rail-arches.ts';
import { valleyMarks } from './valley-marks.ts';
import { wayBridges } from './valley-ways.ts';
import { BARRIER_HIGH as HIGH, BARRIER_TOP as TOP, Elevated } from './ramps.ts';

/** Concrete that ages where it stands: wgsl/piers.wgsl reads in uv which bent a place belongs to and where on it, see `beamUv` and `legUv`. */
const BENT = defineMaterial('road.bent', { color: [0.6, 0.585, 0.545], rough: 0.9, tex: 'concrete_wall' }), BARRIER = defineMaterial('road.barrier', { color: [0.62, 0.61, 0.58], rough: 0.88, tex: 'concrete_wall' });
export interface Structure { x: number; z: number; geo: Geo }
const CH = 240, /** half a column, thickness of a beam */ LEG = 0.6, BEAM = 1.3;

/** Which side of a box a corner belongs to, 0 to 3 around it, and how far along that side it lies. Bevels go with one of their neighbours. */
function around(g: Geo, i: number): [side: number, along: number] {
  const nx = g.nrm[i * 3]!, nz = g.nrm[i * 3 + 2]!, x = g.pos[i * 3]!, z = g.pos[i * 3 + 2]!; return Math.abs(nz) >= Math.abs(nx) ? (nz >= 0 ? [0, x] : [2, -x]) : nx >= 0 ? [1, -z] : [3, z];
}
/** A beam: u = 64 * (number of the bent % 32) + 32 + metres from its middle, going on around its ends; v = metres below its top (across the underside it goes on), + 4 * (1 + half its length in tenths of a metre). */
function beamUv(g: Geo, bent: number, half: number, top: number, deep: number): Geo {
  const u0 = 64 * (bent % 32) + 32, v0 = 4 * (Math.round(half * 10) + 1) + 0.05;
  for (let i = 0; i < g.pos.length / 3; i++) { const [side] = around(g, i), ny = g.nrm[i * 3 + 1]!, end = side & 1; g.uv[i * 2] = u0 + (ny < -0.8 || !end ? g.pos[i * 3]! : (side === 1 ? 1 : -1) * (half + 0.65 + g.pos[i * 3 + 2]!)); g.uv[i * 2 + 1] = v0 + (ny < -0.8 ? deep + 0.65 + g.pos[i * 3 + 2]! : top - g.pos[i * 3 + 1]!); }
  return g;
}
/** A pillar: u = 64 * (number of the bent % 32) + 8 * leg + 1 + metres around it, v = -1 - metres below the beam. */
function legUv(g: Geo, bent: number, leg: number, under: number): Geo {
  for (let i = 0; i < g.pos.length / 3; i++) { const [side, a] = around(g, i); g.uv[i * 2] = 64 * (bent % 32) + 8 * leg + 1 + side * LEG * 2 + Math.max(0.002, Math.min(LEG * 2 - 0.002, a + LEG)); g.uv[i * 2 + 1] = -1 - Math.max(0, under - g.pos[i * 3 + 1]!); }
  return g;
}
/** The lamps of the expressway stand 45 m apart beside three lanes: stronger heads that throw their light further along the road than those of a street. */
export const MAST_LIGHT: PropSpec['lights'] = [{ pos: [0, 8.74, -2.72], color: [1, 0.91, 0.79], intensity: 78, range: 44, dir: [0, -1, 0], cone: 1.36, wide: true }];
/** Geometry by squares of the map, column circles for the walker, lamps [x, y, z, yaw]. */
export function buildExpressway(s: StreetsFile): { parts: Structure[]; columns: Column[]; lamps: [number, number, number, number][] } {
  const cells = new Map<string, Structure>(), columns: Column[] = [];
  const at = (x: number, z: number) => { const i = Math.floor(x / CH), j = Math.floor(z / CH), k = `${i},${j}`; let c = cells.get(k); if (!c) cells.set(k, (c = { x: (i + 0.5) * CH, z: (j + 0.5) * CH, geo: new Geo() })); return c; };
  for (const [bent, [x, z, nx, nz, top, b0, b1, ...legs]] of ((s.bents ?? []) as [number, number, number, number, number, number, number, ...number[]][]).entries()) {
    const c = at(x, z), px = x - c.x, pz = z - c.z, yaw = Math.atan2(-nz, nx), deep = Math.min(BEAM, top * 0.45), under = top - deep;
    c.geo.append(beamUv(new Geo().use(BENT).bevelBox(0, top - deep / 2, 0, b1 - b0, deep, 1.3, 0.08), bent, (b1 - b0) / 2, top, deep), m4.trs([px + nx * (b0 + b1) / 2, 0, pz + nz * (b0 + b1) / 2], yaw));
    // (the bents were placed where the survey shows no track; a gap in it that services.ts has closed since then stays free as well)
    for (const [leg, o] of legs.entries()) { if (s.tram.some((l) => within(l, x + nx * o, z + nz * o, 2.3))) continue; c.geo.append(legUv(new Geo().use(BENT).bevelBox(0, under / 2, 0, LEG * 2, under, LEG * 2, 0.12), bent, leg, under), m4.trs([px + nx * o, 0, pz + nz * o], yaw)); columns.push([x + nx * o, z + nz * o, LEG + 0.15]); }
  }
  // the barrier: 0.6 m wide at its foot, 0.86 m high, steeper from a hand's width above the road
  const side: [number, number][] = [[0.3, 0], [0.3, 0.08], [0.17, 0.33], [TOP, HIGH]], roads = VALLEY ? new Elevated(s) : null;
  /** Where one of the two roads lies lower it is a wall down to that one: how far below its foot it begins. */
  const down = (x: number, y: number, z: number): number => { let low = roads ? -1.2 : 0; roads?.each(x, z, (r, i) => { const ax = r.x[i]!, az = r.z[i]!, dx = r.x[i + 1]! - ax, dz = r.z[i + 1]! - az, L = r.len[i]!, t = ((x - ax) * dx + (z - az) * dz) / (L * L); if (t < -0.02 || t > 1.02 || Math.abs((x - ax) * dz - (z - az) * dx) / L > r.half + 2.7) return; const by = height(r, i, Math.max(0, Math.min(1, t))) - y; if (by > -2) low = Math.min(low, by - 0.3); }); return low; };
  for (const q of s.barriers ?? []) { const l: number[] = [], h: number[] = [], foot: number[] = []; for (let i = 0; i < q.length; i += 3) { l.push(q[i]!, q[i + 2]!); h.push(q[i + 1]!); foot.push(down(q[i]!, q[i + 1]!, q[i + 2]!)); } let run = 0; for (let i = 2; i < l.length; i += 2) {
    const x0 = l[i - 2]!, z0 = l[i - 1]!, dx = l[i]! - x0, dz = l[i + 1]! - z0, L = Math.hypot(dx, dz) || 1, c = at((x0 + l[i]!) / 2, (z0 + l[i + 1]!) / 2), g = c.geo.use(BARRIER), u0 = run % 366, uv = (a: number, b: number): [[number, number], [number, number], [number, number], [number, number]] => [[u0, a], [u0 + L, a], [u0 + L, b], [u0, b]], nx = -dz / L, nz = dx / L, n0 = i > 2 ? miter(l, i - 2) : [nx, nz], n1 = i + 2 < l.length ? miter(l, i) : [nx, nz];
    const p = (end: number, o: number, y: number): [number, number, number] => { const n = end ? n1 : n0; if (!y) y = foot[i / 2 - 1 + end]!; return [(end ? l[i]! : x0) + n[0]! * o - c.x, h[i / 2 - 1 + end]! + y, (end ? l[i + 1]! : z0) + n[1]! * o - c.z]; };
    for (const q of [1, -1]) for (let k = 0; k < 3; k++) { const [a, ya] = side[k]!, [b, yb] = side[k + 1]!, A = p(0, a * q, ya), B = p(1, a * q, ya), C = p(1, b * q, yb), D = p(0, b * q, yb), low = k ? ya : Math.min(foot[i / 2 - 1]!, foot[i / 2]!); if (q > 0) g.quad(A, B, C, D, uv(low, yb)); else { const [a, b, c, d] = uv(low, yb); g.quad(B, A, D, C, [b, a, d, c]); } } run += L;
    g.quad(p(0, TOP, HIGH), p(1, TOP, HIGH), p(1, -TOP, HIGH), p(0, -TOP, HIGH), uv(HIGH, HIGH + 2 * TOP));
    if (i === 2 || i + 2 === l.length) for (const end of i === 2 && l.length === 4 ? [0, 1] : [i === 2 ? 0 : 1]) { const f = side.map(([o, y]) => p(end, o, y)), b = side.map(([o, y]) => p(end, -o, y)); for (let k = 0; k < 3; k++) if (end) g.quad(f[k]!, b[k]!, b[k + 1]!, f[k + 1]!); else g.quad(b[k]!, f[k]!, f[k + 1]!, b[k + 1]!); }
  } }
  if (roads) { parkwaySteel(s, at, columns); highBridges(at, columns); queenBridge(at, columns); donBridges(s, roads, at, columns); railArches(at, columns); highMasts(s, at, columns); wayBridges(s, at, columns); valleyMarks(s, at, columns); }
  for (const [x, y, z] of s.barrels ?? []) { const c = at(x, z), p = (h: number): [number, number, number] => [x - c.x, y + h, z - c.z]; c.geo.use(YELLOW).cylinder(p(0), p(0.86), 0.4, 0.45, 14, false).use(M.plasticBlack).cylinder(p(0.86), p(0.95), 0.47, 0.44, 14, 'top'); }
  // steel for the signs: a post on a bracket outside the parapet, and two tubes with struts between them over the lanes
  for (const [x, z, nx, nz, o, end, foot, top, far] of (s.gantries ?? []) as [number, number, number, number, number, number, number, number, number?][]) {
    const c = at(x + nx * o, z + nz * o), g = c.geo.use(M.galvanised), p = (u: number, y: number): [number, number, number] => [x + nx * u - c.x, y, z + nz * u - c.z];
    if (o === end) { g.cylinder(p(o, foot - (o ? 0.5 : 0.02)), p(o, top), 0.045, 0.045, 8); continue; }
    if (far !== undefined) { // a frame over one direction: two posts, and between them a lattice of tubes, four along it and struts on every side
      const lift = 0.55, deep = 0.5, q = (u: number, y: number, v: number): [number, number, number] => [x + nx * u + nz * v - c.x, y, z + nz * u - nx * v - c.z]; for (const [u, f] of [[o, foot], [end, far]] as const) { columns.push([x + nx * u, z + nz * u, 0.3]); for (const v of [-deep, deep]) g.cylinder(q(u, f - 0.6, v), q(u, top + lift + 0.12, v), 0.12, 0.11, 10); for (let y = Math.max(foot, far) + 1.2; y < top; y += 1.5) g.cylinder(q(u, y, -deep), q(u, y + 0.9, deep), 0.045, 0.045, 6, false); }
      const L = o - end, n = Math.round(L / 1.2); for (const v of [-deep, deep]) for (const h of [-lift, lift]) g.cylinder(q(o, top + h, v), q(end, top + h, v), 0.065, 0.065, 8); for (let k = 0; k < n; k++) { const a = o - (L * k) / n, b = o - (L * (k + 1)) / n, s1 = k & 1 ? lift : -lift; for (const v of [-deep, deep]) g.cylinder(q(a, top + s1, v), q(b, top - s1, v), 0.03, 0.03, 6, false); for (const h of [-lift, lift]) g.cylinder(q(a, top + h, k & 1 ? deep : -deep), q(b, top + h, k & 1 ? -deep : deep), 0.03, 0.03, 6, false); }
      continue;
    }
    if (VALLEY) columns.push([x + nx * o, z + nz * o, 0.34]); g.cylinder(p(o, foot - 1.2), p(o, top + 0.75), 0.24, 0.18, 14); g.cylinder(p(o - 0.55, foot - 0.75), p(o, foot - 0.75), 0.16, 0.16, 8); g.cylinder(p(o - 0.55, foot - 0.25), p(o, foot - 0.25), 0.16, 0.16, 8);
    for (const h of [-0.42, 0.42]) g.cylinder(p(o, top + h), p(end, top + h), 0.09, 0.07, 10);
    const n = Math.max(2, Math.round((o - end) / 1.3)); for (let k = 0; k < n; k++) { const a = o - ((o - end) * k) / n, b = o - ((o - end) * (k + 1)) / n; g.cylinder(p(a, top + (k & 1 ? 0.42 : -0.42)), p(b, top + (k & 1 ? -0.42 : 0.42)), 0.035, 0.035, 6, false); }
  }
  return { parts: [...cells.values()].filter((c) => c.geo.triangleCount > 0), columns, lamps: s.masts ?? [] };
}
/** Vector to the right of a line at one of its inner points, long enough that the edge of a band stays parallel to the line. */
function miter(l: number[], i: number): [number, number] {
  const ax = l[i]! - l[i - 2]!, az = l[i + 1]! - l[i - 1]!, bx = l[i + 2]! - l[i]!, bz = l[i + 3]! - l[i + 1]!, a = Math.hypot(ax, az) || 1, b = Math.hypot(bx, bz) || 1, x = -(az / a + bz / b), z = ax / a + bx / b, k = 2 / Math.max(1, x * x + z * z); return [x * k, z * k];
}
