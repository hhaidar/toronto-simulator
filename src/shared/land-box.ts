/** The part of the world whose heights are known, metres. Streets and houses at the edge of the map reach 60 m beyond it towards the north, the west and the east, so the new land does as well, by a whole square of tools/data/land.ts. */
import { LAND_FINE, SHEET } from './sheets.ts';

const MORE = LAND_FINE ? 160 : 0, minX = SHEET.minX - MORE, minZ = SHEET.minZ - MORE, maxX = SHEET.maxX + MORE, maxZ = SHEET.maxZ;
export const LAND = { minX, minZ, maxX, maxZ, sizeX: maxX - minX, sizeZ: maxZ - minZ } as const;
