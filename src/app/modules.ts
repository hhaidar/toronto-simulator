/** One place that names every content module, so the world loader does not care who builds what. */
import type { StreetsFile } from '../shared/city-types.ts';
import { PROP_IDS, type PropId } from '../shared/prop-ids.ts';
import { buildProp } from '../models/props/index.ts';
import type { PropModel } from '../models/props/types.ts';
import { rest } from '../shared/breathe.ts';
import { CitySim } from '../sim/index.ts';
import type { WorksWish } from '../sim/works.ts';
import { unpackSim, type PackedSim } from '../sim/prebuilt.ts';
export { SkySystem, SKY_WGSL } from '../render/sky/index.ts';
export { noiseAhead, WeatherFx } from '../render/fx/index.ts';
export { LANDMARKS, OWN_SIGNS, SCREEN_PANELS } from '../models/landmarks/index.ts';
export { buildTowerNames } from '../models/landmarks/tower-names.ts';
export { buildTowerTops } from '../models/landmarks/tower-tops.ts';
export { buildScreens, screenPanels, screensWgsl } from '../world/screens.ts';
export { Lake } from '../render/water/index.ts';
export { fetchLand } from '../render/water/land.ts';

/** Every prop that builds. One broken model leaves a gap in the street, not a broken city. */
export async function props(): Promise<Partial<Record<PropId, PropModel>>> {
  const out: Partial<Record<PropId, PropModel>> = {};
  for (const id of PROP_IDS) { await rest(); try { out[id] = buildProp(id); } catch (err) { console.warn(`prop ${id} was left out:`, err); } }
  return out;
}

/** Traffic and pedestrians. Without a sim the streets are merely empty, so a failure here must not stop the load. */
export const SEED = 1834;
export async function createSim(streets: StreetsFile, maxVehicles: number, maxPeds: number, most: number, solid: number[][] = [], made: PackedSim | null = null, works: WorksWish | null = null): Promise<CitySim | null> {
  try { return await CitySim.create(streets, { seed: SEED, maxVehicles, maxPeds, most, solid, made: made && unpackSim(made, streets), works }); } catch (err) { console.warn('the simulation could not start:', err); return null; }
}
