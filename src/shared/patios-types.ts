/** public/data/patios.json: the patios of restaurants and bars. Written by tools/data/patios.ts, read by the page and by the worker that lays out the footpaths. */
export interface PatioSeat { x: number; z: number; yaw: number; /** 0 at a table, 1 on a stool, 2 staff behind the bar */ kind: 0 | 1 | 2; /** who comes and goes together */ band: number }
export interface PatiosFile {
  version: 1;
  /** Models of src/models/props/patio.ts: [x, y, z, yaw]. `things` stands all season, `open` while guests are served, `shut` when it rains or at night's end. */
  things: Record<string, number[][]>; open: Record<string, number[][]>; shut: Record<string, number[][]>;
  /** [x0, y0, z0, x1, y1, z1, sag] */ festoons: number[][];
  seats: PatioSeat[];
  /** The way a server walks to and fro: [x0, z0, x1, z1]. */ servers: number[][];
  /** Ground that walkers go around. */ solid: number[][];
  /** Circles of the roadway that a deck takes: nobody parks there. */ decks: [number, number, number][];
  /** For reading: name of the business, x, z, kind of patio, seats. */ places: { name: string; x: number; z: number; kind: string; seats: number; note?: string }[];
}
/** May to October, or whenever the season is set to a warm one within them. */
export const patioSeason = (season: number, day: number): boolean => season !== 3 && day >= 121 && day <= 304;
/** Tables are out and set: a dry, mild part of the day. */
export const patioOpen = (hour: number, rain: number, wet: number, temp: number): boolean => rain < 0.04 && wet < 0.4 && temp >= 9 && (hour >= 8 || hour < 1.5);
/** Share of the tables that are taken: a little over coffee, more at noon, full on a warm evening. */
export function patioBusy(hour: number, temp: number): number {
  const h = hour < 2 ? hour + 24 : hour, at = [[8, 0.12], [11, 0.25], [12.5, 0.75], [14, 0.6], [15.5, 0.3], [17, 0.6], [19, 0.95], [21.5, 0.95], [23, 0.6], [24.5, 0.3], [25.5, 0]] as const; let q = 0;
  for (let i = 1; i < at.length; i++) if (h >= at[i - 1]![0] && h < at[i]![0]) q = at[i - 1]![1] + ((at[i]![1] - at[i - 1]![1]) * (h - at[i - 1]![0])) / (at[i]![0] - at[i - 1]![0]);
  return q * Math.max(0.2, Math.min(1, (temp - 6) / 12));
}
