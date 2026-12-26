/** The power lines on steel towers along the Don: each point of a line is a tower (© OpenStreetMap contributors, ODbL). For streets.json; src/world/valley-marks.ts draws them. */
import { beyond } from '../../src/shared/core.ts';
import { WORLD } from '../../src/shared/geo-ref.ts';
import type { StreetsFile } from '../../src/shared/city-types.ts';
import { readOsm } from '../data/harbour-osm.ts';

export function power(): NonNullable<StreetsFile['power']> {
  const osm = readOsm(new URL('../../data/raw/osm/Toronto.osm.pbf', import.meta.url).pathname, [WORLD.minX - 400, WORLD.minZ - 400, WORLD.maxX + 400, WORLD.maxZ + 400], (t, k) => k === 'w' && t.power === 'line'), out: NonNullable<StreetsFile['power']> = [];
  for (const w of osm.ways) { const inside = (i: number): boolean => beyond(w.pts[i * 2]!, w.pts[i * 2 + 1]!) < -4, n = w.pts.length / 2; for (let i = 0; i < n; i++) { if (!inside(i)) continue; let j = i; while (j + 1 < n && inside(j + 1)) j++; if (j > i) out.push({ wires: Number(w.tags.cables ?? 6), high: /^[2-5]\d{5}$/.test(w.tags.voltage ?? ''), pts: Array.from(w.pts.slice(i * 2, j * 2 + 2), (v) => Math.round(v * 10) / 10) }); i = j; } }
  return out;
}
