/** The map as the city uses it: the files as they were baked, and what is added to them on arrival. The page and the worker that builds the ground (workers/site.ts) must see the same. */
import type { BuildingsFile, StreetsFile, Yards } from '../shared/city-types.ts';
import { clearTables } from '../shared/own-ground.ts';
import type { ParkingFile } from '../shared/parking-types.ts';
import { standLevel } from '../shared/level.ts';
import { mendTracks } from '../sim/services.ts';
import { atOnce } from '../shared/breathe.ts';
import { planting } from './lawntrees.ts';
import { addYards } from './yards.ts';

export const readyStreets = (streets: StreetsFile, buildings: BuildingsFile, yards: readonly (Yards | undefined)[]): StreetsFile => atOnce(readying(streets, buildings, yards));
/** The same bit by bit, for the page. */
export function* readying(streets: StreetsFile, buildings: BuildingsFile, yards: readonly (Yards | undefined)[]): Generator<void, StreetsFile> { standLevel(buildings.buildings); yield; clearTables(streets.furniture); streets.tram.push(...mendTracks(streets)); for (const y of yards) { yield; addYards(streets, y); } yield; yield* planting(streets, buildings); return streets; }
/** Stalls and paint of the car parks join those of the streets. */
export function addParking(streets: StreetsFile, file: ParkingFile): void { (streets.stalls ??= []).push(...file.stalls); for (const m of file.marks) streets.markings.push(m); }
