/** Landmarks round Carlton and College Streets between Bay and Jarvis: an arena, a department store, the glass houses of a park, the police headquarters, a villa. Sources: docs/credits/north-carlton.md. */
import { allanGardens } from './allan-gardens.ts';
import { collegePark } from './college-park.ts';
import { kegMansion } from './keg-mansion.ts';
import { mapleLeafGardens } from './maple-leaf-gardens.ts';
import { policeHeadquarters } from './police-headquarters.ts';
import type { LandmarkDef } from './types.ts';

export const NORTH_CARLTON: LandmarkDef[] = [mapleLeafGardens, collegePark, allanGardens, policeHeadquarters, kegMansion];
