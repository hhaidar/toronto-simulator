import { LAND_PATH, setLand } from '../../src/shared/rise.ts';
import { LAND_FINE } from '../../src/shared/sheets.ts';
import { baked } from './where.ts';

/** With the new land (LAND=fine) tools that ask `bedAt` need its heights first, as the page does. Without it there is nothing to do. */
export async function layLand(): Promise<void> { if (LAND_FINE) setLand(await Bun.file(baked(LAND_PATH.replace('/data/', ''))).json()); }
