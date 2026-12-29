/** One place that names every content module, so the world loader does not care who builds what. */
import type { StreetsFile } from '../shared/city-types.ts';
import { PROP_IDS, type PropId } from '../shared/prop-ids.ts';
import { buildProp } from '../models/props/index.ts';
import type { Geo } from '../core/geo.ts';
import type { PropModel } from '../models/props/types.ts';
import type { PackedGeo } from '../world/pack.ts';
import { rest } from '../shared/breathe.ts';
import { CitySim } from '../sim/index.ts';
import type { WorksWish } from '../sim/works.ts';
import { unpackSim, type PackedSim } from '../sim/prebuilt.ts';
import { SEED } from '../sim/ways.ts';
export { SkySystem, SKY_WGSL } from '../render/sky/index.ts';
export { noiseAhead, WeatherFx } from '../render/fx/index.ts';
export { buildScreens, screenPanels, screensWgsl } from '../world/screens.ts';
export { Lake } from '../render/water/index.ts';
export { fetchLand } from '../render/water/land.ts';
export { layLand } from '../render/water/land-mesh.ts';

/** A prop whose shapes may have been packed already, by a worker. */
export type Prop = Omit<PropModel, 'lods'> & { lods: (Geo | PackedGeo)[] };
export type Props = Partial<Record<PropId, Prop>>;
/** Every prop that builds. One broken model leaves a gap in the street, not a broken city. */
export async function props(): Promise<Props> {
  const out: Props = {};
  for (const id of PROP_IDS) { await rest(); try { out[id] = buildProp(id); } catch (err) { console.warn(`prop ${id} was left out:`, err); } }
  return out;
}

/** Traffic and pedestrians. Without a sim the streets are merely empty, so a failure here must not stop the load. */
export { SEED };
export async function createSim(streets: StreetsFile, maxVehicles: number, maxPeds: number, most: number, solid: number[][] = [], made: PackedSim | null = null, works: WorksWish | null = null): Promise<CitySim | null> {
  try { return await CitySim.create(streets, { seed: SEED, maxVehicles, maxPeds, most, solid, made: made && unpackSim(made, streets), works }); } catch (err) { console.warn('the simulation could not start:', err); return null; }
}
