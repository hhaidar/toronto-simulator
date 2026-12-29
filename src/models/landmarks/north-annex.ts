/** Six churches of the Annex and its edges, from Harbord Street up to Howland Avenue. Sources: docs/credits/north-annex.md. */
import { knoxChurch } from './knox-church.ts';
import { stAlban } from './st-alban.ts';
import { stPeters } from './st-peters.ts';
import { stThomas } from './st-thomas.ts';
import { trinityStPauls } from './trinity-st-pauls.ts';
import type { LandmarkDef } from './types.ts';
import { walmerBaptist } from './walmer-baptist.ts';

export const NORTH_ANNEX: LandmarkDef[] = [trinityStPauls, walmerBaptist, stPeters, stThomas, knoxChurch, stAlban];
