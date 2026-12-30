/** Landmarks between Parliament Street and the lower Don, south of Gerrard Street: the list for the valley's sheet. */
import type { LandmarkDef } from './types.ts';
import { division51, enochTurnerSchool, littleTrinity } from './corktown.ts';
import { distilleryLanes } from './distillery-lanes.ts';
import { distilleryMalt } from './distillery-malt.ts';
import { distilleryRacks, rackHouseD } from './distillery-racks.ts';
import { distillerySpirits } from './distillery-spirits.ts';
import { distilleryStone } from './distillery-stone.ts';
import { clearSpirit, gooderhamTower, pureSpirit } from './distillery-towers.ts';
import { churchAtBerkeley, fireStation333, globeAndMail, mossParkApartments, sasBuilding, torontoSun } from './king-front.ts';
import { aquaticCentre, cyrilMethody, danielsSpectrum, oneParkPlace, regentCommunityCentre, regentPavilion, stBartholomew } from './regent-park.ts';
import { stPaulsBasilica } from './st-pauls.ts';
import { cubeHouse, riverCity } from './west-don.ts';

export const STRIP_SOUTH: LandmarkDef[] = [
  distilleryLanes, distilleryStone, distilleryMalt, distillerySpirits, distilleryRacks, rackHouseD, clearSpirit, gooderhamTower, pureSpirit,
  stPaulsBasilica, littleTrinity, enochTurnerSchool, division51,
  danielsSpectrum, aquaticCentre, regentPavilion, regentCommunityCentre, oneParkPlace, cyrilMethody, stBartholomew,
  globeAndMail, sasBuilding, torontoSun, fireStation333, churchAtBerkeley, mossParkApartments,
  riverCity, cubeHouse,
];
