/** Electric cars, sports cars and the black SUV with a chauffeur. See `Room` in ../cabins.ts. Paints and small parts are in modern-kit.ts, screens in modern-screens.ts, doors, seats and pillars in modern-shell.ts. */
import type { CabinKind } from '../../models/vehicles/kit/cabins.ts';
import type { Room } from '../cabins.ts';
import { ELECTRICS } from './modern-electric.ts';
import { FAST } from './modern-sport.ts';

export const MODERN: Partial<Record<CabinKind, Room>> = { ...ELECTRICS, ...FAST };
