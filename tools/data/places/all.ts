/** The districts together, from west to east. */
import { FINANCIAL } from './financial.ts';
import { KING_WEST } from './king-west.ts';
import { OLD_TOWN } from './old-town.ts';
import { QUEEN_WEST } from './queen-west.ts';
import type { District } from './types.ts';
import { YONGE } from './yonge.ts';
import { downtown } from '../../../src/shared/sheets.ts';

export const DISTRICTS: readonly District[] = downtown<District>([QUEEN_WEST, KING_WEST, FINANCIAL, YONGE, OLD_TOWN]);
