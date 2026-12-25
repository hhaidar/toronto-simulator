/**
 * The trees before the south front of Loblaws at Bathurst Street and Lake Shore Boulevard West, as big as they were in August 2026.
 *
 *   bun tools/data/loblaws-trees.ts
 *
 * The City's list has the row as it was planted with the rebuilt house (four metres high) and two tall trees from before, which stand in none of the photographs since: these become trees of the
 * row, too, so that every tree keeps its number in the list. Heights and crowns are measured in a photograph (docs/credits/places-loblaws.md), the kinds are the City's (Street Tree Data, OGL–Toronto).
 * Runs after streets.ts and cityplace-trees.ts, before extras.ts. Does nothing the second time.
 */
import { DOWNTOWN } from '../../src/shared/sheets.ts';
import { baked } from '../lib/where.ts';
import type { StreetsFile } from '../../src/shared/city-types.ts';
if (!DOWNTOWN) { console.log('only for the downtown map'); process.exit(0); }

const at = baked('streets.json'), s = (await Bun.file(at).json()) as StreetsFile, trees = s.trees as unknown as [x: number, z: number, height: number, crown: number, kind: number][], X = [-1762, -1705] as const, Z = [658.5, 668] as const;
let n = 0, seen = 0;
trees.forEach((t) => { if (t[0] < X[0] || t[0] > X[1] || t[1] < Z[0] || t[1] > Z[1]) return; const k = seen++, h = Math.round((6.4 + ((k * 0.618) % 1) * 1.3) * 10) / 10, r = Math.round((1.95 + ((k * 0.382) % 1) * 0.5) * 10) / 10; if (t[2] === h && t[3] === r) return; t[2] = h; t[3] = r; n++; });
if (n) await Bun.write(at, JSON.stringify(s)); console.log(`${seen} trees before Loblaws, ${n} changed`);
