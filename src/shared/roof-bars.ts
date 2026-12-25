/**
 * Bars and restaurants on roofs that everybody in town knows, where they really are. Nobody lists them (no line in places.ts, none in the search): one sees umbrellas and
 * light over the edge of a roof, or hears them. Read by the terraces themselves (src/world/roof-bars.ts), by their guests and by the sound.
 */
import type { EnvState } from './env.ts';
import { patioSeason } from './patios-types.ts';
import { downtown } from './sheets.ts';

export type RoofMusic = 'house' | 'deep' | 'disco' | 'rock' | 'hiphop' | 'jazz';
export interface RoofBar {
  name: string;
  /** Middle of the terrace, and its floor: metres above the pavement of the level world, as BuildingRec.y1. */ x: number; z: number; y: number;
  /** Square metres for guests; about how many of them sit. */ size: number; seats: number;
  /** Hours of the day; closing time may be past 24. */ open: number; close: number;
  /** `all`: heated and under a roof or an awning, so guests come in winter and in the rain too, though fewer. */ season: 'summer' | 'all';
  music: RoofMusic; /** 0.5 a quiet restaurant, 1 a bar, 1.2 a party */ loud: number;
}
/** Addresses, floors and hours: docs/credits/rooftops.md. */
export const ROOF_BARS: readonly RoofBar[] = downtown([
  { name: 'Lavelle', x: -1668, z: -149, y: 47.69, size: 800, seats: 90, open: 11.5, close: 26, season: 'all', music: 'house', loud: 1.2 },
  { name: 'KŌST', x: -937, z: -77.5, y: 126.43, size: 240, seats: 30, open: 8, close: 23, season: 'summer', music: 'deep', loud: 0.7 },
  { name: "Harriet's Rooftop", x: -1732.5, z: -58, y: 44.7, size: 420, seats: 70, open: 12, close: 26, season: 'all', music: 'house', loud: 1.1 },
  { name: 'The Porch', x: -584, z: -327, y: 13.22, size: 400, seats: 70, open: 17, close: 26, season: 'summer', music: 'hiphop', loud: 1.2 },
  { name: 'Sky Yard', x: -3489.5, z: -614, y: 9.7, size: 560, seats: 80, open: 11.5, close: 26, season: 'all', music: 'disco', loud: 1 },
  { name: 'Valerie', x: -2811.5, z: 777, y: 95.13, size: 300, seats: 44, open: 15, close: 24.5, season: 'summer', music: 'deep', loud: 1 },
  { name: 'Victor Rooftop', x: -793.6, z: -95.8, y: 33.93, size: 60, seats: 14, open: 16, close: 23, season: 'summer', music: 'jazz', loud: 0.5 },
  { name: 'Bar Caña', x: -346, z: 386, y: 18.85, size: 900, seats: 64, open: 16, close: 23, season: 'summer', music: 'disco', loud: 0.9 },
  { name: 'The Chase', x: 275, z: -393, y: 20.22, size: 350, seats: 44, open: 11.5, close: 23, season: 'summer', music: 'jazz', loud: 0.5 },
  { name: 'Gusto 101', x: -1532.7, z: -247.9, y: 3.95, size: 75, seats: 32, open: 11.5, close: 23, season: 'all', music: 'disco', loud: 0.5 },
]);

/** Share of the seats that are taken, 0 = closed. Guests, lamps and music all ask here. */
export function roofBusy(b: RoofBar, e: Pick<EnvState, 'hour' | 'day' | 'season' | 'rain' | 'wet' | 'temperature'>): number {
  const h = e.hour < b.close - 24 ? e.hour + 24 : e.hour; if (h < b.open || h >= b.close) return 0;
  const fine = patioSeason(e.season, e.day) && e.rain < 0.04 && e.wet < 0.4 && e.temperature >= 9; if (!fine && b.season === 'summer') return 0;
  const late = b.close >= 25.5, at = late ? [[11, 0.2], [13, 0.4], [16, 0.35], [18, 0.6], [20, 0.75], [22, 1], [24.5, 0.95], [25.5, 0.6], [26, 0.2]] : [[8, 0.15], [11, 0.25], [12.5, 0.7], [14.5, 0.45], [16.5, 0.45], [19, 0.95], [21.5, 0.9], [23, 0.45], [24.5, 0.2]];
  let q = 0; for (let i = 1; i < at.length; i++) { const [a, p] = at[i - 1] as [number, number], [c, r] = at[i] as [number, number]; if (h >= a && h < c) q = p + ((r - p) * (h - a)) / (c - a); }
  return q * (fine ? Math.max(0.35, Math.min(1, (e.temperature - 4) / 14)) : 0.4);
}
