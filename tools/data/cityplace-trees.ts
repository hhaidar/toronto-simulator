/**
 * The trees of CityPlace, put right by hand where the City's list and the map did not fit together.
 *
 *   bun tools/data/cityplace-trees.ts [--dry]
 *
 * What was wrong: the City lists all 21 trees of the Canoe Landing Campus at one address point, so none of them stood; along the south pavement of Fort
 * York Boulevard its places lie up to 2.5 m along the kerb from the trees that OpenStreetMap has one by one, so the row stood unevenly, and those without
 * a partner in the list got a kind and a size by chance (pines and 14 m maples in a row of saplings); the ginkgos of Telegram Mews stood in the lane;
 * two birches beside the sports field and the elm in the oval garden were missing.
 *
 * Kinds and trunks: City of Toronto, Street Tree Data (OGL–Toronto). Places in the row: © OpenStreetMap contributors. Places on the campus: read from
 * Ontario's air photo SCOOP 2023 (OGL–Ontario). Guesses: which of the listed kinds stands at which place of the campus, the kinds of trees that only
 * OpenStreetMap knows (they take after their neighbour), and the height of the old birches in the park.
 *
 * It also takes the climbing towers, swings and benches out of yards.bin that yards.ts had put by chance into two beds of the campus: the landmark brings its own.
 *
 * Runs after yards.ts and spruces.ts, before extras.ts and footholds.ts. Every tree keeps its number in the list, new ones come last. Does nothing the second time.
 */
import { baked } from '../lib/where.ts';
import { TreeSpecies, type BuildingsFile, type StreetsFile } from '../../src/shared/city-types.ts';
import { unpackYards, yardFile } from '../../src/world/yards.ts';
import { Field, polySet } from './streets-geom.ts';

const SP = TreeSpecies;
type Tree = [x: number, z: number, height: number, crown: number, kind: number];
const at = baked('streets.json'), s = (await Bun.file(at).json()) as StreetsFile, trees = s.trees as unknown as Tree[], DRY = process.argv.includes('--dry');

/** Stands at x, z today, belongs at X, Z. */
const MOVE: [x: number, z: number, X: number, Z: number][] = [
  // Fort York Boulevard, south pavement
  [-1524.24, 421.33, -1526.7, 421.45], [-1494.84, 417.44, -1492.8, 417.1], [-1479.64, 416.17, -1477.2, 415.95], [-1474.7, 415.79, -1472.6, 415.6],
  [-1445.26, 415, -1440.15, 414.85], [-1421.4, 416, -1419.3, 415.8], [-1415.36, 416.49, -1414.15, 416.45], [-1404.01, 417.9, -1401.4, 418.3], [-1397.68, 418.82, -1395.7, 418.95],
  // Telegram Mews: beside the lane, not in it
  [-1250, 337.5, -1247.7, 337.5], [-1250, 333.7, -1247.7, 333.7], [-1250, 330.2, -1247.7, 330.2], [-1249.9, 320.4, -1247.7, 320.4],
  // birches west of the sports field
  [-1453.36, 533.39, -1453.4, 536.9], [-1453.85, 527.32, -1453.4, 531.8], [-1453.86, 522.19, -1453.4, 525.7],
];
/** Stands where it belongs, but had a kind and a size by chance. */
const RIGHT: Tree[] = [
  [-1521.45, 420.44, 5.2, 1.4, SP.Elm], [-1497.64, 417.3, 4.8, 1.3, SP.Oak], [-1482.39, 415.85, 5, 1.4, SP.Elm], [-1431.04, 415.02, 9.2, 2.3, SP.Maple], [-1424.06, 415.36, 4.8, 1.3, SP.Oak],
  [-1407.49, 417.02, 4.8, 1.3, SP.Linden], [-1388.28, 419.6, 8.6, 2.2, SP.Maple], [-1376.87, 421.04, 8.3, 2.2, SP.Maple], [-1161.2, 399.5, 7.2, 1.9, SP.Maple],
  [-1475.12, 511.1, 5.6, 1.4, SP.Maple], [-1475.01, 523.47, 5.5, 1.5, SP.Oak], [-1428.9, 546, 8.3, 2.2, SP.Birch],
  [-1225.4, 502.4, 8, 2.2, SP.HoneyLocust], [-1225.7, 508.5, 7.6, 2.1, SP.HoneyLocust], [-1225.4, 515, 8.2, 2.3, SP.HoneyLocust], [-1225.4, 521.1, 7.8, 2.2, SP.HoneyLocust],
];
/** A second time the same tree: these numbers go to the first new ones. */
const TWICE: [x: number, z: number][] = [[-1440.17, 414.71], [-1219, 405.7], [-1219, 402.1]];
const NEW: Tree[] = [
  // Canoe Landing Campus. Eight oaks (12 cm): a row in the paved strip north of the school yard, four in the yards west of it
  [-1331.2, 481, 7.1, 1.8, SP.Oak], [-1336.3, 480.6, 6.8, 1.7, SP.Oak], [-1341.6, 480, 7.3, 1.9, SP.Oak], [-1346.9, 479.4, 6.6, 1.7, SP.Oak], [-1353.2, 520.7, 7, 1.8, SP.Oak], [-1354.9, 524.2, 6.7, 1.8, SP.Oak], [-1366, 506.1, 7.2, 1.9, SP.Oak], [-1372, 512.4, 6.9, 1.8, SP.Oak],
  // eight Freeman maples (8 cm), red in autumn: six in the planter along the fence of the yard, two at the child care
  [-1323, 494, 5.6, 1.4, SP.Maple], [-1327.5, 493.4, 5.3, 1.3, SP.Maple], [-1332, 492.6, 5.7, 1.4, SP.Maple], [-1337, 491.6, 5.4, 1.3, SP.Maple], [-1342, 490.6, 5.8, 1.4, SP.Maple], [-1347, 490, 5.5, 1.3, SP.Maple], [-1323.6, 505.2, 6.6, 2.2, SP.Maple], [-1329.2, 499.4, 5.2, 1.3, SP.Maple],
  // four maples and an elm in the beds
  [-1341, 543.5, 5.2, 1.3, SP.Maple], [-1348, 542.6, 5.5, 1.4, SP.Maple], [-1355.7, 543.5, 5.1, 1.3, SP.Maple], [-1347, 512.2, 5.3, 1.3, SP.Maple], [-1351.8, 501.4, 5.1, 1.5, SP.Elm],
  // the row between the sports field and the beds: two of its trees were not known to the City's survey
  [-1379.3, 519.2, 4.6, 1.4, SP.Maple], [-1379.2, 541.3, 4.4, 1.4, SP.Elm],
  // Canoe Landing Park: birches west of the field, an American elm in the oval garden
  [-1453.4, 541.9, 8.4, 3.9, SP.Birch], [-1453.4, 520.6, 7.9, 3.3, SP.Birch], [-1488.1, 445.4, 5.4, 1.5, SP.Elm],
];
/** Birches in the park grow broad, not high: 32 to 50 cm of trunk, 4.5 to 6.2 m in the City's older survey, crowns of 3.5 to 4.5 m in the photo. */
const PARK = [-1545, 420, -1370, 560] as const, HIGH = 8.6;

const find = (x: number, z: number, r = 0.45): number => { let b = -1, d = r; for (let i = 0; i < trees.length; i++) { const e = Math.hypot(trees[i]![0] - x, trees[i]![1] - z); if (e < d) { d = e; b = i; } } return b; };
const fresh = NEW.filter((t) => find(t[0], t[1], 0.3) < 0); let moved = 0, righted = 0, lower = 0; const lost: string[] = [];
// (looked up first and changed afterwards: some trees move to where another one stood)
const moves = MOVE.filter((m) => find(m[2], m[3], 0.1) < 0).map((m) => [find(m[0], m[1]), m] as const), spare = TWICE.map(([x, z]) => find(x, z, 0.25)).filter((i) => i >= 0 && !moves.some((m) => m[0] === i));
for (const t of RIGHT) { const i = find(t[0], t[1]), o = trees[i]; if (!o) { lost.push(`${t[0]}, ${t[1]}`); continue; } if (o[2] !== t[2] || o[3] !== t[3] || o[4] !== t[4]) { trees[i] = [o[0], o[1], t[2], t[3], t[4]]; righted++; } }
for (const [i, m] of moves) { const o = trees[i]; if (!o) { lost.push(`${m[0]}, ${m[1]}`); continue; } trees[i] = [m[2], m[3], o[2], o[3], o[4]]; moved++; }
if (fresh.length) for (const i of spare) { const t = fresh.shift(); if (t) trees[i] = t; }
const added = fresh.length; trees.push(...fresh);
for (const t of trees) if (t[4] === SP.Birch && t[2] > HIGH && t[0] > PARK[0] && t[0] < PARK[2] && t[1] > PARK[1] && t[1] < PARK[3]) { t[2] = Math.round((7.6 + ((t[2] * 7.3) % 1)) * 10) / 10; lower++; }

const wall = new Field(polySet(((await Bun.file(baked('buildings.json')).json()) as BuildingsFile).buildings.filter((b) => b.y0 < 2.6 && b.y1 > 0.4).map((b) => [b.outer]))), walk = Field.lines(s.walkEdges.map((e) => { const p = s.walkNodes[e.a]!, q = s.walkNodes[e.b]!; return [p.x, p.z, q.x, q.z]; }));
const taken = [...s.lamps.map((l) => ['lamp', l[0], l[1]] as const), ...s.signals.map((l) => ['signal', l[0], l[1]] as const), ...s.furniture.map((f) => [String(f[0]), f[1], f[2]] as const)];
for (const [x, z] of [...NEW, ...MOVE.map((m) => [m[2], m[3]] as const), ...RIGHT]) {
  const w = walk.near(x, z, 4).d, h = wall.near(x, z, 4).d, t = taken.find((q) => Math.hypot(q[1] - x, q[2] - z) < 0.7), o = trees.filter((q) => Math.hypot(q[0] - x, q[1] - z) < 1.8).length;
  if (wall.inside(x, z) || h < 0.8 || w < 0.5 || t || o > 1) console.log(`look at ${x}, ${z}:${w < 0.5 ? ` ${w.toFixed(2)} m from a walking line` : ''}${h < 0.8 ? ` ${h.toFixed(2)} m from a wall` : ''}${t ? ` on a ${t[0]}` : ''}${o > 1 ? ' another tree' : ''}`);
}
console.log(`trees of CityPlace: ${moved} moved, ${righted} got their kind and size, ${spare.length && moved ? spare.length : 0} doubles used again, ${added} new at the end of the list, ${lower} birches lower${lost.length ? `; not found: ${lost.join(' | ')}` : ''}`);
if (!DRY && (moved || righted || added || lower)) await Bun.write(at, JSON.stringify(s));

// the yards of the campus: x0, z0, x1, z1. Seven bytes a thing, their number in front; what follows them has a number in front as well
const CAMPUS = [-1357, 468, -1309, 516] as const;
for (let n = 0; ; n++) {
  const f = Bun.file(baked(yardFile(n).replace(/^\/data\//, ''))); if (!(await f.exists())) break; const old = new Uint8Array(await f.arrayBuffer()), y = unpackYards(old.buffer), from = old.length - (16 + 7 * y.things.length + 7 * y.stalls.length + 8 * y.lines.length + 7 * y.trees.length), stay = y.things.map(([id, x, z]) => !(/^(play_|bench)/.test(id) && x > CAMPUS[0] && x < CAMPUS[2] && z > CAMPUS[1] && z < CAMPUS[3])), gone = stay.filter((v) => !v).length; if (!gone) continue;
  const next = new Uint8Array(old.length - 7 * gone); let o = from + 4; next.set(old.subarray(0, o)); new DataView(next.buffer).setUint32(from, y.things.length - gone, true); stay.forEach((v, i) => { if (v) { next.set(old.subarray(from + 4 + 7 * i, from + 11 + 7 * i), o); o += 7; } }); next.set(old.subarray(from + 4 + 7 * stay.length), o);
  const now = unpackYards(next.buffer); if (now.things.length !== y.things.length - gone || JSON.stringify([now.stalls, now.lines, now.trees, now.grass]) !== JSON.stringify([y.stalls, y.lines, y.trees, y.grass])) throw new Error(`${yardFile(n)} would come out wrong`);
  console.log(`${yardFile(n)}: ${gone} things out of the yards of the campus`); if (!DRY) await Bun.write(f, next);
}
