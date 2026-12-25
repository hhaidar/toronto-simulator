/**
 * Sedan, hatchbacks, taxi and SUV: what most people drive. See `Room` in ../cabins.ts. Each kind has a file of its own; what they share are the shapes in family-parts.ts and the shell in family-shell.ts.
 */
import type { CabinKind } from '../../models/vehicles/kit/cabins.ts';
import type { Room } from '../cabins.ts';
import { HATCH } from './family-hatch.ts';
import { SEDAN } from './family-sedan.ts';
import { SUV } from './family-suv.ts';
import { TALL } from './family-tall.ts';
import { TAXI } from './family-taxi.ts';

export const FAMILY: Partial<Record<CabinKind, Room>> = { sedan: SEDAN, hatch: HATCH, suv: SUV, taxi: TAXI, tallhatch: TALL, tallhatch_clad: TALL };
