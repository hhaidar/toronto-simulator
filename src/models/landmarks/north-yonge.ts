/** Landmarks round the crossing of Yonge and Bloor Street, from the Manulife Centre to Davenport Road, in the metres of downtown. */
import { COLONNADE } from './colonnade.ts';
import { HUDSONS_BAY_CENTRE } from './hudsons-bay-centre.ts';
import { MANULIFE_CENTRE } from './manulife-centre.ts';
import { MASONIC_TEMPLE } from './masonic-temple.ts';
import { REFERENCE_LIBRARY } from './reference-library.ts';
import { TWO_BLOOR_WEST } from './two-bloor-west.ts';
import type { LandmarkDef } from './types.ts';

export const NORTH_YONGE: LandmarkDef[] = [REFERENCE_LIBRARY, MASONIC_TEMPLE, MANULIFE_CENTRE, HUDSONS_BAY_CENTRE, TWO_BLOOR_WEST, COLONNADE];
