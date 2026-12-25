/**
 * The woods on the slopes of the Don Valley and the single trees on its floor: public/data/valley/woods.bin, read by src/world/woods.ts.
 *   SHEET=valley bun tools/valley/woods.ts        after streets.ts
 * Where woods, scrub, water and paths are comes from the map (© OpenStreetMap contributors, ODbL); the trees in them are scattered, since nobody has counted those.
 */
import type { StreetsFile } from '../../src/shared/city-types.ts';
import { rng } from '../../src/core/geo.ts';
import { WORLD } from '../../src/shared/geo-ref.ts';
import { valley, valleyAt, spanned, type ValleyFile } from '../../src/shared/valley.ts';
import { sideAt } from '../../src/shared/valley-side.ts';
import { areas } from '../data/streets-ground.ts';
import { loadOsm, wayLine } from '../data/streets-osm.ts';
import { buffer, closing, diff, disc, dropSmall, Field, fromPath, inter, offset, polySet, setArea, shoelace, tidy, union, type Line } from '../data/streets-geom.ts';
import { baked } from '../lib/where.ts';
import { brush, viewAt } from './ledges.ts';
import { valleyMask } from './mesh.ts';

/** Metres between two trees of a wood, share of trees on open ground, metres that stay free beside a road and a path. */
const APART = 9.4, OPEN = 0.045, ROADSIDE = 5.5, PATH = 1.9, RAILSIDE = 5.2, /** south of it the lake and the harbour begin */ SHORELINE = 3700;
const hollow = await valleyMask(), osm = await loadOsm(), s = (await Bun.file(baked('streets.json')).json()) as StreetsFile, R = rng(4187);
const box = polySet([[[WORLD.minX, WORLD.minZ, WORLD.maxX, WORLD.minZ, WORLD.maxX, WORLD.maxZ, WORLD.minX, WORLD.maxZ]]]), near = (p: ReturnType<typeof areas>) => inter(union(...p.map((a) => a.set)), box);
const woods = near(areas(osm, (t) => t.natural === 'wood' || t.landuse === 'forest')), wood = new Field(woods), scrub = new Field(near(areas(osm, (t) => t.natural === 'scrub' || t.natural === 'wetland'))), wet = near(areas(osm, (t) => t.natural === 'water' || !!t.water || t.waterway === 'riverbank'));
const low = s.edges.filter((e) => e.elev), paths: Line[] = osm.ways.filter((w) => /^(footway|path|cycleway|track|steps|service|pedestrian)$/.test(w.tags.highway ?? '')).map((w) => wayLine(osm, w)).filter((l) => l.length >= 4), rails: Line[] = (s.tracks ?? []).filter((t) => t.kind !== 'trail').map((t) => t.pts), feet = union(...(s.power ?? []).flatMap((l) => Array.from({ length: l.pts.length / 2 }, (_, i) => disc(l.pts[i * 2]!, l.pts[i * 2 + 1]!, 6))));
const pitch = near(areas(osm, (t) => t.leisure === 'pitch' || t.amenity === 'parking' || !!t.building)), bank = new Field(diff(offset(wet, 9), wet));
const free = new Field(diff(inter(hollow, box), ...low.map((e) => buffer([e.pts], e.width / 2 + ROADSIDE, 'square')), buffer(paths, PATH), buffer(rails, RAILSIDE), feet, offset(wet, 1.2), offset(pitch, 1.5)));
/** So high may a tree get at most below or beside a bridge. */
const decks = low.flatMap((e) => { const q: [number, number, number, number][] = []; for (let i = 0; i < e.elev!.length; i++) if (e.elev![i]! - valleyAt(e.pts[i * 2]!, e.pts[i * 2 + 1]!) > 1.5) q.push([e.pts[i * 2]!, e.pts[i * 2 + 1]!, e.width / 2 + 5, e.elev![i]!]); return q; });
const ceiling = (x: number, z: number, y: number): number => { let top = [[0, 0], [5, 0], [-5, 0], [0, 5], [0, -5]].some(([a, b]) => spanned(x + a!, z + b!)) ? -2.5 - y : 99; top = Math.min(top, viewAt(x, z) - y); for (const [u, v, r, h] of decks) if (Math.hypot(u - x, v - z) < r + 4) top = Math.min(top, h - 2.5 - y); return top; };

const out: [x: number, z: number, high: number, kind: number, rnd: number][] = [], W = Math.floor(WORLD.sizeX / APART), H = Math.floor(WORLD.sizeZ / APART);
for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
  const a = R(), b = R(), c = R(), d = R(), e = R(), x = WORLD.minX + (i + 0.12 + 0.76 * a + (j & 1) * 0.5) * APART, z = WORLD.minZ + (j + 0.12 + 0.76 * b) * APART; if (x > WORLD.maxX - 20 || Math.abs(z) > WORLD.maxZ - 20 || x < WORLD.minX + 20 || !free.inside(x, z)) continue;
  const inWood = wood.inside(x, z), bush = !inWood && scrub.inside(x, z), shore = bank.inside(x, z), y = valleyAt(x, z); if (!inWood && !bush && d > (shore ? 0.5 : OPEN)) continue;
  const rim = inWood && !(wood.inside(x + 7, z) && wood.inside(x - 7, z) && wood.inside(x, z + 7) && wood.inside(x, z - 7)); let kind = bush ? 4 : shore && c < 0.4 ? 1 : c > 0.955 ? 2 : c > 0.93 ? 3 : rim && c < 0.3 ? 4 : 0;
  let high = kind === 4 ? 2.2 + 2.6 * e : kind === 1 ? 10 + 6 * e : (rim ? 9 : 12.5) + 9 * e; const top = ceiling(x, z, y); if (top < high) { high = top; kind = 4; if (top < 1.6) continue; high = Math.min(high, 4.5); }
  if (sideAt(x, z) < y) out.push([x, z, high, kind, c * 31]);
}
// beyond the band the side of the valley is wooded all the way down
const Q = rng(977); let side = 0; for (let j = -8; j < H + 8; j++) for (let i = -8; i < W + 8; i++) {
  const a = Q(), b = Q(), c = Q(), e = Q(), x = WORLD.minX + (i + 0.12 + 0.76 * a + (j & 1) * 0.5) * APART, z = WORLD.minZ + (j + 0.12 + 0.76 * b) * APART, y = sideAt(x, z); if (y > -1.5 || y < valleyAt(x, z) + 0.3 || z > SHORELINE) continue;
  const bush = c < 0.16, high = Math.min(bush ? 2.4 + 2.4 * e : 10 + 8 * e, ceiling(x, z, y)); if (high < 1.6) continue; side++; out.push([x, z, high, bush || high < 5 ? 4 : c > 0.95 ? 2 : c > 0.92 ? 3 : 0, c * 31]);
}
for (const [x, z] of brush(R)) { const y = valleyAt(x, z), high = Math.min(1.1 + 1.5 * R(), ceiling(x, z, y)); if (high > 0.7 && free.inside(x, z)) out.push([x, z, high, 4, R() * 31]); }
const n = out.length, file = new ArrayBuffer(4 + n * 6), v = new DataView(file); v.setUint32(0, n, true); out.sort((p, q) => Math.floor(p[1] / 160) - Math.floor(q[1] / 160) || Math.floor(p[0] / 160) - Math.floor(q[0] / 160));
out.forEach(([x, z, h, k, r], i) => { v.setInt16(4 + i * 2, Math.round(x * 5), true); v.setInt16(4 + (n + i) * 2, Math.round(z * 5), true); v.setUint8(4 + n * 4 + i, Math.min(255, Math.round(h * 8))); v.setUint8(4 + n * 5 + i, k * 32 + Math.floor(r)); });
// where it is wood below the trees, for the look of the ground
const under = dropSmall(tidy(closing(inter(woods, hollow), 4, 'round'), 1.5), 300), rise = (await Bun.file(baked('rise.json')).json()) as { valley: ValleyFile }, outline = { in: [] as number[][], out: [] as number[][] };
for (const p of under) { const l = fromPath(p).map((v) => Math.round(v * 2) / 2); (shoelace(l) > 0 ? outline.in : outline.out).push(l); } rise.valley.woods = outline; await Bun.write(baked('rise.json'), JSON.stringify(rise));
await Bun.write(baked('woods.bin'), file); console.log(`${n} trees, ${side} of them on the sides beyond the band, in ${(setArea(hollow) / 1e6).toFixed(1)} km² of valley, ${(file.byteLength / 1024).toFixed(0)} kB${valley ? '' : ' (no valley!)'}`);
