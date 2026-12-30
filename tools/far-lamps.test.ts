import { expect, test } from 'bun:test';
import { alone } from '../src/app/living.ts';
import { Emit, materialTable } from '../src/core/materials.ts';
import { buildVehicle, VEHICLE_IDS } from '../src/models/vehicles/index.ts';
import { VT } from '../src/sim/types.ts';
import { pointed } from '../src/world/fartraffic.ts';

/** Lamps whose lens goes with distance (`lens` in uber.wgsl). */
const LAMPS: readonly unknown[] = [Emit.Head, Emit.Tail, Emit.BlinkL, Emit.BlinkR, Emit.Stop];

test('whatever has lamps shows them from afar: as points of light, or it keeps its lenses', () => {
  for (const [name, type] of Object.entries(VT)) {
    if (type === VT.Cyclist) continue; // two spots of three centimetres, which nobody misses
    const { lods } = buildVehicle(VEHICLE_IDS[type]!), table = materialTable();
    if (lods.some((g) => [...new Set(g.mat)].some((m) => LAMPS.includes(table[m]!.channel)))) expect([name, pointed(type), alone(type)]).toEqual([name, !alone(type), !pointed(type)]);
  }
}, 60_000); // (every vehicle is built for it: some seconds, more on a busy computer)
