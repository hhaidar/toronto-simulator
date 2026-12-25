/**
 * Everything that grows wild in the Don Valley: public/data/valley/woods.bin, read by src/world/woods.ts.
 *   SHEET=valley bun tools/valley/woods.ts        after streets.ts
 * Where woods, scrub, meadows, water and paths are comes from the map (© OpenStreetMap contributors, ODbL). The plants in them are scattered, since nobody has counted those, but by what photographs of the valley
 * show: tall trees inside a wood, at its edge younger ones with leaves down to the ground and thickets in front of them, both reaching to the guide rail of the parkway and to the water; in the open, thickets with
 * rough grass between them; mown lawns only where the map has a lawn, a pitch or a park that is looked after.
 */
import type { StreetsFile } from '../../src/shared/city-types.ts';
import { rng } from '../../src/core/geo.ts';
import { WORLD } from '../../src/shared/geo-ref.ts';
import { valley, valleyAt, valleyNow, spanned, type ValleyFile } from '../../src/shared/valley.ts';
import { PLACES } from '../../src/app/places.ts';
import { sideAt } from '../../src/shared/valley-side.ts';
import { CELL, PLANT, WOODS_V } from '../../src/shared/wild.ts';
import { areas } from '../data/streets-ground.ts';
import { loadOsm, wayLine } from '../data/streets-osm.ts';
import { buffer, closing, diff, disc, dropSmall, Field, fromPath, inter, offset, polySet, setArea, shoelace, tidy, union, type Line } from '../data/streets-geom.ts';
import { baked } from '../lib/where.ts';
import { brush, viewAt } from './ledges.ts';
import { valleyMask } from './mesh.ts';

/** Metres between two tall trees, two plants of a thicket, two tufts of grass; south of `SHORELINE` the lake and the harbour begin. */
const APART = 8.9, THICK = 3.7, TUFT = 2.7, SHORELINE = 3700;
/** What stays free of trunks beside a road, and of everything beside a road, a path and a railway. */
const ROADSIDE = 4.4, VERGE = 1.5, PATH = 1.3, RAILSIDE = 3.4;
/** Parks that nobody mows. The others are lawns with trees. */
const WILD_PARKS = /Brick Works|Lower Don|Todmorden Mills|Moore Park Ravine|Crothers|Taylor Creek|Ravine|Greenbelt|Cottonwood|Charles Sauriol|Milne|Rainbow|Warden|Wetland|Marsh/i;

const hollow = await valleyMask(), osm = await loadOsm(), s = (await Bun.file(baked('streets.json')).json()) as StreetsFile, R = rng(4187);
const box = polySet([[[WORLD.minX, WORLD.minZ, WORLD.maxX, WORLD.minZ, WORLD.maxX, WORLD.maxZ, WORLD.minX, WORLD.maxZ]]]), near = (p: ReturnType<typeof areas>) => inter(union(...p.map((a) => a.set)), box), land = (pick: (t: Record<string, string>) => boolean) => near(areas(osm, pick));
const woods = land((t) => t.natural === 'wood' || t.landuse === 'forest'), rough = land((t) => t.natural === 'scrub' || t.natural === 'wetland'), meadow = land((t) => t.natural === 'grassland' || t.landuse === 'meadow' || t.landuse === 'brownfield'), wet = land((t) => t.natural === 'water' || !!t.water || t.waterway === 'riverbank');
/** Looked after by somebody: mown, planted, paved or built on. */
const lawns = diff(land((t) => (t.leisure === 'park' && !WILD_PARKS.test(t.name ?? '')) || /^(cemetery|recreation_ground|village_green)$/.test(t.landuse ?? '') || /^(golf_course|garden|playground|dog_park|track|sports_centre|schoolyard)$/.test(t.leisure ?? '')), woods, rough, meadow);
/** The same, but only where the ground is level and as high as the streets: nobody takes a mower up the banks of the parkway, down beside it or behind a works yard. */
const level = diff(land((t) => /^(grass|residential|commercial|retail|industrial|religious|farmland|construction)$/.test(t.landuse ?? '') || /^(school|university|college|hospital|parking)$/.test(t.amenity ?? '')), woods, rough, meadow);
const hard = land((t) => t.leisure === 'pitch' || t.leisure === 'track' || t.leisure === 'swimming_pool' || t.amenity === 'parking' || !!t.building);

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

/** So high may something get at most below or beside a bridge. */
const decks = low.flatMap((e) => { const q: [number, number, number, number][] = []; for (let i = 0; i < e.elev!.length; i++) if (e.elev![i]! - valleyAt(e.pts[i * 2]!, e.pts[i * 2 + 1]!) > 1.5) q.push([e.pts[i * 2]!, e.pts[i * 2 + 1]!, e.width / 2 + 5, e.elev![i]!]); return q; });
/** Where visitors arrive down in the valley (the list of places) nothing grows, and in front of them only what they can look over. */
const seats = PLACES.filter((p) => valleyAt(p.x, p.z) < -1 && !spanned(p.x, p.z)).map((p) => ({ x: p.x, z: p.z, eye: valleyAt(p.x, p.z) + 1.65, fx: -Math.sin(p.yaw), fz: -Math.cos(p.yaw) }));
const openTo = (x: number, z: number): number => { let top = Infinity; for (const p of seats) { const dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz); if (d < 5) return -Infinity; if (d < 75 && (dx * p.fx + dz * p.fz) / d > 0.8) top = Math.min(top, p.eye - 0.45); } return top; };
const ceiling = (x: number, z: number, y: number): number => { let top = [[0, 0], [5, 0], [-5, 0], [0, 5], [0, -5]].some(([a, b]) => spanned(x + a!, z + b!)) ? -2.5 - y : 99; top = Math.min(top, viewAt(x, z) - y, openTo(x, z) - y); for (const [u, v, r, h] of decks) if (Math.hypot(u - x, v - z) < r + 4) top = Math.min(top, h - 2.5 - y); return top; };
/** Smooth noise, 0..1, hills about `size` metres apart: it makes one patch a thicket and the next one a meadow. */
const cell = (i: number, j: number, k: number): number => { let h = (i * 374761393 + j * 668265263 + k * 1274126177) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const hills = (x: number, z: number, size: number, k: number): number => { const u = x / size, v = z / size, i = Math.floor(u), j = Math.floor(v), f = u - i, g = v - j, a = f * f * (3 - 2 * f), b = g * g * (3 - 2 * g); return (cell(i, j, k) * (1 - a) + cell(i + 1, j, k) * a) * (1 - b) + (cell(i, j + 1, k) * (1 - a) + cell(i + 1, j + 1, k) * a) * b; };
const patch = (x: number, z: number, size: number, k: number): number => hills(x, z, size, k) * 0.65 + hills(x, z, size * 0.41, k + 7) * 0.35, step = (a: number, b: number, v: number): number => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const inside = (x: number, z: number): boolean => x > WORLD.minX + 20 && x < WORLD.maxX - 20 && Math.abs(z) < WORLD.maxZ - 20;

const out: [x: number, z: number, high: number, kind: number, rnd: number][] = [], count: Record<string, number> = {};
const put = (what: string, x: number, z: number, high: number, kind: number, rnd: number): void => { out.push([x, z, high, kind, rnd]); count[what] = (count[what] ?? 0) + 1; };

// tall trees: in the woods, on the banks of the water, a few in the scrub and on the lawns
let W = Math.floor(WORLD.sizeX / APART), H = Math.floor(WORLD.sizeZ / APART);
for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
  const a = R(), b = R(), c = R(), d = R(), e = R(), x = WORLD.minX + (i + 0.1 + 0.8 * a + (j & 1) * 0.5) * APART, z = WORLD.minZ + (j + 0.1 + 0.8 * b) * APART; if (!inside(x, z) || !trunks.inside(x, z) || strip(x, z)) continue;
  const inWood = wood.inside(x, z), y = valleyAt(x, z), bank = shore.near(x, z, 14).d < 13, bushy = !inWood && scrub.inside(x, z), lawn = !inWood && !bushy && mown.inside(x, z), clump = patch(x, z, 46, 1);
  if (!inWood && d > (lawn ? (bank ? 0.4 : 0.045) : bank ? 0.72 : bushy ? 0.22 : open.inside(x, z) ? 0.05 : Math.max(0.68 * step(0.36, 0.6, clump), steep(x, z) > 0.16 ? 0.66 : 0))) continue;
  const rim = inWood && !Number.isFinite(wood.near(x, z, 7).d) ? 0 : 1, tall = 0.8 + 0.42 * patch(x, z, 90, 2) + 0.16 * (hills(x, z, 17, 3) - 0.5); // woods of one age beside older ones
  let kind: number = bank && c < 0.42 ? PLANT.willow : c > 0.965 ? PLANT.conifer : c > 0.925 ? PLANT.poplar : rim && c < (inWood ? 0.6 : 0.72) ? PLANT.young : PLANT.broad;
  let high = kind === PLANT.young ? 5.5 + 5 * e : kind === PLANT.willow ? 9 + 6 * e : (rim ? 9.5 : 13) * tall + 7.5 * e; if (lawn && kind === PLANT.young) kind = PLANT.broad;
  const top = ceiling(x, z, y); if (top < high) { if (top < 1.6) continue; high = Math.min(top, 4.5); kind = PLANT.shrub; } if (sideAt(x, z) < y) put(kind === PLANT.shrub ? 'shrubs' : 'trees', x, z, high, kind, c * 97);
}
// thickets: the coat of a wood, both sides of a road, banks, patches in the open; inside a wood only a little of it
W = Math.floor(WORLD.sizeX / THICK); H = Math.floor(WORLD.sizeZ / THICK); const T = rng(6121);
for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
  const a = T(), b = T(), c = T(), d = T(), e = T(), x = WORLD.minX + (i + 0.08 + 0.84 * a + (j & 1) * 0.5) * THICK, z = WORLD.minZ + (j + 0.08 + 0.84 * b) * THICK; if (!inside(x, z) || !free.inside(x, z)) continue;
  const inWood = wood.inside(x, z), road = kerb.near(x, z, 26).d, bank = shore.near(x, z, 9).d, way = track.near(x, z, 9).d, rim = wood.near(x, z, 12).d, lawn = !inWood && !scrub.inside(x, z) && mown.inside(x, z), clump = patch(x, z, 24, 4);
  const want = inWood ? Math.max(rim < 8 ? 0.86 : 0.1, road < 20 ? 0.8 : 0, way < 8 ? 0.5 : 0, bank < 7 ? 0.7 : 0) : lawn ? (bank < 6 ? 0.6 : road < 12 ? 0.22 * step(0.45, 0.6, clump) : rim < 3 ? 0.5 : 0) : scrub.inside(x, z) ? 0.8 : Math.max(bank < 7 ? 0.82 : 0, rim < 6 ? 0.85 : 0, (open.inside(x, z) ? 0.3 : 0.9) * step(0.26, 0.5, clump), steep(x, z) > 0.2 ? 0.86 : 0);
  if (d > want || strip(x, z)) continue; const y = valleyAt(x, z); if (sideAt(x, z) >= y) continue;
  // sumac makes stands of its own; a young tree needs room; whatever is close to a road stays low, and lower still where a sign has to be read
  const stand = patch(x, z, 34, 9); let kind = stand > 0.62 && !inWood && bank > 7 ? PLANT.sumac : c < (road < 7 ? 0 : inWood ? 0.3 : 0.24) ? PLANT.young : PLANT.shrub, high = kind === PLANT.young ? 4 + 4.2 * e : kind === PLANT.sumac ? 1.8 + 1.7 * e : 1.5 + 2.3 * e * (0.6 + 0.8 * clump) + (steep(x, z) > 0.2 ? 0.9 * a : 0);
  let top = ceiling(x, z, y); if (road < 9 && signs.some(([u, v]) => Math.hypot(u - x, v - z) < 32)) top = Math.min(top, 1.5); const reach = Math.min(road + 0.2, way + 0.7) / KIND_R(kind); high = Math.min(high, top, reach); if (high < 0.75) continue; if (kind === PLANT.young && high < 3.4) kind = PLANT.shrub; put(kind === PLANT.young ? 'young' : kind === PLANT.sumac ? 'sumac' : 'shrubs', x, z, high, kind, c * 131);
}
function KIND_R(kind: number): number { return kind === PLANT.young ? 0.4 : kind === PLANT.sumac ? 0.78 : 0.62; }
// rough grass, goldenrod and reeds, where they are seen from close by
W = Math.floor(WORLD.sizeX / TUFT); H = Math.floor(WORLD.sizeZ / TUFT); const G = rng(2741);
for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
  const a = G(), b = G(), c = G(), d = G(), x = WORLD.minX + (i + 0.05 + 0.9 * a + (j & 1) * 0.5) * TUFT, z = WORLD.minZ + (j + 0.05 + 0.9 * b) * TUFT; if (!inside(x, z) || !free.inside(x, z) || wood.inside(x, z) || strip(x, z)) continue;
  const road = kerb.near(x, z, 12).d, way = track.near(x, z, 5).d, bank = shore.near(x, z, 5).d; if (road > 11 && way > 5 && bank > 4.5 && !(open.inside(x, z) && c > 0.55)) continue; const lawn = mown.inside(x, z) && !scrub.inside(x, z); if (lawn && bank > 3) continue;
  const reeds = bank < 4.5 || patch(x, z, 40, 12) > 0.66; if (d > (reeds ? 0.85 : 0.85 * step(0.22, 0.42, patch(x, z, 13, 14)))) continue; const y = valleyAt(x, z); if (sideAt(x, z) >= y || ceiling(x, z, y) < 1.2) continue;
  put('grass', x, z, Math.min(reeds ? 1.5 + 1.1 * c : 0.65 + 0.75 * c, road < 3 ? 1.0 : 9), PLANT.grass, (reeds ? 0.5 : 0) * 31.9 + c * 15);
}
// beyond the band the side of the valley is wooded all the way down
W = Math.floor(WORLD.sizeX / APART); H = Math.floor(WORLD.sizeZ / APART); const Q = rng(977); for (let j = -8; j < H + 8; j++) for (let i = -8; i < W + 8; i++) {
  const a = Q(), b = Q(), c = Q(), e = Q(), x = WORLD.minX + (i + 0.12 + 0.76 * a + (j & 1) * 0.5) * APART, z = WORLD.minZ + (j + 0.12 + 0.76 * b) * APART, y = sideAt(x, z); if (y > -1.5 || y < valleyAt(x, z) + 0.3 || z > SHORELINE) continue;
  const young = c < 0.24, high = Math.min(young ? 5 + 4 * e : 10 + 9 * e, ceiling(x, z, y)); if (high < 1.6) continue; put('beyond', x, z, high, high < 4.5 ? PLANT.shrub : young ? PLANT.young : c > 0.95 ? PLANT.conifer : c > 0.92 ? PLANT.poplar : PLANT.broad, c * 97);
}
for (const [x, z] of brush(R)) { const y = valleyAt(x, z), high = Math.min(1.1 + 1.5 * R(), ceiling(x, z, y)); if (high > 0.7 && free.inside(x, z)) put('shrubs', x, z, high, PLANT.shrub, R() * 31); }

// the file: squares of CELL metres; in each of them first what is seen from afar, then the low plants. Every plant is four bytes: where in the square, how high, kind and shade
const tall = (p: (typeof out)[number]): boolean => p[3] < PLANT.shrub || p[3] === PLANT.young, bins = new Map<string, typeof out>(); for (const p of out) { const id = `${Math.floor(p[0] / CELL)},${Math.floor(p[1] / CELL)},${tall(p) ? 0 : 1}`; (bins.get(id) ?? bins.set(id, []).get(id)!).push(p); }
const keys = [...bins.keys()].map((k) => k.split(',').map(Number) as [number, number, number]).sort((p, q) => p[1] - q[1] || p[0] - q[0] || p[2] - q[2]), n = out.length, file = new ArrayBuffer(12 + keys.length * 8 + n * 4), v = new DataView(file); v.setUint32(0, WOODS_V, true); v.setUint32(4, keys.length, true); v.setUint32(8, n, true);
let at = 12 + keys.length * 8; keys.forEach(([i, j, k], o) => { const l = bins.get(`${i},${j},${k}`)!; v.setInt16(12 + o * 8, i, true); v.setInt16(14 + o * 8, j, true); v.setUint16(16 + o * 8, l.length, true); v.setUint16(18 + o * 8, k, true);
  for (const [x, z, h, kind, r] of l) { v.setUint8(at++, Math.floor(((x - i * CELL) / CELL) * 256)); v.setUint8(at++, Math.floor(((z - j * CELL) / CELL) * 256)); v.setUint8(at++, Math.min(255, Math.round(h * 9))); v.setUint8(at++, kind * 32 + (Math.floor(r) & 31)); } });
// where it is wood below the trees, for the look of the ground
const under = dropSmall(tidy(closing(inter(woods, hollow), 4, 'round'), 1.5), 300), rise = (await Bun.file(baked('rise.json')).json()) as { valley: ValleyFile }, outline = { in: [] as number[][], out: [] as number[][] };
for (const p of under) { const l = fromPath(p).map((v) => Math.round(v * 2) / 2); (shoelace(l) > 0 ? outline.in : outline.out).push(l); } rise.valley.woods = outline; await Bun.write(baked('rise.json'), JSON.stringify(rise));
await Bun.write(baked('woods.bin'), file); console.log(`${n} plants (${Object.entries(count).map(([k, v]) => `${v} ${k}`).join(', ')}) in ${(setArea(hollow) / 1e6).toFixed(1)} km² of valley, ${(file.byteLength / 1024).toFixed(0)} kB${valley ? '' : ' (no valley!)'}`);
