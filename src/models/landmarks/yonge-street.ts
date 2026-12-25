/** Everything modelled along Yonge Street between Dundas and Queen and on Trinity Square, with the boards that shine there. */
import type { ScreenPanel } from '../../world/screens.ts';
import { ATRIUM_PANELS, atriumCorner } from './atrium-corner.ts';
import { CITYTV_PANELS, citytv } from './citytv.ts';
import { SCREEN_PANELS as SQUARE_PANELS, dundasSquare } from './dundas-square.ts';
import { EATON_PANELS, eatonCorner } from './eaton-corner.ts';
import { eatonRoof } from './eaton-roof.ts';
import { EATON_YONGE_PANELS, eatonYonge } from './eaton-yonge.ts';
import { holyTrinity } from './holy-trinity.ts';
import { queenCorner } from './queen-corner.ts';
import { samBuilding } from './sam-building.ts';
import { SOUTH_PANELS, squareSouth } from './square-south.ts';
import { TENOR_PANELS, tenor } from './tenor.ts';
import type { LandmarkDef } from './types.ts';

export const YONGE_STREET: LandmarkDef[] = [dundasSquare, tenor, atriumCorner, eatonCorner, citytv, samBuilding, squareSouth, eatonYonge, eatonRoof, queenCorner, holyTrinity];
/** Boards on Yonge–Dundas Square's towers and on the buildings round it. Their lit faces belong to the models; use this list for the light they throw. */
export const YONGE_PANELS: ScreenPanel[] = [...SQUARE_PANELS, ...TENOR_PANELS, ...ATRIUM_PANELS, ...EATON_PANELS, ...CITYTV_PANELS, ...SOUTH_PANELS, ...EATON_YONGE_PANELS];
