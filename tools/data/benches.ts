/**
 * Turns the benches that stand by themselves the right way round, and gives those that the map knows as a block of stone or concrete without a back that look (2, `stone_bench`).
 *
 *   SHEET=valley bun tools/data/benches.ts [--dry]        once the ways are final: after valley/clear.ts. Running it again changes nothing.
 *
 * streets-place.ts turns a bench to the path beside it. That leaves a few without a direction, which all look north: no path within twelve metres, or it was laid later; and some look at the end of a path or at its bend,
 * askew to everything around them. Here a bench looks where the map says it does (`direction`), one that is mapped as a line stands along that line, and all others stand square to the nearest path.
 * Where they are and what they are made of: © OpenStreetMap contributors (ODbL).
 */
import type { StreetsFile } from '../../src/shared/city-types.ts';
import { bearingToWorldDir } from '../../src/shared/geo-ref.ts';
import { Field, PointGrid, polysToSet, r2, r3, yawOf } from './streets-geom.ts';
import { loadOsm, wayLine, type Tags } from './streets-osm.ts';
import { baked } from '../lib/where.ts';

const path = baked('streets.json'), s = (await Bun.file(path).json()) as StreetsFile, osm = await loadOsm(), N = s.walkNodes;
const ways = Field.lines(s.walkEdges.filter((e) => e.kind !== 1).map((e) => [N[e.a]!.x, N[e.a]!.z, N[e.b]!.x, N[e.b]!.z])), road = new Field(polysToSet(s.road));
const mapped = new PointGrid<Tags>(4); for (const n of osm.nodes) if (n.tags.amenity === 'bench') mapped.add(n.x, n.z, n.tags);
const rows = Field.lines(osm.ways.filter((w) => w.tags.amenity === 'bench').map((w) => wayLine(osm, w)));
const WIND = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];
/** Yaw of somebody who looks where the tag says, or null. */
const told = (t: string | undefined): number | null => { if (!t) return null; const k = WIND.indexOf(t.trim().toUpperCase()), deg = k >= 0 ? k * 22.5 : /^\d+(\.\d+)?$/.test(t.trim()) ? Number(t) : NaN; if (deg !== deg) return null; const [x, z] = bearingToWorldDir(deg); return yawOf(x, z); };
type Hit = ReturnType<Field['near']>;
/** Square to a line, looking at it; at its end not at the end but as if it went on. */
const square = (f: Field, h: Hit, x: number, z: number): number => { const [ax, az, bx, bz] = [0, 1, 2, 3].map((k) => f.seg[h.seg * 4 + k]!) as [number, number, number, number], l = Math.hypot(bx - ax, bz - az) || 1, nx = -(bz - az) / l, nz = (bx - ax) / l, e = (h.x - x) * nx + (h.z - z) * nz; return Math.abs(e) < 0.25 * h.d ? yawOf(h.x - x, h.z - z) : yawOf(nx * Math.sign(e), nz * Math.sign(e)); };
const apart = (a: number, b: number): number => Math.abs(((a - b + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
let told_ = 0, along = 0, faced = 0, squared = 0, blocks = 0, moved = 0, left = 0, n = 0;
for (const f of s.furniture) {
  if (f[0] !== 'bench' || f[4] === 1) continue; n++; const [, x, z, yaw] = f, m = mapped.nearest(x, z, 2.6), t = m?.v ?? {}, none = yaw === 0; let way = ways.near(x, z, 12);
  if (m && t.backrest === 'no' && /stone|concrete|granite|marble/.test(t.material ?? '')) {
    if (f[4] !== 2) { f[4] = 2; blocks++; }
    // one that is mapped on a path stands at its edge, on that side
    const on = ways.near(m.x, m.z, 0.94); if (on.seg >= 0) { const [ax, az, bx, bz] = [0, 1, 2, 3].map((k) => ways.seg[on.seg * 4 + k]!) as [number, number, number, number], l = Math.hypot(bx - ax, bz - az) || 1, nx = -(bz - az) / l, nz = (bx - ax) / l, side = (m.x - on.x) * nx + (m.z - on.z) * nz < 0 ? -1 : 1, px = r2(on.x + nx * side * 0.95), pz = r2(on.z + nz * side * 0.95); if (!road.inside(px, pz) && road.near(px, pz, 0.6).d > 0.6) { const turn = r3(yawOf(-nx * side, -nz * side)); if (Math.hypot(px - x, pz - z) > 0.02 || apart(turn, yaw) > 0.01) { f[1] = px; f[2] = pz; f[3] = turn; moved++; } continue; } }
  }
  const says = told(t.direction); if (says !== null) { if (apart(says, yaw) > 0.05) { f[3] = r3(says); told_++; } continue; }
  if (none) {
    const row = rows.near(x, z, 1.6); if (row.seg >= 0) { const [ax, az, bx, bz] = [0, 1, 2, 3].map((k) => rows.seg[row.seg * 4 + k]!) as [number, number, number, number], to = ways.near(x, z, 40), l = Math.hypot(bx - ax, bz - az) || 1, nx = -(bz - az) / l, nz = (bx - ax) / l, e = to.seg >= 0 ? (to.x - x) * nx + (to.z - z) * nz : 1; f[3] = r3(yawOf(nx * (e < 0 ? -1 : 1), nz * (e < 0 ? -1 : 1))) || 0.001; along++; continue; }
    if (way.seg < 0) way = ways.near(x, z, 45); const edge = way.seg < 0 ? road.near(x, z, 60) : way; if (edge.seg < 0) { left++; continue; } f[3] = r3(square(way.seg < 0 ? road : ways, edge, x, z)) || 0.001; faced++; continue;
  }
  // it looks exactly at the end of the nearest path: that is what streets-place.ts does, and it stands askew
  if (m && way.seg >= 0 && way.d > 0.05 && apart(yaw, yawOf(way.x - x, way.z - z)) < 0.02) { const want = square(ways, way, x, z); if (apart(want, yaw) > 0.06) { f[3] = r3(want); squared++; } }
}
if (!process.argv.includes('--dry')) await Bun.write(path, JSON.stringify(s));
console.log(`${n} benches: ${told_} look where the map says, ${along} stand along their line, ${faced} face the nearest path, ${squared} stand square to it now, ${blocks} are blocks of stone (${moved} moved to the edge of their path), ${left} left as they were`);
