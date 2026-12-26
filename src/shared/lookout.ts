/** The Chester Hill Lookout at the end of Chester Hill Road, on the map of the Don Valley: a round end of the street with a walk and a wall around it. After OpenStreetMap (© contributors, ODbL). */
const X = -1755.2, Z = 1118.6, FROM = 1.73, TO = 5.45;
const arc = (r: number, a: number, b: number, n: number): number[] => Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n).flatMap((t) => [X + Math.cos(t) * r, Z + Math.sin(t) * r]);
export const CHESTER = {
  x: X, z: Z, /** Radii: middle of the wall, edge of the asphalt, edge of what is painted on it. */ wall: 6.3, turn: 4.5, disc: 4.12, /** Where the wall begins and ends, south to north over the west: angles from east to south. */ from: FROM, to: TO,
  /** All that lies level, up to the street. */ edge: [-1744, 1127.6, -1752.9, 1126.2, ...arc(6.75, FROM, TO, 20), -1747.6, 1110.6, -1744, 1111.4],
  /** The asphalt between the circle and the end of the street as the survey has it. */ back: [-1754.4, 1114.2, -1748.8, 1115.8, -1739.5, 1117.4, -1739.5, 1126.5, -1752.9, 1124.1, -1756, 1123],
};
