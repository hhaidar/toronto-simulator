/**
 * Front Street between York and Bay is one floor of grey stone setts from the hotel to the station (src/render/wgsl/road.wgsl, `frontStreet`),
 * and on its islands stand round black tubs. World coordinates, no models in here: union-station.ts draws the tubs, src/world/planting.ts
 * plants them, src/sim/walk.ts leads people round them.
 */
/** Island by island: first and last tub, and the line they stand on. */
const ROWS: [number, number, number][] = [[-145, -113.8, 148.3], [-101.8, -78.4, 148.65], [-66.7, 11.3, 149.1], [28.5, 55.8, 149.45]];
export const TUBS: [number, number][] = ROWS.flatMap(([a, b, z]) => { const n = Math.round((b - a) / 3.9); return Array.from({ length: n + 1 }, (_, i): [number, number] => [a + ((b - a) * i) / n, z]); });
export const TUB = { r: 0.6, soil: 0.96 };
