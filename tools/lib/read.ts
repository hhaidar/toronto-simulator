/** Reads what is baked for the sheet that is worked on. On a map that is put together from others (`parts` in sheets.ts) both halves come as one, in the metres of the whole, as on the page (src/shared/joined.ts). */
import { dataPath } from '../../src/shared/at.ts';
import { joiner } from '../../src/shared/joined.ts';
import { SHEET } from '../../src/shared/sheets.ts';
import { join } from 'node:path';

const file = async (path: string): Promise<unknown> => JSON.parse(await Bun.file(join(import.meta.dir, '../../public', path)).text());
export async function bakedJson<T>(name: string): Promise<T> {
  const path = `/data/${name}`, one = joiner(path); if (!one || !SHEET.parts) return (await file(dataPath(path))) as T;
  const [a, b] = await Promise.all(SHEET.parts.map((p) => file(dataPath(path, SHEET, p.folder)))); return one(a, b) as T;
}
