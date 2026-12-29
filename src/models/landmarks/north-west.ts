/** Landmarks between Spadina Avenue and Dufferin Street, from College Street up to Bloor: churches, two cinemas, a fire hall with its clock, and two schools. */
import { centralTech } from './central-tech.ts';
import { collegeStreetUnited } from './college-street-united.ts';
import { fire315 } from './fire-315.ts';
import { harbordCollegiate } from './harbord-collegiate.ts';
import { paradiseTheatre } from './paradise-theatre.ts';
import { royalCinema } from './royal-cinema.ts';
import { stAnnes } from './st-annes.ts';
import { stFrancis } from './st-francis.ts';
import { stStephenFields } from './st-stephen-fields.ts';
import type { LandmarkDef } from './types.ts';

export const NORTH_WEST: LandmarkDef[] = [stAnnes, stFrancis, collegeStreetUnited, stStephenFields, fire315, royalCinema, paradiseTheatre, centralTech, harbordCollegiate];
