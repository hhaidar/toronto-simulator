/**
 * SHEET=city bun tools/sheets/join-horizon.ts        data/city/horizon.json: how far its houses reach above the land that lies below them there
 * SHEET=toronto bun tools/sheets/join-horizon.ts     data/city/horizon.json + data/east/horizon.json → data/toronto/horizon.json, in the metres of the whole map
 *
 * The houses that stand around the city and the valley of the Don together: those of either that the other one does not build itself. How far up they reach was worked out from the edge of the map they
 * come from; between the two maps, and beyond the outer edge of the whole, the land lies otherwise there.
 */
import { join } from 'node:path';
import { beyond } from '../../src/shared/core.ts';
import { joinLand } from '../../src/shared/joined-land.ts';
import { joinSquares, type LandFile, planeAt, riseAt, type RiseFile, setLand } from '../../src/shared/rise.ts';
import { SHEET, type Sheet, SHEETS } from '../../src/shared/sheets.ts';
import type { HorizonFile } from '../../src/world/horizon.ts';

const DATA = join(import.meta.dir, '../../public/data'), read = async <T>(f: string): Promise<T> => JSON.parse(await Bun.file(join(DATA, f)).text()) as T, r1 = (v: number): number => Math.round(v * 10) / 10;
/** Closer to the modelled part houses are built one by one (buildings-horizon.ts). */ const EDGE = 40;
const mid = (o: readonly number[]): [number, number] => { let x = 0, z = 0; for (let i = 0; i < o.length; i += 2) { x += o[i]!; z += o[i + 1]!; } return [(2 * x) / o.length, (2 * z) / o.length]; }, clamp = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v));
const city = await read<LandFile>('city/land.json');
if (SHEET.id === 'city') { // its houses were measured on three maps (join.ts), on each from the land at its edge
  setLand(city); const { downtown: D, north: N } = SHEETS, EDGE: Record<string, readonly [number, number, number, number]> = { downtown: [D.minX, D.minZ, D.maxX, D.maxZ], north: [N!.minX, N!.minZ, N!.maxX, N!.maxZ], queenspark: SHEET.pieces![1]! }, file = await read<HorizonFile & { blocks: { from?: string }[] }>('city/horizon.json'); let most = 0;
  for (const b of file.blocks) { const e = EDGE[b.from!]; if (!e) throw new Error('join.ts comes first, it says where each house was measured'); const [x, z] = mid(b.outer), up = riseAt(clamp(x, e[0], e[2]), clamp(z, e[1], e[3])) - riseAt(x, z); most = Math.max(most, Math.abs(up)); b.y1 = r1(Math.max(12, b.y1 + up)); delete b.from; } file.blocks.forEach((b, i) => { if (b.n === i) delete b.n; });
  await Bun.write(join(DATA, 'city/horizon.json'), JSON.stringify(file)); console.log(`horizon: ${file.blocks.length} houses, moved up or down by ${most.toFixed(1)} m at most`); process.exit(0);
}
if (SHEET.id !== 'toronto') throw new Error('run it with SHEET=city or SHEET=toronto'); setLand(joinLand(city, await read<RiseFile>('toronto/east/rise.json')));
/** The land below a house of the city as the city's own map has it. */
const own = joinSquares(city), C = SHEETS.city, below = (x: number, z: number): number => planeAt(own, city.cols, city.rows, clamp((x - C.minX + 160) / city.cell, 0, city.cols - 1), clamp((z - C.minZ + 160) / city.cell, 0, city.rows - 1));
/** The land that a house beyond the edge of the valley's map was measured against: the nearest there is on it. */
const edge = (s: Sheet, dx: number, dz: number, x: number, z: number): number => riseAt(clamp(x, s.minX + dx, s.maxX + dx), clamp(z, s.minZ + dz, s.maxZ + dz));
const blocks: HorizonFile['blocks'] = [], spots = new Map<string, number[]>(), tally = { inside: 0, twice: 0, up: 0 }; let first: HorizonFile | null = null;
for (const p of SHEET.parts!) {
  const file = await read<HorizonFile>(`${SHEETS[p.of].folder}horizon.json`); first ??= file;
  for (const [n, b] of file.blocks.entries()) {
    const outer = b.outer.map((v, i) => r1(v + (i & 1 ? p.dz : p.dx))), [x, z] = mid(outer); if (beyond(x, z) < EDGE) { tally.inside++; continue; }
    const i = Math.round(x / 6), j = Math.round(z / 6); let twice = false; if (p !== SHEET.parts![0]) for (let a = -1; a <= 1; a++) for (let c = -1; c <= 1; c++) if (spots.get(`${i + a},${j + c}`)?.some((h) => Math.abs(h - b.y1) < 25)) twice = true; if (twice) { tally.twice++; continue; } // (a tower and what it stands on are two houses of the same map, in one place)
    const up = (p.of === 'city' ? below(x, z) : edge(SHEETS[p.of], p.dx, p.dz, x, z)) - riseAt(x, z), y1 = r1(Math.max(12, b.y1 + up)); tally.up = Math.max(tally.up, Math.abs(up)); if (p === SHEET.parts![0]) { const l = spots.get(`${i},${j}`); if (l) l.push(b.y1); else spots.set(`${i},${j}`, [b.y1]); }
    blocks.push({ ...b, outer, y1, ...(b.as ? {} : { n: b.n ?? n }), ...(b.as ? { as: { ...b.as, y0: b.as.y0 < 1 ? Math.min(0, r1(b.as.y0 + up)) : r1(b.as.y0 + up) } } : {}) });
  }
}
blocks.forEach((b, i) => { if (b.n === i) delete b.n; }); const text = JSON.stringify({ ...first!, blocks }); await Bun.write(join(DATA, 'toronto/horizon.json'), text);
console.log(`horizon: ${blocks.length} houses, ${tally.inside} stand on the other map, ${tally.twice} were known to both, moved up or down by ${tally.up.toFixed(1)} m at most, ${(text.length / 1024).toFixed(0)} kB`);
