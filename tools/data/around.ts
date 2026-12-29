/**
 * The plan of the whole city in one small file, for the map on which one chooses where to start: public/data/toronto/around.json. It is there long before the street data, and stands in for them until then;
 * and where nothing is modelled, between Jarvis Street and the Don and on both sides of the parkway, it is all there is.
 *   SHEET=toronto bun tools/data/around.ts        data/raw/osm/Toronto.osm.pbf → around.json
 * Lines of the two regions are kept apart, with a rim, so that every street goes on from one into the other.
 */
import { join } from 'node:path';
import { beyond } from '../../src/shared/core.ts';
import type { StreetsFile } from '../../src/shared/city-types.ts';
import { WORLD } from '../../src/shared/geo-ref.ts';
import type { AroundFile } from '../../src/ui/around.ts';
import { bakedJson } from '../lib/read.ts';
import { baked } from '../lib/where.ts';
import { readOsm, type Tags } from './harbour-osm.ts';

const UNIT = 0.5, RIM = 24, OUT = 60, PBF = join(import.meta.dir, '../../data/raw/osm/Toronto.osm.pbf');
const box: [number, number, number, number] = [WORLD.minX - OUT, WORLD.minZ - OUT, WORLD.maxX + OUT, WORLD.maxZ + OUT];
/** Importance as in RANK of src/ui/citymap.ts, and 4 for the expressways. */ const RANK: Record<string, number> = { motorway: 4, trunk: 4, motorway_link: 1, trunk_link: 1, primary: 3, secondary: 3, primary_link: 1, secondary_link: 1, tertiary: 2, tertiary_link: 1, residential: 1, unclassified: 1, living_street: 1 };
const isPark = (t: Tags): boolean => /^(park|golf_course|nature_reserve|pitch|garden|common)$/.test(t.leisure ?? '') || /^(cemetery|recreation_ground|village_green|grass)$/.test(t.landuse ?? ''), isWood = (t: Tags): boolean => t.natural === 'wood' || t.landuse === 'forest' || t.natural === 'scrub', isWater = (t: Tags): boolean => t.natural === 'water' && t.water !== 'wastewater';
const osm = readOsm(PBF, box, (t, k) => (k === 'n' ? /^(neighbourhood|suburb|quarter)$/.test(t.place ?? '') && !!t.name : (!!t.highway && t.highway in RANK && t.area !== 'yes') || t.railway === 'rail' || isPark(t) || isWood(t) || isWater(t)));

type Line = number[]; type Where = (x: number, z: number) => boolean; const inBox: Where = (x, z) => x > box[0] && x < box[2] && z > box[1] && z < box[3], far: Where = (x, z) => beyond(x, z) > -RIM && inBox(x, z), near: Where = (x, z) => beyond(x, z) < 0 && inBox(x, z);
/** The pieces of a line that lie in one of the two regions. */
function pieces(p: Line, is: Where): Line[] {
  const out: Line[] = []; let now: Line = []; const put = (x: number, z: number): void => { if (is(x, z)) now.push(x, z); else { if (now.length > 3) out.push(now); now = []; } };
  for (let i = 0; i < p.length; i += 2) { if (i) { const x0 = p[i - 2]!, z0 = p[i - 1]!, dx = p[i]! - x0, dz = p[i + 1]! - z0, n = Math.floor(Math.hypot(dx, dz) / 8); for (let k = 1; k <= n; k++) put(x0 + (dx * k) / (n + 1), z0 + (dz * k) / (n + 1)); } put(p[i]!, p[i + 1]!); }
  if (now.length > 3) out.push(now); return out;
}
const off = (x: number, z: number, ax: number, az: number, bx: number, bz: number): number => { const dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(ax + dx * t - x, az + dz * t - z); };
/** Fewer corners, none of them more than `e` metres off. */
function coarse(p: Line, e: number): Line { const keep = new Uint8Array(p.length / 2); keep[0] = keep[keep.length - 1] = 1; const run = (a: number, b: number): void => { let m = -1, d = e; for (let i = a + 1; i < b; i++) { const v = off(p[i * 2]!, p[i * 2 + 1]!, p[a * 2]!, p[a * 2 + 1]!, p[b * 2]!, p[b * 2 + 1]!); if (v > d) { d = v; m = i; } } if (m > 0) { keep[m] = 1; run(a, m); run(m, b); } }; run(0, keep.length - 1); return p.filter((_, i) => keep[i >> 1]); }
/** A closed outline has no two ends to begin with: its first corner and the farthest from it. */
function ring(p: Line, e: number): Line { let r = p; if (r.length > 4 && r[0] === r[r.length - 2] && r[1] === r[r.length - 1]) r = r.slice(0, -2); const n = r.length / 2; let k = 0, d = 0; for (let i = 1; i < n; i++) { const q = Math.hypot(r[i * 2]! - r[0]!, r[i * 2 + 1]! - r[1]!); if (q > d) { d = q; k = i; } } if (!k) return []; const a = coarse(r.slice(0, k * 2 + 2), e), b = coarse([...r.slice(k * 2), r[0]!, r[1]!], e); return [...a, ...b.slice(2, -2)]; }
const area = (r: Line): number => { let a = 0; for (let i = 0, n = r.length; i < n; i += 2) { const j = (i + 2) % n; a += r[i]! * r[j + 1]! - r[j]! * r[i + 1]!; } return Math.abs(a / 2); };
/** First corner, then the way to each next one, in whole units. */
const dense = (p: Line): number[] => { const o: number[] = []; let x = 0, z = 0; for (let i = 0; i < p.length; i += 2) { const a = Math.round(p[i]! / UNIT), b = Math.round(p[i + 1]! / UNIT); if (i && a === x && b === z) continue; o.push(a - x, b - z); x = a; z = b; } return o; };

/** Pieces of the same street that meet end to end become one line: fewer of them, and room for a name. */
function joined(list: { key: string; pts: Line }[]): { key: string; pts: Line }[] {
  const at = (x: number, z: number, k: string) => `${k}|${Math.round(x * 10)},${Math.round(z * 10)}`, ends = new Map<string, number[]>(), gone = new Uint8Array(list.length), add = (k: string, i: number) => { const l = ends.get(k); if (l) l.push(i); else ends.set(k, [i]); };
  list.forEach(({ key, pts: p }, i) => { add(at(p[0]!, p[1]!, key), i); add(at(p[p.length - 2]!, p[p.length - 1]!, key), i); }); const flip = (p: Line): Line => { const r: Line = []; for (let i = p.length - 2; i >= 0; i -= 2) r.push(p[i]!, p[i + 1]!); return r; };
  const grow = (p: Line, key: string): Line => { for (;;) { const x = p[p.length - 2]!, z = p[p.length - 1]!, more = (ends.get(at(x, z, key)) ?? []).filter((i) => !gone[i]); if (more.length !== 1) return p; const i = more[0]!, q = list[i]!.pts, d = Math.hypot(q[0]! - x, q[1]! - z) < 0.2 ? q : flip(q); gone[i] = 1; p = p.concat(d.slice(2)); } };
  const out: { key: string; pts: Line }[] = []; list.forEach(({ key, pts }, i) => { if (gone[i]) return; gone[i] = 1; out.push({ key, pts: flip(grow(flip(grow(pts, key)), key)) }); }); return out;
}

const names: string[] = [], nameOf = (n: string | undefined): number => { if (!n) return 0; const i = names.indexOf(n); return i < 0 ? names.push(n) : i + 1; };
const ways = osm.ways.filter((w) => w.tags.highway && w.tags.highway in RANK && w.tags.tunnel !== 'yes' && w.pts.length > 3).map((w) => ({ key: `${RANK[w.tags.highway!]}|${RANK[w.tags.highway!]! > 1 && RANK[w.tags.highway!]! < 4 ? w.tags.name ?? '' : ''}`, pts: w.pts }));
const lines = joined(ways), of = (is: Where): number[][] => lines.flatMap(({ key, pts }) => { const [rank, name] = key.split('|') as [string, string]; return pieces(pts, is).map((p) => coarse(p, 1.2)).filter((p) => p.length > 3).map((p) => [Number(rank), nameOf(name), ...dense(p)]); }).sort((a, b) => a[0]! - b[0]!), roads = of(far), inner = of(near);
const rail = joined(osm.ways.filter((w) => w.tags.railway === 'rail' && !w.tags.service && w.tags.tunnel !== 'yes').map((w) => ({ key: '', pts: w.pts }))).flatMap(({ pts }) => pieces(pts, inBox).map((p) => dense(coarse(p, 1.2))));
/** All outlines of one kind; the plan paints them below everything else. */
const shapes = (is: (t: Tags) => boolean, e: number, least: number): number[][] => [...osm.ways.filter((w) => w.closed && is(w.tags)).map((w) => w.pts), ...osm.areas.filter((a) => is(a.tags)).flatMap((a) => a.rings)].filter((r) => r.length > 5 && area(r) > least && Array.from({ length: r.length / 2 }, (_, i) => inBox(r[i * 2]!, r[i * 2 + 1]!)).some(Boolean)).map((r) => ring(r, e)).filter((r) => r.length > 5).map(dense);
const hoods = osm.points.filter((p) => far(p.x, p.z) && beyond(p.x, p.z) > 40).map((p) => [p.tags.name!, Math.round(p.x), Math.round(p.z)] as [string, number, number]);
const lake = (await bakedJson<StreetsFile>('streets.json')).lake.flatMap((g) => [g.outer, ...(g.holes ?? [])]).filter((r) => area(r) > 400).map((r) => dense(ring(r, 2)));
const file: AroundFile = { version: 1, attribution: 'Map data © OpenStreetMap contributors, ODbL', unit: UNIT, names, roads, inner, lake, rail, parks: shapes(isPark, 2.5, 900), woods: shapes(isWood, 4, 2500), water: shapes(isWater, 2, 400), hoods };
const text = JSON.stringify(file); await Bun.write(baked('around.json'), text);
console.log(`${baked('around.json')}: ${roads.length} + ${inner.length} streets (${names.length} names), ${lake.length} shores, ${rail.length} tracks, ${file.parks.length} parks, ${file.woods.length} woods, ${file.water.length} waters, ${hoods.length} neighbourhoods, ${(text.length / 1024).toFixed(0)} KB, ${(Bun.gzipSync(text).length / 1024).toFixed(0)} KB gzipped`);
console.log(hoods.map((h) => h[0]).join(' · '));
