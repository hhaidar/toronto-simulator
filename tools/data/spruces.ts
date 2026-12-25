/**
 * Spruces beside the sidewalk, not on it.
 *
 *   bun tools/data/spruces.ts [--dry]
 *
 * A spruce keeps its branches down to the ground, and the City's inventory gives the place of a street tree only to a few metres. So more than half of
 * them reached over the sidewalk, some stood in the middle of it. Here each one steps back onto the lawn beside the path, if need be as a younger tree;
 * where a front yard has no room for that, an ordinary street tree with a bare stem stands in its place. Runs after yards.ts, which knows the lawns,
 * and before `extras.ts --first`; run tram-room.ts once more afterwards, because the other trees have wider crowns. Does nothing the second time.
 */
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { baked } from '../lib/where.ts';
import type { BuildingsFile, StreetsFile } from '../../src/shared/city-types.ts';
import { TreeSpecies } from '../../src/shared/city-types.ts';
import { chooseTree } from '../../src/models/trees/choose.ts';
import { SPECIES } from '../../src/models/trees/species.ts';
import { hash2 } from '../../src/sim/util.ts';
import { unpackYards, yardFile } from '../../src/world/yards.ts';
import { Field, PointGrid, polysToSet, polySet } from './streets-geom.ts';

type Tree = StreetsFile['trees'][number];
const at = (f: string): string => baked(`${f}.json`), s = (await Bun.file(at('streets')).json()) as StreetsFile, DRY = process.argv.includes('--dry');
const built = ((await Bun.file(at('buildings')).json()) as BuildingsFile).buildings.filter((b) => b.y0 < 2.6 && b.y1 > 0.4);
/** Half the width in which people walk, the share of the crown's radius that has to stay out of it (the boughs are thin at the end), and the furthest step. */
const WALK = 1.2, REACH = 0.75, FAR = 5.5;

const shapes = SPECIES.find((q) => q.species === TreeSpecies.Spruce)!.variants.map((v) => ({ h: v.height, r: v.radius }));
/** The radius of the crown as it is drawn. */
const wide = ([x, z, h, crown]: Tree): number => { const { best, sx } = chooseTree(shapes, x, z, h, crown); return best.r * sx; };

const lines = Field.lines(s.walkEdges.map((e) => { const p = s.walkNodes[e.a]!, q = s.walkNodes[e.b]!; return [p.x, p.z, q.x, q.z]; }));
const yards = Array.from({ length: 16 }, (_, k) => join(baked('streets.json'), '../..', yardFile(k))).filter((f) => existsSync(f)), lawn: StreetsFile['grass'] = [...s.grass], yardTrees: Tree[] = [], things: [number, number][] = [];
for (const f of yards) { const y = unpackYards(await Bun.file(f).arrayBuffer()); lawn.push(...y.grass); yardTrees.push(...(y.trees as Tree[])); things.push(...y.things.map((q): [number, number] => [q[1], q[2]])); }
const green = new Field(polysToSet(lawn));
const road = new Field(polysToSet(s.road)), hard = new Field(polysToSet([...s.sidewalk, ...s.plaza, ...s.lot])), house = new Field(polySet(built.map((b) => [b.outer]))), rail = Field.lines([...s.rail, ...s.tram]);
const taken = new PointGrid<number>(4); for (const [x, z] of [...s.lamps, ...s.signals]) taken.add(x!, z!, 1.1); for (const [, x, z] of s.furniture) taken.add(x, z, 0.9); s.trees.forEach(([x, z], i) => taken.add(x, z, -1 - i)); for (const [x, z] of [...yardTrees, ...things]) taken.add(x, z, 1.4);

const fine = (t: Tree): boolean => lines.near(t[0], t[1], 6).d >= WALK + REACH * wide(t);
const room = (t: Tree, self: number): boolean => {
  const [x, z] = t, R = wide(t); if (!fine(t) || road.inside(x, z) || (hard.inside(x, z) && !green.inside(x, z)) || house.inside(x, z)) return false;
  if (road.near(x, z, 6).d < 0.6 * R + 0.5 || house.near(x, z, 6).d < 0.55 * R + 0.5 || rail.near(x, z, 6).d < R + 1.6) return false;
  for (const q of taken.within(x, z, 2.2)) if (q.v < 0 ? q.v !== -1 - self : q.d < q.v + 0.2) return false;
  return true;
};
const r2 = (v: number): number => Math.round(v * 100) / 100, r1 = (v: number): number => Math.round(v * 10) / 10;
let kept = 0, stepped = 0, younger = 0, others = 0;
s.trees.forEach((t, i) => {
  if (t[4] !== TreeSpecies.Spruce) return; if (fine(t)) { kept++; return; }
  for (const size of [1, 0.8, 0.62]) for (let d = 0.3; d < FAR; d += 0.3) for (let k = 0; k < 24; k++) {
    const a = (k * Math.PI) / 12, c = [r2(t[0] + Math.cos(a) * d), r2(t[1] + Math.sin(a) * d), r1(Math.max(3, t[2] * size)), r1(Math.max(0.8, t[3] * size)), t[4]] as unknown as Tree;
    if (!room(c, i)) continue; s.trees[i] = c; taken.add(c[0], c[1], -1 - i); if (size < 1) younger++; else stepped++; return;
  }
  const h = r1(Math.min(9.5, Math.max(6.5, t[2]))), kind = [TreeSpecies.Maple, TreeSpecies.HoneyLocust, TreeSpecies.Linden][Math.floor(hash2(Math.round(t[0] * 7), Math.round(t[1] * 7)) * 2.999)]!;
  s.trees[i] = [t[0], t[1], h, r1(h * 0.32), kind] as unknown as Tree; others++;
});
const wild = yardTrees.filter((t) => t[4] === TreeSpecies.Spruce); console.log(`${yards.length} yard files; ${wild.filter((t) => !fine(t)).length} of ${wild.length} spruces in yards reach over a path`);
console.log(`spruces: ${kept} stood well, ${stepped} stepped back from the path, ${younger} did so as younger trees, ${others} became street trees with a bare stem`);
if (!DRY) await Bun.write(at('streets'), JSON.stringify(s));
