/**
 * What the map and the shape of the ground say about every spot of the Don Valley: wood, scrub, meadow or mown lawn, how far the next road, path and water are, and whether anything may grow there at all.
 * tools/valley/woods.ts scatters trees and bushes by it, tools/valley/meadow.ts writes down how high the grass stands. Woods, scrub, meadows, water and paths: © OpenStreetMap contributors, ODbL.
 */
import type { StreetsFile } from '../../src/shared/city-types.ts';
import { WORLD } from '../../src/shared/geo-ref.ts';
import { LEVELS } from '../../src/shared/riverdale-park.ts';
import { V_BOX, valleyAt, valleyNow } from '../../src/shared/valley.ts';
import { areas } from '../data/streets-ground.ts';
import { loadOsm, wayLine } from '../data/streets-osm.ts';
import { buffer, diff, disc, Field, fromPath, inter, offset, polySet, tidy, union, type Line } from '../data/streets-geom.ts';
import { baked } from '../lib/where.ts';
import { valleyMask } from './mesh.ts';

/** What stays free of trunks beside a road, and of everything beside a road, a path and a railway. */
const ROADSIDE = 4.4, VERGE = 1.5, PATH = 1.3, RAILSIDE = 3.4;
/** Parks that nobody mows. The others are lawns with trees. */
const WILD_PARKS = /Brick Works|Lower Don|Todmorden Mills|Moore Park Ravine|Crothers|Taylor Creek|Ravine|Greenbelt|Cottonwood|Charles Sauriol|Milne|Rainbow|Warden|Wetland|Marsh/i;

const hollow = await valleyMask(), osm = await loadOsm(), s = (await Bun.file(baked('streets.json')).json()) as StreetsFile;
const box = polySet([[[V_BOX.minX, WORLD.minZ, WORLD.maxX, WORLD.minZ, WORLD.maxX, WORLD.maxZ, V_BOX.minX, WORLD.maxZ]]]), near = (p: ReturnType<typeof areas>) => inter(union(...p.map((a) => a.set)), box), land = (pick: (t: Record<string, string>) => boolean) => near(areas(osm, pick));
const woods = land((t) => t.natural === 'wood' || t.landuse === 'forest'), rough = land((t) => t.natural === 'scrub' || t.natural === 'wetland'), meadow = land((t) => t.natural === 'grassland' || t.landuse === 'meadow' || t.landuse === 'brownfield'), wet = land((t) => t.natural === 'water' || !!t.water || t.waterway === 'riverbank');
/** Looked after by somebody: mown, planted, paved or built on. */
const lawns = diff(land((t) => (t.leisure === 'park' && !WILD_PARKS.test(t.name ?? '')) || /^(cemetery|recreation_ground|village_green)$/.test(t.landuse ?? '') || /^(golf_course|garden|playground|dog_park|track|sports_centre|schoolyard)$/.test(t.leisure ?? '')), woods, rough, meadow);
/** The same, but only where the ground is level and as high as the streets: nobody takes a mower up the banks of the parkway, down beside it or behind a works yard. */
const level = diff(land((t) => /^(grass|residential|commercial|retail|industrial|religious|farmland|construction)$/.test(t.landuse ?? '') || /^(school|university|college|hospital|parking)$/.test(t.amenity ?? '')), woods, rough, meadow);
const hard = union(land((t) => t.leisure === 'pitch' || t.leisure === 'track' || t.leisure === 'swimming_pool' || t.amenity === 'parking' || !!t.building), polySet(LEVELS.map((l) => [[...l.ring]])));
/** Pitches where one plays on grass, which is most of them down here: not those of asphalt or plastic. */
const fields = land((t) => t.leisure === 'pitch' && /soccer|baseball|softball|cricket|rugby|football|hockey|frisbee|multi/.test(t.sport ?? 'multi') && !/artificial|asphalt|concrete|tartan|clay|sand|rubber|acrylic/.test(t.surface ?? ''));
/** The bare half of a ball diamond, around the corner where the batter stands: the one right angle between two long sides. */
const infields = inter(union(...areas(osm, (t) => t.leisure === 'pitch' && /baseball|softball/.test(t.sport ?? '')).flatMap((a) => {
  const p = tidy(a.set, 1.5)[0]; if (!p) return []; const l = fromPath(p); let n = l.length / 2; const at = (i: number): [number, number] => [l[((i + n) % n) * 2]!, l[((i + n) % n) * 2 + 1]!], long = (i: number): number => Math.hypot(at(i + 1)[0] - at(i)[0], at(i + 1)[1] - at(i)[1]);
  for (let i = 0; i < n; i++) if (long(i) < 9 && long(i - 1) > 32 && long(i + 1) > 32) { const [a, b] = at(i), [c, d] = at(i + 1), k = ((i + 1) % n) * 2; l[k] = (a + c) / 2; l[k + 1] = (b + d) / 2; l.splice(i * 2, 2); n--; } // (behind the batter many of them are cut off a little)
  const good = Array.from({ length: n }, (_, i) => { const [x, z] = at(i), [a, b] = at(i - 1), [c, d] = at(i + 1), u = Math.hypot(a - x, b - z), v = Math.hypot(c - x, d - z), turn = Math.acos(((a - x) * (c - x) + (b - z) * (d - z)) / (u * v)); return { x, z, side: turn > 1.1 && turn < 2.0 ? Math.min(u, v) : 0 }; }).filter((q) => q.side > 32).sort((q, r) => r.side - q.side);
  return good.length && good[0]!.side > 1.2 * (good[1]?.side ?? 0) ? [disc(good[0]!.x, good[0]!.z, Math.min(27, good[0]!.side * 0.45), 24)] : [];
})), fields);

const low = s.edges.filter((e) => e.elev), paths: Line[] = osm.ways.filter((w) => /^(footway|path|cycleway|track|steps|service|pedestrian)$/.test(w.tags.highway ?? '')).map((w) => wayLine(osm, w)).filter((l) => l.length >= 4), rails: Line[] = (s.tracks ?? []).filter((t) => t.kind !== 'trail').map((t) => t.pts);
const feet = union(...(s.power ?? []).flatMap((l) => Array.from({ length: l.pts.length / 2 }, (_, i) => disc(l.pts[i * 2]!, l.pts[i * 2 + 1]!, 5))), ...(s.masts ?? []).map(([x, , z]) => disc(x, z, 1.1)), ...(s.gantries ?? []).map(([x, z]) => disc(x!, z!, 1.4)));
const asphalt = union(...low.map((e) => buffer([e.pts], e.width / 2, 'square')), buffer(s.edges.filter((e) => !e.elev && e.cls !== 'pedestrian').map((e) => e.pts), 7)), base = diff(inter(hollow, box), asphalt, buffer(paths, PATH), buffer(rails, RAILSIDE), feet, offset(hard, 1.5));
/** Where a trunk may stand; where anything may grow. */
const trunkland = new Field(diff(base, offset(asphalt, ROADSIDE), buffer(rails, 5.2))), freeland = new Field(diff(base, offset(asphalt, VERGE))), soaked = new Field(offset(wet, 0.1));
/** The Don as it was dug (river.ts) is narrower in places than on the map, where the parkway takes room from it: what lies above its water there is bank. */
const reaches = (valleyNow()?.river ?? []).flatMap((r) => Array.from({ length: r.length / 5 }, (_, i) => [r[i * 5]!, r[i * 5 + 1]!, r[i * 5 + 2]!, Math.max(r[i * 5 + 3]!, r[i * 5 + 4]!) + 14] as const)), stream = new Map<string, (typeof reaches)[number][]>(); for (const q of reaches) for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const id = `${Math.floor(q[0] / 60) + i},${Math.floor(q[1] / 60) + j}`; (stream.get(id) ?? stream.set(id, []).get(id)!).push(q); }
const dry = (x: number, z: number, more: number): boolean => { let best = Infinity, level = 0; for (const [u, v, y, r] of stream.get(`${Math.floor(x / 60)},${Math.floor(z / 60)}`) ?? []) { const d = Math.hypot(u - x, v - z); if (d < r && d < best) { best = d; level = y; } } return best < Infinity ? valleyAt(x, z) > level + more : !soaked.inside(x, z); };
const trunks = { inside: (x: number, z: number): boolean => trunkland.inside(x, z) && dry(x, z, 0.7) }, free = { inside: (x: number, z: number): boolean => freeland.inside(x, z) && dry(x, z, 0.12) };
const wood = new Field(woods), scrub = new Field(rough), open = new Field(meadow), lawnAt = new Field(lawns), levelAt = new Field(level), shore = new Field(wet), kerb = new Field(asphalt), track = Field.lines(paths), signs = (s.boards ?? []).map((b) => [b[0], b[2]] as const);

const steep = (x: number, z: number): number => Math.hypot(valleyAt(x + 3, z) - valleyAt(x - 3, z), valleyAt(x, z + 3) - valleyAt(x, z - 3)) / 6;
const mown = { inside: (x: number, z: number): boolean => (lawnAt.inside(x, z) && steep(x, z) < 0.24 && kerb.near(x, z, 14).d > 13) || (levelAt.inside(x, z) && steep(x, z) < 0.13 && valleyAt(x, z) > -2) };

/** The strip of grass between the two directions of the parkway, or between it and a ramp: mown, nothing grows there. */
const strip = (x: number, z: number): boolean => { const on = (a: number, way: number): boolean => [3, 6, 9, 12].some((r) => kerb.inside(x + Math.cos(a) * r * way, z + Math.sin(a) * r * way)); return kerb.near(x, z, 12).d < 12 && [0, 1, 2, 3, 4, 5].some((k) => on((k * Math.PI) / 6, 1) && on((k * Math.PI) / 6, -1)) && steep(x, z) < 0.3; };

/** Smooth noise, 0..1, hills about `size` metres apart: it makes one patch a thicket and the next one a meadow. */
const cell = (i: number, j: number, k: number): number => { let h = (i * 374761393 + j * 668265263 + k * 1274126177) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const hills = (x: number, z: number, size: number, k: number): number => { const u = x / size, v = z / size, i = Math.floor(u), j = Math.floor(v), f = u - i, g = v - j, a = f * f * (3 - 2 * f), b = g * g * (3 - 2 * g); return (cell(i, j, k) * (1 - a) + cell(i + 1, j, k) * a) * (1 - b) + (cell(i, j + 1, k) * (1 - a) + cell(i + 1, j + 1, k) * a) * b; };
const patch = (x: number, z: number, size: number, k: number): number => hills(x, z, size, k) * 0.65 + hills(x, z, size * 0.41, k + 7) * 0.35, step = (a: number, b: number, v: number): number => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

export { asphalt, dry, feet, fields, free, hard, hills, hollow, infields, kerb, low, mown, open, patch, paths, rails, s as streets, scrub, shore, signs, steep, step, strip, track, trunks, wood, woods };
