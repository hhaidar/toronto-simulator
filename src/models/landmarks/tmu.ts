/** Toronto Metropolitan University (Ryerson until 2022) round Gould Street: every building has a file of its own. */
import type { LandmarkDef } from './types.ts';
import { tmuDesign, tmuEaton } from './tmu-church.ts';
import { tmuCockwell } from './tmu-cockwell.ts';
import { tmuImageCentre } from './tmu-image.ts';
import { tmuKerrEast, tmuKerrNorth, tmuKerrSouth, tmuKerrWest } from './tmu-kerr.ts';
import { tmuLibrary, tmuPodium } from './tmu-library.ts';
import { tmuNormalSchool } from './tmu-normal.ts';
import { tmuCampusCentre, tmuOakham } from './tmu-oakham.ts';
import { tmuPond } from './tmu-pond.ts';
import { tmuLearningCentre } from './tmu-slc.ts';
import { tmuMedia, tmuPitman } from './tmu-east.ts';
import { tmuHeidelberg, tmuOkeefe } from './tmu-bond.ts';
import { tmuTed } from './tmu-ted.ts';
import { tmuVari } from './tmu-vari.ts';
import { tmuGarage, tmuHeaslip } from './tmu-victoria.ts';

export const TMU: LandmarkDef[] = [tmuLearningCentre, tmuImageCentre, tmuPond, tmuKerrSouth, tmuKerrWest, tmuKerrNorth, tmuKerrEast, tmuNormalSchool, tmuLibrary, tmuPodium, tmuOakham, tmuCampusCentre, tmuGarage, tmuHeaslip, tmuCockwell, tmuEaton, tmuDesign, tmuVari, tmuTed, tmuHeidelberg, tmuOkeefe, tmuMedia, tmuPitman];
