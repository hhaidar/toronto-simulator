/** Things of the suburbs that the extras worker puts together in tiles, beside those of homes-types.ts: rows of `parts` in homes.json, laid out by tools/valley/suburbs.ts, built by suburb-parts.ts. All look to -Z; x = 0 is their middle. */
export const SPART = {
  /** asphalt over the lowered kerb, from the gutter (-Z) up onto the drive, y = the road: a = width, c = 0 asphalt, 1 concrete */ Kerb: 8,
  /** against a wall, y = the drive: a = width, b = height of the door; c = 0 to 2 which one, + 4 for two cars; the frame's colour */ Garage: 9,
  /** roof over a door, y = the threshold: a = width, b = depth, c = 1 flat on brackets, 2 a small gable on posts, 3 flat on thin iron posts */ Hood: 10,
  /** landing and steps, y = the ground: a = width, b = height, c = 1 with a rail of iron */ Stoop: 11,
  /** flat roof beside a house, y = the drive: a = length along the wall, b = depth */ Carport: 12,
  /** two shutters beside a window, y = its middle: a = width of the window, b = height */ Shutters: 13,
  /** boards below a window that begins higher up, y = their middle: a = width of the window, b = height */ Panel: 14,
  /** what carries the roof of the walk before a row of shops: a = height, b = width, c = 0 a steel tube, 1 a square one, 2 a pier of brick */ Post: 15,
  /** an island with two petrol pumps, y = the ground: a = length */ Pump: 16,
  /** kerb round a planted island in a parking lot, y = the ground: a = length */ Rim: 17,
} as const;
/** Depth of the landing before a raised door, and of one tread. */
export const LAND = 1.35, STEP = 0.3;
