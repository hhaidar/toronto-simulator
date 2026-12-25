/** The heart of the University of Toronto's St. George campus, round the great lawn of King's College Circle. */
import type { LandmarkDef } from './types.ts';
import { universityCollege } from './uoft-university-college.ts';
import { convocationHall } from './uoft-convocation-hall.ts';
import { simcoeHall } from './uoft-simcoe-hall.ts';
import { uoftCircle } from './uoft-circle.ts';
import { knoxCollege } from './uoft-knox.ts';
import { medicalSciences } from './uoft-medical.ts';
import { alumniHouse } from './uoft-alumni.ts';
import { sandfordFleming } from './uoft-sandford-fleming.ts';
import { pratt } from './uoft-pratt.ts';
import { uoftGate } from './uoft-gate.ts';
import { gerstein } from './uoft-gerstein.ts';

export const UOFT_CAMPUS: LandmarkDef[] = [uoftCircle, universityCollege, convocationHall, simcoeHall, knoxCollege, medicalSciences, alumniHouse, sandfordFleming, pratt, uoftGate, gerstein];
