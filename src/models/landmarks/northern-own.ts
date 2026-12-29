/** Landmarks between College Street and Dupont Street outside the university, in the metres of downtown: they stand on the joined map only. */
import { SHEET } from '../../shared/sheets.ts';
import { NORTH_ANNEX } from './north-annex.ts';
import { NORTH_CARLTON } from './north-carlton.ts';
import { NORTH_MUSEUMS } from './north-museums.ts';
import { NORTH_WEST } from './north-west.ts';
import { NORTH_YONGE } from './north-yonge.ts';
import { NORTH_YORKVILLE } from './north-yorkville.ts';
import type { LandmarkDef } from './types.ts';

export const NORTHERN_OWN: LandmarkDef[] = SHEET.id === 'city' || SHEET.id === 'north' ? [...NORTH_ANNEX, ...NORTH_CARLTON, ...NORTH_MUSEUMS, ...NORTH_WEST, ...NORTH_YONGE, ...NORTH_YORKVILLE] : [];
