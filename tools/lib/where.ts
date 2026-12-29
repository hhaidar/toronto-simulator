/** Where the baked files lie. SHEET=midtown lets every tool work on that sheet of the map (src/shared/sheets.ts), without it they work on downtown. */
import { dirname, join } from 'node:path';
import { dataPath } from '../../src/shared/at.ts';
import { SHEET } from '../../src/shared/sheets.ts';

/** Path of a file of public/data, as in baked('streets.json'). */
export const baked = (name: string): string => join(import.meta.dir, '../../public', dataPath(`/data/${name}`));
/** Folder of all that is baked for this sheet. */
export const BAKED = dirname(baked('streets.json'));
/** Crops of the raw data do not know which area they cover: each area has files of its own, road.v3-west.json and road.v3-midtown.json. */
export const cropName = (file: string): string => file.replace(/\.json$/, `${SHEET.crop}.json`);
/** A table that belongs to one sheet only, such as its businesses: shops-lists.tsv for downtown, shops-lists-midtown.tsv beside it. `path` without its ending. */
export const listFor = (path: string, kind = 'tsv'): string => `${path}${SHEET.id === 'downtown' ? '' : `-${SHEET.id}`}.${kind}`;
