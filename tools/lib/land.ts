import { joinLand } from '../../src/shared/joined-land.ts';
import { type LandFile, LAND_PATH, type RiseFile, setLand } from '../../src/shared/rise.ts';
import { LAND_FINE, SHEET, SHEETS } from '../../src/shared/sheets.ts';
import { VALLEY } from '../../src/shared/valley.ts';
import { join } from 'node:path';
import { baked } from './where.ts';

const read = async <T>(path: string): Promise<T> => JSON.parse(await Bun.file(path).text()) as T;
/** With the new land (LAND=fine) tools that ask `bedAt` need its heights first, as the page does. The Don Valley sheet and the map of the whole city always have them. Otherwise there is nothing to do. */
export async function layLand(): Promise<void> {
  if (SHEET.parts) { const at = (file: string): string => join(import.meta.dir, '../../public/data', file); setLand(joinLand(await read<LandFile>(at(`${SHEETS.city.folder}land.json`)), await read<RiseFile>(at(`${SHEETS.valley.folder}rise.json`)))); return; }
  if (LAND_FINE || VALLEY) setLand(await read<RiseFile | LandFile>(baked(LAND_PATH.replace('/data/', ''))));
}
