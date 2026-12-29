/**
 * SHEET=toronto bun tools/sheets/join-horizon.ts     data/city/horizon.json + data/valley/horizon.json → data/toronto/horizon.json, in the metres of the whole map
 *
 * The houses that stand around the city and the valley of the Don together: those of either that the other one does not build itself. How far up they reach was worked out from the edge of the map they
 * come from; between the two maps, and beyond the outer edge of the whole, the land lies otherwise there.
 */
import { join } from 'node:path';
import { beyond } from '../../src/shared/core.ts';
import { joinLand } from '../../src/shared/joined-land.ts';
import { type LandFile, riseAt, type RiseFile, setLand } from '../../src/shared/rise.ts';
import { SHEET, type Sheet, SHEETS } from '../../src/shared/sheets.ts';
import type { HorizonFile } from '../../src/world/horizon.ts';

const DATA = join(import.meta.dir, '../../public/data'), read = async <T>(f: string): Promise<T> => JSON.parse(await Bun.file(join(DATA, f)).text()) as T, r1 = (v: number): number => Math.round(v * 10) / 10;
/** Closer to the modelled part houses are built one by one (buildings-horizon.ts). */ const EDGE = 40;
if (SHEET.id !== 'toronto') throw new Error('run it with SHEET=toronto'); setLand(joinLand(await read<LandFile>('city/land.json'), await read<RiseFile>('valley/rise.json')));
const mid = (o: readonly number[]): [number, number] => { let x = 0, z = 0; for (let i = 0; i < o.length; i += 2) { x += o[i]!; z += o[i + 1]!; } return [(2 * x) / o.length, (2 * z) / o.length]; }, clamp = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v));
/** The land that a house beyond the edge of a map was measured against: the nearest there is on it. */
const at = (s: Sheet, dx: number, dz: number, x: number, z: number): number => riseAt(clamp(x, s.minX + dx, s.maxX + dx), clamp(z, s.minZ - (s.north ?? 0) + dz, s.maxZ + dz));
const blocks: HorizonFile['blocks'] = [], spots = new Map<string, number>(), tally = { inside: 0, twice: 0, up: 0 }; let first: HorizonFile | null = null;
for (const p of SHEET.parts!) {
  const file = await read<HorizonFile>(`${SHEETS[p.of].folder}horizon.json`); first ??= file;
  for (const b of file.blocks) {
    const outer = b.outer.map((v, i) => r1(v + (i & 1 ? p.dz : p.dx))), [x, z] = mid(outer); if (beyond(x, z) < EDGE) { tally.inside++; continue; }
    const i = Math.round(x / 6), j = Math.round(z / 6); let twice = false; for (let a = -1; a <= 1; a++) for (let c = -1; c <= 1; c++) { const h = spots.get(`${i + a},${j + c}`); if (h !== undefined && Math.abs(h - b.y1) < 25) twice = true; } if (twice) { tally.twice++; continue; } 
    const up = at(SHEETS[p.of], p.dx, p.dz, x, z) - at(SHEET, 0, 0, x, z), y1 = r1(Math.max(12, b.y1 + up)); tally.up = Math.max(tally.up, Math.abs(up)); if (p === SHEET.parts![0]) spots.set(`${i},${j}`, b.y1);
    blocks.push({ ...b, outer, y1, ...(b.as ? { as: { ...b.as, y0: b.as.y0 < 1 ? Math.min(0, r1(b.as.y0 + up)) : r1(b.as.y0 + up) } } : {}) });
  }
}
const text = JSON.stringify({ ...first!, blocks }); await Bun.write(join(DATA, 'toronto/horizon.json'), text);
console.log(`horizon: ${blocks.length} houses, ${tally.inside} stand on the other map, ${tally.twice} were known to both, moved up or down by ${tally.up.toFixed(1)} m at most, ${(text.length / 1024).toFixed(0)} kB`);
