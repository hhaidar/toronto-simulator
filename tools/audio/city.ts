/**
 * The city without a picture, for tests of the sound: what lies on the ground, how high everything stands, traffic and people.
 * Takes a few seconds and no browser.
 */
import { join } from 'node:path';
import '../lib/flat-canvas.ts';
import { rng } from '../../src/core/geo.ts';
import { LANDMARKS } from '../../src/models/landmarks/index.ts';
import { PrimList } from '../../src/render/bvh.ts';
import type { BuildingsFile, StreetsFile } from '../../src/shared/city-types.ts';
import { WORLD } from '../../src/shared/geo-ref.ts';
import type { PatiosFile } from '../../src/shared/patios-types.ts';
import { CitySim } from '../../src/sim/index.ts';
import { layFronts } from '../../src/sim/fronts.ts';
import { layPaths, layRoads } from '../../src/sim/prebuilt.ts';
import { buildCity, HF_H, HF_TEXEL, HF_W } from '../../src/world/city.ts';
import { buildGround } from '../../src/world/ground.ts';
import { horizonBuildings, type HorizonFile } from '../../src/world/horizon.ts';
import { insideAny } from '../../src/world/rings.ts';

export interface City { streets: StreetsFile; buildings: BuildingsFile; patios: PatiosFile; kindAt(x: number, z: number): number; heightAt(x: number, z: number): number; sim(vehicles?: number, peds?: number): CitySim }
export async function city(root = join(import.meta.dir, '../..')): Promise<City> {
  const read = async <T>(f: string) => (await Bun.file(join(root, 'public/data', f)).json()) as T, [streets, buildings, horizon, patios] = await Promise.all([read<StreetsFile>('streets.json'), read<BuildingsFile>('buildings.json'), read<HorizonFile>('horizon.json'), read<PatiosFile>('patios.json')]);
  Math.random = rng(1); const marks = LANDMARKS.map((d) => ({ d, b: d.build() })), taken = marks.flatMap((m) => m.d.clear), prims = new PrimList(), height = new Float32Array(HF_W * HF_H), ground = buildGround(streets, prims, height, marks.flatMap((m) => m.b.pits ?? []));
  const c = buildCity(buildings, prims, { height, skip: (b) => insideAny(taken, b.outer), extra: marks.flatMap((m) => m.b.buildings ?? []), far: horizonBuildings(horizon) }), solid = [...c.buildings.filter((b) => b.y0 < 2.1 && b.y1 > 0.6).map((b) => b.outer), ...marks.flatMap(({ b }) => b.solid), ...ground.solids];
  const made = layPaths(streets, layRoads(streets), 7, solid, layFronts(buildings), patios);
  return {
    streets, buildings, patios, kindAt: ground.kindAt, sim: (maxVehicles = 520, maxPeds = 640) => new CitySim(streets, { seed: 7, maxVehicles, maxPeds, solid, made }),
    heightAt: (x, z) => { const i = Math.floor((x - WORLD.minX) / HF_TEXEL), j = Math.floor((z - WORLD.minZ) / HF_TEXEL); return i < 0 || j < 0 || i >= HF_W || j >= HF_H ? 0 : height[j * HF_W + i]!; }, // as World.heightAt
  };
}
