/** Real buildings of the strip between downtown and the Don valley, its northern half: Rosedale, St. James Cemetery, Cabbagetown. Places in metres of the valley. */
import { CABBAGETOWN } from './cabbagetown-rows.ts';
import { CEMETERY_HILL } from './cemetery-hill.ts';
import { NECROPOLIS_MARKS } from './necropolis.ts';
import { RIVERDALE_FARM } from './riverdale-farm.ts';
import { WINCHESTER } from './winchester-corner.ts';
import type { LandmarkDef } from './types.ts';

export const STRIP_NORTH: LandmarkDef[] = [...RIVERDALE_FARM, ...CEMETERY_HILL, ...NECROPOLIS_MARKS, WINCHESTER, ...CABBAGETOWN];
