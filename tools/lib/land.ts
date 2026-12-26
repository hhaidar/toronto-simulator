import { LAND_PATH, setLand } from '../../src/shared/rise.ts';
import { LAND_FINE } from '../../src/shared/sheets.ts';
import { VALLEY } from '../../src/shared/valley.ts';
import { baked } from './where.ts';

/** With the new land (LAND=fine) tools that ask `bedAt` need its heights first, as the page does. The Don Valley sheet always has them. Otherwise there is nothing to do. */
export async function layLand(): Promise<void> { if (LAND_FINE || VALLEY) setLand(await Bun.file(baked(LAND_PATH.replace('/data/', ''))).json()); }
