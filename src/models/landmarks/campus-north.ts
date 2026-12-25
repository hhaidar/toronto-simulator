/** The northern, western and eastern part of the St. George campus, from Robarts Library to St. Michael's College. */
import { bahen } from './campus-bahen.ts';
import { daniels } from './campus-daniels.ts';
import { leslieDan } from './campus-leslie-dan.ts';
import { emmanuel } from './campus-emmanuel.ts';
import { examCentre } from './campus-exam-centre.ts';
import { hartHouse } from './campus-hart-house.ts';
import { massey } from './campus-massey.ts';
import { myhal } from './campus-myhal.ts';
import { oldVic } from './campus-old-vic.ts';
import { robarts } from './campus-robarts.ts';
import { rotman } from './campus-rotman.ts';
import { sidneySmith } from './campus-sidney-smith.ts';
import { soldiersTower } from './campus-soldiers-tower.ts';
import { stBasils } from './campus-st-basils.ts';
import { trinity } from './campus-trinity.ts';
import { varsity } from './campus-varsity.ts';
import type { LandmarkDef } from './types.ts';

export const CAMPUS_NORTH: LandmarkDef[] = [robarts, soldiersTower, hartHouse, daniels, trinity, oldVic, leslieDan, varsity, sidneySmith, massey, stBasils, emmanuel, bahen, myhal, rotman, examCentre];
