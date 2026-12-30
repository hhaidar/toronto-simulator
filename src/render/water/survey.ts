/** What the lake has to know about the city around it, worked out in a worker while the city is being built. No graphics in here. */
import type { StreetsFile } from '../../shared/city-types.ts';
import { WORLD, worldGrid } from '../../shared/geo-ref.ts';
import { bakeChannels } from '../fx/noise.ts';
import { buildShoreField, type ShoreField } from './shore.ts';
import { buildSkyline } from './skyline.ts';

export interface Shores { near: ShoreField; far: ShoreField; /** 256², four kinds of tiling noise */ noise: Uint8Array }
export interface Survey extends Shores { /** how high the city stands, seen from the water */ skyline: Float32Array }

/** What follows from the map alone. */
export const surveyShores = (streets: Pick<StreetsFile, 'lake'>): Shores => ({ ...buildShoreField(streets), noise: bakeChannels(256, [[9, 9, 3, 41, false], [9, 9, 3, 57, false], [4, 4, 6, 73, false], [10, 10, 4, 89, true]]) });

/** Metres from a point to the water's edge, negative on land. Known near the modelled city only. */
export function toWater(f: ShoreField, x: number, z: number): number {
  const i = Math.min(f.w - 1, Math.max(0, Math.floor((x - f.x0) / f.cell))), j = Math.min(f.h - 1, Math.max(0, Math.floor((z - f.z0) / f.cell))); return f.data[(j * f.w + i) * 2]!;
}

/** So far north of the lake that water there is a brook or a pond, as in shore.wgsl. */
export const inland = ({ far }: Pick<Shores, 'far'>, z: number): boolean => far.z0 - z > 400;
/** How open the water is there: 0 in a narrow slip, 1 on the lake. */
export function openness({ near, far }: Shores, x: number, z: number): number {
  const f = x > near.x0 + near.cell && z > near.z0 + near.cell && x < near.x0 + (near.w - 1) * near.cell && z < near.z0 + (near.h - 1) * near.cell ? near : far, i = Math.floor((x - f.x0) / f.cell), j = Math.floor((z - f.z0) / f.cell); return inland({ far }, z) ? 0 : i < 0 || j < 0 || i >= f.w || j >= f.h ? 1 : f.data[(j * f.w + i) * 2 + 1]!;
}

/** `heights`: the height field of the world, metres, a row per step to the south. */
export function survey(shores: Shores, heights: Float32Array): Survey {
  const { w, h, cell: texel } = worldGrid(Math.sqrt((WORLD.sizeX * WORLD.sizeZ) / heights.length)); return { ...shores, skyline: buildSkyline({ data: heights, w, h, texel, x0: WORLD.minX, z0: WORLD.minZ }, (x, z) => toWater(shores.near, x, z)) };
}
