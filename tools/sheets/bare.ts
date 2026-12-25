/**
 * SHEET=queenspark bun tools/sheets/bare.ts     files that the page asks for on every sheet and that hold nothing here: the subway, whose stations are drawn for downtown only (tools/data/metro.ts).
 * With them nobody asks for something that is not there.
 */
import type { MetroFile } from '../../src/shared/metro.ts';
import { DOWNTOWN } from '../../src/shared/sheets.ts';
import { baked } from '../lib/where.ts';

if (DOWNTOWN) { console.error('downtown has a subway of its own'); process.exit(1); }
const line = { to: '', p: [0, -20, 0, 1, -20, 0] }, file: MetroFile = { version: 1, attribution: '', tracks: [line, line], stations: [] };
await Bun.write(baked('metro.json'), JSON.stringify(file)); console.log(`${baked('metro.json')}: no stations`);
